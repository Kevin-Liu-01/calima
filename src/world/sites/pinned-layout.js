/**
 * THE ANCHORS SEAM (Milestone 4 §3.2 "Anchors"; area D, M4.3). Owner: world, `src/world/sites/pinned-layout.js`.
 * Everyone else only calls: instruments (the Dredge walks the anchors in order), systems (B9), audio.
 *
 * The Pinned Cliff's twelve anchors as records: id, place on the wall, disc radius 1.5 m, and where its cable meets the
 * sea. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No anchor is placed yet: `ANCHORS` is empty and `anchorById` answers null.
 */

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

/** The twelve anchors. Empty until the blockout places them (wave 1). @type {ReadonlyArray<Readonly<Anchor>>} */
export const ANCHORS = Object.freeze([]);

/**
 * @param {string} id
 * @returns {Readonly<Anchor> | null}
 */
export const anchorById = (id) => ANCHORS.find((a) => a.id === id) ?? null;
