#!/usr/bin/env node
/**
 * The slice's loading-sheet stall, measured on its own (a helper of slice-hour.mjs). One Chrome session with the
 * slice's own launch flags; the animation-frame rate of each document is sampled every few seconds:
 *
 *   A  the frames page (`/?shot=1`), held --hold seconds (the slice holds it for its frames and kit rows)
 *   B  about:blank, then the game (`/`), as the slice's run starts, until the title's 'press' or --wait seconds
 *
 * If B gets no animation frames, the remedies are tried one at a time, each followed by a sample:
 * a screenshot, focus emulation, the window's bounds set again, the viewport set again, a new tab.
 *
 *   node tools/gates/systems/slice-stall-probe.mjs --port 5289 [--hold 90] [--wait 60] [--flags extra,flags] [--label x]
 *
 * Output: report.json in a run dir under ~/.calima-r5/review/runs/ (never the repo).
 */
import puppeteer from 'puppeteer';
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
const HOLD_S = Number(flag('--hold', 90));
const WAIT_S = Number(flag('--wait', 60));
const EXTRA = (flag('--flags', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const LABEL = flag('--label', 'slice-stall-probe');
const SKIP_A = args.includes('--no-frames-page');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[stall-probe ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
export const displayNow = () => { try { const l = execFileSync('/bin/sh', ['-c', 'pmset -g log | grep -E "Display is turned (on|off)" | tail -1'], { encoding: 'utf8', timeout: 15000 }).trim();
  const m = /^(\S+ \S+ \S+).*Display is turned (on|off)/.exec(l); return m ? { state: m[2], since: m[1] } : null; } catch { return null; } };

const report = { commit, dirty: git('status', '--porcelain', '--untracked-files=no').length > 0, port: PORT, flags: EXTRA, hold: HOLD_S, display0: displayNow(), samples: [], remedies: [] };
let vite = null, browser = null, profile = null;

/* the page's animation-frame counter and wall clock, read twice 'ms' apart: frames per second */
async function rate(page, tag, ms = 3000) {
  const rd = () => page.evaluate(() => ({ raf: window.__raf ?? null, t: performance.now(), vis: document.visibilityState, focus: document.hasFocus(),
    state: window.__CTX__?.state ?? null, stage: window.__CTX__?.menus?.titleStage ?? null })).catch((e) => ({ err: String(e).slice(0, 100) }));
  const a = await rd(); await sleep(ms); const b = await rd();
  const s = { tag, at: new Date().toISOString().slice(11, 19), fps: a.raf != null && b.raf != null ? +((b.raf - a.raf) / ((b.t - a.t) / 1000)).toFixed(1) : null, raf: b.raf, vis: b.vis, focus: b.focus, state: b.state, stage: b.stage, err: b.err };
  report.samples.push(s);
  log(JSON.stringify(s));
  return s;
}

try {
  mkdirSync(runDir, { recursive: true });
  if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
  const slot = await takeMachineSlot({ who: `slice-stall-probe ${PORT}`, waitS: 3600, log });
  if (!slot.ok) throw new Error(slot.why);
  vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
  installProfileCleanup();
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...EXTRA] });
  report.chrome = await browser.version();
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  await page.evaluateOnNewDocument(() => { window.__raf = 0; const tick = () => { window.__raf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  if (!SKIP_A) {
    await page.goto(`http://127.0.0.1:${PORT}/?shot=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction('window.__READY__ === true', { timeout: 240000, polling: 500 }).catch(() => log('frames page not ready'));
    const t0 = Date.now();
    while (Date.now() - t0 < HOLD_S * 1000) await rate(page, 'A frames page', 5000);
    report.displayAfterA = displayNow();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto('about:blank', { waitUntil: 'load', timeout: 30000 });
    await sleep(1500);
  }
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const t1 = Date.now();
  let s = null;
  while (Date.now() - t1 < WAIT_S * 1000) {
    s = await rate(page, 'B game page');
    if (s.stage === 'press') break;
  }
  report.titled = s?.stage === 'press';
  report.bootS = Math.round((Date.now() - t1) / 1000);
  report.displayAtB = displayNow();
  if (!report.titled && (s?.fps ?? 0) < 5) {
    const tryOne = async (name, fn) => { let e = null; try { await fn(); } catch (x) { e = String(x).slice(0, 120); } const r = await rate(page, `after ${name}`, 4000); report.remedies.push({ name, error: e, fps: r.fps, raf: r.raf }); };
    await tryOne('screenshot', () => page.screenshot({ type: 'png' }));
    await tryOne('focus emulation', async () => { const c = await page.createCDPSession(); await c.send('Emulation.setFocusEmulationEnabled', { enabled: true }); });
    await tryOne('window bounds again', async () => { const c = await page.createCDPSession(); const { windowId } = await c.send('Browser.getWindowForTarget');
      await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); await sleep(500);
      await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); });
    await tryOne('viewport again', () => page.setViewport({ width: 1600, height: 901, deviceScaleFactor: 1.25 }));
    await tryOne('lifecycle active', async () => { const c = await page.createCDPSession(); await c.send('Page.setWebLifecycleState', { state: 'active' }); });
    const p2 = await browser.newPage();
    await p2.evaluateOnNewDocument(() => { window.__raf = 0; const tick = () => { window.__raf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await p2.goto('about:blank');
    await p2.evaluate(() => { window.__raf = 0; const tick = () => { window.__raf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const r2 = await rate(p2, 'new blank tab', 4000);
    report.remedies.push({ name: 'new blank tab', fps: r2.fps, raf: r2.raf });
  }
} catch (e) {
  report.error = String(e?.stack || e).slice(0, 600);
  log('error', report.error);
} finally {
  try { await browser?.close(); } catch { /* */ }
  disposeProfile(profile);
  releaseMachineSlot(log);
  if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } }
  writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 1));
  log(`report: ${path.join(runDir, 'report.json')} titled=${report.titled} display0=${report.display0?.state}`);
  process.exit(0);
}
