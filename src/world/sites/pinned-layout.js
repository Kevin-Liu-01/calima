/**
 * THE ANCHORS SEAM (Milestone 4 §3.2 "Anchors"; area D, M4.3). Owner: world, `src/world/sites/pinned-layout.js`.
 * Everyone else only calls: instruments (the Dredge walks the anchors in order), systems (B9), audio.
 *
 * The Pinned Cliff's twelve anchors as records: id, place on the wall, disc radius 1.5 m, and where its cable meets the
 * sea. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT. The wall west of the Pinned Cliff's site faces west (272-282 deg) from z -150 to -80; its top is
 * about 40 m, its foot about 15 m. Each disc is set halfway up it, at ANCHOR_Y on the recipe's ground, every 5 m along
 * z from -140 to -85, its face turned out along the ground's own normal there. Each cable runs due west to the 1.1 m
 * line (the plan's default: long low lines across the bench to the sea; the brief imagined them going into the sea
 * right under the wall, but the sea is 150-220 m west of it. Old text kept: M4-BRIEFS §3.2 Anchors, DF3).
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

/** Where the ground, walking west from the wall's top at this z, first falls to height y. */
function faceAt(z, y) {
  let prev = heightAt(-180, z);
  for (let x = -180.25; x > -300; x -= 0.25) {
    const h = heightAt(x, z);
    if (prev >= y && h < y) return x + 0.25 * (y - h) / (prev - h);
    prev = h;
  }
  return null;
}
/** The ground's upward normal at (x, z): for a west-facing wall it leans west. */
function normalAt(x, z) {
  const e = 0.5;
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const L = Math.hypot(gx, 1, gz);
  return { x: -gx / L, y: 1 / L, z: -gz / L };
}
/** The first point due west of x where the ground drops under the current's depth line (1.1 m). */
function seaWest(x, z) {
  for (let xx = x; xx > -520; xx -= 0.5) if (heightAt(xx, z) < CURRENT_DEPTH) return { x: R(xx, 1), z };
  return null;
}

/** The twelve anchors. @type {ReadonlyArray<Readonly<Anchor>>} */
export const ANCHORS = Object.freeze(ZS.map((z, i) => {
  const x = faceAt(z, ANCHOR_Y);
  const n = normalAt(x, z);
  // the disc's centre stands 0.15 m out of the ground along its normal (its back is bolted into the rock)
  const c = { x: x + n.x * 0.15, y: ANCHOR_Y + n.y * 0.15, z: z + n.z * 0.15 };
  return Object.freeze({
    id: `anchor-${String(i + 1).padStart(2, '0')}`, x: R(c.x), y: R(c.y), z: R(c.z),
    normal: Object.freeze({ x: R(n.x, 3), y: R(n.y, 3), z: R(n.z, 3) }), r: ANCHOR_DISC_R,
    seaEnd: Object.freeze(seaWest(x - 1, z)),
  });
}));

/**
 * @param {string} id
 * @returns {Readonly<Anchor> | null}
 */
export const anchorById = (id) => ANCHORS.find((a) => a.id === id) ?? null;
