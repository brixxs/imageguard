// Recompute the exploratory low contrast control and validate its linked gallery.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),centers=require('./centers.json');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
for(const line of read('model-plan.sha256').toString().trim().split('\n')){
  const [expected,f]=line.split('  ');assert.equal(sha(f),expected,f);
}
const files=['fine-B','large-shared','large-A','fine-shared','large-B','fine-A'];
const labels={A:new Set(),B:new Set()};
const rows=require('./model.json').map(({id,capture,output,inputSHA,outputSHA,readings},i)=>{
  assert.equal(id,'S0'+(i+1));assert.equal(capture,files[i]+'-640.png');
  assert.equal(output,'outputs/'+id+'.png');
  assert.equal(sha(capture),inputSHA);assert.equal(sha(output),outputSHA);
  assert.equal(centers[id].length,8);
  assert(centers[id].every(p=>p.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<640)));
  for(const k of ['A','B']){
    const {calls,label}=readings[k];
    assert.match(calls,/^[LR?]{8}$/);
    assert(!labels[k].has(label));labels[k].add(label);
  }
  const consensus=[...readings.A.calls].map((c,i)=>readings.B.calls[i]===c?c:'?').join('');
  return {id,capture,output,consensus,centers:centers[id]};
});
assert.equal(rows.length,6);
assert.equal(new Set(rows.map(r=>sha(r.output))).size,6);
for(const scale of ['large','fine']){
  const target=require('../twins/templates.json')[scale];
  const get=v=>rows.find(r=>r.capture===scale+'-'+v+'-640.png').consensus;
  const a=get('A'),b=get('B'),shared=get('shared');
  const results=[...target.A].map((c,i)=>[a[i],b[i]].includes('?')?'unknown':a[i]===b[i]?'constant':a[i]===c?'tracked':'inverted');
  const counts=['tracked','constant','inverted','unknown'].map(k=>results.filter(z=>z===k).length);
  assert.deepEqual(counts,scale==='large'?[0,0,0,8]:[4,3,0,1]);
  assert.equal(shared,'????????');
  console.log(scale,{a,b,shared,results});
}
const data='window.FaintData='+JSON.stringify({rows},null,2)+';\n';
if(process.argv.includes('--check'))assert.equal(read('model-data.js').toString(),data);
else fs.writeFileSync(path.join(__dirname,'model-data.js'),data);
