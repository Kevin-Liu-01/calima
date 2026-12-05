/**
 * CALIMA — recipe: rung 4, VEIL · Pit Wraps (BIBLE §8.4 the armour ladder: "hood over the wrap, rust face veil, mica
 * goggles, long black-wool coat with a frayed hem"; BUILD M2.8; M4 wave 0, debt D2). Sold at the Ninewalls counter once
 * rung 3 is hers.
 *
 * "Each rung is cut to be fitted over the one below it" (BIBLE §8.4): as rungs 2 and 3 (pan-2.mjs, pan-3.mjs), this file
 * holds ONLY the rung's own pieces, built over the Starter as the Starter ships, and src/hero/outfit.js binds the
 * Starter's set first and these over it (`r5Outfit.over`). All on the Starter's painted sheet (`sharedAtlas`: no texture
 * of its own, so wearing it loads no new image and compiles no new shader program).
 *
 *   coat     the long coat's body: the Scout's vest cut (pan-2.mjs vestInto) in the sheet's near-black leather-wool, its
 *            front edges bound in violet; under the harness, the belts and the back carry, as rung 3's jerkin is
 *   skirts   the coat's long skirts, one each side, from under the belt to just below the knee, round the OUTSIDE of each
 *            leg only: the coat stands open at the front and has a deep vent at the back, so the Starter's violet sash
 *            panels hang free through both openings (they are on the cloth solver and nothing here is). Each skirt rides
 *            the pelvis at the belt and more and more its own thigh down to the hem, so a stride or a crouch carries it.
 *            The hem is frayed: ragged tongues of uneven length, no binding
 *   hood     a deep hood over the head wrap, fitted to brea.glb's own wrap, topknot and hair (every point inside it, a
 *            clearance over them, more room behind for the hair's tail as it swings). It is open round the face and
 *            open low at the sides: below the ears it covers only the back of the neck, so the draw hand at the jaw
 *            corner (the owner's bar) stays well outside it. The wrap's tail leaves through a bound slit at the back
 *            left, where the wrap's knot is
 *   veil     a rust face veil over the nose, mouth and chin, from under the eyes to just under the chin, falling straight
 *            from the nose (it does not follow the lips), tied back under the hood's edge. Narrow: its sides stay in front
 *            of the jaw corner. The sheet has no rust cell; the veil is in its dyed carmine cloth
 *   goggles  mica goggles pushed up on the hood's brow: two bronze-rimmed cups with pale mica lenses, a bridge, and a
 *            strap round the hood
 *
 * Her outline (the rung measure, tools/gates/wrong-tide/rung4-outline.mjs): the head is a rounded hood (no topknot, no
 * scutes, no roll), the hips and thighs are wider at the sides from the front, the coat's flare stands out behind the
 * thighs from the side, and there is no satchel, tabard or shin guard.
 * Budgets: the file <= 0.15 MB (A-armory-budget); with the Starter under it <= 60 k triangles, <= 6 draws (this rung adds
 * one draw).
 */
import path from 'node:path';
import { panBase, panLayout, PAN_FIT } from '../outfit-pan-1.mjs';
import { vestInto } from './pan-2.mjs';
import { outfitDoc, writeOutfit } from './lib/output.mjs';
import { TAU } from './lib/garment.mjs';
import { Field, emptyPart, mix, sstep, clamp, V, recomputeNormals } from './lib/part.mjs';
import { romFit } from './lib/romfit.mjs';
import { bakeVertexAO } from './lib/vertexao.mjs';
import { rimTubes, backFaces } from './lib/rung1.mjs';
import { tubeInto } from './lib/smock.mjs';
import { ROOT, io } from '../lib/human/face.mjs';

export const LANE = 'armory';
export const OUTPUTS = ['public/models/armory/armor-pan-4.glb'];
const RECIPE = 'tools/build/recipes/armor/pan-4.mjs';

/**
 * The hood, drawn round a centre in her head (`c`, bind): rows from the crown (theta 0, straight up) down to `thetaMax`,
 * columns round her from the face opening's edge on one side, round the back, to the other side. `clear` its room over the
 * wrap and the hair, `back` the extra room behind (the hair's tail swings back there), `min` the least radius.
 * The face opening: `open(theta)` its half-angle from the front, in degrees: 0 over the crown, then down the temples, past
 * the ears (still covered), and wide open below them, so below the ears only the back of the neck is in the hood.
 */
export const HOOD = { c: [0, 1.655, -0.035], rows: 28, cols: 44, thetaMax: 134, clear: 0.013, back: 0.024, min: 0.1, coneDeg: 11, slit: 0.036 };
// (the end of her hair is a swinging chain with no collider: in a roll, a sprint, a jump or a climb it flies 9-14 cm out
//  through the hood's back and back-sides, at ear height and below. Shortening the hood's back to above the nape and a
//  split up its back, 24 deg each side, were both tried and did not change that; it needs a limit on the chain)
export const HOOD_OPEN = [[0, 0], [52, 0], [66, 60], [100, 70], [118, 120], [134, 132]];
/** The face veil: its top (under the eyes), its half width by height, its stand-off from the face, how fast it may fall back
 *  toward the chin from the nose (m back per m down: a cloth hanging, not a mask moulded to the lips). */
// (its lower tip, first cut to 1.505 m hanging free 7 cm in front of her throat, met the draw arm sweeping up past her
//  chin in a draw: it ends at the chin now and tucks back under it, `fallChin` below `yChin`)
export const VEIL = { yTop: 1.638, width: [[1.638, 0.055], [1.6, 0.052], [1.565, 0.038], [1.545, 0.026], [1.53, 0.01]], off: 0.006, fall: 0.42, yChin: 1.552, fallChin: 1.4, rows: 14, cols: 12 };
/** The goggles: lens radius, cup depth, their place on the hood (half-angle from the front, theta from the crown). */
export const GOGGLES = { r: 0.019, depth: 0.011, psi: 23, theta: 50, rim: 0.0035 };
/**
 * The skirts: from under the belt (`yTop`) to the hem (`yHem`, frayed `fray` further down in ragged tongues), round each
 * leg's outside from `psiBack` (behind) to `psiFront` (in front), in degrees from straight out to her side; `off` their
 * room over what is under them at the belt and at the hem (the flare); `thigh` the share of the thigh's skin at the top
 * and at the hem. `axis` each skirt's vertical axis (x out from her middle, z).
 */
export const SKIRT = { yTop: 1.025, yHem: 0.52, fray: 0.034, offTop: 0.012, legSkin: [1.03, 0.84], thighMax: 0.95, axis: [0.1, -0.035], rows: 22, cols: 18 };
/** Each skirt's span and flare. Her left: its back edge stops short of the sash's two tails (they swing out from her left
 *  hip); her right: its back edge and its flare stop short of the quiver at her right hip. Both front edges stop short of
 *  the front sash panels. */
export const SKIRT_SIDE = {
  [1]: { psiBack: -34, psiFront: 30, offHem: 0.03, tight: 0.006, back: [-60, -50], front: [60, 50] },
  [-1]: { psiBack: -24, psiFront: 18, offHem: 0.022, tight: 0.006, back: [-4, 22], front: [60, 50] },
};
// `tight`: where a skirt lies only 6 mm over the trousers (from `back[0]` to `back[1]` it eases out to its flare; likewise
// `front`). Laid tight at both edges, the legs came through the skirts in 544 frames (87 loose): only her right side,
// at the quiver, is tight. Her right: at a stride's back swing and in a climb the quiver comes within 4-12 mm of the Starter's
// own trousers; that skirt lies 6 mm over them from her side back, and flares only toward the front

const sub = (r, v0, v1) => [r[0], r[1] + r[3] * v0, r[2], r[3] * (v1 - v0)];
const tri = (s) => Math.abs((((s % 2) + 2) % 2) - 1);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lerpTable = (T, x) => {
  if (x <= T[0][0]) return T[0][1];
  for (let k = 1; k < T.length; k++) if (x <= T[k][0]) { const [x0, y0] = T[k - 1], [x1, y1] = T[k]; return mix(y0, y1, sstep(0, 1, (x - x0) / (x1 - x0)) * 0.5 + 0.5 * (x - x0) / (x1 - x0)); }
  return T[T.length - 1][1];
};
const lerpDesc = (T, y) => {
  // a table by height, highest first
  if (y >= T[0][0]) return T[0][1];
  for (let k = 1; k < T.length; k++) if (y >= T[k][0]) { const [y0, a] = T[k - 1], [y1, b] = T[k]; return mix(a, b, (y0 - y) / (y0 - y1)); }
  return T[T.length - 1][1];
};

/* ------------------------------------------------------------------ Brea's head: wrap, hair and skin at bind */

const mul4 = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
/** brea.glb's hair-and-wrap mesh at bind: each point with the name of the joint that carries most of it. */
export async function headWrapPoints() {
  const d = await (await io()).read(path.join(ROOT, 'public/models/hero/brea.glb'));
  const node = d.getRoot().listNodes().find((n) => n.getName() === 'Brea_HairWrap');
  if (!node) throw new Error('[pan-4] brea.glb has no Brea_HairWrap: the hood cannot be fitted');
  const skin = node.getSkin(), joints = skin.listJoints(), ibm = skin.getInverseBindMatrices().getArray();
  const M = joints.map((j, k) => mul4(j.getWorldMatrix(), Array.from(ibm.slice(k * 16, k * 16 + 16))));
  const prim = node.getMesh().listPrimitives()[0];
  const P = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const p = [0, 0, 0], j4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0], out = [];
  for (let i = 0; i < P.getCount(); i++) {
    P.getElement(i, p); J.getElement(i, j4); W.getElement(i, w4);
    let x = 0, y = 0, z = 0, s = 0, top = 0, wTop = -1;
    for (let k = 0; k < 4; k++) {
      const w = w4[k];
      if (w <= 0) continue;
      const m = M[j4[k]];
      s += w;
      x += w * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]);
      y += w * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]);
      z += w * (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]);
      if (w > wTop) { wTop = w; top = j4[k]; }
    }
    out.push({ p: [x / s, y / s, z / s], joint: joints[top].getName() });
  }
  return out;
}

/* ------------------------------------------------------------------ the hood */

const dirOf = (thDeg, psDeg) => { const t = thDeg * Math.PI / 180, s = psDeg * Math.PI / 180; return [Math.sin(t) * Math.sin(s), Math.cos(t), Math.sin(t) * Math.cos(s)]; };

/**
 * The hood's radius in every grid direction: the farthest point of the wrap, the hair and her head inside a small cone
 * round it, plus the clearance (and the room behind); never under `min`; smoothed so it reads as cloth over a head.
 * The wrap's tail (dyn_wrapSash_*) is not inside the hood: it leaves through the slit.
 */
function hoodRadii(points, grid) {
  const { c } = HOOD, cone = Math.cos(HOOD.coneDeg * Math.PI / 180);
  const rel = points.map((q) => { const d = V.sub(q, c), l = V.len(d); return { d: V.mul(d, 1 / (l || 1)), l }; });
  const R = grid.map((row) => row.map(({ th, ps }) => {
    const d = dirOf(th, ps);
    let r = HOOD.min;
    for (const q of rel) { const k = V.dot(q.d, d); if (k > cone) r = Math.max(r, q.l * k + HOOD.clear); }
    // behind: room for the hair's tail as it swings (most straight back, at the back of the skull and the nape)
    const behind = Math.max(0, -Math.cos(ps * Math.PI / 180)) ** 1.5 * sstep(40, 90, th) * sstep(150, 120, th);
    return r + HOOD.back * behind;
  }));
  // smooth (never in under what a direction needs)
  for (let pass = 0; pass < 4; pass++) {
    const o = R.map((row) => row.slice());
    for (let i = 1; i < R.length - 1; i++) for (let j = 0; j < R[i].length; j++) {
      const L = o[i][Math.max(0, j - 1)], Rr = o[i][Math.min(R[i].length - 1, j + 1)];
      R[i][j] = Math.max(o[i][j], 0.36 * o[i][j] + 0.16 * (o[i - 1][j] + o[i + 1][j] + L + Rr));
    }
  }
  return R;
}

function hoodInto(hood, points, tail, J, trim) {
  const { c, rows, cols, thetaMax } = HOOD;
  const grid = [];
  for (let i = 0; i <= rows; i++) {
    const th = (i / rows) * thetaMax, o = lerpTable(HOOD_OPEN, th);
    // columns from the opening's edge on her right (+psi is her left), round the back, to its edge on her left
    const row = [];
    for (let j = 0; j <= cols; j++) row.push({ th, ps: -(o + (360 - 2 * o) * (j / cols)) });
    grid.push(row);
  }
  const R = hoodRadii(points, grid);
  const jH = J('Head'), jN = J('neck_01'), jS = J('spine_03');
  const black = sub(trim.rect('strapB'), 0.3, 0.7);
  const base = hood.pos.length / 3;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const { th, ps } = grid[i][j], d = dirOf(th, ps);
    // a soft fold or two down the back of the hood, outward only
    const fold = 0.004 * Math.max(0, Math.sin(ps * Math.PI / 180 * 3 + 1.3)) * sstep(60, 120, th);
    const p = V.add(c, V.mul(d, R[i][j] + fold));
    hood.pos.push(...p); hood.nrm.push(...d);
    hood.uv.push(black[0] + black[2] * tri(j / cols * 6), black[1] + black[3] * tri(i / rows * 3));
    // the head carries it; low at the back the neck takes a share, at the nape the chest a little
    const wn = 0.6 * sstep(1.6, 1.5, p[1]), ws = 0.15 * sstep(1.52, 1.47, p[1]);
    hood.jnt.push(jH, jN, jS, 0); hood.wgt.push(1 - wn - ws, wn, ws, 0);
  }
  const cc = cols + 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = base + i * cc + j, b = a + 1, d = a + cc, e = d + 1;
    const m = V.mul(V.add(V.add(hood.pos.slice(a * 3, a * 3 + 3), hood.pos.slice(e * 3, e * 3 + 3)), V.mul(V.add(hood.pos.slice(b * 3, b * 3 + 3), hood.pos.slice(d * 3, d * 3 + 3)), 1)), 0.25);
    // the slit the wrap's tail leaves by
    if (tail.some((q) => V.len(V.sub(q, m)) < HOOD.slit)) continue;
    if (i === 0) { hood.idx.push(a, d, e); continue; }    // the crown: one point
    hood.idx.push(a, d, b, b, d, e);
  }
  // wound outward (away from the centre)
  for (let t = 0; t < hood.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const k = hood.idx[t + q] * 3; return [hood.pos[k], hood.pos[k + 1], hood.pos[k + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (V.len(n) > 1e-12 && V.dot(n, V.sub(g, c)) < 0) { const q = hood.idx[t + 1]; hood.idx[t + 1] = hood.idx[t + 2]; hood.idx[t + 2] = q; }
  }
  // (normals AFTER the winding: computed before it, the hood's back shaded inside out, pale grey from behind in F48-back)
  // the front seam over the crown (the first and last columns meet at the front, above the brow): one normal there
  recomputeNormals(hood);
  const key = (k) => `${Math.round(hood.pos[k * 3] * 1e4)},${Math.round(hood.pos[k * 3 + 1] * 1e4)},${Math.round(hood.pos[k * 3 + 2] * 1e4)}`;
  const groups = new Map();
  for (let k = base; k < hood.pos.length / 3; k++) { const g = key(k); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(k); }
  for (const ks of groups.values()) {
    if (ks.length < 2) continue;
    const n = V.norm(ks.reduce((s, k) => V.add(s, hood.nrm.slice(k * 3, k * 3 + 3)), [0, 0, 0]));
    for (const k of ks) { hood.nrm[k * 3] = n[0]; hood.nrm[k * 3 + 1] = n[1]; hood.nrm[k * 3 + 2] = n[2]; }
  }
  return { grid, R };
}

/* ------------------------------------------------------------------ the veil */

/** The front of her face at bind: the largest z of her skin within 6 mm of (x, y), or null. */
function faceZ(face, x, y) {
  let z = -Infinity;
  for (const q of face) if (Math.abs(q[0] - x) < 0.006 && Math.abs(q[1] - y) < 0.006 && q[2] > z) z = q[2];
  return Number.isFinite(z) ? z : null;
}

function veilInto(veil, ties, face, under, J, trim) {
  const { rows, cols, off, fall } = VEIL, jH = J('Head');
  const yBot = VEIL.width[VEIL.width.length - 1][0];
  const rust = trim.rect('carmine');
  const Z = [];
  for (let r = 0; r <= rows; r++) {
    const y = mix(VEIL.yTop, yBot, r / rows), w = lerpDesc(VEIL.width, y), row = [];
    for (let k = 0; k <= cols; k++) {
      const x = mix(-w, w, k / cols);
      let z = faceZ(face, x, y);
      // nothing under it (below the chin): it hangs on from the row above
      if (z == null) z = -Infinity;
      row.push({ x, y, z: z + off });
    }
    Z.push(row);
  }
  // falls from the nose: a column never recedes faster than `fall` m per m down
  for (let r = 1; r <= rows; r++) for (let k = 0; k <= cols; k++) {
    const up = Z[r - 1][k], dy = up.y - Z[r][k].y;
    Z[r][k].z = Math.max(Z[r][k].z, up.z - (Z[r][k].y < VEIL.yChin ? VEIL.fallChin : fall) * dy);
  }
  // and never into what lies under its lower edge (the scarf, the collar)
  for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
    const q = Z[r][k], near = under.nearest(q.x, q.y, q.z, 1)[0];
    if (near && near.d < 0.008 && q.z < near.p.z + 0.008) q.z = near.p.z + 0.008;
  }
  // one gentle fold down from each cheek
  const base = veil.pos.length / 3;
  for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
    const q = Z[r][k], u = k / cols, t = r / rows;
    const fold = 0.0025 * Math.sin(u * Math.PI * 3) * sstep(0.2, 0.8, t);
    veil.pos.push(q.x, q.y, q.z + fold); veil.nrm.push(0, 0, 1);
    veil.uv.push(rust[0] + rust[2] * (0.1 + 0.8 * u), rust[1] + rust[3] * (0.1 + 0.8 * t));
    veil.jnt.push(jH, 0, 0, 0); veil.wgt.push(1, 0, 0, 0);
  }
  const cc = cols + 1;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const a = base + r * cc + k, b = a + 1, d = a + cc, e = d + 1;
    veil.idx.push(a, b, d, b, e, d);
  }
  recomputeNormals(veil);
  for (let t = 0; t < veil.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const k = veil.idx[t + q] * 3; return [veil.pos[k], veil.pos[k + 1], veil.pos[k + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0]));
    if (n[2] < 0) { const q = veil.idx[t + 1]; veil.idx[t + 1] = veil.idx[t + 2]; veil.idx[t + 2] = q; }
  }
  recomputeNormals(veil);
  // the ties: from each top corner back along the cheek, over the cheekbone to under the hood's edge in front of the ear
  for (const s of [1, -1]) {
    const top = Z[0][s > 0 ? cols : 0], path = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, x = s * mix(Math.abs(top.x), 0.08, t), y = mix(top.y, 1.655, t);
      let z = mix(top.z - 0.004, -0.004, t);
      const fz = faceZ(face, x, y);
      if (fz != null) z = Math.max(z, fz + 0.004);
      path.push([x, y, z]);
    }
    tubeInto(ties, path, 0.0032, { sides: 5, rect: rust, joint: jH, tile: 0.08 });
  }
  recomputeNormals(ties);
}

/* ------------------------------------------------------------------ the goggles */

function gogglesInto(cups, lenses, strap, hoodGrid, J, trim) {
  const { c, thetaMax } = HOOD, G = GOGGLES, jH = J('Head');
  const bronze = trim.rect('bronze'), lowBronze = [bronze[0], bronze[1], bronze[2], bronze[3] * 0.45], mica = trim.rect('crust'), band = sub(trim.rect('strapB'), 0.25, 0.75);
  // the hood's radius in a direction (the grid's nearest row, the column read by its angle)
  const radiusAt = (th, ps) => {
    const i = Math.round((th / thetaMax) * HOOD.rows), row = hoodGrid.grid[Math.max(0, Math.min(HOOD.rows, i))], Rr = hoodGrid.R[Math.max(0, Math.min(HOOD.rows, i))];
    let best = 0, bd = Infinity;
    row.forEach((g, j) => { let dd = Math.abs((((g.ps - ps) % 360) + 540) % 360 - 180); if (dd < bd) { bd = dd; best = j; } });
    return Rr[best];
  };
  for (const s of [1, -1]) {
    const d = dirOf(G.theta, s * G.psi), n = d;
    const at = V.add(c, V.mul(d, radiusAt(G.theta, s * G.psi) + 0.002));
    const X = V.norm(V.cross([0, 1, 0], n)), Y = V.norm(V.cross(n, X));
    // the cup: a short tube round the lens, its outer lip a rolled bronze rim
    const ring = (rr, h) => { const o = []; for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; o.push(V.add(V.add(at, V.mul(n, h)), V.add(V.mul(X, Math.cos(a) * rr), V.mul(Y, Math.sin(a) * rr)))); } return o; };
    const b0 = cups.pos.length / 3, rings = [ring(G.r * 1.06, 0), ring(G.r * 1.03, G.depth * 0.6), ring(G.r, G.depth)];
    for (const [q, rg] of rings.entries()) for (const p of rg) { cups.pos.push(...p); cups.nrm.push(...V.norm(V.sub(p, V.add(at, V.mul(n, q * G.depth * 0.5))))); cups.uv.push(lowBronze[0] + lowBronze[2] * hash(p[0] * 97 + q), lowBronze[1] + lowBronze[3] * 0.5); cups.jnt.push(jH, 0, 0, 0); cups.wgt.push(1, 0, 0, 0); }
    for (let q = 0; q < 2; q++) for (let k = 0; k < 18; k++) { const a = b0 + q * 18 + k, b = b0 + q * 18 + (k + 1) % 18, d2 = a + 18, e = b + 18; cups.idx.push(a, b, d2, b, e, d2); }
    tubeInto(cups, rings[2].map((p) => V.add(p, V.mul(n, 0.0008))), G.rim, { sides: 5, closed: true, rect: bronze, joint: jH, tile: 0.03 });
    // the lens: a pale mica disc set 2 mm into the cup
    const l0 = lenses.pos.length / 3, lc = V.add(at, V.mul(n, G.depth - 0.002));
    lenses.pos.push(...lc); lenses.nrm.push(...n); lenses.uv.push(mica[0] + mica[2] * 0.5, mica[1] + mica[3] * 0.5); lenses.jnt.push(jH, 0, 0, 0); lenses.wgt.push(1, 0, 0, 0);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU, p = V.add(lc, V.add(V.mul(X, Math.cos(a) * G.r * 0.97), V.mul(Y, Math.sin(a) * G.r * 0.97)));
      lenses.pos.push(...p); lenses.nrm.push(...n); lenses.uv.push(mica[0] + mica[2] * (0.5 + 0.45 * Math.cos(a)), mica[1] + mica[3] * (0.5 + 0.45 * Math.sin(a))); lenses.jnt.push(jH, 0, 0, 0); lenses.wgt.push(1, 0, 0, 0);
    }
    for (let k = 0; k < 18; k++) lenses.idx.push(l0, l0 + 1 + k, l0 + 1 + (k + 1) % 18);
  }
  // the bridge between the cups, over the hood's brow
  {
    const pts = [];
    for (let k = 0; k <= 6; k++) { const ps = mix(-GOGGLES.psi + 9, GOGGLES.psi - 9, k / 6), d = dirOf(G.theta, ps); pts.push(V.add(c, V.mul(d, radiusAt(G.theta, ps) + 0.006))); }
    tubeInto(cups, pts, 0.003, { sides: 5, rect: bronze, joint: jH, tile: 0.04 });
  }
  // the strap: round the hood from each cup's outer side to the back, lying on it
  for (const s of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const ps = s * mix(GOGGLES.psi + 16, 180, k / 16), th = G.theta + 8 * sstep(0, 1, k / 16), d = dirOf(th, ps); pts.push(V.add(c, V.mul(d, radiusAt(th, ps) + 0.0025))); }
    tubeInto(strap, pts, 0.0045, { sides: 4, rect: band, joint: jH, tile: 0.12 });
  }
  for (const p of [cups, lenses, strap]) recomputeNormals(p);
  for (let t = 0; t < lenses.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const k = lenses.idx[t + q] * 3; return [lenses.pos[k], lenses.pos[k + 1], lenses.pos[k + 2]]; });
    const nn = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (V.dot(nn, V.sub(g, c)) < 0) { const q = lenses.idx[t + 1]; lenses.idx[t + 1] = lenses.idx[t + 2]; lenses.idx[t + 2] = q; }
  }
  recomputeNormals(lenses);
}

/* ------------------------------------------------------------------ the skirts */

/**
 * The radius each skirt needs at (y, psi): out over everything under it (`under`: trousers, the top's skirt, knee pads,
 * straps), in under what lies over it (`over`: belts, pouches, the sash and its tails, the sash panels), by bearing round
 * the skirt's own axis. Returns { r, conflict } per cell.
 */
function radialMinMax(parts, ax, az, side, y, psi, dy, dpsi, mode) {
  let r = mode === 'max' ? 0 : Infinity;
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) {
    const x = p.pos[i], yy = p.pos[i + 1], z = p.pos[i + 2];
    if (Math.abs(yy - y) > dy) continue;
    const rx = (x - ax) * side, rz = z - az;
    const a = Math.atan2(rz, rx) * 180 / Math.PI;
    if (Math.abs(a - psi) > dpsi) continue;
    if (side * x < 0.005) continue;
    const rr = Math.hypot(rx, rz);
    r = mode === 'max' ? Math.max(r, rr) : Math.min(r, rr);
  }
  return r;
}

function skirtsInto(skirt, under, over, J, trim) {
  const S = SKIRT, jP = J('pelvis');
  const black = sub(trim.rect('strapB'), 0.3, 0.7);
  const report = { conflicts: 0, cells: 0, worst: 0 };
  for (const side of [1, -1]) {
    const ax = side * S.axis[0], az = S.axis[1], Sd = SKIRT_SIDE[side], jT = J(side > 0 ? 'thigh_l' : 'thigh_r');
    const RR = [];
    for (let r = 0; r <= S.rows; r++) {
      const t = r / S.rows, y = mix(S.yTop, S.yHem, t), row = [];
      for (let k = 0; k <= S.cols; k++) {
        const psi = mix(Sd.psiBack, Sd.psiFront, k / S.cols);
        const inner = Math.max(0.07, radialMinMax(under, ax, az, side, y, psi, 0.016, 9, 'max'));
        const outer = radialMinMax(over, ax, az, side, y, psi, 0.016, 9, 'min');
        // the flare: close under the belt, out over the hips, then the hem stands off
        let rr = inner + mix(S.offTop, Sd.offHem, sstep(0, 1, t));
        rr = inner + mix(Sd.tight, rr - inner, sstep(Sd.back[0], Sd.back[1], psi) * sstep(Sd.front[0], Sd.front[1], psi));
        report.cells++;
        if (Number.isFinite(outer) && rr > outer - 0.005) {
          if (outer - 0.005 >= inner + 0.004) rr = outer - 0.005;
          else { report.conflicts++; report.worst = Math.max(report.worst, inner + 0.004 - (outer - 0.005)); rr = inner + 0.004; (report.at ||= []).push([side, +y.toFixed(3), Math.round(psi), +inner.toFixed(3), +outer.toFixed(3)]); }
        }
        row.push({ y, psi, rr, inner });
      }
      RR.push(row);
    }
    // a skirt hangs: each column's radius never falls back faster than the cloth could (no tucks under the hips), then
    // smoothed (never under what it lies on)
    for (let pass = 0; pass < 3; pass++) {
      for (let r = 1; r <= S.rows; r++) for (let k = 0; k <= S.cols; k++) RR[r][k].rr = Math.max(RR[r][k].rr, RR[r - 1][k].rr - 0.35 * (RR[r - 1][k].y - RR[r][k].y));
      const o = RR.map((row) => row.map((q) => q.rr));
      for (let r = 1; r < S.rows; r++) for (let k = 1; k < S.cols; k++) RR[r][k].rr = Math.max(RR[r][k].inner + 0.004, 0.4 * o[r][k] + 0.15 * (o[r - 1][k] + o[r + 1][k] + o[r][k - 1] + o[r][k + 1]));
    }
    const base = skirt.pos.length / 3;
    for (let r = 0; r <= S.rows; r++) for (let k = 0; k <= S.cols; k++) {
      const q = RR[r][k], t = r / S.rows, u = k / S.cols;
      // broad hanging folds, outward only, deeper toward the hem; the frayed hem: ragged tongues of uneven length
      const fold = 0.009 * Math.max(0, Math.sin(u * Math.PI * 4.2 + 0.7 + side)) * sstep(0.15, 0.9, t);
      let y = q.y;
      if (r === S.rows) y -= S.fray * (0.25 + 0.75 * hash(k * 3.1 + side * 17)) * (k % 2 ? 1 : 0.55);
      else if (r === S.rows - 1) y -= S.fray * 0.12 * hash(k * 5.3 + side);
      const a = q.psi * Math.PI / 180, rr = q.rr + fold;
      const p = [ax + side * Math.cos(a) * rr, y, az + Math.sin(a) * rr];
      skirt.pos.push(...p); skirt.nrm.push(side * Math.cos(a), 0, Math.sin(a));
      skirt.uv.push(black[0] + black[2] * tri(u * 3.2), black[1] + black[3] * tri(t * 4.5));
      // the skin: the pelvis under the belt, then its own thigh, quickly: by the top of the thigh it is the thigh's. (A slow
      // blend, half and half at mid-thigh, sank 5 cm into the thigh in the kite's hang and a jump; the trousers' own skin all
      // the way down, thigh and calf blended over the knee, stretched the hem three times over in a crouch; the trousers'
      // skin over the hip only stretched the hip band 2.1 times in a crouch)
      const kT = S.thighMax * sstep(S.legSkin[0], S.legSkin[1], y);
      skirt.jnt.push(jP, jT, 0, 0); skirt.wgt.push(1 - kT, kT, 0, 0);
    }
    const cc = S.cols + 1;
    for (let r = 0; r < S.rows; r++) for (let k = 0; k < S.cols; k++) {
      const a = base + r * cc + k, b = a + 1, d = a + cc, e = d + 1;
      skirt.idx.push(a, b, d, b, e, d);
    }
  }
  recomputeNormals(skirt);
  // wound outward, away from each skirt's own axis
  for (let t = 0; t < skirt.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const k = skirt.idx[t + q] * 3; return [skirt.pos[k], skirt.pos[k + 1], skirt.pos[k + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    const ax = Math.sign(g[0]) * S.axis[0];
    if (n[0] * (g[0] - ax) + n[2] * (g[2] - S.axis[1]) < 0) { const q = skirt.idx[t + 1]; skirt.idx[t + 1] = skirt.idx[t + 2]; skirt.idx[t + 2] = q; }
  }
  recomputeNormals(skirt);
  return report;
}

/* ------------------------------------------------------------------ the build */

export async function veilParts() {
  const base = await panBase();
  const { trim, J } = base;
  const layout = await panLayout(base.sheetParts, trim, base.W, base.H);
  romFit(base.parts, base, PAN_FIT);
  const under = base.parts;
  const slot = (s) => under.filter((p) => p.slot === s);
  const mk = (s) => emptyPart(s, { trim: true });
  // the coat's body: the vest cut over the top, under the harness (as rung 3's jerkin), in the near-black cell's middle
  const coat = vestInto(mk('coat'), slot('smock')[0], trim, { off: 0.0036, cell: 'strapB' });
  { const r = trim.rect('strapB'); for (let i = 1; i < coat.uv.length; i += 2) coat.uv[i] = r[1] + r[3] * (0.3 + 0.4 * clamp((coat.uv[i] - r[1]) / r[3])); }
  const coatRim = mk('coatrim');
  rimTubes(coatRim, coat, { r: 0.0019, sides: 3, rect: trim.rect('bind'), tile: 0.1 });
  // the skirts
  const skirt = mk('skirt');
  const skirtReport = skirtsInto(skirt, [...slot('trousers'), ...slot('knee'), ...slot('patches'), ...slot('straps')],
    [...slot('peplum'), ...slot('pouch'), ...slot('pouch2'), ...slot('belt2'), ...slot('sash'), ...slot('panel'), ...slot('hems'), ...slot('backs'), ...slot('girdle'), ...slot('sashband'), ...slot('tongue')], J, trim);
  const skirtBack = mk('skirtback');
  backFaces(skirtBack, skirt, { inset: 0.0025 });
  const skirtRim = mk('skirtrim');
  rimTubes(skirtRim, skirt, { r: 0.0024, sides: 4, rect: trim.rect('bind'), tile: 0.1, skip: (p) => p[1] < SKIRT.yHem + 0.03 || p[1] > SKIRT.yTop - 0.01 });
  // the hood, over the wrap, the hair and her head (not the wrap's tail: it leaves by the slit)
  const wrap = await headWrapPoints();
  const tailRoot = wrap.filter((w) => /^dyn_wrapSash_0[1-3]$/.test(w.joint)).map((w) => w.p);
  const solid = wrap.filter((w) => !/^dyn_wrapSash/.test(w.joint)).map((w) => w.p);
  const body = base.bodyPart, face = [];
  for (let i = 0; i < body.pos.length; i += 3) if (body.pos[i + 1] > 1.47 && Math.abs(body.pos[i]) < 0.12) face.push([body.pos[i], body.pos[i + 1], body.pos[i + 2]]);
  const neckWear = [];
  for (const p of [...slot('scarf'), ...slot('smock'), ...slot('binds'), ...slot('harness'), ...slot('lining')]) for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] > 1.46 && Math.abs(p.pos[i]) < 0.13) neckWear.push([p.pos[i], p.pos[i + 1], p.pos[i + 2]]);
  const hood = mk('hood');
  const hoodGrid = hoodInto(hood, [...solid, ...face, ...neckWear], tailRoot, J, trim);
  const hoodBack = mk('hoodback');
  backFaces(hoodBack, hood, { inset: 0.0022 });
  const hoodRim = mk('hoodrim');
  rimTubes(hoodRim, hood, { r: 0.0042, sides: 5, rect: trim.rect('bind'), tile: 0.1 });
  // the veil and its ties
  const veil = mk('veil'), ties = mk('ties');
  veilInto(veil, ties, face, new Field([...slot('scarf'), ...slot('smock'), ...slot('binds')], 0.03), J, trim);
  const veilBack = mk('veilback');
  backFaces(veilBack, veil, { inset: 0.0012 });
  // the goggles, pushed up on the hood's brow
  const cups = mk('goggles'), lenses = mk('lenses'), gstrap = mk('gogglestrap');
  gogglesInto(cups, lenses, gstrap, hoodGrid, J, trim);
  const added = [coat, coatRim, skirt, skirtBack, skirtRim, hood, hoodBack, hoodRim, veil, veilBack, ties, cups, lenses, gstrap];
  return { base, under, added, layout, skirtReport };
}

export async function build({ out = ROOT } = {}) {
  const { base, under, added, layout, skirtReport } = await veilParts();
  const nAdded = added.reduce((n, p) => n + p.pos.length / 3, 0);
  const ao = bakeVertexAO([...added, ...under], { body: base.bodyPart }).slice(0, nAdded);
  // (pieces: the same material program as rungs 2 and 3, so wearing it compiles nothing new; no piece of it is ever hidden)
  outfitDoc(base.doc, added, { name: 'Outfit_pan_4', matName: 'MI_pan-4', tex: null, pieces: true, extra: { _AO: ['SCALAR', ao] } });
  for (const m of base.doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) pr.getAttribute('_AO')?.setNormalized(true);
  const r = await writeOutfit(base.doc, path.join(out, OUTPUTS[0]), {
    lean: true, recipe: RECIPE, sources: ['mco-fantasy-standard', 'ubc-standard', 'brea-generated'], licence: 'CC0-1.0',
    r5Outfit: {
      set: 'pan', variant: 'pan-4', name: 'Pan Whites IV — Pit Wraps', rung: 4, tier: 'veil',
      over: 'heroOutfitPan1', sharedAtlas: 'heroOutfitPan1',
      density: +layout.D.toFixed(1), detailRep: +((base.W / layout.D) / 0.026).toFixed(1),
      pieces: ['coat', 'skirts', 'hood', 'veil', 'goggles'], hasPieces: true, hasSalt: false, hasAo: true, cut: 'starter',
    },
  });
  const per = {};
  for (const p of added) per[p.slot] = (per[p.slot] || 0) + p.idx.length / 3;
  return { ...r, perSlot: per, skirt: skirtReport };
}
