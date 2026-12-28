/* node tests/auto-ui.cjs [optional QA screenshot directory] */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {tmpdir}=require('node:os');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const files=['auto/index.html','auto/app.css','auto/app.js','field/editor.css','src/auto.js','src/spread.js'];
const samples=['radio','case','espresso','trainer'];
const png=name=>'research/contour/captures/'+name+'-clean.png';
const assets=[...files,...samples.map(png)];
const local=name=>path.join(root,name);
const server=http.createServer((req,res)=>{
  const file=req.url.split('?')[0].slice(1);
  if(!assets.includes(file))return res.writeHead(404).end();
  res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[path.extname(file)]);
  res.end(fs.readFileSync(local(file)));
});

async function verify(browser,url,raw=false){
  const page=await browser.newPage({viewport:{width:1366,height:920},hasTouch:true,acceptDownloads:true});
  page.setDefaultTimeout(12000);
  const errors=[],network=[],downloads=[];
  const file=url.protocol==='file:';
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('request',req=>{if(!/^(blob|data):/.test(req.url()))network.push([req.method(),req.url().split('?')[0]]);});
  page.on('download',d=>downloads.push(d.suggestedFilename()));
  const wait=state=>page.waitForSelector('body[data-state="'+state+'"]');
  const act=(key,value)=>page.click('[data-'+key+'="'+value+'"]');
  const upload=file=>page.setInputFiles('#file',file);
  const text=id=>page.textContent('#'+id);
  const screen=async(label,width=1366)=>{
    await page.setViewportSize({width,height:920});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected overflow at '+width);
    if(process.argv[2]&&file&&!raw)await page.screenshot({path:path.join(process.argv[2],'auto-'+label+'.png'),fullPage:true});
  };
  const blank=async()=>{
    assert(await page.isDisabled('#save'));
    assert.equal(await page.locator('#image canvas').count(),0);
    assert(await page.evaluate(()=>[...document.querySelectorAll('canvas')].every(c=>!c.width)));
    assert.equal(await text('changed'),'—');
  };
  const save=async mode=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
    assert.equal(download.suggestedFilename(),'imageguard-auto-'+mode+'.png');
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
  const reference=async(name,options)=>{
    const data='data:image/png;base64,'+fs.readFileSync(local(png(name))).toString('base64');
    const expected=await page.evaluate(async({data,options})=>{
      const image=new Image();image.src=data;await image.decode();
      const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
      const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
      const original=ctx.getImageData(0,0,c.width,c.height);
      const {mode,cap,count}=options;
      const edited=mode==='spread'?IGSpread.apply(original,{cap,count}):IGAuto.apply(original,options);
      const diff=new ImageData(c.width,c.height);
      for(let i=0;i<diff.data.length;i+=4){
        let max=0;
        for(let j=0;j<3;j++)max=Math.max(max,Math.abs(edited.data[i+j]-original.data[i+j]));
        diff.data.fill(max*28,i,i+3);diff.data[i+3]=255;
      }
      window.check={original,edited,diff};
      const {selected,changed,maxDelta,eligible}=edited.report;
      const top=edited.sites.slice().sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x)[0];
      return {metrics:[[edited.sites.length,eligible],[selected],[changed],[maxDelta,255]],coords:'x '+top.x+' · y '+top.y};
    },{data,options});
    const actual=await page.locator('dd').evaluateAll(nodes=>nodes.map(el=>
      el.textContent.split(' / ').map(s=>Number(s.replace(/\D/g,'')))));
    assert.deepEqual(actual,expected.metrics);
    assert.equal(await text('coords'),expected.coords);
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
  if(!raw){
    await page.goto(url.href+'?mode=spread&lang=nl&object=case');
    await wait('ready');
    assert.equal(await page.getAttribute('[data-mode=spread]','aria-pressed'),'true');
    assert.equal(await page.getAttribute('[data-example=case]','aria-pressed'),'true');
    assert.match(await text('description'),/84 × 84 px/);
    await reference('case',{mode:'spread',cap:5,count:256});
    await compare('edited');
  }
  await page.goto(url.href+'?lang=nl');
  await wait(raw?'waiting':'ready');
  assert.equal(await page.getAttribute('[data-mode=shape]','aria-pressed'),'true');
  assert.equal(await page.isVisible('#offline'),raw);
  assert.equal(await page.getAttribute('#blind','href'),'../perception/index.html?set=auto&task=match&lang=nl');
  assert.equal(await page.getAttribute('#gallery','href'),'../research/auto/index.html?lang=nl');
  const allowed=(file?[...files,'auto/examples.js']:assets).map(f=>new URL('../'+f,url).href);
  for(const [method,req] of network){assert.equal(method,'GET');assert(allowed.includes(req),req);}
  network.length=0;

  if(raw)await blank();
  else{
    await screen('desktop-nl');
    await act('mode','spread');
    assert.equal(new URL(page.url()).searchParams.get('mode'),'spread');
    await reference('radio',{mode:'spread',count:256,cap:5});
    await compare('sites');await screen('spread-nl');
    await save('spread');
    const spread=await page.evaluate(()=>{
      const {original,edited}=window.check;
      const shape=IGAuto.apply(original,{mode:'shape',count:256,cap:5});
      const coverage=result=>new Set(result.sites.map(({x,y})=>Math.floor(x/84)+','+Math.floor(y/84))).size;
      const {x,y}=edited.sites[1];
      return {moreAreas:coverage(edited)>coverage(shape),different:edited.data.some((v,i)=>v!==shape.data[i]),second:'x '+x+' · y '+y};
    });
    assert(spread.moreAreas&&spread.different,'Spread should cover more radio tiles and change the output');
    await page.click('#next');assert.equal(await text('coords'),spread.second);
    await act('cap',3);await act('count',64);
    await reference('radio',{mode:'spread',count:64,cap:3});
    await compare('edited');await compare('diff');
    for(const [i,name] of samples.entries()){
      await act('example',name);await wait('ready');
      assert.equal(await page.getAttribute('[data-example='+name+']','aria-pressed'),'true');
      const options={cap:[5,9,3,5][i],count:[256,512,64,256][i],mode:i%2?'random':'shape'};
      for(const [key,value] of Object.entries(options))await act(key,value);
      await reference(name,options);
      for(const view of ['original','edited','sites','diff'])await compare(view);
      if(name==='case'){await save(options.mode);await screen('difference');}
    }
    await act('lang','en');
    assert.equal(await page.getAttribute('html','lang'),'en');
    assert.equal(await page.getAttribute('#blind','href'),'../perception/index.html?set=auto&task=match');
    assert.equal(await page.getAttribute('#gallery','href'),'../research/auto/index.html');
    await compare('sites');
    const initial=await text('coords');
    await page.click('#next');assert.notEqual(await text('coords'),initial);
    await page.click('#best');assert.equal(await text('coords'),initial);
    await act('scale','actual');
    const bounds=await page.locator('#board').boundingBox();
    assert.deepEqual([bounds.width,bounds.height],[640,640]);
    await screen('actual');
    await act('scale','fit');
    await page.locator('#board').tap();
    const [x,y]=(await text('coords')).match(/\d+/g).map(Number);
    assert(Math.abs(x-320)<2&&Math.abs(y-320)<2);
    await page.locator('#board').press('ArrowRight');
    assert.equal(await text('coords'),'x '+(x+1)+' · y '+y);
    for(const z of [2,6,12]){
      await act('zoom',z);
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
      },{x:x+1,y,z}),'Loupe registration at '+z+'×');
    }
    await screen('mobile-en',390);await act('lang','nl');
    await screen('narrow-nl',320);await screen('tablet',768);await screen('laptop',1024);
    await act('mode','shape');
  }
  await upload(local(png('radio')));await wait('ready');
  await reference('radio',{mode:'shape',count:256,cap:5});
  await compare('sites');
  const saved=await save('shape');
  await upload({name:'edited.png',mimeType:'image/png',buffer:saved});await wait('unchanged');
  assert.equal(await text('changed'),'0');assert(await page.isDisabled('#save'));
  await page.click('#clear');await wait('waiting');await blank();
  const synthetic=async(w,h,opaque,type='png')=>({name:'local.'+type,mimeType:'image/'+type,
    buffer:Buffer.from(await page.evaluate(({w,h,opaque,type})=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      if(opaque)c.getContext('2d').fillRect(0,0,w,h);
      return c.toDataURL('image/'+type).split(',')[1];
    },{w,h,opaque,type}),'base64')});
  if(raw)for(const [w,h,type] of [[4096,1024,'jpeg'],[1024,4096,'webp']]){
    await upload(await synthetic(w,h,true,type));await wait('unchanged');
    assert.equal(await text('size'),w+' × '+h+' px');
  }
  for(const size of [1,64]){
    await upload(await synthetic(size,size,true));await wait('unchanged');
    assert.equal(await text('selected'),'0 / 0');assert(await page.isDisabled('#save'));
    assert(await page.isDisabled('#next'));assert(await page.isDisabled('#best'));
  }
  for(const [w,h,opaque,message] of [[100,25,false,/transparantie/],[4097,1,true,/4096/],[2048,2049,true,/4096/]]){
    await upload(await synthetic(w,h,opaque));await wait('error');await blank();
    assert.match(await text('error'),message);
  }
  await upload(local(png('case')));await wait('ready');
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
  const dir=fs.mkdtempSync(path.join(tmpdir(),'ig-auto-'));
  try{
    for(const name of files){
      fs.mkdirSync(path.join(dir,path.dirname(name)),{recursive:true});
      fs.copyFileSync(local(name),path.join(dir,name));
    }
    execFileSync(process.execPath,[local('tools/auto-offline.cjs'),dir]);
    await verify(browser,pathToFileURL(path.join(dir,files[0])));
    await verify(browser,pathToFileURL(local(files[0])),true);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    await verify(browser,new URL('http://127.0.0.1:'+server.address().port+'/'+files[0]));
    console.log('PASS auto editor • HTTP and offline, exact inputs, PNG, synchronized crops, shape / spread / random, NL/EN, mobile, no uploads');
  }finally{server.close();await browser.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
