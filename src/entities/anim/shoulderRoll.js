/**
 * M4 w0e (ruling R-M4-4b, Dec 5, provisional): THE DODGE ROLL, REBUILT AS A SHOULDER ROLL.
 *
 * The roll clip (Roll_RM) is a diving somersault: she flew flat through the air, went head down with her feet up, then
 * popped back up. On film it read as a dive, not a roll. This layer poses her whole body for the roll from keys on the
 * roll's own clock (k = player.dodgeK, 0..1 over 0.82 s), so the clip only gives the root's travel (the same 3.4 m on
 * the same curve) and the time. The clip's pose is replaced by this one at the roll's weight.
 *
 * The shape (char space: x her left, y up, z the way she rolls). M4 w0g fix round (R-M4-17, judged by eye: the roll at
 * cafeb422 was a dive onto her side; her back never faced the ground more than 11 deg). Now she really rolls:
 *   1. drop (k 0-0.27): her left foot steps ahead, her right foot steps behind to push, and she bends forward, tucks her
 *      chin, turns her head to her right and leans her trunk over to her right (`side`) and turns her left shoulder
 *      forward (`twist`), so the back of her LEFT SHOULDER is what meets the ground (k 0.265), not her head.
 *   2. roll (k 0.27-0.4): she turns head over heels (`wheel`, a full turn about her level left-right line) with her
 *      knees pulled up, across her back on the diagonal from the left shoulder toward the right hip. Her right foot
 *      pushes until k 0.3; her head stays over her hips whenever both feet are off the ground.
 *   3. come up (k 0.37-0.7): her feet land under her (`landL`/`landR`), she rises out of the crouch and takes one more
 *      step with each foot (`reR`, `reL`) so her feet are not left behind as her root runs on.
 * Why the diagonal: the lance crosses her back from her right shoulder to her left hip. Rolled about a line along it,
 * it never digs in (it turns like an axle). The bow and the quiver are turned onto the same line while she rolls
 * (stowkit.js BOW_ROLL, QUIVER_ROLL). Rolled straight over her back, the X of bow and lance lifted her 0.25-0.6 m.
 *
 * Only while she rolls, and after it while the roll's weight runs out (held at the roll's last k). No allocation.
 */
import * as THREE from 'three';
import { clamp } from './playerCommon.js';

const D = Math.PI / 180;
/* THE ROLL'S KEYS (M4 w0g, R-M4-20, Dec 6: hand-keyed). The roll is four poses of her whole body, keyed by hand at k 0.2,
 * 0.28, 0.36 and 0.44 (ROLL_POSES), with the lunge before them (ROLL_LEAD) and the rise after them (ROLL_RISE). Each
 * value is blended between its keys on a smooth curve (keyAt), so no joint jumps. The four poses are one tight ball:
 *   0.20  left side down, right shoulder high, chin tucked; both feet still down (left ahead, right behind).
 *   0.28  the ball tips onto the back of her left shoulder: back rounded, left knee at her chest, head tucked under; her
 *         right foot is still down under her hips, pushing (so her head is never under her hips with both feet up).
 *   0.36  rolling across her back on the diagonal (left shoulder to right hip), still a ball: knees to chest, heels
 *         tucked to her seat, chin on her chest. Her back, not her kit, is on the ground.
 *   0.44  the ball rolls up onto her feet: both feet coming down under her, trunk coming up over them.
 * The wheel (her trunk's turn head over heels) runs at about 21 deg a step from k 0.2 to 0.44, as fast as a ball her
 * size rolls at the roll's speed (0.55 m of travel per 0.08 of k is about 90 deg for a 0.35 m ball).
 *
 * The channels (deg unless said). Trunk: `wheel` (her turn about her level left-right line: 0 upright, 90 bent flat
 * forward, 180 upside down, 270 on her back, 360 upright again; past 360 she leans forward as she comes up), `side` (her
 * trunk leaned over to her right, so the roll runs on the diagonal), `twist` (a turn about her own trunk line; minus brings
 * her left shoulder forward), `hipWheel` (0..1, how much of the wheel her hips take; her spine the rest). Spine and head:
 * `curl` (her spine bent forward, shared over spine 1-5), `tuck` (neck and head bent to her chest), `look` (head turned;
 * minus to her right), `lean` (head tipped to her right). Legs, in her trunk's frame: `hipL`/`hipR` (+ brings the knee
 * up), `kneeL`/`kneeR` (+ bends it), `point` (+ points the toes), `spread` (legs apart). Hands: `handL`/`handR`, [left, up,
 * forward] m from the shoulder in her trunk's frame; `poleL` her left elbow's pole, the same frame. Her hips' height
 * while her feet carry her: `height` (m), weighted by `carry` (0..1; at 0 the roll's ground pass holds her on the
 * ground instead). */
export const ROLL_POSES = {
  0.2: { wheel: 80, side: 30, twist: -55, hipWheel: 1, curl: 50, tuck: 40, look: -10, lean: 25,
    hipL: 100, kneeL: 110, hipR: 50, kneeR: 65, point: 0, spread: 12, height: 0.6, carry: 1,
    handL: [-0.18, -0.32, 0.3], handR: [0.05, -0.45, 0.35], poleL: [1, -0.4, -0.5] },
  0.28: { wheel: 160, side: 50, twist: -45, hipWheel: 1, curl: 85, tuck: 45, look: -10, lean: 25,
    hipL: 135, kneeL: 140, hipR: 115, kneeR: 120, point: 15, spread: 10, height: 0.5, carry: 0,
    handL: [-0.2, -0.5, 0.3], handR: [0.15, -0.5, 0.3], poleL: [1, -0.4, -0.5] },
  0.36: { wheel: 245, side: 45, twist: -40, hipWheel: 1, curl: 85, tuck: 45, look: -10, lean: 25,
    hipL: 130, kneeL: 145, hipR: 130, kneeR: 145, point: 25, spread: 8, height: 0.5, carry: 0,
    handL: [-0.2, -0.55, 0.25], handR: [0.15, -0.5, 0.3], poleL: [1, -0.4, -0.5] },
  0.44: { wheel: 325, side: 25, twist: -20, hipWheel: 1, curl: 60, tuck: 25, look: 0, lean: 10,
    hipL: 115, kneeL: 130, hipR: 110, kneeR: 125, point: 10, spread: 10, height: 0.5, carry: 0.3,
    handL: [-0.1, -0.35, 0.3], handR: [0.0, -0.4, 0.3], poleL: [1, -0.4, -0.5] },
};
/** (the lunge into the ball: keys up to k 0.12, the same channels) */
export const ROLL_LEAD = {
  wheel: [[0, 0], [0.06, 10], [0.12, 35]], side: [[0, 0], [0.1, 12]], twist: [[0, 0], [0.1, -15]], hipWheel: [[0, 1]],
  curl: [[0, 0], [0.1, 20]], tuck: [[0, 0], [0.12, 30]], look: [[0, 0], [0.12, -25]], lean: [[0, 0], [0.12, 30]],
  hipL: [[0, 0], [0.12, 60]], hipR: [[0, 0], [0.05, 15], [0.1, 40]], kneeL: [[0, 0], [0.12, 80]], kneeR: [[0, 0], [0.05, 40], [0.1, 60]],
  point: [[0, 0]], spread: [[0, 0], [0.12, 6]], height: [[0, 0.87], [0.07, 0.76], [0.12, 0.68]], carry: [[0, 1], [0.12, 1]],
  handL: [[0, 0.05, -0.45, 0.15], [0.1, -0.05, -0.35, 0.35]], handR: [[0, -0.05, -0.45, 0.15], [0.1, 0.0, -0.35, 0.3]],
  poleL: [[0, 0.8, -0.5, -0.2], [0.1, 0.8, -0.5, -0.2]],
};
/** (the rise out of the ball: keys from k 0.52 on) */
export const ROLL_RISE = {
  wheel: [[0.52, 375], [0.6, 385], [0.7, 375], [0.8, 364], [0.9, 360]], side: [[0.52, 10], [0.6, 0]], twist: [[0.52, -5], [0.6, 0]], hipWheel: [[0.52, 1]],
  curl: [[0.52, 40], [0.6, 25], [0.72, 8], [0.84, 0]], tuck: [[0.52, 10], [0.6, 0]], look: [[0.52, 0]], lean: [[0.52, 5], [0.6, 0]],
  hipL: [[0.52, 95], [0.62, 60], [0.74, 15], [0.86, 0]], hipR: [[0.52, 95], [0.62, 30], [0.74, 8], [0.86, 0]],
  kneeL: [[0.52, 105], [0.62, 65], [0.74, 20], [0.86, 0]], kneeR: [[0.52, 100], [0.62, 50], [0.74, 15], [0.86, 0]],
  point: [[0.52, 0]], spread: [[0.52, 8], [0.62, 6], [0.8, 0]], height: [[0.52, 0.62], [0.55, 0.64], [0.6, 0.7], [0.66, 0.78], [0.76, 0.86], [0.86, 0.87]], carry: [[0.5, 1], [1, 1]],
  handL: [[0.52, -0.05, -0.38, 0.3], [0.62, 0.05, -0.45, 0.15]], handR: [[0.52, 0.0, -0.4, 0.3], [0.62, -0.05, -0.45, 0.15]],
  poleL: [[0.58, 0.8, -0.5, -0.2]],
};
/** (the posed channels, built into key tracks from ROLL_LEAD, ROLL_POSES and ROLL_RISE by buildRoll) */
const POSED = ['wheel', 'side', 'twist', 'hipWheel', 'curl', 'tuck', 'look', 'lean', 'hipL', 'hipR', 'kneeL', 'kneeR', 'point', 'spread', 'height', 'carry', 'handL', 'handR', 'poleL'];
export const ROLL2 = {
  /* (her feet on the ground, `plantL`/`plantR` (0..1). Her left foot steps ahead (`stepL`: [left, forward] m from where
   *  her root will be at k `stepAt`, latched at k `stepK`) and carries her into the ball; it comes up to her chest by
   *  k 0.28. Her right foot steps through behind her (`stepR`, from where her root will be at k `stepRAt`, latched at k
   *  `stepRK`) and stays down under her hips until the ball is over her shoulder, so her head is over her hips again
   *  before both feet are off. Both come down under her as she comes up (`landL`/`landR`, from where her root will be
   *  at k `landAt`, latched at k `landK`), then each steps once more (`reR`/`reL`: [left, forward, latched at k, from
   *  where her root will be at k]). Each stays where it was set down in the world. Each foot leaves and meets the ground
   *  over 3 or more steps, so its turn never jumps) */
  plantL: [[0, 1], [0.02, 1], [0.035, 0], [0.075, 0], [0.095, 1], [0.22, 1], [0.27, 0], [0.39, 0], [0.45, 1], [0.56, 1], [0.58, 0], [0.62, 0], [0.65, 1], [1, 1]],
  plantR: [[0, 1], [0.085, 1], [0.11, 0], [0.17, 0], [0.2, 1], [0.35, 1], [0.385, 0], [0.39, 0], [0.45, 1], [0.49, 1], [0.51, 0], [0.55, 0], [0.58, 1], [1, 1]],
  /* (M4 w0g, R-M4-28: her right foot plants to 0.35 (not 0.33) and steps back 0.2 m (not 0.3): stepping back 0.3 m it
   *  rose off the ground at k 0.33, and with both feet off, her head was 0.023 m under her hips in rung 3's sprint roll) */
  stepL: [0.1, 0.0], stepK: 0.04, stepAt: 0.18, stepR: [-0.12, -0.2], stepRK: 0.12, stepRAt: 0.28, landL: [0.14, 0.1], landR: [-0.12, -0.1], landK: 0.38, landAt: 0.5,
  reR: [-0.12, -0.02, 0.5, 0.66],
  reL: [0.12, 0.06, 0.57, 0.85],
  /* (how the pose comes in at the roll's start and goes out at its end, k: in over in0-in1, out over out0-out1; and how
   *  the arms come in and out, the same way, so the arms of a run or a held weapon hand over smoothly) */
  in: [0, 0.06], out: [0.86, 1], armIn: [0.02, 0.1], armOut: [0.66, 0.8],
  /* (her left hand put on the ground ahead of her left shoulder (`reach`, 0..1): OFF since R-M4-17; her left SHOULDER
   *  meets the ground first) */
  reach: [[0, 0], [1, 0]], reachAt: [0.05, 0.08, 0.3], reachPole: [1, 0, -0.3],
  /* (R-M4-20: how much her hands hold her right shin (0..1; see the arms below)): OFF. Held there, her hands came
   *  near her tucked head and the roll's arm guards threw the arm 50-80 deg in a step; her hands stay in front of her chest) */
  hug: [[0, 0], [1, 0]],
  /* (how far the stowed kit is packed in to her back while she rolls (0..1 of stowkit.js BOW_ROLL and QUIVER_ROLL)) */
  kitRide: [[0, 0], [0.08, 0], [0.18, 1], [0.44, 1], [0.56, 0]],
  /* (how much a leg off the ground keeps its knee up (0..1, see _srKneeUp): off, her knees come to her chest) */
  kneeUp: [[0, 0], [1, 0]],
};
/**
 * R-M4-30, WORK IN PROGRESS (off): THE SIDE SHOULDER ROLL. Switched on, she goes down onto her left shoulder and rolls
 * along her LEFT side (left shoulder, left back ribs, left hip), so the kit on her back and right side stays up: her trunk
 * turns about SIDE_AXLE (see there) instead of the lance's line, her right shoulder comes 45 deg forward, her right foot
 * pushes from under her hips (so a foot is down while her head is under her hips), and the lance (with the bow laid along
 * it) swings down the right half of her back (stowkit.js LANCE_ROLL_SWING, LANCE_ROLL_LIFT). Off until it passes the roll
 * rows: in Node (roll-row.mjs, rungs 1-4) her lowest point is then 0.03-0.05 m (R-M4-20 bar 0.06) and her head stays
 * over her hips while both feet are off, but the kit goes 0.07-0.09 m under the ground (bar 0.05), the lance stands
 * 0.3-0.45 m off her back (bar 0.15) and her right thigh turns 46-65 deg in a step at k 0.245 (bar 25).
 * (Step 2, Dec 7, lance swing -0.2, lift 0.1, rungs 1 and 4: kit 0.056-0.072 m under, kit 0.27-0.30 m off her back
 * (the bow as much as the lance), her right calf 46-68 deg in one step at k 0.245, the quiver 0.003 m from her calf in
 * the crouch roll at k 0.45, her left shoulder NOT first on rungs 2 and 3. A Node tool switches it on with SIDE_ROLL=1.)
 */
export const SIDE_ROLL = false || (typeof process !== 'undefined' && process.env?.SIDE_ROLL === '1');   // (SIDE_ROLL=1: on in a Node tool run only)
const SIDE_KEYS = {
  poses: { 0.2: { side: 23, twist: 45 }, 0.28: { side: 23, twist: 45 }, 0.36: { side: 23, twist: 45 }, 0.44: { side: 15, twist: 25 } },
  lead: { twist: [[0, 0], [0.1, 15]] }, rise: { twist: [[0.52, 5], [0.6, 0]] }, stepR: [0.0, 0.15],
};
if (SIDE_ROLL) {
  for (const k in SIDE_KEYS.poses) Object.assign(ROLL_POSES[k], SIDE_KEYS.poses[k]);
  Object.assign(ROLL_LEAD, SIDE_KEYS.lead); Object.assign(ROLL_RISE, SIDE_KEYS.rise);
  ROLL2.stepR = SIDE_KEYS.stepR;
}
/** (build ROLL2's posed channels from ROLL_LEAD, ROLL_POSES and ROLL_RISE: called once here, and again by a tool that
 *  changes the poses) */
export function buildRoll() {
  const ks = Object.keys(ROLL_POSES).map(Number).sort((a, b) => a - b);
  for (const ch of POSED) {
    const T = (ROLL_LEAD[ch] || []).map((r) => r.slice());
    for (const k of ks) { const v = ROLL_POSES[k][ch]; if (v != null) T.push([k, ...(Array.isArray(v) ? v : [v])]); }
    for (const r of ROLL_RISE[ch] || []) T.push(r.slice());
    ROLL2[ch] = T.sort((a, b) => a[0] - b[0]);
  }
  return ROLL2;
}
buildRoll();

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
/** (R-M4-20: the roll's axle, k: tipped onto it from `pre` to `a0`, turning about it from `a0` to `a1`, back on the keys
 *  by `a2`; see _srAxle) */
const AXLE = { pre: 0.1, a0: 0.2, a1: 0.44, a2: 0.52 };
/** (R-M4-30: THE SIDE ROLL'S AXLE. She rolls along her LEFT side: the back of her left shoulder, then her left back ribs,
 *  then her left hip meet the ground, so the kit on her back and right side stays up. The line she turns about is square
 *  to those three (their outward lines in her frame: up-left, left-back, down-left-back), so it runs from her left hip's
 *  front down... in her frame [0.66, -0.39, 0.66] (left, a little down, ahead). Her keys hold it level and across the way
 *  she rolls: trunk leaned 23 deg to her right (`side`), right shoulder 45 deg forward (`twist`)) */
const SIDE_AXLE = new THREE.Vector3(0.66, -0.39, 0.66).normalize();
/** (R-M4-20: the most a joint turns on its parent in a 60 Hz step in the roll, deg, and how long after it (s) the cap holds:
 *  see _srLimit) */
const JOINT_STEP = 24, LIMIT_AFTER = 0.4;
/** (the kept roll-kit row: the most her trunk line leans off upright in the roll, deg (bar 120), the soft cap's knee (deg),
 *  how much of the spine's curl her trunk line (hips to chest) takes, and the k over which the cap lets go; see _srTiltCap.
 *  Rung 4 sets the room: at 110 the rung 4 coat's seat stretched 1.461 (row C3, bar 1.46), at 113 the roll-kit row read
 *  122 deg on a jog and a sprint) */
const TILT_CAP = 112, TILT_SOFT = 10, TILT_CHORD = 0.27, TILT_OFF = [0.35, 0.42];
/** (R-M4-20: her head kept up, see _srHeadClear: on from k [0] to [1], off from [2] to [3]; how far under her left
 *  shoulder's joint its lowest point may go (m), and the most her neck turns for it (deg)) */
const HEAD_CLEAR = [0.14, 0.2, 0.3, 0.36], HEAD_OVER = -0.02, HEAD_MAX = 40;
/** (R-M4-20: how many steps a foot set down is still capped, see _srLimitCapture) */
const SETTLE = 10;
/** (M4 w0g fix round: how long before a foot is set down it turns flat, k; see the airborne foot in _srPose) */
const PRE_FLAT = 0.07;
const LEGS_L = ['thighL', 'calfL', 'footL', 'ballL'], LEGS_R = ['thighR', 'calfR', 'footR', 'ballR'], LEGS = [...LEGS_L, ...LEGS_R];
/** (...and the feet alone: a foot that stands on its place still turns no faster than the cap on its ankle) */
const FEET = ['footL', 'ballL', 'footR', 'ballR'], LEGS_R_FEET = [...LEGS_R, 'footL', 'ballL'], LEGS_L_FEET = [...LEGS_L, 'footR', 'ballR'];
const NECK = ['neck1', 'neck2', 'head'], FEET_NECK = [...FEET, ...NECK], LEGS_R_FEET_NECK = [...LEGS_R_FEET, ...NECK], LEGS_L_FEET_NECK = [...LEGS_L_FEET, ...NECK], LEGS_NECK = [...LEGS, ...NECK];
const LIMBS = ['clavL', 'clavR', 'upArmL', 'upArmR', 'loArmL', 'loArmR', 'handL', 'handR', ...LEGS];
const LIMIT_JOINTS = ['pelvis', 'spine1', 'spine2', 'spine3', 'spine4', 'spine5', 'neck1', 'neck2', 'head', 'clavL', 'clavR', 'upArmL', 'upArmR', 'loArmL', 'loArmR', 'handL', 'handR', 'thighL', 'thighR', 'calfL', 'calfR', 'footL', 'footR', 'ballL', 'ballR'];
/** (R-M4-20: where her hands hold her right shin in the ball: `at` of the way from the knee to the ankle (the right hand
 *  `step` further down), `out` m out to that hand's side and `front` m to her front, in her trunk's frame) */
export const HUG = { at: 0.3, out: 0.07, front: 0.06, step: 0.25 };
const _xA = new THREE.Quaternion(), _xB = new THREE.Quaternion(), _xL = new THREE.Vector3(), _xH = new THREE.Vector3();

export class ShoulderRoll {
  /**
   * Pose her for the roll (see the file's head). Called from `_rollExit`, on the pose after the ground conform and
   * before the roll's ground pass. Returns the pose's weight this step (0 when off).
   */
  _shoulderRoll(p) {
    this._srDodging = !!p.dodging;
    const w = this._srPose(p);
    this._srLimit(LIMIT_JOINTS, true);
    // (R-M4-20: her head, hat and all, kept up off the ground until her left shoulder is down: see _srHeadClear. After
    //  the cap, which would hold her neck back from it)
    if (w > 1e-3) this._srHeadClear(this._srK, w, p);
    return w;
  }

  /** (the roll's pose this step, before the joint cap: see _shoulderRoll) */
  _srPose(p) {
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
    // (M4 w0g fix round: the wheel, a turn about her level left-right line, then her lean to her right, then the twist)
    _qx.setFromAxisAngle(_X, keyAt(S.wheel, k) * D);
    _ax.set(0, 0, 1); _q.setFromAxisAngle(_ax, keyAt(S.side, k) * D);
    _qt.setFromAxisAngle(_Y, keyAt(S.twist, k) * D);
    _R.copy(_qx).multiply(_q).multiply(_qt);
    this._srR = this._srR || new THREE.Quaternion();
    // pelvis, spine, neck and head: each set to the turn x its curl x its bind orientation, at the weight
    // (M4 w0g: her hips take only part of the twist, her spine the rest, TWIST_UP; see there)
    const tw = keyAt(S.twist, k) * D, twUp = ss(k, TWIST_UP_K[0], TWIST_UP_K[1]);
    const twOff = (i) => -tw * (1 - TWIST_UP[i]) * (1 - twUp);
    // (R-M4-20: in the roll itself her trunk turns about a level axle along her lance: see _srAxle)
    this._srAxle(k, S, twOff(2), kit);
    // (...and never more than TILT_CAP deg head down: see _srTiltCap)
    this._srTiltCap(keyAt(S.curl, k) * D, 1 - ss(k, TILT_OFF[0], TILT_OFF[1]));
    this._srR.copy(_R);
    /* (M4 w0g fix round: her hips take only `hipWheel` (0..1) of the wheel while she drops onto her shoulder, so her thigh
     *  over the foot she stands on does not fold up into the coat's front skirt (rung 4 row C1); her spine takes the rest) */
    const hw = S.hipWheel ? keyAt(S.hipWheel, k) : 1;
    if (hw < 0.999) {
      _qx.setFromAxisAngle(_X, keyAt(S.wheel, k) * D * hw);
      this._srR.copy(_qx).multiply(_q).multiply(_qt);
      this._srSet(b.pelvis, 0, twOff(0), w);
      this._srR.copy(_R);
    } else this._srSet(b.pelvis, 0, twOff(0), w);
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
    if (p.dodging && (p.dodgeK ?? 0) < (this._srK0 ?? 1)) { A.l = -1; A.r = -1; this._srBoot = null; this._srHead = null; }   // (a new roll)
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
      // (...and each foot's turn on its shin, the same: see the airborne foot below)
      if (!A.rL) { A.rL = new THREE.Quaternion(); A.rR = new THREE.Quaternion(); }
      if (b.calfL && b.calfR) {
        this._liveW(b.calfL.bone, A.rL); A.rL.invert().multiply(A.qL);
        this._liveW(b.calfR.bone, A.rR); A.rR.invert().multiply(A.qR);
      }
    }
    if (A.l < 0.5 && k >= S.stepK) latch(0, 0.5, S.stepL[0], S.stepL[1] + ahead(S.stepAt));
    // (...and her right foot, when it is set down again behind her to push off (`stepR`, latched at k `stepRK`))
    if (S.stepR && A.r < 0.5 && k >= S.stepRK) latch(1, 0.5, S.stepR[0], S.stepR[1] + ahead(S.stepRAt));
    if (A.l < 1 && k >= S.landK) latch(0, 1, S.landL[0], S.landL[1] + ahead(S.landAt));
    if (A.r < 1 && k >= S.landK) latch(1, 1, S.landR[0], S.landR[1] + ahead(S.landAt));
    /* (M4 w0g fix round: ...then each foot steps once more as she comes up, `reL`/`reR`: [left, forward, latched at k,
     *  from where her root will be at k], so she rises in stride and her feet are not left behind as her root runs on) */
    if (S.reR && A.r < 1.5 && k >= S.reR[2]) latch(1, 1.5, S.reR[0], S.reR[1] + ahead(S.reR[3]));
    if (S.reL && A.l < 1.5 && k >= S.reL[2]) latch(0, 1.5, S.reL[0], S.reL[1] + ahead(S.reL[3]));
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
    /* (R-M4-20: a foot off the ground keeps the turn it had on its shin when she stood (A.rL/A.rR), plus `point`, on the
     *  shin as it is now. Set by her trunk's keys, a foot that left the ground flipped up to 107-133 deg in a step:
     *  the keys' shin and the solved shin are not the same) */
    for (let s = 0; s < 2; s++) {
      const ca = s ? b.calfR : b.calfL, ft = s ? b.footR : b.footL, rel = s ? A.rR : A.rL;
      const air = w * (1 - keyAt(s ? S.plantR : S.plantL, k));
      if (!ca || !ft || !rel || air < 1e-3) continue;
      this._liveW(ca.bone, _q2);
      _ax.set(1, 0, 0).applyQuaternion(_R);
      _q3.setFromAxisAngle(_ax, point);
      _q2.multiply(rel).premultiply(_q3);
      /* (M4 w0g fix round: ...and over the PRE_FLAT of k before it is set down, turned onto its flat standing turn, so
       *  the step that sets it down does not flip it 40-107 deg) */
      const pre = keyAt(s ? S.plantR : S.plantL, Math.min(1, k + PRE_FLAT));
      if (pre > 1e-3 && (s ? A.r : A.l) >= 0) _q2.slerp(s ? A.qR : A.qL, pre);
      this._srSetQ(ft, _q2, air);
    }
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
        /* (R-M4-20: in the ball her hands hold her shins, just under the knee (`hug`, 0..1): so her arms close the ball,
         *  and no hand or forearm is put down. The hold moves with her knee, so the arm never swings through) */
        const hg = S.hug ? keyAt(S.hug, k) : 0;
        if (hg > 1e-3) {
          // (both on her RIGHT shin, the upper one as she lies on her left side: her left arm across her front, never
          //  under her left shoulder, so that shoulder is what meets the ground)
          const ca = b.calfR, ft = b.footR;
          if (ca && ft) {
            this._charOf(ca.bone, _c); this._charOf(ft.bone, _d);
            _c.lerp(_d, s ? HUG.at + HUG.step : HUG.at);
            _d.set(s ? -HUG.out : HUG.out, 0, HUG.front).applyQuaternion(_R);
            _t.lerp(_c.add(_d), hg);
          }
        }
        const rw = s ? 0 : keyAt(S.reach, k);
        const PK = s ? S.poleR : S.poleL;
        if (PK) _pole.set(keyAt(PK, k, 1), keyAt(PK, k, 2), keyAt(PK, k, 3));
        else _pole.set(s ? -0.8 : 0.8, -0.5, -0.2);
        if (rw > 1e-3) _pole.lerp(_c.fromArray(S.reachPole), rw);
        // (...and, holding her shins, her elbows out to her sides)
        if (hg > 1e-3) _pole.lerp(_c.set(s ? -1 : 0.3, s ? 0 : 0.8, -0.2), hg);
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
    // (spine_02's turn as posed this step: the kit's carry is solved on it after the animator; see _srLanceDir)
    if (b.spine2) { this._srQ2 = this._srQ2 || new THREE.Quaternion(); this._liveW(b.spine2.bone, this._srQ2); this._srQ2ok = true; }
    return w;
  }

  /**
   * (R-M4-20: THE AXLE. In the roll itself, k AXLE.a0 to AXLE.a1, her trunk does not follow the wheel, side and twist keys:
   *  it turns by the wheel's own amount about one level line, the line her stowed lance lies on. So the lance stays
   *  level the whole roll (it turns like an axle and its long ends never dip into the ground), and the bow and the quiver,
   *  laid along it (stowkit.js BOW_ROLL, QUIVER_ROLL), stay level too. Turned by the keys, the lance tipped 20-30 deg
   *  and its end lifted her 0.21-0.26 m off the ground at k 0.33-0.37. From k AXLE.pre her trunk is tipped by the least
   *  turn that lays the lance level; after AXLE.a1 it goes back onto the keys by AXLE.a2. The lance's line is read with
   *  her spine's curl and twist as they are this step, so a change of curl does not tip it. Sets _R)
   */
  _srAxle(k, S, tw2, kit) {
    if (k <= AXLE.pre || k >= AXLE.a2) return;
    const dB = SIDE_ROLL ? SIDE_AXLE : this._srLanceDir(kit);
    const ka = Math.min(k, AXLE.a0);
    _xA.setFromAxisAngle(_X, keyAt(S.wheel, ka) * D);
    _xB.setFromAxisAngle(_Z, keyAt(S.side, ka) * D); _xA.multiply(_xB);
    _xB.setFromAxisAngle(_Y, keyAt(S.twist, ka) * D); _xA.multiply(_xB);
    // (the lance's line in her frame: the trunk's turn, then spine 2's own curl and twist (_srSet), on its bind line)
    _xB.setFromAxisAngle(_Y, tw2); _xL.copy(dB).applyQuaternion(_xB);
    _xB.setFromAxisAngle(_X, keyAt(S.curl, ka < k ? k : ka) * D * (SPINE_SHARE[0] + SPINE_SHARE[1])); _xL.applyQuaternion(_xB).applyQuaternion(_xA);
    _xH.set(_xL.x, 0, _xL.z);
    if (_xH.lengthSq() < 1e-6) return;
    _xH.normalize();
    _xB.setFromUnitVectors(_xL, _xH); _xA.premultiply(_xB);
    this._srAxleDir = this._srAxleDir || new THREE.Vector3();
    this._srAxleDir.copy(_xH);
    if (k > AXLE.a0) {
      // (the same way round as the wheel: about her left, +x)
      if (_xH.x < 0) _xH.negate();
      _xB.setFromAxisAngle(_xH, (keyAt(S.wheel, k) - keyAt(S.wheel, AXLE.a0)) * D); _xA.premultiply(_xB);
    }
    const u = k < AXLE.a0 ? ss(k, AXLE.pre, AXLE.a0) : 1 - ss(k, AXLE.a1, AXLE.a2);
    if (u >= 0.999) _R.copy(_xA); else _R.slerp(_xA, u);
  }

  /**
   * (M4 w0g fix round, the kept roll-kit row: her trunk line (hips to chest) never more than 120 deg off upright. Turned
   *  about the lance's level line, her trunk line, 38-41 deg off the lance, went 124-140 deg off upright as her hips came
   *  over her left shoulder (she was on her side then, so the lance stands in the upright plane). Here the trunk's turn
   *  is tipped back, about the level line square to her trunk line, so it leans at most TILT_CAP deg (a soft cap: it
   *  bends in over TILT_SOFT deg, so no joint jumps). On her back her trunk line is level and nothing changes, so the
   *  lance still lies level there. Changes _R)
   */
  _srTiltCap(curl, cw = 1) {
    _xL.set(0, 1, 0).applyAxisAngle(_X, curl * TILT_CHORD).applyQuaternion(_R);
    const tilt = Math.acos(clamp(_xL.y, -1, 1)) / D, c0 = TILT_CAP - TILT_SOFT;
    if (tilt <= c0) return;
    const want = c0 + TILT_SOFT * Math.tanh((tilt - c0) / TILT_SOFT);
    _xH.crossVectors(_xL, _Y);
    if (_xH.lengthSq() < 1e-8) return;
    _xH.normalize();
    _xB.setFromAxisAngle(_xH, (tilt - want) * D * cw);
    _R.premultiply(_xB);
  }

  /** (the stowed lance's line in her frame as spine_02 carries it in its bind pose, read once off the kit's lance; a
   *  fixed line if there is no kit) */
  _srLanceDir(kit) {
    /* (as the carry last put it: kit.carry's butt and tip (her frame) on spine_02 as it was posed then, back to its bind
     *  turn. The carry turns the lance on her back (carry.js), so the kit file's line is off by up to 7 deg) */
    const c = kit?.carry, e = this.b.spine2;
    if (c?.butt && c?.tip && this._srQ2ok && e?.W && !(kit.hidden & 1)) {
      const ld = this._srLDc || (this._srLDc = new THREE.Vector3());
      ld.subVectors(c.tip, c.butt);
      if (ld.lengthSq() > 0.01) return ld.normalize().applyQuaternion(_xB.copy(this._srQ2).invert()).applyQuaternion(e.W);
    }
    if (this._srLD) return this._srLD;
    const m = kit?.meshes?.[0], b = this.b, ld = new THREE.Vector3(-0.556, 0.831, 0);
    const P = m?.geometry.getAttribute('_piece'), pos = m?.geometry.getAttribute('position');
    if (P && pos && b.spine2?.W) {
      let lo = null, hi = null, ly = Infinity, hy = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        if (!(Math.round(P.getX(i)) & 1)) continue;
        m.getVertexPosition(i, _c); m.localToWorld(_c); this.model.worldToLocal(_c);
        if (_c.y < ly) { ly = _c.y; lo = lo || new THREE.Vector3(); lo.copy(_c); }
        if (_c.y > hy) { hy = _c.y; hi = hi || new THREE.Vector3(); hi.copy(_c); }
      }
      if (lo && hi && hi.distanceTo(lo) > 0.3) {
        // (from spine_02's live turn back to its bind turn)
        this._liveW(b.spine2.bone, _xB);
        ld.subVectors(hi, lo).normalize().applyQuaternion(_xB.invert()).applyQuaternion(b.spine2.W);
      }
    }
    this._srLD = ld;
    return ld;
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

  /**
   * (R-M4-20: THE HEAD STAYS UP. From k HEAD_CLEAR[0] to [3] her head's lowest point (skull, hair and any hat: the
   *  vertices that follow her head bone most, the furthest each of 14 ways) is kept no lower than HEAD_OVER m under her
   *  left shoulder's joint, so the back of that shoulder, not her head or a hat brim, meets the ground first. Her neck is
   *  turned by the least turn that lifts her head that much, at most HEAD_MAX deg. A tall hat lay 0.03-0.09 m under the
   *  shoulder at k 0.245 on rungs 2 and 4 and touched first)
   */
  _srHeadClear(k, w, p) {
    const b = this.b, n = b.neck1, H = HEAD_CLEAR;
    const hw = w * ss(k, H[0], H[1]) * (1 - ss(k, H[2], H[3]));
    if (!n || !b.upArmL || hw < 1e-3) return;
    const P = this._srHeadPts(p);
    if (!P.length) return;
    for (let it = 0; it < 2; it++) {
      let lo = Infinity;
      for (let i = 0; i < P.length; i += 2) {
        P[i].getVertexPosition(P[i + 1], _c); P[i].localToWorld(_c); this.model.worldToLocal(_c);
        if (_c.y < lo) { lo = _c.y; _t.copy(_c); }
      }
      this._charOf(b.upArmL.bone, _d);
      const need = (_d.y - HEAD_OVER - lo) * hw;
      if (!(need > 1e-3)) return;
      this._charOf(n.bone, _a);
      _c.subVectors(_t, _a);
      const r = Math.hypot(_c.x, _c.z);
      if (r < 0.03) return;
      _ax.crossVectors(_c, _Y).normalize();
      _q.setFromAxisAngle(_ax, Math.min(HEAD_MAX * D, need / r));
      this.space.rotCharQ(n, _q, false);
      n.bone.updateMatrixWorld(true);
    }
  }

  /** (her head's outer points: [mesh, vertex, ...]; the vertices that follow her head bone most, the furthest each of
   *  14 ways in the bind pose, on every mesh on her but the kit; picked again at each roll's start) */
  _srHeadPts(p) {
    if (this._srHead) return this._srHead;
    const kitM = p?.hero?.kit?.meshes || [], out = [];
    this.model.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible || kitM.includes(o)) return;
      const ud = o.geometry.userData;
      if (!ud.rollHead) {
        ud.rollHead = [];
        const pos = o.geometry.getAttribute('position'), si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight');
        if (pos && si && sw) {
          const S = new Float64Array(14).fill(-Infinity), I = new Int32Array(14).fill(-1);
          for (let i = 0; i < pos.count; i++) {
            let bi = 0, bw = -1;
            for (let c = 0; c < 4; c++) { const ww = sw.getComponent(i, c); if (ww > bw) { bw = ww; bi = si.getComponent(i, c); } }
            if (o.skeleton.bones[bi]?.name !== 'Head') continue;
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            for (let d = 0; d < 14; d++) {
              const v = d < 6 ? [x, -x, y, -y, z, -z][d] : x * ((d - 6) & 1 ? 1 : -1) + y * ((d - 6) & 2 ? 1 : -1) + z * ((d - 6) & 4 ? 1 : -1);
              if (v > S[d]) { S[d] = v; I[d] = i; }
            }
          }
          for (const i of new Set(I)) if (i >= 0) ud.rollHead.push(i);
        }
      }
      for (const i of ud.rollHead) out.push(o, i);
    });
    this._srHead = out;
    return out;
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
   * (R-M4-20: no joint turns more than JOINT_STEP deg in a 60 Hz step while she rolls and for LIMIT_AFTER s after it. Each
   *  joint's turn on its parent is moved from last step's turn toward this step's by at most that much, so a foot set
   *  down, an arm taken onto her shin or the hand-over back to her gait is a blend over a few steps, not a jump. On the
   *  roll's pose, before the ground pass and the arm guards (those move her as one piece or keep an arm off her head),
   *  against the pose that was drawn last step (_srLimitCapture))
   */
  _srLimit(joints = null, tick = false) {
    const b = this.b, on = this._srW > 1e-3 || !!this._srDodging;
    if (tick) {
      if (on) this._srLimT = LIMIT_AFTER;
      else if (this._srLimT > 0) this._srLimT -= 1 / 60;
    }
    const Q = this._srLimQ;
    if (!Q || !(on || this._srLimT > 0)) return;
    let moved = false;
    if (!joints) return;
    for (const key of joints) {
      const e = b[key], last = Q[key];
      if (!e || !last) continue;
      const q = e.bone.quaternion, d = 2 * Math.acos(Math.min(1, Math.abs(last.dot(q))));
      if (d > JOINT_STEP * D) { q.copy(_xA.copy(last).slerp(q, (JOINT_STEP * D) / d)); moved = true; }
    }
    if (moved) b.pelvis.bone.updateMatrixWorld(true);
  }

  /** (each joint's turn as it is drawn this step, for the next step's cap: called at the end of playerAnimator.js's step) */
  _srLimitCapture(p) {
    const b = this.b, Q = this._srLimQ || (this._srLimQ = {});
    if (this._srW > 1e-3 || this._srDodging || this._srLimT > 0) {
      // (the legs again on the drawn pose: the roll's ground pass, the re-pin and the body-step governor set the feet
      //  back on their places after the cap, and a foot set down jumped its leg 40-100 deg in a step. A leg whose foot is
      //  fully on the ground is left alone (capped, it lifted the foot it pushes with, rung 2), but its ankle is still
      //  capped. Not the arms: the roll's arm guards keep them off her head, and the cap must not undo that)
      const PL = this._srPlant;
      const F = this._srFix || (this._srFix = [0, 0]);
      for (let s = 0; s < 2; s++) F[s] = PL && PL[s] > 0.99 ? F[s] + 1 : 0;
      const fixL = F[0] > SETTLE, fixR = F[1] > SETTLE;
      /* (M4 w0g fix round: the feet out of the ground first, then the cap, so the step that sets a boot flat on the
       *  ground is capped too (it turned a foot 40-46 deg in a step); and the neck, which the head's lift (_srHeadClear)
       *  turns after the roll's own cap (29 deg in a step)) */
      if (p && b.footL && b.footR) for (let s = 0; s < 2; s++) this._srFootGround(s, p);
      this._srLimit(fixL && fixR ? FEET_NECK : fixL ? LEGS_R_FEET_NECK : fixR ? LEGS_L_FEET_NECK : LEGS_NECK);
      // (...and out of the ground again after the cap: a capped boot went 0.12 m into it)
      if (p && b.footL && b.footR) for (let s = 0; s < 2; s++) this._srFootGround(s, p);
    }
    for (const key of LIMIT_JOINTS) if (b[key]) (Q[key] || (Q[key] = new THREE.Quaternion())).copy(b[key].bone.quaternion);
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
    /* (R-M4-20: only while the foot is on the ground. Off it, the leg is posed by the keys in her trunk's frame and its
     *  knee is already where the keys put it; solved, the tucked left knee swung round to point back past her hip) */
    const k = this._srK;
    if (k != null && this._srAnc) w *= keyAt(s ? ROLL2.plantR : ROLL2.plantL, k);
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
