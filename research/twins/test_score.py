"""Known-answer controls for the twins reader. No provider outputs are used."""
from __future__ import annotations

import json
import os
from pathlib import Path
import tempfile
import unittest

import cv2 as cv
import numpy as np

import score as s

SCALES = ("large", "fine")
VARIANTS = ("A", "B")
TEMPLATES = s.HERE / "templates.json"


def name(k, v, mode="clean"):
    return f"{k}-{v}-{mode}.png"


def source(k, v, mode="clean"):
    return s.read(s.HERE/"inputs"/name(k,v,mode))[0]


def manifest_entry(k, v, mode, path):
    return dict(id=name(k,v,mode), service="calibration", scale=k,
                variant=v, mode=mode, output=str(path))


class Controls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reader = s.Reader(TEMPLATES)
        cls.spec = cls.reader.spec

    def calls(self, image, k, status="ok"):
        result = self.reader.classify(image, k)
        self.assertEqual(result["status"], status)
        return "".join(m["call"] for m in result["marks"])

    def test_exact_captures(self):
        manifest = []
        log = json.loads((s.HERE/"capture.json").read_bytes())
        lookup = {r["id"]:r["screens"]["640"] for r in log["rows"]}
        for k in SCALES:
            for v in VARIANTS:
                for mode in ("clean","medium"):
                    file = s.HERE/"inputs"/name(k,v,mode)
                    self.assertEqual(s.digest(file.read_bytes()), lookup[file.stem])
                    manifest.append(manifest_entry(k,v,mode,file))
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/"manifest.json"
            path.write_text(json.dumps(manifest))
            result = s.run(path, TEMPLATES)
            json.dumps(result, allow_nan=False)
            self.assertEqual(len(result["pairs"]), 4)
            self.assertTrue(all(p["counts"]["tracked"] == 8 for p in result["pairs"]))
            self.assertEqual(sum(r["correct"] for r in result["rows"]), 64)
            poses = [r["registration"]["affine"] for r in result["rows"]]
            self.assertTrue(all(p == poses[0] for p in poses))
            for i in (0,1,4,5):
                left = result["rows"][i]["registration"]
                right = result["rows"][i+2]["registration"]
                self.assertAlmostEqual(left["panel_ncc"], right["panel_ncc"], places=5)
                for x,y in zip(left["rims"],right["rims"],strict=True):
                    for key in ("dx","dy","ncc"):
                        self.assertAlmostEqual(x[key], y[key], places=5)
            a, b = manifest[:2]
            # Mislabel the input: a reliable scorer must follow the pixels.
            a["variant"] = "B"
            b["output"] = "absent.jpg"
            path.write_text(json.dumps([a,b]))
            unusual = s.run(path, TEMPLATES)
            self.assertEqual(unusual["rows"][0]["correct"], 0)
            self.assertEqual(unusual["rows"][0]["unknown"], 0)
            self.assertEqual(unusual["rows"][1]["status"], "input_error")
            self.assertTrue(all(p["status"] == "incomplete" for p in unusual["pairs"]))

    @unittest.skipUnless(os.getenv("TWINS_CAPTURE_ROOT"), "Optional additional Chrome captures")
    def test_other_capture_sizes(self):
        directory = Path(os.environ["TWINS_CAPTURE_ROOT"])
        log = json.loads((directory/"capture.json").read_bytes())
        for size in ("320","960"):
            for r in log["rows"]:
                path = directory/size/(r["id"]+".png")
                image, sha = s.read(path)
                self.assertEqual(sha, r["screens"][size])
                self.assertEqual(self.calls(image,r["size"]), self.spec[r["size"]][r["version"]])

    def test_camera_and_compression(self):
        for k in SCALES:
            for v in VARIANTS:
                a = source(k,v)
                known = self.spec[k][v]
                transforms = [np.float32([[1,0,9],[0,1,-7]]),
                              cv.getRotationMatrix2D((320,320), 0, .87),
                              cv.getRotationMatrix2D((320,320), 2.6, .89)]
                for matrix in transforms:
                    self.assertEqual(self.calls(cv.warpAffine(a,matrix,(640,640)), k), known)
                big = cv.resize(a,(1254,1254),interpolation=cv.INTER_CUBIC)
                self.assertEqual(self.calls(big,k), known)
                data = cv.imencode(".jpg", a, [cv.IMWRITE_JPEG_QUALITY,70])[1]
                self.assertEqual(self.calls(cv.imdecode(data,0), k), known)

    def test_alternate_bits(self):
        for k in SCALES:
            a,b = [source(k,v) for v in VARIANTS]
            for pattern in ("LLLLLLLL","RRRRRRRR","RRLLRRRR"):
                image = a.copy()
                for i, c in enumerate(self.reader.centers):
                    if pattern[i] != self.spec[k]["A"][i]:
                        s.region(image,c,24)[:] = s.region(b,c,24)
                self.assertEqual(self.calls(image,k), pattern)

    def test_ambiguous_bits(self):
        for k in SCALES:
            a,b = [source(k,v) for v in VARIANTS]
            blank = a.copy()
            for center in self.reader.centers:
                cv.circle(blank, tuple(center), 21, 24, -1)
            for image in (blank, np.minimum(a,b), np.maximum(a,b)):
                self.assertEqual(self.calls(image,k), "?"*8)
            # Replace just one mark, with the others held fixed.
            c = self.reader.centers[2]
            s.region(a,c,22)[:] = s.region(blank,c,22)
            known = self.spec[k]["A"]
            self.assertEqual(self.calls(a,k), known[:2]+"?"+known[3:])

    def test_marker_offset_sensitivity(self):
        for k in SCALES:
            for v in VARIANTS:
                a = source(k,v)
                for dx in (1,2):
                    image = a.copy()
                    mat = np.float32([[1,0,dx],[0,1,0]])
                    for c in self.reader.centers:
                        patch = s.region(a,c,22)
                        s.region(image,c,22)[:] = cv.warpAffine(
                            patch,mat,(44,44),borderMode=cv.BORDER_REFLECT)
                    observed = self.calls(image,k)
                    if dx == 2 and k == "fine":
                        self.assertEqual(observed, "?"*8)
                    else:
                        self.assertEqual(observed, self.spec[k][v])

    def test_wrong_products(self):
        for obj in ("case","radio","trainer","espresso"):
            a = s.read(s.HERE.parent/"field"/"captures"/(obj+"-clean.png"))[0]
            self.assertEqual(self.calls(a,"large","registration_failed"), "?"*8)

    def test_pair_rules(self):
        def row(v, answers):
            marks = [dict(call=a,expected=b) for a,b in zip(answers,self.spec["large"][v],strict=True)]
            return dict(service="toy",scale="large",mode="clean",repeat=1,id=v,variant=v,
                        sha256=v,status="ok",marks=marks)
        a,b = self.spec["large"]["A"], self.spec["large"]["B"]
        for p,q,key in ((a,b,"tracked"), (b,a,"inverted"), ("L"*8,"L"*8,"constant_L"),
                        ("R"*8,"R"*8,"constant_R"), (a,"?"*8,"uncertain")):
            r = s.aggregate([row("A",p),row("B",q)])[0]
            self.assertEqual(r["counts"][key], 8)
            self.assertEqual(sum(r["counts"].values()), 8)
        invalid = dict(row("B",b), status="registration_failed")
        self.assertIsNone(s.aggregate([row("A",a),invalid])[0]["counts"])
        with self.assertRaises(ValueError):
            s.aggregate([row("A",a),row("A",a)])


if __name__ == "__main__":
    unittest.main()
