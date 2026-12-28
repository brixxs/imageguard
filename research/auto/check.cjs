// Verify inputs, outputs, archived blind ratings and rebuild the public gallery.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.resolve(__dirname,f));
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const check=process.argv.includes('--check');
function write(f,txt){
 if(check)assert.equal(read(f).toString(),txt,f);
 else fs.writeFileSync(path.resolve(__dirname,f),txt);
}
for(const line of read('frozen.sha256').toString().trimEnd().split('\n')){
 const [expected,file]=line.split('  ');assert.equal(sha(file),expected,file);
}
const targets=require('../contour/targets.json');
const assign={...require('./assignment.json'),...require('./followup.json')};
const manifest=require('./manifest.json'),metrics=require('./local.json'),scores=require('./readings.json');
const spread=require('./spread.json'),additional=require('./spread-metrics.json');
const baseline=require('./capture.json'),visibility=require('./metrics.json');
assert.equal(metrics.manifest_sha256,sha('manifest.json'));
assert.equal(metrics.targets_sha256,sha('../contour/targets.json'));
assert.equal(metrics.script_sha256,sha('../contour/local.py'));
assert.equal(metrics.registration_sha256,sha('../field/fidelity.py'));
assert.equal(visibility.capture_sha256,sha('capture.json'));
assert.equal(visibility.script_sha256,sha('evaluate.py'));
assert.equal(visibility.visibility_sha256,sha('../prevention/visibility.py'));
assert.equal(visibility.targets_sha256,metrics.targets_sha256);
assert.equal(visibility.rows.length,48);
assert.equal(additional.captures,sha('spread.json'));
assert.equal(additional.script,sha('spread.py'));
assert.equal(spread.method,sha('spread.cjs'));
assert.deepEqual(spread.scripts,['../../src/auto.js','../../src/spread.js'].map(sha));
assert.equal(spread.rows.length,12);
for(const r of spread.rows){
 const orig=baseline.rows.find(b=>b.object===r.object&&b.mode===r.mode);
 assert.equal(sha('captures/'+r.object+'-'+r.mode+'.png'),r.screens[640].left);
 assert.equal(r.sites.length,256);
 assert(r.report.maxDelta<=5);
 if(orig)assert.deepEqual(r.sites,orig.sites);
 for(const width of [320,640,960]){
   const h=r.screens[width];
   assert.equal(h.left,h.right);assert.notEqual(h.low,h.high);
   if(orig)assert.equal(orig.screens[width],h.left);
 }
}
assert.equal(metrics.rows.length,16);
assert.equal(manifest.length,16);
assert.equal(new Set(manifest.map(r=>r.outputSHA)).size,16);
assert.deepEqual(manifest.map(x=>x.id),Object.keys(assign));
assert.deepEqual(Object.keys(scores).sort(),Object.keys(assign).sort());
const mean=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0)/a.length:null;
const rows=manifest.map(({id,object,service,mode,capture,output,inputSHA,outputSHA})=>{
 assert.equal(assign[id],object+'-'+mode);
 assert.equal(service,'openai');
 assert.equal(capture,'captures/'+assign[id]+'.png');
 assert.equal(output,'outputs/'+id+'.png');
 assert.equal(sha(capture),inputSHA);assert.equal(sha(output),outputSHA);
 assert.equal(metrics.references[object],sha('captures/'+object+'-clean.png'));
 const m=metrics.rows.find(r=>r.id===id);
 assert.equal(m.sha256,outputSHA);assert.equal(m.object,object);assert.equal(m.output,output);
 assert(['registration_failed','ok'].includes(m.status));
 if(m.status==='ok'){
   assert.deepEqual(m.targets.map(t=>t.id),targets[object].map(t=>t.id));
   m.targets.forEach((t,i)=>assert.deepEqual(t.box,targets[object][i].box));
 }
 const score=key=>m.targets?mean(m.targets.map(t=>t.status==='ok'?t[key].edge_f1:null)):null;
 const readers=scores[id];
 assert.equal(readers.length,2);
 for(const x of readers)assert.match(x,/^[01?]{4}$/);
 return {id,object,mode,capture,output,readers,local:score('local_fit'),global:score('global_fit'),
    whole:m.whole?.edge_f1??null,matrix:m.registration?.affine??null};
});
const verdict=(r,i)=>r.readers[0][i]===r.readers[1][i]?r.readers[0][i]:'?';
const classify=(x,y)=>({'11':'kept','10':'loss','01':'reverse','00':'wrong'})[x+y]||'uncertain';
const find=(obj,arm)=>{
 const a=rows.filter(r=>r.object===obj&&r.mode===arm);assert.equal(a.length,1);return a[0];
};
const stats={},products=Object.keys(targets);
for(const mode of ['clean','shape','random','spread']){
 const group=products.map(obj=>find(obj,mode));
 const score=k=>mean(group.map(r=>r[k]));
 const counts={kept:0,loss:0,reverse:0,wrong:0,uncertain:0,pass:0};
 const pairs=group.map(r=>{
   const base=find(r.object,'clean'),control=find(r.object,'random');
   const labels=targets[r.object].map((t,i)=>{
     const type=classify(verdict(base,i),verdict(r,i));
     counts[type]++;
     return {id:t.id,type,control:verdict(control,i)};
   });
   const supported=labels.filter(l=>l.type==='loss'&&l.control==='1').length;
   if(mode==='shape'&&supported>=2&&!labels.some(l=>l.type==='reverse'))counts.pass++;
   const delta=k=>r[k]===null||base[k]===null?null:r[k]-base[k];
   return {object:r.object,labels,globalDelta:delta('global'),localDelta:delta('local'),wholeDelta:delta('whole')};
 });
 stats[mode]={counts,global:score('global'),local:score('local'),whole:score('whole'),pairs};
}
const agreement=rows.reduce((n,r)=>n+Array.from(r.readers[0]).filter((s,i)=>s===r.readers[1][i]).length,0);
write('results.json',JSON.stringify({agreement,outOf:64,stats},null,2)+'\n');
write('study-data.js','window.IGStudy08='+JSON.stringify({rows,targets,summary:stats.shape.counts})+';\n');
console.log('Reader agreement',agreement,'/ 64');
for(const [mode,s] of Object.entries(stats)){
 console.log(mode,s.counts,s.whole,s.global,s.local,s.pairs.map(r=>r.localDelta));
}
