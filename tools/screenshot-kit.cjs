// Stage the public reproduction kit without anyone's outputs or accounts.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const folder=process.argv[2];if(!folder)throw Error('Provide a fresh destination folder');
fs.mkdirSync(folder);
const put=(name,data)=>{
 const file=path.join(folder,name);fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,data,{flag:'wx'});
};
const plan=read('research/twins/PLAN.md').toString();
const prompt=plan.split('\n').filter(l=>l.startsWith('> '));
assert.equal(prompt.length,1);
put('prompt.txt',prompt[0].slice(2)+'\n');
put('README.md',read('docs/KIT.md'));
put('LICENSE',read('LICENSE'));
put('requirements.txt',read('research/feature_lab/trace-requirements.txt'));
put('run.py',read('tools/kit-run.py'));
for(const f of ['score.py','templates.json'])put(f,read('research/twins/'+f));
const capture=require('../research/twins/capture.json'),order=require('../research/twins/assignment.json');
const assignment=[];
for(const [id,key] of Object.entries(order)){
 const [scale,variant,mode]=key.split('-');
 const data=read('research/twins/inputs/'+key+'.png');
 const inputSHA=sha(data);assert.equal(capture.rows.find(r=>r.id===key).screens[640],inputSHA);
 put('screens/'+id+'.png',data);
 if(mode==='clean')put('inputs/'+key+'.png',data); // reference templates for the geometric reader
 assignment.push({id,scale,variant,mode,inputSHA});
}
for(const {id,capture,inputSHA} of require('../research/shared/model.json')){
 const data=read('research/shared/'+capture);
 assert.equal(sha(data),inputSHA);put('screens/'+id+'.png',data);
 const [scale,variant]=capture.split('-');
 assignment.push({id,scale,variant,mode:'faint',inputSHA});
}
assert.equal(assignment.length,14);
put('assignment.json',JSON.stringify(assignment,null,2)+'\n');
put('results/README.txt','Keep the first original result from each request here, named T01.jpg, T02.png, etc.\n');
put('trials.csv','id,status,model_label,date_utc,notes\n'+assignment.map(r=>r.id+',,,,\n').join(''));
console.log('Reproduction kit ready. 14 neutral screenshots, local scorer, no generated results.');
