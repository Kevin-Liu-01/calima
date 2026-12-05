/**
 * HOUR THREE, LEG 7 ON THE GREY BLOCKOUT (Milestone 4; systems). Pure data and checks, no THREE and no page, so Node
 * plays read the same rules the page runs (tools/gates/systems/hour-three-play.mjs).
 *
 * Leg 7's first beats on grey: she walks north from Oro's to the Cloudline on foot (walk-north: the game's own
 * `region-enter`), enters the fog bank (fog-edge: `fog:entered`), and reaches Mistfold (mistfold: `site-reached`).
 * The rest of leg 7 (netter-whistle, tavo-harp, nesra, brazier-mistfold) is not built.
 *
 * THE BANK HERE IS A GREY STAND-IN. The real one is the sky lane's seam (environment.inBank / fogAt, M4-BRIEFS §3.2 and
 * WN2): fog only in the Cloudline, at dawn and dusk, below 150 m. Until it exists, ./grey.js puts the environment's own
 * `fogbank` weather on while she is near the Cloudline at dawn or dusk, and says she has entered the bank when she is
 * inside the Cloudline below the bank's top. The sight factor it reports is the environment's own
 * (`environment.perceptionScale`), never worked out here.
 */
import { STREET } from '../../world/blockout/places.js';

export const LEG7_GREY_BEATS = Object.freeze(['walk-north', 'fog-edge', 'mistfold']);
export const LEG7_NOT_BUILT = Object.freeze(['netter-whistle', 'tavo-harp', 'nesra', 'brazier-mistfold']);

/** The grey bank (BIBLE: fog below 150 m in the Cloudline at dawn and dusk; WN2). */
export const BANK = Object.freeze({
  region: 'cloudline',
  topM: 150,
  phases: Object.freeze(['dawn', 'dusk']),
  // the bank's weather is put on once she is this close to the Cloudline (signed depth, m), so its fade is over before
  // she reaches it, and taken off once she is this far out
  onDepthM: -90, offDepthM: -120,
  fadeS: 6,
  // the bank counts as there once the environment's fogbank weight has faded in this far (env.w.fogbank, 0-1): at
  // 6fa08e4d she reached the Cloudline inside the 6 s fade and fog:entered carried a sight factor still on its way down
  fullWeight: 0.99,
});

/** Is she in the grey bank? depth: her signed depth in the Cloudline (m, > 0 inside); y: her feet (m); phase: the sky's. */
export function inBank({ depth, y, phase, weight = 1 }) {
  return depth > 0 && y < BANK.topM && BANK.phases.includes(phase) && weight >= BANK.fullWeight;
}

/** Should the bank's weather be on? (near the Cloudline, at dawn or dusk) */
export function bankWeatherWanted({ depth, phase, on }) {
  if (!BANK.phases.includes(phase)) return false;
  return on ? depth > BANK.offDepthM : depth >= BANK.onDepthM;
}

/** Mistfold reached: on its street (the blockout's), within 6 m of it on any side. */
export const MISTFOLD = Object.freeze({ id: 'mistfold', x0: STREET.x0 - 6, x1: STREET.x1 + 6, z: STREET.z, halfZ: STREET.half + 6 });
export function mistfoldReached(x, z) {
  return x >= MISTFOLD.x0 && x <= MISTFOLD.x1 && Math.abs(z - MISTFOLD.z) <= MISTFOLD.halfZ;
}
