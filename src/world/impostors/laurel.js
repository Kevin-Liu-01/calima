/**
 * M3.11 (area F, EF8): THE TEST LAUREL. A laurel of the cloud forest (BIBLE-v2's Cloudline: laurel, a dense dark
 * dome) made in code from a seed, for the impostor test slope. It is not in the game; the Cloudline's own trees are
 * world's to make (M4.1), and they reuse the impostor path, not this tree.
 *
 * The form: two to three smooth grey-brown stems from one root, leaning out, each splitting into limbs; a crown of
 * overlapping rounded lobes (displaced icospheres) in a deep dome from about 3.5 m up; on the lobes' outer faces, small
 * leaf sprays (opaque diamonds, both faces built, so every material is FrontSide and nothing is alpha tested).
 * Foliage normals are bent half way to the crown's ellipsoid, so the crown reads as one soft dome, not as broccoli.
 * Colour carries an ambient-occlusion term (inner and lower crown darker), so the impostor bake (bake.js) captures it.
 *
 *   laurelGeometry({ seed }) -> { position: Float32Array, normal: Float32Array, color: Float32Array, tris,
 *                                  centre: [x, y, z], radius, height }
 *   non-indexed triangles, counter-clockwise from outside; local space, root at the origin, +Y up.
 *
 * Node-safe: no three import, no DOM. Deterministic for a seed (mulberry32).
 */

export const LAUREL_PALETTE = Object.freeze({
  // linear albedo (MeshStandardMaterial vertex colours are linear)
  bark: [0.155, 0.13, 0.10],     // smooth grey-brown bark (sRGB about #6e655a)
  barkLow: [0.09, 0.09, 0.06],   // moss at the root
  leaf: [0.052, 0.105, 0.044],   // dark glossy laurel green: BIBLE-v2's cloudline laurel #3e5b3a, linear
  leafLight: [0.115, 0.165, 0.058], // new growth at the crown's top (toward the felt-moss #56603f)
});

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
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(fx), v = s(fy), w = s(fz);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const k = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    r += k * hash3(xi + dx, yi + dy, zi + dz);
  }
  return r * 2 - 1;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** an icosphere of subdivision 1: [verts, faces] on the unit sphere (42 verts, 80 faces) */
function icosphere1() {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = new Map();
  const m = (a, b) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    if (!mid.has(k)) { v.push(norm(mix(v[a], v[b], 0.5))); mid.set(k, v.length - 1); }
    return mid.get(k);
  };
  const g = [];
  for (const [a, b, c] of f) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); g.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  f = g;
  return [v, f];
}
const ICO = icosphere1();

/**
 * @param {{ seed?: number }} [o]
 */
export function laurelGeometry({ seed = 7 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [];
  const tri = (a, b, c, na, nb, nc, ca, cb, cc) => { P.push(...a, ...b, ...c); N.push(...na, ...nb, ...nc); C.push(...ca, ...cb, ...cc); };

  // the crown: an ellipsoid dome
  const crownC = [0, 7.3, 0], crownR = [4.8, 3.6, 4.8];
  const crownN = (p) => norm([(p[0] - crownC[0]) / (crownR[0] * crownR[0]), (p[1] - crownC[1]) / (crownR[1] * crownR[1]), (p[2] - crownC[2]) / (crownR[2] * crownR[2])]);
  // 0 at the crown's centre, 1 on its shell
  const crownDepth = (p) => Math.hypot((p[0] - crownC[0]) / crownR[0], (p[1] - crownC[1]) / crownR[1], (p[2] - crownC[2]) / crownR[2]);
  const ao = (p) => {
    const d = Math.min(1.15, crownDepth(p));
    const lo = Math.max(0, Math.min(1, (p[1] - (crownC[1] - crownR[1])) / (2 * crownR[1])));
    return Math.max(0.4, Math.min(1, 0.35 + 0.6 * d * d) * (0.66 + 0.34 * lo));
  };

  // --- stems and limbs: tapered tubes along a polyline
  const tube = (pts, r0, r1, segs, colour) => {
    const n = pts.length;
    const rings = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const dir = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      const ref = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = norm(cross(dir, ref)), w = cross(dir, u);
      const r = r0 + (r1 - r0) * t;
      const ring = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const nn = add(mul(u, Math.cos(a)), mul(w, Math.sin(a)));
        ring.push({ p: add(pts[i], mul(nn, r)), n: nn });
      }
      rings.push({ ring, col: colour(pts[i], t) });
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < segs; k++) {
        const k2 = (k + 1) % segs;
        const a = A.ring[k], b = A.ring[k2], c = B.ring[k], d = B.ring[k2];
        // counter-clockwise seen from outside
        tri(a.p, b.p, c.p, a.n, b.n, c.n, A.col, A.col, B.col);
        tri(b.p, d.p, c.p, b.n, d.n, c.n, A.col, B.col, B.col);
      }
    }
  };
  const barkCol = (p, t) => {
    const base = mix(LAUREL_PALETTE.barkLow, LAUREL_PALETTE.bark, Math.min(1, p[1] / 2.5));
    const k = (0.85 + 0.15 * noise3(p[0] * 2, p[1] * 2, p[2] * 2)) * (p[1] > 3.5 ? ao(p) * 1.1 : 1);
    return mul(base, Math.min(1, k));
  };
  const stems = 2 + Math.floor(R() * 2);
  const ends = [];
  for (let s = 0; s < stems; s++) {
    const az = (s / stems) * Math.PI * 2 + R() * 0.8;
    const lean = 0.12 + R() * 0.16;
    const len = 3.9 + R() * 1.0;
    const base = [Math.cos(az) * 0.18, -0.25, Math.sin(az) * 0.18];
    const dir = norm([Math.cos(az) * lean, 1, Math.sin(az) * lean]);
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const wob = [noise3(s * 7, t * 3, 1) * 0.25, 0, noise3(s * 7, t * 3, 5) * 0.25];
      pts.push(add(add(base, mul(dir, len * t)), mul(wob, t)));
    }
    tube(pts, 0.3 - stems * 0.02, 0.15, 8, barkCol);
    const top = pts[pts.length - 1];
    const limbs = 2 + Math.floor(R() * 2);
    for (let l = 0; l < limbs; l++) {
      const la = az + (l - (limbs - 1) / 2) * 1.1 + (R() - 0.5) * 0.5;
      const out = 0.7 + R() * 0.6;
      const ld = norm([Math.cos(la) * out, 1, Math.sin(la) * out]);
      const ll = 2.4 + R() * 1.2;
      const lp = [];
      for (let i = 0; i <= 3; i++) lp.push(add(top, mul(ld, ll * (i / 3))));
      tube(lp, 0.14, 0.05, 6, barkCol);
      ends.push(lp[lp.length - 1]);
    }
  }

  // --- lobes: at the limb ends, then filling the dome's shell
  const lobes = [];
  for (const e of ends) lobes.push({ c: add(e, [0, 0.4, 0]), r: 1.7 + R() * 0.5 });
  let guard = 0;
  while (lobes.length < 30 && guard++ < 4000) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2;
    const yy = 0.05 + 0.95 * R();                                  // the upper part of the dome, mostly
    const rr = Math.sqrt(Math.max(0, 1 - yy * yy));
    const d0 = [rr * Math.cos(th), yy * (u > -0.75 ? 1 : -0.6), rr * Math.sin(th)];
    const sh = 0.62 + R() * 0.3;
    const c = [crownC[0] + d0[0] * crownR[0] * sh, crownC[1] + d0[1] * crownR[1] * sh, crownC[2] + d0[2] * crownR[2] * sh];
    if (lobes.some((L) => Math.hypot(L.c[0] - c[0], L.c[1] - c[1], L.c[2] - c[2]) < 1.35)) continue;
    lobes.push({ c, r: 1.45 + R() * 0.75 });
  }
  const [IV, IF] = ICO;
  for (let li = 0; li < lobes.length; li++) {
    const L = lobes[li];
    const vs = IV.map((v) => {
      const k = 1 + 0.22 * noise3(v[0] * 1.7 + li * 3.1, v[1] * 1.7, v[2] * 1.7 + li * 1.3);
      const p = [v[0] * L.r * k, v[1] * L.r * k * (v[1] < 0 ? 0.72 : 0.95), v[2] * L.r * k];
      return add(L.c, p);
    });
    // per-vertex normals from the displaced faces, bent toward the crown's ellipsoid
    const vn = vs.map(() => [0, 0, 0]);
    for (const [a, b, c] of IF) {
      const fn = cross(sub(vs[b], vs[a]), sub(vs[c], vs[a]));
      for (const i of [a, b, c]) { vn[i][0] += fn[0]; vn[i][1] += fn[1]; vn[i][2] += fn[2]; }
    }
    const nrm = vn.map((n, i) => norm(mix(norm(n), crownN(vs[i]), 0.5)));
    const tint = 0.9 + R() * 0.2;
    const col = vs.map((p) => {
      const top = Math.max(0, Math.min(1, (p[1] - crownC[1]) / crownR[1]));
      const base = mix(LAUREL_PALETTE.leaf, LAUREL_PALETTE.leafLight, 0.35 * top + 0.12 * (noise3(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9) + 1));
      return mul(base, ao(p) * tint);
    });
    for (const [a, b, c] of IF) {
      // the icosphere's faces wind counter-clockwise seen from outside
      tri(vs[a], vs[b], vs[c], nrm[a], nrm[b], nrm[c], col[a], col[b], col[c]);
    }
  }

  // --- leaf sprays on the lobes' outer faces (both faces built)
  let leaves = 0;
  guard = 0;
  while (leaves < 260 && guard++ < 20000) {
    const L = lobes[Math.floor(R() * lobes.length)];
    const d = norm([R() * 2 - 1, R() * 2 - 1, R() * 2 - 1]);
    const p = add(L.c, mul(d, L.r * (0.95 + R() * 0.12)));
    const cn = crownN(p);
    if (dot(d, cn) < 0.1 || crownDepth(p) < 0.8) continue;
    // a leaf: its blade normal tilted off the lobe normal, its axis random in that plane
    const ln = norm(add(d, mul([R() - 0.5, R() - 0.5, R() - 0.5], 1.2)));
    const ref = Math.abs(ln[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const ax0 = norm(cross(ln, ref)), ay0 = cross(ln, ax0);
    const rot = R() * Math.PI * 2;
    const ax = add(mul(ax0, Math.cos(rot)), mul(ay0, Math.sin(rot)));
    const ay = cross(ln, ax);
    const len = 0.55 + R() * 0.25, wid = 0.24 + R() * 0.08;
    const tip = add(p, mul(ax, len * 0.6)), heel = add(p, mul(ax, -len * 0.4));
    const s1 = add(p, mul(ay, wid / 2)), s2 = add(p, mul(ay, -wid / 2));
    const sn = norm(mix(ln, cn, 0.5));
    const bn = norm(mix(mul(ln, -1), cn, 0.5));
    const c0 = mul(mix(LAUREL_PALETTE.leaf, LAUREL_PALETTE.leafLight, R() * 0.7), ao(p) * (0.95 + R() * 0.15));
    // front (normal +ln): tip, s1, heel, s2 counter-clockwise around +ln
    const ccw = dot(cross(sub(s1, tip), sub(heel, tip)), ln) > 0;
    const [q1, q2] = ccw ? [s1, s2] : [s2, s1];
    tri(tip, q1, heel, sn, sn, sn, c0, c0, c0);
    tri(tip, heel, q2, sn, sn, sn, c0, c0, c0);
    tri(tip, heel, q1, bn, bn, bn, c0, c0, c0);
    tri(tip, q2, heel, bn, bn, bn, c0, c0, c0);
    leaves++;
  }

  const position = new Float32Array(P), normal = new Float32Array(N), color = new Float32Array(C);
  // bounding sphere: centre at the box centre, radius to the farthest vertex
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], position[i + k]); hi[k] = Math.max(hi[k], position[i + k]); }
  const centre = mix(lo, hi, 0.5);
  let r2 = 0;
  for (let i = 0; i < position.length; i += 3) r2 = Math.max(r2, (position[i] - centre[0]) ** 2 + (position[i + 1] - centre[1]) ** 2 + (position[i + 2] - centre[2]) ** 2);
  return { position, normal, color, tris: position.length / 9, centre, radius: Math.sqrt(r2), height: hi[1], lobes: lobes.length, leaves };
}
