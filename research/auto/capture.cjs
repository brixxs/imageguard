// Fresh, element-only Chrome screenshots. No DOM overlay or product metadata.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),script=path.join(root,'src/auto.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const folder=path.resolve(process.argv[2]||'.lab/auto');
const specs={clean:0,shape:5,random:5,soft:3,strong:9};
const sizes=[640,320,960],rows=[],candidates={};
const json=(name,data)=>fs.writeFileSync(path.join(folder,name),JSON.stringify(data)+'\n');
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
for(const side of sizes)fs.mkdirSync(path.join(folder,String(side)));
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block}</style><canvas width=640 height=640></canvas>');
  await p.addScriptTag({path:script});
  for(const object of ['case','espresso','trainer','radio']){
   const png=fs.readFileSync(path.join(root,'research/contour/captures/'+object+'-clean.png'));
   candidates[object]=await p.evaluate(async url=>{
     const image=new Image();image.src=url;await image.decode();
     const c=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
     c.drawImage(image,0,0);
     window.source=c.getImageData(0,0,640,640);
     return IGAuto.candidates(source);
   },'data:image/png;base64,'+png.toString('base64'));
   for(const [mode,cap] of Object.entries(specs)){
    const result=await p.evaluate(({mode,cap})=>{
     const c=document.querySelector('canvas').getContext('2d');
     const settings={mode:mode==='random'?'random':'shape',cap,count:256};
     if(mode==='clean'){
       c.putImageData(source,0,0);
       return {sites:[],report:{changed:0,selected:0,maxDelta:0,eligible:0}};
     }
     const frame=IGAuto.apply(source,settings),again=IGAuto.apply(frame,settings);
     if(again.report.changed||JSON.stringify(frame.sites)!==JSON.stringify(again.sites))throw Error('Unstable replay');
     c.putImageData(new ImageData(frame.data,640,640),0,0);
     return {report:frame.report,sites:frame.sites};
    },{mode,cap});
    assert(result.report.maxDelta<=cap);
    if(cap&&mode!=='random')assert.deepEqual(result.sites,candidates[object].slice(0,256));
    const screens={};
    for(const side of sizes){
      await p.evaluate(n=>document.querySelector('canvas').style.width=n+'px',side);
      const file=path.join(folder,String(side),object+'-'+mode+'.png');
      const b=await p.locator('canvas').screenshot({path:file});
      assert.equal(b.readUInt32BE(16),side);assert.equal(b.readUInt32BE(20),side);
      screens[side]=sha(b);
    }
    if(!cap)assert.equal(screens[640],sha(png),'clean screenshot encoding differs from the original capture');
    rows.push({object,mode,cap,...result,screens});
    console.log(object,mode,result.sites.length,result.report.changed,result.report.maxDelta,result.report.eligible);
   }
  }
  json('candidates.json',candidates);
  json('capture.json',{chrome:browser.version(),deviceScaleFactor:1,script:sha(fs.readFileSync(script)),
    candidatesSHA:sha(fs.readFileSync(path.join(folder,'candidates.json'))),rows});
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
