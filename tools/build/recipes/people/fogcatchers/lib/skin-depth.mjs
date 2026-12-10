/**
 * CALIMA — how far a point is inside a posed skin (people; M4 w16, Tavo round 4). Node only, for the hand tests: the posed
 * skin's triangles near a body part, the nearest point on them to a query point, and the sign from the skin's own normal there
 * (the vertex normals blended across the triangle), so a point under the skin gets a negative distance.
 *
 *   const S = skinPatch(pos, nrm, idx, keep)    keep(i) -> bool for a vertex; a triangle is kept when all three are
 *   S.signed(x, y, z, reach)                     metres, + outside the skin, - inside; null when nothing is within reach
 *
 * Deterministic. Brute force over the kept triangles (a hand is a few hundred).
 */
function closestOnTri(p, a, b, c) {
  // Ericson, Real-Time Collision Detection 5.1.5: the closest point and its barycentric weights
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return [1 - v - w, v, w];
}

export function skinPatch(pos, nrm, idx, keep) {
  const tris = [];
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (keep(a) && keep(b) && keep(c)) tris.push(a, b, c); }
  const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  return {
    tris: tris.length / 3,
    signed(x, y, z, reach = 0.03) {
      const p = [x, y, z];
      let best = reach * reach, out = null;
      for (let t = 0; t < tris.length; t += 3) {
        const ia = tris[t], ib = tris[t + 1], ic = tris[t + 2];
        const a = P(ia), b = P(ib), c = P(ic);
        const w = closestOnTri(p, a, b, c);
        const q = [a[0] * w[0] + b[0] * w[1] + c[0] * w[2], a[1] * w[0] + b[1] * w[1] + c[1] * w[2], a[2] * w[0] + b[2] * w[1] + c[2] * w[2]];
        const d2 = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
        // (round 5: written as d2 >= best, a degenerate triangle's NaN slipped through and every later triangle won, however
        //  far: the neck's patch read -132 mm. NaN fails this test)
        if (!(d2 < best)) continue;
        best = d2;
        const n = [0, 1, 2].map((k) => nrm[ia * 3 + k] * w[0] + nrm[ib * 3 + k] * w[1] + nrm[ic * 3 + k] * w[2]);
        const s = (p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[1] + (p[2] - q[2]) * n[2];
        out = { d: Math.sqrt(d2) * (s < 0 ? -1 : 1), q };
      }
      return out;
    },
  };
}
