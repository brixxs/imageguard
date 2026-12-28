(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const labels = all('[data-nl]').map(node => [node,node.textContent,node.dataset.nl]);
  const layers = all('canvas'), panes = all('.window');
  const query = new URLSearchParams(location.search);
  const set = ['pinpoint','field','contour','shared','auto','spread'].includes(query.get('set')) ? query.get('set') : 'guard';
  const isShared=set==='shared', isAuto=set==='auto'||set==='spread', matchOnly=isShared||isAuto;
  const ownCaptures=isAuto||['field','contour'].includes(set);
  const specimens = isShared ? {
    'fine-A':['Fine 1','Fijn 1'], 'fine-B':['Fine 2','Fijn 2'],
    'large-A':['Large 1','Groot 1'], 'large-B':['Large 2','Groot 2']
  } : {
    radio:['Radio','Radio'], case:['Suitcase','Koffer'],
    espresso:['Espresso machine','Espressomachine'], trainer:['Trainer','Sneaker']
  };
  const certainty = {guess:['Guess','Gegokt'],unsure:['Unsure','Twijfel'],sure:['Sure','Zeker']};
  const sourceWidth = 640, answers = [], samples = {};
  const folder = isShared?'research/shared/':'research/'+(isAuto?'auto':ownCaptures?set:'prevention')+'/captures/';
  const treatment = ({contour:'medium',field:'quiet',auto:'shape'})[set] || set;
  for(const link of all('[data-set]')) {
    const key=link.dataset.set;
    link.hidden=key!==set && (matchOnly || !['guard','pinpoint'].includes(key));
  }
  const matching = matchOnly || query.get('task') === 'match';
  const references = [];
  let showingX=false, xViews=0, xModes=new Set();
  if(matching) {
    $('abx').hidden=false;
    for (const pane of panes) {
      // Separate X canvases in the same windows preserve the A and B geometry.
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=sourceWidth;
      canvas.hidden=true;
      canvas.draggable=false;
      canvas.setAttribute('aria-label','X');
      pane.append(canvas);
      references.push(canvas);
    }
  }
  let locale = query.get('lang') === 'nl' ? 'nl' : 'en';
  const t = (en,nl) => locale === 'nl' ? nl : en;
  const pct = number => new Intl.NumberFormat(t('en-US','nl-NL'),{style:'percent',maximumFractionDigits:2}).format(number);
  let trials, response, confidence, viewing = 'fit', seen = new Set();
  let dx = 0, dy = 0, range = 0, drag = null, dpr = 1;
  let active = false;
  const setPressed = (button, selected) => button.setAttribute('aria-pressed',String(selected));

  // Rejection sampling avoids modulo bias, including in the three-way shuffle.
  function randomBelow(limit) {
    const data = new Uint32Array(1);
    const stop = 2 ** 32 - (2 ** 32 % limit);
    do { crypto.getRandomValues(data); } while (data[0] >= stop);
    return data[0] % limit;
  }
  function randomize() {
    const ids = Object.keys(specimens);
    for(let i=ids.length-1;i>0;--i) {
      const j = randomBelow(i+1);
      [ids[i],ids[j]] = [ids[j],ids[i]];
    }
    // Side assignment is independent for each trial. No forced balance.
    const side=()=>randomBelow(2) ? 'A':'B';
    return ids.map(id => ({id, edited:side(), ...(matching?{match:side()}:{})}));
  }
  async function loadImage(id, variant) {
    const img = new Image();
    img.src = '../' + folder + id + '-' + variant + '.png';
    await img.decode();
    if(img.naturalWidth!==sourceWidth || img.naturalHeight!==sourceWidth) throw Error('Wrong stimulus dimensions');
    return img;
  }

  function displayLanguage() {
    document.documentElement.lang = locale;
    for(const [el,en,nl] of labels) el.textContent = t(en,nl);
    for(const b of all('[data-lang]')) setPressed(b,b.dataset.lang===locale);
    $('home').href = $('studio').href = '../index.html'+t('','?lang=nl');
    const alternate=new URL('index.html',location.href);
    if(ownCaptures) {
      alternate.searchParams.set('set',set);
      $('missing').textContent=$('missing').textContent.replace('research/prevention/captures',folder.slice(0,-1));
    } else if(!matching || set==='pinpoint') alternate.searchParams.set('set','pinpoint');
    if(!matching) alternate.searchParams.set('task','match');
    if(locale==='nl') alternate.searchParams.set('lang','nl');
    $('taskLink').href=alternate.href;
    $('taskLink').textContent=matching?t('Other test · Find the edit ↗','Andere test · Zoek de bewerking ↗'):
      t('Try ABX · Match X ↗','Probeer ABX · Zoek X ↗');
    if(matching) {
      $('question').textContent=t('Which image matches X?', 'Welke foto is gelijk aan X?');
      $('prompt').textContent=t('View X, then return to A and B. Pick the exact copy of X. You can switch as often as you like.',
        'Bekijk X en ga terug naar A en B. Kies de exacte kopie van X. Je mag zo vaak wisselen als je wilt.');
      $('answerLabel').textContent=t('Matches X','Gelijk aan X');
    }
    if(matchOnly) $('otherSet').href='index.html?task=match'+t('','&lang=nl');
    if(isAuto) {
      const method=set==='spread'?
        t('ImageGuard spread 256 areas across each photo to reduce clustering. ',
          'ImageGuard verdeelde 256 gebieden over elke foto om ophoping te beperken. '):
        t('ImageGuard automatically selected 256 areas in each photo by contour shape. ',
          'ImageGuard koos automatisch 256 gebieden per foto op basis van de contouren. ');
      $('help').textContent=method+t('Changes in the source were limited to 5 levels per RGB channel. If unsure, choose a side and select “Guess”.',
        'Per kleurkanaal veranderde de bronfoto met hooguit 5 niveaus. Kies bij twijfel een kant en selecteer ‘Gegokt’.');
      $('limits').textContent=t('The limit of 5 levels per RGB channel applies before the browser resizes the photo. A single session with four photos cannot establish that people see no difference.',
        'De grens van 5 niveaus per kleurkanaal geldt vóór het schalen in de browser. Eén test met vier foto’s bewijst niet dat mensen geen verschil zien.');
    }
    if(isShared) {
      $('missing').textContent=t('Check the six PNG files in research/shared and try again.',
        'Controleer de zes PNG-bestanden in research/shared en probeer het opnieuw.');
      $('itemLabel').textContent=t('Pair','Paar');
      $('help').textContent=t('Four pairs show one instrument. Each mark size uses the same preview twice. If unsure, choose a side and select “Guess”.',
        'Je ziet vier paren van één instrument. Per formaat zie je twee keer dezelfde voorvertoning. Kies bij twijfel een kant en selecteer ‘Gegokt’.');
      $('limits').textContent=t('One instrument appears in all four pairs. Each mark size repeats its shared preview. The four comparisons are dependent. One session cannot establish invisibility.',
        'Alle vier de paren tonen één instrument. Per formaat komt dezelfde voorvertoning twee keer terug. De vergelijkingen zijn onderling afhankelijk. Deze test bewijst geen onzichtbaarheid.');
    }
    for (const link of all('[data-set]')) {
      if(link.hidden)continue;
      if(link.dataset.set===set) {
        link.removeAttribute('href');
        link.setAttribute('aria-current','page');
        $('activeSet').textContent = $('resultSet').textContent = link.textContent;
        if(matching) $('resultSet').textContent+=' · ABX';
      } else {
        const url = new URL('index.html',location.href);
        if(link.dataset.set==='pinpoint') url.searchParams.set('set','pinpoint');
        if(matching) url.searchParams.set('task','match');
        if(locale==='nl') url.searchParams.set('lang','nl');
        link.href = $('otherSet').href = url.href;
      }
    }
    if(active) {
      updateTrial();
      layout();
    }
    if(!$('result').hidden) renderResult();
  }
  for(const b of all('[data-lang]')) b.onclick = () => {
    locale=b.dataset.lang;
    const url=new URL(location.href);
    if(locale==='nl') url.searchParams.set('lang','nl');
    else url.searchParams.delete('lang');
    try {history.replaceState(null,'',url.href);} catch {}
    displayLanguage();
  };

  const locked=()=>matching && (showingX || xViews===0);
  function updateTrial() {
    const n = answers.length;
    // Choose a series before the first answer. A different series starts
    // a separate session, never a mixture of two tests in the same score.
    $('sets').hidden = n>0;
    $('taskLink').hidden = matchOnly || n>0;
    $('activeSet').hidden = n===0;
    $('step').textContent = t('Pair ','Paar ') + (n+1) + t(' of ',' van ') + trials.length;
    all('#segments i').forEach((el,i) => {el.className = i<n?'done':i===n?'current':'';});
    if(matching) {
      $('pair').classList.toggle('reference',showingX);
      $('pair').classList.toggle('readonly',locked());
      for (const canvas of layers) canvas.hidden=showingX;
      for (const canvas of references) canvas.hidden=!showingX;
      setPressed($('toggleX'),showingX);
      $('toggleX').textContent=showingX?t('Back to A/B','Terug naar A/B'):t('Show X','Toon X');
      $('xHint').textContent=showingX?t('Both panels show the same reference X.','Beide vakken tonen dezelfde referentie X.'):
        xViews?t('Select A or B. You can check X again.', 'Kies A of B. Je kunt X opnieuw bekijken.'):
        t('View X before choosing A or B.', 'Bekijk eerst X om A of B te kunnen kiezen.');
    }
    for(const b of all('[data-choice]')) {
      setPressed(b,!showingX && b.dataset.choice===response);
      b.disabled=locked();
      if(matching) b.querySelector('span').textContent=showingX?t('Reference X','Referentie X'):
        t('Choose ','Kies ')+b.dataset.choice;
    }
    for(const b of all('[data-level]')) {
      setPressed(b,b.dataset.level===confidence);
      b.disabled=locked();
    }
    $('next').disabled = locked() || !(response && confidence);
    $('next').textContent = n===trials.length-1 ? t('See results →','Bekijk uitslag →') : t('Next pair →','Volgend paar →');
  }
  $('toggleX').onclick=()=>{
    if(!active || !matching) return;
    drag=null;
    showingX=!showingX;
    if(showingX) { xViews++; xModes.add(viewing); }
    updateTrial();
  };
  function position(x,y) {
    const bounded = v => Math.round(Math.max(-range,Math.min(range,v))*dpr)/dpr;
    dx=bounded(x);dy=bounded(y);
    $('pair').style.setProperty('--shift-x',dx+'px');
    $('pair').style.setProperty('--shift-y',dy+'px');
  }
  function layout() {
    if(!active) return;
    dpr = window.devicePixelRatio || 1;
    const nativeWidth = sourceWidth / dpr, native = viewing==='native';
    const available = panes[0].getBoundingClientRect().width;
    range = native ? Math.max(0,(nativeWidth-available)/2) : 0;
    $('pair').style.setProperty('--native',nativeWidth+'px');
    $('pair').classList.toggle('native',native);
    $('pair').classList.toggle('pan',range>0);
    for(const pane of panes) {
      pane.tabIndex = range>0 ? 0 : -1;
      pane.setAttribute('aria-label',t('Pan both images with arrow keys','Verschuif beide foto’s met de pijltjestoetsen'));
    }
    position(dx,dy);
    setPressed($('native'),native);
    setPressed($('fit'),!native);
    $('sizeHint').hidden=!native;
    $('sizeHint').textContent = range>0 ? t('1 image pixel per device pixel. Drag either image to pan both.', '1 beeldpixel per schermpixel. Sleep één foto om beide te verschuiven.') :
        t('One image pixel per device pixel at the current display scale.','Eén beeldpixel per schermpixel bij deze weergaveschaal.');
  }
  const chooseMode = value => {
    if(!active) return;
    viewing = value;seen.add(value);
    if(showingX) xModes.add(value);
    drag=null;
    layout();
  };
  $('fit').onclick = () => chooseMode('fit');
  $('native').onclick = () => chooseMode('native');
  window.addEventListener('resize',layout);
  new ResizeObserver(layout).observe($('pair'));

  function choose(side) {
    if(!active || locked()) return;
    response=side;
    updateTrial();
  }
  for(const button of all('[data-choice]')) button.onclick = () => choose(button.dataset.choice);
  for(const button of all('[data-level]')) button.onclick = () => {
    if(!active || locked()) return;
    confidence=button.dataset.level;
    updateTrial();
  };
  panes.forEach((pane,i)=>{
    pane.onpointerdown = e => {
      if(!active || e.button!==0 || !e.isPrimary || drag) return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx,dy,moved:false};
      pane.setPointerCapture(e.pointerId);
    };
    pane.onpointermove = e => {
      if(!drag || drag.id!==e.pointerId) return;
      const x=e.clientX-drag.x, y=e.clientY-drag.y;
      if(Math.hypot(x,y)>4) drag.moved=true;
      if(range>0 && drag.moved) position(drag.dx+x,drag.dy+y);
    };
    pane.onpointerup = e => {
      if(!drag || drag.id!==e.pointerId) return;
      if(!drag.moved) choose(i===0?'A':'B');
      drag=null;
    };
    pane.onlostpointercapture = pane.onpointercancel = () => {drag=null;};
    pane.onkeydown = e => {
      if(!range) return;
      const shift={ArrowLeft:[32,0],ArrowRight:[-32,0],ArrowUp:[0,32],ArrowDown:[0,-32]}[e.key];
      if(shift) {e.preventDefault();position(dx+shift[0],dy+shift[1]);}
    };
  });

  function showPair() {
    const trial=trials[answers.length];
    // Both PNGs are decoded before either is drawn. The series is public,
    // but no label, drag operation or canvas attribute gives away the side.
    for(const [i,canvas] of layers.entries()) {
      const variant = trial.edited === ['A','B'][i] ? set : 'clean';
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,sourceWidth,sourceWidth);
      ctx.drawImage(samples[trial.id][variant],0,0);
    }
    if(matching) {
      // Both X views come directly from the decoded sample. No selected
      // panel, source URL or A/B label is exposed by the reference control.
      const x=samples[trial.id][trial.edited===trial.match?set:'clean'];
      for(const canvas of references) {
        const ctx=canvas.getContext('2d');
        ctx.clearRect(0,0,sourceWidth,sourceWidth);
        ctx.drawImage(x,0,0);
      }
      showingX=false; xViews=0; xModes=new Set();
    }
    response=confidence=null;
    dx=dy=0;drag=null;seen=new Set([viewing]);
    updateTrial();
    layout();
    if(answers.length) {
      $('step').focus({preventScroll:true});
      $('trial').scrollIntoView({block:'start'});
    }
  }
  function next() {
    if(!active || locked() || !response || !confidence) return;
    const {id,edited,match}=trials[answers.length];
    answers.push({
      trial:answers.length+1,object:id,chosen:response,edited,correct:response===(matching?match:edited),
      ...(matching?{match,correctAnswer:match,referenceViews:xViews,referenceViewModesUsed:[...xModes]}:{}),
      confidence,finalView:viewing,viewModesUsed:[...seen]
    });
    if(answers.length < trials.length) return showPair();
    active=false;
    $('trial').hidden=true;
    $('result').hidden=false;
    renderResult();
    $('summary').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  $('next').onclick = next;
  document.addEventListener('keydown',e=>{
    if(!active || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const key=e.key.toLowerCase();
    if(key==='x' && matching) $('toggleX').click();
    else if(key==='a' || key==='b') choose(key.toUpperCase());
    else if(['1','2','3'].includes(key)) all('[data-level]')[Number(key)-1].click();
  });

  function report() {
    const correct=answers.filter(row=>row.correct).length;
    // Exact one-sided null probability for four independent fair side draws.
    // Confidence and repeated views carry no extra weight.
    const probabilities=[16,15,11,5,1];
    return {
      format:matching?'brixxs-imageguard-visibility-v2':'brixxs-imageguard-visibility-v1',
      ...(matching?{task:'match'}:{}),
      set,
      ...(isAuto?{selection:'automatic',mode:treatment,sitesPerObject:256,sourceRGBChannelCap:5}:{}),
      protocol:isShared?
        'ABX. One instrument. Four shuffled pairs with independently randomized preview and X sides. Each mark size reuses one shared preview for two variants. No feedback between trials.':
        matching?
        'ABX. Four shuffled unique objects. Edited side and X match side drawn independently and fairly per object. Both X panels show the identical sample at the same scale. View X at least once, then choose the pixel-identical side A or B. Repeat views allowed. No feedback between trials.':
        'Four unique objects, one forced A/B response per object, independently randomized sides and shuffled order. No feedback between trials.',
      assets:folder+(isShared?'{fine,large}-{A,B,shared}-640.png':'{object}-{clean,'+treatment+'}.png'),
      sourcePixels:[sourceWidth,sourceWidth],
      views:{fit:'Fit to panel',native:'One source pixel per device pixel using browser devicePixelRatio. Panning is synchronized.'},
      score:{
        viewers:1,objects:isShared?1:answers.length,...(isShared?{pairs:answers.length}:{}),correct,
        guesses:answers.filter(row=>row.confidence==='guess').length,
        expectedCorrectUnderGuessing:2,
        chanceOfAtLeastThisManyCorrectUnderGuessing:probabilities[correct]/16,
        interpretation:isShared?
          'One point per correct pair. The four comparisons share one instrument and repeated previews. They are dependent. The chance calculation assumes independent fair guesses. This session cannot establish invisibility.':
          'One point per correct object. Confidence is self-reported, not a weight. The exact chance tail assumes independent fair guesses. Repeated views do not add observations. This session cannot demonstrate invisibility or generalize to other viewers or images.'
      },
      answers
    };
  }
  function renderResult() {
    const s=report().score;
    $('summary').textContent=t(s.correct+' of 4 correct',s.correct+' van de 4 goed');
    $('interpretation').textContent=isShared?t(
      'You marked '+s.guesses+' guesses. Each pair counts once. The numbers 1 and 2 identify the source versions of the same instrument.',
      'Je gaf '+s.guesses+' keer aan dat je gokte. Elk paar telt één keer. De cijfers 1 en 2 geven de bronversies van hetzelfde instrument aan.'):t(
      'You marked '+s.guesses+' of your four choices as guesses. Each object counts once, regardless of confidence or viewing mode.',
      'Je gaf bij '+s.guesses+' van de vier keuzes aan dat je gokte. Elk object telt één keer, ongeacht je zekerheid of weergavestand.');
    const chance=pct(s.chanceOfAtLeastThisManyCorrectUnderGuessing);
    $('chance').textContent=t(
      'Guessing gives two correct answers on average. The chance of matching or beating your score by guessing is '+chance+'.',
      'Wie gokt, heeft gemiddeld twee antwoorden goed. De kans om met gokken jouw score of hoger te halen is '+chance+'.');
    $('rows').replaceChildren();
    for(const entry of answers) {
      const row=document.createElement('tr');
      const answer=matching?entry.match:entry.edited;
      for(const value of [t(...specimens[entry.object]),entry.chosen+(entry.correct?' ✓':' ×'),answer,t(...certainty[entry.confidence])]) {
        const cell=document.createElement('td');
        cell.textContent=value;
        row.append(cell);
      }
      row.children[1].dataset.hit=String(entry.correct);
      $('rows').append(row);
    }
  }
  $('save').onclick = () => {
    if(active || !trials || answers.length!==4) return;
    const blob=new Blob([JSON.stringify(report(),null,2)+'\n'],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=matching?'imageguard-abx.json':'imageguard-visibility.json';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $('retry').onclick = () => location.reload();
  displayLanguage();
  (async()=>{
    // Deliberately request every asset in a fixed order unrelated to assignment.
    if(isShared) await Promise.all(['fine','large'].map(async size=>{
      const [a,b,shared]=await Promise.all(['A','B','shared'].map(v=>loadImage(size+'-'+v,'640')));
      samples[size+'-A']={clean:a,shared};
      samples[size+'-B']={clean:b,shared};
    }));
    else await Promise.all(Object.keys(specimens).map(async id=>{
      const [clean,edited]=await Promise.all([loadImage(id,'clean'),loadImage(id,treatment)]);
      samples[id]={clean,[set]:edited};
    }));
    trials=randomize();
    $('loading').hidden=true;
    $('trial').hidden=false;
    active=true;
    showPair();
  })().catch(()=>{
    active=false;
    $('loading').hidden=$('trial').hidden=true;
    $('failure').hidden=false;
  });
})();
