/**
 * The forest prebake (src/world/impostors/prebake.js; Milestone 4 area I, EN1): the worker's arrays are byte for byte
 * the thread's (the laurel, the leaf atlas, both bakes' 8-bit levels, the understory's places), the shapes patch.js
 * reads are there, and a prefetch is taken once and then let go.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { installWebWorker } from './web-worker-shim.mjs';
import { computeLaurel, computeHeather, computeUnderstory } from '../../src/world/impostors/prebake-jobs.js';
import { prebakeLaurel, prebakeHeather, prebakeUnderstory, prefetchLaurel, prebakeStats } from '../../src/world/impostors/prebake.js';
import { LAUREL_PREBAKE, HEATHER_PREBAKE } from '../../src/world/cloudline/patch.js';
import { ensureMacro } from '../../src/world/island/recipe.js';

const hash = (v) => {
  const h = createHash('sha1');
  const walk = (x) => {
    if (ArrayBuffer.isView(x)) h.update(Buffer.from(x.buffer, x.byteOffset, x.byteLength));
    else if (Array.isArray(x)) { h.update(`[${x.length}`); x.forEach(walk); }
    else if (x && typeof x === 'object') for (const k of Object.keys(x).sort()) { if (k === 'ms') continue; h.update(k); walk(x[k]); }
    else h.update(String(x));
  };
  walk(v);
  return h.digest('hex');
};

test('the worker makes the same bytes as the thread', async () => {
  ensureMacro();
  const tl = computeLaurel(LAUREL_PREBAKE), th = computeHeather(HEATHER_PREBAKE), tu = computeUnderstory({});
  assert.ok(installWebWorker(), 'a Worker for Node');
  const [wl, wh, wu] = await Promise.all([prebakeLaurel(LAUREL_PREBAKE), prebakeHeather(HEATHER_PREBAKE), prebakeUnderstory()]);
  assert.equal(prebakeStats().worker, 3, 'all three ran in a worker');
  assert.equal(hash(wl), hash(tl), 'the laurel, its atlas and its bake');
  assert.equal(hash(wh), hash(th), 'the tree heather and its bake');
  assert.equal(hash(wu), hash(tu), 'the understory places');
  assert.ok(wl.bake.albedo[0].data instanceof Uint8Array && wl.bake.albedo[0].width === 8 * 128, 'albedo level 0 is 8-bit, 8 frames of 128');
  assert.ok(wl.geo.position instanceof Float32Array && wl.geo.low.position.length > 0 && wl.geo.footRidges, 'the laurel arrays patch.js reads');
  console.log(`  laurel ${hash(wl).slice(0, 10)}, heather ${hash(wh).slice(0, 10)}, places ${hash(wu).slice(0, 10)}: worker = thread`);
});

test('a prefetch is taken once', async () => {
  prefetchLaurel(LAUREL_PREBAKE);
  assert.equal(prebakeStats().waiting, 1);
  await prebakeLaurel(LAUREL_PREBAKE);
  assert.equal(prebakeStats().waiting, 0, 'nothing kept once taken');
});
