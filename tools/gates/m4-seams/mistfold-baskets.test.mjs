// The baskets seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: two baskets hung; riding is wave 3, so board
// and alight still refuse, each with a reason (rule 26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASKETS, RIDE_SPEED_MS, basketById, board, alight } from '../../../src/world/settlements/mistfold-baskets.js';

test('baskets seam: two baskets; board and alight refuse with a reason', () => {
  assert.equal(BASKETS.length, 2);
  assert.ok(Object.isFrozen(BASKETS));
  assert.equal(RIDE_SPEED_MS, 2.5);
  assert.equal(basketById('basket-1')?.id, 'basket-1');
  assert.equal(basketById('basket-9'), null);
  assert.deepEqual(board('basket-9'), { ok: false, reason: 'no basket' });
  assert.deepEqual(board('basket-1'), { ok: false, reason: 'not built' });
  assert.deepEqual(alight(), { ok: false, reason: 'not riding' });
});
