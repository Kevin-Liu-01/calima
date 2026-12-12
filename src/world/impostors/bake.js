/**
 * M3.11 (area F, EF8): THE IMPOSTOR BAKE. A software rasteriser that photographs a tree (laurel.js's arrays) from the
 * N x N views of octa.js and writes two atlases with their mip chains:
 *
 *   albedo  N*F square, RGBA: the tree's colour (its vertex colour, AO included) and its coverage in alpha
 *   normal  N*F/2 square, RGBA: the visible surface's normal in the FRAME's basis (right, up, toward the eye),
 *           x in R and y in G (z = +sqrt(1 - x^2 - y^2) in the shader; B is 0); in A the surface's depth toward the
 *           frame's eye, z / (R PAD) mapped to 0..1. The depth lets the shader move each of the three blended views'
 *           sample onto the surface the eye's ray meets (one parallax step, twice), so the blend does not ghost
 *
 * Each frame is rasterised at SS x its albedo size (front faces only: every laurel material is FrontSide) with a
 * depth buffer, then box-filtered down. Mips are filtered frame by frame (a frame's 2x2 never reaches a neighbour),
 * colour weighted by coverage, empty texels filled from the coarser level (push-pull, so bilinear filtering and mips
 * never pull in black), and alpha rescaled per frame and level so the share of texels at or over the alpha test (0.5)
 * stays the level-0 share: a far tree keeps its outline instead of thinning to nothing. The chain stops where a frame
 * is one texel (at 1536 / 12 frames that is 8 levels); WebGL2 accepts the short chain because three allocates the
 * texture with texStorage2D at the number of levels given.
 *
 * Pure (no three, no DOM): it runs in Node (the recipe and the tests) and in a worker (the test page).
 *
 * (R-M4-22) With `atlas` (src/world/cloudline/leafcard.js), triangles whose `bark` flag is between 0.1 and 0.5 are
 * alpha-cut cards: seen from both sides, their texel read from the atlas at their `uv` (dropped under alpha 0.5) and
 * multiplied into the vertex colour. `geo.bakeColor`, when given, is used in place of `geo.color`.
 *
 *   bakeImpostor(geo, { n = 12, frame = 128, ss = 4, atlas }) -> { n, frame, albedo: [{ width, height, data }], normal: [...],
 *       centre, radius, pad, ms, coverage }
 */
import { decodeView, frameBasis, PAD } from './octa.js';

export function bakeImpostor(geo, { n = 12, frame = 128, ss = 4, atlas = null } = {}) {
  const t0 = Date.now();
  const F = frame, S = F * ss, NF = F / 2;
  const A0 = new Float32Array(N2(n * F) * 4);             // albedo level 0: r, g, b (linear), a
  const M0 = new Float32Array(N2(n * NF) * 4);            // normal level 0: x, y, z, coverage
  const W = n * F, WN = n * NF;
  const depth = new Float32Array(S * S), col = new Float32Array(S * S * 3), nrm = new Float32Array(S * S * 3);
  const cov = new Uint8Array(S * S);
  const { position: P, normal: Nn } = geo;
  const Cc = geo.bakeColor || geo.color;
  // (R-M4-22) alpha-cut cards: a triangle whose `bark` flag is under 0.5 and over 0.1 is a card, seen from both sides,
  // its texel taken from `atlas` (leafcard.js: sRGB colour, alpha cut at 0.5) at its interpolated uv
  const UV = atlas ? geo.uv : null, KB = atlas ? geo.bark : null;
  const isCard = (v) => KB && KB[v] > 0.1 && KB[v] < 0.5;
  const AL = atlas ? atlas.colour[0] : null;
  const s2l = (x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = s2l(i / 255);
  const C = geo.centre, half = geo.radius * PAD;
  const T = P.length / 9;
  const sx = new Float32Array(T * 3), sy = new Float32Array(T * 3), sz = new Float32Array(T * 3);
  const coverage = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = decodeView((i + 0.5) / n, (j + 0.5) / n);
    const { right, up } = frameBasis(d);
    depth.fill(-Infinity); cov.fill(0);
    for (let v = 0; v < T * 3; v++) {
      const x = P[v * 3] - C[0], y = P[v * 3 + 1] - C[1], z = P[v * 3 + 2] - C[2];
      sx[v] = ((x * right[0] + y * right[1] + z * right[2]) / half * 0.5 + 0.5) * S;
      sy[v] = ((x * up[0] + y * up[1] + z * up[2]) / half * 0.5 + 0.5) * S;
      sz[v] = x * d[0] + y * d[1] + z * d[2];
    }
    // (M4 area I, EN1) the same arithmetic as before, term for term (the bake is byte-identical: tools/perf/bake-encode.test.mjs
    // and the laurel's hash in its commit), with each triangle's and each row's constants read once
    const r0 = right[0], r1 = right[1], r2 = right[2], u0 = up[0], u1 = up[1], u2 = up[2], d0 = d[0], d1 = d[1], d2 = d[2];
    for (let t = 0; t < T; t++) {
      const a = t * 3, b = a + 1, c = a + 2;
      const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
      let area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      const card = isCard(a);
      if (card && area < 0) area = -area;                          // a card is seen from both sides
      else if (area <= 1e-9) continue;                             // back face or degenerate
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(S - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(S - 1, Math.ceil(Math.max(y0, y1, y2)));
      const inv = 1 / ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0));
      const za = sz[a], zb = sz[b], zc = sz[c];
      const ca0 = Cc[a * 3], ca1 = Cc[a * 3 + 1], ca2 = Cc[a * 3 + 2], cb0 = Cc[b * 3], cb1 = Cc[b * 3 + 1], cb2 = Cc[b * 3 + 2], cc0 = Cc[c * 3], cc1 = Cc[c * 3 + 1], cc2 = Cc[c * 3 + 2];
      const na0 = Nn[a * 3], na1 = Nn[a * 3 + 1], na2 = Nn[a * 3 + 2], nb0 = Nn[b * 3], nb1 = Nn[b * 3 + 1], nb2 = Nn[b * 3 + 2], nc0 = Nn[c * 3], nc1 = Nn[c * 3 + 1], nc2 = Nn[c * 3 + 2];
      const ua = card ? UV[a * 2] : 0, va = card ? UV[a * 2 + 1] : 0, ub = card ? UV[b * 2] : 0, vb = card ? UV[b * 2 + 1] : 0, uc = card ? UV[c * 2] : 0, vc = card ? UV[c * 2 + 1] : 0;
      for (let py = minY; py <= maxY; py++) {
        const cy = py + 0.5;
        const e0 = y0 - cy, e1 = y1 - cy, e2 = y2 - cy;
        const row = py * S;
        for (let px = minX; px <= maxX; px++) {
          const cx = px + 0.5;
          const w0 = ((x1 - cx) * e2 - (x2 - cx) * e1) * inv;
          if (w0 < 0) continue;
          const w1 = ((x2 - cx) * e0 - (x0 - cx) * e2) * inv;
          if (w1 < 0) continue;
          const w2 = 1 - w0 - w1;
          if (w2 < 0) continue;
          const z = w0 * za + w1 * zb + w2 * zc;
          const k = row + px;
          if (z <= depth[k]) continue;
          let tr = 1, tg = 1, tb = 1;
          if (card) {
            const u = w0 * ua + w1 * ub + w2 * uc, v = w0 * va + w1 * vb + w2 * vc;
            const X = Math.min(AL.width - 1, Math.max(0, Math.floor(u * AL.width))), Y = Math.min(AL.height - 1, Math.max(0, Math.floor(v * AL.height)));
            const o = (Y * AL.width + X) * 4;
            if (AL.data[o + 3] < 128) continue;
            tr = LIN[AL.data[o]]; tg = LIN[AL.data[o + 1]]; tb = LIN[AL.data[o + 2]];
          }
          depth[k] = z; cov[k] = 1;
          const k3 = k * 3;
          col[k3] = (w0 * ca0 + w1 * cb0 + w2 * cc0) * tr;
          col[k3 + 1] = (w0 * ca1 + w1 * cb1 + w2 * cc1) * tg;
          col[k3 + 2] = (w0 * ca2 + w1 * cb2 + w2 * cc2) * tb;
          const nx = w0 * na0 + w1 * nb0 + w2 * nc0;
          const ny = w0 * na1 + w1 * nb1 + w2 * nc1;
          const nz = w0 * na2 + w1 * nb2 + w2 * nc2;
          nrm[k3] = nx * r0 + ny * r1 + nz * r2;
          nrm[k3 + 1] = nx * u0 + ny * u1 + nz * u2;
          nrm[k3 + 2] = nx * d0 + ny * d1 + nz * d2;
        }
      }
    }
    // down to the albedo frame (ss x ss) and the normal frame (2ss x 2ss)
    let covered = 0;
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
      let r = 0, g = 0, b = 0, m = 0;
      for (let yy = 0; yy < ss; yy++) for (let xx = 0; xx < ss; xx++) {
        const k = (y * ss + yy) * S + x * ss + xx;
        if (!cov[k]) continue;
        m++; r += col[k * 3]; g += col[k * 3 + 1]; b += col[k * 3 + 2];
      }
      const o = ((j * F + y) * W + i * F + x) * 4;
      if (m) { A0[o] = r / m; A0[o + 1] = g / m; A0[o + 2] = b / m; }
      A0[o + 3] = m / (ss * ss);
      if (A0[o + 3] >= 0.5) covered++;
    }
    coverage.push(covered / (F * F));
    const s2 = ss * 2;
    for (let y = 0; y < NF; y++) for (let x = 0; x < NF; x++) {
      let nx = 0, ny = 0, nz = 0, dz = 0, m = 0;
      for (let yy = 0; yy < s2; yy++) for (let xx = 0; xx < s2; xx++) {
        const k = (y * s2 + yy) * S + x * s2 + xx;
        if (!cov[k]) continue;
        m++; nx += nrm[k * 3]; ny += nrm[k * 3 + 1]; nz += nrm[k * 3 + 2]; dz += depth[k];
      }
      const o = ((j * NF + y) * WN + i * NF + x) * 4;
      if (m) {
        const l = Math.hypot(nx, ny, Math.max(0, nz)) || 1;          // a normal facing away from the eye lies in the frame's plane
        M0[o] = nx / l; M0[o + 1] = ny / l; M0[o + 2] = Math.max(-1, Math.min(1, dz / m / half));
      }
      M0[o + 3] = m / (s2 * s2);
    }
  }
  const albedo = chain(A0, W, n, F, 'albedo');
  const normal = chain(M0, WN, n, NF, 'normal');
  return { n, frame: F, normalFrame: NF, albedo, normal, centre: [...C], radius: geo.radius, pad: PAD, ms: Date.now() - t0, coverage };
}

function N2(w) { return w * w; }

/**
 * The mip chain of one atlas, frame by frame, as float RGBA levels (see the file's head). For 'albedo' the levels
 * hold linear colour and alpha; for 'normal' the frame-space normal's x, y and the depth, and coverage in w.
 */
function chain(L0, W, n, F, kind) {
  const levels = [{ width: W, height: W, data: L0, raw: L0 }];
  // level-0 share at the alpha test, per frame
  const share0 = shares(L0, W, n, F);
  let w = W, f = F, prev = L0;
  while (f > 1) {
    const w2 = w / 2, f2 = f / 2;
    const raw = new Float32Array(w2 * w2 * 4);
    for (let y = 0; y < w2; y++) for (let x = 0; x < w2; x++) {
      let a = 0, r = 0, g = 0, b = 0;
      for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) {
        const o = ((y * 2 + yy) * w + x * 2 + xx) * 4;
        const ca = prev[o + 3];
        a += ca;
        r += prev[o] * ca; g += prev[o + 1] * ca; b += prev[o + 2] * ca;   // colour, normal and depth weighted by coverage
      }
      const o = (y * w2 + x) * 4;
      if (a > 0) { raw[o] = r / a; raw[o + 1] = g / a; raw[o + 2] = b / a; }
      raw[o + 3] = a / 4;
    }
    levels.push({ width: w2, height: w2, raw, data: null });
    prev = raw; w = w2; f = f2;
  }
  // alpha that keeps each frame's share over the test (albedo only; the normal atlas carries no test)
  for (let l = 0; l < levels.length; l++) {
    const L = levels[l];
    const out = new Float32Array(L.raw);
    if (kind === 'albedo' && l > 0) {
      const fl = F >> l;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const target = share0[j * n + i];
        let lo = 0.25, hi = 8;
        for (let it = 0; it < 18; it++) {
          const s = (lo + hi) / 2;
          if (frameShare(L.raw, L.width, i, j, fl, s) > target) hi = s; else lo = s;
        }
        const s = (lo + hi) / 2;
        for (let y = 0; y < fl; y++) for (let x = 0; x < fl; x++) {
          const o = ((j * fl + y) * L.width + i * fl + x) * 4 + 3;
          out[o] = Math.min(1, L.raw[o] * s);
        }
      }
    }
    L.data = out;
  }
  // push-pull: empty texels take the colour of their parent (coarse to fine)
  for (let l = levels.length - 2; l >= 0; l--) {
    const L = levels[l], U = levels[l + 1];
    for (let y = 0; y < L.height; y++) for (let x = 0; x < L.width; x++) {
      const o = (y * L.width + x) * 4;
      if (L.raw[o + 3] > 0) continue;
      const u = ((y >> 1) * U.width + (x >> 1)) * 4;
      L.data[o] = U.data[u]; L.data[o + 1] = U.data[u + 1]; L.data[o + 2] = U.data[u + 2];
    }
  }
  return levels.map((L) => ({ width: L.width, height: L.height, data: L.data }));
}

function shares(L, W, n, F) {
  const out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out.push(frameShare(L, W, i, j, F, 1));
  return out;
}
function frameShare(L, W, i, j, f, s) {
  let c = 0;
  for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) if (L[((j * f + y) * W + i * f + x) * 4 + 3] * s >= 0.5) c++;
  return c / (f * f);
}

/** linear -> sRGB, 0..1 */
export function toSRGB(v) {
  v = Math.max(0, Math.min(1, v));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/**
 * (M4 area I, EN1: the bake's share of the Cloudline's build) THE sRGB ENCODE AS A TABLE, EXACT. The 8-bit sRGB value
 * of a linear value v is Math.round(toSRGB(v) * 255), a step function of v: it is k for v from SRGB8_STEP[k] up to the
 * next step. Each step is found once, by bisection on the doubles with toSRGB itself, so the table gives the same byte
 * as the formula for every input (tools/perf/bake-encode.test.mjs checks every float32 round each step), in 8
 * comparisons in place of a Math.pow per channel (the encode was 230-460 ms of the laurel's 8-bit pack in Node).
 */
const enc8 = (v) => Math.round(toSRGB(v) * 255);
export const SRGB8_STEP = (() => {
  const T = new Float64Array(256);
  T[0] = -Infinity;
  for (let k = 1; k < 256; k++) {
    let lo = 0, hi = 1;                 // enc8(lo) < k <= enc8(hi)
    for (let it = 0; it < 200; it++) {
      const mid = (lo + hi) / 2;
      if (mid <= lo || mid >= hi) break;
      if (enc8(mid) >= k) hi = mid; else lo = mid;
    }
    T[k] = hi;
  }
  return T;
})();
/** The 8-bit sRGB value of linear v (the same byte as Math.round(toSRGB(v) * 255); NaN gives 0, as a Uint8Array stores it). */
export function srgb8(v) {
  if (!(v >= SRGB8_STEP[1])) return 0;
  let lo = 1, hi = 255;                 // the largest k with SRGB8_STEP[k] <= v
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (SRGB8_STEP[m] <= v) lo = m; else hi = m - 1; }
  return lo;
}
const unorm8 = (v) => Math.round((Math.max(-1, Math.min(1, v)) * 0.5 + 0.5) * 255);

/**
 * The float levels as 8-bit RGBA: albedo in sRGB with alpha; normals as (x, y, 0, depth) in 0..255.
 * @param {{ width: number, height: number, data: Float32Array }[]} levels
 * @param {'albedo' | 'normal'} kind
 */
export function toRGBA8(levels, kind) {
  return levels.map((L) => {
    const n = L.width * L.height, out = new Uint8Array(n * 4), s = L.data;
    if (kind === 'albedo') {
      for (let k = 0; k < n; k++) {
        const o = k * 4;
        out[o] = srgb8(s[o]); out[o + 1] = srgb8(s[o + 1]); out[o + 2] = srgb8(s[o + 2]);
        out[o + 3] = Math.round(Math.max(0, Math.min(1, s[o + 3])) * 255);
      }
    } else {
      for (let k = 0; k < n; k++) {
        const o = k * 4;
        out[o] = unorm8(s[o]); out[o + 1] = unorm8(s[o + 1]); out[o + 2] = 0; out[o + 3] = unorm8(s[o + 2]);
      }
    }
    return { width: L.width, height: L.height, data: out };
  });
}
