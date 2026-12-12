/**
 * THE FOREST PREBAKE (Milestone 4 area I, engine: EN1 `A-region-hitch`, EN4 the forest in flight). The laurel forest's
 * build (src/world/cloudline/patch.js) began with about a second of pure arithmetic on the main thread: the laurel's
 * arrays, the leaf atlas, and the two impostor bakes (the laurel's 8 x 8 views at 128 px, twice over-sampled; the tree
 * heather's at 96 px). Streamed on approach (src/world/regions.js) that was one frame of 1-5 s. Here the same jobs run
 * in a module worker (./prebake.worker.js), each in its own, so the frame never waits for them; where no module worker
 * can start (Node, the tests) they run in the thread, the same code (./prebake-jobs.js), so the arrays are byte for
 * byte the same either way.
 *
 *   await prebakeLaurel({ seed, bake })            -> { geo, atlas, bake }   (./prebake-jobs.js computeLaurel)
 *   await prebakeHeather({ seed, height, bake })   -> { geo, bake }
 *   await prebakeUnderstory()                      -> src/world/cloudline/understory.js understoryPlaces() (in the worker too)
 *   prefetchLaurel(spec), prefetchHeather(spec)    start one early (the streamer, on approach); the next take of the
 *                                                  same spec gets it. Nothing is kept once taken (no memory held)
 *   prebakeStats()                                 { worker: n, thread: n, failed: n, lastMs }
 *
 * `?prebake=0` (or `window.__calPrebake = false` before a build) forces the thread path (to compare, byte for byte).
 */
import { computeLaurel, computeHeather, computeUnderstory } from './prebake-jobs.js';
import { macroShared } from '../island/recipe.js';

const STATS = { worker: 0, thread: 0, failed: 0, lastMs: 0, lastWhere: null };
const early = new Map();

function workersOk() {
  if (typeof Worker !== 'function') return false;
  // (tools/perf/m4-stream.mjs `<crossing>:thread`, a before/after in one session) the page's thread path, as before the prebake
  if (globalThis.__calPrebake === false) return false;
  try { return new URLSearchParams(globalThis.location?.search || '').get('prebake') !== '0'; } catch { return true; }
}

function inWorker(op, spec, extra) {
  return new Promise((res, rej) => {
    let w;
    try { w = new Worker(new URL('./prebake.worker.js', import.meta.url), { type: 'module' }); } catch (e) { rej(e); return; }
    const end = () => { w.onmessage = null; w.onerror = null; w.terminate(); };
    w.onmessage = (ev) => { end(); if (ev.data?.error) rej(new Error(ev.data.error)); else res(ev.data.out); };
    w.onerror = (e) => { end(); rej(new Error(e?.message || 'prebake worker error')); };
    w.postMessage({ id: 1, op, spec, extra });
  });
}

async function run(op, spec) {
  const t0 = performance.now();
  const job = { laurel: computeLaurel, heather: computeHeather, understory: computeUnderstory }[op];
  let out = null;
  if (workersOk()) {
    // the understory's places read the island's heights: the worker gets the macro the thread already holds
    try { out = await inWorker(op, spec, op === 'understory' ? { macro: macroShared() } : {}); STATS.worker++; STATS.lastWhere = 'worker'; } catch (e) {
      STATS.failed++;
      console.warn(`[CAL] prebake: the ${op} worker failed (${e?.message || e}); baking in the thread`);
    }
  }
  if (!out) {
    // the thread path (Node, the tests, ?prebake=0, a worker that failed): the same jobs, here
    out = job(spec); STATS.thread++; STATS.lastWhere = 'thread';
  }
  STATS.lastMs = Math.round(performance.now() - t0);
  return out;
}

const key = (op, spec) => `${op}:${JSON.stringify(spec)}`;
function take(op, spec) {
  const k = key(op, spec), p = early.get(k);
  if (p) { early.delete(k); return p; }
  return run(op, spec);
}
function prefetch(op, spec) {
  const k = key(op, spec);
  if (!early.has(k)) { const p = run(op, spec); p.catch(() => early.delete(k)); early.set(k, p); }
}

export const prebakeLaurel = (spec) => take('laurel', spec);
export const prebakeHeather = (spec) => take('heather', spec);
export const prefetchLaurel = (spec) => prefetch('laurel', spec);
export const prefetchHeather = (spec) => prefetch('heather', spec);
export const prebakeUnderstory = () => take('understory', {});
export const prefetchUnderstory = () => prefetch('understory', {});
export const prebakeStats = () => ({ ...STATS, waiting: early.size });
