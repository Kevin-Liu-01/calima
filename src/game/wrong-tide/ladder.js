/**
 * ONE RUNG AT A TIME (Milestone 3 area G1; bible §8.4: "a rung's source opens only when the rung below is owned. A rung
 * earned early waits at its giver's"). Pure data and rules. The rungs in order; what opens each one's source; what making
 * rung 3 takes. src/game/runtime.js, save.js and "The Wrong Tide" read it; Node grades it (./wrong-tide.test.mjs).
 *
 *   RUNGS            the eight ids, in order
 *   rungIndex(id)    0..7, or -1
 *   sourceOpen(id, { owned, holdsClosed })   may its source give it now? owned: the highest rung she holds
 *   rungHeld(id, { owned })                  earned too early: it waits at its giver's
 *   MAKE_RECKONER    salt ×40 and three Gauge float scutes, at the Saltrow guild house
 *   canMake({ owned, salt, scutes })         -> { ok, why: null | 'rung' | 'owned' | 'salt' | 'scutes' }
 */
export const RUNGS = Object.freeze(['starter', 'scout', 'reckoner', 'veil', 'pioneer', 'vanguard', 'arcane', 'celestial']);
/** Which armour variant each built rung puts on her (src/hero/variants.js ids; runtime.js RUNG_ARMOR is the same map). */
export const RUNG_ARMOUR = Object.freeze({ starter: 'pan-1', scout: 'pan-2', reckoner: 'pan-3' });
export const rungIndex = (id) => RUNGS.indexOf(id);

/** Rung 5 also waits for the Holds figure (T2 sighted and both Holds benchmarks re-surveyed). */
export function sourceOpen(id, { owned = 'starter', holdsClosed = false } = {}) {
  const i = rungIndex(id), o = rungIndex(owned);
  if (i < 1 || o < 0) return false;
  if (o !== i - 1) return false;              // not without the rung below; not again once it is hers
  if (id === 'pioneer' && !holdsClosed) return false;
  return true;
}

/** A rung earned before the rung below it is owned waits at its giver's (rung 7 at Oro's without rung 6). */
export const rungHeld = (id, { owned = 'starter' } = {}) => rungIndex(id) > rungIndex(owned) + 1;

export const MAKE_RECKONER = Object.freeze({ rung: 'reckoner', armour: 'pan-3', salt: 40, scutes: 3, items: Object.freeze([['metal-shards', 40], ['gauge-float-scute', 3]]) });

export function canMake({ owned = 'starter', salt = 0, scutes = 0 } = {}) {
  if (rungIndex(owned) >= rungIndex(MAKE_RECKONER.rung)) return { ok: false, why: 'owned' };
  if (!sourceOpen(MAKE_RECKONER.rung, { owned })) return { ok: false, why: 'rung' };
  if (scutes < MAKE_RECKONER.scutes) return { ok: false, why: 'scutes' };
  if (salt < MAKE_RECKONER.salt) return { ok: false, why: 'salt' };
  return { ok: true, why: null };
}
