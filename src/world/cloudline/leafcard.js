/**
 * THE LAUREL'S LEAF SPRAYS (Milestone 4 wave 2 look, R-M4-22). Original work, drawn in code from a seed. Pure: no THREE,
 * no DOM, so Node (the impostor bake, the tests) and the page read the same pixels.
 *
 * One small atlas of four sprays (2 x 2 cells). Each spray is a short brown twig rising from the middle of the cell's
 * bottom edge with 5 to 12 laurel leaves on it: long smooth ovals about 3.3 to 1 with a soft point, on short stalks,
 * alternating up the twig and the last one at its tip. Each leaf is dark glossy green, its own shade, with a paler
 * midrib, a darker rim and a lighter, yellower tip on young leaves; folded a little along the midrib so its two halves
 * catch the light differently. Outside the leaves and the twig the alpha is 0 (the card is cut out; the shader drops a
 * texel under 0.5).
 *
 *   leafAtlas({ size, seed }) -> { size, cells, colour: levels[], normal: levels[] }
 *     levels: [{ width, height, data: Uint8Array RGBA }], a full mip chain.
 *     colour: sRGB colour, alpha the leaf's cover. Each level's alpha is scaled so a cell keeps the share of its texels
 *             at or over 0.5 that level 0 has (a far crown keeps its leaves instead of thinning to nothing), and empty
 *             texels carry the nearest leaf colour (filtering never pulls in black).
 *     normal: R, G the leaf surface's tilt along +u and +v (0.5 flat), B gloss (1 leaf, 0.6 midrib, 0.3 twig), A 255.
 *   cells: [{ u0, v0, u1, v1, leaves }]: the cell's rectangle in uv; the twig's foot is at (middle, v1).
 *   atlasSample(atlas, u, v) -> [r, g, b, a] (0-1, sRGB colour) from level 0, nearest texel (the impostor bake).
 */
export const LEAF_ATLAS = Object.freeze({ size: 512, seed: 7, leaves: Object.freeze([7, 10, 12, 5]) });

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function leafAtlas({ size = LEAF_ATLAS.size, seed = LEAF_ATLAS.seed } = {}) {
  const R = rng(seed);
  const S = size, SS = 2, W = S * SS;          // drawn at 2 x and box-filtered down (soft, even edges)
  const col = new Float32Array(W * W * 3), cov = new Uint8Array(W * W), nrm = new Float32Array(W * W * 3);
  const cellPx = W / 2;
  const cells = [];
  for (let c = 0; c < 4; c++) {
    const cx0 = (c % 2) * cellPx, cy0 = Math.floor(c / 2) * cellPx;
    const nLeaves = LEAF_ATLAS.leaves[c];
    cells.push({ u0: cx0 / W, v0: cy0 / W, u1: (cx0 + cellPx) / W, v1: (cy0 + cellPx) / W, leaves: nLeaves });
    // the twig: from the bottom middle up, a gentle curve; points in cell pixels (y down)
    const bend = (R() - 0.5) * 0.25 * cellPx;
    const twigLen = cellPx * (0.5 + 0.08 * R());
    const twig = (t) => [cellPx * 0.5 + bend * t * t, cellPx * 0.995 - twigLen * t];
    const twigDir = (t) => { const a = twig(Math.max(0, t - 0.01)), b = twig(Math.min(1, t + 0.01)); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const paint = (x, y, rgb, n, g) => {
      const X = Math.round(cx0 + x), Y = Math.round(cy0 + y);
      if (X < cx0 || Y < cy0 || X >= cx0 + cellPx || Y >= cy0 + cellPx) return;
      const k = Y * W + X;
      cov[k] = 1; col[k * 3] = rgb[0]; col[k * 3 + 1] = rgb[1]; col[k * 3 + 2] = rgb[2];
      nrm[k * 3] = n[0]; nrm[k * 3 + 1] = n[1]; nrm[k * 3 + 2] = g;
    };
    // the twig first (leaves lie over it): tapering from 2.2 % to 0.8 % of the cell, warm grey-brown
    for (let t = 0; t <= 1; t += 0.5 / twigLen) {
      const [x, y] = twig(t), r = cellPx * (0.022 - 0.014 * t);
      for (let dy = -r; dy <= r; dy += 0.5) for (let dx = -r; dx <= r; dx += 0.5) {
        if (dx * dx + dy * dy > r * r) continue;
        const shade = 0.75 + 0.25 * (-dx / r);
        paint(x + dx, y + dy, [0.30 * shade, 0.25 * shade, 0.19 * shade], [-dx / r * 0.6, 0], 0.3);
      }
    }
    // the leaves: alternating up the twig (each 30-55 deg off it), the last at the tip along it; drawn from the foot up
    // so the upper leaves overlap the lower ones (as on a shoot seen from above)
    for (let k = 0; k < nLeaves; k++) {
      const last = k === nLeaves - 1;
      const t = last ? 1 : 0.12 + 0.82 * (k / Math.max(1, nLeaves - 1)) + (R() - 0.5) * 0.04;
      const [bx, by] = twig(Math.min(1, t));
      const [tx, ty] = twigDir(Math.min(1, t));
      const side = k % 2 ? 1 : -1;
      const off = last ? (R() - 0.5) * 0.2 : side * (0.55 + 0.4 * R());
      const ca = Math.cos(off), sa = Math.sin(off);
      const ax = [tx * ca - ty * sa, tx * sa + ty * ca];               // along the leaf (stalk to tip)
      const ay = [-ax[1], ax[0]];                                      // across it
      const L = cellPx * (0.36 + 0.12 * R()) * (last ? 0.85 : 1) * (k < 2 ? 0.85 : 1);
      const Wd = L * (0.145 + 0.025 * R());                            // half width: about 3.3 to 1
      const stalk = L * 0.08;
      // the leaf's own shade: dark glossy laurel green, a few younger (lighter, yellower) toward the shoot's tip
      const young = clamp01((t - 0.55) * 1.6) * (0.4 + 0.6 * R());
      const v = 0.85 + 0.3 * R();
      const base = [0.17 * v, 0.27 * v, 0.14 * v];
      const yg = [0.36, 0.45, 0.2];
      const tilt = (R() - 0.5) * 0.5, curl = 0.25 + 0.2 * R();
      // the stalk
      for (let s = 0; s < stalk; s += 0.5) paint(bx + ax[0] * s, by + ax[1] * s, [0.22, 0.24, 0.13], [0, 0], 0.5);
      const ox = bx + ax[0] * stalk, oy = by + ax[1] * stalk;
      const half = (s) => Wd * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.85))), 0.8) * (1 - 0.1 * s);
      for (let s = 0; s <= 1; s += 0.35 / L) {
        const w = half(s);
        for (let d = -w; d <= w; d += 0.5) {
          const q = d / Math.max(w, 1e-3);                              // -1 .. 1 across
          const rib = Math.abs(d) < Math.max(0.8, Wd * 0.06);
          let c = base.map((b, i) => b + (yg[i] - b) * young * Math.pow(s, 1.5));
          const rim = Math.pow(Math.abs(q), 6);
          const mott = 0.92 + 0.08 * Math.sin(s * 23 + q * 5 + k);
          c = c.map((x) => x * (1 - 0.35 * rim) * mott * (0.9 + 0.15 * s));
          if (rib) c = c.map((x, i) => x * 1.35 + [0.04, 0.05, 0.01][i]);
          // the surface's tilt: folded along the midrib (each half slopes away from it), curled down toward the tip,
          // and the whole leaf turned a little on its stalk
          const fold = 0.38 * Math.sign(q) * Math.min(1, Math.abs(q) * 3);
          const nAlong = -curl * (s - 0.4);
          const nAcross = fold + tilt;
          const n = [ay[0] * nAcross + ax[0] * nAlong, ay[1] * nAcross + ax[1] * nAlong];
          // n is in cell pixels (y down): +v is down the picture, so the v part keeps its sign
          paint(ox + ax[0] * s * L + ay[0] * d, oy + ax[1] * s * L + ay[1] * d, c, n, rib ? 0.6 : 1);
        }
      }
    }
  }
  // down to the atlas (SS x SS box), coverage as alpha
  const L0c = new Float32Array(S * S * 4), L0n = new Float32Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let m = 0; const c = [0, 0, 0], n = [0, 0, 0];
    for (let yy = 0; yy < SS; yy++) for (let xx = 0; xx < SS; xx++) {
      const k = (y * SS + yy) * W + x * SS + xx;
      if (!cov[k]) continue;
      m++; for (let i = 0; i < 3; i++) { c[i] += col[k * 3 + i]; n[i] += nrm[k * 3 + i]; }
    }
    const o = (y * S + x) * 4;
    if (m) for (let i = 0; i < 3; i++) { L0c[o + i] = c[i] / m; L0n[o + i] = n[i] / m; }
    L0c[o + 3] = m / (SS * SS); L0n[o + 3] = L0c[o + 3];
  }
  const colour = chain(L0c, S, true), normal = chain(L0n, S, false);
  return { size: S, cells, colour, normal };
}

/** Mip chain (2 x 2 boxes inside each cell), coverage-weighted; alpha kept at level 0's share per cell; push-pull. */
function chain(L0, S, isColour) {
  const levels = [{ w: S, raw: L0 }];
  let w = S, prev = L0;
  while (w > 1) {
    const w2 = w >> 1, raw = new Float32Array(w2 * w2 * 4);
    for (let y = 0; y < w2; y++) for (let x = 0; x < w2; x++) {
      let a = 0; const s = [0, 0, 0];
      for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) {
        const o = ((y * 2 + yy) * w + x * 2 + xx) * 4, ca = prev[o + 3];
        a += ca; for (let i = 0; i < 3; i++) s[i] += prev[o + i] * ca;
      }
      const o = (y * w2 + x) * 4;
      if (a > 0) for (let i = 0; i < 3; i++) raw[o + i] = s[i] / a;
      raw[o + 3] = a / 4;
    }
    levels.push({ w: w2, raw }); prev = raw; w = w2;
  }
  // the share of each cell's texels at or over 0.5, kept on every level (a cell is half the atlas wide)
  const share = (L, cx, cy, sc) => {
    const h = L.w >> 1; if (!h) return 0;
    let c = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) if (L.raw[((cy * h + y) * L.w + cx * h + x) * 4 + 3] * sc >= 0.5) c++;
    return c / (h * h);
  };
  const out = levels.map((L) => ({ w: L.w, data: new Float32Array(L.raw) }));
  for (let l = 1; l < levels.length; l++) {
    const L = levels[l], h = L.w >> 1;
    if (!h) continue;
    for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
      const target = share(levels[0], cx, cy, 1);
      let lo = 0.25, hi = 8;
      for (let it = 0; it < 16; it++) { const s = (lo + hi) / 2; if (share(L, cx, cy, s) > target) hi = s; else lo = s; }
      const s = (lo + hi) / 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const o = ((cy * h + y) * L.w + cx * h + x) * 4 + 3; out[l].data[o] = Math.min(1, L.raw[o] * s); }
    }
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const L = levels[l], U = out[l + 1];
    for (let y = 0; y < L.w; y++) for (let x = 0; x < L.w; x++) {
      const o = (y * L.w + x) * 4;
      if (L.raw[o + 3] > 0) continue;
      const u = ((y >> 1) * U.w + (x >> 1)) * 4;
      for (let i = 0; i < 3; i++) out[l].data[o + i] = U.data[u + i];
    }
  }
  return out.map((L) => {
    const d = new Uint8Array(L.w * L.w * 4);
    for (let k = 0; k < L.w * L.w; k++) {
      if (isColour) {
        for (let i = 0; i < 3; i++) d[k * 4 + i] = Math.round(clamp01(L.data[k * 4 + i]) * 255);
      } else {
        d[k * 4] = Math.round(clamp01(L.data[k * 4] * 0.5 + 0.5) * 255);
        d[k * 4 + 1] = Math.round(clamp01(L.data[k * 4 + 1] * 0.5 + 0.5) * 255);
        d[k * 4 + 2] = Math.round(clamp01(L.data[k * 4 + 2]) * 255);
      }
      d[k * 4 + 3] = isColour ? Math.round(clamp01(L.data[k * 4 + 3]) * 255) : 255;
    }
    return { width: L.w, height: L.w, data: d };
  });
}

/** Level 0, nearest texel: [r, g, b, a] in 0-1 (colour sRGB). */
export function atlasSample(atlas, u, v) {
  const L = atlas.colour[0], S = L.width;
  const x = Math.min(S - 1, Math.max(0, Math.floor(u * S))), y = Math.min(S - 1, Math.max(0, Math.floor(v * S)));
  const o = (y * S + x) * 4;
  return [L.data[o] / 255, L.data[o + 1] / 255, L.data[o + 2] / 255, L.data[o + 3] / 255];
}
