/**
 * THE WINCHES SEAM (Milestone 4 §3.2 "Winches"; area B, M4.2). Owner: world, `src/world/sites/fogharp*.js`. Everyone else
 * only calls: systems (the quest "The Harp"), audio (each cable's hum is made from its pitch), people (a Netter whistles
 * the note of the winch she stands at), ui (the field note's five ticks), save.
 *
 * The Fog Harp's five winches as records: id, place, the cable's pitch now, its target, `tuned`. `turn(id, dir, dt)`
 * moves one winch's pitch. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT. The Harp is a fog collector: two masts, a top beam, and five cables hanging from the beam down to
 * five winches. Its ruled 60 m is the SPAN (the plan's default, MF0): the beam crosses the barranco on bearing 126 / 306
 * through the Harp's site, from the west footing to the east one. A 60 m tall frame on the 92 m floor would top out at
 * about 152 m, at the fog's top, so the height is not the 60 m. The winches stand along the frame's foot, 12 m apart.
 * Each stands on its own flat pad (the site is a 34 deg slope; the ground itself is not cut yet, so the blockout draws
 * the pad as a block). Heights are the island recipe's ground; row 0 (src/world/blockout/row0.mjs) measures them.
 */
import { heightAt } from '../island/recipe.js';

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
/** (*) how fast a turned bar moves the pitch, cents a second. */
export const TURN_CENTS_S = 120;

const R = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** The frame. The span runs from the west footing to the east one (60 m); the beam's top is BEAM_Y. */
const W = { x: 151.7, z: -246.6 }, E = { x: 200.3, z: -211.4 };
const SPAN = Math.hypot(E.x - W.x, E.z - W.z);
const DIR = { x: (E.x - W.x) / SPAN, z: (E.z - W.z) / SPAN };
/** (*) the beam stands 28 m over the barranco's floor (92 m): 19 m over the west footing, 24 m over the east one. */
const BEAM_Y = 120;

export const HARP_FRAME = Object.freeze({
  span: R(SPAN), bearing: R((Math.atan2(DIR.x, -DIR.z) * 180) / Math.PI, 1),
  west: Object.freeze({ x: W.x, z: W.z, y: R(heightAt(W.x, W.z)) }),
  east: Object.freeze({ x: E.x, z: E.z, y: R(heightAt(E.x, E.z)) }),
  beamY: BEAM_Y,
  /** the site point the bible gives the Harp (src/world/island/sites.js), on the barranco's floor under the beam */
  site: Object.freeze({ x: 176, z: -229 }),
});

/** She faces across the span, north-east, toward the bar. */
const HEADING = R(Math.atan2(DIR.z, -DIR.x), 4);
/** (*) the five targets differ by a whole tone (200 cents) or more; the starting pitches are off target (the Harp is out of tune). */
const TARGETS = [0, 200, 400, 700, 900];
const START = [-310, 520, 130, 1010, 600];

/**
 * The five winches, 12 m apart along the frame's foot, west to east, the first and last 6 m in from the masts. Round 1
 * spaced them 15 m from mast to mast, so cables 1 and 5 hung inside the masts and only 3 of 5 could be seen (F73 at
 * 894970ad: cable-1 and cable-5 0 % seen). winch-3 stays at the barranco's floor (176, -229).
 * @type {ReadonlyArray<Readonly<Winch>>}
 */
export const WINCH_STEP_M = 12;
export const WINCH_INSET_M = 6;
export const WINCHES = Object.freeze([0, 1, 2, 3, 4].map((i) => {
  const along = WINCH_INSET_M + WINCH_STEP_M * i, x = R(W.x + DIR.x * along, 1), z = R(W.z + DIR.z * along, 1);
  return Object.freeze({ id: `winch-${i + 1}`, x, z, y: R(heightAt(x, z)), heading: HEADING, pitch: START[i], target: TARGETS[i], tuned: false });
}));

/**
 * THE HARP'S SHAPE (M4 build-out, look): the frame is drawn as a harp across the barranco, so it reads from a distance as
 * what it is. The west mast is the PILLAR (the tall one, a bronze scroll on its top); the beam is the NECK, a swan curve
 * from the pillar's top down to the east mast (the KNEE); the SOUNDBOARD is a straight bronze gutter from the pillar's
 * foot up to the knee. Between neck and soundboard hangs the COMB: fine wires that take the fog's water (the fog-harp
 * collector's own way: vertical wires, not a net), longest at the pillar and shortest at the knee, as a harp's strings.
 * The five tuned cables hang from the neck through the soundboard to their winches: the longest (winch 1, the lowest
 * note) by the pillar, the shortest (winch 5, the highest) by the knee. The ruled 60 m is still the span between the
 * two masts (HARP_FRAME is unchanged); beamY is the record's beam height (the blockout's), not the drawn knee's. Everything stays under 131 m, so F73's frozen lens
 * (aimed 103 m, 58 m off, fov 55) holds the whole Harp.
 *
 * Heights are world m; `a` is m along the span from the west footing (0) to the east one (HARP_FRAME.span).
 */
/** The neck's centre line: a cubic Bezier in (a, y) from the pillar's top to the knee. */
export const HARP_NECK = Object.freeze({
  // (M4 build-out fix round, the blind judge: "pillar 128.5 vs knee 121.85, about 5 % apart: the outline is still a
  // goalpost with a sagging top; one strong pillar and a clear triangle") the neck sweeps down from the pillar's top to a
  // LOW knee 12.7 m over the east footing, so the Harp is a triangle: the tall pillar, the falling swan neck, the
  // soundboard along its foot
  p: Object.freeze([[0, 127.4], [16, 133.0], [34, 110.0], [R(SPAN), 112.2]].map((q) => Object.freeze(q))),
  /** the truss's depth at the pillar and at the knee, m (it tapers) */
  depth0: 2.1, depth1: 1.0,
  /** its half width across the span, m */
  halfW: 0.62,
});
/** The soundboard: a straight bronze gutter girder from the pillar's foot to the knee (its top edge's height). */
export const HARP_SOUNDBOARD = Object.freeze({ y0: 108.6, y1: 109.6, depth: 0.9, halfW: 0.45 });

const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };
/** The neck at `a`: its centre height and depth (x(t) rises with t, so `a` is found by halving). */
export function neckAt(a) {
  const [P0, P1, P2, P3] = HARP_NECK.p;
  let lo = 0, hi = 1;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (bez(P0[0], P1[0], P2[0], P3[0], m) < a) lo = m; else hi = m; }
  const t = (lo + hi) / 2;
  const depth = HARP_NECK.depth0 + (HARP_NECK.depth1 - HARP_NECK.depth0) * Math.min(1, Math.max(0, a / SPAN));
  return { y: bez(P0[1], P1[1], P2[1], P3[1], t), depth, t };
}
/** The soundboard's top edge at `a` (the gutter's rim). */
export const soundboardAt = (a) => HARP_SOUNDBOARD.y0 + (HARP_SOUNDBOARD.y1 - HARP_SOUNDBOARD.y0) * Math.min(1, Math.max(0, a / SPAN));
/** m along the span from the west footing, for a world (x, z). */
export const alongSpan = (x, z) => (x - W.x) * DIR.x + (z - W.z) * DIR.z;

/** Each winch's cable: from the neck's lower chord straight down to the winch's drum (1 m over its pad). */
export const HARP_CABLES = Object.freeze(WINCHES.map((w) => {
  const n = neckAt(alongSpan(w.x, w.z));
  return Object.freeze({ id: `cable-${w.id.slice(6)}`, winch: w.id, x: w.x, z: w.z, y0: R(w.y + 1), y1: R(n.y - n.depth / 2) });
}));

/**
 * @param {string} id
 * @returns {Readonly<Winch> | null}
 */
export const winchById = (id) => WINCHES.find((w) => w.id === id) ?? null;

/* the live pitches: the records hold the starting state; turn() moves a copy */
const live = new Map();
const liveOf = (w) => { let s = live.get(w.id); if (!s) live.set(w.id, (s = { pitch: w.pitch, held: 0, tuned: false })); return s; };

/**
 * Turn winch `id` one way (`dir` +1 tightens, -1 slackens; 0 holds the bar still) for `dt` seconds. The hold toward
 * `tuned` counts whenever the pitch is within TUNE_CENTS of the target, turning or held.
 * @param {string} id
 * @param {-1|0|1} dir
 * @param {number} dt
 * @returns {TurnResult | null}   null: no such winch (nothing turned)
 */
export function turn(id, dir, dt) {
  const w = winchById(id);
  if (!w) return null;
  const s = liveOf(w);
  s.pitch += Math.sign(dir) * TURN_CENTS_S * Math.max(0, dt);
  if (Math.abs(s.pitch - w.target) <= TUNE_CENTS) { s.held += Math.max(0, dt); if (s.held >= TUNE_HOLD_S) s.tuned = true; }
  else s.held = 0;
  return { id, pitch: R(s.pitch, 1), tuned: s.tuned };
}

/** The pitch and tuned state now (the record's starting state until a turn). */
export function winchNow(id) {
  const w = winchById(id);
  if (!w) return null;
  const s = liveOf(w);
  return { id, pitch: R(s.pitch, 1), tuned: s.tuned };
}

/** Back to the starting state (a new game, a test). */
export function resetWinches() { live.clear(); }

/* ------------------------------------------------------------------ the bar she works (M4 build-out 4, behaviour; MF3) */
/**
 * THE LEVER. Each winch is worked by a pump lever: two bronze arms from the drum's axle (1.0 m over the pad) to a laurel
 * bar across her, LEVER.arm (0.7 m) toward her. Its mesh is the Harp's `winch-lever` (tools/build/recipes/settlements/
 * mistfold/harp.mjs winchLever), drawn once a winch and turned about the axle by `leverAngle(pitch)`.
 *
 * The lever's angle is a function of the cable's pitch alone: one full stroke (down and back up) for every
 * LEVER.centsPerStroke of pitch, so a fast turn far from the note pumps it (120 cents a second: 1.3 strokes a second),
 * each pawl notch near the note clicks it a short way, and the pawl holding the note holds the lever still. A frozen
 * frame of a pitch draws the same lever, and her hands follow it (rule 32).
 *
 * The bar rides between 0.98 m and 1.16 m over the pad (rest 0.10 rad up, 0.13 rad each way): between her hip and her
 * chest (F74's bar), never near her shoulders (Kevin's bars: no wrist above its shoulder joint).
 */
export const LEVER = Object.freeze({
  /** m: the axle over the pad; the bar's distance from the axle */
  axleY: 1.0, arm: 0.7,
  /** m: the bar's half length; her grips' half spread (the felt grips' centres) */
  halfBar: 0.8, grip: 0.27,
  /** m: the bar's radius at the grip (the felt) */
  gripR: 0.043,
  /** rad: the lever's rest (up from level) and its stroke each way */
  rest: 0.10, stroke: 0.13,
  /** cents of pitch to one full stroke */
  centsPerStroke: 90,
  /** m: where she stands, behind the bar's line at rest (her root, toward her own back) */
  standBack: 0.32,
});

/** The lever's angle (rad, + raises the bar) at `pitch` (cents). */
export const leverAngle = (pitch) => LEVER.rest + LEVER.stroke * Math.sin((2 * Math.PI * (Number(pitch) || 0)) / LEVER.centsPerStroke);

/** Winch `w`'s frame: `f` the way she faces (toward the drum), `ax` across her (the axle, her left when she faces f). */
export function winchAxes(w) {
  const f = { x: Math.sin(w.heading), z: Math.cos(w.heading) };
  return { f, ax: { x: f.z, z: -f.x } };
}

/**
 * The bar at `pitch`: its middle, its two grips (her left hand's and her right's) and the way a palm closes on it, world
 * frame. The palm frames are worldHands' HandFrame: `pos` the palm's centre on the felt (on its top and her side, the
 * grip radius out from the bar's line), `normal` the way the palm faces (into the bar), `along` the bar's direction.
 * @param {Readonly<Winch>} w
 * @param {number} [pitch]   cents (default: the winch's live pitch)
 */
export function barFrames(w, pitch = winchNow(w.id)?.pitch ?? w.pitch) {
  const { f, ax } = winchAxes(w);
  const th = leverAngle(pitch);
  // the bar's line: the axle (0, axleY, 0) plus the arm turned by th, toward her (-f): local (y, z) = (L sin th, -L cos th)
  const ly = LEVER.arm * Math.sin(th), lz = -LEVER.arm * Math.cos(th);
  const mid = { x: w.x + f.x * lz, y: w.y + LEVER.axleY + ly, z: w.z + f.z * lz };
  // the palm sits on the bar's top and her side: the arm's own up turned by th, leaned toward her
  const upY = Math.cos(th), upZ = Math.sin(th);             // the lever's local up (perpendicular to the arm, in its plane)
  const toHerY = Math.sin(th), toHerZ = -Math.cos(th);      // the arm's direction (toward her)
  const ny = 0.72 * upY + 0.69 * toHerY, nz = 0.72 * upZ + 0.69 * toHerZ, nl = Math.hypot(ny, nz);
  const out = { x: f.x * (nz / nl), y: ny / nl, z: f.z * (nz / nl) };   // from the bar's line out to the palm
  const r = LEVER.gripR;
  const grip = (s) => Object.freeze({
    pos: Object.freeze({ x: mid.x + ax.x * s * LEVER.grip + out.x * r, y: mid.y + out.y * r, z: mid.z + ax.z * s * LEVER.grip + out.z * r }),
    normal: Object.freeze({ x: -out.x, y: -out.y, z: -out.z }),
    along: Object.freeze({ x: ax.x, y: 0, z: ax.z }),
  });
  return { angle: th, mid, axis: Object.freeze({ x: ax.x, y: 0, z: ax.z }), left: grip(1), right: grip(-1) };
}

/** Where she stands to work winch `w` (her root on the pad, facing `heading`). */
export function standOf(w) {
  const { f } = winchAxes(w);
  const back = LEVER.arm * Math.cos(LEVER.rest) + LEVER.standBack;
  return { x: w.x - f.x * back, y: w.y, z: w.z - f.z * back, heading: w.heading };
}
