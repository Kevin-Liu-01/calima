/**
 * THE FINISHED LAUREL FOREST (Milestone 4 wave 2 look; M4-BRIEFS §4 CL2, CL3, CL10). It began as one finished patch
 * (PROCESS §5 step D: one finished example before the rest); since R-M4-18 the finished trees stand wherever the grey
 * ones stood, with the understory (tree heather, ferns) near the lens. Not part of the game for players yet: the
 * Cloudline stays `built: false`. Built only by the look frames (tools/frames/stagings/m4-look.mjs, m4-fog.mjs,
 * people.mjs), over the grey blockout. `patchTrees()` (the old patch) stays the frames' subject list.
 *
 *   const P = await buildLaurelPatch(ctx, { blockout })   ->  { group, forest, trees, stats, dispose() }
 *
 * WHERE: the laurels of the forest data (./forest.js) within PATCH.r of PATCH's middle, the forest's edge just uphill
 * (south) of Mistfold's street huts. In F72's lens it is the forest straight over the town. Its grey trees are taken
 * out of the grey forest (moved out of every frustum, so they are not drawn; `dispose` puts them back).
 *
 * WHAT: the finished laurel (./laurel.js), one tree shape at each tree's own height and turn, drawn through the
 * engine's ImpostorForest (src/world/impostors/forest.js): the mesh near (under `near` m), a cross-fade band, and an
 * octahedral impostor baked from the same tree for the far ones. This file only adds three things on top:
 *   - MOSS ON THE NORTH FACE of the bark, from the WORLD normal (each tree stands at its own turn), by the rule in
 *     ./laurel.js mossAt (the shader below is the same sum). Leaves glossier than bark.
 *   - SHADOWS FROM THE LOW VERSION ONLY (CL10): the near meshes cast nothing themselves; a shadow-only copy of the low
 *     tree (laurel.js `low`, about a tenth of the triangles) stands at each near tree and draws only into the shadow
 *     map (it draws 0 trees in the main view). Far trees cast the impostor's card, as before.
 *   - the impostor is baked here, once, at build (bake.js; about a second on the main thread).
 *
 * DRAWS: the forest's three (near, band, far), and the shadow copy in the shadow maps only.
 */
import * as THREE from 'three';
import { FOREST } from './forest.js';
import { laurelGeometry, MOSS } from './laurel.js';
import { heatherGeometry, fernGeometry, understoryPlaces } from './understory.js';
import { buildForestFloor } from './floor.js';
import { bakeImpostor, toRGBA8 } from '../impostors/bake.js';
import { makeAtlasTextures, ImpostorForest } from '../impostors/forest.js';

/** The patch: engine (x, z) of its middle and its radius (m). */
export const PATCH = Object.freeze({ x: 246, z: -228, r: 22 });
/**
 * The patch's edge on the street side: four more laurels (t1019, t1020, t1056, t1059) just outside the circle, between
 * hut 6 and the patch. Left grey, they stood in front of the finished laurels in F72-laurel (Dec 6 check w5).
 */
export const PATCH_EDGE = Object.freeze({ x: 249, z: -250, r: 7 });
const inPatch = (t) => (t.x - PATCH.x) ** 2 + (t.z - PATCH.z) ** 2 <= PATCH.r * PATCH.r || (t.x - PATCH_EDGE.x) ** 2 + (t.z - PATCH_EDGE.z) ** 2 <= PATCH_EDGE.r * PATCH_EDGE.r;
/** The tree shape's seed (laurel.js). */
export const PATCH_SEED = 11;

/** The forest data's laurels inside the patch (with their index in FOREST.trees, which is the grey forest's order). */
export function patchTrees() {
  const out = [];
  FOREST.trees.forEach((t, i) => {
    if (t.species === 'laurel' && inPatch(t)) out.push({ ...t, index: i });
  });
  return out;
}

const f = (v) => v.toFixed(4);
/** The foliage's gloss: a dark glossy leaf, but no white glint (F72-laurel at 4a24acd0 had bright white specks on the
 * crowns): the highlight at grazing angles (F90) and the straight-on reflectance are held down on leaves. */
export const GLOSS = Object.freeze({ roughness: 0.45, f90: 0.3, f0: 0.03, maxSpec: 0.06 });
const SPEC_GLSL = `material.specularF90 = ${f(GLOSS.f90)}; material.specularColor = vec3(${f(GLOSS.f0)}); material.specularColorBlended = material.specularColor;`;
/** ...and a leaf's sheen never goes past a dull grey-white (at f61b9c9a single leaf pixels facing the noon sun still
 * caught it and the bloom blew them up into white dots on the crowns) */
const CLAMP_GLSL = `reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${f(GLOSS.maxSpec)})); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(${f(GLOSS.maxSpec)}));`;

/**
 * The finish, added to a MeshStandardMaterial that draws the laurel mesh (instanced):
 *   bark (aBark 1)    moss on the north faces from the WORLD normal (laurel.js mossAt), and the bark's own texture in
 *                     the tree's frame: long shallow fissures and fine lichen speckle, in colour and as relief
 *   a leaf mass (0)   its own leaves (R-M4-18: the masses read as smooth balls): overlapping oval laurel leaves about
 *                     0.29 m long laid over it in the tree's frame, each its own shade and tilt, dark gaps between
 *   every leaf        glossy (roughness GLOSS.roughness) with the glint held down (GLOSS)
 */
function addMoss(m, key, prior = null) {
  // (a plain function, and the prior hook called on the material: the game's shader audit wraps every hook and reads
  // `this`; called bare, the band's hook threw "Invalid value used in weak set" and the frame's programs never warmed)
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBark;\nvarying float vCalBark;\nvarying vec3 vCalW;\nvarying vec3 vCalN;\nvarying float vCalH;\nvarying vec3 vCalL;\nvarying vec3 vCalNL;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 calP = vec4(transformed, 1.0);
  vec3 calN = objectNormal;
  vCalL = transformed;
  vCalNL = objectNormal;
  float calRootY = 0.0;
#ifdef USE_INSTANCING
  calP = instanceMatrix * calP;
  calN = mat3(instanceMatrix) * calN;
  calRootY = instanceMatrix[3].y;
#endif
  vCalW = (modelMatrix * calP).xyz;
  vCalN = normalize(mat3(modelMatrix) * calN);
  vCalH = calP.y - calRootY;
  vCalBark = aBark;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vCalBark;
varying vec3 vCalW;
varying vec3 vCalN;
varying float vCalH;
varying vec3 vCalL;
varying vec3 vCalNL;
float calH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float calN3(vec3 p) {
  vec3 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(mix(calH3(i), calH3(i + vec3(1, 0, 0)), q.x), mix(calH3(i + vec3(0, 1, 0)), calH3(i + vec3(1, 1, 0)), q.x), q.y),
             mix(mix(calH3(i + vec3(0, 0, 1)), calH3(i + vec3(1, 0, 1)), q.x), mix(calH3(i + vec3(0, 1, 1)), calH3(i + vec3(1, 1, 1)), q.x), q.y), q.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float calRelief = 0.0;
if (vCalBark > 0.5) {
  vec3 calNw = normalize(vCalN);
  float calS = ${f(MOSS.north)} * max(0.0, -calNw.z) + ${f(MOSS.up)} * max(0.0, calNw.y)
    + ${f(MOSS.low)} * (1.0 - smoothstep(0.3, 3.0, vCalH)) + ${f(MOSS.noise)} * (calN3(vCalW * vec3(2.3, 1.1, 2.3)) - 0.5);
  float calM = smoothstep(${f(MOSS.edge0)}, ${f(MOSS.edge1)}, calS) * ${f(MOSS.amount)};
  // the bark: long shallow fissures up the stem and fine pale lichen speckle (in the tree's own frame)
  float calFis = smoothstep(0.52, 0.78, calN3(vCalL * vec3(15.0, 1.6, 15.0)));
  float calGrain = calN3(vCalL * vec3(40.0, 9.0, 40.0));
  float calSpeck = smoothstep(0.66, 0.8, calN3(vCalL * 11.0 + 5.0)) * (0.6 + 0.4 * calGrain);
  diffuseColor.rgb *= (1.0 - 0.38 * calFis) * (0.88 + 0.24 * calGrain);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.28, 0.21), calSpeck * 0.4 * (1.0 - calM));
  calRelief = -0.012 * calFis + 0.003 * calGrain;
  vec3 calMoss = vec3(${MOSS.colour.map(f).join(', ')}) * (0.75 + 0.5 * calN3(vCalW * 11.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, calMoss, calM);
  calRelief = mix(calRelief, 0.006 * calN3(vCalW * 23.0), calM);
} else if (vCalBark < 0.1) {
  // a leaf mass: the leaves over it. The eight cells of a 0.154 m grid nearest the point each hold one leaf (a point,
  // a way along the surface, a shade); the point takes the topmost leaf it falls in, or the dark gap between leaves
  vec3 calQ = vCalL * 6.5;
  vec3 calNl = normalize(vCalNL);
  vec3 calB = floor(calQ - 0.5);
  float calTop = -1.0, calIn = 0.0, calV = 0.5;
  for (int k = 0; k < 8; k++) {
    vec3 c = calB + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
    float h1 = calH3(c), h2 = calH3(c + 17.3), h3 = calH3(c + 41.7), h4 = calH3(c + 73.1);
    vec3 d = calQ - (c + vec3(h1, h2, h3));
    vec3 a = vec3(h2 - 0.5, h3 - 0.15, h4 - 0.5);
    a -= calNl * dot(a, calNl);
    float al = length(a);
    if (al < 0.05) continue;
    a /= al;
    float u = dot(d, a), v = dot(d, cross(calNl, a));
    float hw = 0.36 * (1.0 - 0.3 * clamp(u / 0.95, -1.0, 1.0));
    float e = (u * u) / 0.9025 + (v * v) / (hw * hw);
    if (e < 1.0 && h4 > calTop) { calTop = h4; calIn = 1.0; calV = h1; calRelief = 0.009 * (1.0 - e) - 0.007 * abs(v) / hw + 0.008 * h4; }
  }
  diffuseColor.rgb *= calIn > 0.5 ? 0.82 + 0.4 * calV : 0.42;
  // clumps of leaves about 0.6 m across, lighter and darker, so from 15-60 m off a mass reads as foliage, not a smooth
  // ball (F72-laurel at 2c556429: "dark lumpy broccoli"); the leaves facing the sky a little lighter and yellower
  float calClump = calN3(vCalL * 1.7 + 3.0);
  diffuseColor.rgb *= 0.7 + 0.6 * smoothstep(0.25, 0.75, calClump);
  diffuseColor.rgb *= vec3(1.0 + 0.25 * max(0.0, calNl.y), 1.0 + 0.2 * max(0.0, calNl.y), 1.0);
  diffuseColor.rgb *= calIn > 0.5 ? vec3(1.0 + 0.08 * (calV - 0.5), 1.0, 1.0 - 0.1 * (calV - 0.5)) : vec3(1.0);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(${f(GLOSS.roughness)}, 0.9, step(0.5, vCalBark));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the relief (bark fissures, the masses' leaves) as a bump, in metres (Mikkelsen's surface gradient)
  vec3 calDx = dFdx(-vViewPosition), calDy = dFdy(-vViewPosition);
  float calHx = dFdx(calRelief), calHy = dFdy(calRelief);
  vec3 calR1 = cross(calDy, normal), calR2 = cross(normal, calDx);
  float calDet = dot(calDx, calR1);
  vec3 calGrad = sign(calDet) * (calHx * calR1 + calHy * calR2);
  // faded out from 6 to 16 m and never turned more than about 60 deg off the surface: far off or edge-on the gradient
  // outgrows the surface term and flips the normal (black specks on the crowns and shrubs in F70 at 03d53f42)
  vec3 calB = normalize(abs(calDet) * normal - calGrad);
  float calF = smoothstep(16.0, 6.0, length(vViewPosition)) * step(0.5, dot(calB, normal));
  normal = normalize(mix(normal, calB, calF));
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif (vCalBark < 0.5) { ${SPEC_GLSL} }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nif (vCalBark < 0.5) { ${CLAMP_GLSL} }`);
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
  return m;
}

/** The far trees (impostors): the same gloss with the glint held down. */
function addImpostorGloss(m, key, prior = null) {
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${SPEC_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CLAMP_GLSL}`);
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
  return m;
}

/** The understory's material: vertex colours, both faces for the fern; the heather's plumes get a fine needle texture. */
function understoryMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'fern' ? 0.7 : 0.85, metalness: 0, side: kind === 'fern' ? THREE.DoubleSide : THREE.FrontSide });
  m.name = `cloudline-${kind}`;
  if (kind === 'heather') {
    // the needles: a fine speckle of light and dark and a matching relief, in the plant's own frame (5 cm grain)
    m.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCalL;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalL = transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCalL;
float calH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float calN3(vec3 p) {
  vec3 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(mix(calH3(i), calH3(i + vec3(1, 0, 0)), q.x), mix(calH3(i + vec3(0, 1, 0)), calH3(i + vec3(1, 1, 0)), q.x), q.y),
             mix(mix(calH3(i + vec3(0, 0, 1)), calH3(i + vec3(1, 0, 1)), q.x), mix(calH3(i + vec3(0, 1, 1)), calH3(i + vec3(1, 1, 1)), q.x), q.y), q.z);
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// only on the needle plumes (green), not on the red-brown stems; smooth noise (a hashed grid read as blocky pixels)
float calPl = step(diffuseColor.r * 1.15, diffuseColor.g);
float calNd = calN3(vCalL * vec3(26.0, 9.0, 26.0));
diffuseColor.rgb *= mix(1.0, 0.72 + 0.56 * calNd, calPl * smoothstep(30.0, 8.0, length(vViewPosition)));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float calHx = dFdx(calNd * calPl), calHy = dFdy(calNd * calPl);
  vec3 calDx = dFdx(-vViewPosition), calDy = dFdy(-vViewPosition);
  vec3 calR1 = cross(calDy, normal), calR2 = cross(normal, calDx);
  float calDet = dot(calDx, calR1);
  vec3 calB = normalize(abs(calDet) * normal - sign(calDet) * 0.004 * (calHx * calR1 + calHy * calR2));
  float calF = smoothstep(16.0, 6.0, length(vViewPosition)) * step(0.5, dot(calB, normal));   // as the laurel's bump
  normal = normalize(mix(normal, calB, calF));
}`);
    };
    m.customProgramCacheKey = () => 'cal-heather-3';
  }
  return m;
}

/**
 * Plants drawn instanced near the lens only (the understory): each place's matrix is made once; when the lens has moved
 * more than 2 m, the places within `reach` of it are copied into the draw (one draw a plant kind, none when empty).
 */
function nearInstanced(geo, mat, places, reach, ground, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(geo.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(geo.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(geo.color, 3));
  g.computeBoundingSphere();
  const n = places.length;
  const mats = new Float32Array(n * 16), xz = new Float32Array(n * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  places.forEach((t, i) => {
    q.setFromAxisAngle(up, t.yaw); sc.setScalar(t.s); p.set(t.x, ground(t.x, t.z) - 0.04, t.z);
    m4.compose(p, q, sc).toArray(mats, i * 16);
    xz[i * 2] = t.x; xz[i * 2 + 1] = t.z;
  });
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.name = name; mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let lx = Infinity, lz = Infinity;
  const update = (cam) => {
    if (Math.hypot(cam.x - lx, cam.z - lz) < 2) return;
    lx = cam.x; lz = cam.z;
    const a = mesh.instanceMatrix.array, r2 = reach * reach;
    let c = 0;
    for (let i = 0; i < n; i++) {
      const dx = xz[i * 2] - cam.x, dz = xz[i * 2 + 1] - cam.z;
      if (dx * dx + dz * dz > r2) continue;
      a.set(mats.subarray(i * 16, i * 16 + 16), c * 16); c++;
    }
    mesh.count = c;
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update, dispose: () => { g.dispose(); mat.dispose(); mesh.dispose(); } };
}

/**
 * Build the finished laurel forest over the grey blockout (R-M4-18: the finished trees go everywhere the grey ones stood,
 * so no grey stand-in tree is left in a frame; `extent: 'patch'` keeps the old one patch only):
 *   - every laurel of the forest data as the finished laurel (near as mesh, far as its impostor);
 *   - every tree heather of the data (the trees over 175 m) as the finished tree heather, the same way;
 *   - the understory near the lens: tree heather shrubs and ferns (./understory.js), on the drawn ground.
 * The grey trees they stand in for are taken out of the grey forest (moved out of every frustum; `dispose` puts them back).
 * @param {object} ctx  the game's context (scene, terrain, camera, game, environment)
 * @param {{ blockout?: { forest?: ImpostorForest } | null, near?: number, far?: number, parent?: THREE.Object3D,
 *   extent?: 'forest' | 'patch', understory?: boolean }} [opts]
 */
export async function buildLaurelPatch(ctx, { blockout = null, near = 40, far = 48, parent = null, extent = 'forest', understory = true } = {}) {
  const t0 = performance.now();
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const geo = laurelGeometry({ seed: PATCH_SEED });
  const tb = performance.now();
  const b = bakeImpostor(geo, { n: 8, frame: 128, ss: 2 });
  const bakeMs = Math.round(performance.now() - tb);
  const textures = makeAtlasTextures({ albedo: toRGBA8(b.albedo, 'albedo'), normal: toRGBA8(b.normal, 'normal'), format: 'rgba8', srgb: true });
  const list = patchTrees();
  const laurels = extent === 'patch' ? list : FOREST.trees.map((t, i) => ({ ...t, index: i })).filter((t) => t.species === 'laurel');
  // each root sits on the lowest ground under its foot (0.95 m round, the foot's whole reach), so on a slope the foot's flare meets the ground on
  // the low side too and the uphill side is buried (at 629977f6 the low side stood out of the slope as a pale block)
  const footGround = (x, z, r) => {
    let lo = ground(x, z);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; lo = Math.min(lo, ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
    return Math.max(lo, ground(x, z) - 0.6);
  };
  const trees = laurels.map((t) => ({ x: t.x, y: footGround(t.x, t.z, 0.95 * t.height / geo.height) - 0.12, z: t.z, yaw: t.yaw ?? 0, scale: t.height / geo.height }));
  const forest = new ImpostorForest({ geo, bake: { n: b.n, centre: b.centre, radius: b.radius, pad: b.pad }, textures, trees, near, far });
  forest.solid.name = 'laurel-near'; forest.band.name = 'laurel-band'; forest.impostors.name = 'laurel-far';
  forest.group.name = 'laurel-patch';
  // the bark flag on both mesh draws, and the moss in their materials
  for (const im of [forest.solid, forest.band]) im.geometry.setAttribute('aBark', new THREE.BufferAttribute(geo.bark, 1));
  addMoss(forest.solid.material, 'cal-laurel-near');
  addMoss(forest.band.material, 'cal-laurel-band', forest.band.material.onBeforeCompile);
  addImpostorGloss(forest.impostors.material, 'cal-laurel-far', forest.impostors.material.onBeforeCompile);
  // CL10: the near trees cast from the low version only
  forest.solid.castShadow = false; forest.band.castShadow = false;
  const lowGeo = new THREE.BufferGeometry();
  lowGeo.setAttribute('position', new THREE.BufferAttribute(geo.low.position, 3));
  lowGeo.setAttribute('normal', new THREE.BufferAttribute(geo.low.normal, 3));
  lowGeo.computeBoundingSphere();
  const lowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  lowMat.name = 'laurel-shadow';
  const shadow = new THREE.InstancedMesh(lowGeo, lowMat, trees.length);
  shadow.name = 'laurel-shadow'; shadow.castShadow = true; shadow.receiveShadow = false; shadow.frustumCulled = false; shadow.count = 0;
  shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // in the main view it draws nothing (0 instances: three makes no draw call); in the shadow map, every near tree
  let kept = 0;
  shadow.onBeforeRender = () => { kept = shadow.count; shadow.count = 0; };
  shadow.onAfterRender = () => { shadow.count = kept; };
  forest.group.add(shadow);

  // the tree heathers of the data (over 175 m): the finished tree heather, near as mesh (it casts), far as its impostor
  let heathers = null, hTextures = null, hList = [];
  if (extent !== 'patch') {
    hList = FOREST.trees.map((t, i) => ({ ...t, index: i })).filter((t) => t.species === 'heather');
    if (hList.length) {
      const hg = heatherGeometry({ seed: 9, height: 7.5 });
      const hb = bakeImpostor(hg, { n: 8, frame: 96, ss: 2 });
      hTextures = makeAtlasTextures({ albedo: toRGBA8(hb.albedo, 'albedo'), normal: toRGBA8(hb.normal, 'normal'), format: 'rgba8', srgb: true });
      heathers = new ImpostorForest({ geo: hg, bake: { n: hb.n, centre: hb.centre, radius: hb.radius, pad: hb.pad }, textures: hTextures,
        trees: hList.map((t) => ({ x: t.x, y: ground(t.x, t.z) - 0.15, z: t.z, yaw: t.yaw ?? 0, scale: t.height / hg.height })), near, far });
      heathers.solid.name = 'heather-near'; heathers.band.name = 'heather-band'; heathers.impostors.name = 'heather-far';
      heathers.group.name = 'heather-trees';
      forest.group.add(heathers.group);
    }
  }
  // the understory near the lens: shrubs to 70 m (1.8 m tall: at 2.6 m one shrub 11 m off hid two trunks whole in F70), ferns to 45 m
  const under = [];
  if (understory) {
    const P = understoryPlaces();
    const pick = (list0) => (extent === 'patch' ? list0.filter((t) => Math.hypot(t.x - PATCH.x, t.z - PATCH.z) < PATCH.r + 12) : list0);
    under.push(nearInstanced(heatherGeometry({ seed: 5, height: 1.8 }), understoryMaterial('heather'), pick(P.heather), 70, ground, 'understory-heather'));
    under.push(nearInstanced(fernGeometry({ seed: 3 }), understoryMaterial('fern'), pick(P.ferns), 45, ground, 'understory-fern'));
    for (const u of under) forest.group.add(u.mesh);
  }
  // the forest floor under the crowns near the lens (./floor.js): fallen leaves, dark soil and moss, not the bare slope
  // (its own child of the scene, so the frame-cost tools report it apart from the trees)
  const floor = understory ? buildForestFloor(ctx) : null;

  const update = () => {
    if (!ctx.camera) return;
    const st = forest.update(ctx.camera);
    const sm = shadow.instanceMatrix.array;
    sm.set(forest.solid.instanceMatrix.array.subarray(0, st.solid * 16), 0);
    sm.set(forest.band.instanceMatrix.array.subarray(0, st.band * 16), st.solid * 16);
    shadow.count = st.solid + st.band;
    shadow.instanceMatrix.needsUpdate = true;
    heathers?.update(ctx.camera);
    for (const u of under) u.update(ctx.camera.position);
    floor?.update(ctx.camera.position);
  };
  // take the grey trees out of the grey forest: their spheres are moved out of every frustum
  const undo = [];
  const grey = blockout?.forest;
  if (grey) {
    for (const t of [...laurels, ...hList]) {
      const k = t.index * 3 + 1, y = grey.centres[k];
      grey.centres[k] = -1e6;
      undo.push(() => { grey.centres[k] = y; });
    }
  }
  update();
  const system = { name: 'm4-laurel-patch', update };
  ctx.game?.systems?.push(system);
  const materials = [forest.solid.material, forest.band.material, forest.impostors.material, ...under.map((u) => u.mesh.material)];
  if (heathers) materials.push(heathers.solid.material, heathers.band.material, heathers.impostors.material);
  if (floor) materials.push(floor.material);
  for (const m of materials) ctx.environment?.registerMaterial?.(m);
  (parent || ctx.scene)?.add(forest.group);
  if (floor) (parent || ctx.scene)?.add(floor.mesh);
  const stats = {
    trees: trees.length, heathers: hList.length, triangles: geo.tris, lowTriangles: geo.low.tris, bakeMs, buildMs: Math.round(performance.now() - t0),
    atlasBytes: textures.bytes.albedo + textures.bytes.normal + (hTextures ? hTextures.bytes.albedo + hTextures.bytes.normal : 0),
    greyHidden: grey ? laurels.length + hList.length : 0, understory: under.map((u) => `${u.mesh.name} ${u.mesh.count}`), floor: !!floor,
  };
  return {
    group: forest.group, forest, heathers, shadow, trees: list, stats, update,
    dispose() {
      forest.group.removeFromParent();
      if (ctx.game?.systems) { const i = ctx.game.systems.indexOf(system); if (i >= 0) ctx.game.systems.splice(i, 1); }
      for (const u of undo.reverse()) u();
      forest.dispose(); lowGeo.dispose(); lowMat.dispose(); shadow.dispose();
      textures.albedo.dispose(); textures.normal.dispose();
      if (heathers) { heathers.dispose(); hTextures.albedo.dispose(); hTextures.normal.dispose(); }
      for (const u of under) u.dispose();
      floor?.dispose();
    },
  };
}
