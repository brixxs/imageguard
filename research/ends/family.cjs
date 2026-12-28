// Study 09. Exhaustively compare 8 independent direction choices on both fixed
// products. Default and --check run in Node with no browser or network.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {inflateSync}=require('node:zlib'),{createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.resolve(__dirname,f));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const side=640;
const locks=new Map(read('frozen.sha256').toString().trimEnd().split('\n')
  .map(line=>line.split('  ').reverse()));
for(const [file,expected] of locks)assert.equal(sha(read(file)),expected,file);
const archive=require('./capture.json'),layout=require('./layout.json');
const {IGEnds}=requireRenderer();
function requireRenderer(){
  // Only the pinned single-input renderer sees the RGBA frame.
  require('../../src/ends.js');
  return {IGEnds:globalThis.IGEnds};
}
function render(data,cap){
  const before=Buffer.from(data);
  const out=IGEnds.apply({width:side,height:side,data},{cap});
  assert(data.equals(before),'Modified private input');
  assert.equal(out.width,side);assert.equal(out.height,side);
  assert.notEqual(out.data.buffer,data.buffer);
  return {...out,data:Buffer.from(out.data.buffer,out.data.byteOffset,out.data.byteLength)};
}

// Only for the five hash-pinned RGB8 Chrome PNGs per product. This local
// decoder follows the Study 07 family check for 8-bit RGB PNG filters.
function decode(row,variant){
  const name='captures/'+row.object+'-'+variant+'.png';
  assert.equal(locks.get(name),row.screens[variant][side]);
  const b=read(name),parts=[];
  assert.equal(sha(b),locks.get(name));
  assert.equal(b.readUInt32BE(16),side);
  assert.equal(b.readUInt32BE(20),side);
  assert.deepEqual([...b.subarray(24,29)],[8,2,0,0,0]);
  for(let i=8;i<b.length;i+=b.readUInt32BE(i)+12){
    if(b.toString('ascii',i+4,i+8)==='IDAT')parts.push(b.subarray(i+8,i+8+b.readUInt32BE(i)));
  }
  const stride=side*3+1;
  const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:stride*side});
  assert.equal(raw.length,stride*side);
  const bytes=Buffer.alloc(side*side*4,255);
  let p=0;
  for(let y=0;y<side;y++){
    const filter=raw[y*stride];assert(filter<=4);
    for(let j=1;j<stride;j++){
      const i=y*stride+j;
      const a=j>3?raw[i-3]:0,b=y?raw[i-stride]:0,c=y&&j>3?raw[i-stride-3]:0;
      const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c);
      const paeth=da<=db&&da<=dc?a:db<=dc?b:c;
      raw[i]+=[0,a,b,(a+b)>>1,paeth][filter];
      bytes[p++]=raw[i];
      if(j%3===0)p++;
    }
  }
  return bytes;
}

function difference(a,b){
  assert.equal(a.length,b.length);
  let changed=0,maxDelta=0;
  for(let k=0;k<a.length;k+=4){
    if(a[k+3]!==255||b[k+3]!==255)throw Error('Non-opaque sample');
    const d=Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]));
    if(d){changed++;maxDelta=Math.max(d,maxDelta);}
  }
  return {changed,maxDelta};
}

function setup(row){
  const product=row.object,vertical=product==='rack',polarity=vertical?1:-1;
  const alphabet=vertical?'LR':'UD', [a,b]=archive.patterns[product];
  const neutral=decode(row,'neutral'), publicRaster=decode(row,'shared');
  const sourceA=decode(row,'A'),sourceB=decode(row,'B');
  assert.equal(a.length,8);
  assert.equal([...a].map(ch=>alphabet[1-alphabet.indexOf(ch)]).join(''),b);
  assert.equal(row.sites.length,8);
  const occupied=new Set();
  const ends=layout[product].map(({x,y,w,h,reach,thickness})=>{
    const expected=row.sites.filter(s=>s.x===x&&s.y===y&&s.w===w&&s.h===h);
    assert.equal(expected.length,1);
    assert.equal(expected[0].axis,vertical?'vertical':'horizontal');
    // Build both possible branch areas from the independent layout, with
    // no contribution from the detector's sites or from model outputs.
    return [0,1].map(which=>{
      const offsets=[];
      for(let t=0;t<thickness;t++)for(let r=1;r<=reach;r++){
        const u=vertical?(which?x+w+r-1:x-r):x+w-1-t;
        const v=vertical?y+h-1-t:(which?y+h+r-1:y-r);
        assert(u>=0&&u<side&&v>=0&&v<side);
        const k=4*(u+v*side);
        assert(!occupied.has(k));occupied.add(k);offsets.push(k);
      }
      assert.equal(offsets.length,56);
      return offsets;
    });
  });
  assert.equal(occupied.size,896);
  // A set bit independently switches one control from its A state to B.
  const pattern=mask=>[...a].map((ch,i)=>mask&(1<<i)?b[i]:ch).join('');
  function make(mask,contrast){
    const src=Buffer.from(neutral),letters=pattern(mask);
    ends.forEach((pair,j)=>{
      for(const k of pair[alphabet.indexOf(letters[j])]){
        for(let c=k;c<k+3;c++)src[c]+=polarity*contrast;
      }
    });
    return src;
  }
  function expected(contrast){
    const bytes=Buffer.from(neutral),change=Math.ceil(polarity*contrast/2);
    for(const k of occupied)for(let c=k;c<k+3;c++)bytes[c]+=change;
    return bytes;
  }
  assert(make(0,24).equals(sourceA));assert(make(255,24).equals(sourceB));
  assert(make(0,96).equals(decode(row,'bright')));
  assert(expected(24).equals(publicRaster));
  assert.deepEqual(difference(sourceA,sourceB),{changed:896,maxDelta:24});
  assert.deepEqual(difference(neutral,publicRaster),{changed:896,maxDelta:12});
  const replay=render(publicRaster,12);
  assert(replay.data.equals(publicRaster));assert.equal(replay.report.changed,0);
  return {product,polarity,alphabet,ends,pattern,make,expected,publicRaster,row};
}

function sweep(family,contrast,cap){
  const {row,make,expected,publicRaster}=family;
  const common=expected(contrast),enabled=contrast<=2*cap;
  const changes=enabled?896:0,peak=enabled?Math.ceil(contrast/2):0;
  const expectedSites=row.sites.map(s=>({...s,changed:changes/8}));
  const required={eligible:448,skipped:enabled?0:448,changed:changes,maxDelta:peak};
  const srcSet=new Set(),outSet=new Set();
  let archivedMatches=0;
  for(let mask=0;mask<256;mask++){
    const src=make(mask,contrast);
    const out=render(src,cap);
    assert.deepEqual(out.sites,expectedSites);
    assert.deepEqual(out.report,required);
    assert(out.data.equals(enabled?common:src),'Unexpected public pixel in '+row.object+' mask '+mask);
    const measured=difference(src,out.data);
    assert.equal(measured.changed,changes);
    assert.equal(measured.maxDelta,peak);
    assert(peak<=cap);
    if(out.data.equals(publicRaster))archivedMatches++;
    srcSet.add(sha(src));outSet.add(sha(out.data));
  }
  assert.equal(srcSet.size,256);assert.equal(outSet.size,enabled?1:256);
  assert.equal(archivedMatches,enabled&&contrast===24?256:0);
  // Each set digest commits to the 256 raw RGBA hashes in first-seen
  // order, with duplicate outputs removed. Pixel equality was checked above.
  return {contrast,cap,distinctInputs:srcSet.size,distinctOutputs:outSet.size,
    matchesPinnedPublic:archivedMatches,sitesPerFrame:expectedSites.length,
    perFrame:required,orderedInputSetSHA256:sha([...srcSet].join('\n')),
    orderedOutputSetSHA256:sha([...outSet].join('\n')),
    commonRGBA_SHA256:enabled?sha(common):null};
}

function controls(family){
  const {product,polarity,make,pattern,alphabet,ends,publicRaster}=family;
  const vertical=product==='rack',s=layout[product][0];
  const firstA=alphabet.indexOf(pattern(0)[0]);
  function pair(gap,edit,cap=12){
    // Change only control 1 between the two private designs.
    const sources=[0,1].map(mask=>make(mask,gap));
    edit(sources);
    const [a,b]=sources.map(src=>render(src,cap));
    const delta=difference(a.data,b.data);
    for(const out of [a,b]){
      assert(out.report.maxDelta<=cap);
      assert(out.sites.length===a.sites.length);
    }
    return {sourceDifference:difference(...sources),publicDifference:delta,sites:a.sites.length,
      reports:[a.report,b.report],matchesPinnedPublic:[a,b].map(r=>r.data.equals(publicRaster))};
  }
  const unchanged=()=>{};
  const bright=pair(96,unchanged,24);
  assert.deepEqual(bright.publicDifference,{changed:112,maxDelta:96});
  const threshold=pair(25,unchanged);
  assert.deepEqual(threshold.publicDifference,{changed:112,maxDelta:25});
  // One blue channel exceeds twice the cap on just one pair of samples.
  const blue=pair(24,sources=>sources.forEach((src,i)=>{
    const marked=ends[0][i?1-firstA:firstA][3];
    src[marked+2]+=polarity;
  }));
  assert.deepEqual(blue.publicDifference,{changed:2,maxDelta:25});
  assert(blue.reports.every(r=>r.skipped===1));
  // A fixed two-level substrate fleck is hidden under A's branch. B's
  // branch exposes that same location. No cap rejection is needed to leak.
  const blemish=pair(24,([,src])=>{
    const k=ends[0][firstA][3];
    for(let c=k;c<k+3;c++)src[c]+=polarity*2;
  });
  assert.deepEqual(blemish.publicDifference,{changed:2,maxDelta:1});
  assert(blemish.reports.every(r=>r.skipped===0&&r.changed===896));
  // An unrelated texture spot at the midpoint prevents one site detection.
  const miss=pair(24,sources=>{
    const x=vertical?s.x-4:s.x+(s.w>>1),y=vertical?s.y+(s.h>>1):s.y-4;
    for(const src of sources)for(let i=0;i<3;i++)src[4*(y*side+x)+i]+=polarity*13;
  });
  assert.equal(miss.sites,7);
  assert.deepEqual(miss.publicDifference,{changed:112,maxDelta:24});
  return {bright,threshold,blue,blemish,miss};
}

// Separate renderer check. Compare actual browser drawing with the complete
// independently assembled inputs for a fixed subset, including all 8 single
// bit flips, both extremes and two interleaved choices.
async function browserCheck(families){
  const browser=await require('playwright').chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage();
    await p.addScriptTag({path:path.resolve(__dirname,'fixture.js')});
    let checks=0;
    for(const {product,make,pattern} of families){
      for(const gap of [5,24,48]){
        const tests=[0,1,2,4,8,16,32,64,128,85,170,255].map(mask=>({mask,pattern:pattern(mask)}));
        const values=await p.evaluate(({product,tests,gap})=>tests.map(({pattern})=>{
          const c=IGEndsFixture.draw(product,pattern,gap);
          const data=c.getContext('2d').getImageData(0,0,640,640).data;
          // A copy of the exact native pixels. No resizing or PNG encoding.
          let text='';
          for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192));
          return btoa(text);
        }),{product,tests,gap});
        for(const [i,t] of tests.entries()){
          assert(Buffer.from(values[i],'base64').equals(make(t.mask,gap)),
            product+' mask '+t.mask+' gap '+gap+' renderer mismatch with '+archive.chrome);
          checks++;
        }
      }
    }
    console.error('PASS direct fixture draws in Chrome',browser.version(),checks,'whole RGBAs verified');
  }finally{await browser.close();}
}

(async()=>{
  const args=process.argv.slice(2),browser=args.includes('--browser');
  const positional=args.filter(s=>s!=='--browser');
  if(positional.length>1)throw Error('Specify --check or a new output file, optionally --browser');
  assert.deepEqual(archive.rows.map(r=>r.object),['rack','console']);
  const families=archive.rows.map(setup);
  const rows=families.map(f=>({product:f.product,
    pinnedPublicRGBA_SHA256:sha(f.publicRaster),
    sweeps:[[24,12],[24,11],[5,3],[48,24]].map(([gap,cap])=>sweep(f,gap,cap)),
    controls:controls(f)}));
  const result={side,patternsPerSweep:256,operatorCallsInSweeps:2048,
    operatorSHA256:locks.get('../../src/ends.js'),archiveSHA256:locks.get('capture.json'),
    layoutSHA256:locks.get('layout.json'),scriptSHA256:sha(read('family.cjs')),rows};
  const text=JSON.stringify(result,null,2)+'\n';
  if(browser)await browserCheck(families);
  if(positional[0]==='--check')assert.equal(read('family.json').toString(),text);
  else if(positional.length)fs.writeFileSync(positional[0],text,{flag:'wx'});
  else process.stdout.write(text);
  console.error('PASS 2 products × 4 sweeps × 256 single-input renders and 5 control pairs per product');
})().catch(err=>{console.error(err);process.exitCode=1;});
