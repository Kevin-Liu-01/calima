/**
 * HOUR THREE, LEG 7 (Milestone 4; systems). Pure data and checks, no page, so Node plays read the same rules the page
 * runs (tools/gates/systems/hour-three-play.mjs).
 *
 * Leg 7's first beats: she walks north from Oro's to the Cloudline on foot (walk-north: the game's own `region-enter`),
 * enters the fog bank (fog-edge: `fog:entered`), and reaches Mistfold (mistfold: `site-reached`). The rest of leg 7
 * (netter-whistle, tavo-harp, nesra, brazier-mistfold) is not built.
 *
 * THE BANK IS THE REAL ONE now: the sky lane's seam in src/world/environment.js (`fogAt`, `inBank`, `perceptionAt`;
 * M4-BRIEFS §3.2 and WN2): fog only in the Cloudline, at dawn and dusk, below its 110-150 m top. Nothing here switches
 * the weather any more. She is "in the bank" when the fog's density a metre over her feet reaches BANK.inside, and out
 * again when it falls under BANK.leave (so she does not flicker in and out on its edge). The sight the game reports
 * there is the environment's own (`perceptionAt`), never worked out here.
 */
import { STREET } from '../../world/blockout/places.js';
import { BANK as SEAM } from '../../world/environment.js';

export const LEG7_GREY_BEATS = Object.freeze(['walk-north', 'fog-edge', 'mistfold']);
export const LEG7_NOT_BUILT = Object.freeze(['netter-whistle', 'tavo-harp', 'nesra', 'brazier-mistfold']);

/** The bank as leg 7 reads it: the seam's region and edge, and the height over her feet it is read at. */
export const BANK = Object.freeze({ region: SEAM.region, inside: SEAM.inside, leave: SEAM.inside - 0.05, sight: SEAM.sight, readUpM: 1.0 });

/** In the bank? `fog`: the seam's density a metre over her feet; `was`: whether she was in it a moment ago. */
export function inBankEdge(fog, was = false) {
  return was ? fog >= BANK.leave : fog >= BANK.inside;
}

/** Mistfold reached: on its street (the blockout's), within 6 m of it on any side. */
export const MISTFOLD = Object.freeze({ id: 'mistfold', x0: STREET.x0 - 6, x1: STREET.x1 + 6, z: STREET.z, halfZ: STREET.half + 6 });
export function mistfoldReached(x, z) {
  return x >= MISTFOLD.x0 && x <= MISTFOLD.x1 && Math.abs(z - MISTFOLD.z) <= MISTFOLD.halfZ;
}
