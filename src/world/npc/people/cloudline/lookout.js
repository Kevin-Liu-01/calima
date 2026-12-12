/**
 * MISTFOLD'S LOOKOUT (Milestone 4 build-out 4, area C, behaviour; brief §6 FP4; hour three's beat 'netter-whistle').
 * `ctx.people.cloudline.lookout`. Pure: no THREE, no DOM, so Node reads it.
 *
 * The Fogcatchers whistle across the ravine: an Instrument that comes within RANGE of a Fogcatcher (HALF that inside
 * the fog bank, where the bank sees half as far) is whistled within 3 s. The caller is the nearest Fog-Netter (a roster
 * id that starts 'netter'), or, until a netter stands, the nearest Fogcatcher (the event says so: `standIn: true`). Four
 * scans a second; each Instrument is whistled ONCE, and forgotten once it has been past CLEAR for CLEAR_FOR s (or is
 * dead or gone); when the last one whistled is forgotten the all-clear is whistled once.
 *
 * The caller stops what it is doing, turns to the Instrument and calls (Idle_Rail_Call, CALL_S), then goes back to its
 * round (the roster's `resume`). The whistle is a line of writing's `lookout-mistfold` set (src/game/text/barks/
 * mistfold.json; its last line is the all-clear) on the subtitle while Brea is within HEAR of the caller, and the event
 * 'netter:whistle' { who, id, kind, d, withinS, bank, standIn, line } whatever the distance (the all-clear:
 * 'netter:all-clear').
 *
 *   new MistfoldLookout(ctx, { roster: () => Iterable<[id, person]>, lines, resume(person) })
 *   lookout.update(dt)      lookout.warnings (bounded log)      lookout.info()
 */
export const WATCH = Object.freeze({ range: 80, bankRange: 40, clear: 100, clearFor: 10, scan: 0.25, callS: 4, hear: 150 });

export class MistfoldLookout {
  /**
   * @param {any} ctx  the game's (machines.list, environment.inBank, events, systemsGame.present, player)
   * @param {{ roster: () => Iterable<[string, any]>, lines?: string[][] | null, resume?: (p: any) => void }} o
   */
  constructor(ctx, o) {
    this.ctx = ctx;
    this.roster = o.roster;
    this.lines = o.lines || null;
    this.resume = o.resume || null;
    this.clock = 0; this._scanT = 0; this.k = 0;
    this.seen = new Map();     // Instrument -> { warned, inAt, farT, scan }
    this.known = 0;
    this.warnings = [];
    this.calling = new Map();  // person -> seconds left in the call
    this.nearest = Infinity;
    this.source = null;        // a probe's machine list
  }

  _list() { return this.source || this.ctx.machines?.list || null; }

  /** Is (x, y, z) inside the fog bank (the environment's seam; false where there is none)? */
  _inBank(p) { try { return !!this.ctx.environment?.inBank?.(p); } catch { return false; } }

  update(dt) {
    this.clock += dt;
    // the callers' calls run out: back to the round
    if (this.calling.size) {
      for (const [p, left] of this.calling) {
        const l = left - dt;
        if (l > 0) { this.calling.set(p, l); continue; }
        this.calling.delete(p);
        p._lookoutCall = false;
        if (this.resume) this.resume(p);
      }
    }
    this._scanT -= dt;
    if (this._scanT > 0) return;
    this._scanT += WATCH.scan;
    if (this._scanT < 0) this._scanT = 0;
    const list = this._list();
    // who stands now (the scan's own array, emptied and refilled: four scans a second allocate only the pairs)
    const people = this._people || (this._people = []);
    people.length = 0;
    for (const [id, p] of this.roster()) if (p?.group?.position) people.push([id, p]);
    if (!list || !people.length) { this.nearest = Infinity; return; }
    const scan = (this._scanN = (this._scanN || 0) + 1);
    let near = Infinity, best = null;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m || m._disposed || m.alive === false || !m.position) continue;
      // the nearest Fogcatcher to it (a netter before anyone else at the same reach)
      let who = null, wd = Infinity;
      for (const [id, p] of people) {
        const g = p.group.position, d = Math.hypot(m.position.x - g.x, m.position.z - g.z) - (/^netter/.test(id) ? 5 : 0);
        if (d < wd) { wd = d; who = [id, p]; }
      }
      const g = who[1].group.position, d = Math.hypot(m.position.x - g.x, m.position.z - g.z);
      if (d < near) near = d;
      const bank = this._inBank({ x: g.x, y: g.y ?? 0, z: g.z });
      const range = bank ? WATCH.bankRange : WATCH.range;
      let s = this.seen.get(m);
      if (d <= range) {
        if (!s) { s = { warned: false, inAt: this.clock, farT: 0, scan }; this.seen.set(m, s); }
        if (s.inAt === null) s.inAt = this.clock;
        s.farT = 0; s.scan = scan;
        if (!s.warned && (!best || d < best.d)) best = { m, s, d, who, bank };
      } else if (s) {
        s.scan = scan; s.inAt = null;
        if (!s.warned) { this.seen.delete(m); continue; }
        s.farT = d > WATCH.clear ? s.farT + WATCH.scan : 0;
      }
    }
    this.nearest = near;
    // forget what has been past CLEAR long enough, is dead, or has left the list
    let cleared = 0;
    for (const [m, s] of this.seen) {
      const gone = m._disposed || m.alive === false || s.scan !== scan;
      if (!gone && !(s.warned && s.farT >= WATCH.clearFor)) continue;
      this.seen.delete(m);
      if (s.warned) { this.known--; cleared++; }
    }
    if (best) {
      best.s.warned = true; this.known++;
      this._call(best.who, best.m, best.d, this.clock - best.s.inAt, best.bank);
    } else if (cleared && this.known === 0) {
      this._say(people[0], null, this.lines?.[this.lines.length - 1] || null, 'netter:all-clear', null, null, false);
    }
  }

  _call([id, p], m, d, delay, bank) {
    const n = this.lines ? Math.max(1, this.lines.length - 1) : 0;
    const line = n ? this.lines[this.k++ % n] : null;
    // the caller stops, turns to it and whistles
    p.stopWalk?.();
    const y = Math.atan2(m.position.x - p.group.position.x, m.position.z - p.group.position.z);
    p.yaw = y; if (p.group.rotation) p.group.rotation.y = y;
    if (!p.play?.('Idle_Rail_Call', { fade: 0.25 })) p.play?.('Idle_Loop', { fade: 0.25 });
    p._lookoutCall = true;
    p._fogWork = null;
    this.calling.set(p, WATCH.callS);
    this._say([id, p], m, line, 'netter:whistle', d, delay, bank);
  }

  _say([id, p], m, line, ev, d, delay, bank) {
    const standIn = !/^netter/.test(id);
    const who = standIn ? String(id).toUpperCase() : 'FOG-NETTER';
    const rec = { t: +this.clock.toFixed(3), id, who, kind: m?.kind || null, d: d == null ? null : +d.toFixed(2), withinS: delay == null ? null : +delay.toFixed(3), bank: !!bank, standIn, ev, line: line ? line.join(' ') : null };
    this.warnings.push(rec);
    if (this.warnings.length > 64) this.warnings.shift();
    this.ctx.events?.emit?.(ev, { who, id, kind: rec.kind, d: rec.d, withinS: rec.withinS, bank: rec.bank, standIn, line });
    const pl = this.ctx.player?.position, g = p.group.position;
    if (line && (!pl || Math.hypot(pl.x - g.x, pl.z - g.z) <= WATCH.hear)) this.ctx.systemsGame?.present?.subtitle?.(line, who);
  }

  info() { return { nearest: Number.isFinite(this.nearest) ? +this.nearest.toFixed(1) : null, known: this.known, warnings: this.warnings.slice(-8) }; }
}
