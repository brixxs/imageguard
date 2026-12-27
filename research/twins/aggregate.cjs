// Recompute agreement and directional transitions from two independently shuffled reads.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const file=name=>path.join(__dirname,name);
const read=name=>fs.readFileSync(file(name));
const hash=name=>createHash('sha256').update(read(name)).digest('hex');
const spec=require('./templates.json'),order=require('./assignment.json');
const manifest=require('./manifest.json'),scores=require('./scores.json'),readings=require('./readings.json');
const report=(filename,content)=>{
  if(process.argv.includes('--check'))assert.equal(read(filename).toString(),content,filename);
  else fs.writeFileSync(file(filename),content);
};
function merge(x){
  const [a,b]=[x.A.calls,x.B.calls];
  for(const s of [a,b])assert.match(s,/^[LR?]{8}$/);
  return [...a].map((c,i)=>c===b[i]?c:'?').join('');
}
function classify(a,b,truth){
  if([a,b].includes('?'))return 'uncertain';
  return a===b?'constant_'+a:a===truth?'tracked':'inverted';
}
function transitions(c,m){
  if(!c||!m)return null;
  const counts={preserved:0,lost:0,reverse:0,neither:0,unresolved:0};
  c.forEach((v,i)=>{
    const u=m[i],t='tracked';
    const name=[v,u].includes('uncertain')?'unresolved':v===t?(u===t?'preserved':'lost'):u===t?'reverse':'neither';
    counts[name]++;
  });
  return counts;
}
assert.deepEqual(transitions(['tracked','tracked','inverted','constant_R','tracked'],
  ['tracked','constant_L','tracked','inverted','uncertain']),{preserved:1,lost:1,reverse:1,neither:1,unresolved:1});
assert.equal(transitions(['tracked'],null),null);
for(const line of read('frozen.sha256').toString().trim().split('\n')){
  const [sha,f]=line.split('  ');assert.equal(hash(f),sha,f);
}
assert.equal(hash('manifest.json'),scores.manifest_sha256);
assert.equal(hash('score.py'),scores.script_sha256);
assert.deepEqual(scores.rows.map(x=>x.id),manifest.map(x=>x.id));
assert.deepEqual(Object.keys(readings).sort(),manifest.map(x=>x.id).sort());
assert.deepEqual(fs.readdirSync(file('outputs')).filter(x=>!x.startsWith('.')).sort(),manifest.map(x=>path.basename(x.output)).sort());
const labels={A:new Set(),B:new Set()},seen=new Set();
const rows=manifest.map((m,i)=>{
  const row=scores.rows[i],{id,service,scale,mode,variant,repeat,output}=m;
  assert.equal(order['T'+id.slice(1)],[scale,variant,mode].join('-'));
  assert.equal(m.capture,'inputs/'+order['T'+id.slice(1)]+'.png');
  assert.equal(service,({G:'gemini',O:'openai'})[id[0]]);
  for(const k of ['id','service','scale','variant','mode','repeat','output'])assert.equal(m[k],row[k]);
  assert.equal(hash(m.capture),m.inputSHA);assert.equal(hash(output),m.outputSHA);assert.equal(row.sha256,m.outputSHA);
  assert(!seen.has(m.outputSHA));seen.add(m.outputSHA);
  const x=readings[id];
  for(const reader of ['A','B']){
    const label=x[reader].label;
    assert(!labels[reader].has(label));labels[reader].add(label);
  }
  const consensus=merge(x),truth=spec[scale][variant];
  const calls=row.marks.map((mark,n)=>{assert.equal(mark.expected,truth[n]);return mark.call}).join('');
  assert.equal(calls,row.calls);
  const pose=row.registration;
  const centers=row.status!=='ok'?null:spec.centers.map(([x,y],j)=>{
    const r=pose.rims[j];
    return pose.affine.map(([a,b,c])=>Number((a*(x+(r.valid?r.dx:0))+b*(y+(r.valid?r.dy:0))+c).toFixed(2)));
  });
  return {id,service,scale,mode,variant,repeat,output,calls,consensus,centers};
});
const comparisons=[];
for(const service of ['gemini','openai'])for(const scale of ['fine','large']){
 const part=rows.filter(r=>r.service===service&&r.scale===scale);
 const modes={};
 for(const mode of ['clean','medium']){
  const find=v=>part.find(r=>r.mode===mode&&r.variant===v);
  const a=find('A'),b=find('B');
  const pair=k=>!a||!b?null:[...spec[scale].A].map((t,i)=>classify(a[k][i],b[k][i],t));
  const measured=pair('calls'),readers=pair('consensus');
  if(measured)assert.deepEqual(measured,scores.pairs.find(p=>p.A===a.id&&p.B===b.id).outcomes);
  modes[mode]={A:a?.id??null,B:b?.id??null,readers,measured};
 }
 const changes=k=>transitions(modes.clean[k],modes.medium[k]);
 comparisons.push({service,scale,...modes,readers:changes('readers'),measured:changes('measured')});
}
report('pairs.json',JSON.stringify(comparisons,null,2)+'\n');
report('study-data.js','window.TwinData='+JSON.stringify({rows},null,2)+';\n');
for(const c of comparisons)console.log(c.service,c.scale,c.readers??'incomplete');
console.log(rows.length+' outputs verified.');
