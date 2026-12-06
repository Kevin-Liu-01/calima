// Milestone 4, area H: the fog and wet seam (M4-BRIEFS §3.2, §11). `fogAt`, `inBank`, `perceptionAt` and `wetAt`, run
// by the game's own code on a stand-in `this` (the Environment needs a renderer) with the game's own region map.
// Browser-free: node --test src/world/environment.fog.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Environment, BANK, bankHourWeight, bankTop, bankDensity, WET_HOLD_S } from './environment.js';
import { RegionMap } from '../core/regions.js';
import { heightAt } from './island/recipe.js';

const WEATHER = Object.getOwnPropertyDescriptor(Environment.prototype, 'states').get.call({});
const E = Environment.prototype;
const map = new RegionMap().build();
/** A stand-in sky: the weather record, the hour, night and the game's region map. */
const sky = ({ weather = 'trade', hour = 6.5, night = 0 } = {}) => ({
  w: { ...WEATHER[weather] }, weather, _time: hour, _nightK: night, ctx: { engine: { regions: { map } } },
  fogAt: E.fogAt, inBank: E.inBank, perceptionAt: E.perceptionAt, wetAt: E.wetAt,
  _t: 0, _rainT: -1e9, _rainWet: 0, _rainSquall: false, wetness: 0,
});
const at = (x, z, up = 1.5) => ({ x, y: heightAt(x, z) + up, z });
const MISTFOLD = at(222, -261);           // 66 m
const HARP = at(176, -229);               // the barranco's floor
const T4 = at(64, -320);                  // 214 m: above the deck
const PANS = at(-263, 214);               // Saltrow's Pans
const WAY_IN = at(181.6, -145.8);         // the Cloudline's edge on the walk north

test('the hours: the bank holds at dawn and dusk only', () => {
  assert.equal(bankHourWeight(6.0), 1);
  assert.equal(bankHourWeight(19.5), 1);
  for (const h of [0, 3, 10, 12, 15, 23]) assert.equal(bankHourWeight(h), 0, `hour ${h}`);
  assert.ok(bankHourWeight(4.7) > 0 && bankHourWeight(4.7) < 1, 'it forms over a ramp');
});

test('the deck top is always between 110 and 150 m (CL6), over the Cloudline and the hours', () => {
  let lo = Infinity, hi = -Infinity;
  for (let x = -100; x <= 330; x += 10) for (let z = -370; z <= -125; z += 10) for (const h of [5, 6, 7, 8, 18.5, 19.5, 21]) {
    const t = bankTop(x, z, h); lo = Math.min(lo, t); hi = Math.max(hi, t);
  }
  assert.ok(lo >= BANK.topMin && hi <= BANK.topMax, `${lo}-${hi}`);
  assert.ok(hi - lo > 20, 'the top wanders, it is not one flat line');
});

test('the density law: none outside the Cloudline, above the top, in calima or in a squall', () => {
  const p = { depth: 60, x: 200, y: 70, z: -250, hour: 6.5 };
  assert.equal(bankDensity(p), 1);
  assert.equal(bankDensity({ ...p, depth: -5 }), 0);
  assert.equal(bankDensity({ ...p, y: 160 }), 0);
  assert.equal(bankDensity({ ...p, hour: 12 }), 0);
  assert.equal(bankDensity({ ...p, calima: 1 }), 0);
  assert.equal(bankDensity({ ...p, rain: 0.8 }), 0);
  assert.ok(bankDensity({ ...p, depth: 6 }) < BANK.inside && bankDensity({ ...p, depth: 18 }) > BANK.inside, 'the edge thins over the first metres in');
});

test('fogAt and inBank on the island: Mistfold and the Harp are in it at dawn and dusk; T4, the Pans and noon are not', () => {
  for (const hour of [6.5, 19.5]) {
    const S = sky({ hour });
    assert.equal(S.inBank(MISTFOLD), true, `Mistfold at ${hour}`);
    assert.equal(S.inBank(HARP), true, `the Harp at ${hour}`);
    assert.equal(S.inBank(T4), false, `T4's top at ${hour} (${T4.y.toFixed(0)} m)`);
    assert.equal(S.inBank(PANS), false, `the Pans at ${hour}`);
  }
  assert.equal(sky({ hour: 12 }).inBank(MISTFOLD), false, 'noon');
  assert.equal(sky({ hour: 6.5, weather: 'calima' }).inBank(MISTFOLD), false, 'calima clears it');
  assert.ok(sky({ hour: 6.5 }).fogAt(WAY_IN.x, WAY_IN.y, WAY_IN.z) < BANK.inside, 'the way in is at the bank\'s edge, not inside it');
});

test('the sky\'s own fogbank state still reads as the bank below 140-170 m everywhere (the kept rows stage it)', () => {
  const S = sky({ weather: 'fogbank', hour: 12 });
  assert.equal(S.inBank(PANS), true);
  assert.equal(S.inBank({ x: PANS.x, y: 200, z: PANS.z }), false);
});

test('sight (WN1): x0.5 in the bank, x1 outside it on the same morning, never below x0.5 when factors meet', () => {
  const S = sky({ hour: 6.5 });
  assert.equal(S.perceptionAt(MISTFOLD), 0.5);
  assert.equal(S.perceptionAt(PANS), 1);
  assert.equal(S.perceptionAt(T4), 1);
  assert.equal(sky({ hour: 6.5, night: 1 }).perceptionAt(MISTFOLD), 0.5, 'bank and night do not stack');
  assert.equal(sky({ hour: 6.5, weather: 'squall' }).perceptionAt(PANS), 0.8);
  assert.equal(sky({ hour: 6.5, weather: 'calima' }).perceptionAt(MISTFOLD), 0.5, 'calima and the bank do not stack');
});

test('wet ground (WN4): wet in the rain and for 120 s after, dry after that; a squall wets the windward side most', () => {
  const S = sky({ weather: 'squall' });
  S._rainT = 100; S._rainWet = 0.7; S._rainSquall = true;
  S._t = 100 + 60; const mid = S.wetAt(300, -300);
  S._t = 100 + WET_HOLD_S - 1; const late = S.wetAt(300, -300);
  S._t = 100 + WET_HOLD_S + 1; const after = S.wetAt(300, -300);
  assert.ok(mid > 0 && late > 0, `${mid} ${late}`);
  assert.equal(after, 0);
  S._t = 120;
  assert.ok(S.wetAt(300, -300) > S.wetAt(-300, 300), 'windward (north-east) wetter than lee (south-west)');
  assert.equal(sky().wetAt(0, 0), 0, 'no rain, no wet');
});
