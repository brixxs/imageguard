/* Run against the local gallery, or set TWINS_URL to a staged gallery URL. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const template=require('../research/twins/templates.json');
const target=new URL(process.env.TWINS_URL||pathToFileURL(path.resolve(__dirname,'../research/twins/index.html')));
const conditions=['large','fine'].flatMap(size=>['A','B'].flatMap(v=>['clean','medium'].map(mode=>size+'-'+v+'-'+mode+'.png')));

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true});
    p.setDefaultTimeout(15000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/study-data.js'))errors.push(r.status()+' '+r.url());});
    p.on('request',r=>{
      if(r.method()!=='GET'||new URL(r.url()).origin!==target.origin)errors.push(r.method()+' '+r.url());
    });
    // Record draw calls in this test only. The site does not store or upload answers.
    await p.addInitScript(()=>{
      window.draws=[];
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        window.draws.push([img.src.split('/').pop(),...args]);
        return draw.apply(this,[img,...args]);
      };
    });
    const load=async search=>{const u=new URL(target);u.search=search;await p.goto(u.href);};
    const shot=async label=>{
      if(process.argv[2])await p.screenshot({path:path.join(process.argv[2],'twins-'+label+'.png'),fullPage:true});
    };
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+p.viewportSize().width+' px');
    const cards=async n=>{
      await p.locator('.panel[data-ready]').nth(1).waitFor();
      assert.equal(await p.locator('.panel[data-ready=true]').count(),n);
      assert.equal(await p.locator('.panel[data-ready=absent] .empty').count(),2-n);
      await fits();
    };
    const paths=()=>p.locator('.heading a').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
    const readings=()=>p.locator('.panel .symbols').allTextContents();
    const selected=async n=>{
      const active=await p.locator('.hot[aria-pressed=true]').evaluateAll(nodes=>nodes.map(b=>b.ariaLabel));
      assert.equal(active.length,2);
      assert(active.every(label=>label.endsWith(' '+n)));
      assert.equal(await p.locator('#indices [aria-pressed=true]').textContent(),String(n));
      assert(await p.locator('.symbols').evaluateAll((nodes,i)=>nodes.every(s=>s.children[i].classList.contains('active')),n-1));
    };
    await load('?lang=nl&knob=6');
    await cards(2);
    assert.deepEqual(await readings(),[template.large.A,template.large.B]);
    await selected(6);
    await shot('pair');
    await p.locator('.hot').nth(3).tap();await selected(4);
    await p.locator('[data-knob="5"]').click();await selected(5);
    await p.locator('[data-zoom=mark]').click();
    assert.deepEqual(await p.evaluate(()=>window.draws.slice(-2).map(d=>d.slice(1,5))),[[118,378,44,44],[118,378,44,44]]);
    if(target.protocol!=='file:'){
      const query=new URL(p.url()).searchParams;
      assert.equal(query.get('knob'),'5');assert.equal(query.get('zoom'),'mark');
    }
    for(const scale of ['large','fine']){
      await p.locator('[data-scale='+scale+']').click();
      for(const mode of ['clean','medium']){
        await p.locator('[data-mode='+mode+']').click();await cards(2);
        assert.deepEqual(await paths(),['A','B'].map(v=>'inputs/'+scale+'-'+v+'-'+mode+'.png'));
        assert.deepEqual(await readings(),[template[scale].A,template[scale].B]);
        await selected(5);
      }
    }
    await p.selectOption('#view','edit');await p.locator('[data-variant=B]').click();
    await cards(2);
    assert.deepEqual(await paths(),['inputs/fine-B-clean.png','inputs/fine-B-medium.png']);
    assert.deepEqual(await readings(),[template.fine.B,template.fine.B]);
    assert(await p.locator('#modes').isHidden());
    await p.locator('[data-lang=en]').click();
    await p.locator('html[lang=en]').waitFor();await cards(2);
    assert.equal(await p.locator('#view').inputValue(),'edit');
    assert.equal(await p.locator('[data-variant=B]').getAttribute('aria-pressed'),'true');
    const rows=await p.evaluate(()=>window.TwinData?.rows||[]);
    for(const service of ['gemini','openai']){
      await p.selectOption('#service',service);
      await p.selectOption('#view','copy');
      const usable=rows.filter(r=>r.service===service&&r.output);
      if(!usable.length){
        await cards(1);
        assert.equal(await p.locator('.panel').nth(1).getAttribute('data-ready'),'absent');
        continue;
      }
      for(const row of usable){
        const {variant,mode,scale}=row;
        await p.locator('[data-variant='+variant+']').click();
        await p.locator('[data-scale='+scale+']').click();
        await p.locator('[data-mode='+mode+']').click();
        if(await p.locator('#tries').isVisible())await p.selectOption('#repeat',String(row.repeat||1));
        await cards(2);
        assert.deepEqual(await paths(),['inputs/'+scale+'-'+variant+'-'+mode+'.png',row.output]);
        const values=[template[scale][variant],template[scale][variant],row.calls||'????????'];
        if(row.consensus)values.push(row.consensus);
        assert.deepEqual(await readings(),values);
        const pos=await p.locator('.panel').nth(1).locator('.hot').evaluateAll(nodes=>nodes.map(b=>[parseFloat(b.style.left)*6.4,parseFloat(b.style.top)*6.4]));
        assert(pos.every(([x,y],j)=>{
          const [a,b]=row.centers?.[j]||template.centers[j];
          return Math.abs(x-a)<0.01&&Math.abs(y-b)<0.01;
        }));
      }
      for(const width of [320,390,768,1024,1366]){
        await p.setViewportSize({width,height:810});await fits();
        if(width===320||width===1366)await shot(service+'-'+width);
      }
      await p.selectOption('#view','pair');
      const last=usable.at(-1);
      const n=usable.filter(r=>r.mode===last.mode&&r.scale===last.scale&&r.repeat===last.repeat).length;
      await cards(n);
    }
    await p.setViewportSize({width:320,height:780});
    await load('?lang=nl&knob=999&service=bad&mode=invalid');await cards(2);await selected(1);
    await p.locator('#take').click();
    await p.locator('#test:not([hidden])').waitFor();
    assert(await p.locator('#lab').isHidden());
    assert.equal(await p.locator('img,.panel,.symbols').count(),0);
    assert.deepEqual([...new URL(p.url()).searchParams.keys()].sort(),['lang','task']);
    const seen=[];
    for(let i=0;i<8;i++){
      await p.waitForFunction(n=>window.draws.length===n,i+1);
      const [file,x,y,...box]=await p.evaluate(()=>window.draws.at(-1));
      assert.deepEqual(box,[100,100,0,0,100,100]);
      const j=template.centers.findIndex(([a,b])=>x===a-50&&y===b-50);
      assert(j>=0);
      seen.push(file);
      const [scale,variant]=file.split('-');
      assert.equal(await p.locator('#progress').textContent(),'Uitsnede '+(i+1)+' van 8');
      if(!i){await fits();await shot('read');}
      await p.locator('[data-answer="'+(i===7?'?':template[scale][variant][j])+'"]').click();
    }
    assert.deepEqual(seen.sort(),conditions.sort());
    assert.equal(await p.locator('#result').textContent(),'7 van de 8 goed');
    assert.match(await p.locator('#details').textContent(),/Onduidelijk 1/);
    await p.locator('#return').click();await cards(2);
    assert.deepEqual(errors,[]);
    console.log('PASS twins UI • 8 inputs, '+rows.length+' data rows, paired zoom, NL/EN, mobile and desktop, 8 local blind crops');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
