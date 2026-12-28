(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const query=new URLSearchParams(location.search);
  const examples=all('[data-example]');
  const board=$('board'),stage=$('stage'),marks=$('marks');
  const patterns={rack:{A:'LRRLLRLR',B:'RLLRRLRL'},console:{A:'DUUDDUDU',B:'UDDUUDUD'}};
  const get=(name,defaultValue)=>{
    const value=query.get(name);
    if(!all('[data-'+name+']').some(b=>b.dataset[name]===value))return defaultValue;
    return typeof defaultValue==='number'?Number(value):value;
  };
  const controls={pattern:get('pattern','A'),contrast:get('contrast',24),cap:get('cap',12),
    view:'sites',scale:'fit',zoom:6};
  let comparison=null;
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
    engine:['Could not process this photo. Try a different one.','Deze foto kon niet worden bewerkt. Probeer een andere.'],
    save:['Could not save the image. Please try again.','Opslaan mislukt. Probeer het opnieuw.']
  };

  function translate(){
    document.documentElement.lang=language;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    for(const [el,url] of links)el.href=url+t('',(url.includes('?')?'&':'?')+'lang=nl');
    for(const b of all('[data-lang]'))pressed(b,b.dataset.lang===language);
    $('examples').setAttribute('aria-label',t('Sample images','Voorbeelden'));
    $('views').setAttribute('aria-label',t('View','Weergave'));
    $('scale').setAttribute('aria-label',t('Photo size','Fotogrootte'));
    $('zoom').setAttribute('aria-label',t('Magnification','Vergroting'));
    board.setAttribute('aria-label',t('Use arrow keys to move the loupe','Verplaats de loep met de pijltjestoetsen'));
  }

  function syncQuery(){
    const url=new URL(location.href);
    const set=(name,value)=>value==null?url.searchParams.delete(name):url.searchParams.set(name,value);
    set('lang',language==='nl'?'nl':null);
    set('object',sample?.dataset.example);
    set('pattern',sample?controls.pattern:null);
    set('contrast',sample?controls.contrast:null);
    set('cap',controls.cap);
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
    $('settings').hidden=!sample;
    $('pair').hidden=!comparison;
    $('own').hidden=!report||!!sample;
    if(comparison){
      const {before,after,minimum}=comparison;
      $('inputDiff').textContent=n(before);
      $('outputDiff').textContent=n(after);
      const state=!before?'empty':after?'different':'match';
      $('pair').dataset.result=state;
      const limit=controls.cap;
      $('result').textContent=minimum>limit?t(
        'These originals require a limit of at least '+minimum+' for identical pixels. The current limit is '+limit+'.',
        'Bij deze originelen zijn gelijke pixels pas mogelijk vanaf limiet '+minimum+'. Je limiet is nu '+limit+'.'
      ):{
        empty:t('The two originals are already identical. Raise the contrast to test distinct marks.',
          'De originelen zijn al gelijk. Verhoog het contrast om verschillende streepjes te testen.'),
        different:t('The edits still differ. The pixels may reveal which pattern you used.',
          'De bewerkte beelden verschillen nog. Hun pixels kunnen het patroon verraden.'),
        match:t('Both patterns give the same pixels. The rest of the design remains visible.',
          'Beide patronen leveren dezelfde pixels op. De rest van het ontwerp blijft zichtbaar.')
      }[state];
    }
    $('error').hidden=!error;
    $('error').textContent=error?t(...errors[error]):'';
    $('pending').hidden=!!report;
    $('pending').textContent=busy?t('Finding contours…','Contouren zoeken…'):t('Open a photo to begin.','Open een foto om te beginnen.');

    const hints={
      sites:t('Boxes mark detected strokes. Tap to inspect.','Kaders markeren de lijnen. Tik voor detail.'),
      original:t('Original photo. Tap to inspect.','Originele foto. Tik voor detail.'),
      edited:t('PNG preview. Tap to inspect.','Voorbeeld van de PNG. Tik voor detail.'),
      diff:t('Absolute difference ×12. Black is unchanged.','Absoluut verschil ×12. Zwart is ongewijzigd.')
    };
    $('hint').textContent=report?hints[controls.view]:'';
    $('size').textContent=frame?frame.width+' × '+frame.height+' px':'';
    $('selected').textContent=report?n(sites.length):'—';
    $('changed').textContent=report?n(report.changed):'—';
    $('maxDelta').textContent=report?n(report.maxDelta)+' / 255':'—';
    $('status').hidden=!report||!!report.changed;
    $('status').textContent=sites.length
      ?t('No pixels changed at these settings.','Bij deze instellingen veranderde er geen pixel.')
      :t('No suitable strokes found. Try a sharp image with clear lines.','Geen geschikte lijnen gevonden. Probeer een scherpe afbeelding met duidelijke lijnen.');
    $('save').disabled=!report?.changed||saving;
    $('previous').disabled=!sites.length;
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

  function pixels(c){
    return c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);
  }
  function compare(a,b){
    if(a.width!==b.width||a.height!==b.height)throw Error('Mismatched variants');
    let count=0,peak=0;
    for(let i=0;i<a.data.length;i+=4){
      if(a.data[i+3]!==255||b.data[i+3]!==255)throw Error('Expected opaque pixels');
      const gap=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),
        Math.abs(a.data[i+2]-b.data[i+2]));
      if(gap)count++;
      peak=Math.max(peak,gap);
    }
    return {count,peak};
  }
  function specimen(pattern){
    const product=sample.dataset.example;
    return IGEndsFixture.draw(product,patterns[product][pattern],controls.contrast);
  }
  function endPoint(site){
    const {x,y,w,h,axis}=site;
    return {x:x+(axis==='horizontal'?w-1:Math.floor(w/2)),
            y:y+(axis==='vertical'?h-1:Math.floor(h/2))};
  }
  function render(keep=false){
    try{
      const {cap,pattern}=controls;
      if(sample){
        canvases.original=specimen(pattern);
        frame=pixels(canvases.original);
      }
      const {width,height,data}=frame;
      // Only a single frame enters the renderer. The opposite pattern is
      // drawn after this run and only used for the sample comparison.
      const output=IGEnds.apply(frame,{cap});
      if(sample){
        const other=pixels(specimen(pattern==='A'?'B':'A'));
        const second=IGEnds.apply(other,{cap});
        const {count,peak}=compare(frame,other);
        // A common pixel within cap of both inputs implies gap <= 2 * cap.
        // This bound describes the pair. It does not enter either edit.
        comparison={before:count,after:compare(output,second).count,minimum:Math.ceil(peak/2)};
      }
      report=output.report;
      sites=output.sites.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
      if(!keep||!point){
        index=sites.length?0:-1;
        point=sites.length?endPoint(sites[0]):{x:Math.floor(width/2),y:Math.floor(height/2)};
      }else{
        index=sites.findIndex(s=>{const p=endPoint(s);return point.x===p.x&&point.y===p.y;});
      }
      const diff=new ImageData(width,height);
      for(let p=0;p<data.length;p+=4){
        const delta=Math.max(Math.abs(data[p]-output.data[p]),Math.abs(data[p+1]-output.data[p+1]),
          Math.abs(data[p+2]-output.data[p+2]));
        diff.data[p]=diff.data[p+1]=diff.data[p+2]=12*delta;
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
      for(const {x,y,w,h} of sites)ink.rect(x-7,y-5,w+14,h+10);
      ink.strokeStyle='#11231f';ink.lineWidth=4;ink.stroke();
      ink.strokeStyle='#ffae52';ink.lineWidth=2;ink.stroke();
    }catch{reset();error='engine';}
    show(true);
  }

  function reset(){
    frame=report=point=error=comparison=null;
    canvases={};sites=[];index=-1;
  }

  async function load(example,upload){
    const job=++revision;
    reset();sample=example;busy=!!(example||upload);
    controls.scale='fit';controls.view='sites';
    $('filename').textContent=upload?.name||'';
    show();
    if(!busy)return;
    if(example){
      busy=false;
      // Show the first two marks of each orientation on the pattern buttons.
      for(const el of all('[data-pattern]')){
        const paths={L:'M7 2v12H1',R:'M7 2v12h6',D:'M1 7h12v7',U:'M1 8h12V1'};
        const [a,b]=patterns[example.dataset.example][el.dataset.pattern];
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 34 16');svg.setAttribute('aria-hidden','true');
        for(const [j,key] of [a,b].entries()){
          const p=document.createElementNS(svg.namespaceURI,'path');
          p.setAttribute('d',paths[key]);p.setAttribute('transform','translate('+(j*18+1)+' 0)');
          svg.append(p);
        }
        el.replaceChildren(el.dataset.pattern,svg);
      }
      render();
      return;
    }
    let url;
    try{
      if(!/^image\/(png|jpeg|webp)$/.test(upload.type)){error='format';return;}
      const img=new Image();
      img.src=url=URL.createObjectURL(upload);
      await img.decode();
      if(job!==revision)return;
      const w=img.naturalWidth,h=img.naturalHeight;
      if(w>4096||h>4096||w*h>4194304){error='size';return;}
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,w,h);
      for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]!==255){error='alpha';return;}
      frame=pixels;canvases.original=c;
    }catch{if(job===revision)error='format';}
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
  function jump(i){index=i;point=endPoint(sites[i]);layout(true);}
  $('previous').onclick=()=>jump(index<0?sites.length-1:(index+sites.length-1)%sites.length);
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
    if(['pattern','contrast','cap'].includes(key)){
      syncQuery();
      revision++;error=null;render(true);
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
          a.download='imageguard-ends.png';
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
  for(const button of examples)button.onclick=()=>{load(button);syncQuery();};
  translate();
  load(examples.find(b=>b.dataset.example===query.get('object'))||examples[0]);
})();
