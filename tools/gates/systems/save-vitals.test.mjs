// (M3 wave 4, area E) A record's own vitals stand after Continue: the old progression's deserialize (which every live
// record carries as `legacy.prog`) puts its body bonuses on as it loads, max health 100 and its levels, after the player
// step had put the record's on. At 726b17f (run 20261203T040337Z-726b17f-e-w4-chain) leg 4's record at 115 of 115 (Ballast
// I) came back at 100 of 100 in leg 5. The fixtures carry no `legacy`, so no fixture start showed it.
// Browser-free: node --test tools/gates/systems/save-vitals.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveSystem } from '../../../src/core/save.js';
import { fixture } from './hour-two-fixtures.mjs';

const world = () => {
  const p = { health: 100, maxHealth: 100, gourd: 1, maxGourd: 1, camYaw: 0, camPitch: 0, heading: 0, position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } } };
  // progression.js deserialize -> _applyBodyBonuses, as it loads
  const prog = { _difficulty: 'standard', deserialize() { const k = p.health / p.maxHealth; p.maxHealth = 100; p.health = 100 * k; p.maxGourd = 1; p.gourd = Math.min(p.gourd, 1); } };
  return { p, S: new SaveSystem({ player: p, events: { emit() {} } }, prog) };
};

for (const [health, gourd] of [[115, 2], [84, 1]]) {
  test(`Continue at ${health} of 115, ${gourd} of 2 gourds: the record's vitals stand, with the old progression's state in it and without`, () => {
    for (const legacy of [{ prog: { any: true } }, null]) {
      const { p, S } = world();
      S.apply({ ...fixture(4), vitals: { health, maxHealth: 115, gourd, maxGourd: 2 }, legacy }, { world: false, quiet: true });
      assert.deepEqual([p.health, p.maxHealth, p.gourd, p.maxGourd], [health, 115, gourd, 2], `legacy ${!!legacy}`);
    }
  });
}

test('an apply that leaves the player alone (player: false) still does', () => {
  const { p, S } = world();
  S.apply({ ...fixture(4), vitals: { health: 115, maxHealth: 115, gourd: 2, maxGourd: 2 }, legacy: null }, { player: false, world: false, quiet: true });
  assert.deepEqual([p.health, p.maxHealth], [100, 100]);
});
