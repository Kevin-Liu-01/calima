// The Flank's look in Node (area D, M4 build-out): the Boilers' colliders and swell system come and go with the look,
// and a build cancelled at one of its slices (the regions seam: she departs mid-build) leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { heightAt } from '../../src/world/island/recipe.js';
import { Collision } from '../../src/core/collision.js';
import { buildFlankLook } from '../../src/world/flank/region.js';
import * as THREE from 'three';
import { boomTimes, swellPhase, surgeAt, SWELL, hideReefStones, faceFoot } from '../../src/world/flank/boilers.js';
import { headRoll, HEAD_VARY } from '../../src/world/flank/anchors.js';
import { ANCHORS } from '../../src/world/sites/pinned-layout.js';

const ctxOf = (extra = {}) => ({ terrain: { getHeight: heightAt }, collision: new Collision({ terrain: { getHeight: heightAt } }), game: { systems: [] }, ...extra });
const live = (C) => C.colliders.filter((c) => !c.dead).length;

test('the look registers the headland as solid and the swell as a system, and takes both away on dispose', async () => {
  const ctx = ctxOf();
  const L = await buildFlankLook(ctx, {});
  assert.equal(L.boilers.colliders.length, L.boilers.rock.length);
  assert.ok(live(ctx.collision) >= 4);
  assert.ok(ctx.game.systems.some((s) => s.name === 'flank-boilers'));
  L.dispose();
  assert.equal(live(ctx.collision), 0);
  assert.equal(ctx.game.systems.length, 0);
});

test('a build cancelled at a slice takes down what it built', async () => {
  for (const at of ['flank-paths', 'flank-boilers']) {
    const cancel = new Error('cancelled'); cancel.cancelled = true;
    const ctx = ctxOf({ slice: async (tag) => { if (tag === at) throw cancel; } });
    await assert.rejects(buildFlankLook(ctx, {}), (e) => e === cancel);
    assert.equal(live(ctx.collision), 0, `colliders left after a cancel at ${at}`);
    assert.equal(ctx.game.systems.length, 0, `systems left after a cancel at ${at}`);
  }
});

test('each boom is at its mouth\'s surge peak, the two mouths half a period apart', () => {
  const b = boomTimes(0, SWELL.period * 4);
  assert.equal(b.length, 8);
  for (const e of b) assert.ok(Math.abs(surgeAt(swellPhase(e.t, e.mouth)) - 1) < 1e-9);
  const m1 = b.filter((e) => e.mouth === 'mouth-1').map((e) => e.t), m2 = b.filter((e) => e.mouth === 'mouth-2').map((e) => e.t);
  assert.ok(Math.abs(Math.abs(m2[0] - m1[0]) - SWELL.period / 2) < 1e-9);
});

test('the reef stones inside the headland hide while the look is up and come back after; the surf\'s stay', () => {
  const scene = new THREE.Scene();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 3);
  mesh.name = 'rocks-basalt';
  const at = [[faceFoot(74) + 3, 74], [faceFoot(62) - 12, 62], [-300, 74]];   // in mouth-2; out in the surf; far off
  at.forEach(([x, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1, z)));
  scene.add(mesh);
  const before = Array.from(mesh.instanceMatrix.array);
  const h = hideReefStones(scene);
  assert.equal(h.hidden, 1);
  const m = new THREE.Matrix4(); mesh.getMatrixAt(0, m);
  assert.equal(new THREE.Vector3().setFromMatrixScale(m).length(), 0);
  h.undo();
  assert.deepEqual(Array.from(mesh.instanceMatrix.array), before);
});

test('the twelve anchor heads are not clones: each turned its own way, within the bound', () => {
  const rolls = ANCHORS.map(headRoll);
  assert.ok(rolls.every((r) => Math.abs(r) <= HEAD_VARY.roll));
  assert.equal(new Set(rolls.map((r) => r.toFixed(3))).size, ANCHORS.length);
});
