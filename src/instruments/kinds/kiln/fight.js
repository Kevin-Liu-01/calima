import { KILN_RULES, planVolley, shellWarning } from './rules.js';
import { KILN_CUES } from './cues.js';
import { SPINDLE_RULES, SpindleThrust } from '../spindle/rules.js';
import { DAVIT_RULES, DavitHook } from '../davit/rules.js';

/**
 * THE YARDS' FIGHT (Milestone 3 wave 4, area C; bible §7.4 #6, #7, #10; IK4, IK5): when the encounter's Instruments
 * strike, on sim time, with no scene, so the Node row (tools/gates/instruments/m3/fight.test.mjs) and the live binding
 * (./yards.js) run the same code. Numbers marked * are starting values.
 *
 *   alert     anything that sees her tells every Instrument there for `alertS` (the bible's Flag: 8 s)
 *   the Kiln  the AWAKE one only (never a plugged, cold or coupling one). While alert, with her 25-60 m off, it stands,
 *             turns to her at its own pace and lays the stack `aimS`; then one volley of three shells where planVolley lets
 *             them land (never in a dwelling ring, never on a person: else it holds fire), and again after `volleyS`.
 *             Sprung (Brine on the door) it loses its aim. A shell hurts her within `shellR` of where it lands.
 *   Spindle   while alert, with her inside its reach and its way clear: the staff thrust (SpindleThrust), the dash cut to
 *             stop `stopM` short of her. Dust on its ring (a stopped ring) or a stagger stops it thrusting.
 *   Davit     never while it repairs: the hook swing (DavitHook) at her inside the hook's reach. It needs no alert: it
 *             swings at who stands beside it.
 *
 *   const F = new YardsFight({ rand })
 *   F.step(dt, w) -> events     w: { seen, her: { x, z } | null, kilns: [{ id, x, z, heading, awake, staggered }],
 *                                  spindle: { x, z, heading, stopped, staggered } | null, davit: { x, z, heading, busy } | null,
 *                                  places: { dwellings, people }, clear: (x, z) => bool }
 *     { type: 'volley', kiln, from: {x, z}, shells, cue }   { type: 'held-fire', kiln, why, cue }
 *     { type: 'impact', kiln, x, z, hit, d, amount }
 *     { type: 'phase', who: 'kiln' | 'spindle' | 'davit', id, attack, phase, hit }      windup, strike, recover, end, cancel
 *     { type: 'hit', who: 'spindle' | 'davit', amount }
 *   F.parry('spindle' | 'davit')      the Windwall's parry: the blow is stopped
 *   F.davitFace                       the bearing the Davit wants to turn to before it swings (null: none)
 *   F.hold(id)                        true while this Kiln stands to lay its stack (the encounter's walk waits)
 */
export const FIGHT = Object.freeze({
  alertS: 8,                          // bible §15 Flagged
  aimS: 1.5, volleyS: 10,             // * the stack laid this long; from one volley to the next
  facingRad: 0.2,                     // * laid only when it faces her this near
  shellR: 2.2, shellDmg: 22,          // *
  thrustMax: 8.6, stopM: 1.7,         // * the thrust starts inside its 9 m reach
  // * the Yards' quest has her stand at four heads with the Spindle near: it faces her `warnS` first, then thrusts every
  //   `thrustS`, at less than the rules' 30. Tuned so that a player who never dodges still lives through the four quenches
  warnS: 2.5, thrustS: 9, thrustDmg: 12,
  swingFacingRad: 1.0,                // * the Davit turns to her before it winds up
  clearM: 0.8,                        // * how finely the dash's way is looked at
});

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class YardsFight {
  constructor({ rand = Math.random } = {}) {
    this.rand = rand;
    this.t = 0; this.alertT = 0; this.facedT = 0;
    this.lay = null;                  // { id, t }: the Kiln laying its stack
    this.volleyAt = -99; this.thrustAt = -99; this.hookAt = -99;
    this.shells = [];                 // in flight: { kiln, from, shell, t0, done }
    this.thrust = new SpindleThrust();
    this.hook = new DavitHook();
    this.davitFace = null;
    this.stats = { volleys: 0, held: 0, shells: 0, shellHits: 0, thrusts: 0, thrustHits: 0, swings: 0, swingHits: 0, minLeadS: null, nearestPersonM: null };
  }

  get alert() { return this.alertT > 0; }
  hold(id) { return !!this.lay && this.lay.id === id; }
  /** What each shell in flight shows now (the view and the row). */
  inFlight() { return this.shells.map((q) => ({ ...q, key: q, u: (this.t - q.t0 - q.shell.fireT) / (q.shell.impactT - q.shell.fireT), warn: shellWarning(q.shell, this.t - q.t0) })); }

  parry(who) { return who === 'spindle' ? this.thrust.cancel() : who === 'davit' ? this.hook.cancel() : false; }

  step(dt, w) {
    this.t += dt;
    const out = [], her = w.her;
    this.alertT = w.seen ? FIGHT.alertS : Math.max(0, this.alertT - dt);
    this._kiln(dt, w, her, out);
    this._shells(her, out);
    this._spindle(dt, w, her, out);
    this._davit(dt, w, her, out);
    return out;
  }

  _kiln(dt, w, her, out) {
    const k = (w.kilns || []).find((q) => q.awake) || null, M = KILN_RULES.mortar;
    const d = k && her ? Math.hypot(her.x - k.x, her.z - k.z) : Infinity;
    const can = k && her && !k.staggered && this.alert && d >= M.minR && d <= M.maxR;
    if (this.lay && (!can || this.lay.id !== k.id)) { if (this.lay.up) out.push({ type: 'phase', who: 'kiln', id: this.lay.id, attack: 'cinder-mortar', phase: 'cancel' }); this.lay = null; }
    if (!can || this.t - this.volleyAt < FIGHT.volleyS) return;
    if (!this.lay) this.lay = { id: k.id, t: 0, up: false, heading: k.heading };
    const L = this.lay, e = wrap(Math.atan2(her.x - k.x, her.z - k.z) - k.heading);
    L.heading = k.heading + Math.max(-KILN_RULES.turnRate * dt, Math.min(KILN_RULES.turnRate * dt, e));
    if (Math.abs(e) > FIGHT.facingRad) return;
    if (!L.up) { L.up = true; out.push({ type: 'phase', who: 'kiln', id: k.id, attack: 'cinder-mortar', phase: 'windup' }); }
    L.t += dt;
    if (L.t < FIGHT.aimS) return;
    this.lay = null; this.volleyAt = this.t;
    const from = { x: k.x, z: k.z }, v = planVolley(from, her, w.places, this.rand);
    if (!v.ok) { this.stats.held++; out.push({ type: 'phase', who: 'kiln', id: k.id, attack: 'cinder-mortar', phase: 'cancel' }, { type: 'held-fire', kiln: k.id, why: v.why, cue: KILN_CUES.event['held-fire'] }); return; }
    this.stats.volleys++; this.stats.shells += v.shells.length;
    for (const s of v.shells) {
      this.stats.minLeadS = Math.min(this.stats.minLeadS ?? Infinity, s.impactT - s.warnT);
      for (const p of w.places?.people || []) this.stats.nearestPersonM = Math.min(this.stats.nearestPersonM ?? Infinity, Math.hypot(p.x - s.x, p.z - s.z));
      this.shells.push({ kiln: k.id, from, shell: s, t0: this.t });
    }
    out.push({ type: 'phase', who: 'kiln', id: k.id, attack: 'cinder-mortar', phase: 'strike' }, { type: 'volley', kiln: k.id, from, shells: v.shells, cue: v.cue }, { type: 'phase', who: 'kiln', id: k.id, attack: 'cinder-mortar', phase: 'end' });
  }

  _shells(her, out) {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const q = this.shells[i], s = q.shell;
      if (this.t - q.t0 < s.impactT) continue;
      this.shells.splice(i, 1);
      const d = her ? Math.hypot(her.x - s.x, her.z - s.z) : Infinity, hit = d <= FIGHT.shellR && !her.up;
      if (hit) this.stats.shellHits++;
      out.push({ type: 'impact', kiln: q.kiln, x: s.x, z: s.z, hit, d, amount: hit ? FIGHT.shellDmg : 0, cue: KILN_CUES.event.impact });
    }
  }

  /** How far it can dash along `h` (to `max`) before its way is not clear. */
  _way(w, x, z, h, max) {
    if (typeof w.clear !== 'function') return max;
    for (let s = FIGHT.clearM; s <= max + 1e-9; s += FIGHT.clearM) if (!w.clear(x + Math.sin(h) * s, z + Math.cos(h) * s)) return Math.max(0, s - FIGHT.clearM);
    return max;
  }

  _spindle(dt, w, her, out) {
    const S = w.spindle, T = this.thrust, ev = (phase, hit) => out.push({ type: 'phase', who: 'spindle', id: 'spindle', attack: 'staff-thrust', phase, hit });
    if (T.busy) {
      if ((!S || S.staggered || S.stopped) && T.cancel()) ev('cancel');
      const was = T.phase, r = T.step(dt);
      if (r === 'dash') ev('strike');
      if (was !== 'recover' && T.phase === 'recover') ev('recover');
      if (her && !her.up && T.struck(her.x, her.z, 0.3)) { this.stats.thrustHits++; this._thrustHit = true; out.push({ type: 'hit', who: 'spindle', amount: FIGHT.thrustDmg }); }
      if (r === 'done') { ev('end', !!this._thrustHit); this.thrustAt = this.t; }
      return;
    }
    const d = S && her ? Math.hypot(her.x - S.x, her.z - S.z) : Infinity;
    if (!S || !her || her.up || !this.alert || S.staggered || S.stopped || d > FIGHT.thrustMax) { this.facedT = 0; return; }
    this.facedT += dt;
    if (this.facedT < FIGHT.warnS || this.t - this.thrustAt < FIGHT.thrustS) return;
    const h = Math.atan2(her.x - S.x, her.z - S.z), want = Math.min(SPINDLE_RULES.thrustDashM, Math.max(0, d - FIGHT.stopM)), can = this._way(w, S.x, S.z, h, want);
    // it thrusts only when what it can dash brings the staff to her
    if (can + SPINDLE_RULES.staffM < d - 0.3) return;
    if (T.start(S.x, S.z, h, can)) { this._thrustHit = false; this.stats.thrusts++; ev('windup'); }
  }

  _davit(dt, w, her, out) {
    this.davitFace = null;
    const D = w.davit, H = this.hook, ev = (phase, hit) => out.push({ type: 'phase', who: 'davit', id: 'davit', attack: 'hook-swing', phase, hit });
    if (H.busy) {
      if (!D && H.cancel()) ev('cancel');
      const r = H.step(dt);
      if (r === 'strike') ev('strike');
      if (r === 'recover') ev('recover');
      if (D && her && !her.up && H.struck(Math.atan2(her.x - D.x, her.z - D.z), Math.hypot(her.x - D.x, her.z - D.z))) { this.stats.swingHits++; this._hookHit = true; out.push({ type: 'hit', who: 'davit', amount: DAVIT_RULES.hook.damage }); }
      if (r === 'done') { ev('end', !!this._hookHit); this.hookAt = this.t; }
      return;
    }
    if (!D || D.busy || !her || her.up || this.t - this.hookAt < DAVIT_RULES.hook.everyS) return;
    const d = Math.hypot(her.x - D.x, her.z - D.z);
    if (d > DAVIT_RULES.hook.reachM) return;
    // it turns to her first (its hull turns 1.2 rad/s); it swings once she is in front of its boom
    const b = Math.atan2(her.x - D.x, her.z - D.z);
    if (Math.abs(wrap(b - D.heading)) > FIGHT.swingFacingRad) { this.davitFace = b; return; }
    if (H.start(b)) { this._hookHit = false; this.stats.swings++; ev('windup'); }
  }
}

/**
 * The fight's events on the game's own (ctx.events), by the live binding. `o` = { emit(name, e), kilnOf(id), spindle, davit
 * (machines or null), groundAt(x, z), stats }:
 *   a blow      'machine-attack-phase' { machine, kind, attack, phase } as every other kind's, with the tell's two events
 *               ('machine-telegraph', 'machine-attack') on its wind-up
 *   a volley    'kiln:volley' { kiln, from: { x, y (its feet), z }, shells, cue }: the audio's seam (src/audio/m3/director.js)
 *   a hit       'player-damage' { amount, from: machine }: the dodge and the Windwall read it as any kind's
 */
export function sendFight(evs, o) {
  const of = (e) => (e.who === 'spindle' ? o.spindle : e.who === 'davit' ? o.davit : o.kilnOf(e.id));
  for (const e of evs) {
    if (e.type === 'phase') {
      const m = of(e);
      if (!m) continue;
      if (e.phase === 'windup') { o.emit('machine-telegraph', { machine: m }); o.emit('machine-attack', { machine: m, kind: e.attack }); }
      o.emit('machine-attack-phase', { machine: m, kind: e.attack, attack: e.attack, phase: e.phase, ...(e.hit !== undefined ? { hit: e.hit } : {}) });
    } else if (e.type === 'hit') {
      const m = of(e);
      if (m) { o.emit('player-damage', { amount: e.amount, from: m }); m.knockbackPlayer?.(e.who === 'spindle' ? 5 : 3.5); }
    } else if (e.type === 'volley') {
      const m = o.kilnOf(e.kiln);
      o.stats.volleys = (o.stats.volleys ?? 0) + 1;
      o.emit('kiln:volley', { kiln: e.kiln, from: { x: e.from.x, y: m?.position?.y ?? 0, z: e.from.z }, shells: e.shells, cue: e.cue });
    } else if (e.type === 'held-fire') o.emit('kiln:held-fire', { kiln: e.kiln, why: e.why, cue: e.cue });
    else if (e.type === 'impact') {
      const m = o.kilnOf(e.kiln), g = o.groundAt(e.x, e.z);
      if (m) { m._dustPuff?.(e.x, g + 0.3, e.z, 1.6); m._dustPuff?.(e.x, g + 0.9, e.z, 1.0); }
      o.emit('kiln:impact', { kiln: e.kiln, at: { x: e.x, y: g, z: e.z }, hit: e.hit, cue: e.cue });
      if (e.hit && m) o.emit('player-damage', { amount: e.amount, from: m });
    }
  }
}
