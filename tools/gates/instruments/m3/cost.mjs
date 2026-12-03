// M3 wave 4, area C: WHAT THE KINDS COST AT THE YARDS (rows IK10 and IK11 of the M3 brief). One Chrome slot, two Chromes one
// after the other (vsync on, then off), this tree's Vite on --port (127.0.0.1, nice -n 10), torn down on every exit path.
// Both boot leg 6's start (fixture(6)) at the bar's size, 1600 x 900 at DPR 1.25, and put "The Kiln Yards" on 'climb'.
//
//   live (vsync on)
//     IK10 first draw   every presented frame from the moment the stage is set until 8 s after the live kinds stand, 0 over 50 ms
//     IK10 30 s         the encounter Q4 settles (one Kiln plugged with its hose, one on its feet, the Spindle, the Davit in
//                       after two quenches), Brea 9 m off, Brine on the hot door at the start, the lens F59's: frames >= 1782
//                       in 30 s, 0 over 33 ms
//     IK10 AI           each frame's milliseconds in the encounter's step, the live binding's sync and the kinds' own update,
//                       p95 <= 0.8
//   gpu (vsync off)     the same staging frozen; tools/perf/attrib-page.mjs finishFrame (the M0.8 back-to-back readback),
//                       5 x 60 frames: IK10's median <= 14 ms; then pairedToggle: every kind, each kind, and the wear
//                       shader alone (the same meshes with their plain hull material)
//   memory              IK11: geometry and texture bytes of the four entries and the shared wear tile <= 13 MB, their shipped
//                       bytes <= 16 MB, and whether the Sonde's file is fetched with the quest (a Node read of the ledger)
//   node tools/gates/instruments/m3/cost.mjs --port 5283 [--label m3c-cost] [--phases live,gpu]
import puppeteer from 'puppeteer';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeMachineSlot, releaseMachineSlot } from '../../../chrome-slot.mjs';
import { RUNS, assertOutsideRepo } from '../../../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../../chrome-profile.mjs';
import { fixture } from '../../systems/hour-two-fixtures.mjs';
import { M3_LIVE_FILES } from '../../../../src/instruments/kinds/kiln/files.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[m3c-cost ${new Date().toISOString().slice(11, 19)}]`, ...a);
const PORT = guardPort(flag('--port'));
const LABEL = flag('--label', 'm3c-cost');
const PHASES = new Set(flag('--phases', 'live,gpu').split(','));
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = git('rev-parse', '--short', 'HEAD'), dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
const load1 = () => Math.round(os.loadavg()[0] * 100) / 100;
const portOn = (p, host) => new Promise((r) => { const s = net.connect(p, host); s.once('connect', () => { s.destroy(); r(true); }); s.once('error', () => r(false)); });
const portOpen = async (p) => (await portOn(p, '127.0.0.1')) || (await portOn(p, '::1'));
let vite = null, browser = null, profile = null;
async function closeBrowser() {
  try { await browser?.close(); } catch { try { browser?.process()?.kill('SIGKILL'); } catch { /* */ } }
  browser = null;
  if (profile) { try { disposeProfile(profile); } catch { /* */ } profile = null; }
}
async function teardown() { await closeBrowser(); if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } vite = null; } releaseMachineSlot(log); }
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, async () => { await teardown(); process.exit(130); });
process.on('exit', () => { releaseMachineSlot(log); if (vite) { try { process.kill(-vite.pid, 'SIGKILL'); } catch { /* */ } } });

const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const out = { commit, cleanTree: !dirty, port: PORT, viewport: '1600x900 @1.25', live: null, gpu: null, shipped: null, console: [], errors: [] };
out.shipped = { files: Object.fromEntries(M3_LIVE_FILES.map((f) => [f, statSync(path.join(REPO, 'public', f)).size])) };
out.shipped.MB = +(Object.values(out.shipped.files).reduce((a, b) => a + b, 0) / 1e6).toFixed(3);

/* ------------------------------------------------------------------ in the page */
const SAMPLER = () => {
  const S = window.__IV__ = { iv: [], ai: [], marks: [], on: true };
  let last = null;
  const f = (t) => { if (last !== null) S.iv.push(t - last); last = t; S.ai.push(window.__AI__ || 0); window.__AI__ = 0; if (S.on) requestAnimationFrame(f); };
  requestAnimationFrame(f);
};
const TAKE = () => {
  const S = window.__IV__; S.on = false;
  const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? +b[Math.min(b.length - 1, Math.floor(b.length * p))].toFixed(2) : null; };
  return { frames: S.iv.length, seconds: +(S.iv.reduce((a, b) => a + b, 0) / 1000).toFixed(2), median: q(S.iv, 0.5), p95: q(S.iv, 0.95), p99: q(S.iv, 0.99), max: q(S.iv, 1), over33: S.iv.filter((v) => v > 33.4).length, over50: S.iv.filter((v) => v > 50).length,
    ai: { median: q(S.ai, 0.5), p95: q(S.ai, 0.95), p99: q(S.ai, 0.99), max: q(S.ai, 1) } };
};
/** The encounter's, the binding's and the kinds' own milliseconds, added up per frame. */
const CLOCK = () => {
  const Q = window.__KY__, wrap = (o, k) => { const f = o[k]; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { window.__AI__ = (window.__AI__ || 0) + performance.now() - t; } }; };
  if (!Q.__clocked) { Q.__clocked = true; wrap(Q.Y, 'step'); wrap(Q.live, 'sync'); }
  for (const m of [...Q.live.kilns, Q.live.spindle, Q.live.davit]) if (m && !m.__clocked) { m.__clocked = true; wrap(m, 'update'); }
};
const CLIMB = () => {
  const C = window.__CTX__, Q = C.hour2?.kilnYards || Object.values(C.hour2 || {}).find((q) => q?.spine?.qid === 'kiln-yards');
  window.__KY__ = Q;
  const sp = Q.spine, d = sp.serialize(), i = sp.stages.findIndex((s) => s.id === 'climb');
  d.started = true; d.done = false; d.idx = i;
  sp.stages.forEach((s, k) => { d.stages[s.id] = [k < i ? 'done' : k === i ? 'active' : 'pending', 0, 0, 0]; });
  sp.restore(d); Q._restored = true;
  return sp.current()?.id;
};
const STAGE = async () => {
  const C = window.__CTX__, Q = window.__KY__, raf = () => new Promise((r) => requestAnimationFrame(r));
  const { apronPoint, apronUV } = await import('/src/world/sites/kilnyards-layout.js');
  const { ISLAND_SCALE: S } = await import('/src/world/island/extent.js');
  const AP = (u, v) => { const p = apronPoint(u, v); return { x: p.e * S, z: -p.n * S }; };
  const W0 = Q.wellheads()[0];
  C.player.position.set(W0.x - 38, 0, W0.z + 6); C.player._snapToGround?.();
  C.engine.requestTimeScale('m3c', 3);
  // two quenches, then the third plugged and the Davit on its ring
  for (let n = 0; n < 2; n++) {
    for (let k = 0; k < 4000 && !Q.wellheads().some((w) => w.plugged && w.state === 'hot'); k++) await raf();
    const w = Q.wellheads().find((x) => x.plugged && x.state === 'hot');
    C.events.emit('pot-landed', { id: 'brine', at: { x: w.x + 0.6, y: C.terrain.getHeight(w.x, w.z), z: w.z }, by: 'm3c-cost' });
    for (let k = 0; k < 30; k++) await raf();
  }
  for (let k = 0; k < 6000 && !(Q.wellheads().some((w) => w.plugged && w.state === 'hot') && Q.live.davit); k++) await raf();
  for (let k = 0; k < 300; k++) await raf();
  C.engine.requestTimeScale('m3c', null);
  const k = Q.live.kilns.find((m) => Q.Y.kilns[m.yardsIndex].role === 'plugged') || Q.live.kilns[0];
  const u = apronUV(k.position.x / S, -k.position.z / S, { u: 0, v: 0 });
  const b = AP(u.u + 8, u.v - 5), e = AP(u.u + 13, u.v - 12), a = AP(u.u + 2, u.v + 1);
  C.player.position.set(b.x, 0, b.z); C.player._snapToGround?.(); C.player.heading = Math.atan2(k.position.x - b.x, k.position.z - b.z);
  const p = C.player, cam = C.camera, y = k.position.y;
  p._updateCamera = function () { cam.position.set(e.x, y + 3.0, e.z); cam.lookAt(a.x, y + 2.2, a.z); if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); };
  const D = k.brain.doorWorld();
  C.events.emit('pot-landed', { id: 'brine', at: { x: D.x + Math.sin(k.heading) * 1.2, y: C.terrain.getHeight(D.x, D.z), z: D.z + Math.cos(k.heading) * 1.2 }, by: 'm3c-cost' });
  for (let i = 0; i < 20; i++) await raf();
  return { roles: Q.Y.kilns.map((q) => q.role), door: k.brain.door, davit: !!Q.live.davit, spindle: !!Q.live.spindle, hour: C.env?.hour ?? null, weather: C.env?.weather ?? null };
};
const MEMORY = () => {
  const A = window.__CTX__.assets.models, rows = {}, seenG = new Set(), seenT = new Set();
  const bytesT = (t) => { const i = t.image; return i ? Math.round((i.width || 0) * (i.height || 0) * 4 * (t.generateMipmaps || t.mipmaps?.length ? 1.333 : 1)) : 0; };
  let wear = 0;
  for (const m of [...window.__KY__.live.kilns, window.__KY__.live.spindle, window.__KY__.live.davit]) m?.root.traverse((o) => { const u = o.isMesh && o.material?.userData?.weatherU; if (u && !seenT.has(u.uWeather.value)) { seenT.add(u.uWeather.value); wear += bytesT(u.uWeather.value); } });
  for (const id of ['kiln', 'spindle', 'davit', 'sonde']) {
    const e = A[id]; if (!e) { rows[id] = null; continue; }
    let g = 0, t = 0;
    e.root.traverse((o) => {
      if (!o.isMesh) return;
      if (!seenG.has(o.geometry)) { seenG.add(o.geometry); const bufs = new Set(); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index].filter(Boolean)) { const arr = (a.isInterleavedBufferAttribute ? a.data.array : a.array); if (!bufs.has(arr)) { bufs.add(arr); g += arr.byteLength; } } }
      for (const m of [].concat(o.material)) for (const k of ['map', 'metalnessMap', 'roughnessMap', 'aoMap', 'normalMap', 'emissiveMap']) { const x = m?.[k]; if (x && !seenT.has(x)) { seenT.add(x); t += bytesT(x); } }
    });
    rows[id] = { geometryMB: +(g / 1e6).toFixed(3), textureMB: +(t / 1e6).toFixed(3) };
  }
  const sum = Object.values(rows).reduce((a, r) => a + (r ? r.geometryMB + r.textureMB : 0), 0) + wear / 1e6;
  return { rows, wearTileMB: +(wear / 1e6).toFixed(3), totalMB: +sum.toFixed(3), sondeLoaded: !!A.sonde };
};
const GPU = async () => {
  const M = await import('/tools/perf/attrib-page.mjs');
  const C = window.__CTX__, E = C.engine, Q = window.__KY__, raf = () => new Promise((r) => requestAnimationFrame(r));
  E.requestTimeScale('studio', 0); E.enableGpuTimer(false);
  const full = [];
  for (let i = 0; i < 5; i++) { for (let k = 0; k < 20; k++) await raf(); full.push(await M.finishFrame(E, 60)); }
  const calls = E.renderer.info.render.calls, tris = E.renderer.info.render.triangles;
  const meshes = (ms) => { const a = []; for (const m of ms) m?.root.traverse((o) => { if (o.isMesh) a.push(o); }); return a; };
  const toggle = async (list, pairs = 5) => { const keep = list.map((o) => o.layers.mask); return M.pairedToggle(E, () => list.forEach((o) => { o.layers.mask = 0; }), () => list.forEach((o, i) => { o.layers.mask = keep[i]; }), { n: 30, pairs }); };
  const L = Q.live, rows = {};
  rows.allKinds = await toggle(meshes([...L.kilns, L.spindle, L.davit]), 7);
  rows.twoKilns = await toggle(meshes(L.kilns));
  rows.spindle = await toggle(meshes([L.spindle]));
  rows.davit = await toggle(meshes([L.davit]));
  // the wear alone: the same meshes in a plain clone of their hull material (the clone carries no shader patch)
  const worn = meshes([...L.kilns, L.spindle, L.davit]).filter((o) => o.material?.userData?.weatherU).map((o) => ({ o, w: o.material, p: (() => { const k = o.material.userData; o.material.userData = {}; const c = o.material.clone(); o.material.userData = k; return c; })() }));
  const set = (k) => worn.forEach((q) => { q.o.material = q[k]; });
  set('p'); for (let k = 0; k < 30; k++) await raf(); set('w'); for (let k = 0; k < 30; k++) await raf();
  rows.wear = await M.pairedToggle(E, () => set('p'), () => set('w'), { n: 30, pairs: 7 });
  const med = full.map((f) => f.medianMs).sort((a, b) => a - b);
  E.requestTimeScale('studio', null);
  return { method: 'render + 1-pixel readback, back to back, 5 x 60 frames', medianMs: med[2], reps: full.map((f) => f.medianMs), submitMs: full.map((f) => f.submitMs), calls, triangles: tris, wornMeshes: worn.length, rows };
};

async function boot(page) {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
  const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, fixture(6));
  if (!wrote?.ok) throw new Error(`start record not written: ${JSON.stringify(wrote)}`);
  await page.goto('about:blank');
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
  await sleep(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
  await sleep(300);
  await page.evaluate(() => { [...document.querySelectorAll('.mn-title-item')].find((x) => /CONTINUE/.test(x.textContent))?.click(); document.querySelector('.gs-slot.cont .gs-slot-go')?.click(); });
  await page.waitForFunction(() => window.__CTX__?.state === 'playing', { timeout: 60000, polling: 50 });
  await sleep(8000);
}
async function open(extra) {
  installProfileCleanup();
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...extra] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  page.on('console', (m) => { if (m.type() === 'error') out.console.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => out.console.push('pageerror: ' + String(e).slice(0, 300)));
  return page;
}

if (await portOpen(PORT)) { console.error(`port ${PORT} is in use`); process.exit(3); }
const slot = await takeMachineSlot({ who: `m3c-cost ${PORT}`, waitS: 5400, log });
if (!slot.ok) { console.error('SLOT-NOT-AVAILABLE', slot.why); process.exit(4); }
const t0 = Date.now();
const watchdog = setTimeout(async () => { log('WATCHDOG'); out.errors.push('watchdog'); writeFileSync(path.join(runDir, 'cost.json'), JSON.stringify(out, null, 1)); await teardown(); process.exit(5); }, 720000);
watchdog.unref();
try {
  mkdirSync(runDir, { recursive: true });
  vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
  if (PHASES.has('live')) {
    const R = out.live = { load1Before: load1() };
    const page = await open([]);
    await boot(page);
    // the first draw: she stands where the kinds come into the lens
    await page.evaluate(() => { const C = window.__CTX__; return import('/src/world/sites/kilnyards-layout.js').then((m) => { const w = m.wellheads()[1]; C.player.position.set(w.x - 30, 0, w.z + 8); C.player._snapToGround?.(); C.player.heading = Math.atan2(30, -8); if ('camYaw' in C.player) C.player.camYaw = Math.atan2(30, -8); }); });
    await sleep(5000);
    await page.evaluate(SAMPLER);
    await page.evaluate(CLIMB);
    await page.waitForFunction(() => !!window.__KY__?.live?.ready || !!window.__KY__?.live?.failed, { timeout: 90000, polling: 250 });
    await sleep(8000);
    R.firstDraw = await page.evaluate(TAKE);
    log(`first draw ${JSON.stringify(R.firstDraw)}`);
    await page.evaluate(CLOCK);
    R.staged = await page.evaluate(STAGE);
    await page.evaluate(CLOCK);
    R.draws = await page.evaluate(() => ({ calls: window.__CTX__.engine.renderer.info.render.calls, triangles: window.__CTX__.engine.renderer.info.render.triangles }));
    await page.evaluate(SAMPLER);
    await sleep(30000);
    R.thirty = await page.evaluate(TAKE);
    R.memory = await page.evaluate(MEMORY);
    R.load1After = load1();
    writeFileSync(path.join(runDir, 'yards-live.png'), await page.screenshot({ type: 'png' }));
    log(`30 s ${JSON.stringify(R.thirty)} memory ${R.memory.totalMB} MB`);
    await closeBrowser();
  }
  if (PHASES.has('gpu')) {
    const R = out.gpu = { load1Before: load1() };
    const page = await open(['--disable-gpu-vsync', '--disable-frame-rate-limit']);
    await boot(page);
    await page.evaluate(CLIMB);
    await page.waitForFunction(() => !!window.__KY__?.live?.ready || !!window.__KY__?.live?.failed, { timeout: 90000, polling: 250 });
    R.staged = await page.evaluate(STAGE);
    Object.assign(R, await page.evaluate(GPU));
    writeFileSync(path.join(runDir, 'yards-gpu.png'), await page.screenshot({ type: 'png' }));
    R.load1After = load1();
    log(`gpu ${R.medianMs} ms; ${JSON.stringify(R.rows)}`);
    await closeBrowser();
  }
} catch (e) { out.errors.push(String(e?.stack || e).slice(0, 700)); log('error', String(e?.message || e)); }
out.chromeSeconds = Math.round((Date.now() - t0) / 1000);
await teardown();
const L = out.live, G = out.gpu;
out.rows = {
  'IK10 first draw': L?.firstDraw ? { verdict: L.firstDraw.over50 === 0 ? 'PASS' : 'FAIL', over50: L.firstDraw.over50, max: L.firstDraw.max } : null,
  'IK10 30 s': L?.thirty ? { verdict: L.thirty.frames >= 1782 && L.thirty.over33 === 0 ? 'PASS' : 'FAIL', frames: L.thirty.frames, seconds: L.thirty.seconds, over33: L.thirty.over33, max: L.thirty.max } : null,
  'IK10 AI': L?.thirty ? { verdict: L.thirty.ai.p95 <= 0.8 ? 'PASS' : 'FAIL', ...L.thirty.ai } : null,
  'IK10 GPU': G?.medianMs ? { verdict: G.medianMs <= 14 ? 'PASS' : 'FAIL', medianMs: G.medianMs, reps: G.reps } : null,
  'IK11 resident': L?.memory ? { verdict: L.memory.totalMB <= 13 ? 'PASS' : 'FAIL', totalMB: L.memory.totalMB, note: 'the Sonde is not loaded on leg 6: its line is null' } : null,
  'IK11 shipped': { verdict: out.shipped.MB <= 16 ? 'PASS' : 'FAIL', MB: out.shipped.MB },
};
writeFileSync(path.join(runDir, 'cost.json'), JSON.stringify(out, null, 1));
log(JSON.stringify(out.rows));
log(`run dir ${runDir} (${out.chromeSeconds} s of Chrome)`);
