// Independent spread oracle. With <=1024 candidates a full pass is a
// reference for every possible subset because the disks never overlap.
'use strict';
const assert=require('node:assert/strict');
require('../src/auto.js');require('../src/spread.js');
let state=701;
function raster(width,height,style){
 const data=Buffer.alloc(width*height*4);
 for(let i=0;i<width*height;i++){
   const x=i%width,y=Math.floor(i/width);
   for(let j=0;j<3;j++){
     state=(Math.imul(state,1664525)+1013904223)>>>0;
     data[4*i+j]=style==='noise'?state>>>24:style==='flat'?220:
       (x%13<5)===(y%17<8)?(j===0?255:220):(j===0?0:30);
   }
   data[4*i+3]=255;
 }
 return {width,height,data};
}
function verify(width,height,style){
 const src=raster(width,height,style),before=Buffer.from(src.data);
 const all=IGAuto.apply(src,{count:1024});
 assert(all.report.eligible<=1024);
 const rank=all.sites.map((s,i)=>{
   const same=v=>Math.floor(s.x/84)===Math.floor(v.x/84)&&Math.floor(s.y/84)===Math.floor(v.y/84);
   const nth=all.sites.slice(0,i+1).filter(same).length;
   return {s,weight:s.score/nth};
 }).sort((a,b)=>b.weight-a.weight||a.s.y-b.s.y||a.s.x-b.s.x);
 for(const count of [1,26,121,1024]){
   const choice=rank.slice(0,count).map(r=>r.s);
   const result=IGSpread.apply(src,{count});
   assert.deepEqual(result.sites,choice);
   const oracle=new Uint8ClampedArray(src.data);
   for(const {x,y} of choice){
     for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
       if(u*u+v*v>16)continue;
       const k=4*((y+v)*width+x+u);
       oracle.set(all.data.subarray(k,k+4),k);
     }
   }
   assert.deepEqual(result.data,oracle);
   const again=IGSpread.apply(result,{count});
   assert.deepEqual(again.sites,choice);
   assert.deepEqual(again.data,result.data);
   assert.equal(again.report.changed,0);
   let changed=0,peak=0;
   for(let k=0;k<oracle.length;k+=4){
     const x=(k/4)%width,y=Math.floor(k/4/width);
     const shift=oracle[k]-src.data[k];
     if(!((x|y)&1))assert.equal(shift,0);
     if(shift)changed++;
     peak=Math.max(peak,Math.abs(shift));
     assert.equal(oracle[k+1]-src.data[k+1],shift);
     assert.equal(oracle[k+2]-src.data[k+2],shift);
     assert.equal(oracle[k+3],255);
   }
   assert.equal(changed,result.report.changed);
   assert.equal(peak,result.report.maxDelta);
   assert(peak<=5);
 }
 assert.deepEqual(src.data,before);
}
const sizes=[[1,1],[16,18],[17,17],[83,84],[85,86],[87,87],[88,90],[100,101],[169,173],[371,394],[384,451],[4096,29],[17,4095]];
for(const style of ['noise','pattern','flat'])for(const [w,h] of sizes)verify(w,h,style);
console.log('PASS 156 subset comparisons against full-render disks, including tile edges, ties and flat fields');
