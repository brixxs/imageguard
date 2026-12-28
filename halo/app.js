(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=s=>Array.from(document.querySelectorAll(s));
  const labels=all('[data-nl]').map(node=>[node,node.textContent,node.dataset.nl]);
  const coords=['x','y','width','height'];
  const sampleBox={x:398,y:292,width:16,height:16};
  const query=new URLSearchParams(location.search);
  let lang=(query.get('lang')||document.documentElement.dataset.default)==='nl'?'nl':'en';
  const home=$('home').getAttribute('href');
  let frames=[], boxes=[], demo=false, turn=0, view='selection', drag=null;
  let error=null, busy=false, version=0, output=null, support=[], count=null, saving=false;
  const t=(en,nl)=>lang==='nl'?nl:en;
  const num=n=>n.toLocaleString(lang==='nl'?'nl-NL':'en-GB');
  const press=(node,on)=>node.setAttribute('aria-pressed',String(on));
  const source=()=>frames[turn];
  const last=()=>boxes[boxes.length-1];
  const errors={
    format:['Choose an opaque PNG, JPEG or WebP.','Kies een dekkende PNG, JPEG of WebP.'],
    size:['Maximum 4,096 pixels per side and 4,194,304 in total.','Maximaal 4.096 pixels per zijde en 4.194.304 in totaal.'],
    pair:['Both photos need the same dimensions.','De twee foto’s moeten even groot zijn.'],
    area:['Leave some pixels outside the covered area.','Laat ruimte buiten het afgedekte gebied.'],
    save:['Could not save your file.','Het bestand kon niet worden opgeslagen.'],
    failed:['Could not process this photo.','Deze foto kon niet worden verwerkt.']
  };
  function translate(){
    document.documentElement.lang=lang;
    for(const [el,en,nl] of labels)el.textContent=t(en,nl);
    for(const b of all('[data-lang]'))press(b,b.dataset.lang===lang);
    $('home').href=home+t('','?lang=nl');
    all('[data-turn]').forEach((b,i)=>b.setAttribute('aria-label',
      t(['Up','Right','Down','Left'],['Omhoog','Rechts','Omlaag','Links'])[i]));
  }
  function context(c,w,h){
    c.width=w;c.height=h;
    return c.getContext('2d',{willReadFrequently:true});
  }
  function put(c,frame){
    const g=context(c,frame.width,frame.height);
    g.putImageData(new ImageData(frame.data,frame.width,frame.height),0,0);
    return g;
  }
  function clear(c){c.width=0;c.height=0;}
  function steps(){
    const jpeg=grid=>({type:'jpeg',grid});
    return {native:[],aligned:[jpeg('aligned')],unknown:[jpeg('unknown')],
      double:[jpeg('unknown'),jpeg('aligned')]}[$('profile').value];
  }
  function draw(){
    const c=$('scene'), frame=source();
    if(!frame){clear(c);return;}
    const g=put(c,view==='result'&&output?output:frame);
    if(view!=='selection')return;
    const px=Math.max(1,frame.width/500);
    function outline(r,color,dashed){
      g.strokeStyle=color;g.lineWidth=px*1.7;
      g.setLineDash(dashed?[4*px,3*px]:[]);
      g.strokeRect(r.x-.5,r.y-.5,r.width+1,r.height+1);
    }
    g.shadowColor='#17251d';g.shadowBlur=px*1.5;
    for(const b of support)outline(b,'#fffefa',false);
    for(const b of boxes)outline(b,'#ffb537',true);
    if(drag)outline(drag.box,'#fffefa',false);
  }
  function crop(c,f,b,span){
    // Use the same one-to-one sampling for all three magnified views.
    const g=context(c,span,span);
    g.fillStyle='#eeeae0';g.fillRect(0,0,span,span);
    const x=Math.floor(b.x+(b.width-span)/2), y=Math.floor(b.y+(b.height-span)/2);
    const u=Math.max(0,x),v=Math.max(0,y);
    const w=Math.min(f.width,x+span)-u,h=Math.min(f.height,y+span)-v;
    const data=new ImageData(w,h);
    for(let i=0;i<h;i++){
      const k=4*((i+v)*f.width+u);
      data.data.set(f.data.subarray(k,k+w*4),4*i*w);
    }
    g.putImageData(data,u-x,v-y);
  }
  function variation(outputs,paint){
    const {width,height,data}=outputs[0];
    const map=paint?new ImageData(width,height):null;
    let n=0;
    for(let k=0;k<data.length;k+=4){
      let peak=0;
      for(let j=1;j<outputs.length;j++){
        const d=outputs[j].data;
        for(let i=k;i<k+3;i++)peak=Math.max(peak,Math.abs(d[i]-data[i]));
      }
      if(peak)n++;
      if(map){
        map.data[k]=peak?255:24;map.data[k+1]=peak?Math.min(235,78+12*peak):53;
        map.data[k+2]=peak?38:46;map.data[k+3]=255;
      }
    }
    return {map,n};
  }

  function display(kind,headline,description){
    $('headline').textContent=headline;$('status').textContent=description;
    $('resultText').parentElement.dataset.kind=kind;
  }
  function status(){
    const f=source(), paired=frames.length>1;
    const ready=!!f&&!busy, editable=ready&&!demo;
    document.body.dataset.state=busy?'busy':!ready?'empty':!boxes.length?'select':
      !output||count>0?'blocked':'ready';
    for(const b of all('[data-view]')){
      press(b,b.dataset.view===view);
      b.disabled=!ready||(b.dataset.view==='result'&&!output);
    }
    for(const b of all('[data-turn]')){
      press(b,Number(b.dataset.turn)===turn);b.disabled=!ready;
    }
    $('scene').classList.toggle('editable',editable&&view==='selection');
    $('scene').setAttribute('aria-label',demo?t('Radio with a small arrow','Radio met een klein pijltje'):
      t('Your local photo. Drag or use the fields below.','Je lokale foto. Sleep of gebruik de velden hieronder.'));
    $('size').textContent=f?f.width+' × '+f.height+' px':'';
    $('error').hidden=!error;$('error').textContent=error?t(...errors[error]):'';
    $('angles').hidden=!demo;$('custom').hidden=!editable;$('editing').hidden=!editable;
    $('profile').disabled=!ready;
    $('mergeLine').hidden=!paired;
    $('bridgeLine').hidden=!paired||!$('merge').checked||!boxes.some(b=>b.width!==b.height);
    if($('bridgeLine').hidden)$('bridge').checked=false;
    $('play').disabled=!demo||!ready;
    $('compare').textContent=paired?t('Remove second','Tweede wissen'):t('Second photo','Tweede foto');
    $('pairInfo').textContent=paired?t('Two images loaded. We compare every output pixel.','Twee foto’s geladen. We vergelijken alle pixels van de uitvoer.'):
      t('Optional. Use the same photo with a different mark in the same position.','Optioneel. Gebruik dezelfde foto met een ander teken op dezelfde plek.');
    $('undo').disabled=!boxes.length;
    $('add').disabled=boxes.length>=16;
    for(const key of coords){
      const field=$(key);
      field.disabled=!last();field.value=last()?.[key]??'';
      if(last())field.max=({x:f.width-last().width,y:f.height-last().height,
        width:f.width-last().x,height:f.height-last().y})[key];
    }
    $('hint').textContent=busy?t('Working locally…','Bezig op je apparaat…'):!f?'':view==='result'?
      t('Only these pixels go into the PNG.','Alleen deze pixels komen in de PNG.'):view==='source'?
      t('Original photo. Choose Selection to see the boxes.','Originele foto. Kies Selectie om de vlakken te zien.'):demo?
      t('Look just left of the yellow knob. The outline shows the selected area.','Kijk links van de gele knop. De lijnen tonen het gekozen gebied.'):
      t('Drag around a detail. Use the fields to adjust the last area.','Sleep om een detail. Met de velden pas je het laatste vlak aan.');
    $('save').disabled=!output||busy||saving||count>0;
    $('coverage').textContent=output?
      t('Replaced area · ','Vervangen gebied · ')+num(output.report.excluded)+' px'+
      (output.report.varying!==undefined?t('  +  border · ','  +  rand · ')+num(output.report.varying)+' px':''):'';
    $('note').textContent=!ready?'':$('bridge').checked?
      t('Best on smooth surfaces. This can blur a sharp edge. Overlapping or unsupported boxes use the usual repair.',
        'Geschikt voor egale vlakken. Scherpe randen kunnen vervagen. Bij overlap of ontbrekende steunpixels geldt de standaardvulling.'):
      $('merge').checked&&paired?
      t('The core is replaced. The border uses a shared color from these variants and may still show their shapes.',
        'De kern wordt vervangen. De rand krijgt een gedeelde kleur uit deze varianten. Vormen kunnen zichtbaar blijven.'):
      demo?t('Compare a tight cover with one JPEG pass. The demo uses an uncropped JPEG at quality 80.',
        'Vergelijk strak afdekken met één JPEG-stap. De demo gebruikt een ongesneden JPEG op kwaliteit 80.'):
      t('Use the known history. Resizing, rotation or other filters can spread details further.',
        'Kies de bekende bewerkingen. Schalen, draaien en andere filters kunnen details verder verspreiden.');
  }

  function update(){
    output=null;support=[];count=null;drag=null;
    for(const id of ['original','tight','output','delta'])clear($(id));
    $('delta').hidden=true;
    if(!source()||!boxes.length){
      display('plain',busy?t('Loading…','Laden…'):t('Select a detail','Kies een detail'),
        t('Use an example or open a photo on this device.','Gebruik het voorbeeld of open een foto op dit apparaat.'));
    }else{
      try{
        const opts={boxes,steps:steps()},f=source();
        support=IGHalo.plan(f.width,f.height,opts);
        const tight=frames.map(frame=>IGHalo.apply(frame,{boxes,steps:[]}));
        const merged=$('merge').checked&&frames.length>1;
        const variants=merged?null:opts.steps.length?frames.map(frame=>IGHalo.apply(frame,opts)):tight;
        const edited=merged?($('bridge').checked?IGBridge:IGConsensus).apply(frames,opts):variants[turn];
        const span=Math.min(512,Math.max(48,Math.ceil(Math.max(last().width,last().height)*1.3)+12));
        crop($('original'),f,last(),span);crop($('tight'),tight[turn],last(),span);
        if(edited.ok===false){
          display('bad',t('Export blocked','Export geblokkeerd'),num(edited.report.outside)+
            (edited.report.outside===1?t(' pixel differs beyond the border. Check both images and the settings.',
              ' pixel verschilt buiten de rand. Controleer beide foto’s en de instellingen.'):
              t(' pixels differ beyond the border. Check both images and the settings.',
              ' pixels verschillen buiten de rand. Controleer beide foto’s en de instellingen.')));
        }else{
          output=edited;crop($('output'),output,last(),span);
          if(frames.length===1){
            display('plain',t('Single photo','Eén foto'),
              t('No alternate version checked. Inspect the PNG and any reflections.',
                'Geen tweede versie gecontroleerd. Bekijk de PNG en eventuele reflecties.'));
          }else{
            const baseline=variation(tight,false).n;
            const check=merged?{n:0}:variation(variants,true);
            count=check.n;
            if(count){
              $('delta').hidden=false;crop($('delta'),check.map,last(),span);
              $('delta').setAttribute('aria-label',t('Differences at the last selection in orange','Verschillen bij het laatste vlak in oranje'));
              display('bad',num(count)+t(' pixels still differ',' pixels verschillen nog'),
                t('Orange marks differences in this crop. Export blocked. Try a wider border.',
                  'Oranje toont verschillen in deze uitsnede. Export geblokkeerd. Probeer een ruimere rand.'));
            }else if(merged){
              display('plain',t('One shared output','Eén gedeelde uitvoer'),
                t('All differences fit the border. Use this same file for every version.',
                  'Alle verschillen vallen binnen het gebied. Gebruik ditzelfde bestand voor elke versie.'));
            }else{
              display('good',demo?t('Four arrows, identical pixels','Vier pijlen, gelijke pixels'):
                t('Both exports have identical pixels','Beide exports hebben gelijke pixels'),
                t('With a tight cover, ','Bij strak afdekken verschillen ')+num(baseline)+
                t(' pixels differ. Now 0. Only these versions were compared.',' pixels. Nu 0. Alleen deze versies zijn vergeleken.'));
            }
          }
        }
      }catch(e){
        output=null;error=e instanceof RangeError?'area':'failed';
        display('bad',t('Cannot export','Export niet mogelijk'),t(...errors[error]));
      }
    }
    if(!output&&view==='result')view='selection';
    draw();status();
  }
  async function decode(url){
    const image=new Image();image.src=url;await image.decode();
    const w=image.naturalWidth,h=image.naturalHeight;
    if(!w||!h||w>4096||h>4096||w*h>4194304)throw Error('size');
    return image;
  }
  async function local(file){
    if(!['image/jpeg','image/webp','image/png'].includes(file.type))throw Error('format');
    const url=URL.createObjectURL(file);
    try{
      const image=await decode(url);
      const g=context(document.createElement('canvas'),image.naturalWidth,image.naturalHeight);
      g.drawImage(image,0,0);
      const frame=g.getImageData(0,0,g.canvas.width,g.canvas.height);
      for(let k=3;k<frame.data.length;k+=4)if(frame.data[k]!==255)throw Error('format');
      return frame;
    }finally{URL.revokeObjectURL(url);}
  }
  async function examples(){
    const photo=await decode(window.IG_DEMO);
    const c=document.createElement('canvas'), g=context(c,640,640);
    const set=[];
    for(let i=0;i<4;i++){
      g.drawImage(photo,0,0,640,640);
      g.save();g.translate(sampleBox.x+8,sampleBox.y+8);g.rotate(i*Math.PI/2);
      g.fillStyle='#ffcd2d';g.fillRect(-8,-8,16,16);
      g.fillStyle='#0a203f';
      for(let y=0;y<8;y++)g.fillRect(-y-1,y-8,2*y+2,1);
      g.fillRect(-2,0,4,8);g.restore();
      const url=c.toDataURL('image/jpeg',.8);
      if(!url.startsWith('data:image/jpeg;'))throw Error('failed');
      g.drawImage(await decode(url),0,0);
      set.push(g.getImageData(0,0,640,640));
    }
    return set;
  }
  async function load(file,second=false){
    const id=++version,base=source(),prior=boxes;
    clear($('puzzle'));
    busy=true;error=null;view='selection';turn=0;demo=false;
    boxes=[];frames=[];$('merge').checked=false;update();
    try{
      let fresh;
      if(!file)fresh=await examples();
      else{
        const f=await local(file);
        if(second&&(!base||base.width!==f.width||base.height!==f.height))throw Error('pair');
        fresh=second?[base,f]:[f];
      }
      if(id!==version)return;
      frames=fresh;demo=!file;
      boxes=demo?[{...sampleBox}]:second?prior:[];
      if(!second)$('profile').value=demo?'aligned':'unknown';
    }catch(e){
      if(id!==version)return;
      error=Object.hasOwn(errors,e.message)?e.message:'format';
    }finally{
      if(id===version){busy=false;update();}
    }
  }
  function change(){error=null;version++;update();}
  for(const b of all('[data-lang]'))b.onclick=()=>{
    lang=b.dataset.lang;
    const url=new URL(location.href);url.searchParams.set('lang',lang);
    try{history.replaceState(null,'',url);}catch{}
    translate();update();
  };
  for(const b of all('[data-view]'))b.onclick=()=>{view=b.dataset.view;drag=null;draw();status();};
  for(const b of all('[data-turn]'))b.onclick=()=>{turn=+b.dataset.turn;change();};
  for(const id of ['file','other'])$(id).onchange=e=>{
    const f=e.target.files[0];e.target.value='';if(f)load(f,id==='other');
  };
  $('open').onclick=()=>$('file').click();
  $('demo').onclick=()=>load();
  $('compare').onclick=()=>{
    if(frames.length>1){frames.pop();$('merge').checked=false;change();}
    else $('other').click();
  };
  $('bridge').onchange=change;$('profile').onchange=change;$('merge').onchange=change;
  $('undo').onclick=()=>{boxes.pop();view='selection';change();};
  $('add').onclick=()=>{
    const f=source(),w=Math.min(f.width,Math.max(1,Math.round(f.width/12)));
    const h=Math.min(f.height,w);
    boxes.push({x:(f.width-w)>>1,y:(f.height-h)>>1,width:w,height:h});
    view='selection';change();
  };
  for(const k of coords)$(k).onchange=()=>{
    const field=$(k);
    if(last()&&field.value&&field.validity.valid)last()[k]=field.valueAsNumber;
    view='selection';change();
  };
  const scene=$('scene');
  function point(e){
    const r=scene.getBoundingClientRect();
    const coord=(d,w,n)=>Math.max(0,Math.min(n-1,Math.floor(d*n/w)));
    return {x:coord(e.clientX-r.left,r.width,scene.width),y:coord(e.clientY-r.top,r.height,scene.height)};
  }
  scene.onpointerdown=e=>{
    if(demo||!source()||view!=='selection'||e.button!==0||drag||boxes.length>=16)return;
    const start=point(e);drag={id:e.pointerId,start,box:{...start,width:1,height:1}};
    scene.setPointerCapture(e.pointerId);$('save').disabled=true;draw();
  };
  scene.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const a=drag.start,b=point(e);
    drag.box={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x)+1,height:Math.abs(a.y-b.y)+1};
    draw();
  };
  scene.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    scene.onpointermove(e);boxes.push(drag.box);change();
  };
  scene.onlostpointercapture=scene.onpointercancel=()=>{if(drag){drag=null;draw();status();}};
  $('save').onclick=()=>{
    if(!output||$('save').disabled)return;
    const target=document.createElement('canvas'), id=version;
    put(target,output);saving=true;status();
    target.toBlob(blob=>{
      saving=false;
      if(id===version&&blob){
        const a=document.createElement('a');a.download='imageguard-halo.png';
        a.href=URL.createObjectURL(blob);a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }else if(id===version)error='save';
      status();
    },'image/png');
  };
  // One demonstration only. Each answer is independent of every previous
  // answer and never leaves memory. Reveal the original after a choice.
  let round=0, choice=0, scores=[];
  function question(){
    choice=Math.floor(Math.random()*4);
    const wide=round%2===1;
    const frame=IGHalo.apply(frames[choice],{boxes,steps:wide?[{type:'jpeg',grid:'aligned'}]:[]});
    crop($('puzzle'),frame,sampleBox,48);
    $('round').textContent=t('Round ','Ronde ')+(round+1)+' / 4 · '+
      (wide?t('JPEG border','JPEG-rand'):t('Tight cover','Strak afgedekt'));
    $('feedback').textContent='';$('next').hidden=true;
    all('[data-guess]').forEach((b,i)=>{
      b.disabled=false;press(b,false);
      b.setAttribute('aria-label',all('[data-turn]')[i].getAttribute('aria-label'));
    });
    all('[data-guess]')[0].focus({preventScroll:true});
  }
  $('play').onclick=()=>{
    if(!demo||frames.length!==4)return;
    round=0;scores=[0,0];$('quiz').showModal();question();
  };
  $('quiz').onclose=()=>clear($('puzzle'));
  $('exit').onclick=()=>$('quiz').close();
  for(const b of all('[data-guess]'))b.onclick=()=>{
    for(const a of all('[data-guess]')){a.disabled=true;press(a,a===b);}
    const correct=choice===Number(b.dataset.guess);
    scores[round%2]+=Number(correct);
    crop($('puzzle'),frames[choice],sampleBox,48);
    $('feedback').textContent=(correct?t('Correct. ','Goed. '):t('Missed. ','Mis. '))+
      t('The arrow pointed ','De pijl wees ')+['↑','→','↓','←'][choice]+'. '+
      (round===3?t('Tight cover ','Strak afgedekt ')+scores[0]+'/2 · '+t('JPEG border ','JPEG-rand ')+scores[1]+'/2. '+
        t('A few guesses cannot measure protection. Compare all four outputs in the editor.',
          'Een paar keuzes zeggen weinig. Vergelijk alle vier de uitkomsten in de editor.'):'');
    $('next').hidden=false;
    $('next').textContent=round===3?t('Compare all four','Vergelijk alle vier'):t('Next round','Volgende ronde');
    $('next').focus({preventScroll:true});
  };
  $('next').onclick=()=>{if(++round===4){$('quiz').close();$('demo').click();}else question();};
  translate();load().then(()=>{if(query.get('play')==='1'&&demo)$('play').click();});
})();
