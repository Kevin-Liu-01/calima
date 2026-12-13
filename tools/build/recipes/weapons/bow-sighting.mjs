/**
 * CALIMA — recipe: the Sighting Bow (M4 area G-b; bible §8.1 "reward for three triangles; x2 zoom, long Steady", §8.4
 * "Bow numbers": draw 0.9 s). The surveyor's bow: what the guild gives the one who has ruled three triangles.
 *
 * OUTPUT public/models/armory/bow-sighting.glb: ONE mesh, no textures (the shared weapon atlas at runtime, as the
 * Sabina), under the Sabina's held-bow contract so the same vertex program flexes it (src/combat/bow.js `glbBow`):
 * +Y along the stave, the grip at the origin, the string side -Z; every vertex tagged `_BW` [kind, s] (0 stave, s the
 * stave parameter; 1 string; 2-4 the nocked arrow).
 *
 * The look, read at a glance against the Sabina (pale, short, carmine-bound, a twisted self-bow):
 *   - longer (1.56 m nock to nock) and straighter, with hard recurved tips that turn toward the target;
 *   - LAMINATED: a pale juniper back and a dark resin-pine belly strip glued down its length, so its edge reads in
 *     two tones from any side;
 *   - a long dark leather riser between brass ferrules, a horn arrow shelf;
 *   - the guild's SIGHT VANE on the riser's outer face: a bronze frame with a polished brass edge and one hair slot, from an old
 *     alidade (a surveyor's open sight, the kind on a plane table). It is a vane, not a ring: no lens, no scope, no
 *     glint (F91's written target);
 *   - a ranging rod's paint on the upper limb's back: three vermilion and white 0.1 m bands (the survey's own scale);
 *   - bronze tip ferrules and grooved horn nocks; cord lashings at the limb roots.
 * Sockets: grip, nock, string_top, string_bottom, stow, tip (the arrow, at full draw), vane.
 */
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { ROOT, writeSkinned } from '../lib/human/face.mjs';
import { weaponTrim } from '../armor/lib/weaponatlas.mjs';
import { G, arrowGeo, basisY, lathe, merge, place, tag } from '../armor/lib/weapongeo.mjs';
import { V } from '../armor/lib/part.mjs';

export const LANE = 'armory';
export const OUTPUTS = ['public/models/armory/bow-sighting.glb'];
const RECIPE = 'tools/build/recipes/weapons/bow-sighting.mjs';
/** The arrow on the string: the Sabina's (bible §5.2 "arrow = pull + 0.20"): the same arrows, the same solve. */
export const ARROW_LEN = 0.782;
/** The bow's numbers: length nock to nock, brace (the string's depth behind the grip), the vertex program's flex. */
export const SBOW = { length: 1.56, brace: 0.165, tipK: 0.115, tipC: 0.05, reflex: 1.15, recurveAt: 0.84 };

/** The stave's centre line: t in [-1, 1], y up, z toward the target (+) / the archer (-). Straight, no wind twist. */
export function sStave(t) {
  const a = Math.abs(t);
  const half = (SBOW.length / 2) * 1.028;
  const y = t * half * (1 - 0.05 * a * a);
  // a working limb that draws back toward the archer, and hard recurved tips past 0.84 that turn toward the target
  const z = -SBOW.brace * Math.pow(a, 1.85) + 0.018 * Math.pow(a, 6) + SBOW.reflex * Math.max(0, a - SBOW.recurveAt) ** 2;
  return [0, y, z];
}
const stS = (y) => Math.max(-1, Math.min(1, y / (SBOW.length / 2 * 0.95)));

/** The stave: a juniper back (D-section) and the dark pine belly strip glued along it. Kind 0 (flexes), s = t. */
function staveGeo(cell) {
  const g = G();
  const rows = 16, sides = 8;
  const juniper = cell('juniper'), pine = cell('pine');
  // width and depth of the limb: wide and flat near the riser, narrowing to a stiff tip
  const secW = (a) => (a < 0.1 ? 0.0175 : 0.0175 + 0.0075 * Math.sin(Math.min(1, (a - 0.1) / 0.22) * Math.PI / 2)) * (1 - 0.66 * Math.pow(a, 2.4));
  const secD = (a) => (a < 0.1 ? 0.0165 : 0.0128) * (1 - 0.5 * Math.pow(a, 2.0));
  const frame = (t) => {
    const p = sStave(t), p2 = sStave(Math.min(1, t + 0.01)), p1 = sStave(Math.max(-1, t - 0.01));
    const T = V.norm(V.sub(p2, p1));
    const X = V.norm(V.cross(T, [0, 0, 1]));
    const Z = V.cross(X, T);
    return { p, X, Z };
  };
  // the back lamination (sapwood, toward the target): a flattened ellipse, its belly face flat where the strip sits
  const back = G();
  for (let r = 0; r <= rows * 2; r++) {
    const t = -1 + r / rows, a = Math.abs(t);
    const { p, X, Z } = frame(t);
    const w = secW(a), d = secD(a) * 0.62;
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const zz = s > 0 ? d * s : 0.12 * d * s;              // rounded back, flat belly
      const z0 = 0.004;                                     // the glue line sits 4 mm toward the target of the centre
      back.pos.push(p[0] + X[0] * w * c + Z[0] * (zz + z0), p[1] + X[1] * w * c + Z[1] * (zz + z0), p[2] + X[2] * w * c + Z[2] * (zz + z0));
      const n = V.norm([X[0] * c / w + Z[0] * s / (s > 0 ? d : 0.12 * d), X[1] * c / w + Z[1] * s / (s > 0 ? d : 0.12 * d), X[2] * c / w + Z[2] * s / (s > 0 ? d : 0.12 * d)]);
      back.nrm.push(...n);
      // u along the stave; v kept on the sapwood half of the juniper cell (away from its heart stripe at 0.75)
      back.uv.push(juniper[0] + (0.5 + t * 0.5) * juniper[2], juniper[1] + (0.05 + 0.38 * (k / sides)) * juniper[3]);
    }
  }
  // the belly lamination (dark resin pine, toward the archer): a thinner D under the back
  const belly = G();
  for (let r = 0; r <= rows * 2; r++) {
    const t = -1 + r / rows, a = Math.abs(t);
    const { p, X, Z } = frame(t);
    const w = secW(a) * 0.93, d = secD(a) * 0.74;
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const zz = s < 0 ? d * s : 0.1 * d * s;               // rounded belly, flat against the back
      const z0 = 0.0035;
      belly.pos.push(p[0] + X[0] * w * c + Z[0] * (zz + z0), p[1] + X[1] * w * c + Z[1] * (zz + z0), p[2] + X[2] * w * c + Z[2] * (zz + z0));
      const n = V.norm([X[0] * c / w + Z[0] * s / (s < 0 ? d : 0.1 * d), X[1] * c / w + Z[1] * s / (s < 0 ? d : 0.1 * d), X[2] * c / w + Z[2] * s / (s < 0 ? d : 0.1 * d)]);
      belly.nrm.push(...n);
      belly.uv.push(pine[0] + (0.5 + t * 0.5) * pine[2], pine[1] + (k / sides) * pine[3]);
    }
  }
  const cc = sides + 1;
  for (const s of [back, belly]) {
    for (let r = 0; r < rows * 2; r++) for (let k = 0; k < sides; k++) {
      const a = r * cc + k, b = a + 1, c = a + cc, d = c + 1;
      s.idx.push(a, b, c, b, d, c);
    }
    merge(g, tag(s, 0, (x, y) => stS(y)));
  }
  return g;
}

/** A ring of `prof` [[r, y], ...] about the stave at parameter t0 (its own axis), tagged to flex with the limb. */
function bandAt(cell, name, t0, prof, sides = 10, uAlong = false) {
  const p = sStave(t0);
  const dir = V.norm(V.sub(sStave(Math.min(1, t0 + 0.02)), sStave(Math.max(-1, t0 - 0.02))));
  const [X, Y, Z] = basisY(dir, [0, 0, 1]);
  const ln = lathe(prof, { sides, rect: cell(name), uAlong, ry: () => 1.12 });
  place(ln, X, Y, Z, [p[0], p[1], p[2] + 0.002]);
  return tag(ln, 0, (x, y) => stS(y));
}

/** The riser: dark leather grip between brass ferrules, a horn arrow shelf. Rigid (s ~ 0). */
function riserGeo(cell) {
  const g = G();
  const gh = 0.072, R = 0.0205;
  // the leather grip, in overlapping turns
  const prof = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const y = -gh + (2 * gh) * (i / n);
    prof.push([R + (i === 0 || i === n ? 0 : i % 2 ? 0.0022 : 0.0012), y]);
  }
  merge(g, tag(lathe(prof, { sides: 10, rect: cell('leatherDark'), uAlong: false, ry: () => 1.1 }), 0, (x, y) => stS(y)));
  // brass ferrules either end, a raised lip each
  for (const [y0, y1] of [[gh, gh + 0.022], [-gh - 0.022, -gh]]) {
    const f = lathe([[R - 0.001, y0], [R + 0.0032, y0 + 0.002], [R + 0.0026, (y0 + y1) / 2], [R + 0.0034, y1 - 0.002], [R - 0.002, y1]], { sides: 10, rect: cell('brass'), uAlong: false, ry: () => 1.1 });
    merge(g, tag(f, 0, (x, y) => stS(y)));
  }
  // the horn arrow shelf over the grip, a small wedge on the left (the arrow's) side
  const sh = lathe([[0.0005, -0.012], [0.0095, -0.008], [0.011, 0.0], [0.0085, 0.008], [0.0005, 0.011]], { sides: 6, rect: cell('horn'), uAlong: true });
  place(sh, [0, 1, 0], [-1, 0, 0], [0, 0, 1], [-0.017, gh + 0.03, 0.004]);
  merge(g, tag(sh, 0, () => 0));
  return g;
}

/** A box between two corners in the riser's frame (rigid). `rect` an atlas cell. */
function box(cell, name, [x0, y0, z0], [x1, y1, z1]) {
  const g = G();
  const r = cell(name);
  const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 3, 2, 1, [0, 0, -1]], [4, 5, 6, 7, [0, 0, 1]], [0, 1, 5, 4, [0, -1, 0]], [3, 7, 6, 2, [0, 1, 0]], [0, 4, 7, 3, [-1, 0, 0]], [1, 2, 6, 5, [1, 0, 0]]];
  for (const [a, b, c, d, nn] of faces) {
    const o = g.pos.length / 3;
    for (const [i, uv] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [d, [0, 1]]]) {
      g.pos.push(...P[i]); g.nrm.push(...nn); g.uv.push(r[0] + uv[0] * r[2], r[1] + uv[1] * r[3]);
    }
    g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return tag(g, 0, () => 0);
}

/**
 * The sight vane: a bronze frame on the riser's outer (+X) face above the grip, standing out 3 cm: two uprights, a top
 * and a foot bar, and between them one hair (a 1 mm bronze wire) down its middle. The archer's eye sees the hair
 * against the target at the cheek: an open sight, as on a plane table's alidade.
 * (fix round, the eye judge at a1ee44f9: "a thin bracket you barely see") the frame is half again as wide and tall
 * (48 x 132 mm, was 24 x 92) with 7 mm bars, and its outer edges carry a polished brass bevel that takes the low sun:
 * a lit edge that draws the frame at arm's length. Still a vane: no lens, no ring, nothing that glints like glass.
 */
function vaneGeo(cell) {
  const g = G();
  const x0 = 0.022, x1 = 0.070;           // out from the riser's face
  const y0 = 0.098, y1 = 0.230;           // over the upper ferrule
  const zc = 0.006, zt = 0.0028;          // a bronze plate, edge-on to the arrow line
  const bar = 0.007, lip = 0.0018;        // the frame's bars; the polished bevel on its outer edges
  // the mount: a bronze strap round the riser to the frame's foot, and a brace to its top
  merge(g, box(cell, 'bronzeCast', [0.012, y0 - 0.012, zc - 0.008], [x0 + 0.002, y0 + 0.006, zc + 0.008]));
  merge(g, box(cell, 'bronzeCast', [0.012, y1 - 0.016, zc - 0.005], [x0 + 0.002, y1 - 0.004, zc + 0.005]));
  // uprights, top, foot
  merge(g, box(cell, 'bronzeCast', [x0, y0, zc - zt], [x0 + bar, y1, zc + zt]));
  merge(g, box(cell, 'bronzeCast', [x1 - bar, y0, zc - zt], [x1, y1, zc + zt]));
  merge(g, box(cell, 'bronzeCast', [x0, y1 - bar, zc - zt], [x1, y1, zc + zt]));
  merge(g, box(cell, 'bronzeCast', [x0, y0, zc - zt], [x1, y0 + bar, zc + zt]));
  // the lit edge: a polished brass bevel round the frame's outside, proud of the plate on both faces
  merge(g, box(cell, 'brass', [x1, y0 - lip, zc - zt - lip], [x1 + lip, y1 + lip, zc + zt + lip]));
  merge(g, box(cell, 'brass', [x0 - lip, y0 - lip, zc - zt - lip], [x0, y1 + lip, zc + zt + lip]));
  merge(g, box(cell, 'brass', [x0, y1, zc - zt - lip], [x1, y1 + lip, zc + zt + lip]));
  merge(g, box(cell, 'brass', [x0, y0 - lip, zc - zt - lip], [x1, y0, zc + zt + lip]));
  // the one hair, down the middle of the slot
  const xm = (x0 + x1) / 2;
  merge(g, box(cell, 'brass', [xm - 0.0007, y0 + bar, zc - 0.0007], [xm + 0.0007, y1 - bar, zc + 0.0007]));
  // two bronze ticks each side of the hair: the stadia's centre mark and one above it
  const ym = (y0 + y1) / 2;
  for (const yy of [ym, ym + 0.03]) {
    merge(g, box(cell, 'bronzeCast', [x0 + bar, yy - 0.001, zc - 0.001], [x0 + bar + 0.007, yy + 0.001, zc + 0.001]));
    merge(g, box(cell, 'bronzeCast', [x1 - bar - 0.007, yy - 0.001, zc - 0.001], [x1 - bar, yy + 0.001, zc + 0.001]));
  }
  return { g, at: [xm, ym, zc] };
}

/** The tips: bronze ferrules on the recurve and grooved horn nocks past them. */
function tipsGeo(cell) {
  const g = G();
  for (const sgn of [1, -1]) {
    // a cord lashing at the limb's root, over the glue line
    merge(g, bandAt(cell, 'cord', sgn * 0.17, [[0.0185, -0.012], [0.0205, -0.008], [0.019, -0.002], [0.0205, 0.004], [0.0185, 0.012]], 10));
    // bronze ferrule where the recurve starts
    merge(g, bandAt(cell, 'bronzeCast', sgn * 0.86, [[0.0088, -0.016], [0.0108, -0.012], [0.0102, 0.0], [0.0108, 0.012], [0.0086, 0.017]], 8));
    const tip = sStave(sgn);
    const dirT = V.norm(V.sub(sStave(sgn), sStave(sgn * 0.96)));
    const [X2, Y2, Z2] = basisY(dirT, [0, 0, 1]);
    const nk = lathe([[0.0088, -0.03], [0.0096, -0.018], [0.0092, -0.006], [0.0066, -0.002], [0.0064, 0.006], [0.0088, 0.012], [0.0068, 0.028], [0.001, 0.044]], { sides: 8, rect: cell('horn'), uAlong: true });
    place(nk, X2, Y2, Z2, tip);
    merge(g, tag(nk, 0, (x, y) => stS(y)));
  }
  return g;
}

/** A ranging rod's paint on the upper limb's back: three 0.1 m bands, vermilion, white, vermilion (the 'graduated' cell). */
function paintGeo(cell) {
  const g = G();
  const rect = cell('graduated');
  // the cell is three bands along u; one lathe spanning t 0.22-0.42 of the upper limb, its u across all three
  const prof = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = 0.22 + 0.2 * (i / n);
    prof.push(t);
  }
  const sides = 10;
  const rows = prof.length;
  for (let i = 0; i < rows; i++) {
    const t = prof[i], a = Math.abs(t);
    const p = sStave(t), p2 = sStave(t + 0.01), p1 = sStave(t - 0.01);
    const T = V.norm(V.sub(p2, p1));
    const X = V.norm(V.cross(T, [0, 0, 1]));
    const Z = V.cross(X, T);
    const w = ((a < 0.1 ? 0.0175 : 0.0175 + 0.0075 * Math.sin(Math.min(1, (a - 0.1) / 0.22) * Math.PI / 2)) * (1 - 0.66 * Math.pow(a, 2.4))) + 0.0006;
    const d = ((a < 0.1 ? 0.0165 : 0.0128) * (1 - 0.5 * Math.pow(a, 2.0))) * 0.62 + 0.0006;
    for (let k = 0; k <= sides; k++) {
      // the back's upper half only (th 0..pi): the paint is on the back, toward the target
      const th = (k / sides) * Math.PI, c = Math.cos(th), s = Math.sin(th);
      const zz = d * s + 0.004;
      g.pos.push(p[0] + X[0] * w * c + Z[0] * zz, p[1] + X[1] * w * c + Z[1] * zz, p[2] + X[2] * w * c + Z[2] * zz);
      g.nrm.push(...V.norm([X[0] * c / w + Z[0] * s / d, X[1] * c / w + Z[1] * s / d, X[2] * c / w + Z[2] * s / d]));
      g.uv.push(rect[0] + (i / (rows - 1)) * rect[2], rect[1] + (k / sides) * rect[3]);
    }
  }
  const cc = sides + 1;
  for (let r = 0; r < rows - 1; r++) for (let k = 0; k < sides; k++) {
    const a = r * cc + k, b = a + 1, c = a + cc, d = c + 1;
    g.idx.push(a, b, c, b, d, c);
  }
  return tag(g, 0, (x, y) => stS(y));
}

/** The string, tip to tip at brace: kind 1, s = -1 .. 1 (the vertex program draws it). A served centre. */
function stringGeo(cell) {
  const g = G();
  const rect = cell('string');
  const tip = sStave(1);
  const rows = 10, sides = 4, R = 0.0016, RS = 0.0027;
  for (let r = 0; r <= rows * 2; r++) {
    const s = -1 + r / rows;
    const y = s * (tip[1] + 0.006);
    const rad = Math.abs(s) < 0.08 ? RS : R;
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * Math.PI * 2;
      g.pos.push(Math.cos(th) * rad, y, tip[2] + Math.sin(th) * rad);
      g.nrm.push(Math.cos(th), 0, Math.sin(th));
      g.uv.push(rect[0] + (0.5 + s * 0.5) * rect[2], rect[1] + (k / sides) * rect[3]);
      g.bw.push(1, s);
    }
  }
  const cc = sides + 1;
  for (let r = 0; r < rows * 2; r++) for (let k = 0; k < sides; k++) {
    const a = r * cc + k, b = a + 1, c = a + cc, d = c + 1;
    g.idx.push(a, b, c, b, d, c);
  }
  return g;
}

export async function build({ out = ROOT } = {}) {
  const T = weaponTrim();
  const cell = (n) => T.rect(n);
  const vane = vaneGeo(cell);
  const g = G();
  for (const part of [staveGeo(cell), riserGeo(cell), tipsGeo(cell), paintGeo(cell), vane.g, stringGeo(cell), arrowGeo(cell, ARROW_LEN)]) merge(g, part);
  const doc = new Document();
  const buf = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const nrm = new Float32Array(g.nrm);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  const mat = doc.createMaterial('MI_Armory_Atlas').setMetallicFactor(1).setRoughnessFactor(1);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos)))
    .setAttribute('NORMAL', acc('VEC3', nrm))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(g.uv)))
    .setAttribute('_BW', acc('VEC2', new Float32Array(g.bw)))
    .setIndices(acc('SCALAR', new Uint32Array(g.idx)))
    .setMaterial(mat);
  const node = doc.createNode('bow-sighting').setMesh(doc.createMesh('bow-sighting').addPrimitive(prim));
  const top = sStave(1), bot = sStave(-1);
  const sockets = { grip: [0, 0, 0], nock: [0, 0, top[2]], string_top: top, string_bottom: bot, stow: [0, 0, 0], tip: [0, 0, top[2] + ARROW_LEN], vane: vane.at };
  for (const [s, p] of Object.entries(sockets)) node.addChild(doc.createNode(s).setTranslation(p.map((v) => +v.toFixed(5))));
  doc.createScene('scene').addChild(node);
  const tris = g.idx.length / 3;
  return writeSkinned(doc, path.join(out, OUTPUTS[0]), {
    compress: false,
    provenance: { recipe: RECIPE, sources: ['armory-generated'], licence: 'project-original' },
    extras: { r5Weapon: { id: 'sighting', class: 'bow', name: 'Sighting Bow', length: SBOW.length, braceZ: +top[2].toFixed(4), arrowLen: ARROW_LEN, tipY: +(top[1] + 0.035).toFixed(4), tipK: SBOW.tipK, tipC: SBOW.tipC, sockets: Object.keys(sockets), atlas: 'weapon', tris } },
  });
}
