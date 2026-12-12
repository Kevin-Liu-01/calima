/**
 * M3.11 (area F, EF8): A FOREST OF ONE TREE KIND, NEAR AS MESH, FAR AS OCTAHEDRAL IMPOSTORS.
 *
 *   const forest = new ImpostorForest({ geo, bake, textures, trees, near: 120, far: 130 });
 *   scene.add(forest.group); ... forest.update(camera) each frame
 *
 * `geo` is laurel.js's arrays, `bake` bake.js's result (its numbers: grid, centre, radius), `textures` the two atlases
 * as three textures (makeAtlasTextures), `trees` [{ x, y, z, yaw, scale }] (y is the root's height).
 *
 * Three instanced draws:
 *   solid      trees nearer than `near`: the mesh, opaque, no discard (Apple GPUs keep hidden-surface removal)
 *   band       trees between `near` and `far`: the mesh, screen-door dithered by its fade
 *   impostor   trees past `near`: one camera-facing quad each, the three nearest views of the atlas blended (each
 *              view's sample first moved along the eye's ray onto the surface by the atlas's depth), alpha tested at
 *              0.5 and dithered by the complement of the mesh's fade over the band
 * Both representations are MeshStandardMaterial (the impostor patched), so they take the same lights, fog and sky.
 * Both cast shadows. The mesh casts its own triangles. An impostor casts a card in the shadow map (its
 * customDepthMaterial, impostorDepthMaterial): the card faces the light and is cut out by the alpha of the three atlas
 * views nearest the light's direction (no parallax steps, one alpha fetch per view), so a tree keeps its shadow past
 * the switch (`impostorShadows`, default on). Neither receives shadows: the tree's own shading is its baked occlusion,
 * the same in both, so the switch does not change it.
 * Trees are culled on the CPU against the camera's frustum (mesh trees, and impostors while they cast, against a
 * frustum widened by `shadowMargin` metres, so a tree just off screen still casts into view).
 */
import * as THREE from 'three';
import { OCTA_GLSL } from './octa.js';

const IGN = /* glsl */ `
float impIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

/**
 * The two atlases as three textures. levels: bake.js toRGBA8 output (8-bit), or BC3 blocks when `bc3` is given.
 * @param {{ albedo: { width: number, height: number, data: Uint8Array }[], normal: any[], format: 'bc3' | 'rgba8', srgb: boolean }} a
 */
export function makeAtlasTextures(a) {
  const mk = (levels, colour) => {
    let tex;
    if (a.format === 'bc3') {
      tex = new THREE.CompressedTexture(levels.map((l) => ({ data: l.data, width: l.width, height: l.height })), levels[0].width, levels[0].height, THREE.RGBA_S3TC_DXT5_Format);
    } else {
      tex = new THREE.DataTexture(levels[0].data, levels[0].width, levels[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.mipmaps = levels.map((l) => ({ data: l.data, width: l.width, height: l.height }));
      tex.generateMipmaps = false;
    }
    tex.colorSpace = colour && a.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 1;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  };
  const bytes = (levels) => levels.reduce((s, l) => s + l.data.byteLength, 0);
  return { albedo: mk(a.albedo, true), normal: mk(a.normal, false), bytes: { albedo: bytes(a.albedo), normal: bytes(a.normal) }, format: a.format, srgb: a.srgb };
}

/** The mesh material: vertex colours; `dither` adds the screen-door fade by the instance attribute aFade. */
export function treeMaterial({ dither = false, roughness = 0.78 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 });
  if (dither) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vImpFade;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvImpFade = aFade;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vImpFade;\n${IGN}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (impIgn(gl_FragCoord.xy) >= vImpFade) discard;');
    };
    m.customProgramCacheKey = () => 'imp-tree-dither';
  }
  return m;
}

/**
 * The impostor material: a MeshStandardMaterial whose vertex stage turns a unit quad into the camera-facing card and
 * whose colour, coverage and normal come from the three nearest atlas views.
 */
export function impostorMaterial({ textures, n, centre, radius, pad, roughness = 0.78 }) {
  const m = new THREE.MeshStandardMaterial({ roughness, metalness: 0, alphaTest: 0.5 });
  const decodeSRGB = textures.format === 'bc3' && !textures.srgb;
  const uniforms = {
    impAlbedo: { value: textures.albedo }, impNormal: { value: textures.normal },
    impN: { value: n }, impCentre: { value: new THREE.Vector3(...centre) }, impHalf: { value: radius * pad },
  };
  m.userData.impUniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform float impN; uniform vec3 impCentre; uniform float impHalf;
attribute float aFade;
varying float vImpFade;
varying vec4 vImpF01; varying vec2 vImpF2; varying vec3 vImpW;
varying vec4 vImpUV01; varying vec2 vImpUV2;
varying vec4 vImpPar01; varying vec2 vImpPar2;
varying vec3 vImpRot0; varying vec3 vImpRot2;
${OCTA_GLSL}
vec2 impParallax(vec2 f, vec3 v) {
  vec3 d = impDecode((f + 0.5) / impN);
  vec3 r, u; impBasis(d, r, u);
  return vec2(dot(v, r), dot(v, u)) / max(dot(v, d), 0.05);
}
vec2 impFrameUV(vec2 f, vec3 q, vec3 v) {
  vec3 d = impDecode((f + 0.5) / impN);
  vec3 r, u; impBasis(d, r, u);
  float den = max(dot(v, d), 0.05);
  vec3 qp = q - v * (dot(q, d) / den);
  return vec2(dot(qp, r), dot(qp, u)) / (2.0 * impHalf) + 0.5;
}`)
      .replace('#include <beginnormal_vertex>', `
mat4 impInst = modelMatrix;
#ifdef USE_INSTANCING
impInst = modelMatrix * instanceMatrix;
#endif
vec3 impCam = (inverse(impInst) * vec4(cameraPosition, 1.0)).xyz;
vec3 impV = normalize(impCam - impCentre);
vec3 impR, impU; impBasis(impV, impR, impU);
vec3 objectNormal = impV;
#ifdef USE_TANGENT
vec3 objectTangent = impR;
#endif`)
      .replace('#include <begin_vertex>', `
vec3 transformed = impCentre + (position.x * impR + position.y * impU) * (2.0 * impHalf);
{
  vec2 g = impEncode(impV) * impN - 0.5;
  vec2 b = floor(g); vec2 t = g - b;
  vec2 f0, f1, f2; vec3 w;
  if (t.x + t.y < 1.0) { f0 = b; f1 = b + vec2(1.0, 0.0); f2 = b + vec2(0.0, 1.0); w = vec3(1.0 - t.x - t.y, t.x, t.y); }
  else { f0 = b + vec2(1.0); f1 = b + vec2(1.0, 0.0); f2 = b + vec2(0.0, 1.0); w = vec3(t.x + t.y - 1.0, 1.0 - t.y, 1.0 - t.x); }
  f0 = clamp(f0, 0.0, impN - 1.0); f1 = clamp(f1, 0.0, impN - 1.0); f2 = clamp(f2, 0.0, impN - 1.0);
  vec3 q = transformed - impCentre;
  vImpF01 = vec4(f0, f1); vImpF2 = f2; vImpW = w;
  vImpUV01 = vec4(impFrameUV(f0, q, impV), impFrameUV(f1, q, impV)); vImpUV2 = impFrameUV(f2, q, impV);
  vImpPar01 = vec4(impParallax(f0, impV), impParallax(f1, impV)); vImpPar2 = impParallax(f2, impV);
  vImpRot0 = normalize(impInst[0].xyz); vImpRot2 = normalize(impInst[2].xyz);
  vImpFade = aFade;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D impAlbedo; uniform sampler2D impNormal; uniform float impN;
varying float vImpFade;
varying vec4 vImpF01; varying vec2 vImpF2; varying vec3 vImpW;
varying vec4 vImpUV01; varying vec2 vImpUV2;
varying vec4 vImpPar01; varying vec2 vImpPar2;
varying vec3 vImpRot0; varying vec3 vImpRot2;
${OCTA_GLSL}
${IGN}
// the view's sample moved onto the surface its ray meets in frame f (two steps on the frame's depth)
vec2 impOnSurface(vec2 f, vec2 uv, vec2 k) {
  float d1 = texture2D(impNormal, (f + clamp(uv, 0.0, 1.0)) / impN).a * 2.0 - 1.0;
  vec2 uv1 = uv + d1 * 0.5 * k;
  float d2 = texture2D(impNormal, (f + clamp(uv1, 0.0, 1.0)) / impN).a * 2.0 - 1.0;
  return (f + clamp(uv + d2 * 0.5 * k, 0.0, 1.0)) / impN;
}
vec3 impFrameNormal(vec2 f, vec4 tn) {
  vec3 d = impDecode((f + 0.5) / impN);
  vec3 r, u; impBasis(d, r, u);
  vec2 xy = vec2(tn.r, tn.g) * 2.0 - 1.0;
  float z = sqrt(max(0.0, 1.0 - dot(xy, xy)));
  return xy.x * r + xy.y * u + z * d;
}`)
      .replace('#include <map_fragment>', `
if (impIgn(gl_FragCoord.xy) < 1.0 - vImpFade) discard;
vec3 impLocalN;
{
  vec2 uv0 = impOnSurface(vImpF01.xy, vImpUV01.xy, vImpPar01.xy);
  vec2 uv1 = impOnSurface(vImpF01.zw, vImpUV01.zw, vImpPar01.zw);
  vec2 uv2 = impOnSurface(vImpF2, vImpUV2, vImpPar2);
  vec4 a0 = texture2D(impAlbedo, uv0), a1 = texture2D(impAlbedo, uv1), a2 = texture2D(impAlbedo, uv2);
  vec4 n0 = texture2D(impNormal, uv0), n1 = texture2D(impNormal, uv1), n2 = texture2D(impNormal, uv2);
  vec3 wa = vImpW * vec3(a0.a, a1.a, a2.a);
  float alpha = vImpW.x * a0.a + vImpW.y * a1.a + vImpW.z * a2.a;
  float ws = max(wa.x + wa.y + wa.z, 1e-4);
  vec3 rgb = (a0.rgb * wa.x + a1.rgb * wa.y + a2.rgb * wa.z) / ws;
#ifdef IMP_DECODE_SRGB
  rgb = pow(rgb, vec3(2.2));
#endif
  diffuseColor.rgb *= rgb;
  diffuseColor.a = alpha;
  impLocalN = normalize(impFrameNormal(vImpF01.xy, n0) * wa.x + impFrameNormal(vImpF01.zw, n1) * wa.y + impFrameNormal(vImpF2, n2) * wa.z + vec3(0.0, 1e-4, 0.0));
}`)
      .replace('#include <normal_fragment_begin>', `
float faceDirection = 1.0;
vec3 impRot1 = cross(vImpRot2, vImpRot0);
vec3 impWorldN = impLocalN.x * vImpRot0 + impLocalN.y * impRot1 + impLocalN.z * vImpRot2;
vec3 normal = normalize((viewMatrix * vec4(impWorldN, 0.0)).xyz);
vec3 nonPerturbedNormal = normal;`);
    if (decodeSRGB) s.fragmentShader = '#define IMP_DECODE_SRGB\n' + s.fragmentShader;
  };
  m.customProgramCacheKey = () => `imp-octa2-${decodeSRGB ? 'd' : 's'}`;
  return m;
}

/**
 * The impostor's shadow caster: a MeshDepthMaterial whose vertex stage turns the unit quad into a card facing the
 * light, and whose fragment stage keeps the texels the three atlas views nearest the light's direction cover. For a
 * directional light (an orthographic shadow camera) the direction is the shadow camera's own axis, the same for every
 * tree; for a perspective camera it is the ray to the tree, as in the colour pass. The card stands through the tree's
 * centre: its depth is the centre's, which moves where the shadow begins by less than the crown's radius along the
 * light, not its outline on the ground.
 */
export function impostorDepthMaterial({ textures, n, centre, radius, pad }) {
  const m = new THREE.MeshDepthMaterial({ alphaTest: 0.5 });
  const uniforms = {
    impAlbedo: { value: textures.albedo },
    impN: { value: n }, impCentre: { value: new THREE.Vector3(...centre) }, impHalf: { value: radius * pad },
  };
  m.userData.impUniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform float impN; uniform vec3 impCentre; uniform float impHalf;
varying vec4 vImpUV01; varying vec2 vImpUV2; varying vec3 vImpW; varying vec4 vImpF01; varying vec2 vImpF2;
${OCTA_GLSL}
vec2 impFrameUV(vec2 f, vec3 q, vec3 v) {
  vec3 d = impDecode((f + 0.5) / impN);
  vec3 r, u; impBasis(d, r, u);
  float den = max(dot(v, d), 0.05);
  vec3 qp = q - v * (dot(q, d) / den);
  return vec2(dot(qp, r), dot(qp, u)) / (2.0 * impHalf) + 0.5;
}`)
      .replace('#include <begin_vertex>', `
mat4 impInst = modelMatrix;
#ifdef USE_INSTANCING
impInst = modelMatrix * instanceMatrix;
#endif
vec3 impV;
if (isOrthographic) {
  vec3 impAxisW = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  impV = normalize(inverse(mat3(impInst)) * impAxisW);
} else {
  impV = normalize((inverse(impInst) * vec4(cameraPosition, 1.0)).xyz - impCentre);
}
vec3 impR, impU; impBasis(impV, impR, impU);
vec3 transformed = impCentre + (position.x * impR + position.y * impU) * (2.0 * impHalf);
{
  vec2 g = impEncode(impV) * impN - 0.5;
  vec2 b = floor(g); vec2 t = g - b;
  vec2 f0, f1, f2; vec3 w;
  if (t.x + t.y < 1.0) { f0 = b; f1 = b + vec2(1.0, 0.0); f2 = b + vec2(0.0, 1.0); w = vec3(1.0 - t.x - t.y, t.x, t.y); }
  else { f0 = b + vec2(1.0); f1 = b + vec2(1.0, 0.0); f2 = b + vec2(0.0, 1.0); w = vec3(t.x + t.y - 1.0, 1.0 - t.y, 1.0 - t.x); }
  f0 = clamp(f0, 0.0, impN - 1.0); f1 = clamp(f1, 0.0, impN - 1.0); f2 = clamp(f2, 0.0, impN - 1.0);
  vec3 q = transformed - impCentre;
  vImpF01 = vec4(f0, f1); vImpF2 = f2; vImpW = w;
  vImpUV01 = vec4(impFrameUV(f0, q, impV), impFrameUV(f1, q, impV)); vImpUV2 = impFrameUV(f2, q, impV);
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D impAlbedo; uniform float impN;
varying vec4 vImpUV01; varying vec2 vImpUV2; varying vec3 vImpW; varying vec4 vImpF01; varying vec2 vImpF2;`)
      .replace('#include <map_fragment>', `
diffuseColor.a = vImpW.x * texture2D(impAlbedo, (vImpF01.xy + clamp(vImpUV01.xy, 0.0, 1.0)) / impN).a
  + vImpW.y * texture2D(impAlbedo, (vImpF01.zw + clamp(vImpUV01.zw, 0.0, 1.0)) / impN).a
  + vImpW.z * texture2D(impAlbedo, (vImpF2 + clamp(vImpUV2, 0.0, 1.0)) / impN).a;`);
  };
  m.customProgramCacheKey = () => 'imp-octa-depth1';
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _sphere = new THREE.Sphere();

export class ImpostorForest {
  constructor({ geo, bake, textures, trees, near = 120, far = 130, shadowMargin = 20, impostorShadows = true, parts = [], meshMargin = null }) {
    this.near = near; this.far = far; this.shadowMargin = shadowMargin;
    // (wave 2 look, forest cost) how far outside the view a MESH tree is still drawn. By default the shadow margin, as
    // before (a mesh tree off-screen still casts into the view). A forest that casts from its own shadow copy (the
    // laurels: patch.js) sets 0: the view then draws only the trees it sees, and `casters` lists the near trees for the
    // shadow copy (every mesh tree within the shadow margin, seen or not)
    this.meshMargin = meshMargin ?? shadowMargin;
    this.trees = trees;
    this.mode = 'lod';               // 'lod' | 'mesh' (every tree as mesh) | 'impostor' (every tree as impostor) | 'off'
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(geo.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(geo.normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(geo.color, 3));
    g.computeBoundingSphere();
    this.meshGeometry = g;
    const count = trees.length;
    const fadeAttr = () => new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
    const gBand = g.clone(); gBand.setAttribute('aFade', fadeAttr());
    const quad = new THREE.PlaneGeometry(1, 1); quad.setAttribute('aFade', fadeAttr());
    this.solid = new THREE.InstancedMesh(g, treeMaterial(), count);
    this.band = new THREE.InstancedMesh(gBand, treeMaterial({ dither: true }), count);
    this.impostors = new THREE.InstancedMesh(quad, impostorMaterial({ textures, n: bake.n, centre: bake.centre, radius: bake.radius, pad: bake.pad }), count);
    for (const im of [this.solid, this.band, this.impostors]) { im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.solid.name = 'forest-solid'; this.band.name = 'forest-band'; this.impostors.name = 'forest-impostors';
    this.solid.castShadow = true; this.band.castShadow = true;
    // the impostor's card in the shadow map; DoubleSide because three draws a FrontSide material's back faces there
    this.impostors.customDepthMaterial = impostorDepthMaterial({ textures, n: bake.n, centre: bake.centre, radius: bake.radius, pad: bake.pad });
    this.impostors.material.shadowSide = THREE.DoubleSide;
    this.impostorShadows = impostorShadows;
    this.group = new THREE.Group(); this.group.name = 'impostor-forest';
    this.group.add(this.solid, this.band, this.impostors);
    // per tree: its matrix, its sphere's centre in the world, its radius
    this.matrices = new Float32Array(count * 16);
    this.centres = new Float32Array(count * 3);
    this.radii = new Float32Array(count);
    const c = new THREE.Vector3(...bake.centre);
    trees.forEach((t, i) => {
      // (M4 build-out round 2, area A) a tree may bring its own matrix (a lean, a crown wider or narrower than its height
      // says); `scale` is then its largest scale, for its sphere
      if (t.matrix) _m.fromArray(t.matrix);
      else { _q.setFromAxisAngle(_y, t.yaw); _s.setScalar(t.scale); _p.set(t.x, t.y, t.z); _m.compose(_p, _q, _s); }
      _m.toArray(this.matrices, i * 16);
      const w = c.clone().applyMatrix4(_m);
      this.centres[i * 3] = w.x; this.centres[i * 3 + 1] = w.y; this.centres[i * 3 + 2] = w.z;
      this.radii[i] = bake.radius * t.scale;
    });
    this.stats = { solid: 0, band: 0, impostor: 0, culled: 0, casters: 0, offView: 0 };
    this.casters = new Float32Array(count * 16);
    this.trisPerTree = geo.tris;
    // (R-M4-22) more parts of the same tree drawn with their own material (the laurel's alpha-cut leaf cards beside its
    // opaque wood): each a solid and a band draw that share the main draws' instance matrices and fades, so they are
    // always the same trees. `parts`: [{ name, geo: { position, normal, color, ...extra attributes { array, size } }, attributes }]
    this.parts = parts.map((pt) => {
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(pt.geo.position, 3));
      pg.setAttribute('normal', new THREE.BufferAttribute(pt.geo.normal, 3));
      pg.setAttribute('color', new THREE.BufferAttribute(pt.geo.color, 3));
      for (const [k, a] of Object.entries(pt.attributes || {})) pg.setAttribute(k, new THREE.BufferAttribute(a.array, a.size));
      pg.computeBoundingSphere();
      const pb = pg.clone(); pb.setAttribute('aFade', this.band.geometry.attributes.aFade);
      const solid = new THREE.InstancedMesh(pg, treeMaterial(), count), band = new THREE.InstancedMesh(pb, treeMaterial({ dither: true }), count);
      solid.instanceMatrix = this.solid.instanceMatrix; band.instanceMatrix = this.band.instanceMatrix;
      for (const im of [solid, band]) { im.frustumCulled = false; im.count = 0; im.castShadow = false; }
      solid.name = `${pt.name}-solid`; band.name = `${pt.name}-band`;
      this.group.add(solid, band);
      this.trisPerTree += pt.geo.position.length / 9;
      return { name: pt.name, solid, band };
    });
  }

  /** do the impostors cast (a card each in the shadow map)? */
  get impostorShadows() { return this.impostors.castShadow; }
  set impostorShadows(on) { this.impostors.castShadow = !!on; }

  /** the representation of tree i at distance d: { mesh: fade 0..1, imp: fade 0..1 } */
  fadesAt(d) {
    if (this.mode === 'mesh') return { mesh: 1, imp: 0 };
    if (this.mode === 'impostor') return { mesh: 0, imp: 1 };
    if (d <= this.near) return { mesh: 1, imp: 0 };
    if (d >= this.far) return { mesh: 0, imp: 1 };
    const t = (d - this.near) / (this.far - this.near);
    return { mesh: 1 - t, imp: t };
  }

  update(camera) {
    const st = this.stats; st.solid = st.band = st.impostor = st.culled = st.casters = st.offView = 0;
    if (this.mode === 'off') { this.solid.count = this.band.count = this.impostors.count = 0; for (const pt of this.parts) pt.solid.count = pt.band.count = 0; return st; }
    camera.updateMatrixWorld();
    _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pv);
    const cp = camera.getWorldPosition(_p);
    const sm = this.solid.instanceMatrix.array, bm = this.band.instanceMatrix.array, im = this.impostors.instanceMatrix.array;
    const bf = this.band.geometry.attributes.aFade.array, iff = this.impostors.geometry.attributes.aFade.array;
    const n = this.trees.length;
    for (let i = 0; i < n; i++) {
      const x = this.centres[i * 3], y = this.centres[i * 3 + 1], z = this.centres[i * 3 + 2];
      const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z);
      const f = this.fadesAt(d);
      _sphere.center.set(x, y, z);
      if (f.mesh > 0) {
        _sphere.radius = this.radii[i] + this.shadowMargin;
        if (_frustum.intersectsSphere(_sphere)) {
          this.casters.set(this.matrices.subarray(i * 16, i * 16 + 16), st.casters * 16); st.casters++;
          _sphere.radius = this.radii[i] + this.meshMargin;
          if (this.meshMargin >= this.shadowMargin || _frustum.intersectsSphere(_sphere)) {
            if (f.mesh >= 1) { sm.set(this.matrices.subarray(i * 16, i * 16 + 16), st.solid * 16); st.solid++; }
            else { bm.set(this.matrices.subarray(i * 16, i * 16 + 16), st.band * 16); bf[st.band] = f.mesh; st.band++; }
          } else st.offView++;
        }
      }
      if (f.imp > 0) {
        _sphere.radius = this.radii[i] + (this.impostors.castShadow ? this.shadowMargin : 0);
        if (_frustum.intersectsSphere(_sphere)) { im.set(this.matrices.subarray(i * 16, i * 16 + 16), st.impostor * 16); iff[st.impostor] = f.imp; st.impostor++; }
        else st.culled++;
      }
    }
    this.solid.count = st.solid; this.band.count = st.band; this.impostors.count = st.impostor;
    for (const pt of this.parts) { pt.solid.count = st.solid; pt.band.count = st.band; }
    for (const m of [this.solid, this.band, this.impostors]) m.instanceMatrix.needsUpdate = true;
    this.band.geometry.attributes.aFade.needsUpdate = true;
    this.impostors.geometry.attributes.aFade.needsUpdate = true;
    return st;
  }

  dispose() {
    for (const m of [this.solid, this.band, this.impostors]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    for (const pt of this.parts) for (const m of [pt.solid, pt.band]) { m.geometry.dispose(); m.material.dispose(); }
    this.impostors.customDepthMaterial.dispose();
  }
}
