/* Brixxs ImageGuard | local, network-free preview renderer */
(function (root) {
  'use strict';
  const limit = (v, min, max) => Math.min(max, Math.max(min, v));
  const blank = (w,h) => {
    const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
  };
  const fields = new Map();
  async function unpack(name) {
    if (!fields.has(name)) {
      if (!root[name]) throw Error('Het modelsignaal ontbreekt.');
      const bytes = Uint8Array.from(atob(root[name]), c => c.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      fields.set(name,new Int8Array(await new Response(stream).arrayBuffer()));
    }
    return fields.get(name);
  }
  // Procedural baseline for files that have no matching feature-lab field.
  // A three-band field is locally modulated by contrast. This is not a trained model.
  function texture(p,w,h,strength) {
    const luma=new Float32Array(w*h);
    for(let i=0;i<luma.length;i++) luma[i]=.21*p[i*4]+.72*p[i*4+1]+.07*p[i*4+2];
    let state=731319;
    function noise(){state^=state<<13;state^=state>>>17;state^=state<<5;return state/2147483648}
    const size = Math.max(1,Math.min(w,h)/256);
    const wave=new Float32Array(w*h);
    for (const [cell,amp] of [[size,.55],[size*2.7,.32],[size*6.3,.22]]) {
      const row=Math.ceil(w/cell)+2;
      const v=Float32Array.from({length:row*(Math.ceil(h/cell)+2)}, noise);
      for(let y=0;y<h;y++){
        const b=y/cell, py=Math.floor(b),f=b-py;
        for(let x=0;x<w;x++){
          const a=x/cell,px=Math.floor(a),t=a-px,i=py*row+px;
          wave[y*w+x]+=amp*((1-f)*((1-t)*v[i]+t*v[i+1])+f*((1-t)*v[i+row]+t*v[i+row+1]));
        }
      }
    }
    const r=Math.max(1,Math.round(size*1.6));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,j=i*4;
      const contrast=Math.abs(luma[i]-luma[y*w+Math.min(w-1,x+r)])+Math.abs(luma[i]-luma[Math.min(h-1,y+r)*w+x]);
      const d=strength*Math.min(9,2+contrast/6)*Math.tanh(3*wave[i]);
      p[j]+=d; p[j+1]+=.76*d; p[j+2]-=.66*d;
    }
  }
  // Find a local chromatic/tonal exception rather than the highest single gradient.
  function findFeature(source){
    const n=64,c=blank(n,n),cx=c.getContext('2d');
    cx.imageSmoothingQuality='high'; cx.drawImage(source,0,0,n,n);
    const pix=cx.getImageData(0,0,n,n).data;
    let top=-1, center={x:.5,y:.5};
    for(let y=7;y<n-7;y++)for(let x=7;x<n-7;x++){
      const sum=[0,0,0]; let a=0,b=0;
      for(let dy=-7;dy<=7;dy++)for(let dx=-7;dx<=7;dx++){
        const r=dx*dx+dy*dy;
        if (r>49 || (r>6 && r<25)) continue;
        const i=4*((y+dy)*n+x+dx), sign=r<=6?1:-1;
        if (sign>0) a++; else b++;
        for(let k=0;k<3;k++)sum[k]+=pix[i+k]*sign/(sign>0?21:80);
      }
      const m=(sum[0]+sum[1]+sum[2])/3;
      const score=(sum.reduce((s,v)=>s+(v-m)**2,0)+.35*m*m)*(1-.5*((x/n-.5)**2+(y/n-.5)**2));
      if (score>top){top=score;center={x:(x+.5)/n,y:(y+.5)/n}}
    }
    return center;
  }
  // Replace (do not blur) the selected core. Its replacement is estimated from
  // a narrow ring OUTSIDE the footprint. A transparent layer would leak pixels.
  function veil(p,w,h,focus,strength){
    const cx=focus.x*w,cy=focus.y*h, radius=Math.max(2,.124*strength*Math.min(w,h));
    const ring=[0,0,0]; let count=0;
    for(let j=0;j<320;j++){
      const a=j*2*Math.PI/320, x=Math.round(cx+1.12*radius*Math.cos(a)),y=Math.round(cy+1.12*radius*Math.sin(a));
      if (x<0||y<0||x>=w||y>=h) continue;
      const k=(y*w+x)*4;
      if(p[k+3]<230) continue;
      for(let ch=0;ch<3;ch++)ring[ch]+=p[k+ch]; count++;
    }
    const color=ring.map(s=>count?s/count:186);
    let covered=0;
    for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(h-1,cy+radius);y++)
    for(let x=Math.max(0,Math.floor(cx-radius));x<=Math.min(w-1,cx+radius);x++){
      const u=(x+.5-cx)/radius,v=(y+.5-cy)/radius,d=Math.hypot(u,v);
      if(d>1)continue;
      const k=4*(y*w+x);
      const striation=Math.cos(44*(u+.55*v)),light=10*striation-10*v+7*u+10*(1-d);
      const alpha=limit((1-d)*16,0,1);
      if(alpha===1)covered++;
      for(let ch=0;ch<3;ch++)p[k+ch]=p[k+ch]*(1-alpha)+alpha*(color[ch]+light);
      p[k+3]=p[k+3]*(1-alpha)+alpha*255;
    }
    return covered/(w*h);
  }
  function metrics(a,b){
    let s=0,maxDelta=0;
    for(let i=0;i<a.length;i+=4)for(let k=i;k<i+3;k++){
      const d=Math.abs(a[k]-b[k]); s+=d*d; maxDelta=Math.max(maxDelta,d);
    }
    return {psnr:s?10*Math.log10(255*255*3*(a.length/4)/s):Infinity,maxDelta};
  }
  async function protect(source, opts={}) {
    const {mode='subtle',strength=1,example=false,delta=null}=opts;
    const w=source.width,h=source.height;
    if(!w||!h||w*h>4194304||!Number.isFinite(strength)||strength<.5||strength>1.5)throw RangeError('Ongeldige afmetingen of sterkte.');
    const input=source.getContext('2d').getImageData(0,0,w,h);
    const snapshot=input.data.slice();
    let canvas=blank(w,h),coverage=0,focus=null,method=mode;
    if(mode==='seal')canvas=root.IGSeal.apply(source,strength);
    else {
      const p=input.data;
      if (mode==='subtle'||mode==='control') {
        if (example||delta) {
          const field=delta || await unpack(mode==='control'?'IG_CONTROL':'IG_SIGNAL');
          if(!(field instanceof Int8Array)||field.length!==3*w*h||(!delta&&(w!==1024||h!==1024)))throw Error('Het .rgb-bestand past niet bij deze foto.');
          for(let j=0,i=0;i<p.length;i+=4)for(let k=i;k<i+3;k++){
            const diff=field[j++]; if(Math.abs(diff)>16)throw Error('Het .rgb-signaal ligt buiten de toegestane marge.');
            p[k]+=strength*diff;
          }
          method=mode==='control'?'matched-control':'local-model';
        } else { texture(p,w,h,strength); method='procedural'; }
      } else if(mode==='veil'){
        focus=opts.focus || (example ? {x:.339,y:.552} : findFeature(source));
        if(![focus.x,focus.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)) throw RangeError('Kies een detail binnen de foto.');
        coverage=veil(p,w,h,focus,strength);
      } else if(mode!=='clean')throw Error('Onbekende modus.');
      canvas.getContext('2d').putImageData(input,0,0);
    }
    return {canvas,coverage,focus,method,...metrics(snapshot,canvas.getContext('2d').getImageData(0,0,w,h).data)};
  }
  root.ImageGuard=Object.freeze({protect,findFeature});
})(window);
