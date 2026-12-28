// Pipe one RGB quartet into the current editor and return only the two repaired quartets.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../../../src/halo.js');
const side = 96, pixels = side * side;
const record = Buffer.alloc(2 + 4 * pixels * 3);
function render() {
  const boxes = [{x: record[0], y: record[1], width: 16, height: 16}];
  const output = Buffer.alloc(2 * (record.length - 2));
  let pos = 2;
  for (let direction = 0; direction < 4; direction++) {
    const data = new Uint8ClampedArray(4 * pixels);
    for (let k = 0; k < data.length; k += 4) {
      data[k] = record[pos++]; data[k+1] = record[pos++]; data[k+2] = record[pos++];
      data[k+3] = 255;
    }
    for (let aligned = 0; aligned < 2; aligned++) {
      const steps = aligned ? [{type: 'jpeg', grid: 'aligned'}] : [];
      const result = window.IGHalo.apply({width: side, height: side, data}, {boxes, steps});
      let dst = (4 * aligned + direction) * 3 * pixels;
      for (let k = 0; k < data.length; k += 4) {
        output[dst++] = result.data[k];
        output[dst++] = result.data[k+1];
        output[dst++] = result.data[k+2];
      }
    }
  }
  process.stdout.write(output);
}

let offset = 0, quartets = 0;
process.stdin.on('data', chunk => {
  for (let i = 0; i < chunk.length;) {
    const n = Math.min(chunk.length - i, record.length - offset);
    chunk.copy(record, offset, i, i + n);
    i += n;
    offset += n;
    if (offset === record.length) {
      render();
      offset = 0;
      quartets++;
    }
  }
});
process.stdin.on('end', () => {
  assert.equal(offset, 0);
  assert.equal(quartets, 768);
});
