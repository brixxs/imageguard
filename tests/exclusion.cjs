// Test the decoded-pixel boundary of IGPrevent.withhold in Chrome.
// node tests/exclusion.cjs [new-report.json]   (no images written)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const study = path.join(root, 'research/prevention');
const renderer = path.join(root, 'src/prevent.js');
const manifest = path.join(study, 'captures/manifest.json');
const pinpoint = path.join(study, 'pinpoint.json');
const extraManifest = path.join(study, 'captures/pinpoint-manifest.json');
const widths = [640, 320, 960];
const changes = ['original', 'black', 'white', 'invert', 'rgba', 'outside'];
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = file => hash(fs.readFileSync(file));
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function profiles() {
  const main = read(manifest);
  const items = main.rows.filter(r => r.profile).map(r => ({
    name:r.name, group:'omit', profile:r.profile, expected:r.mask.excluded,
    sha:r.files[r.name + '-omit.png'], chrome:main.chrome, source:r.source
  }));
  assert.deepEqual(items.map(p => p.name).sort(), ['case','radio']);
  if (fs.existsSync(pinpoint)) {
    const points = read(pinpoint);
    const extra = fs.existsSync(extraManifest) ? read(extraManifest) : null;
    assert.deepEqual(points.map(p => p.name).sort(), ['case','espresso','radio','trainer']);
    for (const {name, x, y, radius, texture} of points) {
      const row = extra?.data.find(m => m.name === name + '-pinpoint.png');
      if (extra) assert(row, 'Missing recorded pinpoint profile for ' + name);
      items.push({name, group:'pinpoint', profile:{x,y,radius,texture}, expected:row?.excluded,
        sha:row?.sha256, chrome:extra?.chrome, source:main.rows.find(r => r.name === name).source});
    }
  }
  return items;
}

// This fixture builds its own mask from the profile and pixel centers. It
// never uses a pixel list, bounding box, count or output from the renderer.
async function prepare({image, profile}) {
  const img = new Image();
  img.src = image;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  if (w !== 1024 || h !== 1024) throw Error('Expected 1024 x 1024 source');
  function canvas() {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  const clean = canvas();
  clean.getContext('2d').drawImage(img, 0, 0);
  const readPixels = c => c.getContext('2d').getImageData(0,0,w,h).data;
  const source = readPixels(clean);
  const mask = new Uint8Array(w*h);
  const r = profile.radius * Math.min(w,h);
  let count = 0;
  for (let i=0; i<mask.length; i++) {
    if (source[4*i+3] !== 255) throw Error('Expected opaque source');
    const dx = i%w + 0.5 - profile.x*w;
    const dy = Math.floor(i/w) + 0.5 - profile.y*h;
    const d2 = dx*dx + dy*dy;
    if (d2 <= r*r) { mask[i] = 1; count++; }
    else if (d2 <= (r+12)**2) mask[i] = 2;
  }
  function differences(before, after) {
    const n = {inside:0, ring:0, rest:0};
    for (let i=0,k=0; i<mask.length; i++,k+=4) {
      if (before[k] !== after[k] || before[k+1] !== after[k+1] ||
          before[k+2] !== after[k+2] || before[k+3] !== after[k+3]) {
        if (mask[i] === 1) n.inside++;
        else if (mask[i] === 2) n.ring++;
        else n.rest++;
      }
    }
    return n;
  }

  let baseline;
  window.renderTrial = async change => {
    const data = source.slice();
    let state = 0x7b301204;
    const randomByte = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) >>> 24;
    for (let i=0,k=0; i<mask.length; i++,k+=4) {
      if (change === 'outside' && mask[i] === 2) data.set([255,0,255,255], k);
      if (mask[i] !== 1) continue;
      switch (change) {
        case 'black': case 'white':
          data.fill(change === 'black' ? 0 : 255, k, k+3);
          break;
        case 'invert':
          for (let j=k; j<k+3; j++) data[j] = 255-data[j];
          break;
        case 'rgba':
          for (let j=k; j<k+3; j++) data[j] = randomByte();
          data[k+3] = randomByte() % 255; // every original pixel was opaque
          break;
      }
    }
    const input = change === 'original' ? clean : canvas();
    if (input !== clean) input.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
    // Compare the actual canvas readback, including premultiplied-alpha rounding.
    const decoded = readPixels(input);
    const result = IGPrevent.withhold(input, profile);
    const output = readPixels(result.canvas);
    if (change === 'original') baseline = output;
    document.body.replaceChildren(result.canvas);
    const png = await new Promise((resolve, reject) => {
      result.canvas.toBlob(blob => {
        if (!blob) return reject(Error('PNG encoding failed'));
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(blob);
      }, 'image/png');
    });
    return {changedInput:differences(source,decoded), changedOutput:differences(baseline,output),
      alteredByRenderer:differences(decoded,output), excluded:result.excluded, shift:result.shift, png};
  };
  return count;
}

async function check(page, chrome, item) {
  const {name, group, profile, expected} = item;
  const label = name + '-' + group;
  const src = fs.readFileSync(path.join(root, 'assets', name + '.png'));
  assert.equal(hash(src), item.source, 'Changed source ' + name);
  const image = 'data:image/png;base64,' + src.toString('base64');
  const count = await page.evaluate(prepare, {image, profile});
  assert(count > 0);
  if (expected !== undefined) assert.equal(count, expected, 'Unexpected profile area ' + label);
  const trials = {};
  let baseline;
  for (const change of changes) {
    const {png, ...stats} = await page.evaluate(key => window.renderTrial(key), change);
    const {changedInput:input, changedOutput:output, alteredByRenderer:rendered} = stats;
    const control = change === 'outside';
    const id = label + ' ' + change;
    assert.equal(stats.excluded, count, id + ' renderer area');
    assert.equal(input.rest, 0, id + ' changed unrelated pixels');
    assert.equal(rendered.ring + rendered.rest, 0, id + ' altered the exterior');
    assert.equal(input.ring > 0, control, id + ' source ring');
    if (change === 'original' || control) assert.equal(input.inside, 0, id);
    else assert(input.inside > 0, id + ' must change the interior');
    if (change === 'invert' || change === 'rgba') assert.equal(input.inside, count, id);
    assert.equal(output.inside > 0, control, id + ' reconstructed interior');
    assert.equal(output.ring, input.ring, id + ' retained ring');
    assert.equal(output.rest, 0, id + ' unrelated pixels');
    const bytes = {export:Buffer.from(png,'base64')};
    for (const width of widths) {
      const canvas = page.locator('canvas');
      await canvas.evaluate((c,w) => { c.style.width = w + 'px'; }, width);
      bytes[width] = await canvas.screenshot({type:'png'});
    }
    if (!baseline) {
      baseline = bytes;
      if (item.sha) {
        assert.equal(digest(path.join(study, 'captures', label + '.png')), item.sha);
        if (chrome === item.chrome) assert.equal(hash(bytes[640]), item.sha, 'Baseline mismatch ' + label);
      }
    }
    const sha256 = {};
    for (const [key, buffer] of Object.entries(bytes)) {
      const size = key === 'export' ? 1024 : Number(key);
      assert.equal(buffer.readUInt32BE(16), size, id + ' width');
      assert.equal(buffer.readUInt32BE(20), size, id + ' height');
      assert.equal(buffer.equals(baseline[key]), !control, id + ' PNG comparison ' + key);
      sha256[key] = hash(buffer);
    }
    trials[change] = {...stats, sha256};
  }
  console.log(label, count, 'pixels. All interior replacements matched. Exterior control differed.');
  return {name, group, profile, source:item.source, excluded:count,
    matchedStudyCapture:item.sha ? hash(baseline[640]) === item.sha : null, trials};
}

async function main(output) {
  if (output && (path.extname(output) !== '.json' || fs.existsSync(output))) throw Error('Use a new JSON path');
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const report = {chrome:browser.version(), playwright:require('playwright/package.json').version,
      widths, deviceScaleFactor:1, renderer:digest(renderer), test:digest(__filename),
      manifest:digest(manifest), pinpoint:fs.existsSync(pinpoint) ? digest(pinpoint) : null, profiles:[]};
    const page = await browser.newPage({viewport:{width:1024,height:1024}, deviceScaleFactor:1});
    await page.route('**/*', route => route.abort());
    await page.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await page.addScriptTag({path:renderer});
    for (const item of profiles()) report.profiles.push(await check(page, report.chrome, item));
    assert.equal(digest(renderer), report.renderer);
    assert.equal(digest(manifest), report.manifest);
    if (report.pinpoint) assert.equal(digest(pinpoint), report.pinpoint);
    if (output) {
      fs.mkdirSync(path.dirname(output), {recursive:true});
      fs.writeFileSync(output, JSON.stringify(report,null,2)+'\n', {flag:'wx'});
    }
    console.log('Chrome', report.chrome, 'passed', report.profiles.length, 'profiles at 1024, 640, 320 and 960 pixels.');
  } finally { await browser.close(); }
}

main(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
