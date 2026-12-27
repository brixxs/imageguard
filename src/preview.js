/* One-frame disclosure experiment. This export does NOT provide access control.
 * Two public renderings together are enough to recover the visible detail.
 * No unmasked original, file metadata, private signal or file name is embedded.
 */
(function(root){
  'use strict';
  async function makePreview(source, {first,second,example=false,strength=1,language='en'}={}) {
    const nl = language === 'nl';
    const {width:w,height:h}=source;
    if(Math.min(w,h)<96)throw Error('Kies voor de webversie een foto van minstens 96 × 96 pixels.');
    if(!second && !example)throw Error('Kies eerst het tweede detail op de foto.');
    const copied=document.createElement('canvas');
    copied.width=w;copied.height=h;
    copied.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0);
    const opts={mode:'veil',strength,example};
    const a=await ImageGuard.protect(copied,{...opts,focus:first});
    const b=await ImageGuard.protect(copied,{...opts,focus:second||{x:.728,y:.47}});
    const d=Math.hypot((a.focus.x-b.focus.x)*w,(a.focus.y-b.focus.y)*h);
    if(d<.255*strength*Math.min(w,h))throw Error('Kies twee details die verder uit elkaar liggen of verklein de afscherming.');
    // One img element, atomic swap, no crossfade or partial display of the original.
    // Escape the close tag so the generator also works in a bundled HTML build.
    const html=`<!doctype html><html lang="${nl ? 'nl' : 'en'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Brixxs ImageGuard · ${nl ? 'Voorvertoning' : 'Preview'}</title>
<style>
*{box-sizing:border-box}body{background:#f7f6f1;color:#16382d;text-align:center;margin:0;font:15px/1.5 system-ui,sans-serif}
main{width:min(100%,78vh,900px);margin:auto;padding:16px}
h1{font-size:19px;letter-spacing:-.7px;margin:0 0 12px}
img{display:block;width:100%;height:auto;max-height:70vh;object-fit:contain}
button{color:white;background:#164b3c;border:0;border-radius:10px;font:600 15px system-ui;padding:13px 22px;cursor:pointer}
p{margin:12px auto;font-size:14px}small{display:block;margin:12px 0;color:#586860}</style></head>
<body><main><h1>Brixxs ImageGuard</h1>
<img alt="${nl ? 'Voorvertoning met één afgeschermd detail' : 'Preview showing one detail at a time'}" width="${w}" height="${h}" src="${a.canvas.toDataURL('image/png')}">
<p aria-live="polite">Detail 1 ${nl ? 'is bedekt.' : 'is masked.'}</p><button>${nl ? 'Bekijk detail 1' : 'Show detail 1'}</button>
<small>${nl ? 'Je kunt de twee details om de beurt bekijken.' : 'You can view the two details one at a time.'}</small></main>
<script>
const photo=document.querySelector('img'), button=document.querySelector('button'), statusLine=document.querySelector('p');
const views=[photo.src,'${b.canvas.toDataURL('image/png')}']; let active=0;
button.onclick=()=>{active=1-active; photo.src=views[active]; statusLine.textContent='Detail '+(active+1)+' ${nl ? 'is bedekt.' : 'is masked.'}';button.textContent='${nl ? 'Bekijk detail ' : 'Show detail '}'+(active+1)};
<\/script></body></html>`;
    return new Blob([html],{type:'text/html;charset=utf-8'});
  }
  // The static page is intentionally independent from the interactive viewer.
  // Its entire input is the already-rendered, flattened output and a locale.
  function staticPage(masked, {language='en'}={}) {
    const nl=language==='nl';
    const html=`<!doctype html><html lang="${nl?'nl':'en'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Brixxs ImageGuard · ${nl?'Statische afbeelding':'Static image'}</title>
<style>body{display:grid;place-items:center;min-height:100vh;background:#f7f6f1;margin:0}img{display:block;max-width:100%;max-height:100vh;object-fit:contain}</style>
</head><body><img alt="${nl?'Afbeelding met een afgedekt detail':'Image with one masked detail'}" src="${masked.toDataURL('image/png')}"></body></html>`;
    return new Blob([html],{type:'text/html;charset=utf-8'});
  }
  root.IGPreview=Object.freeze({export:makePreview,staticPage});
})(window);
