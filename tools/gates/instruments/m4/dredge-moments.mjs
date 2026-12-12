/**
 * THE DREDGE'S FILMED MOMENTS (Milestone 4 wave 2, area E; M4-FREEZE F86, F87, F88). Pure and import-free (the rules
 * and the seam are handed in), so Node (the frame definitions, the tests) and the page (./dredge-stage-page.mjs) run the
 * SAME brain to the SAME moment: the anchor round from its start, a fixed 1/20 s step, the island's own ground.
 *
 *   F86  the Dredge at the waterline: 80 s in, stopped at its third anchor paying out, three loops on the sand behind
 *        it; Brea 9 m off its landward side (the loops' side, the lamp's shoulder), facing it across the loops.
 *   F87  Haul Taut: the same 80 s; Brea steps into the newest loop and stands at its middle; the brain picks Haul Taut on
 *        the next step; the moment is 0.6 s into the 1.2 s lift (the brief: "0.6 s into the lift").
 *   F88  two couplings broken: walking on from the third anchor, coupling 3 broken at 88 s, coupling 5 at 89 s, the
 *        moment 1 s after the second break;  she struck it (it is wary) and stands 9 m off its landward side, out of every reach.
 */
export const STEP_S = 0.05;

export const DREDGE_MOMENTS = Object.freeze({
  f86: Object.freeze({ t: 80, herSide: -9, reelW: 0, reelAngle: 0.7, lampT: 0.1 }),
  f87: Object.freeze({ t: 80, intoLoop: true, haulS: 0.6, reelW: 7, reelAngle: 2.1, lampT: 0.05 }),
  f88: Object.freeze({ t: 90, herSide: -9, seeS: 1, breaks: Object.freeze([[88, 2], [89, 4]]), struck: true, reelW: 0, reelAngle: 0.7, lampT: 0.3 }),
});

/** The engine bearing (deg) of a direction (dx, dz): the staging's forward is (sin b, -cos b). */
export const bearingOf = (dx, dz) => ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;

/**
 * Run the brain to moment `id`. Returns { brain, events, her: { x, z, bearing } }.
 * @param {'f86'|'f87'|'f88'} id
 * @param {{ R: object, CB: object, heightAt: (x:number,z:number)=>number, onStep?: (brain: object) => void }} deps  rules.js,
 *   cable.js, recipe heightAt; onStep (optional) sees the brain after every step (the page records the train's marks)
 */
export function runToMoment(id, { R, CB, heightAt, onStep = null }) {
  const m = DREDGE_MOMENTS[id];
  if (!m) throw new Error(`no Dredge moment '${id}'`);
  CB.clearLoops();
  const W = R.workRound();
  const B = new R.DredgeBrain({ path: W.path, groundAt: heightAt, stops: W.stops, s: 0 });
  const events = [];
  B.emit = (type, p) => events.push({ t: +B.t.toFixed(2), type, id: p?.id ?? p?.attack ?? null });
  const breaks = [...(m.breaks || [])];
  // she is placed `seeS` s before the moment (0: at it, so the brain has not seen her: F86 stays calm) and the brain
  // sees her for that last stretch (F88: it was struck and is wary)
  const until = (m.intoLoop ? m.t : m.t - (m.seeS ?? 0)) - 1e-9;
  while (B.t < until) {
    while (breaks.length && B.t >= breaks[0][0] - 1e-9) { const [, k] = breaks.shift(); if (m.struck) B.struckBy(); B.hitCoupling(k, 1e9); }
    B.step(STEP_S, null); onStep?.(B);
  }
  // her place: `herSide` m off the train's left (the sea side; negative: its right, the loops' and the lamp's side),
  // facing its middle drum; or in the newest loop
  const mid = B.pose[3], hx = Math.sin(mid.yaw), hz = Math.cos(mid.yaw), lx = -Math.cos(mid.yaw), lz = Math.sin(mid.yaw);
  let her;
  if (m.intoLoop) {
    const L = CB.LOOPS[CB.LOOPS.length - 1];
    let cx = 0, cz = 0;
    for (const p of L.points) { cx += p.x; cz += p.z; }
    her = { x: cx / L.points.length, z: cz / L.points.length };
    // in the loop, she steps: the brain reads her there and picks Haul Taut; run 0.6 s into the lift
    let t0 = null;
    for (let k = 0; k < 400; k++) {
      B.step(STEP_S, her); onStep?.(B);
      const lifting = CB.LOOPS.find((l) => l.state === 'lifting');
      if (lifting && t0 === null) t0 = lifting.liftStart;
      if (t0 !== null && B.t - t0 >= m.haulS - 1e-9) break;
    }
  } else {
    her = { x: mid.x + lx * m.herSide, z: mid.z + lz * m.herSide };
    while (B.t < m.t - 1e-9) {
      while (breaks.length && B.t >= breaks[0][0] - 1e-9) { const [, k] = breaks.shift(); if (m.struck) B.struckBy(); B.hitCoupling(k, 1e9); }
      B.step(STEP_S, her); onStep?.(B);
    }
  }
  her.bearing = bearingOf(mid.x - her.x, mid.z - her.z);
  return { brain: B, events, her, heading: { x: hx, z: hz } };
}
