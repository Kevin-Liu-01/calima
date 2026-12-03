/** THE JAMEO POOL'S STAND-IN MESH (area H; ./jameo.js says why): one rock basin and one disc of dark water; 0 bytes shipped. */
import * as THREE from 'three';
import { POOL, poolLevel, basin } from './jameo.js';

const h1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export function buildPool(height) {
  const y0 = poolLevel(height), seg = 30, rings = [0, 0.2, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05, 1.2, 1.45, 1.75], pos = [], col = [], idx = [];
  rings.forEach((r, j) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2 + (j % 2) * 0.1, k = r * (1 + (j > 6 ? 0.14 * (h1(i * 3 + j * 17) - 0.5) : 0)), x = POOL.x + Math.cos(a) * k, z = POOL.z + Math.sin(a) * k, g = height(x, z);
      const lump = (h1(i * 7 + j * 31) - 0.5) * (j > 4 ? 0.07 : 0.025);
      const out = Math.max(0, (r - 1.05) / 0.7), top = y0 + basin(r) + lump, y = out > 0 ? Math.max(g - 0.06, top * (1 - out) + (g - 0.12) * out) : Math.max(top, r > 0.9 ? g - 0.03 : top);
      pos.push(x - POOL.x, y - y0, z - POOL.z);
      const wet = 1 - Math.min(1, Math.max(0, (r - 0.6) / 0.35)), v = 0.05 + 0.05 * h1(i * 11 + j * 5) + 0.045 * (1 - wet); col.push(v * 1.06, v, v * 0.96);
    }
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  geo = geo.toNonIndexed(); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: 'fauna-pool-rock', vertexColors: true, roughness: 0.62, metalness: 0 }));
  const water = new THREE.Mesh(new THREE.CircleGeometry(POOL.water, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'fauna-pool-water', color: 0x0c1516, roughness: 0.06, metalness: 0 }));
  water.position.y = -0.035;
  const g = new THREE.Group(); g.name = 'fauna-jameo-pool'; g.add(rock, water); g.position.set(POOL.x, y0, POOL.z);
  rock.receiveShadow = true; rock.castShadow = false;
  return { group: g, y0, dispose() { g.removeFromParent(); geo.dispose(); rock.material.dispose(); water.geometry.dispose(); water.material.dispose(); } };
}
/** The rock's own height at a point round the pool (a crab stands on it). */
export const crabY = (height, r) => poolLevel(height) + Math.max(-0.028, basin(r));
