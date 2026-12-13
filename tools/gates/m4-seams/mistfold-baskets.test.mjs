// The baskets seam (M4 §3.2). Wave 1 blockout: two baskets hung. M4 build-out 4 (behaviour): she rides them. Every
// refusal carries a reason (rule 26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASKETS, RIDE_SPEED_MS, RIDE_DWELL_S, basketById, board, depart, alight, stepOff, rider, carAt, endOf, sendCar, setRunning,
  isRunning, resetBaskets, spanOf, listenForGrowth,
} from '../../../src/world/settlements/mistfold-baskets.js';

test('baskets seam: two baskets; board and alight refuse with a reason', () => {
  resetBaskets();
  assert.equal(BASKETS.length, 2);
  assert.ok(Object.isFrozen(BASKETS));
  assert.equal(RIDE_SPEED_MS, 2.5);
  assert.equal(basketById('basket-1')?.id, 'basket-1');
  assert.equal(basketById('basket-9'), null);
  assert.deepEqual(board('basket-9', 0, 0), { ok: false, reason: 'no basket' });
  assert.deepEqual(board('basket-1', 0, 0), { ok: false, reason: 'stranded' });
  assert.deepEqual(alight(0), { ok: false, reason: 'not riding' });
  assert.deepEqual(depart(0), { ok: false, reason: 'not riding' });
});

test('MF5: a stranded basket never runs before the quest (0 of 10); after it, every ride ends at its far end (10 of 10) at 2.5 m/s +-0.1', () => {
  resetBaskets();
  // before: 10 tries at 10 clocks, both baskets, both ends: refused 'stranded', the car still
  for (const b of BASKETS) for (let k = 0; k < 10; k++) {
    const t = 3.7 * k;
    assert.equal(board(b.id, k % 2, t).reason, 'stranded');
    assert.equal(carAt(b, t + 1).moving, false);
  }
  // the quest pays: 'mistfold:grown' sets them running
  const subs = {};
  const un = listenForGrowth({ on: (type, fn) => { (subs[type] ||= []).push(fn); return () => {}; } });
  for (const f of subs['mistfold:grown']) f({ by: 'the-harp', baskets: 'running' });
  un();
  assert.ok(BASKETS.every((b) => isRunning(b.id)));
  let t = 0;
  for (let k = 0; k < 10; k++) {
    const b = BASKETS[k % 2];
    // she waits at an end until the car stands there (call it if it is away)
    let at = endOf(b, t);
    if (at == null) { while (endOf(b, t) == null) t += 0.25; at = endOf(b, t); }
    // boards only at an end: mid-run, refused
    const r0 = board(b.id, at, t);
    assert.equal(r0.ok, true, `ride ${k}: ${r0.reason}`);
    assert.equal(board(b.id, at, t).reason, 'riding');
    const r = depart(t + 0.75);
    assert.equal(r.ok, true);
    assert.equal(alight(t + 1).reason, 'not there yet');
    let vmax = 0, cruise = [];
    for (let u = t + 0.75; u < t + 0.75 + r.T; u += 0.1) {
      const c = carAt(b, u);
      vmax = Math.max(vmax, Math.abs(c.v));
      if (Math.abs(c.acc) < 1e-9 && c.moving) cruise.push(Math.abs(c.v));
    }
    assert.ok(Math.abs(vmax - RIDE_SPEED_MS) <= 0.1 && cruise.every((v) => Math.abs(v - 2.5) <= 0.1), `vmax ${vmax}`);
    t += 0.75 + r.T + 0.05;
    assert.equal(endOf(b, t), r.to, `ride ${k} ends at its far end`);
    assert.equal(alight(t).ok, true);
    // the car is held while she climbs out, then the shuttle takes it after its dwell
    assert.equal(carAt(b, t + 0.7).moving, false);
    assert.equal(stepOff(t + 0.75), true);
    assert.equal(rider(), null);
    assert.equal(carAt(b, t + 0.75 + RIDE_DWELL_S - 0.5).moving, false);
    assert.ok(Math.abs(r.L - spanOf(b)) < 1e-6);
    t += 1;
  }
  // a car called from the far end comes to her end, from rest
  const b = BASKETS[0];
  while (endOf(b, t) !== 1) t += 0.25;
  const s = sendCar(b.id, 0, t);
  assert.ok(s && s.to === 0);
  assert.equal(endOf(b, t + s.T + 0.01), 0);
  resetBaskets();
  setRunning('basket-1', false);
  assert.equal(isRunning('basket-1'), false);
  resetBaskets();
});
