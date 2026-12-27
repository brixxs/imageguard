/* node tests/seal.holdout.cjs path/to/skimage/data [result.json]
   Frozen detector, full set of PNG/JPEG files installed with scikit-image 0.26.0.
   No unpublished photos or live service calls. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function run(browser, dir) {
  const page = await browser.newPage({ viewport:{ width:700, height:1600 } });
  await page.setContent('<style>body{margin:0}canvas{display:block;width:640px;height:auto}</style>');
  await page.addScriptTag({path:path.resolve(__dirname,'../src/seal.js')});
  await page.evaluate(() => {
    window.loadImage = async uri => {
      const i = new Image();
      i.src = uri;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.width;
      c.height = i.height;
      c.getContext('2d').drawImage(i,0,0);
      return c;
    };
    window.detectScreenshot = async uri => {
      const c = await loadImage(uri);
      const jpeg = await loadImage(c.toDataURL('image/jpeg', 0.71));
      const vals = img => {
        const {score, alignmentScore, found} = IGSeal.detect(img);
        return {found, score: +score.toFixed(3), peak: +alignmentScore.toFixed(3)};
      };
      return {screenshot:vals(c), jpeg:vals(jpeg)};
    };
  });
  const files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
  if (!files.length) throw Error('Empty image sample set');
  const results = [];
  for (const file of files) {
    const src = 'data:image/' + (/\.png$/i.test(file) ? 'png' : 'jpeg') + ';base64,' +
      fs.readFileSync(path.join(dir,file)).toString('base64');
    const size = await page.evaluate(async url => {
      const c = await loadImage(url);
      window.images = {control:c, marked:IGSeal.apply(c,1)};
      return [c.width,c.height];
    },src);
    const row = {file, size};
    for (const k of ['control','marked']) {
      await page.evaluate(key => document.body.replaceChildren(window.images[key]),k);
      const png = await page.locator('canvas').screenshot();
      row[k] = await page.evaluate(uri => window.detectScreenshot(uri), 'data:image/png;base64,' + png.toString('base64'));
    }
    results.push(row);
  }
  const summary = {n:results.length};
  for (const k of ['control','marked']) {
    summary[k] = {screenshot:results.filter(r => r[k].screenshot.found).length,
      screenshotThenJpeg:results.filter(r => r[k].jpeg.found).length};
  }
  console.log(summary);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({browser: browser.version(), summary, results},null,2) + '\n');
}
(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try { await run(browser, process.argv[2]); } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
