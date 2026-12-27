// Reproduce with node research/contour/ambiguity.cjs .lab/contour-proof
// Only Playwright, Chrome and the local Study 06 files are required.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),renderer=path.join(root,'src/contour.js');
const targets=require('./targets.json'),previous=require('./capture.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
const uri=b=>'data:image/png;base64,'+b.toString('base64');
const folder=path.resolve(process.argv[2]||'.lab/contour-proof');

// Evaluate in Chrome. Each changed triple moves a crossing one pixel along its
// axis while both endpoints stay on their original sides of the threshold.
function construct({source,details}){
  const {cell,limits,luminance:Y,apply}=IGContour;
  const bit=(a,k)=>Y(a,k)>=128;
  const same=(a,b)=>a.length===b.length&&a.every((z,i)=>b[i]===z);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  function moments(a){
    let m=0,h=0,v=0;
    for(let i=0;i<16;i++){
      const z=Y(a,4*i);m+=z;h+=z*(i%4);v+=z*Math.floor(i/4);
    }
    return [m,h,v];
  }
  function alternatives(a){
    const ref=a.slice(),test=a.slice();
    cell(a,ref,0,16,limits.medium);
    let edge=false;
    // Prefer smaller changes, then horizontal over vertical, then row-major order.
    for(let n=1;n<=6;n++)for(const d of [4,16])for(let i=0;i<16;i++){
      if(d===4?i%4>1:i>=8)continue;
      const left=4*i,mid=left+d,right=mid+d;
      if(bit(a,left)===bit(a,right)||Math.abs(Y(a,left)-Y(a,right))<32)continue;
      edge=true;
      for(const t of [n,-n]){
        if((Y(a,mid)-2*t>=128)===bit(a,mid))continue;
        const b=a.slice();
        let valid=true;
        for(const [k,delta] of [[left,t],[mid,-2*t],[right,t]])for(let c=0;c<3;c++){
          const value=a[k+c]+delta;
          if(value<0||value>255)valid=false;
          b[k+c]=value;
        }
        if(!valid||bit(b,left)!==bit(a,left)||bit(b,right)!==bit(a,right))continue;
        cell(b,test,0,16,limits.medium);
        if(!same(test,ref))continue;
        check(same(moments(a),moments(b))&&bit(a,mid)!==bit(b,mid),'Invalid witness');
        return {edge,b,t,i,d};
      }
    }
    return {edge};
  }
  return (async()=>{
    const img=new Image();img.src=source;await img.decode();
    const w=img.naturalWidth,h=img.naturalHeight;
    check(w===1024&&h===1024,'Source grid differs');
    const canvas=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
    const A=canvas(),B=canvas();
    A.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0);
    const original=pixels(A),variant=original.slice(),seen=new Map(),stats=[],boxes=[];
    let maxDelta=0,moved=0;
    for(const detail of details){
      const box=detail.box.map(z=>Math.round(z*1.6));boxes.push(box);
      const [x,y,width,height]=box;
      const row={id:detail.id,blocks:0,eligibleEdgeBlocks:0,moved:0,sharedBlocks:0,sharedMoved:0,example:null};
      for(let v=Math.ceil(y/4)*4;v+4<=y+height;v+=4)for(let u=Math.ceil(x/4)*4;u+4<=x+width;u+=4){
        const k=4*(w*v+u);
        if(seen.has(k)){
          const prior=seen.get(k);
          row.sharedBlocks++;row.sharedMoved+=prior.moved;row.eligibleEdgeBlocks+=prior.edge;
          row.blocks++;row.moved+=prior.moved;
          if(!row.example&&prior.moved)row.example=prior.example;
          continue;
        }
        row.blocks++;
        const tile=new Uint8ClampedArray(64);
        for(let r=0;r<4;r++)tile.set(original.subarray(k+4*w*r,k+4*w*r+16),16*r);
        const {edge,b,t,i,d}=alternatives(tile);
        const record={edge,moved:Boolean(b)};
        seen.set(k,record);
        if(edge)row.eligibleEdgeBlocks++;
        if(!b)continue;
        for(let r=0;r<4;r++)variant.set(b.subarray(16*r,16*r+16),k+4*w*r);
        moved++;row.moved++;maxDelta=Math.max(maxDelta,2*Math.abs(t));
        const triple=z=>[0,1,2].map(j=>Y(z,4*i+j*d));
        record.example={start:[u+i%4,v+Math.floor(i/4)],axis:d===4?'x':'y',t,
          before:triple(tile),after:triple(b)};
        if(!row.example)row.example=record.example;
      }
      stats.push(row);
    }
    B.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(variant,w,h),0,0);
    check(same(variant,pixels(B)),'Roundtrip changed bytes');
    let changed=0,flips=0;
    for(let k=0;k<original.length;k+=4){
      changed+=original[k]!==variant[k];flips+=bit(original,k)!==bit(variant,k);
    }
    check(moved>0&&changed===3*moved&&flips===moved,'Unexpected source differences');
    const a=apply(A,{boxes,mode:'medium'}),b=apply(B,{boxes,mode:'medium'});
    check(a.blocks===seen.size&&b.blocks===seen.size,'Block mismatch');
    check(same(pixels(a.canvas),pixels(b.canvas)),'Processed RGBA differs');
    check(a.canvas.toDataURL()===b.canvas.toDataURL(),'Processed PNG differs');
    window.views={source:A,alternative:B,medium:a.canvas,alternativeMedium:b.canvas};
    const eligibleEdgeBlocks=[...seen.values()].filter(r=>r.edge).length;
    return {blocks:seen.size,eligibleEdgeBlocks,moved,changed,maxDelta,processedRGBAEqual:true,processedPNGEqual:true,details:stats};
  })();
}

async function screenDelta([first,second]){
  async function decode(uri){
    const i=new Image();i.src=uri;await i.decode();
    const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
    const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
    return ctx.getImageData(0,0,c.width,c.height).data;
  }
  const [a,b]=await Promise.all([decode(first),decode(second)]);
  const bit=(v,k)=>IGContour.luminance(v,k)>=128;
  let changed=0,flips=0,maxDelta=0;
  for(let k=0;k<a.length;k+=4){
    const d=Math.max(...[0,1,2].map(c=>Math.abs(a[k+c]-b[k+c])));
    changed+=d>0;flips+=bit(a,k)!==bit(b,k);maxDelta=Math.max(maxDelta,d);
  }
  return {changed,flips,maxDelta};
}

(async()=>{
  fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
    await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await p.addScriptTag({path:renderer});
    const report={chrome:browser.version(),deviceScaleFactor:1,renderer:sha(fs.readFileSync(renderer)),
      targets:sha(fs.readFileSync(path.join(__dirname,'targets.json'))),rows:[]};
    assert.equal(report.renderer,previous.renderer);
    for(const [object,details] of Object.entries(targets)){
      const raw=fs.readFileSync(path.join(root,'assets',object+'.png'));
      const study=mode=>previous.rows.find(r=>r.object===object&&r.mode===mode);
      assert.equal(sha(raw),study('clean').source);
      const row={object,source:sha(raw),...await p.evaluate(construct,{source:uri(raw),details}),screens:{}};
      assert.equal(row.blocks,study('medium').blocks);
      for(const size of [320,640,960]){
        const capture=async view=>{
          await p.evaluate(({view,size})=>{
            const c=views[view];c.style.width=size+'px';document.body.replaceChildren(c);
          },{view,size});
          const bytes=await p.locator('canvas').screenshot({path:path.join(folder,object+'-'+size+'-'+view+'.png')});
          assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
          return bytes;
        };
        const a=await capture('source'),b=await capture('alternative');
        const c=await capture('medium'),d=await capture('alternativeMedium');
        const before=await p.evaluate(screenDelta,[uri(a),uri(b)]);
        assert(before.changed>0);assert(c.equals(d));
        row.screens[size]={before,afterEqual:true,source:sha(a),alternative:sha(b),bothProcessed:sha(c),
          matchesStudySource:sha(a)===study('clean').screens[size],matchesStudyMedium:sha(c)===study('medium').screens[size]};
      }
      report.rows.push(row);
      console.log(object,row.moved,'independent one-pixel crossings',Object.values(row.screens).map(s=>s.before));
    }
    fs.writeFileSync(path.join(folder,'ambiguity.json'),JSON.stringify(report,null,2)+'\n');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
