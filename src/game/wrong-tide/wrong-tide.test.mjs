// "The Wrong Tide" in Node (M3 area G1): the plan walked 10 times on its events, the order, the one-rung rule (five rows),
// row 0's depth read off the recipe's ground, the marks in plain sight of the post, the follow rule, the rest's hours, the
// rung's price, the hp row, and the save round trip. node --test src/game/wrong-tide/wrong-tide.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QuestSpine } from '../quest/spine.js';
import { makeQuestStrings } from '../strings.js';
import { loadText } from '../../../tools/gates/systems/lib.mjs';
import { heightAt, GLASS_LEVEL, GLASS } from '../../world/island/recipe.js';
import { TRIG, TRIG_TOP } from '../../world/island/sites.js';
import { site } from '../../world/sites/layout.js';
import { beatsOfLeg, PLACES, JOG_MS } from '../hour2/plan.js';
import { ResurveyHold } from '../resurvey/rules.js';
import { TIDE, tideIn } from '../../instruments/kinds/gauge-rules.js';
import { WRONG_TIDE_ID, WRONG_TIDE_STAGES, WRONG_TIDE_REWARD, B2, B2_DEPTH, GLASS_DEEPEST, MARKS, FOLLOW, FOUND_M, AT_POST_M, PAD_R, Follow, postFound, offered, tideRestHours } from './plan.js';
import { RUNGS, rungIndex, sourceOpen, rungHeld, canMake, MAKE_RECKONER, RUNG_ARMOUR } from './ladder.js';

const quest = JSON.parse(readFileSync(new URL('../text/quests/wrong-tide.json', import.meta.url), 'utf8'));
const S = makeQuestStrings(loadText(), quest, {});
const spineOf = (hooks = {}) => new QuestSpine({ strings: S, hooks, id: WRONG_TIDE_ID, stages: WRONG_TIDE_STAGES, reward: WRONG_TIDE_REWARD, triangles: {}, closingCard: null });
const EVENTS = [['tide-followed', {}], ['benchmark-found', { id: 'b2' }], ['resurvey-done', { benchmark: 'b2', bearings: [133, 53, 167] }], ['gauge-returned', { pan: true }], ['rung-made', { rung: 'reckoner' }]];

test('the stages are leg 5\'s beats in order, and every word a stage names exists', () => {
  assert.deepEqual(WRONG_TIDE_STAGES.map((s) => s.id), beatsOfLeg(5).filter((b) => b.quest === WRONG_TIDE_ID).map((b) => b.id));
  for (const s of WRONG_TIDE_STAGES) {
    assert.ok(S.stage(s.id), s.id);
    for (const on of Object.values(s.turns || {})) assert.ok(S.turn(on), `turn ${on}`);
    for (const sc of Object.values(s.scenes || {})) assert.ok(S.scene(sc), `scene ${sc}`);
  }
  assert.ok(S.turn('gauge-leaves'));
});

test('played on its events from start to reward, 10 of 10; the reward is rung 3', () => {
  for (let k = 0; k < 10; k++) {
    let reward = null, scene = null;
    const sp = spineOf({ reward: (r) => { reward = r; }, scene: (id) => { scene = id; } });
    sp.start();
    assert.equal(scene, 'tide');
    for (const [ev, e] of EVENTS) { sp.notify(ev, e); sp.update(0.1, { near: () => false, aim: () => false }); }
    assert.equal(sp.done, true, sp.current()?.id);
    assert.deepEqual(sp.report().reached, WRONG_TIDE_STAGES.map((s) => s.id));
    assert.equal(reward.rung, 'reckoner');
  }
});

test('no stage completes out of turn, on another benchmark, or on the Gauge coming back on its own wrong clock', () => {
  const sp = spineOf(); sp.start();
  for (const [ev, e] of EVENTS.slice(1)) sp.notify(ev, e);
  assert.equal(sp.current().id, 'gauge-tide');
  sp.notify('tide-followed', {});
  sp.notify('benchmark-found', { id: 'bm-01' });
  assert.equal(sp.current().id, 'find-b2');
  sp.notify('benchmark-found', { id: 'b2' });
  sp.notify('resurvey-done', { benchmark: 'bm-01', bearings: [1, 2, 3] });
  assert.equal(sp.current().id, 'resurvey-b2');
  sp.notify('resurvey-done', { benchmark: 'b2', bearings: [1, 2, 3] });
  sp.notify('gauge-returned', { pan: false });
  assert.equal(sp.current().id, 'clock-returns');
});

test('the save round trip at every stage', () => {
  const sp = spineOf(); sp.start();
  for (const [ev, e] of EVENTS) {
    const q = spineOf(); q.restore(JSON.parse(JSON.stringify(sp.serialize())));
    assert.equal(q.current()?.id, sp.current()?.id);
    sp.notify(ev, e);
  }
  const end = spineOf(); end.restore(JSON.parse(JSON.stringify(sp.serialize())));
  assert.equal(end.done, true);
});

test('offered only once "A Line Over the Glass" is done', () => {
  assert.equal(offered(null), false); assert.equal(offered({ done: false }), false); assert.equal(offered({ done: true }), true);
  assert.equal(offered({ report: () => ({ done: true }) }), true);
});

// ---- one rung at a time, rungs 3 to 7 (five rows)
for (const id of ['reckoner', 'veil', 'pioneer', 'vanguard', 'arcane']) {
  test(`one rung at a time: rung ${rungIndex(id) + 1} (${id}) is closed without rung ${rungIndex(id)}`, () => {
    const i = rungIndex(id);
    for (let o = 0; o < RUNGS.length; o++) {
      const open = sourceOpen(id, { owned: RUNGS[o], holdsClosed: true });
      assert.equal(open, o === i - 1, `${id} with ${RUNGS[o]} owned`);
    }
    if (id === 'pioneer') assert.equal(sourceOpen(id, { owned: 'veil', holdsClosed: false }), false, 'rung 5 waits for the Holds figure');
    if (id === 'arcane') { assert.equal(rungHeld(id, { owned: 'pioneer' }), true); assert.equal(rungHeld(id, { owned: 'vanguard' }), false); }
  });
}

test('rung 3 is made from salt x40 and three float scutes, with rung 2 owned; never twice', () => {
  assert.deepEqual(MAKE_RECKONER.items, [['metal-shards', 40], ['gauge-float-scute', 3]]);
  assert.equal(canMake({ owned: 'starter', salt: 99, scutes: 3 }).why, 'rung');
  assert.equal(canMake({ owned: 'scout', salt: 39, scutes: 3 }).why, 'salt');
  assert.equal(canMake({ owned: 'scout', salt: 40, scutes: 2 }).why, 'scutes');
  assert.equal(canMake({ owned: 'scout', salt: 40, scutes: 3 }).ok, true);
  assert.equal(canMake({ owned: 'reckoner', salt: 99, scutes: 9 }).why, 'owned');
  assert.equal(RUNG_ARMOUR.reckoner, 'pan-3');
  const rt = readFileSync(new URL('../runtime.js', import.meta.url), 'utf8');
  for (const [r, a] of Object.entries(RUNG_ARMOUR)) assert.match(rt, new RegExp(`${r}: '${a}'`));
});

// ---- row 0: the depth, restated; nothing dug
test('row 0: the post stands in 0.58 m of water and the Glass is 0.62 m at its deepest (the restated numbers, +-0.05); no ground moves', () => {
  const at = GLASS_LEVEL - heightAt(B2.x, B2.z);
  assert.ok(Math.abs(at - B2_DEPTH) <= 0.05, `depth at B2 ${at.toFixed(3)}`);
  let deep = 0;
  for (let x = GLASS.e - GLASS.re; x <= GLASS.e + GLASS.re; x += 1) for (let n = GLASS.n - GLASS.rn; n <= GLASS.n + GLASS.rn; n += 1) deep = Math.max(deep, GLASS_LEVEL - heightAt(x, -n));
  assert.ok(Math.abs(deep - GLASS_DEEPEST) <= 0.05, `deepest ${deep.toFixed(3)}`);
  assert.ok(at < 1.2 && deep < 1.2, 'inside the wade limit');
});

test('the three marks stand in plain sight of the post (her eye 1.6 m over the bed), each 20 deg or more from the next', () => {
  const eye = { x: B2.x, y: heightAt(B2.x, B2.z) + 1.6, z: B2.z };
  const ring = site('sounding-ring');
  const P = MARKS.map((id) => { const t = id === 'sounding-ring' ? ring : TRIG.find((q) => q.id === id); const y = heightAt(t.x, t.z); return { id, x: t.x, z: t.z, y0: y, y1: y + (id === 'sounding-ring' ? 32.8 : TRIG_TOP) }; });
  const brg = [];
  for (const m of P) {
    const L = Math.hypot(m.x - eye.x, m.z - eye.z);
    let min = Infinity;
    for (let s = 3; s < L - 5; s += 2) { const k = s / L; min = Math.min(min, eye.y + (m.y1 - eye.y) * k - Math.max(heightAt(eye.x + (m.x - eye.x) * k, eye.z + (m.z - eye.z) * k), 0)); }
    assert.ok(min > 0.5, `${m.id}: ${min.toFixed(2)} m clear`);
    brg.push((Math.atan2(m.x - eye.x, -(m.z - eye.z)) * 180 / Math.PI + 360) % 360);
  }
  brg.sort((a, b) => a - b);
  for (let i = 1; i < brg.length; i++) assert.ok(brg[i] - brg[i - 1] >= 20, `${brg[i - 1].toFixed(0)} and ${brg[i].toFixed(0)}`);
  // and the rule closes on them: 5 s on each, a bearing on each
  const R = new ResurveyHold({ marks: P, holdS: 15 });
  for (const m of P) {
    const dir = { x: m.x - eye.x, y: m.y1 - eye.y, z: m.z - eye.z };
    for (let i = 0; i < 300; i++) R.step(1 / 60, { eye, dir, alidade: true, onPad: true });
    assert.ok(R.take({ eye, dir, alidade: true, onPad: true }), m.id);
  }
  R.step(1 / 60, { eye, dir: { x: P[0].x - eye.x, y: P[0].y1 - eye.y, z: P[0].z - eye.z }, alidade: true, onPad: true });
  assert.equal(R.done, true);
});

test('following: 65 % of its own walk out, made with her within 26 m; nothing for standing by it, from far off, or at the post ahead of it', () => {
  const G = PLACES.gauge, V = TIDE.via, W = { x: -382, z: 175 };
  const walk = Math.hypot(G.x - V.x, G.z - V.z) + Math.hypot(V.x - W.x, V.z - W.z);
  assert.ok(FOLLOW.needM / walk >= 0.6 && FOLLOW.needM / walk <= 0.75, `${FOLLOW.needM} of ${walk.toFixed(1)} m`);
  const F = new Follow();
  for (let i = 0; i < 1200; i++) assert.equal(F.step(1 / 60, { job: 'station', d: 5, moved: 0 }), false);
  for (let i = 0; i < 600; i++) assert.equal(F.step(1 / 60, { job: 'toGlass', d: FOLLOW.nearM + 1, moved: TIDE.outMS / 60 }), false);
  assert.equal(F.m, 0);
  let n = 0; while (!F.step(1 / 60, { job: 'toGlass', d: 12, moved: TIDE.outMS / 60 })) n++;
  assert.ok(Math.abs(n * TIDE.outMS / 60 - FOLLOW.needM) < 0.1, `${(n * TIDE.outMS / 60).toFixed(1)} m`);
  // the old rule's 8 s beside it is not enough now
  const S = new Follow(); let ok = false; for (let i = 0; i < 480; i++) ok = S.step(1 / 60, { job: 'toGlass', d: 10, moved: TIDE.outMS / 60 }) || ok;
  assert.equal(ok, false);
  // lost: it stands in the Glass before she has followed enough; the next tide starts again
  assert.equal(S.step(1 / 60, { job: 'wade', d: 3, moved: 0 }), false); assert.equal(S.lost, true);
  S.reset(); assert.equal(S.lost, false); assert.equal(S.m, 0);
});

test('she cannot find the post before the Gauge shows it: she runs ahead and stands there, and it is found when the Gauge is 12 m off', () => {
  assert.equal(postFound(3, { job: 'toGlass', gaugeToPost: 60 }), false);
  assert.equal(postFound(3, { job: 'toGlass', gaugeToPost: AT_POST_M - 1 }), true);
  assert.equal(postFound(3, { job: 'wade', gaugeToPost: 5.4 }), true);
  assert.equal(postFound(3, { job: 'station', gaugeToPost: 94 }), true, 'a record continued');
  assert.equal(postFound(FOUND_M + 1, { job: 'wade', gaugeToPost: 5 }), false);
});

test('the beat fits: from Ansel by the Brazier at a jog, the rest, and the Gauge followed (Node times; the page row decides)', () => {
  // her: the scene 4 s, the Brazier, the rest REST_S 12 s; then a jog from the Brazier at the Gauge, which sets out leadS later
  let t = 4 + Math.hypot(PLACES.ansel.x - PLACES.brazier.x, PLACES.ansel.z - PLACES.brazier.z) / JOG_MS + 12;
  const F = new Follow(), her = { ...PLACES.brazier }, g = { ...PLACES.gauge }, pts = [TIDE.via, { x: -382, z: 175 }]; let s = 0, w = 0;
  for (; s < 120 && !F.done && pts.length; s += 1 / 60) {
    let moved = 0;
    if (s >= TIDE.leadS) { const dx = pts[0].x - g.x, dz = pts[0].z - g.z, L = Math.hypot(dx, dz); moved = Math.min(L, TIDE.outMS / 60); g.x += dx / L * moved; g.z += dz / L * moved; if (L < 1) pts.shift(); }
    const dx = g.x - her.x, dz = g.z - her.z, L = Math.hypot(dx, dz); if (L > 12) { her.x += dx / L * JOG_MS / 60; her.z += dz / L * JOG_MS / 60; }
    F.step(1 / 60, { job: s >= TIDE.leadS ? 'toGlass' : 'station', d: L, moved }); w = L;
  }
  const total = t + s, budget = beatsOfLeg(5).find((b) => b.id === 'gauge-tide').budgetS;
  console.log(`  gauge-tide ${total.toFixed(1)} s at a jog (${F.m.toFixed(1)} m followed, ${w.toFixed(1)} m off)`);
  assert.equal(F.why, 'followed');
  // (at a jog; she can sprint. The budget is the page's)
  assert.ok(total <= budget + 5, `${total.toFixed(1)} s of ${budget}`);
});

test('the rest wakes her just before it sets out, and a jog from the Brazier is beside it with 80 % of its walk to go', () => {
  // it walks leadS late at outMS; a jog closes at least the difference
  const meet = (Math.hypot(PLACES.brazier.x - PLACES.gauge.x, PLACES.brazier.z - PLACES.gauge.z) - FOLLOW.nearM) / JOG_MS;
  assert.ok(Math.max(0, meet - TIDE.leadS) * TIDE.outMS <= 0.2 * 103, `${meet.toFixed(1)} s to it, ${TIDE.leadS} s lead`);
  assert.ok(tideRestHours(265, TIDE.leadS) > 3 && tideRestHours(265, TIDE.leadS) < 3.6);
  assert.equal(tideRestHours(5, TIDE.leadS), 0.25);
  assert.ok(Math.abs(tideIn(0.9, 0.55, 600) - 390) < 1e-9);
});

test('its walk goes round the post by the east: no nearer than 3 m with 2.2 m of stilts', () => {
  const G = PLACES.gauge, V = TIDE.via, W = { x: -382, z: 175 };
  const d = (a, b) => { let m = 9e9; for (let k = 0; k <= 200; k++) { const t = k / 200; m = Math.min(m, Math.hypot(a.x + (b.x - a.x) * t - B2.x, a.z + (b.z - a.z) * t - B2.z)); } return m; };
  const near = Math.min(d(G, V), d(V, W));
  assert.ok(near >= 3, `${near.toFixed(2)} m`);
  assert.ok(d(G, W) < 1, 'the straight line would meet it');
  // and it gets home in the beat's budget: from the Glass by the via at homeMS
  const home = (Math.hypot(W.x - V.x, W.z - V.z) + Math.hypot(V.x - G.x, V.z - G.z)) / TIDE.homeMS;
  assert.ok(home <= 60, `${home.toFixed(1)} s`);
});

test('leg 5\'s walks fit their budgets at a jog (the post, the pad and the guild house)', () => {
  const b = Object.fromEntries(beatsOfLeg(5).map((x) => [x.id, x.budgetS]));
  const s = (a, c) => Math.hypot(a.x - c.x, a.z - c.z) / JOG_MS;
  assert.ok(s(PLACES.gauge, B2) <= b['find-b2'], 'Sluice 3 to the post');
  assert.ok(15 + 3 * 2 + FOUND_M / 2 <= b['resurvey-b2'], 'the hold and the three bearings');
  assert.ok(s(PLACES.gauge, PLACES.guildStud) + 4 <= b['rung-3'], 'Sluice 3 to the guild house');
  assert.ok(PAD_R < FOUND_M);
});
