/* node tests/sdk.cjs [--browser] from the repository root.
 * The default is pure Node. --browser additionally checks real canvases in Chrome. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const core = read('src/contour.js');
const cli = (...args) => spawnSync(process.execPath, ['sdk/cli.js', ...args.slice(1)], {
  cwd: root, input: args[0]
});

// Only stub the DOM boundary. Evaluate the unchanged public renderer in an
// isolated scope and retain exactly the bytes it would send to putImageData.
const original = vm.runInNewContext(core + '\nIGContour;', {
  document: {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      const target = {};
      target.getContext = () => ({ putImageData(frame) { target.data = frame.data; } });
      return target;
    }
  },
  ImageData: class { constructor(data) { this.data = data; } }
});

function oracle(image, options) {
  const { width, height, data } = image;
  const canvas = { width, height, getContext: () => ({
    getImageData: () => ({ data: new Uint8ClampedArray(data) })
  }) };
  return original.apply(canvas, options);
}

function check(applyContour, frame, options) {
  const {width, height, data} = frame;
  const before = Buffer.from(data);
  const ref = oracle(frame, options);
  const result = applyContour(frame, options);
  const {report, data: pixels} = result;
  assert.equal(result.width, width);
  assert.equal(result.height, height);
  assert(pixels instanceof Uint8ClampedArray);
  assert.notEqual(pixels.buffer, data.buffer);
  assert.deepEqual(pixels, ref.canvas.data);
  assert.deepEqual(Buffer.from(data), before);
  for (const key of ['maxDelta','changed','blocks','selected']) assert.equal(report[key], ref[key]);
  assert.equal(report.mode, options.mode ?? 'medium');
  assert.equal(report.limit, original.limits[report.mode]);

  let selected = 0, changed = 0, sum = 0, squared = 0, maxDelta = 0;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const k = 4*(y*width+x);
    const left = x-(x%4), top = y-(y%4);
    const inside = left+4 <= width && top+4 <= height &&
      options.boxes.some(([u,v,w,h]) => left>=u && top>=v && left+4<=u+w && top+4<=v+h);
    if (inside) selected++;
    const change = pixels[k]-data[k];
    if (change) { changed++; assert(inside); }
    for (let c=0; c<3; c++) {
      const d = pixels[k+c]-data[k+c];
      assert.equal(d,change);
      sum += Math.abs(d);
      squared += d*d;
      maxDelta = Math.max(maxDelta, Math.abs(d));
    }
    assert.equal(pixels[k+3],255);
  }
  assert(maxDelta <= report.limit);
  assert.equal(report.maxDelta,maxDelta);
  assert.equal(report.changed,changed);
  assert.equal(report.selected,selected);
  assert.equal(report.meanAbsoluteDelta,selected ? sum/(3*selected) : 0);
  assert.equal(report.rmse,selected ? Math.sqrt(squared/(3*selected)) : 0);
  assert.deepEqual(applyContour(frame, options),result);
  assert.deepEqual(applyContour(frame,{ ...options, boxes: options.boxes.slice().reverse() }),result);
  return result;
}

async function browserParity() {
  const browser = await require('playwright').chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    const requests = [];
    page.on('request',r=>{ if(/^https?:/.test(r.url())) requests.push(r.url()); });
    await page.addScriptTag({ content: core });
    const moduleText = read('sdk/index.js');
    const targets = JSON.parse(read('research/contour/targets.json'));
    for (const [object, entries] of Object.entries(targets)) {
      const uri = 'data:image/png;base64,'+fs.readFileSync(path.join(root,'assets',object+'.png')).toString('base64');
      const boxes = entries.map(t => t.box.map(z => Math.round(z*1.6)));
      const pass = await page.evaluate(async ({uri,boxes,moduleText})=>{
        const classic = window.IGContour;
        const url = URL.createObjectURL(new Blob([moduleText], {type:'text/javascript'}));
        const mod = await import(url);
        URL.revokeObjectURL(url);
        if (window.IGContour !== classic) return false;
        const image = new Image();
        image.src = uri;
        await image.decode();
        const canvas = document.createElement('canvas');
        const w = canvas.width = image.naturalWidth;
        const h = canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d',{willReadFrequently:true});
        context.drawImage(image,0,0);
        const input = context.getImageData(0,0,w,h);
        for (const mode of Object.keys(classic.limits)) {
          const opts = { mode, boxes };
          const expected = classic.apply(canvas, opts);
          const actual = mod.applyContour(input, opts);
          const pixels = new ImageData(actual.data, w, h).data;
          const ref = expected.canvas.getContext('2d').getImageData(0,0,w,h).data;
          if (!pixels.every((v,i)=>v===ref[i])) return false;
          for (const field of ['changed','selected','blocks','maxDelta'])
            if (actual.report[field]!==expected[field]) return false;
        }
        return true;
      },{uri,boxes,moduleText});
      assert(pass,object);
    }
    assert.deepEqual(requests,[]);
    console.log('PASS Chrome, 4 source photos × 4 modes, exact canvas pixels and counts, zero HTTP requests');
  } finally { await browser.close(); }
}

(async()=>{
  execFileSync(process.execPath,['sdk/build.mjs','--check'],{cwd:root});
  execFileSync(process.execPath,['tests/sdk-shared.cjs'],{cwd:root,stdio:'inherit'});
  execFileSync(process.execPath,['tests/sdk-auto.cjs',...process.argv.slice(2)],{cwd:root,stdio:'inherit'});
  execFileSync(process.execPath,['tests/sdk-ends.cjs',...process.argv.slice(2)],{cwd:root,stdio:'inherit'});
  const initial = Reflect.ownKeys(globalThis);
  const {applyContour,limits} = await import('../sdk/index.js');
  assert.deepEqual(Reflect.ownKeys(globalThis),initial);
  assert(Object.isFrozen(limits));
  assert.deepEqual(limits,{fine:5,medium:12,strong:32,open:255});

  const data = Buffer.alloc(64);
  for(let i=0;i<16;i++)data.set([i===5?128:i*15,i===5?128:i*15,i===5?128:i*15,255],i*4);
  const frame = {width:4,height:4,data};
  const all = {boxes:[[0,0,4,4]]};
  const sample = check(applyContour,frame,all);
  assert.deepEqual([...sample.data.filter((_,k)=>k%4===0)],[7,21,35,48,66,130,93,107,125,138,152,166,183,197,211,224]);
  assert.equal(sample.report.maxDelta,7);
  assert.equal(sample.report.meanAbsoluteDelta,3.25);
  check(applyContour,frame,{boxes:[]});
  check(applyContour,frame,{boxes:[[0,0,2,4],[2,0,2,4]]});
  check(applyContour,{...frame,data:Buffer.alloc(64,255)},all);

  let seed=923176, count=0;
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0) % n);
  for (let i=0;i<48;i++) {
    const width=1+random(43),height=1+random(37),size=width*height*4;
    const Type=[Buffer,Uint8ClampedArray,Uint8Array][i%3];
    const raw=Type===Buffer?Buffer.alloc(size+13):new Type(size+13);
    const bytes=raw.subarray(7,size+7);
    for(let k=0;k<size;k++) bytes[k]=k%4===3 ? 255 : (random(65536)>>>8);
    const boxes=[[0,0,Math.max(1,width-1.25),height],[-3,1.25,9,38],[1,1,7,9],[1,1,7,9],[50,21,3,7]];
    for (const mode of Object.keys(limits)) {
      check(applyContour,{width,height,data:bytes},{boxes,mode});
      count++;
    }
  }
  for(const image of [
    {...frame,width:0},{...frame,height:NaN},{...frame,height:4.5},{...frame,width:4194305},
    {...frame,data:Buffer.alloc(64)},{...frame,data:new Uint8Array(63)},
    {...frame,data:new Float32Array(16)},{...frame,data:new Int8Array(64)},
    {...frame,data:new Uint8Array(new SharedArrayBuffer(64))},{...frame,data:Array(64).fill(255)}
  ]) assert.throws(()=>applyContour(image,all));
  for (const options of [undefined,{},null,{...all,mode:'__proto__'},{...all,mode:['fine']},
    {boxes:Array(1025).fill([0,0,4,4])},{boxes:[[0,0,1,0]]},{boxes:[[0,0,4]]},
    {boxes:[[0,0,Infinity,4]]},{boxes:[[0,,4,4]]},{boxes:[[0,0,1,-1]]},{boxes:[null]}])
    assert.throws(()=>applyContour(frame,options));
  const ok=cli(data,'4','4','medium','0,0,4,4');
  assert.equal(ok.status,0);
  assert.deepEqual(ok.stdout,Buffer.from(sample.data));
  assert.deepEqual(JSON.parse(ok.stderr.toString()),sample.report);
  for(const args of [[data,'4','4','fine','1,0,2,4'],[data,'4','4','fine','0,,4,4'],
    [data.subarray(0,60),'4','4','fine','0,0,4,4'],[Buffer.alloc(65,255),'4','4','fine','0,0,4,4'],
    [Buffer.alloc(64),'4','4','fine','0,0,4,4']]){
    const invalid=cli(...args);
    assert.equal(invalid.status,1);
    assert.equal(invalid.stdout.length,0);
  }
  console.log('PASS SDK, '+count+' generated parity cases, known bytes, coverage, bounds, formats, no global changes and CLI');
  if (process.argv.includes('--browser')) await browserParity();
})().catch(err=>{console.error(err);process.exitCode=1;});
