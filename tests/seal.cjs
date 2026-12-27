/* node tests/seal.cjs [report.json] – requires Playwright and local Chrome */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const radio = 'data:image/png;base64,' + fs.readFileSync(path.resolve(__dirname, '../assets/radio.png')).toString('base64');

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 760, height: 760 } });
  await page.setContent('<style>body{margin:0}canvas{display:block;width:640px;height:640px}</style>');
  await page.addScriptTag({path: path.resolve(__dirname, '../src/seal.js')});
  const data = await page.evaluate(async (src) => {
    const make = (width = 1024, height = width) => {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      return c;
    };
    const load = async url => {
      const i = new Image();
      i.src = url;
      await i.decode();
      const c = make(i.width,i.height);
      c.getContext('2d').drawImage(i,0,0);
      return c;
    };
    const test = c => {
      let {score, found, alignmentScore} = IGSeal.detect(c);
      return {found, score: +score.toFixed(3), peak: +alignmentScore.toFixed(3)};
    };
    window.measurePng = async uri => test(await load(uri));
    const copy = (c, size = 640, dx = 0, dy = 0, expand = 0) => {
      let d = make(size);
      d.getContext('2d').drawImage(c, dx, dy, size + expand, size + expand);
      return d;
    };
    const jpeg = async (c, quality) => load(c.toDataURL('image/jpeg', quality));
    const raw = await load(src);
    const seal = IGSeal.apply(raw);
    const low = IGSeal.apply(raw,0.5);
    const pix = c => c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const a = pix(raw), b = pix(seal);
    let sum = 0, max = 0;
    for (let i = 0; i < a.length; i++) {
      if ((i & 3) === 3) continue;
      const d = a[i] - b[i];
      sum += d*d;
      max = Math.max(max, Math.abs(d));
    }
    const psnr = +(10 * Math.log10(255 * 255 * 3 * raw.width * raw.height / sum)).toFixed(2);
    const rows = {};
    for (const [label, c] of [['control',raw],['seal',seal],['low',low]]) {
      rows[label] = {
        png: test(c),
        scale640: test(copy(c)),
        scale320: test(copy(c,320)),
        jpeg85: test(await jpeg(c,0.85)),
        scale640jpeg71: test(await jpeg(copy(c),0.71)),
        shift: test(copy(c,640,8,-9)),
        crop: test(copy(c,640,-6,-6,12)),
        crop10pct: test(copy(c,640,-36,-36,72)),
        crop25pct: test(copy(c,640,-107,-107,214)),
      };
    }
    // Generated standalone controls. No repeated photographs or online data.
    let state = 0x3cde201a;
    const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const synth = [];
    for (let n = 0; n < 36; n++) {
      const canvas = make(480 + (n % 4) * 128,480);
      const g = canvas.getContext('2d');
      g.fillStyle = '#d9d8d0';
      g.fillRect(0,0,canvas.width,canvas.height);
      if (n % 3 === 0) {
        for (let j = 0; j < 80; j++) {
          g.fillStyle = 'hsl(' + rand() * 360 + ',53%,55%)';
          g.fillRect(rand()*canvas.width,rand()*480,rand()*190,rand()*190);
        }
      } else if (n % 3 === 1) {
        g.fillStyle = '#161616';
        for (let j = 0; j < 22; j++) {
          g.font = (12 + ~~(rand()*14)) + 'px Arial';
          g.fillText('Brixxs ' + rand().toFixed(17) + ' — ImageGuard ' + j,rand()*120,22*j);
        }
      } else {
        const image = g.getImageData(0,0,canvas.width,canvas.height);
        for (let j = 0; j < image.data.length; j += 4) {
          image.data[j] = image.data[j+1] = image.data[j+2] = rand()*255;
        }
        g.putImageData(image,0,0);
      }
      synth.push({type: ['shapes','type','noise'][n%3], clean:test(canvas), marked:test(IGSeal.apply(canvas))});
    }
    window.sources = {raw, seal, low};
    return {image:[raw.width,raw.height], maxDelta:max, psnr, rows, synth};
  }, radio);
  for (const k of ['raw','seal','low']) {
    await page.evaluate(label => {document.body.replaceChildren(window.sources[label]);}, k);
    const png = await page.locator('canvas').screenshot();
    data.rows[k === 'raw' ? 'control' : k].screenshot = await page.evaluate(uri => window.measurePng(uri), 'data:image/png;base64,' + png.toString('base64'));
  }
  data.browser = browser.version();
  data.synthetic = {};
  for (const type of ['shapes','type','noise']) {
    const cases = data.synth.filter(r => r.type === type);
    data.synthetic[type] = {
      n: cases.length, falsePositives: cases.filter(r => r.clean.found).length,
      truePositives: cases.filter(r => r.marked.found).length,
      maxNullScore: Math.max(...cases.map(r => r.clean.score)),
    };
  }
  const {synth,...summary} = data;
  console.log(JSON.stringify(summary,null,2));
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(data,null,2) + '\n');
  assert(data.maxDelta <= 2 && data.psnr > 40);
  assert(!synth.some(r => r.clean.found));
  assert(!Object.values(data.rows.control).some(r => r.found));
  for (const k of ['png','scale640','scale320','jpeg85','scale640jpeg71','shift','crop','crop10pct','screenshot']) {
    assert(data.rows.seal[k].found, k);
  }
  await page.close();
}
(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless:true});
  try { await run(browser); } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
