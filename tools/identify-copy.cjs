#!/usr/bin/env node
/* Rebuild a Trace Lab family locally and run the fixed DEFAULT source-assisted probe.
   No server, publishing, model downloads, user profile or template bank required. */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {parseArgs} = require('node:util');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const python = process.env.PYTHON || path.join(root, '.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const usage = 'node tools/identify-copy.cjs --key key.json --source original.png --candidate candidate.png --out report.json';
const format = 'Brixxs-ImageGuard-16-v1';
const digest = data => createHash('sha256').update(data).digest('hex');
const pad = number => String(number).padStart(2, '0');
const privateFile = {flag:'wx', mode:0o600};
const maxBytes = 32 * 1024 * 1024;
let message = usage;
let scratch;

function cleanup() {
  if (scratch) {
    fs.rmSync(scratch, {recursive:true, force:true, maxRetries:3});
    scratch = undefined;
  }
}

function bytes(file, max) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || !stat.size || stat.size > max) throw Error();
  const raw = fs.readFileSync(file);
  if (raw.length !== stat.size) throw Error();
  return raw;
}

// Validate before loading either image into Chrome. In particular, alpha may disappear
// when a large image is resized. Check the original samples before this can happen.
const validate = `
import sys
from PIL import Image
for p in sys.argv[1:]:
    with Image.open(p, formats=["PNG"]) as im:
        if im.width != im.height or im.width > 5656 or im.mode not in ("RGB", "RGBA", "L"):
            raise ValueError()
        if im.is_animated or "transparency" in im.info or im.getexif().get(274, 1) != 1:
            raise ValueError()
        im.load()
        if im.mode == "RGBA" and im.getextrema()[3] != (255, 255):
            raise ValueError()
`;
function runPython(args) {
  execFileSync(python, ['-B', ...args], {cwd:root, timeout:180000, stdio:'ignore'});
}

async function render(images, seed, bank) {
  message = 'Install Playwright and Google Chrome, then retry. See docs/IDENTIFY_COPY.md.';
  // Disable Playwright debug output before importing it. Never print evaluate arguments.
  delete process.env.DEBUG;
  delete process.env.PWDEBUG;
  const {chromium} = require('playwright');
  const code = fs.readFileSync(path.join(root, 'src/editions.js'), 'utf8');
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    message = 'Local PNG rendering failed. Check the source files and available temporary disk space.';
    const page = await browser.newPage({offline:true, serviceWorkers:'block', deviceScaleFactor:1});
    await page.route('**/*', route => route.abort());
    await page.setContent(`<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'unsafe-inline'; img-src blob:">`);
    await page.addScriptTag({content:code});
    const dimensions = {};
    for (const [label, raw] of Object.entries(images)) {
      const result = await page.evaluate(async ({encoded, isSource}) => {
        const png = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([png], {type:'image/png'}));
        try {
          // Mirror trace/trace.js decode(): default sRGB canvas, round, high-quality resize.
          const img = new Image();
          img.src = url;
          await img.decode();
          const scale = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          if (isSource) window.original = canvas;
          return {pixels:canvas.toDataURL('image/png').split(',')[1],
                  inputSide:img.naturalWidth, renderedSide:canvas.width};
        } finally {
          URL.revokeObjectURL(url);
        }
      }, {encoded:raw.toString('base64'), isSource:label === 'source'});
      fs.writeFileSync(path.join(scratch, label + '.png'), Buffer.from(result.pixels, 'base64'), privateFile);
      dimensions[label] = {inputSide:result.inputSide, renderedSide:result.renderedSide};
    }
    for (let slot = 0; slot < 16; slot++) {
      const encoded = await page.evaluate(({seed, slot}) => {
        const c = window.IGEditions.mark(window.original, seed, slot);
        return c.toDataURL('image/png').split(',')[1];
      }, {seed, slot});
      fs.writeFileSync(path.join(bank, 't' + pad(slot) + '.png'), Buffer.from(encoded, 'base64'), privateFile);
    }
    return {chrome:browser.version(), playwright:require('playwright/package.json').version,
            rendererSha256:digest(code), dimensions};
  } finally {
    await browser.close();
  }
}

async function main() {
  const {values:args} = parseArgs({options:{
    key:{type:'string'}, source:{type:'string'}, candidate:{type:'string'},
    out:{type:'string'}, help:{type:'boolean',short:'h'}
  }});
  if (args.help) return console.log(usage);
  if (!args.key || !args.source || !args.candidate || !args.out) throw Error();
  const dest = path.resolve(args.out);
  message = 'Use a new .json filename in an existing, writable directory. Existing files are never replaced.';
  if (path.extname(dest).toLowerCase() !== '.json' || fs.lstatSync(dest, {throwIfNoEntry:false})) throw Error();
  fs.accessSync(path.dirname(dest), fs.constants.W_OK);
  message = 'Choose a saved Trace Lab key in Brixxs-ImageGuard-16-v1 JSON format.';
  const key = JSON.parse(bytes(args.key, 4096).toString('utf8'));
  if (!key || key.format !== format || typeof key.seed !== 'string' || !/^[0-9a-f]{32}$/.test(key.seed)) throw Error();
  message = 'Choose two square opaque PNG files of at most 32 MiB each.';
  const images = {source:bytes(args.source, maxBytes), candidate:bytes(args.candidate, maxBytes)};
  message = 'Could not create the private temporary folder.';
  scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'imageguard-copy-'));
  const bank = path.join(scratch, 'templates');
  fs.mkdirSync(bank, {mode:0o700});
  const originals = Object.entries(images).map(([label, raw]) => {
    const file = path.join(scratch, 'input-' + label + '.png');
    fs.writeFileSync(file, raw, privateFile);
    return file;
  });
  message = 'Check the Python environment and use square, opaque, upright PNGs up to 5656 px per side.';
  runPython(['-c', validate, ...originals]);
  const rendered = await render(images, key.seed, bank);
  message = 'Local measurement failed. Check the trace dependencies and input images.';
  const source = path.join(scratch, 'source.png');
  const candidate = path.join(scratch, 'candidate.png');
  const target = path.join(scratch, 'result.json');
  runPython([path.join(root, 'research/feature_lab/identify.py'), '--source', source, '--clean', source,
             '--templates', bank, '--out', target, candidate]);
  const report = JSON.parse(fs.readFileSync(target, 'utf8'));
  const row = report.files[0];
  if (report.files.length !== 1 || report.polygon.length !== 4 || Object.keys(row.correlations).length !== 16) {
    throw Error();
  }
  const edition = row.release === null ? null : pad(Number(row.release.slice(1)) + 1);
  report.copyCheck = {format, region:'DEFAULT', edition, ...rendered,
    originalSourceSha256:digest(images.source), originalCandidateSha256:digest(images.candidate)};
  message = 'Could not write the report. Choose a new .json path. Existing files are never replaced.';
  fs.writeFileSync(dest, JSON.stringify(report, null, 2) + '\n', privateFile);
  console.log(edition ? 'Matched edition ' + edition + ' (experimental).' : 'Inconclusive. No edition assigned.');
  console.log('Report saved. The key and image pixels are not embedded.');
}

for (const name of ['SIGINT', 'SIGTERM']) {
  process.once(name, () => {
    try {cleanup();} finally {process.exit(name === 'SIGINT' ? 130 : 143);}
  });
}
main().catch(() => {
  // Avoid leaking secret inputs, filenames or Playwright arguments in error stacks.
  console.error(message);
  process.exitCode = 1;
}).finally(() => {
  try { cleanup(); }
  catch {
    console.error('Temporary folder cleanup failed. Remove the imageguard-copy- folder from your system temp directory.');
    process.exitCode = 1;
  }
});
