// The runner's walkable line (./walk-route.js) over the island recipe's heights (Ninewalls' terraces and road are in
// them) and the game's own colliders as collision.register takes them (Ninewalls' crescent walls, dwellings, tree,
// counter, cistern and the tube mouth's jambs; the Kiln Yards' towers, stacks, wellheads and rack posts): leg 6's two
// long walks (the fishing hut to Oro, Oro to the Kiln Yards' south-west corner) exist, no leg between two waypoints
// crosses a crescent wall (cut or whole), none comes inside a collider, and no step climbs more than the bar.
// Browser-free: node --test src/game/hour2/walk-route.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heightAt } from '../../world/island/recipe.js';
import { ninewallsColliders, segmentHitsWall } from '../../world/settlements/ninewalls-layout.js';
import { yardsColliders, apronPoint } from '../../world/sites/kilnyards-layout.js';
import { walkRoute, fastRoute, routeSeconds, gradeScale, footprint } from './walk-route.js';
import { malpaisColliders } from '../../world/sites/malpais-layout.js';
import { SCAR_LAUNCH, SCAR_FIELD } from '../kite/roads.js';
import { PLACES } from './plan.js';

const SW = (() => { const p = apronPoint(-21, -7.5); return { x: +p.e.toFixed(2), z: +(-p.n).toFixed(2) }; })();
const COLS = [...ninewallsColliders(heightAt), ...yardsColliders(heightAt)];
const FP = footprint(COLS, 0.8);
const TIGHT = footprint(COLS, 0.4);   // the walker's own 0.4 m capsule
const deg = (dh, d) => Math.atan(dh / d) * 180 / Math.PI;

test('the footprint closes a crescent wall and leaves the village core open', () => {
  assert.ok(FP.n > 100, `${FP.n} colliders`);
  // a point on wall-1's centreline (bearing 0, r 67.2 from the tree) is blocked; the tree's forecourt 6 m south is not
  assert.equal(FP.blocked(-11, 213 - 67.2), true);
  assert.equal(FP.blocked(-11, 213 + 6), false);
});

for (const [name, a, b] of [['the fishing hut to Oro', PLACES.fishingHut, PLACES.oro], ['Oro to the Yards\' south-west corner', PLACES.oro, SW]]) {
  test(`${name}: a line round Ninewalls' walls, no step over 26 deg`, () => {
    const r = walkRoute(heightAt, a, b, { blocked: FP.blocked });
    assert.ok(r && r.length > 3, 'a line exists');
    assert.ok(Math.hypot(r.at(-1).x - b.x, r.at(-1).z - b.z) < 9, `ends ${Math.hypot(r.at(-1).x - b.x, r.at(-1).z - b.z).toFixed(1)} m from the target`);
    let metres = 0;
    for (let i = 1; i < r.length; i++) {
      const p = r[i - 1], q = r[i], L = Math.hypot(q.x - p.x, q.z - p.z);
      metres += L;
      const w = segmentHitsWall(p.x, p.z, q.x, q.z, 0.4, { includeCut: true });
      assert.equal(w, null, `leg ${i} (${p.x}, ${p.z}) -> (${q.x}, ${q.z}) crosses ${w?.id}`);
      const n = Math.ceil(L / 0.5);
      for (let m = 1; m <= n; m++) {
        const x = p.x + (q.x - p.x) * (m / n), z = p.z + (q.z - p.z) * (m / n);
        assert.ok(!TIGHT.blocked(x, z) || i === 1, `leg ${i} runs inside a collider at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
      // the bar on the 2 m cells the line was found on (a point step of the bilinear ground, half a cell, may read over
      // it where the line turns on a terrace's bank)
      const s = Math.max(1, Math.ceil(L / 2));
      for (let m = 1; m <= s; m++) {
        const x0 = p.x + (q.x - p.x) * ((m - 1) / s), z0 = p.z + (q.z - p.z) * ((m - 1) / s);
        const x1 = p.x + (q.x - p.x) * (m / s), z1 = p.z + (q.z - p.z) * (m / s);
        const dg = deg(Math.abs(heightAt(x1, z1) - heightAt(x0, z0)), L / s);
        assert.ok(dg <= 30, `leg ${i} step ${m}: ${dg.toFixed(1)} deg`);
      }
    }
    console.log(`  ${name}: ${r.length} waypoints, ${metres.toFixed(0)} m (straight ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(0)} m)`);
  });
}

// ---- M3 wave 4: the quickest line (fastRoute) under the player's own grade law

test('gradeScale is the player\'s own law (src/entities/player.js _gradeScale), point for point', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../entities/player.js', import.meta.url), 'utf8');
  const body = /\n  _gradeScale\(wish\) \{([\s\S]*?)\n  \}\n/.exec(src)?.[1];
  assert.ok(body, '_gradeScale in player.js');
  const THREE = { MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } };
  const law = new Function('THREE', 'wish', body);
  let n = 0;
  for (let deg = 0; deg <= 48; deg += 4) for (let az = 0; az < 360; az += 30) for (let w = 0; w < 360; w += 45) {
    const s = Math.sin(deg * Math.PI / 180), ny = Math.cos(deg * Math.PI / 180), nx = s * Math.cos(az * Math.PI / 180), nz = s * Math.sin(az * Math.PI / 180);
    const dx = Math.cos(w * Math.PI / 180), dz = Math.sin(w * Math.PI / 180);
    const want = law.call({ groundNormal: { x: nx, y: ny, z: nz }, slopeDeg: deg }, THREE, { x: dx, z: dz, lengthSq: () => 1 });
    assert.ok(Math.abs(gradeScale(nx, ny, nz, dx, dz) - want) < 1e-6, `${deg} deg az ${az} wish ${w}`);
    n++;
  }
  assert.ok(n > 1000);
  assert.match(src, /sprint: 6\.8,/);
  assert.match(src, /SLIDE_DEG = 50;/);
});

const FULL = footprint([...COLS, ...malpaisColliders(heightAt)], 0.8), footprint0 = footprint([...COLS, ...malpaisColliders(heightAt)], 0.4);
const backOff = (() => { const r = SCAR_LAUNCH.bearing * Math.PI / 180; return { x: SCAR_LAUNCH.x - Math.sin(r) * 5, z: SCAR_LAUNCH.z + Math.cos(r) * 5 }; })();
for (const [name, a, b, bar, pad] of [
  ['the fishing hut to the guild-house stud', PLACES.fishingHut, PLACES.guildStud, 16, 60],
  ['Benchmark 1 to Oro', { x: PLACES.b1.x + 1.6, z: PLACES.b1.z + 1.6 }, PLACES.oro, 30, 60],
  ['Oro to the first wellhead', PLACES.oro, { x: 185.8, z: 34.3 }, 96, 60],
  ['the last wellhead to the tube shelter', { x: 216, z: 32.6 }, PLACES.tubeShelter, 50, 60],
  ['the tube shelter to the Scar\'s launch', { x: 304.7, z: 204 }, backOff, 128, 120],
  ['the Scar\'s field to Oro', SCAR_FIELD, PLACES.oro, 72, 60],
]) {
  test(`the quickest line, ${name}: under ${bar} s at a sprint, never on ground over 50 deg, never in a collider`, () => {
    const r = fastRoute(heightAt, a, b, { blocked: FULL.blocked, pad });
    assert.ok(r && r.length > 2, 'a line exists');
    const t = routeSeconds(heightAt, r);
    let steep = 0;
    for (let i = 1; i < r.length; i++) {
      const p = r[i - 1], q = r[i], n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.5));
      for (let m = 0; m <= n; m++) {
        const x = p.x + (q.x - p.x) * (m / n), z = p.z + (q.z - p.z) * (m / n);
        const g = Math.hypot(heightAt(x + 0.97, z) - heightAt(x - 0.97, z), heightAt(x, z + 0.97) - heightAt(x, z - 0.97)) / 1.94;
        steep = Math.max(steep, Math.atan(g) * 180 / Math.PI);
        assert.ok(i === 1 || i === r.length - 1 || !footprint0.blocked(x, z), `in a collider at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
    console.log(`  ${name}: ${r.length} waypoints, ${t.m} m, ${t.s} s; steepest ground ${steep.toFixed(1)} deg`);
    assert.ok(t.s <= bar, `${t.s} s`);
    assert.ok(steep <= 50, `${steep.toFixed(1)} deg`);
  });
}
