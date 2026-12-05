// The pegged lines seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: three lines laid; no Screed holds one yet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, PEG_STRIDE_M, lineFor } from '../../../src/world/sites/muster-layout.js';

test('pegged lines seam: three lines; lineFor answers null for an unknown id, a record or nothing', () => {
  assert.equal(LINES.length, 3);
  assert.ok(Object.isFrozen(LINES));
  assert.equal(PEG_STRIDE_M, 0.8);
  assert.equal(lineFor('screed-1'), null);
  assert.equal(lineFor({ id: 'screed-1' }), null);
  assert.equal(lineFor(undefined), null);
});
