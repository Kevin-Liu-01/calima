/**
 * THE DREDGE'S CUES (Milestone 4 wave 1, area E; brief §8 DR9: every state change fires a cue id; >= 6 voice cues).
 * Proposed ids only: the audio lane adds them to the manifest (brief §3.2 "Cues"); until then a fired id plays nothing.
 */
export const DREDGE_CUES = Object.freeze({
  walk: 'dredge-walk',                 // it sets off from a stop
  stop: 'dredge-stop',                 // it halts at a stop (fires even when the sand refuses a loop)
  payOut: 'dredge-pay-out',            // a loop laid on the sand
  takeUp: 'dredge-take-up',            // the oldest loop wound back
  haulSing: 'dredge-haul-sing',        // Haul Taut: the loop lifts and sings (fires on the tick the lift starts)
  haulSnap: 'dredge-haul-snap',        // ... and snaps tight 1.2 s later
  coilWindup: 'dredge-coil-windup', coil: 'dredge-coil-sweep',
  dragWindup: 'dredge-drag-windup', drag: 'dredge-cutter-drag',
  lashWindup: 'dredge-lash-windup', lash: 'dredge-cable-lash',
  couplingBreak: 'dredge-coupling-break',
  reelPried: 'dredge-reel-pried',
  calm: 'dredge-lamp-calm', wary: 'dredge-lamp-wary', hostile: 'dredge-lamp-hostile',
});
