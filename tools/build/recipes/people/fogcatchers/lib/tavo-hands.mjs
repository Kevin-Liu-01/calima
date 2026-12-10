/**
 * CALIMA — Elder Tavo's hands at rest (people; M4 w15 round 3). Filmed at 68dbd271, his idle clip closed each hand into a
 * pinch: the thumb's tip 12 mm off the index finger, a ring round empty air (F77-front, F77-quarter), and his right hand lay
 * flat on his satchel holding nothing (F77-hands). The person's own finger pose now goes over every clip
 * (`spec.clips.hands`, local rotations by bone, written by src/world/npc/people/person.js after the clip, as `armPose` is):
 *   - his left hand relaxed and a little open: each finger curled a little more than the one before it, toward the little
 *     finger, the thumb lying beside the index finger with a clear gap (no pinch);
 *   - his right hand closed round a ball of net twine (twineBall), the twine wound on his palm running into it: the fingers
 *     wrap it, the thumb over it on the index side.
 *
 * The curls are hinge turns about the hand's own knuckle line (in the bind frame: the hand flat, palm down, the fingers out
 * along x), so every finger bends toward the palm whatever the clip does with the hand; the thumb turns about its own axes.
 * Deterministic: no clocks, no Math.random. Works on gltf-transform joints (the recipe's bind skeleton, or a shipped GLB's).
 */
import * as THREE from 'three';

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const DEG = Math.PI / 180;

/** A joint's bind world position and rotation. */
function dec(j) {
  const m = new THREE.Matrix4().fromArray(j.getWorldMatrix()), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  m.decompose(p, q, s);
  return { p, q };
}
const local = (j) => new THREE.Quaternion().fromArray(j.getRotation());

/** The hand's frame in the bind pose: `along` the fingers, `across` index to little finger, `palm` the palm's outward normal. */
export function handFrame(joints, side) {
  const J = (n) => joints.find((j) => j.getName() === `${n}_${side}`);
  const hd = dec(J('hand')).p, md = dec(J('middle_01')).p, ix = dec(J('index_01')).p, pk = dec(J('pinky_01')).p;
  const along = md.clone().sub(hd).normalize();
  const across = pk.clone().sub(ix);
  across.sub(along.clone().multiplyScalar(across.dot(along))).normalize();
  let palm = new THREE.Vector3().crossVectors(along, across).normalize();
  // the palm is the side the thumb's tip drops to
  const th = dec(J('thumb_03')).p.clone().sub(dec(J('thumb_01')).p);
  if (th.dot(palm) < 0) palm.negate();
  return { J, along, across, palm };
}

/**
 * Local rotations for one hand. `fingers`: { index: [mcp, pip, dip] deg, ... } curls toward the palm; `spread`: { index: deg }
 * a turn about the palm's normal at the big knuckle (+ toward the little finger's side); `thumb`: { roll, adduct, bend: [ip1,
 * ip2] } deg: roll about the hand's length (into the palm), adduct about the palm's normal (toward the fingers), bend its two
 * outer joints toward the palm. Returns { boneName: [x, y, z, w] } (5 decimals).
 */
export function handPose(joints, side, { fingers = {}, spread = {}, thumb = null } = {}) {
  const { J, along, palm } = handFrame(joints, side);
  // a curl turns `along` toward the palm: the axis along x palm (v + t (A x v))
  const curlAxis = new THREE.Vector3().crossVectors(along, palm).normalize();
  const out = {};
  const row = (q) => [q.x, q.y, q.z, q.w].map((v) => +v.toFixed(5));
  const turnIn = (parentW, axisW, deg) => new THREE.Quaternion().setFromAxisAngle(axisW.clone().applyQuaternion(parentW.clone().invert()).normalize(), deg * DEG);
  for (const f of FINGERS) {
    const a = fingers[f];
    if (!a) continue;
    for (let k = 0; k < 3; k++) {
      const b = J(`${f}_0${k + 1}`), parent = k === 0 ? J('hand') : J(`${f}_0${k}`);
      const pW = dec(parent).q;
      let q = turnIn(pW, curlAxis, a[k] || 0);
      if (k === 0 && spread[f]) q = turnIn(pW, palm, spread[f]).multiply(q);
      out[b.getName()] = row(q.multiply(local(b)));
    }
  }
  if (thumb) {
    const t1 = J('thumb_01'), t2 = J('thumb_02'), t3 = J('thumb_03');
    const hW = dec(J('hand')).q;
    // roll: about the hand's length, turning the thumb's tip under the palm; adduct: about the palm's normal, toward the fingers
    const rollAxis = side === 'r' ? along.clone().negate() : along.clone();
    let q1 = turnIn(hW, rollAxis, thumb.roll || 0).multiply(turnIn(hW, palm, (side === 'r' ? -1 : 1) * (thumb.adduct || 0)));
    q1 = q1.multiply(local(t1));
    out[t1.getName()] = row(q1);
    // its outer joints bend about the axis across the thumb (its own length x the palm), in the thumb's new frame
    const w1 = hW.clone().multiply(q1);
    const dir = dec(t3).p.clone().sub(dec(t2).p).normalize();
    const bendAxis = new THREE.Vector3().crossVectors(dir, palm).normalize();
    // the axis as the thumb's bind frame has it, carried by the thumb's new turn
    const bendW = bendAxis.clone().applyQuaternion(dec(t1).q.clone().invert()).applyQuaternion(w1);
    const b = thumb.bend || [0, 0];
    const q2 = turnIn(w1, bendW, b[0]).multiply(local(t2));
    out[t2.getName()] = row(q2);
    const w2 = w1.clone().multiply(q2);
    const bendW2 = bendAxis.clone().applyQuaternion(dec(t2).q.clone().invert()).applyQuaternion(w2);
    out[t3.getName()] = row(turnIn(w2, bendW2, b[1]).multiply(local(t3)));
  }
  return out;
}

/**
 * Forward kinematics of one hand under a pose, in the bind frame: every hand joint's world position with the hand itself
 * where it is in bind. `pose` as handPose returns. Returns { boneName: THREE.Vector3 }.
 */
export function posedHand(joints, side, pose) {
  const out = {};
  const hand = joints.find((j) => j.getName() === `hand_${side}`);
  const walk = (j, parentM) => {
    const t = j.getTranslation(), s = j.getScale();
    const q = pose[j.getName()] ? new THREE.Quaternion().fromArray(pose[j.getName()]) : local(j);
    const L = new THREE.Matrix4().compose(new THREE.Vector3(...t), q, new THREE.Vector3(...s));
    const M = parentM.clone().multiply(L);
    out[j.getName()] = new THREE.Vector3().setFromMatrixPosition(M);
    out[j.getName() + ':m'] = M;
    for (const c of j.listChildren()) walk(c, M);
  };
  const M0 = new THREE.Matrix4().fromArray(hand.getWorldMatrix());
  out[hand.getName()] = new THREE.Vector3().setFromMatrixPosition(M0);
  out[hand.getName() + ':m'] = M0;
  for (const c of hand.listChildren()) walk(c, M0);
  return out;
}

/** His left hand: relaxed, a little open; each finger a little more curled than the one before; the thumb clear of the index. */
export const RELAXED_L = {
  fingers: { index: [12, 18, 10], middle: [15, 22, 12], ring: [19, 26, 14], pinky: [23, 30, 16] },
  spread: { index: -2, ring: 1.5, pinky: 3.5 },
  // the thumb in beside the index finger (in the bind pose it stands out at about 45 deg), not touching it
  thumb: { roll: 10, adduct: -35, bend: [12, 16] },
};

/**
 * Where a ball of radius `r` sits in a hand closed under `pose` (bind frame): the point that best keeps its surface `fr`
 * from every finger bone's middle and end (the finger's own half-thickness) and `pr` from the palm's bone line under the
 * knuckles. Gauss-Newton from a point under the palm. Returns { c, resid: { finger: mm off, ... }, worst } (mm, + = a gap).
 */
export function fitBall(joints, side, pose, { r, fr = 0.0085, pr = 0.016 }) {
  const { palm } = handFrame(joints, side);
  const F = posedHand(joints, side, pose);
  const hd = F[`hand_${side}`], md = F[`middle_01_${side}`];
  const pts = [];
  for (const f of FINGERS) {
    const a = F[`${f}_01_${side}`], b = F[`${f}_02_${side}`], c = F[`${f}_03_${side}`], d = F[`${f}_04_leaf_${side}`];
    pts.push({ f, p: a.clone().lerp(b, 0.5), want: r + fr, w: 0.6 }, { f, p: b.clone().lerp(c, 0.5), want: r + fr, w: 1 }, { f, p: c.clone().lerp(d, 0.5), want: r + fr * 0.85, w: 1 });
  }
  pts.push({ f: 'palm', p: hd.clone().lerp(md, 0.72), want: r + pr, w: 1.5 });
  let c = hd.clone().lerp(md, 0.8).add(palm.clone().multiplyScalar(r + pr));
  for (let it = 0; it < 40; it++) {
    const g = new THREE.Vector3();
    let wsum = 0;
    for (const q of pts) { const d = c.clone().sub(q.p), L = d.length() || 1e-6; g.add(d.multiplyScalar((q.want - L) / L * q.w)); wsum += q.w; }
    c.add(g.multiplyScalar(0.8 / wsum * pts.length / 4));
  }
  const resid = {};
  let worst = 0;
  for (const q of pts) { const e = (c.distanceTo(q.p) - q.want) * 1000; const k = q.f; resid[k] = resid[k] ? [...resid[k], +e.toFixed(1)] : [+e.toFixed(1)]; worst = Math.max(worst, Math.abs(e)); }
  return { c, resid, worst: +worst.toFixed(1) };
}

/**
 * The roll of twine his right hand holds, in the bind frame (the hand at its bind place): a cylinder of radius `r` lying in
 * the closed hand, `off` off the palm's bone line (the palm's flesh) at `k` of the way from the wrist to the middle finger's
 * big knuckle, its axis across the palm turned `tilt` deg about the palm's normal (a power grip holds a handle at a slant:
 * the little finger's end nearer the wrist). Returns { c, axis, r }.
 */
export function gripCylinder(joints, side, { r, k, off, tilt }) {
  const fr = handFrame(joints, side), F0 = posedHand(joints, side, {});
  const c = F0[`hand_${side}`].clone().lerp(F0[`middle_01_${side}`], k).add(fr.palm.clone().multiplyScalar(r + off));
  const axis = fr.across.clone().applyAxisAngle(fr.palm, tilt * DEG).normalize();
  return { c, axis, r };
}

/** His right hand: closed round the roll of twine (curls found in Node so each finger's two outer pads touch it, none in it). */
export const GRIP_R = {
  roll: { r: 0.018, k: 0.8, off: 0.02, tilt: 15 },
  fingers: { index: [75, 45, 27], middle: [75, 60, 36], ring: [65, 65, 39], pinky: [55, 55, 33] },
  // the thumb over the roll, its tip 7.8 mm off the index finger's side (found the same way)
  thumb: { roll: 60, adduct: -50, bend: [10, 12] },
};
