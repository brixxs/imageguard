(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const labels=all('[data-nl]').map(el=>[el,el.textContent,el.dataset.nl]);
  const links=all('[data-local]').map(el=>[el,el.getAttribute('href')]);
  const sides=all('[data-side]');
  const names=['reference','left','right'];
  const products=['rack','console'];
  const captures=new Map();
  const query=new URLSearchParams(location.search);
  const low=query.get('contrast')==='5';
  const contrast=low?5:24,cap=low?3:12;
  const imageKey=(product,pattern)=>product+'-'+pattern+(low?'-5':'');
  let lang=query.get('lang')==='nl'?'nl':'en';
  let plan=[],answers=[],active=null,choice=null;
  const t=(en,nl)=>lang==='nl'?nl:en;
  const sideName=value=>value==='left'?t('Left','Links'):t('Right','Rechts');
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));

  // Shuffle the four references without replacement. Side assignments are
  // separate fair draws, with no balancing rule to reveal the final answer.
  function randomBelow(n){
    const limit=256-256%n;
    let value;
    do{value=crypto.getRandomValues(new Uint8Array(1))[0];}while(value>=limit);
    return value%n;
  }
  function schedule(){
    const list=products.flatMap(product=>['A','B'].map(pattern=>({product,pattern})));
    for(let i=list.length-1;i>0;i--){
      const j=randomBelow(i+1);
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list.map(({product,pattern})=>{
      const reference=imageKey(product,pattern),edited=imageKey(product,'shared');
      const originalOnLeft=randomBelow(2)===0;
      return {product,pattern,reference,left:originalOnLeft?reference:edited,
        right:originalOnLeft?edited:reference,correctSide:originalOnLeft?'left':'right'};
    });
  }

  // Integer CSS sizes keep all three source rasters at the same scale.
  function fit(){
    const grid=$('pictures'),stacked=matchMedia('(max-width:736px)').matches;
    const cols=stacked?2:3,gap=parseFloat(getComputedStyle(grid).columnGap);
    const side=Math.floor((grid.getBoundingClientRect().width-(cols-1)*gap)/cols);
    for(const id of names)$(id).style.width=Math.min(640,side)+'px';
  }
  // Export the browser's CSS geometry at presentation and confirmation.
  // allImagesInView describes the canvas bounds at that instant. It does
  // not establish that the participant attended to the entire image.
  function display(){
    const rect=$('reference').getBoundingClientRect(),viewport=window.visualViewport;
    return {
      layout:matchMedia('(max-width:736px)').matches?'reference-above':'reference-center',
      imageCssPixels:rect.width,cssScale:rect.width/640,
      viewportCssPixels:[innerWidth,innerHeight],devicePixelRatio,
      visualViewportScale:viewport?.scale??null,
      allImagesInView:names.every(id=>{
        const r=$(id).getBoundingClientRect();
        const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0;
        return r.left>=x&&r.right<=x+(viewport?.width||innerWidth)&&r.top>=y&&r.bottom<=y+(viewport?.height||innerHeight);
      })
    };
  }
  function dimensions(){
    if(!active)return;
    fit();
    const d=display(),size=d.imageCssPixels;
    if(active.initialDisplay){
      const a=active.initialDisplay;
      if(a.imageCssPixels!==size||a.devicePixelRatio!==d.devicePixelRatio||
        a.visualViewportScale!==d.visualViewportScale||a.viewportCssPixels.some((v,i)=>v!==d.viewportCssPixels[i])){
        active.displayChanged=true;
      }
    }
    $('dimensions').textContent=t('Source ','Bron ')+ '640 × 640 px · '+
      t('Display ','Weergave ')+size+' × '+size+' CSS px';
    $('downscaled').hidden=size===640;
  }
  function status(){
    $('progress').textContent=(answers.length+1)+' / 4';
    $('confirm').textContent=answers.length===3?t('Show results','Bekijk uitslag'):t('Confirm and continue','Bevestig en ga verder');
    $('confirm').disabled=!choice;
    for(const el of sides)pressed(el,el.dataset.side===choice);
    dimensions();
  }
  function renderResults(){
    const total=answers.filter(a=>a.correct).length;
    $('score').textContent=t('You matched '+total+' of 4','Je had er '+total+' van de 4 goed');
    $('settings').textContent=t('Original contrast ','Oorspronkelijk contrast ')+contrast+
      t(' · Limit per RGB channel ',' · Limiet per RGB-kanaal ')+cap;
    $('alternate').textContent=t('Try contrast ','Probeer contrast ')+(low?24:5)+' →';
    const alternate=new URL('match.html',location.href);
    if(!low)alternate.searchParams.set('contrast','5');
    if(lang==='nl')alternate.searchParams.set('lang','nl');
    $('alternate').href=alternate.href;
    const body=document.querySelector('tbody');
    body.replaceChildren();
    for(const a of answers){
      const row=body.insertRow();
      const item=(a.product==='rack'?'Rack':t('Console','Mengpaneel'))+' '+a.pattern;
      for(const value of [a.round,item,sideName(a.choice),sideName(a.correctSide),
        a.correct?t('Match','Juist'):t('Miss','Fout')])row.insertCell().textContent=value;
      if(!a.correct)row.lastChild.className='miss';
    }
  }
  function translate(){
    document.documentElement.lang=lang;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    $('method').textContent=t('The originals use contrast '+contrast+'. Each RGB channel can change by at most '+cap+'.',
      'De originelen gebruiken contrast '+contrast+'. Elk RGB-kanaal mag maximaal '+cap+' niveaus veranderen.');
    for(const [el,url] of links)el.href=url+t('','?lang=nl');
    for(const el of all('[data-lang]'))pressed(el,el.dataset.lang===lang);
    if(active)status();
    if(answers.length===4)renderResults();
  }
  function next(){
    const trial=plan[answers.length];
    choice=null;
    // All six source PNGs were decoded before round one. The three canvases
    // have neutral accessible names and no filenames or condition labels.
    for(const id of names)$(id).getContext('2d').drawImage(captures.get(trial[id]),0,0);
    active={round:answers.length+1,...trial,displayChanged:false,tabHidden:document.hidden};
    status();
    if(answers.length){
      $('question').focus({preventScroll:true});
      $('question').scrollIntoView({block:'nearest'});
    }
    active.initialDisplay=display();
  }
  function start(){
    plan=schedule();answers=[];
    $('results').hidden=true;$('task').hidden=false;
    document.querySelector('tbody').replaceChildren();$('score').textContent='';
    next();
  }
  for(const el of sides)el.onclick=()=>{
    if(!active)return;
    choice=el.dataset.side;
    status();
  };
  $('confirm').onclick=()=>{
    if(!active||!choice)return;
    dimensions();
    answers.push({...active,choice,correct:choice===active.correctSide,language:lang,finalDisplay:display()});
    active=choice=null;
    if(answers.length<plan.length){next();return;}
    $('task').hidden=true;$('results').hidden=false;
    renderResults();$('score').focus();
  };
  $('restart').onclick=()=>{start();$('question').focus();};
  $('download').onclick=()=>{
    if(answers.length!==4)return;
    // Each image key in the export resolves to captures/<key>.png.
    // No persistent browser storage, user ID, timestamp or server endpoint.
    const result={protocol:'imageguard-09-match-v1',sourcePixels:[640,640],contrast,cap,
      independentComparisons:false,correct:answers.filter(a=>a.correct).length,rounds:answers};
    const blob=new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'});
    const link=document.createElement('a');
    link.download=low?'imageguard-09-match-5.json':'imageguard-09-match.json';link.href=URL.createObjectURL(blob);
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  for(const el of all('[data-lang]'))el.onclick=()=>{
    lang=el.dataset.lang;translate();
    const url=new URL(location.href);
    if(lang==='nl')url.searchParams.set('lang','nl');
    else url.searchParams.delete('lang');
    try{history.replaceState(null,'',url);}catch{}
  };
  window.addEventListener('resize',dimensions);
  window.visualViewport?.addEventListener('resize',dimensions);
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden)active.tabHidden=true;});
  translate();
  $('loading').hidden=false;
  Promise.all(products.flatMap(product=>['A','B','shared'].map(async pattern=>{
    const key=imageKey(product,pattern);
    const image=new Image();
    image.src='captures/'+key+'.png';
    await image.decode();
    if(image.naturalWidth!==640||image.naturalHeight!==640)throw Error('Incorrect capture size');
    captures.set(key,image);
  }))).finally(()=>{$('loading').hidden=true;})
    .then(start).catch(()=>{$('task').hidden=true;$('error').hidden=false;});
})();
