// Milestone 4, area H: the weather rows in Node (M4-BRIEFS §11 WN1, WN2, WN4), through tools/world/weather-rows.mjs,
// and the rain's and the hearths' pure parts. Browser-free: node --test src/world/weather/weather.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weatherRows } from '../../../tools/world/weather-rows.mjs';
import { hearthK, hearthCards, HEARTH_KIT, HEARTH_GLOW } from './hearths.js';
import { HUT_LOOKS } from '../settlements/mistfold-huts.js';

const R = await weatherRows();
const ASH = /Ash-step does not silence/;

// The Ash-step row FAILS today: src/hero/ashStep.js (the hero lane's file) drops a walk's step on sand before it reads
// `ev.wet`. Tier 0 runs this file, so it cannot hold a red test; it holds a KNOWN-FAIL GUARD instead, named as the failure it
// is: it passes while the row fails (WN4 is NOT met), and turns red the day the hero lane's fix lands, so that this
// block is deleted and the row's own test (below) takes over. tools/world/weather-rows.mjs exits 1 on the same row.
for (const r of R.rows) {
  if (ASH.test(r.name)) {
    test(`KNOWN FAIL, WN4 not met: ${r.id} ${r.name} (${r.value}); delete this known-fail guard when it turns red`, () => {
      assert.equal(r.pass, false, 'the Ash-step now hears a wet step: delete the known-fail guard, the row\'s own test takes over');
    });
    continue;
  }
  test(`${r.id} ${r.name}`, () => assert.ok(r.pass, `${r.value} (bar ${r.bar})`));
}

test('hearths: dark by day, lit from just after sunset, every hut has a door, a spill and a smoke hole', () => {
  assert.equal(hearthK(0.5), 0);
  assert.equal(hearthK(0.2), 0);
  assert.equal(hearthK(-0.05), 1);
  assert.ok(hearthK(0.05) > 0 && hearthK(0.05) < 1, 'it comes on over the sunset');
  const huts = HUT_LOOKS.map((h) => ({ x: h.x, y: h.floor, z: h.z, yaw: h.yaw, s: h.s }));
  const C = hearthCards(huts);
  assert.equal(C.door.length, 12); assert.equal(C.spill.length, 12); assert.equal(C.hole.length, 12);
  // each door card sits in its hut's doorway: on the door's side, inside the wall's outer face
  for (let i = 0; i < huts.length; i++) {
    const h = huts[i], q = C.door[i].q, mid = q.reduce((a, [p]) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    const out = (mid[0] - h.x) * Math.sin(h.yaw) + (mid[2] - h.z) * Math.cos(h.yaw);
    assert.ok(out > 0 && out < HEARTH_KIT.r * h.s, `hut ${i + 1}: door card ${out.toFixed(2)} m out from the middle`);
  }
  // (fix round) the far glow: on the doorway's outer face, proud of the far hut's dark doorway card (r + 0.005)
  assert.equal(C.glow.length, 12);
  for (let i = 0; i < huts.length; i++) {
    const h = huts[i], mid = C.glow[i].q.reduce((a, [p]) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    const out = ((mid[0] - h.x) * Math.sin(h.yaw) + (mid[2] - h.z) * Math.cos(h.yaw)) / h.s;
    assert.ok(Math.abs(out - HEARTH_GLOW.out) < 1e-6 && out > HEARTH_KIT.r + 0.005, `hut ${i + 1}: glow ${out.toFixed(3)} m out`);
  }
});

test('AU9 (fix round): the fog bank\'s high shelf sits under the world only (world SFX, ambience, Instruments, Brea, the reverb), flat by default', async () => {
  const { buildBuses, FOG_SHELF } = await import('../../audio/buses.js');
  const node = () => ({ connect() {}, gain: { value: 1 }, frequency: { value: 0 }, Q: { value: 0 }, threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } });
  const ac = { sampleRate: 48000, destination: {}, createGain: node, createBiquadFilter: node, createDynamicsCompressor: node,
    createConvolver: () => ({ connect() {}, normalize: true, buffer: null }), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const B = buildBuses(ac, {});
  for (const n of ['sfxBus', 'ambBus', 'instBus', 'breaBus', 'voiceBus', 'reverbSend']) assert.ok(B.graph.pathFrom(n).includes('fogShelf'), `${n} under the fog shelf`);
  for (const n of ['uiBus', 'musicBus']) assert.ok(!B.graph.pathFrom(n).includes('fogShelf'), `${n} not under the fog shelf`);
  assert.equal(B.fogShelf.type, 'highshelf');
  assert.equal(B.fogShelf.gain.value, 0);
  assert.ok(FOG_SHELF.db <= -6 && FOG_SHELF.db >= -12 && FOG_SHELF.hz >= 1500 && FOG_SHELF.hz <= 4000);
});
