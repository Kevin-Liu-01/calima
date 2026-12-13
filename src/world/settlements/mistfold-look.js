import * as THREE from 'three';
import { dequantiseRoot } from '../../core/assets.js';
import { HUTS, NETS, GOAT_FOLD, BRAZIER, CISTERN, COUNTER } from '../blockout/places.js';
import { buildBrazier } from './brazier.js';
import { CISTERN as CISTERN_SPOT, offsetOn } from './brazier-spots.js';
import { HARP_FRAME, HARP_CABLES, WINCHES, LEVER, leverAngle, winchNow } from '../sites/fogharp-layout.js';
import { installMistfoldPlay } from './mistfold-play.js';
import { MISTFOLD_LOOK } from './mistfold-files.js';
import { HUT_LOOKS, TOWN_ORIGIN, hutYaw } from './mistfold-huts.js';
import { MISTFOLD_PATHS, PATH_HALF_M } from './mistfold-paths.js';
import { BASKETS, cableAt, carAt, basketClock } from './mistfold-baskets.js';
import { buildBarrancoMist } from './mistfold-mist.js';
import { buildMistfoldSkin } from './mistfold-skin.js';
import { buildHearths } from '../weather/hearths.js';

export { hutYaw };

/**
 * MISTFOLD'S LOOK, the first finished pieces (Milestone 4 wave 2 "look", settlements; M4-BRIEFS §3.4 "one hut before
 * twelve", §5 MF1, MF2, MF10, MF11). Not part of the game for players yet: the Cloudline stays `built: false`. It is
 * built only by the wave 2 look frames (tools/frames/stagings/m4-look.mjs), beside the grey blockout, and fetches its
 * two files then (./mistfold-files.js: nothing of it is in the first load).
 *
 *   const L = await buildMistfoldLook(ctx, { huts: 'all', town: true, harp: true })  ->  { group, hut, huts, harp, stats, dispose() }
 *   hideGreyUnder(blockout, { huts: [...ids], harp: true, nets: true, fold: true })    the grey shapes the finished ones replace
 *
 * THE TWELVE HUTS: each is the kit's body plus one of its three roofs, seated at its floor, turned and sized by
 * ./mistfold-huts.js (HUT_LOOKS); a Group named `mistfold-hut-<id>` holds its two meshes. The geometry is shared: twelve
 * huts cost one body and three roofs of memory. The town piece (town.glb, one mesh) holds what is built on the real
 * ground at each place: the walls' foundations down into the slope, the door steps, the things by the doors, the four
 * net frames and the goat fold.
 *
 * THE KIT (tools/build/recipes/settlements/mistfold/{hut,harp}.mjs): the Saltrow kit's one-material language. Albedo is
 * the vertex colour, roughness and metalness the shared palette texel. Each vertex also carries its KIND (the `_bone`
 * byte: stone, sod, earth, timber, felt, rope, bronze, enamel, dark, cable, water, ink, net, flag) and its height over its piece's
 * floor (uv.y * 40 - 4). This file's shader adds the finish from those, in world space, so twelve huts at twelve turns
 * all get it the right way round:
 *   stone   grain at two scales, pale grey-green lichen crusts, moss on the tops and the NORTH faces (engine z is minus
 *           north, so a north face has a world normal with z < 0), darker damp over the first 0.7 m;
 *   sod     grass grain at 21 and 55 per metre (the sod is rough, 0.95);
 *   timber  grain along the member, silvered on its upper faces;
 *   felt    a fine fuzz;
 *   bronze  weathered: verdigris (green, dull, rough) where rain runs and on the tops, bare bronze elsewhere;
 *   cable   bronze plus the wire rope's lay, three strands drawn from the normal's angle and the height;
 *   enamel  the white of the graduations, streaked a little;
 *   flag    a flat stone set in a path or before a door: dusty, worn smooth, no moss;
 *   net     the fog net's fine mesh, cut out of its cloth near the lens (a solid, darker cloth far off).
 * Nothing is emissive.
 *
 * DRAWS: each hut TWO meshes (body, roof), the town ONE, the Harp TWO (its frame and its cables: MF10 asks the cables in
 * <= 2 draws); one material for all. Each casts and takes shadows.
 *
 * MEMORY (MF11, <= 13 MB resident for the kit and the Harp): the files are quantised, the loader expands them to floats,
 * and prepare() packs them back (normals 16-bit, colours 8-bit as the file has them, uv 16-bit, the kind a byte), about
 * 26 bytes a vertex instead of 48. stats.residentBytes counts every geometry's arrays once, and the palette texture.
 */

const KIND = Object.freeze({ stone: 1, sod: 2, earth: 3, timber: 4, felt: 5, rope: 6, bronze: 7, enamel: 8, dark: 9, cable: 10, water: 11, ink: 12, net: 13, flag: 14, cobble: 15, blade: 16, comb: 17 });
/**
 * (M4 build-out fix round) THE HARP'S COMB: its wires are 0.06 m thick (the recipe's COMB_R), about one pixel at F73's
 * 58 m and under one further off, where a thin triangle breaks into dotted dashes that crawl as the lens moves. The
 * kit's vertex program pushes each comb wire out along its own normal so it is never under COMB_MIN_PX on screen, and
 * hands the fragment its true cover (true radius over drawn radius); the fragment keeps that share of its pixels by a
 * fixed screen pattern. Far off the comb is an even, faint veil of strings; near, the wires are their true size.
 * CAL_VIEW_H is the height in pixels of the target the kit is drawn into (set by the Harp's cables before each draw).
 */
const COMB_R = 0.03, COMB_MIN_PX = 0.6;
const CAL_VIEW_H = { value: 1080 };
const _calSize = new THREE.Vector2();
const H_OFFSET = 4, H_RANGE = 40;
/** The Harp's GLB is built about the west footing at its ground (the recipe's HARP_ORIGIN). */
const HARP_ORIGIN = Object.freeze({ x: HARP_FRAME.west.x, y: HARP_FRAME.west.y, z: HARP_FRAME.west.z });

/** Pack a float array of values in [lo, hi] into a normalized integer array (Int16 for [-1, 1], Uint16 / Uint8 for [0, 1]). */
function pack(attr, Arr, max) {
  const src = attr.array, out = new Arr(src.length);
  for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.min(1, Math.max(Arr === Int16Array ? -1 : 0, src[i])) * max);
  return new THREE.BufferAttribute(out, attr.itemSize, true);
}

function prepare(geo) {
  if (geo.userData.calPrepared) return geo;
  const n = geo.attributes.position.count;
  const kind = new Uint8Array(n);
  const lab = geo.userData.r5Labels || (geo.attributes._bone ? Uint8Array.from({ length: n }, (_, i) => geo.attributes._bone.getX(i)) : null);
  if (lab) for (let i = 0; i < n; i++) kind[i] = lab[i];
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  if (geo.attributes._bone) geo.deleteAttribute('_bone');
  // pack the attributes the loader expanded to floats (positions stay float: they were moved by bake())
  const A = geo.attributes;
  if (A.normal && A.normal.array instanceof Float32Array) geo.setAttribute('normal', pack(A.normal, Int16Array, 32767));
  if (A.color && A.color.array instanceof Float32Array) geo.setAttribute('color', pack(A.color, Uint8Array, 255));
  if (A.uv && A.uv.array instanceof Float32Array) geo.setAttribute('uv', pack(A.uv, Uint16Array, 65535));
  geo.computeBoundingSphere();
  geo.userData.calPrepared = true;
  return geo;
}

/** The bytes a geometry keeps (every attribute's array and the index). */
const geoBytes = (g) => Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0) + (g.index ? g.index.array.byteLength : 0);

/** The kit's material: the GLB's own (palette roughness/metalness, vertex colour) with the finish above. */
function kitMaterial(src) {
  const m = src || new THREE.MeshStandardMaterial();
  m.vertexColors = true;
  m.side = THREE.FrontSide;
  m.name = 'CAL.mistfold-kit';
  m.customProgramCacheKey = () => 'CAL.mistfold-kit.5';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uCalViewH = CAL_VIEW_H;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind;\nvarying float vKind;\nvarying vec3 vCalW;\nvarying vec3 vCalN;\nvarying float vCalH;\nvarying float vCalCov;\nuniform float uCalViewH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vKind = aKind;
vCalCov = 1.0;
if (floor(aKind + 0.5) == ${KIND.comb}.0) {
  // metres per pixel at this vertex: the wire is drawn at least ${COMB_MIN_PX} px wide, and keeps its true cover
  float calDist = max(-(modelViewMatrix * vec4(transformed, 1.0)).z, 0.01);
  float calMpp = 2.0 * calDist / (projectionMatrix[1][1] * uCalViewH);
  float calRd = max(${COMB_R.toFixed(3)}, ${COMB_MIN_PX.toFixed(2)} * calMpp);
  transformed += normalize(objectNormal) * (calRd - ${COMB_R.toFixed(3)});
  vCalCov = ${COMB_R.toFixed(3)} / calRd;
}
vCalW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vCalN = normalize(mat3(modelMatrix) * objectNormal);
vCalH = uv.y * ${H_RANGE.toFixed(1)} - ${H_OFFSET.toFixed(1)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vKind;
varying vec3 vCalW;
varying vec3 vCalN;
varying float vCalH;
varying float vCalCov;
float calH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float calN3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(calH3(i), calH3(i + vec3(1, 0, 0)), f.x), mix(calH3(i + vec3(0, 1, 0)), calH3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(calH3(i + vec3(0, 0, 1)), calH3(i + vec3(1, 0, 1)), f.x), mix(calH3(i + vec3(0, 1, 1)), calH3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float calK = floor(vKind + 0.5);
vec3 calNw = normalize(vCalN);
float calG1 = calN3(vCalW * 6.0), calG2 = calN3(vCalW * 21.0), calG3 = calN3(vCalW * 1.3 + 5.0);
float calPat = 0.0;
float calRelief = 0.0;
if (calK == ${KIND.comb}.0) {
  // the comb wire keeps its true cover of the pixels it is drawn over (a fixed screen pattern, so it does not crawl)
  float calIgnC = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  if (calIgnC > vCalCov) discard;
  calK = ${KIND.cable}.0;
}
if (calK == ${KIND.stone}.0) {
  diffuseColor.rgb *= 0.80 + 0.32 * calG1 + 0.14 * (calG2 - 0.5);
  float calLich = smoothstep(0.60, 0.74, calN3(vCalW * 2.7 + 7.0)) * (0.5 + 0.5 * calG2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.32, 0.24), calLich * 0.55);
  float calNorth = clamp(-calNw.z, 0.0, 1.0), calUp = clamp(calNw.y, 0.0, 1.0);
  float calMoss = smoothstep(0.42, 0.85, calNorth * 0.7 + calUp * 0.55 + (calG3 - 0.5) * 0.9 + (1.0 - smoothstep(0.0, 1.2, vCalH)) * 0.25);
  calMoss *= smoothstep(0.35, 0.6, calN3(vCalW * 4.3 + 3.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.12, 0.035) * (0.7 + 0.6 * calG2), calMoss * 0.9);
  diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.3, 0.7, vCalH));
} else if (calK == ${KIND.cobble}.0) {
  // a roof's weight stone: wet grey basalt, its grain, no dust and no lichen (its moss is in its vertex colour)
  diffuseColor.rgb *= 0.82 + 0.28 * calG1 + 0.12 * (calG2 - 0.5);
} else if (calK == ${KIND.sod}.0 || calK == ${KIND.blade}.0) {
  diffuseColor.rgb *= 0.78 + 0.34 * calG2 + 0.22 * (calN3(vCalW * 55.0) - 0.5);
  // (R-M4-18) grass in clumps: a relief of tussocks 15-40 cm across, so the turf catches the light in tufts
  calRelief = 0.03 * calN3(vCalW * 4.5 + 2.0) + 0.012 * calG2 + 0.004 * calN3(vCalW * 55.0);
} else if (calK == ${KIND.flag}.0) {
  // a trodden flag stone (path, door): worn smooth, dust in its low spots, no moss on top
  diffuseColor.rgb *= 0.88 + 0.24 * calG1 + 0.1 * (calG2 - 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.23, 0.17), 0.3 * smoothstep(0.4, 0.75, calN3(vCalW * 3.1 + 9.0)));
} else if (calK == ${KIND.earth}.0) {
  diffuseColor.rgb *= 0.8 + 0.4 * calG2;
} else if (calK == ${KIND.timber}.0) {
  diffuseColor.rgb *= 0.82 + 0.3 * calN3(vCalW * vec3(4.0, 30.0, 4.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.27), clamp(calNw.y, 0.0, 1.0) * 0.35);
} else if (calK == ${KIND.felt}.0) {
  diffuseColor.rgb *= 0.9 + 0.2 * calN3(vCalW * 70.0) + 0.1 * (calG2 - 0.5);
} else if (calK == ${KIND.bronze}.0 || calK == ${KIND.cable}.0) {
  calPat = smoothstep(0.45, 0.85, calN3(vCalW * vec3(1.6, 0.35, 1.6)) * 0.8 + clamp(calNw.y, 0.0, 1.0) * 0.45);
  if (calK == ${KIND.cable}.0) diffuseColor.rgb *= 0.74 + 0.26 * smoothstep(-0.5, 0.5, sin(atan(calNw.z, calNw.x) * 3.0 + vCalW.y * 12.566));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.30, 0.22) * (0.8 + 0.4 * calG2), calPat * 0.75);
} else if (calK == ${KIND.net}.0) {
  // the fog net: a fine knitted mesh (3.5 cm) cut out of the cloth, a knot at every crossing. (Eye round, Dec 6: the
  // x, y and z plane lines all at once beat against each other on a cloth set at an angle, a shimmering diagonal like a
  // window screen; and far off the uncut cloth was a blank cream sheet.) Now only two sets of lines: across the
  // cloth (the world's x or z, whichever runs along it) and up it; each thread a little uneven. Where a cell is
  // under about 3.5 px, the net is not cut by its lines (they would shimmer) but by a fixed screen pattern keeping
  // a third of it, darker: a see-through grey haze, as a fine net looks from a few paces off.
  float calAlong = abs(calNw.x) > abs(calNw.z) ? vCalW.z : vCalW.x;
  vec2 calQ = vec2(calAlong, vCalW.y) / 0.035;
  vec2 calCell = floor(calQ);
  vec2 calF = abs(fract(calQ + 0.08 * (vec2(calH3(vec3(calCell.y, 1.0, 3.0)), calH3(vec3(calCell.x, 7.0, 5.0))) - 0.5)) - 0.5);
  float calLine = max(smoothstep(0.37, 0.46, calF.x), smoothstep(0.38, 0.46, calF.y));
  float calKnot = smoothstep(0.33, 0.42, min(calF.x, calF.y));
  float calPx = length(fwidth(vCalW)) / 0.035;
  float calFar = smoothstep(0.25, 0.32, calPx);
  if (calFar < 0.5) {
    if (calLine < 0.5) discard;
    diffuseColor.rgb *= 1.0 - 0.35 * calKnot;
  } else {
    // a third of it kept a few paces off; further off, where a whole cell is well under a pixel, more of it (from
    // across the ravine a net reads as a grey panel, as it should)
    float calIgn = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (calIgn > mix(0.34, 0.85, smoothstep(1.0, 3.0, calPx))) discard;
    diffuseColor.rgb *= 0.55;
  }
} else if (calK == ${KIND.enamel}.0) {
  diffuseColor.rgb *= (0.93 + 0.07 * calG2) * (1.0 - 0.16 * smoothstep(0.55, 0.85, calN3(vCalW * vec3(8.0, 0.6, 8.0))));
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the turf's tussocks as a bump, in metres (Mikkelsen's surface gradient); 0 on every other kind
  vec3 calDx = dFdx(-vViewPosition), calDy = dFdy(-vViewPosition);
  vec3 calR1 = cross(calDy, normal), calR2 = cross(normal, calDx);
  float calDet = dot(calDx, calR1);
  normal = normalize(abs(calDet) * normal - sign(calDet) * (dFdx(calRelief) * calR1 + dFdy(calRelief) * calR2));
}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (calPat > 0.0) { metalnessFactor = mix(metalnessFactor, 0.1, calPat); roughnessFactor = mix(roughnessFactor, 0.78, calPat); }
if (calK == ${KIND.sod}.0 || calK == ${KIND.blade}.0 || calK == ${KIND.felt}.0) roughnessFactor = max(roughnessFactor, 0.95);`);
  };
  m.needsUpdate = true;
  return m;
}

/**
 * The kit's shadow material: the kit's depth, less its grass blades (kind blade). At a low sun every blade's shadow fell
 * on the turf behind it and drew the top half of each roof dark, a hard line round the roof (eye round, Dec 6: F77's
 * "yellow lower band and a dark top" at sunset). The blades still take shadow; they only do not cast it.
 */
function kitDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.name = 'CAL.mistfold-kit-depth';
  m.customProgramCacheKey = () => 'CAL.mistfold-kit-depth.2';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind;\nvarying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vKind;')
      // (fix round, Dec 6: a fog net's cloth cast a solid dark sheet over the goat fold, F72-fold; a 3.5 cm mesh of fine
      // cord lets nearly all the light through) the nets cast no shadow either
      .replace('void main() {', `void main() {\n  float calKd = floor(vKind + 0.5);\n  if (calKd == ${KIND.blade}.0 || calKd == ${KIND.net}.0) discard;`);
  };
  return m;
}

/** Beyond this distance (m) a hut is drawn as the far hut (hut.glb's hut-far-* meshes). */
export const FAR_HUT_M = 40;

/** The smoke hole's height over a hut's floor at size 1 (the hut kit's wall 2.4 m and roof 2.2 m, less the collar's 0.12). */
const SMOKE_Y = 4.48;
/** The trade wind blows toward the south-west (engine (-0.71, 0.71), as the ground's drifts). */
const WIND = Object.freeze({ x: -0.71, z: 0.71 });

/**
 * SMOKE from the huts' smoke holes (eye round, Dec 6: "nothing shows people live there: no smoke"). Each lived-in hut
 * sends up a thin stream of soft puffs that rise about 6 m, widen and lean off with the trade wind, fading as they go.
 * One draw for the whole town: every puff is a quad turned to the lens in the vertex shader, its rise and spread worked
 * out from the time and its own seed, so nothing is moved on the CPU. Unlit, pale grey, never brighter than the sky.
 */
function buildSmoke(huts, { puffs = 8 } = {}) {
  const n = huts.length * puffs;
  const pos = new Float32Array(n * 4 * 3), corner = new Float32Array(n * 4 * 2), seed = new Float32Array(n * 4);
  const idx = [];
  let q = 0;
  huts.forEach((h, k) => {
    for (let i = 0; i < puffs; i++, q++) {
      const s = (i + 0.37 * ((k * 7) % 5) / 5) / puffs;
      for (let c = 0; c < 4; c++) {
        const v = q * 4 + c;
        pos[v * 3] = h.x; pos[v * 3 + 1] = h.y + SMOKE_Y * h.s; pos[v * 3 + 2] = h.z;
        corner[v * 2] = c === 1 || c === 2 ? 1 : -1; corner[v * 2 + 1] = c >= 2 ? 1 : -1;
        seed[v] = s + k * 0.131;
      }
      idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setIndex(idx);
  const uTime = { value: 0 };
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.61, 0.6), transparent: true, depthWrite: false, fog: true });
  m.name = 'CAL.mistfold-smoke';
  m.customProgramCacheKey = () => 'CAL.mistfold-smoke.1';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uSmokeT = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aCorner;
attribute float aSeed;
uniform float uSmokeT;
varying vec2 vSmokeUv;
varying float vSmokeA;`)
      .replace('#include <project_vertex>', `
float ph = fract(uSmokeT * 0.05 + aSeed);
vec3 sc = transformed + vec3(${WIND.x.toFixed(2)}, 0.0, ${WIND.z.toFixed(2)}) * (ph * ph * 4.5) + vec3(0.0, ph * 6.0, 0.0);
sc.x += 0.25 * sin(aSeed * 31.0 + ph * 6.0); sc.z += 0.25 * cos(aSeed * 17.0 + ph * 5.0);
vec4 mvPosition = modelViewMatrix * vec4(sc, 1.0);
float size = mix(0.25, 1.9, sqrt(ph));
mvPosition.xy += aCorner * size;
gl_Position = projectionMatrix * mvPosition;
vSmokeUv = aCorner;
vSmokeA = smoothstep(0.0, 0.1, ph) * pow(1.0 - ph, 1.7) * 0.34;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSmokeUv;\nvarying float vSmokeA;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
float sr = length(vSmokeUv);
float sw = 0.5 + 0.5 * sin(vSmokeUv.x * 4.1 + vSmokeA * 40.0) * sin(vSmokeUv.y * 3.3 - vSmokeA * 23.0);
diffuseColor.a *= vSmokeA * smoothstep(1.0, 0.15, sr) * (0.7 + 0.3 * sw);
if (diffuseColor.a < 0.004) discard;`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'mistfold-smoke';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => { uTime.value = performance.now() / 1000; };
  return { mesh, dispose() { g.dispose(); m.dispose(); } };
}

/**
 * THE BASKETS MOVE (M4 build-out, behaviour; the brief's section 5, MF5): one car per basket, the car mesh of town.glb
 * shared, each hung from its trolley on its cable. Each frame a car is placed by the baskets seam's own clock law
 * (./mistfold-baskets.js carAt: a running basket shuttles end to end at 2.5 m/s with a wait at each end, a stranded one
 * hangs where its record says) and swings under its trolley as a pendulum (pitch along the cable, roll in the wind).
 * The clock is live (the page's time) unless a frame pins it: `out.setBasketClock(t)` (s), `null` back to live, so a
 * frozen frame draws the same car in the same place every time (rule 32). 2 draws (one a car).
 */
function buildCars(carSrc, { group, useMat, count, depth, out }) {
  const cars = BASKETS.map((b) => {
    const pivot = new THREE.Group();
    pivot.name = `mistfold-basket-${b.id}`;
    pivot.rotation.set(0, Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z), 0);
    const swing = new THREE.Group();
    const mesh = new THREE.Mesh(carSrc.geometry, useMat(carSrc.material));
    mesh.name = `mistfold-basket-car-${b.id}`;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    count(mesh);
    swing.add(mesh);
    pivot.add(swing);
    group.add(pivot);
    const car = { id: b.id, rec: b, pivot, swing, mesh, now: null, t: -1 };
    // (M4 build-out 4) the cars run on the baskets seam's clock (the game's sim time once the play is installed), so the
    // car she rides is the car drawn
    // (bo4) never culled: placed as it is drawn, a car culled where it last stood was never moved again (the first F75 film
    // drew her riding no car); two cars, one draw each
    mesh.frustumCulled = false;
    mesh.onBeforeRender = () => { if (out.basketClock == null) place(car, basketClock()); };
    return car;
  });
  const place = (car, t) => {
    if (car.t === t) return;
    car.t = t;
    const c = carAt(car.rec, t), p = cableAt(car.rec, c.along);
    car.now = c;
    car.pivot.position.set(p.x, p.y, p.z);
    // carAt's pitch is + toward end b (the pivot's +z); a turn about +x by +th swings the car toward -z
    car.swing.rotation.set(-c.pitch, 0, c.roll);
    car.pivot.updateMatrixWorld(true);
  };
  out.basketClock = null;
  out.setBasketClock = (t) => { out.basketClock = t; if (t != null) for (const c of cars) place(c, t); };
  for (const c of cars) place(c, 0);
  return cars;
}

/** Bake a loaded mesh's own node transform (the quantised GLB's offset and scale) into its geometry, and free it to be
 * placed: three keeps that transform on the node, so setting the mesh's position would drop the offset. */
/**
 * THE WINCH LEVERS MOVE (M4 build-out 4, behaviour; MF3): the Harp's `winch-lever` mesh drawn once a winch, its pivot on
 * the drum's axle (LEVER.axleY over the pad), turned to the winch's heading, and pitched about the axle by the cable's
 * pitch now (fogharp-layout.js leverAngle(winchNow(id).pitch)), placed as it is drawn. 5 draws, one geometry.
 */
function buildLevers(src, { parent, origin, useMat, count, depth }) {
  return WINCHES.map((w) => {
    const pivot = new THREE.Group();
    pivot.name = `mistfold-winch-lever-${w.id}`;
    pivot.position.set(w.x - origin.x, w.y + LEVER.axleY - origin.y, w.z - origin.z);
    pivot.rotation.set(0, w.heading, 0, 'YXZ');
    const mesh = new THREE.Mesh(src.geometry, useMat(src.material));
    mesh.name = `mistfold-lever-${w.id}`;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    count(mesh);
    pivot.add(mesh);
    parent.add(pivot);
    let last = NaN;
    const place = () => {
      const p = winchNow(w.id)?.pitch ?? w.pitch;
      if (p === last) return;
      last = p;
      pivot.rotation.x = leverAngle(p);
      pivot.updateMatrixWorld(true);
    };
    place();
    mesh.onBeforeRender = place;
    return { id: w.id, pivot, mesh, place };
  });
}

function bake(mesh) {
  mesh.updateMatrixWorld(true);
  mesh.geometry.applyMatrix4(mesh.matrixWorld);
  mesh.removeFromParent();
  mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1);
  mesh.updateMatrix();
  return mesh;
}

async function loadKit(L, rel) {
  const gltf = await L.loadAsync(`/${rel}`);
  dequantiseRoot(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  return { gltf, meshes, extras: gltf.parser?.json?.asset?.extras?.r5Mistfold || {} };
}

/**
 * Build the finished huts (each at its own spot, ./mistfold-huts.js), the town piece and the finished Harp.
 * @param {object} ctx       the game's context (scene, assets.loader, environment)
 * @param {{ huts?: 'all' | string[] | null, hut?: string, town?: boolean, harp?: boolean, parent?: THREE.Object3D }} [opts]
 *   `hut: 'hut-1'` (the old one-hut call) is the same as `huts: ['hut-1']`.
 */
export async function buildMistfoldLook(ctx, { huts = null, hut = null, town = true, harp = true, parent = null, brazier = town, skin = town, mist = harp, hearths = town } = {}) {
  const t0 = performance.now();
  const L = ctx.assets?.loader;
  if (!L) throw new Error('mistfold-look: ctx.assets.loader missing');
  const want = huts === 'all' ? HUT_LOOKS.map((h) => h.id) : huts ? [...huts] : hut ? [hut] : [];
  const group = new THREE.Group();
  group.name = 'mistfold-look';
  const stats = { draws: 0, triangles: 0, loadMs: 0, files: [], huts: want.length, residentBytes: 0, geometries: 0 };
  let mat = null;
  const depth = kitDepthMaterial();
  const geos = new Set();
  const useMat = (m) => {
    if (!mat) mat = kitMaterial(m);
    else if (m && m !== mat) m.dispose?.();
    return mat;
  };
  const count = (mesh) => {
    const g = mesh.geometry;
    stats.draws++;
    stats.triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (!geos.has(g)) { geos.add(g); stats.residentBytes += geoBytes(g); }
  };
  const take = (mesh, name) => {
    prepare(mesh.geometry);
    mesh.material = useMat(mesh.material);
    mesh.name = name;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    count(mesh);
    return mesh;
  };
  const out = { group, hut: null, huts: [], harp: null, town: null, stats };

  if (want.length) {
    const K = await loadKit(L, MISTFOLD_LOOK.hut);
    stats.files.push(MISTFOLD_LOOK.hut);
    const byName = {};
    for (const m of K.meshes) { bake(m); prepare(m.geometry); byName[m.name] = m; }
    const body = byName['hut-body'];
    if (!body) throw new Error('mistfold-look: hut.glb has no hut-body');
    const farBody = byName['hut-far-body'];
    stats.farTriangles = 0;
    for (const id of want) {
      const h = HUT_LOOKS.find((x) => x.id === id);
      if (!h) throw new Error(`mistfold-look: no hut '${id}'`);
      const roof = byName[`hut-roof-${h.roof}`] || byName['hut-roof-a'];
      const farRoof = byName[`hut-far-roof-${h.roof}`];
      // (eye round, Dec 6: twelve full huts of 25-27 k triangles were drawn at any distance) each hut is a LOD: the
      // full hut nearer than FAR_HUT_M, the far hut (the same shape, about 3 k triangles) beyond
      const g = farBody && farRoof ? new THREE.LOD() : new THREE.Group();
      g.name = `mistfold-hut-${h.id}`;
      const near = new THREE.Group(), far = new THREE.Group();
      near.name = `mistfold-hut-${h.id}-near`; far.name = `mistfold-hut-${h.id}-far`;
      for (const [src, part] of [[body, 'body'], [roof, 'roof']]) {
        const m = new THREE.Mesh(src.geometry, useMat(src.material));
        m.name = `mistfold-hut-${h.id}-${part}`;
        m.castShadow = true; m.receiveShadow = true;
        m.customDepthMaterial = depth;
        count(m);
        near.add(m);
      }
      if (g.isLOD) {
        for (const [src, part] of [[farBody, 'far-body'], [farRoof, 'far-roof']]) {
          const m = new THREE.Mesh(src.geometry, useMat(src.material));
          m.name = `mistfold-hut-${h.id}-${part}`;
          m.castShadow = true; m.receiveShadow = true;
          m.customDepthMaterial = depth;
          if (!geos.has(m.geometry)) { geos.add(m.geometry); stats.residentBytes += geoBytes(m.geometry); }
          stats.farTriangles += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
          far.add(m);
        }
        g.addLevel(near, 0);
        g.addLevel(far, FAR_HUT_M);
      } else g.add(near);
      g.position.set(h.x, h.floor, h.z);
      g.rotation.set(0, h.yaw, 0);
      g.scale.setScalar(h.s);
      g.updateMatrixWorld(true);
      group.add(g);
      const rec = { id: h.id, x: h.x, y: h.floor, z: h.z, yaw: h.yaw, s: h.s, roof: h.roof, group: g };
      out.huts.push(rec);
      if (h.id === 'hut-1' || !out.hut) out.hut = rec;
    }
    // smoke from the huts where a fire is in (two in three: some are out at work); one draw
    const lit = out.huts.filter((h, i) => i % 3 !== 2);
    if (lit.length) {
      out.smoke = buildSmoke(lit);
      group.add(out.smoke.mesh);
      stats.draws++; stats.triangles += lit.length * 8 * 2;
    }
    // (M4 area H, the sky-look lane's smallest change here) every hut's hearth lit at night, in play as in the frames
    // (src/world/weather/hearths.js: the doorway, its spill, the smoke hole, the far glow; 4 draws, dark and hidden by
    // day). Before this only the night frame's own setup lit them: a look the player never met
    if (hearths && out.huts.length) {
      const T = ctx.terrain;
      out.hearths = buildHearths(ctx, out.huts, { groundAt: T?.getHeight ? (x, z) => T.getHeight(x, z) : null });
      group.add(out.hearths.group);
      stats.draws += out.hearths.stats.draws; stats.triangles += out.hearths.stats.triangles;
    }
  }
  if (town) {
    const K = await loadKit(L, MISTFOLD_LOOK.town);
    stats.files.push(MISTFOLD_LOOK.town);
    const o = K.extras.origin || TOWN_ORIGIN;
    const g = new THREE.Group();
    g.name = 'mistfold-town';
    g.position.set(o.x, o.y, o.z);
    let carSrc = null;
    for (const m of K.meshes) {
      // (M4 build-out) the basket car is its own mesh: it is not part of the town piece, it moves on its cable
      if (m.name === 'basket-car') { carSrc = bake(m); prepare(carSrc.geometry); continue; }
      g.add(take(bake(m), 'mistfold-town-piece'));
    }
    g.updateMatrixWorld(true);
    group.add(g);
    out.town = { group: g, origin: o };
    if (carSrc) out.baskets = buildCars(carSrc, { group, useMat, count, depth, out });
    // (M4 w8) the town's worn ground over the island's grass: trodden lines, bare earth by the doors, long grass by the
    // walls, stones (./mistfold-skin.js). One draw, counted on its own (it is not in town.glb's 60,000)
    if (skin) {
      out.skin = buildMistfoldSkin({ terrain: ctx.terrain, environment: null });
      group.add(out.skin.mesh);
      stats.draws++;
      stats.skinTriangles = out.skin.triangles;
      stats.skinLines = out.skin.lines;
      ctx.environment?.registerMaterial?.(out.skin.material);
    }
  }
  if (harp) {
    const K = await loadKit(L, MISTFOLD_LOOK.harp);
    stats.files.push(MISTFOLD_LOOK.harp);
    const o = K.extras.origin || HARP_ORIGIN;
    const g = new THREE.Group();
    g.name = 'mistfold-harp';
    g.position.set(o.x, o.y, o.z);
    let leverSrc = null;
    for (const m of K.meshes) {
      // (M4 build-out 4) the winch lever is its own mesh: it is drawn once a winch, turned as she works the bar
      if (m.name === 'winch-lever') { leverSrc = bake(m); prepare(leverSrc.geometry); continue; }
      const mm = take(bake(m), `mistfold-${m.name || 'harp'}`);
      // the comb's least width is in pixels of the target it is drawn into (see COMB_R)
      if (/cables/.test(mm.name)) mm.onBeforeRender = (renderer) => { const rt = renderer.getRenderTarget(); CAL_VIEW_H.value = rt ? rt.height : renderer.getDrawingBufferSize(_calSize).y; };
      g.add(mm);
    }
    if (leverSrc) out.levers = buildLevers(leverSrc, { parent: g, origin: o, useMat, count, depth });
    g.updateMatrixWorld(true);
    group.add(g);
    out.harp = { group: g, origin: o, span: K.extras.span ?? HARP_FRAME.span, beamY: K.extras.beamY ?? HARP_FRAME.beamY };
    // (fix round) the cloud's low bank in the barranco's floor under the Harp (./mistfold-mist.js): one draw
    if (mist) {
      out.mist = buildBarrancoMist({ scene: ctx.scene ?? null });
      group.add(out.mist.mesh);
      stats.draws++;
      stats.mistTriangles = out.mist.triangles;
    }
  }
  if (brazier) {
    // (R-M4-18) the street's Brazier and its cistern as built kit, not the grey stand-in drums: the settlements' own
    // Brazier (./brazier.js, read only), unlit (no flame, no pool, no light), with its cistern beside it. 3-4 draws.
    // (eye round, Dec 6: "a black bowl on black balls" beside "a well with an even brick pattern") the cistern is
    // the town piece's own round drystone one (tools/build/recipes/settlements/mistfold/life.mjs), so the Brazier is
    // built without its lathe cistern; its basalt, here only, is weathered paler and greyer (rain and old ash), and
    // the town piece sets a ring of fire-stones and an ash bed round its feet
    const br = buildBrazier({ terrain: ctx.terrain, x: BRAZIER.x, z: BRAZIER.z, yaw: 0, cistern: false, seed: 41 });
    br.setState({ kindled: false, burning: false });
    br.update(0, null, 1);
    br.group.name = 'mistfold-brazier';
    br.group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === 'brazier-basalt' && o.material?.color) { o.material = o.material.clone(); o.material.color.setRGB(1.7, 1.72, 1.66); out.brazierMat = o.material; }
      o.castShadow = true; o.receiveShadow = true;
      if (o.material?.isMeshStandardMaterial) ctx.environment?.registerMaterial?.(o.material);
      if (o.visible) { stats.draws++; stats.triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }
    });
    group.add(br.group);
    out.brazier = br;
  }
  if (mat) {
    ctx.environment?.registerMaterial?.(mat);
    // the palette texel the kit's roughness and metalness come from
    const img = mat.metalnessMap?.image;
    if (img?.width) stats.residentBytes += img.width * img.height * 4;
  }
  stats.geometries = geos.size;
  (parent || ctx.scene)?.add(group);
  stats.loadMs = Math.round(performance.now() - t0);
  // (M4 build-out 4) the winches and the baskets are played wherever Mistfold stands (./mistfold-play.js, once a game)
  try { out.play = installMistfoldPlay(ctx); if (out.play) out.play.look = out; } catch (e) { console.warn('[mistfold-look] play:', e?.message || e); }
  out.dispose = () => {
    out.hearths?.dispose();
    out.brazier?.dispose();
    out.smoke?.dispose();
    out.skin?.dispose();
    out.mist?.dispose();
    out.brazierMat?.dispose();
    depth.dispose();
    group.removeFromParent();
    for (const g of geos) g.dispose();
    mat?.metalnessMap?.dispose?.();
    mat?.dispose();
  };
  return out;
}

/**
 * Take the grey shapes the finished pieces stand in for out of the blockout (src/world/blockout/index.js merges each
 * kind of grey shape into one mesh, so a hut cannot be hidden on its own): every triangle of the named kinds whose
 * middle falls inside a finished piece's footprint is folded to a point. Returns how many were folded, by kind, and an
 * undo.
 * @param {{ group: THREE.Group }} blockout
 * The finish round adds two: `paths` (the grey decks round the town that the town piece builds as paths,
 * ./mistfold-paths.js) and `baskets` (the grey basket cars, trolleys, end posts, landing blocks and cables: the town
 * piece builds them all). R-M4-18 adds `kit` (on whenever `paths` is): the grey drums of the Brazier and the cistern
 * and the grey counter block, which buildMistfoldLook's Brazier and the town piece's counter replace.
 * @param {{ huts?: string[], harp?: boolean, nets?: boolean, fold?: boolean, paths?: boolean, baskets?: boolean }} what
 */
export function hideGreyUnder(blockout, { huts = [], harp = false, nets = false, fold = false, paths = false, baskets = false, kit = paths } = {}) {
  const folded = {};
  const undo = [];
  const near = (x, z, px, pz, r) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  const H = HUTS.filter((h) => huts.includes(h.id));
  const harpPads = harp ? [...WINCHES.map((w) => ({ x: w.x, z: w.z, r: 2.6 })), { x: HARP_FRAME.west.x, z: HARP_FRAME.west.z, r: 2.6 }, { x: HARP_FRAME.east.x, z: HARP_FRAME.east.z, r: 2.6 }] : [];
  // a deck piece's triangles lie over its own segment (within its half width, between its ends, in plan)
  const onPiece = (x, z) => MISTFOLD_PATHS.some((p) => {
    const ax = p.a[0], az = p.a[2], dx = p.b[0] - ax, dz = p.b[2] - az, L2 = dx * dx + dz * dz;
    const t = ((x - ax) * dx + (z - az) * dz) / L2;
    return t >= -0.02 && t <= 1.02 && (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 <= (PATH_HALF_M + 0.4) ** 2;
  });
  const nearCable = (x, y, z) => BASKETS.some((b) => {
    const A = cableAt(b, 0), Bq = cableAt(b, 1), dx = Bq.x - A.x, dz = Bq.z - A.z, L2 = dx * dx + dz * dz;
    const t = Math.min(1, Math.max(0, ((x - A.x) * dx + (z - A.z) * dz) / L2)), c = cableAt(b, t);
    return (c.x - x) ** 2 + (c.z - z) ** 2 < 0.5 * 0.5 && Math.abs(c.y - y) < 1;
  });
  const basketEnds = baskets ? BASKETS.flatMap((b) => [b.a, b.b]) : [];
  // the grey drums of the Brazier and the cistern, and the grey counter block: built as kit (buildMistfoldLook's
  // Brazier and cistern; the town piece's counter)
  const brazierCistern = offsetOn(CISTERN_SPOT.bearing, CISTERN_SPOT.dist);
  const kitSpots = kit ? [{ x: BRAZIER.x, z: BRAZIER.z, r: 0.9 }, { x: CISTERN.x, z: CISTERN.z, r: CISTERN.r + 0.4 },
    { x: BRAZIER.x + brazierCistern.x, z: BRAZIER.z + brazierCistern.z, r: CISTERN_SPOT.r + 0.3 }, { x: COUNTER.x, z: COUNTER.z + 1.6, r: 1.5 }] : [];
  const rules = {
    hut: (x, y, z) => H.some((h) => near(x, z, h.x, h.z, h.r + 0.6)),
    roof: (x, y, z) => H.some((h) => near(x, z, h.x, h.z, h.r + 0.8)),
    stone: (x, y, z) => H.some((h) => near(x, z, h.x, h.z, h.r + 1.2)) || harpPads.some((p) => near(x, z, p.x, p.z, p.r)) || basketEnds.some((e) => near(x, z, e.x, e.z, 2.2)) || kitSpots.some((p) => near(x, z, p.x, p.z, p.r)),
    cable: (x, y, z) => (harp && HARP_CABLES.some((c) => near(x, z, c.x, c.z, 0.5) && y > c.y0 - 0.5)) || (baskets && nearCable(x, y, z)),
    trail: (x, y, z) => paths && onPiece(x, z),
    // the grey net frames: all of them when the town's four finished frames stand in their places
    net: (x, y, z) => nets && NETS.some((n) => near(x, z, n.x, n.z, n.w / 2 + 0.5)),
    fold: (x, y, z) => fold && near(x, z, GOAT_FOLD.x, GOAT_FOLD.z, GOAT_FOLD.r + 1.5),
  };
  blockout.group.traverse((o) => {
    if (!o.isMesh) return;
    const kind = o.name.replace(/^blockout-/, '');
    // the grey cables (the baskets' and the Harp's) are stand-ins 0.3 m thick, ten times a real cable's: their shadows
    // fell across the huts as dark bands that read as stripes painted on the roofs (Dec 6 check, huts 2, 5, 6, 7, 9).
    // A real 3 cm cable 15-20 m up casts no dark shadow (the sun's disc is 0.17 m wide at 20 m), so they cast none here.
    if (kind === 'cable' && o.castShadow) { o.castShadow = false; undo.push(() => { o.castShadow = true; }); folded.cableShadow = 'off'; }
    if ((harp && (kind === 'harp' || kind === 'winch')) || (baskets && kind === 'basket')) { const v = o.visible; o.visible = false; undo.push(() => { o.visible = v; }); folded[kind] = 'all'; return; }
    const rule = rules[kind];
    if (!rule) return;
    const p = o.geometry.attributes.position;
    if (o.geometry.index) return;   // the grey kit is non-indexed (merge())
    const before = p.array.slice();
    let n = 0;
    for (let t = 0; t < p.count; t += 3) {
      const x = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, y = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3, z = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3;
      if (!rule(x, y, z)) continue;
      for (let k = 1; k < 3; k++) p.setXYZ(t + k, p.getX(t), p.getY(t), p.getZ(t));
      n++;
    }
    if (n) {
      p.needsUpdate = true;
      folded[kind] = n;
      undo.push(() => { p.array.set(before); p.needsUpdate = true; });
    }
  });
  return { folded, undo: () => { for (const u of undo.reverse()) u(); } };
}
