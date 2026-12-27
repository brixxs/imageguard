/* Capture rasterized browser output at CSS pixels, never pass a source to the editor. */
const path=require('node:path'), fs=require('node:fs'), {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const out=path.resolve(root,process.argv[2]||'research/repeat');
const custom=process.argv[3],source=custom||'assets/radio.png',raw=process.argv[4];
const sha=b=>createHash('sha256').update(b).digest('hex');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1180,height:1100},deviceScaleFactor:1});
    const rows=[];
    await page.setContent('<!doctype html><style>*{margin:0}body{padding:24px}img{display:block}</style><img id="shot">');
    if(custom){
      const zipped=s=>require("node:zlib").gzipSync(fs.readFileSync(raw+s)).toString("base64");
      await page.evaluate(([i,b,c])=>{window.IG_DEMO=i;window.IG_SIGNAL=b;window.IG_CONTROL=c},
        ['data:image/png;base64,'+fs.readFileSync(source).toString('base64'),zipped('.rgb'),zipped('.control.rgb')]);
      for(const src of ['src/seal.js','src/guard.js'])await page.addScriptTag({path:path.resolve(root,src)});
    }else for(const src of ['src/sample.js','src/signal.js','research/control.js','src/seal.js','src/guard.js'])
      await page.addScriptTag({path:path.resolve(root,src)});
    for (const mode of (custom ? ['clean','subtle','control','seal'] : ['clean','subtle','control','veil','seal'])) {
      const stats=await page.evaluate(async mode=>{
        const i=new Image();i.src=window.IG_DEMO;await i.decode();
        const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
        c.getContext('2d').drawImage(i,0,0);
        const {canvas,...stats}=await ImageGuard.protect(c,{mode,example:true,strength:1});
        const pic=document.querySelector('img');pic.src=canvas.toDataURL();await pic.decode();
        return stats;
      },mode);
      for(const size of [640,960]) {
        const image=page.locator('#shot');
        await image.evaluate((img,s)=>{img.width=s;img.height=s},size);
        const name=mode+'-'+size+'.png',dest=path.join(out,name);
        const buf=await image.screenshot({path:dest,scale:'device',animations:'disabled'});
        const seal=await page.evaluate(async b=>{
          const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();
          const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
          c.getContext('2d').drawImage(i,0,0);return IGSeal.detect(c);
        },buf.toString('base64'));
        rows.push({name,sha256:sha(buf),size,mode,stats,seal});
      }
    }
    fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({browser:browser.version(),deviceScaleFactor:1,source:sha(fs.readFileSync(path.resolve(root,source))),rows},null,2)+'\n');
    console.table(rows.map(r=>[r.name,r.stats.psnr,r.seal.score]));
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
