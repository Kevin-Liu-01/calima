/**
 * M4 w17 (R-M4-61): DOES THE STOWED KIT PASS INTO HER? On real surfaces, not capsules: the kit's own triangles (the lance,
 * the bow, the quiver, as the stow kit's skinned mesh draws them) against her drawn triangles (the rung's clothes, and her
 * skin where it is drawn), every step. A kit that lies on her may touch her clothes; it may never pass into them.
 *
 * The read, per piece and step:
 *   - CROSSING: a kit triangle and one of hers cut through each other (an edge of either passes through the other). That is
 *     the kit inside her clothes or her body, whatever the cloth's thickness or which way its sheet faces. Its depth: how
 *     far the kit's triangle reaches under hers inside her triangle's own prism (her winding gives her outside), and her
 *     triangle into the kit's the same way; the smaller of the two (both must agree it is inside).
 *   - otherwise the SURFACE GAP: the nearest a kit vertex comes to one of her triangles, and one of her vertices to a kit
 *     triangle (point to triangle, exact), read to 0.02 m (further reads 0.02).
 *   signed = crossing ? -depth : gap. The row's bar (R-M4-61): signed >= 0.0005 m on every step.
 *
 * Why not a signed distance off the nearest face's normal: her sash panels, tails and skirts are single sheets, and a kit
 * piece lying UNDER a panel that hangs over it (the panel on the outside, touching) reads as inside the panel by its
 * normal. Two surfaces that do not cut through each other are not inside each other, so the crossing is the test.
 */
export function makeStowPen({ THREE, kit, kitL, surfaces, G = 0.02 }) {
  const V3 = THREE.Vector3;
  /* the kit's triangles by piece (all three corners in the piece) */
  const kIx = kit.geometry.index, kCount = kit.geometry.attributes.position.count;
  const pieceOf = new Int8Array(kCount).fill(-1), names = Object.keys(kitL);
  names.forEach((k, n) => { for (const i of kitL[k]) pieceOf[i] = n; });
  const kTris = names.map(() => []);
  for (let t = 0; t < kIx.count; t += 3) {
    const a = kIx.getX(t), b = kIx.getX(t + 1), c = kIx.getX(t + 2);
    if (pieceOf[a] >= 0 && pieceOf[a] === pieceOf[b] && pieceOf[a] === pieceOf[c]) kTris[pieceOf[a]].push(a, b, c);
  }
  const kW = new Float64Array(kCount * 3), _v = new V3();
  const S = surfaces.map((s) => ({ ...s, W: new Float64Array(s.mesh.geometry.attributes.position.count * 3), verts: [...new Set(s.tris)] }));

  // ---- geometry helpers (flat arrays, no allocation per test)
  const e1 = [0, 0, 0], e2 = [0, 0, 0], h = [0, 0, 0], s_ = [0, 0, 0], q_ = [0, 0, 0];
  /** does segment P0-P1 pass through triangle ABC (Moller-Trumbore, t in (0,1))? arrays + offsets */
  function segTri(P, p0, p1, T, a, b, c) {
    const dx = P[p1] - P[p0], dy = P[p1 + 1] - P[p0 + 1], dz = P[p1 + 2] - P[p0 + 2];
    e1[0] = T[b] - T[a]; e1[1] = T[b + 1] - T[a + 1]; e1[2] = T[b + 2] - T[a + 2];
    e2[0] = T[c] - T[a]; e2[1] = T[c + 1] - T[a + 1]; e2[2] = T[c + 2] - T[a + 2];
    h[0] = dy * e2[2] - dz * e2[1]; h[1] = dz * e2[0] - dx * e2[2]; h[2] = dx * e2[1] - dy * e2[0];
    const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(det) < 1e-14) return false;
    const f = 1 / det;
    s_[0] = P[p0] - T[a]; s_[1] = P[p0 + 1] - T[a + 1]; s_[2] = P[p0 + 2] - T[a + 2];
    const u = f * (s_[0] * h[0] + s_[1] * h[1] + s_[2] * h[2]);
    if (u < 0 || u > 1) return false;
    q_[0] = s_[1] * e1[2] - s_[2] * e1[1]; q_[1] = s_[2] * e1[0] - s_[0] * e1[2]; q_[2] = s_[0] * e1[1] - s_[1] * e1[0];
    const v = f * (dx * q_[0] + dy * q_[1] + dz * q_[2]);
    if (v < 0 || u + v > 1) return false;
    const t = f * (e2[0] * q_[0] + e2[1] * q_[1] + e2[2] * q_[2]);
    return t > 0 && t < 1;
  }
  /**
   * How far triangle X reaches behind triangle Y, inside Y's own prism: X clipped by the three planes through Y's edges
   * (along Y's normal), then the deepest of what is left under Y's plane (m, >= 0; Y's winding gives its outside). Exact
   * for flat triangles: the depth is linear, so its least is at a corner of the clipped polygon.
   */
  const _poly = new Float64Array(3 * 12), _poly2 = new Float64Array(3 * 12);
  function behindIn(X, xa, xb, xc, Y, ya, yb, yc) {
    const ux = Y[yb] - Y[ya], uy = Y[yb + 1] - Y[ya + 1], uz = Y[yb + 2] - Y[ya + 2], vx = Y[yc] - Y[ya], vy = Y[yc + 1] - Y[ya + 1], vz = Y[yc + 2] - Y[ya + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-14) return 0;
    nx /= l; ny /= l; nz /= l;
    let P = _poly, Q = _poly2, n = 3;
    P[0] = X[xa]; P[1] = X[xa + 1]; P[2] = X[xa + 2]; P[3] = X[xb]; P[4] = X[xb + 1]; P[5] = X[xb + 2]; P[6] = X[xc]; P[7] = X[xc + 1]; P[8] = X[xc + 2];
    const corners = [ya, yb, yc];
    for (let e = 0; e < 3 && n > 0; e++) {
      const o = corners[e], o2 = corners[(e + 1) % 3], o3 = corners[(e + 2) % 3];
      // the plane through edge o-o2 holding Y's normal, its inside toward o3
      const ex = Y[o2] - Y[o], ey = Y[o2 + 1] - Y[o + 1], ez = Y[o2 + 2] - Y[o + 2];
      let px = ey * nz - ez * ny, py = ez * nx - ex * nz, pz = ex * ny - ey * nx;
      if ((Y[o3] - Y[o]) * px + (Y[o3 + 1] - Y[o + 1]) * py + (Y[o3 + 2] - Y[o + 2]) * pz < 0) { px = -px; py = -py; pz = -pz; }
      const sd = (k) => (P[k * 3] - Y[o]) * px + (P[k * 3 + 1] - Y[o + 1]) * py + (P[k * 3 + 2] - Y[o + 2]) * pz;
      let m = 0;
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n, d1 = sd(k), d2 = sd(k2);
        if (d1 >= 0) { Q[m * 3] = P[k * 3]; Q[m * 3 + 1] = P[k * 3 + 1]; Q[m * 3 + 2] = P[k * 3 + 2]; m++; }
        if ((d1 >= 0) !== (d2 >= 0)) { const t = d1 / (d1 - d2); for (let a = 0; a < 3; a++) Q[m * 3 + a] = P[k * 3 + a] + (P[k2 * 3 + a] - P[k * 3 + a]) * t; m++; }
      }
      const T = P; P = Q; Q = T; n = m;
    }
    let deep = 0;
    for (let k = 0; k < n; k++) { const d = (P[k * 3] - Y[ya]) * nx + (P[k * 3 + 1] - Y[ya + 1]) * ny + (P[k * 3 + 2] - Y[ya + 2]) * nz; if (-d > deep) deep = -d; }
    return deep;
  }
  /** point P (offset p) to triangle ABC in T, exact (Ericson 5.1.5): the distance */
  function ptTri(P, p, T, a, b, c) {
    const px = P[p], py = P[p + 1], pz = P[p + 2];
    const ax = T[a], ay = T[a + 1], az = T[a + 2], bx = T[b], by = T[b + 1], bz = T[b + 2], cx = T[c], cy = T[c + 1], cz = T[c + 2];
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
    const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    let rx, ry, rz;
    if (d1 <= 0 && d2 <= 0) { rx = ax; ry = ay; rz = az; } else {
      const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { rx = bx; ry = by; rz = bz; } else {
        const vc = d1 * d4 - d3 * d2;
        if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); rx = ax + abx * v; ry = ay + aby * v; rz = az + abz * v; } else {
          const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          if (d6 >= 0 && d5 <= d6) { rx = cx; ry = cy; rz = cz; } else {
            const vb = d5 * d2 - d1 * d6;
            if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); rx = ax + acx * w; ry = ay + acy * w; rz = az + acz * w; } else {
              const va = d3 * d6 - d5 * d4;
              if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); rx = bx + (cx - bx) * w; ry = by + (cy - by) * w; rz = bz + (cz - bz) * w; } else {
                const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; rx = ax + abx * v + acx * w; ry = ay + aby * v + acy * w; rz = az + abz * v + acz * w;
              }
            }
          }
        }
      }
    }
    return Math.hypot(px - rx, py - ry, pz - rz);
  }
  const fill = (mesh, list, W) => { for (const i of list) { mesh.getVertexPosition(i, _v); _v.applyMatrix4(mesh.matrixWorld); W[i * 3] = _v.x; W[i * 3 + 1] = _v.y; W[i * 3 + 2] = _v.z; } };
  const key = (x, y, z) => ((Math.floor(x / G) + 512) * 1048576) + ((Math.floor(y / G) + 512) * 1024) + (Math.floor(z / G) + 512);

  /**
   * One step. `skip`: piece names not on her back (in her hand). `shown(si, a, b, c)`: is surface si's triangle drawn now
   * (null: all). `pairs`: an array to collect every crossing into (a probe). Returns { [piece]: { signed, gap, cross, depth, at } }.
   */
  function measure(skip = [], shown = null, pairs = null) {
    const kitVerts = [];
    for (const [k, list] of Object.entries(kitL)) if (!skip.includes(k)) kitVerts.push(...list);
    fill(kit, kitVerts, kW);
    // the kit's box, 2 cm round
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const i of kitVerts) for (let a = 0; a < 3; a++) { const v = kW[i * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    for (let a = 0; a < 3; a++) { lo[a] -= G; hi[a] += G; }
    // her triangles near the kit, into a grid by their boxes; her vertices near the kit, into a grid of points
    const triGrid = new Map(), ptGrid = new Map();
    S.forEach((s, si) => {
      fill(s.mesh, s.verts, s.W);
      const W = s.W, T = s.tris;
      for (let t = 0; t < T.length; t += 3) {
        const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
        const x0 = Math.min(W[a], W[b], W[c]), x1 = Math.max(W[a], W[b], W[c]); if (x1 < lo[0] || x0 > hi[0]) continue;
        const y0 = Math.min(W[a + 1], W[b + 1], W[c + 1]), y1 = Math.max(W[a + 1], W[b + 1], W[c + 1]); if (y1 < lo[1] || y0 > hi[1]) continue;
        const z0 = Math.min(W[a + 2], W[b + 2], W[c + 2]), z1 = Math.max(W[a + 2], W[b + 2], W[c + 2]); if (z1 < lo[2] || z0 > hi[2]) continue;
        if (shown && !shown(si, T[t], T[t + 1], T[t + 2])) continue;
        for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gy = Math.floor(y0 / G); gy <= Math.floor(y1 / G); gy++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
          const k = ((gx + 512) * 1048576) + ((gy + 512) * 1024) + (gz + 512); let L = triGrid.get(k); if (!L) triGrid.set(k, (L = [])); L.push(si, t);
        }
        for (const o of [a, b, c]) { const k = key(W[o], W[o + 1], W[o + 2]); let L = ptGrid.get(k); if (!L) ptGrid.set(k, (L = [])); L.push(si, o); }
      }
    });
    const out = {};
    names.forEach((k, n) => {
      if (skip.includes(k)) return;
      const KT = kTris[n];
      let gap = G, cross = 0, depth = 0, at = null;
      const seen = new Set();
      // crossings, and her vertices to the kit's triangles
      for (let t = 0; t < KT.length; t += 3) {
        const a = KT[t] * 3, b = KT[t + 1] * 3, c = KT[t + 2] * 3;
        const x0 = Math.min(kW[a], kW[b], kW[c]), x1 = Math.max(kW[a], kW[b], kW[c]), y0 = Math.min(kW[a + 1], kW[b + 1], kW[c + 1]), y1 = Math.max(kW[a + 1], kW[b + 1], kW[c + 1]), z0 = Math.min(kW[a + 2], kW[b + 2], kW[c + 2]), z1 = Math.max(kW[a + 2], kW[b + 2], kW[c + 2]);
        seen.clear();
        for (let gx = Math.floor(x0 / G) - 1; gx <= Math.floor(x1 / G) + 1; gx++) for (let gy = Math.floor(y0 / G) - 1; gy <= Math.floor(y1 / G) + 1; gy++) for (let gz = Math.floor(z0 / G) - 1; gz <= Math.floor(z1 / G) + 1; gz++) {
          const ck = ((gx + 512) * 1048576) + ((gy + 512) * 1024) + (gz + 512);
          const inner = gx >= Math.floor(x0 / G) && gx <= Math.floor(x1 / G) && gy >= Math.floor(y0 / G) && gy <= Math.floor(y1 / G) && gz >= Math.floor(z0 / G) && gz <= Math.floor(z1 / G);
          const L = inner ? triGrid.get(ck) : null;
          if (L) for (let j = 0; j < L.length; j += 2) {
            const si = L[j], ht = L[j + 1], id = si * 1e7 + ht; if (seen.has(id)) continue; seen.add(id);
            const s = S[si], W = s.W, ha = s.tris[ht] * 3, hb = s.tris[ht + 1] * 3, hc = s.tris[ht + 2] * 3;
            if (Math.max(W[ha], W[hb], W[hc]) < x0 || Math.min(W[ha], W[hb], W[hc]) > x1 || Math.max(W[ha + 1], W[hb + 1], W[hc + 1]) < y0 || Math.min(W[ha + 1], W[hb + 1], W[hc + 1]) > y1 || Math.max(W[ha + 2], W[hb + 2], W[hc + 2]) < z0 || Math.min(W[ha + 2], W[hb + 2], W[hc + 2]) > z1) continue;
            if (segTri(kW, a, b, W, ha, hb, hc) || segTri(kW, b, c, W, ha, hb, hc) || segTri(kW, c, a, W, ha, hb, hc)
              || segTri(W, ha, hb, kW, a, b, c) || segTri(W, hb, hc, kW, a, b, c) || segTri(W, hc, ha, kW, a, b, c)) {
              cross++;
              if (pairs) pairs.push({ piece: k, surface: s.name, kitT: t, kitV: [KT[t], KT[t + 1], KT[t + 2]], herV: [s.tris[ht], s.tris[ht + 1], s.tris[ht + 2]],
                kitC: [(kW[a] + kW[b] + kW[c]) / 3, (kW[a + 1] + kW[b + 1] + kW[c + 1]) / 3, (kW[a + 2] + kW[b + 2] + kW[c + 2]) / 3],
                herC: [(W[ha] + W[hb] + W[hc]) / 3, (W[ha + 1] + W[hb + 1] + W[hc + 1]) / 3, (W[ha + 2] + W[hb + 2] + W[hc + 2]) / 3],
                depth: Math.min(behindIn(kW, a, b, c, W, ha, hb, hc), behindIn(W, ha, hb, hc, kW, a, b, c)) });
              const dp = Math.min(behindIn(kW, a, b, c, W, ha, hb, hc), behindIn(W, ha, hb, hc, kW, a, b, c));
              if (dp > depth) { depth = dp; at = { surface: s.name, kitV: KT[t], herV: s.tris[ht] }; }
            }
          }
          const P = ptGrid.get(ck);
          if (P) for (let j = 0; j < P.length; j += 2) { const s = S[P[j]], d = ptTri(s.W, P[j + 1], kW, a, b, c); if (d < gap) { gap = d; if (!cross) at = { surface: s.name, herV: P[j + 1] / 3, kitV: KT[t] }; } }
        }
      }
      // the kit's vertices to her triangles
      for (const i of kitL[k]) {
        const o = i * 3, gx = Math.floor(kW[o] / G), gy = Math.floor(kW[o + 1] / G), gz = Math.floor(kW[o + 2] / G);
        seen.clear();
        for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) for (let az = -1; az <= 1; az++) {
          const L = triGrid.get(((gx + ax + 512) * 1048576) + ((gy + ay + 512) * 1024) + (gz + az + 512));
          if (L) for (let j = 0; j < L.length; j += 2) { const si = L[j], ht = L[j + 1], id = si * 1e7 + ht; if (seen.has(id)) continue; seen.add(id);
            const s = S[si], d = ptTri(kW, o, s.W, s.tris[ht] * 3, s.tris[ht + 1] * 3, s.tris[ht + 2] * 3); if (d < gap) { gap = d; if (!cross) at = { surface: s.name, kitV: i, herV: s.tris[ht] }; } }
        }
      }
      out[k] = { signed: cross ? -depth : gap, gap, cross, depth, at };
    });
    return out;
  }
  return { measure, kTris };
}
