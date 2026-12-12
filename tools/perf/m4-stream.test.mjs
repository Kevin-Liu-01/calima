/**
 * The Node twin of the M4 region lines (tools/perf/region-paths-m4.mjs): the regions seam swept along each line, in its
 * mode, with the game's own map and approach distances (rule 21: the twin imports the game's modules).
 *
 *   node --test tools/perf/m4-stream.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RegionMap, RegionTracker, approachOf, regionById } from '../../src/core/regions.js';
import { M4_CROSSINGS, GLIDE, glideAt } from './region-paths-m4.mjs';

const map = new RegionMap().build();

for (const c of M4_CROSSINGS) {
  test(`${c.id}: starts in ${c.from} outside ${c.to}'s ${c.mode} approach by 10 m or more, ends inside ${c.to}, and the seam approaches it on the way`, () => {
    const A = approachOf(regionById(c.to), c.mode);
    assert.equal(map.regionAt(c.a.x, c.a.z), c.from);
    assert.ok(map.depth(c.to, c.a.x, c.a.z) <= -(A + 10), `start depth ${map.depth(c.to, c.a.x, c.a.z).toFixed(1)} against -${A + 10}`);
    assert.equal(map.regionAt(c.b.x, c.b.z), c.to);
    const tr = new RegionTracker(map, { modeOf: () => c.mode });
    const L = Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z), ev = [];
    for (let s = 0; s <= L; s += 0.5) for (const e of tr.update(c.a.x + ((c.b.x - c.a.x) * s) / L, c.a.z + ((c.b.z - c.a.z) * s) / L)) ev.push({ ...e, s });
    const ap = ev.find((e) => e.type === 'approach' && e.region === c.to), en = ev.find((e) => e.type === 'enter' && e.region === c.to);
    assert.ok(ap && en && ap.s < en.s, JSON.stringify(ev.map((e) => `${e.type}:${e.region}@${e.s}`)));
    assert.ok((en.s - ap.s) / c.speed >= 8, `only ${((en.s - ap.s) / c.speed).toFixed(1)} s from approach to the border`);
  });
}

test('each border is crossed both ways', () => {
  const ways = new Set(M4_CROSSINGS.map((c) => `${c.from}>${c.to}`));
  for (const c of M4_CROSSINGS) assert.ok(ways.has(`${c.to}>${c.from}`), `${c.id} has no way back`);
});

test('the glide (F99): starts over the Cloudline, leaves the forest\'s side for the Flank, and the Flank is approached in the air before she is over it', () => {
  const tr = new RegionTracker(map, { modeOf: () => 'flight' });
  const ev = [];
  const L = GLIDE.speed * GLIDE.seconds;
  for (let s = 0; s <= L; s += 1) { const p = glideAt(s); for (const e of tr.update(p.x, p.z)) ev.push({ ...e, s }); }
  assert.equal(map.regionAt(GLIDE.from.x, GLIDE.from.z), 'cloudline');
  const ap = ev.find((e) => e.type === 'approach' && e.region === 'flank'), en = ev.find((e) => e.type === 'enter' && e.region === 'flank');
  assert.ok(ap && en && ap.s < en.s);
  const end = glideAt(L);
  assert.equal(map.regionAt(end.x, end.z), 'flank');
});
