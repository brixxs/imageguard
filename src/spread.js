// Optional spatial weighting for the unmodified Study 08 renderer. MIT.
// Each tile contains six pitches. Its halo overlaps the next tile only in
// reference samples. Center selection, support and quantization stay local.
(function(root){
  'use strict';
  const tile=84,halo=3;
  function apply(frame,{count=256,cap=5}={}){
    if(!Number.isInteger(count)||count<1||count>1024||!Number.isInteger(cap)||cap<0||cap>12)
      throw RangeError('Invalid count or cap');
    const {width:w,height:h,data:src}=frame;
    const all=root.IGAuto.candidates(frame),areas=new Map();
    const ranked=all.map(site=>{
      const x=Math.floor(site.x/tile)*tile,y=Math.floor(site.y/tile)*tile,key=y*w+x;
      if(!areas.has(key))areas.set(key,{x,y,seen:0,take:0});
      const area=areas.get(key);
      // The first point in a tile gets full weight. The next gets half, etc.
      return {site,area,priority:site.score/(++area.seen)};
    });
    ranked.sort((a,b)=>b.priority-a.priority||a.site.y-b.site.y||a.site.x-b.site.x);
    const sites=ranked.slice(0,count).map(({site,area})=>{area.take++;return site;});
    const data=new Uint8ClampedArray(src);
    let selected=0,changed=0,maxDelta=0;
    for(const {x,y,take} of areas.values()){
      if(!take)continue;
      // The top k for a tile are a prefix of the same center list. Re-run
      // the frozen renderer on aligned windows to avoid a second pixel rule.
      const width=Math.min(w-x,tile+halo),height=Math.min(h-y,tile+halo);
      const input=new Uint8ClampedArray(4*width*height);
      for(let j=0;j<height;j++){
        const start=4*((y+j)*w+x);
        input.set(src.subarray(start,start+4*width),4*j*width);
      }
      const result=root.IGAuto.apply({width,height,data:input},{cap,count:take});
      if(result.sites.length!==take)throw Error('Tile coverage mismatch');
      selected+=result.report.selected;changed+=result.report.changed;
      maxDelta=Math.max(maxDelta,result.report.maxDelta);
      for(let p=0;p<input.length;p+=4){
        if(input[p]===result.data[p])continue;
        const pixel=p/4,k=4*((y+Math.floor(pixel/width))*w+x+(pixel%width));
        data[k]=result.data[p];data[k+1]=result.data[p+1];data[k+2]=result.data[p+2];
      }
    }
    return {width:w,height:h,data,sites,report:{changed,maxDelta,selected,eligible:all.length}};
  }
  root.IGSpread=Object.freeze({apply});
})(typeof window==='undefined'?globalThis:window);
