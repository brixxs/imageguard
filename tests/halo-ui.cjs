// node tests/halo-ui.cjs [private screenshot folder] [optional packaged root]
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const out=process.argv[2],root=path.resolve(process.argv[3]||path.resolve(__dirname,'..'));
const allowed=['halo/index.html','halo/app.css','halo/app.js','field/editor.css','src/halo.js',
  'src/halo-consensus.js','src/halo-bridge.js','src/sample.js'];
const server=http.createServer((req,res)=>{
  const name=req.url.slice(1).split('?')[0];
  if(!allowed.includes(name))return res.writeHead(404).end();
  res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(name)]);
  res.end(fs.readFileSync(path.join(root,name)));
});

async function verify(browser,url,mobile){
  const w=mobile?390:1366,h=mobile?844:980;
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:mobile,acceptDownloads:true});
  page.setDefaultTimeout(7500);
  const errors=[],requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
  page.on('request',req=>{
    if(/^(data|blob):/.test(req.url()))return;
    if(req.method()!=='GET'||!allowed.some(f=>req.url().split('?')[0]===new URL('../'+f,url).href))
      errors.push(req.method()+' '+req.url());
    requests.push(req.url());
  });
  const click=id=>page.click('#'+id);
  const profile=value=>page.selectOption('#profile',value);
  const state=value=>page.waitForSelector('body[data-state="'+value+'"]');
  const get=id=>page.textContent('#'+id);
  const noScroll=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow');
  const snap=async name=>{
    await noScroll();
    if(!out)return;
    const height=await page.evaluate(()=>document.documentElement.scrollHeight);
    await page.setViewportSize({width:w,height:height+10});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(120);
    await page.screenshot({path:path.join(out,'halo-'+name+(mobile?'-mobile':'')+'.png')});
    await page.setViewportSize({width:w,height:h});
  };
  async function save(){
    const [download]=await Promise.all([page.waitForEvent('download'),click('save')]);
    assert.equal(download.suggestedFilename(),'imageguard-halo.png');
    const data=fs.readFileSync(await download.path());await download.delete();
    assert.equal(data.toString('ascii',1,4),'PNG');
    await page.click('[data-view="result"]');
    assert(await page.evaluate(async url=>{
      const img=new Image();img.src=url;await img.decode();
      const c=document.createElement('canvas'),s=document.querySelector('#scene');
      c.width=img.width;c.height=img.height;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const px=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const original=px(s);
      return c.width===s.width&&c.height===s.height&&px(c).every((v,k)=>v===original[k]);
    },'data:image/png;base64,'+data.toString('base64')));
    await page.click('[data-view="selection"]');
    return data;
  }
  await page.goto(url);await state('ready');
  assert.equal(page.url(),url);
  assert.match(await page.title(),/JPEG-randen/);
  assert(await page.isVisible('h1'));assert.equal(await page.locator('h1').innerText(),'Wat verraadt de rand?');
  assert.match(await get('headline'),/gelijke pixels/);assert.match(await get('status'),/Nu 0/);
  await snap('demo');
  assert.equal(requests.length,allowed.length);
  await click('play');
  assert(await page.isVisible('#quiz'));
  await snap('quiz');
  for(let i=0;i<4;i++){
    assert((await get('round')).includes((i+1)+' / 4'));
    await page.click('[data-guess="'+i+'"]');
    assert(await page.isDisabled('[data-guess="0"]'));
    if(i===3)assert.match(await get('feedback'),/JPEG-rand/);
    await click('next');
  }
  await state('ready');assert(await page.isHidden('#quiz'));
  const first=await save();
  for(let i=1;i<=3;i++){
    await page.click('[data-turn="'+i+'"]');
    assert.deepEqual(await save(),first);
  }
  await profile('native');await state('blocked');
  assert(await page.isDisabled('#save'));assert(await page.isVisible('#delta'));
  await snap('tight');
  await click('merge');await state('blocked');assert(await page.isDisabled('#save'));
  await profile('aligned');await state('ready');assert.match(await get('headline'),/gedeelde/);
  assert((await save()).length>0);
  await click('merge');
  await page.click('[data-lang="en"]');assert.match(await page.title(),/JPEG borders/);
  assert.match(await get('headline'),/identical/);
  await profile('unknown');await state('ready');
  await profile('double');await state('ready');
  await page.click('[data-lang="nl"]');
  const images=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=260;c.height=164;
    const g=c.getContext('2d');
    const png=()=>c.toDataURL().split(',')[1];
    const transparent=png();g.fillStyle='brown';g.fillRect(0,0,260,164);
    g.fillStyle='gold';g.fillRect(90,60,8,7);
    const a=png();g.fillStyle='navy';g.fillRect(90,60,8,7);const b=png();
    g.fillRect(0,0,1,1);const unrelated=png();
    c.width=102;g.fillRect(0,0,102,164);
    return {a,b,unrelated,transparent,wrong:png()};
  });
  const load=(name,id='file')=>page.setInputFiles('#'+id,
    {name:'NotForExport.png',mimeType:'image/png',buffer:Buffer.from(images[name],'base64')});
  await load('a');await state('select');assert(await page.isDisabled('#save'));
  const box=await page.locator('#scene').boundingBox();
  const move=(u,v)=>page.mouse.move(box.x+u/260*box.width,box.y+v/164*box.height);
  await move(108,83);await page.mouse.down();await move(82,51);await page.mouse.up();
  await state('ready');assert.match(await get('headline'),/Eén foto/);
  assert.equal(await page.locator('#x').inputValue(),'82');
  await click('add');await click('undo');
  await page.fill('#width','22');await page.press('#width','Tab');
  assert.equal(await page.locator('#width').inputValue(),'22');
  await load('b','other');await state('ready');assert.match(await get('headline'),/gelijke/);
  await save();await click('merge');await click('bridge');
  assert(await page.isChecked('#bridge'));await save();await click('compare');await load('unrelated','other');
  await state('blocked');await click('merge');assert(await page.isDisabled('#save'));
  assert.match(await get('status'),/1 pixel verschilt/);await click('compare');await load('wrong','other');await state('empty');
  assert(await page.isDisabled('#save'));assert(await page.isVisible('#error'));
  await load('transparent');await state('empty');
  assert(await page.evaluate(()=>[...document.querySelectorAll('canvas')].every(c=>!c.width)));
  await click('demo');await state('ready');assert(await page.isHidden('#error'));
  for(const width of [320,375,430,768,980,1024,1440]){
    await page.setViewportSize({width,height:820});await noScroll();
  }
  assert.equal(requests.length,allowed.length);assert.deepEqual(errors,[]);
  console.log('PASS',mobile?'HTTP 390':'file 1366','language, PNG bytes, comparison, drag, fail closed, no extra requests, 320–1440 px');
  await page.close();
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    await verify(browser,pathToFileURL(path.resolve(root,'halo/index.html')).href+'?lang=nl',false);
    await verify(browser,'http://127.0.0.1:'+server.address().port+'/halo/index.html?lang=nl',true);
  }finally{server.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
