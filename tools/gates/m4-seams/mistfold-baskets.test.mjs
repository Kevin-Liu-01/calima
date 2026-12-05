// The baskets seam (M4 §3.2), wave 1 day 0: typed and empty; every refusal has a reason (rule 26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASKETS, RIDE_SPEED_MS, basketById, board, alight } from '../../../src/world/settlements/mistfold-baskets.js';

test('baskets seam: no basket yet; board and alight refuse with a reason', () => {
  assert.equal(BASKETS.length, 0);
  assert.ok(Object.isFrozen(BASKETS));
  assert.equal(RIDE_SPEED_MS, 2.5);
  assert.equal(basketById('basket-1'), null);
  assert.deepEqual(board('basket-1'), { ok: false, reason: 'no basket' });
  assert.deepEqual(alight(), { ok: false, reason: 'not riding' });
});
