// node tests/sdk-ends.cjs [--browser] from the repository root.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8').replaceAll('\r\n','\n');
const code=read('src/ends.js'), sdk=read('sdk/index.js');
const classic=vm.runInNewContext(code+'\nIGEnds;');
const prefix=sdk.split('// BEGIN reflectEnds SDK extension');
assert.equal(prefix.length,2);
assert.equal(createHash('sha256').update(prefix[0]).digest('hex'),
  'fb7296076676e60ffc8f6028a516d4f3d5f8a6351ddc692d23a44af60205884d');
assert(prefix[1].includes(code),'The classic renderer should be embedded verbatim');

function verify(fn,frame,options){
  const before=Buffer.from(frame.data);
  const a=fn(frame,options), b=classic.apply(frame,options);
  assert.equal(a.width,frame.width);
  assert.equal(a.height,frame.height);
  assert(a.data instanceof Uint8ClampedArray);
  assert.notEqual(a.data.buffer,frame.data.buffer);
  assert.deepEqual(Buffer.from(frame.data),before);
  assert.deepEqual(a.data,new Uint8ClampedArray(b.data));
  assert.deepEqual(a.report,{...b.report});
  assert.deepEqual(a.sites,JSON.parse(JSON.stringify(b.sites)));
  assert.equal(a.sites.reduce((n,site)=>n+site.changed,0),a.report.changed);
  return a;
}

// Independent one-shaft fixture. Offset views exercise Node Buffer and typed arrays.
function stroke(axis,side,delta,light,Type){
  const vertical=axis==='vertical';
  const w=vertical?64:48,h=vertical?48:64,size=4*w*h;
  const data=(Type===Buffer?Buffer.alloc(size+11):new Type(size+11)).subarray(7,size+7);
  const base=light?40:210;
  for(let y=0;y<48;y++)for(let x=0;x<64;x++){
    const shaft=x>=30&&x<34&&y>=12&&y<36;
    const foot=y>=32&&y<36&&(side===0?x>=16&&x<30:x>=34&&x<48);
    const value=shaft?(light?230:20):base+(light?1:-1)*(foot?delta:0);
    data.set([value,value,value,255],4*(vertical?x+w*y:y+w*x));
  }
  return {width:w,height:h,data};
}

function pixels(fn){
  let count=0;
  for(const axis of ['vertical','horizontal'])for(const light of [true,false]){
    for(const delta of [0,1,3,10,23,24,25,48,49,100]){
      const source=[0,1].map(side=>stroke(axis,side,delta,light,side?Uint8Array:Buffer));
      for(const cap of [0,1,5,11,12,24]){
        const enabled=delta>0&&delta<=cap*2;
        const expected={eligible:delta?56:0,skipped:delta&&!enabled?56:0,
          changed:enabled?(delta===1?56:112):0,maxDelta:enabled?Math.ceil(delta/2):0};
        const actual=source.map(frame=>verify(fn,frame,{cap}));
        for(const [index,result] of actual.entries()){
          assert.deepEqual(result.report,expected);
          assert.equal(result.sites.length,1);
          assert.equal(result.sites[0].axis,axis);
          if(!enabled)assert.deepEqual(result.data,new Uint8ClampedArray(source[index].data));
          // Recompute each change on this fixture independently of the classic script.
          for(let y=0;y<48;y++)for(let x=0;x<64;x++){
            const offset=4*(axis==='vertical'?x+64*y:y+48*x);
            const paired=enabled&&y>=32&&y<36&&((x>=16&&x<30)||(x>=34&&x<48));
            const value=paired?Math.ceil((light?40:210)+(light?1:-1)*delta/2):source[index].data[offset];
            for(let c=0;c<3;c++)assert.equal(result.data[offset+c],value);
            assert.equal(result.data[offset+3],255);
          }
          count++;
        }
        if(enabled)assert.deepEqual(actual[0].data,actual[1].data);
      }
    }
  }
  const sample=stroke('vertical',0,24,true,Uint8ClampedArray);
  assert.deepEqual(fn(sample),fn(sample,{cap:12}));
  // A single excessive blue channel leaves all channels at both positions intact.
  const k=4*(33*64+25),mirror=4*(33*64+38);
  sample.data[k+2]++;
  const result=verify(fn,sample,{cap:12});
  assert.deepEqual(result.report,{eligible:56,skipped:1,changed:110,maxDelta:12});
  for(const start of [k,mirror])assert.deepEqual(
    result.data.subarray(start,start+4),sample.data.subarray(start,start+4));
  const flat={width:1,height:1,data:Uint8Array.of(10,20,30,255)};
  assert.deepEqual(fn(flat).sites,[]);
  for(const cap of [-1,25,null,0.5,NaN,Infinity,'12',true])
    assert.throws(()=>fn(sample,{cap}),RangeError);
  for(const f of [null,{},[],{...flat,width:0},{...flat,height:1.5},
    {width:4097,height:1,data:Buffer.alloc(4097*4,255)},
    {width:1,height:4097,data:Buffer.alloc(4097*4,255)},
    {...flat,width:4096,height:1025},{...flat,data:Buffer.alloc(4)},
    {...flat,data:Buffer.alloc(3,255)},{...flat,data:new Int8Array(4)},
    {...flat,data:new Uint8Array(new SharedArrayBuffer(4)).fill(255)}])assert.throws(()=>fn(f));
  console.log('PASS reflectEnds',count,'single-shaft cases, mixed RGB rejection, limits, types and prior SDK prefix');
}

async function browserParity(fn){
  const browser=await require('playwright').chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage(), requests=[];
    page.on('request',req=>{if(/^https?:/.test(req.url())) requests.push(req.url());});
    await page.addScriptTag({content:code});
    await page.addScriptTag({content:read('research/ends/fixture.js')});
    await page.evaluate(async script=>{
      const original=window.IGEnds;
      const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
      const mod=await import(url);
      URL.revokeObjectURL(url);
      if(original!==window.IGEnds)throw Error('SDK replaced a browser global');
      window.invokeSDK=mod.reflectEnds;
    },sdk);
    for(const product of ['rack','console']){
      // Pass one complete canvas per product to Node for a cross-runtime check.
      const archive=name=>'data:image/png;base64,'+fs.readFileSync(path.resolve(__dirname,
        '../research/ends/captures/'+product+'-'+name+'.png')).toString('base64');
      const item=await page.evaluate(async({product,archives})=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=640;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        async function archived(uri){
          const im=new Image();
          im.src=uri;await im.decode();
          context.drawImage(im,0,0);
          return context.getImageData(0,0,640,640);
        }
        // Compare archived images with each other. Browser geometry and
        // scene antialiasing can differ across versions on a fresh render.
        const shared=await archived(archives.shared);
        for(const uri of [archives.A,archives.B]){
          const {data}=window.invokeSDK(await archived(uri));
          if(!data.every((v,i)=>v===shared.data[i]))throw Error('Study 09 archive mismatch');
        }
        const pattern=product==='rack'?'LLRRRLLR':'UDDUUDUD';
        const expectedSites=IGEndsFixture.layout(product);
        const encode=data=>{
          let s='';
          for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));
          return btoa(s);
        };
        let record;
        for(const [contrast,cap] of [[0,12],[24,11],[24,12],[25,12],[48,24],[100,24]]){
          const c=IGEndsFixture.draw(product,pattern,contrast);
          const input=c.getContext('2d').getImageData(0,0,640,640);
          const result=window.invokeSDK(input,{cap}),reference=window.IGEnds.apply(input,{cap});
          const {data,width,height,report,sites}=result;
          new ImageData(data,width,height);
          if(!data.every((v,i)=>v===reference.data[i])||
             JSON.stringify([report,sites])!==JSON.stringify([reference.report,reference.sites]))
            throw Error('Classic/ESM mismatch');
          if(sites.length!==8||expectedSites.some(s=>!sites.some(t=>s.x===t.x&&s.y===t.y&&s.w===t.w&&s.h===t.h)))
            throw Error('Shaft selection mismatch');
          if(report.changed!==(contrast>0&&contrast<=cap*2?896:0))throw Error('Changed pixel count');
          if(contrast===24&&cap===12){
            record={input:encode(input.data),output:encode(data),report,sites};
          }
        }
        return record;
      },{product,archives:{A:archive('A'),B:archive('B'),shared:archive('shared')}});
      const frame={width:640,height:640,data:Buffer.from(item.input,'base64')};
      const actual=verify(fn,frame);
      assert.deepEqual(Buffer.from(actual.data),Buffer.from(item.output,'base64'));
      assert.deepEqual(actual.sites,item.sites);
      assert.deepEqual(actual.report,item.report);
    }
    assert.deepEqual(requests,[]);
    console.log('PASS reflectEnds in Chrome, 12 fixture comparisons, four archived previews and two Node/Chrome replays, no HTTP');
  }finally{await browser.close();}
}

(async()=>{
  const keys=Reflect.ownKeys(globalThis);
  const {reflectEnds}=await import('../sdk/index.js');
  assert.deepEqual(Reflect.ownKeys(globalThis),keys);
  pixels(reflectEnds);
  if(process.argv.includes('--browser'))await browserParity(reflectEnds);
})().catch(err=>{console.error(err);process.exitCode=1;});
