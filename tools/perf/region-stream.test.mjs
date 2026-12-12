/**
 * src/world/regions.js, the M4 region streams (area I, EN1/EN2), in Node with stand-in recipes: the seam's order (build,
 * register, compile, upload, add), the region's systems held back until it is added, a depart mid-build cancels and
 * takes down what was built, a depart once added disposes every piece last-first, and `slice()` gives the frame back.
 *
 *   node --test tools/perf/region-stream.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RegionStream, residentOf, installRegionStreams, STREAMED } from '../../src/world/regions.js';
import { regionById } from '../../src/core/regions.js';

const frame = () => new Promise((r) => setTimeout(r, 0));

function fakeCtx() {
  const log = [];
  const scene = new THREE.Scene();
  const ctx = {
    scene, log, game: { systems: [] },
    environment: { registerMaterial: (m) => log.push(`register:${m.name}`) },
    engine: {
      compileOffFrame: async (root) => { log.push(`compile:${root.parent ? 'in-scene' : 'held'}`); await frame(); return { ms: 1, programs: 2 }; },
      renderer: { initTexture: (t) => log.push(`upload:${t.name}`) },
    },
  };
  return ctx;
}

/** a stand-in recipe: two pieces, a system, a texture; `spin` ms of work in each piece */
const recipe = (spin = 0) => async (h) => {
  const out = [];
  for (const name of ['a', 'b']) {
    const t0 = performance.now(); while (performance.now() - t0 < spin) { /* work */ }
    const tex = new THREE.DataTexture(new Uint8Array(4 * 16), 4, 4); tex.name = `tex-${name}`;
    const mat = new THREE.MeshBasicMaterial({ map: tex }); mat.name = `mat-${name}`;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    h.scene.add(mesh);
    const sys = { name: `sys-${name}`, update() {} };
    h.game.systems.push(sys);
    h.keep({ dispose: () => { h.ctxLog?.push?.(`dispose:${name}`); mesh.removeFromParent(); const i = h.game.systems.indexOf(sys); if (i >= 0) h.game.systems.splice(i, 1); } });
    out.push(mesh);
    await h.slice(name);
  }
  return out;
};

test('the seam\'s order: built held, registered, compiled off the scene, uploaded, then added with its systems', async () => {
  const C = fakeCtx();
  const S = new RegionStream(C, 'cloudline', { recipe: recipe(), frame });
  const p = S.ensure();
  assert.equal(S.state, 'building');
  assert.equal(C.game.systems.length, 0);
  assert.equal(await p, true);
  assert.equal(S.state, 'ready');
  const kinds = C.log.map((s) => s.split(':')[0]);
  const last = (k) => kinds.lastIndexOf(k), first = (k) => kinds.indexOf(k);
  assert.ok(last('register') < first('compile') && last('compile') < first('upload'), C.log.join(' '));
  assert.ok(C.log.includes('compile:held'), 'compiled before it is in the scene');
  assert.deepEqual(C.log.filter((s) => s.startsWith('upload')).sort(), ['upload:tex-a', 'upload:tex-b']);
  assert.ok(C.scene.getObjectByName('region:cloudline'));
  assert.deepEqual(C.game.systems.map((s) => s.name), ['sys-a', 'sys-b']);
  assert.equal(S.stats.programs, 2);
  assert.equal(S.stats.textures, 2);
  assert.equal(S.stats.draws, 2);
  assert.ok(S.stats.residentBytes > 0);
  assert.deepEqual(S.stats.marks.map((m) => m.step), ['approach', 'build', 'register', 'compile', 'upload', 'add', 'ready']);
});

test('a depart once added takes out its systems, disposes every piece last first and leaves the scene', async () => {
  const C = fakeCtx();
  const order = [];
  const S = new RegionStream(C, 'flank', { recipe: async (h) => { h.ctxLog = order; return recipe()(h); }, frame });
  await S.ensure();
  S.release();
  assert.equal(S.state, 'cold');
  assert.equal(C.game.systems.length, 0);
  assert.equal(C.scene.getObjectByName('region:flank'), undefined);
  assert.deepEqual(order, ['dispose:b', 'dispose:a']);
  assert.equal(S.stats.releases, 1);
  // and it builds again on the next approach
  assert.equal(await S.ensure(), true);
  assert.equal(S.stats.builds, 2);
});

test('a depart mid-build cancels at the next await: nothing is added, what was built is taken down', async () => {
  const C = fakeCtx();
  const order = [];
  const S = new RegionStream(C, 'cloudline', { recipe: async (h) => { h.ctxLog = order; return recipe()(h); }, frame, sliceMs: 0 });
  const p = S.ensure();
  await frame();
  S.release();
  assert.equal(await p, false);
  assert.equal(S.state, 'cold');
  assert.equal(C.scene.getObjectByName('region:cloudline'), undefined);
  assert.equal(C.game.systems.length, 0);
  assert.ok(order.length >= 1 && order[0].startsWith('dispose:'));
  assert.equal(S.stats.cancels, 1);
});

test('slice() gives the frame back once SLICE_MS has run; the longest block is recorded with where it ended', async () => {
  const C = fakeCtx();
  const S = new RegionStream(C, 'cloudline', { recipe: recipe(12), frame, sliceMs: 5 });
  await S.ensure();
  assert.ok(S.stats.worstBlockMs >= 11 && S.stats.worstBlockMs < 40, String(S.stats.worstBlockMs));
  assert.ok(['a', 'b'].includes(S.stats.worstBlockAt), S.stats.worstBlockAt);
});

test('a failed build is named, leaves nothing behind, and builds again on the next ensure', async () => {
  const C = fakeCtx();
  let fail = true;
  const S = new RegionStream(C, 'flank', { recipe: async (h) => { await recipe()(h); if (fail) throw new Error('no ground'); return null; }, frame });
  assert.equal(await S.ensure(), false);
  assert.equal(S.state, 'failed');
  assert.match(S.stats.error, /no ground/);
  assert.equal(C.scene.children.length, 0);
  assert.equal(C.game.systems.length, 0);
  fail = false;
  assert.equal(await S.ensure(), true);
});

test('residentOf counts each geometry array and texture once', () => {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry();
  const tex = new THREE.DataTexture(new Uint8Array(4 * 64), 8, 8);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  g.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, mat));
  const R = residentOf(g);
  assert.equal(R.geometries, 1);
  assert.equal(R.textures, 1);
  assert.equal(R.textureBytes, 8 * 8 * 4);
  assert.equal(R.draws, 2);
  assert.equal(R.triangles, 24);
});

test('installRegionStreams streams only the regions marked built (every one with force) and listens on the seam', async () => {
  const handlers = {};
  const C = { ...fakeCtx(), events: { on: (k, f) => { handlers[k] = f; } } };
  const S = installRegionStreams(C, {});
  assert.deepEqual(Object.keys(S), STREAMED.filter((id) => regionById(id)?.built));
  const D = { ...fakeCtx(), events: { on: (k, f) => { handlers[k] = f; } } };
  const F = installRegionStreams(D, { force: true });
  assert.deepEqual(Object.keys(F), [...STREAMED]);
  assert.equal(typeof handlers['region-approach'], 'function');
  assert.equal(typeof handlers['region-depart'], 'function');
});
