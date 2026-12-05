// The regions seam's M4 entries (M4-BRIEFS §3.2 "Regions", §13), wave 1 day 0: the Cloudline and the Flank are listed,
// not built, fetch nothing, are approached at 60 m on foot and 150 m in the air, and are held at the plan's lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionById, approachOf, RegionMap } from '../../../src/core/regions.js';
import { siteById } from '../../../src/world/island/sites.js';

test('cloudline and flank: built false, nothing fetched, 60 / 150 m approach, the plan lines as stand-ins', () => {
  const want = { cloudline: { residentMb: 77, shippedMb: 52 }, flank: { residentMb: 27, shippedMb: 22 } };
  for (const [id, line] of Object.entries(want)) {
    const r = regionById(id);
    assert.ok(r, id);
    assert.equal(r.built, false, id);
    assert.equal(Object.keys(r.assets).length, 0, `${id} fetches nothing yet`);
    assert.equal(approachOf(r, 'walk'), 60, id);
    assert.equal(approachOf(r, 'flight'), 150, id);
    assert.deepEqual({ ...r.standIn }, line, id);
  }
});

test('their sites stand in their own ground (the island recipe\'s biomes)', () => {
  const M = new RegionMap().build();
  for (const [site, id] of [['mistfold', 'cloudline'], ['fog-harp', 'cloudline'], ['pinned-cliff', 'flank'], ['leveler-muster', 'flank'], ['the-boilers', 'flank']]) {
    const s = siteById(site);
    assert.equal(M.regionAt(s.x, s.z), id, site);
  }
});
