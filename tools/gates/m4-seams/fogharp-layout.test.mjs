// The winches seam (M4 §3.2), wave 1 day 0: typed and empty, nothing to turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WINCHES, TUNE_CENTS, TUNE_HOLD_S, winchById, turn } from '../../../src/world/sites/fogharp-layout.js';

test('winches seam: no winch yet; turning one turns nothing', () => {
  assert.equal(WINCHES.length, 0);
  assert.ok(Object.isFrozen(WINCHES));
  assert.equal(TUNE_CENTS, 10);
  assert.equal(TUNE_HOLD_S, 1.0);
  assert.equal(winchById('winch-1'), null);
  assert.equal(turn('winch-1', 1, 0.5), null);
});
