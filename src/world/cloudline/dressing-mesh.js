/**
 * THE FOREST FLOOR'S DRESSING ON THE PAGE (Milestone 4 wave 2 look; the data and shapes are ./dressing.js). Built by
 * ./patch.js with the finished forest, never at boot (its files are in ./materials.js CLOUDLINE_FILES, the deferred set).
 *
 *   const D = await buildDressing(ctx, tex, look)  ->  { group, update(cameraPosition), materials, stats, dispose() }
 *
 * DRAWS (one scene child, `cloudline-dressing`, so the frame-cost tools report it apart):
 *   - the scanned rocks: each of the two rocks at two levels of detail (near under ROCK_NEAR_M, far to ROCK_FAR_M), drawn
 *     instanced (4 draws at most). The scan's colour graded to wet grey basalt (./dressing.js ROCK_LOOK), its own relief
 *     and roughness, and the floor's scanned moss on the faces that look up (and a little more on the north side);
 *   - the wood and moss near the lens (roots, fallen branches and logs, moss cushions): ONE mesh rebuilt when the lens
 *     has moved WOOD_STEP_M, everything within WOOD_R_M (1 draw). Scanned bark on the wood; the floor's moss on the
 *     cushions and on the tops of logs and roots.
 * Nothing casts a shadow (small, low things; the post's ambient occlusion darkens where they meet the ground); all take
 * the sun's shadow.
 */
import * as THREE from 'three';
import { ROCKS, ROCK_FILES, FLOOR_LAYERS } from './materials.js';
import { rockPlaces, dressingGeometry, dressingBuffers, ROCK_LOOK } from './dressing.js';

export const ROCK_NEAR_M = 14;
export const ROCK_FAR_M = 42;
export const WOOD_R_M = 36;
export const WOOD_STEP_M = 8;
/** How far a rock turns to lie along the slope (0 stands upright, 1 lies flat on it). */
const ROCK_SLOPE_FIT = 0.7;

/**
 * (step 2) Drawn AFTER the forest floor: the floor (./floor.js) is a blended layer pulled toward the lens by a polygon
 * offset, and at the low angle F70 looks along the slope that offset is several centimetres, so the floor's leaves were
 * drawn over every rock, cushion and root less than a hand's height out of the ground (at 0bbc4059 no rock showed in
 * F70 at all). These materials are opaque in look (opacity 1, depth written) but go in the blended pass, after the
 * floor (its renderOrder is -1): where they stand above the ground they win the depth test and cover the floor.
 */
const AFTER_FLOOR = Object.freeze({ transparent: true, opacity: 1, depthWrite: true });

const f = (v) => v.toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;

/** Read the rocks' mesh file (cloudline-rocks.mjs packMeshes). */
function parseRocks(buf) {
  const dv = new DataView(buf);
  const n = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const at = 4 + n;
  return head.rocks.map((r) => ({ id: r.id, size: r.size, lods: r.lods.map((l) => ({ tris: l.tris,
    position: new Float32Array(buf, at + l.position, l.verts * 3), normal: new Float32Array(buf, at + l.normal, l.verts * 3),
    uv: new Float32Array(buf, at + l.uv, l.verts * 2), index: new Uint16Array(buf, at + l.index, l.tris * 3) })) }));
}

/** The moss both materials share: the floor's scanned moss (layer 2), read flat in world x, z. */
// (step 1b) read three ways and blended by the face's normal (a cushion's steep sides read the scan stretched into
// stripes when it was read from above only)
const MOSS_GLSL = (look) => `
vec3 calMossCol(vec3 w, vec3 n) {
  vec3 b = pow(abs(n), vec3(4.0)); b /= b.x + b.y + b.z;
  float t = ${f(FLOOR_LAYERS.tile.moss)};
  vec3 c = texture(calFloorA, vec3(w.zy / t, 2.0)).rgb * b.x + texture(calFloorA, vec3(w.xz / t, 2.0)).rgb * b.y + texture(calFloorA, vec3(w.xy / t, 2.0)).rgb * b.z;
  return calDec(c) * ${v3(look.floorMoss)};
}`;

/** The rock's material: scan colour graded to wet basalt, its relief and roughness, moss on the faces that look up. */
function rockMaterial(tex, layer, look) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...AFTER_FLOOR });
  m.name = 'cloudline-rock';
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, { calRockA: { value: tex.rockA }, calRockN: { value: tex.rockN }, calFloorA: { value: tex.floorA }, calLayer: { value: layer } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCalUv;\nvarying vec3 vCalW;\nvarying vec3 vCalN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 calP = vec4(transformed, 1.0);
  vec3 calN = objectNormal;
#ifdef USE_INSTANCING
  calP = instanceMatrix * calP;
  calN = mat3(instanceMatrix) * calN;
#endif
  vCalW = (modelMatrix * calP).xyz;
  vCalN = normalize(mat3(modelMatrix) * calN);
  vCalUv = uv;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray calRockA;
uniform highp sampler2DArray calRockN;
uniform highp sampler2DArray calFloorA;
uniform float calLayer;
varying vec2 vCalUv;
varying vec3 vCalW;
varying vec3 vCalN;
${look.shared}
${MOSS_GLSL(look)}
vec4 calRn;
float calRm;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec4 calRa = texture(calRockA, vec3(vCalUv, calLayer));
  calRn = texture(calRockN, vec3(vCalUv, calLayer));
  vec3 calC = calDec(calRa.rgb);
  float calL = dot(calC, vec3(0.2126, 0.7152, 0.0722));
  // the desert scan's warm colour turned most of the way to a cold wet grey, its light and dark kept
  calC = mix(calC, calL * ${v3(ROCK_LOOK.tint)}, ${f(ROCK_LOOK.grey)}) * ${f(ROCK_LOOK.gain)} * mix(0.55, 1.0, calRa.a);
  vec3 calNw = normalize(vCalN);
  // moss on the faces that look up (and a little more on the north side), broken by a noise, in the hollows first
  float calS = 0.95 * calNw.y + 0.35 * max(0.0, -calNw.z) + 0.9 * (calN3(vCalW * 2.2) - 0.5) + 0.25 * (1.0 - calRa.a);
  calRm = smoothstep(0.42, 0.7, calS);
  diffuseColor.rgb = mix(calC, calMossCol(vCalW, calNw), calRm);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(max(calRn.b, 0.55), 0.95, calRm);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 calT = (calRn.rg * 2.0 - 1.0) * ${f(ROCK_LOOK.relief)} * (1.0 - 0.6 * calRm) * smoothstep(40.0, 6.0, length(vViewPosition));
  normal = calPerturb(normal, -vViewPosition, vCalUv, calT);
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-rock-2';
  return m;
}

/** The wood and moss: scanned bark on roots, branches and logs (vertex colour a multiplier), moss where aMoss says. */
function woodMaterial(tex, look) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...AFTER_FLOOR });
  m.name = 'cloudline-dressing-wood';
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, { calBarkA: { value: tex.barkA }, calBarkN: { value: tex.barkN }, calFloorA: { value: tex.floorA } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aUv;\nattribute float aMoss;\nvarying vec2 vCalUv;\nvarying float vCalM;\nvarying vec3 vCalW;\nvarying vec3 vCalN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalUv = aUv; vCalM = aMoss; vCalW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCalN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D calBarkA;
uniform sampler2D calBarkN;
uniform highp sampler2DArray calFloorA;
varying vec2 vCalUv;
varying float vCalM;
varying vec3 vCalW;
varying vec3 vCalN;
${look.shared}
${MOSS_GLSL(look)}
vec4 calBn;
float calWm;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec4 calBa = texture2D(calBarkA, vCalUv);
  calBn = texture2D(calBarkN, vCalUv);
  vec3 calBark = calDec(calBa.rgb);
  float calL = dot(calBark, vec3(0.2126, 0.7152, 0.0722));
  calBark = mix(calBark, calL * ${v3(look.bark.tint)}, ${f(look.bark.grey)}) * ${f(look.bark.gain)};
  vec3 calNw = normalize(vCalN);
  // a cushion (aMoss 1) is all moss; wood carries moss on its top, as much as aMoss says, broken by a noise
  float calS = vCalM * (0.6 + 0.9 * calNw.y) + 0.7 * (calN3(vCalW * 3.1) - 0.5);
  calWm = vCalM > 0.99 ? 1.0 : smoothstep(0.38, 0.72, calS);
  vec3 calMo = calMossCol(vCalW, calNw) * (vCalM > 0.99 ? 0.9 + 0.35 * calN3(vCalW * 9.0) : 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * calBark, calMo * min(vec3(1.0), vColor.rgb * 1.2), calWm);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(calBn.b * 0.95, 0.96, calWm);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 calT = (calBn.rg * 2.0 - 1.0) * ${f(look.bark.relief)} * (1.0 - calWm) * smoothstep(25.0, 6.0, length(vViewPosition));
  normal = calPerturb(normal, -vViewPosition, vCalUv, calT);
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-dressing-wood-2';
  return m;
}

/** The rocks' files: the mesh (fetched) and the two texture arrays (KTX2). Null when they cannot be read. */
async function loadRocks(loadKTX2) {
  try {
    if (!loadKTX2 || typeof fetch !== 'function') return null;
    const r = await fetch(`/${ROCK_FILES.mesh}`);
    if (!r.ok) return null;
    const meshes = parseRocks(await r.arrayBuffer());
    const [rockA, rockN] = await Promise.all([ROCK_FILES.a, ROCK_FILES.n].map((p) => loadKTX2(`/${p}`, { colorSpace: 'none', wrap: 'repeat', anisotropy: 4 })));
    return { meshes, rockA, rockN };
  } catch { return null; }
}

/**
 * @param {object} ctx  the game's context (scene, terrain)
 * @param {object} tex  the forest's textures (patch.js loadForestTextures: barkA, barkN, floorA)
 * @param {{ shared: string, bark: object, floorMoss: number[] }} look  GLSL helpers and the bark's and moss's look (patch.js)
 */
export async function buildDressing(ctx, tex, look, { loadKTX2 = null } = {}) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const group = new THREE.Group();
  group.name = 'cloudline-dressing';
  const own = [], materials = [];
  const stats = { rocks: 0, rockFiles: false, woodTris: 0, builds: 0, buildMs: 0 };

  /* ---- the rocks ---- */
  const R = await loadRocks(loadKTX2);
  const places = rockPlaces();
  const rockSets = [];   // per kind: { near, far, mats: Float32Array, xz }
  if (R) {
    stats.rockFiles = true;
    own.push(R.rockA, R.rockN);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), qs = new THREE.Quaternion(), qI = new THREE.Quaternion();
    ROCKS.forEach((kind, ki) => {
      const mesh = R.meshes.find((m) => m.id === kind.id);
      if (!mesh) return;
      const list = places.filter((r) => r.kind === ki);
      const mats = new Float32Array(list.length * 16), xz = new Float32Array(list.length * 2);
      list.forEach((r, i) => {
        const k = r.len / Math.max(mesh.size[0], mesh.size[2]);
        const h = mesh.size[1] * k * r.yStretch;
        // (step 3) set on the ground under its middle and turned most of the way to lie along the slope. At 389881d1
        // it sat on the LOWEST ground under it: on F70's 30 deg slope that buried all but its top.
        const d = Math.max(0.25, r.len * 0.5);
        up.set(ground(r.x - d, r.z) - ground(r.x + d, r.z), 2 * d, ground(r.x, r.z - d) - ground(r.x, r.z + d)).normalize();
        qs.setFromUnitVectors(Y, up); qs.slerp(qI, 1 - ROCK_SLOPE_FIT);
        p.set(r.x, ground(r.x, r.z) - r.sink * h, r.z);
        e.set(r.tiltX * 0.5, r.yaw, r.tiltZ * 0.5, 'YXZ'); q.setFromEuler(e).premultiply(qs);
        sc.set(k * r.xStretch, k * r.yStretch, k);
        m4.compose(p, q, sc).toArray(mats, i * 16);
        xz[i * 2] = r.x; xz[i * 2 + 1] = r.z;
      });
      const mat = rockMaterial({ ...tex, rockA: R.rockA, rockN: R.rockN }, kind.layer, look);
      materials.push(mat);
      const lods = mesh.lods.map((l, li) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(l.position, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(l.normal, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(l.uv, 2));
        g.setIndex(new THREE.BufferAttribute(l.index, 1));
        g.computeBoundingSphere();
        const im = new THREE.InstancedMesh(g, mat, list.length);
        im.name = `cloudline-rock-${kind.id}-${li ? 'far' : 'near'}`;
        im.frustumCulled = false; im.count = 0; im.castShadow = false; im.receiveShadow = true;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(im);
        own.push(g);
        return im;
      });
      rockSets.push({ lods, mats, xz, n: list.length });
      stats.rocks += list.length;
    });
  }
  let rx = Infinity, rz = Infinity;
  const updateRocks = (cam) => {
    if (Math.hypot(cam.x - rx, cam.z - rz) < 2) return;
    rx = cam.x; rz = cam.z;
    const n2 = ROCK_NEAR_M * ROCK_NEAR_M, f2 = ROCK_FAR_M * ROCK_FAR_M;
    for (const S of rockSets) {
      const an = S.lods[0].instanceMatrix.array, af = S.lods[1].instanceMatrix.array;
      let cn = 0, cf = 0;
      for (let i = 0; i < S.n; i++) {
        const dx = S.xz[i * 2] - cam.x, dz = S.xz[i * 2 + 1] - cam.z, d2 = dx * dx + dz * dz;
        if (d2 > f2) continue;
        if (d2 < n2) an.set(S.mats.subarray(i * 16, i * 16 + 16), (cn++) * 16);
        else af.set(S.mats.subarray(i * 16, i * 16 + 16), (cf++) * 16);
      }
      S.lods[0].count = cn; S.lods[1].count = cf;
      S.lods[0].instanceMatrix.needsUpdate = true; S.lods[1].instanceMatrix.needsUpdate = true;
    }
  };

  /* ---- the wood and moss near the lens ---- */
  const buf = dressingBuffers();
  const g = new THREE.BufferGeometry();
  const attrs = {
    position: new THREE.BufferAttribute(buf.position, 3), normal: new THREE.BufferAttribute(buf.normal, 3), color: new THREE.BufferAttribute(buf.color, 3),
    aUv: new THREE.BufferAttribute(buf.uv, 2), aMoss: new THREE.BufferAttribute(buf.moss, 1),
  };
  for (const [k, a] of Object.entries(attrs)) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  const ia = new THREE.BufferAttribute(buf.index, 1); ia.setUsage(THREE.DynamicDrawUsage); g.setIndex(ia);
  g.setDrawRange(0, 0);
  own.push(g);
  const wmat = woodMaterial(tex, look);
  materials.push(wmat);
  const wood = new THREE.Mesh(g, wmat);
  wood.name = 'cloudline-dressing-wood'; wood.castShadow = false; wood.receiveShadow = true;
  group.add(wood);
  let wx = Infinity, wz = Infinity;
  const updateWood = (cam) => {
    if (Math.hypot(cam.x - wx, cam.z - wz) < WOOD_STEP_M) return;
    wx = cam.x; wz = cam.z;
    const t0 = performance.now();
    dressingGeometry(cam.x, cam.z, WOOD_R_M, ground, buf);
    g.setDrawRange(0, buf.tris * 3);
    for (const a of Object.values(attrs)) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, buf.verts * a.itemSize); a.needsUpdate = true; }
    ia.clearUpdateRanges?.(); ia.addUpdateRange?.(0, buf.tris * 3); ia.needsUpdate = true;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cam.x, ground(cam.x, cam.z), cam.z), WOOD_R_M + 6);
    stats.woodTris = buf.tris; stats.builds++; stats.buildMs = Math.round(performance.now() - t0);
  };

  const update = (cam) => { if (!cam) return; updateRocks(cam); updateWood(cam); };
  return {
    group, update, materials, stats,
    dispose() { group.removeFromParent(); for (const o of own) o.dispose(); for (const m of materials) m.dispose(); },
  };
}
