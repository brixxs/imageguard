"""Offline regression controls for the fixed four product interiors."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from research.field import fidelity as f


class FidelityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cv.setNumThreads(1)
        cls.refs = {name: f.Reference(name) for name in f.POLYGONS}

    def test_identity(self):
        for name, ref in self.refs.items():
            with self.subTest(name=name):
                result = ref.evaluate(ref.rgb)
                self.assertEqual(result["status"], "ok")
                self.assertLessEqual(result["registration"]["hull_fraction"], 1)
                m = result["metrics"]
                for key in ("edge_recall", "edge_precision", "edge_f1", "tile_ncc_median"):
                    self.assertAlmostEqual(m[key], 1)
                self.assertEqual(m["delta_e76_p90"], 0)

    def test_new_background_and_known_pose(self):
        matrix = cv.getRotationMatrix2D((512, 512), 5, 0.78)
        for name, ref in self.refs.items():
            with self.subTest(name=name):
                frame = ref.rgb.copy()
                outside = ~cv.dilate(ref.region.astype(np.uint8), np.ones((17, 17), np.uint8)).astype(bool)
                frame[outside] = [25, 100, 180]
                result = ref.evaluate(cv.warpAffine(frame, matrix, (1024, 1024)))
                self.assertEqual(result["status"], "ok")
                self.assertAlmostEqual(result["registration"]["scale"], .78, delta=.005)
                m = result["metrics"]
                self.assertGreater(m["edge_f1"], .89)
                self.assertGreater(m["tile_ncc_median"], .85)
                self.assertLess(m["delta_e76_median"], 4)

    def test_wrong_products_mirrors_and_crops(self):
        for name, ref in self.refs.items():
            for other, candidate in self.refs.items():
                if name != other:
                    with self.subTest(name=name, wrong=other):
                        result = ref.evaluate(candidate.rgb)
                        self.assertEqual(result["status"], "registration_failed")
                        self.assertIsNone(result["metrics"])
            with self.subTest(name=name):
                mirror = ref.evaluate(ref.rgb[:, ::-1])
                self.assertEqual(mirror["status"], "registration_failed")
                cropped = ref.evaluate(ref.rgb[120:800, 120:800])
                self.assertIn("min_coverage", cropped["registration"]["reasons"])
                self.assertIsNone(cropped["metrics"])

    def test_distinct_changes(self):
        radio = self.refs["radio"]
        color = radio.evaluate(radio.rgb[:, :, [2, 1, 0]])["metrics"]
        self.assertGreater(color["delta_e76_median"], 30)
        self.assertGreater(color["edge_f1"], .95)
        case = self.refs["case"]
        blur = case.evaluate(cv.GaussianBlur(case.rgb, (17, 17), 4))["metrics"]
        self.assertLess(blur["edge_recall"], .4)
        self.assertLess(blur["tile_ncc_median"], .8)

    def test_fixed_tolerance(self):
        edge = np.zeros((20, 20), bool)
        edge[10, 10] = True
        nearby = f.nearby(edge)
        self.assertTrue(nearby[10, 13])
        self.assertTrue(nearby[12, 12])
        self.assertFalse(nearby[11, 13])
        self.assertFalse(nearby[10, 14])

    def test_manifest_and_fresh_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            blank = np.zeros((256, 384, 3), np.uint8)
            self.assertTrue(cv.imwrite(str(directory / "blank.png"), blank))
            manifest = directory / "input.json"
            out = directory / "reports" / "metrics.json"
            rows = [
                dict(id="positive", object="radio", output=str(ROOT / "assets" / "radio.png")),
                dict(id=19, object="case", output="blank.png"),
                dict(id="missing", object="case", output="unavailable.png"),
            ]
            manifest.write_text(json.dumps(rows))
            cmd = [sys.executable, "-B", f.__file__, "--manifest", str(manifest), "--out", str(out)]
            subprocess.run(cmd, check=True, capture_output=True)
            data = out.read_bytes()
            report = json.loads(data)
            self.assertEqual([r["id"] for r in report["rows"]], ["positive", 19, "missing"])
            self.assertEqual(report["counts"], dict(total=3, ok=1, registration_failed=1, input_error=1))
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
            self.assertEqual(data, out.read_bytes())
            manifest.write_text(json.dumps(rows + rows))
            with self.assertRaisesRegex(ValueError, "Duplicate"):
                f.evaluate_manifest(manifest)


if __name__ == "__main__":
    unittest.main()
