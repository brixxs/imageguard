/* ImageGuard study 09. Two fictional instruments drawn from geometric primitives.
   All coordinates refer to the 640 px output. The private choice enters only
   in the last, integer-aligned fillRect for each extension. */
(function(root){
  'use strict';
  function layout(product){
    if(!['rack','console'].includes(product))throw RangeError('Expected rack or console');
    const rack=product==='rack', w=rack?4:24, h=rack?24:4;
    return Array.from({length:8},(_,i)=>({
      x:320+(i%4-1.5)*(rack?134:120)-w/2,
      y:(rack?232:234)+Math.floor(i/4)*(rack?123:119)-h/2,
      w,h,reach:14,thickness:4
    }));
  }
  function draw(product,pattern,contrast){
    const controls=layout(product), rack=product==='rack';
    if(typeof pattern!=='string'||!(rack?/^[LR]{8}$/:/^[UD]{8}$/).test(pattern))throw RangeError('Invalid pattern');
    if(!Number.isInteger(contrast)||contrast<0||contrast>100)throw RangeError('Expected integer contrast in [0,100]');
    function square(n){
      const c=document.createElement('canvas');
      c.width=c.height=n;
      return c;
    }
    const scene=square(1280),g=scene.getContext('2d',{willReadFrequently:true});
    g.scale(2,2);
    let z=rack?22591:37517;
    function noise(){z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296;}
    function color(gradient,stops){
      stops.forEach((v,i)=>gradient.addColorStop(i/(stops.length-1),v));
      return gradient;
    }
    const lin=(x,y,x2,y2,...p)=>color(g.createLinearGradient(x,y,x2,y2),p);
    const vert=(y,h,...p)=>lin(0,y,0,y+h,...p);
    const hor=(x,w,...p)=>lin(x,0,x+w,0,...p);
    const rad=(x,y,r,...p)=>color(g.createRadialGradient(x,y,0,x,y,r),p);
    function paint(fill,edge,weight){
      if(fill){g.fillStyle=fill;g.fill();}
      if(edge){g.lineWidth=weight||1;g.strokeStyle=edge;g.stroke();}
    }
    function box(x,y,w,h,r,...args){
      g.beginPath();g.roundRect(x,y,w,h,r);paint(...args);
    }
    function dot(x,y,r,...args){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);paint(...args);
    }
    function line(x,y,u,v,c,w=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);paint(null,c,w);
    }
    function shade(x,y,blur,c,fn){
      g.save();g.shadowOffsetX=2*x;g.shadowOffsetY=2*y;g.shadowBlur=2*blur;g.shadowColor=c;fn();g.restore();
    }
    function ground(x,y,w,h){
      g.save();g.translate(x,y);g.scale(w,h);
      dot(0,0,1,rad(0,0,1,'#221c1bba','#27212050','#26180900'));g.restore();
    }
    function metal(x,y,r,brass){
      const p=brass?['#79552f','#f4c578','#ac7535','#f8db97','#996433','#4b321f']:
        ['#80796e','#fffdea','#bdbeb1','#e1e2d9','#90978f','#47504f'];
      return lin(x-r,y-r,x+r,y+r,...p);
    }
    function bolt(x,y){
      dot(x,y+.6,6.6,'#ffeac952');dot(x,y,6.3,'#151921');dot(x,y-.25,5.1,metal(x,y,5,rack));
      const a=noise()*Math.PI,dx=Math.sin(a)*3.9,dy=Math.cos(a)*3.9;
      line(x-dx,y-dy+.5,x+dx,y+dy+.5,'#fff6dc',1.9);
      line(x-dx,y-dy,x+dx,y+dy,'#343334',1.7);
    }
    function lamp(x,y,on){
      dot(x,y+.7,5.7,'#f3d9b677');dot(x,y,5.6,'#172323');
      shade(0,0,on?7:0,'#ff6616d0',()=>dot(x,y,4.2,rad(x-1,y-2,7,...(on?
        ['#ffefbf','#ff6d26','#931e0b']:['#7f7970','#3d3129','#221b1d']))));
      dot(x-1.5,y-1.9,.94,'#ffffff90');
    }
    // Warm seamless sweep and feet.
    const left=rack?22:47,top=rack?80:72,base=rack?543:554,wide=640-left*2;
    box(0,0,640,640,0,rad(148,130,710,...(rack?['#faf6ee','#e9dfd0','#cec2b5']:['#fffdf7','#e7e6dc','#c0c6c3'])));
    ground(356,base+11,316,37);ground(320,base+11,260,11);
    for(const x of [left+37,544-left]){
      ground(x+30,base+17,63,8);
      box(x,base-12,59,28,5,hor(x,59,'#11100f','#484340','#201e1c','#0c0b0b'));
      box(x,base,59,15,4,vert(base,14,'#030508dc','#110f0b20'));
    }
    const curved=rack?9:30;
    shade(9,12,17,'#271d1959',()=>box(left,top,wide,base-top,curved,'#141413'));
    const enclosure=rack?['#7d8893','#0e1928','#141a2b','#07101b']:['#cde9d5','#368c86','#186b68','#073837'];
    box(left,top,wide,base-top,curved,vert(top,base-top,...enclosure));
    box(left+2,top+2,wide-4,base-top-8,curved-1,lin(75,top,385,base,...(rack?
      ['#41516a','#23354b','#1d2c40','#111f32']:['#68b8a4','#339c90','#33857b','#166a63'])),'#d7e6d963');
    if(rack){
      for(const x of [left,640-left-23]){
        box(x,top,23,base-top,7,hor(x,23,'#573723','#f9d991','#c99654','#d4a86b','#885c32','#4b311e'));
        for(let i=0;i<320;i++){
          const a=x+noise()*22,b=top+8+noise()*350;
          line(a,b,a,b+41+noise()*40,noise()>.5?'#fff5b323':'#46260623',.44);
        }
        for(const y of [106,base-26])bolt(x+11.5,y);
      }
      // Amber phosphor oscilloscope, four patch sockets and a brass crest.
      box(61,95,201,65,8,'#080e17','#8690a793');
      box(65,99,193,57,6,vert(99,57,'#1c181b','#3e2e1d','#191713'));
      for(let x=69;x<257;x+=12)line(x,103,x,152,'#db943542',.6);
      for(let y=107;y<153;y+=10)line(70,y,252,y,'#db943542',.6);
      g.beginPath();
      for(let k=0;k<181;k++){
        const amp=15*Math.sin(k*.165)+3.6*Math.cos(k*.63);
        g.lineTo(71+k,128+amp*(1-.45*Math.sin(k*.034)));
      }
      shade(0,0,5,'#ff8b16',()=>paint(null,'#ffd77c',1.7));
      box(66,99,191,56,5,lin(67,100,92,155,'#e1eadc33','#ffffff00'));
      for(let i=-5;i<=5;i++){
        const h=7+32*Math.pow(Math.cos(i*.77),2);
        box(321+i*7-2,127-h/2,4,h,2,vert(106,45,'#fce5a2','#dfb269','#896133'));
      }
      for(let i=0;i<4;i++){
        const x=404+i*49;
        dot(x,122,17.4,'#080e16','#ccd1c337');
        dot(x,122,15,metal(x,122,15,true));dot(x,122,10.8,'#402713');
        dot(x,122,9.3,metal(x,122,10,true));dot(x,122,7.8,'#090d11');
        dot(x,122,6.5,vert(115,13,'#030408','#4c3424'));
        lamp(x,151,i===0||i===2);
      }
      for(const y of [170,417])line(59,y,581,y,'#d8b27f90',1);
      // A three-octave keybed.
      box(57,428,526,103,7,'#070d14','#d9be8947');
      for(let i=0;i<21;i++){
        const x=62+i*24.6;
        box(x,432,23.8,94,2,vert(432,94,'#877766','#eee3c5','#fdf7e4','#ece1c7','#a59782'));
        box(x+.6,432,22.2,86,2,vert(432,86,'#907d65','#e6dbbe','#fff7db','#fdf6e3'));
        line(x+1.5,518,x+22,518,'#f7f1e2',1);
      }
      for(let i=1;i<21;i++)if(i%7!==0&&i%7!==3){
        const x=62+i*24.6-7.7;
        shade(2,4,2,'#3822167d',()=>box(x,432,15,60,2,'#201e1c'));
        box(x+.9,433,12.5,52,1,hor(x,13,'#635b52','#211f1e','#111314'));
        box(x+1,484,12,6,1,vert(484,6,'#504b48','#100d0b'));
      }
    }else{
      // Cream center panel with breeze-green molded grip rails.
      box(68,86,504,448,21,lin(87,87,321,538,'#fff7da','#e1d6b7','#c5bca3'),'#1a675d');
      box(70,87,500,444,20,null,'#fffaddaa',1.7);
      for(const x of [84,556])for(const y of [103,517])bolt(x,y);
      box(98,97,444,69,13,'#fffde497');
      box(98,95,444,69,13,lin(99,106,180,229,'#216866','#14484c','#153634'));
      for(let i=0;i<16;i++){
        const x=113+i*8,y=106;
        for(let j=0;j<7;j++){
          dot(x,y+j*7.6,2.7,'#c5ecd02b');dot(x,y+j*7.6-.6,2.5,'#0e2424');
        }
      }
      for(let i=0;i<2;i++){
        const x=250+i*82;
        box(x,104,75,50,5,'#091d21');
        box(x+2,106,71,46,3,vert(106,46,'#9b8e73','#fbdf9b','#faeec7'));
        for(let n=-6;n<=6;n++){
          const a=n*.11,l=n%3?34:30;
          line(x+38+Math.sin(a)*38,154-Math.cos(a)*38,x+38+Math.sin(a)*l,154-Math.cos(a)*l,n>3?'#bd352a':'#45361f',n%3?.7:1.55);
        }
        line(x+38,150,x+(i?32:52),119,'#b43317',1.5);
        box(x+27,146,22,6,2,'#1f2722');
      }
      for(let j=0;j<2;j++)for(let i=0;i<3;i++){
        const x=434+i*40,y=116+j*26;
        box(x-16,y-10,32,21,5,'#0d2324');
        box(x-14,y-9,28,17,4,vert(y-9,17,...(i===2&&j===0?
          ['#fd996f','#e2653a','#9a3720']:['#faeed0','#dec8a1','#9c8b67'])));
      }
      // Eight independent faders.
      line(96,410,544,410,'#867b5e',1);
      for(let j=0;j<8;j++){
        const x=110+60*j, y=429+[39,11,45,21,34,8,7,26][j];
        box(x-2.8,426,5.6,75,3,'#333d32','#fff8d9',1);
        for(let k=-5;k<=5;k++){
          const v=463+k*7;
          line(x-17,v,x-(k%5?13:9),v,'#5e6759',.9);
          line(x+17,v,x+(k%5?13:9),v,'#5e6759',.9);
        }
        const orange=j===2||j===7;
        shade(3,4,3,'#38231589',()=>box(x-15,y,30,22,4,'#343129'));
        box(x-15,y,30,19,3,vert(y,19,...(orange?
          ['#ffb177','#db5425','#ec6025','#98391c']:['#67b1a3','#216f66','#39897f','#104642'])));
        line(x-13,y+9.5,x+13,y+9.5,'#ffefca',1.8);
        dot(x,517,3,orange?'#ae472d':'#3e6359');
      }
    }
    const lightFace=[237,220,181], darkFace=[30,37,48];
    for(const {x,y,w,h} of controls){
      const u=x+w/2,v=y+h/2;
      if(rack){
        for(let i=-14;i<=14;i++){
          const a=i*.173,s=Math.sin(a),c=-Math.cos(a),r=i%3?54:58;
          line(u+s*51,v+c*51,u+s*r,v+c*r,'#f9d99d',i%3?.95:1.9);
        }
        shade(4,5,5,'#050b13bb',()=>dot(u,v+1,47.5,'#09111d'));
        dot(u,v,47,metal(u,v,46,true));
        for(let i=0;i<99;i++){
          const a=i*Math.PI*2/99,dx=Math.cos(a),dy=Math.sin(a);
          line(u+dx*41,v+dy*41,u+dx*46.7,v+dy*46.7,'#38250f80',1.3);
        }
        dot(u,v,43.2,'#51321a');dot(u,v,42,metal(u-4,v-4,42,true));
        dot(u,v,39,'#171c24','#120f13',1.5);dot(u,v,37,'#1e2530','#665744');
        dot(u,v+54,2.4,'#e19f59');
      }else{
        shade(2,4,5,'#574d35a2',()=>box(u-47,v-48,94,96,23,'#194545'));
        box(u-47,v-49,94,94,23,lin(u-26,v-49,u+19,v+45,'#73bcaa','#267e73','#125551'));
        box(u-43,v-45,86,86,20,null,'#195b51');
        box(u-39,v-39,78,78,19,vert(v-39,78,'#fffae5','#efe0bf','#a79470'),'#443d2b');
        box(u-36,v-36,72,72,17,'#eddcb5','#d0b992');
        for(const dx of [-51,51])for(let n=-4;n<=4;n++)line(u+dx,v+n*8,u+dx+(n%2?3:6)*Math.sign(dx),v+n*8,'#28544d',n%2?.8:1.4);
      }
    }
    const out=square(640),ctx=out.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(scene,0,0,640,640);
    const raster=ctx.getImageData(0,0,640,640);
    for(let i=0;i<raster.data.length;i+=4){
      const grain=Math.round(4.5*(noise()+noise()-1));
      for(let j=0;j<3;j++)raster.data[i+j]+=grain;
    }
    ctx.putImageData(raster,0,0);
    // Flat enamel centers and full-pixel opaque markings. No labels are
    // written elsewhere. All rendering so far is independent of pattern.
    const baseColor=rack?darkFace:lightFace;
    const footColor=baseColor.map(v=>v+(rack?contrast:-contrast));
    controls.forEach(({x,y,w,h,reach,thickness},i)=>{
      const u=x+w/2,v=y+h/2;
      ctx.fillStyle='rgb('+baseColor.join(',')+')';
      ctx.fillRect(u-25,v-25,50,50);
      ctx.fillStyle=rack?'#fff1c8':'#182d31';
      ctx.fillRect(x,y,w,h);
      ctx.fillStyle='rgb('+footColor.join(',')+')';
      if(rack)ctx.fillRect(pattern[i]==='L'?x-reach:x+w,y+h-thickness,reach,thickness);
      else ctx.fillRect(x+w-thickness,pattern[i]==='U'?y-reach:y+h,thickness,reach);
    });
    return out;
  }
  root.IGEndsFixture=Object.freeze({layout,draw});
})(window);
