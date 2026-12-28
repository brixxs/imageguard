/* node tests/ends-gallery.cjs [optional QA screenshot directory]
 * ENDS_GALLERY_URL may point to a staged or served Study 09 index.html. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const layout=require('../research/ends/layout.json');
const url=new URL(process.env.ENDS_GALLERY_URL||pathToFileURL(path.resolve(__dirname,'../research/ends/index.html')));
const out=process.argv[2];
const glyphs={L:'←',R:'→',D:'↓',U:'↑','?':'?'};
const arrows=chars=>Array.from(chars,c=>glyphs[c]).join('');

(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url());});
    p.on('request',req=>{if(req.method()!=='GET'||new URL(req.url()).origin!==url.origin)errors.push(req.url());});
    const screen=async(label,width)=>{
      await p.setViewportSize({width,height:920});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
      assert(await p.locator('#readers button').evaluateAll(nodes=>nodes.every(b=>b.scrollWidth<=b.clientWidth)),'Clipped reader label at '+width);
      if(out)await p.screenshot({path:path.join(out,'ends-gallery-'+label+'.png'),fullPage:true});
    };
    const btn=(key,value)=>p.locator('[data-'+key+'="'+value+'"]');
    const act=(key,value)=>btn(key,value).click();
    const loaded=async()=>{
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      assert(await p.locator('#error').isHidden());
      assert(await p.evaluate(()=>Array.from(document.images).every(im=>im.naturalWidth&&im.naturalHeight)));
    };
    url.search='?lang=nl&object=rack';
    await p.goto(url.href);await loaded();
    const data=await p.evaluate(()=>window.IGStudy09);
    assert.deepEqual(data.layout,layout);
    const rows=data.rows.filter(r=>r.output&&r.capture);
    assert(rows.length>0);
    assert.equal(await p.getAttribute('#editor','href'),'../../ends/index.html?object=rack&lang=nl');
    assert.equal(await p.locator('a[href$="METRIC.md"],a[href$="REPORT.md"]').count(),2);
    await screen('nl',1366);
    const seen=new Set();
    for(const object of Object.keys(layout)){
      await act('object',object);
      for(const service of ['openai','gemini']){
        await act('service',service);await loaded();
        const current=rows.filter(r=>r.object===object&&r.service===service);
        assert.equal(await btn('service',service).locator('small').textContent(),current.length+'/4');
        assert.equal(await p.locator('.pair').count(),current.length);
        assert.equal(await p.locator('.frame img').count(),current.length*2);
        assert.equal(await p.locator('#analysis').isVisible(),!!current.length);
        assert.equal(await p.locator('#tools').isVisible(),!!current.length);
        if(!current.length)continue;
        for(const row of current){
          const panel=p.locator('.pair[data-id="'+row.id+'"]');
          assert.equal(await panel.getAttribute('data-condition'),row.condition);
          for(const [i,name] of [row.capture,row.output].entries()){
            assert.equal(await panel.locator('.file').nth(i).getAttribute('href'),name);
            assert.equal(await panel.locator('img').nth(i).getAttribute('src'),name);
            if(!i)assert.deepEqual(await panel.locator('img').nth(i).evaluate(img=>[img.naturalWidth,img.naturalHeight]),[640,640]);
          }
          assert.match(row.reading,object==='rack'?/^[LR?]{8}$/:/^[UD?]{8}$/);
          const input=row.condition==='shared'?(object==='rack'?'↔':'↕').repeat(8):arrows(row.pattern);
          assert.deepEqual(await panel.locator('.sequence').allTextContents(),[input,arrows(row.reading)]);
          seen.add(row.id);
        }
        const {A,B}=Object.fromEntries(current.map(r=>[r.condition,r]));
        const expected=['—','—','—'];
        if(A&&B){
          const pairs=Array.from(A.reading,(v,i)=>v+B.reading[i]);
          const unknown=pairs.filter(s=>s.includes('?')).length;
          const tracked=pairs.filter((s,i)=>s===A.pattern[i]+B.pattern[i]).length;
          expected.splice(0,3,tracked+' / 8',String(8-tracked-unknown),String(unknown));
        }
        assert.deepEqual(await p.locator('#analysis dd').allTextContents(),expected);
        await act('zoom',1);
        for(const [i,{x,y,w,h,thickness}] of layout[object].entries()){
          await btn('point',i+1).tap();
          assert.equal(await btn('zoom',12).getAttribute('aria-pressed'),'true');
          assert.equal(await p.locator('.highlight[data-slot="'+(i+1)+'"]').count(),2*current.length);
          const positions=await p.locator('.frame img').evaluateAll(imgs=>imgs.map(img=>{
            const frame=img.parentElement.getBoundingClientRect(),r=img.getBoundingClientRect();
            return [(frame.x+frame.width/2-r.x)/r.width*640,(frame.y+frame.height/2-r.y)/r.height*640];
          }));
          const target=object==='rack'?[x+w/2,y+h-thickness/2]:[x+w-thickness/2,y+h/2];
          const ids=await p.locator('.pair').evaluateAll(panels=>panels.map(el=>el.dataset.id));
          for(const [j,pos] of positions.entries()){
            const matrix=j%2&&current.find(row=>row.id===ids[Math.floor(j/2)]).matrix;
            const expected=matrix?matrix.map(([a,b,c])=>a*target[0]+b*target[1]+(c+.5*(1-a-b))/1.6):target;
            const radius=640/(2*12);
            assert(pos.every((v,k)=>Math.abs(v-Math.max(radius,Math.min(640-radius,expected[k])))<.25),
              'Pointer '+(i+1)+' is off center in '+ids[Math.floor(j/2)]);
          }
        }
        const before=await p.locator('.frame img').evaluateAll(imgs=>imgs.map(im=>im.style.transform));
        await act('reader','visual');
        assert.equal(new URL(p.url()).searchParams.get('reader'),'visual');
        assert.equal(await p.locator('#tracked').textContent(),(object==='rack'&&service==='openai'?'7':'0')+' / 8');
        assert.match(await p.locator('#brightNote').textContent(),/8 van de 8/);
        for(const row of current){
          assert.equal(await p.locator('.pair[data-id="'+row.id+'"] .sequence').last().textContent(),arrows(row.consensus));
        }
        assert.deepEqual(await p.locator('.frame img').evaluateAll(imgs=>imgs.map(im=>im.style.transform)),before);
        assert.equal(await p.locator('.highlight').count(),2*current.length);
        await act('reader','geometry');
        assert.deepEqual(await p.locator('#analysis dd').allTextContents(),expected);
        await act('zoom',1);
      }
    }
    assert.equal(seen.size,rows.length);
    const chosen=rows.find(r=>r.object==='console')||rows[0];
    url.search='?lang=nl&id='+chosen.id+'&point=4&zoom=12';
    await p.goto(url.href);await loaded();
    assert.equal(await btn('point',4).getAttribute('aria-pressed'),'true');
    assert.equal(await btn('service',chosen.service).getAttribute('aria-pressed'),'true');
    await screen('zoom-nl',1260);
    await act('zoom',1);
    const transforms=()=>p.locator('.frame img').evaluateAll(imgs=>imgs.map(im=>im.style.transform));
    await p.locator('.frame').first().tap({position:{x:120,y:111}});
    const centered=await transforms();
    assert.equal(new Set(centered.filter((_,i)=>!(i%2))).size,1);
    assert(centered.every(v=>v.includes('scale(4)')));
    await p.locator('.frame').nth(1).press('ArrowRight');
    const moved=await transforms();
    assert.notEqual(moved[1],centered[1]);
    assert.deepEqual(moved.slice(2),centered.slice(2));
    await act('zoom',8);assert((await transforms()).every(v=>v.includes('scale(8)')));
    await act('lang','en');await loaded();
    assert.equal(await p.getAttribute('html','lang'),'en');
    assert.equal(await p.getAttribute('#editor','href'),'../../ends/index.html?object='+chosen.object);
    await act('zoom',1);await p.evaluate(()=>scrollTo(0,0));
    await screen('en',1366);await screen('tablet',768);await screen('mobile-en',320);
    await act('lang','nl');await loaded();await btn('point',3).tap();
    await screen('mobile-nl',390);
    url.search='?lang=nl&object=rack&service=openai&reader=visual';
    await p.goto(url.href);await loaded();
    assert.equal(await p.locator('#tracked').textContent(),'7 / 8');
    assert.equal(await btn('reader','visual').getAttribute('aria-pressed'),'true');
    await screen('readers-mobile-nl',320);await screen('readers-nl',1366);
    await act('lang','en');await loaded();
    assert.match(await p.locator('#readerNote').textContent(),/No human ratings/);
    assert.deepEqual(errors,[]);
    console.log('PASS Study 09 gallery • '+seen.size+' image pairs, eight pointers, A/B readings, zoom, NL/EN, mobile and desktop');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
