/**
 * LOOSE BOULDERS ON THE BENCH (Milestone 4 wave 2 look, area D). Rock fallen from the wall long ago and rolled out over
 * the bench, half sunk in the grit: in clusters of two to five, more of them near the wall and round the sabinas. They
 * give the bench something at every distance from F82's lens (it was one bare slope). They draw the talus's scanned
 * rock (./strata.js, basalt and ash by patches), faceted.
 *
 *   BOULDERS                      the boulders as data (place, size, turn)
 *   buildBoulders(ctx, tex)  ->  { mesh, stats, dispose() }      one instanced draw
 *
 * None lies on a cable's line (1 m and most of its own size clear), a trail, the Muster's lines or tripods, or in front of F82's or F83's lens.
 */
import * as THREE from 'three';
import { heightAt } from '../island/recipe.js';
import { ANCHORS, wallColumnAt } from '../sites/pinned-layout.js';
import { LINES, TRIPODS } from '../sites/muster-layout.js';
import { TRAILS } from '../blockout/trails.js';
import { strataMaterial } from './strata.js';

export const FIELD = Object.freeze({ x: [-350, -240], z: [-205, -30], clusters: 46, seed: 73 });

const hash = (a, b, s = 0) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const R2 = (v) => Math.round(v * 100) / 100;
function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)) : 0;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
export function benchClear(x, z, r) {
  for (const a of ANCHORS) { const c = wallColumnAt(a.z); if (distToSeg(x, z, c ? c.x0 : a.x, a.z, a.seaEnd.x, a.seaEnd.z) < 1.0 + 0.8 * r) return false; }
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) if (distToSeg(x, z, t.pts[i - 1][0], t.pts[i - 1][2], t.pts[i][0], t.pts[i][2]) < 2.5 + r) return false;
  for (const L of LINES) if (distToSeg(x, z, L.pegs[0].x, L.pegs[0].z, L.pegs[L.pegs.length - 1].x, L.pegs[L.pegs.length - 1].z) < 3 + r) return false;
  for (const t of TRIPODS) if (Math.hypot(x - t.x, z - t.z) < 3 + r) return false;
  const c = wallColumnAt(Math.max(-175, Math.min(-55, z)));
  if (c && x > c.x0 - 3) return false;
  const y = heightAt(x, z);
  if (y < 0.8 || y > 18) return false;
  if (Math.abs(z + 112) < 5 && (Math.abs(x + 300) < 7 || Math.abs(x + 262) < 7)) return false;
  return true;
}

/** Each boulder: x, z, r (its size, m), flat (how squat), yaw, shape (one of four), sink (m into the ground). */
export const BOULDERS = Object.freeze((() => {
  const out = [];
  for (let c = 0, tries = 0; c < FIELD.clusters && tries < 3000; tries++) {
    const cx = FIELD.x[0] + (FIELD.x[1] - FIELD.x[0]) * hash(tries, 1, FIELD.seed);
    const cz = FIELD.z[0] + (FIELD.z[1] - FIELD.z[0]) * hash(tries, 2, FIELD.seed);
    if (!benchClear(cx, cz, 1)) continue;
    c++;
    const n = 2 + Math.floor(4 * hash(tries, 3, FIELD.seed));
    for (let i = 0; i < n; i++) {
      const s = tries * 13 + i;
      const r = (i === 0 ? 0.7 + 0.9 * hash(s, 4) : 0.25 + 0.55 * hash(s, 5));
      const a = hash(s, 6) * Math.PI * 2, d = i === 0 ? 0 : 0.8 + 2.2 * hash(s, 7);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!benchClear(x, z, r)) continue;
      out.push(Object.freeze({ x: R2(x), z: R2(z), r: R2(r), flat: R2(0.5 + 0.3 * hash(s, 8)), yaw: R2(hash(s, 9) * 6.28), shape: Math.floor(hash(s, 10) * 4), sink: R2(r * (0.25 + 0.2 * hash(s, 11))) }));
    }
  }
  return out;
})());

/**
 * One boulder shape. (bo3 fix round, the blind judge's fix 8 on F85: "low-poly faceted lumps ... give them real rock
 * material and more shape".) 320 faces (was 80), the surface rolled by three octaves of smooth lumps (big bulges, knuckles,
 * small knobs), then broken by three flat fracture planes and a flat bed where it lies, so each reads as a weathered block
 * with broken faces, not a cut gem. One geometry for every boulder (one instanced draw).
 */
function boulderGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  const ph = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => hash(i, 3, seed) * 6.283);
  const lumps = (x, y, z) => 0.16 * Math.sin(1.7 * x + ph[0]) * Math.sin(1.9 * y + ph[1]) * Math.sin(1.6 * z + ph[2])
    + 0.08 * Math.sin(3.9 * x + ph[3]) * Math.sin(4.3 * z + ph[4]) * Math.cos(3.7 * y + ph[5])
    + 0.035 * Math.sin(9.1 * x + ph[6]) * Math.sin(8.7 * y + ph[7]) * Math.sin(9.5 * z + ph[8]);
  const planes = [0, 1, 2].map((i) => {
    const a = hash(i, 5, seed) * 6.283, b = (hash(i, 6, seed) - 0.2) * 1.4;
    return { n: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), c: 0.62 + 0.22 * hash(i, 7, seed) };
  });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    v.multiplyScalar(0.92 + lumps(v.x, v.y, v.z));
    for (const P of planes) { const d = v.dot(P.n); if (d > P.c) v.addScaledVector(P.n, (P.c - d) * 0.92); }
    // flatter on the bottom (they sit), a little flat-topped
    p.setXYZ(i, v.x, Math.max(v.y, -0.4) * (v.y > 0.6 ? 0.88 : 1), v.z);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g;
}

/**
 * @param {object} ctx  the game's context (terrain)
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function buildBoulders(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  // one geometry for all: the four shapes would be four draws; the boulders turn and stretch enough to hide one shape
  const geo = boulderGeometry(3);
  const n = geo.attributes.position.count, col = new Float32Array(n * 3);
  // the colour the strata material multiplies its scan by (a dark basalt grey-brown)
  for (let i = 0; i < n; i++) col.set([0.11, 0.1, 0.095], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = strataMaterial(tex, -1);
  mat.name = 'flank-boulders';
  const mesh = new THREE.InstancedMesh(geo, mat, BOULDERS.length);
  mesh.name = 'flank-boulders';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  BOULDERS.forEach((b, i) => {
    e.set((hash(i, 21) - 0.5) * 0.3, b.yaw, (hash(i, 22) - 0.5) * 0.3); q.setFromEuler(e);
    sc.set(b.r * (0.9 + 0.4 * hash(i, 23)), b.r * b.flat, b.r);
    p.set(b.x, ground(b.x, b.z) - b.sink + b.r * b.flat * 0.4, b.z);
    mesh.setMatrixAt(i, m.compose(p, q, sc));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = true; mesh.receiveShadow = true;
  const bytes = geo.attributes.position.array.byteLength + col.byteLength + BOULDERS.length * 64;
  return { mesh, material: mat, stats: { boulders: BOULDERS.length, triangles: (n / 3) * BOULDERS.length, bytes }, dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); } };
}
