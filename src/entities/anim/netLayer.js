/**
 * THE NET'S SPIN CAST (Milestone 3 area D; the rules and the flight are src/combat/net.js, stepped here on sim time).
 * Installed on PlayerAnimator (installMethods); it runs after the pot layer and owns her LEFT arm while a cast runs
 * (the right hand keeps the gaff, or nothing), as the pot cast does.
 *
 * Underarm, never overhand (bible §13 rule 5: "nets are spin casts at waist-to-chest height"): the left hand goes back
 * to the bundle on the belt under the pots at her lumbar, closes on its throat and brings it to her left hip (T, the
 * ready); the hand swings the bundle round once in a loop beside her hip, at hip height, its skirt flaring out on the
 * turn (S); out of the loop's low point the arm swings forward and up, her hip turning into it (F); the fingers open
 * with the hand in front of her below her chest (R: the net leaves from the hand's own point, net.js `release`); the
 * arm follows through low and comes back down (O). The owner's bars: no hand above her shoulders and none behind the
 * head plane at any step; a hand at her lumbar at hip height is allowed (ruling R10).
 */
import * as THREE from 'three';
import { ease } from './handling.js';
import { NET_CAST, ensureNet } from '../../combat/net.js';

const Y_UP = new THREE.Vector3(0, 1, 0);
/** Off her pelvis (char, +x her left, +z forward). The bundle hangs at her left rear hip, below and outside the pots
 *  (net-bench.mjs KT0: at (0.115, -0.085, -0.150) it sat 0.05 m into the pots, her skirt and her body; here the worst
 *  is 0.018 m into the skirt panel on one jog step and 0.009 m into a pot at idle). */
export const NET_BELT = new THREE.Vector3(0.21, -0.12, -0.19);
const TAKE_OFF = new THREE.Vector3(0.03, 0.06, -0.03);           // the palm over the bundle's throat, a little outside it
/** The ready at her left hip, and the loop's centre beside it (its radius `LOOP_R`, in her sagittal plane). */
export const READY = new THREE.Vector3(0.235, -0.05, 0.12);
const LOOP_C = new THREE.Vector3(0.245, -0.07, 0.02);
const LOOP_R = 0.13;
const LOW = new THREE.Vector3(0.20, -0.18, 0.16);
/** Off her left shoulder: the release (in front of her, below the chest) and the follow-through. */
const RELEASE = new THREE.Vector3(-0.02, -0.30, 0.40);
const FOLLOW = new THREE.Vector3(-0.05, -0.34, 0.43);
const POLE_BACK = new THREE.Vector3(0.45, -0.35, -0.82).normalize();
const POLE_SIDE = new THREE.Vector3(0.85, -0.45, -0.25).normalize();
const POLE_FWD = new THREE.Vector3(0.70, -0.70, -0.10).normalize();
const HIP_BACK = 0.10, HIP_FWD = -0.16;

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _pl = new THREE.Vector3(), _sh = new THREE.Vector3();
const _w = new THREE.Vector3(), _pole = new THREE.Vector3(), _hand = new THREE.Vector3(), _belt = new THREE.Vector3();
const _ph = ['', 0];
const _hp = new THREE.Vector3(), _hq = new THREE.Quaternion();

function bez(a, b, c, t, out) {
  const u = 1 - t;
  return out.set(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z);
}

/** The loop beside her hip at angle `a` (0 the front, then up, back, down): char space off the pelvis point `pl`. */
function loopAt(pl, a, out) {
  return out.set(pl.x + LOOP_C.x, pl.y + LOOP_C.y + Math.sin(a) * LOOP_R, pl.z + LOOP_C.z + Math.cos(a) * LOOP_R);
}

export class NetLayer {
  _netState() {
    return this._nets || (this._nets = { w: 0, start: new THREE.Vector3(), castN: -1, releasedAt: -1, readyAt: -1, simT: 0, hip: 0, releaseH: null, castT0: -1 });
  }

  netInfo(out = {}) {
    const S = this._netState(), K = this.ctx.combat?.net;
    K?.phase?.(_ph);
    out.phase = _ph[0]; out.k = _ph[1]; out.w = S.w; out.releasedAt = S.releasedAt; out.readyAt = S.readyAt; out.releaseH = S.releaseH; out.hip = S.hip;
    return out;
  }

  /** The bundle on her belt while she carries it and is not casting it. */
  _netBelt(K) {
    const view = K.view, b = this.b;
    if (!view) return;
    const on = K.count > 0 && !(K.casting && !K.casting.released && K.casting.t > NET_CAST.phases[0][1] * 0.5);
    if (!on) { view.setBelt(false); return; }
    this._charOf(b.pelvis.bone, _pl);
    _belt.copy(_pl).add(NET_BELT);
    view.setBelt(true, this.model, _belt, this.model.scale?.x || 1);
  }

  /** Each step after the pot layer. Returns the arm weight it took. */
  _netLayer(dt) {
    const S = this._netState(), b = this.b;
    S.simT += dt;
    const K = this.ctx.combat ? ensureNet(this.ctx) : null;
    if (!K || !b.handL || !b.upArmL || !b.pelvis) { S.w = 0; return 0; }
    K.step(dt);
    if (!K.owned) { S.w = 0; return 0; }
    this._netBelt(K);
    const c = K.casting;
    if (!c) { S.w = 0; S.hip = 0; K.view?.setHeld(null); return 0; }
    if (K.casts !== S.castN) {
      S.castN = K.casts; S.castT0 = S.simT; S.readyAt = -1;
      this._charOf(b.handL.bone, S.start);
      const ww = this.ctx.combat?.windwall;
      if (ww?.want) ww.guard(false);
    }
    K.phase(_ph);
    const ph = _ph[0], k = _ph[1];
    this._charOf(b.pelvis.bone, _pl);
    this._charOf(b.upArmL.bone, _sh);
    let w = 1, hip = 0, spin = 0;
    const W = _w, pole = _pole;
    const take = _v1.copy(_pl).add(NET_BELT).add(TAKE_OFF);
    if (ph === 'T') {
      // to the bundle (the first 0.55), then the bundle to her hip
      if (k < 0.55) {
        const e = ease(k / 0.55);
        _v2.copy(S.start).lerp(take, 0.5); _v2.x += 0.06; _v2.y -= 0.02;
        bez(S.start, _v2, take, e, W);
        pole.copy(POLE_BACK);
        w = ease(Math.min(1, k * 2.4));
      } else {
        const e = ease((k - 0.55) / 0.45);
        _v2.copy(_pl).add(_v3.set(0.24, -0.10, -0.06));
        bez(take, _v2, _v3.copy(_pl).add(READY), e, W);
        pole.copy(POLE_BACK).lerp(POLE_SIDE, e).normalize();
      }
    } else if (ph === 'S') {
      // the loop: from the front, up, back, down (3/4 of a turn); the skirt flares with the turn's speed
      if (S.readyAt < 0) S.readyAt = +(c.t - k * NET_CAST.phases[1][1]).toFixed(4);   // the cast's clock when the bundle reached her hip
      const a0 = Math.atan2(READY.y - LOOP_C.y, READY.z - LOOP_C.z);
      const a = a0 + ease(k) * (Math.PI * 1.5 - a0 + Math.PI * 0.0);
      loopAt(_pl, a, W);
      // (blend from the ready onto the loop over its first fifth)
      if (k < 0.2) W.lerp(_v3.copy(_pl).add(READY), 1 - ease(k / 0.2));
      pole.copy(POLE_SIDE);
      spin = Math.sin(Math.PI * Math.min(1, k * 1.1));
      hip = HIP_BACK * ease(k);
    } else if (ph === 'F' || ph === 'R') {
      const e = ph === 'R' ? 1 : k;
      // out of the loop's low point, low past her hip and up to the release in front of her
      loopAt(_pl, Math.PI * 1.5, _v3);
      _v2.copy(_pl).add(LOW);
      bez(_v3, _v2, _v1.copy(_sh).add(RELEASE), e, W);
      pole.copy(POLE_SIDE).lerp(POLE_FWD, ease(e)).normalize();
      hip = HIP_BACK + (HIP_FWD - HIP_BACK) * ease(e);
      spin = 0.6 * (1 - e) + 0.3;
    } else {
      const e = ease(Math.min(1, k / 0.45));
      W.copy(_sh).add(RELEASE).lerp(_v1.copy(_sh).add(FOLLOW), e);
      pole.copy(POLE_FWD);
      hip = HIP_FWD * (1 - ease(k));
      w = 1 - ease(Math.max(0, (k - 0.4) / 0.6));
    }
    S.w = w; S.hip = hip;
    const standW = 1 - Math.min(1, this._moveW || 0);
    if (hip !== 0) {
      this._rot(b.pelvis, Y_UP, hip * standW * w);
      if (b.spine2) this._rotL(b.spine2, Y_UP, hip * 0.3 * w);
      if (b.head) this._rotL(b.head, Y_UP, -hip * (0.3 + standW) * 0.7 * w);
    }
    this._ikArm('l', W, pole, w, null);
    // the fingers: open reaching back, closed on the bundle's throat from the end of the reach to the release
    const closed = ph === 'S' || ph === 'F' || (ph === 'T' && k > 0.5);
    const grip = this.melee?.gripLFore ?? this.melee?.gripLButt ?? null;
    if (grip) this._wrapFingers('l', grip, closed ? 0.8 : 0.2, closed ? 0.5 : 0.15, w);
    else if (this._fingerL) this._curlFingers(this._fingerL, (closed ? 0.9 : 0.2) * w, (closed ? 0.55 : 0.1) * w);
    if (closed && !c.released) { this._charOf(b.handL.bone, _hp); this._liveW(b.handL.bone, _hq); K.view?.setHeld(true, this.model, _hp, _hq, this.model.scale?.x || 1, spin); }
    else K.view?.setHeld(false);
    if (!c.released && c.t >= NET_CAST.releaseAt - 1e-9) {
      b.handL.bone.updateWorldMatrix(true, false);
      b.handL.bone.getWorldPosition(_hand);
      this._charOf(b.handL.bone, _v2);
      S.releaseH = +(_v2.y - _sh.y).toFixed(3);
      K.release(_hand);
      S.releasedAt = S.simT;
    }
    return w;
  }
}
