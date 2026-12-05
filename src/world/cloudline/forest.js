/**
 * THE CANOPY SEAM (Milestone 4 §3.2 "Canopy"; area A, M4.1). Owner: world, `src/world/cloudline/**`. Everyone else only
 * calls: hero-anim (the kite neither opens nor flies below the canopy top; landing fields are open ground), instruments
 * (trunks block sight by real occlusion; a Sonde holds above the canopy), nav, fauna, audio (drip), engine (masks).
 *
 * The Cloudline forest as data: seeded tree places, each with its species and height. Drawn through
 * `src/world/impostors/**` (engine), never from here. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No tree is placed yet, so the canopy is open everywhere: `canopyTopAt` answers 0 and
 * `trunkNear` answers null. A caller can wire against it now and gets the open-ground answer it has today.
 */

/**
 * @typedef {'laurel'|'heather'|'fern'} ForestSpecies   the three plants of CL2 (a fern is never cover: CL4)
 *
 * @typedef {object} Tree
 * @property {string} id
 * @property {ForestSpecies} species
 * @property {number} x            engine x (m)
 * @property {number} z            engine z (m)
 * @property {number} y            ground height under the trunk (m)
 * @property {number} height       trunk foot to crown top (m)
 * @property {number} crownR       crown radius (m)
 * @property {number} trunkR       trunk radius at chest height (m); a fern's is 0
 *
 * @typedef {object} ForestData
 * @property {number} seed
 * @property {ReadonlyArray<Readonly<Tree>>} trees
 * @property {{ min: number, max: number }} band   trees stand only between these ground heights (m): CL1 says 60-215
 */

/** CL1: trees only between 60 and 215 m of ground height. */
export const FOREST_BAND = Object.freeze({ min: 60, max: 215 });

/** The forest as data. Empty until the blockout seeds it (wave 1). @type {Readonly<ForestData>} */
export const FOREST = Object.freeze({ seed: 0, trees: Object.freeze([]), band: FOREST_BAND });

/**
 * The top of the canopy over (x, z), metres above sea level; 0 where it is open (no crown overhead).
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function canopyTopAt(x, z) { return 0; }

/**
 * The nearest trunk within `r` metres of `pos`, or null. Ferns have no trunk and are never returned.
 * @param {{ x: number, z: number }} pos
 * @param {number} r
 * @returns {Readonly<Tree> | null}
 */
export function trunkNear(pos, r) { return null; }
