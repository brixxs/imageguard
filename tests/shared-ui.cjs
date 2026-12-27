/* node tests/shared-ui.cjs [optional QA screenshot directory] */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const files=['shared/index.html','shared/app.css','shared/app.js','field/editor.css'];
const expected=require('../research/shared/capture.json').rows;
const local=f=>path.resolve(root,f);
const server=http.createServer((req,res)=>{
  const file=req.url.split('?')[0].slice(1);
  if(!files.includes(file))return res.writeHead(404).end();
  res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]);
  res.end(fs.readFileSync(local(file)));
});

async function verify(browser,url){
  const p=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true});
  p.setDefaultTimeout(10000);
  const errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  p.on('request',r=>{if(!/^(blob|data):/.test(r.url()))network.push([r.method(),r.url()]);});
  const wait=name=>p.locator('body[data-state='+name+']').waitFor();
  const act=async (key,val)=>p.locator('[data-'+key+'="'+val+'"]').click();
  const cap=async n=>p.fill('#cap',String(n));
  const select=async (id,file)=>p.setInputFiles('#file'+id,file);
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected horizontal overflow');
  const read=async s=>Number((await p.textContent(s)).replace(/\D/g,''));
  const checkNoExport=async()=>{
    assert(await p.locator('#export').isDisabled());
    assert(await p.locator('#surfaceWrap').isHidden());
    assert(await p.locator('.blank #cropP').count());
    assert.equal(await p.evaluate(()=>document.querySelector('#hero').width),1);
  };
  const save=async()=>{
    const [download]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
    assert.equal(download.suggestedFilename(),'shared-preview.png');
    return fs.readFileSync(await download.path());
  };
  const shot=async label=>{
    if(process.argv[2]&&url.protocol==='file:'){
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      await p.screenshot({path:path.join(process.argv[2],'shared-'+label+'.png'),fullPage:true});
    }
  };
  async function match(bytes){
    assert(await p.evaluate(async src=>{
      const a=new Image();a.src='data:image/png;base64,'+src;await a.decode();
      const c=document.createElement('canvas'),h=document.querySelector('#hero');
      c.width=a.width;c.height=a.height;
      const g=c.getContext('2d');g.drawImage(a,0,0);
      const data=g.getImageData(0,0,c.width,c.height).data;
      const pixels=h.getContext('2d').getImageData(0,0,h.width,h.height).data;
      return data.length===pixels.length&&data.every((v,i)=>v===pixels[i]);
    },bytes.toString('base64')),'Decoded samples differ');
  }
  await p.goto(url.href+'?lang=nl');
  await wait('ready');await fit();await shot('nl');
  assert.equal(await p.inputValue('#cap'),'12');
  const allowed=files.map(f=>new URL('../'+f,url).href);
  for(const [method,req] of network){
    assert.equal(method,'GET');assert(allowed.includes(req.split('?')[0]),req);
  }
  network.length=0;
  let original;
  for(const level of ['low','high']){
    await act('level',level);
    for(const {size,...reports} of expected){
      await act('size',size);
      await wait(level==='low'?'ready':'refused');
      const report=reports[level];
      assert.equal(await read('#minimum'),report.requiredCap);
      assert.equal(await read('#spread'),report.maxSpread);
      assert.equal(await read('#pixels'),report.differingPixels);
      if(level==='high'){
        await checkNoExport();
        assert((await p.textContent('#status')).includes(String(report.requiredCap)));
      }else{
        await match(fs.readFileSync(local('research/shared/'+size+'-shared-640.png')));
        const bytes=await save();await match(bytes);
        if(size==='large')original=bytes;
      }
      for(const v of ['A','B']){
        await act('tab',v);
        await match(fs.readFileSync(local(level==='low'?'research/shared/'+size+'-'+v+'-640.png':'research/twins/inputs/'+size+'-'+v+'-clean.png')));
      }
      await act('tab','P');
    }
  }
  await cap(110);await wait('ready');await match(await save());
  await cap(109);await wait('refused');await checkNoExport();await shot('refused');
  for(const n of [-1,256,1.5,'']){await cap(n);await wait('error');await checkNoExport();}
  await cap(12);await wait('refused');
  await act('lang','en');await wait('refused');
  assert.equal(await p.locator('html').getAttribute('lang'),'en');
  await act('mode','files');await wait('waiting');await checkNoExport();
  const fixture=v=>local('research/shared/large-'+v+'-640.png');
  await select('A',fixture('B'));await wait('waiting');
  await select('B',fixture('A'));await wait('ready');
  await act('tab','A');assert.deepEqual(await save(),original);
  await p.locator('#hero').tap();await p.locator('#hero').press('ArrowRight');
  assert.equal(await p.textContent('#coords'),'321 × 320');
  await act('zoom','4');await p.click('#jump');
  assert.notEqual(await p.textContent('#coords'),'321 × 320');
  for(const width of [320,390,768,1024]){
    await p.setViewportSize({width,height:810});await fit();
    if(width===390)await shot('mobile');
  }
  const image=async alpha=>({
    name:'local.png',mimeType:'image/png',buffer:Buffer.from(await p.evaluate(a=>{
      const c=document.createElement('canvas');c.width=2;c.height=1;
      if(!a)c.getContext('2d').fillRect(0,0,2,1);
      return c.toDataURL().split(',')[1];
    },alpha),'base64')
  });
  await select('A',await image(true));await wait('error');await checkNoExport();
  assert.match(await p.textContent('#status'),/dimensions/);
  await select('B',await image(false));await wait('error');
  assert.match(await p.textContent('#status'),/transparent/);
  await select('A',await image(false));await wait('ready');
  await cap(0);await wait('ready');
  assert.equal(await read('#minimum'),0);await match(await save());
  await p.click('#clear');await wait('waiting');await checkNoExport();
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    await verify(browser,pathToFileURL(local(files[0])));
    await verify(browser,new URL('http://127.0.0.1:'+server.address().port+'/'+files[0]));
    console.log('PASS shared tool • offline + HTTP, 8 exact inputs, PNG parity and refusal, local files, NL/EN, mobile + desktop, zero uploads');
  }finally{server.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
