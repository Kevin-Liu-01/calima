// The slack cable seam (M4 §3.2), wave 1 day 0: typed and empty; nothing lifts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOPS, HAUL_LIFT_S, loopAt, taut } from '../../../src/instruments/kinds/dredge/cable.js';

test('slack cable seam: no loop yet; loopAt null, taut 0', () => {
  assert.equal(LOOPS.length, 0);
  assert.ok(Object.isFrozen(LOOPS));
  assert.equal(HAUL_LIFT_S, 1.2);
  assert.equal(loopAt({ x: -183, z: -103 }), null);
  assert.equal(taut('loop-1', 0.6), 0);
});
