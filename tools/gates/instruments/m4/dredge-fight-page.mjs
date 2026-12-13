// M4 build-out 4, area E: THE DREDGE FIGHT ON THE PAGE (brief §8 DR4, DR5 "each finished by input once on the page", DR6,
// DR7; the live kind src/instruments/kinds/dredge/kind.js through the game's own seams). One short Chrome session on this
// tree's Vite (--port, 127.0.0.1, nice -n 10), the machine-wide slot, torn down on every exit path.
//
// The live Dredge is spawned through the machine stack and handed the brain run to F86's moment (stopped at the third
// anchor, loops on the sand). Then, each from a fresh hand-over:
//   - each blow (Coil Sweep, Cutter Drag, Cable Lash): she stands where it is chosen; once STANDING (no input: it must
//     hit her, 'player-damage' from the Dredge) and once she reads the wind-up and ROLLS (the dodge key, ControlLeft,
//     pressed by the keyboard ~0.35 s into the wind-up: it must not)
//   - Haul Taut: she stands in the newest loop and rolls out on the key in the lift: 'haul:survived', 0 damage
//   - the couplings: Reed Arrows fired by the game's own arrows (combat.arrows.fire) at two seals from 7 m: the arrows'
//     own sweep finds the seal, 'coupling:broken' reaches count 2, the rear goes still
//   - the reel: she stands by it; the lance's PRY prompt finds it (the Dredge is down: its reel's drum inert), the PRY
//     takes it: 'pry' { part: 'reel' }
//   - its cost: the live kind's own update (brain, pose, views) timed on every frame (ms main thread)
// Frames from her chase camera at each blow's wind-up and at the haul. Writes <review>/runs/<utc>-<commit>-<label>/.
//   node tools/gates/instruments/m4/dredge-fight-page.mjs --port 5342 [--label dredge-fight-page]
import puppeteer from 'puppeteer';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeMachineSlot, releaseMachineSlot } from '../../../chrome-slot.mjs';
import { RUNS, assertOutsideRepo } from '../../../frames/paths.mjs';
import { guardPort, profileDir, disposeProfile, installProfileCleanup } from '../../../chrome-profile.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[dredge-page ${new Date().toISOString().slice(11, 19)}]`, ...a);
const PORT = guardPort(flag('--port'));
if (PORT === 5173) throw new Error('port 5173 is the owner preview: never');
const LABEL = flag('--label', 'dredge-fight-page');
const commit = (() => { try { return execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { return '?'; } })();
const dirty = (() => { try { return execFileSync('git', ['-C', REPO, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim().length > 0; } catch { return true; } })();
const BUDGET_S = 600;

const portOn = (p, host) => new Promise((r) => { const s = net.connect(p, host); s.once('connect', () => { s.destroy(); r(true); }); s.once('error', () => r(false)); });
const portOpen = async (p) => (await portOn(p, '127.0.0.1')) || (await portOn(p, '::1'));
let vite = null, browser = null, profile = null;
async function teardown() {
  try { await browser?.close(); } catch { try { browser?.process()?.kill('SIGKILL'); } catch { /* */ } }
  browser = null;
  if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } vite = null; }
  if (profile) { try { disposeProfile(profile); } catch { /* */ } profile = null; }
  releaseMachineSlot(log);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, async () => { await teardown(); process.exit(130); });
process.on('exit', () => { releaseMachineSlot(log); if (vite) { try { process.kill(-vite.pid, 'SIGKILL'); } catch { /* */ } } });

const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '');
const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
assertOutsideRepo(runDir, REPO);
const out = { commit, cleanTree: !dirty, tree: REPO, port: PORT, shots: [], console: [], errors: [], blows: {}, haul: null, couplings: null, reel: null, cost: null };

/* ------------------------------------------------------------------ page side (each serialised on its own) */

/** The live Dredge spawned, the event log installed, the update timed. */
const SETUP = async () => {
  const C = window.__CTX__;
  C.state = 'playing';
  const K = await import('/src/instruments/kinds/dredge/kind.js');
  const RU = await import('/src/instruments/kinds/dredge/rules.js');
  const CP = await import('/src/instruments/kinds/dredge/cable.js');
  const MO = await import('/tools/gates/instruments/m4/dredge-moments.mjs');
  const RE = await import('/src/world/island/recipe.js');
  if (!(await K.prepareDredge(C))) return { error: 'the live kind did not load' };
  const m = K.spawnDredge(C, { s: 0 });
  if (!m) return { error: 'the live Dredge did not spawn' };
  const ev = [];
  const on = (n) => C.events.on(n, (e) => ev.push({ n, t: performance.now(), bt: m.brain.t, from: e?.from === m || e?.machine === m, attack: e?.attack ?? null, phase: e?.phase ?? null, amount: e?.amount ?? null, count: e?.count ?? null, part: e?.part ?? null, how: e?.how ?? null, kind: e?.kind ?? null }));
  for (const n of ['player-damage', 'machine-attack-phase', 'haul:survived', 'coupling:broken', 'pry', 'sighted', 'player-dodge', 'dredge:cut']) on(n);
  const cost = [];
  const upd = m.update.bind(m);
  m.update = (dt, t) => { const a = performance.now(); const r = upd(dt, t); cost.push(performance.now() - a); return r; };
  window.__DR = { C, K, RU, CP, MO, RE, m, ev, cost };
  return { ok: true, kind: m.kind, inList: C.machines.list.includes(m), weakPoints: m.weakPoints.length, reel: !!m.reelPart };
};

/** A fresh hand-over of F86's moment; `only` the blow it may choose; her placed for it, facing `face` ('roll' dir). */
const STAGE = async ({ only, struck }) => {
  const { C, m, MO, RU, CP, RE, ev } = window.__DR;
  C.state = 'playing';
  const run = MO.runToMoment('f86', { R: RU, CB: CP, heightAt: RE.heightAt });
  const B = run.brain;
  for (const k of Object.keys(B.cool)) if (only && k !== only) B.cool[k] = 1e9;
  if (struck) B.struckBy();
  m.adoptBrain(B, { hold: true });
  const q = only === 'drag' ? B.pose[0] : only === 'lash' ? B.pose[6] : B.pose[3], sx = Math.sin(q.yaw), cz = Math.cos(q.yaw);
  let her, roll;
  if (only === 'drag') { her = { x: q.x + sx * 2.2, z: q.z + cz * 2.2 }; roll = { x: cz, z: -sx }; }
  else if (only === 'lash') { her = { x: q.x - sx * 6.5 + cz * 1.5, z: q.z - cz * 6.5 - sx * 1.5 }; roll = null; }
  else if (only === 'haul') { const L = CP.LOOPS[CP.LOOPS.length - 1]; let x = 0, z = 0; for (const p of L.points) { x += p.x; z += p.z; } her = { x: x / L.points.length, z: z / L.points.length }; const c = B.pose[3]; roll = { x: her.x - c.x, z: her.z - c.z }; }
  else { her = { x: q.x - cz * 3, z: q.z + sx * 3 }; roll = { x: her.x - q.x, z: her.z - q.z }; }
  const p = C.player;
  p.position.set(her.x, C.terrain.getHeight(her.x, her.z), her.z); p.velocity?.set?.(0, 0, 0); p._snapToGround?.();
  p.health = p.maxHealth ?? 100;
  window.__DR.roll = roll; window.__DR.only = only; window.__DR.n0 = ev.length;
  // her camera looks at the train's middle drum
  const mid = B.pose[3];
  p.heading = Math.atan2(mid.x - her.x, mid.z - her.z);
  p.camYaw = p.heading + Math.PI;
  await new Promise((r) => { let k = 0; const f = () => (++k >= 20 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  m.holdBrain = false;
  return { her, mid: { x: mid.x, z: mid.z } };
};

/** Wait (game running) until the blow's wind-up has run `intoS`; returns the brain's numbers then. */
const UNTIL_WINDUP = (intoS, ms) => new Promise((r) => {
  const { m } = window.__DR, t0 = performance.now();
  let w = null;
  const f = () => {
    const B = m.brain, A = B.attack;
    if (A && (A.id === window.__DR.only || window.__DR.only == null)) { if (w === null) w = B.t; }
    const P = window.__DR.C.player.position;
    let nd = Infinity; for (let i = 0; i < 7; i++) nd = Math.min(nd, Math.hypot(P.x - B.pose[i].x, P.z - B.pose[i].z));
    const her = { x: +P.x.toFixed(2), z: +P.z.toFixed(2), nearestDrumM: +nd.toFixed(2), ctxState: window.__DR.C.state, hp: window.__DR.C.player.health };
    if (w !== null && B.t - w >= intoS) { r({ ok: true, attack: A?.id ?? null, phase: A?.phase ?? null, lamp: B.lamp, t: B.t, her }); return; }
    if (performance.now() - t0 > ms) { r({ ok: false, state: B.state, attack: A?.id ?? null, lamp: B.lamp, decisions: B.decisions.slice(-3), her, stopT: B.stopT, awake: B.awake }); return; }
    requestAnimationFrame(f);
  };
  f();
});

/** Face her roll's way (the roll goes where she faces with no move key held). */
const FACE = () => {
  const { C, m } = window.__DR, p = C.player, B = m.brain;
  let d = window.__DR.roll;
  if (!d && B.attack?.aim) { const r = B.pose[6], ax = B.attack.aim.x - r.x, az = B.attack.aim.z - r.z; d = { x: -az, z: ax }; }
  if (d) p.heading = Math.atan2(d.x, d.z);
  return { heading: +p.heading.toFixed(3) };
};

/** Run until the blow is over (its recovery) or `ms`; what reached her. */
const SETTLE = (ms) => new Promise((r) => {
  const { m, ev, C } = window.__DR, t0 = performance.now();
  const f = () => {
    const B = m.brain;
    if ((B.state === 'recover' && performance.now() - t0 > 400) || performance.now() - t0 > ms) {
      const mine = ev.slice(window.__DR.n0);
      r({ state: B.state, hits: mine.filter((e) => e.n === 'player-damage' && e.from).map((e) => ({ attack: e.attack, amount: e.amount })), hp: C.player.health,
        phases: mine.filter((e) => e.n === 'machine-attack-phase').map((e) => `${e.attack}:${e.phase}`), dodged: mine.filter((e) => e.n === 'player-dodge').length,
        survived: mine.filter((e) => e.n === 'haul:survived').map((e) => e.how), stats: { ...m.fight } });
      m.holdBrain = true;
      return;
    }
    C.player.health = Math.max(C.player.health, 40);
    requestAnimationFrame(f);
  };
  f();
});

/** Two seals broken by the game's own arrows from 7 m (the Reed Arrow). */
const COUPLINGS = async () => {
  const { C, m, ev } = window.__DR, B = m.brain, p = C.player;
  const n0 = ev.length, shots = [];
  m.holdBrain = false;
  B.cool.haul = B.cool.coil = B.cool.drag = B.cool.lash = 1e9;     // a quiet target: the arrows' own path is what is read
  for (const k of [3, 4]) {
    for (let i = 0; i < 3 && !B.couplings[k].broken; i++) {
      const w = m._seals[k].obj; m.art.root.updateMatrixWorld(true);
      const s = w.getWorldPosition(new (C.camera.position.constructor)());
      const q = B.pose[k], side = { x: Math.cos(q.yaw), z: -Math.sin(q.yaw) };
      const o = { x: s.x + side.x * 7, z: s.z + side.z * 7 };
      p.position.set(o.x, C.terrain.getHeight(o.x, o.z), o.z); p.velocity?.set?.(0, 0, 0);
      const from = new (C.camera.position.constructor)(o.x, p.position.y + 1.45, o.z);
      const dir = s.clone().add(new (C.camera.position.constructor)(0, 0.04, 0)).sub(from).normalize();
      const hullHit = C.hitHulls?.raycast?.({ origin: from, direction: dir }, { far: 12, exact: true });
      shots.push({ k, ray: hullHit ? { machine: hullHit.machine === m, name: hullHit.name, d: +hullHit.distance.toFixed(2) } : null });
      C.combat.arrows.fire(from, dir, 62, 'hunter', 1);
      await new Promise((r) => { let n = 0; const f = () => (++n >= 30 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    }
  }
  await new Promise((r) => setTimeout(r, 1500));
  const mine = ev.slice(n0);
  const set = C.hitHulls?.sets?.get?.(m) || C.hitHulls?.build?.(m);
  const H = set?.hulls || [];
  const diag = { hulls: H.length, first: H.slice(0, 3).map((h) => [h.wax, h.way, h.waz, h.wr].map((v) => +(+v).toFixed(2))), pos: [m.position.x, m.position.y, m.position.z].map((v) => +v.toFixed(2)),
    seal3: (() => { const v = m._seals[3].obj.getWorldPosition(new (C.camera.position.constructor)()); return [v.x, v.y, v.z].map((x) => +x.toFixed(2)); })(), artW: m.art.root.matrixWorld.elements.slice(12, 15).map((v) => +v.toFixed(2)), height: m.height, size: m.size && [m.size.x, m.size.y, m.size.z] };
  return { diag, shots, broken: B.couplings.map((c) => c.broken), counts: mine.filter((e) => e.n === 'coupling:broken').map((e) => e.count), sealHits: m.fight.arrowsOnSeals,
    inert: Array.from({ length: 7 }, (_, i) => B.inert(i)), down: m._toppleT >= 0 };
};

/** She stands by the reel: the PRY prompt and the PRY. */
const REEL = async () => {
  const { C, m, ev, RU } = window.__DR, B = m.brain, p = C.player;
  let fallback = false;
  if (!B.inert(6)) { fallback = true; B.hitCoupling(4, 1e9); await new Promise((res) => setTimeout(res, 1500)); }
  const n0 = ev.length;
  const r = m.reelPart.mesh.getWorldPosition(new (C.camera.position.constructor)());
  const q = B.pose[6], side = { x: Math.cos(q.yaw), z: -Math.sin(q.yaw) };
  const at = { x: r.x + side.x * 1.6, z: r.z + side.z * 1.6 };
  p.position.set(at.x, C.terrain.getHeight(at.x, at.z), at.z); p.velocity?.set?.(0, 0, 0);
  p.heading = Math.atan2(r.x - at.x, r.z - at.z);
  await new Promise((res) => { let n = 0; const f = () => (++n >= 20 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const M = C.combat.melee;
  const prompt = M.pryTarget ? { machine: M.pryTarget.machine === m, part: M.pryTarget.part?.name } : null;
  const started = prompt ? M.pry() : null;
  await new Promise((res) => setTimeout(res, 2500));
  const mine = ev.slice(n0);
  return { fallback, down: m._toppleT >= 0, prompt, started: !!started, pry: mine.filter((e) => e.n === 'pry').map((e) => e.part), reel: B.reel, attached: m.reelPart.attached, decisionsAfter: null };
};

const COST = () => {
  const { cost } = window.__DR, s = [...cost].sort((a, b) => a - b), q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))];
  return { frames: s.length, p50: +q(0.5).toFixed(3), p95: +q(0.95).toFixed(3), max: +s[s.length - 1].toFixed(3) };
};

/* ------------------------------------------------------------------ Node side */

async function shot(page, name, note) {
  writeFileSync(path.join(runDir, `${name}.png`), await page.screenshot({ type: 'png' }));
  out.shots.push({ name, note });
  log(`shot ${name}`);
}

async function main() {
  mkdirSync(runDir, { recursive: true });
  installProfileCleanup();
  const slot = await takeMachineSlot({ who: 'dredge', log });
  if (!slot.ok) throw new Error(`no Chrome slot: ${slot.why ?? 'timed out'}`);
  const t0 = Date.now();
  if (await portOpen(PORT)) throw new Error(`port ${PORT} is busy`);
  vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
  for (let i = 0; i < 120 && !(await portOpen(PORT)); i++) await sleep(500);
  profile = profileDir(PORT);
  browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1280,760'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') out.console.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => out.errors.push(String(e).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${PORT}/?shot=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__READY__ === true', { timeout: 240000, polling: 500 });
  await sleep(4000);
  out.setup = await page.evaluate(SETUP);
  log('setup', JSON.stringify(out.setup));
  if (out.setup?.error) throw new Error(out.setup.error);
  for (const id of ['coil', 'drag', 'lash']) {
    if ((Date.now() - t0) / 1000 > BUDGET_S) break;
    const row = {};
    for (const mode of ['stand', 'roll']) {
      row[mode] = { stage: await page.evaluate(STAGE, { only: id, struck: id === 'lash' }) };
      const w = await page.evaluate(UNTIL_WINDUP, mode === 'roll' ? 0.3 : 0.25, 15000);
      row[mode].windup = w;
      if (!w.ok) { row[mode].why = 'no wind-up'; continue; }
      if (mode === 'stand') await shot(page, `windup-${id}`, `her camera: the ${id}'s wind-up (lamp ${w.lamp})`);
      if (mode === 'roll') { row[mode].face = await page.evaluate(FACE); await page.keyboard.press('ControlLeft'); }
      row[mode].after = await page.evaluate(SETTLE, 4000);
    }
    out.blows[id] = row;
    log(id, JSON.stringify({ stand: row.stand.after?.hits, roll: row.roll.after?.hits, dodged: row.roll.after?.dodged }));
  }
  // Haul Taut: in the newest loop; roll out in the lift
  out.haul = { stage: await page.evaluate(STAGE, { only: 'haul' }) };
  const hw = await page.evaluate(UNTIL_WINDUP, 0.55, 15000);
  out.haul.windup = hw;
  if (hw.ok) { await shot(page, 'haul-lift', `her camera: Haul Taut 0.55 s into the lift (lamp ${hw.lamp})`); out.haul.face = await page.evaluate(FACE); await page.keyboard.press('ControlLeft'); out.haul.after = await page.evaluate(SETTLE, 4000); }
  log('haul', JSON.stringify(out.haul.after));
  out.couplings = await page.evaluate(COUPLINGS);
  log('couplings', JSON.stringify(out.couplings));
  await sleep(1200);
  out.reel = await page.evaluate(REEL);
  log('reel', JSON.stringify(out.reel));
  out.cost = await page.evaluate(COST);
  out.seconds = Math.round((Date.now() - t0) / 1000);
  const B = out.blows;
  out.pass = {
    DR5: ['coil', 'drag', 'lash'].every((id) => B[id]?.stand?.after?.hits?.some((h) => h.attack === id) && B[id]?.roll?.after && !B[id].roll.after.hits.length),
    DR4: !!out.haul?.after && !out.haul.after.hits.length && out.haul.after.survived.length > 0,
    DR6: (out.couplings?.counts || []).includes(2),
    DR7: (out.reel?.pry || []).includes('reel') && out.reel.reel === false,
  };
}

try { await main(); } catch (e) { out.errors.push(String(e?.stack || e).slice(0, 600)); log('error', e?.message || e); }
finally {
  try { mkdirSync(runDir, { recursive: true }); writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(out, null, 1)); } catch { /* */ }
  await teardown();
  log(`run dir ${runDir}`);
  log('pass', JSON.stringify(out.pass ?? null));
}
