/**
 * M4 w0e (ruling R-M4-4b, Dec 5, provisional): THE DODGE ROLL, REBUILT AS A SHOULDER ROLL.
 *
 * The roll clip (Roll_RM) is a diving somersault: she flew flat through the air, went head down with her feet up, then
 * popped back up. On film it read as a dive, not a roll. This layer poses her whole body for the roll from keys on the
 * roll's own clock (k = player.dodgeK, 0..1 over 0.82 s), so the clip only gives the root's travel (the same 3.4 m on
 * the same curve) and the time. The clip's pose is replaced by this one at the roll's weight.
 *
 * The shape (char space: x her left, y up, z the way she rolls):
 *   1. drop (k 0-0.2): she steps into a deep lunge, leans forward and tucks; her left hand goes to the ground ahead.
 *   2. roll (k 0.2-0.45): she goes down onto her LEFT shoulder, head tucked and turned away, knees to her chest, and
 *      rolls along her left side and back to her left hip.
 *   3. come up (k 0.45-0.67): her feet come down under her hips and she rises out of the crouch, in stride when a
 *      moving roll hands over to the run (player.js cuts it at 0.55 s, k 0.67); a standing roll straightens by k 0.9.
 *
 * Why the left side and not flat across her back: the bow and the lance cross in an X on her back, the quiver rides
 * her right hip. Measured lying flat on her back or on her right side, the kit lifts her 0.25-0.6 m off the ground;
 * on her left side and front-left, 0-0.1 m. So she rolls over the side without kit, and the kit stays up.
 *
 * Her trunk turns one full circle (`roll`) about an axis tipped `tilt` under level (it points to her left and down).
 * A turn about a tipped axis keeps her trunk line from ever pointing straight down, so her head is never under her
 * hips while her feet are off the ground; and a full circle ends where it began, so she comes up facing the way she
 * rolled. A smaller turn about her own trunk line (`twist`) keeps her back and the kit facing up.
 *
 * Only while she rolls, and after it while the roll's weight runs out (held at the roll's last k). No allocation.
 */
import * as THREE from 'three';
import { clamp } from './playerCommon.js';

const D = Math.PI / 180;
/* (the keys: [k, value] in degrees, on the roll's clock. `roll`, `tilt`, `fwd`, `twist`: the trunk's turn (above).
 *  `curl`: how far her spine bends forward, shared over spine 1-5. `tuck`: her neck and head bent toward her chest;
 *  `look`: her head turned (minus: to her right, away from the shoulder she rolls on). `hip`, `knee`, `point`: each leg's bend in her trunk's frame (hip + brings the knee up,
 *  knee + bends it, point + points the toes); L and R where they differ. `spread`: the legs apart (each out to its
 *  side). Hands: `handR`/`handL` are [k, left, up, forward] from the shoulder in her trunk's frame (m)) */
export const ROLL2 = {
  // the trunk: `roll` is the turn about the tipped axis (deg, 0 to 360), `tilt` the axis's tip under level (deg)
  tilt: 52,
  roll: [[0, 0], [0.08, 22], [0.18, 80], [0.28, 150], [0.38, 215], [0.46, 270], [0.53, 320], [0.6, 350], [0.68, 360]],
  // ...and her trunk leaned forward over her feet as she comes up (deg, about her side-to-side line)
  fwd: [[0, 0], [0.38, 0], [0.46, 40], [0.54, 45], [0.62, 25], [0.72, 8], [0.82, 0]],
  /* (her feet on the ground, `plantL`/`plantR` (0..1): her left foot stays where she stood as she drops; her right foot
   *  steps ahead (`stepR`: [left, forward] m from where her root will be at k 0.12, set down at k 0.05) and pushes her into the roll; both come
   *  down under her as she comes up (`landL`/`landR`, from where her root will be at k 0.6, set down at k 0.42). Each stays where it was set down in the
   *  world. `height`: her hips' height over the ground while her feet carry her (m), weighted by `carry`) */
  plantL: [[0, 1], [0.1, 1], [0.16, 1], [0.22, 0], [0.42, 0], [0.52, 1], [1, 1]],
  plantR: [[0, 1], [0.015, 0], [0.06, 0], [0.08, 1], [0.2, 1], [0.24, 0], [0.42, 0], [0.52, 1], [1, 1]],
  stepR: [-0.12, 0.15], landL: [0.14, 0.25], landR: [-0.12, 0.0],
  carry: [[0, 1], [0.2, 1], [0.25, 0], [0.44, 0], [0.54, 1], [1, 1]],
  height: [[0, 0.87], [0.07, 0.7], [0.14, 0.52], [0.2, 0.43], [0.25, 0.34], [0.44, 0.42], [0.5, 0.47], [0.55, 0.5], [0.61, 0.62], [0.67, 0.75], [0.76, 0.85], [0.86, 0.87]],
  // ...and a turn about her own trunk line on top (deg): + keeps her back, and the bow, lance and quiver on it, off the
  // ground as she goes over her left side (without it they lifted her 0.2-0.4 m off the ground)
  twist: [[0, 0], [0.2, 15], [0.28, 45], [0.36, 55], [0.46, 55], [0.54, 30], [0.62, 0]],
  curl: [[0, 0], [0.1, 20], [0.2, 30], [0.3, 25], [0.45, 25], [0.55, 30], [0.62, 25], [0.7, 10], [0.8, 4], [0.9, 0]],
  tuck: [[0, 0], [0.15, 20], [0.25, 15], [0.45, 15], [0.6, 10], [0.7, 0]],
  look: [[0, 0], [0.15, -15], [0.3, -30], [0.5, -20], [0.6, 0]],
  lean: [[0, 0], [0.15, 10], [0.28, 45], [0.45, 40], [0.58, 0]],
  hipL: [[0, 0], [0.08, 60], [0.14, 70], [0.2, 85], [0.26, 115], [0.42, 115], [0.5, 105], [0.58, 100], [0.66, 60], [0.76, 15], [0.88, 0]],
  hipR: [[0, 0], [0.03, 50], [0.08, 60], [0.18, 80], [0.24, 95], [0.3, 115], [0.42, 115], [0.5, 105], [0.58, 95], [0.66, 30], [0.76, 8], [0.88, 0]],
  kneeL: [[0, 0], [0.08, 80], [0.14, 90], [0.2, 110], [0.26, 130], [0.42, 130], [0.5, 115], [0.58, 105], [0.66, 65], [0.76, 20], [0.88, 0]],
  kneeR: [[0, 0], [0.03, 70], [0.08, 80], [0.18, 90], [0.24, 115], [0.3, 130], [0.42, 130], [0.5, 115], [0.58, 100], [0.66, 50], [0.76, 15], [0.88, 0]],
  point: [[0, 0], [0.2, 0], [0.3, 25], [0.48, 25], [0.56, 0]],
  spread: [[0, 0], [0.2, 6], [0.4, 10], [0.6, 6], [0.8, 0]],
  handR: [[0, -0.05, -0.45, 0.15], [0.1, 0.0, -0.3, 0.35], [0.2, 0.1, -0.2, 0.3], [0.3, 0.15, -0.15, 0.22], [0.45, 0.15, -0.2, 0.22],
    [0.58, 0.0, -0.4, 0.3], [0.7, -0.05, -0.45, 0.15]],
  handL: [[0, 0.05, -0.45, 0.15], [0.1, 0.02, -0.3, 0.4], [0.2, -0.05, -0.2, 0.4], [0.3, -0.15, -0.15, 0.22], [0.45, -0.15, -0.2, 0.22],
    [0.58, -0.02, -0.4, 0.3], [0.7, 0.05, -0.45, 0.15]],
  /* (how the pose comes in at the roll's start and goes out at its end, k: in over in0-in1, out over out0-out1; and how
   *  the arms come in and out, the same way, so the arms of a run or a held weapon hand over smoothly) */
  in: [0, 0.06], out: [0.86, 1], armIn: [0.02, 0.1], armOut: [0.66, 0.8],
  /* (her left hand put on the ground ahead of her left shoulder as she goes down (`reach`, 0..1; `reachAt`: [left, up,
   *  forward] m from the shoulder, up from the ground): she lowers herself onto it, then onto her shoulder) */
  reach: [[0, 0], [0.12, 0], [0.16, 1], [0.19, 1], [0.23, 0]], reachAt: [0.05, 0.04, 0.3],
};

/** a key track at k: a smooth curve through the keys (Catmull-Rom), flat past the ends */
export function keyAt(K, k, c = 1) {
  const n = K.length;
  if (k <= K[0][0]) return K[0][c];
  if (k >= K[n - 1][0]) return K[n - 1][c];
  let i = 0;
  while (i < n - 2 && k > K[i + 1][0]) i++;
  const a = K[Math.max(0, i - 1)], b = K[i], d = K[i + 1], e = K[Math.min(n - 1, i + 2)];
  const t = (k - b[0]) / (d[0] - b[0]), h = d[0] - b[0];
  // (tangents scaled to the segment's own length, and flat at a key that is a peak, a dip or a plateau's edge, so the
  //  curve never runs past its keys: a weight stays in 0..1)
  const tan = (p, q, r) => ((q[c] - p[c]) * (r[c] - q[c]) <= 0 ? 0 : (r[c] - p[c]) / (r[0] - p[0]) * h);
  let m0 = i > 0 ? tan(a, b, d) : 0, m1 = i + 2 < n ? tan(b, d, e) : 0;
  const sec = d[c] - b[c];
  if (sec === 0) { m0 = 0; m1 = 0; } else { m0 = clamp(m0 / sec, 0, 3) * sec; m1 = clamp(m1 / sec, 0, 3) * sec; }
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[c] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * d[c] + (t3 - t2) * m1;
}
const ss = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const _R = new THREE.Quaternion(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _e = new THREE.Euler(), _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
const _pole = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _X = new THREE.Vector3(1, 0, 0), _Z = new THREE.Vector3(0, 0, 1);
const _ax = new THREE.Vector3(), _qx = new THREE.Quaternion(), _qt = new THREE.Quaternion();
/** (the ankle joint's height over the sole, m) */
const ANKLE = 0.077;
/** (the ball joint's height over the sole, m) */
const BALL = 0.022;
const SPINE = ['spine1', 'spine2', 'spine3', 'spine4', 'spine5'], SPINE_SHARE = [0.16, 0.22, 0.24, 0.22, 0.16];

export class ShoulderRoll {
  /**
   * Pose her for the roll (see the file's head). Called from `_rollExit`, on the pose after the ground conform and
   * before the roll's ground pass. Returns the pose's weight this step (0 when off).
   */
  _shoulderRoll(p) {
    const b = this.b, S = ROLL2, w0 = this._dodgeW || 0;
    if (p.dodging) this._srK = clamp(p.dodgeK ?? 0, 0, 1);
    else if (w0 <= 0.02) this._srK = null;
    const k = this._srK;
    if (k == null || w0 <= 0.02 || !b.pelvis || !b.spine3) { this._srW = 0; if (this._srPlant) this._srPlant[0] = this._srPlant[1] = 0; return 0; }
    const w = w0 * ss(k, S.in[0], S.in[1] + 1e-6) * (1 - ss(k, S.out[0], S.out[1]));
    this._srW = w;
    if (w <= 1e-3) return 0;
    // the trunk's turn
    _ax.set(Math.cos(S.tilt * D), -Math.sin(S.tilt * D), 0);
    _qx.setFromAxisAngle(_ax, keyAt(S.roll, k) * D);
    _qt.setFromAxisAngle(_Y, keyAt(S.twist, k) * D);
    _R.copy(_qx).multiply(_qt);
    const fw = keyAt(S.fwd, k) * D;
    if (fw) { _q2.setFromAxisAngle(_X, fw); _R.premultiply(_q2); }
    this._srR = this._srR || new THREE.Quaternion();
    this._srR.copy(_R);
    // pelvis, spine, neck and head: each set to the turn x its curl x its bind orientation, at the weight
    this._srSet(b.pelvis, 0, 0, w);
    const curl = keyAt(S.curl, k) * D;
    let cum = 0;
    for (let i = 0; i < SPINE.length; i++) {
      const e = b[SPINE[i]];
      if (!e) continue;
      cum += curl * SPINE_SHARE[i];
      this._srSet(e, cum, 0, w);
    }
    const tuck = keyAt(S.tuck, k) * D, look = keyAt(S.look, k) * D, lean = keyAt(S.lean, k) * D;
    if (b.neck1) this._srSet(b.neck1, cum + tuck * 0.4, look * 0.4, w, lean * 0.4);
    if (b.neck2) this._srSet(b.neck2, cum + tuck * 0.75, look * 0.75, w, lean * 0.75);
    if (b.head) this._srSet(b.head, cum + tuck, look, w, lean);
    b.pelvis.bone.updateMatrixWorld(true);
    // her hips' height while her feet carry her (in the roll itself the ground pass holds her on the ground)
    const carry = keyAt(S.carry, k) * w;
    this._srCarry = carry; this._srCarryDy = 0;
    if (carry > 1e-3) {
      this._charOf(b.pelvis.bone, _a);
      _t.copy(_a); const gy = this._rollGroundY(_t, p);
      const dy = (gy + keyAt(S.height, k) - _a.y) * carry;
      this._srCarryDy = dy;
      _d.set(0, dy, 0).applyMatrix3(this._pelvisM3);
      b.pelvis.bone.position.add(_d);
      b.pelvis.bone.updateMatrixWorld(true);
    }
    // (where each foot is set down: latched in the world when its key comes)
    const A = this._srAnc || (this._srAnc = { L: new THREE.Vector3(), R: new THREE.Vector3(), l: -1, r: -1 });
    if (p.dodging && (p.dodgeK ?? 0) < (this._srK0 ?? 1)) { A.l = -1; A.r = -1; }   // (a new roll)
    this._srK0 = p.dodging ? (p.dodgeK ?? 0) : this._srK0;
    // (a foot set down ahead of where her root will be when it carries her: the roll's own travel to k `at`)
    const ahead = (at) => (this.T.rollExit?.dodgeDist ?? 3.4) * Math.max(0, (this.rollProgress(at) ?? 0) - (this.rollProgress(k) ?? 0));
    const latch = (side, stage, x, z) => {
      _t.set(x, 0, z); _t.y = this._rollGroundY(_t, p) + ANKLE;
      this.model.localToWorld(_t);
      (side ? A.R : A.L).copy(_t);
      if (side) A.r = stage; else A.l = stage;
    };
    if (A.l < 0) {
      this._charOf(b.footL.bone, _a); latch(0, 0, _a.x, _a.z);
      // (and her feet's flat, standing turn, read off the pose she stood in: the bind pose's foot is not flat)
      if (!A.qL) { A.qL = new THREE.Quaternion(); A.qR = new THREE.Quaternion(); }
      this._liveW(b.footL.bone, A.qL); this._liveW(b.footR.bone, A.qR);
    }
    if (A.r < 0 && k >= 0.05) latch(1, 0, S.stepR[0], S.stepR[1] + ahead(0.12));
    if (A.l < 1 && k >= 0.42) latch(0, 1, S.landL[0], S.landL[1] + ahead(0.6));
    if (A.r < 1 && k >= 0.42) latch(1, 1, S.landR[0], S.landR[1] + ahead(0.6));
    this._srPlant = this._srPlant || [0, 0];
    // the legs, in the trunk's frame
    const spread = keyAt(S.spread, k) * D, point = keyAt(S.point, k) * D;
    for (let s = 0; s < 2; s++) {
      const th = s ? b.thighR : b.thighL, ca = s ? b.calfR : b.calfL, ft = s ? b.footR : b.footL;
      if (!th || !ca || !ft) continue;
      const H = keyAt(s ? S.hipR : S.hipL, k) * D, K = keyAt(s ? S.kneeR : S.kneeL, k) * D;
      _e.set(-H, 0, s ? -spread : spread, 'XYZ');
      _q.setFromEuler(_e).premultiply(_R);
      _d.set(0, -1, 0).applyQuaternion(_q);
      this._srAim(th, ca.bone, _d, w);
      _q2.setFromAxisAngle(_X, -H + K);
      _q.copy(_R).multiply(_q2);
      _d.set(0, -1, 0).applyQuaternion(_q);
      this._srAim(ca, ft.bone, _d, w);
      // (the foot: the shin's turn, then pointed, on her standing foot's turn)
      _q2.setFromAxisAngle(_X, -H + K + point);
      _q.copy(_R).multiply(_q2).multiply(s ? A.qR : A.qL);
      this._srSetQ(ft, _q, w);
      // (...and on the ground where it is set down, the sole flat)
      const pw = keyAt(s ? S.plantR : S.plantL, k) * w;
      this._srPlant[s] = (s ? A.r : A.l) >= 0 ? pw : 0;
      if (pw > 1e-3 && (s ? A.r : A.l) >= 0) {
        _t.copy(s ? A.R : A.L); this.model.worldToLocal(_t);
        this._charOf(ft.bone, _a);
        _a.lerp(_t, pw);
        this._legTo(s, _a, 0);
        this._srSetQ(ft, s ? A.qR : A.qL, pw);
      }
      // (...and never into the ground: an ankle under its own height over the ground is lifted onto it)
      this._charOf(ft.bone, _a);
      const fy = this._rollGroundY(_a, p) + ANKLE;
      if (_a.y < fy) { _a.y = fy; this._legTo(s, _a, 0); }
      // (...nor the ball of the foot: the foot is turned up about the ankle until it is on the ground)
      const bl = s ? b.ballR : b.ballL;
      if (bl) {
        this._charOf(bl.bone, _c);
        const by = this._rollGroundY(_c, p) + BALL;
        if (_c.y < by) {
          this._charOf(ft.bone, _a);
          _c.sub(_a); const L = _c.length(), h = Math.hypot(_c.x, _c.z), up = clamp(by - _a.y, -L, L);
          if (L > 1e-4 && h > 1e-4) { const hz = Math.sqrt(Math.max(0, L * L - up * up)) / h; _d.set(_c.x * hz, up, _c.z * hz).normalize(); this._srAim(ft, bl.bone, _d, 1); }
        }
      }
    }
    // the arms (not while a lance is in her hands: the melee layer holds them on the haft)
    const armW = w * ss(k, S.armIn[0], S.armIn[1]) * (1 - ss(k, S.armOut[0], S.armOut[1]));
    if (armW > 1e-3 && !(this.melee?.w > 0.02) && this._ikArm) {
      for (let s = 0; s < 2; s++) {
        const up = s ? b.upArmR : b.upArmL;
        if (!up) continue;
        const H = s ? S.handR : S.handL;
        this._charOf(up.bone, _a);
        _t.set(keyAt(H, k, 1), keyAt(H, k, 2), keyAt(H, k, 3)).applyQuaternion(_R).add(_a);
        // (the elbow out to her side and down)
        _pole.set(s ? -0.8 : 0.8, -0.5, -0.2).applyQuaternion(_R);
        // (the left hand onto the ground ahead of its shoulder)
        const rw = s ? 0 : keyAt(S.reach, k);
        if (rw > 1e-3) {
          _c.set(_a.x + S.reachAt[0], 0, _a.z + S.reachAt[2]); _c.y = this._rollGroundY(_c, p) + S.reachAt[1];
          _t.lerp(_c, rw);
        }
        this._ikArm(s ? 'r' : 'l', _t, _pole, armW, null);
      }
    }
    b.pelvis.bone.updateMatrixWorld(true);
    return w;
  }

  /** (a trunk bone set to the roll's turn x Rx(curl) x Ry(look) x its bind orientation, slerped from its live one by w) */
  _srSet(e, curl, look, w, lean = 0) {
    _q2.setFromAxisAngle(_X, curl);
    _q3.setFromAxisAngle(_Y, look);
    _q.copy(this._srR).multiply(_q2).multiply(_q3);
    if (lean) { _q3.setFromAxisAngle(_Z, lean); _q.multiply(_q3); }
    _q.multiply(e.W);
    this._srSetQ(e, _q, w);
  }

  /** (a bone's char orientation slerped toward `q` by w) */
  _srSetQ(e, q, w) {
    if (w < 0.999) { this._liveW(e.bone, _q3); _q3.slerp(q, w); this.space.setCharQ(e, _q3); }
    else this.space.setCharQ(e, q);
    e.bone.updateMatrixWorld(true);
  }

  /** (turn a bone so the line from it to `child` points along `dir` (char), by the least turn, at weight w) */
  _srAim(e, child, dir, w) {
    this._charOf(e.bone, _a); this._charOf(child, _c);
    _c.sub(_a);
    if (_c.lengthSq() < 1e-8) return;
    _c.normalize();
    _q.setFromUnitVectors(_c, dir);
    if (w < 0.999) _q.slerp(_q2.identity(), 1 - w);
    this.space.rotCharQ(e, _q, false);
    e.bone.updateMatrixWorld(true);
  }
}
