"""Small CPU-only invariants. No weights or downloads required."""
import unittest
from pathlib import Path
import tempfile

import numpy as np
from PIL import Image
import torch

import evaluate
import lab


class SignalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(2)
        cls.x = torch.randint(0, 256, (1, 3, 224, 224), generator=torch.Generator().manual_seed(7)).float()

    def test_saturated_channels_and_smooth_areas(self):
        for v in [0, 255]:
            self.assertEqual(lab.bound(torch.full_like(self.x, v), 9).max().item(), 0)
        self.assertEqual(lab.bound(torch.full_like(self.x, 120), 9).max().item(), 2)

    def test_energy_and_gamut(self):
        budget = lab.bound(self.x, 9)
        self.assertGreater(budget.max().item(), 0)
        self.assertLessEqual(budget.max().item(), 9)
        control = lab.matched_control(budget, 3)
        self.assertTrue(torch.equal(control.abs(), budget))
        self.assertTrue(((self.x + control >= 0) & (self.x + control <= 255)).all())

    def test_raw_layout_signed_rgb(self):
        signal = torch.tensor([[[[-2., 3.]], [[4., 7.]], [[-8., -9.]]]])
        raw = lab.array(signal, np.int8).tobytes()
        self.assertEqual(raw, bytes([254, 4, 248, 3, 7, 247]))

    def test_reject_incompatible_inputs(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory) / "sample.png"
            for mode, size in [("RGB", (224, 223)), ("RGBA", (256, 256)), ("RGB", (16, 16))]:
                Image.new(mode, size).save(p)
                with self.assertRaises(ValueError):
                    lab.rgb(p)

    def test_reproducibility_and_bounds(self):
        model = torch.nn.Sequential(torch.nn.AvgPool2d(8), torch.nn.ReLU())
        a, history = lab.fit(self.x, 7, 2, 34, model)
        b, _ = lab.fit(self.x, 7, 2, 34, model)
        self.assertEqual(len(history), 2)
        self.assertTrue(torch.equal(a, b))
        self.assertTrue((a.abs() <= lab.bound(self.x, 7)).all())
        self.assertTrue((a != 0).any())

    def test_count_sources_not_views(self):
        rows = [dict(model="m", image="one", view=view, signal=0.1, control=0.0)
                for view in range(4)]
        rows.append(dict(model="m", image="two", view=0, signal=0.0, control=0.1))
        summary = evaluate.summarize(rows, "image")["m"]
        self.assertEqual(summary["n"], 2)
        self.assertEqual(summary["larger_than_control"], 1)
        self.assertEqual(summary["median_paired_difference"], 0)


if __name__ == "__main__":
    unittest.main()
