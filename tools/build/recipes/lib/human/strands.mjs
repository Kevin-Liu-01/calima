/**
 * CALIMA — straight and wavy hair as strand cards, and wool (M4 wave 7, people; the method of Brea's hair: layered cards
 * with a strand texture, clumps and flyaways, cut by alpha). New in wave 7 for the Fogcatchers; nothing Brea builds reads
 * this file. Node only, deterministic.
 *
 *   paintStrandFringe(buf, o)   a fringe of straight or wavy strands for cards: the root at the rect's bottom edge (dense),
 *                               the strands gathering into clumps toward their tips, a few flyaways crossing them
 *   paintFleeceTile(buf, o)     a repeating tile of curled wool locks (height, tone): sheepskin seen fleece out
 *   strandCard(o)               one card along a centreline: a strip two vertices wide, its root at the fringe's bottom
 *
 * Buffers are the kit's: base RGBA (W x W), normal RGB, ORM RGB (R occlusion, G roughness, B metal). The strand and wool
 * texels are a light neutral (a vertex colour darkens them to a person's own hair or fleece).
 */
import { noise3, smooth } from './face.mjs';
import { rng, fixWinding } from './wrap.mjs';
import { coilField } from './hair.mjs';

const clampB = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/** The strand tiles' mean value (sRGB 0..255): a vertex colour of lin(hair) / lin(STRAND_NEUTRAL) gives that hair. */
export const STRAND_NEUTRAL = 200;
export const srgbLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** A hair colour as a vertex tint over the strand tiles (each channel at most 1). */
export function strandTint(hexStr) {
  const c = [1, 3, 5].map((i) => parseInt(hexStr.slice(i, i + 2), 16) / 255);
  const n = srgbLin(STRAND_NEUTRAL / 255);
  return c.map((v) => Math.min(1, srgbLin(v) / n));
}

/**
 * A fringe of strands for cards. V = rect bottom is the root (dense, solid), the top the loose tips.
 *   clumps     how many clumps across the rect; each gathers its strands toward one tip point
 *   strands    strands per clump
 *   tip        [lo, hi]: where a clump's tip sits, as a share of the height from the top (0 = the very top)
 *   gather     0..1: how far each strand is pulled into its clump's tip (1 = all meet at a point)
 *   wave       [amplitude px, period px] of a slow wave along each strand; crimp [amplitude px, period px] a quick one
 *   width      [lo, hi] strand width px; flyaways how many loose strands cross the clumps
 *   curl       0..1: a clump's last part bends into a hook (wool)
 *   rough      roughness at the strand's middle; value the strands' mean (sRGB), spread its spread
 *   cells      (M4 w7) n > 0: the rect is n equal cells across, one clump in each, its strands inside the cell's middle and
 *              gathering to the cell's middle, so a card cut to one cell is one clump with a tapering outline (no straight
 *              card edge); flyaways stay inside their cell
 *   rootShade  the value at the root, as a share of the strands' (the root lies in the mass's shade)
 *   gatherPow  how the pull into the tip grows along a strand: 1.6 holds the clump wide until near its tip; 1 or less
 *              narrows it from the root, a lock shaped like a long V
 *   stagger    the most a strand stops short of its clump's tip, as a share of its length (bigger: wispier tips)
 *   rootRag    0..1: strands start up to this share along their length, so the card's root is not one hard line
 *   (M4 w7 fix) pepper   0..1: this share of the strands are dark grey (pepperValue of the mean): an old man's white hair is
 *                        salt-and-pepper, and the dark strands break a white card into hair instead of one bright stripe
 *   cellFill   with cells: how much of its cell a clump spans at the root (0.62-0.8 before); near 1 the cards of a beard meet
 *              side by side with no gap between them, so no stripes of shirt or skin show between cards
 *   subLocks   with cells: a clump's strands gather into this many smaller locks across the cell, each to its own tip
 *              height, so a card ends in a few uneven locks, not one bright bar
 */
export function paintStrandFringe(buf, { rect, W = 1024, seed = 7, clumps = 40, strands = 14, tip = [0.04, 0.4], gather = 0.7, wave = [1.5, 90], crimp = [0, 8], width = [1.0, 1.6], flyaways = 30, curl = 0, rough = 0.62, value = STRAND_NEUTRAL, spread = 0.22, rootBand = 0.1, cells = 0, rootShade = 0.66, gatherPow = 1.6, stagger = 0.35, rootRag = 0, pepper = 0, pepperValue = 0.55, cellFill = 0, subLocks = 1 } = {}) {
  const [x0, y0, w, h] = rect;
  const H = new Float32Array(w * h).fill(-1), T = new Float32Array(w * h), A = new Float32Array(w * h);
  const R = rng(seed * 2654435761);
  const stamp = (cx, cy, rad, z, t) => {
    const xa = Math.floor(cx - rad - 1), xb = Math.ceil(cx + rad + 1), ya = Math.floor(cy - rad - 1), yb = Math.ceil(cy + rad + 1);
    for (let y = ya; y <= yb; y++) {
      if (y < 0 || y >= h) continue;
      for (let x = xa; x <= xb; x++) {
        if (x < 0 || x >= w) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
        if (d >= 1.25) continue;
        const o = y * w + x;
        // the strand's round: higher at its middle line; its coverage soft at the edge (for the alpha's own anti-aliasing)
        const cov = d < 0.75 ? 1 : 1 - (d - 0.75) / 0.5;
        if (cov > A[o]) A[o] = cov;
        const v = z + 0.25 * Math.sqrt(Math.max(0, 1 - Math.min(1, d) ** 2));
        if (v > H[o]) { H[o] = v; T[o] = t; }
      }
    }
  };
  // one strand: from (xr, h) at the root up to its tip (xt, yt), on a slow wave and a quick crimp, an optional hook at the tip
  // (f0: where along it the strand starts showing; above 0 its root sits in the clump, not on the card's root line)
  const strand = (xr, xt, yt, sw, z, t, ph, hook, f0 = 0) => {
    const L = (h - yt);
    const steps = Math.ceil(L * 2.2 + 8);
    for (let i = Math.floor(f0 * steps); i <= steps; i++) {
      const f = i / steps;
      let y = h - f * L;
      let x = mix(xr, xt, Math.pow(f, gatherPow));
      x += wave[0] * Math.sin(TAU * (y / wave[1]) + ph) * smooth(0, 0.3, f);
      if (crimp[0]) x += crimp[0] * Math.sin(TAU * (y / crimp[1]) + ph * 3);
      if (hook > 0 && f > 1 - 0.28) {
        const k = (f - 0.72) / 0.28;
        x += hook * Math.sin(k * Math.PI * 1.1) * 6;
        y += hook * (1 - Math.cos(k * Math.PI * 1.1)) * 3.5;
      }
      const taper = 1 - 0.55 * smooth(0.6, 1, f);
      stamp(x, y, sw * 0.5 * taper, z - 0.08 * f, t);
    }
  };
  const nC = cells > 0 ? cells : clumps;
  for (let c = 0; c < nC; c++) {
    const cell = w / nC;
    const cx = cells > 0 ? (c + 0.5) * cell : (c + 0.5 + (R() - 0.5) * 0.7) / clumps * w;
    const cw = cells > 0 ? cell * (cellFill > 0 ? cellFill * (0.94 + 0.06 * R()) : 0.62 + 0.18 * R()) : w / clumps * (1.1 + 0.7 * R());
    const ty = h * mix(tip[0], tip[1], R());
    const tx = cx + (R() - 0.5) * cw * (cells > 0 ? 0.25 : 0.8);
    const z = 0.2 + 0.5 * R(), ct = R();
    const hook = curl > 0 ? curl * (R() < 0.5 ? -1 : 1) * (0.6 + 0.4 * R()) : 0;
    const ph = R() * TAU;
    // (subLocks > 1) the smaller locks' tips across the clump and their own tip heights
    const subs = [];
    if (subLocks > 1) for (let j = 0; j < subLocks; j++) subs.push({ x: cx + ((j + 0.5) / subLocks - 0.5) * cw * 0.8 + (R() - 0.5) * cw * 0.12, y: j === 0 ? ty : h * mix(tip[0], tip[1] + 0.25, R()) });
    for (let s = 0; s < strands; s++) {
      const xr = cx + (R() - 0.5) * cw;
      // each strand stops short of its clump's tip by its own share (a ragged, tapering end)
      const short = Math.pow(R(), 2) * stagger;
      // a strand gathers to the smaller lock nearest its root (subLocks 1: the clump's one tip, as before)
      const sb = subLocks > 1 ? subs.reduce((a, b) => (Math.abs(b.x - xr) < Math.abs(a.x - xr) ? b : a)) : { x: tx, y: ty };
      const yt = mix(sb.y, h, short);
      const xt = mix(xr, sb.x, gather * (0.75 + 0.25 * R()));
      let tt = Math.min(1, Math.max(0, ct + (R() - 0.5) * spread * 2));
      // a dark strand: its tone below every light one (T < 0 marks it for the value pass)
      if (pepper > 0 && R() < pepper) tt = -1;
      strand(xr, xt, yt, mix(width[0], width[1], R()), z + 0.12 * R(), tt, ph + (R() - 0.5) * 0.8, hook, rootRag > 0 ? Math.pow(R(), 1.5) * rootRag : 0);
    }
  }
  // flyaways: single strands that leave the flow and cross the clumps, thinner, standing a little higher
  for (let k = 0; k < flyaways; k++) {
    const cell = cells > 0 ? w / cells : w, c0 = cells > 0 ? Math.floor(R() * cells) * cell : 0;
    const xr = c0 + (cells > 0 ? (0.2 + 0.6 * R()) * cell : R() * w), yt = h * mix(0.0, 0.5, R());
    const xt = cells > 0 ? Math.max(c0 + 2, Math.min(c0 + cell - 2, xr + (R() - 0.5) * cell * 0.5)) : xr + (R() - 0.5) * w * 0.12;
    strand(xr, xt, yt, width[0] * 0.85, 0.75 + 0.2 * R(), R(), R() * TAU, 0);
  }
  const rootY = h * (1 - rootBand);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = y * w + x;
    const o4 = ((y0 + y) * W + x0 + x) * 4, o3 = ((y0 + y) * W + x0 + x) * 3;
    const fromRoot = (h - y) / h;              // 0 at the root, 1 at the top
    const inRoot = y >= rootY;
    const has = H[s] >= 0;
    // the hair's value: each strand its own tone; darker in at the root, where the mass shades it; the tips a little paler
    const hv = has ? H[s] : 0;
    const tone = has ? T[s] : 0.5;
    let v = value * (tone < 0 ? pepperValue : 1 + spread * (tone - 0.5) * 2) * (0.9 + 0.25 * Math.min(1, Math.max(0, hv))) * mix(rootShade, 1, smooth(0, 0.35, fromRoot)) * (1 + 0.06 * smooth(0.6, 1, fromRoot));
    if (!has && inRoot) v = value * 0.6;
    const n = noise3(x * 0.37, y * 0.05, seed);
    v *= 0.96 + 0.08 * n;
    buf.base[o4] = clampB(v * 1.0); buf.base[o4 + 1] = clampB(v * 0.99); buf.base[o4 + 2] = clampB(v * 0.97);
    // alpha: the strands, and a solid band at the root (the card's root lies in the mass below it)
    const a = inRoot ? 1 : A[s];
    buf.base[o4 + 3] = a >= 0.5 ? 255 : clampB(a * 200);
    // normal from the strands' heights (across a strand it is round, so the light runs along it as a sheen)
    const g = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= w || yy >= h) return hv; const q = H[yy * w + xx]; return q >= 0 ? q : hv - 0.2; };
    const nx = -(g(x + 1, y) - g(x - 1, y)) * 1.6, ny = (g(x, y + 1) - g(x, y - 1)) * 0.5, l = Math.hypot(nx, ny, 1);
    buf.normal[o3] = clampB((nx / l * 0.5 + 0.5) * 255); buf.normal[o3 + 1] = clampB((ny / l * 0.5 + 0.5) * 255); buf.normal[o3 + 2] = clampB((1 / l * 0.5 + 0.5) * 255);
    buf.orm[o3] = clampB(255 * mix(0.6, 1, smooth(0, 0.3, fromRoot)) * (has ? 0.85 + 0.15 * Math.min(1, hv) : 1));
    buf.orm[o3 + 1] = clampB(255 * (rough + 0.12 * (1 - Math.min(1, Math.max(0, hv)))));
    buf.orm[o3 + 2] = 0;
  }
  return { w, h };
}

/**
 * A repeating tile of curled wool, `period` px both ways, painted into `rect` (whose last columns and rows repeat the first,
 * so a quad whose UVs start inside the period may run past it). Locks are short crimped coils (coilField's helices, fatter and
 * looser than hair), packed so no hide shows; the crevices between locks a warm, only a little darker shade (lanolin), never
 * black; each lock's crown paler. Neutral light value: a vertex colour takes it to the fleece's own cream or brown.
 */
export function paintFleeceTile(buf, { rect, period, W = 1024, seed = 31, mPerPx = 0.0005 } = {}) {
  const [x0, y0, w, h] = rect;
  void mPerPx;
  const P = period;
  const R = rng(seed * 2246822519);
  // the locks: one in each 14 px cell (7 mm), its middle jittered, a dome stretched along its own lean (mostly down), a
  // hooked tip; where two meet, the higher wins, so the fleece's outline is lumpy and no hide shows
  const C = 14, N = Math.round(P / C), cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = Math.PI / 2 + (R() - 0.5) * 1.4;
    cells.push({ x: (i + 0.15 + 0.7 * R()) * C, y: (j + 0.15 + 0.7 * R()) * C, r: C * (0.62 + 0.28 * R()), el: 1.25 + 0.5 * R(), ca: Math.cos(a), sa: Math.sin(a), z: R() * 0.25, t: R(), hook: (R() - 0.5) * 2 });
  }
  const lockAt = (x, y) => {
    let best = -1, tone = 0, along = 0;
    const ci = Math.floor(x / C), cj = Math.floor(y / C);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const ii = ((ci + di) % N + N) % N, jj = ((cj + dj) % N + N) % N, c = cells[jj * N + ii];
      const cx = (ci + di) * C + (c.x - ii * C), cy = (cj + dj) * C + (c.y - jj * C);
      let dx = x - cx, dy = y - cy;
      // along the lock (u) and across it (v); the tip half curls toward one side
      let u = dx * c.ca + dy * c.sa, v = -dx * c.sa + dy * c.ca;
      const L = c.r * c.el;
      if (u > 0) v -= c.hook * 0.35 * c.r * (u / L) ** 2;
      const d = Math.hypot(u / L, v / c.r);
      if (d >= 1) continue;
      const hgt = (1 - d * d) * (0.75 + 0.25 * c.z * 4) + c.z;
      if (hgt > best) { best = hgt; tone = c.t; along = u / L; }
    }
    return { h: Math.max(0, best), tone, along };
  };
  // the fibres' own crimp: fine, dense coils over every lock
  const fine = coilField(P, P, { count: 5200, seed: seed + 7, r: [1.3, 2.3], len: [4, 10], turns: [2, 3.5], strand: [0.75, 1.05], axisMean: Math.PI / 2, axisSpread: 1.5 });
  const Hm = new Float32Array(P * P), Tm = new Float32Array(P * P), Am = new Float32Array(P * P);
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const q = lockAt(x + 0.5, y + 0.5); Hm[y * P + x] = q.h; Tm[y * P + x] = q.tone; Am[y * P + x] = q.along; }
  const HH = (x, y) => { const s = ((y % P + P) % P) * P + ((x % P + P) % P); return Hm[s] * 0.9 + 0.22 * fine.h[s] * smooth(0.05, 0.4, Hm[s]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x % P, sy = y % P, s = sy * P + sx;
    const lock = Hm[s], crown = smooth(0.1, 0.85, lock), tone = Tm[s], fib = fine.h[s];
    // value: the crevices between locks a warm, only a little darker shade; a lock's crown and tip paler
    const v = 236 * mix(0.8, 1.02, crown) * (0.94 + 0.08 * tone) * (0.95 + 0.08 * smooth(0.15, 0.7, fib)) * (1 + 0.03 * smooth(0.3, 1, Am[s]));
    const warm = 1 - crown;
    const o4 = ((y0 + y) * W + x0 + x) * 4, o3 = ((y0 + y) * W + x0 + x) * 3;
    buf.base[o4] = clampB(v); buf.base[o4 + 1] = clampB(v * (1 - 0.04 * warm)); buf.base[o4 + 2] = clampB(v * (1 - 0.11 * warm)); buf.base[o4 + 3] = 255;
    const nx = -(HH(sx + 1, sy) - HH(sx - 1, sy)) * 2.2, ny = (HH(sx, sy + 1) - HH(sx, sy - 1)) * 2.2, l = Math.hypot(nx, ny, 1);
    buf.normal[o3] = clampB((nx / l * 0.5 + 0.5) * 255); buf.normal[o3 + 1] = clampB((ny / l * 0.5 + 0.5) * 255); buf.normal[o3 + 2] = clampB((1 / l * 0.5 + 0.5) * 255);
    buf.orm[o3] = clampB(255 * mix(0.62, 1, crown));
    buf.orm[o3 + 1] = clampB(255 * 0.94);
    buf.orm[o3 + 2] = 0;
  }
}

/**
 * One card along a centreline. `pts` the centreline from root to tip; `side` per point (unit, across the card); `nrm` per
 * point (the card's face); `width(t)` metres; `win` [u, v, w, h] px in a W-square atlas (the root at v + h). `col(t)` RGBA.
 * `skin(p, t)` -> { j, w }. Two vertices a row: (pts.length - 1) x 2 triangles.
 */
export function strandCard(pts, { side, nrm, width, win, W = 1024, col, skin }) {
  const g = { pos: [], nrm: [], uv: [], jnt: [], wgt: [], col: [], idx: [] };
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), s = side[i], wd = width(t);
    for (let k = 0; k < 2; k++) {
      const x = k ? 0.5 : -0.5;
      const p = [pts[i][0] + s[0] * x * wd, pts[i][1] + s[1] * x * wd, pts[i][2] + s[2] * x * wd];
      g.pos.push(...p); g.nrm.push(...nrm[i]);
      g.uv.push((win[0] + k * win[2]) / W, (win[1] + (1 - t) * win[3]) / W);
      const sk = skin(p, t); g.jnt.push(...sk.j); g.wgt.push(...sk.w);
      g.col.push(...col(t));
    }
  }
  for (let i = 0; i + 1 < n; i++) { const a = i * 2; g.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  return fixWinding(g);
}
