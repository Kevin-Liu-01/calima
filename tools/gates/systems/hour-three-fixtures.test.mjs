// Milestone 4 §3.6, rule 26: hour three's fixture saves are the game's own end saves from a played run, and they load
// through CONTINUE (the title's choice: the save store's continueSlot() and latest()) before any page run uses them.
// Browser-free: node --test tools/gates/systems/hour-three-fixtures.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, FIXTURE_LEGS, FIXTURE_FROM } from './hour-three-fixtures.mjs';
import { fixtureStart, LEGS } from './hour-three.mjs';
import { classify, makeRecord, VERSION } from '../../../src/game/save/format.js';
import { SaveStore, MemoryStorage } from '../../../src/game/save/store.js';
import { SaveFields, AREA_FIELDS } from '../../../src/game/save/fields.js';
import { RegionMap } from '../../../src/core/regions.js';
import { REST_HOURS } from '../../../src/game/brazier/rules.js';

const map = new RegionMap().build();

test('leg 7 has a fixture; legs 8-11 are refused by name until a run plays the leg before to its end', () => {
  assert.deepEqual([...FIXTURE_LEGS], [7]);
  for (const leg of LEGS.filter((l) => l !== 7)) {
    const f = fixture(leg);
    assert.equal(f.ok, false);
    assert.match(f.why, new RegExp(`^no fixture for leg ${leg} \\(rule 26\\)`));
    assert.match(fixtureStart(leg).why, /no fixture/);
  }
  assert.equal(fixtureStart(7).ok, true);
});

test(`leg 7's fixture is a v${VERSION} record the game wrote, and it loads through CONTINUE unchanged`, () => {
  const { record: rec, from } = fixture(7);
  assert.equal(from.commit, 'd4d43fc2');
  assert.equal(classify(JSON.stringify(rec)), 'ok');
  assert.equal(rec.v, VERSION);
  // written by the game's save code: a checkpoint at the stage hour two ends on
  assert.equal(rec.kind, 'checkpoint');
  assert.equal(rec.reason, 'kiln-yards:stage:rung-7-held');
  // CONTINUE: the store picks the slot and its newest record, and hands back what was written
  const st = new SaveStore(new MemoryStorage());
  st.setActive(1);
  assert.equal(st.write(rec).ok, true);
  assert.equal(st.continueSlot(), 1);
  assert.deepEqual(st.latest(1), rec);
  // the save format's own normaliser leaves it as it is (nothing hand-made in it)
  assert.deepEqual(makeRecord(rec, { kind: rec.kind, reason: rec.reason, slot: rec.slot, savedAt: rec.savedAt }), rec);
  // every area the record carries is one the game knows, and each is handed to its owner on load
  const got = {};
  const F = new SaveFields();
  for (const id of Object.keys(rec.areas)) { assert.ok(AREA_FIELDS[id], `area ${id}`); F.register(id, { get: () => null, set: (v) => { got[id] = v; } }); }
  F.apply(rec.areas);
  assert.deepEqual(got, rec.areas);
});

test('leg 7 starts where hour two ends: at Oro\'s in the Kiln Yards at night, full hp, rung 7 held, all hour-two quests done', () => {
  const { record: r } = fixture(7);
  assert.ok(Math.hypot(r.position.x - 3, r.position.z - 206.5) < 5, 'beside Oro');
  assert.ok(map.regionAt(r.position.x, r.position.z) != null);
  assert.ok(r.hour > 23 && r.hour < 24, `hour ${r.hour}`);
  assert.equal(r.vitals.health, 115);
  assert.deepEqual(r.areas.hour2.held, ['rung-7']);
  for (const q of ['kiln-yards', 'wrong-tide', 'glass-line']) assert.equal(r.areas.hour2.quests[q].quest.done, true, q);
  assert.ok(Object.values(r.areas.hour2.wellheads).every((w) => w.state === 'quenched'));
  // the rule-30 default (leg 7 opens with a rest to dawn at Ninewalls): that Brazier is lit in this save, and the night
  // is why: the fog bank lies only at dawn and dusk
  assert.ok(r.braziers.lit.includes('ninewalls'));
  assert.ok(r.hour > REST_HOURS.night);
});

test('the fixture file is the run\'s record (provenance written beside it)', () => {
  for (const leg of FIXTURE_LEGS) {
    const f = FIXTURE_FROM[leg];
    assert.equal(f.leg, leg - 1);
    assert.match(f.run, /^\d{8}T\d{6}Z-[0-9a-f]{7,8}-/);
    assert.ok(f.run.includes(f.commit));
  }
});
