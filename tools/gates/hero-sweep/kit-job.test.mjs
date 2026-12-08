// (M4 w0g) "Player.update threw: TypeError: Cannot read properties of undefined (reading 'at')". The stack (filmed at
// 0f531df9, run 20261208T033016Z-0f531df9-w0g-d3-partial, Veil page A101#4): KitClear._K <- KitClear._steps. After an
// outfit change the kit's cloth check builds its new set over several frames; a cloth mesh whose skeleton has fewer
// joints than its skin indices name (a mesh rebound or torn down while the job waited) gave slot undefined, and _K read
// undefined.at. It threw inside Player.update every frame after. This test makes that mesh in Node.
// Browser-free: node --test tools/gates/hero-sweep/kit-job.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeBench, step } from './bench.mjs';
import { loadDressed, THREE } from './load.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('the kit job after an outfit change does not throw on a cloth mesh with a short skeleton, and still finishes', { timeout: 240000 }, async () => {
  const R = await makeBench({ melee: true });
  for (let i = 0; i < 20; i++) step(R);
  const A4 = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = 'pan-4';
  // a cloth mesh whose skin index (5) names a joint its skeleton (2 joints) does not have, worn as her clothes are
  let src = null;
  R.model.traverse((o) => { if (!src && o.isSkinnedMesh && /^outfit:/.test(o.userData?.heroPart || '')) src = o; });
  assert.ok(src, 'no worn outfit mesh to borrow joints from');
  const n = 64, g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (i % 8) * 0.02; pos[i * 3 + 1] = 1.2 + Math.floor(i / 8) * 0.02; pos[i * 3 + 2] = -0.12; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0).map((_, i) => (i % 3 === 2 ? -1 : 0)), 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 === 0 ? 5 : 0)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  const bad = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
  bad.name = 'w0g-short-skeleton'; bad.userData.heroPart = 'outfit:w0g-test';
  bad.bind(new THREE.Skeleton(src.skeleton.bones.slice(0, 2), src.skeleton.boneInverses.slice(0, 2)), src.bindMatrix);
  src.parent.add(bad);
  const clear = R.hero.kit.clear;
  step(R);   // the job starts and yields (one step a frame)
  assert.ok(clear._job, 'the outfit change did not start a stepped job');
  let threw = null;
  for (let i = 0; i < 400 && clear._job; i++) { try { step(R); } catch (e) { threw = e; break; } }
  assert.equal(threw, null, threw && threw.stack);
  assert.equal(clear._job, null, 'the job never finished');
  assert.equal(clear.ok, true);
});
