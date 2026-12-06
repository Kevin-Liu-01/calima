/**
 * M4 w0e (ruling R-M4-4b, Dec 5, provisional): THE DODGE ROLL, REBUILT AS A SHOULDER ROLL.
 *
 * The roll clip (Roll_RM) is a diving somersault: she flew flat through the air, went head down with her feet up, then
 * popped back up. On film it read as a dive, not a roll. This layer poses her whole body for the roll from keys on the
 * roll's own clock (k = player.dodgeK, 0..1 over 0.82 s), so the clip only gives the root's travel (the same 3.4 m on
 * the same curve) and the time. The clip's pose is replaced by this one at the roll's weight.
 *
 * The shape (char space: x her left, y up, z the way she rolls), fix round after the check at 4f43c9b1, and M4 w0f
 * (R-M4-10: her left shoulder reaches the ground before her head; her head never touches first):
 *   1. drop (k 0-0.33): her left foot steps ahead (set down by k 0.095) while her right foot is still on the ground, so
 *      she never hops (M4 w0f fix round: both feet were 0.04 m up at k 0.08). Then her right foot steps through and is
 *      set down (k 0.19-0.23) to push, 0.45 m behind and 0.25 m to the right of where her hips will be at k 0.3 (set
 *      closer, under her hips, the cloth panel on her right hip was caught under her foot and went 0.11 m into the
 *      ground in a roll from a crouch). M4 w0g (R-M4-17, judged by eye): her trunk turns so her left side faces the
 *      ground by k 0.2 (`twist` 45 deg; her right shoulder about 0.25 m higher than her left), and she leans forward
 *      (at most 95 deg at k 0.28) and to her left. Her LEFT SHOULDER meets the ground first (k 0.31-0.33 in Node): her
 *      left arm lies along her side with the forearm across her belly (`handL`, `poleL`), not put out on the ground
 *      (`reach` is off: she used to land on her forearm). Her back leg follows low: a leg off the ground keeps its knee
 *      just above her left shoulder until the shoulder is down (`kneeUp`, _srKneeUp), so neither knee lands first.
 *      Her chin is tucked, her head turned and tipped to her right, up off the ground (`tuck`, `look`, `lean`).
 *      Her head goes under her hips only here, while her right foot is still on the ground. Her hips stay 0.06-0.08 m
 *      higher through the drop than before (`height`), so her knees and hips do not press the cloth panels at her sides
 *      into the ground.
 *      Why at most 85 deg: the bow's top end sits 0.32 m left of her left shoulder and 0.41 m above it. Leaned further
 *      forward (98 deg before), that end reached the ground first and held her shoulder 0.04 m up.
 *   2. roll (k 0.3-0.46): her right foot leaves the ground last (k 0.33-0.39), once her trunk has swung back up, so her
 *      head is well over her hips whenever both feet are off (0.16 m in Node). She rolls onto her left side, then back
 *      onto her left hip, knees to her chest.
 *   3. come up (k 0.46-0.67): her feet come down under her hips and she rises out of the crouch, in stride when a
 *      moving roll hands over to the run (player.js cuts it at 0.55 s, k 0.67); a standing roll straightens by k 0.9.
 *
 * Why the left side and not flat across her back: the bow and the lance cross in an X on her back, the quiver rides
 * her right hip. Measured lying flat on her back or on her right side, the kit lifts her 0.25-0.6 m off the ground;
 * on her left side and front-left, 0-0.1 m. So she rolls over the side without kit, and the kit stays up.
 *
 * Her trunk is tipped from upright toward a lean (`tiltF` forward, `tiltL` to her left) by the shortest turn, about a
 * level axis. So she never turns about the vertical and keeps facing the way she rolls (the round before turned her
 * trunk about a tipped axis, and mid-roll she faced back the way she came). A smaller turn about her own trunk line
 * (`twist`) puts her left shoulder down first, then keeps her back and the kit facing up.
 *
 * Only while she rolls, and after it while the roll's weight runs out (held at the roll's last k). No allocation.
 */
import * as THREE from 'three';
import { clamp } from './playerCommon.js';

const D = Math.PI / 180;
/* (the keys: [k, value] in degrees, on the roll's clock. `tiltF`, `tiltL`, `twist`: the trunk's lean and turn (above).
 *  `curl`: how far her spine bends forward, shared over spine 1-5. `tuck`: her neck and head bent toward her chest;
 *  `look`: her head turned (minus: to her right, away from the shoulder she rolls on). `hip`, `knee`, `point`: each leg's bend in her trunk's frame (hip + brings the knee up,
 *  knee + bends it, point + points the toes); L and R where they differ. `spread`: the legs apart (each out to its
 *  side). Hands: `handR`/`handL` are [k, left, up, forward] from the shoulder in her trunk's frame (m)) */
export const ROLL2 = {
  /* (the trunk's lean, deg: `tiltF` forward, `tiltL` to her left; her trunk is tipped from upright by the shortest turn
   *  toward that lean, so she never turns about the vertical and keeps facing the way she rolls. Past 90 her head is
   *  under her hips: only while her front foot is still on the ground, as she puts her left shoulder down) */
  tiltF: [[0, 0], [0.06, 18], [0.12, 40], [0.2, 62], [0.25, 88], [0.28, 95], [0.31, 91], [0.34, 88], [0.38, 68], [0.44, 40], [0.5, 15], [0.56, 5], [0.6, 25], [0.66, 25], [0.74, 8], [0.84, 0]],
  tiltL: [[0, 0], [0.06, 5], [0.12, 20], [0.2, 35], [0.25, 35], [0.29, 30], [0.34, 25], [0.38, 25], [0.44, 30], [0.5, 20], [0.56, 5], [0.6, 0]],
  /* (her feet on the ground, `plantL`/`plantR` (0..1): her left foot steps ahead (`stepL`: [left, forward] m from where her
   *  root will be at k `stepAt`, latched at k `stepK`) and carries her as she puts her left shoulder down; her right foot
   *  stays down until the left is set, then steps through and is set down again (`stepR`, from where her root will be at
   *  k `stepRAt`, latched at k `stepRK`) to push her over her left shoulder: it is the last foot off the ground, so her
   *  head is over her hips again before both feet are off (M4 w0f); both come down under her as she comes up (`landL`/`landR`, from where her root
   *  will be at k 0.6, latched at k 0.42). Each stays where it was set down in the world. `height`: her hips' height
   *  over the ground while her feet carry her (m), weighted by `carry`) */
  plantL: [[0, 1], [0.02, 1], [0.035, 0], [0.075, 0], [0.095, 1], [0.2, 1], [0.26, 0], [0.42, 0], [0.52, 1], [1, 1]],
  plantR: [[0, 1], [0.085, 1], [0.11, 0], [0.19, 0], [0.23, 1], [0.31, 1], [0.35, 0], [0.42, 0], [0.52, 1], [1, 1]],
  stepL: [0.1, 0.0], stepK: 0.04, stepAt: 0.18, stepR: [-0.25, -0.45], stepRK: 0.12, stepRAt: 0.3, landL: [0.14, 0.12], landR: [-0.12, -0.08],
  carry: [[0, 1], [0.24, 1], [0.3, 0], [0.44, 0], [0.54, 1], [1, 1]],
  height: [[0, 0.87], [0.07, 0.74], [0.14, 0.62], [0.2, 0.62], [0.26, 0.56], [0.32, 0.45], [0.38, 0.42], [0.44, 0.42], [0.5, 0.47], [0.55, 0.5], [0.61, 0.62], [0.67, 0.75], [0.76, 0.85], [0.86, 0.87]],
  /* (...and a turn about her own trunk line (deg): minus turns her left side to the ground and her right shoulder up.
   *  M4 w0g (R-M4-17): by k 0.2 she is turned 45 deg, so her left side faces the ground and her right shoulder is about
   *  0.25 m higher than her left before anything touches; at most 65 deg as she lies on her left shoulder and hip) */
  twist: [[0, 0], [0.06, -5], [0.12, -25], [0.2, -45], [0.25, -50], [0.29, -60], [0.34, -65], [0.38, -60], [0.44, -40], [0.5, -15], [0.56, 0]],
  curl: [[0, 0], [0.1, 20], [0.2, 35], [0.3, 30], [0.45, 25], [0.55, 30], [0.62, 25], [0.7, 10], [0.8, 4], [0.9, 0]],
  tuck: [[0, 0], [0.15, 30], [0.3, 35], [0.45, 20], [0.6, 10], [0.7, 0]],
  look: [[0, 0], [0.15, -15], [0.3, -25], [0.5, -15], [0.6, 0]],
  lean: [[0, 0], [0.12, 30], [0.22, 70], [0.34, 70], [0.48, 25], [0.58, 0]],
  hipL: [[0, 0], [0.12, 60], [0.2, 70], [0.25, 90], [0.3, 50], [0.38, 50], [0.44, 110], [0.5, 105], [0.58, 100], [0.66, 60], [0.76, 15], [0.88, 0]],
  hipR: [[0, 0], [0.05, 15], [0.1, 60], [0.16, 100], [0.22, 105], [0.32, 100], [0.38, 50], [0.44, 90], [0.5, 105], [0.58, 95], [0.66, 30], [0.76, 8], [0.88, 0]],
  kneeL: [[0, 0], [0.12, 80], [0.2, 100], [0.25, 100], [0.3, 60], [0.38, 60], [0.44, 118], [0.5, 110], [0.58, 105], [0.66, 65], [0.76, 20], [0.88, 0]],
  kneeR: [[0, 0], [0.05, 40], [0.1, 100], [0.16, 115], [0.22, 115], [0.42, 115], [0.5, 110], [0.58, 100], [0.66, 50], [0.76, 15], [0.88, 0]],
  point: [[0, 0], [0.2, 0], [0.3, 25], [0.48, 25], [0.56, 0]],
  spread: [[0, 0], [0.2, 8], [0.26, -8], [0.44, -8], [0.6, 6], [0.8, 0]],
  handR: [[0, -0.05, -0.45, 0.15], [0.1, 0.0, -0.3, 0.35], [0.2, -0.05, -0.15, 0.3], [0.3, -0.08, -0.08, 0.25], [0.45, 0.1, -0.2, 0.22], [0.58, 0.0, -0.4, 0.3], [0.7, -0.05, -0.45, 0.15]],
  handL: [[0, 0.05, -0.45, 0.15], [0.1, 0.0, -0.3, 0.3], [0.2, -0.18, -0.28, 0.2], [0.34, -0.18, -0.28, 0.2], [0.44, -0.12, -0.25, 0.25], [0.58, -0.02, -0.4, 0.3], [0.7, 0.05, -0.45, 0.15]],
  /* (M4 w0g: her left elbow's pole, [k, left, up, forward] in her trunk's frame (the default is [0.8, -0.5, -0.2]): out
   *  to her side while her left arm lies down along it, so the forearm does not go under her shoulder) */
  poleL: [[0, 0.8, -0.5, -0.2], [0.1, 0.8, -0.5, -0.2], [0.2, 1, -0.4, -0.5], [0.42, 1, -0.4, -0.5], [0.58, 0.8, -0.5, -0.2]],
  /* (how the pose comes in at the roll's start and goes out at its end, k: in over in0-in1, out over out0-out1; and how
   *  the arms come in and out, the same way, so the arms of a run or a held weapon hand over smoothly) */
  in: [0, 0.06], out: [0.86, 1], armIn: [0.02, 0.1], armOut: [0.66, 0.8],
  /* (her left hand put on the ground ahead of her left shoulder as she goes down (`reach`, 0..1; `reachAt`: [left, up,
   *  forward] m from the shoulder, up from the ground). M4 w0g: OFF (R-M4-17): she landed on her forearm first; now her
   *  left arm lies down along her side and her left SHOULDER meets the ground first) */
  reach: [[0, 0], [1, 0]], reachAt: [0.05, 0.08, 0.3], reachPole: [1, 0, -0.3],
  /* (M4 w0g: how far the bow rides over to her right on her back (0..1 of stowkit.js BOW_ROLL), while she is down) */
  kitRide: [[0, 0], [0.06, 0], [0.18, 1], [0.48, 1], [0.62, 0]],
  /* (M4 w0g: how much a leg off the ground keeps its knee up (0..1, see _srKneeUp): until her shoulder is down) */
  kneeUp: [[0, 0], [0.16, 0], [0.22, 1], [0.31, 1], [0.36, 0]],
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
const _kH = new THREE.Vector3(), _kK = new THREE.Vector3(), _kA = new THREE.Vector3(), _kN = new THREE.Vector3(), _kU = new THREE.Vector3();
const _kF = new THREE.Vector3(), _kT = new THREE.Vector3(), _kV = new THREE.Vector3(), _kP = new THREE.Vector3(), _kR = new THREE.Vector3();
const _kDl = new THREE.Vector3(), _kZl = new THREE.Vector3();
const _kQ0 = new THREE.Quaternion(), _kQ1 = new THREE.Quaternion(), _kQ2 = new THREE.Quaternion(), _kQ3 = new THREE.Quaternion(), _kQf = new THREE.Quaternion();
const _ax = new THREE.Vector3(), _qx = new THREE.Quaternion(), _qt = new THREE.Quaternion();
/** (the ankle joint's height over the sole, m) */
const ANKLE = 0.077;
/** (the ball joint's height over the sole, m) */
const BALL = 0.022;
/** (the toe tip's height over the sole, m: the boot's toe reaches past the tip joint) */
const TOE = 0.03;
/** (how far over the ground the boot's lowest corner is kept, m) */
const BOOT_CLEAR = 0.0;
/** (the most a knee bends while its foot carries her, deg) */
const KNEE_MAX = 118;
/** (M4 w0g: how much higher than her left shoulder's joint a knee off the ground is held while her shoulder goes down (m):
 *  the knee plate and cloth reach about 0.1 m under the knee joint, the shoulder about 0.05 m under its own) */
const KNEE_UP = 0.08;
/** (the knee's solve, _srKnee: KNEE_FREE the thigh's turn on itself that costs nothing (rad); KNEE_MOVE what moving the
 *  knee round its circle costs per radian, beside a radian of that turn; KNEE_LEGS how much of it each leg takes, left
 *  and right. The right leg takes none: solved too, its thigh's turn stretched the coat's seat on her right 1.54 times
 *  (rung 4 row C3, bar 1.46); half of it read 1.459, no room. Measured on rung 4 row C1/C3, M4 w0f.) */
const KNEE_FREE = 0.6, KNEE_MOVE = 0.35, KNEE_LEGS = [1, 0];
const SPINE = ['spine1', 'spine2', 'spine3', 'spine4', 'spine5'], SPINE_SHARE = [0.16, 0.22, 0.24, 0.22, 0.16];
/** (M4 w0g: how much of `twist` each of the pelvis and spine 1-5 takes (the shoulders all of it). With her hips turned
 *  as far as her shoulders while her left foot is still on the ground, her left thigh came up into the coat's front
 *  (rung 4 row C1: 2 frames, 0.02 m into the thigh at k 0.16-0.24)) */
const TWIST_UP = [0.4, 0.55, 0.7, 0.85, 1, 1];
/** (...only while her left foot carries her: from k TWIST_UP_K[0] to [1] her hips take all of it again, so she lies on
 *  her left side (held back longer, her head went under her hips and her knees met the ground first)) */
const TWIST_UP_K = [0.26, 0.31];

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
    const kit = p?.hero?.kit;
    if (k == null || w0 <= 0.02 || !b.pelvis || !b.spine3) { this._srW = 0; if (this._srPlant) this._srPlant[0] = this._srPlant[1] = 0; kit?.rollRide?.(0); return 0; }
    const w = w0 * ss(k, S.in[0], S.in[1] + 1e-6) * (1 - ss(k, S.out[0], S.out[1]));
    this._srW = w;
    // (the bow slides to her right on her back while she is down on her left side: stowkit.js BOW_ROLL)
    kit?.rollRide?.(w0 * keyAt(S.kitRide, k));
    if (w <= 1e-3) return 0;
    // the trunk's turn
    // (her trunk tipped toward its lean by the shortest turn: about a level axis, so no turn about the vertical)
    const tf = keyAt(S.tiltF, k), tl = keyAt(S.tiltL, k), tilt = Math.hypot(tf, tl);
    if (tilt > 1e-3) { _ax.set(tf / tilt, 0, -tl / tilt); _qx.setFromAxisAngle(_ax, tilt * D); } else _qx.identity();
    _qt.setFromAxisAngle(_Y, keyAt(S.twist, k) * D);
    _R.copy(_qx).multiply(_qt);
    this._srR = this._srR || new THREE.Quaternion();
    this._srR.copy(_R);
    // pelvis, spine, neck and head: each set to the turn x its curl x its bind orientation, at the weight
    // (M4 w0g: her hips take only part of the twist, her spine the rest, TWIST_UP; see there)
    const tw = keyAt(S.twist, k) * D, twUp = ss(k, TWIST_UP_K[0], TWIST_UP_K[1]);
    const twOff = (i) => -tw * (1 - TWIST_UP[i]) * (1 - twUp);
    this._srSet(b.pelvis, 0, twOff(0), w);
    const curl = keyAt(S.curl, k) * D, bend = S.bend ? keyAt(S.bend, k) * D : 0;
    let cum = 0, cb = 0;
    for (let i = 0; i < SPINE.length; i++) {
      const e = b[SPINE[i]];
      if (!e) continue;
      cum += curl * SPINE_SHARE[i]; cb += bend * SPINE_SHARE[i];
      this._srSet(e, cum, twOff(i + 1), w, cb);
    }
    const tuck = keyAt(S.tuck, k) * D, look = keyAt(S.look, k) * D, lean = keyAt(S.lean, k) * D;
    if (b.neck1) this._srSet(b.neck1, cum + tuck * 0.4, look * 0.4, w, cb + lean * 0.4);
    if (b.neck2) this._srSet(b.neck2, cum + tuck * 0.75, look * 0.75, w, cb + lean * 0.75);
    if (b.head) this._srSet(b.head, cum + tuck, look, w, cb + lean);
    b.pelvis.bone.updateMatrixWorld(true);
    // her hips' height while her feet carry her (in the roll itself the ground pass holds her on the ground)
    /* (the hips are set to `height` all through the roll, so the hand-over from her feet to the ground is not a jump; in
     *  the roll itself the ground pass then puts her lowest point on the ground from there) */
    const carry = keyAt(S.carry, k) * w;
    this._srCarry = carry; this._srCarryDy = 0;
    if (w > 1e-3) {
      this._charOf(b.pelvis.bone, _a);
      _t.copy(_a); const gy = this._rollGroundY(_t, p);
      const dy = (gy + keyAt(S.height, k) - _a.y) * w;
      this._srCarryDy = dy;
      _d.set(0, dy, 0).applyMatrix3(this._pelvisM3);
      b.pelvis.bone.position.add(_d);
      b.pelvis.bone.updateMatrixWorld(true);
    }
    // (where each foot is set down: latched in the world when its key comes)
    const A = this._srAnc || (this._srAnc = { L: new THREE.Vector3(), R: new THREE.Vector3(), l: -1, r: -1 });
    if (p.dodging && (p.dodgeK ?? 0) < (this._srK0 ?? 1)) { A.l = -1; A.r = -1; this._srBoot = null; }   // (a new roll)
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
      // (both feet where she stands as the roll starts)
      this._charOf(b.footL.bone, _a); latch(0, 0, _a.x, _a.z);
      this._charOf(b.footR.bone, _a); latch(1, 0, _a.x, _a.z);
      // (and her feet's flat, standing turn, read off the pose she stood in: the bind pose's foot is not flat)
      if (!A.qL) { A.qL = new THREE.Quaternion(); A.qR = new THREE.Quaternion(); }
      this._liveW(b.footL.bone, A.qL); this._liveW(b.footR.bone, A.qR);
    }
    if (A.l < 0.5 && k >= S.stepK) latch(0, 0.5, S.stepL[0], S.stepL[1] + ahead(S.stepAt));
    // (...and her right foot, when it is set down again behind her to push off (`stepR`, latched at k `stepRK`))
    if (S.stepR && A.r < 0.5 && k >= S.stepRK) latch(1, 0.5, S.stepR[0], S.stepR[1] + ahead(S.stepRAt));
    if (A.l < 1 && k >= 0.42) latch(0, 1, S.landL[0], S.landL[1] + ahead(0.6));
    if (A.r < 1 && k >= 0.42) latch(1, 1, S.landR[0], S.landR[1] + ahead(0.6));
    this._srPlant = this._srPlant || [0, 0];
    /* (a foot that carries her is never closer to its hip than a knee bent KNEE_MAX: her hips are lifted until it is not.
     *  A lunge over a foot set down far ahead bent the knee to 148 deg, and the rung 4 skirt's hem went into her calf) */
    for (let s = 0; s < 2; s++) {
      const pw = keyAt(s ? S.plantR : S.plantL, k) * w, th = s ? b.thighR : b.thighL, ca = s ? b.calfR : b.calfL, ft = s ? b.footR : b.footL;
      if (pw < 0.5 || (s ? A.r : A.l) < 0 || !th || !ca || !ft) continue;
      this._charOf(th.bone, _a); this._charOf(ca.bone, _c); this._charOf(ft.bone, _d);
      const t1 = _a.distanceTo(_c), t2 = _c.distanceTo(_d);
      const dMin = Math.sqrt(t1 * t1 + t2 * t2 + 2 * t1 * t2 * Math.cos(KNEE_MAX * D));
      _t.copy(s ? A.R : A.L); this.model.worldToLocal(_t);
      const h2 = (_a.x - _t.x) ** 2 + (_a.z - _t.z) ** 2;
      if (h2 >= dMin * dMin) continue;
      const lift = (_t.y + Math.sqrt(dMin * dMin - h2) - _a.y) * pw;
      if (lift <= 0) continue;
      _d.set(0, lift, 0).applyMatrix3(this._pelvisM3);
      b.pelvis.bone.position.add(_d);
      b.pelvis.bone.updateMatrixWorld(true);
      this._srCarryDy += lift;
    }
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
      // (...and never into the ground)
      this._srFootGround(s, p);
    }
    // (each knee bends as a knee does: see _srKnee)
    for (let s = 0; s < 2; s++) this._srKnee(s, w, p);
    // (M4 w0g: ...and a leg off the ground keeps its knee up while her left shoulder goes down: see _srKneeUp)
    const ku = keyAt(S.kneeUp, k) * w;
    if (ku > 1e-3) for (let s = 0; s < 2; s++) this._srKneeUp(s, ku, p);
    // the arms (not while a lance is in her hands: the melee layer holds them on the haft)
    const armW = w * ss(k, S.armIn[0], S.armIn[1]) * (1 - ss(k, S.armOut[0], S.armOut[1]));
    if (armW > 1e-3 && !(this.melee?.w > 0.02) && this._ikArm) {
      for (let s = 0; s < 2; s++) {
        const up = s ? b.upArmR : b.upArmL;
        if (!up) continue;
        const H = s ? S.handR : S.handL;
        this._charOf(up.bone, _a);
        _t.set(keyAt(H, k, 1), keyAt(H, k, 2), keyAt(H, k, 3)).applyQuaternion(_R).add(_a);
        // (the elbow out to her side and down; the left one, while its hand is on the ground, out to her side and up
        //  (`reachPole`), so the arm bends like a hoop and the shoulder goes down to the ground, not the elbow)
        const rw = s ? 0 : keyAt(S.reach, k);
        const PK = s ? S.poleR : S.poleL;
        if (PK) _pole.set(keyAt(PK, k, 1), keyAt(PK, k, 2), keyAt(PK, k, 3));
        else _pole.set(s ? -0.8 : 0.8, -0.5, -0.2);
        if (rw > 1e-3) _pole.lerp(_c.fromArray(S.reachPole), rw);
        _pole.applyQuaternion(_R);
        // (the left hand onto the ground ahead of its shoulder)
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

  /**
   * (a foot kept out of the ground: an ankle under its own height over the ground is lifted onto it; the ball of the
   *  foot under its height is turned up about the ankle; and the toe tip under TOE is turned up about the ball, so the
   *  boot's toe does not go into the ground)
   */
  _srFootGround(s, p) {
    const b = this.b, ft = s ? b.footR : b.footL;
    this._charOf(ft.bone, _a);
    const fy = this._rollGroundY(_a, p) + ANKLE;
    if (_a.y < fy) { _a.y = fy; this._legTo(s, _a, 0); }
    const bl = s ? b.ballR : b.ballL;
    if (!bl) return;
    this._srTurnUp(ft, bl.bone, BALL, p);
    const toe = this._toeTips?.[s];
    if (toe) this._srTurnUp(bl, toe, TOE, p);
    // (...and the boot itself, read at its corners: on her side or with the toes up, the heel or the boot's side goes lower)
    const P = this._srBootPts(p);
    let need = 0;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 2] !== s) continue;
      P[i].getVertexPosition(P[i + 1], _c); P[i].localToWorld(_c); this.model.worldToLocal(_c);
      const d = this._rollGroundY(_c, p) + BOOT_CLEAR - _c.y;
      if (d > need) need = d;
    }
    if (need > 1e-4) { this._charOf(ft.bone, _a); _a.y += need; this._legTo(s, _a, 0); }
  }

  /** (each foot's boot corners: [mesh, vertex, side, ...]; for every mesh on her (not the kit), the vertices that follow
   *  her foot or ball bones most, the furthest each of 14 ways in the bind pose; kept on each geometry) */
  _srBootPts(p) {
    if (this._srBoot) return this._srBoot;   // (picked again at each roll's start: what she wears may have changed)
    const kitM = p?.hero?.kit?.meshes || [], ms = [];
    this.model.traverse((o) => { if (o.isSkinnedMesh && o.visible && !kitM.includes(o)) ms.push(o); });
    const out = [];
    for (const o of ms) {
      const ud = o.geometry.userData;
      if (!ud.rollBoot) {
        ud.rollBoot = [];
        const pos = o.geometry.getAttribute('position'), si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight');
        if (pos && si && sw) {
          const best = new Map();
          for (let i = 0; i < pos.count; i++) {
            let bi = 0, bw = -1;
            for (let c = 0; c < 4; c++) { const ww = sw.getComponent(i, c); if (ww > bw) { bw = ww; bi = si.getComponent(i, c); } }
            const m = /^(foot|ball)_([lr])$/.exec(o.skeleton.bones[bi]?.name || '');
            if (!m) continue;
            let B = best.get(bi);
            if (!B) best.set(bi, B = { side: m[2] === 'r' ? 1 : 0, s: new Float64Array(14).fill(-Infinity), i: new Int32Array(14) });
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            for (let d = 0; d < 14; d++) {
              const v = d < 6 ? [x, -x, y, -y, z, -z][d] : x * ((d - 6) & 1 ? 1 : -1) + y * ((d - 6) & 2 ? 1 : -1) + z * ((d - 6) & 4 ? 1 : -1);
              if (v > B.s[d]) { B.s[d] = v; B.i[d] = i; }
            }
          }
          for (const B of best.values()) for (const i of new Set(B.i)) ud.rollBoot.push(i, B.side);
        }
      }
      for (let j = 0; j < ud.rollBoot.length; j += 2) out.push(o, ud.rollBoot[j], ud.rollBoot[j + 1]);
    }
    this._srBoot = out;
    return out;
  }

  /** (turn bone `e` about its joint, by the least turn, until its child is `h` over the ground) */
  _srTurnUp(e, child, h, p) {
    this._charOf(child, _c);
    const by = this._rollGroundY(_c, p) + h;
    if (_c.y >= by) return;
    this._charOf(e.bone, _a);
    _c.sub(_a); const L = _c.length(), hz0 = Math.hypot(_c.x, _c.z), up = clamp(by - _a.y, -L, L);
    if (L > 1e-4 && hz0 > 1e-4) { const hz = Math.sqrt(Math.max(0, L * L - up * up)) / hz0; _d.set(_c.x * hz, up, _c.z * hz).normalize(); this._srAim(e, child, _d, 1); }
  }

  /**
   * (after the roll's ground pass has moved her hips: each foot that is set down goes back onto its place on the
   *  ground, so a foot that carries her is not lifted off it or pushed into it, and no boot is left in the ground.
   *  Called from `_rollExit`)
   */
  _srRepin(p) {
    const A = this._srAnc, PL = this._srPlant, b = this.b;
    if (!A || !PL || !(this._srW > 1e-3) || !b.footL || !b.footR) return;
    for (let s = 0; s < 2; s++) {
      const pw = PL[s];
      if (pw > 1e-3) {
        _t.copy(s ? A.R : A.L); this.model.worldToLocal(_t);
        this._charOf((s ? b.footR : b.footL).bone, _a);
        _a.lerp(_t, pw);
        this._legTo(s, _a, 0);
        this._srSetQ(s ? b.footR : b.footL, s ? A.qR : A.qL, pw);
      }
      // (...and every foot out of the ground again: the ground pass reads the feet at their joints, not the boot's heel)
      this._srFootGround(s, p);
      this._srKnee(s, this._srW, p);
    }
    b.pelvis.bone.updateMatrixWorld(true);
  }

  /**
   * (a knee bends as a knee does. The legs are aimed by the least turn, so the thigh's turn about its own length was
   *  whatever that left: on rung 1 her left thigh was turned about 150 deg on itself in the lunge (the hip wrung like a
   *  cloth), and on rung 4 the shin folded 33-45 deg to the side of the thigh and toward its front, and the coat's side
   *  panel, which moves with the thigh, went 0.017 m into her calf (rung 4 row C1). Here the hip and the ankle stay
   *  where they are, and the knee is put on the circle it can lie on between them where the thigh needs the least turn
   *  on itself from how the pelvis carries it (and not near the ground); then the thigh is turned so the shin folds
   *  straight back from it, the shin follows as a hinge, and the foot keeps its turn. A nearly straight leg is left be.)
   */
  _srKnee(s, w, p) {
    const b = this.b, th = s ? b.thighR : b.thighL, ca = s ? b.calfR : b.calfL, ft = s ? b.footR : b.footL, pe = b.pelvis;
    w *= KNEE_LEGS[s];
    if (!th || !ca || !ft || !pe?.W || !th.W || !ca.W || !(w > 1e-3)) return;
    this._charOf(th.bone, _kH); this._charOf(ca.bone, _kK); this._charOf(ft.bone, _kA);
    _kU.subVectors(_kK, _kH).normalize(); _kF.subVectors(_kA, _kK).normalize();
    const fold = _kT.crossVectors(_kU, _kF).length();             // (sine of the knee's bend)
    const wk = w * ss(fold, 0.15, 0.35);
    if (wk < 1e-3) return;
    _kN.subVectors(_kA, _kH);
    if (_kN.lengthSq() < 1e-8) return;
    _kN.normalize();
    // (the thigh's own length and back, in its own frame: toward the knee, and +z square to it)
    _kDl.copy(ca.bone.position).normalize();
    _kZl.set(0, 0, 1).addScaledVector(_kDl, -_kDl.z).normalize();
    // (how the pelvis carries the thigh: its bind turn, on the pelvis's live turn)
    this._liveW(pe.bone, _kQ0); _kQ0.multiply(_kQ1.copy(pe.W).invert()).multiply(th.W);
    _kR.subVectors(_kK, _kH);
    let best = Infinity, bPhi = 0, bTau = 0;
    for (let i = -36; i < 36; i++) {
      const phi = i * Math.PI / 36;
      _kQ1.setFromAxisAngle(_kN, phi);
      _kP.copy(_kR).applyQuaternion(_kQ1).add(_kH);                // (the knee there)
      _kU.subVectors(_kP, _kH).normalize();
      _kF.subVectors(_kA, _kP).normalize();
      _kF.addScaledVector(_kU, -_kF.dot(_kU));
      if (_kF.lengthSq() < 1e-8) continue;
      _kF.normalize();
      _kT.copy(_kDl).applyQuaternion(_kQ0);
      _kQ2.setFromUnitVectors(_kT, _kU).multiply(_kQ0);             // (the thigh as the pelvis carries it, aimed there)
      _kT.copy(_kZl).applyQuaternion(_kQ2);
      _kT.addScaledVector(_kU, -_kT.dot(_kU)).normalize();
      const tau = Math.atan2(_kV.crossVectors(_kT, _kF).dot(_kU), _kT.dot(_kF));
      let cost = Math.max(0, Math.abs(tau) - KNEE_FREE) + KNEE_MOVE * Math.abs(phi);
      const gy = this._rollGroundY(_kP, p) + 0.06;
      if (_kP.y < gy) cost += (gy - _kP.y) * 40;
      if (cost < best) { best = cost; bPhi = phi; bTau = tau; }
    }
    if (best === Infinity) return;
    // (the thigh: aimed at the chosen knee, turned so the shin folds straight back from it)
    _kQ1.setFromAxisAngle(_kN, bPhi);
    _kP.copy(_kR).applyQuaternion(_kQ1).add(_kH);
    _kU.subVectors(_kP, _kH).normalize();
    _kT.copy(_kDl).applyQuaternion(_kQ0);
    _kQ2.setFromUnitVectors(_kT, _kU).multiply(_kQ0);
    _kQ2.premultiply(_kQ1.setFromAxisAngle(_kU, bTau));
    // (the shin: the thigh's turn carried down, then folded about the knee to the ankle)
    _kQ3.copy(_kQ2).multiply(_kQ1.copy(th.W).invert()).multiply(ca.W);
    _kT.copy(ft.bone.position).normalize().applyQuaternion(_kQ3);
    _kF.subVectors(_kA, _kP).normalize();
    _kQ3.premultiply(_kQ1.setFromUnitVectors(_kT, _kF));
    this._liveW(ft.bone, _kQf);
    this._srSetQ(th, _kQ2, wk);
    this._srSetQ(ca, _kQ3, wk);
    if (wk < 0.999) this._legTo(s, _kA, 0);
    this._srSetQ(ft, _kQf, 1);
  }

  /**
   * (M4 w0g, R-M4-17: a leg that is off the ground keeps its knee joint at least KNEE_UP m higher over the ground than
   *  her left shoulder's joint (the ground pass moves her up and down after this, as one piece), at weight w: the thigh turns about the hip by the least turn that lifts the knee there, the shin and foot ride with it.
   *  On her left side her left knee went down with her hip and touched the ground before her shoulder; held up, her
   *  shoulder is the first part of her on the ground)
   */
  _srKneeUp(s, w, p) {
    const b = this.b, th = s ? b.thighR : b.thighL, ca = s ? b.calfR : b.calfL;
    if (!th || !ca || !b.upArmL || (this._srPlant?.[s] ?? 0) > 0.5) return;
    this._charOf(b.upArmL.bone, _d);
    const sh = _d.y - this._rollGroundY(_d, p);
    this._charOf(th.bone, _a); this._charOf(ca.bone, _c);
    const want = this._rollGroundY(_c, p) + sh + KNEE_UP;
    if (_c.y >= want) return;
    _c.sub(_a);
    const L = _c.length(), hz0 = Math.hypot(_c.x, _c.z), up = clamp(want - _a.y, -L * 0.98, L * 0.98);
    if (L < 1e-4 || hz0 < 1e-4) return;
    const hz = Math.sqrt(Math.max(0, L * L - up * up)) / hz0;
    _d.set(_c.x * hz, up, _c.z * hz).normalize();
    _c.normalize();
    _d.lerp(_c, 1 - w).normalize();
    this._srAim(th, ca.bone, _d, 1);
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
