/**
 * THE CLOUDLINE LAUREL (Milestone 4 wave 2 look; M4-BRIEFS §4 CL2, PROCESS §5 step D; rebuilt for R-M4-22). Original
 * work, made in code from a seed. Pure: no THREE, no DOM, so Node and the page build the same tree.
 *
 * The laurel of the cloud forest (BIBLE: the Cloudline's dense dark laurel). At scale 1 it fills the forest data's
 * laurel (./forest.js LAUREL): 10 m tall, crown radius 3.25 m, trunk radius 0.3 m, so the cover the forest data counts is
 * the cover drawn.
 *   - THE WOOD. Two to four stems from one root, each leaning its own way, splitting into limbs and twigs that reach
 *     into the crown. They rise out of ONE BUTTRESSED FOOT: a swelling of the root folded into ridges (one either side
 *     of each stem) that spread and run down into the ground. Every wood vertex carries a texture position (`uv`, in
 *     tiles of the scanned bark, ./materials.js BARK.tile: round the stem and up it), so the page draws the scanned bark
 *     with its own relief and roughness.
 *   - THE CROWN (R-M4-22: no big shell of flat cards). About twenty clumps of foliage at the twig ends and round the
 *     dome; each clump is MANY SMALL LEAF SPRAYS, each a card cut out by the leaf atlas (./leafcard.js: a twig with 5 to
 *     12 laurel leaves). A card is folded along its twig (a shallow V), faces out of the crown, and leans up toward the
 *     light. Sprays are thick on a clump's outside and thin inside, so the sky shows between clumps and through the
 *     crown's edge. Each card's colour is a multiplier on the atlas: darker deep in the crown and underneath (baked
 *     shade), lighter and a little yellower at the tips that face the sky.
 *   - MOSS ON THE NORTH FACE of the wood, from the WORLD normal (the page's shader; `mossAt` below is the same rule).
 *     The forest row (./laurel.test.mjs) reads it on north and south faces: north-facing bark carries at least 3 times
 *     the moss of south-facing bark.
 *
 *   laurelGeometry({ seed }) -> { position, normal, color, uv, bark, tris, woodVerts, bakeColor, centre, radius, height,
 *       low, cards }
 *     non-indexed triangles, counter-clockwise from outside; local space, root at the origin, +Y up. The wood comes
 *     first (vertices [0, woodVerts)), then the cards. `bark` is 1 on wood and LEAF_FLAG on a card. `color` is a
 *     multiplier (linear) on the texture; `bakeColor` is the colour the impostor bake uses (wood: the multiplier times
 *     the scanned bark's mean colour; cards: the multiplier, the bake multiplies the atlas in).
 *     `low` is the low version for the shadow map (CL10: "trees cast from a low LOD only"): the stems and one rough
 *     ball per clump.
 *
 * Budget: CL2, at most 12,000 triangles at LOD0 (LAUREL_BUDGET).
 */
import { LAUREL } from './forest.js';
import { BARK } from './materials.js';
import { LEAF_ATLAS } from './leafcard.js';

export const LAUREL_BUDGET = Object.freeze({ triangles: 12000, lowTriangles: 1600 });
/**
 * The leaf sprays: how many cards a tree carries, their size (m, the atlas cell's side) and fold (rad). Four triangles
 * a card.
 */
// count 760 and size 0.52-0.72 m (880 and 0.55-0.75 at c65edf04, where the patch cost 3.65 ms in F96 over 6 pairs, on
// its 3.6 ms bar; 1,100 at a726973c: 4.55 ms). The cards' overdraw is most of the cost: this is about 21 % less leaf area
// (floor dressing, step 2) 720 (760 at 0bbc4059: F96's laurels 3.4 ms, over their 3.2 ms line)
export const LEAF_CARDS = Object.freeze({ count: 720, size: [0.52, 0.72], fold: 0.42 });
/** The clumps of foliage: how many (they hold the cards; drawn only in the shadow map, as rough balls). */
const CLUMPS = 22;
/** The lowest a clump reaches (m, at scale 1): under it the stems stand clear. */
export const CROWN_BASE = 5.0;
/** The foot: how far it swells over the stems at the ground, how deep its ridges fold, and how narrow a ridge is (rad). */
export const FOOT = Object.freeze({ swell: 1.35, fold: 0.62, ridge: 0.3 });

/** The `bark` attribute's values: 1 on the wood, LEAF_FLAG on a leaf card. */
export const LEAF_FLAG = 0.25;
/** how much of the crown's depth shade a leaf card keeps: its colour multiplier is LEAF_SHADE + (1 - LEAF_SHADE) * ao */
export const LEAF_SHADE = 0.55;

/** Linear colours. The wood's are multipliers on the scanned bark; BARK_MEAN is that scan's mean, for the bake. */
export const LAUREL_COLOURS = Object.freeze({
  barkMul: [1.0, 1.0, 1.0],
  footMul: [0.62, 0.64, 0.6],      // the foot, damp, near the ground
  // (build-out round 3: was [0.078, 0.066, 0.042], the old scan's warm mean. F71-look at dusk read the far trunks red-orange
  // under dark crowns: the far tree is the bake, lit whole by the low sun, while a near trunk is greyed (patch.js
  // BARK_LOOK) and stands in its crown's shadow. Now the near look's grey-brown times the crown's shade, about 0.55)
  barkMean: [0.047, 0.044, 0.038], // the bark the far tree is baked with, linear
  leafMul: [1.0, 1.0, 1.0],
  tipMul: [1.32, 1.34, 0.92],      // a card's sky-facing tip: lighter, a little yellower (new growth in the light)
});

/** The moss the shader paints (sRGB about #56603f, the BIBLE's felt-moss) and its rule. */
// (eye round, Dec 6: north 1.05 -> 0.75, noise 0.55 -> 0.95, edge0 0.24 -> 0.36, amount 0.95 -> 0.85: at 5f1f8996 the moss
// covered the whole north half of every trunk and the trunks read as smooth green tubes; now it grows in patches)
// (forest fix round, Dec 6: north 0.75 -> 0.55, amount 0.85 -> 0.7: at 8486e151 the moss still covered most of the trunks F70
// faces, and hid the new bark's cracks)
// (eye round, Dec 7: north 0.55 -> 0.62, low 0.3 -> 0.36, amount 0.7 -> 0.75, and the trunk's moss `lift` x1.2 brighter than
// the floor's: at 780d831c the eye judge saw no moss on the trunks' north faces in F70; it now climbs from the foot up
// the north side in patches, and reads green against the grey bark in the dusk fog; at 0.7 / 0.42 / 0.8 / x1.3, the
// film at f7701a15, the trunks facing F70 read as smooth green tubes again)
export const MOSS = Object.freeze({ colour: [0.05, 0.088, 0.03], north: 0.62, up: 0.3, low: 0.36, noise: 0.95, edge0: 0.36, edge1: 0.62, amount: 0.75, lift: [1.15, 1.22, 1.08] });

/* ------------------------------------------------------------------ maths */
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
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise in [0, 1]. */
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(fx), v = s(fy), w = s(fz);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    r += (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w) * hash3(xi + dx, yi + dy, zi + dz);
  }
  return r;
}
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vmul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * How much moss a bark point carries, 0-1, from its WORLD normal (engine frame: north is -z) and world position, and
 * its height over the tree's root. The shader in ./patch.js is the same sum. Moss grows where the bark faces north
 * (the cloud's damp side, out of the sun), on upper faces of leaning limbs (not on the foot's top: under 0.9 m), and
 * low on the trunk; a noise breaks it into
 * patches.
 */
export function mossAt(nx, ny, nz, wx, wy, wz, hOverRoot) {
  const north = Math.max(0, -nz), up = Math.max(0, ny);
  const low = 1 - smoothstep(0.3, 3.0, hOverRoot);
  const n = noise3(wx * 2.3, wy * 1.1, wz * 2.3);
  const s = MOSS.north * north + MOSS.up * up * smoothstep(0.9, 1.6, hOverRoot) + MOSS.low * low + MOSS.noise * (n - 0.5);
  return smoothstep(MOSS.edge0, MOSS.edge1, s) * MOSS.amount;
}

/** An icosphere of subdivision `d` on the unit sphere: [verts, faces]. */
function icosphere(d) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < d; s++) {
    const mid = new Map();
    const m = (a, b) => {
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      if (!mid.has(k)) { v.push(norm(mix(v[a], v[b], 0.5))); mid.set(k, v.length - 1); }
      return mid.get(k);
    };
    const g = [];
    for (const [a, b, c] of f) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); g.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = g;
  }
  return [v, f];
}
const ICO0 = icosphere(0);

/** The atlas's four cells in uv (the same layout ./leafcard.js draws: 2 x 2, twig foot at the bottom middle). */
const CELLS = [0, 1, 2, 3].map((c) => ({ u0: (c % 2) / 2, v0: Math.floor(c / 2) / 2, u1: (c % 2) / 2 + 0.5, v1: Math.floor(c / 2) / 2 + 0.5, leaves: LEAF_ATLAS.leaves[c] }));

/**
 * @param {{ seed?: number }} [o]
 */
export function laurelGeometry({ seed = 11 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [], U = [], K = [];
  const LP = [], LN = [];   // the low version (shadow only)
  const tri = (a, b, c, na, nb, nc, ca, cb, cc, ua, ub, uc, bark) => {
    P.push(...a, ...b, ...c); N.push(...na, ...nb, ...nc); C.push(...ca, ...cb, ...cc); U.push(...ua, ...ub, ...uc); K.push(bark, bark, bark);
  };
  const lowTri = (a, b, c, na, nb, nc) => { LP.push(...a, ...b, ...c); LN.push(...na, ...nb, ...nc); };

  // the crown: a tall dome whose top is the laurel's height and whose radius is the data's crown radius
  const H = LAUREL.height, CR = LAUREL.crownR;
  const crownC = [0, H - 3.3, 0], crownR = [CR, 3.3, CR];
  const crownN = (p) => norm([(p[0] - crownC[0]) / (crownR[0] ** 2), (p[1] - crownC[1]) / (crownR[1] ** 2), (p[2] - crownC[2]) / (crownR[2] ** 2)]);
  const crownDepth = (p) => Math.hypot((p[0] - crownC[0]) / crownR[0], (p[1] - crownC[1]) / crownR[1], (p[2] - crownC[2]) / crownR[2]);
  // shade baked in the colour: darker inside the crown and underneath it (the impostor bake keeps it)
  const ao = (p) => {
    const d = Math.min(1.1, crownDepth(p));
    const lo = Math.max(0, Math.min(1, (p[1] - (crownC[1] - crownR[1])) / (2 * crownR[1])));
    return Math.max(0.3, Math.min(1, 0.25 + 0.75 * d * d) * (0.55 + 0.45 * lo));
  };

  /* ---- wood: tapered tubes along polylines, with bark texture positions (tiles round and up) */
  const [TU, TV] = BARK.tile;
  const tube = (pts, r0, r1, sides, low = false) => {
    const n = pts.length, rings = [];
    let ref = [1, 0, 0], along = 0;
    const reps = Math.max(1, Math.round((2 * Math.PI * r0) / TU));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      if (i > 0) along += Math.hypot(...sub(pts[i], pts[i - 1]));
      const dir = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (Math.abs(dot(dir, ref)) > 0.9) ref = [0, 0, 1];
      const u = norm(cross(dir, ref)), w = cross(dir, u);
      const r = r0 + (r1 - r0) * t;
      const ring = [];
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const nn = add(mul(u, Math.cos(a)), mul(w, Math.sin(a)));
        // a little fluting, and (forest fix round, Dec 6) uneven bulges round and up the stem, so a near trunk's
        // outline is not a smooth tube
        const rr = r * (1 + 0.06 * Math.sin(a * 3 + i * 0.7) + 0.12 * (noise3(Math.cos(a) * 1.6 + pts[i][0], along * 0.9 + 11, Math.sin(a) * 1.6 + pts[i][2]) - 0.5));
        const p = add(pts[i], mul(nn, rr));
        ring.push({ p, n: nn, c: barkCol(p), uv: [(k / sides) * reps, along / TV] });
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < sides; k++) {
        const a = A[k], b = A[k + 1], c = B[k], d = B[k + 1];
        tri(a.p, b.p, c.p, a.n, b.n, c.n, a.c, b.c, c.c, a.uv, b.uv, c.uv, 1);
        tri(b.p, d.p, c.p, b.n, d.n, c.n, b.c, d.c, c.c, b.uv, d.uv, c.uv, 1);
        if (low) { lowTri(a.p, b.p, c.p, a.n, b.n, c.n); lowTri(b.p, d.p, c.p, b.n, d.n, c.n); }
      }
    }
  };
  const barkCol = (p) => {
    let c = mix(LAUREL_COLOURS.footMul, LAUREL_COLOURS.barkMul, smoothstep(-0.2, 1.6, p[1]));
    c = mul(c, 0.9 + 0.2 * noise3(p[0] * 1.3, p[1] * 0.6, p[2] * 1.3));
    if (p[1] > crownC[1] - crownR[1]) c = mul(c, ao(p) * 1.1);   // in the crown the wood is in the leaves' shade
    return c;
  };

  // the stems: from one root, each leaning its own way, curving a little back up
  const stems = 2 + Math.floor(R() * 3);
  const tips = [], stemAz = [];
  const az0 = R() * Math.PI * 2;
  for (let s = 0; s < stems; s++) {
    const az = az0 + (s / stems) * Math.PI * 2 + (R() - 0.5) * 0.7;
    const lean = 0.1 + R() * 0.16;
    const len = 4.6 + R() * 1.4;
    const base = [Math.cos(az) * 0.12, -0.35, Math.sin(az) * 0.12];
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const bend = lean * (1 - 0.45 * t);
      const wob = [(noise3(s * 7.1, t * 3, 1) - 0.5) * 0.4 * t, 0, (noise3(s * 7.1, t * 3, 5) - 0.5) * 0.4 * t];
      pts.push(add(add(base, [Math.cos(az) * bend * len * t, len * t, Math.sin(az) * bend * len * t]), wob));
    }
    // (forest fix round, Dec 6) 0.74 / 0.62 of the data's trunk radius (0.85 / 0.7): 44 cm and 37 cm stems in a 10 m
    // laurel, not 51 and 42; laurisilva laurels stand on several slim stems, and at 8486e151 F70's near stems hid most
    // of the trunks behind them (8 of 39 seen, the bar exactly)
    const rStem = LAUREL.trunkR * (stems === 2 ? 0.74 : 0.62);
    tube(pts, rStem, rStem * 0.45, 10, true);
    stemAz.push(az);
    // limbs from the stem's upper part, each splitting into twigs that end inside the crown
    const top = pts[pts.length - 1];
    const limbs = 2 + Math.floor(R() * 2);
    for (let l = 0; l < limbs; l++) {
      const from = pts[4 + Math.min(2, l)];
      const la = az + (l - (limbs - 1) / 2) * 1.25 + (R() - 0.5) * 0.6;
      const out = 0.55 + R() * 0.5;
      const ll = 2.2 + R() * 1.3;
      // (build-out round 3 fix round, the blind judge's fix 5: F69's limbs read as straight Y-forked sticks) each limb
      // leaves the stem steep and arches out, kinks where it forked (a crooked, worked limb), and turns a little sideways
      const rise = 0.75 + R() * 0.5, side = (R() - 0.5) * 0.7, kinkAt = 1 + Math.floor(R() * 3);
      const hx = Math.cos(la), hz = Math.sin(la), sx = -hz, sz = hx;
      const lp = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const o = ll * out * Math.pow(t, 1.25), u = ll * rise * (1 - (1 - t) * (1 - t)) * 0.75, sd = ll * side * t * t * 0.45;
        const kink = i >= kinkAt ? 0.22 * ll * 0.25 * (R() - 0.5) : 0;
        lp.push(add(from, [hx * o + sx * (sd + kink), u - 0.08 * ll * t * t, hz * o + sz * (sd + kink)]));
      }
      tube(lp, rStem * 0.46, rStem * 0.12, 6, true);
      tips.push(lp[lp.length - 1]);
      for (let w = 0; w < 3; w++) {
        const wa = la + (w - 1) * 0.8 + (R() - 0.5) * 0.4;
        const wd = norm([Math.cos(wa) * 0.9, 0.6 + R() * 0.6, Math.sin(wa) * 0.9]);
        const wl = 1.0 + R() * 0.8;
        const from2 = lp[1 + (w % 3)];
        // a twig that droops a little at its end, with a kink of its own
        const wk = [(R() - 0.5) * 0.18 * wl, 0, (R() - 0.5) * 0.18 * wl];
        const wp = [from2, add(add(from2, mul(wd, wl * 0.45)), wk), add(add(from2, mul(wd, wl)), [0, -0.12 * wl, 0])];
        tube(wp, rStem * 0.15, rStem * 0.045, 4);
        if (w === 1) tips.push(wp[2]);
      }
    }
    tips.push(top);
  }

  /* ---- the buttressed foot: one swelling round the stems' root, folded into narrow ridges that spread out and down
   * into the ground (each stem has a ridge either side of it), so the tree stands IN the ground on a broad, ribbed base.
   * Rings from 1.5 m under the root (into any slope) to 0.61 m up: the stems leave it low. (At fd8f29c6 it closed in a
   * dome at 1.45 m, and between two stems that dome stood as a smooth round hump, mossy on top: F70's 'blob'. At
   * 5f1f8996, closing at 1.05 m, a smaller hump still showed between twin stems; at 508d62b6, closing at 0.82 m, a
   * smooth mossy hump still showed between twin stems in F70. Now it closes by 0.61 m, inside the stems.) */
  let footRidges = [];
  {
    const ridges = [];
    for (const a of stemAz) ridges.push(a - 0.45 - R() * 0.2, a + 0.45 + R() * 0.2);
    // and a smaller one between each pair of stems
    for (let i = 0; i < stemAz.length; i++) ridges.push(stemAz[i] + Math.PI / stemAz.length + (R() - 0.5) * 0.3);
    // the surface roots (./dressing.js) grow out of these ridges: { a (rad, in the tree's own frame), main (a ridge beside a stem) }
    footRidges = ridges.map((a, i) => ({ a: +a.toFixed(4), main: i < stemAz.length * 2 }));
    const SIDES = 36, YS = [-1.5, -0.9, -0.55, -0.25, 0.0, 0.12, 0.22, 0.31, 0.39, 0.46, 0.52, 0.56, 0.59, 0.61];
    const rCore = LAUREL.trunkR * (stems === 2 ? 0.84 : 0.93);
    const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
    const rAt = (a, y) => {
      // a trumpet that widens toward the ground and on into it (so the low side on a slope meets the ground with a
      // flare), rounding back in deep under the ground line (a bulb, not a flat wall), closing in a low dome on top
      const under = y < 0.1 ? 1 - 0.45 * smoothstep(0.1, -0.9, y) : 1;
      const swell = Math.min(FOOT.swell, 1 + (FOOT.swell - 1) * Math.exp(-(y - 0.2) / 0.35)) * (1 - 0.3 * smoothstep(0.8, 1.35, y)) * under;
      // the ridges: strongest at the ground, running up the foot and fading by 1.1 m
      const fold = FOOT.fold * Math.min(1, Math.exp(-(y - 0.1) / 0.45));
      let k = 0;
      for (let i = 0; i < ridges.length; i++) { const d = angd(a, ridges[i]) / (i >= stemAz.length * 2 ? FOOT.ridge * 0.8 : FOOT.ridge); k += Math.exp(-d * d) * (i >= stemAz.length * 2 ? 0.6 : 1); }
      k = Math.min(1.2, k);
      const wob = 0.06 * (noise3(Math.cos(a) * 2 + 3, y * 2, Math.sin(a) * 2) - 0.5);
      const cap = y <= 0.3 ? 1 : Math.sqrt(Math.max(0.0009, 1 - ((y - 0.3) / 0.31) ** 2));
      return rCore * swell * cap * (1 + fold * k + wob);
    };
    const ring = YS.map((y) => {
      const out = [];
      for (let k = 0; k <= SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2;
        const r = rAt(a, y);
        out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      return out;
    });
    const reps = Math.max(1, Math.round((2 * Math.PI * rCore * 1.4) / TU));
    const uvAt = (j, k) => [(k / SIDES) * reps, (YS[j] + 1.5) / TV];
    const nrm = (j, k) => {
      const kp = ring[j][(k + 1) % SIDES], km = ring[j][(k + SIDES - 1) % SIDES];
      const up = ring[Math.min(YS.length - 1, j + 1)][k % SIDES], dn = ring[Math.max(0, j - 1)][k % SIDES];
      return norm(cross(sub(up, dn), sub(kp, km)));
    };
    for (let j = 0; j < YS.length - 1; j++) {
      for (let k = 0; k < SIDES; k++) {
        const a = ring[j][k], b = ring[j][k + 1], c = ring[j + 1][k], d = ring[j + 1][k + 1];
        const na = nrm(j, k), nb = nrm(j, k + 1), nc = nrm(j + 1, k), nd = nrm(j + 1, k + 1);
        // the foot is damp and dark near the ground, darkest in the folds between ridges
        const footCol = (p) => mul(barkCol(p), 0.6 + 0.4 * smoothstep(0.1, 1.2, p[1]));
        const ca = footCol(a), cb = footCol(b), cc = footCol(c), cd = footCol(d);
        tri(a, c, b, na, nc, nb, ca, cc, cb, uvAt(j, k), uvAt(j + 1, k), uvAt(j, k + 1), 1);
        tri(b, c, d, nb, nc, nd, cb, cc, cd, uvAt(j, k + 1), uvAt(j + 1, k), uvAt(j + 1, k + 1), 1);
      }
    }
  }
  const woodVerts = P.length / 3;

  /* ---- the clumps of foliage: at the twig ends, then round the dome */
  const clumps = [];
  for (const e of tips) {
    const c = add(e, [0, 0.45, 0]);
    const d = crownDepth(c);
    const cc = d > 0.7 ? add(crownC, mul(sub(c, crownC), 0.7 / d)) : c;
    clumps.push({ c: cc, r: 1.05 + R() * 0.35 });
  }
  let guard = 0;
  while (clumps.length < CLUMPS && guard++ < 6000) {
    const th = R() * Math.PI * 2;
    const y = Math.min(1, -0.25 + 1.2 * R());
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const sh = 0.5 + R() * 0.22;
    const c = [crownC[0] + rr * Math.cos(th) * crownR[0] * sh, crownC[1] + y * crownR[1] * sh, crownC[2] + rr * Math.sin(th) * crownR[2] * sh];
    if (clumps.some((L) => Math.hypot(L.c[0] - c[0], L.c[1] - c[1], L.c[2] - c[2]) < 1.35)) continue;
    clumps.push({ c, r: 1.05 + R() * 0.4 });
  }
  if (clumps.length > CLUMPS) clumps.length = CLUMPS;
  for (const L of clumps) L.c[1] = Math.max(L.c[1], CROWN_BASE + L.r * 0.8);
  // the low version: each clump as a rough icosahedron (shadow only)
  for (let li = 0; li < clumps.length; li++) {
    const L = clumps[li];
    const ls = ICO0[0].map((v) => add(L.c, [v[0] * L.r * 0.92, v[1] * L.r * 0.8, v[2] * L.r * 0.92]));
    for (const [a, b, c] of ICO0[1]) { const n = norm(cross(sub(ls[b], ls[a]), sub(ls[c], ls[a]))); lowTri(ls[a], ls[b], ls[c], n, n, n); }
  }

  /* ---- the leaf sprays: cards on the clumps, thick on a clump's outside, thin inside */
  const sumR2 = clumps.reduce((s, L) => s + L.r * L.r, 0);
  let cards = 0;
  const cosF = Math.cos(LEAF_CARDS.fold), sinF = Math.sin(LEAF_CARDS.fold);
  for (let li = 0; li < clumps.length; li++) {
    const L = clumps[li];
    const want = Math.round((LEAF_CARDS.count * L.r * L.r) / sumR2);
    let made = 0; guard = 0;
    const outC = crownN(L.c);
    while (made < want && guard++ < want * 40) {
      const d = norm([R() * 2 - 1, R() * 2 - 1, R() * 2 - 1]);
      // more sprays on the side of the clump that faces out of the crown, few on its inner side
      const facing = dot(d, outC);
      if (R() > 0.3 + 0.7 * Math.max(0, facing * 0.5 + 0.5) ** 1.5) continue;
      const depth = 0.5 + 0.5 * Math.sqrt(R());
      const p = add(L.c, [d[0] * L.r * depth, d[1] * L.r * depth * (d[1] < 0 ? 0.72 : 0.95), d[2] * L.r * depth]);
      if (p[1] < CROWN_BASE + 0.2 || crownDepth(p) > 1.06) continue;
      // which way the spray looks: out of its clump and out of the crown
      const out = norm(mix(d, crownN(p), 0.5));
      // its twig: along the clump's surface, a little out, and up toward the light
      let t = norm(cross(out, [R() - 0.5, R() - 0.5, R() - 0.5]));
      if (t[1] < -0.3) t = mul(t, -1);
      const tw = norm(add(add(mul(t, 0.75), mul(out, 0.45)), [0, 0.3, 0]));
      const cn = norm(sub(out, mul(tw, dot(out, tw))));              // the card's face
      const sx = cross(tw, cn);                                     // across the card (its +u)
      const size = LEAF_CARDS.size[0] + R() * (LEAF_CARDS.size[1] - LEAF_CARDS.size[0]);
      const hw = size * 0.5, h = size;
      const B = sub(p, mul(tw, size * 0.08));
      const BL = add(add(B, mul(sx, -hw * cosF)), mul(cn, hw * sinF)), BR = add(add(B, mul(sx, hw * cosF)), mul(cn, hw * sinF));
      const TL = add(BL, mul(tw, h)), TC = add(B, mul(tw, h)), TR = add(BR, mul(tw, h));
      const cell = CELLS[Math.floor(R() * 4)];
      const um = (cell.u0 + cell.u1) / 2;
      const uv = { BL: [cell.u0, cell.v1], B: [um, cell.v1], BR: [cell.u1, cell.v1], TL: [cell.u0, cell.v0], TC: [um, cell.v0], TR: [cell.u1, cell.v0] };
      // the normal: the card's own face bent toward the crown's dome, so the crown shades as one mass of foliage
      const nv = norm(mix(cn, crownN(p), 0.55));
      const nL = norm(add(nv, mul(sx, -0.25))), nR = norm(add(nv, mul(sx, 0.25)));
      // the colour (a multiplier on the atlas): shade by depth, but only part of the way (the light already darkens the
      // inside of the crown; at full depth shade the inner leaves were near black and a far crown in fog read as dark
      // pepper); the tips facing the sky lighter and yellower
      const g = (LEAF_SHADE + (1 - LEAF_SHADE) * ao(p)) * (0.85 + 0.3 * R());
      const sky = Math.max(0, nv[1]) * smoothstep(crownC[1] - 1.5, crownC[1] + crownR[1], p[1] + tw[1] * h);
      const base = mul(LAUREL_COLOURS.leafMul, g * 0.88);
      const tip = mul(mix(LAUREL_COLOURS.leafMul, LAUREL_COLOURS.tipMul, sky), g * (1.0 + 0.15 * sky));
      tri(BL, B, TC, nL, nv, nv, base, base, tip, uv.BL, uv.B, uv.TC, LEAF_FLAG);
      tri(BL, TC, TL, nL, nv, nL, base, tip, tip, uv.BL, uv.TC, uv.TL, LEAF_FLAG);
      tri(B, BR, TR, nv, nR, nR, base, base, tip, uv.B, uv.BR, uv.TR, LEAF_FLAG);
      tri(B, TR, TC, nv, nR, nv, base, tip, tip, uv.B, uv.TR, uv.TC, LEAF_FLAG);
      made++; cards++;
    }
  }

  const position = new Float32Array(P), normal = new Float32Array(N), color = new Float32Array(C), uvA = new Float32Array(U), bark = new Float32Array(K);
  const bakeColor = new Float32Array(color);
  for (let i = 0; i < woodVerts; i++) for (let k = 0; k < 3; k++) bakeColor[i * 3 + k] *= LAUREL_COLOURS.barkMean[k];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], position[i + k]); hi[k] = Math.max(hi[k], position[i + k]); }
  const centre = mix(lo, hi, 0.5);
  let r2 = 0;
  for (let i = 0; i < position.length; i += 3) r2 = Math.max(r2, (position[i] - centre[0]) ** 2 + (position[i + 1] - centre[1]) ** 2 + (position[i + 2] - centre[2]) ** 2);
  return {
    position, normal, color, uv: uvA, bark, bakeColor, woodVerts, tris: position.length / 9, woodTris: woodVerts / 3, centre, radius: Math.sqrt(r2), height: hi[1],
    clumps: clumps.length, cards, footRidges,
    low: { position: new Float32Array(LP), normal: new Float32Array(LN), tris: LP.length / 9 },
  };
}

/** One part of the tree (`'wood'` or `'leaves'`) as its own arrays (views into the whole). */
export function laurelPart(geo, part) {
  const a = part === 'wood' ? 0 : geo.woodVerts, b = part === 'wood' ? geo.woodVerts : geo.position.length / 3;
  return {
    position: geo.position.subarray(a * 3, b * 3), normal: geo.normal.subarray(a * 3, b * 3), color: geo.color.subarray(a * 3, b * 3),
    uv: geo.uv.subarray(a * 2, b * 2), bark: geo.bark.subarray(a, b), tris: (b - a) / 3,
  };
}
