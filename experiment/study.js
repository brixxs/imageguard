'use strict';
const $=id=>document.getElementById(id);
const names=['Radio','Suitcase','Espresso','Trainer'];
const num=s=>String(s+1).padStart(2,'0');
let object=0,clean=0;
function draw(){
  const data=window.studyData[object*2+clean];
  [...$('objects').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===object)));
  $('mark').setAttribute('aria-pressed',String(!clean));
  $('clean').setAttribute('aria-pressed',String(!!clean));
  $('open1').href=$('before').src='../research/editions/captures/'+data.file;
  $('open2').href=$('after').src='../research/editions/outputs/'+data.file;
  $('before').alt=names[object]+' on the source screenshot';
  $('after').alt=names[object]+' regenerated in a studio';
  $('actual').textContent=clean?'Unmarked':'Edition '+num(data.slot);
  $('verdict').textContent=data.release?'Edition '+num(Number(data.release.slice(1))):'Inconclusive';
  const best=Math.max(...data.correlations), leader=data.correlations.indexOf(best);
  $('decision').textContent=data.release?'Matched edition '+num(leader):'No assignment';
  $('reason').textContent='Top score '+best.toFixed(5)+' · Gap '+data.margin.toFixed(4)+' · Alignment '+data.alignment.toFixed(3)+'. '+(data.release?'All three checks passed.':(best<=.06?'The score fell below the cutoff.':'At least one check failed.'));
  $('plot').replaceChildren();
  $('plot').setAttribute('aria-label',data.correlations.map((x,i)=>num(i)+' '+x.toFixed(5)).join(', '));
  data.correlations.forEach((v,i)=>{
    const cell=document.createElement('div'), bar=document.createElement('div'), label=document.createElement('span');
    cell.className='cell';cell.title='Edition '+num(i)+' · '+v.toFixed(6);
    label.className='number';label.textContent=num(i);
    bar.className='barplot'+(i===leader?' best':'');
    bar.style.top=(83-Math.max(0,v)*83/.3)+'%';
    bar.style.height=(Math.abs(v)*83/.3)+'%';
    cell.append(bar,label);$('plot').append(cell);
  });
  $('raw').href='https://github.com/brixxs/imageguard/blob/main/research/editions/scores/raw/'+data.name+'-polygon-seed.json';
}
names.forEach((label,i)=>{
  const button=document.createElement('button');button.textContent=label;
  button.onclick=()=>{object=i;draw();};$('objects').append(button);
});
$('mark').onclick=()=>{clean=0;draw();};
$('clean').onclick=()=>{clean=1;draw();};
draw();
