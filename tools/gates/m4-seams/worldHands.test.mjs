// The ride and world hands seam (M4 §3.2), wave 1 day 0: typed; nothing holds a prop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIDE_STATES, worldHands, canUseWeapon } from '../../../src/entities/anim/worldHands.js';

test('world hands seam: the four ride states; no grip yet; weapons only when not riding', () => {
  assert.deepEqual([...RIDE_STATES], ['none', 'boarding', 'riding', 'alighting']);
  const f = { pos: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: 1 }, along: { x: 1, y: 0, z: 0 } };
  assert.equal(worldHands(f, f), null);
  assert.equal(worldHands(null, null), null);
  assert.equal(canUseWeapon(undefined), true);
  assert.equal(canUseWeapon('none'), true);
  for (const s of ['boarding', 'riding', 'alighting']) assert.equal(canUseWeapon(s), false, s);
});
