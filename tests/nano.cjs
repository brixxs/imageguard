const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'research/prevention');
const assignment={...require(dir+'/assignments.json'),...require(dir+'/draw.json')};
const url=process.env.NANO_URL||pathToFileURL(path.join(dir,'index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:1366,height:960}});
  const errors=[],ids=new Set();
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])});
  // file: canvas readback can be blocked. Verify crop bounds before every draw.
  await p.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      const [im,x,y,w,h]=args;
      if(args.length===9 && (x<0 || y<0 || x+w>im.naturalWidth+1e-6 || y+h>im.naturalHeight+1e-6)){
        throw Error('Crop outside source: '+im.src);
      }
      const result=draw.apply(this,args);
      this.canvas.dataset.drawn=im.src;
      return result;
    };
  });
  const snap=async name=>{if(process.argv[2]){
    await p.evaluate(()=>new Promise(resolve=>{scrollTo(0,0);requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));}));
    await p.screenshot({path:path.join(process.argv[2],name+'.png'),fullPage:true});
  }};
  const check=async(variant,object)=>{
    await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
    const files=await p.evaluate(()=>[0,1].map(i=>[document.querySelector('#cap'+i+' small').textContent.split(' ')[0],document.querySelector('#image'+i).getAttribute('src')]));
    files.forEach(([id,file],i)=>{
      if(file.startsWith('outputs/')){assert.equal(file,'outputs/'+id+'.jpg');ids.add(id);}
      else assert.equal(file,'captures/'+assignment[id]+'.png');
      assert.equal(assignment[id],object+'-'+(i?variant:'clean'));
    });
    await p.waitForFunction(()=>[0,1].every(i=>document.querySelector('#zoom'+i).dataset.drawn===document.querySelector('#image'+i).src),null,{timeout:5000});
    if(process.env.NANO_URL) assert(await p.evaluate(()=>Array.from(document.querySelectorAll('canvas')).every(c=>{
      const ctx=c.getContext('2d');
      return [[0,0],[c.width-1,0],[0,c.height-1],[c.width-1,c.height-1],[c.width/2,c.height/2]]
        .every(([x,y])=>ctx.getImageData(x,y,1,1).data[3]===255);
    })));
  };
  await p.goto(url+'?lang=nl');
  await check('pinpoint','case');await snap('nano');
  for(const name of ['case','radio','trainer','espresso']){
    await p.locator('#objects button[value='+name+']').click();
    for(const mode of ['case','radio'].includes(name)?['pinpoint','guard','optics','omit']:['pinpoint','guard']){
      await p.selectOption('#method',mode);
      for(const select of ['in','out']){await p.click('#'+select);await check(mode,name);}
    }
  }
  await p.selectOption('#method','pinpoint');
  await p.click('#language');await p.waitForSelector('html[lang=en]');await check('pinpoint','espresso');
  for(const w of [320,375,430,700,820,1051,1130,1366]){
    await p.setViewportSize({width:w,height:800});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'width '+w);
    if(w===375)await snap('nano-phone');
  }
  assert.equal(ids.size,20);assert.deepEqual(errors,[]);
  console.log('Passed both languages. All 20 downloads and source pairs, method switches, desktop and narrow layouts.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
