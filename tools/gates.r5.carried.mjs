/**
 * THE CARRIED KEPT ROWS (tools/gates.r5.carried.mjs), cut at R4b (docs/GATES.md 3).
 *
 * Until R4b this file held the whole carried suite (205 rows). It now holds only what the kept stack
 * (tools/gates/kept-stack.mjs, KEPT_STACK) still runs from it:
 *
 *   - 42 kept rows that no lane file replaces;
 *   - 3 kept rows whose lane version is a PENDING stub, so a --kept-stack run takes the row here (USE_CARRIED);
 *   - 5 kept rows that are the re-staged rows of kept-stack.mjs (RESTAGED): the same row in every run;
 *   - 4 rows that are not kept but that loading lane files are built from (SOURCE_ROWS).
 *
 * The other 27 carried kept ids are registered by their lane files (tools/gates.r5.<lane>.mjs), which already
 * replaced the copies here, and the 3 traversal rows always were. Nothing here reads the removed photo mode.
 *
 *   WHO   roles through tools/gate-roster.mjs. A role with no live kind reports a named SKIP, never PASS.
 *   WHERE named places through tools/gate-places.mjs.
 *   WHAT  the hero's bones and chains through the animator (animator.b.*, animator.chainOf()).
 *
 * Every row carries r4Lane and r4Source (where its text came from); lane is 'carried' for all of them.
 */
import { BUDGETS, PERF_SCENARIOS, STAGE_PRELUDE } from './budgets.mjs';
import { CANON_SPEEDS } from './gate-speeds.mjs';
import { HERO, ROSTER, FAIL_CARD, staged, stagedSetup } from './gate-roster.mjs';
import { PLACES, placed, placedSetup } from './gate-places.mjs';
import { closeSync, existsSync, fstatSync, mkdtempSync, openSync, readFileSync, rmSync } from 'fs';
import { fileURLToPath } from 'url';
import { formatVerdict, writeLine } from './gate-verdict.mjs';
import { RESTAGED } from './gates/kept-stack.mjs';
import { spawnSync } from 'child_process';
import os from 'os';
import path from 'path';

/**
 * R5 (gates-perf W0a; fix round 3): can a wall-clock or GPU-timer number be attributed to the
 * build? Read in NODE at the moment a row's assert is handed to the page (A9 and A21 are getters).
 * Quiet = R26's test (1-minute load average < 3) AND no OTHER headless gate Chrome alive (a gate
 * Chrome's main process carries --remote-debugging; this runner's own Chrome is its child). The
 * GPU timer measures our command stream's elapsed time on a GPU every other Chrome shares, so a
 * null frame that fits inside one time slice does not prove a 50 ms frame was not preempted.
 */
function boxContention() {
  const load = os.loadavg().map((v) => +v.toFixed(2));
  let otherGateChromes = null;
  try {
    const ps = spawnSync('ps', ['-axww', '-o', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).stdout || '';
    otherGateChromes = ps.split('\n').filter((l) => /Chrome for Testing|chrome-headless-shell/.test(l) && !/--type=/.test(l)
      && /--remote-debugging/.test(l) && !new RegExp('^\\s*\\d+\\s+' + process.pid + '\\s').test(l)).length;
  } catch { otherGateChromes = null; }
  return { load, otherGateChromes, quiet: load[0] < 3 && otherGateChromes === 0, at: new Date().toISOString() };
}

/* ========================================================================== */
/* source: tools/gates.config.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_gates_config = await (async () => {
/**
 * Round 3 quality gates — the literal acceptance bar for every builder lane.
 *
 * ACTION gates: `assert` JS runs in page context (async supported, __CTX__/__GAME__
 * available) and must resolve to { pass: boolean, detail: any }. Console errors
 * during a gate = automatic FAIL. Gates whose required API is missing should
 * resolve { pass: null, detail: 'SKIP: <why>' } — reported as PENDING, not fail.
 *
 * VISUAL gates: capture a deterministic screenshot; `criteria` is the written
 * pass bar a human/judge-agent evaluates against the PNG.
 */


const INPUT_ON = `__CTX__.input.enabled = true;`;

/** Page-context helper: block until the variety machines have spawned. */
const WAIT_VARIETY = `
  const _t0 = performance.now();
  while (!__CTX__.machines?.varietyReady && performance.now() - _t0 < 25000) {
    await new Promise(r => setTimeout(r, 150));
  }`;

/**
 * Page-context helper: one living machine per STAGED kind (W0b fix round 2, R7 + R28: a legacy kind is never
 * measured; Round 4 took one living machine of every kind, legacy included). A staged kind with none standing is
 * spawned for the gate (stagedPicks). No role resolving -> the named SKIP-R18, never PASS. Splices the roster.
 */
const SPECIES = `
  ${ROSTER}
  { const __k = noKindsSkip(); if (__k) return __k; }
  const species = new Map();
  for (const _m of stagedPicks()) species.set(_m.kind, _m);
  const V = __CTX__.player.position.constructor;`;

/**
 * Page-context helper: world-space hull boxes of a machine's meshes, and the
 * distance from a point to the nearest one (0 when inside). Cheap enough to
 * run per weak point and exact enough to catch an eye floating off a head.
 */
const HULL = `
  const hullBoxes = (m) => {
    const root = m.root || m.body; if (!root) return [];
    root.updateMatrixWorld(true);
    const boxes = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.visible) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox; if (!bb) return;
      const mn = { x: 1e9, y: 1e9, z: 1e9 }, mx = { x: -1e9, y: -1e9, z: -1e9 };
      for (let i = 0; i < 8; i++) {
        const v = new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)
          .applyMatrix4(o.matrixWorld);
        mn.x = Math.min(mn.x, v.x); mn.y = Math.min(mn.y, v.y); mn.z = Math.min(mn.z, v.z);
        mx.x = Math.max(mx.x, v.x); mx.y = Math.max(mx.y, v.y); mx.z = Math.max(mx.z, v.z);
      }
      boxes.push({ mn, mx });
    });
    return boxes;
  };
  const distToHull = (p, boxes) => {
    let best = 1e9;
    for (const b of boxes) {
      const dx = Math.max(b.mn.x - p.x, 0, p.x - b.mx.x);
      const dy = Math.max(b.mn.y - p.y, 0, p.y - b.mx.y);
      const dz = Math.max(b.mn.z - p.z, 0, p.z - b.mx.z);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < best) best = d;
    }
    return best;
  };`;

/**
 * Page-context helper: get a species moving. Machines only walk when something
 * is worth walking towards, so the player is dropped 14 m away and given two
 * seconds to be noticed before sampling starts.
 */
const PROVOKE = `
  {
    const _p = __CTX__.player;
    _p.position.set(m.position.x + 14, 0, m.position.z + 14);
    _p._snapToGround?.();
    _p.camYaw = Math.atan2(m.position.x - _p.position.x, m.position.z - _p.position.z) + Math.PI;
    await new Promise(r => setTimeout(r, 2200));
  }`;

const GATES = [
  // ---------------- ACTION GATES ----------------
  {
    id: 'A90-memory-stability', kind: 'action', lane: 'core', timeout: 420000,
    title: 'Memory stays bounded: JS heap, geometries and textures do not grow across a 3-minute kill/loot/respawn loop',
    setup: INPUT_ON,
    settle: 2000,
    assert: `(async () => {${ROSTER}
      // R5: every kill is followed by a respawn of ONE kind, as in Round 4: a ROLE's kind when one
      // resolves, else ctx.machines.kinds[0] (memRespawn, tools/gate-roster.mjs; Appendix B "kind
      // swap only ... or machines.kinds[0]"). Never a kill-only loop, never a species literal.
      const W = memWorkload();
      const r = __CTX__.renderer || __CTX__.engine?.renderer;
      const mem = () => ({ heap: performance.memory?.usedJSHeapSize ?? null, geo: r.info.memory.geometries, tex: r.info.memory.textures, progs: r.info.programs?.length ?? null, objs: (() => { let n = 0; __CTX__.scene.traverse(() => n++); return n; })() });
      const kill = (m) => { let mesh = null; m.root.traverse(o => { if (!mesh && o.isMesh) mesh = o; }); m.takeDamage({ point: m.position.clone(), object: mesh, impact: 99999, tear: 0, element: 'none', elementAmount: 0, dir: { x: 0, y: 0, z: 1 }, type: 'hunter', baseDamage: 99999 }); };
      if (window.gc) window.gc();
      await new Promise(res => setTimeout(res, 1500));
      const a = mem();
      const t0 = performance.now(); let kills = 0;
      while (performance.now() - t0 < 150000) {
        // W0b fix round 2 (R28 + R34): the victim is a STAGED kind's (memVictim: a living one, else one staged for the
        // loop); Round 4 killed the first living machine of any kind, i.e. the legacy roster first
        const m = await memVictim();
        const killedKind = m ? m.kind : null;
        if (m) { kill(m); kills++; W.kills++; }
        __CTX__.input.keys.add('KeyW'); await new Promise(res => setTimeout(res, 2500)); __CTX__.input.keys.delete('KeyW');
        memRespawnAfter(W, killedKind, __CTX__.player.position.x + 30, __CTX__.player.position.z + 30);
        await new Promise(res => setTimeout(res, 2500));
      }
      // let the corpse lifecycle run: MachineSite disposal needs the player far away (~90 m)
      // and ~130 s; a leak is what REMAINS after that, not what is merely pending
      const p0 = __CTX__.player.position.clone();
      __CTX__.player.position.set(p0.x + 130, 0, p0.z + 130); __CTX__.player._snapToGround?.();
      await new Promise(res => setTimeout(res, 150000));
      const mid = mem();
      if (window.gc) window.gc();
      await new Promise(res => setTimeout(res, 1500));
      const b = mem();
      const heapGrowth = (a.heap && b.heap) ? (b.heap - a.heap) / a.heap : null;
      const geoGrowth = b.geo - a.geo, texGrowth = b.tex - a.tex, objGrowth = b.objs - a.objs;
      const pass = (heapGrowth === null || heapGrowth < 0.25) && geoGrowth <= 40 && texGrowth <= 8 && objGrowth <= 60;
      const detail = { kills, workload: W, before: a, afterLifecycle: b, atLoopEnd: mid, heapGrowthPct: heapGrowth === null ? 'n/a (enable --enable-precise-memory-info)' : +(heapGrowth * 100).toFixed(1), geoGrowth, texGrowth, objGrowth };
      const wv = memWorkloadVerdict(W, 25);
      if (wv) return { pass: wv.pass, detail: { ...detail, verdict: wv.detail.verdict } };
      return { pass, detail };
    })()`,
  },
  {
    id: 'A1-boot-clean', kind: 'action', lane: 'core',
    title: 'Game boots to playing state with zero console errors',
    settle: 1500,
    assert: `(async () => ({ pass: __CTX__.state === 'playing' || __CTX__.state === 'title', detail: 'state=' + __CTX__.state }))()`,
  },
  {
    id: 'A4-draw-strength', kind: 'action', lane: 'combat',
    title: 'Aim + hold LMB reaches full draw within 1.6s',
    setup: INPUT_ON,
    settle: 300,
    assert: `(async () => {
      __CTX__.input.mouse.buttons |= 4;
      await new Promise(r => setTimeout(r, 250));
      __CTX__.input.mouse.buttons |= 1;
      const t0 = performance.now();
      let ds = 0;
      while (performance.now() - t0 < 1600) {
        ds = __CTX__.combat?.drawStrength ?? 0;
        if (ds >= 0.95) break;
        await new Promise(r => setTimeout(r, 60));
      }
      return { pass: ds >= 0.95, detail: { drawStrength: +ds.toFixed(2) } };
    })()`,
  },
  {
    id: 'A5-arrow-fired-event', kind: 'action', lane: 'combat',
    title: 'Releasing a full draw emits arrow-fired',
    setup: INPUT_ON,
    settle: 300,
    assert: `(async () => {
      let fired = null;
      __CTX__.events.on('arrow-fired', (e) => { fired = e; });
      __CTX__.input.mouse.buttons |= 4;
      await new Promise(r => setTimeout(r, 250));
      __CTX__.input.mouse.buttons |= 1;
      await new Promise(r => setTimeout(r, 1300));
      __CTX__.input.mouse.buttons &= ~1;
      await new Promise(r => setTimeout(r, 400));
      return { pass: !!fired, detail: fired ? { type: fired.type, draw: +(fired.drawStrength ?? 0).toFixed(2) } : 'no event' };
    })()`,
  },
  {
    id: 'A6-machine-foot-plant', kind: 'action', lane: 'machines',
    title: 'Walking machine stance feet sit on terrain (|footY - ground| ≤ 0.15m, slip < 0.2m)',
    settle: 500,
    /**
     * R5 (gates-perf W0b): staged by ROLE (R28), not on whichever machine is first in the list. Round 4 read the
     * first live machine for 1.4 s; after the W0a merge that machine was a standing one ("no planted samples"), so
     * the row measured nothing. Now: the herd role's kind (the Tiller fixture at W0), the live one nearest the
     * player, with the player stood 11.7 m from it so its rig runs at full LOD (a far machine runs the cheap gait,
     * which plants no feet), sampled until 12 planted-foot samples are banked or 8 s pass. The bar is Round 4's:
     * |footY - ground| <= 0.15 m.
     */
    assert: staged(['herd'], `(async () => {
      const __p = __CTX__.player;
      let pool = livesOf('herd').filter((x) => typeof x.debugFeet === 'function')
        .sort((a, b) => Math.hypot(a.position.x - __p.position.x, a.position.z - __p.position.z) - Math.hypot(b.position.x - __p.position.x, b.position.z - __p.position.z)).slice(0, 1);
      if (!pool.length) { const m0 = await stageRole('herd'); if (m0 && typeof m0.debugFeet === 'function') pool = [m0]; }
      if (!pool.length) return { pass: null, detail: 'SKIP-R18: no live ' + KIND.herd + ' (herd) exposes debugFeet()' };
      __p.position.set(pool[0].position.x + 10, 0, pool[0].position.z + 6); __p._snapToGround?.();
      await new Promise((r) => setTimeout(r, 1500));
      const samples = [];
      const t0 = performance.now();
      while (samples.length < 12 && performance.now() - t0 < 8000) {
        for (const m of pool) {
          if (!m.alive) continue;
          for (const f of m.debugFeet()) if (f.planted) samples.push({
            err: Math.abs(f.world.y - __CTX__.terrain.getHeight(f.world.x, f.world.z)),
            x: f.world.x, z: f.world.z, name: f.name, kind: m.kind,
          });
        }
        await new Promise(r => setTimeout(r, 120));
      }
      if (!samples.length) return { pass: null, detail: 'SKIP-R18: no planted-foot sample from ' + pool.length + ' live ' + KIND.herd + ' (herd) in 8 s (none walking)' };
      const maxErr = Math.max(...samples.map(s => s.err));
      return { pass: maxErr <= 0.15, detail: { maxGroundErr: +maxErr.toFixed(3), samples: samples.length, kind: KIND.herd, role: 'herd', machines: pool.length } };
    })()`),
  },
  {
    id: 'A9-perf-budget', kind: 'action', lane: 'core',
    title: 'R26 + R45 at the spawn vista: draw calls < 350, always graded; MEDIAN fps >= 58 over 3 s, graded only on a quiet box (1-minute load average < 3 AND no other gate Chrome alive, R45), else the fps term is PENDING-quiet-box',
    settle: 2000, timeout: 60000,
    /**
     * R5 (gates-perf W0a) — R26 replaces Round 4's "avg FPS >= 45": the bar is the MEDIAN
     * frame rate, 58, graded whenever the box is quiet, and "quiet" is R26's definition, the
     * 1-minute load average < 3, read in node at the moment the assert is handed to the page
     * (this is a getter: the registry and the carried list keep accessors, so it is read when
     * the gate runs, not when the suite loads). On a loud box (load >= 3) a median under 58 is
     * PENDING; a median >= 58 passes on any box; the draw-call bar grades on every box.
     * Round 4's empty-frame witness is still measured and reported, but it no longer turns a
     * quiet-box FAIL into a PENDING (R26 names load average as the quiet test).
     * W0b fix round 3 (R45, judge finding): the fps term is a quiet-box term graded at the
     * orchestrator's quiet global run on 5270 (load < 3, no lane Chrome alive, exactly one
     * Chrome). "Quiet" is now that two-part test, the one A21 uses: 1-minute load < 3 AND no
     * other gate Chrome alive. On any other box the fps term reports PENDING-quiet-box (R45),
     * whatever the median read (it is reported, never graded, in either direction); the
     * draw-call bar grades on every box.
     */
    get assert() {
      const { load, otherGateChromes } = boxContention();   // a puppeteer Chrome's MAIN process carries --remote-debugging; ours is a child of this runner
      return `(async () => {
      const LOAD = ${JSON.stringify(load)}, OTHER_CHROMES = ${JSON.stringify(otherGateChromes)};
      const QUIET = LOAD[0] < 3 && OTHER_CHROMES === 0;             // R26 + R45: the two-part quiet test (A21's)
      const ctx = __CTX__, e = ctx.engine;
      const r = ctx.renderer || e?.renderer;
      if (e?.enableGpuTimer) e.enableGpuTimer(true);
      const dts = new Float64Array(2048);                           // preallocated: no per-frame allocation
      const sample = async (ms) => {
        let frames = 0, calls = -1, n = 0, last = 0; const t0 = performance.now();
        if (e?.perfReset) e.perfReset();
        await new Promise(res => {
          const tick = (now) => {
            frames++;
            if (last && n < dts.length) dts[n++] = now - last;
            last = now;
            calls = Math.max(calls, r?.info?.render?.calls ?? -1); // sample right after each render
            if (performance.now() - t0 >= ms) res(); else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        const snap = e?.perfSnapshot ? e.perfSnapshot(frames) : null;
        const sorted = Array.prototype.slice.call(dts, 0, n).sort((a, b) => a - b);
        const medDt = n ? (n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2) : null;
        return { avgFps: frames / ((performance.now() - t0) / 1000), medianFps: medDt ? 1000 / medDt : 0,
                 p95FrameMs: n ? +sorted[Math.min(n - 1, Math.floor(n * 0.95))].toFixed(2) : null,
                 frames, calls, gpuMs: snap ? snap.medianGpuMs : null };
      };
      const run = await sample(3000);
      const calls = run.calls, sceneGpuMs = run.gpuMs;
      const callsOk = calls > 0 && calls < 350;
      const fpsOk = run.medianFps >= 58;
      /*
       * Round 4's empty-frame witness (scene hidden, post off, shadows off, DPR 0.5), measured
       * when the fps half misses and reported for diagnosis: GPU milliseconds with NOTHING
       * drawn mean our command stream is queued behind another client. Under R26 it is
       * information only.
       */
      let nullFps = null, nullGpuMs = null;
      if (!fpsOk && e && e.composer && ctx.scene) {
        const keep = { dpr: e.basePixelRatio, gtao: e.gtao?.enabled, bloom: e.bloom?.enabled,
                       smaa: e.smaa?.enabled, shadows: r.shadowMap.enabled, vis: ctx.scene.visible,
                       drs: e.drsEnabled };
        try {
          if (e.setDynamicResolution) e.setDynamicResolution(false);
          if (e.gtao) e.gtao.enabled = false;
          if (e.bloom) e.bloom.enabled = false;
          if (e.smaa) e.smaa.enabled = false;
          r.shadowMap.enabled = false;
          ctx.scene.visible = false;
          e.basePixelRatio = 0.5; e.renderScale = 1; e.resize();
          await new Promise(res => setTimeout(res, 400));
          const nf = await sample(1500);
          nullFps = +nf.medianFps.toFixed(1);
          nullGpuMs = nf.gpuMs;
        } finally {
          ctx.scene.visible = keep.vis;
          if (e.gtao) e.gtao.enabled = keep.gtao;
          if (e.bloom) e.bloom.enabled = keep.bloom;
          if (e.smaa) e.smaa.enabled = keep.smaa;
          r.shadowMap.enabled = keep.shadows;
          e.basePixelRatio = keep.dpr; e.renderScale = 1; e.resize();
          if (e.setDynamicResolution) e.setDynamicResolution(keep.drs);
          await new Promise(res => setTimeout(res, 300));
        }
      }
      const contentionWitnessed = (nullFps != null && nullFps < 55) || (nullGpuMs != null && nullGpuMs > 3);
      // R45: the fps term is graded only on a quiet box; elsewhere it is PENDING-quiet-box in BOTH directions
      const pass = !callsOk ? false : !QUIET ? null : fpsOk;
      const med = run.medianFps.toFixed(1);
      const why = [LOAD[0] >= 3 ? '1-min load ' + LOAD[0] + ' >= 3' : null, OTHER_CHROMES !== 0 ? (OTHER_CHROMES === null ? 'other gate Chromes unknown' : OTHER_CHROMES + ' other gate Chrome(s) alive') : null].filter(Boolean).join(', ');
      return { pass, detail: {
        drawCalls: calls, medianFps: +med, avgFps: +run.avgFps.toFixed(1), p95FrameMs: run.p95FrameMs, frames: run.frames,
        sceneGpuMs, callsOk, fpsOk, loadAverage: LOAD, quietBox: QUIET, otherGateChromes: OTHER_CHROMES,
        nullFrameFps: nullFps, nullFrameGpuMs: nullGpuMs, contentionWitnessed,
        bars: { drawCalls: '< 350 (always graded)', medianFps: '>= 58, graded only on a quiet box (R26 + R45: 1-min load average < 3 and no other gate Chrome alive)' },
        verdict: !callsOk ? 'FAIL: drawCalls ' + calls + ' >= 350'
          : !QUIET ? 'PENDING-quiet-box (R45): ' + why + ', so the fps term is graded at the quiet 5270 global run of the orchestrator; measured median ' + med + ' fps (' + (fpsOk ? '>=' : '<') + ' 58, reported only), scene GPU ' + sceneGpuMs + ' ms; draw calls ' + calls + ' < 350 (graded: PASS)'
          : pass ? 'PASS: median ' + med + ' fps on a quiet box (load ' + LOAD[0] + ', 0 other gate Chromes), ' + calls + ' draw calls'
          : 'FAIL: median ' + med + ' fps < 58 on a quiet box (load average ' + LOAD[0] + ' < 3, 0 other gate Chromes; R26 + R45); scene GPU ' + sceneGpuMs + ' ms'
            + (contentionWitnessed ? '; the empty-frame witness also read ' + nullGpuMs + ' ms GPU / ' + nullFps + ' fps with nothing drawn (reported, not graded under R26)' : ''),
      } };
    })()`;
    },
  },

  // ---------------- ROUND 4 · core-platform (§4) ----------------
  {
    id: 'A20-frame-loop-survives', kind: 'action', lane: 'core-platform',
    title: 'A throwing system cannot kill the frame loop; error logged once, sim keeps advancing',
    settle: 900, timeout: 90000,
    // this gate creates its own quarantined failures on purpose
    allowSystemErrors: ['^GateTempSystem\\.', '^Game\\._frameTail$'],
    assert: `(async () => {
      const g = __GAME__, ctx = __CTX__, e = ctx.engine;
      /**
       * FIX (core-platform-followup2) — THE PROBE MUST NOT BE ABLE TO BREAK THE
       * PATIENT. This gate is the only one that deliberately makes the running
       * game throw, and it did so with two unguarded mutations: a synthetic
       * system pushed into g.systems, and e._updateStats monkey-patched. Both
       * were undone by plain statements in the middle of the assert, so ANY
       * early exit — a thrown TypeError on a missing API, the runner's own
       * assert timeout abandoning this evaluate, the page being torn down
       * mid-await — left the game permanently sabotaged: a system throwing
       * 60x/second for the rest of the page's life, or the frame tail replaced
       * by a stub. That state then bled into the screenshot this gate saves and
       * into anything else reading the page. Worse, the removal was
       * \`splice(indexOf(bad), 1)\`, and indexOf returns -1 when the system is
       * already gone — splice(-1, 1) DELETES THE LAST REAL SYSTEM, silently
       * unregistering whatever lane happened to register last.
       *
       * Now: one \`undo()\` that is index-safe and idempotent, called from a
       * finally, and armed on the page's own clock as a watchdog so an
       * abandoned evaluate still restores the game.
       */
      let bad = null, realStats = null, badRef = null;
      const undo = () => {
        try {
          if (bad) { const i = g.systems.indexOf(bad); if (i >= 0) g.systems.splice(i, 1); bad = null; }
        } catch (err) { /* the array is gone; nothing to restore */ }
        try {
          if (realStats) { e._updateStats = realStats; realStats = null; }
        } catch (err) { /* engine is gone; nothing to restore */ }
      };
      if (window.__A20_WATCHDOG__) clearTimeout(window.__A20_WATCHDOG__);
      window.__A20_WATCHDOG__ = setTimeout(undo, 120000);
      try {
      /**
       * FIX (core-platform-followup) — WAIT FOR FRAMES, NOT FOR THE CLOCK.
       * The property under test is "a throwing system does not stop the loop",
       * and it was being sampled with setTimeout(1400): on a box running seven
       * lane suites at once that window delivered 6 rendered frames and the
       * gate failed for the neighbours' load, not for the build (measured:
       * framesAdvanced 6 and 26 against a >= 20 bar, with every error-ledger
       * term green). The waits below block until the loop has produced 40
       * frames, with a hard 20 s ceiling — so a DEAD loop still fails (frames
       * never arrive, the ceiling expires, frames < 20), a slow box does not,
       * and every threshold below is exactly the one it was.
       *
       * FOLLOWUP2 also counts raw rAF callbacks alongside engine.frames. The
       * question "is the loop alive" is then answered on two independent
       * channels — the engine's own counter, and the browser still servicing
       * animation frames for this document — and neither is console output,
       * which a quarantined system deliberately never writes to.
       */
      const waitFrames = async (n, capMs) => {
        const f = e.frames, t = performance.now();
        let raf = 0;
        while (e.frames - f < n && performance.now() - t < capMs) {
          await new Promise(r => requestAnimationFrame(r));
          raf++;
        }
        return { frames: e.frames - f, raf, ms: Math.round(performance.now() - t) };
      };
      const before = g.systemErrors.length;
      const alive = (/* r5-all-machines: census */ ctx.machines?.list || []).filter(m => m.alive);
      const start = alive.map(m => ({ m, x: m.position.x, z: m.position.z }));
      const f0 = e.frames, s0 = e.simTime;
      const mix0 = ctx.player?.animator?.mixer?.time ?? 0;
      let calls = 0;
      bad = badRef = {
        constructor: { name: 'GateTempSystem' },
        update() { calls++; if (calls <= 3) throw new Error('A20 synthetic system failure'); },
      };
      g.systems.push(bad);
      const w1 = await waitFrames(40, 30000);
      undo();                                   // index-safe; never splice(-1, 1)
      const w1b = await waitFrames(4, 3000);
      const rec = g.systemErrors.find(x => x.key === 'GateTempSystem.update');
      let moved = 0;
      for (const s of start) moved = Math.max(moved, Math.hypot(s.m.position.x - s.x, s.m.position.z - s.z));
      const frames = e.frames - f0, sim = e.simTime - s0;
      const rafTicks = w1.raf + w1b.raf;
      const mixerAdvanced = (ctx.player?.animator?.mixer?.time ?? 0) - mix0;
      // Three independent witnesses that the loop kept running through the
      // throws: the engine's frame counter, the browser still servicing rAF for
      // this document, and simulated time actually moving the world.
      const simAlive = frames >= 20 && rafTicks >= 20 && sim > 0.4
        && (moved > 0.001 || mixerAdvanced > 0.4);

      // ---- the TAIL of the frame is guarded too ----
      // _recordFrame/_updateStats/_updateDynamicResolution run after the sim and
      // after render(); three re-arms rAF only once the whole callback returns,
      // so a throw there is just as fatal. _updateDynamicResolution calls
      // engine.resize(), which calls csm.updateFrustums() and the cross-lane
      // onResize hook — this is reachable, not theoretical.
      const f1 = e.frames;
      const boundStats = e._updateStats.bind(e);
      realStats = boundStats;                   // undo() restores this, always
      let tailCalls = 0;
      e._updateStats = function (dt) { tailCalls++; if (tailCalls <= 3) throw new Error('A20 synthetic frame-tail failure'); return boundStats(dt); };
      const w2 = await waitFrames(40, 30000);
      undo();
      const w2b = await waitFrames(4, 3000);
      const tailRec = g.systemErrors.find(x => x.key === 'Game._frameTail');
      const tailFrames = e.frames - f1;
      const tailRaf = w2.raf + w2b.raf;
      const tailOk = !!tailRec && tailRec.count >= 3 && tailRec.logs === 1
        && tailFrames >= 20 && tailRaf >= 20 && tailCalls > 3;

      const pass = !!rec && rec.count >= 3 && rec.logs === 1
        && g.systemErrors.length === before + 2 && simAlive && calls > 3 && tailOk;
      return { pass, detail: {
        framesAdvanced: frames, rafTicks, simAdvanced: +sim.toFixed(2),
        machineMoved: +moved.toFixed(3), mixerAdvanced: +mixerAdvanced.toFixed(2),
        systemCalledAfterThrow: calls, throws: rec?.count ?? 0, consoleLogs: rec?.logs ?? 0,
        waits: { systemPhase: w1, tailPhase: w2, note: 'frame-driven waits; ms is how long this box took to deliver them' },
        tail: { framesAfterTailThrow: tailFrames, tailRafTicks: tailRaf, tailThrows: tailRec?.count ?? 0,
                tailLogs: tailRec?.logs ?? 0, tailCalledAfterThrow: tailCalls, tailOk },
        errorRecords: g.systemErrors.length,
        restored: { tempSystemRemoved: g.systems.indexOf(badRef) < 0, frameTailRestored: e._updateStats === boundStats },
      } };
      } finally {
        // The game is handed back exactly as it was found, on every path out of
        // this gate — including the ones that do not come through here.
        undo();
        clearTimeout(window.__A20_WATCHDOG__);
        window.__A20_WATCHDOG__ = null;
      }
    })()`,
  },

  {
    id: 'A20b-no-system-errors', kind: 'action', lane: 'core-platform',
    title: 'A clean boot plus 6 s of play quarantines nothing: systemErrors and hook errors both empty',
    setup: INPUT_ON, settle: 900, timeout: 40000,
    assert: `(async () => {
      const g = __GAME__, e = __CTX__.engine;
      const f0 = e.frames;
      // exercise the paths that only run under load: input, resize (which is
      // what dynamic resolution calls), quality swap, and the cull pass
      __CTX__.input.keys.add('KeyW');
      await new Promise(r => setTimeout(r, 1500));
      __CTX__.input.keys.add('ShiftLeft');
      await new Promise(r => setTimeout(r, 1500));
      __CTX__.input.keys.delete('KeyW'); __CTX__.input.keys.delete('ShiftLeft');
      e.resize();
      await new Promise(r => setTimeout(r, 1200));
      e.setQuality('medium'); await new Promise(r => setTimeout(r, 900));
      e.setQuality('high');   await new Promise(r => setTimeout(r, 1200));
      const errs = (g.systemErrors || []).map(r => ({ key: r.key, count: r.count, message: r.message.slice(0, 90) }));
      const hooks = e.hookErrorCount || 0;
      const frames = e.frames - f0;
      return { pass: errs.length === 0 && hooks === 0 && frames > 120,
               detail: { systemErrors: errs, hookErrors: hooks, framesAdvanced: frames,
                         quality: e.quality, stepMode: e.stepMode } };
    })()`,
  },
  {
    id: 'A45-no-skate-per-species', kind: 'action', lane: 'machine-rig',
    title: 'PER SPECIES: a planted machine foot does not skate (audit A45: stance drift <= 0.06 m)',
    settle: 500, timeout: 180000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const T = __CTX__.terrain, out = {};
      let worstAll = 0, measured = 0;
      for (const [kind, m] of species) {
        if (!m.debugFeet || m.debugFeet().length < 2) { out[kind] = 'no feet'; continue; }
        ${PROVOKE}
        const open = {}, done = [];
        const t0 = performance.now();
        let moved = 0, sx = m.position.x, sz = m.position.z;
        while (performance.now() - t0 < 5000) {
          moved += Math.hypot(m.position.x - sx, m.position.z - sz);
          sx = m.position.x; sz = m.position.z;
          for (const f of m.debugFeet()) {
            const on = f.planted && Math.abs(f.world.y - T.getHeight(f.world.x, f.world.z)) <= 0.25;
            const w = open[f.name];
            if (on) {
              if (!w) open[f.name] = { x0: f.world.x, x1: f.world.x, z0: f.world.z, z1: f.world.z, n: 1 };
              else {
                w.x0 = Math.min(w.x0, f.world.x); w.x1 = Math.max(w.x1, f.world.x);
                w.z0 = Math.min(w.z0, f.world.z); w.z1 = Math.max(w.z1, f.world.z); w.n++;
              }
            } else if (w) {
              if (w.n >= 4) done.push(+Math.hypot(w.x1 - w.x0, w.z1 - w.z0).toFixed(3));
              open[f.name] = null;
            }
          }
          await new Promise(r => requestAnimationFrame(r));
        }
        if (moved < 0.4 || done.length < 2) { out[kind] = { skipped: 'idle', movedM: +moved.toFixed(2), windows: done.length }; continue; }
        const worst = Math.max(...done);
        out[kind] = { maxStanceDriftM: worst, windows: done.length, movedM: +moved.toFixed(2) };
        worstAll = Math.max(worstAll, worst);
        measured++;
      }
      if (measured < Math.min(2, species.size)) return { pass: null, detail: { note: 'SKIP: fewer than min(2, staged kinds = ' + species.size + ') species walked far enough to sample (R5: the Round-4 count of 2, capped at the staged roster)', out } };
      return { pass: worstAll <= 0.06, detail: { budgetM: 0.06, worstM: worstAll, speciesMeasured: measured, out } };
    })()`,
  },
  {
    id: 'A44-socket-integrity', kind: 'action', lane: 'machine-rig',
    title: 'PER SPECIES: every weak point sits on the hull (audit A44: gap <= 0.10 m) alive AND dead',
    settle: 600, timeout: 120000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      ${HULL}
      const out = {}; let worst = 0, checked = 0;
      const scan = (m, phase, rec) => {
        const boxes = hullBoxes(m);
        if (!boxes.length || !m.weakPoints?.length) return;
        for (const wp of m.weakPoints) {
          if (!wp.obj) continue;
          const p = wp.obj.getWorldPosition(new V());
          const gap = Math.max(0, distToHull(p, boxes) - (wp.radius || 0));
          rec[phase + ':' + wp.name] = +gap.toFixed(3);
          if (gap > worst) worst = gap;
          checked++;
        }
      };
      for (const [kind, m] of species) {
        const rec = {};
        scan(m, 'alive', rec);
        out[kind] = rec;
      }
      // dead pass: kill one of each species and re-measure once it has settled
      for (const [, m] of species) {
        try { m.takeDamage({ impact: 99999, dir: new V(0, 0, 1), point: m.position.clone() }); } catch (e) { /* */ }
        if (m.alive) { try { m._die(); } catch (e) { /* */ } }
      }
      await new Promise(r => setTimeout(r, 3200));
      for (const [kind, m] of species) scan(m, 'dead', out[kind]);
      if (!checked) return { pass: null, detail: 'SKIP: no machine exposes weakPoints' };
      return { pass: worst <= 0.1, detail: { budgetM: 0.1, worstGapM: +worst.toFixed(3), pointsChecked: checked, out } };
    })()`,
  },
  {
    id: 'A47-corpse-grounded', kind: 'action', lane: 'machine-rig',
    title: 'PER SPECIES: a corpse settles ON the ground (audit A47: penetration <= 0.10 m, and it may not float)',
    settle: 600, timeout: 120000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      ${HULL}
      const T = __CTX__.terrain, out = {};
      for (const [, m] of species) {
        try { m.takeDamage({ impact: 99999, dir: new V(0, 0, 1), point: m.position.clone() }); } catch (e) { /* */ }
        if (m.alive) { try { m._die(); } catch (e) { /* */ } }
      }
      await new Promise(r => setTimeout(r, 5000));
      let worst = 0, n = 0;
      for (const [kind, m] of species) {
        const boxes = hullBoxes(m);
        if (!boxes.length) { out[kind] = 'no hull'; continue; }
        let minY = 1e9, cx = 0, cz = 0;
        for (const b of boxes) { minY = Math.min(minY, b.mn.y); cx += (b.mn.x + b.mx.x) / 2; cz += (b.mn.z + b.mx.z) / 2; }
        cx /= boxes.length; cz /= boxes.length;
        const ground = T.getHeight(cx, cz);
        const off = minY - ground;
        out[kind] = { lowestMinusGroundM: +off.toFixed(2), dead: !m.alive };
        worst = Math.max(worst, Math.abs(off > 0 ? off / 0.4 : off / 0.3));
        n++;
      }
      if (!n) return { pass: null, detail: 'SKIP: no species hulls' };
      const bad = Object.entries(out).filter(([, v]) => v && v.lowestMinusGroundM !== undefined
        && (v.lowestMinusGroundM < -0.1 || v.lowestMinusGroundM > 0.4)).map(([k]) => k);
      return { pass: bad.length === 0, detail: { budget: 'penetration <= 0.10 m, float <= 0.40 m', offenders: bad, speciesChecked: n, out } };
    })()`,
  },
  {
    id: 'A48-cadence', kind: 'action', lane: 'machine-rig',
    title: 'PER SPECIES: stride cadence scales with body length, graded on MOVING frames (audit A48; airborne fraction reported)',
    /**
     * ORCHESTRATOR RULING Sep 26 (docs/ROUND4-AUDIT.md §4, machines-expansion
     * block), applied here by machines-expansion as the ruling names it the
     * owner of the gate and the ledger. What changed, and nothing else did —
     * the band, its reference (2.2 Hz at 2.5 m, sqrt of body length) and its
     * width (0.45x-1.35x) are exactly what they were:
     *
     *   1. "A48-cadence grades MOVING frames only: frames where the machine's
     *      horizontal speed is below 0.5x its walk speed (patrol waits,
     *      turns-in-place, takeoff/landing windows for fliers) are excluded
     *      from the cadence window." Speed is measured per drawn frame over
     *      SIM time (a patrol wait is sim time, machine-ai's clock) against
     *      the machine's own current \`walkSpeed\` (a grounded Flier
     *      publishes its ground walk there, the Round-4 flier file). A flier
     *      (\`flyCruise\` defined) has every frame within 1.0 sim-s of an
     *      \`_airborne\` change excluded, and every frame reporting fewer than
     *      two feet is excluded outright. The window is 5 s of MOVING wall
     *      time (it was 5 s of any wall time), collected for at most 15 s of
     *      wall time; a species with under 2 s of moving time is reported
     *      'idle' and not graded, which is what "moved < 0.4 m" meant before.
     *   2. "the stance ledger publishes a window that survives a slow frame
     *      (rig/contact.js latch counts a plant per dominant-clip stance
     *      wrap)." Every debugFeet() row now carries \`stances\`, the per-foot
     *      count of stance windows the rig's phase authority opened; a plant
     *      is an increment of that counter, attributed to the frame it is
     *      first seen on. A row without the field falls back to the rising
     *      edge of \`planted\`, as before.
     *
     * Cadence is still footfalls per foot per WALL second, over the moving
     * frames' wall time.
     */
    settle: 500, timeout: 360000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      ${HULL}
      const E = __CTX__.engine;
      const out = {}; let measured = 0; const offenders = [];
      const WINDOW_S = 5, CAP_S = 15, MIN_S = 2, FLIGHT_WIN = 1.0;
      for (const [kind, m] of species) {
        if (!m.debugFeet || m.debugFeet().length < 2) { out[kind] = 'no feet'; continue; }
        const boxes = hullBoxes(m);
        let L = 1;
        for (const b of boxes) L = Math.max(L, Math.max(b.mx.x - b.mn.x, b.mx.z - b.mn.z));
        ${PROVOKE}
        const flier = typeof m.flyCruise === 'number';
        const rows = [];
        const lastCount = {}, lastPlanted = {};
        let px = m.position.x, pz = m.position.z, ps = E.simTime, pw = performance.now();
        let air = !!m._airborne, flips = [];
        let movingS = 0;
        const t0 = performance.now();
        while (movingS < WINDOW_S && performance.now() - t0 < CAP_S * 1000) {
          await new Promise(r => requestAnimationFrame(r));
          if (!m.alive) break;
          const now = performance.now(), st = E.simTime;
          const dW = (now - pw) / 1000, dS = st - ps;
          const dx = m.position.x - px, dz = m.position.z - pz;
          px = m.position.x; pz = m.position.z; ps = st; pw = now;
          if (!!m._airborne !== air) { air = !!m._airborne; flips.push(st); }
          const fs = m.debugFeet();
          let got = 0, planted = 0;
          for (const f of fs) {
            if (typeof f.stances === 'number') {
              const prev = lastCount[f.name];
              if (prev !== undefined && f.stances > prev) got += f.stances - prev;
              lastCount[f.name] = f.stances;
            } else {
              if (f.planted && lastPlanted[f.name] === false) got++;
            }
            lastPlanted[f.name] = !!f.planted;
            if (f.planted) planted++;
          }
          const speed = dS > 1e-5 ? Math.hypot(dx, dz) / dS : 0;
          const walk = Math.max(0.1, m.walkSpeed || 1);
          const row = { st, dW, dist: Math.hypot(dx, dz), got, feet: fs.length, planted,
                        moving: speed >= 0.5 * walk && fs.length >= 2 && !(flier && m._airborne) };
          rows.push(row);
          // online estimate (the flight windows are applied again below, both sides)
          if (row.moving && !(flier && flips.length && st - flips[flips.length - 1] < FLIGHT_WIN)) movingS += dW;
        }
        // a flier's takeoff / landing window is excluded on BOTH sides of the change
        let plants = 0, secs = 0, frames = 0, airborne = 0, moved = 0, feetN = 0, slow = 0, flight = 0;
        for (const r of rows) {
          if (!r.moving) { slow++; continue; }
          if (flier && flips.some((f) => Math.abs(r.st - f) < FLIGHT_WIN)) { flight++; continue; }
          plants += r.got; secs += r.dW; frames++; moved += r.dist;
          feetN = Math.max(feetN, r.feet);
          if (r.planted === 0) airborne++;
        }
        const hz = feetN && secs > 0 ? plants / feetN / secs : 0;
        // biomechanical scaling: stride frequency falls as sqrt of body length.
        // reference = a 2.5 m herd walker at 2.2 Hz; band is 0.45x - 1.35x of it.
        const ref = 2.2 / Math.sqrt(Math.max(0.5, L / 2.5));
        const lo = ref * 0.45, hi = ref * 1.35;
        const ok = (secs < MIN_S || moved < 0.4) ? null : hz >= lo && hz <= hi;
        out[kind] = { bodyLengthM: +L.toFixed(1), cadenceHz: +hz.toFixed(2),
                      bandHz: [+lo.toFixed(2), +hi.toFixed(2)], movingS: +secs.toFixed(2),
                      movedM: +moved.toFixed(2), plants, feet: feetN,
                      framesMoving: frames, framesExcluded: { slow, flight },
                      wallS: +((performance.now() - t0) / 1000).toFixed(1),
                      airborneFraction: frames ? +(airborne / frames).toFixed(3) : null,
                      status: ok === null ? 'idle' : ok ? 'ok' : 'OUT OF BAND' };
        if (ok === false) offenders.push(kind);
        if (ok !== null) measured++;
      }
      if (measured < Math.min(2, species.size)) return { pass: null, detail: { note: 'SKIP: fewer than min(2, staged kinds = ' + species.size + ') species walked far enough to sample (R5: the Round-4 count of 2, capped at the staged roster)', out } };
      return { pass: offenders.length === 0, detail: { speciesMeasured: measured, offenders,
        rule: 'moving frames only (speed >= 0.5x walkSpeed over sim time; flier takeoff/landing +-1 s excluded); plants = per-foot stance-window counter increments', out } };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.player-control.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_player_control = await (async () => {
/**
 * Round 4 gates — lane `player-control` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; every gate
 * also captures shots/gates/<id>.png, so an action gate can be judged on film
 * as well as on its numbers.
 *
 * GATE IDS: §4 names these A28/A29/A30/A31/A32/V22.  `animator` already owns
 * A28-run-cadence, A31-aim-strafe-skate and A32-draw-ramp — the NUMBERS
 * overlap, the ids do not, and the runner keys on the full id, so the §4 names
 * are used verbatim and nothing collides.
 *
 * Every gate here measures the SHIPPED controller: `src/entities/player.js`
 * calls `ctx.collision.moveCapsule` / `cameraBoom` itself now, so nothing has
 * to be spliced in from the gate (the `spatial` demo shims are not used).
 */


/** Freeze the machine roster: a wandering machine is a different test (A25). */
const FREEZE = `const freeze = () => { for (const m of /* r5-all-machines: freeze */ __CTX__.machines.list) m.update = () => {}; };`;

/** Deterministic flat ground: fixed scan order, first spot under 1.5 deg. */
const FLAT = `function flatSpot(minR, maxR) {
  const C = __CTX__, V = C.player.position.constructor, n = new V();
  for (let x = -150; x <= 150; x += 3) {
    for (let z = -150; z <= 150; z += 3) {
      const r = Math.hypot(x, z);
      if (r < (minR ?? 0) || r > (maxR ?? 1e9)) continue;
      C.terrain.getNormal(x, z, n);
      if (Math.acos(Math.max(-1, Math.min(1, n.y))) * 180 / Math.PI > 1.5) continue;
      // and clear of anything she could collide with
      if (C.collision && C.collision.sphereQuery(x, C.terrain.getHeight(x, z) + 1, z, 3.5, [],
          (c) => c.blocking).length) continue;
      return { x, z };
    }
  }
  return null;
}`;

const GATES = [
  /* ------------------------------------------------------------------ A28 */
  {
    id: 'A28-jump-arc', kind: 'action', lane: 'player-control',
    title: 'Space from flat ground: peak 1.35-1.7 m, 0.55-0.9 s of air, lands on the surface',
    setup: `__CTX__.input.enabled = true;`,
    settle: 700, timeout: 90000,
    assert: `(async () => {
      ${FREEZE}
      ${FLAT}
      const C = __CTX__, p = C.player;
      freeze();
      const spot = flatSpot(20, 150);
      if (!spot) return { pass: null, detail: 'SKIP: no flat clear ground found' };
      p.position.set(spot.x, 0, spot.z); p.velocity.set(0, 0, 0);
      p._snapToGround(); p.camYaw = Math.PI;
      C.input.keys.clear();
      await new Promise((r) => setTimeout(r, 500));

      /* The arc is measured in SIMULATION time by the controller itself
       * (player.lastJump).  A wall-clock rAF probe cannot do it: main.js caps
       * a frame at 0.05 s of sim, so on a loaded box a 0.74 s arc spans 1.2 s
       * of wall clock and every rAF sample reads it long.  peak is the peak of
       * the integrated arc, air is summed dt, landErr is |feet - terrain| on
       * the landing frame. */
      const runs = [];
      for (let i = 0; i < 3; i++) {
        p.lastJump = null;
        const y0 = p.position.y;
        p.jump();
        if (p.grounded && !p.lastJump) return { pass: false, detail: 'jump did not leave the ground' };
        const t0 = performance.now();
        while (!p.lastJump && performance.now() - t0 < 6000) await new Promise((r) => requestAnimationFrame(r));
        if (!p.lastJump) return { pass: false, detail: { i, note: 'never landed' } };
        const gy = C.terrain.getHeight(p.position.x, p.position.z);
        runs.push({ peak: p.lastJump.peak, air: p.lastJump.air,
                    landErr: +(p.position.y - gy).toFixed(4), drift: +Math.abs(p.position.y - y0).toFixed(3) });
        await new Promise((r) => setTimeout(r, 250));
      }
      const ok = runs.every((r) => r.peak >= 1.35 && r.peak <= 1.7
        && r.air >= 0.55 && r.air <= 0.9 && Math.abs(r.landErr) <= 0.1);
      return { pass: ok && p.grounded && p.health === p.maxHealth,
               detail: { runs, grounded: p.grounded, health: p.health, at: spot } };
    })()`,
  },

  /* ------------------------------------------------------------------ A29 */
  {
    id: 'A29-slope-limit', kind: 'action', lane: 'player-control',
    title: 'Sprinting up the steep face (gatePlaces.steepFace, > 50 deg): speed <= 3 m/s, feet on the surface throughout',
    setup: `__CTX__.input.enabled = true;`,
    settle: 700, timeout: 90000,
    assert: placed(['steepFace'], `(async () => {
      ${FREEZE}
      const C = __CTX__, p = C.player, T = C.terrain;
      const V = p.position.constructor, n = new V();
      freeze();
      const SF = PLACE('steepFace'), X = SF.x, Z = SF.z;
      T.getNormal(X, Z, n);
      const face = Math.acos(Math.max(-1, Math.min(1, n.y))) * 180 / Math.PI;
      if (face < 50) return { pass: null, detail: { face, note: 'SKIP: gatePlaces.steepFace is no longer a >50 deg face' } };

      /* The W0 map's steep face is a 1 m terrace lip: sampled along its own fall
       * line the slope is >50 deg for barely 1.5 m (44.9 / 56.4 / 56.5 / 50.8 /
       * 36.7 at half-metre steps), and a controller that correctly refuses to
       * hold it slides off in ~0.2 s.  One continuous run therefore collects
       * ~10 on-face frames out of 130.  Re-stage it 8 times and pool the frames
       * that are actually ON the face — the same measurement, enough of it. */
      const uphill = Math.atan2(-n.x, -n.z) + Math.PI;   // -grad is downhill; +PI = uphill
      C.input.keys.clear(); C.input.mouse.buttons = 0;
      C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft');
      const S = [];
      const climbs = [];
      for (let rep = 0; rep < 8; rep++) {
        p.position.set(X, 0, Z); p.velocity.set(0, 0, 0);
        p._snapToGround();
        p.camYaw = uphill + Math.PI;      // camera behind her, so W drives uphill
        p.heading = uphill;
        const y0 = p.position.y;
        let peak = y0;
        const t0 = performance.now();
        while (performance.now() - t0 < 600) {
          await new Promise((r) => requestAnimationFrame(r));
          const g = T.getHeight(p.position.x, p.position.z);
          peak = Math.max(peak, p.position.y);
          /* fade is sampled too: this gate used to assert speed and foot error
           * while she was rendered as a screen door (the hillside was booked as
           * an occluder), and passed. 'hid' counts anything the camera could
           * legitimately be behind, so a tree in the shot is not a failure. */
          const e = C.camera.position;
          const hid = C.collision
            ? C.collision.sphereQuery(e.x, e.y, e.z, 1.1, [], (c) => c.camera || c.kind === 'canopy').length : 0;
          S.push({ slope: p.slopeDeg, speed: p.moveSpeed, err: Math.abs(p.position.y - g),
                   sliding: p.sliding, grounded: p.grounded,
                   fade: p.fade, applied: p._fadeCur, hid,
                   solidCut: p.solidCut, boom: p.boomLength });
        }
        climbs.push(+(peak - y0).toFixed(3));
      }
      C.input.keys.clear();
      const onFace = S.filter((s) => s.slope > 50);
      if (onFace.length < 25) return { pass: null, detail: { samples: S.length, onFace: onFace.length, note: 'SKIP: too few on-face frames to measure' } };
      const maxSpeed = Math.max(...onFace.map((s) => s.speed));
      const maxErr = Math.max(...onFace.map((s) => s.err));
      const climbed = Math.max(...climbs);
      const visible = onFace.filter((s) => s.hid === 0);
      const ghosted = visible.filter((s) => s.fade < 0.999 || s.applied < 0.99);
      return {
        pass: maxSpeed <= 3 && maxErr <= 0.12 && climbed <= 1.0 && ghosted.length === 0,
        detail: { faceDeg: +face.toFixed(1), samples: S.length, onFace: onFace.length,
                  maxSpeedMs: +maxSpeed.toFixed(2), maxFootErrM: +maxErr.toFixed(4),
                  climbedM: climbed, climbsPerRep: climbs,
                  airborneFrames: onFace.filter((s) => !s.grounded).length,
                  slidFrac: +(onFace.filter((s) => s.sliding).length / onFace.length).toFixed(2),
                  onFaceUnoccluded: visible.length, ghostedOnFace: ghosted.length,
                  minFadeOnFace: visible.length ? +Math.min(...visible.map((s) => s.fade)).toFixed(3) : null,
                  minBoomOnFace: +Math.min(...onFace.map((s) => s.boom)).toFixed(2),
                  maxSolidCutOnFace: +Math.max(...onFace.map((s) => s.solidCut)).toFixed(2) },
      };
    })()`),
  },

  /* ------------------------------------------------------------------ A30 */
  {
    id: 'A30-dodge-window', kind: 'action', lane: 'player-control',
    title: 'Roll i-frames are a WINDOW: a hit at dodgeK 0.05 and 0.65 lands, 0.25 is negated',
    setup: `__CTX__.input.enabled = true;`,
    settle: 700, timeout: 90000,
    assert: `(async () => {
      ${FREEZE}
      ${FLAT}
      const C = __CTX__, p = C.player;
      freeze();
      const spot = flatSpot(20, 150);
      if (!spot) return { pass: null, detail: 'SKIP: no flat clear ground found' };
      p.position.set(spot.x, 0, spot.z); p.velocity.set(0, 0, 0); p._snapToGround();
      p.camYaw = Math.PI; C.input.keys.clear(); C.input.mouse.buttons = 0;
      await new Promise((r) => setTimeout(r, 400));

      /* PART 1 — sample the window in a real, freely running roll: the roll is
       * driven by the clip's own root motion and invulnerable is a getter, so
       * this reads the shipped predicate frame by frame. */
      p.health = p.maxHealth;
      p.dodge();
      if (!p.dodging) return { pass: null, detail: 'SKIP: dodge did not start' };
      const trail = [];
      const t0 = performance.now();
      while (p.dodging && performance.now() - t0 < 3000) {
        trail.push({ k: p.dodgeK, inv: p.invulnerable });
        await new Promise((r) => requestAnimationFrame(r));
      }
      const invK = trail.filter((s) => s.inv).map((s) => s.k);
      const window = invK.length ? { from: +Math.min(...invK).toFixed(3), to: +Math.max(...invK).toFixed(3) } : null;
      await new Promise((r) => setTimeout(r, 400));

      /* PART 2 — the literal §4 test.  The phase is SET before each hit rather
       * than waited for: a rAF probe lands wherever the frame rate puts it
       * (dodgeK advances up to 0.06 per frame on a loaded box), and "at dodgeK
       * 0.05" has to mean 0.05.  The roll itself is real and running. */
      const hits = [];
      for (const k of [0.05, 0.25, 0.65]) {
        p.health = p.maxHealth;
        p.dodge();
        if (!p.dodging) { hits.push({ k, note: 'roll did not start' }); continue; }
        await new Promise((r) => requestAnimationFrame(r));
        p._dodgeTime = k * p.dodgeDuration;
        p.dodgeK = k;
        const inv = p.invulnerable;
        p.takeDamage(25, 'gate');
        hits.push({ k, invulnerable: inv, health: p.health, damaged: p.health < p.maxHealth });
        // let the roll finish before the next one
        const tw = performance.now();
        while (p.dodging && performance.now() - tw < 3000) await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => setTimeout(r, 250));
      }
      p.health = p.maxHealth;
      const pass = hits.length === 3
        && hits[0].damaged === true && hits[1].damaged === false && hits[2].damaged === true
        && !!window && window.from > 0.10 && window.from < 0.22 && window.to > 0.42 && window.to < 0.56;
      return { pass, detail: { hits, measuredWindowK: window, iFramesSeconds: p.iFrames,
                               rollSeconds: +p.dodgeDuration.toFixed(2), samples: trail.length } };
    })()`,
  },

  /* ------------------------------------------------------------------ A31 */
  {
    id: 'A31-crouch-aim', kind: 'action', lane: 'player-control',
    title: 'C toggles crouch and aiming does not cancel it: grass stealth holds, pivot <= 1.2 m',
    setup: `__CTX__.input.enabled = true;`,
    /* 300 s (was 90): ~830 frames of sweeps; under a load average of 43 the
     * lane run timed out at 90 s with no bar failing (residue fix round 3) */
    settle: 700, timeout: 300000,
    assert: `(async () => {
      ${FREEZE}
      const C = __CTX__, p = C.player, T = C.terrain;
      freeze();
      // deterministic patch of reed cover
      let spot = null;
      for (let x = -160; x <= 160 && !spot; x += 2) {
        for (let z = -160; z <= 160; z += 2) {
          if (!T.isInReedCover(x, z)) continue;
          if (C.collision && C.collision.sphereQuery(x, T.getHeight(x, z) + 1, z, 2.5, [], (c) => c.blocking).length) continue;
          spot = { x, z }; break;
        }
      }
      if (!spot) return { pass: null, detail: 'SKIP: no reed cover found' };
      p.position.set(spot.x, 0, spot.z); p.velocity.set(0, 0, 0); p._snapToGround();
      p.camYaw = Math.PI; C.input.keys.clear(); C.input.mouse.buttons = 0;
      if (p.crouching) p.setCrouch(false);
      await new Promise((r) => setTimeout(r, 450));

      // a REAL key press through the real listener — C is a toggle now
      const key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      key('KeyC');
      await new Promise((r) => setTimeout(r, 350));
      const afterC = { crouching: p.crouching, pivotH: +p.pivotHeight.toFixed(3) };
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));   // toggle: release must not stand her up
      await new Promise((r) => setTimeout(r, 350));
      const afterRelease = { crouching: p.crouching };

      // now aim
      C.input.mouse.buttons |= 4;
      await new Promise((r) => setTimeout(r, 600));
      const stealth = p.crouching && p.inReedCover;   // machine.js:1174 predicate
      const aim = {
        crouching: p.crouching, aiming: p.aiming, crouchAim: p.crouchAim,
        inReedCover: p.inReedCover, stealth,
        pivotH: +p.pivotHeight.toFixed(3),
        pivotAboveFeet: +(p.camPivot.y - p.position.y).toFixed(3),
      };
      C.input.mouse.buttons = 0;                       // releasing aim must not stand her up
      await new Promise((r) => setTimeout(r, 300));
      const afterAim = { crouching: p.crouching };
      /* --- FIX ROUND 3 (judge: "A31's camera pivot <= 1.2 m bar is violated
       * while crouch-aiming at ANY look-up; the guard that enforces it is dead
       * code").
       *
       * The bar above is measured at whatever pitch the crouch-aim happened to
       * be sitting at — which is ~0, and at "up" 0 the look-up lift is 0, so
       * this gate could never see the defect it is named for.  That is how the
       * dead guard shipped: _lookLift, which carries the clamp, was not being
       * called, and the raw LOOKUP_LIFT * up * up curve put the pivot 1.51 m
       * above her feet at the pitch clamp.
       *
       * So the look-up is now STAGED, and staged the way a player reaches it —
       * by sweeping mouse.dy, the same field the pointer-lock listener writes
       * (a teleported camPitch skips the pivot damp transient, and the
       * transient is where the second half of this defect lived: the damp LEADS
       * its target by v/k, so a target pinned exactly to the bar is delivered
       * ABOVE it — measured 1.2139 / 1.2162 / 1.2176 m on slow / normal / flick
       * sweeps of the shipped build).  Every frame of the sweep is sampled, and
       * the bar is on the WORST frame, not on the settled one. */
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const sweepUp = async (dy) => {
        p.camPitch = 0; p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0);
        for (let i = 0; i < 20; i++) { p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0); await frame(); }
        let worst = -9, atDeg = 0, peakDeg = 0;
        for (let i = 0; i < 110; i++) {
          C.input.mouse.dy = dy;                  // the REAL look path
          await frame();
          p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0);
          const above = p.camPivot.y - p.position.y;
          const deg = -p.camPitch * 180 / Math.PI;
          if (deg > peakDeg) peakDeg = deg;
          if (above > worst) { worst = above; atDeg = deg; }
        }
        return { dy, maxPivotAboveFeet: +worst.toFixed(4), atPitchDeg: +atDeg.toFixed(1),
                 peakPitchDeg: +peakDeg.toFixed(1),
                 settledAboveFeet: +(p.camPivot.y - p.position.y).toFixed(4),
                 crouchAim: p.crouchAim, overBar: worst > 1.2 };
      };
      C.input.mouse.buttons |= 4;                 // still crouch-aiming
      const lookUps = [];
      for (const dy of [-40, -120, -400, -900]) lookUps.push(await sweepUp(dy));
      /* …and the STAGED pitch axis the judge asked for, verbatim ("stage
       * crouch+aim at camPitch -0.5 / -0.8 / -1.15 and assert pivotAboveFeet
       * <= 1.2 on every one"): each pitch is held for 40 frames from a settled
       * pitch-0 crouch-aim, so the step itself (the damp's worst transient)
       * and the settled value are both inside the sampled window. */
      const staged = [];
      for (const pitch of [-0.5, -0.8, -1.15]) {
        p.camPitch = 0; p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0);
        for (let i = 0; i < 20; i++) { p.camPitch = 0; p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0); await frame(); }
        let worst = -9;
        for (let i = 0; i < 40; i++) {
          p.camPitch = pitch;
          await frame();
          p.position.set(spot.x, p.position.y, spot.z); p.velocity.set(0, 0, 0);
          const above = p.camPivot.y - p.position.y;
          if (above > worst) worst = above;
        }
        staged.push({ camPitch: pitch, maxPivotAboveFeet: +worst.toFixed(4),
          settledAboveFeet: +(p.camPivot.y - p.position.y).toFixed(4), crouchAim: p.crouchAim });
      }
      /* …and the standing look-up must NOT be clamped: 1.06 is a crouch pivot,
       * and capping a standing one at 1.2 would quietly break the look-up
       * framing A32b measures.  This row proves the clamp is crouch-only. */
      C.input.mouse.buttons = 0;
      key('KeyC');                                     // second press stands her up
      await new Promise((r) => setTimeout(r, 400));
      const toggledOff = !p.crouching;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));
      C.input.mouse.buttons |= 4;
      const standing = await sweepUp(-400);
      C.input.mouse.buttons = 0;
      p.camPitch = 0;

      const maxLookUpPivot = Math.max(...lookUps.map((r) => r.maxPivotAboveFeet));
      const reachedClamp = lookUps.every((r) => r.peakPitchDeg >= 60);
      const heldCrouchAim = lookUps.every((r) => r.crouchAim === true);
      const standingFree = standing.maxPivotAboveFeet > 1.25;   // NOT clamped
      const stagedOK = staged.every((r) => r.maxPivotAboveFeet <= 1.2 && r.crouchAim === true);

      const pass = afterC.crouching === true && afterRelease.crouching === true
        && aim.crouching === true && aim.aiming === true && aim.crouchAim === true
        && aim.stealth === true && aim.pivotH <= 1.2 && aim.pivotAboveFeet <= 1.2
        && afterAim.crouching === true && toggledOff === true
        && maxLookUpPivot <= 1.2 && reachedClamp && heldCrouchAim && standingFree && stagedOK;
      return { pass, detail: { spot, afterC, afterRelease, aim, afterAim, toggledOff,
        stagedPitches: staged, stagedOK,
        lookUps, maxLookUpPivot: +maxLookUpPivot.toFixed(4), reachedClamp, heldCrouchAim,
        standingLookUp: standing, standingNotClamped: standingFree } };
    })()`,
  },
  /* ----------------------------------------------------------------- A29b */
  {
    id: 'A29b-slope-no-ghost', kind: 'action', lane: 'player-control',
    title: 'Real terrain, 8 slope bands x 2 headings: no ghosting on any hillside, and the boom stays off her head',
    criteria: 'Film shows the hero walking a real hillside, SOLID — no screen-door dither anywhere on body, '
      + 'hair, bow or quiver — at the normal chase distance. FAIL if she is translucent or dithered, if the '
      + 'lens is inside her head or shoulders, or if she is out of frame. (The steeper, camera-lifted case '
      + 'is shots/fix2-a29-face.png: same rule, 56 deg face, solid.)',
    setup: `__CTX__.input.enabled = true; document.getElementById('hud').style.display = 'none';`,
    settle: 700, timeout: 90000,
    assert: `(async () => {
      ${FREEZE}
      const C = __CTX__, p = C.player, T = C.terrain;
      freeze();
      const V = p.position.constructor, n = new V();

      /* A32b sweeps camera PITCH on flat ground.  This sweeps SLOPE on the
       * real heightfield, which is the case that regressed: descending points
       * the boom up-hill, cameraBoom's terrain march legitimately cuts it, and
       * a fade that reads any cut as an occluder dissolves her for the whole
       * descent.  A hillside is not an occluder — nothing here may fade her. */
      const BANDS = [[6, 10], [10, 15], [15, 20], [20, 26], [26, 33], [33, 42], [42, 52], [52, 70]];
      /* Anything the camera can legitimately hide behind: solid camera
       * colliders AND leaf canopy (the lens inside a tree fades her on
       * purpose).  Those rows are reported but not judged. */
      const hider = (c) => c.camera || c.kind === 'canopy';
      /* Two passes per band: a spot with 7 m of clear air around it FIRST, any
       * spot in the band second.  Same bars, same rows — but a boom that is no
       * longer cut by the hill reaches further back, so the un-vetted scan was
       * parking the lens inside a trunk on 9 of 16 rows and the gate ran out
       * of JUDGEABLE ones (clearRows 7, and it wants 10).  Vetting the staging
       * is not a softer bar; an unjudgeable row proves nothing either way. */
      const found = BANDS.map(() => null);
      for (let pass2 = 0; pass2 < 2; pass2++) {
        for (let x = -300; x <= 300 && found.some((f) => !f); x += 13) {
          for (let z = -300; z <= 300; z += 13) {
            if (Math.hypot(x, z) > 320) continue;
            T.getNormal(x, z, n);
            const d = Math.acos(Math.max(-1, Math.min(1, n.y))) * 180 / Math.PI;
            const b = BANDS.findIndex((r) => d >= r[0] && d < r[1]);
            if (b < 0 || found[b]) continue;
            if (!pass2 && C.collision.sphereQuery(
              x, T.getHeight(x, z) + 1, z, 7, [], hider).length) continue;
            found[b] = { x, z, deg: +d.toFixed(1), downhill: Math.atan2(n.x, n.z) };
          }
        }
      }
      const spots = found.filter(Boolean);
      if (spots.length < 6) return { pass: null, detail: { spots: spots.length, note: 'SKIP: terrain has too few slope bands' } };
      const rows = [];
      for (const s of spots) {
        for (const [tag, yawOff] of [['descending', 0], ['traversing', Math.PI / 2]]) {
          p.position.set(s.x, 0, s.z); p.velocity.set(0, 0, 0); p._snapToGround();
          p.heading = s.downhill + yawOff; p.camYaw = p.heading + Math.PI; p.camPitch = 0.10;
          p._relief = 0; p._pivotSeeded = false;
          C.input.keys.clear(); C.input.mouse.buttons = 0;
          let minFade = 1, minApplied = 1, minBoom = 9, maxRelief = 0, occ = 0;
          let terr = 0, solid = 0, minLensGap = 9;
          for (let i = 0; i < 16; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            p.camPitch = 0.10;
            if (i < 6) continue;                        // let the relief damp land
            const e = C.camera.position;
            minFade = Math.min(minFade, p.fade);
            minApplied = Math.min(minApplied, p._fadeCur);
            minBoom = Math.min(minBoom, p.boomLength);
            minLensGap = Math.min(minLensGap, e.distanceTo(p.camPivot));
            maxRelief = Math.max(maxRelief, p.camRelief);
            terr = Math.max(terr, p.terrainCut); solid = Math.max(solid, p.solidCut);
            occ = Math.max(occ, C.collision.sphereQuery(e.x, e.y, e.z, 1.1, [], hider).length);
          }
          rows.push({ deg: s.deg, tag, at: [s.x, s.z], occ,
            minFade: +minFade.toFixed(3), minApplied: +minApplied.toFixed(3),
            minBoom: +minBoom.toFixed(2), lensGap: +minLensGap.toFixed(2),
            reliefDeg: +(maxRelief * 180 / Math.PI).toFixed(1),
            terrainCut: +terr.toFixed(2), solidCut: +solid.toFixed(2) });
        }
      }

      const clear = rows.filter((r) => r.occ === 0);
      const ghosted = clear.filter((r) => r.minFade < 0.999 || r.minApplied < 0.99);
      /* Lens jam. Two bars, because the two cases are different: on ground she
       * can STAND on the relief must hold a real boom (1.2 m), while above the
       * 50 deg slide limit she is already sliding and the hill geometry changes
       * under the damp every frame — there the bar is only that the lens never
       * gets inside her head at all (1.0 m; it was 0.53 m before the relief). */
      const jammed = clear.filter((r) => r.lensGap < 1.0 || (r.deg <= 50 && r.lensGap < 1.2));
      // a hill may never be BOOKED as an occluder, whatever it does to the boom
      const misbooked = clear.filter((r) => r.solidCut > 0.01);

      /* Park her on the steepest face she can actually STAND on (over the 50 deg
       * slide limit she is gone before the shutter opens) and let her settle,
       * so the still is a real steady-state frame and not a freeze-frame. */
      const standable = spots.filter((s) => s.deg < 46);
      const steep = standable.length ? standable[standable.length - 1] : spots[spots.length - 1];
      p.position.set(steep.x, 0, steep.z); p.velocity.set(0, 0, 0); p._snapToGround();
      p.heading = steep.downhill; p.camYaw = steep.downhill + Math.PI; p.camPitch = 0.10;
      C.input.keys.add('KeyW');
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      C.input.keys.clear();
      for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r));
      const pe = C.camera.position;
      const parked = { deg: steep.deg, slope: +p.slopeDeg.toFixed(1), fade: +p.fade.toFixed(3),
                       boom: +p.boomLength.toFixed(2), reliefDeg: +(p.camRelief * 180 / Math.PI).toFixed(1),
                       occ: C.collision.sphereQuery(pe.x, pe.y, pe.z, 1.1, [], hider).length,
                       mats: p._mats.length,
                       matsLeftFaded: p._mats.filter((e) => e.u.value < 0.99).length };
      // the FILM itself is judged, so assert the frame that gets captured: with
      // nothing near the lens, every one of her materials must be fully opaque
      const filmSolid = parked.occ > 0 || (parked.fade > 0.999 && parked.matsLeftFaded === 0);

      const pass = clear.length >= 10 && ghosted.length === 0
        && jammed.length === 0 && misbooked.length === 0 && filmSolid;
      return { pass, detail: { filmSolid,
        slopeBands: spots.map((s) => s.deg), rows: rows.length, clearRows: clear.length,
        ghostedOnClearSlopes: ghosted.length, lensInsideHer: jammed.length,
        hillBookedAsOccluder: misbooked.length,
        minFadeOnClearSlopes: +Math.min(...clear.map((r) => r.minFade)).toFixed(3),
        minBoomOnClearSlopes: +Math.min(...clear.map((r) => r.minBoom)).toFixed(2),
        minLensGapM: +Math.min(...clear.map((r) => r.lensGap)).toFixed(2),
        maxReliefDeg: Math.max(...rows.map((r) => r.reliefDeg)),
        parked, worst: [...ghosted, ...jammed, ...misbooked].slice(0, 4), rowsAll: rows,
      } };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.core-platform-followup2.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_core_platform_followup2 = await (async () => {
/**
 * Round 4 gates — lane `core-platform-followup2` (runner integrity).
 *
 * These gate the HARNESS, not the build. Three bugs made the gate suite lie
 * about the game this round, and none of them was catchable by a page assert:
 *
 *   1. A gate whose page or browser died mid-run was counted as a FAIL and
 *      printed NO verdict line, so the summary said "1 fail" and named nothing.
 *   2. Every headless-Chrome relaunch abandoned a ~70 MB profile in $TMPDIR;
 *      dozens filled the disk and gates then failed for "no space left on
 *      device" — a runner bug wearing a build bug's clothes.
 *   3. Gates hard-coded Round 3's 8.2 m/s sprint. Round 4's canon is 6.8, so
 *      those gates could only be made green by putting the wrong speed back:
 *      a gate that enforces a bug.
 *
 * `kind: 'runner'` (see tools/gates.mjs) runs `check()` in node instead of in a
 * page: no browser, no screenshot, milliseconds. They flow through the same
 * `emit()` and the same report as every other gate, so the harness is now
 * checked by the suite every lane already runs.
 */

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(TOOLS, f), 'utf8');

/**
 * Strip comments before scanning source for thresholds. Every one of these
 * files documents the OLD numbers in its comments on purpose (that is how the
 * next reader learns why the bands are derived); a scanner that cannot tell a
 * comment from an assertion would fail on the explanation of the fix.
 */
const stripComments = (s) => String(s)
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');

/** Gates that assert a PLAYER LOCOMOTION speed and must derive it from the build. */
const LOCOMOTION_GATES = ['A3-sprint-speed', 'A12-clip-driven', 'A13-no-skate', 'A28-run-cadence'];

/* ------------------------- canon-speed scanning -------------------------- */

const REPO = path.join(TOOLS, '..');
/** Build source, by repo-relative path. Missing file reads as empty, never throws. */
const repoSrc = (rel) => {
  try { return readFileSync(path.join(REPO, rel), 'utf8'); } catch { return ''; }
};

/** Pull a `<decl> = { key: number, ... }` table out of a source file. */
function parseTable(src, decl) {
  const i = src.indexOf(decl);
  if (i < 0) return null;
  const open = src.indexOf('{', i);
  const close = src.indexOf('};', open);
  if (open < 0 || close < 0) return null;
  const out = {};
  for (const m of stripComments(src.slice(open + 1, close)).matchAll(/([A-Za-z_$][\w$]*)\s*:\s*(-?\d+(?:\.\d+)?)/g)) {
    out[m[1]] = +m[2];
  }
  return Object.keys(out).length ? out : null;
}

/** An identifier that holds a speed, and one that is already canon-derived. */
/* R5 (gates-perf): 'vel' must start a word or a camelCase hump — the Round-4 /vel/i also matched
 * `travellers` (A96's NPC count, `travellers >= 4`) and failed A81 on a count that is not a speed.
 * Every speed identifier the old pattern caught is still caught (speed, spd, vel, velocity, maxVel, mps). */
const SPEEDY = /speed|Speed|spd|Spd|(^|[^A-Za-z])vel|Vel|mps|Mps/;
const DERIVED = /SPRINT_MIN|SPRINT_MAX|JOG_MIN|SPD\./;
const LEFT = /([A-Za-z_$][\w.$]*)\s*(<=|>=|<|>)\s*(\d+(?:\.\d+)?)/g;
const RIGHT = /(\d+(?:\.\d+)?)\s*(<=|>=|<|>)\s*([A-Za-z_$][\w.$]*)/g;

/**
 * Fingerprints of Round 3's table — jog 4.6 / sprint 8.2 — and the band edges
 * the gates of that round shipped (7.5 and 9.5 for the sprint band, 7.38 for
 * 0.9x sprint). These are STALE on sight whatever the live canon happens to be:
 * they were derived from a table that no longer exists.
 */
const SUPERSEDED = [4.6, 8.2, 7.5, 7.38, 9.5];

const GATES = [
  {
    id: 'A79-runner-verdict-line', kind: 'runner', lane: 'core-platform-followup2',
    title: 'Every gate result prints exactly one verdict line naming id + status, including "browser lost"; every assert parses',
    timeout: 20000,
    check({ GATES: ALL } = {}) {
      /**
       * Part 1 — the real formatter against every terminal shape, including the
       * two that only ever occur when the browser dies and are therefore never
       * exercised by a green run. That is precisely why they broke unnoticed.
       */
      const shapes = {
        pass:        { id: 'X-pass', status: 'PASS', ms: 12, detail: { ok: true } },
        fail:        { id: 'X-fail', status: 'FAIL', ms: 12, detail: { got: 3 } },
        pending:     { id: 'X-pending', status: 'PENDING', ms: 1, detail: 'SKIP: api missing' },
        judge:       { id: 'X-judge', status: 'NEEDS-JUDGE', ms: 900 },
        lost:        { id: 'X-lost', status: 'FAIL', ms: 70487,
                       detail: { reason: 'browser lost', relaunches: 4, attempts: 3, lostRuns: 3 },
                       retried: true, error: 'Protocol error (Runtime.evaluate): Target closed' },
        escaped:     { id: 'X-escaped', status: 'FAIL', ms: 5,
                       detail: { reason: 'browser lost', relaunches: 1, escaped: true },
                       error: 'Target closed' },
        // A detail that cannot be JSON-serialised must still print a line.
        cyclic:      (() => { const d = { a: 1 }; d.self = d; return { id: 'X-cyclic', status: 'FAIL', ms: 3, detail: d }; })(),
        // A result missing everything optional must still print a line.
        bare:        { id: 'X-bare', status: 'FAIL' },
      };
      const lines = {};
      const broken = [];
      for (const [k, res] of Object.entries(shapes)) {
        let line;
        try { line = formatVerdict(res); } catch (err) { broken.push(`${k}: threw ${err.message}`); continue; }
        lines[k] = line;
        if (typeof line !== 'string' || !line.length) { broken.push(`${k}: empty line`); continue; }
        if (line.split('\n').length !== 1) broken.push(`${k}: ${line.split('\n').length} lines, must be exactly 1`);
        if (!line.includes(res.id)) broken.push(`${k}: line does not name the gate id`);
        if (!line.startsWith(`[${res.status}]`)) broken.push(`${k}: line does not lead with the status`);
      }
      // The specific contract for a lost browser: FAIL, the reason, the relaunch count.
      const lost = lines.lost || '';
      const lostOk = lost.startsWith('[FAIL] X-lost')
        && lost.includes('"reason":"browser lost"') && lost.includes('"relaunches":4')
        && lost.includes('retried:true');
      if (!lostOk) broken.push(`browser-lost line is wrong: ${lost}`);
      const escapedOk = (lines.escaped || '').includes('"reason":"browser lost"')
        && (lines.escaped || '').includes('"escaped":true');
      if (!escapedOk) broken.push(`escaped-throw line is wrong: ${lines.escaped}`);

      /**
       * Part 1b — the WRITE, not just the formatting. A correct line that never
       * reaches the terminal is the same bug as no line: `process.stdout` is
       * built with `kIgnoreErrors: true`, so ENOSPC, EAGAIN and a short write
       * are all swallowed. Observed on this box: a 133-gate run that counted
       * 133 in its summary and printed 36 verdict lines. So `writeLine` is
       * exercised against a real fd (whole line down, byte for byte) and
       * against a closed one (must REPORT the loss, not throw and not lie).
       */
      const wl = {};
      const tmpf = path.join(os.tmpdir(), `gate-verdict-selftest-${process.pid}.txt`);
      try {
        const fd = openSync(tmpf, 'w');
        const sample = formatVerdict(shapes.lost);
        wl.wrote = writeLine(sample, fd);
        closeSync(fd);
        wl.roundTrip = readFileSync(tmpf, 'utf8') === sample + '\n';
        // the fd is closed now: EBADF is unrecoverable and must come back false.
        // W0b fix round 3: a closed descriptor NUMBER can be reissued at once by another thread of this process (the
        // harness's run-monitor worker spawns lsof/ps every 2 s, and their pipes take the lowest free fds); then the write
        // lands in that pipe and returns true. Observed once in the fix-round-3 suite. The contract is unchanged (an
        // unwritable fd must be REPORTED); it is exercised on the closed fd when it is still closed, and always on a
        // descriptor number no process can hold (beyond OPEN_MAX), so the result never depends on another thread.
        let reused = false; try { fstatSync(fd); reused = true; } catch { reused = false; }
        wl.closedFdReusedByAnotherThread = reused;
        wl.reportsLoss = (reused || writeLine('nowhere', fd) === false) && writeLine('nowhere', 2 ** 30 - 1) === false;
      } catch (err) {
        wl.threw = String(err && err.message);
      } finally {
        rmSync(tmpf, { force: true });
      }
      if (wl.threw) broken.push(`writeLine self-test threw: ${wl.threw}`);
      if (!wl.wrote || !wl.roundTrip) broken.push('writeLine did not put the whole line on the fd, byte for byte');
      if (!wl.reportsLoss) broken.push('writeLine did not REPORT an unwritable fd — a dropped verdict line would be silent');

      /**
       * Part 2 — the structural guarantee. A formatter that prints correctly is
       * worth nothing if a code path can still push a result without calling
       * it, or throw out of the gate body entirely. Both happened. So: exactly
       * ONE `results.push` in the runner (the one inside `emit`), the gate body
       * wrapped by a catch that labels an escaped throw, and the report written
       * from a `finally` so the run that falls over is not the one run that
       * produces no report.
       */
      const src = read('gates.mjs');
      const bare = stripComments(src);
      const pushes = (bare.match(/results\.push\(/g) || []).length;
      const emitDecl = /const emit = \(res\) => \{\s*results\.push\(res\);\s*say\(formatVerdict\(res\)\);/.test(bare);
      /**
       * …and `say()` is durable: it writes through `writeLine`, counts what it
       * could not write, puts that count in the report and fails the run.
       * `console.log` anywhere on the verdict path is the bug coming back.
       */
      const durableStdout = /const say = \(text\) => \{/.test(bare)
        && /if \(writeLine\(text\)\) return;/.test(bare)
        && /droppedLines\+\+/.test(bare)
        && /droppedVerdictLines: droppedLines/.test(bare)
        && /COULD NOT BE WRITTEN/.test(bare)
        && !/console\.log\(formatVerdict/.test(bare);
      if (!durableStdout) broken.push('the verdict line is not written durably — a failed stdout write would be silent again');
      // A report that cannot be written must say so instead of unwinding past
      // the summary: observed as a run that printed its counts while
      // report.p<PORT>.json still held the PREVIOUS run's results.
      const reportWriteGuarded = /const wrote = \(f, body\)/.test(bare) && /REPORT WRITE FAILED/.test(bare);
      if (!reportWriteGuarded) broken.push('a failed report write can still unwind past the summary in silence');
      /**
       * …and the counts must add up to the run. `status: 'ERROR'` (a non-action
       * gate that threw) belonged to no bucket, so `31 gates: 17 pass, 8 fail,
       * 1 pending, 3 need judging` was a real summary of a 31-gate chunk in
       * which two gates timed out into arithmetic that summed to 29 and set no
       * exit code. The buckets must be derived from the results.
       */
      const countsTotal = /const tally = new Map\(\)/.test(bare)
        && /for \(const r of results\) tally\.set\(/.test(bare)
        && /UNKNOWN status/.test(bare)
        && /tally\.get\('ERROR'\)/.test(bare)
        && !/\$\{failed\.length\} fail/.test(bare);
      if (!countsTotal) broken.push('the summary buckets are hard-coded — a status outside them vanishes from the counts');
      const escapeGuard = /escaped: true/.test(bare);
      const reportInFinally = /\} finally \{[\s\S]*writeReport\(\);\s*\}/.test(bare);
      const emitsRunnerGate = /if \(gate\.kind === 'runner'\)/.test(bare);
      // A retried gate must not print the abandoned attempt's evidence.
      const retryReset = /delete res\[k\]/.test(bare)
        && /'consoleErrors'/.test(bare) && /'systemErrors'/.test(bare) && /'pass'/.test(bare);
      if (!retryReset) broken.push('retry does not clear every per-attempt field before the re-run');
      if (pushes !== 1) broken.push(`results.push appears ${pushes}x — every result must enter through emit()`);
      if (!emitDecl) broken.push('emit() no longer pushes-and-prints through formatVerdict');
      if (!escapeGuard) broken.push('no escaped-throw guard around the gate body');
      if (!reportInFinally) broken.push('writeReport() is not called from the finally');
      if (!emitsRunnerGate) broken.push('runner-kind gates are not dispatched');
      // …and the run says so out loud when a selected gate produced no verdict,
      // instead of leaving a summary that counts right and names nothing.
      const reconciles = /produced NO verdict line/.test(bare)
        && /gates\.filter\(\(g\) => !emitted\.has\(g\.id\)\)/.test(bare);
      if (!reconciles) broken.push('the run does not reconcile selected gates against emitted verdicts');
      /**
       * A lane file that will not parse is an UNRUN lane, not a missing one.
       * Observed live: two lane files broken at once, both still printed in the
       * "merged" line, and a summary reading `1 gates: 1 pass, 0 fail` while an
       * entire lane's gates did not exist. The failures must be collected, kept
       * out of the merged list, repeated after the counts, and put in the report.
       */
      const loadFailuresTracked = /const loadFailures = \[\]/.test(bare)
        && /loadFailures\.push\(/.test(bare)
        && /LANE FILE\(S\) DID NOT LOAD/.test(bare)
        && /loadedFiles\.length/.test(bare)
        && /loadFailures,[\s\S]{0,60}unrunGates/.test(bare);
      if (!loadFailuresTracked) broken.push('a lane file that fails to load can still leave the summary looking green');

      /**
       * Part 3 — every merged gate's assert/setup must PARSE, checked here in
       * milliseconds instead of discovered 90 seconds into a cold boot as a
       * confusing page error. These strings live inside template literals in
       * `gates.config.mjs`, so an innocent backtick in a comment silently turns
       * a gate body into garbage; the runner cannot tell that from a build
       * failure, and every lane pays a full boot to find out.
       */
      const unparseable = [];
      for (const g of (Array.isArray(ALL) ? ALL : [])) {
        for (const key of ['assert', 'setup']) {
          const body = g[key];
          if (typeof body !== 'string' || !body.trim()) continue;
          try {
            // eslint-disable-next-line no-new-func
            new Function(key === 'assert' ? `return (${body})` : body);
          } catch (err) {
            unparseable.push({ id: g.id, key, error: String(err.message).slice(0, 120) });
          }
        }
      }
      if (unparseable.length) {
        broken.push(`${unparseable.length} gate body/bodies do not parse: `
          + unparseable.map((u) => `${u.id}.${u.key}`).join(', '));
      }

      return {
        pass: broken.length === 0,
        detail: {
          shapesChecked: Object.keys(shapes).length,
          gateBodiesParsed: Array.isArray(ALL) ? ALL.length : 0,
          unparseable,
          resultsPushSites: pushes, emitDecl, escapeGuard, reportInFinally, retryReset, reconciles,
          durableStdout, reportWriteGuarded, countsTotal,
          loadFailuresTracked,
          lostLine: lines.lost, writeLineSelfTest: wl,
          broken,
        },
      };
    },
  },

  {
    id: 'A80-chrome-profile-hygiene', kind: 'runner', lane: 'core-platform-followup2',
    title: 'Chrome profiles are owned, removed on abrupt exit, reclaimed from orphaned browsers, and never reaped out from under a live run',
    timeout: 45000,
    check() {
      const problems = [];

      // --- both harnesses must ask for an explicit userDataDir --------------
      // Without this, puppeteer picks $TMPDIR/puppeteer_dev_chrome_profile-*
      // and only deletes it on a clean close — which neither harness can promise.
      for (const f of ['gates.mjs', 'screenshot.mjs']) {
        const bare = stripComments(read(f));
        // Inside the launch CALL, not merely somewhere in the file: a mutation
        // that deleted the key from the options object while leaving the
        // `const userDataDir = profileDir(...)` line above it went undetected
        // by a whole-file grep, and that is exactly the shape of the leak.
        if (!/puppeteer\.launch\(\s*\{[\s\S]{0,400}?userDataDir[\s\S]{0,200}?\}\s*\)/.test(bare)) {
          problems.push(`${f} does not pass userDataDir into puppeteer.launch()`);
        }
        if (!/disposeProfile\(/.test(bare)) problems.push(`${f} never disposes its profile`);
        if (!/installProfileCleanup\(\)/.test(bare)) problems.push(`${f} does not install the exit-handler cleanup`);
        if (!/sweepProfiles\(/.test(bare)) problems.push(`${f} does not sweep stale profiles at startup`);
      }
      // The relaunch path is the one that leaked most: a new profile per
      // relaunch, none of them ever closed cleanly.
      const gsrc = stripComments(read('gates.mjs'));
      if (!/async function launchBrowser\(\)[\s\S]{0,400}disposeProfile\(stale\)/.test(gsrc)) {
        problems.push('relaunch does not bin the previous profile');
      }
      /**
       * FIX ROUND 2 — the orphan path, statically. The leak that survived round 1
       * was `owner pid dead + SingletonLock naming a LIVE Chrome`: unreclaimable
       * by design, 5 trees x ~138 MB. Reclaiming it means killing a process, so
       * the three things that make that safe are asserted in the source itself,
       * not just inferred from the fixture passing:
       *   - identity comes from the command line (`--user-data-dir=<this dir>`
       *     plus the Chrome-for-Testing binary), which pid reuse cannot forge;
       *   - it is a SIGKILL of that proven tree, nothing broader;
       *   - puppeteer's root, whose owner is unknowable, still never gets killed.
       */
      const psrc = stripComments(read('chrome-profile.mjs'));
      if (!/CHROME_MARKER\s*=\s*'Chrome for Testing'/.test(psrc)) {
        problems.push('chrome-profile.mjs does not identify holders by the Chrome for Testing binary');
      }
      if (!/--user-data-dir=\$\{dir\}/.test(psrc)) {
        problems.push('chrome-profile.mjs does not prove a holder owns THIS directory from its command line');
      }
      if (!/process\.kill\(pid,\s*'SIGKILL'\)/.test(psrc)) {
        problems.push('chrome-profile.mjs never kills a proven-orphaned browser — the dir can never be reclaimed');
      }
      if (!/kind:\s*'managed'/.test(psrc) || !/kind:\s*'foreign'/.test(psrc)) {
        problems.push('chrome-profile.mjs lost the keep-it rules (live parent / unidentified holder)');
      }
      // The kill must be reachable ONLY from our own naming. If the puppeteer
      // branch ever learns to kill, a foreign puppeteer run on this box dies.
      const puppBranch = /puppeteer's own root[\s\S]{0,1400}?out\.freedMB = /.exec(psrc.slice(psrc.indexOf('sweepProfiles')))
        || /PUPPETEER\.test\(e\.name\)[\s\S]{0,900}?\n  }/.exec(psrc);
      // A scanner that matched nothing must not read as "clean" — that is how a
      // static assertion quietly stops asserting.
      if (!puppBranch) {
        problems.push('could not locate the puppeteer-root branch in chrome-profile.mjs — this check stopped checking');
      } else if (/killPids|SIGKILL/.test(puppBranch[0])) {
        problems.push('the sweep kills processes on puppeteer-named profiles, whose owner it cannot know');
      }
      if (!/swept\.reapedOrphans/.test(gsrc)) {
        problems.push('gates.mjs does not announce reaped orphan trees — a silent sweep is how this leak hid');
      }
      /**
       * The SECOND forever-keep in the same rule: once the kernel recycles the
       * dead owner's pid onto a stranger, `pidAlive(owner)` is true again and
       * the protect-live-lanes branch keeps the directory for good. Reaping it
       * is only safe on corroborating evidence, so the corroboration is
       * asserted in the source, not merely inferred from the fixture.
       */
      if (!/HARNESS_MARKERS/.test(psrc) || !/ownerIsHarness/.test(psrc)) {
        problems.push('chrome-profile.mjs cannot tell a live OWNER from a recycled pid — '
          + 'a stranger inheriting the pid pins that profile forever');
      }
      if (!/reapedRecycledOwner/.test(psrc)) {
        problems.push('chrome-profile.mjs does not report recycled-owner reaps — a silent reap is not auditable');
      }

      // --- live behaviour, in a sandbox of its own --------------------------
      // Both roots the sweep scans are redirected, so no other lane's live
      // profile is reachable from this gate however it fails.
      const sandbox = mkdtempSync(path.join(os.tmpdir(), 'cal-profile-selftest-'));
      let out = null;
      let fixtureUp = false;
      try {
        const r = spawnSync(process.execPath, [path.join(TOOLS, 'chrome-profile-selftest.mjs')], {
          encoding: 'utf8', timeout: 30000,
          env: {
            ...process.env,
            CAL_CHROME_PROFILE_ROOT: path.join(sandbox, 'root'),
            TMPDIR: path.join(sandbox, 'tmp'),
          },
        });
        const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('SELFTEST '));
        /**
         * The child being KILLED is not evidence about the profile code. Seven
         * lanes' suites share this box and a node start has been measured into
         * the seconds here; a timeout or a spawn error is infra, and this file's
         * own convention for "the thing I need is not available" is PENDING, not
         * a red build. A child that ran and answered wrongly still FAILs.
         */
        // …but only when the static half found nothing. A real source problem
        // is a FAIL whatever happened to the child.
        if (!line && (r.error || r.signal) && problems.length === 0) {
          return { pass: null, detail: {
            verdict: `SKIP: profile selftest child could not run (${r.signal || r.error?.message}) — infra, not a build failure`,
            sourceScanProblems: problems,
          } };
        }
        if (!line) {
          problems.push(`selftest produced no result (status ${r.status}): ${(r.stderr || '').slice(0, 300)}`);
        } else {
          out = JSON.parse(line.slice('SELFTEST '.length));
          const s = out.survived;
          // The leak: an old profile whose owner is gone.
          if (s.deadOld) problems.push('sweep left a stale OWNED profile behind — the leak is back');
          if (s.puppStale) problems.push("sweep left a stale puppeteer profile behind — pre-fix leaks are not reclaimed");
          // The danger: reaping a profile a running suite is using.
          if (!s.liveOwner) problems.push('sweep DELETED a profile whose owner process is alive');
          if (!s.deadYoung) problems.push('sweep deleted a profile younger than the age cut');
          if (!s.puppLocked) problems.push('sweep deleted a profile Chrome still holds the SingletonLock on');
          if (!out.createdUnderRoot) problems.push('profileDir() did not create the directory under the owned root');
          if (!out.disposeWorked) problems.push('disposeProfile() did not remove the directory');
          /**
           * Disposing a LOCKED profile must take its browser down first. The
           * runner SIGKILLs a wedged main and then deletes the directory; a
           * helper that outlives the main is reparented to init AND loses the
           * only evidence of what it was using, because the path its command
           * line names has just been removed. That is an orphan no sweep can
           * ever find — the leak, made permanently invisible. The selftest has
           * measured this since round 2 and nothing read it: until now the
           * fixture also returned the WRONG pid, so it read false forever.
           */
          if (out.disposeKilledHolder === false) {
            problems.push('disposeProfile() deleted a locked profile without killing its browser — '
              + 'that browser is now an orphan whose profile path no longer exists, unsweepable forever');
          }
          if (out.disposeRemovedHeld === false) {
            problems.push('disposeProfile() left a held profile on disk');
          }
          // The property only observable from out here: an abrupt
          // `process.exit(0)` still takes the profile with it.
          if (existsSync(out.abandoned)) {
            problems.push('a profile survived process.exit() — the exit handler does not clean up');
          }

          /**
           * FIX ROUND 2 — the orphan trio. `orphanHeld` is the case that filled
           * the disk (our dir, owner dead, a live Chrome reparented to init still
           * holding the lock); `orphanForeign` and `orphanManaged` are the two
           * ways killing could go wrong, and they are asserted just as hard —
           * a sweep that reaps the first by reaping everything is a worse bug
           * than the leak. All three are checked only when their holder actually
           * came up; a box that could not spawn them says so below.
           */
          const before = out.spawnedAliveBefore || {};
          const after = out.spawnedAliveAfter || {};
          fixtureUp = !!(before.orphan && before.foreign && before.managed)
            && !(out.spawnFailures || []).length;
          if (fixtureUp) {
            if (s.orphanHeld) {
              problems.push('sweep KEPT our profile whose owner is dead and whose Chrome is orphaned — '
                + 'this is the 691 MB case, unreclaimable by design');
            }
            if (!(out.swept?.reapedOrphans >= 1)) {
              problems.push(`sweep reported reapedOrphans=${out.swept?.reapedOrphans} — the orphan path did not run`);
            }
            /**
             * The reap must NOT have come from the age rule. A live Chrome writes
             * to its profile constantly, so the real orphans on this box read
             * minutes old forever; if this fixture only passes because it aged
             * past the cut, the gate is green on a case that never occurs.
             */
            if (!(out.orphanAgeMsAtSweep < out.maxAgeMs)) {
              problems.push(`orphan fixture was ${out.orphanAgeMsAtSweep}ms old against a ${out.maxAgeMs}ms cut — `
                + 'this run did not prove the reap is age-independent');
            }
            if (after.orphan) {
              problems.push('the orphaned Chrome tree is still running after the sweep — '
                + 'it keeps burning CPU and keeps its profile unreclaimable');
            }
            if (!(out.swept?.killedPids || []).includes(out.holders?.orphanPid)) {
              problems.push('sweep did not report the pid it killed — an invisible kill is not auditable');
            }
            if (!s.orphanForeign || !after.foreign) {
              problems.push('sweep reaped a profile held by a live NON-Chrome process (recycled pid) — '
                + 'identity is not being proved from the command line');
            }
            if (!s.orphanManaged || !after.managed) {
              problems.push('sweep killed a Chrome whose parent is alive — that is a RUNNING lane, not an orphan');
            }
          }

          /**
           * The recycled-owner case, asserted only when the stranger really is
           * in the process table — the sweep reads `ps` to decide and a table
           * it cannot read makes it KEEP, which is correct behaviour but proves
           * nothing. Both halves matter: the directory goes, and the innocent
           * process on the recycled pid does NOT.
           */
          if (out.recycledInPs && out.holders?.recycledPid) {
            if (s.recycledOwner !== false) {
              problems.push('sweep KEPT our profile whose owner pid was recycled onto an unrelated live '
                + 'process — nothing will ever reclaim it, same forever-leak as the orphan case');
            }
            if (!(out.swept?.reapedRecycledOwner >= 1)) {
              problems.push(`sweep reported reapedRecycledOwner=${out.swept?.reapedRecycledOwner} — that path did not run`);
            }
            if (out.recycledAliveAfter === false) {
              problems.push('sweep KILLED the unrelated process holding the recycled pid — '
                + 'it only owns a name collision, not a browser');
            }
            /**
             * Both failures at once. This is the state a directory reaches when
             * a lane is SIGKILLed and its pid is later recycled: the plainest
             * derelict there is, and the easiest to leave keeping forever by
             * treating "recycled" and "orphaned" as separate stories.
             */
            if (out.holders?.recycledOrphanPid) {
              if (s.recycledOrphan !== false) {
                problems.push('sweep KEPT a profile whose owner pid was recycled AND whose Chrome is '
                  + 'orphaned — the most derelict state a profile can reach, kept for failing twice');
              }
              if (out.recycledOrphanAliveAfter) {
                problems.push('the orphaned Chrome on the recycled-owner profile is still running');
              }
            }
          }
          // A live owner that IS one of our harnesses is a running lane and
          // must survive the recycled-owner branch it now passes through.
          if (s.liveOwner === false) {
            problems.push('sweep deleted the profile of a LIVE harness process');
          }
        }
      } finally {
        rmSync(sandbox, { recursive: true, force: true });
      }

      /**
       * A box too loaded to spawn three idle node processes has told us nothing
       * about the orphan path — but it has not told us the path is broken
       * either, and this file's convention for "the evidence is unavailable" is
       * PENDING. Only when everything else is clean: a real source problem is a
       * FAIL whatever the fixture managed to do.
       */
      if (out && !fixtureUp && problems.length === 0) {
        return { pass: null, detail: {
          verdict: 'SKIP: orphan fixtures could not be started on this box — orphan reaping unverified this run',
          spawnFailures: out.spawnFailures, spawnedAliveBefore: out.spawnedAliveBefore,
          sweep: out.swept, survived: out.survived,
        } };
      }

      return {
        pass: problems.length === 0,
        detail: {
          sweep: out?.swept ?? null,
          survived: out?.survived ?? null,
          disposedOnExit: out ? !existsSync(out.abandoned) : null,
          orphanReaped: fixtureUp ? {
            dirReaped: out.survived.orphanHeld === false,
            treeKilled: out.spawnedAliveAfter.orphan === false,
            killedPids: out.swept.killedPids,
            keptForeignHolder: out.survived.orphanForeign === true,
            keptManagedHolder: out.survived.orphanManaged === true,
            keptReasons: out.swept.kept,
            ageIndependent: `reaped at ${out.orphanAgeMsAtSweep}ms old, cut ${out.maxAgeMs}ms`,
          } : 'fixtures unavailable',
          recycledOwner: out?.recycledInPs ? {
            dirReaped: out.survived.recycledOwner === false,
            strangerSpared: out.recycledAliveAfter === true,
            reaped: out.swept.reapedRecycledOwner,
            compoundDirReaped: out.survived.recycledOrphan === false,
            compoundTreeKilled: out.recycledOrphanAliveAfter === false,
          } : 'stranger not visible in ps — unverified this run',
          disposeKillsHolder: out ? out.disposeKilledHolder : null,
          problems,
        },
      };
    },
  },

  /* -------------------------------------------------- A81-canon-speed-bands */
  {
    id: 'A81-canon-speed-bands', kind: 'runner', lane: 'core-platform-followup2',
    title: 'Canon speeds stand: no gate asserts a locomotion band the live canon cannot satisfy, and every locomotion gate derives its bands from player.speeds',
    timeout: 20000,
    check({ GATES: ALL } = {}) {
      const gates = Array.isArray(ALL) ? ALL : [];
      if (!gates.length) return { pass: null, detail: 'SKIP: runner passed no gate list' };

      /**
       * PART 1 — read the canon out of the BUILD, never out of this gate.
       *
       * A gate that froze `6.8` in its own source would be the very bug it is
       * meant to catch, one level up. `player.speeds` is `SPEEDS` in
       * src/entities/player.js; the animator retimes its clips against
       * `CANON_SPEEDS` in src/entities/anim/clipLibrary.js. Two tables means
       * two canons and no gate can tell which one is real, so a disagreement
       * on any shared key is a FAIL in its own right.
       */
      const canon = parseTable(repoSrc('src/entities/player.js'), 'const SPEEDS');
      const clipCanon = parseTable(repoSrc('src/entities/anim/clipLibrary.js'), 'const CANON_SPEEDS');
      if (!canon || !(canon.sprint > 0) || !(canon.jog > 0)) {
        return { pass: null, detail: 'SKIP: could not read SPEEDS out of src/entities/player.js — player-control owns the canon table' };
      }
      const canonSplit = [];
      if (clipCanon) {
        for (const k of Object.keys(canon)) {
          if (clipCanon[k] !== undefined && Math.abs(clipCanon[k] - canon[k]) > 1e-6) {
            canonSplit.push(`${k}: player.js ${canon[k]} vs clipLibrary.js ${clipCanon[k]}`);
          }
        }
      }

      /**
       * PART 2 — classify every speed literal in every gate against that canon.
       *
       * The window is 4–12 m/s. Below 4 lives a pile of legitimate absolute
       * bars — the 3 m/s slope cap, a 0.25 m/s idle threshold — which are not
       * canon-relative. Above 12 is nothing a character does on foot.
       *
       *   STALE  — the literal cannot be satisfied by a canon-speed build, or
       *            is a fingerprint of Round 3's superseded table. A gate like
       *            this can only be made green by putting the wrong speed
       *            back, so it FAILS, always, whoever owns it.
       *   FROZEN — the literal is a hand-derived band that the live canon
       *            still satisfies (a lower bar at 0.85–0.99x a canon speed,
       *            an upper bar at 1.01–1.25x). It asserts the right thing
       *            today and goes STALE — this gate red, by name — the moment
       *            the canon moves more than ~10%. It is reported every run
       *            with its owning lane and the one-line fix. It is a FAIL,
       *            with no tolerance, in a gate this lane owns or in one of
       *            the four gates whose whole subject IS the speed.
       */
      const scan = (g) => {
        const src = stripComments(`${g.assert || ''} ${g.setup || ''}`);
        const out = [];
        for (const m of src.matchAll(LEFT)) {
          const [text, ident, op, num] = [m[0].trim(), m[1], m[2], +m[3]];
          if (!SPEEDY.test(ident) || DERIVED.test(ident) || num < 4 || num > 12) continue;
          out.push({ text, ident, value: num, isLower: op === '>' || op === '>=' });
        }
        for (const m of src.matchAll(RIGHT)) {
          const [text, num, op, ident] = [m[0].trim(), +m[1], m[2], m[3]];
          if (!SPEEDY.test(ident) || DERIVED.test(ident) || num < 4 || num > 12) continue;
          // `4.6 < speed` is a LOWER bound on the identifier: flip the operator.
          out.push({ text, ident, value: num, isLower: op === '<' || op === '<=' });
        }
        const seen = new Set();
        return out.filter((h) => !seen.has(h.text) && seen.add(h.text));
      };

      const classify = (h, table = canon) => {
        for (const s of SUPERSEDED) {
          if (Math.abs(h.value - s) <= 0.02) {
            return { ...h, verdict: 'stale', why: `${h.value} is Round 3's superseded speed table` };
          }
        }
        let best = null;
        for (const [band, c] of Object.entries(table)) {
          const ratio = h.value / c;
          const ok = h.isLower ? (ratio >= 0.85 && ratio <= 0.99) : (ratio >= 1.01 && ratio <= 1.25);
          if (!ok) continue;
          // tightest bar wins: the highest reachable floor, the lowest ceiling
          if (!best || (h.isLower ? ratio > best.ratio : ratio < best.ratio)) best = { band, ratio };
        }
        if (!best) {
          return { ...h, verdict: 'stale', why: h.isLower
            ? `${h.value} is not a reachable floor for any canon speed (jog ${table.jog}, sprint ${table.sprint})`
            : `${h.value} is not a meaningful ceiling for any canon speed (jog ${table.jog}, sprint ${table.sprint})` };
        }
        const derived = h.isLower
          ? `${h.ident} > ${best.band === 'sprint' ? 'SPRINT_MIN' : 'JOG_MIN'}`
          : `${h.ident} < SPRINT_MAX`;
        return { ...h, verdict: 'frozen', band: best.band, ratio: +best.ratio.toFixed(3),
                 fix: `import { CANON_SPEEDS } from './gate-speeds.mjs', splice it into the gate body, and write \`${derived}\` instead of \`${h.text}\`` };
      };

      const stale = [], frozen = [];
      for (const g of gates) {
        // The gate that asserts the canon table itself must name the numbers.
        if (g.id === 'A28b-canon-speeds') continue;
        // No tolerance where the speed IS the subject, or where this lane can fix it.
        const strict = g.lane === 'core-platform-followup2' || LOCOMOTION_GATES.includes(g.id);
        for (const raw of scan(g)) {
          const h = classify(raw);
          const row = { id: g.id, lane: g.lane || null, hit: h.text };
          if (h.verdict === 'stale') stale.push({ ...row, why: h.why });
          else if (strict) stale.push({ ...row, why: `frozen literal in a gate that must derive its band (${h.ratio}x canon ${h.band})`, fix: h.fix });
          else frozen.push({ ...row, band: h.band, ratio: h.ratio, satisfiedBy: canon[h.band], fix: h.fix });
        }
      }

      /**
       * PART 3 — the classifier itself, against literals whose verdict is
       * known. Without this, "no stale literals" is indistinguishable from "the
       * scanner matched nothing", which is how a scan gate rots into a no-op.
       */
      const FIXTURE = [
        ['spd > 7.5', 'stale'], ['speed > 8.2', 'stale'], ['speed < 9.5', 'stale'],
        ['moveSpeed > 4', 'stale'], ['speed >= 7.38', 'stale'], ['vel < 4.6', 'stale'],
        ['8.2 < speed', 'stale'], ['speed > 11.9', 'stale'],
        ['speed > 6.1', 'frozen'], ['moveSpeed >= 6.12', 'frozen'],
        ['p.moveSpeed > SPRINT_MIN', 'clean'], ['speed < SPRINT_MAX', 'clean'],
        ['spd > SPD.sprint * 0.9', 'clean'], ['speed > 0.25', 'clean'],
        ['speed < 3', 'clean'], ['hairHz > 4.5', 'clean'],
      ];
      const misclassified = [];
      for (const [src, want] of FIXTURE) {
        const hits = scan({ assert: src });
        const got = !hits.length ? 'clean' : classify(hits[0]).verdict;
        if (got !== want) misclassified.push(`${src} -> ${got}, expected ${want}`);
      }

      /**
       * ...and the DRIFT property, asserted rather than promised. Tolerating a
       * frozen-but-satisfied literal is only defensible if this gate provably
       * turns on it the moment the canon moves — otherwise "frozen" is just a
       * quieter word for "waved through". Every literal this run tolerated is
       * re-classified against a canon table scaled 2x and 0.5x; each MUST come
       * back stale, or the tolerance is unearned and the gate fails.
       */
      const undetectedDrift = [];
      for (const k of [2, 0.5]) {
        const moved = Object.fromEntries(Object.entries(canon).map(([b, v]) => [b, v * k]));
        for (const f of frozen) {
          const hits = scan({ assert: f.hit });
          const got = !hits.length ? 'clean' : classify(hits[0], moved).verdict;
          if (got !== 'stale') {
            undetectedDrift.push(`${f.id} \`${f.hit}\` still ${got} at ${k}x canon (sprint ${moved.sprint}) — this gate would not catch the drift`);
          }
        }
      }

      /** PART 4 — the four gates that assert a locomotion speed must derive it. */
      const missing = [], derives = {};
      for (const id of LOCOMOTION_GATES) {
        const g = gates.find((x) => x.id === id);
        if (!g) { derives[id] = 'absent'; continue; }
        const src = `${g.assert || ''} ${g.setup || ''}`;
        const ok = /__CTX__\.player\.speeds/.test(src) && /SPD\.(sprint|jog)/.test(src);
        derives[id] = ok;
        if (!ok) missing.push(id);
      }

      return {
        pass: stale.length === 0 && missing.length === 0 && misclassified.length === 0
          && canonSplit.length === 0 && undetectedDrift.length === 0,
        detail: {
          canon, gatesScanned: gates.length, derives,
          staleLiterals: stale,
          canonSplit,
          classifierSelfTest: misclassified.length ? misclassified : `${FIXTURE.length}/${FIXTURE.length} ok`,
          driftDetection: undetectedDrift.length ? undetectedDrift
            : `${frozen.length} tolerated literal(s) all classify stale at 2x and 0.5x canon`,
          frozenButSatisfied: frozen,
          note: frozen.length
            ? `${frozen.length} hand-derived literal(s) still satisfied by the live canon — owned by another lane, listed with the one-line fix; this gate goes RED by name the moment the canon moves past them`
            : 'every locomotion band derives from the published player.speeds',
        },
      };
    },
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.memory.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_memory = await (async () => {
/**
 * Round 4 gates — lane `memory-attribution` (port 5208).
 *
 * WHY THIS FILE EXISTS. `A90-memory-stability` fails on ONE term — textures —
 * and `A90-memory-stability-expansion` fails on ONE term — the population node
 * budget. Both numbers are aggregates: `renderer.info.memory.textures` is a
 * whole-process counter and `populationAudit().nodes` is a whole-roster
 * counter, so neither can say WHICH module produced the growth. Four rounds of
 * memory work on this repo have been spent guessing at that from deltas (the
 * round-3 verdict blamed corpse reclaim for what turned out to be an uncapped
 * population), and a guess costs a lane a day.
 *
 * So this lane does not add another aggregate. It adds an ATTRIBUTION.
 *
 * THREE INSTRUMENTS, because the counter A90 fails on is not the one a
 * constructor hook can see:
 *
 *   1. ALLOCATION. Every `THREE.Texture` / `BufferGeometry` / `Material` /
 *      `Object3D` construction and every `Object3D.prototype.add` is tagged
 *      with the first `/src/` frame on its stack — which, against the Vite dev
 *      server the gates run on, is the owning module AND LINE — and every
 *      `dispose()` is credited back to the module that allocated the thing
 *      being disposed.
 *
 *   2. UPLOAD. `renderer.info.memory.textures` does NOT count constructions:
 *      three increments it when a texture is first uploaded to the GPU
 *      (three.module.js:24825) and decrements it on dispose (:24500). Measured
 *      on this port, ten kills constructed **11** textures and moved that
 *      counter by **+25** — so two thirds of what A90 fails on was never
 *      allocated inside its window at all. `info.memory.textures` and
 *      `.geometries` are therefore replaced with accessors for the duration of
 *      the gate, which count uploads and frees separately. An aggregate that
 *      can move for two opposite reasons has to be split before it can be
 *      acted on.
 *
 *   3. REACHABILITY. A texture that is uploaded and no longer reachable from
 *      anything the app owns can never be disposed — three will hold its GPU
 *      memory until the context is lost, and `info.memory.textures` will never
 *      come back down. The sweep walks the scene, every donor model, every
 *      machine's `_rigOwned` set and LOD chain, combat's owned resources and
 *      every render target it can find, remembers where each texture was last
 *      seen, and reports the ones that have fallen out of all of them. That
 *      "last holder" string is the actionable half: it names the subsystem
 *      that dropped the reference without disposing.
 *
 * HOW THE CONSTRUCTORS ARE HOOKED WITHOUT TOUCHING `src/`. three r169 sets
 * `this.isTexture = true` / `isBufferGeometry` / `isMaterial` / `isObject3D` as
 * the first statement of each constructor body (three.module.js:2031, 10556,
 * 9167, 7223 — instance assignments, not prototype flags). An accessor defined
 * on the prototype therefore intercepts construction itself: the setter records
 * the allocation and then re-defines the flag as an own data property on the
 * instance, so every later read is the plain own-property read three expects
 * and nothing downstream can tell the difference. The prototypes are found by
 * walking up from a live instance to the proto that OWNS a known method
 * (`traverse` / `setAttribute` / `setValues` / `updateMatrix`) rather than by
 * `constructor.name`, because Vite's dev transform renames the classes
 * (`_Object3D`, `_Texture` — measured on this port).
 *
 * The technique is the one `combat-memory` used for the DOM
 * (`docs/ROUND4-COMBAT-MEMORY.md`, `DOM_WATCH`): wrap the allocator, key the
 * record by the first `/src/` frame, and self-test the instrument inside the
 * gate so a detector that has silently stopped working FAILS instead of
 * reporting zeroes forever.
 *
 * NOTHING IS LEFT ON IN PRODUCTION. Every hook lives in this file, is installed
 * from the gate's own assert, and is removed by `stop()` in a `finally`. No
 * file under `src/` is instrumented.
 *
 * NO PER-FRAME ALLOCATION. The instrument allocates one `Error` per TRACKED
 * ALLOCATION, never per frame, with `Error.stackTraceLimit` clamped to 16 while
 * it is installed; `Object3D.prototype.add` IS on the frame path, so its stack
 * tagging runs on a hard budget and says so in the report when the budget runs
 * out. Samples are `WeakRef`s behind a cap, so the instrument can neither
 * retain what it is measuring nor grow without bound. The census walks are
 * on-demand snapshots — three per run — never in the loop.
 */


const INPUT_ON = '__CTX__.input.enabled = true;';

/**
 * THE INSTRUMENT. Page-context source, installed by the gate and removed in a
 * `finally`. Written without template literals and without `${}` so it can be
 * embedded in a gate's own template literal unescaped; the only backslash in
 * here is the `\\n` that splits a stack, for the same reason.
 */
const MEM_INSTRUMENT = `
function installMemInstrument() {
  var C = __CTX__;
  var scene = C.scene;
  var renderer = C.renderer || (C.engine && C.engine.renderer);

  /* ---------- find the base prototypes from live instances ---------- */
  function protoOwning(obj, key) {
    var p = Object.getPrototypeOf(obj);
    while (p && !Object.prototype.hasOwnProperty.call(p, key)) p = Object.getPrototypeOf(p);
    return p;
  }
  var anyGeo = null, anyMat = null, anyTex = null;
  scene.traverse(function (o) {
    if (!anyGeo && o.geometry && o.geometry.isBufferGeometry) anyGeo = o.geometry;
    var m = o.material;
    var ms = Array.isArray(m) ? m : (m ? [m] : []);
    for (var i = 0; i < ms.length; i++) {
      if (!anyMat) anyMat = ms[i];
      if (!anyTex) {
        for (var k in ms[i]) { var v = ms[i][k]; if (v && v.isTexture) { anyTex = v; break; } }
      }
    }
    if (!anyTex && o.isSkinnedMesh && o.skeleton && o.skeleton.boneTexture) anyTex = o.skeleton.boneTexture;
  });
  var P = {
    objects: protoOwning(scene, 'traverse'),
    geometries: anyGeo ? protoOwning(anyGeo, 'setAttribute') : null,
    materials: anyMat ? protoOwning(anyMat, 'setValues') : null,
    textures: anyTex ? protoOwning(anyTex, 'updateMatrix') : null,
  };
  var FLAG = { objects: 'isObject3D', geometries: 'isBufferGeometry', materials: 'isMaterial', textures: 'isTexture' };
  var KINDS = ['textures', 'geometries', 'materials', 'objects'];
  var missing = [];
  for (var ki = 0; ki < KINDS.length; ki++) if (!P[KINDS[ki]]) missing.push(KINDS[ki]);

  /* ---------- owner tagging: the first /src/ frame on the stack ---------- */
  var prevLimit = Error.stackTraceLimit;
  Error.stackTraceLimit = 16;
  var inSelfTest = false;
  var NUM = /^[0-9]+$/;
  /** our own frames, so 'via' names the THREE.js call, not the instrument */
  var MINE = ['siteOf', 'installMemInstrument', 'Object.set', 'rec ', '.rec', 'wrapDispose'];
  function isMine(L) {
    for (var i = 0; i < MINE.length; i++) if (L.indexOf(MINE[i]) >= 0) return true;
    return false;
  }
  function parseSrc(L) {
    var a = L.indexOf('/src/');
    if (a < 0) return null;
    var e = a;
    while (e < L.length && ' )?'.indexOf(L[e]) < 0) e++;
    var path = L.slice(a, e);
    var end = L.indexOf(')', e);
    if (end < 0) end = L.length;
    var parts = L.slice(e, end).split(':');
    var ln = parts.length >= 2 ? parts[parts.length - 2] : '';
    return { path: path, loc: NUM.test(ln) ? path + ':' + ln : path };
  }
  function siteOf() {
    if (inSelfTest) return { owner: '(selftest)', loc: '(selftest)', via: '' };
    var st;
    try { st = (new Error()).stack || ''; } catch (e) { return { owner: '(nostack)', loc: '(nostack)', via: '' }; }
    var lines = st.split('\\n');
    var via = '';
    for (var i = 1; i < lines.length; i++) {
      var L = lines[i];
      var s = parseSrc(L);
      if (!s) {
        if (!via && !isMine(L)) {
          var at = L.indexOf('at ');
          if (at >= 0) via = L.slice(at + 3).split(' (')[0].slice(0, 56);
        }
        continue;
      }
      return { owner: s.path, loc: s.loc, via: via };
    }
    return { owner: '(no-src-frame)', loc: '(no-src-frame)', via: via };
  }

  /* ---------- per-owner ledgers ---------- */
  var REF_CAP = 24000;                       // the instrument may not grow without bound
  var ledger = {};                           // kind -> owner -> { created, disposed, locs, vias }
  var refs = {};                             // kind -> [{ r:WeakRef, owner, seq }]
  var capped = {};
  var seq = 0;
  for (var q = 0; q < KINDS.length; q++) { ledger[KINDS[q]] = Object.create(null); refs[KINDS[q]] = []; capped[KINDS[q]] = 0; }
  var ownerOfObj = new WeakMap();
  var disposedOnce = new WeakSet();
  /**
   * Texture ids that went through dispose(), kept BY ID and not by identity.
   * A texture that was disposed and then garbage collected is indistinguishable
   * from one that was collected without ever being disposed once the object is
   * gone — and the first cut of this instrument called seven correctly-reclaimed
   * bone textures "collected while uploaded" for exactly that reason. An id
   * survives the object.
   */
  var disposedTexIds = new Set();
  var adds = Object.create(null);
  var removes = Object.create(null);

  /** id -> { ref, holder, uploaded, owner } for every texture ever SEEN */
  var texSeen = new Map();

  function rec(kind, obj) {
    var s = siteOf();
    var L = ledger[kind];
    var e = L[s.owner];
    if (!e) e = L[s.owner] = { created: 0, disposed: 0, locs: Object.create(null), vias: Object.create(null) };
    e.created++;
    e.locs[s.loc] = (e.locs[s.loc] || 0) + 1;
    if (s.via) e.vias[s.via] = (e.vias[s.via] || 0) + 1;
    try { ownerOfObj.set(obj, s.owner); } catch (err) { /* frozen/exotic */ }
    var arr = refs[kind];
    if (arr.length < REF_CAP) arr.push({ r: new WeakRef(obj), owner: s.owner, seq: seq++ });
    else capped[kind]++;
    if (kind === 'textures') {
      // the id is assigned one statement later, so register on the next turn
      var self = obj;
      Promise.resolve().then(function () {
        try { if (!texSeen.has(self.id)) texSeen.set(self.id, { ref: new WeakRef(self), holder: 'created by ' + s.loc, uploaded: false, owner: s.owner }); } catch (er) {}
      });
    }
  }

  /* ---------- constructor hooks ---------- */
  var undo = [];
  for (var h = 0; h < KINDS.length; h++) {
    (function (kind) {
      var proto = P[kind];
      if (!proto) return;
      var flag = FLAG[kind];
      var had = Object.getOwnPropertyDescriptor(proto, flag);
      Object.defineProperty(proto, flag, {
        configurable: true,
        enumerable: false,
        get: function () { return true; },
        set: function (v) {
          Object.defineProperty(this, flag, { value: v, writable: true, enumerable: true, configurable: true });
          try { rec(kind, this); } catch (e) { /* never break the build under test */ }
        },
      });
      undo.push(function () {
        if (had) Object.defineProperty(proto, flag, had); else delete proto[flag];
      });
    }(KINDS[h]));
  }

  /* ---------- dispose hooks (credit the disposal to the allocator) ---------- */
  function wrapDispose(kind) {
    var proto = P[kind];
    if (!proto || typeof proto.dispose !== 'function') return;
    var orig = proto.dispose;
    proto.dispose = function () {
      try {
        if (!disposedOnce.has(this)) {
          disposedOnce.add(this);
          if (kind === 'textures' && typeof this.id === 'number') disposedTexIds.add(this.id);
          var owner = ownerOfObj.get(this);
          var L = ledger[kind];
          var key = owner === undefined ? '(allocated before the window)' : owner;
          var e = L[key];
          if (!e) e = L[key] = { created: 0, disposed: 0, locs: Object.create(null), vias: Object.create(null) };
          e.disposed++;
        }
      } catch (e) { /* ignore */ }
      return orig.apply(this, arguments);
    };
    undo.push(function () { proto.dispose = orig; });
  }
  wrapDispose('textures'); wrapDispose('geometries'); wrapDispose('materials');

  /**
   * Object3D.prototype.add / remove, ON A BUDGET — unlike a constructor this
   * one IS on the frame path (effects park and unpark meshes every frame), so
   * tagging every call with a stack would put an Error allocation in the frame
   * loop, the exact thing this lane exists to stop. The first ADD_BUDGET calls
   * are attributed; past that they are counted without a stack and the report
   * says how many, so a run can never be skewed without admitting it.
   */
  var ADD_BUDGET = 20000;
  var addTagged = 0, addsUnattributed = 0, removesUnattributed = 0;
  if (P.objects) {
    var origAdd = P.objects.add;
    var origRemove = P.objects.remove;
    P.objects.add = function () {
      if (addTagged < ADD_BUDGET) {
        addTagged++;
        try { var s = siteOf(); adds[s.owner] = (adds[s.owner] || 0) + 1; } catch (e) {}
      } else addsUnattributed++;
      return origAdd.apply(this, arguments);
    };
    P.objects.remove = function () {
      if (addTagged < ADD_BUDGET) {
        addTagged++;
        try { var s2 = siteOf(); removes[s2.owner] = (removes[s2.owner] || 0) + 1; } catch (e) {}
      } else removesUnattributed++;
      return origRemove.apply(this, arguments);
    };
    undo.push(function () { P.objects.add = origAdd; P.objects.remove = origRemove; });
  }

  /**
   * UPLOAD / FREE COUNTERS. \`info.memory.textures\` is incremented by three on
   * upload and decremented on dispose, so a single delta cannot tell "we drew
   * something new" from "we leaked something old". Replace the two fields with
   * accessors and count the two directions separately.
   */
  var mem = renderer.info.memory;
  var texVal = mem.textures, geoVal = mem.geometries;
  var flux = { texUp: 0, texDown: 0, geoUp: 0, geoDown: 0 };
  Object.defineProperty(mem, 'textures', {
    configurable: true, enumerable: true,
    get: function () { return texVal; },
    set: function (v) { if (v > texVal) flux.texUp += v - texVal; else flux.texDown += texVal - v; texVal = v; },
  });
  Object.defineProperty(mem, 'geometries', {
    configurable: true, enumerable: true,
    get: function () { return geoVal; },
    set: function (v) { if (v > geoVal) flux.geoUp += v - geoVal; else flux.geoDown += geoVal - v; geoVal = v; },
  });
  undo.push(function () {
    Object.defineProperty(mem, 'textures', { value: texVal, writable: true, enumerable: true, configurable: true });
    Object.defineProperty(mem, 'geometries', { value: geoVal, writable: true, enumerable: true, configurable: true });
  });

  /** has three actually uploaded this texture to the GPU? (three.module.js:24790) */
  function uploaded(t) {
    try { var p = renderer.properties.get(t); return !!(p && p.__webglInit); } catch (e) { return false; }
  }

  /* ---------- the reachability sweep ---------- */
  function liveMachineRoots() {
    var s = new Set();
    var list = (/* r5-all-machines: census */ C.machines && C.machines.list) || [];
    for (var i = 0; i < list.length; i++) if (list[i].root) s.add(list[i].root);
    return s;
  }
  function holderKey(o, liveRoots) {
    var n = o, top = o, hops = 0;
    while (n && hops < 64) {
      if (liveRoots.has(n)) return 'live-machine-root';
      if (n.parent === scene) top = n;
      n = n.parent; hops++;
    }
    return (top && (top.name || top.type)) || '(detached)';
  }
  /**
   * THE ROOTS BOTH CENSUSES WALK.
   *
   * The named list is the one this lane wrote by hand, and a hand-written list
   * of subsystems is exactly the gap docs/ROUND4-MEMORY.md §7 admits: a module
   * that invents a cache the sweep does not know about gets its LIVE contents
   * counted as unreachable (a false accusation), and a container it grows
   * forever never appears in the census at all (a missed leak). Sixteen lanes
   * add subsystems to \`__CTX__\` while this gate is not looking, so the list is
   * now a FLOOR, not the definition: every other own key of \`__CTX__\` that
   * holds an object is swept too.
   *
   * Only four keys are skipped, and each for a reason that is not "we did not
   * think of it": \`scene\` is walked first and with per-object holder keys, so
   * re-walking it here would relabel every texture in the world with a worse
   * name; \`renderer\` keeps its GPU objects in WeakMaps a key walk cannot see;
   * \`camera\` is in the scene; \`THREE\` is the library namespace and walking it
   * would spend the whole visit budget on class prototypes.
   *
   * The roots actually used are reported (\`sampling.sweptRoots\`), so the table
   * can never quietly narrow.
   */
  var SUBSYS_NAMED = ['machines', 'combat', 'hud', 'focus', 'audio', 'interactables', 'items',
    'progression', 'spatial', 'collision', 'nav', 'hitHulls', 'props', 'fauna', 'npcs',
    'studio', 'environment', 'vegetation', 'terrain', 'player', 'engine', 'anim', 'menus'];
  var SUBSYS_SKIP = { scene: 1, renderer: 1, camera: 1, THREE: 1 };
  var SUBSYS = SUBSYS_NAMED.slice();
  var SUBSYS_DISCOVERED = [];
  try {
    var ctxKeys = Object.keys(C);
    for (var cki = 0; cki < ctxKeys.length; cki++) {
      var ck = ctxKeys[cki];
      if (SUBSYS_SKIP[ck] || SUBSYS.indexOf(ck) >= 0) continue;
      var cv;
      try { cv = C[ck]; } catch (e) { continue; }
      if (!cv || typeof cv !== 'object') continue;
      SUBSYS.push(ck);
      SUBSYS_DISCOVERED.push(ck);
    }
  } catch (e) { /* exotic ctx — the named floor still holds */ }

  /**
   * Everything the app can still reach a texture through. The scene is the
   * obvious one; the rest are the places a texture legitimately lives while
   * OFF the scene graph, and a sweep that missed them would report healthy
   * assets as leaks.
   */
  function sweep() {
    var liveRoots = liveMachineRoots();
    var found = new Map();
    var geoFound = new Set();
    var visited = new Set();
    function note(t, holder) {
      if (!t || !t.isTexture || found.has(t.id)) return;
      found.set(t.id, holder);
      var prev = texSeen.get(t.id);
      texSeen.set(t.id, { ref: new WeakRef(t), holder: holder, uploaded: uploaded(t), owner: prev ? prev.owner : null });
    }
    function noteGeo(g) { if (g && g.isBufferGeometry) geoFound.add(g.id); }
    function scanMaterial(m, holder) {
      if (!m) return;
      for (var k in m) { var v = m[k]; if (v && v.isTexture) note(v, holder); }
    }
    function scanRoot(root, label, useKey) {
      if (!root || !root.traverse) return;
      root.traverse(function (o) {
        var holder = useKey ? holderKey(o, liveRoots) : label;
        noteGeo(o.geometry);
        var ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (var i = 0; i < ms.length; i++) scanMaterial(ms[i], holder);
        if (o.isSkinnedMesh && o.skeleton && o.skeleton.boneTexture) note(o.skeleton.boneTexture, holder + ' [boneTexture]');
      });
    }
    function deep(v, label, depth) {
      if (!v || depth < 0 || typeof v !== 'object') return;
      if (visited.has(v) || visited.size > 24000) return;
      visited.add(v);
      if (v.isTexture) { note(v, label); return; }
      if (v.isBufferGeometry) { noteGeo(v); return; }
      if (v.isRenderTargetTexture || v.isWebGLRenderTarget) {
        deep(v.texture, label + '.rt', 0);
        if (Array.isArray(v.textures)) for (var r = 0; r < v.textures.length; r++) deep(v.textures[r], label + '.rt[' + r + ']', 0);
        return;
      }
      if (v.isObject3D) { scanRoot(v, label, false); return; }
      if (v.isMaterial) { scanMaterial(v, label); return; }
      if (v.isSkeleton) { if (v.boneTexture) note(v.boneTexture, label + ' [boneTexture]'); return; }
      if (Array.isArray(v)) {
        for (var i = 0; i < v.length && i < 600; i++) deep(v[i], label + '[]', depth - 1);
        return;
      }
      if (v instanceof Set || v instanceof Map) {
        var n = 0;
        v.forEach(function (x) { if (n++ < 600) deep(x, label + '<>', depth - 1); });
        return;
      }
      if (typeof v === 'function') return;
      var ks;
      try { ks = Object.keys(v); } catch (e) { return; }
      if (ks.length > 90) return;
      for (var j = 0; j < ks.length; j++) {
        var child;
        try { child = v[ks[j]]; } catch (e) { continue; }
        deep(child, label + '.' + ks[j], depth - 1);
      }
    }
    scanRoot(scene, 'scene', true);
    if (scene.background) deep(scene.background, '(scene.background)', 0);
    if (scene.environment) deep(scene.environment, '(scene.environment)', 0);
    // donor models: loaded once, never in the scene, and their maps are shared
    try {
      var models = C.assets && C.assets.models;
      if (models) for (var mk in models) { var entry = models[mk]; if (entry && entry.root) scanRoot(entry.root, 'assets.models.' + mk, false); }
    } catch (e) {}
    // per-machine rig-owned resources and LOD chains (off-graph by design)
    try {
      var list = (/* r5-all-machines: census */ C.machines && C.machines.list) || [];
      for (var li = 0; li < list.length; li++) {
        var m = list[li];
        if (m._rigOwned) m._rigOwned.forEach(function (res) { deep(res, 'machine._rigOwned', 1); });
        if (m._lodChain) for (var lz = 0; lz < m._lodChain.length; lz++) scanRoot(m._lodChain[lz].root, 'machine._lodChain', false);
      }
    } catch (e) {}
    try {
      var own = C.combat && C.combat.ownedResources && C.combat.ownedResources();
      if (own && own.textures) for (var ci = 0; ci < own.textures.length; ci++) note(own.textures[ci], 'combat.ownedResources');
      if (own && own.geometries) for (var cg = 0; cg < own.geometries.length; cg++) noteGeo(own.geometries[cg]);
    } catch (e) {}
    for (var si = 0; si < SUBSYS.length; si++) {
      var sys = C[SUBSYS[si]];
      if (sys && typeof sys === 'object') deep(sys, SUBSYS[si], 3);
    }
    return { tex: found, geo: geoFound };
  }

  /**
   * Textures three has uploaded that nothing in the app can reach any more.
   * They can never be disposed, so \`info.memory.textures\` can never come back
   * down: this is the exact shape of the number A90 fails on. \`holder\` is
   * where the sweep last SAW the texture, which is the finding.
   */
  function orphans() {
    var live = sweep().tex;
    var rows = [];
    texSeen.forEach(function (e, id) {
      if (live.has(id)) return;
      if (disposedTexIds.has(id)) return;          // reclaimed properly, then collected
      var t = e.ref.deref();
      if (!t) { if (e.uploaded) rows.push({ id: id, lastHolder: e.holder, owner: e.owner, state: 'collected-while-uploaded' }); return; }
      if (!uploaded(t)) return;
      rows.push({
        id: id, lastHolder: e.holder, owner: e.owner, state: 'uploaded-orphan',
        name: t.name || (t.image && t.image.width ? (t.image.width + 'x' + t.image.height) : t.type),
      });
    });
    return rows;
  }

  /**
   * WHICH textures three uploaded during a window, by where they live.
   *
   * \`info.memory.textures\` counts UPLOADS, and three uploads a texture the
   * first time something draws with it — so a counter that climbs while the
   * player walks into a part of the world nobody had drawn yet looks exactly
   * like a leak and is not one. This names the difference: a snapshot taken at
   * the start of the window records, for every texture the sweep can reach,
   * whether it was already on the GPU; comparing at the end gives the holders
   * whose textures went to the GPU LATE, separately from the ones that are new.
   */
  function uploadSnapshot() {
    var live = sweep().tex;
    var m = new Map();
    live.forEach(function (holder, id) {
      var e = texSeen.get(id);
      m.set(id, { up: e ? e.uploaded : false, holder: holder });
    });
    return m;
  }
  function uploadFlips(snap) {
    var live = sweep().tex;
    var lateByHolder = Object.create(null);
    var newByHolder = Object.create(null);
    var late = 0, fresh = 0;
    live.forEach(function (holder, id) {
      var e = texSeen.get(id);
      var nowUp = e ? e.uploaded : false;
      if (!nowUp) return;
      var was = snap.get(id);
      if (!was) { fresh++; bump(newByHolder, holder); return; }
      if (!was.up) { late++; bump(lateByHolder, was.holder); }
    });
    return { lateUploads: late, lateByHolder: lateByHolder, newUploads: fresh, newByHolder: newByHolder };
  }

  /* ---------- census ---------- */
  function bump(m, k) { m[k] = (m[k] || 0) + 1; }
  function census() {
    var live = sweep().tex;
    var byHolder = Object.create(null);
    live.forEach(function (holder) { bump(byHolder, holder); });
    var sceneObjects = 0, skinned = 0, bone = 0, sprites = 0;
    scene.traverse(function (o) {
      sceneObjects++;
      if (o.isSprite) sprites++;
      if (o.isSkinnedMesh) { skinned++; if (o.skeleton && o.skeleton.boneTexture) bone++; }
    });
    return {
      infoTextures: mem.textures, infoGeometries: mem.geometries,
      programs: renderer.info.programs ? renderer.info.programs.length : null,
      sceneObjects: sceneObjects, reachableTextures: live.size,
      unreachableUploads: mem.textures - live.size,
      boneTextures: bone, skinnedMeshes: skinned, sprites: sprites,
      byHolder: byHolder,
      domNodes: document.querySelectorAll('*').length,
      domCanvases: document.querySelectorAll('canvas').length,
      heap: performance.memory ? performance.memory.usedJSHeapSize : null,
      containers: containerCensus(),
    };
  }

  /**
   * GENERIC RETAINER CENSUS. Every Array / Map / Set one and two levels inside
   * each subsystem, by size, plus the event bus per type. A leak that is not a
   * GPU resource — an array a kill appends to and nothing drains, a listener
   * registered per machine — shows up here as a number that only goes up, with
   * the property path that holds it. Read-only.
   */
  function sizeOf(v) {
    if (Array.isArray(v)) return v.length;
    if (v instanceof Map || v instanceof Set) return v.size;
    return -1;
  }
  function containerCensus() {
    var out = Object.create(null);
    for (var i = 0; i < SUBSYS.length; i++) {
      var name = SUBSYS[i];
      var sys = C[name];
      if (!sys || typeof sys !== 'object') continue;
      var keys;
      try { keys = Object.keys(sys); } catch (e) { continue; }
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j], v;
        try { v = sys[k]; } catch (e) { continue; }
        var n = sizeOf(v);
        if (n >= 0) { out[name + '.' + k] = n; continue; }
        if (v && typeof v === 'object' && !v.isObject3D && !v.isMaterial && !v.isTexture) {
          var k2;
          try { k2 = Object.keys(v); } catch (e) { continue; }
          if (k2.length > 60) continue;
          for (var z = 0; z < k2.length; z++) {
            var v2;
            try { v2 = v[k2[z]]; } catch (e) { continue; }
            var n2 = sizeOf(v2);
            if (n2 >= 0) out[name + '.' + k + '.' + k2[z]] = n2;
          }
        }
      }
    }
    try {
      var em = C.events && C.events.map;
      if (em && em.forEach) em.forEach(function (set, type) { out['events.' + type] = set.size; });
    } catch (e) {}
    return out;
  }

  /* ---------- window bookkeeping ---------- */
  function snapshotLedger() {
    var out = {};
    for (var i = 0; i < KINDS.length; i++) {
      var kind = KINDS[i];
      var L = ledger[kind];
      var o = Object.create(null);
      for (var owner in L) o[owner] = { created: L[owner].created, disposed: L[owner].disposed };
      out[kind] = o;
    }
    out._refSeq = seq;
    out._adds = Object.assign(Object.create(null), adds);
    out._removes = Object.assign(Object.create(null), removes);
    out._flux = Object.assign({}, flux);
    return out;
  }

  function inScene(o) {
    var n = o, hops = 0;
    while (n && hops < 512) { if (n === scene) return true; n = n.parent; hops++; }
    return false;
  }

  /**
   * Per-owner delta between two ledger snapshots, plus the WeakRef verdict on
   * everything allocated inside the window: still reachable? still parented
   * into the scene? under a machine that is still on the roster? and, for
   * textures, did three ever upload it (an un-uploaded texture costs no GPU
   * memory, so it cannot be what A90 is counting).
   */
  function report(from, to, reach) {
    var liveRoots = liveMachineRoots();
    var R = reach || sweep();
    var out = {};
    for (var i = 0; i < KINDS.length; i++) {
      var kind = KINDS[i];
      var a = from[kind], b = to[kind];
      var rows = {};
      for (var owner in b) {
        var c0 = a[owner] ? a[owner].created : 0;
        var d0 = a[owner] ? a[owner].disposed : 0;
        var created = b[owner].created - c0;
        var disposed = b[owner].disposed - d0;
        if (created === 0 && disposed === 0) continue;
        rows[owner] = {
          created: created, disposed: disposed, undisposed: created - disposed,
          retained: 0, uploadedHeld: 0, heldUnreachable: 0,
          attached: 0, underLiveMachine: 0, detachedRetained: 0, locs: null,
        };
      }
      var arr = refs[kind];
      for (var j = 0; j < arr.length; j++) {
        var s = arr[j];
        if (s.seq < from._refSeq || s.seq >= to._refSeq) continue;
        var row = rows[s.owner];
        if (!row) continue;
        var obj = s.r.deref();
        if (!obj) continue;
        row.retained++;
        /**
         * HELD WITH NO WAY TO GIVE IT BACK. A resource this module allocated
         * in the window, never disposed, still reachable in JS — and NOT found
         * by the reachability sweep, so nothing the app owns points at it any
         * more and no code path will ever dispose it. That is a leak.
         *
         * The distinction is the whole point. Measured on this port across
         * five runs, the same workload leaves 8-11 bone textures and 27-33
         * merged part geometries undisposed — every one of them belonging to a
         * machine that is ALIVE at the end. A bar on raw "undisposed" calls
         * that a leak;
         * it is a population, which is populationAudit()'s business and was
         * exactly the round-3 misattribution this lane exists to stop
         * repeating.
         */
        if (kind === 'textures') {
          if (!disposedOnce.has(obj) && uploaded(obj)) row.uploadedHeld++;
          if (!disposedOnce.has(obj) && !R.tex.has(obj.id)) row.heldUnreachable++;
        }
        if (kind === 'geometries' && !disposedOnce.has(obj) && !R.geo.has(obj.id)) row.heldUnreachable++;
        if (kind === 'objects') {
          var live = false, n = obj, hops = 0;
          while (n && hops < 512) { if (liveRoots.has(n)) { live = true; break; } n = n.parent; hops++; }
          if (live) row.underLiveMachine++;
          else if (inScene(obj)) row.attached++;
          else row.detachedRetained++;
        }
      }
      for (var ow in rows) {
        var src = ledger[kind][ow];
        if (!src) continue;
        rows[ow].locs = Object.keys(src.locs).sort(function (x, y) { return src.locs[y] - src.locs[x]; }).slice(0, 4);
        var vk = Object.keys(src.vias).sort(function (x, y) { return src.vias[y] - src.vias[x]; }).slice(0, 2);
        if (vk.length) rows[ow].via = vk;
      }
      out[kind] = rows;
    }
    var addRows = {};
    for (var ao in to._adds) {
      var d = to._adds[ao] - (from._adds[ao] || 0);
      var dr = (to._removes[ao] || 0) - (from._removes[ao] || 0);
      if (d || dr) addRows[ao] = { adds: d, removes: dr, net: d - dr };
    }
    out.sceneGraphCalls = addRows;
    out.cappedSamples = Object.assign({}, capped);
    out.unattributed = { adds: addsUnattributed, removes: removesUnattributed, addBudget: ADD_BUDGET };
    // which roots the reachability sweep and the container census actually
    // walked this run — a table that silently narrows is a table that lies
    out.sweptRoots = { named: SUBSYS_NAMED.length, discovered: SUBSYS_DISCOVERED.slice(), skipped: Object.keys(SUBSYS_SKIP) };
    out.gpuFlux = {
      textureUploads: to._flux.texUp - from._flux.texUp,
      textureFrees: to._flux.texDown - from._flux.texDown,
      geometryUploads: to._flux.geoUp - from._flux.geoUp,
      geometryFrees: to._flux.geoDown - from._flux.geoDown,
    };
    return out;
  }

  /**
   * TEETH. Allocate one of every tracked kind and dispose three of them, and
   * report what the instrument saw. A gate that reports zeroes because its
   * hooks silently came off must FAIL, not pass.
   */
  function selfTest() {
    var before = snapshotLedger();
    inSelfTest = true;
    var seenTex = 0, seenGeo = 0, seenMat = 0, seenObj = 0, disposedSeen = 0, fluxSeen = 0;
    try {
      var t = anyTex ? anyTex.clone() : null;
      var g = anyGeo ? anyGeo.clone() : null;
      var mt = anyMat ? anyMat.clone() : null;
      var ob = P.objects ? new P.objects.constructor() : null;
      var after = snapshotLedger();
      var d = function (kind) {
        var x = before[kind]['(selftest)'] ? before[kind]['(selftest)'].created : 0;
        var y = after[kind]['(selftest)'] ? after[kind]['(selftest)'].created : 0;
        return y - x;
      };
      seenTex = d('textures'); seenGeo = d('geometries'); seenMat = d('materials'); seenObj = d('objects');
      var dBefore = ledger.textures['(selftest)'] ? ledger.textures['(selftest)'].disposed : 0;
      var fBefore = flux.texUp;
      // drive the counter through three's own accounting so the flux accessor
      // is proven live too, not just the constructor hook
      mem.textures = mem.textures + 1;
      fluxSeen = flux.texUp - fBefore;
      mem.textures = mem.textures - 1;
      if (t) t.dispose();
      if (g) g.dispose();
      if (mt) mt.dispose();
      var dAfter = ledger.textures['(selftest)'] ? ledger.textures['(selftest)'].disposed : 0;
      disposedSeen = dAfter - dBefore;
      if (ob) ob = null;
    } finally {
      inSelfTest = false;
    }
    var ok = seenTex >= 1 && seenGeo >= 1 && seenMat >= 1 && seenObj >= 1 && disposedSeen >= 1 && fluxSeen >= 1;
    return {
      ok: ok, texturesSeen: seenTex, geometriesSeen: seenGeo, materialsSeen: seenMat,
      objectsSeen: seenObj, texturesDisposedSeen: disposedSeen, uploadCounterSeen: fluxSeen,
      hookedPrototypes: { textures: !!P.textures, geometries: !!P.geometries, materials: !!P.materials, objects: !!P.objects },
      missing: missing,
    };
  }

  function stop() {
    for (var i = undo.length - 1; i >= 0; i--) { try { undo[i](); } catch (e) {} }
    undo.length = 0;
    Error.stackTraceLimit = prevLimit;
    for (var k = 0; k < KINDS.length; k++) refs[KINDS[k]].length = 0;
    texSeen.clear();
  }

  return {
    missing: missing, snapshotLedger: snapshotLedger, report: report,
    census: census, orphans: orphans, selfTest: selfTest, stop: stop,
    uploadSnapshot: uploadSnapshot, uploadFlips: uploadFlips, sweepAll: sweep,
  };
}
`;

/**
 * Two forced GCs with a beat between them, then read the heap. One `gc()` is
 * not enough on V8: the first pass can leave objects whose weak references are
 * only cleared on the next cycle, which is exactly the population of dead
 * machines this workload creates. `window.gc` exists only when Chrome was
 * launched with `--js-flags=--expose-gc` (tools/gates.mjs LAUNCH_ARGS), and
 * `performance.memory` is only precise with `--enable-precise-memory-info`;
 * the reading reports `forcedGc` so a number taken without them is never
 * mistaken for one taken with them.
 */
const SETTLE_HEAP = `
async function settleHeap() {
  var forced = false;
  if (window.gc) { forced = true; window.gc(); await new Promise(function (r) { setTimeout(r, 300); }); window.gc(); }
  await new Promise(function (r) { setTimeout(r, 900); });
  return { forcedGc: forced, heap: performance.memory ? performance.memory.usedJSHeapSize : null };
}`;

/** Kill a machine through the real damage path (identical to A90's). */
const KILL = `
function kill(m) {
  var mesh = null;
  m.root.traverse(function (o) { if (!mesh && o.isMesh) mesh = o; });
  m.takeDamage({ point: m.position.clone(), object: mesh, impact: 99999, tear: 0,
    element: 'none', elementAmount: 0, dir: { x: 0, y: 0, z: 1 }, type: 'hunter', baseDamage: 99999 });
}`;

/** Sort an owner table into an array, worst first, and keep it printable. */
const TOP = `
function top(rows, key, n) {
  var out = [];
  for (var o in rows) { var r = rows[o]; r.owner = o; out.push(r); }
  out.sort(function (a, b) { return (b[key] || 0) - (a[key] || 0); });
  return out.slice(0, n || 12);
}`;

const GATES = [
  /* ------------------------------------------- A90b-memory-attribution ---- */
  /**
   * THE DETECTOR. Runs A90's workload — 30 kills, a role's kind spawned after each,
   * the player walking between them, then the full corpse lifecycle at distance
   * — with all three instruments installed, and answers what
   * `A90-memory-stability` cannot: for each module, how much did it allocate,
   * how much did it dispose, and what is it STILL holding once every wreck has
   * been reclaimed.
   *
   * THE BAR, and why each term is defined the way it is:
   *
   *   textures    `heldUnreachable` per owner <= 4: textures this module
   *               allocated in the window that it never disposed AND that the
   *               reachability sweep can no longer find — nothing the app owns
   *               points at them, so no code path will ever dispose them.
   *               NOT raw `undisposed`: measured on this port, the same
   *               workload ends with 11 undisposed bone textures and 33
   *               undisposed merged part geometries, every one of them
   *               belonging to a machine that is ALIVE at the end. A bar on
   *               raw undisposed calls a population a leak, which is precisely
   *               the round-3 misattribution this lane exists to stop
   *               repeating. `uploadedHeld` and `undisposed` are reported
   *               beside it so the population is visible, not hidden.
   *   orphans     ZERO uploaded textures may be unreachable from everything the
   *               app owns (scene, donor models, rig-owned sets, LOD chains,
   *               combat's resources, render targets, every subsystem three
   *               levels deep). An unreachable upload can never be disposed, so
   *               it is a permanent GPU leak — the single most actionable thing
   *               this gate can find, and it names where the texture last lived.
   *               This term also catches what a per-owner table cannot: a
   *               texture allocated BEFORE the window and dropped during it.
   *   geometries  `heldUnreachable` per owner <= 20, same definition.
   *   objects     `Object3D` has no `dispose()`, so the question is different:
   *               of the objects this module allocated in the window, how many
   *               are still REACHABLE and either (a) parented into the scene
   *               but NOT under a machine still on the roster — an orphan
   *               nothing will reclaim — or (b) detached from the scene and
   *               still held in JS — a pool or an array that grew. <= 20 each.
   *               Nodes under a LIVE machine root are reported separately and
   *               never counted as a leak: that is population, which is
   *               `populationAudit()`'s job, and conflating the two is exactly
   *               what the round-3 verdict got wrong.
   *
   * SELF-TEST. Before the measured window the instrument allocates one texture,
   * geometry, material and object, drives three's own upload counter, and
   * disposes three of them; if it does not see all of that the gate FAILS with
   * `instrument-dead` and reports nothing else. A detector whose hooks came off
   * must never report a clean table.
   *
   * CADENCE. A90 spends 150 s on its kill loop and then 150 s of wall clock
   * waiting out the corpse lifecycle. This gate runs the same thirty kills at a
   * tighter cadence and then drives the lifecycle through `sites.advance()` —
   * the same hook `A43-corpse-lifecycle` and `A90-memory-stability-expansion`
   * use — so a diagnostic every lane's suite now runs costs ~100 s instead of
   * ~330 s. A90 remains the bar; this is the microscope, and its counters are
   * cross-checked against A90's in docs/ROUND4-MEMORY.md.
   */
  {
    id: 'A90b-memory-attribution', kind: 'action', lane: 'memory-attribution', timeout: 300000,
    title: 'Per-module allocation attribution across the A90 kill/respawn workload: zero unreachable GPU textures, and no module still holds > 4 textures, > 20 geometries or > 20 objects that nothing can reach after the corpse lifecycle',
    setup: INPUT_ON,
    settle: 2000,
    assert: staged([], `(async () => {
      // R5: every kill is followed by a respawn of ONE kind (memRespawn: a role's kind, else
      // ctx.machines.kinds[0]; Appendix B "A90 workload, kind swap"); never kill-only, never a species literal
      const W = memWorkload();
      ${MEM_INSTRUMENT}
      ${SETTLE_HEAP}
      ${KILL}
      ${TOP}
      const ctx = __CTX__;
      // the variety + expansion roster streams in behind __READY__; measuring
      // across its arrival would bill the boot loader for a leak it never had
      const tWait = performance.now();
      while (!ctx.machines.expansionReady && performance.now() - tWait < 45000) {
        await new Promise((r) => setTimeout(r, 200));
      }
      /**
       * ...and then until the GPU resource count STOPS MOVING. The deferred
       * warm-up (main.js _warmUpDeferred -> engine.warmUp) fires off the
       * same promise that sets expansionReady, so the flag is up while the
       * upload burst is still in flight. Measured on this port: warm-up
       * completes 580 ms after __READY__ and the counter is flat from there.
       * Taking the baseline inside that burst would bill the boot loader for
       * every texture the world was always going to need.
       */
      {
        const rr = ctx.renderer || ctx.engine.renderer;
        let last = -1, stable = 0, tries = 0;
        while (stable < 2 && tries++ < 40) {
          await new Promise((r) => setTimeout(r, 500));
          const now = rr.info.memory.textures;
          stable = (now === last) ? stable + 1 : 0;
          last = now;
        }
      }
      const inst = installMemInstrument();
      try {
        const self = inst.selfTest();
        if (!self.ok) {
          return { pass: false, detail: { verdict: 'instrument-dead', selfTest: self,
            note: 'the hooks did not see their own control allocations — every number this gate could report would be a false zero' } };
        }
        const h0 = await settleHeap();
        const before = inst.census();
        const upl0 = inst.uploadSnapshot();
        const l0 = inst.snapshotLedger();

        let kills = 0;
        for (let i = 0; i < 30; i++) {
          // W0b fix round 2 (R28 + R34): a STAGED kind's machine (memVictim), never the first living one of any kind
          const m = await memVictim();
          const killedKind = m ? m.kind : null;
          if (m) { kill(m); kills++; W.kills++; }
          ctx.input.keys.add('KeyW');
          await new Promise((r) => setTimeout(r, 1100));
          ctx.input.keys.delete('KeyW');
          memRespawnAfter(W, killedKind, ctx.player.position.x + 30, ctx.player.position.z + 30);
          await new Promise((r) => setTimeout(r, 400));
        }
        const atLoopEnd = inst.census();
        const lLoop = inst.snapshotLedger();

        // the corpse lifecycle: the player leaves, and the site clock runs out
        const p0 = ctx.player.position.clone();
        ctx.player.position.set(p0.x + 260, 0, p0.z + 260);
        ctx.player._snapToGround?.();
        await new Promise((r) => setTimeout(r, 1200));
        ctx.machines.sites.advance(240, 1);
        await new Promise((r) => setTimeout(r, 2500));

        const h1 = await settleHeap();
        const afterLifecycle = inst.census();
        const l1 = inst.snapshotLedger();
        const orphanTex = inst.orphans();
        const uploadWhen = inst.uploadFlips(upl0);

        const reach = inst.sweepAll();
        const loop = inst.report(l0, lLoop, reach);
        const whole = inst.report(l0, l1, reach);

        const offenders = [];
        const skip = (o) => o === '(selftest)';
        for (const owner in whole.textures) {
          const r = whole.textures[owner];
          if (!skip(owner) && r.heldUnreachable > 4) offenders.push({ kind: 'textures/held-unreachable', owner, held: r.heldUnreachable, uploadedHeld: r.uploadedHeld, created: r.created, disposed: r.disposed, at: r.locs, via: r.via });
        }
        for (const owner in whole.geometries) {
          const r = whole.geometries[owner];
          if (!skip(owner) && r.heldUnreachable > 20) offenders.push({ kind: 'geometries/held-unreachable', owner, held: r.heldUnreachable, created: r.created, disposed: r.disposed, retained: r.retained, at: r.locs, via: r.via });
        }
        for (const owner in whole.objects) {
          const r = whole.objects[owner];
          if (skip(owner)) continue;
          if (r.attached > 20) offenders.push({ kind: 'objects/orphan-in-scene', owner, held: r.attached, created: r.created, at: r.locs, via: r.via });
          if (r.detachedRetained > 20) offenders.push({ kind: 'objects/retained-off-scene', owner, held: r.detachedRetained, created: r.created, at: r.locs, via: r.via });
        }
        if (orphanTex.length) offenders.push({ kind: 'textures/unreachable-upload', owner: 'see orphanedTextures', held: orphanTex.length });
        const heapDelta = (h0.heap && h1.heap) ? +(((h1.heap - h0.heap) / h0.heap) * 100).toFixed(1) : null;
        const dmap = (a, b) => {
          const d = {};
          for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) { const v = (b[k] || 0) - (a[k] || 0); if (v) d[k] = v; }
          return d;
        };

        return {
          pass: memWorkloadVerdict(W, 25) ? memWorkloadVerdict(W, 25).pass : offenders.length === 0,
          detail: {
            ...(memWorkloadVerdict(W, 25) ? { verdict: memWorkloadVerdict(W, 25).detail.verdict } : {}),
            kills, workload: W, selfTest: self, offenders,
            orphanedTextures: orphanTex.slice(0, 20),
            heap: { forcedGc: h0.forcedGc, beforeBytes: h0.heap, afterBytes: h1.heap, growthPct: heapDelta },
            counters: {
              before: { tex: before.infoTextures, geo: before.infoGeometries, objs: before.sceneObjects, reachableTex: before.reachableTextures, unreachableUploads: before.unreachableUploads, boneTex: before.boneTextures, domNodes: before.domNodes, domCanvases: before.domCanvases },
              atLoopEnd: { tex: atLoopEnd.infoTextures, geo: atLoopEnd.infoGeometries, objs: atLoopEnd.sceneObjects, reachableTex: atLoopEnd.reachableTextures, unreachableUploads: atLoopEnd.unreachableUploads, boneTex: atLoopEnd.boneTextures, domNodes: atLoopEnd.domNodes, domCanvases: atLoopEnd.domCanvases },
              afterLifecycle: { tex: afterLifecycle.infoTextures, geo: afterLifecycle.infoGeometries, objs: afterLifecycle.sceneObjects, reachableTex: afterLifecycle.reachableTextures, unreachableUploads: afterLifecycle.unreachableUploads, boneTex: afterLifecycle.boneTextures, domNodes: afterLifecycle.domNodes, domCanvases: afterLifecycle.domCanvases },
            },
            gpuFlux: { wholeRun: whole.gpuFlux, loopOnly: loop.gpuFlux },
            uploadWhen,
            textureHolderDelta: dmap(before.byHolder, afterLifecycle.byHolder),
            containerDelta: dmap(before.containers, afterLifecycle.containers),
            byOwner: {
              textures: top(whole.textures, 'heldUnreachable'),
              geometries: top(whole.geometries, 'heldUnreachable'),
              materials: top(whole.materials, 'undisposed', 8),
              objects: top(whole.objects, 'attached'),
            },
            sceneGraphCalls: whole.sceneGraphCalls,
            sampling: { capped: whole.cappedSamples, unattributed: whole.unattributed, sweptRoots: whole.sweptRoots },
            populationAudit: ctx.machines.populationAudit ? ctx.machines.populationAudit() : null,
            sitesAudit: ctx.machines.sites ? ctx.machines.sites.audit() : null,
            note: 'uploadedHeld = allocated in the window, uploaded to the GPU by three, never disposed. gpuFlux splits info.memory movement into uploads and frees, because a single delta cannot tell a new draw from a leak. orphanedTextures are uploads nothing can reach any more: they can never be disposed and are a permanent GPU leak.',
          },
        };
      } finally {
        inst.stop();
      }
    })()`),
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.spatial.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_spatial = await (async () => {
/**
 * Round 4 gates — lane `spatial` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; VISUAL
 * gates capture a deterministic screenshot judged against `criteria`.
 *
 * `spatial` owns no file under src/ that main.js imports yet, so every gate
 * brings the lane up itself with `installSpatial(ctx)` — the same two lines
 * core-platform will add to main.js (see docs/ROUND4-SPATIAL.md §Integration).
 * A24/A25/V21 additionally call the opt-in demo shims
 * (`collision.attachPlayer` / `attachCamera`); player-control replaces those
 * with direct calls inside player.js in Wave 1.
 */


/** Bring up ctx.collision / ctx.nav / ctx.hitHulls and finish the navgrid. */
const UP = `(async () => {
  const m = await import('/src/core/collision.js');
  const sp = m.installSpatial(__CTX__);
  __CTX__.input.enabled = true;
  window.__SP__ = sp;
  return { colliders: sp.collision.count() };
})()`;

const GATES = [

  /* ---------------------------------------------------------------- A25-b */
  {
    id: 'A25b-nav-and-occlusion', kind: 'action', lane: 'spatial',
    title: 'Navgrid paths avoid blockers and trunk occluders break LOS',
    setup: UP,
    settle: 600,
    // R5 (fix round 2): the legs and the late-blocker probe come from gatePlaces (navLegs, navProbe);
    // the Round-4 row carried them as old-map literals that A-gate-preludes' scan did not see
    assert: placed(['navLegs', 'navProbe'], `(async () => {
      const ctx = __CTX__;
      const sp = window.__SP__;
      const V = ctx.player.position.constructor;
      ctx.nav.buildNow();
      const a = ctx.nav.audit();

      // 1) four long paths across the valley, every waypoint walkable
      const legs = PLACE('navLegs').legs;
      const paths = [];
      let allOpen = true, slowest = 0;
      for (const [x0, z0, x1, z1] of legs) {
        const t0 = performance.now();
        const pth = ctx.nav.path(new V(x0, 0, z0), new V(x1, 0, z1));
        const ms = performance.now() - t0;
        slowest = Math.max(slowest, ms);
        if (!pth) { paths.push({ leg: [x0, z0, x1, z1], path: null }); allOpen = false; continue; }
        // sample the polyline at 1 m and assert nothing crosses a blocked cell
        let bad = 0, len = 0;
        for (let i = 1; i < pth.length; i++) {
          const d = Math.hypot(pth[i].x - pth[i - 1].x, pth[i].z - pth[i - 1].z);
          len += d;
          const n = Math.max(1, Math.ceil(d));
          for (let k = 1; k < n; k++) {
            const t = k / n;
            const x = pth[i - 1].x + (pth[i].x - pth[i - 1].x) * t;
            const z = pth[i - 1].z + (pth[i].z - pth[i - 1].z) * t;
            if (ctx.nav.blockedAt(x, z)) bad++;
          }
        }
        if (bad > 0) allOpen = false;
        paths.push({ nodes: pth.length, lengthM: +len.toFixed(0), blockedSamples: bad, ms: +ms.toFixed(1) });
      }

      // 2) occlusion: a sightline that clips a trunk is blocked, and the same
      //    line nudged 4 m sideways is clear
      const trees = sp.collision.colliders.filter((c) => c.kind === 'tree' && Math.hypot(c.ax, c.az) < 220);
      if (!trees.length) return { pass: null, detail: 'SKIP: no tree colliders' };
      let blockedHits = 0, clearHits = 0, n = 0;
      for (let i = 0; i < trees.length && n < 40; i += Math.max(1, (trees.length / 40) | 0)) {
        const t = trees[i];
        const y = ctx.terrain.getHeight(t.ax, t.az) + 1.3;
        const th = (n * 0.7) % (Math.PI * 2);
        const sx = Math.sin(th), sz = Math.cos(th);
        const A = new V(t.ax - sx * 9, y, t.az - sz * 9);
        const B = new V(t.ax + sx * 9, y, t.az + sz * 9);
        if (sp.collision.occluded(A, B)) blockedHits++;
        const off = 4.5;
        const A2 = new V(A.x + sz * off, y, A.z - sx * off);
        const B2 = new V(B.x + sz * off, y, B.z - sx * off);
        if (!sp.collision.occluded(A2, B2)) clearHits++;
        n++;
      }
      /* 3) FIX ROUND 2 — the grid must stay CURRENT. §5 of
       * docs/ROUND4-SPATIAL.md tells world-props to register everything it
       * places; a judge showed that a blocker registered after the grid
       * latched \`ready\` was found by \`sphereQuery\` and invisible to
       * \`blockedAt\`, so a path ran straight through it and there was no
       * rebuild entry point at all. This stages exactly that workflow: place a
       * blocker on a route that is open right now, path through it, then take
       * it away again. */
      const NP = PLACE('navProbe');
      const cx0 = NP.x, cz0 = NP.z, RB = 8;
      const A = new V(cx0 - 34, 0, cz0), B = new V(cx0 + 34, 0, cz0);
      const crossings = (pth) => {
        if (!pth) return -1;
        let c = 0;
        for (let i = 1; i < pth.length; i++) {
          const dx = pth[i].x - pth[i - 1].x, dz = pth[i].z - pth[i - 1].z;
          const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz)));
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            if (Math.hypot(pth[i - 1].x + dx * t - cx0, pth[i - 1].z + dz * t - cz0) < RB) c++;
          }
        }
        return c;
      };
      const preBlocked = ctx.nav.blockedAt(cx0, cz0);
      const prePath = crossings(ctx.nav.path(A, B));
      const lmId = sp.collision.register({
        kind: 'landmark', blocking: true,
        shape: { type: 'sphere', c: [cx0, ctx.terrain.getHeight(cx0, cz0) + 4, cz0], radius: RB },
      });
      const postBlocked = ctx.nav.blockedAt(cx0, cz0);
      const postPath = crossings(ctx.nav.path(A, B));
      sp.collision.unregister(lmId);
      const dirtied = ctx.nav.audit().dirty;
      const reMs = ctx.nav.rebuildNow();
      const reopened = !ctx.nav.blockedAt(cx0, cz0);
      const reopenPath = crossings(ctx.nav.path(A, B));
      const stayCurrent = preBlocked === false && prePath > 0
        && postBlocked === true && postPath === 0
        && dirtied === true && reopened === true && reopenPath > 0
        && typeof ctx.nav.rebuild === 'function' && reMs < 400;

      const openFrac = a.open / a.cells;
      return {
        pass: a.ready && openFrac > 0.55 && allOpen && slowest < 25
          && blockedHits === n && clearHits >= n * 0.6 && stayCurrent,
        detail: {
          navCells: a.cells, openCells: a.open, openFrac: +openFrac.toFixed(3),
          navBuildMs: a.buildMs, slowestPathMs: +slowest.toFixed(1), paths,
          occluderTests: n, trunkLinesBlocked: blockedHits, offsetLinesClear: clearHits,
          stayCurrent,
          lateBlocker: {
            blockedBefore: preBlocked, blockedAfter: postBlocked,
            pathSamplesInsideBefore: prePath, pathSamplesInsideAfter: postPath,
            dirtyAfterRemoval: dirtied, rebuildMs: reMs,
            reopened, pathSamplesInsideAfterRemoval: reopenPath,
          },
        },
      };
    })()`),
  },

  /* ---------------------------------------------------------------- A25-c */
  {
    id: 'A25c-camera-vs-machine', kind: 'action', lane: 'spatial',
    title: 'The machine standoff pad does not inflate the camera boom',
    setup: UP,
    settle: 700,
    /* FIX ROUND 2. Machines carry a +0.55 m gameplay standoff pad so walking
     * into one stops the player instead of shoving the machine (A25). Because
     * the `camera` flag defaulted to `blocking`, that pad was also inflating
     * the volume the lens is pushed out of: a judge measured a 4.20 m boom
     * collapsing to 0.89 m at 3 m from a Sentry, 0.55 m earlier than the
     * silhouette justifies, and V21 stages a corridor clear of every blocking
     * collider so no gate could see it. Machines now carry a second unpadded
     * `machine-cam` capsule at the true `bodyRadius`, and this gate pins both
     * halves: the lens is still pushed out of a machine, and it is pushed out
     * at the metal rather than 0.55 m before it. */
    assert: staged([], `(async () => {
      const ctx = __CTX__;
      const sp = window.__SP__;
      const V = ctx.player.position.constructor;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const CAMR = 0.3, WANT = 4.2;
      const rows = {};
      let ok = true, tested = 0;
      // R5: a SMALL and a LARGE machine — the sentry and the colossus roles when they resolve,
      // else the smallest and largest staged kind by bodyRadius (R28: never a legacy kind)
      { const __k = noKindsSkip(); if (__k) return __k; }
      const byR = stagedPicks().sort((a, b) => (a.bodyRadius || 1) - (b.bodyRadius || 1));
      const small = KIND.sentry ? await stageRole('sentry') : byR[0];
      const large = KIND.colossus ? await stageRole('colossus') : byR[byR.length - 1];
      const pair = [...new Set([small, large].filter(Boolean))];
      for (const pm of pair) {
        const kind = pm.kind;
        const m = pm;
        if (!m) { rows[kind] = 'absent'; ok = false; continue; }
        m.update = () => {};
        const cam = sp.collision.colliders.find((c) => c.kind === 'machine-cam' && c.ref === m);
        const body = sp.collision.colliders.find((c) => c.kind === 'machine' && c.ref === m);
        if (!cam || !body) { rows[kind] = 'no colliders'; ok = false; continue; }
        // The capsule axis is a slanted segment (ground ring -> shoulder
        // height), so stage off its MIDPOINT along a direction perpendicular
        // to it: then the distance from the pivot to the axis is exactly what
        // we asked for, whatever the machine's heading and pitch.
        const mx = (cam.ax + cam.bx) / 2, my = (cam.ay + cam.by) / 2, mz = (cam.az + cam.bz) / 2;
        const hx = cam.bx - cam.ax, hz = cam.bz - cam.az;
        const hl = Math.hypot(hx, hz) || 1;
        const ux = -hz / hl, uz = hx / hl;            // horizontal, perpendicular
        const r0 = m.bodyRadius || 1;
        const at = (gap, sign) => {
          const px = mx + ux * (r0 + gap) * sign, pz = mz + uz * (r0 + gap) * sign;
          const pivot = new V(px, my, pz);
          const desired = new V(px - ux * WANT * sign, my, pz - uz * WANT * sign);
          sp.collision.cameraBoom(pivot, desired, undefined, CAMR);
          return sp.collision.lastBoom;
        };
        // pick the side whose staging ground is clear of trees and terrain
        let sign = 1;
        for (const s of [1, -1]) {
          const px = mx + ux * (r0 + 2) * s, pz = mz + uz * (r0 + 2) * s;
          const near = sp.collision.sphereQuery(px, my, pz, WANT + 1, [],
            (c) => c.camera && c.kind !== 'machine-cam');
          const clearOfTerrain = my - ctx.terrain.getHeight(px, pz) > CAMR + 0.4;
          if (!near.length && clearOfTerrain) { sign = s; break; }
        }
        const near2 = at(2.0, sign);
        const far6 = at(6.0, sign);
        const padded = (() => {                       // what the +0.55 pad did
          const keep = cam.r;
          cam.r = r0 + sp.collision.machinePad; sp.collision._bounds(cam);
          const b = at(2.0, sign);
          cam.r = keep; sp.collision._bounds(cam);
          return b;
        })();
        const row = {
          bodyRadius: r0, camCapsuleR: +cam.r.toFixed(2), bodyCapsuleR: +body.r.toFixed(2),
          bodyIsCameraCollider: body.camera, camIsCameraCollider: cam.camera,
          camBlocksPlayer: body.blocking && cam.blocking,
          boomAt2mGap: +near2.toFixed(2), boomAt2mGapWithPad: +padded.toFixed(2),
          boomAt6mGap: +far6.toFixed(2), requestedM: WANT, side: sign,
        };
        // 1) the gameplay pad is out of the lens volume entirely
        row.padOut = body.camera === false && cam.blocking === false
          && Math.abs(cam.r - r0) < 1e-6;
        // 2) machines are STILL camera colliders: a lens 2 m off the metal
        //    with a 4.2 m boom is pushed back to about the metal (gap - the
        //    0.12 m near plane), not through it and not 0.55 m early
        row.shortensAtTheMetal = near2 >= 2.0 - 0.30 && near2 <= 2.0 + 0.05;
        // 3) and it does NOT shorten when the machine is out of reach
        row.fullWhenClear = far6 >= WANT - 0.05;
        // 4) the fix is worth something: the pad really was costing boom
        row.padWasCosting = +(near2 - padded).toFixed(2);
        if (!(row.padOut && row.shortensAtTheMetal && row.fullWhenClear)) ok = false;
        rows[kind] = row;
        tested++;
      }
      // every live machine, not just the two staged
      let padded = 0, unpadded = 0;
      for (const c of sp.collision.colliders) {
        if (c.kind === 'machine' && c.camera) padded++;
        if (c.kind === 'machine-cam' && Math.abs(c.r - (c.ref.bodyRadius || 1)) < 1e-6) unpadded++;
      }
      return {
        pass: ok && tested === pair.length && tested >= 1 && padded === 0 && unpadded > 0,
        detail: { tested, paddedCameraColliders: padded, unpaddedCameraCapsules: unpadded, rows },
      };
    })()`),
  },

  /* ------------------------------------------------------------------ V21 */
  {
    id: 'V21-camera-cover', kind: 'visual', lane: 'spatial',
    title: 'Camera boom shortens when a trunk sits between camera and the hero',
    reference: 'reference/r5/gates-perf/chase-camera (A-reference-set, W0b)',   // R5 W0b: the licence-clean reference the R29 judge compares against (A-reference-set)
    setup: `(async () => {
      const m = await import('/src/core/collision.js');
      const sp = m.installSpatial(__CTX__);
      window.__SP__ = sp;
      __CTX__.input.enabled = true;
      const ctx = __CTX__;
      const p = ctx.player;
      document.getElementById('hud').style.display = 'none';

      // Pick a trunk whose SHORTENED camera position is clear of foliage.
      // A pine skirt is ~2.5 m wide from ~2 m up, so behind someone standing
      // under one the lens is inside the canopy no matter how short the boom
      // gets — that is a foliage-fade problem, not a boom problem. The canopy
      // volumes this lane registers (kind 'canopy', query-only) are exactly
      // what picks a trunk where the boom alone can do the job.
      const pitch = 0.1;
      const trees = sp.collision.colliders
        .filter((c) => c.kind === 'tree' && Math.hypot(c.ax, c.az) < 220 && c.r > 0.33);
      const inCanopy = (x, y, z) =>
        sp.collision.sphereQuery(x, y, z, 0.45, [], (c) => c.kind === 'canopy').length > 0;
      let tree = null, yaw = 0;
      outer:
      for (const t of trees) {
        for (let a = 0; a < 16; a++) {
          const th = (a / 16) * Math.PI * 2;
          const dx = Math.sin(th) * Math.cos(pitch), dz = Math.cos(th) * Math.cos(pitch);
          const sx = -dz, sz = dx;
          const px = t.ax - dx * 2.0 + sx * 0.55, pz = t.az - dz * 2.0 + sz * 0.55;
          const py = ctx.terrain.getHeight(px, pz);
          // open run of ground around the trunk
          let ok = true;
          for (let d = -3; d <= 8; d += 1) {
            const x = t.ax + Math.sin(th) * d, z = t.az + Math.cos(th) * d;
            const near = sp.collision.sphereQuery(x, ctx.terrain.getHeight(x, z) + 1.2, z, 1.7, [],
              (c) => c !== t && c.blocking);
            if (near.length) { ok = false; break; }
          }
          if (!ok) continue;
          // and the lens, wherever the boom lands, must be out of the leaves
          const pivY = py + 1.55, pivX = px + Math.cos(th) * 0.32, pivZ = pz - Math.sin(th) * 0.32;
          for (const boom of [0.9, 1.3, 1.7]) {
            const cx = pivX + dx * boom, cy = pivY + Math.sin(pitch) * boom, cz = pivZ + dz * boom;
            if (inCanopy(cx, cy, cz)) { ok = false; break; }
          }
          if (!ok) continue;
          tree = t; yaw = th; break outer;
        }
      }
      if (!tree) return 'no tree';

      // The camera orbits to pivot + dir * camDist with
      //   dir = (sin yaw cos pitch, sin pitch, cos yaw cos pitch)
      // so standing 2.0 m in FRONT of the trunk along -dir puts the trunk
      // inside the boom. Nudge 0.55 m sideways: still well inside the
      // trunk radius + whisker ring, but the bark now clips the frame edge
      // instead of hiding behind the shortened camera.
      p.camYaw = yaw; p.camPitch = pitch; p.camDist = 4.2;
      const dx = Math.sin(yaw) * Math.cos(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
      const sx = -dz, sz = dx;                    // perpendicular, in XZ
      p.position.set(tree.ax - dx * 2.0 + sx * 0.55, 0, tree.az - dz * 2.0 + sz * 0.55);
      p.velocity.set(0, 0, 0);
      p._snapToGround();
      p.heading = yaw + Math.PI;
      sp.collision.attachCamera({ radius: 0.3 });

      // burn a frame so lastBoom is populated, then print the proof on screen
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;left:16px;top:14px;z-index:9999;font:600 15px/1.55 ui-monospace,Menlo,monospace;'
        + 'color:#e8f4ff;background:rgba(10,16,22,.72);padding:10px 14px;border-left:3px solid #38c6ff;letter-spacing:.02em';
      const boom = sp.collision.lastBoom;
      // distance from the trunk axis to the camera->pivot line
      const cam = ctx.camera;
      const px = p.position.x, pz = p.position.z;
      const vx = cam.position.x - px, vz = cam.position.z - pz;
      const L = Math.hypot(vx, vz) || 1;
      const off = Math.abs((tree.ax - px) * (vz / L) - (tree.az - pz) * (vx / L));
      // is anything at all between the lens and her chest?
      const V = p.position.constructor;
      const pivot = new V(px, p.position.y + 1.55, pz);
      const blocked = sp.collision.segmentCast(cam.position, pivot, null).hit;
      el.textContent = 'boom requested 4.20 m  ->  ' + boom.toFixed(2) + ' m'
        + '   |   trunk r ' + tree.r.toFixed(2) + ' m, ' + off.toFixed(2) + ' m off the boom axis'
        + '   |   line of sight to the hero: ' + (blocked ? 'BLOCKED' : 'CLEAR');
      document.body.appendChild(el);
      window.__V21__ = { boom, off, r: tree.r };
      return 'ok';
    })()`,
    settle: 1600,
    criteria: 'Third-person chase camera with a tree trunk sitting on the boom line between the camera and the hero, and a readout across the top-left. PASS needs ALL of: (1) the readout shows the boom SHORTENED - the number after the arrow is clearly below the requested 4.20 m (expect roughly 1.2-2.3 m) - reports the trunk under 0.8 m off the boom axis, and says line of sight to the hero: CLEAR; (2) the hero is unobstructed: head, braid, shoulders, torso and the bow on her back are all readable with nothing in front of them. She is close to the lens at this boom length, so the frame bottom cropping her legs is EXPECTED and is not a failure - what matters is that no world geometry covers any part of her; (3) nothing passes through the near plane in the centre of the frame: no bark or leaf mass filling the middle, no view from inside a trunk, no view from under the terrain. Foliage or bark touching an outer frame edge is fine; (4) the ground under the hero and the horizon are both visible and level. FAIL if the frame is a solid bark or foliage wall, if any geometry covers the hero, if the camera is underground or inside a trunk, if the readout says BLOCKED, or if the boom is still about 4.2 m.',
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.machine-rig.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_machine_rig = await (async () => {
/**
 * machine-rig lane gates (Round 4, audit §4 + fix round 1).
 *
 * The lane's other four action gates — `A44-socket-integrity`,
 * `A45-no-skate-per-species`, `A47-corpse-grounded` and `A48-cadence` — were
 * already registered for this lane in `tools/gates.config.mjs` by
 * `core-platform` (finding `machine-rig-18`), so they are NOT redefined here.
 * This file adds the three that had no implementation anywhere:
 *
 *   A46-ground-truth              §4's per-foot ground error, per species
 *   A44b-socket-vertex-integrity  the STRICT form of A44: distance to the
 *                                 nearest hull VERTEX in the live pose rather
 *                                 than to a mesh AABB, alive and dead
 *   A47b-corpse-posed             the STRICT form of A47: the LOWEST POSED
 *                                 VERTEX vs terrain, which is the quantity the
 *                                 audit names — A47's bind-pose AABB belongs
 *                                 to the mesh node and does not follow the
 *                                 bones, so it read +0.03 m for a sentry
 *                                 wreck hovering 1.36 m in the air
 *   A49-fx-pool-clean             the pooled eye/accent glows must go away
 *                                 with the machine that owns them
 *   A76b-footfall-species         `machine-footfall` really fires for every
 *                                 species that has feet (A76 in the audio lane
 *                                 synthesises the event; this one walks them)
 *   V26-silhouette / V27-attack-pose
 *
 * `A44b` exists because the registered `A44` measures against per-mesh
 * axis-aligned boxes, and a box that spans a whole sculpt reports gap 0 for a
 * socket floating in mid-air inside it. The audit's number — "TJ tail tip
 * 1.50 m" — is only visible to a vertex test, and this lane's fix must be
 * graded against the thing it fixed: `machine.hullProxy` samples the sculpt
 * into each vertex's DOMINANT BONE frame at build time, so the same proxy is
 * exact in any pose, including two seconds into a death.
 */


/** Page-context helper: block until the variety machines have spawned. */
const WAIT_VARIETY = `
  const _t0 = performance.now();
  while (!__CTX__.machines?.varietyReady && performance.now() - _t0 < 25000) {
    await new Promise(r => setTimeout(r, 150));
  }`;

/**
 * One living machine per STAGED kind (W0b fix round 2, R7 + R28: a legacy kind is never measured; Round 4 took
 * one living machine of every kind, legacy included). A staged kind with none standing is spawned for the gate
 * (stagedPicks). No role resolving -> the named SKIP-R18, never PASS. Splices the roster.
 */
const SPECIES = `
  ${ROSTER}
  { const __k = noKindsSkip(); if (__k) return __k; }
  const species = new Map();
  for (const _m of stagedPicks()) species.set(_m.kind, _m);`;

const PROVOKE = `
  {
    const _p = __CTX__.player;
    _p.position.set(m.position.x + 14, 0, m.position.z + 14);
    _p._snapToGround?.();
    _p.camYaw = Math.atan2(m.position.x - _p.position.x, m.position.z - _p.position.z) + Math.PI;
    await new Promise(r => setTimeout(r, 2200));
  }`;
const GATES = [
  {
    id: 'A46-ground-truth', kind: 'action', lane: 'machine-rig',
    title: 'PER SPECIES: a planted foot sits ON the terrain it is standing on (audit A46: |footY - ground| <= 0.08 m)',
    settle: 500, timeout: 180000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const T = __CTX__.terrain;
      const out = {};
      let worstAll = 0, measured = 0;
      for (const [kind, m] of species) {
        if (!m.debugFeet || m.debugFeet().length < 2) { out[kind] = 'no feet'; continue; }
        ${PROVOKE}
        let worst = 0, samples = 0, moved = 0;
        let sx = m.position.x, sz = m.position.z;
        const perFoot = {};
        const t0 = performance.now();
        while (performance.now() - t0 < 4000) {
          moved += Math.hypot(m.position.x - sx, m.position.z - sz);
          sx = m.position.x; sz = m.position.z;
          for (const f of m.debugFeet()) {
            if (!f.planted) continue;
            const err = Math.abs(f.world.y - T.getHeight(f.world.x, f.world.z));
            perFoot[f.name] = Math.max(perFoot[f.name] ?? 0, +err.toFixed(3));
            worst = Math.max(worst, err);
            samples++;
          }
          await new Promise(r => requestAnimationFrame(r));
        }
        if (!samples) { out[kind] = { skipped: 'no planted samples', movedM: +moved.toFixed(2) }; continue; }
        out[kind] = { maxGroundErrM: +worst.toFixed(3), samples, movedM: +moved.toFixed(2), perFoot };
        worstAll = Math.max(worstAll, worst);
        measured++;
      }
      if (measured < Math.min(2, species.size)) return { pass: null, detail: { note: 'SKIP: fewer than min(2, staged kinds = ' + species.size + ') species reported a planted foot (R5: the Round-4 count of 2, capped at the staged roster)', out } };
      return { pass: worstAll <= 0.08,
               detail: { budgetM: 0.08, worstM: +worstAll.toFixed(3), speciesMeasured: measured, out } };
    })()`,
  },

  {
    id: 'A44b-socket-vertex-integrity', kind: 'action', lane: 'machine-rig',
    title: 'STRICT A44: every part / eye / weak point sits within 0.10 m of a hull VERTEX, alive AND 2 s dead',
    settle: 600, timeout: 150000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const rows = {};
      let worst = 0, checked = 0, missing = 0;
      const scan = (m, phase) => {
        const r = m.socketReport ? m.socketReport() : null;
        if (!r) { missing++; return; }
        rows[m.kind] = rows[m.kind] || {};
        rows[m.kind][phase] = { worstGapM: r.worstGapM, sockets: r.sockets };
        worst = Math.max(worst, r.worstGapM);
        checked += Object.keys(r.sockets).length;
      };
      for (const [, m] of species) scan(m, 'alive');
      for (const [, m] of species) {
        try { m.takeDamage({ impact: 99999, dir: new (__CTX__.player.position.constructor)(0, 0, 1), point: m.position.clone() }); } catch (e) { /* */ }
        if (m.alive) { try { m._die(); } catch (e) { /* */ } }
      }
      await new Promise(r => setTimeout(r, 2600));
      for (const [, m] of species) scan(m, 'dead');
      if (!checked) return { pass: null, detail: { note: 'SKIP: no machine exposes socketReport()', missing } };
      return { pass: worst <= 0.10,
               detail: { budgetM: 0.10, worstGapM: +worst.toFixed(3), socketsChecked: checked,
                         speciesWithoutProxy: missing, rows } };
    })()`,
  },


  {
    id: 'A47b-corpse-posed', kind: 'action', lane: 'machine-rig',
    title: 'STRICT A47: the LOWEST POSED VERTEX of a corpse sits on the terrain (penetration <= 0.10 m, float <= 0.40 m)',
    settle: 600, timeout: 150000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const V = __CTX__.player.position.constructor;
      const T = __CTX__.terrain;
      // THE AUDIT'S QUANTITY, measured the audit's way: every visible mesh,
      // every vertex pushed through its own bone transform. A SkinnedMesh's
      // geometry.boundingBox belongs to the mesh NODE and does not follow the
      // skeleton, so the registered A47 cannot see a collapsed corpse at all.
      const posedLow = (m) => {
        m.root.updateMatrixWorld(true);
        const p = new V();
        let minY = Infinity, cx = 0, cz = 0, n = 0, worstMesh = null;
        let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
        m.root.traverse((o) => {
          if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
          const P = o.geometry.attributes.position;
          const step = Math.max(1, Math.floor(P.count / 4000));
          let low = Infinity;
          for (let i = 0; i < P.count; i += step) {
            p.fromBufferAttribute(P, i);
            if (o.isSkinnedMesh) o.applyBoneTransform(i, p);
            p.applyMatrix4(o.matrixWorld);
            if (p.y < low) low = p.y;
            if (p.x < mnx) mnx = p.x; if (p.x > mxx) mxx = p.x;
            if (p.z < mnz) mnz = p.z; if (p.z > mxz) mxz = p.z;
            n++;
          }
          if (low < minY) { minY = low; worstMesh = o.name || '(unnamed)'; }
        });
        if (!n) return null;
        cx = (mnx + mxx) / 2; cz = (mnz + mxz) / 2;
        return { minY, ground: T.getHeight(cx, cz), samples: n, worstMesh };
      };
      for (const [, m] of species) {
        try { m.takeDamage({ impact: 99999, dir: new V(0, 0, 1), point: m.position.clone() }); } catch (e) { /* */ }
        if (m.alive) { try { m._die(); } catch (e) { /* */ } }
      }
      await new Promise(r => setTimeout(r, 5200));
      const out = {}; const offenders = []; let checked = 0;
      for (const [kind, m] of species) {
        const r = posedLow(m);
        if (!r) { out[kind] = 'no geometry'; continue; }
        const off = r.minY - r.ground;
        out[kind] = { lowestPosedMinusGroundM: +off.toFixed(3), lowestMesh: r.worstMesh, verticesTested: r.samples };
        if (off < -0.10 || off > 0.40) offenders.push(kind);
        checked++;
      }
      if (!checked) return { pass: null, detail: { note: 'SKIP: no corpse geometry', out } };
      return { pass: offenders.length === 0,
               detail: { budget: 'penetration <= 0.10 m, float <= 0.40 m', offenders, speciesChecked: checked, out } };
    })()`,
  },

  {
    id: 'A50-hulls-visible', kind: 'action', lane: 'machine-rig',
    title: 'Every hit hull is built from geometry that is actually DRAWN (no aiming at a retired sculpt)',
    settle: 500, timeout: 90000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const HH = __CTX__.hitHulls;
      if (!HH?.build) return { pass: null, detail: 'SKIP: ctx.hitHulls not published' };
      const out = {}; let bad = 0, total = 0;
      for (const [kind, m] of species) {
        const set = HH.build(m);
        if (!set) { out[kind] = 'no hull set'; continue; }
        let k = 0, hidden = 0, retired = 0, lod = 0;
        const otherHidden = {};
        for (const h of set.hulls) {
          k++;
          const o = h.object;
          if (!o) continue;
          const isRetired = !!(o.userData?.noHull || o.userData?.hiddenSculpt);
          if (isRetired) retired++;
          if (o.visible === false) {
            hidden++;
            // A COMPONENT retired by distance LOD is still a thing you can
            // shoot, so its hull is meant to be there. Anything else that is
            // invisible is named below rather than swept into a count.
            if (o.userData?.lodHidden && !isRetired) lod++;
            else if (!isRetired) {
              const key = (o.name || '(unnamed)') + ' under ' + (o.parent?.name || '?');
              otherHidden[key] = (otherHidden[key] || 0) + 1;
            }
          }
        }
        out[kind] = { hulls: k, fromInvisibleMesh: hidden, ofWhichLodHiddenParts: lod,
                      fromRetiredGeometry: retired, otherInvisibleSources: otherHidden };
        total += k; bad += retired;
      }
      if (!total) return { pass: null, detail: { note: 'SKIP: no hulls built', out } };
      return { pass: bad === 0,
               detail: { hullsChecked: total, hullsFromRetiredGeometry: bad,
                         asserted: 'zero hulls whose source mesh carries userData.noHull or userData.hiddenSculpt — the retired donor sculpts. Every OTHER invisible source is listed per species (not asserted): a component hidden by distance LOD keeps its hull deliberately, and the handful of pooled eye/accent objects the FX pool hides are drawn by the pool, not gone.',
                         note: 'ctx.hitHulls is the arrow raycast, component attribution and the Focus part labels; a hull on a RETIRED sculpt is aim geometry pointing at a ghost. A component hidden by distance LOD keeps its hull on purpose (you can still shoot it) and is counted separately.',
                         out } };
    })()`,
  },
  /**
   * WAVE-2 FOLLOW-UP, judge finding "hideSculpt() leaves the retired donor
   * mesh as the machine's AIM geometry — up to 80 % of hits land on invisible
   * geometry".
   *
   * `A50-hulls-visible` grades the hull SET (no capsule may be sourced from a
   * retired sculpt). That is the structural half. This is the behavioural
   * half, and it is the orchestrator's own acceptance criterion: fire 50
   * arrows at each species' silhouette; at least 95 % must register on
   * geometry that is actually drawn, and none on the retired donor.
   *
   * GROUND TRUTH, not a guess. Each ray is aimed at a real posed vertex of a
   * DRAWN mesh and then confirmed with `ctx.hitHulls.referenceRaycast()` —
   * spatial's published full-triangle path, kept for exactly this purpose —
   * so a ray only counts once the triangles agree there is a machine there.
   * The arrow's own path (`ctx.hitHulls.raycast`) is then asked the same
   * question and its answer is attributed to the mesh the winning capsule was
   * built from:
   *
   *   drawn      the source mesh is visible: a hit on the machine you see
   *   pooled     the source is an eye/accent object the FX pool draws for it
   *              (`ctx.machineFx.attachGlow` hides the mesh and draws the
   *              halo) — still a hit on something on screen
   *   RETIRED    the source carries `noHull` / `hiddenSculpt`: the donor
   *              sculpt under the kitbash shell. This is the ghost. Zero.
   */
  {
    id: 'A50b-aim-on-drawn-geometry', kind: 'action', lane: 'machine-rig',
    title: '50 arrows per species: >=95% register on geometry that is DRAWN, 0 on the retired donor sculpt',
    settle: 500, timeout: 200000,
    assert: staged([], `(async () => {
      ${WAIT_VARIETY}
      const HH = __CTX__.hitHulls;
      if (!HH?.raycast || !HH?.referenceRaycast) return { pass: null, detail: 'SKIP: ctx.hitHulls not published' };
      { const __k = noKindsSkip(); if (__k) return __k; }
      // R5 (R7, R28; W0b fix round 2, judge finding): one living machine of every STAGED kind (spawned when none
      // stands); Round 4 measured every live kind, and this row measured legacy kinds and counted them as PASS
      const list = stagedPicks();
      const V = __CTX__.player.position.constructor;
      const _v = new V();
      const drawn = (o) => { let n = o; while (n) { if (n.visible === false) return false; n = n.parent; } return true; };
      const out = {}; const offenders = []; let ghosts = 0, speciesDone = 0;
      const kinds = [...new Set(list.map(m => m.kind))];
      for (const kind of kinds) {
        const m = list.find(x => x.kind === kind);
        const p = __CTX__.player;
        // inside the near LOD ring, so nothing is hidden by distance
        const D = Math.max(8, m.height * 2.2);
        p.position.set(m.position.x + D, 0, m.position.z);
        p._snapToGround?.();
        p.camYaw = Math.atan2(m.position.x - p.position.x, m.position.z - p.position.z) + Math.PI;
        for (let i = 0; i < 20; i++) await new Promise(r => requestAnimationFrame(r));
        m.root.updateMatrixWorld(true);
        // aim points: posed vertices of the DRAWN meshes = the silhouette
        const pts = [];
        m.root.traverse((o) => {
          if (!o.isMesh || !o.geometry?.attributes?.position || !drawn(o)) return;
          const P = o.geometry.attributes.position;
          const step = Math.max(1, Math.floor(P.count / 40));
          for (let i = 0; i < P.count; i += step) {
            _v.fromBufferAttribute(P, i);
            if (o.isSkinnedMesh) { o.applyBoneTransform(i, _v); _v.applyMatrix4(o.matrixWorld); }
            else _v.applyMatrix4(o.matrixWorld);
            pts.push([_v.x, _v.y, _v.z]);
          }
        });
        if (pts.length < 60) { out[kind] = 'no drawn geometry'; continue; }
        const cam = __CTX__.camera.position;
        const org = new V(cam.x, cam.y, cam.z);
        const dir = new V();
        const ray = { origin: org, direction: dir };
        const N = 50;
        let fired = 0, registered = 0, onDrawn = 0, onPooled = 0, onRetired = 0, onOther = 0;
        const ghostNames = {}, holes = {};
        const stride = Math.max(1, Math.floor(pts.length / (N * 1.7)));
        for (let k = 0; k < pts.length && fired < N; k += stride) {
          const q = pts[k];
          dir.set(q[0] - org.x, q[1] - org.y, q[2] - org.z).normalize();
          const truth = HH.referenceRaycast(m, ray, 300);
          if (!truth || !drawn(truth.object)) continue;   // no drawn triangle: not an arrow at the machine
          fired++;
          const hit = HH.raycast(ray, { machines: [m], far: 300 });
          if (!hit) {
            const key = truth.object.name || '(unnamed)';
            holes[key] = (holes[key] || 0) + 1;
            continue;
          }
          registered++;
          const o = hit.hull?.object;
          const retired = !!(o?.userData?.noHull || o?.userData?.hiddenSculpt);
          if (retired) {
            onRetired++;
            const key = (o?.name || '(unnamed)') + ' under ' + (o?.parent?.name || '?');
            ghostNames[key] = (ghostNames[key] || 0) + 1;
          } else if (drawn(o)) onDrawn++;
          else if (o?.userData?.pooledGlow) onPooled++;
          else { onOther++; ghostNames[(o?.name || '(unnamed)') + ' [invisible]'] = (ghostNames[(o?.name || '(unnamed)') + ' [invisible]'] || 0) + 1; }
        }
        if (fired < 20) { out[kind] = { note: 'SKIP: only ' + fired + ' confirmed arrows', fired }; continue; }
        const pct = +(100 * (onDrawn + onPooled) / fired).toFixed(1);
        out[kind] = { arrows: fired, registered, onDrawn, onPooled, onRetiredSculpt: onRetired,
                      onOtherInvisible: onOther, pctOnDrawn: pct, missedHoles: holes, ghosts: ghostNames };
        ghosts += onRetired + onOther;
        if (pct < 95) offenders.push(kind);
        speciesDone++;
      }
      // R5: Round 4's "4 of its roster", capped at the staged roster (every staged kind when fewer than 4 are staged)
      if (speciesDone < Math.min(4, kinds.length)) return { pass: null, detail: { note: 'SKIP: fewer than min(4, staged kinds = ' + kinds.length + ') species measured', out } };
      return { pass: offenders.length === 0 && ghosts === 0,
               detail: { budget: '>=95% of confirmed arrows register on DRAWN geometry; 0 on a retired/invisible source',
                         speciesMeasured: speciesDone, belowBudget: offenders, hitsOnGhostGeometry: ghosts, out } };
    })()`),
  },

  /**
   * WAVE-2 FOLLOW-UP, judge finding "A45 fails under full-suite load while
   * passing standalone".
   *
   * `A45` samples `debugFeet()` once per rendered frame and treats a run of
   * `planted === true` as ONE stance. That is only a valid inference if the
   * rig guarantees a consumer sees the release between two plants — and under
   * load it did not, because several exits from stance cleared the flag
   * without recording the release, so substep 1 of a frame could drop a plant
   * and substep 2 open a new one. Two plants, one reported stance, and the
   * distance between them measured as "drift": 0.422 m against a 0.06 m
   * budget on a rig that skates by 0.008 m.
   *
   * This gate grades the guarantee itself, and it does it the way the failure
   * happened: it samples DELIBERATELY SLOWLY (every third rendered frame, the
   * sampling rate of a consumer on a contended box) and checks the plant
   * IDENTITY the rig now publishes — `debugFeet()[i].plantId` — against the
   * boolean. A merged report is a run of `planted` whose `plantId` changes
   * underneath it. Zero merges is the assertion; the per-window drift is
   * measured with the same 0.06 m budget as `A45` so the slow sampler cannot
   * pass by seeing nothing.
   */
  {
    id: 'A45b-stance-report-integrity', kind: 'action', lane: 'machine-rig',
    title: 'A slow consumer never sees two plants as one stance (plantId integrity at 1/3 frame rate)',
    settle: 500, timeout: 200000,
    assert: `(async () => {
      ${WAIT_VARIETY}
      ${SPECIES}
      const T = __CTX__.terrain, out = {};
      let merges = 0, worstAll = 0, measured = 0;
      for (const [kind, m] of species) {
        const feet0 = m.debugFeet ? m.debugFeet() : [];
        if (feet0.length < 2) { out[kind] = 'no feet'; continue; }
        if (feet0[0].plantId === undefined) { out[kind] = 'no plantId'; continue; }
        ${PROVOKE}
        const open = {}; const done = []; let merged = 0;
        const t0 = performance.now();
        let moved = 0, sx = m.position.x, sz = m.position.z, frames = 0;
        while (performance.now() - t0 < 6000) {
          await new Promise(r => requestAnimationFrame(r));
          frames++;
          if (frames % 3) continue;                 // a consumer at 1/3 frame rate
          moved += Math.hypot(m.position.x - sx, m.position.z - sz);
          sx = m.position.x; sz = m.position.z;
          for (const f of m.debugFeet()) {
            const on = f.planted && Math.abs(f.world.y - T.getHeight(f.world.x, f.world.z)) <= 0.25;
            const w = open[f.name];
            if (on) {
              if (!w) {
                open[f.name] = { id: f.plantId, x0: f.world.x, x1: f.world.x, z0: f.world.z, z1: f.world.z, n: 1 };
              } else {
                if (f.plantId !== w.id) { merged++; w.id = f.plantId; }   // TWO plants inside one reported stance
                w.x0 = Math.min(w.x0, f.world.x); w.x1 = Math.max(w.x1, f.world.x);
                w.z0 = Math.min(w.z0, f.world.z); w.z1 = Math.max(w.z1, f.world.z); w.n++;
              }
            } else if (w) {
              if (w.n >= 3) done.push(+Math.hypot(w.x1 - w.x0, w.z1 - w.z0).toFixed(3));
              open[f.name] = null;
            }
          }
        }
        if (moved < 0.4 || done.length < 2) {
          out[kind] = { skipped: 'idle', movedM: +moved.toFixed(2), windows: done.length, mergedReports: merged };
          continue;
        }
        const worst = Math.max(...done);
        out[kind] = { maxStanceDriftM: worst, windows: done.length, movedM: +moved.toFixed(2),
                      mergedReports: merged, sampledFrames: Math.floor(frames / 3), renderedFrames: frames };
        worstAll = Math.max(worstAll, worst);
        merges += merged;
        measured++;
      }
      if (measured < Math.min(2, species.size)) return { pass: null, detail: { note: 'SKIP: fewer than min(2, staged kinds = ' + species.size + ') species walked far enough (R5: the Round-4 count of 2, capped at the staged roster)', out } };
      return { pass: merges === 0 && worstAll <= 0.06,
               detail: { budget: '0 merged stance reports at 1/3 frame rate, and drift <= 0.06 m',
                         mergedReports: merges, worstM: worstAll, speciesMeasured: measured, out } };
    })()`,
  },
];
  return { GATES, WAIT_VARIETY };
})();

/* ========================================================================== */
/* source: tools/gates.round4.machines-expansion.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_machines_expansion = await (async () => {
  const { WAIT_VARIETY } = __S_machine_rig;

const GATES = [
  /* ------------------------------------------------------------------ */
  /* A90-rig-reclaim — THIS LANE's §4 memory bar                         */
  /* ------------------------------------------------------------------ */
  {
    id: 'A90-rig-reclaim', kind: 'action', lane: 'machines-expansion', timeout: 300000,
    title: 'RIG-SIDE RECLAIM: 30 spawn/kill/dispose cycles across the staged roster grow geometries <= +40 and textures <= +30, and a LIVE machine costs <= 1 of each',
    settle: 1500,
    /**
     * WHY THIS IS THE HONEST FORM OF §4's "geometries <= +40, textures <= +30".
     *
     * Measured at 5207 against the residue: `A90-memory-stability` grew
     * geometries +158 and textures +38 over its loop, and an A/B on the same
     * page attributed it — 45 s of running with no machine traffic costs +3
     * geometries and 0 textures; 45 s of the gate's own kill/spawn loop costs
     * +49 geometries, +7 textures and **+7 net LIVING machines**, because every
     * `machines.spawn()` registers a site that later respawns. So the growth
     * was not a disposal hole, it was per-machine cost times a population the
     * gate grows, and the rig-side fix is to make both terms small:
     *
     *   1. RECLAIM — a machine that is disposed must give everything back.
     *      The leak found and closed here was the skeleton's BONE TEXTURE
     *      (`Skeleton.computeBoneTexture`), one per machine, invisible to a
     *      teardown that walks materials and geometries. `rig/lod.js`
     *      `disposeRig` releases it.
     *   2. POOLING — a machine that is ALIVE must cost almost nothing beyond
     *      the first of its species. `rig/lod.js` pools every buffer the fold
     *      builds per species; measured after: 0.5 geometries and 0.38
     *      textures per additional live Sentry, against 5.3 and 1.27 before.
     *
     * Both are graded: the loop below spawns, kills, runs the corpse
     * lifecycle and disposes 30 machines across the roster and asserts the §4
     * budget on the NET, then holds 8 alive at once and asserts the per-live
     * cost. A regression in either term fails it.
     */
    assert: staged([], `(async () => {
      ${WAIT_VARIETY}
      const r = __CTX__.engine.renderer, M = __CTX__.machines;
      const wait = (ms) => new Promise(res => setTimeout(res, ms));
      const mem = () => ({ geo: r.info.memory.geometries, tex: r.info.memory.textures });
      const kill = (m) => {
        let mesh = null;
        m.root.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
        try {
          m.takeDamage({ point: m.position.clone(), object: mesh, impact: 99999, tear: 0,
            element: 'none', elementAmount: 0, dir: { x: 0, y: 0, z: 1 },
            type: 'hunter', baseDamage: 99999 });
        } catch (e) { /* */ }
        if (m.alive) { try { m._die(); } catch (e) { /* */ } }
      };
      const px = __CTX__.player.position.x, pz = __CTX__.player.position.z;
      // R5 (R28): the staged (role) kinds only; Round 4 cycled every kind and held 8 of one species
      const roster = STAGED_KINDS.filter(k => M.canSpawn ? M.canSpawn(k) : true);
      if (!roster.length) return noKindsSkip() || { pass: null, detail: { note: 'SKIP: no staged kind can spawn', kinds: STAGED_KINDS } };

      // --- warm: one full cycle per kind so every lazy cache is built
      for (const k of roster) {
        const m = M.spawn(k, px + 40, pz + 40);
        if (!m) continue;
        await wait(200); kill(m); await wait(500);
        M.sites.dispose(m); await wait(120);
      }
      await wait(600);

      // --- 30 spawn / kill / dispose cycles, round-robin across the roster
      const a = mem();
      let cycles = 0;
      for (let i = 0; i < 30; i++) {
        const kind = roster[i % roster.length];
        const m = M.spawn(kind, px + 40, pz + 40);
        if (!m) continue;
        cycles++;
        await wait(170);
        kill(m);
        await wait(620);            // let the death FX and the corpse solve run
        M.sites.dispose(m);
        await wait(130);
      }
      await wait(900);
      const b = mem();
      const dGeo = b.geo - a.geo, dTex = b.tex - a.tex;

      // --- per-LIVE-machine cost: 8 of one kind held at once
      const liveKind = (KIND.sentry && roster.includes(KIND.sentry)) ? KIND.sentry : roster[0];
      const c = mem();
      const held = [];
      for (let i = 0; i < 8; i++) {
        const m = M.spawn(liveKind, px + 35 + i, pz + 35);
        if (m) held.push(m);
        await wait(180);
      }
      await wait(700);
      const d = mem();
      const perGeo = held.length ? (d.geo - c.geo) / held.length : 0;
      const perTex = held.length ? (d.tex - c.tex) / held.length : 0;
      for (const m of held) M.sites.dispose(m);
      await wait(700);
      const e = mem();

      const pass = dGeo <= 40 && dTex <= 30 && perGeo <= 1.0 && perTex <= 1.0;
      return { pass, detail: {
        cycles, roster,
        budget: { geometries: 40, textures: 30, perLiveGeo: 1.0, perLiveTex: 1.0 },
        afterCycles: { geoGrowth: dGeo, texGrowth: dTex },
        perLiveMachine: { kind: liveKind, n: held.length,
                          geo: +perGeo.toFixed(2), tex: +perTex.toFixed(2) },
        heldThenReleased: { geoGrowth: e.geo - c.geo, texGrowth: e.tex - c.tex },
      } };
    })()`),
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.machine-ai.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_machine_ai = await (async () => {
/**
 * Round 4 gates — lane `machine-ai` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; VISUAL
 * gates capture a deterministic screenshot judged against `criteria`.
 *
 * Every gate here stages its own scenario and FREEZES the machines it is not
 * measuring — with 24 machines on one valley, a wandering Flanker walking
 * into a stealth test is a different test (see the spatial lane's A24 notes
 * for the same lesson).
 */


const INPUT_ON = `__CTX__.input.enabled = true;`;

/** Block until the deferred variety spawns exist. */
const WAIT_VARIETY = `
  const _t0 = performance.now();
  while (!__CTX__.machines?.varietyReady && performance.now() - _t0 < 25000) {
    await new Promise(r => setTimeout(r, 150));
  }
`;

/** Freeze every machine except `keep` (an array) so nothing wanders in. */
const FREEZE = `function freezeAll(keep) {
  const set = new Set(keep || []);
  for (const m of /* r5-all-machines: freeze */ __CTX__.machines.list) {
    if (set.has(m)) continue;
    if (!m._frozenByGate) { m._frozenByGate = m.update; m.update = () => {}; }
  }
}`;

/** Teleport the player and settle her on the terrain. */
const PLACE = `function place(x, z, opts) {
  const p = __CTX__.player;
  p.position.set(x, 0, z);
  p.velocity.set(0, 0, 0);
  p._snapToGround();
  if (opts && opts.crouch !== undefined) p.setCrouch(!!opts.crouch);
  if (opts && opts.yaw !== undefined) { p.camYaw = opts.yaw; p.heading = opts.yaw + Math.PI; }
  p.moveSpeed = 0;
  return p;
}`;

const GATES = [

  /* ------------------------------------------------------------------ A43 */
  {
    id: 'A43-corpse-lifecycle', kind: 'action', lane: 'machine-ai',
    title: 'Eight wrecks freeze, fade, dispose and schedule a respawn; scene growth <= +40 and nothing of a disposed machine is left in the scene',
    setup: `(async () => { ${INPUT_ON} ${WAIT_VARIETY} })()`,
    settle: 800, timeout: 120000,
    assert: staged([], `(async () => {
      ${FREEZE} ${PLACE}
      const ctx = __CTX__;
      const count = () => { let n = 0; ctx.scene.traverse(() => n++); return n; };
      const p = ctx.player;
      /* W0b fix round 2 (R28; plan §9 instruments-core: "A43-corpse-lifecycle (staged on the Tiller fixture, R28)"):
       * the eight wrecks are STAGED kinds' machines. Round 4 took the eight nearest living machines of any kind,
       * i.e. legacy kinds. When fewer than nine stand, the first resolving role's kind is spawned round the player
       * (one more than eight, so the living-update cost below still has a staged machine to time); the scene count
       * is taken AFTER that staging, as Round 4 took it with its eight already standing. */
      { const __k = noKindsSkip(); if (__k) return __k; }
      const __a0 = anyKind();
      for (let i = 0, have = livesStaged().length; have < 9 && i < 18; i++) {
        const ang = i * 0.7, pp = p.position;
        let s = null;
        try { s = spawnRole(__a0.role, pp.x + Math.cos(ang) * 26, pp.z + Math.sin(ang) * 26); } catch (e) { s = null; }
        if (s) have++;
      }
      await new Promise(r => setTimeout(r, 1200));
      const before = count();
      const live = livesStaged()
        .sort((a, b) => a.position.distanceToSquared(p.position) - b.position.distanceToSquared(p.position))
        .slice(0, 8);
      if (live.length < 8) return { pass: null, detail: 'SKIP: fewer than 8 living machines of a staged kind could be staged (' + live.length + ')' };
      const anchor = live[0].position.clone();
      for (const m of live) {
        let mesh = null; m.root.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
        m.takeDamage({
          point: m.position.clone(), object: mesh, impact: 1e6, tear: 0,
          element: 'none', elementAmount: 0, dir: { x: 0, y: 0, z: 1 }, type: 'hunter', seen: true,
        });
      }
      // step 90 m away, as the gate specifies
      place(anchor.x + 90, anchor.z, { crouch: false });

      /**
       * FREEZE is a SIM-clock stage (SITE.freeze seconds of SIMULATED time).
       * main.js clamps a frame at MAX_FRAME, so under the load of eight
       * simultaneous deaths sim time runs ~0.84-0.94x wall and a fixed 12 s
       * wall sleep sometimes sampled BEFORE the freeze — failing a lifecycle
       * that was working. Poll the wrecks' OWN clock, with a wall timeout.
       */
      const wreckAge = () => { const w = live[0]._wreck; return w ? w.age : 0; };
      const tFreeze = performance.now();
      let frozen = 0;
      while (performance.now() - tFreeze < 30000) {
        await new Promise(r => setTimeout(r, 250));
        frozen = live.filter(m => m._frozen).length;
        if (frozen >= live.length) break;
      }
      const freezeWallS = +((performance.now() - tFreeze) / 1000).toFixed(2);
      const freezeSimS = +wreckAge().toFixed(2);

      // cost of a frozen wreck vs a living machine, same call, same frame
      const t = performance.now() / 1000;
      const timeIt = (list, n) => {
        // an unobserved freeze must read as PENDING, never as a NaN < 0.02
        if (!list.length) return null;
        const t0 = performance.now();
        for (let i = 0; i < n; i++) for (const m of list) { try { m.update(0.016, t); } catch { /* */ } }
        return (performance.now() - t0) / (n * list.length);
      };
      const deadCostMs = timeIt(live.filter(m => m._frozen), 200);
      const alive = livesStaged(m => !m._frozenByGate).slice(0, 3);   // W0b fix round 2: staged kinds only (R28)
      const aliveCostMs = alive.length ? timeIt(alive, 60) : null;

      /**
       * The remaining ~120 s of the audit's 130 s window is run through the
       * site manager's own clock rather than in wall time — advance() calls
       * the SAME update() the frame loop calls, one simulated second at a
       * time. Nothing is skipped; only the waiting is.
       */
      const audit = ctx.machines.sites.advance(130, 1);
      await new Promise(r => setTimeout(r, 300));
      const after = count();
      const disposed = live.filter(m => m._disposed).length;
      const stillListed = /* r5-all-machines: census */ ctx.machines.list.filter(m => live.includes(m)).length;

      /**
       * ORPHAN SWEEP (fix round 1). "growth <= +40" is a NET figure, and the
       * eight removed machine subtrees are hundreds of objects of slack: the
       * eight loot beacons that used to be left standing in the meadow after
       * their wreck disposed scored -711 and passed. So the sweep is explicit
       * now - after disposal NOTHING anywhere in the scene graph may still
       * point at a disposed machine, whether through userData.machine (the
       * loot beam, torn-part debris), userData.fxOwner (any effect that was
       * in flight when the corpse froze) or the machine's own FX ledger. Each
       * such object is both a visible ghost and a retained Machine, with its
       * per-machine cloned materials, gait, AI and parts hanging off it.
       */
      const gone = new Set(live.filter(m => m._disposed));
      const orphans = [];
      ctx.scene.traverse((o) => {
        const u = o.userData;
        if (!u) return;
        if (gone.has(u.machine) || gone.has(u.fxOwner)) {
          orphans.push({ type: o.type, geo: o.geometry ? o.geometry.type : null, visible: o.visible });
        }
      });
      const fxLeft = live.reduce((n, m) => n + (m.fxAudit ? m.fxAudit().inScene : 0), 0);
      const lootLeft = live.filter(m => m._beaconMesh || (m._tornRecs && m._tornRecs.length)).length;

      return {
        pass: deadCostMs === null ? null
          : (disposed >= 8 && (after - before) <= 40 && audit.pending >= 8
            && frozen >= 8 && deadCostMs < 0.02 && stillListed === 0
            && orphans.length === 0 && fxLeft === 0 && lootLeft === 0),
        detail: {
          sceneObjects: { before, after, growth: after - before },
          orphansRetainingADisposedMachine: orphans.length,
          orphanSample: orphans.slice(0, 5),
          fxMeshesStillInScene: fxLeft, wrecksStillHoldingLootObjects: lootLeft,
          frozen, freezeWallS, freezeSimS, disposed, stillInRoster: stillListed,
          frozenUpdateMsPerCall: deadCostMs === null ? null : +deadCostMs.toFixed(5),
          livingUpdateMsPerCall: aliveCostMs === null ? null : +aliveCostMs.toFixed(4),
          respawnsScheduled: audit.pending, nextRespawnInS: audit.nextRespawnIn,
          note: deadCostMs === null
            ? 'PENDING: no wreck reached the freeze stage inside a 30 s wall timeout'
            : 'freeze is observed on the wrecks own sim clock (polled, 30 s wall cap); the remaining 130 s window is advanced through SiteManager.update(1) x130',
        },
      };
    })()`),
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.combat.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_combat = await (async () => {
/**
 * Round 4 gates — lane `combat` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; VISUAL
 * gates capture a deterministic screenshot judged against `criteria`.
 *
 * GATE IDS. §4 names these A49-A54 / V28 / V29.  `machine-rig` already owns
 * `A49-fx-pool-clean` and `A50-hulls-visible` — the NUMBERS overlap, the full
 * ids do not, and the runner keys on the full id string (exactly as
 * A28-jump-arc / A28-run-cadence and A31-crouch-aim / A31-aim-strafe-skate
 * already coexist), so the §4 names are used verbatim and nothing collides.
 *
 * Every gate stages its own scenario and FREEZES the machines it is not
 * measuring: 24 machines share this valley and a wandering Flanker walking
 * into a nock-timing test is a different test.
 */


const INPUT_ON = `__CTX__.input.enabled = true;`;

/** Block until the deferred variety spawns exist (Colossus is one of them). */
const WAIT_VARIETY = `
  const _t0 = performance.now();
  while (!__CTX__.machines?.varietyReady && performance.now() - _t0 < 25000) {
    await new Promise(r => setTimeout(r, 150));
  }
`;

/** Freeze every machine except `keep` so nothing wanders into the scenario. */
const FREEZE = `function freezeAll(keep) {
  const set = new Set(keep || []);
  for (const m of /* r5-all-machines: freeze */ __CTX__.machines.list) {
    if (set.has(m)) continue;
    if (!m._frozenByGate) { m._frozenByGate = m.update; m.update = () => {}; }
  }
}`;

/** Park a machine: no route travel, no wander, heading held, unaware. */
const PARK = `function park(m, heading) {
  m.route = [m.position.clone()];
  m._wpIndex = 0;
  m._waitT = 1e6;
  if (heading !== undefined) m.heading = heading;
  m.suspicion = 0;
  m._unseenT = 99;
  try { m.ai.search.stop(); m.ai.engage.reset(); } catch {}
  m.setState('patrol');
}`;

/** Teleport the player and settle her on the terrain. */
const PLACE = `function place(x, z, opts) {
  const p = __CTX__.player;
  p.position.set(x, 0, z);
  p.velocity.set(0, 0, 0);
  p._snapToGround();
  if (opts && opts.crouch !== undefined) p.setCrouch(!!opts.crouch);
  if (opts && opts.yaw !== undefined) { p.camYaw = opts.yaw; p.heading = opts.yaw + Math.PI; }
  p.moveSpeed = 0;
  return p;
}`;

/**
 * SIM seconds. The frame loop clamps a long frame, so on a thrashing shared
 * GPU wall time runs as much as 2x sim time; anything specified in GAME
 * seconds (nock windows, draw ramps) must be counted on `engine.simTime` or
 * the gate measures the box, not the build.  Same lesson as machine-ai's
 * SIMCLOCK; combat additionally needs it because Concentration and hitstop
 * both bend `timeScale` underneath the measurement.
 */
const SIMCLOCK = `
  const simNow = () => (__CTX__.engine ? __CTX__.engine.simTime : performance.now() / 1000);
  async function simSleep(s, each, capX = 3) {
    const t0 = simNow(), w0 = performance.now();
    while (simNow() - t0 < s && performance.now() - w0 < s * 1000 * capX + 4000) {
      await new Promise(r => setTimeout(r, 30));
      if (each) each(simNow() - t0);
    }
    return simNow() - t0;
  }
  async function simUntil(fn, s, each, capX = 3) {
    const t0 = simNow(), w0 = performance.now();
    while (!fn() && simNow() - t0 < s && performance.now() - w0 < s * 1000 * capX + 4000) {
      await new Promise(r => setTimeout(r, 16));
      if (each) each(simNow() - t0);
    }
    return simNow() - t0;
  }
`;

/**
 * Stand the player a set distance from a machine, facing it, with the roster
 * frozen and the target parked.  `back` puts her BEHIND the machine (the
 * Silent Strike approach); otherwise she faces its front.
 */
const STAGE = `async function stage(role, dist, opts) {
  // R5: a ROLE (gate-roster KIND) on a named place (gate-places), never a species or a coordinate
  const o = opts || {};
  const C = __CTX__;
  let m = C.machines.list.find((x) => x.kind === KIND[role] && x.alive !== false && !x._disposed)
    || (await stageRole(role));
  freezeAll([]);
  if (!m) return null;
  if (m._frozenByGate) { m.update = m._frozenByGate; m._frozenByGate = null; }
  // move the target somewhere flat and clear, well away from the herd (gatePlaces.duelGround, or o.place)
  const G = PLACE(o.place || 'duelGround');
  const hx = G.x, hz = G.z;
  m.position.set(hx, C.terrain.getHeight(hx, hz), hz);
  if (m.root) m.root.position.copy(m.position);
  park(m, o.mHeading !== undefined ? o.mHeading : 0);
  m.health = m.maxHealth;
  m.alive = true;
  // the player: behind the machine (heading 0 = +Z, so behind is -Z)
  const a = o.back ? (m.heading + Math.PI) : m.heading;
  const px = hx + Math.sin(a) * dist, pz = hz + Math.cos(a) * dist;
  place(px, pz, { crouch: !!o.crouch });
  /* FACING. camYaw is the ORBIT angle and the lens looks the other way: the
   * camera's world direction is yaw + PI (player.heading = camYaw + PI), so
   * setting camYaw to the bearing points her directly AWAY from the target —
   * which is how the first run of A49 swung four times and hit nothing. */
  await faceMachine(m);
  await new Promise(r => setTimeout(r, 200));
  return m;
}`;

/**
 * Aim the lens at a machine from wherever the player ended up.
 *
 * camYaw is the ORBIT angle and the lens looks the other way: the camera's
 * world direction is yaw + PI (player.heading = camYaw + PI). Setting camYaw
 * to the bearing points her directly AWAY from the target — which is how the
 * first run of A49 swung four times and hit nothing.
 */
const FACE = `async function faceMachine(m) {
  const p = __CTX__.player;
  const b = Math.atan2(m.position.x - p.position.x, m.position.z - p.position.z);
  p.camYaw = b + Math.PI;
  p.heading = b;
  p.camPitch = 0;
  p.moveSpeed = 0;
  try { p._updateCamera?.(0); } catch {}
  await new Promise(r => setTimeout(r, 120));
}`;

/**
 * HOLD A MACHINE ON ITS MARK.
 *
 * `stage()` deliberately leaves the target's `update` live so it animates and
 * reacts — but a Flanker staged 8 m in front of the player DETECTS her and
 * charges. Measured on port 5208: it closed 6.8 m during a single full draw,
 * so a crosshair solved onto its chest before the draw was aiming at empty
 * grass by the time the arrow left, and V28 filmed a miss. `pin` restores the
 * transform after every one of the machine's own steps: the rig, the mixer and
 * the reaction channels all still run, the machine simply does not travel.
 */
const PIN = `function pin(m, heading) {
  if (m._pinned) return m._pinned;
  const base = m.update.bind(m);
  const home = m.position.clone();
  const h = heading !== undefined ? heading : m.heading;
  m.update = (dt, t) => {
    base(dt, t);
    m.position.copy(home);
    m.heading = h;
    if (m.root) { m.root.position.copy(home); m.root.updateMatrixWorld(true); }
  };
  m._pinned = { home, stop() { m.update = base; m._pinned = null; } };
  return m._pinned;
}`;

const GATES = [

  /* ------------------------------------------------------------------ A51 */
  {
    id: 'A51-nock-gap', kind: 'action', lane: 'combat',
    title: 'Two consecutive full-draw hunter shots are 1.05-1.40 s apart (was 0.714 s)',
    setup: INPUT_ON,
    settle: 400, timeout: 90000,
    assert: `(async () => {
      ${FREEZE} ${PLACE} ${SIMCLOCK}
      const C = __CTX__;
      freezeAll([]);
      place(0, 0, { crouch: false });
      C.combat.setWeapon(1, { silent: true });
      C.combat.ammo.hunter = 60;

      /* MEASURE ON THE CLOCK THE FEATURE RUNS ON.
       *
       * The interval is a REAL-TIME feel number: nockTime and drawTime are
       * both integrated from min(0.05, performance.now() delta) once per
       * frame (see combat.js, "Real time comes from a monotonic clock").
       * Neither wall time nor engine.simTime is that clock. Wall time lets a
       * stalled frame inflate the gap; simTime lets it DEFLATE the gap, which
       * is how this gate read 1.039 s for a 1.12 s interval on a run where the
       * shared GPU was thrashing hard enough to lose the browser three times —
       * simTime advances by realDt * timeScale with realDt clamped to
       * MAX_FRAME, so a 200 ms frame contributes 50 ms of sim and 200 ms of
       * nock. Accumulating the same clamped delta on rAF measures exactly what
       * the draw integrates, in both directions. Bounds are unchanged. */
      let clk = 0, _prev = performance.now(), _stop = false;
      const _tickClk = () => {
        const now = performance.now();
        clk += Math.min(0.05, Math.max(0, (now - _prev) / 1000));
        _prev = now;
        if (!_stop) requestAnimationFrame(_tickClk);
      };
      requestAnimationFrame(_tickClk);

      const shots = [];
      C.events.on('arrow-fired', (e) => shots.push({
        t: clk, sim: simNow(), draw: e.drawStrength ?? e.draw ?? 0,
      }));

      /* A bow LOOSES ON RELEASE, so the fastest legal pair of full-draw shots
       * is: hold to full, release (shot 1), re-press immediately, hold to full,
       * release (shot 2). The interval that measures is loose -> loose, and it
       * must be nockTime + drawTime = 0.42 + 0.70 = 1.12 s: the string cannot
       * start bending until the next arrow is physically on it. */
      C.player.aiming = true;
      C.input.mouse.buttons |= 4;      // RMB: raise the bow (starts the nock)
      await simSleep(0.1);
      for (let s = 0; s < 2; s++) {
        C.input.mouse.buttons |= 1;
        // wait for full draw; the nock gate is what makes this take >0.42 s
        await simUntil(() => C.combat.drawStrength >= 0.995, 3.0);
        const want = shots.length + 1;
        C.input.mouse.buttons &= ~1;   // loose
        await simUntil(() => shots.length >= want, 1.0);
        // re-press on the very next tick: no human pause in the measurement
      }
      await simSleep(0.1);
      _stop = true;
      C.input.mouse.buttons &= ~4;
      C.player.aiming = false;

      if (shots.length < 2) {
        return { pass: false, detail: { shots: shots.length, note: 'second shot never loosed' } };
      }
      const gap = shots[1].t - shots[0].t;
      return {
        pass: gap >= 1.05 && gap <= 1.40 && shots[0].draw >= 0.95 && shots[1].draw >= 0.95,
        detail: {
          gap: +gap.toFixed(3),
          simGap: +(shots[1].sim - shots[0].sim).toFixed(3),
          draws: shots.slice(0, 2).map((s) => +s.draw.toFixed(2)),
          nockTime: C.combat.activeWeapon.nockTime,
          drawTime: C.combat.activeWeapon.drawTime,
          expected: +(C.combat.activeWeapon.nockTime + C.combat.activeWeapon.drawTime).toFixed(2),
        },
      };
    })()`,
  },

  /* ------------------------------------------------------------------ A52 */
  {
    id: 'A52-arrow-drop', kind: 'action', lane: 'combat',
    title: 'At 55 m a full-draw hunter arrow lands 2.5-5 m BELOW the crosshair; launch within 0.3 deg of the ray',
    setup: INPUT_ON,
    settle: 400, timeout: 90000,
    assert: staged(['sentry'], placed(['rangeGround'], `(async () => {
      ${FREEZE} ${PARK} ${PLACE} ${SIMCLOCK} ${FACE}
      const C = __CTX__, T = C.player.position.constructor;
      freezeAll([]);

      /* Give the crosshair something REAL to land on at 55 m, so the aim point
       * is the game's own (no hand-written aimPoint that _updateAimPoint would
       * overwrite on the next frame) and the shot is the one a player takes. */
      const m = await stageRole('sentry');
      if (!m) return { pass: null, detail: 'SKIP: no sentry (' + KIND.sentry + ') to aim at' };
      const RG = PLACE('rangeGround'), hx = RG.x, hz = RG.z;   // gatePlaces.rangeGround: 55 m of clear flat sight line along +Z
      m.position.set(hx, C.terrain.getHeight(hx, hz), hz);
      if (m.root) m.root.position.copy(m.position);
      park(m, 0);
      m.health = m.maxHealth * 1e6;    // it must survive to be aimed at again

      const RANGE = 55;
      const p = place(hx, hz + RANGE, {});
      C.combat.setWeapon(1, { silent: true });
      C.combat.selectAmmo('sabina-bow', 'hunter');
      C.combat.ammo.hunter = 60;
      await faceMachine(m);
      // level the crosshair on its chest, not its feet
      const chest = new T().copy(m.position); chest.y += (m.height ?? 1.8) * 0.55;
      const eye = new T(); C.camera.getWorldPosition(eye);
      p.camPitch = Math.atan2(chest.y - eye.y, Math.hypot(chest.x - eye.x, chest.z - eye.z));
      try { p._updateCamera?.(0); } catch {}
      await new Promise(r => setTimeout(r, 200));

      let fired = null;
      C.events.on('arrow-fired', (e) => { if (!fired) fired = e; });

      C.player.aiming = true;
      C.input.mouse.buttons |= 4;
      await simSleep(0.7);             // clear the nock window
      C.input.mouse.buttons |= 1;
      await simUntil(() => C.combat.drawStrength >= 0.99, 2.4);
      const draw = C.combat.drawStrength;
      C.input.mouse.buttons &= ~1;
      await simUntil(() => !!fired, 1.5);
      C.input.mouse.buttons &= ~4;
      C.player.aiming = false;
      m.health = m.maxHealth;
      if (!fired) return { pass: false, detail: { draw: +draw.toFixed(2), note: 'no arrow fired' } };
      if (!fired.dir || !fired.origin || !fired.aimPoint) {
        return { pass: false, detail: 'arrow-fired must publish origin/dir/aimPoint' };
      }

      const origin = new T(fired.origin.x, fired.origin.y, fired.origin.z);
      const aim = new T(fired.aimPoint.x, fired.aimPoint.y, fired.aimPoint.z);
      const got = new T(fired.dir.x, fired.dir.y, fired.dir.z).normalize();

      /* 1. LAUNCH HONESTY. The finding is a hidden gravity LOFT term that
       * tilted every shot up by exactly the drop it was about to take, so the
       * arrow always landed on the crosshair. The arrow must leave the nock
       * pointed AT the crosshair's world hit and nowhere else. */
      const want = aim.clone().sub(origin).normalize();
      const offDeg = Math.acos(Math.max(-1, Math.min(1, want.dot(got)))) * 180 / Math.PI;
      // and specifically: no UPWARD bias (that is the shape a loft term has)
      const liftDeg = (Math.asin(Math.max(-1, Math.min(1, got.y)))
        - Math.asin(Math.max(-1, Math.min(1, want.y)))) * 180 / Math.PI;

      /* 2. HONEST DROP. Integrate the SHIPPED arrow — the pool publishes its
       * own gravity and drag — out to 55 m of horizontal range, and compare
       * its height there with the straight crosshair line at the same range. */
      const G = C.combat.arrows.gravity, DRAG = C.combat.arrows.drag;
      const speed = fired.speed ?? 62;
      const pos = origin.clone();
      const v = got.clone().multiplyScalar(speed);
      let horiz = 0, tFly = 0, px = pos.x, pz = pos.z;
      const dt = 1 / 480;
      for (let i = 0; i < 480 * 12 && horiz < RANGE; i++) {
        v.multiplyScalar(Math.max(0, 1 - DRAG * dt));
        v.y -= G * dt;
        pos.addScaledVector(v, dt);
        horiz += Math.hypot(pos.x - px, pos.z - pz);
        px = pos.x; pz = pos.z;
        tFly += dt;
      }
      const wantFlat = Math.hypot(want.x, want.z);
      const line = origin.clone().addScaledVector(want, horiz / Math.max(1e-6, wantFlat));
      const drop = line.y - pos.y;
      return {
        pass: offDeg <= 0.3 && liftDeg <= 0.3 && drop >= 2.5 && drop <= 5.0,
        detail: {
          launchOffDeg: +offDeg.toFixed(3),
          upwardBiasDeg: +liftDeg.toFixed(3),
          dropM: +drop.toFixed(2),
          rangeM: +horiz.toFixed(1),
          flightS: +tFly.toFixed(2),
          gravity: G, drag: DRAG, speed: +speed.toFixed(1),
          draw: +draw.toFixed(2),
        },
      };
    })()`)),
  },

  /* ------------------------------------------------------------------ A53 */
  {
    id: 'A53-conc-not-on-sprint', kind: 'action', lane: 'combat',
    title: 'Sprinting into an aim never arms Concentration (Shift held from the sprint has no edge left)',
    setup: INPUT_ON,
    settle: 400, timeout: 90000,
    assert: `(async () => {
      ${FREEZE} ${PLACE} ${SIMCLOCK}
      const C = __CTX__;
      freezeAll([]);
      const p = place(0, 0, {});
      C.combat.steady.active = false;
      C.combat.steady.gauge = 1;
      p.aiming = false;
      C.input.mouse.buttons = 0;

      // hold Shift+W and build to sprint speed
      const sprint = C.input.codeFor?.('sprint') || 'ShiftLeft';
      C.input.keys.add('KeyW');
      C.input.keys.add(sprint);
      C.input.keys.add('ShiftLeft');
      let vmax = 0;
      await simSleep(2.6, () => { vmax = Math.max(vmax, p.moveSpeed ?? 0); });

      // NOW press RMB, Shift still down — the old edge (aiming && shiftDown)
      // fired here and burned the gauge for free
      C.input.mouse.buttons |= 4;
      p.aiming = true;
      let armed = false, tsMin = 1;
      await simSleep(1.2, () => {
        if (C.combat.steady.active) armed = true;
        tsMin = Math.min(tsMin, C.engine.timeScale);
      });
      const active = C.combat.steady.active;
      const ts = C.engine.timeScale;

      /* And the control half: releasing Shift and pressing it again WHILE
       * aiming must still arm it, or the fix has just deleted the feature. */
      C.input.keys.delete(sprint);
      C.input.keys.delete('ShiftLeft');
      await simSleep(0.25);
      C.input.keys.add(sprint);
      await simSleep(0.45);
      const rearms = C.combat.steady.active;

      // clean up
      C.input.keys.delete(sprint); C.input.keys.delete('ShiftLeft'); C.input.keys.delete('KeyW');
      C.input.mouse.buttons &= ~4;
      p.aiming = false;
      await simSleep(0.4);

      return {
        pass: !armed && !active && Math.abs(ts - 1) < 0.02 && rearms,
        detail: {
          sprintSpeed: +vmax.toFixed(2),
          armedBySprint: armed,
          activeAfterAim: active,
          timeScale: +ts.toFixed(3),
          minTimeScale: +tsMin.toFixed(3),
          rearmsOnFreshPress: rearms,
        },
      };
    })()`,
  },

  /* ------------------------------------------------------------------ V29 */
  {
    id: 'V29-wielded-carry', kind: 'visual', lane: 'combat',
    reference: 'reference/r5/gates-perf/bow-in-hand (A-reference-set, W0b fix round 3: the real-world subject its absorbing lane re-stages against)',
    title: 'Jogging toward the alert flanker, the bow is LOW IN THE LEFT HAND — never on her back',
    settle: 900, timeout: 150000,
    setup: stagedSetup(['flanker'], placedSetup(['impactGround'], `(async () => {
      ${WAIT_VARIETY} ${FREEZE} ${PARK} ${PLACE} ${SIMCLOCK} ${FACE} ${STAGE} ${PIN}
      const C = __CTX__;
      C.input.enabled = true;
      const m = await stage('flanker', 16, { place: 'impactGround', mHeading: Math.PI });
      if (!m) { __skipCard('STAGING FAILED: the flanker kind (' + KIND.flanker + ') could not be staged — this frame has no subject'); return; }
      C.combat.setWeapon(1, { silent: true });
      pin(m);                     // alert, but it does not get to close the gap

      /* The finding is that a jog BETWEEN arrows stowed the bow. So: shoot
       * once (which starts the 8 s holster window), drop the aim, then jog.
       * The machine is ALERT and inside THREAT_RANGE, which is the second,
       * independent reason the bow must stay out. */
      C.combat.noteCombatAction();
      m.setState('alert');
      m.suspicion = 1;
      m.lastKnown = C.player.position.clone();

      const p = C.player;
      p.aiming = false;
      C.input.mouse.buttons = 0;
      // jog at the machine: W held, no sprint
      p.camYaw = Math.atan2(m.position.x - p.position.x, m.position.z - p.position.z);
      p.heading = p.camYaw;
      C.input.keys.add('KeyW');
      await simSleep(1.4);

      /* FREEZE FIRST, THEN FRAME.
       * The boom puts the camera at bearing camYaw from her, so camYaw = her
       * heading looks back at her FACE and camYaw = heading + PI is the
       * over-the-shoulder shot. But the controller RE-ALIGNS the camera behind
       * her while she runs: setting the yaw and then sleeping half a second
       * gave the over-the-shoulder shot back every time, which is why the
       * first cut of this gate filmed her back. Stop the sim, THEN place the
       * lens, so nothing can swing it round again. */
      C.input.keys.delete('KeyW');
      C.engine.requestTimeScale('studio', 0);
      await new Promise(r => setTimeout(r, 260));
      const b2 = Math.atan2(m.position.x - p.position.x, m.position.z - p.position.z);
      p.heading = b2;
      p.camYaw = b2 - 1.15;   // front-LEFT quarter: her left hand toward camera
      p.camPitch = 0.05;
      try { p._updateCamera?.(0); } catch {}
      await new Promise(r => setTimeout(r, 200));
      try { p._updateCamera?.(0); } catch {}
    })()`)),
    criteria: 'The hero is mid-jog toward the alert flanker, filmed from her front-left quarter so both her LEFT HAND '
      + 'and her BACK are visible. PASS requires the bow to be HELD IN HER LEFT HAND, carried low and raked across '
      + 'the front of her body (limbs angled down/forward), with her left arm swing visibly damped — the arm is not '
      + 'pumping freely like the right one. '
      + 'FAIL if the bow is slung diagonally across her BACK, if there is no bow visible anywhere, or if the bow is '
      + 'levelled/aimed like she is shooting (she is not aiming here).',
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.shell-hud.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_shell_hud = await (async () => {
/**
 * Round 4 gates — lane `shell-hud` (docs/ROUND4-AUDIT.md §4, port 5214).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; a console
 * error during a gate is an automatic FAIL. VISUAL gates capture a PNG and are
 * graded against `criteria`.
 *
 * GATE IDS. Every id registered across tools/gates.config.mjs and
 * tools/gates.round4.*.mjs was checked before these were claimed. `A71` and
 * `V37` were both free, so they keep the audit's names unsuffixed. `A71b`
 * … `A71e` are new ids for the rest of the lane's §2 findings — the audit
 * gives this lane two gates but eleven findings, and the four extras are what
 * makes the other nine literal instead of asserted-by-screenshot. None of them
 * collides. Nothing here touches another lane's gate.
 *
 * WHY THE NUMBERS COME OUT OF `window.__HUD_DEBUG__`. The HUD is DOM, and the
 * only honest way to assert "the player can read their health" is to measure
 * the elements the browser actually laid out. `__HUD_DEBUG__.surfaces()` is a
 * read-only pass over the live nodes (`getComputedStyle` + client rects) built
 * in src/ui/hud.js — it reports what was drawn, it does not decide it. Nothing
 * in the game reads it.
 */


/** Page-context helper: N rendered frames, so the HUD's update() has run. */
/**
 * TIMEOUTS. These gates carry 150–180 s budgets, not the 45–60 s they were
 * written with. Nothing about what they assert changed: sixteen lanes run their
 * suites on this one box at once, and under that contention a page that boots in
 * 8 s quiet took 17 minutes — `A71e` failed the full run on `gate assert timeout`
 * having passed the same assertions twice in isolation (7.6 s, 24 s). A budget
 * that fails on the neighbour's load is measuring the box, not the HUD.
 */
const FRAMES = `
  const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };`;

const GATES = [

  /* --------------------------- ui-19 / combat-concentration-presentation */
  {
    id: 'A71d-conc-veil',
    kind: 'action',
    lane: 'shell-hud',
    title: 'Concentration pulls a desaturate + cool-tint + vignette veil, and lets it go',
    timeout: 150000,
    settle: 1200,
    /**
     * combat-concentration-presentation. `combat` owns the gauge; this lane
     * owns what it LOOKS like. The veil ramps off `steady-start` /
     * `-end` with a poll on `combat.steady.active` as the belt, so the
     * gate drives the events (the published contract) and then checks that the
     * veil element is actually painting — opacity on both the saturation layer
     * and the tint layer, not just a class.
     */
    assert: `(async () => {
      ${FRAMES}
      const hud = window.__HUD_DEBUG__;
      if (!hud) return { pass: false, detail: 'no window.__HUD_DEBUG__' };
      const veilEl = document.getElementById('cal-veil');
      if (!veilEl) return { pass: false, detail: 'no #cal-veil element' };
      __CTX__.input.enabled = true;
      await frames(8);

      const off0 = hud.surfaces().concentration;
      __CTX__.events.emit('steady-start', { gauge: 1 });
      await frames(40);                      // > the 0.22 s attack
      const on = hud.surfaces().concentration;
      const sat = parseFloat(getComputedStyle(veilEl.querySelector('.cal-veil-sat')).opacity) || 0;
      const tint = parseFloat(getComputedStyle(veilEl.querySelector('.cal-veil-tint')).opacity) || 0;
      const painting = getComputedStyle(veilEl).display !== 'none'
        && parseFloat(getComputedStyle(veilEl).opacity) > 0.05;

      __CTX__.events.emit('steady-end', { gauge: 0 });
      await frames(60);                      // > the 0.34 s release
      const off1 = hud.surfaces().concentration;

      const checks = {
        startsClear: off0.veil < 0.05 && off0.on === false,
        ramps: on.veil > 0.9 && on.on === true,
        desaturates: sat > 0.3,
        tints: tint > 0.5,
        painting,
        releases: off1.veil < 0.05 && off1.on === false,
      };
      const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
      return { pass: failed.length === 0,
        detail: { failed, off0, on, sat: +sat.toFixed(3), tint: +tint.toFixed(3), off1 } };
    })()`,
  },

  /* -------------------------------- ui-05 / onboarding-objective-guidance */
  {
    id: 'A71g-tracker-live',
    kind: 'action',
    lane: 'shell-hud',
    title: 'The quest tracker is readable at full health and at boot, and survives the vitals hide',
    timeout: 150000,
    settle: 1600,
    /**
     * The tracker was built as a child of the vitals cluster, and the vitals'
     * 4 s full-health hide zeroed the shared parent's opacity — so the quest
     * text was invisible in every calm state, INCLUDING at boot (the idle
     * timer is seeded past threshold) and at the one moment it must appear:
     * the objective changing. The two timers are deliberately different
     * (4 s vs 26 s), so they cannot share an opacity.
     *
     * Graded on EFFECTIVE opacity — the product up the ancestor chain — not
     * the element's own class, which is what let the old parent hide it while
     * the audit still called it visible.
     */
    assert: `(async () => {
      ${FRAMES}
      const hud = window.__HUD_DEBUG__;
      if (!hud) return { pass: false, detail: 'no window.__HUD_DEBUG__' };
      __CTX__.input.enabled = true;
      const p = __CTX__.player;
      p.health = p.maxHealth;          // the calm state the tracker exists for
      await frames(6);

      // boot-adjacent read: full health, nothing hostile, no key held
      const atFull = hud.surfaces().tracker;

      // let the vitals' 4 s hide actually fire, then read again
      const t0 = performance.now();
      while (performance.now() - t0 < 5200) { p.health = p.maxHealth; await frames(4); }
      const afterHide = hud.surfaces();
      const vitalsHidden = afterHide.health.visible === false;

      // the moment it MUST be legible: the objective changes
      __CTX__.events.emit('quest-objective', {
        quest: 'gate', id: 'gate-obj', label: 'Gate objective', have: 0, need: 1,
      });
      await frames(20);
      const onChange = hud.surfaces().tracker;

      const checks = {
        hasText: (atFull.text || '').trim().length > 0 || (atFull.title || '').trim().length > 0,
        readableAtFullHealth: atFull.opacity > 0.9 && atFull.visible === true,
        vitalsStillHide: vitalsHidden === true,          // the hide itself is intact
        survivesVitalsHide: afterHide.tracker.opacity > 0.3
          && afterHide.tracker.visible === true,
        revealedOnObjective: onChange.opacity > 0.9 && onChange.visible === true,
      };
      const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
      return { pass: failed.length === 0,
        detail: { failed, atFull, afterHide: afterHide.tracker,
          vitals: afterHide.health.visible, onChange } };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.shell-menus.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_shell_menus = await (async () => {
/**
 * Round 4 gates — lane `shell-menus` (docs/ROUND4-AUDIT.md §4, port 5215).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available; a console
 * error during a gate is an automatic FAIL. VISUAL gates capture a PNG and are
 * graded against `criteria`.
 *
 * ------------------------------------------------------------------ gate ids
 * Every id registered across `tools/gates.config.mjs` and every
 * `tools/gates.round4.*.mjs` was listed before these were claimed. `A68`,
 * `A69`, `A70`, `A72` and `V38` were all free, so the audit's four action
 * gates and its visual keep their names unsuffixed. (`A71*` belongs to
 * `shell-hud` — the compass — and is not touched here.) Three extras are
 * added on free ids because the §4 block gives this lane five gates for
 * eleven findings:
 *
 *   A70b-node-travel   the brazier half of `missing-systems-title-save-brazier-flow`
 *   A70c-title-flow    `ui-18` / `onboarding-loop-title-screen` made LITERAL —
 *                      V38 is judged from a PNG, this counts the logos
 *   A72b-accessibility `missing-systems-accessibility`: HUD scale, colourblind
 *                      palette, reduced motion and hold-vs-toggle, each
 *                      measured where it lands rather than where it is stored
 *
 * --------------------------------------------------------------- no bleed
 * Gates share one browser, and `localStorage` is per-origin, not per-page: a
 * settings write or a fog reveal from a gate here would still be there when
 * another lane's gate booted three gates later, silently changing its FOV or
 * its save slot. Every gate below snapshots the whole store on entry and puts
 * it back in a `finally` — keys it added are removed, keys it changed are
 * restored — so the profile a later gate boots into is the one it would have
 * had if this lane's gates had never run.
 */

/** Page-context helper: N rendered frames (so `update()` has actually run). */
const FRAMES = `
  const frames = (n) => new Promise(r => { let i = 0; const t = () => (++i >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  const wait = (ms) => new Promise(r => setTimeout(r, ms));`;

/** Page-context helper: leave localStorage exactly as it was found. */
const STORAGE_GUARD = `
  const snapStorage = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; };
  const restoreStorage = (snap) => {
    try {
      const now = [];
      for (let i = 0; i < localStorage.length; i++) now.push(localStorage.key(i));
      for (const k of now) if (!(k in snap)) localStorage.removeItem(k);
      for (const k of Object.keys(snap)) if (localStorage.getItem(k) !== snap[k]) localStorage.setItem(k, snap[k]);
    } catch { /* storage off */ }
  };`;

/** Page-context helper: a real keydown in the window capture phase. */
const KEY = `
  const key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));`;

/** Page-context helper: block until the menus system has installed itself. */
const WAIT_MENUS = `
  const waitMenus = async (ms = 20000) => {
    const t0 = performance.now();
    while (!__CTX__.menus && performance.now() - t0 < ms) await wait(100);
    return __CTX__.menus;
  };`;

const GATES = [
  /* ===================================================================== */
  /* ui-13 — winning the game used to require a page reload                 */
  /* ===================================================================== */
  {
    id: 'A68-no-softlock', kind: 'action', lane: 'shell-menus',
    title: 'Victory is a 3 s banner, not a state the session cannot leave',
    settle: 900, timeout: 60000,
    /**
     * THE SOFT-LOCK HAD TWO HALVES and the gate has to see both.
     *
     * 1. `hud._showVictory()` set `ctx.state = 'victory'` and nothing ever set
     *    it back, so Escape did nothing and only F5 returned the game. The
     *    assert waits past this lane's 3 s banner and demands `'playing'`, then
     *    proves the pause hub answers Escape afterwards.
     * 2. `hud._victoryShown` is a LATCH, and `hud`'s own `player-respawn`
     *    handler re-asserts `state = 'victory'` while it is set — so a build
     *    that only fixed (1) soft-locked again on the next death instead. The
     *    assert therefore also kills the player after the banner and checks the
     *    world comes back.
     */
    assert: `(async () => {${FRAMES}${KEY}${STORAGE_GUARD}
      const snap = snapStorage();
      try {
        const c = __CTX__, m = c.menus;
        if (!m) return { pass: null, detail: 'SKIP: menus not installed' };
        const out = {};
        /**
         * WATCH THE CARD, DO NOT SAMPLE IT. This used to read visibility at a
         * fixed +400 ms and again at +4.4 s. Both are guesses about when the
         * card starts, and inside the full 176-gate suite the box is loaded
         * enough that the start slips past 400 ms — the gate then reported
         * "never shown" AND "still up at 4.4 s" AND a stuck hud latch, none of
         * which were true (it passed 3/3 standalone on the same commit). A
         * phantom failure in a soft-lock gate is worse than no gate: it trains
         * you to ignore the one alarm that means the session cannot recover.
         *
         * So: poll for the card to appear, then poll for it to clear, and
         * measure its LIFETIME FROM THE EVENT rather than from whenever this
         * loop first caught it — the card's own timer starts at the event, so
         * that number is load-independent. Strictly more than the old version
         * checked: appearance, a real on-screen duration (not a one-frame
         * flash), clearance, and only then the latch.
         */
        const t0 = performance.now();
        c.events.emit('victory', { source: 'gate' });
        let shownAt = -1;
        while (performance.now() - t0 < 4000) {
          if (m.audit().victory.visible) { shownAt = performance.now() - t0; break; }
          await frames(2);
        }
        out.duringBanner = { state: c.state, visible: shownAt >= 0, shownAfterMs: Math.round(shownAt) };
        let clearedAt = -1;
        while (performance.now() - t0 < 13000) {
          if (!m.audit().victory.visible) { clearedAt = performance.now() - t0; break; }
          await frames(2);
        }
        out.banner = { state: c.state, visible: m.audit().victory.visible,
                       clearedAfterMs: Math.round(clearedAt) };
        out.hudLatch = c.hud?._victoryShown ?? null;
        key('Escape'); await frames(4);
        out.escOpensHub = { hub: m.hubOpen, state: c.state, tabs: m.audit().tabsVisible };
        key('Escape'); await frames(4);
        out.escCloses = { hub: m.hubOpen, state: c.state };

        // the second half: the latch must not re-lock the next death
        const p = c.player;
        p.takeDamage(9999);
        await wait(1600);
        out.deathAfterVictory = { state: c.state, victoryVisible: m.audit().victory.visible };
        m.respawn('rest');
        await wait(400);
        out.respawned = { state: c.state, hp: Math.round(p.health) };

        const pass = out.duringBanner.visible === true
          && out.banner.state === 'playing' && out.banner.visible === false
          // a real banner, and one the session actually leaves: >= 1.5 s on
          // screen rules out a one-frame flash, <= 9 s rules out the soft-lock
          && out.banner.clearedAfterMs >= 1500 && out.banner.clearedAfterMs <= 9000
          && out.hudLatch !== true
          && out.escOpensHub.hub === true && out.escOpensHub.state === 'paused'
          && out.escCloses.hub === false && out.escCloses.state === 'playing'
          && out.deathAfterVictory.state !== 'victory'
          && out.respawned.state === 'playing' && out.respawned.hp > 0;
        return { pass, detail: out };
      } finally { restoreStorage(snap); }
    })()`,
  },

  /* ===================================================================== */
  /* ui-01 + ui-02 — the pause hub and the world map                        */
  /* ===================================================================== */
  {
    id: 'A70-hub-tabs', kind: 'action', lane: 'shell-menus',
    title: 'Escape opens a 7-tab hub; M/J/I/O/K/N/, each open theirs; a map click plants a compass waypoint in metres',
    settle: 1200, timeout: 90000,
    /**
     * Four of the seven tabs are another lane's screen — the hub ROUTES to
     * `progression.openQuestLog/openSkills` and `items.openInventory/
     * openNotebook` rather than re-drawing them. So "the tab opened" is two
     * different facts depending on the tab, and the gate checks the right one
     * for each: a delegated tab must have handed the screen to its owner
     * (`menus.delegated === id`, and `ctx.state` parked on that lane's own
     * panel state), a local tab must have rendered into the hub body.
     *
     * The waypoint half is measured on the COMPASS, not on the map: the audit
     * asks for "a waypoint that appears on the compass with metres", and that
     * ribbon belongs to `shell-hud`. The beacon in map.js renders it only while
     * that lane publishes no `hud.setWaypoint`, so the gate accepts either
     * renderer and reads the metres off whichever one is live.
     */
    assert: `(async () => {${FRAMES}${KEY}${STORAGE_GUARD}
      const snap = snapStorage();
      try {
        const c = __CTX__, m = c.menus;
        if (!m) return { pass: null, detail: 'SKIP: menus not installed' };
        const out = { tabs: [] };

        key('Escape'); await frames(6);
        out.open = { hub: m.hubOpen, state: c.state, tabsVisible: m.audit().tabsVisible, count: m.audit().tabs.length };

        const PLAN = [['KeyM','map'],['KeyJ','quests'],['KeyI','inventory'],['KeyO','crafting'],
                      ['KeyK','skills'],['KeyN','notebook'],['Comma','settings']];
        for (const [code, id] of PLAN) {
          key(code); await frames(8);
          const delegated = m.delegated === id;
          out.tabs.push({ code, id, tab: m.tab, delegated, state: c.state,
                          body: m.hubBody.childElementCount, ok: m.tab === id && (delegated || m.hubBody.childElementCount > 0) });
        }

        // back to the map and plant a waypoint with a real click
        key('KeyM'); await frames(8);
        const cv = m.map.canvas;
        const r = cv.getBoundingClientRect();
        cv.dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * 0.63, clientY: r.top + r.height * 0.37, bubbles: true }));
        await frames(4);
        out.waypoint = m.map.waypoint ? { x: +m.map.waypoint.x.toFixed(1), z: +m.map.waypoint.z.toFixed(1) } : null;
        out.distance = m.map.distanceToWaypoint();
        out.mapBaked = m.map.audit().baked;
        out.markers = m.map.audit().markers;

        key('Escape'); await frames(6);
        out.closed = { hub: m.hubOpen, state: c.state };
        await wait(700);          // the beacon re-measures the compass at 2 Hz

        const b = m.beacon.audit();
        const hudOwns = typeof c.hud?.setWaypoint === 'function';
        const compass = document.querySelector('.cal-compass');
        const metres = (b.text || '').match(/(\\d+)\\s*m/);
        out.compass = { hudOwns, beaconVisible: b.visible, beaconText: b.text,
                        beaconOpacity: b.opacity, compassFound: !!compass,
                        docked: !!(b.rect && compass && Math.abs(b.rect.x - compass.getBoundingClientRect().x) < 40) };

        const waypointOnCompass = hudOwns
          ? true                                    // shell-hud renders it; A71 is its gate
          : (b.visible && b.opacity > 0.5 && !!metres
             && Math.abs(parseInt(metres[1], 10) - out.distance) <= 2);

        const pass = out.open.hub === true && out.open.state === 'paused'
          && out.open.tabsVisible === true && out.open.count === 7
          && out.tabs.every(t => t.ok)
          && !!out.waypoint && out.distance > 1 && out.mapBaked === true && out.markers >= 8
          && out.closed.hub === false && out.closed.state === 'playing'
          && waypointOnCompass;
        return { pass, detail: out };
      } finally { restoreStorage(snap); }
    })()`,
  },

  /* ===================================================================== */
  /* ui-18 / onboarding-loop-title-screen — the literal half of V38          */
  /* ===================================================================== */
  {
    id: 'A70c-title-flow', kind: 'action', lane: 'shell-menus',
    title: 'Title: one logo, no keybind wall, press-any-key → moving aerial dolly → vertical menu',
    plain: true, settle: 1000, timeout: 90000,
    /**
     * `plain: true` boots the real title screen (no `?shot=1` auto-start). The
     * audit's V38 fails "on a double logo or a keybind wall" — a judge reading
     * a PNG can miss a second wordmark scrolled under the fold, so this counts
     * the RENDERED ones: every `.cal-logo` with a non-zero box and a non-zero
     * opacity. The dolly is measured as metres of camera travel, because a
     * still vista with a menu over it looks identical in a screenshot.
     *
     * TOTAL TRAVEL WAS NOT ENOUGH, AND THE OLD `> 8` PROVED IT TWICE OVER.
     * When the closing ease was keyed to title time instead of time-since-
     * press, the camera TELEPORTED on the press — 35 m in one frame after an
     * 8 s title — and the displacement check happily counted the teleport as
     * the move. Worse, the slow orbit alone covers ~9 m in this window, so
     * `> 8` could be cleared by a camera that never closed in at all. Raising
     * the number would not have fixed either hole, and it is not even stable:
     * the sim clock runs at ~87% of wall clock on a loaded box (a 20 s hold
     * advances the title timer 17.3 s), so measured travel here ranges 10.0 to
     * 12.3 m run to run. Displacement is the wrong instrument.
     *
     * So the gate measures the quantities the shot is AUTHORED in, published
     * by `audit().title.dolly`, and holds the title 5 s first so that a
     * title-time-keyed ease has something to have wrongly spent:
     *
     *   heldEase     0 while nobody has pressed — the move has not started.
     *   easeAtPress  read 3 frames after the key. This is the direct inverse
     *                of the regression: press-relative it is ~0, title-time it
     *                would already be smoothstep(5/9) = 0.60.
     *   beat.stage   still 'dolly' 500 ms after the press — the menu waits out
     *                its 1.1 s beat instead of appearing on the first frame
     *                (the other half of the same bug).
     *   endEase      > 0.2 and radiusDrop > 6 m — the move actually RAN, and
     *                the radius only shrinks under the ease, never under the
     *                orbit, so this cannot be satisfied by orbiting.
     *   firstStep    the press-frame step in metres: < 2 against a 35 m
     *                regression and a 0.197 m measured truth.
     *   maxStep      the largest step of ANY frame in the window, same units.
     *                This is the teleport check, and it is asserted in METRES
     *                rather than m/s on purpose. Speed sounds like the better
     *                instrument, but it divides a sim-time-driven step by WALL
     *                time, and those diverge: main.js clamps realDt to
     *                MAX_FRAME = 0.05 s, so one frame can move the camera at
     *                most ~0.34 m no matter how long it took, while a fast 5 ms
     *                frame right after a slow one reads as 68 m/s — a flake, not
     *                a jump. The clamp is exactly what makes the metre bound
     *                sound: 0.33-0.34 m measured, ceiling 3, regression 35.
     *                `peakSpeed` is still reported, just not asserted.
     *
     * `dollyMetres > 8` stays as a floor so the gate keeps failing if the
     * camera stops moving altogether, but it is no longer load-bearing.
     */
    assert: `(async () => {${FRAMES}${KEY}${WAIT_MENUS}${STORAGE_GUARD}
      const snap = snapStorage();
      try {
        const c = __CTX__;
        const m = await waitMenus();
        if (!m) return { pass: null, detail: 'SKIP: menus not installed' };
        const out = { state: c.state };
        const a0 = m.audit();
        out.press = { stage: a0.title.stage, pressVisible: a0.title.pressVisible,
                      menuVisible: a0.title.menuVisible, logos: a0.title.logos,
                      wall: a0.title.keybindWallInTitle };
        const cam = c.camera;

        // sit on the title the way a player does — reading the line, looking at
        // the valley. A press-relative ease does not care; a title-time ease has
        // now spent 6 s of its 9 s budget and must discharge it in one frame.
        await wait(5000);
        out.heldTitleMs = 5000;
        out.stillPressed = m.audit().title.stage === 'press';

        out.heldEase = m.audit().title.dolly.ease;   // 0 while nobody has pressed
        out.startRadius = m.audit().title.dolly.radius;

        const p0 = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
        // sample every rendered frame across the press, not just the endpoints
        let peak = 0, maxStep = 0, samples = 0, firstStep = -1;
        let lx = p0.x, ly = p0.y, lz = p0.z, lt = performance.now();
        let sampling = true;
        const tick = () => {
          if (!sampling) return;
          const now = performance.now();
          const el = (now - lt) / 1000;
          if (el > 0.0005) {
            const step = Math.hypot(cam.position.x - lx, cam.position.y - ly, cam.position.z - lz);
            const speed = step / el;
            if (speed > peak) peak = speed;
            if (step > maxStep) maxStep = step;
            if (firstStep < 0) firstStep = step;
            samples++;
            lx = cam.position.x; ly = cam.position.y; lz = cam.position.z; lt = now;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);

        key('Space');
        // the ease must START at the press, not resume mid-flight: read it on
        // the first frames after the key. A title-time ease held for 5 s would
        // already be at smoothstep(5/9) = 0.60 here.
        await frames(3);
        out.easeAtPress = m.audit().title.dolly.ease;
        // and the menu must still be waiting out its 1.1 s beat
        await wait(500);
        out.beat = { stage: m.audit().title.stage, ease: m.audit().title.dolly.ease };

        // ride the move out well past the beat: at ~87% sim-to-wall this is
        // ~3.9 s of ease, far enough in that the thresholds below are not
        // measuring the box's frame rate
        await wait(4000);
        sampling = false;
        const a1 = m.audit();
        const p1 = cam.position;
        out.menu = { stage: a1.title.stage, menuVisible: a1.title.menuVisible,
                     items: a1.title.menuItems, logos: a1.title.logos,
                     pressVisible: a1.title.pressVisible };
        out.dollyMetres = +Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z).toFixed(2);
        out.endEase = a1.title.dolly.ease;
        out.radiusDrop = +(out.startRadius - a1.title.dolly.radius).toFixed(2);
        out.peakSpeed = +peak.toFixed(1);   // reported for diagnosis, not asserted
        out.maxStep = +maxStep.toFixed(3);
        out.firstStep = +firstStep.toFixed(3);
        out.speedSamples = samples;

        // the manual moved behind a button; the wall is gone from the title
        out.manual = { inTitle: !!document.querySelector('#title .keybinds-panel'), held: !!m._manualNode };
        m.openModal('manual'); await frames(4);
        out.manualModal = { open: m.modal === 'manual', rows: document.querySelectorAll('.mn-modal-body .controls-grid > div').length };
        m.closeModal();
        m.openModal('credits'); await frames(4);
        out.credits = { open: m.modal === 'credits',
                        sections: document.querySelectorAll('.mn-modal-body .mn-cred-sec').length,
                        rows: document.querySelectorAll('.mn-modal-body .mn-cred-row').length };
        m.closeModal();

        const pass = out.state === 'title'
          && out.press.stage === 'press' && out.press.pressVisible === true
          && out.press.menuVisible === false && out.press.wall === false
          && out.press.logos === 1
          && out.menu.stage === 'menu' && out.menu.menuVisible === true
          && out.menu.items >= 4 && out.menu.logos === 1 && out.menu.pressVisible === false
          && out.stillPressed === true && out.heldEase === 0
          && out.easeAtPress < 0.05 && out.beat.stage === 'dolly'
          && out.endEase > 0.2 && out.radiusDrop > 6
          && out.dollyMetres > 8
          && out.speedSamples > 20 && out.firstStep < 2 && out.maxStep < 3
          && out.manual.inTitle === false && out.manualModal.rows >= 10
          && out.credits.sections >= 5 && out.credits.rows >= 10;
        return { pass, detail: out };
      } finally { restoreStorage(snap); }
    })()`,
  },

  /* ===================================================================== */
  /* camera-feel-13 / audio-14 — settings survive a reload                   */
  /* ===================================================================== */
  {
    id: 'A72-settings-persist', kind: 'action', lane: 'shell-menus',
    title: 'Sensitivity 2× + invert Y + FOV survive a real page reload and reach input/player',
    settle: 900, timeout: 240000,
    /**
     * A GENUINE SECOND BOOT, not a re-read. The audit says "reload"; a gate
     * cannot navigate its own page without destroying the execution context
     * its assert lives in, so the reload happens in a same-origin IFRAME: the
     * whole game boots again — `Player`'s constructor seeding its `??=`
     * defaults onto a fresh `ctx.settings`, `installMenus` constructing a new
     * `SettingsStore` off the SAME localStorage — and the gate reads the
     * values out of that second context. That ordering is the thing worth
     * testing: a store that loaded before the defaults were seeded would be
     * silently clobbered by them and every number below would read 1.
     *
     * `?q=low` keeps the second renderer cheap; measured ~15 s on this box.
     */
    assert: `(async () => {${FRAMES}${STORAGE_GUARD}
      const snap = snapStorage();
      let frame = null;
      try {
        const c = __CTX__, m = c.menus;
        if (!m) return { pass: null, detail: 'SKIP: menus not installed' };
        const out = {};
        m.settings.set('sensitivity', 2);
        m.settings.set('invertY', true);
        m.settings.set('fov', 78);
        m.settings.set('vol_music', 0.34);
        out.stored = JSON.parse(localStorage.getItem('cal.settings.v5') || 'null');
        out.live = { sens: c.settings.sensitivity, inv: c.settings.invertY, fov: c.settings.fov,
                     inputShares: c.input.settings === c.settings,
                     inputSens: c.input.opt('sensitivity'), inputInv: c.input.opt('invertY') };

        frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;left:-4000px;top:0;width:640px;height:400px;border:0';
        frame.src = '/?shot=1&q=low';
        document.body.appendChild(frame);
        const t0 = performance.now();
        while (!frame.contentWindow?.__READY__ && performance.now() - t0 < 180000) await wait(250);
        out.bootMs = Math.round(performance.now() - t0);
        const w = frame.contentWindow;
        if (!w?.__READY__) return { pass: false, detail: { ...out, error: 'second boot never became READY' } };
        const t1 = performance.now();
        while (!w.__CTX__.menus && performance.now() - t1 < 25000) await wait(100);
        await wait(900);      // let its frame loop run so player.js has read the FOV

        const s = w.__CTX__.settings;
        out.reloaded = {
          menus: !!w.__CTX__.menus,
          restoredFromStore: w.__CTX__.menus?.settings?.audit?.().stored ?? null,
          sens: s.sensitivity, inv: s.invertY, fov: s.fov,
          inputShares: w.__CTX__.input.settings === s,
          inputSens: w.__CTX__.input.opt('sensitivity'),
          inputInv: w.__CTX__.input.opt('invertY'),
          playerFovBase: w.__CTX__.player.fovBase,
          music: w.__CTX__.audio?.volumes?.()?.music ?? null,
        };

        const r = out.reloaded;
        const pass = out.live.inputSens === 2 && out.live.inputInv === true
          && r.restoredFromStore === true
          && r.sens === 2 && r.inv === true && r.fov === 78
          && r.inputShares === true && r.inputSens === 2 && r.inputInv === true
          && Math.abs(r.playerFovBase - 78) < 0.01
          && (r.music === null || Math.abs(r.music - 0.34) < 0.02);
        return { pass, detail: out };
      } finally {
        try { frame?.remove(); } catch { /* already gone */ }
        restoreStorage(snap);
      }
    })()`,
  },

  /* ===================================================================== */
  /* missing-systems-accessibility                                          */
  /* ===================================================================== */
  {
    id: 'A72b-accessibility', kind: 'action', lane: 'shell-menus',
    title: 'HUD scale, colourblind palette, reduced motion and hold-crouch each land where they are read',
    settle: 900, timeout: 60000,
    /**
     * Each row is checked at its DESTINATION, never at the store: the HUD scale
     * on the variable `hud.css` reads, the palette on the computed
     * `--cal-accent` every panel inherits, reduced motion on the body class the
     * animations are keyed to AND on the camera-shake value it is supposed to
     * zero, and hold-crouch by pressing and releasing C and watching
     * `player.crouching`.
     */
    assert: `(async () => {${FRAMES}${KEY}${STORAGE_GUARD}
      const snap = snapStorage();
      try {
        const c = __CTX__, m = c.menus;
        if (!m) return { pass: null, detail: 'SKIP: menus not installed' };
        const S = m.settings;
        const out = {};
        const hudRoot = c.hud?.rootEl ?? document.getElementById('hud');
        const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--cal-accent').trim();

        out.accentBefore = accent();
        S.set('hudScale', 1.3); await frames(3);
        out.hudScale = { pref: getComputedStyle(document.documentElement).getPropertyValue('--hud-scale-pref').trim(),
                         onHud: hudRoot?.style.getPropertyValue('--hud-scale').trim() ?? '',
                         settings: c.settings.hudScale };
        S.set('colourblind', 'deuteranopia'); await frames(3);
        out.palette = { accent: accent(), changed: accent() !== out.accentBefore };
        S.set('reducedMotion', true); await frames(3);
        out.reduced = { body: document.body.classList.contains('cal-reduced-motion'),
                        shake: c.settings.cameraShake, flag: c.settings.reducedMotion };

        // hold-vs-toggle, measured on the player
        const p = c.player;
        p.setCrouch?.(false);
        S.set('holdCrouch', 'toggle');
        key('KeyC'); await frames(3);
        const toggledOn = p.crouching;
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'C', bubbles: true }));
        await frames(3);
        out.toggle = { after: p.crouching, stillCrouched: p.crouching === true && toggledOn === true };
        p.setCrouch?.(false);
        S.set('holdCrouch', 'hold');
        key('KeyC'); await frames(3);
        const heldOn = p.crouching;
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'C', bubbles: true }));
        await frames(3);
        out.hold = { down: heldOn, afterRelease: p.crouching };

        // and every one of them is on disk for the next launch
        const raw = JSON.parse(localStorage.getItem('cal.settings.v5') || '{}');
        out.persisted = { hudScale: raw.hudScale, colourblind: raw.colourblind,
                          reducedMotion: raw.reducedMotion, holdCrouch: raw.holdCrouch };

        S.reset();
        await frames(3);
        out.afterReset = { accent: accent(), body: document.body.classList.contains('cal-reduced-motion') };

        const pass = out.hudScale.settings === 1.3 && out.hudScale.pref === '1.3'
          && out.hudScale.onHud !== ''
          && out.palette.changed === true
          && out.reduced.body === true && out.reduced.shake === 0 && out.reduced.flag === true
          && out.toggle.stillCrouched === true
          && out.hold.down === true && out.hold.afterRelease === false
          && out.persisted.hudScale === 1.3 && out.persisted.colourblind === 'deuteranopia'
          && out.persisted.reducedMotion === true && out.persisted.holdCrouch === 'hold'
          && out.afterReset.body === false;
        return { pass, detail: out };
      } finally { restoreStorage(snap); }
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.progression.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_progression = await (async () => {
/**
 * Round 4 gates — lane `progression` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve
 * { pass, detail } in page context with __CTX__/__GAME__ available.
 *
 * `src/main.js` belongs to `core-platform`, so this lane cannot add itself to
 * the construction list. Every gate therefore brings the lane up itself with
 * `installProgression(ctx)` — the one line core-platform will add to main.js
 * (see the INTEGRATION NOTE at the top of src/core/progression.js). The call is
 * idempotent and registers the system into the live frame loop, so a gate is
 * measuring the shipped code path, not a test harness.
 *
 * Gate ids A64/A65/A66/A67 were checked against every registered id across
 * tools/gates.config.mjs and tools/gates.round4.*.mjs before being claimed —
 * none of them was taken, so they keep the audit's names unsuffixed.
 */


const KEYS = ['cal.save.v5', 'cal.checkpoint.v5', 'cal.meta.v5', 'cal.v6.meta', ...[1, 2, 3].flatMap((n) => [`cal.v6.slot${n}.named`, `cal.v6.slot${n}.checkpoint`])];   // M1.6f: save v6 keys (systems)

/**
 * Gates share one browser profile, so localStorage carries between them: a save
 * (or a difficulty) written by A65 would otherwise change what A64 measures.
 * Every gate that is not deliberately testing persistence starts from nothing.
 */
const RESET = `for (const k of ${JSON.stringify(KEYS)}) { try { localStorage.removeItem(k); } catch { /* locked down */ } }`;

/** Shared page-context helpers. Injected into an assert body, not imported. */
const HELP = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Wait for a predicate, polling at 100 ms. Returns whether it came true. */
async function until(fn, ms) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) { if (fn()) return true; await sleep(100); }
  return !!fn();
}
/**
 * Wait for N seconds of SIMULATED time.
 *
 * FIX ROUND 1 (judge: "A66 is non-deterministic - it failed on a clean
 * full-lane run and passed alone"). The 5 Hz samplers in Progression.update
 * accumulate the fixed-step dt, not wall time, and main.js clamps a loaded
 * frame to MAX_STEPS = 3 - so under a 15-file suite 0.2 s of sim can take well
 * over a second of wall clock. Every wait in this file is now either on the
 * observable itself (until) or on this clock, never on sleep().
 */
const simWait = (ctx, s, cap = 25000) => {
  const t0 = ctx.engine.simTime;
  return until(() => ctx.engine.simTime - t0 >= s, cap);
};
/**
 * The deferred variety kinds stream in after boot. R5: Round 4 waited for its
 * own 24 sites; the roster now changes size every wave, so wait for the
 * variety load and a site count that has held still for 1 s.
 */
const rosterReady = async (ctx) => {
  await until(() => ctx.machines?.varietyReady && ctx.machines.sites.sites.length > 0, 40000);
  let n = -1, still = 0;
  await until(() => { const k = ctx.machines?.sites?.sites?.length ?? 0; still = k === n ? still + 1 : 0; n = k; return still >= 10; }, 8000);
  return true;
};
/** Kill a machine through the real damage path, not by setting a flag. */
function slay(m) {
  m.takeDamage({
    impact: (m.maxHealth || 500) * 4 + 5000,
    tear: 0, element: 'none',
    point: m.position.clone(),
    dir: { x: 0, y: 0, z: 1 },
    type: 'gate',
  });
  return m.alive === false;
}
/** Stable comparable form of an alive-set (mirrors SaveSystem.rosterKey). */
const rosterKey = (rows) => (rows || []).map((r) => (r.site ?? 'x') + ':' + r.kind).sort().join(',');
const liveRoster = (ctx) => /* r5-all-machines: census */ ctx.machines.list
  .filter((m) => m && m.alive && !m._disposed && m._site)
  .map((m) => ({ site: m._site.id, kind: m.kind }));
`;

const GATES = [
  /* ------------------------------------------------------------------ A64 */

  /* ------------------------------------------------------------------ A65 */
  {
    id: 'A65-save-restore', kind: 'action', lane: 'progression',
    title: 'Save at the brazier, kill two machines, RELOAD the page, Continue — quest stage, inventory, ammo, position and alive-set all match',
    timeout: 180000,
    /**
     * A literal page reload, not a simulated one. The setup builds a
     * distinctive run, saves it, then scrambles the live world so a restore
     * that quietly did nothing cannot pass — and schedules `location.reload()`
     * on the way out. The runner's settle window covers the navigation; the
     * assert runs on the FRESH document, waits for its own boot, and only then
     * calls Continue. Nothing but the bytes in localStorage crosses over.
     */
    setup: placedSetup(['rest'], `(async () => {
      ${HELP}${ROSTER}
      // R5: a setup that throws after writing its scratch keys removes them (no later gate sees them)
      try {
      // recorded BEFORE anything of ours runs: main.js has to have built it
      const preinstalled = !!__CTX__.progression
        && (__GAME__.systems || []).some((sy) => sy && sy.name === 'progression');
      ${RESET}
      const ctx = __CTX__;
      const m = await import('/src/core/progression.js');
      const prog = m.installProgression(ctx);
      prog.newGame('normal');
      ctx.input.enabled = true;
      localStorage.setItem('__A65_PRE__', preinstalled ? '1' : '0');
      await rosterReady(ctx);

      prog.setDifficulty('hard');
      prog.addXp(700, 'gate');                     // a couple of levels
      prog.unlock('brave-precision');
      prog.talkTo('varl'); prog.closeDialogue();   // one tutorial step done

      // two real kills, so the saved alive-set is genuinely short. These come
      // FIRST: a kill pays shards into the inventory, so stamping the
      // distinctive counts before them would leave the payout on top and the
      // gate would be asserting a number it had already invalidated.
      /* W0b fix round 2 (R28): the two victims are machines of a STAGED kind in the AUTHORED roster. The save's
       * alive-set is keyed by boot site ids (save.js _applyRoster reconciles existing sites only), so a gate-spawned
       * machine's site does not exist after the reload and killing one would prove nothing; Round 4 killed the first
       * two site machines of any kind, i.e. legacy kinds. With fewer than two such machines the kill clause (and
       * restoreWasReal, which rests on it) reports SKIP-legacy (R28) and every other clause is still graded. */
      const __boot = Number.isFinite(ctx.machines?._bootSiteId) ? ctx.machines._bootSiteId : -1;
      const __authored = livesStaged((x) => !!x._site && x._site.id < __boot);
      const victims = __authored.slice(0, 2);
      const killSkip = victims.length < 2
        ? 'SKIP-legacy (R28): the kill clause needs two machines of a staged kind in the AUTHORED roster (the save alive-set is keyed by boot site ids; a gate-spawned site does not survive the reload); the authored roster holds '
          + __authored.length + ' of the staged kinds (' + (STAGED_KINDS.join(', ') || 'none') + '), until an Instrument site lands (instruments-a W1)'
        : null;
      const killedSites = killSkip ? [] : victims.map((v) => v._site.id);
      if (!killSkip) {
        for (const v of victims) slay(v);
        await until(() => victims.every((v) => v.alive === false), 8000);
      }

      // Distinctive counts that the pockets can actually HOLD. focus-items caps
      // metal-shards at 500, and SaveSystem.apply clamps a restore to the same
      // published capacity, so stuffing 777 in here would make the gate demand
      // that a load reproduce an illegal inventory.
      const setTo = (id, n) => {
        const cap = typeof ctx.inventory.capacity === 'function' ? ctx.inventory.capacity(id) : Infinity;
        if (n > cap) throw new Error('gate wants ' + n + ' ' + id + ' but the cap is ' + cap);
        ctx.inventory.counts.set(id, n);
      };
      setTo('metal-shards', 321);
      setTo('ridge-wood', 13);
      if (ctx.combat && ctx.combat.ammo) ctx.combat.ammo.hunter = 7;
      // let the 5 Hz inventory sampler re-baseline — on ITS clock, not the wall's
      await simWait(ctx, 0.5);

      const p = ctx.player;
      // R5: a save spot 70 m E / 68 m S of REST (Round 4 wrote the same spot as a literal)
      const SAVE_AT = { x: PLACE('rest').x + 70, z: PLACE('rest').z - 68 };
      p.position.set(SAVE_AT.x, p.position.y, SAVE_AT.z);
      p.velocity.set(0, 0, 0);
      p._snapToGround && p._snapToGround();

      // FIX ROUND 2 — the world-content ledgers have to cross the reload too,
      // or a save/load cycle becomes an XP farm for every one-shot pickup.
      prog.award({ xp: 25, reason: 'fieldbook', id:'a65-dp' });
      prog.discover('a65-place');

      const res = prog.save('brazier');
      const snap = prog.saves.read('cal.save.v5');

      const expected = {
        bytes: res.bytes,
        level: prog.level, totalXp: prog.totalXp, xpIntoLevel: prog.xpIntoLevel,
        skillPoints: prog.skillPoints, unlocked: [...prog.unlocked].sort(),
        difficulty: prog.difficulty,
        quests: prog.serialize().quests,
        // read back, never hardcoded: whatever the world actually held is what
        // the save must reproduce
        shards: ctx.inventory.count('metal-shards'),
        wood: ctx.inventory.count('ridge-wood'),
        ammoHunter: ctx.combat && ctx.combat.ammo ? ctx.combat.ammo.hunter : null,
        px: SAVE_AT.x, pz: SAVE_AT.z,
        killedSites, killSkip,
        rosterKey: rosterKey(snap.world.roster),
        aliveAtSave: snap.world.roster.length,
      };
      localStorage.setItem('__A65__', JSON.stringify(expected));

      // scramble everything the restore is supposed to put back
      prog.addXp(5000, 'gate');
      ctx.inventory.counts.set('metal-shards', 3);
      ctx.inventory.counts.set('ridge-wood', 0);
      if (ctx.combat && ctx.combat.ammo) ctx.combat.ammo.hunter = 99;
      p.position.set(PLACE('rest').x - 168, p.position.y, PLACE('rest').z + 124);   // scrambled: far from the save spot

      setTimeout(() => location.reload(), 250);
      return { saved: res.ok, bytes: res.bytes, aliveAtSave: expected.aliveAtSave, killedSites };
      } catch (err) { localStorage.removeItem('__A65_PRE__'); localStorage.removeItem('__A65__'); throw err; }
    })()`),
    settle: 4000,
    assert: `(async () => {
      ${HELP}
      // R5: read the gate's scratch keys and remove them FIRST, before any early return, so no
      // later gate in this browser profile sees them (brand's A-storage-keys allows cal.*.v5 only)
      const preinstalledBefore = localStorage.getItem('__A65_PRE__') === '1';
      const raw = localStorage.getItem('__A65__');
      localStorage.removeItem('__A65_PRE__'); localStorage.removeItem('__A65__');
      // --- this is a brand new document: wait for its own boot ---
      const booted = await until(() => window.__READY__ === true && window.__CTX__, 90000);
      if (!booted) return { pass: false, detail: 'the reloaded page never reached __READY__' };
      const ctx = window.__CTX__;
      // the RELOADED document has to bring the lane up on its own, too
      const preinstalledAfter = !!ctx.progression
        && (window.__GAME__.systems || []).some((sy) => sy && sy.name === 'progression');
      await rosterReady(ctx);

      if (!raw) return { pass: false, detail: 'setup never wrote its expectation (did the reload happen?)' };
      const want = JSON.parse(raw);

      const m = await import('/src/core/progression.js');
      const prog = m.installProgression(ctx);
      const freshRosterKey = rosterKey(liveRoster(ctx));   // the untouched world

      // "Continue" — exactly what the title screen calls.
      const info = prog.saveInfo();
      if (!info) return { pass: false, detail: 'no save survived the reload' };
      const res = prog.continueGame();
      await simWait(ctx, 0.5);

      const p = ctx.player;
      const got = {
        level: prog.level, totalXp: prog.totalXp, xpIntoLevel: prog.xpIntoLevel,
        skillPoints: prog.skillPoints, unlocked: [...prog.unlocked].sort(),
        difficulty: prog.difficulty,
        quests: prog.serialize().quests,
        shards: ctx.inventory.count('metal-shards'),
        wood: ctx.inventory.count('ridge-wood'),
        ammoHunter: ctx.combat && ctx.combat.ammo ? ctx.combat.ammo.hunter : null,
        px: p.position.x, pz: p.position.z,
        rosterKey: rosterKey(liveRoster(ctx)),
        alive: liveRoster(ctx).length,
      };

      // one-shot ledgers survived: the fieldbook cannot be re-farmed, and the
      // place stays discovered (checked AFTER "got", so it cannot skew the XP)
      const reAward = prog.award({ xp: 25, reason: 'fieldbook', id:'a65-dp' });
      const stillDiscovered = prog.hasDiscovered('a65-place');

      const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const checks = {
        reloaded: booted,
        // the product, not the harness, constructs the lane — on both documents
        integratedBefore: preinstalledBefore,
        integratedAfter: preinstalledAfter,
        level: got.level === want.level,
        xp: got.totalXp === want.totalXp && got.xpIntoLevel === want.xpIntoLevel,
        skills: eq(got.unlocked, want.unlocked) && got.skillPoints === want.skillPoints,
        difficulty: got.difficulty === want.difficulty,
        questStage: eq(got.quests, want.quests),
        inventory: got.shards === want.shards && got.wood === want.wood,
        ammo: got.ammoHunter === want.ammoHunter,
        position: Math.abs(got.px - want.px) < 0.75 && Math.abs(got.pz - want.pz) < 0.75,
        aliveSet: got.rosterKey === want.rosterKey,
        aliveCount: got.alive === want.aliveAtSave,
        // the restore actually DID something: the fresh world was not already
        // the saved one (two machines had to be culled to get there)
        restoreWasReal: freshRosterKey !== want.rosterKey,
        applyOk: res.ok === true,
        awardLedger: reAward === 0,
        discoverLedger: stillDiscovered === true,
      };
      // W0b fix round 2 (R28): restoreWasReal rests on the kill clause; with that clause SKIP-legacy it is not graded,
      // and the row can never PASS (a FAIL of any other clause still FAILs it)
      if (want.killSkip) delete checks.restoreWasReal;
      const failed = Object.keys(checks).filter((k) => !checks[k]);
      if (want.killSkip && failed.length === 0) {
        return { pass: null, detail: { verdict: want.killSkip + ' — every other clause PASSED (' + Object.keys(checks).length + ' checks)', failed, checks,
          got: { ...got, quests: got.quests.length, rosterKey: undefined }, want: { ...want, quests: want.quests.length, rosterKey: undefined }, applied: res.applied, error: res.error } };
      }
      return {
        pass: failed.length === 0,
        detail: { failed, checks, got: { ...got, quests: got.quests.length, rosterKey: undefined }, want: { ...want, quests: want.quests.length, rosterKey: undefined }, applied: res.applied, error: res.error },
      };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.world-ground.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_world_ground = await (async () => {
/**
 * Round 4 gates — lane `world-ground` (docs/ROUND4-AUDIT.md §4).
 *
 * Same contract as tools/gates.config.mjs: ACTION gates resolve { pass, detail }
 * in page context with __CTX__/__GAME__ available; VISUAL gates capture a
 * deterministic screenshot judged against `criteria`.
 *
 * Two of these measure PIXELS, not counters, on purpose:
 *
 *  - A59's coverage term renders the frame twice, once with `vegetation.group`
 *    hidden, and calls a pixel "visible ground" only when the two frames agree.
 *    A density number can be gamed by shrinking a card until nothing covers
 *    anything; an A/B of the real framebuffer cannot. Grass shadow casting is
 *    switched off for both halves so the diff is occlusion and nothing else.
 *  - A58 scans the whole play disc rather than four hand-picked coordinates, so
 *    a surface that exists only under a single texel cannot count as a surface.
 *
 * A60 walks the LIVE machine routes (`machines.list[].route`), not terrain's
 * private copy of the spawn table — the whole point of the finding is that the
 * grass covers the lanes the machines actually patrol.
 */

/** Page-context kit: direct rendering + framebuffer reads, no rAF in between. */



const GATES = [

  /* --------------------------------------------------------------------- */
  /**
   * THIS LANE'S HALF OF THE FOOTSTEP CONTRACT.
   *
   * `A76-footfalls` (audio's gate) is the one that judges what a surface SOUNDS
   * like, and it currently FAILS on `surfacesFallingBackToGrass: ['ash']`
   * because `audio`'s `SURFACE_SET` has no entry for the surface this lane's
   * burn scar introduced. `src/audio/audio.js` is not this lane's file, so this
   * gate deliberately does NOT re-assert A76's bar — that would either weaken
   * it or duplicate a failure someone else must fix.
   *
   * What it asserts is the half this lane CAN be held to, and fix round 2 made
   * that half load-bearing: every MATERIAL this lane models has a foley route,
   * and the vocabulary `surfaceAt()` actually EMITS is a subset of the modelled
   * one in which every name carries the same route it would have had. A future
   * biome that invents a ground therefore cannot reach a consumer as a name
   * that consumer has never heard of — the emit map degrades it to a name
   * with an identical foley set — and if it invents one with no route at all,
   * this goes red in `world-ground`'s own lane run at the moment of invention,
   * rather than as a mystery footstep in audio's gate three lanes later.
   */
  {
    id: 'A58b-surface-audio-world-ground', kind: 'action', lane: 'world-ground',
    title: 'every name in Terrain.MATERIALS has a published Terrain.SURFACE_AUDIO '
      + 'foley route, every route names a set audio actually has, and the '
      + 'vocabulary surfaceAt() emits never changes a foley set',
    timeout: 30000,
    settle: 400,
    assert: `(() => {
      const ctx = __CTX__;
      const T = ctx.terrain;
      if (!T) return { pass: null, detail: 'SKIP: terrain not published' };
      const SURFACES = T.constructor.MATERIALS || T.constructor.SURFACES;
      const EMITTED = T.constructor.SURFACES;
      const EMIT = T.constructor.SURFACE_EMIT || {};
      const MAP = T.constructor.SURFACE_AUDIO;
      if (!MAP || typeof MAP !== 'object') {
        return { pass: false, detail: 'Terrain.SURFACE_AUDIO is not published' };
      }
      const unrouted = SURFACES.filter((s) => !MAP[s]);
      const stray = Object.keys(MAP).filter((s) => !SURFACES.includes(s));
      /* FIX ROUND 2: the emitted vocabulary must be a SUBSET of the modelled
       * one, every material must have an emit target that is itself emitted,
       * and a material that emits something else must land on a name carrying
       * the SAME foley set — i.e. the degradation may lose a distinction, and
       * may never change the sound. (audio's own A76 is the live half.) */
      const badEmit = SURFACES.filter((s) => !EMIT[s] || !EMITTED.includes(EMIT[s])
        || MAP[EMIT[s]] !== MAP[s]);
      const strayEmitted = EMITTED.filter((s) => !SURFACES.includes(s));

      /* Every route must name a set the bank can actually PLAY. Ask the live
       * sample bank (bank.has), not a hard-coded list, so a route to a set that
       * audio later renames or drops fails here rather than going silent in the
       * field. The bank loads asynchronously; if it is not up yet the check
       * degrades to the naming shape and says so, rather than inventing a red
       * or a green from an unloaded bank. */
      /* ONLY a LOADED bank is an authority on what exists. Under the gate
       * harness the sample bank reports {loaded:false, size:0} — the footstep
       * path is procedural there, which is exactly why A76 can watch
       * "foot/grass" play with nothing on disk. Asking an empty bank whether it
       * "has" foot/grass answers false for every set and would turn this gate
       * into a permanent red that says nothing about this lane. So introspect
       * only when the bank is actually up, and otherwise check the half that is
       * always checkable: that every route is a well-formed set name. */
      const A = ctx.audio;
      const bank = A && A.bank;
      const audit = bank && typeof bank.audit === 'function' ? bank.audit() : null;
      const canAsk = !!(bank && typeof bank.has === 'function'
        && audit && audit.loaded && audit.sets > 0);
      const unknown = [];
      for (const s of SURFACES) {
        const set = MAP[s];
        if (!set) continue;
        const ok = canAsk ? !!bank.has(set) : /^foot\\/[a-z]+$/.test(set);
        if (!ok) unknown.push(s + ' -> ' + set);
      }

      const detail = {
        materials: SURFACES.length, emitted: EMITTED.length,
        routed: Object.keys(MAP).length,
        unrouted, stray, strayEmitted, badEmit, unknownSets: unknown,
        emitMap: EMIT,
        bankIntrospected: canAsk,
        note: 'FIX ROUND 2: the ash regression this lane caused is CLOSED from '
          + 'this side. surfaceAt() emits only names audio can voice; '
          + 'materialAt() keeps ash; ash emits dirt, which carries the very '
          + 'foley set (foot/dirt) SURFACE_AUDIO asks for. The offer to audio '
          + 'stands: merging Terrain.SURFACE_AUDIO gives the burn scar its own '
          + 'set and this lane emits ash again with no code change.',
      };
      return {
        pass: unrouted.length === 0 && stray.length === 0 && unknown.length === 0
          && badEmit.length === 0 && strayEmitted.length === 0,
        detail,
      };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* source: tools/gates.round4.audio.mjs (Round 4), re-staged for Round 5 */
/* ========================================================================== */
const __S_audio = await (async () => {
/**
 * Round 4 — `audio` lane gates (audit §4).
 *
 * Audio cannot be judged from a screenshot, so every gate here measures actual
 * samples. Two channels:
 *   1. `ctx.audio.probe3D()` / `probeSet()` render the REAL bus graph and the
 *      REAL spatial chain through an `OfflineAudioContext` and hand back
 *      per-ear energy, peak, RMS and a 12-band spectrum.
 *   2. `ctx.audio.bankAudit()` / `cueCounts()` report what the live mix
 *      actually loaded and actually played.
 *
 * Every gate arms the AudioContext first: browsers refuse one until a gesture,
 * and a suspended context measures as silence.
 */

/** Page-context helper: arm the AudioContext and wait for the bank to decode. */

const ARM = `
  const _arm = async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
    const a = __CTX__.audio;
    const t0 = performance.now();
    while (!a.ac && performance.now() - t0 < 5000) await new Promise(r => setTimeout(r, 60));
    if (a.ac && a.ac.state !== 'running') { try { await a.ac.resume(); } catch (e) {} }
    if (a.bankReady) { try { await a.bankReady; } catch (e) {} }
    return a;
  };`;

/**
 * R5: the voiced roster is the STAGED roster (gate-roster STAGED_KINDS; R7,
 * R28) — Round 4 listed its eight species here. Page-context: needs the
 * roster prelude in scope.
 */
const SPECIES = `[...STAGED_KINDS].sort()`;

/**
 * The kind -> footfall weight class the design assigns, DERIVED from the
 * kind's DECLARED size class (m.sizeClass / its spec's / its class's: small,
 * medium, large, colossal) rather than imported from src/audio (a gate that
 * imported the table it grades would pass whatever the table said). Round 4's
 * eight-row table was exactly small -> light, medium -> medium, large -> heavy.
 * A kind that declares no class is not graded. Page-context: an object literal expression.
 */
const WEIGHT = `(() => {
  const out = {};
  for (const m of stagedPicks()) {
    const cls = m.sizeClass ?? m.spec?.sizeClass ?? m.constructor?.sizeClass ?? null;
    if (!cls) continue;                       // undeclared: not graded (see the comment above)
    out[m.kind] = cls === 'small' ? 'light' : cls === 'medium' ? 'medium' : 'heavy';
  }
  return out;
})()`;

const GATES = [

  /* ===================================================================== */
  {
    /**
     * Regression gate for the servo-loop chain leak (judge-audio-pipeline, R1).
     *
     * `machine-killed` faded the idle bed and armed `chain.endsAt`, but nothing
     * ever swept `_loopChains` — so the chain stayed `busy` forever. Eight
     * deaths in earshot exhausted the 8-chain pool and no machine in the world
     * ever hummed again for the rest of the session.
     *
     * The invariant this pins: **`loopChainsBusy` may exceed `servoLoops` only
     * by the chains currently mid-fade.** Comparing the two, rather than to a
     * fixed number, makes the gate immune to how many real machines happen to
     * be within the 55 m radius when it runs.
     *
     * Synthetic machines on purpose: killing ten real ones would drag every
     * other lane's death path (wreck lifecycle, stimulus cascade, HUD toasts)
     * into an audio gate, and this build already has `Machines.update` system
     * errors that would fail it for someone else's bug. The synthetics are
     * killed through the REAL `machine-killed` event, so the real handler is
     * what gets exercised; `_wreck` is preset and the body is moved 9 km away
     * first so the other listeners file nothing and no stimulus is heard.
     */
    id: 'A78-loop-reclaim', kind: 'action', lane: 'audio',
    title: 'Servo idle beds survive repeated deaths: the loop-chain pool is reclaimed, not one-way',
    settle: 400, timeout: 60000,
    assert: staged(['sentry'], `(async () => {
      ${ARM}
      const a = await _arm();
      if (!a.ac) return { pass: null, detail: 'SKIP: no AudioContext' };
      if (!a.bank.has('inst/servo')) return { pass: null, detail: 'SKIP: no inst/servo cue' };
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      /**
       * Poll, never sleep a fixed span: a chain is released on the first
       * _updateSpatial tick after its fade ends, and under a loaded gate box
       * (eight lanes, one GPU) AudioContext time drifts behind wall time and
       * frames are scarce. A fixed 750 ms wait sampled one tick early and made
       * this gate report a leak that the film showed clearing at ~900 ms.
       * The budget is generous; the leak this pins never clears at all.
       */
      const waitFor = async (fn, budget = 4000) => {
        const t = performance.now();
        while (performance.now() - t < budget) { if (fn()) return true; await sleep(60); }
        return false;
      };
      const layers = () => a.debugState().layers;
      const P = __CTX__.player.position;
      const base = layers();

      let n = 0;
      const mk = () => ({
        kind: KIND.sentry, displayName: KIND.sentry, alive: true, eyeHeight: 1.2,
        _wreck: true,                                  // sites.onKilled() early-returns
        position: { x: P.x + 1.5, y: P.y, z: P.z + 1.5 },
        _gateId: ++n,
      });

      // --- three rounds of four in-earshot deaths, through machine-killed
      const rounds = [];
      for (let r = 0; r < 3; r++) {
        const batch = [];
        for (let i = 0; i < 4; i++) {
          const m = mk();
          a._syncServoLoop(m);                         // the roster sync mints the bed
          if (a._machineLoops.has(m)) batch.push(m);
        }
        const minted = batch.length;
        for (const m of batch) {
          m.alive = false;
          m.position.x = 9000; m.position.z = 9000;    // outside every stimulus radius
          __CTX__.events.emit('machine-killed', { machine: m });
        }
        // the chains must come back: busy may not outrun the live bed count
        const drained = await waitFor(() => {
          const L = layers(); return L.loopChainsBusy <= L.servoLoops;
        });
        const L = layers();
        rounds.push({ round: r, minted, drained, busy: L.loopChainsBusy, loops: L.servoLoops,
          // _loopList is the array the per-frame spatial walk reads instead of
          // a Map iterator; if it ever desyncs from the Map, a retired bed
          // keeps being pumped and positioned after its machine is gone
          listParity: a._loopList.length === a._machineLoops.size });
      }

      // --- and the leave-the-radius path, which used to free the chain
      //     mid-fade and hand a still-audible bed to the next machine
      const walker = mk();
      a._syncServoLoop(walker);
      const wc = a._machineLoops.get(walker)?.chain || null;
      const walkerGot = !!wc;
      walker.position.x = P.x + 400;
      a._syncServoLoop(walker);                        // want=false -> retire
      const reservedDuringFade = !!wc && wc.busy === true;
      const releasedAfterFade = !!wc
        && await waitFor(() => wc.busy === false && wc.loop === null);

      // --- the thing the bug actually cost: can a new machine still hum?
      const fresh = mk();
      a._syncServoLoop(fresh);
      const freshGotLoop = a._machineLoops.has(fresh);
      const end = layers();
      const chainsFree = (a._loopChains || []).filter(c => !c.busy).length;
      const e = a._machineLoops.get(fresh);
      if (e) a._retireLoop(fresh, e, 0.05);            // leave the mix as we found it

      if (rounds[0].minted === 0) {
        return { pass: null, detail: {
          reason: 'PENDING: the live roster held every loop chain at gate start, '
            + 'so this run could not mint a test bed. Re-run with fewer machines in earshot.',
          base, rounds,
        } };
      }
      // whatever round 0 could mint, round 2 must still mint — that is the leak
      const poolRecovers = rounds.every(r => r.minted === rounds[0].minted);
      // every round's chains came back within the budget — none were orphaned
      const noOrphans = rounds.every(r => r.drained && r.busy <= r.loops);
      // the per-frame cache never drifts from the Map it mirrors
      const listParity = rounds.every(r => r.listParity)
        && a._loopList.length === a._machineLoops.size;
      const pass = poolRecovers && noOrphans && walkerGot
        && reservedDuringFade && releasedAfterFade && freshGotLoop && listParity;
      return { pass, detail: {
        rounds, base, end, chainsFree,
        deathsDriven: n - 1, mintedPerRound: rounds.map(r => r.minted),
        walkerGot, reservedDuringFade, releasedAfterFade, freshGotLoop,
        listParity, loopList: a._loopList.length, loopMap: a._machineLoops.size,
      } };
    })()`),
  },

  /* ===================================================================== */
  {
    id: 'A74-3d', kind: 'action', lane: 'audio',
    title: '3D: front-right ≠ back-right, L/R separated, 300 m attenuates below 0.02, occlusion darkens',
    settle: 300,
    assert: `(async () => {
      ${ARM}
      const a = await _arm();
      if (!a.ac || !a.probe3D) return { pass: null, detail: 'SKIP: no AudioContext / probe3D' };
      // listener at the origin facing -Z: +x is right, -z is in front
      const r = await a.probe3D([
        { x: 14.14, y: 1.6, z: -14.14 },              // 0: 20 m front-right
        { x: 14.14, y: 1.6, z: 14.14 },               // 1: 20 m back-right
        { x: -14.14, y: 1.6, z: -14.14 },             // 2: 20 m front-left
        { x: 0, y: 1.6, z: -2 },                      // 3: reference distance
        { x: 0, y: 1.6, z: -300 },                    // 4: 300 m
        { x: 14.14, y: 1.6, z: -14.14, occ: 1 },      // 5: front-right, occluded
      ]);
      if (!r.points.length) return { pass: null, detail: 'SKIP: ' + (r.error || 'offline render failed') };
      const [fr, br, fl, ref, far, occ] = r.points;

      // front vs back at the same distance and the same side
      const levelDelta = Math.abs(fr.rms - br.rms) / Math.max(fr.rms, br.rms, 1e-9);
      const briDelta = Math.abs(fr.centroid - br.centroid) / Math.max(fr.centroid, br.centroid, 1);
      const frontBack = levelDelta > 0.08 || briDelta > 0.08;

      // left/right must be a mirror, not a smear
      const lr = fr.balance > 0.2 && fl.balance < -0.2;

      // distance law
      const atten = far.rms / Math.max(ref.rms, 1e-9);
      const distance = atten < 0.02 && far.rms < 0.02;

      // occlusion: quieter AND darker
      const occluded = occ.rms < fr.rms * 0.6 && occ.centroid < fr.centroid * 0.6;

      return { pass: frontBack && lr && distance && occluded, detail: {
        frontRight: { rms: fr.rms, bal: fr.balance, centroid: fr.centroid },
        backRight: { rms: br.rms, bal: br.balance, centroid: br.centroid },
        frontLeft: { bal: fl.balance },
        levelDelta: +levelDelta.toFixed(3), brightnessDelta: +briDelta.toFixed(3),
        atten300m: +atten.toFixed(5), rms300m: far.rms,
        occluded: { rms: occ.rms, centroid: occ.centroid },
        checks: { frontBack, lr, distance, occluded },
      } };
    })()`,
  },


  /* ===================================================================== */
  {
    /**
     * A76 — the footfall contract, measured on the sound that actually comes
     * out rather than on a string comparison.
     *
     * ROUND-4 WAVE-3 REWRITE. The first cut asked `terrain.surfaceAt()` for
     * six hand-picked coordinates and demanded three distinct answers. Those
     * six points happened to land on `dirt` and `grass`, so the gate failed a
     * valley that actually exposes SEVEN surfaces — and, worse, it would have
     * passed a build whose audio lane mapped all seven onto one silent set,
     * because it never checked that a footstep made a noise. It measured the
     * wrong lane's data through a sample too small to describe it.
     *
     * What it measures now, in the order that makes a failure diagnosable:
     *
     *   0. EMITTER LIVENESS — `machine-rig`'s GaitController must really be
     *      raising `machine-footfall` from the live roster. Synthesised
     *      events (ours, tagged) are excluded, so this cannot self-satisfy.
     *      (WHICH species walk is `A76b-footfall-species`, machine-rig's own.)
     *   1. ROUTING — one synthetic footfall per species, each carrying a
     *      position object we own, and `playAt` is spied so the cue is
     *      attributed by object identity instead of by a count the live
     *      roster is concurrently moving. Every species must reach the weight
     *      class the design assigns it, and the cue must actually play.
     *   2. SURFACE COVERAGE — the valley is swept on a 10 m × 6° polar grid
     *      (~2000 probes) and EVERY surface that sweep can produce is walked
     *      on for real: the player is placed there and `_footstep` is driven
     *      through its normal path. Each must play a bank cue (not fall
     *      through to the procedural stub), and a non-grass surface must not
     *      come out as `foot/grass` — precisely the regression where
     *      world-ground adds a material and the audio map silently defaults.
     *
     * The audit's bar is "≥3 distinct player footstep sets across the
     * valley"; this passes only if every surface the valley HAS is distinct
     * and audible, which is strictly more.
     */
    id: 'A76-footfalls', kind: 'action', lane: 'audio',
    title: 'Footfalls: every staged kind → its size class\'s weight class; every surface audible and distinct (≥3 sets)',
    settle: 400, timeout: 150000,
    assert: staged([], `(async () => {
      ${ARM}
      const a = await _arm();
      if (!a.ac) return { pass: null, detail: 'SKIP: no AudioContext' };
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const species = ${SPECIES};
      /** the design's kind -> weight class, derived from size class (see WEIGHT above) */
      const WANT = ${WEIGHT};
      if (!species.length) return noKindsSkip();
      if (new Set(Object.values(WANT)).size < 3) return { pass: null, detail: 'SKIP-R18: the >= 3 weight-class bar needs staged kinds DECLARING 3 size classes; declared: ' + JSON.stringify(WANT) + ' of ' + species.join(', ') };
      const P = __CTX__.player;
      const home = { x: P.position.x, y: P.position.y, z: P.position.z };
      const t = __CTX__.terrain;

      /* -- 0. the emitter side must be alive ----------------------------- */
      let live = 0; const liveKinds = {};
      const onFall = (e) => {
        const m = e && e.machine;
        if (!m || m.__gateSynthetic) return;
        live++; if (m.kind) liveKinds[m.kind] = (liveKinds[m.kind] || 0) + 1;
      };
      __CTX__.events.on('machine-footfall', onFall);

      /* -- the spy: attribute cues by identity, not by a moving counter --- */
      const rec = [];
      const origAt = a.playAt.bind(a);
      const orig2D = a.play2D.bind(a);
      a.playAt = (id, pos, opts) => { const r = origAt(id, pos, opts); rec.push({ id, pos, r }); return r; };
      a.play2D = (id, opts) => { const r = orig2D(id, opts); rec.push({ id, pos: null, r }); return r; };

      let out;
      try {
        const t0 = performance.now();
        while (live < 4 && performance.now() - t0 < 30000) await sleep(150);
        const emitterLive = live >= 4;

        /* -- 1. routing: one species at a time, identity-attributed ------- */
        const routed = {}; const misrouted = [];
        for (let i = 0; i < species.length; i++) {
          const s = species[i];
          // a fresh machine object per species: the consumer throttles per
          // machine (90 ms), and reusing one would swallow seven of eight
          const pos = { x: P.position.x + 4, y: P.position.y, z: P.position.z - 4 };
          const mark = rec.length;
          __CTX__.events.emit('machine-footfall', {
            machine: { kind: s, alive: true, position: pos, __gateSynthetic: true },
            foot: 'FL', position: pos,
          });
          await sleep(110);
          const mine = rec.slice(mark).filter(e => e.pos === pos);
          const played = mine.filter(e => e.r && e.id.indexOf('mstep/') === 0).map(e => e.id);
          routed[s] = played;
          const want = 'mstep/' + WANT[s];
          if (WANT[s] && played.indexOf(want) < 0) misrouted.push({ species: s, want, got: played });
        }
        const classes = {};
        for (const s of species) for (const id of routed[s]) classes[id] = (classes[id] || 0) + 1;
        const classCount = Object.keys(classes).length;

        /* -- 2. surface coverage: sweep the valley, then walk on it ------- */
        if (!t || typeof t.surfaceAt !== 'function') {
          out = { pass: false, detail: { reason: 'terrain.surfaceAt() is not published by world-ground' } };
        } else {
          const reps = {}; const census = {};
          for (let r = 0; r <= 320; r += 10) {
            for (let ang = 0; ang < 360; ang += 6) {
              const rad = ang * Math.PI / 180;
              const x = r * Math.cos(rad); const z = r * Math.sin(rad);
              let s;
              try { s = String(t.surfaceAt(x, z)); } catch (e) { s = 'THREW:' + e.message; }
              census[s] = (census[s] || 0) + 1;
              if (!reps[s]) reps[s] = [x, z];
            }
          }
          const surfaces = Object.keys(census).sort();
          const threw = surfaces.filter(s => s.indexOf('THREW:') === 0);

          // walk on every one of them, through the real _footstep path
          const walked = {}; const silent = []; const defaulted = [];
          const GRASSY = ['grass', 'meadow', 'moss'];
          for (const s of surfaces) {
            if (s.indexOf('THREW:') === 0) continue;
            const xz = reps[s];
            P.position.x = xz[0]; P.position.z = xz[1];
            const mark = rec.length;
            a._footstep(0.7, false, false);              // the real consumer path
            const mine = rec.slice(mark).filter(e => e.id.indexOf('foot/') === 0);
            const hit = mine.filter(e => e.r).map(e => e.id);
            walked[s] = { at: [Math.round(xz[0]), Math.round(xz[1])], played: hit };
            if (!hit.length) silent.push(s);
            else if (hit[0] === 'foot/grass' && GRASSY.indexOf(s) < 0) defaulted.push(s);
            await sleep(90);
          }
          const distinct = [...new Set(Object.keys(walked).reduce((acc, k) => acc.concat(walked[k].played), []))];

          const pass = emitterLive
            && misrouted.length === 0
            && classCount >= 3
            && threw.length === 0
            && silent.length === 0
            && defaulted.length === 0
            && distinct.length >= 3;
          out = { pass, detail: {
            emitter: { liveFootfalls: live, liveSpecies: liveKinds, ok: emitterLive },
            routing: { routed, misrouted, weightClasses: classCount },
            valley: census,
            walked, distinctFootstepSets: distinct,
            silentSurfaces: silent, surfacesFallingBackToGrass: defaulted, surfaceAtThrew: threw,
          } };
        }
      } finally {
        delete a.playAt; delete a.play2D;               // restore the prototype methods
        if (__CTX__.events.off) __CTX__.events.off('machine-footfall', onFall);
        P.position.x = home.x; P.position.y = home.y; P.position.z = home.z;
        if (P._snapToGround) P._snapToGround();
      }
      return out;
    })()`),
  },

  /* ===================================================================== */
  {
    /**
     * A73d — the menus have a voice, and it is not in the room (audio-12,
     * with the routing halves of audio-09 and audio-14).
     *
     * Two claims that need two different kinds of evidence.
     *
     * **The UI verbs make a sound.** Every one of them is procedural (D2 keeps
     * synthesis where it is idiomatic, and a menu blip is the definition of
     * idiomatic), so there is no bank cue to count. What is countable is the
     * voice allocation: `_voice()` is the single gate every procedural cue
     * passes through, and its `bus` argument is the node the cue is wired to.
     * Spying there proves both that the verb sounded and *where* it sounded.
     *
     * **The UI bypasses the world low-pass.** This is the rule that makes
     * Concentration usable: the world drops to ~900 Hz and the menu must stay
     * crisp. It is also completely invisible to measurement — WebAudio exposes
     * no way to read a connection, and the gate box has no output device, so
     * there are no samples to analyse either. `buildBuses()` therefore records
     * each edge *as it makes it* (`buses.graph.edges`), and this walks the
     * recorded graph: a description that cannot drift from the wiring because
     * the same call produces both.
     *
     * The same walk pins three neighbours worth just as much: the diegetic
     * buses really are behind `worldLP` (otherwise Concentration muffles
     * nothing), the reverb return re-enters *under* it (a muffled world with a
     * bright tail sounds like the reverb escaped the room), and ambience runs
     * through the sidechain ducker.
     */
    id: 'A73d-ui-bus', kind: 'action', lane: 'audio',
    title: 'Menus are audible on their own bus, and that bus bypasses the world low-pass',
    settle: 300, timeout: 60000,
    assert: `(async () => {
      ${ARM}
      const a = await _arm();
      if (!a.ac) return { pass: null, detail: 'SKIP: no AudioContext' };
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const B = a.buses;
      const G = B && B.graph;
      if (!G || typeof G.pathFrom !== 'function') {
        return { pass: false, detail: { reason: 'buses.graph is not published — routing cannot be verified' } };
      }

      /* -- 1. routing, walked on the recorded graph --------------------- */
      const path = (n) => G.pathFrom(n) || [];
      const on = (p, n) => p.indexOf(n) >= 0;
      const routes = {
        ui: path('uiBus'), sfx: path('sfxBus'), amb: path('ambBus'),
        voice: path('voiceBus'), music: path('musicBus'), reverb: path('reverbSend'),
      };
      const routing = {
        uiReachesOutput: on(routes.ui, 'destination'),
        uiBypassesWorldLP: routes.ui.length > 0 && !on(routes.ui, 'worldLP'),
        sfxUnderWorldLP: on(routes.sfx, 'worldLP'),
        ambUnderWorldLP: on(routes.amb, 'worldLP'),
        voiceUnderWorldLP: on(routes.voice, 'worldLP'),
        ambThroughDucker: on(routes.amb, 'ambDuck'),
        musicOwnLPNotWorldLP: on(routes.music, 'musicLP') && !on(routes.music, 'worldLP'),
        reverbUnderWorldLP: on(routes.reverb, 'worldLP'),
        everythingReachesOutput: ['ui', 'sfx', 'amb', 'voice', 'music', 'reverb']
          .every(k => on(routes[k], 'destination')),
      };

      /* -- 2. every menu verb allocates a voice, on the UI bus ---------- */
      const NAME = new Map([[B.uiBus, 'uiBus'], [B.sfxBus, 'sfxBus'], [B.ambBus, 'ambBus'],
        [B.voiceBus, 'voiceBus'], [B.musicBus, 'musicBus']]);
      const rec = [];
      const orig = a._voice.bind(a);
      a._voice = (dur, vol, pan, bus) => {
        const g = orig(dur, vol, pan, bus);
        rec.push({ bus: NAME.get(bus || B.sfxBus) || 'other', ok: !!g });
        return g;
      };
      const VERBS = ['ui-nav', 'ui-confirm', 'ui-back', 'ui-error', 'ui-open', 'ui-close',
        'inventory-open', 'inventory-close', 'wheel-open', 'wheel-close',
        'weapon-switch', 'machine-tagged', 'objective-changed'];
      const heard = {}; const silent = []; const offBus = [];
      let volumes;
      try {
        for (const v of VERBS) {
          const mark = rec.length;
          __CTX__.events.emit(v, {});
          await sleep(70);
          // the ambient mix is running underneath us; attribute by bus, and
          // require that THIS verb put at least one live voice on the UI bus
          const mine = rec.slice(mark).filter(e => e.ok);
          const ui = mine.filter(e => e.bus === 'uiBus').length;
          heard[v] = { uiVoices: ui, otherBuses: mine.filter(e => e.bus !== 'uiBus').map(e => e.bus) };
          if (!ui) silent.push(v);
        }

        /* -- 3. the sliders are real and they persist (audio-14) -------- */
        const before = a.volumes();
        a.setVolume('ui', 0.31);
        const applied = Math.abs(B.uiVol.gain.value - 0.31) < 1e-3;
        let persisted = false;
        try { persisted = JSON.parse(localStorage.getItem('cal.audio.v5')).ui === 0.31; } catch (e) { persisted = false; }
        const readBack = a.getVolume('ui') === 0.31;
        a.setVolume('ui', before.ui);
        const restored = Math.abs(B.uiVol.gain.value - before.ui) < 1e-3;
        volumes = { applied, persisted, readBack, restored, restoredTo: before.ui };
      } finally {
        delete a._voice;
      }

      const checks = Object.assign({}, routing, {
        everyVerbAudibleOnUiBus: silent.length === 0,
        sliderApplies: volumes.applied,
        sliderPersists: volumes.persisted,
        sliderReadsBack: volumes.readBack,
        sliderRestored: volumes.restored,
      });
      const failed = Object.keys(checks).filter(k => !checks[k]);
      return { pass: failed.length === 0, detail: {
        failed, checks, silentVerbs: silent, offBus,
        heard, volumes,
        routes: { ui: routes.ui.join('>'), sfx: routes.sfx.join('>'), amb: routes.amb.join('>'),
          voice: routes.voice.join('>'), music: routes.music.join('>'), reverb: routes.reverb.join('>') },
        edges: G.edges.length,
      } };
    })()`,
  },
];
  return { GATES };
})();

/* ========================================================================== */
/* the carried rows                                                           */
/* ========================================================================== */
const SOURCES = [
  ['gates.config.mjs', __S_gates_config.GATES],
  ['gates.round4.player-control.mjs', __S_player_control.GATES],
  ['gates.round4.core-platform-followup2.mjs', __S_core_platform_followup2.GATES],
  ['gates.round4.memory.mjs', __S_memory.GATES],
  ['gates.round4.spatial.mjs', __S_spatial.GATES],
  ['gates.round4.machine-rig.mjs', __S_machine_rig.GATES],
  ['gates.round4.machines-expansion.mjs', __S_machines_expansion.GATES],
  ['gates.round4.machine-ai.mjs', __S_machine_ai.GATES],
  ['gates.round4.combat.mjs', __S_combat.GATES],
  ['gates.round4.shell-hud.mjs', __S_shell_hud.GATES],
  ['gates.round4.shell-menus.mjs', __S_shell_menus.GATES],
  ['gates.round4.progression.mjs', __S_progression.GATES],
  ['gates.round4.world-ground.mjs', __S_world_ground.GATES],
  ['gates.round4.audio.mjs', __S_audio.GATES],
];

/** Roles and places a row's staging asks for, read off its own wrapped strings (for A-carried-suite). */
const requiresOf = (g) => {
  // data properties only: a getter (A9) runs when its gate runs, never at module load
  const own = Object.getOwnPropertyDescriptors(g);
  const text = ['setup', 'assert'].map((k) => own[k] && 'value' in own[k] ? own[k].value : null).filter((s) => typeof s === 'string').join('\n');
  const roles = new Set(), places = new Set();
  for (const m of text.matchAll(/roleSkip\((\[[^\]]*\])\)/g)) for (const r of JSON.parse(m[1])) roles.add(r);
  for (const m of text.matchAll(/placeSkip\((\[[^\]]*\])\)/g)) for (const p of JSON.parse(m[1])) places.add(p);
  return { roles: [...roles], places: [...places] };
};

export const GATES = [];
for (const [file, list] of SOURCES) {
  for (const g of list) {
    // property DESCRIPTORS, not a spread: a row whose assert is a getter (A9 reads the load
    // average when it runs) must keep it, or the value would be frozen at module load
    GATES.push(Object.defineProperties({}, {
      ...Object.getOwnPropertyDescriptors(g),
      ...Object.getOwnPropertyDescriptors({
        lane: 'carried',
        r4Lane: g.lane,
        r4Source: 'tools/' + file,
        requires: requiresOf(g),
      }),
    }));
  }
}

/** Kept rows that stood on the photo mode (4) or on the deleted handle rig (1): the re-staged rows, under their ids. */
export const RESTAGED_HERE = ['A45c-foot-continuity', 'A22b-fov-recompile', 'A78-cast-states', 'A79-time-authority', 'A79e-pose-overlay-frozen'];
for (const id of RESTAGED_HERE) {
  const g = RESTAGED.find((r) => r.id === id);
  if (!g) throw new Error('gates.r5.carried: no re-staged row ' + id);
  GATES.push({ ...g, lane: 'carried', r4Lane: g.lane, r4Source: 'tools/gates/kept-stack.mjs' });
}

/** Not kept rows: gates.r5.world-ground.mjs (A29-steep-face) and gates.r5.armory.mjs (the @armory rows) are built from them. */
export const SOURCE_ROWS = ['A29-slope-limit', 'A51-nock-gap', 'A52-arrow-drop', 'V29-wielded-carry'];
