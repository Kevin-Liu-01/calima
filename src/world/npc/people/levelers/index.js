/**
 * THE LEVELERS AT THE MUSTER (Milestone 4 build-out 4, area C, behaviour; brief §6 FP5-FP8; bible §4). `ctx.people.levelers`.
 *
 * One Leveler walks each pegged line the Muster's layout names a Leveler for (src/world/sites/muster-layout.js LINES:
 * line-1 'leveler-2', line-2 'leveler-1', line-3 'leveler-3'), on its day (./day.js): the line at the locked 0.80 m
 * stride with the staff planted every second step, a stand at each end while the line is read, a walk to a tripod every
 * second pass. Each is a PERSON (../leveler.js makeLeveler: the persons seam; no attack table, no health field, no
 * weapon) and is drawn as the grey Leveler (../leveler-grey.js) until its look lands.
 *
 * STREAMED with her distance, and only where the Muster stands: when she comes within SPAWN_R of the lines and the Flank's
 * region is built (ctx.regionStreams.flank 'ready'; a probe or a frame sets `force`), gone past DESPAWN_R. Never in a
 * ?shot film unless forced (a frame stages its own moment).
 *
 * THE STAFF LAMP (FP7). Every frame, every arrow in flight (ctx.combat.arrows.list, read only) is swept from where it was
 * to where it is (its head ARROW_LEN ahead of its tail) against each lit lamp: a sweep within LAMP_R of a lamp's middle
 * puts that lamp out (day.darken()), and the world is told 'staff-lamp:dark' { leveler, line, screed, by, at }. The
 * arrow flies on (the lamp is glass in a cage: it does not stop it). A dark lamp stays dark for the session, through a
 * despawn and back. The Screed on that line is the instruments' business: they read the event and the line record
 * (FP8: nothing in this folder imports from src/instruments/).
 *
 *   levelers.list            the live records (makeLeveler's), each with `day` (./day.js) and `grey` (the figure)
 *   levelers.byId(id)        a live record ('isk' too), or null
 *   levelers.isk             Chainman Isk's record while the Muster stands (./day.js IskStand: he stands at ISK_AT, turns
 *                            to face her inside 10 m, never leaves his place, says nothing outside his quest's scenes)
 *   levelers.darken(id, by)  put a lamp out (what an arrow through it does; a probe's way in)
 *   levelers.lampAt(id)      the lamp's middle in the world { x, y, z }, or null
 *   levelers.dark            the ids whose lamps are out this session
 *   levelers.stats           { spawns, despawns, lampsOut, sweeps }
 */
import * as THREE from 'three';
import { LINES, TRIPODS, GATES, LINES_BOX } from '../../../sites/muster-layout.js';
import { heightAt } from '../../../island/recipe.js';
import { makeLeveler, removeLeveler } from '../leveler.js';
import { buildLevelerGrey } from '../leveler-grey.js';
import { LevelerDay, IskStand } from './day.js';

/** The middle of the Muster's lines (engine x, z). */
export const MUSTER_CENTRE = Object.freeze({ x: (LINES_BOX.x0 + LINES_BOX.x1) / 2, z: (LINES_BOX.z0 + LINES_BOX.z1) / 2 });
/** Standing within SPAWN_R of the lines' middle (m), gone past DESPAWN_R. */
export const SPAWN_R = 160, DESPAWN_R = 230;
/** A Leveler whose lamp is out walks back here: the Muster's south gate, on the bench outside the working ground. */
export const HOME = Object.freeze({ x: GATES.south.x, z: GATES.south.z + 1.5 });
/**
 * An arrow's sweep within this of a lamp's middle puts it out (m): the lamp's cage (0.05 m) and its glow, as generous as
 * a small weak point on an Instrument (src/core/hitHulls.js sweeps lamps and vials up to 0.35 m). The lamp rides 0.77 m
 * over the hand on a staff that rocks with the stride, so it sways about 0.25 m each way while the Leveler walks.
 */
export const LAMP_R = 0.16;
/** The arrow's head ahead of its tail (m; src/combat/arrows.js ARROW_LEN). */
const ARROW_LEN = 0.78;

/**
 * (build-out 4) Chainman Isk's place: by the lines' east ends, 3 m past line-2's last peg, looking back west along them (the
 * quest's 'isk' anchor; his look is not built: the grey figure without staff or lamp, his chain at the hip).
 */
export const ISK_AT = Object.freeze({ x: LINES_BOX.x1 + 3, z: (LINES_BOX.z0 + LINES_BOX.z1) / 2, rest: -Math.PI / 2 });

/** Who walks which line: every line the layout names a Leveler for, each its own seed and starting peg. */
export function posts() {
  return LINES.filter((l) => l.leveler).map((l, k) => ({ id: l.leveler, line: l, seed: 7001 + k * 131, start: [6, 0, 12][k % 3] }));
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _l = new THREE.Vector3(), _d = new THREE.Vector3();

/** Distance from point p to the segment a-b (THREE vectors). */
function segDist(p, a, b) {
  _d.subVectors(b, a);
  const L2 = _d.lengthSq();
  const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((p.x - a.x) * _d.x + (p.y - a.y) * _d.y + (p.z - a.z) * _d.z) / L2)) : 0;
  return Math.hypot(a.x + _d.x * t - p.x, a.y + _d.y * t - p.y, a.z + _d.z * t - p.z);
}

export class LevelerSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.list = [];
    this.state = 'out';
    this.force = false;
    this.dark = new Set();
    this.stats = { spawns: 0, despawns: 0, lampsOut: 0, sweeps: 0 };
    this.group = new THREE.Group();
    this.group.name = 'levelers';
    this._prev = new WeakMap();   // arrow -> its tail last frame { x, y, z }
    this._her = { x: 0, z: 0 };
  }

  live() { return this.force || !this.ctx.params?.has?.('shot'); }
  byId(id) { return id === 'isk' ? this.isk || null : this.list.find((r) => r.id === id) || null; }
  groundAt(x, z) { const T = this.ctx.terrain; return T?.getHeight ? T.getHeight(x, z) : heightAt(x, z); }
  /** Is the Muster built (the Flank's region ready), or forced? */
  musterStands() { return this.force || this.ctx.regionStreams?.flank?.state === 'ready'; }

  spawn() {
    const g = (x, z) => this.groundAt(x, z);
    // (the first film found them drawn nowhere: the group was never in the scene)
    if (!this.group.parent && this.ctx.scene?.add) this.ctx.scene.add(this.group);
    for (const P of posts()) {
      const rec = makeLeveler(P.id, { x: P.line.pegs[0].x, y: g(P.line.pegs[0].x, P.line.pegs[0].z), z: P.line.pegs[0].z });
      rec.line = P.line.id;
      rec.day = new LevelerDay(rec, { line: P.line, tripods: TRIPODS, home: HOME, groundAt: g, seed: P.seed, start: P.start });
      if (this.dark.has(P.id)) {
        // a lamp put out earlier this session stays out: it stands at the gathering place, staff lowered
        rec.day.darken(); rec.day.low = 1; rec.day.state = 'home';
        rec.position.x = HOME.x + (this.list.length - 1) * 1.1; rec.position.z = HOME.z; rec.position.y = g(rec.position.x, rec.position.z);
      }
      rec.grey = buildLevelerGrey();
      rec.grey.root.name = `m4-leveler-${P.id}`;   // one name a Leveler (a frame's subject names the one it films)
      rec.grey.root.userData.person = P.id;
      rec.group = rec.grey.root;
      this.group.add(rec.grey.root);
      this.list.push(rec);
      this.stats.spawns++;
    }
    // Chainman Isk: a person (no attack table, no health field, no weapon), no lamp, standing at his place
    const ik = makeLeveler('isk', { x: ISK_AT.x, y: g(ISK_AT.x, ISK_AT.z), z: ISK_AT.z });
    ik.calling = 'chainman'; ik.lamp = { lit: false, state: 'none', colour: null }; ik.heading = ISK_AT.rest;
    ik.day = new IskStand(ik, { rest: ISK_AT.rest, seed: 4417 });
    ik.grey = buildLevelerGrey({ isk: true });
    ik.grey.root.userData.person = 'isk';
    ik.group = ik.grey.root;
    this.group.add(ik.grey.root);
    this.isk = ik;
    this.stats.spawns++;
    if (!this.group.parent && this.ctx.scene) this.ctx.scene.add(this.group);
    this.state = 'in';
  }

  despawnAll() {
    for (const r of this.list) { removeLeveler(r); r.grey.dispose(); this.stats.despawns++; }
    this.list.length = 0;
    if (this.isk) { removeLeveler(this.isk); this.isk.grey.dispose(); this.isk = null; this.stats.despawns++; }
    this.group.removeFromParent();
    this.state = 'out';
  }

  /** Put a Leveler's lamp out (an arrow through it; a probe). Returns whether it was lit. */
  darken(id, by = 'arrow', at = null) {
    const r = this.byId(id);
    if (!r || !r.day.darken()) return false;
    this.dark.add(id);
    this.stats.lampsOut++;
    const line = LINES.find((l) => l.id === r.line);
    const p = at || this.lampAt(id);
    this.ctx.events?.emit?.('staff-lamp:dark', { leveler: id, line: r.line, screed: line?.screed ?? null, by, at: p ? { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) } : null });
    return true;
  }

  lampAt(id) { const r = this.byId(id); if (!r) return null; r.grey.lampAt(_l); return { x: _l.x, y: _l.y, z: _l.z }; }

  /** Every arrow in flight, swept from last frame's tail to this frame's head, against each lit lamp. */
  _sweepArrows() {
    const A = this.ctx.combat?.arrows?.list;
    if (!A) return;
    for (let i = 0; i < A.length; i++) {
      const a = A[i];
      if (a.mode !== 'fly' || !a.pos) { this._prev.delete(a); continue; }
      let pv = this._prev.get(a);
      if (!pv) { pv = { x: a.pos.x, y: a.pos.y, z: a.pos.z, fresh: true }; this._prev.set(a, pv); }
      const sp = a.vel ? a.vel.length() : 0;
      _a.set(pv.x, pv.y, pv.z);
      _b.copy(a.pos);
      if (sp > 1e-6) _b.addScaledVector(a.vel, ARROW_LEN / sp);
      this.stats.sweeps++;
      for (let k = 0; k < this.list.length; k++) {
        const r = this.list[k];
        if (r.day.dark) continue;
        r.grey.lampAt(_l);
        if (segDist(_l, _a, _b) <= LAMP_R) this.darken(r.id, a.type || 'arrow', _l);
      }
      pv.x = a.pos.x; pv.y = a.pos.y; pv.z = a.pos.z;
    }
  }

  update(dt) {
    if (!this.live()) return;
    const pl = this.ctx.player?.position;
    if (pl) {
      const d = Math.hypot(pl.x - MUSTER_CENTRE.x, pl.z - MUSTER_CENTRE.z);
      if (this.state === 'out' && d < SPAWN_R && this.musterStands()) this.spawn();
      else if (this.state === 'in' && (d > DESPAWN_R || !this.musterStands())) this.despawnAll();
    }
    if (this.state !== 'in') return;
    const her = pl ? (this._her.x = pl.x, this._her.z = pl.z, this._her) : null;
    for (let k = 0; k < this.list.length; k++) {
      const r = this.list[k];
      r.day.update(dt, her);
      const pose = r.day.pose();
      r.grey.place(r, pose.phase, pose);
    }
    if (this.isk) { this.isk.day.update(dt, her); const q = this.isk.day.pose(); this.isk.grey.place(this.isk, q.phase, q); }
    this._sweepArrows();
  }

  info() {
    return { state: this.state, dark: [...this.dark], stats: { ...this.stats }, isk: this.isk ? { x: +this.isk.position.x.toFixed(2), z: +this.isk.position.z.toFixed(2), heading: +this.isk.heading.toFixed(2), state: this.isk.day.state } : null, levelers: this.list.map((r) => ({ id: r.id, line: r.line, state: r.day.state, passes: r.day.passes, lamp: r.lamp.state, x: +r.position.x.toFixed(2), z: +r.position.z.toFixed(2), head: +r.day.head.toFixed(2) })) };
  }

  dispose() { this.despawnAll(); this.group.parent?.remove(this.group); }
}
