/**
 * CALIMA — MISTFOLD'S LIFE: the worn ground and the things people leave about (settlements, Milestone 4 wave 2 look,
 * eye round of Dec 6: "nothing shows people live there: no clutter or paths between huts", "a toy set" at the cistern,
 * "no dung, no trampled mud and no hay" in the fold). Original work.
 *
 * Every piece is built in a local frame on the real ground (the town recipe's ground function), for the town piece
 * (./town.mjs) to merge:
 *   doorApron   the trodden mud in front of a door, dark and bare where feet go, grass coming back at its edge
 *   basket, chopBlock, spade, turfStack   the things by a door
 *   cistern     a round drystone cistern (rough field stones, a coping of worn flags, dark water, a wooden bucket)
 *   hearth      a ring of fire-stones and an ash bed round the Brazier's feet
 *   foldFloor, dung, hayPile   the goat fold's trampled floor, droppings, and a heap of cut hay
 *   lashing     a rope lashing round a post (the fold's gate)
 */
import { THREE, KIND, M, PAL, stoneGeo, flagGeo, stoneShade, rod, vnoise3, fbm3, hash01, twoSided } from './kit.mjs';

const C = (h) => new THREE.Color(h);
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A grid of rows (each a list of { x, y, z, c }) as one smooth piece of `kind`, its own colours kept. Returns triangles. */
export function grid(B, kind, rows, surf = 'rubber') {
  const W = rows[0].length;
  const pos = [], idx = [], col = [];
  for (const row of rows) for (const v of row) pos.push(v.x, v.y, v.z);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = j * W + i + 1, c = (j + 1) * W + i + 1, d = (j + 1) * W + i;
    for (const k of [a, b, c, a, c, d]) { idx.push(k); const v = rows[Math.floor(k / W)][k % W]; col.push(v.c.r, v.c.g, v.c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the grid faces up: if its rows ran the other way round, turn its triangles over
  const n = g.attributes.normal;
  let up = 0;
  for (let i = 0; i < n.count; i++) up += n.getY(i);
  if (up < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    for (let i = 0; i < col.length; i += 9) for (let q = 0; q < 3; q++) { const t = col[i + 3 + q]; col[i + 3 + q] = col[i + 6 + q]; col[i + 6 + q] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  const n0 = B.pos.length / 3;
  B.put(kind, g, { surf, tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = 0; i < col.length / 3; i++) { B.col[(n0 + i) * 3] = col[i * 3]; B.col[(n0 + i) * 3 + 1] = col[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = col[i * 3 + 2]; }
  g.dispose();
  return idx.length / 3;
}

const MUD = C(0x2e2419), MUD_WET = C(0x221b14), DUST = C(0x4e4232), GRASS = C(0x4f6534), GRASS_DK = C(0x3f5229);
// the Cloudline ground's own blockout greens (src/world/island/bake.js): an apron's rim fades into them
const TINT = C(0x3e5b3a), TINT_2 = C(0x56603f);

/**
 * The trodden ground in front of a door: a fan from the wall's foot (radius r0) out to r1, ±spread about the door
 * (local +z), on the ground g(x, z) (local, metres over the frame's origin). Bare dark mud where feet go (a lane
 * straight out of the door, wetter by the wall), dusty where it dries, and grass coming back at the rim (the rim is
 * tucked a few cm into the ground so the drawn ground takes over there).
 */
export function doorApron(B, g, { r0, r1 = r0 + 1.3, spread = 0.85, seed = 0 }) {
  const NA = 8, NR = 4, rows = [];
  for (let j = 0; j <= NR; j++) {
    const v = j / NR, row = [];
    for (let i = 0; i <= NA; i++) {
      const u = i / NA * 2 - 1;
      const a = u * spread * (1 - 0.25 * v) + 0.12 * (vnoise3(seed + j * 0.7, i * 0.9, 3) - 0.5);
      const rr = r0 + (r1 - r0) * v * (0.8 + 0.3 * vnoise3(i * 0.6 + seed, 5.1, j));
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      const n1 = vnoise3(x * 2.1 + seed, 1.7, z * 2.1), n2 = vnoise3(x * 6.3 - seed, 4.4, z * 6.3);
      // worn: the lane out of the door (u near 0) and near the wall; the rim and the far corners grass
      const worn = (1 - smoothstep(0.35, 0.95, Math.abs(u) + 0.25 * (n1 - 0.5))) * (1 - smoothstep(0.55, 1.0, v + 0.2 * (n2 - 0.5)));
      // (first film at 407e0280: a big flat brown fan with a hard edge) the worn part is patchy, and the rim is the
      // ground's own green, so the mud fades into the turf
      const c = TINT.clone().lerp(TINT_2, n2).lerp(DUST, smoothstep(0.15, 0.55, worn + 0.3 * (n1 - 0.5)) * 0.75).lerp(MUD, smoothstep(0.5, 0.9, worn + 0.35 * (n2 - 0.5))).lerp(MUD_WET, (1 - v) * worn * 0.5);
      c.multiplyScalar(0.8 + 0.35 * n2);
      const lift = j === NR || i === 0 || i === NA ? -0.035 : 0.025 - 0.01 * worn;
      row.push({ x, y: g(x, z) + lift, z, c });
    }
    rows.push(row);
  }
  return grid(B, KIND.earth, rows);
}

/** A woven basket (open, straw and laurel withies in bands), its foot at the origin. 72 triangles. */
export function basket(B, R, matrix, s = 1) {
  const prof = [[0.16, 0], [0.21, 0.07], [0.24, 0.3], [0.21, 0.3], [0.0, 0.06]].map(([r, h]) => new THREE.Vector2(r * s, h * s));
  const g = new THREE.LatheGeometry(prof, 9);
  const straw = R() < 0.5 ? 0x8a7a52 : 0x7a6a45;
  B.put(KIND.rope, g, { matrix, surf: 'rubber', tone: straw, wear: 0.4, colorFn: (p, n, k) => k * (0.78 + 0.25 * (Math.sin(p.y * 95) > 0 ? 1 : 0) + 0.12 * vnoise3(p.x * 30, p.y * 30, p.z * 30)) });
  g.dispose();
}

/** A chopping block (a laurel round, its top end grain pale and hacked) with a hand axe in it. ~60 triangles. */
export function chopBlock(B, R, matrix) {
  const g = new THREE.CylinderGeometry(0.21, 0.25, 0.44, 8, 1, false);
  B.put(KIND.timber, g, { matrix: matrix.clone().multiply(M(0, 0.2, 0, R() * 3)), surf: 'bisque', tone: PAL.laurel, wear: 0.6, colorFn: (p, n, k) => k * (n.y > 0.5 ? 1.35 : 0.85 + 0.25 * vnoise3(p.x * 9, p.y * 20, p.z * 9)) });
  g.dispose();
  // the axe: its blade sunk in the block's top, its haft angled up and out
  const head = new THREE.BoxGeometry(0.05, 0.12, 0.16);
  B.put(KIND.bronze, head, { matrix: matrix.clone().multiply(M(0.04, 0.45, 0.02, 0.4, 0, 0.25)), surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3 });
  head.dispose();
  const a = new THREE.Vector3(0.04, 0.48, 0.02).applyMatrix4(matrix), b = new THREE.Vector3(0.34, 0.86, -0.2).applyMatrix4(matrix);
  rod(B, KIND.timber, a, b, 0.018, 0.016, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.5, sides: 5 });
  // chips on the ground round it
  for (let k = 0; k < 3; k++) {
    const c = new THREE.BoxGeometry(0.06 + 0.04 * R(), 0.012, 0.03 + 0.02 * R());
    const ang = R() * Math.PI * 2, d = 0.32 + 0.25 * R();
    B.put(KIND.timber, c, { matrix: matrix.clone().multiply(M(Math.sin(ang) * d, 0.006, Math.cos(ang) * d, R() * 3)), surf: 'bisque', tone: 0x9a8a6c, wear: 0.2 });
    c.dispose();
  }
}

/** A wooden spade leaning on a wall: its blade on the ground at `foot`, its grip against the wall at `top`. ~30 triangles. */
export function spade(B, foot, top) {
  rod(B, KIND.timber, foot.clone().lerp(top, 0.22), top, 0.019, 0.017, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.6, sides: 5 });
  const d = new THREE.Vector3().subVectors(top, foot).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const bl = new THREE.BoxGeometry(0.2, 0.3, 0.025);
  const m = new THREE.Matrix4().compose(foot.clone().lerp(top, 0.1), q, new THREE.Vector3(1, 1, 1));
  B.put(KIND.timber, bl, { matrix: m, surf: 'bisque', tone: PAL.laurel, wear: 0.7, colorFn: (p, n, k) => k * (0.75 + 0.2 * vnoise3(p.x * 20, p.y * 20, p.z * 20)) });
  bl.dispose();
}

/** A stack of cut turves drying (for the roofs), about its middle at the ground. ~110 triangles. */
export function turfStack(B, R, matrix) {
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row > 1 ? 1 : 0); i++) {
    const g = stoneGeo(0.42 + 0.08 * R(), 0.09, 0.3, row * 7 + i * 3.3 + 900, { pillow: 0.02, chamfer: 0.02, jag: 0.02 });
    const x = (i - 1) * 0.38 + (row % 2) * 0.19 + (R() - 0.5) * 0.04;
    const n0 = B.pos.length / 3;
    B.put(KIND.earth, g, { matrix: matrix.clone().multiply(M(x, 0.05 + row * 0.095, (R() - 0.5) * 0.06, (R() - 0.5) * 0.2)), surf: 'rubber', tone: PAL.earth, wear: 0.2 });
    // each turf's grass side up: its top green, its cut sides earth
    for (let q = n0; q < B.pos.length / 3; q++) if (B.nor[q * 3 + 1] > 0.6) { const c = GRASS.clone().lerp(C(PAL.sod[4]), R() * 0.5); B.col[q * 3] = c.r; B.col[q * 3 + 1] = c.g; B.col[q * 3 + 2] = c.b; }
    g.dispose();
  }
}

/**
 * A round drystone cistern about its middle at the ground: its outer face rough field stone (rough 1.8), its head a
 * ring of worn flags, its inside dark and wet down to the water, a wooden bucket on the head. `ring(...)` is
 * ./hut.mjs drystoneRing (passed in, the hut's module imports this one's users). ~1,600 triangles.
 */
export function cistern(B, R, g, ring, { r = 1.05, rise = 0.66 } = {}) {
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; const h = g(Math.sin(a) * r, Math.cos(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const top = hi + rise;
  const keep = (a, ha, yb, yt, rr) => yt > g(Math.sin(a) * (rr + 0.1), Math.cos(a) * (rr + 0.1)) - 0.1;
  const laid = ring(B, R, { y0: lo - 0.3, y1: top - 0.09, rAt: () => r, depth: 0.36, len: [0.36, 0.7], courseH: [0.17, 0.27], seed: 551, tone: 0.95, keep, rough: 1.8 });
  // the head: worn flags laid round on the wall, each over a joint below, some overhanging a little
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.3 * R()) / n) * Math.PI * 2, rc = r - 0.2 + 0.05 * R();
    const fg = flagGeo(0.5 + 0.12 * R(), 0.4 + 0.08 * R(), 0.09, 560 + i * 3.7, { sides: 9 });
    B.put(KIND.flag, fg, { matrix: M(Math.sin(a) * rc, top - 0.03 + 0.02 * R(), Math.cos(a) * rc, a + Math.PI / 2, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.4, colorFn: stoneShade(560 + i, 0.95) });
    fg.dispose();
  }
  // the inside: a dark wet wall from under the head down past the water, and the water
  const inR = r - 0.42;
  const wall = new THREE.LatheGeometry([new THREE.Vector2(inR + 0.03, top - 0.6), new THREE.Vector2(inR, top - 0.05)], 16);
  // a lathe faces out: turn it inside out so its face looks into the cistern
  const p = wall.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) for (let q = 0; q < 3; q++) { const t = p[i + 3 + q]; p[i + 3 + q] = p[i + 6 + q]; p[i + 6 + q] = t; }
  const wn = wall.toNonIndexed(); wall.dispose(); wn.computeVertexNormals();
  B.put(KIND.stone, wn, { surf: 'bisque', tone: PAL.basalt[5], wear: 0.1, colorFn: (pp) => 0.45 + 0.25 * vnoise3(pp.x * 6, pp.y * 6, pp.z * 6) });
  wn.dispose();
  const w = new THREE.CircleGeometry(inR + 0.02, 16);
  w.rotateX(-Math.PI / 2);
  B.put(KIND.water, w, { matrix: M(0, top - 0.42, 0), surf: 'rubber', tone: PAL.water, wear: 0 });
  w.dispose();
  // a wooden bucket on the head, its rope coiled beside it
  {
    const a = 2.2, rc = r - 0.2;
    const bx = Math.sin(a) * rc, bz = Math.cos(a) * rc;
    const prof = [[0, 0.01], [0.12, 0], [0.14, 0.24], [0.125, 0.245], [0.11, 0.03], [0, 0.03]].map(([rr, h]) => new THREE.Vector2(rr, h));
    const bg = new THREE.LatheGeometry(prof, 10);
    B.put(KIND.timber, bg, { matrix: M(bx, top + 0.02, bz), surf: 'bisque', tone: PAL.laurel, wear: 0.5, colorFn: (pp, nn, k) => k * (Math.abs(pp.y - top - 0.07) < 0.015 || Math.abs(pp.y - top - 0.19) < 0.015 ? 0.55 : 0.95) });
    bg.dispose();
    const coil = new THREE.TorusGeometry(0.11, 0.018, 4, 12);
    coil.rotateX(Math.PI / 2);
    B.put(KIND.rope, coil, { matrix: M(Math.sin(a + 0.45) * rc, top + 0.03, Math.cos(a + 0.45) * rc), surf: 'rubber', tone: PAL.rope, wear: 0.3 });
    coil.dispose();
  }
  return { laid, top, lo };
}

/** A kerb of fire-stones and a bed of ash round the Brazier's feet, about the bowl's middle at the ground. ~410 triangles. */
export function hearth(B, R, g, { r = 0.66 } = {}) {
  const NA = 14, NR = 3, rows = [];
  const ash = C(0x6a6660), ashDk = C(0x3b3835), soot = C(0x1d1b19);
  for (let j = 0; j <= NR; j++) {
    const v = j / NR, row = [];
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2, rr = Math.max(0.001, (r - 0.08) * v);
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      const n = vnoise3(x * 7 + 3, 2.2, z * 7);
      const c = soot.clone().lerp(ashDk, smoothstep(0.1, 0.7, v + 0.3 * (n - 0.5))).lerp(ash, smoothstep(0.5, 0.95, v + 0.4 * (n - 0.5)) * 0.7);
      row.push({ x, y: g(x, z) + (j === NR ? -0.02 : 0.025), z, c });
    }
    rows.push(row);
  }
  grid(B, KIND.earth, rows);
  // (first film at 407e0280: ten small faceted stones 0.86 m out read as scattered shards) a close kerb of 12 rounded
  // fire-stones, each a flat slab set on its edge and leaning out, touching its neighbours, blackened on the inside
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.25 * (R() - 0.5)) / n) * Math.PI * 2;
    const L = 0.34 + 0.08 * R(), H = 0.2 + 0.06 * R();
    const fg = flagGeo(L, H, 0.09, 6100 + i * 2.3, { sides: 9 });
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    // the slab stands up (its face toward the bowl), leaning out 0.35 rad, its lower third in the ground
    B.put(KIND.flag, fg, { matrix: M(x, g(x, z) + H * 0.2, z, a, Math.PI / 2 - 0.35), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.3, colorFn: (p, nn, k) => k * (nn.x * -Math.sin(a) + nn.z * -Math.cos(a) > 0.2 ? 0.4 : 0.95) });
    fg.dispose();
  }
}

/**
 * The goat fold's floor inside its wall (radius r, the gate at +z): trampled mud, darker and wetter by the gate and the
 * trough, scuffed paler where the goats lie, a little straw about. ~200 triangles.
 */
export function foldFloor(B, g, r, R = Math.random, gTop = g) {
  /* (M4 w8 eye round: "the fold's floor is one flat, tilted brown plane with a hard shadow wedge") the floor the goats
   * keep: a finer grid with a relief of its own (hoof pocks 3-5 cm deep at about 0.25 m, ruts along the wall where they
   * walk round, a wet low spot at the gate and the trough), mud wet-dark and dry-pale in patches, straw trodden in, and
   * a fringe of grass the goats cannot reach at the wall's foot (tufts of blades). ~380 + ~290 triangles. */
  const NA = 32, NR = 6, rows = [];
  const straw = C(0x8a7d4e), dry = C(0x5a4b38);
  for (let j = 0; j <= NR; j++) {
    const v = j / NR, row = [];
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2, rr = Math.max(0.001, (r - 0.32) * v);
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      const n1 = vnoise3(x * 1.7 + 11, 0.5, z * 1.7), n2 = vnoise3(x * 5.3, 2.5, z * 5.3 + 7), n3 = vnoise3(x * 3.9 + 4, 8.5, z * 3.9);
      const gate = smoothstep(0.4, 1, z / r), trough = smoothstep(0.5, 1, -z / r);
      const wet = Math.max(gate, trough) * 0.8 + smoothstep(0.6, 0.85, n1) * 0.4;
      const rut = smoothstep(0.62, 0.8, v) * (1 - smoothstep(0.86, 1, v));      // the goats' round along the wall
      const c = MUD.clone().lerp(dry, smoothstep(0.35, 0.7, n3) * 0.75 * (1 - wet)).lerp(DUST, smoothstep(0.55, 0.8, n1) * 0.4 * (1 - wet))
        .lerp(MUD_WET, Math.min(1, wet) * 0.85).lerp(straw, smoothstep(0.74, 0.9, n2) * 0.5).lerp(GRASS_DK, smoothstep(0.88, 1, v) * smoothstep(0.45, 0.75, n1) * 0.7);
      c.multiplyScalar(0.78 + 0.34 * n2);
      // the relief: pocks and the rut; the edge row tucked under the grass, the middle a little dished
      const pock = (vnoise3(x * 4.1 + 2, 1.5, z * 4.1) - 0.5) * 0.08 + (n2 - 0.5) * 0.03;
      // (films at 5151c0e6 and 58745dd2: the drawn ground, straight lines between its grid points, stood up to 9 cm over
      // the true ground here and showed through the floor as a green band) the floor is laid on the higher of the two
      // grounds (gTop), at least 1.5 cm over it; the edge row sits on it at the wall's foot, under the grass tufts
      const lift = j === NR ? 0.005 : Math.max(0.015, 0.05 + (j === 0 ? 0 : pock) - 0.03 * rut);
      row.push({ x, y: Math.max(g(x, z), gTop(x, z)) + lift, z, c });
    }
    rows.push(row);
  }
  const t = grid(B, KIND.earth, rows);
  // the grass at the wall's foot inside, and round its foot outside where the goats cannot crop it: tufts of blades
  const tris = [];
  const tuft = (cx, cz, k) => {
    const gy = g(cx, cz) - 0.01;
    for (let b = 0; b < 3; b++) {
      const ang = R() * Math.PI * 2, lean = 0.05 + 0.08 * R(), L = (0.12 + 0.14 * R()) * k, w = 0.012 + 0.008 * R();
      const ex = cx + Math.cos(ang) * lean, ez = cz + Math.sin(ang) * lean;
      tris.push(cx - Math.sin(ang) * w, gy, cz + Math.cos(ang) * w, cx + Math.sin(ang) * w, gy, cz - Math.cos(ang) * w, ex, gy + L, ez);
    }
  };
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * Math.PI * 2 + 0.1 * R();
    if (Math.cos(a) > 0.9) continue;                // not in the gate
    const rin = r - 0.42 - 0.12 * R(), rout = r + 0.45 + 0.2 * R();
    tuft(Math.sin(a) * rin, Math.cos(a) * rin, 0.8);
    if (k % 2 === 0) tuft(Math.sin(a + 0.1) * rout, Math.cos(a + 0.1) * rout, 1.1);
  }
  const bg = twoSided(tris);
  B.put(KIND.blade, bg, { surf: 'rubber', tone: 0x5d6a3e, wear: 0, colorFn: () => 0.7 + 0.45 * R() });
  bg.dispose();
  return t + tris.length / 9 * 2;
}

/** Goat droppings: a few small clusters of dark pellets on the floor, at local (x, z) spots. ~15 triangles a pellet. */
export function dung(B, R, g, spots) {
  for (const [cx, cz] of spots) {
    const n = 3 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const x = cx + (R() - 0.5) * 0.22, z = cz + (R() - 0.5) * 0.22, s = 0.025 + 0.012 * R();
      const fg = flagGeo(s, s * 0.9, s * 0.8, k * 9.1 + cx * 3, { sides: 5 });
      B.put(KIND.earth, fg, { matrix: M(x, g(x, z) + s * 0.3, z, R() * 3), surf: 'rubber', tone: 0x1f1a12, wear: 0 });
      fg.dispose();
    }
  }
}

/** A heap of cut hay against the fold's wall: a low mound of straw with loose stalks over it. ~150 triangles. */
export function hayPile(B, R, g, x, z, s = 1) {
  const m = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const pp = m.attributes.position;
  for (let q = 0; q < pp.count; q++) { const k = 0.85 + 0.3 * vnoise3(pp.getX(q) * 3 + 2, pp.getY(q) * 3, pp.getZ(q) * 3); pp.setXYZ(q, pp.getX(q) * 0.62 * s * k, pp.getY(q) * 0.38 * s * k, pp.getZ(q) * 0.5 * s * k); }
  m.computeVertexNormals();
  B.put(KIND.sod, m, { matrix: M(x, g(x, z) - 0.04, z, R() * 3), surf: 'rubber', tone: 0x8f8150, wear: 0, colorFn: (p, n, k) => k * (0.75 + 0.35 * vnoise3(p.x * 14, p.y * 14, p.z * 14)) });
  m.dispose();
  const tris = [];
  for (let k = 0; k < 40; k++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.55 * s;
    const px = x + Math.sin(a) * d * 1.1, pz = z + Math.cos(a) * d * 0.9;
    const py = g(px, pz) - 0.04 + 0.38 * s * Math.sqrt(Math.max(0, 1 - (d / (0.6 * s)) ** 2));
    const b = R() * Math.PI * 2, L = 0.18 + 0.12 * R();
    const ex = px + Math.cos(b) * L, ez = pz + Math.sin(b) * L, ey = py - 0.03 - 0.06 * R();
    tris.push(px - Math.sin(b) * 0.006, py, pz + Math.cos(b) * 0.006, px + Math.sin(b) * 0.006, py, pz - Math.cos(b) * 0.006, ex, ey, ez);
  }
  const bg = twoSided(tris);
  B.put(KIND.blade, bg, { surf: 'rubber', tone: 0xa39866, wear: 0, colorFn: () => 0.85 + 0.2 * R() });
  bg.dispose();
}

/** A rope lashing round a post at (x, y, z): two turns. 96 triangles. */
export function lashing(B, x, y, z, r = 0.08) {
  for (let k = 0; k < 2; k++) {
    const t = new THREE.TorusGeometry(r, 0.013, 3, 8);
    t.rotateX(Math.PI / 2);
    B.put(KIND.rope, t, { matrix: M(x, y + k * 0.03, z, k * 0.7, (k - 0.5) * 0.2), surf: 'rubber', tone: PAL.rope, wear: 0.3 });
    t.dispose();
  }
}

export { fbm3 };
