/**
 * THE ANCHORS SEAM (Milestone 4 §3.2 "Anchors"; area D, M4.3). Owner: world, `src/world/sites/pinned-layout.js`.
 * Everyone else only calls: instruments (the Dredge walks the anchors in order), systems (B9), audio.
 *
 * The Pinned Cliff's twelve anchors as records: id, place on the wall, disc radius 1.5 m, and where its cable meets the
 * sea. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT. The wall west of the Pinned Cliff's site faces west (272-282 deg) from z -150 to -80; its top is
 * about 40 m, its foot about 15 m. Each disc is set halfway up it, at ANCHOR_Y, every 5 m along z from -140 to -85.
 * Each cable runs due west to the 1.1 m line (the plan's default: long low lines across the bench to the sea; the brief
 * imagined them going into the sea right under the wall, but the sea is 150-220 m west of it. Old text kept:
 * M4-BRIEFS §3.2 Anchors, DF3).
 *
 * THE WALL (M4 wave 2 look). One continuous cliff face of six rock bands (STRATA), standing on the 16 m contour and leaning
 * back a little (BATTER), with a flat top. Wave 1 built it as six stepped bands with ledges, and from the bench it read as
 * steps (the wave 3 check's F82). The discs sit on the fourth band (25.5-31 m), on the face: each keeps its z (to 0.1 m),
 * its height and its cable's sea end (the Dredge's round reads those); its x
 * moved west onto the one face (7-13 m), as at wave 1's close.
 */
import { heightAt, CURRENT_DEPTH } from '../island/recipe.js';

/**
 * @typedef {object} Anchor
 * @property {string} id           'anchor-01' .. 'anchor-12', in the order the Dredge walks them (DR8)
 * @property {number} x            engine x of the disc's centre (m)
 * @property {number} y            height of the disc's centre (m)
 * @property {number} z            engine z (m)
 * @property {{ x: number, y: number, z: number }} normal   the wall's outward face at the disc
 * @property {number} r            disc radius (m): ANCHOR_DISC_R
 * @property {{ x: number, z: number }} seaEnd   where its cable enters the sea (past the 1.1 m contour)
 */

/** DF3: each anchor head is a 3.0 m disc (radius 1.5 m). */
export const ANCHOR_DISC_R = 1.5;
/** DF3: twelve anchors. */
export const ANCHOR_COUNT = 12;
/** (*) the discs' height: halfway up the wall (top about 40 m, foot about 15 m). */
export const ANCHOR_Y = 27.5;
/** the z of each anchor, south to north (every 5 m along the wall) */
const ZS = [-140, -135, -130, -125, -120, -115, -110, -105, -100, -95, -90, -85];

const R = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** Where the ground, walking west from the wall's top at this z, first falls to height y (null if it never does). */
export function contourWest(z, y, from = -170) {
  let prev = heightAt(from, z);
  for (let x = from - 0.25; x > -320; x -= 0.25) {
    const h = heightAt(x, z);
    if (prev >= y && h < y) return x + 0.25 * (y - h) / (prev - h);
    prev = h;
  }
  return null;
}
/** The first point due west of x where the ground drops under the current's depth line (1.1 m). */
function seaWest(x, z) {
  for (let xx = x; xx > -520; xx -= 0.5) if (heightAt(xx, z) < CURRENT_DEPTH) return { x: R(xx, 1), z };
  return null;
}

/* ------------------------------------------------------------------------------------------------ the wall ---- */
/** The six rock bands of the wall, bottom to top: [lo, hi] m. The discs' band is ANCHOR_BAND. */
export const STRATA = Object.freeze([[16, 19], [19, 22], [22, 25.5], [25.5, 31], [31, 36], [36, 41]].map(Object.freeze));
export const ANCHOR_BAND = 3;
/** The wall is sampled along z every WALL_STEP_M from WALL_Z0 to WALL_Z1. */
export const WALL_STEP_M = 2.5;
export const WALL_Z0 = -175;
export const WALL_Z1 = -55;
/** The wall's foot and top heights (m): its face stands on the FOOT_Y contour and rises to TOP_Y. */
export const FOOT_Y = STRATA[0][0];
export const TOP_Y = STRATA[STRATA.length - 1][1];
/** The face leans back this much per metre up (about 8.5 deg off upright): a cliff, not a slope. */
export const BATTER = 0.15;
/**
 * How far each band stands out of the face (m; + = out, toward the sea). Hard rock (basalt) stands out and soft rock
 * (ash) is worn back, so each band boundary is a thin lip that catches the light or a thin line of shadow. The lips are
 * 0.25-0.75 m on a 25 m face: strata, not steps.
 */
export const RELIEF = Object.freeze([0.3, -0.3, 0.2, 0, 0.45, -0.25]);
/**
 * The face runs out into the slope over this length at each end (m): its top comes down to its foot. (The 4f43c9b1
 * check read the old 10 m ends as straight diagonal cuts: the wall now runs 17.5 m further each way and comes down over
 * 25 m, still at full height from z -148 to -82, over every disc.)
 */
export const END_M = 25;
/** The wall's top (a flat cap) runs this far into the slope past the TOP contour (no gap at its back). */
const BACK_M = 0.6;
/** The foot line stands this far west of the 27.5 m contour, at least and at most (m). */
const FOOT_OFF_M = [9, 21];
/** The face's foot goes this far into the ground (m). */
export const FOOT_M = 1.5;

/**
 * Real strata are not ruled lines: each band's top rises and falls along the wall by up to WAVE_M, and the cliff's top edge
 * is broken by up to TOP_WAVE_M. (WAVE_M stays under 0.5 m so the discs' band, 25.5-31 m, always holds a 3 m disc at
 * 26-29 m.) Smooth sums of sines along z, so neighbours agree and no band ever crosses another.
 */
export const WAVE_M = 0.45;
export const TOP_WAVE_M = 1.4;
const wave = (z, j) => WAVE_M * (0.6 * Math.sin(z * 0.11 + j * 1.7) + 0.4 * Math.sin(z * 0.29 + j * 0.9));
const topWave = (z) => TOP_WAVE_M * (0.5 * Math.sin(z * 0.17) + 0.3 * Math.sin(z * 0.41 + 1.3) + 0.2 * Math.sin(z * 0.83 + 0.4));

const smooth01 = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/**
 * THE WALL (M4 wave 2 look, F82). One continuous cliff face. Before this, each of the six bands was its own vertical face
 * with a ledge 3-8 m deep on top, so from the bench the wall read as six steps, not one cliff (the wave 3 check's F82).
 * Now: one face that stands on the 16 m contour (smoothed along z), leans back BATTER per metre and rises to 41 m, with a
 * flat top running back into the slope. The six bands are six strips of that one face, each standing out or worn back
 * by its RELIEF. At each end the face's top comes down to its foot over END_M, so the cliff runs out into the slope.
 *
 * Each column: its z; x0 the face's line at FOOT_Y (no relief); yBottom (the face's buried foot); yTop (its top: about
 * TOP_Y, broken by TOP_WAVE_M, lower at the ends); cuts (the bands' lower edges here, waved by WAVE_M); xBack (the top's
 * back edge); and per band { lo, hi, xFace, xBack }: xFace is the band's face at
 * its lowest point (its most western x), xBack the wall's back (the rock is solid to there).
 * @type {ReadonlyArray<Readonly<{ z: number, x0: number, yBottom: number, yTop: number, xBack: number, bands: ReadonlyArray<null | Readonly<{ lo: number, hi: number, xFace: number, xBack: number }>> }>>}
 */
export const WALL = Object.freeze((() => {
  const zs = [];
  for (let z = WALL_Z0; z <= WALL_Z1 + 1e-6; z += WALL_STEP_M) zs.push(z);
  // the foot line: the 16 m contour, held 9-21 m west of the discs' (27.5 m) contour, which runs smoothly the whole
  // length (the 16 m contour swings 20 m out west at the north end, where the slope lies back), then smoothed over five
  // columns (12.5 m) so the face bends gently
  const raw = zs.map((z) => {
    const a = contourWest(z, FOOT_Y), m = contourWest(z, ANCHOR_Y, -180);
    if (m == null) return a;
    return m + Math.max(-FOOT_OFF_M[1], Math.min(-FOOT_OFF_M[0], (a ?? m - FOOT_OFF_M[1]) - m));
  });
  const x0s = zs.map((_, i) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(zs.length - 1, i + 2); j++) if (raw[j] != null) { s += raw[j]; n++; }
    return n ? s / n : null;
  });
  const len = WALL_Z1 - WALL_Z0;
  return zs.map((z, i) => {
    const x0 = x0s[i];
    const fromEnd = Math.min(z - WALL_Z0, WALL_Z1 - z);
    const k01 = smooth01(fromEnd / END_M);
    const yTop = FOOT_Y + (TOP_Y - FOOT_Y + topWave(z)) * k01;
    // the band boundaries at this column: FOOT_Y, the five waved boundaries, the top
    const cuts = STRATA.map(([lo], k) => (k === 0 ? lo : lo + wave(z, k)));
    const g = heightAt(x0, z);
    const yBottom = Math.min(FOOT_Y, g) - FOOT_M;
    const xb = contourWest(z, yTop);
    const xBack = R(Math.max(xb ?? x0, x0 + (yTop - FOOT_Y) * BATTER) + BACK_M);
    const bands = STRATA.map((_, k) => {
      const lo = cuts[k], hi = k + 1 < cuts.length ? cuts[k + 1] : yTop;
      if (yTop <= lo + 1e-6) return null;
      return Object.freeze({ lo: R(lo), hi: R(Math.min(hi, yTop)), xFace: R(faceX(x0, lo, k)), xBack });
    });
    return Object.freeze({ z: R(z, 1), x0: R(x0), yBottom: R(yBottom), yTop: R(yTop), cuts: Object.freeze(cuts.map((c) => R(c))), xBack, bands: Object.freeze(bands) });
  }).filter((c) => c.x0 != null && len > 0);
})());

/** The face's x at height y on band k of a column whose foot line is x0. */
export function faceX(x0, y, k) { return x0 + (y - FOOT_Y) * BATTER - RELIEF[k]; }

/** The wall's column at z (the nearest sample), or null off the wall's length. */
export function wallColumnAt(z) {
  const i = Math.round((z - WALL_Z0) / WALL_STEP_M);
  return i >= 0 && i < WALL.length ? WALL[i] : null;
}

/** The anchor band's face at (z, y): { x, nx, ny, nz } (its outward normal, tilted up by the batter). */
function faceAt(z, y) {
  const c = wallColumnAt(z);
  if (!c?.bands[ANCHOR_BAND]) throw new Error(`the wall's anchor band does not stand at z ${z}`);
  const p = wallColumnAt(z - WALL_STEP_M), q = wallColumnAt(z + WALL_STEP_M);
  const slope = p && q ? (q.x0 - p.x0) / (2 * WALL_STEP_M) : 0;   // dx/dz along the face
  // along the face t = (slope, 0, 1), up the face u = (BATTER, 1, 0): the outward normal is t x u = (-1, BATTER, slope)
  const L = Math.hypot(1, BATTER, slope);
  return { x: faceX(c.x0, y, ANCHOR_BAND), nx: -1 / L, ny: BATTER / L, nz: slope / L };
}

/** The twelve anchors. @type {ReadonlyArray<Readonly<Anchor>>} */
export const ANCHORS = Object.freeze(ZS.map((z, i) => {
  // the disc's centre stands 0.15 m out of the band's face along its normal (its back is bolted into the rock), at
  // ANCHOR_Y: its back's centre is on the face a little lower (the normal tilts up with the batter)
  const f = faceAt(z, ANCHOR_Y - (BATTER / Math.hypot(1, BATTER)) * 0.15);
  const c = { x: f.x + f.nx * 0.15, y: ANCHOR_Y, z: z + f.nz * 0.15 };
  return Object.freeze({
    id: `anchor-${String(i + 1).padStart(2, '0')}`, x: R(c.x), y: R(c.y), z: R(c.z),
    normal: Object.freeze({ x: R(f.nx, 3), y: R(f.ny, 3), z: R(f.nz, 3) }), r: ANCHOR_DISC_R,
    // the sea end as before the disc moved onto the band's face (searched from the 27.5 m contour, as the Dredge's round
    // was built on): the same 12 points to the decimetre
    seaEnd: Object.freeze(seaWest(contourWest(z, ANCHOR_Y, -180) - 1, z)),
  });
}));

/**
 * @param {string} id
 * @returns {Readonly<Anchor> | null}
 */
export const anchorById = (id) => ANCHORS.find((a) => a.id === id) ?? null;
