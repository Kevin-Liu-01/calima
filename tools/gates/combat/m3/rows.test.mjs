// M3 area D (combat): rows NT3 and NT4 of the M3 brief §7, in Node (Tier 0, no browser), on the game's own modules:
// src/combat/net.js (the Cast Net's kit), src/combat/dust.js and pots.js (the Dust Pot), status.js (Clouded), the Sonde's
// own rules (src/instruments/kinds/sonde/rules.js) and the Spindle's ring (kinds/spindle/rules.js). The machines are
// plain records carrying the fields the kit reads (kind, position, bodyRadius, speeds); the Sonde is its real brain.
//   node --test tools/gates/combat/m3/rows.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NetKit, NETS, NET_CAST, netVelocity, flyNet, netRadius, RECOVER_M } from '../../../../src/combat/net.js';
import { POTS, PotKit, PotBelt } from '../../../../src/combat/pots.js';
import { DUST_POT, DUST_PUFF, dustPuffHit } from '../../../../src/combat/dust.js';
import { StatusBook, ST, STATUS } from '../../../../src/combat/status.js';
import { SondeBrain, SONDE_RULES } from '../../../../src/instruments/kinds/sonde/rules.js';
import { SpindleRing, SPINDLE_RULES } from '../../../../src/instruments/kinds/spindle/rules.js';

const DT = 1 / 60;
const flat = { getHeight: () => 0 };
const machine = (kind, x, z, extra = {}) => ({ kind, alive: true, position: { x, y: 0, z }, bodyRadius: kind === 'peg' ? 0.45 : 0.75, walkSpeed: 2.2, runSpeed: 7.5, attackRange: 1.5, ...extra });
function kit(list = [], player = { x: 0, z: -50 }) {
  const ctx = { terrain: flat, machines: { list }, player: { position: { x: player.x, y: 0, z: player.z }, heading: 0 }, events: { emit() {} } };
  const K = new NetKit(ctx); ctx.combat = { net: K };
  K.grant('hand');
  return { K, ctx };
}
/** cast from the origin at `aim`, the hand at 0.95 m, and step until it lands (and `extra` s more) */
function castAt(K, aim, extra = 0) {
  assert.ok(K.cast(aim), 'the cast starts');
  const hand = { x: 0, y: 0.95, z: 0.4 };
  for (let t = 0; t < NET_CAST.releaseAt; t += DT) K.step(DT);
  assert.ok(K.release(hand), 'released');
  let n = 0;
  while (K.flying && n++ < 600) K.step(DT);
  for (let t = 0; t < extra; t += DT) { K.step(DT); K.pin(); }
}

test('NT3: the net opens to 3 m across (radius 1.5) within 0.4 s of the release and is open when it lands at 6-10 m', () => {
  assert.equal(NETS.hand.openR * 2, 3);
  assert.ok(netRadius(0) < 0.2 && Math.abs(netRadius(NET_CAST.openS) - 1.5) < 1e-9);
  for (const d of [6, 7, 8, 9, 10]) {
    const from = { x: 0, y: 0.95, z: 0.4 }, to = { x: 0, y: 0, z: d };
    const v = netVelocity(from, to, {});
    const L = flyNet(from, v, () => 0);
    assert.ok(L && L.t > NET_CAST.openS, `${d} m: the flight ${L?.t} s is longer than the open`);
    assert.equal(L.r, 1.5);
  }
});

test('NT3: lands within 0.7 m of the aimed point at 6-10 m in 10 of 10 (release points spread as the layer gives them)', () => {
  let ok = 0; const misses = [];
  for (let i = 0; i < 10; i++) {
    const d = 6 + i * 4 / 9, side = (i % 3 - 1) * 0.08;
    const { K } = kit();
    const aim = { x: 0, y: 0, z: d };
    K.cast(aim);
    for (let t = 0; t < NET_CAST.releaseAt; t += DT) K.step(DT);
    K.release({ x: 0.2 + side, y: 0.9 + (i % 2) * 0.08, z: 0.35 + side });
    while (K.flying) K.step(DT);
    const L = K.landed.at(-1); misses.push(L.missM);
    if (L.missM <= 0.7) ok++;
  }
  assert.equal(ok, 10, `misses ${misses}`);
});

test('NT3: a fouled Peg or Sickle is held 5 s (no move, no attack), then walks out; a Plumb shrugs it off', () => {
  for (const kind of ['peg', 'sickle']) {
    const m = machine(kind, 0.6, 8);
    if (kind === 'sickle') { m.brain = { x: 0.6, z: 8, move: 'lunge', phase: 'windup' }; m._think = function () { this.brain.x += 0.1; }; m.sc = { _speed: 3.2 }; }
    const { K } = kit([m]);
    castAt(K, { x: 0, y: 0, z: 8 });
    assert.ok(K.holding(m), `${kind} fouled`);
    assert.equal(m.walkSpeed, 0); assert.equal(m.runSpeed, 0); assert.equal(m.attackRange, 0);
    let held = 0, x0 = m.position.x;
    while (K.holding(m) && held < 20) {
      m.position.x += 0.12; if (m.brain) m.brain.x += 0.12;   // its own update tries to move it
      if (m._think) m._think();
      K.pin(); K.step(DT); held += DT;
    }
    assert.ok(Math.abs(held - NETS.hand.holdS) <= 2 * DT, `${kind} held ${held.toFixed(3)} s`);
    assert.equal(m.walkSpeed, 2.2); assert.equal(m.attackRange, 1.5);
    if (kind === 'sickle') { assert.equal(m.brain.move, null); assert.ok(!Object.prototype.hasOwnProperty.call(m, '_think') || m._think.toString().includes('0.1'), 'its own brain back'); }
    assert.ok(Math.abs(m.position.x - x0) < 0.13, 'it stayed where it was caught');
  }
  const p = machine('plumb', 0, 8);
  const { K } = kit([p]);
  castAt(K, { x: 0, y: 0, z: 8 });
  assert.ok(!K.holding(p), 'a Plumb is not fouled');
});

test('NT3: a Sonde\'s fans fouled by the net in the air: it sinks to the ground in 6 s', () => {
  const B = new SondeBrain({ post: { x: 0, y: 0, z: 8 } });
  // in calima it is reeled down to 6 m over the shackle (IK7), within reach of a steep cast
  B.calima = true;
  for (let t = 0; t < 20; t += DT) B.step?.(DT, { wind: { speed: 0, fromDeg: 45 }, calima: true });
  const m = { kind: 'sonde', alive: true, position: { x: B.x, y: B.y, z: B.z }, rules: B };
  const { K } = kit([m]);
  const aim = { x: B.x, y: B.y, z: B.z };
  assert.ok(B.y - 0.95 <= NET_CAST.maxRise, `the Sonde at ${B.y.toFixed(2)} m is within the cast's reach`);
  K.cast(aim);
  for (let t = 0; t < NET_CAST.releaseAt; t += DT) K.step(DT);
  K.release({ x: 0, y: 0.95, z: 0.4 });
  let n = 0; while (K.flying && n++ < 400) K.step(DT);
  assert.ok(B.fouled, `fans fouled (net at ${JSON.stringify(K.fouled.at(-1))})`);
  let t = 0; while (B.flying && t < 12) { B.step?.(DT, { wind: { speed: 0, fromDeg: 45 }, calima: true }); t += DT; }
  assert.ok(Math.abs(t - SONDE_RULES.fanSinkS) < 0.25, `on the ground ${t.toFixed(2)} s after the foul (bar 6)`);
});

test('NT3: the Hand Net is taken back by walking over it, and not while it holds something', () => {
  const m = machine('peg', 0, 8);
  const { K, ctx } = kit([m]);
  castAt(K, { x: 0, y: 0, z: 8 });
  assert.equal(K.count, 0);
  ctx.player.position.x = 0; ctx.player.position.z = 8;
  K.step(DT);
  assert.equal(K.count, 0, 'not while it holds the Peg');
  for (let t = 0; t < NETS.hand.holdS + 0.1; t += DT) K.step(DT);
  ctx.player.position.z = 8 + RECOVER_M - 0.05;
  K.step(DT);
  assert.equal(K.count, 1, 'taken back');
  assert.equal(K.lying, null);
  // and the wheel: the net is the pot wheel's last place while she carries it
  const belt = new PotBelt(); belt.add('brine', 1); belt.net = K;
  assert.equal(belt.cycle(1), 'net'); assert.equal(belt.cycle(1), 'brine');
  K.count = 0; assert.equal(belt.cycle(1), 'brine', 'no net: the wheel skips it');
});

test('NT4: the Dust Pot cloud is 3.5 m for 7 s, #C98B4E; Clouded blinds a lamp 6.0 s, breaks the lock, resets the alert', () => {
  assert.equal(POTS.dust.radius, 3.5); assert.equal(POTS.dust.lifeS, 7); assert.equal(POTS.dust.colour, '#C98B4E');
  assert.equal(DUST_POT.lifeS, 7);
  const ctx = { terrain: flat, events: { emit() {} }, machines: { list: [] } };
  const P = new PotKit(ctx); P.status = new StatusBook(); P.grant({ brine: 0, cinder: 0, dust: 1 });
  let forgot = 0;
  const m = { kind: 'plumb', alive: true, position: { x: 0, y: 0, z: 6 }, bodyRadius: 0.95, suspicion: 1, _unseenT: 0, ai: { perception: { forget: () => { forgot++; } } } };
  ctx.machines.list.push(m);
  P.belt.selected = 'dust';
  P._land('dust', { x: 0, y: 0, z: 6 }, { aim: { x: 0, y: 0, z: 6 }, from: { x: 0, y: 0, z: 0 }, t: 0.8 });
  let life = 0; while (P.fields.length) { P.step(DT); life += DT; if (life > 20) break; }
  assert.ok(Math.abs(life - 7) <= 2 * DT, `the cloud lasted ${life.toFixed(3)} s`);
  assert.equal(forgot, 1, 'the lock broken'); assert.equal(m.suspicion, 0, 'the alert reset to calm');
  assert.equal(m.lampDarkT, 6);
  // the lamp's dark wears down on the book's clock: 6.0 s +- 0.2
  let dark = 0; while (P.status.left(m, ST.blind) > 0 && dark < 10) { P.status.step(DT); dark += DT; }
  assert.ok(Math.abs(dark - 6) <= 0.2, `dark ${dark.toFixed(3)} s`);
});

test('NT4: a Dust-Puff arrow does the same to ONE Instrument (the one it strikes); the Spindle\'s ring stops 2 s', () => {
  assert.equal(DUST_PUFF.seconds, STATUS[ST.blind].seconds);
  const book = new StatusBook();
  const ring = new SpindleRing();
  let forgot = 0;
  const hit = { kind: 'spindle', alive: true, suspicion: 0.8, _unseenT: 0, ai: { perception: { forget: () => { forgot++; } } }, onStatus: (id, s) => ring.onStatus(id, s) };
  const beside = { kind: 'spindle', alive: true, suspicion: 0.8 };
  assert.ok(dustPuffHit(book, hit));
  assert.equal(hit.lampDarkT, 6); assert.equal(hit.suspicion, 0); assert.equal(forgot, 1);
  assert.equal(beside.lampDarkT, undefined, 'the one beside it is untouched'); assert.equal(beside.suspicion, 0.8);
  assert.ok(ring.bearingExposed() && !ring.spinning);
  let t = 0; while (ring.bearingExposed() && t < 5) { ring.step(DT); t += DT; }
  assert.ok(Math.abs(t - SPINDLE_RULES.dustStopS) <= 0.2, `the bearing exposed ${t.toFixed(3)} s`);
  assert.equal(dustPuffHit(book, { kind: 'peg', alive: false }), false, 'a dead one takes nothing');
});
