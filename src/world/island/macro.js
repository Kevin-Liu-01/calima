/**
 * THE LAND'S MACRO MAP (M4 build-out 2, the director's row 21: "seen from height, the far field and the caldera flank
 * are one smooth tan, with no macro variation"). One more 512² layer of the ground's mask array (terrain.js MASKS,
 * layer 4), read from the finished height grid at boot, that the ground shader turns into the land's large shapes:
 *
 *   R  gully      a cut down a slope: the ground at 6 m round a point stands over it (and at 16 m for the broad ones);
 *                 only on slopes, so a flat floor or a basin is no gully. The shader darkens and cools it
 *   G  scree      a talus fan: a moderate slope (11-48 deg) with a cliff (over 45 deg) 6-20 m above it up its fall line,
 *                 so the fan spreads from the cliff's foot. The shader lays it paler and greyer
 *   B  ridge      a crest or knoll: the ground at 6 m stands under it. Lichen crusts it in the shader
 *   A  runnel     the slope's erosion grain (fix round, the blind judge on F03 and F32: "blotches of one size, like
 *                 camouflage; no gully structure"): value noise at 8 and 16 m smeared down the fall line (a line
 *                 integral along the downhill direction, 2 x 12 steps of 4 m, so a streak is 8-16 m wide and 60-100 m
 *                 long and bends with the slope), 0.5 on the flat. The shader lays it as runnels and ribs down every real slope
 *
 * 2 m a texel over the world square (WORLD_SIZE). Heights are read once at each texel centre (bilinear off the 1.94 m
 * render grid), then every term is integer offsets in that 512² array. Pure: no THREE, so Node reads it.
 */
import { WORLD_SIZE } from './extent.js';

export const MACRO_N = 512;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * @param {Float32Array} H     the render grid's heights (bake.js GRID: side x side)
 * @param {{ side: number, step: number, half: number }} grid
 * @returns {Uint8Array}       RGBA bytes, MACRO_N² (row 0 at z = -WORLD_SIZE / 2, as the masks)
 */
/** A: the slope's erosion grain, value noise smeared down the fall line (see the header), worked at half resolution
 * (4 m a texel, about 20 ms in Node on the real island; the whole bake 28 -> about 50 ms) and read back bilinear. Writes out[k * 4 + 3]. */
function runnels(out, S, GX, GZ, N) {
  const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y, c) => {
    const fx = x / c, fy = y / c, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = hash(ix, iy), b = hash(ix + 1, iy), d = hash(ix, iy + 1), e = hash(ix + 1, iy + 1);
    return a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy;
  };
  const M = N >> 1, MM = M * M;
  // the half grid's slope and downhill unit vector (the mean of each 2 x 2)
  const Sh = new Float32Array(MM), DX = new Float32Array(MM), DY = new Float32Array(MM), B = new Float32Array(MM);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k0 = (2 * j) * N + 2 * i, k1 = k0 + N;
    const gx = (GX[k0] + GX[k0 + 1] + GX[k1] + GX[k1 + 1]) * 0.25, gz = (GZ[k0] + GZ[k0 + 1] + GZ[k1] + GZ[k1 + 1]) * 0.25;
    const s = Math.hypot(gx, gz), q = j * M + i;
    Sh[q] = s;
    if (s >= 0.05) { DX[q] = -gx / s; DY[q] = -gz / s; B[q] = 0.62 * vnoise(i, j, 2) + 0.38 * vnoise(i + 911, j + 377, 4); }
  }
  const L = 12, R = new Float32Array(MM).fill(0.5);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i;
    if (Sh[k] < 0.08) continue;
    let sum = B[k], wsum = 1;
    for (let sg = -1; sg <= 1; sg += 2) {
      let x = i + 0.5, y = j + 0.5, q = k;
      for (let st = 1; st <= L; st++) {
        if (Sh[q] < 0.05) break;
        x += sg * DX[q]; y += sg * DY[q];                   // sg 1: downhill
        if (x < 0 || y < 0 || x >= M || y >= M) break;
        q = (y | 0) * M + (x | 0);
        const w = 1 - st / (L + 1);
        sum += B[q] * w; wsum += w;
      }
    }
    // the line average loses contrast: stretch it back to about the noise's own spread; fade in with the slope
    const v = 0.5 + (sum / wsum - 0.5) * 2.4;
    R[k] = 0.5 + (v - 0.5) * ss(0.1, 0.3, Sh[k]);
  }
  for (let j = 0; j < N; j++) {
    const fy = Math.min(M - 1.001, Math.max(0, (j - 0.5) / 2)), iy = fy | 0, ty = fy - iy;
    for (let i = 0; i < N; i++) {
      const fx = Math.min(M - 1.001, Math.max(0, (i - 0.5) / 2)), ix = fx | 0, tx = fx - ix, q = iy * M + ix;
      const a = R[q] + (R[q + 1] - R[q]) * tx, b = R[q + M] + (R[q + M + 1] - R[q + M]) * tx;
      const k = j * N + i;
      if (out[k * 4 + 3] === 0) continue;                 // the sea
      out[k * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, a + (b - a) * ty)));
    }
  }
}

export function bakeMacro(H, grid) {
  const N = MACRO_N, cell = WORLD_SIZE / N, half = WORLD_SIZE / 2, { side, step, half: gh } = grid;
  const hAt = (x, z) => {
    const fx = (x + gh) / step, fz = (z + gh) / step;
    const ix = Math.max(0, Math.min(side - 2, Math.floor(fx))), iz = Math.max(0, Math.min(side - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - ix)), tz = Math.min(1, Math.max(0, fz - iz)), i = iz * side + ix;
    const a = H[i] + (H[i + 1] - H[i]) * tx, b = H[i + side] + (H[i + side + 1] - H[i + side]) * tx;
    return a + (b - a) * tz;
  };
  const Hm = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) Hm[j * N + i] = hAt(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell);
  const at = (i, j) => Hm[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
  // slope and the downhill direction, central differences over two texels
  const S = new Float32Array(N * N), GX = new Float32Array(N * N), GZ = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * cell), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * cell);
    const k = j * N + i;
    S[k] = Math.hypot(gx, gz); GX[k] = gx; GZ[k] = gz;
  }
  const ring = (i, j, r) => {
    const d = Math.round(r * 0.7071);
    return (at(i + r, j) + at(i - r, j) + at(i, j + r) + at(i, j - r) + at(i + d, j + d) + at(i - d, j + d) + at(i + d, j - d) + at(i - d, j - d)) / 8;
  };
  const out = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = Hm[k], o = k * 4;
    if (h < -1.5) continue;                       // the sea
    const s = S[k];
    const c6 = ring(i, j, 3) - h, c16 = ring(i, j, 8) - h;
    const onSlope = ss(0.08, 0.3, s);
    /* (fix round) the broad 16 m read lit the whole foot of a slope (a wide concave band) as one gully: F03's violet band
     * at the mountain's foot. Gullies are the narrow cuts now, on real slopes */
    const gully = Math.min(1, 0.75 * ss(0.18, 1.1, c6) + 0.18 * ss(0.8, 2.8, c16)) * onSlope * ss(0.12, 0.4, s);
    const ridge = Math.min(1, 0.75 * ss(0.12, 0.9, -c6) + 0.35 * ss(0.4, 2.2, -c16));
    // scree: up the fall line (against the gradient's downhill), the steepest of 3, 5, 7 and 10 texels (6-20 m)
    let scree = 0;
    if (s > 0.18 && s < 1.15) {
      const ux = GX[k] / (s || 1), uz = GZ[k] / (s || 1);  // uphill
      let cliff = 0;
      for (const d of [3, 5, 7, 10]) {
        const ii = Math.round(i + ux * d), jj = Math.round(j + uz * d);
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        cliff = Math.max(cliff, ss(0.95, 1.6, S[jj * N + ii]) * (1 - 0.05 * d));
      }
      scree = cliff * ss(0.18, 0.4, s) * (1 - ss(0.95, 1.15, s));
    }
    out[o] = Math.round(255 * gully);
    out[o + 1] = Math.round(255 * scree);
    out[o + 2] = Math.round(255 * ridge);
    out[o + 3] = 128;
  }
  runnels(out, S, GX, GZ, N);
  return out;
}
