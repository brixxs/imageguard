/* node tests/perception-shared.cjs [private screenshot folder]
 * Scripted checks of file and HTTP rendering. No participant responses.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),shots=process.argv[2];
const names=['fine-A','fine-B','large-A','large-B'];
const files=[...names,'fine-shared','large-shared'].map(id=>id+'-640.png').sort();
const base='http://localhost:41371/';
async function run(browser,local){
  const page=await browser.newPage({viewport:local?{width:320,height:780}:{width:1366,height:900},
    deviceScaleFactor:local?2:1,hasTouch:true,acceptDownloads:true});
  page.setDefaultTimeout(10000);
  const errors=[],requested=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',req=>{
    const url=req.url();
    if(url.endsWith('.png'))requested.push(url.split('/').pop());
    if(!url.startsWith(local?'file:':base)||req.method()!=='GET')errors.push(url);
  });
  // Fulfil every HTTP request in memory from the local application files.
  await page.route(/^https?:/,async route=>{
    const u=new URL(route.request().url()),rel=u.pathname.slice(1);
    const allowed=['perception/index.html','perception/perception.js','perception/perception.css',
      ...files.map(f=>'research/shared/'+f)];
    if(local||u.origin+'/'!==base||!allowed.includes(rel))return route.abort();
    await route.fulfill({path:path.join(root,rel)});
  });
  await page.addInitScript(()=>{
    window.draws=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(i,...rest){
      window.draws.push(i.src.split('/').pop());
      return draw.call(this,i,...rest);
    };
  });
  const capture=async name=>{
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
    if(shots)await page.screenshot({path:path.join(shots,'shared-'+(local?'mobile':'desktop')+'-'+name+'.png'),fullPage:true});
  };
  try{
    const url=local?pathToFileURL(path.join(root,'perception/index.html')).href:base+'perception/index.html';
    const lang=local?'nl':'en';
    await page.goto(url+'?set=shared&task=match&lang='+lang);
    await page.locator('#trial').waitFor();
    assert.deepEqual(requested.sort(),files);
    assert.equal(await page.locator('[aria-current=page]').getAttribute('data-set'),'shared');
    assert(await page.locator('#taskLink').isHidden());
    assert.match(await page.textContent('#help'),local?/één instrument/:/one instrument/);
    await capture('trial');
    const order=[];
    for(let i=0;i<4;i++){
      const [a,b,x,y]=await page.evaluate(()=>window.draws.slice(-4));
      assert.equal(x,y);assert([a,b].includes(x));
      const edited=a.includes('shared')?'A':'B';
      const object=(edited==='A'?b:a).replace('-640.png','');
      assert(names.includes(object));
      assert.equal(edited==='A'?a:b,object.split('-')[0]+'-shared-640.png');
      const match=x===a?'A':'B';
      const chosen=i<3?match:match==='A'?'B':'A';
      order.push({object,edited,chosen,match});
      assert(await page.locator('#next').isDisabled());
      assert(await page.locator('[data-choice=A]').isDisabled());
      await page.locator('#toggleX').tap();
      assert.equal(await page.locator('[aria-label=X]:visible').count(),2);
      if(!local)assert(await page.evaluate(match=>{
        const src=document.querySelector('canvas[aria-label='+match+']').toDataURL();
        return [...document.querySelectorAll('canvas[aria-label=X]')].every(c=>c.toDataURL()===src);
      },match));
      if(i===1){
        await page.locator('#native').click();
        await page.locator('[data-lang='+(local?'en':'nl')+']').click();
        await page.locator('[data-lang='+lang+']').click();
        assert.equal(await page.locator('#toggleX').getAttribute('aria-pressed'),'true');
        await page.locator('#fit').click();
      }
      await page.locator('#toggleX').tap();
      await page.locator('[data-choice='+chosen+']').tap();
      await page.locator('[data-level=guess]').tap();
      await page.locator('#next').tap();
    }
    await page.locator('#result').waitFor();
    assert.match(await page.textContent('#limits'),local?/onderling afhankelijk/:/dependent/);
    assert.match(await page.textContent('#limits'),local?/onzichtbaarheid/:/invisibility/);
    await capture('result');
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
    const data=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    await download.delete();
    assert.equal(data.set,'shared');assert.equal(data.task,'match');
    assert.equal(data.assets,'research/shared/{fine,large}-{A,B,shared}-640.png');
    assert.equal(data.score.viewers,1);assert.equal(data.score.objects,1);assert.equal(data.score.pairs,4);
    assert.equal(data.score.correct,3);assert.equal(data.score.chanceOfAtLeastThisManyCorrectUnderGuessing,5/16);
    assert.deepEqual(order.map(x=>x.object).sort(),names);
    assert.deepEqual(data.answers.map(({object,edited,chosen,match})=>({object,edited,chosen,match})),order);
    assert.deepEqual(data.answers.map(a=>a.referenceViews),[1,1,1,1]);
    assert.deepEqual(data.answers[1].referenceViewModesUsed,['fit','native']);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await run(browser,true);
    await run(browser,false);
    console.log('PASS shared ABX. Six screenshots, one instrument, four pairs, exact X, NL/EN, mobile and desktop, file and intercepted HTTP, JSON.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
