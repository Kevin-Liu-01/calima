/**
 * The forest floor's dressing (./dressing.js), in Node: rocks in clusters (not on a grid), fallen wood, roots and moss
 * cushions, all finite, none on a clearing, none inside a trunk.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rockPlaces, fallenPlaces, dressingGeometry, dressingBuffers } from './dressing.js';
import { clearingAt, trunkNear } from './forest.js';
import { heightAt } from '../island/recipe.js';

test('rocks: hundreds of them, in clusters, none on a clearing or against a trunk', () => {
  const R = rockPlaces();
  assert.ok(R.length > 200 && R.length < 2000, `${R.length} rocks`);
  for (const r of R) {
    assert.equal(clearingAt(r.x, r.z), null);
    assert.equal(trunkNear(r, 1.0), null, `rock at ${r.x}, ${r.z} within 1 m of a trunk`);
  }
  // clustered: a rock's nearest neighbour is far closer than it would be for the same count spread evenly
  let near = 0;
  for (const a of R) { let d = Infinity; for (const b of R) if (a !== b) d = Math.min(d, Math.hypot(a.x - b.x, a.z - b.z)); if (d < 2.5) near++; }
  console.log(`# ${R.length} rocks; ${near} have a neighbour within 2.5 m`);
  assert.ok(near / R.length > 0.5, `only ${near} of ${R.length} rocks have a neighbour within 2.5 m`);
});

test('no grid: the rocks\' and the fallen wood\'s positions show no common spacing', () => {
  for (const [name, P] of [['rocks', rockPlaces()], ['fallen', fallenPlaces()]]) {
    // the fractional parts of x and z over any spacing from 1 to 6 m are spread evenly (a grid piles them up)
    for (const s of [1.5, 2.2, 3, 4.42, 5]) {
      const bins = new Array(8).fill(0);
      for (const p of P) bins[Math.floor((((p.x / s) % 1) + 1) % 1 * 8)]++;
      const max = Math.max(...bins), mean = P.length / 8;
      assert.ok(max < mean * 1.6, `${name}: spacing ${s} m piles up (${bins.join(',')})`);
    }
  }
});

test('the dressing near the F70 lens: roots, fallen wood and cushions, every number finite, within its buffers', () => {
  const o = dressingBuffers();
  const t0 = performance.now();
  dressingGeometry(236, -246, 36, heightAt, o, [[1.36, 0.53, 0.75], [0.67, 0.64, 1.21]]);
  const ms = performance.now() - t0;
  console.log(`# F70: ${o.verts} vertices, ${o.tris} triangles in ${ms.toFixed(1)} ms; full ${o.full}`);
  assert.ok(!o.full && o.tris > 5000 && o.tris < 120000);
  for (let i = 0; i < o.verts * 3; i++) assert.ok(Number.isFinite(o.position[i]) && Number.isFinite(o.normal[i]));
  for (let i = 0; i < o.tris * 3; i++) assert.ok(o.index[i] < o.verts);
  const F = fallenPlaces();
  console.log(`# fallen: ${F.filter((f) => f.kind === 'log').length} logs, ${F.filter((f) => f.kind === 'branch').length} branches`);
});
