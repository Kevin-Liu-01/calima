/**
 * The Cloudline's footpaths (./paths.js) and its air by the hour (src/world/environment.js CLOUDLINE_AIR), in Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudlinePathRuns, cloudlinePads, onCloudlinePath, CLOUDLINE_TRAILS, buildCloudlinePaths } from './paths.js';
import { MISTFOLD_PATHS } from '../settlements/mistfold-paths.js';
import { cloudlineAirWeight, CLOUDLINE_AIR, bankHourWeight } from '../environment.js';

test('every Cloudline deck piece is drawn once: by Mistfold\'s town or as a footpath, never both, never neither', () => {
  const town = new Set(MISTFOLD_PATHS.map((p) => `${p.trail}#${p.i}`));
  const runs = cloudlinePathRuns();
  const drawn = new Map();
  for (const r of runs) {
    const t = CLOUDLINE_TRAILS.find((x) => x.id === r.trail);
    for (let k = 1; k < r.pts.length; k++) {
      const i = t.pts.findIndex((p, j) => j > 0 && p === r.pts[k] && t.pts[j - 1] === r.pts[k - 1]);
      assert.ok(i > 0, `${r.trail}: a run's segment is the trail's own`);
      const key = `${r.trail}#${i}`;
      assert.ok(!town.has(key), `${key} is drawn by the town and as a path`);
      drawn.set(key, (drawn.get(key) ?? 0) + 1);
    }
  }
  let n = 0;
  for (const t of CLOUDLINE_TRAILS) for (let i = 1; i < t.pts.length; i++) {
    const key = `${t.id}#${i}`;
    assert.ok(town.has(key) || drawn.get(key) === 1, `${key} not drawn`);
    n++;
  }
  console.log(`# ${n} Cloudline deck pieces: ${town.size} the town's, ${[...drawn.keys()].length} footpath (${runs.length} runs, ${cloudlinePads().length} pads)`);
});

test('onCloudlinePath: on a run\'s line, on a pad, and not 6 m off', () => {
  const r = cloudlinePathRuns()[0], [a, b] = [r.pts[3], r.pts[4]];
  assert.equal(onCloudlinePath((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), true);
  const p = cloudlinePads()[0];
  assert.equal(onCloudlinePath(p.x + 1, p.z), true);
  assert.equal(onCloudlinePath(500, 500), false);
});

test('the path mesh: one draw, every number real, its vertices on the ground given', () => {
  const ctx = { terrain: { getHeight: (x, z) => 0.01 * x + 0.02 * z } };
  const P = buildCloudlinePaths(ctx, null);
  const pos = P.mesh.geometry.attributes.position.array;
  assert.ok(pos.every(Number.isFinite));
  for (let i = 0; i < pos.length; i += 3 * 97) assert.ok(Math.abs(pos[i + 1] - (0.01 * pos[i] + 0.02 * pos[i + 2]) - 0.06) < 1e-4);
  console.log(`# ${P.stats.triangles} triangles, ${(P.stats.bytes / 1024).toFixed(0)} KB`);
  assert.ok(P.stats.triangles < 20000, `${P.stats.triangles} triangles`);
  P.dispose();
});

test('the Cloudline\'s air: the bible\'s x3 whenever the bank is about (dawn, dusk, night), clear in the middle of the day', () => {
  for (const h of [0, 3, 4.6, 6, 7.5, 8.2, 18.4, 19, 20.5, 23]) assert.equal(cloudlineAirWeight(h), 1, `hour ${h}`);
  // (build-out round 3) the morning's damp air lifts over CLOUDLINE_AIR.rampAmH (2.4 h, to 10.6 h): F69 at 10:00 keeps a little
  for (const h of [10.6, 11, 12, 13, 15, 16.8]) assert.equal(cloudlineAirWeight(h), 0, `hour ${h}`);
  for (const h of [9, 10, 17.5]) { const w = cloudlineAirWeight(h); assert.ok(w > 0 && w < 1, `hour ${h}: ${w}`); }
  assert.ok(cloudlineAirWeight(10) < 0.25, `10:00 keeps under a quarter: ${cloudlineAirWeight(10)}`);
  // wherever the bank's hour weight is up, the air is full
  for (let h = 0; h < 24; h += 0.05) if (bankHourWeight(h) > 0) assert.equal(cloudlineAirWeight(h), 1, `hour ${h.toFixed(2)}`);
  assert.ok(CLOUDLINE_AIR.noonDens >= 1 && CLOUDLINE_AIR.noonDens < 3);
});
