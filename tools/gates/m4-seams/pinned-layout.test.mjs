// The anchors seam (M4 §3.2), wave 1 day 0: typed and empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANCHORS, ANCHOR_DISC_R, ANCHOR_COUNT, anchorById } from '../../../src/world/sites/pinned-layout.js';

test('anchors seam: no anchor yet; a 3.0 m disc, twelve to come', () => {
  assert.equal(ANCHORS.length, 0);
  assert.ok(Object.isFrozen(ANCHORS));
  assert.equal(ANCHOR_DISC_R * 2, 3.0);
  assert.equal(ANCHOR_COUNT, 12);
  assert.equal(anchorById('anchor-01'), null);
});
