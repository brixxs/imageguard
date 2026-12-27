/* Combine masked measurements with the labels only after numerical evaluation. */
const fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'../research'));
const key=require('../research/key.json');
const items=[...require('../research/feature_lab/radio-classification.json'),...require('../research/holdout/classification.json')];
const rows=items.map(x=>{
 const id=x.file[0],isCase=id>='K',pair=key[id], [mode,size]=pair.split('-');
 const photo=isCase?'Koffer':'Radio';
 const input=(isCase?'holdout/':'captures/')+pair+'.png', output='outputs/'+x.file;
 for(const f of [input,output])if(!fs.existsSync(f))throw Error(f);
 return {...x,id,photo,mode,size,input,output,criteria:mode==='veil'?[1,1,0,1,1,1]:[1,1,1,1,1,1]};
});
fs.writeFileSync('trials.js','window.TRIALS='+JSON.stringify(rows,null,2)+';\n');
fs.writeFileSync('metingen.csv','proef,onderwerp,referentie,px,kenmerk1,kenmerk2,kenmerk3,kenmerk4,kenmerk5,kenmerk6,kleur,helderheid,blind_signaal,bron,uitvoer\n'+rows.map(x=>[x.id,x.photo,x.mode,x.size,...x.criteria,x.color,x.light,x.blind,x.input,x.output].join(',')).join('\n')+'\n');
