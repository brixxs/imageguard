/* ImageGuard preview renderer. No server, recipient ID or hidden instructions. */
(function(root){
  'use strict';
  function draw(original,data){
    const c=document.createElement('canvas');
    c.width=original.width;c.height=original.height;
    c.getContext('2d').putImageData(new ImageData(data,c.width,c.height),0,0);
    return c;
  }
  function pixels(c){
    if(!c.width || !c.height || c.width*c.height>4194304)throw RangeError('Image exceeds working size');
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  }
  // Withhold fine contrast while retaining the mean on each small patch.
  // A 2x2 checkerboard component can be removed without changing row/column sums.
  // At the next scales, shift only the common brightness of each sample.
  function micro(original){
    const w=original.width,h=original.height,src=pixels(original),out=src.slice();
    let eligible=0, collapsed=0, changed=0;
    for(let y=0;y+1<h;y+=2)for(let x=0;x+1<w;x+=2){
      const k=(y*w+x)*4, q=[k,k+4,k+4*w,k+4*w+4];
      if(q.some(i=>src[i+3]!==255))continue;
      eligible++;
      let ok=true; const correction=[];
      for(let c=0;c<3;c++){
        const [a,b,d,e]=q.map(i=>src[i+c]);
        const t=Math.floor((a-b-d+e+2)/4);
        correction.push(t);
        if(Math.abs(t)>3 || Math.min(a-t,b+t,d+t,e-t)<0 ||
           Math.max(a-t,b+t,d+t,e-t)>255)ok=false;
      }
      if(!ok) continue;
      collapsed++;
      for(let c=0;c<3;c++){
        const t=correction[c];
        out[q[0]+c]-=t;out[q[1]+c]+=t;out[q[2]+c]+=t;out[q[3]+c]-=t;
      }
    }
    const luma=new Float32Array(w*h), light=new Float32Array(w*h);
    for(let k=0,i=0;k<out.length;k+=4,i++) luma[i]=(out[k]*54+out[k+1]*183+out[k+2]*19)/256;
    // Snap weak high-frequency residuals to a common value at more than one
    // display scale. Strong curves and edges keep at least part of the detail.
    for(const step of [1,3,7]){
      for(let y=step;y<h-step;y++)for(let x=step;x<w-step;x++){
        const i=y*w+x;
        const center=luma[i],dx=step,dy=w*step;
        const a=(luma[i-dx]+luma[i+dx])*.5,b=(luma[i-dy]+luma[i+dy])*.5;
        const mean=(a+b)*.5,contrast=Math.abs(center-mean);
        const agreement=1/(1+Math.abs(a-b)*.12);
        light[i]+=(mean-center)*Math.min(1,2.1/(contrast+.01))*agreement*(step===1?1:.65);
      }
    }
    for(let i=0,k=0;i<light.length;i++,k+=4){
      if(src[k+3]!==255)continue;
      const delta=Math.max(-3,Math.min(3,Math.round(light[i])));
      let diff=false;
      for(let c=k;c<k+3;c++){
        out[c]=Math.max(src[c]-4,Math.min(src[c]+4,out[c]+delta));
        diff ||= out[c]!==src[c];
      }
      if(diff)changed++;
    }
    return {canvas:draw(original,out),eligible,collapsed,changed};
  }

  // Erase first, synthesize second. All boundary observations lie outside the
  // excluded circle. No original pixel, mean, texture or alpha inside it may
  // influence the reconstruction. Coordinates refer to the decoded working canvas.
  function withhold(original,point){
    const w=original.width,h=original.height;
    const {x,y,radius,texture=false}=point;
    if(![x,y,radius].every(Number.isFinite) || !(x>=0&&x<=1&&y>=0&&y<=1&&radius>0&&radius<=.45))
      throw RangeError('Invalid circular region');
    const cx=x*w,cy=y*h,r=radius*Math.min(w,h), out=pixels(original);
    const dist=(u,v)=>Math.hypot(u+.5-cx,v+.5-cy);
    const inner=[],ring=[];
    const pad=Math.max(2,r*.05),span=r+pad+2;
    const left=Math.max(0,Math.floor(cx-span)),right=Math.min(w-1,Math.ceil(cx+span));
    const top=Math.max(0,Math.floor(cy-span)),bottom=Math.min(h-1,Math.ceil(cy+span));
    for(let v=top;v<=bottom;v++)for(let u=left;u<=right;u++){
      const d=dist(u,v),k=4*(u+v*w);
      if(d<=r){out[k]=out[k+1]=out[k+2]=0;out[k+3]=255;inner.push([u,v,k,d]);}
      else if(d<=r+pad && out[k+3]===255)ring.push([u,v,k,d]);
    }
    if(!ring.length||!inner.length)throw Error('Choose a larger solid area');
    const mid=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
    const base=[0,1,2].map(c=>mid(ring.map(q=>out[q[2]+c])));
    // Interpolate colors from robust sector estimates. The median resists
    // isolated highlights and retains a continuous-looking substrate.
    const n=48,sector=(u,v)=>((Math.atan2(v+.5-cy,u+.5-cx)/Math.PI+1)*n/2)%n;
    const groups=Array.from({length:n},()=>[]);
    for(const [u,v,k] of ring)groups[Math.floor(sector(u,v))].push(k);
    const paint=groups.map(g=>g.length?[0,1,2].map(c=>mid(g.map(k=>out[k+c]))):base);
    let shift=null;
    if(texture){
      // Estimate a translation of the surrounding material with the best
      // *two-sided* agreement. Each side can then extend toward the center.
      const error=(u,v,dx,dy)=>{
        const a=u+dx,b=v+dy;
        if(a<0||a>=w||b<0||b>=h||dist(a,b)<=r)return null;
        const k=4*(u+v*w),j=4*(a+b*w);
        return Math.abs(out[k]-out[j])+Math.abs(out[k+1]-out[j+1])+Math.abs(out[k+2]-out[j+2]);
      };
      let best=Infinity;
      const limit=Math.max(4,Math.min(42,Math.round(.38*r)));
      for(let dy=0;dy<=limit;dy++)for(let dx=-limit;dx<=limit;dx++){
        const len=Math.hypot(dx,dy);
        if(len<5||len>limit)continue;
        let err=0,count=0;
        for(let i=0;i<ring.length;i+=Math.max(1,Math.floor(ring.length/160))){
          const [u,v]=ring[i];
          const s=(u-cx)*dx+(v-cy)*dy>=0?1:-1;
          const e=error(u,v,s*dx,s*dy);
          if(e!=null){err+=Math.min(180,e);count++;}
        }
        const cost=err/Math.max(1,count)+.09*len;
        if(count>60 && cost<best){best=cost;shift=[dx,dy];}
      }
    }
    for(const [u,v,k,d] of inner){
      const f=sector(u,v),a=Math.floor(f),b=(a+1)%n,t=f-a;
      const weight=(d/r)**2;
      for(let c=0;c<3;c++)out[k+c]=base[c]*(1-weight)+weight*((1-t)*paint[a][c]+t*paint[b][c]);
      if(shift){
        const [dx,dy]=shift,sign=(u-cx)*dx+(v-cy)*dy>=0?1:-1;
        let m=u,l=v;
        do{m+=sign*dx;l+=sign*dy;}while(dist(m,l)<=r);
        if(m>=0&&m<w&&l>=0&&l<h){
          const j=(m+l*w)*4;
          if(out[j+3]===255)for(let c=0;c<3;c++)out[k+c]=out[j+c];
        }
      }
    }
    return {canvas:draw(original,out),excluded:inner.length,shift};
  }
  root.IGPrevent=Object.freeze({micro,withhold});
})(window);
