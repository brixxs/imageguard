// Independent check of the fixed 8-bit design family. No browser or network.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {inflateSync} = require('node:zlib');
const layout = require('../twins/templates.json');
const archive = require('./capture.json');
const side = layout.side, cap = 12;
const read = f => fs.readFileSync(path.resolve(__dirname,f));
const sha = data => createHash('sha256').update(data).digest('hex');
const original = new Map(read('../twins/frozen.sha256').toString().trim().split('\n')
  .map(line=>line.split('  ').reverse()));

// Only the hash-pinned, non-interlaced RGB8 screenshots in this repository.
// Decode PNG filters on the stored samples, independently of browser color management.
function rgba(name,digest) {
  const file=read(name);
  assert.equal(sha(file),digest,name);
  assert.equal(file.readUInt32BE(16),side);
  assert.equal(file.readUInt32BE(20),side);
  assert.deepEqual([...file.subarray(24,29)],[8,2,0,0,0]);
  const parts=[];
  for(let i=8;i<file.length;) {
    const n=file.readUInt32BE(i);
    if(file.toString('ascii',i+4,i+8)==='IDAT') parts.push(file.subarray(i+8,i+8+n));
    i+=n+12;
  }
  const stride=3*side+1;
  const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:stride*side});
  assert.equal(raw.length,stride*side);
  const bytes=Buffer.alloc(side*side*4,255);
  let p=0;
  for(let y=0;y<side;y++) {
    const filter=raw[y*stride];
    assert(filter<=4);
    for(let j=1;j<stride;j++) {
      const i=y*stride+j;
      const a=j>3?raw[i-3]:0, b=y?raw[i-stride]:0, c=y&&j>3?raw[i-stride-3]:0;
      const da=Math.abs(b-c), db=Math.abs(a-c), dc=Math.abs(a+b-2*c);
      const paeth=da<=db&&da<=dc?a:db<=dc?b:c;
      raw[i]+=[0,a,b,(a+b)>>1,paeth][filter];
      bytes[p++]=raw[i];
      if(j%3===0) p++;
    }
  }
  return bytes;
}

function checkFamily({size,screens,high,low},sharedPreview) {
  const spec=layout[size];
  assert.equal(spec.boxes.length,8);
  assert.match(spec.A,/^[LR]{8}$/);
  assert.equal(spec.B,spec.A.replace(/[LR]/g,c=>c==='L'?'R':'L'));
  const load=v=>rgba(size+'-'+v+'-640.png',screens[640][v]);
  const A=load('A'), B=load('B'), preview=load('shared');
  const matchesPreview=data=>preview.equals(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  const [X,Y]=['A','B'].map(v=>{
    const f='inputs/'+size+'-'+v+'-clean.png';
    return rgba('../twins/'+f,original.get(f));
  });
  const image=data=>({width:side,height:side,data});
  const run=(x,y,n=cap)=>sharedPreview([image(x),image(y)],{cap:n});
  const rejected=run(X,Y);
  assert.deepEqual(rejected,{ok:false,report:high});
  assert(high.requiredCap>cap && run(X,Y,high.requiredCap).ok);

  // Build disjoint masks from the actual layout. Every varying pixel must
  // fall inside exactly one box. Per-coordinate ranges need not be uniform.
  const owner=new Uint8Array(side*side);
  const bits=spec.boxes.map(([x,y,w,h],j)=>{
    assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=side && y+h<=side);
    for(let v=y;v<y+h;v++) for(let u=x;u<x+w;u++) {
      const p=v*side+u;
      assert.equal(owner[p],0);
      owner[p]=j+1;
    }
    return [];
  });
  const spreads={}, peaks=Array(8).fill(0);
  let highPeak=0;
  for(let k=0;k<A.length;k++) {
    const base=Math.min(X[k],Y[k]);
    highPeak=Math.max(highPeak,Math.abs(X[k]-Y[k]));
    assert.equal(A[k],base+Math.round((X[k]-base)/10));
    assert.equal(B[k],base+Math.round((Y[k]-base)/10));
    assert.equal(preview[k],Math.floor((A[k]+B[k])/2));
    if(k%4===3) continue;
    const spread=Math.abs(A[k]-B[k]);
    spreads[spread]=(spreads[spread]||0)+1;
    if(!spread) continue;
    const j=owner[k>>2]-1;
    assert(j>=0,'Varying sample outside box');
    bits[j].push(k);
    peaks[j]=Math.max(peaks[j],spread);
  }
  assert.equal(high.requiredCap,Math.ceil(highPeak/2));
  assert(peaks.every(v=>v>0));
  const requiredCap=Math.ceil(Math.max(...peaks)/2);
  assert.equal(requiredCap,low.requiredCap);
  assert.equal(run(A,B,requiredCap-1).ok,false);

  // Two reusable whole images. A set bit takes B in that region, never
  // in the fixed background. The complementary design takes the opposite.
  const left=Buffer.from(A),right=Buffer.from(B);
  const privateHashes=new Set(), maxima={}, changedPixels={};
  // Keep the 256-way cross-check small by packing just the variable pixels.
  const variable=[...new Set(bits.flat().map(k=>k&~3))];
  assert.equal(variable.length,low.differingPixels);
  const packed=frame=>{
    const data=Buffer.alloc(4*variable.length);
    variable.forEach((start,j)=>data.writeUInt32LE(frame.readUInt32LE(start),4*j));
    return {width:variable.length,height:1,data};
  };
  const family=[];
  for(let mask=0;mask<256;mask++) {
    for(let j=0;j<8;j++) {
      const swap=mask&(1<<j);
      for(const k of bits[j]) {
        left[k]=swap?B[k]:A[k];
        right[k]=swap?A[k]:B[k];
      }
    }
    privateHashes.add(sha(left));
    family.push(packed(left));
    const result=run(left,right);
    assert(result.ok);
    assert.deepEqual(result.report,low);
    assert(matchesPreview(result.data),'Mismatch at '+size+' pattern '+mask);
    let maximum=0, changed=0;
    for(let k=0;k<left.length;k+=4) {
      let d=0;
      for(let c=k;c<k+3;c++) d=Math.max(d,Math.abs(left[c]-result.data[c]));
      maximum=Math.max(maximum,d);
      if(d) changed++;
    }
    assert(maximum<=cap);
    maxima[maximum]=(maxima[maximum]||0)+1;
    changedPixels[changed]=(changedPixels[changed]||0)+1;
  }
  assert.equal(privateHashes.size,256);
  const whole=sharedPreview(family,{cap});
  assert(whole.ok);
  assert.deepEqual(whole.report,low);
  assert.deepEqual(Buffer.from(whole.data),packed(preview).data);

  // If a second design agrees with the private one at just one position,
  // that position can become visible in the preview.
  const partial=Buffer.from(B);
  for(const k of bits[0]) partial[k]=A[k];
  const unsafe=run(A,partial);
  assert(unsafe.ok && !matchesPreview(unsafe.data));
  assert(bits[0].every(k=>unsafe.data[k]===A[k]));

  return {size,patterns:privateHashes.size,orderedPairs:256,distinctPreviews:1,
    jointCheckPixels:variable.length,
    previewRGBA_SHA256:sha(preview),spreadsRGB:spreads,maxSpreadPerKnob:peaks,
    requiredCap,maximumChangeHistogram:maxima,changedPixelHistogram:changedPixels,
    originalRequiredCap:high.requiredCap,incompleteComplementChangedPreview:true};
}

(async()=>{
  assert.equal(side,640);
  assert.equal(sha(read('../../sdk/index.js').toString().split('// BEGIN autoContour SDK extension')[0]),archive.sdkSHA256);
  assert.equal(sha(read('../twins/templates.json')),original.get('templates.json'));
  assert.deepEqual(archive.rows.map(r=>r.size),['large','fine']);
  const {sharedPreview}=await import('../../sdk/index.js');
  const rows=archive.rows.map(row=>checkFamily(row,sharedPreview));
  const report={side,cap,sdkSHA256:archive.sdkSHA256,captureSHA256:sha(read('capture.json')),
    templatesSHA256:original.get('templates.json'),rows};
  const text=JSON.stringify(report,null,2)+'\n';
  const [arg,...rest]=process.argv.slice(2);
  assert.equal(rest.length,0);
  if(arg==='--check') assert.equal(read('family.json').toString(),text);
  else if(arg) fs.writeFileSync(arg,text,{flag:'wx'});
  else process.stdout.write(text);
  console.error('PASS 2 families × 256 patterns, one verified preview per size, cap '+cap);
})().catch(err=>{console.error(err);process.exitCode=1;});
