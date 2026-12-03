/**
 * BRINE ON BREA (Milestone 3 area G1; bible §8.3 Brine, §8.4 rungs 1 and 3). The Instruments' half is ./status.js (Seized);
 * this is hers. Pure (no THREE, no DOM): Node runs the same class (src/game/wrong-tide/mist-fighter.test.mjs).
 *
 *   BUILD-UP   standing in a Brine mist (a Brine Pot's, 3 m) builds Brine on her at `mistPerS`; a Gauge's Brine Jet adds
 *              `jet` at once. It drains at `drainPerS` when nothing feeds it. Full (100): SOAKED, `soakedS` seconds at
 *              `soakedK` of her speed, then it starts again from nothing
 *   SLOW       inside a mist she walks at `mistK` of her speed while she is in it
 *   RESIST     the worn rung's Brine resist (src/hero/variants.js) takes its share off what is added
 *   MIST-FIGHTER (rung 3, the Reckoner; src/hero/loadout.js PERKS.mistFighter): inside her OWN mist neither happens: no
 *              build-up and no slow. A jet still wets her
 *
 *   ensureBrine(ctx) -> the one instance (ctx.brineOnHer); step(dt) is called by src/game/wrong-tide/index.js's system
 *   B.step(dt, { mist, own }) · B.add(n, why) · B.speedK · B.report()
 * The player reads `player.brineK` (src/entities/player.js, one factor in her target speed); it is 1 unless Brine is on her.
 */
export const BRINE = Object.freeze({ full: 100, mistPerS: 30, mistK: 0.75, drainPerS: 14, jet: 45, soakedS: 4, soakedK: 0.7 });

export class BrineOnHer {
  constructor() {
    this.build = 0;
    this.soakedT = 0;
    this.inMist = false;
    this.mistFighter = false;
    this.resist = 0;
    this.stats = { soaked: 0, mistS: 0, sparedS: 0, jets: 0 };
  }

  /** Add Brine at once (a jet): less the rung's resist. */
  add(n, why = 'jet') {
    if (!(n > 0) || this.soakedT > 0) return this.build;
    if (why === 'jet') this.stats.jets++;
    this.build = Math.min(BRINE.full, this.build + n * (1 - this.resist));
    if (this.build >= BRINE.full) this._soak();
    return this.build;
  }

  _soak() { this.soakedT = BRINE.soakedS; this.build = 0; this.stats.soaked++; }

  /** One simulation step. `mist`: she stands in a Brine mist; `own`: it is her own pot's. */
  step(dt, { mist = false, own = true } = {}) {
    if (!(dt > 0)) return this;
    const spared = mist && own && this.mistFighter;
    this.inMist = mist && !spared;
    if (spared) this.stats.sparedS += dt;
    if (this.soakedT > 0) this.soakedT = Math.max(0, this.soakedT - dt);
    else if (this.inMist) {
      this.stats.mistS += dt;
      this.build = Math.min(BRINE.full, this.build + BRINE.mistPerS * (1 - this.resist) * dt);
      if (this.build >= BRINE.full) this._soak();
    } else if (this.build > 0) this.build = Math.max(0, this.build - BRINE.drainPerS * dt);
    return this;
  }

  /** What her speed is multiplied by now. */
  get speedK() { return Math.min(this.inMist ? BRINE.mistK : 1, this.soakedT > 0 ? BRINE.soakedK : 1); }

  reset() { this.build = 0; this.soakedT = 0; this.inMist = false; }

  report() { return { build: +this.build.toFixed(1), soaked: +this.soakedT.toFixed(2), inMist: this.inMist, speedK: this.speedK, mistFighter: this.mistFighter, ...this.stats }; }
}

/** The one instance of this game. */
export function ensureBrine(ctx) {
  if (!ctx) return null;
  if (!ctx.brineOnHer) ctx.brineOnHer = new BrineOnHer();
  return ctx.brineOnHer;
}

/** Her step in the game: is she in one of her pots' Brine mists (chest height), and the factor to her speed. */
export function stepBrine(ctx, dt) {
  const B = ctx.brineOnHer, P = ctx.player;
  if (!B || !P?.position) return;
  let mist = false;
  for (const F of ctx.combat?.pots?.fields || []) {
    if (F.id === 'brine' && F.alive && F.contains(P.position.x, P.position.y + 0.9, P.position.z)) { mist = true; break; }
  }
  B.step(dt, { mist, own: true });
  P.brineK = P.dead || P.health <= 0 ? 1 : B.speedK;
  if (P.health <= 0) B.reset();
}
