// Validate the local plan, screenshot bindings, detector, outputs and two blinded readings.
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
const layout=require('./layout.json'),scores=require('./scores.json'),readings=require('./readings.json');
const manifest=require('./manifest.json'),capture=require('./capture.json'),assign=require('./assignment.json');
const family=require('./family.json'),color=require('./color.json'),robust=require('./robustness.json');
const contrast=require('./contrast.json');
assert.equal(contrast.capture_sha,sha('contrast.cjs'));
assert.equal(contrast.analysis_sha,sha('contrast.py'));
assert.equal(contrast.reader_sha,sha('score.py'));
assert.equal(contrast.rows.length,12);
assert.equal(family.scriptSHA256,sha('family.cjs'));
assert.equal(family.operatorSHA256,sha('../../src/ends.js'));
assert.equal(family.archiveSHA256,sha('capture.json'));
assert.equal(color.script_sha256,sha('color.py'));
assert.equal(color.capture_sha256,sha('capture.json'));
assert.equal(robust.script_sha256,sha('robustness.cjs'));
assert.equal(robust.editor_sha256,family.operatorSHA256);
assert.equal(scores.manifest_sha256,sha('manifest.json'));
assert.equal(scores.layout_sha256,sha('layout.json'));
assert.equal(scores.script_sha256,sha('score.py'));
assert.equal(scores.registration_sha256,sha('../field/fidelity.py'));
assert.equal(scores.rows.length,16);
assert.equal(manifest.length,16);
assert.equal(new Set(manifest.map(r=>r.outputSHA)).size,16);
assert.deepEqual(manifest.map(r=>r.id).sort(),Object.keys(readings).sort());
for(const c of capture.rows){
 assert.deepEqual(c.screens.shared,c.screens.reverse);
 assert.equal(c.sites.length,8);
 for(const key of ['A','B','neutral','shared','bright']){
  assert.equal(sha('captures/'+c.object+'-'+key+'.png'),c.screens[key][640]);
 }
}
const rows=manifest.map(r=>{
 const {id,input,object,condition,capture:src,output,inputSHA,outputSHA,service}=r;
 const gem=service==='gemini';
 assert.equal(service,gem?'gemini':'openai');
 assert.equal(id,gem?input.replace('K','G'):input);assert.equal(assign[input],object+'-'+condition);
 assert.equal(src,'captures/'+assign[input]+'.png');assert.equal(output,'outputs/'+id+(gem?'.jpg':'.png'));
 assert.equal(sha(src),inputSHA);assert.equal(sha(output),outputSHA);
 assert.equal(scores.references[object],sha('captures/'+object+'-neutral.png'));
 const m=scores.rows.find(m=>m.id===id);
 assert.equal(m.sha256,outputSHA);assert.equal(m.output,output);assert.equal(m.object,object);
 assert(['registration_failed','ok'].includes(m.status));
 assert.equal(readings[id].length,2);
 for(const v of readings[id])assert.equal(object,v.object);
 const codes=readings[id].map(v=>v.reading);
 for(const code of [m.reading,...codes])assert.match(code,object==='rack'?/^[LR?]{8}$/:/^[UD?]{8}$/);
 const consensus=Array.from(codes[0],(s,i)=>s===codes[1][i]?s:'?').join('');
 const pattern=condition==='shared'?'????????':capture.patterns[object][Number(condition==='B')];
 return {id,object,condition,capture:src,output,service,pattern,reading:m.reading,consensus,
   matrix:m.status==='ok'?m.registration.affine:null};
});
function summarize(group,key){
 const subset=group.filter(r=>r.condition==='A'||r.condition==='B');
 const labels=subset.map(r=>r.pattern).join(''),calls=subset.map(r=>r[key]).join('');
 const right=Array.from(calls).filter((v,i)=>v===labels[i]).length;
 const unknown=calls.split('?').length-1;
 const tracked=[];
 for(const object of Object.keys(layout)){
   const a=subset.find(r=>r.object===object&&r.condition==='A');
   const b=subset.find(r=>r.object===object&&r.condition==='B');
   for(let i=0;i<8;i++){
     if(a[key][i]==='?'||b[key][i]==='?')tracked.push('unclear');
     else tracked.push(a[key][i]===a.pattern[i]&&b[key][i]===b.pattern[i]?'correct':'wrong');
   }
 }
 const tally=mode=>tracked.filter(x=>x===mode).length;
 const bright=group.filter(r=>r.condition==='bright').map(r=>Array.from(r[key]).filter((v,i)=>v===r.pattern[i]).length);
 const shared=group.filter(r=>r.condition==='shared').map(r=>Array.from(r[key]).filter(v=>v!=='?').length);
 return {clean:{right,unknown,wrong:calls.length-right-unknown},opposite:{correct:tally('correct'),wrong:tally('wrong'),
   unclear:tally('unclear')},brightCorrect:bright[0]+bright[1],sharedReadable:shared[0]+shared[1]};
}
const summary={};
for(const service of ['gemini','openai']){
 const group=rows.filter(r=>r.service===service);
 assert.equal(group.length,8);
 const agreement=group.reduce((n,r)=>n+Array.from(readings[r.id][0].reading).filter((v,i)=>readings[r.id][1].reading[i]===v).length,0);
 summary[service]={files:group.length,registered:group.filter(r=>r.matrix).length,agreement,
   geometric:summarize(group,'reading'),blinded:summarize(group,'consensus')};
 console.log(service,JSON.stringify(summary[service]));
}
write('results.json',JSON.stringify({summary,rows},null,2)+'\n');
write('study-data.js','window.IGStudy09='+JSON.stringify({rows,layout})+';\n');
