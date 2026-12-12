import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patchAerial, patchDeck } from '../island/aerial.js';
import { YARDS, WELLHEADS, rackPosts, wellheadState, onWellheadChange } from './kilnyards-layout.js';
import { rng } from '../island/recipe.js';

/**
 * THE KILN YARDS' NEAR FORM (Milestone 3 wave 2, area A: the Yards' kit; BIBLE §3.3 "ruined geothermal plant: two tiled
 * cooling-tower stubs 22-28 m, 3-5 flue stacks, pipe racks, glowing man-made wellheads"; the BOARD Yards panel for form
 * only). Built on the Malpais' approach (./malpais-region.js), while the far form (src/world/island/kilnyards.js, 2 draws,
 * seen from the Holds and the Malpais edge) is hidden; the far form comes back when the region is departed. Both read
 * one layout (./kilnyards-layout.js): the same towers, stacks, racks and four wellheads in the same places (MP5).
 *
 * The material language is the far form's and the Holds' (weathered tile, rust brick, grey steel, the wellheads' dark
 * bodies; albedo in the island's range, linear 0.02-0.09) with its detail drawn in the shader from each surface's own
 * coordinates in metres (`aKit`: kind, u, v): tile courses on the towers, brick courses on the stacks, rust on the steel,
 * cast concrete on the pads; each pattern fades to its mean where it falls under a pixel, so it never shimmers.
 *   - a tower stub: a double shell (outer tile, inner soot), its rim broken in small teeth with the wall's thickness
 *     showing, standing on a ring beam over an open colonnade of raking legs (the air inlet), fallen tiles at its foot;
 *   - a flue stack: brick on a cast plinth, three steel collar bands, soot at the top;
 *   - a pipe rack: H-section posts with cross-arms and a brace, three pipes with flanges every 6 m;
 *   - a wellhead: a cast pad, the body, a flanged spool and a gate valve with its handwheel, and the cap: the one thing
 *     that glows, bone-gold #F2EAD3 (MP1: only wellheads and Kilns glow).
 *
 * (M4 build-out 2, the creative director's row 24, F57: "the stacks and the ground are the same dark value, so the strong
 * silhouettes lose their base") the yard's ground dressing, draped on the ground in one draw: a pale ash apron round
 * every tower's and stack's foot and round each wellhead's pad, and each hot wellhead's warm light pooled on the ground
 * round it (out when the wellhead is quenched).
 *
 *   const ky = buildKilnYardsNear({ ground })   ky.group (3 draws) · ky.counts · ky.materials · ky.dispose()
 */
const TILE = new THREE.Color(0x55574f), TILE_DARK = new THREE.Color(0x3a3b37), SOOT = new THREE.Color(0x1f1d1b),
  BRICK = new THREE.Color(0x4a3026), BRICK_SOOT = new THREE.Color(0x221d1b), STEEL = new THREE.Color(0x3d3f40),
  RUST = new THREE.Color(0x4a2e22), HEAD = new THREE.Color(0x2f2c2a), CONCRETE = new THREE.Color(0x4b4944);
const GLOW = 0xf2ead3;
/** aKit.x: the surface's pattern */
export const KIT = Object.freeze({ none: 0, tile: 1, brick: 2, steel: 3, soot: 4, concrete: 5 });

/** Paint a geometry: colour and aKit (kind, u, v) per vertex from a function of its position. */
function paint(geo, fn) {
  const p = geo.attributes.position, n = p.count, c = new Float32Array(n * 3), k = new Float32Array(n * 3), col = new THREE.Color(), kit = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    fn(p.getX(i), p.getY(i), p.getZ(i), col, kit);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    k[i * 3] = kit[0]; k[i * 3 + 1] = kit[1]; k[i * 3 + 2] = kit[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('aKit', new THREE.BufferAttribute(k, 3));
  return geo;
}
const flat = (g) => (g.index ? g.toNonIndexed() : g);

/* ------------------------------------------------------------------ the towers */
/**
 * (M3 wave 5) Where each tower's shell fell in: an angle (rad, the shell's own frame: atan2(z, x)), a half-width (rad)
 * and a depth (share of the height). Each stub keeps its full height elsewhere (MP5's 22-28 m is its highest rim).
 * Tower A's deep breach faces south-east, toward the apron; tower B's faces south.
 */
function towerBreaches(seed) {
  const R = rng(0xb7e4 + Math.round(seed * 97));
  const a0 = seed < 1 ? 1.15 : 1.0;
  return [
    { a: a0 + (R() - 0.5) * 0.2, w: 0.34 + R() * 0.08, depth: 0.36 + R() * 0.06 },
    { a: a0 + 2.3 + R() * 0.8, w: 0.24 + R() * 0.08, depth: 0.16 + R() * 0.06 },
  ];
}

/** A tower stub's parts: `which` 'shell' (the double shell and its ring beam), 'foot' (the colonnade) or 'rubble' (the
 * fallen shell at its foot; wave 5: its own job, so no one job of the region's build runs long). */
function towerNear(t, seed, which = 'all', groundAt = () => 1.2) {
  if (which === 'rubble') return towerRubble(t, seed, groundAt);
  const base = 3.4, thick = 0.38, H = t.h;
  // the shell's profile, foot (at the ring beam) to the broken top: it narrows all the way (a stub is the lower shell)
  const prof = (y) => t.r1 + (t.r0 * 0.94 - t.r1) * Math.pow(1 - (y - base) / (H - base), 1.6);
  const pts = [];
  // (M3 wave 5) finer than wave 2's 18 rows x 44, so the breaches below have clean, ragged sides
  const N = 30;
  for (let i = 0; i <= N; i++) { const y = base + (H - base) * (i / N); pts.push(new THREE.Vector2(prof(y), y)); }
  for (let i = N; i >= 0; i--) { const y = base + (H - base) * (i / N); pts.push(new THREE.Vector2(prof(y) - thick, y)); }
  const shell0 = new THREE.LatheGeometry(pts, 72);
  // the broken rim: many small teeth within the top 12 %, both walls clipped alike so the wall's thickness shows
  // (M3 wave 5, the review at 23f4dba: "it reads as a working plant, not a ruin: smooth cones") plus two breaches where
  // the shell fell in: a deep ragged V (to `t.breach[0].depth` of the height) and a shallower one, each 30-45 deg wide
  const p = shell0.attributes.position;
  const bite = (a) => (Math.sin(a * 5 + seed) * 0.5 + 0.5) * 0.06 + (Math.sin(a * 13.7 + seed * 2.1) * 0.5 + 0.5) * 0.04 + (Math.sin(a * 29.3 + seed * 0.7) * 0.5 + 0.5) * 0.025;
  const breaches = towerBreaches(seed);
  const cap = (a) => {
    let c = H * (1 - bite(a));
    for (const b of breaches) {
      let d = Math.abs(a - b.a); d = Math.min(d, Math.PI * 2 - d);
      if (d >= b.w) continue;
      // a V with a ragged floor: deepest at its middle, its sides stepped where courses broke off
      const k = 1 - d / b.w, rag = 0.035 * Math.sin(a * 41 + seed * 3.3) + 0.025 * Math.sin(a * 97 + seed);
      c = Math.min(c, H * (1 - b.depth * Math.pow(k, 0.7) - rag * k));
    }
    return c;
  };
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, Math.max(base, Math.min(y, cap(a))));
  }
  shell0.computeVertexNormals();
  const shell = flat(shell0);
  paint(shell, (x, y, z, c, k) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), outer = r > prof(Math.max(base, Math.min(H, y))) - thick * 0.5;
    const h01 = (y - base) / (H - base);
    if (outer) {
      const streak = Math.sin(a * 11 + seed) * 0.5 + 0.5;
      c.copy(TILE).lerp(TILE_DARK, 0.45 * streak * (1 - h01));
      // (wave 5) soot run down from the rim and from each breach's edge in streaks, rust under the ring beam
      const sootRun = Math.pow(Math.max(0, Math.sin(a * 17 + seed * 1.3)), 2) * 0.6 + Math.pow(Math.max(0, Math.sin(a * 6.2 - seed)), 3) * 0.4;
      const fromTop = Math.max(0, cap(a) - y);
      c.lerp(SOOT, Math.min(0.85, Math.exp(-fromTop / (2.5 + 5 * sootRun)) * (0.45 + 0.5 * sootRun)));
      c.lerp(RUST, 0.35 * Math.exp(-(y - base) / 1.6) * (0.5 + 0.5 * streak));
      k[0] = KIT.tile; k[1] = a * r; k[2] = y;
    } else { c.copy(SOOT).lerp(TILE_DARK, 0.3 * h01); k[0] = KIT.soot; k[1] = a * r; k[2] = y; }
  });
  const parts = which === 'foot' ? [] : [shell];
  if (which === 'foot') shell.dispose();
  // the ring beam the shell stands on
  const beam = flat(new THREE.CylinderGeometry(prof(base) + 0.15, prof(base) + 0.25, 0.7, 44, 1, true));
  beam.translate(0, base - 0.25, 0);
  parts.push(paint(beam, (x, y, z, c, k) => { c.copy(CONCRETE).multiplyScalar(0.85); k[0] = KIT.concrete; k[1] = Math.atan2(z, x) * prof(base); k[2] = y; }));
  if (which === 'shell') return parts;
  if (which === 'foot') { parts.pop().dispose(); }
  // the colonnade: raking legs in pairs (an X between neighbours), ground to beam
  const legs = 22;
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * Math.PI * 2, a2 = a + Math.PI / legs, rb = prof(base) - thick * 0.5;
    for (const [f, tA] of [[a, a2], [a2, a]]) {
      const x0 = Math.cos(f) * (rb + 0.4), z0 = Math.sin(f) * (rb + 0.4), x1 = Math.cos(tA) * rb, z1 = Math.sin(tA) * rb;
      const L = Math.hypot(x1 - x0, base - 0.6 + 1.0, z1 - z0);
      const g = new THREE.BoxGeometry(0.34, L, 0.34);
      g.translate(0, L / 2, 0);
      const dir = new THREE.Vector3(x1 - x0, base - 0.6 + 1.0, z1 - z0).normalize();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      g.translate(x0, -1.0, z0);
      parts.push(paint(flat(g), (x, y, z, c, k) => { c.copy(CONCRETE).multiplyScalar(0.8); k[0] = KIT.concrete; k[1] = x + z; k[2] = y; }));
    }
  }
  return parts;
}

/** A tower's fallen shell at its foot (its own job: wave 5). */
function towerRubble(t, seed, groundAt) {
  const R = rng(0x70e1 + seed * 31), parts = [];
  // the shell's fallen rubble at its foot, outside the colonnade, each piece on the ground under it; `groundAt(lx, lz)` is
  // the ground's height under a point, relative to the tower's origin.
  // (M3 wave 4: "the loose brown planks in the Malpais".) Waves 2-3c strewed 70 thin boxes 0.6-2.2 m long and 0.08-0.18 m
  // thick a tower, one flat colour each, up to 6.5 m out: on the shelf in warm light they read as planks (the caldera
  // flight's landing, 14 m from tower-b, 5864e91). Now a broken lump of the shell is a lump: blocky, as thick as the wall
  // (0.38 m) and more, sunk a third into the ground, its outer face still in tile courses and its breaks cast concrete; most
  // of it heaped within 2.5 m of the foot, a few small ones further out
  // (wave 5) and 30 more under the deep breach, where the most of the fallen shell lies
  const deep = towerBreaches(seed)[0];
  for (let i = 0; i < 94; i++) {
    const a = i < 64 ? R() * Math.PI * 2 : deep.a + (R() - 0.5) * 2 * deep.w * 1.3;
    const d = t.r0 + 0.3 + Math.pow(R(), i < 64 ? 2.4 : 1.6) * (i < 64 ? 4.2 : 5.5), near = Math.max(0, 1 - (d - t.r0) / 5);
    const s = (0.16 + 0.5 * R() * R()) * (0.55 + 0.6 * near);
    const g = new THREE.BoxGeometry(s * (1.5 + R() * 0.7), s * (0.75 + 0.3 * R()), s * (1.2 + R() * 0.5), 2, 1, 2);
    // the broken outline: corners knocked in, the same way at both ends of an edge (welded by position)
    const q = g.attributes.position, kk = 1 + R() * 9;
    for (let v = 0; v < q.count; v++) {
      const X = q.getX(v), Y = q.getY(v), Z = q.getZ(v);
      const h = Math.sin(Math.round(X * 97) * 1.7 + Math.round(Y * 89) * 2.3 + Math.round(Z * 83) * 3.1 + kk) * 0.5 + 0.5;
      const k = 0.62 + 0.38 * h;
      q.setXYZ(v, X * k, Y * (0.8 + 0.2 * h), Z * (0.62 + 0.38 * (1 - h)));
    }
    g.computeVertexNormals();
    const f = flat(g), N = f.attributes.normal, P = f.attributes.position, tone = 0.55 + R() * 0.4;
    f.computeVertexNormals();
    const up0 = []; for (let v = 0; v < N.count; v++) up0.push(N.getY(v) > 0.6 ? 1 : 0);
    const uv = []; for (let v = 0; v < P.count; v++) uv.push(P.getX(v), P.getZ(v));
    f.rotateZ((R() - 0.5) * 0.9); f.rotateX((R() - 0.5) * 0.9); f.rotateY(R() * Math.PI * 2);
    const lx = Math.cos(a) * d, lz = Math.sin(a) * d;
    f.translate(lx, groundAt(lx, lz) + s * 0.12, lz);
    let v = 0;
    parts.push(paint(f, (x, y, z, c, k) => {
      const face = up0[v];
      c.copy(face ? TILE : TILE_DARK).multiplyScalar(face ? tone : tone * 0.85);
      k[0] = face ? KIT.tile : KIT.concrete; k[1] = uv[v * 2] + kk; k[2] = uv[v * 2 + 1] + kk;
      v++;
    }));
  }
  return parts;
}

/* ------------------------------------------------------------------ the stacks */
/**
 * (M3 wave 5, the review at 23f4dba: "smooth cones and stacks with little rubble") How each stack is broken, by its
 * index in YARDS.stacks: its top torn off between `lo` and `hi` of its height (null: whole), and how many lumps of brick
 * lie at its foot. stack-4 (index 1) and stack-20 (index 3) carry steam (malpais-layout.js STEAM_STACKS: mouths at 0.99
 * and 0.93 of their heights), so stack-4 stays whole and stack-20's break stays round its mouth.
 */
const STACK_BREAK = Object.freeze([
  Object.freeze({ lo: 0.84, hi: 0.95, f: 3, rubble: 26, band: null }),
  null,
  Object.freeze({ lo: 0.6, hi: 0.76, f: 2, rubble: 46, band: 0.58 }),
  Object.freeze({ lo: 0.9, hi: 0.98, f: 4, rubble: 18, band: null }),
]);

/** Broken lumps of masonry on the ground round a point: `groundAt(lx, lz)` the ground under a local point. */
function lumps(R, n, { r0, spread, size, groundAt, face, faceKit, breakKit, toward = null, tone0 = 0.55 }) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = toward ? toward.a + (R() - 0.5) * 2 * toward.w : R() * Math.PI * 2;
    const d = r0 + 0.2 + Math.pow(R(), 1.8) * spread, near = Math.max(0, 1 - (d - r0) / (spread + 0.5));
    const s = (0.12 + size * R() * R()) * (0.55 + 0.6 * near);
    const g = new THREE.BoxGeometry(s * (1.5 + R() * 0.7), s * (0.75 + 0.3 * R()), s * (1.2 + R() * 0.5), 2, 1, 2);
    const q = g.attributes.position, kk = 1 + R() * 9;
    for (let v = 0; v < q.count; v++) {
      const X = q.getX(v), Y = q.getY(v), Z = q.getZ(v);
      const h = Math.sin(Math.round(X * 97) * 1.7 + Math.round(Y * 89) * 2.3 + Math.round(Z * 83) * 3.1 + kk) * 0.5 + 0.5;
      q.setXYZ(v, X * (0.62 + 0.38 * h), Y * (0.8 + 0.2 * h), Z * (0.62 + 0.38 * (1 - h)));
    }
    const f = flat(g);
    f.computeVertexNormals();
    const N = f.attributes.normal, P = f.attributes.position, tone = tone0 + R() * 0.4;
    const up0 = []; for (let v = 0; v < N.count; v++) up0.push(N.getY(v) > 0.6 ? 1 : 0);
    const uv = []; for (let v = 0; v < P.count; v++) uv.push(P.getX(v), P.getZ(v));
    f.rotateZ((R() - 0.5) * 0.9); f.rotateX((R() - 0.5) * 0.9); f.rotateY(R() * Math.PI * 2);
    const lx = Math.cos(a) * d, lz = Math.sin(a) * d;
    f.translate(lx, groundAt(lx, lz) + s * 0.12, lz);
    let v = 0;
    parts.push(paint(f, (x, y, z, c, k) => {
      const top = up0[v];
      c.copy(top ? face : BRICK_SOOT).multiplyScalar(top ? tone : tone * 0.9);
      k[0] = top ? faceKit : breakKit; k[1] = uv[v * 2] + kk; k[2] = uv[v * 2 + 1] + kk;
      v++;
    }));
  }
  return parts;
}

function stackNear(s, i, groundAt = () => 0.6) {
  const parts = [];
  const top = s.r * 0.82;
  const B = STACK_BREAK[i] || null;
  const R = rng(0x5ac4 + i * 53);
  // (wave 5) 24 x 30 (was 18 x 10): a torn top and the streaks below need the rows
  const body = flat(new THREE.CylinderGeometry(top, s.r, s.h, 24, 30, true));
  body.translate(0, s.h / 2, 0);
  // the torn top: ragged, lower on one side, with a few bricks still standing proud
  const tearAt = (a) => (B ? s.h * (B.lo + (B.hi - B.lo) * (0.5 + 0.5 * Math.sin(a * B.f + 1 + i)) + 0.025 * Math.sin(a * 11 + i) * (B.hi - B.lo) * 6) : s.h);
  if (B) {
    const p = body.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)); p.setY(k, Math.min(p.getY(k), Math.min(s.h, tearAt(a)))); }
    body.computeVertexNormals();
  }
  const bands = [0.3, 0.58, 0.86];
  parts.push(paint(body, (x, y, z, c, k) => {
    const a = Math.atan2(z, x), cap = Math.min(s.h, tearAt(a));
    c.copy(BRICK).lerp(BRICK_SOOT, THREE.MathUtils.smoothstep(y / s.h, 0.72, 1.0));
    // soot run down from the (torn) top in streaks; rust run down under each steel band
    const streak = Math.pow(Math.max(0, Math.sin(a * 5 + i * 1.9)), 2) * 0.6 + Math.pow(Math.max(0, Math.sin(a * 13 - i)), 4) * 0.4;
    c.lerp(SOOT, Math.min(0.9, Math.exp(-Math.max(0, cap - y) / (1.5 + 6 * streak)) * (0.4 + 0.55 * streak)));
    for (const f of bands) {
      const by = s.h * f;
      if (y > by || by > cap) continue;
      const rs = Math.pow(Math.max(0, Math.sin(a * 9 + f * 20 + i)), 3);
      c.lerp(RUST, 0.55 * rs * Math.exp(-(by - y) / 2.2));
    }
    k[0] = KIT.brick; k[1] = a * s.r; k[2] = y;
  }));
  // the lip inside the top, so the open top reads as a flue, not a tube end
  const inner = flat(new THREE.CylinderGeometry(top * 0.86, top * 0.9, 2.0, 18, 1, true));
  inner.translate(0, (B ? s.h * B.lo : s.h) - 1.0, 0);
  parts.push(paint(inner, (x, y, z, c, k) => { c.copy(SOOT); k[0] = KIT.soot; k[1] = 0; k[2] = y; }));
  // the cast plinth
  const pl = flat(new THREE.BoxGeometry(s.r * 2.6, 2.4, s.r * 2.6));
  pl.translate(0, 0.6, 0);
  parts.push(paint(pl, (x, y, z, c, k) => { c.copy(CONCRETE); k[0] = KIT.concrete; k[1] = x + z * 0.7; k[2] = y; }));
  // three steel collar bands; one above a break is gone, and one has slipped and hangs askew
  for (const f of bands) {
    const r = s.r + (top - s.r) * f + 0.05;
    if (s.h * f > (B ? s.h * B.lo : s.h) - 0.4) continue;
    const band = flat(new THREE.CylinderGeometry(r, r, 0.22, 18, 1, true));
    if (B && B.band === f) { band.rotateX(0.2); band.rotateZ(-0.08); band.translate(0, -1.1, 0); }
    band.translate(0, s.h * f, 0);
    parts.push(paint(band, (x, y, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.7); k[0] = KIT.steel; k[1] = Math.atan2(z, x) * r; k[2] = y; }));
  }
  // what fell: brick lumps heaped at its foot, most of them on the side the top tore lowest
  if (B?.rubble) {
    let aLow = 0, yLow = Infinity;
    for (let a = -Math.PI; a < Math.PI; a += 0.1) { const y = tearAt(a); if (y < yLow) { yLow = y; aLow = a; } }
    parts.push(...lumps(R, B.rubble, { r0: s.r * 1.35, spread: 2.2 + s.h * 0.06, size: 0.42, groundAt, face: BRICK, faceKit: KIT.brick, breakKit: KIT.concrete, toward: { a: aLow, w: 1.4 } }));
  }
  return parts;
}

/* ------------------------------------------------------------------ the racks */
/** (M3 wave 5) A rack whose top pipe (at `oy` m) has parted at `at` of its length and fallen: `len` m of it lie from the
 * break down to the ground `side` m off the rack's line. Clear of the wellheads and the Kilns' stands (rack-b runs from
 * the manifold up to tower-b, north of the bench). */
const RACK_FALL = Object.freeze({ 'rack-b': Object.freeze({ oy: 4.95, at: 0.42, len: 9, side: 1.6 }) });

function rackNear(r, ground) {
  const A = { x: r.a.x, z: r.a.z }, B = { x: r.b.x, z: r.b.z };
  const ga = ground(A.x, A.z), gb = ground(B.x, B.z);
  const L = Math.hypot(B.x - A.x, B.z - A.z), ang = Math.atan2(B.z - A.z, B.x - A.x), slope = Math.atan2(gb - ga, L), Ls = Math.hypot(L, gb - ga);
  const parts = [];
  const place = (g) => { g.rotateY(-ang); g.translate(A.x, ga, A.z); return g; };
  // three pipes, flanges every 6 m. (M3 wave 5, a ruin) on rack-b the top pipe has parted at a flange: its far run lies
  // fallen from the rack to the ground beside it (RACK_FALL); the pipes are rust more than steel
  const fall = RACK_FALL[r.id] || null;
  for (const [oy, oz, rr] of [[4.2, -0.5, 0.35], [4.2, 0.5, 0.35], [4.95, 0, 0.28]]) {
    const cut = fall && oy === fall.oy ? fall.at : 1;
    const Lp = Ls * cut;
    const pipe = flat(new THREE.CylinderGeometry(rr, rr, Lp, 12, 1, true));
    pipe.rotateZ(Math.PI / 2); pipe.translate(Lp / 2, 0, oz); pipe.rotateZ(slope); pipe.translate(0, oy, 0);
    parts.push(paint(place(pipe), (x, y, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.35); k[0] = KIT.steel; k[1] = x * 0.7 + z * 0.7; k[2] = y; }));
    if (cut < 1) {
      // the fallen run: from just under its old seat at the break, down to the ground beside the rack
      const ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, sx = -uz, sz = ux;
      const t0 = cut + 0.02, t1 = Math.min(0.97, cut + fall.len / L);
      const p0 = new THREE.Vector3(A.x + ux * L * t0 + sx * oz, ga + (gb - ga) * t0 + oy - 0.45, A.z + uz * L * t0 + sz * oz);
      const ex = A.x + ux * L * t1 + sx * fall.side, ez = A.z + uz * L * t1 + sz * fall.side;
      const p1 = new THREE.Vector3(ex, ground(ex, ez) + rr * 0.8, ez);
      const run = p1.clone().sub(p0), len = run.length();
      const fp = flat(new THREE.CylinderGeometry(rr, rr, len, 12, 1, true));
      fp.translate(0, len / 2, 0);
      fp.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize()));
      fp.translate(p0.x, p0.y, p0.z);
      parts.push(paint(fp, (x, y, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.6); k[0] = KIT.steel; k[1] = x * 0.7 + z * 0.7; k[2] = y; }));
    }
    for (let s = 3; s < Lp - 1; s += 6) {
      const fl = flat(new THREE.CylinderGeometry(rr + 0.12, rr + 0.12, 0.14, 12));
      fl.rotateZ(Math.PI / 2); fl.translate(s, 0, oz); fl.rotateZ(slope); fl.translate(0, oy, 0);
      parts.push(paint(place(fl), (x, y, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.6); k[0] = KIT.steel; k[1] = x + z; k[2] = y; }));
    }
  }
  for (const p of rackPosts().filter((q) => q.rack === r.id)) {
    const t = Math.min(1, Math.max(0, ((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / (L * L)));
    const top = ga + (gb - ga) * t + 3.95, g0 = ground(p.x, p.z) - 0.3, hgt = Math.max(0.5, top - g0);
    const post = [];
    // an H-section: two flanges and the web, then the cross-arm the pipes sit on and a knee brace
    for (const dz of [-0.16, 0.16]) { const f = new THREE.BoxGeometry(0.34, hgt, 0.04); f.translate(0, hgt / 2, dz); post.push(f); }
    const web = new THREE.BoxGeometry(0.04, hgt, 0.3); web.translate(0, hgt / 2, 0); post.push(web);
    const arm = new THREE.BoxGeometry(0.26, 0.24, 1.9); arm.translate(0, hgt + 0.02, 0); post.push(arm);
    const br = new THREE.BoxGeometry(0.08, 1.3, 0.08); br.rotateX(0.75); br.translate(0, hgt - 0.6, 0.42); post.push(br);
    for (const g of post) {
      g.rotateY(-ang); g.translate(p.x, g0, p.z);
      parts.push(paint(flat(g), (x, y, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.35); k[0] = KIT.steel; k[1] = x * 0.6 - z * 0.8; k[2] = y; }));
    }
  }
  return parts;
}

/* ------------------------------------------------------------------ the wellheads */
function wellheadNear(w, ground) {
  const g0 = ground(w.x, w.z), parts = [], glow = [];
  const at = (g) => { g.translate(w.x, g0 - 0.1, w.z); return g; };
  const pad = flat(new THREE.BoxGeometry(2.6, 0.3, 2.6)); pad.translate(0, 0.05, 0);
  parts.push(paint(at(pad), (x, y, z, c, k) => { c.copy(CONCRETE); k[0] = KIT.concrete; k[1] = x + 0.3 * z; k[2] = z - 0.3 * x; }));
  const body = flat(new THREE.CylinderGeometry(0.75, 0.95, 1.6, 16)); body.translate(0, 0.8, 0);
  parts.push(paint(at(body), (x, y, z, c, k) => { c.copy(HEAD); k[0] = KIT.steel; k[1] = Math.atan2(z - w.z, x - w.x) * 0.85; k[2] = y; }));
  for (const [y, r, h] of [[0.18, 1.02, 0.12], [1.15, 0.86, 0.1]]) {
    const f = flat(new THREE.CylinderGeometry(r, r, h, 16)); f.translate(0, y, 0);
    parts.push(paint(at(f), (x, yy, z, c, k) => { c.copy(STEEL).lerp(RUST, 0.55); k[0] = KIT.steel; k[1] = x + z; k[2] = yy; }));
  }
  // the gate valve on the body's downhill side, and its handwheel
  const valve = flat(new THREE.BoxGeometry(0.42, 0.5, 0.42)); valve.translate(0, 1.0, -1.05);
  parts.push(paint(at(valve), (x, y, z, c, k) => { c.copy(STEEL); k[0] = KIT.steel; k[1] = x; k[2] = y; }));
  const stem = flat(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6)); stem.translate(0, 1.5, -1.05);
  parts.push(paint(at(stem), (x, y, z, c, k) => { c.copy(STEEL); k[0] = KIT.steel; k[1] = x; k[2] = y; }));
  const wheel = flat(new THREE.TorusGeometry(0.3, 0.035, 5, 16)); wheel.rotateX(Math.PI / 2); wheel.translate(0, 1.76, -1.05);
  parts.push(paint(at(wheel), (x, y, z, c, k) => { c.copy(RUST); k[0] = KIT.steel; k[1] = x; k[2] = z; }));
  const spoke = flat(new THREE.BoxGeometry(0.6, 0.03, 0.03)); spoke.translate(0, 1.76, -1.05);
  parts.push(paint(at(spoke), (x, y, z, c, k) => { c.copy(RUST); k[0] = KIT.steel; k[1] = x; k[2] = z; }));
  // the cap: the far form's ring, in the same place (MP5: mesh and data within 0.1 m)
  const cap = new THREE.TorusGeometry(0.62, 0.12, 6, 18); cap.rotateX(Math.PI / 2); cap.translate(0, 1.62, 0);
  glow.push(at(cap));
  return { parts, glow };
}

/* ------------------------------------------------------------------ the ground dressing */
/** Pale ash (sRGB): spent fuel and calcined dust over the dark cinder, a few steps lighter than the ground. */
const ASH = new THREE.Color(0x837a6e);   // (step 4: 0x8e887e read as snow at 37792605; fix round: 0x7a7268 vanished into the cinder at b5780e2c)
/** Half the side of a wellhead's cast pad (m): its ash leaves the pad bare (the pad's top is the ash's own height). */
const PAD_HALF = 1.36;
/** The wellheads' light on the ground: calm bone-gold #F2EAD3 warmed a step toward the fire it is (linear, x strength). */
const POOL = new THREE.Color(0xf6d9a8);
const POOL_R = 5.2, POOL_K = 0.3;

/**
 * A disc draped on the ground: rings about a metre apart, segs round, each vertex at the ground plus `lift`, carrying
 * aDress (offset x and z from the centre over the radius, kind: 0 ash, 1 pool, seed) and aWell (the wellhead's index, or
 * -1). Indexed.
 */
function drapedDisc(cx, cz, r, kind, seed, well, ground, lift = 0.1) {
  const rings = Math.max(3, Math.ceil(r / 0.9)), segs = Math.max(24, Math.round(r * 5));
  const pos = [], dress = [], wl = [], idx = [];
  pos.push(cx, ground(cx, cz) + lift, cz); dress.push(0, 0, kind, seed); wl.push(well);
  for (let i = 1; i <= rings; i++) {
    const rr = r * i / rings;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      pos.push(x, ground(x, z) + lift, z); dress.push((x - cx) / r, (z - cz) / r, kind, seed); wl.push(well);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs, a1 = 1 + i * segs;
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      idx.push(a0 + j, a0 + j1, a1 + j1, a0 + j, a1 + j1, a1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aDress', new THREE.Float32BufferAttribute(dress, 4));
  g.setAttribute('aWell', new THREE.Float32BufferAttribute(wl, 1));
  g.setIndex(idx);
  return g;
}

/** The ground dressing's discs (one job): ash round the towers, the stacks and the pads; a light pool per wellhead. */
function groundDressing(ground) {
  const out = [];
  YARDS.towers.forEach((t, i) => out.push(drapedDisc(t.x, t.z, t.r0 + 4.5, 0, 0.13 + i * 0.29, -1, ground)));
  YARDS.stacks.forEach((s, i) => out.push(drapedDisc(s.x, s.z, s.r + 3.6, 0, 0.41 + i * 0.17, -1, ground)));
  WELLHEADS.forEach((w, i) => {
    // (fix round, the judge on F57 at b5780e2c: "the rust-steel square base plates under all four wellheads are gone")
    // kind 2: ash with the pad left bare (the disc lay 0.1 m up, level with the pad's top, and its polygon offset won)
    out.push(drapedDisc(w.x, w.z, 3.4, 2, 0.71 + i * 0.07, -1, ground));
    out.push(drapedDisc(w.x, w.z, POOL_R, 1, 0.5, i, ground, 0.12));
  });
  return out;
}

/** The dressing's material: lit ash (premultiplied, so the pool's light adds where there is no ash), the pool after. */
function dressMaterial(uHot) {
  const m = new THREE.MeshStandardMaterial({ color: ASH, roughness: 1, metalness: 0, transparent: true, premultipliedAlpha: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.name = 'kiln-yards-near-dressing';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uHot = uHot;
    shader.uniforms.uPool = { value: new THREE.Vector3(POOL.r * POOL_K, POOL.g * POOL_K, POOL.b * POOL_K) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aDress;\nattribute float aWell;\nvarying vec4 vDress;\nvarying float vWell;\nvarying vec3 vDressW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDress = aDress; vWell = aWell; vDressW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec4 uHot; uniform vec3 uPool;
varying vec4 vDress; varying float vWell; varying vec3 vDressW;
float dsH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float dsN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dsH(i), dsH(i + vec2(1, 0)), f.x), mix(dsH(i + vec2(0, 1)), dsH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 calPool = vec3(0.0);
{
  float d = length(vDress.xy);
  vec2 w = vDressW.xz;
  if (vDress.z < 0.5 || vDress.z > 1.5) {
    // ash: a ragged edge (two octaves of metre-scale noise), drifts and bare patches inside, a fine grain
    float e = dsN(w * 0.35 + vDress.w * 17.0) * 0.6 + dsN(w * 1.3) * 0.4;
    float a = 1.0 - smoothstep(0.42, 1.0, d + (e - 0.5) * 0.55);
    float bare = smoothstep(0.66, 0.84, dsN(w * 0.8 + 3.1));
    a *= 0.97 - 0.4 * bare;
    if (vDress.z > 1.5) {
      // the pad: no ash on it, a thin drift heaped against its edge
      vec2 q = abs(vDress.xy) * 3.4;
      float edge = max(q.x, q.y) - ${PAD_HALF.toFixed(2)};
      if (edge < 0.0) discard;
      a *= smoothstep(0.0, 0.06, edge);
      diffuseColor.rgb *= 1.0 + 0.12 * (1.0 - smoothstep(0.0, 0.35, edge));
    }
    float grain = dsN(w * 7.0) * 0.6 + dsN(w * 23.0) * 0.4;
    diffuseColor.rgb *= 0.78 + 0.34 * e + 0.16 * (grain - 0.5);
    diffuseColor.a = a;
  } else {
    // a hot wellhead's light on the ground: brightest at the pad's edge, gone by POOL_R
    float hot = vWell < 0.5 ? uHot.x : vWell < 1.5 ? uHot.y : vWell < 2.5 ? uHot.z : uHot.w;
    float f = pow(max(0.0, 1.0 - d), 2.2) * (0.85 + 0.3 * dsN(w * 1.7));
    // (step 6, after the film at 92ea82b7: the pool, 0.12 m up, still lit the pad's top to the ground's value) not on the pad
    vec2 qp = abs(vDress.xy) * ${POOL_R.toFixed(2)};
    f *= smoothstep(${PAD_HALF.toFixed(2)}, ${(PAD_HALF + 0.08).toFixed(2)}, max(qp.x, qp.y));
    calPool = uPool * f * hot * (1.0 - smoothstep(90.0, 220.0, length(vViewPosition)));
    diffuseColor.a = 0.0;
  }
}`)
      .replace('#include <premultiplied_alpha_fragment>', '#include <premultiplied_alpha_fragment>\ngl_FragColor.rgb += calPool;');
    patchAerial(shader); patchDeck(shader);
  };
  m.customProgramCacheKey = () => 'cal-kiln-yards-near-dressing';
  return m;
}

/* ------------------------------------------------------------------ the material */
const KIT_PARS = /* glsl */ `
#include <common>
varying vec3 vKit;
float kitHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
const KIT_VERT = /* glsl */ `
#include <common>
attribute vec3 aKit;
varying vec3 vKit;
`;
/* the kit's detail from each surface's own metres; a pattern under a pixel fades to its mean (`fade`) */
const KIT_COLOR = /* glsl */ `
#include <color_fragment>
{
  float kind = floor(vKit.x + 0.5);
  vec2 p = vKit.yz;
  vec2 fw = max(fwidth(p), vec2(1e-4));
  float m = 1.0;
  if (kind == 1.0) {
    // weathered tile in courses 0.6 m, staggered, 1.2 m long; (wave 2b) a lost tile shows the shell's grey render behind,
    // a little darker and rust-stained, single or in pairs (at 9d1acc3 a lost cluster of 3 x 4 went near black, 0.38, and
    // read as missing pixels on the towers in F57)
    vec2 ts = vec2(1.2, 0.6);
    float row = floor(p.y / ts.y);
    vec2 q = vec2(p.x / ts.x + 0.5 * mod(row, 2.0), p.y / ts.y);
    vec2 f = fract(q), id = floor(q);
    vec2 aw = fw / ts;
    float fade = 1.0 - smoothstep(0.12, 0.4, max(aw.x, aw.y));
    vec2 e = smoothstep(vec2(0.0), aw * 1.5 + 0.03, f) * smoothstep(vec2(0.0), aw * 1.5 + 0.03, 1.0 - f);
    float grout = 1.0 - e.x * e.y;
    float h = kitHash(id), h2 = kitHash(floor(id / vec2(3.0, 4.0)) + 7.0);
    // (wave 5, a ruin) lost in more places: one cluster in six (was one in ten)
    float lost = step(0.83, h2) * step(0.5, h);
    float t = mix(0.82 + 0.34 * h, 0.42, grout);
    t = mix(t, 0.74 + 0.1 * kitHash(id + 3.0), lost * fade);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 0.96, 0.86), lost * fade * 0.6);
    m = mix(0.93, t, fade);
    // rain streaks down from the courses
    m *= 0.88 + 0.12 * kitHash(vec2(floor(p.x * 1.7), 3.0));
  } else if (kind == 2.0) {
    vec2 ts = vec2(0.44, 0.15);
    float row = floor(p.y / ts.y);
    vec2 q = vec2(p.x / ts.x + 0.5 * mod(row, 2.0), p.y / ts.y);
    vec2 f = fract(q), id = floor(q);
    vec2 aw = fw / ts;
    float fade = 1.0 - smoothstep(0.15, 0.45, max(aw.x, aw.y));
    vec2 e = smoothstep(vec2(0.0), aw * 1.5 + 0.06, f) * smoothstep(vec2(0.0), aw * 1.5 + 0.06, 1.0 - f);
    float t = mix(0.8 + 0.36 * kitHash(id), 0.55, 1.0 - e.x * e.y);
    m = mix(0.92, t, fade);
  } else if (kind == 3.0) {
    // steel: rust blooms and runs, a metre or so
    float r1 = kitHash(floor(p * 1.3)), r2 = kitHash(floor(p * 3.1) + 3.0);
    float fade = 1.0 - smoothstep(0.2, 0.6, max(fw.x, fw.y) * 3.1);
    m = mix(1.0, 0.8 + 0.4 * r1 * r2, fade);
    // (wave 5, a ruin) rust on most of it, a deeper scale in blooms; the far read keeps half of it (no shimmer: a mean)
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 0.82, 0.64), mix(0.3, 0.6 * step(0.45, r1) + 0.15 * r2, fade));
  } else if (kind == 5.0) {
    float fade = 1.0 - smoothstep(0.2, 0.6, max(fw.x, fw.y) * 2.0);
    m = mix(1.0, 0.86 + 0.24 * kitHash(floor(p * 2.0)), fade);
  }
  diffuseColor.rgb *= m;
}
`;

/**
 * The near form as jobs, each a few milliseconds (the region runs them inside a per-frame budget, so building the Yards
 * never holds a frame): each job returns { parts, glow } (geometries in place, painted). `finishKilnYardsNear` merges.
 */
export function kilnYardsNearJobs({ ground = () => 0 } = {}) {
  const jobs = [];
  YARDS.towers.forEach((t, i) => {
    for (const which of ['shell', 'foot', 'rubble']) {
      jobs.push(() => {
        const g0 = ground(t.x, t.z) - 1.2;
        const parts = towerNear(t, i * 1.7 + 0.4, which, (lx, lz) => ground(t.x + lx, t.z + lz) - g0);
        for (const g of parts) g.translate(t.x, g0, t.z);
        return { parts, glow: [] };
      });
    }
  });
  YARDS.stacks.forEach((s, i) => jobs.push(() => { const g0 = ground(s.x, s.z) - 0.6; const parts = stackNear(s, i, (lx, lz) => ground(s.x + lx, s.z + lz) - g0); for (const g of parts) g.translate(s.x, g0, s.z); return { parts, glow: [] }; }));
  for (const r of YARDS.racks) jobs.push(() => ({ parts: rackNear(r, ground), glow: [] }));
  jobs.push(() => { const parts = [], glow = []; for (const w of WELLHEADS) { const o = wellheadNear(w, ground); parts.push(...o.parts); glow.push(...o.glow); } return { parts, glow }; });
  jobs.push(() => ({ parts: [], glow: [], dress: groundDressing(ground) }));
  return jobs;
}

export function buildKilnYardsNear({ ground = () => 0 } = {}) {
  return finishKilnYardsNear(kilnYardsNearJobs({ ground }).map((j) => j()));
}

/** Merge the jobs' results into the near form: three draws (the ruin, the wellheads' caps, the ground dressing). */
export function finishKilnYardsNear(results) {
  const parts = results.flatMap((r) => r.parts), glow = results.flatMap((r) => r.glow), dress = results.flatMap((r) => r.dress || []);
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
  mat.name = 'kiln-yards-near';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', KIT_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = aKit;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', KIT_PARS).replace('#include <color_fragment>', KIT_COLOR);
    patchAerial(shader); patchDeck(shader);
  };
  mat.customProgramCacheKey = () => 'cal-kiln-yards-near';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'kiln-yards-near';
  mesh.castShadow = true; mesh.receiveShadow = true;
  const glowGeo = mergeGeometries(glow.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const g of glow) g.dispose();
  // (fix round, the judge on F57 at b5780e2c: "a white-hot bar") 1.3 (was 2.2): the cap reads bone-gold, not blown white
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x1a1816, emissive: GLOW, emissiveIntensity: 1.3, roughness: 0.6 });
  glowMat.name = 'kiln-yards-near-wellheads';
  glowMat.onBeforeCompile = (shader) => { patchAerial(shader); patchDeck(shader); };
  glowMat.customProgramCacheKey = () => 'cal-kiln-yards-near-glow';
  const caps = new THREE.Mesh(glowGeo, glowMat);
  caps.name = 'kiln-yards-near-wellheads';
  // the ground dressing (one draw): the ash and the pools, after the ground and the ruin (transparent)
  const dressGeo = mergeGeometries(dress);
  for (const g of dress) g.dispose();
  dressGeo.computeBoundingSphere();
  const uHot = { value: new THREE.Vector4(1, 1, 1, 1) };
  const readHot = () => { const v = WELLHEADS.map((w) => (wellheadState(w.id)?.state === 'quenched' ? 0 : 1)); uHot.value.set(v[0] ?? 1, v[1] ?? 1, v[2] ?? 1, v[3] ?? 1); };
  readHot();
  const unHot = onWellheadChange(readHot);
  const dressMat = dressMaterial(uHot);
  const dressing = new THREE.Mesh(dressGeo, dressMat);
  dressing.name = 'kiln-yards-near-dressing';
  dressing.renderOrder = 1;
  dressing.castShadow = false; dressing.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'kiln-yards-near';
  group.add(mesh, caps, dressing);
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return {
    group, mesh, caps, dressing,
    counts: { towers: YARDS.towers.length, stacks: YARDS.stacks.length, racks: YARDS.racks.length, wellheads: WELLHEADS.length, triangles: Math.round(tri(geo) + tri(glowGeo) + tri(dressGeo)), draws: 3 },
    materials: [mat, glowMat, dressMat],
    dispose() { unHot(); geo.dispose(); glowGeo.dispose(); dressGeo.dispose(); mat.dispose(); glowMat.dispose(); dressMat.dispose(); group.parent?.remove(group); },
  };
}
