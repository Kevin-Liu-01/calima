/**
 * THE FAUNA SEAM (M3 briefs §3.2 "Fauna"; area H, M3.9). Owner: world, `src/world/fauna/**`. Everyone else only calls:
 * systems (the loot rows), audio (the calls). Instruments NEVER call it: Instruments ignore animals (§3.2), so nothing
 * under src/instruments/ imports this file (tools/gates/instruments/m3/seams.test.mjs checks it).
 *
 * The species (./species.js), a region's homes (./spawns.js) and the one shared mover (./mover.js). The live half, which
 * stands and draws the animals near her, is ./live.js (the only file here with three.js). Until it is installed the mover
 * holds no animal. Pure: no THREE, no DOM, so Node reads it.
 */
import { SPECIES } from './species.js';
import { spawnsFor } from './spawns.js';

/**
 * @typedef {'hide'|'horn'|'meat'|'scale'|'feather'} FaunaLoot
 *
 * @typedef {object} Species
 * @property {string} id                 e.g. 'rabbit', 'giant-lizard', 'gull', 'shearwater', 'blind-crab' (BIBLE §3.5)
 * @property {string} name
 * @property {ReadonlyArray<string>} regions   region ids of src/core/regions.js REGIONS
 * @property {number} density            animals per hectare in each of its regions (*)
 * @property {'walk'|'fly'|'ambient'} moves  'ambient': never moves off its spot, never scared (the blind crab)
 * @property {number} triCap             FA1: <= 8,000 triangles
 * @property {ReadonlyArray<string>} clips     walk and idle, or fly and idle
 * @property {ReadonlyArray<FaunaLoot>} loot
 * @property {number} scareM             she startles it within this distance (m) (*)
 *
 * @typedef {object} Spawn
 * @property {string} species
 * @property {string} region
 * @property {number} x
 * @property {number} z
 * @property {number} [hour]             the hour of day it appears (shearwaters over the Pans at dusk)
 *
 * @typedef {object} Animal
 * @property {string} id
 * @property {string} species
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} heading            radians (0 faces +z)
 * @property {'idle'|'walk'|'run'|'fly'|'down'|'up'|'fall'|'dead'} state
 *
 * @typedef {object} FaunaMover          the one shared mover on the walk grid (FA3: 0 path segments through
 *                                       collision, no animal inside a dwelling ring)
 * @property {ReadonlyArray<Readonly<Animal>>} animals
 * @property {(dt: number) => void} step
 * @property {(regionId: string) => void} enter    spawn a region's animals (on the regions seam's `approach`)
 * @property {(regionId: string) => void} leave    release them (on `depart`)
 */

export { SPECIES, spawnsFor };

const NONE = Object.freeze([]);
let live = null;
/** The live half puts itself here (./live.js), and takes itself away with null. */
export const bindLive = (l) => { live = l; };

/** The shared mover: the live half's, or nothing at all before it is installed. @type {Readonly<FaunaMover>} */
export const MOVER = Object.freeze({
  get animals() { return live ? live.mover.animals : NONE; },
  step(dt) { live?.mover.step(dt); },
  enter(regionId) { live?.enter(regionId); },
  leave(regionId) { live?.leave(regionId); },
});

/**
 * Startle every animal near a point (her footfall, a shot's impact, a Kiln's shell). Returns how many fled.
 * Instruments never call it.
 * @param {{ x: number, z: number }} point
 * @param {number} [radiusM]  defaults to each species' own scareM
 * @returns {number}
 */
export function scare(point, radiusM) { return live ? live.mover.scare(point, radiusM ?? null) : 0; }
