/* ImageGuard · propagate a fixed private region through a declared raster
   pipeline, then fill its entire union from the remaining pixels alone. */
(function(root) {
  'use strict';
  function dimensions(width, height) {
    if (![width,height].every(x => Number.isInteger(x) && x >= 1 && x <= 16384) ||
        width * height > 16777216) throw RangeError('Invalid raster size');
  }
  function box(x, y, right, bottom) {
    return {x, y, width:right-x, height:bottom-y};
  }

  // Return conservative half-open output intervals. For bilinear sampling,
  // an affected source cell can reach half a cell beyond either boundary.
  function axis(a, length, from, to, op) {
    const b = a + length;
    let lo, hi;
    if (op.type === 'resize') {
      if (from === to) return [a,b];
      lo = Math.floor((a-.5)*to/from);
      hi = Math.ceil((b+.5)*to/from);
    } else if (op.type === 'jpeg' && op.grid === 'aligned') {
      lo = Math.floor(a/16)*16 - 1;
      hi = Math.ceil(b/16)*16 + 1;
    } else if (op.type === 'jpeg' && op.grid === 'unknown') {
      // The union over all 16 possible origins per axis, including chroma.
      lo = a - 16;
      hi = b + 16;
    } else {
      throw RangeError('Specify a bilinear resize or JPEG with aligned or unknown grid');
    }
    return [Math.max(0,lo), Math.min(to,hi)];
  }

  function plan(width, height, {boxes, sourceWidth=width, sourceHeight=height, steps}) {
    dimensions(width,height);
    if (width*height > 4194304 || width>4096 || height>4096)
      throw RangeError('Maximum output size is 4096 per side and 4,194,304 pixels');
    let w=sourceWidth, h=sourceHeight;
    dimensions(w,h);
    if (!Array.isArray(boxes) || !boxes.length || boxes.length>128)
      throw RangeError('Select 1 to 128 fixed regions');
    if (!Array.isArray(steps) || steps.length>16)
      throw RangeError('Supply up to 16 processing steps, or [] for native data');
    let regions = Array.from(boxes, ({x,y,width:dx,height:dy}) => {
      if (![x,y,dx,dy].every(Number.isInteger) || x<0 || y<0 ||
          dx<1 || dy<1 || x+dx>w || y+dy>h) throw RangeError('Invalid source box');
      return {x,y,width:dx,height:dy};
    });
    for (const step of steps) {
      const u = step.type==='resize' ? step.width : w;
      const v = step.type==='resize' ? step.height : h;
      dimensions(u,v);
      regions = regions.map(r => {
        const [x,x1] = axis(r.x,r.width,w,u,step);
        const [y,y1] = axis(r.y,r.height,h,v,step);
        return box(x,y,x1,y1);
      });
      w=u; h=v;
    }
    if (w!==width || h!==height) throw RangeError('Pipeline does not end at decoded size');
    return regions;
  }

  // Breadth-first distance layers seed a harmonic extension. Only neighbours
  // on earlier layers can contribute to a seed. Smoothing then operates on
  // that fully seeded image. No hidden RGB enters either calculation.
  function repair(w,h,data,mask,count) {
    const queue = new Uint32Array(count);
    let tail=0;
    for (let p=0; p<mask.length; p++) {
      if (mask[p] && ((p%w && !mask[p-1]) || (p%w<w-1 && !mask[p+1]) ||
          (p>=w && !mask[p-w]) || (p<mask.length-w && !mask[p+w]))) {
        queue[tail++]=p; mask[p]=2;
      }
    }
    let head=0;
    while (head<tail) {
      const stop=tail;
      for (let i=head; i<stop; i++) {
        const p=queue[i], k=p*4;
        let r=0, g=0, b=0, n=0;
        function take(q) {
          if (mask[q]===1) {
            queue[tail++]=q; mask[q]=2;
          } else if (!mask[q]) {
            r+=data[q*4]; g+=data[q*4+1]; b+=data[q*4+2]; n++;
          }
        }
        if (p%w) take(p-1);
        if (p%w<w-1) take(p+1);
        if (p>=w) take(p-w);
        if (p<mask.length-w) take(p+w);
        data[k]=r/n; data[k+1]=g/n; data[k+2]=b/n;
      }
      while (head<stop) mask[queue[head++]]=0;
    }
    if (tail!==count) throw RangeError('Leave some surrounding pixels available');
    // Alternate sweep direction. A fixed iteration count avoids any
    // dependence on the original detail and bounds the cost of large areas.
    for (let pass=0;pass<16;pass++) {
      for (let i=0;i<tail;i++) {
        const p=queue[pass%2 ? tail-1-i : i], k=p*4;
        const l=p%w?k-4:k, r=p%w<w-1?k+4:k;
        const u=p>=w?k-w*4:k, d=p<mask.length-w?k+w*4:k;
        for (let c=0;c<3;c++)
          data[k+c]=(data[l+c]+data[r+c]+data[u+c]+data[d+c])/4;
      }
    }
    return queue;
  }

  function apply({width,height,data}, options) {
    const boxes = plan(width,height,options);
    if (!ArrayBuffer.isView(data) || !(data instanceof Uint8ClampedArray || data instanceof Uint8Array) ||
        !(data.buffer instanceof ArrayBuffer) || data.byteLength !== width*height*4)
      throw TypeError('Expected unshared RGBA bytes');
    const out = new Uint8ClampedArray(data);
    for (let i=3;i<out.length;i+=4)
      if (out[i]!==255) throw RangeError('Flatten transparency before processing');
    const mask = new Uint8Array(width*height);
    for (const r of boxes)
      for (let y=r.y;y<r.y+r.height;y++)
        mask.fill(1,y*width+r.x,y*width+r.x+r.width);
    let excluded=0;
    for (let p=0;p<mask.length;p++) if (mask[p]) {
      out[4*p]=out[4*p+1]=out[4*p+2]=0;
      excluded++;
    }
    const queue=repair(width,height,out,mask,excluded);
    // Private diagnostic only. Never embed it in the public artifact.
    let changed=0;
    for (const p of queue) {
      const k=p*4;
      if (data[k]!==out[k] || data[k+1]!==out[k+1] || data[k+2]!==out[k+2]) changed++;
    }
    return {width,height,data:out,boxes,report:{excluded,changed}};
  }
  root.IGHalo=Object.freeze({plan,apply});
})(window);
