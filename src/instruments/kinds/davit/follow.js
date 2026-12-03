/**
 * THE DAVIT'S FOLLOW AT THE YARDS (Milestone 3 wave 4, area C; IK6 "about 20 m behind a large kind"). Pure (no scene), so
 * the Node row (tools/gates/instruments/m3/follow.test.mjs) and the live Yards (../kiln/yards.js) run the same code.
 *
 * WHY. At ddffee4 the Davit stood about 10 m from its Kiln, for two reasons: the point 20 m behind a Kiln on a 42 x 21 m
 * apron is usually off the apron (it was clamped back onto it), and "the nearest large kind" changed hands as two Kilns
 * walked. Now:
 *   its Kiln   the one it came in behind, kept while that Kiln lives (rules.js `leadId`), not whichever is nearest
 *   its place  on the ring `followM` (20 m) round its Kiln, on the apron, as near behind it as the apron has room for
 *   its path   the cheapest way there over a 1 m grid of the apron, going round the wellheads, the rack's posts and the
 *              Kilns, and costing more off the 17-23 m band, so it goes round its Kiln and does not cut past it
 *
 *   const F = new YardFollow({ u: [lo, hi], v: [lo, hi], toUV, toXZ, blocked: [{ u, v, r }] })
 *   F.way({ x, z }, lead { x, z, heading }, others [{ x, z, r }], followM, tol) -> { x, z, goal: { x, z }, behindDeg }
 *     the next point to walk to (about 2 m on), or null where the apron has no way
 */
import { ISLAND_SCALE as SCALE } from '../../../world/island/extent.js';

/** Where the Davit may stand: the apron and the shelf behind it, in the apron's (u, v) metres (the seam's frame; the
 * patrol shelf is at v 12.5). Off it the ground falls away: at 17ed6fd it followed 20 m behind a Kiln onto the slope at
 * u 25-34 and stood tilted and half sunk. */
export const DAVIT_UV = Object.freeze({ u: [-21, 21], v: [-7.5, 13.5] });

const CELL = 1;
const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Off the band, a metre of walking costs this much more; behind, a radian off costs this many metres of it. */
const TOO_NEAR = 16, TOO_FAR = 3, RING_M = 0.6, OFF_RING = 60, AHEAD = [4, 8, 12], AHEAD_W = 8, BEHIND_M = 15, NEAR_KIND = 30;

export class YardFollow {
  constructor({ u, v, toUV, toXZ, blocked = [] }) {
    this.u = u; this.v = v; this.toUV = toUV; this.toXZ = toXZ;
    this.nu = Math.floor((u[1] - u[0]) / CELL) + 1; this.nv = Math.floor((v[1] - v[0]) / CELL) + 1;
    const n = this.nu * this.nv;
    this.free = new Uint8Array(n);
    this.cost = new Float64Array(n); this.dist = new Float64Array(n); this.from = new Int32Array(n);
    for (let j = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++) {
      const pu = u[0] + i * CELL, pv = v[0] + j * CELL;
      this.free[j * this.nu + i] = blocked.some((b) => Math.hypot(pu - b.u, pv - b.v) < b.r) ? 0 : 1;
    }
    this.goal = -1;
    this.blocked = blocked;
  }

  _cell(pu, pv) {
    const i = Math.max(0, Math.min(this.nu - 1, Math.round((pu - this.u[0]) / CELL)));
    const j = Math.max(0, Math.min(this.nv - 1, Math.round((pv - this.v[0]) / CELL)));
    return j * this.nu + i;
  }

  _uv(c) { return { u: this.u[0] + (c % this.nu) * CELL, v: this.v[0] + Math.floor(c / this.nu) * CELL }; }

  /** The nearest free cell to a cell (itself when free). */
  _nearFree(c) {
    if (this.free[c]) return c;
    const p = this._uv(c);
    let best = -1, bd = Infinity;
    for (let k = 0; k < this.free.length; k++) if (this.free[k]) { const q = this._uv(k), d = Math.hypot(q.u - p.u, q.v - p.v); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  way(at, lead, others = [], followM = 20, tol = 3, everyS = 0.5) {
    const L = this.toUV(lead.x, lead.z), P = this.toUV(at.x, at.z);
    // the lead's way "behind", in the apron's frame
    const b = this.toUV(lead.x - Math.sin(lead.heading ?? 0), lead.z - Math.cos(lead.heading ?? 0));
    const back = Math.atan2(b.v - L.v, b.u - L.u);
    // where its Kiln will be in 4, 8 and 12 s at its present pace (held on the apron): its place is good for then too, so
    // a Davit its Kiln turns toward goes round to a corner early instead of being walked down
    const last = this.last && this.last.id === lead.id ? this.last : null;
    let vu = 0, vv = 0;
    if (last) { vu = (L.u - last.u) / everyS; vv = (L.v - last.v) / everyS; const sp = Math.hypot(vu, vv); if (sp > 1.6) { vu = 0; vv = 0; } }
    this.last = { id: lead.id, u: L.u, v: L.v };
    const ahead = Math.hypot(vu, vv) > 0.2 ? AHEAD.map((t) => ({ u: Math.max(this.u[0], Math.min(this.u[1], L.u + vu * t)), v: Math.max(this.v[0], Math.min(this.v[1], L.v + vv * t)) })) : [];
    const O = others.map((o) => ({ ...this.toUV(o.x, o.z), r: o.r ?? 4 }));
    const { nu, nv, cost, dist, from, free } = this;
    for (let c = 0; c < cost.length; c++) {
      const q = this._uv(c), d = Math.hypot(q.u - L.u, q.v - L.v);
      let k = 1;
      const near = followM - tol + 1 - d, far = d - followM - tol + 1;
      if (near > 0) k += Math.min(TOO_NEAR, near * 4); else if (far > 0) k += Math.min(TOO_FAR, far);
      for (const o of O) if (Math.hypot(q.u - o.u, q.v - o.v) < o.r) k += NEAR_KIND;
      cost[c] = k; dist[c] = Infinity; from[c] = -1;
    }
    const start = this._nearFree(this._cell(P.u, P.v));
    if (start < 0) return null;
    // Dijkstra over the apron (under a thousand cells), a binary heap of [distance, cell]
    const heap = [[0, start]];
    dist[start] = 0;
    const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [d, c] = pop();
      if (d > dist[c]) continue;
      const i = c % nu, j = Math.floor(c / nu);
      for (const [di, dj, w] of N8) {
        const a = i + di, e = j + dj;
        if (a < 0 || e < 0 || a >= nu || e >= nv) continue;
        const q = e * nu + a;
        if (!free[q]) continue;
        const nd = d + w * 0.5 * (cost[c] + cost[q]);
        if (nd < dist[q]) { dist[q] = nd; from[q] = c; push([nd, q]); }
      }
    }
    // its place: the cheapest of the walk there, the turn off behind, and the distance off the ring
    let best = -1, bs = Infinity;
    for (let c = 0; c < dist.length; c++) {
      if (!free[c] || !Number.isFinite(dist[c])) continue;
      const q = this._uv(c), du = q.u - L.u, dv = q.v - L.v, d = Math.hypot(du, dv);
      if (O.some((o) => Math.hypot(q.u - o.u, q.v - o.v) < o.r)) continue;
      let late = 0;
      for (const a of ahead) late += Math.max(0, followM - tol * 0.6 - Math.hypot(q.u - a.u, q.v - a.v));
      const s = late * AHEAD_W + dist[c] * 0.5 + Math.abs(wrap(Math.atan2(dv, du) - back)) * BEHIND_M + Math.max(0, Math.abs(d - followM) - RING_M) * OFF_RING - (c === this.goal ? 1.5 : 0);
      if (s < bs) { bs = s; best = c; }
    }
    if (best < 0) return null;
    this.goal = best;
    // two cells along the path to it
    let c = best, path = [c];
    while (from[c] >= 0) { c = from[c]; path.push(c); }
    path.reverse();
    // ... or one, where two would cut a blocker's corner
    const clear = (q) => [0.35, 0.7, 1].every((f) => { const x = P.u + (q.u - P.u) * f, y = P.v + (q.v - P.v) * f; return this.blocked.every((k) => Math.hypot(x - k.u, y - k.v) >= k.r - 0.35); });
    let next = this._uv(path[Math.min(2, path.length - 1)]);
    if (path.length > 1 && !clear(next)) next = this._uv(path[1]);
    const g = this._uv(best);
    const gd = wrap(Math.atan2(g.v - L.v, g.u - L.u) - back);
    return { ...this.toXZ(next.u, next.v), goal: this.toXZ(g.u, g.v), behindDeg: Math.abs(gd) * 180 / Math.PI, last: path.length <= 3 };
  }
}

/**
 * The Davit's way round the Yards (../davit/follow.js) in the seam's apron frame: DAVIT_UV, less the wellheads and the
 * manifold rack's posts with the Davit's own half-width (1.2 m) round each. Null where the seam has no apron.
 */
export function yardFollow(seam) {
  if (!seam?.apronUV || !seam?.apronPoint) return null;
  const toUV = (x, z) => { const q = seam.apronUV(x / SCALE, -z / SCALE, { u: 0, v: 0 }); return { u: q.u, v: q.v }; };
  const toXZ = (u, v) => { const p = seam.apronPoint(u, v); return { x: p.e * SCALE, z: -p.n * SCALE }; };
  const blocked = [];
  for (const w of seam.WELLHEADS || []) { const q = toUV(w.x, w.z); blocked.push({ ...q, r: (w.r ?? 0.95) + 1.4 }); }
  for (const p of seam.rackPosts?.() || []) { const q = toUV(p.x, p.z); blocked.push({ ...q, r: 2.1 }); }
  return new YardFollow({ u: DAVIT_UV.u, v: DAVIT_UV.v, toUV, toXZ, blocked });
}
