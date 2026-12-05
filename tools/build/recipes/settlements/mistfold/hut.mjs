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
const ROOF = { y0: HUT.wall - 0.06, topY: HUT.wall + HUT.roofH - 0.12, collarR: 0.36, sod: 0.2 };
const ROOF_SL = Math.hypot(HUT.eaveR - ROOF.collarR, ROOF.topY - ROOF.y0);
/**
 * The sod's outer surface at (slope fraction t from the eave 0 to the collar 1, angle a): radius, height and how
 * proud of the mean it stands (`lump`, for the colour). A low dome, not a cone: cut turf laid thick over the shoulder,
 * in big lumps (five to seven round the roof, so the outline against the sky is lumpy), smaller ones on those, and no
 * regular courses (they read as drawn stripes).
 */
function sodAt(t, a, lumps = true) {
  const r = HUT.eaveR + (ROOF.collarR - HUT.eaveR) * t;
  const dome = 1 - Math.pow(1 - t, 1.45);
  const y = ROOF.y0 + ROOF.sod + (ROOF.topY - ROOF.y0) * dome;
  let lump = 0;
  if (lumps) {
    const ca = Math.cos(a), sa = Math.sin(a);
    lump = 0.34 * (fbm3(sa * 1.7 + 3.1, t * 2.2, ca * 1.7 - 1.3, 3) - 0.5) + 0.09 * (fbm3(sa * 5.3, t * 7.1 + 2, ca * 5.3, 2) - 0.5)
      + 0.022 * (vnoise3(sa * 16, t * 22, ca * 16) - 0.5);
    lump *= 1 - Math.pow(t, 5);                 // the collar sits on a flat ring
  }
  // the outward normal of the dome's profile (r, y)
  const dy = (ROOF.topY - ROOF.y0) * 1.45 * Math.pow(Math.max(1e-3, 1 - t), 0.45), dr = HUT.eaveR - ROOF.collarR;
  const nl = Math.hypot(dy, dr);
  return { r: r + lump * (dy / nl), y: y + lump * (dr / nl), lump };
}

/** The roof's underside (the felt over the rafters) at radius r: a straight pitch from the eave in to the wall. */
const underY = (r) => ROOF.y0 + (HUT.eaveR - r) * (ROOF.topY - ROOF.y0) / (HUT.eaveR - ROOF.collarR);

/**
 * The turf's edge at the eave, at angle a: the sod rolls over the eave and hangs down as a thick, lumpy lip of turf
 * (0.24-0.42 m deep, its own depth at every angle), grass on its upper face, cut earth and roots under it, then tucks
 * back in to meet the felt. Points from the top of the edge (k1) down and in (k6); each {r, y, earth} (0 grass, 1 earth).
 */
function lipAt(a) {
  const E = sodAt(0, a);
  const ca = Math.cos(a), sa = Math.sin(a);
  const d = 0.24 + 0.18 * fbm3(sa * 2.4 + 9, 0.5, ca * 2.4, 3) + 0.05 * (vnoise3(sa * 11, 3, ca * 11) - 0.5);
  const b = 0.07 + 0.07 * fbm3(sa * 3.3, 1.7, ca * 3.3 + 4, 2);
  const rIn = HUT.eaveR - 0.32;
  return [
    { r: E.r + 0.55 * b, y: E.y - 0.17 * d, earth: 0 },
    { r: E.r + b, y: E.y - 0.47 * d, earth: 0.25 },
    { r: E.r + 0.8 * b, y: E.y - 0.8 * d, earth: 0.85 },
    { r: E.r + 0.2 * b - 0.03, y: E.y - d, earth: 1 },
    { r: HUT.eaveR - 0.16, y: E.y - d + 0.05, earth: 1 },
    { r: rIn, y: underY(rIn), earth: 1 },
  ];
}

function sodRoof(B, R) {
  const NS = 72, NT = 30;
  const C = (h) => new THREE.Color(h);
  const wet = C(PAL.sod[1]), lush = C(PAL.sod[2]), dry = C(PAL.sod[4]), moss = C(PAL.sod[3]), earth = C(PAL.earth), earthDk = C(PAL.earthDk);
  /** turf colour: a lighter, drier olive on the lumps (they catch the sun and drain), wetter green in the hollows */
  const grass = (a, t, lump) => {
    const sa = Math.sin(a), ca = Math.cos(a);
    // only colour changes the grid can draw smoothly (patches about 0.5 m and up); the fine grain is the shader's (a
    // finer noise here showed as blocky squares)
    const n1 = fbm3(sa * 2.2 + 11, t * 3.6, ca * 2.2, 2), n2 = vnoise3(sa * 5, t * 8, ca * 5);
    const c = lush.clone().lerp(dry, Math.min(1, Math.max(0, 0.4 + lump * 3.2 + (n1 - 0.5) * 1.2)));
    c.lerp(moss, Math.max(0, -lump * 4 - 0.1) * 0.6);
    c.lerp(wet, Math.max(0, 0.42 - n1) * 0.6);
    let k = 0.95 + 0.1 * n2;
    if (t > 0.9) k *= 0.88;                 // smoke-darkened at the collar
    return c.multiplyScalar(k);
  };
  // the sod, one grid from the lip's inner edge under the eave, round the lip, up the dome to the collar
  const rows = [];
  const lips = [];
  for (let i = 0; i <= NS; i++) lips.push(lipAt(i === NS ? 0 : (i / NS) * Math.PI * 2));
  for (let k = 5; k >= 0; k--) {
    const row = [];
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2, p = lips[i][k];
      const g = grass(a, 0, sodAt(0, i === NS ? 0 : a).lump).multiplyScalar(0.82);
      const e = earthDk.clone().lerp(earth, 0.5 + 0.5 * vnoise3(Math.sin(a) * 30, p.y * 25, Math.cos(a) * 30));
      row.push({ x: Math.sin(a) * p.r, y: p.y, z: Math.cos(a) * p.r, c: g.lerp(e, p.earth) });
    }
    rows.push(row);
  }
  for (let j = 0; j <= NT; j++) {
    const t = j / NT, row = [];
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2, s = sodAt(t, i === NS ? 0 : a);
      row.push({ x: Math.sin(a) * s.r, y: s.y, z: Math.cos(a) * s.r, c: grass(a, t, s.lump) });
    }
    rows.push(row);
  }
  // one shared vertex per grid point, so the normals are averaged and the lumps shade smoothly (a flat normal per
  // triangle showed every facet); Bucket.add unrolls the index in order, so the colours follow the same corners
  const pos = [], idx = [], col = [], W = NS + 1;
  for (const row of rows) for (const v of row) pos.push(v.x, v.y, v.z);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < NS; i++) {
    const A = j * W + i, Bq = j * W + i + 1, Cq = (j + 1) * W + i + 1, D = (j + 1) * W + i;
    for (const k of [A, Bq, Cq, A, Cq, D]) { idx.push(k); const v = rows[Math.floor(k / W)][k % W]; col.push(v.c.r, v.c.g, v.c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam at angle 0 is two columns of the same points: give both the same (averaged) normal
  { const nA = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * W, b = j * W + NS; const nx = nA.getX(a) + nA.getX(b), ny = nA.getY(a) + nA.getY(b), nz = nA.getZ(a) + nA.getZ(b), l = Math.hypot(nx, ny, nz) || 1; nA.setXYZ(a, nx / l, ny / l, nz / l); nA.setXYZ(b, nx / l, ny / l, nz / l); } }
  // per-vertex colour: Bucket.add paints one tone x k, so add white and write the turf's colours in after
  const n0 = B.pos.length / 3;
  B.put(KIND.sod, g, { surf: 'rubber', tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = 0; i < col.length / 3; i++) { B.col[(n0 + i) * 3] = col[i * 3]; B.col[(n0 + i) * 3 + 1] = col[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = col[i * 3 + 2]; }
  g.dispose();
  // the underside of the eave (seen from below): the felt underlay, on the roof's own pitch from the lip in to the wall
  band(B, KIND.felt, { r0: HUT.rTop - 0.05, y0: underY(HUT.rTop - 0.05) - 0.01, r1: HUT.eaveR - 0.3, y1: underY(HUT.eaveR - 0.3) - 0.01, seg: 40, tone: PAL.feltDk, surf: 'rubber' });
  // the wall-head: turf packed on the wall's top up to the roof's underside, so the roof sits on the wall
  band(B, KIND.sod, { r0: HUT.rTop + 0.03, y0: HUT.wall - 0.04, r1: HUT.rTop - 0.03, y1: underY(HUT.rTop - 0.03) + 0.02, seg: 40, tone: 0x3d4a2a, surf: 'rubber',
    colorFn: (p, n, k) => k * (0.7 + 0.5 * vnoise3(p.x * 7, p.y * 7, p.z * 7)) });
  // the felt's frayed edge, showing in the gap between the lip and the wall-head: a ragged band of tabs
  {
    const tabs = [], NTAB = 90, r = HUT.eaveR - 0.3;
    for (let i = 0; i < NTAB; i++) {
      const a0 = (i / NTAB) * Math.PI * 2, a1 = ((i + 1) / NTAB) * Math.PI * 2;
      const d0 = 0.03 + 0.06 * hash01(i, 3.3), d1 = 0.03 + 0.06 * hash01(i + 1, 3.3);
      const y = underY(r) - 0.01;
      tabs.push(Math.sin(a0) * r, y, Math.cos(a0) * r, Math.sin(a0) * r, y - d0, Math.cos(a0) * r, Math.sin(a1) * r, y - d1, Math.cos(a1) * r,
        Math.sin(a0) * r, y, Math.cos(a0) * r, Math.sin(a1) * r, y - d1, Math.cos(a1) * r, Math.sin(a1) * r, y, Math.cos(a1) * r);
    }
    const tg = twoSided(tabs);
    B.put(KIND.felt, tg, { surf: 'rubber', tone: PAL.felt, wear: 0.2, colorFn: (p, n, k) => k * (0.85 + 0.3 * hash01(p.x * 13, p.z * 13)) });
    tg.dispose();
  }
  // the rafters under the eave: 20 laurel poles along the felt's underside from the wall out to the lip's inner edge
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * Math.PI * 2 + 0.03 * (R() - 0.5);
    const r0 = HUT.rTop - 0.1, r1 = HUT.eaveR - 0.3 - 0.06 * R();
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
  // grass: a ragged fringe hanging off the lip. No blades on the slope: long thin ones read as pen strokes and short
  // ones as dark spikes; the slope's grass is the shader's grain on the lumps
  const blades = [];
  const blade = (x, y, z, ux, uy, uz, len, w) => {
    const tx = -uz || 1e-3, tz = ux;
    const tl = Math.hypot(tx, tz) || 1, ul = Math.hypot(ux, uy, uz) || 1;
    blades.push(x - (tx / tl) * w, y, z - (tz / tl) * w, x + (tx / tl) * w, y, z + (tz / tl) * w,
      x + (ux / ul) * len + (R() - 0.5) * 0.03, y + (uy / ul) * len, z + (uz / ul) * len + (R() - 0.5) * 0.03);
  };
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2 + 0.012 * R(), L = lipAt(a)[1];
    const sa = Math.sin(a), ca = Math.cos(a);
    blade(sa * (L.r + 0.005), L.y + 0.04, ca * (L.r + 0.005), sa * 0.35, -1, ca * 0.35, 0.08 + 0.12 * R(), 0.022);
  }
  const bg = twoSided(blades);
  const n0b = B.pos.length / 3;
  B.put(KIND.sod, bg, { surf: 'rubber', tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = n0b; i < B.pos.length / 3; i++) {
    const h = hash01(B.pos[i * 3] * 7, B.pos[i * 3 + 1] * 7, B.pos[i * 3 + 2] * 7);
    const c = h < 0.45 ? dry.clone().multiplyScalar(0.95) : lush.clone().multiplyScalar(0.9);
    B.col[i * 3] = c.r; B.col[i * 3 + 1] = c.g; B.col[i * 3 + 2] = c.b;
  }
  bg.dispose();
  // eight hemp ropes over the sod from the collar to the eave and over the lip, each with a hanging stone weight
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.25) / 8) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.28) continue;   // none down over the door
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = 1 - k / 12, s = sodAt(t, a);
      pts.push(new THREE.Vector3(Math.sin(a) * (s.r + 0.03), s.y + 0.03, Math.cos(a) * (s.r + 0.03)));
    }
    const L = lipAt(a);
    for (const p of [L[0], L[1]]) pts.push(new THREE.Vector3(Math.sin(a) * (p.r + 0.035), p.y, Math.cos(a) * (p.r + 0.035)));
    const er = L[1].r + 0.05;
    pts.push(new THREE.Vector3(Math.sin(a) * er, L[3].y - 0.05, Math.cos(a) * er));
    pts.push(new THREE.Vector3(Math.sin(a) * er, L[3].y - 0.32 - 0.1 * R(), Math.cos(a) * er));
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
  // the net: a cloth of fine knitted mesh, bellied unevenly downwind (local +z) by the trade wind, slack at its foot, torn
  // at one upper corner. The geometry is the cloth; the runtime shader cuts its 3.5 cm mesh (kind `net`). Over it, the
  // heavier cords a net is hung by: a selvedge along each bar and a tie down the cloth every 0.75 m. (Coarse strands as
  // geometry read as wire fencing, square or diamond.)
  const tris = [];
  const y0 = N.y0, y1 = top - 0.05, x0 = -N.w / 2, x1 = N.w / 2;
  const bow = (x, y) => {
    const u = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), v = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return (0.13 + 0.1 * vnoise3(x * 1.1, y * 1.3, 4.2)) * Math.sin(Math.PI * u) * Math.pow(Math.sin(Math.PI * v), 0.8) + 0.035 * (vnoise3(x * 3.1, y * 2.7, 9) - 0.5) * Math.sin(Math.PI * u);
  };
  const sag = (x, y) => -0.07 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)))) * Math.pow(1 - Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), 3);
  const torn = (x, y) => ((x - (x1 - 0.5)) / 0.48) ** 2 + ((y - (y1 - 0.38)) / 0.4) ** 2 < 1;
  const CX = 20, CY = 14;
  const cp = (i, j) => { const x = x0 + (x1 - x0) * i / CX, y = y0 + (y1 - y0) * j / CY; return at(x, y + sag(x, y), bow(x, y)); };
  for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) {
    const xm = x0 + (x1 - x0) * (i + 0.5) / CX, ym = y0 + (y1 - y0) * (j + 0.5) / CY;
    if (torn(xm, ym)) continue;
    const A = cp(i, j), Bv = cp(i + 1, j), Cv = cp(i + 1, j + 1), D = cp(i, j + 1);
    tris.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, Cv.x, Cv.y, Cv.z, A.x, A.y, A.z, Cv.x, Cv.y, Cv.z, D.x, D.y, D.z);
  }
  const cloth = twoSided(tris);
  // weathered unevenly: greyer and darker where it stays wet (the foot), paler where the sun bleaches it
  B.put(KIND.net, cloth, { surf: 'rubber', tone: PAL.net, wear: 0, colorFn: (p, n, k) => (0.8 + 0.3 * vnoise3(p.x * 1.7, p.y * 2.3, p.z * 1.7)) * (p.y < N.y0 + 0.4 ? 0.85 : 1) });
  cloth.dispose();
  // the cords: selvedges along both bars, ties down the cloth, and the torn corner's loose flap hanging
  const cords = [];
  const cord = (pts, w) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [px, py] = pts[k], [qx, qy] = pts[k + 1];
      const L = Math.hypot(qx - px, qy - py) || 1, ox = (-(qy - py) / L) * w, oy = ((qx - px) / L) * w;
      const A = at(px - ox, py - oy + sag(px, py), bow(px, py) + 0.004), Bv = at(px + ox, py + oy + sag(px, py), bow(px, py) + 0.004);
      const Cv = at(qx + ox, qy + oy + sag(qx, qy), bow(qx, qy) + 0.004), D = at(qx - ox, qy - oy + sag(qx, qy), bow(qx, qy) + 0.004);
      cords.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, Cv.x, Cv.y, Cv.z, A.x, A.y, A.z, Cv.x, Cv.y, Cv.z, D.x, D.y, D.z);
    }
  };
  for (const y of [y0 + 0.02, y1 - 0.02]) {
    const pts = [];
    for (let i = 0; i <= CX; i++) { const x = x0 + (x1 - x0) * i / CX; if (!torn(x, y)) pts.push([x, y]); else if (pts.length > 1) { cord(pts.splice(0), 0.008); } }
    if (pts.length > 1) cord(pts, 0.008);
  }
  for (let x = x0 + 0.375; x < x1; x += 0.75) {
    const pts = [];
    for (let j = 0; j <= CY; j++) { const y = y0 + (y1 - y0) * j / CY; if (!torn(x, y)) pts.push([x + 0.012 * Math.sin(j * 1.7 + x * 5), y]); }
    cord(pts, 0.006);
  }
  {
    // the flap: a loose tongue of the torn cloth hanging from the tear's lower edge
    const fx = x1 - 0.5, fy = y1 - 0.78, fl = [];
    for (let k = 0; k <= 4; k++) fl.push([fx - 0.18 + 0.36 * (k / 4), fy]);
    const flap = [];
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = fl[k], [bx] = fl[k + 1];
      const A = at(ax, ay + sag(ax, ay), bow(ax, ay)), Bv = at(bx, ay + sag(bx, ay), bow(bx, ay));
      const C = at(bx + 0.02, ay - 0.22 - 0.04 * (k % 2), bow(bx, ay) + 0.06), D = at(ax + 0.02, ay - 0.24 + 0.03 * (k % 2), bow(ax, ay) + 0.06);
      flap.push(A.x, A.y, A.z, D.x, D.y, D.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, Bv.x, Bv.y, Bv.z);
    }
    const fg = twoSided(flap);
    B.put(KIND.net, fg, { surf: 'rubber', tone: PAL.net, wear: 0, colorFn: () => 0.8 });
    fg.dispose();
  }
  const ng = twoSided(cords);
  B.put(KIND.rope, ng, { surf: 'rubber', tone: PAL.rope, wear: 0, colorFn: (p, n, k) => 0.8 + 0.25 * vnoise3(p.x * 3, p.y * 3, p.z * 3) });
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
    y0: 0, y1: HUT.wall, rAt: rWall, depth: 0.34, len: [0.3, 0.68], courseH: [0.2, 0.3], seed: 11, tone: 1.2,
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
  // the terrace: the hut stands on a levelled platform, not on a plinth. At its edge a low kerb of big stones (two
  // courses, 0.5 m), and below the kerb a turf bank sloping down and out into the hillside, so on the low side the hut
  // sits on a green shoulder of ground (a tall round stone base read as a well or a tower)
  const T = HUT.terrace;
  const laidTerrace = drystoneRing(B, R, { y0: -0.5, y1: -0.02, rAt: () => T.r, depth: 0.4, len: [0.55, 0.95], courseH: [0.22, 0.28], seed: 23, tone: 0.95 });
  band(B, KIND.dark, { r0: T.r - 0.18, y0: -0.55, r1: T.r - 0.18, y1: -0.04, seg: 40, tone: PAL.core, surf: 'rubber' });
  {
    const NA = 60, NR = 5, P = [];
    for (let k = 0; k <= NR; k++) {
      const s = k / NR, row = [];
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
        const n = fbm3(sa * 2.1 + 5, s * 2, ca * 2.1, 2) - 0.5;
        // the bank's foot tucks under the kerb (k 0), then falls at about 40 deg to 2.6 m below the floor
        const r = T.r + 0.1 + 2.9 * s + n * 0.35 * s, y = -0.42 - 2.2 * Math.pow(s, 0.9) + n * 0.18 * s;
        row.push([sa * r, y, ca * r]);
      }
      P.push(row);
    }
    const tris = [];
    for (let k = 0; k < NR; k++) for (let i = 0; i < NA; i++) tris.push(...P[k][i], ...P[k + 1][i], ...P[k + 1][i + 1], ...P[k][i], ...P[k + 1][i + 1], ...P[k][i + 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    g.computeVertexNormals();
    B.put(KIND.sod, g, { surf: 'rubber', tone: PAL.sod[0], wear: 0, colorFn: (p, n, k) => 0.8 + 0.35 * fbm3(p.x * 0.9, p.y * 0.9, p.z * 0.9, 2) });
    g.dispose();
  }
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
