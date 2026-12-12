// The surfaced Dredge (Milestone 4 wave 2, area E): the generated GLB as the game skins it (./art.js). DR1 size, class and
// triangles; DR2 above the ground; seven drums and fourteen sliding legs as bones; the lamp's iris by state (bible §7.3);
// a broken coupling's seal goes dark (DR6); the glass no bluer than pale ice; DR12 its bytes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRTextureTransform } from '@gltf-transform/extensions';
import { buildDredgeArt, DREDGE_IRIS, SEAL_GLOW } from './art.js';
import { DREDGE_FILES } from './files.js';
import { trainPose, makePath, legLifts, DREDGE_RULES } from './rules.js';
import { DREDGE_ROSTER } from './form.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const FILE = path.join(ROOT, 'public', DREDGE_FILES[0]);

/** The GLB without its two small PNGs (Node has no image decoder) and decoded, then parsed as the game parses it. */
async function model() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRTextureTransform]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(FILE);
  for (const t of doc.getRoot().listTextures()) t.dispose();
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
  const buf = Buffer.from(await io.writeBinary(doc));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const g = await new Promise((res, rej) => L.parse(ab, '', res, rej));
  return { scene: g.scene, extras: g.parser.json.asset.extras };
}

/** The skinned hull's box (every vertex, posed). */
function posedBox(D) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  D.root.updateMatrixWorld(true);
  for (const m of [D.hull, D.glass]) {
    const n = m.geometry.attributes.position.count;
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); box.expandByPoint(v.applyMatrix4(m.matrixWorld)); }
  }
  return box;
}

test('DR1 the surfaced Dredge: 12.0 x 1.6 x 1.4 m (+-0.1) laid straight, <= 80 k triangles, 23 bones (7 drums, 14 legs, cutter, reel), one hull draw', async () => {
  const M = await model();
  const D = buildDredgeArt(M);
  const path0 = makePath([{ x: 0, z: -60 }, { x: 0, z: 60 }], false);
  D.applyPose(trainPose(path0, 60, () => 0), legLifts(0), 'calm');
  const box = posedBox(D), size = box.getSize(new THREE.Vector3());
  const legs = D.bones.filter((b) => /^dredge-leg\d[LR]$/.test(b.name)).length;
  console.log(`# dredge-art: ${JSON.stringify({ triangles: D.triangles(), bones: D.bones.length, legs, size: size.toArray().map((x) => +x.toFixed(3)), minY: +box.min.y.toFixed(4), bytes: statSync(FILE).size })}`);
  assert.ok(D.triangles() <= DREDGE_ROSTER.triCap, `triangles ${D.triangles()}`);
  assert.equal(D.bones.length, 23);
  assert.equal(legs, 14);
  assert.ok(Math.abs(size.z - DREDGE_ROSTER.L) <= 0.1, `length ${size.z}`);
  assert.ok(Math.abs(size.x - DREDGE_ROSTER.W) <= 0.1, `width ${size.x}`);
  assert.ok(Math.abs(size.y - DREDGE_ROSTER.H) <= 0.1, `height ${size.y}`);
  assert.ok(box.min.y >= -1e-3, `lowest point ${box.min.y}`);
  // one hull mesh, one glass mesh, one caster
  let meshes = 0; D.root.traverse((o) => { if (o.isSkinnedMesh) meshes++; });
  assert.equal(meshes, 3);
  D.dispose();
});

test('DR2/DR3 posed on a curve with the legs mid-step: no vertex under flat ground; a lifted foot rises by its lift', async () => {
  const M = await model();
  const D = buildDredgeArt(M);
  const pts = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * Math.PI; pts.push({ x: Math.cos(a) * 9, z: Math.sin(a) * 9 }); }
  const P = makePath(pts, false), legs = legLifts(0.3);
  D.applyPose(trainPose(P, 20, () => 0), legs, 'wary');
  const box = posedBox(D);
  // the highest-lifted foot: its leg bone rose by its lift
  let k = 0; for (let i = 1; i < 14; i++) if (legs[i].lift > legs[k].lift) k = i;
  const bone = D.bones[7 + k], seg = D.bones[legs[k].pair];
  const rise = bone.position.y - seg.position.y;
  console.log(`# dredge-art-curve: ${JSON.stringify({ minY: +box.min.y.toFixed(4), lift: +legs[k].lift.toFixed(3), boneRise: +rise.toFixed(3), stepLift: DREDGE_RULES.stepLift })}`);
  assert.ok(box.min.y >= -1e-3);
  assert.ok(Math.abs(rise - legs[k].lift) < 1e-3);
  D.dispose();
});

test('lamp grammar: iris 100 / 50 / 20 % / closed by state, colour the state token, never red; the seals go dark when broken', async () => {
  const M = await model();
  const D = buildDredgeArt(M);
  const P = makePath([{ x: 0, z: -60 }, { x: 0, z: 60 }], false), pose = trainPose(P, 60, () => 0);
  const out = {};
  for (const s of ['calm', 'wary', 'hostile', 'dark']) {
    D.applyPose(pose, null, s); D.state.t = 0; D.tick(0);
    out[s] = { iris: +(D.lens.scale.x / (D.sockets.lampR)).toFixed(3), visible: D.lens.visible, hex: '#' + D.lens.material.color.getHexString().toUpperCase() };
  }
  console.log(`# dredge-lamp: ${JSON.stringify(out)}`);
  for (const s of ['calm', 'wary', 'hostile']) assert.ok(Math.abs(out[s].iris - DREDGE_IRIS[s]) < 1e-3);
  assert.equal(out.dark.visible, false);
  assert.equal(out.calm.hex, '#F2EAD3'); assert.equal(out.wary.hex, '#B5E61D'); assert.equal(out.hostile.hex, '#FF2D8C');
  // the glass: no bluer than pale ice (#D6F0EE) in its own emissive
  const e = parseInt(D.glass.material.emissive.getHexString(), 16), eb = e & 0xff, er = e >> 16;
  assert.ok(eb <= 0xee && er >= 0xd6 - 4, `glass ${D.glass.material.emissive.getHexString()}`);
  // a broken coupling: its seal dark at once, the seals behind it dim to dark
  D.applyPose(pose, null, 'wary', { broken: [false, false, true, false, false, false], inert: [false, false, false, true, true, true, true] });
  for (let i = 0; i < 60; i++) D.tick(1 / 30);
  const g = Array.from(D.glass.userData.sealGlow.value).map((x) => +x.toFixed(2));
  console.log(`# dredge-seals: ${JSON.stringify(g)}`);
  assert.deepEqual(g.slice(0, 2), [SEAL_GLOW.live, SEAL_GLOW.live]);
  for (let i = 2; i < 6; i++) assert.ok(g[i] < 0.05, `seal ${i} ${g[i]}`);
  D.dispose();
});

test('DR12 the Dredge ships <= 5 MB (one GLB, fetched with the Flank, never at boot)', () => {
  const bytes = DREDGE_FILES.reduce((s, f) => s + statSync(path.join(ROOT, 'public', f)).size, 0);
  console.log(`# dredge-bytes: ${bytes}`);
  assert.ok(bytes <= 5e6);
});

test('fix round (FIX LIST 7): behind a broken coupling the dead drums settle and roll, their feet stay on the sand, nothing goes under', async () => {
  const M = await model();
  const D = buildDredgeArt(M);
  const P = makePath([{ x: 0, z: -60 }, { x: 0, z: 60 }], false), pose = trainPose(P, 60, () => 0);
  const inert = [false, false, false, true, true, true, true];
  D.applyPose(pose, legLifts(0), 'wary', { broken: [false, false, true, false, false, false], inert, settled: true });
  const box = posedBox(D);
  const drops = D.bones.slice(0, 7).map((b, i) => +(pose[i].y - b.position.y).toFixed(3));
  // every foot pad's lowest vertex: the hull's vertices on each leg bone
  const lows = new Array(14).fill(Infinity), v = new THREE.Vector3(), si = D.hull.geometry.attributes.skinIndex;
  const byBone = new Array(23).fill(Infinity);
  for (let i = 0; i < si.count; i++) { const b = si.getX(i); D.hull.getVertexPosition(i, v); byBone[b] = Math.min(byBone[b], v.y); if (b >= 7 && b < 21) lows[b - 7] = Math.min(lows[b - 7], v.y); }
  console.log(`# dredge-dead-low: ${JSON.stringify(byBone.map((y) => +y.toFixed(4)))}`);
  console.log(`# dredge-dead: ${JSON.stringify({ drops, minY: +box.min.y.toFixed(4), feet: lows.map((y) => +y.toFixed(3)) })}`);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(drops[i]) < 1e-6, `live drum ${i} moved`);
  for (let i = 3; i < 7; i++) assert.ok(drops[i] >= 0.04, `dead drum ${i} settled ${drops[i]}`);
  assert.ok(box.min.y >= -1e-3, `lowest ${box.min.y}`);
  for (let k = 6; k < 14; k++) assert.ok(Math.abs(lows[k]) < 0.01, `foot ${k} at ${lows[k]}`);
  // eased in the game: from live, 0.4 s in it is part way down
  const E = buildDredgeArt(M);
  E.applyPose(pose, null, 'wary', { inert }); E.tick(0.4); E.applyPose(pose, null, 'wary', { inert });
  const part = pose[4].y - E.bones[4].position.y;
  assert.ok(part > 0.01 && part < drops[4], `eased ${part}`);
  D.dispose(); E.dispose();
});

test('fix round (FIX LIST 5, 8): the lamp glows on its face and on the sand in its state colour, dark when closed; contact shadows lie under the drums', async () => {
  const M = await model();
  const D = buildDredgeArt(M);
  const P = makePath([{ x: 0, z: -60 }, { x: 0, z: 60 }], false), pose = trainPose(P, 60, () => 0);
  const out = {};
  for (const s of ['calm', 'hostile', 'dark']) { D.applyPose(pose, null, s); D.state.t = 0; D.tick(0); out[s] = { halo: D.halo.visible, pool: D.pool.visible, c: D.halo.material.color.toArray().map((x) => +x.toFixed(3)) }; }
  // the lamp faces out off the centre line (no eye on the train's nose)
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(D.lamp.quaternion);
  const sh = D.shadow.geometry.attributes.position.array;
  let shMin = Infinity, shMax = -Infinity; for (let i = 1; i < sh.length; i += 3) { shMin = Math.min(shMin, sh[i]); shMax = Math.max(shMax, sh[i]); }
  console.log(`# dredge-glow: ${JSON.stringify({ ...out, face: f.toArray().map((x) => +x.toFixed(3)), lampX: +D.lamp.position.x.toFixed(3), shadowY: [+shMin.toFixed(3), +shMax.toFixed(3)] })}`);
  assert.ok(out.calm.halo && out.calm.pool && out.hostile.halo);
  assert.ok(!out.dark.halo && !out.dark.pool);
  assert.ok(out.hostile.c[0] > out.hostile.c[1] * 2, 'hostile glow is magenta');
  assert.ok(f.x > 0.4 && D.lamp.position.x > 0.3, 'lamp off the centre line, turned out');
  assert.ok(shMin > 0 && shMax < 0.05, 'shadows on the sand');
  D.dispose();
});
