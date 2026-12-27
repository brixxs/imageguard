/* Compile the public study JSON for use over file:// without any fetch requests. */
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'), dir=path.join(root,'research/editions');
const json=f=>JSON.parse(fs.readFileSync(path.join(dir,f+'.json')));
const rows=json('draw').flatMap(({name,names,marked,slot})=>{
  const reports=['seed','other'].map(s=>json('scores/raw/'+name+'-polygon-'+s).files);
  return [marked,1-marked].map(i=>{
    const f=reports[0][i+2];
    if(f.name!==names[i]+'.png') throw Error('Unexpected image order');
    return {name,file:f.name,slot:i===marked?slot:null,release:f.release,
      correlations:Object.values(f.correlations),margin:f.margin,alignment:f.ncc_after,
      wrongKey:reports[1][i+2].release};
  });
});
fs.writeFileSync(path.join(root,'experiment/data.js'),'window.studyData='+JSON.stringify(rows,null,2)+';\n');
