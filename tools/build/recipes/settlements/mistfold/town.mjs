#!/usr/bin/env node
/**
 * CALIMA — MISTFOLD'S TOWN PIECE (settlements, Milestone 4 wave 2 "look": the twelve huts' ground work, the four fog-net
 * frames and the goat fold; M4-BRIEFS §5 MF1). Original work.
 *
 *   node tools/build/recipes/settlements/mistfold/town.mjs [--out <dir>]
 *     -> public/models/settlements/mistfold/town.glb
 *
 * Everything here is built on the real ground at its place (the island recipe's heightAt, which the drawn ground follows
 * to within 5 cm), so nothing floats and nothing stands on a plinth:
 *   - each hut's wall goes on down into the slope: on its low side the same drystone, course by course, until every
 *     stone is in the ground or on its terrace (only stones that stand out of the ground are laid);
 *   - where the ground falls away under a hut, a terrace (src/world/settlements/mistfold-huts.js TERRACE, built by
 *     ./works.mjs terrace): turf ledges stepping down the slope, each held by a drystone wall at most 1.25 m tall, so no
 *     hut stands on a tall stone drum (Dec 6 check w5);
 *   - at each door: stone steps up from the ground to the threshold where the floor is higher than the ground, or two
 *     flagstones where it is not;
 *   - by the door, at some huts: a stone bench, a water jar, a stack of laurel billets (src/world/settlements/mistfold-huts.js);
 *   - four fog-net frames at the blockout's net places, each pole and peg in the slope;
 *   - the goat fold: a ring of drystone about 1.1 m high that steps with the ground, a wattle hurdle in its gate and a
 *     stone trough.
 * ONE mesh (`town`), the kit's one material: 1 draw. Built about TOWN_ORIGIN (the runtime adds it back).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from '../../../lib/glb.mjs';
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, flagGeo, stoneShade, flagSet, seatOnGround, seatedFlag, flagRim, drawnHeightAt, rng, rod } from './kit.mjs';
import { HUT, drystoneRing, band, netFrame, jar, bench, billets } from './hut.mjs';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { HUT_LOOKS, NET_LOOKS, FOLD_LOOK, TOWN_ORIGIN, builtGround } from '../../../../../src/world/settlements/mistfold-huts.js';
import { cutWall, cutSteps, paths, baskets, basketCar, terrace, fields, pathSurfaceAt } from './works.mjs';
import { SUNK } from '../../../../../src/world/settlements/mistfold-ground.js';
import { COUNTER, BRAZIER } from '../../../../../src/world/blockout/places.js';
import { CISTERN as CISTERN_SPOT, offsetOn } from '../../../../../src/world/settlements/brazier-spots.js';
import { doorApron, basket, chopBlock, spade, turfStack, cistern as cisternPiece, hearth, foldFloor, dung, hayPile, lashing } from './life.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const RECIPE = 'tools/build/recipes/settlements/mistfold/town.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/town.glb'];
// (R-M4-15: a lane may not raise its own budget; the town stays at 60k. The fog nets' cloth is a coarser grid to make
// room for the terraces, Dec 6)
/** (M4 build-out) the basket car is its own mesh in town.glb, drawn once a basket (it moves): `draws` is the town piece's
 *  own, `car` the car's triangles (counted once: the two cars share it) */
export const TOWN_BUDGET = Object.freeze({ triangles: 60000, draws: 1, shippedBytes: 1500000, carTriangles: 1500 });
export { TOWN_ORIGIN };

/**
 * Copy a piece built in its own frame into the town bucket: positions and normals through `matrix` (its world place),
 * less TOWN_ORIGIN; each vertex's v holds its height over the real ground under it (the shader's damp at a wall's foot).
 */
function mergeInto(dst, src, matrix) {
  const nm = new THREE.Matrix3().getNormalMatrix(matrix);
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < src.pos.length / 3; i++) {
    v.set(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]).applyMatrix4(matrix);
    n.set(src.nor[i * 3], src.nor[i * 3 + 1], src.nor[i * 3 + 2]).applyMatrix3(nm).normalize();
    dst.pos.push(v.x - TOWN_ORIGIN.x, v.y - TOWN_ORIGIN.y, v.z - TOWN_ORIGIN.z);
    dst.nor.push(n.x, n.y, n.z);
    dst.col.push(src.col[i * 3], src.col[i * 3 + 1], src.col[i * 3 + 2]);
    dst.uv.push(src.uv[i * 2], Math.min(1, Math.max(0, (v.y - heightAt(v.x, v.z) + 4) / 40)));
    dst.labels.push(src.labels[i]);
  }
  // keep the winding the right way if the matrix mirrors (it never does here)
  if (matrix.determinant() < 0) throw new Error('town: a mirrored piece');
}

/** A frame at (x, y, z) turned by yaw and scaled by s. */
const place = (x, y, z, yaw = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));

/** One hut's foundation, steps or flags, and the things by its door. Returns the number of foundation stones laid. */
function hutGround(T, h, idx) {
  const R = rng(9000 + idx * 37);
  const s = h.s, cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
  // hut-local (x, z) at size 1 -> world (x, z)
  const world = (lx, lz) => [h.x + (lx * cy + lz * sy) * s, h.z + (-lx * sy + lz * cy) * s];
  // the ground the hut stands on: the hill, or its terrace's ledge where one is built (mistfold-huts.js builtGround)
  const gLocal = (lx, lz) => { const [wx, wz] = world(lx, lz); return (builtGround(h, wx, wz) - h.floor) / s; };
  // the wall's foundation: the same coursed drystone below the floor, the face leaning out 6 % as it goes down,
  // laid only where a stone stands out of the ground (its top over the lowest ground along its face, less 0.12 m)
  const rAt = (y) => HUT.r + 0.06 * Math.max(0, -y);
  let lo = 0;
  for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; lo = Math.min(lo, gLocal(Math.sin(a) * (HUT.r + 0.3), Math.cos(a) * (HUT.r + 0.3))); }
  const F = new KitBucket('foundation');
  let laid = 0;
  if (lo < -0.05) {
    // on a terrace the footing starts just under its ledge, so its courses fill the 0.25 m over the ledge (started
    // deeper, the lowest whole course fell under the ledge and the dark core showed through over it: fix5 film)
    const y0 = h.terraces.length ? (h.terraces[0].L - h.floor) / s - 0.06 : lo - 0.45;
    const keep = (a, ha, yb, yt, r) => {
      let g = Infinity;
      for (const f of [-1, -0.5, 0, 0.5, 1]) { const aa = a + f * ha; g = Math.min(g, gLocal(Math.sin(aa) * (r + 0.12), Math.cos(aa) * (r + 0.12))); }
      return yt > g - 0.12 / s;
    };
    const n0 = F.pos.length;
    // bigger, rougher stones than the wall over it, and darker (damp and moss), so the low side reads as the hut's
    // footing built up out of the slope, not as one tall drum of the same small stones (Dec 6 film, F72-hutsea)
    drystoneRing(F, R, { y0, y1: 0.02, rAt, depth: 0.46, len: [0.55, 1.05], courseH: [0.28, 0.42], seed: 31 + idx * 13, tone: 0.92, keep });
    laid = Math.round((F.pos.length - n0) / 180);   // about: a stone is 20 triangles, 60 corners
    // the dark core behind the foundation stones
    band(F, KIND.dark, { r0: rAt(y0) - 0.17, y0, r1: HUT.r - 0.15, y1: 0, seg: 40, tone: PAL.core, surf: 'rubber' });
  }
  const v0 = T.pos.length / 3;
  if (F.pos.length) mergeInto(T, F, place(h.x, h.floor, h.z, h.yaw, s));
  T.foundations = T.foundations || {};
  T.foundations[h.id] = [v0, T.pos.length / 3];
  // the terraces under its low side (./works.mjs terrace), in world coordinates
  const Tr = new KitBucket('terrace');
  const tr = terrace(Tr, h);
  const t0 = T.pos.length / 3;
  if (Tr.pos.length) mergeInto(T, Tr, new THREE.Matrix4());
  T.terraces = T.terraces || {};
  T.terraces[h.id] = { range: [t0, T.pos.length / 3], ...tr };
  // the door: steps from the ground up to the threshold, or flags on the ground in front of it
  const D = new KitBucket('door');
  const rise = h.floor - builtGround(h, h.x + Math.sin(h.yaw) * (HUT.r * s + 0.55), h.z + Math.cos(h.yaw) * (HUT.r * s + 0.55));
  const z0 = (HUT.r + 0.25) * s;       // the threshold's outer edge, from the hut's middle (metres, not scaled)
  const gDoor = (lz, lx = 0) => { const wx = h.x + lx * cy + lz * sy, wz = h.z - lx * sy + lz * cy; return builtGround(h, wx, wz) - h.floor; };
  if (rise > 0.12) {
    const n = Math.max(1, Math.ceil(rise / 0.22)), step = rise / n;
    for (let k = 1; k <= n; k++) {
      const top = -k * step, zc = z0 + 0.19 + (k - 1) * 0.38;
      let g = Infinity;
      for (const [dx, dz] of [[-0.6, -0.19], [0.6, -0.19], [-0.6, 0.19], [0.6, 0.19], [0, 0]]) g = Math.min(g, gDoor(zc + dz, dx));
      const bot = Math.min(g - 0.15, top - 0.18);
      const sg = stoneGeo(1.15 + 0.1 * R(), top - bot, 0.42, idx * 11 + k * 3.3, { pillow: 0.012, chamfer: 0.02, jag: 0.012 });
      D.put(KIND.stone, sg, { matrix: M((R() - 0.5) * 0.06, (top + bot) / 2, zc, (R() - 0.5) * 0.05), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.35, colorFn: stoneShade(idx * 7 + k, 1.05) });
      sg.dispose();
      if (top <= g + 0.05) break;     // this step already sits on the ground
    }
  } else if (!SUNK.some((k) => k.id === h.id)) {   // (a sunk hut's steps go up to the street: ./works.mjs cutSteps)
    for (let k = 0; k < 2; k++) {
      const zc = z0 + 0.3 + k * 0.62, x = (R() - 0.5) * 0.25;
      // (rounded flags, dusty, set nearly flush: the cut slabs read as pale concrete octagons, wave 6 F72-hutbrea)
      // (eye round, Dec 6: "a clean grey hexagon", "flat sharp-cornered plates") rounder, sunk to 1 cm proud of the mud,
      // and close to the ground's colour (dusty brown-grey, the shader's flag dust over it)
      // (fix round, Dec 6 check: "flat floating plates") seated on the ground under it, following the slope
      // (M4 w8: where the street's strip lies over the door's ground, the flag sits on the strip, not under it: a flag
      // under the strip showed only its corners, as dark chips, F77)
      // (M4 w8 eye round: "pale paper cut-outs") set IN the ground: its top 3.5 cm proud, a rim of packed dark soil
      // round it going 3 cm under (kit.mjs seatedFlag), and darker
      const onPath = (lx, lz) => { const g = gDoor(lz, lx), y = pathSurfaceAt(h.x + lx * cy + lz * sy, h.z - lx * sy + lz * cy) - h.floor; return Math.max(g, y); };
      const sf = seatedFlag(0.75 + 0.15 * R(), 0.55 + 0.1 * R(), idx * 5 + k * 2.7 + 300, x, zc, (R() - 0.5) * 0.4, (lx, lz) => onPath(lx, lz), { sides: 8, proud: 0.025, sink: 0.03 });
      // (M4 w8 fix round: the door flags' near-black rims read as dark slabs in F77) the rim a little darker than the mud
      D.put(KIND.flag, sf, { surf: 'bisque', tone: FLAG_TONE[(idx + k) % FLAG_TONE.length], wear: 0.3, colorFn: flagRim(idx + k + 700, 0.9, 0.7) });
      sf.dispose();
    }
  }
  // the things by the door, each on the ground under it (a bench is left out where its ends' ground differs by > 0.3 m)
  const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  if (h.bench) {
    const a = 0.62, [lx, lz] = at(a, (HUT.r + 0.45) * s);
    const tx = Math.cos(a) * 0.5, tz = -Math.sin(a) * 0.5;
    const g1 = gDoor(lz + tz, lx + tx), g2 = gDoor(lz - tz, lx - tx), g0 = gDoor(lz, lx);
    if (Math.abs(g1 - g2) <= 0.3) { const Bn = new KitBucket('bench'); bench(Bn, idx); mergeLocal(D, Bn, M(lx, Math.min(g0, g1, g2) - 0.04, lz, a)); }
  }
  if (h.jar) { const [lx, lz] = at(-0.5, (HUT.r + 0.35) * s); jar(D, lx, gDoor(lz, lx) - 0.03, lz, 0.85 + 0.15 * R()); }
  if (h.billets) {
    const a = -1.55, [lx, lz] = at(a, (HUT.r + 0.3) * s);
    const Bl = new KitBucket('billets'); billets(Bl, R);
    mergeLocal(D, Bl, M(lx, gDoor(lz, lx) - 0.02, lz, a));
  }
  // (eye round, Dec 6: "nothing shows people live there") the mud trodden bare in front of the door, and the things
  // people leave by a door: baskets, a chopping block with its axe and chips, a spade against the wall, cut turves
  // stacked for the roof. Each hut its own few, never in the door's way
  doorApron(D, (x, z) => gDoor(z, x), { r0: (HUT.r + 0.05) * s, r1: (HUT.r + 1.45) * s, seed: idx * 3.7 });
  const foot = (a, r) => { const [lx, lz] = at(a, r); return { lx, lz, y: gDoor(lz, lx) }; };
  const rw = (HUT.r + 0.38) * s;
  { const f = foot(-0.95 - 0.15 * R(), rw); basket(D, R, M(f.lx, f.y - 0.01, f.lz, R() * 3), 0.9 + 0.25 * R()); }
  if (idx % 2 === 0) { const f = foot(-1.05 + 0.1 * R(), rw + 0.45); basket(D, R, M(f.lx, f.y - 0.01, f.lz, R() * 3), 0.75 + 0.2 * R()); }
  if (idx % 3 === 0) { const f = foot(1.3 + 0.2 * R(), rw + 0.35); chopBlock(D, R, M(f.lx, f.y - 0.04, f.lz, R() * 3)); }
  if (idx % 2 === 1) {
    const a = -2.1 + 0.3 * R(), [tx, tz] = at(a, (rWallAt(1.1)) * s), [bx, bz] = at(a + 0.05, (HUT.r + 0.5) * s);
    spade(D, new THREE.Vector3(bx, gDoor(bz, bx) + 0.02, bz), new THREE.Vector3(tx, 1.12 + Math.min(0, gDoor(tz, tx)), tz));
  }
  if (idx % 4 === 2) { const a = 2.2 + 0.2 * R(), f = foot(a, rw + 0.2); turfStack(D, R, M(f.lx, f.y - 0.03, f.lz, a + Math.PI / 2)); }
  mergeInto(T, D, place(h.x, h.floor, h.z, h.yaw, 1));
  return laid;
}

/** The hut wall's outer radius at height y over the floor (size 1). */
const rWallAt = (y) => HUT.r - (HUT.r - HUT.rTop) * Math.min(1, Math.max(0, y / HUT.wall));

/** The door and path flags' tones: the Cloudline basalt dusted brown, close to the trodden ground's colour. */
const FLAG_TONE = Object.freeze([0x5d5447, 0x585043, 0x63594b, 0x554d41]);

/**
 * The Brazier's place on the street: a ring of fire-stones and an ash bed round its feet, and beside it the cistern
 * (the Brazier's own lathe cistern is not built here: src/world/settlements/mistfold-look.js builds the Brazier with
 * cistern off) as a round drystone cistern of field stones with a coping of worn flags, dark water and a bucket.
 */
function brazierPlace(T) {
  const R = rng(6060);
  const H = new KitBucket('hearth');
  const gb = heightAt(BRAZIER.x, BRAZIER.z);
  hearth(H, R, (x, z) => heightAt(BRAZIER.x + x, BRAZIER.z + z) - gb);
  mergeInto(T, H, place(BRAZIER.x, gb, BRAZIER.z, 0));
  const co = offsetOn(CISTERN_SPOT.bearing, CISTERN_SPOT.dist);
  const cx = BRAZIER.x + co.x, cz = BRAZIER.z + co.z, gc = heightAt(cx, cz);
  const Cb = new KitBucket('cistern');
  const res = cisternPiece(Cb, R, (x, z) => heightAt(cx + x, cz + z) - gc, drystoneRing, { r: CISTERN_SPOT.r });
  mergeInto(T, Cb, place(cx, gc, cz, 0));
  return { x: cx, z: cz, top: gc + res.top, stones: res.laid };
}

/** Copy a bucket into another through a matrix (same frame family; heights recomputed later by mergeInto). */
function mergeLocal(dst, src, matrix) {
  const nm = new THREE.Matrix3().getNormalMatrix(matrix);
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < src.pos.length / 3; i++) {
    v.set(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]).applyMatrix4(matrix);
    n.set(src.nor[i * 3], src.nor[i * 3 + 1], src.nor[i * 3 + 2]).applyMatrix3(nm).normalize();
    dst.pos.push(v.x, v.y, v.z); dst.nor.push(n.x, n.y, n.z);
    dst.col.push(src.col[i * 3], src.col[i * 3 + 1], src.col[i * 3 + 2]);
    dst.uv.push(src.uv[i * 2], src.uv[i * 2 + 1]);
    dst.labels.push(src.labels[i]);
  }
}

/** One fog-net frame at its place, its poles and pegs on the slope. */
function net(T, n) {
  const R = rng(5100 + n.seed * 17);
  const gc = heightAt(n.x, n.z);
  const B = new KitBucket('net');
  // two of the four have a cloth thrown over the bar to dry: an undyed felt, and a cloth with the islanders' ochre ticks
  const drying = n.seed === 2 ? { x: -0.55, tone: PAL.feltLt } : n.seed === 3 ? { x: 0.4, tone: PAL.ochre } : null;
  netFrame(B, R, { w: 3.6, h: 2.1, y0: 0.8, ground: (x, z) => heightAt(n.x + x, n.z + z) - gc, drying });
  mergeInto(T, B, place(n.x, gc, n.z, n.yaw));
}

/**
 * The goat fold: a ring of drystone about 1.1 m over the ground all round (its courses level, so on the slope its top
 * steps down with the ground), open at the gate, a wattle hurdle leaning in the gap, and a stone trough inside.
 */
function fold(T) {
  const R = rng(7331);
  const { x, z, r, gate } = FOLD_LOOK;
  const gc = heightAt(x, z);
  const cg = Math.cos(gate), sg = Math.sin(gate);
  // local (gate at +z) -> world; the local ground's height over gc
  const g = (lx, lz) => heightAt(x + lx * cg + lz * sg, z - lx * sg + lz * cg) - gc;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; const h = g(Math.sin(a) * r, Math.cos(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const H = 1.1;
  const half = 0.55 / r;   // the gate: 1.1 m wide
  const B = new KitBucket('fold');
  const keep = (a, ha, yb, yt, rr) => {
    let gmin = Infinity, gmax = -Infinity;
    for (const f of [-1, 0, 1]) { const aa = a + f * ha; const h = g(Math.sin(aa) * (rr + 0.1), Math.cos(aa) * (rr + 0.1)); const h2 = g(Math.sin(aa) * (rr - 0.5), Math.cos(aa) * (rr - 0.5)); gmin = Math.min(gmin, h, h2); gmax = Math.max(gmax, h, h2); }
    return yt > gmin - 0.12 && yb < gmax + H - 0.12;
  };
  // (eye round, Dec 6: "clean boxes") field stones, rough: leaning, tipped, standing in and out
  drystoneRing(B, R, { y0: lo - 0.4, y1: hi + H + 0.1, rAt: () => r, depth: 0.42, len: [0.34, 0.72], courseH: [0.18, 0.28], seed: 77, tone: 1.05, keep,
    open: () => [-half, half], rough: 1.9 });
  // the gate posts and a wattle hurdle leaning half open in the gap
  for (const sx of [-1, 1]) {
    const px = sx * (0.55 + 0.08), pz = r;
    rod(B, KIND.timber, new THREE.Vector3(px, g(px, pz) - 0.4, pz), new THREE.Vector3(px, g(px, pz) + H + 0.25, pz), 0.07, 0.06, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.6, sides: 6 });
  }
  {
    const hx0 = -0.55, hz0 = r + 0.05, ang = 0.5;            // hinged on the left post, swung 0.5 rad out
    const dx = Math.cos(ang), dz = Math.sin(ang), Lh = 1.05;
    const base = Math.min(g(hx0, hz0), g(hx0 + dx * Lh, hz0 + dz * Lh)) + 0.08;
    for (let k = 0; k <= 5; k++) {          // the stakes, each its own length and a little crooked
      const u = (k / 5) * Lh, px = hx0 + dx * u, pz = hz0 + dz * u;
      const top = base + 0.88 + 0.14 * R(), lean = (R() - 0.5) * 0.06;
      rod(B, KIND.timber, new THREE.Vector3(px, base - 0.04, pz), new THREE.Vector3(px + lean, top, pz + lean * 0.5), 0.027, 0.02, { surf: 'bisque', tone: k % 2 ? PAL.laurelDk : PAL.laurel, wear: 0.5, sides: 5 });
    }
    // lashed to the left post at its foot and head (rope turns), and a loop of rope over the right post to shut it
    lashing(B, -0.63, g(-0.63, r) + 0.25, r, 0.085);
    lashing(B, -0.63, g(-0.63, r) + 0.85, r, 0.085);
    lashing(B, 0.63, g(0.63, r) + 0.7, r, 0.09);
    for (let k = 0; k < 6; k++) {           // the woven withies, each bowed a little in and out between the stakes
      const y = base + 0.15 + k * 0.14;
      const pts = [];
      for (let m = 0; m <= 10; m++) { const u = (m / 10) * Lh, off = 0.03 * ((m + k) % 2 ? 1 : -1); pts.push(new THREE.Vector3(hx0 + dx * u - dz * off, y, hz0 + dz * u + dx * off)); }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.018, 3, false);   // (fix round: 8 x 3, was 14 x 4)
      B.put(KIND.timber, tg, { surf: 'bisque', tone: k % 2 ? PAL.laurel : PAL.laurelSilver, wear: 0.4 });
      tg.dispose();
    }
  }
  // a stone trough inside, by the wall opposite the gate
  {
    const tx = 0.6, tz = -r + 1.1, ty = g(tx, tz);
    const tb = stoneGeo(1.1, 0.4, 0.5, 451, { pillow: 0.01, chamfer: 0.03, jag: 0.02 });
    B.put(KIND.stone, tb, { matrix: M(tx, ty + 0.12, tz, 0.2), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.4, colorFn: stoneShade(451, 1.0) });
    tb.dispose();
    const w = new THREE.BoxGeometry(0.85, 0.02, 0.28);
    B.put(KIND.water, w, { matrix: M(tx, ty + 0.3, tz, 0.2), surf: 'rubber', tone: PAL.water, wear: 0 });
    w.dispose();
  }
  // the floor the goats keep: trampled mud, droppings, a heap of hay against the wall by the trough
  foldFloor(B, g, r, R, (lx, lz) => drawnHeightAt(x + lx * cg + lz * sg, z - lx * sg + lz * cg) - gc);
  dung(B, R, g, [[0.8, 0.4], [-1.2, -0.6], [0.2, -1.6], [-0.4, 1.3], [1.6, -0.9], [-1.9, 0.6], [1.1, 1.5], [-0.9, -1.9], [2.1, 0.3]]);
  hayPile(B, R, g, -1.3, -r + 1.0, 1.0);
  mergeInto(T, B, place(x, gc, z, gate));
}

/**
 * The street's counter (R-M4-18: it was a grey stand-in block): a drystone counter 2.4 m long, two courses of field
 * stones on the ground with a long dressed slab on top at 1.0 m, where the grey block stood.
 */
function counter(T) {
  const R = rng(4242);
  const x = COUNTER.x, z = COUNTER.z + 1.6;
  const gy = heightAt(x, z);
  const B = new KitBucket('counter');
  const g = (lx) => heightAt(x + lx, z) - gy;
  for (let c = 0; c < 2; c++) {
    const y0 = -0.12 + c * 0.42, h = 0.4;
    for (let lx = -1.05 + (c ? 0.2 : 0); lx < 1.1; lx += 0.5 + 0.12 * R()) {
      const L = 0.42 + 0.12 * R();
      // (eye round, Dec 6: "clean grey boxes") rough field stones: broken faces, each tipped and set in or out
      // (first film at 407e0280: tipped this much the counter read as a heap of tumbled boxes) a little tipped
      const sg = stoneGeo(L, h * (0.94 + 0.08 * R()), 0.62, 4242 + c * 13 + lx * 7, { pillow: 0.05, chamfer: 0.06, jag: 0.04 });
      B.put(KIND.stone, sg, { matrix: M(lx + L / 2 - 0.25, Math.min(g(lx), g(lx + L)) + y0 + h / 2, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06, (R() - 0.5) * 0.03, (R() - 0.5) * 0.04), surf: 'bisque', tone: PAL.basalt[(c * 3 + Math.round(lx * 10)) & 3], wear: 0.4, colorFn: stoneShade(4242 + c * 5 + Math.round(lx * 10), 0.95) });
      sg.dispose();
    }
  }
  // the top: two worn slabs of different thickness, butted end to end, their edges broken and their tops polished by use
  const yTop = Math.max(g(-1.1), g(1.1), 0) + 0.79;
  for (const [cx, L, t, seed] of [[-0.62, 1.3, 0.15, 4300], [0.66, 1.18, 0.12, 4301]]) {
    const slab = stoneGeo(L, t, 0.74 + 0.08 * R(), seed, { pillow: 0.012, chamfer: 0.045, jag: 0.04 });
    B.put(KIND.flag, slab, { matrix: M(cx, yTop + (t - 0.14) / 2, (R() - 0.5) * 0.05, (R() - 0.5) * 0.06, (R() - 0.5) * 0.03, (R() - 0.5) * 0.03), surf: 'bisque', tone: FLAG_TONE[seed & 3], wear: 0.5, colorFn: stoneShade(seed, 1.0) });
    slab.dispose();
  }
  // the work on it: a basket of wool, a jar, and a bundle of withies for weaving
  basket(B, R, M(-0.85, yTop + 0.07, 0.05, 0.4), 0.85);
  jar(B, 0.95, yTop + 0.06, -0.12, 0.5);
  for (let k = 0; k < 7; k++) rod(B, KIND.timber, new THREE.Vector3(-0.1 + k * 0.012, yTop + 0.08 + (k % 2) * 0.02, -0.25 + k * 0.01), new THREE.Vector3(0.6 + k * 0.01, yTop + 0.08 + (k % 3) * 0.015, 0.15 - k * 0.008), 0.009, 0.006, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.3, sides: 4 });
  mergeInto(T, B, place(x, gy, z, 0));
}

export function buildTown() {
  const T = new KitBucket('town');
  const found = {};
  // the triangles each part of the town costs (R-M4-15: the town's 60,000 are shared out here)
  const parts = {};
  let mark = 0;
  const ranges = [];
  const tally = (name) => { const n = T.pos.length / 9; parts[name] = (parts[name] || 0) + n - mark; ranges.push({ name, tri0: mark, tri1: n }); mark = n; };
  HUT_LOOKS.forEach((h, i) => { found[h.id] = hutGround(T, h, i); });
  tally('huts-ground');
  // the ground works (./works.mjs), built in world coordinates
  const W = new KitBucket('works');
  const banks = {};   // the cut terraces of the sunk huts: their retaining walls and steps
  for (const k of SUNK) { const w = cutWall(W, k); banks[k.id] = { wall: Math.round(w.wall * 100) / 100, stones: w.stones, steps: cutSteps(W, k) }; }
  const pathStones = paths(W);
  const landings = baskets(W);
  mergeInto(T, W, new THREE.Matrix4());
  tally('works');
  // the field above the town: lazy beds and their dyke (./works.mjs fields; fix round, Dec 6: "a bare smooth hill")
  const Fb = new KitBucket('field');
  fields(Fb);
  mergeInto(T, Fb, new THREE.Matrix4());
  tally('field');
  for (const n of NET_LOOKS) net(T, n);
  tally('nets');
  fold(T);
  tally('fold');
  counter(T);
  tally('counter');
  const brazier = brazierPlace(T);
  tally('brazier-cistern');
  T.works = { banks, pathStones, landings, brazier };
  T.parts = parts;
  T.partRanges = ranges;
  if (T.labels.length !== T.pos.length / 3) throw new Error(`town: ${T.labels.length} kind bytes for ${T.pos.length / 3} vertices`);
  for (let i = 0; i < T.pos.length; i++) if (!Number.isFinite(T.pos[i])) throw new Error(`town: position ${i} is not a number`);
  return { bucket: T, found, foundations: T.foundations, terraces: T.terraces, works: T.works, parts };
}

export async function build({ out = ROOT } = {}) {
  const { bucket, found } = buildTown();
  const car = basketCar();
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([{ bucket, material: { name: 'CAL.mistfold-kit' } }, { bucket: car, material: { name: 'CAL.mistfold-kit' } }], {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'town', origin: TOWN_ORIGIN, kinds: KIND, hOffset: 4, hRange: 40, budget: TOWN_BUDGET } },
  });
  return { file, found, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`town: ${r.tris} triangles, ${r.verts} vertices, ${r.meshes} mesh, ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
  console.log('foundation stones per hut:', Object.entries(r.found).map(([k, v]) => `${k} ${v}`).join(', '));
}
