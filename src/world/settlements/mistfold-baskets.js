/**
 * THE BASKETS SEAM (Milestone 4 §3.2 "Baskets"; area B, M4.2). Owner: settlements, `src/world/settlements/mistfold*.js`.
 * Everyone else only calls: hero-anim (the ride state), systems (the cache; `basket:crossed`), audio, save (refused while
 * riding), engine (a ride crosses a ravine at 2.5 m/s*).
 *
 * Mistfold's cable baskets as records: id, its two ends, `stranded` or `running`, and where it is along the cable.
 * `board(id)` and `alight()` are the only ways on and off. Every refusal carries a reason (rule 26). Pure: no THREE,
 * no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed and empty. No basket is hung yet: `BASKETS` is empty, `board` refuses with 'no basket' and
 * `alight` refuses with 'not riding'.
 */

/**
 * @typedef {'stranded'|'running'} BasketState   MF5: a stranded basket does not run before the quest
 *
 * @typedef {object} BasketEnd
 * @property {number} x            engine x of the landing (m)
 * @property {number} z
 * @property {number} y            the landing's floor height (m)
 *
 * @typedef {object} Basket
 * @property {string} id
 * @property {Readonly<BasketEnd>} a
 * @property {Readonly<BasketEnd>} b
 * @property {BasketState} state
 * @property {number} along        0 at end a, 1 at end b
 *
 * @typedef {{ ok: true, id: string } | { ok: false, reason: string }} BasketAnswer
 */

/** MF5's starting value (*): a basket runs at 2.5 m/s. */
export const RIDE_SPEED_MS = 2.5;

/** The baskets. Empty until the blockout hangs them (wave 1). @type {ReadonlyArray<Readonly<Basket>>} */
export const BASKETS = Object.freeze([]);

/**
 * @param {string} id
 * @returns {Readonly<Basket> | null}
 */
export const basketById = (id) => BASKETS.find((b) => b.id === id) ?? null;

/**
 * Step into basket `id` at the end she stands at.
 * @param {string} id
 * @returns {BasketAnswer}
 */
export function board(id) {
  if (!basketById(id)) return { ok: false, reason: 'no basket' };
  return { ok: false, reason: 'not built' };
}

/**
 * Step out at the end the basket has reached.
 * @returns {BasketAnswer}
 */
export function alight() { return { ok: false, reason: 'not riding' }; }
