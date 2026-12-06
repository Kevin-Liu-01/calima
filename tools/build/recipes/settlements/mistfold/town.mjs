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
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, flagGeo, stoneShade, rng, rod } from './kit.mjs';
import { HUT, drystoneRing, band, netFrame, jar, bench, billets } from './hut.mjs';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { HUT_LOOKS, NET_LOOKS, FOLD_LOOK, TOWN_ORIGIN, builtGround } from '../../../../../src/world/settlements/mistfold-huts.js';
import { cutWall, cutSteps, paths, baskets, terrace } from './works.mjs';
import { SUNK } from '../../../../../src/world/settlements/mistfold-ground.js';
import { COUNTER } from '../../../../../src/world/blockout/places.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const RECIPE = 'tools/build/recipes/settlements/mistfold/town.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/town.glb'];
// (R-M4-15: a lane may not raise its own budget; the town stays at 60k. The fog nets' cloth is a coarser grid to make
// room for the terraces, Dec 6)
export const TOWN_BUDGET = Object.freeze({ triangles: 60000, draws: 1, shippedBytes: 1500000 });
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
      const fg = flagGeo(0.75 + 0.15 * R(), 0.55 + 0.1 * R(), 0.07, idx * 5 + k * 2.7 + 300);
      D.put(KIND.flag, fg, { matrix: M(x, gDoor(zc, x) - 0.02, zc, (R() - 0.5) * 0.4), surf: 'bisque', tone: PAL.basalt[(idx + k) % PAL.basalt.length], wear: 0.3, colorFn: stoneShade(idx + k + 700, 1.0) });
      fg.dispose();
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
  mergeInto(T, D, place(h.x, h.floor, h.z, h.yaw, 1));
  return laid;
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
  netFrame(B, R, { w: 3.6, h: 2.1, y0: 0.8, ground: (x, z) => heightAt(n.x + x, n.z + z) - gc });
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
  drystoneRing(B, R, { y0: lo - 0.4, y1: hi + H + 0.1, rAt: () => r, depth: 0.42, len: [0.34, 0.72], courseH: [0.18, 0.28], seed: 77, tone: 1.05, keep,
    open: () => [-half, half] });
  // the gate posts and a wattle hurdle leaning half open in the gap
  for (const sx of [-1, 1]) {
    const px = sx * (0.55 + 0.08), pz = r;
    rod(B, KIND.timber, new THREE.Vector3(px, g(px, pz) - 0.4, pz), new THREE.Vector3(px, g(px, pz) + H + 0.25, pz), 0.07, 0.06, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.6, sides: 6 });
  }
  {
    const hx0 = -0.55, hz0 = r + 0.05, ang = 0.5;            // hinged on the left post, swung 0.5 rad out
    const dx = Math.cos(ang), dz = Math.sin(ang), Lh = 1.05;
    const base = Math.min(g(hx0, hz0), g(hx0 + dx * Lh, hz0 + dz * Lh)) + 0.08;
    for (let k = 0; k <= 5; k++) {          // the stakes
      const u = (k / 5) * Lh, px = hx0 + dx * u, pz = hz0 + dz * u;
      rod(B, KIND.timber, new THREE.Vector3(px, base, pz), new THREE.Vector3(px, base + 0.95, pz), 0.025, 0.02, { surf: 'bisque', tone: PAL.laurelDk, wear: 0.5, sides: 5 });
    }
    for (let k = 0; k < 6; k++) {           // the woven withies, each bowed a little in and out between the stakes
      const y = base + 0.15 + k * 0.14;
      const pts = [];
      for (let m = 0; m <= 10; m++) { const u = (m / 10) * Lh, off = 0.03 * ((m + k) % 2 ? 1 : -1); pts.push(new THREE.Vector3(hx0 + dx * u - dz * off, y, hz0 + dz * u + dx * off)); }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.018, 4, false);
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
      const sg = stoneGeo(L, h, 0.62, 4242 + c * 13 + lx * 7, { pillow: 0.02, chamfer: 0.03, jag: 0.02 });
      B.put(KIND.stone, sg, { matrix: M(lx + L / 2 - 0.25, Math.min(g(lx), g(lx + L)) + y0 + h / 2, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06), surf: 'bisque', tone: PAL.basalt[(c * 3 + Math.round(lx * 10)) & 3], wear: 0.4, colorFn: stoneShade(4242 + c * 5 + Math.round(lx * 10), 1.0) });
      sg.dispose();
    }
  }
  const slab = stoneGeo(2.5, 0.14, 0.78, 4300, { pillow: 0.006, chamfer: 0.02, jag: 0.012 });
  B.put(KIND.stone, slab, { matrix: M(0, Math.max(g(-1.1), g(1.1), 0) + 0.79, 0, 0.02), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.5, colorFn: stoneShade(4300, 1.05) });
  slab.dispose();
  mergeInto(T, B, place(x, gy, z, 0));
}

export function buildTown() {
  const T = new KitBucket('town');
  const found = {};
  HUT_LOOKS.forEach((h, i) => { found[h.id] = hutGround(T, h, i); });
  // the ground works (./works.mjs), built in world coordinates
  const W = new KitBucket('works');
  const banks = {};   // the cut terraces of the sunk huts: their retaining walls and steps
  for (const k of SUNK) { const w = cutWall(W, k); banks[k.id] = { wall: Math.round(w.wall * 100) / 100, stones: w.stones, steps: cutSteps(W, k) }; }
  const pathStones = paths(W);
  const landings = baskets(W);
  mergeInto(T, W, new THREE.Matrix4());
  for (const n of NET_LOOKS) net(T, n);
  fold(T);
  counter(T);
  T.works = { banks, pathStones, landings };
  if (T.labels.length !== T.pos.length / 3) throw new Error(`town: ${T.labels.length} kind bytes for ${T.pos.length / 3} vertices`);
  for (let i = 0; i < T.pos.length; i++) if (!Number.isFinite(T.pos[i])) throw new Error(`town: position ${i} is not a number`);
  return { bucket: T, found, foundations: T.foundations, terraces: T.terraces, works: T.works };
}

export async function build({ out = ROOT } = {}) {
  const { bucket, found } = buildTown();
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([{ bucket, material: { name: 'CAL.mistfold-kit' } }], {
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
