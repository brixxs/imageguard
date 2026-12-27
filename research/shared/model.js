(()=>{
  'use strict';
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const query=new URLSearchParams(location.search),nl=query.get('lang')==='nl';
  const t=(en,nederlands)=>nl?nederlands:en;
  const state={
    size:query.get('size')==='fine'?'fine':'large',
    zoom:query.get('zoom')==='mark'?'mark':'dial',
    knob:/^[1-8]$/.test(query.get('knob'))?query.get('knob'):'1'
  };
  const expected=[275,400].flatMap(y=>[140,260,380,500].map(x=>[x,y]));
  const valid=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>0&&v<640);
  const elem=(tag,cls,label='')=>{
    const e=document.createElement(tag);e.className=cls;e.textContent=label;return e;
  };
  const link=(text,path)=>{
    const a=elem('a','',text+' ↗');a.href=path;a.target='_blank';a.rel='noopener';return a;
  };
  const press=(e,on)=>e.setAttribute('aria-pressed',String(on));
  const dial=i=>t('Dial ','Knop ')+(i+1);
  document.documentElement.lang=nl?'nl':'en';
  if(nl){
    for(const n of all('[data-nl]'))n.textContent=n.dataset.nl;
    for(const a of all('[data-local]'))a.search='?lang=nl';
  }
  for(const b of all('[data-lang]')){
    press(b,b.dataset.lang===document.documentElement.lang);
    b.onclick=()=>{query.set('lang',b.dataset.lang);location.search=query;};
  }
  for(let i=0;i<8;i++){
    const b=elem('button','',i+1);b.dataset.knob=i+1;
    b.setAttribute('aria-label',dial(i));$('#knobs').append(b);
  }
  for(const key of Object.keys(state))for(const b of all('[data-'+key+']')){
    b.onclick=()=>{
      if(state[key]===b.dataset[key])return;
      state[key]=b.dataset[key];
      if(key==='size')display();else inspect();
    };
  }
  let refresh=[];
  function inspect(){
    for(const key of Object.keys(state)){
      for(const b of all('[data-'+key+']'))press(b,b.dataset[key]===state[key]);
      query.set(key,state[key]);
    }
    if(location.protocol!=='file:')history.replaceState(null,'','?'+query);
    for(const update of refresh)update();
  }
  function display(){
    refresh=[];$('#cards').replaceChildren();$('#error').hidden=true;
    $('#finding').textContent=state.size==='large'?
      t('Large marks · All eight directions in A were already uncertain without a shared preview. B matched all eight. The shared photo also had eight uncertain readings.',
        'Grote wijzers · Ook zonder gedeeld voorbeeld waren alle acht richtingen bij A al onzeker. Bij B klopten ze alle acht. Bij het gedeelde beeld waren er acht onzeker.'):
      t('Fine marks · A matched all eight. In B the readers saw seven right turns and one uncertain mark. Four of those seven agreed with B. All eight shared readings were uncertain.',
        'Fijne wijzers · Bij A klopten alle acht richtingen. Bij B zagen de beoordelaars zeven keer rechts en één onduidelijk teken. Vier van de zeven klopten met B. Bij het gedeelde beeld waren alle acht onzeker.');
    for(const variant of ['A','shared','B']){
      const row=window.FaintData?.rows?.find(r=>r.capture===state.size+'-'+variant+'-640.png');
      if(!row||!/^S0[1-6]$/.test(row.id)||row.output!=='outputs/'+row.id+'.png'||!/^[LR?]{8}$/.test(row.consensus)){
        $('#error').hidden=false;continue;
      }
      card(row,variant);
    }
    inspect();
  }
  function card(row,variant){
    const name=variant==='shared'?t('Shared','Gedeeld'):t('Version ','Versie ')+variant;
    const panel=elem('article',''),title=elem('div','heading'),photo=elem('div','photo');
    const closeup=elem('div','closeup'),verdict=elem('div','verdict'),calls=elem('div','calls');
    const selected=elem('span',''),direction=elem('strong','');
    panel.dataset.id=row.id;
    title.append(elem('h2','',name),link(row.id,row.output));
    verdict.append(selected,direction);
    const shot=new Image(),image=new Image();
    image.alt=t('OpenAI photo from ','OpenAI-foto van ')+name;
    photo.append(image);
    const crops=[[shot,t('Screenshot','Screenshot'),row.capture],[image,t('AI photo','AI-foto'),row.output]].map(([img,label,path])=>{
      const a=link(label,path),c=elem('canvas','');
      c.width=c.height=344;a.append(c);closeup.append(a);
      a.setAttribute('aria-label',label+' · '+name);
      return {img,c};
    });
    const positions=expected.map((p,i)=>valid(row.centers?.[i])?row.centers[i]:p);
    const spots=positions.map(([x,y],j)=>{
      const b=elem('button','hot');
      b.style.left=x/6.4+'%';b.style.top=y/6.4+'%';
      b.setAttribute('aria-label',name+' · '+dial(j));
      b.onclick=()=>{state.knob=String(j+1);inspect();};
      photo.append(b);return b;
    });
    for(const ch of row.consensus)calls.append(elem('span',ch==='?'?'unknown':'',ch));
    panel.append(title,photo,closeup,verdict,calls);$('#cards').append(panel);
    function update(){
      const i=Number(state.knob)-1;
      const side=state.zoom==='dial'?104:44;
      const ch=row.consensus[i];
      selected.textContent=dial(i);
      direction.textContent=ch==='?'?t('? Unclear','? Onzeker'):ch==='L'?t('L · Left','L · Links'):t('R · Right','R · Rechts');
      for(const [j,b] of spots.entries()){
        press(b,i===j);calls.children[j].classList.toggle('chosen',i===j);
      }
      if(panel.dataset.ready!=='true')return;
      for(const {img,c} of crops){
        const [x,y]=img===shot?expected[i]:positions[i];
        const k=img.naturalWidth/640;
        c.getContext('2d').drawImage(img,(x-side/2)*k,(y-side/2)*k,side*k,side*k,0,0,c.width,c.height);
      }
    }
    refresh.push(update);
    shot.src=row.capture;image.src=row.output;
    Promise.all([shot.decode(),image.decode()]).then(()=>{
      if(!panel.isConnected)return;
      if(shot.naturalWidth!==640||shot.naturalHeight!==640||image.naturalWidth!==image.naturalHeight)throw Error('Size');
      panel.dataset.ready='true';update();
    }).catch(()=>{if(panel.isConnected)$('#error').hidden=false;});
  }
  display();
})();
