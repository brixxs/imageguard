/* A fixed set of alternative designs is required. Withhold their common
   core selection. On the outer fringe, minimize the worst channel error
   over the supplied designs. A mismatch beyond the planned region vetoes
   publication. The declared pipeline must return to the source geometry. */
(function(root) {
  'use strict';
  function apply(frames, options) {
    if (!Array.isArray(frames) || frames.length<2 || frames.length>16)
      throw RangeError('Provide two to sixteen variants');
    const {width,height}=frames[0], {boxes}=options;
    const support=root.IGHalo.plan(width,height,options);
    root.IGHalo.plan(width,height,{boxes,steps:[]});
    if ((options.sourceWidth??width)!==width || (options.sourceHeight??height)!==height)
      throw RangeError('Use the same source and final geometry');
    for (const f of frames) {
      const d=f.data;
      if (f.width!==width || f.height!==height || !ArrayBuffer.isView(d) ||
          !(d instanceof Uint8Array || d instanceof Uint8ClampedArray) ||
          !(d.buffer instanceof ArrayBuffer) || d.byteLength!==4*width*height)
        throw TypeError('Expected aligned unshared 8-bit frames');
    }
    const mask=new Uint8Array(width*height);
    function fill(boxes,value) {
      for (const b of boxes) for (let y=b.y;y<b.y+b.height;y++)
        mask.fill(value,y*width+b.x,y*width+b.x+b.width);
    }
    fill(support,1); fill(boxes,2);
    const data=new Uint8ClampedArray(4*width*height);
    let fringeCap=0, outside=0, varying=0;
    for (let p=0;p<mask.length;p++) {
      const k=4*p;
      for (const f of frames) if (f.data[k+3]!==255) throw RangeError('Flatten transparency first');
      data[k+3]=255;
      if (mask[p]===2) continue;
      let spread=0;
      for (let j=k;j<k+3;j++) {
        let lo=255,hi=0;
        for (const f of frames) {
          lo=Math.min(lo,f.data[j]); hi=Math.max(hi,f.data[j]);
        }
        data[j]=(lo+hi)>>1;
        spread=Math.max(spread,hi-lo);
      }
      if (!spread) continue;
      if (!mask[p]) outside++;
      else {varying++; fringeCap=Math.max(fringeCap,Math.ceil(spread/2));}
    }
    if (outside) return {ok:false, report:{outside}};
    const edited=root.IGHalo.apply({width,height,data},{boxes,steps:[]});
    let changed=0;
    for (let k=0;k<data.length;k+=4)
      if (edited.data[k]!==frames[0].data[k] || edited.data[k+1]!==frames[0].data[k+1] ||
          edited.data[k+2]!==frames[0].data[k+2]) changed++;
    return {ok:true,width,height,data:edited.data,
      report:{excluded:edited.report.excluded,changed,fringeCap,varying,outside}};
  }
  root.IGConsensus=Object.freeze({apply});
})(window);
