/**
 * The first-hour runner's in-page drivers that a Node test can force (M4 w0c). first-hour.mjs runs a browser the moment
 * it is imported, so a driver that needs a test of its own lives here; first-hour.mjs imports it, and
 * first-hour-drivers.test.mjs drives it against the game's own rules.
 *
 * Each export is an IN-PAGE function: puppeteer sends its source to the page (page.evaluate(fn, ...args)), so it may use
 * nothing from this module's scope, only its arguments, `window` and the page's own modules.
 */

/**
 * in-page (M3 fix wave): is the Screed within 0.45 s of changing its motion (an arrow's release and flight at 8 m), or
 * in the first 0.4 s of one? The end of a stall (it backs off at once) and the start and end of the back-off.
 */
export const screedEdge = async (i, rules = null) => {
  // (M4 w0c) `rules`: the screed-rules module, passed by a Node test; in the page it is the game's own, imported here
  const SR = rules || await import('/src/instruments/kinds/screed-rules.js'), R = SR.SCREED_RULES, FIGHT = SR.FIGHT;
  const m = window.__CTX__.machines.list[i], b = m?.brain, backT = m?.fightRules?.backT ?? 0;
  if (!b) return false;
  // (a7d1cc3 probe e-stall-p4: an arrow held past the stall's end and solved in the first 0.3 s of the back-off met the
  // hull 0.62 m off the seal: solveShot reads its motion over 8 frames, so the first 0.4 s of the back-off is held too;
  // holding through the whole back-off (da66735) let its chest come between her and the near seal)
  // (M4 wave 0) and the first 0.45 s of its walk after a back-off (or a charge): it goes from backing at 1.2 m/s to walking
  // at her and turning, and solveShot's 8 frames still carry the old motion. In the 23 first-hour runs from 8a41c04 to
  // 39298a3c, the seal arrows loosed with no hold 5.9-6.1 s into the volley, about where the back-off ends, missed 4 of 4
  // (0.29-0.47 m from the seal's centre; a hit counts within 0.266 m) and each of those fights went on about 40 s more;
  // one ended fail-soft at 39298a3c. The brain's phaseT does not run while it backs off, so it reads 0 as the walk starts.
  // The volley's shots now carry `mo` (phase, phaseT, backT as the arrow leaves) to check this
  return (b.phase === 'stall' && R.stallS - b.phaseT < 0.45) || backT > FIGHT.backS - 0.4 || (backT > 0 && backT < 0.45)
    || (b.phase === 'walk' && backT <= 0 && b.phaseT < 0.45);
};

/**
 * in-page (M4 w0g R-M4-44): DRAW TO THE MARK ON THE GAME'S OWN DRAW STRENGTH. The seal volley used to decide when to
 * loose by calling solveShot again and again until the draw it read was 0.75. Each call waits 8 frames to read the
 * Screed's motion and then 2-3 frames per aim step, so on a slow page the arrow left 0.2-0.5 s after the bow reached
 * 0.75 and the third arrow slipped past the stall. Now one wait on the page: every frame it reads
 * combat.drawStrength (a number the game already keeps), flies the game's own arrow (arrows.predict, the same step and
 * hull sweep as solveShot) at the draw the arrow will be loosed at, and nudges the look onto the seal. It returns on
 * the first frame the draw is at `fire` with the flight on the seal (within `tol` m), or at `maxMs`.
 * The Screed's motion is read over the frames it waits anyway (its root, as solveShot does).
 * (M4 w17, R-M4-62) THE BOUND IS GAME TIME. `maxMs` counts the page's engine.simTime from `sinceS` (the game time the
 * draw began; the time of this call when not given), and the wait is at least `minMs` of game time from this call.
 * It was the wall clock (performance.now): a page that stalled (a slow frame, the machine busy) used the 1.6 s up
 * while the bow was still short of the mark, and the draw ended early. A page whose game time does not move at all (it
 * is frozen) still returns, after `wallCapMs` of the wall clock (`stalled: true`).
 * Returns { first, missM, ds, dsAim, frames, ms (game), wallMs, ready, stalled } (ready: drawn to `fire` and on the
 * seal), or null.
 */
export const sealDraw = async (mi, part, fire = 0.75, maxMs = 1600, tol = 0.03, tolDeg = 0.12, sinceS = null, minMs = 0, wallCapMs = 10000) => {
  const C = window.__CTX__, cb = C.combat, m = C.machines.list[mi], E = C.engine;
  if (!m || m.alive === false || !cb) return null;
  const w = (m.weakPoints || []).find((q) => q.name === part);
  if (!w?.obj) return null;
  const V = C.camera.position.constructor;
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  // the wall clock only for the frozen-page cap: the page's own (window.performance is performance in a browser)
  const wall = window.performance || performance;
  const want = `weak:${part}`, w0 = wall.now(), s0 = E.simTime;
  const since = typeof sinceS === 'number' && Number.isFinite(sinceS) && sinceS <= s0 ? sinceS : s0;
  const endS = Math.max(since + maxMs / 1000, s0 + minMs / 1000);
  const def = cb.ammoDefs[cb.activeWeapon?.activeAmmo ?? 'hunter'] ?? cb.ammoDefs.hunter;
  const drawTime = Math.max(0.2, cb.activeWeapon?.drawTime ?? 0.7);
  const hist = [], sp = new V(), dir = new V();
  let goal = null, r = null, frames = 0, ds = 0, dsAim = fire;
  for (;;) {
    await raf(); frames++;
    hist.push({ s: E.simTime, st: E.steps || 0, x: m.position.x, z: m.position.z });
    if (hist.length > 9) hist.shift();
    ds = cb.drawStrength ?? 0;
    const a = hist[0], b = hist[hist.length - 1], span = b.s - a.s;
    const ride = span > 0.02 ? { x: (b.x - a.x) / span, y: 0, z: (b.z - a.z) / span } : { x: 0, y: 0, z: 0 };
    const dts = [];
    for (let i = 1; i < hist.length; i++) if (hist[i].st > 0 && hist[i].s > hist[i - 1].s) dts.push((hist[i].s - hist[i - 1].s) / hist[i].st);
    dts.sort((p, q) => p - q);
    const dt = dts.length ? dts[dts.length >> 1] : 1 / 60;
    const fr = hist.length > 1 ? span / (hist.length - 1) : 1 / 60, lat = 2 * fr;
    // the draw the arrow leaves at: the mark (or more, if it is past it), plus the frames until the release lands
    dsAim = Math.min(1, Math.max(fire, ds) + (ds > 0 && ds < 1 ? lat / drawTime : 0));
    const aim = w.obj.getWorldPosition(new V());
    const at = new V(aim.x + ride.x * lat, aim.y, aim.z + ride.z * lat);
    cb._updateAimPoint();
    cb.bow.getNockWorld(dsAim, sp);
    const speed = cb._computeShot(def, dsAim, sp, dir);
    const q = cb.arrows.predict(sp, dir, speed, { dt, maxT: 1.6, ride, aim: at });
    r = { miss: new V(q.dx, q.dy, q.dz), d: q.d, first: q.hit ? (q.machine === m ? q.hit : q.hit === 'ground' ? 'ground' : `other:${q.machine?.kind ?? '?'}`) : null };
    const wallMs = wall.now() - w0, stalled = wallMs > wallCapMs;
    const out = (ready) => ({ first: r.first, missM: +r.d.toFixed(3), ds: +ds.toFixed(2), dsAim: +dsAim.toFixed(2), frames, ms: Math.round((E.simTime - s0) * 1000), wallMs: Math.round(wallMs), ready, stalled });
    if (ds >= fire && r.first === want && r.d < tol) return out(true);
    if (E.simTime > endS || stalled) return out(false);
    if (r.d >= tol * 0.5) {
      // one aim step: the goal the look is put on moves by the miss (solveShot's step). The first goal is the point on
      // the look as it is now, at the seal's distance (the look the choice of seal already solved), so it is kept
      if (!goal) {
        const cp = C.camera.getWorldPosition(new V()), cd = C.camera.getWorldDirection(new V());
        goal = cp.clone().add(cd.multiplyScalar(aim.distanceTo(cp)));
      }
      goal.sub(r.miss);
      await window.__aimPoint(goal.x, goal.y, goal.z, tolDeg);
    }
  }
};
