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
 *   skirt    the coat's long skirt to the knee, open at the front, closed at the back (see COAT). Side panels move with
 *            her thighs; the back panels swing on two hip joints (src/hero/coatSwing.js). The hem is frayed
 *   hood     a deep hood over the head wrap, fitted to brea.glb's own wrap, topknot and hair (every point inside it, a
 *            clearance over them, more room behind for the hair's tail as it swings). It is open round the face and
 *            open low at the sides: below the ears it covers only the back of the neck, so the draw hand at the jaw
 *            corner (the owner's bar) stays well outside it. On her right (the draw side) it is cut wider behind the ear,
 *            and drawn in a little where her forearm passes in a full draw (`HOOD_OPEN_R`, `ARM_CLEAR`). The wrap's tail leaves through a bound slit at the back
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
import { readFileSync } from 'node:fs';
import { panBase, panLayout, PAN_FIT } from '../outfit-pan-1.mjs';
import { vestInto } from './pan-2.mjs';
import { addSocketJoint, outfitDoc, writeOutfit } from './lib/output.mjs';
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
/** The opening on her RIGHT (the draw side), below the ear: wider at the back than on her left. In a full draw her right
 *  forearm passes behind her right ear, low on the hood's back, where the symmetric cut went 3.2 cm into it. */
export const HOOD_OPEN_R = [[0, 0], [52, 0], [66, 60], [100, 70], [112, 116], [118, 128], [124, 146], [134, 150]];
/** The face veil: its top (under the eyes), its half width by height, its stand-off from the face, how fast it may fall back
 *  toward the chin from the nose (m back per m down: a cloth hanging, not a mask moulded to the lips). */
// (its lower tip, first cut to 1.505 m hanging free 7 cm in front of her throat, met the draw arm sweeping up past her
//  chin in a draw: it ends at the chin now and tucks back under it, `fallChin` below `yChin`)
/** The hand's room the veil keeps (m round the hand's and the forearm's axes; the head rows read 0.035 and 0.038). */
export const VEIL_HAND = { hand: 0.037, arm: 0.04, off: 0.0035 };
export const VEIL = { yTop: 1.638, width: [[1.638, 0.055], [1.6, 0.052], [1.565, 0.038], [1.545, 0.026], [1.53, 0.01]], off: 0.006, fall: 0.42, yChin: 1.552, fallChin: 1.4, rows: 14, cols: 12 };
/** The goggles: lens radius, cup depth, their place on the hood (half-angle from the front, theta from the crown). */
export const GOGGLES = { r: 0.019, depth: 0.011, psi: 23, theta: 50, rim: 0.0035 };
/**
 * The coat's skirt (M4 wave 0 fix: the first cut's two side skirts read as dark flaps at her sides). Now one long skirt in
 * two halves, from under the belt (`yTop`) to the knee (`yHem`, with a frayed hem `fray` lower). Each half runs from its
 * front edge (`front`, degrees from straight ahead, round her middle at `cz`), round her side, to just past the back
 * centre (`back`). From behind it is one closed panel to the knee; the left half lies 3 mm over the right there (`lap`).
 * Each half is two panels, split by a side vent (`vent`):
 *   - the SIDE panel, front edge to the vent: it moves with her thigh the way her trousers do (their skin).
 *   - the BACK panel, the vent to the back centre: it hangs from one joint at her hip (coat_l / coat_r), which
 *     src/hero/coatSwing.js swings every frame like cloth. Her thigh pushes it out (it never goes into a leg), it lags
 *     when she starts and stops, and it hangs toward the ground when she leans.
 *     From the waist down to the hem its skin moves from the trousers' to that joint, through two step joints
 *     (`COAT_STEPS`) that turn a third and two thirds as far, so the cloth bends over the seat and does not stretch.
 * The coat closes over the Starter's sash panels and the sash's tails (`COVERS`: hidden while the coat is worn). Its
 * front stands open on her trousers.
 * Room over the trousers: `offTop` at the belt (less on the back panels, `backTop`: the stowed bow lies across her back
 * there), `off` at the hem, and only `off.edge` along each front edge, where a front sash panel swings over the coat.
 */
export const COAT = { yTop: 1.025, yHem: 0.505, fray: 0.032, cz: -0.02, front: { [1]: 62, [-1]: 82 }, cut: [22, 0.34], back: 183, lap: 0.003, offTop: 0.009, backTop: 0.4, sideTop: 0.65, rows: 22,
  // the side vent's bearing on each side (deg) and how far the back panel laps under the side panel there; both vents open below `ventTop`
  vent: { [1]: 116, [-1]: 116 }, ventLap: 3, ventTop: 0.8,
  // each panel's room over the trousers at the hem: along the front edge (a front sash panel lies over it there), at the
  // side (her right side less: the quiver and the stowed bow's lower tip hang there) and at the back
  off: { edge: 0.006, side: { [1]: 0.008, [-1]: 0.006 }, back: 0.032 }, edgeFlare: { [1]: [66, 96], [-1]: [92, 112] },
  // the back panels' skin: the trousers' own above `blend[0]` (but only `seatThigh` of the thigh's share: over the seat the
  // coat hangs from her hips more than it moves with her legs), the hang joints below `blend[1]`
  blend: [0.97, 0.5], seatThigh: 0.5, topThigh: 0.75,
  // (and on her right, back of `bowBand[2..3]` degrees, the waist row stays still down to `bowBand[0]` m, the hang growing
  //  in by `bowBand[1]`: the stowed bow's lower limb lies across her back there, and the seat swinging back at a run came
  //  within 1 mm of it)
  bowBand: [0.94, 0.86, 115, 150] };
/** The hang joints' step joints, by name suffix. Each turns a share of the hang: 1/3, 2/3 (r5Outfit.coat.joints[].steps). */
export const COAT_STEPS = ['_s1', '_s2'];
/** The Starter's pieces the coat closes over (the joints that carry them): hidden while it is worn. All three sash panels
 *  (M4 wave 0b fix round: the two front ones too. Hung over the coat they read as violet flaps with the coat as dark flaps
 *  behind them from the front, and in a roll or a climb their cloth slid inside the coat's side, 1.3-2.8 cm) */
export const COVERS = ['dyn_panel', 'dyn_sashEnd', 'sash_swing'];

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

/**
 * Her arms against the hood (M4 wave 0b fix round). The bow drawn at five pitches standing and two crouched, and the
 * Alidade at her eye, dumped from the game's animator with the aim point the page sets (tools/gates/rung4/arm-poses.mjs ->
 * armor/arm-poses.json). In a full draw the forearm passes behind her right ear, where the hood's low back corner lay: it
 * went 3.2 cm into the arm. Every hood point is kept `arm` (forearm) or `hand` clear of the arms' axes in every one of
 * those poses: the hood is drawn in toward her head there (as the arm would press the cloth in), never under `floor` of
 * its own radius; the dent is spread over its neighbours so it reads as a fold, not a hole.
 */
export const ARM_CLEAR = { arm: 0.05, hand: 0.047, step: 0.0015, floor: 0.62, spread: 3 };
function armFitOf(base) {
  const A = JSON.parse(readFileSync(new URL('./arm-poses.json', import.meta.url), 'utf8'));
  const skin = base.doc.getRoot().listSkins()[0];
  const jn = skin.listJoints().map((j) => j.getName()), ibm = skin.getInverseBindMatrices().getArray();
  const ni = new Map(A.names.map((n, i) => [n, i]));
  const skinM = (rows, n) => { // rows (12, column major, model space) * the joint's inverse bind (16): 12 numbers
    const a = rows[ni.get(n)], off = jn.indexOf(n) * 16, o = new Float64Array(12);
    for (let c = 0; c < 4; c++) {
      const b0 = ibm[off + c * 4], b1 = ibm[off + c * 4 + 1], b2 = ibm[off + c * 4 + 2], b3 = ibm[off + c * 4 + 3];
      o[c * 3] = a[0] * b0 + a[3] * b1 + a[6] * b2 + a[9] * b3;
      o[c * 3 + 1] = a[1] * b0 + a[4] * b1 + a[7] * b2 + a[10] * b3;
      o[c * 3 + 2] = a[2] * b0 + a[5] * b1 + a[8] * b2 + a[11] * b3;
    }
    return o;
  };
  const at = (rows, n) => { const r = rows[ni.get(n)]; return [r[9], r[10], r[11]]; };
  const poses = A.poses.map((P) => ({
    tag: P.tag, H: skinM(P.rows, 'Head'), N: skinM(P.rows, 'neck_01'), S: skinM(P.rows, 'spine_03'),
    seg: ['l', 'r'].flatMap((s) => [[at(P.rows, `lowerarm_${s}`), at(P.rows, `hand_${s}`), 'arm'], [at(P.rows, `hand_${s}`), at(P.rows, `middle_01_${s}`), 'hand']]),
  }));
  const ap = (M, p) => [M[0] * p[0] + M[3] * p[1] + M[6] * p[2] + M[9], M[1] * p[0] + M[4] * p[1] + M[7] * p[2] + M[10], M[2] * p[0] + M[5] * p[1] + M[8] * p[2] + M[11]];
  const segD = (p, a, b) => { const d = V.sub(b, a), l2 = V.dot(d, d) || 1e-12, t = clamp(V.dot(V.sub(p, a), d) / l2); return V.len(V.sub(p, V.add(a, V.mul(d, t)))); };
  /** The least room (m) from the bind point `p`, skinned (Head, neck, chest) by `w`, to any arm in any pose (< 0: inside). */
  const fit = (p, w, rad = ARM_CLEAR) => {
    let m = Infinity;
    for (const P of poses) {
      const h = ap(P.H, p), n = ap(P.N, p), s = ap(P.S, p);
      const q = [h[0] * w[0] + n[0] * w[1] + s[0] * w[2], h[1] * w[0] + n[1] * w[1] + s[1] * w[2], h[2] * w[0] + n[2] * w[1] + s[2] * w[2]];
      for (const [a, b, r] of P.seg) { const d = segD(q, a, b) - rad[r]; if (d < m) m = d; }
    }
    return m;
  };
  /** (a probe: the pose and arm piece nearest the point) */
  fit.worst = (p, w) => {
    let m = Infinity, at = null;
    for (const P of poses) {
      const h = ap(P.H, p), n = ap(P.N, p), s = ap(P.S, p);
      const q = [h[0] * w[0] + n[0] * w[1] + s[0] * w[2], h[1] * w[0] + n[1] * w[1] + s[1] * w[2], h[2] * w[0] + n[2] * w[1] + s[2] * w[2]];
      P.seg.forEach(([a, b, r], k) => { const d = segD(q, a, b) - ARM_CLEAR[r]; if (d < m) { m = d; at = `${P.tag} ${['fore_l', 'hand_l', 'fore_r', 'hand_r'][k]}`; } });
    }
    return at;
  };
  return fit;
}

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

function hoodInto(hood, points, tail, J, trim, armFit = null) {
  const { c, rows, cols, thetaMax } = HOOD;
  const grid = [];
  for (let i = 0; i <= rows; i++) {
    const th = (i / rows) * thetaMax, o = lerpTable(HOOD_OPEN, th), oR = lerpTable(HOOD_OPEN_R, th);
    // columns from the opening's edge on her right (+psi is her left), round the back, to its edge on her left
    const row = [];
    for (let j = 0; j <= cols; j++) row.push({ th, ps: -(oR + (360 - o - oR) * (j / cols)) });
    grid.push(row);
  }
  const R = hoodRadii(points, grid);
  const jH = J('Head'), jN = J('neck_01'), jS = J('spine_03');
  // the head carries it; low at the back the neck takes a share, at the nape the chest a little
  const wOf = (y) => { const wn = 0.6 * sstep(1.6, 1.5, y), ws = 0.15 * sstep(1.52, 1.47, y); return [1 - wn - ws, wn, ws]; };
  // her arms: draw each point in until it clears them in every dumped pose (ARM_CLEAR)
  const dent = { points: 0, deepest: 0, short: 0 };
  if (armFit) {
    const need = R.map((row) => row.map(() => 0));
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const { th, ps } = grid[i][j], d = dirOf(th, ps), r0 = R[i][j];
      let r = r0, room = armFit(V.add(c, V.mul(d, r)), wOf(c[1] + d[1] * r));
      while (room < 0 && r > r0 * ARM_CLEAR.floor) { r -= ARM_CLEAR.step; room = armFit(V.add(c, V.mul(d, r)), wOf(c[1] + d[1] * r)); }
      if (room < 0) dent.short++;
      need[i][j] = r0 - r;
      if (process.env.PAN4_DENT && r0 - r > 0.005) console.log('DENT', i, j, 'th', +th.toFixed(0), 'ps', +ps.toFixed(0), 'r0', +r0.toFixed(3), 'need', +(r0 - r).toFixed(3), 'room', +room.toFixed(3), armFit.worst?.(V.add(c, V.mul(d, r0)), wOf(c[1] + d[1] * r0)));
    }
    // spread each dent over its neighbours (a fold, not a pit): every point takes the most of what its neighbours
    // within `spread` cells need, eased by distance
    const S = ARM_CLEAR.spread;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      let k = 0;
      for (let a = -S; a <= S; a++) for (let b = -S; b <= S; b++) { const ii = i + a, jj = j + b; if (ii < 0 || ii > rows || jj < 0 || jj > cols) continue; const f = Math.max(0, 1 - Math.hypot(a, b) / (S + 1)); k = Math.max(k, need[ii][jj] * f); }
      if (k > 0) { dent.points++; dent.deepest = Math.max(dent.deepest, k); R[i][j] -= k; }
    }
  }
  hood.dent = dent;
  const black = sub(trim.rect('strapB'), 0.3, 0.7);
  const base = hood.pos.length / 3;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const { th, ps } = grid[i][j], d = dirOf(th, ps);
    // a soft fold or two down the back of the hood, outward only
    const fold = 0.004 * Math.max(0, Math.sin(ps * Math.PI / 180 * 3 + 1.3)) * sstep(60, 120, th);
    const p = V.add(c, V.mul(d, R[i][j] + fold));
    hood.pos.push(...p); hood.nrm.push(...d);
    hood.uv.push(black[0] + black[2] * tri(j / cols * 6), black[1] + black[3] * tri(i / rows * 3));
    hood.jnt.push(jH, jN, jS, 0); hood.wgt.push(...wOf(p[1]), 0);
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

function veilInto(veil, ties, face, under, J, trim, armFit = null) {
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
  // where her hand crosses her face (the Alidade raised to her right eye, the draw hand at her cheek) the veil lies on
  // the face, not out from it: a point the hand's axis passes nearer than VEIL_HAND is drawn back toward the face (never
  // nearer it than VEIL_HAND.off, 3.5 mm), so the hand that brushes her cheek brushes the veil, not a sheet held out in front of it
  veil.handPulled = 0;
  if (armFit) for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
    const q = Z[r][k], z0 = faceZ(face, q.x, q.y);
    if (z0 == null) continue;
    const lo = z0 + VEIL_HAND.off, z1 = q.z;
    while (q.z - 0.001 >= lo && armFit([q.x, q.y, q.z], [1, 0, 0], VEIL_HAND) < 0) q.z -= 0.001;
    if (q.z < z1) veil.handPulled++;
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

/* ------------------------------------------------------------------ the coat's skirt */

const bearingOf = (x, z) => Math.atan2(x, z - COAT.cz) * 180 / Math.PI;
const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

/** The farthest (`max`) or nearest (`min`) radius round her middle of the points of `pts` near height y and bearing th. */
function radial(pts, y, th, dy, dth, mode) {
  let r = mode === 'max' ? 0 : Infinity;
  for (const q of pts) {
    if (Math.abs(q[1] - y) > dy || Math.abs(angDiff(q[3], th)) > dth) continue;
    r = mode === 'max' ? Math.max(r, q[4]) : Math.min(r, q[4]);
  }
  return r;
}
/** Points on the surface of `parts` (each triangle sampled on a 5-step barycentric grid: the trousers are low-poly, and
 *  their vertices alone leave gaps of 10 deg and more round her thigh), as [x, y, z, bearing, radius] near the skirt. */
const polar = (parts, keep = () => true) => {
  const o = [], N = 5;
  for (const p of parts) for (let t = 0; t < p.idx.length; t += 3) {
    const A = p.idx[t] * 3, B = p.idx[t + 1] * 3, C = p.idx[t + 2] * 3;
    const ys = [p.pos[A + 1], p.pos[B + 1], p.pos[C + 1]];
    if (Math.max(...ys) < COAT.yHem - 0.08 || Math.min(...ys) > COAT.yTop + 0.05) continue;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const a = i / N, b = j / N, c = 1 - a - b;
      const x = a * p.pos[A] + b * p.pos[B] + c * p.pos[C], y = a * p.pos[A + 1] + b * p.pos[B + 1] + c * p.pos[C + 1], z = a * p.pos[A + 2] + b * p.pos[B + 2] + c * p.pos[C + 2];
      const th = bearingOf(x, z);
      if (!keep(th, y, p.slot)) continue;
      o.push([x, y, z, th, Math.hypot(x, z - COAT.cz)]);
    }
  }
  return o;
};

/**
 * One panel of the skirt (side +1 her left, -1 her right) from bearing `a0` to `a1` (degrees from straight ahead, always
 * positive here), `cols` columns, with its room `offAt(a, t)` over what is under it and its skin `skinAt(q)` ->
 * [[joint, weight], ...]. Pushes its vertices into `skirt`; returns the panel's own vertex range and its front edge.
 */
function coatPanelInto(skirt, side, a0, a1, cols, U, O, offAt, skinAt, report) {
  const S = COAT, RR = [];
  for (let r = 0; r <= S.rows; r++) {
    const t = r / S.rows, y = mix(S.yTop, S.yHem, t), row = [];
    for (let k = 0; k <= cols; k++) {
      const a = mix(typeof a0 === 'function' ? a0(t) : a0, a1, k / cols), th = side * a;
      const inner = Math.max(0.1, radial(U, y, th, 0.016, 7, 'max'));
      const outer = radial(O, y, th, 0.016, 7, 'min');
      let rr = inner + offAt(a, t);
      report.cells++;
      if (Number.isFinite(outer) && rr > outer - 0.005) {
        if (outer - 0.005 >= inner + 0.004) rr = outer - 0.005;
        else { report.conflicts++; report.worst = Math.max(report.worst, inner + 0.004 - (outer - 0.005)); rr = inner + 0.004; }
      }
      row.push({ y, th, a, rr, inner });
    }
    RR.push(row);
  }
  // a skirt hangs: a column never falls back toward her faster than cloth could (no tucks under the seat), then smoothed
  // (never under what it lies on)
  for (let pass = 0; pass < 3; pass++) {
    for (let r = 1; r <= S.rows; r++) for (let k = 0; k <= cols; k++) RR[r][k].rr = Math.max(RR[r][k].rr, RR[r - 1][k].rr - 0.3 * (RR[r - 1][k].y - RR[r][k].y));
    const o = RR.map((row) => row.map((q) => q.rr));
    for (let r = 1; r < S.rows; r++) for (let k = 1; k < cols; k++) RR[r][k].rr = Math.max(RR[r][k].inner + 0.004, 0.4 * o[r][k] + 0.15 * (o[r - 1][k] + o[r + 1][k] + o[r][k - 1] + o[r][k + 1]));
  }
  const black = report.black, base = skirt.pos.length / 3;
  for (let r = 0; r <= S.rows; r++) for (let k = 0; k <= cols; k++) {
    const q = RR[r][k], t = r / S.rows, u = k / cols;
    // broad hanging folds, outward only, deeper toward the hem; the frayed hem: ragged tongues of uneven length
    const fold = 0.011 * Math.max(0, Math.sin(q.a * 0.13 + 0.7 + side)) * sstep(0.2, 0.95, t) * (side < 0 ? sstep(128, 140, q.a) : 1);
    let y = q.y;
    if (r === S.rows) y -= S.fray * (0.25 + 0.75 * hash(q.a * 0.37 + side * 17)) * (k % 2 ? 1 : 0.55);
    else if (r === S.rows - 1) y -= S.fray * 0.12 * hash(q.a * 0.61 + side);
    const ang = q.th * Math.PI / 180, rr = q.rr + fold;
    skirt.pos.push(Math.sin(ang) * rr, y, S.cz + Math.cos(ang) * rr);
    skirt.nrm.push(Math.sin(ang), 0, Math.cos(ang));
    skirt.uv.push(black[0] + black[2] * tri(q.a / 23), black[1] + black[3] * tri(t * 4.5));
    const w = skinAt(q), tw = w.reduce((m, e) => m + e[1], 0) || 1;
    for (let c = 0; c < 4; c++) { skirt.jnt.push(w[c] ? w[c][0] : 0); skirt.wgt.push(w[c] ? w[c][1] / tw : 0); }
  }
  const cc = cols + 1;
  for (let r = 0; r < S.rows; r++) for (let k = 0; k < cols; k++) {
    const a = base + r * cc + k, b = a + 1, d = a + cc, e = d + 1;
    skirt.idx.push(a, b, d, b, e, d);
  }
  const edge = [];
  for (let r = 0; r < S.rows; r++) edge.push(skirt.pos.slice((base + r * cc) * 3, (base + r * cc) * 3 + 3));
  return { n0: base, n1: skirt.pos.length / 3, edge };
}

/**
 * The coat's skirt: each half in two panels, the SIDE panel (front edge to the side vent) and the BACK panel (the side vent
 * to just past the back centre), which part below `ventTop`. The side panel moves with her thigh as her trousers do (their
 * own skin, copied from the nearest trouser vertex; the calf's share given to the thigh: the coat ends at the knee); the
 * back panel hangs on the hang joints below the seat (src/hero/coatSwing.js swings them). `joints[side]`: the back panel's
 * joint index on that side. Returns a report: cells where what lies over it left no room, and each half's front edge.
 */
function coatSkirtInto(skirt, under, over, J, trim, joints) {
  const S = COAT;
  // (the sash's panels and tails are under the coat now, hidden while it is worn: nothing of theirs lies over it)
  const U = polar(under), O = polar(over, (th, y, slot) => !/^(panel|backs|hems|sash)$/.test(slot));
  const TR = new Field(under.filter((p) => p.slot === 'trousers'), 0.03);
  const report = { conflicts: 0, cells: 0, worst: 0, black: sub(trim.rect('strapB'), 0.3, 0.7), edges: {}, halves: {} };
  const names = new Map(); for (const n of ['calf_l', 'calf_r', 'thigh_l', 'thigh_r', 'foot_l', 'foot_r']) names.set(J(n), n);
  // the trousers' skin at a cell, for the half on `side`: below the knee given to the thigh, the other leg's share given to
  // the pelvis (each half rides its own leg only: near the back centre the nearest trouser points are both legs', and a
  // run pulled the two apart across the seam), and `thighK` of its own thigh's share kept (the rest to the pelvis)
  const jP = J('pelvis');
  const trousersAt = (q, side, thighK = 1) => {
    // (a broad blend of the nearest ten, softened over 3 cm: the trousers are low-poly and two of their vertices a few cm
    //  apart can differ by half their weight, which stretched the coat three times over at the seat in a crouch)
    const ang = q.th * Math.PI / 180, near = TR.skin(Math.sin(ang) * q.inner, q.y, S.cz + Math.cos(ang) * q.inner, 10, 0.0009);
    const w = new Map();
    for (let c = 0; c < 4; c++) {
      let j = near.j[c]; const v = near.w[c];
      if (!(v > 0)) continue;
      const nm = names.get(j), own = side > 0 ? 'l' : 'r';
      let k = 1;
      if (nm && nm.slice(-1) !== own) { j = jP; }
      else if (nm) { j = J(`thigh_${own}`); k = thighK; if (k < 1) w.set(jP, (w.get(jP) || 0) + v * (1 - k)); }
      w.set(j, (w.get(j) || 0) + v * k);
    }
    return w;
  };
  const top4 = (w) => [...w].sort((x, z) => z[1] - x[1]).slice(0, 4);
  for (const side of [1, -1]) {
    const js = joints[side], v = S.vent[side];
    const hem = (t) => sstep(0, 1, t);
    // the side panel: front edge to the vent (and a few degrees past it, over the back panel's lap)
    const sideOff = (a, t) => mix(S.offTop * S.sideTop, mix(S.off.edge, S.off.side[side], sstep(S.edgeFlare[side][0], S.edgeFlare[side][1], a)), hem(t));
    // (the front edge cut away over the hip crease: square to the belt, a crouch put her thigh 3 cm through its top corner)
    const f0 = S.front[side], front = (t) => f0 + S.cut[0] * (1 - sstep(0, S.cut[1], t));
    // (its top two rows, under the belt, keep a little less of the thigh's share: at the vent there the trousers' thigh share
    //  falls by half in 2 cm, which stretched the coat 1.48 times its length in a climb)
    const P1 = coatPanelInto(skirt, side, front, v, Math.round((v - f0) / 4), U, O, sideOff, (q) => top4(trousersAt(q, side, mix(S.topThigh, 1, sstep(S.yTop - 0.025, S.yTop - 0.09, q.y)))), report);
    // the back panel: from under the side panel's back edge to just past the back centre (the left half's 3 mm proud: it
    // laps over the right at the back vent)
    const backOff = (a, t) => mix(S.offTop * mix(1, S.backTop, sstep(v + 10, v + 30, a)), mix(S.off.side[side], S.off.back, sstep(v, v + 30, a)), sstep(0.12, 1, t)) - 0.003 * (1 - sstep(v - S.ventLap, v + 4, a)) + (side > 0 && a > 177 ? S.lap : 0);
    // the back panel's skin: at the waist her trousers' (its own thigh's share cut to seatThigh, and to nothing at the back
    // centre: the trousers' thigh share there changes by half within a centimetre), at the hem the hang joint; between,
    // through the step joints, by height
    const levels = [...js.steps, js.full], NL = levels.length;
    const backSkin = (q) => {
      // (by height, from the waist to the hem: quickly near the hip, where a row is close to the pivot and the arc between
      //  two rows is short, and slowly near the hem, where it is long; a quick band from the pelvis straight to the full
      //  turn stretched the seat 2.6 times in a slide, an even one from the waist to the hem 1.5 times at its foot)
      const still = side < 0 ? 1 - (1 - sstep(S.bowBand[0], S.bowBand[1], q.y)) * sstep(S.bowBand[2], S.bowBand[3], q.a) : 1;
      const u = (1 - (1 - clamp((S.blend[0] - q.y) / (S.blend[0] - S.blend[1]))) ** 1.5) * still * NL, i = Math.min(NL - 1, Math.floor(u)), f = u - i;
      const w = new Map(), add = (j, x) => { if (x > 0) w.set(j, (w.get(j) || 0) + x); };
      const lo = i === 0 ? null : levels[i - 1];
      if (lo === null) for (const [j, x] of trousersAt(q, side, S.seatThigh * sstep(183, 140, q.a) * still)) add(j, x * (1 - f));
      else add(lo, 1 - f);
      add(levels[i], f);
      return top4(w);
    };
    const P2 = coatPanelInto(skirt, side, v - S.ventLap, S.back, Math.round((S.back - v + S.ventLap) / 4), U, O, backOff, backSkin, report);
    report.edges[side] = P1.edge;
    const half = (P) => ({ pos: skirt.pos.slice(P.n0 * 3, P.n1 * 3), nrm: skirt.nrm.slice(P.n0 * 3, P.n1 * 3), jnt: skirt.jnt.slice(P.n0 * 4, P.n1 * 4), wgt: skirt.wgt.slice(P.n0 * 4, P.n1 * 4) });
    report.halves[side] = half(P1);
  }
  recomputeNormals(skirt);
  // wound outward, away from her middle
  for (let t = 0; t < skirt.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const k = skirt.idx[t + q] * 3; return [skirt.pos[k], skirt.pos[k + 1], skirt.pos[k + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (n[0] * g[0] + n[2] * (g[2] - S.cz) < 0) { const q = skirt.idx[t + 1]; skirt.idx[t + 1] = skirt.idx[t + 2]; skirt.idx[t + 2] = q; }
  }
  recomputeNormals(skirt);
  delete report.black;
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
  // the coat's skirt, on its hang joints (each at the hip joint on its side: turned there, it swings about the hip)
  const hip = (n) => base.doc.getRoot().listSkins()[0].listJoints().find((j) => j.getName() === n).getWorldTranslation();
  const joints = {};
  // (each with its STEP joints at the same pivot, turned 1/3 and 2/3 as far: the seat band blends through them, so no two
  //  rows of the band are ever more than a third of the swing apart; one blend from the pelvis to the full turn stretched
  //  the seat 2.6 times in a slide)
  for (const side of [1, -1]) {
    const n = `coat_${side > 0 ? 'l' : 'r'}`, at = hip(side > 0 ? 'thigh_l' : 'thigh_r');
    const full = addSocketJoint(base.doc, n, 'pelvis', at);
    joints[side] = { full, steps: COAT_STEPS.map((k) => addSocketJoint(base.doc, `${n}${k}`, 'pelvis', at)) };
  }
  const skirt = mk('skirt');
  const skirtReport = coatSkirtInto(skirt, [...slot('trousers'), ...slot('knee'), ...slot('patches'), ...slot('straps')],
    [...slot('peplum'), ...slot('pouch'), ...slot('pouch2'), ...slot('belt2'), ...slot('sash'), ...slot('panel'), ...slot('hems'), ...slot('backs'), ...slot('girdle'), ...slot('sashband'), ...slot('tongue')], J, trim, joints);
  const skirtBack = mk('skirtback');
  backFaces(skirtBack, skirt, { inset: 0.0025 });
  const skirtRim = mk('skirtrim');
  // (its front edges bound in violet from the belt to the hem, as the coat's body is: the long front lines read at a glance;
  //  each edge skinned from its own half only)
  for (const side of [1, -1]) {
    const e = skirtReport.edges[side], h = skirtReport.halves[side];
    // (the binding lies on the edge, just outside it)
    const pts = e.map((p) => { const th = Math.atan2(p[0], p[2] - COAT.cz); return [p[0] + Math.sin(th) * 0.0015, p[1], p[2] + Math.cos(th) * 0.0015]; });
    tubeInto(skirtRim, pts, 0.0026, { sides: 4, rect: trim.rect('bind'), skin: new Field([h], 0.03), tile: 0.1 });
  }
  recomputeNormals(skirtRim);
  delete skirtReport.edges; delete skirtReport.halves;
  // the hood, over the wrap, the hair and her head (not the wrap's tail: it leaves by the slit)
  const wrap = await headWrapPoints();
  const tailRoot = wrap.filter((w) => /^dyn_wrapSash_0[1-3]$/.test(w.joint)).map((w) => w.p);
  const solid = wrap.filter((w) => !/^dyn_wrapSash/.test(w.joint)).map((w) => w.p);
  const body = base.bodyPart, face = [];
  for (let i = 0; i < body.pos.length; i += 3) if (body.pos[i + 1] > 1.47 && Math.abs(body.pos[i]) < 0.12) face.push([body.pos[i], body.pos[i + 1], body.pos[i + 2]]);
  const neckWear = [];
  for (const p of [...slot('scarf'), ...slot('smock'), ...slot('binds'), ...slot('harness'), ...slot('lining')]) for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] > 1.46 && Math.abs(p.pos[i]) < 0.13) neckWear.push([p.pos[i], p.pos[i + 1], p.pos[i + 2]]);
  const hood = mk('hood');
  const armFit = armFitOf(base);
  const hoodGrid = hoodInto(hood, [...solid, ...face, ...neckWear], tailRoot, J, trim, armFit);
  console.log('[pan-4] hood drawn in clear of her arms:', JSON.stringify(hood.dent));
  const hoodBack = mk('hoodback');
  backFaces(hoodBack, hood, { inset: 0.0022 });
  const hoodRim = mk('hoodrim');
  rimTubes(hoodRim, hood, { r: 0.0042, sides: 5, rect: trim.rect('bind'), tile: 0.1 });
  // the veil and its ties
  const veil = mk('veil'), ties = mk('ties');
  veilInto(veil, ties, face, new Field([...slot('scarf'), ...slot('smock'), ...slot('binds')], 0.03), J, trim, armFit);
  console.log('[pan-4] veil points drawn back to the face where her hand crosses it:', veil.handPulled);
  const veilBack = mk('veilback');
  backFaces(veilBack, veil, { inset: 0.0012 });
  // the goggles, pushed up on the hood's brow
  const cups = mk('goggles'), lenses = mk('lenses'), gstrap = mk('gogglestrap');
  gogglesInto(cups, lenses, gstrap, hoodGrid, J, trim);
  const added = [coat, coatRim, skirt, skirtBack, skirtRim, hood, hoodBack, hoodRim, veil, veilBack, ties, cups, lenses, gstrap];
  return { base, under, added, layout, skirtReport, joints };
}

export async function build({ out = ROOT } = {}) {
  const { base, under, added, layout, skirtReport, joints } = await veilParts();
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
      pieces: ['coat', 'skirts', 'hood', 'veil', 'goggles'], hood: true, covers: COVERS,
      coat: { quiverOut: 0.012, clothPad: 0.03, joints: [1, -1].map((side) => ({ name: `coat_${side > 0 ? 'l' : 'r'}`, steps: COAT_STEPS.map((x, i) => ({ name: `coat_${side > 0 ? 'l' : 'r'}${x}`, k: (i + 1) / (COAT_STEPS.length + 1) })), side, thigh: side > 0 ? 'thigh_l' : 'thigh_r', calf: side > 0 ? 'calf_l' : 'calf_r', foot: side > 0 ? 'foot_l' : 'foot_r' })) }, hasPieces: true, hasSalt: false, hasAo: true, cut: 'starter',
    },
  });
  const per = {};
  for (const p of added) per[p.slot] = (per[p.slot] || 0) + p.idx.length / 3;
  return { ...r, perSlot: per, skirt: skirtReport };
}
