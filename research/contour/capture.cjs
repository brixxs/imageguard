/* Real Chrome screenshots. Run from repository root with a fresh directory. */
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const sha=b=>createHash('sha256').update(b).digest('hex');
const targets=require('./targets.json'),shots=[320,640,960];
const folder=path.resolve(process.argv[2]||'.lab/contour');
fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
    await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await p.addScriptTag({path:path.join(root,'src/contour.js')});
    const rows=[];
    for(const obj of Object.keys(targets)){
      const raw=fs.readFileSync(path.join(root,'assets',obj+'.png'));
      await p.evaluate(async uri=>{
        const i=new Image();i.src=uri;await i.decode();
        const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
        c.getContext('2d',{willReadFrequently:true}).drawImage(i,0,0);
        window.orig=c;document.body.replaceChildren(c);
      },'data:image/png;base64,'+raw.toString('base64'));
      const boxes=targets[obj].map(t=>t.box.map(z=>Math.round(z*1.6)));
      for(const mode of ['clean','fine','medium','strong','open']){
        const meta=await p.evaluate(({boxes,mode})=>{
          if(mode==='clean')return {};
          const {canvas,...meta}=IGContour.apply(orig,{mode,boxes});
          if(meta.maxDelta>IGContour.limits[mode])throw Error('Cap exceeded');
          document.body.replaceChildren(canvas);
          return meta;
        },{boxes,mode});
        const screens={};
        for(const size of shots){
          await p.evaluate(side=>{document.querySelector('canvas').style.width=side+'px'},size);
          const dir=path.join(folder,String(size));fs.mkdirSync(dir,{recursive:true});
          const name=obj+'-'+mode+'.png';
          const b=await p.locator('canvas').screenshot({path:path.join(dir,name)});
          assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);
          screens[size]=sha(b);
          if(mode==='clean'&&size===640){
            const old=fs.readFileSync(path.join(root,'research/field/captures',name));
            console.log(name,'matches prior control',b.equals(old));
          }
        }
        rows.push({object:obj,mode,source:sha(raw),...meta,screens});
      }
    }
    fs.writeFileSync(path.join(folder,'capture.json'),JSON.stringify({
      chrome:browser.version(),deviceScaleFactor:1,renderer:sha(fs.readFileSync(path.join(root,'src/contour.js'))),rows
    },null,2)+'\n');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
