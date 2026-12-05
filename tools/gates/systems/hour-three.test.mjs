// A-hour-three's skeleton (M4-BRIEFS §3.6, HR0): the 34 beats in order, every one failing by name, and the five rules
// (13, 14, 22, 26, 29) graded as the brief says. Node only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, LEGS, NEEDS, PLACES, DRIVE, BUDGETS, LEG_CAP_S, HP_FLOOR, NODE_PLAYS, beatsOfLeg, legCheck, gradeBeat,
  combineStarts, payloadMatches, fixtureStart } from './hour-three.mjs';
import { nodePlays, playLeg } from './hour-three-play.mjs';

const ORDER = {
  7: ['walk-north', 'fog-edge', 'netter-whistle', 'mistfold', 'tavo-harp', 'nesra', 'brazier-mistfold'],
  8: ['winch-1', 'sonde-fog', 'winch-2', 'winch-3', 'winch-4', 'winch-5', 'water-returns', 'mistfold-grows'],
  9: ['basket-cross', 'basket-cache', 'resurvey-b7', 'pillar-t4', 'resurvey-b8', 'kite-west', 'muster', 'isk'],
  10: ['line-broken', 'dredge-seen', 'haul-taut', 'couplings', 'reel', 'resurvey-b9', 'resurvey-b10', 'boilers-cache', 'pillar-t5', 'wire-net', 'walk-the-line'],
};

test('legs 7-10 carry the 34 beats of §3.6 in order; every need and place is defined', () => {
  assert.deepEqual([...LEGS], [7, 8, 9, 10]);
  assert.equal(BEATS.length, 34);
  for (const leg of LEGS) assert.deepEqual(beatsOfLeg(leg).map((b) => b.id), ORDER[leg], `leg ${leg}`);
  assert.equal(new Set(BEATS.map((b) => b.id)).size, 34);
  for (const b of BEATS) {
    assert.ok(PLACES[b.place], `${b.id}: place ${b.place}`);
    for (const n of b.needs) assert.ok(NEEDS[n], `${b.id}: need ${n}`);
    assert.ok(b.events.length > 0 && b.budgetS > 0 && /^[A-I]$/.test(b.owner), b.id);
  }
});

test('rule 29: budgets are provisional; legs 7-9 fit 420 s; leg 10 is over and fails by name (split it at row 0)', () => {
  assert.equal(BUDGETS.frozen, false);
  for (const leg of [7, 8, 9]) assert.equal(legCheck(leg).ok, true, `leg ${leg}`);
  const l10 = legCheck(10);
  assert.equal(l10.ok, false);
  assert.ok(l10.sumS > LEG_CAP_S);
  assert.match(l10.why, /split it at row 0/);
});

test('wave 1: every beat fails "not built: <beat>" in the Node plays, with no hp read', () => {
  let n = 0;
  for (const leg of LEGS) {
    const P = nodePlays(leg, NODE_PLAYS);
    assert.equal(P.plays, 10);
    for (const b of P.beats) { n++; assert.equal(b.ok, false); assert.equal(b.why, `not built: ${b.beat}`); assert.equal(b.hp.lowest, null); }
    assert.equal(P.summary.passed, `0/${beatsOfLeg(leg).length}`);
  }
  assert.equal(n, 34);
  assert.equal(playLeg(7, 1)[0].why, 'not built: walk-north');
});

test('the page grade: a missing piece is "not built: <beat>" with the pieces named', () => {
  const b = BEATS.find((x) => x.id === 'winch-1');
  const g = gradeBeat(b, { missing: ['site:winches'], reached: false, events: [], tookS: null, driven: false });
  assert.equal(g.ok, false);
  assert.equal(g.why, 'not built: winch-1');
  assert.deepEqual(g.missing, ['site:winches']);
  assert.equal(g.budget, 'provisional (rule 29)');
});

test('rule 14: everything built and no driver fails "no driver", charged to the area that builds the beat', () => {
  assert.equal(Object.keys(DRIVE).length, 0);
  const b = BEATS.find((x) => x.id === 'mistfold');
  const g = gradeBeat(b, { missing: [], reached: true, events: [], tookS: null, driven: false });
  assert.equal(g.ok, false);
  assert.match(g.why, /^no driver \(rule 14\): mistfold, charged to area B$/);
});

test('rule 22: a danger beat is not graded on the page until 10 Node plays read lowest hp >= 25', () => {
  const b = BEATS.find((x) => x.id === 'winch-3');
  assert.equal(b.danger, 'winch-3');
  const seen = { missing: [], reached: true, driven: true, tookS: 30, events: [{ name: 'winch:tuned', payload: { id: 'winch-3' } }] };
  assert.match(gradeBeat(b, { ...seen, nodeHp: null }).why, /no Node hp row \(rule 22\)/);
  assert.match(gradeBeat(b, { ...seen, nodeHp: { plays: 10, lowest: HP_FLOOR - 1 } }).why, /rule 22/);
  assert.equal(gradeBeat(b, { ...seen, nodeHp: { plays: 10, lowest: HP_FLOOR } }).ok, true);
  for (const id of ['winch-3', 'line-broken', 'haul-taut', 'couplings', 'reel']) assert.ok(BEATS.find((x) => x.id === id).danger, id);
});

test('rule 26: the game\'s own event with a matching payload, the stage and the budget, all three', () => {
  const b = BEATS.find((x) => x.id === 'kite-west');
  const ok = { missing: [], reached: true, driven: true, tookS: 60, events: [{ name: 'kite:land', payload: { field: true, region: 'flank', speed: 2.1 } }] };
  assert.equal(gradeBeat(b, ok).ok, true);
  // the landing event fired, but the game said she did not land on the field: a FAIL, not re-derived from her position
  assert.match(gradeBeat(b, { ...ok, events: [{ name: 'kite:land', payload: { field: false, region: 'flank' } }] }).why, /payload did not match/);
  assert.match(gradeBeat(b, { ...ok, events: [] }).why, /event not seen \(rule 26\): kite:land$/);
  assert.match(gradeBeat(b, { ...ok, tookS: 91 }).why, /^over budget: 91 s against 90 s$/);
  assert.match(gradeBeat(b, { ...ok, tookS: null }).why, /no clock/);
  const q = BEATS.find((x) => x.id === 'isk');
  assert.match(gradeBeat(q, { missing: [], reached: false, driven: true, tookS: 5, events: [{ name: 'scene-done', payload: { scene: 'isk' } }] }).why, /stage not reached/);
  assert.equal(payloadMatches({ sight: { min: 0.47, max: 0.53 } }, { sight: 0.5 }), true);
  assert.equal(payloadMatches({ sight: { min: 0.47, max: 0.53 } }, { sight: 0.8 }), false);
  assert.equal(payloadMatches({ outcome: ['unseen', 'cut'] }, { outcome: 'cut' }), true);
  assert.equal(payloadMatches({ count: { min: 2 } }, { count: 1 }), false);
  // a fixture start is refused by name until the game's save code writes one
  assert.match(fixtureStart(7).why, /no fixture for leg 7 \(rule 26\)/);
});

test('rule 13: a beat that passes only from its fixture fails; both starts must pass', () => {
  const P = { beat: 'mistfold', ok: true, why: null }, F = { beat: 'mistfold', ok: false, why: 'over budget: 40 s against 30 s' };
  assert.equal(combineStarts(P, P).ok, true);
  assert.match(combineStarts(P, F).why, /passes only from its fixture \(rule 13\)/);
  assert.match(combineStarts(P, null).why, /passes only from its fixture \(rule 13\)/);
  assert.equal(combineStarts(F, P).ok, false);
  assert.equal(combineStarts(null, P).ok, true);
});
