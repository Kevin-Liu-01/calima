/**
 * THE DREDGE AT BLOCKOUT (Milestone 4 wave 1, area E; bible §7.4 #11; IP-private §P7: no board design, drawn fresh in
 * the shared language). A grey hull: size, proportion and silhouette only. Imports nothing, so Node reads it.
 *
 * A cable-laying train: seven rigid drums in a row on universal joints, one pair of short straight legs under each drum
 * (14 legs), a cutter drum at the front on ONE side arm with its axle across the path, a cable reel on a frame behind.
 * The checks that keep it a tool and not an animal (brief §8):
 *   - no spine that flexes: each drum is rigid and each joint turns only as far as the path turns (./rules.js);
 *   - no head, jaw or tail: the cutter is a drum on a side arm, never a ring of teeth facing forward; the lamp is a
 *     small kit drum on the first drum's right shoulder, never a lens on a neck; the reel is a spool on a frame;
 *   - it never goes under: it is the lowest kind (1.4 m) and every part stays above the sand.
 *
 * Frames. A segment's own frame: x across (to its right), y up from the drum's axis, z forward along the train.
 * Part types are the M3 kinds' (box, cyl, strut), so the same grey builder idea applies.
 */

/** DR1: 12.0 x 1.6 x 1.4 m, large, at most 80 k triangles; 7 segments, 14 legs, 6 couplings. */
export const DREDGE_ROSTER = Object.freeze({ L: 12.0, W: 1.6, H: 1.4, cls: 'large', triCap: 80000, segments: 7, legs: 14, couplings: 6 });

/**
 * The train's measures (m). Drum centre to drum centre is `pitch`; the gap between two drums holds one coupling.
 * The drum's axis stands `axisY` over the ground under its legs (legClear + drumR): every drum centre >= 0.5 m (DR2).
 */
export const TRAIN = Object.freeze({
  drumR: 0.45, drumL: 1.2, pitch: 1.5,
  legClear: 0.22, axisY: 0.67,
  cutterAhead: 0.85, reelBehind: 0.95,
  couplingW: 0.30, footX: 0.70, padR: 0.11, legR: 0.08,
  // fix round (the judge's FIX LIST 3): each leg rakes fore or aft like a survey tripod's (the right leg's foot ahead of
  // its hip, the left leg's behind), so from either side both legs of a pair read as an open V: 14 legs countable. The
  // foot lands past the drum's end (0.70 > 0.60, in the coupling's gap), so even from above the far foot shows there
  // (filmed at 64653397 with 0.30: from F23's and F86's raised lenses the far foot hid behind its own drum)
  hipZ: 0.15, footZ: 0.70,
  // fix round (FIX LIST 5): the cutter roller sits off the centre line, toward its arm's side (left), so the train's nose
  // is asymmetric: a roller on an arm, never a jaw under a face
  cutterX: -0.2,
});

/** The lamp's facing (FIX LIST 5): forward and turned 35 deg out to the right, off the train's centre line. */
export const LAMP_FACE = Object.freeze([Math.sin(35 * Math.PI / 180), 0, Math.cos(35 * Math.PI / 180)]);

const box = (name, c, s, f = {}) => ({ name, type: 'box', c, s, ...f });
const cyl = (name, c, r, h, axis = 'y', f = {}) => ({ name, type: 'cyl', c, r, h, axis, ...f });
const strut = (name, a, b, r, f = {}) => ({ name, type: 'strut', a, b, r, ...f });

const { drumR: R, drumL: DL, axisY: AY, cutterX: CX } = TRAIN;

/**
 * The parts of segment i (0 = the front), in that segment's own frame.
 * @param {number} i
 */
export function segmentParts(i) {
  const n = i + 1, parts = [
    cyl(`drum${n}`, [0, 0, 0], R, DL, 'z', { tone: 'enamel' }),
    // two hoops on the drum (the shared language's brass bands; grey at blockout)
    cyl(`hoop${n}a`, [0, 0, 0.42], R + 0.02, 0.06, 'z', { tone: 'brass' }),
    cyl(`hoop${n}b`, [0, 0, -0.42], R + 0.02, 0.06, 'z', { tone: 'brass' }),
  ];
  // one pair of short straight legs: hip on the drum's flank, foot out and down to the sand (14 legs over 7 drums)
  for (const [side, sx] of [['R', 1], ['L', -1]]) {
    const sz = sx;   // the right leg rakes forward, the left back
    parts.push(
      // the hip sits on the drum's flank at its middle, so the whole leg stands outside the drum and reads broadside
      // (F23-dredge at fe998ea9: legs hung from under the drum, 0.05 m thick, and read as thin pins, 7 of 14 seen)
      box(`hip${n}${side}`, [sx * 0.50, -0.06, sz * TRAIN.hipZ], [0.12, 0.20, 0.24], { tone: 'leg' }),
      strut(`leg${n}${side}`, [sx * 0.52, -0.10, sz * TRAIN.hipZ], [sx * TRAIN.footX, -AY + 0.08, sz * TRAIN.footZ], TRAIN.legR, { tone: 'leg', leg: true, side }),
      cyl(`pad${n}${side}`, [sx * TRAIN.footX, -AY + 0.03, sz * TRAIN.footZ], TRAIN.padR, 0.06, 'y', { tone: 'leg' }),
    );
  }
  // the coupling behind this drum (six: none behind the last): a universal joint block 0.30 m across (DR6)
  if (i < 6) parts.push(box(`coupling${n}`, [0, 0, -0.75], [TRAIN.couplingW, TRAIN.couplingW, 0.30], { tone: 'joint', weak: 'coupling' }));
  if (i === 0) {
    // the lamp: a small kit drum in a square instrument housing, out on the first drum's RIGHT shoulder (off the centre
    // line, FIX LIST 5), its face forward and turned out (LAMP_FACE); top at 1.33 m over the sand
    parts.push(
      strut('lampPost', [0.36, 0.26, 0.22], [0.40, 0.40, 0.22], 0.04, { tone: 'joint' }),
      cyl('lamp', [0.40, 0.52, 0.22], 0.13, 0.22, 'z', { tone: 'lamp', face: LAMP_FACE }),
    );
    // the cutter: a drum ACROSS the path at the front, on one side arm from the left flank (no ring of teeth)
    parts.push(
      strut('cutterArm', [-0.46, -0.08, 0.45], [-0.68, -0.30, 1.15], 0.06, { tone: 'joint' }),
      cyl('cutterBearing', [-0.68, -0.30, 1.15], 0.10, 0.08, 'x', { tone: 'brass' }),
      cyl('cutter', [CX, -0.30, 1.15], 0.30, 0.88, 'x', { tone: 'bronze', weak: 'cutter' }),
    );
    for (let k = 0; k < 6; k++) {
      // flat ribs along the cutter's length (a mill roller), not teeth: none points forward at rest
      const a = (k / 6) * Math.PI * 2;
      parts.push(box(`cutterRib${k + 1}`, [CX, -0.30 + Math.sin(a) * 0.31, 1.15 + Math.cos(a) * 0.31], [0.84, 0.03, 0.05], { tone: 'bronze', rib: a }));
    }
  }
  if (i === 6) {
    // the reel: a spool on a frame behind the last drum, its axle across the path
    parts.push(
      box('reelPlateR', [0.50, 0.02, -1.10], [0.05, 0.80, 0.80], { tone: 'joint' }),
      box('reelPlateL', [-0.50, 0.02, -1.10], [0.05, 0.80, 0.80], { tone: 'joint' }),
      strut('reelStayR', [0.36, 0.10, -0.55], [0.50, 0.02, -1.10], 0.04, { tone: 'joint' }),
      strut('reelStayL', [-0.36, 0.10, -0.55], [-0.50, 0.02, -1.10], 0.04, { tone: 'joint' }),
      cyl('reel', [0, 0.05, -1.10], 0.45, 0.90, 'x', { tone: 'bronze', weak: 'reel' }),
      cyl('reelCable', [0, 0.05, -1.10], 0.40, 0.80, 'x', { tone: 'cable' }),
    );
  }
  return parts;
}

/** Every part of the train, each tagged with its segment. */
export const DREDGE_PARTS = Object.freeze(Array.from({ length: 7 }, (_, i) => segmentParts(i).map((p) => ({ ...p, seg: i }))).flat());

/**
 * The extent of one part in its segment's frame: { minX, maxX, minY, maxY, minZ, maxZ } (struts by their end points and
 * radius; cylinders by their axis). Used by the size check (DR1) and the above-ground check (DR2).
 */
export function partExtent(p) {
  if (p.type === 'box') {
    const [cx, cy, cz] = p.c, [sx, sy, sz] = p.s;
    return { minX: cx - sx / 2, maxX: cx + sx / 2, minY: cy - sy / 2, maxY: cy + sy / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 };
  }
  if (p.type === 'cyl') {
    const [cx, cy, cz] = p.c, h = p.h / 2, r = p.r;
    const ex = p.axis === 'x' ? h : r, ey = p.axis === 'y' ? h : r, ez = p.axis === 'z' ? h : r;
    return { minX: cx - ex, maxX: cx + ex, minY: cy - ey, maxY: cy + ey, minZ: cz - ez, maxZ: cz + ez };
  }
  const [a, b, r] = [p.a, p.b, p.r];
  return {
    minX: Math.min(a[0], b[0]) - r, maxX: Math.max(a[0], b[0]) + r, minY: Math.min(a[1], b[1]) - r, maxY: Math.max(a[1], b[1]) + r,
    minZ: Math.min(a[2], b[2]) - r, maxZ: Math.max(a[2], b[2]) + r,
  };
}

/** How far each segment's parts reach below its axis (m): the lowest hull point is axis y minus this. */
export const SEG_BELOW = Object.freeze(Array.from({ length: 7 }, (_, i) => -Math.min(...segmentParts(i).map((p) => partExtent(p).minY))));
/** How far each segment's parts reach ahead of and behind its centre (m), for the ground samples under it. */
export const SEG_REACH = Object.freeze(Array.from({ length: 7 }, (_, i) => {
  const e = segmentParts(i).map(partExtent);
  return Object.freeze({ front: Math.max(...e.map((x) => x.maxZ)), back: -Math.min(...e.map((x) => x.minZ)), side: Math.max(...e.map((x) => Math.max(x.maxX, -x.minX))) });
}));
