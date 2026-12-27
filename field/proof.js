(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>[...document.querySelectorAll(selector)];
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const links=all('[data-local]').map(node=>[node,node.getAttribute('href')]);
  const size=1024,recipe={mode:'quiet',count:512};
  let nl=new URLSearchParams(location.search).get('lang')==='nl';
  const t=(en,dutch)=>nl?dutch:en;
  const number=n=>n.toLocaleString(nl?'nl-NL':'en-GB');
  let stage='source',layer='a',index=0,result,failed=false;

  function canvas(data){
    const c=document.createElement('canvas');
    c.width=c.height=size;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    if(data)ctx.putImageData(data,0,0);
    return c;
  }
  const read=c=>c.getContext('2d').getImageData(0,0,size,size);
  const png=c=>new Promise((resolve,reject)=>c.toBlob(blob=>{
    if(!blob || blob.type!=='image/png')reject(Error('PNG encoding failed'));
    else resolve(blob.arrayBuffer());
  },'image/png')).then(buffer=>new Uint8Array(buffer));

  function compare(a,b){
    const left=read(a).data,right=read(b).data,map=new ImageData(size,size);
    let count=0;
    for(let k=0;k<left.length;k+=4){
      const diff=Math.max(Math.abs(left[k]-right[k]),Math.abs(left[k+1]-right[k+1]),Math.abs(left[k+2]-right[k+2]));
      if(diff || left[k+3]!==right[k+3])count++;
      map.data[k]=map.data[k+1]=map.data[k+2]=20*diff;
      map.data[k+3]=255;
    }
    return {a,b,left,right,count,map:canvas(map)};
  }
  async function calculate(){
    const image=new Image();image.src=IG_DEMO;await image.decode();
    if(image.naturalWidth!==size || image.naturalHeight!==size)throw Error('Incorrect sample');
    const original=canvas();
    original.getContext('2d').drawImage(image,0,0);
    const base=IGField.apply(original,recipe);
    if(base.count!==512||base.radius!==4||base.centers.length!==512)throw Error('Unexpected geometry');
    const ref=read(base.canvas),one=read(original),two=read(original);
    // Reproduce research/field/alternatives.cjs, including Uint8ClampedArray
    // rounding and clipping. One sign per disk, shared across RGB channels.
    let state=123407;
    for(const [x,y] of base.centers){
      state=(1664525*state+1013904223)>>>0;
      const sign=state>=2147483648?1:-1;
      for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++)if(u*u+v*v<=16){
        const k=4*((y+v)*size+x+u);
        for(let c=k;c<k+3;c++){
          one.data[c]=ref.data[c]+6*sign;
          two.data[c]=ref.data[c]-6*sign;
        }
      }
    }
    // Both calls select their own sites from the new RGB values.
    const a=canvas(one),b=canvas(two);
    const aa=IGField.apply(a,recipe),bb=IGField.apply(b,recipe);
    const sites=base.centers.filter(([x,y],i)=>[aa,bb].every(r=>r.centers[i]?.[0]===x && r.centers[i]?.[1]===y)).length;
    const [left,right,baseline]=await Promise.all([aa.canvas,bb.canvas,base.canvas].map(png));
    let bytes=Math.abs(left.length-right.length);
    for(let k=0;k<Math.min(left.length,right.length);k++)if(left[k]!==right[k])bytes++;
    const sameBase=left.length===baseline.length && left.every((value,i)=>value===baseline[i]);
    const source=compare(a,b),published=compare(aa.canvas,bb.canvas);
    const ok=sites===512 && source.count===25088 && !published.count && !bytes && sameBase &&
      [base,aa,bb].every(r=>r.verified && r.count===512 && r.centers.length===512);
    return {source,public:published,centers:base.centers,sites,bytes,ok};
  }
  function inspect(){
    if(!result)return;
    const [x,y]=result.centers[index],pair=result[stage];
    const k=4*(y*size+x);
    $('ordinal').textContent=(index+1)+' / 512';
    $('patch').value=index+1;
    Object.assign($('target').style,{left:(x+.5)/size*100+'%',top:(y+.5)/size*100+'%'});
    $('target').hidden=layer==='map' && !pair.count;
    for(const [id,c,rgb] of [['A',pair.a,pair.left],['B',pair.b,pair.right]]){
      const zoom=$('zoom'+id);
      zoom.width=zoom.height=336;
      const ctx=zoom.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(c,x-10,y-10,21,21,0,0,336,336);
      zoom.setAttribute('aria-label',t('Patch ','Plek ')+(index+1)+' · '+id);
      $('rgb'+id).textContent='RGB '+rgb[k]+', '+rgb[k+1]+', '+rgb[k+2];
    }
  }
  function display(){
    document.documentElement.lang=nl?'nl':'en';
    for(const [el,en,dutch] of labels)el.textContent=t(en,dutch);
    for(const [el,url] of links)el.href=url+(nl?'?lang=nl':'');
    for(const [key,value] of Object.entries({lang:document.documentElement.lang,stage,layer})){
      for(const b of all('[data-'+key+']'))b.setAttribute('aria-pressed',String(b.dataset[key]===value));
    }
    if(failed)$('status').textContent=t('The local check could not run. Check the sample and scripts.',
      'De lokale controle is mislukt. Controleer het voorbeeld en de scripts.');
    if(!result)return;
    $('status').hidden=true;$('experiment').hidden=false;
    const pair=result[stage],source=stage==='source',map=layer==='map';
    $('stage').setAttribute('aria-label',t('Stage','Fase'));
    $('layers').setAttribute('aria-label',t('View','Weergave'));
    $('sample').setAttribute('aria-label',t('Inspect the nearest patch','Bekijk de dichtstbijzijnde plek'));
    $('sample').replaceChildren(pair[layer]);
    $('image').classList.toggle('map',map);
    $('instruction').textContent=map?t('Brightness shows the largest RGB channel difference ×20. Black means no difference.',
      'Helderheid toont het grootste verschil per kleurkanaal ×20. Zwart betekent geen verschil.'):
      t('Tap the radio to inspect the nearest patch. The ring marks its location.',
        'Tik op de radio om de dichtstbijzijnde plek te bekijken. De ring markeert de positie.');
    $('detail').textContent=source?t('Source detail','Brondetail'):t('PNG detail','PNG-detail');
    $('sources').textContent=number(result.source.count);
    $('published').textContent=number(result.public.count);
    $('sites').textContent=result.sites+' / 512';
    $('bytes').textContent=number(result.bytes);
    $('check').classList.toggle('failed',!result.ok);
    $('check').textContent=result.ok?t('Verified here. Both PNGs match the baseline export byte for byte, even after selecting patches again.',
      'Lokaal gecontroleerd. Ook na een nieuwe selectie zijn beide PNG’s byte voor byte gelijk aan de export van de voorbeeldfoto.'):
      t('Verification failed. This run does not establish identical exports.',
        'Controle mislukt. Deze uitvoering toont geen identieke exports aan.');
    inspect();
  }
  for(const b of all('[data-stage]'))b.onclick=()=>{stage=b.dataset.stage;display();};
  for(const b of all('[data-layer]'))b.onclick=()=>{layer=b.dataset.layer;display();};
  for(const b of all('[data-lang]'))b.onclick=()=>{
    nl=b.dataset.lang==='nl';
    const url=new URL(location.href);
    if(nl)url.searchParams.set('lang','nl');else url.searchParams.delete('lang');
    try{history.replaceState(null,'',url);}catch{}
    display();
  };
  $('jump').onclick=()=>{index=(index+1)%512;inspect();};
  $('patch').oninput=e=>{index=Number(e.target.value)-1;inspect();};
  $('sample').onclick=e=>{
    if(!e.detail){$('jump').click();return;}
    const r=$('sample').getBoundingClientRect();
    const x=(e.clientX-r.left)*size/r.width-.5,y=(e.clientY-r.top)*size/r.height-.5;
    let min=Infinity;
    result.centers.forEach(([u,v],i)=>{
      const d=(u-x)**2+(v-y)**2;
      if(d<min){min=d;index=i;}
    });
    inspect();
  };
  display();
  calculate().then(r=>{result=r;display();}).catch(()=>{failed=true;display();});
})();
