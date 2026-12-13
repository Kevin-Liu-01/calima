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
import { HAUL_LIFT_S, loopShape, payOut, takeUp, loopAt, startHaul, stepLoops, LOOPS, cutLoop, dropHaul } from './cable.js';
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
  // (M4 build-out 4, behaviour) every blow has the same grammar: a WIND-UP read from the lamp (hostile, steady and brighter;
  // the aim is taken when it starts, so a dodge in the wind-up clears it), a STRIKE of its own length, then a RECOVERY with
  // the lamp down to wary in which nothing new starts, then `breathS` more before the next wind-up: two blows never chain.
  // Wind-ups were 0.6 / 0.7 / 0.5 s (wave 1); a lash at 0.5 s left 0.15 s after a 0.35 s reaction, so all three are longer.
  haul: Object.freeze({ liftS: HAUL_LIFT_S, damage: 30, knockdown: true, coolS: 8, recoverS: 1.4 }),   // the bible gives no number: 30*
  coil: Object.freeze({ windupS: 0.7, strikeS: 0.3, reachM: 4.0, damage: 14, coolS: 5, recoverS: 0.9 }),   // the loose coil swept off one flank*
  drag: Object.freeze({ windupS: 0.8, strikeS: 0.4, reachM: 3.0, lungeM: 3.0, wideM: 1.1, damage: 20, coolS: 6, recoverS: 1.1 }),   // the train lunges, the roller ahead*
  lash: Object.freeze({ windupS: 0.65, strikeS: 0.25, reachM: 7.0, wideM: 0.9, damage: 12, coolS: 4, recoverS: 0.8 }),   // a length of cable flicked off the reel at where she stood*
  breathS: 0.6,             // after a recovery, this long before the next wind-up*
  // the kit and the blows that answer it (bible §8.3; the live kind reads the statuses and the hits)
  seized: Object.freeze({ speedK: 0.25, windupK: 1.6 }),   // Brine: its joints lock 8 s, it crawls and winds up slower
  blindS: 6,                // Dust on the lamp: dark 6 s, it loses her (struck forgotten); no blow is chosen blind
  staggerS: 1.1,            // a heavy blow on a drum (the live kind's heavy impact): the train jolts off its stride
  breakStaggerS: 0.8,       // a coupling breaking jolts the whole train
  heavyImpact: 38,          // the impact a blow needs to stagger it (the Counterweight Lance's heavy; the Boat Gaff's lights do not)
  // (M4 build-out 4) THE HUNT. Struck, or with her inside 12 m, it leaves its round and comes at her cutter first, along a
  // path it lays as it goes (so every joint still bends only as far as that path turns: DR3). It never turns tighter than
  // `turnR`, never walks into the sea (ground under `shoreM`) or up a step (`stepM` in half a metre). Unprovoked for
  // `calmS` it steers back onto its round and takes up its work at the next stop.
  hunt: Object.freeze({ speed: 1.35, turnR: 6.0, replanS: 1.2, leadM: 14, closeM: 3.2, farM: 40, calmS: 6, struckS: 20, shoreM: 1.0, stepM: 0.45,
    // THE CHARGE: with her 6-16 m dead ahead of the roller (inside 25 deg), it surges at 2.6 m/s, the roller spinning:
    // she outruns it at her jog (5 m/s) but not standing still to draw
    charge: Object.freeze({ speed: 2.6, minM: 6, maxM: 16, coneDeg: 25 }) }),
  // (M4 build-out 4) THE LASH LAYS A LOOP: the flung cable lands as a coil round where she stood (1.6 m round, on sand
  // above the 1.1 m line). Stand in it and Haul Taut follows after the breath: step out, roll out, or cut it
  lashLoopR: 1.6,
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

const ATTACKS = Object.freeze(['coil', 'drag', 'lash']);

/**
 * The Dredge's brain. `step(dt, her)` advances it; `her` is { x, z } (or null when she is not in the region).
 * Events go out through `emit(type, payload)`:
 *   'cue'            { id, t }                        every state change (DR9)
 *   'damage'         { target, amount, knockdown, attack, t }   (target 'brea' or a person: the persons law drops those)
 *   'phase'          { attack, phase, t }             phase: 'windup' | 'strike' | 'recover' | 'cancel' (the live kind
 *                                                     sends these as every kind's 'machine-attack-phase')
 *   'haul-survived'  { loop, how, t }                 a Haul Taut she stood in at its start and was not hurt by:
 *                                                     how 'out' (she left the loop), 'cut' (she cut it), 'dropped' (netted)
 *   'cut'            { loop, during, t }              her blade through a loop's rope
 *
 * (M4 build-out 4, behaviour) THE FIGHT'S GRAMMAR. Each blow: a wind-up (the lamp hostile, steady and brighter: the
 * aim is taken HERE, her place and the side she stands on, so a roll or a run in the wind-up clears it), a strike of its
 * own length, a recovery (lamp wary, nothing new), a breath. Coil Sweep: the coil off ONE flank of the nearest working
 * drum, the flank she stood on at the wind-up. Cutter Drag: the whole train lunges 3 m along its path, the roller ahead;
 * anything in the corridor in front of the roller is hit once. Cable Lash: a line from the reel to where she stood at the
 * wind-up. Haul Taut: the 1.2 s lift is its own wind-up.
 *   Her answers: cut the loop (`cutLoop`: a lifting loop cut never snaps), a net over the front drums (`netHold`: it
 *   stands and no blow starts; a lifting loop drops), a heavy blow (`stagger`), Brine (`seize`: it crawls and winds up
 *   x1.6 slower), Dust (`blind`: dark lamp, she is lost), two couplings (`hitCoupling`: the rear and its REEL go inert:
 *   no Haul Taut and no Lash from a dead reel), the reel Pried (`pryReel`).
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
    this.state = 'walk';            // 'walk' | 'stop' | 'windup' | 'attack' | 'recover' | 'held' | 'staggered'
    this.working = 'walk';          // its work under the fight: 'walk' | 'stop' (a blow at a stop goes back to the stop)
    this.lamp = 'calm';             // 'calm' | 'wary' | 'hostile' | 'dark'
    this.alive = true; this.visible = true;
    this.reel = true;               // DR7: false once Pried off
    this.couplings = Array.from({ length: 6 }, () => ({ hp: DREDGE_RULES.couplingHp, broken: false, brokeAt: -1 }));
    this.inertFrom = 7;             // the first drum behind the first break (7: none broken)
    this.inertAtOf = Array(7).fill(Infinity);   // when each drum goes inert
    this.frozen = Array(7).fill(null);          // each inert drum's last pose, held from then on
    // the first stop at or ahead of where it starts (stop 0 from a start past the last one)
    const s0 = ((this.s % this.path.len) + this.path.len) % this.path.len, ahead = (this.stops || []).findIndex((x) => x >= s0 - 1e-6);
    this.stopIdx = ahead < 0 ? 0 : ahead; this.stopT = 0; this.loopIds = [];
    this.attack = null;             // { id, t0, windupS, phase, aim, side, drum, loopId, herIn, hit }
    this.cool = { haul: 0, coil: 0, drag: 0, lash: 0 };
    this.recoverT = 0; this.recoverUntil = 0; this.breathUntil = -Infinity; this.holdT = 0; this.staggerT = 0; this.seizedT = 0; this.blindT = 0;
    this.struckAt = -Infinity;      // she struck it: it wakes whatever the distance (for hunt.struckS)
    this.round = path;              // its work round; `path` is the line it walks now (the round, or a hunt it laid)
    this.mode = 'round';            // 'round' | 'hunt' | 'return'
    this.planT = 0; this.calmT = 0; this.joinAt = null;
    this.pose = trainPose(path, this.s, groundAt);
    this.legs = legLifts(0);
    this.decisions = [];            // every attack choice: { t, id }
    this.stats = { blows: 0, hits: 0, dodged: 0, cuts: 0, held: 0, staggers: 0, survived: 0 };
  }

  /** The stops as distances along the path. */
  get stops() { return this._stops; }

  /** Is the reel able to haul or lash? (on, and its drum not inert behind a break) */
  get reelLive() { return this.reel && !this.inert(6); }

  /** She struck it (an arrow, a lance): it wakes (for `hunt.struckS` s after the last blow). */
  struckBy() { this.struck = true; }
  get struck() { return this.t - this.struckAt < DREDGE_RULES.hunt.struckS; }
  set struck(v) { this.struckAt = v ? this.t : -Infinity; }

  _cue(id, extra) { this.emit('cue', { id, t: this.t, ...extra }); }
  _phase(attack, phase) { this.emit('phase', { attack, phase, t: this.t }); }

  /** Damage on a coupling (0-5). The first break makes the rear inert inside 1.0 s; every break jolts the train. */
  hitCoupling(k, amount) {
    const c = this.couplings[k];
    if (!c || c.broken || !this.alive) return false;
    this.struck = true;
    c.hp -= amount;
    if (c.hp > 0) return false;
    c.broken = true; c.brokeAt = this.t;
    this._cue(DREDGE_CUES.couplingBreak, { coupling: k });
    this.inertFrom = Math.min(this.inertFrom, k + 1);
    for (let i = k + 1; i < 7; i++) this.inertAtOf[i] = Math.min(this.inertAtOf[i], this.t + DREDGE_RULES.inertS);
    this.stagger(DREDGE_RULES.breakStaggerS);
    return true;
  }

  /** How many couplings are broken. */
  get broken() { return this.couplings.filter((c) => c.broken).length; }

  /** The reel Pried off (DR7): bronze cable x3, and Haul Taut is never chosen again. */
  pryReel() {
    if (!this.reel) return 0;
    this.reel = false;
    this._cue(DREDGE_CUES.reelPried);
    // a haul in its lift has nothing left to haul it: the loop drops back slack
    if (this.attack?.id === 'haul') this._breakOff('dropped');
    return 3;
  }

  /** Is drum i inert now? */
  inert(i) { return this.t >= this.inertAtOf[i]; }

  /* ----------------------------------------------------------- her answers -------------------------------------------- */

  /** Her blade through a loop's rope. A lifting loop cut never snaps. Returns true when a loop was cut. */
  cutLoop(loopId) {
    const lifting = this.attack?.id === 'haul' && this.attack.loopId === loopId;
    const L = cutLoop(loopId);
    if (!L) return false;
    this.loopIds = this.loopIds.filter((i) => i !== loopId);
    this.stats.cuts++;
    this.struck = true;
    this._cue(DREDGE_CUES.cableCut, { loop: loopId });
    this.emit('cut', { loop: loopId, during: lifting ? 'haul' : null, t: this.t });
    if (lifting) this._endHaul('cut');
    return true;
  }

  /** A net over its front drums (the Hand Net 5 s, the Basalt Net 6.5 s, the Wire Net 8 s): it stands, no blow starts. */
  netHold(seconds) {
    if (!this.alive || !(seconds > 0)) return false;
    this.struck = true;
    if (this.attack) this._breakOff('dropped');
    const was = this.state;
    this.holdT = Math.max(this.holdT, seconds); this.staggerT = 0; this.recoverT = 0;
    this.state = 'held'; this.stats.held++;
    if (was !== 'held') this._cue(DREDGE_CUES.netted);
    this._lamp();
    return true;
  }

  /** A heavy blow (or a coupling's break): the train jolts off its stride; a wind-up or a lift is broken off. */
  stagger(seconds = DREDGE_RULES.staggerS) {
    if (!this.alive || this.state === 'held') return false;
    if (this.attack) this._breakOff('dropped');
    const was = this.state;
    this.staggerT = Math.max(this.staggerT, seconds); this.recoverT = 0;
    this.state = 'staggered'; this.stats.staggers++;
    if (was !== 'staggered') this._cue(DREDGE_CUES.stagger);
    this._lamp();
    return true;
  }

  /** Brine (Seized): it crawls and winds up slower for `seconds`. */
  seize(seconds = 8) { this.seizedT = Math.max(this.seizedT, seconds); }

  /** Dust (Clouded): the lamp dark, she is lost (a strike forgotten), a wind-up broken off. */
  blind(seconds = DREDGE_RULES.blindS) {
    if (!this.alive) return false;
    this.blindT = Math.max(this.blindT, seconds); this.struck = false;
    if (this.attack && this.attack.id !== 'haul' && this.attack.phase === 'windup') this._breakOff('dropped');
    this._lamp();
    return true;
  }

  /** Dead (its body's health spent): the lamp dark, nothing moves again. */
  kill() {
    if (!this.alive) return;
    if (this.attack) this._breakOff('dropped');
    this.alive = false; this.lamp = 'dark';
    this._cue(DREDGE_CUES.dark);
  }

  /* -------------------------------------------------------------- the step -------------------------------------------- */

  step(dt, her) {
    if (!this.alive) return;
    this.t += dt;
    const R = DREDGE_RULES, d = her ? Math.hypot(her.x - this.pose[0].x, her.z - this.pose[0].z) : Infinity;
    for (const k of Object.keys(this.cool)) this.cool[k] = Math.max(0, this.cool[k] - dt);
    this.seizedT = Math.max(0, this.seizedT - dt);
    this.blindT = Math.max(0, this.blindT - dt);
    const blind = this.blindT > 0;
    const awake = this.struck || (!blind && d <= R.wakeR);
    this.awake = awake;

    // the loops: a lifting loop snaps at 1.2 s
    for (const id of stepLoops(this.t)) this._snap(id, her);

    if (this.state === 'held') {
      this.holdT -= dt;
      if (this.holdT <= 0) { this.holdT = 0; this._resume(DREDGE_CUES.free); }
    } else if (this.state === 'staggered') {
      this.staggerT -= dt;
      if (this.staggerT <= 0) { this.staggerT = 0; this._resume(DREDGE_CUES.resume); }
    } else if (this.state === 'recover') {
      // timed from the blow's end on the brain's own clock (not counted down: a snap at the top of a step lost a tick)
      this.recoverT = Math.max(0, this.recoverUntil - this.t);
      if (this.t >= this.recoverUntil - 1e-9) { this.recoverT = 0; this.breathUntil = this.t + R.breathS; this._resume(DREDGE_CUES.resume); }
    } else if (this.attack) this._stepAttack(dt, her);
    else if (awake && !blind && this.t >= this.breathUntil - 1e-9) this._choose(her, d);

    this._lamp();

    // work: walk the round, stop at each stop, pay out there (it keeps working while wary; it halts in a blow, a hold,
    // a stagger and a recovery)
    if (!this.attack && (this.state === 'walk' || this.state === 'stop')) {
      this._mode(dt, her, awake);
      if (this.mode === 'round') this._work(dt); else this._hunt(dt, her);
    }
    this._pose();
  }

  /* -------------------------------------------------------------- the hunt -------------------------------------------- */

  /** Round, hunt or return: struck or near, it hunts her; unprovoked for `calmS` it goes back to its round. */
  _mode(dt, her, awake) {
    const H = DREDGE_RULES.hunt;
    const provoked = !!her && awake && this.blindT <= 0 && Math.hypot(her.x - this.pose[0].x, her.z - this.pose[0].z) <= H.farM;
    this.calmT = provoked ? 0 : this.calmT + dt;
    if (provoked && this.mode !== 'hunt') {
      if (this._nearestDrum(her).d <= H.closeM) return;      // she is beside it: it works on and strikes from where it is
      this.mode = 'hunt'; this.joinAt = null;
      if (this.state === 'stop') { this.state = this.working = 'walk'; this._cue(DREDGE_CUES.walk); }
      this._plan(her);
    } else if (this.mode === 'hunt' && this.calmT >= H.calmS) {
      this.mode = 'return';
      this._planReturn();
    }
  }

  /** Walk the hunt (or the way back) it laid; lay more as it goes. */
  _hunt(dt, her) {
    const R = DREDGE_RULES, H = R.hunt;
    this.state = this.working = 'walk';
    if (this.mode === 'hunt') {
      this.planT += dt;
      const left = this.path.len - this.s;
      // she is beside it: it stands and lets the blows do the work
      const close = her && this._nearestDrum(her).d <= H.closeM;
      if (her && (this.planT >= H.replanS || left < 3) && !close) this._plan(her);
      if (close || left < 0.5) return;
    }
    this.charging = this.mode === 'hunt' && !!her && this._ahead(her, H.charge);
    const speed = (this.charging ? H.charge.speed : H.speed) * (this.seizedT > 0 ? R.seized.speedK : 1);
    const ds = Math.min(speed * dt, Math.max(0, this.path.len - this.s - 0.05));
    this.s += ds; this.gait += ds / R.strideM;
    // back on its round: once every drum is on the round's own line, it walks the round again
    if (this.mode === 'return' && this.joinAt && this.s >= this.joinAt.s + 7 * TRAIN.pitch) {
      const sR = this.joinAt.sRound + (this.s - this.joinAt.s), len = this.round.len;
      this.path = this.round; this.s = ((sR % len) + len) % len; this.mode = 'round'; this.joinAt = null;
      // the next stop ahead of where it joined
      let best = 0, bd = Infinity;
      this.stops.forEach((q, i) => { const ahead = (((q - this.s) % len) + len) % len; if (ahead > 1 && ahead < bd) { bd = ahead; best = i; } });
      this.stopIdx = best;
    } else if (this.mode === 'return' && this.s >= this.path.len - 0.1) this._planReturn();
  }

  /** Is she `minM`-`maxM` dead ahead of the roller (inside `coneDeg`)? */
  _ahead(p, C) {
    const f = this._local(0, p), d = Math.hypot(f.along, f.across);
    return d >= C.minM && d <= C.maxM && f.along > 0 && Math.abs(Math.atan2(f.across, f.along)) <= (C.coneDeg * Math.PI) / 180;
  }

  /** The 14 m of line behind the front drum on the line it walks now (so the drums behind stay where they are). */
  _trail() {
    const out = [], back = 7 * TRAIN.pitch + 1.5;
    for (let u = this.s - back; u <= this.s + 1e-6; u += 0.25) { const q = this.path.at(u); out.push({ x: q.x, z: q.z }); }
    return out;
  }

  /** Lay a line from the front drum toward `goal(x, z)` (a point, or a carrot along the round): turn no tighter than turnR. */
  _steer(pts, goal, maxM, until = null) {
    const H = DREDGE_RULES.hunt, step = 0.25, dTurn = step / H.turnR;
    let a = pts[pts.length - 2], b = pts[pts.length - 1], h = Math.atan2(b.x - a.x, b.z - a.z), x = b.x, z = b.z;
    let gy = this.groundAt(x, z);
    for (let m = 0; m < maxM; m += step) {
      const g = goal(x, z), want = Math.atan2(g.x - x, g.z - z), e = Math.atan2(Math.sin(want - h), Math.cos(want - h));
      // the turn toward the goal if the sand runs on a turning circle ahead of it (7 m: it can still turn along a straight
      // edge from there), else the hardest turn toward the higher sand: it turns from the water's edge before it reaches it
      const turns = [Math.max(-dTurn, Math.min(dTurn, e)), -dTurn, dTurn];
      let pick = null, best = -Infinity;
      for (let k = 0; k < turns.length; k++) {
        const hh = h + turns[k], nx = x + Math.sin(hh) * step, nz = z + Math.cos(hh) * step, ny = this.groundAt(nx, nz);
        // never into the sea, never up or down a step
        if (ny < H.shoreM || Math.abs(ny - gy) > H.stepM * 0.5) continue;
        // what lies ahead on this turn: straight on for a gentle one, round its turning circle (to a half turn) for a hard one
        let ahead = Infinity;
        if (Math.abs(turns[k]) < dTurn - 1e-9) ahead = Math.min(this.groundAt(x + Math.sin(hh) * 3.5, z + Math.cos(hh) * 3.5), this.groundAt(x + Math.sin(hh) * (H.turnR + 1), z + Math.cos(hh) * (H.turnR + 1)));
        else for (let u = 1; u <= 6; u++) {
          const sg = Math.sign(turns[k]), ang = (u / 6) * Math.PI, cx = x + Math.cos(hh) * H.turnR * sg, cz = z - Math.sin(hh) * H.turnR * sg;
          ahead = Math.min(ahead, this.groundAt(cx - Math.cos(hh + sg * ang) * H.turnR * sg, cz + Math.sin(hh + sg * ang) * H.turnR * sg));
        }
        if (k === 0 && ahead >= H.shoreM) { pick = { h: hh, nx, nz, ny }; break; }
        if (k > 0 && ahead > best) { best = ahead; pick = { h: hh, nx, nz, ny }; }
      }
      if (!pick) break;
      h = pick.h; x = pick.nx; z = pick.nz; gy = pick.ny;
      pts.push({ x, z });
      if (until && until(x, z, h)) { pts.met = true; break; }
    }
    return pts;
  }

  /** A hunt toward her: the trail behind it, then a line toward her and on past her place (it lunges through). */
  _plan(her) {
    this.planT = 0;
    const H = DREDGE_RULES.hunt, pts = this._trail(), n0 = pts.length;
    const gx = her.x, gz = her.z;
    this._steer(pts, () => ({ x: gx, z: gz }), H.leadM, (x, z) => Math.hypot(x - gx, z - gz) < 0.6);
    // and on straight past her place a little, so the roller rolls through where she stood
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    if (pts.length > n0 && a && b) { const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; this._steer(pts, (x, z) => ({ x: x + (b.x - a.x) / L * 10, z: z + (b.z - a.z) / L * 10 }), 3); }
    if (pts.length - n0 < 2) return;              // nowhere to go (the sea, a step): it stands its ground
    this._swap(pts);
  }

  /** The way back: the trail, then pure pursuit of a point 6 m ahead on the round until it runs on the round's own line. */
  _planReturn() {
    const pts = this._trail(), R = this.round;
    this._steer(pts, (x, z) => { const q = R.at(R.nearestS(x, z) + 6); return { x: q.x, z: q.z }; }, 120, (x, z, h) => {
      const sR = R.nearestS(x, z), q = R.at(sR);
      return Math.hypot(q.x - x, q.z - z) < 0.12 && Math.abs(Math.atan2(Math.sin(Math.atan2(q.tx, q.tz) - h), Math.cos(Math.atan2(q.tx, q.tz) - h))) < 0.06;
    });
    if (!pts.met) {
      // not on its round yet (a step or the sea in the way, or the line ran out): walk what it laid and lay more at its end
      if (pts.length > this._trail().length + 1) this._swap(pts);
      return;
    }
    const last = pts[pts.length - 1], sRound = R.nearestS(last.x, last.z);
    const join = this._swap(pts, true);
    // then the round itself for the train's length and more
    const P = [...this.path.pts];
    for (let u = 0.25; u <= 7 * TRAIN.pitch + 6; u += 0.25) { const q = R.at(sRound + u); P.push({ x: q.x, z: q.z }); }
    const s = this.s;
    this.path = makePath(P, false); this.s = s;
    this.joinAt = { s: join, sRound };
  }

  /** Walk `pts` from now: the front drum stays where it stands. Returns the new path's length (the join, for a return). */
  _swap(pts, keepLen = false) {
    const P = makePath(pts, false), back = 7 * TRAIN.pitch + 1.5;
    this.path = P; this.s = back;
    return keepLen ? P.len : back;
  }

  /** The lamp by state (bible §7.3): dark while blind, hostile in a blow's wind-up and strike, wary awake, else calm. */
  _lamp() {
    const was = this.lamp;
    const blow = this.attack && (this.attack.phase === 'windup' || this.attack.phase === 'strike' || this.attack.id === 'haul');
    this.lamp = !this.alive || this.blindT > 0 ? 'dark' : blow ? 'hostile'
      : this.awake || this.struck || this.state === 'held' || this.state === 'staggered' || this.state === 'recover' ? 'wary' : 'calm';
    if (this.lamp !== was) this._cue(DREDGE_CUES[this.lamp]);
  }

  /** Back to its work after a blow, a hold or a stagger (a blow at a stop goes back to the stop, its clock kept). */
  _resume(cue) {
    this.state = this.working;
    this._cue(cue);
  }

  _work(dt) {
    const R = DREDGE_RULES, stops = this.stops, len = this.path.len;
    if (this.state === 'stop') {
      this.stopT += dt;
      if (this.stopT >= R.stopS) { this.state = this.working = 'walk'; this.stopIdx = (this.stopIdx + 1) % stops.length; this._cue(DREDGE_CUES.walk); }
      return;
    }
    this.state = this.working = 'walk';
    const lap = Math.floor(this.s / len), target = lap * len + stops[this.stopIdx];
    // the stop's target ahead of it (a lunge may have carried it a little past: then the stop is where it stands)
    let want = target > this.s ? target : target + len;
    if (want - this.s > len - 4) want = this.s;
    const speed = R.speed * (this.seizedT > 0 ? R.seized.speedK : 1);
    const ds = Math.min(speed * dt, want - this.s);
    this.s += ds; this.gait += ds / R.strideM;
    if (want - this.s < 1e-6) { this.state = this.working = 'stop'; this.stopT = 0; this._cue(DREDGE_CUES.stop); this._payOut(); }
  }

  /** At a stop: lay a loop inside the round beside the middle drums; take the oldest up past maxLoops. */
  _payOut() {
    if (!this.reelLive) return;
    const mid = this.pose[3];
    // to the round's inside from the middle drum (the side whose point 1 m out lies inside the closed round): 0.4 m clear
    // of its legs, plus the loop's radius
    const rx = Math.cos(mid.yaw), rz = -Math.sin(mid.yaw), sgn = this.path.inside(mid.x + rx, mid.z + rz) ? 1 : -1;
    const off = 0.8 + 0.4 + DREDGE_RULES.loopR, x = mid.x + rx * sgn * off, z = mid.z + rz * sgn * off;
    const id = payOut(loopShape(x, z, mid.yaw, DREDGE_RULES.loopR, DREDGE_RULES.loopR), this.groundAt);
    if (!id) return;
    this.loopIds.push(id);
    this._cue(DREDGE_CUES.payOut, { loop: id });
    while (this.loopIds.length > DREDGE_RULES.maxLoops) { takeUp(this.loopIds.shift()); this._cue(DREDGE_CUES.takeUp); }
  }

  /** Her place in drum i's frame: { along, across } (along its heading; across to its right). */
  _local(i, p) {
    const q = this.pose[i], sx = Math.sin(q.yaw), cz = Math.cos(q.yaw), rx = p.x - q.x, rz = p.z - q.z;
    return { along: rx * sx + rz * cz, across: rx * cz - rz * sx };
  }

  _choose(her, d) {
    if (!her) return;
    const R = DREDGE_RULES;
    const L = loopAt(her);
    let pick = null;
    if (L && this.reelLive && this.cool.haul <= 0 && L.state === 'slack' && this.loopIds.includes(L.id)) pick = { id: 'haul', windupS: 0, loopId: L.id, herIn: true };
    else {
      // her place in the front drum's frame
      const f = this._local(0, her), near = this._nearestDrum(her);
      if (f.along > 0 && f.along <= R.drag.reachM && Math.abs(f.across) < 1.5 && this.cool.drag <= 0) pick = { id: 'drag' };
      // the coil is swept off the train's flank: its reach is read from the nearest working drum, on her side of it
      else if (near.d <= R.coil.reachM && this.cool.coil <= 0) pick = { id: 'coil', drum: near.i, side: Math.sign(this._local(near.i, her).across) || 1 };
      else if (this.reelLive && Math.hypot(her.x - this.pose[6].x, her.z - this.pose[6].z) <= R.lash.reachM && this.cool.lash <= 0) pick = { id: 'lash' };
      if (pick) pick.windupS = R[pick.id].windupS * (this.seizedT > 0 ? R.seized.windupK : 1);
    }
    if (!pick) return;
    this.decisions.push({ t: this.t, id: pick.id });
    this.stats.blows++;
    // the aim is taken now: where she stands (Lash), the flank she is on (Coil), the roller's corridor (Drag)
    this.attack = { ...pick, t0: this.t, aim: { x: her.x, z: her.z }, phase: pick.id === 'haul' ? 'strike' : 'windup', hit: false, s0: this.s };
    this.state = pick.id === 'haul' ? 'attack' : 'windup';
    if (pick.id === 'haul') {
      startHaul(pick.loopId, this.t);
      this._cue(DREDGE_CUES.haulSing, { loop: pick.loopId });
      this._phase('haul', 'windup');
    } else { this._cue(DREDGE_CUES[`${pick.id}Windup`]); this._phase(pick.id, 'windup'); }
  }

  /** Her distance to the nearest drum that is not inert (m), and which. */
  _nearestDrum(p) {
    let d = Infinity, i0 = -1;
    for (let i = 0; i < 7; i++) if (!this.inert(i)) { const e = Math.hypot(p.x - this.pose[i].x, p.z - this.pose[i].z); if (e < d) { d = e; i0 = i; } }
    return { d, i: i0 };
  }

  /** Does the blow land on `p` now? (one reading per strike step; the aim is the wind-up's) */
  _reaches(A, p) {
    const R = DREDGE_RULES, spec = R[A.id];
    if (A.id === 'coil') {
      const i = this.inert(A.drum) ? this._nearestDrum(p).i : A.drum;
      if (i < 0) return false;
      const q = this.pose[i];
      return Math.hypot(p.x - q.x, p.z - q.z) <= spec.reachM && Math.sign(this._local(i, p).across) === A.side;
    }
    if (A.id === 'drag') {
      // the corridor ahead of the roller as the train lunges: from the front drum's face to the roller's reach
      const f = this._local(0, p);
      return f.along > -0.2 && f.along <= TRAIN.cutterAhead + 0.9 && Math.abs(f.across) <= spec.wideM;
    }
    if (A.id === 'lash') {
      // the line from the reel toward where she stood at the wind-up, `reachM` long
      const r = this.pose[6], ax = A.aim.x - r.x, az = A.aim.z - r.z, L = Math.hypot(ax, az) || 1, ux = ax / L, uz = az / L;
      const u = Math.max(0, Math.min(spec.reachM, (p.x - r.x) * ux + (p.z - r.z) * uz));
      return Math.hypot(r.x + ux * u - p.x, r.z + uz * u - p.z) <= spec.wideM;
    }
    return false;
  }

  _stepAttack(dt, her) {
    const A = this.attack, R = DREDGE_RULES;
    if (A.id === 'haul') return;                     // the loop's own clock ends it (_snap)
    const spec = R[A.id], into = this.t - A.t0;
    if (A.phase === 'windup') {
      if (into < A.windupS) return;
      A.phase = 'strike'; A.ts = this.t; this.state = 'attack';
      this._cue(DREDGE_CUES[A.id]);
      this._phase(A.id, 'strike');
    }
    // the strike: the drag lunges the train along its path; every strike reads its reach each step until it lands once
    if (A.id === 'drag') {
      const k = Math.min(1, (this.t - A.ts) / spec.strikeS), want = A.s0 + spec.lungeM * k * k * (3 - 2 * k), ds = Math.max(0, want - this.s);
      this.s += ds; this.gait += ds / R.strideM;
      this._pose();
    }
    if (!A.hit && her && this._reaches(A, her)) { A.hit = true; this.stats.hits++; this.emit('damage', { target: 'brea', amount: spec.damage, knockdown: false, attack: A.id, t: this.t }); }
    for (const p of this.people()) if (!A.people && this._reaches(A, p)) { A.people = true; this.emit('damage', { target: p, amount: spec.damage, knockdown: false, attack: A.id, t: this.t }); }
    if (this.t - A.ts < spec.strikeS - 1e-9) return;
    if (!A.hit) this.stats.dodged++;
    if (A.id === 'lash') this._lashLoop(A.aim);
    this.cool[A.id] = spec.coolS;
    this._recover(A.id, spec.recoverS);
  }

  /** The flung cable lands as a coil round where she stood (sand above the 1.1 m line only); the oldest is taken up. */
  _lashLoop(at) {
    if (!this.reelLive) return;
    const id = payOut(loopShape(at.x, at.z, this.pose[6].yaw, R_LASH(), R_LASH()), this.groundAt);
    if (!id) return;
    this.loopIds.push(id);
    this._cue(DREDGE_CUES.payOut, { loop: id, lash: true });
    while (this.loopIds.length > DREDGE_RULES.maxLoops) { takeUp(this.loopIds.shift()); this._cue(DREDGE_CUES.takeUp); }
  }

  _recover(id, s) {
    this.attack = null;
    this.state = 'recover'; this.recoverT = s; this.recoverUntil = this.t + s;
    this._cue(DREDGE_CUES.recover);
    this._phase(id, 'recover');
  }

  /** A blow broken off (a net, a stagger, a pried reel, Dust in its wind-up): a lifting loop drops slack. */
  _breakOff(how) {
    const A = this.attack;
    if (!A) return;
    if (A.id === 'haul') { dropHaul(A.loopId); this._endHaul(how, true); return; }
    this.cool[A.id] = R_COOL(A.id);
    this.attack = null;
    this.state = this.working;
    this._phase(A.id, 'cancel');
  }

  /** A haul that ends without hurting her: she stood in the loop at its start, so she survived it. */
  _endHaul(how, quiet = false) {
    const A = this.attack;
    if (!A || A.id !== 'haul') return;
    if (A.herIn) { this.stats.survived++; this.emit('haul-survived', { loop: A.loopId, how, t: this.t }); }
    this.cool.haul = DREDGE_RULES.haul.coolS;
    if (quiet) { this.attack = null; this.state = this.working; this._phase('haul', 'cancel'); return; }
    this._recover('haul', DREDGE_RULES.haul.recoverS);
  }

  _snap(loopId, her) {
    const R = DREDGE_RULES.haul, L = LOOPS.find((l) => l.id === loopId);
    this._cue(DREDGE_CUES.haulSnap, { loop: loopId });
    this._phase('haul', 'strike');
    const inside = !!(L && her && loopAt(her)?.id === loopId);
    if (inside) { this.stats.hits++; this.emit('damage', { target: 'brea', amount: R.damage, knockdown: R.knockdown, attack: 'haul', t: this.t }); }
    for (const p of this.people()) if (loopAt(p)?.id === loopId) this.emit('damage', { target: p, amount: R.damage, knockdown: R.knockdown, attack: 'haul', t: this.t });
    // the snapped loop is wound back onto the reel
    takeUp(loopId); this.loopIds = this.loopIds.filter((i) => i !== loopId);
    if (this.attack?.id === 'haul' && this.attack.loopId === loopId) {
      if (inside) { this.cool.haul = R.coolS; this._recover('haul', R.recoverS); }
      else { this.stats.dodged++; this._endHaul('out'); }
    } else this.cool.haul = R.coolS;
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

/** A broken-off blow's cool-down: half its own (it was never spent). */
const R_LASH = () => DREDGE_RULES.lashLoopR;
const R_COOL = (id) => (DREDGE_RULES[id]?.coolS ?? 4) * 0.5;
