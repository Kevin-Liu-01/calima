/**
 * THE RIDE AND WORLD HANDS SEAM (Milestone 4 §3.2 "Ride and world hands"; area B, M4.2). Owner: hero-anim,
 * `src/entities/anim/worldHands.js` and the ride branch of `src/entities/player.js`. Everyone else only calls:
 * settlements and world (they give the two hand frames: the winch's bar, the basket's rim), combat (no weapon verb
 * while riding or turning), cloth, ui (the prompt).
 *
 *   player.ride             'none' | 'boarding' | 'riding' | 'alighting'   (RIDE_STATES)
 *   worldHands(L, R)        put both hands on a prop in the world; null lets go
 *
 * The owner's bars hold here as everywhere (MF3, MF4): no wrist above its shoulder joint, never a hand behind the head,
 * no elbow above its shoulder. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. Nothing holds a prop yet: `worldHands` answers null (the hands stay with the layers
 * that drive them today) and `canUseWeapon` answers true for 'none', the only ride state the game has today.
 */

/**
 * @typedef {'none'|'boarding'|'riding'|'alighting'} RideState
 *
 * @typedef {object} HandFrame        a hand's target on a prop, in world space
 * @property {{ x: number, y: number, z: number }} pos     the palm's centre (m)
 * @property {{ x: number, y: number, z: number }} normal  the way the palm faces (unit)
 * @property {{ x: number, y: number, z: number }} along   the bar or rim's direction at the grip (unit)
 *
 * @typedef {object} WorldGrip
 * @property {Readonly<HandFrame>} left
 * @property {Readonly<HandFrame>} right
 * @property {number} weight          0..1: how far the hands have come to the prop (grip 400-600 ms*, release <= 400 ms*)
 */

/** The ride states, in the order a ride runs through them. */
export const RIDE_STATES = Object.freeze(['none', 'boarding', 'riding', 'alighting']);

/**
 * Put her hands on a prop in the world. Both frames or neither: `worldHands(null, null)` lets go.
 * @param {Readonly<HandFrame> | null} targetL
 * @param {Readonly<HandFrame> | null} targetR
 * @returns {Readonly<WorldGrip> | null}   null: no grip (the hands stay with the layers that drive them now)
 */
export function worldHands(targetL, targetR) { return null; }

/**
 * MF4: no weapon verb answers while `ride` is not 'none'.
 * @param {RideState | undefined} ride
 * @returns {boolean}
 */
export const canUseWeapon = (ride) => (ride ?? 'none') === 'none';
