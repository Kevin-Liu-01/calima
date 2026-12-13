// A-hour-three's skeleton (M4-BRIEFS §3.6, HR0): the 34 beats in order, every one failing by name, and the five rules
// (13, 14, 22, 26, 29) graded as the brief says. Node only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, LEGS, NEEDS, PLACES, DRIVE, OPEN_DRIVE, LEG_OPEN, ROW0_DEFAULTS, BUDGETS, LEG_CAP_S, HP_FLOOR, NODE_PLAYS, beatsOfLeg,
  legCheck, gradeBeat, combineStarts, payloadMatches, fixtureStart, RETRY_ON, SETTLE_S } from './hour-three.mjs';
import { gradeLate } from './late-check.mjs';
import { nodePlays, playLeg } from './hour-three-play.mjs';

const ORDER = {
  7: ['walk-north', 'fog-edge', 'netter-whistle', 'mistfold', 'tavo-harp', 'nesra', 'brazier-mistfold'],
  8: ['winch-1', 'sonde-fog', 'winch-2', 'winch-3', 'winch-4', 'winch-5', 'water-returns', 'mistfold-grows'],
  9: ['basket-cross', 'basket-cache', 'resurvey-b7', 'pillar-t4', 'resurvey-b8', 'kite-west', 'muster', 'isk'],
  // rule 30, row 0: the brief's leg 10 (11 beats, 515 s) split in two at resurvey-b9
  10: ['line-broken', 'dredge-seen', 'haul-taut', 'couplings', 'reel', 'resurvey-b9'],
  11: ['resurvey-b10', 'boilers-cache', 'pillar-t5', 'wire-net', 'walk-the-line'],
};

test('legs 7-11 carry the 34 beats of §3.6 in order; every need and place is defined', () => {
  assert.deepEqual([...LEGS], [7, 8, 9, 10, 11]);
  assert.equal(BEATS.length, 34);
  for (const leg of LEGS) assert.deepEqual(beatsOfLeg(leg).map((b) => b.id), ORDER[leg], `leg ${leg}`);
  assert.equal(new Set(BEATS.map((b) => b.id)).size, 34);
  for (const b of [...BEATS, ...Object.values(LEG_OPEN)]) {
    assert.ok(PLACES[b.place], `${b.id}: place ${b.place}`);
    for (const n of b.needs) assert.ok(NEEDS[n], `${b.id}: need ${n}`);
    assert.ok(b.events.length > 0 && b.budgetS > 0 && /^[A-I]$/.test(b.owner), b.id);
  }
});

test('rule 29: budgets are provisional; every leg fits 420 s, leg 7 with its opening rest', () => {
  assert.equal(BUDGETS.frozen, false);
  const sums = Object.fromEntries(LEGS.map((l) => [l, legCheck(l).sumS]));
  // leg 7: walk-north 156 s (R-M4-12) and its opening rest 17 s, both the page's time + 10 %
  assert.deepEqual(sums, { 7: 413, 8: 360, 9: 385, 10: 250, 11: 265 });
  for (const leg of LEGS) assert.equal(legCheck(leg).ok, true, `leg ${leg}`);
  assert.equal(legCheck(7).openS, 17);
  // a leg over the cap still fails by name (the brief's leg 10 as it was: 11 beats, 515 s)
  const was10 = legCheck(10, BEATS.filter((b) => b.leg === 10 || b.leg === 11));
  assert.equal(was10.sumS, 515);
  assert.equal(was10.ok, false);
  assert.ok(was10.sumS > LEG_CAP_S);
  assert.match(was10.why, /split it at row 0/);
});

test('rule 30: each row-0 default is applied, with the old text kept beside it', () => {
  assert.deepEqual(ROW0_DEFAULTS.map((d) => d.id), ['split-leg-10', 'leg-7-dawn', 'leg-7-budgets']);
  for (const d of ROW0_DEFAULTS) { assert.equal(d.rule, 30); assert.ok(d.was && d.now && d.why, d.id); }
  assert.match(ROW0_DEFAULTS[0].was, /515 s/);
  // leg 7 opens with a rest to dawn at Ninewalls: graded on the game's own brazier-rest event and payload
  const o = LEG_OPEN[7];
  assert.equal(o.id, 'rest-to-dawn');
  assert.deepEqual(o.events, [{ name: 'brazier-rest', where: { id: 'ninewalls', choice: 'dawn' } }]);
  assert.ok(Math.hypot(PLACES.ninewallsBrazier.x - PLACES.oro.x, PLACES.ninewallsBrazier.z - PLACES.oro.z) < 30);
  assert.equal(typeof OPEN_DRIVE['rest-to-dawn'], 'function');
  // (the page rests in 14.8 s; the budget is 17 s)
  const seen = { missing: [], reached: true, driven: true, tookS: 15 };
  assert.equal(gradeBeat(o, { ...seen, events: [{ name: 'brazier-rest', payload: { id: 'ninewalls', hour: 7, choice: 'dawn' } }] }).ok, true);
  assert.match(gradeBeat(o, { ...seen, events: [{ name: 'brazier-rest', payload: { id: 'ninewalls', hour: 18.67, choice: 'golden' } }] }).why, /payload did not match/);
  assert.equal(BEATS.length, 34, 'the opening is not a beat');
});

test('Node plays: leg 7\'s grey beats and "The Harp"\'s are played and marked grey; the Sonde has no Node driver; every other beat fails "not built: <beat>" with no hp', () => {
  let n = 0;
  // (M4, area F) "The Harp" on grey (src/game/hour3/harp.js stand-ins, harp-plan.js's bar through the winches seam)
  const GREY = ['walk-north', 'fog-edge', 'mistfold', 'tavo-harp', 'nesra', 'brazier-mistfold', 'winch-1', 'winch-2', 'winch-4', 'winch-5', 'water-returns', 'mistfold-grows'];
  for (const leg of LEGS) {
    const P = nodePlays(leg, NODE_PLAYS);
    assert.equal(P.plays, 10);
    for (const b of P.beats) {
      n++;
      if (b.beat === 'fog-edge') {
        // a real test (the check at b526b791: "fog-edge passes at 0 s in Node, so it checks nothing"): it passes only if
        // the sight the game would report at the bank's edge is inside the beat's own band, and says so by number if not
        assert.ok(b.grey?.length, 'fog-edge is marked grey');
        const N = b.numbers;
        // (M4 area H) the bank is the environment's fog seam: the density there reaches the edge, read inside the dawn
        assert.ok(N && Number.isFinite(N.sight) && Number.isFinite(N.dawnLeftS) && N.fog >= 0.5, JSON.stringify(N));
        const inBand = N.sight >= N.sightBand.min && N.sight <= N.sightBand.max;
        assert.equal(b.ok, inBand && b.slowestS <= b.budgetS, `${b.why}`);
        if (!inBand) assert.match(b.why, /^sight at the bank's edge [\d.]+, the beat wants 0.47-0.53/);
        continue;
      }
      if (b.beat === 'walk-north') {
        // (fix round after 4f43c9b1) the walk's Node time runs the game's own slope law, so it is a real test of the budget
        // (the page took 141.7 s against 110 s; the flat-sprint floor said 64 s): it passes only inside the budget, and
        // the slope law always makes it slower than the flat floor
        assert.ok(b.grey?.length, 'walk-north is marked grey');
        assert.ok(b.slowestS > b.numbers.floorS, `slope law ${b.slowestS} s, flat floor ${b.numbers.floorS} s`);
        assert.equal(b.ok, b.slowestS <= b.budgetS, `${b.why}`);
        if (!b.ok) assert.match(b.why, /^over budget: [\d.]+ s against 156 s/);
        continue;
      }
      if (GREY.includes(b.beat)) { assert.ok(b.grey?.length, `${b.beat} is marked grey`); assert.equal(b.passed, '10/10', `${b.beat}: ${b.why}`); assert.ok(b.slowestS <= b.budgetS, b.beat); continue; }
      // the Sonde in the fog: every piece it reads in Node is there (the kind, the quest, the bank on grey), and area E
      // has not given it a Node driver (rule 22)
      if (b.beat === 'sonde-fog') { assert.equal(b.ok, false); assert.equal(b.why, 'no Node driver: sonde-fog (rule 22)'); continue; }
      // every other beat fails with no hp: "not built" while a piece it reads is missing, "no Node driver" once every
      // piece stands and its area has not written the Node play (the Dredge's kind landed with area E: dredge-seen)
      assert.equal(b.ok, false); assert.equal(b.hp.lowest, null);
      assert.ok(b.why === `not built: ${b.beat}` || b.why === `no Node driver: ${b.beat} (rule 22)`, `${b.beat}: ${b.why}`);
    }
  }
  assert.equal(n, 34);
  // walk-north is a danger beat: its Node hp row (rule 22) reads the start save's hp, 10 of 10
  const w = nodePlays(7, NODE_PLAYS).beats.find((b) => b.beat === 'walk-north');
  assert.equal(w.danger, 'walk-north');
  assert.ok(w.hp.plays === 10 && w.hp.lowest >= HP_FLOOR, JSON.stringify(w.hp));
  assert.equal(playLeg(7, 1).find((b) => b.beat === 'netter-whistle').why, 'not built: netter-whistle');
});

test('fog-edge in Node can fail: no bank at noon, and the sky model is the game\'s own', async () => {
  const { leg7Grey, skyModel } = await import('./hour-three-play.mjs');
  // the same walk started at noon: the bank lies only at dawn and dusk, so fog-edge must fail by name
  const noon = leg7Grey(1, { startHour: 12 });
  assert.ok(noon['walk-north'].tookS > 0);
  assert.match(noon['fog-edge'].why, /never went into the fog bank/);
  // the sky, run by Environment.prototype: the fade is eased over its seconds, and sight is 0.5 only well under the bank
  const sky = skyModel({ weather: 'trade', daySeconds: 1800 });
  assert.equal(sky.sight(100), 1, 'trade: full sight');
  sky.setWeather('fogbank', 6);
  sky.step(3);
  assert.ok(Math.abs(sky.fogbank - 0.5) < 1e-9, `half way through the fade: ${sky.fogbank}`);
  sky.step(3);
  assert.equal(sky.fogbank, 1);
  assert.equal(sky.sight(100), 0.5, 'deep in the bank');
  assert.equal(sky.sight(200), 1, 'camera above the bank');
  assert.ok(sky.clockRate(7) > 0);
});

test('the bank edge and Mistfold rules (src/game/hour3/plan.js, on the environment\'s fog seam)', async () => {
  const G = await import('../../../src/game/hour3/plan.js');
  assert.equal(G.inBankEdge(0.5, false), true);
  assert.equal(G.inBankEdge(0.49, false), false, 'under the edge');
  assert.equal(G.inBankEdge(0.47, true), true, 'once in, she stays in until the fog thins past the edge');
  assert.equal(G.inBankEdge(0.44, true), false);
  assert.equal(G.BANK.region, 'cloudline');
  assert.equal(G.BANK.sight, 0.5);
  assert.equal(G.mistfoldReached(222, -261), true);
  assert.equal(G.mistfoldReached(222, -240), false);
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
  // (M4, area F) "The Harp"'s beats have their drivers (Tavo, Nesra, the Brazier, the winches, the water)
  assert.deepEqual(Object.keys(DRIVE), ['walk-north', 'fog-edge', 'mistfold', 'muster', 'tavo-harp', 'nesra', 'brazier-mistfold',
    'winch-1', 'winch-2', 'winch-3', 'winch-4', 'winch-5', 'water-returns', 'mistfold-grows',
    // (M4 build-out 4, area B) its own beat's driver: a basket ridden by its landing prompt
    'basket-cross']);
  const b = BEATS.find((x) => x.id === 'netter-whistle');
  assert.equal(DRIVE['netter-whistle'], undefined);
  const g = gradeBeat(b, { missing: [], reached: true, events: [], tookS: null, driven: false });
  assert.equal(g.ok, false);
  assert.match(g.why, /^no driver \(rule 14\): netter-whistle, charged to area C$/);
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
  // a fixture start is refused by name until the game's save code writes one from a played state (leg 7 has one)
  assert.equal(fixtureStart(7).ok, true);
  assert.match(fixtureStart(8).why, /no fixture for leg 8 \(rule 26\)/);
});

test('rule 13: a beat that passes only from its fixture fails; both starts must pass', () => {
  const P = { beat: 'mistfold', ok: true, why: null }, F = { beat: 'mistfold', ok: false, why: 'over budget: 40 s against 30 s' };
  assert.equal(combineStarts(P, P).ok, true);
  assert.match(combineStarts(P, F).why, /passes only from its fixture \(rule 13\)/);
  assert.match(combineStarts(P, null).why, /passes only from its fixture \(rule 13\)/);
  assert.equal(combineStarts(F, P).ok, false);
  assert.equal(combineStarts(null, P).ok, true);
});

test('(M4, area F, FIX LIST 1) a page that detached or loaded again is booted once more; a leg that played nothing is not covered', () => {
  for (const m of ['Error: Attempted to use detached Frame \'A1\'.', 'Execution context was destroyed, most likely because of a navigation.',
    'Error: reload: the page loaded again 2.0 s after CONTINUE', 'Protocol error: Target closed']) assert.match(m, RETRY_ON);
  for (const m of ['continue: no CONTINUE on the title', 'port 5314 already in use', 'slot1 not available within 3600 s']) assert.doesNotMatch(m, RETRY_ON);
  assert.ok(SETTLE_S >= 4);
  // the judge's hollow PASS: a leg that died before its first step must not grade A-late-programs PASS
  const g = gradeLate({ dir: '/nonexistent-late-dir', legs: [{ leg: 7, from: new Date().toISOString(), to: new Date().toISOString(), ran: false }] });
  assert.equal(g.pass, false);
  assert.match(g.why, /no leg ran/);
});
