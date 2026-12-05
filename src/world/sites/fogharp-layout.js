/**
 * THE WINCHES SEAM (Milestone 4 §3.2 "Winches"; area B, M4.2). Owner: world, `src/world/sites/fogharp*.js`. Everyone else
 * only calls: systems (the quest "The Harp"), audio (each cable's hum is made from its pitch), people (a Netter whistles
 * the note of the winch she stands at), ui (the field note's five ticks), save.
 *
 * The Fog Harp's five winches as records: id, place, the cable's pitch now, its target, `tuned`. `turn(id, dir, dt)`
 * moves one winch's pitch. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No winch is placed yet: `WINCHES` is empty, `winchById` answers null and `turn`
 * answers null (nothing turned). The Harp's site point stays where src/world/island/sites.js has it.
 */

/**
 * @typedef {object} Winch
 * @property {string} id           'winch-1' .. 'winch-5'
 * @property {number} x            engine x (m)
 * @property {number} z            engine z (m)
 * @property {number} y            ground height at its bar (m)
 * @property {number} heading      radians: the way she faces to turn the bar (0 faces +z)
 * @property {number} pitch        the cable's pitch now, cents from the Harp's base note
 * @property {number} target       the pitch it must hold, cents (the five targets differ by a whole tone or more: MF6)
 * @property {boolean} tuned       HR2: true once its pitch has held within TUNE_CENTS of its target for TUNE_HOLD_S
 *
 * @typedef {object} TurnResult
 * @property {string} id
 * @property {number} pitch        cents after the turn
 * @property {boolean} tuned
 */

/** HR2's starting values (*): a winch is tuned when its pitch holds within 10 cents of its target for 1.0 s. */
export const TUNE_CENTS = 10;
export const TUNE_HOLD_S = 1.0;

/** The five winches. Empty until the blockout places them (wave 1). @type {ReadonlyArray<Readonly<Winch>>} */
export const WINCHES = Object.freeze([]);

/**
 * @param {string} id
 * @returns {Readonly<Winch> | null}
 */
export const winchById = (id) => WINCHES.find((w) => w.id === id) ?? null;

/**
 * Turn winch `id` one way (`dir` +1 tightens, -1 slackens) for `dt` seconds.
 * @param {string} id
 * @param {-1|1} dir
 * @param {number} dt
 * @returns {TurnResult | null}   null: no such winch (nothing turned)
 */
export function turn(id, dir, dt) { return null; }
