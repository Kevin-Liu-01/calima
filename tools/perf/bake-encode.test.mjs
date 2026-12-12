/**
 * (M4 area I, EN1) The impostor bake's 8-bit sRGB encode (src/world/impostors/bake.js srgb8, toRGBA8) gives the same
 * byte as the formula it replaced, Math.round(toSRGB(v) * 255), for every float32 within 4096 steps of each of the 255
 * thresholds, for 200 000 more float32 values across and outside 0..1, and for NaN and the infinities; and the laurel's
 * whole bake packs to the same bytes as the formula packs it.
 *
 *   node --test tools/perf/bake-encode.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { toSRGB, srgb8, SRGB8_STEP, toRGBA8, bakeImpostor } from '../../src/world/impostors/bake.js';

const formula = (v) => { const b = new Uint8Array(1); b[0] = Math.round(toSRGB(v) * 255); return b[0]; };

test('srgb8 is the formula\'s byte at every float32 round each threshold', () => {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  let n = 0;
  for (let k = 1; k < 256; k++) {
    f[0] = SRGB8_STEP[k];
    const mid = u[0];
    for (let d = -4096; d <= 4096; d++) {
      u[0] = mid + d;
      const v = f[0];
      assert.equal(srgb8(v), formula(v), `v=${v} near step ${k}`);
      n++;
    }
  }
  assert.ok(n > 2e6);
});

test('srgb8 is the formula\'s byte across the range, outside it, and at NaN and the infinities', () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const f = new Float32Array(1);
  for (let i = 0; i < 200000; i++) { f[0] = rnd() * 1.4 - 0.2; assert.equal(srgb8(f[0]), formula(f[0])); }
  for (const v of [NaN, Infinity, -Infinity, 0, -0, 1, 1e-30, 0.0031308]) assert.equal(srgb8(v), formula(v), String(v));
});

test('a bake packs to the same bytes as the formula packs it (albedo and normal)', () => {
  // a small two-triangle card and a box, baked small
  const P = [], N = [], C = [];
  const quad = (a, b, c, d, n, col) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); N.push(...n); C.push(...col); } };
  quad([-1, 0, 1], [1, 0, 1], [1, 2, 1], [-1, 2, 1], [0, 0, 1], [0.6, 0.3, 0.1]);
  quad([1, 0, -1], [-1, 0, -1], [-1, 2, -1], [1, 2, -1], [0, 0, -1], [0.05, 0.5, 0.2]);
  quad([1, 0, 1], [1, 0, -1], [1, 2, -1], [1, 2, 1], [1, 0, 0], [0.9, 0.8, 0.02]);
  const geo = { position: new Float32Array(P), normal: new Float32Array(N), color: new Float32Array(C), centre: [0, 1, 0], radius: 1.8 };
  const b = bakeImpostor(geo, { n: 4, frame: 32, ss: 2 });
  const A = toRGBA8(b.albedo, 'albedo');
  for (let l = 0; l < b.albedo.length; l++) {
    const s = b.albedo[l].data, o = A[l].data;
    for (let k = 0; k < s.length; k += 4) {
      assert.equal(o[k], formula(s[k])); assert.equal(o[k + 1], formula(s[k + 1])); assert.equal(o[k + 2], formula(s[k + 2]));
      assert.equal(o[k + 3], Math.round(Math.max(0, Math.min(1, s[k + 3])) * 255));
    }
  }
  const Nn = toRGBA8(b.normal, 'normal'), u = (v) => Math.round((Math.max(-1, Math.min(1, v)) * 0.5 + 0.5) * 255);
  for (let l = 0; l < b.normal.length; l++) {
    const s = b.normal[l].data, o = Nn[l].data;
    for (let k = 0; k < s.length; k += 4) { assert.equal(o[k], u(s[k])); assert.equal(o[k + 1], u(s[k + 1])); assert.equal(o[k + 2], 0); assert.equal(o[k + 3], u(s[k + 2])); }
  }
});
