'use strict';
(()=>{
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const names={trainer:['Trainer','Sneaker'],case:['Suitcase','Koffer'],radio:['Radio','Radio'],espresso:['Espresso','Espresso']};
 const cfg=new URLSearchParams(location.search);
 const lang=cfg.get('lang')==='nl'?'nl':'en',t=(en,nl)=>lang==='en'?en:nl;
 document.documentElement.lang=lang;
 const objects=Object.keys(names);
 let obj=objects.includes(cfg.get('object'))?cfg.get('object'):'trainer';
 let index=IGTargets[obj].findIndex(x=>x.id===cfg.get('detail'));
 if(index<0)index=3;
 const menu=$('#series');
 if([...menu.options].some(o=>o.value===cfg.get('series')))menu.value=cfg.get('series');
 if(lang==='nl'){
   all('[data-nl]').forEach(x=>x.textContent=x.dataset.nl);
   all('[data-local]').forEach(x=>{const u=new URL(x.href);u.searchParams.set('lang','nl');x.href=u.href;});
   menu.setAttribute('aria-label','Vergelijking');
 }
 for(const button of all('[data-lang]')){
   button.setAttribute('aria-pressed',String(button.dataset.lang===lang));
   button.onclick=()=>{cfg.set('lang',button.dataset.lang);location.search=cfg;};
 }
 const el=(name,s='')=>{const e=document.createElement(name);e.textContent=s;return e;};
 for(const k of objects){
   const b=el('button',t(...names[k]));b.dataset.object=k;
   b.onclick=()=>{obj=k;index=0;update();};$('#objects').append(b);
 }
 function panel(label,id,file,row){
   const fig=el('figure'),anchor=el('a'),img=el('img'),rect=el('mark'),canvas=el('canvas'),cap=el('figcaption',label);
   anchor.href=file;anchor.target='_blank';anchor.rel='noopener';
   img.alt=label+' · '+t(...names[obj]);
   cap.append(el('small',id));
   anchor.append(img,rect);fig.append(cap,anchor,canvas);
   canvas.width=760;canvas.height=380;
   const [x,y,w,h]=IGTargets[obj][index].box;
   const [[a,b,c],[d,e,f]]=row?.matrix||[[1,0,0],[0,1,0]];
   const s=640/1024,tx=s*c+(1-s)*(1-a-b)/2,ty=s*f+(1-s)*(1-d-e)/2;
   const cx=((x+w/2)*a+(y+h/2)*b+tx)/640,cy=((x+w/2)*d+(y+h/2)*e+ty)/640;
   const ww=(Math.abs(a)*w+Math.abs(b)*h)/640,hh=(Math.abs(d)*w+Math.abs(e)*h)/640;
   const pct=v=>100*v+'%';
   Object.assign(rect.style,{top:pct(cy-hh/2),left:pct(cx-ww/2),width:pct(ww),height:pct(hh)});
   img.onload=()=>{
     const size=Math.max(ww,2*hh,0.11)*1.16*img.naturalWidth;
     canvas.getContext('2d').drawImage(img,cx*img.naturalWidth-size/2,cy*img.naturalHeight-size/4,size,size/2,0,0,760,380);
     fig.dataset.ready='true';
   };
   img.onerror=()=>{if(fig.isConnected){$('#error').hidden=false;$('#error').textContent=t('Could not load ','Laden mislukt voor ')+file;}};
   img.src=file;
   const info=el('p');info.className='score';
   if(row){
     const score=row.scores[index].map(v=>v.toFixed(3).replace('.',t('.',','))).join(' → ');
     const ratings=row.ratings.map(r=>({'1':'✓','0':'×','?':'?'})[r[index]]).join('  ');
     info.textContent=t('Edge ','Rand ')+score+'  ·  AI '+ratings;
   }else{
     const z=studyData.visibility[obj][index];
     info.textContent=label===t('Edited screenshot','Bewerkt screenshot')?
     t('Mean ΔE₀₀ ','Gemiddelde ΔE₀₀ ')+z.toFixed(3).replace('.',t('.',',')):t('Original · 640 × 640','Origineel · 640 × 640');
   }
   fig.append(info);$('#views').append(fig);
 }
 function update(){
   const series=menu.value,detail=IGTargets[obj][index];
   cfg.set('object',obj);cfg.set('detail',detail.id);cfg.set('series',series);
   if(location.protocol!=='file:')history.replaceState(null,'','?'+cfg.toString());
   $('#error').hidden=true;
   all('[data-object]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.object===obj)));
   $('#targets').replaceChildren();$('#views').replaceChildren();
   IGTargets[obj].forEach((item,i)=>{
     const btn=el('button',item[lang]);btn.setAttribute('aria-pressed',String(i===index));
     btn.onclick=()=>{index=i;update();$('#targets').children[i].focus({preventScroll:true});};
     $('#targets').append(btn);
   });
   const copy={
     new:t('Both new OpenAI images used the same prompt. Only the screenshot changed.','Beide nieuwe OpenAI-beelden kregen dezelfde opdracht. Alleen het screenshot verschilde.'),
     repeat:t('Second OpenAI draw with the edited screenshot, paired with a clean result from Study 05.','Tweede OpenAI-poging met de bewerkte invoer naast de onbewerkte controle uit studie 05.'),
     shots:t('These are the actual files sent to OpenAI. Compare the detail before generation.','Deze bestanden gingen naar OpenAI. Vergelijk het detail vóór het genereren.'),
     base:t('Two OpenAI copies from identical clean screenshots reveal natural variation.','Twee OpenAI-kopieën uit identieke onbewerkte screenshots laten de normale variatie zien.'),
     g3:t('Archive only. Study 05 used the earlier 512-patch method, with no new contour treatment.','Archief. Studie 05 gebruikte de eerdere methode met 512 plekken. De nieuwe contourbewerking is hier niet toegepast.')
   };
   $('#context').textContent=copy[series]||t('Archive only. Nano Banana received the same unedited screenshot twice.','Archief. Nano Banana kreeg twee keer hetzelfde onbewerkte screenshot.');
   panel(t('Source','Bron'),'640 px','captures/'+obj+'-clean.png');
   if(series==='shots'){
     panel(t('Edited screenshot','Bewerkt screenshot'),'640 px','captures/'+obj+'-medium.png');return;
   }
   for(const id of studyData.pairs[obj][series]){
     const row=studyData.rows[id];
     const label=row.mode==='clean'?t('From original','Uit origineel'):row.mode==='quiet'?t('512 patches','512 plekken'):t('From contour edit','Uit contourbewerking');
     panel(label,id,row.output,row);
   }
 }
 menu.onchange=update;update();
})();
