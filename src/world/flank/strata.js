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
// (area I, EN1) the same weld as three's, keyed by numbers (src/engine/merge-vertices.js: byte for byte, several times faster)
import { mergeVertices } from '../../engine/merge-vertices.js';
import { STRATA_SCANS, BAND_LAYER, SHADE_TINT_GLSL } from './materials.js';
import { ANCHORS, ANCHOR_DISC_R } from '../sites/pinned-layout.js';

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
// (M4 build-out round 2, the director's row 12: "one red-brown hue from sea to sky, the strata barely separate". The three
// rocks are told apart by value AND hue now: black basalt, pale cream tuff and grey ash, rust scoria between them)
// (bo3 fix round, the blind judge's fix 7: "lower the contrast of the pale bands": ash 1.38, tuff 1.48, were 1.5, 1.6)
export const ROCK_GAIN = Object.freeze({ basalt: 0.34, ash: 1.38, scoria: 1.0, tuff: 1.48 });   // (0.5 / 1.5 / 0.9 / 1.45 at 5a17dbd0) (0.62 / 1.35 / 0.95 / 1.3 at d42aaf31: neighbours still only 4.8 L* apart at 200 m)
/**
 * EACH BAND CHANGES ALONG THE WALL (fix round after the wave 8 check at 2861b9b0: "the bands are still near-even stripes;
 * vary each band's colour and texture along the wall, not only its thickness"). Over 8-40 m each rock drifts between two
 * colours of its own (COOL and WARM: grey basalt and rusted basalt, grey ash and ochre ash, purple-black and red scoria,
 * cream and orange-buff tuff) and between lighter and darker (`light`: the darkest over the lightest); its grain changes
 * too (how much of the scan's small copy shows, `fine`, and how deep its cracks read, `cracks`). Dark streaks of rock
 * varnish run down the face from the ledges (`varnish`: how dark; 1-2 m wide, 10-25 m long), more in some stretches than
 * others. Order of each list: STRATA_SCANS.ids. The talus keeps one look.
 */
export const ALONG = Object.freeze({
  // (director's row 12, at 5a17dbd0: basalt's warm stretches were rust [1.3, 0.98, 0.72], so the black rock read red-brown
  // like its neighbours; scoria drifted purple-black [0.78, 0.68, 0.76] to [1.1, 0.88, 0.74], darker than the basalt in
  // the low sun. Now basalt stays a cool or neutral black, scoria is rust in both its colours, ash grey, tuff cream)
  cool: Object.freeze([[0.84, 0.9, 1.0], [0.9, 0.92, 0.96], [1.3, 0.8, 0.62], [1.0, 1.0, 0.94]]),
  // (ash [1.1, 1.0, 0.82] and tuff [1.12, 0.98, 0.8] at 17b6f251: the pale bands' warm stretches read orange, lit from inside)
  warm: Object.freeze([[1.06, 0.98, 0.92], [1.0, 0.98, 0.94], [1.55, 0.82, 0.55], [1.05, 1.0, 0.92]]),
  // (0.55-1.35 at 5a17dbd0: a band's dark stretches overlapped its neighbour's light ones, so a band lost its value)
  light: [0.7, 1.25], fine: [0.12, 0.78], cracks: [0.25, 0.62], varnish: 0.6,
  // lenses of another rock inside a band (10-30 m long, 1-2.5 m thick; `lens`: the share of the band they cover, about),
  // each rock's lens drawn in a colour of its own against the band: basalt holds pale ash, ash holds dark scoria, scoria
  // holds pale tuff, tuff holds red-brown scoria (multipliers on the band's colour, order STRATA_SCANS.ids)
  lens: 0.3,
  // (at 65b6559f the tuff's red-brown lenses, 18 m by 1.8 m, read as more red stripes: shorter and taller now, and grey-brown)
  lensTint: Object.freeze([[2.1, 2.0, 1.85], [0.48, 0.44, 0.43], [1.7, 1.6, 1.45], [0.62, 0.56, 0.52]]),
});
/**
 * THE WALL'S TOP IS DARK (fix round after the wave 8 check: in F82-sea the wall's pale top band and the headland behind
 * it were 4.3 L* apart, bar 6, so they read as one layer). Rock varnish is darkest where water runs off the top: the top
 * metres of the wall (from `from` to `to` m up) are darkened by up to `dark`. Not on the ledges above the wall.
 */
export const CAP_VARNISH = Object.freeze({ from: 36, to: 40, dark: 0.7 });   // (0.58 at f959f554: 5.4 L*)   // (dark 0.42 from 37 m at 2c5519f9: 5.1 L*)
/**
 * VERDIGRIS BELOW THE HEADS (fix round after the eye judge at 17b6f251: "12 identical clones, no verdigris streaks running
 * down the rock below them"). Rain off each bronze head carries copper salts down the face: a blue-green stain from the
 * disc's foot down `len` m, `w` m wide at the top and spreading, broken into streaks; a faint halo round the disc. Only on
 * the wall's bands (stains: true).
 */
// (bo3 fix round, the blind judge on F83: "soft dark vertical smears right under each disc ... read as soot". The stain was
// a dark teal (linear 0.085, 0.16, 0.14) at 0.72 over the cream tuff, the same under every head: now the copper salts'
// own pale blue-green, each head's run its own length (0.35-1.2 of `len`), strength (0.35-1.0 of it) and drift to one side)
export const ANCHOR_STAIN = Object.freeze({ len: 9, w: 0.6, spread: 0.07, halo: 0.45, strength: 0.6, tint: Object.freeze([0.15, 0.27, 0.23]) });   // tint: linear verdigris
/**
 * LEDGE UNDERSIDES (same round: "no ledge shadows; the light bands look like they glow"): a face turned down (the
 * underside of a band that stands out) takes `under` of its colour, so each ledge draws a dark line under it.
 */
export const LEDGE_SHADE = Object.freeze({ under: 0.5, from: -0.08, to: -0.45 });
/** The talus draws the scan of the band each rock fell from: it has no band, so it draws basalt and ash by a noise. */
const TALUS_LAYERS = Object.freeze([0, 1]);

const f = (v) => Number(v).toFixed(4);
const g3 = (c) => `vec3(${c.map(f).join(', ')})`;

/**
 * The strata material for one scan layer (0..3; -1: the talus, two layers by a noise).
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function strataMaterial(tex, layer, { capDark = true, stains = false, wet = null } = {}) {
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
      flCap: { value: capDark && layer >= 0 ? CAP_VARNISH.dark : 0 },
    });
    if (stains) s.uniforms.flAnc = { value: ANCHORS.map((a) => new THREE.Vector3(a.x, a.y, a.z)) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFlW;\nvarying vec3 vFlN;${wet ? '\nattribute float aFlWet;\nvarying float vFlWet;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${wet ? '\nvFlWet = aFlWet;' : ''}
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
uniform float flCap;
${stains ? `uniform vec3 flAnc[${ANCHORS.length}];` : ''}
varying vec3 vFlW;
varying vec3 vFlN;
${wet ? 'varying float vFlWet;' : ''}
vec3 flDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float flH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float flNz(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(flH(i), flH(i + vec2(1, 0)), q.x), mix(flH(i + vec2(0, 1)), flH(i + vec2(1, 1)), q.x), q.y); }
vec3 flW3;
vec4 flAc;
vec4 flNc[3];
float flFM = ${f(STRATA_LOOK.fineMix)};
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
  vec4 aX = mix(texture(flA, vec3(uX * big, L)), texture(flA, vec3(uX * fine + 0.37, L)), flFM);
  vec4 aY = mix(texture(flA, vec3(uY * big, L)), texture(flA, vec3(uY * fine + 0.61, L)), flFM);
  vec4 aZ = mix(texture(flA, vec3(uZ * big, L)), texture(flA, vec3(uZ * fine + 0.13, L)), flFM);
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
  // along the wall (z) and up it (y): the band's drift in colour, lightness and grain (ALONG); none on the talus
  vec2 q = vec2(vFlW.z, vFlW.y);
  float vA = flNz(q * vec2(0.045, 0.08) + L * 7.1) * 0.65 + flNz(q * vec2(0.14, 0.22) + L * 3.3) * 0.35;
  float vB = flNz(q * vec2(0.028, 0.05) + 40.0 + L * 5.0) * 0.75 + flNz(q * vec2(0.11, 0.15) + 9.0) * 0.25;
  float vC = flNz(q * vec2(0.06, 0.1) + 23.0 + L * 2.0);
  float alongK = 1.0 - flMix;
  flFM = mix(${f(STRATA_LOOK.fineMix)}, mix(${f(ALONG.fine[0])}, ${f(ALONG.fine[1])}, vC), alongK);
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
  float crk = mix(${f(STRATA_LOOK.cracks)}, mix(${f(ALONG.cracks[0])}, ${f(ALONG.cracks[1])}, 1.0 - vC), alongK);
  d *= mix(1.0 - crk, 1.0, smoothstep(0.08, 0.55, flAc.a));
  diffuseColor.rgb *= clamp(d, 0.0, 2.2);
  {
    vec3 cool = L < 0.5 ? ${g3(ALONG.cool[0])} : L < 1.5 ? ${g3(ALONG.cool[1])} : L < 2.5 ? ${g3(ALONG.cool[2])} : ${g3(ALONG.cool[3])};
    vec3 warm = L < 0.5 ? ${g3(ALONG.warm[0])} : L < 1.5 ? ${g3(ALONG.warm[1])} : L < 2.5 ? ${g3(ALONG.warm[2])} : ${g3(ALONG.warm[3])};
    vec3 tint = mix(cool, warm, smoothstep(0.32, 0.68, vB)) * mix(${f(ALONG.light[0])}, ${f(ALONG.light[1])}, smoothstep(0.2, 0.8, vA));
    // rock varnish: dark streaks down the face, 1-2 m wide, thicker in some stretches
    float vs = flNz(vec2(vFlW.z * 0.75, vFlW.y * 0.045) + L * 1.7) * smoothstep(0.35, 0.75, flNz(vec2(vFlW.z * 0.04, 3.0 + L)));
    tint *= 1.0 - ${f(ALONG.varnish)} * smoothstep(0.5, 0.82, vs);
    // lenses of another rock: long thin patches, their edges broken by the scan's own height
    float ln = flNz(vec2(vFlW.z * 0.1, vFlW.y * 0.32) + L * 13.0) * 0.8 + flNz(vec2(vFlW.z * 0.35, vFlW.y * 0.9) + L * 2.0) * 0.2 + (flAc.a - 0.5) * 0.12;
    float lk = smoothstep(${f(0.72 - ALONG.lens * 0.3)}, ${f(0.76 - ALONG.lens * 0.3)}, ln);
    vec3 lt = L < 0.5 ? ${g3(ALONG.lensTint[0])} : L < 1.5 ? ${g3(ALONG.lensTint[1])} : L < 2.5 ? ${g3(ALONG.lensTint[2])} : ${g3(ALONG.lensTint[3])};
    tint = mix(tint, lt, lk);
    diffuseColor.rgb *= mix(vec3(1.0), tint, alongK);
  }
  // the rock's own lightness (talus: 0.85, between its two)
  float gain = flMix > 0.5 ? 0.85 : (L < 0.5 ? flGain.x : L < 1.5 ? flGain.y : L < 2.5 ? flGain.z : flGain.w);
  diffuseColor.rgb *= gain;
  // the wall's top metres darkened by rock varnish (CAP_VARNISH)
  diffuseColor.rgb *= 1.0 - flCap * smoothstep(${f(CAP_VARNISH.from)}, ${f(CAP_VARNISH.to)}, vFlW.y) * (0.75 + 0.5 * flNz(vec2(vFlW.z * 0.3, 1.0)));
  // a ledge's underside (LEDGE_SHADE)
  diffuseColor.rgb *= mix(1.0, ${f(LEDGE_SHADE.under)}, smoothstep(${f(LEDGE_SHADE.from)}, ${f(LEDGE_SHADE.to)}, nW.y) * alongK);
${wet ? `  // the sea-wet band (boilers.js WET_BAND): darker and a little cooler where the swell keeps the rock wet
  diffuseColor.rgb *= mix(vec3(1.0), vec3(${f(wet.dark * 0.94)}, ${f(wet.dark)}, ${f(wet.dark * 1.06)}), vFlWet);` : ''}
${stains ? `  {
    // verdigris run down from each anchor head (ANCHOR_STAIN)
    float st = 0.0;
    for (int i = 0; i < ${ANCHORS.length}; i++) {
      vec3 a = flAnc[i];
      float hi = fract(sin(float(i) * 12.9898 + 4.1) * 43758.5453), hj = fract(hi * 7.31 + 0.17), hk = fract(hi * 3.77 + 0.61);
      float below = (a.y - ${f(ANCHOR_DISC_R * 0.8)}) - vFlW.y;
      float dz = vFlW.z - a.z - (hk - 0.5) * 0.9 * clamp(below / 6.0, 0.0, 1.0);
      if (abs(dz) > 3.0) continue;
      float w = ${f(ANCHOR_STAIN.w)} * (0.6 + 0.7 * hj) + ${f(ANCHOR_STAIN.spread)} * max(below, 0.0);
      float run = exp(-(dz * dz) / (w * w)) * smoothstep(-0.6, 0.4, below) * smoothstep(${f(ANCHOR_STAIN.len)} * (0.35 + 0.85 * hi), 0.0, below);
      float halo = smoothstep(${f(ANCHOR_DISC_R + ANCHOR_STAIN.halo)}, ${f(ANCHOR_DISC_R)}, length(vec2(vFlW.z - a.z, vFlW.y - a.y)));
      st = max(st, max(run, halo * 0.6) * (0.35 + 0.65 * hj));
    }
    // broken into streaks (thin, long down the face) by the scan's own height
    float sk = flNz(vec2(vFlW.z * 5.5, vFlW.y * 0.35)) * 0.7 + flNz(vec2(vFlW.z * 13.0, vFlW.y * 0.8)) * 0.3;
    st *= smoothstep(0.25, 0.6, sk + (flAc.a - 0.5) * 0.3 + 0.12);
    // (a stain toward the rock's own lightness tinted green read as more varnish on the red rock at 79e32bdb: the copper
    // salts are their own pale blue-green, whatever the rock under them)
    float lumR = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${g3(ANCHOR_STAIN.tint)} * (0.6 + 1.6 * lumR), st * ${f(ANCHOR_STAIN.strength)});
  }` : ''}
}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${SHADE_TINT_GLSL}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = max(${f(STRATA_LOOK.rough)}, flNc[0].b * flW3.x + flNc[1].b * flW3.y + flNc[2].b * flW3.z);${wet ? `
roughnessFactor = mix(roughnessFactor, ${f(wet.rough)}, vFlWet);` : ''}`)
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
  m.customProgramCacheKey = () => `cal-flank-strata-13${stains ? '-st' : ''}${wet ? '-wet' : ''}`;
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
    const g = packWall(g0, layer < 0), m = strataMaterial(tex, layer, { stains: layer >= 0 });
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
