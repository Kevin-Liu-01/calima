import { ensureKind, spawnLive, despawnLive } from './live-kind.js';
import { KILN_KIND } from './kind.js';
import { SPINDLE_KIND } from '../spindle/kind.js';
import { DAVIT_KIND } from '../davit/kind.js';
import { DavitBrain, DAVIT_RULES } from '../davit/rules.js';
import { yardFollow, DAVIT_UV } from '../davit/follow.js';
import { YardsFight, sendFight } from './fight.js';
import { ShellsView } from './shells-view.js';
import { STREET, streetPoint } from '../../../world/settlements/saltrow-layout.js';
import { CENTRE, OUTER_R } from '../../../world/settlements/ninewalls-layout.js';
import { ISLAND_SCALE as SCALE } from '../../../world/island/extent.js';

/**
 * THE YARDS' ENCOUNTER AS LIVE KINDS (Milestone 3 wave 3c, area C; Q4's default and R7; BUILD M3.3/M3.4). "The Kiln
 * Yards" (src/game/hour2/kiln-yards.js, area E) runs the encounter (src/game/hour2/kiln-yards-plan.js YardsEncounter:
 * two KilnBrains, one plugged and still, one awake on the shelf, and a SpindleEscort; never two awake) and, until wave
 * 3c, drew it with grey stand-ins. This draws it with the kinds themselves:
 *
 *   the Kilns    one live Kiln per encounter Kiln, its `brain` the encounter's own KilnBrain (the same object: the
 *                machine draws it, it keeps no copy). Lamp: cold dark (the fire is out of it), coupling or plugged calm,
 *                awake or walking to a head wary, the one that sees her hostile (its stack raised). `awake` is R7's count
 *                (the encounter's role 'awake' or 'going'), read every frame into `stats` (the page row)
 *   the Spindle  the encounter's SpindleEscort pose; grey (its ring is not ruled on)
 *   the Davit    "from the third wellhead" (Q4): it enters once two heads are quenched (the third is the next a Kiln
 *                plugs into), walking in from the end of the shelf that is farther from every Kiln, and keeps 20 m from
 *                its Kiln (the one on its feet when it comes in), behind it as far as the apron has room
 *                (../davit/follow.js), re-seating any part of a Kiln that is `off` (the Kiln's hose)
 *   Brine        a Brine Pot that lands with the door inside its mist springs a hot door (KilnBrain.brine: IK2's
 *                2.0 s stagger, damage x1); the quench of the head is the quest's own (it listens to the same event)
 *
 *   the fight    (wave 4, ./fight.js) what strikes her: the awake Kiln's mortar ('kiln:volley' { kiln, from, shells } on
 *                ctx.events: the audio's seam, src/audio/m3/director.js), the Spindle's staff thrust and the Davit's hook swing.
 *                Each blow is sent as 'machine-attack-phase' { machine, kind, attack, phase } as every other kind's, and
 *                its damage goes the way every kind's does ('player-damage' { amount, from }: the dodge and the Windwall
 *                read it; a parry stops the blow)
 *
 * While the kinds load (their GLBs are fetched on the first stand-up) the quest's grey stand-ins stand; `ready` says
 * when the kinds have taken over (the quest then hides its stand-ins). Bound machines carry `yardsBound`, so the quest's
 * own "a live Kiln already stands at the Yards" check does not count them.
 *
 *   const L = new YardsLive(ctx, Y, { seam })   Y: the quest's YardsEncounter; seam: the wellheads seam module
 *   L.sync(dt)                                  after the encounter's step, every frame
 *   L.ready / L.report() / L.dispose()
 */
/** The dwelling rings a shell never lands in: Ninewalls and Saltrow (no one lives at the Yards). */
const MID = streetPoint(STREET.length / 2, 0);
const DWELLINGS = [{ id: 'ninewalls', x: CENTRE.x, z: CENTRE.z, r: OUTER_R + 3 }, { id: 'saltrow', x: MID.x, z: MID.z, r: STREET.length / 2 + 22 }];
const BRINE_R = 3.0;          // src/combat/pots.js POTS.brine.radius (its mist: a squat dome, top r x 1.1)

/**
 * (M4 wave 0, late shaders; the systems lane's smallest change here) Load the Yards' three kinds now. Each ensureKind
 * is a load the start's warm-up waits for (engine.noteLoad), and each kind builds its warm hull and lamp when its model
 * lands (live-kind.js warmKind). A save continued before the Yards stand up calls this, so those shaders are built
 * behind the loading sheet, not in play when the Yards stand up: in hour two's leg 6 at 39298a3c the Kiln's hull and
 * lamp linked 34 s into play, at Oro (A-late-programs).
 */
export function warmYardsKinds(ctx) {
  return Promise.all([ensureKind(ctx, KILN_KIND), ensureKind(ctx, SPINDLE_KIND), ensureKind(ctx, DAVIT_KIND)]);
}

export class YardsLive {
  constructor(ctx, Y, { seam } = {}) {
    this.ctx = ctx; this.Y = Y; this.seam = seam;
    this.kilns = []; this.spindle = null; this.davit = null;
    this.ready = false; this.failed = null; this.disposed = false;
    this.stats = { frames: 0, maxAwake: 0, twoAwakeFrames: 0, maxAwakeEncounter: 0, davitIn: null, doorSprung: 0, brineOnHull: 0, spawned: [] };
    this._potOff = ctx.events?.on?.('pot-landed', (e) => { try { if (e?.id === 'brine' && e.at) this._brine(e.at); } catch (err) { this.lastError = String(err?.message || err); } }) || null;
    Promise.all([ensureKind(ctx, KILN_KIND), ensureKind(ctx, SPINDLE_KIND), ensureKind(ctx, DAVIT_KIND)]).then(([k, s, d]) => {
      if (this.disposed) return;
      if (!k) { this.failed = 'kiln'; return; }
      this._ok = { kiln: k, spindle: s, davit: d };
      this._stand();
    });
  }

  _stand() {
    const Y = this.Y, ctx = this.ctx;
    Y.kilns.forEach((k, i) => {
      const B = k.brain;
      const m = spawnLive(ctx, KILN_KIND.id, B.x, B.z, B.heading, { brain: B });
      if (!m) return;
      m.yardsBound = true; m.yardsIndex = i;
      this.kilns.push(m);
      this.stats.spawned.push({ kind: 'kiln', id: B.id });
    });
    if (Y.spindle && this._ok.spindle) {
      const s = Y.spindle;
      const m = spawnLive(ctx, SPINDLE_KIND.id, s.x, s.z, s.heading ?? 0);
      if (m) { m.yardsBound = true; this.spindle = m; this.stats.spawned.push({ kind: 'spindle' }); }
    }
    this.fight = new YardsFight();
    this.shells = new ShellsView(ctx.scene, (x, z) => ctx.terrain?.getHeight?.(x, z) ?? 0);
    if (this.spindle) { this.spindle.thrustRules = this.fight.thrust; this._parryable(this.spindle, 'spindle'); }
    this.ready = this.kilns.length === Y.kilns.length;
    if (!this.ready) this.failed = 'kiln spawn';
  }

  /** The Davit walks in once two heads are quenched (the third wellhead is next): from the shelf's end farther off. */
  _davitIn() {
    if (this.davit || !this._ok?.davit || this.stats.davitIn) return;
    if ((this.seam?.quenchedCount?.() ?? 0) < 2 || this.Y.quiet) return;
    const ks = this.kilns.filter((m) => m.alive !== false);
    if (!ks.length) return;
    const P = this.Y.R?.patrol || [{ x: ks[0].brain.x + 20, z: ks[0].brain.z }, { x: ks[0].brain.x - 20, z: ks[0].brain.z }];
    const clear = (p) => Math.min(...ks.map((m) => Math.hypot(m.brain.x - p.x, m.brain.z - p.z)));
    const ends = [P[0], P[1]].map((p, i) => this._onApron(p.x + (p.x - P[1 - i].x) * 0.1, p.z + (p.z - P[1 - i].z) * 0.1));
    const at = clear(ends[0]) >= clear(ends[1]) ? ends[0] : ends[1];
    const lead = ks.find((m) => m.awake) || ks[0];
    const brain = new DavitBrain({ x: at.x, z: at.z, heading: Math.atan2(lead.brain.x - at.x, lead.brain.z - at.z) });
    brain.leadId = lead.brain.id;
    const m = spawnLive(this.ctx, DAVIT_KIND.id, at.x, at.z, brain.heading, { brain });
    if (!m) return;
    m.yardsBound = true;
    m.hookRules = this.fight.hook;
    this._parryable(m, 'davit');
    this.davit = m;
    this.follow = yardFollow(this.seam);
    this.stats.davitIn = { t: +(this.Y.t ?? 0).toFixed(1), quenched: this.seam.quenchedCount(), at: { x: +at.x.toFixed(1), z: +at.z.toFixed(1) }, lead: lead.brain.id, kilnsOff: +clear(at).toFixed(1) };
    this.stats.spawned.push({ kind: 'davit' });
  }

  /** (x, z) held on the apron and its shelf (DAVIT_UV), through the seam's apron frame. */
  _onApron(x, z) {
    const S = this.seam;
    if (!S?.apronUV || !S?.apronPoint) return { x, z };
    const q = S.apronUV(x / SCALE, -z / SCALE);
    const u = Math.max(DAVIT_UV.u[0], Math.min(DAVIT_UV.u[1], q.u)), v = Math.max(DAVIT_UV.v[0], Math.min(DAVIT_UV.v[1], q.v));
    if (u === q.u && v === q.v) return { x, z };
    const p = S.apronPoint(u, v);
    return { x: p.e * SCALE, z: -p.n * SCALE };
  }

  /** The Kilns as the Davit's `world.instruments` (the hit-parts records it reads). */
  _instruments() {
    return this.kilns.filter((m) => m.alive !== false).map((m) => ({ id: m.brain.id, x: m.brain.x, z: m.brain.z, heading: m.brain.heading, large: true, alive: true, parts: m.kilnParts }));
  }

  /** What the Davit goes round besides the ground's own blockers: the other Kilns and the Spindle. */
  _others(lead) {
    const o = this.kilns.filter((m) => m.alive !== false && m.brain.id !== lead.id).map((m) => ({ x: m.brain.x, z: m.brain.z, r: 5 }));
    if (this.spindle && this.spindle.alive !== false) o.push({ x: this.spindle.position.x, z: this.spindle.position.z, r: 2.6 });
    return o;
  }

  /** The Windwall's parry calls the striker's `_cancelAttack`: it stops the blow here. */
  _parryable(m, who) { const base = m._cancelAttack; m._cancelAttack = (...a) => { this.fight?.parry(who); return base?.apply(m, a); }; }

  /** Is (x, z) open ground on the apron for a dash: no wellhead, rack post or Kiln on it? */
  _clear(x, z) {
    const S = this.seam, q = S?.apronUV?.(x / SCALE, -z / SCALE);
    if (q && (q.u < DAVIT_UV.u[0] || q.u > DAVIT_UV.u[1] || q.v < DAVIT_UV.v[0] || q.v > DAVIT_UV.v[1])) return false;
    for (const w of S?.WELLHEADS || []) if (Math.hypot(w.x - x, w.z - z) < (w.r ?? 1) + 1.0) return false;
    for (const p of (this._posts || (this._posts = S?.rackPosts?.() || []))) if (Math.hypot(p.x - x, p.z - z) < 1.2) return false;
    for (const m of this.kilns) if (Math.hypot(m.brain.x - x, m.brain.z - z) < 3.4) return false;
    return true;
  }

  /** One step of the fight, and what it did put on the game's own events. */
  _fight(dt) {
    const F = this.fight, ctx = this.ctx, Y = this.Y, P = ctx.player, ev = ctx.events;
    if (!F) return;
    const p = P?.position, gy = p ? ctx.terrain?.getHeight?.(p.x, p.z) ?? p.y : 0;
    const her = p && (P.health ?? 1) > 0 ? { x: p.x, z: p.z, up: p.y - gy > 3 } : null;
    const S = this.spindle && this.spindle.alive !== false ? this.spindle : null, D = this.davit && this.davit.alive !== false ? this.davit : null;
    const down = (m) => m.state === 'stagger' || m.state === 'downed';
    const people = [];
    for (const q of ctx.people?.list || []) { const at = q?.position ?? q?.group?.position; if (at) people.push(at); }
    const evs = F.step(dt, {
      seen: !!Y.seen, her,
      kilns: this.kilns.filter((m) => m.alive !== false).map((m) => ({ id: m.brain.id, x: m.brain.x, z: m.brain.z, heading: m.brain.heading, awake: Y.kilns[m.yardsIndex]?.role === 'awake', staggered: m.brain.staggered })),
      spindle: S && Y.spindle ? { x: Y.spindle.x, z: Y.spindle.z, heading: S.pose.heading, stopped: S.ringRules.stopT > 0, staggered: down(S) } : null,
      davit: D ? { x: D.brain.x, z: D.brain.z, heading: D.pose.heading, busy: D.brain.state === 'to-repair' || D.brain.state === 'reseating' } : null,
      places: { dwellings: DWELLINGS, people }, clear: (x, z) => this._clear(x, z),
    });
    sendFight(evs, {
      emit: (n, e) => ev?.emit?.(n, e), stats: this.stats, groundAt: (x, z) => ctx.terrain?.getHeight?.(x, z) ?? 0,
      kilnOf: (id) => this.kilns.find((m) => m.brain.id === id), spindle: S, davit: D,
    });
    // what stands still for a blow: the Kiln that lays its stack, turned to her; the Spindle in its thrust
    for (const m of this.kilns) {
      const k = Y.kilns[m.yardsIndex];
      if (!k) continue;
      k.hold = k.role === 'awake' && F.hold(m.brain.id);
      if (k.hold) m.brain.heading = F.lay.heading;
    }
    if (S && Y.spindle && F.thrust.busy) { const b = F.thrust.body(); Y.spindle.x = b.x; Y.spindle.z = b.z; Y.spindle.heading = F.thrust.heading; }
    this.shells?.draw(F.inFlight(), (id) => this._mouth(id));
  }

  /** The stack's mouth now, in the world (the top of the raised stack). */
  _mouth(id) {
    const m = this.kilns.find((q) => q.brain.id === id), st = m?.tools?.stack;
    if (!st) return { x: m?.position.x ?? 0, y: (m?.position.y ?? 0) + 5.5, z: m?.position.z ?? 0 };
    st.updateWorldMatrix(true, false);
    const e = st.matrixWorld.elements, h = 5.5 - 3.78;
    return { x: e[12] + e[4] * h, y: e[13] + e[5] * h, z: e[14] + e[6] * h };
  }

  _brine(at) {
    const ay = Number.isFinite(at.y) ? at.y : (this.ctx.terrain?.getHeight?.(at.x, at.z) ?? 0);
    for (const m of this.kilns) {
      if (m.alive === false) continue;
      const gy = m.position.y;
      // the mist as KilnBrain.mistOnDoor reads it (in the brain's frame: its y is 0 at the Kiln's feet)
      const field = { x: at.x, y: ay - gy, z: at.z, r: BRINE_R, contains: (x, y, z) => Math.hypot(x - at.x, z - at.z) <= BRINE_R && y >= ay - gy - 1 && y <= ay - gy + BRINE_R * 1.1 };
      const r = m.brain.brine({ kind: 'pot', field });
      if (r.stagger) { this.stats.doorSprung++; this.ctx.events?.emit?.('kiln:door-sprung', { kiln: m.brain.id, by: 'brine' }); }
      else if (r.why !== 'not on the door') this.stats.brineOnHull++;
    }
  }

  sync(dt) {
    if (!this.ready || this.disposed) return;
    const Y = this.Y;
    this._fight(dt);
    const alert = !!this.fight?.alert;
    let awake = 0;
    for (const m of this.kilns) {
      const k = Y.kilns[m.yardsIndex];
      if (!k || m.alive === false) { m.awake = false; continue; }
      const B = k.brain;
      m.awake = k.role === 'awake' || k.role === 'going';
      const seesHer = Y.seen && Y.seenBy === B.id;
      m.hostile = seesHer || (alert && k.role === 'awake');
      m.lampWant = k.role === 'cold' ? 'dark' : m.hostile ? 'hostile' : m.awake ? 'wary' : 'calm';
      const w = B.well ? this.seam?.wellheads?.().find((q) => q.id === B.well.id) : null;
      m.wellAt = w ? { x: w.x, y: this.ctx.terrain?.getHeight?.(w.x, w.z) ?? 0, z: w.z } : null;
      // a stagger the encounter does not step (an awake or cold Kiln's brain is not stepped by it): run its clock here
      if (B.staggerT > 0 && (k.role === 'awake' || k.role === 'cold' || (k.role === 'plugged' && B.state === 'plugged'))) {
        B.staggerT = Math.max(0, B.staggerT - dt);
        if (B.staggerT === 0) { B.door = 'shut'; B.events.push({ type: 'door-shut' }); }
      }
      if (m.awake) awake++;
    }
    if (this.spindle && Y.spindle) {
      const s = Y.spindle, S = this.spindle;
      S.pose.x = s.x; S.pose.z = s.z;
      if (this.fight?.thrust.busy) { const q = Math.atan2(Math.sin(s.heading - S.pose.heading), Math.cos(s.heading - S.pose.heading)); S.pose.heading += Math.max(-7 * dt, Math.min(7 * dt, q)); }
      else S.pose.heading = s.heading ?? S.pose.heading;
      S.lampWant = Y.quiet ? 'calm' : alert ? 'hostile' : 'wary';
      S.awake = !Y.quiet;
    }
    this._davitIn();
    if (this.davit && this.davit.alive !== false) {
      const DB = this.davit.brain;
      const hooking = this.fight?.hook.busy, face = this.fight?.davitFace;
      if (face != null) DB.heading = face;
      if (!hooking && face == null) DB.step(dt, { instruments: this._instruments(), way: this.follow ? (a, lead) => this.follow.way(a, lead, this._others(lead), DAVIT_RULES.followM, DAVIT_RULES.followTolM) : undefined });
      DB.events.length = 0;
      const c = this._onApron(DB.x, DB.z);
      DB.x = c.x; DB.z = c.z;
    }
    const st = this.stats;
    st.frames++;
    if (awake > st.maxAwake) st.maxAwake = awake;
    if (awake >= 2) st.twoAwakeFrames++;
    const ae = Y.awake?.() ?? 0;
    if (ae > st.maxAwakeEncounter) st.maxAwakeEncounter = ae;
    this.awakeNow = awake;
  }

  report() {
    const r3 = (v) => +(+v).toFixed(2);
    return {
      fight: this.fight ? { alert: this.fight.alert, laying: this.fight.lay?.id ?? null, thrust: this.fight.thrust.phase, hook: this.fight.hook.phase, inFlight: this.fight.shells.length, ...this.fight.stats } : null,
      ready: this.ready, failed: this.failed, awakeNow: this.awakeNow ?? 0, stats: { ...this.stats, spawned: this.stats.spawned.length },
      kilns: this.kilns.map((m) => ({ id: m.brain.id, role: this.Y.kilns[m.yardsIndex]?.role ?? null, state: m.brain.state, door: m.brain.door, lamp: m.kindLamp, awake: !!m.awake, x: r3(m.position.x), y: r3(m.position.y), z: r3(m.position.z), heading: r3(m.heading), alive: m.alive !== false })),
      spindle: this.spindle ? { x: r3(this.spindle.position.x), z: r3(this.spindle.position.z), lamp: this.spindle.kindLamp } : null,
      davit: this.davit ? { state: this.davit.brain.state, lead: this.davit.brain.leadId, leadM: this.davit.brain.lead ? r3(Math.hypot(this.davit.brain.lead.x - this.davit.brain.x, this.davit.brain.lead.z - this.davit.brain.z)) : null, plates: this.davit.brain.plates, x: r3(this.davit.position.x), z: r3(this.davit.position.z), lamp: this.davit.kindLamp } : null,
    };
  }

  dispose() {
    this.disposed = true;
    try { if (typeof this._potOff === 'function') this._potOff(); } catch { /* */ }
    for (const m of [...this.kilns, this.spindle, this.davit]) if (m) despawnLive(this.ctx, m);
    this.shells?.dispose(); this.shells = null; this.fight = null;
    for (const k of this.Y?.kilns || []) k.hold = false;
    this.kilns = []; this.spindle = null; this.davit = null; this.ready = false;
  }
}
