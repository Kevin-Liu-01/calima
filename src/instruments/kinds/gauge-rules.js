/**
 * THE GAUGE'S RULES (Milestone 3 area G1; bible §7.4 #4: "Attacks: Brine Jet; Stilt Stab; Wade Away. Weak points: ballast
 * tanks (puncture -> lists, -40 % speed); four knee seals"; "Neutral unless the pans are damaged or it is attacked").
 * Pure: no THREE, no DOM, no ctx. ./gauge.js (the kind) reads every number here; Node grades the same module
 * (src/game/wrong-tide/gauge-rules.test.mjs). The kind publishes it as `machines.kindRules.gauge`.
 *
 *   ATTACKS     the attack rows (ai/attacks.js shape; `authored: '_x'` is a builder of the kind)
 *   BRINE_JET   the jet's numbers: 6 damage in all over 0.9 s, at most 16 m, inside 14 deg of its nose, and Brine on her
 *   PROVOKE     what wakes it (a blow of hers), how long it stays awake with no new one, how far it follows
 *   WADE_AWAY   when it gives up the fight (hurt, or a tank punctured) and how it goes
 *   TIDE        the tide's turn as a rest finds it, the walk home, and the Pan Houses' clock (after Benchmark 2 is true)
 */
export const BRINE_JET = Object.freeze({ damage: 6, range: 16, arcDeg: 14, windup: 0.8, strike: 0.9, recover: 0.9, ticks: 3, brine: 45 });

export const ATTACKS = Object.freeze([
  Object.freeze({ id: 'stilt-stab', min: 0, max: 3.8, cd: 3.2, score: 1.0, generic: 'lunge',
    params: Object.freeze({ damage: 13, windup: 0.6, strike: 0.2, recover: 0.8, dash: 0.5, range: 3.2 }) }),
  Object.freeze({ id: 'brine-jet', min: 2.6, max: BRINE_JET.range, cd: 4.5, score: 0.9, authored: '_brineJet' }),
  Object.freeze({ id: 'wade-away', min: 0, max: 40, cd: 20, score: 3.0, authored: '_wadeAwayMove' }),
]);

/** It stays in its own loop (docile) until she strikes it; then for `calmS` from her last blow, or until she is `leashM` off. */
export const PROVOKE = Object.freeze({ calmS: 20, leashM: 38, gain: 2.0, contactRange: 3.6 });
/** It gives up and wades off under `hurtK` of its health, or the moment a ballast tank is punctured. */
export const WADE_AWAY = Object.freeze({ hurtK: 0.6, windup: 0.5, strike: 0.1, recover: 0.1, speed: 1.9 });
/** While "The Wrong Tide" needs it no blow takes it under this share of its health (bible 8.4: "never by killing Saltrow's Gauge"). */
export const SPARED_FLOOR = 0.12;

/**
 * THE TIDE, as "The Wrong Tide" uses it. `leadS`: after the cistern's rest she wakes this long before the Gauge leaves
 * Sluice 3 (wave 4: 6 s, was 20; the walk from the Brazier to it is 74 m, 15 s at a jog, and she meets it on its way).
 * `outMS`: how fast it walks out while the quest has it followed (its own clock's walk stays 1.1 m/s); `homeMS`: how fast it
 * walks home once Benchmark 2 is made true. `via`: it goes round the bronze post on its east side, 8 m off, so it never walks through it (its straight line
 * passes 0.6 m from B2); the place it stands to read is unchanged (the Glass's deepest water, 5.4 m from the post).
 */
export const TIDE = Object.freeze({ leadS: 6, outMS: 2.2, homeMS: 2.2, via: Object.freeze({ x: -372, z: 180, r: 2.0 }) });
/** The Pan Houses' clock: Sluice 3 opens at these hours of the day, for this long. No wrong tide, no walk to the Glass. */
export const PAN_CLOCK = Object.freeze({ opens: Object.freeze([6, 18]), openH: 1.0 });

/** Is the sluice open at `hour` on the Pan Houses' clock? */
export function panOpen(hour) {
  const h = ((hour % 24) + 24) % 24;
  return PAN_CLOCK.opens.some((o) => h >= o && h < o + PAN_CLOCK.openH);
}

/** The tide the staff shows on the Pan Houses' clock: 1.2 m at each opening, 0.3 m half way between. */
export function panReading(hour) {
  const h = ((hour % 24) + 24) % 24;
  return 0.75 + 0.45 * Math.cos((2 * Math.PI * (h - 6)) / 12);
}

/** Sim seconds from phase `phi` to the phase `at` on a clock of `period` seconds. */
export const tideIn = (phi, at, period) => ((((at - phi) % 1) + 1) % 1) * period;

/** Does it give up? `hpK` its health share, `punctured` a ballast tank. */
export const wadesAway = (hpK, punctured) => !!punctured || hpK <= WADE_AWAY.hurtK;

/** The one thing the world asks of a Gauge it has not touched: does a blow from `by` wake it? */
export const provokes = (by) => by !== 'machine' && by !== 'fall' && by !== 'world';
