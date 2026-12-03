import * as THREE from 'three';

/**
 * BENCHMARK 2 (Milestone 3 area G1; bible §3.4 B2 "a bronze post standing in the Glass"): a cast bronze post, 1.0 m out of
 * the water and 0.58 m in it, on a small stone foot: an eight-sided shaft, a verdigris band at the waterline, graduation
 * rings every 0.1 m, a plate with the broad arrow cut in it on two faces and a pointed cap. Built from code: 0 bytes, one
 * draw. It stands only in hour two (src/game/wrong-tide/index.js builds it once the quest is offered), so no accepted frame
 * and no boot row holds it.
 *
 *   buildBenchmark2({ terrain, x, z }) -> { group, position (the cap), foot, top, dispose() }
 *   B2_POST   its numbers (m above the bed)
 */
export const B2_POST = Object.freeze({ h: 1.58, r0: 0.085, r1: 0.062, sides: 8, plateY: 1.22, foot: 0.12 });

const BRONZE = new THREE.Color('#8C6A3E'), BRIGHT = new THREE.Color('#C39A5C'), GREEN = new THREE.Color('#5E8F80'), STONE = new THREE.Color('#4A4642');

export function buildBenchmark2({ terrain, x, z, waterline = 0.58 }) {
  const P = B2_POST, pos = [], col = [], idx = [];
  const put = (px, py, pz, c) => { pos.push(px, py, pz); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const tint = (y) => {
    const g = Math.max(0, 1 - Math.abs(y - waterline - 0.03) / 0.16);
    return BRONZE.clone().lerp(GREEN, Math.min(1, g * 1.1 + (y < waterline ? 0.55 : 0)));
  };
  // flat-sided prism rings: [y, r]
  const ring = (y, r, c, sides = P.sides) => { const o = []; for (let k = 0; k < sides; k++) { const a = (k + 0.5) / sides * Math.PI * 2; o.push(put(Math.cos(a) * r, y, Math.sin(a) * r, c)); } return o; };
  const band = (A, B) => { const n = A.length; for (let k = 0; k < n; k++) { const j = (k + 1) % n; idx.push(A[k], B[k], A[j], A[j], B[k], B[j]); } };
  const cap = (A, up) => { for (let k = 1; k < A.length - 1; k++) idx.push(...(up ? [A[0], A[k + 1], A[k]] : [A[0], A[k], A[k + 1]])); };
  // the foot
  { const a = ring(-0.15, 0.3, STONE), b = ring(P.foot, 0.24, STONE); band(a, b); cap(b, true); }
  // the shaft with its graduation rings: every 0.1 m a raised collar, every fifth one heavier
  let prev = ring(P.foot, P.r0, tint(P.foot));
  for (let k = 1; k * 0.1 < P.h - 0.06; k++) {
    const y = P.foot + k * 0.1;
    if (y > P.h - 0.1) break;
    const r = P.r0 + (P.r1 - P.r0) * (y / P.h), big = k % 5 === 0, d = big ? 0.011 : 0.005, t = big ? 0.011 : 0.006;
    for (const [yy, rr, c] of [[y - t, r, tint(y)], [y - t * 0.7, r + d, tint(y)], [y + t * 0.7, r + d, big ? BRIGHT : tint(y)], [y + t, r, tint(y)]]) { const q = ring(yy, rr, c); band(prev, q); prev = q; }
  }
  { const a = ring(P.h - 0.1, P.r1, BRONZE), b = ring(P.h - 0.085, P.r1 + 0.026, BRIGHT), c = ring(P.h - 0.055, P.r1 + 0.026, BRIGHT), d = ring(P.h, 0.012, BRONZE); band(prev, a); band(a, b); band(b, c); band(c, d); cap(d, true); }
  // the plates: two bronze tablets on opposite faces, the broad arrow raised on each (three bars meeting at a point)
  for (const s of [1, -1]) {
    const face = (cx, cy, hw, hh, dz, c) => {
      const z0 = s * (0.078 + dz), a = put(s * (cx - hw), cy - hh, z0, c), b = put(s * (cx + hw), cy - hh, z0, c), d = put(s * (cx + hw), cy + hh, z0, c), e = put(s * (cx - hw), cy + hh, z0, c);
      idx.push(a, b, d, a, d, e);
      const zb = s * 0.05, A = put(s * (cx - hw), cy - hh, zb, c), B = put(s * (cx + hw), cy - hh, zb, c), D = put(s * (cx + hw), cy + hh, zb, c), E = put(s * (cx - hw), cy + hh, zb, c);
      idx.push(a, A, B, a, B, b, b, B, D, b, D, d, d, D, E, d, E, e, e, E, A, e, A, a);
    };
    face(0, P.plateY, 0.075, 0.1, 0, BRONZE);
    face(0, P.plateY - 0.012, 0.007, 0.068, 0.008, BRIGHT);
    for (const k of [-1, 1]) {
      const bar = (x0, y0, x1, y1, w) => {
        const z0 = s * 0.0865, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * w, ny = dx / L * w;
        const a = put(s * (x0 + nx), y0 + ny, z0, BRIGHT), b = put(s * (x0 - nx), y0 - ny, z0, BRIGHT), c = put(s * (x1 - nx), y1 - ny, z0, BRIGHT), d = put(s * (x1 + nx), y1 + ny, z0, BRIGHT);
        idx.push(a, b, c, a, c, d, a, c, b, a, d, c);
      };
      bar(0, P.plateY + 0.062, k * 0.048, P.plateY - 0.012, 0.0075);
    }
    face(0, P.plateY - 0.122, 0.05, 0.008, 0.002, BRIGHT);
  }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g0.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g0.setIndex(idx);
  const geo = g0.toNonIndexed();
  geo.computeVertexNormals();
  g0.dispose();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.72 });
  mat.name = 'benchmark-2';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'benchmark-2';
  const group = new THREE.Group();
  group.name = 'benchmark-2-post';
  const y = terrain?.getHeight?.(x, z) ?? -0.42;
  group.position.set(x, y, z);
  group.rotation.y = 0.6;
  group.add(mesh);
  return {
    group, foot: y, top: y + P.h, tris: geo.attributes.position.count / 3,
    position: new THREE.Vector3(x, y + P.plateY, z),
    dispose() { group.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
