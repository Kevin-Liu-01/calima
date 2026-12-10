// (M4 w14) No stowed piece floats off her in the traversal poses. Wave 13's traversal sheet (a5aa95e1, the steps panel)
// filmed the stowed lance standing in the air a hand or more off her back: for the 0.45 s after a climb the carry eased
// the lance in character space while she stood up, and her back left it behind.
// (M4 w15, R-M4-53) The gap (stow-gap.mjs) is now each piece's shortest distance to HER BODY AND CLOTHES only, not to
// another stowed piece. The bars, one per piece, from the poses that pass (Node, every 2nd frame, the max, at the commit
// that brought this file; the quiver seated 2 cm further ahead in the same commit):
//   bow     idle 16 mm, run 21, sprint 23, crouch 17, slide 25, jump 51, climb 50, mantle 19, three climbs 58 -> BAR 0.07 m
//   quiver  idle 48, crouch 128, jump 100, slide 108, sprint 119, mantle 102, climb 129, three climbs 138, run 145
//           (her right thigh and arm shove it out on its belt, by design, stowkit.js QUIVER_CLEAR)  -> BAR 0.15 m
//   lance   NOT SEATED: idle 108, run 70, sprint 81, crouch 141, slide 125, jump 153, mantle 124, climb 156, three climbs
//           164. kitClear holds its line 0.039 m off the stowed bow's CHORD (the line from the bow's lowest to its highest
//           vertex, as row A100 reads it), and the chord stands up to 0.10 m off the curved stave: that is what holds the
//           shaft off her back. A ratchet at 0.17 m until the bow is read as its stave; the 0.05 m seat is a todo.
// (M4 w16, R-M4-58) THE KIT SITS ON HER BACK. The lance now lies under the bow on her back (carry.js STOW_IN, kitClear.js
// _seatLance and _bowOffLance) and the quiver hangs behind her right hip, drawn in to her (stowkit.js QUIVER_SEAT,
// kitClear.js _seatQuiver). This test's own run, max mm, at the commit that brought this block (before, at c7fd98e2):
//   lance   idle 17 (108), run 27 (83), crouch 21 (129), climb 29 (158), mantle 21 (143), slide 27 (134), jump 37 (156),
//           three climbs 32 (145)                                       -> BAR 0.05 m, the seat, now a real test
//   quiver  idle 25 (47), run 27 (137), crouch 63 (105), climb 22 (114), mantle 21 (66), slide 19 (99), jump 31 (102),
//           three climbs 33 (135). Crouched her right thigh comes up under it, and the seat keeps the tube 0.10 m off
//           her leg's line                                              -> BAR 0.07 m; and under a hand's width (0.08)
//   bow     idle 19 (19), run 45 (20), crouch 44 (14), climb 57 (53), jump 50 (63), three climbs 62 (55) -> BAR 0.07 m
// Not in this test then: a sprint (Node, the same clips: lance 70, bow 64, quiver 40 mm): she leans into it and her back
// panel and wrap tail push the shaft off. Over a long coat (rung 4) the old layout stays (BACKLOG).
// (M4 w16 stow fix round, the blind judge's FIX LIST 6) A SPRINT IS IN. The wrap tail no longer pushes the shaft off at a
// sprint (the cloth meets the lance where she stands this frame, stowkit.js _lanceCap), and the quiver hangs against the
// side of her hip (FIX LIST 2). Node, the sprint alone, at the commit that brought this: lance 27, bow 33, quiver 23 mm.
// Browser-free: node --test tools/gates/hero-sweep/stow-gap.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBench, step, reset, CLIPS } from './bench.mjs';
import { stowGaps } from './stow-gap.mjs';

export const STOW_GAP_BAR = { bow: 0.07, quiver: 0.07, lance: 0.05 };
/** The seat the lance must reach (the second test reads it on its own). */
export const LANCE_SEAT = 0.05;
/** (M4 w16) The quiver against her hip: no hand-wide gap (a hand's width, m). */
export const QUIVER_HAND = 0.08;

let worst = null;
async function run() {
  if (worst) return worst;
  const R = await makeBench({});
  worst = {};
  const look = (clip) => { let k = 0; return () => { if (k++ % 2) return; const g = stowGaps(R); for (const n in g) if (!(g[n] <= (worst[n]?.v ?? -1))) worst[n] = { v: g[n], at: `${clip} f${k}` }; }; };
  for (const c of ['idle', 'run', 'sprint', 'crouch', 'climb', 'mantle', 'slide', 'jump']) { reset(R); CLIPS[c].run(R, look(c)); }
  // the sheet's steps: three climbs one after another, then standing on top
  reset(R); const S = look('steps');
  for (let i = 0; i < 3; i++) CLIPS.climb.run(R, S);
  for (let i = 0; i < 60; i++) { step(R); S(); }
  return worst;
}

test('no stowed piece stands further off her body and clothes than its bar (idle, run, sprint, crouch, climb, mantle, slide, jump, three climbs)', { timeout: 600000 }, async () => {
  const W = await run();
  const bad = Object.entries(STOW_GAP_BAR).filter(([n, bar]) => !(W[n]?.v <= bar)).map(([n, bar]) => `${n} ${(W[n]?.v * 1000).toFixed(0)} mm at ${W[n]?.at} (bar ${bar * 1000} mm)`);
  assert.deepEqual(bad, []);
});

test('the stowed lance lies on her back (within 0.05 m of her body and clothes in every pose)', { timeout: 600000 }, async () => {
  const W = await run();
  assert.ok(W.lance.v <= LANCE_SEAT, `lance ${(W.lance.v * 1000).toFixed(0)} mm at ${W.lance.at}`);
});

test('the quiver hangs against her hip: no hand-wide gap in any pose', { timeout: 600000 }, async () => {
  const W = await run();
  assert.ok(W.quiver.v < QUIVER_HAND, `quiver ${(W.quiver.v * 1000).toFixed(0)} mm at ${W.quiver.at} (a hand: ${QUIVER_HAND * 1000} mm)`);
});
