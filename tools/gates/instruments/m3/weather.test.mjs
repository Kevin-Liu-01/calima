/**
 * M3 wave 4, area C: the wear's data in Node (src/instruments/kinds/kiln/weathering.js; the generator's edge field).
 *   tile    the same bytes every time (no clock, no Math.random); each channel spread evenly over 0..255
 *   slots   in each GLB every uv0.x stays inside its palette slot (NEAREST sampling: the edge field changes no surface),
 *           and the hulls do carry edges: 10-95 % of the enamel vertices (most vertices of a small plate are on its rim)
 *   caster  the caster proxy is at most 15 % of the kind's triangles
 *   patch   the shader patch finds every chunk it replaces in three's own standard material
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRTextureTransform } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { weatherPixels, patchWeather, WEATHER } from '../../../../src/instruments/kinds/kiln/weathering.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const run = () => { const it = weatherPixels(); let r; do r = it.next(); while (!r.done); return r.value; };

test('the wear tile: the same bytes every time, each channel evenly spread', () => {
  const a = run(), b = run();
  assert.equal(a.length, WEATHER.size * WEATHER.size * 4);
  assert.deepEqual(a, b);
  for (let c = 0; c < 4; c++) {
    let n = 0, hi = 0;
    for (let i = c; i < a.length; i += 4) { n++; if (a[i] >= 192) hi++; }
    assert.ok(Math.abs(hi / n - 0.25) < 0.02, `channel ${c}: ${hi / n} of it over 3/4`);
  }
});

test('the edge field stays inside the palette slot; the caster proxy is small', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRTextureTransform]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const out = {};
  for (const kind of ['kiln', 'spindle', 'davit', 'sonde']) {
    const doc = await io.read(path.join(ROOT, 'public/models/instruments', `${kind}.glb`));
    let enamel = 0, edge = 0;
    for (const node of doc.getRoot().listNodes()) {
      const prim = node.getMesh()?.listPrimitives()[0];
      const uv = prim?.getAttribute('TEXCOORD_0');
      if (!uv || !/^r5-.*-hull$/.test(prim.getMaterial()?.getName() || '')) continue;
      const el = [0, 0];
      for (let i = 0; i < uv.getCount(); i++) {
        uv.getElement(i, el);
        const u = el[0] * 8, f = u - Math.floor(u);
        assert.ok(f >= 0.49 && f <= 0.91, `${kind}/${node.getName()} uv0.x ${el[0]}`);
        if (Math.floor(u) === 0) { enamel++; if (f > 0.55) edge++; }
      }
    }
    const mt = doc.getRoot().getAsset().extras.r5Stats.meshTris, all = Object.values(mt).reduce((a, b) => a + b, 0), cast = mt[`${kind}-lod1`];
    out[kind] = { enamel, edgeShare: +(edge / enamel).toFixed(3), casterShare: +(cast / (all - cast)).toFixed(3) };
    assert.ok(edge / enamel > 0.1 && edge / enamel < 0.95, `${kind} edges ${edge / enamel}`);
    assert.ok(cast / (all - cast) <= 0.15, `${kind} caster ${cast} of ${all - cast}`);
  }
  console.log(JSON.stringify(out));
});

test('the patch finds the chunks it replaces', () => {
  const L = THREE.ShaderLib.standard, sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader };
  patchWeather(sh, { uWeather: { value: null }, uDust: { value: null }, uWxBody: { value: null } });
  assert.ok(/vWxP = \(uWxBody/.test(sh.vertexShader) && /uniform mat4 uWxBody/.test(sh.vertexShader));
  assert.ok(/wxTri\(vec3 p/.test(sh.fragmentShader) && /diffuseColor\.rgb = wc/.test(sh.fragmentShader));
});
