// (M4 w0g) The Malpais prewarm (a DRY build: no textures fetched) must run to its end. At a401e2b5 every page logged
// "the Malpais prewarm did not run: Cannot read properties of null (reading 'dispose')": the dry build kept its two
// missing layer textures (null, null) and _dispose called null.dispose().
// Browser-free: node --test src/world/sites/malpais-prewarm.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MalpaisRegion } from './malpais-region.js';
import { heightAt } from '../island/recipe.js';

const fakeTerrain = () => ({
  _chunks: [], _hg: { step: 1, half: 0 }, getHeight: heightAt, _groundCompile() {}, kilnYards: null,
  _malpaisGround: null, setMalpaisGround(g) { this._malpaisGround = g; },
  groundUniforms: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = { value: null })) }),
});

test('the dry prewarm runs to its end in Node (no null.dispose), keeps nothing in the scene and leaves no error', { timeout: 120000 }, async () => {
  const warns = [];
  const ow = console.warn; console.warn = (...a) => warns.push(a.join(' '));
  const added = [];
  let compiled = 0;
  const ctx = {
    scene: { add: (o) => added.push(o) },
    engine: { compileOffFrame: async () => { compiled++; return { ms: 0, programs: 1 }; }, keepPrograms: (l) => ({ keepers: l.length }), releaseKeeperHooks() {} },
  };
  try {
    const M = new MalpaisRegion(ctx, fakeTerrain());
    const ok = await M.prewarm();
    assert.equal(ok, true, `prewarm returned ${ok}; ${JSON.stringify(M.prewarmStats)}; ${warns.join(' | ')}`);
    assert.equal(M.prewarmStats?.error, undefined);
    assert.ok(compiled > 0, 'no material was compiled');
    assert.equal(added.length, 0, 'a dry build added something to the scene');
    assert.equal(M.state, 'cold');
    assert.ok(!warns.some((w) => /prewarm did not run/.test(w)), warns.join(' | '));
  } finally { console.warn = ow; }
});

test('_dispose skips a missing texture (null) instead of throwing', () => {
  const M = new MalpaisRegion({}, fakeTerrain());
  let n = 0;
  assert.doesNotThrow(() => M._dispose({ textures: [null, { dispose: () => n++ }, undefined], geos: [], mats: [] }, { dry: true }));
  assert.equal(n, 1);
});
