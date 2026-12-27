// Exact within-pair swaps on the fixed endpoint. Run with --check to verify.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const plan=require('./sole.json'),report=require('./sole-local.json');
const prior=new Set(require('./manifest.json').map(t=>t.outputSHA));
const check=process.argv.includes('--check');
for(const line of read('sole.sha256').toString().trimEnd().split('\n')){
 const [expected,file]=line.split('  ');assert.equal(sha(file),expected);
}
assert.equal(sha('sole.json'),report.manifest_sha256);
assert.equal(sha('local.py'),report.script_sha256);
assert.equal(sha('../field/fidelity.py'),report.registration_sha256);
assert.equal(sha('targets.json'),report.targets_sha256);
assert.equal(plan.length,12);
function mean(x){return x.reduce((s,n)=>s+n,0)/x.length;}
function exact(x){
 const observed=mean(x),n=2**x.length;let extreme=0;
 for(let k=0;k<n;k++){
  const mu=mean(x.map((v,i)=>k&(1<<i)?-v:v));
  if(mu<=observed+1e-12)extreme++;
 }
 return {swaps:n,extreme,p:extreme/n};
}
assert.equal(exact([-1,-1,-1,-1,-1,-1]).p,1/64);
assert.equal(exact([0,0,0,0,0,0]).p,1);
assert.equal(exact([-1,1]).p,.75);
const pairs=[],seen=new Set();let duplicates=false;
for(let pair=1;pair<=6;pair++){
 const obj={pair};
 for(const mode of ['clean','medium']){
  const link=plan.find(z=>z.pair===pair&&z.mode===mode);
  const row=report.rows.find(z=>z.id===link.id);
  assert.equal(row.object,'trainer');assert.equal(row.output,link.output);
  assert.equal(link.capture,'captures/trainer-'+mode+'.png');
  if(row.sha256){
   assert.equal(sha(link.output),row.sha256);
   if(seen.has(row.sha256)||prior.has(row.sha256))duplicates=true;
   seen.add(row.sha256);
  }
  const sole=row.targets?.find(t=>t.id==='sole');
  obj[mode]={id:link.id,status:row.status,score:sole?.local_fit?.edge_f1??null,
             fixed:sole?.global_fit?.edge_f1??null,whole:row.whole?.edge_f1??null};
 }
 obj.change=obj.clean.score==null||obj.medium.score==null?null:obj.medium.score-obj.clean.score;
 pairs.push(obj);
}
const d=pairs.filter(r=>r.change!==null).map(r=>r.change);
const inference=d.length===6&&!duplicates?exact(d):null;
const result={pairs,duplicates,inference,mean:d.length?mean(d):null,lower:d.filter(x=>x<0).length,
  meetsRule:inference?mean(d)<=-.05&&inference.p<=.05:null};
const str=JSON.stringify(result,null,2)+'\n';
if(check)assert.equal(read('sole-results.json').toString(),str);
else fs.writeFileSync(path.join(__dirname,'sole-results.json'),str);
console.log('Sole trial',d.length,'pairs',result.mean,result.inference,result.meetsRule);
