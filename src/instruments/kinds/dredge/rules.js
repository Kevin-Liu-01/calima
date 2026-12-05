/**
 * THE DREDGE'S RULES (Milestone 4 wave 1, area E; brief §8 DR2-DR8). Pure: no THREE, no DOM, so Node reads it. The grey
 * hull (./grey.js) and later the live kind only draw what these rules say.
 *
 *   A RIGID TRAIN (DR3). The front drum walks a path. Every other drum is placed where the path itself puts it: drum i's
 *   centre is `pitch * i` metres behind the front along the path, and its heading is the chord between its own front
 *   and back on the path. So a joint bends exactly as far as the path turns between two drums, and on a straight path
 *   every joint reads 0. There is no wave: nothing is added on top of the path.
 *   ABOVE THE GROUND (DR2). Each drum's axis stands `axisY` over the HIGHEST ground under any of its parts (sampled every
 *   0.25 m over its footprint), so its lowest point is never under the sand. The brain has no hidden state.
 *   LEGS BY RULE (DR3). Pair i steps at a fixed phase i/2 (mod 1) of one gait clock that runs with distance walked.
 *   COUPLINGS (DR6). Six. Break one and every drum behind the FIRST break winds down and is inert inside 1.0 s, and
 *   stays inert; the front keeps walking.
 *   HAUL TAUT (DR4). Only when she stands inside a paid-out loop and the reel is on: the loop lifts and sings for 1.2 s
 *   (the cue fires on the same tick the lift starts), then snaps. At the snap: inside the loop, one knockdown and the
 *   damage; outside, nothing. A person inside a loop gets an event too, and the persons law drops it.
 *   THE OTHER THREE (DR5). Coil Sweep, Cutter Drag and Cable Lash: each has a wind-up >= 0.5 s read from the lamp
 *   (hostile, steady, brighter) and a reach written here.
 *   THE REEL (DR7). Pried off: Haul Taut is never chosen again.
 *   ITS WORK (DR8). It walks its stops in order, stops >= 20 s at each, pays out a loop there and takes the oldest up.
 *   Calm unless she is inside 12 m or strikes it.
 *
 * Values marked * are starting values (rule 29): frozen at the end of wave 1 from the blockout.
 */
import { TRAIN, SEG_BELOW, SEG_REACH } from './form.js';
import { HAUL_LIFT_S, loopShape, payOut, takeUp, loopAt, startHaul, stepLoops, LOOPS } from './cable.js';
import { DREDGE_CUES } from './cues.js';
import { ANCHORS } from '../../../world/sites/pinned-layout.js';

export const DREDGE_RULES = Object.freeze({
  speed: 0.9,               // m/s while it walks*
  strideM: 0.9,             // one gait cycle per 0.9 m walked*
  stepLift: 0.12,           // a foot's lift in its swing (m)*
  stopS: 20,                // DR8: >= 20 s at each stop*
  maxLoops: 3,              // loops left on the sand at once; the oldest is taken up*
  loopR: 2.0,               // a loop is 4 m across (DR0's roll question)*
  wakeR: 12,                // DR8: calm unless she is inside 12 m*
  inertS: 0.6,              // DR6: the rear winds down in 0.6 s (bar 1.0 s)
  couplingHp: 120,          // each coupling*
  haul: Object.freeze({ liftS: HAUL_LIFT_S, damage: 30, knockdown: true, coolS: 8 }),   // the bible gives no number: 30*
  coil: Object.freeze({ windupS: 0.6, reachM: 4.0, damage: 14, coolS: 5 }),             // the train sweeps its loose coil sideways*
  drag: Object.freeze({ windupS: 0.7, reachM: 3.0, damage: 20, coolS: 6 }),             // the cutter rolls forward along the sand*
  lash: Object.freeze({ windupS: 0.5, reachM: 7.0, damage: 12, coolS: 4 }),             // a length of cable flicked off the reel*
});

/* ------------------------------------------------------------------ the path ------------------------------------------ */

/**
 * A walkable line: a closed or open polyline with arc length. `at(s)` gives the point and the unit tangent at distance s
 * (a closed path wraps; an open one clamps).
 * @param {ReadonlyArray<{x:number,z:number}>} pts
 * @param {boolean} [closed]
 */
export function makePath(pts, closed = true) {
  const P = closed ? [...pts, pts[0]] : [...pts], cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const len = cum[cum.length - 1];
  function at(s) {
    if (closed) s = ((s % len) + len) % len; else s = Math.max(0, Math.min(len, s));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], L = cum[hi] - cum[lo] || 1, u = (s - cum[lo]) / L;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, tx: (b.x - a.x) / L, tz: (b.z - a.z) / L };
  }
  /** Is (x, z) inside the closed line? (an open path has no inside) */
  function inside(x, z) {
    if (!closed) return false;
    let c = false;
    for (let i = 0, j = P.length - 2; i < P.length - 1; j = i++) {
      const a = P[i], b = P[j];
      if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
    }
    return c;
  }
  /** The arc distance of the path's point nearest (x, z). */
  function nearestS(x, z) {
    let best = Infinity, bs = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)), d = Math.hypot(a.x + dx * u - x, a.z + dz * u - z);
      if (d < best) { best = d; bs = cum[i - 1] + u * Math.sqrt(L2); }
    }
    return bs;
  }
  return Object.freeze({ pts: P, cum, len, closed, at, inside, nearestS });
}

/** Chaikin's corner cutting on a closed line, `n` times: rounds every corner, keeps the straights. */
function chaikin(pts, n) {
  let P = pts;
  for (let k = 0; k < n; k++) {
    const Q = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      Q.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    P = Q;
  }
  return P;
}

/** Resample a closed line every `step` m. */
function resample(pts, step) {
  const path = makePath(pts), out = [];
  for (let s = 0; s < path.len - 1e-6; s += step) { const q = path.at(s); out.push({ x: q.x, z: q.z }); }
  return out;
}

/**
 * THE ANCHOR ROUND (DR8): the Dredge walks the twelve anchors in order. Each anchor's cable runs from its disc on the
 * wall straight down the beach to the sea. The Dredge's stop for an anchor is ON that cable, at least `inset` m up the
 * beach from where it meets the sea's 1.1 m line. The 1.1 m line is ragged (it jumps 12 m across between two cables 5 m
 * apart), so the stops are slid up their cables to a smooth line (a running mean of the landward envelope), so no
 * joint has to bend sharply. The round goes out along the stops, turns on a half circle, comes back `width` m from the
 * way out on the wall's side, and turns again: the train never turns on the spot. Its loops lie in the strip between the two legs.
 * @param {ReadonlyArray<{id:string,x:number,z:number,seaEnd:{x:number,z:number}}>} anchors  in walking order
 */
export function anchorRound(anchors, { inset = 5, width = 12 } = {}) {
  const n = anchors.length;
  const u = anchors.map((a) => { const dx = a.x - a.seaEnd.x, dz = a.z - a.seaEnd.z, L = Math.hypot(dx, dz) || 1; return { x: dx / L, z: dz / L }; });
  // how far up its cable each stop stands: at least `inset`, then the landward envelope over two cables each side,
  // then a running mean over five (re-held at the envelope so no stop comes nearer the sea than `inset`)
  const base = anchors.map((a, i) => ({ x: a.seaEnd.x + u[i].x * inset, z: a.seaEnd.z + u[i].z * inset }));
  const along = (i, p) => (p.x - anchors[i].seaEnd.x) * u[i].x + (p.z - anchors[i].seaEnd.z) * u[i].z;
  const env = base.map((_, i) => { let t = inset; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) t = Math.max(t, inset + (base[j].x - base[i].x) * u[i].x); return t; });
  const tt = env.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += env[j]; c++; } return Math.max(inset, s / c); });
  const stops = anchors.map((a, i) => ({ id: a.id, x: a.seaEnd.x + u[i].x * tt[i], z: a.seaEnd.z + u[i].z * tt[i], up: along(i, base[i]) }));
  const out = stops.map((p) => ({ x: p.x, z: p.z }));
  // the way back runs `width` m from the way out, square to it, on the wall's side (the out leg runs slantwise across the
  // cables where the sea's edge does, so "up the cable" would put the two legs nearly on top of each other)
  const back = stops.map((p, i) => {
    const a = stops[Math.max(0, i - 1)], b = stops[Math.min(n - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1;
    let nx = -tz / L, nz = tx / L;
    if (nx * u[i].x + nz * u[i].z < 0) { nx = -nx; nz = -nz; }
    return { x: p.x + nx * width, z: p.z + nz * width };
  });
  // the two turns: half circles on the line between a stop and its back point, bulging away from the round
  const cap = (p, q, away) => {
    const cx = (p.x + q.x) / 2, cz = (p.z + q.z) / 2, r = Math.hypot(q.x - p.x, q.z - p.z) / 2, a0 = Math.atan2(p.z - cz, p.x - cx), pts = [];
    // turn through the side the `away` vector points to
    const sgn = Math.sign(Math.cos(a0 + Math.PI / 2) * away.x + Math.sin(a0 + Math.PI / 2) * away.z) || 1;
    for (let k = 1; k < 24; k++) { const a = a0 + sgn * (k / 24) * Math.PI; pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }); }
    return pts;
  };
  const dirEnd = { x: out[n - 1].x - out[n - 2].x, z: out[n - 1].z - out[n - 2].z }, dirStart = { x: out[0].x - out[1].x, z: out[0].z - out[1].z };
  const loop = [...out, ...cap(out[n - 1], back[n - 1], dirEnd), ...back.slice().reverse(), ...cap(back[0], out[0], dirStart)];
  const pts = resample(chaikin(resample(loop, 0.5), 3), 0.25);
  return { pts, stops };
}

/**
 * A stadium (two straights joined by two half circles), sampled every `step` m: the closed work round.
 * @param {{x:number,z:number}} c centre  @param {number} half the straights' half length (along z)  @param {number} r
 */
export function stadium(c, half, r, step = 0.25) {
  const pts = [];
  const arc = (cx, cz, a0) => { const n = Math.ceil((Math.PI * r) / step); for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI; pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }); } };
  const line = (x, z0, z1) => { const n = Math.ceil(Math.abs(z1 - z0) / step); for (let k = 0; k < n; k++) pts.push({ x, z: z0 + ((z1 - z0) * k) / n }); };
  line(c.x + r, c.z - half, c.z + half);          // the east straight, walking +z
  arc(c.x, c.z + half, 0);                        // the north end
  line(c.x - r, c.z + half, c.z - half);          // the west straight, walking -z
  arc(c.x, c.z - half, Math.PI);                  // the south end
  return pts;
}

/* ----------------------------------------------------------- where it works (row 0) ----------------------------------- */

/**
 * DR0, row 0 (recorded). The brief puts the 12 m train "on the built waterline below the Pinned Cliff". At first there was
 * no waterline there, and no anchor; the default was a stadium on the black-sand strip west of the cliff (kept below as
 * the fallback, for a build with no anchors). Area D's blockout (3a5973d7) laid the twelve anchors with their cables to
 * the 1.1 m line, so the Dredge now walks THE ANCHOR ROUND (`anchorRound`): out along the twelve cables 5 m up the beach
 * from the 1.1 m line, back 10 m further up, stopping at each anchor's cable in order.
 */
export const DREDGE_PLACE = Object.freeze({
  region: 'flank', centre: Object.freeze({ x: -392, z: -104 }), half: 12, r: 5,
  // the fallback's four work stops, as fractions of its length
  stopsAt: Object.freeze([0.25, 0.5, 0.75, 1.0]),
  muster: Object.freeze({ x: -283, z: -160 }),       // the Muster (site leveler-muster)
});

/**
 * The Dredge's work round and its stops (arc distances for the FRONT drum, set so its middle drum stands on the stop):
 * the anchor round when the twelve anchors exist, else the fallback stadium.
 * @returns {{ path: ReturnType<typeof makePath>, stops: number[], kind: 'anchors'|'stadium', stopPts: Array<{x:number,z:number,id?:string}> }}
 */
export function workRound(anchors = ANCHORS) {
  if (anchors && anchors.length >= 2) {
    const R = anchorRound(anchors), path = makePath(R.pts);
    return { path, kind: 'anchors', stopPts: R.stops, stops: R.stops.map((p) => (path.nearestS(p.x, p.z) + 3 * TRAIN.pitch) % path.len) };
  }
  const path = makePath(stadium(DREDGE_PLACE.centre, DREDGE_PLACE.half, DREDGE_PLACE.r));
  const stops = DREDGE_PLACE.stopsAt.map((f) => f * path.len);
  return { path, kind: 'stadium', stops, stopPts: stops.map((s) => path.at(s - 3 * TRAIN.pitch)) };
}

/* -------------------------------------------------------------- the pose ---------------------------------------------- */

/**
 * The train's pose with its front drum at distance `s` along `path`.
 * @param {ReturnType<typeof makePath>} path
 * @param {number} s
 * @param {(x:number, z:number) => number} groundAt
 * @param {Array<{x:number,y:number,z:number,yaw:number,joint:number}>} [out]
 */
export function trainPose(path, s, groundAt, out = []) {
  const { pitch, drumL, axisY } = TRAIN;
  for (let i = 0; i < 7; i++) {
    const si = s - i * pitch;
    const f = path.at(si + drumL / 2), b = path.at(si - drumL / 2), c = path.at(si);
    const yaw = Math.atan2(f.x - b.x, f.z - b.z);
    // the drum's centre on its own chord's middle, slid onto the path's point (they differ by the sagitta, < 2 cm at r 5 m)
    const x = c.x, z = c.z;
    const y = groundUnder(x, z, yaw, i, groundAt) + axisY;
    const o = out[i] || (out[i] = { x: 0, y: 0, z: 0, yaw: 0, joint: 0 });
    o.x = x; o.y = y; o.z = z; o.yaw = yaw; o.joint = 0;
    if (i > 0) o.joint = wrap(out[i - 1].yaw - yaw);
  }
  return out;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The highest ground under any part of segment i placed at (x, z, yaw): sampled every 0.25 m over its footprint. */
export function groundUnder(x, z, yaw, i, groundAt) {
  const R = SEG_REACH[i], sx = Math.sin(yaw), cz = Math.cos(yaw);
  let hi = -Infinity;
  for (let v = -R.back; v <= R.front + 1e-6; v += 0.25) {
    for (let u = -R.side; u <= R.side + 1e-6; u += 0.25) {
      const h = groundAt(x + u * cz + v * sx, z - u * sx + v * cz);
      if (h > hi) hi = h;
    }
  }
  return hi;
}

/** The lowest point of segment i's hull over the ground under it (m): the DR2 reading. */
export function clearanceOf(seg, i, groundAt) {
  return seg.y - SEG_BELOW[i] - groundUnder(seg.x, seg.z, seg.yaw, i, groundAt);
}

/**
 * The legs: pair i at phase (i / 2) mod 1 of the gait clock. Returns each foot's lift (m) and whether it stands.
 * A foot stands for 0.6 of its cycle and swings for 0.4.
 * @param {number} gait  the gait clock (cycles; grows with distance walked)
 */
export function legLifts(gait, out = []) {
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 2; k++) {
      const ph = (((gait + i / 2 + k / 2) % 1) + 1) % 1;
      const swing = ph >= 0.6, lift = swing ? Math.sin(((ph - 0.6) / 0.4) * Math.PI) * DREDGE_RULES.stepLift : 0;
      out[i * 2 + k] = { pair: i, side: k ? 'L' : 'R', phase: ph, lift, stands: !swing };
    }
  }
  return out;
}

/* -------------------------------------------------------------- the brain --------------------------------------------- */

/**
 * The Dredge's brain. `step(dt, her)` advances it; `her` is { x, z } (or null when she is not in the region).
 * Events go out through `emit(type, payload)`: 'cue' { id }, 'damage' { target, amount, knockdown, attack }.
 */
export class DredgeBrain {
  /**
   * @param {object} o
   * @param {ReturnType<typeof makePath>} o.path
   * @param {(x:number, z:number) => number} o.groundAt
   * @param {(type:string, payload:any) => void} [o.emit]
   * @param {() => ReadonlyArray<{x:number,z:number}>} [o.people]  persons near (a Leveler); they are never targets
   * @param {number} [o.s] start distance along the path
   */
  constructor({ path, groundAt, emit = () => {}, people = () => [], s = 0, stops = null }) {
    this.path = path; this.groundAt = groundAt; this.emit = emit; this.people = people;
    this._stops = stops ? [...stops] : DREDGE_PLACE.stopsAt.map((f) => f * path.len);
    this.t = 0; this.s = s; this.gait = 0;
    this.state = 'walk';            // 'walk' | 'stop' | 'windup' | 'attack'  (never hidden; alive until it dies)
    this.lamp = 'calm';             // 'calm' | 'wary' | 'hostile' | 'dark'
    this.alive = true; this.visible = true;
    this.reel = true;               // DR7: false once Pried off
    this.couplings = Array.from({ length: 6 }, () => ({ hp: DREDGE_RULES.couplingHp, broken: false, brokeAt: -1 }));
    this.inertFrom = 7;             // the first drum behind the first break (7: none broken)
    this.inertAtOf = Array(7).fill(Infinity);   // when each drum goes inert
    this.frozen = Array(7).fill(null);          // each inert drum's last pose, held from then on
    this.stopIdx = 0; this.stopT = 0; this.loopIds = [];
    this.attack = null;             // { id, t0, windupS, loopId? }
    this.cool = { haul: 0, coil: 0, drag: 0, lash: 0 };
    this.struck = false;            // she struck it: it wakes whatever the distance
    this.pose = trainPose(path, this.s, groundAt);
    this.legs = legLifts(0);
    this.decisions = [];            // every attack choice: { t, id }
  }

  /** The stops as distances along the path. */
  get stops() { return this._stops; }

  /** She struck it (an arrow, a lance): it wakes. */
  struckBy() { this.struck = true; }

  /** Damage on a coupling (0-5). The first break makes the rear inert inside 1.0 s. */
  hitCoupling(k, amount) {
    const c = this.couplings[k];
    if (!c || c.broken) return false;
    c.hp -= amount;
    if (c.hp > 0) return false;
    c.broken = true; c.brokeAt = this.t;
    this.emit('cue', { id: DREDGE_CUES.couplingBreak, t: this.t, coupling: k });
    this.inertFrom = Math.min(this.inertFrom, k + 1);
    for (let i = k + 1; i < 7; i++) this.inertAtOf[i] = Math.min(this.inertAtOf[i], this.t + DREDGE_RULES.inertS);
    return true;
  }

  /** The reel Pried off (DR7): bronze cable x3, and Haul Taut is never chosen again. */
  pryReel() { if (!this.reel) return 0; this.reel = false; this.emit('cue', { id: DREDGE_CUES.reelPried, t: this.t }); return 3; }

  /** Is drum i inert now? */
  inert(i) { return this.t >= this.inertAtOf[i]; }

  step(dt, her) {
    if (!this.alive) return;
    this.t += dt;
    const R = DREDGE_RULES, d = her ? Math.hypot(her.x - this.pose[0].x, her.z - this.pose[0].z) : Infinity;
    const awake = this.struck || d <= R.wakeR;
    for (const k of Object.keys(this.cool)) this.cool[k] = Math.max(0, this.cool[k] - dt);

    // the loops: a lifting loop snaps at 1.2 s
    for (const id of stepLoops(this.t)) this._snap(id, her);

    if (this.attack) this._stepAttack(her);
    else if (awake) this._choose(her, d);

    const lampWas = this.lamp;
    this.lamp = this.attack ? 'hostile' : awake ? 'wary' : 'calm';
    if (this.lamp !== lampWas) this.emit('cue', { id: DREDGE_CUES[this.lamp], t: this.t });

    // work: walk the round, stop at each stop, pay out there (it keeps working while wary; it halts in an attack)
    if (!this.attack) this._work(dt);
    this._pose();
  }

  _work(dt) {
    const R = DREDGE_RULES, stops = this.stops, len = this.path.len;
    if (this.state === 'stop') {
      this.stopT += dt;
      if (this.stopT >= R.stopS) { this.state = 'walk'; this.stopIdx = (this.stopIdx + 1) % stops.length; this.emit('cue', { id: DREDGE_CUES.walk, t: this.t }); }
      return;
    }
    this.state = 'walk';
    const lap = Math.floor(this.s / len), target = lap * len + stops[this.stopIdx];
    const want = target > this.s ? target : target + len;
    const ds = Math.min(R.speed * dt, want - this.s);
    this.s += ds; this.gait += ds / R.strideM;
    if (want - this.s < 1e-6) { this.state = 'stop'; this.stopT = 0; this.emit('cue', { id: DREDGE_CUES.stop, t: this.t }); this._payOut(); }
  }

  /** At a stop: lay a loop inside the round beside the middle drums; take the oldest up past maxLoops. */
  _payOut() {
    const mid = this.pose[3];
    // to the round's inside from the middle drum (the side whose point 1 m out lies inside the closed round): 0.4 m clear
    // of its legs, plus the loop's radius
    const rx = Math.cos(mid.yaw), rz = -Math.sin(mid.yaw), sgn = this.path.inside(mid.x + rx, mid.z + rz) ? 1 : -1;
    const off = 0.8 + 0.4 + DREDGE_RULES.loopR, x = mid.x + rx * sgn * off, z = mid.z + rz * sgn * off;
    const id = payOut(loopShape(x, z, mid.yaw, DREDGE_RULES.loopR, DREDGE_RULES.loopR), this.groundAt);
    if (!id) return;
    this.loopIds.push(id);
    this.emit('cue', { id: DREDGE_CUES.payOut, t: this.t, loop: id });
    while (this.loopIds.length > DREDGE_RULES.maxLoops) { takeUp(this.loopIds.shift()); this.emit('cue', { id: DREDGE_CUES.takeUp, t: this.t }); }
  }

  _choose(her, d) {
    if (!her) return;
    const R = DREDGE_RULES, front = this.pose[0];
    const L = loopAt(her);
    let pick = null;
    if (L && this.reel && this.cool.haul <= 0 && L.state === 'slack' && this.loopIds.includes(L.id)) pick = { id: 'haul', windupS: 0, loopId: L.id };
    else {
      // her place in the front drum's frame
      const sx = Math.sin(front.yaw), cz = Math.cos(front.yaw), rx = her.x - front.x, rz = her.z - front.z;
      const along = rx * sx + rz * cz, across = rx * cz - rz * sx;
      if (along > 0 && along <= R.drag.reachM && Math.abs(across) < 1.5 && this.cool.drag <= 0) pick = { id: 'drag', windupS: R.drag.windupS };
      // the coil is swept off the train's flank: its reach is read from the nearest working drum
      else if (this._nearestDrum(her) <= R.coil.reachM && this.cool.coil <= 0) pick = { id: 'coil', windupS: R.coil.windupS };
      else if (this.reel && Math.hypot(her.x - this.pose[6].x, her.z - this.pose[6].z) <= R.lash.reachM && this.cool.lash <= 0) pick = { id: 'lash', windupS: R.lash.windupS };
    }
    if (!pick) return;
    this.decisions.push({ t: this.t, id: pick.id });
    this.attack = { ...pick, t0: this.t };
    this.state = pick.windupS > 0 ? 'windup' : 'attack';
    if (pick.id === 'haul') {
      startHaul(pick.loopId, this.t);
      this.emit('cue', { id: DREDGE_CUES.haulSing, t: this.t, loop: pick.loopId });
    } else this.emit('cue', { id: DREDGE_CUES[`${pick.id}Windup`], t: this.t });
  }

  /** Her distance to the nearest drum that is not inert (m). */
  _nearestDrum(p) {
    let d = Infinity;
    for (let i = 0; i < 7; i++) if (!this.inert(i)) d = Math.min(d, Math.hypot(p.x - this.pose[i].x, p.z - this.pose[i].z));
    return d;
  }

  _stepAttack(her) {
    const A = this.attack, R = DREDGE_RULES;
    if (A.id === 'haul') return;                     // the loop's own clock ends it (_snap)
    const into = this.t - A.t0;
    if (into < A.windupS) return;
    // the strike: one reading of reach at the end of the wind-up
    const spec = R[A.id], front = this.pose[0], back = this.pose[6];
    const from = A.id === 'lash' ? back : front;
    const reach = (p) => (A.id === 'coil' ? this._nearestDrum(p) : Math.hypot(p.x - from.x, p.z - from.z)) <= spec.reachM;
    if (her && reach(her)) this.emit('damage', { target: 'brea', amount: spec.damage, knockdown: false, attack: A.id, t: this.t });
    for (const p of this.people()) if (reach(p)) this.emit('damage', { target: p, amount: spec.damage, knockdown: false, attack: A.id, t: this.t });
    this.emit('cue', { id: DREDGE_CUES[A.id], t: this.t });
    this.cool[A.id] = spec.coolS;
    this.attack = null; this.state = 'walk';
  }

  _snap(loopId, her) {
    const R = DREDGE_RULES.haul, L = LOOPS.find((l) => l.id === loopId);
    this.emit('cue', { id: DREDGE_CUES.haulSnap, t: this.t, loop: loopId });
    if (L && her && loopAt(her)?.id === loopId) this.emit('damage', { target: 'brea', amount: R.damage, knockdown: R.knockdown, attack: 'haul', t: this.t });
    for (const p of this.people()) if (loopAt(p)?.id === loopId) this.emit('damage', { target: p, amount: R.damage, knockdown: R.knockdown, attack: 'haul', t: this.t });
    // the snapped loop is wound back onto the reel
    takeUp(loopId); this.loopIds = this.loopIds.filter((i) => i !== loopId);
    this.cool.haul = R.coolS;
    if (this.attack?.id === 'haul') { this.attack = null; this.state = 'walk'; }
  }

  _pose() {
    const P = trainPose(this.path, this.s, this.groundAt, this._fresh || (this._fresh = []));
    for (let i = 0; i < 7; i++) {
      if (!this.inert(i)) continue;
      if (!this.frozen[i]) this.frozen[i] = { ...this.pose[i] };
      Object.assign(P[i], this.frozen[i]);
    }
    this.pose = P.map((q) => ({ ...q }));
    const g = legLifts(this.gait, this.legs);
    // an inert pair stands with both feet down
    for (let i = 0; i < 7; i++) if (this.inert(i)) { g[i * 2].lift = 0; g[i * 2 + 1].lift = 0; g[i * 2].stands = g[i * 2 + 1].stands = true; }
  }
}
