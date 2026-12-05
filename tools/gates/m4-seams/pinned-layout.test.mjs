// The anchors seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: twelve 3.0 m discs placed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANCHORS, ANCHOR_DISC_R, ANCHOR_COUNT, anchorById } from '../../../src/world/sites/pinned-layout.js';

test('anchors seam: twelve anchors of 3.0 m', () => {
  assert.equal(ANCHORS.length, 12);
  assert.ok(Object.isFrozen(ANCHORS));
  assert.equal(ANCHOR_DISC_R * 2, 3.0);
  assert.equal(ANCHOR_COUNT, 12);
  assert.equal(anchorById('anchor-01')?.id, 'anchor-01');
  assert.equal(anchorById('anchor-13'), null);
});
