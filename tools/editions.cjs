// Rebuild the 16 template images per seed and take real Chrome screenshots.
// node tools/editions.cjs .private/repeat [--draw]  (--draw creates new assignments)
'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'), exp=path.join(root,'research/editions');
const save=(p,x)=>fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n');
const obj=['radio','case','espresso','trainer'];
const uri=p=>'data:image/png;base64,'+fs.readFileSync(p).toString('base64');
const seed=()=>crypto.randomBytes(16).toString('hex');
const pad=n=>String(n).padStart(2,'0');
async function run(b,dir) {
  fs.mkdirSync(path.join(dir,'captures'),{recursive:true});
  const data=process.argv.includes('--draw') ? obj.map((name,i)=>({
    name, seed:seed(), other:seed(), slot:crypto.randomInt(16), marked:crypto.randomInt(2),
    names:[pad(2*i+1),pad(2*i+2)]
  })) : JSON.parse(fs.readFileSync(path.join(exp,'draw.json')));
  save(path.join(dir,'draw.json'),data);
  const p=await b.newPage({viewport:{width:720,height:720},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
  await p.addScriptTag({path:path.join(root,'src/editions.js')});
  for (const {name,seed,other,slot,marked,names} of data) {
    await p.evaluate(async url=>{
      const img=new Image(); img.src=url; await img.decode();
      window.src=document.createElement('canvas');
      src.width=img.width;src.height=img.height;
      src.getContext('2d').drawImage(img,0,0);
      if (img.width!==1024 || img.height!==1024) throw Error('Bad source dimensions');
    },uri(path.join(root,'assets',name+'.png')));
    for(let i=0;i<2;i++){
      await p.evaluate(([s,idx])=>document.body.replaceChildren(
        idx==null?src:IGEditions.mark(src,s,idx)),[seed,i===marked?slot:null]);
      await p.locator('canvas').screenshot({path:path.join(dir,'captures',names[i]+'.png')});
    }
    for(const [label,s] of Object.entries({seed,other})){
      const dest=path.join(dir,name,label);
      fs.mkdirSync(dest,{recursive:true});
      for(let j=0;j<16;j++) {
        const png=await p.evaluate(([k,j])=>IGEditions.mark(src,k,j).toDataURL().split(',')[1],[s,j]);
        fs.writeFileSync(path.join(dest,'t'+pad(j)+'.png'),Buffer.from(png,'base64'));
      }
    }
    console.log(b.version(),name);
  }
}
(async()=>{
  if (!process.argv[2]) throw Error('Supply a separate output directory');
  const dir=path.resolve(process.argv[2]);
  if (fs.existsSync(path.join(dir,'draw.json'))) throw Error('Use a fresh destination');
  const b=await chromium.launch({channel:'chrome'});
  try {await run(b,dir);} finally {await b.close();}
})().catch(err=>{console.error(err); process.exitCode=1;});
