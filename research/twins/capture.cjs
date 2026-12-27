/* Capture each variant in Chrome, then verify the actual PNG pixels. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const cfg=require('./templates.json');
const folder=path.resolve(process.argv[2]||'.lab/twins');
const sizes=['large','fine'],modes=['clean','medium'],versions=['A','B'],sides=[640,320,960];
const renderer=path.join(root,'src/contour.js'),fixture=path.join(__dirname,'fixture.js');
const templates=path.join(__dirname,'templates.json');
for(const size of sizes){
  const {A,B}=cfg[size];
  assert.match(A,/^[LR]{8}$/);
  assert.equal(A.split('L').length,5);
  assert.equal(B,A.replace(/[LR]/g,c=>c==='L'?'R':'L'));
}
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
const location=(id,side)=>path.join(folder,side===640?'inputs':String(side),id+'.png');
for(const side of sides)fs.mkdirSync(path.dirname(location('tmp',side)));
// Compare two screenshot files. Use outward rounding for partially covered pixels.
async function compare({first,second,side,boxes,layout}){
  async function decode(uri){
    const i=new Image();i.src=uri;await i.decode();
    if(i.width!==side||i.height!==side)throw Error('Variable image size');
    const t=document.createElement('canvas');t.width=t.height=side;
    const c=t.getContext('2d');c.drawImage(i,0,0);
    return c.getImageData(0,0,side,side).data;
  }
  const a=await decode(first),b=await decode(second),scale=side/layout.side;
  const mask=new Uint8Array(side*side);
  for(const [j,[x,y,w,h]] of boxes.entries()){
    for(let i=Math.floor(y*scale);i<Math.ceil((y+h)*scale);i++){
      for(let k=Math.floor(x*scale);k<Math.ceil((x+w)*scale);k++)mask[i*side+k]=j+1;
    }
  }
  const perBox=Array(boxes.length).fill(0);
  let outside=0,changed=0,maxDelta=0,sse=0;
  for(let i=0;i<mask.length;i++){
    let d=0;
    for(let c=4*i;c<4*i+3;c++){
      const delta=Math.abs(a[c]-b[c]);
      d=Math.max(d,delta);sse+=delta*delta;
    }
    if(!d)continue;
    changed++;
    if(mask[i])perBox[mask[i]-1]++;else outside++;
    maxDelta=Math.max(maxDelta,d);
  }
  return {changed,outside,maxDelta,perBox,rgbRMSE:Math.sqrt(sse/(3*side*side))};
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
    await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await p.addScriptTag({path:renderer});await p.addScriptTag({path:fixture});
    const rows=[],checks=[];
    for(const size of sizes)for(const version of versions)for(const mode of modes){
      const id=[size,version,mode].join('-');
      const meta=await p.evaluate(({size,version,mode,cfg})=>{
        const src=IGTwins.draw(cfg,size,version);
        if(mode==='clean'){document.body.replaceChildren(src);return {};}
        const boxes=cfg.treatment.map(box=>box.map(z=>z*1.6));
        const {canvas,...meta}=IGContour.apply(src,{mode,boxes});
        document.body.replaceChildren(canvas);return meta;
      },{size,version,mode,cfg});
      if(mode==='medium'){assert(meta.maxDelta<=12);assert.equal(meta.selected,8*80*80);}
      const screens={};
      for(const side of sides){
        await p.evaluate(n=>document.querySelector('canvas').style.width=n+'px',side);
        const b=await p.locator('canvas').screenshot({path:location(id,side)});
        assert.equal(b.readUInt32BE(16),side);assert.equal(b.readUInt32BE(20),side);
        screens[side]=sha(b);
      }
      console.log(id,screens[640]);
      rows.push({id,size,version,mode,...meta,screens});
    }
    async function check(id1,id2,side,boxes,kind){
      const uri=id=>'data:image/png;base64,'+fs.readFileSync(location(id,side)).toString('base64');
      const metrics=await p.evaluate(compare,{first:uri(id1),second:uri(id2),side,boxes,layout:cfg});
      assert.equal(metrics.outside,0,JSON.stringify({id1,id2,side,metrics}));
      assert(metrics.perBox.every(n=>n>0));
      checks.push({kind,id1,id2,side,...metrics});
    }
    for(const side of sides)for(const size of sizes){
      for(const mode of modes){
        const boxes=mode==='clean'?cfg[size].boxes:cfg.treatment;
        await check(size+'-A-'+mode,size+'-B-'+mode,side,boxes,'A-vs-B');
      }
      for(const v of versions)await check(size+'-'+v+'-clean',size+'-'+v+'-medium',side,cfg.treatment,'treatment');
    }
    fs.writeFileSync(path.join(folder,'capture.json'),JSON.stringify({
      chrome:browser.version(),deviceScaleFactor:1,fixture:sha(fs.readFileSync(fixture)),
      renderer:sha(fs.readFileSync(renderer)),templates:sha(fs.readFileSync(templates)),rows,checks
    },null,2)+'\n');
    console.log('PASS',rows.length,'conditions,',rows.length*sides.length,'screenshots,',checks.length,'comparisons');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
