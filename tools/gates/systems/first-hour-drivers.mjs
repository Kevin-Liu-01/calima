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
