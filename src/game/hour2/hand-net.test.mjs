// The fishing hut and its Hand Net (./hand-net.js, src/world/sites/fishing-hut.js), browser-free, on the island recipe's
// ground: the hut stands where R8 put the net (her spot to take it is plan.js PLACES.fishingHut), that spot is clear of the
// hut's colliders, the net is inside the prompt's reach from it, a walkable line runs from the guild-house stud to it
// (leg 5) and from it to B2 (leg 6) with the hut's colliders in the way, and the build is small and has no glowing part.
// node --test src/game/hour2/hand-net.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heightAt } from '../../world/island/recipe.js';
import { buildFishingHut, hutColliders, HUT } from '../../world/sites/fishing-hut.js';
import { hutPlace } from './hand-net.js';
import { PLACES } from './plan.js';
import { walkRoute, footprint } from './walk-route.js';

const P = hutPlace();
const site = buildFishingHut({ x: P.x, z: P.z, yaw: P.yaw, heightAt });
const FP = footprint(hutColliders(P, heightAt), 0.8);

test('her spot to take the net is R8\'s point, and the hut stands north of the B2-stud line', () => {
  assert.ok(Math.hypot(site.front.x - PLACES.fishingHut.x, site.front.z - PLACES.fishingHut.z) < 0.01, JSON.stringify(site.front));
  assert.ok(P.z < PLACES.fishingHut.z - 2, `hut centre z ${P.z.toFixed(2)}`);
});

test('the spot is clear of every collider (0.8 m pad) and the net is within the prompt\'s 2.6 m of it', () => {
  assert.equal(FP.blocked(site.front.x, site.front.z), false);
  const d = Math.hypot(site.netAt.x - site.front.x, site.netAt.z - site.front.z);
  assert.ok(d < 1.6, `net ${d.toFixed(2)} m from the spot`);
  // and the hut's own body is blocked
  assert.equal(FP.blocked(P.x, P.z), true);
});

for (const [name, a, b, maxM] of [['the stud to the net (leg 5)', PLACES.guildStud, PLACES.fishingHut, 100], ['the net to B2 (leg 6)', PLACES.fishingHut, PLACES.b2, 50]]) {
  test(`a walkable line: ${name}`, () => {
    const box = [Math.min(a.x, b.x) - 30, Math.min(a.z, b.z) - 30, Math.max(a.x, b.x) + 30, Math.max(a.z, b.z) + 30];
    const pts = walkRoute(heightAt, a, b, { cell: 1, box, blocked: FP.blocked });
    assert.ok(pts && pts.length >= 2, 'no line');
    let m = 0;
    for (let i = 1; i < pts.length; i++) m += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    assert.ok(m <= maxM, `${m.toFixed(1)} m`);
  });
}

test('two draws, under 16k triangles, nothing glows, the hung net is its own mesh', () => {
  assert.ok(site.tris < 16000, `${site.tris} tris`);
  const meshes = [];
  site.group.traverse((o) => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 2);
  for (const m of meshes) assert.equal(m.material.emissive.getHex(), 0);
  assert.equal(site.net.name, 'hand-net-hung');
  assert.ok(site.netAt.y > heightAt(site.front.x, site.front.z) + 0.5);
  assert.ok(HUT.NET_AT.y < 2.0);
});
