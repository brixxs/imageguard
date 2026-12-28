// Re-run the Study 09 conversions in Chrome. No server, network or Python.
// node research/halo/ends/check.cjs --check   (or give a fresh output filename)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const local = f => path.resolve(__dirname,f);
const read = f => fs.readFileSync(local(f));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const archived = require('../../ends/robustness.json');
const layout = require('../../ends/layout.json');
const hashes = Object.fromEntries(read('../../ends/frozen.sha256').toString().trim().split('\n').map(s=>s.split('  ').reverse()));
const widths = [320,640,960];
const modes = ['input','tight','fixed','history'];
function source(file) {
  const b = read('../../ends/'+file);
  assert.equal(sha(b),hashes[file],file);
  return 'data:image/png;base64,'+b.toString('base64');
}

function rectangles(object) {
  return layout[object].map(({x,y,w,h,reach,thickness}) => object==='rack'
    ? {x:x-reach, y:y+h-thickness, width:2*reach+w, height:thickness}
    : {x:x+w-thickness, y:y-reach, width:thickness, height:2*reach+h});
}

// Installed in a blank page. Keep all image inputs and rendering local.
function helpers() {
  function canvas(n) {
    const c=document.createElement('canvas');
    c.width=c.height=n;
    return c;
  }
  const context=c=>c.getContext('2d',{willReadFrequently:true});
  const read=c=>context(c).getImageData(0,0,c.width,c.height);
  function raster(frame) {
    const c=canvas(640);
    context(c).putImageData(new ImageData(frame.data,640,640),0,0);
    return c;
  }
  async function decode(url,n) {
    const img=new Image();
    img.src=url;
    await img.decode();
    if(img.naturalWidth!==n||img.naturalHeight!==n)throw Error('Incorrect image size');
    const c=canvas(n);
    context(c).drawImage(img,0,0);
    return c;
  }
  function resize(c,n) {
    if(c.width===n)return c;
    const dest=canvas(n),ctx=context(dest);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='low';
    ctx.drawImage(c,0,0,n,n);
    return dest;
  }
  async function transform(raw,side,quality) {
    let c=resize(raster(raw),side);
    if(quality!==null) {
      const jpeg=c.toDataURL('image/jpeg',quality);
      if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('JPEG unavailable');
      c=await decode(jpeg,side);
    }
    return read(resize(c,640));
  }
  function difference(a,b,mask) {
    let pixels=0,maxDelta=0,totalAbsoluteDelta=0,outside=0;
    for(let i=0;i<640*640*4;i+=4) {
      if(a.data[i+3]!==255||b.data[i+3]!==255)throw Error('Expected opaque images');
      let peak=0;
      for(let j=i;j<i+3;j++) {
        const d=Math.abs(a.data[j]-b.data[j]);
        totalAbsoluteDelta+=d;
        peak=Math.max(peak,d);
      }
      if(!peak)continue;
      pixels++;
      maxDelta=Math.max(maxDelta,peak);
      if(mask&&!mask[i/4])outside++;
    }
    return {pixels,maxDelta,totalAbsoluteDelta,outside};
  }
  // The smallest single margin that covers all observed differences. The
  // editor never receives this answer, or the opposite design.
  function oracleMargin(a,b,boxes) {
    let margin=0;
    for(let i=0;i<640*640*4;i+=4) {
      if(a.data[i]===b.data[i]&&a.data[i+1]===b.data[i+1]&&a.data[i+2]===b.data[i+2])continue;
      const u=i/4%640,v=Math.floor(i/2560);
      const nearest=Math.min(...boxes.map(({x,y,width,height})=>
        Math.max(0,x-u,u-x-width+1,y-v,v-y-height+1)));
      margin=Math.max(margin,nearest);
    }
    return margin;
  }
  function union(boxes) {
    const mask=new Uint8Array(640*640);
    for(const {x,y,width,height} of boxes) {
      if(![x,y,width,height].every(Number.isInteger)||width<1||height<1||
          x<0||y<0||x+width>640||y+height>640)throw Error('Invalid box');
      for(let v=y;v<y+height;v++)mask.fill(1,v*640+x,v*640+x+width);
    }
    return mask;
  }
  function comparison(frames,boxes,steps) {
    const outputs=frames.map(f=>IGHalo.apply(
      {data:f.data.slice(),width:640,height:640},
      structuredClone({sourceWidth:640,sourceHeight:640,boxes,steps})));
    const [a,b]=outputs;
    if(JSON.stringify(a.boxes)!==JSON.stringify(b.boxes))throw Error('Pattern-dependent boxes');
    const mask=union(a.boxes);
    const excluded=mask.reduce((n,x)=>n+x,0);
    const edits=outputs.map((f,i)=>{
      const {pixels,maxDelta,totalAbsoluteDelta,outside}=difference(frames[i],f,mask);
      if(outside||excluded!==f.report.excluded||pixels!==f.report.changed)
        throw Error('Unexpected edits or counters');
      return {pixels,maxDelta,totalAbsoluteDelta};
    });
    const outside=difference(...frames,mask).outside;
    const residual=difference(a,b,mask);
    if(outside!==residual.outside)throw Error('Changed evidence outside union');
    return {outputs,metrics:{excluded,outside,differentPixels:residual.pixels,edits}};
  }
  window.setup=async urls=>{
    window.masters=await Promise.all(urls.map(async u=>read(await decode(u,640))));
  };
  window.measure=async ({boxes,side,quality})=>{
    const frames=await Promise.all(masters.map(f=>transform(f,side,quality)));
    const steps=[];
    if(side!==640)steps.push({type:'resize',width:side,height:side});
    if(quality!==null)steps.push({type:'jpeg',grid:'aligned'});
    if(side!==640)steps.push({type:'resize',width:640,height:640});
    const fixed=boxes.map(({x,y,width,height})=>({x:x-16,y:y-16,width:width+32,height:height+32}));
    const tests={
      input:{outputs:frames,metrics:{differentPixels:difference(...frames).pixels}},
      tight:comparison(frames,boxes,[]),
      fixed:comparison(frames,fixed,[]),
      history:comparison(frames,boxes,steps)
    };
    const metrics={};
    window.files={};
    for(const [name,{outputs,metrics:value}] of Object.entries(tests)) {
      metrics[name]=value;
      files[name]=outputs.map(f=>raster(f).toDataURL('image/png'));
    }
    return {files,metrics,oracle:oracleMargin(...frames,boxes)};
  };
  window.display=async ({mode,index,side})=>{
    const img=document.getElementById('photo');
    img.src=files[mode][index];
    img.width=img.height=side;
    await img.decode();
    const rect=img.getBoundingClientRect();
    if(rect.x||rect.y||rect.width!==side||rect.height!==side)throw Error('Unexpected layout');
  };
}

async function pair(page,mode,side) {
  const pngs=[];
  for(const index of [0,1]) {
    await page.evaluate(o=>display(o),{mode,index,side});
    const png=await page.screenshot({clip:{x:0,y:0,width:side,height:side}});
    assert.equal(png.readUInt32BE(16),side);
    assert.equal(png.readUInt32BE(20),side);
    pngs.push(png);
  }
  return {equal:pngs[0].equals(pngs[1]),sha256:pngs.map(sha)};
}

async function run() {
  const plan=sha(read('PLAN.md'));
  assert.equal(plan,'e0d02cc74a55b95803f80c03ebe0993762f434c3e242fe5e4b4d4c55b296e5e6');
  assert.equal(sha(read('../../ends/layout.json')),hashes['layout.json']);
  const rows=[],errors=[];
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:960,height:960},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
    await page.setContent('<title>ImageGuard comparison</title><style>body{margin:0}img{display:block}</style><img id="photo">');
    await page.addScriptTag({path:local('../../../src/halo.js')});
    await page.evaluate(helpers);
    for(const object of ['rack','console']) {
      const urls=['A','B'].map(k=>source('captures/'+object+'-'+k+'.png'));
      await page.evaluate(urls=>setup(urls),urls);
      const boxes=rectangles(object);
      for(const side of [640,512,320])for(const quality of [null,.98,.90,.75]) {
        const old=archived.rows.find(r=>r.object===object&&r.side===side&&r.quality===quality);
        const {files,metrics,oracle}=await page.evaluate(opts=>measure(opts),{boxes,side,quality});
        assert.equal(metrics.input.differentPixels,old.transformedInputs.pixels);
        assert.equal(metrics.tight.excluded,1024);
        assert.equal(metrics.fixed.excluded,18432);
        for(const mode of modes) {
          const stat=metrics[mode];
          const pngs=files[mode].map(s=>Buffer.from(s.split(',')[1],'base64'));
          stat.png={equal:pngs[0].equals(pngs[1]),sha256:pngs.map(sha)};
          if(mode==='input')assert.deepEqual(stat.png.sha256,[old.files.rawA.sha256,old.files.rawB.sha256]);
          assert.equal(stat.png.equal,stat.differentPixels===0);
          stat.screens={};
          for(const width of widths)stat.screens[width]=await pair(page,mode,width);
          assert.equal(stat.screens[640].equal,stat.png.equal);
          if(stat.png.equal)assert(widths.every(n=>stat.screens[n].equal));
        }
        rows.push({object,side,quality,oracle,...metrics});
        console.log(object,side,quality,'margin',oracle,'different',modes.map(k=>metrics[k].differentPixels),
          'history area',metrics.history.excluded);
      }
    }
    assert.deepEqual(errors,[]);
    return {protocol:'halo-ends-1',chrome:browser.version(),deviceScaleFactor:1,
      sha256:{plan,script:sha(read('check.cjs')),engine:sha(read('../../../src/halo.js')),
        archive:sha(read('../../ends/robustness.json'))},rows};
  } finally {await browser.close();}
}

(async()=>{
  const output=process.argv[2];
  if(!output)throw Error('Pass --check or a new output file path');
  const results=await run();
  if(output==='--check')assert.equal(sha(JSON.stringify(results)),sha(JSON.stringify(JSON.parse(read('results.json')))));
  else fs.writeFileSync(output,JSON.stringify(results,null,2)+'\n',{flag:'wx'});
})().catch(err=>{console.error(err);process.exitCode=1;});
