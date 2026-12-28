// Runs in a fresh directory. Chrome is the only rasterizer.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex');
const folder=path.resolve(process.argv[2]||'.lab/ends');
const sizes=[640,320,960],rows=[],layout={};
const file=f=>path.resolve(__dirname,f);
const scripts=['fixture.js','../../src/ends.js'];
const patterns={rack:['LRRLLRLR','RLLRRLRL'],console:['DUUDDUDU','UDDUUDUD']};
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
for(const s of sizes)fs.mkdirSync(path.join(folder,String(s)));
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block}</style><canvas width=640 height=640></canvas>');
  for(const name of scripts)await p.addScriptTag({path:file(name)});
  for(const [object,pair] of Object.entries(patterns)){
   layout[object]=await p.evaluate(name=>IGEndsFixture.layout(name),object);
   const report=await p.evaluate(({object,pair})=>{
    const make=(key,d)=>IGEndsFixture.draw(object,pair[key],d).getContext('2d').getImageData(0,0,640,640);
    const A=make(0,24),B=make(1,24),neutral=make(0,0),bright=make(0,96);
    const shared=IGEnds.apply(A),reverse=IGEnds.apply(B);
    if(shared.data.some((v,i)=>v!==reverse.data[i]))throw Error('Different public pixels');
    if(IGEnds.apply(shared).report.changed)throw Error('Second pass failed');
    window.views={A,B,bright,neutral,shared:new ImageData(shared.data,640,640),reverse:new ImageData(reverse.data,640,640)};
    return {sites:shared.sites,forward:shared.report,reverse:reverse.report};
   },{object,pair});
   const screens={};
   for(const name of ['neutral','A','B','shared','reverse','bright']){
    screens[name]={};
    for(const side of sizes){
      await p.evaluate(({name,side})=>{
        const c=document.querySelector('canvas');c.style.width=side+'px';c.getContext('2d').putImageData(views[name],0,0);
      },{name,side});
      const b=await p.locator('canvas').screenshot({path:path.join(folder,String(side),object+'-'+name+'.png')});
      assert.equal(b.readUInt32BE(16),side);assert.equal(b.readUInt32BE(20),side);
      screens[name][side]=sha(b);
    }
   }
   assert.deepEqual(screens.shared,screens.reverse);
   for(const side of sizes)assert.notEqual(screens.A[side],screens.B[side]);
   rows.push({object,...report,screens});console.log(object,report);
  }
  const save=(name,data)=>fs.writeFileSync(path.join(folder,name+'.json'),JSON.stringify(data,null,2)+'\n');
  save('layout',layout);
  save('capture',{chrome:browser.version(),deviceScaleFactor:1,patterns,rows,scripts:scripts.map(f=>sha(fs.readFileSync(file(f))))});
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
