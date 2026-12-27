// Reproduce Test 02 locally. Use a bank from tools/editions.cjs without --draw.
// node tools/score-editions.cjs <template-bank> <fresh-results-directory>
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const study = path.join(root, 'research/editions');
const python = process.env.PYTHON || path.join(root, '.venv/bin/python');
const pad = n => String(n).padStart(2, '0');
const load = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const save = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = file => hash(fs.readFileSync(file));
const stages = ['captures', 'outputs'];
const regions = ['polygon', 'default'];
const families = ['seed', 'other'];
const objects = ['radio', 'case', 'espresso', 'trainer'].map((name, i) => {
  const ids = [pad(2*i+1), pad(2*i+2)];
  const files = stages.flatMap(stage => ids.map(id => stage + '/' + id + '.png'));
  return {name, ids, files};
});

function checkInputs(bank) {
  const candidates = objects.flatMap(o => o.files);
  const missing = candidates.filter(file => !fs.existsSync(path.join(study, file)));
  assert(!missing.length, 'Incomplete trial. Missing ' + missing.join(', '));
  for (const candidate of candidates) {
    const png = fs.readFileSync(path.join(study, candidate));
    assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG ' + candidate);
    assert.equal(png.subarray(-12).toString('hex'), '0000000049454e44ae426082', 'Incomplete PNG ' + candidate);
  }
  const manifest = fs.readFileSync(path.join(study, 'frozen.sha256'), 'utf8').trim().split('\n');
  for (const line of manifest) {
    const [expected, file] = line.split('  ');
    assert.equal(digest(path.join(root, file)), expected, 'Changed frozen file ' + file);
    if (file.endsWith('/draw.json')) assert.equal(digest(path.join(bank,'draw.json')), expected, 'Different test bank');
  }
  for (const {name} of objects) for (const family of families) {
    for (let i=0; i<16; i++) {
      const file = path.join(name, family, 't' + pad(i) + '.png');
      assert(fs.existsSync(path.join(bank, file)), 'Missing template ' + file);
    }
  }
}

// PLAN.md specifies the earlier radio outline. The unmodified CLI uses a
// central square. Run both before decoding the assignments. This override
// applies only inside the child process for the planned polygon analysis.
const polygonRunner = `
import sys
sys.path.insert(0, "research/feature_lab")
import identify
identify.trace.DEFAULT = identify.trace.RADIO
identify.main()
`;
const reportName = (name, region, family) => [name, region, family].join('-') + '.json';

async function measureReference(bank, raw, object, region, family) {
  const {name, files} = object;
  const source = 'assets/' + name + '.png';
  const cli = region === 'polygon' ? ['-c', polygonRunner] : ['research/feature_lab/identify.py'];
  const file = path.join(raw, reportName(name, region, family));
  await exec(python, ['-B', ...cli, '--source', source, '--clean', source,
    '--templates', path.join(bank, name, family), '--out', file,
    ...files.map(candidate => path.join(study, candidate))], {cwd:root});
  const result = load(file);
  assert.equal(result.polygon.length, region === 'polygon' ? 13 : 4);
  assert.deepEqual(result.thresholds_strictly_greater_than, {top1:0.06, margin:0.025, ncc_after:0.7});
  assert.equal(result.files.length, files.length);
  for (const [i, row] of result.files.entries()) {
    assert.equal(row.sha256, digest(path.join(study, files[i])));
    assert.equal(Object.keys(row.correlations).length, 16);
  }
}

// Only the public pattern families are needed by the standalone detector.
// Extract those in a separate process. No slot or marked/clean assignment
// reaches either detector. The detector sees a single PNG and seed at a time.
async function measureBrowser(bank, raw) {
  const {stdout} = await exec(python, ['-B', '-c', `
import json, sys
with open(sys.argv[1]) as f:
    print(json.dumps({row["name"]:[row["seed"], row["other"]] for row in json.load(f)}))
`, path.join(bank, 'draw.json')]);
  const keys = JSON.parse(stdout);
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({deviceScaleFactor:1});
    await page.route('**/*', route => route.abort());
    const code = fs.readFileSync(path.join(root,'src/editions.js'), 'utf8');
    await page.addScriptTag({content:code});
    const report = {chrome:browser.version(), playwright:require('playwright/package.json').version,
      detectorSha256:hash(code), thresholdsInclusive:{peak:6, score:5, margin:2}, files:[]};
    for (const {name, files} of objects) {
      const [seed, other] = keys[name];
      assert.notEqual(seed, other);
      for (const file of files) {
        const bytes = fs.readFileSync(path.join(study, file));
        const uri = 'data:image/png;base64,' + bytes.toString('base64');
        const result = await page.evaluate(async ({uri, seed, other}) => {
          const image = new Image();
          image.src = uri;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext('2d').drawImage(image, 0, 0);
          return {width:canvas.width, height:canvas.height,
            seed:IGEditions.detect(canvas, seed), other:IGEditions.detect(canvas, other)};
        }, {uri, seed, other});
        assert.equal(result.width, result.height);
        if (file.startsWith('captures/')) assert.equal(result.width, 640);
        for (const family of families) {
          const {peak, score, margin, slot} = result[family];
          assert([peak, score, margin].every(Number.isFinite));
          assert.equal(slot !== null, peak >= 6 && score >= 5 && margin >= 2);
        }
        report.files.push({file, sha256:hash(bytes), ...result});
      }
    }
    save(path.join(raw, 'browser.json'), report);
  } finally { await browser.close(); }
}

function counts(rows, method) {
  const marked = rows.filter(r => r.expected !== null);
  const correct = marked.filter(r => r[method].edition === r.expected).length;
  const inconclusive = marked.filter(r => r[method].edition === null).length;
  const clean = rows.filter(r => r.expected === null);
  return {
    marked:{n:marked.length, correct, wrong:marked.length-correct-inconclusive, inconclusive},
    clean:{n:clean.length, accepted:clean.filter(r => r[method].edition !== null).length},
    unrelated:{n:rows.length, accepted:rows.filter(r => r[method].unrelated !== null).length}
  };
}

function summarize(raw) {
  // This is the first point at which the scorer loads the assigned edition
  // and learns which screenshot in each pair was marked.
  const draw = load(path.join(study, 'draw.json'));
  const browser = load(path.join(raw, 'browser.json'));
  const fromSlot = slot => slot === null ? null : pad(slot + 1);
  const fromRelease = id => id === null ? null : fromSlot(Number(id.slice(1)));
  const rows = [];
  for (const {name, files, ids} of objects) {
    const assignment = draw.find(row => row.name === name);
    assert.deepEqual(assignment.names, ids);
    const {slot, marked} = assignment;
    assert([0,1].includes(marked) && Number.isInteger(slot) && slot >= 0 && slot < 16);
    for (const [i, file] of files.entries()) {
      const expected = path.basename(file, '.png') === ids[marked] ? fromSlot(slot) : null;
      const detected = browser.files.find(row => row.file === file);
      const row = {file, object:name, expected};
      for (const region of regions) {
        const [main, other] = families.map(family => load(path.join(raw, reportName(name,region,family))).files[i]);
        assert.equal(main.sha256, detected.sha256);
        assert.equal(other.sha256, detected.sha256);
        const rank = main.ranking.indexOf('t' + pad(slot));
        row[region] = {edition:fromRelease(main.release), rank:expected && rank >= 0 ? rank + 1 : null,
          unrelated:fromRelease(other.release)};
      }
      row.browser = {edition:fromSlot(detected.seed.slot), unrelated:fromSlot(detected.other.slot)};
      rows.push(row);
    }
  }
  const totals = {};
  for (const stage of stages) {
    const subset = rows.filter(row => row.file.startsWith(stage + '/'));
    totals[stage] = {};
    for (const method of [...regions, 'browser']) totals[stage][method] = counts(subset, method);
  }
  return {numbering:'01 to 16. A null decision is inconclusive. Rank is one-based and diagnostic only.', totals, rows};
}

async function run(bank, destination) {
  checkInputs(bank);
  assert(!fs.existsSync(destination) || !fs.readdirSync(destination).length, 'Choose a fresh results directory');
  const raw = path.join(destination, 'raw');
  fs.mkdirSync(raw, {recursive:true});
  // One worker per object, keeping the template families and regions in order.
  await Promise.all([measureBrowser(bank, raw), ...objects.map(async object => {
    for (const region of regions) for (const family of families) {
      await measureReference(bank, raw, object, region, family);
    }
  })]);
  checkInputs(bank);
  const reports = fs.readdirSync(raw).filter(file => file.endsWith('.json')).sort();
  assert.equal(reports.length, 17);
  const manifest = reports.map(file => digest(path.join(raw,file)) + '  raw/' + file + '\n').join('');
  fs.writeFileSync(path.join(destination, 'raw.sha256'), manifest, {flag:'wx'});
  console.log('Saved the 17 raw reports and checksums. Joining the assignments now.');
  const result = summarize(raw);
  save(path.join(destination, 'summary.json'), result);
  console.log(JSON.stringify(result.totals, null, 2));
}

if (process.argv.length !== 4) throw Error('Usage: node tools/score-editions.cjs <template-bank> <fresh-results-directory>');
run(path.resolve(process.argv[2]), path.resolve(process.argv[3])).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
