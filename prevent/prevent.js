(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const nl = new URLSearchParams(location.search).get('lang') === 'nl';
  const t = (en, dutch) => nl ? dutch : en;
  const percent = n => n.toLocaleString(nl ? 'nl-NL' : 'en-GB',
    {style:'percent',maximumFractionDigits:2});
  const initial = {x:217/640, y:354/640, radius:77/640, texture:true};
  // The radio setting from research/prevention/pinpoint.json. No fetch on file://.
  const tiny = {x:0.7107812499999999, y:0.35921875000000003, radius:0.005546875, texture:false};
  const board = $('board'), surface = $('sourceSurface'), ring = $('ring');
  const radius = $('radius'), texture = $('texture');
  const loupe = $('loupe'), finePoint = $('finePoint'), zoom = 8;
  const controlCheck = $('controlCheck');
  let original, ready, point, pending, drag, crop, demo, saving = false, mode = 'withhold';
  if (nl) {
    document.documentElement.lang = 'nl';
    document.title = 'Fotovoorbeeld · Brixxs ImageGuard';
    document.querySelectorAll('[data-nl]').forEach(el => {el.textContent = el.dataset.nl;});
    document.querySelectorAll('[data-page]').forEach(el => {
      el.href = el.dataset.page + (el.dataset.page.includes('?')?'&':'?') + 'lang=nl';
    });
    $('shrink').setAttribute('aria-label','Verklein straal');
    $('grow').setAttribute('aria-label','Vergroot straal');
    Object.assign($('language'), {href:'?lang=en', lang:'en', textContent:'EN'});
  }
  board.setAttribute('aria-label', t('Position the circle on the original', 'Plaats de cirkel op het origineel'));
  finePoint.setAttribute('aria-label', t('Fine adjustment on the original', 'Precies plaatsen op het origineel'));
  function message(text='') {
    $('error').textContent = text;
    $('error').hidden = !text;
  }
  function show(which) {
    $('workspace').dataset.view = which;
    $('showSource').setAttribute('aria-pressed',String(which === 'source'));
    $('showResult').setAttribute('aria-pressed',String(which === 'result'));
    if (which === 'source') layout();
  }
  function magnify() {
    if (loupe.hidden || !original || !point || !finePoint.clientWidth) return;
    const w=finePoint.clientWidth, h=finePoint.clientHeight;
    const x=point.x*original.width, y=point.y*original.height;
    const r=Number(radius.value)/640*Math.min(original.width,original.height)*zoom;
    // Both views use identical integer source origins, including near a photo edge.
    crop={x:Math.round(x-w/(2*zoom)),y:Math.round(y-h/(2*zoom))};
    for (const [view,src] of [[$('zoomSource'),original],[$('zoomResult'),ready]]) {
      view.width=w; view.height=h;
      if (!src) continue;
      const ctx=view.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(src,crop.x,crop.y,w/zoom,h/zoom,0,0,w,h);
    }
    Object.assign($('focusRing').style,{left:(x-crop.x)*zoom+'px', top:(y-crop.y)*zoom+'px',
      width:2*r+'px',height:2*r+'px'});
  }
  function layout() {
    if (!original) return;
    const w = original.width, h = original.height;
    const r = Number(radius.value) / 640 * Math.min(w,h);
    $('radiusValue').textContent = r.toLocaleString(nl?'nl-NL':'en-GB',{maximumFractionDigits:2}) + ' px';
    radius.setAttribute('aria-valuetext',$('radiusValue').textContent);
    loupe.hidden = !point || mode !== 'withhold' || Number(radius.value)>=10;
    magnify();
    if (!surface.clientWidth) return;
    const scale = Math.min(surface.clientWidth / w, surface.clientHeight / h);
    const bw = w * scale, bh = h * scale;
    Object.assign(board.style, {width:bw+'px',height:bh+'px',
      left:(surface.clientWidth-bw)/2+'px',top:(surface.clientHeight-bh)/2+'px'});
    ring.hidden = !point || mode !== 'withhold';
    if (!ring.hidden) {
      Object.assign(ring.style, {width:2*r*scale+'px', height:2*r*scale+'px',
        left:point.x*100+'%',top:point.y*100+'%'});
    }
  }
  new ResizeObserver(layout).observe(surface);
  new ResizeObserver(magnify).observe(finePoint);
  const detailControls=['withhold','micro','texture','radius','large','tiny','shrink','grow'];
  function lock(value) {
    for (const id of ['open','reset',...detailControls]) $(id).disabled=value;
    $('workspace').setAttribute('aria-busy',String(value));
  }
  function invalidate() {
    clearTimeout(pending);
    ready = null;
    $('download').disabled = $('showResult').disabled = true;
    $('result').querySelector('canvas')?.remove();
    $('empty').hidden = false;
    $('status').textContent = '';
    $('method').textContent = '';
    $('changed').textContent = '—';
    controlCheck.textContent='';
    delete controlCheck.dataset.check;
  }
  // A single counterfactual on the decoded photo. Never modify the source,
  // reuse the renderer's mask, or treat a matching output as a visibility test.
  function verifySelection(src,settings,first) {
    const w=src.width,h=src.height;
    const cx=settings.x*w,cy=settings.y*h,r=settings.radius*Math.min(w,h);
    const work=document.createElement('canvas');
    let count=0, matched=false;
    try {
      const pixels=src.getContext('2d').getImageData(0,0,w,h);
      const rgb=pixels.data;
      const left=Math.max(0,Math.floor(cx-r)),right=Math.min(w,Math.ceil(cx+r));
      const top=Math.max(0,Math.floor(cy-r)),bottom=Math.min(h,Math.ceil(cy+r));
      for (let y=top;y<bottom;y++) for (let x=left;x<right;x++) {
        if (Math.hypot(x+.5-cx,y+.5-cy)>r) continue;
        const k=4*(x+y*w);
        for(let c=k;c<k+3;c++) rgb[c]=255-rgb[c];
        count++;
      }
      if (!count || count!==first.excluded) return false;
      work.width=w; work.height=h;
      work.getContext('2d',{willReadFrequently:true}).putImageData(pixels,0,0);
      const second=IGPrevent.withhold(work,settings);
      if (second.excluded!==count || second.canvas===first.canvas) return false;
      if ([first.canvas,second.canvas].some(c=>c.width!==w || c.height!==h)) return false;
      const read=c=>c.getContext('2d').getImageData(0,0,w,h).data;
      const a=read(first.canvas), b=read(second.canvas);
      for (let k=0;k<a.length;k++) if (a[k]!==b[k]) return false;
      matched=true;
      return true;
    } catch {
      return false;
    } finally {
      work.width=work.height=0;
      const n=count.toLocaleString(nl?'nl-NL':'en-GB');
      controlCheck.dataset.check=matched?'passed':'failed';
      controlCheck.textContent=t('Control copy · ','Controlekopie · ')+n+
        (count===1?t(' pixel inverted. ',' pixel omgekeerd. '):t(' pixels inverted. ',' pixels omgekeerd. '))+
        (matched?t('Identical output. The detail may still be recognisable.',
          'Identieke uitvoer. Het detail kan herkenbaar blijven.'):
          t('Check failed. Download blocked.', 'Controle mislukt. Download geblokkeerd.'));
    }
  }
  function update(delay=0) {
    invalidate();
    message();
    for (const [id,profile] of [['large',initial],['tiny',tiny]]) {
      const match = Number(radius.value)/640===profile.radius && texture.checked===profile.texture
        && (!demo || (point?.x===profile.x && point?.y===profile.y));
      $(id).setAttribute('aria-pressed',String(match));
    }
    layout();
    if (!original) return;
    if (mode === 'withhold' && !point) {
      $('empty').textContent = t('Choose a point on the original.', 'Kies een punt op het origineel.');
      $('method').textContent = t('A new photo needs its own selection.', 'Kies op deze foto een eigen middelpunt.');
      show('source');
      return;
    }
    $('empty').textContent = t('Preparing preview…', 'Voorbeeld maken…');
    pending = setTimeout(() => {
      try {
        let processed;
        if (mode === 'withhold') {
          const settings=Object.freeze({...point,radius:Number(radius.value)/640,texture:texture.checked});
          processed = IGPrevent.withhold(original,settings);
          if (!verifySelection(original,settings,processed)) {
            $('empty').textContent=t('Check failed. Download blocked.', 'Controle mislukt. Download geblokkeerd.');
            show('source');
            return;
          }
          $('status').textContent = percent(processed.excluded / (original.width * original.height)) +
            t(' replaced',' vervangen');
          $('method').textContent = processed.shift ?
            t('Repeats material from outside the circle.', 'Herhaalt materiaal van buiten de cirkel.') :
            t('Uses colours from the surrounding edge.', 'Gebruikt kleuren van de omliggende rand.');
        } else {
          processed = IGPrevent.micro(original);
          $('changed').textContent = percent(processed.changed / (original.width * original.height));
          $('status').textContent = t('Fine texture', 'Fijne textuur');
        }
        ready = processed.canvas;
        ready.setAttribute('aria-label', t('Processed image', 'Bewerkte foto'));
        $('empty').hidden = true;
        $('result').append(ready);
        magnify();
        $('download').disabled = saving;
        $('showResult').disabled = false;
      } catch {
        invalidate();
        magnify();
        $('empty').textContent = t('No preview available.', 'Geen voorbeeld beschikbaar.');
        message(t('Choose a larger circle or move it further inside the photo.',
          'Kies een grotere cirkel of verplaats hem verder naar binnen.'));
        show('source');
      }
    }, delay);
  }
  function select(next) {
    mode = next;
    const fine = mode === 'micro';
    $('withhold').setAttribute('aria-pressed', String(!fine));
    $('micro').setAttribute('aria-pressed', String(fine));
    $('detailOptions').hidden = $('hint').hidden = fine;
    $('fineOptions').hidden = !fine;
    board.tabIndex = fine ? -1 : 0;
    board.setAttribute('aria-disabled',String(fine));
    show('source');
    update();
  }
  const problem = t('Choose a PNG, JPEG or WebP up to 32 MiB.',
    'Kies een PNG, JPEG of WebP tot 32 MiB.');
  async function load(file) {
    lock(true);
    invalidate();
    drag = null;
    point = null;
    original = null;
    ring.hidden = loupe.hidden = true;
    $('zoomSource').width = $('zoomResult').width = 0;
    $('base').replaceChildren();
    $('filename').textContent = '';
    $('dimensions').textContent = '';
    $('empty').textContent = t('Loading…','Laden…');
    show('source');
    message();
    let url;
    try {
      if (file && (file.size>32*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(file.type))) throw Error();
      const img = new Image();
      img.src = file ? (url=URL.createObjectURL(file)) : IG_DEMO;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w>4096 || h>4096 || w*h>4194304) {
        message(t('Too large. Choose up to 4,194,304 pixels with neither side over 4096 px.',
          'Te groot. Kies maximaal 4.194.304 pixels en 4096 px per zijde.'));
        return;
      }
      const c = document.createElement('canvas');
      c.width=w; c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      // Decode at native dimensions. Never mix neighbouring pixels before exclusion.
      ctx.drawImage(img, 0, 0);
      const a = ctx.getImageData(0,0,w,h).data;
      for(let i=3;i<a.length;i+=4) if(a[i]!==255) {
        message(t('Transparent pixels detected. Choose an opaque photo.',
          'Transparante pixels gevonden. Kies een foto zonder transparantie.'));
        return;
      }
      original = c;
      demo = !file;
      $('base').append(c);
      $('filename').textContent = file ? file.name : 'radio.png';
      $('dimensions').textContent = w+' × '+h+' px';
      radius.value = String(initial.radius*640);
      texture.checked = initial.texture;
      point = file ? null : {x:initial.x,y:initial.y};
      select(file ? mode : 'withhold');
    } catch { message(problem); }
    finally {
      if(url)URL.revokeObjectURL(url);
      lock(false);
      if(!original) {
        for(const id of detailControls) $(id).disabled=true;
        $('empty').textContent = t('Choose another image.','Kies een andere foto.');
      }
    }
  }
  const clamp = v => Math.min(1,Math.max(0,v));
  function place(e,delay) {
    const rect=board.getBoundingClientRect();
    if (!original || mode!=='withhold' || !rect.width || !rect.height) return;
    point = {x:clamp((e.clientX-rect.left)/rect.width), y:clamp((e.clientY-rect.top)/rect.height)};
    update(delay);
  }
  board.addEventListener('pointerdown', e => {
    if (mode!=='withhold' || e.button !== 0 || !e.isPrimary || !original || e.pointerType==='touch') return;
    drag=e.pointerId;
    board.setPointerCapture(drag);
    place(e,120);
  });
  board.addEventListener('pointermove', e=>{if(e.pointerId===drag)place(e,140);});
  board.addEventListener('pointerup', e=>{
    if(e.pointerId===drag || (e.pointerType==='touch' && e.isPrimary))place(e,0);
    drag=null;
  });
  board.addEventListener('pointercancel', ()=>{drag=null;});
  function nudge(e){
    if(!original || mode!=='withhold')return;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key) &&
      !(e.currentTarget===board && ['Enter',' '].includes(e.key)))return;
    e.preventDefault();
    point ||= {x:.5,y:.5};
    const step=e.shiftKey?10:1;
    point.x=clamp(point.x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/original.width);
    point.y=clamp(point.y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/original.height);
    update(90);
  }
  for (const target of [board,finePoint,$('large'),$('tiny')]) target.addEventListener('keydown',nudge);
  finePoint.onclick=e=>{
    if (!crop || !original || loupe.hidden || !e.detail) return;
    const rect=finePoint.getBoundingClientRect();
    point={x:clamp((crop.x+(e.clientX-rect.left)/zoom)/original.width),
           y:clamp((crop.y+(e.clientY-rect.top)/zoom)/original.height)};
    update();
  };
  function preset(profile){
    // Personal photos always keep the user's centre, even when no point is set.
    if(demo) point={x:profile.x,y:profile.y};
    radius.value=String(profile.radius*640);
    texture.checked=profile.texture;
    show('source');
    update();
  }
  $('large').onclick=()=>preset(initial);
  $('tiny').onclick=()=>preset(tiny);
  $('shrink').onclick=()=>{radius.stepDown();update(50);};
  $('grow').onclick=()=>{radius.stepUp();update(50);};
  radius.oninput=()=>update(110);
  texture.onchange=()=>update();
  $('open').onclick=()=>$('file').click();
  $('file').onchange=e=>{
    const f=e.target.files[0];
    e.target.value='';
    if(f)load(f);
  };
  $('reset').onclick=()=>load(null);
  $('showSource').onclick=()=>show('source');
  $('showResult').onclick=()=>{if(ready)show('result');};
  $('micro').onclick=()=>select('micro');
  $('withhold').onclick=()=>select('withhold');
  $('download').onclick=()=>{
    if(!ready || saving)return;
    saving=true;
    $('download').disabled=true;
    const selected=ready, file=mode==='withhold'?'imageguard-preview.png':'imageguard-fine.png';
    const finish=blob=>{
      saving=false;
      $('download').disabled=!ready;
      if(selected!==ready)return;
      if(!blob){message(t('PNG export failed.', 'PNG-export mislukt.'));return;}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download=file;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    try { selected.toBlob(finish,'image/png'); } catch { finish(null); }
  };
  load(null);
})();
