// Check the Gemini addendum in isolation. No model calls, rendering, or scoring by a reader.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const file=f=>path.resolve(__dirname,f);
const read=f=>fs.readFileSync(file(f));
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const targets=require('../../contour/targets.json');
const assign={...require('../assignment.json'),...require('../followup.json')};
const availability=require('./availability.json');
const modes=['clean','shape','random','spread'];
const products=Object.keys(targets);
const mean=a=>a.length && a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0)/a.length:null;

function verify(){
  assert.equal(sha('../frozen.sha256'),'7725447beceba0a44519bf6f95969f5279f50d5b2914a2d55855f6719cba5871');
  for(const line of read('../frozen.sha256').toString().trimEnd().split('\n')){
    const [expected,name]=line.split('  ');
    assert.equal(sha('../'+name),expected,name);
  }
  assert.equal(sha('../followup.json'),'97b45cb6f92598f608123c4d271fe9cf183c9a9615b3cb4ad87769729d7059d2');
  assert.equal(sha('../spread.json'),'caf026317f0fdac686a7630662571261e9159fdccabd4caa11519917b5aa5fdd');
  const spread=require('../spread.json');
  const manifest=require('./manifest.json'),metrics=require('./local.json'),scores=require('./readings.json');
  const ids=manifest.map(r=>r.id);
  assert.deepEqual(ids,availability.downloaded);
  assert.deepEqual([...ids,...availability.downloadError,...availability.notSent],Object.keys(assign));
  assert.deepEqual(fs.readdirSync(file('outputs')).sort(),ids.map(id=>id+'.jpg'));
  assert.deepEqual(Object.keys(scores).sort(),ids);
  assert.equal(new Set(manifest.map(r=>r.outputSHA)).size,ids.length);
  assert.equal(metrics.manifest_sha256,sha('manifest.json'));
  assert.equal(metrics.targets_sha256,sha('../../contour/targets.json'));
  assert.equal(metrics.script_sha256,sha('../../contour/local.py'));
  assert.equal(metrics.registration_sha256,sha('../../field/fidelity.py'));
  assert.equal(metrics.protocol,'detail-v1');
  assert.deepEqual(metrics.rows.map(r=>r.id),ids);
  return manifest.map(({id,object,service,model,mode,capture,output,inputSHA,outputSHA,width,height},i)=>{
    assert.equal(assign[id],object+'-'+mode);
    assert.equal(service,'gemini');
    assert.equal(model,'Nano Banana 3');
    assert.equal(capture,'../captures/'+assign[id]+'.png');
    assert.equal(output,'outputs/'+id+'.jpg');
    assert.equal(sha(capture),inputSHA);
    if(mode==='spread'){
      const orig=spread.rows.find(r=>r.object===object&&r.mode===mode);
      assert.equal(orig.screens[640].left,inputSHA);
    }
    assert.equal(sha(output),outputSHA);
    assert.equal(read(output).readUInt16BE(0),0xffd8);
    assert.equal(width,height);
    assert(Number.isInteger(width)&&width>0);
    assert.equal(metrics.references[object],sha('../captures/'+object+'-clean.png'));
    const m=metrics.rows[i];
    assert.equal(m.sha256,outputSHA);
    assert.equal(m.object,object);
    assert.equal(m.output,output);
    assert(['registration_failed','ok'].includes(m.status));
    if(m.status==='ok'){
      assert.deepEqual(m.targets.map(t=>t.id),targets[object].map(t=>t.id));
      m.targets.forEach((t,j)=>assert.deepEqual(t.box,targets[object][j].box));
      assert.equal(m.registration.reasons.length,0);
    }
    const readers=scores[id];
    assert(Array.isArray(readers)&&readers.length===2);
    for(const x of readers)assert.match(x,/^[01?]{4}$/);
    const score=k=>m.targets?mean(m.targets.map(t=>t.status==='ok'?t[k].edge_f1:null)):null;
    const localByTarget=m.targets?.map(t=>t.local_fit?.edge_f1??null)??null;
    return {id,object,mode,capture,output,width,height,readers,localByTarget,
      local:score('local_fit'),global:score('global_fit'),whole:m.whole?.edge_f1??null,
      matrix:m.status==='ok'?m.registration.affine:null};
  });
}

function summarize(rows){
  const missing=Object.keys(assign).filter(id=>!rows.some(r=>r.id===id));
  const find=(object,mode)=>rows.find(r=>r.object===object&&r.mode===mode);
  const agree=(r,i)=>r.readers[0][i]===r.readers[1][i];
  const verdict=(r,i)=>!r?null:agree(r,i)?r.readers[0][i]:'?';
  const classify=(a,b)=>({'11':'kept','10':'loss','01':'reverse','00':'wrong'})[a+b]||'uncertain';
  const stats={};
  for(const mode of modes){
    const group=products.map(obj=>find(obj,mode)).filter(Boolean);
    const score=k=>mean(group.map(r=>r[k]));
    const counts={kept:0,loss:0,reverse:0,wrong:0,uncertain:0};
    const ratings={present:0,wrong:0,uncertain:0,agreement:0,outOf:0};
    const pairs=[];
    for(const r of group){
      const base=find(r.object,'clean'),control=find(r.object,'random');
      const labels=targets[r.object].map((t,i)=>{
        const v=verdict(r,i);
        ratings[{'1':'present','0':'wrong','?':'uncertain'}[v]]++;
        ratings.agreement+=Number(agree(r,i));
        ratings.outOf++;
        if(!base)return null;
        const type=classify(verdict(base,i),v);
        counts[type]++;
        return {id:t.id,type,control:verdict(control,i)};
      });
      if(!base)continue;
      const delta=k=>r[k]===null||base[k]===null?null:r[k]-base[k];
      pairs.push({object:r.object,labels,globalDelta:delta('global'),localDelta:delta('local'),wholeDelta:delta('whole')});
    }
    stats[mode]={products:group.length,ratings,counts,global:score('global'),local:score('local'),whole:score('whole'),pairs};
  }
  // Apply the original rule only to complete shape, unedited and random triples.
  const complete=stats.shape.pairs.filter(p=>find(p.object,'random'));
  const passed=complete.filter(({labels})=>labels.filter(l=>l.type==='loss'&&l.control==='1').length>=2
    && !labels.some(l=>l.type==='reverse')).map(p=>p.object);
  const agreement=Object.values(stats).reduce((s,r)=>s+r.ratings.agreement,0);
  return {missing,agreement,outOf:4*rows.length,rule:{status:complete.length?'scored':'unavailable',eligible:complete.length,passed},stats};
}

function build(check){
  const rows=verify(),results=summarize(rows);
  const summary={...results.stats.shape.counts,rule:results.rule,missing:results.missing};
  function emit(name,text){
    if(check)assert.equal(read(name).toString(),text,name);
    else fs.writeFileSync(file(name),text);
  }
  emit('results.json',JSON.stringify(results,null,2)+'\n');
  emit('study-data.js','window.IGNano08='+JSON.stringify({rows,targets,summary})+';\n');
  console.log('Gemini ·',rows.length,'outputs · agreement',results.agreement,'/',results.outOf,'· rule',results.rule);
  for(const [mode,s] of Object.entries(results.stats))
    console.log(mode,s.counts,'· product, detail, local F1',s.whole,s.global,s.local);
}
if(require.main===module)build(process.argv.includes('--check'));
module.exports={build,summarize};
