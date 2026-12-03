/**
 * M3 wave 4, area C: the Yards' fight in Node, on the game's own modules (src/instruments/kinds/kiln/fight.js, the
 * encounter, the live binding's events).   node --test tools/gates/instruments/m3/fight.test.mjs
 *
 *   mortar    the awake Kiln alone fires; 25-60 m; three shells; the whistle's lead 1.2 s or more; every shell lands clear
 *             of a dwelling ring and 2 m or more from a person; none while nothing has seen her; none from a plugged Kiln
 *   thrust    windup, strike, recover, end in order; it reaches her at 8.5 m and at 3 m, misses a step aside; none while
 *             Dust holds the ring; a parry stops it; the dash stops short of her
 *   swing     windup, strike, recover, end; it strikes her beside it and not outside its reach; none while it repairs
 *   sent      the live binding's sendFight: 'kiln:volley' { from, shells } and each blow as 'machine-attack-phase' { machine, attack, phase }
 *   sonde     in calima it hears her steps within the audio's own sondeHearsM (37.5 m), not crouched, not at 38 m
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { YardsFight, FIGHT, sendFight } from '../../../../src/instruments/kinds/kiln/fight.js';
import { KILN_RULES, rng } from '../../../../src/instruments/kinds/kiln/rules.js';
import { SPINDLE_RULES } from '../../../../src/instruments/kinds/spindle/rules.js';
import { DAVIT_RULES } from '../../../../src/instruments/kinds/davit/rules.js';
import { SondeBrain, sondeHears } from '../../../../src/instruments/kinds/sonde/rules.js';
import { sondeHearsM } from '../../../../src/audio/m3/mix.js';
import { ATTACK_CUES } from '../../../../src/audio/slice/director.js';

const DT = 1 / 60;
const K = (o = {}) => ({ id: 'k', x: 0, z: 0, heading: 0, awake: true, staggered: false, ...o });
/** Run `s` seconds; the Kiln turns as the binding turns it. */
function run(F, s, w) {
  const out = [];
  for (let t = 0; t < s; t += DT) {
    const W = typeof w === 'function' ? w(F.t) : w;
    for (const e of F.step(DT, W)) out.push({ t: F.t, ...e });
    for (const k of W.kilns || []) if (F.hold(k.id)) k.heading = F.lay.heading;
  }
  return out;
}
const phases = (evs, a) => evs.filter((e) => e.type === 'phase' && e.attack === a).map((e) => e.phase);

test('mortar: the awake Kiln alone, 25-60 m, three shells, 1.2 s of warning, clear of rings and people', () => {
  const out = {};
  for (const d of [20, 25.5, 40, 59, 64]) {
    const F = new YardsFight({ rand: rng(7) }), k = K();
    const ev = run(F, 12, { seen: true, her: { x: 0, z: d }, kilns: [k], places: {} });
    out[d] = ev.filter((e) => e.type === 'volley').length;
    for (const v of ev.filter((e) => e.type === 'volley')) assert.equal(v.shells.length, 3);
    if (F.stats.volleys) assert.ok(F.stats.minLeadS >= KILN_RULES.mortar.warnS, `${F.stats.minLeadS}`);
  }
  assert.ok(out[20] === 0 && out[64] === 0 && out[25.5] > 0 && out[40] > 0 && out[59] > 0, JSON.stringify(out));
  // it faces her before it fires, at its own pace
  { const F = new YardsFight({ rand: rng(3) }), k = K({ heading: Math.PI }); const ev = run(F, 14, { seen: true, her: { x: 0, z: 40 }, kilns: [k], places: {} });
    const v = ev.find((e) => e.type === 'volley'); assert.ok(v && v.t > (Math.PI - FIGHT.facingRad) / KILN_RULES.turnRate + FIGHT.aimS - 0.1, `fired at ${v?.t}`); }
  // unseen: none; plugged (not awake): none; the alert ends 8 s after she was last seen
  assert.equal(run(new YardsFight(), 20, { seen: false, her: { x: 0, z: 40 }, kilns: [K()], places: {} }).length, 0);
  assert.equal(run(new YardsFight(), 20, { seen: true, her: { x: 0, z: 40 }, kilns: [K({ awake: false })], places: {} }).filter((e) => e.type === 'volley').length, 0);
  { const F = new YardsFight(); run(F, 1, { seen: true, her: null, kilns: [] }); run(F, 7.9, { seen: false, her: null, kilns: [] }); assert.ok(F.alert); run(F, 0.3, { seen: false, her: null, kilns: [] }); assert.ok(!F.alert); }
  // 100 volleys by a ring's edge and two people: 0 in the ring, 0 within 2 m of a person
  let shells = 0, held = 0, bad = 0;
  const ring = { x: 0, z: 46, r: 5 }, people = [{ x: 1.5, z: 38 }, { x: -2, z: 41 }];
  for (let i = 0; i < 100; i++) {
    const F = new YardsFight({ rand: rng(100 + i) });
    const ev = run(F, 3, { seen: true, her: { x: 0, z: 39.5 }, kilns: [K()], places: { dwellings: [ring], people } });
    held += ev.filter((e) => e.type === 'held-fire').length;
    for (const v of ev.filter((e) => e.type === 'volley')) for (const s of v.shells) { shells++; if (Math.hypot(s.x - ring.x, s.z - ring.z) < ring.r || people.some((p) => Math.hypot(s.x - p.x, s.z - p.z) < KILN_RULES.mortar.personR)) bad++; }
  }
  assert.ok(shells > 100 && bad === 0, `${shells} shells, ${bad} bad`);
  // standing still under it she is hit; three steps aside at the whistle she is not
  const still = new YardsFight({ rand: rng(11) }); run(still, 9, { seen: true, her: { x: 0, z: 40 }, kilns: [K()], places: {} });
  const goes = new YardsFight({ rand: rng(11) }); run(goes, 9, (t) => ({ seen: true, her: { x: goes.stats.volleys ? Math.min(8, (goes.t - 2) * 4.5) : 0, z: 40 }, kilns: [K()], places: {} }));
  console.log(JSON.stringify({ volleysIn12s: out, ringTest: { shells, held, bad }, stillHits: still.stats.shellHits, steppedAsideHits: goes.stats.shellHits }));
  assert.ok(still.stats.shellHits > 0 && goes.stats.shellHits === 0);
});

test('thrust: its phases, its reach, the step aside, Dust, the parry, the short dash', () => {
  const S = (o = {}) => ({ x: 0, z: 0, heading: 0, stopped: false, staggered: false, ...o });
  const far = new YardsFight(), ev = run(far, 2, { seen: true, her: { x: 0, z: 8.5 }, spindle: S(), kilns: [] });
  assert.deepEqual(phases(ev, 'staff-thrust'), ['windup', 'strike', 'recover', 'end']);
  assert.equal(far.stats.thrustHits, 1);
  const w = ev.find((e) => e.phase === 'windup'), h = ev.find((e) => e.type === 'hit');
  assert.ok(h.t - w.t >= SPINDLE_RULES.thrustWindupS, 'the wind-up is her warning');
  const near = new YardsFight(); run(near, 1.2, { seen: true, her: { x: 0, z: 3 }, spindle: S(), kilns: [] });
  assert.equal(near.stats.thrustHits, 1);
  assert.ok(near.thrust.dashed <= 3 - FIGHT.stopM + 1e-6, `dashed ${near.thrust.dashed}`);
  const aside = new YardsFight(); run(aside, 2, (t) => ({ seen: true, her: { x: t > 0.35 ? 1.6 : 0, z: 7 }, spindle: S(), kilns: [] }));
  assert.equal(aside.stats.thrusts, 1); assert.equal(aside.stats.thrustHits, 0);
  const dust = new YardsFight(); run(dust, 3, { seen: true, her: { x: 0, z: 5 }, spindle: S({ stopped: true }), kilns: [] });
  assert.equal(dust.stats.thrusts, 0);
  const par = new YardsFight(); run(par, 0.5, { seen: true, her: { x: 0, z: 7 }, spindle: S(), kilns: [] }); assert.ok(par.parry('spindle'));
  run(par, 1.5, { seen: true, her: { x: 0, z: 7 }, spindle: S(), kilns: [] }); assert.equal(par.stats.thrustHits, 0);
  // a wellhead 2 m ahead: it does not dash through it
  const wall = new YardsFight(); run(wall, 2, { seen: true, her: { x: 0, z: 8 }, spindle: S(), kilns: [], clear: (x, z) => z < 2 }); assert.equal(wall.stats.thrusts, 0);
  const unseen = new YardsFight(); run(unseen, 5, { seen: false, her: { x: 0, z: 5 }, spindle: S(), kilns: [] }); assert.equal(unseen.stats.thrusts, 0);
});

test('swing: its phases, its reach, never while it repairs, turns first', () => {
  const D = (o = {}) => ({ x: 0, z: 0, heading: 0, busy: false, ...o });
  const a = new YardsFight(), ev = run(a, 2.5, { her: { x: 0, z: 2.6 }, davit: D(), kilns: [] });
  assert.deepEqual(phases(ev, 'hook-swing'), ['windup', 'strike', 'recover', 'end']);
  assert.equal(a.stats.swingHits, 1);
  const h = ev.find((e) => e.type === 'hit'), w = ev.find((e) => e.phase === 'windup');
  assert.ok(h.t - w.t >= DAVIT_RULES.hook.windupS);
  const back = new YardsFight(); run(back, 2.5, (t) => ({ her: { x: 0, z: t > 0.4 ? 4.4 : 2.6 }, davit: D(), kilns: [] })); assert.equal(back.stats.swings, 1); assert.equal(back.stats.swingHits, 0);
  const busy = new YardsFight(); run(busy, 5, { her: { x: 0, z: 2.6 }, davit: D({ busy: true }), kilns: [] }); assert.equal(busy.stats.swings, 0);
  const behind = new YardsFight(); run(behind, 0.2, { her: { x: 0, z: -2.6 }, davit: D(), kilns: [] }); assert.equal(behind.stats.swings, 0); assert.ok(Math.abs(Math.abs(behind.davitFace) - Math.PI) < 1e-6);
});

test('the audio knows both attacks; the Sonde hears what the audio says carries', () => {
  for (const a of ['staff-thrust', 'hook-swing']) assert.ok(ATTACK_CUES[a].some((p) => p[0] === 'windup'), a);
  assert.equal(sondeHearsM({ calima: true }), 37.5);
  assert.ok(sondeHears(37.4, { moving: true, calima: true }) && !sondeHears(37.6, { moving: true, calima: true }) && !sondeHears(10, { moving: true, crouching: true, calima: true }) && !sondeHears(10, { moving: false, calima: true }));
  const env = (her, calima) => ({ wind: { speed: 5, fromDeg: 45 }, groundY: () => 0, calima, her });
  const s = new SondeBrain(); for (let t = 0; t < 12; t += DT) s.step(DT, env(null, true));
  s.step(DT, env({ x: 20, y: 0, z: 0, moving: true }, true)); assert.ok(s.hunting);
  for (let t = 0; t < 4.2; t += DT) s.step(DT, env({ x: 20, y: 0, z: 0, moving: false }, true)); assert.ok(!s.hunting);
  s.step(DT, env({ x: 60, y: 0, z: 0, moving: true }, true)); assert.ok(!s.hunting, 'too far');
  s.step(DT, env({ x: 5, y: 0, z: 0, moving: true }, false)); assert.ok(!s.hunting, 'clear weather: it does not hunt by sound');
});

test('sent: kiln:volley and the two attacks on the game\'s own events', () => {
  const sent = [], kiln = { position: { x: 0, y: 100, z: 0 } }, sp = {}, dv = {}, F = new YardsFight({ rand: rng(5) });
  const o = { emit: (n, e) => sent.push([n, e]), stats: {}, groundAt: () => 100, kilnOf: (id) => (id === 'k' ? kiln : null), spindle: sp, davit: dv };
  // she stands 40 m from the Kiln, 7 m from the Spindle and 2.6 m from the Davit
  for (let t = 0; t < 8; t += DT) sendFight(F.step(DT, { seen: true, her: { x: 0, z: 40 }, kilns: [K()], spindle: { x: 0, z: 33, heading: 0 }, davit: { x: 0, z: 37.4, heading: 0 }, places: {} }), o);
  const vol = sent.find(([n]) => n === 'kiln:volley')[1];
  assert.ok(vol.shells.length === 3 && vol.from.x === 0 && vol.from.y === 100 && vol.shells.every((s) => s.impactT - s.warnT >= 1.2));
  const ph = (m, a) => sent.filter(([n, e]) => n === 'machine-attack-phase' && e.machine === m && e.attack === a && e.kind === a).map(([, e]) => e.phase);
  assert.deepEqual(ph(sp, 'staff-thrust').slice(0, 4), ['windup', 'strike', 'recover', 'end']);
  assert.deepEqual(ph(dv, 'hook-swing').slice(0, 4), ['windup', 'strike', 'recover', 'end']);
  assert.deepEqual(ph(kiln, 'cinder-mortar').slice(0, 3), ['windup', 'strike', 'end']);
  const dmg = sent.filter(([n]) => n === 'player-damage').map(([, e]) => e.amount);
  assert.ok(dmg.includes(SPINDLE_RULES.thrustDmg) && dmg.includes(DAVIT_RULES.hook.damage) && dmg.includes(FIGHT.shellDmg), JSON.stringify(dmg));
});
