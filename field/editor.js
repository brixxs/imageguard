(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>[...document.querySelectorAll(selector)];
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const pressed=(node,value)=>node.setAttribute('aria-pressed',String(value));
  let nl=new URLSearchParams(location.search).get('lang')==='nl';
  const text=(en,dutch)=>nl?dutch:en;
  const number=value=>value.toLocaleString(nl?'nl-NL':'en-GB');
  const descriptions={
    quiet:['Prioritise textured areas. Each colour channel changes by at most 12 levels out of 255.',
      'Geeft voorrang aan textuur. Elk kleurkanaal verandert met maximaal 12 van de 255 niveaus.'],
    full:['Replace patches even at strong edges. There is no colour limit. Changes can be conspicuous.',
      'Vervangt plekjes ook bij scherpe randen. Het kleurverschil is onbegrensd en kan opvallen.'],
    placebo:['Control treatment. Use a fixed random order among eligible patches, with the same 12-level limit.',
      'Controleproef met een vaste willekeurige volgorde van geschikte plekjes. Ook hier geldt de grens van 12 niveaus.']
  };
  const errors={
    format:['Choose a PNG, JPEG or WebP up to 32 MiB.','Kies een PNG, JPEG of WebP tot 32 MiB.'],
    size:['Choose at most 4,194,304 pixels and 4096 px per side.','Kies maximaal 4.194.304 pixels en 4096 px per zijde.'],
    alpha:['Transparent pixels detected. Choose an opaque photo.','Transparante pixels gevonden. Kies een foto zonder transparantie.'],
    empty:['No suitable patches. Try Full or another image.','Geen geschikte plekjes. Probeer Volledig of een andere foto.'],
    engine:['Processing failed. Check the local files and try another image.','Bewerking mislukt. Controleer de lokale bestanden en probeer een andere foto.'],
    save:['Could not save this PNG.','De PNG kon niet worden opgeslagen.']
  };
  const board=$('board'),surface=$('surface'),marker=$('marker'),zoom=8;
  const stats=['count','excluded','changed','maxDelta'];
  let source,result,changes,point,sites=[],current=0,mode='quiet',count=512,view='result';
  let error='',busy=true,loading=true,revision=0,saving=false;

  function status(){
    $('error').hidden=!error;
    $('error').textContent=error?text(...errors[error]):'';
    $('workspace').setAttribute('aria-busy',String(busy));
    $('open').disabled=$('reset').disabled=loading;
    $('pending').hidden=!!source;
    $('pending').textContent=busy?text('Loading photo…','Foto laden…'):text('Open another photo.','Open een andere foto.');
    $('description').textContent=text(...descriptions[mode]);
    for(const group of ['mode','count','view'])for(const b of all('[data-'+group+']')){
      const value=group==='mode'?mode:group==='count'?count:view;
      pressed(b,b.dataset[group]===String(value));
      b.disabled=group==='view'?!result:!source;
    }
    $('hint').textContent=view==='changes' && result?
      text('Orange marks changed pixels. Click to inspect them.','Oranje markeert gewijzigde pixels. Klik om ze te bekijken.'):
      text('Click or tap to move the loupe. The selection stays fixed.','Klik of tik om de loep te verplaatsen. De selectie blijft gelijk.');
    $('jump').disabled=sites.length<2;
    $('save').disabled=!result?.verified || !result.count || !result.changed || busy || saving;
    for(const key of stats) $(key).textContent=result?number(result[key])+(key==='maxDelta'?' / 255':''):'—';
    const check=$('check');
    check.classList.toggle('failed',!!result && (!result.verified || !result.changed));
    if(!result) check.textContent=busy?text('Processing and checking locally…','Lokale bewerking en controle…'):
      text('No export available.','Geen export beschikbaar.');
    else if(!result.verified) check.textContent=text('The fixed-position check failed. Download blocked.',
      'De controle met vaste posities is mislukt. Download geblokkeerd.');
    else if(!result.changed) check.textContent=text('No pixels changed. Try a different photo. Download blocked.',
      'Er is geen pixel veranderd. Probeer een andere foto. Download geblokkeerd.');
    else check.textContent=text('Fixed positions checked. Inverting the selected pixels before repair produced identical output.',
      'Vaste posities gecontroleerd. Dezelfde plekjes vooraf in negatief zetten gaf na herstel exact dezelfde foto.');
  }
  function language(){
    document.documentElement.lang=nl?'nl':'en';
    for(const [el,en,dutch] of labels) el.textContent=text(en,dutch);
    for(const [el,url] of links) el.href=url+(nl?(url.includes('?')?'&':'?')+'lang=nl':'');
    for(const b of all('[data-lang]')) pressed(b,b.dataset.lang===document.documentElement.lang);
    $('views').setAttribute('aria-label',text('Preview','Voorbeeld'));
    board.setAttribute('aria-label',text('Move the loupe with the arrow keys','Verplaats de loep met de pijltjestoetsen'));
    status();
  }
  for(const b of all('[data-lang]')) b.onclick=()=>{
    nl=b.dataset.lang==='nl';
    const url=new URL(location.href);
    if(nl)url.searchParams.set('lang','nl');else url.searchParams.delete('lang');
    try{history.replaceState(null,'',url);}catch{}
    language();
  };

  function layout(){
    board.hidden=!source;
    marker.hidden=!result;
    board.tabIndex=result?0:-1;
    if(!source)return;
    const w=source.width,h=source.height,scale=Math.min(surface.clientWidth/w,surface.clientHeight/h);
    Object.assign(board.style,{width:w*scale+'px',height:h*scale+'px',
      left:(surface.clientWidth-w*scale)/2+'px',top:(surface.clientHeight-h*scale)/2+'px'});
    if(!result || !point)return;
    const [x,y]=point;
    const cw=$('before').parentElement.clientWidth,ch=$('before').parentElement.clientHeight;
    const left=Math.round(x+.5-cw/(2*zoom)),top=Math.round(y+.5-ch/(2*zoom));
    for(const [c,photo] of [[$('before'),source],[$('after'),result.canvas]]){
      c.width=cw;c.height=ch;
      const ctx=c.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(photo,left,top,cw/zoom,ch/zoom,0,0,cw,ch);
    }
    Object.assign(marker.style,{width:cw/zoom*scale+'px',height:ch/zoom*scale+'px',
      left:(x+.5)/w*100+'%',top:(y+.5)/h*100+'%'});
  }
  new ResizeObserver(layout).observe(surface);
  new ResizeObserver(layout).observe($('before').parentElement);
  function show(){
    const photo=!result||view==='source'?source:view==='changes'?changes:result.canvas;
    $('photo').replaceChildren(...(photo?[photo]:[]));
    status();layout();
  }
  function invalidate(){
    revision++;
    busy=true;result=changes=point=null;sites=[];current=0;error='';
    $('before').width=$('after').width=0;
    show();
    return revision;
  }
  // The orange map is a display layer only. It never enters the renderer or PNG.
  function inspect(){
    const w=source.width,h=source.height;
    const src=source.getContext('2d').getImageData(0,0,w,h).data;
    const map=result.canvas.getContext('2d').getImageData(0,0,w,h);
    const dst=map.data;
    const different=(k)=>src[k]!==dst[k] || src[k+1]!==dst[k+1] || src[k+2]!==dst[k+2];
    const r=result.radius;
    sites=result.centers.filter(([x,y])=>{
      for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++)
        if(u*u+v*v<=r*r && different(4*((y+v)*w+x+u)))return true;
      return false;
    });
    point=sites[0]||result.centers[0];
    for(let k=0;k<dst.length;k+=4){
      if(different(k)) {dst[k]=255;dst[k+1]=105;dst[k+2]=36;}
      else {const grey=(src[k]+2*src[k+1]+src[k+2])*.1;dst[k]=grey+6;dst[k+1]=grey+27;dst[k+2]=grey+24;}
    }
    changes=document.createElement('canvas');
    changes.width=w;changes.height=h;
    changes.getContext('2d').putImageData(map,0,0);
  }
  function render(){
    if(!source)return;
    const job=invalidate();
    setTimeout(()=>{
      if(job!==revision)return;
      try{
        const out=IGField.apply(source,{mode,count});
        if(!out.count)throw Error('No eligible sites');
        if(out.canvas.width!==source.width||out.canvas.height!==source.height)throw Error();
        result=out;
        inspect();
      }catch(e){
        result=changes=point=null;sites=[];
        error=e.message==='No eligible sites'?'empty':'engine';
      }
      busy=false;show();
    },30);
  }
  async function load(file){
    source=null;loading=true;view='result';
    const job=invalidate();
    $('filename').textContent=$('size').textContent='';
    let url;
    try{
      if(file && (file.size>32*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)))throw Error();
      const image=new Image();
      image.src=file?(url=URL.createObjectURL(file)):IG_DEMO;
      await image.decode();
      if(job!==revision)return;
      const w=image.naturalWidth,h=image.naturalHeight;
      if(!w||!h||w>4096||h>4096||w*h>4194304){error='size';return;}
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,w,h).data;
      for(let i=3;i<data.length;i+=4) if(data[i]!==255){error='alpha';return;}
      source=c;
      $('filename').textContent=file?file.name:'radio.png';
      $('size').textContent=w+' × '+h+' px';
      if(!file){mode='quiet';count=512;}
    }catch{if(job===revision)error='format';}
    finally{
      if(url)URL.revokeObjectURL(url);
      if(job===revision){
        loading=false;
        if(source)render();else{busy=false;show();}
      }
    }
  }
  $('open').onclick=()=>$('file').click();
  $('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)load(file);};
  $('reset').onclick=()=>load(null);
  for(const b of all('[data-count]'))b.onclick=()=>{count=Number(b.dataset.count);render();};
  for(const b of all('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;render();};
  for(const b of all('[data-view]'))b.onclick=()=>{view=b.dataset.view;show();};
  $('jump').onclick=()=>{current=(current+1)%sites.length;point=sites[current];layout();};
  function move(x,y){
    point=[Math.min(source.width-1,Math.max(0,Math.floor(x))),Math.min(source.height-1,Math.max(0,Math.floor(y)))];
    layout();
  }
  board.onclick=e=>{
    if(!result||!e.detail)return;
    const box=board.getBoundingClientRect();
    move((e.clientX-box.left)*source.width/box.width,(e.clientY-box.top)*source.height/box.height);
  };
  board.onkeydown=e=>{
    if(!result)return;
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta){e.preventDefault();move(point[0]+delta[0],point[1]+delta[1]);}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();$('jump').click();}
  };
  $('save').onclick=()=>{
    if(!result?.verified||!result.count||!result.changed||busy||saving)return;
    const selected=result,job=revision;
    saving=true;status();
    const finish=blob=>{
      saving=false;status();
      if(job!==revision || result!==selected)return;
      if(!blob){error='save';status();return;}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='imageguard-field-'+mode+'.png';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    try{selected.canvas.toBlob(finish,'image/png');}catch{finish(null);}
  };
  language();load(null);
})();
