import * as THREE from 'three';

/**
 * THE FISHING HUT ON THE GLASS (Milestone 3, hour two; bible §3 "minor: a fishing hut (the first net)"). A Pan House
 * fisher's hut on the Glass's shore: a lime-washed stone cube on a basalt plinth, flat roof with a low lip, a violet door
 * and window frame, a palm-thatch shade over the door on two posts, the Hand Net hung from a peg on the shade's post, a
 * drying frame with a net over its bar on the water side, and a tarred boat turned over on two blocks. Built from code:
 * 0 bytes, two draws (the hut, and the hung net, which is hidden once she takes it). No emissive part.
 *
 * Layout (local metres, y up from the hut's ground; the door faces local +z, the shade's net post is at local +x):
 *   the hut      3.2 x 2.8 m, walls to 2.35 m, the lip to 2.5 m
 *   the shade    local z 1.4 to 2.8, two posts at x +-1.35
 *   the net      on the +x post, its peg 1.78 m up (NET_AT)
 *   FRONT        where she stands to take it: local (0.9, 4.0), 1.2 m in front of the net, outside every collider
 *
 *   hutFrame({ front, toward })  -> { x, z, yaw }   the hut's centre and turn so FRONT lands on `front` and the door faces
 *                                                    the side `toward` points to (engine x, z)
 *   buildFishingHut({ x, z, yaw, heightAt }) -> { group, net, netAt, front, colliders, tris, dispose() }
 *   HUT          its numbers
 */
export const HUT = Object.freeze({
  w: 3.2, d: 2.8, wallH: 2.35, lipH: 2.5,
  shadeZ: [1.4, 2.8], postX: 1.35,
  NET_AT: Object.freeze({ x: 1.35, y: 1.78, z: 2.92 }),
  FRONT: Object.freeze({ x: 0.9, z: 4.0 }),
});

const C = (h) => new THREE.Color(h);
const LIME = C('#E6E1D6'), LIME_WORN = C('#B9AE98'), DIRT = C('#8F8576'), BASALT = C('#45413D'), BASALT_LT = C('#5A554F');
const VIOLET = C('#6B3F73'), VIOLET_DK = C('#4E2C57'), WOOD = C('#5E4D3C'), WOOD_DK = C('#3E3229'), WOOD_GREY = C('#7A6C5C');
const STRAW = C('#A39883'), STRAW_DK = C('#776C5A'), CORD = C('#A8916A'), CORD_DK = C('#7C6A4B'), SINKER = C('#3A3836');
const TAR = C('#2B2623'), TAR_LT = C('#3B3430'), OCHRE = C('#B88A3E');

/* a small hash noise (no state): value noise in [0, 1] at a 3D point */
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y, z) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
};

/** A vertex-coloured triangle soup: quads, subdivided quads, boxes and lofts, each face its own winding. */
class Kit {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, ca, cb = ca, cc = ca) {
    this.pos.push(...a, ...b, ...c);
    this.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  }
  /** a, b, c, d counter-clockwise seen from the front */
  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) { this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd); }
  /** both faces (a thin sheet: the nets' cords) */
  quad2(a, b, c, d, col) { this.quad(a, b, c, d, col); this.quad(a, d, c, b, col); }
  /** o + s u + t v over [0, 1]^2 in nu x nv cells, the colour from `fn(point)` per vertex */
  grid(o, u, v, nu, nv, fn) {
    const P = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = P(i / nu, j / nv), b = P((i + 1) / nu, j / nv), c = P((i + 1) / nu, (j + 1) / nv), d = P(i / nu, (j + 1) / nv);
      this.quad(a, b, c, d, fn(a), fn(b), fn(c), fn(d));
    }
  }
  /** an axis box [x0, x1] x [y0, y1] x [z0, z1], every face outward; `fn` a colour or a function of the point */
  box(x0, x1, y0, y1, z0, z1, fn, cell = 0) {
    const f = typeof fn === 'function' ? fn : () => fn;
    const n = (L) => (cell > 0 ? Math.max(1, Math.round(L / cell)) : 1);
    const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
    this.grid([x0, y0, z1], [X, 0, 0], [0, Y, 0], n(X), n(Y), f);          // +z
    this.grid([x1, y0, z0], [-X, 0, 0], [0, Y, 0], n(X), n(Y), f);         // -z
    this.grid([x1, y0, z1], [0, 0, -Z], [0, Y, 0], n(Z), n(Y), f);         // +x
    this.grid([x0, y0, z0], [0, 0, Z], [0, Y, 0], n(Z), n(Y), f);          // -x
    this.grid([x0, y1, z1], [X, 0, 0], [0, 0, -Z], n(X), n(Z), f);         // +y
    this.grid([x0, y0, z0], [X, 0, 0], [0, 0, Z], n(X), n(Z), f);          // -y
  }
  /** a box turned by `yaw` about y round its own centre (posts that lean are drawn as boxes between two points) */
  beam(a, b, r, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    const t = [dx / L, dy / L, dz / L];
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const nz = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); };
    const s1 = nz(cr(t, up)), s2 = nz(cr(t, s1));
    const ring = (p) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [p[0] + (s1[0] * i + s2[0] * j) * r, p[1] + (s1[1] * i + s2[1] * j) * r, p[2] + (s1[2] * i + s2[2] * j) * r]);
    const A = ring(a), B = ring(b);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; this.quad(A[k], A[j], B[j], B[k], col); }
    this.quad(A[3], A[2], A[1], A[0], col); this.quad(B[0], B[1], B[2], B[3], col);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** The hut's centre and turn (engine x, z) so its FRONT point lands on `front` and the door faces along `toward`. */
export function hutFrame({ front, toward }) {
  const L = Math.hypot(toward.x, toward.z) || 1, dx = toward.x / L, dz = toward.z / L;
  // local +z -> (dx, dz): yaw = atan2(dx, dz); local +x -> (cos yaw, -sin yaw)
  const yaw = Math.atan2(dx, dz), cx = Math.cos(yaw), sx = -Math.sin(yaw);
  const F = HUT.FRONT;
  return { x: front.x - (cx * F.x + dx * F.z), z: front.z - (sx * F.x + dz * F.z), yaw };
}

/** local (x, z) -> engine (x, z) for a hut at (x0, z0) turned by yaw */
export function hutToWorld(fr, lx, lz) {
  const c = Math.cos(fr.yaw), s = Math.sin(fr.yaw);
  return { x: fr.x + c * lx + s * lz, z: fr.z - s * lx + c * lz };
}

/** The colliders in collision.register's shape (and walk-route.js footprint's): the hut, the boat, the posts. */
export function hutColliders(fr, heightAt) {
  const y0 = heightAt(fr.x, fr.z), out = [];
  const box = (id, lx, lz, hx, hy, hz) => { const p = hutToWorld(fr, lx, lz); out.push({ kind: 'prop', id, shape: { type: 'box', c: [p.x, y0 + hy, p.z], half: [hx, hy, hz], yaw: fr.yaw } }); };
  const post = (id, lx, lz, h) => { const p = hutToWorld(fr, lx, lz), g = heightAt(p.x, p.z); out.push({ kind: 'prop', id, shape: { type: 'capsule', a: [p.x, g, p.z], b: [p.x, g + h, p.z], radius: 0.12 } }); };
  box('fishing-hut', 0, 0, HUT.w / 2 + 0.15, 1.3, HUT.d / 2 + 0.15);
  box('fishing-hut-boat', -3.55, -0.3, 0.8, 0.5, 2.1);
  post('fishing-hut-post-l', -HUT.postX, HUT.shadeZ[1], 2.1);
  post('fishing-hut-post-r', HUT.postX, HUT.shadeZ[1], 2.1);
  post('fishing-hut-rack-a', -5.4, -1.6, 2.0);
  post('fishing-hut-rack-b', -5.4, 1.6, 2.0);
  return out;
}

/**
 * Build it. `heightAt(x, z)` is the drawn ground (terrain.getHeight) or the recipe's in Node. Returns the group (placed),
 * the hung net's mesh (`net`, hide it once taken), its world point (`netAt`), FRONT in the world (`front`), the colliders.
 */
export function buildFishingHut({ x, z, yaw, heightAt = () => 0 }) {
  const fr = { x, z, yaw };
  const gy = heightAt(x, z);
  const gAt = (lx, lz) => { const p = hutToWorld(fr, lx, lz); return heightAt(p.x, p.z) - gy; };
  const K = new Kit();
  const W = HUT.w / 2, D = HUT.d / 2;

  // the plinth: basalt, deep enough to meet the ground where the shore falls away
  const plinthLo = Math.min(gAt(-W - 0.25, -D - 0.25), gAt(W + 0.25, -D - 0.25), gAt(-W - 0.25, D + 0.25), gAt(W + 0.25, D + 0.25)) - 0.25;
  K.box(-W - 0.2, W + 0.2, plinthLo, 0.18, -D - 0.2, D + 0.2, (p) => BASALT.clone().lerp(BASALT_LT, vnoise(p[0] * 3, p[1] * 3, p[2] * 3) * 0.8), 0.4);

  // the walls: lime over stone; grain, worn patches, a splashed band of dirt over the first half metre
  const lime = (p) => {
    const g = vnoise(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) * 0.55 + vnoise(p[0] * 13, p[1] * 13, p[2] * 13) * 0.45;
    const worn = Math.max(0, vnoise(p[0] * 0.9 + 7, p[1] * 0.9, p[2] * 0.9 + 3) - 0.62) / 0.38;
    const c = LIME.clone().multiplyScalar(0.94 + g * 0.08).lerp(LIME_WORN, Math.min(1, worn * 1.6));
    const dirt = Math.max(0, 1 - (p[1] - 0.18) / (0.45 + 0.35 * vnoise(p[0] * 2, 0, p[2] * 2)));
    return c.lerp(DIRT, Math.min(1, dirt) * 0.75);
  };
  K.box(-W, W, 0.18, HUT.wallH, -D, D, lime, 0.2);
  // the roof's lip (a low parapet, washed with the walls) and the roof deck a shade greyer
  const lipT = 0.12;
  K.box(-W - 0.04, W + 0.04, HUT.wallH, HUT.lipH, D - lipT, D + 0.04, lime, 0.3);
  K.box(-W - 0.04, W + 0.04, HUT.wallH, HUT.lipH, -D - 0.04, -D + lipT, lime, 0.3);
  K.box(-W - 0.04, -W + lipT, HUT.wallH, HUT.lipH, -D + lipT, D - lipT, lime, 0.3);
  K.box(W - lipT, W + 0.04, HUT.wallH, HUT.lipH, -D + lipT, D - lipT, lime, 0.3);
  K.box(-W + lipT, W - lipT, HUT.wallH, HUT.wallH + 0.03, -D + lipT, D - lipT, (p) => LIME_WORN.clone().lerp(DIRT, vnoise(p[0] * 2, 0, p[2] * 2) * 0.4), 0.5);
  // a spout through the lip on the water side
  K.box(-W - 0.3, -W + 0.05, HUT.wallH + 0.02, HUT.wallH + 0.12, -0.6, -0.48, WOOD_DK);

  // the door (local +z face, left of centre): planks of weathered wood in a violet frame, a stone sill
  const dz = D + 0.005, dx0 = -0.75, dx1 = 0.1, dy1 = 1.92;
  for (let i = 0; i < 5; i++) {
    const a = dx0 + (dx1 - dx0) * (i / 5), b = dx0 + (dx1 - dx0) * ((i + 1) / 5) - 0.012;
    const c = WOOD.clone().lerp(WOOD_GREY, 0.25 + 0.5 * hash(i, 1, 2));
    K.quad([a, 0.2, dz], [b, 0.2, dz], [b, dy1, dz], [a, dy1, dz], c);
  }
  K.box(dx0 - 0.03, dx1 + 0.03, 1.05, 1.1, dz, dz + 0.025, WOOD_DK);     // the door's cross batten
  const frame = (x0, x1, y0, y1, t, col) => {
    K.box(x0 - t, x0, y0, y1 + t, D, D + 0.05, col);
    K.box(x1, x1 + t, y0, y1 + t, D, D + 0.05, col);
    K.box(x0, x1, y1, y1 + t, D, D + 0.05, col);
  };
  frame(dx0, dx1, 0.18, dy1, 0.1, VIOLET);
  K.box(dx0 - 0.14, dx1 + 0.14, 0.12, 0.2, D - 0.02, D + 0.22, BASALT_LT);
  // the window on the +x face: a shutter in a violet frame
  {
    const wx = W + 0.005, z0 = -0.45, z1 = 0.15, y0 = 1.2, y1 = 1.75;
    K.quad([wx, y0, z1], [wx, y0, z0], [wx, y1, z0], [wx, y1, z1], WOOD_DK);
    K.box(W, W + 0.05, y0 - 0.08, y0, z0 - 0.08, z1 + 0.08, VIOLET);
    K.box(W, W + 0.05, y1, y1 + 0.08, z0 - 0.08, z1 + 0.08, VIOLET);
    K.box(W, W + 0.05, y0, y1, z0 - 0.08, z0, VIOLET);
    K.box(W, W + 0.05, y0, y1, z1, z1 + 0.08, VIOLET);
  }

  // the shade over the door: two posts, a beam, poles back to the wall, palm thatch sloping out
  const [sz0, sz1] = HUT.shadeZ, PX = HUT.postX, topIn = 2.28, topOut = 2.02;
  for (const sx of [-PX, PX]) {
    const g = gAt(sx, sz1);
    K.beam([sx, g - 0.2, sz1], [sx + 0.01, topOut - 0.06, sz1 - 0.01], 0.06, WOOD_GREY);
  }
  K.beam([-PX - 0.25, topOut - 0.06, sz1], [PX + 0.25, topOut - 0.06, sz1], 0.055, WOOD);
  for (const sx of [-PX + 0.1, 0, PX - 0.1]) K.beam([sx, topIn - 0.04, D], [sx, topOut - 0.02, sz1 + 0.12], 0.035, WOOD);
  {
    // the thatch: fronds as strips down the slope, each its own straw tone, the outer edge ragged
    const n = 26, x0 = -PX - 0.4, x1 = PX + 0.4, th = 0.07;
    for (let i = 0; i < n; i++) {
      const a = x0 + (x1 - x0) * (i / n), b = x0 + (x1 - x0) * ((i + 1) / n);
      const rag = 0.08 + 0.22 * hash(i, 3, 9), c = STRAW.clone().lerp(STRAW_DK, 0.15 + 0.7 * hash(i, 7, 1));
      const yIn = topIn + 0.03, zOut = sz1 + 0.18 + rag, yOut = topOut - 0.02 - rag * 0.35;
      K.quad([a, yIn, D], [a, yOut, zOut], [b, yOut, zOut], [b, yIn, D], c.clone().multiplyScalar(0.92), c, c, c.clone().multiplyScalar(0.92));
      K.quad([a, yIn - th, D], [b, yIn - th, D], [b, yOut - th, zOut], [a, yOut - th, zOut], STRAW_DK.clone().multiplyScalar(0.7));
      K.quad([a, yOut - th, zOut], [b, yOut - th, zOut], [b, yOut, zOut], [a, yOut, zOut], c.clone().multiplyScalar(0.8));
    }
    K.quad2([x0, topIn + 0.03, D], [x0, topOut - 0.1, sz1 + 0.2], [x0, topOut - 0.17, sz1 + 0.2], [x0, topIn - 0.04, D], STRAW_DK);
    K.quad2([x1, topIn - 0.04, D], [x1, topOut - 0.17, sz1 + 0.2], [x1, topOut - 0.1, sz1 + 0.2], [x1, topIn + 0.03, D], STRAW_DK);
  }
  // the peg the Hand Net hangs from, through the +x post, pointing out of the shade
  const N = HUT.NET_AT;
  K.beam([N.x, N.y + 0.06, sz1 - 0.02], [N.x, N.y + 0.04, N.z + 0.1], 0.022, WOOD_DK);

  // the drying frame on the water side: two posts, a bar, a net hung over it on both sides
  const RX = -5.4, RZ0 = -1.6, RZ1 = 1.6;
  const gr0 = gAt(RX, RZ0), gr1 = gAt(RX, RZ1), barY = Math.max(gr0, gr1) + 1.85;
  K.beam([RX, gr0 - 0.25, RZ0], [RX, barY + 0.1, RZ0], 0.055, WOOD_GREY);
  K.beam([RX, gr1 - 0.25, RZ1], [RX, barY + 0.1, RZ1], 0.055, WOOD_GREY);
  K.beam([RX, barY, RZ0 - 0.2], [RX, barY, RZ1 + 0.2], 0.04, WOOD);
  {
    // the net as cords: the draped sheet (s along the bar, t across it, -1..1), each cord a thin two-faced strip
    const L = RZ1 - RZ0 - 0.3, z0 = RZ0 + 0.15, drop = 1.25, w = 0.014;
    const P = (s, t) => {
      const sag = 0.12 * Math.sin(Math.PI * s / L) + 0.05 * Math.sin(s * 5.1 + t * 2.3);
      const at = Math.abs(t);
      return [RX + Math.sign(t) * (0.04 + at * 0.32 + 0.05 * Math.sin(s * 3.7)), barY - 0.03 - at * drop - sag * at, z0 + s];
    };
    const cordAlong = (fixed, isS, n) => {
      for (let k = 0; k < n; k++) {
        const u0 = k / n, u1 = (k + 1) / n;
        const a = isS ? P(fixed, -1 + 2 * u0) : P(L * u0, fixed), b = isS ? P(fixed, -1 + 2 * u1) : P(L * u1, fixed);
        const c = CORD.clone().lerp(CORD_DK, hash(fixed * 3.1, k, isS ? 1 : 2) * 0.8);
        if (isS) K.quad2([a[0], a[1], a[2] - w], [b[0], b[1], b[2] - w], [b[0], b[1], b[2] + w], [a[0], a[1], a[2] + w], c);
        else K.quad2([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]], c);
      }
    };
    for (let s = 0; s <= L + 1e-6; s += 0.16) cordAlong(s, true, 14);
    for (let t = -1; t <= 1 + 1e-6; t += 0.125) if (Math.abs(t) > 0.05) cordAlong(t, false, 12);
    // the sinkers along both hems
    for (const t of [-1, 1]) for (let s = 0.08; s < L; s += 0.22) { const p = P(s, t); K.box(p[0] - 0.035, p[0] + 0.035, p[1] - 0.07, p[1], p[2] - 0.03, p[2] + 0.03, SINKER); }
  }

  // the boat, turned over on two basalt blocks between the hut and the water: a lofted hull, tarred, a violet band at
  // the gunwale and an ochre stripe above it
  {
    const BX = -3.55, BZ = -0.3, Lb = 4.0, Nl = 16, Nc = 10, rest = Math.max(gAt(BX, BZ - 1.3), gAt(BX, BZ + 1.3)) + 0.3;
    for (const bz of [-1.25, 1.25]) { const g = gAt(BX, BZ + bz); K.box(BX - 0.55, BX + 0.55, g - 0.2, rest, BZ + bz - 0.2, BZ + bz + 0.2, BASALT_LT); }
    const sec = (i, k) => {
      const u = i / Nl, half = 0.78 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.55), depth = 0.56 + 0.14 * Math.pow(2 * u - 1, 2);
      const phi = -Math.PI / 2 + Math.PI * (k / Nc);
      const y = rest + 0.02 + depth * Math.pow(Math.cos(phi), 1.4) - 0.1 * Math.pow(2 * u - 1, 2);   // keel up; the sheer rises at the ends
      return [BX + half * Math.sin(phi), y, BZ - Lb / 2 + Lb * u];
    };
    const hullCol = (i, k) => {
      const kk = Math.min(k, Nc - k);   // 0 at a gunwale
      if (kk === 0) return VIOLET_DK;
      if (kk === 1) return OCHRE.clone().multiplyScalar(0.85);
      return TAR.clone().lerp(TAR_LT, hash(i, k, 5) * 0.8);
    };
    for (let i = 0; i < Nl; i++) for (let k = 0; k < Nc; k++) {
      const a = sec(i, k), b = sec(i + 1, k), c = sec(i + 1, k + 1), d = sec(i, k + 1);
      K.quad(a, b, c, d, hullCol(i, k), hullCol(i + 1, k), hullCol(i + 1, k + 1), hullCol(i, k + 1));
    }
    // the gunwale's edge, so the hull has a thickness where it meets the blocks
    for (let i = 0; i < Nl; i++) for (const k of [0, Nc]) {
      const a = sec(i, k), b = sec(i + 1, k);
      K.quad2(a, b, [b[0], b[1] - 0.05, b[2]], [a[0], a[1] - 0.05, a[2]], WOOD_DK);
    }
  }

  // a coil of rope and a basket by the door's right, so the porch reads as worked
  {
    const cx = 0.55, cz = 1.85, g = gAt(cx, cz);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2, rr = 0.22 - r * 0.035, y = g + 0.03 + r * 0.035;
      K.beam([cx + Math.cos(a0) * rr, y, cz + Math.sin(a0) * rr], [cx + Math.cos(a1) * rr, y, cz + Math.sin(a1) * rr], 0.017, CORD_DK);
    }
  }

  const geo = K.geometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 });
  mat.name = 'fishing-hut';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fishing-hut'; mesh.castShadow = true; mesh.receiveShadow = true;

  // THE HAND NET, hung by its cord from the peg: a bell of open netting gathered at the top (cords you can see through,
  // not a solid skin: at cc2c1c6 a shaded cone read as a sack in F65-net), an inner fold of the same netting, and the
  // lead line at its hem with its sinkers
  const NK = new Kit();
  {
    const top = N.y, bottom = 0.62, rings = 16, sides = 22, w = 0.006;
    const bell = (scale, phase) => {
      const R = (t, a) => scale * (0.03 + 0.27 * Math.pow(t, 0.8)) * (1 + 0.16 * Math.sin(5 * a + phase + t * 2.2) + 0.06 * Math.sin(11 * a + phase));
      const pt = (t, a) => { const r = R(t, a); return [N.x + Math.cos(a) * r, top - 0.02 - (top - bottom - 0.02) * t - 0.05 * Math.sin(3 * a + phase) * t * t, N.z + Math.sin(a) * r * 0.8]; };
      const cord = (A, B, side, col) => {
        // a thin two-faced strip from A to B, widened along `side` (a unit vector)
        NK.quad2([A[0] - side[0] * w, A[1] - side[1] * w, A[2] - side[2] * w], [B[0] - side[0] * w, B[1] - side[1] * w, B[2] - side[2] * w],
          [B[0] + side[0] * w, B[1] + side[1] * w, B[2] + side[2] * w], [A[0] + side[0] * w, A[1] + side[1] * w, A[2] + side[2] * w], col);
      };
      // the meridians, top to hem, each widened round the bell (tangent)
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2, tan = [-Math.sin(a), 0, Math.cos(a)];
        const col = CORD.clone().lerp(CORD_DK, 0.2 + 0.6 * hash(k, scale * 10, 4));
        for (let j = 0; j < rings; j++) cord(pt(j / rings, a), pt((j + 1) / rings, a), tan, col);
      }
      // the rings (the mesh's rows), each widened up and down
      for (let j = 1; j <= rings; j++) {
        const t = j / rings, col = CORD.clone().lerp(CORD_DK, 0.15 + 0.5 * hash(j, scale * 10, 6));
        for (let k = 0; k < sides; k++) cord(pt(t, (k / sides) * Math.PI * 2), pt(t, ((k + 1) / sides) * Math.PI * 2), [0, 1, 0], col);
      }
      return pt;
    };
    bell(0.55, 1.7);                 // the inner fold
    const outer = bell(1.0, 0);
    // the lead line round the hem and its sinkers, small and many
    const n = 28;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      NK.beam(outer(1, a0), outer(1, a1), 0.011, SINKER);
      if (k % 2 === 0) { const p = outer(1, a0 + Math.PI / n); NK.box(p[0] - 0.02, p[0] + 0.02, p[1] - 0.045, p[1] + 0.005, p[2] - 0.02, p[2] + 0.02, SINKER); }
    }
    // the hand-line, coiled over the peg
    NK.beam([N.x, top + 0.02, N.z], [N.x, top + 0.07, N.z - 0.02], 0.02, CORD);
  }
  const ngeo = NK.geometry();
  const net = new THREE.Mesh(ngeo, mat);
  net.name = 'hand-net-hung'; net.castShadow = true; net.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'fishing-hut-site';
  group.position.set(x, gy, z);
  group.rotation.y = yaw;
  group.add(mesh, net);
  const nw = hutToWorld(fr, N.x, N.z), fw = hutToWorld(fr, HUT.FRONT.x, HUT.FRONT.z);
  return {
    group, mesh, net,
    netAt: { x: nw.x, y: gy + N.y - 0.5, z: nw.z },
    front: { x: fw.x, z: fw.z },
    colliders: hutColliders(fr, heightAt),
    tris: (geo.attributes.position.count + ngeo.attributes.position.count) / 3,
    dispose() { group.removeFromParent(); geo.dispose(); ngeo.dispose(); mat.dispose(); },
  };
}
