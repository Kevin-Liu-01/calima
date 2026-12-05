// The canopy seam (M4 §3.2), wave 1 day 0: typed and empty, the canopy open everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOREST, FOREST_BAND, canopyTopAt, trunkNear } from '../../../src/world/cloudline/forest.js';

test('canopy seam: no tree yet, the canopy is open and no trunk is near', () => {
  assert.deepEqual(FOREST_BAND, { min: 60, max: 215 });
  assert.equal(FOREST.trees.length, 0);
  assert.ok(Object.isFrozen(FOREST) && Object.isFrozen(FOREST.trees));
  assert.equal(canopyTopAt(176, -229), 0);
  assert.equal(trunkNear({ x: 240, z: -261 }, 50), null);
});
