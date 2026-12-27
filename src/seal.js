/* ImageGuard · experimental public, zero-bit provenance signal.
   This recognizes one common pattern, not an author, a license or a unique ID. */
(function (global) {
  'use strict';
  const N = 72, P = 5, SIDE = N * P, THRESHOLD = 7;

  // Independent pseudorandom signs in a normalized image coordinate frame.
  // A fixed public seed deliberately makes no authenticity guarantee.
  const carrier = new Int8Array(N * N);
  let seed = 0x5fa9321b;
  for (let k = 0; k < carrier.length; k++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    carrier[k] = seed < 0 ? -1 : 1;
  }
  function axis(n) {
    const low = new Uint8Array(n), weight = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = Math.max(0, Math.min(N - 1, (i + 0.5) * N / n - 0.5));
      const j = low[i] = Math.min(N - 2, Math.floor(t));
      const f = t - j;
      weight[i] = f * f * (3 - 2 * f);
    }
    return { low, weight };
  }
  function blank(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function apply(sourceCanvas, strength = 1) {
    if (!Number.isFinite(strength) || strength < 0 || strength > 1.5) {
      throw new RangeError('Sterkte moet tussen 0 en 1,5 liggen.');
    }
    const { width: w, height: h } = sourceCanvas;
    const c = blank(w, h), ctx = c.getContext('2d');
    ctx.drawImage(sourceCanvas, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h), data = pixels.data;
    const ax = axis(w), ay = axis(h), amp = 2.45 * strength;
    const line = new Float32Array(N);
    for (let y = 0, i = 0; y < h; y++) {
      const row = ay.low[y] * N, t = ay.weight[y];
      for (let a = 0; a < N; a++) {
        line[a] = (1 - t) * carrier[row + a] + t * carrier[row + a + N];
      }
      for (let x = 0; x < w; x++, i += 4) {
        if (data[i + 3] < 128) continue;
        const j = ax.low[x], f = ax.weight[x];
        const d = Math.round(amp * (line[j] * (1 - f) + line[j + 1] * f));
        data[i] += d;
        data[i + 1] += d;
        data[i + 2] += d;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return c;
  }

  function residual(source) {
    const ctx = blank(SIDE, SIDE).getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, SIDE, SIDE);
    const rgba = ctx.getImageData(0, 0, SIDE, SIDE).data;
    const luma = new Float32Array(SIDE * SIDE), r = new Float32Array(luma.length);
    for (let i = 0, j = 0; i < luma.length; i++, j += 4) {
      luma[i] = (rgba[j] * 0.21 + rgba[j + 1] * 0.72 + rgba[j + 2] * 0.07) * rgba[j + 3] / 255;
    }
    // Predict smooth luminance from neighbours one cell away. Winsorization
    // limits the interference of lettering, object boundaries and texture.
    const d = SIDE * P;
    for (let y = P; y < SIDE - P; y++) {
      for (let x = P, k = y * SIDE + x; x < SIDE - P; x++, k++) {
        const near = luma[k - P] + luma[k + P] + luma[k - d] + luma[k + d];
        const far = luma[k - d - P] + luma[k - d + P] + luma[k + d - P] + luma[k + d + P];
        r[k] = Math.max(-1.35, Math.min(1.35, luma[k] - near * 0.18 - far * 0.07));
      }
    }
    return r;
  }

  // Registration tolerates small changes of border and scale, independently
  // on the two axes. Keep all sampled points inside the valid filter area.
  function makeAxes(drift, step) {
    const axes = [];
    for (let shift = -8; shift <= 8; shift += step) {
      const ix = new Int16Array(N);
      for (let i = 0; i < N; i++) {
        const x = P * (i + 0.5) - 0.5;
        ix[i] = Math.round(x + shift + drift * ((2 * x + 1) / SIDE - 1));
      }
      axes.push({ ix, shift, drift });
    }
    return axes;
  }
  const search = [[-4,-2,0,2,4].flatMap(drift => makeAxes(drift, 1))];
  // Extra same-scale hypotheses for moderate centered cuts and borders.
  for (let drift = 6; drift <= 26; drift += 2) {
    search.push(makeAxes(drift, 2), makeAxes(-drift, 2));
  }
  function correlate(r, ax, ay, fold) {
    let dp = 0, norm = 0;
    const border = ax.drift > 4 ? 8 : 4;
    for (let y = border; y < N - border; y++) {
      const offset = ay.ix[y] * SIDE;
      const base = y * N;
      for (let x = border + ((y + fold) & 1); x < N - border; x += 2) {
        const z = r[offset + ax.ix[x]];
        dp += z * carrier[base + x];
        norm += z * z;
      }
    }
    return norm < 1 ? 0 : dp / Math.sqrt(norm);
  }
  function detect(canvas) {
    const r = residual(canvas);
    let axBest, ayBest, peak = -Infinity;
    for (const axes of search) for (const ay of axes) {
      for (const ax of axes) {
        const s = correlate(r, ax, ay, 0);
        if (s > peak) {
          peak = s;
          axBest = ax;
          ayBest = ay;
        }
      }
    }
    // Only the *other* half of the grid votes on the final result.
    const score = correlate(r, axBest, ayBest, 1);
    return {
      score, found: score >= THRESHOLD && peak >= THRESHOLD,
      threshold: THRESHOLD, alignmentScore: peak,
      alignment: {
        dx: axBest.shift / SIDE, dy: ayBest.shift / SIDE,
        scaleX: 1 + 2 * axBest.drift / SIDE, scaleY: 1 + 2 * ayBest.drift / SIDE
      }
    };
  }
  global.IGSeal = Object.freeze({ apply, detect });
})(window);
