/**
 * CALIMA — MISTFOLD'S KIT, the shared pieces (settlements, Milestone 4 wave 2 "look"; M4-BRIEFS §5).
 *
 * The hut (./hut.mjs) and the Harp (./harp.mjs) are built from the same one-material language as the Saltrow kit
 * (tools/build/lib/hs.mjs): albedo is per-vertex colour, roughness and metalness come from the shared 8x1 palette
 * texel. Two things ride on top so the runtime shader (src/world/settlements/mistfold-look.js) can add the finish:
 *   - a KIND byte per vertex (the `_BONE` attribute; three `_bone`): which material a fragment is, so the shader adds
 *     moss to stone and not to felt, grass grain to sod, wire lay to a cable (KIND below);
 *   - TEXCOORD_0.y holds the vertex's height over the piece's own floor, as (y + 4) / 40 (the palette is 8x1 and
 *     clamped, so v is free). The shader reads it for the damp at the foot of a wall.
 *
 * Original work: nothing is read but the game's own layout files.
 */
import { THREE, Bucket, rng } from '../../../lib/hs.mjs';
import { vnoise3, fbm3 } from '../../../landmarks/recipes/lib/rock.mjs';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { GRID } from '../../../../../src/world/island/bake.js';

/** The ground as the game draws it: straight lines between grid points GRID.step apart (src/world/island/bake.js). In a
 *  hollow it stands up to ~9 cm over the true ground (heightAt), so a thin floor laid on heightAt shows green through. */
const gridNode = (i, j) => Math.fround(heightAt(Math.fround(i * GRID.step - GRID.half), Math.fround(j * GRID.step - GRID.half)));
export function drawnHeightAt(x, z) {
  const fx = (x + GRID.half) / GRID.step, fz = (z + GRID.half) / GRID.step, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
  const a = gridNode(i, j) + (gridNode(i + 1, j) - gridNode(i, j)) * tx, b = gridNode(i, j + 1) + (gridNode(i + 1, j + 1) - gridNode(i, j + 1)) * tx;
  return a + (b - a) * tz;
}

/** What each fragment is (the shader's switch). */
export const KIND = Object.freeze({
  stone: 1, sod: 2, earth: 3, timber: 4, felt: 5, rope: 6, bronze: 7, enamel: 8, dark: 9, cable: 10, water: 11, ink: 12, net: 13,
  // a flat stone set in a path or before a door: trodden smooth and dusty, never mossy on top (as stone, the moss on
  // every upward face drew the path stones near-black: "dark shards on the ground", wave 6 F77)
  flag: 14,
  // (eye round, Dec 6) a roof's weight stone: grey wet basalt with moss in its creases and no dust (as flag, the dust
  // drew them as pale buttons at sunset); and a grass blade: drawn as sod, but it casts no shadow (the blades' shadows
  // drew the top half of every roof dark at sunset, F77)
  cobble: 15, blade: 16,
  // (M4 build-out fix round) a Fog Harp comb wire: drawn as cable, but the game keeps it at least 0.6 px wide and fades
  // it by its true cover, so a wire far off never breaks into dashes
  comb: 17,
});

/** Height over the floor -> TEXCOORD_0.y (and back, in the shader: y = v * 40 - 4). */
export const H_OFFSET = 4, H_RANGE = 40;

/** A Bucket that also keeps the kind byte and the height in v. */
export class KitBucket extends Bucket {
  constructor(name) { super(name); this.labels = []; }
  /** add `geo` (hs.mjs Bucket.add options) and mark every new vertex with `kind` */
  put(kind, geo, opts) {
    const n0 = this.pos.length / 3;
    this.add(geo, opts);
    const n1 = this.pos.length / 3;
    for (let i = n0; i < n1; i++) {
      this.labels.push(kind);
      this.uv[i * 2 + 1] = Math.min(1, Math.max(0, (this.pos[i * 3 + 1] + H_OFFSET) / H_RANGE));
    }
    return this;
  }
  /** re-write v after a translate (heights are over the piece's floor) */
  rebaseHeights(floorY = 0) {
    for (let i = 0; i < this.pos.length / 3; i++) this.uv[i * 2 + 1] = Math.min(1, Math.max(0, (this.pos[i * 3 + 1] - floorY + H_OFFSET) / H_RANGE));
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);
export const M = (x, y, z, ry = 0, rx = 0, rz = 0, order = 'YXZ') => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, order)), _s);

/** A hash in [0, 1) of a position: the same corner of a stone gets the same nudge on every face it touches. */
export const hash01 = (a, b = 0, c = 0) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return h - Math.floor(h); };

/**
 * One field stone: a block L x H x D (local +z is its face), its face pillowed out along a vertical ridge, its face
 * edges chamfered back and every corner nudged, flat-shaded so the facets read as split stone. 20 triangles.
 */
export function stoneGeo(L, H, D, seed, { pillow = 0.035, chamfer = 0.03, jag = 0.025, worn = true } = {}) {
  if (worn) return wornStoneGeo(L, H, D, seed, { pillow, chamfer, jag });
  const g = new THREE.BoxGeometry(L, H, D, 2, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const fx = Math.abs(x) / (L / 2), fy = Math.abs(y) / (H / 2);
    const front = z > 0;
    const k = hash01(x * 7.3 + seed, y * 5.1 + seed * 0.37, z * 3.7);
    const k2 = hash01(y * 9.1 - seed, x * 2.3 + seed * 0.11, z * 6.1);
    if (front) {
      // the ridge down the middle of the face stands proud; the edges fall back
      z += pillow * (1 - fx) - chamfer * Math.max(fx, fy) * (0.6 + 0.8 * k);
      // the face is not square: its top and bottom corners lean
      x += (k - 0.5) * jag * 2;
      y += (k2 - 0.5) * jag * 1.4;
    } else {
      x += (k - 0.5) * jag;
    }
    if (y > 0) z -= 0.012 * k2;   // the top edge weathered back a little more
    p.setXYZ(i, x, y, z);
  }
  const ng = g.toNonIndexed();
  g.dispose();
  ng.computeVertexNormals();
  return ng;
}

/**
 * A WORN field stone, the same 20 triangles as the old block (fix round, Dec 6 check: "the terrace slabs and the hut
 * wall stones are flat-faced"). The face (+z) is a smaller flat middle that stands proud, ringed by four bevels that
 * roll back to the stone's edge, so every edge reads rounded off by weather, not sawn. The shading follows the roll: the
 * middle's corners lean out (a pillowed face), each bevel's normal leans between the face and its side. The edge
 * attribute darkens the outer ring (grime in the joint) and lightens the middle a little (worn smooth, lichen-pale).
 * Corners are computed once, so a corner shared by two faces gets the same nudge on both (no cracks).
 */
function wornStoneGeo(L, H, D, seed, { pillow, chamfer, jag }) {
  const hx = L / 2, hy = H / 2, hz = D / 2;
  // how far in the flat middle starts from each edge: the bevel's width
  // (second film at cb039789: a bevel a third of the face wide, the middle 2-4 cm proud, drew every stone as a pyramid
  // or a cushion) a narrow bevel, the middle barely proud: a block with its edges worn round
  const bx = Math.min(L * 0.16, 0.018 + 0.6 * chamfer), by = Math.min(H * 0.18, 0.018 + 0.6 * chamfer);
  const corner = (sx, sy, sz, kind) => {
    const k = hash01(sx * 7.3 + seed, sy * 5.1 + seed * 0.37, sz * 3.7 + (kind === 'in' ? 1.9 : 0));
    const k2 = hash01(sy * 9.1 - seed, sx * 2.3 + seed * 0.11, sz * 6.1 + (kind === 'in' ? 4.3 : 0));
    if (kind === 'back') return [sx * hx + (k - 0.5) * jag, sy * hy, -hz];
    if (kind === 'out') {
      // the face's outer edge: rolled back by the chamfer, its corners nudged, the top edge weathered back more
      const z = hz - Math.min(chamfer, 0.035) * (0.6 + 0.5 * k) - (sy > 0 ? 0.01 * k2 : 0);
      return [sx * hx + (k - 0.5) * jag * 2, sy * hy + (k2 - 0.5) * jag * 1.4, z];
    }
    // the flat middle's corner: in from the edge by the bevel, proud by the pillow
    return [sx * (hx - bx) + (k - 0.5) * jag * 0.5, sy * (hy - by) + (k2 - 0.5) * jag * 0.4, hz + Math.min(0.012, pillow * 0.3) * (0.5 + 0.5 * k)];
  };
  const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];   // round the face, counter-clockwise seen from +z
  const O = S.map(([x, y]) => corner(x, y, 1, 'out')), I = S.map(([x, y]) => corner(x, y, 1, 'in')), Bk = S.map(([x, y]) => corner(x, y, -1, 'back'));
  const pos = [], nor = [], edge = [];
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const faceN = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return nrm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); };
  const tri = (a, b, c, na, nb, nc, ea = 0, eb = 0, ec = 0) => { pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); edge.push(ea, eb, ec); };
  const quad = (a, b, c, d, n, e = [0, 0, 0, 0]) => { tri(a, b, c, n[0], n[1], n[2], e[0], e[1], e[2]); tri(a, c, d, n[0], n[2], n[3], e[0], e[2], e[3]); };
  // the flat middle: its corners lean out a little, so the face shades as a pillow
  const inN = S.map(([x, y]) => nrm([x * 0.12, y * 0.12, 1]));
  quad(I[0], I[1], I[2], I[3], inN, [0.5, 0.5, 0.5, 0.5]);
  // the four bevels, each from the middle's edge out to the face's edge: inner normals lean to the face, outer to the side
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const f = faceN(O[i], O[j], I[j]);
    const nIn = nrm([f[0] * 0.55 + inN[i][0] * 0.45, f[1] * 0.55 + inN[i][1] * 0.45, f[2] * 0.55 + inN[i][2] * 0.45]);
    const nInJ = nrm([f[0] * 0.55 + inN[j][0] * 0.45, f[1] * 0.55 + inN[j][1] * 0.45, f[2] * 0.55 + inN[j][2] * 0.45]);
    const side = nrm([f[0] * 1.4, f[1] * 1.4, f[2] * 0.6]);
    quad(O[i], O[j], I[j], I[i], [side, side, nInJ, nIn], [-0.9, -0.9, 0.2, 0.2]);
  }
  // the four sides from the face's edge to the back, and the back: flat (in the wall, unseen but for the top's)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const n = faceN(Bk[i], Bk[j], O[j]);
    quad(Bk[i], Bk[j], O[j], O[i], [n, n, n, n], [0, 0, -0.6, -0.6]);
  }
  const nb = faceN(Bk[3], Bk[2], Bk[1]);
  quad(Bk[3], Bk[2], Bk[1], Bk[0], [nb, nb, nb, nb]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  return g;
}

/**
 * Seat a flat stone in the ground (fix round, Dec 6 check: "the flagstones are flat floating plates"): `geo` (local,
 * its top at +T/2, y up) is moved by `matrix`, then every top corner is set `proud` m over the ground under it and every
 * foot corner `depth` m under it, so the stone lies along the slope with no gap under any edge. `ground(x, z)` is in the
 * same frame as the matrix's output. Returns a new geometry in that frame (put it with no matrix).
 */
export function seatOnGround(geo, matrix, ground, { proud = 0.012, depth = 0.07 } = {}) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  const P = g.attributes.position;
  const top = [];
  for (let i = 0; i < P.count; i++) top.push(P.getY(i));
  const ymax = Math.max(...top);
  g.applyMatrix4(matrix);
  for (let i = 0; i < P.count; i++) {
    const gy = ground(P.getX(i), P.getZ(i));
    // the top: proud over the ground, keeping the dome (how far each top corner is under the highest point)
    P.setY(i, top[i] > ymax - 0.03 ? gy + proud - (ymax - top[i]) * 0.6 : gy - depth);
  }
  P.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * A flag stone: a flat, rounded slab L x W (along x and z), T thick, its top at +T/2, y up. Its outline is an
 * eight-sided ring pushed in and out by its own amounts (no two alike, no sharp points), its top a little domed. No
 * underside (it is always set in the ground): 24 triangles.
 */
export function flagGeo(L, W, T, seed, { sides = 8 } = {}) {
  const ring = [];
  for (let i = 0; i < sides; i++) {
    // each corner pushed in or out and along by its own amount, so no flag reads as a cut octagon
    // (eye round, Dec 6) with more sides the push is gentler, so a many-sided flag is a rounded pebble-shape, not a star
    const kSpan = sides > 8 ? 0.2 : 0.42;
    const a = ((i + 0.5 * (hash01(i * 2.9 + seed, seed * 0.7) - 0.5)) / sides) * Math.PI * 2, k = 1.04 - kSpan + kSpan * hash01(i * 1.37 + seed, seed * 0.13);
    ring.push([Math.cos(a) * k * L / 2, Math.sin(a) * k * W / 2]);
  }
  const pos = [], top = T / 2, bot = -T / 2, dome = Math.min(0.006, T * 0.15);
  for (let i = 0; i < sides; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % sides];
    pos.push(0, top + dome, 0, bx, top, bz, ax, top, az);                    // the top
    pos.push(ax, top, az, bx, top, bz, bx * 0.9, bot, bz * 0.9);             // the side, tapering in below
    pos.push(ax, top, az, bx * 0.9, bot, bz * 0.9, ax * 0.9, bot, az * 0.9);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A path or door stone SET IN the ground (M4 w8 eye round: "pale, flat, hard-edged flagstones lie on the path like
 * paper"). Its top is a little domed and stands `proud` m over the ground under it; round it a bevelled rim falls to
 * `sink` m under the ground, so the stone shows its thickness, has no thin paper edge, and seems to go down into the
 * soil. No underside. The outline is flagGeo's (each corner pushed in or out by its own amount). `x, z, yaw` place it
 * in the frame of `ground(x, z)`, which gives the ground's height there. The faces are flat-shaded, so the rim's steep
 * faces take flagRim's soil shade. 3 triangles a side (6 sides: 18).
 */
export function seatedFlag(L, W, seed, x, z, yaw, ground, { sides = 6, proud = 0.03, sink = 0.025, rim = 0.8 } = {}) {
  const ring = [];
  const kSpan = sides > 8 ? 0.2 : 0.36;
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5 * (hash01(i * 2.9 + seed, seed * 0.7) - 0.5)) / sides) * Math.PI * 2, k = 1.04 - kSpan + kSpan * hash01(i * 1.37 + seed, seed * 0.13);
    ring.push([Math.cos(a) * k * L / 2, Math.sin(a) * k * W / 2]);
  }
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const pt = (lx, lz, lift) => { const wx = x + lx * cy + lz * sy, wz = z - lx * sy + lz * cy; return [wx, ground(wx, wz) + lift, wz]; };
  const dome = Math.min(0.008, proud * 0.3);
  const c = pt(0, 0, proud + dome);
  const inner = ring.map(([a, b]) => pt(a * rim, b * rim, proud));
  const outer = ring.map(([a, b]) => pt(a, b, -sink));
  const pos = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    pos.push(...c, ...inner[j], ...inner[i]);                       // the top
    pos.push(...inner[i], ...inner[j], ...outer[j]);               // the rim, down into the soil
    pos.push(...inner[i], ...outer[j], ...outer[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A seatedFlag's shading: stoneShade on its top; its rim dark, as wet soil packed round a stone's edge. */
export const flagRim = (seed, base = 1, rim = 0.42) => {
  const s = stoneShade(seed, base);
  return (p, n, k) => (n.y < 0.8 ? rim : s(p, n, k));
};

/** Stone shading in the vertex colour: each stone its own tone, its top lit, its underside dark (the void under it). */
export const stoneShade = (seed, base = 1) => (p, n, k) => {
  let c = base * (0.86 + 0.26 * vnoise3(p.x * 3.3 + seed, p.y * 3.3, p.z * 3.3 - seed));
  if (n.y < -0.3) c *= 0.55;            // the underside: in the joint's shadow
  else if (n.y > 0.5) c *= 1.08;        // the bed's top catches the sky
  return k * 0.3 + c * 0.7;
};

/** A seated flag's shading: stoneShade on its top, and any edge that shows over the ground dark as the soil packed round it. */
export const flagSet = (seed, base = 1) => {
  const s = stoneShade(seed, base);
  return (p, n, k) => (n.y < 0.6 ? 0.5 : s(p, n, k));
};

/** Grass and sod tones (sRGB). */
export const PAL = Object.freeze({
  basalt: [0x56574f, 0x4c4e48, 0x62625a, 0x5a5850, 0x6b6a60, 0x4a4a44],  // weathered Cloudline basalt, grey-green to grey
  basaltDressed: 0x5e5d56,
  core: 0x151513,                    // the dark between the stones
  earth: 0x3a2e24, earthDk: 0x261e18,
  sod: [0x46592e, 0x51633a, 0x5d6a3e, 0x3f522b, 0x76774f],   // wet Cloudline turf: green, a little grey; dry patches straw-grey
  felt: 0x6b7563, feltDk: 0x535c4c, feltLt: 0x7d8676,
  ochre: 0xa8843c,                   // the gold-ochre graduated ticks every islander's cloth carries
  laurel: 0x6a5a48, laurelSilver: 0x7f786c, laurelDk: 0x4d4034,
  rope: 0x8f8466, net: 0x9aa093,
  clay: 0x8e6448,
  bronze: 0x9a7440, bronzeDk: 0x6e5230, patina: 0x5f8a74,
  enamel: 0xe9e4d6, ink: 0x1d1b19,
  water: 0x2b3534,
  dark: 0x0c0b0a,
});

/** A two-sided triangle list from a flat list of triangles (for grass blades and the net: the kit is FrontSide). */
export function twoSided(tris) {
  const pos = [];
  for (let i = 0; i < tris.length; i += 9) {
    pos.push(...tris.slice(i, i + 9));
    pos.push(tris[i], tris[i + 1], tris[i + 2], tris[i + 6], tris[i + 7], tris[i + 8], tris[i + 3], tris[i + 4], tris[i + 5]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A round member from a to b (Vector3s), radius r0 at a and r1 at b, `sides` round, marked `kind`. */
export function rod(B, kind, a, b, r0, r1, opts = {}) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  if (L < 1e-4) return;
  // (opts.open: no end caps, for lattice members whose ends are buried in a joint: half the triangles)
  const g = new THREE.CylinderGeometry(r1, r0, L, opts.sides ?? 6, 1, !!opts.open);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  B.put(kind, g, { ...opts, matrix: opts.matrix ? opts.matrix.clone().multiply(m) : m });
  g.dispose();
}

export { THREE, rng, vnoise3, fbm3 };
