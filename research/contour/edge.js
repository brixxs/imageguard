'use strict';
(()=>{
  const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s);
  // Chrome decode of assets/radio.png, getImageData(248,456,4,4).
  const original=new Uint8ClampedArray([
    235,215,188,255,248,226,197,255,252,229,195,255,251,228,194,255,
    242,215,179,255,211,178,140,255,153,125,91,255,110,87,60,255,
    178,139,100,255,86,48,20,255,41,19,7,255,14,5,2,255,
    108,66,27,255,65,35,10,255,46,32,17,255,45,36,23,255
  ]);
  const {cell,luminance,limits}=IGContour;
  let version='A',nl=false;
  const tr=(en,du)=>nl?du:en;
  const fmt=n=>n.toFixed(2).replace('.',nl?',':'.');
  const label=(a,k)=>luminance(a,k)>=128;
  const preview=a=>{const b=new Uint8ClampedArray(64);cell(a,b,0,16,limits.medium);return b;};
  function grid(el,pixels,mask=false){
    el.replaceChildren();
    for(let i=0;i<16;i++){
      const s=document.createElement('span'),k=i*4;
      const rgb=pixels.slice(k,k+3),bright=label(pixels,k);
      s.style.backgroundColor=mask?(bright?'#f0f3db':'#163f35'):'rgb('+rgb.join(',')+')';
      s.dataset.rgba=pixels.slice(k,k+4).join(',');
      if(i===6)s.className='focus';
      if(mask&&i>=5&&i<=7&&bright!==label(pixels,k-4))s.classList.add('cut');
      el.appendChild(s);
    }
  }
  function draw(){
    const a=original.slice(),t={A:0,B:1,C:-1}[version];
    for(const i of [5,6,7])for(let q=0;q<3;q++)a[i*4+q]+=i===6?-2*t:t;
    const baseline=preview(original),b=preview(a);
    const diff=b.reduce((n,value,i)=>n+(value!==baseline[i]),0);
    all('[data-version]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.version===version)));
    grid($('#source'),a);grid($('#mask'),a,true);grid($('#output'),b);
    const y=fmt(luminance(a,24)),z=fmt(luminance(b,24));
    const bright=label(a,24),tone=bright?tr('Light','Licht'):tr('Dark','Donker');
    $('#input').textContent=y;$('#bit').textContent=tone;$('#processed').textContent=z;
    $('#result').classList.toggle('different',diff!==0);
    $('#verdict').textContent=tr((64-diff)+' / 64 bytes match A',(64-diff)+' / 64 bytes gelijk aan A');
    const change=tr('The pixel is ','De pixel is ')+tone.toLowerCase()+tr(' at ',' bij ')+y+'. ';
    $('#explain').textContent=version==='A'
      ? tr('This is the original. Choose B to lower the marked pixel by two levels.','Dit is het origineel. Kies B om de gemarkeerde pixel twee niveaus donkerder te maken.')
      : change+(diff
        ?tr('The preview changes as well.','Ook de uitvoer verandert.')
        :tr('The preview still matches A exactly.','De uitvoer blijft precies gelijk aan A.'));
    $('#lab').hidden=false;
  }
  function language(lang){
    nl=lang==='nl';document.documentElement.lang=nl?'nl':'en';
    all('[data-nl]').forEach(el=>{
      el.dataset.en??=el.textContent;el.textContent=tr(el.dataset.en,el.dataset.nl);
    });
    all('[data-local]').forEach(el=>{
      el.dataset.path??=el.getAttribute('href');el.setAttribute('href',el.dataset.path+(nl?'?lang=nl':''));
    });
    all('[data-lang]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.lang===document.documentElement.lang)));
    $('#choice').setAttribute('aria-label',tr('Source','Bron'));
    draw();
  }
  all('[data-version]').forEach(btn=>btn.onclick=()=>{version=btn.dataset.version;draw();});
  all('[data-lang]').forEach(btn=>btn.onclick=()=>{
    language(btn.dataset.lang);
    const u=new URL(location.href);u.searchParams.set('lang',btn.dataset.lang);
    if(u.protocol!=='file:')history.replaceState(null,'',u.href);
  });
  language(new URLSearchParams(location.search).get('lang'));
})();
