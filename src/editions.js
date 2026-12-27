/* Brixxs ImageGuard · edition patterns. A seed selects a family of sixteen
   marks. They are reproducible, removable and forgeable. No authentication. */
(function (global) {
  'use strict';
  const N = 64, P = 5, SIDE = N * P, COUNT = 16;
  function makeSeed() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function bank(seed) {
    if (typeof seed !== 'string' || !/^[0-9a-f]{32}$/.test(seed)) throw Error('Invalid seed');
    // xorshift128 for reproducibility. Never used for security.
    let [a,b,c,d] = seed.match(/.{8}/g).map(x => parseInt(x, 16));
    if (!(a|b|c|d)) d = 1;
    function next() {
      const t = a ^ (a << 11);
      a = b; b = c; c = d;
      d = d ^ (d >>> 19) ^ t ^ (t >>> 8);
      return d >>> 0;
    }
    for (let i=0; i<32; i++) next();
    const out = Array.from({length:COUNT}, () => new Int8Array(N*N));
    // Permute columns and multiply by shared random signs. In every complete
    // 4 x 4 block, each pair of Walsh rows has dot product zero before rendering.
    for (let y=0; y<N; y+=4) for (let x=0; x<N; x+=4) {
      const perm = Array.from({length:COUNT}, (_,i) => i);
      for (let i=COUNT-1; i>0; i--) {
        const j = Math.floor(next() / 4294967296 * (i+1));
        [perm[i],perm[j]] = [perm[j],perm[i]];
      }
      for (let i=0; i<COUNT; i++) {
        const cell = (y+(i>>2))*N+x+(i&3), sign = next() >>> 31 ? 1 : -1;
        for (let s=0; s<COUNT; s++) {
          const bit = (0x6996 >>> (s & perm[i])) & 1;
          out[s][cell] = bit ? -sign : sign;
        }
      }
    }
    return out;
  }

  function axis(n) {
    return Array.from({length:n}, (_,i) => {
      const t = Math.max(0, Math.min(N-1, (i+0.5)*N/n-0.5));
      const j = Math.min(N-2, Math.floor(t)), f = t-j;
      return {j, w:f*f*(3-2*f)};
    });
  }
  function blank(w,h) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas;
  }
  function mark(source, seed, slot) {
    if (!Number.isInteger(slot) || slot<0 || slot>=COUNT) throw Error('Invalid edition');
    const {width:w, height:h} = source, pattern = bank(seed)[slot];
    const c=blank(w,h), ctx=c.getContext('2d');
    ctx.drawImage(source,0,0);
    const im=ctx.getImageData(0,0,w,h), data=im.data;
    const ax=axis(w), ay=axis(h), line=new Float32Array(N);
    for (let y=0,k=0; y<h; y++) {
      const row=ay[y].j*N, v=ay[y].w;
      for (let j=0; j<N; j++) line[j]=(1-v)*pattern[row+j]+v*pattern[row+N+j];
      for (let x=0; x<w; x++, k+=4) {
        if (data[k+3]!==255) continue;
        const {j,w:u}=ax[x];
        const delta=Math.round(3*((1-u)*line[j]+u*line[j+1]));
        for (let t=0; t<3; t++) data[k+t]+=delta;
      }
    }
    ctx.putImageData(im,0,0);
    return c;
  }

  function residual(canvas) {
    const ctx = blank(SIDE,SIDE).getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,SIDE,SIDE);
    const rgba=ctx.getImageData(0,0,SIDE,SIDE).data;
    const light=new Float32Array(SIDE*SIDE), r=new Float32Array(light.length);
    for (let k=0,i=0; k<light.length; k++,i+=4) {
      light[k]=(rgba[i]*0.21+rgba[i+1]*0.72+rgba[i+2]*0.07)*rgba[i+3]/255;
    }
    const d=P*SIDE;
    for (let y=P; y<SIDE-P; y++) for (let x=P; x<SIDE-P; x++) {
      const k=y*SIDE+x;
      const smooth=0.18*(light[k-P]+light[k+P]+light[k-d]+light[k+d])+
        0.07*(light[k-d-P]+light[k-d+P]+light[k+d-P]+light[k+d+P]);
      r[k]=Math.max(-2,Math.min(2,light[k]-smooth));
    }
    return r;
  }

  // Pick a pose and row on alternating *whole blocks*. Fix both before
  // checking the unused blocks against every row, including the runner-up.
  function detect(canvas,seed) {
    const r=residual(canvas), patterns=bank(seed);
    const sums=new Float64Array(COUNT);
    function vote(dx,dy,drift,fold) {
      sums.fill(0);
      let norm=0;
      for (let y=4; y<N-4; y++) {
        const yy=P*y+2+dy+Math.round(drift*((2*y+1)/N-1));
        for (let x=4; x<N-4; x++) {
          if ((((x>>2)^(y>>2))&1)!==fold) continue;
          const xx=P*x+2+dx+Math.round(drift*((2*x+1)/N-1));
          const z=r[yy*SIDE+xx], i=y*N+x;
          norm+=z*z;
          for (let s=0; s<COUNT; s++) sums[s]+=z*patterns[s][i];
        }
      }
      for (let s=0; s<COUNT; s++) sums[s]/=Math.sqrt(Math.max(1,norm));
    }
    let peak=-Infinity, best, pose;
    for (const drift of [0,-2,2,-4,4,-6,6,-8,8]) {
      for (let dx=-4; dx<=4; dx++) for (let dy=-4; dy<=4; dy++) {
        vote(dx,dy,drift,0);
        for (let s=0; s<COUNT; s++) if (sums[s]>peak) {
          peak=sums[s]; best=s; pose={dx,dy,drift};
        }
      }
    }
    vote(pose.dx,pose.dy,pose.drift,1);
    const score=sums[best], margin=score-Math.max(...sums.filter((_,s)=>s!==best));
    return {slot:peak>=6 && score>=5 && margin>=2 ? best : null, peak, score, margin, pose};
  }
  global.IGEditions=Object.freeze({makeSeed,bank,mark,detect});
})(window);
