// The M4 wave 1 blockout (areas A, B, D): the seams filled as data, measured on the island recipe's ground (row 0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOREST, FOREST_BAND, canopyTopAt, trunkNear, clearingAt } from '../cloudline/forest.js';
import { WINCHES, HARP_FRAME, HARP_CABLES, turn, winchNow, resetWinches, TUNE_HOLD_S } from '../sites/fogharp-layout.js';
import { BASKETS, board, alight, spanOf } from '../settlements/mistfold-baskets.js';
import { ANCHORS, ANCHOR_COUNT, ANCHOR_DISC_R } from '../sites/pinned-layout.js';
import { LINES, TRIPODS, PEG_STRIDE_M, lineFor } from '../sites/muster-layout.js';
import { HUTS, LANDING_FIELDS, BOILERS } from './places.js';
import { greyTreeGeometry } from './greyTree.js';

test('forest: seeded, at most the EF8 slope\'s 2,000 trees, all inside the band and out of every clearing', () => {
  const T = FOREST.trees;
  assert.ok(T.length > 1200 && T.length <= 2000, `${T.length} trees`);
  assert.ok(T.every((t) => t.y >= FOREST_BAND.min && t.y <= FOREST_BAND.max));
  assert.equal(T.filter((t) => clearingAt(t.x, t.z)).length, 0);
  for (const f of LANDING_FIELDS) assert.ok(T.every((t) => Math.hypot(t.x - f.x, t.z - f.z) >= f.r + t.crownR), `a crown over ${f.id}`);
  for (const h of HUTS) assert.equal(trunkNear(h, h.r + 8), null, `a trunk within 8 m of ${h.id}`);
  const t = T[100];
  assert.ok(canopyTopAt(t.x, t.z) >= t.y + t.height - 1e-9);
  assert.equal(canopyTopAt(LANDING_FIELDS[0].x, LANDING_FIELDS[0].z), 0);
  assert.equal(trunkNear({ x: t.x + 0.1, z: t.z }, 1)?.id, t.id);
});

test('harp: the 60 m is the span (+-2), five winches 15 m apart on it, five cables; turn() tunes and holds', () => {
  assert.ok(Math.abs(HARP_FRAME.span - 60) <= 2);
  assert.equal(WINCHES.length, 5);
  assert.equal(HARP_CABLES.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(Math.hypot(WINCHES[i].x - WINCHES[i - 1].x, WINCHES[i].z - WINCHES[i - 1].z) - 15) < 0.2);
  const tg = WINCHES.map((w) => w.target).sort((a, b) => a - b);
  for (let i = 1; i < 5; i++) assert.ok(tg[i] - tg[i - 1] >= 200, 'targets a whole tone apart');
  resetWinches();
  const w = WINCHES[0], dir = Math.sign(w.target - w.pitch);
  let r;
  for (let k = 0; k < 400 && Math.abs(winchNow(w.id).pitch - w.target) > 5; k++) r = turn(w.id, dir, 1 / 60);
  assert.equal(r.tuned, false);
  // held still on the note (dir 0) for a second: tuned
  for (let k = 0; k < Math.ceil(TUNE_HOLD_S * 60) + 1; k++) r = turn(w.id, 0, 1 / 60);
  assert.equal(r.tuned, true);
  assert.equal(turn('winch-9', 1, 1), null);
  resetWinches();
});

test('baskets: two cables of about 80 m across the barranco; basket-2 stranded mid-span; refusals have a reason', () => {
  assert.equal(BASKETS.length, 2);
  for (const b of BASKETS) assert.ok(spanOf(b) > 75 && spanOf(b) < 85);
  assert.equal(BASKETS[1].state, 'stranded');
  assert.equal(BASKETS[1].along, 0.5);
  assert.deepEqual(board('basket-9'), { ok: false, reason: 'no basket' });
  assert.deepEqual(board('basket-1'), { ok: false, reason: 'not built' });
  assert.deepEqual(alight(), { ok: false, reason: 'not riding' });
});

test('anchors: twelve 3.0 m discs on the wall, each facing within 45 deg of west, each cable reaching the sea', () => {
  assert.equal(ANCHORS.length, ANCHOR_COUNT);
  for (const a of ANCHORS) {
    assert.equal(a.r * 2, ANCHOR_DISC_R * 2);
    const faces = ((Math.atan2(a.normal.x, -a.normal.z) * 180) / Math.PI + 360) % 360;
    assert.ok(faces >= 225 && faces <= 315, `${a.id} faces ${faces}`);
    assert.ok(a.seaEnd && a.seaEnd.x < a.x - 100);
  }
});

test('muster: three lines of 21 pegs 0.80 m apart, five tripods; no Screed holds a line yet', () => {
  assert.equal(LINES.length, 3);
  for (const L of LINES) {
    assert.equal(L.pegs.length, 21); assert.equal(L.cords.length, 20); assert.equal(L.state, 'whole');
    for (let i = 1; i < L.pegs.length; i++) assert.ok(Math.abs(Math.hypot(L.pegs[i].x - L.pegs[i - 1].x, L.pegs[i].z - L.pegs[i - 1].z) - PEG_STRIDE_M) < 1e-6);
  }
  assert.equal(TRIPODS.length, 5);
  assert.equal(lineFor('screed-1'), null);
  assert.equal(LINES[1].leveler, 'leveler-1');
});

test('places: 12 huts, 2 wet cave mouths and a dry cave; the grey tree is the bake\'s shape', () => {
  assert.equal(HUTS.length, 12);
  assert.equal(BOILERS.mouths.filter((m) => m.wet).length, 2);
  const g = greyTreeGeometry();
  assert.equal(g.position.length / 9, g.tris);
  assert.ok(g.radius > 4 && g.radius < 6);
});
