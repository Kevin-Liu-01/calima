/**
 * HER HANDS ON THE HARP'S BAR AND THE BASKET'S RIM (M4 build-out 4, behaviour; M4-BRIEFS §5 MF3, MF4). The layer that
 * runs after her animator's own update while she holds a prop in the world (./mistfold-play.js drives it): her body
 * leans into the work, her legs tuck as she climbs over a rim, and both arms are solved onto the two hand frames the
 * prop gives (src/world/sites/fogharp-layout.js barFrames, the basket's rim), her palms turned onto it and her fingers
 * closed round it.
 *
 * It only CALLS the animator (its own two-bone arm solve `_ikArm`, its bone space, its finger curl), as the kite's and
 * the slice verbs' layers do; it edits no hero file. Kevin's bars hold by construction and are read back every step
 * (`read`): each wrist goal is kept under its own shoulder joint and in front of her head (`SAFE`), each elbow is
 * solved toward a pole that points down and out, so no hand or arm ever rises behind her head.
 *
 *   const H = createHandsLayer(animator)
 *   H.apply(hold)     after the animator's update. `hold`: { w (0..1 the hands' weight), left, right (world HandFrames:
 *                     { pos, normal }), lean (rad, + forward), tuck (0..1 the legs drawn up), curl (0..1) }
 *   H.read            the last step: { palmErr: [l, r] (m, palm centre to its frame), wristOverShoulder: [l, r] (m),
 *                     elbowOverShoulder: [l, r] (m), wristFront: [l, r] (m in front of the head bone, her facing) }
 */
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0);
/** m: the wrist goal is kept this far under its own shoulder joint and this far in front of the head bone (her facing) */
const SAFE = Object.freeze({ underShoulder: 0.06, frontOfHead: 0.06 });
/** the palm's centre: this share of the way from the wrist to the middle finger's first knuckle (the handling rows') */
const PALM_K = 0.7;
/** char-space poles: elbows down, out and a little back */
const POLE = { l: new THREE.Vector3(0.45, -0.85, -0.25).normalize(), r: new THREE.Vector3(-0.45, -0.85, -0.25).normalize() };
/** the lean shared down the spine (spine_01, _02, _03) */
const LEAN = [['spine1', 0.3], ['spine2', 0.35], ['spine3', 0.35]];

const _w = new THREE.Vector3(), _m = new THREE.Vector3(), _o = new THREE.Vector3(), _g = new THREE.Vector3();
const _sh = new THREE.Vector3(), _hd = new THREE.Vector3(), _el = new THREE.Vector3(), _n = new THREE.Vector3();
const _qh = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion(), _qRootInv = new THREE.Quaternion(), _inv = new THREE.Matrix4();
const _pn = new THREE.Vector3(), _tn = new THREE.Vector3();

export function createHandsLayer(an) {
  const b = an.b, model = an.model;
  const root = an.space?.root || model;
  const mid = {
    l: model.getObjectByName('middle_01_l') || null,
    r: model.getObjectByName('middle_01_r') || null,
  };
  const side = (s) => ({
    up: s === 'l' ? b.upArmL : b.upArmR, lo: s === 'l' ? b.loArmL : b.loArmR, hand: s === 'l' ? b.handL : b.handR,
    fingers: s === 'l' ? an._fingerL : an._fingerR, mid: mid[s],
  });
  const S = { l: side('l'), r: side('r') };
  const read = { palmErr: [0, 0], wristOverShoulder: [0, 0], elbowOverShoulder: [0, 0], wristFront: [0, 0], w: 0 };
  // the palm normal in the hand bone's own frame (the fingers' bend side), as the grips read it
  const palmLocal = (s) => {
    try { if (typeof an._palmN === 'function' && an[s === 'l' ? '_fingerL' : '_fingerR']?.length) return an._palmN(s).clone(); } catch { /* no fingers */ }
    return new THREE.Vector3(0, 0, 1);
  };
  const PN = { l: null, r: null };

  /** world point -> char space (root frame) */
  const toChar = (v, out) => { root.updateWorldMatrix(true, false); _inv.copy(root.matrixWorld).invert(); return out.copy(v).applyMatrix4(_inv); };
  const charOf = (bone, out) => an._charOf(bone, out);
  const palmOf = (s, out) => {
    const E = S[s];
    charOf(E.hand.bone, out);
    if (E.mid) { charOf(E.mid, _m); out.lerp(_m, PALM_K); }
    return out;
  };

  // the bones this layer turns: when the animator did not pose them again since this layer's last step (a frozen
  // frame: its update at dt 0 leaves the pose as it was drawn), the layer must not turn them again (the lean and the
  // tuck add up step after step: at a film's freeze she folded over in 28 steps)
  const touched = [];
  const addBone = (bo) => { if (bo && !touched.includes(bo)) touched.push(bo); };
  for (const [k] of LEAN) addBone(b[k]?.bone);
  for (const k of ['thighL', 'thighR', 'calfL', 'calfR', 'upArmL', 'upArmR', 'loArmL', 'loArmR', 'handL', 'handR']) addBone(b[k]?.bone);
  for (const e of [...(an._fingerL || []), ...(an._fingerR || [])]) addBone(e.bone);
  // per bone: what the animator gave (in) and what this layer left (out). A bone still as this layer left it was not
  // posed again, so it goes back to what the animator gave before this step turns it (no turn is ever added twice)
  const IN = new Float64Array(touched.length * 4), OUT = new Float64Array(touched.length * 4);
  let primed = false;
  const unwind = () => {
    let n = 0;
    for (let i = 0; i < touched.length; i++) {
      const q = touched[i].quaternion, j = i * 4;
      if (primed && q.x === OUT[j] && q.y === OUT[j + 1] && q.z === OUT[j + 2] && q.w === OUT[j + 3]) { q.set(IN[j], IN[j + 1], IN[j + 2], IN[j + 3]); n++; }
      IN[j] = q.x; IN[j + 1] = q.y; IN[j + 2] = q.z; IN[j + 3] = q.w;
    }
    return n;
  };
  const keep = () => {
    for (let i = 0; i < touched.length; i++) { const q = touched[i].quaternion, j = i * 4; OUT[j] = q.x; OUT[j + 1] = q.y; OUT[j + 2] = q.z; OUT[j + 3] = q.w; }
    primed = true;
  };

  function apply(H) {
    if (!b.upArmL || !b.upArmR || !b.handL || !b.handR || !b.head) return;
    read.unwound = unwind();
    if (read.unwound) model.updateMatrixWorld(true);
    const w = Math.max(0, Math.min(1, H.w ?? 0));
    read.w = w;
    const lean = H.lean ?? 0, tuck = H.tuck ?? 0;
    // 1. the body: a lean into the work (about her own left-right axis), the legs drawn up over a rim
    if (Math.abs(lean) > 1e-4 && an.space) for (const [k, share] of LEAN) if (b[k]) an.space.rotChar(b[k], X, lean * share, false);
    if (tuck > 1e-3) {
      if (b.thighL) an.space.rotChar(b.thighL, X, -1.05 * tuck, false);
      if (b.thighR) an.space.rotChar(b.thighR, X, -0.85 * tuck, false);
      if (b.calfL) an._rotL ? an._rotL(b.calfL, X, 1.55 * tuck) : an.space.rotChar(b.calfL, X, 1.55 * tuck, false);
      if (b.calfR) an._rotL ? an._rotL(b.calfR, X, 1.3 * tuck) : an.space.rotChar(b.calfR, X, 1.3 * tuck, false);
    }
    model.updateMatrixWorld(true);
    if (w > 1e-4 && H.left && H.right) {
      root.getWorldQuaternion(_qRoot); _qRootInv.copy(_qRoot).invert();
      charOf(b.head.bone, _hd);
      for (const s of ['l', 'r']) {
        const E = S[s], F = s === 'l' ? H.left : H.right;
        // the palm's offset from the wrist, in the hand's own frame (read on this step's pose, before the solve)
        charOf(E.hand.bone, _w); palmOf(s, _o); _o.sub(_w);
        an._liveW(E.hand.bone, _qh);                                 // the hand, char space
        const oLocal = _o.clone().applyQuaternion(_qh.clone().invert());
        // the palm turned onto the prop: its normal brought to the frame's (char space), at the hands' weight
        if (!PN[s]) PN[s] = palmLocal(s);
        _pn.copy(PN[s]).applyQuaternion(_qh);
        _tn.set(F.normal.x, F.normal.y, F.normal.z).applyQuaternion(_qRootInv).normalize();
        _qa.setFromUnitVectors(_pn.normalize(), _tn);
        _qd.copy(_qa).multiply(_qh);
        if (w < 0.999) _qd.slerpQuaternions(_qh, _qd, w);
        // the wrist's goal: the frame's palm point less the turned palm's offset, kept under the shoulder and before the head
        toChar(_g.set(F.pos.x, F.pos.y, F.pos.z), _g);
        _g.sub(_o.copy(oLocal).applyQuaternion(_qd));
        charOf(E.up.bone, _sh);
        if (_g.y > _sh.y - SAFE.underShoulder) _g.y = _sh.y - SAFE.underShoulder;
        if (_g.z < _hd.z + SAFE.frontOfHead) _g.z = _hd.z + SAFE.frontOfHead;
        // two passes: the second takes up what the first left between the palm and its frame (the arm solve's own
        // lengths and its reach clamp left a steady 25 mm in the first film), the clamps above kept
        const goal = _g.clone(), want = toChar(_n.set(F.pos.x, F.pos.y, F.pos.z), new THREE.Vector3());
        for (let pass = 0; pass < 2; pass++) {
          an._ikArm(s, _g, POLE[s], w, null);
          // the hand set to its turned orientation (char), under its parent's solved one
          model.updateMatrixWorld(true);
          an._liveW(E.hand.bone.parent, _qp);
          E.hand.bone.quaternion.copy(_qp.invert().multiply(_qd)).normalize();
          model.updateMatrixWorld(true);
          if (pass === 1 || w < 0.999) break;
          palmOf(s, _m);
          _g.copy(goal).add(want.sub(_m));
          if (_g.y > _sh.y - SAFE.underShoulder) _g.y = _sh.y - SAFE.underShoulder;
          if (_g.z < _hd.z + SAFE.frontOfHead) _g.z = _hd.z + SAFE.frontOfHead;
        }
      }
      // the fingers close round it
      const curl = (H.curl ?? 1) * w;
      if (curl > 1e-3 && typeof an._curlFingers === 'function') {
        an._curlFingers(an._fingerL, 1.0 * curl, 0.55 * curl);
        an._curlFingers(an._fingerR, 1.0 * curl, 0.55 * curl);
      }
      model.updateMatrixWorld(true);
    }
    // 2. the read-back (Kevin's bars and the palms' fit), every step
    charOf(b.head.bone, _hd);
    for (const [i, s] of [[0, 'l'], [1, 'r']]) {
      const E = S[s];
      charOf(E.up.bone, _sh); charOf(E.lo.bone, _el); charOf(E.hand.bone, _w);
      read.wristOverShoulder[i] = _w.y - _sh.y;
      read.elbowOverShoulder[i] = _el.y - _sh.y;
      read.wristFront[i] = _w.z - _hd.z;
      const F = s === 'l' ? H.left : H.right;
      if (F) { palmOf(s, _m); toChar(_n.set(F.pos.x, F.pos.y, F.pos.z), _n); read.palmErr[i] = _m.distanceTo(_n); } else read.palmErr[i] = NaN;
    }
    keep();
  }

  return { apply, read };
}
