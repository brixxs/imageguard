(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=s=>Array.from(document.querySelectorAll(s));
  const labels=all('[data-nl]').map(el=>[el,el.textContent,el.dataset.nl]);
  const links=all('[data-local]').map(el=>[el,el.getAttribute('href')]);
  const buttons=all('[data-object]');
  const {rows,targets,summary}=window.IGStudy08;
  const query=new URLSearchParams(location.search);
  const linked=rows.find(row=>row.id===query.get('id'));
  let object=linked?.object||buttons.find(b=>b.dataset.object===query.get('object'))?.dataset.object||'case';
  let lang=query.get('lang')==='nl'?'nl':'en',zoom=1;
  const t=(en,nl)=>lang==='nl'?nl:en;
  const modes=['clean','shape','random','spread'];
  const names={
    clean:['Unedited','Onbewerkt'],shape:['By shape','Op vorm'],
    random:['Random','Willekeurig'],spread:['Spread','Spreiding']
  };
  const photos=[];
  const centered=()=>[.5,.5];
  const score=value=>Number.isFinite(value)?value.toFixed(3).replace('.',t('.',',')):'—';
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  function element(tag,cls='',text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  function sync(){
    const url=new URL(location.href);
    url.searchParams.delete('id');
    url.searchParams.set('object',object);
    if(lang==='nl')url.searchParams.set('lang','nl');else url.searchParams.delete('lang');
    try{history.replaceState(null,'',url);}catch{}
  }

  // Share the selected point, but only pan and zoom the displayed files.
  // The registration matrices work on pixel centers on a 1024 px grid.
  function centerAll([u,v]){
    const x=u*1024-.5,y=v*1024-.5;
    for(const photo of photos){
      photo.center=photo.matrix?photo.matrix.map(([a,b,c])=>(a*x+b*y+c+.5)/1024):[u,v];
    }
  }
  function magnify(level){
    zoom=level;
    for(const b of all('[data-zoom]'))pressed(b,+b.dataset.zoom===zoom);
    for(const photo of photos){
      if(zoom===1)photo.center=centered();
      const offset=photo.center.map(f=>Math.min(0,Math.max(1-zoom,.5-zoom*f)));
      photo.offset=offset;
      photo.img.style.transformOrigin='0 0';
      photo.img.style.transform='translate('+100*offset[0]+'%,'+100*offset[1]+'%) scale('+zoom+')';
    }
  }
  function inspect(photo,point){
    if(photo.input)centerAll(point);else photo.center=point;
    magnify(zoom===1?2:zoom);
  }
  function picture(row,key){
    const input=key==='capture',name=input?'Screenshot':t('OpenAI photo','OpenAI-foto');
    const figure=element('figure'),caption=element('figcaption');
    const file=element('a','file');
    file.append(element('span','',name),element('span','','↗'));
    file.href=row[key];file.target='_blank';file.rel='noopener noreferrer';
    const button=element('button','frame'),img=element('img');
    const label=name+' · '+row.id+' · '+t(...names[row.mode]);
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
    caption.append(file);button.append(img);figure.append(caption,button);
    return figure;
  }
  function pair(row){
    const panel=element('article','pair'),heading=element('div','heading');
    panel.dataset.mode=row.mode;panel.dataset.id=row.id;
    const prefix=row.mode==='spread'?t('Follow-up · ','Vervolg · '):'';
    heading.append(element('h2','',t(...names[row.mode])),element('span','',prefix+row.id));
    const metrics=element('div','scores');
    metrics.setAttribute('aria-describedby','metric');
    metrics.append(element('strong','','F1'));
    for(const [key,title] of [['whole','Product'],['global','Details'],['local','±4 px']]){
      if(!(key in row))continue;
      const group=element('span','',title+' ');
      group.append(element('b',key,score(row[key])));metrics.append(group);
    }
    panel.append(heading,picture(row,'capture'),picture(row,'output'),metrics);
    return panel;
  }
  function rating(row,i){
    const cell=element('td');
    cell.dataset.label=t(...names[row.mode]);
    for(let n=0;n<2;n++){
      const code=row.readers?.[n]?.[i];
      const [symbol,style,meaning]={
        '1':['✓','present',t('present','aanwezig')],
        '0':['×','wrong',t('wrong','onjuist')],
        '?':['?','unknown',t('unclear','onzeker')]
      }[code]||['–','missing',t('no rating','geen oordeel')];
      const mark=element('span',style,symbol);
      mark.title=t('Reader ','Beoordelaar ')+(n+1)+' · '+meaning;
      mark.setAttribute('aria-label',mark.title);
      cell.append(mark);
    }
    return cell;
  }
  function detail(target,index,current){
    const tr=element('tr'),th=element('th'),button=element('button','',target[lang]);
    th.scope='row';button.dataset.detail=target.id;
    button.onclick=()=>{
      const [x,y,w,h]=target.box;
      centerAll([(x+w/2)/640,(y+h/2)/640]);
      magnify(Math.max(w,h)>140?2:4);
      $('pairs').scrollIntoView({block:'start'});
    };
    th.append(button);tr.append(th,...current.map(row=>rating(row,index)));
    return tr;
  }

  function render(){
    document.documentElement.lang=lang;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    for(const [el,href] of links)el.href=href+t('',(href.includes('?')?'&':'?')+'lang=nl');
    $('editor').href='../../auto/index.html?object='+object+t('','&lang=nl');
    $('objects').setAttribute('aria-label','Product');
    for(const el of all('[data-lang]'))pressed(el,el.dataset.lang===lang);
    for(const b of buttons)pressed(b,b.dataset.object===object);
    const current=modes.map(mode=>rows.find(r=>r.mode===mode&&r.object===object)).filter(Boolean);
    const extras=rows.filter(r=>r.mode==='spread').length;
    $('scope').textContent=t(
      'Four products, 12 planned photos. By shape and the randomized control each use 256 points from the same pool, with an RGB limit of 5.',
      'Vier producten, 12 geplande foto’s. Op vorm en de willekeurige controle kiezen elk 256 punten uit dezelfde groep, met RGB-limiet 5.'
    )+(extras?t(' Spread is a separate follow-up.',' Spreiding is een aparte vervolgproef.'):'');
    $('details').textContent=buttons.find(b=>b.dataset.object===object).textContent+' · '+t('four design details','vier ontwerpdetails');
    document.documentElement.style.setProperty('--columns',current.length);
    photos.length=0;$('error').hidden=true;
    $('pairs').replaceChildren(...current.map(pair));
    magnify(1);
    const head=element('tr');
    head.append(element('th','','Detail'),...current.map(row=>element('th','',t(...names[row.mode]))));
    $('labels').replaceChildren(head);
    $('ratings').replaceChildren(...targets[object].map((target,i)=>detail(target,i,current)));
    for(const key of ['loss','reverse','kept','wrong','uncertain'])$(key).textContent=summary[key]??'—';
    $('rule').textContent=t(
      summary.pass+' of 4 products met the follow-up rule. It requires two losses on one product, no reverse change and both details present in the random control.',
      summary.pass+' van de 4 producten voldeden aan de voorwaarde voor vervolgonderzoek. Daarvoor moeten op één product twee details verloren gaan, zonder omgekeerde verandering en met beide details aanwezig in de willekeurige controle.'
    );
  }
  for(const el of all('[data-lang]'))el.onclick=()=>{lang=el.dataset.lang;sync();render();};
  for(const el of buttons)el.onclick=()=>{object=el.dataset.object;sync();render();};
  for(const el of all('[data-zoom]'))el.onclick=()=>magnify(+el.dataset.zoom);
  render();
})();
