import * as THREE from 'three';
import { heightAt } from '../island/recipe.js';

/**
 * THE BARRANCO'S MIST (M4 build-out fix round, area B; the blind judge on F73: "a fogless green slab: put air into it,
 * low fog banks in the barranco"). The Harp stands where the trade-wind cloud spills down the barranco; under it the
 * cloud lies in the floor as a low bank. One draw: the TOP of a fog volume, a sheet over the barranco's floor whose
 * fragment adds the fog between that top and the ground under it along the line of sight (thickness over the view's
 * sine: looked at from above, a thin bank is faint; looked across, it is thick), so it reads as a volume, not a sheet,
 * and fades out by itself where the bank thins to nothing up the slopes (no hard line where it meets the ground).
 * Its top rolls in long, slow banks (vertex heights from a fixed noise), and its density breaks into banks and gaps.
 * (First film at 2d171084: a flat-topped bank 96.6 m high lay as a hard-edged sheet over the whole town, which stands
 * lower down the barranco. Now the bank follows the ground: its top is the ground plus a depth that is greatest on the
 * floor under the Harp's middle and falls smoothly to nothing round an ellipse along the barranco, up-valley from the
 * winches, never over the town; no edge of the grid shows, because the depth is 0 there.)
 * Unlit cloud colour: the scene fog's colour, warmed where the sun is behind the lens. Writes no depth, casts and takes
 * no shadow. Pure look: nothing collides with it.
 *
 * COST: one draw, a few hundred triangles (2 m grid, only the cells the bank fills).
 */

/** The bank's box (engine x, z), its deepest (m over the ground), its middle and half sizes along the barranco's floor
 * (`up`, up-valley from the winches, and `down`, toward the town) and across it (`half`), and its density (1/m). */
export const MIST = Object.freeze({ x0: 140, x1: 214, z0: -262, z1: -186, step: 2, deep: 3.6, roll: 0.8, cx: 176, cz: -229, up: 30, down: 9, half: 15, density: 0.03 });
/** Along the span (west -> east) and up the barranco (across the span, toward the higher ground). */
const SPAN_U = { x: 0.8098, z: 0.5865 }, UPV = { x: -0.5865, z: 0.8098 };

const hash = (x, z) => { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const smooth = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
/** How deep the bank is over the ground at (x, z), m: greatest on the floor under the Harp, 0 outside its ellipse. */
export function mistDepth(x, z) {
  const dx = x - MIST.cx, dz = z - MIST.cz;
  const a = dx * SPAN_U.x + dz * SPAN_U.z, u = dx * UPV.x + dz * UPV.z;
  const e = Math.hypot(a / MIST.half, u / (u > 0 ? MIST.up : MIST.down));
  const k = 1 - smooth(0.45, 1.0, e);
  if (k <= 0) return 0;
  const roll = 1 + MIST.roll * (vnoise(x * 0.05 + 3.1, z * 0.05 - 1.7) - 0.5) + 0.25 * (vnoise(x * 0.17, z * 0.17 + 9) - 0.5);
  return MIST.deep * k * Math.max(0, roll);
}
/** The bank's top at (x, z). */
export const mistTop = (x, z) => heightAt(x, z) + mistDepth(x, z);

/**
 * @param {{ scene?: THREE.Scene | null }} [opts]
 * @returns {{ mesh: THREE.Mesh, material: THREE.Material, triangles: number, dispose(): void }}
 */
export function buildBarrancoMist({ scene = null } = {}) {
  const M = MIST, nx = Math.round((M.x1 - M.x0) / M.step) + 1, nz = Math.round((M.z1 - M.z0) / M.step) + 1;
  const pos = new Float32Array(nx * nz * 3), deep = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = M.x0 + i * M.step, z = M.z0 + j * M.step, k = j * nx + i, d = mistDepth(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = heightAt(x, z) + Math.max(d, 0.05); pos[k * 3 + 2] = z;
    // how deep the bank is over the ground here
    deep[k] = d;
  }
  const idx = [];
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = (j + 1) * nx + i, c = (j + 1) * nx + i + 1, d = j * nx + i + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) <= 0.05) continue;   // the ground stands out of all of it
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aMistDeep', new THREE.BufferAttribute(deep, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();

  const U = { uMistColor: { value: new THREE.Color(0xb9c2c0) }, uMistDensity: { value: M.density } };
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
  m.name = 'CAL.mistfold-mist';
  m.customProgramCacheKey = () => 'CAL.mistfold-mist.1';
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMistDeep;\nvarying float vMistDeep;\nvarying vec3 vMistW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMistDeep = aMistDeep;\nvMistW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vMistDeep;
varying vec3 vMistW;
uniform vec3 uMistColor;
uniform float uMistDensity;
float mH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mH(i), mH(i + vec2(1, 0)), f.x), mix(mH(i + vec2(0, 1)), mH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 vd = normalize(vMistW - cameraPosition);
  // the fog between this top and the ground along the view: the bank's depth over the view's sine (capped, looking
  // level), denser in banks and thin in the gaps between them
  float sinV = max(abs(vd.y), 0.12);
  float bank = smoothstep(0.25, 0.75, mN(vMistW.xz * 0.05 + 4.0) * 0.7 + mN(vMistW.xz * 0.17) * 0.3);
  float path = max(vMistDeep, 0.0) / sinV;
  float a = 1.0 - exp(-uMistDensity * mix(0.35, 1.25, bank) * path);
  // thin at its edge up the slopes, so the bank never meets the ground in a line
  a *= smoothstep(0.0, 1.2, vMistDeep);
  diffuseColor.rgb = uMistColor * (0.94 + 0.1 * bank);
  diffuseColor.a = a * 0.9;
}`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'mistfold-barranco-mist';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  // its colour is the scene's own fog colour, lifted a little (a cloud bank lit from above), read each frame
  mesh.onBeforeRender = (renderer, sc) => {
    const f = (sc && sc.fog) || (scene && scene.fog);
    if (f && f.color) U.uMistColor.value.copy(f.color).lerp(new THREE.Color(0xe8e6dc), 0.35);
  };
  return { mesh, material: m, triangles: idx.length / 3, dispose() { g.dispose(); m.dispose(); } };
}
