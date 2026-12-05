/**
 * CALIMA · the long coat's swing (armour rung 4, the Veil; M4 wave 0, debt D2).
 *
 * The coat's skirt (tools/build/recipes/armor/pan-4.mjs) is four panels below the seat: two side panels that move with
 * her thighs as her trousers do, and two BACK panels, each hung from one joint at the hip joint on its side
 * (`r5Outfit.coat.joints`), and that joint's STEP joints at the same pivot, which turn a share of its hang (the seat band
 * blends through them, so the coat bends there over a hand's width and does not stretch). Every frame this turns each back panel by two angles: `p` back (about her left-right axis)
 * and `q` out to her side (about her front-back axis). Each angle is
 *   - PUSHED by her thigh: when the thigh swings back (or out) further than at bind, the panel turns back (out) by as
 *     much, times PUSH. That is a hard floor: the panel never lies further in than the thigh has pushed it, so a stride
 *     or a kick cannot put a leg through it;
 *   - and above that floor a damped pendulum, as cloth: it hangs plumb when she leans (gravity, read in the pelvis's
 *     frame), the pelvis's own acceleration throws it (she starts running: the back swings out behind her), the air of
 *     her own run lifts it (DRAG per m/s), and when the thigh swings forward again the panel falls back after it at its
 *     own pace, not with the leg.
 * It never swings in toward her past its plain hang (0) or out past A_MAX. A panel turns as one plate, so it never
 * stretches; the vents (one at each side, one at the back centre) let the four panels part.
 *
 * `coverUnder` hides the Starter's pieces the coat closes over (its back sash panel and the sash's tails): their
 * triangles go to the end of the shared index and the draw range stops before them, as the body's hide mask does
 * (parts.js HideMask); `restore()` puts the authored order back when the coat comes off.
 *
 * Per frame nothing allocates (module scratch only).
 */
import * as THREE from 'three';

/** PUSH: the panel's turn per radian of the thigh's swing past bind. DRAG: the back's lift per m/s of her run (rad), at
 *  most DRAG_MAX. OMEGA2 / DAMP: the pendulum (a long wool coat swings slower than the sash's tails, outfit.js SW). GAIN:
 *  the share of the pelvis's acceleration that throws it (per g), low-passed over LP s. GRAV: the share of plumb it
 *  hangs at when she leans, at most G_MAX (rad; lying back in a slide it would hang through the ground under her).
 *  A_MAX: back, Q_MAX: out, the most it ever stands out (rad). */
export const COAT_SWING = { PUSH: 1.1, PUSH_FOOT: 1.25, DRAG: 0.05, DRAG_MAX: 0.3, OMEGA2: 45, DAMP: 6.5, GAIN: 0.45, LP: 0.08, GRAV: 0.9, G_MAX: 0.6, A_MAX: 1.4, Q_MAX: 0.5 };

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qJ = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _F = new Float64Array(6);

function asinC(x) { return Math.asin(x < -1 ? -1 : x > 1 ? 1 : x); }

/** One angle's step: spring-damper toward `target`, never under `floor` or 0, never over `max`. Writes s[0], s[1]. */
function swing(s, target, floor, max, h, n, C) {
  let a = s[0], v = s[1];
  for (let i = 0; i < n; i++) {
    v += (-C.OMEGA2 * (a - target) - C.DAMP * v) * h;
    a += v * h;
    if (a < floor) { a = floor; if (v < 0) v = 0; }
    if (a < 0) { a = 0; if (v < 0) v = 0; } else if (a > max) { a = max; if (v > 0) v = 0; }
  }
  if (!Number.isFinite(a)) { a = floor; v = 0; }
  s[0] = a; s[1] = v;
}

export class CoatSwing {
  /** `entry` the coat's asset (its skeleton holds the joints at bind), `spec` its `r5Outfit.coat`. */
  constructor(player, entry, spec) {
    this.player = player;
    const hero = new Map();
    player.model.traverse((o) => { if (o.isBone && !hero.has(o.name)) hero.set(o.name, o); });
    let src = null;
    entry.root.traverse((o) => { if (!src && o.isSkinnedMesh) src = o; });
    entry.root.updateMatrixWorld(true);
    const sb = (n) => src?.skeleton.bones.find((b) => b.name === n) || null;
    this.joints = [];
    for (const J of spec?.joints || []) {
      const bone = hero.get(J.name), s = sb(J.name), th = hero.get(J.thigh), ca = hero.get(J.calf), ft = hero.get(J.foot), sT = sb(J.thigh), sC = sb(J.calf), sF = sb(J.foot);
      if (!bone || !s || !th || !ca || !ft || !sT || !sC || !sF || !bone.parent) continue;
      const side = J.side > 0 ? 1 : -1;
      // the thigh's direction at bind in the joint's own frame (the bind space: x her left, y up, z ahead)
      const fr = s.getWorldQuaternion(new THREE.Quaternion()).invert();
      const t0 = new THREE.Vector3().setFromMatrixPosition(sC.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(sT.matrixWorld)).applyQuaternion(fr).normalize();
      // and the line from the hip to the ankle (a bent knee swings the shin and foot back under the panel: a jump's tuck)
      const f0 = new THREE.Vector3().setFromMatrixPosition(sF.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(sT.matrixWorld)).applyQuaternion(fr).normalize();
      this.joints.push({
        bone, thigh: th, calf: ca, foot: ft, pelvis: bone.parent, side,
        bindPos: s.position.clone(), bindQ: s.quaternion.clone(),
        // back: turning about +x takes the hang toward -z (behind her); out: about -side z takes it toward +side x
        axP: new THREE.Vector3(1, 0, 0), axQ: new THREE.Vector3(0, 0, side),
        p0: asinC(-t0.z), q0: asinC(side * t0.x), pf0: asinC(-f0.z), qf0: asinC(side * f0.x),
        P: new Float64Array(2), Q: new Float64Array(2), fP: 0, fQ: 0, pushP: 0, pushQ: 0,
        // the step joints at the same pivot, each turned its share `k` of the hang (the seat band blends through them)
        steps: (J.steps || []).map((S) => ({ bone: hero.get(S.name), k: S.k })).filter((S) => S.bone && S.bone.parent === bone.parent),
      });
    }
    this.primed = false;
    this.ok = this.joints.length > 0;
  }

  update(dt) {
    if (!this.ok || !(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    const C = COAT_SWING, P0 = this.joints[0].pelvis;
    P0.updateWorldMatrix(true, false);
    // the pelvis's velocity and acceleration (world); a teleport or a hitch is not a swing
    const pe = P0.matrixWorld.elements, F = _F;
    if (!this.primed) { F[0] = pe[12]; F[1] = pe[13]; F[2] = pe[14]; F[3] = 0; F[4] = 0; F[5] = 0; this.primed = true; }
    const vx = (pe[12] - F[0]) / dt, vy = (pe[13] - F[1]) / dt, vz = (pe[14] - F[2]) / dt;
    let ax = (vx - F[3]) / dt, ay = (vy - F[4]) / dt, az = (vz - F[5]) / dt;
    F[0] = pe[12]; F[1] = pe[13]; F[2] = pe[14]; F[3] = vx; F[4] = vy; F[5] = vz;
    const tele = vx * vx + vy * vy + vz * vz > 400 || ax * ax + ay * ay + az * az > 900;
    if (tele) { ax = 0; ay = 0; az = 0; }
    const n = dt > 1 / 120 ? 2 : 1, h = dt / n, lp = dt / (dt + C.LP);
    for (const J of this.joints) {
      // the joint's frame now (the pelvis's turn on its bind frame); world vectors into it
      J.pelvis.getWorldQuaternion(_q1);
      _qJ.copy(_q1).multiply(J.bindQ).invert();
      J.calf.updateWorldMatrix(true, false);
      _v1.setFromMatrixPosition(J.calf.matrixWorld).sub(_v2.setFromMatrixPosition(J.thigh.matrixWorld)).applyQuaternion(_qJ).normalize();
      // the floors: how far the thigh, or the line from the hip to the ankle, has swung back, and out, since bind
      let pushP = (asinC(-_v1.z) - J.p0) * C.PUSH, pushQ = (asinC(J.side * _v1.x) - J.q0) * C.PUSH;
      J.foot.updateWorldMatrix(true, false);
      _v1.setFromMatrixPosition(J.foot.matrixWorld).sub(_v2.setFromMatrixPosition(J.thigh.matrixWorld)).applyQuaternion(_qJ).normalize();
      const fP = (asinC(-_v1.z) - J.pf0) * C.PUSH_FOOT, fQ = (asinC(J.side * _v1.x) - J.qf0) * C.PUSH_FOOT;
      if (fP > pushP) pushP = fP;
      if (fQ > pushQ) pushQ = fQ;
      if (!(pushP > 0)) pushP = 0;
      if (!(pushQ > 0)) pushQ = 0;
      J.pushP = pushP; J.pushQ = pushQ;
      // plumb: where down is in this frame
      _v2.set(0, -1, 0).applyQuaternion(_qJ);
      let gP = asinC(-_v2.z) * C.GRAV, gQ = asinC(J.side * _v2.x) * C.GRAV;
      if (gP > C.G_MAX) gP = C.G_MAX;
      if (gQ > C.G_MAX) gQ = C.G_MAX;
      // her run's air (her velocity forward lifts the back) and the pelvis's throw
      _v3.set(tele ? 0 : vx, 0, tele ? 0 : vz).applyQuaternion(_qJ);
      let drag = _v3.z * C.DRAG;
      if (!(drag > 0)) drag = 0; else if (drag > C.DRAG_MAX) drag = C.DRAG_MAX;
      _v3.set(ax, ay, az).applyQuaternion(_qJ);
      J.fP += (_v3.z / 9.81 * C.GAIN - J.fP) * lp;
      J.fQ += (-J.side * _v3.x / 9.81 * C.GAIN - J.fQ) * lp;
      swing(J.P, gP + drag + J.fP, pushP, C.A_MAX, h, n, C);
      swing(J.Q, gQ + J.fQ, pushQ, C.Q_MAX, h, n, C);
      // write the joint (its bind place, its bind turn, then the hang) and its steps (their share of the hang)
      this._write(J, J.bone, 1);
      for (const S of J.steps) this._write(J, S.bone, S.k);
    }
  }

  _write(J, b, k) {
    const p = J.P[0] * k, q = J.Q[0] * k, sp = Math.sin(p * 0.5), sq = Math.sin(q * 0.5);
    _q2.set(J.axP.x * sp, J.axP.y * sp, J.axP.z * sp, Math.cos(p * 0.5));
    _q3.set(J.axQ.x * sq, J.axQ.y * sq, J.axQ.z * sq, Math.cos(q * 0.5));
    b.position.copy(J.bindPos);
    b.quaternion.copy(J.bindQ).multiply(_q3).multiply(_q2);
    b.updateMatrix();
    b.matrixWorld.multiplyMatrices(J.pelvis.matrixWorld, b.matrix);
  }

  /** Each panel's hang now (rad: back, out) and the thigh's floors under it, for rows and probes. */
  info() { return this.joints.map((J) => ({ name: J.bone.name, p: +J.P[0].toFixed(4), q: +J.Q[0].toFixed(4), pushP: +J.pushP.toFixed(4), pushQ: +J.pushQ.toFixed(4) })); }
}

/**
 * Hide the triangles of `meshes` (the set the coat is worn over) with any corner carried mostly (> 0.5) by joints
 * whose names start with one of `names`. Returns `{ restore(), hidden }` (`hidden`: triangles hidden, the shadow proxy's too).
 */
export function coverUnder(meshes, names) {
  const re = new RegExp(`^(${names.join('|')})`);
  const done = [];
  let hidden = 0;
  for (const m of meshes) {
    const g = m.geometry, idx = g?.index;
    if (!idx || !m.skeleton || !g.attributes.skinIndex) continue;
    // (the shadow proxy, `Caster`, draws its whole index in the shadow pass (outfit.js _bindCaster resets its draw range
    //  every frame): there a covered triangle is folded to a point instead, so a hidden panel casts no shadow either)
    const caster = m.name === 'Caster';
    const bones = m.skeleton.bones, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, hit = new Uint8Array(si.count);
    const isCov = bones.map((b) => re.test(b?.name || ''));
    for (let i = 0; i < si.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (isCov[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      hit[i] = w > 0.5 ? 1 : 0;
    }
    const arr = idx.array, full = arr.slice(), tail = [];
    let a = 0;
    for (let t = 0; t + 2 < full.length; t += 3) {
      const i0 = full[t], i1 = full[t + 1], i2 = full[t + 2];
      // (any corner: a triangle with one corner on a covered joint stretched from the belt to that corner, up to 0.7 m
      //  out from her in a crouch, once the rest of its piece was hidden)
      if (hit[i0] || hit[i1] || hit[i2]) { if (caster) { arr[a++] = i0; arr[a++] = i0; arr[a++] = i0; hidden++; } else tail.push(i0, i1, i2); }
      else { arr[a++] = i0; arr[a++] = i1; arr[a++] = i2; }
    }
    if (caster) { if (a === full.length && !full.every((v, k) => v === arr[k])) { idx.needsUpdate = true; done.push({ g, full, start: g.drawRange.start, count: g.drawRange.count, caster: true }); } continue; }
    if (!tail.length) continue;
    const kept = a;
    for (let k = 0; k < tail.length; k++) arr[a++] = tail[k];
    idx.needsUpdate = true;
    done.push({ g, full, start: g.drawRange.start, count: g.drawRange.count });
    g.drawRange.start = 0; g.drawRange.count = kept;
    hidden += tail.length / 3;
  }
  return {
    hidden,
    restore() {
      for (const d of done) { d.g.index.array.set(d.full); d.g.index.needsUpdate = true; if (!d.caster) { d.g.drawRange.start = d.start; d.g.drawRange.count = d.count; } }
      done.length = 0;
    },
  };
}
