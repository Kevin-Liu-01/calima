/**
 * The forest prebake's worker (Milestone 4 area I, EN1): a thin message shell over ./prebake-jobs.js, so the laurel's
 * arrays, the leaf atlas, both impostor bakes and the understory's places are made off the main thread. Nothing of the recipe is written here.
 */
import { computeLaurel, computeHeather, computeUnderstory, transferables } from './prebake-jobs.js';

self.onmessage = (ev) => {
  const m = ev.data;
  try {
    const job = { laurel: computeLaurel, heather: computeHeather, understory: computeUnderstory }[m.op];
    const out = job ? job(m.spec, m.extra || {}) : null;
    if (!out) throw new Error(`prebake: no job '${m.op}'`);
    self.postMessage({ id: m.id, out }, [...transferables(out)]);
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err?.message || err) });
  }
};
