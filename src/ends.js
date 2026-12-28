// ImageGuard 0.8. MIT. Single-frame reflection at the tips of straight strokes.
// No reference coordinates, second input, labels or trained weights.
(function(root){
  'use strict';
  const tag=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),Symbol.toStringTag).get;
  function apply(frame,{cap=12}={}){
    const {width:w,height:h,data:src}=frame;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>4194304)
      throw RangeError('Expected dimensions 1–4096 and at most 4,194,304 pixels');
    if(!ArrayBuffer.isView(src)||!['Uint8Array','Uint8ClampedArray'].includes(tag.call(src))||
       src.length!==4*w*h||Object.prototype.toString.call(src.buffer)!=='[object ArrayBuffer]')
      throw TypeError('Expected non-shared 8-bit RGBA');
    if(!Number.isInteger(cap)||cap<0||cap>24)throw RangeError('Expected integer cap in [0,24]');
    const n=w*h,L=new Uint8Array(n),data=new Uint8ClampedArray(src);
    for(let i=0,k=0;i<n;i++,k+=4){
      if(src[k+3]!==255)throw RangeError('Flatten transparency first');
      L[i]=(54*src[k]+183*src[k+1]+19*src[k+2]+128)>>8;
    }
    const sites=[],taken=new Uint8Array(n);
    let eligible=0,changed=0,maxDelta=0,skipped=0;
    // Scan along both axes. A site must have strong opposite side edges,
    // a consistent narrow core, and two definite end boundaries.
    function scan(vertical){
      const U=vertical?w:h,V=vertical?h:w,du=vertical?1:w,dv=vertical?w:1;
      const runs=new Int8Array(U),start=new Uint16Array(U);
      for(let v=1;v<V;v++)for(let u=2;u<U-3;u++){
        const k=u*du+v*dv,edge=L[k]-L[k-du];
        let current=0;
        if(v<V-1&&Math.abs(edge)>=80){
          for(let a=1;a<=8&&u+a<U;a++){
            const jump=L[k+a*du]-L[k];
            if(Math.abs(jump)<=16)continue;
            if(a>=2&&Math.abs(jump)>=80&&jump*edge<0)current=edge>0?a:-a;
            break;
          }
        }
        const previous=runs[u];
        if(current===previous)continue;
        runs[u]=current;
        const first=start[u],length=v-first;
        start[u]=v;
        const thickness=Math.abs(previous);
        if(!previous||first<2||length<12||length>64||length<3*thickness)continue;
        const sign=Math.sign(previous),origin=first*dv+u*du;
        let good=true;
        for(let a=0;a<thickness;a++){
          const p=origin+a*du,q=p+dv*(length-1);
          if((L[p]-L[p-dv])*sign<70||(L[q]-L[q+dv])*sign<70){good=false;break;}
        }
        if(!good)continue;
        const reach=Math.min(24,Math.ceil(length*.75),u,U-u-thickness);
        const depth=Math.min(8,Math.ceil(length/4));
        if(reach<4)continue;
        // Reject distracting texture on the two flanks of the mid-shaft.
        const center=origin+dv*(length>>1),base=L[center-du];
        for(let a=1;a<=reach;a++){
          if(Math.abs(L[center-a*du]-base)>12||
             Math.abs(L[center+(thickness+a-1)*du]-base)>12){good=false;break;}
        }
        if(!good)continue;
        const site=vertical?{x:u,y:first,w:thickness,h:length,axis:'vertical'}:
          {x:first,y:u,w:length,h:thickness,axis:'horizontal'};
        let count=0;
        for(const tip of [0,length-depth])for(let row=tip;row<tip+depth;row++){
          const mid=origin+dv*row;
          for(let a=1;a<=reach;a++){
            const left=mid-a*du,right=mid+(thickness+a-1)*du;
            if(taken[left]||taken[right])continue;
            const p=4*left,q=4*right;
            const gap=Math.max(Math.abs(src[p]-src[q]),Math.abs(src[p+1]-src[q+1]),Math.abs(src[p+2]-src[q+2]));
            if(!gap)continue;
            eligible++;
            // Skip the entire pixel pair when even one channel would exceed
            // budget. Averaging the tuple and its reflection loses orientation.
            if(gap>2*cap){skipped++;continue;}
            let l=0,r=0;
            for(let c=0;c<3;c++){
              const x=src[p+c],y=src[q+c],m=(x+y+1)>>1;
              l=Math.max(l,Math.abs(m-x));r=Math.max(r,Math.abs(m-y));
              data[p+c]=m;data[q+c]=m;
            }
            count+=Number(l>0)+Number(r>0);
            maxDelta=Math.max(maxDelta,l,r);
            taken[left]=taken[right]=1;
          }
        }
        changed+=count;sites.push({...site,depth,reach,changed:count});
      }
    }
    scan(true);scan(false);
    return {width:w,height:h,data,sites,report:{eligible,skipped,changed,maxDelta}};
  }
  root.IGEnds=Object.freeze({apply});
})(typeof window==='undefined'?globalThis:window);
