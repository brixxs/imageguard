/* node tests/perception-auto.cjs [private screenshot folder]
 * Scripted UI checks. Never include these responses in observer data.
 */
'use strict';
const fs=require('node:fs/promises'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),shots=process.argv[2];
const names=['case','espresso','radio','trainer'];
const folder='research/auto/captures/';
async function run(browser,local,set){
  const mode=set==='auto'?'shape':'spread';
  const label=set==='auto'?(local?'Op vorm · max. 5':'By shape · cap 5'):(local?'Spreiding · max. 5':'Spread · cap 5');
  const pngs=names.flatMap(id=>['clean',mode].map(v=>folder+id+'-'+v+'.png'));
  const allowed=['perception/index.html','perception/perception.js','perception/perception.css',...pngs];
  const base=local?pathToFileURL(root+path.sep).href:'http://localhost:41371/';
  const p=await browser.newPage({viewport:local?{width:320,height:780}:{width:1366,height:900},
    deviceScaleFactor:local?2:1,hasTouch:true,acceptDownloads:true});
  p.setDefaultTimeout(12000);
  const errors=[],requested=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('request',req=>{
    const url=req.url(),relative=url.slice(base.length).split('?')[0];
    if(!url.startsWith(base)||req.method()!=='GET'||!allowed.includes(relative))errors.push(url);
    if(url.endsWith('.png'))requested.push(relative);
  });
  // Exercise an HTTP origin while keeping every request on this machine.
  await p.route(/^https?:/,route=>{
    const url=route.request().url(),relative=url.slice(base.length).split('?')[0];
    if(local||!url.startsWith(base)||!allowed.includes(relative))return route.abort();
    return route.fulfill({path:path.join(root,relative)});
  });
  await p.addInitScript(()=>{
    window.draws=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
      window.draws.push(image.src.split('/').pop());
      return draw.call(this,image,...rest);
    };
  });
  async function capture(label){
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+label);
    if(shots)await p.screenshot({path:path.join(shots,set+'-'+(local?'mobile':'desktop')+'-'+label+'.png'),fullPage:true});
  }
  try{
    const lang=local?'nl':'en';
    await p.goto(base+'perception/index.html?lang='+lang+'&set='+set+'&task=match');
    await p.locator('#trial').waitFor();
    assert.equal(await p.locator('html').getAttribute('lang'),lang);
    assert.equal(await p.locator('[aria-current=page]').getAttribute('data-set'),set);
    assert.equal(await p.textContent('[aria-current=page]'),label);
    assert.match(await p.textContent('#help'),local?/256 gebieden.*hooguit 5 niveaus/:/256 areas.*5 levels/);
    assert.match(await p.textContent('#missing'),/research\/auto\/captures/);
    assert(await p.locator('#taskLink').isHidden());
    assert(!/-(clean|shape|spread)\.png/.test(await p.content()));
    await capture('trial');
    const order=[];
    for(let i=0;i<4;i++){
      const [a,b,x,y]=await p.evaluate(()=>window.draws.slice(-4));
      const object=a.split('-')[0];
      assert.deepEqual([a,b].sort(),[object+'-clean.png',object+'-'+mode+'.png']);
      assert([a,b].includes(x));assert.equal(x,y);
      const edited=a.endsWith('-'+mode+'.png')?'A':'B',match=x===a?'A':'B';
      const chosen=i%2===0?match:match==='A'?'B':'A';
      order.push({object,edited,chosen,match});
      assert(await p.locator('#next').isDisabled());
      assert(await p.locator('[data-choice=A]').isDisabled());
      assert.equal(await p.locator('#rows tr').count(),0);
      await p.locator('#toggleX').tap();
      assert.equal(await p.locator('[aria-label=X]:visible').count(),2);
      assert(await p.locator('[data-choice=B]').isDisabled());
      // file: canvas readback is restricted. On HTTP compare actual decoded pixels.
      if(!local){
        const {equal,maxDelta}=await p.evaluate(match=>{
          const rgba=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const [a,b]=['A','B'].map(id=>rgba(document.querySelector('canvas[aria-label='+id+']')));
          const target=match==='A'?a:b;
          const equal=[...document.querySelectorAll('canvas[aria-label=X]')].every(c=>rgba(c).every((v,k)=>v===target[k]));
          let maxDelta=0;
          for(let k=0;k<a.length;k++)maxDelta=Math.max(maxDelta,Math.abs(a[k]-b[k]));
          return {equal,maxDelta};
        },match);
        assert(equal);assert(maxDelta>0&&maxDelta<=5,object+' exceeds source cap or has no changes');
      }
      if(i===1){
        await p.locator('#native').click();
        await p.locator('[data-lang='+(local?'en':'nl')+']').click();
        await p.locator('[data-lang='+lang+']').click();
        assert.equal(await p.locator('#toggleX').getAttribute('aria-pressed'),'true');
        assert.equal(new URL(p.url()).searchParams.get('set'),set);
        assert.equal(await p.textContent('#activeSet'),label);
        await p.locator('#fit').click();
      }
      await p.locator('#toggleX').tap();
      await p.locator('[data-choice='+chosen+']').tap();
      await p.locator('[data-level=guess]').tap();
      await p.locator('#next').tap();
    }
    await p.locator('#result').waitFor();
    assert.match(await p.textContent('#limits'),local?/bewijst niet/:/cannot establish/);
    assert.equal(await p.locator('#rows td[data-hit=true]').count(),2);
    assert.equal(await p.textContent('#resultSet'),label+' · ABX');
    await capture('result');
    const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#save').click()]);
    const data=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    await download.delete();
    assert.equal(data.set,set);assert.equal(data.mode,mode);assert.equal(data.task,'match');
    assert.equal(data.selection,'automatic');assert.equal(data.sourceRGBChannelCap,5);assert.equal(data.sitesPerObject,256);
    assert.equal(data.assets,folder+'{object}-{clean,'+mode+'}.png');
    assert.equal(data.score.viewers,1);assert.equal(data.score.objects,4);
    assert.equal(data.score.correct,2);assert.equal(data.score.chanceOfAtLeastThisManyCorrectUnderGuessing,11/16);
    assert.deepEqual(order.map(x=>x.object).sort(),names);
    assert.deepEqual(data.answers.map(({object,edited,chosen,match})=>({object,edited,chosen,match})),order);
    assert.deepEqual(data.answers.map(a=>a.referenceViews),[1,1,1,1]);
    assert.deepEqual(data.answers[1].referenceViewModesUsed,['fit','native']);
    assert.deepEqual(requested.sort(),pngs);
    if(!local){
      // A single wrong-sized input must stop the session, even if the remaining seven load.
      await p.route(base+folder+'radio-'+mode+'.png',route=>route.fulfill({path:path.join(root,'assets/radio.png')}));
      await p.reload();
      await p.locator('#failure').waitFor();
      assert(await p.locator('#trial').isHidden());
      await p.locator('[data-lang=nl]').click();
      assert.match(await p.textContent('#missing'),/acht PNG-bestanden.*research\/auto\/captures/);
    }
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const set of ['auto','spread']){
      await run(browser,true,set);
      await run(browser,false,set);
    }
    console.log('PASS shape and spread ABX. Eight Chrome screenshot pairs, automatic selection, source cap 5, X pixel match, NL/EN, mobile and desktop, file and intercepted HTTP, local JSON.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
