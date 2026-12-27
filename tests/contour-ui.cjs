/* node tests/contour-ui.cjs [private screenshot folder]
 * CONTOUR_URL optionally runs the browser tests against a served contour/ folder. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),shots=process.argv[2];
const demo=pathToFileURL(path.join(root,'contour/index.html')).href;
const controls=['radio','case','trainer','espresso'];
const targets=require('../research/contour/targets.json');
const deployed=process.env.CONTOUR_URL;
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  const dir=await fs.mkdtemp(path.join(tmpdir(),'ig-contour-'));
  const errors=[];
  try{
    const open=async(url,width=1366)=>{
      const p=await browser.newPage({viewport:{width,height:900},hasTouch:true,acceptDownloads:true});
      p.setDefaultTimeout(deployed?50000:14000);
      p.on('pageerror',err=>errors.push(err.message));
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      p.on('request',req=>{
        if(/^https?:/.test(req.url())&&(new URL(req.url()).origin!==new URL(url).origin||req.method()!=='GET'))errors.push(req.url());
      });
      await p.goto(url);await p.waitForSelector('#save:enabled');
      return p;
    };
    const screen=async(p,name)=>{
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
      if(shots)await p.screenshot({path:path.join(shots,'contour-'+name+'.png'),fullPage:true});
    };
    const stats=p=>p.locator('dd').evaluateAll(nodes=>nodes.map(el=>Number(el.textContent.split(' / ')[0].replace(/[,.]/g,''))));
    const fallback=await open(demo);
    assert(await fallback.isVisible('#offline'));
    assert(await fallback.isDisabled('[data-example=case]'));
    assert.equal(await fallback.locator('.outline').count(),4);
    await fallback.close();

    // Exercise the real offline ZIP builder in isolation, using no adjacent assets.
    const files=['contour/editor.js','contour/index.html','contour/editor.css','src/contour.js',
      'src/sample.js','field/editor.css','research/contour/targets.js'];
    for(const f of files){
      await fs.mkdir(path.join(dir,path.dirname(f)),{recursive:true});
      await fs.copyFile(path.join(root,f),path.join(dir,f));
    }
    execFileSync(process.execPath,[path.join(root,'tools/contour-offline.cjs'),dir]);
    const url=deployed||pathToFileURL(path.join(dir,'contour/index.html')).href;
    const p=await open(url);
    assert(!await p.isVisible('#offline'));
    await screen(p,'desktop');
    for(const object of controls){
      await p.click('[data-example='+object+']');
      await p.waitForSelector('#save:enabled');
      assert.equal(await p.locator('.region').count(),4);
      assert.equal(await p.isVisible('#overlap'),['trainer','espresso'].includes(object));
      assert.deepEqual(await p.evaluate(o=>IGTargets[o],object),targets[object]);
      const boxes=targets[object].map(t=>t.box.map(z=>Math.round(z*1.6)));
      for(const mode of ['fine','medium','strong','open']){
        await p.click('[data-mode='+mode+']');
        await p.click('[data-view=source]');
        const actual=await stats(p);
        const expected=await p.evaluate(({mode,boxes})=>{
          const src=document.querySelector('#photo canvas');
          const result=IGContour.apply(src,{mode,boxes});
          if(result.maxDelta>IGContour.limits[mode])throw Error('Channel bound');
          window.expected=result.canvas.toDataURL();
          return [result.selected,result.changed,result.maxDelta];
        },{mode,boxes});
        assert.deepEqual(actual,expected);
        await p.click('[data-view=result]');
        assert(await p.evaluate(()=>window.expected===document.querySelector('#photo canvas').toDataURL()));
      }
    }
    // A PNG download must never include the orange map or selection overlays.
    await p.click('[data-view=changes]');
    assert(await p.evaluate(()=>window.expected!==document.querySelector('#photo canvas').toDataURL()));
    const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')]);
    assert.equal(download.suggestedFilename(),'imageguard-contour-open.png');
    const data=await fs.readFile(await download.path());
    assert.equal(data.readUInt32BE(16),1024);assert.equal(data.readUInt32BE(20),1024);
    assert(await p.evaluate(async url=>{
      const img=new Image();img.src=url;await img.decode();
      const c=document.createElement('canvas');c.width=c.height=1024;
      c.getContext('2d').drawImage(img,0,0);
      return c.toDataURL()===window.expected;
    },'data:image/png;base64,'+data.toString('base64')));
    await download.delete();
    await p.click('[data-lang=nl]');
    assert.equal(await p.getAttribute('#abx','href'),'../perception/index.html?set=contour&task=match&lang=nl');
    await p.setViewportSize({width:820,height:990});
    await screen(p,'tablet');
    await p.click('[data-view=boxes]');
    await p.locator('.region input').first().uncheck();
    assert.equal(await p.locator('.outline').count(),3);
    await p.click('#toggle');assert(await p.isDisabled('#save'));
    assert.deepEqual(await stats(p),[0,0,0]);
    await p.click('#toggle');assert(await p.isEnabled('#save'));
    const before=await p.locator('#before').evaluate(c=>c.toDataURL());
    await p.click('#jump');
    assert.notEqual(await p.locator('#before').evaluate(c=>c.toDataURL()),before);
    const marker=await p.locator('#marker').boundingBox();
    await p.locator('#board').press('ArrowRight');
    assert((await p.locator('#marker').boundingBox()).x>marker.x);
    const rect=await p.locator('#board').boundingBox();
    await p.mouse.move(rect.x+20,rect.y+32);await p.mouse.down();
    await p.mouse.move(rect.x+125,rect.y+95,{steps:5});await p.mouse.up();
    assert.equal(await p.locator('.outline').count(),5);
    await p.click('.remove');assert.equal(await p.locator('.outline').count(),4);
    await p.setViewportSize({width:320,height:740});
    await p.locator('[data-example=trainer]').tap();await p.waitForSelector('#save:enabled');
    await p.locator('#board').tap({position:{x:120,y:94}});
    await screen(p,'mobile');
    await p.locator('[data-lang=en]').tap();
    assert.equal(await p.getAttribute('#abx','href'),'../perception/index.html?set=contour&task=match');
    const upload=async size=>{
      const png=await p.evaluate(s=>{
        const c=document.createElement('canvas');c.width=c.height=s;
        const ctx=c.getContext('2d');ctx.fillStyle='#911bec';
        for(let x=1;x<s;x+=3)ctx.fillRect(x,0,1,s);
        return c.toDataURL().split(',')[1];
      },size);
      await p.setInputFiles('#file',{name:'own.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
      await p.waitForSelector('#workspace[aria-busy=false]');
    };
    await upload(222);
    assert(await p.isDisabled('#save'));
    await p.click('summary');await p.fill('#w','224');await p.click('#add');
    assert(await p.isVisible('#error'));assert(await p.isDisabled('#save'));
    await p.fill('#w','155');await p.click('#add');
    assert(await p.isEnabled('#save'));assert.equal(await p.locator('.outline').count(),1);
    await p.click("[data-view=source]");
    assert.deepEqual(await p.locator('#photo canvas').evaluate(c=>[...c.getContext('2d').getImageData(0,0,1,1).data]),[255,255,255,255]);
    await upload(2);assert(await p.isDisabled('#save'));assert(await p.isVisible('#error'));
    assert.equal(await p.locator('#photo canvas').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS',browser.version(),deployed?'served':'offline','4 × 4 object/mode combinations, native PNG, drag, keyboard, touch, NL/EN, own photo, stale-export protection');
  }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
