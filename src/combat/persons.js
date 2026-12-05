/**
 * THE PERSONS SEAM (Milestone 4 §3.2 "Persons"; area C, M4.4). Owner: combat, `src/combat/persons.js`. Everyone else only
 * calls: hero-anim (the lowered-bow pose that already exists), instruments (no kind targets, pushes through or shells a
 * person), people (Levelers and every person register here), ui (no plate, no pip).
 *
 *   registerPerson(obj) / unregisterPerson(obj)
 *   isPerson(target)              true only for a registered person
 *   bowLowersOn(target)           the aim law: a reticle on a person's body lowers the bow
 *   dropsDamage(event)            the damage law: an event whose target is a person is dropped
 *
 * A person is never a target (FP5): no attack table, no health field. Pure: no THREE, no DOM, so Node reads it.
 *
 * WAVE 1 DAY 0: typed, nothing wired. Nobody registers yet, so `isPerson` answers false for everything and the game
 * behaves as it does today. The registry is a WeakSet, so a person that leaves memory leaves it too.
 */

/**
 * @typedef {object} DamageEventLike
 * @property {unknown} target         what the hit lands on
 */

/** @type {WeakSet<object>} */
const PEOPLE = new WeakSet();

/**
 * @param {object} obj   a person's record or root object (the same one the aim and damage laws are handed)
 */
export function registerPerson(obj) { if (obj && typeof obj === 'object') PEOPLE.add(obj); }

/** @param {object} obj */
export function unregisterPerson(obj) { if (obj && typeof obj === 'object') PEOPLE.delete(obj); }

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

/**
 * The damage law: true when this event must be dropped (its target is a person).
 * @param {DamageEventLike | null | undefined} event
 * @returns {boolean}
 */
export const dropsDamage = (event) => isPerson(event?.target);
