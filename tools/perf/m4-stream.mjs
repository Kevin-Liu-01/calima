#!/usr/bin/env node
/**
 * THE M4 REGIONS IN THE PAGE (Milestone 4 area I): EN4, the forest in flight (F99), and EN1, the M4 crossings, with the
 * Cloudline and the Flank STREAMED by the game (src/world/regions.js on the regions seam, `?regions=m4`), every
 * presented frame recorded. One Chrome launch through slot1.
 *
 *   node tools/perf/m4-stream.mjs --port 5316 --built [--skip-build] [--only glide,malpais-cloudline-jog,...] [--out <dir outside the repo>]
 *
 * GLIDE (EN4): she is held 30 m over T4's top until the Cloudline is built, then CARRIED (not flown: the row sets her on
 *   the line each frame, as A-region-hitch does) for 60 s off T4 on bearing 245 at 10 m/s, sinking 1.5 m/s (the kite's
 *   still-air sink) but never under 25 m over the ground, with the regions seam told she flies (player.flight). The
 *   Flank is approached in the air from the first metres (150 m), so its build runs during the glide.
 *   Bars: 1782 or more frames in the first 30 s, 0 over 33 ms in it; 0 over 50 ms in all 60 s; median GPU <= 14 ms (the
 *   back-to-back readback method of tools/perf/attrib-page.mjs finishFrame, 60 frames, at four points of the glide after
 *   it, the lens held there). NOT MEASURED: pop over 3 px.
 * CROSSINGS (EN1): tools/perf/region-paths-m4.mjs, each at a jog (carried, snapped to the ground), from cold (the
 *   region entered is cold and the one left is built before the count starts). Bar each way: 0 over 50 ms, at most 1
 *   over 33 ms; every frame over 33 ms carries the streams' states (which region was building, at which step).
 * BEFORE/AFTER IN ONE SESSION: a crossing named `<id>:thread` in --only runs again with the forest's prebake in the
 *   thread (`window.__calPrebake = false`: src/world/impostors/prebake.js, the build as it was before the worker), so
 *   `--only malpais-cloudline-jog,malpais-cloudline-jog:thread` is the worker against the thread on one page.
 * Frames F99-glide10 and F99-glide20 (10 s and 20 s into the glide) are shot after the timed runs, the lens held there.
 *
 * Writes <out>/m4-stream.json and the shots.
 */
import puppeteer from 'puppeteer';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../chrome-profile.mjs';
import { takeMachineSlot, releaseMachineSlot } from '../chrome-slot.mjs';
import { RUNS, assertOutsideRepo } from '../frames/paths.mjs';
import { buildPrivate, previewArgs, distStamp, treeState } from './private-build.mjs';
import { fixture } from '../gates/systems/hour-two-fixtures.mjs';
import { makeRecord } from '../../src/game/save/format.js';
import { heightAt } from '../../src/world/island/recipe.js';
import { M4_CROSSINGS, GLIDE, glideAt } from './region-paths-m4.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = guardPort(flag('--port'));
if (PORT === 5173) throw new Error('5173 is never used');
const BUILT = args.includes('--built');
const ONLY = (flag('--only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (id) => !ONLY.length || ONLY.includes(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[m4-stream ${new Date().toISOString().slice(11, 19)}]`, ...a);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
const commit = process.env.CLEAN_COMMIT || git('rev-parse', '--short', 'HEAD');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const OUT = flag('--out') || path.join(RUNS, `${stamp}-${commit.slice(0, 7)}-m4-stream`);
assertOutsideRepo(OUT, REPO);
mkdirSync(OUT, { recursive: true });
const TREE0 = treeState(REPO);
const report = { row: 'EN1 + EN4 (M4 regions streamed)', commit, clean: TREE0.clean, tree: TREE0, built: BUILT, port: PORT, startedAt: new Date().toISOString(),
  bars: { glide: { framesIn30s: 1782, over33In30s: 0, over50: 0, gpuMedianMs: 14 }, crossing: { over50: 0, over33: 1 } },
  carried: 'her movement is carried (set on the line each frame), not flown or driven by input', glide: null, crossings: [], shots: [], console: [], missing: [] };
const save = () => writeFileSync(path.join(OUT, 'm4-stream.json'), JSON.stringify(report, null, 1));

/* ------------------------------------------------------------------ server */
const portFree = (p) => new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.once('listening', () => s.close(() => res(true))); s.listen(p, '127.0.0.1'); });
async function waitHttp(url, ms = 180000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const r = await fetch(url); if (r.ok) return true; } catch { /* */ } await sleep(500); } return false; }
let server = null, DIST = null;
async function serve() {
  if (!(await portFree(PORT))) throw new Error(`port ${PORT} is taken: this tool runs its own server`);
  const a = BUILT ? previewArgs(DIST) : ['vite'];
  server = spawn('nice', ['-n', '10', 'npx', ...a, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  if (!(await waitHttp(`http://127.0.0.1:${PORT}/`))) throw new Error(`server did not answer on ${PORT}`);
}
const stopServer = () => { if (!server) return; try { process.kill(-server.pid, 'SIGTERM'); } catch { /* */ } server = null; };
process.on('exit', stopServer);

/* ------------------------------------------------------------------ in-page */
/** Before any script: every presented frame's interval while `on`; a frame over 33 ms carries the streams' states. */
const recorder = () => {
  const R = (window.__m4 = { on: false, last: 0, t0: 0, iv: [], long: [], marks: [] });
  const states = () => {
    const C = window.__CTX__, S = C?.regionStreams || {}, o = {};
    for (const k in S) { const st = S[k]; o[k] = `${st.state}${st.state === 'building' ? `:${st.stats.marks.at(-1)?.step ?? '?'}` : ''}`; }
    if (C?.terrain?.malpais) o.malpais = C.terrain.malpais.state;
    return o;
  };
  R.states = states;
  const tick = (t) => {
    if (R.on) {
      if (R.last) {
        const d = t - R.last;
        R.iv.push(d);
        if (d > 33) { const p = window.__CTX__?.player?.position; R.long.push({ t: Math.round(t - R.t0), d: +d.toFixed(1), streams: states(), at: p ? [Math.round(p.x), Math.round(p.y), Math.round(p.z)] : null }); }
      }
      R.last = t;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

/** After play starts: the seam's events and the streams' readiness as marks. */
const listen = () => {
  const C = window.__CTX__, R = window.__m4;
  if (R.listening) return true;
  R.listening = true;
  for (const k of ['region-approach', 'region-depart', 'region-enter', 'region-leave', 'region-streamed']) C.events.on(k, (e) => { R.marks.push({ k, region: e?.region, t: Math.round(performance.now() - R.t0), ms: e?.ms, worstBlockMs: e?.worstBlockMs }); if (R.marks.length > 400) R.marks.shift(); });
  return !!C.regionStreams;
};

/** Carry her along a line at speed (m/s); flight: y from `y0` sinking `sink` m/s, never under `minAgl` over the ground. */
const carry = (L) => new Promise((resolve) => {
  const C = window.__CTX__, p = C.player;
  const H = (x, z) => C.terrain?.getHeight?.(x, z) ?? p.position.y;
  p.flight = L.mode === 'flight' ? 'gliding' : 'none';
  const len = Math.hypot(L.b.x - L.a.x, L.b.z - L.a.z), t0 = performance.now();
  p.camYaw = Math.atan2(-(L.b.x - L.a.x), -(L.b.z - L.a.z));
  if (L.pitch != null) p.camPitch = L.pitch;
  const step = () => {
    const tS = (performance.now() - t0) / 1000, s = Math.min(len, L.speed * tS), k = s / len;
    const x = L.a.x + (L.b.x - L.a.x) * k, z = L.a.z + (L.b.z - L.a.z) * k;
    p.position.x = x; p.position.z = z;
    if (L.mode === 'flight') {
      p.position.y = Math.max(L.y0 - L.sink * tS, Math.max(H(x, z), 0) + L.minAgl);
      p.velocity?.set?.(0, 0, 0); p._prevPos?.copy?.(p.position); p._fallPeak = p.position.y; p.airTime = 0;
    } else { try { p._snapToGround(p.position.y + 2); } catch { p.position.y = H(x, z); p._prevPos?.copy?.(p.position); } }
    if (L.pitch != null) p.camPitch = L.pitch;
    if (s >= len) resolve({ s: Math.round(s), ms: Math.round(performance.now() - t0) }); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

/** Hold her at a point (flight: `y` absolute) for ms. */
const hold = (at, ms) => new Promise((resolve) => {
  const C = window.__CTX__, p = C.player, t0 = performance.now();
  p.flight = at.y != null ? 'gliding' : 'none';
  const step = () => {
    p.position.x = at.x; p.position.z = at.z;
    if (at.y != null) { p.position.y = at.y; p.velocity?.set?.(0, 0, 0); p._prevPos?.copy?.(p.position); p._fallPeak = p.position.y; p.airTime = 0; }
    else { try { p._snapToGround(p.position.y + 2); } catch { /* */ } }
    if (at.yaw != null) p.camYaw = at.yaw;
    if (at.pitch != null) p.camPitch = at.pitch;
    if (performance.now() - t0 >= ms) resolve(true); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

/** GPU work time, back to back with a 1-pixel readback (tools/perf/attrib-page.mjs finishFrame, inlined: the build serves no /tools). */
const gpuHere = async (n) => {
  const E = window.__CTX__.engine, gl = E.renderer.getContext(), px = new Uint8Array(4);
  const sync = () => { E.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  await new Promise((r) => requestAnimationFrame(r));
  const total = [];
  sync();
  for (let i = 0; i < n + 8; i++) { const t0 = performance.now(); E.render(0); sync(); if (i >= 8) total.push(performance.now() - t0); }
  total.sort((a, b) => a - b);
  const info = E.renderer.info.render;
  return { medianMs: +total[Math.floor(total.length / 2)].toFixed(2), p95Ms: +total[Math.floor(total.length * 0.95)].toFixed(2), frames: total.length, calls: info.calls, triangles: info.triangles };
};

const frameStats = (iv, from = 0, to = Infinity) => {
  let t = 0, n = 0, o33 = 0, o50 = 0, max = 0;
  for (const d of iv) { t += d; if (t < from * 1000) continue; if (t > to * 1000) break; n++; if (d > 33) o33++; if (d > 50) o50++; if (d > max) max = d; }
  return { frames: n, over33: o33, over50: o50, maxMs: +max.toFixed(1) };
};

/* ------------------------------------------------------------------ main */
let browser = null, profile = null, slotTaken = false;
const tStart = Date.now();
try {
  if (BUILT) { DIST = buildPrivate({ repo: REPO, port: PORT, skip: args.includes('--skip-build'), log }); report.dist = { dir: DIST, stampAtStart: distStamp(DIST) }; }
  const slot = await takeMachineSlot({ who: `m4 area-I m4-stream ${PORT}`, waitS: 1800, log });
  if (!slot.ok) throw new Error(slot.why);
  slotTaken = slot.held;
  report.slotWaitS = Math.round((Date.now() - tStart) / 1000);
  await serve();
  installProfileCleanup();
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940', '--enable-precise-memory-info',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  page.on('console', (m) => { if ((m.type() === 'error' || /region stream|did not build/.test(m.text())) && report.console.length < 60) report.console.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => { if (report.console.length < 60) report.console.push(`pageerror: ${String(e).slice(0, 300)}`); });
  page.on('response', (r) => { if (report.missing.length < 100 && r.status() >= 400) report.missing.push({ status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, '') }); });
  await page.evaluateOnNewDocument(recorder);
  // the start: hour two's end record moved to T4's top, trade weather, 13:00 (F99's hour)
  const rec = makeRecord({ ...fixture(4), hour: 13.0, weather: 'trade', place: 'NINEWALLS', position: { x: GLIDE.from.x, y: heightAt(GLIDE.from.x, GLIDE.from.z) + 0.05, z: GLIDE.from.z, yaw: 0, pitch: 0, heading: 0 } },
    { kind: 'checkpoint', reason: 'm4-stream', slot: 1, savedAt: Date.now() });
  const URL = `http://127.0.0.1:${PORT}/?regions=m4`;
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
  const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, rec);
  if (!wrote?.ok) throw new Error(`record not written: ${JSON.stringify(wrote)}`);
  await page.goto('about:blank');
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
  await sleep(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
  await sleep(300);
  const cont = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.mn-title-item')].find((x) => /CONTINUE/.test(x.textContent));
    if (!b || b.disabled) return 'no CONTINUE'; b.click();
    const go = document.querySelector('.gs-slot.cont .gs-slot-go'); if (!go) return 'no slot card'; go.click(); return null;
  });
  if (cont) throw new Error(`continue: ${cont}`);
  await page.waitForFunction(() => window.__CTX__?.state === 'playing', { timeout: 90000, polling: 50 });
  await page.waitForFunction(() => !!window.__CTX__?.regionStreams, { timeout: 30000, polling: 100 }).catch(() => null);
  report.streamsInstalled = await page.evaluate(listen);
  if (!report.streamsInstalled) throw new Error('the region streams did not install (?regions=m4)');
  await page.evaluate(() => { window.__m4.t0 = performance.now(); });
  const streams = () => page.evaluate(() => { const S = window.__CTX__.regionStreams, o = {}; for (const k in S) o[k] = { state: S[k].state, stats: { ...S[k].stats, marks: S[k].stats.marks.slice(-12) } }; o.resident = window.__CTX__.engine.regionStatus()?.resident; o.malpais = window.__CTX__.terrain?.malpais?.state ?? null; return o; });
  const until = async (fn, argv, ms, at) => { const t0 = Date.now(); for (;;) { const v = await page.evaluate(fn, argv); if (v || Date.now() - t0 > ms) return { ok: !!v, s: Math.round((Date.now() - t0) / 1000) }; await page.evaluate(hold, at, 500); } };

  /* ---------------- the glide (EN4) */
  if (want('glide')) {
    const G = { from: GLIDE.from, bearingDeg: GLIDE.bearingDeg, speed: GLIDE.speed, seconds: GLIDE.seconds };
    const y0 = heightAt(GLIDE.from.x, GLIDE.from.z) + GLIDE.startAgl;
    const end = glideAt(GLIDE.speed * GLIDE.seconds);
    // F99's lens looks 25 deg DOWN at the canopy (M4-FREEZE §1). The player's camPitch is positive downward (< 0 looks
    // up: src/entities/player.js, tools/frames/stagings/engine.mjs); at -0.25 (c390f91a) the glide's shots and GPU
    // points were of the sky, with no forest in frame
    const yaw = Math.atan2(-(end.x - GLIDE.from.x), -(end.z - GLIDE.from.z)), pitch = (25 * Math.PI) / 180;
    const start = { x: GLIDE.from.x, y: y0, z: GLIDE.from.z, yaw, pitch };
    await page.evaluate(hold, start, 1000);
    G.waitCloudline = await until(() => window.__CTX__.regionStreams.cloudline?.state === 'ready', null, 90000, start);
    G.waitFlankCold = await until(() => window.__CTX__.regionStreams.flank?.state === 'cold', null, 30000, start);
    await page.evaluate(hold, start, 3000);
    G.before = await streams();
    await page.evaluate(() => { const R = window.__m4; R.iv = []; R.long = []; R.last = 0; R.on = true; R.tGlide = Math.round(performance.now() - R.t0); });
    G.carried = await page.evaluate(carry, { mode: 'flight', a: GLIDE.from, b: end, speed: GLIDE.speed, y0, sink: GLIDE.sink, minAgl: GLIDE.minAgl, pitch });
    const R = await page.evaluate(() => { const R = window.__m4; R.on = false; return { iv: R.iv, long: R.long, tGlide: R.tGlide }; });
    G.first30 = frameStats(R.iv, 0, 30);
    G.all = frameStats(R.iv);
    G.long = R.long.map((f) => ({ ...f, t: f.t - R.tGlide }));
    G.after = await streams();
    G.marks = (await page.evaluate(() => window.__m4.marks)).filter((m) => m.t >= R.tGlide - 2000).map((m) => ({ ...m, t: m.t - R.tGlide }));
    // the GPU along the glide, the lens held at each point (10 to 25 s in: over the canopy, its edge, and past it)
    G.gpu = [];
    for (const s of [50, 100, 150, 250]) {
      const p = glideAt(s), y = Math.max(y0 - GLIDE.sink * (s / GLIDE.speed), Math.max(heightAt(p.x, p.z), 0) + GLIDE.minAgl);
      await page.evaluate(hold, { ...p, y, yaw, pitch }, 2500);
      G.gpu.push({ s, ...(await page.evaluate(gpuHere, 60)) });
    }
    const med = G.gpu.map((g) => g.medianMs).sort((a, b) => a - b);
    G.gpuMedianMs = med[Math.floor(med.length / 2)];
    G.gpuWorstMedianMs = med.at(-1);
    for (const [tag, s] of [['F99-glide10', 100], ['F99-glide20', 200]]) {
      const p = glideAt(s), y = Math.max(y0 - GLIDE.sink * (s / GLIDE.speed), Math.max(heightAt(p.x, p.z), 0) + GLIDE.minAgl);
      await page.evaluate(hold, { ...p, y, yaw, pitch }, 2500);
      const f = path.join(OUT, `${tag}.jpg`);
      await page.screenshot({ path: f, type: 'jpeg', quality: 85 }).catch(() => null);
      report.shots.push(path.basename(f));
    }
    G.pass = { framesIn30s: G.first30.frames >= 1782, over33In30s: G.first30.over33 === 0, over50: G.all.over50 === 0, gpu: G.gpuWorstMedianMs <= 14 };
    G.verdict = Object.values(G.pass).every(Boolean) ? 'PASS' : 'FAIL';
    report.glide = G;
    log(`glide: first 30 s ${G.first30.frames} frames, ${G.first30.over33} over 33; 60 s ${G.all.over33} over 33, ${G.all.over50} over 50 (max ${G.all.maxMs}); GPU medians ${G.gpu.map((g) => g.medianMs).join(' / ')} ms; ${G.verdict}`);
    save();
  }

  /* ---------------- the crossings (EN1) */
  const runs = ONLY.length
    ? ONLY.filter((id) => id !== 'glide').map((id) => { const [base, how] = id.split(':'); const c = M4_CROSSINGS.find((x) => x.id === base); return c ? { ...c, runId: id, thread: how === 'thread' } : null; }).filter(Boolean)
    : M4_CROSSINGS.map((c) => ({ ...c, runId: c.id, thread: false }));
  for (const c of runs) {
    const X = { id: c.runId, from: c.from, to: c.to, mode: c.mode, speed: c.speed, prebake: c.thread ? 'thread' : 'worker' };
    try {
      await page.evaluate((t) => { window.__calPrebake = t ? false : undefined; }, c.thread);
      const at = { x: c.a.x, z: c.a.z, yaw: Math.atan2(-(c.b.x - c.a.x), -(c.b.z - c.a.z)), pitch: -0.1 };
      await page.evaluate((a) => { const p = window.__CTX__.player; p.flight = 'none'; p.position.x = a.x; p.position.z = a.z; p._snapToGround?.(p.position.y + 300); }, at);
      await page.evaluate(hold, at, 2000);
      // from cold: the region entered is not resident, the one left is built
      X.settle = await until((cc) => {
        const C = window.__CTX__, S = C.regionStreams, res = C.engine.regionStatus()?.resident ?? [];
        const coldTo = !res.includes(cc.to) && (!S[cc.to] || S[cc.to].state === 'cold') && (cc.to !== 'malpais' || C.terrain?.malpais?.state === 'cold');
        const builtFrom = (!S[cc.from] || S[cc.from].state === 'ready') && (cc.from !== 'malpais' || C.terrain?.malpais?.state === 'ready');
        return coldTo && builtFrom;
      }, c, 90000, at);
      await page.evaluate(hold, at, 1500);
      X.before = await streams();
      await page.evaluate(() => { const R = window.__m4; R.iv = []; R.long = []; R.last = 0; R.on = true; R.tX = Math.round(performance.now() - R.t0); });
      X.carried = await page.evaluate(carry, { mode: c.mode, a: c.a, b: c.b, speed: c.speed });
      await page.evaluate(hold, { x: c.b.x, z: c.b.z }, 5000);
      const R = await page.evaluate(() => { const R = window.__m4; R.on = false; return { iv: R.iv, long: R.long, tX: R.tX, marks: R.marks }; });
      X.frames = frameStats(R.iv);
      X.long = R.long.map((f) => ({ ...f, t: f.t - R.tX }));
      X.marks = R.marks.filter((m) => m.t >= R.tX).map((m) => ({ ...m, t: m.t - R.tX }));
      X.after = await streams();
      X.forestBuild = await page.evaluate(() => { const f = window.__CTX__.regionStreams?.cloudline?.out?.forest?.stats; return f ? { bakeMs: f.bakeMs, buildMs: f.buildMs } : null; });
      X.hp = await page.evaluate(() => ({ hp: Math.round(window.__CTX__.player.health ?? 0), dead: !!document.querySelector('.mn-death.show') }));
      const builtTo = !X.after[c.to] || X.after[c.to].state === 'ready' || c.to === 'malpais';
      X.pass = X.settle.ok && builtTo && !X.hp.dead && X.frames.over50 === 0 && X.frames.over33 <= 1;
      X.verdict = !X.settle.ok ? 'VOID (did not start from cold)' : X.pass ? 'PASS' : 'FAIL';
      log(`${c.runId}: ${X.frames.frames} frames, ${X.frames.over33} over 33, ${X.frames.over50} over 50 (max ${X.frames.maxMs}); ${c.to} ${X.after[c.to]?.state ?? X.after.malpais}; ${X.verdict}`);
    } catch (e) { X.error = String(e?.stack || e).slice(0, 600); X.verdict = 'ERROR'; log(`${c.id} error: ${X.error.slice(0, 200)}`); }
    report.crossings.push(X);
    save();
  }
} catch (e) {
  report.error = String(e?.stack || e).slice(0, 1200);
  log(`error: ${report.error.slice(0, 300)}`);
} finally {
  report.chromeSeconds = Math.round((Date.now() - tStart) / 1000) - (report.slotWaitS ?? 0);
  try { await browser?.close(); } catch { /* */ }
  if (profile) disposeProfile(profile);
  stopServer();
  if (slotTaken) releaseMachineSlot(log);
  const tree1 = treeState(REPO);
  report.treeAtEnd = tree1;
  if (report.dist) report.dist.stampAtEnd = distStamp(report.dist.dir);
  save();
  log(`report: ${path.join(OUT, 'm4-stream.json')} (${report.chromeSeconds} s of Chrome)${TREE0.clean ? '' : ` (tree NOT clean: ${TREE0.changed} tracked files changed)`}`);
}
process.exit(0);
