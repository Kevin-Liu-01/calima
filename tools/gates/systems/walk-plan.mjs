/**
 * The first-hour runner's path planning (M4 wave 24, R-M4-94). Shared by slice-hour.mjs walkTo (leg 1, hour two, hour
 * three) and first-hour.mjs walkTo (legs 2 and 3).
 *
 * Before this, walkTo held W toward its target in a straight line and only hopped when it stopped getting closer. At
 * 4fc6f798 (wave 23 final, run fh1) the "return" beat ran her face-first into a Saltrow house wall with Matron Ansel
 * standing on the far side of it: 12 hops, then "stuck 9.4 m short", and leg 1 ended 13/14. Now a walk asks first
 * whether a straight line is open (the game's own capsule sweep, collision.capsuleCast, her 0.4 m x 1.8 m capsule, static
 * colliders only); when it is not, or when she stops getting closer on the way, she follows a planned way round:
 *   1. the town's walk grid (ctx.nav.walkGridAt: 0.5 m cells, the people's own routes) when it holds both ends,
 *   2. else the machines' 2 m nav grid (ctx.nav.path),
 *   3. else (or when the plan says the line is open but she is stuck anyway) a step aside, 3 m off the line to a point
 *      the sweep says is open, the same side first each time (so she works along a wall, not back and forth).
 * The runner still never writes a position: every leg is W, Shift and the look, as a player walks it.
 *
 * planWay and asidePoint are IN-PAGE functions (page.evaluate sends their source): they use only their arguments and
 * `window`. followWay is Node-side and drives the caller's own single-leg walker.
 */

/** in-page: the way from her to (tx, tz). { via: 'straight' | 'walk' | 'nav' | 'none', pts: [{ x, z }] | null, clear } */
export const planWay = (tx, tz, r = 2.5) => {
  const C = window.__CTX__, N = C.nav, P = C.player.position, Co = C.collision, T = C.terrain;
  const gy = (x, z) => (T && T.getHeight ? T.getHeight(x, z) : 0);
  const still = (c) => !c.dynamic && c.kind !== 'npc' && c.kind !== 'machine';
  const sweep = (ax, az, bx, bz) => {
    if (!Co || !Co.capsuleCast) return 1;
    const h = Co.capsuleCast({ x: ax, y: gy(ax, az) + 0.05, z: az }, { x: bx, y: gy(bx, bz) + 0.05, z: bz }, 0.4, 1.8, { filter: still });
    return h.hit ? h.t : 1;
  };
  const d = Math.hypot(tx - P.x, tz - P.z);
  // the near side of the target's ring (a person or a stand against a wall is reached at r, never at its centre), and no
  // more than the next 30 m of the line: a longer sweep costs the page a frame, and a stall further on re-plans anyway
  const k = d > r ? Math.min(d - r * 0.6, 30) / d : 0;
  const clear = sweep(P.x, P.z, P.x + (tx - P.x) * k, P.z + (tz - P.z) * k);
  if (clear >= 1) return { via: 'straight', pts: [{ x: tx, z: tz }], clear: 1, d: +d.toFixed(1) };
  const pts = (p) => p.slice(1).map((q) => ({ x: +q.x.toFixed(2), z: +q.z.toFixed(2) }));
  const G = N && N.walkGridAt ? N.walkGridAt(P.x, P.z) : null;
  if (G && G.contains(tx, tz, G.cell)) {
    const p = G.path({ x: P.x, z: P.z }, { x: tx, z: tz });
    if (p && p.length > 1) return { via: 'walk', pts: pts(p), clear: +clear.toFixed(2), d: +d.toFixed(1) };
  }
  if (N && N.path) {
    const V = P.constructor, p = N.path(new V(P.x, 0, P.z), new V(tx, 0, tz));
    if (p && p.length > 1) return { via: 'nav', pts: pts(p), clear: +clear.toFixed(2), d: +d.toFixed(1) };
  }
  return { via: 'none', pts: null, clear: +clear.toFixed(2), d: +d.toFixed(1) };
};

/** in-page: a point `step` m off her line to (tx, tz) that her capsule sweeps to clear, on `side` (+1 / -1) first. */
export const asidePoint = (tx, tz, side = 1, step = 3) => {
  const C = window.__CTX__, P = C.player.position, Co = C.collision, T = C.terrain, N = C.nav;
  const gy = (x, z) => (T && T.getHeight ? T.getHeight(x, z) : 0);
  const still = (c) => !c.dynamic && c.kind !== 'npc' && c.kind !== 'machine';
  const b = Math.atan2(tx - P.x, tz - P.z);
  for (const s of [side, -side]) {
    for (const deg of [45, 60, 90, 120, 150]) {
      const a = b + s * deg * Math.PI / 180, x = P.x + Math.sin(a) * step, z = P.z + Math.cos(a) * step;
      const G = N && N.walkGridAt ? N.walkGridAt(x, z) : null;
      if (G && G.blockedAt(x, z)) continue;
      if (Co && Co.capsuleCast) {
        const h = Co.capsuleCast({ x: P.x, y: gy(P.x, P.z) + 0.05, z: P.z }, { x, y: gy(x, z) + 0.05, z }, 0.4, 1.8, { filter: still });
        if (h.hit) continue;
      }
      return { x: +x.toFixed(2), z: +z.toFixed(2), deg: s * deg };
    }
  }
  return null;
};

/** Does a walk's result mean the whole walk must stop (not just this leg)? */
export const walkStops = (r) => !!r && (r.interrupted || r.why === 'died' || r.why === 'threat' || /left play/.test(r.why || ''));

/**
 * Node-side: walk the corners of a planned way to `target` with the caller's own single-leg walker `leg(pt, radius)`
 * (a walk with no planning of its own). The last leg, into the target's ring, is left to the caller. With `aside`, a way
 * that is straight or missing becomes a step aside. Returns { how, legs, of, plan, stop? } (`stop`: the leg's result
 * when the whole walk must stop).
 */
export async function followWay(page, target, radius, leg, { aside = 0 } = {}) {
  const w = await page.evaluate(planWay, target.x, target.z, radius);
  let how = w ? w.via : 'none';
  let pts = w && w.pts ? w.pts.filter((p) => Math.hypot(p.x - target.x, p.z - target.z) > radius * 0.8) : null;
  const plan = { via: w ? w.via : 'none', clear: w ? w.clear : null, n: w && w.pts ? w.pts.length : 0 };
  if ((!pts || !pts.length) && aside) {
    // a wall no grid knows (or she is stuck on an open line): steps aside along it, one side first, until her capsule
    // sweeps clear to the target again (at most 10 steps, 30 m), as a player feels along a wall for its end
    let legs = 0;
    for (let i = 0; i < 10; i++) {
      const a = await page.evaluate(asidePoint, target.x, target.z, aside);
      if (!a) break;
      const r = await leg(a, 0.8);
      legs++;
      if (walkStops(r)) return { how: 'aside', legs, of: legs, plan, stop: r };
      const again = await page.evaluate(planWay, target.x, target.z, radius);
      if (!again || again.via === 'straight') break;
      if (again.pts && again.pts.length) { const f = await followWay(page, target, radius, leg); return { how: 'aside', legs: legs + f.legs, of: legs + f.of, plan, then: f.how, ...(f.stop ? { stop: f.stop } : {}) }; }
    }
    return { how: legs ? 'aside' : how, legs, of: legs, plan };
  }
  if (!pts || !pts.length) return { how, legs: 0, of: 0, plan };
  let legs = 0;
  for (const p of pts) {
    const r = await leg(p, how === 'aside' ? 0.8 : 1.2);
    legs++;
    if (walkStops(r)) return { how, legs, of: pts.length, plan, stop: r };
    if (!r.ok) break;
  }
  return { how, legs, of: pts.length, plan };
}

/** The run's tally of planned walks (Node-side, per process): printed by the runners at the end of a leg. */
export const WAYS = { planned: 0, unstuck: 0, aside: 0, stalls: 0, log: [] };
export function noteWay(kind, info) {
  if (kind in WAYS && typeof WAYS[kind] === 'number') WAYS[kind]++;
  if (WAYS.log.length < 64) WAYS.log.push({ kind, ...info });
}
export const wayLine = () => `runner ways: ${WAYS.planned} planned round a blocked line, ${WAYS.unstuck} re-planned after a stall (${WAYS.aside} by a step aside), ${WAYS.stalls} walks stuck after every re-plan`;
