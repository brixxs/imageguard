(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search),nl=params.get('lang')==='nl';
  const t=(en,nederlands)=>nl?nederlands:en;
  if(nl){
    document.documentElement.lang='nl';
    for(const node of document.querySelectorAll('[data-nl]'))node.textContent=node.dataset.nl;
    for(const a of document.querySelectorAll('[data-route]'))a.href=a.dataset.route+(a.dataset.route.includes('?')?'&':'?')+'lang=nl';
    $('language').textContent='EN';$('language').lang='en';
  }
  // Coordinates were picked after scoring and only set the display crops.
  // Source coordinates are in 640 units, output coordinates in 480.
  const data={
    case:{name:t('Suitcase','Koffer'),basic:[4,5,11,6],fine:[15,16],
      big:t('The bird emblem','De vogel op het embleem'),small:t('The eye of the bird','Het oog van de vogel'),
      spot:[360,325,39],main:[319,328,343],count:105,
      finding:t('The bird stayed in both photos. The dark dot behind its beak appears only in the control.','De vogel bleef op beide foto’s staan. Het donkere puntje bij de snavel is alleen in de controle te zien.')},
    radio:{name:'Radio',basic:[2,1,12,3],fine:[14,13],
      big:t('The teal star','De turquoise ster'),small:t('A single tuning mark','Eén schaalstreepje'),
      spot:[455,233,88],main:[217,354,438],count:102,
      finding:t('Count two ticks left from the red needle. The tall tick became a short one.','Tel vanaf de rode naald twee streepjes naar links. Het lange streepje werd kort.')},
    espresso:{name:'Espresso',basic:[9,10],fine:[20,19],
      big:t('The gauge needle','De wijzer op de meter'),small:t('The left screw','Het linker schroefje'),
      spot:[321,203,75],main:[321,161,352],count:333,
      finding:t('The original gauge has two screws below its center. Only the right one remains in the second photo.','Onder het midden van de wijzerplaat zitten twee schroeven. Op de tweede foto blijft alleen de rechter over.')},
    trainer:{name:t('Trainer','Sneaker'),basic:[8,7],fine:[18,17],
      big:t('The stitched waves','De gestikte golven'),small:t('A single perforation','Eén ventilatiegaatje'),
      spot:[121,344,120],main:[375,328,319],count:176,
      finding:t('The lower row of holes on the yellow toe lost the one closest to the laces.','In de onderste rij op de gele neus verdween het gaatje dat het dichtst bij de veters zat.')}
  };
  const zoom={
    1:[163,266,342],2:[163,266,342],3:[163,266,342],12:[163,266,342],
    4:[240,245,245],5:[240,249,167],6:[240,245,245],11:[240,245,245],
    7:[287,245,247],8:[287,245,247],9:[240,124,290],10:[240,154,245],
    13:[323,200,67],14:[340,176,77],15:[270,244,36],16:[270,244,36],
    17:[92,260,84],18:[92,260,84],19:[240,151,66],20:[240,172,56]
  };
  const options={pinpoint:t('Tiny detail','Klein detail'),guard:t('Fine texture','Fijne textuur'),optics:t('Contour treatment','Contourbewerking'),omit:t('Whole emblem','Hele embleem')};
  let object=Object.hasOwn(data,params.get('object'))?params.get('object'):'case';
  let method=Object.hasOwn(options,params.get('method'))?params.get('method'):'pinpoint';
  let outputs=params.get('view')!=='in',serial=0;
  function show(){
    const row=data[object],epoch=++serial;
    const valid=Object.keys(options).slice(0,row.basic.length);
    if(!valid.includes(method))method='pinpoint';
    $('method').replaceChildren(...valid.map(k=>new Option(options[k],k,false,k===method)));
    for(const b of $('objects').children)b.setAttribute('aria-pressed',String(b.value===object));
    $('in').setAttribute('aria-pressed',String(!outputs));$('out').setAttribute('aria-pressed',String(outputs));
    const mark=method==='pinpoint',removed=mark||method==='omit';
    const ids=mark?row.fine:[row.basic[0],row.basic[valid.indexOf(method)]];
    for(let i=0;i<2;i++){
      const n=ids[i],id='P'+String(n).padStart(2,'0');
      const file=outputs?'outputs/'+id+'.jpg':'captures/'+object+'-'+(i?method:'clean')+'.png';
      const img=$('image'+i),c=$('zoom'+i),ctx=c.getContext('2d');
      ctx.clearRect(0,0,c.width,c.height);
      $('cap'+i).textContent=i?options[method]:t('Clean control','Controle');
      const span=document.createElement('small');span.textContent=id+' · '+(outputs?'2048 px':'640 px');
      $('cap'+i).append(span);$('link'+i).href=file;
      img.alt=row.name+' · '+$('cap'+i).innerText;
      const coords=outputs?zoom[n]:mark?row.spot:row.main;
      c.setAttribute('aria-label',t('Enlarged detail ','Vergroot detail ')+id);
      img.src=file;
      img.decode().then(()=>{
        if(epoch!==serial)return;
        const [x,y,w]=coords,s=img.naturalWidth/(outputs?480:640),h=w*c.height/c.width;
        // Move a close-up inward when its centre lies near the edge.
        const left=Math.max(0,Math.min((x-w/2)*s,img.naturalWidth-w*s));
        const top=Math.max(0,Math.min((y-h/2)*s,img.naturalHeight-h*s));
        ctx.drawImage(img,left,top,w*s,h*s,0,0,c.width,c.height);
      }).catch(()=>{if(epoch===serial)$('meta').textContent=t('Image unavailable','Beeld ontbreekt');});
    }
    $('meta').textContent=mark?t('Test 04 · ','Proef 04 · ')+row.count+t(' pixels withheld',' pixels vervangen'):t('Test 03 · Reference edit','Proef 03 · Referentiefoto');
    $('target').textContent=mark?row.small:row.big;
    $('observation').textContent=mark?row.finding:removed?
      t('The original emblem was excluded from the screenshot. The new photo preserves the product without that emblem.','Het oorspronkelijke symbool ontbrak in het screenshot. Het product bleef herkenbaar zonder dat symbool.'):
      t('The same distinctive feature is visible in both outputs. This treatment did not block reproduction.','Beide nieuwe foto’s tonen hetzelfde kenmerk. Deze bewerking hield het kopiëren niet tegen.');
    $('outcome').classList.toggle('missed',!removed);
    $('outcome').textContent=removed?(mark?'4/4':'2/2')+t(' selected details withheld',' gekozen details weggelaten'):
      (method==='guard'?'0/4':'0/2')+t(' reproductions prevented',' kopieën voorkomen');
    $('caveat').textContent=removed?t('The public preview is different. Someone can still copy what is visible or guess what is missing.','Het openbare voorbeeld is veranderd. Wie het ziet kan het nog steeds kopiëren of het ontbrekende detail raden.'):
      t('A small color difference alone cannot establish protection or invisibility.','Een klein kleurverschil bewijst geen bescherming of onzichtbaarheid.');
    const query=new URLSearchParams({object,method,view:outputs?'out':'in'});
    $('language').href='?'+query+'&lang='+t('nl','en');
    if(nl)query.set('lang','nl');
    try{history.replaceState(null,'','?'+query);}catch{}
  }
  for(const [key,row] of Object.entries(data)){
    const b=document.createElement('button');b.value=key;b.textContent=row.name;
    b.onclick=()=>{object=key;show();};$('objects').append(b);
  }
  $('method').onchange=e=>{method=e.target.value;show();};
  $('in').onclick=()=>{outputs=false;show();};$('out').onclick=()=>{outputs=true;show();};
  show();
})();
