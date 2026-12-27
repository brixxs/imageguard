// Recompute the public comparison tables with node research/contour/score.cjs --check
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const rows={},pairs={},visibility={},detailSummary={},targets=require('./targets.json'),assign=require('./assignment.json');
const manifest=require('./manifest.json'),metrics=require('./local.json'),reviews=require('./reviews.json');
const clean=Object.keys(targets);
const check=process.argv.includes('--check');
function write(name,txt){
 if(check)assert.equal(read(name).toString(),txt,name);
 else fs.writeFileSync(path.join(__dirname,name),txt);
}
for(const line of read('frozen.sha256').toString().trimEnd().split('\n')){
 const [expected,file]=line.split('  ');assert.equal(sha(file),expected,file);
}
assert.equal(metrics.manifest_sha256,sha('manifest.json'));assert.equal(metrics.targets_sha256,sha('targets.json'));
assert.equal(metrics.script_sha256,sha('local.py'));assert.equal(metrics.registration_sha256,sha('../field/fidelity.py'));
assert.equal(metrics.counts.ok,manifest.length);assert.equal(manifest.length,32);
assert.equal(Object.keys(reviews).length,manifest.length);
for(const meta of manifest){
 const {id,object,mode,run,capture,output,inputSHA,outputSHA}=meta;
 assert(!rows[id]);assert.equal(sha(output),outputSHA);assert.equal(sha(capture),inputSHA);
 if(mode==='clean')assert.equal(sha('captures/'+object+'-clean.png'),inputSHA);
 if(id[0]==='R')assert.equal(assign[id],object+'-'+mode);
 const m=metrics.rows.find(x=>x.id===id);
 assert.equal(m.sha256,outputSHA);assert.equal(m.object,object);assert.equal(m.status,'ok');
 const scores=m.targets.map((x,i)=>{
   assert.equal(x.id,targets[object][i].id);assert.deepEqual(x.box,targets[object][i].box);
   assert.equal(x.status,'ok');
   assert(x.local_fit.edge_f1>=x.global_fit.edge_f1);
   return [x.global_fit.edge_f1,x.local_fit.edge_f1];
 });
 const ratings=reviews[id].map(r=>{
   assert.equal(r.object,object);assert.equal(typeof r.recognized,'boolean');
   assert.match(r.features,/^[10?]{4}$/);return r.features;
 });
 assert.equal(ratings.length,2);
 rows[id]={object,mode,run,output,ratings,matrix:m.registration.affine,scores,whole:m.whole.edge_f1};
}
const vis=require('./visibility.json');
assert.equal(vis.length,48);
for(const object of clean){
 const ids=(prefix,run,mode='clean')=>manifest.filter(r=>r.id.startsWith(prefix)&&r.run===run&&r.object===object&&r.mode===mode).map(r=>r.id);
 const [baseline]=ids('O','prior'),[prior]=ids('G','prior'),archives=ids('P','archive');
 const [control]=ids('R','new'),[medium]=ids('R','new','medium'),[again]=ids('R','repeat','medium');
 pairs[object]={new:[control,medium],repeat:[baseline,again],base:[baseline,control],
   g1:archives,g2:[archives[1],prior],g3:[prior,ids('G','prior','quiet')[0]]};
 visibility[object]=vis.find(v=>v.width===640&&v.mode==='medium'&&v.object===object).targets.map(d=>d.de00_mean);
}
const consensus=(id,i)=>{
 const [x,y]=rows[id].ratings;
 return x[i]===y[i]?x[i]:'?';
};
const recognized=(id,value)=>reviews[id].every(x=>x.recognized===value);
const mean=x=>x.reduce((s,n)=>s+n,0)/x.length;
const median=x=>{const s=x.slice().sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2;};
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
for(const series of ['new','repeat','base','g1','g2','g3']){
 const counts={preserved:0,loss:0,reverse:0,bothWrong:0,unresolved:0};
 const products={};
 for(const object of clean){
   const [a,b]=pairs[object][series];
   assert.equal(rows[a].object,object);assert.equal(rows[b].object,object);
   const deltas=targets[object].map((t,i)=>{
     const value=({'11':'preserved','10':'loss','01':'reverse','00':'bothWrong'})[consensus(a,i)+consensus(b,i)]||'unresolved';
     counts[value]++;
     return {id:t.id,value,edgeChange:diff(rows[b].scores[i],rows[a].scores[i])};
   });
   products[object]={pair:[a,b],unrecognizable:recognized(a,true)&&recognized(b,false),
     wholeChange:rows[b].whole-rows[a].whole,details:deltas};
 }
 const both=Object.values(products).flatMap(p=>p.details.map(t=>t.edgeChange));
 const stats=[0,1].map(k=>{
   const d=both.map(x=>x[k]);return {mean:mean(d),median:median(d),meanAbsolute:mean(d.map(Math.abs)),lower:d.filter(n=>n<0).length};
 });
 detailSummary[series]={counts,products,stats};
}
const replicated={};
for(const object of clean){
 const main=detailSummary.new.products[object].details,rep=detailSummary.repeat.products[object].details;
 const repeatedLoss=main.filter((t,i)=>t.value==='loss'&&rep[i].value==='loss').map(t=>t.id);
 const reversals=[...main,...rep].filter(t=>t.value==='reverse').length;
 replicated[object]={repeatedLoss,reversals,passes:repeatedLoss.length>=2&&reversals===0};
}
write('results.json',JSON.stringify({detailSummary,replicated},null,2)+'\n');
write('study-data.js','window.studyData='+JSON.stringify({rows,pairs,visibility})+';\n');
for(const k of Object.keys(detailSummary))console.log(k,JSON.stringify(detailSummary[k].counts));
console.log('Replicated',Object.values(replicated).filter(r=>r.passes).length,'of',clean.length);
