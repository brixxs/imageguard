// Follow-up to the frozen comparison. Run with a fresh output directory.
// Measure spatial ranking and construct two sources per public display.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const folder=path.resolve(process.argv[2]||'.lab/spread');
const sizes=[640,320,960],rows=[];
const capture=require('./capture.json'),targets=require('../contour/targets.json');
const read=f=>fs.readFileSync(path.resolve(__dirname,f));
const scripts=['../../src/auto.js','../../src/spread.js'];
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
for(const side of sizes)fs.mkdirSync(path.join(folder,String(side)));

// This runs in the same Chrome session as the screens. Geometry and pixel
// values are computed without any target labels. The boxes only count hits.
async function construct({url,mode,boxes}){
 const im=new Image(); im.src=url; await im.decode();
 const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
 ctx.drawImage(im,0,0);
 const src=ctx.getImageData(0,0,640,640);
 const render=frame=>mode==='spread'?IGSpread.apply(frame):IGAuto.apply(frame,{mode});
 const ref=render(src),d=ref.data;
 const variants=[-1,1].map(()=>new ImageData(new Uint8ClampedArray(src.data),640,640));
 const y8=i=>(54*d[i]+183*d[i+1]+19*d[i+2]+128)>>8;
 let horizontal=0,vertical=0,inside=0;
 const hits=boxes.map(()=>0);
 for(const site of ref.sites){
   for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
     const x=site.x+u,y=site.y+v;
     if(u*u+v*v>16||!((x^y)&1))continue;
     // Exactly one odd coordinate. The neighbouring pixels on that
     // axis are unedited anchors. The middle sample straddles the
     // half-contrast level in the two different possible originals.
     const i=4*(y*640+x),step=x&1?4:4*640;
     const a=y8(i-step),b=y8(i+step),mid=(a+b)/2;
     if(Math.abs(a-b)<20||y8(i)!==Math.round(mid))continue;
     if(Math.min(d[i],d[i+1],d[i+2])<1||Math.max(d[i],d[i+1],d[i+2])>254)continue;
     if(!(y8(i)-1<mid&&mid<y8(i)+1))throw Error('Missing crossing');
     for(let k=i;k<i+3;k++){
       variants[0].data[k]=d[k]-1;
       variants[1].data[k]=d[k]+1;
     }
     if(x&1)horizontal++;else vertical++;
     let any=false;
     boxes.forEach(({box:[l,t,w,h]},j)=>{
       if(x>=l&&x<l+w&&y>=t&&y<t+h){any=true;hits[j]++;}
     });
     if(any)inside++;
   }
 }
 const verify=other=>{
   if(JSON.stringify(other.sites)!==JSON.stringify(ref.sites)||other.data.some((v,i)=>v!==d[i]))
     throw Error('Different public raster or different sites');
 };
 const rerun=render(ref);
 if(rerun.report.changed!==0)throw Error('Repeated render changed pixels');
 verify(rerun);
 const [left,right]=variants.map(render);
 verify(left);verify(right);
 if(!horizontal&&!vertical)throw Error('No alternative');
 window.frames08={low:variants[0],high:variants[1],
   left:new ImageData(left.data,640,640),right:new ImageData(right.data,640,640)};
 return {sites:ref.sites,report:ref.report,ambiguity:{horizontal,vertical,inside,hits}};
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block}</style><canvas width=640 height=640></canvas>');
  for(const name of scripts)await p.addScriptTag({path:path.resolve(__dirname,name)});
  for(const object of ['case','espresso','trainer','radio']){
   const png=read('captures/'+object+'-clean.png');
   for(const mode of ['shape','random','spread']){
    const result=await p.evaluate(construct,{url:'data:image/png;base64,'+png.toString('base64'),mode,boxes:targets[object]});
    const old=capture.rows.find(r=>r.mode===mode&&r.object===object);
    if(old){assert.deepEqual(old.sites,result.sites);assert.deepEqual(old.report,result.report);}
    assert.equal(result.sites.length,256);
    assert(result.report.maxDelta<=5);
    const screens={};
    for(const side of sizes){
      const hashes={};
      for(const name of ['low','high','left','right']){
        await p.evaluate(({side,name})=>{
          const c=document.querySelector('canvas');
          c.style.width=side+'px'; c.getContext('2d').putImageData(frames08[name],0,0);
        },{side,name});
        const suffix=name==='left'?'':'-'+name;
        const file=path.join(folder,String(side),object+'-'+mode+suffix+'.png');
        const b=await p.locator('canvas').screenshot({path:file});
        assert.equal(b.readUInt32BE(16),side);assert.equal(b.readUInt32BE(20),side);
        hashes[name]=sha(b);
      }
      assert.equal(hashes.left,hashes.right);
      if(side===640)assert.notEqual(hashes.low,hashes.high);
      if(old)assert.equal(hashes.left,old.screens[side]);
      screens[side]=hashes;
    }
    rows.push({object,mode,...result,screens});
    console.log(object,mode,result.report.changed,result.ambiguity);
   }
  }
  const doc={chrome:browser.version(),deviceScaleFactor:1,scripts:scripts.map(name=>sha(read(name))),
    method:sha(read('spread.cjs')),rows};
  fs.writeFileSync(path.join(folder,'spread.json'),JSON.stringify(doc)+'\n');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
