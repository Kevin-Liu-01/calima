/**
 * THE M4 GREY BLOCKOUT (Milestone 4 wave 1; M4-BRIEFS §3.4). Grey shapes only: flat, untextured, one shade per kind of
 * thing. Not part of the game for players: the Cloudline and the Flank stay `built: false` in src/core/regions.js. It is
 * built only by the dev flag `?blockout=1` (src/main.js loads this file late, so none of it is in the first load; the built set is `ctx.blockout`) and by
 * the m4-blockout frame stagings (tools/frames/stagings/m4-blockout.mjs).
 *
 *   const B = await buildBlockout(ctx, { areas: ['A', 'B', 'D'] })   ->  { group, forest, stats, dispose() }
 *
 *   area A  the Cloudline: the seeded forest (src/world/cloudline/forest.js) as grey impostors through the engine's
 *           ImpostorForest (near trees as the grey mesh, far ones as cards baked from it at load), the two falls, the
 *           two landing fields
 *   area B  the Fog Harp (two masts, the beam, five cables, five winches on their pads) and Mistfold (12 round huts with
 *           cone roofs on their platforms, 4 net frames, the goat fold, the cistern, the Brazier's stand, the counter,
 *           the two baskets on their cables)
 *   area D  the Flank: the west wall as one cliff face of six rock bands, drawn as rock (./wall-rock.js: columns, joints,
 *           gullies, colour inside each band, talus at its foot and ends),
 *           the Pinned Cliff's 12 anchor discs on its fourth band and their cables to the sea, the Boilers' cave mouths (each between rounded rocks), B10's
 *           cairn, the Muster's 5 tripods and 3 pegged lines (63 pegs, 60 cords)
 *   trails  the decks of the ways up (trails.js), with the area they climb in
 *
 * Every solid kind is one merged mesh (one draw); the cables are thin rods in the 'cable' mesh; the Muster's cords are
 * one line draw.
 */
import * as THREE from 'three';
import { FOREST } from '../cloudline/forest.js';
import { WINCHES, HARP_FRAME, HARP_CABLES } from '../sites/fogharp-layout.js';
import { BASKETS, cableAt, CAR_DROP_M, CAR, TROLLEY, hangerOf } from '../settlements/mistfold-baskets.js';
import { ANCHORS, RELIEF, BATTER, FOOT_Y, wallColumnAt } from '../sites/pinned-layout.js';
import { buildWallRock } from './wall-rock.js';
import { LINES, TRIPODS } from '../sites/muster-layout.js';
import { HUTS, HUT_WALL_M, HUT_ROOF_M, NETS, GOAT_FOLD, CISTERN, BRAZIER, COUNTER, LANDING_FIELDS, FALLS, BOILERS, B10 } from './places.js';
import { TRAILS, TRAIL_HALF_M, PAD_R } from './trails.js';
import { greyTreeGeometry } from './greyTree.js';
import { bakeImpostor, toRGBA8 } from '../impostors/bake.js';
import { makeAtlasTextures, ImpostorForest } from '../impostors/forest.js';

/** One shade per kind of thing (linear-ish greys; nothing emissive). */
export const SHADES = Object.freeze({
  stone: 0x8a8a8a, hut: 0xa3a3a3, roof: 0x6b6b6b, harp: 0xb8b8b8, winch: 0x767676, net: 0xc8c8c8, fold: 0x7f7f7f,
  basket: 0x9c9c9c, field: 0xbdbdbd, fall: 0xe6e6e6, anchor: 0x5e5e5e, cave: 0x1c1c1c, tripod: 0xa8a8a8, peg: 0x707070,
  cable: 0x3a3a3a, cord: 0x8c8c8c, cliff: 0x7c7c7c, trail: 0xd2d2d2,
  // the west wall's six rock bands, bottom to top (M4 wave 2 look, a first pass in the strata's colours, BIBLE: the Flank's
  // basalt, tuff, scoria and ash): basalt, ash, scoria, tuff, basalt, ash, muted (the low sun warms them a lot: the first
  // try at full colour read as painted stripes). Neighbours differ by 19 or more in lightness (CIE L*), so each band reads
  // apart in any light; the grey wave 1 shades were 0x7a, 0x9b, 0x6a, 0x8e, 0x5f, 0xa4
  // fix round (4f43c9b1 check: "mute the orange and red"): scoria 0x5e4842 and tuff 0x8a7a5f lost most of their colour (the low sun warms them again)
  strata1: 0x3d3f42, strata2: 0x9e988a, strata3: 0x544a48, strata4: 0x7f7a70, strata5: 0x48494c, strata6: 0xaca595,
  // fallen rock at the wall's foot and ends (each rock carries its own band's colour; this is only the fallback)
  talus: 0x5a5753,
});

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** Collects shapes per kind, then merges each kind into one non-indexed mesh. */
class Kit {
  constructor() { this.parts = new Map(); this.lines = new Map(); }
  add(kind, geo, matrix, rgb = null) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(matrix);
    // rgb ([r, g, b], linear): this shape's own colour, as vertex colours
    if (rgb) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(rgb, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    let a = this.parts.get(kind); if (!a) this.parts.set(kind, (a = [])); a.push(g);
    return this;
  }
  /** a ready geometry (non-indexed, world space; its own vertex colours if it has them) */
  geo(kind, g) {
    let a = this.parts.get(kind); if (!a) this.parts.set(kind, (a = [])); a.push(g);
    return this;
  }
  /** a box w x h x d, its base's centre at (x, y, z), turned by yaw */
  box(kind, x, y, z, w, h, d, yaw = 0) {
    _q.setFromAxisAngle(_up, yaw); _p.set(x, y + h / 2, z); _s.set(w, h, d);
    return this.add(kind, BOX, _m.compose(_p, _q, _s));
  }
  /** an upright cylinder of radius r, height h, its base's centre at (x, y, z) */
  cyl(kind, x, y, z, r, h, seg = 'c16') {
    _q.identity(); _p.set(x, y + h / 2, z); _s.set(r, h, r);
    return this.add(kind, seg === 'c8' ? CYL8 : CYL16, _m.compose(_p, _q, _s));
  }
  cone(kind, x, y, z, r, h) {
    _q.identity(); _p.set(x, y + h / 2, z); _s.set(r, h, r);
    return this.add(kind, CONE, _m.compose(_p, _q, _s));
  }
  /** a thin rod from a to b ({x,y,z}), square section t */
  rod(kind, a, b, t) {
    const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length();
    _q.setFromUnitVectors(_up, d.normalize()); _p.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); _s.set(t, L, t);
    return this.add(kind, ROD, _m.compose(_p, _q, _s));
  }
  /** a deck slab from a to b ({x,y,z}, the top's centre line), w wide and t thick, level from side to side */
  slab(kind, a, b, w, t) {
    const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length();
    if (L < 1e-3) return this;
    d.normalize();
    const side = new THREE.Vector3(d.z, 0, -d.x).normalize(), up = new THREE.Vector3().crossVectors(d, side).normalize();
    if (up.y < 0) { up.negate(); side.negate(); }
    _m.makeBasis(side, up, d);
    _m.scale(_s.set(w, t, L));
    _m.setPosition((a.x + b.x) / 2 - up.x * t / 2, (a.y + b.y) / 2 - up.y * t / 2, (a.z + b.z) / 2 - up.z * t / 2);
    return this.add(kind, BOX, _m);
  }
  /** a disc of radius r and thickness t, centred at c, facing along n */
  disc(kind, c, n, r, t) {
    _q.setFromUnitVectors(_up, new THREE.Vector3(n.x, n.y, n.z).normalize()); _p.set(c.x, c.y, c.z); _s.set(r, t, r);
    return this.add(kind, CYL16, _m.compose(_p, _q, _s));
  }
  /** a rounded rock: a lumpy ball of radii r ({x,y,z}) centred at c, turned by yaw; `seed` picks one of four shapes */
  lump(kind, c, r, seed = 0, yaw = 0, rgb = null) {
    _q.setFromAxisAngle(_up, yaw); _p.set(c.x, c.y, c.z); _s.set(r.x, r.y, r.z);
    return this.add(kind, rockGeometry(seed & 3), _m.compose(_p, _q, _s), rgb);
  }
  /** a flat quad a-b-c-d ([x, y, z] each), turned so its front faces along `want` ([x, y, z]) */
  quad(kind, a, b, c, d, want) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const P = n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flat()), 3));
    g.computeVertexNormals();
    let arr = this.parts.get(kind); if (!arr) this.parts.set(kind, (arr = [])); arr.push(g);
    return this;
  }
  /**
   * A sheet: columns of points ([[x, y, z], ...] each, the same count in every column), joined column to column and row to
   * row as one indexed surface with shared (smooth) normals. Its front is the side the cross product (next column - this)
   * x (next row - this) points to: columns along +z with rows going up face -x (west).
   */
  sheet(kind, cols) {
    const R = cols[0].length, pos = new Float32Array(cols.length * R * 3), idx = [];
    cols.forEach((c, i) => c.forEach((p, j) => pos.set(p, (i * R + j) * 3)));
    for (let i = 0; i + 1 < cols.length; i++) for (let j = 0; j + 1 < R; j++) {
      const a = i * R + j, b = (i + 1) * R + j, c = (i + 1) * R + j + 1, d = i * R + j + 1;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const flat = g.toNonIndexed(); g.dispose();
    let arr = this.parts.get(kind); if (!arr) this.parts.set(kind, (arr = [])); arr.push(flat);
    return this;
  }
  line(kind, a, b) {
    let L = this.lines.get(kind); if (!L) this.lines.set(kind, (L = [])); L.push(a.x, a.y, a.z, b.x, b.y, b.z);
    return this;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL16 = new THREE.CylinderGeometry(1, 1, 1, 16, 1);
const CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
const CONE = new THREE.ConeGeometry(1, 1, 16, 1);
const ROD = new THREE.BoxGeometry(1, 1, 1);
/**
 * A unit rock: an icosphere (320 faces) pushed in and out by a smooth wobble of its direction, so it reads as a rounded
 * boulder, not a box or a ball. The wobble is a function of the direction only, so the faces' shared corners move
 * together and no crack opens. Faceted (flat normals), as grey blockout rock.
 */
const _rocks = [];
function rockGeometry(seed) {
  if (_rocks[seed]) return _rocks[seed];
  const g = new THREE.IcosahedronGeometry(1, 2), pos = g.attributes.position, v = new THREE.Vector3();
  const k = [1.7 + seed * 0.6, 2.3 + seed * 0.4, 3.1 - seed * 0.3], ph = [seed * 1.3, seed * 2.1 + 0.5, seed * 0.7 + 1.1];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const w = 1 + 0.14 * Math.sin(k[0] * v.x + ph[0]) * Math.cos(k[1] * v.z + ph[1]) + 0.08 * Math.sin(k[2] * v.y + ph[2]) - 0.1 * Math.max(0, -v.y);
    pos.setXYZ(i, v.x * w, v.y * w, v.z * w);
  }
  g.computeVertexNormals();
  return (_rocks[seed] = g);
}
/** A cable's thickness in the grey (m): thick enough to count from 60 m (about 3.7 px in F73), thin beside a mast. */
const CABLE_T = 0.25;

/**
 * Merge one kind's shapes into one geometry. If any shape has vertex colours, the merged one has them for all: a shape
 * without its own gets `fallback` (the kind's shade, linear), and the material then draws in white x the vertex colour.
 */
function merge(geos, fallback = null) {
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const coloured = geos.some((g) => g.attributes.color);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = coloured ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of geos) {
    const m = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (col) {
      if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
      else for (let i = 0; i < m; i++) col.set(fallback ?? [1, 1, 1], (o + i) * 3);
    }
    o += m; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/* ------------------------------------------------------------ area A ---- */
/** The grey forest: the impostor bake of the grey tree (on this thread, about 50 ms), then the engine's ImpostorForest. */
function greyForest(ground) {
  const geo = greyTreeGeometry();
  const b = bakeImpostor(geo, { n: 8, frame: 64, ss: 2 });
  const textures = makeAtlasTextures({ albedo: toRGBA8(b.albedo, 'albedo'), normal: toRGBA8(b.normal, 'normal'), format: 'rgba8', srgb: true });
  const scale = (t) => t.height / geo.height;
  const trees = FOREST.trees.map((t) => ({ x: t.x, y: ground(t.x, t.z) - 0.2, z: t.z, yaw: t.yaw ?? 0, scale: scale(t) }));
  const forest = new ImpostorForest({ geo, bake: { n: b.n, centre: b.centre, radius: b.radius, pad: b.pad }, textures, trees, near: 120, far: 130 });
  forest.bakeMs = b.ms;
  return { forest, textures };
}

function areaA(kit, ground) {
  for (const f of LANDING_FIELDS) kit.cyl('field', f.x, ground(f.x, f.z) - 0.6, f.z, f.r, 0.75);
  for (const f of FALLS) {
    const y0 = f.top - f.h;
    kit.box('fall', f.x, y0, f.z, f.w, f.h, 0.6);
  }
}

/* ------------------------------------------------------------ area B ---- */
function areaB(kit, ground) {
  const H = HARP_FRAME;
  // the two masts (lattice towers as square posts 1.2 m) from each footing to the beam, and the beam itself
  for (const f of [H.west, H.east]) {
    const y = ground(f.x, f.z);
    kit.box('stone', f.x, y - 2, f.z, 3, 2.4, 3);
    kit.box('harp', f.x, y, f.z, 1.2, H.beamY - y + 0.8, 1.2);
  }
  kit.rod('harp', { x: H.west.x, y: H.beamY + 0.4, z: H.west.z }, { x: H.east.x, y: H.beamY + 0.4, z: H.east.z }, 0.9);
  // five winches on their pads (a pad is a block cut flat into the slope at the bar's ground)
  for (const w of WINCHES) {
    const y = w.y;
    let lo = y;
    for (let a = 0; a < 8; a++) lo = Math.min(lo, ground(w.x + 1.8 * Math.cos(a * Math.PI / 4), w.z + 1.8 * Math.sin(a * Math.PI / 4)));
    kit.box('stone', w.x, lo - 0.5, w.z, 3.4, y - lo + 0.5, 3.4, w.heading);
    kit.box('winch', w.x, y, w.z, 1.0, 1.0, 1.0, w.heading);
    // the bar: 1.6 m across her, at 1.0 m (MF3: between hip and chest)
    const s = Math.cos(w.heading), c = Math.sin(w.heading);
    kit.rod('winch', { x: w.x - s * 0.8 - c * 0.7, y: y + 1.0, z: w.z + c * 0.8 - s * 0.7 }, { x: w.x + s * 0.8 - c * 0.7, y: y + 1.0, z: w.z - c * 0.8 - s * 0.7 }, 0.06);
  }
  // the five cables as 0.25 m rods, dark against the pale crowns (round 1's 1 px lines showed 3 of 5 in F73)
  for (const cb of HARP_CABLES) kit.rod('cable', { x: cb.x, y: cb.y0, z: cb.z }, { x: cb.x, y: cb.y1, z: cb.z }, CABLE_T);

  // Mistfold: 12 round huts on platforms (a platform reaches from the floor down to the lowest ground under the ring)
  for (const h of HUTS) {
    let lo = h.floor;
    for (let a = 0; a < 12; a++) lo = Math.min(lo, ground(h.x + h.r * Math.cos(a * Math.PI / 6), h.z + h.r * Math.sin(a * Math.PI / 6)));
    // the low half stands on a stone terrace 0.8 m wider than the hut; the high half is cut into the slope
    if (lo < h.floor - 0.1) kit.cyl('stone', h.x, lo - 0.3, h.z, h.r + 0.8, h.floor - lo + 0.3);
    kit.cyl('hut', h.x, h.floor, h.z, h.r, HUT_WALL_M);
    kit.cone('roof', h.x, h.floor + HUT_WALL_M - 0.05, h.z, h.r + 0.35, HUT_ROOF_M);
  }
  for (const n of NETS) {
    const y = ground(n.x, n.z);
    kit.box('net', n.x - n.w / 2, y - 0.5, n.z, 0.15, n.h + 0.5, 0.15).box('net', n.x + n.w / 2, y - 0.5, n.z, 0.15, n.h + 0.5, 0.15);
    kit.box('net', n.x, y + 0.6, n.z, n.w, n.h - 0.6, 0.04);
  }
  // the goat fold: a low ring wall of 10 blocks with a gap
  for (let i = 0; i < 10; i++) {
    if (i === 0) continue;
    const a = (i / 10) * Math.PI * 2, x = GOAT_FOLD.x + GOAT_FOLD.r * Math.cos(a), z = GOAT_FOLD.z + GOAT_FOLD.r * Math.sin(a);
    kit.box('fold', x, ground(x, z) - 0.3, z, 2.1, 1.3, 0.5, -a + Math.PI / 2);
  }
  kit.cyl('stone', CISTERN.x, ground(CISTERN.x, CISTERN.z) - 0.2, CISTERN.z, CISTERN.r, 1.1);
  kit.cyl('stone', BRAZIER.x, ground(BRAZIER.x, BRAZIER.z) - 0.1, BRAZIER.z, 0.45, 1.0, 'c8');
  kit.box('stone', COUNTER.x, ground(COUNTER.x, COUNTER.z) - 0.1, COUNTER.z + 1.6, 2.4, 1.1, 0.7);
  // the baskets: each cable, a landing block at each end, the car
  for (const b of BASKETS) {
    for (const e of [b.a, b.b]) {
      kit.box('stone', e.x, ground(e.x, e.z) - 1, e.z, 2.6, 1, 2.6);
      kit.box('basket', e.x, e.y, e.z, 0.4, 2.6 + 0.6, 0.4);
    }
    kit.rod('cable', cableAt(b, 0), cableAt(b, 1), 0.15);
    const p = cableAt(b, b.along), yaw = Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z), hg = hangerOf(b);
    kit.box('basket', p.x, p.y - CAR_DROP_M, p.z, CAR.w, CAR.h, CAR.d, yaw + Math.PI / 2);
    // the trolley rides on the cable (its middle on the cable's line), and the hanger runs from the trolley's top down to
    // the car's roof, so it plainly reaches the cable (round 1's hanger stopped at the cable's centre line)
    kit.box('basket', p.x, p.y - TROLLEY.h / 2, p.z, TROLLEY.w, TROLLEY.h, TROLLEY.l, yaw);
    kit.rod('basket', hg.top, hg.bottom, 0.12);
  }
}

/* ------------------------------------------------------------ area D ---- */
function areaD(kit, ground, B = {}) {
  // the west wall: ONE continuous cliff face of six rock bands (pinned-layout.js WALL), drawn as rock by ./wall-rock.js
  // (each band's own surface and colour, the lips between bands, the cap, the talus): still six band meshes, one per band
  B.wall = buildWallRock(kit, ground, [1, 2, 3, 4, 5, 6].map((k) => SHADES[`strata${k}`]));
  for (const a of ANCHORS) {
    kit.disc('anchor', a, a.normal, a.r, 0.3);
    // its cable (a rod): straight down the face from under the disc, clear of the band that stands out most, to the
    // foot, then low across the bench to the sea (0.4 m over the ground)
    const col = wallColumnAt(a.z), out = Math.max(...RELIEF) + 0.25;
    const cx = (y) => col.x0 + (y - FOOT_Y) * BATTER - out;
    const yUnder = a.y - a.r - 0.1, yFoot = Math.max(ground(cx(FOOT_Y), a.z), col.yBottom) + 0.12;
    const pts = [{ x: a.x, y: a.y, z: a.z }, { x: cx(yUnder), y: yUnder, z: a.z }, { x: cx(yFoot), y: yFoot, z: a.z }];
    let x0 = cx(yFoot);
    pts.push({ x: x0 - 0.5, y: Math.max(ground(x0 - 0.5, a.z), -0.2) + 0.4, z: a.z });
    x0 -= 0.5;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = x0 + (a.seaEnd.x - x0) * t, z = a.z + (a.seaEnd.z - a.z) * t;
      pts.push({ x, y: Math.max(ground(x, z), -0.2) + 0.4, z });
    }
    // 0.18 m: countable on the wall from F83, not rails across the bench
    for (let i = 1; i < pts.length; i++) kit.rod('cable', pts[i - 1], pts[i], 0.18);
  }
  for (const m of BOILERS.mouths) {
    // a mouth between rounded rocks (the wave 2 check read round 1's boxes as boxes): a big rock either side of the
    // opening, a lintel rock over it, a mass behind, and a foot rock under each side reaching the lowest ground under
    // them (so nothing floats). The dark opening is set 1.2-3.2 m into the rocks, so it reads as a hole, not a panel.
    const y = Math.max(ground(m.x, m.z), 0), front = m.x - 0.3, hw = m.w / 2, H = m.h, sd = m.wet ? 0 : 2;
    let lo = y;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) lo = Math.min(lo, ground(front + (7 * i) / 4, m.z - (m.w + 6) / 2 + ((m.w + 6) * j) / 4));
    for (const side of [-1, 1]) {
      kit.lump('stone', { x: front + 2.6, y: y + H * 0.45, z: m.z + side * (hw + 1.5) }, { x: 3.0, y: H * 0.75 + 0.9, z: 2.1 }, sd + (side > 0 ? 1 : 0), side * 0.3);
      kit.lump('stone', { x: front + 2.2, y: lo + 0.2, z: m.z + side * (hw + 1.0) }, { x: 2.6, y: Math.max(1.2, y - lo + 1.2), z: 2.0 }, sd + (side > 0 ? 0 : 1), side * 0.6);
    }
    kit.lump('stone', { x: front + 3.0, y: y + H + 1.1, z: m.z }, { x: 3.4, y: 1.9, z: hw + 2.9 }, sd + 2, 0.2);
    kit.lump('stone', { x: front + 7.0, y: y + H * 0.7, z: m.z + 0.5 }, { x: 4.6, y: H + 2.4, z: hw + 4.2 }, sd + 3, -0.15);
    kit.box('cave', front + 2.2, y - 0.3, m.z, 2.0, H + 0.3, m.w);
  }
  kit.cyl('stone', B10.x, ground(B10.x, B10.z) - 0.2, B10.z, 0.6, 1.4, 'c8');
  for (const t of TRIPODS) {
    const y = ground(t.x, t.z), top = { x: t.x, y: y + t.h, z: t.z };
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; kit.rod('tripod', { x: t.x + 0.55 * Math.cos(a), y, z: t.z + 0.55 * Math.sin(a) }, top, 0.07); }
    kit.cyl('tripod', t.x, y + t.h - 0.05, t.z, 0.12, 0.35, 'c8');
  }
  for (const L of LINES) {
    const tops = L.pegs.map((p) => ({ x: p.x, y: ground(p.x, p.z) + 0.45, z: p.z }));
    for (const p of L.pegs) kit.box('peg', p.x, ground(p.x, p.z) - 0.1, p.z, 0.06, 0.55, 0.06);
    for (const c of L.cords) kit.line('cord', tops[c.from], tops[c.to]);
  }
}

/* --------------------------------------------------------------- trails ---- */
/** The trails' decks (trails.js): a pale 3 m slab on each leg, 0.08 m over its line, deep enough to reach the ground under it. */
function trails(kit, ground, areas) {
  for (const t of TRAILS) {
    const flank = t.pts[0][0] < 0;
    if (flank ? !areas.includes('D') : !(areas.includes('A') || areas.includes('B'))) continue;
    for (let i = 1; i < t.pts.length; i++) {
      const [ax, ay, az] = t.pts[i - 1], [bx, by, bz] = t.pts[i];
      let lo = Math.min(ay, by);
      for (let k = 0; k <= 4; k++) { const x = ax + ((bx - ax) * k) / 4, z = az + ((bz - az) * k) / 4; lo = Math.min(lo, ground(x, z)); }
      const T = Math.min(4, Math.max(0.5, Math.min(ay, by) - lo + 0.3));
      kit.slab('trail', { x: ax, y: ay + 0.08, z: az }, { x: bx, y: by + 0.08, z: bz }, TRAIL_HALF_M * 2, T);
    }
    for (const p of t.pads) kit.cyl('trail', p.x, p.y - 0.4, p.z, PAD_R, 0.48);
  }
}

/**
 * Build the grey blockout into the scene.
 * @param {object} ctx       the game's context (scene, terrain, environment, game)
 * @param {{ areas?: string[], forest?: boolean }} [opts]
 */
export async function buildBlockout(ctx, { areas = ['A', 'B', 'D'], forest: withForest = true } = {}) {
  const t0 = performance.now();
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const kit = new Kit();
  if (areas.includes('A')) areaA(kit, ground);
  if (areas.includes('B')) areaB(kit, ground);
  const wallInfo = {};
  if (areas.includes('D')) areaD(kit, ground, wallInfo);
  trails(kit, ground, areas);

  const group = new THREE.Group(); group.name = 'm4-blockout';
  const materials = [];
  const stats = { meshes: 0, lines: 0, triangles: 0, segments: 0, trees: 0, bakeMs: 0, buildMs: 0, areas: [...areas], wall: wallInfo.wall ?? null };
  for (const [kind, geos] of kit.parts) {
    const shade = new THREE.Color(SHADES[kind]), geo = merge(geos, [shade.r, shade.g, shade.b]), vc = !!geo.attributes.color;
    const mat = new THREE.MeshStandardMaterial({ color: vc ? 0xffffff : SHADES[kind], vertexColors: vc, roughness: 1, metalness: 0, side: kind === 'net' ? THREE.DoubleSide : THREE.FrontSide });
    mat.name = `blockout-${kind}`;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `blockout-${kind}`; mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); materials.push(mat);
    stats.meshes++; stats.triangles += mesh.geometry.attributes.position.count / 3;
  }
  for (const [kind, arr] of kit.lines) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
    const mat = new THREE.LineBasicMaterial({ color: SHADES[kind] }); mat.name = `blockout-${kind}`;
    const ls = new THREE.LineSegments(g, mat); ls.name = `blockout-${kind}`;
    group.add(ls); materials.push(mat);
    stats.lines++; stats.segments += arr.length / 6;
  }

  let forest = null, textures = null, system = null;
  if (withForest && areas.includes('A')) {
    ({ forest, textures } = greyForest(ground));
    group.add(forest.group);
    for (const m of [forest.solid.material, forest.band.material, forest.impostors.material]) materials.push(m);
    stats.trees = forest.trees.length; stats.bakeMs = forest.bakeMs;
    if (ctx.camera) forest.update(ctx.camera);
    system = { name: 'm4-blockout-forest', update: () => { if (ctx.camera) forest.update(ctx.camera); } };
    ctx.game?.systems?.push(system);
  }
  for (const m of materials) ctx.environment?.registerMaterial?.(m);
  ctx.scene?.add(group);
  stats.buildMs = Math.round(performance.now() - t0);

  const out = {
    group, forest, stats,
    dispose() {
      ctx.scene?.remove(group);
      if (system && ctx.game?.systems) { const i = ctx.game.systems.indexOf(system); if (i >= 0) ctx.game.systems.splice(i, 1); }
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      if (forest) { forest.meshGeometry.dispose(); forest.impostors.customDepthMaterial?.dispose(); }
      for (const m of materials) m.dispose();
      if (textures) { textures.albedo.dispose(); textures.normal.dispose(); }
      if (ctx.blockout === out) ctx.blockout = null;
    },
  };
  ctx.blockout = out;
  return out;
}

/** The dev flag: `?blockout=1` builds every area once the game has booted (src/main.js calls this). */
export async function installBlockout(ctx) {
  if (ctx.params?.get?.('blockout') !== '1') return null;
  const B = await buildBlockout(ctx);
  console.info(`[CAL] blockout: ${B.stats.meshes} grey meshes, ${B.stats.lines} line draws, ${B.stats.trees} trees, ${B.stats.buildMs} ms`);
  return B;
}
