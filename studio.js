(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const viewport = $('viewport'), frame = $('frame'), stage = $('stage');
  const source = $('original'), output = $('processed'), strength = $('strength');
  const mode = () => document.querySelector('[name="mode"]:checked').value;
  let language = new URLSearchParams(location.search).get('lang') === 'nl' ? 'nl' : 'en';
  const t = (en, nl) => language === 'nl' ? nl : en;
  const fmt = (n, digits = 1) => n.toLocaleString(t('en-US','nl-NL'), {minimumFractionDigits: digits, maximumFractionDigits: digits});
  const zooms = [...document.querySelectorAll('[data-zoom]')];
  let zoom = 0, picking = false, focus, example = true, delta, timer, originName;
  let revision = 0, photoVersion = 0, checkVersion = 0, pending = false;
  let revealDetail = false;
  const demoPoint = {x:.728, y:.47};
  let firstPoint, secondFocus, webVersion = 0, exporting = false;
  let metrics;

  // Keep the open photo, viewport, differences and last local check on language changes.
  const copy = [];
  for (const [attribute, property] of [['data-nl','textContent'], ['data-nl-label','ariaLabel'], ['data-nl-title','title']]) {
    for (const node of document.querySelectorAll('[' + attribute + ']')) {
      const en = node[property], nl = node.getAttribute(attribute);
      copy.push(() => {node[property] = t(en,nl);});
    }
  }
  const notices = new Map();
  function notice(id, en = '', nl = en) {
    const show = typeof en === 'function' ? en : () => t(en, nl);
    notices.set(id, show);
    $(id).textContent = show();
  }
  // Guard's existing errors use Dutch. Translate known errors and never display
  // implementation paths or exception stacks from a failed local operation.
  const errors = {
    'Het modelsignaal ontbreekt.': 'The model pattern is missing.',
    'Ongeldige afmetingen of sterkte.': 'Invalid image dimensions or strength.',
    'Het .rgb-bestand past niet bij deze foto.': 'The .rgb file does not match this image.',
    'Het .rgb-signaal ligt buiten de toegestane marge.': 'Some .rgb values are outside the allowed range.',
    'Kies een detail binnen de foto.': 'Choose a point inside the image.',
    'Onbekende modus.': 'Unknown mode.',
    'Sterkte moet tussen 0 en 1,5 liggen.': 'Strength must be between 0 and 1.5.',
    'Kies voor de webversie een foto van minstens 96 × 96 pixels.': 'Choose an image at least 96 × 96 pixels for the web preview.',
    'Kies eerst het tweede detail op de foto.': 'Choose a second detail first.',
    'Kies twee details die verder uit elkaar liggen of verklein de afscherming.': 'Choose points farther apart or reduce the strength.',
    'Open de editor vanuit de volledige projectmap, inclusief src/preview.js.': 'Open the editor from the complete project folder, including src/preview.js.',
    'Basisbestanden ontbreken. Open index.html vanuit de volledige projectmap.': 'Missing files. Open index.html from the complete project folder.',
    'Kies een JPG-, PNG- of WebP-bestand.': 'Select a JPG, PNG or WebP file.',
    'Gebruik een bestand van maximaal 64 MB.': 'Select a file no larger than 64 MB.',
    'De foto is onleesbaar of te groot. Probeer een andere afbeelding.': 'The image is unreadable or too large. Try a different one.',
    'De afmetingen van dit labsignaal komen niet overeen met de foto.': 'The lab pattern dimensions do not match the image.'
  };
  function errorText(error) {
    const msg = error.message;
    if (Object.hasOwn(errors,msg)) return t(errors[msg],msg);
    return t('Could not process this file. Check the image and try again.', 'Verwerken mislukt. Controleer het bestand en probeer het opnieuw.');
  }
  function updateReadings() {
    $('value').textContent = fmt(+strength.value) + '×';
    $('psnr').textContent = !metrics ? '–' : Number.isFinite(metrics.psnr) ? fmt(metrics.psnr) + ' dB' : '∞ dB';
    $('delta').textContent = metrics ? metrics.maxDelta + ' / 255' : '–';
    $('coverage').textContent = metrics ? fmt(metrics.coverage * 100) + '%' : '–';
  }
  function updateLanguage() {
    document.documentElement.lang = language;
    copy.forEach(update => update());
    notices.forEach((show,id) => {$(id).textContent = show();});
    document.querySelectorAll('[data-page]').forEach(a => a.href = a.dataset.page + t('', '?lang=nl'));
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.lang === language)));
    if (example && originName) {
      originName = t('Sample.png', 'Voorbeeldfoto.png');
      $('filename').textContent = $('filename').title = originName;
    }
    if (picking) $('pickHint').textContent = pickLabel();
    $('hint').textContent = zoomHint();
    updateReadings();
    describe();
    splitView();
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    if (language === b.dataset.lang) return;
    language = b.dataset.lang;
    // Some browsers disallow history changes in file: documents. The switch
    // still works without history, cookies, local storage or a page reload.
    const url = new URL(location.href);
    if (language === 'nl') url.searchParams.set('lang', 'nl');
    else url.searchParams.delete('lang');
    try { history.replaceState(null, '', url.href); } catch {}
    if (exporting) invalidateExport();
    updateLanguage();
  });

  function invalidateExport() {
    ++webVersion;
    exporting = false;
    notice('webStatus');
  }
  function webControls() {
    const visible = mode() === 'veil';
    const second = secondFocus || (example ? demoPoint : null);
    $('download').disabled = pending || !!picking || !metrics || stage.getAttribute('aria-busy') === 'true';
    $('web').hidden = !visible;
    $('staticOption').hidden = !visible;
    $('downloadStatic').disabled = !!(pending || picking || !visible || !firstPoint || $('download').disabled);
    $('downloadWeb').disabled = !!(exporting || pending || picking || !visible || !second || !firstPoint || $('download').disabled);
    $('downloadWeb').querySelector('span').textContent = exporting ? t('Preparing preview…', 'Webversie maken…') :
      t('Download interactive HTML','Download interactieve HTML');
    $('chooseSecond').textContent = picking === 2 ? t('Cancel','Annuleren') : second ? t('Move point 2','Verplaats punt 2') : t('Choose point 2','Kies punt 2');
    $('chooseSecond').disabled = pending || !firstPoint;
    $('resetPoints').hidden = !focus && !secondFocus;
    $('points').textContent = (focus ? t('You chose point 1.', 'Je koos punt 1.') : t('Point 1 was selected automatically.', 'Punt 1 is automatisch gekozen.')) +
      (secondFocus ? t(' You chose point 2.', ' Je koos punt 2.') : example ? t(' Point 2 is on the yellow knob.', ' Punt 2 staat op de gele knop.') : t(' Choose point 2 on the image.', ' Kies punt 2 op de foto.'));
    const pins = [firstPoint, second];
    pins.forEach((point,i) => {
      const pin = $('pin' + (i+1));
      pin.hidden = !(visible && $('web').open && point && !pending && picking !== i+1);
      if (!pin.hidden) {
        pin.style.left = (point.x * 100) + '%';
        pin.style.top = (point.y * 100) + '%';
      }
    });
  }

  function message(msg = '') {
    notice('error',msg);
    $('error').hidden = !msg;
  }
  function loading(active, label) {
    $('busy').hidden = !active;
    stage.setAttribute('aria-busy', String(active));
    webControls();
    if (active) notice('busy',label);
  }
  function layout(recenter = false) {
    const scale = zoom || Math.min(viewport.clientWidth / source.width, viewport.clientHeight / source.height);
    frame.style.width = Math.max(1, Math.round(source.width * scale)) + 'px';
    frame.style.height = Math.max(1, Math.round(source.height * scale)) + 'px';
    if (recenter) {
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
      viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
    }
    splitView();
  }
  function splitView() {
    const ratio = picking ? 1 : Number($('split').value) / 100;
    const rect = frame.getBoundingClientRect();
    const x = stage.getBoundingClientRect().left + ratio * stage.clientWidth;
    const cut = Math.min(1, Math.max(0, (x - rect.left) / Math.max(1, rect.width)));
    stage.style.setProperty('--split', ratio * 100 + '%');
    // Clip both layers so transparent source pixels cannot leak through the result.
    source.style.clipPath = 'inset(0 ' + (1-cut)*100 + '% 0 0)';
    output.style.clipPath = 'inset(0 0 0 ' + cut*100 + '%)';
    const tags = document.querySelector('.tags');
    tags.firstElementChild.style.visibility = ratio * stage.clientWidth < 105 ? 'hidden' : 'visible';
    tags.lastElementChild.style.visibility = (1-ratio) * stage.clientWidth < 105 ? 'hidden' : 'visible';
    $('split').setAttribute('aria-valuetext', Math.round(ratio * 100) + t('% original','% origineel'));
  }
  const zoomHint = () => zoom ? t('Scroll to pan. Drag the handle to compare.', 'Schuif over het beeld en sleep de greep') :
    t('Drag the divider to compare', 'Sleep de lijn om te vergelijken');
  const pickLabel = () => t('Choose point ' + picking + ' on the image','Kies punt ' + picking + ' op de foto');
  function setZoom(z) {
    zoom = z;
    zooms.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.zoom) === zoom)));
    stage.classList.toggle('magnified', !!zoom);
    $('hint').textContent = zoomHint();
    layout(true);
  }
  zooms.forEach(button => button.onclick = () => setZoom(Number(button.dataset.zoom)));
  $('split').oninput = splitView;
  viewport.addEventListener('scroll', splitView, {passive:true});
  new ResizeObserver(() => layout()).observe(stage);

  function describe() {
    const selected = mode();
    $('extra').hidden = selected === 'subtle' && example;
    $('traceLink').hidden = selected !== 'seal';
    $('automatic').hidden = selected !== 'veil' || !focus;
    $('maskStat').hidden = selected !== 'veil';
    if (selected === 'subtle') {
      $('inspect').textContent = delta ? t('Restore default pattern', 'Lokaal patroon herstellen') : t('Load lab pattern (.rgb)', 'Labsignaal laden (.rgb)');
      $('explain').textContent = example ?
        t('The texture tailored to this radio failed to prevent copying. ChatGPT reproduced all six features from the screenshots.',
          'De speciaal voor deze radio gemaakte textuur hield kopiëren niet tegen. ChatGPT nam alle zes kenmerken uit de screenshots over.') :
        (delta ? t('This image uses the loaded lab pattern.', 'Deze foto gebruikt het geladen labsignaal.') :
          t('This image uses a generic pattern at several scales.', 'Deze foto krijgt een standaardpatroon op verschillende schalen.')) +
          t(' The tailored texture failed our copying test.', ' De gerichte textuur faalde in onze kopieerproef.');
    } else if (selected === 'veil') {
      $('inspect').textContent = picking === 1 ? t('Cancel','Annuleren') : $('web').open ? t('Move point 1','Verplaats punt 1') :
        focus ? t('Change detail','Ander detail kiezen') : t('Choose a detail','Kies detail');
      $('explain').textContent = picking ? pickLabel() :
        t('The mask replaces a visible part of the image. An image model can still guess what belongs there.',
          'De afscherming vervangt een zichtbaar deel van de foto. Een beeldmodel kan de ontbrekende details zelf invullen.');
    } else {
      $('inspect').textContent = t('Check screenshot', 'Screenshot controleren');
      $('explain').textContent = t('Crop a screenshot to the image before checking. This shared mark cannot prove ownership or prevent copying.',
        'Snijd het screenshot voor controle bij tot alleen de foto. Dit gedeelde merkteken bewijst geen eigendom en voorkomt geen kopieën.');
    }
    webControls();
  }
  function pick(active) {
    invalidateExport();
    picking = active;
    stage.classList.toggle('picking', !!picking);
    $('pickHint').hidden = !picking;
    $('pickHint').textContent = picking ? pickLabel() : '';
    if (picking) stage.scrollIntoView({block:'nearest'});
    describe();
    splitView();
  }
  frame.onclick = event => {
    if (!picking) return;
    const rect = frame.getBoundingClientRect();
    const point = {x:(event.clientX - rect.left)/rect.width, y:(event.clientY - rect.top)/rect.height};
    if (picking === 2) {
      secondFocus = point;
      pick(false);
      notice('webStatus', 'Point 2 is set. The PNG only covers point 1.', 'Punt 2 is ingesteld. De PNG bedekt alleen punt 1.');
      return;
    }
    focus = point;
    pick(false);
    revealDetail = true;
    render();
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && picking) pick(false);
  });
  $('automatic').onclick = () => {focus = undefined; pick(false); revealDetail = true; render();};
  $('inspect').onclick = () => {
    if (mode() === 'seal') $('screenFile').click();
    else if (mode() === 'veil') pick(picking === 1 ? false : 1);
    else if (delta) {delta = undefined; notice('inspection'); render();}
    else $('signalFile').click();
  };
  $('web').ontoggle = () => {
    if (!$('web').open && picking === 2) pick(false);
    else describe();
  };
  $('chooseSecond').onclick = () => pick(picking === 2 ? false : 2);
  $('resetPoints').onclick = () => {
    focus = secondFocus = undefined;
    pick(false);
    revealDetail = true;
    render();
  };
  $('downloadWeb').onclick = async () => {
    if ($('downloadWeb').disabled) return;
    const ticket = ++webVersion;
    exporting = true;
    notice('webStatus');
    webControls();
    try {
      if (!window.IGPreview) throw Error('Open de editor vanuit de volledige projectmap, inclusief src/preview.js.');
      const blob = await window.IGPreview.export(source, {
        first:focus || null, second:secondFocus || (example ? demoPoint : null), example, strength:+strength.value, language
      });
      if (ticket !== webVersion) return;
      saveBlob(blob, 'imageguard-interactive.html');
      notice('webStatus', 'Preview ready. Open the downloaded file in your browser.', 'Webversie klaar. Open het gedownloade bestand in je browser.');
    } catch (e) {
      if (ticket === webVersion) notice('webStatus', () => errorText(e));
    } finally {
      if (ticket === webVersion) {
        exporting = false;
        webControls();
      }
    }
  };

  function render(delay = 0) {
    invalidateExport();
    $('value').textContent = fmt(+strength.value) + '×';
    strength.style.setProperty('--progress', (+strength.value - .5) * 100 + '%');
    describe();
    if (pending || !originName) return;
    const current = ++revision;
    clearTimeout(timer);
    message();
    loading(true, () => t('Processing…', 'Bezig met verwerken…'));
    timer = setTimeout(async () => {
      try {
        if (!window.ImageGuard) throw new Error('Basisbestanden ontbreken. Open index.html vanuit de volledige projectmap.');
        const result = await window.ImageGuard.protect(source, {
          mode:mode(), strength:+strength.value, example,
          ...(mode() === 'subtle' && delta ? {delta} : {}),
          ...(mode() === 'veil' && focus ? {focus} : {})
        });
        if (current !== revision) return;
        firstPoint = result.focus;
        output.width = result.canvas.width;
        output.height = result.canvas.height;
        output.getContext('2d').drawImage(result.canvas, 0, 0);
        // Keep the new mask on the processed side of the comparison at first.
        if (revealDetail && result.focus) {
          const box = frame.getBoundingClientRect();
          const left = box.left - stage.getBoundingClientRect().left;
          const margin = 0.19 * Math.min(box.width, box.height) + 22;
          const cutoff = (left + result.focus.x * box.width - margin) / stage.clientWidth;
          $('split').value = Math.max(0, Math.min(50, Math.floor(100 * cutoff)));
          splitView();
        }
        revealDetail = false;
        metrics = {psnr:result.psnr, maxDelta:result.maxDelta, coverage:result.coverage};
        updateReadings();
        loading(false);
        notice('status', 'Image ready. You can download the PNG.', 'Bewerking klaar. Je kunt de PNG downloaden.');
      } catch (e) {
        if (current !== revision) return;
        loading(false);
        $('download').disabled = true;
        metrics = undefined;
        updateReadings();
        notice('status');
        webControls();
        message(() => errorText(e));
      }
    }, delay);
  }
  document.querySelectorAll('[name="mode"]').forEach(radio => radio.onchange = () => {
    ++checkVersion;
    $('web').open = false;
    notice('inspection');
    revealDetail = mode() === 'veil';
    if (!revealDetail) $('split').value = '50';
    pick(false);
    render();
  });
  strength.oninput = () => render(85);

  async function decode(file) {
    if (file && !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Kies een JPG-, PNG- of WebP-bestand.');
    if (file && file.size > 64*1024*1024) throw new Error('Gebruik een bestand van maximaal 64 MB.');
    const img = new Image();
    try {
      img.src = file ? URL.createObjectURL(file) : window.IG_DEMO;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w*h > 100e6) throw new Error();
      const scale = Math.min(1, 2048 / Math.max(w,h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas;
    } catch {
      throw new Error('De foto is onleesbaar of te groot. Probeer een andere afbeelding.');
    } finally { if (file) URL.revokeObjectURL(img.src); }
  }
  async function open(file) {
    const version = ++photoVersion;
    invalidateExport();
    ++revision; ++checkVersion;
    pending = true;
    clearTimeout(timer);
    loading(true, () => t('Opening image…', 'Foto openen…'));
    message();
    try {
      const canvas = await decode(file);
      if (version !== photoVersion) return;
      example = !file;
      originName = file ? file.name : t('Sample.png', 'Voorbeeldfoto.png');
      source.width = output.width = canvas.width;
      source.height = output.height = canvas.height;
      source.getContext('2d', {willReadFrequently:true}).drawImage(canvas,0,0);
      output.getContext('2d').drawImage(canvas,0,0);
      delta = focus = secondFocus = firstPoint = undefined;
      $('web').open = false;
      $('filename').textContent = originName;
      $('filename').title = originName;
      $('dimensions').textContent = canvas.width + ' × ' + canvas.height + ' px';
      $('restore').hidden = example;
      notice('inspection');
      $('split').value = '50';
      revealDetail = mode() === 'veil';
      pick(false);
      setZoom(0);
      pending = false;
      render();
    } catch (e) {
      if (version !== photoVersion) return;
      pending = false;
      if (originName) render();
      else { loading(false); $('download').disabled = true; }
      message(() => errorText(e));
    }
  }
  $('open').onclick = () => $('file').click();
  $('restore').onclick = () => open();
  function useFile(id, fn) {
    $(id).onchange = e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (file) fn(file);
    };
  }
  useFile('file', open);
  useFile('screenFile', async file => {
    const v = ++checkVersion;
    notice('inspection','Checking watermark…','Signaal controleren…');
    try {
      const canvas = await decode(file);
      if (v !== checkVersion) return;
      const r = window.IGSeal.detect(canvas);
      const name = file.name;
      notice('inspection', () => name + ' · ' + (r.found ? t('Watermark found','Signaal gevonden') :
        t('No watermark detected','Geen signaal aangetoond')) + ' · score ' + fmt(r.score,2));
    } catch (e) { if (v === checkVersion) notice('inspection', () => errorText(e)); }
  });
  useFile('signalFile', async file => {
    const v = ++checkVersion;
    try {
      if (file.size !== source.width*source.height*3) throw new Error('De afmetingen van dit labsignaal komen niet overeen met de foto.');
      const buffer = await file.arrayBuffer();
      if (v !== checkVersion || example || pending) return;
      delta = new Int8Array(buffer);
      notice('inspection', file.name + ' loaded. Check that the pattern belongs to this image.', file.name + ' geladen. Controleer of dit bestand bij de foto hoort.');
      render();
    } catch (e) { if (v === checkVersion) notice('inspection', () => errorText(e)); }
  });
  let depth = 0;
  window.addEventListener('dragenter', e => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault(); depth++; $('drop').hidden = false;
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('dragleave', () => {depth = Math.max(0,depth-1); if (!depth) $('drop').hidden = true;});
  window.addEventListener('drop', e => {
    e.preventDefault(); depth = 0; $('drop').hidden = true;
    if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]);
  });
  function saveBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  $('downloadStatic').onclick = () => {
    if ($('downloadStatic').disabled || mode() !== 'veil' || !firstPoint) return;
    try {
      if (!window.IGPreview?.staticPage) throw Error('Open de editor vanuit de volledige projectmap, inclusief src/preview.js.');
      // The static writer never receives the original canvas or the source filename.
      saveBlob(window.IGPreview.staticPage(output, {language}), 'imageguard-masked.html');
    } catch (e) { message(() => errorText(e)); }
  };
  $('download').onclick = () => {
    const version = revision;
    const name = mode() === 'veil' ? 'imageguard-masked.png' : originName.replace(/\.[^.]*$/, '') + '-imageguard-' + mode() + '.png';
    output.toBlob(blob => {
      if (version !== revision) return;
      if (!blob) return message(() => t('Download failed. Try a smaller image.', 'Download mislukt. Probeer een kleinere afbeelding.'));
      saveBlob(blob, name);
    }, 'image/png');
  };
  updateLanguage();
  open();
})();
