// Stage only files needed in a browser. Use a fresh destination.
const fs=require('node:fs'),path=require('node:path');
const [kind,target]=process.argv.slice(2);
if(!['site','offline'].includes(kind)||!target)throw Error('node tools/package.cjs site|offline NEW-DIRECTORY');
const root=path.resolve(__dirname,'..'),dest=path.resolve(target);
const full='https://brixxs.github.io/imageguard/';
const source='https://github.com/brixxs/imageguard/blob/main/';
fs.mkdirSync(dest);
function copy(f){
 const out=path.join(dest,f);fs.mkdirSync(path.dirname(out),{recursive:true});
 if(f.endsWith('.html')){
  let s=fs.readFileSync(path.join(root,f),'utf8');
  if(kind==='offline') s=s.replaceAll('="../research/index.html','="'+full+'research/index.html')
    .replaceAll('="research/index.html','="'+full+'research/index.html')
    .replaceAll('="../experiment/index.html','="'+full+'experiment/index.html');
  if(f==='research/index.html') s=s.replace(/href="([A-Za-z0-9_./-]+\.md)"/g,(_,p)=>'href="'+source+'research/'+p+'"');
  fs.writeFileSync(out,s);
 }else fs.copyFileSync(path.join(root,f),out);
}
for (const f of ['LICENSE','index.html','studio.js','style.css','src/preview.js','src/sample.js','src/signal.js','src/seal.js','src/guard.js','src/editions.js','trace/index.html','trace/trace.js','trace/trace.css']) copy(f);
if(kind==='site'){
 fs.writeFileSync(path.join(dest,'.nojekyll'),'');
 for(const f of ['research/index.html','research/trials.js','research/metingen.csv','experiment/index.html','experiment/study.js','experiment/study.css','experiment/data.js']) copy(f);
 for(const d of ['research/captures','research/outputs','research/holdout','research/editions/outputs','research/editions/captures']){
  for(const name of fs.readdirSync(path.join(root,d))) if(/\.png$/.test(name))copy(d+'/'+name);
 }
}else{
 fs.writeFileSync(path.join(dest,'START.txt'),[
 'Brixxs ImageGuard 0.2.0 | MIT', '',
 'Open index.html for the Studio or trace/index.html to make 16 editions.',
 'Keep the folder together. Chrome was used for testing. Switch to NL for Dutch.',
 'Your images stay in the browser. The research galleries and GitHub links open online.',
 'Save your original and your private JSON key separately. Only share the exported image.',
 'Screen captures and edits can lose the pattern. Matches may be wrong. No copy prevention.',
 'The interactive HTML preview contains two views. Use a static mask to withhold a detail.',
 'Code and full study: https://github.com/brixxs/imageguard',''
 ].join('\n'));
}
