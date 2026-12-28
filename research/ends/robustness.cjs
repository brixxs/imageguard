// Supplementary order test on fixed synthetic captures. No provider calls.
// Requires Chrome, the project's Playwright and Python evaluation dependencies.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const local=name=>path.resolve(__dirname,name);
const python=process.env.PYTHON||local('../../.venv/bin/python');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=f=>fs.readFileSync(local(f));
const frozen=name=>Object.fromEntries(read(name).toString().trim().split('\n').map(s=>s.split('  ').reverse()));
const lock=frozen('frozen.sha256'),old=frozen('../auto/frozen.sha256');
const inputs=require('./capture.json'),layout=require('./layout.json');
const reportPath=local('robustness.json');
const modes=[];
for(const side of [640,512,320])for(const quality of [null,.98,.90,.75])modes.push({side,quality});
function png(name,archive=lock,folder=''){
 const bytes=read(folder+name);
 assert.equal(sha(bytes),archive[name],name);
 return 'data:image/png;base64,'+bytes.toString('base64');
}

// All pixel operations below execute in the browser. The processor sees only
// one frame. Labels and support masks enter the comparison after each call.
function browserHelpers(){
 const canvas=n=>{
   const c=document.createElement('canvas');
   c.width=c.height=n;return c;
 };
 const context=c=>c.getContext('2d',{willReadFrequently:true});
 const rgba=c=>context(c).getImageData(0,0,c.width,c.height);
 const raster=frame=>{
   const c=canvas(frame.width);context(c).putImageData(new ImageData(frame.data,c.width,c.height),0,0);
   return c;
 };
 async function decode(url,n){
   const image=new Image();image.src=url;await image.decode();
   if(image.naturalWidth!==n||image.naturalHeight!==n)throw Error('Incorrect image size');
   const c=canvas(n);context(c).drawImage(image,0,0);return c;
 }
 function resize(c,n){
   if(c.width===n)return c;
   const dest=canvas(n),ctx=context(dest);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
   ctx.drawImage(c,0,0,n,n);return dest;
 }
 async function transform(raw,setting){
   const {side,quality}=setting;
   let c=resize(raster(raw),side),jpeg=null;
   if(quality!==null){
     jpeg=c.toDataURL('image/jpeg',quality);
     if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('JPEG unavailable');
     c=await decode(jpeg,side);
   }
   const frame=rgba(resize(c,640));
   return {frame,jpeg,png:raster(frame).toDataURL()};
 }
 function process(raw){
   const result=IGEnds.apply(raw,{cap:12});
   return {result,png:raster(result).toDataURL()};
 }
 function compare(a,b,mask){
   let pixels=0,maxDelta=0,outside=0,totalAbsoluteDelta=0;
   const arms=Array(8).fill(0);
   for(let p=0;p<640*640;p++){
     const i=4*p;
     if(a.data[i+3]!==255||b.data[i+3]!==255)throw Error('Expected opaque pixels');
     let peak=0;
     for(let j=i;j<i+3;j++){
       const d=Math.abs(a.data[j]-b.data[j]);peak=Math.max(peak,d);totalAbsoluteDelta+=d;
     }
     if(!peak)continue;
     pixels++;maxDelta=Math.max(maxDelta,peak);
     if(mask[p])arms[mask[p]-1]++;else outside++;
   }
   return {pixels,maxDelta,totalAbsoluteDelta,outsideArms:outside,indicators:arms.filter(Boolean).length,arms};
 }
 window.setup=async(urls,geometry,object)=>{
   const [a,b,shared]=await Promise.all(urls.map(async u=>rgba(await decode(u,640))));
   const mask=new Uint8Array(640*640);
   for(const [i,{x,y,w,h,reach,thickness:t}] of geometry.entries()){
     function fill(x0,y0,dx,dy){
       for(let v=y0;v<y0+dy;v++)for(let u=x0;u<x0+dx;u++)mask[v*640+u]=i+1;
     }
     if(object==='rack'){
       fill(x-reach,y+h-t,reach,t);fill(x+w,y+h-t,reach,t);
     }else{
       fill(x+w-t,y-reach,t,reach);fill(x+w-t,y+h, t,reach);
     }
   }
   const diff=compare(a,b,mask);
   if(diff.pixels!==896||diff.maxDelta!==24||diff.outsideArms||diff.arms.some(x=>x!==112))
     throw Error('Unexpected raw pair');
   const forward=process(a),reverse=process(b);
   if(compare(forward.result,shared,mask).pixels||compare(reverse.result,shared,mask).pixels)
     throw Error('Unexpected publication baseline');
   window.compareOrder=async setting=>{
     const preA=await transform(a,setting),preB=await transform(b,setting);
     const editA=process(preA.frame),editB=process(preB.frame);
     const postA=await transform(forward.result,setting),postB=await transform(reverse.result,setting);
     function inspection(input,output){
       const edit=compare(input.frame,output.result,mask);
       const {sites,report}=output.result;
       if(edit.pixels!==report.changed||edit.maxDelta!==report.maxDelta||edit.maxDelta>12)
         throw Error('Edit budget or count failed');
       return {sites:sites.length,eligiblePairs:report.eligible,skippedPairs:report.skipped,edit};
     }
     return {A:inspection(preA,editA),B:inspection(preB,editB),
       transformedInputs:compare(preA.frame,preB.frame,mask),
       transformFirst:compare(editA.result,editB.result,mask),
       publishFirst:compare(postA.frame,postB.frame,mask),
       samePNG:postA.png===postB.png,sameJPEG:postA.jpeg===null?null:postA.jpeg===postB.jpeg,
       data:{rawA:preA.png,rawB:preB.png,editedA:editA.png,editedB:editB.png,public:postA.png}};
   };
 };
 window.photo=async url=>{
   const frame=rgba(await decode(url,640)),{result}=process(frame);
   const comparison=compare(frame,result,new Uint8Array(640*640));
   if(comparison.pixels!==result.report.changed||comparison.maxDelta>12)throw Error('Photograph check');
   return {sites:result.sites,report:result.report};
 };
}

async function run(folder){
 for(const name of ['../../src/ends.js','layout.json','capture.json','score.py','../field/fidelity.py'])
   assert.equal(sha(read(name)),lock[name],name);
 const browser=await chromium.launch({channel:'chrome'});
 const rows=[],photos=[],manifest=[],chrome=browser.version();
 try{
   const p=await browser.newPage({deviceScaleFactor:1});
   await p.addScriptTag({path:local('../../src/ends.js')});
   await p.evaluate(browserHelpers);
   for(const object of ['rack','console']){
     const urls=['A','B','shared'].map(name=>png('captures/'+object+'-'+name+'.png'));
     await p.evaluate(({urls,geometry,object})=>setup(urls,geometry,object),{urls,geometry:layout[object],object});
     for(const setting of modes){
       const {data,...result}=await p.evaluate(s=>compareOrder(s),setting);
       const row={object,...setting,...result,files:{}};
       assert.equal(row.publishFirst.pixels,0);assert(row.samePNG);assert.notEqual(row.sameJPEG,false);
       if(setting.side===640&&setting.quality===null)assert.equal(row.transformFirst.pixels,0);
       for(const [name,url] of Object.entries(data)){
         const id='input'+manifest.length,output=id+'.png';
         const bytes=Buffer.from(url.split(',')[1],'base64');
         fs.writeFileSync(path.join(folder,output),bytes,{flag:'wx'});
         row.files[name]={id,sha256:sha(bytes)};
         manifest.push({id,object,output});
       }
       rows.push(row);
     }
   }
   for(const object of ['case','espresso','radio','trainer']){
     const name='captures/'+object+'-clean.png';
     const photo=await p.evaluate(u=>window.photo(u),png(name,old,'../auto/'));
     photos.push({object,inputSHA:old[name],...photo});
   }
 }finally{await browser.close()}

 // Use the frozen reader unchanged. These are local transformations only.
 const sheet=path.join(folder,'manifest.json'),out=path.join(folder,'readings.json');
 fs.writeFileSync(sheet,JSON.stringify(manifest),{flag:'wx'});
 execFileSync(python,['-B',local('score.py'),'--root',__dirname,'--manifest',sheet,'--out',out]);
 const scored=JSON.parse(fs.readFileSync(out));
 const lookup=new Map(scored.rows.map(r=>[r.id,r]));
 assert.equal(scored.script_sha256,lock['score.py']);
 assert.equal(scored.registration_sha256,lock['../field/fidelity.py']);
 for(const row of rows){
   for(const ref of Object.values(row.files)){
     const prediction=lookup.get(ref.id);
     assert.equal(prediction.sha256,ref.sha256);assert.equal(prediction.object,row.object);
     ref.status=prediction.status;ref.reading=prediction.reading;
   }
   const truth=inputs.patterns[row.object];
   function calls(a,b){
     const x=row.files[a],y=row.files[b];
     if(x.status!=='ok'||y.status!=='ok')return null;
     return Array.from(x.reading,(v,i)=>{
       const w=y.reading[i];
       if(v==='?'||w==='?')return 'uncertain';
       if(v===truth[0][i]&&w===truth[1][i])return 'tracked';
       return v===w?'constant':'inverted';
     });
   }
   row.originalCalls=calls('rawA','rawB');
   row.editedCalls=calls('editedA','editedB');
   console.log(row.object,row.side,row.quality,row.transformFirst.pixels,row.transformFirst.outsideArms,
     row.A.sites,row.B.sites,row.originalCalls?.filter(x=>x==='tracked').length,
     row.editedCalls?.filter(x=>x==='tracked').length,row.files.public.reading);
 }
 console.log(photos.map(p=>[p.object,p.sites.length,p.report.changed]));
 return {protocol:'ends-order-1',chrome,cap:12,contrast:24,script_sha256:sha(read('robustness.cjs')),
   editor_sha256:lock['../../src/ends.js'],reader_sha256:lock['score.py'],capture_sha256:lock['capture.json'],
   opencv:scored.opencv,pillow:scored.pillow,numpy:scored.numpy,rows,photos};
}

(async()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'imageguard-ends-'));
 try{
   const payload=JSON.stringify(await run(folder),null,2)+'\n';
   if(process.argv.includes('--check'))assert.equal(sha(payload),sha(read('robustness.json')));
   else fs.writeFileSync(reportPath,payload,{flag:'wx'});
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1;});
