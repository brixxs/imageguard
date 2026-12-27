/* node tests/faint-ui.cjs [optional QA screenshot directory] */
'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const pathToPage=path.resolve(__dirname,'../research/shared/index.html');
const pageURL=new URL(process.env.FAINT_URL||pathToFileURL(pathToPage));
const model=require('../research/shared/model.json');
const {centers}=require('../research/twins/templates.json');
const agreement=row=>[...row.readings.A.calls].map((c,i)=>row.readings.B.calls[i]===c?c:'?').join('');

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:940},hasTouch:true});
    const errors=[];
    p.setDefaultTimeout(pageURL.protocol === 'https:' ? 60000 : 10000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    p.on('request',r=>{if(r.method()!=='GET'||new URL(r.url()).origin!==pageURL.origin)errors.push(r.url());});
    await p.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        this.canvas.crop=[img.src.split('/').pop(),...args.slice(0,4).map(n=>n*640/img.naturalWidth)];
        return draw.apply(this,[img,...args]);
      };
    });
    const check=async(size,index,side)=>{
      await p.locator('article[data-ready=true]').nth(2).waitFor();
      assert(await p.locator('#error').isHidden());
      const rows=await p.evaluate(()=>window.FaintData.rows);
      const cards=await p.locator('article').evaluateAll(nodes=>nodes.map(el=>({
        id:el.dataset.id,
        links:[...el.querySelectorAll('a')].map(a=>a.getAttribute('href')),
        crop:[...el.querySelectorAll('canvas')].map(c=>c.crop),
        calls:el.querySelector('.calls').textContent,
        chosen:el.querySelector('.chosen').textContent,
        selected:[...el.querySelectorAll('.hot')].map(b=>b.ariaPressed).indexOf('true')
      })));
      assert.equal(cards.length,3);
      for(const [j,key] of ['A','shared','B'].entries()){
        const r=model.find(row=>row.capture===size+'-'+key+'-640.png');
        const supplied=rows.find(row=>row.id===r.id);
        const card=cards[j];
        assert.equal(card.id,r.id);
        assert.equal(card.calls,agreement(r));
        assert.equal(card.chosen,agreement(r)[index]);
        assert.equal(card.selected,index);
        assert.deepEqual(card.links,[r.output,r.capture,r.output]);
        for(const [k,[file,x,y,w,h]] of card.crop.entries()){
          const [a,b]=k?supplied.centers?.[index]||centers[index]:centers[index];
          assert.equal(file,k?r.id+'.png':r.capture);
          assert(Math.abs(x+w/2-a)<0.001&&Math.abs(y+h/2-b)<0.001);
          assert(Math.abs(w-side)<0.001&&Math.abs(h-side)<0.001);
        }
      }
    };
    const screen=async note=>{
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
      if(process.argv[2]){
        await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        await p.screenshot({path:path.join(process.argv[2],'faint-'+note+'.png'),fullPage:true});
      }
    };
    pageURL.search='?lang=nl&size=large&knob=3';
    await p.goto(pageURL.href);await check('large',2,104);
    await screen('large');
    await p.locator('.hot').nth(7).tap();await check('large',7,104);
    await p.click('[data-size=fine]');await check('fine',7,104);
    await p.click('[data-zoom=mark]');await check('fine',7,44);
    for(let i=0;i<8;i++){
      await p.locator('#knobs button').nth(i).click();await check('fine',i,44);
    }
    await p.click('[data-knob="6"]');await screen('fine');
    await p.click('[data-lang=en]');await p.locator('html[lang=en]').waitFor();await check('fine',5,44);
    for(const width of [320,390,768]){
      await p.setViewportSize({width,height:840});await screen('mobile-'+width);
    }
    await p.click('[data-size=large]');await check('large',5,44);
    assert.deepEqual(errors,[]);
    console.log('PASS faint gallery • six screenshot/photo pairs, all 48 calls, registered crops, dial selection, zoom, NL/EN, desktop and mobile');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
