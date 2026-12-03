// The Gauge's attack set and its tide (M3 area G1), and Mist-fighter: the game's own modules, in Node.
// node --test src/game/wrong-tide/gauge-rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATTACKS, BRINE_JET, PROVOKE, WADE_AWAY, SPARED_FLOOR, panOpen, panReading, wadesAway, PAN_CLOCK } from '../../instruments/kinds/gauge-rules.js';
import { BRINE, BrineOnHer } from '../../combat/brineOnHer.js';
import { PotField, POTS } from '../../combat/pots.js';
import { ARMOR } from '../../hero/variants.js';

const gaugeSrc = readFileSync(new URL('../../instruments/kinds/gauge.js', import.meta.url), 'utf8');

test('the bible\'s three: Stilt Stab, Brine Jet, Wade Away; every windup telegraphs (0.45-0.9 s); no range gap to 16 m', () => {
  assert.deepEqual(ATTACKS.map((a) => a.id), ['stilt-stab', 'brine-jet', 'wade-away']);
  for (const a of ATTACKS) { const w = a.params?.windup ?? (a.id === 'brine-jet' ? BRINE_JET.windup : WADE_AWAY.windup); assert.ok(w >= 0.45 && w <= 0.9, `${a.id} ${w}`); }
  const hit = ATTACKS.filter((a) => a.id !== 'wade-away');
  for (let d = 0; d <= 16; d += 0.1) assert.ok(hit.some((a) => d >= a.min && d <= a.max), `a hole at ${d.toFixed(1)} m`);
  for (const a of ATTACKS) if (a.authored) assert.match(gaugeSrc, new RegExp(`  ${a.authored}\\(\\)`));
  assert.match(gaugeSrc, /docile: true/);
});

test('Wade Away: hurt under 60 % or a tank punctured; whole, it stands', () => {
  assert.equal(wadesAway(1, false), false); assert.equal(wadesAway(0.61, false), false);
  assert.equal(wadesAway(0.6, false), true); assert.equal(wadesAway(1, true), true);
  assert.ok(SPARED_FLOOR > 0 && SPARED_FLOOR < WADE_AWAY.hurtK);
});

test('hp (rule 22): struck once from each range and walked away from, 10 plays: lowest hp >= 25 of 100', () => {
  // she strikes it from `d0` and jogs off; every blow in range lands (the worst case); it stops at PROVOKE.leashM
  let worst = 100;
  for (let k = 0; k < 10; k++) {
    const d0 = 2 + k * 1.4;
    let hp = 100, t = 0, d = d0, react = 0.6, cd = {}, next = 0.5;
    while (t < PROVOKE.calmS && d < PROVOKE.leashM) {
      t += 0.05;
      if (t > react) d += (5.0 - 1.1) * 0.05;       // her jog less its walk after her
      if (t >= next) {
        const a = ATTACKS.filter((q) => q.id !== 'wade-away' && d >= q.min && d <= q.max && !(cd[q.id] > t)).sort((x, y) => y.score - x.score)[0];
        if (a) {
          const P = a.params ?? BRINE_JET;
          hp -= P.damage; cd[a.id] = t + a.cd; next = t + P.windup + P.strike + P.recover + 1.5;
        }
      }
    }
    worst = Math.min(worst, hp);
  }
  assert.ok(worst >= 25, `lowest ${worst}`);
  console.log(`  lowest hp of 10 plays: ${worst}`);
});

test('the Pan Houses\' clock: Sluice 3 opens at 06:00 and 18:00 for an hour, and the staff is at its top as it opens', () => {
  let open = 0; for (let h = 0; h < 24; h += 0.05) if (panOpen(h)) open += 0.05;
  assert.ok(Math.abs(open - PAN_CLOCK.opens.length * PAN_CLOCK.openH) < 0.11, open.toFixed(2));
  assert.equal(panOpen(6), true); assert.equal(panOpen(7.01), false); assert.equal(panOpen(18.5), true); assert.equal(panOpen(12), false);
  assert.ok(panReading(6) > 1.19 && panReading(12) < 0.31);
});

test('Mist-fighter, measured as Shrug was: 8 s in her own Brine mist with rung 2 and with rung 3 on', () => {
  const run = (armor) => {
    const B = new BrineOnHer();
    B.resist = ARMOR[armor].resist?.brine ?? 0;
    B.mistFighter = ARMOR[armor].perk === 'mistFighter';
    const F = new PotField('brine', { x: 0, y: 0, z: 0 });
    let slow = 0, peak = 0, t = 0, dist = 0;
    while (F.alive) { F.step(1 / 60); B.step(1 / 60, { mist: F.contains(1, 0.9, 0), own: true }); t += 1 / 60; dist += 5.0 * B.speedK / 60; if (B.speedK < 1) slow += 1 / 60; peak = Math.max(peak, B.build); }
    return { t, slow, peak, soaked: B.stats.soaked, dist };
  };
  const two = run('pan-2'), three = run('pan-3');
  console.log(`  rung 2: ${two.slow.toFixed(2)} s slowed, ${two.soaked} soaked, ${two.dist.toFixed(1)} m; rung 3: ${three.slow.toFixed(2)} s slowed, ${three.soaked} soaked, build-up ${three.peak}, ${three.dist.toFixed(1)} m`);
  assert.ok(Math.abs(two.t - POTS.brine.lifeS) < 0.05);
  assert.ok(two.slow > 7.5 && two.soaked >= 1, 'rung 2 is slowed the whole mist and soaked');
  assert.equal(three.slow, 0); assert.equal(three.peak, 0); assert.equal(three.soaked, 0);
});

test('Mist-fighter is her OWN mist only: a Brine Jet still wets her, and outside the mist it drains', () => {
  const B = new BrineOnHer(); B.mistFighter = true; B.resist = ARMOR['pan-3'].resist.brine;
  B.add(BRINE.jet, 'jet');
  assert.ok(Math.abs(B.build - BRINE.jet * 0.75) < 1e-9, `${B.build}`);
  B.step(0.5, { mist: true, own: false });
  assert.equal(B.inMist, true); assert.ok(B.speedK < 1);
  for (let i = 0; i < 600; i++) B.step(1 / 60, {});
  assert.equal(B.build, 0); assert.equal(B.speedK, 1);
});

test('armour numbers rise by at most 5 % a rung (bible 15)', () => {
  const L = ['pan-1', 'pan-2', 'pan-3'].map((id) => ARMOR[id]);
  for (let i = 1; i < L.length; i++) {
    assert.ok(L[i].armor - L[i - 1].armor <= 0.05 + 1e-9, `${i}`);
  }
  assert.ok(L[2].resist.brine - L[0].resist.brine <= 0.1 + 1e-9);
});
