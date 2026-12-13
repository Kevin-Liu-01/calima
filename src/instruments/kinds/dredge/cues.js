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
  // (M4 build-out 4, behaviour) the fight's own beats
  recover: 'dredge-recover',           // a blow spent: it gathers itself (the lamp drops to wary)
  resume: 'dredge-resume',             // back to its work (walking or standing at its stop)
  cableCut: 'dredge-cable-cut',        // her blade through a loop's rope
  netted: 'dredge-netted', free: 'dredge-free',   // a net over the front drums, and off again
  stagger: 'dredge-stagger',           // a heavy blow or a coupling's break jolts the train off its stride
  calm: 'dredge-lamp-calm', wary: 'dredge-lamp-wary', hostile: 'dredge-lamp-hostile',
  dark: 'dredge-lamp-dark',            // Dust on its lamp (blind 6 s), or dead
});
