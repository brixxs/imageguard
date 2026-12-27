// Run from the repository root with a fresh destination. Captures contain no UI.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const sha=b=>createHash('sha256').update(b).digest('hex');
const objects=['radio','case','trainer','espresso'];
const shots=[320,640,960];
const arms=['quiet','placebo','full'];
const folder=path.resolve(process.argv[2]||'.lab/field');
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
    await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await p.addScriptTag({path:path.join(root,'src/field.js')});
    const rows=[];
    const capture=async (label,side,keep=true)=>{
      await p.evaluate(side=>{document.querySelector('canvas').style.width=side+'px'},side);
      const dir=path.join(folder,String(side));
      if(keep)fs.mkdirSync(dir,{recursive:true});
      const b=await p.locator('canvas').screenshot(keep?{path:path.join(dir,label+'.png')}:{});
      assert.equal(b.readUInt32BE(16),side);assert.equal(b.readUInt32BE(20),side);
      return sha(b);
    };
    for(const obj of objects){
      const raw=fs.readFileSync(path.join(root,'assets',obj+'.png'));
      await p.evaluate(async uri=>{
        const i=new Image();i.src=uri;await i.decode();
        const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
        c.getContext('2d',{willReadFrequently:true}).drawImage(i,0,0);
        window.orig=c;document.body.replaceChildren(c);
      },'data:image/png;base64,'+raw.toString('base64'));
      const clean={object:obj,mode:'clean',source:sha(raw),screens:{}};
      for(const size of shots)clean.screens[size]=await capture(obj+'-clean',size);
      rows.push(clean);
      for(const count of [512,128,256,1024])for(const mode of arms){
        const label=obj+'-'+mode+(count===512?'':'-'+count);
        const info=await p.evaluate(({count,mode})=>{
          const {canvas,centers,...meta}=IGField.apply(orig,{count,mode});
          window.current={canvas,centers,...meta};
          document.body.replaceChildren(canvas);
          return meta;
        },{count,mode});
        assert(info.verified);assert.equal(info.count,count);
        const screens={};
        for(const size of shots)screens[size]=await capture(label,size);
        const row={object:obj,mode,request:count,...info,screens};
        if(count===512){
          // Recompute the entire choice of sites after replacing all interiors.
          // Each binary vector selects one of two bounded fillings per disk.
          row.alternates=[];
          for(const seed of [0,1,7,915]){
            const checks=await p.evaluate(({seed,count,mode})=>{
              const w=orig.width,h=orig.height,r=current.radius;
              const a=current.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);
              const z=orig.getContext('2d').getImageData(0,0,w,h);
              let state=seed,diff=0;
              for(const [x,y] of current.centers){
                state=(Math.imul(state,1664525)+1013904223)>>>0;
                const bit=seed<=1?seed:state>>>31;
                for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
                  if(u*u+v*v>r*r)continue;
                  const k=4*((y+v)*w+x+u);
                  for(let c=k;c<k+3;c++){
                    const next=Math.max(0,Math.min(255,a.data[c]+(bit?6:-6)));
                    diff+=next!==z.data[c]?1:0;z.data[c]=next;
                  }
                }
              }
              const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').putImageData(z,0,0);
              const test=IGField.apply(t,{mode,count});
              const b=test.canvas.getContext('2d').getImageData(0,0,w,h);
              const basePNG=current.canvas.toDataURL(),testPNG=test.canvas.toDataURL();
              document.body.replaceChildren(test.canvas);
              return {seed,channelsChanged:diff,sameMask:JSON.stringify(test.centers)===JSON.stringify(current.centers),
                samePixels:a.data.every((x,i)=>x===b.data[i]),sameExport:basePNG===testPNG};
            },{seed,mode,count});
            assert(checks.channelsChanged>0&&checks.sameMask&&checks.samePixels&&checks.sameExport);
            checks.sameScreens=[];
            for(const size of shots){
              assert.equal(await capture(label,size,false),screens[size]);
              checks.sameScreens.push(size);
            }
            row.alternates.push(checks);
          }
        }
        rows.push(row);
        console.log(label,info.count,info.maxDelta,info.changed,info.excluded,info.eligible);
      }
    }
    fs.writeFileSync(path.join(folder,'capture.json'),JSON.stringify({
      chrome:browser.version(),deviceScaleFactor:1,renderer:sha(fs.readFileSync(path.join(root,'src/field.js'))),rows
    },null,2)+'\n');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
