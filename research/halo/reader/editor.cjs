// Supplement to run.py --editor. The reader never sees an inpainted pixel.
// Check every exterior byte, not just its 4 strips, against the actual engine.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../../../src/halo.js');
const {apply} = window.IGHalo;
const side = 96, pixels = side * side;
const record = Buffer.alloc(2 + 4 * pixels * 3);
const modes = ['tight', 'aligned', 'unknown'];

function check() {
  const x = record[0], y = record[1];
  const frames = Array.from({length: 4}, (_, i) => {
    const data = new Uint8ClampedArray(4 * pixels);
    let pos = 2 + i * pixels * 3;
    for (let k = 0; k < data.length; k += 4) {
      data[k] = record[pos++]; data[k+1] = record[pos++]; data[k+2] = record[pos++];
      data[k+3] = 255;
    }
    return {width: side, height: side, data};
  });
  for (const grid of modes) {
    const steps = grid === 'tight' ? [] : [{type: 'jpeg', grid}];
    const boxes = [{x, y, width: 16, height: 16}];
    const left = grid === 'aligned' ? (x & ~15) - 1 : x - (grid === 'tight' ? 0 : 16);
    const top = grid === 'aligned' ? (y & ~15) - 1 : y - (grid === 'tight' ? 0 : 16);
    const right = grid === 'aligned' ? ((x + 31) & ~15) + 1 : x + (x - left) + 16;
    const bottom = grid === 'aligned' ? ((y + 31) & ~15) + 1 : y + (y - top) + 16;
    const seen = [];
    for (const frame of frames) {
      const original = Buffer.from(frame.data);
      const result = apply(frame, {boxes, steps});
      assert.deepEqual(result.boxes, [{x: left, y: top, width: right-left, height: bottom-top}]);
      assert.equal(result.report.excluded, (right-left) * (bottom-top));
      assert(result.report.changed > 0);
      const output = Buffer.from(result.data.buffer);
      for (let v = 0; v < side; v++) {
        for (let u = 0; u < side; u++) {
          if (v >= top && v < bottom && u >= left && u < right) continue;
          const k = 4 * (v * side + u);
          if (output.readUInt32LE(k) !== original.readUInt32LE(k))
            throw Error('Exterior pixel changed in ' + grid);
        }
      }
      if (!seen.some(previous => previous.equals(output))) seen.push(output);
    }
    assert.equal(seen.length, grid === 'tight' ? 4 : 1);
  }
}

let offset = 0, quartets = 0;
process.stdin.on('data', chunk => {
  for (let i = 0; i < chunk.length;) {
    const n = Math.min(chunk.length - i, record.length - offset);
    chunk.copy(record, offset, i, i + n);
    i += n;
    offset += n;
    if (offset === record.length) {
      check();
      offset = 0;
      quartets++;
    }
  }
});
process.stdin.on('end', () => {
  assert.equal(offset, 0);
  assert.equal(quartets, 2304);
  console.log('Editor verified on ' + quartets + ' JPEG quartets, three masks, all exterior pixels.');
});
