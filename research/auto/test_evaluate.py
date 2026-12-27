"""Offline checks for image scoring, exact sampling and the archived pairs."""
from itertools import combinations
import json
import unittest

import numpy as np

import evaluate as e


class EvaluationTests(unittest.TestCase):
    def test_identity(self):
        black = np.zeros((64, 64, 3), np.uint8)
        row = e.measure(black, black, [])
        self.assertEqual(row["frame"]["changed"], 0)
        self.assertEqual(row["frame"]["ssim"], 1.)
        self.assertEqual(row["frame"]["de00_max"], 0.)
        self.assertIsNone(row["frame"]["changed_de00_p99"])
        self.assertIsNone(row["near_edge"]["enrichment"])
        self.assertEqual((row["patch"]["x"], row["patch"]["y"]), (0, 0))

    def test_sparse_changes_and_box_overlap(self):
        # A single white pixel falls in both boxes. A second is just outside.
        a = np.zeros((640, 640, 3), np.uint8)
        b = a.copy()
        b[50, 50] = 255
        b[60, 60] = 255
        targets = [dict(id="a", box=[40, 40, 20, 20]), dict(id="b", box=[45, 45, 15, 15])]
        row = e.measure(a, b, targets)
        self.assertEqual([r["changed"] for r in row["targets"]], [1, 1])
        self.assertEqual(row["union"]["pixels"], 400)
        self.assertEqual(row["union"]["changed"], 1)
        self.assertEqual(row["union"]["enrichment"], 512)
        self.assertEqual(row["frame"]["changed"], 2)
        self.assertEqual(row["frame"]["de00_p999"], 0)
        self.assertAlmostEqual(row["frame"]["changed_de00_p99"], 100)
        self.assertAlmostEqual(row["frame"]["de00_mean"], 200/640**2)
        self.assertAlmostEqual(row["patch"]["de00_mean"], 200/48**2)

    def test_box_edges_and_scaling(self):
        boxes = [dict(id="a", box=[1, 1, 21, 21]), dict(id="b", box=[20, 20, 20, 20])]
        self.assertEqual(e.memberships([(0, 0), (1, 1), (21, 21), (22, 22), (40, 40)], boxes),
                         [0, 1, 3, 2, 0])
        self.assertEqual(next(e.windows(boxes, 320))[1], (1, 1, 10, 10))
        self.assertEqual(next(e.windows(boxes, 960))[1], (2, 2, 31, 31))

    def test_exact_distributions_against_enumeration(self):
        masks = [0, 0, 1, 1, 2, 3, 7, 8]
        for take in range(len(masks) + 1):
            boxes, hits = np.zeros(5), np.zeros(take + 1)
            for subset in combinations(masks, take):
                union = 0
                for m in subset:
                    union |= m
                boxes[union.bit_count()] += 1
                hits[sum(map(bool, subset))] += 1
            actual = e.distributions(masks, take, 4)
            np.testing.assert_allclose(actual["boxes"], boxes / boxes.sum())
            np.testing.assert_allclose(actual["centers_inside"], hits / hits.sum())
        coin = e.distributions([0, 1], 1, 1)
        pair = e.random_reference([coin, coin])
        self.assertEqual(pair["boxes"]["probabilities"], [.25, .50, .25])
        self.assertEqual(pair["centers_inside"]["mean"], 1.)

    def test_native_constraints(self):
        sites = [dict(x=10, y=10, r=4)]
        clean = np.full((32, 32, 3), 127, np.uint8)
        for x, y, value in [(11, 10, 132), (10, 11, 122)]:
            sample = clean.copy()
            sample[y, x] = value
            e.audit_native(clean, sample, sites, 5)
        for x, y, value in [(11, 10, 133), (10, 10, 128), (13, 13, 128), (11, 10, [128, 127, 128])]:
            sample = clean.copy()
            sample[y, x] = value
            with self.assertRaises(ValueError):
                e.audit_native(clean, sample, sites, 5)
        with self.assertRaises(ValueError):
            e.coordinates(sites * 2)

    def test_bad_capture(self):
        path = e.STUDY / "captures" / "case-clean.png"
        with self.assertRaises(ValueError):
            e.read(path, 640, "0" * 64)
        with self.assertRaises(ValueError):
            e.read(path, 320, e.digest(path.read_bytes()))

    def test_archived_pixels(self):
        saved = json.loads((e.HERE / "metrics.json").read_text())
        actual = e.run(e.HERE, (640,))
        for key in ("capture_sha256", "candidates_sha256", "targets_sha256",
                    "script_sha256", "visibility_sha256"):
            self.assertEqual(actual[key], saved[key])
        self.assertEqual(actual["selection"]["totals"], saved["selection"]["totals"])
        self.assertEqual(len(actual["rows"]), 16)
        expected = [r for r in saved["rows"] if r["width"] == 640]
        for got, old in zip(actual["rows"], expected, strict=True):
            for key in ("object", "mode", "sample_sha256", "clean_sha256", "union", "near_edge"):
                self.assertEqual(got[key], old[key])
            for new, ref in zip([got["frame"], got["patch"], *got["targets"]],
                                [old["frame"], old["patch"], *old["targets"]], strict=True):
                for key in ("changed", "max_channel", "de00_mean", "de00_p999", "de00_max", "ssim"):
                    self.assertAlmostEqual(new[key], ref[key], places=9)


if __name__ == "__main__":
    unittest.main()
