/* Apply frozen decisions to candidate images without seeing variant labels. */
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage();
  await p.addScriptTag({path:path.join(root,'src/seal.js')});
  const rows=[];
  for(const entry of report.files){
    const data=fs.readFileSync(path.join(root,'research/outputs',entry.name));
    if(require('node:crypto').createHash('sha256').update(data).digest('hex')!==entry.sha256)throw Error('Input hash mismatch');
    const det=await p.evaluate(async url=>{
      const i=new Image();i.src=url;await i.decode();
      const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
      c.getContext('2d').drawImage(i,0,0);
      return IGSeal.detect(c)
    },'data:image/png;base64,'+data.toString('base64'));
    const color=entry.subtle?.correlation,light=entry.seal?.correlation;
    rows.push({file:entry.name,color,light,positiveColor:color>.13,positiveLight:light>.06,blind:det.found,blindScore:det.score,alignment:det.alignmentScore});
  }
  console.table(rows);
  fs.writeFileSync(process.argv[3],JSON.stringify(rows,null,2)+'\n');
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
