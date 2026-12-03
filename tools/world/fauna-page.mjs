/**
 * THE FAUNA'S PAGE ROWS (area H; tools/world/fauna-rows.mjs --page). One short Chrome session (under 3 minutes): the game
 * under ?shot, the fauna switched on. At a place in each region: the animals stand, then the live mover is stepped for one
 * game hour (75 s) at 30 steps a second with her jogging at one after another, and every leg and place is judged by the world's own
 * collision (a thin capsule pushed out of solids: the mover's own question is a line). Then an arrow, the loot, the cost
 * on the main thread and a picture of each region's animals as they stood.
 */
import puppeteer from 'puppeteer';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeMachineSlot, releaseMachineSlot } from '../chrome-slot.mjs';
import { RUNS, assertOutsideRepo } from '../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../chrome-profile.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = (...a) => console.log(`[fauna ${new Date().toISOString().slice(11, 19)}]`, ...a);
const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.once('connect', () => { s.destroy(); r(true); }); s.once('error', () => r(false)); });

/** Where she is put (engine x, z), the hour. */
const PLACES = [{ id: 'holds', x: -105, z: 215, hour: 16 }, { id: 'jameo', x: 100, z: 166, hour: 12 }, { id: 'malpais', x: 288, z: 200, hour: 10 }, { id: 'pans-west', x: -405, z: 150, hour: 18.4 }, { id: 'pans-east', x: -110, z: 320, hour: 18.6 }];

/* in the page */
const REGION = async ({ place, seconds }) => {
  const C = window.__CTX__, F = C.fauna, M = F.mover, p = C.player, sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
  C.environment.setTime(place.hour); C.environment.timeFrozen = true; C.state = 'playing';
  p.position.set(place.x, 0, place.z); p.velocity?.set?.(0, 0, 0); p._snapToGround?.();
  C.engine.regionTick?.(p.position.x, p.position.z);
  // the Malpais' rocks and their colliders come with its build: wait for them, and for the walk grid to take them in
  if (place.id === 'malpais') { const MR = C.terrain?.malpais; await Promise.race([MR?.ensure?.(), sleep2(25000)]); await sleep2(2500); }
  F.auto = true;
  // stand them: scans are asked for at once (the game's own asks twice a second)
  for (let k = 0; k < 90; k++) { F._scan(p.position.x, p.position.z); await sleep2(k < 20 ? 120 : 60); if (k > 40 && k % 10 === 0 && !F.loading.size) { const n = F.up.size; F._scan(p.position.x, p.position.z); if (F.up.size === n) break; } }
  F.auto = false;
  const { ensured, V3 } = { ensured: true, V3: C.camera.position.constructor }, q = new V3(), col = C.collision;
  const solid = { filter: (c) => !c.dynamic && c.kind !== 'npc', axis: 'xz', passes: 1 };
  const push = (x, y, z) => { q.set(x, y, z); const r = col.resolveCapsule(q, 0.05, 0.25, solid); return r.hit ? { d: r.depth, kind: r.collider?.kind, id: r.collider?.id } : null; };
  const out = { place: place.id, stood: {}, notStood: M.stats.notStood, legs: 0, legsCrossing: 0, samples: 0, inside: 0, inRing: 0, badPose: 0, steps: 0, inWater: 0, under: 0, worst: [], states: {} };
  // the judge's control: the same push at the middle of every standing solid round here must say 'inside'
  { let n = 0, hit = 0; const miss = {}; for (const c of col.sphereQuery(place.x, p.position.y, place.z, 80, [], null).slice()) { if (!c.blocking || c.dynamic || c.kind === 'npc' || c.type === 'mesh') continue; const x = c.type === 'capsule' ? (c.ax + c.bx) / 2 : c.cx, z = c.type === 'capsule' ? (c.az + c.bz) / 2 : c.cz, y = c.type === 'capsule' ? (c.ay + c.by) / 2 : c.cy; n++; if (push(x, y - 0.125, z)) hit++; else { const q3 = `${c.kind}/${c.type}${c.type === 'box' ? ` ${(c.maxy - c.miny).toFixed(2)} m tall` : ''}`; miss[q3] = (miss[q3] || 0) + 1; } } out.control = { solids: n, said: hit, missed: miss }; out.malpais = C.terrain?.malpais?.state; }
  for (const a of M.list) out.stood[a.species] = (out.stood[a.species] || 0) + 1;
  const { inRing } = await import('/src/world/fauna/spawns.js');
  M.onLeg = (a, ax, ay, az, bx, by, bz) => {
    out.legs++; const L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.ceil(L / 0.3)); let bad = null;
    for (let i = 0; i <= n && !bad; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = a.ground ? C.terrain.getHeight(x, z) : ay + (by - ay) * t; bad = push(x, y + 0.12, z); }
    if (bad && bad.d > 0.02) { out.legsCrossing++; if (out.worst.length < 8) out.worst.push({ leg: a.id, st: a.state, at: [ax, ay, az].map((v) => +v.toFixed(1)), to: [bx, by, bz].map((v) => +v.toFixed(1)), ...bad }); }
  };
  const her = { x: 0, z: 0, quiet: false }, dt = 1 / 30, N = Math.round(seconds / dt);
  const t0 = performance.now(); let stepMs = 0;
  for (let i = 0; i < N; i++) {
    // she jogs (5 m/s) at one animal after another, four seconds each, so they run
    if (i % 120 === 0) { const g = M.list.filter((a) => a.ground && a.sp.moves !== 'ambient'); out.goal = g.length ? g[Math.floor(i / 120) % g.length] : null; if (i === 0) { her.x = place.x; her.z = place.z; } }
    { const g = out.goal, gx = g ? g.x : place.x, gz = g ? g.z : place.z, L = Math.hypot(gx - her.x, gz - her.z); if (L > 0.5) { const k = Math.min(1, (5 * dt) / L); her.x += (gx - her.x) * k; her.z += (gz - her.z) * k; } }
    const s0 = performance.now(); M.step(dt, her); stepMs += performance.now() - s0; out.steps++;
    for (const a of M.list) {
      out.states[`${a.species}:${a.state}`] = (out.states[`${a.species}:${a.state}`] || 0) + 1;
      const d = F.draw.get(a.species), c = d?.clips[a.clip];
      if (!c || !(a.ct >= 0 && a.ct <= 1) || !Number.isFinite(a.x + a.y + a.z + a.heading + a.pitch + a.roll)) out.badPose++;
      if (a.ground && a.sp.moves !== 'ambient' && inRing(a.x, a.z)) out.inRing++;
      if (i % 6) continue;
      out.samples++;
      if (a.sp.moves !== 'ambient') { const h = push(a.x, a.y + 0.12, a.z); if (h && h.d > 0.02) { out.inside++; if (out.worst.length < 8) out.worst.push({ pos: a.id, st: a.state, at: [a.x, a.y, a.z].map((v) => +v.toFixed(1)), ...h }); } }
      if (a.ground && a.sp.moves !== 'ambient' && (C.water?.depthAt?.(a.x, a.z) ?? 0) > 0.05) out.inWater++;
      if (!a.ground && a.state === 'fly' && a.y < C.terrain.getHeight(a.x, a.z) + 0.5) out.under++;
    }
    if (i % 300 === 0) await sleep2(0);
  }
  out.judgedMs = Math.round(performance.now() - t0); out.stepMsMean = +(stepMs / N).toFixed(4); out.animals = M.list.length;
  M.onLeg = null; delete out.goal; out.groundLegs = M.stats.legs; out.scared = M.stats.scared;
  // the whole per-frame cost here, drawn from her lens: 300 updates
  F.auto = true; F.scanT = 1e9; const u = []; for (let i = 0; i < 300; i++) { const s0 = performance.now(); F.update(1 / 60); u.push(performance.now() - s0); } F.auto = false; F.scanT = 0;
  u.sort((a, b) => a - b); out.updateMs = { mean: +(u.reduce((a, b) => a + b, 0) / u.length).toFixed(4), p95: +u[285].toFixed(4), max: +u[299].toFixed(3) };
  const s1 = performance.now(); for (let i = 0; i < 20; i++) F._scan(p.position.x, p.position.z); out.scanMs = +((performance.now() - s1) / 20).toFixed(3);
  // what the instances carry: a row of a clip, never row 0 of no clip
  out.report = F.report();
  return out;
};
const ARROW = async () => {
  const C = window.__CTX__, F = C.fauna, V3 = C.camera.position.constructor, a = F.mover.list.find((q) => q.species === 'rabbit' || q.species === 'giant-lizard');
  if (!a) return { ok: false, why: 'no ground animal' };
  F.auto = true; F.scanT = 1e9; a.state = 'idle'; a.t = 99;
  const from = new V3(a.x + 4, a.y + 1.2, a.z), dir = new V3(a.x, a.y + a.sp.hit.y, a.z).sub(from).normalize();
  const w = C.combat.arrows.fire(from, dir, 30, 'hunter', 1); let killed = -1;
  for (let i = 0; i < 40 && killed < 0; i++) { w.pos.addScaledVector(w.vel, 1 / 60); F.update(1 / 60); if (!a.alive) killed = i; }
  for (let i = 0; i < 80; i++) F.update(1 / 60);
  const entry = a.loot, inv = C.inventory, count = (id) => inv?.count?.(id) ?? inv?.get?.(id) ?? inv?.counts?.[id] ?? null;
  const before = a.sp.drops.map((d) => count(d.id));
  if (entry) C.interactables._fire(entry);
  const after = a.sp.drops.map((d) => count(d.id));
  F.auto = false; F.scanT = 0;
  // a crab cannot be hit
  return { ok: !a.alive && !!entry, species: a.species, killedAtStep: killed, dead: a.dead, clip: a.clip, entry: entry ? { label: entry.label, loot: entry.loot } : null, drops: a.sp.drops, before, after };
};

export async function main() {
  const PORT = guardPort(flag('--port'));
  if (PORT === 5173) throw new Error('port 5173 is the owner preview: never');
  const commit = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(), dirty = execFileSync('git', ['-C', REPO, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim().length > 0;
  const runDir = path.join(RUNS, `${new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '')}-${commit}-${flag('--label', 'fauna')}`);
  assertOutsideRepo(runDir, REPO);
  const out = { commit, cleanTree: !dirty, regions: [], errors: [] };
  let vite = null, browser = null, profile = null;
  const teardown = async () => { try { await browser?.close(); } catch { try { browser?.process()?.kill('SIGKILL'); } catch { /* */ } } browser = null; if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } vite = null; } if (profile) { try { disposeProfile(profile); } catch { /* */ } profile = null; } releaseMachineSlot(log); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, async () => { await teardown(); process.exit(130); });
  let cap = null;
  try {
    if (!(await portOpen(PORT))) { vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, detached: true, stdio: 'ignore' }); for (let i = 0; i < 120 && !(await portOpen(PORT)); i++) await sleep(500); }
    await takeMachineSlot({ who: 'fauna rows', waitS: 7200, log });
    cap = setTimeout(async () => { log('480 s cap'); await teardown(); process.exit(3); }, 480000);
    installProfileCleanup(); profile = profileDir(PORT);
    browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--window-size=1600,940', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'], defaultViewport: { width: 1600, height: 900 } });
    const page = await browser.newPage();
    page.on('pageerror', (e) => out.errors.push(String(e).slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error' || /fauna/i.test(m.text())) out.errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
    await page.goto(`http://127.0.0.1:${PORT}/?shot=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__READY__ === true, { timeout: 180000, polling: 200 });
    out.autoUnderShot = await page.evaluate(() => ({ auto: window.__CTX__.fauna.auto, standing: window.__CTX__.fauna.up.size, files: performance.getEntriesByType('resource').filter((r) => /models\/fauna/.test(r.name)).length }));
    await page.waitForFunction(() => window.__CTX__.nav?.ready, { timeout: 60000, polling: 200 });
    for (const place of PLACES) {
      const r = await page.evaluate(REGION, { place, seconds: 300 });
      out.regions.push(r); log(place.id, JSON.stringify(r.stood), 'legs', r.legs, 'crossing', r.legsCrossing, 'inside', r.inside, 'ms', r.updateMs?.mean);
      if (place.id === 'holds' && !out.arrow) { out.arrow = await page.evaluate(ARROW); log('arrow', JSON.stringify(out.arrow)); }
      await sleep(300); writeFileSync(path.join((mkdirSync(runDir, { recursive: true }), runDir), `${place.id}.png`), await page.screenshot({ type: 'png' }));
      await page.evaluate(() => { const F = window.__CTX__.fauna; for (const [k, a] of F.up) F._drop(k, a); F.empty.clear(); });
    }
  } catch (e) { out.errors.push(String(e?.stack || e).slice(0, 800)); log('failed:', e?.message || e); } finally { clearTimeout(cap); await teardown(); }
  const sum = (k) => out.regions.reduce((n, r) => n + (r[k] || 0), 0), R = out.regions;
  out.rows = [
    { id: 'FA3', what: 'the judge says inside for solids it is put in (control)', value: R.map((r) => `${r.place} ${r.control?.said}/${r.control?.solids}`).join(', '), pass: R.every((r) => r.control && r.control.said >= r.control.solids * 0.9) && R.reduce((n, r) => n + r.control.solids, 0) > 50 },
    { id: 'FA3', what: 'ground legs taken, frights', value: `${R.at(-1)?.groundLegs}, ${R.at(-1)?.scared}`, pass: (R.at(-1)?.groundLegs || 0) > 300 && (R.at(-1)?.scared || 0) > 20 },
    { id: 'FA3', what: 'legs through collision', value: `${sum('legsCrossing')} of ${sum('legs')}`, pass: R.length === PLACES.length && sum('legs') > 100 && sum('legsCrossing') === 0 && sum('inside') === 0 },
    { id: 'FA3', what: 'places inside something solid', value: `${sum('inside')} of ${sum('samples')}`, pass: sum('inside') === 0 },
    { id: 'FA3', what: 'frames with no clip or a broken pose', value: sum('badPose'), pass: sum('badPose') === 0 },
    { id: 'FA3', what: 'frames inside a dwelling ring', value: sum('inRing'), pass: sum('inRing') === 0 },
    { id: 'FA4', what: 'fauna under ?shot: on, standing, files fetched', value: JSON.stringify(out.autoUnderShot), pass: out.autoUnderShot?.auto === false && out.autoUnderShot.standing === 0 && out.autoUnderShot.files === 0 },
    { id: 'FA5', what: 'main thread, worst place (mean ms a frame)', value: Math.max(...R.map((r) => r.updateMs?.mean ?? 9)), pass: R.length > 0 && R.every((r) => r.updateMs.mean <= 0.2) },
    { id: 'FA1', what: 'an arrow brings one down and it can be searched', value: JSON.stringify(out.arrow?.entry ?? out.arrow), pass: !!out.arrow?.ok },
  ];
  mkdirSync(runDir, { recursive: true }); writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(out, null, 1));
  for (const r of out.rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.what}: ${r.value}`);
  for (const e of out.errors.slice(0, 8)) console.log('  error', e);
  console.log(runDir);
  process.exit(out.rows.every((r) => r.pass) && !out.errors.length ? 0 : 1);
}
