// The Dredge's loops and marks on the sand (Milestone 4 build-out fix round, area E; the judge's FIX LIST 4 and 8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildLoopsView, LOOP_LOOK } from './loops-view.js';
import { buildTracksView } from './tracks-view.js';
import { clearLoops, payOut, loopShape, startHaul, LOOPS } from './cable.js';
import { makePath, trainPose } from './rules.js';

const flat = () => 0;

test('loops: two draws (the rope and its shadow); slack on the sand with tails and a lead up to the reel; Haul Taut lifts toward the reel, near side high, far side low, and sings', () => {
  clearLoops();
  const a = payOut(loopShape(0, 0, 0, 2, 2));
  payOut(loopShape(6, -2, 0.4, 2, 2));
  const V = buildLoopsView({ groundAt: flat });
  const reel = { x: 0, y: 0.72, z: 8 };
  V.update(LOOPS, 0, reel);
  let draws = 0; for (const m of [V.mesh, V.shadow]) m.traverse((o) => { if (o.isMesh) draws++; });
  const g = V.mesh.geometry, P = g.attributes.position;
  let maxY = 0; for (let i = 0; i < P.count; i++) maxY = Math.max(maxY, P.getY(i));
  const sing0 = Math.max(...Array.from(g.attributes.aSing.array).filter((_, i) => i % 2));
  // lift loop a to half way: the side toward the reel is up, the far side low
  startHaul(a, 10);
  V.update(LOOPS, 10.6, reel);
  const Q = V.mesh.geometry.attributes.position;
  let near = -Infinity, far = Infinity;
  for (let i = 0; i < Q.count; i++) {
    const x = Q.getX(i), z = Q.getZ(i), y = Q.getY(i);
    if (Math.hypot(x, z) > 2.6) continue;            // the coil only (not the lead)
    if (z > 1.2) near = Math.max(near, y); if (z < -1.2) far = Math.min(far, y);
  }
  const sing = Math.max(...Array.from(V.mesh.geometry.attributes.aSing.array).filter((_, i) => i % 2));
  console.log(`# dredge-loops: ${JSON.stringify({ draws, slackMaxY: +maxY.toFixed(3), near: +near.toFixed(3), far: +far.toFixed(3), sing0, sing: +sing.toFixed(3), shadowTris: V.shadow.geometry.index.count / 3 })}`);
  assert.equal(draws, 2);
  assert.ok(maxY >= reel.y - 0.05 && maxY <= reel.y + LOOP_LOOK.r + 0.05, `the lead reaches the reel ${maxY}`);
  assert.equal(sing0, 0);
  assert.ok(near - far >= 0.25, `tilted toward the reel ${near} / ${far}`);
  assert.ok(sing > 0.3);
  assert.ok(V.shadow.geometry.index.count > 0);
  V.dispose(); clearLoops();
});

test('tracks: the furrow and foot pocks lie on the sand behind a walked train (one draw)', () => {
  const T = buildTracksView({ groundAt: flat });
  const P = makePath([{ x: 0, z: -60 }, { x: 0, z: 60 }], false);
  for (let s = 10; s <= 40; s += 0.1) T.record(trainPose(P, s, flat));
  T.update();
  const g = T.mesh.geometry, Y = g.attributes.position;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < Y.count; i++) { lo = Math.min(lo, Y.getY(i)); hi = Math.max(hi, Y.getY(i)); }
  console.log(`# dredge-tracks: ${JSON.stringify({ verts: Y.count, tris: g.index.count / 3, y: [lo, hi] })}`);
  assert.ok(g.index.count / 3 > 100);
  assert.ok(lo > 0 && hi < 0.02);
  assert.ok(T.mesh.material instanceof THREE.MeshBasicMaterial);
  T.dispose();
});
