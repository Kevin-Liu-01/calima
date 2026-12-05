#!/usr/bin/env node
/**
 * CALIMA — ONE MISTFOLD HUT, finished (settlements, Milestone 4 wave 2 "look": the one finished example before the
 * twelve; M4-BRIEFS §3.4 and §5, PROCESS §5 step D). Original work.
 *
 *   node tools/build/recipes/settlements/mistfold/hut.mjs [--out <dir>]
 *     -> public/models/settlements/mistfold/hut.glb   (then tools/build/pipeline/ktx2.mjs --only mistfold)
 *
 * A Fogcatcher's round house (BIBLE §3 "Mistfold", §4 the Fogcatchers' homes: "round sod-roofed huts, net frames"):
 *   - a drystone wall of weathered Cloudline basalt, round on plan (2.6 m outer radius at the foot, battered in to
 *     2.44 m at 2.4 m), laid dry in wavy courses: stones of their own lengths, chipped faces, open joints that go dark,
 *     a pinning stone in the wider joints; dressed jamb stones and a laurel lintel at the door; dark inside;
 *   - it stands on its own drystone terrace (radius 3.45 m, flagged on top), so on sloping ground the low half has a
 *     platform and the high half is cut into the slope (the blockout's places.js rule);
 *   - a sod roof on a laurel frame: cut turf laid in overlapping courses, lumpy, grass-green with dry patches, a grass
 *     fringe at the eave, tufts on the slope; the green-grey felt underlay shows as a frayed band under the eave;
 *     rafter ends stick out under it; a stone collar round the smoke hole; eight hemp ropes over the sod, each with a
 *     hanging stone weight at the eave (the Fogcatchers' vertical: lines, poles, rain);
 *   - the door: a green-grey felt curtain hung from the lintel, one side drawn back, its hem stitched with the
 *     gold-ochre graduated ticks of the islanders' dress;
 *   - beside it, a fog-net frame: two laurel poles with a top and bottom bar, a fine net bowed by the wind, guy ropes
 *     to pegs, and a split-laurel gutter under the net running to a clay jar;
 *   - by the door: a stone bench, a water jar, a stack of laurel billets.
 *
 * Local frame: y up from the hut's floor; the door faces +z; x to the door's right as you face the door from outside
 * is -x. The runtime (src/world/settlements/mistfold-look.js) seats it at a hut spot's floor and turns the door to the
 * street. ONE mesh (`hut`), one material: 1 draw and 1 shadow caster.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from '../../../lib/glb.mjs';
import { cable } from '../../../lib/hs.mjs';
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, stoneShade, hash01, twoSided, rod, rng, vnoise3, fbm3 } from './kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const LANE = 'settlements';
export const RECIPE = 'tools/build/recipes/settlements/mistfold/hut.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/hut.glb'];

/** The hut's measures (the blockout's: src/world/blockout/places.js HUT_R, HUT_WALL_M, HUT_ROOF_M). */
export const HUT = Object.freeze({
  r: 2.6, rTop: 2.44, wall: 2.4, thick: 0.55, roofH: 2.2, eaveR: 2.98,
  door: Object.freeze({ half: 0.46, h: 1.62 }),
  terrace: Object.freeze({ r: 3.45, foot: -1.9 }),
  net: Object.freeze({ x: 4.35, z: -1.2, yaw: 1.05, w: 3.0, h: 1.9, y0: 0.85 }),
});
/** Budgets for this one hut (the brief gives the frame's: draws <= 350, triangles <= 6.5 M; twelve of these is the town). */
export const HUT_BUDGET = Object.freeze({ triangles: 28000, draws: 1, shippedBytes: 900000 });

const rWall = (y) => HUT.r - (HUT.r - HUT.rTop) * Math.min(1, Math.max(0, y / HUT.wall));

/* ------------------------------------------------------------------ the drystone */
/**
 * One ring of coursed drystone: courses from y0 to y1 at radius rAt(y); each course's stones run round the ring
 * from angle a0 to a1 (radians; 0 = +z, the door), with open joints. Returns the number of stones laid.
 */
function drystoneRing(B, R, { y0, y1, rAt, a0 = 0, a1 = Math.PI * 2, depth = 0.32, len = [0.3, 0.66], courseH = [0.2, 0.3], seed = 1, open = null, tone = 1 }) {
  let y = y0, course = 0, laid = 0;
  while (y < y1 - 0.06) {
    const h = Math.min(y1 - y, courseH[0] + (courseH[1] - courseH[0]) * R());
    const yc = y + h / 2;
    const r = rAt(yc);
    // where this course is open (the door), in angle
    const gap = open ? open(yc) : null;
    const spans = [];
    if (!gap) spans.push([a0, a1]);
    else spans.push([Math.max(a0, gap[1]), Math.min(a1, gap[0] + Math.PI * 2)]);
    for (const [s0, s1] of spans) {
      const arc = (s1 - s0) * r;
      if (arc < 0.2) continue;
      // stone lengths for this run, scaled to fill it exactly (joints 1.5-4 cm)
      const lens = [];
      let tot = 0;
      while (tot < arc) { const L = len[0] + (len[1] - len[0]) * R(); lens.push(L); tot += L + 0.028; }
      const k = arc / tot;
      let s = s0 + (course % 2 ? 0.14 : 0) / r * 0;   // the bond comes from the random lengths
      for (const L0 of lens) {
        const L = L0 * k, j = 0.028 * k * (0.55 + 0.9 * R());
        const am = s + (L / 2) / r;
        // one stone in four is split in two (a narrow pair), as the Ninewalls drystone is
        const split = R() < 0.25 && L > 0.4;
        const parts = split ? [[-L / 4, L / 2 - 0.02], [L / 4, L / 2 - 0.02]] : [[0, L]];
        for (const [off, l] of parts) {
          const a = am + off / r;
          // field stone, not brick: each its own height in the course, sat a little high or low, tipped and leaning,
          // its face pillowed and its edges knocked back by its own amounts
          const inset = 0.004 + 0.035 * R();
          const hh = (h - 0.02) * (0.68 + 0.32 * R());
          const rc = r - depth / 2 - inset;
          const tilt = (R() - 0.5) * 0.16, lean = (R() - 0.5) * 0.09;
          const geo = stoneGeo(l, hh, depth, laid * 1.7 + seed, { pillow: 0.035 + 0.045 * R(), chamfer: 0.03 + 0.035 * R(), jag: 0.03 });
          const base = PAL.basalt[Math.floor(R() * PAL.basalt.length)];
          B.put(KIND.stone, geo, { matrix: M(Math.sin(a) * rc, yc - (h - 0.02 - hh) * (R() - 0.3) * 0.8, Math.cos(a) * rc, a, lean, tilt), surf: 'bisque', tone: base, wear: 0.5, colorFn: stoneShade(laid + seed, tone) });
          geo.dispose();
          laid++;
        }
        // a pinning stone in the wider joints: a small wedge set into the gap, half way up
        if (j > 0.032 && R() < 0.3) {
          const ap = s + (L + j / 2) / r, rp = r - 0.05;
          const pg = stoneGeo(Math.max(0.04, j * 1.1), 0.06 + 0.05 * R(), 0.12, laid * 3.1 + seed, { pillow: 0.01, chamfer: 0.01, jag: 0.008 });
          B.put(KIND.stone, pg, { matrix: M(Math.sin(ap) * rp, y + h * (0.3 + 0.4 * R()), Math.cos(ap) * rp, ap, 0, (R() - 0.5) * 0.6), surf: 'bisque', tone: PAL.basalt[2], wear: 0.4, colorFn: stoneShade(laid * 2 + seed, tone * 0.9) });
          pg.dispose();
        }
        s += (L + j) / r;
      }
    }
    y += h + (R() - 0.5) * 0.012;
    course++;
  }
  return laid;
}

/** A plain lathe band (r, y) -> (r, y) as a tube wall, with a kind and tone. */
function band(B, kind, { r0, y0, r1, y1, a0 = 0, a1 = Math.PI * 2, seg = 48, tone, surf = 'bisque', inward = false, colorFn = null }) {
  const pts = inward ? [new THREE.Vector2(r1, y1), new THREE.Vector2(r0, y0)] : [new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)];
  const g = new THREE.LatheGeometry(pts, seg, a0, a1 - a0);
  B.put(kind, g, { surf, tone, wear: 0.2, colorFn });
  g.dispose();
}

/* ------------------------------------------------------------------ the roof */
const ROOF = { y0: HUT.wall - 0.06, topY: HUT.wall + HUT.roofH - 0.12, collarR: 0.36, sod: 0.17, course: 0.32 };
/** The sod's outer surface at (slope fraction t from the eave 0 to the collar 1, angle a): radius and height. */
function sodAt(t, a, lumps = true) {
  const r = HUT.eaveR + (ROOF.collarR - HUT.eaveR) * t;
  let y = ROOF.y0 + ROOF.sod + (ROOF.topY - ROOF.y0) * t;
  // the courses of cut turf: each course's lower edge laps over the one below (a lip), then it thins upward
  const sl = Math.hypot(HUT.eaveR - ROOF.collarR, ROOF.topY - ROOF.y0);
  const s = (t * sl) / ROOF.course + 0.28 * Math.sin(a * 3 + t * 3) + 0.12 * Math.sin(a * 11 + 1.7);
  const f = s - Math.floor(s);
  let out = 0.026 * Math.pow(1 - f, 2.2) - 0.007;
  if (lumps) out += 0.075 * (fbm3(Math.sin(a) * 2.2, t * 4.1, Math.cos(a) * 2.2, 3) - 0.5) + 0.02 * (vnoise3(Math.sin(a) * 9, t * 14, Math.cos(a) * 9) - 0.5);
  // the eave rolls over at the very edge
  if (t < 0.03) out -= 0.03 * (1 - t / 0.03);
  const nr = (ROOF.topY - ROOF.y0) / sl, ny = (HUT.eaveR - ROOF.collarR) / sl;   // the slope's outward normal (r, y)
  return { r: r + out * nr, y: y + out * ny, crease: f };
}

/** The roof's underside (the felt over the rafters) at radius r: the sod's pitch, from the eave inward. */
const underY = (r) => ROOF.y0 + (HUT.eaveR - r) * (ROOF.topY - ROOF.y0) / (HUT.eaveR - ROOF.collarR);

function sodRoof(B, R) {
  const NS = 56, NT = 44;
  const pos = [], col = [];
  const grass = (a, t, crease) => {
    const n1 = fbm3(Math.sin(a) * 3.1 + 11, t * 5.3, Math.cos(a) * 3.1, 3), n2 = vnoise3(Math.sin(a) * 17, t * 31, Math.cos(a) * 17);
    const dry = Math.max(0, n1 - 0.56) * 2.6;
    const c = new THREE.Color(PAL.sod[1]).lerp(new THREE.Color(PAL.sod[4]), Math.min(1, dry)).lerp(new THREE.Color(PAL.sod[3]), Math.max(0, 0.5 - n1) * 0.9);
    let k = 0.82 + 0.3 * n2;
    if (crease > 0.86) k *= 0.8;           // the shadow under each course's lip
    if (t > 0.9) k *= 0.9;                  // smoke-darkened at the collar
    return c.multiplyScalar(k);
  };
  const P = [];
  for (let j = 0; j <= NT; j++) {
    const t = j / NT, row = [];
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2, s = sodAt(t, i === NS ? 0 : a);
      row.push({ x: Math.sin(a) * s.r, y: s.y, z: Math.cos(a) * s.r, c: grass(a, t, s.crease) });
    }
    P.push(row);
  }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NS; i++) {
    const A = P[j][i], Bq = P[j][i + 1], C = P[j + 1][i + 1], D = P[j + 1][i];
    for (const v of [A, Bq, C, A, C, D]) { pos.push(v.x, v.y, v.z); col.push(v.c.r, v.c.g, v.c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // per-vertex colour: Bucket.add paints one tone x k, so add white and multiply the grass in after
  const n0 = B.pos.length / 3;
  B.put(KIND.sod, g, { surf: 'rubber', tone: 0xffffff, wear: 0 , colorFn: () => 1 });
  for (let i = 0; i < col.length / 3; i++) { B.col[(n0 + i) * 3] = col[i * 3]; B.col[(n0 + i) * 3 + 1] = col[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = col[i * 3 + 2]; }
  g.dispose();
  // the sod's cut edge at the eave: dark earth with roots, from the sod's top down to the felt
  const e0 = sodAt(0, 0, false);
  band(B, KIND.earth, { r0: HUT.eaveR - 0.01, y0: ROOF.y0 - 0.02, r1: e0.r - 0.01, y1: e0.y - 0.01, seg: 56, tone: PAL.earth, surf: 'rubber',
    colorFn: (p, n, k) => k * (0.75 + 0.5 * vnoise3(p.x * 9, p.y * 30, p.z * 9)) });
  // the underside of the eave (seen from below): the felt underlay, on the roof's own pitch from the eave in to the wall
  band(B, KIND.felt, { r0: HUT.rTop - 0.05, y0: underY(HUT.rTop - 0.05) - 0.01, r1: HUT.eaveR, y1: ROOF.y0 - 0.01, seg: 40, tone: PAL.feltDk, surf: 'rubber' });
  // the wall-head: turf packed on the wall's top up to the roof's underside, so the roof sits on the wall
  band(B, KIND.sod, { r0: HUT.rTop + 0.03, y0: HUT.wall - 0.04, r1: HUT.rTop - 0.03, y1: underY(HUT.rTop - 0.03) + 0.02, seg: 40, tone: 0x3d4a2a, surf: 'rubber',
    colorFn: (p, n, k) => k * (0.7 + 0.5 * vnoise3(p.x * 7, p.y * 7, p.z * 7)) });
  // the felt's frayed edge hanging below the sod: a band of tabs
  const tabs = [];
  const NTAB = 110;
  for (let i = 0; i < NTAB; i++) {
    const a0 = (i / NTAB) * Math.PI * 2, a1 = ((i + 1) / NTAB) * Math.PI * 2;
    const d0 = 0.025 + 0.05 * hash01(i, 3.3), d1 = 0.025 + 0.05 * hash01(i + 1, 3.3);   // a ragged hem, shared at each seam
    const r = HUT.eaveR + 0.008, y = ROOF.y0 - 0.005;
    const p0 = [Math.sin(a0) * r, y, Math.cos(a0) * r], p1 = [Math.sin(a1) * r, y, Math.cos(a1) * r];
    const q0 = [Math.sin(a0) * (r - 0.01), y - d0, Math.cos(a0) * (r - 0.01)], q1 = [Math.sin(a1) * (r - 0.01), y - d1, Math.cos(a1) * (r - 0.01)];
    tabs.push(...p0, ...q0, ...q1, ...p0, ...q1, ...p1);
  }
  const tg = twoSided(tabs);
  B.put(KIND.felt, tg, { surf: 'rubber', tone: PAL.feltDk, wear: 0.2, colorFn: (p, n, k) => k * (0.85 + 0.3 * hash01(p.x * 13, p.z * 13)) });
  tg.dispose();
  // the rafters under the eave: 20 laurel poles along the felt's underside from the wall out to the eave
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * Math.PI * 2 + 0.03 * (R() - 0.5);
    const r0 = HUT.rTop - 0.1, r1 = HUT.eaveR - 0.08 - 0.06 * R();
    rod(B, KIND.timber, new THREE.Vector3(Math.sin(a) * r0, underY(r0) - 0.055, Math.cos(a) * r0), new THREE.Vector3(Math.sin(a) * r1, underY(r1) - 0.05, Math.cos(a) * r1), 0.048, 0.042,
      { surf: 'bisque', tone: R() < 0.5 ? PAL.laurel : PAL.laurelSilver, wear: 0.6, sides: 6 });
  }
  // the wall plate: a laurel ring on the wall top under the rafters
  {
    const g3 = new THREE.TorusGeometry(HUT.rTop - 0.2, 0.07, 5, 40);
    g3.rotateX(Math.PI / 2);
    B.put(KIND.timber, g3, { matrix: M(0, underY(HUT.rTop - 0.2) - 0.08, 0), surf: 'bisque', tone: PAL.laurelDk, wear: 0.4 });
    g3.dispose();
  }
  // the smoke hole's collar: a ring of stones, dark inside
  {
    const top = sodAt(1, 0, false);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rc = ROOF.collarR + 0.03;
      const sg = stoneGeo(0.24, 0.17 + 0.05 * R(), 0.16, i * 5.7 + 91, { pillow: 0.02, chamfer: 0.02, jag: 0.015 });
      B.put(KIND.stone, sg, { matrix: M(Math.sin(a) * rc, top.y + 0.04, Math.cos(a) * rc, a, 0.15, (R() - 0.5) * 0.2), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.6, colorFn: stoneShade(i + 300, 0.78) });
      sg.dispose();
    }
    const d = new THREE.CircleGeometry(ROOF.collarR - 0.02, 12);
    d.rotateX(-Math.PI / 2);
    B.put(KIND.dark, d, { matrix: M(0, top.y + 0.06, 0), surf: 'rubber', tone: PAL.dark, wear: 0 });
    d.dispose();
  }
  // grass: a fringe at the eave and tufts over the slope, two-sided blades
  const blades = [];
  const blade = (x, y, z, nx, ny, nz, len, w, lean) => {
    // a blade rising along the surface normal, leaning outward/down by `lean`, w wide at its root
    const tx = -nz, tz = nx;                     // tangent round the roof
    const tl = Math.hypot(tx, tz) || 1;
    const ux = nx * (1 - lean), uy = ny * (1 - lean) + (lean > 0.5 ? -0.3 : 0.4), uz = nz * (1 - lean);
    const ul = Math.hypot(ux, uy, uz) || 1;
    blades.push(x - (tx / tl) * w, y, z - (tz / tl) * w, x + (tx / tl) * w, y, z + (tz / tl) * w,
      x + (ux / ul) * len + (R() - 0.5) * 0.04, y + (uy / ul) * len, z + (uz / ul) * len + (R() - 0.5) * 0.04);
  };
  const sl = Math.hypot(HUT.eaveR - ROOF.collarR, ROOF.topY - ROOF.y0);
  const nr = (ROOF.topY - ROOF.y0) / sl, ny0 = (HUT.eaveR - ROOF.collarR) / sl;
  for (let i = 0; i < 270; i++) {
    const a = (i / 270) * Math.PI * 2 + 0.01 * R(), s = sodAt(0.015, a);
    const nx = Math.sin(a) * nr, nz = Math.cos(a) * nr;
    blade(Math.sin(a) * (s.r - 0.02), s.y - 0.02, Math.cos(a) * (s.r - 0.02), nx * 1.6, ny0 * 0.6, nz * 1.6, 0.1 + 0.16 * R(), 0.012, R() < 0.55 ? 0.7 : 0.2);
  }
  for (let i = 0; i < 340; i++) {
    const a = R() * Math.PI * 2, t = Math.pow(R(), 1.3) * 0.86, s = sodAt(t, a);
    if (fbm3(Math.sin(a) * 3, t * 6, Math.cos(a) * 3, 2) < 0.42) continue;   // tufts gather in patches
    const nx = Math.sin(a) * nr, nz = Math.cos(a) * nr;
    for (let k = 0; k < 3; k++) {
      const da = (R() - 0.5) * 0.05;
      blade(Math.sin(a + da) * s.r, s.y - 0.01, Math.cos(a + da) * s.r, nx + (R() - 0.5) * 0.6, ny0 + 0.4, nz + (R() - 0.5) * 0.6, 0.07 + 0.11 * R(), 0.01, 0.1);
    }
  }
  const bg = twoSided(blades);
  const n0b = B.pos.length / 3;
  B.put(KIND.sod, bg, { surf: 'rubber', tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = n0b; i < B.pos.length / 3; i++) {
    const h = hash01(B.pos[i * 3] * 7, B.pos[i * 3 + 1] * 7, B.pos[i * 3 + 2] * 7);
    const c = new THREE.Color(h < 0.18 ? PAL.sod[4] : h < 0.6 ? PAL.sod[2] : PAL.sod[0]);
    B.col[i * 3] = c.r; B.col[i * 3 + 1] = c.g; B.col[i * 3 + 2] = c.b;
  }
  bg.dispose();
  // eight hemp ropes over the sod from the collar to the eave, each with a hanging stone weight
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.25) / 8) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.28) continue;   // none down over the door
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = 1 - k / 12, s = sodAt(t, a);
      pts.push(new THREE.Vector3(Math.sin(a) * (s.r + 0.03), s.y + 0.03, Math.cos(a) * (s.r + 0.03)));
    }
    const e = sodAt(0, a, false);
    const er = HUT.eaveR + 0.06;
    pts.push(new THREE.Vector3(Math.sin(a) * er, e.y - 0.06, Math.cos(a) * er));
    pts.push(new THREE.Vector3(Math.sin(a) * er, e.y - 0.42 - 0.1 * R(), Math.cos(a) * er));
    const g4 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.017, 4, false);
    B.put(KIND.rope, g4, { surf: 'rubber', tone: PAL.rope, wear: 0.3 });
    g4.dispose();
    const last = pts[pts.length - 1];
    const wg = stoneGeo(0.16, 0.2, 0.14, i * 13.3 + 7, { pillow: 0.03, chamfer: 0.03, jag: 0.02 });
    B.put(KIND.stone, wg, { matrix: M(last.x, last.y - 0.1, last.z, a, 0, 0.1), surf: 'bisque', tone: PAL.basalt[(i + 2) % PAL.basalt.length], wear: 0.5, colorFn: stoneShade(i + 500) });
    wg.dispose();
  }
}

/* ------------------------------------------------------------------ the door */
function door(B, R) {
  const { half, h } = HUT.door;
  const rO = HUT.r + 0.02, rI = HUT.r - HUT.thick;
  // the jambs: tall dressed stones up each side, through the wall's thickness
  for (const side of [-1, 1]) {
    let y = 0;
    let n = 0;
    while (y < h - 0.05) {
      const sh = Math.min(h - y, 0.32 + 0.12 * R());
      const x = side * (half + 0.13);
      // the stone's face is the reveal: its length runs through the wall, its face turned to the opening
      const g = stoneGeo(HUT.thick + 0.02, sh - 0.02, 0.26, n * 4.1 + side * 7, { pillow: 0.012, chamfer: 0.014, jag: 0.008 });
      g.rotateY(Math.PI / 2);
      B.put(KIND.stone, g, { matrix: M(x, y + sh / 2, (rO + rI) / 2, side > 0 ? Math.PI : 0), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.5, colorFn: stoneShade(n + side * 40, 1.05) });
      g.dispose();
      y += sh; n++;
    }
  }
  // the lintel: two laurel logs across the opening, through the wall
  for (const [dz, rr] of [[rO - 0.12, 0.1], [rI + 0.16, 0.09]]) {
    const g = new THREE.CylinderGeometry(rr, rr * 1.06, half * 2 + 0.75, 8, 1, false);
    g.rotateZ(Math.PI / 2);
    B.put(KIND.timber, g, { matrix: M(0, h + 0.1, dz), surf: 'bisque', tone: PAL.laurelSilver, wear: 0.7,
      colorFn: (p, n, k) => k * (0.8 + 0.35 * vnoise3(p.x * 14, p.y * 2, p.z * 2)) });
    g.dispose();
  }
  // the threshold: a long flat stone, worn
  {
    const g = stoneGeo(half * 2 + 0.3, HUT.thick + 0.3, 0.12, 77, { pillow: 0.008, chamfer: 0.02, jag: 0.01 });
    g.rotateX(-Math.PI / 2);   // its face up
    B.put(KIND.stone, g, { matrix: M(0, 0.02, (rO + rI) / 2 + 0.08), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.3, colorFn: stoneShade(9, 1.1) });
    g.dispose();
  }
  // the felt curtain, hung from the inner lintel: folds, its right third drawn back and tied
  const W = half * 2 + 0.04, H = h - 0.04, NX = 14, NY = 12, zc = rI + 0.24;
  const tris = [];
  const pt = (u, v) => {
    // u 0..1 across, v 0..1 down; the drawn-back side (u > 0.62) gathers toward the jamb and up
    const drawn = Math.max(0, (u - 0.62) / 0.38);
    const x = -W / 2 + W * (u < 0.62 ? u : 0.62 + (u - 0.62) * (0.35 + 0.65 * (1 - v * 0.9)));
    const fold = 0.035 * Math.sin(u * 22 + v * 0.8) * (0.5 + 0.5 * v) + drawn * 0.05 * Math.sin(u * 40);
    const y = h - 0.02 - H * v * (1 - drawn * 0.15);
    return [x, y, zc + fold + 0.02 * v];
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = pt(i / NX, j / NY), b = pt((i + 1) / NX, j / NY), c = pt((i + 1) / NX, (j + 1) / NY), d = pt(i / NX, (j + 1) / NY);
    tris.push(...a, ...d, ...c, ...a, ...c, ...b);
  }
  const cg = twoSided(tris);
  B.put(KIND.felt, cg, { surf: 'rubber', tone: PAL.felt, wear: 0.3, colorFn: (p, n, k) => k * (0.86 + 0.22 * vnoise3(p.x * 6, p.y * 6, p.z * 6)) * (p.y < 0.2 ? 0.8 : 1) });
  cg.dispose();
  // its hem: a gold-ochre band with dark graduated ticks (long every fifth)
  {
    const y = h - 0.04 - H + 0.06;
    const g = new THREE.BoxGeometry(W * 0.62, 0.05, 0.012);
    B.put(KIND.felt, g, { matrix: M(-W / 2 + W * 0.31, y, zc + 0.045), surf: 'rubber', tone: PAL.ochre, wear: 0.2 });
    g.dispose();
    for (let i = 0; i < 16; i++) {
      const tl = i % 5 === 0 ? 0.045 : 0.025;
      const tg = new THREE.BoxGeometry(0.008, tl, 0.006);
      B.put(KIND.ink, tg, { matrix: M(-W / 2 + 0.03 + i * (W * 0.6 / 16), y + 0.02 + tl / 2, zc + 0.052), surf: 'rubber', tone: PAL.ochre, wear: 0 , colorFn: () => 0.45 });
      tg.dispose();
    }
    // the tie that holds the drawn side
    const tie = new THREE.TorusGeometry(0.05, 0.012, 4, 10);
    B.put(KIND.rope, tie, { matrix: M(W / 2 - 0.12, h * 0.48, zc + 0.04, 0, 0, 0), surf: 'rubber', tone: PAL.rope, wear: 0.2 });
    tie.dispose();
  }
}

/* ------------------------------------------------------------------ the fog-net frame */
function netFrame(B, R) {
  const N = HUT.net;
  const m0 = M(N.x, 0, N.z, N.yaw);
  const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m0);
  const pole = (a, b, r0, r1, tone) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, 7, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const mm = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    B.put(KIND.timber, g, { matrix: mm, surf: 'bisque', tone, wear: 0.6, colorFn: (p, n, k) => k * (0.8 + 0.3 * vnoise3(p.x * 3, p.y * 18, p.z * 3)) });
    g.dispose();
  };
  const top = N.y0 + N.h + 0.25;
  // two poles set into the ground (they run 1.6 m down: the ground under the frame is not the hut's floor)
  pole(at(-N.w / 2 - 0.1, -1.6, 0), at(-N.w / 2 - 0.1, top + 0.3, 0), 0.075, 0.06, PAL.laurelSilver);
  pole(at(N.w / 2 + 0.1, -1.6, 0), at(N.w / 2 + 0.1, top + 0.22, 0), 0.075, 0.06, PAL.laurel);
  // the top and bottom bars, lashed on
  pole(at(-N.w / 2 - 0.3, top, 0.07), at(N.w / 2 + 0.3, top - 0.04, 0.07), 0.045, 0.045, PAL.laurel);
  pole(at(-N.w / 2 - 0.2, N.y0 - 0.05, 0.07), at(N.w / 2 + 0.2, N.y0 - 0.07, 0.07), 0.04, 0.04, PAL.laurelDk);
  for (const [x, y] of [[-N.w / 2 - 0.1, top], [N.w / 2 + 0.1, top - 0.04], [-N.w / 2 - 0.1, N.y0 - 0.05], [N.w / 2 + 0.1, N.y0 - 0.07]]) {
    const g = new THREE.TorusGeometry(0.075, 0.016, 4, 10);
    g.rotateY(Math.PI / 2);
    B.put(KIND.rope, g, { matrix: m0.clone().multiply(M(x, y, 0.035)), surf: 'rubber', tone: PAL.rope, wear: 0.3 });
    g.dispose();
  }
  // the net: fine cords on a 0.1 m mesh, bowed downwind (local +z) by the trade wind
  const tris = [];
  const y0 = N.y0, y1 = top - 0.05, x0 = -N.w / 2, x1 = N.w / 2;
  const bow = (x, y) => 0.16 * Math.sin(Math.PI * (x - x0) / (x1 - x0)) * Math.sin(Math.PI * (y - y0) / (y1 - y0));
  const strand = (ax, ay, bx, by, w, n) => {
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const p0 = [ax + (bx - ax) * t0, ay + (by - ay) * t0], p1 = [ax + (bx - ax) * t1, ay + (by - ay) * t1];
      const vert = Math.abs(bx - ax) < 1e-6;
      const ox = vert ? w : 0, oy = vert ? 0 : w;
      const A = at(p0[0] - ox, p0[1] - oy, bow(p0[0], p0[1])), Bv = at(p0[0] + ox, p0[1] + oy, bow(p0[0], p0[1]));
      const C = at(p1[0] + ox, p1[1] + oy, bow(p1[0], p1[1])), D = at(p1[0] - ox, p1[1] - oy, bow(p1[0], p1[1]));
      tris.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z);
    }
  };
  for (let x = x0 + 0.05; x < x1; x += 0.1) strand(x, y0, x, y1, 0.005, 4);
  for (let y = y0 + 0.05; y < y1; y += 0.1) strand(x0, y, x1, y, 0.005, 6);
  const ng = twoSided(tris);
  B.put(KIND.rope, ng, { surf: 'rubber', tone: PAL.net, wear: 0, colorFn: (p, n, k) => 0.95 });
  ng.dispose();
  // two guy ropes back to pegs, downwind
  for (const sx of [-1, 1]) {
    const a = at(sx * (N.w / 2 + 0.1), top + 0.1, 0), b = at(sx * (N.w / 2 + 0.6), -0.3, 1.9);
    cable(B, [a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.08, 0)), b], 0.012, { segs: 8, radial: 4, surf: 'rubber', tone: PAL.rope, wear: 0.2 });
    // cable() is hs.mjs's: it adds through Bucket.add, so mark its vertices here
    while (B.labels.length < B.pos.length / 3) { const i = B.labels.length; B.labels.push(KIND.rope); B.uv[i * 2 + 1] = Math.min(1, Math.max(0, (B.pos[i * 3 + 1] + 4) / 40)); }
    const peg = new THREE.CylinderGeometry(0.03, 0.015, 0.5, 5);
    B.put(KIND.timber, peg, { matrix: M(b.x, b.y - 0.05, b.z, 0, 0.3, 0), surf: 'bisque', tone: PAL.laurelDk, wear: 0.4 });
    peg.dispose();
  }
  // the gutter: a split laurel log under the net, falling to a clay jar at its low end
  {
    const ga = at(x0 - 0.2, y0 - 0.32, 0.18), gb = at(x1 + 0.35, y0 - 0.48, 0.18);
    const d = new THREE.Vector3().subVectors(gb, ga), L = d.length();
    const g = new THREE.CylinderGeometry(0.09, 0.09, L, 10, 1, true, Math.PI / 2, Math.PI);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const mm = new THREE.Matrix4().compose(ga.clone().add(gb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    B.put(KIND.timber, g, { matrix: mm, surf: 'bisque', tone: PAL.laurel, wear: 0.5 });
    g.dispose();
    for (const s of [0.25, 0.75]) {
      const p = ga.clone().lerp(gb, s);
      pole(new THREE.Vector3(p.x, -1.4, p.z), new THREE.Vector3(p.x, p.y - 0.06, p.z), 0.03, 0.03, PAL.laurelDk);
    }
    jar(B, gb.x + 0.1, gb.y - 0.62, gb.z + 0.05, 0.62);
  }
}

/** A clay water jar (a lathe), its foot at (x, y, z). */
function jar(B, x, y, z, s = 1) {
  const prof = [[0.0, 0], [0.16, 0.02], [0.24, 0.18], [0.27, 0.36], [0.22, 0.56], [0.12, 0.66], [0.1, 0.72], [0.14, 0.76], [0.12, 0.78], [0.0, 0.76]]
    .map(([r, h]) => new THREE.Vector2(r * s, h * s));
  const g = new THREE.LatheGeometry(prof, 14);
  B.put(KIND.earth, g, { matrix: M(x, y, z), surf: 'bisque', tone: PAL.clay, wear: 0.5, colorFn: (p, n, k) => k * (0.85 + 0.25 * vnoise3(p.x * 8, p.y * 8, p.z * 8)) * (p.y - y < 0.12 * s ? 0.75 : 1) });
  g.dispose();
}

/* ------------------------------------------------------------------ props by the door */
function props(B, R) {
  // a stone bench to the left of the door (seen from outside): a slab on two blocks
  const a = 0.62, r = HUT.r + 0.42;
  const bx = Math.sin(a) * r, bz = Math.cos(a) * r;
  for (const d of [-0.42, 0.42]) {
    const g = stoneGeo(0.26, 0.38, 0.3, d * 10 + 3, { pillow: 0.02, chamfer: 0.02, jag: 0.015 });
    B.put(KIND.stone, g, { matrix: M(bx + Math.cos(a) * d, 0.17, bz - Math.sin(a) * d, a), surf: 'bisque', tone: PAL.basalt[1], wear: 0.5, colorFn: stoneShade(d * 10 + 8) });
    g.dispose();
  }
  {
    const g = stoneGeo(1.2, 0.4, 0.1, 41, { pillow: 0.01, chamfer: 0.02, jag: 0.01 });
    g.rotateX(-Math.PI / 2);   // the slab lies with its face up
    B.put(KIND.stone, g, { matrix: M(bx, 0.42, bz, a), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.4, colorFn: stoneShade(41, 1.05) });
    g.dispose();
  }
  // a water jar to the right of the door
  jar(B, Math.sin(-0.5) * (HUT.r + 0.35), 0.0, Math.cos(-0.5) * (HUT.r + 0.35), 0.9);
  // a stack of split laurel billets against the wall, left of the net
  const sa = -1.55, sr = HUT.r + 0.3;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const g = new THREE.CylinderGeometry(0.07, 0.075, 0.62, 6, 1, false, 0, Math.PI * (1.2 + 0.6 * R()));
    g.rotateX(Math.PI / 2);
    const off = (i - (3 - row) / 2) * 0.15;
    B.put(KIND.timber, g, { matrix: M(Math.sin(sa) * sr + Math.cos(sa) * off, 0.08 + row * 0.13, Math.cos(sa) * sr - Math.sin(sa) * off, sa, 0, R() * 3), surf: 'bisque', tone: R() < 0.5 ? PAL.laurel : PAL.laurelSilver, wear: 0.6 });
    g.dispose();
  }
}

/* ------------------------------------------------------------------ the hut */
export function buildHut() {
  const R = rng(4127);
  const B = new KitBucket('hut');
  const doorHalf = (HUT.door.half + 0.27) / HUT.r;   // the opening and its jambs, in angle
  // the wall: coursed drystone, open at the door below the lintel
  const laidWall = drystoneRing(B, R, {
    y0: 0, y1: HUT.wall, rAt: rWall, depth: 0.34, len: [0.3, 0.68], courseH: [0.2, 0.3], seed: 11,
    open: (y) => (y < HUT.door.h + 0.2 ? [-doorHalf, doorHalf] : null),
  });
  // the dark core behind the stones (the joints read deep and black), and the dark inside seen through the door
  band(B, KIND.dark, { r0: HUT.r - 0.15, y0: -0.05, r1: HUT.rTop - 0.15, y1: HUT.wall - 0.02, a0: doorHalf, a1: Math.PI * 2 - doorHalf, seg: 40, tone: PAL.core, surf: 'rubber' });
  band(B, KIND.dark, { r0: HUT.r - 0.15, y0: HUT.door.h + 0.2, r1: HUT.rTop - 0.15, y1: HUT.wall - 0.02, a0: -doorHalf, a1: doorHalf, seg: 6, tone: PAL.core, surf: 'rubber' });
  band(B, KIND.dark, { r0: HUT.r - HUT.thick, y0: 0, r1: HUT.rTop - HUT.thick, y1: HUT.wall + 0.6, seg: 32, tone: PAL.dark, surf: 'rubber', inward: true });
  {
    const f = new THREE.CircleGeometry(HUT.r - HUT.thick + 0.02, 24);
    f.rotateX(-Math.PI / 2);
    B.put(KIND.dark, f, { matrix: M(0, 0.01, 0), surf: 'rubber', tone: PAL.earthDk, wear: 0 });
    f.dispose();
    // the roof's underside seen from inside: a dark ceiling over the room, facing down
    const c = new THREE.CircleGeometry(HUT.rTop - HUT.thick + 0.08, 24);
    c.rotateX(Math.PI / 2);
    B.put(KIND.dark, c, { matrix: M(0, HUT.wall - 0.08, 0), surf: 'rubber', tone: PAL.dark, wear: 0 });
    c.dispose();
  }
  door(B, R);
  // the terrace: a drystone ring wall from its foot to the floor, flagged on top between the hut and its edge
  const T = HUT.terrace;
  const laidTerrace = drystoneRing(B, R, { y0: -0.92, y1: -0.02, rAt: () => T.r, depth: 0.36, len: [0.4, 0.82], courseH: [0.22, 0.32], seed: 23, tone: 0.92 })
    + drystoneRing(B, R, { y0: T.foot, y1: -0.92, rAt: () => T.r - 0.02, depth: 0.4, len: [0.75, 1.15], courseH: [0.36, 0.5], seed: 29, tone: 0.82 });
  band(B, KIND.dark, { r0: T.r - 0.18, y0: T.foot, r1: T.r - 0.18, y1: -0.04, seg: 40, tone: PAL.core, surf: 'rubber' });
  // the terrace's top: an earth ring with flat flags laid on it, moss between
  {
    const g = new THREE.RingGeometry(HUT.r - 0.05, T.r + 0.02, 48, 2);
    g.rotateX(-Math.PI / 2);
    B.put(KIND.sod, g, { matrix: M(0, -0.025, 0), surf: 'rubber', tone: 0x3f4f27, wear: 0, colorFn: (p, n, k) => 0.7 + 0.4 * vnoise3(p.x * 5, 0, p.z * 5) });
    g.dispose();
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.05 * (R() - 0.5);
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.16) continue;   // the threshold's place
      const rr = (HUT.r + T.r) / 2 + (R() - 0.5) * 0.12;
      const fg = stoneGeo(0.6 + 0.12 * R(), 0.7 + 0.1 * R(), 0.07, i * 2.9 + 51, { pillow: 0.006, chamfer: 0.02, jag: 0.02 });
      fg.rotateX(-Math.PI / 2);
      B.put(KIND.stone, fg, { matrix: M(Math.sin(a) * rr, -0.005 + 0.01 * R(), Math.cos(a) * rr, a + (R() - 0.5) * 0.2), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.3, colorFn: stoneShade(i + 700, 1.0) });
      fg.dispose();
    }
  }
  sodRoof(B, R);
  netFrame(B, R);
  props(B, R);
  if (B.labels.length !== B.pos.length / 3) throw new Error(`hut: ${B.labels.length} kind bytes for ${B.pos.length / 3} vertices`);
  return { bucket: B, stones: laidWall + laidTerrace };
}

/* ------------------------------------------------------------------ write */
export async function build({ out = ROOT } = {}) {
  const { bucket, stones } = buildHut();
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([{ bucket, material: { name: 'CAL.mistfold-kit' } }], {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'hut', stones, kinds: KIND, hOffset: 4, hRange: 40, budget: HUT_BUDGET } },
  });
  return { file, stones, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`hut: ${r.tris} triangles, ${r.verts} vertices, ${r.stones} stones, ${r.meshes} mesh, ${r.materials} material, ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
}
