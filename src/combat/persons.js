/**
 * THE PERSONS SEAM (Milestone 4 §3.2 "Persons"; area C, M4.4). Owner: combat, `src/combat/persons.js`. Everyone else only
 * calls: hero-anim (the lowered-bow pose that already exists), instruments (no kind targets, pushes through or shells a
 * person), people (Levelers and every person register here), ui (no plate, no pip).
 *
 *   registerPerson(obj, body?) / unregisterPerson(obj)
 *   isPerson(target)              true only for a registered person
 *   bowLowersOn(target)           the aim law: a reticle on a person's body lowers the bow
 *   personOnRay(origin, dir, far) the aim law's reading: the person whose body volume the reticle's ray meets, or null
 *   dropsDamage(event)            the damage law: an event whose target is a person is dropped
 *   deliverDamage(event, apply)   the damage law as a gate: apply(event) only when it is not dropped
 *
 * A person is never a target (FP5): no attack table, no health field. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 (blockout): the grey Leveler registers here (src/world/npc/people/leveler.js). A person's body volume is an
 * upright capsule: feet at (x, y, z), height h, radius r, read from `body()` (or the object's own `position` with a
 * 1.8 m x 0.35 m stand-in). combat.js reads `personOnRay` for the reticle (the bow lowers) and drops a hit whose target
 * is a person.
 */

/**
 * @typedef {object} DamageEventLike
 * @property {unknown} target         what the hit lands on
 *
 * @typedef {object} BodyVolume
 * @property {number} x  @property {number} y  @property {number} z   the feet (engine metres)
 * @property {number} h  height (m)  @property {number} r  radius (m)
 */

/** Registered people, in order (a Set, so the aim law can walk them; unregister when one leaves). @type {Set<object>} */
const PEOPLE = new Set();
/** @type {WeakMap<object, () => BodyVolume | null>} */
const BODY = new WeakMap();
let dropped = 0;

/**
 * @param {object} obj   a person's record or root object (the same one the aim and damage laws are handed)
 * @param {() => BodyVolume | null} [body]  its body volume now
 */
export function registerPerson(obj, body) {
  if (!obj || typeof obj !== 'object') return;
  PEOPLE.add(obj);
  if (typeof body === 'function') BODY.set(obj, body);
}

/** @param {object} obj */
export function unregisterPerson(obj) { if (obj && typeof obj === 'object') { PEOPLE.delete(obj); BODY.delete(obj); } }

/** How many people are registered (combat skips the reticle ray when it is 0). */
export const personCount = () => PEOPLE.size;

/**
 * @param {unknown} target
 * @returns {boolean}
 */
export const isPerson = (target) => !!target && typeof target === 'object' && PEOPLE.has(target);

/**
 * The aim law: true when the reticle is on a person, so the bow lowers.
 * @param {unknown} target
 * @returns {boolean}
 */
export const bowLowersOn = (target) => isPerson(target);

/** @param {object} p @returns {BodyVolume | null} */
function bodyOf(p) {
  const f = BODY.get(p);
  if (f) return f();
  const q = /** @type {any} */ (p).position;
  return q && Number.isFinite(q.x) ? { x: q.x, y: q.y ?? 0, z: q.z, h: 1.8, r: 0.35 } : null;
}

/**
 * The aim law's reading: the nearest registered person whose body (an upright cylinder: feet to head, radius r) the ray
 * origin + t * dir passes through for 0 <= t <= far, or null. `dir` need not be unit length.
 * `pad` widens every body by that much (m): the aim law passes 0.25 while the bow is already lowered, so a reticle on the
 * body's edge does not raise and lower the bow on alternate frames.
 * @param {{x:number,y:number,z:number}} o @param {{x:number,y:number,z:number}} d @param {number} [far] @param {number} [pad]
 * @returns {{ person: object, t: number } | null}
 */
export function personOnRay(o, d, far = 60, pad = 0) {
  if (!PEOPLE.size || !o || !d) return null;
  const L = Math.hypot(d.x, d.y, d.z) || 1, dx = d.x / L, dy = d.y / L, dz = d.z / L, hh = dx * dx + dz * dz;
  let best = null;
  for (const p of PEOPLE) {
    const b = bodyOf(p);
    if (!b) continue;
    // where the ray passes closest to the body's upright axis, seen from above
    const t = hh > 1e-9 ? ((b.x - o.x) * dx + (b.z - o.z) * dz) / hh : 0;
    if (t < 0 || t > far) continue;
    const px = o.x + dx * t - b.x, pz = o.z + dz * t - b.z, y = o.y + dy * t;
    const r = b.r + pad;
    if (px * px + pz * pz > r * r || y < b.y - pad || y > b.y + b.h + pad) continue;
    if (!best || t < best.t) best = { person: p, t };
  }
  return best;
}

/**
 * The damage law: true when this event must be dropped (its target is a person).
 * @param {DamageEventLike | null | undefined} event
 * @returns {boolean}
 */
export const dropsDamage = (event) => isPerson(event?.target);

/**
 * The damage law as a gate: every damage event goes through here; one whose target is a person is dropped and counted.
 * @template E
 * @param {E & DamageEventLike} event
 * @param {(event: E) => unknown} apply
 * @returns {boolean} true when it was applied
 */
export function deliverDamage(event, apply) {
  if (dropsDamage(event)) { dropped++; return false; }
  apply(event);
  return true;
}

/** How many events the damage law has dropped since the page (or the test) began. */
export const droppedCount = () => dropped;
