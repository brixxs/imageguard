/* Integration test for the optional local Python service and source-assisted workflow. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process'), {createInterface}=require('node:readline');
const dir=path.resolve(process.argv[2]||'.lab/test');fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 const lab=spawn('./Start ImageGuard Lab.command',['--no-browser'],{stdio:['ignore','pipe','inherit']});
 try{
   const addr=await new Promise((ok,fail)=>{
    const t=setTimeout(()=>fail(Error('Lab unavailable')),15000);
    createInterface({input:lab.stdout}).on('line',line=>{if(line.startsWith('http://127.0.0.1:')){clearTimeout(t);ok(line)}});
   });
   const p=await b.newPage({viewport:{width:1250,height:855}});p.setDefaultTimeout(45000);
   const errors=[],external=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(addr).origin)external.push(req.resourceType())});
   await p.goto(addr);
   assert.match(await p.title(),/ImageGuard/);
   await p.setInputFiles('#source','research/holdout/clean-960.png');
   await p.setInputFiles('#marked','research/holdout/seal-960.png');
   await p.setInputFiles('#candidate','research/outputs/K.png');
   await p.click('#run');
   await p.waitForFunction(()=>!document.querySelector('#run').disabled);
   const outcome=await p.innerText('#result');
   console.log(outcome);assert.match(outcome,/Patrooncorrelatie/);
   await p.screenshot({path:path.join(dir,'lab.png'),fullPage:true});
   await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.click('#fit');await p.setInputFiles('#source','assets/radio.png');
   await p.click('#run');await p.waitForFunction(()=>!document.querySelector('#run').disabled);
   const res=await p.innerText('#result'); console.log(res);assert.match(res,/Textuur gereed/);
   const [down]=await Promise.all([p.waitForEvent('download'),p.locator('#go').click()]);
   assert.equal(fs.statSync(await down.path()).size,3145728);
   assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
 }finally{lab.kill('SIGINT');await b.close()}
})().catch(err=>{console.error(err.message.replace(/http:\/\/127[^\s]+/g,'localhost'));process.exitCode=1;});
