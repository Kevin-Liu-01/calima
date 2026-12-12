/**
 * M4 w20 (R-M4-73): the stowed kit's cloth check per frame on hour two's leg 4 walk, in Node (no browser).
 *
 *   node tools/gates/rung4/kitclear-walk.mjs [--root <tree>] [--secs 11.8] [--steps 1] [--bar 2] [--json out.json]
 *
 * Leg 4 ("A Line Over the Glass") walks from the first hour's end to the Ninewalls Brazier with W and Shift held: she
 * sprints in rung 2 (the fixture's loadout wears pan-2; --rung n) over the Malpais from about (107, 157) to (56, 218), sim 18.7-30.5 s.
 * On the page from e7431982 `HeroStowKit.clearCloth` took 22-39 ms in that stretch (88 frames over 50 ms; wave 19's
 * bisect, leg 4 alone). Here the same: rung 2 at a sprint along that line, her feet on the island's own ground
 * (src/world/island/recipe.js heightAt, as the hour-two fixtures read it), the trade wind, 1/60 s steps (--steps n: n
 * steps a drawn frame, as main.js splits a long frame). Timed (this thread's CPU time): KitClear.update (the whole check) on every step, and its
 * legs pass (_legsOnFeet) and its looks (_nearest) inside it. Exit 1 if the worst step is over --bar ms (default 2).
 *
 * Also graded: no NaN in the kit (a piece's push, the lance's carry; or KitClear's own backstop counting one, info.nan).
 * --root: import the game and the bench from another tree (a clean detached worktree of an older commit), this file
 * staying where it is, so that tree stays clean.
 * Node's milliseconds are not the page's (the page's are 2-4x), but a step that costs 10x here costs 10x there.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ROOT = path.resolve(flag('--root', HERE));
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
globalThis.__CALIMA_CLOTH = 2;
// (the page's steps: uneven, a half step now and then (the bench's --jitter, read from the command line when the bench
//  loads). Default --jitter 0.5 --jitter-seed 1: the pattern on which e7431982 put a NaN into the stowed bow's push at
//  x 91, z 176 (kitShell.js's no-area triangles) and the check then cost 7.1 ms a step on the median, against 1.4)
if (!args.includes('--jitter')) process.argv.push('--jitter', '0.5');
if (!args.includes('--jitter-seed')) process.argv.push('--jitter-seed', '1');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const { makeBench, step, reset, SPEEDS } = await imp('tools/gates/hero-sweep/bench.mjs');
const { THREE } = await imp('tools/gates/hero-sweep/load.mjs');
const { KitClear, KIT_CLEAR } = await imp('src/hero/kitClear.js');
const { heightAt } = await imp('src/world/island/recipe.js');
// (M4 w23: --no-warm turns kitShell.js SHELL.WARM off, to read the shell's first live frame cold)
if (args.includes('--no-warm')) { const { SHELL } = await imp('src/hero/kitShell.js'); SHELL.WARM = false; }
// (the check's own thread CPU time, ms: a busy machine's other work is not counted; wall time with --wall)
const now = args.includes('--wall') || !process.threadCpuUsage ? () => Number(process.hrtime.bigint()) / 1e6 : () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000; };

const SECS = +flag('--secs', 11.8), PER = Math.max(1, +flag('--steps', 1)), BAR = +flag('--bar', 2);
const FROM = { x: +flag('--x0', 107), z: +flag('--z0', 157) }, TO = { x: +flag('--x1', 56), z: +flag('--z1', 218) };
const RUNG = +flag('--rung', 2);
const R = await makeBench({ melee: true });
// (the fixture's outfit: leg 4 starts from the first hour's end, loadout wear 'pan-2', rung 2)
if (RUNG > 1) {
  const { loadDressed } = await imp('tools/gates/hero-sweep/load.mjs');
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models[`armorPan${RUNG}`] = A.parts.heroOutfitPan1;
  R.hero.outfit.equip(`armorPan${RUNG}`); R.hero.loadout.armorId = `pan-${RUNG}`;
}
// her feet on the island's ground (the bench's is flat at 0): the animator's conform and the kit's ground reads
const nrm = (x, z, out) => { const e = 0.25, hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e); return (out || new THREE.Vector3()).set(-hx / (2 * e), 1, -hz / (2 * e)).normalize(); };
R.ctx.terrain = { getHeight: (x, z) => heightAt(x, z), getNormal: nrm };
// (Oro's kit, as the fixture's save carries it: areas.kit gaff, windwall, pots. The stowed gaff hangs from the back of her
//  belt at her right rear, and its prop capsule pushes her clothes (orokit.js setPropCap); --no-oro leaves it off)
if (!args.includes('--no-oro') && R.hero.oro) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
  const { readFileSync } = await import('node:fs');
  await MeshoptDecoder.ready;
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const b = readFileSync(path.join(ROOT, 'public/models/armory/kit-oro.glb'));
  const g = await new Promise((res, rej) => ld.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', res, rej));
  R.hero.oro.entry = { root: g.scene };
  R.hero.oro.owned = { gaff: true, windwall: true, pots: 3 };
  R.hero.oro.attach(); R.hero.oro._apply();
}
console.log = quiet;

// the timers: the whole check, its legs pass and its looks
const T = { upd: 0, legs: 0, look: 0, looks: 0, off: 0 };
const wrap = (name, key, n = null) => { const f = KitClear.prototype[name]; if (!f) return; KitClear.prototype[name] = function (...a) { const t0 = now(); try { return f.apply(this, a); } finally { T[key] += now() - t0; if (n) T[n]++; } }; };
wrap('update', 'upd'); wrap('_legsOnFeet', 'legs'); wrap('_nearest', 'look', 'looks'); wrap('_offLegs', 'off');
/* (M4 w23 kit lane, R-M4-82 probe) --split: each step's update split by the passes it calls itself (inclusive time of
 *  every KitClear and KitShell method called straight from update, nothing deeper: a counter of depth, no timer below
 *  depth 2), and the garbage collector's pauses (perf_hooks 'gc' entries) that fall inside a step's update. Printed for
 *  the --split-top worst steps (default 5) as SPLIT lines; the timed numbers above are read with it off */
const SPLIT = args.includes('--split'), SP = {}, GCS = [], UPW = [];
if (SPLIT) {
  const { PerformanceObserver, performance } = await import('node:perf_hooks');
  new PerformanceObserver((l) => { for (const e of l.getEntries()) GCS.push([e.startTime, e.duration, e.detail?.kind ?? e.kind]); }).observe({ entryTypes: ['gc'] });
  const { KitShell } = await imp('src/hero/kitShell.js').catch(() => ({}));
  let depth = 0;
  const uw = KitClear.prototype.update;
  KitClear.prototype.update = function (...a) { const w0 = performance.now(); depth = 1; try { return uw.apply(this, a); } finally { depth = 0; UPW.push([w0, performance.now()]); } };
  for (const [Cls, tag] of [[KitClear, ''], [KitShell, 'shell.']]) {
    if (!Cls) continue;
    for (const k of Object.getOwnPropertyNames(Cls.prototype)) {
      if (k === 'constructor' || k === 'update' || typeof Cls.prototype[k] !== 'function') continue;
      const f = Cls.prototype[k], key = tag + k;
      Cls.prototype[k] = function (...a) { if (depth > 0) SP['#' + key] = (SP['#' + key] || 0) + 1; if (depth !== 1) { depth++; try { return f.apply(this, a); } finally { depth--; } } depth = 2; const t0 = now(); try { return f.apply(this, a); } finally { SP[key] = (SP[key] || 0) + now() - t0; depth = 1; } };
    }
  }
}

reset(R);
const p = R.player;
const hd = Math.atan2(TO.x - FROM.x, TO.z - FROM.z), len = Math.hypot(TO.x - FROM.x, TO.z - FROM.z);
p.position.set(FROM.x, heightAt(FROM.x, FROM.z), FROM.z); p.heading = hd; p.camYaw = hd + Math.PI;
const go = () => { p.velocity.set(Math.sin(hd) * SPEEDS.sprint, 0, Math.cos(hd) * SPEEDS.sprint); p.moveSpeed = SPEEDS.sprint; p.position.y = heightAt(p.position.x, p.position.z); };
// (a lead-in at the sprint, not timed: the check's first frames build its lists and the shell's grids, and Node compiles
//  the code (the page has run for minutes by then). --lead s, default 4)
p.sprinting = true;
for (let i = 0, n = Math.round(+flag('--lead', 4) * 60); i < n; i++) { go(); step(R); }
p.position.set(FROM.x, heightAt(FROM.x, FROM.z), FROM.z);
const rows = [];
const N = Math.round(SECS * 60);
let worstFrame = 0, nanSteps = 0, nanAt = null, nan0 = 0;
for (let i = 0; i < N; i += PER) {
  let fr = 0;
  for (let k = 0; k < PER; k++) {
    for (const q in T) T[q] = 0;
    if (SPLIT) for (const q in SP) delete SP[q];
    go(); step(R);
    { const C = R.hero.kit.clear, fin = (v) => !v || (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z));
      const bad = (C?.pieces || []).filter((X) => !fin(X.st) || !fin(X.tr)).map((X) => X.name);
      if (!fin(R.hero.kit.carry?.butt) || !fin(R.hero.kit.carry?.tip)) bad.push('carry');
      if ((C?.info?.nan | 0) > nan0) { bad.push('backstop'); nan0 = C.info.nan; }
      if (bad.length) { nanSteps++; if (!nanAt) nanAt = { i: i + k, x: +p.position.x.toFixed(1), z: +p.position.z.toFixed(1), bad }; } }
    rows.push({ i: i + k, x: +p.position.x.toFixed(1), z: +p.position.z.toFixed(1), ms: +T.upd.toFixed(3), legs: +T.legs.toFixed(3), off: +T.off.toFixed(3), looks: T.looks, lookMs: +T.look.toFixed(3), ...(SPLIT ? { sp: Object.fromEntries(Object.entries(SP).filter(([k, v]) => k[0] === '#' ? v > 2 : v > 0.05).map(([k, v]) => [k, +v.toFixed(3)])), w: UPW[UPW.length - 1], g: (() => { const sh = R.hero.kit.clear?.shell; return sh ? `${sh.grids.length}${sh.job ? '+job' + sh.job.filter((e) => e.G.done).length + '/' + sh.job.length : ''}` : '-'; })() } : {}) });
    fr += T.upd;
  }
  worstFrame = Math.max(worstFrame, fr);
  if (Math.hypot(p.position.x - FROM.x, p.position.z - FROM.z) > len) break;
}
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const worst = rows.reduce((a, r) => (r.ms > a.ms ? r : a));
const out = {
  root: ROOT, jitter: flag('--jitter', '0.5'), seed: flag('--jitter-seed', '1'), rung: RUNG, oro: !!R.hero.oro?.attached, steps: rows.length, perFrame: PER, bar: BAR,
  median: ms[ms.length >> 1], p95: ms[Math.floor(ms.length * 0.95)], worst: worst.ms, worstAt: worst,
  top5: rows.map((r) => r.ms).sort((a, b) => b - a).slice(0, 5),
  over1: rows.filter((r) => r.ms > 1).length, over2: rows.filter((r) => r.ms > 2).length, over5: rows.filter((r) => r.ms > 5).length, over10: rows.filter((r) => r.ms > 10).length,
  nanSteps, nanAt, worstDrawnFrame: +worstFrame.toFixed(3), looksMax: Math.max(...rows.map((r) => r.looks)), legsMsMax: Math.max(...rows.map((r) => r.legs)),
  caps: { LEG_DEEP_CAP: KIT_CLEAR.LEG_DEEP_CAP ?? null, LEG_DEEP_CAP_TURN: KIT_CLEAR.LEG_DEEP_CAP_TURN ?? null },
};
if (SPLIT) {
  await new Promise((r) => setTimeout(r, 50));
  const top = [...rows].sort((a, b) => b.ms - a.ms).slice(0, +flag('--split-top', 5));
  for (const r of top) { const gc = r.w ? GCS.filter(([t, d]) => t < r.w[1] && t + d > r.w[0]).map(([, d, k]) => [k, +d.toFixed(2)]) : []; console.log('SPLIT', r.i, r.ms, r.g, JSON.stringify(r.sp), 'gc', JSON.stringify(gc)); }
  if (args.includes('--split-grids')) { let last = ''; for (const r of rows) if (r.g !== last) { console.log('GRIDS', r.i, r.g, r.ms); last = r.g; } }
  for (const r of rows) delete r.sp, delete r.w, delete r.g;
}
console.log(JSON.stringify(out));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify({ ...out, rows }, null, 0));
process.exit(out.worst > BAR || nanSteps ? 1 : 0);
