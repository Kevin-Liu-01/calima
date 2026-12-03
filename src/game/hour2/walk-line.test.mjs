// WALK THE LINE at the guild-house stud (./walk-line.js, M3 wave 4): the prompt stands only near the stud, only with a
// re-surveyed benchmark to walk to, never when the seam refuses (Flagged, a wary Instrument within 60 m) and never while
// the kite quest's rebuild waits on the same stud; holding E walks the seam's line once and moves the clock by the walk.
// Browser-free: node --test src/game/hour2/walk-line.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WalkLine, lineLabel, walkHours, STUD_R } from './walk-line.js';
import { PLACES } from './plan.js';
import { streetPoint } from '../../world/settlements/saltrow-layout.js';

function world({ nodes = ['bm-01'], why = null, stage = null, at = PLACES.guildStud } = {}) {
  const w = { hour: 9, walks: [], why, stage, nodes };
  const list = [];
  const ctx = {
    state: 'playing', player: { position: { x: at.x, y: 5, z: at.z } },
    environment: { get time() { return w.hour; }, setTime(h) { w.hour = h; } },
    interactables: { register: (e) => { list.push(e); return e; }, unregister: () => {} },
    hour2: { glassLine: { spine: { current: () => (w.stage ? { id: w.stage } : null) } } },
    travel: { nodes: () => w.nodes, canWalk: () => w.why, walkTheLine: (id) => { w.walks.push(id); ctx.player.position.x = PLACES.b1.x; ctx.player.position.z = PLACES.b1.z; return { ok: true, to: id }; } },
  };
  const L = new WalkLine(ctx);
  ctx.hour2.walkLine = L;
  const tick = () => { for (let i = 0; i < 20; i++) L.update(1 / 30); };
  return { w, ctx, L, list, tick };
}

test('the words are WALK THE LINE TO ... and no others', () => {
  assert.equal(lineLabel('bm-01'), 'WALK THE LINE TO BENCHMARK 1');
});

test('offered at the stud with B1 re-surveyed: E walks the line once and the clock moves by the walk at a jog', () => {
  const { w, L, list, tick } = world();
  tick();
  assert.equal(list.length, 1);
  assert.equal(list[0].disabled, false);
  assert.equal(list[0].label, 'WALK THE LINE TO BENCHMARK 1');
  const r = list[0].onInteract();
  assert.equal(r.ok, true);
  assert.deepEqual(w.walks, ['bm-01']);
  const m = Math.hypot(PLACES.b1.x - PLACES.guildStud.x, PLACES.b1.z - PLACES.guildStud.z);
  assert.ok(Math.abs(w.hour - 9 - walkHours(m)) < 1e-9, `clock ${w.hour}`);
  assert.ok(Math.abs(walkHours(m) - 0.75) < 0.1, `${m.toFixed(0)} m is ${walkHours(m).toFixed(2)} h`);
  tick();
  assert.equal(list[0].disabled, true, 'away from the stud the prompt is off');
  assert.equal(L.walk().ok, false);
});

test('never before the re-survey, never when the seam refuses, never over the rebuild; back when the reason ends', () => {
  const a = world({ nodes: [] }); a.tick();
  assert.equal(a.list.length, 0);
  const b = world(); b.tick();
  for (const why of ['flagged', 'wary']) { b.w.why = why; b.tick(); assert.equal(b.list[0].disabled, true, why); assert.equal(b.L.report().refused, why); }
  b.w.why = null; b.tick(); assert.equal(b.list[0].disabled, false);
  b.w.stage = 'rebuild'; b.tick(); assert.equal(b.list[0].disabled, true);
  b.w.stage = 'tether'; b.tick(); assert.equal(b.list[0].disabled, false);
  // refused at the moment of the hold too: the seam is asked again
  b.w.why = 'wary'; assert.equal(b.list[0].onInteract().ok, false); assert.equal(b.w.walks.length, 0);
});

test('with Benchmark 2 made true as well (newest, 124 m off) the stud still reaches Benchmark 1, the farthest; B2 when B1 is not', () => {
  for (const nodes of [['bm-01', 'b2'], ['b2', 'bm-01']]) {
    const { ctx, list, tick, L } = world({ nodes });
    ctx.wrongTide = { node: (id) => (id === 'b2' ? { id, name: 'Benchmark 2', x: PLACES.b2.x, z: PLACES.b2.z } : null) };
    tick();
    assert.equal(L.node, 'bm-01');
    assert.equal(list[0].label, 'WALK THE LINE TO BENCHMARK 1');
  }
  const b = world({ nodes: ['b2'] });
  b.ctx.wrongTide = { node: () => ({ id: 'b2', name: 'Benchmark 2', x: PLACES.b2.x, z: PLACES.b2.z }) };
  b.tick();
  assert.equal(b.list[0].label, 'WALK THE LINE TO BENCHMARK 2');
});

test('standing at Ansel the nearer prompt is hers', () => {
  const A = streetPoint(41.5, 1.4), S = PLACES.guildStud;
  assert.ok(Math.hypot(A.x - S.x, A.z - S.z) > 2 * STUD_R - 0.5, 'the stud\'s circle does not reach her');
});
