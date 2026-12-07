/**
 * THE PINNED CLIFF'S ANCHOR HEADS AND CABLES, FINISHED (Milestone 4 wave 2 look, area D: DF3). The twelve anchors are
 * data in src/world/sites/pinned-layout.js (ANCHORS: centre, the wall's outward normal, radius 1.5 m, the cable's sea
 * end); this file draws them.
 *
 *   buildAnchors(ctx, { ground })  ->  { group, heads, cables, stats, dispose() }
 *
 * ONE HEAD (`anchorHeadGeometry`, shared by all twelve: one instanced draw): a cast bronze disc 3.0 m across, bolted to
 * the rock. Its back plate lies on the rock; a raised rim; a slightly domed face with six radial ribs; twelve bolt heads
 * on a ring; a boss in the middle; a cast eye under the boss that the cable is shackled to. Its disc (the rim's middle)
 * stands where the data puts the centre: the back lies 0.15 m behind it, on the face.
 *
 * THE CABLES (`cableCurve`; one draw for all twelve): wire rope 0.13 m thick from each eye, out from the face onto the
 * cable line (0.7 m out from the plain face, clear of every band), down to the foot, over the bench to its sea end. On
 * the bench a cable lies ON the ground (half sunk in the grit), wandering a little from the straight line and buried for
 * a few metres here and there, so it reads as an old cable dragged out to sea, not a rail.
 *
 * BRONZE WITH VERDIGRIS (DF3), one material for heads and cables: bare bronze (dark, a little metallic) where the face is
 * sheltered and rubbed; pale blue-green verdigris on the tops of every relief, in streaks running down from the bolts
 * and the boss (rain), and in patches. The rope's lay (three strands twisted) is drawn from its own texture coordinates.
 * Nothing is emissive.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANCHORS, ANCHOR_DISC_R, RELIEF, BATTER, FOOT_Y, wallColumnAt } from '../sites/pinned-layout.js';

/** The head's numbers (m). The disc is ANCHOR_DISC_R (1.5) in radius. */
export const HEAD = Object.freeze({ back: 0.15, rimH: 0.27, faceH: 0.2, boss: 0.36, bossH: 0.46, bolts: 12, boltR: 1.16, ribs: 6, eyeR: 0.19, eyeTube: 0.065 });
/** The cable (m): its thickness, how far out from the plain face it runs down the wall, how deep it lies in the ground. */
export const CABLE = Object.freeze({ r: 0.065, out: Math.max(...RELIEF) + 0.25, sink: 0.035, wander: 0.9, step: 0.6 });

const _up = new THREE.Vector3(0, 1, 0);

/** The head as one geometry, in its own frame: the disc lies in x-y, its face looks along +z, its back at z = 0. */
export function anchorHeadGeometry() {
  const R = ANCHOR_DISC_R, parts = [];
  // the plate, rim, face and boss as one turned profile (r, z)
  const prof = [[0, 0], [R, 0], [R, 0.2], [R - 0.03, HEAD.rimH], [R - 0.12, HEAD.rimH - 0.01], [R - 0.17, HEAD.faceH],
    [1.0, HEAD.faceH + 0.015], [0.6, HEAD.faceH + 0.03], [HEAD.boss + 0.05, HEAD.faceH + 0.035], [HEAD.boss, HEAD.faceH + 0.09],
    [HEAD.boss - 0.03, HEAD.bossH - 0.03], [HEAD.boss - 0.08, HEAD.bossH], [0, HEAD.bossH]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 40);
  lathe.rotateX(Math.PI / 2);   // the lathe turns round y and its height runs up y: lay it along +z
  parts.push(lathe);
  // six radial ribs on the face
  for (let i = 0; i < HEAD.ribs; i++) {
    const a = (i / HEAD.ribs) * Math.PI * 2 + Math.PI / 6;
    const b = new THREE.BoxGeometry(R - 0.2 - HEAD.boss, 0.09, 0.07);
    b.translate(HEAD.boss + (R - 0.2 - HEAD.boss) / 2, 0, HEAD.faceH + 0.05);
    b.rotateZ(a);
    parts.push(b);
  }
  // twelve bolt heads (hexagonal) on a ring, each with a washer
  for (let i = 0; i < HEAD.bolts; i++) {
    const a = (i / HEAD.bolts) * Math.PI * 2;
    const x = HEAD.boltR * Math.cos(a), y = HEAD.boltR * Math.sin(a);
    const washer = new THREE.CylinderGeometry(0.1, 0.1, 0.025, 12); washer.rotateX(Math.PI / 2); washer.translate(x, y, HEAD.faceH + 0.02);
    const bolt = new THREE.CylinderGeometry(0.065, 0.065, 0.07, 6); bolt.rotateX(Math.PI / 2); bolt.rotateZ(a); bolt.translate(x, y, HEAD.faceH + 0.065);
    parts.push(washer, bolt);
  }
  // the cast eye under the boss (a ring standing out from the face, opening down the wall)
  const eye = new THREE.TorusGeometry(HEAD.eyeR, HEAD.eyeTube, 8, 18);
  eye.rotateY(Math.PI / 2); eye.translate(0, -HEAD.boss - 0.12, HEAD.faceH + 0.12);
  parts.push(eye);
  const lug = new THREE.BoxGeometry(0.16, 0.24, 0.16); lug.translate(0, -HEAD.boss + 0.02, HEAD.faceH + 0.1);
  parts.push(lug);
  // merge (positions and normals only), then shift so the back is 0.15 m behind the data's centre
  let n = 0;
  for (const p of parts) n += (p.index ? p.index.count : p.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count;
    if (g !== p) g.dispose(); p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.translate(0, 0, -HEAD.back);
  const w = mergeVertices(g, 1e-5); g.dispose();
  w.computeBoundingSphere();
  return w;
}

/** Where the head's eye is in its own frame (the cable starts here). */
export const EYE_LOCAL = Object.freeze({ x: 0, y: -HEAD.boss - 0.12 - HEAD.eyeR, z: HEAD.faceH + 0.12 - HEAD.back });

/** The head's placement: centre at the data's centre, face along the wall's normal, 'up' as near world up as it goes. */
export function headMatrix(a) {
  const nz = new THREE.Vector3(a.normal.x, a.normal.y, a.normal.z).normalize();
  const nx = new THREE.Vector3().crossVectors(_up, nz).normalize();
  const ny = new THREE.Vector3().crossVectors(nz, nx).normalize();
  return new THREE.Matrix4().makeBasis(nx, ny, nz).setPosition(a.x, a.y, a.z);
}

const hash = (i, s) => { let h = Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise1 = (t, s) => { const i = Math.floor(t), u = t - i, k = u * u * (3 - 2 * u); return hash(i, s) * (1 - k) + hash(i + 1, s) * k; };

/**
 * The cable of anchor `a` as points (world): from its eye, out to the cable line, down the face, over the foot, and on
 * the ground to its sea end (wandering by up to CABLE.wander off the straight line, zero at both ends; buried for a few
 * metres in places). `ground(x, z)` is the drawn ground's height.
 */
export function cablePoints(a, ground, i = 0) {
  const M = headMatrix(a), eye = new THREE.Vector3(EYE_LOCAL.x, EYE_LOCAL.y, EYE_LOCAL.z).applyMatrix4(M);
  const col = wallColumnAt(a.z);
  const cx = (y) => col.x0 + (y - FOOT_Y) * BATTER - CABLE.out;
  const pts = [eye.clone()];
  const yA = eye.y - 0.5;
  pts.push(new THREE.Vector3(cx(yA), yA, a.z));
  const yFootG = ground(cx(FOOT_Y), a.z);
  const yFoot = Math.max(yFootG, col.yBottom) + CABLE.r;
  for (let y = yA - 2; y > yFoot + 1; y -= 2) pts.push(new THREE.Vector3(cx(y), y, a.z));
  pts.push(new THREE.Vector3(cx(yFoot + 0.6), yFoot + 0.6, a.z));
  // the foot: it bends out onto the ground over 2 m
  let x0 = cx(yFoot) - 1.2;
  pts.push(new THREE.Vector3(x0, ground(x0, a.z) + 0.25, a.z));
  x0 -= 1.2;
  const end = a.seaEnd, L = Math.hypot(end.x - x0, end.z - a.z);
  const ux = (end.x - x0) / L, uz = (end.z - a.z) / L, px = -uz, pz = ux;
  const n = Math.ceil(L / CABLE.step);
  for (let k = 0; k <= n; k++) {
    const t = k / n, d = t * L;
    // the wander: a smooth side offset, none at either end
    const env = Math.sin(Math.PI * t);
    const side = CABLE.wander * env * (2 * vnoise1(d / 22, 10 + i) - 1 + 0.5 * (2 * vnoise1(d / 7, 30 + i) - 1));
    const x = x0 + ux * d + px * side, z = a.z + uz * d + pz * side;
    // buried in places: under the grit for a few metres (each cable its own stretches)
    const bury = Math.max(0, (vnoise1(d / 9, 50 + i) - 0.62) / 0.38);
    const g = ground(x, z);
    const y = Math.max(g, -0.6) + CABLE.r - CABLE.sink - bury * (CABLE.r * 2.6);
    pts.push(new THREE.Vector3(x, y, z));
  }
  // into the sea: on down the sea floor a few metres past the sea end
  const xs = end.x + ux * 4, zs = end.z + uz * 4;
  pts.push(new THREE.Vector3(xs, Math.min(ground(xs, zs), -0.4), zs));
  return pts;
}

/** One tube along points: its own u along the length (m) and v round it (0..1), for the rope's lay. */
function tube(points, r, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const len = curve.getLength(), seg = Math.max(8, Math.ceil(len / 0.8));
  const g = new THREE.TubeGeometry(curve, seg, r, radial, false);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len);
  return g;
}

/**
 * The bronze material (heads and cables): bare cast bronze, verdigris on top of each relief, in streaks below the bolts
 * and in patches; the rope's three strands on the cables (aRope 1).
 */
export function bronzeMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.35 });
  m.name = 'flank-bronze';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aRope;\nvarying float vRope;\nvarying vec3 vBrW;\nvarying vec3 vBrN;\nvarying vec2 vBrUv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRope = aRope;
#ifdef USE_INSTANCING
vBrW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vBrN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
vBrW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vBrN = normalize(mat3(modelMatrix) * objectNormal);
#endif
vBrUv = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vRope;
varying vec3 vBrW;
varying vec3 vBrN;
varying vec2 vBrUv;
float brH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float brN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(brH(i), brH(i + vec2(1, 0)), q.x), mix(brH(i + vec2(0, 1)), brH(i + vec2(1, 1)), q.x), q.y); }
float brV;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 nW = normalize(vBrN);
  // along the wall (z) and up it (y): rain streaks run down
  vec2 p = vec2(vBrW.z + vBrW.x * 0.3, vBrW.y);
  float streak = brN(vec2(p.x * 7.0, p.y * 0.6)) * 0.65 + brN(vec2(p.x * 19.0, p.y * 1.4)) * 0.35;
  float pch = brN(p * 1.7 + 3.0) * 0.6 + brN(p * 5.3) * 0.4;
  float top = smoothstep(0.1, 0.7, nW.y);
  // (eye round 2, 3ed839b6: the heads read as bright orange shields; old bronze on a sea cliff is mostly green and dark)
  float v = clamp(0.6 * top + 0.8 * smoothstep(0.4, 0.8, streak) + 0.7 * smoothstep(0.35, 0.75, pch) + 0.05, 0.0, 1.0);
  // the cable: verdigris in the rope's grooves and over its top; the lay's three strands
  float lay = fract(vBrUv.y * 3.0 + vBrUv.x / 0.42);
  float groove = 1.0 - smoothstep(0.0, 0.18, min(lay, 1.0 - lay));
  float onGround = smoothstep(1.5, 0.3, vBrW.y - 0.0);
  v = mix(v, clamp(0.35 + 0.5 * groove + 0.3 * top + 0.3 * smoothstep(0.55, 0.8, pch) - 0.3 * onGround, 0.0, 1.0), vRope);
  brV = v;
  vec3 bronze = vec3(0.13, 0.075, 0.035);
  vec3 dark = vec3(0.05, 0.035, 0.025);
  vec3 verd = vec3(0.12, 0.26, 0.2);
  vec3 c = mix(bronze, dark, 0.45 * brN(p * 3.1 + 7.0));
  c = mix(c, verd * (0.8 + 0.35 * pch), v);
  c *= mix(1.0, 0.55 + 0.45 * smoothstep(0.1, 0.5, min(lay, 1.0 - lay) * 2.0), vRope);
  // dust and grit on the cable where it lies on the bench
  c = mix(c, vec3(0.07, 0.06, 0.055), vRope * onGround * 0.7);
  diffuseColor.rgb = c;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.5, 0.92, brV);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.4, 0.0, brV);');
  };
  m.customProgramCacheKey = () => 'cal-flank-bronze-3';
  return m;
}

/**
 * Build the twelve heads (one instanced draw) and their cables (one draw).
 * @param {object} ctx   the game's context (terrain)
 * @param {{ ground?: (x: number, z: number) => number }} [opts]
 */
export function buildAnchors(ctx, { ground = null } = {}) {
  const G = ground ?? (ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0);
  const group = new THREE.Group(); group.name = 'flank-anchors';
  const mat = bronzeMaterial();
  const headGeo = anchorHeadGeometry();
  headGeo.setAttribute('aRope', new THREE.BufferAttribute(new Float32Array(headGeo.attributes.position.count), 1));
  if (!headGeo.attributes.uv) headGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(headGeo.attributes.position.count * 2), 2));
  const heads = new THREE.InstancedMesh(headGeo, mat, ANCHORS.length);
  heads.name = 'flank-anchor-heads';
  ANCHORS.forEach((a, i) => heads.setMatrixAt(i, headMatrix(a)));
  heads.instanceMatrix.needsUpdate = true;
  heads.computeBoundingSphere();
  heads.castShadow = true; heads.receiveShadow = true;
  group.add(heads);
  // the cables, one geometry
  const tubes = ANCHORS.map((a, i) => tube(cablePoints(a, G, i), CABLE.r));
  let n = 0, ni = 0;
  for (const t of tubes) { n += t.attributes.position.count; ni += t.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), rope = new Float32Array(n).fill(1);
  const idx = n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const t of tubes) {
    const c = t.attributes.position.count;
    pos.set(t.attributes.position.array, o * 3); nor.set(t.attributes.normal.array, o * 3); uv.set(t.attributes.uv.array, o * 2);
    const I = t.index.array; for (let k = 0; k < I.length; k++) idx[oi + k] = I[k] + o;
    o += c; oi += I.length; t.dispose();
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  cg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  cg.setAttribute('aRope', new THREE.BufferAttribute(rope, 1));
  cg.setIndex(new THREE.BufferAttribute(idx, 1));
  cg.computeBoundingSphere();
  const cables = new THREE.Mesh(cg, mat);
  cables.name = 'flank-anchor-cables';
  cables.castShadow = true; cables.receiveShadow = true;
  group.add(cables);
  const bytes = (g) => { let b = g.index ? g.index.array.byteLength : 0; for (const a of Object.values(g.attributes)) b += a.array.byteLength; return b; };
  const stats = {
    heads: ANCHORS.length, headTriangles: headGeo.index ? headGeo.index.count / 3 : headGeo.attributes.position.count / 3,
    cableTriangles: idx.length / 3, bytes: bytes(headGeo) + bytes(cg) + ANCHORS.length * 64,
  };
  return {
    group, heads, cables, material: mat, stats,
    dispose() { group.removeFromParent(); headGeo.dispose(); cg.dispose(); mat.dispose(); heads.dispose?.(); },
  };
}
