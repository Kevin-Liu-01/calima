/**
 * THE HARP'S WINCHES AND THE BASKETS, PLAYED (M4 build-out 4, behaviour; M4-BRIEFS §5 MF3, MF4, MF5, MF8). Owner:
 * settlements (area B). Her hands on the gear: she works a winch's bar to tune its cable, and rides a basket across the
 * barranco standing in it, her hands on its rim.
 *
 *   installMistfoldPlay(ctx)   once (the Cloudline's look installs it, and hour three's grey): ctx.mistfoldPlay
 *
 * THE WINCH (the quest "The Harp", src/game/hour3/harp.js, reads `ctx.harpWinches.live` and steps its stand-in aside):
 *   at a winch's bar the prompt reads TURN THE BAR · SLACK | TIGHT | ON THE NOTE. Hold E: she steps up to the bar, both
 *   hands close on its two grips (GRIP_S, MF3's 400-600 ms), and while E is held she pumps the lever and the bar turns
 *   the drum toward the note she was off by (the quest's own law, src/game/quest/harp-plan.js crankStep: fast while far,
 *   one pawl notch at a time near it, on past it while E stays down). Let go and the pawl holds the note: her hands
 *   come off the bar (RELEASE_S, <= 400 ms) and she stands at it. A winch is tuned when its pitch holds within 10 cents
 *   for 1.0 s ('winch:tuned', the seam's law). The lever is drawn at the cable's pitch (fogharp-layout.js leverAngle),
 *   so the bar she holds is the bar that turns. A hit, or a step away, lets go at once.
 * THE BASKETS (mistfold-baskets.js: the shuttle, board, depart, alight):
 *   at each landing the prompt reads RIDE THE BASKET when the car stands there, CALL THE BASKET when it waits at the
 *   other end (it comes), THE BASKET IS COMING on its way, and says it is stranded before "The Harp" is done (the
 *   baskets run from 'mistfold:grown', MF8). Hold E to ride: both hands on the near rim, she swings herself over it into
 *   the car, stands at its front with both hands on the front rim, and the car runs her across at 2.5 m/s. At the far
 *   end she climbs out over the same rim onto the landing ('basket:crossed'). She cannot get out on the way; no
 *   weapon verb answers and the game will not save while `player.rideState` is not 'none' (MF4, MF5).
 *
 * Her body is placed by the hold (`player.worldHold`, the smallest hook in the player's update: no walking, no aim, the
 * camera free), and her hands by ./mistfold-hands.js after her animator's own update. Under the hold her feet stand on
 * the pad or the car's floor (the ground her animator reads is that floor for the step).
 *
 * Events: 'winch:grip' { id }, 'winch:notch' { id, pitch }, 'winch:tuned' { id, pitch, target, cents, holdS, live },
 * 'winch:release' { id, why }, 'basket:called' { id, end }, 'basket:boarded' { id, from }, 'basket:crossed' { id, from,
 * to, seconds, metres }, 'basket-refused' { id, reason }, 'save-refused' { reason }.
 */
import * as THREE from 'three';
import { WINCHES, winchById, winchNow, turn, barFrames, standOf, TURN_CENTS_S } from '../sites/fogharp-layout.js';
import { crankStep, pitchWord, overshot, winchOfStage } from '../../game/quest/harp-plan.js';
import harpText from '../../game/text/quests/the-harp.json';
import WORDS from './mistfold-words.json';
import {
  BASKETS, CAR, CAR_DROP_M, basketById, cableAt, carAt, endOf, isRunning, sendCar, holdCar, board, depart, alight, stepOff, rider,
  setBasketClockSource, basketClock, listenForGrowth, spanOf, resetRides,
} from './mistfold-baskets.js';
import { createHandsLayer } from './mistfold-hands.js';

export { THREE };

/** s: both hands come to the bar (MF3: 400-600 ms from the prompt); come off it (<= 400 ms) */
export const GRIP_S = 0.5;
export const RELEASE_S = 0.3;
/** s: the basket: her hands to the near rim; over it into the car; out over the far one; her hands off it */
export const REACH_S = 0.4, VAULT_S = 0.75, LETGO_S = 0.3;
/** the car's own frame (its trolley on the cable at the origin, the cable along +z toward end b): m */
export const CAR_SPOT = Object.freeze({ inside: 0.5, outside: 1.26, rim: CAR.w / 2 + 0.02, rimY: -CAR_DROP_M + CAR.h, rimR: 0.055, floorY: -CAR_DROP_M + 0.04, grip: 0.22 });
const WINCH_PROMPT_R = 2.6, BASKET_PROMPT_R = 2.2, HOLD_S = 0.3;
const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _Y = new THREE.Quaternion(), _P = new THREE.Vector3();
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);

/** The car of basket `b` at clock `t`: its local -> world matrix, and its state (carAt). */
export function carMatrix(b, t, out = new THREE.Matrix4()) {
  const c = carAt(b, t), p = cableAt(b, c.along);
  _Y.setFromAxisAngle(_UP, Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z));
  _Q.setFromEuler(_E.set(-c.pitch, 0, c.roll));
  out.compose(_P.set(p.x, p.y, p.z), _Y.multiply(_Q), _v.set(1, 1, 1));
  return { m: out, c };
}

export function installMistfoldPlay(ctx) {
  const C = (typeof window !== 'undefined' && window.__CTX__) || ctx;
  if (!C) return null;
  if (C.mistfoldPlay) return C.mistfoldPlay;
  const play = new MistfoldPlay(C);
  C.mistfoldPlay = play;
  C.game?.systems?.push?.(play);
  return play;
}

export class MistfoldPlay {
  constructor(C) {
    this.C = C;
    this.name = 'mistfold-play';
    C.world = C.world || {};
    C.world.winches = WINCHES;
    C.world.baskets = BASKETS;
    C.harpWinches = { live: true, play: this };
    // the cars run on the game's own clock (a paused game stops them; a frozen frame holds them)
    setBasketClockSource(() => C.engine?.simTime ?? performance.now() / 1000);
    this._unGrow = listenForGrowth(C.events);
    /** the hold: what her hands hold now */
    this.h = { active: false, kind: null, phase: null, t: 0, id: null };
    this.bar = { dir: 0, notchT: 0 };
    this.tunedSent = new Set();
    this.calls = new Map();
    this.debug = { work: null };
    this.stats = { grips: 0, notches: 0, overshoots: 0, releases: [], gripMs: [], releaseMs: [], rides: [], refusals: [], saveRefusals: 0 };
    this.entries = { winches: [], baskets: [] };
    this.hands = null;
    this._hookPlayer();
    this._hookSave();
    C.events?.on?.('player-hurt', () => this._hurt());
    C.events?.on?.('player-died', () => this._end('died'));
  }

  get P() { return this.C.player; }

  /* ------------------------------------------------------------ hooks into the player (no hero file edited) */

  _hookPlayer() {
    const P = this.P;
    if (!P) return;
    P.rideState = 'none';
    const self = this;
    P.worldHold = {
      get active() { return self.h.active; },
      get kind() { return self.h.kind; },
      step: (dt, t, realDt) => this._step(dt, t, realDt),
    };
    // no weapon verb answers while her hands are on the gear (MF4): the bow's draw, the lance's swing and the aim all read
    // the mouse through input.mouseDown
    const I = this.C.input;
    if (I?.mouseDown && !I._holdGuard) {
      const md = I.mouseDown.bind(I);
      I.mouseDown = (b = 0) => (self.h.active ? false : md(b));
      I._holdGuard = true;
    }
    const an = P.animator;
    if (an && !an._worldHandsWrapped) {
      const u0 = an.update.bind(an);
      const C = this.C;
      an.update = (dt, t) => {
        const H = self.h;
        if (!H.active || !self._floor) return self._after(u0(dt, t));
        // her feet stand on the pad or the car's floor for this step (the ground her animator reads)
        // the feet's world locks let go while the floor carries her (a car's floor, the slide to the bar): planted, they
        // stayed where the car had been and dragged her legs 0.66 m out of it (first film)
        if (dt > 0 && (H.kind === 'basket' || H.phase === 'grip')) an.replant?.();
        const T = C.terrain;
        const proxy = self._proxy || (self._proxy = Object.create(T));
        proxy.getHeight = (x, z) => self._floor(x, z);
        proxy.getNormal = (x, z, out) => (out ? out.copy(self._floorN || _UP) : (self._floorN || _UP).clone());
        C.terrain = proxy;
        let r;
        try { r = u0(dt, t); } finally { C.terrain = T; }
        return self._after(r);
      };
      an._worldHandsWrapped = true;
    }
  }

  _after(r) {
    try { this._handsAfter(); } catch (e) { if (!this._warned) { this._warned = true; console.warn('[mistfold-play] hands:', e?.message || e); } }
    return r;
  }

  _hookSave() {
    const sv = this.C.progression?.saves;
    if (!sv?.write || sv._rideGuard) return;
    const w0 = sv.write.bind(sv);
    sv.write = (...a) => {
      if (this.P?.rideState && this.P.rideState !== 'none') {
        this.stats.saveRefusals++;
        this.C.events?.emit?.('save-refused', { reason: 'riding', slot: a[0] });
        return { ok: false, refused: true, error: 'riding' };
      }
      return w0(...a);
    };
    sv._rideGuard = true;
  }

  /* ------------------------------------------------------------ prompts */

  _entries() {
    const I = this.C.interactables;
    if (!I?.register || this.entries.winches.length) return;
    for (const w of WINCHES) {
      // (on the winch itself, as the quest's own stand-in prompt was: she may come at it from any side; the grip slides
      // her to its bar)
      this.entries.winches.push(I.register({ position: { x: w.x, y: w.y, z: w.z }, radius: WINCH_PROMPT_R, hold: HOLD_S, label: harpText.prompts.winch, once: false,
        winch: w.id, onInteract: () => this.gripWinch(w.id) }));
    }
    for (const b of BASKETS) for (const end of [0, 1]) {
      const o = this.outsideSpot(b, end);
      this.entries.baskets.push(I.register({ position: { x: o.x, y: o.y, z: o.z }, radius: BASKET_PROMPT_R, hold: HOLD_S, label: WORDS.basket.ride, once: false,
        basket: b.id, end, onInteract: () => this.useBasket(b.id, end) }));
    }
  }

  /** The quest lets a bar be worked only at its own stage (winch-1 .. -5 in order), or any bar with no quest in the game. */
  _winchOpen(id) {
    const H = this.C.hour3?.harp;
    if (!H?.spine) return true;
    return winchOfStage(H.spine.current?.()?.id) === id;
  }

  _labels() {
    const busy = this.h.active || !!this.C.systemsGame?.present?.busy;
    for (const E of this.entries.winches) {
      const w = winchById(E.winch), n = winchNow(E.winch);
      E.disabled = !this._winchOpen(E.winch) || n.tuned || (busy && !(this.h.kind === 'winch' && this.h.id === E.winch));
      E.label = `${harpText.prompts.winch} · ${harpText.prompts[pitchWord(n.pitch, w.target)]}`;
    }
    const t = basketClock();
    for (const E of this.entries.baskets) {
      const b = basketById(E.basket);
      E.disabled = this.h.active;
      if (!isRunning(b.id)) { E.label = WORDS.basket.stranded; continue; }
      const at = endOf(b, t), c = carAt(b, t);
      E.label = at === E.end ? WORDS.basket.ride : c.moving && Math.sign(c.v) === (E.end === 1 ? 1 : -1) ? WORDS.basket.coming
        : this.calls.get(b.id) === E.end ? WORDS.basket.coming : WORDS.basket.call;
    }
  }

  /* ------------------------------------------------------------ the frame (free: the pawls hold, the calls come) */

  update(dt) {
    const C = this.C;
    if (C.state !== 'playing' && !C.params?.has?.('shot')) return;
    this._entries();
    // every winch she is not working is held by its pawl: its hold toward `tuned` counts
    for (const w of WINCHES) {
      if (this.h.active && this.h.kind === 'winch' && this.h.id === w.id && this.h.phase === 'work') continue;
      this._tunedCheck(w, turn(w.id, 0, dt));
    }
    // a basket she called comes the moment it stands still at the other end
    const t = basketClock();
    for (const [id, end] of this.calls) {
      const b = basketById(id), at = endOf(b, t);
      if (at == null) continue;
      if (at !== end) { sendCar(id, end, t); C.events?.emit?.('basket:called', { id, end }); }
      this.calls.delete(id);
    }
    this._labels();
    if (!this.h.active && this.P && this.P.rideState !== 'none') this.P.rideState = 'none';
  }

  _tunedCheck(w, r) {
    if (!r?.tuned || this.tunedSent.has(w.id)) return;
    this.tunedSent.add(w.id);
    const e = { id: w.id, pitch: r.pitch, target: w.target, cents: +(r.pitch - w.target).toFixed(1), holdS: 1.0, live: true };
    this.C.events?.emit?.('winch:tuned', e);
  }

  /* ------------------------------------------------------------ the winch */

  /** She takes winch `id`'s bar (the prompt's hold, or a staging). */
  gripWinch(id) {
    const w = winchById(id), P = this.P;
    if (!w || !P || this.h.active) return false;
    if (winchNow(id).tuned && !this.debug.work) return false;
    const s = standOf(w);
    this.h = { active: true, kind: 'winch', id, phase: 'grip', t: 0, from: { x: P.position.x, y: P.position.y, z: P.position.z, h: P.heading }, to: s, w: 0, lean: 0,
      gripAt: performance.now(), sim0: this.C.engine?.simTime ?? 0 };
    this.bar = { dir: 0, notchT: 0 };
    this.stats.grips++;
    this._floorN = _UP;
    this._floor = () => w.y;
    this.C.events?.emit?.('winch:grip', { id });
    return true;
  }

  _workHeld() {
    if (this.debug.work) return true;
    const I = this.C.input;
    return !!I?.isDown?.('KeyE') && !this.C.wheel?.open;
  }

  _moveAsked() {
    const I = this.C.input;
    if (!I?.isDown) return false;
    return I.isDown('KeyW') || I.isDown('KeyA') || I.isDown('KeyS') || I.isDown('KeyD') || I.isDown('Space');
  }

  _winchStep(dt) {
    const H = this.h, w = winchById(H.id), P = this.P;
    H.t += dt;
    const s = H.to;
    if (H.phase === 'grip') {
      const k = smooth(H.t / GRIP_S);
      P.position.set(H.from.x + (s.x - H.from.x) * k, s.y, H.from.z + (s.z - H.from.z) * k);
      P.heading = H.from.h + wrapPi(s.heading - H.from.h) * k;
      H.w = k;
      if (H.t >= GRIP_S) {
        H.phase = 'work'; H.t = 0; H.w = 1;
        this.stats.gripMs.push(Math.round(((this.C.engine?.simTime ?? 0) - H.sim0) * 1000));
      }
    } else if (H.phase === 'work') {
      P.position.set(s.x, s.y, s.z); P.heading = s.heading;
      if (!this._workHeld() || this._moveAsked()) { this._release('let go'); }
      else {
        const now = winchNow(w.id);
        let r;
        if (this.debug.work && 'dir' in this.debug.work) r = turn(w.id, this.debug.work.dir, dt);
        else {
          const st = crankStep(this.bar, true, now.pitch, w.target, dt);
          r = turn(w.id, st.dir, st.dt);
          if (st.notch) { this.stats.notches++; this.C.events?.emit?.('winch:notch', { id: w.id, pitch: r.pitch }); }
          if (overshot(this.bar.dir, r.pitch, w.target) && this.C.hour3?.harp?.spine?.say?.('overshot')) this.stats.overshoots++;
        }
        this._tunedCheck(w, r);
      }
    } else if (H.phase === 'release') {
      P.position.set(s.x, s.y, s.z);
      H.w = 1 - smooth(H.t / H.relS);
      if (H.t >= H.relS) { this.stats.releaseMs.push(Math.round(H.t * 1000)); this._end('released'); return; }
    }
    // her body leans into the bar as it goes down (the lever low: more lean), a little back as it comes up
    const th = barFrames(w).angle;
    H.lean = H.w * (0.05 + 0.55 * Math.max(0, 0.23 - th));
  }

  _release(why, relS = RELEASE_S) {
    const H = this.h;
    if (!H.active || H.kind !== 'winch' || H.phase === 'release') return;
    H.phase = 'release'; H.t = 0; H.relS = relS; H.why = why;
    this.bar = { dir: 0, notchT: 0 };
    this.stats.releases.push(why);
    this.C.events?.emit?.('winch:release', { id: H.id, why });
  }

  /* ------------------------------------------------------------ the basket */

  /** Where she stands outside the car at end `end` (0 a, 1 b), facing it, at the landing's floor (world). */
  outsideSpot(b, end) {
    // (the record's end, not the car's live place: the landing)
    const e = end === 0 ? b.a : b.b, d = { x: b.b.x - b.a.x, z: b.b.z - b.a.z }, L = Math.hypot(d.x, d.z);
    const s = end === 0 ? -1 : 1;
    return { x: e.x + (d.x / L) * s * CAR_SPOT.outside, y: e.y, z: e.z + (d.z / L) * s * CAR_SPOT.outside, heading: Math.atan2(-s * d.x, -s * d.z) };
  }

  /** She uses the basket at end `end`: rides it if it stands there, else calls it. */
  useBasket(id, end) {
    const b = basketById(id);
    if (!b || this.h.active) return false;
    if (!isRunning(id)) {
      const why = { id, reason: 'stranded' };
      this.stats.refusals.push(why);
      this.C.events?.emit?.('basket-refused', why);
      this.C.systemsGame?.present?.subtitle?.([WORDS.basket.strandedLine], 'Brea');
      return false;
    }
    const t = basketClock(), at = endOf(b, t);
    if (at === end) return this.boardBasket(id, end);
    const c = carAt(b, t);
    if (!c.moving) { sendCar(id, end, t); this.C.events?.emit?.('basket:called', { id, end }); }
    else if (Math.sign(c.v) !== (end === 1 ? 1 : -1)) this.calls.set(id, end);
    return false;
  }

  boardBasket(id, end) {
    const P = this.P, b = basketById(id);
    const r = board(id, end);
    if (!r.ok) { this.stats.refusals.push({ id, reason: r.reason }); this.C.events?.emit?.('basket-refused', { id, reason: r.reason }); return false; }
    const s = end === 0 ? 1 : -1;     // her way along the car's +z
    const o = this.outsideSpot(b, end);
    this.h = { active: true, kind: 'basket', id, phase: 'reach', t: 0, s, from: { x: P.position.x, y: P.position.y, z: P.position.z, h: P.heading }, out: o, w: 0, lean: 0, tuck: 0,
      boardSim: this.C.engine?.simTime ?? 0, end0: end, flinch: 0 };
    P.rideState = 'boarding';
    this._floorN = _UP;
    this._floor = () => this.h.floorY ?? P.position.y;
    this.C.events?.emit?.('basket:boarded', { id, from: end });
    return true;
  }

  /** A point of the car's own frame (x, y, z) in the world, at clock t (into out). */
  _carPt(b, t, x, y, z, out) {
    const { m } = carMatrix(b, t, _M);
    return out.set(x, y, z).applyMatrix4(m);
  }

  _basketStep(dt) {
    const H = this.h, P = this.P, b = basketById(H.id), t = basketClock();
    H.t += dt;
    const s = H.s;
    const yawCar = Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z);
    const faceIn = yawCar + (s > 0 ? 0 : Math.PI);
    const inside = this._carPt(b, t, 0, CAR_SPOT.floorY, s * CAR_SPOT.inside, new THREE.Vector3());
    // the car's floor under her: the plane through the floor's middle, turned with the car
    const { m } = carMatrix(b, t, _M);
    const f0 = new THREE.Vector3(0, CAR_SPOT.floorY, 0).applyMatrix4(m);
    _n.set(0, 1, 0).applyQuaternion(_Q.setFromRotationMatrix(m)).normalize();
    const floorAt = (x, z) => f0.y - (_n.x * (x - f0.x) + _n.z * (z - f0.z)) / Math.max(0.2, _n.y);
    const rim = (sz) => {
      const L = this._carPt(b, t, s * CAR_SPOT.grip, CAR_SPOT.rimY + CAR_SPOT.rimR, sz, new THREE.Vector3());
      const R = this._carPt(b, t, -s * CAR_SPOT.grip, CAR_SPOT.rimY + CAR_SPOT.rimR, sz, new THREE.Vector3());
      const N = new THREE.Vector3(0, -1, 0);
      return { left: { pos: L, normal: N }, right: { pos: R, normal: N } };
    };
    const near = -s * CAR_SPOT.rim, front = s * CAR_SPOT.rim;
    const place = (x, y, z, h) => { P.position.set(x, y, z); P.heading = h; };
    if (H.phase === 'reach') {
      const k = smooth(H.t / REACH_S), o = H.out;
      place(H.from.x + (o.x - H.from.x) * k, H.from.y + (o.y - H.from.y) * k, H.from.z + (o.z - H.from.z) * k, H.from.h + wrapPi(faceIn - H.from.h) * k);
      H.w = k; H.hands = rim(near); H.floorY = P.position.y; H.lean = 0.08 * k;
      if (H.t >= REACH_S) { H.phase = 'in'; H.t = 0; H.inFrom = P.position.clone(); }
    } else if (H.phase === 'in') {
      // over the near rim into the car: an arc that clears the rim, her legs drawn up; her hands go on to the front rim
      const k = smooth(H.t / VAULT_S), lift = Math.sin(Math.PI * Math.min(1, H.t / VAULT_S));
      const x = H.inFrom.x + (inside.x - H.inFrom.x) * k, z = H.inFrom.z + (inside.z - H.inFrom.z) * k;
      const y = H.inFrom.y + (inside.y - H.inFrom.y) * k + lift * (CAR.h + 0.12);
      place(x, y, z, faceIn);
      H.floorY = y; H.tuck = lift; H.lean = 0.08 + 0.2 * lift;
      const a = rim(near), c = rim(front), u = smooth((H.t / VAULT_S - 0.35) / 0.55);
      H.hands = { left: { pos: a.left.pos.lerp(c.left.pos, u), normal: a.left.normal }, right: { pos: a.right.pos.lerp(c.right.pos, u), normal: a.right.normal } };
      H.w = 1;
      if (H.t >= VAULT_S) {
        const r = depart(t);
        H.phase = 'ride'; H.t = 0; H.tuck = 0;
        H.rideSim = this.C.engine?.simTime ?? 0; H.rideT = r.T; H.rideL = r.L;
        P.rideState = 'riding';
      }
    } else if (H.phase === 'ride') {
      place(inside.x, inside.y, inside.z, faceIn);
      H.floorY = null; this._floor = floorAt; this._floorN = _n.clone();
      H.hands = rim(front); H.w = 1;
      H.flinch = Math.max(0, H.flinch - dt * 3);
      const c = carAt(b, t);
      // she leans against the pull-away and the stop, and ducks a little from a hit
      H.lean = 0.05 - 0.6 * c.pitch * s + 0.12 * H.flinch;
      const r = rider();
      if (r && endOf(b, t) === r.to) {
        const a = alight(t);
        if (a.ok) {
          H.phase = 'out'; H.t = 0; H.outFrom = P.position.clone();
          const o = this.outsideSpot(b, r.to);
          H.outTo = new THREE.Vector3(o.x, o.y, o.z);
          // the landing's floor where she steps down (the built landing, else the ground)
          const gy = P._sampleGround ? P._sampleGround(o.x, o.z, o.y + 1.5) : o.y;
          if (Number.isFinite(gy)) H.outTo.y = gy;
          P.rideState = 'alighting';
          this._floor = () => this.h.floorY ?? P.position.y;
          this._floorN = _UP;
        }
      }
    } else if (H.phase === 'out') {
      const k = smooth(H.t / VAULT_S), lift = Math.sin(Math.PI * Math.min(1, H.t / VAULT_S));
      const x = H.outFrom.x + (H.outTo.x - H.outFrom.x) * k, z = H.outFrom.z + (H.outTo.z - H.outFrom.z) * k;
      const y = H.outFrom.y + (H.outTo.y - H.outFrom.y) * k + lift * (CAR.h + 0.12);
      place(x, y, z, faceIn);
      H.floorY = y; H.tuck = lift; H.lean = 0.08 + 0.2 * lift;
      // her hands stay on the front rim she climbs over until she is past it, then come off
      H.hands = rim(front);
      H.w = 1 - smooth((H.t / VAULT_S - 0.45) / 0.4);
      if (H.t >= VAULT_S) { H.phase = 'letgo'; H.t = 0; H.tuck = 0; H.floorY = H.outTo.y; }
    } else if (H.phase === 'letgo') {
      place(H.outTo.x, H.outTo.y, H.outTo.z, faceIn);
      H.w = 0; H.lean = 0.08 * (1 - smooth(H.t / LETGO_S));
      if (H.t >= LETGO_S) {
        const r = rider();
        const sec = (this.C.engine?.simTime ?? 0) - H.boardSim;
        const e = { id: H.id, from: r?.from ?? H.end0, to: r?.to ?? 1 - H.end0, seconds: +sec.toFixed(2), rideSeconds: +(H.rideT ?? 0).toFixed(2), metres: +(H.rideL ?? spanOf(b)).toFixed(1) };
        stepOff(t);
        this.stats.rides.push(e);
        P._snapToGround?.(P.position.y + 0.5);
        this._end('crossed');
        this.C.events?.emit?.('basket:crossed', e);
        return;
      }
    }
  }

  /* ------------------------------------------------------------ the hold (called from the player's own update) */

  _step(dt, t, realDt) {
    const P = this.P, H = this.h;
    if (!H.active || !P) return;
    // (no weapon verb: input.mouseDown answers false while she holds, _hookPlayer); the lens stays hers
    P.aiming = false; P.sprinting = false; P.dodging = false; P._dodgeQueued = -1;
    if (P.crouching) P.setCrouch?.(false);
    if (H.kind === 'winch') this._winchStep(dt);
    else if (H.kind === 'basket') this._basketStep(dt);
    if (!this.h.active) return;
    P.velocity.set(0, 0, 0);
    P._prevPos?.copy?.(P.position);
    P.grounded = true; P.airTime = 0; P.moveSpeed = 0; P._travelled = 0;
    P._fallPeak = P.position.y; P._launchY = P.position.y;
  }

  _hurt() {
    const H = this.h;
    if (!H.active) return;
    if (H.kind === 'winch') this._release('hit', 0.2);
    else if (H.kind === 'basket') H.flinch = 1;
  }

  _end(why) {
    const P = this.P;
    if (this.h.kind === 'basket' && why === 'died') stepOff();
    this.h = { active: false, kind: null, phase: null, t: 0, id: null, why };
    this._floor = null;
    if (P) P.rideState = 'none';
  }

  /** The hands layer after her animator's update. */
  _handsAfter() {
    const H = this.h, P = this.P;
    if (!H.active || !P?.animator) { this.lastRead = null; return; }
    if (!this.hands) this.hands = createHandsLayer(P.animator);
    let left = null, right = null;
    if (H.kind === 'winch') { const f = barFrames(winchById(H.id)); left = f.left; right = f.right; }
    else if (H.hands) { left = H.hands.left; right = H.hands.right; }
    this.hands.apply({ w: H.w, left, right, lean: H.lean ?? 0, tuck: H.tuck ?? 0, curl: 1 });
    this.lastRead = this.hands.read;
  }

  /* ------------------------------------------------------------ for stagings and rows */

  /** Put her on basket `id`'s car now, `along` (0..1) of the way from end `from`, riding (a frame's still). */
  rideAt(id, from = 0, along = 0.5) {
    const b = basketById(id);
    if (!b || this.h.active || !isRunning(id)) return false;
    const t = basketClock();
    holdCar(id, from, t);
    if (!this.boardBasket(id, from)) return false;
    // the run started `back` seconds ago, so the car is `along` of the way now (the run's law: 0.5 m/s^2 to 2.5 m/s)
    const need = along * spanOf(b);
    const back = need <= 6.25 ? Math.sqrt(4 * need) : 5 + (need - 6.25) / 2.5;
    const r = depart(t - back);
    if (!r.ok) return false;
    const H = this.h;
    H.phase = 'ride'; H.t = 0; H.w = 1; H.tuck = 0; H.rideSim = (this.C.engine?.simTime ?? 0) - back; H.rideT = r.T; H.rideL = r.L;
    this.P.rideState = 'riding';
    return true;
  }

  /** A staging's undo: whatever she holds is let go at once; a basket ride is wiped (the cars back on their law). */
  cancel() {
    if (this.h.kind === 'basket') resetRides();
    this._end('cancelled');
  }

  stats_() { return { ...this.stats, hold: { ...this.h }, read: this.lastRead, rideState: this.P?.rideState }; }

  dispose() {
    const I = this.C.interactables;
    for (const e of [...this.entries.winches, ...this.entries.baskets]) I?.unregister?.(e);
    this.entries = { winches: [], baskets: [] };
    this._unGrow?.();
  }
}

export { TURN_CENTS_S };
