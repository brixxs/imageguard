const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const profiles=require('./pinpoint.json');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 const dest=path.resolve(process.argv[2]||'.lab/point');
 fs.mkdirSync(dest,{recursive:true});
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:680,height:680},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
  await p.addScriptTag({path:path.join(root,'src/prevent.js')});
  const data=[];
  for(const row of profiles){
   const image='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets',row.name+'.png')).toString('base64');
   const metrics=await p.evaluate(async ({row,image})=>{
     const im=new Image();im.src=image;await im.decode();
     const src=document.createElement('canvas');src.width=im.width;src.height=im.height;
     src.getContext('2d').drawImage(im,0,0);
     const {canvas,excluded}=IGPrevent.withhold(src,row);
     document.body.replaceChildren(canvas);
     return {excluded,total:im.width*im.height};
   },{row,image});
   const name=row.name+'-pinpoint.png';
   const raw=await p.locator('canvas').screenshot({path:path.join(dest,name)});
   data.push({name,sha256:digest(raw),...metrics});
  }
  fs.writeFileSync(path.join(dest,'pinpoint-manifest.json'),JSON.stringify({chrome:b.version(),data},null,2)+'\n');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
