// Follow-up to check.cjs. Repeat the same Chrome study with a different fill.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {run}=require('./check.cjs');
const original=require('./results.json');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
global.window={};
require('../../../src/halo.js');
require('../../../src/halo-consensus.js');
require('./bridge.js');
const {IGBridge,IGConsensus}=window;

function controls() {
  const width=17,height=13;
  function image(rgb) {
    const data=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++)
      data.set([...rgb(x,y),255],4*(y*width+x));
    return {width,height,data};
  }
  const rect=(x,y,width,height)=>({x,y,width,height});
  const reference=image((x,y)=>[25+5*x+3*y,156-4*y,199-x*2]);
  const horizontal=rect(1,3,7,3),vertical=rect(10,4,2,8);
  const a=structuredClone(reference),b=structuredClone(reference);
  const boxes=[horizontal,vertical];
  for(const {x,y,width:w,height:h} of boxes)
    for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++) {
      const k=4*(width*v+u);
      a.data.fill(255,k,k+3); b.data.fill(0,k,k+3);
    }
  const saved=structuredClone([a,b]);
  for(const order of [boxes,[...boxes].reverse()]) {
    const fill=IGBridge.apply([a,b],{boxes:order,steps:[]});
    assert(fill.ok);
    assert.equal(fill.report.bridged,2);
    assert.equal(fill.report.changed,37);
    assert.deepEqual(fill.data,reference.data);
  }
  assert.deepEqual([a,b],saved);

  const edgeCases=[
    [rect(2,2,3,3)], [rect(0,0,9,2)], [rect(1,10,8,3)],
    [rect(0,2,3,9)], [rect(15,4,2,6)],
    [horizontal,rect(5,3,7,2)], [horizontal,rect(5,6,6,2)],
    [vertical,rect(12,9,3,4)], Array(128).fill(horizontal)
  ];
  for(const boxes of edgeCases) {
    const pair=[reference,reference],opts={boxes,steps:[]};
    const fallback=IGBridge.apply(pair,opts);
    assert.equal(fallback.report.bridged,0);
    assert.deepEqual(fallback.data,IGConsensus.apply(pair,opts).data);
  }
  const step=image((x,y)=>Array(3).fill(y<6?0:255));
  const result=IGBridge.apply([step,step],{boxes:[rect(2,4,12,4)],steps:[]});
  const rows=[4,5,6,7].map(y=>result.data[4*(width*y+2)]);
  assert.deepEqual(rows,[51,102,153,204]);
  assert.equal(result.report.changed,48);
  return {gradientPositions:37, fallbackChecks:edgeCases.length, step:{rows,changed:result.report.changed}};
}

async function replay() {
  const plan=sha(read('BRIDGE-PLAN.md'));
  assert.equal(plan,'00c8e27fcc74e824c3eb335e61b9344ec7874475e3169b5ef3eaafbad388d8d1');
  const unit=controls();
  const next=JSON.parse(JSON.stringify(await run(true)));
  assert.deepEqual(next.sha256,original.sha256);
  const rows=next.rows.map((row,i)=>{
    const baseline=original.rows[i];
    for(const key of ['object','side','quality','input','valid','referenceMin','history8','history16','midpoint'])
      assert.deepEqual(row[key],baseline[key],key);
    const {consensus:bridge,object,side,quality,controls:checks}=row;
    assert.equal(bridge.different,0);
    assert(bridge.reports.every(r=>r.bridged===16));
    assert.deepEqual(checks,{consensusInverted:0,midpointInverted:896,cornerRejected:1});
    return {object,side,quality,bridge,checks:{bridgeInverted:checks.consensusInverted,
      midpointInverted:checks.midpointInverted,cornerRejected:checks.cornerRejected}};
  });
  return {protocol:'halo-bridge-1',chrome:next.chrome,
    sha256:{plan,bridge:sha(read('bridge.js')),script:sha(read('bridge.cjs')),first:sha(read('results.json'))},
    unit,native:next.native.consensus,converted:next.converted.consensus,rows};
}

(async()=>{
  const output=process.argv[2];
  if(!output)throw Error('Use --check or a new JSON path');
  const result=await replay();
  if(output==='--check')assert.equal(sha(JSON.stringify(result)),sha(JSON.stringify(JSON.parse(read('bridge.json')))));
  else fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(result.native,result.converted);
})().catch(err=>{console.error(err);process.exitCode=1;});
