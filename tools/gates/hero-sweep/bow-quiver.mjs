/**
 * (M4 w16 stow fix round, the blind judge's FIX LIST 2) BOW AND QUIVER: does the stowed bow pass through the quiver?
 *
 * The blind judge's frames at b22ab8b6 (hBowGrab3qb f108 and f131, hClickJogBack f0 and f24): with the quiver drawn in
 * behind her right hip, the stowed bow's lower limb ran behind the tube and its string in front of it, so the quiver
 * sat inside the bow. This reads, from the kit as drawn (skinned, world metres):
 *   - stave: how far the bow's stave (its vertices more than STRING_OFF off the tip-to-tip line) keeps outside the
 *     quiver's tube (the tube: its two farthest-apart vertices for the axis, the median distance to that axis for its
 *     radius, as the cloth and the grader find it). Negative: the stave is inside the tube.
 *   - string: the same for the string (the tip-to-tip line, less its radius).
 *   - inside: whether the tube's axis passes through the bow's own D, the flat shape between the string and the stave
 *     (the axis meets the bow's plane at a point between the string and the stave): the quiver is inside the bow.
 * Browser-free: imported by bow-quiver.test.mjs.
 */
import * as THREE from 'three';

/** a stave vertex lies more than this off the tip-to-tip line (m); the string's own vertices lie within it */
export const STRING_OFF = 0.008;
/** the string's radius (m) */
export const STRING_R = 0.002;

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

function segPt(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-12 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = a.x + abx * t - p.x, dy = a.y + aby * t - p.y, dz = a.z + abz * t - p.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function segSeg(a, b, c, d, n = 32) {
  let m = Infinity;
  for (let i = 0; i <= n; i++) { _v.copy(a).lerp(b, i / n); const e = segPt(_v, c, d); if (e < m) m = e; }
  for (let i = 0; i <= n; i++) { _v.copy(c).lerp(d, i / n); const e = segPt(_v, a, b); if (e < m) m = e; }
  return m;
}

/** Built once per kit mesh: the bow's and the quiver's vertex lists, the quiver's axis ends and radius at bind. */
export function bowQuiverSetup(km) {
  const g = km.geometry, P = g.getAttribute('_piece'), pos = g.getAttribute('position');
  if (!P) return null;
  km.updateMatrixWorld(true);
  const bow = [], qv = [];
  for (let i = 0; i < pos.count; i++) { const k = Math.round(P.getX(i)); if (k & 2) bow.push(i); if (k & 4) qv.push(i); }
  if (bow.length < 16 || qv.length < 8) return null;
  const at = (i, o = new THREE.Vector3()) => { km.getVertexPosition(i, o); return o.applyMatrix4(km.matrixWorld); };
  // the bow's tips: its lowest and highest vertex in the file (the row A100 reads them so)
  let lo = bow[0], hi = bow[0];
  for (const i of bow) { if (pos.getY(i) < pos.getY(lo)) lo = i; if (pos.getY(i) > pos.getY(hi)) hi = i; }
  // the quiver's axis: its two farthest-apart vertices (from the first, then from that one), as cloth/rig.js finds it
  const q0 = at(qv[0]); let ia = qv[0], d = -1;
  for (const i of qv) { const e = at(i, _a).distanceTo(q0); if (e > d) { d = e; ia = i; } }
  const pa = at(ia); let ib = ia; d = -1;
  for (const i of qv) { const e = at(i, _a).distanceTo(pa); if (e > d) { d = e; ib = i; } }
  const pb = at(ib), ds = [];
  for (const i of qv) ds.push(segPt(at(i, _a), pa, pb));
  ds.sort((x, y) => x - y);
  const r = ds[Math.floor(ds.length / 2)];
  // the stave: the bow's vertices off the tip-to-tip line (at bind), every 2nd
  const A = at(lo), B = at(hi), stave = [];
  for (let k = 0; k < bow.length; k += 2) { const i = bow[k]; if (segPt(at(i, _a), A, B) > STRING_OFF) stave.push(i); }
  return { km, lo, hi, ia, ib, r, stave };
}

/**
 * The bow against the quiver now: { stave, string, inside, depth } (m; stave and string negative when inside the tube;
 * inside true when the tube's axis passes through the bow's D; depth how far into the D, m). null when the bow is in her
 * hand (hidden) or the setup failed.
 */
export function bowQuiver(S, kit) {
  if (!S || (kit.hidden & 2) || (kit.hidden & 4)) return null;
  const km = S.km;
  km.updateMatrixWorld(true);
  km.skeleton?.update?.();
  const at = (i, o) => { km.getVertexPosition(i, o); return o.applyMatrix4(km.matrixWorld); };
  const A = at(S.lo, new THREE.Vector3()), B = at(S.hi, new THREE.Vector3());
  const QA = at(S.ia, new THREE.Vector3()), QB = at(S.ib, new THREE.Vector3());
  let stave = Infinity;
  const pts = S.stave.map((i) => at(i, new THREE.Vector3()));
  for (const p of pts) { const e = segPt(p, QA, QB) - S.r; if (e < stave) stave = e; }
  const string = segSeg(A, B, QA, QB) - S.r - STRING_R;
  // the bow's plane: the string's line and the stave's mean off it
  const u = B.clone().sub(A), L = u.length(); u.normalize();
  const off = new THREE.Vector3();
  for (const p of pts) { const q = p.clone().sub(A); off.add(q.addScaledVector(u, -q.dot(u))); }
  if (off.lengthSq() < 1e-12) return { stave, string, inside: false, depth: 0 };
  const w = off.normalize(), n = new THREE.Vector3().crossVectors(u, w).normalize();
  // where the tube's axis meets the plane
  const sa = QA.clone().sub(A).dot(n), sb = QB.clone().sub(A).dot(n);
  let inside = false, depth = 0;
  if (sa * sb < 0) {
    const t = sa / (sa - sb), X = QA.clone().lerp(QB, t).sub(A), xu = X.dot(u), xw = X.dot(w);
    if (xu > 0 && xu < L && xw > 0) {
      // the stave's own height off the string there (the stave's points within 3 % of the bow's length of it)
      let h = 0;
      for (const p of pts) { const q = p.clone().sub(A), pu = q.dot(u); if (Math.abs(pu - xu) < 0.03 * L) { const pw = q.dot(w); if (pw > h) h = pw; } }
      if (xw < h) { inside = true; depth = Math.min(xw, h - xw); }
    }
  }
  return { stave, string, inside, depth };
}
