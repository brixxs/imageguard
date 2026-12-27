#!/usr/bin/env node
import { applyContour, limits } from './index.js';
import { stdin, stdout, stderr, argv } from 'node:process';

const usage = 'Usage: imageguard-contour WIDTH HEIGHT MODE X,Y,W,H [X,Y,W,H ...] < input.rgba > output.rgba\n'
  + 'Modes: fine, medium, strong, open. Input and output use opaque RGBA8. JSON report on stderr.\n';

async function main(args) {
  if (args.length === 1 && args[0] === '--help') return stdout.write(usage);
  const [w, h, mode, ...raw] = args;
  const width = Number(w), height = Number(h);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 ||
      width*height > 4194304 || !Object.hasOwn(limits, mode) || !raw.length || raw.length > 1024)
    throw new Error(usage.trim());
  const boxes = raw.map(str => {
    const box = str.split(',').map(x => x.trim() ? Number(x) : NaN);
    if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0)
      throw new Error('Expected each box as X,Y,W,H with positive width and height');
    return box;
  });
  if (stdin.isTTY || stdout.isTTY) throw new Error('Redirect both binary streams. ' + usage.trim());
  const data = new Uint8Array(width*height*4);
  let offset = 0;
  for await (const chunk of stdin) {
    if (offset+chunk.length > data.length) throw new Error('Unexpected extra bytes after image');
    data.set(chunk, offset);
    offset += chunk.length;
  }
  if (offset !== data.length) throw new Error('Incomplete RGBA image');
  const result = applyContour({ data, width, height }, { boxes, mode });
  if (!result.report.selected) throw new Error('No complete 4 x 4 cells in these boxes');
  stdout.write(result.data);
  stderr.write(JSON.stringify(result.report)+'\n');
}

main(argv.slice(2)).catch(error => {
  stderr.write(error.message+'\n');
  process.exitCode = 1;
});
