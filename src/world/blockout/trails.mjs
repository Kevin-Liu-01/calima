#!/usr/bin/env node
/**
 * FINDS THE BLOCKOUT'S TRAILS (Milestone 4 wave 1; rule 29) and writes ./trails-data.js. Node only.
 *
 *   node src/world/blockout/trails.mjs            print each trail
 *   node src/world/blockout/trails.mjs --write    and write ./trails-data.js
 *
 * Each trail is a search over the island recipe's ground (1 m cells, 16 step directions) that only takes a step whose
 * climb is TRAIL_GRADE or less and turns at most one direction from the last step (so the two legs of a switchback stand
 * apart and the walk grid sees two decks, not one step between them), never on ground steeper than MAX_CUT (a bench cut deeper than that is not a trail),
 * never into the sea, never up the Pinned Cliff's bands (the wall is not climbable: DF9) and never across the Muster's
 * pegged lines or tripods (muster-layout.js inMusterGround). A step across steep ground
 * costs more, so trails keep to gentle ground where they can. The found line is then thinned to the fewest corners
 * that stay within 0.4 m of it, and each corner's deck height is the ground there.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { heightAt } from '../island/recipe.js';
import { WINCHES } from '../sites/fogharp-layout.js';
import { BASKETS } from '../settlements/mistfold-baskets.js';
import { BENCHMARKS, B10, inWallBand } from './places.js';
import { GATES, inMusterGround } from '../sites/muster-layout.js';
import { WalkGrid } from '../../core/nav.js';
import { makeDeck, withTrails, STAIR_GRADE } from './trails.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GRADE = 0.5;          // must equal trails.js TRAIL_GRADE
const MAX_CUT = 1.4;        // the steepest ground a 3 m bench is cut into (54 deg: a 2.1 m cut at the deck's inner edge)
const TOL = 0.4;
const R = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** The places row 0 needs a way to (round 1: no way on the bare ground). */
const MISTFOLD = { x: 222, z: -261 }, HARP_FLOOR = { x: 176, z: -229 };
/* the Flank's trails start at the Muster's gates, outside its pegged lines and tripods (round 1 started them on line-2,
 * so the decks ran through the lines: the wave 2 check) */
const w1 = WINCHES[0];
export const WANTED = [
  { id: 'trail-winch-1', from: MISTFOLD, to: { x: w1.x, z: w1.z }, padEnd: { x: w1.x, z: w1.z, y: w1.y } },
  // B8 is 135 m above the street: the way up swings far round the spur, so its search box is wider
  { id: 'trail-b8', from: MISTFOLD, to: BENCHMARKS.B8, pad: 220 },
  { id: 'trail-t4', from: BENCHMARKS.B8, to: { x: 64, z: -320 } },
  { id: 'trail-way-in', from: { x: 181.6, z: -145.8 }, to: BENCHMARKS.B7 },
  ...BASKETS.map((b) => ({ id: `trail-${b.id}-a`, from: HARP_FLOOR, to: { x: b.a.x, z: b.a.z }, padEnd: { x: b.a.x, z: b.a.z, y: heightAt(b.a.x, b.a.z) } })),
  { id: 'trail-b9', from: GATES.east, to: { x: -190, z: -112 } },
  { id: 'trail-b10', from: GATES.south, to: { x: B10.x, z: B10.z } },
  { id: 'trail-t5', from: GATES.east, to: { x: -133, z: -165 }, pad: 140 },
];

/* the 16 step directions, in order of angle, so a turn is a change of index */
const DIRS = [];
for (const [dx, dz] of [[1, 0], [1, 1], [2, 1], [1, 2], [0, 1]]) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
  for (const [ax, az] of [[dx, dz], [dz, dx]]) {
    const ex = ax * sx, ez = az * sz, k = `${ex},${ez}`;
    if (!DIRS.some((d) => d.k === k)) DIRS.push({ k, dx: ex, dz: ez, L: Math.hypot(ax, az), ang: Math.atan2(ez, ex) });
  }
}
DIRS.sort((p, q) => p.ang - q.ang);
const ND = DIRS.length;   // 16
/** A step turns at most one direction (about 27 deg) from the last, so a switchback's turn takes 7 steps or more and its two legs stand about 5 m apart. */
const MAX_TURN = 1;
const TURN_COST = 0.3;

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}

/** One trail: the grade-limited search from a to b. */
export function findTrail(a, b, { pad = 70, maxTurn = MAX_TURN, steep = GRADE } = {}) {
  const x0 = Math.floor(Math.min(a.x, b.x) - pad), z0 = Math.floor(Math.min(a.z, b.z) - pad);
  const nx = Math.ceil(Math.max(a.x, b.x) + pad - x0) + 1, nz = Math.ceil(Math.max(a.z, b.z) + pad - z0) + 1;
  const h = new Float32Array(nx * nz), ok = new Uint8Array(nx * nz), sl = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = heightAt(x0 + i, z0 + j);
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i, s = Math.hypot((h[k + 1] - h[k - 1]) / 2, (h[k + nx] - h[k - nx]) / 2);
    sl[k] = s;
    ok[k] = h[k] > 0.3 && s <= MAX_CUT && !inWallBand(x0 + i, z0 + j, 2) && !inMusterGround(x0 + i, z0 + j) ? 1 : 0;
  }
  const idx = (p) => Math.round(p.z - z0) * nx + Math.round(p.x - x0);
  const s0 = idx(a), g0 = idx(b);
  ok[s0] = 1; ok[g0] = 1;
  const gx = g0 % nx, gz = (g0 / nx) | 0;
  // a search state is a cell and the direction the last step took (state = cell * ND + direction)
  const cost = new Float64Array(nx * nz * ND).fill(Infinity), from = new Int32Array(nx * nz * ND).fill(-1);
  const heap = new Heap();
  for (let d = 0; d < ND; d++) { cost[s0 * ND + d] = 0; heap.push(0, s0 * ND + d); }
  const H = (k) => Math.hypot((k % nx) - gx, ((k / nx) | 0) - gz);
  let found = -1, exp = 0;
  while (heap.size) {
    const st = heap.pop(), k = (st / ND) | 0, d0 = st % ND;
    if (k === g0) { found = st; break; }
    exp++;
    const i = k % nx, j = (k / nx) | 0, c = cost[st];
    for (let t = -maxTurn; t <= maxTurn; t++) {
      const dn = (d0 + t + ND) % ND, d = DIRS[dn];
      const ii = i + d.dx, jj = j + d.dz;
      if (ii < 1 || jj < 1 || ii >= nx - 1 || jj >= nz - 1) continue;
      const q = jj * nx + ii;
      if (!ok[q]) continue;
      const dh = h[q] - h[k];
      const g = Math.abs(dh) / d.L;
      if (g > steep) continue;
      // the ground under the step's middle stays within 0.5 m of the deck's line
      const mid = heightAt(x0 + i + d.dx / 2, z0 + j + d.dz / 2);
      if (Math.abs(mid - (h[q] + h[k]) / 2) > 0.5) continue;
      // a flight steeper than GRADE (a stair's grade, up to `steep`) costs four times its length
      const nc = c + d.L * (1 + 1.5 * Math.max(0, sl[q] - 0.6)) * (g > GRADE ? 4 : 1) + (t ? TURN_COST : 0);
      const qs = q * ND + dn;
      if (nc < cost[qs]) { cost[qs] = nc; from[qs] = st; heap.push(nc + H(q), qs); }
    }
  }
  if (found < 0) return { ok: false, expanded: exp };
  const line = [];
  for (let st = found; st >= 0; st = from[st]) { const k = (st / ND) | 0; line.push([x0 + (k % nx), h[k], z0 + ((k / nx) | 0)]); }
  line.reverse();
  thin.steep = steep;
  return { ok: true, expanded: exp, raw: line, pts: thin(line) };
}

/** The fewest corners within TOL of the found line (in plan and in height), each chord at the grade or less. */
function thin(line) {
  const keep = new Uint8Array(line.length); keep[0] = keep[line.length - 1] = 1;
  const fits = (i, j) => {
    const [ax, ay, az] = line[i], [bx, by, bz] = line[j], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L > 0 && Math.abs(by - ay) / L > thin.steep + 1e-6) return false;
    for (let k = i + 1; k < j; k++) {
      const [px, py, pz] = line[k];
      const t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / (L * L) : 0;
      if (Math.hypot(ax + dx * t - px, az + dz * t - pz) > TOL || Math.abs(ay + (by - ay) * t - py) > TOL) return false;
    }
    return true;
  };
  const stack = [[0, line.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    if (j - i < 2 || fits(i, j)) continue;
    const m = (i + j) >> 1; keep[m] = 1; stack.push([i, m], [m, j]);
  }
  return line.filter((_, k) => keep[k]).map(([x, y, z]) => [R(x), R(y), R(z)]);
}

/**
 * The tries, in order: gentle switchbacks first; then sharper turns and short flights of steps where the ground is
 * narrow. A try counts only if the game's walk grid (0.5 m cells, with this trail's deck in place) finds the walk.
 */
const TRIES = [{ maxTurn: 1, steep: GRADE }, { maxTurn: 2, steep: STAIR_GRADE }, { maxTurn: 3, steep: STAIR_GRADE }];

function walks(t, from, to) {
  const xs = [from.x, to.x, ...t.pts.map((p) => p[0])], zs = [from.z, to.z, ...t.pts.map((p) => p[2])];
  const box = { id: t.id, x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, z0: Math.min(...zs) - 6, z1: Math.max(...zs) + 6 };
  const g = new WalkGrid(box, { height: withTrails(heightAt, makeDeck([t])), depth: null, colliders: () => [] }, { cell: 0.5 });
  g.build();
  return !!g.path(from, to, { maxExpansions: 4e6 });
}

function stats(pts) {
  let L = 0, maxG = 0, stairM = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay, az] = pts[i - 1], [bx, by, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), g = l > 0 ? Math.abs(by - ay) / l : 0;
    L += Math.hypot(l, by - ay); maxG = Math.max(maxG, g); if (g > GRADE + 1e-6) stairM += Math.hypot(l, by - ay);
  }
  return { m: R(L, 1), maxGrade: R(maxG, 3), stairM: R(stairM, 1) };
}

export function findAll() {
  return WANTED.map((w) => {
    const pads = w.padEnd ? [{ x: R(w.padEnd.x), z: R(w.padEnd.z), y: R(w.padEnd.y) }] : [];
    let last = null;
    for (const [n, tr] of TRIES.entries()) {
      for (const pad of [w.pad ?? 70, (w.pad ?? 70) + 70]) {
        const r = findTrail(w.from, w.to, { pad, ...tr });
        if (!r.ok) { last = { id: w.id, ok: false, why: `no grade-limited line (try ${n + 1}, box +${pad} m)` }; continue; }
        const t = { id: w.id, pts: r.pts, pads };
        if (!walks(t, w.from, w.to)) { last = { id: w.id, ok: false, why: `the walk grid cannot walk the deck (try ${n + 1}, box +${pad} m)` }; continue; }
        return { id: w.id, ok: true, try: n + 1, maxTurnDeg: Math.round(tr.maxTurn * 22.5), pts: r.pts, pads, ...stats(r.pts) };
      }
    }
    return last;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const t0 = Date.now();
  const all = findAll();
  for (const t of all) console.log(`${t.id}: ${t.ok ? `${t.m} m, ${t.pts.length} corners, steepest ${t.maxGrade}, ${t.stairM} m of it steeper than ${GRADE} (try ${t.try})` : `NO TRAIL: ${t.why}`}`);
  console.log(`(${Date.now() - t0} ms)`);
  if (process.argv.includes('--write')) {
    if (all.some((t) => !t.ok)) throw new Error('a trail was not found; not written');
    const body = all.map((t) => `  Object.freeze({ id: '${t.id}', m: ${t.m}, maxGrade: ${t.maxGrade}, stairM: ${t.stairM}, pads: Object.freeze(${JSON.stringify(t.pads)}),\n    pts: Object.freeze(${JSON.stringify(t.pts)}) }),`).join('\n');
    writeFileSync(path.join(HERE, 'trails-data.js'), `/**\n * GENERATED by src/world/blockout/trails.mjs --write (do not edit by hand). Each trail: its corners [x, deck y, z] (engine\n * frame, metres), its length, its steepest grade (rise over run) and the flat pads at its ends. See ./trails.js.\n */\nexport const TRAILS = Object.freeze([\n${body}\n]);\n`);
    console.log('wrote trails-data.js');
  }
}
