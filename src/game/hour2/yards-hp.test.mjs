// HT4 at the Yards (Milestone 3 wave 5, area E; rule 22: "every beat with danger has an hp row in Node first: 10
// simulated plays with the scripted driver, lowest hp >= 25"). The encounter (./kiln-yards-plan.js YardsEncounter: two
// Kilns, the Spindle's escort) and the fight (area C's src/instruments/kinds/kiln/fight.js YardsFight: the mortar, the
// staff thrust, at the game's own damage) are stepped together the way the live binding steps them
// (src/instruments/kinds/kiln/yards.js _fight: the Spindle's body follows its thrust), with her where the page's driver
// stands her (tools/gates/systems/hour-two.mjs: 6 m south of the plugged head, 4 m after two casts; Brine thrown from
// there). Nothing in the fight is changed: the row shows the same fight taken two ways.
//   - standing still through every wind-up, the thrusts strike her (here 12-24 hp over four quenches; the page lost 72 at
//     23f4dba, where each quench took 24-27 s near the Spindle against about 10 s here: rule 21, the page is right, and its
//     run is the number that counts);
//   - the page driver's answer (hour-two.mjs dodgeGuard: on the thrust's wind-up she rolls off its locked line, to the
//     side she stands on; out of a shell's ring 1.0 s before it lands) keeps her at 25 or more at every wellhead.
// Browser-free: node --test src/game/hour2/yards-hp.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as seam from '../../world/sites/kilnyards-layout.js';
import { YardsEncounter } from './kiln-yards-plan.js';
import { YardsFight } from '../../instruments/kinds/kiln/fight.js';

const START_HP = 84;            // leg 6's fixture (tools/gates/systems/hour-two-fixtures.mjs: health 84 of 115)
const FLOOR = 25;               // HT4
const DODGE = { m: 3.4, s: 0.42, react: 0.15 };   // src/entities/player.js DODGE_DIST, DODGE_T_IMPULSE; the watcher's 60 ms poll and a key's time
const DT = 0.05;

/** A small seeded random (a play is repeatable). */
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const well = (id) => seam.WELLHEADS.find((w) => w.id === id);
const southOf = (id, n) => ({ x: well(id).x + 0.0872 * n, z: well(id).z + 0.9962 * n });

/**
 * One play of the four quenches. `dodge`: whether she answers the wind-ups. Returns hp at each quench, the lowest hp,
 * and what struck her.
 */
function play(seed, dodge) {
  seam.resetWellheads();
  const rand = rng(seed);
  const Y = new YardsEncounter(seam, { ever: new Set() }).standUp();
  const F = new YardsFight({ rand });
  let hp = START_HP, low = hp, t = 0, her = { x: 200, z: 60 }, roll = null, casts = 0, castAt = 0, lastWell = null;
  const at = []; const hits = { thrust: 0, shell: 0, swing: 0 };
  let seenLatched = false;
  for (let s = 0; s < 3 + rand() * 30; s += DT) Y.step(DT, null);
  while (seam.quenchedCount() < 4 && t < 400) {
    t += DT;
    const id = seam.wellheads().find((w) => w.plugged && w.state === 'hot')?.id ?? null;
    if (id !== lastWell) { casts = 0; lastWell = id; }
    // the driver's stand: 6 m south of the plugged head, 4 m after two casts (it walks there at a jog, 5 m/s)
    if (id && !roll) {
      const want = southOf(id, casts >= 2 ? 4 : 6), d = Math.hypot(want.x - her.x, want.z - her.z);
      const k = Math.min(1, (5 * DT) / Math.max(d, 1e-6));
      her = { x: her.x + (want.x - her.x) * k, z: her.z + (want.z - her.z) * k };
      // a cast a second and a half after she stands (the page: the aim, the throw, the pot's flight)
      if (d < 0.3 && t - castAt > 1.5) {
        castAt = t; casts++;
        const r = Y.brine(well(id));
        if (r.id) { at.push({ n: seam.quenchedCount(), hp }); casts = 0; }
      }
    }
    if (roll) { const k = Math.min(1, DT / DODGE.s); her = { x: her.x + roll.dx * k * DODGE.m, z: her.z + roll.dz * k * DODGE.m }; roll.left -= DT; if (roll.left <= 0) roll = null; }
    Y.step(DT, her);
    seenLatched = seenLatched || Y.seen;
    const S = Y.spindle;
    const evs = F.step(DT, {
      seen: !!Y.seen, her: { x: her.x, z: her.z, up: false },
      kilns: Y.kilns.map((k) => ({ id: k.brain.id, x: k.brain.x, z: k.brain.z, heading: k.brain.heading, awake: k.role === 'awake', staggered: !!k.brain.staggered })),
      spindle: S ? { x: S.x, z: S.z, heading: S.heading ?? 0, stopped: false, staggered: false } : null, davit: null,
      places: { dwellings: [], people: [] }, clear: () => true,
    });
    if (S && F.thrust.busy) { const b = F.thrust.body(); S.x = b.x; S.z = b.z; S.heading = F.thrust.heading; }
    for (const e of evs) {
      if (e.type === 'hit') { hp -= e.amount; hits[e.who === 'spindle' ? 'thrust' : 'swing']++; }
      if (e.type === 'impact' && e.hit) { hp -= e.amount; hits.shell++; }
      if (dodge && e.type === 'phase' && e.who === 'spindle' && e.phase === 'windup' && !roll) {
        const T = F.thrust, nx = Math.cos(T.heading), nz = -Math.sin(T.heading);
        const side = Math.sign((her.x - T.x0) * nx + (her.z - T.z0) * nz) || 1;
        roll = { dx: nx * side, dz: nz * side, left: DODGE.s, wait: DODGE.react };
      }
    }
    if (dodge && !roll) {
      const q = F.inFlight().find((x) => { const left = x.shell.impactT - (F.t - x.t0); return left > 0.15 && left < 1.0 && Math.hypot(her.x - x.shell.x, her.z - x.shell.z) < 3.0; });
      if (q) { const dx = her.x - q.shell.x, dz = her.z - q.shell.z, L = Math.hypot(dx, dz) || 1; roll = { dx: dx / L, dz: dz / L, left: DODGE.s }; }
    }
    low = Math.min(low, hp);
    if (hp <= 0) break;
  }
  return { quenched: seam.quenchedCount(), atQuench: at, low, hp, hits, seen: seenLatched, t: +t.toFixed(1) };
}

test('HT4 at the Yards: 10 plays by the page driver\'s rules, lowest hp >= 25 at each wellhead; the same fight stood through strikes her', () => {
  const still = [], dodged = [];
  for (let k = 0; k < 10; k++) { still.push(play(101 + k * 7, false)); dodged.push(play(101 + k * 7, true)); }
  const line = (r) => `low ${r.low} quench hp [${r.atQuench.map((q) => q.hp).join(', ')}] hits ${JSON.stringify(r.hits)} ${r.t}s`;
  console.log(`  stood still: ${still.map((r) => r.low).join(', ')}`);
  console.log(`  dodged:      ${dodged.map((r) => r.low).join(', ')}`);
  for (const [i, r] of dodged.entries()) {
    assert.equal(r.quenched, 4, `play ${i} (dodged): ${line(r)}`);
    assert.ok(r.low >= FLOOR, `play ${i} (dodged): ${line(r)}`);
  }
  // the fight is a real one: stood still, every play is struck (no easier test: the same thrusts at the same damage)
  assert.ok(still.every((r) => r.low < START_HP && r.hits.thrust > 0), `stood still and never struck: ${still.map(line).join(' | ')}`);
});
