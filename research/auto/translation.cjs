// Follow-up. Stress alignment with all offsets in one 14x14 cell.
// Translate the clean raster BEFORE selection. This is a selection test.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const targets=require('../contour/targets.json');
const {createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync(path.resolve(__dirname,f));
const terms=['shape','random','spread'];
const sides=Array.from({length:14},(_,i)=>i-7);
async function audit({url,terms,sides,criteria}){
 const im=new Image();im.src=url;await im.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
 const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);
 const src=c.getImageData(0,0,640,640),tmp=c.createImageData(640,640);
 const a=new Uint32Array(src.data.buffer),b=new Uint32Array(tmp.data.buffer);
 const clamp=i=>Math.max(0,Math.min(i,639));
 const rows=[];
 for(const dy of sides)for(const dx of sides){
   for(let y=0;y<640;y++){
     const off=640*clamp(y-dy);
     for(let x=0;x<640;x++)b[y*640+x]=a[off+clamp(x-dx)];
   }
   for(const mode of terms){
     const result=mode==='spread'?IGSpread.apply(tmp):IGAuto.apply(tmp,{mode});
     if(result.sites.length!==256)throw Error('Insufficient sites');
     const centers=criteria.map(()=>0),pixels=criteria.map(()=>0);
     let inside=0;
     for(const site of result.sites){
       let any=false;
       criteria.forEach(({box:[x,y,w,h]},i)=>{
         if(x+dx<=site.x&&site.x<x+w+dx&&y+dy<=site.y&&site.y<y+h+dy){
           centers[i]++;any=true;
         }
       });
       if(any)inside++;
     }
     criteria.forEach(({box:[x,y,w,h]},i)=>{
       for(let v=y+dy;v<y+dy+h;v++)for(let u=x+dx;u<x+dx+w;u++){
         const k=4*(u+640*v);
         if(tmp.data[k]!==result.data[k])pixels[i]++;
       }
     });
     rows.push({dx,dy,mode,centers,pixels,inside});
   }
 }
 return rows;
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const rows=[];
 try{
   const p=await browser.newPage();
   for(const name of ['auto','spread'])await p.addScriptTag({path:path.resolve(__dirname,'../../src/'+name+'.js')});
   for(const [object,criteria] of Object.entries(targets)){
     const url='data:image/png;base64,'+read('captures/'+object+'-clean.png').toString('base64');
     const results=await p.evaluate(audit,{url,terms,sides,criteria});
     assert.equal(results.length,196*3);
     rows.push(...results.map(row=>({object,...row})));
   }
   const summary=terms.map(mode=>{
     const list=rows.filter(r=>r.mode===mode),group=new Map();
     for(const r of list){
       const key=r.dx+','+r.dy;
       if(!group.has(key))group.set(key,{inside:0,boxes:0,centers:0});
       const item=group.get(key);
       item.inside+=r.inside;
       item.boxes+=r.pixels.filter(Boolean).length;
       item.centers+=r.centers.filter(Boolean).length;
     }
     const all=Array.from(group.values());
     const byKey=key=>{
       const a=all.map(r=>r[key]);
       return {min:Math.min(...a),mean:a.reduce((x,y)=>x+y,0)/a.length,max:Math.max(...a),
         original:group.get('0,0')[key]};
     };
     const missed={};
     for(const [object,boxes] of Object.entries(targets))boxes.forEach((t,i)=>{
       const n=list.filter(r=>r.object===object&&r.pixels[i]===0).length;
       if(n)missed[object+'.'+t.id]=n;
     });
     return {mode,inside:byKey('inside'),centers:byKey('centers'),boxes:byKey('boxes'),
       fullPixelCoverage:all.filter(r=>r.boxes===16).length,missed};
   });
   const report={script:sha(read('translation.cjs')),chrome:browser.version(),summary,rows};
   const data=JSON.stringify(report)+'\n';
   if(process.argv.includes('--check'))assert.equal(sha(data),sha(read('translation.json')));
   else fs.writeFileSync(path.resolve(__dirname,'translation.json'),data,{flag:'wx'});
   console.log(summary);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
