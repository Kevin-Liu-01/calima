import { reseat } from '../../lib/kindkit.js';
import { DAVIT_CUES } from './cues.js';

/**
 * THE DAVIT'S RULES (M3 wave 1, area C; bible §7.4 #7; row IK6 of the M3 brief). Simulation time, no scene: the Node
 * rows (tools/gates/instruments/m3/davit.test.mjs) and the live kind run the same code. Numbers marked * are starting
 * values.
 *
 * THE REPAIR. It walks to the nearest Instrument with a hit part `off`, and once within `reachM` of it re-seats that
 * part from its rack in `reseatS` (4.0 s), through the hit-parts seam's `reseat(part)` (src/instruments/lib/kindkit.js:
 * `off` -> `sealed`). Each repair takes one plate off the rack. Moving out of reach starts the 4 s over.
 * THE RACK. Three plates, countable; one fewer per repair and per plate shot off. No plate, no repair.
 * THE WINCH DRUM. Its weak point: Pried (`off`), it makes no more repairs.
 * THE FOLLOW. With no repair to make it keeps `followM` (about 20 m) behind a large kind (behind its heading): the nearest
 * one when it starts, and that one for as long as it lives (`leadId`; wave 4: "the nearest" changed hands as two Kilns
 * walked). `world.way(at, lead)` (./follow.js at the Yards) gives the next point to walk to where the ground has edges
 * and things on it; without it, it walks straight at the point behind.
 */

export const DAVIT_RULES = Object.freeze({
  reseatS: 4.0,                 // IK6: 4.0 s +-0.3
  reachM: 3.5,                  // * the crane arms' reach from its centre
  plates: 3,
  walk: 1.9,                    // * m/s
  followM: 20, followTolM: 3,   // IK6: about 20 m behind a large kind
  wayS: 0.5,                    // * how often its way round the Yards is found again
  // the Hook Swing (bible §7.4 #7; wave 4): the boom's hook let down and swung across its front by the turning hull
  hook: Object.freeze({ reachM: 3.4, minM: 0.9, windupS: 0.8, strikeS: 0.45, recoverS: 1.0, backRad: 0.70, sweepRad: 1.60, damage: 18, everyS: 4.5 }),   // *
});

/** The parts of an Instrument that are `off` (records of the hit-parts seam), as [name, record] pairs. */
const offParts = (inst) => Object.entries(inst?.parts || {}).filter(([, p]) => p && p.state === 'off');

export class DavitBrain {
  constructor({ x = 0, z = 0, heading = 0 } = {}) {
    this.x = x; this.z = z; this.heading = heading;
    this.plates = DAVIT_RULES.plates;
    this.winch = { state: 'sealed', hits: 0 };   // the weak point: Pried -> 'off'
    this.job = null;                             // { inst, name, part, t }
    this.repairs = 0;
    this.leadId = null;                          // the large kind it follows
    this.lead = null;                            // the last step's record of it (the page row reads its distance)
    this._way = null; this._wayT = 0;
    /** 'idle' | 'following' | 'to-repair' | 'reseating' | 'spent' (no plate or the winch Pried) */
    this.state = 'idle';
    this.events = [];
  }

  /** Every event carries its cue id (./cues.js: the Cues seam; IK8), and every state change is an event. */
  _ev(type, p) { this.events.push({ type, ...(p || {}), cue: DAVIT_CUES.event[type] ?? null }); }
  _set(s) { if (s === this.state) return; this.events.push({ type: 'state', from: this.state, to: s, cue: DAVIT_CUES.state[s] ?? null }); this.state = s; }

  /** Can it make a repair now? */
  canRepair() { return this.winch.state !== 'off' && this.plates > 0; }

  /** A plate shot off the rack: one fewer repair. */
  shootPlate() { if (this.plates <= 0) return false; this.plates--; this._ev('plate-off', { left: this.plates }); return true; }

  /** A Pry on the winch drum: no repairs after. */
  pryWinch() { if (this.winch.state === 'off') return false; this.winch.state = 'off'; this.job = null; this._ev('winch-off'); return true; }

  _walkTo(tx, tz, dt, stopAt = 0) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d <= stopAt + 1e-9) return d;
    this.heading = Math.atan2(dx, dz);
    const s = Math.min(DAVIT_RULES.walk * dt, d - stopAt);
    this.x += (dx / d) * s; this.z += (dz / d) * s;
    return d - s;
  }

  /**
   * Sim time. `world.instruments` = [{ id, x, z, heading, large, alive, parts: { name: { state } } }] (the Davit's own
   * record is never in it). Events of the step in `this.events`.
   */
  step(dt, world = {}) {
    this._set(this._step(dt, world));
  }

  _step(dt, world) {
    const R = DAVIT_RULES, list = (world.instruments || []).filter((i) => i && i.alive !== false);
    const J = this.job;
    if (J && (!list.includes(J.inst) || J.part.state !== 'off' || !this.canRepair())) this.job = null;
    if (!this.job && this.canRepair()) {
      let best = null, bd = Infinity;
      for (const inst of list) {
        const off = offParts(inst);
        if (!off.length) continue;
        const d = Math.hypot(inst.x - this.x, inst.z - this.z);
        if (d < bd) { bd = d; best = { inst, name: off[0][0], part: off[0][1], t: 0 }; }
      }
      if (best) { this.job = best; this._ev('repair-start', { kind: best.inst.id, part: best.name }); }
    }
    if (this.job) {
      const j = this.job;
      const left = this._walkTo(j.inst.x, j.inst.z, dt, R.reachM);
      if (left > R.reachM + 1e-6) { j.t = 0; return 'to-repair'; }   // out of reach: the 4 s start over
      j.t += dt;
      if (j.t >= R.reseatS - 1e-9) {
        if (reseat(j.part)) { this.plates--; this.repairs++; this._ev('reseated', { kind: j.inst.id, part: j.name, t: +j.t.toFixed(3), plates: this.plates }); }
        this.job = null;
      }
      return this.job ? 'reseating' : (this.canRepair() ? 'idle' : 'spent');
    }
    // no repair: keep followM behind its large kind
    let lead = list.find((i) => i.large && i.id === this.leadId) || null;
    if (!lead) {
      let ld = Infinity;
      for (const inst of list) { if (!inst.large) continue; const d = Math.hypot(inst.x - this.x, inst.z - this.z); if (d < ld) { ld = d; lead = inst; } }
      this.leadId = lead ? lead.id : null; this._way = null; this._wayT = 0;
    }
    this.lead = lead;
    if (lead) {
      if (typeof world.way === 'function') {
        this._wayT -= dt;
        if (this._wayT <= 0 || !this._way) { this._wayT = R.wayS; this._way = world.way(this, lead); }
        const w = this._way;
        if (w) this._walkTo(w.x, w.z, dt, w.last ? 0.4 : 0);
      } else {
        const h = lead.heading ?? 0;
        this._walkTo(lead.x - Math.sin(h) * R.followM, lead.z - Math.cos(h) * R.followM, dt, 0.5);
      }
      return this.canRepair() ? 'following' : 'spent';
    }
    return this.canRepair() ? 'idle' : 'spent';
  }
}

/**
 * THE HOOK SWING on sim time (wave 4). `start(bearing)` with the bearing to her (yaw 0 faces +z); the wind-up turns the
 * hull back `backRad` off it and lets the hook down, the strike sweeps it `sweepRad` through her bearing, then it
 * recovers. `yaw()` is the hull's turn off `bearing` now; `drop()` how far down the hook is and `out()` how far it has
 * swung out (both 0 to 1). `struck(bearing, d)` is the one hit of a swing: in the strike, inside the reach, as the sweep
 * passes her.
 */
export class DavitHook {
  constructor() { this.phase = null; this.t = 0; this.bearing = 0; this._hit = false; this._last = 0; this.events = []; }
  get busy() { return this.phase !== null; }
  _phase(p) { this.events.push({ type: 'state', from: this.phase ?? 'rest', to: p ?? 'rest', cue: DAVIT_CUES.state[p ?? 'rest'] ?? null }); this.phase = p; this.t = 0; }
  start(bearing) { if (this.phase) return false; this.bearing = bearing; this._hit = false; this._last = 0; this._phase('windup'); return true; }
  cancel() { if (this.phase !== 'windup' && this.phase !== 'strike') return false; this._hit = true; this._from = this.yaw(); this._phase('recover'); return true; }
  yaw() {
    const H = DAVIT_RULES.hook;
    if (this.phase === 'windup') return -H.backRad * smooth(this.t / H.windupS);
    if (this.phase === 'strike') return -H.backRad + H.sweepRad * smooth(this.t / H.strikeS);
    if (this.phase === 'recover') return (this._from ?? H.sweepRad - H.backRad) * (1 - smooth(this.t / H.recoverS));
    return 0;
  }
  drop() { const H = DAVIT_RULES.hook; return this.phase === 'windup' ? smooth(this.t / (H.windupS * 0.8)) : this.phase === 'strike' ? 1 : this.phase === 'recover' ? 1 - smooth(this.t / H.recoverS) : 0; }
  out() { const H = DAVIT_RULES.hook; return this.phase === 'strike' ? smooth(this.t / (H.strikeS * 0.5)) : this.phase === 'recover' ? Math.max(0, 1 - this.t / (H.recoverS * 0.7)) : 0; }
  step(dt) {
    const H = DAVIT_RULES.hook;
    if (!this.phase) return null;
    this._last = this.yaw();
    this.t += dt;
    if (this.phase === 'windup' && this.t >= H.windupS) { this._from = null; this._phase('strike'); return 'strike'; }
    if (this.phase === 'strike' && this.t >= H.strikeS) { this._phase('recover'); return 'recover'; }
    if (this.phase === 'recover' && this.t >= H.recoverS) { this._from = null; this._phase(null); return 'done'; }
    return null;
  }
  /** Did this step's sweep pass a target at `bearing` and `d` metres (body radius `bodyR`)? Once per swing. */
  struck(bearing, d, bodyR = 0.3) {
    const H = DAVIT_RULES.hook;
    if (this._hit || this.phase !== 'strike' || d - bodyR > H.reachM || d + bodyR < H.minM) return false;
    const off = Math.atan2(Math.sin(bearing - this.bearing), Math.cos(bearing - this.bearing)), pad = Math.asin(Math.min(1, bodyR / Math.max(0.3, d)));
    if (off < this._last - pad || off > this.yaw() + pad) return false;
    this._hit = true;
    this.events.push({ type: 'hook-hit', cue: DAVIT_CUES.event['hook-hit'] });
    return true;
  }
}
const smooth = (k) => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u); };
