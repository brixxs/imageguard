/* node tests/field-proof.cjs [private screenshot folder] */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=pathToFileURL(path.resolve(__dirname,'../field/proof.html')).href;
const output=process.argv[2];
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const issues=[];
  try{
    const p=await browser.newPage({viewport:{width:1366,height:900},hasTouch:true});
    p.setDefaultTimeout(9000);
    p.on('pageerror',err=>issues.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text());});
    p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('External request');});
    const capture=async name=>{
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
      if(output)await p.screenshot({path:path.join(output,'proof-'+name+'.png'),fullPage:true});
    };
    await p.goto(target);
    await p.waitForSelector('#experiment');
    const fields=ids=>Promise.all(ids.map(id=>p.textContent('#'+id)));
    assert.deepEqual(await fields(['sources','published','sites','bytes']),['25,088','0','512 / 512','0']);
    assert.match(await p.textContent('#check'),/byte for byte/);
    assert.notEqual(...await fields(['rgbA','rgbB']));
    await capture('source');
    // Read the displayed canvases and re-run selection from each source.
    // Infer the expected pair from the baseline without relying on UI text.
    await p.evaluate(async()=>{
      const img=new Image();img.src=IG_DEMO;await img.decode();
      const c=document.createElement('canvas');c.width=c.height=1024;
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
      window.recipe={count:512,mode:'quiet'};
      const base=IGField.apply(c,window.recipe);
      window.ref=base.canvas.toDataURL();
      window.centers=base.centers;
      window.read=el=>{
        const copy=document.createElement('canvas');copy.width=copy.height=1024;
        const view=copy.getContext('2d',{willReadFrequently:true});
        view.drawImage(el,0,0);
        return view.getImageData(0,0,1024,1024).data;
      };
      const original=window.read(c),restored=window.read(base.canvas);
      window.a=original.slice();window.b=original.slice();
      let sign=123407;
      for(const [x,y] of base.centers){
        sign=(Math.imul(1664525,sign)+1013904223)>>>0;
        const d=sign>>>31?6:-6;
        for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)if(Math.hypot(i,j)<=4){
          const k=4*((y+j)*1024+x+i);
          for(let band=k;band<k+3;band++){
            window.a[band]=restored[band]+d;
            window.b[band]=restored[band]-d;
          }
        }
      }
    });
    for(const variant of ['a','b']){
      await p.locator('[data-layer='+variant+']').click();
      assert(await p.evaluate(variant=>{
        const c=document.querySelector('#sample canvas'),values=window.read(c);
        const run=IGField.apply(c,window.recipe);
        return values.every((v,k)=>v===window[variant][k]) && run.verified && run.canvas.toDataURL()===window.ref &&
          JSON.stringify(run.centers)===JSON.stringify(window.centers);
      },variant));
    }
    await p.locator('[data-layer=map]').click();
    assert(await p.evaluate(()=>{
      const data=window.read(document.querySelector('#sample canvas'));
      let n=0;
      for(let k=0;k<data.length;k+=4){
        const d=Math.max(...[k,k+1,k+2].map(j=>Math.abs(window.a[j]-window.b[j])))*20;
        if(data[k]!==d || data[k+1]!==d || data[k+2]!==d)return false;
        if(d)n++;
      }
      return n===25088;
    }));
    await p.locator('#jump').click();
    assert.equal(await p.textContent('#ordinal'),'2 / 512');
    await p.locator('#patch').fill('512');await p.locator('#jump').click();
    assert.equal(await p.textContent('#ordinal'),'1 / 512');
    await p.locator('#sample').tap({position:{x:120,y:91}});
    assert.notEqual(await p.textContent('#ordinal'),'1 / 512');
    await p.setViewportSize({width:320,height:780});
    await p.locator('[data-lang=nl]').tap();
    assert.equal(await p.textContent('#sources'),'25.088');
    assert.equal(await p.locator('nav a').first().getAttribute('href'),'index.html?lang=nl');
    assert.equal(await p.locator('nav a').last().getAttribute('href'),'../research/field/index.html?lang=nl');
    await capture('map-nl');
    await p.locator('[data-stage=public]').tap();
    assert(await p.evaluate(()=>window.read(document.querySelector('#sample canvas')).every((v,k)=>v===(k%4===3?255:0))));
    assert.equal(...await fields(['rgbA','rgbB']));
    for(const layer of ['a','b']){
      await p.locator('[data-layer='+layer+']').tap();
      assert(await p.evaluate(()=>document.querySelector('#sample canvas').toDataURL()===window.ref));
    }
    await capture('export-nl');
    // Inject a single byte discrepancy in one encoded export. This must
    // invalidate the verdict even though the canvas pixels still match.
    await p.addInitScript(()=>{
      let calls=0;
      const encode=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(cb,...args){
        if(++calls!==2)return encode.call(this,cb,...args);
        return encode.call(this,async blob=>{
          const bytes=new Uint8Array(await blob.arrayBuffer());bytes[bytes.length-1]^=1;
          cb(new Blob([bytes],{type:'image/png'}));
        },...args);
      };
    });
    await p.goto(target+'?lang=nl');await p.waitForSelector('#experiment');
    assert.deepEqual(await fields(['published','bytes']),['0','1']);
    assert.match(await p.textContent('#check'),/mislukt/);
    assert.deepEqual(issues,[]);
    console.log('PASS',browser.version(),'radio, 512 signs, 25,088 differences, fresh selection, pixel and PNG equality, negative control, touch, NL/EN, offline');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
