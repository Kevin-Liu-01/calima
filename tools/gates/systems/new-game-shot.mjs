#!/usr/bin/env node
/**
 * M4 w0c: THE NEW GAME'S FIRST VIEW, filmed. One Chrome launch (slot1): the real title, NEW GAME, BEGIN, 2.5 s, a
 * screenshot (as slice-hour.mjs takes b00-new-game), and the people near the lens, measured in the page from the game's
 * own camera and its people list. Then the page is reloaded and the New Game is started again after a longer wait on the
 * title, because the world (and every worker's loop) runs while the title is up: where a worker stands at the New Game
 * depends on how long the player sat on the title.
 *
 *   node tools/gates/systems/new-game-shot.mjs --port 5303 [--waits 0,40] [--label new-game]
 *
 * Writes <review>/runs/<utc>-<commit>-<label>/ng-<wait>s.jpg and report.json (never the repo). For each shot: the
 * camera's compass bearing and distance from her, and every person within 8 m of the lens: distance, degrees off the
 * lens's axis, and whether they are in view (inside the frame's half-width plus 5 deg).
 */
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUNS, assertOutsideRepo } from '../../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../chrome-profile.mjs';
import { takeMachineSlot, releaseMachineSlot } from '../../chrome-slot.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = guardPort(flag('--port'));
const WAITS = (flag('--waits', '0,40') || '').split(',').map(Number).filter((n) => n >= 0);
const LABEL = flag('--label', 'new-game');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[new-game ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD');
const dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });

/** in-page: the lens, her, and every person within 8 m of the lens */
const near = () => {
  const C = window.__CTX__, cam = C.camera, P = C.player.position;
  const d = cam.getWorldDirection(P.clone());
  const view = Math.atan2(d.x, -d.z) * 180 / Math.PI;
  const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * 180 / Math.PI;
  const people = [];
  for (const p of C.people?.list || []) {
    const q = p.group?.position; if (!q) continue;
    const dx = q.x - cam.position.x, dz = q.z - cam.position.z, dist = Math.hypot(dx, dz);
    if (dist > 8) continue;
    const b = Math.atan2(dx, -dz) * 180 / Math.PI;
    const off = Math.abs(((b - view) % 360 + 540) % 360 - 180);
    people.push({ id: p.id ?? p.kind ?? p.archetype ?? '?', act: p._routine?.list?.find?.((e) => e.person === p)?.act ?? null, d: +dist.toFixed(2), offDeg: +off.toFixed(1), inView: off < half + 5 });
  }
  return { bearing: +(((view % 360) + 360) % 360).toFixed(1), halfDeg: +half.toFixed(1), camToHer: +Math.hypot(cam.position.x - P.x, cam.position.z - P.z).toFixed(2),
    her: { x: +P.x.toFixed(2), z: +P.z.toFixed(2) }, hour: +C.environment.time.toFixed(2), people };
};

const report = { row: 'new-game-shot', commit, dirty, tree: REPO, port: PORT, waits: WAITS, shots: [], console: [] };
let vite = null, browser = null, profile = null;
let releasedAt = 0;
mkdirSync(runDir, { recursive: true });
try {
  if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
  const slot = await takeMachineSlot({ who: `w0c new-game ${PORT}`, waitS: 1800, log });
  if (!slot.ok) throw new Error(slot.why);
  const t0 = Date.now();
  vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
  if (!(await portOpen(PORT))) throw new Error(`vite did not open ${PORT}`);
  installProfileCleanup();
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  page.on('console', (m) => { if (m.type() === 'error') report.console.push(m.text().slice(0, 200)); });
  for (const wait of WAITS) {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 500 });
    if (wait) { log(`on the title for ${wait} s`); await sleep(wait * 1000); }
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
    await sleep(300);
    await page.evaluate(() => [...document.querySelectorAll('.mn-title-item')].find((x) => /NEW GAME/.test(x.textContent))?.click());
    await page.waitForSelector('.mn-diff', { timeout: 20000 });
    await page.evaluate(() => document.querySelector('.mn-diff').click());
    await page.waitForFunction(() => window.__CTX__?.state === 'playing' && window.__CTX__?.spine?.started, { timeout: 60000, polling: 50 });
    await sleep(2500);
    const n = await page.evaluate(near);
    const file = `ng-${wait}s.jpg`;
    await sharp(await page.screenshot({ type: 'png' })).resize(1600, 900, { fit: 'fill' }).jpeg({ quality: 82 }).toFile(path.join(runDir, file));
    report.shots.push({ titleWaitS: wait, file, ...n });
    log(`title wait ${wait} s: lens bearing ${n.bearing}, ${n.camToHer} m behind her; people within 8 m of the lens: ${JSON.stringify(n.people)}`);
  }
  report.chromeSeconds = Math.round((Date.now() - t0) / 1000);
} catch (e) {
  report.error = String(e?.stack || e).slice(0, 600);
  log(`error: ${report.error}`);
} finally {
  if (browser) { const b = browser; await Promise.race([b.close().catch(() => {}), sleep(10000)]); try { b.process()?.kill('SIGKILL'); } catch { /* */ } }
  if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } }
  if (profile) { try { disposeProfile(profile); } catch { /* */ } }
  releaseMachineSlot(log); releasedAt = Date.now();
  writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
  log(`report: ${path.join(runDir, 'report.json')}; ${report.chromeSeconds ?? '?'} s of Chrome`);
}
log(`exiting ${((Date.now() - releasedAt) / 1000).toFixed(1)} s after the slot was released`);
process.exit(report.error ? 1 : 0);
