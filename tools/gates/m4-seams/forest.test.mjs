// The canopy seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: seeded (src/world/blockout/blockout.test.mjs
// checks the trees themselves); the Harp's site on the barranco's floor stays open (a path keeps it clear).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOREST, FOREST_BAND, canopyTopAt, trunkNear } from '../../../src/world/cloudline/forest.js';

test('canopy seam: seeded trees; open canopy and no trunk on the Harp\'s floor and on Mistfold\'s pad', () => {
  assert.deepEqual(FOREST_BAND, { min: 60, max: 215 });
  assert.ok(FOREST.trees.length > 0);
  assert.ok(Object.isFrozen(FOREST) && Object.isFrozen(FOREST.trees));
  assert.equal(canopyTopAt(176, -229), 0);
  assert.equal(trunkNear({ x: 240, z: -261 }, 8), null);
});
