/* Run from the repository root with Node, Playwright and Google Chrome.
 * node tests/negatives.cjs [new-report.json]
 * Without an output path this prints only the summary. No network or generation.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const sha = data => createHash('sha256').update(data).digest('hex');
const pad = n => String(n).padStart(2, '0');
const prefix = 'Brixxs ImageGuard/negative-check/v1/';
const plan = read('tests/negatives.plan.md').toString('utf8');
const planSha256 = 'ef4eb0c0448339c11c25cf59bb9556d5f01d8f94c78ca4437981abb629270fff';
assert.equal(sha(plan),planSha256,'Plan changed');
const manifest = new Map(Array.from(plan.matchAll(/^([0-9a-f]{64})  (\S+)$/gm),m=>[m[2],m[1]]));
assert.equal(manifest.size,18);
function frozen(file) {
  const data = read(file);
  assert.equal(sha(data),manifest.get(file),'Input changed: ' + file);
  return data;
}
const code = frozen('src/editions.js');
const draw = JSON.parse(frozen('research/editions/draw.json'));
const scriptSha256 = sha(fs.readFileSync(__filename));
const used = new Set(draw.flatMap(x => [x.seed,x.other]));
assert.equal(used.size,8);
const stages = ['captures','outputs'];
const files = stages.flatMap(stage => Array.from({length:8},(_,n) => {
  const file = 'research/editions/' + stage + '/' + pad(n+1) + '.png';
  frozen(file);
  const seeds = Array.from({length:32},(_,i) => {
    const seed = sha(prefix + file + '/' + pad(i)).slice(0,32);
    assert(!used.has(seed),'Seed collision');
    used.add(seed);
    return seed;
  });
  return {file, stage, seeds, sha256:manifest.get(file)};
}));
assert.equal(used.size,520);

function counts(decisions) {
  const accepted = decisions.filter(d => d.slot !== null).length;
  return {n:decisions.length,accepted,inconclusive:decisions.length-accepted};
}

async function measure(page, {file,stage,seeds,sha256}) {
  const uri = 'data:image/png;base64,' + frozen(file).toString('base64');
  const result = await page.evaluate(async ({uri,seeds}) => {
    const image = new Image();
    image.src = uri;
    await image.decode();
    const canvas = document.createElement('canvas');
    const width = canvas.width = image.naturalWidth;
    const height = canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image,0,0);
    const decisions = seeds.map((seed,index) => ({index,seed,...window.IGEditions.detect(canvas,seed)}));
    return {width,height,decisions};
  }, {uri,seeds});
  assert.equal(result.decisions.length,32);
  for (const [i,r] of result.decisions.entries()) {
    assert.equal(r.seed,seeds[i]);
    assert.equal(r.index,i);
    assert([r.peak,r.score,r.margin,r.pose.dx,r.pose.dy,r.pose.drift].every(Number.isFinite));
    assert(r.slot===null || (Number.isInteger(r.slot) && r.slot>=0 && r.slot<16));
    assert.equal(r.slot!==null,r.peak>=6 && r.score>=5 && r.margin>=2);
  }
  return {file,stage,sha256,...result,summary:counts(result.decisions)};
}

async function run(output) {
  if(output) {
    assert.equal(path.extname(output),'.json');
    assert(!fs.existsSync(output),'Please choose a new JSON path.');
  }
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const results = new Array(files.length);
    // Four isolated pages process separate files. The frozen detector runs once
    // per seed. Results are serialized in manifest order regardless of timing.
    await Promise.all(Array.from({length:4},async (_,k) => {
      const page = await browser.newPage({deviceScaleFactor:1});
      await page.route('**/*',route=>route.abort());
      await page.addScriptTag({content:code.toString('utf8')});
      for(let i=k;i<files.length;i+=4) results[i]=await measure(page, files[i]);
      await page.close();
    }));
    for (const file of manifest.keys()) frozen(file);
    assert.equal(sha(read('tests/negatives.plan.md')),planSha256);
    assert.equal(sha(fs.readFileSync(__filename)),scriptSha256);
    const summary = Object.fromEntries([...stages,'all'].map(stage=>[stage,
      counts(results.filter(r => stage==='all' || stage===r.stage).flatMap(r => r.decisions))]));
    assert.equal(summary.all.n,512);
    const report = {
      planSha256,scriptSha256,detectorSha256:sha(code),drawSha256:manifest.get('research/editions/draw.json'),
      browser:browser.version(),playwright:require('playwright/package.json').version,
      seedPrefix:prefix,seedsPerFile:32,files:16,sourceObjects:4,
      interpretation:'Every numeric slot is a false assignment under an unrelated seed. Null is inconclusive. The same images are reused.',
      summary,results
    };
    if(output) fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({browser:report.browser,summary},null,2));
  } finally { await browser.close(); }
}
run(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
