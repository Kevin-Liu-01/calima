// M3.11 (area F, EF8): the impostor path's Node rows: the view grid's math, the test laurel, the bake and the BC3 blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeView, encodeView, blendFrames, frameBasis, ELEV_MIN_DEG } from './octa.js';
import { laurelGeometry } from './laurel.js';
import { bakeImpostor, toRGBA8 } from './bake.js';
import { encodeBC3, decodeBC3 } from './bc.js';

test('the view grid: encode undoes decode at every frame centre, and the rim sits at -25 deg', () => {
  const n = 12;
  let minElev = 90;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const g = [(i + 0.5) / n, (j + 0.5) / n];
    const d = decodeView(...g);
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9);
    const e = encodeView(...d);
    assert.ok(Math.abs(e[0] - g[0]) < 1e-6 && Math.abs(e[1] - g[1]) < 1e-6, `frame ${i},${j}: ${e} vs ${g}`);
    minElev = Math.min(minElev, Math.asin(d[1]) * 180 / Math.PI);
  }
  const corner = decodeView(1, 0.5);
  assert.ok(Math.abs(Math.asin(corner[1]) * 180 / Math.PI - ELEV_MIN_DEG) < 1e-6);
  assert.ok(minElev > ELEV_MIN_DEG && minElev < ELEV_MIN_DEG + 12);
});

// (M4 wave 24) The basis row draws views at random over the whole -20..90 deg range. frameBasis takes its fallback
// (right = +X) when the view's ground length is under 1e-4 (within 0.0057 deg of straight up); there it is off the view
// by up to that 1e-4, so a view in that band is held to 3e-4 and every other view to 1e-6. The old row held every view
// to 1e-6 and drew from Math.random with no seed: it failed about 2.8 % of runs (24 of 400,000 draws, all in the band).
// (fix round: a single fixed seed proved one draw only) Each run now draws 500 views from 32 fixed seeds AND from a
// fresh seed of its own (printed on a failure; IMPOSTOR_SEED=<n> replays it), plus a fixed elevation x azimuth sweep
// that walks into the band from both sides.
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FRESH = process.env.IMPOSTOR_SEED != null ? Number(process.env.IMPOSTOR_SEED) | 0 : (Math.random() * 0x7fffffff) | 0;
const SEEDS = [...Array.from({ length: 32 }, (_, i) => 0x0c7a + i * 7919), FRESH];

const viewRow = (d, tag) => {
  const g = encodeView(...d);
  const f = blendFrames(g[0], g[1], 12);
  assert.equal(f.length, 3, tag);
  const s = f.reduce((x, y) => x + y[2], 0);
  assert.ok(Math.abs(s - 1) < 1e-9 && f.every((x) => x[2] >= -1e-9), `${tag}: weights ${f.map((x) => x[2])}`);
  const { right, up } = frameBasis(d);
  const c = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]];
  const off = Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]);
  const bound = Math.hypot(d[0], d[2]) < 1e-4 ? 3e-4 : 1e-6;
  assert.ok(off < bound, `${tag}: right x up is ${off} off the view (bound ${bound})`);
};

test('the view grid: three frames, weights >= 0 summing to 1; the basis is orthonormal with right x up = the view', () => {
  for (const seed of SEEDS) {
    const rand = rng(seed);
    for (let k = 0; k < 500; k++) {
      const e = (-20 + rand() * 110) * Math.PI / 180, a = rand() * Math.PI * 2;
      viewRow([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], `seed ${seed}${seed === FRESH ? ' (this run\'s own; IMPOSTOR_SEED=' + seed + ' replays it)' : ''} draw ${k}`);
    }
  }
});

test('the view grid: a fixed sweep, -20..90 deg by 0.5 deg and on into the last 0.01 deg, 72 azimuths each', () => {
  const elev = [];
  for (let e = -20; e < 90; e += 0.5) elev.push(e);
  for (let k = 1; k <= 40; k++) elev.push(90 - 0.01 * Math.pow(0.8, k));   // 0.008 deg .. 1.3e-6 deg short of straight up
  elev.push(90);
  for (const ed of elev) for (let i = 0; i < 72; i++) {
    const e = ed * Math.PI / 180, a = (i / 72) * Math.PI * 2;
    viewRow([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], `elev ${ed} az ${i * 5}`);
  }
});

test('the view grid: straight up takes the +X fallback exactly, and the views beside it stay within its 1e-4', () => {
  const cross = (r, u) => [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
  const off = (c, d) => Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]);
  const top = frameBasis([0, 1, 0]);
  assert.deepEqual(top.right, [1, 0, 0]);
  assert.ok(off(cross(top.right, top.up), [0, 1, 0]) < 1e-12);
  for (let k = 0; k < 64; k++) {
    const h = 1e-4 * (k + 0.5) / 64, a = (k / 64) * Math.PI * 2;
    const d = [h * Math.cos(a), Math.sqrt(1 - h * h), h * Math.sin(a)];
    const { right, up } = frameBasis(d);
    assert.ok(off(cross(right, up), d) < 3e-4, `h ${h}`);
  }
});

test('the test laurel: the same seed gives the same tree; under 5,000 triangles; a 10-15 m crown', () => {
  const a = laurelGeometry({ seed: 7 }), b = laurelGeometry({ seed: 7 });
  assert.deepEqual(a.position.slice(0, 300), b.position.slice(0, 300));
  assert.equal(a.tris, b.tris);
  assert.ok(a.tris < 5000, `${a.tris} triangles`);
  assert.ok(a.height > 10 && a.height < 15, `height ${a.height}`);
});

test('the bake: every frame holds the tree; mips keep the share over the alpha test; BC3 within 3/255 on average', () => {
  const geo = laurelGeometry({ seed: 7 });
  const b = bakeImpostor(geo, { n: 6, frame: 64, ss: 2 });
  assert.equal(b.albedo.length, 7);           // 384 .. 6: a frame of one texel at the last level
  assert.equal(b.albedo[b.albedo.length - 1].width, 6);
  assert.ok(Math.min(...b.coverage) > 0.1, `coverage ${Math.min(...b.coverage)}`);
  // the share of texels over 0.5 at level 3 stays within 3 points of level 0's, frame by frame
  const share = (L, f, i, j) => { let c = 0; for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) if (L.data[((j * f + y) * L.width + i * f + x) * 4 + 3] >= 0.5) c++; return c / (f * f); };
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) assert.ok(Math.abs(share(b.albedo[3], 8, i, j) - share(b.albedo[0], 64, i, j)) < 0.03);
  const a8 = toRGBA8(b.albedo, 'albedo')[0];
  const back = decodeBC3(encodeBC3(a8.data, a8.width, a8.height), a8.width, a8.height);
  let e = 0;
  for (let k = 0; k < back.length; k++) e += Math.abs(back[k] - a8.data[k]);
  assert.ok(e / back.length < 3, `mean error ${e / back.length}`);
});

test('the atlas at the slope page\'s settings (12 x 12 views, 128 px colour, 64 px normals, BC3) is under 6 MB with its mips', () => {
  const chain = (w, f) => { let s = 0; for (; f >= 1; w /= 2, f /= 2) s += w * w; return s; };   // one byte a texel
  const bytes = chain(12 * 128, 128) + chain(12 * 64, 64);
  assert.ok(bytes <= 6e6, `${bytes} bytes`);
  assert.equal(bytes, 3932064);
});
