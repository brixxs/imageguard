// Regenerate the browser data from the study tables and blind scores.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sources=require('./manifest.json'),reviews=require('./reviews.json'),metrics=require('./metrics.json');
const readers=id=>reviews.find(r=>r.id===id).reviewers;
const votes=(r,char)=>r.features.split('').filter(x=>x===char).length;
const clear=id=>readers(id).every(r=>r.recognized&&votes(r,'1')>=5);
const failed=id=>readers(id).every(r=>!r.recognized||votes(r,'0')>=3);
const rows=sources.map(row=>{
  const {id,object,service,mode}=row;
  const control=sources.find(x=>x.object===object&&x.service===service&&x.mode==='clean');
  const fit=metrics.rows.find(r=>r.id===id);
  assert.equal(fit.object,object);assert.equal(fit.output,row.output);
  const review=readers(id);
  assert.equal(review.length,2);
  assert(review.every(r=>r.object===object&&/^[01?]{6}$/.test(r.features)&&typeof r.recognized==='boolean'));
  return {...row,edge:fit.metrics?.edge_f1??null,
      major:mode==='clean'?null:clear(control.id)&&failed(id),
      reverse:mode==='clean'?null:failed(control.id)&&clear(id),
      features:review.map(r=>votes(r,'1'))};
});
const data='window.FIELD_DATA='+JSON.stringify({rows},null,2)+';\n';
const file=path.join(__dirname,'data.js');
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),data);
else fs.writeFileSync(file,data);
for(const service of ['gemini','openai'])for(const mode of ['quiet','placebo','full']){
 const series=rows.filter(r=>r.service===service&&r.mode===mode);
 const diffs=series.map(x=>x.edge-rows.find(y=>y.service===service&&y.mode==='clean'&&y.object===x.object).edge);
 console.log(service,mode,series.filter(r=>r.major).length,'/',series.length,
    'reverse',series.filter(r=>r.reverse).length,'F1 deltas',diffs.map(x=>x.toFixed(5)).join(' '));
}
module.exports=rows;
