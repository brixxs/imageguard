(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=s=>Array.from(document.querySelectorAll(s));
  const labels=all('[data-nl]').map(el=>[el,el.textContent,el.dataset.nl]);
  const links=all('[data-local]').map(el=>[el,el.getAttribute('href')]);
  const {rows,layout}=window.IGStudy09;
  const query=new URLSearchParams(location.search);
  const linked=rows.find(row=>row.id===query.get('id'));
  const services=all('[data-service]'),products=all('[data-object]');
  const fields=['A','B','shared','bright'];
  const names={
    A:['Pattern A','Patroon A'],B:['Pattern B','Patroon B'],
    shared:['Shared','Gedeeld'],bright:['Control A','Controle A']
  };
  const photos=[];
  const centered=()=>[.5,.5];
  const valid=(key,fallback)=>all('[data-'+key+']').some(el=>el.dataset[key]===query.get(key))?query.get(key):fallback;
  let reader=valid('reader','geometry');
  const read=row=>reader==='visual'?row.consensus:row.reading;
  let object=linked?.object||valid('object','rack');
  let service=linked?.service||valid('service',rows.find(row=>row.output)?.service||'openai');
  let lang=query.get('lang')==='nl'?'nl':'en';
  let point=+valid('point','0'),zoom=+valid('zoom',point?'12':'1');
  if(zoom===1)point=0;
  const t=(en,nl)=>lang==='nl'?nl:en;
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));

  function element(tag,cls='',text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  function sync(){
    const url=new URL(location.href);
    url.searchParams.delete('id');
    if(reader==='visual')url.searchParams.set('reader',reader);else url.searchParams.delete('reader');
    url.searchParams.set('object',object);
    url.searchParams.set('service',service);
    if(lang==='nl')url.searchParams.set('lang','nl');else url.searchParams.delete('lang');
    if(point)url.searchParams.set('point',point);else url.searchParams.delete('point');
    if(zoom!==1)url.searchParams.set('zoom',zoom);else url.searchParams.delete('zoom');
    try{history.replaceState(null,'',url);}catch{}
  }

  // Registration maps normalized pixel centers from reference to output.
  // Move only the viewing window. Never transform or recolor the source files.
  function centerAll([u,v]){
    const x=u*1024-.5,y=v*1024-.5;
    for(const photo of photos){
      photo.center=photo.matrix?photo.matrix.map(([a,b,c])=>(a*x+b*y+c+.5)/1024):[u,v];
    }
  }
  function magnify(level){
    zoom=level;
    if(zoom===1)point=0;
    for(const b of all('[data-zoom]'))pressed(b,+b.dataset.zoom===zoom);
    for(const b of all('[data-point]'))pressed(b,+b.dataset.point===point);
    for(const mark of all('[data-slot]'))mark.classList.toggle('highlight',+mark.dataset.slot===point);
    for(const photo of photos){
      if(zoom===1)photo.center=centered();
      const offset=photo.center.map(f=>Math.min(0,Math.max(1-zoom,.5-zoom*f)));
      photo.offset=offset;
      photo.img.style.transformOrigin='0 0';
      photo.img.style.transform='translate('+100*offset[0]+'%,'+100*offset[1]+'%) scale('+zoom+')';
    }
  }
  function focusPoint(number){
    point=number;
    const {x,y,w,h,thickness}=layout[object][number-1];
    // Center on the middle of the two possible arms, independent of direction.
    centerAll(object==='rack'?[(x+w/2)/640,(y+h-thickness/2)/640]:
      [(x+w-thickness/2)/640,(y+h/2)/640]);
    magnify(zoom===1?12:zoom);
  }
  function inspect(photo,position){
    if(photo.input){point=0;centerAll(position);}
    else photo.center=position;
    magnify(zoom===1?4:zoom);sync();
  }
  function directions(row,input){
    const sequence=element('div','sequence');
    const orientation={
      L:['←','left','links'],R:['→','right','rechts'],D:['↓','down','omlaag'],U:['↑','up','omhoog'],
      '?':['?','unclear','onduidelijk'],S:[object==='rack'?'↔':'↕','symmetric','symmetrisch']
    };
    for(let i=0;i<8;i++){
      const code=input?(row.condition==='shared'?'S':row.pattern[i]):read(row)[i];
      const [glyph,en,nl]=orientation[code]||orientation['?'];
      const wrong=!input&&code!=='?'&&row.condition!=='shared'&&code!==row.pattern[i];
      const mark=element('span',wrong?'wrong':code==='?'?'unclear':'',glyph);
      mark.dataset.slot=i+1;
      mark.title=t('Pointer ','Wijzer ')+(i+1)+' · '+t(en,nl)+(wrong?t(' · reversed',' · omgekeerd'):'');
      mark.setAttribute('aria-label',mark.title);
      mark.setAttribute('role','img');
      sequence.append(mark);
    }
    return sequence;
  }
  function picture(row,key){
    const input=key==='capture',name=input?'Screenshot':t('Generated photo','AI-foto');
    const figure=element('figure'),caption=element('figcaption');
    const file=element('a','file');
    file.append(element('span','',name),element('span','','↗'));
    file.href=row[key];file.target='_blank';file.rel='noopener noreferrer';
    const button=element('button','frame'),img=element('img');
    const label=name+' · '+row.id+' · '+t(...names[row.condition]);
    file.setAttribute('aria-label',label+' ↗');button.setAttribute('aria-label',t('Zoom in on ','Vergroot ')+label);
    button.setAttribute('aria-describedby','hint');
    img.alt=label;img.draggable=false;
    img.onerror=()=>{if(img.isConnected)$('error').hidden=false;};
    img.src=row[key];
    const photo={img,input,center:centered(),matrix:input?null:row.matrix};
    photos.push(photo);
    button.onclick=event=>{
      const r=button.getBoundingClientRect();
      const uv=event.detail?[(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height]:centered();
      inspect(photo,uv.map((v,i)=>(v-photo.offset[i])/zoom));
    };
    button.onkeydown=event=>{
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if(!d)return;
      event.preventDefault();
      inspect(photo,d.map((v,i)=>Math.min(1,Math.max(0,photo.center[i]+v/(zoom*8)))));
    };
    caption.append(file);button.append(img);figure.append(caption,button,directions(row,input));
    return figure;
  }
  function pair(row){
    const panel=element('article','pair'),heading=element('div','heading');
    panel.dataset.condition=row.condition;panel.dataset.id=row.id;
    heading.append(element('h2','',t(...names[row.condition])),element('span','',row.id));
    const settings=row.condition==='shared'?t('Contrast 24 · RGB limit 12','Contrast 24 · RGB-limiet 12'):
      'Contrast '+(row.condition==='bright'?96:24)+t(' · unedited',' · onbewerkt');
    panel.append(heading,element('p','settings-note',settings),picture(row,'capture'),picture(row,'output'));
    if(!row.matrix)panel.append(element('p','settings-note',t(
      'Automatic alignment failed. Tap the generated photo to center the crop manually.',
      'Automatisch uitlijnen is mislukt. Tik op de AI-foto om de uitsnede zelf te centreren.')));
    return panel;
  }
  function analyze({A,B,shared,bright}){
    let matched=0,unknown=0;
    if(A&&B)for(let i=0;i<8;i++){
      if(read(A)[i]==='?'||read(B)[i]==='?')unknown++;
      else if(read(A)[i]===A.pattern[i]&&read(B)[i]===B.pattern[i])matched++;
    }
    $('tracked').textContent=A&&B?matched+' / 8':'—';
    $('wrong').textContent=A&&B?8-unknown-matched:'—';
    $('unknown').textContent=A&&B?unknown:'—';
    const missing=t('No photo available for this comparison.','Geen foto beschikbaar voor deze vergelijking.');
    const failed=t('Automatic alignment failed. The reader could not score this photo.',
      'De automatische uitlijning mislukte. Voor deze foto is geen meting mogelijk.');
    const sharedCalls=shared&&Array.from(read(shared)).filter(c=>c!=='?').length;
    const correct=bright&&Array.from(read(bright)).filter((c,i)=>c===bright.pattern[i]).length;
    $('sharedNote').textContent=!shared?missing:reader==='geometry'&&!shared.matrix?failed:t(
      'The reader reported a direction for '+sharedCalls+' of 8 positions in the generated photo.',
      'De meting gaf een richting bij '+sharedCalls+' van de 8 posities in de AI-foto.');
    $('brightNote').textContent=!bright?missing:reader==='geometry'&&!bright.matrix?failed:t(
      'The reader matched '+correct+' of 8 control directions in the generated photo.',
      'De meting herkende '+correct+' van de 8 controlerichtingen in de AI-foto.');
  }

  function showReadings(){
    const visual=reader==='visual';
    $('readers').setAttribute('aria-label',t('Scoring method','Meetmethode'));
    for(const b of all('[data-reader]'))pressed(b,b.dataset.reader===reader);
    $('readerNote').textContent=visual?t(
      'Follow-up after alignment failures. Two AI readers of the same model family saw the photos without labels. No human ratings.',
      'Vervolg na uitlijnfouten. Twee AI-beoordelaars van dezelfde modelfamilie bekeken de foto’s zonder labels. Er zijn geen menselijke beoordelingen.'):
      t('Planned automatic measurement. If the photo could not be aligned, all eight positions are unclear.',
        'Vooraf gekozen automatische meting. Bij een uitlijnfout blijven alle acht posities onbeslist.');
    const current={};
    for(const panel of all('.pair')){
      const row=rows.find(r=>r.id===panel.dataset.id);
      current[row.condition]=row;
      const seq=directions(row,false);
      panel.querySelector('figure:last-of-type .sequence').replaceWith(seq);
      for(const mark of seq.children)mark.classList.toggle('highlight',+mark.dataset.slot===point);
    }
    const title=visual?t('AI readers','AI-beoordelaars'):t('Geometry','Geometrie');
    const product=products.find(b=>b.dataset.object===object).textContent;
    $('summary').textContent=product+' · '+title+' · '+t('Correct on both originals?','Beide originelen juist?');
    analyze(current);
  }
  for(const el of all('[data-reader]'))el.onclick=()=>{
    reader=el.dataset.reader;sync();showReadings();
  };

  function render(){
    document.documentElement.lang=lang;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    for(const [el,href] of links)el.href=href+t('',(href.includes('?')?'&':'?')+'lang=nl');
    for(const id of ['editor','try'])$(id).href='../../ends/index.html?object='+object+t('','&lang=nl');
    $('objects').setAttribute('aria-label','Product');
    $('services').setAttribute('aria-label',t('Generation service','Beelddienst'));
    for(const el of all('[data-lang]'))pressed(el,el.dataset.lang===lang);
    for(const b of products)pressed(b,b.dataset.object===object);
    const available=rows.filter(r=>r.output&&r.capture&&r.object===object);
    for(const el of services){
      pressed(el,el.dataset.service===service);
      el.querySelector('small').textContent=available.filter(r=>r.service===el.dataset.service).length+'/4';
    }
    const current=Object.fromEntries(available.filter(r=>r.service===service).map(r=>[r.condition,r]));
    const retained=fields.filter(c=>current[c]),missing=fields.filter(c=>!current[c]);
    const source=service==='gemini'?'Nano Banana 3 in Gemini':
      t('Built-in OpenAI image tool, separate from the ChatGPT website','Ingebouwde OpenAI-beeldtool, los van de ChatGPT-website');
    $('scope').textContent=source+' · '+(retained.length?t('Each photo used one 640 × 640 screenshot.','Per foto is één screenshot van 640 × 640 pixels gebruikt.'):'')+
      (missing.length?(retained.length?t(' Missing comparisons for ',' Geen vergelijking voor ')+missing.map(c=>t(...names[c])).join(', ')+'.':
        t('No new photos available for this instrument.','Geen nieuwe foto’s beschikbaar voor dit instrument.')):'');
    for(const id of ['tools','hint','legend','analysis'])$(id).hidden=!retained.length;
    $('pairs').style.setProperty('--count',retained.length||1);
    photos.length=0;$('error').hidden=true;
    $('pairs').replaceChildren(...retained.map(c=>pair(current[c])));
    if(point)focusPoint(point);else magnify(zoom);
    showReadings();
  }
  for(const el of all('[data-lang]'))el.onclick=()=>{lang=el.dataset.lang;sync();render();};
  for(const el of products)el.onclick=()=>{object=el.dataset.object;sync();render();};
  for(const el of services)el.onclick=()=>{service=el.dataset.service;sync();render();};
  for(const el of all('[data-zoom]'))el.onclick=()=>{magnify(+el.dataset.zoom);sync();};
  for(const el of all('[data-point]'))el.onclick=()=>{focusPoint(+el.dataset.point);sync();};
  render();
})();
