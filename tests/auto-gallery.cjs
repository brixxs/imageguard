/* node tests/auto-gallery.cjs [optional QA screenshot directory]
 * AUTO_GALLERY_URL may point to a staged or served Study 08 index.html. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const plan=require('../research/auto/assignment.json');
const targets=require('../research/contour/targets.json');
const folder=path.resolve(__dirname,'../research/auto');
const url=new URL(process.env.AUTO_GALLERY_URL||pathToFileURL(path.join(folder,'index.html')));
const out=process.argv[2];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true});
    const errors=[];
    p.setDefaultTimeout(30000);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url());});
    p.on('request',req=>{if(req.method()!=='GET'||new URL(req.url()).origin!==url.origin)errors.push(req.url());});
    const screen=async(label,width)=>{
      await p.setViewportSize({width,height:920});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
      if(out)await p.screenshot({path:path.join(out,'auto-gallery-'+label+'.png'),fullPage:true});
    };
    const act=(key,value)=>p.locator('[data-'+key+'="'+value+'"]').click();
    const loaded=async()=>{
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      assert(await p.locator('#error').isHidden());
      assert(await p.evaluate(()=>Array.from(document.images).every(im=>im.naturalWidth&&im.naturalHeight)));
    };
    url.search='?lang=nl&object=case';
    await p.goto(url.href);await loaded();
    const {rows,summary}=await p.evaluate(()=>window.IGStudy08);
    const assignments={...plan};
    if(rows.length>12)Object.assign(assignments,require('../research/auto/followup.json'));
    assert.equal(rows.length,Object.keys(assignments).length);
    assert.deepEqual(Object.fromEntries(rows.map(r=>[r.id,r.object+'-'+r.mode])),assignments);
    assert.deepEqual(await p.evaluate(()=>window.IGStudy08.targets),targets);
    for(const key of ['loss','reverse','kept','wrong','uncertain']){
      assert.equal(await p.textContent('#'+key),String(summary[key]));
    }
    assert.equal(await p.getAttribute('#editor','href'),'../../auto/index.html?object=case&lang=nl');
    assert.equal(await p.locator('a[href$="PLAN.md"],a[href$="REPORT.md"]').count(),2);
    await screen('nl',1366);
    const seen=new Set();
    for(const object of Object.keys(targets)){
      await act('object',object);await loaded();
      const current=rows.filter(r=>r.object===object);
      assert.equal(await p.locator('.pair').count(),current.length);
      assert.equal(await p.locator('#ratings tr').count(),4);
      assert.equal(await p.locator('.frame img').count(),current.length*2);
      for(const row of current){
        assert.equal(row.capture,'captures/'+object+'-'+row.mode+'.png');
        const panel=p.locator('.pair[data-id="'+row.id+'"]');
        assert.equal(await panel.getAttribute('data-mode'),row.mode);
        for(const [i,name] of [row.capture,row.output].entries()){
          assert.equal(await panel.locator('.file').nth(i).getAttribute('href'),name);
          assert.equal(await panel.locator('img').nth(i).getAttribute('src'),name);
          if(!i)assert.equal(await panel.locator('img').nth(i).evaluate(img=>img.naturalWidth),640);
        }
        for(const key of ['local','whole','global'].filter(k=>k in row)){
          const score=row[key]===null?'—':row[key].toFixed(3).replace('.',',');
          assert.equal(await panel.locator('.'+key).textContent(),score);
        }
        const label=await panel.locator('h2').textContent();
        for(const [i,feature] of targets[object].entries()){
          const line=p.locator('#ratings tr').nth(i);
          assert.equal(await line.locator('button').textContent(),feature.nl);
          const expected=[0,1].map(reader=>({'1':'✓','0':'×','?':'?'})[row.readers?.[reader]?.[i]]||'–').join('');
          assert.equal(await line.locator('td[data-label="'+label+'"]').textContent(),expected);
        }
        seen.add(row.id);
      }
      for(const feature of targets[object]){
        await act('detail',feature.id);
        const ratio=Math.max(...feature.box.slice(2))>140?2:4;
        assert.equal(await p.getAttribute('[data-zoom="'+ratio+'"]','aria-pressed'),'true');
      }
    }
    assert.equal(seen.size,rows.length);
    await act('zoom',1);
    const transforms=()=>p.locator('.frame img').evaluateAll(imgs=>imgs.map(im=>im.style.transform));
    await p.locator('.frame').first().tap({position:{x:93,y:111}});
    const centered=await transforms();
    assert.equal(new Set(centered.filter((_,i)=>!(i%2))).size,1);
    assert(centered.every(v=>v.includes('scale(2)')&&!v.includes('translate(0%, 0%)')));
    await p.locator('.frame').nth(1).press('ArrowRight');
    const moved=await transforms();
    assert.notEqual(moved[1],centered[1]);
    assert.deepEqual(moved.slice(2),centered.slice(2));
    await act('zoom',8);assert((await transforms()).every(v=>v.includes('scale(8)')));
    await act('lang','en');await loaded();
    assert.equal(await p.getAttribute('html','lang'),'en');
    assert.equal(await p.getAttribute('#editor','href'),'../../auto/index.html?object=espresso');
    await p.evaluate(()=>scrollTo(0,0));
    await screen('en',1366);await screen('mobile-en',320);await screen('tablet',768);
    await act('lang','nl');await act('object','trainer');await loaded();
    await act('detail','sole');await screen('zoom-nl',1260);
    assert.deepEqual(errors,[]);
    console.log('PASS Study 08 gallery • '+seen.size+' image pairs, 16 features, AI ratings, F1, zoom, NL/EN, mobile and desktop');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
