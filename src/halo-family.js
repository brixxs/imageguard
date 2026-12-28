/* ImageGuard optional family audit. A probe returns a decoded frame after
   one aligned JPEG. Only the final PNG pixels are for publication. */
(function(root) {
  'use strict';
  function intersects(a,b) {
    return a.x < b.x+b.width && b.x < a.x+a.width &&
           a.y < b.y+b.height && b.y < a.y+a.height;
  }

  function schedule(width,height,boxes,levels) {
    if (!Number.isInteger(levels) || levels<2 || levels>16) throw RangeError('Choose 2 to 16 states per mark');
    const regions=root.IGHalo.plan(width,height,{boxes,steps:[{type:'jpeg',grid:'aligned'}]});
    const colors=[];
    for (let i=0;i<regions.length;i++) {
      const used=new Set();
      for (let j=0;j<i;j++) if (intersects(regions[i],regions[j])) used.add(colors[j]);
      let c=0;
      while (used.has(c)) c++;
      colors.push(c);
    }
    const probes=levels**(Math.max(...colors)+1);
    if (probes>4096) throw RangeError('Too many overlapping choices to audit');
    const rows=Array.from({length:probes},(_,k)=>colors.map(c=>Math.floor(k/levels**c)%levels));
    return {regions,colors,rows};
  }

  // A full final comparison is mandatory even if the caller's locality
  // assumption turns out to be wrong. No automatic growth on mismatch.
  async function compile({width,height,boxes,levels}, render) {
    const {regions,colors,rows}=schedule(width,height,boxes,levels);
    const n=width*height, area=new Uint8Array(n), core=new Uint8Array(n);
    function paint(mask,b) {
      for (let y=b.y; y<b.y+b.height; y++) mask.fill(1,y*width+b.x,y*width+b.x+b.width);
    }
    for (const b of boxes) paint(core,b);
    for (const b of regions) paint(area,b);
    const mask=core.slice();
    function pixels(frame) {
      const x=frame.data;
      if (frame.width!==width || frame.height!==height || !ArrayBuffer.isView(x) ||
          !(x instanceof Uint8Array || x instanceof Uint8ClampedArray) ||
          !(x.buffer instanceof ArrayBuffer) || x.byteLength!==4*n)
        throw TypeError('Expected aligned unshared 8-bit frames');
      for (let k=3;k<x.length;k+=4) if (x[k]!==255) throw RangeError('Expected opaque frames');
      return x;
    }
    const reference=new Uint8ClampedArray(pixels(await render(rows[0])));
    function differs(d,k) {
      return reference[k]!==d[k] || reference[k+1]!==d[k+1] || reference[k+2]!==d[k+2];
    }
    for (const row of rows.slice(1)) {
      const d=pixels(await render(row));
      for (let i=0;i<n;i++) if (!mask[i] && differs(d,4*i)) {
        if (!area[i]) throw RangeError('Probe changed pixels outside the predicted footprint');
        mask[i]=1;
      }
    }
    const base=root.IGHalo.apply({width,height,data:reference},{boxes:regions,steps:[]});
    const output=base.data;
    let excluded=0;
    for (let i=0;i<n;i++) {
      if (mask[i]) excluded++;
      else for (let c=4*i;c<4*i+3;c++) output[c]=reference[c];
    }
    return {
      report:{probes:rows.length, colors, excluded, conservative:base.report.excluded},
      // Expose an independent mask for private inspection only.
      mask:mask.slice(),
      check(frame) {
        const d=pixels(frame);
        for (let i=0;i<n;i++) if (!mask[i] && differs(d,4*i)) return {ok:false};
        return {ok:true,width,height,data:output.slice()};
      }
    };
  }
  root.IGHaloFamily=Object.freeze({schedule,compile});
})(window);
