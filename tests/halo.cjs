// node tests/halo.cjs — standalone Node checks for the public Halo SDK.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const read = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8').replaceAll('\r\n', '\n');
const [prefix, extension, extra] = read('sdk/index.js').split('// BEGIN Halo SDK extension');
assert.equal(extra, undefined);
assert.equal(createHash('sha256').update(prefix).digest('hex'),
  '668d54c088bee98db7f177417a608e3c86d9488fbea7e1dea7aaea2922691586');
for (const f of ['src/halo.js', 'src/halo-family.js', 'src/halo-consensus.js', 'src/halo-bridge.js']) {
  assert(extension.includes(read(f)), f);
}
const bridgeStudy=require('../research/halo/consensus/bridge.json');
const bridgeSource=fs.readFileSync(path.resolve(__dirname,'../src/halo-bridge.js'));
assert.deepEqual(bridgeSource,fs.readFileSync(path.resolve(__dirname,'../research/halo/consensus/bridge.js')));
assert.equal(createHash('sha256').update(bridgeSource).digest('hex'),bridgeStudy.sha256.bridge);
// Evaluate the actual study code independently, sharing byte constructors with the test.
const classicBridge=require('node:vm').runInNewContext(
  ['src/halo.js','src/halo-consensus.js','research/halo/consensus/bridge.js'].map(read).join('\n')+
    '\nwindow.IGBridge.apply;', {window:{}, ArrayBuffer, Uint8ClampedArray, Uint8Array});

const box = (x, y, width = 1, height = 1) => ({x, y, width, height});
const jpeg = {type:'jpeg', grid:'aligned'};
const unknown = {type:'jpeg', grid:'unknown'};
const resize = (width, height) => ({type:'resize', width, height});
const index = (f, x, y) => 4 * (y * f.width + x);
const frame = (width, height, Type = Uint8ClampedArray) => {
  const size = width * height * 4;
  const raw = Type === Buffer ? Buffer.alloc(size+13) : new Type(size+13);
  const data = raw.subarray(7, size+7);
  for (let k=0; k<size; k+=4) data.set([23, 58, 119, 255], k);
  return {width, height, data};
};

function geometry(plan) {
  function project(b, ...steps) {
    return plan(64, 48, {boxes:[b], steps})[0];
  }
  assert.deepEqual(project(box(16, 16, 16, 16), jpeg), box(15, 15, 18, 18));
  assert.deepEqual(project(box(15, 15, 2, 2), jpeg), box(0, 0, 33, 33));
  assert.deepEqual(project(box(63, 47), jpeg), box(47, 31, 17, 17));
  assert.deepEqual(project(box(16, 16, 16, 16), jpeg, jpeg), box(0, 0, 49, 48));
  assert.deepEqual(project(box(20, 20, 4, 4), resize(32, 24), jpeg, resize(64, 48)), box(0, 0, 35, 35));
  assert.deepEqual(plan(32, 24, {sourceWidth:64, sourceHeight:48,
    boxes:[box(20, 20, 4, 4)], steps:[resize(32, 24)]}), [box(9, 9, 4, 4)]);

  // Enumerate all JPEG grid origins. Union over phase must equal the unknown-grid rule.
  for (let x=0; x<64; x++) for (const w of new Set([1, Math.min(7,64-x), 64-x])) {
    let lo=64, hi=0;
    for (let origin=0; origin<16; origin++) {
      const first=x-((x-origin+16)%16);
      const last=x+w-1;
      const end=last+16-((last-origin+16)%16);
      lo=Math.min(lo, Math.max(0, first-1));
      hi=Math.max(hi, Math.min(64, end+1));
    }
    assert.deepEqual(project(box(x, 24, w, 1), unknown), box(lo, 8, hi-lo, 33));
  }
  // Reference linear sampling at output pixel centers, including noninteger ratios.
  for (let from=1; from<=19; from++) for (let to=1; to<=23; to++) {
    for (let a=0; a<from; a++) {
      const [r]=plan(to, 1, {sourceWidth:from, boxes:[box(a,0)], steps:[resize(to,1)]});
      for (let u=0; u<to; u++) {
        const distance=Math.abs((2*u+1)*from-(2*a+1)*to);
        if (distance<2*to) assert(u>=r.x && u<r.x+r.width, 'Missing bilinear support');
      }
    }
  }

  const opts={boxes:[box(0,0)],steps:[]};
  for (const dimensions of [[0,1], [1,NaN], [1.25,4], [4097,1], [4096,1025]]) {
    assert.throws(()=>plan(...dimensions, opts), RangeError);
  }
  for (const option of [{boxes:undefined}, {boxes:[]}, {boxes:Array(129).fill(box(0,0))}, {boxes:Array(1)},
    {boxes:[box(-1,0)]}, {boxes:[box(0,0,0)]}, {boxes:[box(.5,0)]}, {boxes:[box(63,47,2)]},
    {steps:undefined}, {steps:Array(17).fill(jpeg)}, {steps:[{type:'jpeg'}]},
    {steps:[{type:'jpeg',grid:'guessed'}]}, {steps:[{type:'crop'}]},
    {steps:[resize(64,40)]}, {steps:[resize(5000,5000),resize(64,48)]},
    {sourceHeight:16385,steps:[resize(64,48)]}]) {
    assert.throws(()=>plan(64, 48, {...opts, ...option}));
  }
  assert.equal(plan(64,48,{boxes:Array(128).fill(box(0,0)),steps:Array(16).fill(resize(64,48))}).length,128);
}

function invalid(f) {
  const length=f.data.length;
  const transparent=new Uint8Array(f.data);
  transparent[3]=0;
  return [{...f,width:f.width+1}, ...[transparent, new Uint8Array(length-1), new Int8Array(length),
    new Uint8Array(new SharedArrayBuffer(length)).fill(255), new Float32Array(length/4),
    new DataView(new ArrayBuffer(length))].map(data=>({...f,data}))];
}

function repair(withhold) {
  const boxes=[box(0,0,3,3),box(1,1,3,3),box(0,0,3,3),box(6,5)];
  const opts=Object.freeze({boxes:Object.freeze(boxes.map(Object.freeze)),steps:Object.freeze([])});
  for (const Type of [Uint8Array, Uint8ClampedArray, Buffer]) {
    const f=frame(7,6,Type), plain=new Uint8ClampedArray(f.data);
    for (const b of boxes) for (let y=b.y; y<b.y+b.height; y++) for (let x=b.x; x<b.x+b.width; x++) {
      f.data.set([250,x,y], index(f,x,y));
    }
    const before=Buffer.from(f.data);
    const result=withhold(f,opts);
    assert.deepEqual(result.report, {excluded:15,changed:15});
    assert.deepEqual(result.data,plain);
    assert.deepEqual(result.boxes,boxes);
    assert.notEqual(result.data.buffer,f.data.buffer);
    result.data.fill(0);
    result.boxes[0].x=100;
    assert.deepEqual(Buffer.from(f.data),before);
    assert.deepEqual(withhold(f,{...opts,boxes:[...boxes].reverse()}).data,plain);
  }
  // A single public pixel remains on these narrow frames.
  for (const [w,h] of [[1,37],[37,1]]) {
    const f=frame(w,h);
    f.data.set([144,78,13],0);
    const r=withhold(f,{boxes:[w===1?box(0,1,1,36):box(1,0,36,1)],steps:[]});
    assert.equal(r.report.changed,36);
    for (let k=0; k<r.data.length; k+=4) assert.deepEqual(r.data.slice(k,k+4),f.data.slice(0,4));
  }
  const opts2={boxes:[box(16,16)],steps:[jpeg]};
  const a=frame(64,48),b=frame(64,48);
  for (let y=0;y<48;y++) for (let x=0;x<64;x++) {
    const k=index(a,x,y);
    a.data.set([x*4,y*5,(x*y)%255],k);
    b.data.set(a.data.slice(k,k+3),k);
    if (x>=15&&x<33&&y>=15&&y<33) for (let i=k;i<k+3;i++) b.data[i]^=255;
  }
  const r=withhold(a,opts2);
  assert.deepEqual(r.data,withhold(b,opts2).data);
  assert.equal(r.report.excluded,324);
  let changed=0;
  for (let y=0;y<48;y++) for (let x=0;x<64;x++) {
    const k=index(a,x,y);
    if (r.data.subarray(k,k+4).some((v,i)=>v!==a.data[k+i])) {
      assert(x>=15&&x<33&&y>=15&&y<33);
      changed++;
    }
  }
  assert.equal(r.report.changed,changed);
  b.data[index(b,33,16)]^=1;
  assert.notDeepEqual(r.data,withhold(b,opts2).data);
  for (const bad of invalid(a)) assert.throws(()=>withhold(bad,opts2));
  assert.throws(()=>withhold(frame(16,16),{boxes:[box(0,0)],steps:[jpeg]}),/surrounding/);
}

function consensus(combine) {
  const options={boxes:[box(22,12,2,2),box(22,12)],steps:[jpeg]};
  const a=frame(48,32,Buffer),b=frame(48,32,Uint8Array),c=frame(48,32);
  const first=index(a,15,0),last=index(a,32,16),core=index(a,22,12);
  const frames=[a,b,c];
  // All variants share the same high-contrast accent in the fringe.
  const accent=index(a,18,3);
  for (const f of frames) f.data.set([241,3,111],accent);
  a.data.set([0,44,31],first);
  b.data.set([5,41,33],first);
  c.data.set([3,40,30],first);
  c.data[last+2]+=1;
  b.data[core]=255;
  const before=frames.map(f=>Buffer.from(f.data));
  const r=combine(frames,options);
  assert.equal(r.ok,true);
  assert.deepEqual(r.report,{excluded:4,changed:1,fringeCap:3,varying:2,outside:0});
  assert.deepEqual([...r.data.slice(first,first+4)],[2,42,31,255]);
  assert.deepEqual([...r.data.slice(accent,accent+4)],[241,3,111,255]);
  assert.equal(r.data[last+2],119);
  assert.deepEqual(r.data.slice(core,core+4),Uint8ClampedArray.of(23,58,119,255));
  const rotated=combine([b,c,a],options);
  assert.deepEqual(rotated.data,r.data);
  assert.equal(rotated.report.changed,2); // relative to b
  for (const [i,f] of frames.entries()) {
    assert.deepEqual(Buffer.from(f.data),before[i]);
    assert.notEqual(f.data.buffer,r.data.buffer);
  }
  // The core can vary arbitrarily without entering the balanced raster.
  a.data.set([9,8,7],core);
  assert.deepEqual(combine(frames,options).data,r.data);
  assert.deepEqual(combine(frames,{...options,steps:[]}),{ok:false,report:{outside:2}});
  b.data[index(a,33,16)+2]++;
  c.data.set([0,0,0],index(c,14,0));
  assert.deepEqual(combine(frames,options),{ok:false,report:{outside:2}});
  for (const bad of invalid(a)) assert.throws(()=>combine([a,bad],options));
  const hiddenAlpha=frame(48,32);
  hiddenAlpha.data[core+3]=0;
  assert.throws(()=>combine([a,hiddenAlpha],options),/transparency/);
  for (const invalidSet of [[],[a],Array(17).fill(a)]) assert.throws(()=>combine(invalidSet,options));
  assert.throws(()=>combine([a,a],{...options,sourceWidth:64,steps:[resize(48,32)]}),/geometry/);
  const full=combine(Array(16).fill(a),{...options,steps:[resize(24,16),jpeg,resize(48,32)]});
  assert.equal(full.ok,true);
  assert.equal(full.report.fringeCap,0);
  // Check every possible channel spread against an independent integer search.
  const dark=frame(32,32),light=frame(32,32);
  const one={boxes:[box(2,2)],steps:[jpeg]};
  dark.data[0]=0;
  for (let gap=0;gap<=255;gap++) {
    light.data[0]=gap;
    const result=combine([dark,light],one);
    let best=256;
    for (let t=0;t<=255;t++) best=Math.min(best,Math.max(t,Math.abs(gap-t)));
    assert.equal(result.report.fringeCap,best);
    assert.equal(result.data[0],Math.floor(gap/2));
  }
}

function bridge(restore, combine) {
  const check=(frames,options)=>{
    const saved=frames.map(f=>Buffer.from(f.data));
    const r=restore(frames,options);
    assert.deepEqual(r,structuredClone(classicBridge(frames,options)));
    for (const [i,f] of frames.entries()) {
      assert.deepEqual(Buffer.from(f.data),saved[i]);
      if (r.ok) assert.notEqual(f.data.buffer,r.data.buffer);
    }
    return r;
  };
  // Alter all channels in the cores while keeping the exterior linear.
  const gradient=frame(17,13);
  for (let y=0;y<13;y++) for (let x=0;x<17;x++)
    gradient.data.set([25+5*x+3*y,156-4*y,199-2*x],index(gradient,x,y));
  const pair=[frame(17,13,Buffer),frame(17,13,Uint8Array)];
  const boxes=[box(1,3,7,3),box(10,4,2,8)];
  for (const [i,f] of pair.entries()) {
    f.data.set(gradient.data);
    for (const r of boxes) for (let y=r.y;y<r.y+r.height;y++) for (let x=r.x;x<r.x+r.width;x++) {
      const k=index(f,x,y);
      f.data.fill(i*255,k,k+3);
    }
  }
  for (const order of [boxes,[...boxes].reverse()]) {
    const r=check(pair,{boxes:order,steps:[]});
    assert.deepEqual(r.data,gradient.data);
    assert.equal(r.report.changed,bridgeStudy.unit.gradientPositions);
    assert.equal(r.report.bridged,2);
    assert.deepEqual(check([...pair].reverse(),{boxes:order,steps:[]}).data,r.data);
  }
  pair[1].data[0]++;
  assert.deepEqual(check(pair,{boxes,steps:[]}),{ok:false,report:{outside:1}});

  // Use the common anchors, with half-integer interpolation rounded up.
  const a=frame(48,32),b=frame(48,32);
  const options={boxes:[box(16,6,6,1)],steps:[jpeg]};
  for (const [i,f] of [a,b].entries()) {
    f.data[index(f,16,5)]=10+2*i;
    f.data[index(f,16,7)]=12;
    f.data[index(f,16,6)]=255*i;
  }
  const r=check([a,b],options),standard=combine([a,b],options);
  assert.equal(r.data[index(r,16,5)],11);
  assert.equal(r.data[index(r,16,6)],12);
  assert.equal(r.report.fringeCap,1);
  for (let k=0;k<r.data.length;k++) {
    if (k<index(r,16,6)||k>=index(r,22,6)) assert.equal(r.data[k],standard.data[k]);
  }
  const fallback=[
    [box(2,2,3,3)], [box(0,0,9,2)], [box(1,10,8,3)], [box(0,2,3,9)], [box(15,4,2,6)],
    [boxes[0],box(5,3,7,2)], [boxes[0],box(5,6,6,2)], [boxes[1],box(12,9,3,4)], Array(128).fill(boxes[0])
  ];
  assert.equal(fallback.length,bridgeStudy.unit.fallbackChecks);
  for (const boxes of fallback) {
    const same=[gradient,gradient], opts={boxes,steps:[]};
    const r=check(same,opts);
    assert.equal(r.report.bridged,0);
    assert.deepEqual(r.data,combine(same,opts).data);
  }
  // Negative control. A sharp edge becomes a ramp even with two identical inputs.
  const step=frame(17,13);
  for (let y=0;y<13;y++) for (let x=0;x<17;x++) {
    const k=index(step,x,y);
    step.data.fill(y<6?0:255,k,k+3);
  }
  const edge=check([step,step],{boxes:[box(2,4,12,4)],steps:[]});
  const rows=[4,5,6,7].map(y=>edge.data[index(edge,2,y)]);
  assert.deepEqual({rows,changed:edge.report.changed},bridgeStudy.unit.step);
  assert.deepEqual(rows,[51,102,153,204]);
}

async function families(compile) {
  // Adjacent JPEG footprints overlap in two columns. The outer two are disjoint.
  const options={width:64,height:32,boxes:[box(8,8),box(24,8),box(40,8)],levels:2};
  function render([a,b,c],f=frame(64,32)) {
    [a,b,c].forEach((value,i)=>{f.data[index(f,8+i*16,8)]=23+value*100;});
    f.data[index(f,16,8)+1]=58+(a^b);  // invisible when A and B change together
    f.data[index(f,32,8)+2]=119+(b&c); // invisible on one-at-a-time probes
    return f;
  }
  const rows=[],scratch=frame(64,32,Buffer);
  const audit=await compile(options,async states=>{
    rows.push([...states]);
    return render(states,scratch);
  });
  assert.deepEqual(rows,[[0,0,0],[1,0,1],[0,1,0],[1,1,1]]);
  assert.deepEqual(audit.report,{probes:4,colors:[0,1,0],excluded:5,conservative:49*17});
  const mask=new Uint8Array(64*32);
  for (const x of [8,16,24,32,40]) mask[8*64+x]=1;
  assert.deepEqual(audit.mask,mask);
  // Exposed diagnostics, renderer buffers and returned pixels must be independent.
  audit.mask.fill(0);
  audit.report.colors.fill(99);
  scratch.data.fill(0);
  const expected=frame(64,32);
  for (let k=0; k<8; k++) {
    const f=render([k&1,(k>>1)&1,(k>>2)&1]);
    const before=f.data.slice(),r=audit.check(f);
    assert.deepEqual(r,{ok:true,...expected});
    r.data.fill(0);
    assert.deepEqual(f.data,before);
    assert.deepEqual(audit.check(f).data,expected.data);
  }
  const candidate=render([0,1,1]);
  candidate.data[index(candidate,10,8)]^=1; // inside conservative rectangle, outside reduced mask
  assert.deepEqual(audit.check(candidate),{ok:false});
  candidate.data[index(candidate,10,8)]^=1;
  candidate.data[index(candidate,63,31)+2]^=1;
  audit.mask.fill(1);
  assert.deepEqual(audit.check(candidate),{ok:false});
  for (const bad of invalid(expected)) {
    assert.throws(()=>audit.check(bad));
    await assert.rejects(compile(options,()=>bad));
  }
  await assert.rejects(compile(options, states=>{
    const f=render(states);
    f.data[index(f,63,31)]+=states[0];
    return f;
  }),/outside/);
  // A hidden dependency between same-color sites escapes all scheduled probes.
  // An actual candidate with unequal A and C must still be refused, without data.
  function nonlocal(states) {
    const f=render(states);
    f.data[index(f,63,31)]+=states[0]^states[2];
    return f;
  }
  const fooled=await compile(options,nonlocal);
  assert.deepEqual(fooled.check(nonlocal([1,0,0])),{ok:false});
  assert.equal(fooled.check(nonlocal([1,0,1])).ok,true);
  await assert.rejects(compile(options,async()=>{throw Error('decode failed');}),/decode failed/);
  await assert.rejects(compile({width:8,height:8,levels:2,boxes:[box(0,0)]},()=>frame(8,8)),/surrounding/);

  // The budget counts probes, not boxes. Exercise both sides of 4,096.
  const small=frame(18,1);
  const spec={width:18,height:1,levels:2,boxes:Array.from({length:12},(_,i)=>box(i,0))};
  const seen=new Set();
  const exact=await compile(spec,states=>{seen.add(states.join('')); return small;});
  assert.equal(seen.size,4096);
  assert.equal(exact.report.probes,4096);
  let calls=0;
  for (const change of [{boxes:[...spec.boxes,box(12,0)]},{levels:3},{levels:1},{levels:17},{levels:2.5}]) {
    await assert.rejects(compile({...spec,...change},()=>{calls++;return small;}),RangeError);
  }
  assert.equal(calls,0);
  const many={width:512,height:256,levels:16,boxes:Array.from({length:128},(_,i)=>box(32*(i%16),32*(i>>4)))};
  const still=frame(many.width,many.height);
  const independent=await compile(many,()=>still);
  assert.equal(independent.report.probes,16);
  assert.equal(independent.report.excluded,128);
}

(async()=>{
  const keys=Reflect.ownKeys(globalThis);
  const {planHalo,withholdHalo,compileHaloFamily,consensusHalo,bridgeHalo}=await import('../sdk/index.js');
  assert.deepEqual(Reflect.ownKeys(globalThis),keys);
  geometry(planHalo);
  repair(withholdHalo);
  consensus(consensusHalo);
  bridge(bridgeHalo,consensusHalo);
  await families(compileHaloFamily);
  console.log('PASS Halo SDK, projection, repair, isolation, 256 spreads, bridge study parity, XOR and joint probes, refusal and budgets');
})().catch(err=>{console.error(err);process.exitCode=1;});
