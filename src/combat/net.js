/**
 * CALIMA · the Cast Net (Milestone 3 area D; bible §8.1 "Cast Net (spin cast)", §5.2 carry, §13 rule 5, §16; the M3
 * brief §7 rows NT1-NT3, NT5).
 *
 *   Hand Net    from the fishing hut (hour two); opens to 3 m across; fouls a Peg or a Sickle for 5 s; fouls a Sonde's
 *               fans so it sinks; it is NOT spent: it lies where it fell and she takes it back by walking over it.
 *   Basalt Net  the made variant (cord x6, basalt sinkers x8): the same cast; heavier sinkers hold 6.5 s.
 * Carry cap 1 (bible "Carry caps": net 1). The bundle hangs at her lumbar under the pots.
 *
 * THE SPIN CAST (Row 0 of the brief, under the owner's bars). Her left hand takes the gathered bundle from the belt at
 * her back and brings it to her left hip (T, "ready"); it swings the bundle once round in a loop beside her hip, at
 * hip height, the skirt and its sinkers flaring out on the turn (S); out of the loop's low point the arm swings
 * forward and up (F) and the fingers open with the hand in front of her below her chest (R). Underarm: no hand above
 * the shoulder, none behind the head plane, ever. The net leaves gathered and opens in the air to its full round.
 *
 * Rules only up to the live kit (no THREE in the rules): the Node rows (tools/gates/combat/m3/) and the game run this
 * file. A cast net is a fishing net thrown over a thing; it is never laid on the ground ahead of anything.
 */
import { G, castVelocity } from './pots.js';
import { LATE_VARIANTS } from './weapons.js';

/**
 * The nets (bible §8.1). `openR` the open round's radius (m); `holdS` how long a fouled kind is held. `cutProof`: a
 * Sickle's Clearcut does not cut it (a cord net is cut free by the spinning blades: `NetKit.clearcut`). The look:
 * `cord` and `sinker` colours, `metal` and `rough` for the mesh, `mesh` the diamond's spacing in texels (of 64) and
 * `ply` the cord's width, `sinkerR` the sinker's radius (m).
 *   Wire Net (M4 area G-a, weapons.js LATE_VARIANTS.wire): bronze cable x3 from the Dredge's reel: a wider, stiffer mesh
 *   of thin bronze strand with cast bronze sinkers; it holds 8 s and the blades skate off it.
 */
export const NETS = Object.freeze({
  hand: Object.freeze({ id: 'hand', item: 'hand-net', word: 'HAND NET', openR: 1.5, holdS: 5.0, sinkers: 12, cord: '#A8916A', sinker: '#3A3836' }),
  basalt: Object.freeze({ id: 'basalt', item: 'basalt-net', word: 'BASALT NET', openR: 1.5, holdS: 6.5, sinkers: 16, cord: '#9A8462', sinker: '#26272A' }),
  wire: Object.freeze({ id: 'wire', item: 'wire-net', word: 'WIRE NET', openR: 1.5, holdS: LATE_VARIANTS.wire.holdS, cutProof: !!LATE_VARIANTS.wire.cutProof,
    sinkers: 10, cord: '#B0874A', sinker: '#7A5A2E', metal: 0.85, rough: 0.42, mesh: 32, ply: 3, sinkerR: 0.032 }),
});
/** How near a spinning Sickle's hub must stand to a held kind for its Clearcut to reach the net over it (m): the
 *  Clearcut's own reach (sickle-rules.js PACK.clearcutHitM 2.8) less nothing: the blades sweep that round. */
export const CLEARCUT_CUT_M = 2.8;
/** The Clearcut's wind-up before the blades spin (sickle-rules.js SICKLE_RULES.clearcutWindupS). */
export const CLEARCUT_WINDUP_S = 0.6;
export const NET_CAP = 1;

/** The kinds a net fouls (bible §8.1: Pegs and Sickles on the ground; a Sonde's fans in the air). */
export const FOULS = Object.freeze({ peg: 'legs', sickle: 'legs', sonde: 'fans' });

/**
 * The cast's phases (sim seconds):
 *   T take     the left hand to the bundle at her lumbar, and the bundle to her left hip (the "ready": NT2 350-500 ms)
 *   S spin     one turn of the bundle in a loop beside her hip (3/4 of a turn here; F finishes it)
 *   F forward  out of the loop's low point, forward and up; the hip turns into it
 *   R release  the hand in front of her, below her chest
 *   O follow   the arm follows through low and comes back to her side
 */
export const NET_CAST = Object.freeze({
  phases: Object.freeze([['T', 0.42], ['S', 0.34], ['F', 0.16], ['R', 0.0], ['O', 0.32]]),
  readyAt: 0.42,
  releaseAt: 0.92,
  total: 1.24,
  /** the arc's launch angle above level (deg): a flat lob, so the round is open well before it lands */
  angleDeg: 30,
  /** the aimed range (m) */
  minRange: 3, maxRange: 12,
  /** the round opens from gathered (`gatheredR`) to `openR` over this long in the air (s) */
  openS: 0.40, gatheredR: 0.14,
  /** how high above her hand a target in the air can be (a Sonde blown down; m) */
  maxRise: 8,
});

/** The phase of the cast at `t` s: [name, k 0..1]. */
export function netPhase(t, out = ['', 0]) {
  let a = 0;
  for (const [n, d] of NET_CAST.phases) {
    if (t < a + d || d === 0 && t <= a) { out[0] = n; out[1] = d > 0 ? (t - a) / d : 1; return out; }
    a += d;
  }
  out[0] = 'O'; out[1] = 1;
  return out;
}

const ease = (k) => k * k * (3 - 2 * k);

/** The net's radius `t` s after the release (gathered, then open by `openS`). */
export function netRadius(t, net = NETS.hand) {
  const k = Math.max(0, Math.min(1, t / NET_CAST.openS));
  return NET_CAST.gatheredR + (net.openR - NET_CAST.gatheredR) * ease(k);
}

/** The launch velocity from `from` to land on `to` (pots.js's solve at the net's own angle). */
export function netVelocity(from, to, out) {
  const d = Math.hypot(to.x - from.x, to.z - from.z), dy = to.y - from.y;
  // (a target above her hand, a Sonde: the angle rises until the arc passes over it)
  const ang = dy > 0.5 ? Math.min(72, NET_CAST.angleDeg + Math.atan2(dy, Math.max(1, d)) * 180 / Math.PI * 1.2) : NET_CAST.angleDeg;
  return castVelocity(from, to, out, ang);
}

/** The aimed point clamped to the cast's range from `from` (ground). */
export function clampNetAim(from, to, groundY, out = { x: 0, y: 0, z: 0 }) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1e-6;
  const k = Math.max(NET_CAST.minRange, Math.min(NET_CAST.maxRange, d)) / d;
  out.x = from.x + dx * k; out.z = from.z + dz * k; out.y = groundY(out.x, out.z);
  return out;
}

/**
 * Does a net that came down with its centre at `at` and radius `r` foul machine `m` (kind, position, bodyRadius)?
 * A Peg or a Sickle is fouled when its body's centre is under the round (the rim may fall on its far side): the
 * horizontal distance <= r + 0.35 of its body radius. Anything else (a Plumb, a Gauge, a large kind) shrugs it off.
 */
export function foulsOnLanding(m, at, r) {
  if (!m || m.alive === false || m._disposed || FOULS[m.kind] !== 'legs') return false;
  const p = m.position; if (!p) return false;
  const d = Math.hypot(p.x - at.x, p.z - at.z);
  return d <= r + 0.35 * (m.bodyRadius ?? 0.5);
}

/** Does the net in the air at (x, y, z) with radius `r` meet a Sonde's fans at (sx, sy, sz)? (within r, 0.8 m up or down) */
export function meetsFans(x, y, z, r, sx, sy, sz) {
  return Math.hypot(sx - x, sz - z) <= r + 0.6 && Math.abs(sy - y) <= 0.8;
}

/**
 * One net's flight from `from` at velocity `v` (no drag: it is aimed to land on the point) over `groundY`, stepped at
 * `dt` until it lands. Returns { x, y, z, t, r } at the landing, or null. `onStep(x, y, z, r, t)` may return true to
 * stop it in the air (it met a Sonde).
 */
export function flyNet(from, v, groundY, net = NETS.hand, dt = 1 / 60, maxS = 4, onStep = null) {
  let x = from.x, y = from.y, z = from.z, vy = v.y;
  for (let t = 0; t < maxS; t += dt) {
    const nx = x + v.x * dt, nz = z + v.z * dt, ny = y + vy * dt - 0.5 * G * dt * dt;
    vy -= G * dt;
    const g = groundY(nx, nz);
    if (ny <= g) {
      const g0 = groundY(x, z), a = (y - g0) / Math.max(1e-6, (y - g0) - (ny - g));
      const tl = t + dt * a;
      return { x: x + (nx - x) * a, y: g, z: z + (nz - z) * a, t: tl, r: netRadius(tl, net) };
    }
    x = nx; y = ny; z = nz;
    if (onStep && onStep(x, y, z, netRadius(t + dt, net), t + dt)) return { x, y, z, t: t + dt, r: netRadius(t + dt, net), air: true };
  }
  return null;
}

/* =====================================================================================================================
 * THE LIVE KIT. `ctx.combat.net` (ensureNet):
 *   net.grant('hand')          the Hand Net from the fishing hut (or the made Basalt Net); cap 1
 *   net.cast(aim)              F with the net selected (the pot wheel's last place): start the cast at the aimed point
 *   net.release(handWorld)     the animator's net layer at the release step (the hand's world point)
 *   net.step(dt)               sim time: the cast's clock, the net in the air, the holds, the take-back
 *   net.pin()                  after the machines' update: a fouled kind stays where the net caught it
 *   net.casting                { t, aim, released } while a cast runs (the layer reads it)
 *   net.count, net.lying       carried (0 or 1); the net on the ground, waiting to be taken back
 * ===================================================================================================================== */
import * as THREE from 'three';
import { SOCKETS } from '../hero/sockets.js';

/** Taking it back: she walks within this of the net's centre (m). */
export const RECOVER_M = 1.1;

const _hp = new THREE.Vector3();

export class NetKit {
  constructor(ctx) {
    this.ctx = ctx;
    this.kind = 'hand';
    this.count = 0;
    this.owned = false;
    this.casting = null;
    this.flying = null;     // { x, y, z, vx, vy, vz, t, aim, from, r }
    this.lying = null;      // { x, y, z, r, on: machine | null }
    this.holds = [];        // { m, x, z, left, saved }
    this.casts = 0; this.landed = []; this.fouled = [];
    this.view = null;
    this.onLand = null;
    /** (M4 area G-a) Clearcuts on their way to the net: { m, at } (sim s left until the blades spin); what each did */
    this.spins = []; this.cuts = [];
    this._onSpin = (e) => { if (e?.machine) this.clearcut(e.machine); };
    try { ctx.events?.on?.('sickle-clearcut', this._onSpin); } catch { /* no bus */ }
  }

  /**
   * (M4 area G-a) A Sickle began a Clearcut (its 'sickle-clearcut' event). When its blades spin (after the wind-up), a
   * cord net holding a kind within CLEARCUT_CUT_M of its hub is cut: that hold ends there and the kind walks out. The
   * Wire Net (`cutProof`) is not cut: the hold runs on. `delay` the wind-up left (s; a Node row may pass 0).
   */
  clearcut(m, delay = CLEARCUT_WINDUP_S) {
    if (!m || !this.holds.length) return false;
    this.spins.push({ m, left: delay });
    return true;
  }

  _spin(S) {
    const m = S.m, P = m?.position, B = m?.brain;
    const x = B && typeof B.x === 'number' ? B.x : P?.x, z = B && typeof B.z === 'number' ? B.z : P?.z;
    if (x == null || m.alive === false || m._disposed) return;
    for (let i = this.holds.length - 1; i >= 0; i--) {
      const H = this.holds[i];
      if (Math.hypot(H.x - x, H.z - z) > CLEARCUT_CUT_M) continue;
      const rec = { kind: this.kind, held: H.m?.kind ?? null, by: m.kind ?? 'sickle', self: H.m === m, cut: !this.def.cutProof, leftS: +H.left.toFixed(2) };
      this.cuts.push(rec); if (this.cuts.length > 16) this.cuts.shift();
      if (rec.cut) { this._free(i); this.ctx.events?.emit?.('net-cut', rec); }
      else this.ctx.events?.emit?.('net-held', rec);
    }
  }

  get def() { return NETS[this.kind] ?? NETS.hand; }

  /** The Hand Net (or the made Basalt Net) into the pouch; returns how many went in (0 or 1). */
  grant(kind = 'hand') {
    if (NETS[kind]) this.kind = kind;
    this.owned = true;
    if (this.count >= NET_CAP) return 0;
    this.count = NET_CAP;
    return 1;
  }

  phase(out = ['', 0]) { if (!this.casting) { out[0] = ''; out[1] = 0; return out; } return netPhase(this.casting.t, out); }

  /** F with the net selected: start a cast at the aimed point (world). */
  cast(aim) {
    if (this.casting || this.flying || !(this.count > 0)) return false;
    if (this.ctx.combat?.pots?.casting) return false;
    this.casting = { t: 0, released: false, aim: { x: aim.x, y: aim.y, z: aim.z } };
    this.casts++;
    return true;
  }

  cancel() { this.casting = null; this.view?.setHeld(null); }

  /** The animator's release: the net leaves the hand at `hand` (world) for the aimed point. */
  release(hand) {
    const c = this.casting;
    if (!c || c.released) return false;
    c.released = true;
    if (!(this.count > 0)) return false;
    const v = netVelocity(hand, c.aim, { x: 0, y: 0, z: 0 });
    if (!v) return false;
    this.count--;
    this.flying = { x: hand.x, y: hand.y, z: hand.z, vx: v.x, vy: v.y, vz: v.z, t: 0, aim: { ...c.aim }, from: { x: hand.x, y: hand.y, z: hand.z }, r: NET_CAST.gatheredR };
    this.view?.setHeld(null);
    // the wheel moves off the net it has just thrown
    const belt = this.ctx.combat?.pots?.belt;
    if (belt?.selected === 'net' && !(this.count > 0)) belt.cycle(1);
    this.ctx.events?.emit?.('net-cast', { kind: this.kind, aim: { ...c.aim } });
    return true;
  }

  step(dt) {
    if (!(dt > 0)) return;
    const ctx = this.ctx;
    if (!this.view && this.owned && ctx.scene && typeof window !== 'undefined') this.view = new NetView(ctx, this);
    const c = this.casting;
    if (c) {
      c.t += dt;
      // (no animator released it: the net leaves from in front of her hip, so a cast is never lost)
      if (!c.released && c.t >= NET_CAST.releaseAt + 2 / 60) {
        const p = ctx.player?.position;
        if (p) { const h = ctx.player.heading || 0; _hp.set(p.x + Math.sin(h) * 0.38, p.y + 0.95, p.z + Math.cos(h) * 0.38); this.release(_hp); }
        else c.released = true;
      }
      if (c.t >= NET_CAST.total) this.casting = null;
    }
    const f = this.flying;
    if (f) {
      const gy = (x, z) => ctx.terrain?.getHeight?.(x, z) ?? 0;
      const nx = f.x + f.vx * dt, nz = f.z + f.vz * dt, ny = f.y + f.vy * dt - 0.5 * G * dt * dt;
      f.vy -= G * dt; f.t += dt; f.r = netRadius(f.t, this.def);
      // a Sonde's fans in the round's path
      const sonde = this._sondeMet(nx, ny, nz, f.r);
      const g = gy(nx, nz);
      if (sonde) { this.flying = null; this._foulFans(sonde, { x: nx, y: ny, z: nz }, f); }
      else if (ny <= g || f.t > 4) { this.flying = null; this._land({ x: nx, y: g, z: nz }, f); }
      else { f.x = nx; f.y = ny; f.z = nz; }
    }
    for (let i = this.spins.length - 1; i >= 0; i--) {
      const S = this.spins[i];
      S.left -= dt;
      if (S.left <= 0) { this.spins.splice(i, 1); this._spin(S); }
    }
    for (let i = this.holds.length - 1; i >= 0; i--) {
      const H = this.holds[i];
      H.left = Math.max(0, H.left - dt);
      const m = H.m;
      if (H.left <= 0 || !m || m.alive === false || m._disposed) this._free(i);
    }
    // the Hand Net picked up at the fishing hut (the satchel's 'hand-net'): it goes into the pouch
    if (!this.owned && ctx.inventory?.count?.('hand-net') > 0) this.grant('hand');
    // take it back: she walks over it (not while it holds something)
    const L = this.lying, P = ctx.player?.position;
    if (L && !L.on && P && Math.hypot(P.x - L.x, P.z - L.z) <= RECOVER_M && this.count < NET_CAP) {
      this.lying = null; this.count = NET_CAP;
      ctx.events?.emit?.('net-recovered', { kind: this.kind });
    }
    this.view?.step(dt);
  }

  /** After the machines' update: each fouled kind stays where the net caught it. */
  pin() {
    for (const H of this.holds) {
      const m = H.m;
      if (!m || m._disposed) continue;
      if (m.position) { m.position.x = H.x; m.position.z = H.z; }
      const B = m.brain;
      if (B && typeof B.x === 'number' && FOULS[m.kind] === 'legs') { B.x = H.x; B.z = H.z; if (B.move) { B.move = null; B.phase = null; } }
      if (m.sc && typeof m.sc._speed === 'number') m.sc._speed = 0;
    }
    if (this.lying?.on && this.lying.on.position) { this.lying.x = this.lying.on.position.x; this.lying.z = this.lying.on.position.z; }
  }

  _sondeMet(x, y, z, r) {
    const list = this.ctx.machines?.list;
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m || m.kind !== 'sonde' || m._disposed) continue;
      const B = m.rules ?? m.brain;
      if (!B || !B.flying || B.fouled) continue;
      if (meetsFans(x, y, z, r, B.x, B.y, B.z)) return m;
    }
    return null;
  }

  _foulFans(m, at, f) {
    const B = m.rules ?? m.brain;
    const gy = this.ctx.terrain?.getHeight?.(B.x, B.z) ?? 0;
    try { B.foulFans(gy); } catch { /* the kind's own rule */ }
    const rec = { kind: 'sonde', fouled: 'fans', at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2) }, flightS: +f.t.toFixed(3) };
    this.fouled.push(rec);
    // the net goes down with it: it lies under the Sonde once it is on the ground
    this.lying = { x: B.x, y: gy, z: B.z, r: this.def.openR, on: null, sonde: m };
    this.view?.lie(this.lying);
    this.ctx.events?.emit?.('net-fouled', rec);
  }

  _land(at, f) {
    const r = this.def.openR;
    const miss = Math.hypot(at.x - f.aim.x, at.z - f.aim.z);
    const caught = [];
    const list = this.ctx.machines?.list ?? [];
    for (let i = 0; i < list.length; i++) if (foulsOnLanding(list[i], at, r)) caught.push(list[i]);
    const rec = { kind: this.kind, at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2) }, aim: f.aim, missM: +miss.toFixed(3),
      range: +Math.hypot(at.x - f.from.x, at.z - f.from.z).toFixed(2), flightS: +f.t.toFixed(3), r: +f.r.toFixed(3), caught: caught.map((m) => m.kind) };
    this.landed.push(rec); if (this.landed.length > 16) this.landed.shift();
    for (const m of caught) this._hold(m);
    this.lying = { x: at.x, y: at.y, z: at.z, r, on: caught[0] ?? null, all: caught };
    this.view?.lie(this.lying);
    try { this.onLand?.(rec); } catch { /* none */ }
    this.ctx.events?.emit?.('net-landed', rec);
  }

  /** Foul `m`: it stops where it stands, its attack broken off, for the net's hold. */
  _hold(m) {
    const saved = { walk: m.walkSpeed, run: m.runSpeed, range: m.attackRange, think: Object.prototype.hasOwnProperty.call(m, '_think') ? m._think : undefined };
    if (typeof m.walkSpeed === 'number') m.walkSpeed = 0;
    if (typeof m.runSpeed === 'number') m.runSpeed = 0;
    if (typeof m.attackRange === 'number') m.attackRange = 0;
    try { m._cancelAttack?.(); } catch { /* none */ }
    // a kind whose own brain moves it (the Sickle's pack) stops thinking while it is held
    if (typeof m._think === 'function') m._think = function () { if (this.sc && typeof this.sc._speed === 'number') this.sc._speed = 0; };
    m.netHeldT = this.def.holdS;
    this.holds.push({ m, x: m.position.x, z: m.position.z, left: this.def.holdS, saved });
    try { m.onNet?.('fouled', this.def.holdS); } catch { /* the kind's own answer */ }
    const rec = { kind: m.kind, fouled: 'legs', holdS: this.def.holdS };
    this.fouled.push(rec);
    this.ctx.events?.emit?.('net-fouled', rec);
  }

  /** The hold ends: the kind walks out of it, the net drops at its feet. */
  _free(i) {
    const H = this.holds[i], m = H.m, s = H.saved;
    this.holds.splice(i, 1);
    if (m && !m._disposed) {
      if (s.walk != null) m.walkSpeed = s.walk;
      if (s.run != null) m.runSpeed = s.run;
      if (s.range != null) m.attackRange = s.range;
      if (s.think === undefined) delete m._think; else m._think = s.think;
      m.netHeldT = 0;
      try { m.onNet?.('free', 0); } catch { /* none */ }
    }
    if (this.lying && (this.lying.on === m || this.lying.all?.includes(m))) {
      if (this.lying.all) this.lying.all = this.lying.all.filter((q) => q !== m);
      if (!this.lying.all?.length || this.lying.on === m) {
        this.lying.on = this.lying.all?.[0] ?? null;
        if (!this.lying.on) { this.lying.y = this.ctx.terrain?.getHeight?.(this.lying.x, this.lying.z) ?? this.lying.y; this.view?.lie(this.lying); }
      }
    }
    this.ctx.events?.emit?.('net-free', { kind: m?.kind ?? null });
  }

  /** Is `m` held by the net now? */
  holding(m) { return this.holds.some((H) => H.m === m); }

  dispose() {
    try { this.ctx.events?.off?.('sickle-clearcut', this._onSpin); } catch { /* no bus */ }
    this.spins.length = 0;
    for (let i = this.holds.length - 1; i >= 0; i--) this._free(i);
    this.view?.dispose(); this.view = null;
  }

  /** (M4 area G-a) Carry another net of the family (a made one: the Wire Net). Its look is made again on the next step. */
  setKind(kind) {
    if (!NETS[kind] || kind === this.kind) return false;
    this.kind = kind;
    if (this.view && !this.casting && !this.flying && !this.lying) { this.view.dispose(); this.view = null; }
    return true;
  }
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE NET'S LOOK (0 bytes shipped: made in code). A gathered bundle of cord with its sinkers in a ring at the foot (on
 * her belt and in her hand); in the air and on the ground a round of knotted mesh (a diamond mesh in a small texture
 * made here) with its ring of basalt sinkers, flat and open in the air, draped over what it caught, flat on the ground.
 * ------------------------------------------------------------------------------------------------------------------- */
const MESH_TEX = 64;
function meshTexture(def = null) {
  const N = MESH_TEX, d = new Uint8Array(N * N * 4);
  // (M4 area G-a: a net's own spacing and ply, NETS `mesh` / `ply`; the cord nets keep 16 and 2)
  const M = def?.mesh ?? 16, W = def?.ply ?? 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // a diamond mesh: two families of diagonal cords, 2 texels thick, a knot where they cross
    const a = (x + y) % M, b = (x - y + 64 * M) % M;
    const cord = a < W || b < W;
    const i = (y * N + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = cord ? 255 : 0;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** The round of net as a unit disc (radius 1) whose rings can be lifted into a canopy or a drape (`shape`). */
function roundGeometry() {
  const g = new THREE.CircleGeometry(1, 40, 0, Math.PI * 2);
  // more rings than CircleGeometry gives: a ring geometry stack, so the drape can bend
  const rings = 8, segs = 40, pos = [], uv = [], idx = [];
  pos.push(0, 0, 0); uv.push(0.5, 0.5);
  for (let r = 1; r <= rings; r++) {
    const rho = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pos.push(Math.cos(a) * rho, 0, Math.sin(a) * rho);
      uv.push(0.5 + 0.5 * Math.cos(a) * rho, 0.5 + 0.5 * Math.sin(a) * rho);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * segs, a1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      idx.push(a0 + s, a0 + s1, a1 + s, a0 + s1, a1 + s1, a1 + s);
    }
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  out.computeVertexNormals();
  out.userData.rho = Float32Array.from({ length: pos.length / 3 }, (_, i) => Math.hypot(pos[i * 3], pos[i * 3 + 2]));
  return out;
}

/** The gathered bundle (0.30 m, the throat at the top where the hand holds it, the sinkers' ring at the foot). */
function bundleGeometry(def) {
  if (def.mesh) return wireBundleGeometry(def);
  const prof = [[0.0, -0.17], [0.030, -0.165], [0.058, -0.15], [0.062, -0.13], [0.050, -0.10], [0.040, -0.05], [0.028, 0.0], [0.016, 0.05], [0.010, 0.08], [0.014, 0.10], [0.0, 0.105]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 10);
  const cord = new THREE.Color(def.cord), sink = new THREE.Color(def.sinker), dark = cord.clone().multiplyScalar(0.72);
  const P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i));
    // the sinkers' band at the foot; the gathered cord in loose folds above (a darker fold every few degrees)
    const k = y < -0.125 ? sink : (Math.sin(a * 7 + y * 40) > 0.55 ? dark : cord);
    c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/**
 * The Wire Net gathered (M4 area G-a fix round; the judge: "the bundle reads as a brass funnel or bell, not a net"). The
 * same size and hand place as the cord bundle, but read as netting: deep uneven folds hanging from the throat, the
 * bronze strand's diamond mesh in the vertex colour (bright strand, dark gap), the cast sinkers a lumpy ring of beads
 * at the foot, and a ragged hem. Deterministic (no Math.random): the folds are sines of the angle and the height.
 */
function wireBundleGeometry(def) {
  const prof = [[0.0, -0.175], [0.034, -0.17], [0.064, -0.155], [0.070, -0.135], [0.062, -0.115], [0.056, -0.09], [0.048, -0.06], [0.040, -0.03],
    [0.031, 0.0], [0.022, 0.03], [0.015, 0.06], [0.011, 0.08], [0.015, 0.098], [0.0, 0.106]];
  // more rows than the profile gives, so the mesh pattern and the folds have vertices to sit on
  const fine = [];
  for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 3; k++) { const f = k / 3, a = prof[i], b = prof[i + 1]; fine.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  fine.push(prof[prof.length - 1]);
  const g = new THREE.LatheGeometry(fine.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const strand = new THREE.Color(def.cord), gap = strand.clone().multiplyScalar(0.28), sink = new THREE.Color(def.sinker), hi = strand.clone().lerp(new THREE.Color('#F2DDA8'), 0.35);
  const P = g.attributes.position, c = new Float32Array(P.count * 3);
  const fr = (x) => x - Math.floor(x);
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const r0 = Math.hypot(x, z), a = Math.atan2(z, x);
    // the folds: five deep, uneven, deepest at the belly, none at the throat (the hand closes it)
    const belly = Math.max(0, Math.min(1, (0.07 - y) / 0.16));
    let k = 1 + belly * (0.2 * Math.sin(a * 5 + 0.7) + 0.09 * Math.sin(a * 11 + y * 37) + 0.05 * Math.sin(a * 3 - y * 19));
    // the sinkers: ten cast beads at the foot, a lumpy ring
    const foot = y < -0.12;
    if (foot) k *= 1 + 0.22 * Math.max(0, Math.cos(a * (def.sinkers ?? 10)));
    // a ragged hem: the foot's lowest rows hang unevenly
    if (y < -0.16 && r0 > 0.01) y -= 0.012 * (0.5 + 0.5 * Math.sin(a * 7 + 1.3));
    P.setXYZ(i, x * k, y, z * k);
    // the diamond mesh: two families of strands round the bundle, a bright strand and a dark gap; a sheen on the folds' crests
    const u = (a / (Math.PI * 2)) * 30, v = y * 120;
    const d1 = fr((u + v) * 0.5), d2 = fr((u - v) * 0.5);
    const on = d1 < 0.22 || d2 < 0.22;
    const crest = Math.sin(a * 5 + 0.7) > 0.6 && belly > 0.3;
    const col = foot ? sink : on ? (crest ? hi : strand) : gap;
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _e = new THREE.Euler();
const _lq = new THREE.Quaternion(), _lp = new THREE.Vector3();

/**
 * Place `m` (a child of her model) in her hand: `p`, `q` the hand bone's character-space place and turn, `sc` the
 * model's scale; the prop sits `y`/`z` m along the hand's +Y and +Z, turned `rx` about the hand's X, scaled `sxz`
 * across and `sy` along. Exported for the held pot (pots.js), which had the same trouble.
 */
export function placeInHand(m, p, q, sc, y, z, rx, sxz = 1, sy = 1) {
  _lp.set(0, y, z).applyQuaternion(q);
  m.position.copy(p).add(_lp).multiplyScalar(1 / sc);
  m.quaternion.copy(q).multiply(_lq.setFromAxisAngle(_X, rx));
  m.scale.set(sxz / sc, sy / sc, sxz / sc);
}
const _X = new THREE.Vector3(1, 0, 0);

/**
 * The world's look for a prop made in code: its materials registered with the environment (the fog and the shadow
 * cascades, as every material in the scene and every clone on her are), each kind with a program of its own.
 *
 * (M3 area D, wave 10. The held net and the held pot drew nothing in any frame from ef1e26c to 1124ce1: three drew them,
 * 24 of 24 renders, at the right place on screen, but they changed no pixel. The isolation draws at 007be7a found the
 * material: the held bundle's own geometry with a belt pot's material (her registered fade clone) changed 326 pixels,
 * and a belt pot with the held mesh's own material changed 0. The plain, unregistered vertex-colour material had been
 * handed a program another material compiled ("r5-tuff", the red crater's tuff) and drew nothing on her.)
 */
export function registerLook(ctx, mats, key) {
  for (const m of mats) {
    if (!m) continue;
    const k = `${key}|${m.type}|${m.vertexColors ? 'vc' : ''}|${m.map ? 'map' : ''}`;
    m.customProgramCacheKey = () => k;
    ctx.environment?.registerMaterial?.(m);
    m.needsUpdate = true;
  }
}

export class NetView {
  constructor(ctx, kit) {
    this.ctx = ctx; this.kit = kit;
    const def = kit.def;
    this.tex = meshTexture(def);
    const metal = def.metal ?? 0, rough = def.rough ?? 0.95;
    this.bundleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: def.metal ? rough + 0.1 : 0.95, metalness: metal * 0.8 });
    this.bundleGeo = bundleGeometry(def);
    this.held = new THREE.Mesh(this.bundleGeo, this.bundleMat); this.held.name = 'held-net'; this.held.visible = false; this.held.castShadow = true;
    this.belt = new THREE.Mesh(this.bundleGeo, this.bundleMat); this.belt.name = 'belt-net'; this.belt.visible = false; this.belt.castShadow = true;
    this.roundGeo = roundGeometry();
    const tex = this.tex.clone(); tex.needsUpdate = true; tex.repeat.set(7, 7);
    this.roundTex = tex;
    // (64 / 16 texels a diamond at repeat 7; a wider mesh repeats less so its diamond stays as big on the ground as it is drawn)
    tex.repeat.setScalar(7 * 16 / (def.mesh ?? 16));
    this.roundMat = new THREE.MeshStandardMaterial({ color: def.cord, map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: rough, metalness: metal });
    this.round = new THREE.Mesh(this.roundGeo, this.roundMat); this.round.name = 'cast-net'; this.round.visible = false; this.round.castShadow = true;
    this.base = Float32Array.from(this.roundGeo.attributes.position.array);
    const N = def.sinkers;
    this.sinkers = new THREE.InstancedMesh(new THREE.SphereGeometry(def.sinkerR ?? 0.026, 6, 4), new THREE.MeshStandardMaterial({ color: def.sinker, roughness: def.metal ? 0.38 : 0.8, metalness: def.metal ? 0.9 : 0 }), N);
    this.sinkers.name = 'cast-net-sinkers'; this.sinkers.visible = false; this.sinkers.castShadow = true; this.sinkers.frustumCulled = false;
    ctx.scene?.add(this.round); ctx.scene?.add(this.sinkers);
    registerLook(ctx, [this.bundleMat, this.roundMat, this.sinkers.material], 'cal-net');
    this.shape = { x: 0, y: 0, z: 0, r: 1, lift: 0, top: 0, yaw: 0, flare: 0 };
    this.age = 0;
  }

  /**
   * The bundle in her hand or not: `p` and `q` the hand bone's place and turn in her character space (the animator's
   * `_charOf` / `_liveW`), `parent` her model, `sc` its scale; `spin` 0..1 lets the skirt flare out on the turn.
   * (At ef1e26c the bundle was parented to the hand bone, at c4365c9 placed in the scene from the bone's world matrix:
   * neither drew in the studio frames, an empty fist each time. It now hangs under her model as the belt pots do.)
   */
  setHeld(on, parent = null, p = null, q = null, sc = 1, spin = 0) {
    const m = this.held;
    if (!on || !parent || !p || !q) { m.visible = false; return; }
    if (m.parent !== parent) parent.add(m);
    placeInHand(m, p, q, sc, 0.075 + (SOCKETS.heldNet.grip?.p?.[1] ?? 0.075), 0.02, Math.PI, 1 + 0.9 * spin, 1 - 0.25 * spin);
    m.visible = true;
  }

  /** The bundle on her belt (`parent` her model; `p` the char-space point; `sc` the model's scale). */
  setBelt(on, parent = null, p = null, sc = 1) {
    const m = this.belt;
    if (!on || !parent) { m.visible = false; return; }
    if (m.parent !== parent) parent.add(m);
    m.position.copy(p).multiplyScalar(1 / sc);
    m.scale.setScalar(1 / sc);
    m.rotation.set(0.12, 0, -0.1);
    m.visible = true;
  }

  /** It lies (on the ground, or over what it caught). */
  lie(L) { this.age = 0; this._lieRec = L; }

  step(dt) {
    this.age += dt;
    const K = this.kit, f = K.flying, L = K.lying, S = this.shape;
    if (f) {
      // in the air: open and flat, the rim's sinkers a little below the middle (they lead), turning slowly
      const sp = Math.hypot(f.vx, f.vz) || 1;
      S.x = f.x; S.y = f.y; S.z = f.z; S.r = f.r; S.lift = 0.18 * f.r; S.top = 0; S.yaw += dt * 2.2;
      S.tilt = Math.atan2(-f.vy, sp) * 0.35; S.heading = Math.atan2(f.vx, f.vz);
      this._draw(true);
    } else if (L) {
      const m = L.on;
      S.x = L.x; S.z = L.z; S.r = L.r; S.tilt = 0;
      if (m && !m._disposed) {
        // draped over it: the round's middle on its back, the rim on the ground round it
        const h = m.height ?? m.constructor?.height ?? (m.kind === 'peg' ? 0.9 : 1.6);
        S.y = L.y; S.top = Math.min(1.9, h * 0.9); S.lift = 0;
      } else if (L.sonde && !L.sonde._disposed) {
        const B = L.sonde.rules ?? L.sonde.brain;
        S.x = B.x; S.z = B.z; S.y = B.y - 1.2; S.top = 0.9; S.lift = 0; L.x = B.x; L.z = B.z;
        if (!B.flying) { L.sonde = null; L.y = this.ctx.terrain?.getHeight?.(L.x, L.z) ?? B.y; }
      } else {
        S.y = L.y; S.top = 0.06; S.lift = 0;
      }
      this._draw(false);
    } else {
      this.round.visible = false; this.sinkers.visible = false;
    }
  }

  _draw(air) {
    const S = this.shape, g = this.roundGeo, P = g.attributes.position, A = P.array, B = this.base, rho = g.userData.rho;
    const T = this.ctx.terrain;
    // vertices: radius S.r; in the air a shallow canopy (middle up by `lift`, rim down); draped: a dome of height `top`
    // that falls to the ground at the rim (the ground read under each ring, so it lies on a slope)
    for (let i = 0; i < P.count; i++) {
      const x = B[i * 3] * S.r, z = B[i * 3 + 2] * S.r, q = rho[i];
      let y;
      if (air) y = S.lift * (1 - q * q) - 0.06 * S.r * q * q;
      else {
        const gy = T?.getHeight ? T.getHeight(S.x + x, S.z + z) - S.y : 0;
        const dome = S.top * Math.max(0, 1 - q * q * 1.15);
        y = Math.max(gy + 0.03, dome + gy * q) + 0.02 * Math.sin(i * 1.7);
      }
      A[i * 3] = x; A[i * 3 + 1] = y; A[i * 3 + 2] = z;
    }
    P.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = this.round;
    m.position.set(S.x, S.y, S.z);
    m.rotation.set(air ? S.tilt : 0, (air ? S.heading : 0) + S.yaw * (air ? 1 : 0), 0, 'YXZ');
    m.visible = true;
    // the sinkers on the rim
    const N = this.sinkers.count;
    m.updateMatrixWorld(true);
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const lx = Math.cos(a) * S.r, lz = Math.sin(a) * S.r;
      let ly;
      if (air) ly = -0.06 * S.r - 0.03;
      else ly = (T?.getHeight ? T.getHeight(S.x + lx, S.z + lz) - S.y : 0) + 0.03;
      _p3.set(lx, ly, lz).applyMatrix4(m.matrixWorld);
      _m4.compose(_p3, _q.identity(), _s3.set(1, 1, 1));
      this.sinkers.setMatrixAt(k, _m4);
    }
    this.sinkers.instanceMatrix.needsUpdate = true;
    this.sinkers.visible = true;
  }

  dispose() {
    for (const o of [this.held, this.belt, this.round, this.sinkers]) o.removeFromParent();
    this.bundleGeo.dispose(); this.roundGeo.dispose(); this.sinkers.geometry.dispose(); this.sinkers.material.dispose();
    this.bundleMat.dispose(); this.roundMat.dispose(); this.tex.dispose(); this.roundTex.dispose();
  }
}

/**
 * (M4 wave 0, late shaders) THE NET'S SHADERS ARE BUILT BEHIND THE LOADING SHEET. The net's look is made the first step
 * she owns it (NetKit.step), so taking it at the fishing hut built the belt bundle's shader in play: one 50.7-52.0 ms frame
 * in hour two's leg 5 at e1433ad8 (`Scene/player/belt-net`, first use 36.1 ms). Here a warm pass (engine.addWarmPass)
 * makes a look of its own that is never shown in play and never disposed, so its shaders stay built: the bundle with its
 * registered material (what the belt and the hand draw first) and with her fade clone of it (player._collectMaterials,
 * as the kite's and the pots' warm-ups do: what they draw from her next scan on), the open round and its sinkers. Each is
 * a warm extra: built and drawn once with the scene under the sheet, the shadow pass's depth shaders too.
 */
export function warmNetLook(ctx) {
  const E = ctx?.engine;
  if (!E?.addWarmPass || !E.addWarmExtra || ctx.__netWarm) return false;
  ctx.__netWarm = { pass: true, extras: 0 };
  E.addWarmPass(() => {
    const W = ctx.__netWarm, P = ctx.player;
    if (W.extras || !P?.model || typeof window === 'undefined') return;
    const v = new NetView({ ...ctx, scene: null }, { def: NETS.hand });
    // her fade clone of the bundle's material, made and registered as her next scan would make it
    const fade = new THREE.Mesh(v.bundleGeo, v.bundleMat);
    P.model.add(fade);
    try { P._collectMaterials?.(); } finally { P.model.remove(fade); }
    const meshes = [v.held, fade, v.round, v.sinkers];
    fade.name = 'warm-net-fade'; v.held.name = 'warm-net'; v.round.name = 'warm-net-round'; v.sinkers.name = 'warm-net-sinkers';
    for (const m of meshes) { m.visible = true; m.castShadow = true; m.frustumCulled = false; m.userData.warmNearCamera = true; E.addWarmExtra(m); }
    W.extras = meshes.length;
    W.fadeKey = fade.material !== v.bundleMat;
  });
  return true;
}

/** The one net kit of this game, as ctx.combat.net; the pot wheel carries it as its last place. */
export function ensureNet(ctx) {
  const host = ctx.combat || ctx;
  if (!host.net) { host.net = new NetKit(ctx); warmNetLook(ctx); }
  const pots = host.pots;
  if (pots?.belt && !pots.belt.net) pots.belt.net = host.net;
  return host.net;
}
