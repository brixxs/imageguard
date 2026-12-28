(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const query=new URLSearchParams(location.search);
  const examples=all('[data-example]');
  const sourceOnly=location.protocol==='file:'&&!window.IGAutoExamples;
  const board=$('board'),stage=$('stage'),marks=$('marks');
  const initialMode=['spread','random'].includes(query.get('mode'))?query.get('mode'):'shape';
  const controls={mode:initialMode,count:256,cap:5,view:'sites',scale:'fit',zoom:6};
  const crops={original:$('before'),edited:$('after'),diff:$('change')};
  const buttons=Object.keys(controls).flatMap(key=>all('[data-'+key+']').map(el=>[key,el]));
  const t=(en,nl)=>language==='nl'?nl:en;
  const n=value=>value.toLocaleString(t('en-GB','nl-NL'));
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  let language=query.get('lang')==='nl'?'nl':'en';
  let frame=null,canvases={},report=null,sites=[],point=null,index=-1;
  let sample=null,error=null,busy=false,saving=false,revision=0;
  const errors={
    format:['Open a valid PNG, JPEG or WebP.','Open een geldige PNG, JPEG of WebP.'],
    size:['Use up to 4096 px per side and 4,194,304 pixels in total.','Gebruik maximaal 4096 px per zijde en 4.194.304 pixels in totaal.'],
    alpha:['Remove transparency before opening this image.','Verwijder de transparantie voordat je deze foto opent.'],
    example:['Could not open this example. Try a local photo.','Dit voorbeeld kon niet worden geopend. Probeer je eigen foto.'],
    engine:['Could not process this photo. Try a different one.','Deze foto kon niet worden bewerkt. Probeer een andere.'],
    save:['Could not save the image. Please try again.','Opslaan mislukt. Probeer het opnieuw.']
  };

  function translate(){
    document.documentElement.lang=language;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    for(const [el,url] of links)el.href=url+t('',(url.includes('?')?'&':'?')+'lang=nl');
    for(const b of all('[data-lang]'))pressed(b,b.dataset.lang===language);
    $('examples').setAttribute('aria-label',t('Sample photos','Voorbeeldfoto’s'));
    $('views').setAttribute('aria-label',t('View','Weergave'));
    $('scale').setAttribute('aria-label',t('Photo size','Fotogrootte'));
    $('zoom').setAttribute('aria-label',t('Magnification','Vergroting'));
    board.setAttribute('aria-label',t('Use arrow keys to move the loupe','Verplaats de loep met de pijltjestoetsen'));
  }

  function syncQuery(){
    const url=new URL(location.href);
    for(const [key,value] of [['lang',language==='nl'?'nl':''],['mode',controls.mode==='shape'?'':controls.mode],['object',sample?.dataset.example]]){
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    try{history.replaceState(null,'',url);}catch{}
  }

  function status(){
    document.body.dataset.state=busy?'busy':error?'error':!report?'waiting':report.changed?'ready':'unchanged';
    for(const [key,el] of buttons){
      pressed(el,el.dataset[key]===String(controls[key]));
      el.disabled=!report;
    }
    for(const b of examples)pressed(b,b===sample);
    $('local').hidden=!$('filename').textContent;
    $('offline').hidden=!sourceOnly||!$('local').hidden;
    $('error').hidden=!error;
    $('error').textContent=error?t(...errors[error]):'';
    $('pending').hidden=!!report;
    $('pending').textContent=busy?t('Finding contours…','Contouren zoeken…'):t('Open a photo to begin.','Open een foto om te beginnen.');
    $('description').textContent={
      shape:t('Favor edges that change direction at two different scales.','Geef voorrang aan randen die op twee schalen van richting veranderen.'),
      spread:t('Each extra point in an 84 × 84 px tile gets less weight so a repeating pattern is less likely to dominate.',
        'Elk extra punt in een vak van 84 × 84 px telt minder zwaar. Zo overheerst een herhalend patroon minder snel.'),
      random:t('Draw a repeatable random sample from the same pool of points.','Kies uit dezelfde punten. Bij herhaling krijg je dezelfde willekeurige selectie.')
    }[controls.mode];
    const hints={
      sites:t('Rings mark selected points. Tap to inspect.','Cirkels markeren de selectie. Tik voor detail.'),
      original:t('Original photo. Tap to inspect.','Originele foto. Tik voor detail.'),
      edited:t('PNG preview. Tap to inspect.','Voorbeeld van de PNG. Tik voor detail.'),
      diff:t('Absolute difference ×28. Black is unchanged.','Absoluut verschil ×28. Zwart is ongewijzigd.')
    };
    $('hint').textContent=report?hints[controls.view]:'';
    $('size').textContent=frame?frame.width+' × '+frame.height+' px':'';
    $('selected').textContent=report?n(sites.length)+' / '+n(report.eligible):'—';
    $('processed').textContent=report?n(report.selected):'—';
    $('changed').textContent=report?n(report.changed):'—';
    $('maxDelta').textContent=report?n(report.maxDelta)+' / 255':'—';
    $('status').hidden=!report||!!report.changed;
    $('status').textContent=sites.length
      ?t('No pixels changed at these settings.','Bij deze instellingen veranderde er geen pixel.')
      :t('No suitable contour points found. Try a different photo.','Geen geschikte contourpunten gevonden. Probeer een andere foto.');
    $('save').disabled=!report?.changed||saving;
    $('best').disabled=!sites.length;
    $('next').disabled=!sites.length;
  }

  function drawLoupe(){
    $('position').textContent=index<0?'':(index+1)+' / '+sites.length;
    $('coords').textContent=point?'x '+point.x+' · y '+point.y:'';
    for(const [view,canvas] of Object.entries(crops)){
      if(!point){canvas.width=0;continue;}
      const width=canvas.parentElement.clientWidth,height=canvas.parentElement.clientHeight;
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'),z=controls.zoom;
      ctx.imageSmoothingEnabled=false;
      // Target the centre of a pixel. At the edges, leave off-image space blank.
      const left=Math.round(width/2-(point.x+.5)*z),top=Math.round(height/2-(point.y+.5)*z);
      ctx.drawImage(canvases[view],left,top,frame.width*z,frame.height*z);
      if(view==='original'){
        const scale=board.getBoundingClientRect().width/frame.width;
        Object.assign($('marker').style,{
          left:(point.x+.5)*scale+'px',top:(point.y+.5)*scale+'px',
          width:width*scale/z+'px',height:height*scale/z+'px'
        });
      }
    }
  }

  function layout(center=false){
    if(!report)return;
    const w=frame.width,h=frame.height;
    const scale=controls.scale==='actual'?1:Math.min(stage.clientWidth/w,stage.clientHeight/h);
    Object.assign(board.style,{width:w*scale+'px',height:h*scale+'px',
      left:Math.max(0,(stage.clientWidth-w*scale)/2)+'px',top:Math.max(0,(stage.clientHeight-h*scale)/2)+'px'});
    if(center){
      stage.scrollLeft=(point.x+.5)*scale-stage.clientWidth/2;
      stage.scrollTop=(point.y+.5)*scale-stage.clientHeight/2;
    }
    drawLoupe();
  }

  function show(center=false){
    board.hidden=!report;
    const selection=controls.view==='sites';
    marks.hidden=$('marker').hidden=!selection;
    const shown=canvases[selection?'original':controls.view];
    $('image').replaceChildren(...(shown?[shown]:[]));
    if(!report){marks.width=0;drawLoupe();}
    status();layout(center);
  }

  function render(){
    const {width,height,data}=frame;
    try{
      const {mode,count,cap}=controls;
      const output=mode==='spread'?IGSpread.apply(frame,{count,cap}):IGAuto.apply(frame,{mode,count,cap});
      report=output.report;
      // Keep the weighted order for spread. Only the random draw is unranked.
      sites=output.sites;
      if(mode==='random')sites=sites.slice().sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x);
      index=sites.length?0:-1;
      point=sites[0]||{x:Math.floor(width/2),y:Math.floor(height/2)};
      const diff=new ImageData(width,height);
      for(let p=0;p<data.length;p+=4){
        const delta=Math.max(Math.abs(data[p]-output.data[p]),Math.abs(data[p+1]-output.data[p+1]),
          Math.abs(data[p+2]-output.data[p+2]));
        diff.data[p]=diff.data[p+1]=diff.data[p+2]=28*delta;
        diff.data[p+3]=255;
      }
      for(const [key,pixels] of [['edited',new ImageData(output.data,width,height)],['diff',diff]]){
        const c=canvases[key]||document.createElement('canvas');
        c.width=width;c.height=height;
        c.getContext('2d').putImageData(pixels,0,0);
        canvases[key]=c;
      }
      // Never draw the selection or loupe on the image being exported.
      marks.width=width;marks.height=height;
      const ink=marks.getContext('2d');
      for(const {x,y,r} of sites){
        ink.moveTo(x+.5+r,y+.5);ink.arc(x+.5,y+.5,r,0,2*Math.PI);
      }
      ink.strokeStyle='#11231f';ink.lineWidth=3;ink.stroke();
      ink.strokeStyle='#ffab56';ink.lineWidth=1.6;ink.stroke();
    }catch{reset();error='engine';}
    show(true);
  }

  function reset(){
    frame=report=point=error=null;
    canvases={};sites=[];index=-1;
  }

  async function load(example,upload){
    const job=++revision;
    reset();sample=example;busy=!!(example||upload);
    controls.scale='fit';controls.view='sites';
    $('filename').textContent=upload?.name||'';
    show();
    if(!busy)return;
    let url;
    try{
      if(upload&&!/^image\/(png|jpeg|webp)$/.test(upload.type)){error='format';return;}
      const img=upload?new Image():example.querySelector('img');
      if(upload)img.src=url=URL.createObjectURL(upload);
      await img.decode();
      if(job!==revision)return;
      const w=img.naturalWidth,h=img.naturalHeight;
      if(w>4096||h>4096||w*h>4194304){error='size';return;}
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,w,h);
      for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]!==255){error='alpha';return;}
      frame=pixels;canvases.original=c;
    }catch{if(job===revision)error=example?'example':'format';}
    finally{
      if(url)URL.revokeObjectURL(url);
      if(job===revision){
        busy=false;
        if(frame)render();else show();
      }
    }
  }

  function move(x,y){
    index=-1;
    point={x:Math.max(0,Math.min(frame.width-1,x)),y:Math.max(0,Math.min(frame.height-1,y))};
    drawLoupe();
  }
  board.onclick=event=>{
    if(!frame)return;
    const box=board.getBoundingClientRect();
    move(Math.floor((event.clientX-box.left)*frame.width/box.width),
      Math.floor((event.clientY-box.top)*frame.height/box.height));
  };
  board.onkeydown=event=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key];
    if(!d||!point)return;
    event.preventDefault();
    move(point.x+d[0],point.y+d[1]);
    if(controls.scale==='actual')layout(true);
  };
  function jump(i){index=i;point=sites[i];layout(true);}
  $('best').onclick=()=>jump(0);
  $('next').onclick=()=>jump((index+1)%sites.length);
  $('open').onclick=()=>$('file').click();
  $('file').onchange=event=>{
    const file=event.target.files[0];event.target.value='';
    if(file){load(null,file);syncQuery();}
  };
  $('clear').onclick=()=>load(null,null);
  for(const [key,el] of buttons)el.onclick=()=>{
    const value=typeof controls[key]==='number'?Number(el.dataset[key]):el.dataset[key];
    if(value===controls[key])return;
    controls[key]=value;
    if(key==='mode')syncQuery();
    if(['mode','cap','count'].includes(key)){
      revision++;error=null;render();
    }else show(key==='scale');
  };
  for(const el of all('[data-lang]'))el.onclick=()=>{
    language=el.dataset.lang;
    syncQuery();
    translate();status();layout();
  };
  $('save').onclick=()=>{
    if(saving||!report?.changed)return;
    const job=revision;
    saving=true;error=null;status();
    function finish(blob){
      saving=false;
      if(job===revision){
        if(!blob)error='save';
        else{
          const a=document.createElement('a');
          a.download='imageguard-auto-'+controls.mode+'.png';
          a.href=URL.createObjectURL(blob);a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }
      }
      status();
    }
    try{canvases.edited.toBlob(finish,'image/png');}catch{finish(null);}
  };

  const resize=new ResizeObserver(()=>layout());
  resize.observe(stage);resize.observe(crops.original.parentElement);
  $('examples').hidden=sourceOnly;
  if(!sourceOnly)for(const button of examples){
    const name=button.dataset.example;
    button.querySelector('img').src=window.IGAutoExamples?.[name]||'../research/contour/captures/'+name+'-clean.png';
    button.onclick=()=>{load(button);syncQuery();};
  }
  translate();
  load(sourceOnly?null:examples.find(b=>b.dataset.example===query.get('object'))||examples[0]);
})();
