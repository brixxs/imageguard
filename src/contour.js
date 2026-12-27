/* A local, many-to-one approximation of selected contours. MIT.
 * Input and boxes use the same decoded, opaque pixel grid. Only whole
 * 4 x 4 cells inside a box participate. No model or network dependency.
 */
(function(root){
  'use strict';
  const limits=Object.freeze({fine:5,medium:12,strong:32,open:255});
  const luminance=(rgb,p)=>(54*rgb[p]+183*rgb[p+1]+19*rgb[p+2])/256;
  // Coordinates -3,-1,1,3 center the regressors and keep all sums dyadic.
  const X=Array.from({length:16},(_,i)=>2*(i%4)-3);
  const Y=Array.from({length:16},(_,i)=>2*Math.floor(i/4)-3);
  function cell(src,out,k,stride,limit){
    let s=0,h=0,v=0;
    for(let i=0;i<16;i++){
      const p=k+4*(i%4)+stride*Math.floor(i/4);
      const z=luminance(src,p);
      s+=z;h+=z*X[i];v+=z*Y[i];
    }
    // Budget depends only on the two first moments. Texture in flat areas
    // receives a smaller change. The open control discards all residuals.
    const cap=limit===255?255:Math.min(limit,1+Math.floor((Math.abs(h)+Math.abs(v))/96));
    const step=2*cap+1;
    for(let i=0;i<16;i++){
      const p=k+4*(i%4)+stride*Math.floor(i/4);
      const z=Math.round(luminance(src,p));
      const pred=Math.round(Math.max(0,Math.min(255,(5*s+h*X[i]+v*Y[i])/80)));
      const level=limit===255?pred:pred+step*Math.round((z-pred)/step);
      // All channels move together. The feasible range depends on chroma.
      const shift=Math.max(-Math.min(src[p],src[p+1],src[p+2]),
        Math.min(255-Math.max(src[p],src[p+1],src[p+2]),Math.round(level-z)));
      for(let j=0;j<3;j++)out[p+j]=src[p+j]+shift;
      out[p+3]=255;
    }
  }
  function apply(original,{mode='medium',boxes=[]}={}){
    const w=original.width,h=original.height;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4194304)throw RangeError('Bad canvas size');
    if(!Object.hasOwn(limits,mode)||!Array.isArray(boxes)||boxes.length>1024)throw TypeError('Invalid contour settings');
    const src=original.getContext('2d').getImageData(0,0,w,h).data;
    for(let j=3;j<src.length;j+=4)if(src[j]!==255)throw RangeError('Flatten transparency first');
    const out=src.slice(),width=Math.floor(w/4),flags=new Uint8Array(width*Math.floor(h/4));
    let blocks=0,changed=0,maxDelta=0;
    for(const box of boxes){
      if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)throw RangeError('Invalid box');
      const [x,y,a,b]=box;
      const right=Math.floor(Math.min(w,x+a)/4),bottom=Math.floor(Math.min(h,y+b)/4);
      for(let r=Math.max(0,Math.ceil(y/4));r<bottom;r++)for(let c=Math.max(0,Math.ceil(x/4));c<right;c++){
        if(flags[r*width+c])continue;
        flags[r*width+c]=1;blocks++;
        cell(src,out,16*(r*w+c),w*4,limits[mode]);
      }
    }
    for(let p=0;p<src.length;p+=4){
      const d=Math.abs(src[p]-out[p]);
      if(d)changed++;
      if(d>maxDelta)maxDelta=d;
    }
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    canvas.getContext('2d').putImageData(new ImageData(out,w,h),0,0);
    return {canvas,changed,selected:blocks*16,blocks,maxDelta};
  }
  root.IGContour=Object.freeze({apply,limits,cell,luminance});
})(typeof window==='undefined'?globalThis:window);
