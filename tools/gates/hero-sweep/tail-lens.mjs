/**
 * (M4 w16, the tails lane, R-M4-56) THE TAIL AS A LENS SEES IT: how much of her face the wrap's tails cover from a lens.
 *
 * Why: at c7fd98e2 the page filmed one tail across her cheek, nose and mouth (hBowGrabSide f31-f37) while every Node tail
 * test passed. The page probe (clips-tail.mjs, run 20261210T095720Z-2818ce81-m4w16-before) read the same tail as Node:
 * no particle and no drawn vertex more than 0.005 m ahead of her ear line. What Node did not do was LOOK: the tail
 * streamed 0.37-0.47 m out to her left, toward the lens 1.9 m off her left side, and the lens sees her face past it.
 * A tail can be behind her ear line and still in front of her face for a lens. So this reads what a lens sees.
 *
 * `faceCover(R, lens)`: the share of her visible face (the skin in front of the skull's centre, chin to brow, drawn
 * nearest the lens) that a tail triangle covers nearer the lens, on a 1600 x 900 image in cells of 4 px. The lens rides
 * her as session.mjs's clip lenses do: `a` deg round her from her front (+ to her left), `d` m out, `h` m up, aimed at
 * `look` m over her feet, `fov` deg. Pure geometry on the CPU skin (no GPU). Returns { face, covered, share }.
 */
import * as THREE from 'three';
import { peekClothRig } from '../../../src/entities/anim/cloth/rig.js';

/** her face: the head's skin more than FACE_FW m ahead of the skull's centre (ahead of her ear: at -0.01 the ear counted, and a
 *  tail hanging behind it at idle read as 6-8 % of her face from the side), from her chin to her brow */
export const FACE_FW = 0.025;
/** a lens more than this round from her face (deg, level) does not grade it. At F16's heading her head is turned 40 deg to
 *  her right, so the side lens at her left stands 130-133 deg round from her face through the bow draw (c7fd98e2, Node), and
 *  it saw the tail across her cheek, jaw and mouth; in the lance's guard her head turns further (138-141 deg) and that
 *  lens sees the back of her head and a cheek's edge (14-29 cells), past which the tail hangs down her back */
export const FACE_LENS_DEG = 135;
let _ang = 0;
const W = 1600, H = 900, CELL = 4, GW = W / CELL, GH = H / CELL;
const _cam = new THREE.PerspectiveCamera(44, W / H, 0.05, 50);
const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _inv = new THREE.Matrix4();

/** the meshes and their triangles, once per rig */
const _cache = new WeakMap();
function setup(R) {
  let S = _cache.get(R.an);
  if (S) return S;
  const { an, model } = R;
  let skin = null, wrap = null;
  model.traverse((o) => { if (o.isSkinnedMesh && /Skin$/.test(o.name) && !skin) skin = o; if (o.isSkinnedMesh && /HairWrap/.test(o.name)) wrap = o; });
  const CR = peekClothRig(an), tail = CR?.pieces?.find((P) => P.kind === 'tail');
  if (!skin || !wrap || !tail) throw new Error('tail-lens: no skin, wrap or tail');
  // the head's skin: vertices weighted >= 0.5 to the head joint
  const hb = skin.skeleton.bones.indexOf(an.b.head.bone), g = skin.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const onHead = new Uint8Array(si.count);
  for (let i = 0; i < si.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hb) w += sw.getComponent(i, k); onHead[i] = w >= 0.5 ? 1 : 0; }
  const ix = g.index.array, headTris = [];
  for (let t = 0; t < ix.length; t += 3) if (onHead[ix[t]] && onHead[ix[t + 1]] && onHead[ix[t + 2]]) headTris.push(ix[t], ix[t + 1], ix[t + 2]);
  const headVerts = [...new Set(headTris)];
  // the tail's triangles on the wrap (all three corners the tail's)
  const isTail = new Uint8Array(wrap.geometry.attributes.position.count);
  for (const vo of tail.verts) if (vo.mesh === wrap) isTail[vo.i] = 1;
  const wx = wrap.geometry.index.array, tailTris = [];
  for (let t = 0; t < wx.length; t += 3) if (isTail[wx[t]] && isTail[wx[t + 1]] && isTail[wx[t + 2]]) tailTris.push(wx[t], wx[t + 1], wx[t + 2]);
  const tailVerts = [...new Set(tailTris)];
  S = { skin, wrap, headTris, headVerts, tailTris, tailVerts, hp: new Float64Array(si.count * 3), hs: new Float64Array(si.count * 3), face: new Uint8Array(si.count),
    tp: new Float64Array(wrap.geometry.attributes.position.count * 3), ts: new Float64Array(wrap.geometry.attributes.position.count * 3),
    depth: new Float32Array(GW * GH), isFace: new Uint8Array(GW * GH), cov: new Uint8Array(GW * GH) };
  _cache.set(R.an, S);
  return S;
}

/** a triangle into the cell grid: `fn(cell, depth)` at each cell centre inside it (screen coordinates in `s`) */
function raster(s, a, b, c, fn) {
  const ax = s[a * 3], ay = s[a * 3 + 1], az = s[a * 3 + 2], bx = s[b * 3], by = s[b * 3 + 1], bz = s[b * 3 + 2], cx = s[c * 3], cy = s[c * 3 + 1], cz = s[c * 3 + 2];
  if (!(az > 0 && bz > 0 && cz > 0)) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) / CELL)), x1 = Math.min(GW - 1, Math.floor(Math.max(ax, bx, cx) / CELL));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) / CELL)), y1 = Math.min(GH - 1, Math.floor(Math.max(ay, by, cy) / CELL));
  const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(den) < 1e-9) return;
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const px = (gx + 0.5) * CELL, py = (gy + 0.5) * CELL;
    const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, l3 = 1 - l1 - l2;
    if (l1 < 0 || l2 < 0 || l3 < 0) continue;
    fn(gy * GW + gx, l1 * az + l2 * bz + l3 * cz);
  }
}

/** world point -> screen x, y (px) and distance from the lens (m) into `out` at `o` */
function toScreen(p, out, o) {
  const d = p.distanceTo(_cam.position);
  p.project(_cam);
  out[o] = (p.x * 0.5 + 0.5) * W; out[o + 1] = (0.5 - p.y * 0.5) * H; out[o + 2] = p.z < 1 && p.z > -1 ? d : -1;
}

/** Put the lens up round her (session.mjs's clip lens: `a` deg round her from her front, + to her left). */
export function placeLens(R, { a, d, h, look, fov }) {
  const p = R.player, hd = p.heading || 0, pos = R.model.position;
  const fx = Math.sin(hd), fz = Math.cos(hd), lx = Math.cos(hd), lz = -Math.sin(hd), ar = a * Math.PI / 180;
  _cam.fov = fov; _cam.updateProjectionMatrix();
  _cam.position.set(pos.x + lx * Math.sin(ar) * d + fx * Math.cos(ar) * d, pos.y + h, pos.z + lz * Math.sin(ar) * d + fz * Math.cos(ar) * d);
  _cam.lookAt(pos.x, pos.y + look, pos.z); _cam.updateMatrixWorld(true);
}

/** The share of her visible face the tails cover from `lens` this frame. */
export function faceCover(R, lens, dump = null) {
  const S = setup(R), { an, model } = R;
  model.updateMatrixWorld(true); _inv.copy(model.matrixWorld).invert();
  placeLens(R, lens);
  const HR = an.skull(_c, _f), fl = Math.hypot(_f.x, _f.z) || 1, Fx = _f.x / fl, Fz = _f.z / fl;
  // (how far round from her face the lens stands, level, deg: past FACE_LENS_DEG it sees the back of her head and the
  //  edge of a cheek, and a tail hanging down her back reads as over her face)
  { const w = _v.set(Fx, 0, Fz).transformDirection(model.matrixWorld), hx = _c.clone().applyMatrix4(model.matrixWorld);
    const dx = _cam.position.x - hx.x, dz = _cam.position.z - hx.z, dl = Math.hypot(dx, dz) || 1;
    const ang = Math.acos(Math.max(-1, Math.min(1, (w.x * dx + w.z * dz) / (Math.hypot(w.x, w.z) * dl)))) * 180 / Math.PI;
    _ang = ang; if (ang > FACE_LENS_DEG) return { face: 0, covered: 0, share: 0, ang: +ang.toFixed(1) }; }
  // the head's skin on the image, its nearest surface, and which of it is face
  for (const i of S.headVerts) {
    S.skin.getVertexPosition(i, _v); S.skin.localToWorld(_v);
    const w = _v.clone().applyMatrix4(_inv).sub(_c), fw = w.x * Fx + w.z * Fz;
    S.face[i] = fw > FACE_FW && w.y < 0.05 && w.y > -(HR.y + 0.02) ? 1 : 0;
    toScreen(_v, S.hs, i * 3);
  }
  S.depth.fill(Infinity); S.isFace.fill(0); S.cov.fill(0);
  const T = S.headTris, D = S.depth, F = S.isFace;
  for (let t = 0; t < T.length; t += 3) {
    const f = S.face[T[t]] && S.face[T[t + 1]] && S.face[T[t + 2]] ? 1 : 0;
    raster(S.hs, T[t], T[t + 1], T[t + 2], (k, z) => { if (z < D[k]) { D[k] = z; F[k] = f; } });
  }
  let face = 0; for (let k = 0; k < F.length; k++) face += F[k];
  // the tails: a face cell covered when a tail triangle is drawn nearer the lens there
  for (const i of S.tailVerts) { S.wrap.getVertexPosition(i, _v); S.wrap.localToWorld(_v); toScreen(_v, S.ts, i * 3); }
  let covered = 0;
  const TT = S.tailTris, C = S.cov;
  for (let t = 0; t < TT.length; t += 3) raster(S.ts, TT[t], TT[t + 1], TT[t + 2], (k, z) => { if (F[k] && !C[k] && z < D[k] - 0.003) { C[k] = 1; covered++; } });
  if (dump) { const img = new Uint8Array(GW * GH); for (let k = 0; k < F.length; k++) img[k] = D[k] < Infinity ? (F[k] ? 2 : 1) : 0;
    for (let t = 0; t < TT.length; t += 3) raster(S.ts, TT[t], TT[t + 1], TT[t + 2], (k, z) => { img[k] = z < D[k] - 0.003 ? (F[k] ? 4 : 3) : img[k]; });
    dump.w = GW; dump.h = GH; dump.img = img; }
  return { face, covered, share: face ? covered / face : 0, ang: +_ang.toFixed(1) };
}

/** The lenses the tail is graded from: the handling clips' own (clips-handling.mjs) and a ring round her at head height. */
export const LENSES = {
  side: { a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },        // hBowGrabSide
  lanceSide: { a: 90, d: 2.2, h: 1.3, look: 1.1, fov: 44 },    // hLanceGrabSide
  head: { a: 90, d: 1.1, h: 1.6, look: 1.45, fov: 40 },        // hLanceGrabHead
  swapNear: { a: 55, d: 2.0, h: 1.15, look: 1.0, fov: 44 },    // hSwapNear
  rightSide: { a: -90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },
  front: { a: 0, d: 1.9, h: 1.4, look: 1.3, fov: 44 },
  frontL: { a: 45, d: 1.9, h: 1.4, look: 1.3, fov: 44 },
  frontR: { a: -45, d: 1.9, h: 1.4, look: 1.3, fov: 44 },
  walkSide: { a: 90, d: 2.8, h: 1.1, look: 0.9, fov: 44 },     // hbWalkDraws
  jogSide: { a: 90, d: 3.0, h: 1.1, look: 0.95, fov: 42 },     // hJog
};
/** The lenses a tail test grades from: the clips' own, and a half ring in front of her (her face shows from -90 to 90 deg
 *  round her from her front), every 30 deg, 1.9 m out, below her head (1.3 m up, as the side clips) and at it (1.6 m).
 *  Behind her side (past 90 deg) only the edge of her cheek shows, and a tail streaming past it there is the wind's. */
export const LENS_SET = { ...LENSES };
for (let a = -90; a <= 90; a += 30) { LENS_SET[`lo${a}`] = { a, d: 1.9, h: 1.3, look: 1.15, fov: 44 }; LENS_SET[`hi${a}`] = { a, d: 1.9, h: 1.6, look: 1.4, fov: 44 }; }

/** (M4 w16 fix round, the judge's FIX LIST 3: in the lance draw the tail stood out level behind her head "like a board"
 *  from f30 to f68) THE TAIL'S SHAPE, each tongue (column) as drawn (particle plus offset), world up: `droop` deg its knot to
 *  tip line falls below level (90 hangs, 0 level, < 0 rises), `straight` its knot-to-tip length over its length along the
 *  strip (1 a board), `back` and `side` m its tip behind and to her left of the skull's centre (level, her skull's
 *  forward), `up` m its tip over the skull's centre, `knot` [back, side, up] its knot's, `sag` m its middle hangs under the
 *  knot-to-tip line (by row, not by length). Returns [{ droop, straight, back, side, up, knot, sag }] a tongue. */
export function tailShape(R) {
  const { an, model } = R;
  const CR = peekClothRig(an), out = [];
  if (!CR?.pieces) return out;
  model.updateMatrixWorld(true);
  an.skull(_c, _f);
  const c = _c.clone().applyMatrix4(model.matrixWorld), f = _f.clone().transformDirection(model.matrixWorld);
  const fl = Math.hypot(f.x, f.z) || 1, Fx = f.x / fl, Fz = f.z / fl, Lx = Fz, Lz = -Fx;
  const HL = CR.sys?.colliders?.find((K) => K.name === 'heldLance');
  for (const P of CR.pieces) {
    if (P.kind !== 'tail') continue;
    const x = P.x, ro = P.ro, C = P.C, Rn = Math.round(P.n / C);
    // (the held lance's shaft: the nearest any drawn particle of the tongue comes to its surface, m; null: no held lance)
    const held = (col) => {
      if (!HL || !(HL.r0 > 0)) return null;
      const A = HL.a, B = HL.b, dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l2 = dx * dx + dy * dy + dz * dz;
      if (!(l2 > 1e-6)) return null;
      let m = Infinity;
      for (let r = 0; r < Rn; r++) { const i = col + r * C, px = at(i, 0) - A[0], py = at(i, 1) - A[1], pz = at(i, 2) - A[2];
        const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2)), d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - HL.r0;
        if (d < m) m = d; }
      return +m.toFixed(3);
    };
    const at = (i, k) => x[i * 3 + k] + (ro ? ro[i * 3 + k] : 0);
    for (let col = 0; col < C; col++) {
      let len = 0;
      for (let r = 1; r < Rn; r++) { const i = col + r * C, j = col + (r - 1) * C; len += Math.hypot(at(i, 0) - at(j, 0), at(i, 1) - at(j, 1), at(i, 2) - at(j, 2)); }
      const a = col, b = col + (Rn - 1) * C;
      const dx = at(b, 0) - at(a, 0), dy = at(b, 1) - at(a, 1), dz = at(b, 2) - at(a, 2), hz = Math.hypot(dx, dz);
      const tx = at(b, 0) - c.x, tz = at(b, 2) - c.z, kx = at(a, 0) - c.x, kz = at(a, 2) - c.z;
      // (the drawn tongue's middle point, for its sag off the knot-to-tip line: m below that line)
      const mi = col + Math.round((Rn - 1) / 2) * C, ux = (at(mi, 1) - at(a, 1)) - dy * (Math.round((Rn - 1) / 2) / (Rn - 1));
      out.push({ droop: +(Math.atan2(-dy, hz) * 180 / Math.PI).toFixed(1), straight: +(Math.hypot(dx, dy, dz) / (len || 1)).toFixed(3),
        back: +(-(tx * Fx + tz * Fz)).toFixed(3), side: +(tx * Lx + tz * Lz).toFixed(3), up: +(at(b, 1) - c.y).toFixed(3),
        knot: [+(-(kx * Fx + kz * Fz)).toFixed(3), +(kx * Lx + kz * Lz).toFixed(3), +(at(a, 1) - c.y).toFixed(3)], sag: +(-ux).toFixed(3), held: held(col),
        droopP: +(Math.atan2(-(x[b * 3 + 1] - x[a * 3 + 1]), Math.hypot(x[b * 3] - x[a * 3], x[b * 3 + 2] - x[a * 3 + 2])) * 180 / Math.PI).toFixed(1) });
    }
  }
  return out;
}
