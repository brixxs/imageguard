/* node tests/field-gallery.cjs [private screenshot folder]
 * FIELD_URL may point to a served copy of research/field/ or index.html.
 */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=new URL(process.env.FIELD_URL||pathToFileURL(path.resolve(__dirname,'../research/field/index.html')).href);
const destination=process.argv[2];
const products=['radio','case','trainer','espresso'];
const modes=['quiet','placebo','full'];
const services=['openai','gemini'];
const fmt=x=>Number.isFinite(x)?x.toFixed(3):'—';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const issues=[];
  try{
    const p=await browser.newPage({viewport:{width:1366,height:900},hasTouch:true});
    p.setDefaultTimeout(7500);
    p.on('pageerror',err=>issues.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text());});
    p.on('request',req=>{
      const u=new URL(req.url());
      if(/^https?:$/.test(u.protocol)&&u.origin!==target.origin)issues.push('External request '+u.origin);
    });
    const url=new URL(target);
    url.search='?lang=en&object=radio&mode=quiet&view=in&service=openai';
    await p.goto(url.href);
    const rows=await p.evaluate(()=>window.FIELD_DATA?.rows);
    assert(Array.isArray(rows),'Include data.js with FIELD_DATA.rows in the gallery');
    const lookup=(s,o,m)=>rows.find(r=>r.service===s && r.object===o && r.mode===m);
    const image=async(i,file)=>{
      const frame=p.locator('#frame'+i),link=p.locator('#file'+i);
      if(!file){
        assert(await frame.isDisabled());
        assert.equal(await link.getAttribute('href'),null);
        assert.equal(await p.locator('#zoom'+i).evaluate(c=>c.width),0);
        assert(await frame.textContent());
        return;
      }
      await p.waitForSelector('#frame'+i+':enabled');
      assert.equal(await link.getAttribute('href'),file);
      assert.equal(await p.locator('#image'+i).getAttribute('src'),file);
      assert(await p.locator('#zoom'+i).evaluate(c=>c.width>0 && c.height>0));
      assert(await p.locator('#frame'+i+' i').isVisible());
    };
    const capture=async name=>{
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
      if(destination)await p.screenshot({path:path.join(destination,'field-gallery-'+name+'.png'),fullPage:true});
    };
    const output=async(s,o,m)=>{
      const pair=[lookup(s,o,'clean'),lookup(s,o,m)];
      for(const [i,row] of pair.entries()){
        await image(i,row?.output);
        assert.equal(await p.textContent('#edge'+i),fmt(row?.edge));
        for(const [j,key] of ['first','second'].entries()){
          const n=row?.features?.[j];
          assert.equal(await p.textContent('#'+key+i),Number.isInteger(n)?n+' / 6':'—');
        }
      }
      const valid=pair.every(r=>Number.isFinite(r?.edge));
      const d=valid?Math.round((pair[1].edge-pair[0].edge)*1000)/1000:NaN;
      assert.equal(await p.textContent('#delta'),(d>0?'+':'')+fmt(d));
      assert.equal(Boolean(await p.textContent('#quality')),pair.some(r=>r?.edge===null));
      const expected=!pair.every(Boolean)?'Incomplete':typeof pair[1].major!=='boolean'?'not scored':
        pair[1].major?'threshold met':'threshold not met';
      assert((await p.textContent('#verdict')).includes(expected));
    };
    for(const s of services){
      const quiet=products.map(o=>lookup(s,o,'clean')&&lookup(s,o,'quiet')).filter(r=>typeof r?.major==='boolean');
      const failures=quiet.filter(r=>r.major).length;
      assert.equal(await p.textContent('#'+s+'Score'),quiet.length?failures+' / '+quiet.length:'—');
    }
    await image(0,'captures/radio-clean.png');await image(1,'captures/radio-quiet.png');
    await capture('inputs');
    const marker=async i=>p.locator('#frame'+i+' i').getAttribute('style');
    const original=await marker(0);
    await p.locator('#zoom').fill('6');
    assert.equal(await p.textContent('#factor'),'6×');
    assert.notEqual(await marker(0),original);
    await p.locator('#frame0').press('ArrowRight');
    assert.equal(await marker(0),await marker(1));
    await p.locator('#linked').uncheck();
    const still=await marker(1);
    await p.locator('#frame0').tap({position:{x:52,y:81}});
    assert.equal(await marker(1),still);assert.notEqual(await marker(0),still);
    await p.locator('#linked').check();
    assert.equal(await marker(0),await marker(1));
    await p.locator('#reset').click();assert.equal(await marker(0),original);
    for(const o of products){
      await p.locator('[data-object='+o+']').click();
      for(const mode of modes){
        await p.locator('#mode').selectOption(mode);
        await image(0,'captures/'+o+'-clean.png');
        await image(1,'captures/'+o+'-'+mode+'.png');
      }
    }
    await p.locator('[data-view=out]').click();
    for(const s of services){
      await p.locator('[data-service='+s+']').click();
      for(const o of products){
        await p.locator('[data-object='+o+']').click();
        for(const m of modes){
          await p.locator('#mode').selectOption(m);
          await output(s,o,m);
          if(o==='radio'&&m==='quiet')await capture(s);
        }
      }
    }
    await p.setViewportSize({width:320,height:780});
    await p.locator('[data-lang=nl]').tap();
    assert.equal(await p.locator('html').getAttribute('lang'),'nl');
    assert.equal(await p.locator('#mode').inputValue(),'full');
    assert.equal(await p.locator('#blind').getAttribute('href'),'../../perception/index.html?set=field&task=match&lang=nl');
    assert.equal(await p.locator('[data-service=gemini]').getAttribute('aria-pressed'),'true');
    await p.locator('[data-view=in]').tap();
    await image(1,'captures/espresso-full.png');
    await capture('mobile');
    await p.locator('[data-lang=en]').tap();
    assert.equal(await p.locator('#blind').getAttribute('href'),'../../perception/index.html?set=field&task=match');
    assert.deepEqual(issues,[]);
    console.log('PASS',browser.version(),rows.length,'rows, all product, tool and treatment combinations, aligned F1, reviewer counts, paired failures, linked zoom and NL/EN');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
