// Compare the previous renderer and the new one on the same pair of fixtures.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const folder=path.resolve(process.argv[2]||'.lab/ends-compare');
const sha=x=>createHash('sha256').update(x).digest('hex');
const src=['fixture.js','../../src/auto.js','../../src/spread.js','../../src/ends.js'];
const {patterns}=require('./capture.json'),rows=[];
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:800,height:800},deviceScaleFactor:1});
  await page.setContent('<style>body{margin:0}canvas{display:block}</style><canvas width=640 height=640></canvas>');
  for(const name of src)await page.addScriptTag({path:path.resolve(__dirname,name)});
  for(const [object,pair] of Object.entries(patterns))for(const [contrast,cap] of [[5,3],[10,5],[24,12]]){
    await page.evaluate(({object,pair,contrast,cap})=>{
      const frame=pattern=>IGEndsFixture.draw(object,pattern,contrast).getContext('2d').getImageData(0,0,640,640);
      window.variants=pair.map(pattern=>{
        const original=frame(pattern);
        return {original,shape:IGAuto.apply(original,{cap}),spread:IGSpread.apply(original,{cap}),ends:IGEnds.apply(original,{cap})};
      });
    },{object,pair,contrast,cap});
    for(const mode of ['original','shape','spread','ends'])for(let i=0;i<2;i++){
      const id=[object,contrast,mode,'AB'[i]].join('-');
      const report=await page.evaluate(({mode,i})=>{
        const f=variants[i][mode];
        document.querySelector('canvas').getContext('2d').putImageData(new ImageData(f.data,640,640),0,0);
        return f.report??null;
      },{mode,i});
      const output=id+'.png';
      const png=await page.locator('canvas').screenshot({path:path.join(folder,output)});
      if(contrast===24&&(mode==='ends'||mode==='original')){
        const key=mode==='ends'?'shared':'AB'[i];
        assert(png.equals(fs.readFileSync(path.join(__dirname,'captures',object+'-'+key+'.png'))));
      }
      rows.push({id,object,contrast,cap,mode,pattern:pair[i],output,sha256:sha(png),report});
    }
  }
  fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify(rows,null,2)+'\n');
  console.log('Captured',rows.length,'native Chrome screenshots at DPR 1',browser.version());
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
