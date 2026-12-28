// Run from the repository root with node tests/sdk-shared.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

(async()=>{
  const {sharedPreview} = await import('../sdk/index.js');
  const pixel = (r,g=20,b=60) => ({width:1,height:1,data:Buffer.from([0,r,g,b,255,1]).subarray(1,5)});
  const a = pixel(10,40,90), b = pixel(33,38,81), c = pixel(12,21,76);
  const variants = [a,b,c];
  const before = variants.map(v=>Buffer.from(v.data));
  const result = sharedPreview(variants,{cap:12});
  assert.deepEqual(result, {
    ok:true, width:1, height:1, data:Uint8ClampedArray.of(21,30,83,255),
    report:{cap:12,requiredCap:12,maxSpread:23,differingPixels:1}
  });
  for (const order of [[a,c,b],[b,c,a],[b,a,c],[c,a,b],[c,b,a],[a,b,c,a,a]]) {
    assert.deepEqual(sharedPreview(order,{cap:12}),result);
    assert.deepEqual(sharedPreview(order,{cap:11}),{
      ok:false,report:{cap:11,requiredCap:12,maxSpread:23,differingPixels:1}
    });
  }
  result.data.fill(0);
  variants.forEach((v,i)=>assert.deepEqual(v.data,before[i]));
  assert.equal(sharedPreview([a,a],{cap:0}).report.differingPixels,0);
  assert(!sharedPreview([pixel(80),pixel(81)],{cap:0}).ok);
  for (const cap of [undefined,null,-1,256,1.1,'12',NaN,Infinity])
    assert.throws(()=>sharedPreview(variants,{cap}),RangeError);
  for (const invalid of [[],[a],[a,,c],[b,null],[a,{...a,width:2}],
    [a,{...a,data:new Uint8Array(4)}],[a,{...a,data:new Float32Array(4)}],
    [a,{...a,data:new Uint8Array(new SharedArrayBuffer(4)).fill(255)}]])
    assert.throws(()=>sharedPreview(invalid,{cap:12}));

  // Independent oracle, enumerate all 256 candidate levels for every ordered
  // pair of bytes. The ascending search picks the lower optimum on ties.
  const inputs = [new Uint8Array(4*65536),new Uint8ClampedArray(4*65536)];
  const exact = new Uint8Array(65536);
  for (let i=0;i<65536;i++) {
    const x=i>>8,y=i&255;
    inputs[0].set([x,255-x,120,255],4*i);
    inputs[1].set([y,255-y,120,255],4*i);
    let best=256;
    for (let z=0;z<256;z++) {
      const cost=Math.max(Math.abs(x-z),Math.abs(y-z));
      if (cost < best) {best=cost;exact[i]=z;}
    }
  }
  const frames = inputs.map(data=>({width:256,height:256,data}));
  const full = sharedPreview(frames,{cap:128});
  assert(full.ok);
  assert.equal(full.report.requiredCap,128);
  assert.equal(full.report.differingPixels,65536-256);
  assert(!('data' in sharedPreview(frames,{cap:127})));
  for (let i=0;i<65536;i++) {
    assert.equal(full.data[i*4],exact[i]);
    assert.equal(full.data[i*4+1],exact[65535-i]);
    assert.equal(full.data[i*4+2],120);
    assert.equal(full.data[i*4+3],255);
  }
  const report = require('../research/shared/capture.json');
  const digest = name => createHash('sha256')
    .update(fs.readFileSync(path.resolve(__dirname,'..',name))).digest('hex');
  // The byte-for-byte 0.6.0 prefix was the module used to capture these examples.
  const code=fs.readFileSync(path.resolve(__dirname,'../sdk/index.js'),'utf8');
  const prefix=code.split('// BEGIN autoContour SDK extension');
  assert.equal(prefix.length,2);
  assert.equal(report.sdkSHA256,createHash('sha256').update(prefix[0]).digest('hex'));
  assert.deepEqual(report.rows.map(r=>r.size),['large','fine']);
  for (const row of report.rows) {
    assert(row.high.requiredCap > row.high.cap);
    assert(row.low.requiredCap <= row.low.cap);
    for(const side of [320,640,960]) {
      assert.equal(row.controlDirections[side],require('../research/twins/templates.json')[row.size].A);
      const screens=row.screens[side];
      assert.notEqual(screens.A,screens.B);
      assert.equal(screens.shared,screens.reverse);
      if(side===640) for(const key of ['A','B','shared'])
        assert.equal(screens[key],digest('research/shared/'+row.size+'-'+key+'-640.png'));
    }
  }
  console.log('PASS sharedPreview, 65,536 ordered byte pairs, permutations, refusals, six archived order checks');
})().catch(err=>{console.error(err);process.exitCode=1;});
