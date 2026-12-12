#!/usr/bin/env node
/**
 * MILESTONE 4, AREA H: THE WEATHER ROWS IN NODE (M4-BRIEFS §11 WN1, WN2, WN4). Browser-free, deterministic, no clock.
 *
 *   node tools/world/weather-rows.mjs [--json]
 *
 * Each row runs the game's own code: the environment's seam (`perceptionAt`, `fogAt`, `inBank`, `wetAt`) on a stand-in
 * `this` with the game's region map (as src/world/environment.fog.test.mjs does), the Instruments' own sight law
 * (src/instruments/lib/weather.js perceptionScale, read by ai/perception.js as `reach = sightRange x sightScale`), the
 * squall's schedule (src/world/weather/schedule.js) and the wet-ground filter on the Instruments' noise bus
 * (src/world/weather/wet-step.js). Every sub-row is printed, failing ones first.
 *
 *   WN1  a Plumb's detection range (its sightRange 48 m x the sight scale) in the bank x0.5, in a squall x0.8, at night
 *        x0.7, each +-0.03 of its trade range; outside the bank on a fogbank morning x1.0; the factors never stack below
 *        x0.5 (bank + squall + night together)
 *   WN2  the squall: on at most 1 game day in 8 (days 1-8,000); afternoons only; only on windward ground facing the
 *        trade; never at Saltrow (every 10 m over the town and its breakwater); the fog bank only in the Cloudline at
 *        dawn and dusk below its top (by the seam)
 *   WN4  wet ground: `wetAt` > 0 under rain and for 120 s after, 0 after that; her footstep's reach x1.5 on wet rock and
 *        sand, unchanged on grass and on dry rock; a machine's own step unchanged; rung 4's Ash-step does not silence a
 *        wet step (the Ash-step's own file must read `ev.wet`: reported, not hidden)
 *
 * Exits 1 when any row fails (a FAIL row is never printed under a green exit).
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const imp = (p) => import(pathToFileURL(path.join(REPO, p)).href);

export async function weatherRows() {
  const { Environment, BANK, WET_HOLD_S } = await imp('src/world/environment.js');
  const { RegionMap } = await imp('src/core/regions.js');
  const { heightAt } = await imp('src/world/island/recipe.js');
  const { perceptionScale } = await imp('src/instruments/lib/weather.js');
  const S = await imp('src/world/weather/schedule.js');
  const { WET, wetStepFilter } = await imp('src/world/weather/wet-step.js');
  const { ashStepFilter } = await imp('src/hero/ashStep.js');

  const E = Environment.prototype;
  const WEATHER = Object.getOwnPropertyDescriptor(E, 'states').get.call({});
  const map = new RegionMap().build();
  const sky = ({ weather = 'trade', hour = 12, night = 0 } = {}) => ({
    w: { ...WEATHER[weather] }, weather, _time: hour, _nightK: night, ctx: { engine: { regions: { map } } },
    fogAt: E.fogAt, inBank: E.inBank, perceptionAt: E.perceptionAt, wetAt: E.wetAt, rainShareAt: E.rainShareAt,
    _t: 0, _rainT: -1e9, _rainWet: 0, _rainSquall: false, wetness: 0,
  });
  const at = (x, z, up = 1.5) => ({ x, y: heightAt(x, z) + up, z });
  const rows = [];
  const row = (id, name, pass, value, bar) => rows.push({ id, name, pass: !!pass, value, bar });

  /* ---- WN1 ---- */
  const PLUMB_SIGHT = 48;                  // src/instruments/kinds/plumb.js sightRange
  const reach = (S0, pos) => PLUMB_SIGHT * perceptionScale({ perceptionScale: S0.perceptionAt(pos), weather: S0.weather });
  const trade = reach(sky(), at(222, -261));
  const MISTFOLD = at(222, -261), HARP = at(176, -229), T4 = at(64, -320), WIND = at(211.4, -193.6);
  const cases = [
    ['in the bank at dawn (Mistfold, 06:30)', sky({ hour: 6.5 }), MISTFOLD, 0.5],
    ['in the bank at dusk (the Harp, 19:30)', sky({ hour: 19.5 }), HARP, 0.5],
    ['in a squall (the windward slope, 14:00)', sky({ weather: 'squall', hour: 14 }), WIND, 0.8],
    ['at night (Mistfold, 23:00, trade)', sky({ hour: 23, night: 1 }), MISTFOLD, 0.7],
    ['outside the bank on a fogbank morning (T4\'s top, 06:30)', sky({ hour: 6.5 }), T4, 1.0],
    ['squall at night at the bank\'s hour (the rain clears the bank): night\'s x0.7 wins, never below x0.5', sky({ weather: 'squall', hour: 6.5, night: 1 }), MISTFOLD, 0.7],
  ];
  for (const [name, S0, pos, want] of cases) {
    const r = reach(S0, pos) / trade;
    row('WN1', `${name}: x${want}`, Math.abs(r - want) <= 0.03 + 1e-9, `${(reach(S0, pos)).toFixed(1)} m of ${trade.toFixed(1)} (x${r.toFixed(3)})`, `x${want} +-0.03`);
  }
  // the bank + squall case is only meaningful if the bank is there with rain about: the seam clears the bank in rain,
  // so the stacking row is read with the place bank forced (the night and squall factors against BANK.sight)
  {
    const S0 = sky({ weather: 'squall', hour: 6.5, night: 1 });
    S0.inBank = () => true;
    const r = reach(S0, MISTFOLD) / trade;
    row('WN1', 'stacking, the bank forced on under a squall at night: x0.5, never less', r >= 0.5 - 1e-9 && r <= 0.53, `x${r.toFixed(3)}`, '>= x0.5');
  }

  /* ---- WN2 ---- */
  const days = S.squallDays(1, 8001);
  const rate = days.length / 8000;
  let worstBlock = 0;
  for (let b = 0; b < 1000; b++) { const n = days.filter((d) => d.day > b * 8 && d.day <= b * 8 + 8).length; worstBlock = Math.max(worstBlock, n); }
  row('WN2', 'squall days: at most 1 in every 8-day block, days 1-8,000', worstBlock <= 1 && rate <= 1 / 8, `${days.length} days (1 in ${(1 / rate).toFixed(1)}); most in one block ${worstBlock}`, '<= 1 in 8');
  const hours = days.every((d) => d.start >= S.SQUALL.start[0] && d.end <= S.SQUALL.start[1] + S.SQUALL.last[1] && d.end > d.start);
  row('WN2', 'every squall in the afternoon window', hours, `${Math.min(...days.map((d) => d.start)).toFixed(2)}-${Math.max(...days.map((d) => d.end)).toFixed(2)} h`, `${S.SQUALL.start[0]}-${S.SQUALL.start[1] + S.SQUALL.last[1]} h`);
  // Saltrow: the town (F07's lens, the breakwater, the street) and 120 m round it, every 10 m
  let saltrowHits = 0, saltrowN = 0;
  for (let x = -500; x <= -260; x += 10) for (let z = 190; z <= 430; z += 10) { saltrowN++; if (S.squallHere(x, z, heightAt)) saltrowHits++; }
  row('WN2', 'never at Saltrow (240 x 240 m round the town)', saltrowHits === 0, `${saltrowHits} of ${saltrowN} points`, '0');
  // windward only: no squall-able point whose windward share is under the bar; every one faces the trade within 60 deg
  let lee = 0, off = 0, able = 0;
  for (let x = -600; x <= 600; x += 20) for (let z = -600; z <= 600; z += 20) {
    if (heightAt(x, z) <= 1 || !S.squallHere(x, z, heightAt)) continue;
    able++;
    if (S.windwardShare(x, z) < S.SQUALL.windward) lee++;
    const a = S.faceAspectDeg(x, z, heightAt);
    if (a != null && Math.abs(((a - 45 + 540) % 360) - 180) > 60) off++;
  }
  row('WN2', 'only on windward ground facing the trade (aspect within 60 deg of 045)', lee === 0 && off === 0 && able > 0, `${able} land points may squall; ${lee} lee, ${off} facing off`, '0 lee, 0 off');
  // a squall day at a windward place asks for it inside its window only
  const d0 = days[0];
  const inWin = S.scheduledWeather({ day: d0.day, hour: (d0.start + d0.end) / 2, x: 211.4, z: -193.6, heightAt });
  const outWin = S.scheduledWeather({ day: d0.day, hour: d0.end + 0.5, x: 211.4, z: -193.6, heightAt });
  const atSaltrow = S.scheduledWeather({ day: d0.day, hour: (d0.start + d0.end) / 2, x: -381.6, z: 308.7, heightAt });
  row('WN2', `the schedule on day ${d0.day}: squall on the windward slope in its window; nothing after it; nothing at Saltrow`, inWin === 'squall' && outWin === null && atSaltrow === null, `${inWin} / ${outWin} / ${atSaltrow}`, 'squall / null / null');
  // the fog bank: in the Cloudline at dawn and dusk under its top, nowhere else (the seam)
  const fb = sky({ hour: 6.5 }), fn = sky({ hour: 12 });
  const bankOk = fb.inBank(MISTFOLD) && fb.inBank(HARP) && !fb.inBank(T4) && !fb.inBank(at(-263, 214)) && !fn.inBank(MISTFOLD) && !sky({ weather: 'squall', hour: 6.5 }).inBank(MISTFOLD);
  row('WN2', 'the fog bank: Mistfold and the Harp at dawn; not T4\'s top (above it), not the Pans, not noon, not in a squall', bankOk, bankOk ? 'as written' : 'no', 'as written');

  /* ---- WN4 ---- */
  const wetSky = sky({ weather: 'squall', hour: 14 });
  wetSky._rainT = 100; wetSky._rainWet = 0.7; wetSky._rainSquall = true; wetSky.wetness = 0.7;
  wetSky._t = 100;
  const wNow = wetSky.wetAt(211.4, -193.6);
  wetSky.wetness = 0; wetSky._t = 100 + WET_HOLD_S - 2;
  const wLate = wetSky.wetAt(211.4, -193.6);
  wetSky._t = 100 + WET_HOLD_S + 1;
  const wAfter = wetSky.wetAt(211.4, -193.6);
  row('WN4', 'wetAt > 0 under rain and up to 120 s after, 0 after', wNow > 0 && wLate > 0 && wAfter === 0, `${wNow.toFixed(2)} / ${wLate.toFixed(3)} / ${wAfter}`, '> 0 / > 0 / 0');

  const stepOn = (ground, wet, { sprint = false, source = null } = {}) => {
    const env = { wetAt: () => wet };
    const p = { position: { x: 0, y: 0, z: 0 }, surfaces: null, inReedCover: false, sprinting: sprint };
    const ctx = { environment: env, terrain: { materialAt: () => ground }, player: p };
    const ev = { kind: 'footstep', x: 0, z: 0, radius: 10, strength: 0.4, source };
    const out = wetStepFilter(null, ctx)(ev);
    return { ev: out, ctx, p };
  };
  const rock = stepOn('rock', 0.7).ev, sand = stepOn('sand', 0.7).ev, grass = stepOn('grass', 0.7).ev, dry = stepOn('rock', 0).ev;
  const mach = stepOn('rock', 0.7, { source: { kind: 'plumb' } }).ev;
  row('WN4', 'her footstep on wet rock carries x1.5', Math.abs(rock.radius / 10 - WET.noise) < 1e-9, `10 m -> ${rock.radius} m`, 'x1.5');
  row('WN4', 'her footstep on wet sand carries x1.5', Math.abs(sand.radius / 10 - WET.noise) < 1e-9, `10 m -> ${sand.radius} m`, 'x1.5');
  row('WN4', 'on wet grass, on dry rock and a machine\'s own step: unchanged', grass.radius === 10 && dry.radius === 10 && mach.radius === 10, `${grass.radius} / ${dry.radius} / ${mach.radius} m`, '10 / 10 / 10');
  // rung 4's Ash-step on wet sand, walking: the brief says it does not silence wet ground
  {
    const { ev, ctx, p } = stepOn('sand', 0.7);
    const kept = ashStepFilter(p, ctx)(ev);
    row('WN4', 'rung 4\'s Ash-step does not silence a wet step (sand, walking)', kept !== false, kept === false ? 'silenced (src/hero/ashStep.js does not read ev.wet: the hero lane\'s file)' : 'heard', 'heard');
  }

  rows.sort((a, b) => (a.pass === b.pass ? 0 : a.pass ? 1 : -1));
  return { rows, pass: rows.filter((r) => r.pass).length, fail: rows.filter((r) => !r.pass).length, bank: { sight: BANK.sight } };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const R = await weatherRows();
  if (process.argv.includes('--json')) console.log(JSON.stringify(R, null, 1));
  else {
    for (const r of R.rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  |  ${r.value}  (bar ${r.bar})`);
    console.log(`\n${R.pass} pass, ${R.fail} fail`);
  }
  if (R.fail) process.exitCode = 1;
}
