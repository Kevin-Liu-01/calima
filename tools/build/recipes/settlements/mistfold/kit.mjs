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
export function stoneGeo(L, H, D, seed, { pillow = 0.035, chamfer = 0.03, jag = 0.025 } = {}) {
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

/** Stone shading in the vertex colour: each stone its own tone, its top lit, its underside dark (the void under it). */
export const stoneShade = (seed, base = 1) => (p, n, k) => {
  let c = base * (0.86 + 0.26 * vnoise3(p.x * 3.3 + seed, p.y * 3.3, p.z * 3.3 - seed));
  if (n.y < -0.3) c *= 0.55;            // the underside: in the joint's shadow
  else if (n.y > 0.5) c *= 1.08;        // the bed's top catches the sky
  return k * 0.3 + c * 0.7;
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
  const g = new THREE.CylinderGeometry(r1, r0, L, opts.sides ?? 6, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  B.put(kind, g, { ...opts, matrix: opts.matrix ? opts.matrix.clone().multiply(m) : m });
  g.dispose();
}

export { THREE, rng, vnoise3, fbm3 };
