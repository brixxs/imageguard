/* node tests/ends-ui.cjs [optional QA screenshot directory]
   Editor controls, one-frame execution, file and local HTTP, no uploaded images. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const files=['ends/index.html','ends/app.css','ends/app.js','field/editor.css','auto/app.css','src/ends.js','research/ends/fixture.js'];
const out=process.argv[2];
const server=http.createServer((req,res)=>{
  const file=req.url.split('?')[0].slice(1);
  if(!files.includes(file))return res.writeHead(404).end();
  res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]);
  res.end(fs.readFileSync(path.join(root,file)));
});

async function verify(browser,url){
  const page=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true,acceptDownloads:true});
  page.setDefaultTimeout(15000);
  const errors=[],network=[],downloads=[];
  const file=url.protocol==='file:';
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('request',req=>{if(!/^(blob|data):/.test(req.url()))network.push([req.method(),req.url().split('?')[0]]);});
  page.on('download',d=>downloads.push(d.suggestedFilename()));
  const wait=state=>page.waitForSelector('body[data-state="'+state+'"]');
  const act=(key,value)=>page.click('[data-'+key+'="'+value+'"]');
  const text=id=>page.textContent('#'+id);
  const upload=file=>page.setInputFiles('#file',file);
  const screen=async(label,width=1366)=>{
    await page.setViewportSize({width,height:920});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
    if(out&&file)await page.screenshot({path:path.join(out,'ends-'+label+'.png'),fullPage:true});
  };
  const blank=async()=>{
    assert(await page.isDisabled('#save'));
    assert.equal(await page.locator('#image canvas').count(),0);
    assert(await page.evaluate(()=>[...document.querySelectorAll('canvas')].every(c=>!c.width)));
    assert.equal(await text('changed'),'—');
    assert(await page.isHidden('#pair'));
  };
  const save=async()=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
    assert.equal(download.suggestedFilename(),'imageguard-ends.png');
    const bytes=fs.readFileSync(await download.path());
    await download.delete();
    assert(await page.evaluate(async data=>{
      const image=new Image();image.src=data;await image.decode();
      const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
      const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
      const ref=window.check.edited;
      return image.width===ref.width&&image.height===ref.height&&
        ctx.getImageData(0,0,c.width,c.height).data.every((v,i)=>v===ref.data[i]);
    },'data:image/png;base64,'+bytes.toString('base64')),'PNG diverges from raw engine output');
    return bytes;
  };
  const compare=async view=>{
    await act('view',view);
    const selection=view==='sites';
    assert.equal(await page.isVisible('#marks'),selection);
    assert(await page.evaluate(key=>{
      const c=document.querySelector('#image canvas'),ref=window.check[key];
      return c.width===ref.width&&c.height===ref.height&&
        c.getContext('2d').getImageData(0,0,c.width,c.height).data.every((v,i)=>v===ref.data[i]);
    },selection?'original':view),'Mismatched '+view+' preview');
  };
  const checkPair=async(product,pattern,contrast,cap)=>{
    // Independently decode and edit the expected variant and its opposite.
    const expected=await page.evaluate(({product,pattern,contrast,cap})=>{
      const marks=product==='rack'?['LRRLLRLR','RLLRRLRL']:['DUUDDUDU','UDDUUDUD'];
      const src=marks.map(seq=>IGEndsFixture.draw(product,seq,contrast)
        .getContext('2d').getImageData(0,0,640,640));
      const dst=src.map(r=>IGEnds.apply(r,{cap}));
      const idx=pattern==='A'?0:1,original=src[idx],edited=dst[idx],diff=new ImageData(640,640);
      function changes(a,b){
        let n=0;
        for(let i=0;i<a.data.length;i+=4){
          if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2])n++;
        }
        return n;
      }
      let peak=0;
      for(let i=0;i<diff.data.length;i+=4){
        let max=0;
        for(let j=0;j<3;j++)max=Math.max(max,Math.abs(edited.data[i+j]-original.data[i+j]));
        peak=Math.max(peak,max);
        diff.data.fill(max*12,i,i+3);diff.data[i+3]=255;
      }
      window.check={original,edited,diff};
      return {metrics:[changes(...src),changes(...dst),edited.sites.length,changes(original,edited),peak]};
    },{product,pattern,contrast,cap});
    const actual=await page.evaluate(()=>['inputDiff','outputDiff','selected','changed','maxDelta'].map(id=>
       Number(document.getElementById(id).textContent.split(' / ')[0].replace(/\D/g,''))));
    assert.deepEqual(actual,expected.metrics);
    const [before,after,,,max]=actual;
    assert.equal(before,contrast?896:0);
    assert(max<=cap);
    if(contrast>2*cap){
      assert(after>0);
      assert((await text('result')).includes(String(Math.ceil(contrast/2))));
    }
    assert.equal(await page.getAttribute('#pair','data-result'),!before?'empty':after?'different':'match');
    assert.equal(await page.isDisabled('#save'),max===0);
    return {before,after,max};
  };

  await page.goto(url.href+'?object=console&pattern=B&cap=5&contrast=96&lang=nl');
  assert.equal(await page.getAttribute('[data-example=console]','aria-pressed'),'true');
  assert.equal(await page.getAttribute('[data-pattern=B]','aria-pressed'),'true');
  assert.equal(await page.getAttribute('#gallery','href'),'../research/ends/index.html?lang=nl');
  assert((await checkPair('console','B',96,5)).after>0);
  await screen('different-nl');await compare('original');
  await page.goto(url.href+'?lang=nl');
  const allowed=files.map(f=>new URL('../'+f,url).href);
  for(const [method,req] of network){assert.equal(method,'GET');assert(allowed.includes(req),req);}
  network.length=0;
  await wait('ready');await screen('desktop-nl');
  for(const product of ['rack','console']){
    await act('example',product);
    const saves=[];
    for(const pattern of ['A','B']){
      await act('pattern',pattern);
      const result=await checkPair(product,pattern,24,12);
      assert.equal(result.after,0);assert(result.max>0);
      for(const v of ['original','edited','diff','sites'])await compare(v);
      saves.push(await save());
    }
    assert(saves[0].equals(saves[1]));
    await act('pattern','A');
  }
  await act('lang','en');
  assert.equal(await page.getAttribute('html','lang'),'en');
  assert.equal(await page.getAttribute('#gallery','href'),'../research/ends/index.html');
  await screen('desktop-en');
  const initial=await text('coords');
  await page.click('#next');assert.notEqual(await text('coords'),initial);
  await page.click('#previous');assert.equal(await text('coords'),initial);
  await act('scale','actual');
  const bounds=await page.locator('#board').boundingBox();
  assert.deepEqual([bounds.width,bounds.height],[640,640]);
  await act('scale','fit');
  await page.locator('#board').tap();
  const [x,y]=(await text('coords')).match(/\d+/g).map(Number);
  assert(Math.abs(x-320)<2&&Math.abs(y-320)<2);
  await page.locator('#board').press('ArrowRight');
  assert.equal(await text('coords'),'x '+(x+1)+' · y '+y);
  await act('cap',24);
  assert.equal(await text('coords'),'x '+(x+1)+' · y '+y);
  await act('cap',12);
  await page.click('#next');
  await checkPair('console','A',24,12);
  for(const z of [3,6,12]){
    await act('zoom',z);
    const [x,y]=(await text('coords')).match(/\d+/g).map(Number);
    assert(await page.evaluate(({x,y,z})=>{
      for(const [id,key] of [['before','original'],['after','edited'],['change','diff']]){
        const c=document.getElementById(id),ref=window.check[key];
        const {width:w,height:h}=c,data=c.getContext('2d').getImageData(0,0,w,h).data;
        const left=Math.round(w/2-(x+.5)*z),top=Math.round(h/2-(y+.5)*z);
        if(!w||!h)return false;
        for(let v=0;v<h;v++)for(let u=0;u<w;u++){
          const offset=4*(Math.floor((v-top)/z)*ref.width+Math.floor((u-left)/z));
          for(let k=0;k<4;k++)if(data[4*(v*w+u)+k]!==ref.data[offset+k])return false;
        }
      }
      return true;
    },{x,y,z}),'Loupe registration at '+z+'×');
  }
  await act('zoom',6);
  await screen('mobile-en',390);await act('lang','nl');
  await screen('narrow-nl',320);await screen('tablet',768);await screen('laptop',1024);
  for(const [contrast,cap] of [[0,5],[5,3],[12,5],[48,24],[96,3],[24,12]]){
    await act('contrast',contrast);await act('cap',cap);
    await checkPair('console','A',contrast,cap);
    assert.equal(new URL(page.url()).searchParams.get('contrast'),String(contrast));
    assert.equal(new URL(page.url()).searchParams.get('cap'),String(cap));
  }
  const bytes=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=640;
    c.getContext('2d').putImageData(window.check.original,0,0);
    return c.toDataURL('image/png').split(',')[1];
  });
  const image={name:'private-name.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')};
  await upload(image);await wait('ready');
  assert(await page.isHidden('#pair')&&await page.isHidden('#settings'));
  assert(await page.isVisible('#own'));
  assert(!page.url().includes('private-name'));
  await compare('edited');await save();
  await page.click('#clear');await wait('waiting');await blank();
  const synthetic=async(w,h,opaque,type='png')=>({name:'local.'+type,mimeType:'image/'+type,
    buffer:Buffer.from(await page.evaluate(({w,h,opaque,type})=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      if(opaque)c.getContext('2d').fillRect(0,0,w,h);
      return c.toDataURL('image/'+type).split(',')[1];
    },{w,h,opaque,type}),'base64')});
  for(const size of [1,64]){
    await upload(await synthetic(size,size,true));await wait('unchanged');
    assert.equal(await text('selected'),'0');assert(await page.isDisabled('#save'));
    assert(await page.isDisabled('#next'));assert(await page.isDisabled('#previous'));
  }
  for(const type of ['jpeg','webp']){
    await upload(await synthetic(100,50,true,type));await wait('unchanged');
    assert.equal(await text('size'),'100 × 50 px');
  }
  for(const [w,h,opaque,message] of [[100,25,false,/transparantie/],[4097,1,true,/4096/],[2048,2049,true,/4096/]]){
    await upload(await synthetic(w,h,opaque));await wait('error');await blank();
    assert.match(await text('error'),message);
  }
  await upload(image);await wait('ready');
  const count=downloads.length;
  // Delay one export until the image has been replaced. A stale PNG must never download.
  await page.evaluate(()=>{
    const encode=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,type){
      HTMLCanvasElement.prototype.toBlob=encode;
      window.finish=()=>new Promise(resolve=>encode.call(this,blob=>{cb(blob);resolve();},type));
    };
  });
  await page.click('#save');
  await upload({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('broken')});
  await wait('error');await blank();
  await page.evaluate(()=>window.finish());
  await page.close();
  assert.equal(downloads.length,count);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await verify(browser,pathToFileURL(path.resolve(root,files[0])));
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    await verify(browser,new URL('http://127.0.0.1:'+server.address().port+'/'+files[0]));
    console.log('PASS stroke editor • 2 instruments, independent A/B comparisons, exports, zoom, local files, mobile, desktop, NL/EN, offline/HTTP, no uploads');
  }finally{server.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
