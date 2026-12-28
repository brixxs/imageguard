// ImageGuard 0.7 • automatic contour selection on a fixed, untouched grid.
// MIT. The input is an opaque 8-bit RGBA raster in display orientation.
(function(root){
  'use strict';
  const byteTag=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),Symbol.toStringTag).get;
  function validate(frame){
    const {width:w,height:h,data}=frame;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>4194304)
      throw RangeError('Expected dimensions 1–4096 and at most 4,194,304 pixels');
    if(!ArrayBuffer.isView(data)||!['Uint8Array','Uint8ClampedArray'].includes(byteTag.call(data))||data.length!==4*w*h)
      throw TypeError('Expected width × height × 4 bytes in RGBA order');
    for(let i=3;i<data.length;i+=4)if(data[i]!==255)throw RangeError('Flatten transparency first');
  }
  const pitch=14, radius=4;
  const light=(a,i)=>(54*a[i]+183*a[i+1]+19*a[i+2]+128)>>8;
  function anchors({width:w,height:h,data}){
    const stride=(w+1)>>1,L=new Uint8Array(stride*((h+1)>>1));
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)L[(y>>1)*stride+(x>>1)]=light(data,(y*w+x)*4);
    return {L,stride};
  }

  // At two spatial scales estimate how much gradient energy turns across a
  // neighbourhood. A straight edge gives a nearly rank-one structure tensor.
  function corner(L,s,k){
    let xx=0,yy=0,xy=0,inner=0,lo=255,hi=0;
    for(let ring=0;ring<=2;ring++){
      for(let v=-ring;v<=ring;v++)for(let u=-ring;u<=ring;u++){
        if(Math.max(Math.abs(v),Math.abs(u))!==ring)continue;
        const p=k+v*s+u;
        const dx=L[p+1]-L[p-1],dy=L[p+s]-L[p-s];
        xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;
        if(ring<2){lo=Math.min(lo,L[p]);hi=Math.max(hi,L[p]);}
      }
      if(ring===1){
        if(hi-lo<18)return 0;
        inner=curvature(xx,xy,yy,9);
      }
    }
    const outer=curvature(xx,xy,yy,25);
    return Math.sqrt(inner*outer);
  }
  function curvature(xx,xy,yy,n){
    const trace=xx+yy;
    // 4 det / trace² is 0 for parallel gradients and 1 for balanced axes.
    const twoAxes=4*Math.max(0,xx*yy-xy*xy)/(trace*trace+1);
    const strength=trace/(trace+900*n);
    return strength*(0.025+twoAxes);
  }
  function pool(w,h,{L,stride:s}){
    const list=[];
    // The local search moves at most two pixels per axis. The nearest
    // possible centers are ten pixels apart. No disks overlap.
    for(let y=8;y+8<h;y+=pitch)for(let x=8;x+8<w;x+=pitch){
      let best=0,bx,by;
      for(let v=-2;v<=2;v+=2)for(let u=-2;u<=2;u+=2){
        const k=((y+v)>>1)*s+((x+u)>>1);
        const score=corner(L,s,k);
        if(score>best){best=score;bx=x+u;by=y+v;}
      }
      if(best>0)list.push({x:bx,y:by,r:radius,score:Math.round(best*1e8)/1e8});
    }
    return list.sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x);
  }
  function candidates(frame){
    validate(frame);
    return pool(frame.width,frame.height,anchors(frame));
  }
  function shuffle(list,seed){
    // Reproducible control. The seed has no secrecy requirement.
    let z=seed;
    for(let i=list.length-1;i>0;i--){
      const n=i+1,limit=Math.floor(4294967296/n)*n;
      do {z=(Math.imul(z,1664525)+1013904223)>>>0;} while(z>=limit);
      const j=z%n;
      [list[i],list[j]]=[list[j],list[i]];
    }
  }

  function apply(frame,{count=256,cap=5,mode='shape',seed=71029}={}){
    validate(frame);
    if(!['shape','random'].includes(mode))throw TypeError('Expected shape or random');
    if(!Number.isInteger(count)||count<1||count>1024||!Number.isInteger(cap)||cap<0||cap>12||
       !Number.isInteger(seed)||seed<0||seed>4294967295)throw RangeError('Invalid count, cap or seed');
    const {width:w,height:h,data:src}=frame;
    const g=anchors(frame),{L,stride:s}=g;
    const list=pool(w,h,g);
    if(mode==='random')shuffle(list,seed);
    const sites=list.slice(0,count);
    const data=new Uint8ClampedArray(src);
    let selected=0,changed=0,maxDelta=0;
    for(const site of sites){
      for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
        if(u*u+v*v>radius*radius)continue;
        const x=site.x+u,y=site.y+v;
        if(!((x|y)&1))continue;
        const k=(y>>1)*s+(x>>1),a=L[k],b=L[k+(x&1)],c=L[k+(y&1)*s],d=L[k+(x&1)+(y&1)*s];
        const span=Math.max(a,b,c,d)-Math.min(a,b,c,d);
        const budget=Math.min(cap,Math.floor(span/10));
        if(!budget)continue;
        selected++;
        const p=4*(y*w+x),rgb=light(src,p);
        const pred=(a+b+c+d+2)>>2,step=2*budget+1;
        const rounded=pred+step*Math.round((rgb-pred)/step);
        // Keep differences between channels exact. Gamut limits use only
        // chroma plus the current Y, so clipping is idempotent as well.
        const delta=Math.max(-Math.min(src[p],src[p+1],src[p+2]),
          Math.min(255-Math.max(src[p],src[p+1],src[p+2]),rounded-rgb));
        if(!delta)continue;
        changed++;maxDelta=Math.max(maxDelta,Math.abs(delta));
        for(let j=p;j<p+3;j++)data[j]+=delta;
      }
    }
    return {width:w,height:h,data,sites,report:{changed,maxDelta,selected,eligible:list.length}};
  }
  root.IGAuto=Object.freeze({apply,candidates});
})(typeof window==='undefined'?globalThis:window);
