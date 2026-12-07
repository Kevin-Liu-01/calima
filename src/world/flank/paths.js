/**
 * THE FLANK'S FOOTPATHS (Milestone 4 wave 2 look, area D; fix round after the wave 8 check at 2861b9b0). The blockout
 * draws each trail as a pale grey deck (src/world/blockout/index.js trails()); from F82-sea those decks read as "white
 * flat cards on the bench". The Flank's look folds its decks away (./region.js) and lays this in their place: a trodden
 * path of packed grey ash, 3 m wide with soft, broken edges, lying on the ground along each Flank trail's line.
 *
 *   buildPaths(ctx, tex)  ->  { mesh, stats, dispose() }
 *
 * Only the drawing changes. The trails as data (src/world/blockout/trails-data.js) and the walk on their decks are as
 * before. Where a deck stands off the island's ground (the trails are not cut into the ground yet: wave 2 work of the
 * recipe's Flank rows), the path lies on the ground under it. One draw; nothing is emissive.
 */
import * as THREE from 'three';
import { TRAILS, TRAIL_HALF_M } from '../blockout/trails.js';
import { GROUND_SCANS, GROUND_LIGHT_GLSL } from './materials.js';

/** The look: the path's half width with its soft edge (m), how far apart its cross rows are (m), its colour. */
export const PATH = Object.freeze({ half: TRAIL_HALF_M + 0.6, step: 1.0, lift: 0.05, colour: [0.2, 0.19, 0.18], sat: 0.15 });

/** The Flank's trails (the island's west side: every point west of x -100). */
export const FLANK_TRAILS = Object.freeze(TRAILS.filter((t) => t.pts[0][0] < -100));

const f = (v) => Number(v).toFixed(4);

function pathMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.name = 'flank-path';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { fpA: { value: tex.groundA } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPath;\nvarying vec2 vFpK;\nvarying vec3 vFpW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFpK = aPath;\nvFpW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray fpA;
varying vec2 vFpK;
varying vec3 vFpW;
vec3 fpDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float fpH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fpNz(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(fpH(i), fpH(i + vec2(1, 0)), q.x), mix(fpH(i + vec2(0, 1)), fpH(i + vec2(1, 1)), q.x), q.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = vFpW.xz;
  vec4 g = texture(fpA, vec3(p / ${f(GROUND_SCANS.tile.grit * 0.6)}, 0.0));
  vec3 c = fpDec(g.rgb);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, ${f(PATH.sat)});
  // packed fine ash, smoother and paler than the grit around it; the scan's stones show through in patches
  c = mix(vec3(${PATH.colour.map(f).join(', ')}) * (0.85 + 0.3 * g.a), c * 0.9, 0.35 + 0.3 * fpNz(p * 0.4));
  // two worn lines where feet go most, a little darker
  float across = abs(vFpK.x);
  c *= 1.0 - 0.12 * smoothstep(0.25, 0.05, abs(across - 0.32));
  diffuseColor.rgb = c;
  // soft, broken edges: the path thins out into the ground
  float e = 1.0 - across + 0.22 * (fpNz(p * 0.7) - 0.5) + 0.12 * (fpNz(p * 2.3) - 0.5);
  diffuseColor.a = smoothstep(0.08, 0.42, e) * vFpK.y;
}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${GROUND_LIGHT_GLSL}`);
  };
  m.customProgramCacheKey = () => 'cal-flank-path-1';
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain.getHeight)
 * @param {{ groundA: THREE.Texture }} tex
 */
export function buildPaths(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const pos = [], nrm = [], k = [], idx = [];
  const COLS = 7;
  for (const t of FLANK_TRAILS) {
    // the line resampled every PATH.step m
    const line = [];
    for (let i = 1; i < t.pts.length; i++) {
      const [ax, , az] = t.pts[i - 1], [bx, , bz] = t.pts[i];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / PATH.step));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) line.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
    }
    const base = pos.length / 3;
    line.forEach(([x, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      // the path fades in over its first and last 4 m
      const endK = Math.min(1, i / 4, (line.length - 1 - i) / 4);
      for (let c = 0; c < COLS; c++) {
        const u = (c / (COLS - 1)) * 2 - 1, X = x - dz * u * PATH.half, Z = z + dx * u * PATH.half;
        const y = ground(X, Z);
        const hx = ground(X + 0.5, Z) - ground(X - 0.5, Z), hz = ground(X, Z + 0.5) - ground(X, Z - 0.5);
        const nl = Math.hypot(hx, 1, hz);
        pos.push(X, y + PATH.lift, Z); nrm.push(-hx / nl, 1 / nl, -hz / nl); k.push(u, endK);
      }
    });
    for (let i = 0; i + 1 < line.length; i++) for (let c = 0; c + 1 < COLS; c++) {
      const a = base + i * COLS + c, b = a + COLS;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aPath', new THREE.Float32BufferAttribute(k, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = pathMaterial(tex);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'flank-paths';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = 0;
  mesh.raycast = () => {};
  const bytes = pos.length * 4 + nrm.length * 4 + k.length * 4 + idx.length * 4;
  return { mesh, material: mat, stats: { trails: FLANK_TRAILS.length, vertices: pos.length / 3, triangles: idx.length / 3, bytes },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}
