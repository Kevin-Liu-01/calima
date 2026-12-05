// The winches seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: five winches; an unknown one turns nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WINCHES, TUNE_CENTS, TUNE_HOLD_S, winchById, turn, resetWinches } from '../../../src/world/sites/fogharp-layout.js';

test('winches seam: five winches; turning an unknown one turns nothing', () => {
  assert.equal(WINCHES.length, 5);
  assert.ok(Object.isFrozen(WINCHES));
  assert.equal(TUNE_CENTS, 10);
  assert.equal(TUNE_HOLD_S, 1.0);
  assert.equal(winchById('winch-1')?.id, 'winch-1');
  assert.equal(winchById('winch-6'), null);
  assert.equal(turn('winch-6', 1, 0.5), null);
  assert.equal(turn('winch-1', 1, 0.5)?.id, 'winch-1');
  resetWinches();
});
