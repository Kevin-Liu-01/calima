/**
 * FAUNA MESHES (Milestone 3 wave 4, area H; FA1). A body is a smooth union of round cones and ellipsoids, each owned by
 * a bone; the surface is meshed with surface nets, pulled onto the true surface, simplified to a triangle budget and
 * skinned by its distance to each bone's own shapes. Feather blades, ears and claws are laid as explicit sheets.
 * Everything is generated here: no source file, no texture.
 */
import { MeshoptSimplifier } from 'meshoptimizer';

/* ------------------------------------------------------------------ small vectors */
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  mx: (a) => [-a[0], a[1], a[2]],
};
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Value noise in 3D, 0..1 (deterministic). */
const h3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), f = (t) => t * t * (3 - 2 * t);
  const u = f(x - ix), v = f(y - iy), w = f(z - iz), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v),
    L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w);
}

/* ------------------------------------------------------------------ shapes */
/** A round cone from a (radius ra) to b (radius rb). `flat` (optional) { n, k }: squashed by k along n about the axis. */
export const cone = (bone, a, b, ra, rb, k = 0.02, o = {}) => ({ t: 'c', bone, a, b, ra, rb, k, ...o });
/** An ellipsoid at c with radii r, turned about x by `pitch` (rad). */
export const ball = (bone, c, r, k = 0.02, o = {}) => ({ t: 'e', bone, c, r: Array.isArray(r) ? r : [r, r, r], k, pitch: 0, yaw: 0, roll: 0, ...o });
/** Both sides of a shape: 'L' at +x as given, 'R' mirrored; the bone's trailing L becomes R. */
export const both = (...shapes) => shapes.flatMap((s) => {
  const r = { ...s, bone: s.bone.replace(/L$/, 'R') };
  if (s.t === 'c') { r.a = V.mx(s.a); r.b = V.mx(s.b); if (s.flat) r.flat = { ...s.flat, n: V.mx(s.flat.n) }; } else { r.c = V.mx(s.c); r.yaw = -s.yaw; r.roll = -s.roll; }
  return [s, r];
});

function dist(s, p) {
  if (s.t === 'e') {
    let x = p[0] - s.c[0], y = p[1] - s.c[1], z = p[2] - s.c[2];
    if (s.yaw) { const c = Math.cos(-s.yaw), n = Math.sin(-s.yaw); const X = c * x + n * z; z = -n * x + c * z; x = X; }
    if (s.pitch) { const c = Math.cos(-s.pitch), n = Math.sin(-s.pitch); const Y = c * y - n * z; z = n * y + c * z; y = Y; }
    if (s.roll) { const c = Math.cos(-s.roll), n = Math.sin(-s.roll); const X = c * x - n * y; y = n * x + c * y; x = X; }
    const r = s.r, k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
    return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
  }
  let q = p;
  const ab = V.sub(s.b, s.a), L2 = V.dot(ab, ab) || 1e-12;
  if (s.flat) {   // squash space along n about the axis line
    const ap = V.sub(p, s.a), d = V.dot(ap, s.flat.n) - V.dot(ab, s.flat.n) * (V.dot(ap, ab) / L2);
    q = V.add(p, V.mul(s.flat.n, d * (1 / s.flat.k - 1)));
  }
  const t = clamp(V.dot(V.sub(q, s.a), ab) / L2, 0, 1);
  const c = V.add(s.a, V.mul(ab, t));
  const d = V.len(V.sub(q, c)) - (s.ra + (s.rb - s.ra) * t);
  return s.flat ? d * Math.min(1, s.flat.k + 0.25) : d;
}
/** The field: a smooth union in order (each shape's k is the blend radius as it joins); `cut` shapes are taken away. */
export function fieldOf(shapes) {
  return (p) => {
    let f = 1e9;
    for (const s of shapes) {
      const d = dist(s, p);
      if (s.cut) { const h = Math.max(s.k - Math.abs(f + d), 0) / s.k; f = Math.max(f, -d) + h * h * s.k * 0.25; continue; }
      const h = Math.max(s.k - Math.abs(f - d), 0) / s.k;
      f = Math.min(f, d) - h * h * s.k * 0.25;
    }
    return f;
  };
}
const grad = (f, p, e) => V.norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);

/** Surface nets over the shapes' box at cell `h`; returns { pos: [[x,y,z]], idx }. */
function nets(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const at = (x, y, z) => (z * n[1] + y) * n[0] + x;
  const F = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) F[at(x, y, z)] = f([lo[0] + x * h, lo[1] + y * h, lo[2] + z * h]);
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const c = [];
    for (let k = 0; k < 8; k++) c.push(F[at(x + (k & 1), y + ((k >> 1) & 1), z + ((k >> 2) & 1))]);
    let m = 0; for (let k = 0; k < 8; k++) if (c[k] < 0) m |= 1 << k;
    if (m === 0 || m === 255) continue;
    let s = [0, 0, 0], w = 0;
    for (let a = 0; a < 8; a++) for (const b of [a | 1, a | 2, a | 4]) {
      if (b === a || (c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      for (let i = 0; i < 3; i++) { const A = (a >> i) & 1, B = (b >> i) & 1; s[i] += A + (B - A) * t; }
      w++;
    }
    id[at(x, y, z)] = pos.length;
    pos.push([lo[0] + (x + s[0] / w) * h, lo[1] + (y + s[1] / w) * h, lo[2] + (z + s[2] / w) * h]);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const v = F[at(x, y, z)] < 0;
    if (v !== (F[at(x + 1, y, z)] < 0)) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !v);
    if (v !== (F[at(x, y + 1, z)] < 0)) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !v);
    if (v !== (F[at(x, y, z + 1)] < 0)) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !v);
  }
  return { pos, idx };
}

/** Distances from p to each bone's own shapes, as skin weights (the 4 nearest, sharpened by `soft` metres). */
function weigh(shapes, p, soft) {
  const by = new Map();
  for (const s of shapes) { if (s.cut) continue; const d = Math.max(dist(s, p), -0.5 * soft); if (!by.has(s.bone) || d < by.get(s.bone)) by.set(s.bone, d); }
  const arr = [...by].sort((a, b) => a[1] - b[1]).slice(0, 4), d0 = arr[0][1];
  let sum = 0;
  const w = arr.map(([b, d]) => { const v = Math.exp(-(d - d0) / soft); sum += v; return [b, v]; }).map(([b, v]) => [b, v / sum]).filter((e) => e[1] > 0.03);
  const s2 = w.reduce((a, e) => a + e[1], 0);
  return w.map(([b, v]) => [b, v / s2]);
}

/** A growing mesh: vertices { p, n, c: [r,g,b], g: gloss 0..1, w: [[bone, weight]] }. */
export class Mesh {
  constructor() { this.v = []; this.i = []; }
  vert(p, n, c, w, g = 0) { this.v.push({ p, n, c, w, g }); return this.v.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  get tris() { return this.i.length / 3; }
  append(m) { const o = this.v.length; for (const v of m.v) this.v.push(v); for (const k of m.i) this.i.push(k + o); return this; }
  /** Mirror across x = 0 (bones L <-> R, winding turned). */
  mirrored() {
    const m = new Mesh();
    m.v = this.v.map((v) => ({ ...v, p: V.mx(v.p), n: V.mx(v.n), w: v.w.map(([b, k]) => [b.replace(/L$/, 'R'), k]) }));
    for (let k = 0; k < this.i.length; k += 3) m.i.push(this.i[k], this.i[k + 2], this.i[k + 1]);
    return m;
  }
}

/**
 * The body: shapes -> mesh of at most `tris` triangles.
 * @param {object[]} shapes
 * @param {{ h: number, tris: number, soft: number, color: (p, n, bone) => number[], gloss?: Function, ao?: number, bump?: (p) => number }} o
 */
export async function bodyMesh(shapes, o) {
  await MeshoptSimplifier.ready;
  const f0 = fieldOf(shapes), f = o.bump ? (p) => f0(p) + o.bump(p) : f0;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of shapes) {
    if (s.cut) continue;
    const pts = s.t === 'c' ? [[s.a, s.ra], [s.b, s.rb]] : [[s.c, Math.max(...s.r)]];
    for (const [p, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r - 3 * o.h); hi[i] = Math.max(hi[i], p[i] + r + 3 * o.h); }
  }
  let { pos, idx } = nets(f, lo, hi, o.h);
  // onto the true surface
  for (let it = 0; it < 4; it++) pos = pos.map((p) => { const d = f(p); return V.sub(p, V.mul(grad(f, p, o.h * 0.3), clamp(d, -o.h * 0.5, o.h * 0.5))); });
  const P = new Float32Array(pos.flat());
  let I = new Uint32Array(idx);
  if (I.length / 3 > o.tris) [I] = MeshoptSimplifier.simplify(I, P, 3, o.tris * 3, 0.05, ['LockBorder']);
  const used = new Map(), m = new Mesh();
  for (const k of I) {
    if (!used.has(k)) {
      const p = pos[k], n = grad(f, p, o.h * 0.5);
      const w = weigh(shapes, p, o.soft);
      let ao = 1;
      if (o.ao) { let s = 0; for (const d of [1, 2.5, 5]) s += clamp(f(V.add(p, V.mul(n, d * o.ao))) / (d * o.ao), 0, 1); ao = 0.45 + 0.55 * (s / 3); }
      const c = o.color(p, n, w[0][0]).map((v) => clamp(v * ao, 0, 1));
      used.set(k, m.vert(p, n, c, w, o.gloss ? o.gloss(p, n, w[0][0]) : 0));
    }
    m.i.push(used.get(k));
  }
  return m;
}

/** A small smooth ball (an eye, a nose) on one bone. */
export function eye(bone, c, r, color, gloss = 1, seg = 8, squash = [1, 1, 1]) {
  const m = new Mesh(), rings = seg / 2 + 1;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI;
    const n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    m.vert([c[0] + n[0] * r * squash[0], c[1] + n[1] * r * squash[1], c[2] + n[2] * r * squash[2]], n, color, [[bone, 1]], gloss);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + seg + 1;
    if (j > 0) m.tri(a, a + 1, b + 1);
    if (j < rings - 1) m.tri(a, b + 1, b);
  }
  return m;
}

/**
 * A blade: a thin closed leaf from a to b (a feather, an ear, a leaf of a claw), `w(t)` half-width along `side`, bowed by
 * `bow` along its normal, thickness `th`. `color(t, s, top)`; `weights(t)`.
 */
export function blade(a, b, side, w, { segs = 5, th = 0.002, bow = 0, normal = null, color, weights, gloss = 0, across = 1, cup = 0 }) {
  const m = new Mesh(), ax = V.sub(b, a), S = V.norm(side), N = normal ? V.norm(normal) : V.norm(V.cross(V.norm(ax), S));
  const rows = [];
  for (let j = 0; j <= segs; j++) {
    const t = j / segs, c = V.add(V.add(a, V.mul(ax, t)), V.mul(N, bow * 4 * t * (1 - t)));
    const row = [];
    for (let i = -across; i <= across; i++) {
      const s = i / across, hw = w(t), p = V.add(V.add(c, V.mul(S, hw * s)), V.mul(N, -cup * hw * s * s)), k = th * (1 - Math.abs(s)) + th * 0.12;
      const nT = V.norm(V.add(N, V.mul(S, s * 0.35 + 2 * cup * s))), nB = V.norm(V.add(V.mul(N, -1), V.mul(S, s * 0.35)));
      row.push([m.vert(V.add(p, V.mul(N, k)), nT, color(t, s, true), weights(t), gloss), m.vert(V.add(p, V.mul(N, -k)), nB, color(t, s, false), weights(t), gloss)]);
    }
    rows.push(row);
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < across * 2; i++) {
    const A = rows[j][i], B = rows[j][i + 1], C = rows[j + 1][i + 1], D = rows[j + 1][i];
    m.tri(A[0], B[0], C[0]); m.tri(A[0], C[0], D[0]);
    m.tri(A[1], C[1], B[1]); m.tri(A[1], D[1], C[1]);
  }
  // face the triangles along their normals (a blade's frame may be left-handed)
  fixWinding(m);
  return m;
}

/** Turn each triangle to agree with its vertices' normals. */
export function fixWinding(m) {
  for (let k = 0; k < m.i.length; k += 3) {
    const [a, b, c] = [m.v[m.i[k]], m.v[m.i[k + 1]], m.v[m.i[k + 2]]];
    const g = V.cross(V.sub(b.p, a.p), V.sub(c.p, a.p)), n = V.add(V.add(a.n, b.n), c.n);
    if (V.dot(g, n) < 0) { const t = m.i[k + 1]; m.i[k + 1] = m.i[k + 2]; m.i[k + 2] = t; }
  }
  return m;
}

/** A loft along a path: sections [{ c, rx, ry, w }] in the plane of (side, up) at each; closed at both ends. */
export function loft(sections, { seg = 8, color, gloss = 0, bone = null, side = [1, 0, 0], up = [0, 1, 0], pow = 1 }) {
  const m = new Mesh(), n = sections.length;
  sections.forEach((s, j) => {
    const S = s.side || side, U = s.up || up;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** pow, cy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** pow;
      const p = V.add(s.c, V.add(V.mul(S, cx * s.rx), V.mul(U, cy * s.ry)));
      const nn = V.norm(V.add(V.mul(S, cx / Math.max(s.rx, 1e-4)), V.mul(U, cy / Math.max(s.ry, 1e-4))));
      m.vert(p, nn, color(j / (n - 1), a, p, nn), s.w || [[bone, 1]], typeof gloss === 'function' ? gloss(j / (n - 1), a) : gloss);
    }
  });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg;
    m.tri(a, b, d); m.tri(a, d, c);
  }
  for (const [j, dir] of [[0, -1], [n - 1, 1]]) {
    const s = sections[j], s2 = sections[j === 0 ? 1 : n - 2], nn = V.norm(V.sub(s.c, s2.c));
    const c = m.vert(s.c, nn, color(j / (n - 1), 0, s.c, nn), s.w || [[bone, 1]], typeof gloss === 'function' ? gloss(j / (n - 1), 0) : gloss);
    for (let i = 0; i < seg; i++) m.tri(c, j * seg + i, j * seg + (i + 1) % seg);
  }
  return fixWinding(m);
}
/** sRGB hex -> linear [r, g, b]. */
export const hex = (s) => { const n = parseInt(s.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); };
