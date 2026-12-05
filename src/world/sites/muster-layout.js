/**
 * THE PEGGED LINES SEAM (Milestone 4 §3.2 "Pegged lines"; area D, M4.3). Owner: world, `src/world/sites/muster-layout.js`.
 * Everyone else only calls: people (the Levelers walk the lines), instruments (a Screed holds its line only while its
 * Leveler's staff lamp is lit), combat (a cord parts to a blade or a hook-rip), systems (the count), save.
 *
 * The Muster's pegged lines as records: id, pegs, cords, `whole` or `broken`, the Leveler and the Screed on it.
 * `lineFor(screed)` is the only link between a Screed and a Leveler (FP8: a Leveler never commands a Screed).
 * Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No line is laid yet: `LINES` is empty and `lineFor` answers null (the Screed has no
 * line, as every Screed in the game has today).
 */

/**
 * @typedef {'whole'|'broken'} LineState
 *
 * @typedef {object} Peg
 * @property {number} x            engine x (m)
 * @property {number} z            engine z (m)
 *
 * @typedef {object} Cord
 * @property {number} from         index of its first peg
 * @property {number} to           index of its second peg
 * @property {boolean} parted
 *
 * @typedef {object} PeggedLine
 * @property {string} id
 * @property {ReadonlyArray<Readonly<Peg>>} pegs    0.80 m apart (DF6, FP6)
 * @property {ReadonlyArray<Readonly<Cord>>} cords
 * @property {LineState} state     HR3: `broken` only when its cord is parted at two pegs
 * @property {string | null} leveler   the person id who walks it
 * @property {string | null} screed    the Instrument id that holds to it
 */

/** DF6 / FP6: pegs are set 0.80 m apart (a Leveler's stride). */
export const PEG_STRIDE_M = 0.8;

/** The Muster's lines. Empty until the blockout lays them (wave 1). @type {ReadonlyArray<Readonly<PeggedLine>>} */
export const LINES = Object.freeze([]);

/**
 * The line a Screed holds to, or null.
 * @param {string | { id: string }} screed   its id, or the Instrument itself
 * @returns {Readonly<PeggedLine> | null}
 */
export function lineFor(screed) {
  const id = typeof screed === 'string' ? screed : screed?.id;
  return LINES.find((l) => l.screed === id) ?? null;
}
