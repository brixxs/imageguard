// Check the public reports against the archived inputs, outputs and both protocols.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
process.chdir(path.resolve(__dirname,'..'));
const dir='research/prevention/';
const load=f=>JSON.parse(fs.readFileSync(dir+f+'.json','utf8'));
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for(const f of ['frozen','pinpoint']){
  for(const line of fs.readFileSync(dir+f+'.sha256','utf8').trim().split('\n')){
    const [sha,file]=line.split('  ');
    assert.equal(hash(file),sha,file);
  }
}
const study=load('scores');
const assignment={...load('assignments'),...load('draw')};
const {rows}=study;
assert.equal(rows.length,20);
assert.equal(Object.keys(assignment).length,20);
assert.equal(new Set(rows.map(r=>r.outputSHA256)).size,20);
for(const [i,row] of rows.entries()){
  const id='P'+String(i+1).padStart(2,'0');
  assert.equal(row.id,id);
  assert.equal(row.input,assignment[id]);
  assert.equal(row.screen,'captures/'+row.input+'.png');
  assert.equal(row.output,'outputs/'+id+'.jpg');
  for(const k of ['screen','output'])assert.equal(hash(dir+row[k]),row[k+'SHA256'],row[k]);
  assert.equal(row.reviewers.length,2);
  assert(row.reviewers.every(v=>v.score===Number(row.targetPresent)));
  assert.equal(row.recognizable,true);
  assert.equal(row.otherFive,i<12?'11111':null);
}
for(const block of [rows.slice(0,12),rows.slice(12)]){
  for(const j of [0,1]){
    const order=block.map(r=>r.reviewers[j].label).sort().join('');
    assert.equal(order,'ABCDEFGHIJKL'.slice(0,block.length));
  }
  assert.equal(block.filter(r=>r.input.endsWith('-clean')).length,4);
  for(const variant of block.filter(r=>!r.input.endsWith('-clean'))){
    const [name,method]=variant.input.split('-');
    const control=block.find(r=>r.input===name+'-clean');
    assert(control.targetPresent);
    assert.equal(variant.targetPresent,['guard','optics'].includes(method));
  }
}
for(const name of ['visibility','pinpoint-visibility','omit']){
  const report=load(name);
  assert.equal(report.script_sha256,hash(dir+'visibility.py'));
  for(const record of report.rows)for(const k of ['clean','candidate']){
    assert.equal(hash(dir+'captures/'+record[k]),record[k+'_sha256']);
  }
}
const data=load('exclusion');
assert.equal(data.renderer,hash('src/prevent.js'));
assert.equal(data.test,hash('tests/exclusion.cjs'));
assert.equal(data.profiles.length,6);
for(const item of data.profiles){
  assert.equal(item.source,hash('assets/'+item.name+'.png'));
  const trials=item.trials,ref=trials.original.sha256;
  assert.equal(ref[640],hash(dir+'captures/'+item.name+'-'+item.group+'.png'));
  assert.deepEqual(Object.keys(ref).sort(),['320','640','960','export']);
  for(const change of ['black','white','invert','rgba'])assert.deepEqual(trials[change].sha256,ref);
  for(const size of Object.keys(ref))assert.notEqual(trials.outside.sha256[size],ref[size]);
}
for(const f of ['docs/README.nl.md',dir+'README.md',dir+'EXCLUSION.md',dir+'VISIBILITY.md',dir+'OPTICS.md']){
  for(const m of fs.readFileSync(f,'utf8').matchAll(/\]\((?!https?:)([^)]+)\)/g)){
    assert(fs.existsSync(path.resolve(path.dirname(f),m[1].split(/[?#]/)[0])),m[1]);
  }
}
console.log('Verified protocols, 20 Gemini records, both scoring orders, visibility measures, 96 exclusions and 24 positive controls.');
