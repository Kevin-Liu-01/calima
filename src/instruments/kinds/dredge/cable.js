/**
 * THE SLACK CABLE SEAM (Milestone 4 §3.2 "Slack cable"; area E, M4.5). Owner: instruments,
 * `src/instruments/kinds/dredge/**`. Everyone else only calls: combat (Haul Taut's hit), audio (the cable sings), nav (a
 * loop is a hazard, never a wall). Hero-anim adds nothing: she is thrown by the existing knockdown. The Pinned Cliff's
 * fixed cables are the world's and are separate and static (src/world/sites/pinned-layout.js).
 *
 * The Dredge's paid-out loops as lines on the sand. `loopAt(pos)` names the loop she stands in; `taut(loopId, t)` is how
 * far that loop has lifted at time t of a Haul Taut (0 on the sand, 1 tight; the lift takes 1.2 s: DR4).
 * Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No cable is paid out yet: `LOOPS` is empty, `loopAt` answers null and `taut`
 * answers 0 (nothing lifts).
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

/** The loops on the sand now. Empty until the Dredge pays out cable. @type {ReadonlyArray<Readonly<CableLoop>>} */
export const LOOPS = Object.freeze([]);

/**
 * The loop whose closed line holds `pos`, or null.
 * @param {{ x: number, z: number }} pos
 * @returns {Readonly<CableLoop> | null}
 */
export function loopAt(pos) { return null; }

/**
 * How far loop `loopId` has lifted at sim time `t`: 0 on the sand, 1 tight.
 * @param {string} loopId
 * @param {number} t
 * @returns {number}
 */
export function taut(loopId, t) { return 0; }
