/* Two synchronized crops and a local, descriptive direction-reading task. */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const query=new URLSearchParams(location.search);
  const lang=query.get('lang')==='nl'?'nl':'en',t=(en,nl)=>lang==='nl'?nl:en;
  const pick=(key,values)=>values.includes(query.get(key))?query.get(key):values[0];
  const el=(tag,cls,text='')=>{
    const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e;
  };
  const expected={A:'LRRLLRLR',B:'RLLRRLRL'};
  const centers=[275,400].flatMap(y=>[140,260,380,500].map(x=>[x,y]));
  const input=(scale,variant,mode)=>'inputs/'+[scale,variant,mode].join('-')+'.png';
  const sync=(e,v)=>e.setAttribute('aria-pressed',String(v));
  document.documentElement.lang=lang;
  if(lang==='nl'){
    all('[data-nl]').forEach(n=>n.textContent=n.dataset.nl);
    all('[data-local]').forEach(a=>a.href+='?lang=nl');
  }
  for(const button of all('[data-lang]')){
    sync(button,button.dataset.lang===lang);
    button.onclick=()=>{
      if(button.dataset.lang===lang)return;
      query.set('lang',button.dataset.lang);location.search=query;
    };
  }
  const linkLang=lang==='nl'?'&lang=nl':'';
  $('#take').href='?task=read'+linkLang;
  $('#return').href='index.html'+(lang==='nl'?'?lang=nl':'');
  if(query.get('task')==='read'){
    runTest().catch(()=>{
      $('#progress').textContent=t('Could not load the eight screenshots.','De acht screenshots konden niet worden geladen.');
    });
    return;
  }
  const data=Array.isArray(window.TwinData?.rows)?window.TwinData.rows:[];
  const services={inputs:t('Screenshot','Screenshot'),gemini:'Nano Banana',openai:'OpenAI'};
  const current={
    service:pick('service',Object.keys(services)),view:pick('view',['pair','copy','edit']),
    mode:pick('mode',['clean','medium']),scale:pick('scale',['large','fine']),
    variant:pick('variant',['A','B']),zoom:pick('zoom',['dial','mark']),
    repeat:Number(query.get('repeat'))||1,
    knob:/^[1-8]$/.test(query.get('knob'))?Number(query.get('knob')):1
  };
  const sources=name=>data.filter(r=>r.service===name);
  const available=r=>r&&typeof r.output==='string'&&/^outputs\/(?:[\w-]+\/)*[\w.-]+\.(?:png|webp|jpe?g)$/i.test(r.output);
  const valid=point=>Array.isArray(point)&&point.length===2&&point.every(n=>Number.isFinite(n)&&n>=0&&n<=640);
  const buttons=['scale','mode','variant','zoom','knob'];
  let active=[];
  for(let n=1;n<=8;n++){
    const button=el('button','',n);button.dataset.knob=n;
    button.setAttribute('aria-label',t('Dial ','Draaischijf ')+n);
    $('#indices').append(button);
  }
  for(const key of buttons)for(const button of all('[data-'+key+']')){
    button.onclick=()=>{
      current[key]=key==='knob'?Number(button.dataset[key]):button.dataset[key];
      if(key==='knob'||key==='zoom')inspect();else display();
    };
  }
  for(const key of ['view','service','repeat']){
    const select=$('#'+key);
    select.onchange=()=>{
      current[key]=key==='repeat'?Number(select.value):select.value;
      if(key==='service'&&current.service==='inputs'&&current.view==='copy')current.view='pair';
      display();
    };
  }

  function display(){
    if(current.service==='inputs'&&current.view==='copy'){
      current.service=['gemini','openai'].find(s=>sources(s).some(available))||'gemini';
    }
    const {service,variant,mode}=current;
    const isInput=service==='inputs',pair=current.view==='pair',edit=current.view==='edit';
    $('#service').value=service;$('#view').value=current.view;
    $('#modes').hidden=edit;$('#variants').hidden=pair;
    const runs=[...new Set(sources(service).map(r=>Number(r.repeat||1)))].sort((a,b)=>a-b);
    current.repeat=runs.includes(current.repeat)?current.repeat:runs[0]||1;
    $('#repeat').replaceChildren(...runs.map(n=>new Option(n,n)));
    $('#repeat').value=current.repeat;$('#tries').hidden=runs.length<2;
    $('#context').textContent=pair?
      t('Compare the same position in A and B. The foot of each input mark switches sides.',
        'Vergelijk dezelfde plek in A en B. Het voetje van elke wijzer wisselt in de bron van kant.'):
      edit?t('Same directions, with and without the contour edit. Two generated copies can also differ by chance.',
        'Dezelfde richtingen, met en zonder contourbewerking. Twee gegenereerde kopieën kunnen ook door toeval verschillen.'):
      t('Compare the uploaded screenshot with the generated copy. The selection ring appears only in this viewer.',
        'Vergelijk het aangeleverde screenshot met de gegenereerde kopie. De selectiering staat alleen in deze weergave.');
    $('#notes').hidden=isInput;
    $('#panels').replaceChildren();active=[];
    if(pair){
      panel(service,'A',mode);panel(service,'B',mode);
    }else if(edit){
      panel(service,variant,'clean');panel(service,variant,'medium');
    }else{
      panel('inputs',variant,mode);panel(service,variant,mode);
    }
    inspect();
  }

  function panel(service,variant,mode){
    const src=service==='inputs', {scale,repeat}=current;
    const row=src?null:sources(service).find(r=>r.scale===scale&&r.mode===mode&&r.variant===variant&&Number(r.repeat||1)===repeat);
    const file=src?input(scale,variant,mode):available(row)?row.output:null;
    const condition=mode==='clean'?t('No edit','Zonder ingreep'):'Medium';
    const title=variant+' · '+services[service]+' · '+condition;
    const card=el('article','panel'),heading=el('div','heading'),full=el('div','full');
    heading.append(el('h2','',title));
    card.append(heading,full);$('#panels').append(card);
    function unavailable(message){
      card.dataset.ready='absent';full.replaceChildren(el('p','empty',message));
    }
    if(!file){
      unavailable(t('No result available for this combination.','Geen resultaat beschikbaar voor deze combinatie.'));
      return;
    }
    const a=el('a','',t('File ↗','Bestand ↗'));a.href=file;a.target='_blank';a.rel='noopener';
    a.setAttribute('aria-label',title+' · '+t('Open file','Open bestand'));heading.append(a);
    const img=new Image();img.alt=title;full.append(img);
    const info=el('div','info'),crop=el('canvas'),readings=el('div','readings');
    const chosen=el('strong'),meta=el('small'),caption=el('div','linked');
    crop.width=crop.height=332;caption.append(chosen,meta);readings.append(caption);info.append(crop,readings);
    const truth=expected[variant];
    const code=(label,str)=>{
      const line=el('div','code'),seq=el('div','symbols');
      for(const [j,c] of [...str].entries()){
        const span=el('span','',c);
        span.dataset.status=c==='?'?'unknown':c===truth[j]?'right':'wrong';
        seq.append(span);
      }
      line.append(el('div','codeLabel',label),seq);readings.append(line);
    };
    code(t('Input','Bron'),truth);
    const codes=s=>typeof s==='string'&&/^[LR?]{8}$/.test(s);
    if(!src){
      code(t('Measure','Meting'),codes(row.calls)?row.calls:'????????');
      if(codes(row.consensus))code(t('AI readers','AI-oordeel'),row.consensus);
      else readings.append(el('small','',t('No AI scores','Geen AI-scores')));
    }
    const points=centers.map((point,i)=>valid(row?.centers?.[i])?row.centers[i]:point);
    function select(i){
      current.knob=i+1;inspect();
    }
    const hotspots=points.map(([x,y],i)=>{
      const b=el('button','hot');
      b.style.left=(x/640*100)+'%';b.style.top=(y/640*100)+'%';
      b.setAttribute('aria-label',title+' · '+t('Dial ','Draaischijf ')+(i+1));
      b.onclick=()=>select(i);return b;
    });
    function update(){
      const i=current.knob-1;
      const [x,y]=points[i],w=img.naturalWidth,h=img.naturalHeight;
      const side=current.zoom==='dial'?102:44;
      const canvas=crop.getContext('2d');
      canvas.clearRect(0,0,crop.width,crop.height);
      canvas.drawImage(img,(x-side/2)*w/640,(y-side/2)*h/640,side*w/640,side*h/640,0,0,crop.width,crop.height);
      chosen.textContent=t('Dial ','Draaischijf ')+(i+1);
      const untracked=!src&&!valid(row?.centers?.[i]);
      meta.textContent=(untracked?t('Est. position','Positie geschat'):src?'640 px':row.id);
      crop.setAttribute('aria-label',title+' · '+chosen.textContent);
      hotspots.forEach((hot,j)=>sync(hot,i===j));
      for(const seq of readings.querySelectorAll('.symbols'))[...seq.children].forEach((span,j)=>span.classList.toggle('active',i===j));
    }
    img.onload=()=>{
      if(!card.isConnected)return;
      if(img.naturalWidth!==img.naturalHeight){
        unavailable(t('Open the file to inspect this non-square image.','Open het bestand om dit niet-vierkante beeld te bekijken.'));
        return;
      }
      full.append(...hotspots);card.append(info);active.push(update);update();card.dataset.ready='true';
    };
    img.onerror=()=>unavailable(t('The file could not be loaded.','Het bestand kon niet worden geladen.'));
    img.src=file;
  }

  function inspect(){
    for(const key of buttons)for(const b of all('[data-'+key+']'))sync(b,b.dataset[key]===String(current[key]));
    active.forEach(refresh=>refresh());
    for(const [name,value] of Object.entries(current))query.set(name,value);
    if(location.protocol!=='file:')history.replaceState(null,'','?'+query);
  }
  $('#lab').hidden=false;
  display();

  async function runTest(){
    $('#test').hidden=false;
    const progress=$('#progress'),canvas=$('#crop'),choices=all('[data-answer]');
    const setReady=on=>choices.forEach(b=>b.disabled=!on);
    setReady(false);
    progress.textContent=t('Loading all eight screenshots…','Alle acht screenshots laden…');
    // Load in a fixed order. No image paths, trial labels or answer keys in the active DOM.
    const trials=[];
    for(const size of ['large','fine'])for(const version of ['A','B'])for(const mode of ['clean','medium']){
      const img=new Image();img.src=input(size,version,mode);
      trials.push({size,version,img});
    }
    await Promise.all(trials.map(async ({img})=>{
      await img.decode();
      if(img.naturalWidth!==640||img.naturalHeight!==640)throw Error('Incorrect screenshot size');
    }));
    const random=n=>{
      const a=new Uint32Array(1);
      do{crypto.getRandomValues(a);}while(a[0]>=Math.floor(2**32/n)*n);
      return a[0]%n;
    };
    for(let i=trials.length-1;i>0;i--){
      const j=random(i+1);[trials[i],trials[j]]=[trials[j],trials[i]];
    }
    let i=0;
    function next(){
      const item=trials[i],j=random(8),[x,y]=centers[j];
      item.expected=expected[item.version][j];
      canvas.getContext('2d').drawImage(item.img,x-50,y-50,100,100,0,0,100,100);
      progress.textContent=t('Crop ','Uitsnede ')+(i+1)+t(' of 8',' van 8');
      setReady(true);
    }
    function finish(){
      $('#round').hidden=true;$('#summary').hidden=false;
      const hits=a=>a.filter(r=>r.answer===r.expected).length;
      const bySize=size=>hits(trials.filter(r=>r.size===size));
      const unknown=trials.filter(r=>r.answer==='?').length;
      $('#result').textContent=hits(trials)+t(' of 8 correct',' van de 8 goed');
      $('#details').textContent=t('Large ','Groot ')+bySize('large')+'/4  ·  '+t('Fine ','Fijn ')+bySize('fine')+
        '/4  ·  '+t('Unclear ','Onduidelijk ')+unknown;
      $('#result').focus();
    }
    for(const b of choices)b.onclick=()=>{
      if(i>=trials.length||b.disabled)return;
      trials[i++].answer=b.dataset.answer;
      if(i===trials.length)finish();else next();
    };
    next();
  }
})();
