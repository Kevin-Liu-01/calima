/**
 * THE PEGGED LINES SEAM (Milestone 4 §3.2 "Pegged lines"; area D, M4.3). Owner: world, `src/world/sites/muster-layout.js`.
 * Everyone else only calls: people (the Levelers walk the lines), instruments (a Screed holds its line only while its
 * Leveler's staff lamp is lit), combat (a cord parts to a blade or a hook-rip), systems (the count), save.
 *
 * The Muster's pegged lines as records: id, pegs, cords, `whole` or `broken`, the Leveler and the Screed on it.
 * `lineFor(screed)` is the only link between a Screed and a Leveler (FP8: a Leveler never commands a Screed).
 * Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT. Three straight lines of 16 m on the Muster's flat bench (under 4 deg, 3.5-4.8 m of ground, x -307 to
 * -275, z -160 to -136), 6 m apart, each with 21 pegs 0.80 m apart and a cord between each pair of pegs. Five banded
 * tripods stand round them. line-2 is walked by the grey Leveler (area C registers 'leveler-1' as a person; build-out 4,
 * area C's smallest change here: line-1 and line-3 are walked by 'leveler-2' and 'leveler-3'); no Screed
 * holds a line yet (the instruments lane names it in wave 3), so `lineFor` still answers null for every Screed.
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
/** (*) a line's length: 20 strides. */
export const LINE_LENGTH_M = 16;

const line = (id, z, leveler) => {
  const n = Math.round(LINE_LENGTH_M / PEG_STRIDE_M) + 1;
  const pegs = Object.freeze(Array.from({ length: n }, (_, i) => Object.freeze({ x: Math.round((-305 + i * PEG_STRIDE_M) * 100) / 100, z })));
  const cords = Object.freeze(Array.from({ length: n - 1 }, (_, i) => Object.freeze({ from: i, to: i + 1, parted: false })));
  return Object.freeze({ id, pegs, cords, state: 'whole', leveler, screed: null });
};

/** The Muster's lines, west to east along x, at z -152, -146 and -140. @type {ReadonlyArray<Readonly<PeggedLine>>} */
export const LINES = Object.freeze([
  line('line-1', -152, 'leveler-2'),
  line('line-2', -146, 'leveler-1'),
  line('line-3', -140, 'leveler-3'),
]);

/** DF6's five banded tripods (1.6 m), round the lines. */
export const TRIPODS = Object.freeze([[-310, -148], [-296, -158], [-284, -150], [-296, -134], [-280, -140]].map(([x, z], i) => Object.freeze({ id: `tripod-${i + 1}`, x, z, h: 1.6 })));

/**
 * The Muster's working ground, kept clear of every trail (wave 1 close: at the wave 2 check the grey trails ran straight
 * through the pegged lines, because they started on line-2): the lines' box and KEEP_M round it, and KEEP_M round each
 * tripod. Trails start and end at the GATES instead, on the bench outside it.
 */
export const KEEP_M = 3;
export const LINES_BOX = Object.freeze({ x0: -305, x1: -289, z0: -152, z1: -140 });
export const GATES = Object.freeze({ east: Object.freeze({ x: -275, z: -146 }), south: Object.freeze({ x: -297, z: -127 }) });
/** Is (x, z) on the Muster's working ground (the pegged lines and the tripods, with their margin)? */
export function inMusterGround(x, z, pad = 0) {
  const k = KEEP_M + pad;
  if (x >= LINES_BOX.x0 - k && x <= LINES_BOX.x1 + k && z >= LINES_BOX.z0 - k && z <= LINES_BOX.z1 + k) return true;
  return TRIPODS.some((t) => Math.hypot(x - t.x, z - t.z) <= 1.0 + k);
}

/**
 * The line a Screed holds to, or null.
 * @param {string | { id: string }} screed   its id, or the Instrument itself
 * @returns {Readonly<PeggedLine> | null}
 */
export function lineFor(screed) {
  const id = typeof screed === 'string' ? screed : screed?.id;
  if (id == null) return null;
  return LINES.find((l) => l.screed === id) ?? null;
}
