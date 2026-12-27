/* Run node tests/field-ui.cjs [existing private screenshot directory]. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=pathToFileURL(path.resolve(__dirname,'../field/index.html')).href;
const output=process.argv[2];
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const failures=[];
  try{
    const open=async(width,height,touch=false)=>{
      const p=await browser.newPage({viewport:{width,height},hasTouch:touch,acceptDownloads:true});
      p.setDefaultTimeout(9000);
      p.on('pageerror',e=>failures.push(e.message));
      p.on('console',m=>{if(['warning','error'].includes(m.type()))failures.push(m.text());});
      p.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url());});
      await p.goto(target+(touch?'?lang=nl':''));
      await p.waitForSelector('#save:enabled');
      return p;
    };
    const done=p=>p.waitForSelector('#workspace[aria-busy=false]');
    const capture=async(p,label)=>{
      await done(p);
      if(output)await p.screenshot({fullPage:true,path:path.join(output,'field-'+label+'.png')});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+label);
    };
    // Re-render the source at its native dimensions. An active difference
    // map, selection indicator or loupe must never reach the downloaded PNG.
    const save=async(p,mode,count)=>{
      await p.locator('[data-view=source]').click();
      const expected=await p.evaluate(({mode,count})=>{
        const src=document.querySelector('#photo canvas');
        const result=IGField.apply(src,{mode,count});
        const data=result.canvas.getContext('2d').getImageData(0,0,src.width,src.height).data;
        window.expectedPixels=data;
        return [result.count,result.excluded,result.changed,result.maxDelta];
      },{mode,count});
      const stats=await p.locator('dd').evaluateAll(nodes=>nodes.map(el=>Number(el.textContent.split(' / ')[0].replace(/[,.]/g,''))));
      assert.deepEqual(stats,expected);
      assert(stats[0]<=count && stats[0]>0 && stats[2]>0 && stats[2]<=stats[1]);
      if(mode!=='full')assert(stats[3]<=12);
      await p.locator('[data-view=changes]').click();
      const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#save').click()]);
      assert.equal(d.suggestedFilename(),'imageguard-field-'+mode+'.png');
      const bytes=await fs.readFile(await d.path());
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert(!bytes.includes(Buffer.from('radio.png')));
      assert.equal(bytes.subarray(-12).toString('hex'),'0000000049454e44ae426082');
      assert(await p.evaluate(async url=>{
        const image=new Image();image.src=url;await image.decode();
        const c=document.createElement('canvas');
        c.width=image.naturalWidth;c.height=image.naturalHeight;
        const map=document.querySelector('#photo canvas');
        if(map.width!==c.width||map.height!==c.height)return false;
        const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
        const dst=ctx.getImageData(0,0,c.width,c.height).data;
        return dst.length===window.expectedPixels.length && dst.every((v,k)=>v===window.expectedPixels[k]);
      },'data:image/png;base64,'+bytes.toString('base64')));
      await d.delete();
    };
    const p=await open(1400,950);
    assert(await p.isVisible('[data-mode=quiet][aria-pressed=true]'));
    assert.equal(await p.textContent('#count'),'512');
    assert.match(await p.textContent('#check'),/identical output/);
    await capture(p,'desktop');
    await save(p,'quiet',512);
    const loupe=()=>p.locator('#before').evaluate(c=>c.toDataURL());
    const old=await loupe();
    await p.locator('#jump').click();
    assert.notEqual(await loupe(),old);
    const marker=await p.locator('#marker').boundingBox();
    await p.locator('#board').press('ArrowRight');
    assert((await p.locator('#marker').boundingBox()).x>marker.x);
    for(const [mode,count] of [['full',1024],['placebo',128],['quiet',256]]){
      await p.locator('[data-mode='+mode+']').click();
      await p.locator('[data-count="'+count+'"]').click();await done(p);
      await save(p,mode,count);
    }
    await p.locator('[data-lang=nl]').click();
    assert.equal(await p.locator('html').getAttribute('lang'),'nl');
    assert.equal(await p.locator('#abx').getAttribute('href'),'../perception/index.html?set=field&task=match&lang=nl');
    assert.equal(await p.textContent('#count'),'256');
    await p.setViewportSize({width:800,height:1000});await capture(p,'tablet');
    // Simulate a failed independent audit. A previous preview must not remain exportable.
    await p.evaluate(()=>{
      const api=window.real=window.IGField;
      window.IGField={apply:(c,settings)=>({...api.apply(c,settings),verified:false})};
    });
    await p.locator('[data-mode=full]').click();await done(p);
    assert(await p.isDisabled('#save'));assert.match(await p.textContent('#check'),/geblokkeerd/);
    await p.evaluate(()=>{window.IGField=window.real;});
    const upload=async(w,h,kind)=>{
      const data=await p.evaluate(({w,h,kind})=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#ffae73';ctx.fillRect(0,0,w,h);
        if(kind==='alpha')ctx.clearRect(0,0,1,1);
        if(kind==='lines'){
          ctx.fillStyle='#0f452e';
          for(let x=0;x<w;x+=5)ctx.fillRect(x,0,2,h);
        }
        return c.toDataURL().split(',')[1];
      },{w,h,kind});
      await p.setInputFiles('#file',{name:'sample.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
      await done(p);
    };
    await upload(127,73,'lines');await save(p,'full',256);
    await upload(96,128,'plain');assert(await p.isDisabled('#save'));assert.equal(await p.textContent('#changed'),'0');
    for(const [w,h,kind] of [[5,4,'small'],[94,73,'alpha'],[4097,8,'long'],[2049,2048,'area']]){
      await upload(w,h,kind);
      assert(await p.isVisible('#error'));assert(await p.isDisabled('#save'));
      assert.equal(await p.locator('#after').evaluate(c=>c.width),0);
    }
    await p.locator('#reset').click();await done(p);assert.equal(await p.textContent('#count'),'512');
    await p.close();
    const m=await open(390,844,true);
    await m.locator('[data-view=changes]').tap();
    const at=await m.locator('#marker').boundingBox();
    await m.locator('#board').tap({position:{x:110,y:98}});
    assert.notEqual((await m.locator('#marker').boundingBox()).x,at.x);
    await capture(m,'mobile');
    await m.setViewportSize({width:320,height:740});
    await m.locator('[data-mode=placebo]').tap();await done(m);
    await capture(m,'narrow');
    await m.locator('[data-lang=en]').tap();
    assert.equal(await m.locator('#abx').getAttribute('href'),'../perception/index.html?set=field&task=match');
    assert.deepEqual(failures,[]);
    console.log('PASS',browser.version(),'field editor offline, 3 modes, 4 counts, native PNG pixels, loupes, tablet, touch, NL/EN, validation and failed audit');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
