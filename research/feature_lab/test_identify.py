"""Synthetic release identification checks, with no external assets or model downloads."""
import argparse
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import cv2 as cv
import numpy as np
from PIL import Image

if __package__:
    from . import identify
else:
    import identify


class DecisionChecks(unittest.TestCase):
    def score(self, top=0.1, second=0.02, ncc=0.9):
        scores = dict.fromkeys(identify.IDS, -0.02)
        scores["t08"], scores["t11"] = top, second
        return identify.decide(scores, ncc)

    def test_strict_boundaries(self):
        for row in (self.score(top=.06), self.score(top=.09, second=.065), self.score(ncc=.7)):
            self.assertEqual(row["status"], "inconclusive")
            self.assertIsNone(row["release"])
        result = self.score(top=.06000001, second=.035, ncc=.700001)
        self.assertEqual(result["release"], "t08")
        self.assertEqual(result["margin"], .02500001)

    def test_tied_or_incomplete_vectors_abstain(self):
        row = self.score(top=.4, second=.4)
        self.assertIsNone(row["release"])
        self.assertEqual(row["top1"]["id"], "t08")
        self.assertEqual(row["top2"]["id"], "t11")
        unknown = dict.fromkeys(identify.IDS, None)
        self.assertIsNone(identify.decide(unknown, .95)["release"])
        unknown["t00"], unknown["t01"] = .9, .4
        self.assertIsNone(identify.decide(unknown, .95)["release"])

    def test_missing_entry_rejected(self):
        with self.assertRaises(ValueError):
            identify.decide({"t00": 0.9}, .99)


def synthetic_scene(n):
    y, x = np.indices((n, n), dtype=np.float32)
    light = 128 + 35 * np.cos(x / 63) + 26 * np.sin(y / 101)
    base = np.stack((light + 8, light, light - 12), axis=-1).astype(np.uint8)
    rng = np.random.default_rng(945)
    for i in range(55):
        cx, cy = rng.integers(30, n - 30, size=2)
        rgb = tuple(int(v) for v in rng.integers(35, 223, size=3))
        cv.circle(base, (int(cx), int(cy)), int(rng.integers(6, n // 9)), rgb,
                  thickness=-1 if i % 2 else 4, lineType=cv.LINE_AA)
    return base


def version(base, seed):
    field = np.random.default_rng(seed).choice([-3., 3.], size=(54, 54)).astype(np.float32)
    luminance = cv.resize(field, (len(base), len(base)), interpolation=cv.INTER_LINEAR)
    return (base.astype(np.int16) + luminance.round()[:, :, None]).astype(np.uint8)


class SyntheticChecks(unittest.TestCase):
    def test_end_to_end_and_single_registration(self):
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            templates = folder / "gallery"
            templates.mkdir()
            n = 640
            scene = synthetic_scene(n)
            Image.fromarray(scene).save(folder / "clean.png")
            for i, key in enumerate(identify.IDS):
                Image.fromarray(version(scene, i)).save(templates / f"{key}.png")
            transformed = cv.warpAffine(version(scene, 7), np.float32([[1, 0, 7], [0, 1, -6]]),
                                        (n, n), borderMode=cv.BORDER_REFLECT_101)
            candidates = [folder / p for p in ("moved.png", "clean.png", "unseen.png", "flat.png")]
            Image.fromarray(transformed).save(candidates[0])
            Image.fromarray(version(scene, 117)).save(candidates[2])
            Image.new("RGB", (n, n), color=(100, 100, 100)).save(candidates[3])
            args = argparse.Namespace(source=candidates[1], clean=candidates[1],
                                      templates=templates, candidates=candidates, out=folder / "test.json")
            with patch.object(identify.trace, "geometry", wraps=identify.trace.geometry) as geometry:
                identify.run(args)
                self.assertEqual(geometry.call_count, len(candidates))
            report = json.loads(args.out.read_text())
            self.assertEqual(len(report["template_sha256"]), 16)
            rows = report["files"]
            self.assertEqual([r["name"] for r in rows], [p.name for p in candidates])
            self.assertEqual(rows[0]["release"], "t07")
            self.assertEqual(rows[0]["status"], "matched")
            for row in rows:
                self.assertEqual(set(row["correlations"]), set(identify.IDS))
                self.assertEqual(row["ncc_after"], row["geometry"]["ncc_after"])
            for row in rows[1:]:
                self.assertEqual(row["status"], "inconclusive", row["name"])
                self.assertIsNone(row["release"])
            self.assertIn("weak_alignment", rows[-1]["reasons"])

    def test_missing_template_rejected(self):
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            photo = folder / "clean.png"
            Image.new("RGB", (224, 224)).save(photo)
            args = argparse.Namespace(source=photo, clean=photo, templates=folder,
                                      candidates=[photo], out=folder / "result.json")
            with self.assertRaises(ValueError):
                identify.run(args)
            self.assertFalse(args.out.exists())


if __name__ == "__main__":
    unittest.main()
