"""Integrity checks for the local photo treatment, independent of AI generation."""
import json
from pathlib import Path
import tempfile
import unittest

import numpy as np
from PIL import Image

if __package__:
    from . import optics
else:
    import optics


class LocalTreatment(unittest.TestCase):
    def test_constant_and_saturated(self):
        for value in (0, 100, 255):
            src = np.full((300, 240, 3), value, np.uint8)
            dst, delta = optics.protect(src, (120, 110, 75, 90))
            np.testing.assert_array_equal(src, dst)
            self.assertFalse(delta.any())

    def test_bad_regions_and_inputs(self):
        src = np.zeros((80, 80, 3), np.uint8)
        for ellipse in [(10, 10, 0, 4), (90, 0, 10, 10)]:
            with self.assertRaises(ValueError):
                optics.protect(src, ellipse)
        with self.assertRaises(ValueError):
            optics.protect(src[..., 0], (10, 10, 4, 4))

    def test_fixture_integrity(self):
        with tempfile.TemporaryDirectory() as t:
            out = Path(t)
            optics.build(out)
            summary = json.loads((out / "optics.json").read_text())
            self.assertEqual(len(summary["results"]), 4)
            for name, ellipse in optics.REGIONS.items():
                with self.subTest(name=name):
                    with Image.open(optics.ROOT / "assets" / f"{name}.png") as im:
                        src = np.array(im)
                    with Image.open(out / f"{name}.png") as im:
                        self.assertEqual(im.mode, "RGB")
                        self.assertEqual(im.size, (1024, 1024))
                        dst = np.array(im)
                    result, delta = optics.protect(src, ellipse)
                    control = optics.placebo(src, delta)
                    np.testing.assert_array_equal(dst, result)
                    mask = optics.radius(src.shape, ellipse) < 1
                    np.testing.assert_array_equal(src[~mask], dst[~mask])
                    self.assertTrue(delta.any())
                    self.assertLessEqual(np.abs(delta).max(), 5)
                    for variant in (dst, control):
                        diff = variant.astype(np.int16) - src
                        np.testing.assert_array_equal(np.abs(diff),
                                                      np.broadcast_to(np.abs(delta[..., None]), src.shape))
                        self.assertLessEqual(optics.color_dist(src, variant).max(), 2.4)
            with self.assertRaises(FileExistsError):
                optics.build(out)


if __name__ == "__main__":
    unittest.main()
