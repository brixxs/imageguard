// Validate the Gemini addendum and print its paired comparison without network calls.
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { resolve } = require('node:path');
const manifest = require('./manifest.json');
const report = require('./local.json');
const historical = require('../contour/local.json');
const previous = require('../contour/manifest.json');
const assignment = require('../contour/assignment.json');
const targets = require('../contour/targets.json');
const read = file => readFileSync(resolve(__dirname, file));
const sha = file => createHash('sha256').update(read(file)).digest('hex');
const fixed = value => value.toFixed(5);
const args = process.argv.slice(2);
assert([0, 2].includes(args.length), 'Optional arguments: UPLOAD_DIR DOWNLOAD_DIR');

for (const line of read('../contour/frozen.sha256').toString().trimEnd().split('\n')) {
  const [expected, file] = line.split('  ');
  assert.equal(sha('../contour/' + file), expected, file);
}
assert.equal(report.manifest_sha256, sha('manifest.json'));
assert.equal(historical.manifest_sha256, sha('../contour/manifest.json'));
for (const dataset of [report, historical]) {
  assert.equal(dataset.script_sha256, sha('../contour/local.py'));
  assert.equal(dataset.registration_sha256, sha('../field/fidelity.py'));
  assert.equal(dataset.targets_sha256, sha('../contour/targets.json'));
  assert.equal(dataset.protocol, 'detail-v1');
  assert.equal(dataset.side, 640);
  assert.equal(dataset.tolerance_px, 1);
  assert.equal(dataset.radius_per_axis_px, 4);
}

const ids = ['R01', 'R02', 'R03', 'R04'];
assert.deepEqual(manifest.map(m => m.id), ids);
assert.deepEqual(report.rows.map(r => r.id), ids);
assert.deepEqual(readdirSync(resolve(__dirname, 'outputs')).sort(), ids.map(id => id + '.jpg'));
assert.deepEqual(report.counts, {total: ids.length, ok: ids.length, registration_failed: 0,
  input_error: 0, scored_targets: ids.length * 4, invalid_targets: 0});

function verify(meta, data, root) {
  const {id, object, service, capture, inputSHA, output, outputSHA} = meta;
  const row = data.rows.find(r => r.id === id);
  assert.equal(service, 'gemini');
  assert.equal(sha(root + capture), inputSHA, capture);
  assert.equal(sha(root + output), outputSHA, output);
  assert.equal(row.object, object);
  assert.equal(row.output, output);
  assert.equal(row.sha256, outputSHA);
  assert.equal(row.status, 'ok');
  assert.equal(data.references[object], sha('../field/captures/' + object + '-clean.png'));
  assert.equal(row.targets.length, targets[object].length);
  row.targets.forEach((detail, i) => {
    assert.equal(detail.status, 'ok');
    assert.equal(detail.id, targets[object][i].id);
    assert.deepEqual(detail.box, targets[object][i].box);
    assert(Number.isFinite(detail.global_fit.edge_f1) && detail.global_fit.edge_f1 >= 0);
    assert(detail.local_fit.edge_f1 >= detail.global_fit.edge_f1 && detail.local_fit.edge_f1 <= 1);
  });
  return row;
}

const pairs = new Map();
for (const meta of manifest) {
  const {id, object, mode} = meta;
  assert.equal(assignment[id], object + '-' + mode);
  assert.equal(meta.capture, '../contour/captures/' + assignment[id] + '.png');
  assert.equal(meta.output, 'outputs/' + id + '.jpg');
  if (args.length) {
    assert.equal(sha(resolve(args[0], id + '.png')), meta.inputSHA, id + ' upload');
    assert.equal(sha(resolve(args[1], id + '.jpg')), meta.outputSHA, id + ' download');
  }
  if (!pairs.has(object)) pairs.set(object, {});
  const pair = pairs.get(object);
  assert(!pair[mode]);
  pair[mode] = verify(meta, report, '');
}

const count = {higher: 0, equal: 0, lower: 0};
for (const [object, {clean, medium}] of pairs) {
  // The earlier clean generation on the same interface provides context for variation.
  const prior = previous.find(m => m.service === 'gemini' && m.object === object &&
    m.mode === 'clean' && m.run === 'prior');
  assert.equal(prior.inputSHA, report.references[object]);
  const old = verify(prior, historical, '../contour/');
  const rows = [old, clean, medium];
  console.log(object, rows.map(r => r.id).join(' → '));
  console.log('  Interior F1:', rows.map(r => fixed(r.whole.edge_f1)).join(' → '));
  console.log('  Scale:', rows.map(r => fixed(r.registration.scale)).join(' → '));
  console.log('  Detail | global clean | global medium | local prior | local clean | local medium');
  clean.targets.forEach(({id}, i) => {
    const local = rows.map(r => r.targets[i].local_fit.edge_f1);
    const global = [clean, medium].map(r => r.targets[i].global_fit.edge_f1);
    count[local[2] > local[1] ? 'higher' : local[2] < local[1] ? 'lower' : 'equal']++;
    console.log(' ', [id, ...global.map(fixed), ...local.map(fixed)].join(' | '));
  });
}
console.log('Local F1, medium vs fresh clean:', count);

const answers = require('./readings.json');
assert.deepEqual(Object.keys(answers).sort(), ['G03','G07',...ids]);
for (const reader of ['A','B']) {
  const values = Object.values(answers).map(x => x[reader]);
  assert.equal(new Set(values.map(r => r.label)).size, 6);
  assert(values.every(r => r.calls === '1111'));
}
console.log('Eight features preserved across two new Nano Banana pairs.');
