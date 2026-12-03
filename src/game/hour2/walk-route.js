/**
 * A WALKABLE LINE OVER THE ISLAND'S GROUND (Milestone 3 wave 3, area E): A* on a grid of `cell` m over a box, no step
 * steeper than `maxDeg`, the island's height handed in (`heightAt`: the recipe's in Node, the drawn terrain's sampled
 * in the page by the runner), and no cell inside the game's colliders (`blocked`, built by `footprint` from the
 * colliders in collision.register's shape, grown by the walker's `pad`). The hour-two runner walks leg 6's long legs
 * along it (tools/gates/systems/hour-two.mjs).
 *
 * Why (wave 3b): at 4c14e00 (run 20261121T014109Z-4c14e00-m3w3-review-hour2) the walk to Oro stalled against Ninewalls'
 * outer wall on the west face and the climb from Oro stalled between the crescent walls (wall-3 and wall-4, 48 m from
 * the tree): the line knew the ground and not the walls. At 3f3c32e a straight climb stalled 104 m short on the shelf's
 * 33-37 deg south face, so the slope bar stays.
 *
 * The line returned is thinned by sight: a waypoint is kept only where the straight walk from the last one would cross a
 * blocked cell, a step over the bar, or run past `every` m, so no leg between two waypoints cuts a wall's end. Pure: no
 * THREE, no DOM.
 *
 *   walkRoute(heightAt, a, b, { cell, maxDeg, box, pad, every, blocked }) -> [{ x, z }] | null
 *
 * The cell is 1 m (wave 3b): on 2 m (and on 1.5 m) cells the line through Ninewalls' south-west gap and the tube mouth's
 * forecourt opened or closed with the grid's phase (the Yards' corner from Oro: none on 2 m at any of three phases, and
 * one at every phase on 1 m; 100-160 ms in Node).
 *   footprint(colliders, pad) -> { blocked(x, z), n }
 */

const D2R = Math.PI / 180;

/**
 * The colliders' footprint on the ground, grown by `pad` m (the walker's radius and a margin). `colliders` are in
 * collision.register's shape ({ shape: { type: 'box', c, half, yaw } | { type: 'capsule', a, b, radius } |
 * { type: 'sphere', c, radius } }, as ninewallsColliders and yardsColliders give them) or the registered record's flat
 * fields ({ type: 'box', cx, cz, hx, hz, yaw, miny, maxy } | { type: 'capsule', ax, az, bx, bz, r } |
 * { type: 'sphere', cx, cz, r }). A box's yaw is collision's (local x = (cos yaw, -sin yaw) in the engine frame, as
 * nav.js _box reads it). Anything under 0.7 m tall is walked over (nav.js's rule).
 */
export function footprint(colliders, pad = 0.8, { minH = 0.7, bucket = 8 } = {}) {
  const items = [];
  for (const raw of colliders || []) {
    // (M3 wave 3c) a collider that does not block (the tube shelter's crust: over her head, the camera's only) is walked
    // under: in collision.register's shape the flag is on the record, not the shape, and was dropped, so in Node the
    // crust closed the tube's floor and no line left the tube shelter
    if (raw?.blocking === false) continue;
    const s = raw?.shape ?? raw;
    if (!s || !s.type) continue;
    let it = null;
    if (s.type === 'box') {
      const cx = s.c ? s.c[0] : s.cx, cz = s.c ? s.c[2] : s.cz, hx = s.half ? s.half[0] : s.hx, hz = s.half ? s.half[2] : s.hz;
      const hy = s.half ? s.half[1] : s.hy ?? ((s.maxy ?? 0) - (s.miny ?? 0)) / 2;
      if (Number.isFinite(hy) && 2 * hy < minH) continue;
      const yaw = s.yaw ?? 0;
      it = { k: 0, cx, cz, hx, hz, cs: Math.cos(-yaw), sn: Math.sin(-yaw), R: Math.hypot(hx, hz) + pad };
    } else if (s.type === 'capsule') {
      const a = s.a ? [s.a[0], s.a[1], s.a[2]] : [s.ax, s.ay, s.az], b = s.b ? [s.b[0], s.b[1], s.b[2]] : [s.bx, s.by, s.bz];
      const r = s.radius ?? s.r;
      if (Number.isFinite(a[1]) && Number.isFinite(b[1]) && Math.abs(b[1] - a[1]) + 2 * r < minH) continue;
      const cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
      it = { k: 1, ax: a[0], az: a[2], bx: b[0], bz: b[2], r: r + pad, cx, cz, R: Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 + r + pad };
    } else if (s.type === 'sphere') {
      const cx = s.c ? s.c[0] : s.cx, cz = s.c ? s.c[2] : s.cz, r = s.radius ?? s.r;
      if (2 * r < minH) continue;
      it = { k: 1, ax: cx, az: cz, bx: cx, bz: cz, r: r + pad, cx, cz, R: r + pad };
    }
    if (it && Number.isFinite(it.cx) && Number.isFinite(it.cz)) items.push(it);
  }
  // a bucket grid so a cell asks only the colliders near it
  const B = new Map(), key = (i, j) => `${i},${j}`;
  for (const it of items) {
    const i0 = Math.floor((it.cx - it.R) / bucket), i1 = Math.floor((it.cx + it.R) / bucket);
    const j0 = Math.floor((it.cz - it.R) / bucket), j1 = Math.floor((it.cz + it.R) / bucket);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!B.has(k)) B.set(k, []); B.get(k).push(it); }
  }
  const p2 = pad * pad;
  const hit = (it, x, z) => {
    if (it.k === 0) {
      const rx = x - it.cx, rz = z - it.cz, lx = rx * it.cs - rz * it.sn, lz = rx * it.sn + rz * it.cs;
      const ex = Math.max(0, Math.abs(lx) - it.hx), ez = Math.max(0, Math.abs(lz) - it.hz);
      return ex * ex + ez * ez <= p2;
    }
    const dx = it.bx - it.ax, dz = it.bz - it.az, L2 = dx * dx + dz * dz;
    const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - it.ax) * dx + (z - it.az) * dz) / L2));
    const qx = it.ax + dx * t - x, qz = it.az + dz * t - z;
    return qx * qx + qz * qz <= it.r * it.r;
  };
  return {
    n: items.length,
    blocked(x, z) {
      const L = B.get(key(Math.floor(x / bucket), Math.floor(z / bucket)));
      if (!L) return false;
      for (const it of L) if (hit(it, x, z)) return true;
      return false;
    },
  };
}

export function walkRoute(heightAt, a, b, { cell = 1, maxDeg = 26, box = null, pad = 60, every = 10, blocked = null } = {}) {
  const bx = box ?? [Math.min(a.x, b.x) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.z, b.z) + pad];
  // the grid's nodes on whole multiples of the cell, so the same ground gives the same line from any start
  const x0 = Math.floor(bx[0] / cell) * cell, z0 = Math.floor(bx[1] / cell) * cell, [, , x1, z1] = bx;
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, N = nx * nz;
  const H = new Float32Array(N), X = new Uint8Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell;
    H[j * nx + i] = heightAt(x, z);
    if (blocked && blocked(x, z)) X[j * nx + i] = 1;
  }
  const tan = Math.tan(maxDeg * D2R);
  const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  const si = cl(Math.round((a.x - x0) / cell), nx), sj = cl(Math.round((a.z - z0) / cell), nz);
  let gi = cl(Math.round((b.x - x0) / cell), nx), gj = cl(Math.round((b.z - z0) / cell), nz);
  const s = sj * nx + si;
  X[s] = 0;   // she stands there
  // a goal inside a collider's pad (Oro by the tube mouth's jambs): the nearest free cell within 8 m of it
  if (X[gj * nx + gi]) {
    let best = null, bd = Infinity;
    const R = Math.ceil(8 / cell);
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
      const ii = gi + di, jj = gj + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || X[jj * nx + ii]) continue;
      const d = Math.hypot(di, dj);
      if (d < bd) { bd = d; best = [ii, jj]; }
    }
    if (!best) return null;
    [gi, gj] = best;
  }
  const goal = gj * nx + gi;
  const g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N);
  // binary heap of [f, k]
  const hk = [], hf = [];
  const push = (f, k) => { let i = hk.length; hk.push(k); hf.push(f); while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
  const pop = () => {
    const k = hk[0], lk = hk.pop(), lf = hf.pop();
    if (hk.length) {
      hk[0] = lk; hf[0] = lf; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hf[l] < hf[m]) m = l; if (r < hk.length && hf[r] < hf[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; }
    }
    return k;
  };
  const heur = (k) => Math.hypot((k % nx) - gi, ((k / nx) | 0) - gj) * cell;
  g[s] = 0; push(heur(s), s);
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (hk.length) {
    const k = pop();
    if (shut[k]) continue;
    shut[k] = 1;
    if (k === goal) break;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of D) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const kk = jj * nx + ii;
      if (shut[kk] || X[kk]) continue;
      // a diagonal does not squeeze between two blocked cells
      if (di && dj && (X[j * nx + ii] || X[jj * nx + i])) continue;
      const d = Math.hypot(di, dj) * cell, dh = Math.abs(H[kk] - H[k]);
      if (dh / d > tan) continue;
      const c = g[k] + d + dh;
      if (c < g[kk]) { g[kk] = c; from[kk] = k; push(c + heur(kk), kk); }
    }
  }
  if (from[goal] < 0 && goal !== s) return null;
  const path = [];
  for (let k = goal; k >= 0; k = from[k]) path.push(k);
  path.reverse();
  const P = (k) => ({ x: +(x0 + (k % nx) * cell).toFixed(1), z: +(z0 + ((k / nx) | 0) * cell).toFixed(1) });
  // thin by sight: the straight walk from the last kept point to path[q] stays on free cells and under the bar
  const hAt = (x, z) => {
    const fi = cl((x - x0) / cell, nx), fj = cl((z - z0) / cell, nz);
    const i = Math.min(nx - 2, Math.floor(fi)), j = Math.min(nz - 2, Math.floor(fj)), u = fi - i, v = fj - j;
    return H[j * nx + i] * (1 - u) * (1 - v) + H[j * nx + i + 1] * u * (1 - v) + H[(j + 1) * nx + i] * (1 - u) * v + H[(j + 1) * nx + i + 1] * u * v;
  };
  const freeAt = (x, z) => !X[cl(Math.round((z - z0) / cell), nz) * nx + cl(Math.round((x - x0) / cell), nx)];
  const clear = (p, q) => {
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    if (L > every) return false;
    const n = Math.max(1, Math.ceil(L / (cell / 2)));
    let hp = hAt(p.x, p.z);
    for (let m = 1; m <= n; m++) {
      const x = p.x + (q.x - p.x) * (m / n), z = p.z + (q.z - p.z) * (m / n);
      if (!freeAt(x, z)) return false;
      const h = hAt(x, z);
      if (Math.abs(h - hp) / (L / n) > tan) return false;
      hp = h;
    }
    return true;
  };
  const out = [P(path[0])];
  let last = 0;
  for (let q = 2; q < path.length; q++) {
    if (!clear(out.at(-1), P(path[q]))) { out.push(P(path[q - 1])); last = q - 1; }
  }
  if (last !== path.length - 1 || out.length === 1) out.push(P(path.at(-1)));
  return out;
}

/**
 * (M3 wave 4) THE QUICKEST LINE, not the shortest: the same grid, the cost the SECONDS a sprint takes under the player's own
 * grade law (src/entities/player.js _gradeScale: up a face she loses 1.45 sin of her speed, down it she gains up to 14 %,
 * and the ground's cosine is paid both ways). walkRoute's `d + dh` sends her up the steepest face under its bar, where the
 * law leaves her a quarter of her speed, and bars every face over 26 deg, so a way DOWN goes round by 494 m where 306 m
 * is walkable. In Node on the recipe's ground: the Yards' last
 * head to the tube shelter 98 s at the old line's 26 deg bar (63 s at 32), 48 s here; the tube to the Scar's launch 150 s,
 * 117 s here.
 *
 *   gradeScale(nx, ny, nz, dx, dz)   the law (held to the player's own code by walk-route.test.mjs)
 *   fastRoute(heightAt, a, b, { cell, maxDeg, box, pad, every, blocked, speed }) -> [{ x, z }] | null
 *
 * `maxDeg` is the GROUND's slope (she slides over 50 deg: SLIDE_DEG), and a cell beside a face over it costs half as much
 * again, so the line keeps off the lips (at ddffee4 she stalled in a gully beside a 53-56 deg face at (221, 92)).
 * Sixteen headings (a knight's move too), so a line across a slope is not a staircase.
 */
export function gradeScale(nx, ny, nz, dx, dz) {
  const flat = Math.max(0.35, ny), dl = Math.hypot(nx, nz), wl = Math.hypot(dx, dz);
  if (dl < 1e-4 || wl < 1e-6) return flat;
  const along = (dx * nx + dz * nz) / (wl * dl), grade = Math.sqrt(Math.max(0, 1 - ny * ny));
  if (along < 0) return flat * Math.max(0.26, Math.min(1, 1 + along * grade * 1.45));
  return flat * Math.min(1.14, 1 + along * grade * 0.22);
}

const FAST_D = (() => {
  const out = [];
  for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
    if (!di && !dj) continue;
    if (Math.max(Math.abs(di), Math.abs(dj)) === 2 && !(di % 2 || dj % 2)) continue;
    if (Math.abs(di) + Math.abs(dj) === 2 && (di === 0 || dj === 0)) continue;
    out.push([di, dj]);
  }
  return out;
})();

export function fastRoute(heightAt, a, b, { cell = 1, maxDeg = 47, box = null, pad = 60, every = 8, blocked = null, speed = 6.8, lip = 1.5 } = {}) {
  const bx = box ?? [Math.min(a.x, b.x) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.z, b.z) + pad];
  const x0 = Math.floor(bx[0] / cell) * cell, z0 = Math.floor(bx[1] / cell) * cell;
  const nx = Math.ceil((bx[2] - x0) / cell) + 1, nz = Math.ceil((bx[3] - z0) / cell) + 1, N = nx * nz;
  const H = new Float32Array(N), GX = new Float32Array(N), GZ = new Float32Array(N), X = new Uint8Array(N), K = new Float32Array(N).fill(1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell;
    H[j * nx + i] = heightAt(x, z);
    if (blocked && blocked(x, z)) X[j * nx + i] = 1;
  }
  const tan = Math.tan(maxDeg * D2R), S = new Uint8Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
    GX[k] = (H[j * nx + i1] - H[j * nx + i0]) / ((i1 - i0) * cell);
    GZ[k] = (H[j1 * nx + i] - H[j0 * nx + i]) / ((j1 - j0) * cell);
    if (Math.hypot(GX[k], GZ[k]) > tan) S[k] = 1;
  }
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    for (let dj = -1; dj <= 1 && K[k] === 1; dj++) for (let di = -1; di <= 1; di++) if (S[k + dj * nx + di]) { K[k] = lip; break; }
  }
  for (let k = 0; k < N; k++) if (S[k]) X[k] = 1;
  const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  const near = (p, reach) => {
    const ci = cl(Math.round((p.x - x0) / cell), nx), cj = cl(Math.round((p.z - z0) / cell), nz);
    if (!X[cj * nx + ci]) return cj * nx + ci;
    let best = -1, bd = Infinity;
    const R = Math.ceil(reach / cell);
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
      const i = ci + di, j = cj + dj, d = Math.hypot(di, dj);
      if (i < 0 || j < 0 || i >= nx || j >= nz || X[j * nx + i] || d >= bd) continue;
      bd = d; best = j * nx + i;
    }
    return best;
  };
  const s = near(a, 8), goal = near(b, 8);
  if (s < 0 || goal < 0) return null;
  const g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N);
  const hk = [], hf = [];
  const push = (f, k) => { let i = hk.length; hk.push(k); hf.push(f); while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
  const pop = () => {
    const k = hk[0], lk = hk.pop(), lf = hf.pop();
    if (hk.length) {
      hk[0] = lk; hf[0] = lf; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hf[l] < hf[m]) m = l; if (r < hk.length && hf[r] < hf[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; }
    }
    return k;
  };
  const gi = goal % nx, gj = (goal / nx) | 0;
  // the law's best is 1.03 of the flat sprint (cos x (1 + 0.22 sin), near 12 deg down): the heuristic never overstates
  const heur = (k) => Math.hypot((k % nx) - gi, ((k / nx) | 0) - gj) * cell / (speed * 1.03);
  const secs = (k0, kk, di, dj) => {
    const gx = (GX[k0] + GX[kk]) / 2, gz = (GZ[k0] + GZ[kk]) / 2, ny = 1 / Math.hypot(1, gx, gz);
    return Math.hypot(di, dj) * cell / (speed * gradeScale(-gx * ny, ny, -gz * ny, di, dj));
  };
  g[s] = 0; push(heur(s), s);
  while (hk.length) {
    const k = pop();
    if (shut[k]) continue;
    shut[k] = 1;
    if (k === goal) break;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of FAST_D) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const kk = jj * nx + ii;
      if (shut[kk] || X[kk]) continue;
      if (di && dj && (X[j * nx + ii] || X[jj * nx + i])) continue;
      // a knight's move passes between two cells: both are free
      if (Math.abs(di) === 2 && (X[j * nx + i + di / 2] || X[jj * nx + i + di / 2])) continue;
      if (Math.abs(dj) === 2 && (X[(j + dj / 2) * nx + i] || X[(j + dj / 2) * nx + ii])) continue;
      const c = g[k] + secs(k, kk, di, dj) * (K[k] + K[kk]) / 2;
      if (c < g[kk]) { g[kk] = c; from[kk] = k; push(c + heur(kk), kk); }
    }
  }
  if (from[goal] < 0 && goal !== s) return null;
  const path = [];
  for (let k = goal; k >= 0; k = from[k]) path.push(k);
  path.reverse();
  const P = (k) => ({ x: +(x0 + (k % nx) * cell).toFixed(1), z: +(z0 + ((k / nx) | 0) * cell).toFixed(1) });
  const cellAt = (x, z) => cl(Math.round((z - z0) / cell), nz) * nx + cl(Math.round((x - x0) / cell), nx);
  // thinned by sight AND by the clock: a straight run from the last kept point stays on free cells, off the lips the line
  // kept off, and costs no more than 4 % over the line's own seconds (a straight cut up a face the line went across)
  const run = (p, q) => {
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    if (L > every) return Infinity;
    const n = Math.max(1, Math.ceil(L / (cell / 2)));
    let t = 0;
    for (let m = 1; m <= n; m++) {
      const k = cellAt(p.x + (q.x - p.x) * ((m - 0.5) / n), p.z + (q.z - p.z) * ((m - 0.5) / n));
      if (X[k] || X[cellAt(p.x + (q.x - p.x) * (m / n), p.z + (q.z - p.z) * (m / n))]) return Infinity;
      t += secs(k, k, (q.x - p.x) / n / cell, (q.z - p.z) / n / cell) * K[k];
    }
    return t;
  };
  const out = [P(path[0])];
  let last = 0;
  for (let q = 2; q < path.length; q++) {
    if (run(out.at(-1), P(path[q])) > (g[path[q]] - g[path[last]]) * 1.04 + 0.02) { out.push(P(path[q - 1])); last = q - 1; }
  }
  if (last !== path.length - 1 || out.length === 1) out.push(P(path.at(-1)));
  return out;
}

/** The seconds a sprint takes along a line of waypoints on `heightAt`'s ground, under the grade law (and its metres). */
export function routeSeconds(heightAt, pts, { speed = 6.8, step = 0.5 } = {}) {
  let t = 0, m = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], L = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.ceil(L / step));
    m += L;
    for (let k = 0; k < n; k++) {
      const x = p.x + (q.x - p.x) * ((k + 0.5) / n), z = p.z + (q.z - p.z) * ((k + 0.5) / n), e = 0.5;
      const gx = heightAt(x + e, z) - heightAt(x - e, z), gz = heightAt(x, z + e) - heightAt(x, z - e), ny = 1 / Math.hypot(1, gx, gz);
      t += L / n / (speed * gradeScale(-gx * ny, ny, -gz * ny, q.x - p.x, q.z - p.z));
    }
  }
  return { s: +t.toFixed(1), m: +m.toFixed(0) };
}
