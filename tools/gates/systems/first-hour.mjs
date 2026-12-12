#!/usr/bin/env node
/**
 * A-first-hour, THE SKELETON (Milestone 2 §3.6, area E's HR0 and HR1): the first hour as three legs, each from the real
 * title, driven by input, beat by beat. Wave 1 builds it before the content so every new beat FAILS BY NAME, and records
 * hp, time and its numbers, from the first day; a beat turns green when its quest stage does.
 *
 *   node tools/gates/systems/first-hour.mjs --port 5262 [--legs 1,2,3] [--label systems-fh] [--leg-budget 300]
 *   THE ROW is `--chain` with every leg, from a clean worktree. Every leg without --chain is refused before it takes
 *   Chrome (add --unchained to mean it); the report's `counts` says whether a run counts for the row, `countsWhy` why not.
 *
 * THE LEGS (each one Chrome launch with nothing else in it; one Chrome at a time, the machine-wide slot1):
 *   1  New Game -> the slice's 14 beats: tools/gates/systems/slice-hour.mjs --run-only, run as a child with its own
 *      launch; its report's beats are folded in unchanged ("the slice plays 14/14" is this leg)
 *   2  the save leg 1 wrote (alone: fixture(2), tools/gates/systems/first-hour-fixtures.mjs: the slice's end) ->
 *      walk, herd, plumb-2, barbed, oro, stall, seal-1, seal-2
 *   3  the save leg 2 wrote (alone: fixture(3), the checkpoint after the fight) ->
 *      scar, survey, fade, rest-noon, calima-cross, read-transit
 * Wave 1 runs legs 2 and 3 from their fixtures (leg 1's save is in its own profile, which is disposed); once per review
 * the three are chained in one launch (wave 4).
 *
 * A BEAT PASSES only when its quest stage (src/game/quest/scar-plan.js) is reached, read off the page as
 * `ctx.quests[questId].report().reached` (the interface the systems runtime publishes when "The Scar" and "True
 * Ground" are wired, wave 2). Until then each beat fails with the first missing piece named ("not built: ...") and its
 * numbers: what the page holds for it today. What is already playable is played by input: leg 2 WALKS from Saltrow to
 * Ninewalls along the nav grid (W, Shift, the look; the regions seam's region-enter is read on the way, with every
 * presented frame over 33 and 50 ms: EN1), leg 3 walks from the south gate to Benchmark 1 and raises the Alidade (V).
 * The runner never writes a position or a quest stage; the fixture is written into localStorage before the title
 * boots, as a save on disk is, and CONTINUE is pressed on the title.
 * WAVE 3: the quests are wired (src/game/hour.js publishes ctx.quests). Leg 2 also drives the herd beat (she walks to the
 * lee side of the nearest Tiller from the terrace Plumb and keeps to it); leg 3 drives the re-survey by input (onto
 * B1's pad, V, the look onto each mark's plate as slice-hour's aimPoint steers it, T, held about 5 s each, the last
 * held until the arc closes) and waits for the line to come off the walls. A beat that fails stops the driving of the
 * beats after it in that leg (each is still probed and named).
 *
 * Output: <review>/runs/<utc>-<commit>-<label>/report.json (never the repo): per leg its beats, each
 *   { leg, beat, ok, why, hp, t (s since the leg's play began), hour, at {x, z}, region, numbers }
 * and `beats: "passed/of"` per leg and for the run.
 */
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUNS, assertOutsideRepo } from '../../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../chrome-profile.mjs';
import { takeMachineSlot, releaseMachineSlot } from '../../chrome-slot.mjs';
import { fixture } from './first-hour-fixtures.mjs';
import * as SH from './slice-hour.mjs';
import { screedEdge, sealDraw } from './first-hour-drivers.mjs';
import { followWay, noteWay, wayLine, WAYS } from './walk-plan.mjs';
import { whyNotCounted, guardUnchained, writeOnStop } from './run-counts.mjs';
import { armLateCheck, childExec, gradeLate, lateLine } from './late-check.mjs';
import { installParts, nameCauses, preloadFrames } from './frame-cause.mjs';
import { SCAR_STAGES, TRUE_GROUND_STAGES, SCAR_ID, TRUE_GROUND_ID, TRANSIT_CARD, NEW_BEATS } from '../../../src/game/quest/scar-plan.js';
import { siteById, TRIG } from '../../../src/world/island/sites.js';
import { BENCHMARKS } from '../../../src/world/sites/layout.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = guardPort(flag('--port'));
if (PORT === 5173) throw new Error('5173 is never used');
const LEGS = (flag('--legs', '1,2,3') || '').split(',').map((s) => Number(s.trim())).filter((n) => [1, 2, 3].includes(n));
const LABEL = flag('--label', 'systems-first-hour');
const LEG_BUDGET_S = Number(flag('--leg-budget', 720));
// (M3 fix wave) --slot-wait <s>: how long each leg waits for slot1 (default 1800; leg 1's slice run is passed the same)
const SLOT_WAIT_S = Number(flag('--slot-wait', 1800));
// (wave 4) --chain: each leg after the first starts from the record the leg before it left in its store (leg 1's is the
// slice run's newest record, which slice-hour.mjs writes into its report), CONTINUE pressed on it: the save carried
// across the hour, a launch a leg. Without it a leg run alone starts from its fixture.
const CHAIN = args.includes('--chain');
// (M2 fix wave) --from <beat>: leg 2 alone from a mid-leg record (first-hour-fixtures.mjs fixture(2, { from }): 'plumb-2'),
// as the checkpoint at that stage's start writes it; the beats before it are not run (a lane's probe, never the row)
const FROM = flag('--from');
// (M2 fix wave 2) --start-hp N [--start-gourd G]: the fixture's vitals set before it is written (a lane's probe of the
// careful start, restIfLow; never the row)
const START_HP = flag('--start-hp') != null ? Number(flag('--start-hp')) : null;
const START_GOURD = flag('--start-gourd') != null ? Number(flag('--start-gourd')) : null;
// (M4 w14, R-M4-48) --cpu-throttle N: the slow page. Chrome's CPU throttling (CDP Emulation.setCPUThrottlingRate, rate N,
// e.g. 4) is set on legs 2 and 3 once the page has booted and CONTINUE is pressed, for the whole leg. A probe of the
// slow-page half of R-M4-44 (seal-1 shot times on a slow page), on a quiet machine; never the row (the report says
// `cpuThrottle` per leg). Leg 1 (slice-hour.mjs, its own launch) is not throttled.
const CPU_THROTTLE = flag('--cpu-throttle') != null ? Number(flag('--cpu-throttle')) : null;
if (CPU_THROTTLE != null && !(CPU_THROTTLE >= 1 && CPU_THROTTLE <= 20)) throw new Error('--cpu-throttle wants a rate from 1 to 20');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[first-hour ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD');
const dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });

const NW = siteById('ninewalls');
const B1 = BENCHMARKS.find((b) => b.id === 'bm-01');
const T2 = TRIG.find((t) => t.id === 'T2');
const PLACES = {
  ninewalls: { x: NW.x, z: NW.z }, b1: { x: B1.x, z: B1.z }, t2: { x: T2.x, z: T2.z },
  // where leg 3's fixture stands her: south of the walls on the Scar's side (first-hour-fixtures.mjs fixture(3))
  southGate: { x: NW.x + 8, z: NW.z + 40 },
  kilnYards: (() => { const s = siteById('kiln-yards'); return { x: s.x, z: s.z }; })(),
};

const report = {
  row: 'A-first-hour', chain: CHAIN, from: FROM, commit, dirty, tree: REPO, port: PORT, startedAt: new Date().toISOString(), legs: [], beats: null,
  newBeats: NEW_BEATS.length, places: PLACES,
};

/* ------------------------------------------------------------------ in-page */

/** What the page holds for a beat (serialised: no closure). Returns { why, numbers } — `why` null only when it passed. */
const beatProbe = (beat, questId, places, card) => {
  const C = window.__CTX__, p = C.player, M = C.machines, E = C.engine, env = C.environment;
  const P = p.position;
  const live = (kind) => (M?.list || []).filter((m) => m && m.alive !== false && !m._disposed && m.kind === kind);
  const within = (list, at, r) => list.filter((m) => Math.hypot(m.position.x - at.x, m.position.z - at.z) <= r).length;
  const can = (k) => { try { return !!M?.canSpawn?.(k); } catch { return false; } };
  const q = C.quests?.[questId];
  const reached = (() => { try { return q?.report?.().reached || []; } catch { return []; } })();
  const n = {};
  const missing = [];
  if (!q) missing.push(`no quest '${questId}' in this build (src/game/quest/scar-plan.js is not wired into the runtime)`);
  switch (beat) {
    case 'walk': {
      n.region = E.regionStatus?.()?.current ?? null;
      n.toNinewalls = +Math.hypot(P.x - places.ninewalls.x, P.z - places.ninewalls.z).toFixed(1);
      break;
    }
    case 'herd': {
      n.tillerKind = can('tiller'); n.tillersNearNinewalls = within(live('tiller'), places.ninewalls, 200);
      n.plumbsNearNinewalls = within(live('plumb'), places.ninewalls, 200);
      n.lee = C.systemsGame?.hour?.lastLee ?? null;
      if (!n.tillersNearNinewalls) missing.push('no Tiller herd in the Holds');
      else missing.push('never in a hull\'s shadow from the terrace Plumb\'s lamp (herd-lee)');
      break;
    }
    case 'plumb-2': {
      n.plumbsNearNinewalls = within(live('plumb'), places.ninewalls, 200);
      if (!n.plumbsNearNinewalls) missing.push('no second Plumb on the terrace above Ninewalls');
      else missing.push('the terrace Plumb not toppled (the runner has no topple driver for it yet: slice-hour.mjs fight() is the one that works)');
      break;
    }
    case 'barbed': {
      n.barbedAmmo = C.combat?.ammo?.barbed ?? null; n.hardpoint = C.combat?.ammo?.hardpoint ?? null;
      n.pegPins = C.inventory?.count?.('peg-pin') ?? null;
      if (n.barbedAmmo == null) missing.push('no Barbed arrow made from Peg pins (combat, the kit)');
      break;
    }
    case 'oro': {
      const list = C.people?.list || [];
      n.people = list.length;
      n.oro = list.some((x) => x.archetype === 'oro' || /oro/i.test(String(x.id ?? x.spec?.id ?? '')));
      if (!n.oro) missing.push('Oro not standing at the tube mouth');
      n.kit = ['gaff', 'windwall', 'brine-pot', 'cinder-pot'].map((id) => [id, C.inventory?.count?.(id) ?? 0]);
      break;
    }
    case 'stall': case 'seal-1': case 'seal-2': {
      n.screedKind = can('screed'); n.screeds = live('screed').length;
      const sc = live('screed')[0];
      const f = sc?.fight?.() ?? null;
      if (f) { n.fight = { mode: f.mode, phase: f.phase, stalls: f.stalls.map((x) => x.by), cuts: f.cuts, seals: f.seals, failSoft: f.failSoft, at: f.at }; }
      if (!n.screedKind) missing.push('no Screed kind registered');
      else if (!n.screeds && !reached.includes('stall')) missing.push('no Screed stood up on the walls');
      else if (f?.failSoft) missing.push(`fail-soft: the Screed cut ${f.cuts.length} walls (${f.cuts.join(', ')})`);
      else missing.push(`stage '${beat}' not reached (stalls ${f ? f.stalls.length : '?'}, seals ${f ? JSON.stringify(f.seals) : '?'})`);
      break;
    }
    case 'scar': {
      n.toB1 = +Math.hypot(P.x - places.b1.x, P.z - places.b1.z).toFixed(1);
      break;
    }
    case 'survey': {
      n.sighting = !!C.sighting?.on; n.scanTarget = C.sighting?.scanTarget?.kind ?? C.sighting?.scanTarget?.id ?? null;
      n.toB1 = +Math.hypot(P.x - places.b1.x, P.z - places.b1.z).toFixed(1);
      n.resurveyUi = !!document.querySelector('.cal-resurvey, #cal-resurvey');
      n.resurvey = C.systemsGame?.hour?.resurvey?.report?.() ?? null;
      if (!n.resurveyUi) missing.push('no re-survey overlay');
      else if (!n.resurvey?.done) missing.push(`the re-survey did not close (arc ${n.resurvey?.arc ?? '?'} s, ${n.resurvey?.taken ?? 0} of 3 bearings)`);
      break;
    }
    case 'fade': {
      n.painted = window.__wallsPainted ?? null;
      if (n.painted == null || n.painted > 0) missing.push(`the line is on ${n.painted ?? '?'} walls (true ground clears it after the re-survey, wave 3)`);
      break;
    }
    case 'rest-noon': {
      n.ninewallsBrazier = !!C.braziers?.byId?.('ninewalls');
      n.braziers = (C.braziers?.list || []).map((b) => b.id);
      if (!n.ninewallsBrazier) missing.push('no Ninewalls Brazier (systems and settlements, wave 4)');
      break;
    }
    case 'calima-cross': {
      n.weather = env?.weather ?? null; n.hour = env ? +env.time.toFixed(2) : null;
      n.region = E.regionStatus?.()?.current ?? null;
      try { n.toMalpais = +(-(C.regions?.map?.depth?.('malpais', P.x, P.z) ?? NaN)).toFixed(1); } catch { n.toMalpais = null; }
      if (n.weather !== 'calima') missing.push(`the weather is '${n.weather}': calima is not asked for at noon (systems asks sky-look, wave 4)`);
      break;
    }
    case 'read-transit': {
      n.transitKind = can('transit');
      n.cardWanted = card;
      if (!n.transitKind) missing.push('no Transit far form (instruments and sky-look, wave 4)');
      break;
    }
    default: missing.push(`no probe for beat '${beat}'`);
  }
  const ok = reached.includes(beat);
  return { ok, why: ok ? null : `not built: ${missing.join('; ') || `stage '${beat}' not reached`}`, numbers: n, hp: Math.round(p.health ?? 0), hour: env ? +env.time.toFixed(3) : null,
    at: { x: +P.x.toFixed(1), z: +P.z.toFixed(1) }, region: E.regionStatus?.()?.current ?? null, state: C.state };
};

const face = (x, z) => { const p = window.__CTX__.player; p.camYaw = Math.atan2(-(x - p.position.x), -(z - p.position.z)); };
const where = () => { const C = window.__CTX__, p = C.player, dc = document.querySelector('.mn-death.show'); return { state: C.state, x: p.position.x, y: p.position.y, z: p.position.z, hp: Math.round(p.health ?? 0), dead: !!dc, cause: dc ? ((dc.innerText || '').match(/felled by[^\n]*/i)?.[0] ?? 'died') : null }; };

/* ------------------------------------------------------------------ driving */

/**
 * (M4 wave 24, R-M4-94) with path planning, as slice-hour's walkTo (walk-plan.mjs): a blocked straight line is walked
 * round on the town's walk grid or the nav grid first, and a stall plans again from where she stands (up to 4 times, a
 * step aside when the way is straight or missing) before the hops. `plan: false` is the single-leg walk of a corner.
 */
async function walkTo(page, target, radius, maxS, { sprint = true, plan = true, stallMs = 3000 } = {}) {
  const t0 = Date.now();
  let best = Infinity, bestAt = Date.now(), hops = 0, replans = 0;
  const leg = (pt, r) => walkTo(page, pt, r, Math.min(20, Math.max(1, maxS - (Date.now() - t0) / 1000)), { sprint, plan: false });
  const press = async () => { await page.keyboard.down('KeyW'); if (sprint) await page.keyboard.down('ShiftLeft'); };
  const ways = [];
  if (plan) {
    const s0 = await page.evaluate(where);
    if (Math.hypot(s0.x - target.x, s0.z - target.z) > radius + 1) {
      const w = await followWay(page, target, radius, leg);
      if (w.legs) { noteWay('planned', { to: target, how: w.how, legs: w.legs }); ways.push({ how: w.how, legs: w.legs, of: w.of }); }
      if (w.stop) return { ...w.stop, ways };
    }
  }
  await press();
  try {
    for (;;) {
      const s = await page.evaluate(where);
      if (s.dead || s.state === 'dead' || s.state === 'death-menu') return { ok: false, why: 'died', d: null };
      if (s.state !== 'playing') return { ok: false, why: `left play (state ${s.state})` };
      const d = Math.hypot(s.x - target.x, s.z - target.z);
      if (d <= radius) return { ok: true, d: +d.toFixed(1), ...(ways.length ? { ways } : {}) };
      if (d < best - 0.5) { best = d; bestAt = Date.now(); }
      if (plan && replans < 4 && d > radius + 2 && Date.now() - bestAt > stallMs) {
        replans++;
        const w = await followWay(page, target, radius, leg, { aside: 1 });
        noteWay('unstuck', { to: target, d: +d.toFixed(1), how: w.how, legs: w.legs });
        if (w.how === 'aside') noteWay('aside', {});
        ways.push({ stall: +d.toFixed(1), how: w.how, legs: w.legs, of: w.of });
        if (w.stop) return { ...w.stop, ways };
        await press();
        best = Infinity; bestAt = Date.now();
        continue;
      }
      if (Date.now() - bestAt > 4000) { await page.keyboard.down('Space'); await sleep(90); await page.keyboard.up('Space'); hops++; bestAt = Date.now(); if (hops > 10) { if (plan) noteWay('stalls', { to: target, d: +d.toFixed(1) }); return { ok: false, why: `stuck ${d.toFixed(1)} m short`, d: +d.toFixed(1), ...(ways.length ? { ways } : {}) }; } }
      if ((Date.now() - t0) / 1000 > maxS) return { ok: false, why: `timed out ${d.toFixed(1)} m short`, d: +d.toFixed(1) };
      await page.evaluate(face, target.x, target.z);
      await sleep(120);
    }
  } finally { if (sprint) await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); }
}

/** Along the game's own nav grid (ctx.nav.path), a waypoint every ~8 m, as slice-hour walks a long leg. */
async function walkPath(page, target, radius, maxS = 150) {
  const t0 = Date.now();
  const pts = await page.evaluate((tx, tz) => {
    const C = window.__CTX__, N = C.nav, P = C.player.position;
    if (!N?.path) return null;
    const V = P.constructor, path = N.path(new V(P.x, 0, P.z), new V(tx, 0, tz));
    if (!path || !path.length) return null;
    const out = []; let last = { x: P.x, z: P.z }, lastDir = null;
    for (let i = 0; i < path.length; i++) {
      const q = path[i], dx = q.x - last.x, dz = q.z - last.z, d = Math.hypot(dx, dz), dir = Math.atan2(dx, dz);
      const turn = lastDir == null ? 0 : Math.abs(Math.atan2(Math.sin(dir - lastDir), Math.cos(dir - lastDir)));
      if (d >= 8 || (turn > 0.44 && d > 2.5) || i === path.length - 1) { out.push({ x: q.x, z: q.z }); last = q; lastDir = dir; }
    }
    return out;
  }, target.x, target.z);
  if (!pts) return { ...(await walkTo(page, target, radius, maxS)), nav: false, s: +((Date.now() - t0) / 1000).toFixed(1) };
  for (const w of pts.slice(0, -1)) {
    const left = maxS - (Date.now() - t0) / 1000;
    if (left <= 0) return { ok: false, why: 'timed out on the nav path', nav: true, s: +((Date.now() - t0) / 1000).toFixed(1) };
    const r = await walkTo(page, w, 2.2, Math.min(40, left));
    if (!r.ok) return { ...r, nav: true, of: pts.length, s: +((Date.now() - t0) / 1000).toFixed(1) };
  }
  const r = await walkTo(page, target, radius, Math.max(5, maxS - (Date.now() - t0) / 1000));
  return { ...r, nav: true, of: pts.length, s: +((Date.now() - t0) / 1000).toFixed(1) };
}

/** The village's published road when it has one (settlements.ninewalls.road, [x, z, h] points), else walkPath alone. */
async function walkRoad(page, target, radius, maxS = 150) {
  const t0 = Date.now();
  const road = await page.evaluate(() => { const R = window.__CTX__.settlements?.ninewalls?.road; return Array.isArray(R) && R.length > 1 ? R.map((p) => ({ x: p[0], z: p[1] })) : null; });
  if (!road) return { ...(await walkPath(page, target, radius, maxS)), road: false };
  const pts = [road[0]];
  for (const q of road) if (Math.hypot(q.x - pts.at(-1).x, q.z - pts.at(-1).z) >= 6) pts.push(q);
  pts.push(road.at(-1));
  const foot = await walkPath(page, pts[0], 3, Math.min(60, maxS));
  if (!foot.ok) return { ...foot, road: true, leg: 'to the road', s: +((Date.now() - t0) / 1000).toFixed(1) };
  for (const w of pts.slice(1)) {
    const left = maxS - (Date.now() - t0) / 1000;
    if (left <= 0) return { ok: false, why: 'timed out on the road', road: true, s: +((Date.now() - t0) / 1000).toFixed(1) };
    const r = await walkTo(page, w, 2.2, Math.min(20, left));
    if (!r.ok) return { ...r, road: true, leg: 'on the road', of: pts.length, s: +((Date.now() - t0) / 1000).toFixed(1) };
  }
  const r = await walkPath(page, target, radius, Math.max(5, maxS - (Date.now() - t0) / 1000));
  return { ...r, road: true, of: pts.length, s: +((Date.now() - t0) / 1000).toFixed(1) };
}

/**
 * (M2 fix wave 2) A walk that tries again, as a player who walked into a corner turns round: up to three tries from
 * wherever the last one stopped (the nav grid, then the village's road and the grid, then the grid), a drink under 50
 * between them (`K` given). At bff2a10 a 60 s walk from Benchmark 1 to the Ninewalls Brazier stopped 60.2 m short and
 * leg 3 stopped at 'rest-noon'; at 4fe5177 the walk to Oro stopped 51.5 m short.
 */
async function walkSure(page, target, radius, maxS, K = null) {
  const tries = [];
  let w = null;
  for (let i = 0; i < 3; i++) {
    if (K && (await page.evaluate(where)).hp < 50) await SH.drink(page, K, 92);
    w = i === 1 ? await walkRoad(page, target, radius, maxS) : await walkPath(page, target, radius, maxS);
    tries.push({ ok: w.ok, why: w.why ?? null, s: w.s ?? null });
    if (w.ok || w.why === 'died' || /left play/.test(w.why || '')) break;
  }
  return { ...w, tries };
}

async function shot(page, name) {
  try {
    await page.evaluate(() => { if (window.__hitch) window.__hitch.pause++; });
    const buf = await page.screenshot({ type: 'png' });
    await page.evaluate(() => { if (window.__hitch) { window.__hitch.pause--; window.__hitch.skip = true; } });
    await sharp(buf).resize(1600, 900, { fit: 'fill' }).jpeg({ quality: 82 }).toFile(path.join(runDir, `${name}.jpg`));
    return `${name}.jpg`;
  } catch { return null; }
}

/** Presented-frame intervals while playing with the loading sheet closed (TECH 9.1's hitch lines); screenshots apart. */
function installHitch() {
  // (M2 exit, area E) `ms` the seconds in play, `long` each frame over 33 ms: its rAF time, epoch ms, length and the beat the
  // runner was driving (window.__hitchBeat, set as each beat's drive begins)
  const H = (window.__hitch = { n: 0, ms: 0, max: 0, over33: 0, over50: 0, pause: 0, skip: false, last: 0, was: false, marks: [], long: [] });
  window.__hitchMark = (tag) => H.marks.push({ tag, n: H.n, over33: H.over33, over50: H.over50, max: H.max });
  // (M3 fix wave, HR8 "never under 25") her hp on every presented frame in play, not only at the beats: the leg's lowest
  // and when, the lowest since the beat before (`beatMin`, reset by the runner as each beat's drive begins), frames under 25
  const HP = (window.__hp = { n: 0, min: Infinity, minT: null, beatMin: Infinity, under25: 0, t0: performance.now() });
  const tick = (t) => {
    const C = window.__CTX__, L = document.getElementById('loading'), sheet = !!L && !L.classList.contains('hidden');
    const playing = C?.state === 'playing' && !sheet;
    const hp = playing ? C.player?.health : null;
    if (typeof hp === 'number' && Number.isFinite(hp)) {
      HP.n++; if (hp < HP.min) { HP.min = hp; HP.minT = +((t - HP.t0) / 1000).toFixed(1); }
      if (hp < HP.beatMin) HP.beatMin = hp;
      if (hp < 25) HP.under25++;
    }
    if (playing && !H.at0) H.at0 = Date.now();
    if (H.last && playing && H.was) {
      const d = t - H.last;
      // (R-M4-16) the parts inside her update that took the time (tools/gates/systems/frame-cause.mjs installParts) and the
      // change in the JS heap, kept with each frame over 33 ms so its cause can be named
      const slow = d > 33.4 && !H.pause && !H.skip;
      const parts = window.__fc ? window.__fc.take(slow) : null;
      const heap = performance.memory?.usedJSHeapSize ?? 0, heapD = H.heap ? Math.round((heap - H.heap) / 1e5) / 10 : null;
      if (H.pause || H.skip) { if (!H.pause) H.skip = false; } else { H.n++; H.ms += d; if (d > H.max) H.max = d; if (d > 33.4) { H.over33++; if (H.long.length < 200) H.long.push({ t: +(t / 1000).toFixed(2), at: Date.now(), ms: +d.toFixed(1), beat: window.__hitchBeat ?? null, parts, heapD }); } if (d > 50) H.over50++; }
      H.heap = heap;
    } else { if (window.__fc) window.__fc.take(false); H.heap = performance.memory?.usedJSHeapSize ?? 0; }
    H.was = playing; H.last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const qidOf = (leg) => (leg === 2 ? SCAR_ID : TRUE_GROUND_ID);

async function waitReached(page, qid, beat, ms) {
  const t0 = Date.now();
  for (;;) {
    const ok = await page.evaluate((q, b) => !!window.__CTX__.quests?.[q]?.report?.().reached?.includes(b), qid, beat);
    if (ok) return { ok: true, s: +((Date.now() - t0) / 1000).toFixed(1) };
    if (Date.now() - t0 > ms) return { ok: false, s: +((Date.now() - t0) / 1000).toFixed(1) };
    await sleep(200);
  }
}

/** in-page: steer the look (camYaw / camPitch, what the mouse writes) until the camera's own ray is on (x, y, z). As slice-hour's. */
async function aimPoint(x, y, z, tolDeg = 0.35) {
  const C = window.__CTX__, p = C.player, cam = C.camera;
  const V = cam.position.constructor;
  const dir = new V(), pos = new V();
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const read = () => {
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    const tx = x - pos.x, ty = y - pos.y, tz = z - pos.z, L = Math.hypot(tx, ty, tz) || 1;
    const yT = Math.atan2(-tx, -tz), yC = Math.atan2(-dir.x, -dir.z);
    const pT = Math.asin(ty / L), pC = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    return { dy: wrap(yT - yC), dp: pT - pC, err: Math.hypot(wrap(yT - yC) * Math.cos(pT), pT - pC) * 180 / Math.PI, L };
  };
  let r = read();
  for (let i = 0; i < 12 && r.err > tolDeg; i++) {
    p.camYaw += r.dy;
    p.camPitch -= r.dp;
    await raf(); await raf();
    const r2 = read();
    if (Math.abs(r2.dp) > Math.abs(r.dp) * 1.5 && Math.abs(r.dp) > 0.01) { p.camPitch += 2 * r.dp; await raf(); await raf(); }
    r = read();
  }
  return { err: +r.err.toFixed(2), dist: +r.L.toFixed(1) };
}

/**
 * THE HERD BEAT: walk (no sprint) to the lee side of the nearest Tiller from the terrace Plumb, 3 m behind its hull on
 * the line from the Plumb, and keep to it as it walks, until "The Scar" reaches 'herd' or the time is up.
 */
async function driveLee(page, maxS) {
  const t0 = Date.now(), tries = [];
  for (;;) {
    if (await page.evaluate(() => !!window.__CTX__.quests?.['the-scar']?.report?.().reached?.includes('herd'))) return { ok: true, s: +((Date.now() - t0) / 1000).toFixed(1), tries: tries.length, last: tries.at(-1) ?? null };
    if ((Date.now() - t0) / 1000 > maxS) return { ok: false, why: 'no lee reached in time', s: maxS, tries: tries.length, last: tries.at(-1) ?? null };
    const pt = await page.evaluate(() => {
      const C = window.__CTX__, P = C.player.position, H = C.systemsGame?.hour;
      const live = (k) => (C.machines?.list || []).filter((m) => m && m.alive !== false && !m._disposed && m.kind === k);
      const T = H?.sys?.A?.terrace;
      const plumb = live('plumb').filter((m) => T && Math.hypot(m.position.x - T.x, m.position.z - T.z) < 40)[0];
      if (!plumb) return { why: 'no terrace Plumb' };
      // (wave 4) a lee point OFF ITS LINE: at f2a7b10 she stood 3.2 m behind the nearest hull on the Plumb's ray, in the
      // Tiller's own path, and it felled her (run 20261119T175300Z-f2a7b10-systems-w4-leg2, the card: "Stand off its line").
      // Each hull's lee point is scored by its walk from her plus a heavy cost when the point lies ahead of that hull
      // within 3 m of its heading line; the point is 3.6 m behind the hull's centre on the ray from the lamp
      let best = null;
      for (const tl of live('tiller')) {
        const dx = tl.position.x - plumb.position.x, dz = tl.position.z - plumb.position.z, L = Math.hypot(dx, dz) || 1;
        const x = tl.position.x + dx / L * 3.6, z = tl.position.z + dz / L * 3.6;
        const h = tl.sc?.heading ?? tl.heading ?? tl.rotation?.y ?? 0, fx = Math.sin(h), fz = Math.cos(h);
        const ahead = (x - tl.position.x) * fx + (z - tl.position.z) * fz, lat = Math.abs((x - tl.position.x) * fz - (z - tl.position.z) * fx);
        const inLine = ahead > -1 && lat < 3.0;
        const score = Math.hypot(x - P.x, z - P.z) + (inLine ? 200 : 0);
        if (!best || score < best.score) best = { x, z, score, inLine, d: +Math.hypot(tl.position.x - P.x, tl.position.z - P.z).toFixed(1) };
      }
      if (!best) return { why: 'no Tiller' };
      return { x: best.x, z: best.z, d: best.d, inLine: best.inLine, lee: H.lastLee };
    });
    tries.push(pt);
    if (!pt.x) { await sleep(500); continue; }
    const st = await page.evaluate(where);
    if (st.dead) return { ok: false, why: 'died', s: +((Date.now() - t0) / 1000).toFixed(1), tries: tries.length, last: pt };
    if (st.hp < 50) await SH.drink(page, SH.keys(page), 90);
    if (pt.inLine) { await sleep(400); continue; }   // every hull's lee lies in its own path now: wait for one to turn
    if (Math.hypot(pt.x - (await page.evaluate(where)).x, pt.z - (await page.evaluate(where)).z) > 25) await walkPath(page, pt, 4, 30);
    else await walkTo(page, pt, 1.2, 4, { sprint: false });
    await sleep(300);
  }
}

/**
 * THE RE-SURVEY BY INPUT: onto Benchmark 1's pad, V (the Alidade), then for each of the three marks the look steered onto
 * its plate and T pressed, held there ~5 s; the last mark held until the arc closes. Reports the rule's own numbers.
 */
async function driveResurvey(page) {
  const pad = await page.evaluate(() => window.__CTX__.systemsGame?.A?.b1 ?? null);
  if (!pad) return { ok: false, why: 'no pad' };
  const onPad = await walkTo(page, pad, 1.0, 20, { sprint: false });
  await sleep(600);
  // (wave 4) a full staff before the hold: the three Pegs that come to look hit her through it (350540a leg 3: 72 -> 0 hp
  // at 13.7 s of the arc, run 20261119T175642Z-350540a-systems-w4-leg3c); she drinks again under 40 during it
  const K = SH.keys(page);
  const drinks = [];
  // (M2 fix wave) she does not fight them first: the hold is the beat, the lookers come and take turns at her
  // (src/game/resurvey/live.js TURNS). At fa45e47 putting their lamps out from the pad first cost 21 hp before the hold
  // began (72 -> 51) and they hammered her blind through it (51 -> 34)
  const lookers = null;
  const d0 = await SH.drink(page, K, 98); if (d0) drinks.push(d0);
  const lowDrink = async () => { const h = (await page.evaluate(where)).hp; if (h < 40) { const d = await SH.drink(page, K, 85, 3000); if (d) drinks.push(d); if (!(await page.evaluate(() => !!window.__CTX__.sighting?.on))) { await page.keyboard.press('KeyV'); await sleep(700); } } };
  const on = await page.evaluate(() => !!window.__CTX__.sighting?.on);
  if (!on) { await page.keyboard.press('KeyV'); await sleep(900); }
  // (seal round) knocked off the pad, she steps back on and raises the Alidade again, as a player would. At 963d893
  // chained run 1 a Peg's swarm-rush pushed her off the pad 12.4 s into the hold (the arc's one 'offPad' pause); she
  // stayed off, the arc stopped at 12.66 of 15 s and the re-survey never closed (leg 3: 1 of 6)
  const backs = [];
  const backOnPad = async () => {
    const q = await page.evaluate(() => { const R = window.__CTX__.systemsGame?.hour?.resurvey, P = window.__CTX__.player.position; return R?.at && R?.cfg ? { d: Math.hypot(P.x - R.at.x, P.z - R.at.z), r: R.cfg.padR, up: !!window.__CTX__.sighting?.on } : null; });
    if (q && q.d > q.r - 0.3) {
      if (q.up) { await page.keyboard.press('KeyV'); await sleep(300); }
      const w = await walkTo(page, pad, 0.8, 6, { sprint: false });
      backs.push({ d: +q.d.toFixed(2), ok: w.ok, hp: (await page.evaluate(where)).hp });
      await page.keyboard.press('KeyV'); await sleep(700);
      return true;
    }
    if (q && !q.up) { await page.keyboard.press('KeyV'); await sleep(700); return true; }
    return false;
  };
  const marks = await page.evaluate(() => (window.__CTX__.systemsGame?.hour?.resurvey?.R?.marks || []).map((m) => ({ id: m.id, x: m.x, y: m.y1 - 0.3, z: m.z })));
  if (!marks.length) return { ok: false, why: 'the re-survey is not armed', onPad };
  const log = [];
  const t0 = Date.now();
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const a = await page.evaluate(aimPoint, m.x, m.y, m.z, 0.3);
    await sleep(150);
    await page.keyboard.press('KeyT');
    await sleep(150);
    const holdMs = i < marks.length - 1 ? 5200 : 9000;
    const th = Date.now();
    while (Date.now() - th < holdMs) {
      await page.evaluate(aimPoint, m.x, m.y, m.z, 0.5);
      const r = await page.evaluate(() => window.__CTX__.systemsGame.hour.resurvey.report());
      if (r.done) break;
      if (await backOnPad()) continue;
      if (!r.bearings.find((b) => b.id === m.id)) { await page.keyboard.press('KeyT'); }
      await lowDrink();
      await sleep(250);
    }
    const r = await page.evaluate(() => window.__CTX__.systemsGame.hour.resurvey.report());
    log.push({ mark: m.id, aimErr: a.err, arc: r.arc, taken: r.taken, err: r.err, hp: (await page.evaluate(where)).hp });
    if (r.done) break;
  }
  // hold the last mark until the arc is full (up to 15 s more: a step back onto the pad takes some of it)
  const last = marks.at(-1);
  for (let k = 0; k < 60; k++) {
    const r = await page.evaluate(() => window.__CTX__.systemsGame.hour.resurvey.report());
    if (r.done) break;
    await backOnPad();
    await lowDrink();
    await page.evaluate(aimPoint, last.x, last.y, last.z, 0.5);
    await sleep(250);
  }
  const rep = await page.evaluate(() => window.__CTX__.systemsGame.hour.resurvey.report());
  return { ok: !!rep.done, onPad, wallS: +((Date.now() - t0) / 1000).toFixed(1), log, report: rep, drinks, lookers, backs };
}


/* ------------------------------------------------------------------ wave 4: the rest of the hour, by input */

const scarNow = () => window.__CTX__.quests?.['the-scar']?.current?.()?.id ?? (window.__CTX__.quests?.['the-scar']?.done ? 'done' : null);
const tgNow = () => window.__CTX__.quests?.['true-ground']?.current?.()?.id ?? (window.__CTX__.quests?.['true-ground']?.done ? 'done' : null);

/**
 * THE SECOND PLUMB, AS A CAREFUL PLAYER TOPPLES IT (M2 fix wave). At fa45e47 leg 2 died at 'plumb-2' in all three exit
 * runs (97-106 hp: Plumb 42-75, Tiller 64, Peg 22) and fired 0-1 arrows: from the herd's lee she walked round the terrace
 * to its far side (75 deg, 26 m), in the open 20 m from the Plumb and across the herd's file, and was felled on the way.
 * Now: out of the herd's way first (12 m from every hull, off every hull's bearing: tiller-herd.js BEARING), then the
 * slice's own topple (the vial from 10-15 m, a drink under 55, out to 14 m when it closes) from stands that are off the
 * herd's bearing and 12 m from its hulls, walked to on a line that keeps 8 m from them (window.__standPts, the stands
 * slice-hour.mjs fight() takes when a caller gives them). The terrace Plumb reads her before it strikes (src/game/hour.js
 * TERRACE).
 */
const herdSafeSrc = () => {
  // in-page: is (x, z) clear of the herd? 12 m from every hull and off each hull's bearing strip (lat 4 m, -6 .. 40 m ahead)
  window.__herdSafe = (x, z, near = 12, lat = 4) => {
    const C = window.__CTX__;
    for (const m of C.machines?.list || []) {
      if (!m || m.kind !== 'tiller' || m.alive === false || m._disposed) continue;
      const dx = x - m.position.x, dz = z - m.position.z;
      if (Math.hypot(dx, dz) < near) return false;
      const h = m.sc?.heading ?? m.heading ?? 0, fx = Math.sin(h), fz = Math.cos(h);
      const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (along > -6 && along < 40 && side < lat) return false;
    }
    return true;
  };
  // (M2 fix wave 2) the first 5 m of a walk are hers to leave the hull she stands by: at 02f7125 the chained topple began
  // in a hull's lee 3.6 m behind it, every line's first sample (her own place) failed the 8 m clearance, and three scans
  // of 144 stands found none
  window.__herdSafeLine = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az) || 1;
    for (let k = 1; k <= 10; k++) { const u = k / 10; if (u * L < 5) continue; if (!window.__herdSafe(ax + (bx - ax) * u, az + (bz - az) * u, 8, 3)) return false; }
    return true;
  };
  window.__standPts = (ti) => {
    const C = window.__CTX__, P = C.player.position, t = C.machines.list[ti];
    if (!t) return [];
    const out = [];
    for (let deg = 0; deg < 360; deg += 10) for (const d of [10.5, 12, 13.5, 15]) {
      const a = deg * Math.PI / 180, x = t.position.x + Math.sin(a) * d, z = t.position.z + Math.cos(a) * d;
      if (window.__herdSafe(x, z) && window.__herdSafeLine(P.x, P.z, x, z)) out.push({ x, z, tag: deg });
    }
    window.__standLog = (window.__standLog || []).concat([{ n: out.length, from: { x: +P.x.toFixed(1), z: +P.z.toFixed(1) } }]).slice(-8);
    return out;
  };
  window.__standOnly = true;
  // (M3 fix wave) THE WAY OUT AROUND THE HERD. At 8f7ecb6 (main) and 8a41c04 (head), 1 chained run in 5 each, a Tiller
  // turned on her at 15-16 m and the threat branch walked her to its 'beyond the leash' point (96 m, -20 deg) along the
  // nav grid's own shortest line, which ran through the herd: drum shoves at 4.3-4.4 m, 86-90 hp from Tillers, dead at
  // 'plumb-2' with the end point itself clear. Now the way is planned clear of the herd, not only its end: one Dijkstra
  // over the game's 2 m nav grid (ctx.nav.cost, read only) from where she stands, every step dearer near a live Tiller
  // (all but shut within 7 m of a calm one and 10 m of one alert or attacking, except her own first 6 m; dearer out to
  // 18 / 26 m; a little dearer on a calm hull's bearing strip), a little dearer near a live Plumb. `targets` [{x, z,
  // clear?}]: the cheapest reachable one (a target not `clear` pays 150 more) and its way as points about 6 m apart, with
  // the closest the way passes to a Tiller as the herd stands now (`minTiller`, past her first 6 m).
  window.__herdPlan = (targets, { margin = 40 } = {}) => {
    const C = window.__CTX__, NV = C.nav, P = C.player.position;
    if (!NV?.ready || !NV.cost || !targets?.length) return null;
    const N = NV.N, CELL = NV.cell, O = NV.origin, cost = NV.cost;
    const live = (C.machines?.list || []).filter((m) => m && m.alive !== false && !m._disposed && m.position);
    const tl = live.filter((m) => m.kind === 'tiller').map((m) => {
      const h = m.sc?.heading ?? m.heading ?? 0;
      return { x: m.position.x, z: m.position.z, hot: m.state === 'alert' || m.state === 'attack', fx: Math.sin(h), fz: Math.cos(h) };
    });
    const pl = live.filter((m) => m.kind === 'plumb').map((m) => ({ x: m.position.x, z: m.position.z }));
    let x0 = P.x, x1 = P.x, z0 = P.z, z1 = P.z;
    for (const t of targets) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
    // room to go round: the box also takes in every Tiller near it, 30 m about each (then the margin)
    for (const t of tl) if (t.x > x0 - 40 && t.x < x1 + 40 && t.z > z0 - 40 && t.z < z1 + 40) { x0 = Math.min(x0, t.x - 30); x1 = Math.max(x1, t.x + 30); z0 = Math.min(z0, t.z - 30); z1 = Math.max(z1, t.z + 30); }
    const ix0 = Math.max(0, Math.floor((x0 - margin - O) / CELL)), ix1 = Math.min(N - 1, Math.ceil((x1 + margin - O) / CELL));
    const iz0 = Math.max(0, Math.floor((z0 - margin - O) / CELL)), iz1 = Math.min(N - 1, Math.ceil((z1 + margin - O) / CELL));
    const W = ix1 - ix0 + 1, H = iz1 - iz0 + 1, n = W * H;
    if (W < 2 || H < 2) return null;
    const wx = (k) => O + (ix0 + (k % W)) * CELL, wz = (k) => O + (iz0 + ((k / W) | 0)) * CELL;
    const open = new Uint8Array(n), step = new Float32Array(n), clearM = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const c = cost[(iz0 + ((k / W) | 0)) * N + ix0 + (k % W)];
      if (!c) continue;
      open[k] = 1;
      const x = wx(k), z = wz(k), mine = Math.hypot(x - P.x, z - P.z) <= 6;
      let s = 0.6 + c * 0.055, near = Infinity;
      for (const t of tl) {
        const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
        if (d < near) near = d;
        const R = t.hot ? 26 : 18, shut = t.hot ? 10 : 7;
        if (d < R) s += 30 * (1 - d / R) ** 2;
        if (d < shut && !mine) s += 400;
        if (!t.hot) { const along = dx * t.fx + dz * t.fz, side = Math.abs(dx * t.fz - dz * t.fx); if (along > -6 && along < 30 && side < 5) s += 4; }
      }
      for (const q of pl) { const d = Math.hypot(x - q.x, z - q.z); if (d < 20) s += 6 * (1 - d / 20) ** 2; }
      step[k] = s; clearM[k] = mine ? Infinity : near;
    }
    const cellOf = (x, z) => {
      const cx = Math.round((x - O) / CELL) - ix0, cz = Math.round((z - O) / CELL) - iz0;
      for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const ax = cx + dx, az = cz + dz;
        if (ax < 0 || az < 0 || ax >= W || az >= H) continue;
        if (open[az * W + ax]) return az * W + ax;
      }
      return -1;
    };
    const start = cellOf(P.x, P.z);
    if (start < 0) return null;
    const g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    // a binary min-heap of (g, cell)
    const hs = [], hc = [];
    const push = (s, c) => { let i = hs.length; hs.push(s); hc.push(c); while (i > 0) { const p = (i - 1) >> 1; if (hs[p] <= s) break; hs[i] = hs[p]; hc[i] = hc[p]; i = p; } hs[i] = s; hc[i] = c; };
    const pop = () => {
      const c = hc[0], ls = hs.pop(), lc = hc.pop();
      if (hs.length) { let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i, ms = ls; if (a < hs.length && hs[a] < ms) { m = a; ms = hs[a]; } if (b < hs.length && hs[b] < ms) { m = b; ms = hs[b]; } if (m === i) break; hs[i] = hs[m]; hc[i] = hc[m]; i = m; } hs[i] = ls; hc[i] = lc; }
      return c;
    };
    const tc = targets.map((t) => cellOf(t.x, t.z));
    let left = new Set(tc.filter((c) => c >= 0)).size;
    g[start] = 0; push(0, start);
    const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
    while (hs.length && left > 0) {
      const cur = pop();
      if (done[cur]) continue;
      done[cur] = 1;
      if (tc.includes(cur)) left -= 1;
      const cx = cur % W, cz = (cur / W) | 0;
      for (let d = 0; d < 8; d++) {
        const nx = cx + DX[d], nz = cz + DZ[d];
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const ni = nz * W + nx;
        if (!open[ni] || done[ni]) continue;
        if (d >= 4 && (!open[cz * W + nx] || !open[nz * W + cx])) continue;   // no corner cut past a shut cell
        const ng = g[cur] + DC[d] * CELL * step[ni];
        if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; push(ng, ni); }
      }
    }
    let bi = -1, bs = Infinity;
    targets.forEach((t, i) => { const c = tc[i]; if (c < 0 || !Number.isFinite(g[c])) return; const s = g[c] + (t.clear === false ? 150 : 0); if (s < bs) { bs = s; bi = i; } });
    if (bi < 0) return { i: -1, pts: null, of: targets.length };
    const cells = [];
    for (let c = tc[bi]; c !== -1; c = from[c]) cells.push(c);
    cells.reverse();
    let minTiller = Infinity, len = 0;
    const pts = [];
    for (let j = 1; j < cells.length; j++) {
      minTiller = Math.min(minTiller, clearM[cells[j]]);
      len += Math.hypot(wx(cells[j]) - wx(cells[j - 1]), wz(cells[j]) - wz(cells[j - 1]));
      if (j % 3 === 0 && j < cells.length - 1) pts.push({ x: wx(cells[j]), z: wz(cells[j]) });
    }
    const T = targets[bi];
    pts.push(NV.blockedAt?.(T.x, T.z) ? { x: wx(tc[bi]), z: wz(tc[bi]) } : { x: T.x, z: T.z });
    return { i: bi, g: +g[tc[bi]].toFixed(1), pts, len: +len.toFixed(1), minTiller: Number.isFinite(minTiller) ? +minTiller.toFixed(1) : null, of: targets.length };
  };
};

/**
 * (M3 fix wave) The walk out to a place the topple waits at, along window.__herdPlan's way round the herd (herdSafeSrc),
 * planned again every ~0.6 s as the herd moves, sprinting; a drink under 40 hp (8 s apart). Logs how close a Tiller came.
 */
async function walkClear(page, K, target, radius, maxS = 40) {
  const t0 = Date.now();
  const out = { plans: 0, nearest: Infinity, hpMin: Infinity, drinks: 0, hops: 0, planned: null };
  let best = Infinity, bestAt = Date.now(), drankAt = 0;
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  const done = (r) => ({ ...r, ...out, nearest: Number.isFinite(out.nearest) ? +out.nearest.toFixed(1) : null, s: +((Date.now() - t0) / 1000).toFixed(1) });
  try {
    for (let k = 0; ; k++) {
      const s = await page.evaluate((tx, tz, replan) => {
        const C = window.__CTX__, p = C.player, P = p.position, dc = document.querySelector('.mn-death.show');
        let plan = null;
        if (replan || !window.__escWay) {
          plan = window.__herdPlan?.([{ x: tx, z: tz }]) ?? null;
          window.__escWay = plan?.pts ? plan.pts.slice() : [{ x: tx, z: tz }];
        }
        const way = window.__escWay;
        while (way.length > 1 && Math.hypot(way[0].x - P.x, way[0].z - P.z) < 2.5) way.shift();
        const aim = way[0];
        p.camYaw = Math.atan2(-(aim.x - P.x), -(aim.z - P.z));
        let near = Infinity;
        for (const m of C.machines?.list || []) if (m && m.kind === 'tiller' && m.alive !== false && !m._disposed) near = Math.min(near, Math.hypot(m.position.x - P.x, m.position.z - P.z));
        return { state: C.state, dead: !!dc, hp: Math.round(p.health ?? 0), x: P.x, z: P.z, d: Math.hypot(tx - P.x, tz - P.z), near, plan: plan ? { g: plan.g, len: plan.len, minTiller: plan.minTiller } : null };
      }, target.x, target.z, k % 4 === 0);
      if (s.plan) { out.plans++; out.planned ??= s.plan; }
      out.nearest = Math.min(out.nearest, s.near);
      out.hpMin = Math.min(out.hpMin, s.hp);
      if (s.dead || s.state === 'dead' || s.state === 'death-menu') return done({ ok: false, why: 'died' });
      if (s.state !== 'playing') return done({ ok: false, why: `left play (state ${s.state})` });
      if (s.d <= radius) return done({ ok: true, d: +s.d.toFixed(1) });
      if (s.d < best - 0.5) { best = s.d; bestAt = Date.now(); }
      if (Date.now() - bestAt > 4000) {
        await page.keyboard.down('Space'); await sleep(90); await page.keyboard.up('Space'); out.hops++; bestAt = Date.now();
        if (out.hops > 10) return done({ ok: false, why: `stuck ${s.d.toFixed(1)} m short` });
      }
      if ((Date.now() - t0) / 1000 > maxS) return done({ ok: false, why: `timed out ${s.d.toFixed(1)} m short` });
      if (K && s.hp < 40 && Date.now() - drankAt > 8000) { drankAt = Date.now(); if (await SH.drink(page, K, 80, 2500)) out.drinks++; }
      await sleep(150);
    }
  } finally {
    await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
    await page.evaluate(() => { window.__escWay = undefined; }).catch(() => {});
  }
}

/**
 * (M3 fix wave) OUT OF THE SIGHTLINE, AS A CAREFUL PLAYER STEPS OUT OF IT. At a72b3d9 chained run 2 the terrace Plumb's
 * Sightline (plumb.js: 5 hp, 24 m, a 6 deg beam, cooldown 5 s, a 0.7 s windup that tracks her and flashes its eye)
 * hit her 21 times in 21 tries while she stood 10.7-13.4 m off shooting its vial; hp fell to 20 (HR8 needs 25). It is a
 * hitscan beam (attacks.js volley -> machine.damagePlayer): a wall does not stop it, but a roll does. So, while the
 * topple runs, the runner watches every live Plumb within 26 m; when one's Sightline windup has under 0.29 s to go she
 * rolls (ControlLeft, the game's dodge key). Its i-frames (player.js IFRAME_IN 0.12 .. IFRAME_OUT 0.40 s into the roll)
 * then cover the strike, and the roll takes her sideways out of the 6 deg beam as well. Aiming or standing, the roll goes
 * to a side (A or D, the two taken in turn, so she stays near her stand) where the ground is open, level and clear of
 * the herd; failing both, back (S); walking (W held), it goes the way she walks. Logs each windup: when she rolled,
 * whether the beam met her (`hit`), whether the i-frames took it (`evaded`), and the hp it cost.
 */
function sightlineDodger(page) {
  const out = { windups: 0, rolls: 0, late: 0, keys: {}, log: [] };
  let on = true, side = 1;
  const pressed = new Set();
  const loop = (async () => {
    await page.evaluate(() => {
      const C = window.__CTX__;
      window.__sl = { n: 0, res: {} };
      if (window.__slHooked) return;
      window.__slHooked = true;
      const rec = (m) => { const a = m?._attack; return a && a.__sid ? window.__sl.res[a.__sid] ||= { hit: false, evaded: false, dmg: 0 } : null; };
      C.events.on('machine-attack-phase', (e) => { if (e?.phase === 'end') { const r = rec(e.machine); if (r) r.hit = !!e.hit; } });
      C.events.on('player-evaded', (e) => { const r = rec(e?.from); if (r) r.evaded = true; });
      C.events.on('player-damage', (e) => { const r = rec(e?.from); if (r) r.dmg = Math.round(e?.amount ?? 0); });
    });
    while (on) {
      const s = await page.evaluate(() => {
        const C = window.__CTX__, p = C.player, P = p?.position;
        if (!P || C.state !== 'playing') return null;
        let best = null;
        // (M4 w0g fix) the Tillers' blows too: at 2c556429 the chained leg 2 died at plumb-2 to 10 Tiller blows (herd
        // trample, drum shove, hopper burst at 3.3-5.1 m) with 0 rolls: this dodger watched only the Plumb's Sightline.
        // How far each Tiller blow reaches, with its dash or charge (tiller.js): a windup within it is rolled from.
        const TILLER_R = { 'hopper-burst': 6.7, 'drum-shove': 9.9, 'herd-trample': 12, 'auger-jab': 6 };
        for (const m of C.machines?.list || []) {
          if (!m || m.alive === false || m._disposed) continue;
          const a = m._attack;
          if (!a || a.phase !== 'windup') continue;
          const reach = m.kind === 'plumb' && a.kind === 'sightline' ? 26 : m.kind === 'tiller' ? TILLER_R[a.kind] : null;
          if (!reach) continue;
          const d = Math.hypot(m.position.x - P.x, m.position.z - P.z);
          if (d > reach) continue;
          a.__sid ||= ++window.__sl.n;
          const left = (a.windup ?? 0.7) - (a.t ?? 0);
          if (!best || left < best.left) best = { sid: a.__sid, kind: m.kind, atk: a.kind, left, d, mx: m.position.x, mz: m.position.z };
        }
        // what the dodger last saw, for the blow record (window.__dmg): why a blow was not rolled from
        window.__dodgeWatch = best ? { t: +(performance.now() / 1000).toFixed(2), sid: best.sid, atk: best.atk, left: +best.left.toFixed(2), d: +best.d.toFixed(1) } : window.__dodgeWatch ?? null;
        if (!best) return { none: true };
        const ts = Math.max(0.05, C.engine?.timeScale ?? 1);
        const keys = C.input?.isDown ? { w: C.input.isDown('KeyW') } : { w: false };
        // where each roll would take her (3.4 m, player.js DODGE_DIST): A and D off the look, S back along it
        const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
        const T = C.terrain, h0 = T?.getHeight?.(P.x, P.z) ?? 0;
        const okAt = (dx, dz) => {
          const x = P.x + dx * 3.4, z = P.z + dz * 3.4;
          for (const u of [0.5, 1]) { const qx = P.x + dx * 3.4 * u, qz = P.z + dz * 3.4 * u; if (C.nav?.blockedAt?.(qx, qz)) return false; }
          const h = T?.getHeight?.(x, z);
          if (h == null || Math.abs(h - h0) > 1.0 || h < 0.2) return false;
          if (window.__herdSafe && !window.__herdSafe(x, z, 8, 3)) return false;
          const away = Math.hypot(x - best.mx, z - best.mz);
          // a Tiller: the roll must take her farther off it (by 1.5 m at least); the answer is how far off she lands
          return best.kind === 'tiller' ? (away >= best.d + 1.5 ? away : false) : away >= 6;
        };
        const open = { KeyD: okAt(-fz, fx), KeyA: okAt(fz, -fx), KeyS: okAt(-fx, -fz), ...(best.kind === 'tiller' ? { KeyW: okAt(fx, fz) } : {}) };
        return { ...best, ts, walking: keys.w, open, dodging: !!p.dodging, aiming: !!p.aiming };
      }).catch(() => null);
      if (!on) break;
      if (!s || s.none) { await sleep(50); continue; }
      if (!pressed.has(s.sid)) {
        if (s.left > 0.29) { await sleep(Math.max(8, Math.min(60, ((s.left - 0.29) / s.ts) * 1000 - 12))); continue; }
        pressed.add(s.sid);
        out.windups++;
        const e = { sid: s.sid, atk: s.atk, left: +s.left.toFixed(2), d: +s.d.toFixed(1), aiming: s.aiming, key: null, rolled: false };
        if (s.left < 0.1) { out.late++; e.late = true; }
        else if (s.dodging) e.why = 'already rolling';
        else {
          let key = null;
          if (s.kind === 'tiller') {
            // off a Tiller: the open way that lands her farthest from it (walking too: W alone may roll her into it)
            let far = 0;
            // (walking, W is held by the walk: only a side key turns the roll; S would cancel W)
            for (const [k, v] of Object.entries(s.open)) if (v && v > far && (!s.walking || k === 'KeyA' || k === 'KeyD')) { far = v; key = k; }
          } else if (!s.walking) {
            const pref = side > 0 ? ['KeyD', 'KeyA'] : ['KeyA', 'KeyD'];
            key = pref.find((k) => s.open[k]) ?? (s.open.KeyS ? 'KeyS' : null);
            if (key === 'KeyD' || key === 'KeyA') side = -side;
          }
          if (!key && s.kind === 'tiller') e.why = 'no open way off it: rolled where she faced';
          try {
            if (key) await page.keyboard.down(key);
            await page.keyboard.down('ControlLeft'); await sleep(45); await page.keyboard.up('ControlLeft');
            if (key) { await sleep(260); await page.keyboard.up(key); }
          } catch { /* the page closed */ }
          e.key = key; e.rolled = true; out.rolls++;
          out.keys[key ?? 'none'] = (out.keys[key ?? 'none'] || 0) + 1;
        }
        out.log.push(e);
      } else await sleep(30);
    }
  })();
  return {
    stop: async () => {
      on = false;
      await loop.catch(() => {});
      const res = await page.evaluate(() => (window.__sl ? window.__sl.res : {})).catch(() => ({}));
      for (const e of out.log) { const r = res[e.sid]; if (r) Object.assign(e, { hit: r.hit, evaded: r.evaded, hp: r.hit && !r.evaded ? r.dmg : 0 }); }
      const L = out.log;
      const byAtk = {};
      for (const e of L) { const q = byAtk[e.atk ?? 'sightline'] ||= { windups: 0, rolls: 0, late: 0, landed: 0 }; q.windups++; if (e.rolled) q.rolls++; if (e.late) q.late++; if (e.hit && !e.evaded) q.landed++; }
      return { windups: out.windups, rolls: out.rolls, late: out.late, keys: out.keys, beamMet: L.filter((e) => e.hit).length, evaded: L.filter((e) => e.evaded).length,
        landed: L.filter((e) => e.hit && !e.evaded).length, missed: L.filter((e) => e.hit === false).length, byAtk, log: L.slice(-40) };
    },
  };
}

/** (M3 fix wave) the topple breaks off for a rest under this hp with less than a drink (25) in the gourd (was 35). */
const BREAK_HP = 45;

/**
 * (M3 wave 4) BACK TO THE TERRACE AFTER A REST, as a player walks back to the fight she left. At e1433ad8 exit run 2,
 * run 1, the Tillers took her to 44 hp with a dry gourd; she rested at her cistern's Brazier (about 262 m from the
 * terrace) and then fight() looked for a Plumb within 220 m of HER for 500 s ("no live plumb within 220 m", 1308
 * times) and never walked back; the leg hit its 720 s cap. Now, after the rest, she walks to a place 70-90 m from the
 * terrace Plumb (or the terrace, if none stands) on her own side of it, at least 30 m from every Tiller hull, along
 * window.__herdPlan's way round the herd (walkClear), the nav grid's walk (walkSure) if that stalls; the topple then
 * goes on from there (the Plumb well inside fight()'s 220 m).
 */
async function backToTerrace(page, K, maxS = 120) {
  const t0 = Date.now();
  const tgt = await page.evaluate(() => {
    const C = window.__CTX__, P = C.player.position, A = C.systemsGame?.hour?.sys?.A?.terrace;
    if (!A) return null;
    const pl = (C.machines?.list || []).filter((m) => m && m.kind === 'plumb' && m.alive !== false && !m._disposed && m.position && Math.hypot(m.position.x - A.x, m.position.z - A.z) < 60)[0];
    const c = pl ? pl.position : A;
    const base = Math.atan2(P.x - c.x, P.z - c.z);
    let best = null;
    for (const d of [70, 80, 90]) for (const off of [0, 15, -15, 30, -30, 45, -45]) {
      const a = base + off * Math.PI / 180, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      if (C.nav?.blockedAt?.(x, z)) continue;
      if (window.__herdSafe && !window.__herdSafe(x, z, 30)) continue;
      const score = Math.abs(off) + (d - 70) * 0.5;
      if (!best || score < best.score) best = { x, z, d, off, score };
    }
    return { plumb: !!pl, from: +Math.hypot(c.x - P.x, c.z - P.z).toFixed(1), stage: best };
  });
  if (!tgt) return { ok: false, why: 'no terrace in the hour' };
  if (!tgt.stage) return { ok: false, why: 'no open place 70-90 m from the terrace', ...tgt };
  if (tgt.from <= 110) return { ok: true, why: 'already near', ...tgt, s: 0 };
  let w = await walkClear(page, K, tgt.stage, 4, maxS);
  const out = { ...tgt, clear: { ok: w.ok, why: w.why ?? null, s: w.s ?? null, plans: w.plans ?? null, nearest: w.nearest ?? null, hpMin: Number.isFinite(w.hpMin) ? w.hpMin : null } };
  if (!w.ok && w.why !== 'died' && !/left play/.test(w.why || '')) {
    w = await walkSure(page, tgt.stage, 4, Math.max(20, maxS - (Date.now() - t0) / 1000), K);
    out.sure = { ok: w.ok, why: w.why ?? null, tries: w.tries };
  }
  const at = await page.evaluate(where);
  return { ...out, ok: !!w.ok, why: w.ok ? null : w.why ?? null, hp: at.hp, at: { x: +at.x.toFixed(1), z: +at.z.toFixed(1) }, s: +((Date.now() - t0) / 1000).toFixed(1) };
}

async function driveTopple(page, K, { maxS = 420 } = {}) {
  await page.evaluate(() => { window.__probeQuest = 'the-scar'; });
  await page.evaluate(herdSafeSrc);
  const out = { steps: [], waits: [], moves: [] };
  const dodger = sightlineDodger(page);
  let dodgeDone = null;
  const stopDodge = async () => (dodgeDone ??= dodger.stop());
  const t0 = Date.now(), T = () => +((Date.now() - t0) / 1000).toFixed(1);
  const shot0 = SH.shotLog().length;
  // out of the herd's way: the nearest point (rings of 6-26 m round her) clear of every hull and its bearing
  const away = () => page.evaluate(() => {
    const C = window.__CTX__, P = C.player.position;
    if (window.__herdSafe(P.x, P.z)) return null;
    let best = null;
    for (const r of [6, 10, 14, 20, 26]) for (let deg = 0; deg < 360; deg += 20) {
      const a = deg * Math.PI / 180, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r;
      if (C.nav?.blockedAt?.(x, z)) continue;
      if (!window.__herdSafe(x, z) || !window.__herdSafeLine(P.x, P.z, x, z)) continue;
      if (!best || r < best.r) best = { x, z, r };
    }
    return best;
  });
  // another place to wait: 20-26 m from the terrace Plumb on its side away from the herd's middle, clear of the herd
  const elsewhere = () => page.evaluate(() => {
    const C = window.__CTX__, P = C.player.position;
    const live = (k) => (C.machines?.list || []).filter((m) => m && m.alive !== false && !m._disposed && m.kind === k);
    const T = C.systemsGame?.hour?.sys?.A?.terrace;
    const pl = live('plumb').filter((m) => T && Math.hypot(m.position.x - T.x, m.position.z - T.z) < 60)[0];
    const herd = live('tiller');
    if (!pl || !herd.length) return null;
    const hx = herd.reduce((a, m) => a + m.position.x, 0) / herd.length, hz = herd.reduce((a, m) => a + m.position.z, 0) / herd.length;
    const base = Math.atan2(pl.position.x - hx, pl.position.z - hz);
    let best = null;
    for (const off of [0, 25, -25, 50, -50, 75, -75]) for (const d of [20, 23, 26]) {
      const a = base + off * Math.PI / 180, x = pl.position.x + Math.sin(a) * d, z = pl.position.z + Math.cos(a) * d;
      if (C.nav?.blockedAt?.(x, z) || !window.__herdSafe(x, z)) continue;
      const score = Math.abs(off) + Math.hypot(x - P.x, z - P.z) * 0.2;
      if (!best || score < best.score) best = { x, z, off, d, score };
    }
    return best;
  });
  try {
    const a0 = await away();
    if (a0) { const w = await walkTo(page, a0, 2, 12, { sprint: false }); out.steps.push({ away: { r: a0.r, ok: w.ok, why: w.why ?? null } }); }
    // (M3 fix wave) water kept for the fight: she drinks at the start only under 65 hp, and only to 85. At a72b3d9 chained
    // run 2 she came up at 78 hp with 47 in the gourd, drank to 98 (27 left), and the gourd was dry by the time the
    // Sightline had her at 30; the walk to the cistern then took her to 20
    if ((await page.evaluate(where)).hp < 65) out.drink = await SH.drink(page, K, 85);
    // THE HERD IN THE WAY (M2 fix wave 2): when no stand is clear of the herd she does not give up while she lives. She
    // waits for it to walk on (it walks its line up and back, tiller-herd.js), leaves its way, and after 20 s without a
    // stand walks to another place on the Plumb's far side from it; each wait is up to 60 s, and she waits again
    let noStandFrom = null, movedAt = 0, threats = 0;
    // (M3 wave 4) hurtStreak: the waits in a row a Tiller hurt her in (the threat branch below); lostAt: when she last
    // walked back after 'no live plumb' (the guard below)
    let hurtStreak = 0, lostAt = 0;
    for (;;) {
      if (await page.evaluate(() => !!window.__CTX__.quests['the-scar'].report().reached.includes('plumb-2'))) { out.ok = true; break; }
      const st = await page.evaluate(where);
      if (st.dead || st.state === 'dead') { out.ok = false; out.why = 'died'; break; }
      if (T() > maxS + 150 * (out.rests || []).length) { out.ok = false; out.why = `not toppled in ${maxS} s (${out.waits.length} waits for the herd, ${(out.rests || []).length} rests)`; break; }
      // (M2 exit, area E, HR8) low with less than a drink in the gourd: she leaves the terrace for her cistern's Brazier,
      // rests (restIfLow: the gourd fills) and comes back, as a player does, up to twice. At 3fe85a9 chained run 5 the
      // terrace Plumb kept 5-15 m from her and its Sightline took 5 hp every 5 s with the gourd dry (21 after the first
      // drink); she fought on at 2 hp and died ('plumb-2', the chain stopped)
      // (M3 fix wave) at 45, not 35: the way to the cistern is 40-45 s, the Plumb may follow, and HR8's floor is 25
      const gourd = st.hp != null && st.hp < BREAK_HP ? (await page.evaluate(SH.probe)).gourd ?? 0 : null;
      if (gourd != null && gourd < 25 && (out.rests || []).length < 2) {
        const r = await restIfLow(page, K).catch((e) => ({ error: String(e).slice(0, 160) }));
        await page.evaluate(herdSafeSrc);
        // (M3 wave 4) and back toward the terrace before the search (backToTerrace)
        const back = await backToTerrace(page, K).catch((e) => ({ ok: false, error: String(e).slice(0, 160) }));
        (out.rests ||= []).push({ t: T(), hp: st.hp, gourd, ...(r || {}), back });
        hurtStreak = 0;
        continue;
      }
      const f = await SH.fight(page, K, 'plumb', 'vial', () => 'plumb-2', { stand: 14, maxS: Math.max(20, Math.min(150, maxS - T())), tolDeg: 0.08, reach: 220, threat: { kind: 'tiller', r: 16 }, breakOffHp: BREAK_HP });
      out.steps.push({ t: T(), ok: f.ok, why: f.why ?? null, fired: f.fired, brokeOff: f.brokeOff ?? null, scans: (f.scans || []).length, lastScan: f.ditchScans?.at(-1) ?? f.scans?.at(-1) ?? null });
      if (f.brokeOff != null) continue;   // under BREAK_HP with the gourd low: the rest above
      // (M3 wave 4) no Plumb in fight()'s 220 m of her (she is far from the terrace for any reason): back toward the
      // terrace, at most every 30 s, rather than asking again every 0.4 s where she stands
      if (/no live plumb within/.test(f.why || '') && Date.now() - lostAt > 30000) {
        lostAt = Date.now();
        const back = await backToTerrace(page, K).catch((e) => ({ ok: false, error: String(e).slice(0, 160) }));
        out.moves.push({ t: T(), lost: true, back });
        continue;
      }
      if (f.ok) { out.ok = true; break; }
      if (f.why === 'died') { out.ok = false; out.why = 'died'; break; }
      if (f.threat) {
        // (M2 fix wave 2) a Tiller turned on her: out past the herd's leash (hour.js _herdLeash: its line's middle, half
        // its length + the leash), on her side of the line's middle, by the nav grid; there she waits up to 25 s for no
        // Tiller to stand alert within 25 m (a drink under 55), then goes on with the topple. At e04e963 chained run 2 a
        // 22 m sprint from a Tiller at 7.8 m was not enough: it came on and the herd took 100 hp in 13 s (dead at plumb-2)
        threats++;
        const th = f.threat;
        // (M2 exit, area E) the place she waits is clear of every Tiller that stands alert or attacks (22 m) and of every live
        // Plumb (35 m, its Sightline's reach): at ae888fc chained run 4 the first 'beyond' point stood 10.3 m from a Tiller
        // that stayed alert and 9-14 m from the terrace Plumb; she walked back to it four times, waited 25 s each, and the
        // Sightline took her 99 -> 0 (5 hp every 5 s) between drinks. The first open point of the old order is kept as the last resort
        const pt = await page.evaluate((tx, tz, streak) => {
          const C = window.__CTX__, P = C.player.position;
          const blocked = (x, z) => !!C.nav?.blockedAt?.(x, z);
          const live = (C.machines?.list || []).filter((m) => m && m.alive !== false && !m._disposed && m.position);
          const hot = live.filter((m) => m.kind === 'tiller' && (m.state === 'alert' || m.state === 'attack'));
          const plumbs = live.filter((m) => m.kind === 'plumb');
          const clear = (x, z) => hot.every((m) => Math.hypot(m.position.x - x, m.position.z - z) >= 22) && plumbs.every((m) => Math.hypot(m.position.x - x, m.position.z - z) >= 35);
          const cands = [];
          const herd = live.find((m) => m.kind === 'tiller' && m.territory);
          if (herd) {
            const tr = herd.territory, R = tr.r + (herd.ai?.engage?.cfg?.leash ?? 150) + 18;
            if (R < 140) {
              const base = Math.atan2(P.x - tr.x, P.z - tr.z);
              for (const r of [R, R + 15]) for (const off of [0, 20, -20, 40, -40, 60, -60, 80, -80, 100, -100]) { const a = base + off * Math.PI / 180; cands.push({ x: tr.x + Math.sin(a) * r, z: tr.z + Math.cos(a) * r, R: +r.toFixed(1), off, beyond: true }); }
            }
          }
          const base = Math.atan2(P.x - tx, P.z - tz);
          for (const d of [30, 42]) for (const off of [0, 25, -25, 50, -50, 80, -80, 110, -110]) { const a = base + off * Math.PI / 180; cands.push({ x: tx + Math.sin(a) * d, z: tz + Math.cos(a) * d, off, d }); }
          let open = cands.filter((q) => !blocked(q.x, q.z)).map((q) => ({ ...q, clear: clear(q.x, q.z) }));
          // (M3 wave 4) hurt in the last wait: only the places past the herd's leash. At e1433ad8 exit run 2, run 1, the
          // plan took the cheapest place, 30 m from the Tiller that attacked, three times; an attacking Tiller chases to
          // its leash (hour.js HERD_LEASH_M), so it came on each time (6 blows, 96 hp, then the rest)
          if (streak > 0 && open.some((q) => q.beyond)) open = open.filter((q) => q.beyond);
          // (M3 fix wave) the place whose WAY there is cheapest round the herd (window.__herdPlan), not only the first clear one
          const plan = window.__herdPlan?.(open) ?? null;
          if (plan && plan.i >= 0) return { ...open[plan.i], plan: { g: plan.g, len: plan.len, minTiller: plan.minTiller, of: plan.of } };
          const best = open.find((q) => q.clear);
          return best || open[0] || null;
        }, th.x, th.z, hurtStreak);
        const w = pt ? await walkClear(page, K, pt, 3, 35) : { ok: false, why: 'no open ground' };
        const tw = Date.now();
        let calm = false, hurt = false;
        const hp0 = (await page.evaluate(where)).hp;
        while (Date.now() - tw < 25000) {
          const near = await page.evaluate(() => { const C = window.__CTX__, P = C.player.position; return (C.machines?.list || []).filter((m) => m && m.kind === 'tiller' && m.alive !== false && !m._disposed && (m.state === 'alert' || m.state === 'attack') && Math.hypot(m.position.x - P.x, m.position.z - P.z) < 25).length; });
          if (!near) { calm = true; break; }
          const now = await page.evaluate(where);
          if (now.dead) break;
          // hurt where she waits (a Sightline, a shove): she does not stand in it, she goes again from the top
          if (hp0 != null && now.hp != null && now.hp <= hp0 - 8) { hurt = true; break; }
          await sleep(1000);
        }
        hurtStreak = hurt ? hurtStreak + 1 : calm ? 0 : hurtStreak;
        out.moves.push({ t: T(), threat: th, streak: hurtStreak, to: pt ? { beyond: !!pt.beyond, R: pt.R ?? null, d: pt.d ?? null, off: pt.off, clear: pt.clear, plan: pt.plan ?? null } : null, ok: w.ok, why: w.why ?? null, walk: { s: w.s ?? null, plans: w.plans ?? null, nearest: w.nearest ?? null, hpMin: Number.isFinite(w.hpMin) ? w.hpMin : null, drinks: w.drinks ?? 0 }, calm, hurt, waitedS: +((Date.now() - tw) / 1000).toFixed(1), hp: (await page.evaluate(where)).hp });
        if ((await page.evaluate(where)).hp < 55) await SH.drink(page, K, 92);
        continue;
      }
      if (!/no open stand|masked from every stand|stood up/.test(f.why || '')) { noStandFrom = null; continue; }
      noStandFrom ??= Date.now();
      const waited = (Date.now() - noStandFrom) / 1000;
      const a = await away();
      if (a) { const w = await walkTo(page, a, 2, 10, { sprint: false }); out.moves.push({ t: T(), away: a.r, ok: w.ok }); }
      else if (waited > 20 && Date.now() - movedAt > 20000) {
        const e = await elsewhere();
        movedAt = Date.now();
        if (e) { const w = await walkClear(page, K, e, 2.5, 40); out.moves.push({ t: T(), elsewhere: { off: e.off, d: e.d }, ok: w.ok, why: w.why ?? null, nearest: w.nearest ?? null, hpMin: Number.isFinite(w.hpMin) ? w.hpMin : null }); }
      } else await sleep(2000);
      if (waited > 60) { out.waits.push({ t: T(), s: +waited.toFixed(1) }); noStandFrom = Date.now(); }
    }
    if (noStandFrom) out.waits.push({ t: T(), s: +((Date.now() - noStandFrom) / 1000).toFixed(1), open: true });
    out.why ??= null;
    out.sightline = await stopDodge();
    out.fired = out.steps.reduce((a, q) => a + (q.fired || 0), 0);
    out.threats = threats;
    // every arrow of this topple as fight() logged it: range, the Plumb's state, the predicted first hit, the vial's count
    out.shots = SH.shotLog().slice(shot0).map((q) => ({ part: q.part, state: q.state ?? null, d: q.d, blocked: !!q.blocked, first: q.predicted?.first ?? null, missM: q.predicted?.missM ?? null, vial: q.vialHits ?? null, still: q.still ?? null }));
    out.cause = (await page.evaluate(where)).cause;
    out.stands = await page.evaluate(() => window.__standLog || null);
    out.rule = await page.evaluate(() => window.__CTX__.systemsGame?.hour?.terraceRule ?? null);
    return out;
  } finally { await stopDodge(); await page.evaluate(() => { window.__probeQuest = null; window.__standPts = undefined; window.__standOnly = false; }); }
}

/** BARBED ARROWS: the bow in hand, X until the Barbed arrow is on the string, R held (the quick-make), as a player makes them. */
async function driveBarbed(page, K) {
  await K.tap('Digit1'); await sleep(250);
  const ammoId = () => page.evaluate(() => window.__CTX__.combat?.activeWeapon?.activeAmmo ?? null);
  for (let i = 0; i < 5 && (await ammoId()) !== 'hardpoint'; i++) { await K.tap('KeyX'); await sleep(180); }
  const on = await ammoId();
  const before = await page.evaluate(() => window.__CTX__.combat?.ammo?.hardpoint ?? null);
  const why = await page.evaluate(() => window.__CTX__.combat?.craftBlocker?.('hardpoint') ?? window.__CTX__.combat?.canCraft?.('hardpoint') ?? null).catch(() => null);
  for (let i = 0; i < 2; i++) {
    await K.down('KeyR'); await sleep(1800); await K.up('KeyR'); await sleep(400);
    if (await page.evaluate(() => !!window.__CTX__.quests['the-scar'].report().reached.includes('barbed'))) break;
  }
  const after = await page.evaluate(() => window.__CTX__.combat?.ammo?.hardpoint ?? null);
  // back to the Reed arrow for what follows
  for (let i = 0; i < 5 && (await ammoId()) !== 'hunter'; i++) { await K.tap('KeyX'); await sleep(180); }
  return { selected: on, canCraft: why, before, after };
}

/** ORO: to the tube mouth, E, his scene played through (Space, and the exit station). */
async function driveOro(page, K) {
  const A = await page.evaluate(() => window.__CTX__.systemsGame.A.oro);
  // (M2 fix wave 2) up to three tries, the village's road on the second, a drink under 50 between them: at 4fe5177
  // chained run 1 the one 60 s walk from the terrace stopped 51.5 m short while the stood-up terrace Plumb's Sightline
  // took her 75 -> 25, and the leg stopped at 'oro'
  const w = await walkSure(page, A, 2.4, 60, K);
  const tries = w.tries;
  await sleep(400);
  await SH.holdE(page, K, 500);
  await sleep(400);
  await page.evaluate(() => { window.__probeQuest = 'the-scar'; });
  try { await SH.playScene(page, K, 60); } finally { await page.evaluate(() => { window.__probeQuest = null; }); }
  const r = await waitReached(page, SCAR_ID, 'oro', 6000);
  return { walk: { ok: w.ok, why: w.why ?? null, tries }, reached: r.ok, kit: await page.evaluate(() => ({ gaff: !!window.__CTX__.player?.hero?.kit?.gaff, given: !!window.__CTX__.systemsGame?.hour?._kitGiven })) };
}

/**
 * The Screed, as the runner sees it, against Ninewalls' walls (the walls seam's own module: the page's instance, so its
 * cut state is the game's): where it and she stand from the village's centre (r, compass bearing), its heading, the
 * fight's own report, and the first whole wall between them (a charge at her meets it and stalls).
 */
const screedNow = async () => {
  const W = await import('/src/world/settlements/ninewalls-layout.js');
  const C = window.__CTX__, P = C.player.position;
  const m = (C.machines?.list || []).find((q) => q && q.kind === 'screed' && q.alive !== false && !q._disposed);
  if (!m) return null;
  const f = m.fight?.() ?? {};
  const h = m.brain?.heading ?? 0;
  const seals = Object.entries(f.seals || {}).filter(([, v]) => v !== 'off').map(([k]) => k);
  const wall = W.segmentHitsWall(m.position.x, m.position.z, P.x, P.z, 0);
  const cs = W.CENTRE, w1 = W.WALLS[0], w2 = W.WALLS[1];
  const q = window.__CTX__.quests['the-scar'];
  return { i: C.machines.list.indexOf(m), x: m.position.x, z: m.position.z, heading: h, fx: Math.sin(h), fz: Math.cos(h), phase: f.phase ?? null, mode: f.mode ?? null,
    sealsLeft: seals, seals: f.seals, hits: { sealL: m.brain?.parts?.sealL?.hits ?? null, sealR: m.brain?.parts?.sealR?.hits ?? null }, cuts: (f.cuts || []).length, stalls: (f.stalls || []).length, stallBy: (f.stalls || []).map((x) => x.by), failSoft: !!f.failSoft,
    backT: +(m.fightRules?.backT ?? 0).toFixed(2), cd: +(m.fightRules?.cd ?? 0).toFixed(2),
    d: Math.hypot(m.position.x - P.x, m.position.z - P.z), px: P.x, pz: P.z, hp: Math.round(C.player.health),
    // her side of its heading (+ right) and how far in front of it she stands
    ahead: (P.x - m.position.x) * Math.sin(h) + (P.z - m.position.z) * Math.cos(h), side: (P.x - m.position.x) * Math.cos(h) - (P.z - m.position.z) * Math.sin(h),
    rS: Math.hypot(m.position.x - cs.x, m.position.z - cs.z), bS: W.bearingOf(m.position.x, m.position.z), rP: Math.hypot(P.x - cs.x, P.z - cs.z), bP: W.bearingOf(P.x, P.z),
    between: wall?.id ?? null,
    // corridor 1/2 (between the outer wall and the second): its two faces and where its arcs end
    c12: { cx: cs.x, cz: cs.z, rIn: w2.r + w2.t / 2, rOut: w1.r - w1.t / 2, end: Math.min(w1.to, w2.to), end2: Math.max(w1.to, w2.to), from: Math.max(w1.from, w2.from) },
    stage: q.current()?.id ?? 'done', reached: q.report().reached,
    // (seal round) how long its stall has left (s; null when not stalled): a line its body may close is only used in a
    // stall long enough for the draw and the flight
    stallLeft: m.brain?.phase === 'stall' ? +((await import('/src/instruments/kinds/screed-rules.js')).SCREED_RULES.stallS - (m.brain.phaseT ?? 0)).toFixed(2) : null };
};

// (M4 w0c) screedEdge lives in ./first-hour-drivers.mjs, so a Node test can force its cases (first-hour-drivers.test.mjs)

/** in-page: a point at compass bearing b, r m from Ninewalls' centre (the walls seam's polar) */
const polarNW = async (b, r) => { const W = await import('/src/world/settlements/ninewalls-layout.js'); const p = W.polar(b, r); return { x: p.x, z: p.z }; };

/** Is she in the Screed's line (where its charge goes)? */
const inLineOf = (S) => S.ahead > -2 && S.ahead < 28 && Math.abs(S.side) < 4.2;

/**
 * May she loose on a seal now? Nothing whole between them, it near, its front toward her (the rams face its heading),
 * and never with a charge able to come: in 'come' and walking, within its charge band and cone with its cooldown run
 * (at the third probe a shot loosed in its walk took 1.5 s, its wind-up came inside it and the blade took 32 hp).
 */
const mayShoot = (S) => {
  if (!S || !S.sealsLeft.length || S.between || S.d >= 24 || S.phase === 'windup' || S.phase === 'charge') return false;
  const ang = Math.abs(Math.atan2(S.side, S.ahead));
  const facing = S.ahead > 0.5 && ang < ((S.phase === 'stall' || S.backT > 0) ? 1.6 : 1.2);
  const chargeable = S.mode === 'come' && S.phase === 'walk' && S.backT <= 0 && S.cd < 2.0 && S.d > 5.5 && S.d < 26 && ang < 0.8;
  return facing && !chargeable && (S.phase === 'stall' || S.backT > 0 || S.mode === 'done' || !inLineOf(S));
};

/**
 * (M3 fix wave, area E) A CLEAR LINE TO A SEAL. At ddc31c1 every chained run ended fail-soft: in the wall-2 stall she
 * stood beside the Screed (2.6 m ahead of its centre, 5.5 m to its left), and from there the far seal sits behind the
 * near one: the straight line from her nock to it passes 0.2-0.3 m from the near seal's centre (the seals are 1.9 m
 * apart across its front, 1.6 m ahead of its centre). The game's flight was solved onto the far seal (first: its weak
 * sphere, 1 cm) and the arrow met the near ram, every run (hits 0.19-0.23 m from the near seal: the near one's hit, or
 * once it was off, a wasted arrow). A line is CLEAR here when the game's own ballistic solution meets that seal first
 * AND the line from her nock and the one from the lens both pass the other seal (on or off: its ram is still there)
 * by at least SEAL_MARGIN.
 * in-page: per seal, where it is, its state, and those two margins from where she stands now (or from `stand`, her
 * nock and lens carried there as they sit about her now, turned to face the seal).
 */
// 0.45 m: the near seal's hit counts within 0.266 m of its centre, and at ddc31c1 the real arrow strayed up to about
// 0.2 m from the solved line beside it; at f5c955a (probe e-stall-p1) lines of 1.18-1.31 m all struck the far seal
const SEAL_MARGIN = 0.45;
// a stand's margins are read from her nock and lens carried there; at f5c955a one read 0.71 m and gave 0.45 m once she
// stood there with the bow raised, so a stand must clear the bar by this much more
const STAND_SLACK = 0.4;
/** the draw a seal arrow is loosed at (combat.drawStrength; hunter arrows scale speed with draw). At 0.55 (936878f,
 * a384337) two stall arrows in six probes met the hull 0.39-0.55 m off the seal they were solved onto; at 0.75 none did */
const DRAW_FIRE = 0.75;
const sealGeom = (mi, stand = null) => {
  const C = window.__CTX__, m = C.machines.list[mi], P = C.player.position, cb = C.combat, T = C.terrain;
  if (!m || !m._sealW) return null;
  const V = C.camera.position.constructor;
  const nk = new V(), cam = new V(), dir = new V();
  try { cb.bow.getNockWorld(1, nk); } catch { nk.set(P.x, P.y + 1.45, P.z); }
  if (!(nk.y - P.y > 0.6 && nk.y - P.y < 2.4)) nk.set(P.x, P.y + 1.45, P.z);
  C.camera.getWorldPosition(cam); C.camera.getWorldDirection(dir);
  const seals = {};
  for (const w of m._sealW) seals[w.name] = { c: w.obj.getWorldPosition(new V()), r: w.radius, on: w.enabled !== false };
  // her nock and lens about her, in the frame of the look (forward f, right r, up): carried to `stand` facing the seal
  const f0 = Math.atan2(dir.x, dir.z);
  const local = (q) => { const dx = q.x - P.x, dz = q.z - P.z; return { a: dx * Math.sin(f0) + dz * Math.cos(f0), s: dx * Math.cos(f0) - dz * Math.sin(f0), y: q.y - P.y }; };
  const nL = local(nk), cL = local(cam);
  const segDist = (o, t, q) => {
    const dx = t.x - o.x, dy = t.y - o.y, dz = t.z - o.z, L2 = dx * dx + dy * dy + dz * dz;
    const u = L2 > 1e-9 ? Math.max(0, Math.min(1, ((q.x - o.x) * dx + (q.y - o.y) * dy + (q.z - o.z) * dz) / L2)) : 0;
    return Math.hypot(o.x + dx * u - q.x, o.y + dy * u - q.y, o.z + dz * u - q.z);
  };
  const out = { at: stand ? [+stand.x.toFixed(2), +stand.z.toFixed(2)] : [+P.x.toFixed(2), +P.z.toFixed(2)] };
  const sy = stand ? T.getHeight(stand.x, stand.z) : P.y;
  for (const [name, s] of Object.entries(seals)) {
    const other = Object.entries(seals).find(([k]) => k !== name)?.[1];
    let o1 = nk, o2 = cam;
    if (stand) {
      const f = Math.atan2(s.c.x - stand.x, s.c.z - stand.z), sf = Math.sin(f), cf = Math.cos(f);
      const at = (L) => new V(stand.x + sf * L.a + cf * L.s, sy + L.y, stand.z + cf * L.a - sf * L.s);
      o1 = at(nL); o2 = at(cL);
    }
    out[name] = { on: s.on, c: [+s.c.x.toFixed(2), +s.c.y.toFixed(2), +s.c.z.toFixed(2)],
      mNock: other ? +segDist(o1, s.c, other.c).toFixed(3) : 9, mLens: other ? +segDist(o2, s.c, other.c).toFixed(3) : 9,
      nock: [o1.x, o1.y, o1.z], lens: [o2.x, o2.y, o2.z] };
    out[name].margin = Math.min(out[name].mNock, out[name].mLens);
  }
  return out;
};

/**
 * (seal round) A LINE ITS BODY WILL NOT CLOSE. At 8277f57 chained run 1 she stood 8.4 m from the Screed, 5.8 m to its
 * side, in the wall-2 stall: two arrows went in, then three were let down. The game's flight to the near seal met the
 * Screed's OWN hull first (rig_chest, then rig_neck: arrows.predict's hit on that machine; no hull of hers is swept)
 * once the stall ended and it backed off and turned; the line had been clear when it was chosen. Nothing went in after
 * that and it cut walls 1-3 (fail-soft). A line is STURDY when the straight line from her nock (now, or carried to
 * `stand` as sealGeom carries it) meets that seal's own sphere first with the Screed as it is, turned STURDY_ROT either
 * way, and backed STURDY_BACK m (its back-off: 1.2 m/s), all six (exact hull rays, as sealStand's lineTo).
 * Returns { n, clear, sturdy, block (the first thing met on a line that failed) }.
 */
// 0.25 rad: its walk turns at 0.35 rad/s (SCREED_MOVE.turnRate), about 0.7 s of turn (a draw's last part and a flight)
const STURDY_ROT = 0.25;
// 0.8 m: the first 0.7 s of its back-off (FIGHT.backSpeed 1.2 m/s), where screedEdge holds an arrow and solves again
const STURDY_BACK = 0.8;
const sealSturdy = (mi, part, stand = null, rot = 0.25, back = 0.8) => {
  const C = window.__CTX__, m = C.machines.list[mi], P = C.player.position, HH = C.hitHulls;
  if (!m || !HH?.raycast) return null;
  const V = C.camera.position.constructor;
  const w = (m._sealW || []).find((q) => q.name === part);
  if (!w) return null;
  const c = w.obj.getWorldPosition(new V());
  let nk = null;
  if (stand) { const g = window.__sealGeom(mi, stand); if (g?.[part]?.nock) nk = new V(g[part].nock[0], g[part].nock[1], g[part].nock[2]); }
  if (!nk) {
    nk = new V();
    try { C.combat.bow.getNockWorld(1, nk); } catch { nk.set(P.x, P.y + 1.45, P.z); }
    if (!(nk.y - P.y > 0.6 && nk.y - P.y < 2.4)) nk.set(P.x, P.y + 1.45, P.z);
  }
  const h = m.brain?.heading ?? m.heading, fx = Math.sin(h), fz = Math.cos(h), cx = m.position.x, cz = m.position.z;
  const ray = { origin: new V(), direction: new V() };
  const out = { n: 0, clear: 0, sturdy: false, block: null };
  for (const b of [0, back]) {
    for (const th of [0, -rot, rot]) {
      // the Screed turned by -th about its centre and backed b m is, against its body, her nock turned by th and carried
      // b m along its heading
      const dx = nk.x - cx, dz = nk.z - cz, cs = Math.cos(th), sn = Math.sin(th);
      ray.origin.set(cx + dx * cs + dz * sn + fx * b, nk.y, cz - dx * sn + dz * cs + fz * b);
      ray.direction.subVectors(c, ray.origin);
      const L = ray.direction.length();
      ray.direction.multiplyScalar(1 / L);
      const hit = HH.raycast(ray, { far: L + 0.3, exact: true });
      out.n++;
      const name = hit && hit.hit ? (hit.name || 'hull') : null;
      if (name === `weak:${part}`) out.clear++;
      else if (!out.block) out.block = { name, th: +th.toFixed(2), b };
    }
  }
  out.sturdy = out.clear === out.n;
  return out;
};

/**
 * in-page: A STAND WITH A CLEAR LINE to one of `parts` (the seals still on), as a player steps round for a better
 * angle: points 2.4-7 m to either side of the Screed and 1-8 m ahead of its centre, on her side of every wall (whole
 * or cut: the walk there and the line from there to the Screed cross none), on ground within 1.5 m of hers, clear of
 * its body and its blade box, never where mayShoot holds the bow (in its cone, 0.8 rad, beyond 5.5 m while it walks, or
 * not facing it), each line passing the other seal by SEAL_MARGIN + STAND_SLACK (sealGeom's margins, carried to the stand); the nearest walk wins.
 * (seal round) With `sturdy`, the line from the stand must also be one its body will not close (sealSturdy: turned
 * STURDY_ROT either way, backed STURDY_BACK m).
 * Returns { stand, part, margin, d, n (candidates), why } or { stand: null, best (the widest margin seen), n, why }.
 */
const sealStand = async (mi, parts, margin, slack, sturdy = false) => {
  const W = await import('/src/world/settlements/ninewalls-layout.js');
  const C = window.__CTX__, m = C.machines.list[mi], P = C.player.position, T = C.terrain;
  if (!m) return { stand: null, why: 'no Screed' };
  const h = m.brain?.heading ?? m.heading, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  const walking = (m.brain?.phase === 'walk') && !((m.fightRules?.backT ?? 0) > 0);
  const geom = window.__sealGeom, HH = C.hitHulls, V = C.camera.position.constructor;
  // (seal round) `dy`: her height over the terrain under her (a stand's ground is read against her height)
  const why = { wall: 0, ground: 0, body: 0, cone: 0, margin: 0, line: 0, sturdy: 0, dy: +(P.y - T.getHeight(P.x, P.z)).toFixed(2) };
  const ray = { origin: new V(), direction: new V() };
  const first = (o, t, exact) => {
    ray.origin.set(o[0], o[1], o[2]); ray.direction.set(t[0] - o[0], t[1] - o[1], t[2] - o[2]);
    const L = ray.direction.length(); ray.direction.multiplyScalar(1 / L);
    const h = HH?.raycast?.(ray, { far: L + 0.3, exact });
    return h && h.hit ? { name: h.name || 'hull', m: h.machine === m, d: h.distance, L } : { name: null, d: Infinity, L };
  };
  const lineTo = (g, p) => {
    const q = g?.[p];
    if (!q || !HH?.raycast) return !HH?.raycast;
    const a = first(q.nock, q.c, true), b = first(q.lens, q.c, false);
    return a.name === `weak:${p}` && !(b.name && b.d < b.L - 0.6);
  };
  let best = null, bestSeen = null, n = 0;
  for (let a = 1; a <= 8.01; a += 0.5) {
    for (let s0 = 2.4; s0 <= 7.01; s0 += 0.5) {
      for (const sg of [-1, 1]) {
        const s = s0 * sg, x = m.position.x + fx * a + rx * s, z = m.position.z + fz * a + rz * s;
        n++;
        if (Math.abs(T.getHeight(x, z) - P.y) > 1.5) { why.ground++; continue; }
        if (W.segmentHitsWall(P.x, P.z, x, z, 0.45, { includeCut: true }) || W.segmentHitsWall(m.position.x, m.position.z, x, z, 0, {})) { why.wall++; continue; }
        // the walk there keeps 2.6 m off its centre, and the stand is off its blade box (3.6 m ahead, 2.2 m to a side)
        const dx = x - P.x, dz = z - P.z, L2 = dx * dx + dz * dz, u = L2 > 1e-6 ? Math.max(0, Math.min(1, ((m.position.x - P.x) * dx + (m.position.z - P.z) * dz) / L2)) : 0;
        if (Math.hypot(P.x + dx * u - m.position.x, P.z + dz * u - m.position.z) < 2.6 || (a < 4.2 && Math.abs(s) < 2.4)) { why.body++; continue; }
        const d = Math.hypot(x - m.position.x, z - m.position.z), ang = Math.abs(Math.atan2(s, a));
        // (mayShoot's own 'chargeable': no arrow is loosed there while it walks)
        if (walking && d > 5.5 && ang < 0.8) { why.cone++; continue; }
        // and mayShoot's 'facing': in front of it, within 1.2 rad of its heading while it walks (1.6 stalled or backing)
        if (!(a > 0.5 && ang < (walking ? 1.2 : 1.6))) { why.facing = (why.facing || 0) + 1; continue; }
        const g = geom(mi, { x, z });
        for (const p of parts) {
          const mg = g?.[p]?.margin ?? 0;
          if (!bestSeen || mg > bestSeen.margin) bestSeen = { part: p, margin: mg, a, s, at: [+x.toFixed(1), +z.toFixed(1)] };
          if (mg < margin + slack) { why.margin++; continue; }
          // the straight line from there meets that seal's own sphere first (the moldboard stands 1.4 m tall in front of
          // the seals at 1.34 m; the flight's drop over 8 m is 2 cm), and the lens's line meets no hull short of it
          if (!lineTo(g, p)) { why.line++; continue; }
          const walk = Math.sqrt(L2);
          if (walk > 7) { why.far = (why.far || 0) + 1; continue; }
          if (best && walk >= best.d) continue;
          let sd = null;
          if (sturdy) { sd = window.__sealSturdy(mi, p, { x, z }); if (!sd?.sturdy) { why.sturdy++; continue; } }
          best = { stand: { x, z }, part: p, margin: mg, d: +walk.toFixed(1), a, s, sturdy: sd ? `${sd.clear}/${sd.n}` : null };
        }
      }
    }
  }
  return best ? { ...best, n, why } : { stand: null, best: bestSeen, n, why };
};

/**
 * A VOLLEY ON THE SEALS: the bow kept raised (RMB held) while she may shoot, each arrow on the first seal the game's own
 * flight reaches from here (solveShot), Steady taken fresh, drawn until full, loosed only if the flight still meets that
 * seal first; a blocked draw is let down (RMB let go before LMB: combat.js keeps the arrow) and the bow raised again.
 * It ends when no seal is clear for 0.7 s, she may no longer shoot, or `maxS` runs out. Raised during its charge (she
 * is out of its line) so the first arrow leaves as the stall begins. At 72b3f5e (chain1) the wall-2 stall gave three
 * clean hits in 5.2 s, one arrow at a time with the bow lowered between them; both seals take four.
 */
/** the seal arrows loosed in this fight ({ part, at }: Date.now()), for the ones still in flight (volley) */
const FIRED = [];
// (seal round) a line its body may close (not sturdy) is used only in a stall with more than this left (s): the draw
// and the flight are over before it moves. At 8277f57 chained run 1 the third arrow was drawn about 0.4 s before the
// stall's end, held over the change (screedEdge) and then let down: its chest stood in the line
const STALL_SURE = 1.3;
/** Is this hull name the Screed's own body (not a seal's or the lamp's sphere, the ground, or another machine)? */
const bodyHull = (first) => !!first && !/^weak:/.test(first) && !/^other:/.test(first) && first !== 'ground';
async function volley(page, K, stage, maxS = 8, opts = {}) {
  const t0 = Date.now(), shots = [];
  let blocked = null, drawing = false, tdSim = null, needStand = false, needWhy = null;
  // (M4 w17 R-M4-62) the game time the draw began, asked of the page as the button goes down and not waited on here
  // (sealDraw's bound counts game time from it, not the wall clock)
  const draw = async () => { if (drawing) return; await K.up('ShiftLeft'); await sleep(30); await K.down('ShiftLeft'); await sleep(30); await K.mouse('left', true); drawing = true; tdSim = page.evaluate(() => window.__CTX__.engine.simTime).catch(() => null); };
  await K.mouse('right', true); await sleep(200);
  try {
    while ((Date.now() - t0) / 1000 < maxS) {
      const S = await page.evaluate(screedNow);
      if (!S || (S.stage !== 'seal-1' && S.stage !== 'seal-2')) break;
      // its charge, she out of its line: the arrow nocked and drawn, held full for the stall
      if (S.phase === 'charge' && !inLineOf(S) && S.sealsLeft.length) { await draw(); await sleep(40); continue; }
      if (!mayShoot(S)) break;
      // (M3 fix wave) only a seal with a CLEAR LINE (sealGeom: both lines pass the other seal by SEAL_MARGIN) and the
      // game's flight on it first; the far seal first when both are clear (its line closes as the Screed comes on), else
      // the near one. At ddc31c1 the far seal was tried first from beside it and the arrows met the near ram (the near
      // seal's hit, or once it was off, nothing). No clear line: the volley ends and the drive steps to a stand
      const near = S.side >= 0 ? 'sealR' : 'sealL', far = near === 'sealR' ? 'sealL' : 'sealR';
      // (M4 w0g R-M4-40) the seal lines and the sturdy check asked at once (below), not one after the other
      // (da66735 probes 6-8: far, far, near in the stall and the near one's second arrow held through the back-off, where
      // its chest came between them: three fail-soft. Now near, near, far in the stall: the far seal's line only opens
      // as it backs off, so its second arrow goes in the back-off)
      // (936878f probes 13-14: at 0.55 draw the next arrow was chosen before the one in flight had landed, and two went at a
      // seal its second hit had already taken off) a seal with hits + arrows loosed at it in the last 0.8 s >= 2 is done
      const inFlight = (p) => FIRED.filter((f) => f.part === p && Date.now() - f.at < 800).length;
      const wanted = (S.sealsLeft.length === 2 ? [near, far] : S.sealsLeft.slice()).filter((p) => (S.hits?.[p] ?? 0) + inFlight(p) < 2);
      if (!wanted.length) { await sleep(120); continue; }
      // (seal round) sturdy lines first (sealSturdy: its body does not close them as it turns or backs off); one that is
      // not sturdy only in a stall with more than STALL_SURE s left, or when the drive found no sturdy stand (opts.loose)
      const [G, SD] = await Promise.all([page.evaluate((i) => window.__sealGeom(i), S.i),
        page.evaluate((i, ps) => Object.fromEntries(ps.map((p) => [p, window.__sealSturdy(i, p)])), S.i, wanted)]);
      const clearOf = wanted.filter((p) => (G?.[p]?.margin ?? 0) >= SEAL_MARGIN);
      const shaky = (p) => !SD[p]?.sturdy && !opts.loose && !(S.stallLeft != null && S.stallLeft > STALL_SURE);
      const order = [...clearOf.filter((p) => SD[p]?.sturdy), ...clearOf.filter((p) => !SD[p]?.sturdy && !shaky(p))];
      // (M3 fix wave) the string drawn while the look is solved: the nock (0.42 s) and the draw run under the solve, not
      // after it (at a9598c1 the stall's 3 s held three arrows and the fourth left at its end)
      if (order.length) await draw();
      let part = null, sol = null;
      for (const p of order) { const q = await page.evaluate(SH.solveShot, S.i, p, 0.12); if (q && q.first === `weak:${p}`) { part = p; sol = q; break; } }
      if (!part) {
        blocked ??= Date.now();
        if (!order.length || Date.now() - blocked > 700) {
          needWhy = !order.length && clearOf.length ? 'sturdy' : 'line';
          shots.push({ t: +((Date.now() - t0) / 1000).toFixed(1), none: true, why: needWhy, phase: S.phase, stallLeft: S.stallLeft, margins: G ? Object.fromEntries(S.sealsLeft.map((p) => [p, G[p]?.margin ?? null])) : null,
            sturdy: Object.fromEntries(wanted.map((p) => [p, SD[p] ? `${SD[p].clear}/${SD[p].n}${SD[p].block ? ` ${SD[p].block.name}` : ''}` : null])) });
          needStand = true; break;
        }
        continue;
      }
      blocked = null;
      await draw();
      // (M3 fix wave) loosed at three-quarter draw (a quick shot at 6-9 m; solveShot flies the arrow at the draw it has):
      // nock 0.42 s + draw 0.65 s held the cadence to 1.2-1.3 s, two arrows and a third at the stall's edge
      // (M4 w0g R-M4-44) WHEN TO LOOSE, FROM THE GAME'S OWN DRAW STRENGTH. This waited on solveShot again and again until
      // the draw it read was 0.75; each call waits 8 frames and more, so on a slow page the arrow left 0.2-0.5 s late
      // and the third arrow slipped past the stall. Now one wait on the page (sealDraw): each frame it reads
      // combat.drawStrength, flies the game's arrow at that draw and steps the look onto the seal, and it returns on the
      // first frame the bow is at 0.75 with the flight on the seal
      // (M4 w17 R-M4-62) 1.6 s of GAME time from the draw's start, and at least 0.25 s from now (it was 1.6 s of the wall
      // clock, so a page that stalled could end the draw before the bow reached the mark)
      const dw = await page.evaluate(sealDraw, S.i, part, DRAW_FIRE, 1600, 0.03, 0.12, await tdSim, 250);
      sol = dw;
      // (M3 fix wave) never loosed across a change of its motion: at 3e576c6 chained run 3 an arrow solved on a stalled
      // Screed (missM 0.019) left as the stall ended and it began to back off at 1.2 m/s, and met its hull 0.71 m from the
      // seal; the next, loosed in the back-off, met nothing. Held drawn until the change is past, then solved again
      // (M4 w0g R-M4-40) the edge check, the seal lines and its motion asked at once: one wait on the page, not three
      // (M4 wave 0) `mo`: its motion as the arrow leaves: the phase, the time in it, and what is left of a back-off
      const moNow = (i) => { const m = window.__CTX__.machines.list[i], b = m?.brain; return b ? [b.phase, +(b.phaseT ?? 0).toFixed(2), +(m.fightRules?.backT ?? 0).toFixed(2)] : null; };
      const geomNow = (i) => window.__sealGeom(i);
      let [edge, G2, mo] = await Promise.all([page.evaluate(screedEdge, S.i), page.evaluate(geomNow, S.i), page.evaluate(moNow, S.i)]);
      let held = 0;
      for (; held < 12 && edge; held++) { await sleep(100); edge = await page.evaluate(screedEdge, S.i); }
      if (held) [sol, G2, mo] = await Promise.all([page.evaluate(SH.solveShot, S.i, part, 0.12), page.evaluate(geomNow, S.i), page.evaluate(moNow, S.i)]);
      const rec = { mo, t: +((Date.now() - t0) / 1000).toFixed(1), part, phase: S.phase, d: +S.d.toFixed(1), side: +S.side.toFixed(1), hitsBefore: S.hits, first: sol?.first ?? null, missM: sol?.missM ?? null, ds: sol?.ds ?? null,
        mNock: G2?.[part]?.mNock ?? null, mLens: G2?.[part]?.mLens ?? null, heldS: held / 10, stallLeft: S.stallLeft, drawMs: dw?.ms ?? null, drawReady: dw?.ready ?? null, dsAim: dw?.dsAim ?? null,
        sturdy: SD[part] ? `${SD[part].clear}/${SD[part].n}${SD[part].block ? ` ${SD[part].block.name}` : ''}` : null };
      if (sol && sol.first === `weak:${part}` && (G2?.[part]?.margin ?? 0) >= SEAL_MARGIN) { await K.mouse('left', false); rec.fired = true; FIRED.push({ part, at: Date.now() }); await sleep(100); }
      else {
        await K.mouse('right', false); await sleep(30); await K.mouse('left', false); await sleep(30); await K.mouse('right', true); await sleep(200); rec.letDown = true;
        // (seal round) its own body in the line: not drawn again from here (at 8277f57 chained run 1 she let three down in
        // a row where she stood); the drive steps to a stand with a sturdy line
        if (bodyHull(sol?.first)) { rec.body = sol.first; drawing = false; shots.push(rec); needStand = true; needWhy = 'body'; break; }
      }
      drawing = false;
      shots.push(rec);
      // (M4 w0g R-M4-40) THE NEXT ARROW AT ONCE. The game nocks for 0.42 s after every loose and starts the draw only on
      // the frame the nock lands, and only if the button is down then. Before, the button went down after three more
      // waits on the page (the Screed's state, its seal lines, the sturdy check). On a slow page that came after the nock
      // had landed, and each arrow lost 0.2-0.3 s. In every one of the 4 first-hour runs where seal-1 failed (8277f57 r1,
      // 39298a3c, 2861b9b0, 05a4c9eb run 1) the second arrow left 2.4-2.6 s into the volley, not 2.0-2.2: the third was
      // ready inside the 0.45 s before the 3.0 s stall ends, was held through the change (screedEdge) and then met its
      // body or nothing in the back-off. In the runs that kept the 1.0 s pace (third arrow 2.9-3.2 s) seal-1 never
      // failed. So the button goes down again now; the choice of seal runs while the arrow is nocked and drawn
      if (rec.fired) await draw();
    }
  } finally {
    if (drawing) { try { await K.mouse('right', false); } catch { /* */ } await sleep(30); }
    try { await K.mouse('left', false); } catch { /* not held */ }
    await K.up('ShiftLeft');
    try { await K.mouse('right', false); } catch { /* not held */ }
  }
  await sleep(250);
  const hits = await page.evaluate((n) => window.__screedHits.slice(-n), Math.max(1, shots.filter((q) => q.fired).length));
  return { shots, hits, needStand, needWhy, loose: !!opts.loose, s: +((Date.now() - t0) / 1000).toFixed(1) };
}

/**
 * THE SCREED BY INPUT (M2 fix wave 2: stall, seal-1, seal-2), as a player on Ninewalls' terraces plays it. At 02f7125 the
 * runner walked at a point 10 m in front of the Screed, outside the outer wall: from Oro (inside the ninth wall) that is
 * round the walls' ends, it engaged her at 45 m on the way, walked in and cut three walls in 60 s with no charge
 * (fail-soft: stall, seal-1 and seal-2 not reached). Now:
 *   STALL   she goes out round the south end of the inner walls and into the corridor between the outer wall and the
 *           second (its east mouth, by the Scar), and along it toward the Screed's bearing: the Screed engages, she
 *           stands 7-24 m in front of it with the whole outer wall between them, and its charge at her meets the wall.
 *   SEALS   it backs off, cuts the outer wall and comes into her corridor. She waits off its line, 4-6 m to one side
 *           and 8-12 m in front of it; in its wind-up she steps 5 m further out of its line, and the charge meets the
 *           second wall beside her. In that stall, and while it backs off, an arrow on the nearest seal on her side,
 *           two each (screed-rules.js IN6), the near one first; with no wall between them she shoots it walking too.
 */
async function driveScreed(page, K, stage, maxS = 120) {
  const t0 = Date.now(), log = [];
  const T = () => +((Date.now() - t0) / 1000).toFixed(1);
  let shots = 0, lastPhase = null, lastMode = null, sidestepS = -1, approach = null;
  // (seal round) until this time (Date.now()) a volley may use a line that is not sturdy: set when no stand with a sturdy
  // line was found, so she shoots what she has (the behaviour before) rather than wait
  let looseUntil = 0;
  const standLog = [];
  // a stand with a sturdy line, else (looseUntil set) one with a clear line, as before
  const findStand = async (S2, extra) => {
    let st = await page.evaluate(sealStand, S2.i, S2.sealsLeft, SEAL_MARGIN, STAND_SLACK, true);
    let loose = false;
    if (!st.stand) { looseUntil = Date.now() + 2500; loose = true; st = { ...(await page.evaluate(sealStand, S2.i, S2.sealsLeft, SEAL_MARGIN, STAND_SLACK, false)), sturdyWhy: st.why }; }
    const rec = { t: T(), stand: st.stand ? { part: st.part, margin: +st.margin.toFixed(3), d: st.d, a: st.a, s: st.s, sturdy: st.sturdy ?? null } : null, loose, best: st.best ?? null, why: st.why, sturdyWhy: st.sturdyWhy ?? null, phase: S2.phase, backT: S2.backT, ...extra };
    standLog.push(rec);
    if (st.stand) rec.walk = await walkTo(page, st.stand, 0.5, 3, { sprint: st.d > 3 });
    return !!st.stand;
  };
  const note = (S, extra = {}) => log.push({ t: T(), phase: S.phase, mode: S.mode, d: +S.d.toFixed(1), ahead: +S.ahead.toFixed(1), side: +S.side.toFixed(1), rS: +S.rS.toFixed(1), bS: +S.bS.toFixed(1), rP: +S.rP.toFixed(1), bP: +S.bP.toFixed(1), between: S.between, hp: S.hp, cuts: S.cuts, stalls: S.stalls, seals: S.seals, ...extra });
  if (stage !== 'stall') await SH.readyBow(page, K); else { await K.tap('Digit1'); await sleep(200); }
  // every arrow that meets the Screed: where, against each seal's own place (screed.js takeDamage counts a hit within
  // the seal's radius + 0.05 m)
  await page.evaluate(() => {
    if (window.__screedHits) return;
    window.__screedHits = [];
    const C = window.__CTX__, V = C.camera.position.constructor;
    C.events.on('arrow-hit', (e) => {
      const m = e.machine;
      if (!m || m.kind !== 'screed') return;
      const near = {};
      for (const w of m._sealW || []) { const q = w.obj.getWorldPosition(new V()); near[w.name] = +q.distanceTo(e.point).toFixed(3); }
      window.__screedHits.push({ t: +(performance.now() / 1000).toFixed(1), weak: !!e.weak, dmg: Math.round(e.damage ?? 0), near, r: +((m._sealW?.[0]?.radius ?? 0) + 0.05).toFixed(3) });
    });
  });
  const done = (S) => (stage === 'stall' ? S.stage !== 'stall' : (S.stage !== 'seal-1' && S.stage !== 'seal-2'));
  for (;;) {
    const S = await page.evaluate(screedNow);
    if (!S) return { ok: false, why: 'no Screed', log: log.slice(-40) };
    if (done(S)) { note(S, { end: true, hits: S.hits }); return { ok: true, s: T(), shots, arrowHits: await page.evaluate(() => window.__screedHits.slice(-12)), log: log.slice(-40), cuts: S.cuts, stalls: S.stalls, stallBy: S.stallBy, failSoft: S.failSoft, approach, stands: standLog.slice(-20) }; }
    if (T() > maxS) { note(S, { timeout: true }); return { ok: false, why: `${stage}: not done in ${maxS} s (phase ${S.phase}, seals ${JSON.stringify(S.seals)}, cuts ${S.cuts})`, shots, log: log.slice(-40), approach, stands: standLog.slice(-20) }; }
    const st = await page.evaluate(where);
    if (st.dead || st.state === 'dead') return { ok: false, why: 'died', log: log.slice(-40), approach };
    if (S.phase !== lastPhase || S.mode !== lastMode) { note(S); lastPhase = S.phase; lastMode = S.mode; }
    const C12 = S.c12, rMid = (C12.rIn + C12.rOut) / 2;
    if (stage === 'stall') {
      // out of the village and into corridor 1/2 by its east mouth, then along it to 4 deg past the Screed's bearing
      if (!approach) {
        approach = { mouth: await page.evaluate(polarNW, (C12.end + C12.end2) / 2, rMid), tries: [] };
        // (M2 fix wave 2) tried again from where a try stopped (walkSure), a drink under 50 first
        approach.walk = await walkSure(page, approach.mouth, 3, 90, K);
        approach.tries = approach.walk.tries;
        approach.at = { t: T(), rP: +S.rP.toFixed(1), bP: +S.bP.toFixed(1) };
        const S2 = await page.evaluate(screedNow);
        note(S2, { mouth: true, walk: approach.walk.ok });
        continue;
      }
      if (S.phase === 'windup' || S.phase === 'charge' || S.phase === 'stall') { await sleep(120); continue; }
      const want = S.bS + 4;
      // (M2 exit, area E) from 52 m off (it comes at 45: ScreedFight engageM) she runs the rest of the way to her stand in
      // steps of up to 14 deg (a chord that keeps to the corridor), not 6 deg with a stop at each: it is a race. In the three chains at 621a2c7 that passed it wound
      // up at 10.5 m, a moment short of wall-1 (chargeM 7-24 m, cone 0.6 rad); in chained run 4 it reached wall-1 first,
      // walked through all three walls with no charge (0 stalls) and the fight went fail-soft. Her stand is behind wall-1,
      // so a charge that starts while she runs still meets the wall.
      // She runs it 1.2 m off wall-2 (the corridor's inner side), not down its middle: further from the Screed its cone
      // takes her about 1.5 deg sooner and the arc is shorter (f7b9471 chained run 2: at 46.2 s she stood 0.63 rad off its
      // heading at 11.6 m, 0.03 rad outside the cone, and it walked into wall-1 a moment later; run 1 made it by 0.01 rad)
      const rRun = C12.rIn + 1.2;
      const inBand = S.d >= 7.5 && S.d <= 23 && Math.abs(Math.atan2(S.side, S.ahead)) <= 0.55;
      if ((S.mode === 'come' || S.d < 52) && S.phase === 'walk' && !inBand && S.bP - want > 2.5) {
        const w = await walkTo(page, await page.evaluate(polarNW, Math.max(want, S.bP - 14), rRun), 2.5, 5);
        note(await page.evaluate(screedNow), { run: true, ok: w.ok, why: w.why ?? null });
        continue;
      }
      if (S.bP - want > 2.5) {
        const b = Math.max(want, S.bP - 6);
        await walkTo(page, await page.evaluate(polarNW, b, rMid), 1.6, 3);
      } else await sleep(150);
      continue;
    }
    // seal-1 / seal-2
    // a drink under 50 when the gourd holds one (SH.drink answers null at once on an empty gourd: at f0053bc final2 she
    // asked again every pass with 41 hp and a dry gourd, stood still after the first stall and the Screed cut three walls)
    if (st.hp < 50 && S.phase !== 'windup' && S.phase !== 'charge' && (await SH.drink(page, K, 92, 3500))) continue;
    const inLine = inLineOf(S);
    if (S.phase === 'charge') {
      // out of its line while it runs: the bow up, the first arrow ready for the stall
      if (!inLine && !S.between && S.sealsLeft.length && S.d < 24) { const v = await volley(page, K, stage, 8, { loose: Date.now() < looseUntil }); shots += v.shots.filter((q) => q.fired).length; log.push({ t: T(), volley: v }); }
      else await sleep(80);
      continue;
    }
    if (S.phase === 'windup' && !S.between && inLine && sidestepS !== S.stalls * 100 + S.cuts) {
      // its wind-up (1.2 s): 5 m further out of its line, square to its heading, to the side she already leans to
      sidestepS = S.stalls * 100 + S.cuts;
      // to the side she leans to, unless that step leaves the corridor's floor (a wall stops her short, in its path)
      const at = (sg) => ({ x: S.px + S.fz * sg * 5.5, z: S.pz - S.fx * sg * 5.5 });
      const onFloor = (q) => { const r = Math.hypot(q.x - C12.cx, q.z - C12.cz); return r > C12.rIn + 0.6 && r < C12.rOut - 0.8; };
      let sgn = S.side >= 0 ? 1 : -1;
      if (S.rP > C12.rIn - 0.5 && S.rP < C12.rOut + 0.5 && !onFloor(at(sgn)) && onFloor(at(-sgn))) sgn = -sgn;
      // (M3 fix wave) and up to 3 m further along its heading, as far as the corridor's floor goes: the charge stops on the
      // second wall, so the further she stands along its line, the further in front of its seals she is in the stall. At
      // 2e0a3cd (probe e-stall-p2) she stood 2.8 m ahead of its centre, 5.6 m to a side: the far seal's line passed the near
      // one by 0.21-0.36 m (a stand 2.8 m further on had 0.89 m), and only one arrow reached it before it walked on
      const fwd = (q, k) => ({ x: q.x + S.fx * k, z: q.z + S.fz * k });
      const k = [3, 2.5, 2, 1.5, 1, 0.5, 0].find((kk) => onFloor(fwd(at(sgn), kk)) && (kk === 0 || onFloor(fwd(at(sgn), kk / 2)))) ?? 0;
      await walkTo(page, fwd(at(sgn), k), 0.8, 2.0);
      note(await page.evaluate(screedNow), { sidestep: true, fwd: k });
      continue;
    }
    if (!S.sealsLeft.length) { await sleep(200); continue; }
    if (mayShoot(S)) {
      const v = await volley(page, K, stage, 8, { loose: Date.now() < looseUntil });
      shots += v.shots.filter((q) => q.fired).length;
      log.push({ t: T(), volley: v });
      if (v.needStand) {
        // (M3 fix wave) no clear line to a seal still on from here: a stand that has one, if a player can reach it
        // (seal round) one its body will not close first (findStand), as a player steps round to its front
        const S2 = await page.evaluate(screedNow);
        if (S2 && S2.sealsLeft.length && (await findStand(S2, { needWhy: v.needWhy }))) continue;
        // none: stand still while it is stalled or backing off (its front opens as it backs), else the ambush below
        if (S2 && (S2.phase === 'stall' || S2.backT > 0)) { await sleep(150); continue; }
      } else if (!v.shots.some((q) => q.fired)) await sleep(150);
      if (!v.needStand) continue;
    }
    // (M3 fix wave) after the seal stall, while it walks: a stand with a clear line (out of its cone, facing it) before the
    // ambush. At f5c955a (probe e-stall-p1) the far seal took one arrow as it backed off; when its line closed she went
    // back to the ambush point, it walked on and cut wall-2 and wall-3
    if (S.stalls >= 2 && S.phase === 'walk' && !S.between && (await findStand(S, { walking: true }))) continue;
    // the ambush point: 10 m in front of it and 5 m to one side, kept on corridor 1/2's floor while it is outside or in it
    const sgn = S.side >= 0 ? 1 : -1, rx = S.fz * sgn, rz = -S.fx * sgn;
    let gx = S.x + S.fx * 10 + rx * 5, gz = S.z + S.fz * 10 + rz * 5;
    if (S.rS > C12.rIn - 1) {
      const W = await page.evaluate(async (x, z) => { const W = await import('/src/world/settlements/ninewalls-layout.js'); return { b: W.bearingOf(x, z), r: Math.hypot(x - W.CENTRE.x, z - W.CENTRE.z) }; }, gx, gz);
      const r = Math.min(C12.rOut - 2.2, Math.max(C12.rIn + 1.3, W.r));
      const q = await page.evaluate(polarNW, W.b, r); gx = q.x; gz = q.z;
    }
    if (Math.hypot(gx - S.px, gz - S.pz) > 1.6) await walkTo(page, { x: gx, z: gz }, 1.2, 2.2);
    else { await page.evaluate(face, S.x, S.z); await sleep(120); }
  }
}

/** THE REST AT NINEWALLS: to the Brazier, E held to kindle it, E to sit; the dialog's selected row read off the page; Enter. */
async function driveRest(page, K) {
  const A = await page.evaluate(() => { const b = window.__CTX__.braziers?.byId?.('ninewalls'); return b ? { x: b.obj.position.x, z: b.obj.position.z, seat: b.obj.seat ? { x: b.obj.seat.x, z: b.obj.seat.z } : null } : null; });
  if (!A) return { ok: false, why: 'no Ninewalls Brazier' };
  const out = {};
  // (M2 fix wave) the Instruments that came to look stand down when the mark is taken (src/game/hour.js: docile, back
  // on their loop): she does not fight them on the way. At fa45e47 run 2 putting their lamps out cost 31 -> 4 hp here
  out.lookers = await page.evaluate(() => (window.__CTX__.systemsGame?.hour?.spawned?.lookers || []).filter((m) => m && m.alive !== false && !m._disposed).map((m) => ({ state: m.state, docile: !!m.docile })));
  // to the bowl itself (its prompt's radius is 2.6 m; f2a7b10 stopped by the seat 3 m off with no prompt up)
  // (M2 fix wave 2) by the south gate (the way she came from it to Benchmark 1): at 37ca861 chained run 3 every try of
  // the nav grid's line from the pad stopped 57 m short against the slope below the walls, and the road's 128.6 m short
  out.gate = null;
  if (Math.hypot(A.x - (await page.evaluate(where)).x, A.z - (await page.evaluate(where)).z) > 40) {
    const g = await walkSure(page, PLACES.southGate, 4, 60, K);
    out.gate = { ok: g.ok, why: g.why ?? null, tries: g.tries };
  }
  const w = await walkSure(page, A, 1.3, 60, K);
  out.walk = { ok: w.ok, why: w.why ?? null, tries: w.tries };
  await sleep(300);
  const prompt = () => page.evaluate(() => window.__CTX__.interactables?.current?.label ?? null);
  out.prompt0 = await prompt();
  const mode = () => page.evaluate(() => window.__CTX__.braziers.dialog('ninewalls')?.mode ?? null);
  out.mode0 = await mode();
  if (out.mode0 === 'kindle') {
    for (let i = 0; i < 3 && !(await page.evaluate(() => window.__CTX__.braziers.lit.has('ninewalls'))); i++) { await SH.holdE(page, K, 2600); await sleep(400); }
    out.kindled = await page.evaluate(() => window.__CTX__.braziers.lit.has('ninewalls'));
    out.prompt1 = await prompt();
  }
  out.mode1 = await mode();
  if (out.mode1 === 'refused') {
    out.refusedBy = await page.evaluate(() => window.__CTX__.braziers.dialog('ninewalls')?.by ?? null);
    // a careful player waits for the lamps to settle (up to 20 s), then tries again
    for (let i = 0; i < 20 && (await mode()) === 'refused'; i++) await sleep(1000);
  }
  await SH.holdE(page, K, 600);
  await sleep(500);
  out.dialog = await page.evaluate(() => ({ open: !!window.__CTX__.systemsGame?.present?.busy, rows: [...document.querySelectorAll('#cal-sys .sys-row')].map((r) => ({ label: r.firstChild?.textContent ?? '', sel: r.classList.contains('sel'), forecast: r.querySelector('small')?.textContent ?? '' })), refuse: document.querySelector('#cal-sys .sys-refuse')?.textContent ?? null }));
  out.shot = await shot(page, 'l3-rest-dialog');
  out.hour0 = await page.evaluate(() => +window.__CTX__.environment.time.toFixed(3));
  out.saves0 = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); const r = n ? S.latest(n) : null; return r ? { kind: r.kind, reason: r.reason, savedAt: r.savedAt } : null; });
  await K.tap('Enter');
  for (let i = 0; i < 30; i++) { await sleep(300); if (await page.evaluate(() => !window.__CTX__.braziers.resting && !window.__CTX__.systemsGame.present.busy)) break; }
  await sleep(800);
  out.hour1 = await page.evaluate(() => +window.__CTX__.environment.time.toFixed(3));
  out.saves1 = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); const r = n ? S.latest(n) : null; return r ? { kind: r.kind, reason: r.reason, savedAt: r.savedAt, hour: r.hour } : null; });
  // the rest writes the NAMED record; the stage after it writes its checkpoint at once, so the newest is that checkpoint
  out.named1 = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); const r = n ? S.read(n, 'named') : null; return r ? { kind: r.kind, reason: r.reason, savedAt: r.savedAt, hour: r.hour } : null; });
  out.namedSave = !!out.named1 && out.named1.reason === 'brazier' && out.named1.savedAt > (out.saves0?.savedAt ?? 0);
  // she stands up from the seat
  await K.tap('KeyW'); await sleep(300);
  return out;
}

/**
 * (M2 fix wave 2) A CAREFUL START: leg 2 begins where the slice ended, at Saltrow. Under 60 hp she drinks; still under 60
 * with the gourd dry, she rests at her cistern's Brazier first (the dialog's first row, dawn: a rest refills the
 * gourds, BIBLE 17) and drinks to full. At d25575a chained run 3 the slice ended at 11 hp with a dry gourd, she set out
 * for the Holds like that and the terrace Plumb's Sightline killed her on the way to Oro.
 */
// (M2 exit, area E) `gourdBelow`: she also rests when the drink leaves less than that in the gourd. At 96daf23 chained
// run 5 leg 2 began at 46 hp with 47 in the gourd: the drink took her to 93 and emptied it, and she went up to the
// terrace topple with a dry gourd (the Sightline and the herd took 112 hp; dead at 'plumb-2'). Leg 2 asks for 30
// (M2 exit, area E, HR8) `walkS`: the seconds a try of the walk to the cistern may take (leg 3 starts 500 m from it)
async function restIfLow(page, K, { gourdBelow = 0, walkS = 60 } = {}) {
  const s0 = await page.evaluate(SH.probe);
  if (s0.hp == null || (s0.hp >= 60 && (s0.gourd ?? 0) >= gourdBelow)) return null;
  const out = { hp0: s0.hp, gourd0: s0.gourd ?? null, hour0: await page.evaluate(() => +window.__CTX__.environment.time.toFixed(3)) };
  if (s0.hp < 98) out.drink0 = await SH.drink(page, K, 98);
  { const s1 = await page.evaluate(SH.probe); if (s1.hp >= 60 && (s1.gourd ?? 0) >= gourdBelow) return out; }
  const A = await page.evaluate(() => { const b = window.__CTX__.braziers?.byId?.('cistern'); return b ? { x: b.obj.position.x, z: b.obj.position.z } : null; });
  if (!A) return { ...out, why: 'no cistern Brazier' };
  const w = await walkSure(page, A, 1.3, walkS, null);
  out.walk = { ok: w.ok, why: w.why ?? null, tries: w.tries };
  await sleep(300);
  await SH.holdE(page, K, 600);
  await sleep(600);
  out.dialog = await page.evaluate(() => ({ open: !!window.__CTX__.systemsGame?.present?.busy, rows: [...document.querySelectorAll('#cal-sys .sys-row')].map((r) => ({ label: r.firstChild?.textContent ?? '', sel: r.classList.contains('sel') })) }));
  await K.tap('Enter');
  for (let i = 0; i < 40; i++) { await sleep(300); if (await page.evaluate(() => !window.__CTX__.braziers.resting && !window.__CTX__.systemsGame.present.busy)) break; }
  await sleep(800);
  await K.tap('KeyW'); await sleep(300);
  out.drink1 = await SH.drink(page, K, 98, 9000);
  const s1 = await page.evaluate(SH.probe);
  Object.assign(out, { hp1: s1.hp, gourd1: s1.gourd ?? null, hour1: await page.evaluate(() => +window.__CTX__.environment.time.toFixed(3)) });
  return out;
}

/** CALIMA AT NOON, AND THE CROSSING: the weather read until it is calima (asked for at noon), then to the Malpais edge. */
async function driveCross(page) {
  const out = {};
  const t0 = Date.now();
  // (M2 fix wave) she sets off at once (the calima is asked for the first frame of the window and comes on as she walks):
  // at fa45e47 the walk to the edge was 64 s of play, 0.78 game hours, and the window is one hour
  for (let i = 0; i < 4; i++) { const w = await page.evaluate(() => ({ asked: window.__CTX__.systemsGame?.hour?._calimaAsked ?? null, weather: window.__CTX__.environment.weather, calimaW: +(window.__CTX__.environment.weatherParams?.calima ?? 0).toFixed(2), hour: +window.__CTX__.environment.time.toFixed(3) })); out.weather = w; if (w.asked) break; await sleep(500); }
  out.askedAfterS = +((Date.now() - t0) / 1000).toFixed(1);
  const at = await page.evaluate(() => { const H = window.__CTX__.systemsGame?.hour; H?._malpaisEdge?.(); return window.__CTX__.systemsGame.A['malpais-edge'] ?? null; });
  if (!at) return { ...out, ok: false, why: 'no Malpais edge anchor' };
  out.anchor = at;
  out.walk = await walkSure(page, at, 4, 120);
  out.reached = await waitReached(page, TRUE_GROUND_ID, 'calima-cross', 6000);
  out.calimaW = await page.evaluate(() => +(window.__CTX__.environment.weatherParams?.calima ?? 0).toFixed(2));
  out.shot = await shot(page, 'l3-calima-edge');
  return out;
}

/** READ THE TRANSIT: the Alidade up (V), the look onto the far form's head and held; the card read off the page. */
async function driveTransit(page, K) {
  const out = {};
  const head = await page.evaluate(() => { const H = window.__CTX__.systemsGame?.hour; const f = H?._transitFar?.(); return f?.head ? { x: f.head.x, y: f.head.y, z: f.head.z, standIn: !!f.standIn } : null; });
  if (!head) return { ok: false, why: 'no far form to read' };
  out.far = head;
  if (!(await page.evaluate(() => !!window.__CTX__.sighting?.on))) { await K.tap('KeyV'); await sleep(900); }
  for (let i = 0; i < 12; i++) {
    out.aim = await page.evaluate(aimPoint, head.x, head.y, head.z, 0.5);
    await sleep(250);
    if (await page.evaluate(() => !!window.__CTX__.quests['true-ground'].report().reached.includes('read-transit'))) break;
  }
  out.card = await page.evaluate(() => ({ line: document.querySelector('#cal-sys .sys-far b')?.textContent ?? null, on: !!document.querySelector('#cal-sys .sys-far.on'), hour: +window.__CTX__.environment.time.toFixed(3) }));
  out.shot = await shot(page, 'l3-transit-card');
  if (await page.evaluate(() => !!window.__CTX__.sighting?.on)) { await K.tap('KeyV'); await sleep(300); }
  return out;
}

/* ------------------------------------------------------------------ one leg in its own launch */

async function boot(page, leg, startRec = null) {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
  // the fixture, written as a save on disk is: into the store, then the game opened again (the title reads it at boot)
  const rec = startRec ? { ...startRec, savedAt: Date.now() } : { ...fixture(leg, leg === 2 && FROM ? { from: FROM } : {}), savedAt: Date.now() };
  if (!startRec && START_HP != null) rec.vitals = { ...rec.vitals, health: START_HP, ...(START_GOURD != null ? { gourd: START_GOURD } : {}) };
  const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, rec);
  if (!wrote?.ok) throw new Error(`fixture ${leg} not written: ${JSON.stringify(wrote)}`);
  await page.goto('about:blank', { waitUntil: 'load', timeout: 30000 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
  await sleep(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
  await sleep(300);
  const cont = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.mn-title-item')].find((x) => /CONTINUE/.test(x.textContent));
    if (!b || b.disabled) return 'no CONTINUE on the title';
    b.click();
    const go = document.querySelector('.gs-slot.cont .gs-slot-go');
    if (!go) return 'no marked slot card';
    go.click();
    return null;
  });
  if (cont) throw new Error(`continue: ${cont}`);
  await page.waitForFunction(() => window.__CTX__?.state === 'playing', { timeout: 60000, polling: 50 });
  await sleep(2000);
  return rec;
}

async function runLeg(leg, startRec = null) {
  const L = { leg, from: startRec ? `the record leg ${leg - 1} left (${startRec.kind} '${startRec.reason}', hour ${startRec.hour})` : `fixture(${leg})`, beats: [], rows: {}, console: [], error: null };
  let vite = null, browser = null, profile = null, slotTaken = false;
  const t0 = Date.now();
  try {
    // the leg before's Vite (its own, or slice-hour's) takes a few seconds to let the port go after its SIGTERM
    for (let i = 0; i < 60 && (await portOpen(PORT)); i++) await sleep(500);
    if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
    const slot = await takeMachineSlot({ who: `systems first-hour leg ${leg} ${PORT}`, waitS: SLOT_WAIT_S, log });
    if (!slot.ok) throw new Error(slot.why);
    slotTaken = true;
    L.slotTakenAt = new Date().toISOString();
    vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
    for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
    if (!(await portOpen(PORT))) throw new Error(`vite did not open ${PORT}`);
    installProfileCleanup();
    profile = profileDir(PORT);
    const tC = Date.now();
    browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940',
        '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
    page.on('console', (m) => { if (m.type() === 'error') L.console.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => L.console.push(`pageerror: ${String(e).slice(0, 300)}`));
    await page.evaluateOnNewDocument(installHitch);
    await page.evaluateOnNewDocument(installParts);
    await page.evaluateOnNewDocument(`window.__aimPoint = ${SH.aimPoint.toString()};`);
    await page.evaluateOnNewDocument(`window.__sealGeom = ${sealGeom.toString()};`);
    await page.evaluateOnNewDocument(`window.__sealSturdy = (mi, part, stand = null) => (${sealSturdy.toString()})(mi, part, stand, ${STURDY_ROT}, ${STURDY_BACK});`);
    const K = SH.keys(page);
    const rec = await boot(page, leg, startRec);
    if (CPU_THROTTLE != null) {
      const cdp = await page.createCDPSession();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE });
      L.cpuThrottle = CPU_THROTTLE; log(`leg ${leg}: CPU throttled ${CPU_THROTTLE}x (R-M4-48)`);
    }
    const tPlay = Date.now();
    await page.evaluate(() => { window.__hitchBeat = 'continued'; });
    const T = () => +((Date.now() - tPlay) / 1000).toFixed(1);
    // the crossings the regions seam fires from here on
    // what hurt her, and when (each 'player-damage' with its source's kind): a beat's numbers carry its share
    // (seal round) each one LANDED (hp she lost: `lost`, after the game's own damageIn and the Windwall's guard), DODGED
    // (the roll's i-frames: the game's 'player-evaded', fired inside player.takeDamage, which the player's own
    // 'player-damage' listener runs before this one) or GUARDED (nothing through, no roll). `n` is the blow as sent.
    await page.evaluate(() => {
      const C = window.__CTX__;
      window.__dmg = [];
      let evaded = false, base = C.player?.health ?? null;
      C.events.on('player-evaded', () => { evaded = true; });
      const frame = () => { base = C.player?.health ?? base; requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
      C.events.on('player-damage', (e) => {
        const f = e?.from, P = C.player?.position, hp = C.player?.health ?? null;
        const lost = base != null && hp != null ? Math.max(0, Math.round(base - hp)) : null;
        const how = evaded ? 'dodged' : lost > 0 ? 'landed' : 'guarded';
        // (M4 w0g fix) why no roll took it: her state and keys as it landed, the blow's own windup id (sid: set when a
        // dodger saw its windup), and what the dodger last saw (window.__dodgeWatch; null when no dodger was running)
        const pl = C.player, I = C.input, W = window.__dodgeWatch, nowS = performance.now() / 1000;
        const keys = I?.isDown ? ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ControlLeft'].filter((k) => I.isDown(k)).map((k) => k.replace(/^Key|Left$/g, '')).join('') : null;
        const drv = { beat: window.__hitchBeat ?? null, rolling: !!pl?.dodging, rollT: pl?.dodging ? +(pl._dodgeTime ?? 0).toFixed(2) : null, aiming: !!pl?.aiming, sprint: !!pl?.sprinting, mantle: !!pl?.mantling, keys,
          seen: f?._attack?.__sid ?? null, watch: W ? { ...W, ago: +(nowS - W.t).toFixed(2) } : null };
        window.__dmg.push({ t: +(performance.now() / 1000).toFixed(1), kind: f?.kind ?? e?.source ?? e?.type ?? '?', n: Math.round(e?.amount ?? 0), how, lost: evaded ? 0 : lost, atk: f?._attack?.kind ?? null, st: f?.state ?? null, d: f?.position && P ? +Math.hypot(f.position.x - P.x, f.position.z - P.z).toFixed(1) : null, drv });
        evaded = false; base = hp;
      });
    });
    await page.evaluate(() => { window.__regionEv = []; const C = window.__CTX__; for (const k of ['enter', 'leave', 'approach', 'depart']) C.events.on(`region-${k}`, (e) => window.__regionEv.push({ k, region: e.region, t: +(performance.now() / 1000).toFixed(2), depth: e.depth })); window.__t0 = performance.now() / 1000; });
    L.start = { ...(await page.evaluate(where)), hour: await page.evaluate(() => window.__CTX__.environment.time), regions: await page.evaluate(() => window.__CTX__.engine.regionStatus?.() ?? null), fixtureAt: rec.position, shot: await shot(page, `l${leg}-00-continued`) };
    L.rows.continued = { pass: Math.hypot(L.start.x - rec.position.x, L.start.z - rec.position.z) < 0.5 && Math.abs(L.start.hour - rec.hour) < 0.05,
      dxz: +Math.hypot(L.start.x - rec.position.x, L.start.z - rec.position.z).toFixed(3), hour: +L.start.hour.toFixed(3) };
    if (leg === 2 && !(FROM && !startRec)) L.prep = await restIfLow(page, K, { gourdBelow: 30 });
    const stages = beatsOf(leg);
    const qid = leg === 2 ? SCAR_ID : TRUE_GROUND_ID;
    let k = 0, driveOn = true;
    const skipTo = leg === 2 && FROM && !startRec ? stages.findIndex((q) => q.id === FROM) : -1;
    for (const st of stages) {
      if (skipTo > 0 && stages.indexOf(st) < skipTo) { L.beats.push({ leg, beat: st.id, ok: false, skipped: true, why: `not run: --from ${FROM}` }); continue; }
      if ((Date.now() - tC) / 1000 > LEG_BUDGET_S) { L.beats.push({ leg, beat: st.id, ok: false, why: `not run: the leg's ${LEG_BUDGET_S} s cap` }); continue; }
      const bt0 = T();
      const played = {};
      await page.evaluate((id) => { if (window.__hp) window.__hp.beatMin = Infinity; window.__hitchBeat = id; }, st.id);
      // (M3 fix wave, HR8) a drink before a beat under 60 hp, as a player tops up between fights (SH.drink: Q held, at once
      // null on a dry gourd). At e068546 chained run 1 she came to the Screed at 27 hp from the walk to Oro (a Tiller's
      // trample and hopper burst) and started leg 3 at 27: the Pegs at Benchmark 1 took her to 11, 1135 frames under 25
      // (not inside the fight: seal-1 and seal-2 start in the Screed's stall, where driveScreed drinks under 50 itself)
      if (driveOn && (leg === 2 || leg === 3) && st.id !== 'seal-1' && st.id !== 'seal-2' && (await page.evaluate(where)).hp < 60) played.topUp = await SH.drink(page, K, 98, 4000).catch((e) => ({ error: String(e).slice(0, 120) }));
      // (M2 exit, area E, HR8) leg 3, still under 60 before the walk to Benchmark 1 or its survey (the drink above answered
      // null on a dry gourd): she rests at her cistern's Brazier first (restIfLow), as leg 2 does. No other Brazier is open
      // there (Ninewalls' is locked until 'rest-noon'); no medicinal plant grows above 26 m (src/items/gather.js), and the
      // Holds stand at 95; F casts a pot once Oro's are hers, not the Vigour Draught. At c9f130e chained run 2 leg 3 began
      // at 40 hp with a dry gourd and the Pegs at Benchmark 1 took her to 23; at 468ce7e a probe of leg 3 at 40 hp and a dry
      // gourd found no plant within 90 m and fell to 22
      if (driveOn && leg === 3 && (st.id === 'scar' || st.id === 'survey')) played.care = await restIfLow(page, K, { walkS: 150 }).catch((e) => ({ error: String(e).slice(0, 160) }));
      if (!driveOn) played.notDriven = 'a beat before it did not pass';
      else if (st.id === 'walk') {
        await page.evaluate(() => window.__hitchMark('walk-start'));
        // (M2 wave 2, area B, the smallest change: the walk in) Ninewalls publishes its road (settlements.ninewalls.road: the
        // west face's switchback, the bible's graded 256 m). She walks to its foot on the nav grid, up it point by point (about
        // every 6 m, as a player keeps to a road), then on to the village; with no road, the nav grid all the way as before
        played.walk = await walkRoad(page, PLACES.ninewalls, 30, 150);
        await page.evaluate(() => window.__hitchMark('walk-end'));
        played.hitch = await page.evaluate(() => { const M = window.__hitch.marks, a = M.at(-2), b = M.at(-1); return { frames: b.n - a.n, over33: b.over33 - a.over33, over50: b.over50 - a.over50, maxMsSoFar: +b.max.toFixed(1) }; });
        played.regionEvents = await page.evaluate(() => window.__regionEv.map((e) => ({ ...e, t: +(e.t - window.__t0).toFixed(1) })));
        const enter = played.regionEvents.find((e) => e.k === 'enter' && e.region === 'holds');
        played.enterHolds = enter ? { t: enter.t, depth: enter.depth } : null;
        played.approachHolds = played.regionEvents.find((e) => e.k === 'approach' && e.region === 'holds')?.t ?? null;
      } else if (st.id === 'scar') {
        played.walk = await walkSure(page, PLACES.b1, 4, 90, K);
      } else if (st.id === 'herd') {
        played.lee = await driveLee(page, 60);
      } else if (st.id === 'survey') {
        played.resurvey = await driveResurvey(page);
        played.alidade = await page.evaluate(() => ({ on: !!window.__CTX__.sighting?.on }));
      } else if (st.id === 'plumb-2') {
        played.topple = await driveTopple(page, K);
      } else if (st.id === 'barbed') {
        played.barbed = await driveBarbed(page, K);
      } else if (st.id === 'oro') {
        played.oro = await driveOro(page, K);
      } else if (st.id === 'stall' || st.id === 'seal-1' || st.id === 'seal-2') {
        // the seals are one fight: seal-1's drive runs until both are off (or the fight ends), seal-2 reads what it did
        if (st.id !== 'seal-2' || !(await page.evaluate(() => window.__CTX__.quests['the-scar'].report().reached.includes('seal-2')))) played.screed = await driveScreed(page, K, st.id, st.id === 'stall' ? 150 : 120);
        if (st.id === 'seal-2') played.checkpoint = await waitReached(page, SCAR_ID, 'seal-2', 3000);
      } else if (st.id === 'rest-noon') {
        played.rest = await driveRest(page, K);
      } else if (st.id === 'calima-cross') {
        played.cross = await driveCross(page);
      } else if (st.id === 'read-transit') {
        played.transit = await driveTransit(page, K);
      } else if (st.id === 'fade') {
        // the line comes off the walls after the re-survey: wait for the stage (up to 8 s)
        played.fadeWait = await waitReached(page, qidOf(leg), 'fade', 8000);
        await page.evaluate(async () => {
          try { const W = await import('/src/world/settlements/ninewalls-layout.js'); window.__wallsPainted = (W.WALLS || []).filter((w) => W.wallState?.(w.id)?.painted).length; } catch { window.__wallsPainted = null; }
        });
      }
      // (seal round) split: `landed` (hp lost, by source and by attack), `dodged` and `guarded` (the blows as sent); `by`
      // and `atk` stay every blow as sent, as before
      played.hurt = await page.evaluate(() => {
        const D = window.__dmg.splice(0), by = {}, atk = {};
        const part = () => ({ n: 0, hp: 0, by: {}, atk: {} });
        const split = { landed: part(), dodged: part(), guarded: part() };
        for (const d of D) {
          by[d.kind] = (by[d.kind] || 0) + d.n; const k = `${d.kind}:${d.atk}`; atk[k] = (atk[k] || 0) + d.n;
          const q = split[d.how] ?? split.landed, v = d.how === 'landed' ? (d.lost ?? d.n) : d.n;
          q.n++; q.hp += v; q.by[d.kind] = (q.by[d.kind] || 0) + v; q.atk[k] = (q.atk[k] || 0) + v;
        }
        return { by, atk, n: D.length, ...split, all: D.slice(-30) };
      });
      const pr = await page.evaluate(beatProbe, st.id, qid, PLACES, TRANSIT_CARD);
      const hpMin = await page.evaluate(() => (window.__hp && Number.isFinite(window.__hp.beatMin) ? Math.round(window.__hp.beatMin) : null));
      const b = { leg, beat: st.id, ok: pr.ok, why: pr.why, hp: pr.hp, hpMin, t: T(), seconds: +(T() - bt0).toFixed(1), hour: pr.hour, at: pr.at, region: pr.region, numbers: { ...pr.numbers, ...played } };
      b.shot = await shot(page, `l${leg}-${String(++k).padStart(2, '0')}-${st.id}`);
      L.beats.push(b);
      log(`leg ${leg} ${st.id}: ${b.ok ? 'PASS' : 'FAIL'} hp ${b.hp} t ${b.t} s ${b.why ? `(${b.why.slice(0, 160)})` : ''}`);
      if (st.id === 'survey' && played.alidade?.on) { await page.keyboard.press('KeyV'); await sleep(400); }
      // a beat that did not pass stops the leg's driving: the beats after it wait on it (each still probed and named)
      if (!b.ok) driveOn = false;
    }
    L.hitch = await page.evaluate(() => { const H = window.__hitch; return { frames: H.n, s: +(H.ms / 1000).toFixed(1), maxMs: +H.max.toFixed(1), over33: H.over33, over50: H.over50, long: H.long, at0: H.at0 || null }; });
    L.hitch.long = L.hitch.long.map((q) => ({ ...q, tPlay: +((q.at - (L.hitch.at0 || tPlay)) / 1000).toFixed(1) }));
    // (R-M4-16) the part timer's reach: how many of her methods it timed, in which classes (0: a slow Player.update is
    // named only by the system)
    L.hitch.partTimer = await page.evaluate(() => (window.__fc ? { wrapped: window.__fc.wrapped, classes: window.__fc.classes.slice(0, 40) } : null)).catch(() => null);
    // (M3 fix wave) HR8 between the beats: her lowest hp on any frame of the leg in play (window.__hp, installHitch)
    L.hp = await page.evaluate(() => { const P = window.__hp; return P ? { frames: P.n, min: Number.isFinite(P.min) ? Math.round(P.min) : null, minT: P.minT, under25Frames: P.under25 } : null; }).catch(() => null);
    // (M3 fix wave) the late audio bank's log from real play (GameAudio.lateAudit: every late set's decode and first ask,
    // the leads, any set asked for before it was decoded)
    L.lateAudit = await page.evaluate(() => window.__CTX__.audio?.lateAudit?.() ?? null).catch((e) => ({ error: String(e).slice(0, 200) }));
    // the record this leg leaves (the next leg's start with --chain): the store's newest, as CONTINUE would load it
    L.endRecord = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); return n ? S.latest(n) : null; }).catch(() => null);
    L.endRecordAt = L.endRecord ? { kind: L.endRecord.kind, reason: L.endRecord.reason, hour: L.endRecord.hour, x: L.endRecord.position?.x, z: L.endRecord.position?.z } : null;
    L.hour = await page.evaluate(() => window.__CTX__.systemsGame?.hour?.report?.() ?? null).catch(() => null);
    L.end = { ...(await page.evaluate(where)), regions: await page.evaluate(() => window.__CTX__.engine.regionStatus?.() ?? null), systemErrors: await page.evaluate(() => (window.__GAME__?.systemErrors || []).map((e) => `${e.key}: ${e.message}`).slice(0, 8)) };
  } catch (e) {
    L.error = String(e?.stack || e).slice(0, 1200);
    log(`leg ${leg} error: ${L.error.slice(0, 300)}`);
  } finally {
    L.chromeSeconds = Math.round((Date.now() - t0) / 1000);
    try { await browser?.close(); } catch { /* */ }
    if (profile) disposeProfile(profile);
    if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } }
    if (slotTaken) releaseMachineSlot(log);
  }
  const done = L.beats.filter((b) => b.ok).length;
  L.passed = `${done}/${beatsOf(leg).length}${L.beats.some((b) => b.skipped) ? ` (from ${FROM})` : ''}`;
  return L;
}
const beatsOf = (leg) => (leg === 2 ? SCAR_STAGES : TRUE_GROUND_STAGES);

/** (M2 exit, area E) one leg's hitch totals in one shape: legs 2 and 3 from their page, leg 1 from the slice's segments. */
function hitchSum(L) {
  const H = L.hitch;
  if (!H) return null;
  if (L.leg === 1) {
    const T = H.total;
    if (!T) return null;
    // whole: the slice took a segment for every page document it played in (new-game, to-sight once it reached sight, run)
    const tags = (H.segments || []).map((x) => x.tag);
    const whole = tags.includes('new-game') && tags.includes('run') && (tags.includes('to-sight') || !(L.reached || []).includes('sight'));
    return { frames: T.frames, s: T.s, over33: T.over33, over50: T.over50, maxMs: T.maxMs, segs: tags, whole,
      long: (T.long || []).map((q) => ({ ms: q.ms, tPlay: q.tPlay ?? null, beat: q.stage ?? null, seg: q.seg, at: q.at ?? null })) };
  }
  return { frames: H.frames, s: H.s ?? null, over33: H.over33, over50: H.over50, maxMs: H.maxMs, whole: true, long: (H.long || []).map((q) => ({ ms: q.ms, tPlay: q.tPlay ?? null, beat: q.beat, at: q.at ?? null, parts: q.parts ?? null, heapD: q.heapD ?? null })) };
}

/* ------------------------------------------------------------------ leg 1: the slice, as its own run */

function runLeg1() {
  return new Promise((resolve) => {
    const t0 = Date.now();
    // (M4 runners) the child gets the late-shader preload on its own command line, writing into this run's folder
    // (late-check.mjs): until then it had it only when NODE_OPTIONS carried it, and leg 1 went unchecked without a word
    const cx = childExec([path.join(REPO, 'tools/gates/systems/slice-hour.mjs'), '--port', String(PORT), '--run-only', '--label', `${LABEL}-leg1`, '--slot-wait', String(SLOT_WAIT_S), ...(args.includes('--wall-probe') ? ['--wall-probe'] : [])]);
    const child = spawn(process.execPath, cx.args, { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'], env: cx.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
    child.stderr.on('data', (d) => { out += d; process.stderr.write(d); });
    child.on('close', (code) => {
      const m = /report: (\S+report\.json)/.exec(out);
      const L = { leg: 1, from: 'New Game', exit: code, chromeSeconds: Math.round((Date.now() - t0) / 1000), report: m ? m[1] : null, beats: [] };
      if (m && existsSync(m[1])) {
        const r = JSON.parse(readFileSync(m[1], 'utf8'));
        L.beats = (r.beats || []).map((b) => ({ leg: 1, beat: b.stage, ok: !!b.ok, why: b.ok ? null : (b.why || r.why || 'stopped'), hp: b.hp ?? null, hpMin: b.hpMin ?? null, seconds: b.seconds ?? null }));
        L.hp = r.hp ?? null; L.lateAudit = r.lateAudit ?? null;
        L.reached = r.spine?.reached ?? null; L.stoppedAt = r.stoppedAt; L.why = r.why; L.hitch = r.hitch ?? null; L.rows = Object.fromEntries(Object.entries(r.rows || {}).map(([k, v]) => [k, v?.pass ?? v?.ok ?? null]));
        L.chromeSeconds = r.chromeSeconds ?? L.chromeSeconds;
        L.endRecord = r.finalRecord ?? null;
        L.endRecordAt = r.finalRecord ? { kind: r.finalRecord.kind, reason: r.finalRecord.reason, hour: r.finalRecord.hour } : null;
      }
      const ok = L.beats.filter((b) => b.ok).length;
      L.passed = `${ok}/14`;
      resolve(L);
    });
  });
}

/* ------------------------------------------------------------------ main */

// (M4 w0c fix) every leg without --chain is refused before it takes Chrome time (run-counts.mjs); the report says
// whether the run counts for the row, and why not
if (!guardUnchained({ legs: LEGS, all: [1, 2, 3], chain: CHAIN, args, row: 'A-first-hour', log })) process.exit(2);
report.countsWhy = whyNotCounted({ legs: LEGS, all: [1, 2, 3], chain: CHAIN, dirty, probes: { '--from': !!FROM, '--start-hp': START_HP != null, '--start-gourd': START_GOURD != null } });
report.counts = report.countsWhy.length === 0;
if (!report.counts) log(`this run does NOT count for A-first-hour: ${report.countsWhy.join('; ')}`);
mkdirSync(runDir, { recursive: true });
// (M4 runners) A-late-programs in every leg, or no run: the preload is loaded here, before the first launch
const lateArm = await armLateCheck({ dir: path.join(runDir, 'late-programs') });
if (!lateArm.ok) { log(`REFUSED: ${lateArm.why}`); process.exit(2); }
log(`late-shader check: ${lateArm.how}, every leg, into ${lateArm.dir}`);
report.lateCheck = { dir: lateArm.dir, how: lateArm.how };
const legWindows = [];
const stopGuard = writeOnStop({ report, file: path.join(runDir, 'report.json'), log });
try {
  let carry = null;
  for (const leg of LEGS) {
    // (M3 fix wave) a chain whose leg before left no record stops here: at 88c5c4c leg 1 timed out waiting for slot1 and
    // leg 2 would have started from its fixture, a run that only looks chained
    // and one whose leg before did not pass all its beats stops too: at ae888fc chained run 1 the slice stopped at 'climb'
    // and legs 2 and 3 started from its mid-slice record ("not built" on all 14)
    const before = report.legs.at(-1);
    const why = !carry ? 'the leg before left no record' : before && (() => { const m = /^(\d+)\/(\d+)/.exec(before.passed || ''); return !m || +m[1] < +m[2]; })() ? `the leg before stopped (${before.passed})` : null;
    if (CHAIN && leg !== LEGS[0] && why) { log(`leg ${leg}: not run (${why})`); legWindows.push({ leg, from: new Date().toISOString(), to: new Date().toISOString(), ran: false }); report.legs.push({ leg, notRun: why, beats: [], passed: `0/${leg === 2 ? SCAR_STAGES.length : TRUE_GROUND_STAGES.length}` }); carry = null; continue; }
    log(`leg ${leg}${CHAIN && carry ? ' (from the record the leg before left)' : ''}`);
    const win = { leg, from: new Date().toISOString(), to: null };
    legWindows.push(win);
    const L = leg === 1 ? await runLeg1() : await runLeg(leg, CHAIN ? carry : null);
    win.to = new Date().toISOString();
    carry = L.endRecord ?? null;
    if (L.endRecord) { L.endRecord = undefined; }
    report.legs.push(L);
    writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
  }
} finally {
  const all = report.legs.flatMap((l) => l.beats);
  const want = (LEGS.includes(1) ? 14 : 0) + (LEGS.includes(2) ? SCAR_STAGES.length : 0) + (LEGS.includes(3) ? TRUE_GROUND_STAGES.length : 0);
  report.beats = `${all.filter((b) => b.ok).length}/${want}`;
  report.chromeSeconds = report.legs.reduce((s, l) => s + (l.chromeSeconds || 0), 0);
  // (M2 exit, area E) C5 whole: each leg's hitch totals and every frame over 33 ms with its time in the leg's play and its
  // beat (leg 1 from every page document of the slice run, slice-hour.mjs hitch.total), then the run's
  for (const l of report.legs) l.hitchSum = hitchSum(l);
  const legsH = report.legs.map((l) => l.hitchSum).filter(Boolean);
  if (legsH.length) {
    const s = legsH.reduce((a, h) => a + h.s, 0), over33 = legsH.reduce((a, h) => a + h.over33, 0), over50 = legsH.reduce((a, h) => a + h.over50, 0);
    report.hitch = { bar: 'C5 (TECH 9.1): 0 frames over 50 ms, at most 3 over 33 ms per 10 minutes of play', legs: legsH.length, frames: legsH.reduce((a, h) => a + h.frames, 0),
      s: +s.toFixed(1), min: +(s / 60).toFixed(2), over33, over50, maxMs: Math.max(0, ...legsH.map((h) => h.maxMs)), over33Per10Min: s ? +(over33 * 600 / s).toFixed(2) : null,
      long: report.legs.flatMap((l) => (l.hitchSum?.long || []).map((q) => ({ leg: l.leg, ...q }))) };
    // graded only on a whole run: every leg asked for played (a chain that stopped is not C5's 10 minutes)
    report.hitch.complete = legsH.length === LEGS.length && legsH.every((h) => h.whole !== false);
    report.hitch.pass = report.hitch.complete && over50 === 0 && s > 0 && over33 * 600 / s <= 3;
  }
  // (R-M4-16) the cause of every frame over 50 ms (and, to read, every frame over 33 ms), from the preload's record of the
  // frame and the parts timed inside her update: tools/gates/systems/frame-cause.mjs. A frame over 50 ms whose cause
  // cannot be named is counted in `unnamed`
  if (report.hitch) {
    const recs = preloadFrames(lateArm.dir);
    const c50 = nameCauses(report.hitch.long, recs, 50), c33 = nameCauses(report.hitch.long, recs, 33.4);
    report.hitch.causes = { rule: 'R-M4-16: every frame over 50 ms names its cause (what was building, loading, uploading or collecting, the game\'s own code, or the browser outside the game)',
      over50: c50.frames.map((f) => ({ leg: f.leg, beat: f.beat, ms: f.ms, tPlay: f.tPlay, cause: f.cause.cause, words: f.cause.words, parts: f.parts ?? null, record: f.record })),
      unnamed: c50.unnamed, named: c50.unnamed === 0,
      over33: c33.frames.map((f) => ({ leg: f.leg, beat: f.beat, ms: f.ms, tPlay: f.tPlay, cause: f.cause.cause, words: f.cause.words })) };
  }
  // (M4 runners) the late-shader row, leg by leg, from every file the preload wrote (this process's and leg 1's child's)
  for (const w of legWindows) w.to ||= new Date().toISOString();
  report.latePrograms = gradeLate({ dir: lateArm.dir, legs: legWindows });
  const lows = report.legs.map((l) => l.hp?.min).filter((v) => v != null);
  report.hr8 = { bar: 'hp never under 25 on any frame in play (HR8)', lowest: lows.length ? Math.min(...lows) : null, pass: lows.length === report.legs.length && lows.every((v) => v >= 25) };
  // (R-M4-94) legs 2 and 3's planned walks (leg 1's are in its own child report and log)
  report.ways = { planned: WAYS.planned, unstuck: WAYS.unstuck, aside: WAYS.aside, stalls: WAYS.stalls, log: WAYS.log };
  writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
  stopGuard.done();
  log(`report: ${path.join(runDir, 'report.json')} (${report.counts ? 'counts for the row' : `does NOT count: ${report.countsWhy.join('; ')}`})`);
  for (const l of report.legs) log(`leg ${l.leg}: ${l.passed}${l.error ? ` (error: ${l.error.slice(0, 120)})` : ''}; lowest hp ${l.hp?.min ?? '?'} (${l.hp?.under25Frames ?? '?'} frames under 25); late bank ${l.lateAudit ? `${l.lateAudit.state}, ${l.lateAudit.asked} asked, ${(l.lateAudit.missed || []).length} missed` : 'not read'}`);
  for (const l of report.legs) if (l.hitchSum) log(`leg ${l.leg} hitch: ${l.hitchSum.frames} frames in ${l.hitchSum.s} s, ${l.hitchSum.over33} over 33 ms, ${l.hitchSum.over50} over 50 ms, max ${l.hitchSum.maxMs} ms${l.hitchSum.whole === false ? ' (NOT WHOLE: a document of the slice was not taken)' : ''}${l.hitchSum.long.length ? `: ${l.hitchSum.long.map((q) => `${q.ms} ms at ${q.tPlay ?? '?'} s (${q.beat ?? '?'})`).join('; ')}` : ''}`);
  if (report.hitch) log(`hitch, the whole run (C5): ${report.hitch.frames} frames in ${report.hitch.min} min, ${report.hitch.over33} over 33 ms (${report.hitch.over33Per10Min} per 10 min), ${report.hitch.over50} over 50 ms, max ${report.hitch.maxMs} ms: ${!report.hitch.complete ? `not graded (${legsH.length} of ${LEGS.length} legs played)` : report.hitch.pass ? 'PASS' : 'FAIL'}`);
  if (report.hitch?.causes) {
    for (const f of report.hitch.causes.over33) log(`slow frame, leg ${f.leg} ${f.beat ?? '?'} at ${f.tPlay ?? '?'} s: ${f.words}`);
    log(`R-M4-16: ${report.hitch.causes.over50.length} frame(s) over 50 ms, ${report.hitch.causes.unnamed} with no named cause${report.hitch.causes.unnamed ? ' (FAIL: each must be named)' : ''}`);
  }
  log(`legs 2-3 ${wayLine()}`);
  log(`beats ${report.beats}; ${report.chromeSeconds} s of Chrome; HR8 lowest hp ${report.hr8.lowest} (${report.hr8.pass ? 'PASS' : 'FAIL'})`);
  log(lateLine(report.latePrograms));
}
