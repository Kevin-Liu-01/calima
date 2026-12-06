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

test('harp: the 60 m is the span (+-2), five winches 12 m apart on it, none at a mast, five cables; turn() tunes and holds', () => {
  assert.ok(Math.abs(HARP_FRAME.span - 60) <= 2);
  assert.equal(WINCHES.length, 5);
  assert.equal(HARP_CABLES.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(Math.hypot(WINCHES[i].x - WINCHES[i - 1].x, WINCHES[i].z - WINCHES[i - 1].z) - 12) < 0.2);
  // a cable at a mast hides inside it: every winch stands 5 m or more from both footings
  for (const w of WINCHES) for (const f of [HARP_FRAME.west, HARP_FRAME.east]) assert.ok(Math.hypot(w.x - f.x, w.z - f.z) >= 5, `${w.id} at a mast`);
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

test('huts: room between them (9 m or more centre to centre), none on the street, each wall buried 1.8 m at most', async () => {
  const { STREET } = await import('./places.js');
  for (let i = 0; i < HUTS.length; i++) for (let j = i + 1; j < HUTS.length; j++) {
    const a = HUTS[i], b = HUTS[j];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 9 - 1e-9, `${a.id} and ${b.id} too close`);
  }
  for (const h of HUTS) {
    if (h.x > STREET.x0 && h.x < STREET.x1) assert.ok(Math.abs(h.z - STREET.z) - h.r >= 1.9, `${h.id} stands on the street`);
    assert.ok(h.groundHi - h.floor <= 1.8, `${h.id}'s back wall buried ${h.groundHi - h.floor} m`);
  }
});

test('trails: one for each walk row 0 found without a way; each deck climbs at most the stair grade; trunks keep off', async () => {
  const { TRAILS, TRAIL_GRADE, STAIR_GRADE, TRAIL_HALF_M, trailDeckAt } = await import('./trails.js');
  const ids = TRAILS.map((t) => t.id).sort();
  assert.deepEqual(ids, ['trail-b10', 'trail-b8', 'trail-b9', 'trail-basket-1-a', 'trail-basket-2-a', 'trail-t4', 'trail-t5', 'trail-way-in', 'trail-winch-1']);
  for (const t of TRAILS) {
    let stair = 0;
    for (let i = 1; i < t.pts.length; i++) {
      const [ax, ay, az] = t.pts[i - 1], [bx, by, bz] = t.pts[i], l = Math.hypot(bx - ax, bz - az);
      const g = l > 0 ? Math.abs(by - ay) / l : 0;
      assert.ok(g <= STAIR_GRADE + 0.01, `${t.id} leg ${i}: grade ${g}`);
      if (g > TRAIL_GRADE + 0.01) stair += l;
    }
    assert.ok(stair <= 20, `${t.id}: ${stair} m of steps`);
    const [x, y, z] = t.pts[Math.floor(t.pts.length / 2)];
    assert.ok(Math.abs(trailDeckAt(x, z) - y) < 1e-6);
    assert.equal(trunkNear({ x, z }, TRAIL_HALF_M + 0.4), null, `a trunk on ${t.id}`);
  }
});

test('walks: winch-1 and both baskets\' far ends, which had no way on foot, have one on the trails (the game\'s walk grid)', async () => {
  const { walk } = await import('./row0.mjs');
  const { BASKETS: Bk } = await import('../settlements/mistfold-baskets.js');
  const w = walk('street -> winch-1', { x: 222, z: -261 }, WINCHES[0], { cell: 0.5, pad: 50, trails: true });
  assert.ok(w.ok, w.why);
  for (const b of Bk) { const r = walk(`harp floor -> ${b.id} a`, { x: 176, z: -229 }, b.a, { cell: 0.5, pad: 30, trails: true }); assert.ok(r.ok, r.why); }
});

test('the Pinned Cliff: no disc is inside the wall\'s rock', async () => {
  const { WALL_BANDS } = await import('./places.js');
  const { WALL, faceX, wallColumnAt } = await import('../sites/pinned-layout.js');
  assert.ok(WALL_BANDS.length >= 20);
  // the face leans back, so a disc is judged in 3D: its centre is west of the face of the band at its height
  for (const a of ANCHORS) {
    const c = wallColumnAt(a.z);
    for (const b of WALL_BANDS) {
      if (Math.abs(a.z - b.z) > b.w / 2 || a.y <= b.yLo || a.y >= b.yTop) continue;
      assert.ok(a.x < faceX(c.x0, a.y, b.k), `${a.id} is inside ${b.id}`);
    }
  }
  assert.ok(WALL.length > 20);
});

test('the west wall: ONE cliff face of >= 5 strata (no steps), unbroken under the discs, the discs on the fourth band', async () => {
  const { WALL, STRATA, ANCHOR_BAND, RELIEF, BATTER, FOOT_Y, faceX, wallColumnAt } = await import('../sites/pinned-layout.js');
  assert.ok(STRATA.length >= 5);
  for (let i = 1; i < STRATA.length; i++) assert.equal(STRATA[i][0], STRATA[i - 1][1], 'the bands stack with no gap');
  // a cliff, not a slope: the face leans back at most 0.2 m per metre up (78.7 deg or steeper)
  assert.ok(BATTER <= 0.2, `the face leans ${BATTER} m per m`);
  // no steps: where two bands meet, the upper band's face is at most 0.75 m in or out from the lower one's (the wave 1
  // wall had a ledge of 3-8 m on every band)
  for (let k = 1; k < STRATA.length; k++) assert.ok(Math.abs(RELIEF[k] - RELIEF[k - 1]) <= 0.75, `a ${Math.abs(RELIEF[k] - RELIEF[k - 1])} m step between bands ${k} and ${k + 1}`);
  for (const c of WALL) for (let k = 0; k < STRATA.length; k++) {
    const b = c.bands[k];
    if (b) assert.ok(Math.abs(b.xFace - faceX(c.x0, b.lo, k)) < 0.01, `band ${k + 1} is off the face at z ${c.z}`);
  }
  // over the discs' length (z -140 to -85), every band stands in every column, at full height: one unbroken cliff
  const cols = WALL.filter((c) => c.z >= -142.5 && c.z <= -82.5);
  for (const c of cols) { assert.ok(c.bands.every(Boolean), `a band is missing at z ${c.z}`); assert.ok(Math.abs(c.yTop - STRATA[STRATA.length - 1][1]) <= 1.5, `the top is ${c.yTop} m at z ${c.z}`); }
  // each band at least 2 m tall wherever the wall stands at full height (the waves never pinch one out)
  for (const c of cols) for (const b of c.bands) assert.ok(b.hi - b.lo >= 2, `a band is ${b.hi - b.lo} m tall at z ${c.z}`);
  // the face bends gently along its length (its foot line moves at most 2.5 m per 2.5 m column)
  for (let i = 1; i < WALL.length; i++) assert.ok(Math.abs(WALL[i].x0 - WALL[i - 1].x0) <= 2.5, `the face jumps ${Math.abs(WALL[i].x0 - WALL[i - 1].x0)} m at z ${WALL[i].z}`);
  // the face stands on the ground: its buried foot is at least 1 m under the foot height
  for (const c of WALL) assert.ok(c.yBottom <= FOOT_Y - 1, `the face's foot floats at z ${c.z}`);
  for (const a of ANCHORS) {
    const c = wallColumnAt(a.z), { lo, hi } = c.bands[ANCHOR_BAND];
    assert.ok(a.y - a.r >= lo && a.y + a.r <= hi, `${a.id}'s disc leaves its band (${lo}-${hi} m)`);
    const off = faceX(c.x0, a.y, ANCHOR_BAND) - a.x;
    assert.ok(off > 0 && off <= 0.2, `${a.id} is ${off} m off its band's face`);
    assert.ok(Math.abs(a.normal.y - BATTER / Math.hypot(1, BATTER, a.normal.z / -a.normal.x)) < 0.002, `${a.id} does not face square out of the leaning face`);
  }
});

test('baskets: each car\'s hanger runs from above its cable down to the car\'s roof', async () => {
  const { BASKETS: Bk, hangerOf, cableAt, CAR_DROP_M, CAR } = await import('../settlements/mistfold-baskets.js');
  for (const b of Bk) {
    const h = hangerOf(b), c = cableAt(b, b.along);
    assert.ok(h.top.y > c.y + 0.1, `${b.id}'s hanger stops at or below its cable`);
    assert.ok(Math.abs(h.bottom.y - (c.y - CAR_DROP_M + CAR.h)) < 1e-9, `${b.id}'s hanger misses the car's roof`);
    assert.ok(Math.hypot(h.top.x - c.x, h.top.z - c.z) < 1e-9, `${b.id}'s hanger is not under its cable`);
  }
});

test('the Muster: no trail deck crosses its pegged lines or its tripods; the Flank trails start at its gates', async () => {
  const { TRAILS, TRAIL_HALF_M } = await import('./trails.js');
  const { inMusterGround, GATES } = await import('../sites/muster-layout.js');
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i];
    for (let k = 0; k <= 20; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / 20, z = a[2] + ((b[2] - a[2]) * k) / 20;
      assert.ok(!inMusterGround(x, z, -TRAIL_HALF_M), `${t.id} crosses the Muster at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  const starts = TRAILS.filter((t) => t.pts[0][0] < -250).map((t) => t.pts[0]);
  assert.equal(starts.length, 3);
  for (const p of starts) assert.ok(Object.values(GATES).some((g) => Math.hypot(g.x - p[0], g.z - p[2]) < 1.5), `a Flank trail starts at (${p[0]}, ${p[2]})`);
});
