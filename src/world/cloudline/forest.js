/**
 * THE CANOPY SEAM (Milestone 4 §3.2 "Canopy"; area A, M4.1). Owner: world, `src/world/cloudline/**`. Everyone else only
 * calls: hero-anim (the kite neither opens nor flies below the canopy top; landing fields are open ground), instruments
 * (trunks block sight by real occlusion; a Sonde holds above the canopy), nav, fauna, audio (drip), engine (masks).
 *
 * The Cloudline forest as data: seeded tree places, each with its species and height. Drawn through
 * `src/world/impostors/**` (engine), never from here. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT. Trees are seeded on a jittered grid (SPACING_M, one tree a cell, the cell's point moved by up to
 * JITTER of the spacing) over the ground that is the Cloudline's (the island recipe's dominant biome, as regions.js
 * classifies it) and lies between 60 and 215 m (CL1). A tree keeps CLEAR_M off every hut, path, winch, basket end, the
 * Harp's frame and the landing fields (and its crown stays off a landing field); KEEP_CABLE_M off each basket cable.
 * B7 keeps CLEAR_M + 4 m open and B8 keeps B8_CLEAR_M (F71's lens stands there). The Harp keeps HARP_CLEAR_M either side
 * of its frame. Each trail's deck keeps trunks 0.5 m off its edge.
 * Laurels below HEATHER_FROM_M, tree heather above it (smaller). No fern is placed at blockout (ferns are never cover).
 * The whole set (1,985 trees at this seed and spacing; 74.3 % of the band under a crown, src/world/blockout/row0.mjs) is
 * built once, on the first read of FOREST, from the seed (about 20 ms in Node once the recipe is ready).
 * Wave 1 close: the cover was 70.9 %, only 0.9 points over CL1's 70 % bar. The count is the budget (about 2,000, the EF8
 * slope's), so the crowns grew instead: LAUREL.crownR 3.0 -> 3.25 m (74.3 %, 4.3 points of margin).
 */
import { heightAt, biomesAt, rng, fbm } from '../island/recipe.js';
import { WINCHES, HARP_FRAME } from '../sites/fogharp-layout.js';
import { BASKETS } from '../settlements/mistfold-baskets.js';
import { HUTS, PATHS, LANDING_FIELDS, NETS, GOAT_FOLD, CISTERN, STREET, BENCHMARKS } from '../blockout/places.js';
import { TRAILS, TRAIL_HALF_M } from '../blockout/trails.js';

/**
 * @typedef {'laurel'|'heather'|'fern'} ForestSpecies   the three plants of CL2 (a fern is never cover: CL4)
 *
 * @typedef {object} Tree
 * @property {string} id
 * @property {ForestSpecies} species
 * @property {number} x            engine x (m)
 * @property {number} z            engine z (m)
 * @property {number} y            ground height under the trunk (m)
 * @property {number} height       trunk foot to crown top (m)
 * @property {number} crownR       crown radius (m)
 * @property {number} trunkR       trunk radius at chest height (m); a fern's is 0
 *
 * @typedef {object} ForestData
 * @property {number} seed
 * @property {ReadonlyArray<Readonly<Tree>>} trees
 * @property {{ min: number, max: number }} band   trees stand only between these ground heights (m): CL1 says 60-215
 */

/** CL1: trees only between 60 and 215 m of ground height. */
export const FOREST_BAND = Object.freeze({ min: 60, max: 215 });
/** The seed, the grid and the clearances (*): every number here is a blockout starting value. */
export const FOREST_SEED = 4417;
export const SPACING_M = 4.42;
export const JITTER = 0.42;
export const CLEAR_M = 8;
export const KEEP_CABLE_M = 5;
/** Open ground either side of the Harp's frame (round 1 used CLEAR_M, 8 m: crowns stood inside the span, in front of its cables). */
export const HARP_CLEAR_M = 16;
/** B8 is F71's lens: a benchmark is a place to sight from, so its open ground reaches 24 m (at 12 m the crowns round it hid the slope below: F71 refused at a8b3f622). */
export const B8_CLEAR_M = 24;
export const HEATHER_FROM_M = 175;
/** The laurel at scale 1 (the grey blockout tree): 10 m tall, crown radius 3.25 m, trunk radius 0.3 m. */
export const LAUREL = Object.freeze({ height: 10, crownR: 3.25, trunkR: 0.3 });
/** The Cloudline's search box (the ground 60-215 m in it lies inside x -92..320, z -360..-132). */
export const BOX = Object.freeze({ x0: -100, x1: 330, z0: -370, z1: -125 });

const CL = 3;   // the cloudline's index in recipe.js BIOMES
const _w = new Float32Array(6);
/** Is (x, z) the Cloudline's ground (the recipe's dominant biome, as regions.js's biomeRegion)? */
export function isCloudline(x, z) {
  biomesAt(x, z, _w);
  let k = 0;
  for (let i = 1; i < 6; i++) if (_w[i] > _w[k]) k = i;
  return k === CL;
}

const segD2 = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ez = az + dz * t - pz;
  return ex * ex + ez * ez;
};

/** The places a tree keeps clear of: discs { x, z, r } and segments { a, b, r } (r already includes the clearance). */
export const CLEARINGS = Object.freeze((() => {
  const discs = [], segs = [];
  for (const h of HUTS) discs.push({ id: h.id, x: h.x, z: h.z, r: h.r + CLEAR_M });
  for (const n of NETS) discs.push({ id: n.id, x: n.x, z: n.z, r: n.w / 2 + CLEAR_M });
  discs.push({ id: 'goat-fold', x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r + CLEAR_M });
  discs.push({ id: 'cistern', x: CISTERN.x, z: CISTERN.z, r: CISTERN.r + CLEAR_M });
  for (const w of WINCHES) discs.push({ id: w.id, x: w.x, z: w.z, r: 1.5 + CLEAR_M });
  for (const b of BASKETS) for (const e of [b.a, b.b]) discs.push({ id: `${b.id}-end`, x: e.x, z: e.z, r: 1.5 + CLEAR_M });
  // a landing field: no trunk inside it and no crown over it (the largest crown is 1.25 x LAUREL.crownR, 4.06 m)
  for (const f of LANDING_FIELDS) discs.push({ id: f.id, x: f.x, z: f.z, r: f.r + 4.5 });
  // a benchmark is a place to stand and sight from: open ground round it (F71 stands at B8)
  for (const [id, b] of Object.entries(BENCHMARKS)) discs.push({ id, x: b.x, z: b.z, r: id === 'B8' ? B8_CLEAR_M : CLEAR_M + 4 });
  segs.push({ id: 'street', a: [STREET.x0, STREET.z], b: [STREET.x1, STREET.z], r: STREET.half + CLEAR_M });
  // the Harp's span is open ground HARP_CLEAR_M either side of the frame, so no crown stands inside it or in front of a cable
  segs.push({ id: 'harp-frame', a: [HARP_FRAME.west.x, HARP_FRAME.west.z], b: [HARP_FRAME.east.x, HARP_FRAME.east.z], r: HARP_CLEAR_M });
  for (const p of PATHS) for (let i = 1; i < p.pts.length; i++) segs.push({ id: p.id, a: p.pts[i - 1], b: p.pts[i], r: CLEAR_M });
  for (const b of BASKETS) segs.push({ id: `${b.id}-cable`, a: [b.a.x, b.a.z], b: [b.b.x, b.b.z], r: KEEP_CABLE_M });
  // a trail's deck (src/world/blockout/trails.js) keeps every trunk 0.5 m off its edge; crowns may hang over it
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) segs.push({ id: t.id, a: [t.pts[i - 1][0], t.pts[i - 1][2]], b: [t.pts[i][0], t.pts[i][2]], r: TRAIL_HALF_M + 0.5 });
  return { discs: Object.freeze(discs.map(Object.freeze)), segs: Object.freeze(segs.map(Object.freeze)) };
})());

/** Is (x, z) inside a clearing (the reason, or null)? */
export function clearingAt(x, z) {
  for (const d of CLEARINGS.discs) if ((x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) return d.id;
  for (const s of CLEARINGS.segs) if (segD2(x, z, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r * s.r) return s.id;
  return null;
}

/**
 * WHERE LOW PLANTS MAY NOT GROW (wave 2 look, fix round, Dec 7). A tree keeps CLEAR_M (8 m) off a hut, but a fern or a
 * shrub at the forest's edge does not need that much room: at 2861b9b0 the slope between hut 6 and the first laurels
 * (F72-laurel's view) was a bare tan dune because the whole 10.6 m disc round the hut was a clearing. Low plants keep
 * a smaller margin: 2 m off a hut's wall (3.5 m at 3ea0ee5e left F72-laurel's middle slope bare), 1.5 m off a net
 * frame, the goat fold, a winch or a basket end, 2 m off the cistern, 1.2 m off the street, a path or a trail deck. The Harp's open span, the landing fields and the benchmarks keep
 * the trees' margins (F71's and F73's views stay as they were).
 */
export const PLANT_CLEARINGS = Object.freeze((() => {
  const discs = [], segs = [];
  for (const h of HUTS) discs.push({ id: h.id, x: h.x, z: h.z, r: h.r + 2 });
  for (const n of NETS) discs.push({ id: n.id, x: n.x, z: n.z, r: n.w / 2 + 1.5 });
  discs.push({ id: 'goat-fold', x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r + 1.5 });
  discs.push({ id: 'cistern', x: CISTERN.x, z: CISTERN.z, r: CISTERN.r + 2 });
  for (const w of WINCHES) discs.push({ id: w.id, x: w.x, z: w.z, r: 3 });
  for (const b of BASKETS) for (const e of [b.a, b.b]) discs.push({ id: `${b.id}-end`, x: e.x, z: e.z, r: 3 });
  for (const f of LANDING_FIELDS) discs.push({ id: f.id, x: f.x, z: f.z, r: f.r + 4.5 });
  for (const [id, b] of Object.entries(BENCHMARKS)) discs.push({ id, x: b.x, z: b.z, r: id === 'B8' ? B8_CLEAR_M : CLEAR_M + 4 });
  segs.push({ id: 'street', a: [STREET.x0, STREET.z], b: [STREET.x1, STREET.z], r: STREET.half + 1.2 });
  segs.push({ id: 'harp-frame', a: [HARP_FRAME.west.x, HARP_FRAME.west.z], b: [HARP_FRAME.east.x, HARP_FRAME.east.z], r: HARP_CLEAR_M });
  for (const p of PATHS) for (let i = 1; i < p.pts.length; i++) segs.push({ id: p.id, a: p.pts[i - 1], b: p.pts[i], r: 1.2 });
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) segs.push({ id: t.id, a: [t.pts[i - 1][0], t.pts[i - 1][2]], b: [t.pts[i][0], t.pts[i][2]], r: TRAIL_HALF_M + 0.3 });
  return { discs: Object.freeze(discs.map(Object.freeze)), segs: Object.freeze(segs.map(Object.freeze)) };
})());

/** Is (x, z) kept clear of low plants (the reason, or null)? */
export function plantClearingAt(x, z) {
  for (const d of PLANT_CLEARINGS.discs) if ((x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) return d.id;
  for (const s of PLANT_CLEARINGS.segs) if (segD2(x, z, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r * s.r) return s.id;
  return null;
}

function seed() {
  const rnd = rng(FOREST_SEED);
  const trees = [];
  const S = SPACING_M;
  for (let z = BOX.z0; z < BOX.z1; z += S) {
    for (let x = BOX.x0; x < BOX.x1; x += S) {
      const jx = (rnd() * 2 - 1) * JITTER * S, jz = (rnd() * 2 - 1) * JITTER * S, s = rnd(), yaw = rnd();
      const px = x + S / 2 + jx, pz = z + S / 2 + jz;
      const y = heightAt(px, pz);
      if (y < FOREST_BAND.min || y > FOREST_BAND.max) continue;
      if (!isCloudline(px, pz)) continue;
      if (clearingAt(px, pz)) continue;
      const heather = y >= HEATHER_FROM_M;
      // (area A fix round, judge's fix 8) a laurel's size is half its own pick, half its stand's (a slow pattern about 45 m
      // across: tall groves in the damp hollows, low ones on the spurs), 0.72-1.34 (0.85-1.25 before): at bd358b94 the
      // ridge laurels in F72-laurel stood all one height and read as a clipped hedge
      const stand = Math.min(1, Math.max(0, (fbm(px * 0.022 + 11.3, pz * 0.022 - 4.7, 2) - 0.25) * 2));
      const k = heather ? 0.6 + 0.25 * s : 0.72 + 0.62 * (0.55 * s + 0.45 * stand);
      trees.push(Object.freeze({
        id: `t${trees.length}`, species: heather ? 'heather' : 'laurel',
        x: Math.round(px * 100) / 100, z: Math.round(pz * 100) / 100, y: Math.round(y * 100) / 100,
        height: Math.round(LAUREL.height * k * 100) / 100, crownR: Math.round(LAUREL.crownR * k * 100) / 100,
        trunkR: Math.round(LAUREL.trunkR * k * 100) / 100, yaw: Math.round(yaw * Math.PI * 2 * 1000) / 1000,
      }));
    }
  }
  return Object.freeze(trees);
}

/* the spatial hash: 8 m cells, built with the trees */
const HC = 8;
let _trees = null, _hash = null, _maxCrown = 0;
function ensure() {
  if (_trees) return;
  _trees = seed();
  _hash = new Map();
  for (const t of _trees) {
    const k = `${Math.floor(t.x / HC)},${Math.floor(t.z / HC)}`;
    let a = _hash.get(k); if (!a) _hash.set(k, (a = [])); a.push(t);
    if (t.crownR > _maxCrown) _maxCrown = t.crownR;
  }
}
function each(x, z, r, fn) {
  ensure();
  const i0 = Math.floor((x - r) / HC), i1 = Math.floor((x + r) / HC), j0 = Math.floor((z - r) / HC), j1 = Math.floor((z + r) / HC);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = _hash.get(`${i},${j}`); if (a) for (const t of a) fn(t); }
}

/** The forest as data, seeded on first read. @type {Readonly<ForestData>} */
export const FOREST = Object.freeze({
  seed: FOREST_SEED,
  get trees() { ensure(); return _trees; },
  band: FOREST_BAND,
});

/**
 * The top of the canopy over (x, z), metres above sea level; 0 where it is open (no crown overhead).
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function canopyTopAt(x, z) {
  let top = 0;
  each(x, z, _maxCrown || LAUREL.crownR * 1.25, (t) => {
    if (t.species === 'fern') return;
    if ((t.x - x) ** 2 + (t.z - z) ** 2 <= t.crownR * t.crownR && t.y + t.height > top) top = t.y + t.height;
  });
  return top;
}

/**
 * The nearest trunk within `r` metres of `pos`, or null. Ferns have no trunk and are never returned.
 * @param {{ x: number, z: number }} pos
 * @param {number} r
 * @returns {Readonly<Tree> | null}
 */
export function trunkNear(pos, r) {
  let best = null, bd = r * r;
  each(pos.x, pos.z, r, (t) => {
    if (t.species === 'fern' || !(t.trunkR > 0)) return;
    const d = (t.x - pos.x) ** 2 + (t.z - pos.z) ** 2;
    if (d <= bd) { bd = d; best = t; }
  });
  return best;
}
