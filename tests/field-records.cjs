const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
process.chdir(path.resolve(__dirname,'..'));
const dir='research/field/',load=f=>JSON.parse(fs.readFileSync(dir+f+'.json','utf8'));
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for(const s of fs.readFileSync(dir+'frozen.sha256','utf8').trim().split('\n')){
  const [hash,file]=s.split('  ');assert.equal(hash,sha(file),file);
}
const assignments=load('assignment'),captures=load('capture'),metrics=load('metrics'),reviews=load('reviews'),manifest=load('manifest');
assert.equal(captures.renderer,sha('src/field.js'));
assert.equal(captures.rows.length,52);
assert.equal(metrics.manifest_sha256,sha(dir+'manifest.json'));
assert.equal(metrics.script_sha256,sha(dir+'fidelity.py'));
assert.equal(manifest.length,28);assert.equal(new Set(manifest.map(r=>r.id)).size,28);
assert.equal(new Set(metrics.rows.map(r=>r.sha256)).size,28);
assert.equal(manifest.filter(r=>r.capture).length,4);
for(const [service,count] of [['openai',16],['gemini',12]]){
  assert.equal(manifest.filter(r=>r.service===service).length,count);
  for(let n=1;n<=count;n++){
    const seq=String(n).padStart(2,'0'),id=(service==='openai'?'O':'G')+seq;
    const r=manifest.find(x=>x.id===id),s=metrics.rows.find(x=>x.id===id);
    assert.equal(r.service,service);
    assert.equal(r.object+'-'+r.mode,assignments['F'+seq]);
    assert.equal(sha(dir+r.output),s.sha256);
    assert.equal(s.status,'ok');assert.equal(s.output,r.output);
    assert.equal(r.capture,service==='gemini'&&n>8);
    assert.equal(r.width,r.capture?516:service==='openai'?1254:2048);
    assert.deepEqual(s.size,[r.width,r.width]);
    const v=reviews.find(x=>x.id===id).reviewers;
    assert.equal(v.length,2);
    assert(v.every(x=>x.recognized&&x.features==='111111'&&x.object===r.object));
  }
}
for(const j of [0,1])assert.equal(new Set(reviews.map(x=>x.reviewers[j].label)).size,28);
for(const [f,name] of Object.entries(assignments)){
  const [object,mode]=name.split('-');
  const r=captures.rows.find(x=>x.object===object&&x.mode===mode&&(x.request===512||mode==='clean'));
  assert.equal(r.screens[640],sha(dir+'captures/'+name+'.png'),f);
  if(mode==='clean')assert.equal(r.source,sha('assets/'+object+'.png'));
  else{
    assert.equal(r.count,512);assert.equal(r.excluded,25088);
    assert.equal(r.alternates.length,4);
    for(const a of r.alternates){
      assert(a.sameMask&&a.samePixels&&a.sameExport&&a.channelsChanged>0);
      assert.deepEqual(a.sameScreens,[320,640,960]);
    }
  }
}
const matrix=load('visibility'),distinct=new Set();
for(const x of matrix){
  const k=[x.object,x.mode,x.sites,x.width].join('-');
  assert(!distinct.has(k));distinct.add(k);
  assert(x.changed>0&&x.global.ssim>0&&x.global.ssim<=1);
  const c=captures.rows.find(r=>r.object===x.object&&r.mode===x.mode&&r.request===x.sites);
  assert(c.verified&&c.count===x.sites&&c.excluded===x.sites*49&&c.screens[x.width]);
  if(c.mode!=='full')assert(c.maxDelta<=12);
}
assert.equal(distinct.size,144);
const test=load('alternatives');
assert.equal(test.script,sha(dir+'alternatives.cjs'));assert.equal(test.rows.length,12);
for(const t of test.rows){
  assert(t.samePNG&&t.sameSites&&t.verified&&t.changed===25088);
  assert.equal(t.raw.correct,512);assert.equal(t.published.ties,512);
  assert.notEqual(t.hashes.a,t.hashes.b);assert.equal(t.hashes.aa,t.hashes.bb);
  assert.equal(t.hashes.base,t.hashes.aa);
  assert.equal(t.hashes.base,captures.rows.find(r=>r.object===t.object&&r.mode==='quiet'&&r.request===512).screens[t.size]);
}
execFileSync(process.execPath,[dir+'score.cjs','--check']);
console.log('Verified 16 references, 28 reported outputs, both blinded score sheets, 144 size comparisons and the 12 constructed pairs.');
