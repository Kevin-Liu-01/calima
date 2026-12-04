#!/usr/bin/env node
/**
 * "THE WRONG TIDE" BY INPUT (M3 area G1): leg 5's five quest beats from its fixture (or a handoff record), from the real
 * title by CONTINUE, then page rows in the same session. One Chrome, the machine-wide slot, its own Vite on --port.
 *
 *   node tools/gates/wrong-tide/run.mjs --port 5285 [--label g1-wrong-tide] [--rows-only] [--handoff report.json]
 *
 * ROWS after the beats: `save` (CONTINUE again: rung 3 still hers and worn, the quest done, the Gauge on the Pan Houses'
 * clock); `mist` (her own Brine mist: 4 s in it with rung 2 and with rung 3, her speed factor and build-up); `gauge` (struck
 * by one arrow's damage: awake, its attacks, the Brine on her, it wades away and is calm again; never under the spared floor
 * while the quest runs). The outline at 20 m is rung3-probe-page.mjs (a film probe: the world frozen).
 * `stab` (M3 wave 4: Stilt Stab, with her standing 2.6 m off its nose, and its two pictures).
 * Output: <review>/runs/<utc>-<commit>-<label>/report.json and pictures, never the repo.
 */
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUNS, assertOutsideRepo } from '../../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../chrome-profile.mjs';
import { takeMachineSlot, releaseMachineSlot } from '../../chrome-slot.mjs';
import { fixture } from '../systems/hour-two-fixtures.mjs';
import * as SH from '../systems/slice-hour.mjs';
import { beatsOfLeg, WRONG_TIDE_ID } from '../../../src/game/hour2/plan.js';
import { DRIVE5, now } from './drive.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = guardPort(flag('--port'));
const LABEL = flag('--label', 'g1-wrong-tide');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[wrong-tide ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD'), dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
const runDir = path.join(RUNS, `${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const report = { row: 'G1-wrong-tide', commit, dirty, tree: REPO, startedAt: new Date().toISOString(), beats: [], rows: {}, console: [], error: null };

function installHitch() {
  const H = (window.__hitch = { n: 0, max: 0, over33: 0, over50: 0, pause: 0, skip: false, last: 0, was: false });
  const tick = (t) => {
    const C = window.__CTX__, L = document.getElementById('loading'), sheet = !!L && !L.classList.contains('hidden');
    const playing = C?.state === 'playing' && !sheet;
    if (H.last && playing && H.was) { const d = t - H.last; if (H.pause || H.skip) { if (!H.pause) H.skip = false; } else { H.n++; if (d > H.max) H.max = d; if (d > 33.4) H.over33++; if (d > 50) H.over50++; } }
    H.was = playing; H.last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
async function shot(page, name) {
  try {
    await page.evaluate(() => { if (window.__hitch) window.__hitch.pause++; });
    const buf = await page.screenshot({ type: 'png' });
    await page.evaluate(() => { if (window.__hitch) { window.__hitch.pause--; window.__hitch.skip = true; } });
    await sharp(buf).resize(1600, 900, { fit: 'fill' }).jpeg({ quality: 84 }).toFile(path.join(runDir, `${name}.jpg`));
    return `${name}.jpg`;
  } catch { return null; }
}
async function cont(page, rec = null) {
  if (rec) {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
    const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, rec);
    if (!wrote?.ok) throw new Error(`start record not written: ${JSON.stringify(wrote)}`);
  }
  await page.goto('about:blank', { waitUntil: 'load', timeout: 30000 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
  await sleep(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
  await sleep(300);
  const why = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.mn-title-item')].find((x) => /CONTINUE/.test(x.textContent));
    if (!b || b.disabled) return 'no CONTINUE on the title';
    b.click();
    const go = document.querySelector('.gs-slot.cont .gs-slot-go');
    if (!go) return 'no marked slot card';
    go.click();
    return null;
  });
  if (why) throw new Error(`continue: ${why}`);
  await page.waitForFunction(() => window.__CTX__?.state === 'playing', { timeout: 60000, polling: 50 });
  await page.waitForFunction(() => { const L = document.getElementById('loading'); return !L || L.classList.contains('hidden'); }, { timeout: 60000, polling: 100 }).catch(() => {});
  await sleep(2000);
}

/** In the page: her own mist, rung 2 then rung 3 (the pot's own field laid on her; the perk read through the loadout). */
async function mistRow() {
  const C = window.__CTX__, L = C.player.hero.loadout, P = C.player, B = C.brineOnHer;
  const wait = (s) => new Promise((r) => { const t0 = C.engine.simTime; const f = () => (C.engine.simTime - t0 >= s ? r() : requestAnimationFrame(f)); f(); });
  const { PotField, ensurePots } = await import('/src/combat/pots.js');
  const kit = ensurePots(C);
  const out = {};
  for (const id of ['pan-2', 'pan-3']) {
    await L.equipArmor(id); await wait(0.5);
    B.reset();
    const F = new PotField('brine', { x: P.position.x, y: P.position.y, z: P.position.z }); F.hits = new Set();
    kit.fields.push(F);
    let min = 1, peak = 0, n = 0, slow = 0;
    const t0 = C.engine.simTime, st0 = { ...B.stats };
    while (C.engine.simTime - t0 < 4) { await new Promise((r) => requestAnimationFrame(r)); n++; min = Math.min(min, P.brineK); peak = Math.max(peak, B.build); if (P.brineK < 1) slow++; }
    const i = kit.fields.indexOf(F); if (i >= 0) kit.fields.splice(i, 1);
    out[id] = { perk: L.perk, speedK: min, peakBuild: +peak.toFixed(1), slowFrames: slow, frames: n, soaked: B.stats.soaked - st0.soaked };
    await wait(0.4);
  }
  B.reset();
  out.pass = out['pan-2'].speedK < 1 && out['pan-2'].peakBuild > 30 && out['pan-3'].speedK === 1 && out['pan-3'].peakBuild === 0;
  return out;
}
/** In the page: the keeper struck, and what it does for up to 40 s of sim time. */
async function gaugeRow() {
  const C = window.__CTX__, W = C.wrongTide, k = W.keeper(), P = C.player, E = C.events;
  if (!k) return { pass: false, why: 'no keeper' };
  const ev = [], on = (n) => E.on(n, (e) => { if (!e?.machine || e.machine === k) ev.push({ n, kind: e?.kind ?? null, phase: e?.phase ?? null, t: +C.engine.simTime.toFixed(1) }); });
  for (const n of ['gauge-provoked', 'gauge-calm', 'machine-attack-phase']) on(n);
  const sim = () => C.engine.simTime, raf = () => new Promise((r) => requestAnimationFrame(r));
  const was = { hp: P.health, docile: k.docile, x: k.position.x, z: k.position.z };
  // she stands 9 m off its nose, where she walked (the row sets her place: a staged row, not a beat)
  const h = k.sc.heading; P.position.set(k.position.x + Math.sin(h) * 9, P.position.y, k.position.z + Math.cos(h) * 9); P._snapToGround?.();
  C.brineOnHer.reset();
  const st0 = { ...C.brineOnHer.stats };
  // (the quest's own update gives `spare` its value every frame: held true here, as it is until the rung is made)
  Object.defineProperty(k, 'spare', { get: () => true, set() {}, configurable: true });
  k.takeDamage({ impact: 12, source: 'player', point: null });
  let jets = 0, peak = 0, throwSeen = false; const t0 = sim(); const states = new Set();
  while (sim() - t0 < 24) { await raf(); peak = Math.max(peak, C.brineOnHer.build); states.add(k.state); if (k._throw?.visible) throwSeen = true; if (P.health < 40) P.health = 100; }
  jets = C.brineOnHer.stats.jets - st0.jets;
  const kinds = [...new Set(ev.filter((e) => e.n === 'machine-attack-phase' && e.phase === 'strike').map((e) => e.kind))];
  // now hurt: it breaks off
  if (k.docile) k.takeDamage({ impact: 5, source: 'player' });
  for (let i = 0; i < 40; i++) k.takeDamage({ impact: 30, source: 'player' });
  const floor = k.health / k.maxHealth, alive = k.alive;
  const t1 = sim(); let wade = false; while (sim() - t1 < 8) { await raf(); if (k._job === 'wadeAway') wade = true; }
  const out = { provoked: ev.some((e) => e.n === 'gauge-provoked'), states: [...states], strikes: kinds, jets, brinePeak: +peak.toFixed(1), throwSeen, floor: +floor.toFixed(3), alive, wadeAway: wade, calmAfter: k.docile, job: k._job, hpTaken: Math.round(was.hp - P.health) };
  k.health = k.maxHealth; delete k.spare; k.spare = false;
  out.pass = out.provoked && alive && floor > 0.1 && wade && out.calmAfter && kinds.includes('brine-jet') && jets > 0;
  return out;
}

/**
 * STILT STAB on the page: she strikes it and stands 2.6 m off its nose, kept there (a staged row: she does not step back), up
 * to 14 s. What its attacks were, each stab's windup, its distance at the strike, how far a foot of it rose, and her health.
 */
async function stabStart() {
  const C = window.__CTX__, k = C.wrongTide.keeper(), P = C.player;
  if (!k) return { why: 'no keeper' };
  const O = (window.__stab = { ev: [], hp: [], lift: 0, done: false });
  C.events.on('machine-attack-phase', (e) => { if (e?.machine && e.machine !== k) return; O.ev.push({ kind: e.kind, phase: e.phase, t: +C.engine.simTime.toFixed(2), d: +Math.hypot(P.position.x - k.position.x, P.position.z - k.position.z).toFixed(2), hp: Math.round(P.health) }); });
  // (the fight row leaves it wading off, which nothing wakes it from: back to its own loop first)
  k._calm(); k._job = 'station'; k._homeward = false; k._wadeOff = false; C.brineOnHer.reset(); P.health = P.maxHealth; k.health = k.maxHealth;
  const put = () => { const h = k.sc.heading; P.position.set(k.position.x + Math.sin(h) * 2.6, P.position.y, k.position.z + Math.cos(h) * 2.6); P._snapToGround?.(); };
  put();
  P.camYaw = Math.atan2(k.position.x - P.position.x, k.position.z - P.position.z) + Math.PI * 0.7;
  Object.defineProperty(k, 'spare', { get: () => true, set() {}, configurable: true });
  k.takeDamage({ impact: 4, source: 'player', point: null });
  const bones = []; k.root.traverse((o) => { if (o.isBone && /foot|hoof|toe|paw/i.test(o.name)) bones.push(o); });
  const y0 = new Map(), v = new P.position.constructor();
  const t0 = C.engine.simTime;
  const f = () => {
    if (C.engine.simTime - t0 > 14 || O.done) { O.done = true; delete k.spare; k.spare = false; k._calm(); return; }
    if (P.health < 30) P.health = P.maxHealth;
    // (held at 2.6 m until the strike; she is not stepping back, so the row reads the stab and not the jet)
    if (!k._attack || k._attack.phase === 'recover') { const d = Math.hypot(P.position.x - k.position.x, P.position.z - k.position.z); if (d > 3.0 || d < 2.0) put(); }
    if (k._attack?.kind === 'stilt-stab' && k._attack.phase === 'strike') for (const b of bones) { const y = v.setFromMatrixPosition(b.matrixWorld).y; if (!y0.has(b)) y0.set(b, y); O.lift = Math.max(O.lift, y - y0.get(b)); }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  return { ok: true, bones: bones.map((b) => b.name) };
}

async function main() {
  mkdirSync(runDir, { recursive: true });
  let vite = null, browser = null, profile = null, slotTaken = false;
  const t0 = Date.now();
  try {
    if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
    const slot = await takeMachineSlot({ who: `int g1 wrong-tide ${PORT}`, waitS: Number(flag('--wait', 3000)), log });
    if (!slot.ok) throw new Error(slot.why);
    slotTaken = true;
    const tC = Date.now();
    vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
    for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
    installProfileCleanup();
    profile = profileDir(PORT);
    browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
    page.on('console', (m) => { if (m.type() === 'error') report.console.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => report.console.push(`pageerror: ${String(e).slice(0, 300)}`));
    await page.evaluateOnNewDocument(installHitch);
    const HO = flag('--handoff');
    const rec = HO ? JSON.parse(readFileSync(HO, 'utf8')).legs.find((l) => l.leg === 4)?.endRecordFull : fixture(5);
    report.from = HO ?? 'fixture(5)';
    await cont(page, { ...rec, savedAt: Date.now() });
    const K = SH.keys(page);
    report.start = await now(page);
    await shot(page, '00-continued');
    if (!args.includes('--rows-only')) {
      let k = 0;
      for (const b of beatsOfLeg(5).filter((q) => q.quest === WRONG_TIDE_ID)) {
        k++;
        const tD = Date.now(), s0 = await page.evaluate(() => window.__CTX__.engine.simTime);
        let driven;
        try { driven = await DRIVE5[b.id](page, K, b, Math.max(70, b.budgetS * 2)); } catch (e) { driven = { error: String(e?.stack || e).slice(0, 400) }; }
        const s1 = await page.evaluate(() => window.__CTX__.engine.simTime), st = await now(page);
        const row = { beat: b.id, ok: st.reached.includes(b.id), simS: +(s1 - s0).toFixed(1), wallS: +((Date.now() - tD) / 1000).toFixed(1), budgetS: b.budgetS, hp: st.hp, hour: st.hour, at: st.p, driven, shot: await shot(page, `${String(k).padStart(2, '0')}-${b.id}`) };
        report.beats.push(row);
        log(`${b.id}: ${row.ok ? 'PASS' : 'FAIL'} sim ${row.simS} s (budget ${b.budgetS}) hp ${st.hp} ${row.ok ? '' : JSON.stringify(driven).slice(0, 400)}`);
        if (!row.ok) break;
      }
      report.hitch = await page.evaluate(() => { const H = window.__hitch; return { frames: H.n, maxMs: +H.max.toFixed(1), over33: H.over33, over50: H.over50 }; });
      const end = await now(page);
      report.end = end;
      if (end.done) {
        // her turned half round, so the picture holds the rung from in front as well
        await page.evaluate(() => { window.__CTX__.player.camYaw += Math.PI; }); await sleep(1500); await shot(page, '06-rung-3-front');
        await page.keyboard.press('KeyK'); await sleep(1500); await shot(page, '07-skills');
        report.rows.net = await page.evaluate(() => window.__CTX__.menus?.skills?.audit?.() ?? null);
        await page.keyboard.press('Escape'); await sleep(800);
        await cont(page);
        const c = await now(page), w = await page.evaluate(() => window.__CTX__.wrongTide.report());
        await sleep(2500);
        const armor = (await now(page)).armor;
        report.rows.save = { pass: c.done && c.rung === 'reckoner' && armor === 'pan-3' && w.gauge?.pan === true && w.pansTrue, done: c.done, rung: c.rung, armor, gauge: w.gauge, pansTrue: w.pansTrue, nodes: await page.evaluate(() => window.__CTX__.travel?.nodes?.() ?? null) };
        log(`save: ${JSON.stringify(report.rows.save)}`);
      }
    }
    for (const [id, fn] of [['mist', mistRow], ['gauge', gaugeRow]]) {
      try { report.rows[id] = await page.evaluate(fn); } catch (e) { report.rows[id] = { pass: false, error: String(e).slice(0, 300) }; }
      log(`${id}: ${JSON.stringify(report.rows[id])}`);
      if (id === 'gauge') await shot(page, '08-gauge');
    }
    if (!args.includes('--no-stab')) {
      // (rested 25 s of play so the fight row's calm is over, or at once if it is)
      const st = await page.evaluate(stabStart), phase = (kind, ph, ms) => page.waitForFunction((a, b) => { const x = window.__CTX__.wrongTide.keeper()?._attack; return window.__stab.done || (x?.kind === a && x.phase === b); }, { timeout: ms, polling: 16 }, kind, ph).then(() => true, () => false);
      if (st.ok) {
        // (the pictures are taken frozen: the game's time scale at 0 while the shutter is open)
        const freeze = (on) => page.evaluate((q) => { const E = window.__CTX__.engine; if (q) { window.__ts = E.timeScale ?? 1; E.timeScale = 0; } else E.timeScale = window.__ts ?? 1; }, on);
        if (await phase('stilt-stab', 'windup', 20000)) { await sleep(350); await freeze(true); await shot(page, '09-stilt-stab-windup'); await freeze(false); }
        if (await phase('stilt-stab', 'strike', 8000)) { await freeze(true); await shot(page, '10-stilt-stab-strike'); await freeze(false); }
        await page.waitForFunction(() => window.__stab.done, { timeout: 60000, polling: 200 }).catch(() => {});
      }
      const O = await page.evaluate(() => window.__stab ?? null);
      const stabs = (O?.ev || []).filter((e) => e.kind === 'stilt-stab'), strikes = stabs.filter((e) => e.phase === 'strike');
      // (the stab's blow lands in its onStrike, before the 'strike' event is written: her health is read from that stab's
      // windup to its end. At 23f4dba the strike-to-next read saw 0 of 2 hits while she fell 115 -> 102 and 96 -> 83)
      const drop = []; for (const w of stabs.filter((e) => e.phase === 'windup')) { const e = stabs.find((q) => q.t > w.t && q.phase === 'end'); if (e && e.hp < w.hp) drop.push(w.hp - e.hp); }
      const windups = stabs.filter((e) => e.phase === 'windup').map((e) => { const s = strikes.find((q) => q.t > e.t); return s ? +(s.t - e.t).toFixed(2) : null; }).filter((x) => x != null);
      report.rows.stab = { pass: strikes.length > 0 && drop.length > 0 && windups.every((w) => w >= 0.45), strikes: strikes.length, windups, hits: drop, at: strikes.map((e) => e.d), lift: +(O?.lift ?? 0).toFixed(2), kinds: [...new Set((O?.ev || []).map((e) => e.kind))], start: st, ev: O?.ev };
      log(`stab: ${JSON.stringify({ ...report.rows.stab, ev: undefined })}`);
    }
    report.systemErrors = await page.evaluate(() => (window.__GAME__?.systemErrors || []).map((e) => `${e.key}: ${e.message}`).slice(0, 8));
    report.chromeSeconds = Math.round((Date.now() - tC) / 1000);
  } catch (e) { report.error = String(e?.stack || e).slice(0, 1500); log('error', report.error.slice(0, 400)); } finally {
    try { await browser?.close(); } catch { /* */ }
    if (profile) disposeProfile(profile);
    if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } }
    if (slotTaken) releaseMachineSlot(log);
    writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
    log(`${report.beats.filter((b) => b.ok).length}/5 beats; report ${path.join(runDir, 'report.json')}; Chrome ${report.chromeSeconds ?? Math.round((Date.now() - t0) / 1000)} s`);
  }
}
await main();
