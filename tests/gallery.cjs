const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL, fileURLToPath } = require('node:url');
const out = path.resolve(process.argv[2] || '.lab/test');
fs.mkdirSync(out, { recursive:true });

(async () => {
  const b = await chromium.launch({ channel:'chrome', headless:true });
  const page = await b.newPage({ viewport:{ width:1250, height:950 } });
  const errors = [];
  const url = pathToFileURL(path.resolve('research/index.html')).href;
  const click = name => page.getByRole('button', { name, exact:true }).click();
  const decode = () => page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (['error','warning'].includes(e.type())) errors.push(e.text()); });
  page.on('request', request => { if (/^https?:/.test(request.url())) errors.push(request.url()); });
  try {
    await page.goto(url);
    assert.equal(page.url(), url);
    assert.equal(await page.title(), 'Brixxs ImageGuard · Screenshot study');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator('#report').getAttribute('href'), 'STUDY.md');
    for (const href of await page.locator('a').evaluateAll(links => links.map(a => a.href))) {
      assert(fs.existsSync(fileURLToPath(href)), 'Missing link ' + href);
    }
    assert.equal(await page.locator('tbody tr').count(), 14);
    for (const key of 'ABCDEFGHIJKLMN') {
      await page.locator('#row' + key + ' button').click();
      await decode();
      const masked = key === 'A' || key === 'H';
      assert.equal(await page.locator('#score').innerText(), 'Trial ' + key + ' · ' + (masked ? 5 : 6) + ' of 6 features retained');
      assert.equal(await page.locator('#criteria li').count(), 6);
      assert.equal(await page.locator('.absent').count(), Number(masked));
      assert.equal(await page.locator('#right').getAttribute('src'), 'outputs/' + key + '.png');
      assert.equal(await page.locator('#left').getAttribute('src'), await page.locator('#raw').getAttribute('href'));
      assert.equal(await page.locator('#right').getAttribute('src'), await page.locator('#copy').getAttribute('href'));
      assert.equal(await page.locator('tr.active').getAttribute('id'), 'row' + key);
    }
    await click('Shared watermark');
    assert.match(await page.locator('#score').innerText(), /Trial K/);
    assert.match(await page.locator('#values').innerText(), /0\.2242/);
    assert(await page.getByRole('button', {name:'960 px'}).isDisabled());
    assert(await page.getByRole('button', {name:'Visible mask'}).isDisabled());
    await page.evaluate(() => window.scrollTo(0, 0));
    await decode();
    await page.screenshot({path:path.join(out,'onderzoek.png')});
    for (const width of [768, 320, 390]) {
      await page.setViewportSize({width, height:844});
      assert(await fits(), 'Overflow at ' + width);
    }
    await click('Nederlands');
    assert.equal(await page.locator('html').getAttribute('lang'), 'nl');
    assert.match(await page.locator('#score').innerText(), /Proef K/);
    assert.match(await page.locator('#values').innerText(), /0,2242/);
    assert.equal(await page.locator('#studio').getAttribute('href'), '../index.html?lang=nl');
    assert(await fits());
    await click('Radio');
    await click('Afscherming');
    await click('960 px');
    assert.match(await page.locator('#score').innerText(), /Proef A/);
    await page.locator('summary').click();
    assert.match(await page.locator('.absent').innerText(), /ster.*ontbreekt/);
    await click('English');
    assert.match(await page.locator('#score').innerText(), /Trial A/);
    assert.match(await page.locator('.absent').innerText(), /star.*missing/);
    await page.locator('#rowM button').click();
    assert.match(await page.locator('#values').innerText(), /0\.0800/);
    await decode();
    await page.screenshot({path:path.join(out,'gallery-mobile.png')});
    await page.goto(url + '?lang=nl');
    await click('Herkomstsignaal');
    assert.match(await page.locator('#score').innerText(), /Proef I/);
    assert.deepEqual(errors, []);
    console.log('Gallery: 14/14 image pairs, report links, mobile layout, EN/NL, product, mode, size and feature checks passed.');
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
