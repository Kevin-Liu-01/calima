#!/usr/bin/env node
/**
 * A-hour-three's NODE PLAYS (Milestone 4 §3.6 and HR4; rule 22): each leg played with the game's own modules and no page,
 * 10 seeded plays, for hp (lowest >= 25 at every danger beat) and time (every beat inside its budget). A danger beat is
 * not driven on the page until its row here passes (hour-three.mjs reads `nodePlays` before each launch).
 *
 *   node tools/gates/systems/hour-three-play.mjs [--legs 7,8,9,10,11] [--plays 10] [--json <out, outside the repo>]
 *
 * Rule 21: a play imports the game's own modules (the seams of §3.2 and area F's quest plans), never a copy of their law.
 *
 * WAVE 1 DAY 0, THE STUB: nothing of hour three can be played yet. The seams are typed and empty and the quest plans do
 * not exist, so every beat fails "not built: <beat>" with the Node-readable pieces it is missing listed beside it, and
 * no hp is read (lowest hp: none). The exit code is 1 while anything fails.
 */
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BEATS, LEGS, NODE_PLAYS, HP_FLOOR, beatsOfLeg, legCheck } from './hour-three.mjs';
import { regionById } from '../../../src/core/regions.js';
import { FOREST } from '../../../src/world/cloudline/forest.js';
import { WINCHES } from '../../../src/world/sites/fogharp-layout.js';
import { LINES } from '../../../src/world/sites/muster-layout.js';
import { ANCHORS, ANCHOR_COUNT } from '../../../src/world/sites/pinned-layout.js';
import { BASKETS } from '../../../src/world/settlements/mistfold-baskets.js';
import { worldHands } from '../../../src/entities/anim/worldHands.js';
import { LOOPS } from '../../../src/instruments/kinds/dredge/cable.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const has = (rel) => existsSync(path.join(REPO, rel));
const GRIP = { pos: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: 1 }, along: { x: 1, y: 0, z: 0 } };

/**
 * What Node can read for each piece a beat needs, from the game's own modules. A piece with no Node reading is counted as
 * missing in Node ("no Node reading yet") until the area that builds it adds one here.
 * @type {Record<string, () => boolean>}
 */
export const NODE_NEEDS = Object.freeze({
  'quest:the-harp': () => has('src/game/quest/harp-plan.js'),
  'quest:the-muster': () => has('src/game/quest/muster-plan.js'),
  'region:cloudline': () => regionById('cloudline')?.built === true,
  'region:flank': () => regionById('flank')?.built === true,
  'canopy:forest': () => FOREST.trees.length > 0,
  'site:winches': () => WINCHES.length === 5,
  'site:baskets': () => BASKETS.length > 0,
  'site:muster': () => LINES.length > 0,
  'site:anchors': () => ANCHORS.length === ANCHOR_COUNT,
  'hands:world': () => worldHands(GRIP, GRIP) !== null,
  'kind:dredge': () => has('src/instruments/kinds/dredge/rules.js') && has('src/instruments/kinds/dredge/form.js'),
  'dredge:cable': () => LOOPS.length > 0 || has('src/instruments/kinds/dredge/rules.js'),
  'kind:sonde': () => has('src/instruments/kinds/sonde/rules.js'),
  'kind:sickle': () => has('src/instruments/kinds/sickle-rules.js'),
  'kind:screed': () => has('src/instruments/kinds/screed-rules.js'),
  'combat:persons': () => has('src/combat/persons.js'),
});

/** The hour-three game modules a play needs before any beat can be played in Node (area F's, M4-BRIEFS §9). */
export const PLAY_MODULES = Object.freeze(['src/game/hour3/plan.js']);

/**
 * One seeded play of one leg. Returns each beat's result; hp and time are null until a beat is played.
 * @param {number} leg
 * @param {number} seed
 */
export function playLeg(leg, seed) {
  const modules = PLAY_MODULES.filter((m) => !has(m));
  return beatsOfLeg(leg).map((b) => {
    const missing = b.needs.filter((id) => !(NODE_NEEDS[id]?.() ?? false));
    const why = modules.length || missing.length ? `not built: ${b.id}` : `no Node driver: ${b.id} (rule 22)`;
    return { leg, beat: b.id, seed, ok: false, why, missing, missingModules: modules, noNodeReading: missing.filter((id) => !NODE_NEEDS[id]), hp: null, tookS: null, budgetS: b.budgetS, danger: b.danger ?? null };
  });
}

/**
 * `n` seeded plays of one leg (rule 22). Per beat: how many plays passed, the lowest hp over the plays (null: never read),
 * the slowest time. A danger beat's row passes only with n plays, each passing, lowest hp >= HP_FLOOR.
 */
export function nodePlays(leg, n = NODE_PLAYS) {
  const runs = Array.from({ length: n }, (_, i) => playLeg(leg, i + 1));
  const beats = beatsOfLeg(leg).map((b, k) => {
    const rs = runs.map((r) => r[k]);
    const hps = rs.map((r) => r.hp).filter((h) => Number.isFinite(h));
    const times = rs.map((r) => r.tookS).filter((t) => Number.isFinite(t));
    const passed = rs.filter((r) => r.ok).length;
    const lowest = hps.length ? Math.min(...hps) : null;
    const ok = passed === n && (!b.danger || (lowest != null && lowest >= HP_FLOOR));
    return { beat: b.id, danger: b.danger ?? null, ok, why: ok ? null : rs.find((r) => !r.ok)?.why ?? `lowest hp ${lowest} under ${HP_FLOOR}`,
      missing: rs[0].missing, missingModules: rs[0].missingModules, passed: `${passed}/${n}`,
      hp: { plays: passed, lowest }, slowestS: times.length ? Math.max(...times) : null, budgetS: b.budgetS };
  });
  const lows = beats.map((x) => x.hp.lowest).filter((h) => h != null);
  return { leg, plays: n, beats, legCheck: legCheck(leg),
    summary: { leg, plays: n, passed: `${beats.filter((x) => x.ok).length}/${beats.length}`, lowestHp: lows.length ? Math.min(...lows) : null,
      dangerRows: beats.filter((x) => x.danger).map((x) => `${x.beat} ${x.ok ? 'PASS' : 'FAIL'}`) } };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const legs = (flag('--legs', LEGS.join(',')) || '').split(',').map(Number).filter((l) => LEGS.includes(l));
  const n = Number(flag('--plays', NODE_PLAYS)) || NODE_PLAYS;
  const out = legs.map((l) => nodePlays(l, n));
  let fails = 0;
  for (const L of out) {
    console.log(`leg ${L.leg}: ${L.summary.passed} beats in ${n} seeded plays; lowest hp ${L.summary.lowestHp ?? 'none read'}; budgets ${L.legCheck.sumS} s of ${L.legCheck.capS}${L.legCheck.ok ? '' : ` (${L.legCheck.why})`}`);
    for (const b of L.beats) {
      if (!b.ok) fails++;
      console.log(`  ${b.ok ? 'PASS' : 'FAIL'} ${b.beat}${b.danger ? ' [danger]' : ''}: ${b.why ?? ''}${b.missing.length ? `; missing ${b.missing.join(', ')}` : ''}${b.missingModules.length ? `; no ${b.missingModules.join(', ')}` : ''}`);
    }
  }
  console.log(`${BEATS.filter((b) => legs.includes(b.leg)).length - fails}/${BEATS.filter((b) => legs.includes(b.leg)).length} beats pass in Node`);
  const j = flag('--json');
  if (j) {
    if (path.resolve(j).startsWith(REPO + path.sep)) throw new Error('--json must be outside the repo');
    writeFileSync(j, JSON.stringify(out, null, 1));
  }
  process.exitCode = fails ? 1 : 0;
}
