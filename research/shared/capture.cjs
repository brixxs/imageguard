// Recompute on a fresh directory. Only the six 640 px examples and report are tracked.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const source = require('../twins/capture.json');
const layout = require('../twins/templates.json');
const read = f => fs.readFileSync(path.resolve(__dirname, f));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const folder = path.resolve(process.argv[2] || '.lab/shared');
const code = read('../../sdk/index.js').toString().split('// BEGIN autoContour SDK extension')[0];

// Decode actual screenshots and verify the handedness of every paired control
// using the difference between A and B. This is a joint check with both images.
async function directions({a,b,side,boxes,centers}) {
  async function pixels(src) {
    const img = new Image();
    img.src=src;
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=side;
    const context=canvas.getContext('2d');
    context.drawImage(img,0,0);
    return context.getImageData(0,0,side,side).data;
  }
  const [A,B] = await Promise.all([pixels(a),pixels(b)]);
  const scale=side/640;
  return boxes.map(([x,y,w,h],j)=>{
    let score=0;
    for(let v=Math.floor(y*scale);v<Math.ceil((y+h)*scale);v++) {
      for(let u=Math.floor(x*scale);u<Math.ceil((x+w)*scale);u++) {
        const k=4*(v*side+u);
        const sign=Math.sign((u+0.5)-centers[j][0]*scale);
        for(let c=k;c<k+3;c++) score += sign*(A[c]-B[c]);
      }
    }
    return score>0 ? 'R' : score<0 ? 'L' : '?';
  }).join('');
}

async function experiment({a, b, code}) {
  const url = URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
  const {sharedPreview} = await import(url);
  URL.revokeObjectURL(url);
  async function decode(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    if (img.width !== 640 || img.height !== 640) throw Error('Expected 640 px');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 640;
    const g = canvas.getContext('2d');
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, 640, 640);
  }
  const pair = await Promise.all([decode(a), decode(b)]);
  const options = {cap:12};
  const high = sharedPreview(pair, options);
  if (high.ok || 'data' in high) throw Error('Original inputs should be rejected');
  // Synthetic low-contrast specimens. Leave all common samples untouched.
  const low = pair.map(frame => {
    const data = frame.data.map((v, i) => {
      const base = Math.min(pair[0].data[i], pair[1].data[i]);
      return base + Math.round((v - base) / 10);
    });
    return new ImageData(data, 640, 640);
  });
  const forward = sharedPreview(low, options);
  const reverse = sharedPreview([low[1],low[0]], options);
  if (!forward.ok || !reverse.ok || !forward.data.every((v,i)=>v===reverse.data[i]))
    throw Error('Source order affected preview');
  const metrics = frame => {
    let squares = 0, maximum = 0, changed = 0;
    for (let k=0;k<frame.data.length;k+=4) {
      let d=0;
      for(let j=k;j<k+3;j++) {
        const shift = Math.abs(frame.data[j]-forward.data[j]);
        d = Math.max(d,shift);
        squares += shift * shift;
        if (pair[0].data[j]===pair[1].data[j] && forward.data[j]!==pair[0].data[j])
          throw Error('Changed a common sample');
      }
      maximum = Math.max(maximum,d);
      if(d) changed++;
    }
    if (maximum>options.cap) throw Error('Limit exceeded');
    return {maximum, changed, rgbRMSE:Math.sqrt(squares/(640*640*3))};
  };
  const views = {A:low[0], B:low[1], shared:forward, reverse};
  window.show = (name,side) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 640;
    canvas.style.width = side+'px';
    canvas.getContext('2d').putImageData(new ImageData(views[name].data,640,640),0,0);
    document.body.replaceChildren(canvas);
  };
  return {high:high.report, low:forward.report, fromA:metrics(low[0]), fromB:metrics(low[1])};
}

(async()=>{
  fs.mkdirSync(path.dirname(folder),{recursive:true});
  fs.mkdirSync(folder);
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
    await page.setContent('<style>body{margin:0}canvas{display:block}</style>');
    const report = {chrome:browser.version(),deviceScaleFactor:1,sdkSHA256:hash(code),rows:[]};
    for(const size of ['large','fine']) {
      const input = version => {
        const id = size+'-'+version+'-clean';
        const bytes = read('../twins/inputs/'+id+'.png');
        assert.equal(hash(bytes),source.rows.find(r=>r.id===id).screens[640]);
        return 'data:image/png;base64,'+bytes.toString('base64');
      };
      const result = await page.evaluate(experiment,{a:input('A'),b:input('B'),code});
      const screens = {}, controlDirections = {};
      for(const side of [320,640,960]) {
        const captures = {};
        for(const view of ['A','B','shared','reverse']) {
          await page.evaluate(([v,n])=>window.show(v,n), [view,side]);
          const file = [size,view,side].join('-')+'.png';
          const bytes = await page.locator('canvas').screenshot({path:path.join(folder,file)});
          assert.equal(bytes.readUInt32BE(16),side);
          assert.equal(bytes.readUInt32BE(20),side);
          captures[view]=bytes;
        }
        assert(!captures.A.equals(captures.B),'Control screenshots should differ');
        assert(captures.shared.equals(captures.reverse),'Screenshot order mismatch');
        const uri = bytes => 'data:image/png;base64,'+bytes.toString('base64');
        controlDirections[side] = await page.evaluate(directions,{
          a:uri(captures.A), b:uri(captures.B), side, boxes:layout[size].boxes, centers:layout.centers
        });
        assert.equal(controlDirections[side],layout[size].A);
        screens[side]=Object.fromEntries(Object.entries(captures).map(([v,data])=>[v,hash(data)]));
      }
      report.rows.push({size,...result,controlDirections,screens});
      console.log(size,result);
    }
    fs.writeFileSync(path.join(folder,'capture.json'),JSON.stringify(report,null,2)+'\n');
    console.log('PASS 24 Chrome screenshots, all six order checks byte identical');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
