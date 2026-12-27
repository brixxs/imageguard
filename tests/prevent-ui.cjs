/* node tests/prevent-ui.cjs [private-qa-directory] */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const radio=JSON.parse(fs.readFileSync(path.join(root,'research/prevention/pinpoint.json'),'utf8'))
  .find(item=>item.name==='radio');
const url=pathToFileURL(path.join(root,'prevent/index.html')).href;
const out=path.resolve(process.argv[2]||'.lab/prevent-ui');
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const issues=[];
  try {
    const open=async(width,height,touch=false)=>{
      const p=await browser.newPage({viewport:{width,height},hasTouch:touch,acceptDownloads:true});
      p.setDefaultTimeout(7500);
      p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text());});
      p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('External request');});
      p.on('pageerror',err=>issues.push(err.message));
      return p;
    };
    const ready=p=>p.waitForSelector('#download:enabled');
    const capture=async (p,name)=>{
      await p.evaluate(()=>new Promise(resolve=>{scrollTo(0,0);requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));}));
      await p.screenshot({path:path.join(out,name+'.png'),fullPage:true});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow: '+name);
    };
    const save=async(p,name)=>{
      const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
      const file=path.join(out,name+'.png');
      await d.saveAs(file);
      const bytes=fs.readFileSync(file);
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert(!bytes.includes(Buffer.from('radio.png')));
      assert.equal(bytes.subarray(-12).toString('hex'),'0000000049454e44ae426082');
      return {data:'data:image/png;base64,'+bytes.toString('base64'),name:d.suggestedFilename()};
    };
    const verify=async(p,exported,kind)=>{
      const ok=await p.evaluate(async ({uri,kind,radio})=>{
        const src=document.querySelector('#base canvas');
        const preview=document.querySelector('#result canvas');
        const expected=kind==='demo'?IGPrevent.withhold(src,{x:217/640,y:354/640,radius:77/640,texture:true}).canvas:
                       kind==='tiny'?IGPrevent.withhold(src,radio).canvas:
                       kind==='micro'?IGPrevent.micro(src).canvas:preview;
        const i=new Image();i.src=uri;await i.decode();
        const c=document.createElement('canvas');
        c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);
        const pixels=a=>{
          const copy=document.createElement('canvas');
          copy.width=a.width;copy.height=a.height;
          const ctx=copy.getContext('2d',{willReadFrequently:true});
          ctx.drawImage(a,0,0);
          return ctx.getImageData(0,0,a.width,a.height).data;
        };
        const a=pixels(c),b=pixels(expected),d=expected===preview?b:pixels(preview);
        return c.width===src.width && c.height===src.height && a.every((v,k)=>v===b[k]&&v===d[k]);
      },{uri:exported.data,kind,radio});
      assert(ok,'Flattened PNG and expected pixels disagree');
    };
    const zoomCheck=async(p,x,y)=>{
      assert(await p.isVisible('#loupe'));
      const valid=await p.evaluate(({x,y})=>{
        const pixels=c=>{
          const d=document.createElement('canvas');d.width=c.width;d.height=c.height;
          const ctx=d.getContext('2d',{willReadFrequently:true});ctx.drawImage(c,0,0);
          return ctx.getImageData(0,0,c.width,c.height).data;
        };
        const matches=(a,b)=>{
          const photo=document.querySelector(a), glass=document.querySelector(b);
          const source=pixels(photo), detail=pixels(glass);
          const left=Math.round(x*photo.width-glass.width/16);
          const top=Math.round(y*photo.height-glass.height/16);
          // Compare each displayed pixel to the 8× nearest-neighbour source.
          for(let j=0;j<glass.height;j++)for(let i=0;i<glass.width;i++){
            const u=left+Math.floor(i/8),v=top+Math.floor(j/8);
            for(let c=0;c<4;c++){
              const expected=u<0||u>=photo.width||v<0||v>=photo.height?0:source[4*(v*photo.width+u)+c];
              if(expected!==detail[4*(j*glass.width+i)+c])return false;
            }
          }
          return glass.width>80 && glass.width===glass.clientWidth;
        };
        return matches('#base canvas','#zoomSource') && matches('#result canvas','#zoomResult');
      },{x,y});
      assert(valid,'Incorrect magnified source or export');
    };
    const p=await open(1400,950);
    await p.goto(url);await ready(p);
    assert.equal(p.url(),url);
    assert.match(await p.title(),/ImageGuard/);
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    assert(await p.isVisible('#ring'));
    assert.equal(await p.locator('#radius').inputValue(),'77');
    assert(await p.locator('#texture').isChecked());
    assert.match(await p.textContent('#controlCheck'),/47,678 pixels inverted\. Identical output/);
    await capture(p,'desktop');
    const a=await save(p,'demo');
    assert.equal(a.name,'imageguard-preview.png');
    await verify(p,a,'demo');
    assert(!await p.isVisible('#loupe'));
    assert.equal(await p.locator('#pinpoint').getAttribute('href'),'../perception/index.html?set=pinpoint&task=match');
    assert.equal(await p.locator('#trial').getAttribute('href'),'../research/prevention/index.html');
    await p.locator('#tiny').click();await ready(p);
    assert.equal(await p.locator('#radius').inputValue(),'3.55');
    assert.equal(await p.textContent('#radiusValue'),'5.68 px');
    assert.match(await p.textContent('#controlCheck'),/102 pixels inverted\. Identical output/);
    assert(!await p.locator('#texture').isChecked());
    await zoomCheck(p,radio.x,radio.y);
    await verify(p,await save(p,'tiny-export'),'tiny');
    await capture(p,'tiny');
    await p.locator('#finePoint').press('ArrowRight');await ready(p);
    await zoomCheck(p,radio.x+1/1024,radio.y);
    assert.equal(await p.locator('#tiny').getAttribute('aria-pressed'),'false');
    await p.locator('#board').press('ArrowDown');await ready(p);
    await zoomCheck(p,radio.x+1/1024,radio.y+1/1024);
    await p.locator('#grow').click();await ready(p);
    assert.equal(await p.locator('#radius').inputValue(),'3.6');
    await p.locator('#shrink').click();await ready(p);
    assert.equal(await p.locator('#radius').inputValue(),'3.55');
    await p.locator('#large').click();await ready(p);
    assert(!await p.isVisible('#loupe'));
    await verify(p,await save(p,'restored'),'demo');
    await p.locator('#texture').uncheck();await ready(p);
    const b=await save(p,'smooth');
    assert(a.data!==b.data);await verify(p,b,'preview');
    await p.locator('#radius').press('ArrowRight');await ready(p);
    assert.equal(await p.locator('#radius').inputValue(),'77.05');
    await p.locator('#micro').click();await ready(p);
    assert(!await p.isVisible('#ring'));
    assert(!await p.isVisible('#controlCheck'));
    const fine=await save(p,'micro');
    assert.equal(fine.name,'imageguard-fine.png');
    await verify(p,fine,'micro');await capture(p,'fine');
    await p.locator('#withhold').click();await ready(p);
    const fixture=async(w,h,transparent=false)=>{
      const raw=await p.evaluate(({w,h,transparent})=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#ffce62';ctx.fillRect(0,0,w,h);
        ctx.fillStyle='#123f34';ctx.fillRect(Math.floor(w*.5)-4,Math.floor(h*.5)-4,8,8);
        if(transparent)ctx.clearRect(0,0,1,1);
        return c.toDataURL('image/png').split(',')[1];
      },{w,h,transparent});
      return {name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(raw,'base64')};
    };
    const upload=async(data)=>{
      await p.setInputFiles('#file',data);
      await p.waitForSelector('#workspace[aria-busy=false]');
    };
    await upload(await fixture(711,345));
    assert(await p.isDisabled('#download'));assert(!await p.isVisible('#ring'));
    assert.deepEqual(await p.locator('#base canvas').evaluate(c=>[c.width,c.height]),[711,345]);
    await p.locator('#tiny').click();
    assert(await p.isDisabled('#download'));assert(!await p.isVisible('#loupe'));
    await p.locator('#board').press('Enter');await ready(p);
    await zoomCheck(p,.5,.5);
    await p.locator('#radius').fill('9.95');await ready(p);
    assert(await p.isVisible('#loupe'));
    await p.locator('#grow').click();await ready(p);
    assert(!await p.isVisible('#loupe'));
    await p.locator('#large').click();await ready(p);
    await p.locator('#board').click();await ready(p);
    assert(await p.locator('#base canvas').evaluate(c=>{
      const at=(el,x,y)=>{
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.drawImage(el,x,y,1,1,0,0,1,1);
        return [...ctx.getImageData(0,0,1,1).data].join(',');
      };
      return at(c,355,172)==='18,63,52,255' && at(document.querySelector('#result canvas'),355,172)==='255,206,98,255';
    }));
    await verify(p,await save(p,'upload'),'preview');
    const old=await p.locator('#ring').boundingBox();
    await p.locator('#board').press('Shift+ArrowLeft');await ready(p);
    const moved=await p.locator('#ring').boundingBox();
    assert(moved.x<old.x);
    // An old encoder callback must never release the old or the new file.
    await p.evaluate(()=>{
      const selected=document.querySelector('#result canvas');
      window.unexpectedDownloads=0;
      document.addEventListener('click',window.watchDownload=e=>{
        if(e.target.download){e.preventDefault();window.unexpectedDownloads++;}
      },true);
      selected.toBlob=callback=>{window.finishOld=()=>callback(new Blob(['stale']));};
    });
    await p.locator('#download').click();
    await p.locator('#board').press('ArrowDown');
    await p.waitForSelector('#controlCheck[data-check=passed]');
    assert(await p.isDisabled('#download'));
    assert.equal(await p.evaluate(()=>{
      window.finishOld();
      document.removeEventListener('click',window.watchDownload,true);
      return window.unexpectedDownloads;
    }),0);
    await ready(p);
    await verify(p,await save(p,'after-move'),'preview');

    // Tiny, opaque 9×9 input. Inspect the two native work buffers, including
    // the unselected area and alpha, independently of the editor's count.
    await upload(await fixture(9,9));
    await p.evaluate(()=>{
      const api=window.realPrevent=window.IGPrevent;
      window.observations=[];
      window.IGPrevent={...api,withhold(c,s){
        const copy=c!==document.querySelector('#base canvas');
        const result=api.withhold(c,s);
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        window.observations.push({copy,s,pixels:[...pixels]});
        if(copy && window.fault==='pixel') {
          // Change just the last blue byte, outside the selected area.
          const ctx=result.canvas.getContext('2d');
          ctx.fillStyle='#ffce63';
          ctx.fillRect(c.width-1,c.height-1,1,1);
        }
        if((copy && window.fault==='count') || window.fault==='both')result.excluded++;
        if(copy && window.fault==='exception')throw Error('Control unavailable');
        return result;
      }};
    });
    await p.locator('#tiny').click();
    await p.locator('#board').press('Enter');await ready(p);
    assert.match(await p.textContent('#controlCheck'),/1 pixel inverted\. Identical output/);
    const observations=await p.evaluate(()=>window.observations);
    assert.equal(observations.length,2);
    const [source,control]=observations;
    assert(!source.copy && control.copy);
    assert.deepEqual(source.s,control.s);
    assert.equal(source.pixels.length,9*9*4);
    assert.deepEqual(control.pixels,source.pixels.map((v,k)=>k>=160&&k<=162?255-v:v));
    await verify(p,await save(p,'single-pixel'),'preview');
    for (const fault of ['pixel','count','both','exception']){
      await p.evaluate(f=>{window.fault=f;},fault);
      await p.locator('#tiny').click();
      await p.waitForSelector('#controlCheck[data-check=failed]');
      assert.match(await p.textContent('#controlCheck'),/Download blocked/);
      assert(await p.isDisabled('#download'));
      assert.equal(await p.locator('#result canvas').count(),0);
    }
    await p.evaluate(()=>{window.IGPrevent=window.realPrevent;});
    await p.locator('#tiny').click();await ready(p);
    // An empty selection and an image without a usable boundary fail closed.
    for(const size of [8,1]){
      await upload(await fixture(size,size));
      await p.locator('#tiny').click();
      await p.locator('#board').press('Enter');
      await p.waitForSelector('#error');
      assert(await p.isDisabled('#download'));
      assert(!await p.isVisible('#controlCheck'));
    }
    for(const [w,h,alpha,msg] of [[333,444,true,'Transparent'],[4097,20,false,'Too large'],[2049,2048,false,'Too large']]){
      await upload(await fixture(w,h,alpha));
      assert((await p.textContent('#error')).includes(msg));
      assert(await p.isDisabled('#download'));
      assert.equal(await p.locator('#result canvas').count(),0);
    }
    await p.locator('#reset').click();await ready(p);
    assert.equal(await p.locator('#radius').inputValue(),'77');
    await p.setViewportSize({width:850,height:1080});await capture(p,'tablet');
    await p.close();
    const m=await open(390,844,true);
    await m.goto(url+'?lang=nl');await ready(m);
    assert.equal(await m.locator('html').getAttribute('lang'),'nl');
    assert.equal(await m.locator('nav a').nth(1).getAttribute('href'),'../perception/index.html?lang=nl');
    assert.equal(await m.locator('#pinpoint').getAttribute('href'),'../perception/index.html?set=pinpoint&task=match&lang=nl');
    assert.equal(await m.locator('#trial').getAttribute('href'),'../research/prevention/index.html?lang=nl');
    await capture(m,'mobile-nl');
    await m.getByRole('button',{name:'Klein detail'}).tap();await ready(m);
    assert.equal(await m.textContent('#radiusValue'),'5,68 px');
    assert.match(await m.textContent('#controlCheck'),/102 pixels omgekeerd\. Identieke uitvoer/);
    await zoomCheck(m,radio.x,radio.y);
    await capture(m,'tiny-mobile');
    const origin=await m.locator('#ring').boundingBox();
    await m.locator('#finePoint').tap({position:{x:51,y:57}});await ready(m);
    const shifted=await m.locator('#ring').boundingBox();
    assert(shifted.x<origin.x && shifted.y<origin.y);
    await m.locator('#showResult').tap();
    await m.locator('#grow').tap();await ready(m);
    assert.equal(await m.textContent('#radiusValue'),'5,76 px');
    await m.locator('#large').tap();await ready(m);
    assert(!await m.isVisible('#loupe'));
    await m.locator('#board').tap({position:{x:133,y:145}});await ready(m);
    await m.locator('#showResult').tap();
    assert(await m.isVisible('#result canvas'));assert(!await m.isVisible('#ring'));
    await capture(m,'mobile-export');
    await m.locator('#showSource').tap();
    await m.locator('#micro').tap();await ready(m);
    await m.locator('#showResult').tap();await verify(m,await save(m,'mobile-micro'),'micro');
    await m.setViewportSize({width:320,height:750});await capture(m,'narrow');
    await m.locator('#withhold').tap();await ready(m);
    await m.locator('#tiny').tap();await ready(m);
    await zoomCheck(m,radio.x,radio.y);
    await capture(m,'narrow-tiny');
    await m.locator('#micro').tap();await ready(m);
    assert(!await m.isVisible('#loupe'));
    assert.deepEqual(issues,[]);
    console.log('PASS',browser.version(),'desktop, tablet, mobile, downloaded PNGs, 8× views, control pixels, mismatch rejection, stale download cancellation, privacy');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
