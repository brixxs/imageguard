// node tools/contour-offline.cjs path/to/staged-offline-root
// Only the packaged file: build needs inline assets to keep canvases readable.
'use strict';
const fs=require('node:fs'),path=require('node:path');
if(!process.argv[2])throw Error('Provide the staged offline root');
const dest=fs.realpathSync(path.join(process.argv[2],'contour'));
const root=path.resolve(__dirname,'..');
if(dest===fs.realpathSync(path.join(root,'contour')))throw Error('Do not build in the source tree');
const page=path.join(dest,'index.html');
const html=fs.readFileSync(page,'utf8');
if(!html.includes('<html lang="en">'))throw Error('Expected an unbuilt copy of contour/index.html');
const folder=path.join(dest,'demos');
fs.mkdirSync(folder);
for(const object of ['case','trainer','espresso']){
  const b64=fs.readFileSync(path.join(root,'assets',object+'.png')).toString('base64');
  fs.writeFileSync(path.join(folder,object+'.js'),"window.IGDemos."+object+"='data:image/png;base64,"+b64+"';\n");
}
fs.writeFileSync(page,html.replace('<html lang="en">','<html lang="en" data-bundled>'));
