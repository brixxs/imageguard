/* All local PNG and JPEG examples from scikit-image 0.26.0, sorted by filename.
   node tests/editions.holdout.cjs path/to/skimage/data [result.json]
   Screenshots stay in memory. The JSON report includes filenames and public test seeds. */
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const detector = path.resolve(__dirname, '../src/editions.js');
const prefix = 'Brixxs ImageGuard/editions-holdout/v1/';
const conditions = ['clean', 'marked', 'wrongSeed'];
const views = ['screenshot', 'jpeg71', 'resize320'];
const hash = data => createHash('sha256').update(data).digest('hex');

function assignment(file) {
  const digest = label => hash(prefix + label + '/' + file);
  const seed = digest('mark').slice(0, 32);
  const wrongSeed = digest('other').slice(0, 32);
  assert.notEqual(seed, wrongSeed);
  const slot = parseInt(digest('slot').slice(0, 1), 16);
  return {seed, wrongSeed, slot};
}

function summarize(results) {
  const summary = {n: results.length};
  for (const condition of conditions) {
    summary[condition] = {};
    for (const view of views) {
      let correct = 0, inconclusive = 0, wrong = 0;
      for (const row of results) {
        const {slot, score, margin, peak} = row[condition][view];
        assert(slot === null || (Number.isInteger(slot) && slot >= 0 && slot < 16));
        assert([score, margin, peak].every(Number.isFinite));
        if (slot === null) inconclusive++;
        else if (condition === 'marked' && slot === row.slot) correct++;
        else wrong++;
      }
      assert.equal(correct + inconclusive + wrong, results.length);
      const counts = {correct, inconclusive, wrong};
      // In either negative control, an abstention is a correct rejection.
      if (condition !== 'marked') counts.correctRejections = inconclusive;
      summary[condition][view] = counts;
    }
  }
  return summary;
}

async function setup(page, frozenCode) {
  await page.setContent('<style>body{margin:0;background:white}canvas{display:block;width:640px;height:auto}</style>');
  await page.addScriptTag({content:frozenCode});
  await page.evaluate(() => {
    window.loadCanvas = async uri => {
      const image = new Image();
      image.src = uri;
      await image.decode();
      const c = document.createElement('canvas');
      c.width = image.naturalWidth;
      c.height = image.naturalHeight;
      c.getContext('2d').drawImage(image, 0, 0);
      return c;
    };
    window.renderedViews = async uri => {
      const screenshot = await loadCanvas(uri);
      if (screenshot.width !== 640) throw Error('Expected a 640 CSS pixel capture at DPR 1');
      const jpeg71 = await loadCanvas(screenshot.toDataURL('image/jpeg', 0.71));
      const resize320 = document.createElement('canvas');
      resize320.width = 320;
      resize320.height = Math.max(1, Math.round(screenshot.height / 2));
      const ctx = resize320.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(screenshot, 0, 0, resize320.width, resize320.height);
      return {screenshot, jpeg71, resize320};
    };
  });
}

async function sample(page, dir, file) {
  const raw = fs.readFileSync(path.join(dir, file));
  const mime = /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
  const src = 'data:' + mime + ';base64,' + raw.toString('base64');
  const {seed, wrongSeed, slot} = assignment(file);
  const size = await page.evaluate(async ({src, seed, slot}) => {
    const clean = await loadCanvas(src);
    const copy = document.createElement('canvas');
    copy.width = clean.width;
    copy.height = clean.height;
    copy.getContext('2d').drawImage(clean, 0, 0);
    const marked = await IGEditions.mark(copy, seed, slot);
    if (clean.width !== marked.width || clean.height !== marked.height) {
      throw Error('The marked photo must keep its native dimensions.');
    }
    window.images = {clean, marked};
    return [clean.width, clean.height];
  }, {src, seed, slot});
  const row = {file, sha256:hash(raw), size, slot, seed, wrongSeed, screenshotSha256:{}};
  for (const condition of ['clean', 'marked']) {
    await page.evaluate(key => document.body.replaceChildren(window.images[key]), condition);
    const bytes = await page.locator('canvas').screenshot({type:'png'});
    row.screenshotSha256[condition] = hash(bytes);
    const uri = 'data:image/png;base64,' + bytes.toString('base64');
    const measurements = await page.evaluate(async ({uri, seed, wrongSeed, condition}) => {
      const captures = await renderedViews(uri);
      const values = {};
      for (const [view, canvas] of Object.entries(captures)) {
        const measure = async id => {
          const {slot, score, margin, peak} = await IGEditions.detect(canvas, id);
          return {slot, score, margin, peak};
        };
        values[view] = {observed:await measure(seed)};
        if (condition === 'marked') values[view].wrongSeed = await measure(wrongSeed);
      }
      return values;
    }, {uri, seed, wrongSeed, condition});
    row[condition] = Object.fromEntries(views.map(view => [view, measurements[view].observed]));
    if (condition === 'marked') {
      row.wrongSeed = Object.fromEntries(views.map(view => [view, measurements[view].wrongSeed]));
    }
  }
  return row;
}

async function run(dir, output) {
  const files = fs.readdirSync(dir).filter(file => /\.(png|jpe?g)$/i.test(file)).sort();
  assert(files.length, 'Empty image sample set');
  const frozenCode = fs.readFileSync(detector, 'utf8');
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({viewport:{width:700, height:1600}, deviceScaleFactor:1});
    await page.route('**/*', route => route.abort());
    await setup(page, frozenCode);
    const results = [];
    for (const file of files) results.push(await sample(page, dir, file));
    const summary = summarize(results);
    const report = {
      dataset:'scikit-image 0.26.0 example directory, all PNG/JPEG files',
      browser:browser.version(), playwright:require('playwright/package.json').version,
      widthCss:640, deviceScaleFactor:1, jpegQuality:0.71, resizedWidth:320,
      assignmentPrefix:prefix, detectorSha256:hash(frozenCode),
      scriptSha256:hash(fs.readFileSync(__filename)), summary, results
    };
    assert.equal(hash(fs.readFileSync(detector)), report.detectorSha256, 'Detector changed during run');
    if (output) {
      assert.equal(path.extname(output), '.json');
      fs.writeFileSync(output, JSON.stringify(report,null,2) + '\n');
    }
    console.log(JSON.stringify(summary,null,2));
  } finally {
    await browser.close();
  }
}

if (!process.argv[2]) throw Error('Supply the local scikit-image data directory');
run(process.argv[2], process.argv[3]).catch(err => {console.error(err); process.exitCode = 1;});
