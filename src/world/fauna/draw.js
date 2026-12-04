/**
 * DRAWING THE ANIMALS (area H, M3.9; FA5). One instanced mesh a species and level: each animal is an instance, skinned in
 * the vertex shader from its species' pose texture (every frame of every clip, three texels a bone, baked once from the
 * GLB's clips), so a species costs one draw however many of it are near, and no bone is moved on the main thread. Two
 * levels on one vertex set; every shadow is drawn from the small one. One program for all of them: the coat's fine detail (fur, scale, barb, shell) is drawn in the
 * shader from the animal's own rest shape; no texture is shipped.
 */
import * as THREE from 'three';

export const CAP = 16;
const LOD0_M = 11, CAST_M = 22, CAST_TEXEL = 0.12;   // the full body this near; a shadow this near, in the maps whose texel is finer than this
// the sun's shadow bias (environment.js) is 0.00022 of the light's 2000 m range: 0.44 m along the light. An animal's shadow falls
// nearer than that, so it was lost (the standing gull at 7145635; the goat kept a strip). Its caster stands that much nearer the light.
const CAST_BIAS = 0.00021 * 2;   // in clip space (depth x 2)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _s2 = new THREE.Vector3(), _q2 = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const PARS = /* glsl */ `
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec3 aAnim;
uniform highp sampler2D uPose;
varying vec3 vFaunaRest;
mat4 faunaBone( float b, float row ) {
  int x = int( b + 0.5 ) * 3, y0 = int( row ); float f = row - float( y0 );
  vec4 a = texelFetch( uPose, ivec2( x, y0 ), 0 ), c = texelFetch( uPose, ivec2( x + 1, y0 ), 0 ), d = texelFetch( uPose, ivec2( x + 2, y0 ), 0 );
  if ( f > 0.001 ) { a = mix( a, texelFetch( uPose, ivec2( x, y0 + 1 ), 0 ), f ); c = mix( c, texelFetch( uPose, ivec2( x + 1, y0 + 1 ), 0 ), f ); d = mix( d, texelFetch( uPose, ivec2( x + 2, y0 + 1 ), 0 ), f ); }
  return mat4( a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0 );
}
mat4 faunaSkin( float row ) {
  mat4 m = faunaBone( skinIndex.x, row ) * skinWeight.x;
  if ( skinWeight.y > 0.0 ) m += faunaBone( skinIndex.y, row ) * skinWeight.y;
  if ( skinWeight.z > 0.0 ) m += faunaBone( skinIndex.z, row ) * skinWeight.z;
  if ( skinWeight.w > 0.0 ) m += faunaBone( skinIndex.w, row ) * skinWeight.w;
  return m;
}
`;
const SKIN = 'mat4 faunaM = faunaSkin( aAnim.x ); if ( aAnim.z < 0.999 ) faunaM = faunaSkin( aAnim.y ) * ( 1.0 - aAnim.z ) + faunaM * aAnim.z;\n';
const FRAG_PARS = /* glsl */ `
varying vec3 vFaunaRest; uniform float uDetail;
float fnH( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float fnN( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( fnH( i ), fnH( i + vec3( 1, 0, 0 ) ), f.x ), mix( fnH( i + vec3( 0, 1, 0 ) ), fnH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( fnH( i + vec3( 0, 0, 1 ) ), fnH( i + vec3( 1, 0, 1 ) ), f.x ), mix( fnH( i + vec3( 0, 1, 1 ) ), fnH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
// scales as cells round randomly placed seeds (the nearest and second-nearest seed): no two the same size or shape, no lattice
vec3 fnCell( vec3 p ) { vec3 i = floor( p ); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for ( int z = -1; z <= 1; z++ ) for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) {
    vec3 c = i + vec3( x, y, z ), o = vec3( fnH( c ), fnH( c + 17.3 ), fnH( c + 41.9 ) ); float d = length( c + o - p );
    if ( d < d1 ) { d2 = d1; d1 = d; id = fnH( c + 7.1 ); } else if ( d < d2 ) d2 = d; }
  return vec3( d1, d2, id ); }
`;
// the coat: fur lies back along the body, scales are rows, a barb runs off a feather's shaft; gone before it is a pixel
const FRAG_COLOR = /* glsl */ `
float fnPx = length( fwidth( vFaunaRest ) );
{
  float d = 1.0;
  if ( uDetail < 0.5 ) { float n = fnN( vFaunaRest * vec3( 620.0, 520.0, 130.0 ) ) * 0.65 + fnN( vFaunaRest * vec3( 190.0, 160.0, 46.0 ) ) * 0.35; d = mix( 1.0, 0.66 + 0.68 * n, 1.0 - smoothstep( 0.002, 0.009, fnPx ) ); }
  else if ( uDetail < 1.5 ) {
    // uneven scales: cells round random seeds, the space bent by a slow noise so their size drifts over the body, each its own
    // tone, the seams dark and thin; no bright centre (a lattice of light dots read as a mesh at be3362b, and at half strength at f7071e3)
    vec3 r = vFaunaRest * vec3( 200.0, 200.0, 170.0 );
    r += ( vec3( fnN( vFaunaRest * 31.0 ), fnN( vFaunaRest * 31.0 + 5.2 ), fnN( vFaunaRest * 31.0 + 9.7 ) ) - 0.5 ) * 2.4;
    vec3 w = fnCell( r ); float seam = smoothstep( 0.05, 0.2, w.y - w.x ), tone = 0.86 + 0.16 * w.z + 0.06 * ( fnN( vFaunaRest * 60.0 ) - 0.5 );
    d = mix( 1.0, tone * mix( 0.84, 1.0, seam ), 1.0 - smoothstep( 0.001, 0.0035, fnPx ) ); }
  else if ( uDetail < 2.5 ) { float n = fnN( vec3( vFaunaRest.x * 70.0, vFaunaRest.y * 70.0, vFaunaRest.z * 420.0 + vFaunaRest.x * 240.0 ) ); d = mix( 1.0, 0.9 + 0.2 * n, 1.0 - smoothstep( 0.002, 0.008, fnPx ) ); }
  else { float n = fnN( vFaunaRest * 520.0 ), q = fnN( vFaunaRest * 170.0 + 3.0 ); d = mix( 0.9, ( 0.5 + 0.62 * smoothstep( 0.2, 0.75, q ) ) * ( 0.8 + 0.4 * n ), 1.0 - smoothstep( 0.0015, 0.006, fnPx ) ); }
  diffuseColor.rgb *= d;
}
`;

function patch(mat, uPose, detail, depth = false) {
  const uDetail = { value: detail };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPose = uPose; sh.uniforms.uDetail = uDetail;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFaunaRest = position;\n${depth ? SKIN : ''}transformed = ( faunaM * vec4( transformed, 1.0 ) ).xyz;`);
    if (depth) { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\ngl_Position.z -= ${CAST_BIAS.toFixed(6)};`); return; }
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${SKIN}objectNormal = normalize( mat3( faunaM ) * objectNormal );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.14, 0.93, vColor.a );');
  };
  mat.customProgramCacheKey = () => (depth ? 'fauna-depth' : 'fauna');
  return mat;
}

/**
 * The soft dark where an animal meets the ground: a disc under it (its legs are thinner than a shadow-map texel, so the sun's
 * shadow alone left it floating). One instance an animal. It is drawn with the opaque things, after the ground (order 0) and
 * before the animals (2), pulled 0.4 m toward the camera: the drawn ground stands 2-3 cm over the terrain's height in places
 * (the Pans' salt hid the disc at cda74ab), and the animal drawn after it keeps its own legs clean.
 */
const CONTACT_M = 22, CONTACT_MESH = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
function contactMaterial() {
  const m = new THREE.MeshBasicMaterial({ name: 'fauna-contact', color: 0x000000, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDark; varying vec3 vContact;')
      .replace('#include <project_vertex>', 'vContact = vec3( position.xz, aDark );\n#include <project_vertex>\nmvPosition.xyz *= 1.0 - min( 0.5, 0.4 / length( mvPosition.xyz ) ); gl_Position = projectionMatrix * mvPosition;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vContact;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float cr = 1.0 - min( 1.0, length( vContact.xy ) ); diffuseColor.a = vContact.z * cr * cr * ( 3.0 - 2.0 * cr ); }');
  };
  m.customProgramCacheKey = () => 'fauna-contact';
  return m;
}

const nextFrame = () => new Promise((r) => { let d = false; const go = () => { if (!d) { d = true; r(); } }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go); setTimeout(go, 50); });

/** Bake a GLB's clips into a pose texture: rows are frames, three texels a bone. Sliced over frames. */
async function bakePoses(gltf, skinned, fps = 24) {
  const bones = skinned.skeleton.bones, inv = skinned.skeleton.boneInverses, clips = {}, rows = [];
  const mixer = new THREE.AnimationMixer(gltf.scene);
  let t0 = performance.now();
  // a row of no clip is never made: the bind pose is not in the texture at all (FA3: 0 frames in the bind pose)
  for (const c of gltf.animations) {
    const n = Math.max(2, Math.round(c.duration * fps)) + 1;
    clips[c.name] = { start: rows.length, n, s: c.duration, loop: c.userData?.loop !== false && c.name !== 'death' };
    const act = mixer.clipAction(c); act.play();
    for (let i = 0; i < n; i++) {
      // the action's own time, set straight: a loop's last frame is its first again
      act.time = Math.min(c.duration - 1e-5, (i / (n - 1)) * c.duration); mixer.update(0);
      gltf.scene.updateMatrixWorld(true);
      const row = new Float32Array(bones.length * 12);
      for (let b = 0; b < bones.length; b++) { const e = _m.multiplyMatrices(bones[b].matrixWorld, inv[b]).elements; row.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], b * 12); }
      rows.push(row);
      if (performance.now() - t0 > 3) { await nextFrame(); t0 = performance.now(); }
    }
    act.stop(); mixer.uncacheAction(c);
  }
  const W = bones.length * 3, data = new Float32Array(W * 4 * rows.length);
  rows.forEach((r, i) => data.set(r, i * W * 4));
  const tex = new THREE.DataTexture(data, W, rows.length, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, clips, bytes: data.byteLength };
}

/** One species ready to draw. */
export class SpeciesDraw {
  constructor(sp, parent = null) { this.sp = sp; this.parent = parent; this.ready = false; this.lod = []; this.n = [0, 0]; this.cast = 0; this.contacts = 0; }

  async load(ctx, url) {
    const gltf = await ctx.assets.loader.loadAsync(url);
    const found = {};
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) found[/lod1/.test(o.name) || /lod1/.test(o.parent?.name || '') ? 1 : 0] = o; });
    const { tex, clips, bytes } = await bakePoses(gltf, found[0]);
    this.clips = clips; this.tex = tex;
    const uPose = { value: tex };
    this.mat = patch(new THREE.MeshStandardMaterial({ name: `fauna-${this.sp.id}`, vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.FrontSide }), uPose, this.sp.detail);
    this.depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uPose, this.sp.detail, true);
    this.group = new THREE.Group(); this.group.name = `fauna-${this.sp.id}`;
    this.tris = [];
    for (let k = 0; k < 2; k++) {
      const geo = found[k].geometry, im = new THREE.InstancedMesh(geo, this.mat, CAP);
      const g2 = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g2.setAttribute(n, a);
      // the near level's index holds the far level's after its own: its shadow draws those (one vertex set)
      const far = found[1].geometry, n0 = geo.index.count, n1 = far.index.count, shares = k === 0 && far.attributes.position.count === geo.attributes.position.count;
      if (shares) { const ix = new geo.index.array.constructor(n0 + n1); ix.set(geo.index.array, 0); ix.set(far.index.array, n0); g2.setIndex(new THREE.BufferAttribute(ix, 1)); g2.setDrawRange(0, n0); } else g2.setIndex(geo.index);
      const an = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); an.setUsage(THREE.DynamicDrawUsage); g2.setAttribute('aAnim', an);
      im.geometry = g2; im.name = `fauna-${this.sp.id}-lod${k}`; im.count = 0; im.frustumCulled = false; im.visible = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.customDepthMaterial = this.depth;
      // the engine ranks casters by the distance to their bounding sphere, and an instanced mesh stands at the origin: without
      // a sphere that reaches everywhere it was taken off the list, and no animal had a shadow (seen at 6e39e69). end()
      // takes it off the list while nothing in it casts.
      g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); this.casts = true;
      im.castShadow = false;
      im.onBeforeShadow = (_r, _o, _c, cam, _g, _d) => {
        im.count = (cam.right - cam.left) > CAST_TEXEL * 2048 ? 0 : k ? this.cast : this.n[0];
        if (shares) g2.setDrawRange(n0, n1);
      };
      im.onAfterShadow = () => { im.count = this.n[k]; if (shares) g2.setDrawRange(0, n0); };
       im.receiveShadow = true; im.renderOrder = 2; im.userData.__calShadow = 1; im.raycast = () => {};
      this.lod.push({ im, an }); this.group.add(im); this.tris.push(n0 / 3);
    }
    const cg = new THREE.BufferGeometry(); cg.setIndex(CONTACT_MESH.index); for (const k of ['position', 'normal', 'uv']) cg.setAttribute(k, CONTACT_MESH.attributes[k]);
    this.dark = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); this.dark.setUsage(THREE.DynamicDrawUsage); cg.setAttribute('aDark', this.dark);
    this.contact = new THREE.InstancedMesh(cg, contactMaterial(), CAP); Object.assign(this.contact, { name: `fauna-${this.sp.id}-contact`, count: 0, frustumCulled: false, visible: false, castShadow: false, receiveShadow: false, renderOrder: 1, raycast() {} });
    this.contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.contact.userData.__calShadow = 1; this.group.add(this.contact);
    let vb = 0; for (const a of Object.values(this.lod[0].im.geometry.attributes)) vb += a.array.byteLength; for (const l of this.lod) vb += l.im.geometry.index.array.byteLength;
    this.residentBytes = bytes + vb;
    ctx.environment?.registerMaterial?.(this.mat);
    // one instance of each level in the group while the program is linked off the frame, then back to none
    for (const l of this.lod) { l.im.count = 1; l.im.visible = true; l.im.setMatrixAt(0, _m.identity()); }
    this.contact.count = 1; this.contact.visible = true; this.contact.setMatrixAt(0, _m.identity());
    const s = new THREE.Group(); s.add(this.group);
    await ctx.engine?.compileOffFrame?.(s, { timeoutMs: 8000 });
    ctx.renderer?.initTexture?.(tex);
    for (const l of this.lod) { l.im.count = 0; l.im.visible = false; }
    this.contact.count = 0; this.contact.visible = false;
    s.remove(this.group);
    (this.parent || ctx.scene).add(this.group);
    this.ready = true;
    return this;
  }

  begin() { this.n[0] = this.n[1] = this.cast = this.contacts = 0; }

  row(clip, t) { const c = this.clips[clip] || this.clips.idle; return c.start + t * (c.n - 1); }

  add(a, dist) {
    const k = dist < LOD0_M ? 0 : 1, L = this.lod[k];
    let i = this.n[k];
    if (i >= CAP) return false;
    this.n[k]++;
    // the ones that cast stand first in the far level's list: the one in their way moves to the end
    if (k && dist < CAST_M) { const j = this.cast++; if (j !== i) { L.im.getMatrixAt(j, _m); L.im.setMatrixAt(i, _m); L.an.setXYZ(i, L.an.getX(j), L.an.getY(j), L.an.getZ(j)); i = j; } }
    _e.set(a.pitch, a.heading, a.roll); _q.setFromEuler(_e); _p.set(a.x, a.y, a.z);
    L.im.setMatrixAt(i, _m.compose(_p, _q, _s));
    L.an.setXYZ(i, this.row(a.clip, a.ct), a.prev ? this.row(a.prev, a.pt) : 0, a.prev ? a.blend * a.blend * (3 - 2 * a.blend) : 1);
    return true;
  }

  /** Its contact disc: at its feet, lying along the ground's normal `n` (null: along the animal's own). */
  ground(a, dist, n) {
    const c = this.sp.contact, i = this.contacts;
    if (!c || i >= CAP || dist > CONTACT_M) return;
    this.contacts++;
    _e.set(n ? 0 : a.pitch, a.heading, n ? 0 : a.roll); _q.setFromEuler(_e);
    if (n) _q.premultiply(_q2.setFromUnitVectors(_up, n));
    _p.set(0, 0.01, c.z || 0).applyQuaternion(_q); _p.x += a.x; _p.y += a.y; _p.z += a.z;
    this.contact.setMatrixAt(i, _m.compose(_p, _q, _s2.set(c.w, 1, c.l)));
    this.dark.setX(i, c.k * Math.min(1, (CONTACT_M - dist) / 6));
  }

  end() {
    { const n = this.contacts, c = this.contact; c.visible = n > 0; if (n || c.count) { c.count = n; c.instanceMatrix.needsUpdate = true; this.dark.needsUpdate = true; } }
    for (let k = 0; k < 2; k++) { const { im, an } = this.lod[k], n = this.n[k]; im.visible = n > 0; im.castShadow = this.casts && (k ? this.cast : n) > 0; if (!n && !im.count) continue; im.count = n; im.instanceMatrix.needsUpdate = true; an.needsUpdate = true; }
  }

  dispose() { this.group?.removeFromParent(); for (const l of this.lod) l.im.geometry.dispose(); if (this.contact) { this.contact.geometry.dispose(); this.contact.material.dispose(); } this.mat?.dispose(); this.depth?.dispose(); this.tex?.dispose(); this.ready = false; }
}
