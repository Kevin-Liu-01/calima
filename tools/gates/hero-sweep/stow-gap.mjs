/**
 * (M4 w14) STOW GAP: how far each stowed piece (bow, lance, quiver) is off her body and clothes (M4 w15, R-M4-53: and
 * only those, not the other stowed pieces).
 *
 * Wave 13's traversal sheet (at a5aa95e1, the steps panel: on top of the 3 m stepped climb) showed the stowed lance
 * standing a hand or more off her back, in the air. This measures it: the shortest distance from any skinned point of the
 * piece to any skinned point of her body or her clothes (world, metres). A stowed piece rides on her, so the gap is small
 * (a strap, a hanger); a piece floating off her has a gap of many centimetres.
 */
import * as THREE from 'three';

const _v = new THREE.Vector3();

/** World points of a skinned mesh (every `every`-th vertex), as a flat Float32Array. `keep(i)` filters vertices. */
export function skinnedPoints(m, every = 1, keep = null) {
  m.updateMatrixWorld(true);
  m.skeleton?.update?.();
  const pos = m.geometry.getAttribute('position'), out = [];
  for (let i = 0; i < pos.count; i += every) {
    if (keep && !keep(i)) continue;
    m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld);
    out.push(_v.x, _v.y, _v.z);
  }
  return new Float32Array(out);
}

/** Shortest distance between two point sets (a grid on B, cell `c` m; brute force within the 27 cells). */
export function minGap(A, B, c = 0.05) {
  const grid = new Map(), key = (x, y, z) => `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}`;
  for (let j = 0; j < B.length; j += 3) { const k = key(B[j], B[j + 1], B[j + 2]); let L = grid.get(k); if (!L) grid.set(k, (L = [])); L.push(j); }
  let best = Infinity;
  // first a coarse pass with growing reach, so a far piece still gets its true gap
  for (let reach = 1; reach <= 16 && best === Infinity; reach *= 2) {
    for (let i = 0; i < A.length; i += 3) {
      const ax = A[i], ay = A[i + 1], az = A[i + 2], gx = Math.floor(ax / c), gy = Math.floor(ay / c), gz = Math.floor(az / c);
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) for (let dz = -reach; dz <= reach; dz++) {
        const L = grid.get(`${gx + dx},${gy + dy},${gz + dz}`); if (!L) continue;
        for (const j of L) { const ex = B[j] - ax, ey = B[j + 1] - ay, ez = B[j + 2] - az, d = ex * ex + ey * ey + ez * ez; if (d < best) best = d; }
      }
    }
  }
  return Math.sqrt(best);
}

/** The stowed pieces' gaps to her body and clothes, m: { bow, lance, quiver } (NaN for a piece she does not carry). */
export function stowGaps(R) {
  const kit = R.hero?.kit, km = kit?.meshes?.[0];
  if (!km) return null;
  R.model.updateMatrixWorld(true);
  const her = [];
  R.model.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible || kit.meshes.includes(o)) return;
    const part = o.userData?.heroPart || '';
    if (/^kit|^stow|^weapon/i.test(part)) return;
    her.push(skinnedPoints(o, 2));
  });
  /* (M4 w15, R-M4-53: each piece's gap to HER BODY AND CLOTHES only. Wave 14 also counted the other stowed pieces, so
   *  a piece lying on another one that stood off her read as seated: the lance on the bow 95 mm off her back) */
  const P = km.geometry.getAttribute('_piece'), NAMES = [['bow', 2], ['lance', 1], ['quiver', 4]];
  const pts = NAMES.map(([, bit]) => (P ? skinnedPoints(km, 1, (i) => (Math.round(P.getX(i)) & bit) !== 0) : new Float32Array(0)));
  const out = {};
  NAMES.forEach(([name], j) => {
    if (!pts[j].length) { out[name] = NaN; return; }
    const rest = her;
    let n = 0; for (const h of rest) n += h.length;
    const B = new Float32Array(n); let o = 0; for (const h of rest) { B.set(h, o); o += h.length; }
    out[name] = minGap(pts[j], B);
  });
  return out;
}
