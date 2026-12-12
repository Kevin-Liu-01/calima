/**
 * CALIMA · the stowed kit stays OUTSIDE her rigid clothes (M4 w19, R-M4-72).
 *
 * The kit file laid the lance's and the bow's lower ends, and the quiver's band, a little INTO the Starter's belt and the
 * small of her back, and her hips' turn in a run brings the belt further in. The stow row on real surfaces
 * (tools/gates/rung4/row.mjs, R4PENMAP=1) read, at 08e380ff on rung 1, the lance 45 mm and the bow 36 mm into her belt
 * and waist (both on all 14 clips with the kit on her back), and on rung 4 the bow 28 mm into the Starter's belt under the
 * coat on 1,638 steps. Cloth cannot move a belt. So the pieces move: their lower ends sit outside the belt line.
 *
 * kitClear.js keeps each piece off her clothes' VERTICES, and the belt's are 3-5 cm apart, so the shaft and the stave
 * went between them. This reads her rigid trunk clothes as SURFACES, cheaply:
 *   - THE SHELL. Her drawn triangles that ride her trunk (pelvis, spine_01-03: the belt, the waist, the shirt's and a
 *     coat's back, her skin where it is drawn), each in its main joint's own frame, as a signed distance grid per mesh and
 *     joint (SHELL.CELL m cells, read SHELL.BAND m either side; minus = under the surface). Built once per garment and
 *     kept on its geometry, a few triangles a frame (SHELL.TRIS a step), so an outfit change never costs a long frame.
 *   - THE KIT'S SKIN. Each piece's own triangles sampled every SHELL.KIT_STEP m, grouped in 5 cm cells (a cell far from
 *     every grid is skipped whole).
 *   - EACH FRAME, after kitClear's other passes, every sample of a piece that is not in her hand is read in each grid (one
 *     matrix and a trilinear read). Where one is under SHELL.MARGIN, the piece moves out by what is missing along the
 *     shell's own outward slope, as kitClear's pushes do: a turn about its strap and a slide (the lance's turn swings its
 *     lower end out from the strap on her upper back; the bow's from its upper strap; the quiver's from its band).
 *     Up to SHELL.ITERS rounds.
 * The pieces' upper parts still lie on her upper back: only what crosses the shell moves them.
 */
import * as THREE from 'three';

/**
 * CELL: the grid's cell (m). BAND: how far either side of a surface the grid reads (m; past it a cell reads +BAND).
 * MARGIN: the gap kept from the shell (m; the stow row's bar is 0.0005). KIT_STEP: the pieces' surface samples (m).
 * TRUNK: the joints her rigid trunk clothes ride. MIN_W: a vertex's least weight on them. UNDER: a point is under a
 * triangle (inside) only if it is that nearly straight under it (cos), not beside its edge. NEAR: her triangles further
 * than this from the kit as it sits when the shell is built are not read (m). TRIS: triangles a build step. ITERS: rounds
 * a frame. NC: contacts a round. STEP_MAX: the most one round moves a contact (m).
 */
export const SHELL = {
  CELL: 0.012, BAND: 0.03, MARGIN: 0.004, KIT_STEP: 0.012,
  TRUNK: /^(pelvis|spine_01|spine_02|spine_03)$/, MIN_W: 0.6, UNDER: 0.6, NEAR: 0.22,
  TRIS: 16, ITERS: 3, NC: 12, STEP_MAX: 0.06,
  // (M4 w23, R-M4-82) WARM: while the first set builds, one piece's read a frame against the grids built so far (_warm)
  WARM: true,
  // which pieces keep out of the shell, and each one's weight of a slide against a turn in its push (kitClear's shiftW
  // where not given)
  PIECES: ['lance', 'bow', 'quiver'], SHIFT_W: { lance: 1.0 },
  // (M4 w19 fix round) without a long coat: the lance and the bow (the quiver hangs off her hip on its own band, seated by
  //  kitClear._seatQuiver; pushed out of her belt it went into her right thigh, 8 mm standing, Node rung 1)
  PIECES_BACK: ['lance', 'bow'],
  // only over a long coat (the outfit's quiverOut / clothPad, as kitClear reads it). Not yet under the Starter alone: there
  // the lance's move out of her belt lays the bow (which rests on the lance, kitClear._bowOffLance) further out, and the
  // bow's crouched draw from there takes its lower limb into her hip (bow-hip.test.mjs bowUnstowCrouch 0.065-0.074 m,
  // floor 0.084); the bow's own move breaks bow-unstow-jog and stow-gap (the bow 79-97 mm off her, bar 70)
  // (M4 w19 fix round: off. Under the Starter too, with the belt and waist read as a height field (HEIGHT), the quiver
  //  left to its own band (PIECES_BACK) and the straps' draws held out of the shell (kitClear _seatLance, _seatQuiver))
  COAT_ONLY: false,
  // (M4 w19 fix round, FIX LIST 1) HEIGHT: the joints her belt and waist ride (pelvis, spine_01) are read as a HEIGHT FIELD
  // of her back, not a signed distance band: in her bind frame (x her left, y up, z ahead), per H_CELL m square of her back,
  // the furthest-back point of her drawn triangles that face back (face normal's back share over H_FACE). A kit sample over
  // a cell is short of it by (that point + MARGIN) - (the sample's own depth behind her), read up to H_DEEP m in (the band
  // read lost the shaft past 3 cm in: a run takes her belt 5 cm into the lance's line) and pushed straight out along her
  // back. Cheap (one matrix a joint a frame, a look-up a sample) and exact for a rigid back. H_TRIS: triangles a build step.
  HEIGHT: /^(pelvis|spine_01)$/, H_CELL: 0.01, H_FACE: 0.15, H_DEEP: 0.09, H_TRIS: 96,
};

const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3();
const _A = new Float64Array(SHELL.NC * 6), _S = new Float64Array(SHELL.NC), _X = new Float64Array(6);
const _CP = new Float64Array(SHELL.NC * 7);   // per contact: world point (3), world normal (3), lack

/** closest point on triangle (a,b,c) to p (flat arrays at offsets), into out[0..2] (Ericson 5.1.5) */
function closest(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, out) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { out[0] = ax; out[1] = ay; out[2] = az; return; }
  const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { out[0] = bx; out[1] = by; out[2] = bz; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); out[0] = ax + abx * v; out[1] = ay + aby * v; out[2] = az + abz * v; return; }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) { out[0] = cx; out[1] = cy; out[2] = cz; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); out[0] = ax + acx * w; out[1] = ay + acy * w; out[2] = az + acz * w; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); out[0] = bx + (cx - bx) * w; out[1] = by + (cy - by) * w; out[2] = bz + (cz - bz) * w; return; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  out[0] = ax + abx * v + acx * w; out[1] = ay + aby * v + acy * w; out[2] = az + abz * v + acz * w;
}
const _c3 = new Float64Array(3);

/**
 * One garment's grid for one joint, built a few triangles at a time: `tris` corners in the joint's frame (its units),
 * normals out of her. `step()` does SHELL.TRIS triangles; `done` once all are in.
 */
class Grid {
  constructor(bone, tris, nrm, unit) {
    this.bone = bone; this.tris = tris; this.nrm = nrm; this.unit = unit;   // unit: metres per joint unit
    const n = tris.length / 9, cell = SHELL.CELL / unit, band = SHELL.BAND / unit;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n * 3; i++) for (let a = 0; a < 3; a++) { const v = tris[i * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    for (let a = 0; a < 3; a++) { lo[a] -= band + cell; hi[a] += band + cell; }
    this.lo = lo; this.cell = cell; this.band = band;
    this.nx = Math.ceil((hi[0] - lo[0]) / cell) + 1; this.ny = Math.ceil((hi[1] - lo[1]) / cell) + 1; this.nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    this.hi = [lo[0] + (this.nx - 1) * cell, lo[1] + (this.ny - 1) * cell, lo[2] + (this.nz - 1) * cell];
    const N = this.nx * this.ny * this.nz;
    this.d = new Float32Array(N).fill(band);      // signed, joint units
    this.u = new Float32Array(N).fill(Infinity);  // unsigned, while it is built
    this.t = 0; this.n = n; this.done = n === 0;
    if (this.done) this.u = null;
  }

  step(count = SHELL.TRIS) {
    const T = this.tris, Nn = this.nrm, d = this.d, u = this.u, lo = this.lo, cell = this.cell, band = this.band, nx = this.nx, ny = this.ny, nz = this.nz;
    const end = Math.min(this.n, this.t + count);
    for (let t = this.t; t < end; t++) {
      const o = t * 9, ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
      const nX = Nn[t * 3], nY = Nn[t * 3 + 1], nZ = Nn[t * 3 + 2];
      // (M4 w20: a triangle with no area is skipped. Its closest point divided 0 by 0 (closest(): 1 / (va + vb + vc)), and
      //  the NaN went into the grid (rung 2's Outfit_pan_2 on spine_02 and spine_03: about 19,600 cells of each), then into
      //  a contact's slope and the piece's push: the stowed bow's or lance's turn NaN for good, every kit line NaN, and the
      //  check's looks all full ones (hour two leg 4: clearCloth 22-39 ms a frame, 88 frames over 50 ms))
      { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
        if (!(fx * fx + fy * fy + fz * fz > 1e-24 * cell * cell * cell * cell)) continue; }
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - band - lo[0]) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) + band - lo[0]) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - band - lo[1]) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) + band - lo[1]) / cell));
      const k0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - band - lo[2]) / cell)), k1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) + band - lo[2]) / cell));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = lo[0] + i * cell, py = lo[1] + j * cell, pz = lo[2] + k * cell;
        closest(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, _c3);
        const ex = px - _c3[0], ey = py - _c3[1], ez = pz - _c3[2], e = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (!(e <= band)) continue;   // (and never a NaN)
        const id = i + nx * (j + ny * k);
        if (e >= u[id]) continue;
        u[id] = e;
        // under the surface: nearly straight under it (not beside its edge: a belt's lower edge is open cloth)
        const s = ex * nX + ey * nY + ez * nZ;
        d[id] = e > 1e-9 && s < -SHELL.UNDER * e ? -e : e;
      }
    }
    this.t = end;
    if (end >= this.n) { this.done = true; this.u = null; }
    return this.done;
  }

  /** the signed distance at p (joint frame), joint units; +band outside the grid */
  read(x, y, z) {
    const lo = this.lo, c = this.cell;
    const fx = (x - lo[0]) / c, fy = (y - lo[1]) / c, fz = (z - lo[2]) / c;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= this.nx - 1 || fy >= this.ny - 1 || fz >= this.nz - 1) return this.band;
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b = fy - j, g = fz - k, nx = this.nx, nxy = nx * this.ny, D = this.d;
    const o = i + nx * j + nxy * k;
    const c00 = D[o] + (D[o + 1] - D[o]) * a, c10 = D[o + nx] + (D[o + nx + 1] - D[o + nx]) * a;
    const c01 = D[o + nxy] + (D[o + nxy + 1] - D[o + nxy]) * a, c11 = D[o + nxy + nx] + (D[o + nxy + nx + 1] - D[o + nxy + nx]) * a;
    const c0 = c00 + (c10 - c00) * b, c1 = c01 + (c11 - c01) * b;
    return c0 + (c1 - c0) * g;
  }
}

/**
 * (M4 w19 fix round) One garment's back as a height field on one joint (SHELL.HEIGHT): `tris` corners in the joint's
 * frame, `L`, `U`, `B` her bind frame's left, up and back in it (unit vectors), `unit` metres per joint unit. Built a few
 * triangles a step as Grid. `lack(x, y, z, mar)` is how far the point (joint frame) is short of the back + mar (joint units;
 * 0 clear, or past H_DEEP in, or over no cloth).
 */
class HeightGrid {
  constructor(bone, tris, nrm, unit, L, U, B) {
    this.bone = bone; this.tris = tris; this.unit = unit; this.height = true;
    this.L = L; this.U = U; this.B = B;
    const n = tris.length / 9, cell = SHELL.H_CELL / unit, deep = SHELL.H_DEEP / unit;
    // (only the triangles that face back)
    const keep = [];
    for (let t = 0; t < n; t++) if (nrm[t * 3] * B[0] + nrm[t * 3 + 1] * B[1] + nrm[t * 3 + 2] * B[2] > SHELL.H_FACE) keep.push(t);
    this.keep = keep;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const t of keep) for (let e = 0; e < 3; e++) {
      const o = t * 9 + e * 3, x = tris[o], y = tris[o + 1], z = tris[o + 2];
      const u = x * L[0] + y * L[1] + z * L[2], v = x * U[0] + y * U[1] + z * U[2];
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
      if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z;
    }
    for (let a = 0; a < 3; a++) { lo[a] -= deep + cell; hi[a] += deep + cell; }
    this.lo = lo; this.hi = hi; this.cell = cell; this.deep = deep;
    this.u0 = u0 - cell; this.v0 = v0 - cell;
    this.nu = keep.length ? Math.ceil((u1 - u0) / cell) + 3 : 1; this.nv = keep.length ? Math.ceil((v1 - v0) / cell) + 3 : 1;
    this.h = new Float32Array(this.nu * this.nv).fill(-Infinity);
    this.t = 0; this.n = keep.length; this.done = this.n === 0;
  }

  step(count = SHELL.H_TRIS) {
    const T = this.tris, L = this.L, U = this.U, B = this.B, H = this.h, cell = this.cell, nu = this.nu, nv = this.nv, u0 = this.u0, v0 = this.v0;
    const end = Math.min(this.n, this.t + count);
    for (let q = this.t; q < end; q++) {
      const o = this.keep[q] * 9;
      const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
      const e = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - bx, cy - by, cz - bz), Math.hypot(ax - cx, ay - cy, az - cz));
      const m = Math.max(1, Math.min(200, Math.ceil(e / (cell * 0.5))));
      for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {
        const a = i / m, b = j / m, c = 1 - a - b;
        const x = ax * c + bx * a + cx * b, y = ay * c + by * a + cy * b, z = az * c + bz * a + cz * b;
        const iu = Math.floor((x * L[0] + y * L[1] + z * L[2] - u0) / cell), iv = Math.floor((x * U[0] + y * U[1] + z * U[2] - v0) / cell);
        if (iu < 0 || iv < 0 || iu >= nu || iv >= nv) continue;
        const w = x * B[0] + y * B[1] + z * B[2], id = iu + nu * iv;
        if (w > H[id]) H[id] = w;
      }
    }
    this.t = end;
    if (end >= this.n) this.done = true;
    return this.done;
  }

  /** how far point (x, y, z) (joint frame) is short of her back + mar (joint units); 0: clear, past H_DEEP in, or no cloth */
  lack(x, y, z, mar) {
    const L = this.L, U = this.U, B = this.B, cell = this.cell, nu = this.nu;
    const fu = (x * L[0] + y * L[1] + z * L[2] - this.u0) / cell, fv = (x * U[0] + y * U[1] + z * U[2] - this.v0) / cell;
    if (fu < 0 || fv < 0 || fu >= nu - 1 || fv >= this.nv - 1) return 0;
    const i = fu | 0, j = fv | 0, H = this.h, o = i + nu * j;
    // (the furthest back of the four cells round it: a sample between two never slips under the higher)
    let hb = H[o]; if (H[o + 1] > hb) hb = H[o + 1]; if (H[o + nu] > hb) hb = H[o + nu]; if (H[o + nu + 1] > hb) hb = H[o + nu + 1];
    if (hb === -Infinity) return 0;
    const lack = hb + mar - (x * B[0] + y * B[1] + z * B[2]);
    return lack > 0 && lack < this.deep ? lack : 0;
  }
}

/** Each piece's surface samples, in the kit's bind space (as kitClear's `kV`), in 5 cm cells. */
function kitSamples(km, bit, sc) {
  const g = km.geometry, P = g.getAttribute('_piece'), pos = g.getAttribute('position'), ix = g.index;
  const bp = new Map(), v = new THREE.Vector3();
  const at = (i) => { let q = bp.get(i); if (!q) { q = v.fromBufferAttribute(pos, i).applyMatrix4(km.bindMatrix).toArray(); bp.set(i, q); } return q; };
  const sp = SHELL.KIT_STEP / sc, h = sp * 0.5, seen = new Set(), pts = [];
  const add = (x, y, z) => { const k = `${Math.round(x / h)},${Math.round(y / h)},${Math.round(z / h)}`; if (seen.has(k)) return; seen.add(k); pts.push(x, y, z); };
  for (let t = 0; t + 2 < ix.count; t += 3) {
    const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2);
    if (!(Math.round(P.getX(a)) & bit) || !(Math.round(P.getX(b)) & bit) || !(Math.round(P.getX(c)) & bit)) continue;
    const A = at(a), B = at(b), C = at(c);
    const L = Math.max(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]));
    const n = Math.max(1, Math.min(64, Math.ceil(L / sp)));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { const u = i / n, w = j / n, z = 1 - u - w; add(A[0] * z + B[0] * u + C[0] * w, A[1] * z + B[1] * u + C[1] * w, A[2] * z + B[2] * u + C[2] * w); }
  }
  // 5 cm cells: each cell's centre and reach, and its samples in a row
  const CC = 0.05 / sc, cells = new Map();
  for (let s = 0; s < pts.length; s += 3) { const k = `${Math.floor(pts[s] / CC)},${Math.floor(pts[s + 1] / CC)},${Math.floor(pts[s + 2] / CC)}`; let e = cells.get(k); if (!e) cells.set(k, (e = [])); e.push(s / 3); }
  const nc = cells.size, cP = new Float32Array(nc * 3), cR = new Float32Array(nc), cS = new Int32Array(nc + 1), S = new Float32Array(pts.length);
  let ci = 0, si = 0;
  for (const list of cells.values()) {
    let x = 0, y = 0, z = 0;
    for (const s of list) { x += pts[s * 3]; y += pts[s * 3 + 1]; z += pts[s * 3 + 2]; }
    x /= list.length; y /= list.length; z /= list.length;
    let r = 0;
    cS[ci] = si;
    for (const s of list) { r = Math.max(r, Math.hypot(pts[s * 3] - x, pts[s * 3 + 1] - y, pts[s * 3 + 2] - z)); S[si * 3] = pts[s * 3]; S[si * 3 + 1] = pts[s * 3 + 1]; S[si * 3 + 2] = pts[s * 3 + 2]; si++; }
    cP[ci * 3] = x; cP[ci * 3 + 1] = y; cP[ci * 3 + 2] = z; cR[ci] = r; ci++;
  }
  cS[nc] = si;
  return { S, n: si, cP, cR, cS, nc };
}

export class KitShell {
  /** `clear` the KitClear, `limits` its KIT_CLEAR (the pushes' caps) */
  constructor(clear, limits) {
    this.clear = clear; this.L = limits;
    this.grids = [];        // the grids in use (all built)
    this.job = null;        // the next set, while it builds
    this.row = undefined; this._planAt = 0;
    this.kitGeo = null; this.samples = {};
    this.info = { lack: 0, moved: 0 };
  }

  /** Her drawn trunk triangles near the kit now, by mesh and joint: the grids to build (cached on the geometry). */
  _plan() {
    const kit = this.clear.kit, model = kit.player.model, km = kit.meshes[0];
    model.updateMatrixWorld(true);
    const ms = model.getWorldScale(_w).x || 1;
    const meshes = [];
    model.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible || o === km || !o.geometry.index) return;
      const hp = o.userData?.heroPart || '';
      if ((/^outfit:/.test(hp) && o.name !== 'Caster') || o.geometry.getAttribute('_hidemask')) meshes.push(o);
    });
    // the kit where it sits now, as 5 cm cells (world): her triangles further than NEAR are not read
    const near = [];
    for (const X of this.clear.pieces) {
      const K = this.samples[X.name]; if (!K) continue;
      const E = this.clear._K(X.sockSlot);
      for (let c = 0; c < K.nc; c++) { const x = K.cP[c * 3], y = K.cP[c * 3 + 1], z = K.cP[c * 3 + 2]; near.push(E[0] * x + E[4] * y + E[8] * z + E[12], E[1] * x + E[5] * y + E[9] * z + E[13], E[2] * x + E[6] * y + E[10] * z + E[14], K.cR[c] * X.sc * ms); }
    }
    // (as 10 cm voxels, each kit cell's reach out to NEAR marked: one look-up a triangle)
    const NEAR = SHELL.NEAR * ms, VX = 0.1 * ms, vox = new Set(), vk = (a, b, c) => ((a + 512) * 1024 + (b + 512)) * 1024 + (c + 512);
    for (let i = 0; i < near.length; i += 4) {
      const r = NEAR + near[i + 3], x0 = Math.floor((near[i] - r) / VX), x1 = Math.floor((near[i] + r) / VX), y0 = Math.floor((near[i + 1] - r) / VX), y1 = Math.floor((near[i + 1] + r) / VX), z0 = Math.floor((near[i + 2] - r) / VX), z1 = Math.floor((near[i + 2] + r) / VX);
      for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) for (let c = z0; c <= z1; c++) vox.add(vk(a, b, c));
    }
    const isNear = (x, y, z) => vox.has(vk(Math.floor(x / VX), Math.floor(y / VX), Math.floor(z / VX)));
    const out = [];
    for (const m of meshes) {
      const g = m.geometry, ix = g.index, pos = g.attributes.position, nrm = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      if (!si || !sw) continue;
      const bones = m.skeleton.bones, trunk = bones.map((b) => SHELL.TRUNK.test(b?.name || ''));
      const dr = g.drawRange, end = Math.min(ix.count, dr.start + (Number.isFinite(dr.count) ? dr.count : ix.count));
      const key = `${m.bindMatrix.elements.join()}|${dr.start}|${end}`;
      const cache = g.userData._r5shell || (g.userData._r5shell = new Map());
      // the vertices: their trunk weight and main trunk joint (kept on the geometry)
      let VW = g.userData._r5shellW;
      if (!VW || VW.n !== pos.count) {
        const vw = new Float32Array(pos.count), vj = new Int16Array(pos.count).fill(-1);
        for (let i = 0; i < pos.count; i++) {
          let wt = 0, bj = -1, bw = 0;
          for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k); if (!(w > 0)) continue; if (trunk[j]) { wt += w; if (w > bw) { bw = w; bj = j; } } }
          vw[i] = wt; vj[i] = bj;
        }
        VW = g.userData._r5shellW = { n: pos.count, vw, vj };
      }
      const { vw, vj } = VW;
      // (each trunk joint's frame now, to place a triangle's first corner without skinning it)
      const jM = new Map();
      const byJ = new Map();
      m.updateMatrixWorld(true);
      for (let t = dr.start - (dr.start % 3); t + 2 < end; t += 3) {
        const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2);
        if (vw[a] < SHELL.MIN_W || vw[b] < SHELL.MIN_W || vw[c] < SHELL.MIN_W) continue;
        // the triangle's joint: its corners' heaviest trunk joint, by count
        const j = vj[a] === vj[b] || vj[a] === vj[c] ? vj[a] : vj[b] === vj[c] ? vj[b] : vj[a];
        if (j < 0) continue;
        // near the kit now? (its first corner, on its main joint)
        let J = jM.get(j); if (!J) { J = new THREE.Matrix4().multiplyMatrices(m.matrixWorld, m.bindMatrixInverse).multiply(bones[j].matrixWorld).multiply(m.skeleton.boneInverses[j]).multiply(m.bindMatrix); jM.set(j, J); }
        _v.fromBufferAttribute(pos, a).applyMatrix4(J);
        if (!isNear(_v.x, _v.y, _v.z)) continue;
        let L = byJ.get(j); if (!L) byJ.set(j, (L = [])); L.push(t);
      }
      for (const [j, list] of byJ) {
        const ck = `${key}|${j}|${list.length}|${list[0]}|${list[list.length - 1]}`;
        let G = cache.get(ck);
        if (!G) {
          // the corners in the joint's frame: boneInverse x bindMatrix x position
          _m.multiplyMatrices(m.skeleton.boneInverses[j], m.bindMatrix);
          const tris = new Float32Array(list.length * 9), nr = new Float32Array(list.length * 3);
          list.forEach((t, q) => {
            let nx = 0, ny = 0, nz = 0;
            for (let e = 0; e < 3; e++) {
              const i = ix.getX(t + e);
              _v.fromBufferAttribute(pos, i).applyMatrix4(_m); tris[q * 9 + e * 3] = _v.x; tris[q * 9 + e * 3 + 1] = _v.y; tris[q * 9 + e * 3 + 2] = _v.z;
              if (nrm) { _w.fromBufferAttribute(nrm, i).transformDirection(_m); nx += _w.x; ny += _w.y; nz += _w.z; }
            }
            // (the face's own normal, turned the way the drawn normals point: out of her)
            const o = q * 9, ux = tris[o + 3] - tris[o], uy = tris[o + 4] - tris[o + 1], uz = tris[o + 5] - tris[o + 2], vx = tris[o + 6] - tris[o], vy = tris[o + 7] - tris[o + 1], vz = tris[o + 8] - tris[o + 2];
            let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
            const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
            if (nrm && fx * nx + fy * ny + fz * nz < 0) { fx = -fx; fy = -fy; fz = -fz; }
            nr[q * 3] = fx; nr[q * 3 + 1] = fy; nr[q * 3 + 2] = fz;
          });
          // the joint's units in metres: its frame's scale in the world, her model's scale out
          _mi.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse).multiply(bones[j].matrixWorld);
          const unit = (_w.setFromMatrixScale(_mi).x || 1) / ms;
          if (SHELL.HEIGHT && SHELL.HEIGHT.test(bones[j].name)) {
            // (her bind frame's left, up and back, in the joint's frame: the mesh's own axes through boneInverse x bindMatrix)
            const ax = (x, y, z) => { _w.set(x, y, z).transformDirection(_m); return [_w.x, _w.y, _w.z]; };
            G = new HeightGrid(bones[j], tris, nr, unit, ax(1, 0, 0), ax(0, 1, 0), ax(0, 0, -1));
          } else G = new Grid(bones[j], tris, nr, unit);
          cache.set(ck, G);
        }
        out.push({ G, mesh: m, bone: bones[j] });
      }
    }
    return out;
  }

  /** Each frame before the pieces are read: the kit's samples once; her shell's grids, a few triangles a frame. */
  tick(row, all = false) {
    const kit = this.clear.kit, km = kit.meshes[0];
    if (!km || !this.clear.ok) return;
    if (this.kitGeo !== km.geometry) {
      this.kitGeo = km.geometry; this.samples = {};
      for (const X of this.clear.pieces) this.samples[X.name] = kitSamples(km, X.bit, X.sc);
      this.row = undefined; this.grids = [];
    }
    if (row !== this.row) { this.row = row; this.job = null; this._planAt = 2; }
    // (R-M4-71: never all at once on the page. The whole set for the Veil is about 4,900 triangles, 135 ms at once in
    //  Node: the plan waits two frames after an outfit change (kitClear's own job comes first), then SHELL.TRIS triangles
    //  a frame, about 0.4 ms, so the shell is whole some 5 s after the coat goes on; until then the last set holds)
    if (!this.job && this._planAt > 0) { if (--this._planAt > 0 && !all) return; this._planAt = 0; this.job = this._plan(); }
    if (!this.job) return;
    let budget = all ? Infinity : SHELL.TRIS;
    for (const e of this.job) {
      if (e.G.done) continue;
      const before = e.G.t;
      e.G.step(all ? e.G.n : e.G.height ? budget * (SHELL.H_TRIS / SHELL.TRIS) : budget);
      budget -= e.G.height ? (e.G.t - before) * (SHELL.TRIS / SHELL.H_TRIS) : e.G.t - before;
      if (!e.G.done || budget <= 0) break;
    }
    if (this.job.every((e) => e.G.done)) { this.grids = this.job; this.job = null; return; }
    if (!all && SHELL.WARM && !this.grids.length) this._warm();
  }

  /**
   * (M4 w23 kit lane, R-M4-82: the kit check's worst step) While the FIRST set builds (no grids in use yet), one piece a
   * frame is read against the grids built so far, and the read thrown away: nothing moves, and info.lack is put back. The
   * worst step of kitclear-walk.mjs (step 110, 6-8 ms against a median of 1.2-2) was the shell's first live frame: the
   * whole set came on at once, and its reads (_contacts, Grid.read, HeightGrid.lack), never run before in that page,
   * ran cold. Read a little each frame while it builds, they are warm by then. Not after an outfit change (the code has
   * run by then; the old set holds until the new one is whole).
   */
  _warm() {
    const P = this.clear.pieces, W = this._wg || (this._wg = []);
    W.length = 0;
    for (const e of this.job) if (e.G.done) W.push(e);
    if (!W.length || !P.length) return;
    // (on a stamp of its own, never a frame's: the joints' and slots' caches it fills (kitClear _K, fresh) are not this
    //  frame's, so nothing read after it this frame comes from them: the check runs as it would without the read)
    const C = this.clear, st = C.stamp, X = P[(this._wi = ((this._wi | 0) + 1) % P.length)], lk = this.info.lack;
    this._ws = ((this._ws | 0) + 1) & 0x3fffffff;
    C.stamp = -1 - this._ws; this.grids = W;
    try { this._contacts(X); } finally { C.stamp = st; this.grids = []; this.info.lack = lk; }
  }

  /** (probes and benches) the whole set now, as it stands some seconds after an outfit change on the page */
  prebuild(row) { this.tick(row, true); }

  /** The joint's frame from the world, this frame, into `out`: (mesh.matrixWorld x bindMatrixInverse x bone.matrixWorld)^-1 */
  _inv(e, out) {
    const m = e.mesh;
    _m.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse).multiply(e.bone.matrixWorld);
    return out.copy(_m).invert();
  }

  /**
   * Read piece X against the shell: its contacts (deepest per 5 cm cell, at most NC) into _CP. Returns how many, and the
   * worst lack in this.info.lack (m).
   */
  _contacts(X) {
    const K = this.samples[X.name]; if (!K) return 0;
    const E = this.clear._K(X.sockSlot), sc = X.sc, MAR = SHELL.MARGIN;
    let nc = 0, worst = 0;
    const R = this._R || (this._R = []);
    for (let gi = 0; gi < this.grids.length; gi++) {
      const e = this.grids[gi], G = e.G;
      const inv = R[gi] || (R[gi] = new THREE.Matrix4());
      // (kit bind space -> the joint's frame: inv x E)
      _mi.fromArray(E).premultiply(this._inv(e, inv));
      const M = _mi.elements, u = G.unit, gl = G.lo, gh = G.hi, s2 = sc / u;   // (u: metres per joint unit; s2: joint units per kit unit)
      for (let c = 0; c < K.nc; c++) {
        const x = K.cP[c * 3], y = K.cP[c * 3 + 1], z = K.cP[c * 3 + 2], r = K.cR[c] * s2;
        const px = M[0] * x + M[4] * y + M[8] * z + M[12], py = M[1] * x + M[5] * y + M[9] * z + M[13], pz = M[2] * x + M[6] * y + M[10] * z + M[14];
        if (px + r < gl[0] || py + r < gl[1] || pz + r < gl[2] || px - r > gh[0] || py - r > gh[1] || pz - r > gh[2]) continue;
        let best = 0, bs = -1;
        const hg = G.height === true, mJ = MAR / u;
        for (let s = K.cS[c]; s < K.cS[c + 1]; s++) {
          const sx = K.S[s * 3], sy = K.S[s * 3 + 1], sz = K.S[s * 3 + 2];
          const qx = M[0] * sx + M[4] * sy + M[8] * sz + M[12], qy = M[1] * sx + M[5] * sy + M[9] * sz + M[13], qz = M[2] * sx + M[6] * sy + M[10] * sz + M[14];
          const lack = hg ? G.lack(qx, qy, qz, mJ) * u : MAR - G.read(qx, qy, qz) * u;
          if (lack > best) { best = lack; bs = s; }
        }
        if (bs < 0) continue;
        if (best > worst) worst = best;
        // the contact: the sample (world) and the shell's outward slope there (world; a height field's: her back)
        const sx = K.S[bs * 3], sy = K.S[bs * 3 + 1], sz = K.S[bs * 3 + 2];
        const qx = M[0] * sx + M[4] * sy + M[8] * sz + M[12], qy = M[1] * sx + M[5] * sy + M[9] * sz + M[13], qz = M[2] * sx + M[6] * sy + M[10] * sz + M[14];
        const h = G.cell;
        if (hg) _v.set(G.B[0], G.B[1], G.B[2]);
        else _v.set(G.read(qx + h, qy, qz) - G.read(qx - h, qy, qz), G.read(qx, qy + h, qz) - G.read(qx, qy - h, qz), G.read(qx, qy, qz + h) - G.read(qx, qy, qz - h));
        if (!(_v.lengthSq() >= 1e-12)) continue;   // (M4 w20: a NaN slope too)
        // (into the world: the joint frame's turn)
        _m.copy(inv).invert();
        _v.transformDirection(_m);
        let k = nc;
        if (nc >= SHELL.NC) { let mn = 0; for (let q = 1; q < nc; q++) if (_CP[q * 7 + 6] < _CP[mn * 7 + 6]) mn = q; if (_CP[mn * 7 + 6] >= best) continue; k = mn; } else nc++;
        const o = k * 7;
        (this._cj || (this._cj = []))[k] = e.bone.name + ':' + e.mesh.name;
        _CP[o] = E[0] * sx + E[4] * sy + E[8] * sz + E[12]; _CP[o + 1] = E[1] * sx + E[5] * sy + E[9] * sz + E[13]; _CP[o + 2] = E[2] * sx + E[6] * sy + E[10] * sz + E[14];
        _CP[o + 3] = _v.x; _CP[o + 4] = _v.y; _CP[o + 5] = _v.z; _CP[o + 6] = best;
      }
    }
    this.info.lack = worst;
    return nc;
  }

  /** (M4 w19 fix round) piece X's worst lack against the shell now (m; 0: clear or no shell yet), nothing moved */
  lackOf(X) {
    if (!this.grids.length) return 0;
    this._contacts(X);
    return this.info.lack;
  }

  /** (probes) contact i of the last read: [x, y, z, nx, ny, nz, lack] (world) and its joint */
  dbgC(i) { return [..._CP.slice(i * 7, i * 7 + 7), this._cj?.[i]]; }

  /** Move piece X out of the shell (a turn about its strap and a slide, as kitClear's pushes). Returns its worst lack. */
  solve(X, coat = true) {
    if (!this.grids.length || !(coat ? SHELL.PIECES : SHELL.PIECES_BACK).includes(X.name)) return 0;
    const C = this.clear, kit = C.kit, sw = SHELL.SHIFT_W[X.name] ?? X.shiftW;
    const par = X.bit === 1 ? kit.socket?.parent : X.sock.parent;
    if (!par || (X.bit === 1 && !kit.carry)) return 0;
    let lack = 0;
    for (let it = 0; it < SHELL.ITERS; it++) {
      const nc = this._contacts(X);
      lack = this.info.lack;
      if (!nc) break;
      if (!C._pivotW(X, _p)) break;
      for (let i = 0; i < nc; i++) {
        const o = i * 7, k = i * 6;
        _w.set(_CP[o] - _p.x, _CP[o + 1] - _p.y, _CP[o + 2] - _p.z);
        _v.set(_CP[o + 3], _CP[o + 4], _CP[o + 5]);
        _w.cross(_v);
        _A[k] = _w.x; _A[k + 1] = _w.y; _A[k + 2] = _w.z;
        _A[k + 3] = _v.x * sw; _A[k + 4] = _v.y * sw; _A[k + 5] = _v.z * sw;
        _S[i] = Math.min(_CP[o + 6], SHELL.STEP_MAX) * (C._ms || 1);
      }
      _X.fill(0);
      for (let r = 0; r < 8; r++) for (let i = 0; i < nc; i++) {
        const k = i * 6;
        const ax = _A[k] * _X[0] + _A[k + 1] * _X[1] + _A[k + 2] * _X[2] + _A[k + 3] * _X[3] + _A[k + 4] * _X[4] + _A[k + 5] * _X[5];
        const want = _S[i] - ax;
        if (want <= 0) continue;
        const n2 = _A[k] * _A[k] + _A[k + 1] * _A[k + 1] + _A[k + 2] * _A[k + 2] + _A[k + 3] * _A[k + 3] + _A[k + 4] * _A[k + 4] + _A[k + 5] * _A[k + 5];
        if (n2 < 1e-12) continue;
        const f = want / n2;
        for (let q = 0; q < 6; q++) _X[q] += f * _A[k + q];
      }
      // (M4 w20: never a NaN into the push: it stays there for good)
      if (!(Number.isFinite(_X[0] + _X[1] + _X[2] + _X[3] + _X[4] + _X[5]))) break;
      // into the frame the push is kept in (as kitClear._push), within its caps
      par.getWorldQuaternion(_q).invert();
      _v.set(_X[0], _X[1], _X[2]).applyQuaternion(_q);
      X.st.add(_v);
      const KC = this.L;
      const l = X.st.length(), mT = X.bit === 1 ? KC.LANCE_TURN : KC.MAX_TURN;
      if (l > mT) X.st.multiplyScalar(mT / l);
      _w.set(_X[3], _X[4], _X[5]).multiplyScalar(sw).applyQuaternion(_q);
      X.tr.add(_w);
      const lt = X.tr.length();
      if (lt > KC.MAX_SHIFT) X.tr.multiplyScalar(KC.MAX_SHIFT / lt);
      C._apply(X);
      this.info.moved++;
    }
    return lack;
  }
}
