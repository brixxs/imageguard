/* Compare real browser downloads. No fixture files, network or saved artifacts.
 * Run from the project root with: node tests/privacy.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const b = await chromium.launch({channel:'chrome',headless:true});
  const issues = [];
  try {
    const p = await b.newPage({viewport:{width:1366,height:900}, acceptDownloads:true});
    const v = await b.newPage({viewport:{width:1080,height:1080}});
    for (const page of [p,v]) {
      page.setDefaultTimeout(7500);
      page.on('pageerror', e => issues.push(e.message));
      page.on('request', r => { if (/^https?:/.test(r.url())) issues.push(r.url()); });
    }
    const ready = () => p.waitForSelector('#download:enabled');
    const capture = async (id, name) => {
      const [d] = await Promise.all([p.waitForEvent('download'),p.locator(id).click()]);
      assert.equal(d.suggestedFilename(), name);
      const data = await fs.readFile(await d.path());
      await d.delete();
      return data;
    };
    const fixtures = await v.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 1024;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#b6dfcf'; ctx.fillRect(0,0,1024,1024);
      ctx.fillStyle = '#19334b'; ctx.fillRect(704,704,128,128);
      return ['#000000','#ffffff'].map(color => {
        ctx.fillStyle = color; ctx.fillRect(432,432,160,160);
        return c.toDataURL('image/png').split(',')[1];
      });
    });
    const dataURL = bytes => 'data:image/png;base64,' + bytes.toString('base64');
    const compare = (a,b) => v.evaluate(async urls => {
      const load = async url => {
        const image = new Image(); image.src = url; await image.decode();
        const c = document.createElement('canvas');
        c.width = image.naturalWidth; c.height = image.naturalHeight;
        if(c.width !== 1024 || c.height !== 1024) throw Error('Unexpected image dimensions');
        const ctx = c.getContext('2d');
        ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,c.width,c.height).data;
      };
      const [a,b] = await Promise.all(urls.map(load));
      let inside=0, outside=0;
      for(let j=0;j<a.length;j+=4) {
        if(a[j]===b[j] && a[j+1]===b[j+1] && a[j+2]===b[j+2] && a[j+3]===b[j+3]) continue;
        const x=(j/4)%1024, y=Math.floor(j/4096);
        if(x>=432 && x<592 && y>=432 && y<592) inside++; else outside++;
      }
      return {inside,outside};
    }, [dataURL(a), dataURL(b)]);
    const readView = async () => {
      const image = v.locator('img');
      await image.evaluate(i => i.decode());
      return Buffer.from((await image.getAttribute('src')).split(',')[1],'base64');
    };
    const results=[];
    await p.goto(pathToFileURL(path.resolve(__dirname,'..','index.html')).href);
    await ready();
    await p.locator('[name=mode][value=veil]').check(); await ready();
    for (const [i, img] of fixtures.entries()) {
      const source = Buffer.from(img, 'base64');
      const name = 'private-fixture-' + i + '.png';
      await p.setInputFiles('#file',{name,mimeType:'image/png',buffer:source});
      await p.waitForFunction(x => document.querySelector('#filename').textContent === x, name);
      await ready();
      // A 622 CSS px frame puts the click exactly at the image center.
      await p.locator('#inspect').click();
      assert(await p.locator('#downloadStatic').isDisabled());
      assert(await p.locator('#download').isDisabled());
      await p.locator('#frame').click(); await ready();
      const png = await capture('#download', 'imageguard-masked.png');
      const fixed = await capture('#downloadStatic', 'imageguard-masked.html');
      await p.locator('#web summary').click();
      assert(await p.locator('#downloadWeb').isDisabled());
      await p.locator('#chooseSecond').click();
      const box = await p.locator('#frame').boundingBox();
      await p.locator('#frame').click({position:{x:box.width*.76,y:box.height*.76}});
      const interactive = await capture('#downloadWeb', 'imageguard-interactive.html');
      for (const html of [fixed,interactive]) {
        assert(!html.includes(img));
        assert(!html.includes(name));
      }
      assert.equal((fixed.toString().match(/data:image\/png;base64/g)||[]).length,1);
      assert.equal((interactive.toString().match(/data:image\/png;base64/g)||[]).length,2);
      await v.goto('about:blank');
      await v.setContent(fixed.toString());
      assert.equal(await v.locator('script,button,iframe,canvas,object').count(),0);
      assert.equal(await v.locator('img').count(),1);
      const staticImage = await readView();
      await v.goto('about:blank');
      await v.setContent(interactive.toString());
      const first = await readView();
      await v.locator('button').click();
      const second = await readView();
      assert(!first.equals(second));
      await v.locator('button').click();
      assert(first.equals(await readView()));
      // Negative control using the same sources and center but an insufficient radius.
      await p.locator('#strength').press('Home'); await ready();
      assert.equal(await p.locator('#strength').inputValue(), '0.5');
      const small = await capture('#download', 'imageguard-masked.png');
      await p.locator('#strength').press('ArrowRight');
      for(let k=0;k<4;k++) await p.locator('#strength').press('ArrowRight');
      await ready();
      assert.equal(await p.locator('#strength').inputValue(),'1');
      results.push({source,png,fixed,interactive,staticImage,first,second,small});
    }
    const [a,b2] = results;
    const counts = {};
    for(const key of ['source','png','staticImage','first','second','small']) {
      counts[key] = await compare(a[key], b2[key]);
      assert.equal(counts[key].outside,0,key);
    }
    assert.equal(counts.source.inside,25600);
    assert(a.png.equals(b2.png));
    assert(a.fixed.equals(b2.fixed));
    assert(!a.interactive.equals(b2.interactive));
    for (const k of ['png','staticImage','first']) {
      assert.equal(counts[k].inside,0,k);
      assert(a[k].equals(b2[k]),k);
    }
    for (const row of results) {
      assert.deepEqual(await compare(row.png,row.staticImage), {inside:0,outside:0});
      assert.deepEqual(await compare(row.png,row.first), {inside:0,outside:0});
    }
    assert.equal(counts.second.inside,25600);
    // At half strength the color-sampling ring lies inside the varying square.
    // Even the opaque replacement now changes between the two files.
    assert.equal(counts.small.inside,25600);
    assert.deepEqual(issues,[]);
    console.log({browser:b.version(),differentPixels:counts, identicalPNG:true, identicalStaticHTML:true, identicalInteractiveHTML:false});
  } finally { await b.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
