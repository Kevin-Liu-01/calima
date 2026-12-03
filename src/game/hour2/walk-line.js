/**
 * WALK THE LINE, THE CONTROL AT THE HOME NODE (Milestone 3 wave 4, area E). BIBLE "Travel": "Nodes are re-surveyed
 * benchmarks and the Saltrow guild-house stud ... Travel is free, is refused while Flagged or while any Instrument within
 * 60 m is wary or hostile, and advances the clock by the walking time. The UI words are WALK THE LINE TO … and no others."
 *
 * The travel itself is the first hour's seam (src/game/hour.js ctx.travel: nodes(), canWalk(id), walkTheLine(id)), which
 * until now nothing in the game called: no key, no prompt, no map row. Here is the prompt: at the guild-house stud, hold E
 * to walk the line to a re-surveyed benchmark: the one FARTHEST from the stud (was: the last one made true. Once "The Wrong
 * Tide" makes Benchmark 2 true, 124 m off across the Glass, the stud would have stopped reaching Benchmark 1, 281 m off). It stands only while the seam would let her go,
 * and it is off while the kite quest's rebuild waits on the same stud, so the two never share a key. The clock moves by
 * the walk's own time: the straight line at a jog, the plan's lower bound.
 *
 * Why (leg 6's 'oro-yards'): the fishing hut to Oro is 345 m and 77 m of climb. On foot the quickest line takes 87 s
 * under the player's own grade law (./walk-route.js), against 72 s (52 with R8's route by Benchmark 2, not built). The
 * stud is 84 m from the hut and B1 76 m from Oro: about 14 s and 26 s on foot with one travel between.
 *
 * The way back (a benchmark to the stud) waits for the seam: ctx.travel has no node for the stud (BACKLOG).
 */
import { PLACES, JOG_MS, S_PER_GAME_HOUR } from './plan.js';
import { BENCHMARKS } from '../../world/sites/layout.js';

export const STUD_R = 2.2;      // m: inside Ansel's own 3 m prompt only where the stud is the nearer of the two (4.2 m apart)
export const STUD_HOLD_S = 0.5;
const CHECK_S = 0.25;           // s between two reads of the seam
const NEAR_M = 30;              // m: the seam is read only with her this near

/** The button's words for a node: "Benchmark 1 (Ninewalls)" -> WALK THE LINE TO BENCHMARK 1. */
export function lineLabel(id, marks = BENCHMARKS, extra = null) {
  const b = marks.find((q) => q.id === id) ?? extra;
  return `WALK THE LINE TO ${String(b?.name ?? id).replace(/\s*\(.*$/, '').toUpperCase()}`;
}

/** Game hours a walk of `m` metres takes at a jog on the mean clock. */
export const walkHours = (m) => m / JOG_MS / S_PER_GAME_HOUR;

export class WalkLine {
  constructor(ctx, { stud = PLACES.guildStud } = {}) {
    this.ctx = ctx;
    this.stud = stud;
    this.entry = null;
    this.node = null;
    this._t = 0;
    this.stats = { walked: 0, last: null, refused: null };
  }

  /** Where a node stands: the layout's benchmarks, or a quest's own (Benchmark 2 is "The Wrong Tide"'s post). */
  place(id) { return BENCHMARKS.find((q) => q.id === id) ?? this.ctx.wrongTide?.node?.(id) ?? null; }

  /** The node the prompt offers now, or null: the farthest re-surveyed benchmark the seam lets her walk to. */
  offered() {
    const T = this.ctx.travel;
    if (!T?.nodes || !T.canWalk) return null;
    if (this.ctx.hour2?.glassLine?.spine?.current?.()?.id === 'rebuild') return null;
    const far = (id) => { const b = this.place(id); return b ? Math.hypot(b.x - this.stud.x, b.z - this.stud.z) : -1; };
    const ids = [...T.nodes()].sort((a, b) => far(b) - far(a));
    for (const id of ids) {
      const why = T.canWalk(id);
      this.stats.refused = why;
      if (!why) return id;
    }
    return null;
  }

  _register() {
    const I = this.ctx.interactables, p = this.ctx.player?.position;
    if (!I?.register || !p) return;
    const y = this.ctx.terrain?.getHeight?.(this.stud.x, this.stud.z) ?? 0;
    const at = p.clone ? p.clone().set(this.stud.x, y, this.stud.z) : { x: this.stud.x, y, z: this.stud.z };
    this.entry = I.register({ position: at, radius: STUD_R, hold: STUD_HOLD_S, label: '', once: false, disabled: true, onInteract: () => this.walk() });
  }

  walk() {
    const ctx = this.ctx, id = this.node && this.offered();
    if (!id) return { ok: false, why: this.stats.refused ?? 'no-node' };
    const p = ctx.player.position, from = { x: p.x, z: p.z };
    const r = ctx.travel.walkTheLine(id);
    if (!r?.ok) { this.stats.refused = r?.why ?? null; return r; }
    const m = Math.hypot(p.x - from.x, p.z - from.z), h = walkHours(m), env = ctx.environment;
    if (env?.setTime && Number.isFinite(env.time)) env.setTime(env.time + h);
    this.stats.walked++;
    this.stats.last = { to: id, m: +m.toFixed(1), hours: +h.toFixed(3) };
    return { ...r, m, hours: h };
  }

  update(dt) {
    const ctx = this.ctx, p = ctx.player?.position;
    if (ctx.state !== 'playing' || !p) return;
    this._t -= dt;
    if (this._t > 0) return;
    this._t = CHECK_S;
    const near = Math.hypot(p.x - this.stud.x, p.z - this.stud.z) < NEAR_M;
    this.node = near && !ctx.systemsGame?.present?.busy ? this.offered() : null;
    if (!this.entry && this.node) this._register();
    if (!this.entry) return;
    this.entry.disabled = !this.node;
    if (this.node) this.entry.label = lineLabel(this.node, BENCHMARKS, this.place(this.node));
  }

  report() { return { node: this.node, ...this.stats }; }

  dispose() { if (this.entry) this.ctx.interactables?.unregister?.(this.entry); this.entry = null; }
}
