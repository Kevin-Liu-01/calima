/**
 * THE FOREST'S ONE FINISHED PATCH (Milestone 4 wave 2 look; M4-BRIEFS §4 CL2, CL3, CL10; PROCESS §5 step D: one finished
 * example before the rest). Not part of the game for players yet: the Cloudline stays `built: false`. Built only by
 * the look frames (tools/frames/stagings/m4-look.mjs), over the grey blockout.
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
/** The moss and gloss, added to a MeshStandardMaterial that draws the laurel mesh (instanced). */
function addMoss(m, key, prior = null) {
  // (a plain function, and the prior hook called on the material: the game's shader audit wraps every hook and reads
  // `this`; called bare, the band's hook threw "Invalid value used in weak set" and the frame's programs never warmed)
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBark;\nvarying float vCalBark;\nvarying vec3 vCalW;\nvarying vec3 vCalN;\nvarying float vCalH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 calP = vec4(transformed, 1.0);
  vec3 calN = objectNormal;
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
float calH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float calN3(vec3 p) {
  vec3 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(mix(calH3(i), calH3(i + vec3(1, 0, 0)), q.x), mix(calH3(i + vec3(0, 1, 0)), calH3(i + vec3(1, 1, 0)), q.x), q.y),
             mix(mix(calH3(i + vec3(0, 0, 1)), calH3(i + vec3(1, 0, 1)), q.x), mix(calH3(i + vec3(0, 1, 1)), calH3(i + vec3(1, 1, 1)), q.x), q.y), q.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vCalBark > 0.5) {
  vec3 calNw = normalize(vCalN);
  float calS = ${f(MOSS.north)} * max(0.0, -calNw.z) + ${f(MOSS.up)} * max(0.0, calNw.y)
    + ${f(MOSS.low)} * (1.0 - smoothstep(0.3, 3.0, vCalH)) + ${f(MOSS.noise)} * (calN3(vCalW * vec3(2.3, 1.1, 2.3)) - 0.5);
  float calM = smoothstep(${f(MOSS.edge0)}, ${f(MOSS.edge1)}, calS) * ${f(MOSS.amount)};
  vec3 calMoss = vec3(${MOSS.colour.map(f).join(', ')}) * (0.75 + 0.5 * calN3(vCalW * 11.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, calMoss, calM);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.55, 0.9, step(0.5, vCalBark));');
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
  return m;
}

/**
 * Build the patch over the grey blockout.
 * @param {object} ctx  the game's context (scene, terrain, camera, game, environment)
 * @param {{ blockout?: { forest?: ImpostorForest } | null, near?: number, far?: number, parent?: THREE.Object3D }} [opts]
 */
export async function buildLaurelPatch(ctx, { blockout = null, near = 120, far = 130, parent = null } = {}) {
  const t0 = performance.now();
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const geo = laurelGeometry({ seed: PATCH_SEED });
  const tb = performance.now();
  const b = bakeImpostor(geo, { n: 8, frame: 128, ss: 2 });
  const bakeMs = Math.round(performance.now() - tb);
  const textures = makeAtlasTextures({ albedo: toRGBA8(b.albedo, 'albedo'), normal: toRGBA8(b.normal, 'normal'), format: 'rgba8', srgb: true });
  const list = patchTrees();
  const trees = list.map((t) => ({ x: t.x, y: ground(t.x, t.z) - 0.2, z: t.z, yaw: t.yaw ?? 0, scale: t.height / geo.height }));
  const forest = new ImpostorForest({ geo, bake: { n: b.n, centre: b.centre, radius: b.radius, pad: b.pad }, textures, trees, near, far });
  forest.solid.name = 'laurel-near'; forest.band.name = 'laurel-band'; forest.impostors.name = 'laurel-far';
  forest.group.name = 'laurel-patch';
  // the bark flag on both mesh draws, and the moss in their materials
  for (const im of [forest.solid, forest.band]) im.geometry.setAttribute('aBark', new THREE.BufferAttribute(geo.bark, 1));
  addMoss(forest.solid.material, 'cal-laurel-near');
  addMoss(forest.band.material, 'cal-laurel-band', forest.band.material.onBeforeCompile);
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

  const update = () => {
    if (!ctx.camera) return;
    const st = forest.update(ctx.camera);
    const sm = shadow.instanceMatrix.array;
    sm.set(forest.solid.instanceMatrix.array.subarray(0, st.solid * 16), 0);
    sm.set(forest.band.instanceMatrix.array.subarray(0, st.band * 16), st.solid * 16);
    shadow.count = st.solid + st.band;
    shadow.instanceMatrix.needsUpdate = true;
  };
  // take the patch's grey trees out of the grey forest: their spheres are moved out of every frustum
  const undo = [];
  const grey = blockout?.forest;
  if (grey) {
    for (const t of list) {
      const k = t.index * 3 + 1, y = grey.centres[k];
      grey.centres[k] = -1e6;
      undo.push(() => { grey.centres[k] = y; });
    }
  }
  update();
  const system = { name: 'm4-laurel-patch', update };
  ctx.game?.systems?.push(system);
  const materials = [forest.solid.material, forest.band.material, forest.impostors.material];
  for (const m of materials) ctx.environment?.registerMaterial?.(m);
  (parent || ctx.scene)?.add(forest.group);
  const stats = {
    trees: trees.length, triangles: geo.tris, lowTriangles: geo.low.tris, bakeMs, buildMs: Math.round(performance.now() - t0),
    atlasBytes: textures.bytes.albedo + textures.bytes.normal, greyHidden: grey ? list.length : 0,
  };
  return {
    group: forest.group, forest, shadow, trees: list, stats, update,
    dispose() {
      forest.group.removeFromParent();
      if (ctx.game?.systems) { const i = ctx.game.systems.indexOf(system); if (i >= 0) ctx.game.systems.splice(i, 1); }
      for (const u of undo.reverse()) u();
      forest.dispose(); lowGeo.dispose(); lowMat.dispose(); shadow.dispose();
      textures.albedo.dispose(); textures.normal.dispose();
    },
  };
}
