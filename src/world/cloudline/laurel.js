/**
 * THE CLOUDLINE LAUREL, FINISHED (Milestone 4 wave 2 look; M4-BRIEFS §4 CL2, PROCESS §5 step D: the forest's one
 * finished example). Original work, made in code from a seed. Pure: no THREE, no DOM, so Node and the page build the
 * same tree.
 *
 * The laurel of the cloud forest (BIBLE: the Cloudline's dense dark laurel). At scale 1 it fills the forest data's
 * laurel (./forest.js LAUREL): 10 m tall, crown radius 3.25 m, trunk radius 0.3 m, so the cover the forest data counts is
 * the cover drawn.
 *   - Two to four smooth grey-brown stems from one root, each leaning its own way. They rise out of ONE BUTTRESSED
 *     FOOT: a smooth swelling of the root, folded into rounded ridges (two flanking each stem) that spread and meet the
 *     ground (R-M4-18: the old root flares were thin tubes poking out and read as claws). Each stem splits into limbs,
 *     each limb into twigs that reach into the crown. Pale lichen blotches on the bark; the page's shader adds the
 *     bark's fine texture (long shallow fissures) on top (./patch.js).
 *   - The crown: overlapping rounded masses of leaves in a tall dome from about 3.5 m up (dense trees in a dense stand
 *     grow tall, not wide), darker inside and underneath.
 *   - On the masses' faces, LEAF CLUSTERS: five or six laurel leaves each, every leaf a long smooth oval (about 3 to 1,
 *     a soft point at the tip, folded a little along its midrib so its two halves catch the light differently), held
 *     up and out round the end of a twig and overlapping (R-M4-18: the old three-pointed sprays read as flat spiky
 *     stars). The masses are the same dark green a shade under the leaves, so the clusters read as the crown's own
 *     leaves. Clusters cover the undersides too (from inside the forest you look up at them). A leaf faces out of the
 *     crown (built one way only). Dark glossy green, new growth lighter at the top. Nothing is alpha-tested, so the
 *     tree bakes cleanly into an impostor (src/world/impostors/bake.js).
 *   - MOSS ON THE NORTH FACE. Every vertex carries `bark` (1 on the stems, limbs and foot, LEAF_FLAG on a leaf, 0 on a
 *     leaf mass). Moss is
 *     drawn by the page's shader from the WORLD normal (each tree stands at its own turn, so moss cannot be painted in
 *     the tree's own frame): `mossAt` below is the rule, the same numbers as the shader in ./patch.js. The forest row
 *     (./laurel.test.mjs) reads it on north and south faces: north-facing bark (aspect within 60 deg of north) carries
 *     at least 3 times the moss of south-facing bark (CL2's bar for rock, held here for bark).
 *
 *   laurelGeometry({ seed }) -> { position, normal, color, bark, tris, centre, radius, height, low }
 *     non-indexed triangles, counter-clockwise from outside; local space, root at the origin, +Y up.
 *     `low` is the low version for the shadow map (CL10: "trees cast from a low LOD only"): the stems and the leaf
 *     masses only, about a tenth of the triangles.
 *
 * Budget: CL2, at most 12,000 triangles at LOD0 (LAUREL_BUDGET).
 */
import { LAUREL } from './forest.js';

export const LAUREL_BUDGET = Object.freeze({ triangles: 12000, lowTriangles: 1600 });
/** The leaf clusters: how many, and the leaves in each (4 triangles a leaf). */
export const LEAF_CLUSTERS = Object.freeze({ count: 190, leaves: [5, 6], length: [0.22, 0.29], aspect: 0.36 });
/**
 * The leaf masses: how many, each a twice-subdivided icosphere (320 triangles) so its outline is round, not a polygon
 * of flat facets (R-M4-18 film at f61b9c9a: the once-subdivided masses showed straight edges against the sky).
 */
const LOBES = 20;
/** The lowest a leaf mass reaches (m, at scale 1): under it the stems stand clear. */
export const CROWN_BASE = 5.0;
/**
 * The foot (R-M4-18 fix 6): how far it swells over the stems at the ground, and how deep its ridges fold. At 1.6 and 0.8
 * it read as a flat slab or a boot on the slope in F70 (check at 2c556429); a gentle flare reads as a trunk going into
 * the ground.
 */
export const FOOT = Object.freeze({ swell: 1.3, fold: 0.4 });

/**
 * The `bark` attribute's values: 1 on the wood, LEAF_FLAG on a modelled leaf, 0 on a leaf mass. The page's shader
 * (./patch.js) draws the bark's texture where it is 1 and the masses' own leaves where it is 0.
 */
export const LEAF_FLAG = 0.25;

/** Linear albedo (vertex colours are linear). */
export const LAUREL_COLOURS = Object.freeze({
  bark: [0.082, 0.082, 0.07],      // smooth grey bark, damp, a little green (sRGB about #4f4f4a): darker than the fog, so
                                   // trunks read as silhouettes going grey with distance (R-M4-18). At #5f574f (fix 5)
                                   // the warm dusk light and the grade turned the trunks pink in F70
  barkDark: [0.05, 0.052, 0.042],  // the root flare, damp
  lichen: [0.25, 0.28, 0.21],      // pale grey-green lichen blotches
  leaf: [0.045, 0.095, 0.04],      // dark glossy laurel green (BIBLE's Cloudline laurel, sRGB about #3e5b3a)
  leafNew: [0.105, 0.155, 0.05],   // new growth at the crown's top
  mass: [0.038, 0.08, 0.034],      // the leaf masses under the clusters: a shade under the leaves, so the clusters read
                                   // as the masses' own leaves, not as stickers on dark balls
});

/** The moss the shader paints (sRGB about #56603f, the BIBLE's felt-moss) and its rule. */
export const MOSS = Object.freeze({ colour: [0.05, 0.088, 0.03], north: 1.05, up: 0.3, low: 0.3, noise: 0.55, edge0: 0.24, edge1: 0.6, amount: 0.95 });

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
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * How much moss a bark point carries, 0-1, from its WORLD normal (engine frame: north is -z) and world position, and
 * its height over the tree's root. The shader in ./patch.js is the same sum. Moss grows where the bark faces north
 * (the cloud's damp side, out of the sun), on upper faces of leaning limbs, and low on the trunk; a noise breaks it into
 * patches.
 */
export function mossAt(nx, ny, nz, wx, wy, wz, hOverRoot) {
  const north = Math.max(0, -nz), up = Math.max(0, ny);
  const low = 1 - smoothstep(0.3, 3.0, hOverRoot);
  const n = noise3(wx * 2.3, wy * 1.1, wz * 2.3);
  const s = MOSS.north * north + MOSS.up * up + MOSS.low * low + MOSS.noise * (n - 0.5);
  return smoothstep(MOSS.edge0, MOSS.edge1, s) * MOSS.amount;
}

/** An icosphere of subdivision `d` (0: 12 verts, 20 faces; 1: 42, 80): [verts, faces] on the unit sphere. */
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
const ICO2 = icosphere(2), ICO0 = icosphere(0);

/**
 * @param {{ seed?: number }} [o]
 */
export function laurelGeometry({ seed = 11 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [], K = [];
  const LP = [], LN = [];   // the low version (shadow only): positions and normals
  const tri = (a, b, c, na, nb, nc, ca, cb, cc, bark = 0) => { P.push(...a, ...b, ...c); N.push(...na, ...nb, ...nc); C.push(...ca, ...cb, ...cc); K.push(bark, bark, bark); };
  const lowTri = (a, b, c, na, nb, nc) => { LP.push(...a, ...b, ...c); LN.push(...na, ...nb, ...nc); };

  // the crown: a tall dome whose top is the laurel's height and whose radius is the data's crown radius
  const H = LAUREL.height, CR = LAUREL.crownR;
  const crownC = [0, H - 3.3, 0], crownR = [CR, 3.3, CR];
  const crownN = (p) => norm([(p[0] - crownC[0]) / (crownR[0] ** 2), (p[1] - crownC[1]) / (crownR[1] ** 2), (p[2] - crownC[2]) / (crownR[2] ** 2)]);
  const crownDepth = (p) => Math.hypot((p[0] - crownC[0]) / crownR[0], (p[1] - crownC[1]) / crownR[1], (p[2] - crownC[2]) / crownR[2]);
  // occlusion baked in the colour: the crown darker inside and underneath (the impostor bake keeps it)
  const ao = (p) => {
    const d = Math.min(1.1, crownDepth(p));
    const lo = Math.max(0, Math.min(1, (p[1] - (crownC[1] - crownR[1])) / (2 * crownR[1])));
    return Math.max(0.35, Math.min(1, 0.3 + 0.65 * d * d) * (0.6 + 0.4 * lo));
  };

  /* ---- wood: tapered tubes along polylines */
  const tube = (pts, r0, r1, sides, colour, low = false) => {
    const n = pts.length, rings = [];
    let ref = [1, 0, 0];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const dir = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (Math.abs(dot(dir, ref)) > 0.9) ref = [0, 0, 1];
      const u = norm(cross(dir, ref)), w = cross(dir, u);
      const r = r0 + (r1 - r0) * t;
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const nn = add(mul(u, Math.cos(a)), mul(w, Math.sin(a)));
        // the bark is not a perfect round: a little fluting
        const rr = r * (1 + 0.06 * Math.sin(a * 3 + i * 0.7));
        const p = add(pts[i], mul(nn, rr));
        ring.push({ p, n: nn, c: colour(p, nn, t) });
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < sides; k++) {
        const k2 = (k + 1) % sides;
        const a = A[k], b = A[k2], c = B[k], d = B[k2];
        // counter-clockwise seen from outside: (u, w, dir) is right-handed, so a -> b -> c turns outward
        tri(a.p, b.p, c.p, a.n, b.n, c.n, a.c, b.c, c.c, 1);
        tri(b.p, d.p, c.p, b.n, d.n, c.n, b.c, d.c, c.c, 1);
        if (low) { lowTri(a.p, b.p, c.p, a.n, b.n, c.n); lowTri(b.p, d.p, c.p, b.n, d.n, c.n); }
      }
    }
  };
  const barkCol = (p) => {
    const base = mix(LAUREL_COLOURS.barkDark, LAUREL_COLOURS.bark, smoothstep(-0.2, 1.6, p[1]));
    let c = mul(base, 0.85 + 0.3 * noise3(p[0] * 3, p[1] * 1.5, p[2] * 3));
    // pale lichen in blotches, more on the upper trunk
    const lich = smoothstep(0.62, 0.78, noise3(p[0] * 4.1 + 9, p[1] * 2.3, p[2] * 4.1 - 3)) * smoothstep(0.8, 2.5, p[1]);
    c = mix(c, LAUREL_COLOURS.lichen, lich * 0.7);
    // in the crown the wood is in the leaves' shade
    if (p[1] > crownC[1] - crownR[1]) c = mul(c, ao(p) * 1.15);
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
      const bend = lean * (1 - 0.45 * t);   // leans out, then turns back up toward the light
      const wob = [(noise3(s * 7.1, t * 3, 1) - 0.5) * 0.4 * t, 0, (noise3(s * 7.1, t * 3, 5) - 0.5) * 0.4 * t];
      pts.push(add(add(base, [Math.cos(az) * bend * len * t, len * t, Math.sin(az) * bend * len * t]), wob));
    }
    const rStem = LAUREL.trunkR * (stems === 2 ? 0.85 : 0.7);
    tube(pts, rStem, rStem * 0.45, 9, barkCol, true);
    stemAz.push(az);
    // limbs from the stem's upper part, each splitting into twigs that end inside the crown
    const top = pts[pts.length - 1];
    const limbs = 2 + Math.floor(R() * 2);
    for (let l = 0; l < limbs; l++) {
      const from = pts[4 + Math.min(2, l)];
      const la = az + (l - (limbs - 1) / 2) * 1.25 + (R() - 0.5) * 0.6;
      const out = 0.55 + R() * 0.5;
      const ld = norm([Math.cos(la) * out, 1, Math.sin(la) * out]);
      const ll = 2.2 + R() * 1.3;
      const lp = [];
      for (let i = 0; i <= 3; i++) lp.push(add(add(from, mul(ld, ll * (i / 3))), [0, -0.12 * Math.sin((i / 3) * Math.PI), 0]));
      tube(lp, rStem * 0.42, rStem * 0.16, 6, barkCol, true);
      const end = lp[lp.length - 1];
      tips.push(end);
      for (let w = 0; w < 2; w++) {
        const wa = la + (w ? 0.7 : -0.7) + (R() - 0.5) * 0.4;
        const wd = norm([Math.cos(wa) * 0.9, 0.8 + R() * 0.4, Math.sin(wa) * 0.9]);
        const wl = 1.0 + R() * 0.7;
        const wp = [lp[2], add(lp[2], mul(wd, wl * 0.5)), add(lp[2], mul(wd, wl))];
        tube(wp, rStem * 0.13, rStem * 0.05, 4, barkCol);
      }
    }
    tips.push(top);
  }

  /* ---- the buttressed foot: one smooth swelling round the stems' root, folded into rounded ridges that spread out and
   * down into the ground (each stem has a ridge either side of it, one more between stems), so the tree stands IN the
   * ground on a broad base instead of on thin roots. Rings from 1.0 m under the root (into any slope) to 1.5 m up. */
  {
    const ridges = [];
    for (const a of stemAz) ridges.push(a - 0.5 - R() * 0.2, a + 0.5 + R() * 0.2);
    const SIDES = 30, YS = [-1.5, -0.9, -0.55, -0.25, 0.0, 0.2, 0.38, 0.58, 0.8, 0.95, 1.12, 1.26, 1.36, 1.43, 1.45];
    const rCore = LAUREL.trunkR * (stems === 2 ? 0.95 : 1.05);
    const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
    const rAt = (a, y) => {
      // a trumpet: it widens toward the ground and on down into it (the root sits 0.2 m under the ground), so on a
      // slope the low side still meets the ground with a flare, never with a straight wall; the top ring tucks into the stems
      // under the ground line it rounds back in (a root bulb), so on a steep slope its low side shows a rounded swelling
      // that turns under, not a flat wall (F70 at fd92d58e: a pale slab down the slope); from 0.9 m down it goes straight
      // on to 1.5 m, so on the steepest slopes the low side never ends in a flat toe in the air (F70 at 94446481: a boot)
      const under = y < 0.1 ? 1 - 0.45 * smoothstep(0.1, -0.9, y) : 1;
      const swell = Math.min(FOOT.swell, 1 + (FOOT.swell - 1) * Math.exp(-(y - 0.2) / 0.35)) * (1 - 0.3 * smoothstep(0.8, 1.35, y)) * under;   // (a step at 1.2 m read as a flat shelf: F70 at 03d53f42)
      const fold = Math.min(FOOT.fold, 0.55 * Math.exp(-(y - 0.2) / 0.3));          // the ridges, strongest at the ground
      let k = 0;
      for (const r of ridges) { const d = angd(a, r) / 0.42; k += Math.exp(-d * d); }
      k = Math.min(1, k);
      const wob = 0.06 * (noise3(Math.cos(a) * 2 + 3, y * 2, Math.sin(a) * 2) - 0.5);
      // the top closes in a low dome between the stems (open at 1.35 m, the stems' bases showed through its rim and the
      // foot read as a flat-topped stump in F70 at e0dee635; closed as a cone to 1.7 m it read as a spike at 9ea00333)
      const cap = y <= 0.95 ? 1 : Math.sqrt(Math.max(0.0009, 1 - ((y - 0.95) / 0.5) ** 2));
      return rCore * swell * cap * (1 + fold * Math.min(1.25, k) + wob);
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
    // smooth normals from the ring grid (central differences round and up)
    const nrm = (j, k) => {
      const kp = ring[j][(k + 1) % SIDES], km = ring[j][(k + SIDES - 1) % SIDES];
      const up = ring[Math.min(YS.length - 1, j + 1)][k], dn = ring[Math.max(0, j - 1)][k];
      return norm(cross(sub(up, dn), sub(kp, km)));
    };
    for (let j = 0; j < YS.length - 1; j++) {
      for (let k = 0; k < SIDES; k++) {
        const a = ring[j][k], b = ring[j][k + 1], c = ring[j + 1][k], d = ring[j + 1][k + 1];
        const na = nrm(j, k), nb = nrm(j, (k + 1) % SIDES), nc = nrm(j + 1, k), nd = nrm(j + 1, (k + 1) % SIDES);
        // the foot is damp and dark near the ground (pale, its sunlit top read as a stone plinth at f61b9c9a)
        const footCol = (p) => mul(barkCol(p), 0.55 + 0.45 * smoothstep(0.2, 1.3, p[1]));
        const ca = footCol(a), cb = footCol(b), cc = footCol(c), cd = footCol(d);
        // the ring runs counter-clockwise seen from above (+y), so (a, c, b) faces outward
        tri(a, c, b, na, nc, nb, ca, cc, cb, 1);
        tri(b, c, d, nb, nc, nd, cb, cc, cd, 1);
      }
    }
  }

  /* ---- the leaf masses: at the twig ends, then filling the dome's shell */
  const lobes = [];
  for (const e of tips) {
    const c = add(e, [0, 0.55, 0]);
    // keep each mass inside the crown's outline
    const d = crownDepth(c);
    const cc = d > 0.68 ? add(crownC, mul(sub(c, crownC), 0.68 / d)) : c;
    lobes.push({ c: cc, r: 1.3 + R() * 0.35 });
  }
  let guard = 0;
  while (lobes.length < LOBES && guard++ < 6000) {
    const th = R() * Math.PI * 2;
    const yy = -0.25 + 1.2 * R();                       // the upper part of the dome, mostly (the crown's foot
                                                        // kept over 4 m: low masses hid the trunks in F70)
    const y = Math.min(1, yy);
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const sh = 0.47 + R() * 0.22;
    const c = [crownC[0] + rr * Math.cos(th) * crownR[0] * sh, crownC[1] + y * crownR[1] * sh, crownC[2] + rr * Math.sin(th) * crownR[2] * sh];
    if (lobes.some((L) => Math.hypot(L.c[0] - c[0], L.c[1] - c[1], L.c[2] - c[2]) < 1.5)) continue;
    lobes.push({ c, r: 1.25 + R() * 0.45 });
  }
  if (lobes.length > LOBES) lobes.length = LOBES;
  // the crown's foot: no mass hangs under CROWN_BASE (R-M4-18 fix 6: at 3.8 m a laurel standing 5 m down the slope held
  // its lowest masses at eye height and hid the trunks behind it in F70; in a dense laurel stand the trunks stand bare
  // to about half the tree's height)
  for (const L of lobes) L.c[1] = Math.max(L.c[1], CROWN_BASE + L.r * 0.87);
  const [IV, IF] = ICO2, [IV0, IF0] = ICO0;
  const lobeShape = (L, li, v) => {
    const k = 1 + 0.24 * (noise3(v[0] * 1.7 + li * 3.1, v[1] * 1.7 + 4, v[2] * 1.7 + li * 1.3) * 2 - 1);
    return add(L.c, [v[0] * L.r * k, v[1] * L.r * k * (v[1] < 0 ? 0.7 : 0.95), v[2] * L.r * k]);
  };
  for (let li = 0; li < lobes.length; li++) {
    const L = lobes[li];
    const vs = IV.map((v) => lobeShape(L, li, v));
    const vn = vs.map(() => [0, 0, 0]);
    for (const [a, b, c] of IF) {
      const fn = cross(sub(vs[b], vs[a]), sub(vs[c], vs[a]));
      for (const i of [a, b, c]) { vn[i][0] += fn[0]; vn[i][1] += fn[1]; vn[i][2] += fn[2]; }
    }
    // normals bent half way toward the crown's dome, so the crown shades as one mass, not as balls
    const nrm = vn.map((n, i) => norm(mix(norm(n), crownN(vs[i]), 0.55)));
    const tint = 0.9 + R() * 0.2;
    const col = vs.map((p) => mul(LAUREL_COLOURS.mass, ao(p) * tint * (0.8 + 0.4 * noise3(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2))));
    for (const [a, b, c] of IF) tri(vs[a], vs[b], vs[c], nrm[a], nrm[b], nrm[c], col[a], col[b], col[c]);
    // the low version: the same mass as an icosahedron (20 faces)
    const ls = IV0.map((v) => lobeShape(L, li, v));
    for (const [a, b, c] of IF0) { const n = norm(cross(sub(ls[b], ls[a]), sub(ls[c], ls[a]))); lowTri(ls[a], ls[b], ls[c], n, n, n); }
  }

  /* ---- leaf sprigs on the masses: five or six oval leaves alternating along a twig that grows out of the mass */
  let sprays = 0;
  guard = 0;
  const leafTop = (p) => Math.max(0, Math.min(1, (p[1] - crownC[1]) / crownR[1]));
  // one laurel leaf: a long smooth oval with a soft point, folded a little along its midrib (its edges lower), 4 triangles.
  // `ln` is the way its upper face looks, `ax` along it (stalk to tip), `ay` = ln x ax.
  const leaf = (base, ax, ay, ln, len, wid, col, colTip) => {
    const fold = -0.16 * wid;
    const at = (u, v) => add(add(base, mul(ax, u * len)), add(mul(ay, v * wid), mul(ln, Math.abs(v) * 2 * fold)));
    const l1 = at(0.2, 0.42), l2 = at(0.6, 0.48), r1 = at(0.2, -0.42), r2 = at(0.6, -0.48), tip = at(1, 0);
    const nL = norm(add(ln, mul(ay, 0.38))), nR = norm(add(ln, mul(ay, -0.38))), nM = ln;
    tri(base, r1, r2, nM, nR, nR, col, col, col, LEAF_FLAG);
    tri(base, r2, tip, nM, nR, nM, col, col, colTip, LEAF_FLAG);
    tri(base, tip, l2, nM, nM, nL, col, colTip, col, LEAF_FLAG);
    tri(base, l2, l1, nM, nL, nL, col, col, col, LEAF_FLAG);
  };
  while (sprays < LEAF_CLUSTERS.count && guard++ < 80000) {
    const li = Math.floor(R() * lobes.length), L = lobes[li];
    const d = norm([R() * 2 - 1, R() * 2 - 1, R() * 2 - 1]);
    // the sprig starts on the mass's own (lumpy) surface, a little in it: its leaves make the crown's outline
    const p = add(lobeShape(L, li, d), mul(d, -0.02 + 0.05 * R()));
    const cn = crownN(p);
    if (dot(d, cn) < 0.1 || crownDepth(p) < 0.74) continue;
    const ln0 = norm(add(mix(d, cn, 0.5), mul([R() - 0.5, R() - 0.5, R() - 0.5], 0.4)));
    const ref = Math.abs(ln0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t0 = norm(cross(ln0, ref)), t1 = cross(ln0, t0);
    const top = leafTop(p);
    const g = ao(p);
    const base = mix(LAUREL_COLOURS.leaf, LAUREL_COLOURS.leafNew, Math.min(1, 0.45 * top + 0.4 * R() * top));
    const nLeaves = LEAF_CLUSTERS.leaves[0] + (R() < 0.5 ? 1 : 0);
    const phi = R() * Math.PI * 2;
    // the twig: out of the mass and along it, a little upward (laurel shoots grow up toward the light)
    const flat = add(mul(t0, Math.cos(phi)), mul(t1, Math.sin(phi)));
    const tw = norm(add(add(mul(flat, 0.85), mul(ln0, 0.55)), [0, 0.15, 0]));
    const side = norm(cross(ln0, tw));
    const size = 0.85 + R() * 0.3;
    for (let k = 0; k < nLeaves; k++) {
      // leaves alternate along the twig, each turned 35-50 deg off it; the last one at the tip points along it
      const last = k === nLeaves - 1;
      const s0 = 0.03 + k * 0.075 * size;
      const sgn = k % 2 ? 1 : -1;
      const off = last ? 0 : (0.6 + 0.25 * R()) * sgn;
      let ax = norm(add(add(mul(tw, Math.cos(off)), mul(side, Math.sin(off))), [0, -0.12 - 0.1 * R(), 0]));
      // the leaf's face looks out of the crown, rolled a little about its own length
      let ln = sub(ln0, mul(ax, dot(ln0, ax)));
      ln = norm(add(ln, mul(cross(ax, ln), (R() - 0.5) * 0.7)));
      const ay = norm(cross(ln, ax));
      const lnF = cross(ax, ay);
      const len = (LEAF_CLUSTERS.length[0] + R() * (LEAF_CLUSTERS.length[1] - LEAF_CLUSTERS.length[0])) * size * (last ? 0.85 : 1);
      // each leaf a little lighter or darker (old and new leaves, the ones that face the sky)
      const v = g * (0.82 + 0.36 * R()) * (0.9 + 0.2 * Math.max(0, lnF[1]));
      const col = mul(base, v), colTip = mul(base, v * 1.1);
      leaf(add(p, mul(tw, s0)), ax, ay, lnF, len, len * LEAF_CLUSTERS.aspect, col, colTip);
    }
    sprays++;
  }

  const position = new Float32Array(P), normal = new Float32Array(N), color = new Float32Array(C), bark = new Float32Array(K);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], position[i + k]); hi[k] = Math.max(hi[k], position[i + k]); }
  const centre = mix(lo, hi, 0.5);
  let r2 = 0;
  for (let i = 0; i < position.length; i += 3) r2 = Math.max(r2, (position[i] - centre[0]) ** 2 + (position[i + 1] - centre[1]) ** 2 + (position[i + 2] - centre[2]) ** 2);
  return {
    position, normal, color, bark, tris: position.length / 9, centre, radius: Math.sqrt(r2), height: hi[1], lobes: lobes.length, sprays,
    low: { position: new Float32Array(LP), normal: new Float32Array(LN), tris: LP.length / 9 },
  };
}
