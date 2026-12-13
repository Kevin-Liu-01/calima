/**
 * A LEVELER'S DAY AT THE MUSTER (Milestone 4 build-out 4, area C, behaviour; brief §6 FP6, FP7; bible §4 "Levelers never
 * fight"). Pure: no THREE, no DOM, so Node reads it. The figure is ../leveler-grey.js; ./index.js puts both in the world.
 *
 * WHAT A LEVELER DOES. It walks its pegged line, one foot on each peg at the locked 0.80 m stride, the staff planted at
 * every second step (../leveler.js LevelerWalk). At the line's end it stops, turns about, holds the staff plumb and stands
 * while the line is read (`sight`), then walks the line back. Every second pass it walks off the line to a banded tripod
 * at the same stride, stands at it reading the plumb bob (`read`), and walks back to the line's nearer end.
 *
 * BREA. A Leveler watches her while she is within WATCH_R: the hood and mask turn to her (never more than 63 deg off its
 * walk), for a few seconds at a time, then back to the line (it does not stare). If she stands on the line ahead of it,
 * it stops on its peg and waits, watching her, until she steps off: it never walks through her. It never speaks to her,
 * never follows her, and never stops its stride for anything else.
 *
 * THE STAFF LAMP (FP7; owner question Q3's default). One arrow through the lamp darkens it (`darken()`, called by
 * ./index.js when an arrow's flight crosses the lamp). Then the Leveler stops (STOP_S), lowers the staff (LOWER_S) and
 * walks back to the Muster's gathering place (`home`) at its stride, where it stands with the staff lowered and its head
 * bowed, and stays. The lamp never lights again this session. Nothing here touches a Screed: ./index.js tells the world
 * ('staff-lamp:dark' with the line's id) and the line record is the only thing between a Leveler and a Screed (FP8).
 *
 * `update(dt, her)` moves the record (`rec.position`, `rec.heading`) and the state; `pose()` is what the figure shows;
 * `log` keeps every state change { t, state } (bounded) and `walks` every foot fall (FP6's rows read it).
 */
import { LEVELER, LevelerWalk } from '../leveler.js';

export const DAY = Object.freeze({
  sightS: [3.5, 6],         // standing at a line's end, the staff plumb (s)*
  readS: [6, 10],           // at a tripod (s)*
  turnS: 1.2,               // the turn about at a line's end (s)
  tripodEvery: 2,           // a tripod visit after every second pass
  standOff: 0.9,            // where it stands at a tripod: this far off the tripod's foot (m)
  STOP_S: 0.6,              // FP7: the lamp put out, it stops
  LOWER_S: 1.0,             // then lowers the staff
  WATCH_R: 9,               // it watches her inside this (m)
  watchOnS: [2.5, 4],       // a look at her (s)
  watchOffS: [3, 6],        // then back to the line (s)
  blockR: 0.6,              // she stands on the line ahead within this of one of its next two pegs: it waits (m)
  headMax: 1.1,             // the most the hood turns from the body (rad)
});

/** A small seeded value in [0, 1) (no Math.random: a day plays the same every time). */
export const hash01 = (a, b) => { let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const span = (r, u) => r[0] + (r[1] - r[0]) * u;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/**
 * Pegs 0.80 m apart (3D, over the ground) along a polyline of points, from its first point; the last peg is the last full
 * stride short of (or on) the end, or (`exact`) the end itself. Every off-line walk is paced at the line's stride.
 * @param {ReadonlyArray<{x:number, z:number}>} pts @param {(x:number, z:number) => number} groundAt
 */
export function stridePath(pts, groundAt, exact = false) {
  const S = LEVELER.strideM;
  const out = [{ x: pts[0].x, y: groundAt(pts[0].x, pts[0].z), z: pts[0].z }];
  let seg = 1;
  while (seg < pts.length) {
    const p = out[out.length - 1], q = pts[seg];
    const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz);
    if (L < 1e-6) { seg++; continue; }
    const ux = dx / L, uz = dz / L;
    // the horizontal step that puts the next peg 0.80 m from this one over the ground
    let h = S;
    for (let k = 0; k < 4; k++) { const dy = groundAt(p.x + ux * h, p.z + uz * h) - p.y; h = Math.sqrt(Math.max(1e-6, S * S - dy * dy)); }
    if (h > L) {
      // past this corner: the next segment's point on a 0.80 m circle round p, if there is one
      if (seg + 1 >= pts.length) break;
      seg++;
      continue;
    }
    const x = p.x + ux * h, z = p.z + uz * h;
    out.push({ x, y: groundAt(x, z), z });
  }
  // `exact`: the end itself as the last foot fall (one short step), so a walk that ends on a line's peg lands on it
  const e = pts[pts.length - 1], l = out[out.length - 1];
  if (exact && Math.hypot(e.x - l.x, e.z - l.z) > 0.05) out.push({ x: e.x, y: groundAt(e.x, e.z), z: e.z });
  return out;
}

export class LevelerDay {
  /**
   * @param {{ id:string, position:{x:number,y:number,z:number}, heading:number, lamp:{lit:boolean,state:string} }} rec
   *   ../leveler.js makeLeveler's record
   * @param {{ line: { id:string, pegs: ReadonlyArray<{x:number,z:number}> }, tripods: ReadonlyArray<{id:string,x:number,z:number}>,
   *   home: {x:number,z:number}, groundAt: (x:number,z:number)=>number, seed?: number, start?: number }} o
   */
  constructor(rec, o) {
    this.rec = rec;
    this.line = o.line;
    this.groundAt = o.groundAt;
    this.tripods = o.tripods || [];
    this.home = o.home;
    this.seed = o.seed ?? 1;
    this.pegs = o.line.pegs.map((p) => ({ x: p.x, y: o.groundAt(p.x, p.z), z: p.z }));
    this.t = 0; this.n = 0; this.passes = 0;
    this.state = 'walk'; this.stateT = 0; this.stateEnd = Infinity;
    this.log = []; this.walks = []; this.blocked = 0; this.blockedS = 0;
    this.head = 0; this.watch = { on: false, t: 0, end: 0, k: 0 };
    this.low = 0; this.dark = false; this.darkAt = null; this.homeAt = null;
    this.sightYaw = 0;
    // start on the line: forward from its west end, or (start) part way along
    const k0 = Math.max(0, Math.min(this.pegs.length - 2, o.start ?? 0));
    this._walk(this.pegs.slice(k0), 'line');
  }

  _set(s, dur = Infinity) {
    this.state = s; this.stateT = 0; this.stateEnd = dur;
    this.log.push({ t: +this.t.toFixed(2), state: s });
    if (this.log.length > 400) this.log.shift();
  }

  _walk(pegs, what) {
    this.walk = new LevelerWalk(this.rec, pegs);
    this.walkWhat = what;
    this.walks.push(this.walk);
    if (this.walks.length > 40) this.walks.shift();
    this._set(what === 'home' ? 'return' : 'walk');
    this.rec.position.x = pegs[0].x; this.rec.position.y = pegs[0].y; this.rec.position.z = pegs[0].z;
    if (pegs.length > 1) this.rec.heading = Math.atan2(pegs[1].x - pegs[0].x, pegs[1].z - pegs[0].z);
  }

  /** The nearer end of its line from (x, z), and the pegs to walk from it to the other end. */
  _lineFrom(x, z) {
    const a = this.pegs[0], b = this.pegs[this.pegs.length - 1];
    return Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? this.pegs.slice() : this.pegs.slice().reverse();
  }

  /** One arrow through the staff lamp (FP7). Once only: a dark lamp stays dark. */
  darken() {
    if (this.dark) return false;
    this.dark = true; this.darkAt = this.t;
    this.rec.lamp.lit = false; this.rec.lamp.state = 'dark';
    this._set('stop', DAY.STOP_S);
    return true;
  }

  /** Is she standing on its way: within blockR of one of the next two pegs of the walk? */
  _blockedBy(her) {
    if (!her || !this.walk || this.walk.done) return false;
    const P = this.walk.pegs, i = this.walk.i;
    for (let k = i + 1; k <= Math.min(P.length - 1, i + 2); k++) if (Math.hypot(her.x - P[k].x, her.z - P[k].z) <= DAY.blockR) return true;
    return false;
  }

  /** @param {number} dt @param {{x:number, z:number} | null} her */
  update(dt, her = null) {
    this.t += dt; this.stateT += dt;
    const S = this.state;
    if (S === 'walk' || S === 'return') {
      const W = this.walk;
      // she stands on the line ahead: stop on the peg (or finish the step under way) and wait
      if (this._blockedBy(her) && W.u < 0.15) { W.u = 0; this.blocked++; this.blockedS += dt; this.waiting = true; }
      else { this.waiting = false; W.update(dt); }
      if (W.done) {
        if (S === 'return') { this.homeAt = this.t; this._set('home'); }
        else if (this.walkWhat === 'line') {
          this.passes++;
          // turn about (to face back down the line), then stand while the line is read
          this.turnFrom = this.rec.heading; this.turnTo = wrap(this.rec.heading + Math.PI);
          this._set('turn', DAY.turnS);
        } else if (this.walkWhat === 'tripod') {
          const T = this.atTripod;
          this.turnFrom = this.rec.heading; this.turnTo = Math.atan2(T.x - this.rec.position.x, T.z - this.rec.position.z);
          this._set('turn', DAY.turnS * 0.6);
          this.nextAfterTurn = 'read';
        } else {
          // back from a tripod to the line's end: on along the line
          this._walk(this._lineFrom(this.rec.position.x, this.rec.position.z), 'line');
        }
      }
    } else if (S === 'turn') {
      const u = Math.min(1, this.stateT / this.stateEnd), e = u * u * (3 - 2 * u);
      this.rec.heading = this.turnFrom + wrap(this.turnTo - this.turnFrom) * e;
      if (u >= 1) {
        const next = this.nextAfterTurn || 'sight';
        this.nextAfterTurn = null;
        this._set(next, span(next === 'read' ? DAY.readS : DAY.sightS, hash01(this.seed, this.n++)));
      }
    } else if (S === 'sight' || S === 'read') {
      if (this.stateT >= this.stateEnd) {
        const toTripod = S === 'sight' && this.tripods.length && this.passes % DAY.tripodEvery === 0;
        if (toTripod) {
          // the nearest tripod; it stands standOff short of the tripod's foot, on the side it comes from
          const g = this.rec.position;
          let T = this.tripods[0], bd = Infinity;
          for (const q of this.tripods) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < bd) { bd = d; T = q; } }
          this.atTripod = T;
          const u = { x: (g.x - T.x) / (bd || 1), z: (g.z - T.z) / (bd || 1) };
          const stand = { x: T.x + u.x * DAY.standOff, z: T.z + u.z * DAY.standOff };
          const P = stridePath([{ x: g.x, z: g.z }, stand], this.groundAt);
          if (P.length >= 2) this._walk(P, 'tripod'); else this._walk(this._lineFrom(g.x, g.z), 'line');
        } else if (S === 'read') {
          const g = this.rec.position, L = this._lineFrom(g.x, g.z);
          const P = stridePath([{ x: g.x, z: g.z }, L[0]], this.groundAt, true);
          if (P.length >= 2) this._walk(P, 'back'); else this._walk(L, 'line');
        } else {
          const g = this.rec.position;
          this._walk(this._lineFrom(g.x, g.z), 'line');
        }
      }
    } else if (S === 'stop') {
      if (this.stateT >= this.stateEnd) this._set('lower', DAY.LOWER_S);
    } else if (S === 'lower') {
      this.low = Math.min(1, this.stateT / DAY.LOWER_S);
      if (this.stateT >= this.stateEnd) {
        this.low = 1;
        const g = this.rec.position;
        const P = stridePath([{ x: g.x, z: g.z }, this.home], this.groundAt);
        if (P.length >= 2) this._walk(P, 'home'); else { this.homeAt = this.t; this._set('home'); }
      }
    }
    this._watch(dt, her);
  }

  /** The hood turns to her inside WATCH_R, a few seconds at a time; never past headMax from the body. */
  _watch(dt, her) {
    const g = this.rec.position, w = this.watch;
    let want = 0;
    const d = her ? Math.hypot(her.x - g.x, her.z - g.z) : Infinity;
    if (this.state === 'home') want = 0;
    else if (this.waiting && d < DAY.WATCH_R) { w.on = true; want = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading); }
    else if (d < DAY.WATCH_R) {
      w.t += dt;
      if (w.t >= w.end) { w.on = !w.on; w.t = 0; w.end = span(w.on ? DAY.watchOnS : DAY.watchOffS, hash01(this.seed + 31, w.k++)); }
      if (w.on) want = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading);
    } else { w.on = false; w.t = 0; w.end = 0; }
    if (Math.abs(want) > DAY.headMax + 0.6) want = 0;   // behind it: it does not crane round
    want = Math.max(-DAY.headMax, Math.min(DAY.headMax, want));
    this.head += (want - this.head) * Math.min(1, 3 * dt);
  }

  /** Is the hood on her now (within 0.25 rad of her bearing)? */
  watching(her) {
    if (!her) return false;
    const g = this.rec.position, b = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading);
    return Math.abs(b - this.head) < 0.25 && Math.abs(this.head) > 0.02;
  }

  /**
   * What the figure shows now: { phase, stride, staff: { foot, lift }, lowered, headYaw, bob, lampLit }.
   * The staff (FP6: planted every second step): planted at an even peg 0.40 m ahead of the hand, it stays on the ground
   * while the body passes it (one step: 0.40 m ahead to 0.40 m behind), then swings forward off the ground
   * through the next step.
   */
  pose() {
    const S = this.state, W = this.walk;
    const walking = (S === 'walk' || S === 'return') && W && !W.done && !this.waiting;
    const u = walking ? W.u : 0, i = W ? W.i : 0;
    const A = LEVELER.strideM / 2;
    let foot = 0, lift = 0;
    if (walking && S === 'walk') {
      const c = ((i % 2) + u) / 2;       // 0 at an even peg (the staff planted) .. 1 at the next even peg
      if (c < 0.5) foot = A - 2 * A * (c * 2);
      else { const v = (c - 0.5) * 2; foot = -A + 2 * A * v; lift = 0.07 * Math.sin(Math.PI * v); }
    } else if (S === 'turn' || S === 'sight' || S === 'read') foot = 0;
    // one object a Leveler, written in place (a frame allocates nothing)
    const o = this._pose || (this._pose = { phase: 0, stride: 0, staff: { foot: 0, lift: 0 }, lowered: 0, headYaw: 0, bob: 0, lampLit: true });
    o.phase = walking ? ((i % 2) + u) / 2 : 0;
    o.stride = walking ? 1 : S === 'turn' ? 0.3 : 0;
    o.staff.foot = foot; o.staff.lift = lift;
    o.lowered = this.low;
    o.headYaw = this.head;
    o.bob = walking ? -0.025 * Math.abs(Math.sin(Math.PI * u)) + 0.012 : S === 'home' ? -0.02 : 0;
    o.lampLit = !this.dark;
    return o;
  }
}

/**
 * CHAINMAN ISK AT THE MUSTER (bible §4, §6.2; brief §6 FP10). He stands at his place by the lines and never leaves it: he
 * never follows her. Inside ISK.FACE_R he turns to face her (the body at most TURN rad/s once she is more than 0.5 rad off,
 * the hood the rest of the way), looks at her a few seconds at a time and away to the lines; outside it he turns back to
 * the lines. He has no bark: he speaks only in "The Muster"'s scenes (area F's), and nothing here says a word.
 */
export const ISK = Object.freeze({ FACE_R: 10, TURN: 1.0, settle: 0.5 });

export class IskStand {
  /** @param {{ position:{x:number,y:number,z:number}, heading:number }} rec @param {{ rest: number, seed?: number }} o */
  constructor(rec, o) {
    this.rec = rec; this.rest = o.rest; this.seed = o.seed ?? 9; this.t = 0;
    this.home = { x: rec.position.x, z: rec.position.z };
    this.head = 0; this.turning = 0; this.state = 'stand';
    this.watch = { on: false, t: 0, end: 0, k: 0 };
    this.log = [];
  }

  update(dt, her) {
    this.t += dt;
    const g = this.rec.position;
    const d = her ? Math.hypot(her.x - g.x, her.z - g.z) : Infinity;
    const want = d < ISK.FACE_R ? Math.atan2(her.x - g.x, her.z - g.z) : this.rest;
    const off = wrap(want - this.rec.heading);
    // the body turns once she is well off to the side (and back to the lines when she goes)
    this.turning = Math.abs(off) > ISK.settle ? Math.sign(off) * Math.min(Math.abs(off), ISK.TURN * dt) : 0;
    this.rec.heading = wrap(this.rec.heading + this.turning);
    const st = d < ISK.FACE_R ? 'face' : 'stand';
    if (st !== this.state) { this.state = st; this.log.push({ t: +this.t.toFixed(2), state: st }); if (this.log.length > 100) this.log.shift(); }
    // the hood: on her a few seconds at a time, else along the lines
    const w = this.watch;
    let h = 0;
    if (d < ISK.FACE_R) {
      w.t += dt;
      if (w.t >= w.end) { w.on = !w.on; w.t = 0; w.end = span(w.on ? DAY.watchOnS : [2, 4], hash01(this.seed + 7, w.k++)); }
      if (w.on) h = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading);
      else {
        // away from her: back along the lines, or (when she stands toward the lines) a glance 0.8 rad to her other side
        const b = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading);
        h = wrap(this.rest - this.rec.heading);
        if (Math.abs(h - b) < 0.6) h = b + (b >= 0 ? -0.8 : 0.8);
      }
    } else { w.on = false; w.t = 0; w.end = 0; }
    h = Math.max(-DAY.headMax, Math.min(DAY.headMax, h));
    this.head += (h - this.head) * Math.min(1, 3 * dt);
  }

  /** Is the hood on her now? */
  watching(her) {
    if (!her) return false;
    const g = this.rec.position, b = wrap(Math.atan2(her.x - g.x, her.z - g.z) - this.rec.heading);
    return Math.abs(b - this.head) < 0.25;
  }

  /** He carries no lamp: nothing to put out. */
  darken() { return false; }

  pose() {
    const o = this._pose || (this._pose = { phase: 0, stride: 0, staff: { foot: 0, lift: 0 }, lowered: 0, headYaw: 0, bob: 0, lampLit: false });
    o.phase = this.turning ? (this.t * 0.8) % 1 : 0; o.stride = this.turning ? 0.25 : 0;
    o.headYaw = this.head;
    o.bob = 0.006 * Math.sin(this.t * 1.6);   // breath
    return o;
  }
}
