/** THE JAMEO POOL'S STAND-IN MESH (area H; ./jameo.js says why): one rock basin and one disc of dark water; 0 bytes shipped. */
import * as THREE from 'three';
import { POOL, poolLevel, rockTop, crabStand } from './jameo.js';

const PARS = /* glsl */ `
varying vec3 vPoolP;
float plH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float plN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( plH( i ), plH( i + vec2( 1, 0 ) ), f.x ), mix( plH( i + vec2( 0, 1 ) ), plH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float plF( vec2 p ) { return plN( p * 9.0 ) * 0.4 + plN( p * 27.0 + 7.0 ) * 0.35 + plN( p * 83.0 - 3.0 ) * 0.25; }
`;
/** Basalt: pits and grain in the colour and the normal, wet (dark, smooth) at the water's edge. */
function basalt() {
  const m = new THREE.MeshStandardMaterial({ name: 'fauna-pool-rock', color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoolP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoolP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float plG = plF( vPoolP.xz + vPoolP.y * vec2( 0.7, 0.4 ) ), plWet = ( 1.0 - smoothstep( 0.0, 0.05, vPoolP.y + 0.02 * plG ) ) * ( 1.0 - smoothstep( 0.75, 0.9, length( vPoolP.xz ) ) );
diffuseColor.rgb *= mix( vec3( 0.016, 0.0155, 0.015 ), vec3( 0.062, 0.056, 0.05 ), plG * plG * 1.3 ) * mix( 1.0, 0.5, plWet );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.95, 0.35, plWet );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx( vViewPosition ), py = dFdy( vViewPosition ); float hx = dFdx( plG ) * 0.016, hy = dFdy( plG ) * 0.016; vec3 r1 = cross( py, normal ), r2 = cross( normal, px ); float dt = dot( px, r1 );
  vec3 gr = sign( dt ) * ( hx * r1 + hy * r2 ); normal = normalize( abs( dt ) * normal + gr ); }`);
  };
  m.customProgramCacheKey = () => 'fauna-pool-rock';
  return m;
}

export function buildPool(height) {
  const y0 = poolLevel(height), seg = 64, N = 26, R = 1.8, pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, r = R * (j / N), x = Math.cos(a) * r, z = Math.sin(a) * r, g = height(POOL.x + x, POOL.z + z) - y0;
    const out = Math.min(1, Math.max(0, (r - 1.0) / 0.75)), k = out * out * (3 - 2 * out), top = rockTop(x, z);
    pos.push(x, r < 0.9 ? top : Math.max(top * (1 - k) + (g - 0.1) * k, j < N ? g - 0.05 : g - 0.15), z);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, basalt());
  const water = new THREE.Mesh(new THREE.CircleGeometry(POOL.water, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'fauna-pool-water', color: 0x05090a, roughness: 0.04, metalness: 0 }));
  water.position.y = -0.035;
  const g = new THREE.Group(); g.name = 'fauna-jameo-pool'; g.add(rock, water); g.position.set(POOL.x, y0, POOL.z);
  rock.receiveShadow = true; rock.castShadow = false;
  return { group: g, y0, dispose() { g.removeFromParent(); geo.dispose(); rock.material.dispose(); water.geometry.dispose(); water.material.dispose(); } };
}
/**
 * (M3 exit fix, engine lane: the smallest change here) the pool's two materials on two tiny meshes of the same vertex
 * layout, for the boot's warm-up (engine.addWarmExtra): built on her first approach (live.js ensurePool), the rock linked
 * its program in play at the M3 exit, first use 34.3 ms (first-hour leg 2).
 */
export function poolWarmMeshes() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.1, 0, 0, 0, 0, 0.1], 3)); geo.setIndex([0, 1, 2]); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, basalt());
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.1, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'fauna-pool-water', color: 0x05090a, roughness: 0.04, metalness: 0 }));
  for (const m of [rock, water]) { m.name = `warm-${m.material.name}`; m.userData.__calShadow = 1; m.receiveShadow = true; m.castShadow = false; }
  return [rock, water];
}

/** A crab's place on the rock: height in the world, pitch, roll. */
export const crabPlace = (height, x, z, heading) => { const s = crabStand(x, z, heading); return { ...s, y: poolLevel(height) + s.y }; };
