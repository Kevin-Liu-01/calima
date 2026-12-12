/**
 * CALIMA — recipe: the Bronze Gaff, held (M4 area G-a; bible §8.1 "Bronze Gaff (craft: a Screed ram cylinder)";
 * §16: made at Oro's forge). The same contract as the Boat Gaff (gaff-boat.mjs, ./lib/orokit-geo.mjs): +Y along the
 * haft from the butt, the hook out on +Z curling back toward the hand, sockets butt, grip, grip2, head, hookTip, tip,
 * stow at the Boat Gaff's hand places, so the gaff layer holds it where it holds the Boat Gaff.
 *
 * OUTPUT public/models/armory/gaff-bronze.glb — ONE mesh, no textures (the shared weapon atlas at runtime).
 *
 * What it reads as at 3 m, against the Boat Gaff beside it (an original design, from the Instrument's own part):
 *   - THE RAM. The head is a Screed ram cylinder cut down: a planished bronze barrel (0.15 m, 0.050 m across) where the
 *     Boat Gaff has a slim socket, with the Screed's own seal read: a dark rubber collar between two brass rings near
 *     its root. The piston rod comes out of its top as the beak, polished, ending in a square point.
 *   - THE HOOK. Forged from the ram's rod-end eye: heavier and deeper than the Boat Gaff's (a 0.038 m bight against
 *     0.030), its inner edge honed, and a short back-spur on the other side of the barrel (a second bite for the pull).
 *   - THE GRIP. Dark oiled leather (the forge's grip, as the Counterweight Lance's), carmine whipping, a bronze
 *     rod-end knob at the butt with a brass ring through it.
 */
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { ROOT, writeSkinned } from '../lib/human/face.mjs';
import { weaponTrim } from '../armor/lib/weaponatlas.mjs';
import { G, merge, lathe, place, basisY } from '../armor/lib/weapongeo.mjs';

export const LANE = 'armory';
export const OUTPUTS = ['public/models/armory/gaff-bronze.glb'];
const RECIPE = 'tools/build/recipes/weapons/gaff-bronze.mjs';

export const BGAFF = {
  // (fix round, AV1: 0.640 -> 0.625, the Boat Gaff's length. At 0.640 the beak's point rose 0.005 m over her shoulder
  // line for one step of the second light in gaff-bench's lightsThenHookRip, at the idle phase the full run reaches it)
  length: 0.625, r: 0.0152, rHead: 0.0138,
  grip: [0.030, 0.176],
  // (fix round: the barrel 0.043 -> 0.050 m across, so the ram reads against the Boat Gaff's slim socket at 3 m)
  ram: [0.392, 0.545], ramR: 0.025,
  seal: [0.418, 0.440],
};
const HOOK = { cy: 0.522, cz: 0.058, rho: 0.038, a0: 165, a1: -58 };
const hookAt = (deg) => { const a = deg * Math.PI / 180; return [0, HOOK.cy + HOOK.rho * Math.sin(a), HOOK.cz + HOOK.rho * Math.cos(a)]; };
export const BGAFF_SOCKETS = {
  butt: [0, 0, 0], grip: [0, 0.098, 0], grip2: [0, 0.36, 0], head: [0, 0.50, 0],
  hookTip: hookAt(HOOK.a1), tip: [0, BGAFF.length, 0], stow: [0, 0.205, 0],
};

const nrmz = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A tube along centreline P with an elliptical section (rx across the hook's plane, ry in it), u along. */
function sweep(P, rx, ry, side, rect, sides = 7) {
  const g = G();
  const n = P.length;
  let len = 0; const acc = [0];
  for (let i = 1; i < n; i++) { len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); acc.push(len); }
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    const T = nrmz([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const S = side[i], X = nrmz(cross(T, S));
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      g.pos.push(P[i][0] + X[0] * rx[i] * c + S[0] * ry[i] * s, P[i][1] + X[1] * rx[i] * c + S[1] * ry[i] * s, P[i][2] + X[2] * rx[i] * c + S[2] * ry[i] * s);
      g.nrm.push(...nrmz([X[0] * c / rx[i] + S[0] * s / ry[i], X[1] * c / rx[i] + S[1] * s / ry[i], X[2] * c / rx[i] + S[2] * s / ry[i]]));
      g.uv.push(rect[0] + (len ? acc[i] / len : 0) * rect[2], rect[1] + (k / sides) * rect[3]);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1;
    g.idx.push(a, c, b, b, c, d);
  }
  return g;
}

/** A hook arc from deg a0 to a1 about (cy, cz) radius rho, on the +Z side (sign 1) or mirrored to -Z (sign -1). */
function hookTube(cell, H, sign, N, rxK, ryK) {
  const P = [], rx = [], ry = [], side = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N, deg = H.a0 + (H.a1 - H.a0) * f, a = deg * Math.PI / 180;
    const p = [0, H.cy + H.rho * Math.sin(a), sign * (H.cz + H.rho * Math.cos(a))];
    if (i === 0) p[2] = sign * Math.min(Math.abs(p[2]), BGAFF.ramR - 0.002);
    P.push(p);
    const t = Math.pow(f, 0.85);
    rx.push(rxK * (1 - 0.76 * t) + 0.0009);
    ry.push(ryK * (1 - 0.86 * t) + 0.0009);
    side.push([0, Math.sin(a), sign * Math.cos(a)]);
  }
  const g = sweep(P, rx, ry, side, cell('bronzeBlade'), 7);
  const tip = P[N], prev = P[N - 1];
  merge(g, place(lathe([[rx[N], 0], [0.0002, 0.005]], { sides: 4, rect: cell('bronzeBlade') }), ...basisY(nrmz([tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]]), [1, 0, 0]), tip));
  return g;
}

export function bronzeGaffGeo(cell) {
  const g = G();
  const L = BGAFF, sides = 12;
  const hr = (y) => L.r + (L.rHead - L.r) * Math.max(0, Math.min(1, (y - L.grip[1]) / (L.ram[0] - L.grip[1])));
  // the butt: the ram's rod-end knob, a brass ring through its eye (the wrist loop's ring)
  merge(g, lathe([[0.0005, 0], [0.010, 0.002], [0.0195, 0.008], [0.0215, 0.016], [0.0205, 0.024], [L.r + 0.002, 0.029], [L.r + 0.0008, 0.032]],
    { sides: 14, rect: cell('bronzeCast'), uAlong: true }));
  {
    const ring = [];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; ring.push([0.0215 + 0.0105 * Math.cos(a), -0.0045 + 0.0105 * Math.sin(a), 0]); }
    const side = ring.map((p) => nrmz([p[0] - 0.0215, p[1] + 0.0045, 0]));
    merge(g, sweep(ring, ring.map(() => 0.0022), ring.map(() => 0.0022), side.map((s) => [s[0], s[1], s[2]]), cell('brass'), 5));
  }
  // the leather grip, ridged
  {
    const prof = [], rows = 20;
    for (let i = 0; i <= rows; i++) {
      const y = L.grip[0] + (L.grip[1] - L.grip[0]) * (i / rows);
      const bump = i === 0 || i === rows ? 0.0008 : (i % 2 ? 0.0028 : 0.0019);
      prof.push([hr(y) + bump, y]);
    }
    merge(g, lathe(prof, { sides, rect: cell('leatherDark'), uAlong: false }));
  }
  // carmine whipping at the grip's top
  {
    const prof = [];
    for (let i = 0; i <= 6; i++) { const y = L.grip[1] + 0.0045 * i; prof.push([hr(y) + (i % 2 ? 0.0027 : 0.0015), y]); }
    merge(g, lathe(prof, { sides, rect: cell('carmine'), uAlong: false }));
  }
  // the pine haft up into the ram
  {
    const y0 = L.grip[1] - 0.002, y1 = L.ram[0] + 0.006, rows = 4, prof = [];
    for (let i = 0; i <= rows; i++) { const y = y0 + (y1 - y0) * (i / rows); prof.push([hr(y), y]); }
    merge(g, lathe(prof, { sides, rect: cell('pine'), uRange: [0.1, 0.6] }));
  }
  // the ram cylinder: a bronze barrel, brass end rings, the dark seal collar between two brass rings near its root
  const R = L.ramR;
  // (fix round, the judge: "the head looks dark brown, not bronze": the cast cell is half green-black patina. The barrel
  // takes the planished blade bronze's bright band round its girth, so it turns in the light as a machined part does)
  const BARREL = { sides: 16, rect: cell('bronzeBlade'), uAlong: true, vRange: [0.78, 0.90] };
  merge(g, lathe([[L.rHead + 0.0008, L.ram[0]], [R - 0.002, L.ram[0] + 0.004], [R, L.ram[0] + 0.010], [R, L.seal[0] - 0.006]], BARREL));
  merge(g, lathe([[R, L.seal[0] - 0.006], [R + 0.0032, L.seal[0] - 0.005], [R + 0.0032, L.seal[0] - 0.001], [R + 0.001, L.seal[0]]],
    { sides: 14, rect: cell('brass'), uAlong: false }));
  merge(g, lathe([[R + 0.001, L.seal[0]], [R + 0.0026, L.seal[0] + 0.004], [R + 0.0030, (L.seal[0] + L.seal[1]) / 2], [R + 0.0026, L.seal[1] - 0.004], [R + 0.001, L.seal[1]]],
    { sides: 14, rect: cell('leatherDark'), uAlong: false }));
  merge(g, lathe([[R + 0.001, L.seal[1]], [R + 0.0032, L.seal[1] + 0.001], [R + 0.0032, L.seal[1] + 0.005], [R, L.seal[1] + 0.006]],
    { sides: 14, rect: cell('brass'), uAlong: false }));
  merge(g, lathe([[R, L.seal[1] + 0.006], [R, L.ram[1] - 0.014], [R + 0.0001, L.ram[1] - 0.012]], BARREL));
  merge(g, lathe([[R + 0.0001, L.ram[1] - 0.012], [R + 0.0036, L.ram[1] - 0.010], [R + 0.0036, L.ram[1] - 0.003], [0.0105, L.ram[1]]],
    { sides: 16, rect: cell('brass'), uAlong: false }));
  // the piston rod out of its top, polished, into a square point (the beak)
  merge(g, lathe([[0.0105, L.ram[1]], [0.0085, L.ram[1] + 0.004], [0.0082, L.length - 0.050]], { sides: 10, rect: cell('bronzeBlade'), uAlong: true, vRange: [0.6, 0.9] }));
  merge(g, lathe([[0.0098, L.length - 0.050], [0.0090, L.length - 0.040], [0.0060, L.length - 0.020], [0.0004, L.length]],
    { sides: 4, phase: Math.PI / 4, rect: cell('bronzeBlade'), uAlong: true, vRange: [0, 0.6] }));
  // the hook (+Z) and the back-spur (-Z, short)
  merge(g, hookTube(cell, HOOK, 1, 16, 0.0075, 0.0118));
  merge(g, hookTube(cell, { cy: 0.506, cz: 0.034, rho: 0.020, a0: 165, a1: 10 }, -1, 8, 0.0062, 0.0090));
  return g;
}

export async function build({ out = ROOT } = {}) {
  const T = weaponTrim();
  const g = bronzeGaffGeo((n) => T.rect(n));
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
    .setIndices(acc('SCALAR', new Uint32Array(g.idx)))
    .setMaterial(mat);
  const node = doc.createNode('gaff-bronze').setMesh(doc.createMesh('gaff-bronze').addPrimitive(prim));
  for (const [s, p] of Object.entries(BGAFF_SOCKETS)) node.addChild(doc.createNode(s).setTranslation(p.map((v) => +v.toFixed(5))));
  doc.createScene('scene').addChild(node);
  const tris = g.idx.length / 3;
  const res = await writeSkinned(doc, path.join(out, OUTPUTS[0]), {
    compress: false,
    provenance: { recipe: RECIPE, sources: ['armory-generated'], licence: 'project-original' },
    extras: { r5Weapon: { id: 'bronze', class: 'gaff', name: 'Bronze Gaff', length: BGAFF.length, madeFrom: 'ram-cylinder', sockets: Object.keys(BGAFF_SOCKETS), atlas: 'weapon', tris } },
  });
  return { ...(res || {}), tris };
}
