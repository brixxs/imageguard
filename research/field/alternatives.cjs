// Positive control for what is actually removed. This is a separate, local
// experiment with deliberately constructed inputs, without a generative tool.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const output=path.resolve(process.argv[2]||'.lab/alternatives.json');
const archive=require('./capture.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
const sizes=[320,640,960];
const uri=b=>'data:image/png;base64,'+b.toString('base64');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0}canvas{display:block;width:640px}</style>');
  await p.addScriptTag({path:path.join(root,'src/field.js')});
  const rows=[];
  for(const name of ['radio','case','trainer','espresso']){
   const file=fs.readFileSync(path.join(root,'assets/'+name+'.png'));
   const record=archive.rows.find(r=>r.object===name&&r.mode==='quiet'&&r.request===512);
   const meta=await p.evaluate(async url=>{
     const image=new Image();image.src=url;await image.decode();
     const canvas=()=>{const c=document.createElement('canvas');c.width=c.height=1024;return c};
     const orig=canvas();orig.getContext('2d').drawImage(image,0,0);
     const recipe={count:512,mode:'quiet'},base=IGField.apply(orig,recipe);
     const [a,b]=[canvas(),canvas()];
     const ref=base.canvas.getContext('2d').getImageData(0,0,1024,1024);
     const one=orig.getContext('2d').getImageData(0,0,1024,1024);
     const two=orig.getContext('2d').getImageData(0,0,1024,1024);
     let state=123407,changed=0;
     const signs=[];
     for(const [x,y] of base.centers){
       state=(1664525*state+1013904223)>>>0;
       const s=state>=2147483648?1:-1;signs.push(s);
       for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++)if(u*u+v*v<=16){
          const k=4*((y+v)*1024+x+u);
          for(let c=k;c<k+3;c++){
            one.data[c]=ref.data[c]+6*s;two.data[c]=ref.data[c]-6*s;
          }
          if(one.data[k]!==two.data[k])changed++;
       }
     }
     a.getContext('2d').putImageData(one,0,0);b.getContext('2d').putImageData(two,0,0);
     const aa=IGField.apply(a,recipe),bb=IGField.apply(b,recipe);
     window.testViews={a,b,aa:aa.canvas,bb:bb.canvas,base:base.canvas};
     window.targets=base.centers.map(([x,y],i)=>[x,y,signs[i]]);
     const png=base.canvas.toDataURL();
     return {count:base.count,changed,radius:base.radius,verified:[base,aa,bb].every(r=>r.verified),
       sameSites:[aa,bb].every(r=>JSON.stringify(r.centers)===JSON.stringify(base.centers)),
       samePNG:aa.canvas.toDataURL()===png&&bb.canvas.toDataURL()===png};
   },uri(file));
   assert(meta.samePNG&&meta.sameSites&&meta.verified&&meta.count===512&&meta.radius===4&&meta.changed===25088);
   for(const size of sizes){
     const hashes={},data={};
     for(const source of ['a','b','aa','bb','base']){
       await p.evaluate(({source,size})=>{const c=testViews[source];c.style.width=size+'px';document.body.replaceChildren(c)},{source,size});
       const bytes=await p.locator('canvas').screenshot();
       hashes[source]=sha(bytes); data[source]=uri(bytes);
     }
     const read=await p.evaluate(async ({size,data})=>{
       const pixels={};
       for(const [key,src] of Object.entries(data)){
         const im=new Image();im.src=src;await im.decode();
         const c=document.createElement('canvas');c.width=c.height=size;
         const ctx=c.getContext('2d');ctx.drawImage(im,0,0);pixels[key]=ctx.getImageData(0,0,size,size).data;
       }
       function scores(first,second){
         let correct=0,ties=0,wrong=0;
         for(const [x,y,sign] of targets){
           const u=Math.floor((x+.5)*size/1024),v=Math.floor((y+.5)*size/1024);
           const k=4*(u+size*v);
           const sum=src=>pixels[src][k]+pixels[src][k+1]+pixels[src][k+2];
           const result=sign*(sum(first)-sum(second));
           if(result===0)ties++;else if(result>0)correct++;else wrong++;
         }
         return {correct,ties,wrong};
       }
       return {raw:scores('a','b'),published:scores('aa','bb')};
     },{size,data});
     assert.equal(hashes.aa,hashes.bb);assert.equal(hashes.aa,hashes.base);
     if(archive.chrome===browser.version())assert.equal(hashes.base,record.screens[size]);
     assert.notEqual(hashes.a,hashes.b);
     assert.equal(read.published.ties,512);
     rows.push({object:name,size,...meta,...read,hashes});
     console.log(name,size,read);
   }
  }
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify({chrome:browser.version(),script:sha(fs.readFileSync(__filename)),rows},null,2)+'\n',{flag:'wx'});
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
