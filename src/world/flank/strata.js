/**
 * THE WEST WALL'S ROCK, FINISHED (Milestone 4 wave 2 look, area D: DF1, DF2). The wall's shape and its six bands come
 * from the blockout (src/world/blockout/wall-rock.js builds them from src/world/sites/pinned-layout.js WALL); this file
 * dresses them in the four scanned rocks (./materials.js) and packs their geometry small.
 *
 *   dressStrata(blockout, tex)  ->  { meshes, undo(), stats }
 *
 * For each band mesh (`blockout-strata1` .. `blockout-strata6`, the names F82's subject check looks for) and the fallen
 * rock (`blockout-talus`):
 *   - the material becomes the strata material: the band's own scan drawn on the rock in world space (a "triplanar"
 *     draw: the face takes it across its width and height, ledges from above, the ends from the side), at two sizes so
 *     the repeat does not line up; the band's colour still comes from the vertex colour, the scan adds its light and
 *     dark, a little of its own hue, its cracks (darker where the scan is low) and its relief (normal map);
 *   - the geometry is welded (the blockout hands it over as loose triangles) and packed: normals 16-bit, colours 8-bit.
 *     About 22 bytes a vertex for a sixth of the vertices: 11 MB of wall becomes about 2.5 MB.
 * Nothing is emissive. Each band keeps its one draw.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STRATA_SCANS, BAND_LAYER, SHADE_TINT_GLSL } from './materials.js';

/**
 * The look's numbers (eye rounds of this wave):
 *   detail    how much of the scan's own light and dark shows (1 = all of it)
 *   hue       how much of the scan's own hue is kept over the band's colour (0 = only its lightness)
 *   cracks    how much darker the lowest parts of the scan are (its cracks and hollows)
 *   relief    the normal map's strength
 *   fineMix   how much the small copy of the scan counts against the large one
 *   rough     roughness at least (dry rock is matte)
 */
export const STRATA_LOOK = Object.freeze({ detail: 1.0, hue: 0.18, cracks: 0.45, relief: 1.1, fineMix: 0.4, rough: 0.82 });
/**
 * Each rock's lightness against its band colour (eye round at 21066b1c: neighbouring bands were only 3-6 L* apart, so the
 * wall read as one rust-brown): basalt darker, ash and tuff paler, scoria as it is. Order: STRATA_SCANS.ids.
 */
export const ROCK_GAIN = Object.freeze({ basalt: 0.5, ash: 1.5, scoria: 0.9, tuff: 1.45 });   // (0.62 / 1.35 / 0.95 / 1.3 at d42aaf31: neighbours still only 4.8 L* apart at 200 m)
/** The talus draws the scan of the band each rock fell from: it has no band, so it draws basalt and ash by a noise. */
const TALUS_LAYERS = Object.freeze([0, 1]);

const f = (v) => Number(v).toFixed(4);

/**
 * The strata material for one scan layer (0..3; -1: the talus, two layers by a noise).
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function strataMaterial(tex, layer) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0 });
  m.name = layer < 0 ? 'flank-talus' : `flank-strata-${STRATA_SCANS.ids[layer]}`;
  const T = STRATA_SCANS.tile, ids = STRATA_SCANS.ids;
  const tileOf = (L) => T[ids[L]];
  const L0 = layer < 0 ? TALUS_LAYERS[0] : layer, L1 = layer < 0 ? TALUS_LAYERS[1] : layer;
  if (layer < 0) m.flatShading = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      flA: { value: tex.strataA }, flN: { value: tex.strataN },
      flLayer: { value: new THREE.Vector2(L0, L1) }, flTile: { value: new THREE.Vector2(tileOf(L0), tileOf(L1)) },
      flMix: { value: layer < 0 ? 1 : 0 },
      flGain: { value: new THREE.Vector4(...ids.map((id) => ROCK_GAIN[id])) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlW;\nvarying vec3 vFlN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vFlW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vFlN = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
#else
vFlW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vFlN = mat3(modelMatrix) * objectNormal;
#endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray flA;
uniform highp sampler2DArray flN;
uniform vec2 flLayer;
uniform vec2 flTile;
uniform float flMix;
uniform vec4 flGain;
varying vec3 vFlW;
varying vec3 vFlN;
vec3 flDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float flH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float flNz(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(flH(i), flH(i + vec2(1, 0)), q.x), mix(flH(i + vec2(0, 1)), flH(i + vec2(1, 1)), q.x), q.y); }
vec3 flW3;
vec4 flAc;
vec4 flNc[3];
// the world normal: the vertex's, or (a faceted rock, no normals) the facet's own from the screen
vec3 flNormal() {
#ifdef FLAT_SHADED
  return normalize(cross(dFdx(vFlW), dFdy(vFlW)));
#else
  return normalize(vFlN);
#endif
}
// one layer drawn three ways (the face across z and y, tops across x and z, the ends across x and y), at two sizes
vec4 flTri(float L, float tile, vec3 p, vec3 w, out vec4 nX, out vec4 nY, out vec4 nZ) {
  float big = 1.0 / tile, fine = 1.0 / (tile * ${f(STRATA_SCANS.fine)});
  vec2 uX = vec2(p.z, -p.y), uY = p.xz, uZ = vec2(p.x, -p.y);
  vec4 aX = mix(texture(flA, vec3(uX * big, L)), texture(flA, vec3(uX * fine + 0.37, L)), ${f(STRATA_LOOK.fineMix)});
  vec4 aY = mix(texture(flA, vec3(uY * big, L)), texture(flA, vec3(uY * fine + 0.61, L)), ${f(STRATA_LOOK.fineMix)});
  vec4 aZ = mix(texture(flA, vec3(uZ * big, L)), texture(flA, vec3(uZ * fine + 0.13, L)), ${f(STRATA_LOOK.fineMix)});
  nX = texture(flN, vec3(uX * big, L)); nY = texture(flN, vec3(uY * big, L)); nZ = texture(flN, vec3(uZ * big, L));
  return aX * w.x + aY * w.y + aZ * w.z;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 nW = flNormal();
  vec3 w = pow(abs(nW), vec3(4.0)); w /= (w.x + w.y + w.z);
  flW3 = w;
  // which layer: a band has one; the talus picks basalt or ash per patch of a few metres
  float pick = flMix * step(0.5, flNz(vFlW.xz * 0.35 + 11.0));
  float L = mix(flLayer.x, flLayer.y, pick), tile = mix(flTile.x, flTile.y, pick);
  vec4 nX, nY, nZ;
  flAc = flTri(L, tile, vFlW, w, nX, nY, nZ);
  flNc[0] = nX; flNc[1] = nY; flNc[2] = nZ;
  vec3 c = flDec(flAc.rgb);
  // the scan's own mean (its last mip level): the band's colour stays the vertex colour; the scan adds its light and dark
  vec3 mean = flDec(textureLod(flA, vec3(0.5, 0.5, L), 12.0).rgb);
  vec3 lum = vec3(0.2126, 0.7152, 0.0722);
  float k = dot(c, lum) / max(dot(mean, lum), 1e-3);
  vec3 d = mix(vec3(k), c / max(mean, vec3(1e-3)), ${f(STRATA_LOOK.hue)});
  d = mix(vec3(1.0), d, ${f(STRATA_LOOK.detail)});
  // cracks and hollows (the scan's low parts) darker
  d *= mix(1.0 - ${f(STRATA_LOOK.cracks)}, 1.0, smoothstep(0.08, 0.55, flAc.a));
  diffuseColor.rgb *= clamp(d, 0.0, 2.2);
  // the rock's own lightness (talus: 0.85, between its two)
  float gain = flMix > 0.5 ? 0.85 : (L < 0.5 ? flGain.x : L < 1.5 ? flGain.y : L < 2.5 ? flGain.z : flGain.w);
  diffuseColor.rgb *= gain;
}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${SHADE_TINT_GLSL}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = max(${f(STRATA_LOOK.rough)}, flNc[0].b * flW3.x + flNc[1].b * flW3.y + flNc[2].b * flW3.z);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // each plane's tangent normal laid onto the world axes of that plane, added to the surface normal ("whiteout" blend)
  vec3 nW = flNormal();
  float rel = ${f(STRATA_LOOK.relief)};
  vec2 tX = (flNc[0].rg * 2.0 - 1.0) * rel, tY = (flNc[1].rg * 2.0 - 1.0) * rel, tZ = (flNc[2].rg * 2.0 - 1.0) * rel;
  vec3 pert = flW3.x * vec3(0.0, -tX.y, tX.x * sign(-nW.x)) + flW3.y * vec3(tY.x, 0.0, tY.y) + flW3.z * vec3(tZ.x * sign(nW.z), -tZ.y, 0.0);
  vec3 nN = normalize(nW + pert);
  normal = normalize((viewMatrix * vec4(nN, 0.0)).xyz);
}`);
  };
  m.customProgramCacheKey = () => 'cal-flank-strata-3';
  return m;
}

/**
 * Weld loose triangles and pack the attributes: position float, normal int16, colour uint8, index 16-bit when it fits.
 * `flat`: the normals are dropped before welding (the talus: each rock is faceted, so no two faces share a normal and
 * nothing would weld; its material draws the facets from the screen instead, flatShading).
 */
export function packWall(geo, flat = false) {
  const g0 = geo.clone();
  g0.deleteAttribute('uv');
  if (flat) g0.deleteAttribute('normal');
  const w = mergeVertices(g0, 1e-4);
  g0.dispose();
  const n = w.attributes.position.count;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', w.attributes.position);
  if (!flat) {
    const N = w.attributes.normal.array, nn = new Int16Array(n * 3);
    for (let i = 0; i < n * 3; i++) nn[i] = Math.round(Math.max(-1, Math.min(1, N[i])) * 32767);
    out.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
  }
  if (w.attributes.color) {
    const C = w.attributes.color.array, cc = new Uint8Array(n * 3);
    for (let i = 0; i < n * 3; i++) cc[i] = Math.round(Math.max(0, Math.min(1, C[i])) * 255);
    out.setAttribute('color', new THREE.BufferAttribute(cc, 3, true));
  }
  const I = w.index.array;
  out.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(I) : Uint32Array.from(I), 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

/** Bytes kept by a geometry's arrays (each array once). */
export function geometryBytes(g) {
  let b = g.index ? g.index.array.byteLength : 0;
  for (const a of Object.values(g.attributes)) b += a.array.byteLength;
  return b;
}

/**
 * Dress the blockout's wall in place: each band and the talus get the strata material and packed geometry.
 * @param {{ group: THREE.Group }} blockout
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function dressStrata(blockout, tex) {
  const undo = [], meshes = [], mats = [];
  let before = 0, after = 0, triangles = 0;
  const swap = (mesh, layer) => {
    const g0 = mesh.geometry, m0 = mesh.material;
    const g = packWall(g0, layer < 0), m = strataMaterial(tex, layer);
    before += geometryBytes(g0); after += geometryBytes(g);
    triangles += g.index.count / 3;
    mesh.geometry = g; mesh.material = m; mats.push(m); meshes.push(mesh);
    undo.push(() => { mesh.geometry = g0; mesh.material = m0; g.dispose(); m.dispose(); });
  };
  for (let k = 1; k <= 6; k++) {
    const mesh = blockout.group.getObjectByName(`blockout-strata${k}`);
    if (mesh) swap(mesh, BAND_LAYER[k - 1]);
  }
  const talus = blockout.group.getObjectByName('blockout-talus');
  if (talus) swap(talus, -1);
  return {
    meshes, materials: mats,
    stats: { meshes: meshes.length, triangles, bytesBefore: before, bytesAfter: after },
    undo() { while (undo.length) undo.pop()(); },
  };
}
