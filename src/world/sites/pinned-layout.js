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
 * THE WALL (wave 1 close). The wall is one stepped cliff of STRATA: six rock bands, each a vertical west face standing on
 * its lower contour, with a ledge on top that runs back into the slope to its upper contour. The faces follow the
 * contours smoothly along z every WALL_STEP_M, so the cliff reads as one face, not a row of slabs (at the wave 2 check
 * the grey wall was two rows of 5 m boxes). A band stops where the slope lies back (deeper than WALL_MAX_DEPTH_M). The
 * discs sit on the fourth band's face (25.5-31 m), facing out along the face; before this they lay on the bare slope
 * between two bands, facing the ground's normal. Only x and the facing moved: each disc keeps its z, its height and its
 * cable's sea end (the Dredge's round reads those).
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
export const WALL_Z0 = -157.5;
export const WALL_Z1 = -72.5;
/** A band stands only where its ledge is this deep or less (deeper, the slope lies back and there is no cliff). */
export const WALL_MAX_DEPTH_M = 12;
/** A band's back runs this far into the slope past its upper contour (no gap at the ledge's back). */
const BACK_M = 0.6;

/**
 * The wall as columns along z: each column has, per band, its face x (on the band's lower contour), its back x and its
 * heights, or null where that band does not stand. @type {ReadonlyArray<Readonly<{ z: number, bands: ReadonlyArray<null | Readonly<{ lo: number, hi: number, xFace: number, xBack: number }>> }>>}
 */
export const WALL = Object.freeze((() => {
  const cols = [];
  for (let z = WALL_Z0; z <= WALL_Z1 + 1e-6; z += WALL_STEP_M) {
    const bands = STRATA.map(([lo, hi]) => {
      const xf = contourWest(z, lo), xb = contourWest(z, hi);
      if (xf == null || xb == null || xb < xf || xb - xf > WALL_MAX_DEPTH_M) return null;
      return Object.freeze({ lo, hi, xFace: R(xf), xBack: R(xb + BACK_M) });
    });
    cols.push(Object.freeze({ z: R(z, 1), bands: Object.freeze(bands) }));
  }
  return cols;
})());

/** The wall's column at z (the nearest sample), or null off the wall's length. */
export function wallColumnAt(z) {
  const i = Math.round((z - WALL_Z0) / WALL_STEP_M);
  return i >= 0 && i < WALL.length ? WALL[i] : null;
}

/** The anchor band's face line in plan at z: { x, nx, nz } (its outward normal, level), from the columns either side. */
function faceAt(z) {
  const c = wallColumnAt(z), b = c?.bands[ANCHOR_BAND];
  if (!b) throw new Error(`the wall's anchor band does not stand at z ${z}`);
  const p = wallColumnAt(z - WALL_STEP_M)?.bands[ANCHOR_BAND], q = wallColumnAt(z + WALL_STEP_M)?.bands[ANCHOR_BAND];
  const slope = p && q ? (q.xFace - p.xFace) / (2 * WALL_STEP_M) : 0;   // dx/dz along the face
  const L = Math.hypot(1, slope);
  return { x: b.xFace, nx: -1 / L, nz: slope / L };
}

/** The twelve anchors. @type {ReadonlyArray<Readonly<Anchor>>} */
export const ANCHORS = Object.freeze(ZS.map((z, i) => {
  const f = faceAt(z);
  // the disc's centre stands 0.15 m out of the band's face along its normal (its back is bolted into the rock)
  const c = { x: f.x + f.nx * 0.15, y: ANCHOR_Y, z: z + f.nz * 0.15 };
  return Object.freeze({
    id: `anchor-${String(i + 1).padStart(2, '0')}`, x: R(c.x), y: R(c.y), z: R(c.z),
    normal: Object.freeze({ x: R(f.nx, 3), y: 0, z: R(f.nz, 3) }), r: ANCHOR_DISC_R,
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
