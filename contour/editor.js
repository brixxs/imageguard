(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const lang=()=>nl?'nl':'en',t=(en,dutch)=>nl?dutch:en;
  const n=value=>value.toLocaleString(t('en-GB','nl-NL'));
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const board=$('board'),surface=$('surface'),limit=24,zoom=6;
  const file=location.protocol==='file:',bundled=document.documentElement.hasAttribute('data-bundled');
  const query=new URLSearchParams(location.search);
  let nl=query.get('lang')==='nl',mode='medium',view='boxes',example=null;
  let photo=null,output=null,map=null,regions=[],focus=-1,point=null,drag=null;
  let loading=true,saving=false,error=null,revision=0;
  const errors={
    format:['Open a PNG, JPEG or WebP of up to 32 MiB.','Open een PNG, JPEG of WebP van maximaal 32 MiB.'],
    size:['Each side must be 4–4096 px, with at most 4,194,304 pixels in total.','Houd elke zijde tussen 4 en 4096 px en het totaal op maximaal 4.194.304 pixels.'],
    sample:['This example could not be loaded. Open your own image or try again.','Dit voorbeeld kon niet worden geladen. Open je eigen foto of probeer het opnieuw.'],
    engine:['No export. The editor could not process this image.','Geen export. De editor kon deze foto niet bewerken.'],
    save:['Could not save your file.','Het opslaan is mislukt.'],
    box:['Select a rectangle inside the photo that covers at least one full 4 × 4 block.','Kies binnen de foto een rechthoek met minstens één heel blokje van 4 × 4 pixels.'],
    count:['Remove a region before adding another.','Verwijder eerst een selectie voordat je er een toevoegt.']
  };
  window.IGDemos={};
  // file: canvas pixels from another file would be unreadable. The offline
  // builder stores local PNGs as data URLs and leaves the online version small.
  async function sample(name){
    if(!bundled&&!file)return '../assets/'+name+'.png';
    if(name==='radio'&&window.IG_DEMO)return window.IG_DEMO;
    if(window.IGDemos[name])return window.IGDemos[name];
    await new Promise((ok,fail)=>{
      const s=document.createElement('script');
      s.src=name==='radio'?'../src/sample.js':'demos/'+name+'.js';
      s.onload=ok;s.onerror=fail;document.head.append(s);
    });
    return name==='radio'?window.IG_DEMO:window.IGDemos[name];
  }

  function translation(){
    document.documentElement.lang=lang();
    for(const [el,en,dutch] of labels)el.textContent=t(en,dutch);
    for(const [el,url] of links)el.href=url+(nl?(url.includes('?')?'&':'?')+'lang=nl':'');
    for(const b of all('[data-lang]'))pressed(b,b.dataset.lang===lang());
    $('examples').setAttribute('aria-label',t('Examples','Voorbeelden'));
    $('views').setAttribute('aria-label',t('View','Weergave'));
    board.setAttribute('aria-label',t('Move the loupe with arrow keys','Verplaats de loep met de pijltjestoetsen'));
  }
  function status(){
    $('workspace').setAttribute('aria-busy',String(loading));
    $('error').hidden=!error;
    $('error').textContent=error?t(...errors[error]):'';
    $('offline').hidden=!file||bundled;
    $('pending').hidden=!!photo;
    $('pending').textContent=loading?t('Loading photo…','Foto laden…'):t('Open another photo.','Open een andere foto.');
    $('open').disabled=loading;
    for(const [group,value] of [['mode',mode],['view',view],['example',example]]){
      for(const b of all('[data-'+group+']')){
        pressed(b,b.dataset[group]===value);
        b.disabled=group==='example'?loading||(file&&!bundled&&b.dataset.example!=='radio'):!photo;
      }
    }
    $('empty').hidden=!photo||!!regions.length;
    $('jump').disabled=regions.length<2;
    $('toggle').disabled=!regions.length;
    $('add').disabled=!photo;
    $('toggle').textContent=regions.some(r=>r.on)?t('Deselect all','Alles uit'):t('Select all','Alles aan');
    $('description').textContent=mode==='open'?t('Approximate each block with a gradual brightness change. This can leave visible steps.',
      'Benader elk blokje met een geleidelijk verloop van licht naar donker. Dat kan zichtbare trapjes geven.'):
      t('Each channel changes by at most '+IGContour.limits[mode]+' levels out of 255. Only whole 4 × 4 blocks inside a selection count.',
      'Elk kanaal verandert met maximaal '+IGContour.limits[mode]+' van 255 niveaus. Alleen hele blokjes van 4 × 4 binnen een selectie tellen mee.');
    $('hint').textContent=view==='boxes'?
      t('Drag to add a selection. Click to move the loupe.','Sleep om een selectie toe te voegen. Klik om de loep te verplaatsen.'):
      view==='changes'?t('Orange marks changed pixels. Click to inspect them.','Oranje markeert gewijzigde pixels. Klik om ze te bekijken.'):
      t('Click to move the loupe. Switch to Selection to draw.','Klik om de loep te verplaatsen. Teken in de weergave Selectie.');
    $('save').disabled=!output?.changed||saving||loading;
    for(const key of ['selected','changed','maxDelta'])$(key).textContent=output?n(output[key])+(key==='maxDelta'?' / 255':''):'—';
    $('note').hidden=!output||!!output.changed;
    $('note').textContent=output?.selected?t('No pixel changed here. Try a different detail.','Er is geen pixel veranderd. Probeer een ander detail.'):
      t('Select a detail to enable export.','Kies een detail om te kunnen exporteren.');
    $('size').textContent=photo?photo.width+' × '+photo.height+' px':'';
  }

  function make(tag,cls,label){
    const node=document.createElement(tag);node.className=cls;node.textContent=label;return node;
  }
  function place(node,[x,y,w,h]){
    Object.assign(node.style,{left:100*x/photo.width+'%',top:100*y/photo.height+'%',
      width:100*w/photo.width+'%',height:100*h/photo.height+'%'});
  }
  function list(){
    const children=[];
    $('overlap').hidden=!regions.some(({box:[x,y,w,h]},i)=>regions.some(({box:[a,b,c,d]},j)=>
      i<j&&x<a+c&&a<x+w&&y<b+d&&b<y+h));
    regions.forEach((region,i)=>{
      const name=region[lang()]||t('Selection ','Selectie ')+(i+1)+' · '+region.box[2]+' × '+region.box[3];
      const row=make('div','region','');
      const check=document.createElement('input');check.type='checkbox';check.checked=region.on;
      check.setAttribute('aria-label',name);
      check.onchange=()=>{region.on=check.checked;focus=i;render();};
      const button=make('button','go','');
      button.append(make('span','num',i+1),make('span','name',name));
      button.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>');
      button.setAttribute('aria-label',t('Inspect ','Bekijk ')+name);
      button.onclick=()=>inspect(i);
      row.append(check,button);
      if(region.custom){
        const remove=make('button','remove','×');
        remove.setAttribute('aria-label',t('Remove ','Verwijder ')+name);
        remove.onclick=()=>{regions.splice(i,1);focus=Math.min(i,regions.length-1);list();render();};
        row.append(remove);
      }
      children.push(row);
    });
    $('regions').replaceChildren(...children);
  }
  function outline(){
    $('outlines').replaceChildren();
    all('.region').forEach((el,i)=>el.classList.toggle('selected',focus===i));
    if(!photo||view!=='boxes')return;
    regions.forEach(({on,box},i)=>{
      if(!on)return;
      const frame=make('div','outline'+(i===focus?' selected':''),'');
      frame.append(make('span','num',i+1));place(frame,box);$('outlines').append(frame);
    });
  }
  function layout(){
    board.hidden=!photo;
    if(!photo)return;
    const w=photo.width,h=photo.height,scale=Math.min(surface.clientWidth/w,surface.clientHeight/h);
    Object.assign(board.style,{width:w*scale+'px',height:h*scale+'px',
      left:(surface.clientWidth-w*scale)/2+'px',top:(surface.clientHeight-h*scale)/2+'px'});
    $('marker').hidden=!point||view!=='boxes';
    if(!point)return;
    const cw=$('before').parentElement.clientWidth,ch=$('before').parentElement.clientHeight;
    const x=Math.round(point[0]-cw/(2*zoom)),y=Math.round(point[1]-ch/(2*zoom));
    for(const [node,src] of [[$('before'),photo],[$('after'),output?.canvas]]){
      node.width=cw;node.height=ch;
      if(!src)continue;
      const ctx=node.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.drawImage(src,x,y,cw/zoom,ch/zoom,0,0,cw,ch);
    }
    Object.assign($('marker').style,{left:point[0]/w*100+'%',top:point[1]/h*100+'%',
      width:cw/zoom*scale+'px',height:ch/zoom*scale+'px'});
  }
  new ResizeObserver(layout).observe(surface);
  new ResizeObserver(layout).observe($('before').parentElement);

  function inspect(i){
    focus=i;
    const r=regions[i];
    if(!r)point=photo?[Math.floor(photo.width/2),Math.floor(photo.height/2)]:null;
    else {
      const [x,y,w,h]=r.box;
      point=[Math.floor(x+w/2),Math.floor(y+h/2)];
      // Show a real changed edge near the chosen centre when one exists.
      if(output&&r.on){
        const a=photo.getContext('2d').getImageData(x,y,w,h).data;
        const b=output.canvas.getContext('2d').getImageData(x,y,w,h).data;
        let best=0;
        for(let v=0;v<h;v++)for(let u=0;u<w;u++){
          const k=(v*w+u)*4;
          const score=Math.abs(a[k]-b[k])/(1+((u-w/2)/w)**2+((v-h/2)/h)**2);
          if(score>best){best=score;point=[x+u,y+v];}
        }
      }
    }
    outline();layout();
  }
  function difference(){
    const w=photo.width,h=photo.height;
    const a=photo.getContext('2d').getImageData(0,0,w,h).data;
    const b=output.canvas.getContext('2d').getImageData(0,0,w,h);
    for(let i=0;i<a.length;i+=4){
      if(a[i]!==b.data[i]){b.data[i]=255;b.data[i+1]=111;b.data[i+2]=36;}
      else {const v=(a[i]+2*a[i+1]+a[i+2])*.1;b.data[i]=v+6;b.data[i+1]=v+27;b.data[i+2]=v+24;}
    }
    const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(b,0,0);return c;
  }
  function show(){
    if(view==='changes'&&output&&!map)map=difference();
    const shown=!output||view==='source'?photo:view==='changes'?map:output.canvas;
    $('photo').replaceChildren(...(shown?[shown]:[]));
    board.classList.toggle('pan',view!=='boxes');
    outline();layout();status();
  }
  function render(){
    revision++;error=null;output=map=null;
    try{
      output=IGContour.apply(photo,{mode,boxes:regions.filter(r=>r.on).map(r=>r.box)});
    }catch{error='engine';view='source';}
    inspect(focus);show();
  }
  async function load(name,upload){
    const job=++revision;
    drag=null;$('rubber').hidden=true;
    photo=output=map=point=error=null;regions=[];focus=-1;example=name;
    loading=true;view='boxes';mode='medium';
    $('filename').textContent='';$('before').width=$('after').width=0;$('manual').open=false;
    list();show();
    let url;
    try{
      if(upload&&(upload.size>32*1024*1024||!/^image\/(png|jpeg|webp)$/.test(upload.type)))throw Error();
      const image=new Image();image.src=upload?(url=URL.createObjectURL(upload)):await sample(name);
      await image.decode();
      if(job!==revision)return;
      const w=image.naturalWidth,h=image.naturalHeight;
      if(w<4||h<4||w>4096||h>4096||w*h>4194304){error='size';return;}
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0);
      if(name){
        regions=IGTargets[name].map(r=>({...r,on:true,box:r.box.map(v=>Math.round(v*1.6))}));
        focus=0;
      }
      $('filename').textContent=upload?upload.name:'';
      $('x').value=$('y').value=0;
      $('w').value=w;$('h').value=h;
      photo=canvas;
    }catch{if(job===revision)error=name?'sample':'format';}
    finally{
      if(url)URL.revokeObjectURL(url);
      if(job===revision){loading=false;list();if(photo)render();else show();}
    }
  }

  function add(box){
    const [x,y,w,h]=box;
    if(regions.length>=limit){error='count';status();return;}
    if(!box.every(Number.isInteger)||x<0||y<0||x+w>photo.width||y+h>photo.height||
       Math.ceil(x/4)>=Math.floor((x+w)/4)||Math.ceil(y/4)>=Math.floor((y+h)/4)){
      error='box';status();return;
    }
    regions.push({box,on:true,custom:true});focus=regions.length-1;
    view='boxes';$('manual').open=false;list();render();$('regions').scrollTop=$('regions').scrollHeight;
  }
  $('add').onclick=()=>add(['x','y','w','h'].map(id=>$(id).valueAsNumber));
  $('toggle').onclick=()=>{
    const on=!regions.some(r=>r.on);
    regions.forEach(r=>r.on=on);list();render();
  };
  $('jump').onclick=()=>inspect((focus+1)%regions.length);
  $('open').onclick=()=>$('file').click();
  $('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)load(null,f);};
  for(const b of all('[data-example]'))b.onclick=()=>load(b.dataset.example);
  for(const b of all('[data-view]'))b.onclick=()=>{view=b.dataset.view;show();};
  for(const b of all('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;render();};
  for(const b of all('[data-lang]'))b.onclick=()=>{
    nl=b.dataset.lang==='nl';
    const u=new URL(location.href);
    if(nl)u.searchParams.set('lang','nl');else u.searchParams.delete('lang');
    try{history.replaceState(null,'',u);}catch{}
    translation();list();show();
  };
  function position(e){
    const r=board.getBoundingClientRect();
    return [Math.max(0,Math.min(photo.width-1,Math.floor((e.clientX-r.left)*photo.width/r.width))),
      Math.max(0,Math.min(photo.height-1,Math.floor((e.clientY-r.top)*photo.height/r.height)))];
  }
  function rectangle(e){
    const [x,y]=position(e),[a,b]=drag.start;
    return [Math.min(x,a),Math.min(y,b),Math.abs(a-x)+1,Math.abs(b-y)+1];
  }
  board.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||!photo)return;
    board.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:position(e),x:e.clientX,y:e.clientY};
  };
  const drawing=e=>view==='boxes'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4;
  board.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    $('rubber').hidden=!drawing(e);place($('rubber'),rectangle(e));
  };
  board.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    if(drawing(e))add(rectangle(e));
    else{
      point=position(e);
      const [x,y]=point;
      focus=regions.findIndex(({box:[a,b,w,h]})=>x>=a&&x<a+w&&y>=b&&y<b+h);
      outline();layout();
    }
    drag=null;$('rubber').hidden=true;
  };
  board.onlostpointercapture=board.onpointercancel=e=>{
    if(e.pointerId===drag?.id){drag=null;$('rubber').hidden=true;}
  };
  board.onkeydown=e=>{
    if(!point)return;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(!d)return;e.preventDefault();
    point=[Math.max(0,Math.min(photo.width-1,point[0]+d[0])),Math.max(0,Math.min(photo.height-1,point[1]+d[1]))];
    layout();
  };
  $('save').onclick=()=>{
    if(!output?.changed||loading||saving)return;
    const job=revision;
    saving=true;status();
    function finish(blob){
      saving=false;status();
      if(job!==revision)return;
      if(!blob){error='save';status();return;}
      const link=document.createElement('a');link.download='imageguard-contour-'+mode+'.png';
      link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }
    try{output.canvas.toBlob(finish,'image/png');}catch{finish(null);}
  };
  translation();
  const wanted=query.get('object');
  load(Object.hasOwn(IGTargets,wanted)&&(!file||bundled)?wanted:'radio');
})();
