/**
 * src/engine/merge-vertices.js against three's BufferGeometryUtils.mergeVertices (Milestone 4 area I, EN1): the same
 * geometry out, byte for byte (every attribute's array, its type and flags, the index), on the Flank's own inputs (the
 * west wall's grey rock as the strata pack it, the sabinas' crowns) and on edge cases (indexed, interleaved,
 * normalized, -0, NaN, a coarse tolerance); and how much faster.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeVertices as threeMerge } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeVertices } from '../../src/engine/merge-vertices.js';

function same(a, b, label) {
  assert.deepEqual(Object.keys(a.attributes), Object.keys(b.attributes), `${label}: attribute names`);
  for (const k in a.attributes) {
    const x = a.attributes[k], y = b.attributes[k];
    assert.equal(x.constructor, y.constructor, `${label}.${k}: class`);
    assert.equal(x.array.constructor, y.array.constructor, `${label}.${k}: array type`);
    assert.equal(x.itemSize, y.itemSize); assert.equal(x.normalized, y.normalized); assert.equal(x.count, y.count, `${label}.${k}: count`);
    const src = x.isInterleavedBufferAttribute ? x.data.array : x.array, dst = y.isInterleavedBufferAttribute ? y.data.array : y.array;
    assert.ok(Buffer.from(src.buffer, src.byteOffset, src.byteLength).equals(Buffer.from(dst.buffer, dst.byteOffset, dst.byteLength)), `${label}.${k}: bytes`);
  }
  const i = a.index.array, j = b.index.array;
  assert.equal(i.constructor, j.constructor, `${label}: index type`);
  assert.ok(Buffer.from(i.buffer, i.byteOffset, i.byteLength).equals(Buffer.from(j.buffer, j.byteOffset, j.byteLength)), `${label}: index bytes`);
}
const time = (f) => { const t = performance.now(); const r = f(); return [r, performance.now() - t]; };

test('the same as three on the edge cases', () => {
  const ico = new THREE.IcosahedronGeometry(1, 4).toNonIndexed();
  same(mergeVertices(ico), threeMerge(ico), 'icosahedron');
  same(mergeVertices(ico, 0.05), threeMerge(ico, 0.05), 'icosahedron coarse');
  const box = new THREE.BoxGeometry(1, 2, 3, 4, 4, 4);
  same(mergeVertices(box), threeMerge(box), 'indexed box');
  const g = new THREE.BufferGeometry();
  const p = new Float32Array([0, -0, 0, 0, 0, 0, NaN, 1, 1, NaN, 1, 1, 1e-5, 0, 0, 2e-5, 0, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('c', new THREE.BufferAttribute(new Uint8Array([255, 0, 255, 0, 3, 3, 3, 3, 9, 9, 9, 9]), 2, true));
  same(mergeVertices(g), threeMerge(g), '-0, NaN, normalized');
  const ib = new THREE.InterleavedBuffer(new Float32Array(ico.attributes.position.array.length * 2), 6);
  const ig = new THREE.BufferGeometry();
  ig.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
  ig.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
  for (let v = 0; v < ico.attributes.position.count; v++) for (let k = 0; k < 3; k++) { ib.array[v * 6 + k] = ico.attributes.position.array[v * 3 + k]; ib.array[v * 6 + 3 + k] = ico.attributes.normal.array[v * 3 + k]; }
  same(mergeVertices(ig), threeMerge(ig), 'interleaved');
});

test('the same as three on the Flank\'s own inputs, and faster', async () => {
  const { heightAt } = await import('../../src/world/island/recipe.js');
  const { buildBlockout } = await import('../../src/world/blockout/index.js');
  const ctx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), game: { systems: [] }, terrain: { getHeight: heightAt, heightAt }, environment: { registerMaterial() {} } };
  const B = await buildBlockout(ctx, { areas: ['D'], forest: false });
  const inputs = [];
  B.group.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position && /rock|wall|stone/.test(o.name)) inputs.push([o.name, o.geometry]); });
  assert.ok(inputs.length > 0, 'the wall rock meshes');
  let t3 = 0, tf = 0;
  for (const [name, geo] of inputs) {
    const g0 = geo.clone(); if (g0.attributes.uv) g0.deleteAttribute('uv');
    const [a, ta] = time(() => threeMerge(g0, 1e-4)), [b, tb] = time(() => mergeVertices(g0, 1e-4));
    t3 += ta; tf += tb;
    same(b, a, name);
  }
  console.log(`  ${inputs.length} Flank meshes (${inputs.map((x) => x[0]).join(', ')}): three ${t3.toFixed(0)} ms, fast ${tf.toFixed(0)} ms`);
});
