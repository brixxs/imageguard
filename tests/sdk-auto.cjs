// node tests/sdk-auto.cjs [--browser] from the repository root.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname,'..',f));
const scripts = ['src/auto.js','src/spread.js'].map(name=>read(name).toString());

// Run the untouched browser sources in their own namespace.
const classic = vm.runInNewContext(scripts.join('\n')+'\n;({IGAuto,IGSpread})');
const modes = ['shape','random','spread'];

function sample(width,height) {
  const size=width*height*4;
  const data=Buffer.alloc(size+13).subarray(7,size+7);
  let seed=3819;
  for(let k=0;k<size;k++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[k]=k%4===3 ? 255 : seed>>>24;
  }
  return {width,height,data};
}

function verify(autoContour,frame,options) {
  const {width,height,data}=frame;
  const before=Buffer.from(data);
  const {mode,cap,count}=options;
  const expected=mode==='spread'
    ? classic.IGSpread.apply(frame,{cap,count}) : classic.IGAuto.apply(frame,options);
  const result=autoContour(frame,options);
  assert.equal(result.width,width);
  assert.equal(result.height,height);
  assert(result.data instanceof Uint8ClampedArray);
  assert.notEqual(result.data.buffer,data.buffer);
  assert.deepEqual(result.data,new Uint8ClampedArray(expected.data));
  assert.deepEqual(result.sites,JSON.parse(JSON.stringify(expected.sites)));
  assert.deepEqual(result.report,{...expected.report});
  assert.equal(result.sites.length,Math.min(result.report.eligible,count));
  assert.deepEqual(data,before);
  let changed=0, maximum=0;
  for(let i=0;i<width*height;i++) {
    const k=4*i;
    const d=result.data[k]-data[k];
    if(d) {
      changed++;
      assert((i%width|Math.floor(i/width))&1,'Even/even anchor changed');
    }
    assert.equal(result.data[k+1]-data[k+1],d);
    assert.equal(result.data[k+2]-data[k+2],d);
    assert.equal(result.data[k+3],255);
    maximum=Math.max(maximum,Math.abs(d));
  }
  assert(maximum<=cap && changed<=result.report.selected);
  assert.equal(result.report.maxDelta,maximum);
  assert.equal(result.report.changed,changed);
  const repeat=autoContour(result,options);
  assert.deepEqual(repeat.data,result.data);
  assert.deepEqual(repeat.sites,result.sites);
  assert.equal(repeat.report.changed,0);
}

async function browserParity() {
  const browser=await require('playwright').chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    const requests=[];
    page.on('request',req=>{if(/^https?:/.test(req.url())) requests.push(req.url());});
    for(const content of scripts) await page.addScriptTag({content});
    await page.evaluate(async code=>{
      const original=[window.IGAuto,window.IGSpread];
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      const sdk=await import(url);
      URL.revokeObjectURL(url);
      if(original[0]!==window.IGAuto || original[1]!==window.IGSpread)
        throw Error('SDK replaced a browser global');
      window.invokeSDK=sdk.autoContour;
    },read('sdk/index.js').toString());
    const rows=require('../research/auto/capture.json').rows;
    for(const name of ['case','espresso','radio','trainer']) {
      const url=mode=>'data:image/png;base64,'+
        read('research/auto/captures/'+name+'-'+mode+'.png').toString('base64');
      const results=await page.evaluate(async({clean,shape,random,modes})=>{
        async function decode(src) {
          const image=new Image();
          image.src=src;
          await image.decode();
          const canvas=document.createElement('canvas');
          canvas.width=image.width;
          canvas.height=image.height;
          const g=canvas.getContext('2d');
          g.drawImage(image,0,0);
          return g.getImageData(0,0,image.width,image.height);
        }
        const frame=await decode(clean);
        const results={};
        for(const mode of modes) {
          const expected=mode==='spread'?IGSpread.apply(frame):IGAuto.apply(frame,{mode});
          const {data,width,height,report,sites}=window.invokeSDK(frame,{mode});
          new ImageData(data,width,height);
          if(!data.every((v,i)=>v===expected.data[i])||
              JSON.stringify([report,sites])!==JSON.stringify([expected.report,expected.sites]))
            throw Error('Classic mismatch for '+mode);
          if(mode!=='spread') {
            const archive=await decode(mode==='shape'?shape:random);
            if(!data.every((v,i)=>v===archive.data[i])) throw Error('Capture mismatch for '+mode);
          }
          results[mode]={report,sites};
        }
        return results;
      },{clean:url('clean'),shape:url('shape'),random:url('random'),modes});
      for(const mode of ['shape','random']) {
        const row=rows.find(r=>r.object===name&&r.mode===mode);
        assert.deepEqual(results[mode],{report:row.report,sites:row.sites});
      }
    }
    assert.deepEqual(requests,[]);
    console.log('PASS Chrome autoContour, four images × three modes, eight identical archived rasters, no HTTP');
  } finally {await browser.close();}
}

(async()=>{
  const keys=Reflect.ownKeys(globalThis);
  const {autoContour}=await import('../sdk/index.js');
  assert.deepEqual(Reflect.ownKeys(globalThis),keys);
  const dimensions=[[1,1],[16,16],[17,17],[83,84],[85,87],[87,86],[91,98],[170,171],
    [254,193],[4096,17],[19,4096],[477,481]];
  let cases=0;
  for(const [i,[w,h]] of dimensions.entries()) {
    const frame=sample(w,h);
    for(const mode of modes) {
      verify(autoContour,frame,{mode,cap:[0,1,5,12][i%4],count:[1,256,1024][i%3],
        seed:i%2?0:0xffffffff});
      cases++;
    }
  }
  const frame=sample(241,183);
  assert.deepEqual(autoContour(frame),autoContour(frame,{mode:'shape',cap:5,count:256,seed:71029}));
  const defaultRandom=autoContour(frame,{mode:'random',count:10});
  assert.deepEqual(defaultRandom,autoContour(frame,{mode:'random',count:10,seed:71029}));
  assert.notDeepEqual(defaultRandom.sites,autoContour(frame,{mode:'random',count:10,seed:0}).sites);
  assert.notDeepEqual(autoContour(frame,{count:10}).sites,autoContour(frame,{mode:'spread',count:10}).sites);
  for(const mode of modes) {
    for(const invalid of [{cap:-1},{cap:13},{cap:NaN},{count:0},{count:1025},{count:3.2},
      {seed:-1},{seed:2**32},{seed:0.1},{seed:'15'},{mode:'other'},{mode:null}])
      assert.throws(()=>autoContour(frame,{mode,...invalid}));
    for(const bad of [sample(4097,1),sample(1,4097),{...frame,data:frame.data.subarray(4)},
      {width:1,height:1,data:Buffer.alloc(4)},{width:1,height:1,data:new Float32Array(4)},
      {width:1,height:1,data:new Uint8Array(new SharedArrayBuffer(4)).fill(255)}])
      assert.throws(()=>autoContour(bad,{mode}));
    const flat={width:64,height:64,data:new Uint8Array(64*64*4).fill(255)};
    assert.deepEqual(autoContour(flat,{mode}).sites,[]);
  }
  console.log('PASS autoContour, '+cases+' source parity cases, repeat pixels, anchors, bounds and validation');
  if(process.argv.includes('--browser')) await browserParity();
})().catch(err=>{console.error(err);process.exitCode=1;});
