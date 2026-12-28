// Wrap the four original PNGs in a classic script for readable file: canvases.
// Usage: node tools/auto-offline.cjs path/to/staged-offline-root
'use strict';
const fs=require('node:fs'),path=require('node:path');
if(!process.argv[2])throw Error('Provide the staged offline root');
const dest=fs.realpathSync(path.join(process.argv[2],'auto'));
const root=path.resolve(__dirname,'..');
if(dest===fs.realpathSync(path.join(root,'auto')))throw Error('Do not build in the source tree');
const page=path.join(dest,'index.html');
const html=fs.readFileSync(page,'utf8'),loader='<script defer src="app.js"></script>';
if(!html.includes(loader)||html.includes('src="examples.js"'))throw Error('Expected an unbuilt copy of auto/index.html');
const samples={};
for(const name of ['radio','case','espresso','trainer']){
  const png=fs.readFileSync(path.join(root,'research/contour/captures/'+name+'-clean.png'));
  samples[name]='data:image/png;base64,'+png.toString('base64');
}
fs.writeFileSync(path.join(dest,'examples.js'),'window.IGAutoExamples='+JSON.stringify(samples)+';\n',{flag:'wx'});
fs.writeFileSync(page,html.replace(loader,'<script defer src="examples.js"></script>\n  '+loader));
