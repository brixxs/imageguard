/* ImageGuard study 07. All shapes are deterministic Canvas primitives.
   Units are 640-grid pixels. Rasterization takes place on a 1024-grid. */
(function(root){
  'use strict';
  function draw(layout,size,version){
    if(!['large','fine'].includes(size)||!['A','B'].includes(version))throw RangeError('Bad fixture variant');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    g.scale(canvas.width/layout.side,canvas.height/layout.side);
    let state=4456;
    const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    function ramp(gradient,palette){
      palette.forEach((value,i)=>gradient.addColorStop(i/(palette.length-1),value));
      return gradient;
    }
    const linear=(x,y,u,v,...colors)=>ramp(g.createLinearGradient(x,y,u,v),colors);
    const vertical=(y,h,...colors)=>linear(0,y,0,y+h,...colors);
    const radial=(x,y,r,...colors)=>ramp(g.createRadialGradient(x,y,0,x,y,r),colors);
    function rect(x,y,w,h,r,fill,outline,sw=1){
      g.beginPath();g.roundRect(x,y,w,h,r);
      if(fill){g.fillStyle=fill;g.fill();}
      if(outline){g.strokeStyle=outline;g.lineWidth=sw;g.stroke();}
    }
    function circle(x,y,r,fill,stroke,width=1){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
    }
    function line(x,y,x2,y2,c,sw=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=c;g.lineWidth=sw;g.stroke();
    }
    function shadow(x,y,blur,rgba,paint){
      g.save();g.shadowColor=rgba;g.shadowBlur=blur*1.6;
      g.shadowOffsetX=1.6*x;g.shadowOffsetY=1.6*y;paint();g.restore();
    }
    function haze(x,y,w,h,d){
      g.save();g.translate(x,y);g.scale(w,h);
      circle(0,0,1,radial(0,0,1,'rgba(39,24,16,'+d+')','rgba(39,24,16,0)'));g.restore();
    }
    function screw(x,y,a){
      circle(x,y+.8,6.1,'#e6f4d761');circle(x,y,6,'#101917');
      circle(x,y-.2,4.9,linear(x-2,y-5,x+2,y+5,'#fff7dd','#8f8c7c','#6e6e64','#d2c9b0'));
      const dx=3.6*Math.cos(a),dy=3.6*Math.sin(a);
      line(x-dx,y-dy+.7,x+dx,y+dy+.7,'#e2ddcc',1.4);
      line(x-dx,y-dy,x+dx,y+dy,'#34302a',1.6);
    }
    function cheek(x,phase){
      const w=34;
      shadow(2,2,4,'#12120e72',()=>rect(x,110,w,400,9,'#432012'));
      const wood=linear(x,0,x+w,0,'#773d21','#c47a43','#b06632','#b8703a','#9f532a','#a0542a','#6a2f13');
      rect(x+.7,110.7,w-1.4,397,8,wood);
      g.save();g.clip();
      for(let j=0;j<175;j++){
        const s=rand()*42-5,h=rand()*480+58,len=25+rand()*380;
        g.beginPath();
        for(let i=0;i<len;i+=4){
          const y=h+i;
          const u=x+s+.8*Math.cos(y*.05+phase+s*.25)+1.4*Math.sin(y*.022+phase+s*.2)+.18*rand();
          if(i)g.lineTo(u,y);else g.moveTo(u,y);
        }
        g.strokeStyle=rand()<.52?'#4b200c30':'#f5cb821c';g.lineWidth=rand()*.95+.08;g.stroke();
      }
      rect(x,110,w,400,0,vertical(110,400,'#ffffff27','#26180900','#12090455'));
      rect(x,110,w,19,0,vertical(110,18,'#38150888','#ffffff05','#e4b78000'));
      rect(x,110,w,400,0,linear(x,0,x+w,0,'#420c075f','#00000000','#00000000','#1009004f'));
      g.restore();
      rect(x+1.6,111.4,w-4,393,7,null,'#ffe9b541',.9);
      line(x+6,115,x+w-6,115,'#ffdea17e',.9);
      screw(x+17,137,phase);screw(x+17,483,2.1-phase);
    }
    // Warm paper sweep and contact shadows.
    rect(0,0,640,640,0,radial(180,170,700,'#fff9ee','#f5eee4','#e9dfd0'));
    haze(369,526,305,36,.25);haze(337,524,278,12,.46);
    for(const x of [90,484]){
      haze(x+37,529,66,8,.75);
      rect(x,490,66,38,7,linear(x,0,x+66,0,'#1b1916','#403f39','#2e2c29','#0c0b09'));
      rect(x,490,66,38,7,vertical(505,23,'#0a0908','#0f0b0766','#00000000','#00000081'));
    }
    shadow(7,11,15,'#4134262d',()=>rect(41,111,558,398,11,'#181916'));
    rect(65,111,510,398,4,vertical(111,398,'#86ada3','#255e59','#204b49','#163932','#081613'));
    rect(67,114,506,391,2,linear(140,113,390,540,'#518580','#326c65','#265b55','#1f4d47'));
    rect(69,114,501,390,3,null,'#afccc971');
    line(70,116,571,116,'#add5ce6a',1);
    line(72,504,568,504,'#0d191b99',2);
    cheek(40,1.3);cheek(566,.3);
    rect(78,116,5,388,1,linear(78,0,83,0,'#08181775','#09181600'));
    rect(557,116,9,388,1,linear(557,0,566,0,'#08181700','#09181688'));

    // Smoked glass level display, asymmetric peak hold bars.
    rect(92,132,195,59,8,'#b3c9b085');rect(92,130,195,59,8,'#101b17');
    rect(95,133,189,53,6,vertical(133,53,'#344240','#1a2a27','#0e201f'));
    for(let i=0;i<18;i++){
      const n=[1,3,2,4,6,5,3,4,3,2,4,5,3,6,4,2,1,2][i];
      for(let j=0;j<6;j++){
        const color=j>=n?'#293a32':j===5?'#ff6432':j>2?'#ffac49':'#ffce79';
        rect(101+i*10,175-j*6.4,7,4.3,.65,color);
      }
    }
    rect(96,133,187,49,6,linear(130,131,152,188,'#ebecca21','#ffffff00'));
    // Recessed ivory moving-coil meter and orange needle.
    rect(420,132,128,59,8,'#c7ddd272');rect(420,130,128,59,8,'#101b17');
    rect(423,133,122,53,6,vertical(133,53,'#766c51','#e7d6ac','#fff1d2','#e1c78f'));
    for(let i=-12;i<=12;i++){
      const a=i*.058,dx=Math.sin(a),dy=Math.cos(a),r=i%3===0?62:68;
      line(484+dx*72,215-dy*72,484+dx*r,215-dy*r,i>6?'#c75433':'#373932',i%3===0?1.9:.9);
    }
    line(480,182,505,148,'#523d2852',2);
    line(478,182,504,147,'#bc3a1c',2);
    rect(450,177,67,9,3,'#22231e');
    rect(423,133,122,53,6,linear(462,133,479,173,'#ffffff25','#ffffff00'));
    for(let j=0;j<2;j++)for(let i=0;i<11;i++){
      const x=302+i*6,y=135+j*25;
      rect(x,y+1,3.8,20,2,'#90a69a');rect(x,y,3.8,20,2,'#102321');
    }
    for(const y of [145,174]){
      circle(392,y+1,10,'#98a99a');circle(392,y,10,'#122923');
      circle(392,y,7.5,radial(390,y-3,10,...(y===145?['#fff1c8','#f58931','#8b260e']:['#bdecd2','#38886f','#1f463a'])));
    }
    line(92,201,548,201,'#e0e9cb4f',1);
    function knob(x,y){
      for(let i=0;i<=24;i++){
        const angle=(-125+i*250/24)*Math.PI/180,u=Math.sin(angle),v=-Math.cos(angle);
        const r=i%4?51:55;
        line(x+u*48,y+v*48,x+u*r,y+v*r,'#ede7cd',i%4?1.05:2.1);
      }
      circle(x,y+52,1.8,'#eee4c6');
      shadow(3,5,5,'#06130fa6',()=>circle(x,y+2,43,'#0e1716'));
      circle(x,y,43,vertical(y-43,86,'#aaa38d','#9f8c72','#4c463b','#101613'));
      circle(x,y,42,linear(x-31,y-32,x+31,y+29,'#474e4c','#191e1e','#101414'));
      for(let i=0;i<80;i++){
        const a=i*Math.PI/40,u=Math.cos(a),v=Math.sin(a);
        line(x+36*u,y+36*v,x+41.2*u,y+41.2*v,Math.cos(a+.85)<0?'#c6c2ab75':'#686f6453',1.3);
      }
      circle(x,y,36,vertical(y-36,72,'#d0cfc2','#42463f','#070c0b'));
      circle(x,y,34.8,'#101515');
      circle(x,y,34,linear(x-19,y-31,x+16,y+25,'#4e5450','#292e2d','#171b1b'));
      circle(x,y,31,'#15161614','#080d0c53',.8);
    }
    for(const [x,y] of layout.centers)knob(x,y);
    line(92,462,548,462,'#e0e9cb4f',1);
    for(let i=0;i<16;i++){
      const x=93+i*28.6;
      rect(x,472,25,24,4,'#1a2c28');
      const c=i===0||i===11?['#fdb67d','#e2692c','#823c1d']:
        i===3||i===7||i===15?['#fcf2d2','#dbcaa4','#94835e']:['#62736c','#28332f','#111a19'];
      rect(x+1.4,473.5,22,20,3.3,vertical(473,20,c[0],c[1],c[1],c[2]));
      line(x+4,476,x+20,476,'#fff5cd42');
    }
    const spec=layout[size];
    g.lineCap='round';g.lineJoin='round';
    layout.centers.forEach(([x,y],i)=>{
      const sign=spec[version][i]==='L'?-1:1;
      g.beginPath();g.moveTo(x,y+spec.top);g.lineTo(x,y+spec.foot);
      g.lineTo(x+spec.reach*sign,y+spec.foot);
      g.strokeStyle='#ffedcd';g.lineWidth=spec.width;g.stroke();
    });
    const data=g.getImageData(0,0,canvas.width,canvas.height);
    for(let i=0;i<data.data.length;i+=4){
      const grain=Math.round((rand()+rand()-1)*4.5);
      for(let c=0;c<3;c++)data.data[i+c]+=grain;
    }
    g.putImageData(data,0,0);
    return canvas;
  }
  root.IGTwins={draw};
})(window);
