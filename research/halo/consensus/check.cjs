// Local Chrome replay. Use --check or the path to a fresh JSON output file.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const local = f => path.resolve(__dirname,f);
const read = f => fs.readFileSync(local(f));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const previous = require('../ends/results.json');
const layout = require('../../ends/layout.json');
const hashes = Object.fromEntries(read('../../ends/frozen.sha256').toString().trim()
  .split('\n').map(s=>s.split('  ').reverse()));
const modes = ['history8','history16','consensus','midpoint'];

function source(name) {
  const b = read('../../ends/'+name);
  assert.equal(sha(b),hashes[name],name);
  return 'data:image/png;base64,'+b.toString('base64');
}

// Install in a blank local page. Use the same Chrome canvas pipeline as halo/ends.
function helpers() {
  const n=640, pixels=n*n;
  const requireTrue=(ok,why)=>{if(!ok)throw Error(why);};
  function context(size) {
    const c=document.createElement('canvas');
    c.width=c.height=size;
    return c.getContext('2d',{willReadFrequently:true});
  }
  async function decode(url,size) {
    const img=new Image();
    img.src=url;
    await img.decode();
    requireTrue(img.naturalWidth===size&&img.naturalHeight===size,'image size');
    const ctx=context(size);
    ctx.drawImage(img,0,0);
    return ctx.canvas;
  }
  function resize(c,size) {
    if(c.width===size)return c;
    const dest=context(size);
    dest.imageSmoothingEnabled=true;
    dest.imageSmoothingQuality='low';
    dest.drawImage(c,0,0,size,size);
    return dest.canvas;
  }
  function png(frame) {
    const ctx=context(n);
    ctx.putImageData(new ImageData(frame.data,n,n),0,0);
    return ctx.canvas.toDataURL('image/png');
  }
  async function transform(c,side,quality) {
    const ctx=context(n);
    const raw=c.getContext('2d').getImageData(0,0,n,n);
    ctx.putImageData(raw,0,0);
    let reduced=resize(ctx.canvas,side);
    if(quality!==null) {
      const jpeg=reduced.toDataURL('image/jpeg',quality);
      requireTrue(jpeg.startsWith('data:image/jpeg;base64,'),'JPEG unavailable');
      reduced=await decode(jpeg,side);
    }
    const data=resize(reduced,n).getContext('2d').getImageData(0,0,n,n).data;
    return {width:n,height:n,data};
  }
  let masters;
  window.setup=async urls=>{masters=await Promise.all(urls.map(url=>decode(url,n)));};

  // One common coordinate system for all shafts. Segment u runs along the shaft.
  function geometry(object,sites) {
    const rack=object==='rack', arms=[], enclosing=[], bands=[], zone=new Uint8Array(pixels);
    function tag({x,y,width,height},code) {
      for(let v=y;v<y+height;v++)for(let u=x;u<x+width;u++) {
        const p=n*v+u;
        requireTrue(zone[p]===0,'overlap in native masks');
        zone[p]=code;
      }
    }
    for(const {x,y,w,h,reach,thickness} of sites) {
      requireTrue((rack?w:h)===4&&(rack?h:w)===24&&reach===14&&thickness===4,'layout');
      const rect=(u,v,length,across)=>rack
        ? {x:x+v,y:y+u,width:across,height:length}
        : {x:x+u,y:y+v,width:length,height:across};
      enclosing.push(rect(20,-14,4,32));
      arms.push(rect(20,-14,4,14),rect(20,4,4,14));
      tag(rect(0,0,24,4),2);
      bands.push(Array.from({length:6},(_,k)=>[0,-4,4].map(v=>rect(k*4,v,4,4))));
    }
    arms.forEach(r=>tag(r,1));
    function contrast({data}) {
      function sum({x,y}) {
        let s=0;
        for(let v=y;v<y+4;v++)for(let u=x;u<x+4;u++) {
          const i=4*(n*v+u);
          s+=77*data[i]+150*data[i+1]+29*data[i+2];
        }
        return s;
      }
      return bands.map(line=>line.map(([a,b,c])=>
        (rack?1:-1)*(2*sum(a)-sum(b)-sum(c))/(2*16*256)));
    }
    return {arms,enclosing,zone,contrast};
  }

  function midpoint(a,b) {
    const data=new Uint8ClampedArray(4*pixels);
    for(let i=0;i<data.length;i++)data[i]=Math.floor((a.data[i]+b.data[i])/2);
    return {width:n,height:n,data};
  }
  function diff(a,b,zone) {
    let count=0,maxDelta=0,total=0,arm=0,shaft=0,outside=0,cap=0;
    for(let p=0;p<pixels;p++) {
      const i=4*p;
      requireTrue(a.data[i+3]===255&&b.data[i+3]===255,'unexpected alpha');
      let sum=0,peak=0;
      for(let j=i;j<i+3;j++) {
        const d=Math.abs(a.data[j]-b.data[j]);
        sum+=d; peak=Math.max(peak,d);
      }
      if(!sum)continue;
      count++; total+=sum; maxDelta=Math.max(maxDelta,peak);
      if(zone[p]===1)arm+=sum;
      else {
        if(zone[p]===2)shaft+=sum;
        outside++; cap=Math.max(cap,Math.ceil(peak/2));
      }
    }
    return {count,maxDelta,total,arm,shaft,outside,cap};
  }

  window.measure=async ({object,sites,side,quality,renderer})=>{
    const pairRenderer=window[renderer];
    const [a,b,neutral]=await Promise.all(masters.map(c=>transform(c,side,quality)));
    const {arms,enclosing,zone,contrast}=geometry(object,sites);
    const steps=[];
    if(side!==n)steps.push({type:'resize',width:side,height:side});
    if(quality!==null)steps.push({type:'jpeg',grid:'aligned'});
    if(side!==n)steps.push({type:'resize',width:n,height:n});
    const options=boxes=>({boxes,steps,sourceWidth:n,sourceHeight:n});
    const reference=contrast(neutral);
    const referenceMin=Math.min(...reference.flat());
    function score(frame) {
      const {count,maxDelta,total,arm,shaft}=diff(frame,neutral,zone);
      const weakest=contrast(frame).map((line,i)=>reference[i].some(v=>v<20)?null:
        Math.min(...line.map((v,k)=>v/reference[i][k])));
      const passes=threshold=>weakest.filter(r=>r!==null&&r>=threshold).length;
      return {count,maxDelta,total,arm,shaft,weakest,pass50:passes(.5),pass90:passes(.9)};
    }
    const valid=reference.filter(line=>Math.min(...line)>=20).length;
    requireTrue(score(neutral).pass90===valid,'neutral shaft control');
    requireTrue(!score({data:new Uint8ClampedArray(4*pixels).fill(255)}).pass50,'uniform shaft control');
    const result={input:[a,b,neutral].map(png),referenceMin,valid};
    const history=boxes=>[a,b].map(f=>IGHalo.apply(f,options(boxes)));
    const [ab,ba]=[[a,b],[b,a]].map(pair=>pairRenderer.apply(pair,options(arms)));
    const mid=midpoint(a,b);
    for(const [name,[x,y]] of Object.entries({
      history8:history(enclosing),history16:history(arms),consensus:[ab,ba],midpoint:[mid,midpoint(b,a)]
    })) {
      if(x.ok===false||y.ok===false) {
        result[name]={refusal:[x.report,y.report]};
        continue;
      }
      const different=diff(x,y,zone).count;
      const scores=[score(x)];
      if(different)scores.push(score(y));
      result[name]={different,png:[png(x),png(y)],scores};
      if(x.report)result[name].reports=[x.report,y.report];
    }
    const tampered={...b,data:b.data.slice()};
    tampered.data[0]^=1;
    const veto=pairRenderer.apply([a,tampered],options(arms));
    requireTrue(!veto.ok&&veto.report.outside>=1&&!veto.data,'unexpected far-corner acceptance');
    if(ab.ok&&ba.ok) {
      const input=diff(a,b,zone);
      for(const [frame,first] of [[ab,a],[ba,b]]) {
        const r=frame.report;
        requireTrue(r.excluded===896&&r.changed===diff(frame,first,zone).count,'edit counts');
        requireTrue(r.fringeCap===input.cap&&r.varying===input.outside&&!r.outside,'fringe counts');
        requireTrue(!diff(frame,mid,zone).outside,'non-midpoint fringe');
      }
      const inverted=[a,b].map(frame=>{
        const data=frame.data.slice();
        for(let p=0;p<pixels;p++)if(zone[p]===1)for(let k=p*4;k<p*4+3;k++)data[k]^=255;
        return {...frame,data};
      });
      const test=pairRenderer.apply(inverted,options(arms));
      requireTrue(test.ok,'core inversion was rejected');
      result.controls={consensusInverted:diff(test,ab,zone).count,
        midpointInverted:diff(midpoint(...inverted),mid,zone).count,
        cornerRejected:veto.report.outside};
    }
    return result;
  };
}

function summarize(rows) {
  const values={};
  for(const mode of modes) {
    const scored=rows.filter(r=>!r[mode].refusal);
    const outputs=scored.map(r=>r[mode]);
    function average(column,divisor=1) {
      return outputs.reduce((total,row)=>total+
        row.scores.reduce((s,x)=>s+x[column],0)/row.scores.length,0)/divisor;
    }
    const size=scored.length;
    values[mode]={pairs:size,equal:outputs.filter(o=>!o.different).length,
      excluded:mode==='midpoint'?0:outputs.reduce((s,o)=>s+o.reports[0].excluded,0)/size,
      fullMAE:average('total',size*3*640*640),armMAE:average('arm',size*3*896),
      shaftMAE:average('shaft',size*3*768),peak:Math.max(...outputs.flatMap(o=>o.scores.map(s=>s.maxDelta))),
      valid:scored.reduce((s,r)=>s+r.valid,0),pass50:average('pass50'),pass90:average('pass90')};
  }
  return values;
}

async function run(bridge=false) {
  const plan=sha(read('PLAN.md'));
  assert.equal(plan,'6ec5ed62e0f703a158478cbe3f4657f6e28984cd597efa88cadaf1590f20babb');
  assert.equal(sha(read('../../ends/layout.json')),hashes['layout.json']);
  const rows=[],errors=[];
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({deviceScaleFactor:1});
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Network access');});
    for(const file of ['halo','halo-consensus'])await page.addScriptTag({path:local('../../../src/'+file+'.js')});
    if(bridge)await page.addScriptTag({path:local('bridge.js')});
    const renderer=bridge?'IGBridge':'IGConsensus';
    await page.evaluate(helpers);
    for(const object of ['rack','console']) {
      const urls=['A','B','neutral'].map(k=>source('captures/'+object+'-'+k+'.png'));
      await page.evaluate(urls=>setup(urls),urls);
      for(const side of [640,512,320])for(const quality of [null,.98,.90,.75]) {
        const old=previous.rows.find(r=>r.object===object&&r.side===side&&r.quality===quality);
        const row=await page.evaluate(opts=>measure(opts),{object,sites:layout[object],side,quality,renderer});
        const decode=url=>Buffer.from(url.split(',')[1],'base64');
        row.input=row.input.map(url=>sha(decode(url)));
        assert.deepEqual(row.input.slice(0,2),old.input.png.sha256);
        for(const mode of modes) {
          const outcome=row[mode];
          if(outcome.refusal)continue;
          const images=outcome.png.map(decode);
          assert.equal(images[0].equals(images[1]),outcome.different===0);
          outcome.png=images.map(sha);
        }
        assert.deepEqual(row.history8.png,old.history.png.sha256);
        rows.push({object,side,quality,...row});
      }
    }
    assert.deepEqual(errors,[]);
    const native=rows.filter(r=>r.side===640&&r.quality===null);
    const converted=rows.filter(r=>!native.includes(r));
    assert.equal(native.length,2);
    assert.equal(converted.length,22);
    return {protocol:'halo-consensus-1',chrome:browser.version(),
      sha256:{plan,script:sha(read('check.cjs')),engine:sha(read('../../../src/halo.js')),
        consensus:sha(read('../../../src/halo-consensus.js')),previous:sha(read('../ends/results.json'))},
      native:summarize(native),converted:summarize(converted),rows};
  } finally {await browser.close();}
}

module.exports={run};
if(require.main===module)(async()=>{
  const output=process.argv[2];
  if(!output)throw Error('Use --check or a new JSON path');
  const results=await run();
  if(output==='--check')assert.equal(sha(JSON.stringify(results)),sha(JSON.stringify(JSON.parse(read('results.json')))));
  else fs.writeFileSync(output,JSON.stringify(results,null,2)+'\n',{flag:'wx'});
  console.table(results.converted);
})().catch(err=>{console.error(err);process.exitCode=1;});
