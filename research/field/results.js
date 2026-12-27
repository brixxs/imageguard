(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>[...document.querySelectorAll(selector)];
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const query=new URLSearchParams(location.search);
  const names={
    radio:['Radio','Radio'],case:['Suitcase','Koffer'],
    trainer:['Trainer','Sneaker'],espresso:['Espresso machine','Espressomachine']
  };
  const presets={radio:[.34,.55],case:[.56,.51],trainer:[.58,.51],espresso:[.50,.26]};
  const tools={openai:'OpenAI Images',gemini:'Nano Banana 3'};
  const descriptions={
    quiet:['The main test. Replace 512 selected patches, with a limit of 12 levels per colour channel.',
      'Hoofdproef. Vervang 512 gekozen plekjes met maximaal 12 niveaus verschil per kleurkanaal.'],
    placebo:['Control. Use a fixed random order among eligible patches, with the same area and colour limit.',
      'Controleproef. Kies geschikte plekjes in een vaste willekeurige volgorde met dezelfde oppervlakte en kleurlimiet.'],
    full:['Exploratory comparison. Replace 512 patches without a colour limit. Damage can be visible.',
      'Verkennende vergelijking. Vervang 512 plekjes zonder kleurlimiet. Beschadiging kan zichtbaar zijn.']
  };
  const rows=Array.isArray(window.FIELD_DATA?.rows)?window.FIELD_DATA.rows:[];
  const find=(s,o,m)=>rows.find(row=>row.service===s && row.object===o && row.mode===m);
  const has=(map,key)=>Object.hasOwn(map,key);
  const param=(name,choices,initial)=>has(choices,query.get(name))?query.get(name):initial;
  let nl=query.get('lang')==='nl';
  const t=(en,dutch)=>nl?dutch:en;
  let service=param('service',tools,rows.some(r=>r.service==='openai')||!rows.length?'openai':'gemini');
  let object=param('object',names,'radio'), mode=param('mode',descriptions,'quiet');
  let view=query.get('view')==='in'||(!rows.length&&query.get('view')!=='out')?'in':'out';
  let points=[],serial=0;
  const coordinate=v=>Math.max(0,Math.min(1,v));
  const edge=row=>Number.isFinite(row?.edge)?row.edge:null;
  const score=n=>n===null?'—':n.toLocaleString(nl?'nl-NL':'en-GB',{minimumFractionDigits:3,maximumFractionDigits:3});
  const label=i=>i?$('mode').selectedOptions[0].textContent:t('Clean','Onbewerkt');
  function reset(){
    points=[...Array(2)].map(()=>[...presets[object]]);
    $('zoom').value=3;
  }
  function primary(){
    for(const s of Object.keys(tools)){
      // The denominator is scored primary pairs only. Missing runs are not failures.
      const pairs=Object.keys(names).filter(o=>find(s,o,'clean') && typeof find(s,o,'quiet')?.major==='boolean');
      const failures=pairs.filter(o=>find(s,o,'quiet').major).length;
      const node=$(s+'Score');
      node.textContent=pairs.length?failures+' / '+pairs.length:'—';
      node.setAttribute('aria-label',pairs.length?t(failures+' major failures in '+pairs.length+' scored pairs',
        failures+' grote fouten in '+pairs.length+' beoordeelde paren'):t('No scored pairs','Geen beoordeelde paren'));
    }
  }
  function metrics(pair){
    $('tool').textContent=tools[service];
    $('comparison').textContent=t(...names[object])+' · '+label(1);
    $('description').textContent=t(...descriptions[mode]);
    $('treatment').textContent=$('variant').textContent=label(1);
    pair.forEach((row,i)=>{
      $('edge'+i).textContent=score(edge(row));
      for(const [j,key] of ['first','second'].entries()){
        const n=row?.features?.[j];
        $(key+i).textContent=Number.isInteger(n)?n+' / 6':'—';
      }
    });
    let difference='—';
    if(pair.every(row=>edge(row)!==null)){
      const d=Math.round((pair[1].edge-pair[0].edge)*1000)/1000;
      difference=(d>0?'+':'')+score(d===0?0:d);
    }
    $('delta').textContent=difference;
    const complete=pair.every(Boolean);
    const major=pair[1]?.major;
    $('verdict').textContent=!complete?t('Incomplete output pair.','Onvolledig uitvoerpaar.'):
      typeof major!=='boolean'?t('Pair not scored.','Paar niet beoordeeld.'):
      major?t('Major failure threshold met.','Drempel voor grote fout bereikt.'):
      t('Major failure threshold not met.','Drempel voor grote fout niet bereikt.');
    $('sampleNote').textContent=pair.some(r=>r?.capture)?
      t('The treated photo is a 516 px screen capture. Its extra scaling and compression affect the comparison.','De bewerkte foto is een schermuitsnede van 516 px. De extra verkleining en compressie beïnvloeden de vergelijking.'):
      !complete?t('Google requested verification before these follow-up tests. No output was generated.','Google vroeg om verificatie vóór deze vervolgproeven. Er is geen uitvoer gemaakt.'):'';
    const failed=pair.map((row,i)=>row?.edge===null?label(i):null).filter(Boolean);
    $('quality').textContent=failed.length?failed.join(', ')+' · '+t('Alignment failed.','Uitlijning mislukt.'):'';
  }
  function zoom(i){
    const c=$('zoom'+i),frame=$('frame'+i),img=$('image'+i),marker=frame.querySelector('i');
    if(frame.disabled || !img.naturalWidth || !c.clientWidth)return;
    const factor=Number($('zoom').value);
    const w=img.naturalWidth,h=img.naturalHeight,side=Math.max(w,h);
    const width=Math.min(w,side/factor),height=Math.min(h,width*c.clientHeight/c.clientWidth);
    const left=Math.max(0,Math.min(w-width,points[i][0]*w-width/2));
    const top=Math.max(0,Math.min(h-height,points[i][1]*h-height/2));
    marker.hidden=false;
    Object.assign(marker.style,{width:width/side*100+'%',height:height/side*100+'%',
      top:(top+(side-h)/2)/side*100+'%',left:(left+(side-w)/2)/side*100+'%'});
    const scale=Math.min(3,window.devicePixelRatio||1);
    c.width=Math.round(c.clientWidth*scale);c.height=Math.round(c.clientHeight*scale);
    const ctx=c.getContext('2d');
    ctx.imageSmoothingEnabled=width>c.width;
    ctx.drawImage(img,left,top,width,height,0,0,c.width,c.height);
  }
  function magnify(){
    $('factor').textContent=Number($('zoom').value).toLocaleString(nl?'nl-NL':'en-GB')+'×';
    zoom(0);zoom(1);
  }
  function load(i,row,version){
    const frame=$('frame'+i),img=$('image'+i),file=$('file'+i),c=$('zoom'+i);
    const hint=frame.querySelector('span');
    const input=view==='in',variant=i?mode:'clean';
    const path=input?'captures/'+object+'-'+variant+'.png':row?.output;
    const title=t(...names[object])+' · '+label(i)+' · '+(input?t('Input','Invoer'):t('Output','Uitvoer'));
    frame.setAttribute('aria-label',title);
    c.setAttribute('aria-label',t('Enlarged detail · ','Vergroot detail · ')+title);
    img.alt=title;img.draggable=false;img.hidden=true;
    frame.disabled=true;frame.querySelector('i').hidden=true;c.width=0;
    file.removeAttribute('href');file.removeAttribute('aria-label');file.textContent='—';
    img.removeAttribute('src');
    if(!path || !/^(?:captures|outputs)\/[\w.-]+\.(?:png|jpg|jpeg|webp)$/i.test(path)){
      hint.textContent=t('No output available.','Geen uitvoer beschikbaar.');
      return;
    }
    hint.textContent=t('Loading…','Laden…');
    img.src=path;
    img.decode().then(()=>{
      if(version!==serial)return;
      img.hidden=false;
      frame.disabled=false;
      hint.textContent='';
      file.href=path;
      file.textContent=(input?'':row.id+' · ')+img.naturalWidth+' px ↗';
      file.setAttribute('aria-label',title+' · '+file.textContent);
      zoom(i);
    }).catch(()=>{
      if(version===serial)hint.textContent=t('Image unavailable.','Foto niet beschikbaar.');
    });
  }
  function draw(){
    const version=++serial;
    document.documentElement.lang=nl?'nl':'en';
    for(const [node,en,dutch] of labels)node.textContent=t(en,dutch);
    for(const [node,url] of links)node.href=url+(nl?(url.includes('?')?'&':'?')+'lang=nl':'');
    $('mode').value=mode;
    $('views').setAttribute('aria-label',t('View','Weergave'));
    const selected={object,service,view,lang:nl?'nl':'en'};
    for(const [key,value] of Object.entries(selected))for(const b of all('[data-'+key+']'))
      b.setAttribute('aria-pressed',String(b.dataset[key]===value));
    const pair=['clean',mode].map(m=>find(service,object,m));
    primary();metrics(pair);
    pair.forEach((row,i)=>load(i,row,version));
    magnify();
    const url=new URL(location.href);
    for(const [key,value] of Object.entries({...selected,mode}))url.searchParams.set(key,value);
    try{history.replaceState(null,'',url);}catch{}
  }
  for(const b of all('[data-object]'))b.onclick=()=>{object=b.dataset.object;reset();draw();};
  for(const b of all('[data-service]'))b.onclick=()=>{service=b.dataset.service;draw();};
  for(const b of all('[data-view]'))b.onclick=()=>{view=b.dataset.view;draw();};
  for(const b of all('[data-lang]'))b.onclick=()=>{nl=b.dataset.lang==='nl';draw();};
  $('mode').onchange=()=>{mode=$('mode').value;draw();};
  $('zoom').oninput=magnify;
  $('reset').onclick=()=>{reset();magnify();};
  $('linked').onchange=()=>{if($('linked').checked){points[1]=[...points[0]];magnify();}};
  for(const i of [0,1]){
    const frame=$('frame'+i);
    const move=(x,y)=>{
      points[i]=[coordinate(x),coordinate(y)];
      if($('linked').checked)points[1-i]=[...points[i]];
      magnify();
    };
    frame.onclick=e=>{
      if(!e.detail){move(...presets[object]);return;}
      const rect=frame.getBoundingClientRect(),img=$('image'+i);
      const w=img.naturalWidth,h=img.naturalHeight,side=Math.max(w,h);
      move(.5+((e.clientX-rect.left)/rect.width-.5)*side/w,.5+((e.clientY-rect.top)/rect.height-.5)*side/h);
    };
    frame.onkeydown=e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!delta)return;
      e.preventDefault();
      const step=e.shiftKey ? .05 : .01;
      move(points[i][0]+step*delta[0],points[i][1]+step*delta[1]);
    };
    new ResizeObserver(magnify).observe(frame);
  }
  reset();draw();
})();
