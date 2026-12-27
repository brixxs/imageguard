/* UI automation checks, no viewer data. Optional STUDY_URL points to .../research/contour/. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'research/contour');
const target=new URL(process.env.STUDY_URL||pathToFileURL(path.join(folder,'index.html')).href);
const meta=require('../research/contour/targets.json');
const proof=require('../research/contour/ambiguity.json');
assert.equal(proof.rows.reduce((n,r)=>n+r.moved,0),1718);
for(const row of proof.rows){
  assert(row.processedPNGEqual&&row.processedRGBAEqual);
  assert(row.details.every(t=>t.moved>0));
  const sizes=Object.values(row).find(z=>z&&z[320]&&z[640]&&z[960]);
  assert(sizes);
  for(const s of Object.values(sizes))assert(s.afterEqual&&s.before.changed>0&&s.matchesStudySource&&s.matchesStudyMedium);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:940}});
  const failures=[];
  p.setDefaultTimeout(45000);
  p.on('pageerror',e=>failures.push(e.message));
  p.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url());});
  p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==target.origin)failures.push(r.url());});
  const u=new URL(target);
  u.search='?lang=nl&object=trainer&detail=sole';
  await p.goto(u.href);
  const loaded=async n=>{
    await p.locator('figure[data-ready=true]').nth(n-1).waitFor();
    assert.equal(await p.locator('figure').count(),n);
    assert(await p.locator('#error').isHidden());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await loaded(3);
  assert(await p.evaluate(()=>[...document.querySelectorAll('figure')].every(f=>{const box=x=>f.querySelector(x).getBoundingClientRect();return box('canvas').y>=box('img').bottom-1&&box('.score').bottom<=f.getBoundingClientRect().bottom+1;})));
  assert.equal(await p.locator('#targets button[aria-pressed=true]').textContent(),meta.trainer[3].nl);
  if(process.argv[2])await p.screenshot({path:path.join(process.argv[2],'study-nl.png'),fullPage:true});
  for(const obj of Object.keys(meta)){
    await p.locator('[data-object='+obj+']').click();
    for(const mode of ['shots','new','repeat','base','g1','g2','g3']){
       await p.selectOption('#series',mode);
       await loaded(mode==='shots'?2:3);
       assert.equal(await p.locator('figure .score').filter({hasText:'AI'}).count(),mode==='shots'?0:2);
    }
    await p.selectOption('#series','new');
    for(let i=0;i<4;i++){
      await p.locator('#targets button').nth(i).click();
      await loaded(3);
      assert.equal(await p.locator('#targets button[aria-pressed=true]').textContent(),meta[obj][i].nl);
    }
  }
  await p.setViewportSize({width:320,height:780});
  await p.locator('[data-lang=en]').click();
  await p.locator('html[lang=en]').waitFor();
  await loaded(3);
  await p.selectOption('#series','shots');await loaded(2);
  if(process.argv[2])await p.screenshot({path:path.join(process.argv[2],'study-mobile.png'),fullPage:true});
  assert.deepEqual(failures,[]);
  console.log('PASS gallery, all products and 16 details, 7 comparisons, NL/EN, mobile and desktop, archived data and source proof.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
