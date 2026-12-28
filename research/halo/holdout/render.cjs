// Pipe ten input RGB frames through two treatments. Return pixels alone.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../../../src/halo.js');
const side = 96, bytes = side * side * 3;
const record = Buffer.alloc(4 + 10 * bytes);
function render() {
  const [x, y, width, height] = record;
  const boxes = [{x, y, width, height}];
  const output = Buffer.alloc(20 * bytes);
  let pos = 4;
  for (let digit = 0; digit < 10; digit++) {
    const data = new Uint8ClampedArray(4 * side * side);
    for (let k = 0; k < data.length; k += 4) {
      data[k] = record[pos++]; data[k+1] = record[pos++]; data[k+2] = record[pos++];
      data[k+3] = 255;
    }
    for (let aligned = 0; aligned < 2; aligned++) {
      const steps = aligned ? [{type: 'jpeg', grid: 'aligned'}] : [];
      const result = window.IGHalo.apply({width: side, height: side, data}, {boxes, steps});
      let dst = (10 * aligned + digit) * bytes;
      for (let k = 0; k < data.length; k += 4) {
        output[dst++] = result.data[k];
        output[dst++] = result.data[k+1];
        output[dst++] = result.data[k+2];
      }
    }
  }
  process.stdout.write(output);
}

let offset = 0, groups = 0;
process.stdin.on('data', chunk => {
  for (let i = 0; i < chunk.length;) {
    const n = Math.min(chunk.length - i, record.length - offset);
    chunk.copy(record, offset, i, i + n);
    i += n;
    offset += n;
    if (offset === record.length) {
      render();
      offset = 0;
      groups++;
    }
  }
});
process.stdin.on('end', () => {
  assert.equal(offset, 0);
  assert.equal(groups, 6 * 9 * 8 * 4);
});
