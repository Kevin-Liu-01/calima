// The grey Dredge and the grey Leveler as built meshes (Milestone 4 wave 1): triangle caps, one lamp each, names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDredgeGrey } from './grey.js';
import { buildLevelerGrey } from '../../../world/npc/people/leveler-grey.js';
import { makeLeveler, removeLeveler } from '../../../world/npc/people/leveler.js';
import { trainPose, makePath, legLifts } from './rules.js';

const lit = (root) => { const s = new Set(); root.traverse((o) => { if (o.isMesh && o.material.emissive && o.material.emissiveIntensity > 0 && o.material.emissive.getHex() !== 0) s.add(o.name); }); return [...s]; };

test('grey Dredge: <= 80 k triangles, 7 drum groups, 14 legs, one lit part (the lamp), the whole hull above y 0 on flat ground', () => {
  const D = buildDredgeGrey();
  D.applyPose(trainPose(makePath([{ x: 0, z: -50 }, { x: 0, z: 50 }], false), 50, () => 0), legLifts(0.3), 'calm');
  const box = new THREE.Box3().setFromObject(D.root), size = box.getSize(new THREE.Vector3());
  let legs = 0; D.root.traverse((o) => { if (/^leg\d[LR]$/.test(o.name)) legs++; });
  console.log(`# grey-dredge: ${JSON.stringify({ triangles: D.triangles(), groups: D.segs.length, legs, lit: lit(D.root), size: size.toArray().map((v) => +v.toFixed(3)), minY: +box.min.y.toFixed(3) })}`);
  assert.ok(D.triangles() <= 80000);
  assert.equal(D.segs.length, 7);
  assert.equal(legs, 14);
  assert.deepEqual(lit(D.root), ['lamp']);
  assert.ok(box.min.y >= -1e-6);
  D.dispose();
});

test('grey Leveler: one lit part (the staff lamp, calm #F2EAD3), mask unlit, no hand above a shoulder, about 1.78 m', () => {
  const rec = makeLeveler('leveler-grey-test', { x: 0, z: 0 });
  const G = buildLevelerGrey();
  G.place(rec, 0.25);
  const box = new THREE.Box3();
  G.root.traverse((o) => { if (o.isMesh && !o.parent?.name?.startsWith('staff') && o.parent?.name !== 'staff') box.expandByObject(o); });
  const hands = []; G.root.traverse((o) => { if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.material.color.getHex() === 0x8a8580) hands.push(o.getWorldPosition(new THREE.Vector3()).y); });
  console.log(`# grey-leveler: ${JSON.stringify({ triangles: G.triangles(), lit: lit(G.root), lamp: '#' + G.lampMat.emissive.getHexString().toUpperCase(), height: +box.max.y.toFixed(3), handsY: hands.map((y) => +y.toFixed(2)) })}`);
  assert.deepEqual(lit(G.root), ['staff-lamp']);
  assert.equal('#' + G.lampMat.emissive.getHexString().toUpperCase(), '#F2EAD3');
  assert.ok(Math.abs(box.max.y - 1.78) <= 0.06);
  for (const y of hands) assert.ok(y < 1.42, 'a hand above the shoulder');
  G.dispose(); removeLeveler(rec);
});
