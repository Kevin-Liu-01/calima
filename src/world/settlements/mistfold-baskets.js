/**
 * THE BASKETS SEAM (Milestone 4 §3.2 "Baskets"; area B, M4.2). Owner: settlements, `src/world/settlements/mistfold*.js`.
 * Everyone else only calls: hero-anim (the ride state), systems (the cache; `basket:crossed`), audio, save (refused while
 * riding), engine (a ride crosses a ravine at 2.5 m/s*).
 *
 * Mistfold's cable baskets as records: id, its two ends, `stranded` or `running`, and where it is along the cable.
 * `board(id)` and `alight()` are the only ways on and off. Every refusal carries a reason (rule 26). Pure: no THREE,
 * no DOM, so Node reads it.
 *
 * WAVE 1 BLOCKOUT (filled by the world lane's blockout, the plan's area B). Two baskets cross the barranco below the Harp
 * on straight cables, from the west-north-west rim to the east-south-east rim on Mistfold's side. basket-2 is the stranded
 * one (the cache): it hangs mid-span over the barranco's floor. Each end's landing is the recipe's ground at that point;
 * the cable is CABLE_OVER_M over each landing, so the car (hung CAR_DROP_M below the cable) floors at the landing's
 * height. Riding is wave 3 (hero-anim): until then `board` refuses an existing basket with 'not built'.
 */
import { heightAt } from '../island/recipe.js';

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
/** (*) the cable stands this far over each landing's floor; the car hangs this far below the cable. */
export const CABLE_OVER_M = 2.6;
export const CAR_DROP_M = 2.6;
/** (*) the car's floor, m (MF4: her feet stay inside it). */
export const CAR = Object.freeze({ w: 1.6, d: 1.2, h: 1.0 });

const R = (v) => Math.round(v * 100) / 100;
const end = (x, z) => Object.freeze({ x, z, y: R(heightAt(x, z)) });

/** The baskets (the plan's starting places; `state` before the quest "The Harp"). @type {ReadonlyArray<Readonly<Basket>>} */
export const BASKETS = Object.freeze([
  Object.freeze({ id: 'basket-1', a: end(151.6, -271.5), b: end(216.4, -224.5), state: 'stranded', along: 1 }),
  // the stranded one: mid-span over the floor at (189, -257) (the cache, MF12)
  Object.freeze({ id: 'basket-2', a: end(156.6, -280.5), b: end(221.4, -233.5), state: 'stranded', along: 0.5 }),
]);

/**
 * @param {string} id
 * @returns {Readonly<Basket> | null}
 */
export const basketById = (id) => BASKETS.find((b) => b.id === id) ?? null;

/** The cable's length, m. */
export const spanOf = (b) => Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z, b.b.y - b.a.y);

/** A point on the basket's cable at `t` (0 end a, 1 end b): a straight cable CABLE_OVER_M over both landings. */
export function cableAt(b, t) {
  return { x: b.a.x + (b.b.x - b.a.x) * t, z: b.a.z + (b.b.z - b.a.z) * t, y: b.a.y + CABLE_OVER_M + (b.b.y - b.a.y) * t };
}

/** (*) the car's trolley: the block that rides ON the cable (its wheels at blockout), m. */
export const TROLLEY = Object.freeze({ l: 0.7, h: 0.4, w: 0.35 });

/**
 * The car's hanger: from the trolley's top (its middle on the cable, so the hanger reaches up THROUGH the cable) down to
 * the car's roof. Round 1 stopped the hanger at the cable's centre line, and from across the ravine it read as not
 * reaching it (the wave 2 check). Engine frame, m.
 * @param {Readonly<Basket>} b
 * @returns {{ cable: { x: number, y: number, z: number }, top: { x: number, y: number, z: number }, bottom: { x: number, y: number, z: number } }}
 */
export function hangerOf(b) {
  const c = cableAt(b, b.along);
  return { cable: c, top: { ...c, y: c.y + TROLLEY.h / 2 }, bottom: { ...c, y: c.y - CAR_DROP_M + CAR.h } };
}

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
