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
 *   A  slope      the slope at 2 m a texel, 0..1 for 0..2 (63 deg), for the shader's terms on the far field's bake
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
    const gully = Math.min(1, 0.7 * ss(0.15, 1.1, c6) + 0.4 * ss(0.5, 2.6, c16)) * onSlope;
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
    out[o + 3] = Math.round(255 * Math.min(1, s / 2));
  }
  return out;
}
