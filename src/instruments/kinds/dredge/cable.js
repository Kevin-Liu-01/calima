/**
 * THE SLACK CABLE SEAM (Milestone 4 §3.2 "Slack cable"; area E, M4.5). Owner: instruments,
 * `src/instruments/kinds/dredge/**`. Everyone else only calls: combat (Haul Taut's hit), audio (the cable sings), nav (a
 * loop is a hazard, never a wall). Hero-anim adds nothing: she is thrown by the existing knockdown. The Pinned Cliff's
 * fixed cables are the world's and are separate and static (src/world/sites/pinned-layout.js).
 *
 * The Dredge's paid-out loops as closed lines on the sand. `loopAt(pos)` names the loop she stands in; `taut(loopId, t)` is
 * how far that loop has lifted at time t of a Haul Taut (0 on the sand, 1 tight; the lift takes 1.2 s: DR4).
 * Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT: the store is live. The Dredge's brain (./rules.js) lays a loop at each work stop with `payOut` and
 * takes the oldest up with `takeUp`; Haul Taut starts a loop's lift with `startHaul`. Until a Dredge runs, nothing is
 * paid out: `LOOPS` is empty, `loopAt` answers null and `taut` answers 0.
 */

/**
 * @typedef {'slack'|'lifting'|'taut'} LoopState
 *
 * @typedef {object} CableLoop
 * @property {string} id
 * @property {ReadonlyArray<{ x: number, z: number }>} points   a closed line on the sand (engine x, z)
 * @property {LoopState} state
 * @property {number} liftStart       sim seconds when its lift began, or -1
 */

/** DR4's starting value: a Haul Taut lift takes 1.2 s before the loop is tight. */
export const HAUL_LIFT_S = 1.2;

/** Row 0 (DR0): a loop lies only on sand at or above the 1.1 m contour, never in the water. */
export const LOOP_MIN_GROUND_M = 1.1;

/**
 * The loops on the sand now (a frozen copy, replaced on every change; a module's importers see the new one).
 * @type {ReadonlyArray<Readonly<CableLoop>>}
 */
export let LOOPS = Object.freeze([]);

/** @type {Map<string, CableLoop>} */
const STORE = new Map();
let seq = 0;

const publish = () => { LOOPS = Object.freeze([...STORE.values()].map((l) => Object.freeze({ ...l, points: l.points }))); };

/**
 * A loop's closed line: an ellipse of `rx` across and `rz` along `heading` around (x, z), `n` points.
 * @param {number} x @param {number} z @param {number} heading  rad, the engine's (sin h, cos h) is "along"
 * @param {number} [rx] @param {number} [rz] @param {number} [n]
 */
export function loopShape(x, z, heading, rx = 2.0, rz = 2.0, n = 16) {
  const sx = Math.sin(heading), cz = Math.cos(heading), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, u = Math.cos(a) * rx, v = Math.sin(a) * rz;
    // u across (right of the heading), v along it
    pts.push(Object.freeze({ x: x + u * cz + v * sx, z: z - u * sx + v * cz }));
  }
  return Object.freeze(pts);
}

/**
 * Lay a loop on the sand. Refused (null) when any point of it stands below the 1.1 m contour.
 * @param {ReadonlyArray<{x:number,z:number}>} points
 * @param {(x:number, z:number) => number} [groundAt]  the ground height; when given the contour rule is checked
 * @returns {string | null} the new loop's id
 */
export function payOut(points, groundAt) {
  if (!points || points.length < 3) return null;
  if (groundAt && points.some((p) => !(groundAt(p.x, p.z) >= LOOP_MIN_GROUND_M))) return null;
  const id = `loop-${++seq}`;
  STORE.set(id, { id, points, state: 'slack', liftStart: -1 });
  publish();
  return id;
}

/** Take a loop back up onto the reel. @param {string} loopId */
export function takeUp(loopId) { const had = STORE.delete(loopId); if (had) publish(); return had; }

/** Every loop taken up (a new Dredge, a test, a region left). */
export function clearLoops() { STORE.clear(); publish(); }

/** Ray-cast point-in-polygon on the loop's closed line. */
function inside(points, x, z) {
  let c = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}

/**
 * The loop whose closed line holds `pos`, or null.
 * @param {{ x: number, z: number }} pos
 * @returns {Readonly<CableLoop> | null}
 */
export function loopAt(pos) {
  if (!pos) return null;
  for (const l of LOOPS) if (inside(l.points, pos.x, pos.z)) return l;
  return null;
}

/**
 * Begin Haul Taut on a loop at sim time `t` (the reel starts to haul; the cable lifts and sings).
 * @param {string} loopId @param {number} t
 * @returns {boolean}
 */
export function startHaul(loopId, t) {
  const l = STORE.get(loopId);
  if (!l || l.state !== 'slack') return false;
  l.state = 'lifting'; l.liftStart = t;
  publish();
  return true;
}

/**
 * How far loop `loopId` has lifted at sim time `t`: 0 on the sand, 1 tight. The lift is a smoothstep over HAUL_LIFT_S,
 * so the cable leaves the sand slowly and is plainly rising by 0.6 s.
 * @param {string} loopId
 * @param {number} t
 * @returns {number}
 */
export function taut(loopId, t) {
  const l = STORE.get(loopId);
  if (!l || l.liftStart < 0) return 0;
  const u = Math.max(0, Math.min(1, (t - l.liftStart) / HAUL_LIFT_S));
  return u * u * (3 - 2 * u);
}

/**
 * (M4 build-out 4, behaviour) Cut a loop where it lies: a blade through the rope (her lance's strike on it), slack or
 * lifting. The loop is gone from the sand (the cut ends are wound back by the reel); a lifting loop cut mid-lift never
 * snaps. Returns the cut loop (its last state and points), or null.
 * @param {string} loopId
 * @returns {Readonly<CableLoop> | null}
 */
export function cutLoop(loopId) {
  const l = STORE.get(loopId);
  if (!l || l.state === 'taut') return null;
  const out = Object.freeze({ ...l });
  STORE.delete(loopId);
  publish();
  return out;
}

/**
 * (M4 build-out 4) A lifting loop let go (the train netted or knocked off its stride mid-haul): it drops back slack on
 * the sand. @param {string} loopId @returns {boolean}
 */
export function dropHaul(loopId) {
  const l = STORE.get(loopId);
  if (!l || l.state !== 'lifting') return false;
  l.state = 'slack'; l.liftStart = -1;
  publish();
  return true;
}

/**
 * The nearest point of any loop's rope to `pos` (m), and that loop: what a blade at `pos` can reach.
 * @param {{ x: number, z: number }} pos
 * @returns {{ loop: Readonly<CableLoop>, d: number, x: number, z: number } | null}
 */
export function nearestRope(pos) {
  let best = null;
  for (const l of LOOPS) {
    const P = l.points;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / L2));
      const x = a.x + dx * u, z = a.z + dz * u, d = Math.hypot(pos.x - x, pos.z - z);
      if (!best || d < best.d) best = { loop: l, d, x, z };
    }
  }
  return best;
}

/**
 * Advance the loops to time t: a lifting loop whose lift is done is `taut` (the snap). Returns the ids that snapped now.
 * @param {number} t
 * @returns {string[]}
 */
export function stepLoops(t) {
  const snapped = [];
  for (const l of STORE.values()) {
    if (l.state === 'lifting' && t - l.liftStart >= HAUL_LIFT_S - 1e-9) { l.state = 'taut'; snapped.push(l.id); }
  }
  if (snapped.length) publish();
  return snapped;
}
