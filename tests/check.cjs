/* Validate the correspondence between the experiment's inputs, its captures and the output gallery. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
process.chdir(path.resolve(__dirname,'..'));
const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const key=load('research/key.json');
assert.equal(Object.keys(key).length,14);
for(const [folder,source,trace] of [['captures','radio','feature_lab/trace-outputs'],['holdout','case','holdout/trace']]){
 const m=load('research/'+folder+'/manifest.json');
 assert.equal(sha('assets/'+source+'.png'),m.source);
 for(const x of m.rows)assert.equal(sha('research/'+folder+'/'+x.name),x.sha256);
 const report=load('research/'+trace+'.json');
 assert.equal(report.script_sha256,sha('research/feature_lab/trace.py'));
 assert.equal(report.plan_sha256,sha('research/feature_lab/trace-plan.md'));
 assert.equal(report.files.length,folder==='captures'?10:4);
 for(const r of report.files){
  assert.equal(sha('research/outputs/'+r.name),r.sha256);
  const x=m.rows.find(z=>z.name===key[r.name[0]]+'.png');
  assert(x);assert(r.geometry.coverage>.75);
 }
}
for(const f of ['README.md','research/RESULTATEN.md','research/SEAL.md','research/feature_lab/TRACE.md','research/feature_lab/README.md']){
 for(const match of fs.readFileSync(f,'utf8').matchAll(/\]\((?!https?:)([^)]+)\)/g)){
  const [url,fragment]=match[1].split('#');
  const file=url.split('?')[0];
  const dest=file?path.resolve(path.dirname(f),file):path.resolve(f);
  assert(fs.existsSync(dest),match[1]);
  if(fragment&&dest.endsWith('.md')){
    const headings=Array.from(fs.readFileSync(dest,'utf8').matchAll(/^#+\s+(.+)$/gm),
      m=>m[1].trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/ /g,'-'));
    assert(headings.includes(fragment),match[1]);
  }
 }
}
const holdout=load('research/holdout/classification.json');
assert.deepEqual(holdout.filter(x=>x.positiveLight).map(x=>x.file),['K.png']);
assert(!holdout.some(x=>x.positiveColor));
assert.equal(key['K'],'seal-640');
console.log('Verified 2 source images, 18 Chrome captures, 14 generations, analysis scripts, holdout outcomes and local report links.');
