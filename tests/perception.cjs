/* Browser QA, not participant data. The test only reads the draw sequence to
 * exercise every possible score. It never replaces the random number source.
 * node tests/perception.cjs [optional-existing-screenshot-directory]
 */
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const target = pathToFileURL(path.resolve(__dirname,'../perception/index.html')).href;
const names = ['case','espresso','radio','trainer'];
const assets = set => names.flatMap(id=>['clean',set].map(v=>id+'-'+v+'.png')).sort();
const levels = ['guess','unsure','sure','guess'];
const destination = process.argv[2];
const errors = [];

async function check(browser,total,locale,width,height,dpr,set='guard',match=false) {
  const variant=set==='contour'?'medium':set==='field'?'quiet':set;
  const folder=set==='contour'?'research/contour/captures/':set==='field'?'research/field/captures/':'research/prevention/captures/';
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:width<600});
  page.setDefaultTimeout(7500);
  const downloads = [], requests = [];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('download',d=>downloads.push(d));
  page.on('request',req=>{
    const url=req.url();
    if(/^https?:/.test(url))errors.push(url);
    if(url.endsWith('.png'))requests.push(url.split('/').pop());
  });
  // This Playwright-only observer records which file was actually drawn in A
  // and B. The application has no test mode or public answer getter.
  await page.addInitScript(()=>{
    window.qaDraws = [];
    const base=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      window.qaDraws.push(image.src.split('/').pop());
      return base.call(this,image,...args);
    };
  });
  try {
    const url=new URL(target);
    if(locale==='nl')url.searchParams.set('lang','nl');
    if(set!=='guard')url.searchParams.set('set',set);
    if(match)url.searchParams.set('task','match');
    await page.goto(url.href);
    await page.locator('#trial').waitFor();
    assert.deepEqual(requests.sort(),assets(variant));
    assert.equal(await page.locator('#sets [aria-current=page]').getAttribute('data-set'),set);
    assert.equal(await page.locator('html').getAttribute('lang'),locale);
    assert.equal(await page.locator('img').count(),0);
    assert.equal(await page.locator('canvas').count(),match?4:2);
    assert.equal(await page.locator('#abx').isVisible(),match);
    assert(await page.locator('#taskLink').isVisible());
    assert(!/-(clean|guard|pinpoint|quiet|medium)\.png/.test(await page.content()));
    if(set==='field'||set==='contour'){
      const other=new URL(await page.locator('#taskLink').getAttribute('href'));
      assert.equal(other.searchParams.get('set'),set);
      assert.equal(other.searchParams.get('task'),match?null:'match');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const shot=async label=>{
      if(!destination) return;
      await page.screenshot({path:path.join(destination,'perception-'+(match?'abx-':'')+(set==='guard'?'':set+'-')+label+'.png'),fullPage:true});
    };
    if(match || total===4 || total===2) await shot(width<600?'mobile':'desktop');
    const order=[];
    for(let i=0;i<4;i++){
      assert(await page.locator('#next').isDisabled());
      assert.equal(await page.locator('#sets').isVisible(),i===0);
      assert.equal(await page.locator('#rows tr').count(),0);
      assert.equal(await page.locator('#result').isVisible(),false);
      const recent=()=>page.evaluate(match=>window.qaDraws.slice(match?-4:-2),match);
      const allDraws=await recent();
      const draws=allDraws.slice(0,2);
      const object=draws[0].split('-')[0];
      assert.deepEqual([...draws].sort(),[object+'-clean.png',object+'-'+variant+'.png']);
      const edited=draws[0].endsWith('-'+variant+'.png')?'A':'B';
      const key=match?(allDraws[2]===draws[0]?'A':'B'):edited;
      const chosen=i<total ? key : (key==='A'?'B':'A');
      order.push({object,edited,chosen,...(match?{match:key}:{})});
      const toggle=async()=>{
        if(width<600) await page.locator('#toggleX').tap();
        else await page.keyboard.press('x');
      };
      if(match){
        assert.equal(allDraws[2],allDraws[3]);
        assert(draws.includes(allDraws[2]));
        assert(await page.locator('[data-choice=A]').isDisabled());
        await page.keyboard.press('a');await page.keyboard.press('2');
        assert.equal(await page.locator('[data-choice][aria-pressed=true],[data-level][aria-pressed=true]').count(),0);
        assert(await page.locator('#next').isDisabled());
        // Chrome protects file:// canvases from getImageData. Compare the
        // displayed pixels of the matching panel before and after toggling,
        // excluding the rounded frame. Check source identities above as well.
        const panel=page.locator('.window').nth(key==='A'?0:1);
        const rendered=async()=>{
          const box=await panel.boundingBox();
          return page.screenshot({clip:{x:box.x+16,y:box.y+16,width:box.width-32,height:box.height-32}});
        };
        const expected=await rendered();
        const before=await page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(c=>c.getBoundingClientRect().width));
        await toggle();
        assert(expected.equals(await rendered()),'Displayed X does not match the selected reference');
        assert.equal(await page.locator('canvas[aria-label=X]:visible').count(),2);
        assert.deepEqual(await page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(c=>c.getBoundingClientRect().width)),before);
        assert.equal(await page.locator('#toggleX').getAttribute('aria-pressed'),'true');
        assert(await page.locator('#next').isDisabled());
        if(i===0)await shot(width<600?'mobile-reference':'reference');
        if(i!==0)await toggle();
      }
      if(i===0) {
        await page.locator('#native').click();
        const sizes=await page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(c=>c.getBoundingClientRect().width*devicePixelRatio));
        assert(sizes.every(n=>Math.abs(n-640)<.1),'native size '+sizes.join(','));
        if(await page.locator('#pair.pan').count()) {
          const box=await page.locator('.window').first().boundingBox();
          const x=box.x+box.width/2,y=box.y+box.height/2;
          await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+24,y+18,{steps:5});await page.mouse.up();
          const shifts=await page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).transform));
          assert.equal(shifts[0],shifts[1]);
          assert(!['none','matrix(1, 0, 0, 1, 0, 0)'].includes(shifts[0]));
          assert.equal(await page.locator('[data-choice][aria-pressed=true]').count(),0);
        }
        if(match) {
          const geometry=()=>page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(c=>[c.getBoundingClientRect().width,getComputedStyle(c).transform]));
          const shown=await geometry();
          await toggle();
          assert.deepEqual(await geometry(),shown);
        }
        await page.locator('#fit').click();
      }
      const choice=page.locator('[data-choice="'+chosen+'"]');
      if(width<600) await choice.tap();else await choice.click();
      assert(await page.locator('#next').isDisabled());
      await page.locator('[data-level="'+levels[i]+'"]').click();
      if(i===1){
        await page.locator('[data-lang="'+(locale==='en'?'nl':'en')+'"]').click();
        assert.equal(await choice.getAttribute('aria-pressed'),'true');
        await page.locator('[data-lang="'+locale+'"]').click();
        const q=new URL(page.url()).searchParams;
        assert.equal(q.get('task'),match?'match':null);
        assert.equal(q.get('set')||'guard',set);
        assert.equal(q.get('lang')||'en',locale);
        assert.deepEqual(await recent(),allDraws);
      }
      if(match && i===2){
        await toggle();
        assert(await page.locator('#next').isDisabled());
        await page.keyboard.press(chosen==='A'?'b':'a');
        await toggle();
        assert.equal(await choice.getAttribute('aria-pressed'),'true');
      }
      await page.locator('#next').click();
    }
    await page.locator('#result').waitFor();
    assert.equal(await page.locator('#rows tr').count(),4);
    assert.deepEqual(order.map(x=>x.object).sort(),names);
    assert.equal(downloads.length,0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(match || total===4 || total===2)await shot(width<600?'mobile-result':'result');
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
    assert.equal(download.suggestedFilename(),match?'imageguard-abx.json':'imageguard-visibility.json');
    const data=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    await download.delete();
    assert.equal(data.set,set);
    assert.equal(data.assets,folder+'{object}-{clean,'+variant+'}.png');
    assert.equal(data.score.viewers,1);assert.equal(data.score.objects,4);
    assert.equal(data.score.guesses,2);assert.equal(data.score.correct,total);
    assert.equal(data.score.chanceOfAtLeastThisManyCorrectUnderGuessing,[1,15/16,11/16,5/16,1/16][total]);
    assert.deepEqual(data.answers.map(({object,edited,chosen,match:side})=>({object,edited,chosen,...(match?{match:side}:{})})),order);
    if(match) {
      assert.equal(data.format,'brixxs-imageguard-visibility-v2');
      assert.equal(data.task,'match');
      assert.match(data.protocol,/ABX/);
      assert.deepEqual(data.answers.map(a=>a.referenceViews),[1,1,2,1]);
      assert.deepEqual(data.answers[0].referenceViewModesUsed,['fit','native']);
      assert.deepEqual(data.answers.map(a=>a.correctAnswer),order.map(a=>a.match));
      assert.deepEqual(data.answers.map(a=>a.correct),order.map(a=>a.chosen===a.match));
      assert.deepEqual(await page.locator('#rows td:nth-child(3)').allTextContents(),order.map(a=>a.match));
      assert.equal(await page.locator('#rows td[data-hit=true]').count(),total);
      assert.match(await page.textContent('#summary'),new RegExp('^'+total+' '));
    } else assert.equal(data.format,'brixxs-imageguard-visibility-v1');
    assert.deepEqual(data.answers.map(x=>x.confidence),levels);
    assert.deepEqual(data.answers[0].viewModesUsed,['fit','native']);
    assert(!JSON.stringify(data).includes('file:'));
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(browser,4,'en',1366,850,1);
    await check(browser,3,'nl',1024,768,1.25);
    await check(browser,2,'nl',390,844,2);
    await check(browser,1,'en',320,760,3);
    await check(browser,0,'en',768,1024,2);
    await check(browser,4,'en',1366,850,1,'pinpoint');
    await check(browser,2,'nl',390,844,2,'pinpoint');
    await check(browser,2,'en',1366,850,1,'pinpoint',true);
    await check(browser,3,'nl',320,760,2,'pinpoint',true);
    await check(browser,2,'en',1366,850,1,'contour',true);
    await check(browser,3,'nl',320,760,2,'contour',true);
    await check(browser,2,'nl',390,844,2,'contour');
    await check(browser,2,'en',1366,850,1,'field',true);
    await check(browser,3,'nl',320,760,2,'field',true);
    await check(browser,2,'nl',390,844,2,'field');
    const p=await browser.newPage({viewport:{width:320,height:780}});
    p.setDefaultTimeout(7500);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
    await p.goto(target);
    await p.locator('[data-lang=nl]').click();
    for (const set of ['pinpoint','guard']) {
      await p.locator('[data-set="'+set+'"]').click();
      await p.locator('#sets [aria-current=page][data-set="'+set+'"]').waitFor();
      assert.equal(new URL(p.url()).searchParams.get('lang'),'nl');
      assert.equal(new URL(p.url()).searchParams.get('set')||'guard',set);
      assert.equal(await p.locator('html').getAttribute('lang'),'nl');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    await p.locator('#taskLink').click();
    await p.locator('#toggleX').waitFor();
    assert.equal(new URL(p.url()).searchParams.get('task'),'match');
    assert.equal(new URL(p.url()).searchParams.get('set'),'pinpoint');
    assert.equal(new URL(p.url()).searchParams.get('lang'),'nl');
    await p.locator('[data-set=guard]').click();
    await p.locator('#sets [aria-current=page][data-set=guard]').waitFor();
    assert.equal(new URL(p.url()).searchParams.get('task'),'match');
    await p.close();
    assert.deepEqual(errors,[]);
    console.log('Visibility UI passed. Four sets, eight PNGs each, shuffled labels, 0–4 score branches, ABX reference pixels and scoring, language and set switching, touch and desktop, 1:1 at DPR 1/1.25/2/3, JSON export. No HTTP requests. Automated checks only.');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
