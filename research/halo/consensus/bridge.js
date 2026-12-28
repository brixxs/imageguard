/* Experimental fill for narrow marks. Read only the common preview outside
   every private rectangle. Leave ambiguous geometry to the standard fill. */
(function(root) {
  'use strict';
  function apply(frames, options) {
    const preview=root.IGConsensus.apply(frames,options);
    if(!preview.ok)return preview;
    const {width,height,data}=preview, {boxes}=options;
    const occupancy=new Uint8Array(width*height);
    for(const {x,y,width:w,height:h} of boxes)
      for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)occupancy[v*width+u]++;

    let bridged=0;
    box: for(const {x,y,width:w,height:h} of boxes) {
      if(w===h)continue;
      const horizontal=w>h;
      const thickness=horizontal?h:w, length=horizontal?w:h;
      const along=horizontal?1:width, across=horizontal?width:1;
      if(horizontal?(y===0||y+h===height):(x===0||x+w===width))continue;
      const origin=y*width+x;
      // Reject the whole rectangle before modifying any pixels. Anchors are
      // never in a core, so no fill can depend on box iteration order.
      for(let i=0;i<length;i++) {
        const p=origin+i*along;
        if(occupancy[p-across]||occupancy[p+thickness*across])continue box;
        for(let j=0;j<thickness;j++)if(occupancy[p+j*across]!==1)continue box;
      }
      const span=thickness+1;
      for(let i=0;i<length;i++) {
        const lo=4*(origin+i*along-across), hi=lo+4*span*across;
        for(let j=1;j<span;j++)for(let channel=0;channel<3;channel++)
          data[lo+4*j*across+channel]=Math.round(
            ((span-j)*data[lo+channel]+j*data[hi+channel])/span);
      }
      bridged++;
    }
    const first=frames[0].data;
    let changed=0;
    for(let i=0;i<data.length;i+=4)
      if(first[i]!==data[i]||first[i+1]!==data[i+1]||first[i+2]!==data[i+2])changed++;
    return {...preview,report:{...preview.report,changed,bridged}};
  }
  root.IGBridge=Object.freeze({apply});
})(window);
