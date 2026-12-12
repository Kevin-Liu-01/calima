/**
 * EN1 and EN4's lines for the M4 regions (Milestone 4 area I), as data both halves read: the page row
 * (tools/perf/m4-stream.mjs) carries her along them, the Node twin (m4-stream.test.mjs) sweeps the regions seam along
 * the same lines. Engine (x, z); a line runs from `a` (outside `to`'s approach for its mode, by 10 m or more) to `b`
 * (inside `to`). Each border is crossed each way, from cold: the line the other way starts deep in the region the first
 * line entered.
 *
 *   malpais-cloudline-jog   the Malpais' cinder up into the Cloudline's lower forest, east of the way-in trail's foot
 *   cloudline-flank-jog     T4's shoulder west over the saddle down to the Flank's slope (the walk the kite saves)
 *   flank-pans-jog          the Flank's bench south across the sea cliff's top to the Pans' north shore
 *   the GLIDE (EN4, F99)    off T4's top (64, -320) on bearing 245 at kite speed for 60 s: over the canopy, out past the
 *                           forest's west edge at about 170 m, over the Flank from 200 m on (the Flank's air approach is
 *                           150 m: she is in it from the glide's first metres)
 * The brief's other crossings (Holds to the Cloudline: the two share no border, the Caldera's blockout lies between; a
 * basket ride; the Caldera crossed on foot: not built) are not here yet.
 */
export const JOG_MS = 5.0;
export const KITE_MS = 10.0;

const line = (id, from, to, mode, speed, a, b) => Object.freeze({ id, from, to, mode, speed, a: Object.freeze(a), b: Object.freeze(b) });

export const M4_CROSSINGS = Object.freeze([
  line('malpais-cloudline-jog', 'malpais', 'cloudline', 'walk', JOG_MS, { x: 205, z: -50 }, { x: 190, z: -190 }),
  line('cloudline-malpais-jog', 'cloudline', 'malpais', 'walk', JOG_MS, { x: 190, z: -280 }, { x: 205, z: -50 }),
  line('cloudline-flank-jog', 'cloudline', 'flank', 'walk', JOG_MS, { x: 60, z: -330 }, { x: -150, z: -330 }),
  line('flank-cloudline-jog', 'flank', 'cloudline', 'walk', JOG_MS, { x: -180, z: -330 }, { x: 60, z: -330 }),
  line('flank-pans-jog', 'flank', 'pans', 'walk', JOG_MS, { x: -300, z: -60 }, { x: -300, z: 160 }),
  line('pans-flank-jog', 'pans', 'flank', 'walk', JOG_MS, { x: -300, z: 250 }, { x: -300, z: 20 }),
]);

/** T4's top and the glide's bearing (M4-FREEZE §1, F99). */
export const T4 = Object.freeze({ x: 64, z: -320 });
export const GLIDE = Object.freeze({ from: T4, bearingDeg: 245, speed: KITE_MS, seconds: 60, window: 30, sink: 1.5, minAgl: 25, startAgl: 30 });
/** The glide's ground track at `s` m out: engine (x, z). Bearing is clockwise from north (-z). */
export const glideAt = (s, g = GLIDE) => {
  const r = (g.bearingDeg * Math.PI) / 180;
  return { x: g.from.x + Math.sin(r) * s, z: g.from.z - Math.cos(r) * s };
};
