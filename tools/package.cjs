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
    .replaceAll('="../research/prevention/index.html','="'+full+'research/prevention/index.html')
    .replaceAll('="research/prevention/index.html','="'+full+'research/prevention/index.html')
    .replaceAll('="../research/contour/index.html','="'+full+'research/contour/index.html')
    .replaceAll('="../research/field/index.html','="'+full+'research/field/index.html')
    .replaceAll('="research/field/index.html','="'+full+'research/field/index.html')
    .replaceAll('="../research/ends/index.html','="'+full+'research/ends/index.html')
    .replaceAll('="../research/auto/index.html','="'+full+'research/auto/index.html')
    .replaceAll('="../research/shared/index.html','="'+full+'research/shared/index.html')
    .replaceAll('="../research/twins/index.html','="'+full+'research/twins/index.html')
    .replaceAll('="research/twins/index.html','="'+full+'research/twins/index.html')
    .replaceAll('="../experiment/index.html','="'+full+'experiment/index.html');
  if(f==='research/ends/match.html'&&kind==='offline') s=s.replace('href="index.html"', 'href="'+full+'research/ends/index.html"');
  if(f==='research/index.html') s=s.replace(/href="([A-Za-z0-9_./-]+\.md)"/g,(_,p)=>'href="'+source+'research/'+p+'"');
  fs.writeFileSync(out,s);
 }else fs.copyFileSync(path.join(root,f),out);
}
for (const f of ['LICENSE','index.html','studio.js','style.css','src/preview.js','src/sample.js','src/signal.js','src/seal.js','src/guard.js','src/editions.js','trace/index.html','trace/trace.js','trace/trace.css']) copy(f);
for (const f of ['src/field.js','field/index.html','field/editor.css','field/editor.js','field/proof.html','field/proof.js','field/proof.css','src/prevent.js','prevent/index.html','prevent/prevent.css','prevent/prevent.js',
  'perception/index.html','perception/perception.css','perception/perception.js']) copy(f);
for(const f of ['src/contour.js','contour/index.html','contour/editor.js','contour/editor.css','research/contour/targets.js'])copy(f);
for(const f of ['halo/index.html','halo/app.js','halo/app.css','src/halo.js','src/halo-consensus.js','src/halo-bridge.js'])copy(f);
for(const f of ['auto/index.html','auto/app.css','auto/app.js','src/auto.js','src/spread.js'])copy(f);
for(const f of ['ends/index.html','ends/app.js','ends/app.css','src/ends.js','research/ends/fixture.js',
  'research/ends/match.html','research/ends/match.js','research/ends/match.css'])copy(f);
for(const object of ['rack','console']){
 const marks=['A','B','shared','A-5','B-5','shared-5'];
 if(kind==='site')marks.push('bright','neutral');
 for(const mark of marks)copy('research/ends/captures/'+object+'-'+mark+'.png');
}
for(const object of ['case','radio','trainer','espresso']){
 for(const v of (kind==='site'?['clean','shape','random','spread','soft','strong']:['clean','shape','spread']))copy('research/auto/captures/'+object+'-'+v+'.png');
 for(const v of ['clean','medium'])copy('research/contour/captures/'+object+'-'+v+'.png');
 if(kind==='site')copy('assets/'+object+'.png');
 for(const v of ['clean','quiet'])copy('research/field/captures/'+object+'-'+v+'.png');
 for(const v of ['clean','guard','pinpoint'])copy('research/prevention/captures/'+object+'-'+v+'.png');
}
for(const f of ['index.html','app.js','app.css'])copy('shared/'+f);
for(const size of ['large','fine'])for(const variant of ['A','B','shared'])copy('research/shared/'+size+'-'+variant+'-640.png');
if(kind==='site'){
 for(const dir of ['auto','auto/gemini','ends']){
  for(const f of ['index.html','study.css','study.js','study-data.js'])copy('research/'+dir+'/'+f);
 }
 for(let i=1;i<=8;i++){
  copy('research/ends/outputs/K0'+i+'.png');
  copy('research/ends/outputs/G0'+i+'.jpg');
  if(i<=4)copy('research/auto/gemini/outputs/A0'+i+'.jpg');
 }
 for(const name of fs.readdirSync(path.join(root,'research/auto/outputs')))if(/^[AB][0-9]{2}\.png$/.test(name))copy('research/auto/outputs/'+name);
 for(const f of ['index.html','model.css','model.js','model-data.js'])copy('research/shared/'+f);
 for(const name of fs.readdirSync(path.join(root,'research/shared/outputs')))if(/^S[0-9]{2}\.png$/.test(name))copy('research/shared/outputs/'+name);
 for(const f of ['index.html','twins.css','twins.js','study-data.js'])copy('research/twins/'+f);
 for(const dir of ['inputs','outputs']){
  const part='research/twins/'+dir;
  for(const name of fs.readdirSync(path.join(root,part)))if(/\.(png|jpg)$/.test(name))copy(part+'/'+name);
 }
 for(const f of ['index.html','study.css','study.js','study-data.js','edge.html','edge.js','edge.css'])copy('research/contour/'+f);
 for(const name of fs.readdirSync(path.join(root,'research/contour/outputs')))if(/^R[0-9]{2}\.png$/.test(name))copy('research/contour/outputs/'+name);
 for(const f of ['index.html','results.css','results.js','data.js'])copy('research/field/'+f);
 for(const dir of ['captures','outputs']){
  const part='research/field/'+dir;
  for(const name of fs.readdirSync(path.join(root,part)))if(/\.(png|jpg)$/.test(name))copy(part+'/'+name);
 }
 for(const f of ['index.html','results.css','results.js']) copy('research/prevention/'+f);
 for(const dir of ['captures','outputs']){
  const part='research/prevention/'+dir;
  for(const name of fs.readdirSync(path.join(root,part))) if(/\.(png|jpg)$/.test(name))copy(part+'/'+name);
 }
 fs.writeFileSync(path.join(dest,'.nojekyll'),'');
 for(const f of ['research/index.html','research/trials.js','research/metingen.csv','experiment/index.html','experiment/study.js','experiment/study.css','experiment/data.js']) copy(f);
 for(const d of ['research/captures','research/outputs','research/holdout','research/editions/outputs','research/editions/captures']){
  for(const name of fs.readdirSync(path.join(root,d))) if(/\.png$/.test(name))copy(d+'/'+name);
 }
}else{
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'contour-offline.cjs'),dest]);
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'auto-offline.cjs'),dest]);
 fs.writeFileSync(path.join(dest,'START.txt'),[
 'Brixxs ImageGuard 0.9.0 | MIT', '',
 'Start with halo/index.html. Compare a tight selection and a JPEG-aware repair.',
 'Try the four-arrow challenge, then choose a local image. Check the result before sharing.',
 'The image history and selected area matter. Unknown transformations may leave traces.', '',
 'Open ends/index.html for straight strokes with faint side marks in original artwork.',
 'Check which marks change. This tool left all four sample photographs unchanged.',
 'Open research/ends/match.html to compare real screenshots in a blind test.', '',
 'For photographs, open auto/index.html. Compare ranked, spread and shuffled contours on a sample or your own photo.',
 'The two blind matching tests use four photos with 256 centers and a limit of 5 levels per RGB channel.',
 'The experiments have not shown that these subtle edits prevent AI copying.', '',
 'Open shared/index.html to compare two aligned variants and export a single preview.',
 'Only publish that PNG. File names and earlier versions can give away the private choice.',
 'Open contour/index.html to choose details and try four levels of contour simplification.',
 'The contour editor also links to the local four-round matching test.',
 'Open field/index.html for the 512-patch experiment, or prevent/index.html for manual selection.','Use the blind test link in the field editor to compare screenshots locally.',
 'Studio is in index.html. Use trace/index.html to make 16 editions.',
 'Keep the folder together. Chrome was used for testing. Switch to NL for Dutch.',
 'Your images stay in the browser. The research galleries and GitHub links open online.',
 'Keep your original private. In Trace lab, also save your JSON key separately. Share only the exported image.',
 'Screen captures and edits can lose the pattern. Matches may be wrong. The visible design can still be copied.',
 'The Studio interactive HTML preview contains two views. Use the detail editor or a static mask instead.',
 'Code and full study: https://github.com/brixxs/imageguard',''
 ].join('\n'));
}
