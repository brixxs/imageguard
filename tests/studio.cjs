/* Run from the repository root. Optional output dir for private QA evidence. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const out=path.resolve(process.argv[2]||'.lab/test');
const root=path.resolve(__dirname,'..');
const file=rel=>pathToFileURL(path.resolve(root,rel)).href;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:'chrome',headless:true});
 const issues=[],warn=[],external=[];
 try{
   const p=await b.newPage({viewport:{width:1366,height:900},acceptDownloads:true});
   const monitor=page=>{
     page.setDefaultTimeout(7500);
     page.on('console',m=>{if(m.type()==='error')issues.push(m.text()); if(m.type()==='warning')warn.push(m.text()+' '+m.location().url.split('/').pop()+'#'+m.location().lineNumber)});
     page.on('pageerror',e=>issues.push(e.message));
     page.on('request',q=>{if(/^https?:/.test(q.url()))external.push(q.url())});
   };
   monitor(p);
   const screenshot=async name=>{
     await p.evaluate(()=>new Promise(resolve=>{
       window.scrollTo(0,0);
       requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));
     }));
     return p.screenshot({path:path.join(out,name+'.png'),fullPage:true});
   };
   const change=async key=>{
     await p.locator('label.mode').filter({has:p.locator('input[value="'+key+'"]')}).click();
     await ready();
   };
   const ready=async()=>p.waitForSelector('#download:enabled');
   const save=async (id,name)=>{
     const [d]=await Promise.all([p.waitForEvent('download'),p.locator(id).click()]);
     await d.saveAs(path.join(out,name));return d.suggestedFilename();
   };
   await p.goto(file('index.html'));await ready();
   assert.match(await p.title(),/Brixxs ImageGuard/);
   assert.equal(await p.locator('html').getAttribute('lang'),'en');
   assert.match(await p.locator('#psnr').innerText(),/34\.3/);
   assert.match(await p.locator('#explain').textContent(),/failed to prevent copying/);
   assert.equal(await p.locator('nav a.trace').getAttribute('href'),'trace/index.html');
   assert.equal(await p.locator('nav a.study').getAttribute('href'),'research/index.html');
   assert.equal(await p.locator('nav a.prevent').getAttribute('href'),'prevent/index.html');
   const lang = code => p.locator('button[data-lang="'+code+'"]').click();
   assert.equal(await p.locator('#error').isVisible(),false);
   await screenshot('desktop');
   await lang('nl');
   assert.equal(await p.locator('html').getAttribute('lang'),'nl');
   assert.match(await p.locator('#psnr').innerText(),/34,3/);
   assert.match(await p.locator('#explain').textContent(),/kopiëren niet tegen/);
   assert.equal(await p.locator('nav a.trace').getAttribute('href'),'trace/index.html?lang=nl');
   assert.equal(await p.locator('nav a.study').getAttribute('href'),'research/index.html?lang=nl');
   assert.equal(await p.locator('nav a.prevent').getAttribute('href'),'prevent/index.html?lang=nl');
   await screenshot('desktop-nl');
   await p.locator('#split').press('Home');assert.equal(await p.locator('#split').inputValue(),'0');
   await p.locator('#split').press('End');assert.equal(await p.locator('#split').inputValue(),'100');
   await p.locator('button[data-zoom="2"]').click(); assert.equal(await p.locator('#frame').evaluate(x=>x.offsetWidth),2048);
   await p.locator('button[data-zoom="0"]').click();
   await change('veil');
   const integrity = await p.evaluate(async()=>{
     const c=document.querySelector('#original'),d=document.createElement('canvas');
     d.width=d.height=1024;
     const ctx=d.getContext('2d');ctx.drawImage(c,0,0);
     ctx.fillStyle='#ff00ff';ctx.fillRect(310,530,80,80);
     const opts={mode:'veil',strength:1,example:true};
     const a=await ImageGuard.protect(c,opts),b=await ImageGuard.protect(d,opts);
     return [a.canvas.toDataURL()===b.canvas.toDataURL(),a.coverage];
   });
   assert.equal(integrity[0],true); assert(integrity[1]>.04&&integrity[1]<.05);
   await p.locator('#web summary').click();
   await save('#downloadWeb','wisselbeeld.html');
   const html=fs.readFileSync(path.join(out,'wisselbeeld.html'),'utf8');
   assert.equal((html.match(/data:image\/png;base64/g)||[]).length,2);
   assert(!html.includes(fs.readFileSync(path.resolve(root,'assets/radio.png')).toString('base64')));
   const view=await b.newPage({viewport:{width:875,height:1050}});monitor(view);
   await view.goto(pathToFileURL(path.join(out,'wisselbeeld.html')).href);
   const captures=[];
   for(let j=0;j<2;j++){
     await view.locator('img').evaluate(i=>i.decode());
     await view.addStyleTag({content:'main{width:672px!important} img{width:640px!important;height:640px!important;max-height:none!important}'});
     captures.push(await view.locator('img').screenshot({path:path.join(out,'view'+j+'.png')}));
     await view.locator('button').click();
   }
   assert(!captures[0].equals(captures[1]));
   assert.equal(await view.locator('p').textContent(),'Detail 1 is bedekt.');
   await lang('en');
   await save('#downloadWeb','preview.html');
   await view.goto(pathToFileURL(path.join(out,'preview.html')).href);
   assert.equal(await view.locator('html').getAttribute('lang'),'en');
   assert.equal(await view.locator('p').textContent(),'Detail 1 is masked.');
   await view.locator('button').click();
   assert.equal(await view.locator('p').textContent(),'Detail 2 is masked.');
   await lang('nl');
   await view.close();
   await p.locator('#web summary').click();
   await p.locator('#inspect').click();await p.locator('#frame').click({position:{x:50,y:110}});await ready();
   await p.locator('#automatic').click();await ready();
   await change('seal'); await save('#download','seal.png');
   const checkFile=async (name,expected)=>{
     await p.setInputFiles('#screenFile',path.resolve(root,'research/captures/'+name+'-640.png'));
     await p.waitForFunction(x=>document.querySelector('#inspection').innerText.includes(x),expected);
   };
   await checkFile('seal','Signaal gevonden');
   await lang('en');
   assert.match(await p.locator('#inspection').innerText(), /Watermark found/);
   assert.equal(await p.locator('#traceLink').isVisible(), true);
   await lang('nl');
   await checkFile('clean','Geen signaal');
   await change('subtle');
   await p.setInputFiles('#file',path.resolve(root,'assets/radio.png'));
   await p.waitForSelector('#restore:visible');await ready();
   assert.equal(await p.locator('#filename').textContent(),'radio.png');
   await p.locator('#strength').press('Home');await ready();assert.equal(await p.locator('#strength').inputValue(),'0.5');
   await lang('en');
   assert.equal(await p.locator('#filename').textContent(),'radio.png');
   assert.equal(await p.locator('#value').textContent(),'0.5×');
   await lang('nl');
   await p.setInputFiles('#signalFile',{name:'short.rgb',mimeType:'application/octet-stream',buffer:Buffer.alloc(10)});
   assert.match(await p.locator('#inspection').textContent(),/afmetingen/);
   await lang('en');
   assert.match(await p.locator('#inspection').textContent(),/dimensions/);
   await lang('nl');
   const data=fs.readFileSync(path.resolve(root,'src/signal.js'),'utf8').split("'")[1];
   await p.setInputFiles('#signalFile',{name:'real.rgb',mimeType:'application/octet-stream',buffer:require('node:zlib').gunzipSync(Buffer.from(data,'base64'))});
   await p.waitForFunction(()=>document.querySelector('#inspection').innerText.includes('geladen'));await ready();
   await p.locator('#strength').press('End');await ready();
   assert.equal(await p.locator('#delta').innerText(),'14 / 255');
   await p.locator('#restore').click();await p.waitForSelector('#restore',{state:'hidden'});await ready();
   await p.locator('#strength').press('Home');for(let i=0;i<5;i++)await p.locator('#strength').press('ArrowRight');await ready();
   for(const locale of ['en','nl']){
     await lang(locale);
     for(const width of [320,390,443,621,768,881,1024,1440]){
       await p.setViewportSize({width,height:844});
       assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
       assert(await p.locator('nav a.trace').evaluate(a=>a.offsetHeight<=42));
       if(width===390)await screenshot(locale==='en'?'mobile':'mobile-nl');
     }
   }
   await p.goto(file('index.html')+'?lang=nl');await ready();
   assert.equal(await p.locator('html').getAttribute('lang'),'nl');
   await lang('en');
   assert.equal(await p.locator('#open').innerText(),'Open image');
   const report={browser:b.version(),integrity,issues,warn:[...new Set(warn)],external};
   fs.writeFileSync(path.join(out,'qa.json'),JSON.stringify(report,null,2));
   console.log(report);
   assert.deepEqual(issues,[]);assert.deepEqual(external,[]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
