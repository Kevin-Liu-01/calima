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

/* ------------------------------------------------------------------ the cars move (M4 build-out, behaviour) */
/**
 * A RUNNING basket shuttles end to end on its endless cable: it waits RIDE_DWELL_S at an end (loading), pulls away at
 * RIDE_ACCEL, runs at RIDE_SPEED_MS, slows to a stop at the far end, waits, and comes back. A STRANDED one hangs where
 * its record says (MF5: it does not run before the quest). The quest frees one with setRunning(id, true) (MF8: after
 * `water-returns`, the baskets are `running`). The car hangs CAR_DROP_M under its trolley and swings as a pendulum of
 * that length: forward and back when the cable pulls it away or stops it (`pitch`, about the axis across the cable), and
 * a little across in the trade wind (`roll`). Everything is a function of the clock `t` (s), so a frozen frame on sim
 * time draws the same car in the same place every time (rule 32). Pure, as above.
 */
/** (*) the wait at each end, s; the pull-away and the stop, m/s^2. */
export const RIDE_DWELL_S = 8;
export const RIDE_ACCEL = 0.5;
const G = 9.81;

const running = new Map();
/** Is basket `id` running now (the quest's state, else its record's)? */
export const isRunning = (id) => running.has(id) ? running.get(id) : basketById(id)?.state === 'running';
/** The quest frees a stranded basket (or strands one again). Returns the state now, or null for no such basket. */
export function setRunning(id, on) {
  if (!basketById(id)) return null;
  running.set(id, !!on);
  return isRunning(id) ? 'running' : 'stranded';
}
/** Back to the records' states (a new game, a test). */
export function resetBaskets() { running.clear(); }

/** One run of length L at speed v and acceleration a: its time, and where it is (m) and how fast at time s into it. */
function run(L, v = RIDE_SPEED_MS, a = RIDE_ACCEL) {
  const tr = v / a, dr = 0.5 * a * tr * tr;
  if (2 * dr >= L) { const th = Math.sqrt(L / a); return { T: 2 * th, at: (s) => (s < th ? [0.5 * a * s * s, a * s, a] : [L - 0.5 * a * (2 * th - s) ** 2, a * (2 * th - s), -a]) }; }
  const tc = (L - 2 * dr) / v, T = 2 * tr + tc;
  return { T, at: (s) => (s < tr ? [0.5 * a * s * s, a * s, a] : s < tr + tc ? [dr + v * (s - tr), v, 0] : [L - 0.5 * a * (T - s) ** 2, a * (T - s), -a]) };
}

/** The cycle of a running basket: dwell at a, run a->b, dwell at b, run b->a. */
export function cycleOf(b) {
  const L = spanOf(b), r = run(L);
  return { L, run: r, T: 2 * (RIDE_DWELL_S + r.T) };
}

/**
 * Where basket `b`'s car is at clock `t` (s): `along` 0..1 (end a to end b), `v` (m/s along a->b), `acc` (m/s^2), its
 * pendulum `pitch` (rad, + leans toward end b) and wind `roll` (rad), and whether it is `moving`.
 * @param {Readonly<Basket>} b
 * @param {number} t
 */
export function carAt(b, t) {
  const roll = 0.018 * Math.sin(0.73 * t + b.a.x) + 0.008 * Math.sin(1.91 * t + b.a.z);
  if (!isRunning(b.id)) return { along: b.along, v: 0, acc: 0, pitch: 0.004 * Math.sin(1.1 * t + b.a.x), roll, moving: false };
  const C = cycleOf(b), D = RIDE_DWELL_S, Tr = C.run.T;
  const ph = ((t % C.T) + C.T) % C.T;
  // which leg: 0 dwell at a, 1 a->b, 2 dwell at b, 3 b->a; and the time since this leg's start
  const legs = [D, Tr, D, Tr];
  let k = 0, s = ph;
  while (s >= legs[k]) { s -= legs[k]; k++; }
  let d = 0, v = 0, acc = 0;
  if (k === 1) [d, v, acc] = C.run.at(s);
  else if (k === 3) { const [dd, vv, aa] = C.run.at(s); d = C.L - dd; v = -vv; acc = -aa; }
  else d = k === 0 ? 0 : C.L;
  // the pendulum: integrated from the start of the last run (the swing it was given dies out over the dwell)
  const sinceRun = k === 1 || k === 3 ? s : s + Tr;
  const dir = k === 1 || k === 2 ? 1 : -1;
  const w0 = Math.sqrt(G / CAR_DROP_M), zeta = 0.12;
  let th = 0, om = 0;
  const h = 1 / 60, n = Math.min(4000, Math.round(sinceRun / h));
  for (let i = 0; i < n; i++) {
    const [, , ai] = C.run.at(Math.min(i * h, Tr));
    const aa = i * h < Tr ? dir * ai : 0;
    // a pendulum hung from a point accelerating along the cable: it leans back against the pull
    om += (-w0 * w0 * Math.sin(th) - (aa / CAR_DROP_M) * Math.cos(th) - 2 * zeta * w0 * om) * h;
    th += om * h;
  }
  return { along: d / C.L, v, acc, pitch: th, roll, moving: k === 1 || k === 3 };
}

/**
 * The quest's reward reaches the baskets here (MF8): when "The Harp" pays out, the systems lane emits 'mistfold:grown'
 * { baskets: 'running' } (src/game/hour3/harp.js), and every basket runs from then on. Returns the unsubscribe.
 * @param {{ on?: (type: string, fn: (e: any) => void) => (() => void) } | null | undefined} events
 */
export function listenForGrowth(events) {
  return events?.on?.('mistfold:grown', (e) => {
    if ((e?.baskets ?? 'running') !== 'running') return;
    for (const b of BASKETS) setRunning(b.id, true);
  }) ?? (() => {});
}
