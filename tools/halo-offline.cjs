// Bundle the free JPEG demonstration into one portable HTML file.
// node tools/halo-offline.cjs new-file.html [nl|en]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const [file,lang='en']=process.argv.slice(2);
if(!file||!['nl','en'].includes(lang))throw Error('Provide a fresh output HTML path and optional nl or en');
const read=f=>fs.readFileSync(path.resolve(__dirname,'../halo',f),'utf8').replaceAll('\r\n','\n');
const digest=text=>"'sha256-"+createHash('sha256').update(text).digest('base64')+"'";
const scripts=[],styles=[];
let page=read('index.html').replace(/<script defer src="([^"]+)"><\/script>/g,(_,src)=>{
  const js=read(src);
  if(/<\/script/i.test(js))throw Error('Not safe to embed '+src);
  scripts.push(js);return '';
}).replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,href)=>{
  const css=read(href);styles.push(digest(css));return '<style>'+css+'</style>';
});
const source=scripts.join('\n');
page=page.replace("script-src 'self' file:",'script-src '+digest(source))
  .replace("style-src 'self' file:",'style-src '+styles.join(' '))
  .replace('<html lang="en">','<html lang="en" data-default="'+lang+'">')
  .replace('href="../index.html"','href="https://brixxs.github.io/imageguard/"')
  .replace('</body>',()=>'<script>'+source+'</script>\n</body>')
  .replace('</html>',()=>'<!--\n'+read('../LICENSE')+'-->\n</html>');
fs.writeFileSync(file,page,{flag:'wx'});
