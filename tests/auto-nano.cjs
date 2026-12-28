// node tests/auto-nano.cjs --check [optional QA screenshot directory]
// Set AUTO_NANO_URL to test the staged or deployed index.html against this archive.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../research/auto/gemini');
const url=new URL(process.env.AUTO_NANO_URL||pathToFileURL(path.join(root,'index.html')));
const out=process.argv.slice(2).find(arg=>arg!=='--check');

async function gallery(){
  require(path.join(root,'check.cjs')).build(true);
  const manifest=require(path.join(root,'manifest.json'));
  const results=require(path.join(root,'results.json'));
  const scores=require(path.join(root,'readings.json'));
  const targets=require('../research/contour/targets.json');
  const metrics=require(path.join(root,'local.json'));
  const ids=manifest.map(r=>r.id);
  assert.deepEqual(ids,['A01','A02','A03','A04']);
  assert.equal(results.stats.shape.pairs.length,2);
  assert.deepEqual(results.rule,{status:'unavailable',eligible:0,passed:[]});
  assert.equal(results.outOf,4*ids.length);
  assert.equal(results.missing.length+ids.length,16);
  assert.equal(results.agreement,ids.flatMap(id=>Array.from(scores[id][0]).filter((x,i)=>x===scores[id][1][i])).length);
  for(const s of Object.values(results.stats)){
    assert.equal(s.ratings.present+s.ratings.wrong+s.ratings.uncertain,4*s.products);
    assert.equal(Object.values(s.counts).reduce((a,b)=>a+b),4*s.pairs.length);
  }

  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url());});
    p.on('request',req=>{if(req.method()!=='GET'||new URL(req.url()).origin!==url.origin)errors.push(req.url());});
    const screen=async(label,width)=>{
      await p.setViewportSize({width,height:920});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
      if(out)await p.screenshot({path:path.join(out,'nano-'+label+'.png'),fullPage:true});
    };
    const act=(key,value)=>p.locator('[data-'+key+'="'+value+'"]').click();
    const loaded=async()=>{
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      assert(await p.locator('#error').isHidden());
    };
    const first=manifest[0];
    url.search='?lang=nl&id='+first.id;
    await p.goto(url.href);await loaded();
    assert.equal(await p.getAttribute('[data-object="'+first.object+'"]','aria-pressed'),'true');
    assert.match(await p.textContent('h1'),/Nano Banana 3/);
    const {rows,summary}=await p.evaluate(()=>window.IGNano08);
    assert.deepEqual(rows.map(r=>r.id),ids);
    assert.deepEqual(await p.evaluate(()=>window.IGNano08.targets),targets);
    assert.deepEqual(summary.missing,results.missing);
    assert.deepEqual(summary.rule,results.rule);
    assert.match(await p.textContent('#scope'),/A05–A08/);
    for(const [key,value] of Object.entries(results.stats.shape.counts))
      assert.equal(await p.textContent('#'+key),String(value));
    assert.equal(await p.locator('a[href$="PLAN.md"],a[href$="gemini/REPORT.md"]').count(),2);
    await screen('nl',1366);
    const seen=new Set();
    for(const [object,features] of Object.entries(targets)){
      const current=manifest.filter(r=>r.object===object);
      if(!current.length){
        assert.equal(await p.locator('[data-object="'+object+'"]').count(),0);continue;
      }
      await act('object',object);await loaded();
      assert.equal(await p.locator('.pair').count(),current.length);
      assert.equal(await p.locator('#ratings tr').count(),4);
      assert.equal(await p.locator('.frame img').count(),current.length*2);
      assert.equal(await p.getAttribute('#editor','href'),'../../../auto/index.html?object='+object+'&lang=nl');
      assert.equal(await p.getAttribute('#other','href'),'../index.html?object='+object+'&lang=nl');
      for(const row of current){
        const panel=p.locator('.pair[data-id="'+row.id+'"]');
        assert.equal(await panel.getAttribute('data-mode'),row.mode);
        for(const [i,name] of [row.capture,row.output].entries()){
          assert.equal(await panel.locator('.file').nth(i).getAttribute('href'),name);
          const image=panel.locator('img').nth(i);
          assert.equal(await image.getAttribute('src'),name);
          assert.deepEqual(await image.evaluate(im=>[im.naturalWidth,im.naturalHeight]),i?[row.width,row.height]:[640,640]);
        }
        const data=rows.find(r=>r.id===row.id);
        for(const key of ['local','whole','global']){
          const score=data[key]===null?'—':data[key].toFixed(3).replace('.',',');
          assert.equal(await panel.locator('.'+key).textContent(),score);
        }
        const label=await panel.locator('h2').textContent();
        for(const [i,feature] of features.entries()){
          const line=p.locator('#ratings tr').nth(i);
          assert.equal(await line.locator('button').textContent(),feature.nl);
          const marks=scores[row.id].map(reader=>({'1':'✓','0':'×','?':'?'})[reader[i]]).join('');
          assert.equal(await line.locator('td[data-label="'+label+'"]').textContent(),marks);
        }
        seen.add(row.id);
      }
      for(const [i,feature] of features.entries()){
        await act('detail',feature.id);
        const ratio=Math.max(...feature.box.slice(2))>140?2:4;
        assert.equal(await p.getAttribute('[data-zoom="'+ratio+'"]','aria-pressed'),'true');
        const text=await p.textContent('#focus');
        assert(text.startsWith(feature.nl));
        for(const r of current){
          const value=metrics.rows.find(m=>m.id===r.id).targets?.[i].local_fit?.edge_f1;
          assert(text.includes(value==null?'—':value.toFixed(3).replace('.',',')));
        }
      }
    }
    assert.equal(seen.size,rows.length);
    await act('object',first.object);await loaded();
    const transforms=()=>p.locator('.frame img').evaluateAll(imgs=>imgs.map(im=>im.style.transform));
    await p.locator('.frame').first().tap({position:{x:115,y:107}});
    const centered=await transforms();
    assert.equal(new Set(centered.filter((_,i)=>!(i%2))).size,1);
    assert(centered.every(v=>v.includes('scale(2)')));
    await p.locator('.frame').nth(1).press('ArrowRight');
    const moved=await transforms();
    assert.notEqual(moved[1],centered[1]);
    assert.deepEqual(moved.slice(2),centered.slice(2));
    await act('zoom',8);assert((await transforms()).every(v=>v.includes('scale(8)')));
    await act('lang','en');await loaded();
    assert.equal(await p.getAttribute('html','lang'),'en');
    assert.equal(await p.getAttribute('#other','href'),'../index.html?object='+first.object);
    await p.evaluate(()=>scrollTo(0,0));
    await screen('en',1366);await screen('mobile-en',320);await screen('tablet',768);
    await act('lang','nl');await act('detail',targets[first.object][0].id);
    await screen('zoom-nl',1260);
    await act('zoom',1);assert(await p.locator('#focus').isHidden());
    url.search='?object=case&detail=strap';
    await p.goto(url.href);await loaded();
    assert((await p.textContent('#focus')).startsWith(targets.case[3].en));
    assert.equal(await p.getAttribute('[data-detail="strap"]','aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    console.log('PASS Study 08 Gemini gallery · '+seen.size+' image pairs, NL/EN, per-detail ratings, F1, zoom, phone and desktop');
  }finally{await browser.close();}
}
gallery().catch(err=>{console.error(err);process.exitCode=1;});
