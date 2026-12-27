/* node tests/contour-edge.cjs [private screenshot folder] */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const target=pathToFileURL(path.join(root,'research/contour/edge.html')).href;
const output=process.argv[2];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:900},hasTouch:true});
    const issues=[];
    p.on('pageerror',err=>issues.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text());});
    p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('External request');});
    const capture=async name=>{
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
      if(output)await p.screenshot({path:path.join(output,'edge-'+name+'.png'),fullPage:true});
    };
    await p.goto(target);
    const ref=await p.evaluate(async uri=>{
      const img=new Image();img.src=uri;await img.decode();
      const c=document.createElement('canvas');c.width=c.height=1024;
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
      const source=ctx.getImageData(248,456,4,4).data;
      return [0,1,-1].map(t=>{
        const a=source.slice();
        for(const [offset,d] of [[20,t],[24,-2*t],[28,t]])for(let q=0;q<3;q++)a[offset+q]+=d;
        ctx.putImageData(new ImageData(a,4,4),248,456);
        const {canvas}=IGContour.apply(c,{mode:'medium',boxes:[[248,456,4,4]]});
        const b=canvas.getContext('2d').getImageData(248,456,4,4).data;
        return {source:Array.from(a),output:Array.from(b)};
      });
    },'data:image/png;base64,'+fs.readFileSync(path.join(root,'assets/radio.png')).toString('base64'));
    assert.deepEqual(ref[0].output,ref[1].output);assert.notDeepEqual(ref[0].output,ref[2].output);
    const cells=id=>p.locator('#'+id+' span').evaluateAll(all=>all.flatMap(e=>e.dataset.rgba.split(',').map(Number)));
    for(const [index,name] of ['A','B','C'].entries()){
      await p.locator('[data-version='+name+']').click();
      assert.deepEqual(await cells('source'),ref[index].source);
      assert.deepEqual(await cells('output'),ref[index].output);
      assert.equal(await p.textContent('#input'),['128.38','126.38','130.38'][index]);
      assert.equal(await p.textContent('#processed'),index===2?'141.38':'116.38');
      assert.equal(await p.textContent('#bit'),index===1?'Dark':'Light');
      assert.equal(await p.textContent('#verdict'),(index===2?61:64)+' / 64 bytes match A');
      assert.equal(await p.locator('#mask .cut').count(),1);
      assert(await p.locator('#mask .cut:nth-child('+(index===1?7:8)+')').isVisible());
      await capture(name);
    }
    await p.setViewportSize({width:320,height:780});
    await p.goto(target+'?lang=nl');
    assert.equal(await p.locator('html').getAttribute('lang'),'nl');
    await p.locator('[data-version=B]').tap();
    assert.equal(await p.textContent('#input'),'126,38');
    assert.equal(await p.textContent('#bit'),'Donker');
    assert.equal(await p.textContent('#verdict'),'64 / 64 bytes gelijk aan A');
    assert.equal(await p.locator('nav a').first().getAttribute('href'),'index.html?lang=nl');
    await p.locator('summary').tap();await capture('mobile');
    await p.locator('[data-lang=en]').tap();
    assert.equal(await p.textContent('#input'),'126.38');
    assert.equal(await p.locator('nav a').first().getAttribute('href'),'index.html');
    assert.deepEqual(issues,[]);
    console.log('PASS',browser.version(),'actual radio RGBA, medium A B C, boundary, mobile, EN/NL, local only');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
