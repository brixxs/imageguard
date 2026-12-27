// Capture exactly the public preview, never the surrounding UI.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const profiles={radio:{x:217/640,y:354/640,radius:77/640,texture:true},
  case:{x:319/640,y:328/640,radius:54/640},espresso:null,trainer:null};
const uri=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const sha=buf=>crypto.createHash('sha256').update(buf).digest('hex');
(async()=>{
  const dir=path.resolve(process.argv[2]||'.lab/prevention');
  if(fs.existsSync(path.join(dir,'manifest.json')))throw Error('Supply a fresh folder');
  fs.mkdirSync(dir,{recursive:true});
  const b=await chromium.launch({channel:'chrome'});
  try{
    const p=await b.newPage({viewport:{width:680,height:680},deviceScaleFactor:1});
    await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
    await p.addScriptTag({path:path.join(root,'src/prevent.js')});
    const rows=[];
    for(const [name,profile] of Object.entries(profiles)){
      const opt=process.argv[3] && path.resolve(process.argv[3],name+'.png');
      const original=path.join(root,'assets',name+'.png');
      const stats=await p.evaluate(async({src,other,profile})=>{
        const load=async uri=>{const img=new Image();img.src=uri;await img.decode();
          const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
          c.getContext('2d').drawImage(img,0,0);return c;};
        const clean=await load(src);
        const {canvas:guard,...stats}=IGPrevent.micro(clean);window.views={clean,guard};
        if(other)views.optics=await load(other);
        if(profile){
          const {canvas,...mask}=IGPrevent.withhold(clean,profile);views.omit=canvas;stats.mask=mask;
        }
        return {stats,names:Object.keys(views)};
      },{src:uri(original),other:opt?uri(opt):null,profile});
      const files={};
      for(const variant of stats.names){
        await p.evaluate(k=>document.body.replaceChildren(views[k]),variant);
        const file=name+'-'+variant+'.png';
        const data=await p.locator('canvas').screenshot({path:path.join(dir,file)});
        files[file]=sha(data);
      }
      rows.push({name,source:sha(fs.readFileSync(original)),profile,files,...stats.stats});
    }
    fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({chrome:b.version(),rows},null,2)+'\n');
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
