/**
 * hero-anim's ONE Chrome session (PROCESS §6: frames and rows for one build together, under the 15-minute cap):
 * the page rows, the Frame Set frames and the bar clips, on one boot of one page.
 *
 *   node tools/gates/hero-sweep/session.mjs --port 5274 [--rows A-sweep-run,...|all|none] [--extra-rows <file>[,<file>]]
 *        [--extra-only <ids>] [--extra-first] [--fresh extra|all|none] [--frames F14,F15,F10] [--clips run,run3q,draw,crouchDraw,melee] [--clips-first]
 *        [--label <tag>] [--budget <s>]
 *
 *  1. the machine guard (memory free >= 50 %, pressure level 1), then the shared slot <slots>/slot1 (mkdir; owner.txt
 *     "int hero-anim <pid> <utc>"), released (rm -r) the moment the run ends, on every exit path;
 *  2. Vite for THIS tree on --port, 127.0.0.1, under nice -n 10 (refuses 5173 and a busy port);
 *  3. one headless Chrome, one page (?shot=1): the frames first (tools/frames/page.mjs stageFrame, screenshot,
 *     unstage), then the rows (every row's assert in turn: hero-sweep.mjs and any --extra-rows file's GATES), then the
 *     clips (a frame's lens staged, the world unfrozen, the bar performed through the real input path while the
 *     page is screencast; ffmpeg makes each an mp4);
 *  4. rows.json and the frames in <review>/runs/<utc>-<commit>-<label>-partial/, the clips in <review>/clips/<utc>/.
 * Nothing is written inside the repo.
 */
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFrameSet } from '../../frames/frameset.mjs';
import { stageFrame, unstageFrame } from '../../frames/page.mjs';
import { RUNS, SLOTS, REVIEW, assertOutsideRepo } from '../../frames/paths.mjs';
import { slotTurn, leaveSlotQueue } from '../../chrome-slot.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../chrome-profile.mjs';
import { isPageDeath, makeDeathLog, memGuardKill } from './page-death.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* M4 w0c (rule 25: "a session ends with its slot"): every timeout below is a timer that is CLEARED when the race ends.
 * Before, each row's `Promise.race([assert, sleep(timeout)])` left its sleep running after the row was done, so Node
 * stayed alive after the slot was released until the longest one ran out (A-draw-elbow-level's 600 s, A106's 158 s
 * row with a 300 s timer...) or the watchdog fired: 4 min 28 s, 6 min 5 s and 6 min 20 s past release at 155f726d,
 * and the watchdog then wrote 'watchdog' over a run that had finished (896 s logged for a 531 s run). */
const raceTimeout = (pr, ms, onTimeout) => {
  let tm = null;
  const t = new Promise((r, j) => { tm = setTimeout(() => { try { r(onTimeout()); } catch (e) { j(e); } }, ms); });
  return Promise.race([pr, t]).finally(() => clearTimeout(tm));
};
/* M1a r3 fix: a page call that has not answered in `ms` is given up as an error (V-traversal's setup ran to the
 * 240 s protocol timeout at d8fddf1) */
const withTimeout = (pr, ms, what) => raceTimeout(pr, ms, () => { throw new Error(`${what} timed out after ${Math.round(ms / 1000)} s`); });
const utc = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const log = (...a) => console.log(`[hero-session ${new Date().toISOString().slice(11, 19)}]`, ...a);

const PORT = guardPort(flag('--port'));
if (PORT === 5173) throw new Error('port 5173 is the owner preview: never');
const BUDGET_S = Number(flag('--budget', 840));
const LABEL = flag('--label', 'hero-anim');
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD');

/* ---- what to run */
const { GATES: SWEEP } = await import('../hero-sweep.mjs');
let rows = [];
const rowsFlag = flag('--rows', 'all');
if (rowsFlag !== 'none') rows = rowsFlag === 'all' ? SWEEP.slice() : SWEEP.filter((g) => rowsFlag.split(',').includes(g.id));
for (const f of (flag('--extra-rows') || '').split(',').filter(Boolean)) {
  const want = flag('--extra-only') ? flag('--extra-only').split(',') : null;
  const mod = await import(pathToFileURL(path.resolve(REPO, f)).href);
  rows.push(...mod.GATES.filter((g) => !want || want.includes(g.id)).map((g) => ({ ...g, __extra: true })));
}
/* M1a regfix 2: a row id named by two --extra-rows files runs once, from the first file that names it (kept-rows.mjs's
 * restated A104 / A105 before gates.r5.melee.mjs's own, when that file is passed for A-stow-clearance) */
{ const seen = new Set(); rows = rows.filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true))); }
/* M1a r3 fix: --extra-first runs the --extra rows (the kept rows) before the sweep rows */
if (args.includes('--extra-first')) rows = [...rows.filter((g) => g.__extra), ...rows.filter((g) => !g.__extra)];
/* M1a r3 fix (the judge's FIX LIST 1): a row's place in the budget is what it TAKES, not its timeout (A-draw-elbow-level's
 * timeout is 600 s and took 177-178 s at dee526d; with the timeout as the need, A16 and A17 never started at 6448b3d).
 * Seconds measured in the page, with headroom; a row not named here needs min(its timeout, 90 s). A row that overruns is
 * still cut by its own timeout, and the watchdog still ends the session at the budget + 45 s. */
const EXPECT_S = { 'A101-lance-grip': 40, 'A-sweep-wind': 30, 'A-draw-elbow-level': 190, 'A16-draw-anchor': 110, 'A107-draw-arm-path': 60, 'A104-melee-self-clear': 60, 'A105-melee-while-moving': 60, 'A32-draw-ramp': 45, 'A17-draw-beats': 20, 'V-traversal': 60, 'A-stow-clearance': 200 };
const set = loadFrameSet();
const frameIds = (flag('--frames') || '').split(',').filter(Boolean);
const frames = set.frames.filter((f) => frameIds.includes(f.id));
/* M1a r3 (the bar clips, closer): each clip has its own LENS, riding her: `a` the lens's bearing round her from her
 * front (deg, + to her left; 'side' = square to her on the side the frame's own lens was, '3q' = `q` deg off her
 * front on that side), `d` m out, `h` m up, aimed at `look` m over her feet, `fov` deg. Today's clips (the frames'
 * lenses, 3.5-4 m) had her a third of the frame high and her arms did not read; these put her 1.7 m in 1.9-2.3 m
 * of view. The run is filmed twice, square to her and from three-quarter front; the draws from her right-front
 * three-quarter (the draw hand, cheek and elbow toward the lens); the lance from three-quarter on the frame's side. */
const CLIP_DEFS = {
  // (frame id whose place is staged with the pose replaced by idle, then the page code performed while recording)
  run: { frame: 'F15', pose: 'idle', secs: 4.0, lens: { a: 'side', d: 2.7, h: 1.05, look: 0.95, fov: 40 }, js: `C.input.keys.add('KeyW'); await w(1.6); C.input.keys.add('ShiftLeft'); await w(2.2);` },
  run3q: { frame: 'F15', pose: 'idle', secs: 4.0, lens: { a: '3q', q: 40, d: 2.9, h: 1.05, look: 0.95, fov: 40 }, js: `C.input.keys.add('KeyW'); await w(1.6); C.input.keys.add('ShiftLeft'); await w(2.2);` },
  draw: { frame: 'F16', pose: 'idle', secs: 4.2, aimLens: true, lens: { a: -50, d: 2.5, h: 1.35, look: 1.2, fov: 40 }, js: `C.input.mouse.buttons |= 4; await w(0.5); C.input.mouse.buttons |= 1; await w(1.8); C.input.mouse.buttons &= ~1; await w(0.6); C.input.mouse.buttons &= ~4; await w(1.0);` },
  crouchDraw: { frame: 'F18', pose: 'idle', secs: 4.4, aimLens: true, lens: { a: -55, d: 2.3, h: 1.0, look: 0.85, fov: 40 }, js: `p.setCrouch(true); await w(0.4); C.input.mouse.buttons |= 4; await w(0.5); C.input.mouse.buttons |= 1; C.input.keys.add('KeyD'); await w(1.8); C.input.mouse.buttons &= ~1; await w(0.6); C.input.keys.delete('KeyD'); C.input.mouse.buttons &= ~4; await w(0.8);` },
  melee: { frame: 'F19', pose: 'idle', secs: 4.4, lens: { a: '3q', q: 70, d: 3.1, h: 1.2, look: 1.0, fov: 42 }, js: `const mel = C.combat.melee; mel.aimLock = 0; mel.drawLance(30); await w(1.2); C.input.mouse.buttons |= 1; await w(0.9); C.input.mouse.buttons &= ~1; await w(1.0); C.input.mouse.buttons |= 1; await w(0.12); C.input.mouse.buttons &= ~1; await w(1.0);` },
};
/* M1a weapons step 1 (the brief's seam): the handling lane's clips and the cloth lane's are merged in from their own
 * files; from here on each lane edits only its own file (clips-handling.mjs, clips-cloth.mjs), never this one */
{
  const { CLIPS: HANDLING } = await import('./clips-handling.mjs');
  const { CLIPS: CLOTH } = await import('./clips-cloth.mjs');
  for (const [k, v] of Object.entries({ ...HANDLING, ...CLOTH })) { if (CLIP_DEFS[k]) throw new Error(`clip ${k} is defined twice`); CLIP_DEFS[k] = v; }
}
const clipIds = (flag('--clips') || '').split(',').filter(Boolean);
/** Between frames (and before the first): input released, no crouch or hang pose, lance holstered, the bow's holster
 * timer spent, stuck arrows recycled; then up to 2 s of game time for the bow and lance to go back on her back.
 * Returns what was still out (clean: true when nothing). */
const RESET_HERO = async () => {
  const C = window.__CTX__, p = C.player, cmb = C.combat, E = C.engine;
  C.input.keys.clear(); C.input.mouse.buttons = 0;
  try { if (p.crouching) p.setCrouch?.(false); } catch { /* */ }
  try { p.animator?.setHangPose?.(false); } catch { /* */ }
  try { if (cmb?.melee && cmb.melee.stance !== 'holstered') cmb.melee.holsterLance(true); } catch { /* */ }
  /* M1a r3 (I24): THE MELEE RESET. The rows share a page, and after A104 and A105 the melee state went on into the
   * next row (A105 skipped "the guard never came up", A32 and A-draw-elbow-level ran with the lance in hand): the
   * swing, its charge and buffer, the combo, the queued swing, the aim lock and the Undercut's target are cleared
   * here, and the stance is walked back to 'holstered' below */
  try {
    const m = cmb?.melee;
    if (m) {
      /* M1a r3 fix: A104's `pin` (gates.r5.melee.mjs PIN) stubs the melee's own update and poseState on the instance
       * and never puts them back: at 349ac11 every row after A104 ran with the lance's state machine dead and the
       * guard pinned in her hands (A105 "the guard never came up"; the holster never ended). The prototype's are
       * restored here */
      for (const k of ['update', 'poseState']) if (Object.prototype.hasOwnProperty.call(m, k)) delete m[k];
      if (m.phase && m.phase !== 'idle') { try { m._endSwing?.(); } catch { /* */ } }
      m.active = false; m.phase = 'idle'; m.heavy = false; m.combo = 0; m._comboT = 0;
      m._charging = false; m._chargeHold = false; m._chargeT = 0; m._buffered = false; m._lmbWas = false; m._keyWas = false;
      m._queued = null; m.aimLock = null; m.undercutTarget = null; m._undercutM = null; m._lmbBow = false;
      /* (M1a r3 fix: the holster is asked for again AFTER the swing is cleared: holsterLance returns while a swing is
       *  active, so asked before it, a lance left in the guard by A105 stayed in her hand: A32 at e3d549b started
       *  with stance 'ready', the lance in hand) */
      if (m.stance !== 'holstered' && m.stance !== 'holster') m.holsterLance?.(true);
    }
  } catch { /* */ }
  try { p.velocity?.set?.(0, 0, 0); } catch { /* */ }
  if (cmb) { cmb._holsterT = 0; cmb._drawing = false; }
  try { cmb?.arrows?.recycleAll?.(); } catch { /* */ }
  /* M4 wave 1 (D3, the check's FIX LIST 4: "A16 fails late in a long page; find what the page keeps from one row to the
   * next"): the ARROWS. She starts with 40 standard arrows and every row that draws and lets go spends them; A16 alone
   * looses one at each of its 20 pitches. Late in a long page the quiver ran dry, so the next draw had nothing to nock:
   * the check's A16@pan-1, run after A16 and A107 on a 10-minute page, failed only on its LAST pitch (crouchClampUp,
   * drawS 0, launch and notOnSteady with it). Each row now starts with every kind at least at its starting count; the
   * count found is reported in the reset (`ammoBefore`) */
  let ammoBefore = null;
  try {
    if (cmb?.ammo && cmb.ammoDefs) {
      ammoBefore = {};
      for (const id in cmb.ammoDefs) { const n0 = cmb.ammo[id] ?? 0, st = cmb.ammoDefs[id]?.start ?? 0; ammoBefore[id] = n0; if (n0 < st) cmb.ammo[id] = st; }
    }
  } catch { /* */ }
  E.requestTimeScale?.('studio', null);
  const w0 = performance.now();
  const out = () => ({ bow: !!cmb?.weaponDrawn, lance: !!cmb?.melee?.lanceInHand, aiming: !!p.aiming, crouching: !!p.crouching });
  while (performance.now() - w0 < 2000) {
    const o = out();
    if (!o.bow && !o.lance && !o.aiming && !o.crouching) break;
    if (cmb) cmb._holsterT = 0;
    try { const m = cmb?.melee; if (m && !m.active && m.stance !== 'holstered' && m.stance !== 'holster') m.holsterLance?.(true); } catch { /* */ }
    // (M1a r3 fix: a frame, or 50 ms if the page draws none: this wait can never hang the session)
    await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 50); });
  }
  /* M4 w18 (R-M4-66, the clothkit lane's smallest change): HER BOW AS IF NEVER DRAWN, as the frames' slate does for every
   * pose but the bow's (tools/frames/page.mjs rest0). The bow path (`_bp`) is built on her first draw and kept for the
   * page, and with it the cloth's stowed-bow capsule (carryStow.js _bowCapStowed) and the aim's wrist reference: after the
   * weapon rows (A100's draw) a clip met another bow state than on a fresh page (the sprint clip's back-panel flap, wave 17
   * final check). A bow frame's own slate raises the bow once after this, as on a fresh page. (After the wait: the bow is away) */
  try {
    const an = p.animator;
    if (an && !cmb?.weaponDrawn) {
      an._bp = null; an._wrRefOk = false; an._gripE = 0; an._gripH = 0; if ('_qbF' in an) an._qbF = 1;
      if (an._efS) Object.assign(an._efS, { r: 0, shU: 0, shY: 0, hR: 0, hdF: 0, hD: 0, lo: 0, hi: 0, bh: 0, bd: 0, drop: 0, r52: 1, out: 0, shL: 0 });
    }
  } catch { /* */ }
  const o = out();
  const st = cmb?.melee?.stance ?? null;
  return { ...o, stance: st, clean: !o.bow && !o.lance && !o.aiming && !o.crouching && (st == null || st === 'holstered'), ms: Math.round(performance.now() - w0), ammoBefore };
};

/* ---- 1. guard and slot */
function memory() {
  let free = 0, level = '?';
  try { free = Number(/free percentage:\s*(\d+)%/.exec(execFileSync('memory_pressure', ['-Q'], { encoding: 'utf8' }))?.[1] || 0); } catch { /* */ }
  try { level = execFileSync('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { encoding: 'utf8' }).trim(); } catch { /* */ }
  return { free, level, ok: free >= 50 && level === '1' };
}
const SLOT = path.join(SLOTS, 'slot1');
let slotHeld = false, releasedAt = 0;
/* M4 w0c (rule 25): the moment the slot is released, a 10 s exit guard starts. The normal path exits well inside it (the
 * process.exit at the end of this file); if anything still holds Node open 10 s after the release, the guard says so and
 * ends the process (exit code 6). The guard is unref'd, so it never keeps Node alive by itself. */
const EXIT_AFTER_RELEASE_MS = 10000;
const releaseSlot = () => {
  if (!slotHeld) return;
  try { rmSync(SLOT, { recursive: true, force: true }); } catch { /* */ }
  slotHeld = false; releasedAt = Date.now(); log('slot released');
  setTimeout(() => { log(`FAILED rule 25: still alive ${EXIT_AFTER_RELEASE_MS / 1000} s after the slot was released; exiting now`); process.exit(6); }, EXIT_AFTER_RELEASE_MS).unref();
};
async function takeSlot(waitS = 1800) {
  const until = Date.now() + waitS * 1000;
  for (let said = 0; Date.now() < until; said++) {
    const m = memory();
    if (m.ok && slotTurn('hero-anim')) {
      try { mkdirSync(SLOT); slotHeld = true; } catch { /* held */ }
      if (slotHeld) {
        leaveSlotQueue(); writeFileSync(path.join(SLOT, 'owner.txt'), `int hero-anim ${process.pid} ${utc()}\n`); log(`slot taken (memory ${m.free} % free, level ${m.level})`); return true; }
    }
    if (!(said % 6)) log(`waiting: memory ${m.free} % free, level ${m.level}`);
    await sleep(5000);
  }
  leaveSlotQueue();
  return false;
}
const portOn = (p, host) => new Promise((r) => { const s = net.connect(p, host); s.once('connect', () => { s.destroy(); r(true); }); s.once('error', () => r(false)); });
const portOpen = async (p) => (await portOn(p, '127.0.0.1')) || (await portOn(p, '::1'));
let vite = null, browser = null, profile = null;
async function teardown() {
  // (M4 w0c: a browser that does not close in 10 s is killed, so the slot is never held by a hung close)
  if (browser) {
    await closeBrowser(browser);
  }
  browser = null;
  if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } vite = null; }
  if (profile) { try { disposeProfile(profile); } catch { /* */ } profile = null; }
  releaseSlot();
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, async () => { log(`${sig}: tearing down`); await teardown(); process.exit(130); });
process.on('exit', () => { releaseSlot(); if (vite) { try { process.kill(-vite.pid, 'SIGKILL'); } catch { /* */ } } });

const stamp = utc().replace(/[-:]/g, '');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}-partial`);
const clipDir = path.join(REVIEW, 'clips', stamp + (flag('--clip-tag') ? '-' + flag('--clip-tag') : ''));
assertOutsideRepo(runDir, REPO); assertOutsideRepo(clipDir, REPO);
const out = { commit, tree: REPO, port: PORT, startedAt: utc(), rows: [], frames: [], clips: [], console: [], errors: [], deaths: [], closes: [], chromeMemory: [] };
/* (M4 w0g R-M4-40) a page that dies mid-row ("Target closed", twice in wave 11, cause not caught) now leaves a record:
 * page-death.mjs keeps the page's last console lines, the row and step, crash/close/disconnect events and memory */
const D = makeDeathLog();
const MEM_GUARD_LOG = path.join(SLOTS, '..', 'orch', 'logs', 'mem-guard.log');
// Chrome's memory: the browser process and every process under it (renderer, GPU), in MB
const psRows = () => execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n')
  .map((l) => { const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(l); return m ? [+m[1], +m[2], +m[3], m[4]] : null; }).filter(Boolean);
const treeOf = (pid, rows) => {
  const tree = new Set([pid]);
  for (let grew = true; grew;) { grew = false; for (const [p, pp] of rows) if (tree.has(pp) && !tree.has(p)) { tree.add(p); grew = true; } }
  return tree;
};
const chromeMB = () => {
  try {
    const pid = browser?.process()?.pid; if (!pid) return null;
    const rows = psRows(), tree = treeOf(pid, rows);
    return Math.round(rows.filter(([p]) => tree.has(p)).reduce((a, r) => a + (r[2] || 0), 0) / 1024);
  } catch { return null; }
};
/* M4 w14 (task 1, "test Chrome memory grows from page to page although each page is a new browser"): the full reading.
 * `rssMB` is what chromeMB() always summed: the RSS of every process in the tree. RSS counts a shared page once in EVERY
 * process that maps it (the GPU process and the renderer share the canvas, textures and IOSurfaces), so it overstates.
 * `footprintMB` is macOS's own `footprint` over the same pids (Activity Monitor's "Memory"; shared memory counted once).
 * `byType` splits the RSS by process type. `strays` are Chrome for Testing processes NOT under this browser: a browser
 * that was closed but left processes alive, or another lane's Chrome. */
const chromeMem = () => {
  try {
    const rows = psRows(), pid = browser?.process()?.pid;
    const tree = pid ? treeOf(pid, rows) : new Set();
    const mine = rows.filter(([p]) => tree.has(p));
    const byType = {};
    for (const [, , rss, cmd] of mine) { const t = /--type=([\w-]+)/.exec(cmd)?.[1] || 'browser'; byType[t] = (byType[t] || 0) + Math.round(rss / 1024); }
    const cft = rows.filter(([p, , , cmd]) => !tree.has(p) && /Chrome for Testing|chrome-headless-shell/.test(cmd));
    let footprintMB = null;
    if (mine.length) {
      try {
        const o = execFileSync('footprint', ['--noCategories', '-f', 'bytes', ...mine.flatMap(([p]) => ['-p', String(p)])], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
        const m = /Summary Footprint:\s*(\d+)\s*B/.exec(o) || /phys_footprint:\s*(\d+)\s*B/.exec(o);
        if (m) footprintMB = Math.round(+m[1] / 1048576);
      } catch { /* footprint not allowed or slow */ }
    }
    return { procs: mine.length, rssMB: Math.round(mine.reduce((a, r) => a + r[2], 0) / 1024), footprintMB, byType,
      strays: { n: cft.length, rssMB: Math.round(cft.reduce((a, r) => a + r[2], 0) / 1024) } };
  } catch (e) { return { error: String(e?.message || e).slice(0, 120) }; }
};
/* M4 w14: close a browser and make sure EVERY process it had is gone. browser.close() returns when the browser process
 * answers, not when its GPU process and renderers have exited; any still alive 5 s later are killed. The browser's own
 * profile directory goes with it, so the next page's browser starts on a new, empty profile (no cache carried over). */
const closeBrowser = async (b) => {
  if (!b) return { left: 0, killed: 0 };
  let pids = [];
  try { const pid = b.process()?.pid; if (pid) pids = [...treeOf(pid, psRows())]; } catch { /* */ }
  try { await withTimeout(b.close(), 10000, 'browser close'); } catch { try { b.process()?.kill('SIGKILL'); } catch { /* */ } }
  const alive = () => pids.filter((p) => { try { process.kill(p, 0); return true; } catch { return false; } });
  const w0 = Date.now(); let left = alive();
  while (left.length && Date.now() - w0 < 5000) { await sleep(250); left = alive(); }
  for (const p of left) { try { process.kill(p, 'SIGKILL'); } catch { /* */ } }
  return { procs: pids.length, left: left.length, killed: left.length, waitMs: Date.now() - w0 };
};
const died = (row, e) => {
  const msg = String(e?.message || e);
  if (!isPageDeath(msg)) return null;
  const m = memory();
  // (M4 w0g) the orchestrator's mem-guard kills every gate Chrome under 30 % free memory: every death so far was it
  let guard = null;
  try { guard = memGuardKill(readFileSync(MEM_GUARD_LOG, 'utf8').slice(-20000)); } catch { /* no guard log */ }
  if (!guard) { const t = Date.now(); while (Date.now() - t < 16000 && !guard) { try { execFileSync('sleep', ['2']); guard = memGuardKill(readFileSync(MEM_GUARD_LOG, 'utf8').slice(-20000)); } catch { break; } } }
  const death = D.report(msg, { browserConnected: !!browser?.isConnected?.(), memoryNow: { free: m.free, level: m.level, chromeMB: chromeMB() }, memGuard: guard });
  if (guard) death.cause = `the orchestrator's mem-guard killed the gate Chromes (free memory under 30 %): "${guard.line}"`;
  out.deaths.push({ id: row, ...death });
  log(`${row}: PAGE DIED at step ${death.step} (${death.stepS} s into it): ${JSON.stringify({ events: death.events.map((x) => x.kind), lastLine: death.lastLines.at(-1)?.text ?? null, memory: death.memoryNow })}`);
  return death;
};

if (await portOpen(PORT)) { console.error(`port ${PORT} is in use`); process.exit(3); }
if (!(await takeSlot())) { console.error('SLOT-NOT-AVAILABLE'); process.exit(4); }
let t0 = 0, watchdog = null;
try {
  mkdirSync(runDir, { recursive: true });
  vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
  if (!(await portOpen(PORT))) throw new Error(`vite did not open port ${PORT}`);
  installProfileCleanup();
  const vp = set.viewport || { width: 1600, height: 900, dpr: 1.25 };
  let page = null;
  t0 = Date.now();
  /* M4 w0c (the fresh-page A-stow-clearance that timed out at 151 s with nothing measured): CAUSE FOUND. In one browser,
   * the SECOND new tab draws no animation frames at all: 0 a second, its sim time stopped, though it says it is visible
   * and focused. At ae2a4884 (run 20261205T132236Z-ae2a4884-w0c-stow-partial) the stow row on that tab waited on
   * requestAnimationFrame until the protocol timeout and measured nothing. At e27a9837 (run
   * 20261205T132906Z-e27a9837-w0c-stow2-partial) the three no-background flags below and a second bringToFront did not
   * change it: the first new tab drew 58 frames a second, the second and third drew 0. So a fresh page is now a fresh
   * BROWSER (launch() again, same profile), as slice-hour.mjs restarts its run in a new browser. The flags stay (they
   * are slice-hour's own against a hidden tab). The protocol timeout is 330 s, so a row's own timeout (300 s for the
   * stow row) ends it, not a protocol error. */
  const launch = async () => {
    /* (M4 w14) each browser its own new profile; the last one's is removed (closeBrowser has already ended it) */
    if (profile) { try { disposeProfile(profile); } catch { /* */ } }
    profile = profileDir(PORT);
    const b = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 330000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${vp.width},${vp.height + 40}`,
        '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
    const pg = await b.newPage();
    await pg.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr || 1 });
    return { b, pg };
  };
  ({ b: browser, pg: page } = await launch());
  const WS_STUB = () => {
    const Real = window.WebSocket;
    function Dead() { const t = new EventTarget(); t.readyState = 1; t.send = () => {}; t.close = () => { t.readyState = 3; }; setTimeout(() => t.dispatchEvent(new Event('open')), 0); return t; }
    window.WebSocket = function (url, protocols) { const p = Array.isArray(protocols) ? protocols[0] : protocols; if (p === 'vite-hmr' || (typeof url === 'string' && url.includes('vite'))) return Dead(); return new Real(url, protocols); };
    window.WebSocket.prototype = Real.prototype;
  };
  await page.evaluateOnNewDocument(WS_STUB);
  let current = 'boot';
  // every page's console and its life (R-M4-40): errors into out.console as before; every line, crash, close and
  // disconnect into the death log
  const watch = (pg, b) => {
    D.page();
    pg.on('console', (m) => { D.line(m.type(), m.text()); if (m.type() === 'error') out.console.push({ at: current, text: m.text().slice(0, 300) }); });
    /* (M4 w0g) a system that threw ('[CAL] system "X" threw') logs its Error as an argument: its text carries the message
     * only, so its STACK is read from the argument and kept in the death log and out.errors (wave 12's "Player.update
     * threw ... reading 'at'" had no stack on the pages that died) */
    pg.on('console', (m) => {
      if (!/\] system ".*" threw/.test(m.text())) return;
      const h = m.args()[1];
      h?.evaluate((e) => String((e && e.stack) || e)).then((st) => {
        D.line('stack', st.slice(0, 1500));
        out.errors.push({ at: current, system: (m.text().match(/system "([^"]+)"/) || [])[1] || null, stack: st.slice(0, 1500) });
      }).catch(() => {});
    });
    pg.on('pageerror', (e) => { D.line('pageerror', String(e)); out.console.push({ at: current, text: 'pageerror: ' + String(e).slice(0, 300) }); });
    pg.on('error', (e) => D.event('crash', String(e?.message || e)));
    pg.on('close', () => D.event('close'));
    b.on('disconnected', () => { if (browser === b) D.event('disconnected'); });
  };
  D.at('boot', 'boot');
  watch(page, browser);
  await page.goto(`http://127.0.0.1:${PORT}/?shot=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__READY__ === true', { timeout: 240000, polling: 500 });
  await sleep(6000);
  out.bootSeconds = Math.round((Date.now() - t0) / 1000);
  log(`booted in ${out.bootSeconds} s: ${rows.length} rows, ${frames.length} frames, ${clipIds.length} clips`);
  const over = () => (Date.now() - t0) / 1000 > BUDGET_S;
  /* M4 w0c (the fresh-page A-stow-clearance that timed out at 151 s with nothing measured): is this page drawing? Over
   * `ms` of wall time: animation frames that ran, the renderer's frame count and the game's sim time moved, whether the
   * tab is visible and focused, the game state. Read at each row's start and again when a row times out, so a timeout
   * says whether the page had stopped drawing (no frames: a row that waits on requestAnimationFrame can never end) or
   * was drawing slowly. Bounded at ms + 5 s. */
  const PULSE = async (ms) => {
    const C = window.__CTX__, E = C?.engine, R = C?.renderer ?? E?.renderer;
    const f0 = R?.info?.render?.frame ?? null, s0 = E?.simTime ?? null, w0 = performance.now();
    let raf = 0, go = true;
    const tick = () => { if (!go) return; raf++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, ms));
    go = false;
    const s = (performance.now() - w0) / 1000;
    return { s: +s.toFixed(2), rafPerS: +(raf / s).toFixed(1), framesPerS: f0 == null ? null : +(((R.info.render.frame ?? 0) - f0) / s).toFixed(1),
      simPerS: s0 == null ? null : +(((E.simTime ?? 0) - s0) / s).toFixed(2), visibility: document.visibilityState, focus: document.hasFocus(), state: C?.state ?? null };
  };
  const pulse = async (ms = 1000) => { try { return await withTimeout(page.evaluate(PULSE, ms), ms + 5000, 'pulse'); } catch (e) { return { error: String(e?.message || e).slice(0, 160) }; } };
  // (the hard stop: whatever hangs, Chrome is torn down at the budget plus 45 s and the run is written as it stands)
  watchdog = setTimeout(async () => { log('WATCHDOG: budget + 45 s, tearing down'); out.errors.push('watchdog'); await teardown(); try { writeFileSync(path.join(runDir, 'run.json'), JSON.stringify({ ...out, chromeSeconds: Math.round((Date.now() - t0) / 1000) }, null, 1)); } catch { /* */ } process.exit(5); }, (BUDGET_S + 45) * 1000);
  watchdog.unref();

  /* ---- frames, first: on the freshly booted page (rows before them left the bow in her hand on the holster
   * timer and an arrow in the ground). Each frame also starts from a reset hero (RESET_HERO below; stageFrame
   * does the same at its start since frameset v2), so a frame never inherits the one before it. */
  for (const f of frames) {
    current = f.id;
    if (over()) { out.frames.push({ id: f.id, ok: false, error: 'budget' }); continue; }
    try {
      const rs = await page.evaluate(RESET_HERO);
      if (!rs.clean) log(`${f.id}: hero not clean after the reset (${JSON.stringify(rs)})`);
      const staged = await page.evaluate(stageFrame, f, { settleMs: 2600 });
      const shot = await page.screenshot({ type: 'png' });
      const png = await sharp(shot).resize(vp.width, vp.height, { fit: 'fill' }).png({ compressionLevel: 8 }).toBuffer();
      writeFileSync(path.join(runDir, `${f.id}.png`), png);
      const un = await page.evaluate(unstageFrame);
      out.frames.push({ id: f.id, ok: true, file: `${f.id}.png`, ...staged, unstageErrors: un.errors });
      log(`${f.id} filmed${staged.standIns?.length ? ` (${staged.standIns.length} stand-in)` : ''}`);
    } catch (e) { out.frames.push({ id: f.id, ok: false, error: String(e?.message || e).slice(0, 300) }); try { await page.evaluate(unstageFrame); } catch { /* */ } }
  }

  const runRows = async () => {
  /* ---- rows (each ends with the bow put away and the lance holstered, for the clips after them).
   * M1a r3 (I24): every row starts from a reset hero and a reset melee state (RESET_HERO), and the --extra rows (the
   * kept rows, which stage their own melee and bow work) each get a FRESH PAGE: the page is reloaded and booted again
   * before the row (`--fresh extra`, the default; `--fresh all` reloads before every row, `--fresh none` never). */
  /* (round 3, after the run at 6448b3d: the new tab hung as the reload did, every row on it to its timeout (A107,
   *  A104, A105, A32, A-draw-elbow-level), and the session ran 1083 s: a fresh page is now opt-in) */
  const FRESH = flag('--fresh', 'none');
  /* (round 3, after the run at d8fddf1: a page.reload() left the reloaded page with no animation frames, and every
   *  row on it hung to its timeout; a fresh page is a NEW TAB, brought to the front, booted as the first one was, and
   *  the old tab closed; M4 w0c: a NEW BROWSER now, see launch() above) */
  const reboot = async () => {
    const b0 = Date.now();
    // (M4 w0c) a new BROWSER, not a new tab: the old one is closed first (bounded at 10 s), so only one Chrome is up
    { const ob = browser; browser = null; const c = await closeBrowser(ob); out.closes.push(c); if (c.left) log(`fresh page: ${c.left} of the old browser's ${c.procs} processes were still alive 5 s after close; killed`); }
    const L = await launch(); browser = L.b; const np = L.pg;
    await np.evaluateOnNewDocument(WS_STUB);
    watch(np, L.b);
    await np.goto(`http://127.0.0.1:${PORT}/?shot=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await np.bringToFront();
    await np.waitForFunction('window.__READY__ === true', { timeout: 240000, polling: 500 });
    await sleep(6000);
    page = np;
    return Math.round((Date.now() - b0) / 1000);
  };
  let rowNo = 0;
  for (const g of rows) {
    current = g.id;
    // (a row starts only if its own timeout, and a fresh page's boot, still fit in the budget: at 6448b3d rows begun
    //  inside it ran to their timeouts and took the session 243 s past the 15-minute cap)
    const need = Math.min((g.timeout ?? 90000) / 1000, (EXPECT_S[g.id] ?? EXPECT_S[g.id.replace(/[@#].*$/, '')]) ?? (g.id.startsWith('A-sweep-') ? 20 : 90)) + ((FRESH === 'all' || (FRESH === 'extra' && g.__extra)) ? 60 : 0);
    if (over() || (Date.now() - t0) / 1000 + need > BUDGET_S) { out.rows.push({ id: g.id, status: 'NOT-RUN', why: 'budget' }); continue; }
    const fresh = FRESH === 'all' || (FRESH === 'extra' && g.__extra);
    let rebootS = null, reset = null;
    D.at(g.id, 'fresh page and reset');
    try {
      /* (M4 w0g eye round: after --clips-first the boot page has been used by the clips, so the first row's page is fresh too;
       *  before, copy #1 of a repeated row ran on the used page and could not count as a fresh page) */
      /* (M4 w8 fix: a copy of a repeated row (id#n) always gets a new page, copy #1 too: the boot page has drawn the frames
       *  and, under --clips-first, the clips, so copy #1 on it was not a fresh page. The checker counted it as one at 2861b9b0) */
      const repeat = /#\d+$/.test(g.id);
      if (fresh && (rowNo > 0 || repeat || frames.length > 0 || (args.includes('--clips-first') && clipIds.length > 0))) { rebootS = await reboot(); log(`${g.id}: fresh page (${rebootS} s)`); }
      reset = await page.evaluate(RESET_HERO);
      if (!reset.clean) log(`${g.id}: hero not clean after the reset (${JSON.stringify(reset)})`);
    } catch (e) { log(`${g.id}: reset failed: ${String(e?.message || e).slice(0, 200)}`); died(g.id, e); }
    rowNo++;
    D.at(g.id, 'pulse');
    const pulseAtStart = await pulse(500);
    // (R-M4-40) the memory at each row's start, so a page that dies in the row has a reading from just before
    { const m = memory(); let heapMB = null; try { heapMB = +(((await withTimeout(page.metrics(), 3000, 'metrics')).JSHeapUsedSize || 0) / 1048576).toFixed(1); } catch { /* */ } const cm = chromeMem(); D.memory({ free: m.free, level: m.level, heapMB, chromeMB: cm.rssMB ?? chromeMB() });
      out.chromeMemory.push({ row: g.id, page: rowNo, s: Math.round((Date.now() - t0) / 1000), free: m.free, level: m.level, heapMB, ...cm });
      log(`${g.id}: chrome memory ${JSON.stringify({ free: m.free, heapMB, ...cm })}`); }
    log(`${g.id}: page pulse ${JSON.stringify(pulseAtStart)}`);
    /* (M4 w0c) a page that draws no frames cannot run a row that waits on them: the row is not run, and says why, at once
     * (instead of hanging to its timeout and reporting nothing) */
    if (pulseAtStart.rafPerS === 0) {
      out.rows.push({ id: g.id, status: 'NOT-RUN', why: 'the page draws no animation frames', freshPage: !!rebootS, rebootS, pulse: pulseAtStart });
      log(`${g.id} NOT-RUN: the page draws no animation frames`);
      continue;
    }
    const r0 = Date.now();
    if (g.kind === 'visual') {
      /* M1a r3: a visual row is filmed as gates.mjs films it (its setup, its settle, one screenshot), into the run
       * dir as <id>.png, for the lane to look at; it is not graded here */
      try {
        D.at(g.id, 'film');
        if (g.setup) await withTimeout(page.evaluate(g.setup), g.timeout ?? 90000, 'setup');
        await sleep(g.settle ?? 1500);
        const shot = await page.screenshot({ type: 'png' });
        const png = await sharp(shot).resize(vp.width, vp.height, { fit: 'fill' }).png({ compressionLevel: 8 }).toBuffer();
        writeFileSync(path.join(runDir, `${g.id}.png`), png);
        const st = await page.evaluate(() => { const p = window.__CTX__.player; return { aiming: !!p.aiming, crouching: !!p.crouching, sprinting: !!p.sprinting, mantling: !!p.mantling, speed: +Math.hypot(p.velocity.x, p.velocity.z).toFixed(2), headY: +((p.animator?.b?.head?.bone?.getWorldPosition?.(p.position.clone())?.y ?? 0) - p.position.y).toFixed(3) }; });
        out.rows.push({ id: g.id, status: 'VISUAL', seconds: Math.round((Date.now() - r0) / 1000), freshPage: !!rebootS, file: `${g.id}.png`, state: st });
      } catch (e) { out.rows.push({ id: g.id, status: 'ERROR', error: String(e?.message || e).slice(0, 400), death: died(g.id, e) ?? undefined }); }
      log(`${g.id} filmed`);
      continue;
    }
    try {
      D.at(g.id, 'setup');
      if (g.setup) await withTimeout(page.evaluate(g.setup), g.timeout ?? 90000, 'setup');
      await sleep(g.settle ?? 400);
      D.at(g.id, 'assert');
      let res = await raceTimeout(page.evaluate(g.assert), g.timeout ?? 90000, () => ({ pass: false, detail: 'timeout' }));
      /* (M1a regfix 3: a row cut by its timeout reports where it was, when it marks its progress in window.__rowProg;
       *  M4 w0c: and whether the page was still drawing then) */
      if (res?.detail === 'timeout') {
        let at = null; try { at = await withTimeout(page.evaluate(() => window.__rowProg ?? null), 5000, 'progress'); } catch { /* */ }
        res = { pass: false, detail: { timeout: true, at, pulse: await pulse(1000) } };
        log(`${g.id}: TIMEOUT at ${JSON.stringify(at)}; page pulse then ${JSON.stringify(res.detail.pulse)}`);
      }
      out.rows.push({ id: g.id, status: res?.pass === true ? 'PASS' : res?.pass === null ? 'PENDING' : 'FAIL', seconds: Math.round((Date.now() - r0) / 1000), freshPage: !!rebootS, rebootS, reset, pulse: pulseAtStart, detail: res?.detail });
    } catch (e) { out.rows.push({ id: g.id, status: 'ERROR', error: String(e?.message || e).slice(0, 400), death: died(g.id, e) ?? undefined }); }
    const last = out.rows[out.rows.length - 1];
    /* (M1a regfix 3: written after every row, so a session the watchdog ends keeps every row it finished; at c0dab09 a
     *  fresh tab hung on its first row and the watchdog's run.json was all that was left) */
    try { mkdirSync(runDir, { recursive: true }); writeFileSync(path.join(runDir, 'rows.json'), JSON.stringify(out.rows, null, 1)); } catch { /* */ }
    log(`${g.id} ${last.status} in ${last.seconds ?? '?'} s${last.detail?.fails?.length ? ': ' + last.detail.fails.join('; ') : ''}`);
    try { await page.evaluate(() => { const C = window.__CTX__; C.input.keys.clear(); C.input.mouse.buttons = 0; C.player.setCrouch?.(false); C.player.animator?.setHangPose?.(false); C.combat?.melee?.holsterLance?.(); if (C.combat) C.combat._holsterT = 0; }); } catch { /* */ }
    await sleep(300);
  }
  writeFileSync(path.join(runDir, 'rows.json'), JSON.stringify(out.rows, null, 1));

  };
  const runClips = async () => {
  /* ---- clips: a frame's lens, the world running, the bar performed, the page screencast */
  if (clipIds.length) mkdirSync(clipDir, { recursive: true });
  const cdp = await page.createCDPSession();
  const simGrab = { fn: null, pages: new Set() };
  for (const id of clipIds) {
    const d = CLIP_DEFS[id];
    current = 'clip ' + id;
    if (!d || over()) { out.clips.push({ id, ok: false, error: d ? 'budget' : 'unknown clip' }); continue; }
    const fr = set.frames.find((x) => x.id === d.frame);
    const jpgs = [];
    const onFrame = async (e) => { jpgs.push({ t: e.metadata.timestamp, data: e.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }); } catch { /* */ } };
    try {
      /* M1a r3 fix (the judge's FIX LIST 11: the run clip had the lance in her hand for most of it, F19's melee state
       * leaked into it): every clip starts from a reset hero and melee state, as every row and frame does */
      const rs = await withTimeout(page.evaluate(RESET_HERO), 15000, 'reset');
      if (!rs.clean) log(`clip ${id}: hero not clean after the reset (${JSON.stringify(rs)})`);
      await page.evaluate(stageFrame, { ...fr, state: { ...(fr.state || {}), pose: d.pose } }, { settleMs: 1500, measureFrames: 2 });
      await page.evaluate(() => window.__CTX__.engine.requestTimeScale('studio', null));
      // M1.3g round 2 (the draw clips): her aim follows the game camera, so under the frame's side lens she turned to
      // draw AWAY from it (run 20261115T044723Z: the draw filmed from behind). The game camera stays behind her on
      // her bearing for the aim (the chase camera at the staged yaw), and the side lens is put up only for the render
      // (engine.render wrapped: the camera moved to the lens, rendered, moved back), riding her position
      /* the clip's lens (CLIP_DEFS), riding her: the game camera is left to the game (and, for the draws, held behind
       * her on her staged bearing so her aim stays on it: M1.3g round 2), and the lens is put up only for the render
       * (engine.render wrapped: the camera moved to the lens, rendered, put back) */
      await page.evaluate((L, holdAim) => {
        if (L.none) { window.__clipLens = { chase: true }; window.__clipLensUndo = () => {}; return; }
        const C = window.__CTX__, p = C.player, E = C.engine, cam = C.camera, V3 = p.position.constructor;
        const h = p.heading, fwd = new V3(Math.sin(h), 0, Math.cos(h)), left = new V3(Math.cos(h), 0, -Math.sin(h));
        const off0 = cam.position.clone().sub(p.position);
        const a0 = Math.atan2(off0.dot(left), off0.dot(fwd)), side = Math.sign(a0) || 1;
        const a = L.a === 'side' ? side * Math.PI / 2 : L.a === '3q' ? side * (L.q ?? 45) * Math.PI / 180 : L.a * Math.PI / 180;
        const off = left.clone().multiplyScalar(Math.sin(a) * L.d).addScaledVector(fwd, Math.cos(a) * L.d); off.y = L.h;
        const yaw0 = p.camYaw, P = Object.getPrototypeOf(p), r0 = E.render, u0 = p._updateCamera;
        if (holdAim) p._updateCamera = function (dt, t) { this.camYaw = yaw0; this.camPitch = holdAim === true ? 0 : holdAim; return P._updateCamera.call(this, dt, t); };
        const sp = cam.position.clone(), sq = cam.quaternion.clone();
        E.render = function (...args) {
          sp.copy(cam.position); sq.copy(cam.quaternion); const f0 = cam.fov;
          cam.position.copy(p.position).add(off); cam.lookAt(p.position.x, p.position.y + L.look, p.position.z);
          cam.fov = L.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          try { return r0.apply(this, args); } finally { cam.position.copy(sp); cam.quaternion.copy(sq); cam.fov = f0; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
        };
        window.__clipLensUndo = () => { E.render = r0; p._updateCamera = u0; };
        window.__clipLens = { a0: +(a0 * 180 / Math.PI).toFixed(1), a: +(a * 180 / Math.PI).toFixed(1), d: L.d, h: L.h };
      }, d.lens || { none: true }, d.aimLens ? (typeof d.aimPitch === 'number' ? d.aimPitch : true) : false);   // (M4 w0f: `aimPitch` holds the aim at that camera pitch)
      const lensInfo = await page.evaluate(() => window.__clipLens);
      /* M1a weapons step 1: a clip on SIMULATION time (`sim: true`): the page's loop is stopped and the game's frame is
       * driven by hand, one 1/60 s frame on a virtual clock per captured image (tools/frames/page.mjs 7a's method), so
       * the clip is 60 frames a second of sim time whatever the box renders; written at full speed and at quarter speed
       * from the same captured frames */
      if (d.sim) {
        const dir = path.join(clipDir, id + '-frames'); mkdirSync(dir, { recursive: true });
        let nShot = 0;
        simGrab.fn = async () => { const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(path.join(dir, `${String(nShot++).padStart(4, '0')}.jpg`), Buffer.from(r.data, 'base64')); return nShot; };
        if (!simGrab.pages.has(page)) { await page.exposeFunction('__simGrab', () => simGrab.fn()); simGrab.pages.add(page); }
        const simInfo = await page.evaluate(() => {
          const C = window.__CTX__, E = C.engine, G = window.__GAME__;
          if (!G || typeof G._frame !== 'function' || !E.renderer?.setAnimationLoop) return { ok: false };
          E.renderer.setAnimationLoop(null);
          const pnDesc = Object.getOwnPropertyDescriptor(performance, 'now');
          let vNow = Performance.prototype.now.call(performance);
          Object.defineProperty(performance, 'now', { configurable: true, writable: true, value: () => vNow });
          E.clock.oldTime = vNow; G._lastNow = vNow;
          window.__simStep = () => { vNow += 1000 / 60; G._frame(); };
          window.__simUndo = () => { if (pnDesc) Object.defineProperty(performance, 'now', pnDesc); else delete performance.now; const n = performance.now(); E.clock.oldTime = n; G._lastNow = n; E.renderer.setAnimationLoop(() => G._frame()); window.__simStep = null; window.__simUndo = null; };
          return { ok: true };
        });
        if (!simInfo.ok) throw new Error('sim clock: no game frame to drive');
        // (M4 w16, tails lane: what a sim clip's js returns (a probe's per-step numbers) goes in run.json as clips[].probe)
        let simRet = null;
        try {
          simRet = await withTimeout(page.evaluate(`(async () => { const C = window.__CTX__, p = C.player, E = C.engine;
            const fr = () => new Promise((r) => requestAnimationFrame(r));
            const w = async (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { window.__simStep(); await fr(); await window.__simGrab(); } };
            ${d.js} })()`), 240000, 'sim clip');
        } finally { await page.evaluate(() => window.__simUndo?.()); }
        await page.evaluate(() => { const C = window.__CTX__; C.input.keys.clear(); C.input.mouse.buttons = 0; C.player.setCrouch?.(false); window.__clipLensUndo?.(); window.__clipLensUndo = null; });
        await page.evaluate(unstageFrame);
        const mp4 = path.join(clipDir, `${id}.mp4`), mp4q = path.join(clipDir, `${id}-quarter.mp4`);
        for (const [fps, f] of [[60, mp4], [15, mp4q]]) execFileSync('nice', ['-n', '10', 'ffmpeg', '-loglevel', 'error', '-y', '-framerate', String(fps), '-i', path.join(dir, '%04d.jpg'), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '18', f]);
        out.clips.push({ id, ok: true, sim: true, file: mp4, quarter: mp4q, frames: nShot, seconds: +(nShot / 60).toFixed(2), fps: 60, frame: d.frame, lens: lensInfo, ...(simRet != null ? { probe: simRet } : {}) });
        log(`clip ${id}: ${nShot} sim frames (${(nShot / 60).toFixed(2)} s of sim time) -> ${mp4}`);
        continue;
      }
      cdp.on('Page.screencastFrame', onFrame);
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
      await page.evaluate(`(async () => { const C = window.__CTX__, p = C.player, E = C.engine; const fr = () => new Promise((r) => requestAnimationFrame(r));
        const w = async (s) => { const s0 = E.simTime, w0 = performance.now(); while (E.simTime - s0 < s && performance.now() - w0 < s * 4000) await fr(); };
        ${d.js} })()`);
      await cdp.send('Page.stopScreencast');
      cdp.off('Page.screencastFrame', onFrame);
      await page.evaluate(() => { const C = window.__CTX__; C.input.keys.clear(); C.input.mouse.buttons = 0; C.player.setCrouch?.(false); window.__clipLensUndo?.(); window.__clipLensUndo = null; });
      await page.evaluate(unstageFrame);
      // the frames at their own times, into a 30 fps mp4 (each frame held until the next one's timestamp)
      const dir = path.join(clipDir, id + '-frames'); mkdirSync(dir, { recursive: true });
      const list = [];
      jpgs.forEach((j, i) => { const f = path.join(dir, `${String(i).padStart(4, '0')}.jpg`); writeFileSync(f, Buffer.from(j.data, 'base64')); const dur = i + 1 < jpgs.length ? Math.max(0.001, jpgs[i + 1].t - j.t) : 0.05; list.push(`file '${f}'\nduration ${dur.toFixed(4)}`); });
      if (jpgs.length) list.push(`file '${path.join(dir, `${String(jpgs.length - 1).padStart(4, '0')}.jpg`)}'`);
      writeFileSync(path.join(dir, 'list.txt'), list.join('\n'));
      const mp4 = path.join(clipDir, `${id}.mp4`);
      execFileSync('nice', ['-n', '10', 'ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '20', mp4]);
      const span = jpgs.length ? jpgs[jpgs.length - 1].t - jpgs[0].t : 0;
      out.clips.push({ id, ok: true, file: mp4, frames: jpgs.length, seconds: +span.toFixed(2), fps: span > 0 ? +(jpgs.length / span).toFixed(1) : 0, frame: d.frame, lens: lensInfo });
      log(`clip ${id}: ${jpgs.length} frames over ${span.toFixed(1)} s -> ${mp4}`);
    } catch (e) {
      try { await cdp.send('Page.stopScreencast'); } catch { /* */ }
      cdp.off('Page.screencastFrame', onFrame);
      try { await page.evaluate(() => { window.__clipLensUndo?.(); window.__clipLensUndo = null; }); } catch { /* */ }
      out.clips.push({ id, ok: false, error: String(e?.message || e).slice(0, 300) });
      try { await page.evaluate(unstageFrame); } catch { /* */ }
    }
  }
  };
  /* M1a r3: --clips-first films the clips on the page the frames left (before any row's fresh page), so the budget
   * never cuts them; the rows follow */
  if (args.includes('--clips-first')) { await runClips(); await runRows(); } else { await runRows(); await runClips(); }
  out.chromeSeconds = Math.round((Date.now() - t0) / 1000);
} catch (e) {
  out.errors.push(String(e?.stack || e).slice(0, 800));
  died('session', e);
} finally {
  if (watchdog) clearTimeout(watchdog);
  await teardown();
  out.endedAt = utc();
  try { mkdirSync(runDir, { recursive: true }); writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(out, null, 1)); } catch { /* */ }
}
log(`run ${runDir}: ${out.rows.filter((r) => r.status === 'PASS').length}/${out.rows.length} rows pass, ${out.frames.filter((f) => f.ok).length}/${frames.length} frames, ${out.clips.filter((c) => c.ok).length}/${clipIds.length} clips, ${out.chromeSeconds ?? '?'} s of Chrome, ${out.console.length} console errors`);
if (out.chromeSeconds > 900) log('WARNING: over the 15-minute cap');
/* M4 w0c (rule 25): the session ends with its slot. Whatever a page call or a library still holds open, Node exits here,
 * and says how long after the release it did */
log(`exiting ${releasedAt ? ((Date.now() - releasedAt) / 1000).toFixed(1) + ' s after the slot was released' : '(the slot was not held)'}`);
process.exit(0);
