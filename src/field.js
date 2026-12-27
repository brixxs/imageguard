// Brixxs ImageGuard · distributed local replacement. No dependencies.
(function(root){
  'use strict';
  function decode(canvas){
    const w=canvas.width,h=canvas.height;
    if(!w||!h||w*h>4194304||Math.max(w,h)>4096)throw RangeError('Unsupported size');
    const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
    for(let i=3;i<data.length;i+=4)if(data[i]!==255)throw RangeError('Opaque input required');
    return data;
  }
  function draw(data,w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    canvas.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
    return canvas;
  }

  // Site geometry is independent of the photograph. Each disk and all of
  // its boundary samples lie in one cell. No two cells share a pixel.
  function geometry(w,h){
    const radius=Math.min(9,Math.max(1,Math.round(Math.min(w,h)/256)));
    const pitch=2*radius+3, cols=Math.floor(w/pitch),rows=Math.floor(h/pitch);
    const x0=Math.floor((w-cols*pitch)/2)+radius+1;
    const y0=Math.floor((h-rows*pitch)/2)+radius+1;
    const disk=[];
    for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
      if(u*u+v*v>radius*radius)continue;
      // The first sample strictly outside each horizontal and vertical chord.
      const a=Math.floor(Math.sqrt(radius*radius-v*v))+1;
      const b=Math.floor(Math.sqrt(radius*radius-u*u))+1;
      disk.push({p:4*(v*w+u),l:4*(v*w-a),r:4*(v*w+a),t:4*(u-b*w),b:4*(u+b*w),
        fx:.5+u/(2*a),fy:.5+v/(2*b)});
    }
    return {radius,pitch,cols,rows,x0,y0,disk};
  }
  // Opposite boundary colors vote for a direction. A large discontinuity
  // receives less weight. Every destination is reconstructed independently.
  function estimate(src,k,d,out){
    const l=k+d.l,r=k+d.r,t=k+d.t,b=k+d.b;
    let dx=12,dy=12;
    for(let c=0;c<3;c++){
      dx+=Math.abs(src[l+c]-src[r+c]);
      dy+=Math.abs(src[t+c]-src[b+c]);
    }
    const a=dy/(dx+dy);
    for(let c=0;c<3;c++){
      const x=src[l+c]+(src[r+c]-src[l+c])*d.fx;
      const y=src[t+c]+(src[b+c]-src[t+c])*d.fy;
      out[c]=Math.round(x*a+y*(1-a));
    }
    return dx+dy-24;
  }
  function choose(src,w,g,mode,count){
    const candidates=[],v=[0,0,0];
    let seed=412207;
    for(let j=0;j<g.rows;j++)for(let i=0;i<g.cols;i++){
      const x=g.x0+i*g.pitch,y=g.y0+j*g.pitch,k=4*(y*w+x);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      // Rank is computed entirely from the rim. Only the eligibility bit
      // depends on the interior in the bounded arms.
      let score=0,eligible=true;
      for(const d of g.disk){
        score+=estimate(src,k,d,v);
        if(mode!=='full'){
          for(let c=0;c<3;c++)if(Math.abs(src[k+d.p+c]-v[c])>12){eligible=false;break;}
          if(!eligible)break;
        }
      }
      if(eligible)candidates.push({x,y,k,score:mode==='placebo'?seed:score});
    }
    candidates.sort((a,b)=>b.score-a.score||a.k-b.k);
    return {sites:candidates.slice(0,count),eligible:candidates.length};
  }
  function repair(src,g,sites){
    const out=src.slice(),v=[0,0,0];
    for(const {k} of sites)for(const d of g.disk){
      estimate(src,k,d,v);
      for(let c=0;c<3;c++)out[k+d.p+c]=v[c];
    }
    return out;
  }
  function apply(canvas,{mode='quiet',count=512}={}){
    if(!['quiet','full','placebo'].includes(mode)||!Number.isInteger(count)||count<=0||count>1024)
      throw RangeError('Invalid settings');
    const w=canvas.width,h=canvas.height,src=decode(canvas),g=geometry(w,h);
    const {sites,eligible}=choose(src,w,g,mode,count);
    if(!sites.length)throw RangeError('No eligible sites');
    const out=repair(src,g,sites);
    let changed=0,maxDelta=0,excluded=0;
    for(let k=0;k<src.length;k+=4){
      const delta=Math.max(Math.abs(src[k]-out[k]),Math.abs(src[k+1]-out[k+1]),Math.abs(src[k+2]-out[k+2]));
      if(delta)changed++;
      if(delta>maxDelta)maxDelta=delta;
    }
    // Reconstruct from an independent mutation, with fixed positions. Use
    // the disk equation here rather than the precomputed table of offsets.
    const r=g.radius;
    for(const {x,y} of sites)for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
      if(u*u+v*v>r*r)continue;
      const k=4*((y+v)*w+x+u);
      for(let c=0;c<3;c++)src[k+c]=255-src[k+c];
      excluded++;
    }
    const audit=repair(src,g,sites);
    const verified=excluded===sites.length*g.disk.length && (mode==='full'||maxDelta<=12)
      && out.every((value,i)=>value===audit[i]);
    return {canvas:draw(out,w,h),count:sites.length,excluded,changed,maxDelta,verified,
      radius:r,pitch:g.pitch,eligible,centers:sites.map(({x,y})=>[x,y])};
  }
  root.IGField=Object.freeze({apply});
})(window);
