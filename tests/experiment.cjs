const path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright'), {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:1390,height:855}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(!r.ok()) errors.push([r.status(),r.url()]);});
  await p.goto(process.env.STUDY_URL || pathToFileURL(path.resolve(__dirname,'../experiment/index.html')).href);
  for(const [i,outcome] of ['Edition 05','Edition 14','Edition 10','Inconclusive'].entries()){
   await p.locator('#objects button').nth(i).click();
   for(const [selector,verdict] of [['#mark',outcome],['#clean','Inconclusive']]){
    await p.click(selector);
    await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
    assert.equal(await p.textContent('#verdict'),verdict);
    assert.equal(await p.locator('.barplot').count(),16);
    if(!i && selector==='#mark' && process.argv[2])await p.screenshot({path:path.join(process.argv[2],'study.png'),fullPage:true});
   }
  }
  await p.click('#mark');
  for(const w of [320,375,500,700,780,800,860,1101,1366]){
    await p.setViewportSize({width:w,height:820});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+w);
    if(w===375 && process.argv[2])await p.screenshot({path:path.join(process.argv[2],'study-mobile.png'),fullPage:true});
  }
  assert.deepEqual(errors,[]);
  console.log('Experiment passed. All eight image pairs, scores and controls.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
