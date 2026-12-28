// node research/halo/family/check.cjs --check | <fresh JSON file>
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const read=f=>fs.readFileSync(path.resolve(__dirname,f));
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const plan=sha(read('PLAN.md'));
assert.equal(plan,'f122051ce76e5f03cfd502cad62108e561a6a28711ad192aabae50bc74110473');

async function run({src,layout}) {
  const size=640, n=size*size;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  async function load(url) {
    const image=new Image(); image.src=url; await image.decode();
    if (image.width!==size || image.height!==size) throw Error('Image size');
    return image;
  }
  const master=await load(src);
  const x=layout==='isolated'?[81,185,375,479]:[81,103,375,397];
  const y=layout==='large'?[131,247,363,479]:[131];
  const boxes=y.flatMap(v=>x.map(u=>({x:u,y:v,width:16,height:16})));
  const specs={width:size,height:size,boxes,levels:4};
  async function render(choices) {
    ctx.drawImage(master,0,0);
    choices.forEach((value,i)=>{
      const b=boxes[i];
      ctx.save();
      ctx.translate(b.x+8,b.y+8); ctx.rotate(value*Math.PI/2);
      ctx.fillStyle='rgb(255,205,45)'; ctx.fillRect(-8,-8,16,16);
      ctx.fillStyle='rgb(10,32,63)';
      for (let j=0;j<8;j++) ctx.fillRect(-1-j,j-8,2*j+2,1);
      ctx.fillRect(-2,0,4,8); ctx.restore();
    });
    const url=canvas.toDataURL('image/jpeg',.80);
    if (!url.startsWith('data:image/jpeg;')) throw Error('No JPEG');
    ctx.drawImage(await load(url),0,0);
    return ctx.getImageData(0,0,size,size);
  }
  const baseline=(await render([])).data;
  const plan=await IGHaloFamily.compile(specs,render);
  const source=await render(boxes.map(()=>0)), ref=source.data;
  const raw=IGHalo.apply(source,{boxes,steps:[]});
  const full=IGHalo.apply(source,{boxes,steps:[{type:'jpeg',grid:'aligned'}]});
  const published=plan.check(source).data;
  function changed(d,i) {
    const k=4*i;
    return ref[k]!==d[k]||ref[k+1]!==d[k+1]||ref[k+2]!==d[k+2];
  }
  const tight=new Uint8Array(n),outside=new Uint8Array(n);
  for (const b of boxes) for (let j=0;j<b.height;j++)
    tight.fill(1,(b.y+j)*size+b.x,(b.y+j)*size+b.x+b.width);
  for (const b of full.boxes) for (let j=0;j<b.height;j++)
    outside.fill(1,(b.y+j)*size+b.x,(b.y+j)*size+b.x+b.width);
  const diagonal=tight.slice();
  for (let a=1;a<4;a++) {
    const d=(await render(boxes.map(()=>a))).data;
    for (let i=0;i<n;i++) if (changed(d,i)) diagonal[i]=1;
  }
  const count=layout==='large'?128:256;
  let seed=8731;
  const pick=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>30;};
  const mismatches={core:0,diagonal:0,scheduled:0,full:0};
  const variable=tight.slice();
  let refused=0,divergent=0;
  for (let j=0;j<count;j++) {
    const marks=boxes.map((_,i)=>layout==='large'?pick():Math.floor(j/4**i)%4);
    const frame=await render(marks), trial=plan.check(frame);
    if (!trial.ok) refused++;
    else if (!published.every((x,k)=>x===trial.data[k])) divergent++;
    let t=0,d=0,s=0,f=0;
    for (let i=0;i<n;i++) {
      if (!plan.mask[i] && changed(published,i)) throw Error('External edit');
      if (!changed(frame.data,i)) continue;
      variable[i]=1;
      if (!tight[i]) t++;
      if (!diagonal[i]) d++;
      if (!plan.mask[i]) s++;
      if (!outside[i]) f++;
    }
    mismatches.core+=!!t; mismatches.diagonal+=!!d;
    mismatches.scheduled+=!!s; mismatches.full+=!!f;
  }
  const metrics={};
  for (const [mode,mask] of Object.entries({core:tight,diagonal,scheduled:plan.mask,full:outside})) {
    let area=0,missed=0,rgbL1=0;
    for (let i=0;i<n;i++) {
      area+=mask[i];
      if (variable[i]&&!mask[i]) missed++;
      const data=mode==='core'?raw.data:mask[i]?full.data:ref;
      for (let k=4*i;k<4*i+3;k++) rgbL1+=Math.abs(data[k]-baseline[k]);
    }
    metrics[mode]={area,missed,mismatches:mismatches[mode],rgbL1};
  }
  source.data[0]^=1;
  if (plan.check(source).ok) throw Error('Accepted unrelated variation');
  return {layout,marks:boxes.length,count,probes:plan.report.probes,colors:plan.report.colors,
    refused,divergent,metrics};
}

(async()=>{
  const output=process.argv[2];
  if (!output) throw Error('Pass --check or a new file path');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    const results={chrome:browser.version(),plan,inputs:{},rows:[]};
    for (const file of ['../../../src/halo.js','../../../src/halo-family.js','check.cjs']){
      results.inputs[file]=sha(read(file));
      if(file.endsWith('.js')) await page.addScriptTag({path:path.resolve(__dirname,file)});
    }
    for (const item of ['case','espresso','radio','trainer']) {
      const file='../../auto/captures/'+item+'-clean.png',bytes=read(file);
      results.inputs[file]=sha(bytes);
      for (const layout of ['isolated','pairs','large']) {
        const r=await page.evaluate(run,{src:'data:image/png;base64,'+bytes.toString('base64'),layout});
        console.log(item,layout,r.probes,r.refused,r.divergent,r.metrics);
        results.rows.push({item,...r});
      }
    }
    if(output==='--check') assert.deepEqual(results,JSON.parse(read('results.json')));
    else fs.writeFileSync(output,JSON.stringify(results,null,2)+'\n',{flag:'wx'});
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
