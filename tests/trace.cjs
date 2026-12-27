'use strict';
const fs=require('node:fs/promises'), assert=require('node:assert/strict');
const path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try {
    const p=await b.newPage({viewport:{width:1380,height:960}});
    p.setDefaultTimeout(10000);
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    const url=process.env.TRACE_URL || pathToFileURL(path.resolve(__dirname,'../trace/index.html')).href;
    p.on('request',req=>{if(/^https?:/.test(req.url()) && !req.url().startsWith(new URL(url).origin+'/'))errors.push(req.url());});
    const start=async suffix=>{await p.goto(url+suffix);await p.locator('#picture canvas').waitFor();};
    const shot=async n=>{if(process.argv[2]) await p.screenshot({path:path.join(process.argv[2],n+'.png'),fullPage:true});};
    const download=async selector=>{
      const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
      return {name:d.suggestedFilename(),buffer:await fs.readFile(await d.path())};
    };
    await start('');await shot('trace');
    assert(await p.evaluate(()=>{
      const rows=IGEditions.bank('000102030405060708090a0b0c0d0e0f');
      for (let j=0;j<16;j++)for(let k=0;k<=j;k++){
        for(let y=0;y<64;y+=4)for(let x=0;x<64;x+=4){
          let s=0;
          for(let n=0;n<16;n++){const i=64*(y+(n>>2))+x+(n&3);s+=rows[k][i]*rows[j][i];}
          if (s!==(k===j?16:0)) return false;
        }
      }
      return true;
    }));
    for (let i=0;i<16;i++){
      await p.locator('#grid button').nth(i).click();
      await p.click('#try');
      assert.equal(await p.textContent('#verdict'),'Edition '+String(i+1).padStart(2,'0'));
      await p.click('#make');
    }
    const png=await download('#png'), key=await download('#save');
    assert.equal(png.name,'imageguard-16.png');
    assert.deepEqual(Object.keys(JSON.parse(key.buffer)),['format','seed']);
    const screenshot=await p.locator('#picture canvas').screenshot();
    await start('?lang=nl');await p.click('#read');
    await p.setInputFiles('#image',{...png,mimeType:'image/png'});
    await p.waitForFunction(()=>document.querySelector('#verdict').textContent==='Geen uitsluitsel');
    await p.setInputFiles('#key',{...key,mimeType:'application/json'});
    await p.waitForFunction(()=>document.querySelector('#verdict').textContent==='Versie 16');
    await p.setInputFiles('#key',{name:'bad.json',buffer:Buffer.from('{}'),mimeType:'application/json'});
    await p.waitForFunction(()=>document.querySelector('#message').textContent.includes('geldige'));
    await p.setInputFiles('#image',path.resolve(__dirname,'../assets/radio.png'));
    await p.waitForFunction(()=>document.querySelector('#verdict').textContent==='Geen uitsluitsel');
    await p.click('#make');
    await p.setInputFiles('#image',path.resolve(__dirname,'../assets/espresso.png'));
    await p.waitForFunction(()=>document.querySelector('#filename').textContent==='espresso.png');
    assert(screenshot.length>10000);
    for(const width of [320,375,430,768,801,992,1440]){
      await p.setViewportSize({width,height:800});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
      if(width===375)await shot('trace-mobile');
    }
    assert.deepEqual(errors,[]);
    console.log('Trace lab passed. 256 blocks, all 16 editions, download, reload, wrong key, clean control, invalid key, image import, NL and mobile.');
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
