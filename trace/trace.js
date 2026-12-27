(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const nl = new URLSearchParams(location.search).get('lang')==='nl';
  const t = (en, dutch) => nl ? dutch : en;
  const pad = n => String(n).padStart(2,'0');
  if (nl) {
    document.documentElement.lang='nl';
    for (const e of document.querySelectorAll('[data-nl]')) e.textContent=e.dataset.nl;
    for (const e of document.querySelectorAll('[data-page]')) e.href=e.dataset.page+'?lang=nl';
    Object.assign($('language'),{href:'?lang=en',lang:'en',textContent:'EN'});
  }
  let source, marked, candidate, filename='radio.png', candidateName, slot=5;
  let seed=IGEditions.makeSeed(), read=false, busy=false, pendingSave=false;
  const format='Brixxs-ImageGuard-16-v1';
  const label=()=>t('Key ','Sleutel ')+seed.slice(0,8);
  const note=text=>{$('message').textContent=text;};
  const edition=slot=>t('Edition ','Versie ')+pad(slot+1);

  function save(blob,name) {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download=name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  async function decode(url){
    const img=new Image();
    img.src=url;
    await img.decode();
    const s=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*s));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*s));
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas;
  }
  function display(){
    $('make').setAttribute('aria-pressed',String(!read));
    $('read').setAttribute('aria-pressed',String(read));
    $('maker').hidden=read;
    $('reader').hidden=!read;
    $('seed').textContent=label();
    $('open').textContent=read?t('Open screenshot','Open screenshot'):t('Open photo','Open foto');
    $('filename').textContent=read?candidateName||t('No screenshot yet','Nog geen screenshot'):filename;
    const c=read?candidate:marked;
    if (c) c.setAttribute('aria-label',read?candidateName:edition(slot));
    $('picture').replaceChildren(...(c?[c]:[]));
    if (read) {
      if (!candidate) {
        $('verdict').textContent=t('Ready to check','Klaar voor controle');
        $('details').textContent=t('Try the marked copy below or open a screenshot.','Probeer hieronder je versie of open een screenshot.');
      } else {
        const {slot:id,score,margin}=IGEditions.detect(candidate,seed);
        $('verdict').textContent=id==null?t('Inconclusive','Geen uitsluitsel'):edition(id);
        $('details').textContent=t('Check score ','Controlescore ')+score.toFixed(2)+
          t('  ·  Margin ','  ·  Marge ')+margin.toFixed(2)+t('  ·  Experimental','  ·  Experimenteel');
      }
    }
  }
  function render(){
    marked=IGEditions.mark(source,seed,slot);
    [...$('grid').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===slot)));
    display();
  }
  function mode(value){read=value; note('');display();}
  function example(){
    candidate=marked; candidateName=t('Local self-test','Lokale zelftest');mode(true);
    note(t('Testing your PNG in memory, before any screenshot or AI edit.','Test van je PNG in het geheugen, vóór een screenshot of AI-bewerking.'));
  }
  function changeKey(next){
    if (pendingSave && !confirm(t('You have an unsaved key. Replace it?','Je hebt een onbewaarde sleutel. Toch vervangen?'))) return;
    pendingSave=false; seed=next; note(''); render();
  }
  function lock(value){
    busy=value;
    for (const b of document.querySelectorAll('button')) b.disabled=value;
  }
  function input(id,callback){
    $(id).onchange=async e=>{
      const file=e.target.files[0]; e.target.value='';
      if (!file || busy) return;
      lock(true);note('');
      try {await callback(file);}
      catch {note(id==='key'?t('Choose a valid ImageGuard JSON key.','Kies een geldige JSON-sleutel van ImageGuard.'):
        t('Choose a valid PNG, JPEG or WebP up to 32 MB.','Kies een geldige PNG, JPEG of WebP tot 32 MB.'));}
      finally {lock(false);}
    };
  }
  for (let i=0;i<16;i++){
    const b=document.createElement('button');b.textContent=pad(i+1);
    b.onclick=()=>{slot=i; note('');render();};
    $('grid').append(b);
  }
  $('open').onclick=$('candidate').onclick=()=>$('image').click();
  $('picture').onclick=()=>{if (read && !candidate) $('image').click();};
  input('image',async file=>{
    if (file.size>32*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw Error();
    const url=URL.createObjectURL(file);
    try {
      const c=await decode(url);
      if (read){candidate=c;candidateName=file.name;display();}
      else {source=c;filename=file.name;candidate=null;candidateName='';render();}
      if (Math.min(c.width,c.height)<320) note(t('Small image. The mark may be hard to detect.','Klein beeld. Herkennen kan lastig zijn.'));
    } finally {URL.revokeObjectURL(url);}
  });
  $('load').onclick=()=>$('key').click();
  input('key',async file=>{
    if (file.size>4096) throw Error();
    const key=JSON.parse(await file.text());
    if (key.format!==format || typeof key.seed!=='string' || !/^[0-9a-f]{32}$/.test(key.seed)) throw Error();
    changeKey(key.seed);
  });
  $('refresh').onclick=()=>changeKey(IGEditions.makeSeed());
  $('make').onclick=()=>mode(false);
  $('read').onclick=()=>mode(true);
  $('try').onclick=$('example').onclick=example;
  $('save').onclick=()=>{
    save(new Blob([JSON.stringify({format,seed},null,2)],{type:'application/json'}),'imageguard-key-'+seed.slice(0,8)+'.json');
    pendingSave=false;
    note(t('Keep this key separate from the images you share.','Bewaar deze sleutel apart van de beelden die je deelt.'));
  };
  $('png').onclick=()=>{
    const name='imageguard-'+pad(slot+1)+'.png';
    lock(true);
    marked.toBlob(blob=>{
      lock(false);
      if (!blob) return note(t('Could not export this image.','Exporteren is mislukt.'));
      save(blob,name);pendingSave=true;
      note(t('Keep the key for this edition. The page forgets it on reload.','Bewaar de sleutel van deze versie. Na verversen is hij weg.'));
    },'image/png');
  };
  lock(true);
  decode(IG_DEMO).then(c=>{source=c;render();lock(false);}).catch(()=>note(t('Cannot load example','Voorbeeld niet beschikbaar')));
})();
