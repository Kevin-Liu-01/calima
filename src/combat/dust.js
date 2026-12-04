/**
 * CALIMA · Dust (Milestone 3 area D; bible §8.1 "Dust Pot", §8.2 "Dust-Puff", §8.3 Clouded, §16; the M3 brief §7 NT4,
 * NT6, NT7). Rules only: no THREE, no DOM. The live halves are pots.js (the Dust Pot's cloud on the ground), status.js
 * (Clouded, the typed seam) and combat.js (the arrow's hit calls `dustPuffHit`).
 *
 *   Dust Pot          a cloud 3.5 m across its radius for 7 s, #C98B4E; every Instrument in it is Clouded, and the
 *                     sightline through it is broken (the perception's dust clouds)
 *   Dust-Puff arrow   the same to ONE Instrument: the one it strikes is Clouded (no cloud, no area)
 *   Clouded           lamps blind 6.0 s, the lock broken, the alert reset to calm (status.js)
 *   Where dust comes from: pumice (the Malpais' pumice beds) and pumice dust, which a calima day leaves on the
 *   ground and a Tiller's hoppers spill when one is broken open (`DUST_YIELD`).
 */
import { ST, STATUS } from './status.js';

export const DUST_COLOUR = '#C98B4E';

/** The Dust Pot (NT4: 3.5 m* for 7 s*). pots.js reads its radius and life from here. */
export const DUST_POT = Object.freeze({ radius: 3.5, lifeS: 7, colour: DUST_COLOUR });

/** The Dust-Puff arrow (bible §8.2: "Clouds an Instrument: its lamps go blind for 6 s"). */
export const DUST_PUFF = Object.freeze({ ammo: 'shock', word: 'DUST-PUFF ARROW', seconds: STATUS[ST.blind].seconds, colour: DUST_COLOUR, puff: 1.1 });

/**
 * Where the dust is had (bible §8.1, NT4): the gather rows' numbers, for the systems that hand it out.
 *   calimaGround  pumice dust lying after a calima day, per gather (the day's dust settles on the black ground)
 *   tillerHopper  pumice dust in a broken-open Tiller hopper (each hopper torn off)
 */
export const DUST_YIELD = Object.freeze({ calimaGround: Object.freeze({ item: 'pumice-dust', n: 2 }), tillerHopper: Object.freeze({ item: 'pumice-dust', n: 3 }) });

/**
 * The Dust-Puff's hit: Clouded on the one Instrument it struck, through the statuses' book (`book.apply`). Returns
 * true when it took. A machine that is down or dead takes nothing.
 */
export function dustPuffHit(book, m) {
  if (!book || !m || m.alive === false || m._disposed) return false;
  const ok = book.apply(m, ST.blind, { at: null });
  if (ok) { try { dustHooks.puff?.(m, DUST_PUFF.seconds); } catch { /* the look only */ } }
  return ok;
}

/**
 * The look's seam (rules stay THREE-free): pots.js sets `puff(m, seconds)` to hang a small dust cloud on the one
 * Instrument a Dust-Puff struck, for as long as it is blind. It is only a look: no area, no sightline cut.
 */
export const dustHooks = { puff: null };

/** Is this ammo id the Dust-Puff? */
export const isDustPuff = (ammoId) => ammoId === DUST_PUFF.ammo;
