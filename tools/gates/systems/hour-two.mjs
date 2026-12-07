#!/usr/bin/env node
/**
 * A-hour-two, THE SKELETON (Milestone 3 §3.6, area E's HT0 and HT1): hour two as three legs (4, 5, 6: the first hour's
 * numbering continues), each from the real title, driven by input, beat by beat. Wave 1 builds it before the content so
 * every one of the 27 beats FAILS BY NAME (its quest not wired, then the first missing piece of src/game/hour2/plan.js
 * NEEDS), and records hp, the hour, the weather, the region and its numbers from the first day.
 *
 *   node tools/gates/systems/hour-two.mjs --port 5284 [--legs 4,5,6] [--label hour-two] [--leg-budget 600]
 *        [--chain] [--handoff <a run's report.json>]
 *
 * THE STARTS (rule 13: a driver is tested from two starts, and a beat that passes only from its fixture fails):
 *   fixture    each leg from tools/gates/systems/hour-two-fixtures.mjs fixture(leg) (leg 4's is the first hour's end
 *              while A-first-hour is not 28/28 chained; then the record leg 3 writes)
 *   --chain    each leg after the first from the record the leg before left in its store (the handoff save)
 *   --handoff  each leg from the record the leg before it left in an earlier run (that run's report.json carries every
 *              leg's `endRecord`): the handoff start without replaying the leg before
 *   --resume   (M3 wave 3c) each leg from the record the SAME leg left in an earlier run: its tail played again without its
 *              head (a beat the record has already reached is not driven again; it passes by its stage as before). Not
 *              one of rule 13's two starts: a tail run, said so in the report (`from`)
 * Each leg is one Chrome launch with nothing else in it (the machine-wide slot1), its own Vite on --port from THIS tree.
 *
 * A BEAT PASSES only when its stage is reached: `ctx.quests[quest].report().reached` holds the beat's id (the world
 * beats, quest null, read their own state: the weather is trade and flyable() says so; the Hand Net is held). Until
 * then each beat fails with `why` = "not built: <the first missing need>" (all missing needs listed in its numbers), or
 * "no driver" (rule 14) once everything it needs is there. Wave 1 drives nothing: the runner never writes a position or
 * a stage; the fixture goes into localStorage before the title boots, as a save on disk does, and CONTINUE is pressed.
 * Every presented frame over 33 and 50 ms is counted per leg (screenshots apart), as first-hour.mjs counts them.
 *
 * M3 WAVE 3 (area E): LEG 6's DRIVERS, by input only (keys held and released, the look turned as a mouse turns it; the
 * runner never writes a position, a stage or a count): 'oro-yards' (the walk to Oro on the nav grid, E, the scene played
 * through), 'climb' (the walk up to the Yards' south-west corner), 'plugged' (to 5 m south of the wellhead a Kiln is
 * plugged into, out of the shelf's eye; back off and again if seen), 'quench-1'..'quench-4' (the belt filled at the quench
 * tank when it is empty, 6 m south of the plugged head, the look on the head's foot, F: a Brine Pot's pendulum cast; up to
 * four casts a head) and 'yards-quiet' (wait). Every other beat has no driver and fails by name. A beat reached while a
 * need is missing (the Yards' Kilns and Spindle are grey stand-ins until area C's kinds stand there) is a PASS with its
 * missing needs listed and `standIn` set.
 *
 * Output: <review>/runs/<utc>-<commit>-<label>/report.json (never the repo): per leg its start, its beats
 *   { leg, beat, ok, why, missing, hp, t, hour, weather, at {x, z}, region, budgetS, numbers }, its end record, and
 *   `beats: "passed/of"` per leg and for the run.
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
import { fixture } from './hour-two-fixtures.mjs';
import * as SH from './slice-hour.mjs';
import { DRIVE4, BARS_INSTALL, barsNow } from '../kite/glass-line-drive.mjs';   // (M3 wave 3, area B: leg 4's drivers, the smallest change)
import { scarLaunchOnFoot, FLY_ROAD, SCAR_ROAD } from '../kite/scar-flight-drive.mjs';   // (M3 wave 7: the launch and the posts; the approach is APPROACH)
import { DRIVE5 } from '../wrong-tide/drive.mjs';   // (M3 wave 4, area G1's: leg 5's five quest beats)
import { WELLHEADS, APRON, apronPoint, apronUV } from '../../../src/world/sites/kilnyards-layout.js';
import { walkRoute, fastRoute, footprint } from '../../../src/game/hour2/walk-route.js';
import { BEATS, NEEDS, PLACES, LEGS as ALL_LEGS, LEG_CAP_S, beatsOfLeg } from '../../../src/game/hour2/plan.js';
import { SCAR_LAUNCH, SCAR_FIELD } from '../../../src/game/kite/roads.js';
import { SCAR_FLIGHT_BUDGET } from '../../../src/game/hour2/plan.js';
import { causeOf } from '../../perf/region-hitch-cause.mjs';
import { whyNotCounted, guardUnchained, writeOnStop } from './run-counts.mjs';
import { armLateCheck, gradeLate, lateLine } from './late-check.mjs';
import { installParts, frameCause, preloadFrames } from './frame-cause.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = guardPort(flag('--port'));
if (PORT === 5173) throw new Error('5173 is never used');
const LEGS = (flag('--legs', '4,5,6') || '').split(',').map((s) => Number(s.trim())).filter((n) => ALL_LEGS.includes(n));
const LABEL = flag('--label', 'hour-two');
const LEG_BUDGET_S = Number(flag('--leg-budget', LEG_CAP_S));
const CHAIN = args.includes('--chain');
const HANDOFF = flag('--handoff');
const RESUME = flag('--resume');
/** (M3 wave 5) --boot-probe N: only CONTINUE, N times per leg, and the first 10 s after each recorded (no beats) */
const BOOT_PROBE = Number(flag('--boot-probe', 0)) || 0;
const NO_SETTLE = args.includes('--no-settle');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[hour-two ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD');
const dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });

/** --handoff: the end record of each leg of an earlier run, by leg */
const handoffs = (() => {
  if (!HANDOFF) return {};
  if (!existsSync(HANDOFF)) throw new Error(`--handoff ${HANDOFF}: no such report`);
  const r = JSON.parse(readFileSync(HANDOFF, 'utf8'));
  return Object.fromEntries((r.legs || []).filter((l) => l.endRecordFull).map((l) => [l.leg, l.endRecordFull]));
})();

/** --resume: the end record of each leg of an earlier run, by leg (the same leg's tail) */
const resumes = (() => {
  if (!RESUME) return {};
  if (!existsSync(RESUME)) throw new Error(`--resume ${RESUME}: no such report`);
  const r = JSON.parse(readFileSync(RESUME, 'utf8'));
  return Object.fromEntries((r.legs || []).filter((l) => l.endRecordFull).map((l) => [l.leg, l.endRecordFull]));
})();

const report = {
  row: 'A-hour-two', wave: 5, bootProbe: BOOT_PROBE, noSettle: NO_SETTLE, chain: CHAIN, handoff: HANDOFF, resume: RESUME, commit, dirty, tree: REPO, port: PORT, startedAt: new Date().toISOString(),
  legs: [], beats: null, places: PLACES,
};

/* ------------------------------------------------------------------ in-page */

const where = () => {
  const C = window.__CTX__, p = C.player, dc = document.querySelector('.mn-death.show');
  return { state: C.state, x: p.position.x, y: p.position.y, z: p.position.z, hp: Math.round(p.health ?? 0), maxHp: Math.round(p.maxHealth ?? 0), dead: !!dc };
};

/** What the page holds for a beat (serialised: no closure). `needs` is [[id, probe source]]. */
const beatProbe = (b, needs) => {
  const C = window.__CTX__, P = C.player, M = C.machines, E = C.environment;
  const missing = [];
  for (const [id, src] of needs) {
    let ok = false;
    try { ok = !!new Function('C', 'P', 'M', 'E', `return (${src});`)(C, P, M, E); } catch { ok = false; }
    if (!ok) missing.push(id);
  }
  let reached = false;
  const n = {};
  if (b.quest) {
    try { reached = !!C.quests?.[b.quest]?.report?.().reached?.includes(b.id); } catch { reached = false; }
  } else if (b.id === 'weather-clears') {
    n.weather = E?.weather ?? null;
    n.flyable = typeof E?.flyable === 'function' ? !!E.flyable() : null;
    reached = n.weather === 'trade' && n.flyable === true;
  } else if (b.id === 'hand-net') {
    // (the fishing hut lane) the satchel is ctx.inventory; ctx.satchel and ctx.items.count do not exist, so this read null
    n.handNet = C.inventory?.count?.('hand-net') ?? C.satchel?.count?.('hand-net') ?? C.items?.count?.('hand-net') ?? null;
    n.pouch = C.combat?.net?.count ?? null;
    reached = (n.handNet ?? 0) > 0;
  }
  const R = C.engine?.regionStatus?.();
  const p = P.position;
  return {
    ok: reached, missing, numbers: n,
    hp: Math.round(P.health ?? 0), hour: +(E?.time ?? 0).toFixed(2), weather: E?.weather ?? null,
    at: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }, region: R?.current ?? null,
    quests: Object.keys(C.quests || {}),
  };
};

/* ------------------------------------------------------------------ leg 6's drivers (M3 wave 3) */

const enp = (p) => ({ x: +p.e.toFixed(2), z: +(-p.n).toFixed(2) });
const YARDS_SW = enp(apronPoint(-21, -7.5));
const TANK = enp(apronPoint(-22.5, -6.5));
const WELL_AT = Object.fromEntries(WELLHEADS.map((w) => [w.id, { x: w.x, z: w.z }]));
/** n m south of a wellhead, across the bench (the apron's -v: engine (+0.0872, +0.9962)) */
const southOf = (id, n) => ({ x: WELL_AT[id].x + 0.0872 * n, z: WELL_AT[id].z + 0.9962 * n });

/*
 * (M3 exit fix) THE BENCH'S SOUTH EDGE. A stand 6 m south of a wellhead is at the apron's v = -9, and the bench's fill
 * face starts 2 m beyond it and drops 2.4-2.6 m per metre (65-70 deg; recipe ground, Node). A roll is 3.4 m
 * (player.js DODGE_DIST). Every slow quench since d28570e had one cause: a roll with a south part, taken at a stand
 * (exit run 3 at 5cdfc45: S+D at (216.4, 32.6), 170 s into leg 6; wave 8's chain the same at (216.6, 32.6); wave 8's
 * leg 6 at (201.0, 33.5); wave 7's run c at (196.7, 34.4)). She went over the face. The straight walk back then pushed
 * into the face for its full 25 s. The route the runner drew after that used fastRoute, which snaps a start on
 * the face to the nearest free cell on the bench, so it drew a 2 m line straight up the face, and that line stalled too.
 * The fix has two parts: a roll near the edge never points off the bench (benchSafeDir), and the walk to a stand
 * plans its route before it moves (toStandPlanned).
 */
const ISL = WELLHEADS[0].x / WELLHEADS[0].e;   // the island's scale (engine x = E * scale, z = -N * scale)
const V_ENG = (() => { const a = apronPoint(0, 0), b = apronPoint(0, 1); return { x: (b.e - a.e) * ISL, z: -(b.n - a.n) * ISL }; })();   // +v: up the bench
const U_ENG = (() => { const a = apronPoint(0, 0), b = apronPoint(1, 0); return { x: (b.e - a.e) * ISL, z: -(b.n - a.n) * ISL }; })();   // +u: along it
const benchUV = (x, z) => apronUV(x / ISL, -z / ISL);
/** Near the south edge: on the bench's long run, with less than a roll and 1.6 m between her and the edge. */
const nearSouthEdge = (x, z) => { const q = benchUV(x, z); return Math.abs(q.u) <= APRON.halfLen + 2 && q.v < -APRON.halfWid + 3.4 + 1.6 && q.v > -APRON.halfWid - 1; };
/**
 * A roll's world direction with its off-the-bench part taken out, near the south edge. What is left moves her away from
 * the thrust's line on the same side (the part along the bench has the same sign). If almost nothing is left (the line
 * runs along the bench), she rolls along the bench toward its middle.
 */
function benchSafeDir(p, dx, dz) {
  if (!nearSouthEdge(p.x, p.z)) return { dx, dz, guarded: false };
  const off = dx * V_ENG.x + dz * V_ENG.z;
  if (off >= 0) return { dx, dz, guarded: false };
  let ex = dx - off * V_ENG.x, ez = dz - off * V_ENG.z;
  if (Math.hypot(ex, ez) < 0.25 * Math.hypot(dx, dz)) {
    const s = -Math.sign(benchUV(p.x, p.z).u) || 1;
    ex = U_ENG.x * s; ez = U_ENG.z * s;
  }
  return { dx: ex, dz: ez, guarded: true };
}
/** The move keys whose world direction points off the bench (more than 0.3 of it down v), for her camera yaw y. */
const offBenchKeys = (y) => {
  const dir = { KeyW: [-Math.sin(y), -Math.cos(y)], KeyS: [Math.sin(y), Math.cos(y)], KeyD: [Math.cos(y), -Math.sin(y)], KeyA: [-Math.cos(y), Math.sin(y)] };
  return new Set(Object.keys(dir).filter((k) => dir[k][0] * V_ENG.x + dir[k][1] * V_ENG.z < -0.3));
};

const yardsNow = () => {
  const C = window.__CTX__, Q = C.hour2?.kilnYards, r = Q?.report?.(), K = C.combat?.pots, P = C.player.position;
  return { stage: Q?.spine?.current?.()?.id ?? null, reached: Q?.spine?.report?.().reached ?? [], yards: r?.yards ?? null, quenched: r?.quenched ?? 0,
    brine: K?.belt?.count?.brine ?? 0, pot: K?.belt?.selected ?? null, potsOwned: !!K?.belt?.owned, casting: !!(K?.casting || K?.flying), p: { x: +P.x.toFixed(1), z: +P.z.toFixed(1) },
    hp: Math.round(C.player.health ?? 0), busy: !!C.systemsGame?.present?.busy, state: C.state, stats: r?.stats ?? null };
};
const reachedIn = (page, id) => page.evaluate((i) => !!window.__CTX__.quests?.['kiln-yards']?.report?.().reached?.includes(i), id);
async function waitUntil(page, test, ms, every = 250) {
  const t0 = Date.now();
  for (;;) { const v = await test(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(every); }
}
const pluggedWell = (st) => (st.yards?.wells || []).find((w) => w.plugged && w.state === 'hot')?.id ?? null;

/**
 * (M3 wave 4) E held until what it does is seen (`done`), up to `ms`: a prompt's hold is in game time, so a press of fixed
 * wall time is too short on a page that runs slow (the first chained leg 6 at 726b17f ran at about 10 frames a second: 650 ms of E
 * at the stud was not the prompt's 0.5 s).
 */
async function holdUntil(page, K, done, ms = 6000) {
  await K.down('KeyE');
  try { return await waitUntil(page, done, ms, 80); } finally { await K.up('KeyE'); await sleep(150); }
}
const promptNow = (page) => page.evaluate(() => window.__CTX__.interactables?.current?.label ?? null);

/**
 * (M3 wave 4) TALK at Oro, as a player does: the prompt read first. At 726b17f, from leg 4's own save, the walk ended nearer
 * the guild's notice board than him, E opened the notices and no key of the scene's closes them (leg 6 stood still).
 */
async function talkOro(page, K, A) {
  const tried = [];
  for (const r of [null, 1.3, 0.8]) {
    if (r != null) await SH.walkTo(page, K, A, r, { maxS: 5, sprint: false });
    const label = await waitUntil(page, async () => { const l = await promptNow(page); return l && /ORO/i.test(l) ? l : null; }, 900, 60);
    tried.push(label ?? await promptNow(page));
    if (!label) continue;
    const open = await holdUntil(page, K, async () => (await page.evaluate(yardsNow)).busy, 5000);
    return { talked: !!open, tried, played: open ? await SH.playScene(page, K, 60) : false };
  }
  return { talked: false, tried, played: false, why: 'Oro\'s prompt was never the nearest one' };
}

async function fillAtTank(page, K) {
  // (M3 wave 5) on the runner's own line (walkLong: drawn round the Yards' colliders, drawn again where she stalls); the
  // nav grid's walk (SH.walkPath) failed to reach the tank from wh-2's stand at bfa6306 (quench-3: 'no Brine after the
  // tank', 64.6 s) with no reason kept. If the line fails, the nav grid's walk once more
  let w = await walkLong(page, K, TANK, 2.2, 40);
  const how = { line: { ok: w.ok, s: w.s, metres: w.metres, stalls: w.stalls?.length ?? 0, at: w.at } };
  if (!w.ok) { const n = await SH.walkPath(page, K, TANK, 2.2, { maxS: 25 }); how.nav = { ok: !!n.ok, why: n.why ?? null }; w = { ok: !!n.ok }; }
  const b0 = (await page.evaluate(yardsNow)).brine;
  await holdUntil(page, K, async () => (await page.evaluate(yardsNow)).brine > b0, 4000);
  return { walk: w.ok, ...how, brine: (await page.evaluate(yardsNow)).brine, prompt: await promptNow(page) };
}

/**
 * One cast of the selected pot (Brine first) at the foot of wellhead `id`, from where she stands. (M3 wave 4) It waits for
 * the pot to leave her hand and for what it did (a head quenched, or a miss the quest counted): at ddffee4 it read the
 * count before the pot had landed, so quench-3 threw a second pot at a head the first had already put out.
 */
async function castAt(page, K, id) {
  const at = WELL_AT[id];
  const y = await page.evaluate((x, z) => window.__CTX__.terrain?.getHeight?.(x, z) ?? 143, at.x, at.z);
  const aim = await page.evaluate(SH.aimPoint, at.x, y, at.z, 0.4);
  // the belt turns to the next pot she carries when the last Brine goes, and stays there after the tank: key 4 until it is
  // Brine again (at ddffee4 and 3f12f78 quench-3's first throw was her Cinder Pot)
  for (let i = 0; i < 4 && (await page.evaluate(yardsNow)).pot !== 'brine'; i++) { await K.tap('Digit4', 80); await sleep(120); }
  const b = await page.evaluate(yardsNow);
  const misses = (s) => s.stats?.brineMisses?.length ?? 0;
  await K.tap('KeyF', 90);
  const thrown = await waitUntil(page, async () => { const s = await page.evaluate(yardsNow); return s.casting || s.brine < b.brine; }, 1500, 60);
  const landed = thrown && await waitUntil(page, async () => { const s = await page.evaluate(yardsNow); return s.quenched > b.quenched || misses(s) > misses(b) ? s : null; }, 5000, 60);
  return { aim, pot: b.pot, thrown: !!thrown, landed: !!landed };
}

/**
 * (M3 wave 5) THE DODGE, as a player reads the Yards' fight (area C's ./instruments/kinds/kiln/fight.js, unchanged: the
 * Spindle's staff thrust winds up 0.6 s then dashes 0.35 s along a heading LOCKED at its wind-up and strikes only within
 * 0.6 m of that line; the Davit's hook winds up before it swings; a Kiln shell warns 1.2 s before it lands within 2.2 m).
 * At 23f4dba she stood still through every wind-up and two thrusts a head took her 84 -> 60 -> 36 -> 12 hp by quench-4
 * (HT4's floor is 25). Here a reader in the runner looks at what a player sees (the wind-up's phase, where the blow is going) every
 * 60 ms and answers by INPUT only: the roll key (ControlLeft) with the move keys that point off the thrust's line (to the
 * side she already stands on), away from the Davit, or out of a shell's ring. Nothing in the fight is changed or slowed:
 * the same blows at the same damage, read and stepped aside from.
 */
const fightNow = () => {
  const C = window.__CTX__, F = C.hour2?.kilnYards?.live?.fight, p = C.player;
  if (!F || !p) return null;
  const T = F.thrust, H = F.hook, L = C.hour2.kilnYards.live, D = L?.davit && L.davit.alive !== false ? L.davit.position : null;
  const shells = (F.shells || []).map((q) => ({ x: q.shell.x, z: q.shell.z, left: +(q.shell.impactT - (F.t - q.t0)).toFixed(2) })).filter((s) => Number.isFinite(s.x));
  return { t: F.t, thrust: T?.phase ?? null, h: T?.heading ?? 0, x0: T?.x0 ?? 0, z0: T?.z0 ?? 0, hook: H?.phase ?? null, davit: D ? { x: D.x, z: D.z } : null,
    shells, p: { x: p.position.x, z: p.position.z }, cam: p.camYaw, dodging: !!p.dodging, hp: Math.round(p.health ?? 0) };
};

function dodgeGuard(page) {
  const out = { rolls: [], thrusts: 0, hooks: 0, shells: 0, hpLost: [] };
  let on = true, lastThrust = null, lastHook = null, shellSeen = new Set(), lastHp = null;
  /** The move keys whose wish points along the world direction (dx, dz) in her camera's frame (forward (-sin y, -cos y), right (cos y, -sin y)). */
  const keysFor = (s, dx, dz) => {
    const y = s.cam, f = dx * -Math.sin(y) + dz * -Math.cos(y), r = dx * Math.cos(y) + dz * -Math.sin(y), k = [];
    if (Math.abs(f) > 0.38 * Math.hypot(f, r)) k.push(f > 0 ? 'KeyW' : 'KeyS');
    // a side key whenever the way off the line has any side in it (W alone is not pressed: the walk may hold it)
    if (Math.abs(r) > 0.15 * Math.hypot(f, r)) k.push(r > 0 ? 'KeyD' : 'KeyA');
    return k;
  };
  const roll = async (s, dx0, dz0, why) => {
    // (M3 exit fix) near the bench's south edge a roll never points off it (benchSafeDir, offBenchKeys)
    const g = benchSafeDir(s.p, dx0, dz0), dx = g.dx, dz = g.dz, off = nearSouthEdge(s.p.x, s.p.z) ? offBenchKeys(s.cam) : new Set();
    const ks = keysFor(s, dx, dz).filter((k) => k !== 'KeyW' && !off.has(k));   // W may be the walk's own: a held key is not pressed again
    const raw = keysFor(s, dx0, dz0).filter((k) => k !== 'KeyW');
    if (g.guarded || raw.some((k) => !ks.includes(k))) why += ' (kept on the bench)';
    // the pressed keys' world direction, and how much of it points off the bench (negative: toward the south edge)
    const kd = { KeyW: [-Math.sin(s.cam), -Math.cos(s.cam)], KeyS: [Math.sin(s.cam), Math.cos(s.cam)], KeyD: [Math.cos(s.cam), -Math.sin(s.cam)], KeyA: [-Math.cos(s.cam), Math.sin(s.cam)] };
    const sx = ks.reduce((a, k) => a + kd[k][0], 0), sz = ks.reduce((a, k) => a + kd[k][1], 0), sl = Math.hypot(sx, sz) || 1;
    const benchV = nearSouthEdge(s.p.x, s.p.z) ? +((sx * V_ENG.x + sz * V_ENG.z) / sl).toFixed(2) : null;
    for (const k of ks) await page.keyboard.down(k);
    await sleep(30);
    await page.keyboard.down('ControlLeft'); await sleep(70); await page.keyboard.up('ControlLeft');
    await sleep(160);
    for (const k of ks) await page.keyboard.up(k);
    out.rolls.push({ why, keys: ks, ...(raw.join() !== ks.join() ? { asked: raw } : {}), benchV, at: { x: +s.p.x.toFixed(1), z: +s.p.z.toFixed(1) }, t: +s.t.toFixed(1) });
  };
  const loop = (async () => {
    while (on && !page.isClosed()) {
      const s = await page.evaluate(fightNow).catch(() => null);
      if (s) {
        if (lastHp != null && s.hp < lastHp) out.hpLost.push({ from: lastHp, to: s.hp, t: +s.t.toFixed(1), thrust: s.thrust, hook: s.hook });
        lastHp = s.hp;
        if (s.thrust === 'windup' && lastThrust !== 'windup') {
          out.thrusts++;
          // off the locked line, to the side she stands on: n = (cos h, -sin h) is the line's side
          const nx = Math.cos(s.h), nz = -Math.sin(s.h), side = Math.sign((s.p.x - s.x0) * nx + (s.p.z - s.z0) * nz) || 1;
          await roll(s, nx * side, nz * side, 'spindle thrust');
        } else if (s.hook === 'windup' && lastHook !== 'windup' && s.davit && Math.hypot(s.p.x - s.davit.x, s.p.z - s.davit.z) < 7) {
          out.hooks++;
          await roll(s, s.p.x - s.davit.x, s.p.z - s.davit.z, 'davit hook');
        } else {
          const near = s.shells.find((q) => q.left > 0.15 && q.left < 1.0 && Math.hypot(s.p.x - q.x, s.p.z - q.z) < 3.0 && !shellSeen.has(`${q.x},${q.z}`));
          if (near && !s.dodging) { shellSeen.add(`${near.x},${near.z}`); out.shells++; await roll(s, s.p.x - near.x || 1, s.p.z - near.z, 'kiln shell'); }
        }
        lastThrust = s.thrust; lastHook = s.hook;
      }
      await sleep(60);
    }
  })();
  return { stop: async () => { on = false; await loop; return out; } };
}

/** (M3 wave 4) The Kiln on its way to plug in: the head it walks to (she can be there first), or null. */
const goingWell = (st) => (st.yards?.kilns || []).find((k) => k.role === 'going' && k.well)?.well ?? null;

/**
 * (M3 wave 4) The head is hot and plugged: is now a good time to put it out? The awake Kiln walks to the nearest hot head
 * when the plugged one goes cold, at 1.1 m/s, and the next beat is that walk. In Node, the encounter stepped by the plan's
 * own rules over a whole patrol (73 s): put out while it walks WEST with under 24 m of shelf behind it (x < 208) the
 * three waits are up to 38 s; at any other time of the patrol they are 27.5 s at most. A player reads it as the Kiln
 * coming back toward her. Waits up to `ms`.
 */
async function goodMoment(page, ms) {
  const t0 = Date.now();
  let last = null;
  for (;;) {
    const st = await page.evaluate(yardsNow), k = (st.yards?.kilns || []).find((q) => q.role === 'awake');
    if (!k) return { waitedS: +((Date.now() - t0) / 1000).toFixed(1), kiln: null };
    if (last != null && Math.abs(k.x - last) > 0.05 && !(k.x < last && k.x < 208)) return { waitedS: +((Date.now() - t0) / 1000).toFixed(1), kiln: { x: k.x, west: k.x < last } };
    if (Date.now() - t0 > ms) return { waitedS: +((Date.now() - t0) / 1000).toFixed(1), kiln: { x: k.x }, why: 'waited its time out' };
    last = k.x;
    await sleep(300);
  }
}

/**
 * (M3 wave 4) WALK THE LINE from the guild-house stud (src/game/hour2/walk-line.js): to the stud on foot, the prompt read,
 * E held. Returns whether she stands at a benchmark; false leaves her at the stud (no node, Flagged, a wary Instrument).
 */
async function viaStud(page, K, maxS) {
  const stud = PLACES.guildStud;
  const offered = await page.evaluate(() => (window.__CTX__.travel?.nodes?.() ?? []).at(-1) ?? null);
  if (!offered) return { ok: false, why: 'no travel node' };
  const w = await walkLong(page, K, stud, 2.5, maxS);
  const near = await SH.walkTo(page, K, stud, 1.5, { maxS: 8 });
  const label = await waitUntil(page, () => page.evaluate(() => { const l = window.__CTX__.interactables?.current?.label ?? ''; return /^WALK THE LINE/.test(l) ? l : null; }), 2500, 80);
  if (!label) return { ok: false, walk: w, near, why: 'no WALK THE LINE prompt at the stud', report: await page.evaluate(() => window.__CTX__.hour2?.walkLine?.report?.() ?? null), prompt: await page.evaluate(() => window.__CTX__.interactables?.current?.label ?? null) };
  const hour0 = await page.evaluate(() => window.__CTX__.environment.time);
  const gone = await holdUntil(page, K, async () => { const p = (await page.evaluate(yardsNow)).p; return Math.hypot(p.x - stud.x, p.z - stud.z) > 40 ? p : null; });
  return { ok: !!gone, walk: w, label, at: gone, hour0: +hour0.toFixed(3), hour1: +(await page.evaluate(() => window.__CTX__.environment.time)).toFixed(3) };
}

/**
 * (M3 wave 4) The nearest way onto the line from where she stands: the prompt at Benchmark 2's post (area G1's, WALK THE LINE
 * TO BENCHMARK 1) once the Pans are true and it is the nearer, else the guild-house stud. R8's own route for leg 6: the
 * hut to B2 is 40 m, to the stud 84.
 */
async function viaLine(page, K, maxS) {
  const t0 = Date.now(), b2 = PLACES.b2;
  const s = await page.evaluate(() => ({ p: { x: window.__CTX__.player.position.x, z: window.__CTX__.player.position.z }, nodes: window.__CTX__.travel?.nodes?.() ?? [] }));
  const d = (q) => Math.hypot(s.p.x - q.x, s.p.z - q.z);
  if (!(s.nodes.includes('b2') && s.nodes.length > 1 && d(b2) < d(PLACES.guildStud))) return viaStud(page, K, maxS);
  const walk = await walkLong(page, K, b2, 2.6, Math.min(45, maxS));
  const label = await waitUntil(page, async () => { const l = await promptNow(page); return /^WALK THE LINE/.test(l ?? '') ? l : null; }, 2500, 80);
  if (label) {
    const hour0 = await page.evaluate(() => window.__CTX__.environment.time);
    const gone = await holdUntil(page, K, async () => { const p = (await page.evaluate(yardsNow)).p; return Math.hypot(p.x - b2.x, p.z - b2.z) > 60 ? p : null; });
    if (gone) return { ok: true, from: 'b2', walk, label, at: gone, hour0: +hour0.toFixed(3), hour1: +(await page.evaluate(() => window.__CTX__.environment.time)).toFixed(3) };
  }
  return { b2: { walk, label, prompt: await promptNow(page) }, ...(await viaStud(page, K, Math.max(20, maxS - (Date.now() - t0) / 1000))) };
}

/**
 * The ground and the game's colliders over a box, read from the page (wave 3b): the drawn terrain's height at every
 * node of walk-route.js's grid (`cell` m, nodes on whole multiples of it) and every blocking static collider over 0.7 m
 * tall that touches the box, in the registered record's flat fields (a mesh as its bounding box when that is under
 * 900 m2; a larger merged mesh is counted and left out). Read only: nothing in the page changes.
 */
const groundAndColliders = (bx, cell) => {
  const C = window.__CTX__, T = C.terrain, x0 = Math.floor(bx[0] / cell) * cell, z0 = Math.floor(bx[1] / cell) * cell;
  const nx = Math.ceil((bx[2] - x0) / cell) + 1, nz = Math.ceil((bx[3] - z0) / cell) + 1;
  const h = new Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = Math.round(T.getHeight(x0 + i * cell, z0 + j * cell) * 100) / 100;
  const cols = [];
  let bigMesh = 0, all = 0;
  for (const c of C.collision?.colliders || []) {
    if (!c || c.dead || !c.blocking || c.dynamic || c.maxy - c.miny < 0.7) continue;
    if (c.maxx < bx[0] || c.minx > bx[2] || c.maxz < bx[1] || c.minz > bx[3]) continue;
    all++;
    if (c.type === 'box') cols.push({ type: 'box', cx: c.cx, cz: c.cz, hx: c.hx, hz: c.hz, hy: c.hy, yaw: c.yaw || 0 });
    else if (c.type === 'capsule') cols.push({ type: 'capsule', ax: c.ax, ay: c.ay, az: c.az, bx: c.bx, by: c.by, bz: c.bz, r: c.r });
    else if (c.type === 'sphere') cols.push({ type: 'sphere', cx: c.cx, cz: c.cz, r: c.r });
    else if ((c.maxx - c.minx) * (c.maxz - c.minz) < 900) cols.push({ type: 'box', cx: (c.minx + c.maxx) / 2, cz: (c.minz + c.maxz) / 2, hx: (c.maxx - c.minx) / 2, hz: (c.maxz - c.minz) / 2, hy: (c.maxy - c.miny) / 2, yaw: 0 });
    else bigMesh++;
  }
  return { x0, z0, nx, nz, h, cols, all, bigMesh, total: C.collision?.colliders?.length ?? 0 };
};

const ROUTE = { cell: 1, pad: 60, widePad: 150, colliderPad: 0.8 };

/**
 * (M3 wave 3c) The fixed blockers over a box, as one signature: the colliders groundAndColliders reads (static, blocking,
 * 0.7 m or taller, touching the box), counted and their bounds summed to 0.1 m. The machines' hulls are dynamic and
 * left out, so a Kiln waking, a Spindle walking or a Peg leaving changes nothing here; a region's colliders registered
 * on its approach (the Malpais') or taken down on its depart do. At 184e706 the line was drawn again whenever the whole
 * collision list's length changed (the machines' hulls are in it): the climb was drawn three times (95.2 s, budget 75).
 */
const fixedSig = (bx) => {
  const C = window.__CTX__;
  let n = 0, sum = 0;
  for (const c of C.collision?.colliders || []) {
    if (!c || c.dead || !c.blocking || c.dynamic || c.maxy - c.miny < 0.7) continue;
    if (c.maxx < bx[0] || c.minx > bx[2] || c.maxz < bx[1] || c.minz > bx[3]) continue;
    n++;
    sum += Math.round((c.minx + c.maxx + c.minz + c.maxz) * 10);
  }
  return `${n}:${sum}`;
};

/** walk-route.js's line from where she stands to `target`, over the page's own ground and colliders. */
async function planLine(page, target, pad = ROUTE.pad, { strict = false } = {}) {
  const p = (await page.evaluate(yardsNow)).p;
  const bx = [Math.min(p.x, target.x) - pad, Math.min(p.z, target.z) - pad, Math.max(p.x, target.x) + pad, Math.max(p.z, target.z) + pad];
  const G = await page.evaluate(groundAndColliders, bx, ROUTE.cell);
  const hAt = (x, z) => {
    const i = Math.max(0, Math.min(G.nx - 1, Math.round((x - G.x0) / ROUTE.cell))), j = Math.max(0, Math.min(G.nz - 1, Math.round((z - G.z0) / ROUTE.cell)));
    return G.h[j * G.nx + i];
  };
  const F = footprint(G.cols, ROUTE.colliderPad);
  const tR = Date.now();
  // (M3 wave 4) the quickest line under the player's grade law; the shortest one only where that finds none
  // (M3 exit fix) `strict`: the 26 deg line only. fastRoute snaps a start on a face it calls too steep to the nearest
  // free cell, so from below the bench's fill face it drew a 2 m line straight up the face
  const quick = strict ? null : fastRoute(hAt, p, target, { cell: ROUTE.cell, box: bx, blocked: F.blocked });
  const pts = quick ?? walkRoute(hAt, p, target, { cell: ROUTE.cell, box: bx, blocked: F.blocked });
  const routeMs = Date.now() - tR;
  // (M3 wave 3c) no line inside the box: once more over a wider one (Node, recipe ground: the tube shelter to T3 on Rust
  // Cone goes round by the Yards' shelf, none at a 60 or 90 m pad, 490 m at 120)
  if (!pts && pad < ROUTE.widePad) return planLine(page, target, ROUTE.widePad, { strict });
  const sig = await page.evaluate(fixedSig, bx);
  return { from: p, pts, quick: !!quick, colliders: F.n, inBox: G.all, bigMesh: G.bigMesh, total: G.total, bx, sig, routeMs, pad };
}

/** In-page: where she is and whether the walk may go on (the light probe of followLine). */
const walkState = () => {
  const C = window.__CTX__, p = C.player.position;
  return { x: p.x, z: p.z, state: C.state, busy: !!C.systemsGame?.present?.busy, dead: !!document.querySelector('.mn-death.show') || C.state === 'dead' || C.state === 'death-menu' };
};

/**
 * (M3 wave 3c) One drawn line walked as a player walks it: W and Shift held the whole way, the look turned onto the next
 * waypoint each step (no key let go between waypoints: SH.walkTo releases W at each one, and the climb's 50 waypoints
 * each paid a stop and a start). A waypoint is passed within `near` m, the last within `radius`. No progress for 4 s
 * on a waypoint: a hop (Space); three hops and it returns stalled. Every 1.5 s the fixed blockers over the line's box
 * are read again: changed, it returns `redraw`. A dialog (present.busy) returns `interrupted` with the keys let go.
 */
async function followLine(page, K, pts, radius, maxS, { near = 1.5, bx = null, sig = null, until = null } = {}) {
  const t0 = Date.now();
  let i = 0, best = Infinity, bestAt = Date.now(), hops = 0, sigAt = Date.now(), metres = 0, last = null;
  await K.down('KeyW'); await K.down('ShiftLeft');
  try {
    for (;;) {
      const s = await page.evaluate(walkState);
      if (last) metres += Math.hypot(s.x - last.x, s.z - last.z);
      last = s;
      if (s.dead) return { ok: false, why: 'died', i, metres };
      if (s.busy) return { ok: false, interrupted: true, i, metres };
      if (s.state !== 'playing') return { ok: false, why: `the game left play (state ${s.state})`, i, metres };
      // (M3 wave 4) a beat whose event comes on the way (the region entered) ends the walk where it comes
      if (until && (await until())) return { ok: true, until: true, i, metres };
      const fin = i === pts.length - 1, d = Math.hypot(s.x - pts[i].x, s.z - pts[i].z);
      if (d <= (fin ? radius : near)) {
        if (fin) return { ok: true, i, metres, s: +((Date.now() - t0) / 1000).toFixed(1) };
        i++; best = Infinity; bestAt = Date.now(); hops = 0;
        continue;
      }
      if (d < best - 0.4) { best = d; bestAt = Date.now(); }
      if (Date.now() - bestAt > 4000) {
        if (hops >= 3) return { ok: false, stalled: true, why: `stuck ${d.toFixed(1)} m short of waypoint ${i}`, i, at: pts[i], metres };
        await K.tap('Space', 90); hops++; bestAt = Date.now();
      }
      if ((Date.now() - t0) / 1000 > maxS) return { ok: false, why: `timed out ${d.toFixed(1)} m short of waypoint ${i}`, i, metres };
      if (bx && sig && Date.now() - sigAt > 1500 && !fin) {
        sigAt = Date.now();
        const now = await page.evaluate(fixedSig, bx);
        if (now !== sig) return { ok: false, redraw: true, why: `fixed blockers changed (${sig} -> ${now})`, i, metres };
      }
      await page.evaluate(SH.face, pts[i].x, pts[i].z);
      await sleep(100);
    }
  } finally { await K.up('ShiftLeft'); await K.up('KeyW'); }
}

/**
 * A long walk along walk-route.js's line over the page's ground and around the game's colliders (Ninewalls' crescent
 * walls, its houses, the Yards' towers; no step over 26 deg), the look turned to each waypoint with W and Shift held
 * (followLine). The line is drawn again from where she stands when she stalls (after the nav grid's walk is tried once
 * to the waypoint she stalled on) or when the FIXED blockers over its box change (fixedSig: a region's colliders on its
 * approach), up to `replans` times; never because a machine moved. At 4c14e00 (run 20261121T014109Z) the walk to Oro
 * stalled on Ninewalls' west face against its outer wall and the climb between wall-3 and wall-4; at 3f3c32e a straight
 * climb 104 m short on the shelf; at 184e706 the climb was drawn three times on the machines' hulls (95.2 s, budget 75).
 */
async function walkLong(page, K, target, radius, maxS, { replans = 3, until = null, strict = false } = {}) {
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000, stalls = [], plans = [];
  const done = async () => {
    const at = (await page.evaluate(yardsNow)).p;
    return { ok: Math.hypot(at.x - target.x, at.z - target.z) <= radius + 0.5, at, plans, stalls: stalls.slice(0, 6), s: +((Date.now() - t0) / 1000).toFixed(1),
      planS: +(plans.reduce((a, p) => a + (p.planMs || 0), 0) / 1000).toFixed(1), metres: Math.round(plans.reduce((a, p) => a + (p.metres || 0), 0)) };
  };
  for (let k = 0; k <= replans && left() > 0; k++) {
    const tP = Date.now();
    const L = await planLine(page, target, ROUTE.pad, { strict });
    const plan = { from: L.from, quick: L.quick, waypoints: L.pts?.length ?? 0, colliders: L.colliders, bigMesh: L.bigMesh, routeMs: L.routeMs, planMs: Date.now() - tP, pad: L.pad };
    plans.push(plan);
    const pts = L.pts ? L.pts.slice(1) : [target];
    if (!pts.length) pts.push(target);
    const r = await followLine(page, K, pts, radius, left(), { bx: L.bx, sig: L.sig, until });
    plan.walkS = +((Date.now() - tP - plan.planMs) / 1000).toFixed(1);
    plan.metres = Math.round(r.metres ?? 0);
    plan.end = r.until ? 'until' : r.ok ? 'arrived' : r.redraw ? 'redraw' : r.interrupted ? 'interrupted' : r.stalled ? 'stalled' : (r.why ?? 'stopped');
    if (r.redraw) plan.redraw = { at: r.i, why: r.why };
    if (r.until) return { ...(await done()), ok: true, until: true };
    if (r.ok) return done();
    // (M3 wave 4) a scene that opens by itself on the way is played through, as a player does; a sheet no scene key closes
    // gets Escape. Until 5705724 the walk waited for it to end by itself: the chained leg 6 stood in Ansel's 'tide' scene
    if (r.interrupted) { if (!(await SH.playScene(page, K, 60))) { await K.tap('Escape'); await sleep(500); } k--; continue; }
    if (r.stalled) {
      // the nav grid's walk to the waypoint she stalled on, once, then the line drawn again from there
      const w = await SH.walkPath(page, K, r.at, 2.5, { maxS: Math.min(15, left()) });
      stalls.push({ at: r.at, why: r.why, plan: k, nav: !!w.ok });
      continue;
    }
    if (!r.redraw) break;
  }
  return done();
}

/** In-page: where she stands and the ground's height under her. */
const footNow = () => { const C = window.__CTX__, P = C.player.position; return { x: P.x, z: P.z, g: C.terrain?.getHeight?.(P.x, P.z) ?? null, state: C.state, busy: !!C.systemsGame?.present?.busy }; };
/** On the bench: the ground under her within 1 m of its level, and not past its south edge. */
const onBench = (s) => s.g != null && Math.abs(s.g - APRON.h) < 1.0 && benchUV(s.x, s.z).v >= -APRON.halfWid - 0.3;

/**
 * (M3 exit fix) A straight walk across the level bench, W held (no sprint, as before: she walks at the Yards). It stops
 * as soon as the walk stops working, instead of pushing on for its whole time: when she is within `radius`, when she has
 * left the bench, or when she has gained less than 0.4 m in 3 s.
 */
async function benchWalk(page, K, target, radius, maxS) {
  const t0 = Date.now();
  let best = Infinity, bestAt = Date.now(), s = null;
  await K.down('KeyW');
  try {
    for (;;) {
      s = await page.evaluate(footNow);
      const d = Math.hypot(s.x - target.x, s.z - target.z);
      if (d <= radius) return { end: 'arrived', d };
      if (s.busy || s.state !== 'playing') return { end: 'interrupted', d };
      if (!onBench(s)) return { end: 'off the bench', d };
      if (d < best - 0.4) { best = d; bestAt = Date.now(); }
      if (Date.now() - bestAt > 3000) return { end: 'no progress', d };
      if ((Date.now() - t0) / 1000 > maxS) return { end: 'timed out', d };
      await page.evaluate(SH.face, target.x, target.z);
      await sleep(100);
    }
  } finally { await K.up('KeyW'); }
}

/**
 * (M3 exit fix) THE WALK TO A QUENCH STAND, its route chosen before she moves (d28570e's detour fired only after a
 * 25 s straight walk had failed). Where she stands decides the route:
 *   - on the bench: the bench is level and open, so the straight line is the route (benchWalk);
 *   - off the bench (below its fill face, or anywhere else), or a straight walk that stopped working: walk-route.js's
 *     26 deg line (strict: never fastRoute's line up the face), drawn from where she is.
 * Each routed walk goes in `log` with its reason and its time.
 */
async function toStandPlanned(page, K, stand, log, t0, { straightS = 20, routeS = 40 } = {}) {
  let s = await page.evaluate(footNow);
  let d = Math.hypot(s.x - stand.x, s.z - stand.z), why = null;
  if (d <= 1.0) return;
  if (onBench(s)) {
    const w = await benchWalk(page, K, stand, 1.0, straightS);
    if (w.end === 'arrived' || w.end === 'interrupted') return;
    s = await page.evaluate(footNow); d = Math.hypot(s.x - stand.x, s.z - stand.z);
    if (d <= 2.0 && onBench(s)) return;
    why = `straight walk: ${w.end}, ${d.toFixed(1)} m off`;
  } else why = `off the bench (ground ${s.g == null ? '?' : s.g.toFixed(1)} m, ${d.toFixed(1)} m from the stand)`;
  const tR = Date.now();
  const r = await walkLong(page, K, stand, 1.0, routeS, { strict: true });
  log.push({ t: +((tR - t0) / 1000).toFixed(1), why, ok: r.ok, s: r.s, metres: r.metres, planS: r.planS, stalls: r.stalls?.length ?? 0 });
}

const DRIVE = {
  'oro-yards': async (page, K, b, maxS) => {
    const A = await page.evaluate(() => window.__CTX__.systemsGame?.A?.oro ?? null);
    if (!A) return { ok: false, why: 'no Oro anchor (systemsGame.A.oro)' };
    // (M3 wave 4) by the guild-house stud: 84 m on foot, WALK THE LINE to Benchmark 1, 76 m up to Oro (was: on foot all
    // the way, 409 m in 114 s; R8's WALK THE LINE from B2 needs Benchmark 2, not built). With no line she walks it
    const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
    const line = await viaLine(page, K, left());
    const w = await walkLong(page, K, A, 2.4, left());
    const talk = await talkOro(page, K, A), played = talk.played;
    return { line, walk: w, talk, played, brine: (await page.evaluate(yardsNow)).brine };
  },
  climb: async (page, K, b, maxS) => {
    // (M3 wave 4) the beat is the region entered (its event); the walk on to the Yards is the next beat's
    const w = await walkLong(page, K, YARDS_SW, 3, maxS, { until: () => reachedIn(page, 'climb') });
    return { walk: w };
  },
  plugged: async (page, K, b, maxS) => {
    const t0 = Date.now(), tries = [];
    while ((Date.now() - t0) / 1000 < maxS && !(await reachedIn(page, 'plugged'))) {
      const st = await page.evaluate(yardsNow);
      const id = pluggedWell(st);
      if (!id) { await sleep(1000); continue; }
      const at = southOf(id, 5), far = Math.hypot(st.p.x - at.x, st.p.z - at.z) > 15;
      if (far) await walkLong(page, K, at, 3, Math.max(5, maxS - (Date.now() - t0) / 1000), { until: () => reachedIn(page, 'plugged') });
      const w = await SH.walkTo(page, K, at, 1.2, { maxS: 30, sprint: false });
      await sleep(1200);
      const after = await page.evaluate(yardsNow);
      tries.push({ well: id, walk: w.ok, seen: after.yards?.seen ?? null, by: after.yards?.seenBy ?? null });
      if (!(await reachedIn(page, 'plugged')) && after.yards?.seen) { await SH.walkTo(page, K, YARDS_SW, 3, { maxS: 30 }); await sleep(4000); }
    }
    return { tries };
  },
  'yards-quiet': async (page) => ({ waited: !!(await waitUntil(page, () => reachedIn(page, 'yards-quiet'), 30000)) }),
  // (M3 wave 3c) to the tube shelter's Brazier (ctx.braziers 'tube-shelter', the Malpais' own, adopted when the region
  // stands), E held to kindle it (2 s), E to sit, the dialog's REST UNTIL GOLDEN (2) before 18:00, its first row after
  'tube-rest': async (page, K, b, maxS) => {
    const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
    const bzNow = () => page.evaluate(() => {
      const C = window.__CTX__, B = C.braziers, r = B?.byId?.('tube-shelter'), p = C.player.position;
      if (!r) return null;
      const at = r.obj?.position ?? r.at;
      return { x: +at.x.toFixed(2), z: +at.z.toFixed(2), obj: !!r.obj, lit: B.lit.has('tube-shelter'), disabled: !!r.entry?.disabled, label: r.entry?.label ?? null,
        d: +Math.hypot(at.x - p.x, at.z - p.z).toFixed(2), malpais: C.terrain?.malpais?.state ?? null, hour: +C.environment.time.toFixed(3), resting: !!B.resting,
        busy: !!C.systemsGame?.present?.busy, hp: Math.round(C.player.health ?? 0), lastRest: B.lastRest?.id ?? null };
    });
    const A = await bzNow();
    if (!A) return { why: 'no tube-shelter Brazier in ctx.braziers' };
    const out = { at: { x: A.x, z: A.z }, before: A };
    out.walk = await walkLong(page, K, A, 1.6, left());
    out.adopted = !!(await waitUntil(page, async () => (await bzNow()).obj, 10000, 250));
    const s1 = await bzNow();
    if (!s1.lit) await holdUntil(page, K, async () => (await bzNow()).lit, 8000);
    out.kindled = (await bzNow()).lit;
    out.hour0 = (await bzNow()).hour;
    await holdUntil(page, K, async () => (await bzNow()).busy, 5000);
    await sleep(250);
    out.dialog = await page.evaluate(() => ({ open: !!window.__CTX__.systemsGame?.present?.busy, rows: [...document.querySelectorAll('#cal-sys .sys-row')].map((r) => r.firstChild?.textContent ?? ''), title: document.querySelector('#cal-sys h4')?.textContent ?? null }));
    const golden = out.dialog.rows.findIndex((r) => /GOLDEN/.test(r));
    out.pick = out.hour0 < 18 && golden >= 0 ? `Digit${golden + 1}` : 'Enter';
    await K.tap(out.pick);
    await waitUntil(page, async () => { const s = await bzNow(); return !s.resting && !s.busy; }, 12000, 300);
    await sleep(800);
    const s2 = await bzNow();
    out.after = { hour: s2.hour, hp: s2.hp, lastRest: s2.lastRest };
    await K.tap('KeyW'); await sleep(300);
    // the look onto the bowl, so the beat's picture holds the Brazier she rested at
    await page.evaluate(SH.face, A.x, A.z);
    await sleep(600);
    return out;
  },
  // (M3 wave 3c) back to Oro once the Scar is flown: TALK, the scene played through; the card says rung 7 is held
  'rung-7-held': async (page, K, b, maxS) => {
    const st = await page.evaluate(yardsNow);
    if (st.stage !== 'rung-7-held') return { why: `the stage is '${st.stage}', not 'rung-7-held' (the beats before it come first)` };
    const A = await page.evaluate(() => window.__CTX__.systemsGame?.A?.oro ?? null);
    if (!A) return { why: 'no Oro anchor (systemsGame.A.oro)' };
    // (M3 wave 4) from the Scar's field by the guild-house stud and the line, when she is nearer the stud's road: 209 m
    // and 104 m on foot (32 s and 26 s under the grade law) against 248 m of climb (70 s)
    const p = st.p, d = Math.hypot(p.x - A.x, p.z - A.z), t0 = Date.now();
    const line = d > 120 ? await viaLine(page, K, maxS) : null;
    const w = await walkLong(page, K, A, 2.4, Math.max(40, maxS - (Date.now() - t0) / 1000));
    const talk = await talkOro(page, K, A), played = talk.played;
    return { line, walk: w, talk, played, card: await page.evaluate(() => document.querySelector('.cal-tip')?.textContent?.slice(0, 160) ?? null) };
  },
};
for (const n of [1, 2, 3, 4]) {
  DRIVE[`quench-${n}`] = async (page, K, b, maxS) => {
    const t0 = Date.now(), casts = [], fills = [], routed = [], routes = [];
    let moment = null, ahead = null;
    while ((Date.now() - t0) / 1000 < maxS && !(await reachedIn(page, `quench-${n}`))) {
      let st = await page.evaluate(yardsNow);
      if (st.brine < 1) { fills.push(await fillAtTank(page, K)); st = await page.evaluate(yardsNow); if (st.brine < 1) return { casts, fills, why: 'no Brine after the tank' }; }
      const tries = casts.length;
      // (M3 wave 4) the Kiln on its way shows which head it walks to: she is there first
      const id = await waitUntil(page, async () => {
        const s = await page.evaluate(yardsNow), hot = pluggedWell(s);
        if (hot) return hot;
        const g = goingWell(s);
        if (g && g !== ahead) { ahead = g; await toStandPlanned(page, K, southOf(g, 6), routes, t0); }
        return null;
      }, 60000, 250);
      if (!id) return { casts, fills, why: 'no Kiln plugged in within 60 s' };
      const stand = southOf(id, tries >= 2 ? 4 : 6);
      // (M3 wave 7) In leg 6 at f32c092 (run e-w7-b) a roll at the shelf's south edge left her 14 m below the stand facing
      // the cinder face: three straight walks failed, the pot was thrown from 22 m and hit the face, and quench-4 was not
      // reached in 109 s. (M3 exit fix) d28570e routed only after a 25 s straight walk failed (153 s in exit run 3); now
      // the route is chosen first, from where she stands (toStandPlanned), and the roll keeps her on the bench
      const toStand = async (straightS) => {
        const n0 = routes.length;
        await toStandPlanned(page, K, stand, routes, t0, { straightS });
        if (routes.length > n0) routed.push(routes.at(-1).t);
      };
      await toStand(20);
      if (n === 1 && !moment) moment = await goodMoment(page, 32000);
      await sleep(250);
      // (M3 wave 5) a roll (the dodge) or a stopped walk can leave her off the stand: back to it before the throw. In the
      // chained leg 6 at b5cb5b7 quench-2's first pot was thrown from 21.5 m off the head and fell short (92.5 s of 42)
      for (let k = 0; k < 2; k++) {
        const at = (await page.evaluate(yardsNow)).p;
        if (Math.hypot(at.x - stand.x, at.z - stand.z) <= 2.0) break;
        await toStand(15);
        await sleep(200);
      }
      const c = await castAt(page, K, id);
      const s2 = await page.evaluate(yardsNow);
      casts.push({ well: id, from: s2.p, ...c, quenched: s2.quenched, miss: s2.stats?.brineMisses?.at(-1) ?? null });
      if (casts.length > 8) break;
    }
    if (moment) return { casts, fills, ahead, routed, routes, moment };
    return { casts, fills, ahead, routed, routes };
  };
}

// (M3 wave 3, area B) leg 4, "A Line Over the Glass": tools/gates/kite/glass-line-drive.mjs
Object.assign(DRIVE, DRIVE4);
/**
 * (M3 wave 5) 'weather-clears' on the quickest line: area B's driver walked to the Ninewalls Brazier on the nav grid's path
 * (SH.walkPath) and then waited out a 30 s fade that began after she woke (66.0 s of 30 at 23f4dba). Here the walk is
 * walk-route.js's quickest line under the grade law (W and Shift held, as walkLong walks every long leg of leg 6), E held
 * to the Brazier's dialog, its first row (REST UNTIL DAWN, as before); the sky clears inside the rest's time-lapse
 * (src/game/hour2/glass-line.js). The beat's time is to its event (the trade and flyable, first seen), not to the end of
 * the drive.
 */
DRIVE['weather-clears'] = async (page, K, b, maxS) => {
  const env = () => page.evaluate(() => { const E = window.__CTX__.environment; return { weather: E.weather, flyable: !!E.flyable?.(), hour: +E.time.toFixed(3) }; });
  const s0 = await env();
  if (s0.weather === 'trade' && s0.flyable) return { already: true };
  const B = await page.evaluate(() => { const z = window.__CTX__.braziers?.byId?.('ninewalls'); return z?.obj ? { x: z.obj.position.x, z: z.obj.position.z } : null; });
  if (!B) return { why: 'no Ninewalls Brazier' };
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  // (M4 fix round) the walk ends when the Brazier's own prompt is up (its reach is 2.6 m): at 54f17589 and d4d43fc2 every
  // run's walk ended ok:false (253 m in 44 s) because the Brazier's stones stop her short of the 1.6 m aimed at, and the
  // beat passed anyway. Now the walk is graded too: a walk that never brought the prompt up fails the beat
  const atBrazier = () => page.evaluate(() => window.__CTX__.interactables?.current?.entry?.site === 'brazier');   // current: { entry, label, holdProgress }
  const walk = await walkLong(page, K, B, 1.6, left(), { until: atBrazier });
  const reach = await atBrazier().catch(() => false);
  const busy = () => page.evaluate(() => !!window.__CTX__.systemsGame?.present?.busy);
  const opened = await holdUntil(page, K, busy, 5000);
  await sleep(200);
  const dialog = await page.evaluate(() => [...document.querySelectorAll('#cal-sys .sys-row')].map((r) => r.firstChild?.textContent ?? ''));
  await K.tap('Enter');
  const clear = await waitUntil(page, async () => { const e = await env(); return e.weather === 'trade' && e.flyable ? e : null; }, Math.max(5, left()) * 1000, 100);
  await waitUntil(page, () => page.evaluate(() => !window.__CTX__.braziers?.resting && !window.__CTX__.systemsGame?.present?.busy), 10000, 150);
  return { walk: { ok: walk.ok, until: !!walk.until, s: walk.s, metres: walk.metres, plans: walk.plans?.length ?? 0, at: walk.at ?? null, reach }, opened: !!opened, dialog, cleared: !!clear, at: clear,
    failWhy: !(walk.ok && reach) ? `the walk to the Ninewalls Brazier ended short (${walk.metres ?? '?'} m in ${walk.s ?? '?'} s, prompt ${reach ? 'up' : 'not up'})` : !opened ? 'the Brazier did not open its rest rows' : null,
    quest: await page.evaluate(() => window.__CTX__.hour2?.glassLine?.stats?.weatherCleared ?? null) };
};
// (M3 wave 4, area G1) leg 5, "The Wrong Tide": tools/gates/wrong-tide/drive.mjs. ('hand-net' had no driver while the hut was not built; it is below)
Object.assign(DRIVE, DRIVE5);
/**
 * (the fishing hut lane) 'hand-net': from the guild house (rung 3), the walk on the runner's line to the hut's FRONT (the
 * site record's `front`, R8's point: src/game/hour2/hand-net.js), the prompt read, then E held until the satchel has the
 * net. The hut is built once "The Wrong Tide" is under way and she is within 260 m, so the site record is read again
 * after the walk for the net's prompt.
 */
DRIVE['hand-net'] = async (page, K, b, maxS) => {
  const has = () => page.evaluate(() => (window.__CTX__.inventory?.count?.('hand-net') ?? 0) > 0);
  if (await has()) return { already: true };
  const site = await page.evaluate(() => window.__CTX__.world?.sites?.['fishing-hut'] ?? null);
  if (!site?.front) return { why: 'no fishing-hut site record' };
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  const walk = await walkLong(page, K, site.front, 0.6, left());
  const label = await waitUntil(page, async () => { const l = await promptNow(page); return l && /HAND NET/i.test(l) ? l : null; }, 3000, 80);
  const took = label ? await holdUntil(page, K, has, 5000) : null;
  const hut = await page.evaluate(() => window.__CTX__.hour2?.fishingHut?.report?.() ?? null);
  return { walk: { ok: walk.ok, s: walk.s, metres: walk.metres, at: walk.at, stalls: walk.stalls?.length ?? 0 }, prompt: label ?? await promptNow(page), took: !!took,
    hut: hut && { built: hut.built, taken: hut.taken, net: hut.net, tris: hut.tris }, pouch: await page.evaluate(() => window.__CTX__.combat?.net?.count ?? null) };
};
// From leg 4's own save she stands 4 m from Ansel, and "The Wrong Tide" starts by itself after 2 s there (src/game/wrong-tide/
// index.js): the scene is already up when the beat begins. The driver talks and plays it only when the quest has not started
// (its fixture's case), so at c1e03c5 she stood in the open scene for the whole leg. It is played through here first.
{
  const tide = DRIVE['gauge-tide'];
  DRIVE['gauge-tide'] = async (page, K, b, maxS) => {
    await sleep(2500);
    const opened = (await page.evaluate(yardsNow)).busy ? { played: await SH.playScene(page, K, 60) } : null;
    const r = await tide(page, K, b, maxS);
    return { ...(opened ? { opened } : {}), ...r };
  };
}

/**
 * (M3 wave 3c) 'scar-flight' starts where 'tube-rest' left her, in the tube shelter on the hornito field (11.5 m), and the
 * Scar road launches on foot off the Yards shelf's east edge (roads.js SCAR_LAUNCH (228, 16), 142.8 m; area B, ca864c5:
 * T3 on Rust Cone cannot be reached on foot). Area B's driver walks to 5 m behind the launch by the nav grid inside 40 %
 * of the beat's drive (56 s): at bbe5fce (run 20261121T072017Z-bbe5fce-e-w3c-leg6-tail, toward T3 then) it timed out on
 * Rust Cone's side. The walk up is drawn first here on walk-route.js's line round the shelf's faces (Node, recipe ground:
 * 490 m and 131 m of rise from the tube's Brazier, about 138 s at a sprint under the game's grade law), with its own
 * allowance (WALK_UP_S, said in its numbers: over the beat's 70 s budget); then area B's driver from there.
 */
const WALK_UP_S = 170;
/**
 * (M3 wave 7) In the page: after the seventh post, the approach to the Scar-foot field (src/game/hour2/approach.js): one
 * straight leg out past the field with the wind behind her, one turn, a final into the wind with S-turns while she has
 * height to spare. A and D held on its bearing, as FLY_ROAD holds them on the pilot's (the hand the Node rows fly). Until
 * wave 6 the road's own hand orbited the field: 34.9 s of circling on the page at a1645fc.
 */
const APPROACH = async ({ field, capS = 120 }) => {
  const C = window.__CTX__, p = C.player, E = C.engine, f = p.kite;
  const A = await import('/src/game/hour2/approach.js');
  const P = await import('/src/game/kite/pilot.js');
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  const frame = () => new Promise((res) => requestAnimationFrame(res));
  const S = {}, phases = { out: 0, final: 0 }, t0 = E.simTime;
  let kL = false, kR = false, last = E.simTime, prevH = f.heading, turned = 0, net = 0, sTurns = 0, side = 0;
  while (E.simTime - t0 < capS && (p.flight === 'gliding' || p.flight === 'opening')) {
    const h = A.approachField(f, field, S);
    phases[h.phase] += E.simTime - last;
    last = E.simTime;
    let dh = f.heading - prevH; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    turned += Math.abs(dh); net += dh; prevH = f.heading;
    if (S.side && S.side !== side) { if (side) sTurns++; side = S.side; }
    const b = P.bankToward(f, h.want);
    if ((b < 0) !== kL) { kL = b < 0; key('KeyA', kL); }
    if ((b > 0) !== kR) { kR = b > 0; key('KeyD', kR); }
    await frame();
  }
  key('KeyA', false); key('KeyD', false);
  return { state: p.flight, s: +(E.simTime - t0).toFixed(2), phases: { out: +phases.out.toFixed(1), final: +phases.final.toFixed(1) }, turnAt: S.turnAt ?? null,
    turnedDeg: Math.round(turned * 180 / Math.PI), netTurnDeg: Math.round(net * 180 / Math.PI), sTurnSwaps: sTurns,
    land: p.kitePilot?.last?.land ?? null, at: { x: +p.position.x.toFixed(1), y: +p.position.y.toFixed(1), z: +p.position.z.toFixed(1) } };
};
if (DRIVE['scar-flight']) {
  const rr = SCAR_LAUNCH.bearing * Math.PI / 180, back = { x: SCAR_LAUNCH.x - Math.sin(rr) * 5, z: SCAR_LAUNCH.z + Math.cos(rr) * 5 };
  DRIVE['scar-flight'] = async (page, K, b, maxS) => {
    let walkUp = null;
    const far = await page.evaluate((x, z) => { const q = window.__CTX__.player.position; return Math.hypot(q.x - x, q.z - z); }, back.x, back.z);
    if (far > 30) {
      const sim0 = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null);
      const w = await walkLong(page, K, back, 2.0, WALK_UP_S);
      const sim1 = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null);
      walkUp = { ok: w.ok, to: back, at: w.at, s: w.s, simS: sim0 != null && sim1 != null ? +(sim1 - sim0).toFixed(1) : null, metres: w.metres, plans: w.plans, stalls: w.stalls, allowanceS: WALK_UP_S };
    }
    // area B's pieces (tools/gates/kite/scar-flight-drive.mjs): the arm bars read on every frame, the run off the launch,
    // the seven posts on the road's hand; then this lane's approach (APPROACH) instead of the road's orbit
    await page.evaluate(BARS_INSTALL);
    await page.evaluate(() => { window.__ROAD = null; });
    const launch = await scarLaunchOnFoot(page, K, Math.max(30, maxS * 0.4));
    if (!launch.ok) return { launch, walkUp, bars: await barsNow(page) };
    const road = await page.evaluate(FLY_ROAD, { ...SCAR_ROAD, stopAt: SCAR_ROAD.posts.length, capS: Math.max(150, maxS) });
    const app = road.i === SCAR_ROAD.posts.length && (await page.evaluate(() => window.__CTX__.player.flight)) === 'gliding'
      ? await page.evaluate(APPROACH, { field: { ...SCAR_FIELD }, capS: 120 }) : null;
    for (let i = 0; i < 40; i++) { if (await page.evaluate(() => window.__CTX__.player.flight === 'none')) break; await sleep(100); }
    await sleep(1200);   // the stow after the landing (the bars read it too)
    const land = app?.land ?? road.land ?? null;
    const flight = { i: road.i, state: app?.state ?? road.state, s: road.s + (app?.s ?? 0), passes: road.passes, lastPostS: road.passes.at(-1)?.t ?? null,
      phases: { ...(app ? app.phases : {}), roadOrbit: road.phases?.orbit ?? 0 }, approach: app, land };
    // (M3 wave 7) on the Scar-foot field by the game's own landing record: `field` (src/hero/kiteFlight.js: inside any
    // marked field, roads.js LANDING_FIELDS) and `near` (which one); the distance to the centre is said beside them
    const onField = land ? { near: land.near ?? null, field: land.field ?? null, fromCentreM: +Math.hypot(land.x - SCAR_FIELD.x, land.z - SCAR_FIELD.z).toFixed(1), r: SCAR_FIELD.r,
      on: land.near === SCAR_FIELD.near && land.field === true } : null;
    return { launch, flight, bars: await barsNow(page), walkUp, onField };
  };
}

/** (M3 wave 4) The sim second each hour-two stage was reached, so a beat's time ends at its event and not at the driver's
 * last look at it (the picture's turn of the head, the stow, the settle). */
function installReached() {
  const R = (window.__reached = {});
  const tick = () => {
    try {
      const C = window.__CTX__, t = C?.engine?.simTime;
      if (Number.isFinite(t)) for (const id of Object.keys(C.quests || {})) for (const s of C.quests[id]?.report?.().reached ?? []) if (R[`${id}:${s}`] == null) R[`${id}:${s}`] = t;
      // (M3 wave 5) the world beats' own events: the weather is the trade and the kite may fly (weather-clears), first seen
      const E = C?.environment;
      if (Number.isFinite(t) && R['world:weather-clears'] == null && E?.weather === 'trade' && E.flyable?.() === true && R['world:weather-was-calima']) R['world:weather-clears'] = t;
      if (E?.weather === 'calima') R['world:weather-was-calima'] = true;
    } catch { /* the read never stops the page */ }
    setTimeout(tick, 50);
  };
  tick();
}

/** Presented-frame intervals while playing with the loading sheet closed; screenshots apart (first-hour.mjs's). */
function installHitch() {
  const H = (window.__hitch = { n: 0, max: 0, over33: 0, over50: 0, pause: 0, skip: false, last: 0, was: false, list: [], gl: {}, loaf: [], res: [], marks: [] });
  // (M3 wave 5) what each long frame was doing, as A-region-hitch reads it (tools/perf/region-hitch-cause.mjs): the GL calls
  // since the frame before (shader compiles and links, texture and buffer uploads: count and ms), the long-animation-frame
  // scripts, the responses that landed and the game's own region and load events. At 23f4dba leg 4 had three frames over
  // 50 ms 2.8-3.1 s after CONTINUE that nothing named
  try {
    const P = WebGL2RenderingContext.prototype;
    for (const k of ['compileShader', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D',
      'texStorage2D', 'texStorage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D', 'bufferData', 'bufferSubData', 'generateMipmap']) {
      const f = P[k]; if (typeof f !== 'function') continue;
      const c = (H.gl[k] = { n: 0, ms: 0 });
      P[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { c.n++; c.ms += performance.now() - t; } };
    }
    new PerformanceObserver((l) => { for (const e of l.getEntries()) {
      if (H.loaf.length > 400) H.loaf.shift();
      H.loaf.push({ t: e.startTime, d: Math.round(e.duration), scripts: (e.scripts || []).filter((q) => q.duration >= 3).map((q) => ({ fn: q.sourceFunctionName, url: (q.sourceURL || '').replace(/^.*\//, '').replace(/\?.*$/, ''), d: Math.round(q.duration) })) });
    } }).observe({ type: 'long-animation-frame', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (H.res.length > 600) H.res.shift(); H.res.push({ url: e.name.replace(/^.*\/\/[^/]+\//, ''), start: e.startTime, end: e.responseEnd, bytes: e.encodedBodySize }); } }).observe({ type: 'resource', buffered: true });
  } catch (e) { H.obsError = String(e); }
  let bound = false;
  const bind = () => {
    const ev = window.__CTX__?.events;
    if (bound || !ev?.on) return;
    bound = true;
    for (const k of ['region-enter', 'region-leave', 'region-approach', 'region-depart', 'region-load-step', 'loading-hidden', 'brazier-rest-start', 'brazier-rest', 'weather-changed'])
      ev.on(k, (e) => { if (H.marks.length < 300) H.marks.push({ t: Math.round(performance.now()), tag: k, region: e?.region ?? null, step: e?.step ?? null }); });
  };
  const snap = () => { const o = {}; for (const k in H.gl) o[k] = [H.gl[k].n, H.gl[k].ms]; return o; };
  let prev = snap();
  const tick = (t) => {
    bind();
    const C = window.__CTX__, L = document.getElementById('loading'), sheet = !!L && !L.classList.contains('hidden');
    const playing = C?.state === 'playing' && !sheet;
    const cur = snap();
    if (H.last && playing && H.was) {
      const d = t - H.last;
      // (M4 w0g, R-M4-35) the parts inside her update that took the time (frame-cause.mjs installParts), kept with each
      // frame over 33 ms: at 4188c31c leg 6's 50.1 and 50.2 ms frames were Player.update (42.5-51.6 ms), named no further
      const parts = window.__fc ? window.__fc.take(d > 33.4 && !H.pause && !H.skip) : null;
      if (H.pause || H.skip) { if (!H.pause) H.skip = false; } else {
        H.n++; if (d > H.max) H.max = d; if (d > 33.4) H.over33++;
        if (d > 50) H.over50++;
        if (d > 33.4) {
          if (H.list.length < 60) {
            const p = C.player?.position, gl = {};
            for (const k in cur) { const dn = cur[k][0] - prev[k][0], dm = cur[k][1] - prev[k][1]; if (dn) gl[k] = [dn, Math.round(dm * 10) / 10]; }
            H.list.push({ ms: +d.toFixed(1), t: Math.round(t), d: +d.toFixed(1), gl, sim: +(C.engine?.simTime ?? 0).toFixed(2), x: +(p?.x ?? 0).toFixed(0), z: +(p?.z ?? 0).toFixed(0), travels: C.hour2?.walkLine?.stats?.walked ?? 0, flight: C.player?.flight ?? null,
              programs: C.renderer?.info?.programs?.length ?? C.engine?.renderer?.info?.programs?.length ?? null, parts });
          }
        }
      }
    }
    if (!H.playAt && playing) H.playAt = Math.round(t);
    // (M3 wave 5) the Malpais' own build (src/world/sites/malpais-region.js: cold, building, ready) and the sheet, marked
    // the frame they change, so a long frame says what was landing
    const M = C?.terrain?.malpais, ms = M ? `${M.state}:${M.stats?.builds ?? 0}` : null;
    if (ms !== H._ms) { H._ms = ms; if (ms && H.marks.length < 300) H.marks.push({ t: Math.round(t), tag: `malpais:${M.state}`, builds: M.stats?.builds ?? 0, compile: M.stats?.compile ?? null, totalMs: M.stats?.totalMs ?? null }); }
    if (sheet !== H._sheet) { H._sheet = sheet; if (H.marks.length < 300) H.marks.push({ t: Math.round(t), tag: sheet ? 'sheet-up' : 'sheet-down' }); }
    prev = cur; H.was = playing; H.last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function shot(page, runDirPath, name) {
  try {
    await page.evaluate(() => { if (window.__hitch) window.__hitch.pause++; });
    const buf = await page.screenshot({ type: 'png' });
    await page.evaluate(() => { if (window.__hitch) { window.__hitch.pause--; window.__hitch.skip = true; } });
    await sharp(buf).resize(1600, 900, { fit: 'fill' }).jpeg({ quality: 82 }).toFile(path.join(runDirPath, `${name}.jpg`));
    return `${name}.jpg`;
  } catch { return null; }
}

async function boot(page, rec) {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
  const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, rec);
  if (!wrote?.ok) throw new Error(`start record not written: ${JSON.stringify(wrote)}`);
  await page.goto('about:blank', { waitUntil: 'load', timeout: 30000 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
  await sleep(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
  await sleep(300);
  // (M3 wave 5) --no-settle: the same build with the start warm-up's wait for the region builds taken out (a measurement of
  // what the wait moves: src/core/regions.js settleRegions)
  if (NO_SETTLE) await page.evaluate(() => { const E = window.__CTX__.engine, w = E.warmStart.bind(E); E.warmStart = (...a) => { if (E.regions) E.regions.startWait = null; return w(...a); }; });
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
  // (M3 wave 4) and the loading sheet away (a slow page: leg 5 of the first chain was read with the sheet still up)
  await page.waitForFunction(() => { const L = document.getElementById('loading'); return !L || L.classList.contains('hidden'); }, { timeout: 60000, polling: 100 }).catch(() => {});
  await sleep(2000);
}

async function runLeg(leg, startRec, startName) {
  const L = { leg, from: startName, beats: [], rows: {}, console: [], error: null };
  let vite = null, browser = null, profile = null, slotTaken = false;
  const t0 = Date.now();
  try {
    for (let i = 0; i < 60 && (await portOpen(PORT)); i++) await sleep(500);
    if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
    const slot = await takeMachineSlot({ who: `int e+f hour-two leg ${leg} ${PORT}`, waitS: 10800, log });
    if (!slot.ok) throw new Error(slot.why);
    slotTaken = true;
    L.slotTakenAt = new Date().toISOString();
    L.slotWaitS = Math.round((Date.now() - t0) / 1000);
    const tC = Date.now();   // the leg's cap and its Chrome seconds count from the slot, not from the wait for it
    vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
    // (M4 w0c) a run stopped by a signal exits through the slot's own handler (chrome-slot.mjs: release, then exit 130)
    // and never reaches the finally below, so its Vite was left serving the port. The exit hook stops it on every path
    // (each leg has its own Vite: their process groups are kept in one set, and the one hook stops whichever is still up)
    if (!process.__h2Vites) { process.__h2Vites = new Set(); process.on('exit', () => { for (const pid of process.__h2Vites) { try { process.kill(-pid, 'SIGTERM'); } catch { /* */ } } }); }
    process.__h2Vites.add(vite.pid);
    for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
    if (!(await portOpen(PORT))) throw new Error(`vite did not open ${PORT}`);
    installProfileCleanup();
    profile = profileDir(PORT);
    browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940',
        '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
    page.on('console', (m) => { if (m.type() === 'error') L.console.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => L.console.push(`pageerror: ${String(e).slice(0, 300)}`));
    await page.evaluateOnNewDocument(installHitch);
    await page.evaluateOnNewDocument(installParts);
    await page.evaluateOnNewDocument(installReached);
    const rec = { ...startRec, savedAt: Date.now() };
    await boot(page, rec);
    const tPlay = Date.now();
    const K = SH.keys(page);
    const T = () => +((Date.now() - tPlay) / 1000).toFixed(1);
    L.start = { ...(await page.evaluate(where)), hour: await page.evaluate(() => window.__CTX__.environment.time), weather: await page.evaluate(() => window.__CTX__.environment.weather),
      regions: await page.evaluate(() => window.__CTX__.engine.regionStatus?.() ?? null), recordAt: rec.position, shot: await shot(page, runDir, `l${leg}-00-continued`) };
    // row 0 (HT0): is WALK THE LINE offered here (leg 4 starts at 0:55)? The game's own travel seam (hour.js ctx.travel):
    // its nodes and its answer for B1, and the nearest live Instrument that is alert or attacking (the 60 m refusal)
    L.travel = await page.evaluate(() => {
      const C = window.__CTX__, T = C.travel, p = C.player.position;
      let near = null;
      for (const m of C.machines?.list || []) {
        if (!m || m.alive === false || !m.position) continue;
        const d = Math.hypot(m.position.x - p.x, m.position.z - p.z);
        if (!near || d < near.m) near = { kind: m.kind, state: m.state, m: +d.toFixed(1) };
      }
      const wary = (C.machines?.list || []).filter((m) => m && m.alive !== false && m.position && (m.state === 'alert' || m.state === 'attack'))
        .map((m) => +Math.hypot(m.position.x - p.x, m.position.z - p.z).toFixed(1)).sort((a, b) => a - b);
      return { seam: !!T, nodes: T?.nodes?.() ?? null, canWalkB1: T ? (T.canWalk('bm-01') ?? 'offered') : null, nearestInstrument: near, waryWithin60: wary.filter((d) => d < 60).length, nearestWaryM: wary[0] ?? null };
    }).catch((e) => ({ error: String(e).slice(0, 200) }));
    log(`leg ${leg} start: WALK THE LINE to B1 ${JSON.stringify(L.travel)}`);
    L.rows.continued = { pass: Math.hypot(L.start.x - rec.position.x, L.start.z - rec.position.z) < 0.5 && Math.abs(L.start.hour - rec.hour) < 0.05,
      dxz: +Math.hypot(L.start.x - rec.position.x, L.start.z - rec.position.z).toFixed(3), hour: +L.start.hour.toFixed(3), recordHour: rec.hour };
    if (BOOT_PROBE > 0) {
      // (M3 wave 5) the first seconds after CONTINUE only, BOOT_PROBE times in this one Chrome (leg 4's long frames at
      // 2.8-3.1 s after CONTINUE came in some runs and not others)
      L.boots = [];
      for (let n = 0; n < BOOT_PROBE; n++) {
        if (n > 0) await boot(page, { ...startRec, savedAt: Date.now() });
        await sleep(10000);
        const H = await page.evaluate(() => { const H = window.__hitch; return { frames: H.n, maxMs: +H.max.toFixed(1), over33: H.over33, over50: H.over50, list: H.list, playAt: H.playAt ?? null, marks: H.marks.slice(0, 80), res: H.res, loaf: H.loaf, closedAfterMs: document.getElementById('loading')?.dataset?.closedAfterMs ?? null, startWarm: window.__CTX__.engine?.startWarm ?? null }; });
        H.list = H.list.map((f) => ({ ...f, afterPlayMs: H.playAt != null ? f.t - H.playAt : null, ...causeOf(f, H.marks, H.res, H.loaf), fetchedNear: H.res.filter((r) => r.end >= f.t - f.d - 400 && r.end <= f.t + 2).map((r) => r.url).slice(0, 12) }));
        delete H.res; delete H.loaf;
        L.boots.push(H);
        log(`leg ${leg} boot ${n + 1}: ${H.over33} over 33 ms, ${H.over50} over 50 (max ${H.maxMs}); ${H.list.map((f) => `${f.ms} ms at +${f.afterPlayMs} ms: ${f.cause}`).join('; ')}`);
      }
      return L;
    }
    let k = 0, guard = null;
    // (M3 wave 5) the dodge reader runs while the Yards can strike (plugged to quench-4), and its log goes in the leg's report
    const GUARDED = new Set(['plugged', 'quench-1', 'quench-2', 'quench-3', 'quench-4', 'yards-quiet']);
    for (const b of beatsOfLeg(leg)) {
      if (guard && !GUARDED.has(b.id)) { L.dodge = await guard.stop(); guard = null; }
      if (!guard && GUARDED.has(b.id) && !args.includes('--no-dodge')) guard = dodgeGuard(page);
      if ((Date.now() - tC) / 1000 > LEG_BUDGET_S) { L.beats.push({ leg, beat: b.id, ok: false, why: `not run: the leg's ${LEG_BUDGET_S} s cap` }); continue; }
      const needs = b.needs.map((id) => [id, NEEDS[id].probe]);
      let driven = null;
      // (M3 wave 3c) a beat the start record has already reached is not driven again (a --resume start)
      const already = DRIVE[b.id] && (await page.evaluate(beatProbe, { id: b.id, quest: b.quest }, needs)).ok;
      // (M3 wave 4) a quest's beats are in order: after one that is driven and not reached the rest of its quest cannot come
      const stuck = b.quest && L.beats.find((x) => x.stuck === b.quest);
      if (stuck && !already) { L.beats.push({ leg, beat: b.id, ok: false, why: `not run: '${stuck.beat}' before it was not reached` }); continue; }
      if (DRIVE[b.id] && !already) {
        // R8's shorter budget stands on a piece (B2's WALK THE LINE node); while that piece is missing the beat is driven
        // on its wave-1 route and budget (wave1S), and its numbers say so
        const pre = b.wave1S ? await page.evaluate(beatProbe, { id: b.id, quest: b.quest }, needs) : null;
        const onWave1 = !!(pre && pre.missing.some((id) => /^travel:|^bm:/.test(id)));
        const maxS = Math.max(60, (onWave1 ? b.wave1S : b.budgetS) * 2);
        const tD = Date.now();
        const sim0 = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null).catch(() => null);
        try { driven = await DRIVE[b.id](page, K, b, maxS); } catch (e) { driven = { error: String(e?.message || e).slice(0, 300) }; }
        driven.s = +((Date.now() - tD) / 1000).toFixed(1);
        // (M3 wave 3c) the beat's budget is GAME time: the sim seconds the drive took beside its wall seconds
        const sim1 = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null).catch(() => null);
        if (sim0 != null && sim1 != null) driven.simS = +(sim1 - sim0).toFixed(1);
        // the beat's own time: to its event, and (scar-flight, by ruling) from the kite's open
        await sleep(150);   // the reached clock's own step is 50 ms
        const reachedAt = await page.evaluate((k) => window.__reached?.[k] ?? null, `${b.quest ?? 'world'}:${b.id}`).catch(() => null);
        if (reachedAt != null && sim0 != null && reachedAt >= sim0) driven.tookS = +(reachedAt - sim0).toFixed(1);
        // (M3 wave 5) reached with no clock of its own (a world beat with no event read): its sim seconds stand for it
        else if (driven.simS != null) { driven.tookS = driven.simS; driven.tookFrom = 'sim seconds of the drive (no event clock)'; }
        if (b.id === SCAR_FLIGHT_BUDGET.beat) { const s = driven.flight?.land?.seconds; driven.fromOpenS = Number.isFinite(s) ? s : null; }
        driven.bar = b.id === SCAR_FLIGHT_BUDGET.beat ? { s: SCAR_FLIGHT_BUDGET.s, from: SCAR_FLIGHT_BUDGET.from, within: driven.fromOpenS != null && driven.fromOpenS <= SCAR_FLIGHT_BUDGET.s }
          : { s: b.budgetS, within: driven.tookS != null ? driven.tookS <= b.budgetS : null };
        if (onWave1) driven.budget = { wave1S: b.wave1S, maxS, why: `R8's route needs ${pre.missing.filter((id) => /^travel:|^bm:/.test(id)).join(', ')}` };
        log(`leg ${leg} ${b.id}: driven in ${driven.s} s (sim ${driven.simS ?? '?'} s, to its event ${driven.tookS ?? '?'} s, bar ${driven.bar.s}${driven.fromOpenS != null ? `, from the open ${driven.fromOpenS}` : ''}) ${JSON.stringify(driven).slice(0, 300)}`);
      }
      const pr = await page.evaluate(beatProbe, { id: b.id, quest: b.quest }, needs);
      // wave 1: no beat has a driver. A beat whose needs are all there and that is not reached fails "no driver" (rule 14)
      // (M3 wave 5) a beat reached OVER its budget fails by that name (until wave 4 only reaching it was graded: weather-clears
      // 66.0 s of 30, tube-rest 50.4 of 40 and rung-7-held 64.3 of 45 printed PASS at 23f4dba)
      const over = pr.ok && driven?.bar?.within === false;
      // (M4 fix round) a driver may grade its own drive (weather-clears: the walk to the Brazier must arrive): reached
      // that way still fails, by the driver's reason
      const driveFail = pr.ok && !over && typeof driven?.failWhy === 'string' ? driven.failWhy : null;
      const why = driveFail ? `driven, reached, but ${driveFail}` : over ? `over budget: ${b.id === SCAR_FLIGHT_BUDGET.beat ? `${driven.fromOpenS} s from the kite's open` : `${driven.tookS} s to its event`} against ${driven.bar.s} s`
        : pr.ok ? null : pr.missing.length ? `not built: ${NEEDS[pr.missing[0]].what}`
        : driven ? `driven, not reached: ${JSON.stringify(driven).slice(0, 200)}` : `no driver: every need is there, the beat is not driven yet (rule 14)`;
      const row = { leg, beat: b.id, ok: pr.ok && !over && !driveFail, reached: pr.ok, overBudget: over, why, missing: pr.missing, hp: pr.hp, t: T(), hour: pr.hour, weather: pr.weather, at: pr.at, region: pr.region,
        budgetS: b.budgetS, danger: b.danger ?? null, numbers: { ...pr.numbers, quests: pr.quests, ...(driven ? { driven } : {}), ...(pr.ok && pr.missing.length ? { standIn: true } : {}) } };
      if (driven && !pr.ok && b.quest && b.leg === 5) row.stuck = b.quest;   // (legs 4 and 6 keep driving: their drivers recover)
      if (driven) row.numbers.yards = await page.evaluate(yardsNow).catch(() => null);
      if (k === 0 || driven) row.shot = await shot(page, runDir, `l${leg}-${String(k + 1).padStart(2, '0')}-${b.id}`);
      k++;
      L.beats.push(row);
      log(`leg ${leg} ${b.id}: ${row.ok ? 'PASS' : 'FAIL'} hp ${row.hp} ${row.why ? `(${row.why.slice(0, 140)})` : ''}`);
    }
    if (guard) { L.dodge = await guard.stop(); guard = null; }
    // what a player would see if the leg sat still for 20 s (the world, the weather's own clock): the hitch counter runs
    await sleep(20000);
    L.hitch = await page.evaluate(() => { const H = window.__hitch; return { frames: H.n, maxMs: +H.max.toFixed(1), over33: H.over33, over50: H.over50, list: H.list, playAt: H.playAt ?? null, marks: H.marks.slice(0, 80), res: H.res, loaf: H.loaf }; });
    // (M3 wave 5) each frame over 50 ms named (compile, upload, fetch/decode, nav or unattributed), with the responses and
    // the scripts that fell in it; the raw lists are not kept
    L.hitch.list = L.hitch.list.map((f) => ({ ...f, afterPlayMs: L.hitch.playAt != null ? f.t - L.hitch.playAt : null, ...causeOf(f, L.hitch.marks, L.hitch.res, L.hitch.loaf),
      fetchedNear: L.hitch.res.filter((r) => r.end >= f.t - f.d - 400 && r.end <= f.t + 2).map((r) => r.url).slice(0, 12) }));
    delete L.hitch.res; delete L.hitch.loaf;
    L.after20s = { ...(await page.evaluate(where)), hour: await page.evaluate(() => +window.__CTX__.environment.time.toFixed(3)), weather: await page.evaluate(() => window.__CTX__.environment.weather) };
    L.endRecordFull = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); return n ? S.latest(n) : null; }).catch(() => null);
    L.endRecordAt = L.endRecordFull ? { kind: L.endRecordFull.kind, reason: L.endRecordFull.reason, hour: L.endRecordFull.hour, x: L.endRecordFull.position?.x, z: L.endRecordFull.position?.z } : null;
    L.end = { ...(await page.evaluate(where)), systemErrors: await page.evaluate(() => (window.__GAME__?.systemErrors || []).map((e) => `${e.key}: ${e.message}`).slice(0, 8)) };
  } catch (e) {
    L.error = String(e?.stack || e).slice(0, 1200);
    log(`leg ${leg} error: ${L.error.slice(0, 300)}`);
  } finally {
    L.chromeSeconds = Math.round((Date.now() - t0) / 1000) - (L.slotWaitS ?? 0);
    try { await browser?.close(); } catch { /* */ }
    if (profile) disposeProfile(profile);
    if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } process.__h2Vites?.delete(vite.pid); vite = null; }
    if (slotTaken) releaseMachineSlot(log);
  }
  for (const b of beatsOfLeg(leg)) if (!L.beats.some((x) => x.beat === b.id)) L.beats.push({ leg, beat: b.id, ok: false, why: L.error ? `not run: the leg stopped (${L.error.slice(0, 100)})` : 'not run' });
  L.passed = `${L.beats.filter((b) => b.ok).length}/${beatsOfLeg(leg).length}`;
  return L;
}

/* ------------------------------------------------------------------ main */

// (M4 w0c fix) every leg without --chain is refused before it takes Chrome time; a run stopped by a signal (as
// 20261205T144418Z was, after its first picture) still writes its report, with `stopped` and `counts: false`
if (!guardUnchained({ legs: LEGS, all: ALL_LEGS, chain: CHAIN, args, row: 'A-hour-two', log })) process.exit(2);
report.countsWhy = whyNotCounted({ legs: LEGS, all: ALL_LEGS, chain: CHAIN, dirty, probes: { '--handoff': !!HANDOFF, '--resume': !!RESUME, '--boot-probe': BOOT_PROBE > 0, '--no-settle': NO_SETTLE } });
report.counts = report.countsWhy.length === 0;
if (!report.counts) log(`this run does NOT count for A-hour-two: ${report.countsWhy.join('; ')}`);
mkdirSync(runDir, { recursive: true });
// (M4 runners) A-late-programs in every leg, or no run: the preload is loaded here, before the first launch (late-check.mjs)
const lateArm = await armLateCheck({ dir: path.join(runDir, 'late-programs') });
if (!lateArm.ok) { log(`REFUSED: ${lateArm.why}`); process.exit(2); }
log(`late-shader check: ${lateArm.how}, every leg, into ${lateArm.dir}`);
report.lateCheck = { dir: lateArm.dir, how: lateArm.how };
const legWindows = [];
const stopGuard = writeOnStop({ report, file: path.join(runDir, 'report.json'), log });
try {
  let carry = null;
  for (const leg of LEGS) {
    let start = null, name = null;
    if (RESUME && resumes[leg]) { start = resumes[leg]; name = `the record leg ${leg} left in ${RESUME} (a tail run: --resume)`; }
    else if (CHAIN && carry) { start = carry; name = `the record leg ${leg - 1} left in this run (${carry.kind} '${carry.reason}', hour ${carry.hour})`; }
    else if (HANDOFF && handoffs[leg - 1]) { start = handoffs[leg - 1]; name = `the record leg ${leg - 1} left in ${HANDOFF}`; }
    else if (HANDOFF && leg > 4) { report.legs.push({ leg, from: 'handoff', error: `no end record of leg ${leg - 1} in ${HANDOFF}`, beats: beatsOfLeg(leg).map((b) => ({ leg, beat: b.id, ok: false, why: 'not run: no handoff save' })), passed: `0/${beatsOfLeg(leg).length}` }); continue; }
    else { start = fixture(leg); name = `fixture(${leg})`; }
    log(`leg ${leg} from ${name}`);
    const win = { leg, from: new Date().toISOString(), to: null };
    legWindows.push(win);
    const L = await runLeg(leg, start, name);
    win.to = new Date().toISOString();
    carry = L.endRecordFull ?? null;
    report.legs.push(L);
    writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
  }
} finally {
  const all = report.legs.flatMap((l) => l.beats || []);
  const want = BEATS.filter((b) => LEGS.includes(b.leg)).length;
  report.beats = `${all.filter((b) => b.ok).length}/${want}`;
  report.chromeSeconds = report.legs.reduce((s, l) => s + (l.chromeSeconds || 0), 0);
  for (const w of legWindows) w.to ||= new Date().toISOString();
  report.latePrograms = gradeLate({ dir: lateArm.dir, legs: legWindows });
  // (M4 w0g, R-M4-35: R-M4-16 holds for hour two) every frame over 50 ms named in plain words: the preload's record of the
  // same frame (its page clock `t` and length) and the parts timed inside her update (frame-cause.mjs)
  try {
    const recs = preloadFrames(lateArm.dir);
    let unnamed = 0;
    for (const l of report.legs) for (const f of l.hitch?.list || []) {
      if (!(f.ms > 50)) continue;
      const rec = recs.find((r) => Math.abs((r.t ?? -1e9) - f.t) <= 2 && Math.abs((r.d ?? 0) - f.ms) <= 1.05) ?? null;
      f.named = frameCause({ ms: f.ms, rec, parts: f.parts ?? null });
      f.named.sys = rec?.sys ?? null;
      if (f.named.cause === 'unknown') unnamed++;
      log(`leg ${l.leg} frame ${f.ms} ms (sim ${f.sim} s): ${f.named.words}`);
    }
    report.frames50 = { unnamed };
  } catch (e) { report.frames50 = { error: String(e?.message || e).slice(0, 200) }; }
  writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
  stopGuard.done();
  log(`report: ${path.join(runDir, 'report.json')} (${report.counts ? 'counts for the row' : `does NOT count: ${report.countsWhy.join('; ')}`})`);
  for (const l of report.legs) log(`leg ${l.leg}: ${l.passed}${l.error ? ` (error: ${l.error.slice(0, 120)})` : ''}`);
  log(`beats ${report.beats}; ${report.chromeSeconds} s of Chrome`);
  log(lateLine(report.latePrograms));
}
