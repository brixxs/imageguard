"""Known-answer controls. No generated photos or treatment assignments are used."""
from pathlib import Path
import base64
import os
import subprocess
import tempfile
import json
import unittest

import cv2 as cv
import numpy as np
from PIL import Image

import score as s


def paint(neutral, layout, obj, pattern, contrast):
    """Put new, arbitrary strokes on the marked end of each known shaft."""
    img = neutral.copy()
    # Transpose only the view so writing through it updates the same image.
    view = img if obj == "rack" else img.transpose(1, 0, 2)
    for spec, label in zip(layout, pattern, strict=True):
        x, y, w, h, reach, t = s.canonical(spec, obj)
        base = view[y+h+2, x].astype(int)
        value = base + (contrast if obj == "rack" else -contrast)
        assert np.all((value >= 0) & (value <= 255))
        if label in (s.AXES[obj][0], "B"):
            view[y+h-t:y+h, x-reach:x] = value
        if label in (s.AXES[obj][1], "B"):
            view[y+h-t:y+h, x+w:x+w+reach] = value
    return img


class Controls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cv.setNumThreads(1)
        cls.layout = json.loads((s.HERE / "layout.json").read_bytes())
        cls.clean, cls.readers = {}, {}
        for obj in s.AXES:
            path = s.HERE / "captures" / (obj + "-neutral.png")
            rgb, _ = s.f.read_image(path)
            cls.clean[obj] = rgb
            cls.readers[obj] = s.Reader(obj, cls.layout[obj], rgb)

    def sample(self, obj, pattern, level=24):
        return paint(self.clean[obj], self.layout[obj], obj, pattern, level)

    def check(self, obj, frame, expected, status="ok"):
        data = self.readers[obj].classify(frame)
        self.assertEqual(data["status"], status, data["registration"])
        self.assertEqual(data["reading"], expected, (obj, data["details"]))

    def test_controls(self):
        for obj, labels in s.AXES.items():
            for pattern in (labels*4, labels[::-1]*4):
                clean = self.sample(obj, pattern)
                for side in (320, 640, 960):
                    self.check(obj, cv.resize(clean, (side, side), interpolation=cv.INTER_AREA), pattern)
                for level in (5, 12, 48, 96):
                    self.check(obj, self.sample(obj, pattern, level), pattern)

    def test_abstentions(self):
        for obj, labels in s.AXES.items():
            self.check(obj, self.clean[obj], "?"*8)
            self.check(obj, self.sample(obj, "B"*8), "?"*8)
            self.check(obj, self.sample(obj, labels*4, 2), "?"*8)
            self.check(obj, self.sample(obj, labels*3+"B-"), labels*3+"??")
            image = self.sample(obj, labels*4)
            x, y, w, h = (self.layout[obj][0][key] for key in ("x", "y", "w", "h"))
            image[y:y+h, x:x+w] = image[y-2, x-2]
            self.check(obj, image, "?"+(labels*4)[1:])

    def test_rotation_and_compression(self):
        for obj, labels in s.AXES.items():
            src = self.sample(obj, labels*4)
            matrix = cv.getRotationMatrix2D((320, 320), 3, .88)
            matrix[:, 2] += [8, -9]
            self.check(obj, cv.warpAffine(src, matrix, (640, 640)), labels*4)
            data = cv.imencode(".jpg", src, [cv.IMWRITE_JPEG_QUALITY, 78])[1]
            self.check(obj, cv.imdecode(data, cv.IMREAD_COLOR), labels*4)

    def test_wrong_product(self):
        for obj in s.AXES:
            other = "console" if obj == "rack" else "rack"
            self.check(obj, self.clean[other], "?"*8, "registration_failed")
            self.check(obj, np.zeros_like(self.clean[obj]), "?"*8, "registration_failed")

    @unittest.skipUnless(os.getenv("ENDS_BROWSER") == "1", "Optional Chrome fixture verification")
    def test_browser(self):
        # Get each screenshot through the browser compositor, not a canvas export.
        js = r"""
        (async()=>{
          const browser=await require('playwright').chromium.launch({channel:'chrome'});
          try{
            const p=await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
            await p.setContent('<style>body{margin:0}canvas{display:block}</style>');
            await p.addScriptTag({path:'research/ends/fixture.js'});
            for(const obj of ['rack','console']){
              const letters=obj==='rack'?'LR':'UD';
              for(const a of ['',letters,letters.split('').reverse().join('')]){
                const pattern=(a||letters).repeat(4),contrast=a?24:0;
                await p.evaluate(({obj,pattern,contrast})=>{
                  document.body.replaceChildren(IGEndsFixture.draw(obj,pattern,contrast));
                },{obj,pattern,contrast});
                for(const size of [640,320,960]){
                  await p.evaluate(w=>document.querySelector('canvas').style.width=w+'px',size);
                  const pixels=(await p.locator('canvas').screenshot()).toString('base64');
                  console.log(JSON.stringify({obj,expected:a?pattern:'????????',size,pixels}));
                }
              }
            }
          }finally{await browser.close()}
        })().catch(err=>{console.error(err);process.exitCode=1});
        """
        lines = subprocess.check_output(["node", "-e", js], cwd=Path(__file__).resolve().parents[2])
        self.assertEqual(len(lines.splitlines()), 18)
        for line in lines.splitlines():
            item = json.loads(line)
            raw = np.frombuffer(base64.b64decode(item["pixels"]), dtype=np.uint8)
            rgb = cv.cvtColor(cv.imdecode(raw, cv.IMREAD_COLOR), cv.COLOR_BGR2RGB)
            self.assertEqual(rgb.shape, (item["size"], item["size"], 3))
            self.check(item["obj"], rgb, item["expected"])

    def test_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            manifest = folder / "manifest.json"
            Image.fromarray(self.sample("rack", "RRRRRRRR")).save(folder / "test.png")
            item = dict(id="x", object="rack", output="test.png", expected="LLLLLLLL")
            manifest.write_text(json.dumps([item, dict(item, id="y", output="missing.png")]))
            result = s.run(s.HERE, manifest)
            json.dumps(result, allow_nan=False)
            self.assertEqual(result["rows"][0]["reading"], "RRRRRRRR")
            self.assertEqual(result["rows"][1]["status"], "input_error")
            manifest.write_text(json.dumps([item, item]))
            with self.assertRaises(ValueError):
                s.run(s.HERE, manifest)


if __name__ == "__main__":
    unittest.main()
