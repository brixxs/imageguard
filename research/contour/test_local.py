"""Known controls for detail-v1. Run with the project virtual environment."""
from pathlib import Path
import json
import tempfile
import unittest

import cv2 as cv
import numpy as np

import local as m

# Calibration boxes for tests only. Study targets are read separately by local.py.
DEMO = {"radio": [390, 208, 112, 45], "case": [268, 276, 103, 105],
        "trainer": [205, 369, 64, 46], "espresso": [278, 117, 86, 91]}


class LocalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cv.setNumThreads(1)
        cls.refs = {obj: m.Reference(obj) for obj in DEMO}
        cls.images = {obj: m.f.read_image(m.FIELD / "captures" / f"{obj}-clean.png")[0]
                      for obj in DEMO}

    @staticmethod
    def target(name):
        return dict(id=name, box=DEMO[name])

    def test_self(self):
        for name, ref in self.refs.items():
            row = ref.evaluate(self.images[name], [self.target(name)])
            self.assertEqual(row["status"], "ok")
            self.assertEqual(row["whole"]["edge_f1"], 1)
            t = row["targets"][0]
            self.assertEqual(t["status"], "ok")
            self.assertEqual(t["global_fit"]["edge_f1"], 1)
            self.assertEqual(t["local_fit"]["ncc"], 1)
            self.assertEqual((t["dx"], t["dy"], t["gain"]), (0, 0, 0))

    def test_wrong_products(self):
        for name, ref in self.refs.items():
            for other, im in self.images.items():
                if name == other:
                    continue
                row = ref.evaluate(im, [self.target(name)])
                self.assertEqual(row["status"], "registration_failed")
                self.assertIsNone(row["whole"])
                self.assertIsNone(row["targets"])

    def test_global_shift(self):
        for name, ref in self.refs.items():
            translated = cv.warpAffine(self.images[name], np.float32([[1, 0, 9], [0, 1, -6]]),
                                       (640, 640), borderMode=cv.BORDER_REFLECT)
            row = ref.evaluate(translated, [self.target(name)])
            self.assertEqual(row["status"], "ok")
            self.assertGreater(row["whole"]["edge_f1"], .95)
            self.assertGreater(row["targets"][0]["global_fit"]["edge_f1"], .90)

    def test_local_shift_and_erasure(self):
        # Hold the registration fixed here to isolate only the offset search.
        for name, ref in self.refs.items():
            target = self.target(name)
            valid = np.ones_like(ref.ea)
            for x, y in ((-3, 2), (4, -4)):
                b = np.roll(ref.a, (y, x), axis=(0, 1))
                row = m.detail(target, ref.a, b, ref.ea, m.edges(b), valid)
                self.assertEqual(row["status"], "ok")
                # A 1 px tolerance can give multiple perfect offsets, e.g. trainer.
                self.assertLessEqual((row["dx"] - x)**2 + (row["dy"] - y)**2, 1)
                self.assertEqual(row["at_limit"], x == 4)
                self.assertGreater(row["gain"], .05)
                self.assertEqual(row["local_fit"]["edge_f1"], 1)
                if (row["dx"], row["dy"]) == (x, y):
                    self.assertEqual(row["local_fit"]["ncc"], 1)

            x, y, w, h = target["box"]
            im = self.images[name].copy()
            im[y-9:y+h+9, x-9:x+w+9] = 128
            row = ref.evaluate(im, [target])
            t = row["targets"][0]
            self.assertEqual(t["status"], "ok")
            self.assertEqual(t["local_fit"]["edge_f1"], 0)
            self.assertEqual(t["global_fit"]["edge_recall"], 0)
            self.assertIsNone(t["local_fit"]["edge_precision"])
            self.assertIsNone(t["local_fit"]["ncc"])
            self.assertGreater(row["whole"]["edge_f1"], .8)

    def test_tolerance_and_missing(self):
        a = np.zeros((23, 23), bool)
        a[10, 10] = True
        self.assertEqual(m.score(a, np.roll(a, 1, 0))["edge_f1"], 1)
        self.assertEqual(m.score(a, np.roll(a, (1, 1), (0, 1)))["edge_f1"], 0)
        ref = self.refs["case"]
        target = self.target("case")
        valid = np.ones_like(ref.ea)
        self.assertEqual(m.detail(target, ref.a, ref.a, ~valid, ref.ea, valid)["status"],
                         "no_reference_edges")
        valid[300, 267] = False  # just beyond the nominal box, inside its search area
        self.assertEqual(m.detail(target, ref.a, ref.a, ref.ea, ref.ea, valid)["status"],
                         "insufficient_coverage")

    def test_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            manifest, targets = Path(tmp) / "in.json", Path(tmp) / "boxes.json"
            entries = [dict(id="r", object="radio",
                            output=str(m.FIELD / "captures" / "radio-clean.png")),
                       dict(id="bad", object="case", output="missing.png")]
            manifest.write_text(json.dumps(entries))
            targets.write_text(json.dumps({k: [self.target(k)] for k in DEMO}))
            report = m.run(manifest, targets)
            self.assertEqual(report["counts"]["input_error"], 1)
            self.assertEqual(report["counts"]["scored_targets"], 1)
            self.assertIsNone(report["rows"][1]["targets"])
            json.dumps(report, allow_nan=False)
            with self.assertRaises(ValueError):
                m.validate_ids([entries[0], entries[0]])
            with self.assertRaises(ValueError):
                m.validate_targets([dict(id=1, box=[1, 1, 640, 640])])


if __name__ == "__main__":
    unittest.main()
