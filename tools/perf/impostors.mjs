/**
 * M3.11 (area F): THE IMPOSTOR SLOPE AND THE TIERS, one Chrome session (EF8, EF9).
 *
 *   node tools/perf/impostors.mjs --port 5291 --out <dir outside the repo> [--serve] [--no-slope] [--tiers]
 *        [--tier-frames F57,F51] [--tier-list high,medium,low] [--bands 90-100,140-150] [--tier-split] [--slot-wait 3600]
 *
 * EF8, the slope (tools/perf/impostors/slope.html, lane frame F68, not in the game):
 *   - the atlas: format, bytes with mips (bar <= 6 MB)
 *   - stills: F68 (the slope from a rise 25 m over the valley, golden hour), F68-foot (the dolly's start, eye 1.7 m),
 *     F68-mid (5 s up the dolly), F68-air (60 m up), F68-mesh (F68's lens
 *     with every tree as mesh, to compare the far trees by eye)
 *   - the frame at the bar's size (2000 x 1125): 120 frames back to back, each followed by a 1-pixel readback (M0.8's
 *     method; vsync and the frame-rate limit are off) at each lens, two rounds; paired: trees off against the forest,
 *     and the forest against every tree as mesh (what the impostors save)
 *   - the pop: the 10 s dolly at 60 steps a second; every tree that crosses an edge of the cross-fade band, drawn
 *     alone as mesh and as impostor from that step's camera, outlines compared (bar: no pop over 3 px)
 * EF9, the tiers (--tiers): the game booted once per tier (`/?shot=1&q=<tier>`), each tier staged at F57 (the Kiln
 * Yards) and F51 (in flight, 57 m over the Pans): boot errors, the game's system errors, the frame (attrib-page.mjs
 * finishFrame: render + 1-pixel readback, back to back), a still. Bar: medium and low boot clean and are no slower
 * than high.
 * Takes the machine guard and Chrome slot 1 itself (tools/chrome-slot.mjs); with --serve runs Vite on --port
 * (127.0.0.1, nice -n 10) and stops it at the end.
 */
import puppeteer from 'puppeteer';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../chrome-profile.mjs';
import { takeMachineSlot, releaseMachineSlot, machineMemory } from '../chrome-slot.mjs';
import { assertOutsideRepo } from '../frames/paths.mjs';
import { stageFrame, unstageFrame } from '../frames/page.mjs';
import { loadFrameSet } from '../frames/frameset.mjs';
import { loadLanes, mergeFrames, installStagings } from '../frames/stagings/index.mjs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(k);
const PORT = guardPort(flag('--port'));
const OUT = flag('--out');
if (!OUT) { console.error('impostors: --out <dir> is required (outside the repo)'); process.exit(2); }
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
assertOutsideRepo(OUT, REPO);
mkdirSync(OUT, { recursive: true });
const SLOPE = !has('--no-slope');
const TIERS = has('--tiers');
const TIER_FRAMES = flag('--tier-frames', 'F57,F51').split(',').map((s) => s.trim()).filter(Boolean);
const BANDS = flag('--bands', '120-130').split(',').map((b) => b.split('-').map(Number)).filter((b) => b.length === 2 && b.every(Number.isFinite));
const TIER_SPLIT = has('--tier-split');
const TIER_LIST = flag('--tier-list', 'high,medium,low').split(',').map((s) => s.trim()).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return null; } };
const log = (...a) => console.log(`[impostors ${new Date().toISOString().slice(11, 19)}]`, ...a);
const run = { tool: 'tools/perf/impostors.mjs', commit: git('rev-parse', '--short', 'HEAD'), dirty: (git('status', '--porcelain', '--untracked-files=no') || '').split('\n').filter(Boolean),
  tree: REPO, port: PORT, viewport: { width: 1600, height: 900, dpr: 1.25 }, startedAt: new Date().toISOString(), console: [], slope: null, tiers: null };
const save = () => writeFileSync(path.join(OUT, 'impostors.json'), JSON.stringify(run, null, 1));

installProfileCleanup();
let server = null;
const stopServer = () => { if (!server) return; try { process.kill(-server.pid, 'SIGTERM'); } catch { /* */ } server = null; };
process.on('exit', stopServer);
if (has('--serve')) {
  server = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  let up = false;
  for (let i = 0; i < 240 && !up; i++) { try { up = (await fetch(`http://127.0.0.1:${PORT}/`)).ok; } catch { /* */ } if (!up) await sleep(500); }
  if (!up) { stopServer(); console.error(`impostors: the dev server did not answer on ${PORT}`); process.exit(3); }
}
const slot = await takeMachineSlot({ who: `impostors ${PORT}`, waitS: Number(flag('--slot-wait', 3600)) });
if (!slot.ok) { stopServer(); console.error(`impostors: no Chrome slot (${slot.why})`); process.exit(4); }
const tChrome = Date.now();
run.slot = { waitedS: slot.waitedS, memory: machineMemory() };
const launchArgs = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940', '--disable-gpu-vsync', '--disable-frame-rate-limit'];
let browser = null, profile = null, current = 'boot';
async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
  await page.evaluateOnNewDocument(() => {   // a dead HMR socket: a file saved elsewhere in the shared tree must not reload the page
    const Real = window.WebSocket;
    function Dead() { const t = new EventTarget(); t.readyState = 1; t.protocol = 'vite-hmr'; t.send = () => {}; t.close = () => { t.readyState = 3; };
      setTimeout(() => { const ev = new Event('open'); t.dispatchEvent(ev); if (typeof t.onopen === 'function') t.onopen(ev); }, 0); return t; }
    window.WebSocket = function (url, protocols) { const p = Array.isArray(protocols) ? protocols[0] : protocols;
      if (p === 'vite-hmr' || (typeof url === 'string' && url.includes('vite'))) return Dead(); return new Real(url, protocols); };
    window.WebSocket.prototype = Real.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  });
  page.on('console', (m) => { if (m.type() === 'error') run.console.push({ at: current, text: m.text().slice(0, 400) }); });
  page.on('pageerror', (e) => run.console.push({ at: current, text: 'pageerror: ' + String(e).slice(0, 400) }));
  return page;
}
const errorsAt = (k) => run.console.filter((c) => c.at.startsWith(k)).length;

try {
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: launchArgs });
  run.chrome = await browser.version();

  if (SLOPE) {
    current = 'slope';
    const page = await newPage();
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${PORT}/tools/perf/impostors/slope.html?shot=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction('window.__IMP__ && (window.__IMP__.ready || window.__IMP__.error)', { timeout: 240000, polling: 500 });
    const err = await page.evaluate(() => window.__IMP__.error);
    if (err) throw new Error(`slope page: ${err}`);
    const S = run.slope = { bootS: Math.round((Date.now() - t0) / 1000), info: await page.evaluate(() => window.__IMP__.info), frames: {}, perf: {}, paired: {}, pop: null };
    log(`slope ready in ${S.bootS} s: atlas ${S.info.atlas.format} ${S.info.atlas.totalBytes} B, bake ${S.info.bakeMs} ms, ${S.info.trees} trees, ${S.info.trisPerTree} tris a tree, GPU ${S.info.gpu}`);
    await sleep(1500);
    for (const [id, lens, mode] of [['F68', 'view', 'lod'], ['F68-foot', 'foot', 'lod'], ['F68-mid', 'mid', 'lod'], ['F68-air', 'air', 'lod'], ['F68-mesh', 'view', 'mesh']]) {
      current = `slope ${id}`;
      S.frames[id] = await page.evaluate((l, m) => { window.__IMP__.setMode(m); window.__IMP__.lens(l); return window.__IMP__.frame(); }, lens, mode);
      await sleep(800);
      await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    }
    await page.evaluate(() => { window.__IMP__.setMode('lod'); window.__IMP__.hold = true; });
    for (const lens of ['view', 'foot', 'mid', 'air']) {
      current = `slope perf ${lens}`;
      S.perf[lens] = await page.evaluate((l) => { window.__IMP__.lens(l); window.__IMP__.finish(30); return [window.__IMP__.finish(120), window.__IMP__.finish(120)]; }, lens);
      log(`slope ${lens}: ${S.perf[lens].map((r) => `median ${r.medianMs} p95 ${r.p95Ms} (submit ${r.submitMs}, forest ${r.forestUpdateMs})`).join(' | ')}; ${JSON.stringify(S.perf[lens][0].stats)}, ${S.perf[lens][0].triangles} tris, ${S.perf[lens][0].calls} draws`);
      save();
    }
    current = 'slope paired';
    S.paired.treesOff = await page.evaluate(() => { window.__IMP__.lens('view'); return window.__IMP__.paired('off', 'lod'); });
    S.paired.allMesh = await page.evaluate(() => { window.__IMP__.lens('view'); return window.__IMP__.paired('lod', 'mesh', 16, 4); });
    S.paired.treesOffAir = await page.evaluate(() => { window.__IMP__.lens('air'); return window.__IMP__.paired('off', 'lod'); });
    log(`slope paired: forest over none ${S.paired.treesOff.deltaMs} ms (view), ${S.paired.treesOffAir.deltaMs} ms (air); every tree as mesh over the forest ${S.paired.allMesh.deltaMs} ms`);
    save();
    // the other bands first (their pop and their frame), the page's own band last (its stills and worst pairs)
    S.bands = [];
    for (const [n, f] of BANDS.slice(1)) {
      current = `slope band ${n}-${f}`;
      const r = await page.evaluate((n, f) => { const I = window.__IMP__; I.setBand(n, f);
        const p = I.popScan({ seconds: 10, hz: 60 }); I.lens('foot'); I.finish(20); const fr = I.finish(120); I.lens('mid'); const fm = I.finish(120);
        return { near: n, far: f, pop: { ...p, list: undefined }, foot: fr, mid: fm }; }, n, f);
      S.bands.push(r);
      log(`band ${n}-${f}: pop max Hausdorff ${r.pop.max.hausdorffPx} (floor max ${r.pop.floor?.maxHausdorffPx}), max p95 ${r.pop.max.p95Px} (floor ${r.pop.floor?.maxP95Px}), p95 <= 3 on ${r.pop.p95Within3}; frame foot ${r.foot.medianMs}/${r.foot.p95Ms}, mid ${r.mid.medianMs}/${r.mid.p95Ms} (${JSON.stringify(r.mid.stats)})`);
      save();
    }
    current = 'slope pop';
    const tp = Date.now();
    const pop = await page.evaluate((b) => { window.__IMP__.setBand(b[0], b[1]); return window.__IMP__.popScan({ seconds: 10, hz: 60 }); }, BANDS[0]);
    pop.seconds = Math.round((Date.now() - tp) / 1000);
    const worst = pop.list.filter((e) => e.onScreen).sort((a, b) => b.hausdorffPx - a.hausdorffPx).slice(0, 3);
    S.pop = { ...pop, list: undefined, worst };
    writeFileSync(path.join(OUT, 'pop-events.json'), JSON.stringify(pop.list, null, 1));
    log(`pop floor (mesh against itself one step earlier): ${JSON.stringify(pop.floor)}; p95 <= 3 px on ${pop.p95Within3} of crossings`);
    log(`pop: ${pop.events} crossings (${pop.onScreen} whole on screen) in ${pop.seconds} s; max Hausdorff ${pop.max.hausdorffPx} px, max p99 ${pop.max.p99Px}, max p95 ${pop.max.p95Px}, median Hausdorff ${pop.median.hausdorffPx}, min IoU ${pop.minIoU}`);
    // the worst crossings, mesh beside impostor, for a look
    for (const [k, e] of worst.entries()) {
      const urls = await page.evaluate((ev) => { const I = window.__IMP__; I.dolly(ev.t); return I.pair(ev.tree); }, e);
      if (!urls) continue;
      for (const [j, u] of urls.entries()) writeFileSync(path.join(OUT, `pop-worst${k + 1}-${j ? 'impostor' : 'mesh'}.png`), Buffer.from(u.split(',')[1], 'base64'));
    }
    S.consoleErrors = errorsAt('slope');
    save();
    await page.close();
  }

  if (TIERS) {
    const LANES = await loadLanes();
    if (LANES.errors.length) throw new Error(`stagings: ${LANES.errors.join('; ')}`);
    const set = mergeFrames(loadFrameSet(), LANES, { only: new Set(TIER_FRAMES) });
    run.tiers = { frames: TIER_FRAMES, rows: [] };
    for (const tier of TIER_LIST) {
      current = `tier ${tier} boot`;
      const page = await newPage();
      const t0 = Date.now();
      const row = { tier, frames: {} };
      run.tiers.rows.push(row);
      try {
        await page.goto(`http://127.0.0.1:${PORT}/?shot=1&q=${tier}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
        await page.waitForFunction('window.__READY__ === true', { timeout: 300000, polling: 500 });
        row.bootS = Math.round((Date.now() - t0) / 1000);
        await sleep(6000);
        row.engine = await page.evaluate(() => { const E = window.__CTX__.engine; return { quality: E.quality, dprCap: E.tier.dprCap, pixelRatio: E.renderer.getPixelRatio(), size: [E.renderer.domElement.width, E.renderer.domElement.height], gtao: E.tier.gtao, shadowType: E.tier.shadowType }; });
        row.bootErrors = errorsAt(`tier ${tier} boot`);
        if (Object.keys(LANES.hooks).length) await installStagings(page, LANES);
        for (const id of TIER_FRAMES) {
          current = `tier ${tier} ${id}`;
          const f = set.frames.find((x) => x.id === id);
          if (!f) { row.frames[id] = { error: 'no such frame' }; continue; }
          try {
            const staged = await page.evaluate(stageFrame, f, { settleMs: 2600 });
            await page.screenshot({ path: path.join(OUT, `tier-${tier}-${id}.png`) });
            const a = await page.evaluate(async (doSplit) => {
              const M = await import('/tools/perf/attrib-page.mjs');
              const E = window.__CTX__.engine;
              await M.finishFrame(E, 20);
              const r1 = await M.finishFrame(E, 60), r2 = await M.finishFrame(E, 60);
              const sp = doSplit ? await M.split(E, window.__CTX__.scene, { n: 24, rounds: 2 }) : null;
              return { rounds: [r1, r2], split: sp ? { fullChainMs: sp.fullChainMs, rows: sp.rows, counts: sp.counts } : null, info: { calls: E.renderer.info.render.calls, triangles: E.renderer.info.render.triangles } };
            }, TIER_SPLIT);
            const sys = await page.evaluate(() => (window.__CTX__.game?.systemErrors || []).map((e) => `${e.name}: ${e.message}`.slice(0, 200)));
            row.frames[id] = { standIns: staged.standIns, ...a, systemErrors: sys };
            await page.evaluate(unstageFrame);
            log(`tier ${tier} ${id}: ${a.rounds.map((r) => `median ${r.medianMs} p95 ${r.p95Ms}`).join(' | ')}; ${a.info.calls} draws, ${a.info.triangles} tris; system errors ${sys.length}${a.split ? `; split ${JSON.stringify(a.split.rows)}` : ''}`);
          } catch (e) {
            row.frames[id] = { error: String(e?.message || e).slice(0, 400) };
            log(`tier ${tier} ${id} FAILED: ${row.frames[id].error}`);
          }
          save();
        }
      } catch (e) {
        row.error = String(e?.message || e).slice(0, 400);
        log(`tier ${tier} FAILED: ${row.error}`);
      }
      row.consoleErrors = errorsAt(`tier ${tier}`);
      save();
      await page.close();
    }
  }
} catch (e) {
  run.error = String(e?.stack || e).slice(0, 1200);
  log(`FAILED at ${current}: ${run.error}`);
} finally {
  try { await browser?.close(); } catch { try { browser?.process()?.kill('SIGKILL'); } catch { /* */ } }
  if (profile) { try { disposeProfile(profile); } catch { /* */ } }
  releaseMachineSlot();
  stopServer();
  run.chromeMinutes = Math.round((Date.now() - tChrome) / 6000) / 10;
  run.endedAt = new Date().toISOString();
  save();
  log(`wrote ${path.join(OUT, 'impostors.json')}; Chrome ${run.chromeMinutes} min; ${run.console.length} console errors`);
}
