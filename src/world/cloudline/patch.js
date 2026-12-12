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
 * octahedral impostor baked from the same tree for the far ones. Since R-M4-22 the near tree is two draws that share
 * the same trees: the WOOD (opaque, the scanned bark of ./materials.js with its relief and roughness, moss on the north
 * faces from the WORLD normal by ./laurel.js mossAt) and the LEAF SPRAYS (alpha-cut cards on the leaf atlas of
 * ./leafcard.js). Shadows come from the low version only (CL10): a shadow-only copy of it stands at each near tree.
 * The impostor is baked here, once, with the atlas (bake.js; under a second on the main thread).
 *
 * DRAWS: wood near and band, leaves near and band, far impostors, and the shadow copy in the shadow maps only.
 */
import * as THREE from 'three';
import { FOREST } from './forest.js';
import { laurelPart, MOSS } from './laurel.js';
import { atlasSample } from './leafcard.js';
import { BARK, FLOOR_LAYERS } from './materials.js';
import { heatherGeometry, fernGeometry, herbGeometry } from './understory.js';
import { buildDressing } from './dressing-mesh.js';
import { buildForestFloor, buildFarFloor, FLOOR_LOOK } from './floor.js';
import { buildCloudlinePaths, foldCloudlineGrey } from './paths.js';
import { buildCloudDeck } from './deck.js';
import { canopyShadeUniforms, CANOPY_SHADE_GLSL, canopyShadeApply } from './canopy-shade.js';
import { prebakeLaurel, prebakeHeather, prebakeUnderstory } from '../impostors/prebake.js';
import { makeAtlasTextures, ImpostorForest } from '../impostors/forest.js';
import { DECK } from '../island/aerial.js';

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
/** (area I, EN1) The pure part of the build, made in a worker (src/world/impostors/prebake.js): the laurel and its bake, the tree heather and its. */
export const LAUREL_PREBAKE = Object.freeze({ seed: PATCH_SEED, bake: Object.freeze({ n: 8, frame: 128, ss: 2 }) });
export const HEATHER_PREBAKE = Object.freeze({ seed: 9, height: 7.5, bake: Object.freeze({ n: 8, frame: 96, ss: 2 }) });

/** The forest data's laurels inside the patch (with their index in FOREST.trees, which is the grey forest's order). */
export function patchTrees() {
  const out = [];
  FOREST.trees.forEach((t, i) => {
    if (t.species === 'laurel' && inPatch(t)) out.push({ ...t, index: i });
  });
  return out;
}

const f = (v) => v.toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;
const v2 = (c) => `vec2(${c.map(f).join(", ")})`;
/** The foliage's gloss: a dark glossy leaf, but no white glint (F72-laurel at 4a24acd0 had bright white specks on the
 * crowns): the highlight at grazing angles (F90) and the straight-on reflectance are held down on leaves. */
export const GLOSS = Object.freeze({ roughness: 0.45, f90: 0.3, f0: 0.03, maxSpec: 0.06 });
const SPEC_GLSL = `material.specularF90 = ${f(GLOSS.f90)}; material.specularColor = vec3(${f(GLOSS.f0)}); material.specularColorBlended = material.specularColor;`;
/** ...and a leaf's sheen never goes past a dull grey-white (at f61b9c9a single leaf pixels facing the noon sun still
 * caught it and the bloom blew them up into white dots on the crowns) */
const CLAMP_GLSL = `reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${f(GLOSS.maxSpec)})); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(${f(GLOSS.maxSpec)}));`;

/** GLSL shared by the wood and leaf shaders: sRGB decode, value noise, and a normal from a tangent-space map whose
 * axes are the texture's +u and +v (three's perturbNormal2Arb: the frame from screen derivatives, no tangents). */
export const SHARED_GLSL = `
vec3 calDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float calH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float calN3(vec3 p) {
  vec3 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(mix(calH3(i), calH3(i + vec3(1, 0, 0)), q.x), mix(calH3(i + vec3(0, 1, 0)), calH3(i + vec3(1, 1, 0)), q.x), q.y),
             mix(mix(calH3(i + vec3(0, 0, 1)), calH3(i + vec3(1, 0, 1)), q.x), mix(calH3(i + vec3(0, 1, 1)), calH3(i + vec3(1, 1, 1)), q.x), q.y), q.z);
}
vec3 calPerturb(vec3 N, vec3 p, vec2 uv, vec2 t) {
  vec3 q0 = dFdx(p), q1 = dFdy(p);
  vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float det = max(dot(T, T), dot(B, B));
  float sc = det == 0.0 ? 0.0 : inversesqrt(det);
  float z = sqrt(max(0.0, 1.0 - dot(t, t)));
  return normalize(T * (t.x * sc) + B * (t.y * sc) + N * z);
}`;

/**
 * THE WOOD (R-M4-22): the scanned bark (./materials.js BARK) on the laurel's stems, limbs and foot, through the texture
 * position each vertex carries (`aUv`, in bark tiles). Its colour is the scan's, turned a little toward grey-green
 * (laurel bark), times the vertex colour (the crown's shade, the damp foot); its relief is the scan's normal map and
 * its roughness the scan's. MOSS ON THE NORTH FACE from the WORLD normal (laurel.js mossAt: the same sum), drawn with
 * the scanned moss of the forest floor (./materials.js FLOOR_LAYERS, layer 2), and low on the trunk.
 */
function addBark(m, key, tex, prior = null) {
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    Object.assign(s.uniforms, { calBarkA: { value: tex.barkA }, calBarkN: { value: tex.barkN }, calFloorA: { value: tex.floorA } }, canopyShadeUniforms());
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aUv;\nvarying vec2 vCalUv;\nvarying vec3 vCalW;\nvarying vec3 vCalN;\nvarying float vCalH;\nvarying vec3 vCalTree;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  // (build-out round 3, F69: "trunks one tan, one thickness") each tree its own girth, bark and moss, from its own place
  vCalTree = vec3(0.5);
#ifdef USE_INSTANCING
  {
    vec2 calTp = instanceMatrix[3].xz;
    vCalTree = fract(sin(vec3(dot(calTp, vec2(12.9898, 78.233)), dot(calTp, vec2(39.3468, 11.135)), dot(calTp, vec2(73.156, 52.235)))) * 43758.5453);
    // girth: the stems swell (or thin) along their own normals, most at the foot, none by the crown's base (local metres)
    float calG = mix(${f(TRUNK_VARY.girth[0])}, ${f(TRUNK_VARY.girth[1])}, vCalTree.x * vCalTree.x);
    transformed += objectNormal * calG * (1.0 - smoothstep(1.2, ${f(TRUNK_VARY.girthTop)}, transformed.y));
  }
#endif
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
  vCalUv = aUv;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D calBarkA;
uniform sampler2D calBarkN;
uniform highp sampler2DArray calFloorA;
varying vec2 vCalUv;
varying vec3 vCalW;
varying vec3 vCalN;
varying float vCalH;
varying vec3 vCalTree;
${SHARED_GLSL}
${CANOPY_SHADE_GLSL}`)
      // (build-out round 3 fix round, the blind judge's fix 3) the roof's shade on the bark, darkest low down, with flecks
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${canopyShadeApply('vCalW', { trunk: 'vCalH' })}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec4 calBa = texture2D(calBarkA, vCalUv);
vec4 calBn = texture2D(calBarkN, vCalUv);
float calM;
{
  vec3 calBark = calDec(calBa.rgb);
  // laurel bark: the scan's brown turned most of the way to a plain grey-brown (BARK_LOOK.grey; at 5f1f8996 half way, and
  // its warm brown read red-brown down the lit edge of every trunk at dusk), its lichen kept
  float calL = dot(calBark, vec3(0.2126, 0.7152, 0.0722));
  calBark = mix(calBark, calL * ${v3(BARK_LOOK.tint)}, ${f(BARK_LOOK.grey)}) * ${f(BARK_LOOK.gain)};
  // (build-out round 3) each tree its own bark: darker or paler, warmer or greyer-green (lichen), from its own pick
  calBark *= mix(${f(TRUNK_VARY.value[0])}, ${f(TRUNK_VARY.value[1])}, vCalTree.y) * mix(${v3(TRUNK_VARY.cool)}, ${v3(TRUNK_VARY.warm)}, vCalTree.z);
  diffuseColor.rgb *= calBark;
  vec3 calNw = normalize(vCalN);
  // (forest fix round, Dec 6) no up-face moss on the foot: its top faces up, and at 508d62b6 the foot between twin stems
  // read as a smooth green hump
  float calS = ${f(MOSS.north)} * max(0.0, -calNw.z) + ${f(MOSS.up)} * max(0.0, calNw.y) * smoothstep(0.9, 1.6, vCalH)
    + ${f(MOSS.low)} * (1.0 - smoothstep(0.3, 3.0, vCalH)) + ${f(MOSS.noise)} * (calN3(vCalW * vec3(2.3, 1.1, 2.3)) - 0.5);
  calS += mix(${f(TRUNK_VARY.moss[0])}, ${f(TRUNK_VARY.moss[1])}, fract(vCalTree.x * 7.13 + vCalTree.z));
  calM = smoothstep(${f(MOSS.edge0)}, ${f(MOSS.edge1)}, calS) * ${f(MOSS.amount)};
  // the moss sits in the bark's hollows first (the scan's height)
  calM = clamp(calM * (1.25 - 0.5 * calBa.a), 0.0, 1.0);
  // the floor's moss, as dark as the floor's (FLOOR_LOOK.moss; x0.55-0.7 at 5f1f8996 read lime-green at noon)
  vec3 calMoss = calDec(texture(calFloorA, vec3(vCalUv * ${v2(BARK.tile.map((t) => t / 0.35))}, 2.0)).rgb) * ${v3(FLOOR_LOOK.moss.map((c, i) => c * MOSS.lift[i]))};
  diffuseColor.rgb = mix(diffuseColor.rgb, calMoss * vColor.rgb, calM);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(calBn.b * 0.95, 0.9, calM);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the scan's relief, full near and faded out by 30 m (far off it only sparkles)
  vec2 calT = (calBn.rg * 2.0 - 1.0) * ${f(BARK_LOOK.relief)} * (1.0 - 0.3 * calM) * smoothstep(30.0, 8.0, length(vViewPosition));
  normal = calPerturb(normal, -vViewPosition, vCalUv, calT);
}`);
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
  return m;
}

/**
 * THE LEAF SPRAYS (R-M4-22): the crown's cards drawn with the leaf atlas (./leafcard.js), cut out where its alpha is
 * under 0.5, both faces. The colour is the atlas's times the vertex colour (shade in the crown, sky-facing tips lighter);
 * the light comes from the card's bent normal (the crown's own dome) plus the leaf's fold and tilt from the atlas, not
 * turned over on the card's back (a spray seen from under it is lit as the crown there is). The back of a leaf is a
 * little paler (laurel leaves are). Glossy, with the glint held down (GLOSS). `dither`: the band's screen-door fade.
 */
function leafMaterial(tex, dither, key, tint = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: GLOSS.roughness, metalness: 0, side: THREE.DoubleSide });
  m.name = dither ? 'laurel-leaves-band' : 'laurel-leaves';
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, { calLeafA: { value: tex.leafA }, calLeafN: { value: tex.leafN } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aUv;\nvarying vec2 vCalUv;${dither ? '\nattribute float aFade;\nvarying float vImpFade;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCalUv = aUv;${dither ? '\nvImpFade = aFade;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D calLeafA;
uniform sampler2D calLeafN;
varying vec2 vCalUv;
${dither ? 'varying float vImpFade;\nfloat impIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }' : ''}
${SHARED_GLSL}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
vec4 calLa = texture2D(calLeafA, vCalUv);
if (calLa.a < 0.5) discard;
${dither ? 'if (impIgn(gl_FragCoord.xy) >= vImpFade) discard;' : ''}
vec4 calLn = texture2D(calLeafN, vCalUv);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= calDec(calLa.rgb) * (gl_FrontFacing ? 1.0 : ${f(LEAF_LOOK.back)});`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, ${f(GLOSS.roughness)}, calLn.b);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal *= faceDirection;   // the card's bent normal as it is, on both faces
// ... turned to face the lens where it points away (mirrored in the view plane: it keeps its sideways lean). A normal
// facing away from the lens lit a leaf near black: at 45fd6e45 far crowns in fog were peppered with dark specks, and
// drawing front faces only took them away.
vec3 calV = normalize(vViewPosition);
normal = normalize(normal - 2.0 * min(dot(normal, calV), 0.0) * calV);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// (step 2) the leaf's own fold and tilt only within 30 m (it faded out by 40 m, but every far leaf still paid for it)
if (length(vViewPosition) < 30.0) {
  vec2 calT = (calLn.rg * 2.0 - 1.0) * ${f(LEAF_LOOK.relief)} * smoothstep(30.0, 10.0, length(vViewPosition));
  normal = calPerturb(normal, -vViewPosition, vCalUv, calT);
  normal = normalize(normal - 2.0 * min(dot(normal, calV), 0.0) * calV);
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${SPEC_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CLAMP_GLSL}`);
    if (tint) addCrownTint(s);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/**
 * THE LEAVES' DEPTH FIRST (build-out round 3, the cost line CL10: F69-look read 16.0 ms at 4fc6f798, the alpha-cut leaves
 * alone 7.2-7.8 ms against the forest's 4 ms share). A crown is hundreds of overlapping cut-out cards, and a fragment
 * shader with a `discard` keeps the GPU from hiding what is behind (Apple GPUs shade every layer of a cut-out card in
 * order), so every layer of leaves ran the full lit, fogged leaf shader. Now the cards are drawn twice: first DEPTH ONLY,
 * with the same cut (the atlas alpha at 0.5, the band's screen-door fade) and nothing else, pushed back a hair by a
 * polygon offset; then the lit leaf shader with depth writes off and the usual less-or-equal test, so only the nearest
 * leaf at each pixel passes and is shaded once (a card's empty corners still cut themselves out, cheaply, before any
 * light is read). The picture is the same; the leaves' vertices run twice (a few tens of thousands of triangles).
 */
function leafDepthMaterial(tex, dither) {
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.name = dither ? 'laurel-leaves-band-depth' : 'laurel-leaves-depth';
  m.onBeforeCompile = function (s) {
    s.uniforms.calLeafA = { value: tex.leafA };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aUv;\nvarying vec2 vCalUv;${dither ? '\nattribute float aFade;\nvarying float vImpFade;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCalUv = aUv;${dither ? '\nvImpFade = aFade;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D calLeafA;
varying vec2 vCalUv;
${dither ? 'varying float vImpFade;\nfloat impIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }' : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (texture2D(calLeafA, vCalUv).a < 0.5) discard;
${dither ? 'if (impIgn(gl_FragCoord.xy) >= vImpFade) discard;' : ''}`);
  };
  m.customProgramCacheKey = () => (dither ? 'cal-laurel-leaves-band-depth-1' : 'cal-laurel-leaves-depth-1');
  return m;
}
/** The depth-first draw of one leaf part (`im`, the solid or the band): its geometry and instances, drawn just before it. */
function leafDepthPass(im, tex, dither) {
  const pre = new THREE.InstancedMesh(im.geometry, leafDepthMaterial(tex, dither), im.instanceMatrix.count);
  pre.instanceMatrix = im.instanceMatrix;
  pre.name = `${im.name}-depth`;
  pre.frustumCulled = false; pre.castShadow = false; pre.receiveShadow = false; pre.count = 0;
  pre.raycast = () => {};
  // before every opaque draw of order 0 (it only writes depth; the leaves themselves and the ground behind them are then
  // shaded once, where they show)
  pre.renderOrder = -1;
  im.material.depthWrite = false;
  return pre;
}

/**
 * (M4 area A look, F69/F71) EACH CROWN ITS OWN GREEN. A laurel forest is never one green: some crowns are dark and
 * blue-green, some carry a yellow-olive flush of new leaves, and neighbours of one kind stand together. Every laurel's
 * leaves (near mesh, band and far impostor alike, so the cross-fade never changes a tree's colour) take a multiplier
 * from the tree's own place: a per-tree pick (60 %) mixed with a stand pattern about 45 m across (40 %), between DARK,
 * white and OLIVE, and a brightness of `value` either side. Read on the instance's translation, so nothing is stored.
 */
export const CROWN_TINT = Object.freeze({ dark: [0.78, 0.9, 0.93], olive: [1.2, 1.12, 0.74], value: [0.86, 1.1], stand: 0.4 });
const TINT_GLSL = `
vec3 calTreeTint(vec3 p) {
  float h1 = fract(sin(dot(floor(p.xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453);
  float h2 = fract(sin(dot(floor(p.xz * 4.0), vec2(39.3468, 11.135))) * 24634.6345);
  float st = 0.5 + 0.5 * sin(p.x * 0.071 + 1.7) * sin(p.z * 0.063 - 0.4);
  float k = mix(h1, st, ${f(CROWN_TINT.stand)});
  vec3 c = k < 0.5 ? mix(${v3(CROWN_TINT.dark)}, vec3(1.0), k * 2.0) : mix(vec3(1.0), ${v3(CROWN_TINT.olive)}, k * 2.0 - 1.0);
  return c * mix(${f(CROWN_TINT.value[0])}, ${f(CROWN_TINT.value[1])}, h2);
}`;
/** Wire calTreeTint into a material's shader source (s): the vertex stage reads the instance's place, the fragment
 * stage multiplies the diffuse colour after the atlas. `fragAt` is the chunk the multiply follows. */
function addCrownTint(s, fragAt = '#include <color_fragment>') {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vCalTint;\n${TINT_GLSL}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vCalTint = calTreeTint((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
#else
vCalTint = vec3(1.0);
#endif`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCalTint;')
    .replace(fragAt, `${fragAt}\ndiffuseColor.rgb *= vCalTint;`);
}

/** The wood's and the leaves' look numbers: the bark's brightness and relief; the leaf's back and relief. */
// (forest fix round, Dec 6) gain 0.30 (1.15) and relief 1.6 (1.0; moss on the bark flattens it by at most 30 %, was 60 %): the bark scan is now Japanese camphor bark, about 4x
// brighter than the old one on average (linear 0.269 against 0.068), so the same on-screen brightness needs about 0.29x
// the gain; its cracks give the relief the old smooth scan lacked
export const BARK_LOOK = Object.freeze({ gain: 0.30, relief: 1.6, grey: 0.72, tint: [1.0, 0.98, 0.93] });
/**
 * (build-out round 3, the director's F69 note: "trunks still one tan, one thickness, one lean") EACH TRUNK ITS OWN, by a
 * pick from the tree's own place (no attribute, no draw): `girth` metres (local, at scale 1) added along the stems'
 * normals at the foot, gone by `girthTop` m (under the crown's base, so limbs and twigs keep their place); the bark's
 * `value` (dark, wet-looking trunks beside pale ones) and its hue between a cool lichen grey-green and a warm brown;
 * `moss` added to the moss's sum (bare trunks beside green-clad ones).
 */
// (step 3: girth to +0.2, value 0.62-1.12 -> 0.42-1.08, moss to +0.34: at dabc6e9a F69's trunks still read one pale tan)
export const TRUNK_VARY = Object.freeze({ girth: [-0.04, 0.2], girthTop: 4.6, value: [0.42, 1.08], cool: [0.86, 1.0, 0.98], warm: [1.12, 0.97, 0.82], moss: [-0.22, 0.34] });
export const LEAF_LOOK = Object.freeze({ back: 1.3, relief: 0.8 });

/** The far trees (impostors): the same gloss with the glint held down. */
/** The world's height fog, as the far trees take it: inside the fog bank (calFogA.w > 0) the fog's height fall-off never
 * thins it below the lens's own density. (Forest fix round, Dec 6: at 508d62b6 the far laurels up the slope in F96,
 * 30-40 m higher than the lens, took so little fog that they showed as a banded salmon smear lit by the dawn sun, in
 * front of a sky the bank had turned grey. The probe in tools/frames/stagings/m4-look-forest-probe.mjs named them:
 * hiding `laurel-far` took all the warm colour out of the corner.) */
const FAR_TAU = 'clamp( calHeightAvg( calFogA.y, calFogA.z, calDy ), 0.0, 12.0 )';
/** ...and inside the bank the cloud sea's light over them is the fog's own (the sky dome's), not the sea's dawn pink.
 * (Step 4 of the fix round: the probe showed the far laurels drawn black still left the warm smear, and no post pass
 * made it: it was the cloud sea's colour, lit pink at dawn and patched by its heaps, laid over the far crowns 30-85 m
 * above the lens, while the dome behind them shows the bank's grey.) */
const FAR_SEA = 'calCloudSeaCol * calSeaLit * calTauC';
function farFog() {
  let c = THREE.ShaderChunk.fog_fragment;
  if (c.includes(FAR_TAU)) c = c.replace(FAR_TAU, `max( ${FAR_TAU}, calFogA.w > 0.0 ? 1.0 : 0.0 )`);
  if (c.includes(FAR_SEA)) c = c.replace(FAR_SEA, `( calFogA.w > 0.0 ? calSky : calCloudSeaCol * calSeaLit ) * calTauC`);
  return c;
}
/** How much direct sun a far laurel takes inside the fog bank (the forest's own shade, which the shadow map does not
 * reach past the near trees). */
const FAR_SHADE = 0.15;
function addImpostorGloss(m, key, prior = null, bankFog = false, tint = false) {
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${SPEC_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CLAMP_GLSL}`);
    if (tint) addCrownTint(s);
    if (bankFog) {
      s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', farFog())
        // ...and in the bank the far trees stand in the forest's shade: they lie past the sun's shadow map, so without
        // this every far crown took the full low sun (FAR_SHADE of it now)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#ifdef USE_FOG
if (calFogA.w > 0.0) { reflectedLight.directDiffuse *= ${f(FAR_SHADE)}; reflectedLight.directSpecular *= ${f(FAR_SHADE)}; }
#endif`);
    }
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
  return m;
}

/**
 * THE CLOUD DECK ON THE FOREST (build-out round 2, fix round: the blind judge's fix 1 and 3, F99's hard white band on the
 * slope below the forest and F71's opaque cream sheet with a cut-out edge). The trade deck (environment.js, the windward
 * slab 105-150 m) is optical depth laid on each fragment along its ray, so a lens above it saw it only on the materials
 * that do not take the ground's cap (island/aerial.js DECK): the ground and the sea take none of it, but the far floor,
 * the paths, the trees and their impostors took it whole, and drew the slab's shape on the slope as a painted sheet that
 * stopped where the floor stopped. Every material of the forest now takes the ground's cap, so the slope reads the same
 * on the floor, the paths and the bare ground; the trees in the slab no longer dissolve into dithered white. The deck as
 * cloud is ./deck.js's (a soft layer of its own), not a colour on the ground.
 */
const DECK_RAW = 'calTauC = calFogD.x * calSeg * calWw * calBreak;';
const DECK_CAPPED = 'calTauC = min( min( calFogD.x * calSeg * calWw * calBreak, uDeck.x * max( 0.0, - calVd.y - 0.02 ) ), uDeck.y );';
const BASE_KEY = THREE.Material.prototype.customProgramCacheKey;
/** A material's fog takes the ground's deck cap (after its own patches; its program key gains '|cl-deck'). */
export function capDeck(m) {
  if (!m || m.userData.calDeck) return m;
  m.userData.calDeck = true;
  const prior = m.onBeforeCompile;
  const priorKey = m.customProgramCacheKey;
  // three's own key is the onBeforeCompile's source: keep the material's own before it is wrapped
  const base = priorKey === BASE_KEY ? String(prior) : null;
  m.onBeforeCompile = function (s, r) {
    prior?.call(this, s, r);
    const fs = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment);
    if (!fs.includes(DECK_RAW)) return;
    s.uniforms.uDeck = DECK;
    s.fragmentShader = 'uniform vec2 uDeck;\n' + fs.replace(DECK_RAW, DECK_CAPPED);
  };
  m.customProgramCacheKey = function () { return `${base ?? priorKey.call(this)}|cl-deck`; };
  m.needsUpdate = true;
  return m;
}

/**
 * THE HEATHER'S NEEDLES (shader source `s`): a fine speckle of light and dark and a matching relief in the plant's own
 * frame (5 cm grain), on the green plumes only (not the stems). `o`: how far the speckle reaches (`far`), its contrast,
 * how far the relief reaches (`bumpFar`). The shrubs under the laurels (NEEDLES.shrub, as before) and, since build-out
 * round 3, the tree heathers over 175 m (NEEDLES.tree: at fbf42629 F71-look's near tree heathers were smooth olive lumps,
 * the trees' default material had no needles).
 */
export const NEEDLES = Object.freeze({ shrub: Object.freeze({ far: 30, contrast: 0.28, bumpFar: 16 }), tree: Object.freeze({ far: 60, contrast: 0.42, bumpFar: 30 }) });
function heatherNeedles(s, o) {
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
diffuseColor.rgb *= mix(1.0, ${f(1 - o.contrast)} + ${f(2 * o.contrast)} * calNd, calPl * smoothstep(${f(o.far)}, 8.0, length(vViewPosition)));`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float calHx = dFdx(calNd * calPl), calHy = dFdy(calNd * calPl);
  vec3 calDx = dFdx(-vViewPosition), calDy = dFdy(-vViewPosition);
  vec3 calR1 = cross(calDy, normal), calR2 = cross(normal, calDx);
  float calDet = dot(calDx, calR1);
  vec3 calB = normalize(abs(calDet) * normal - sign(calDet) * 0.004 * (calHx * calR1 + calHy * calR2));
  float calF = smoothstep(${f(o.bumpFar)}, 6.0, length(vViewPosition)) * step(0.5, dot(calB, normal));   // as the laurel's bump
  normal = normalize(mix(normal, calB, calF));
}`);
}

/** The understory's material: vertex colours, both faces for the fern; the heather's plumes get a fine needle texture. */
function understoryMaterial(kind) {
  const leafy = kind === 'fern' || kind === 'herb';
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: leafy ? 0.7 : 0.85, metalness: 0, side: leafy ? THREE.DoubleSide : THREE.FrontSide });
  m.name = `cloudline-${kind}`;
  // (step 2) the low herbs (20-30 cm) are drawn after the forest floor, as the rocks are (./dressing-mesh.js AFTER_FLOOR
  // says why), in one pass for both faces
  // (eye round, Dec 7) the ferns and the heather too: at 780d831c the floor's leaves, pulled toward the lens by its
  // polygon offset, covered the ferns' lower half or more on F72-laurel's and F96's slopes, seen at a low angle from
  // 15-35 m, and wave 7's ferns there had gone
  Object.assign(m, { transparent: true, opacity: 1, depthWrite: true }, leafy ? { forceSinglePass: true } : {});
  // (build-out round 3 fix round, the blind judge's fix 3) the roof's shade and sun flecks on the plants under it (in
  // F69 at 1c9e8dad the ferns under the closed roof were as bright as the open slope's)
  const roof = (s) => {
    Object.assign(s.uniforms, canopyShadeUniforms());
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCalCsW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 calCsP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  calCsP = instanceMatrix * calCsP;
#endif
  vCalCsW = (modelMatrix * calCsP).xyz;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCalCsW;\n${CANOPY_SHADE_GLSL}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${canopyShadeApply('vCalCsW')}`);
  };
  if (kind === 'heather') {
    // the needles: a fine speckle of light and dark and a matching relief, in the plant's own frame (5 cm grain)
    m.onBeforeCompile = function (s) { heatherNeedles(s, NEEDLES.shrub); roof(s); };
    m.customProgramCacheKey = () => 'cal-heather-5';
  } else {
    m.onBeforeCompile = function (s) { roof(s); };
    m.customProgramCacheKey = () => `cal-understory-${kind}-roof-1`;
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
 * EACH TREE ITS OWN (build-out round 2 fix round, the blind judge's fix 4: "the crowns are evenly gridded and identical,
 * orchard umbrellas; vary spacing, scale and crown shape"; on F69: "the trunks are all the same thickness and the same
 * lean, so it reads as a planted row"). The forest's data (./forest.js: the places, the heights, the crown radii the
 * other lanes read) is unchanged; only the drawing varies. Each tree, by a pick of its own (its index) and its stand's
 * (a slow pattern about 60 m across, so neighbours in a grove are alike and groves differ):
 *   - its crown wider or narrower than its height says (`spread`, the width's share of the height's scale): broad, low
 *     crowns on the open spurs, narrow tall ones crowded in the groves;
 *   - a lean of up to `lean` degrees, mostly down the slope (toward the open air and the light), some across it.
 * The trunk's foot is the turn's pivot, so it stays in the ground.
 */
export const DRAW_VARY = Object.freeze({
  // (build-out round 3: lean 7 -> 10, a third of the trees leaning their own way, not down the slope: F69 at fbf42629
  // still read "one lean", every trunk tipped the same way down the slope)
  // (build-out round 3 fix round, the blind judge's fixes 4 and 7: F72, F73 and F99 still read as an orchard of
  // one-height lollipops, and F69's leans did not show, every trunk tipped alike) each tree its own height too
  // (`tall`: by its own pick and its grove's, a slower pattern about 40 m across, so groves of tall trees stand over
  // lower ones and the canopy's top is broken), and the leans larger (laurel 14 deg, half of them their own way at the
  // full lean, not 0.6 of it)
  laurel: Object.freeze({ spread: Object.freeze([0.78, 1.32]), lean: 14, free: 0.5, freeK: 1.0, tall: Object.freeze([0.72, 1.3]) }),
  heather: Object.freeze({ spread: Object.freeze([0.72, 1.35]), lean: 9, free: 0.4, freeK: 1.0, tall: Object.freeze([0.7, 1.32]) }),
});
const _dq = new THREE.Quaternion(), _dq2 = new THREE.Quaternion(), _dax = new THREE.Vector3(), _dy = new THREE.Vector3(0, 1, 0);
const _dm = new THREE.Matrix4(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3();
const pick = (i, k) => { const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return h - Math.floor(h); };
const vn = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a, b) => pick(a * 57 + b * 131, 7);
  return h(i, j) + (h(i + 1, j) - h(i, j)) * u + (h(i, j + 1) - h(i, j)) * v + (h(i, j) - h(i + 1, j) - h(i, j + 1) + h(i + 1, j + 1)) * u * v;
};
function drawnTree(t, y, scale, ground, vary) {
  const i = t.index ?? 0;
  const stand = vn(t.x / 60 + 3.1, t.z / 60 - 7.7);
  const k = Math.min(1, Math.max(0, 0.55 * pick(i, 1) + 0.45 * stand));
  const spread = vary.spread[0] + (vary.spread[1] - vary.spread[0]) * k;
  // down the slope, turned by up to 70 deg either way; the lean grows with the slope
  const gx = ground(t.x + 1.5, t.z) - ground(t.x - 1.5, t.z), gz = ground(t.x, t.z + 1.5) - ground(t.x, t.z - 1.5);
  const slope = Math.min(1, Math.hypot(gx, gz) / 3);
  const free = pick(i, 4) < (vary.free ?? 0);
  const dir = free ? pick(i, 2) * Math.PI * 2 : Math.atan2(-gz, -gx) + (pick(i, 2) - 0.5) * 2.4;
  const lean = (vary.lean * (free ? (vary.freeK ?? 0.6) : 0.35 + 0.65 * slope) * (0.2 + 0.8 * pick(i, 3) ** 1.3) * Math.PI) / 180;
  // its height: its grove's (about 40 m) and its own pick
  const tk = vary.tall ? 0.6 * vn(t.x / 40 - 11.3, t.z / 40 + 5.9) + 0.4 * pick(i, 5) : 0.5;
  const tall = vary.tall ? vary.tall[0] + (vary.tall[1] - vary.tall[0]) * tk : 1;
  // the axis of the lean is square to its direction, in the ground's plane
  _dax.set(-Math.sin(dir), 0, Math.cos(dir));
  _dq.setFromAxisAngle(_dy, t.yaw ?? 0);
  _dq2.setFromAxisAngle(_dax, -lean);   // (a positive turn about this axis tips the top up the slope)
  _dq.premultiply(_dq2);
  const sc = scale * tall;
  _dm.compose(_dp.set(t.x, y, t.z), _dq, _ds.set(sc * spread, sc, sc * spread));
  return { x: t.x, y, z: t.z, yaw: t.yaw ?? 0, scale: sc * Math.max(1, spread), matrix: _dm.toArray(new Float32Array(16)) };
}

/**
 * The forest's textures: the scanned bark and floor (KTX2, ./materials.js; loaded as data and decoded from sRGB in the
 * shaders, as the ground's layers are) and the leaf atlas (./leafcard.js, made here). A file that fails to load is
 * replaced by a flat stand-in texel and `scanned` says so (the frame notes it).
 */
async function loadForestTextures(atlas) {
  const own = [];
  const flat = (rgba, array = 0) => {
    const d = new Uint8Array(array ? rgba.length * array : rgba.length);
    for (let i = 0; i < d.length; i++) d[i] = rgba[i % 4];
    const t = array ? new THREE.DataArrayTexture(d, 1, 1, array) : new THREE.DataTexture(d, 1, 1, THREE.RGBAFormat);
    t.needsUpdate = true; own.push(t); return t;
  };
  // (loaded lazily: the frame stagings read this module in Node, where the KTX2 loader's wasm import cannot load)
  let loadKTX2 = null;
  try { ({ loadKTX2 } = await import('../../core/ktx2.js')); } catch { /* no loader: flat stand-ins below */ }
  const get = async (file, array) => {
    try { if (!loadKTX2) throw new Error('no KTX2 loader'); const t = await loadKTX2(`/${file}`, { colorSpace: 'none', wrap: 'repeat', anisotropy: 4 }); own.push(t); return [t, true]; }
    catch { return [array ? flat([90, 80, 60, 128], 3) : flat([90, 85, 75, 128]), false]; }
  };
  const [[barkA, s1], [barkN, s2], [floorA, s3], [floorN, s4]] = await Promise.all([
    get(BARK.files.a, false), get(BARK.files.n, false), get(FLOOR_LAYERS.files.a, true), get(FLOOR_LAYERS.files.n, true)]);
  const mk = (levels) => {
    const t = new THREE.DataTexture(levels[0].data, levels[0].width, levels[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.mipmaps = levels.map((l) => ({ data: l.data, width: l.width, height: l.height }));
    t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
    own.push(t); return t;
  };
  return { barkA, barkN, floorA, floorN, leafA: mk(atlas.colour), leafN: mk(atlas.normal), scanned: s1 && s2 && s3 && s4, own, loadKTX2 };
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
 *   extent?: 'forest' | 'patch', understory?: boolean, areaLook?: boolean, farFloor?: boolean, paths?: boolean }} [opts]
 * `areaLook` (on by default since build-out round 2: filmed in F69-look, F71-look and F99-look and taken everywhere the
 * forest stands, the game's own stream included): each crown its own green (CROWN_TINT). Off, the forest draws as before.
 * `farFloor` (default off): the far floor (./floor.js buildFarFloor), the shade under the whole canopy; on in the lenses
 * that judged it (F69, F71, F99 and their -look twins, F70-rays), off elsewhere (stains at the forest's open edge, F73-look).
 * `paths` (build-out round 2, default on, `extent: 'forest'` only): the ways up as trodden earth and stone (./paths.js),
 * the grey decks under them, the landing fields' discs and the falls' slabs folded away (`blockout` given).
 * `deck` (build-out round 2 fix round, default on, `extent: 'forest'` only): the trade deck seen from over it, as cloud
 * (./deck.js); every material here takes the ground's deck cap (capDeck), so the deck is never a colour on the slope.
 */
// near 26 / far 34 (step 2 of the floor dressing: 28 / 36 at 0bbc4059, where F96's laurels cost 3.4 ms, over their 3.2 ms
// line) (32 / 40 at 5f1f8996, where F96's laurels cost 3.6 ms, on their 3.6 ms bar; 40 / 48 at a726973c):
// past 30 m the bank's fog takes most of a tree, and the impostor is far cheaper
export async function buildLaurelPatch(ctx, { blockout = null, near = 26, far = 34, parent = null, extent = 'forest', understory = true, areaLook = true, farFloor: withFarFloor = false, paths: withPaths = true, deck: withDeck = true } = {}) {
  const t0 = performance.now();
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  // (area I, EN1) the laurel's arrays, the leaf atlas and both bakes in a worker (the same code in the thread where none starts)
  // (a build cancelled at a slice, src/world/regions.js, frees the scanned textures it loaded; nothing else is shared yet)
  let ownTex = null;
  const slice = async (tag) => {
    if (typeof ctx.slice !== 'function') return;
    try { await ctx.slice(`forest-${tag}`); } catch (e) { for (const t of ownTex ?? []) t.dispose(); throw e; }
  };
  const hList0 = extent !== 'patch' ? FOREST.trees.map((t, i) => ({ ...t, index: i })).filter((t) => t.species === 'heather') : [];
  const heatherPre = hList0.length ? prebakeHeather(HEATHER_PREBAKE) : null;
  const placesPre = understory ? prebakeUnderstory() : null;
  const tb = performance.now();
  const { geo, atlas, bake: b } = await prebakeLaurel(LAUREL_PREBAKE);
  const bakeMs = Math.round(performance.now() - tb);
  await slice('prebake');
  const tex = await loadForestTextures(atlas);
  ownTex = tex.own;
  await slice('textures');
  const wood = laurelPart(geo, 'wood'), leaves = laurelPart(geo, 'leaves');
  const textures = makeAtlasTextures({ albedo: b.albedo, normal: b.normal, format: 'rgba8', srgb: true });
  const list = patchTrees();
  const laurels = extent === 'patch' ? list : FOREST.trees.map((t, i) => ({ ...t, index: i })).filter((t) => t.species === 'laurel');
  // each root sits on the lowest ground under its foot (0.95 m round, the foot's whole reach), so on a slope the foot's flare meets the ground on
  // the low side too and the uphill side is buried (at 629977f6 the low side stood out of the slope as a pale block)
  const footGround = (x, z, r) => {
    let lo = ground(x, z);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; lo = Math.min(lo, ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
    return Math.max(lo, ground(x, z) - 0.6);
  };
  const trees = laurels.map((t) => drawnTree(t, footGround(t.x, t.z, 0.95 * t.height / geo.height) - 0.12, t.height / geo.height, ground, DRAW_VARY.laurel));
  // the wood is the forest's own draw (opaque, no discard); the leaf cards a part with the same trees (alpha cut)
  const forest = new ImpostorForest({ geo: wood, bake: { n: b.n, centre: b.centre, radius: b.radius, pad: b.pad }, textures, trees, near, far,
    parts: [{ name: 'laurel-leaves', geo: leaves, attributes: { aUv: { array: leaves.uv, size: 2 } } }],
    // (wave 2 look, forest cost) the view draws only the mesh trees it sees (until now every near tree within 20 m
    // of the view was drawn, its vertices all shaded, in F96 about three of every four of them off-screen); the shadow
    // copy below still takes every near tree the sun's shadow can reach the view from (forest.casters)
    meshMargin: 0.5 });
  forest.solid.name = 'laurel-near'; forest.band.name = 'laurel-band'; forest.impostors.name = 'laurel-far';
  forest.group.name = 'laurel-patch';
  for (const im of [forest.solid, forest.band]) im.geometry.setAttribute('aUv', new THREE.BufferAttribute(wood.uv, 2));
  addBark(forest.solid.material, 'cal-laurel-wood-4', tex);
  addBark(forest.band.material, 'cal-laurel-wood-band-4', tex, forest.band.material.onBeforeCompile);
  const lp = forest.parts[0];
  lp.solid.material.dispose(); lp.band.material.dispose();
  lp.solid.material = leafMaterial(tex, false, areaLook ? 'cal-laurel-leaves-4' : 'cal-laurel-leaves-3', areaLook);
  lp.band.material = leafMaterial(tex, true, areaLook ? 'cal-laurel-leaves-band-4' : 'cal-laurel-leaves-band-3', areaLook);
  // (build-out round 3, CL10) the leaves' depth first, then the lit leaves shaded once a pixel (leafDepthPass)
  const leafDepth = [leafDepthPass(lp.solid, tex, false), leafDepthPass(lp.band, tex, true)];
  forest.group.add(...leafDepth);
  // A ray (three's Raycaster: the frame subject check, any pick) meets a leaf card only where the card draws a leaf
  // (atlas alpha >= 0.5, as the shader cuts it). Without this a ray through the gaps between leaves stopped on the
  // card's empty corners, so trunks behind a crown counted as hidden when the frame shows them.
  for (const im of [lp.solid, lp.band]) {
    im.geometry.setAttribute('uv', im.geometry.getAttribute('aUv'));
    im.raycast = function (raycaster, intersects) {
      const hits = [];
      THREE.InstancedMesh.prototype.raycast.call(this, raycaster, hits);
      for (const h of hits) if (!h.uv || atlasSample(atlas, h.uv.x, h.uv.y)[3] >= 0.5) intersects.push(h);
    };
  }
  addImpostorGloss(forest.impostors.material, areaLook ? 'cal-laurel-far-5' : 'cal-laurel-far-4', forest.impostors.material.onBeforeCompile, true, areaLook);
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
  // it is never seen, so a ray (the frame subject check, any pick) passes through it (eye round, Dec 6: it hid parts of
  // the trunks F70 counts, though nothing of it is drawn)
  shadow.raycast = () => {};
  shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // in the main view it draws nothing (0 instances: three makes no draw call); in the shadow map, every near tree
  let kept = 0;
  shadow.onBeforeRender = () => { kept = shadow.count; shadow.count = 0; };
  shadow.onAfterRender = () => { shadow.count = kept; };
  forest.group.add(shadow);
  await slice('laurels');

  // the tree heathers of the data (over 175 m): the finished tree heather, near as mesh (it casts), far as its impostor
  let heathers = null, hTextures = null, hList = [];
  if (extent !== 'patch') {
    hList = hList0;
    if (hList.length) {
      const { geo: hg, bake: hb } = await heatherPre;
      hTextures = makeAtlasTextures({ albedo: hb.albedo, normal: hb.normal, format: 'rgba8', srgb: true });
      heathers = new ImpostorForest({ geo: hg, bake: { n: hb.n, centre: hb.centre, radius: hb.radius, pad: hb.pad }, textures: hTextures,
        trees: hList.map((t) => drawnTree(t, ground(t.x, t.z) - 0.15, t.height / hg.height, ground, DRAW_VARY.heather)), near, far });
      heathers.solid.name = 'heather-near'; heathers.band.name = 'heather-band'; heathers.impostors.name = 'heather-far';
      // (build-out round 3) the tree heathers' plumes as needles, not smooth lumps (NEEDLES.tree)
      for (const [im, key] of [[heathers.solid, 'cal-heather-tree-1'], [heathers.band, 'cal-heather-tree-band-1']]) {
        const prior = im.material.onBeforeCompile;
        im.material.onBeforeCompile = function (s, r) { prior?.call(this, s, r); heatherNeedles(s, NEEDLES.tree); };
        im.material.customProgramCacheKey = () => key;
        im.material.needsUpdate = true;
      }
      heathers.group.name = 'heather-trees';
      forest.group.add(heathers.group);
    }
  }
  await slice('heathers');
  // the understory near the lens: shrubs to 70 m (1.8 m tall: at 2.6 m one shrub 11 m off hid two trunks whole in F70), ferns to 45 m
  const under = [];
  const underGroup = new THREE.Group();
  underGroup.name = 'cloudline-understory';
  if (understory) {
    const P = await placesPre;
    const pick = (list0) => (extent === 'patch' ? list0.filter((t) => Math.hypot(t.x - PATCH.x, t.z - PATCH.z) < PATCH.r + 12) : list0);
    await slice('understory-places');
    under.push(nearInstanced(heatherGeometry({ seed: 5, height: 1.8 }), understoryMaterial('heather'), pick(P.heather), 55, ground, 'understory-heather'));
    await slice('understory-heather');
    // (eye round, Dec 7) to 55 m (70): eight times as many shrubs now grow in the gaps, and past 50 m the fog has them
    // (floor dressing) two fern shapes, so neighbours in a clump differ, to 38 m (45 m held twice as many ferns now
    // that they grow in clumps; past 35 m the fog has them); the low herbs to 26 m
    const fernsA = pick(P.ferns).filter((_, i) => i % 2 === 0), fernsB = pick(P.ferns).filter((_, i) => i % 2 === 1);
    under.push(nearInstanced(fernGeometry({ seed: 3 }), understoryMaterial('fern'), fernsA, 38, ground, 'understory-fern'));
    await slice('understory-fern');
    under.push(nearInstanced(fernGeometry({ seed: 8 }), understoryMaterial('fern'), fernsB, 38, ground, 'understory-fern-b'));
    await slice('understory-fern-b');
    under.push(nearInstanced(herbGeometry({ seed: 4 }), understoryMaterial('herb'), pick(P.herbs), 26, ground, 'understory-herb'));
    // its own scene child (step 2), so the frame-cost tools report the trees and the plants under them apart
    for (const u of under) underGroup.add(u.mesh);
  }
  // the forest floor under the crowns near the lens (./floor.js): fallen leaves, dark soil and moss, not the bare slope
  // (its own child of the scene, so the frame-cost tools report it apart from the trees)
  await slice('understory');
  const floor = understory ? buildForestFloor(ctx, tex) : null;
  await slice('floor');
  // (area A look, F69/F71) and past it, the shade under the whole canopy (./floor.js buildFarFloor)
  // (build-out round 2) asked for on its own: over the open ground at the forest's edge by the Harp (F73-look at 23ba6d67)
  // its dark shade read as soft stains on the grass, so it stays in the lenses that judged it (F69, F71, F99 and -look)
  const farFloor = withFarFloor && extent !== 'patch' ? buildFarFloor(ctx) : null;
  await slice('far-floor');
  // the floor's dressing (./dressing-mesh.js): scanned rocks, roots, fallen wood and moss cushions (its own scene child)
  const dressing = understory ? await buildDressing(ctx, tex, { shared: SHARED_GLSL, bark: BARK_LOOK, floorMoss: FLOOR_LOOK.moss }, { loadKTX2: tex.loadKTX2, ridges: geo.footRidges }) : null;

  await slice('dressing');
  // (build-out round 2, the director's change 9) the ways up as trodden earth and stone (./paths.js), not white decks,
  // and the grey stand-ins under them (the decks, the landing fields' discs, the falls' slabs) folded away
  const paths = withPaths && extent !== 'patch' ? buildCloudlinePaths(ctx, tex) : null;
  const greyFold = paths && blockout ? foldCloudlineGrey(blockout) : null;
  await slice('paths');
  // (build-out round 2 fix round, the blind judge's fix 3) the trade deck seen from over it, as cloud (./deck.js)
  const deck = withDeck && extent !== 'patch' ? buildCloudDeck(ctx) : null;
  // (area I, EN4: tools/perf/forest-window-probe.mjs) the near floor (8 m step) and the dressing's wood (8 m step) both
  // rebuild a window on the CPU and crossed their steps on the same frame, so one frame carried both; the floor now
  // looks on odd frames only, so a step's two rebuilds land on two frames
  let tick = 0;
  const update = () => {
    if (!ctx.camera) return;
    tick++;
    const st = forest.update(ctx.camera);
    leafDepth[0].count = lp.solid.count; leafDepth[1].count = lp.band.count;
    shadow.instanceMatrix.array.set(forest.casters.subarray(0, st.casters * 16), 0);
    shadow.count = st.casters;
    shadow.instanceMatrix.needsUpdate = true;
    heathers?.update(ctx.camera);
    for (const u of under) u.update(ctx.camera.position);
    if (tick & 1) floor?.update(ctx.camera.position);
    dressing?.update(ctx.camera.position);
    deck?.update(ctx.camera);
  };
  // (area I, EN1) the first fills of the CPU windows (the near floor, then the dressing's wood and rocks in update()
  // below) on frames of their own
  floor?.update(ctx.camera?.position ?? { x: Infinity, z: Infinity });
  await slice('floor-window');
  dressing?.update(ctx.camera?.position);
  await slice('dressing-window');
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
  const materials = [forest.solid.material, forest.band.material, forest.impostors.material, lp.solid.material, lp.band.material, ...under.map((u) => u.mesh.material)];
  if (heathers) materials.push(heathers.solid.material, heathers.band.material, heathers.impostors.material);
  if (floor) materials.push(floor.material);
  if (farFloor) materials.push(farFloor.material);
  if (dressing) materials.push(...dressing.materials);
  if (paths) materials.push(paths.material);
  if (deck) materials.push(deck.material);
  for (const m of materials) { capDeck(m); ctx.environment?.registerMaterial?.(m); }
  (parent || ctx.scene)?.add(forest.group);
  if (floor) (parent || ctx.scene)?.add(floor.mesh);
  if (farFloor) (parent || ctx.scene)?.add(farFloor.mesh);
  if (dressing) (parent || ctx.scene)?.add(dressing.group);
  if (paths) (parent || ctx.scene)?.add(paths.mesh);
  if (deck) (parent || ctx.scene)?.add(deck.mesh);
  if (under.length) (parent || ctx.scene)?.add(underGroup);
  const stats = {
    trees: trees.length, heathers: hList.length, triangles: geo.tris, woodTriangles: wood.tris, leafCards: geo.cards, lowTriangles: geo.low.tris, bakeMs, buildMs: Math.round(performance.now() - t0),
    scanned: tex.scanned,
    atlasBytes: textures.bytes.albedo + textures.bytes.normal + (hTextures ? hTextures.bytes.albedo + hTextures.bytes.normal : 0),
    greyHidden: grey ? laurels.length + hList.length : 0, understory: under.map((u) => `${u.mesh.name} ${u.mesh.count}`), floor: !!floor, farFloorTriangles: farFloor ? farFloor.triangles : 0,
    dressing: dressing ? { ...dressing.stats } : null,
    paths: paths ? { ...paths.stats, folded: greyFold?.folded ?? null } : null,
    deckTriangles: deck ? deck.triangles : 0,
  };
  return {
    group: forest.group, forest, heathers, shadow, trees: list, stats, update,
    dispose() {
      forest.group.removeFromParent();
      underGroup.removeFromParent();
      if (ctx.game?.systems) { const i = ctx.game.systems.indexOf(system); if (i >= 0) ctx.game.systems.splice(i, 1); }
      for (const u of undo.reverse()) u();
      forest.dispose(); lowGeo.dispose(); lowMat.dispose(); shadow.dispose();
      for (const d of leafDepth) { d.material.dispose(); d.dispose(); }
      textures.albedo.dispose(); textures.normal.dispose();
      for (const t of tex.own) t.dispose();
      if (heathers) { heathers.dispose(); hTextures.albedo.dispose(); hTextures.normal.dispose(); }
      for (const u of under) u.dispose();
      floor?.dispose();
      farFloor?.dispose();
      dressing?.dispose();
      paths?.dispose();
      deck?.dispose();
      greyFold?.undo();
    },
  };
}
