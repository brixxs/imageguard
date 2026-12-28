/* node tests/ends-match.cjs [optional QA screenshot directory]
 * Exercise offline files and a local HTTP copy, using the real Study 09 captures. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.argv[2];
const folder='research/ends/',pagePath=folder+'match.html';
const sources=['rack-A','rack-B','console-A','console-B','rack-shared','console-shared'];
const filesFor=suffix=>[pagePath,folder+'match.js',folder+'match.css','field/editor.css',
  ...sources.map(key=>folder+'captures/'+key+suffix+'.png')];
const files=[...filesFor(''),...filesFor('-5')];
const server=http.createServer((req,res)=>{
  const file=req.url.split('?')[0].slice(1);
  if(!files.includes(file))return res.writeHead(404).end();
  res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[path.extname(file)]);
  res.end(fs.readFileSync(path.join(root,file)));
});

async function verify(browser,url,low){
  const suffix=low?'-5':'',keys=sources.map(key=>key+suffix),refs=keys.slice(0,4);
  const contrast=low?5:24,cap=low?3:12;
  const offline=url.protocol==='file:';
  const page=await browser.newPage({viewport:{width:2048,height:1260},hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[],network=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{
    if(!req.url().startsWith('blob:'))network.push([req.method(),req.url().split('?')[0]]);
  });
  const click=key=>page.locator(key).click();
  const screen=async(label,width,height=900)=>{
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
    if(out&&offline)await page.screenshot({path:path.join(out,'ends-match-'+label+suffix+'.png'),fullPage:true});
  };
  await page.goto(url.href+(low?'?contrast=5&lang=nl':'?lang=nl'));
  await page.waitForSelector('#task');
  assert(await page.isHidden('#loading'));
  assert.equal(await page.getAttribute('html','lang'),'nl');
  assert((await page.textContent('#method')).includes('contrast '+contrast+'.'));
  const expected=filesFor(suffix).map(file=>['GET',new URL('../../'+file,url).href]);
  assert.deepEqual(network.sort(),expected.sort());
  network.length=0;
  // HTTP makes all canvas pixels readable. Decode the PNGs from disk in
  // separate canvases and compare them to the three displayed rasters.
  if(!offline){
    const assets=Object.fromEntries(keys.map(key=>[key,'data:image/png;base64,'+
      fs.readFileSync(path.join(root,folder,'captures',key+'.png')).toString('base64')]));
    await page.evaluate(async assets=>{
      window.pixels={};
      for(const [key,src] of Object.entries(assets)){
        const image=new Image();image.src=src;await image.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
        const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
        window.pixels[key]=new Uint32Array(ctx.getImageData(0,0,640,640).data.buffer);
      }
    },assets);
  }
  const widths=[2048,1366,768,390],picks=['left','right','right','left'],observed=[],sizes=[];
  for(const [index,width] of widths.entries()){
    if(index===1)await click('[data-lang=en]');
    await screen('trial-'+width,width,width===2048?1260:920);
    assert.equal(await page.textContent('#progress'),(index+1)+' / 4');
    assert(await page.isDisabled('#confirm'));
    assert(await page.isHidden('#results'));
    assert.equal(await page.locator('tbody tr,[data-side][aria-pressed=true],img').count(),0);
    const sizesHere=await page.locator('canvas').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();
      return [r.width,r.height,el.width,el.height];
    }));
    const size=sizesHere[0][0];
    assert(size>0&&size<=640);
    if(!index)assert.equal(size,640);
    if(width<1000)assert(size<640);
    assert.equal(await page.isHidden('#downscaled'),size===640);
    for(const entry of sizesHere)assert.deepEqual(entry,[size,size,640,640]);
    sizes.push(size);
    if(!offline)observed.push(await page.evaluate(()=>{
      const view={};
      for(const id of ['left','reference','right']){
        const raw=document.getElementById(id).getContext('2d').getImageData(0,0,640,640);
        const vals=new Uint32Array(raw.data.buffer);
        view[id]=Object.keys(window.pixels).find(key=>window.pixels[key].every((v,i)=>v===vals[i]));
      }
      return view;
    }));
    const side=picks[index];
    await click('[data-side='+(side==='left'?'right':'left')+']');
    await page.locator('[data-side='+side+']').tap();
    if(index===3){await click('[data-lang=nl]');await screen('narrow-nl',320);}
    assert.equal(await page.getAttribute('[data-side][aria-pressed=true]','data-side'),side);
    await click('#confirm');
  }
  await page.waitForSelector('#results');
  assert.equal(await page.locator('tbody tr').count(),4);
  await screen('results-nl',320);
  assert.equal(await page.textContent('#settings'),'Oorspronkelijk contrast '+contrast+' · Limiet per RGB-kanaal '+cap);
  assert.equal(await page.getAttribute('#alternate','href'),url.href+(low?'?lang=nl':'?contrast=5&lang=nl'));
  await click('[data-lang=en]');await screen('results-en',1366);
  assert.equal(await page.textContent('#settings'),'Original contrast '+contrast+' · Limit per RGB channel '+cap);
  assert.equal(await page.getAttribute('#alternate','href'),url.href+(low?'':'?contrast=5'));
  assert.equal(new URL(page.url()).searchParams.get('contrast'),low?'5':null);
  const [download]=await Promise.all([page.waitForEvent('download'),click('#download')]);
  assert.equal(download.suggestedFilename(),'imageguard-09-match'+suffix+'.json');
  const result=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  await download.delete();
  assert.equal(result.independentComparisons,false);
  assert.equal(result.contrast,contrast);
  assert.equal(result.cap,cap);
  assert.deepEqual(result.rounds.map(a=>a.reference).sort(),[...refs].sort());
  let score=0;
  for(const [i,a] of result.rounds.entries()){
    if(!offline)assert.deepEqual({reference:a.reference,left:a.left,right:a.right},observed[i]);
    assert.deepEqual([a.left,a.right].sort(),[a.reference,a.product+'-shared'+suffix].sort());
    assert.equal(a.reference,a.product+'-'+a.pattern+suffix);
    assert.equal(a.round,i+1);
    assert.equal(a.choice,picks[i]);
    assert.equal(a[a.correctSide],a.reference);
    assert.equal(a.correct,a[a.choice]===a.reference);
    score+=Number(a.correct);
    assert.equal(a.finalDisplay.imageCssPixels,i===3?142:sizes[i]);
    assert.equal(a.finalDisplay.cssScale,a.finalDisplay.imageCssPixels/640);
    assert.equal(a.finalDisplay.layout,i===3?'reference-above':'reference-center');
    if(i>0)assert(a.displayChanged);
  }
  assert.equal(result.correct,score);
  assert((await page.textContent('#score')).includes(String(score)+' of 4'));
  await click('#restart');
  assert.equal(await page.textContent('#progress'),'1 / 4');
  assert(await page.isDisabled('#confirm'));
  assert.equal(await page.locator('tbody tr').count(),0);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  if(!offline){
    await page.route('**/captures/rack-B'+suffix+'.png',route=>route.abort());
    await page.reload();await page.waitForSelector('#error');
    assert(await page.isHidden('#task'));assert(await page.isHidden('#results'));
  }
  await page.close();
}

(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  for(const file of ['ends/index.html',folder+'index.html']){
    const markup=fs.readFileSync(path.join(root,file),'utf8');
    const href=markup.match(/data-local href="([^"]*match\.html)"/)?.[1];
    assert(href);
    assert.equal(path.resolve(root,path.dirname(file),href),path.join(root,pagePath));
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    for(const low of [false,true]){
      await verify(browser,pathToFileURL(path.join(root,pagePath)),low);
      await verify(browser,new URL('http://127.0.0.1:'+server.address().port+'/'+pagePath),low);
    }
    console.log('PASS Study 09 blind matching • contrasts 24/5, 12 files, 4 trials per run, pixel identity, local JSON, file and HTTP, desktop and mobile, NL/EN');
  }finally{server.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
