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
// Browser-free: node --test tools/gates/hero-sweep/stow-gap.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBench, step, reset, CLIPS } from './bench.mjs';
import { stowGaps } from './stow-gap.mjs';

export const STOW_GAP_BAR = { bow: 0.07, quiver: 0.15, lance: 0.17 };
/** The seat the lance should reach (todo below). */
export const LANCE_SEAT = 0.05;

let worst = null;
async function run() {
  if (worst) return worst;
  const R = await makeBench({});
  worst = {};
  const look = (clip) => { let k = 0; return () => { if (k++ % 2) return; const g = stowGaps(R); for (const n in g) if (!(g[n] <= (worst[n]?.v ?? -1))) worst[n] = { v: g[n], at: `${clip} f${k}` }; }; };
  for (const c of ['idle', 'run', 'crouch', 'climb', 'mantle', 'slide', 'jump']) { reset(R); CLIPS[c].run(R, look(c)); }
  // the sheet's steps: three climbs one after another, then standing on top
  reset(R); const S = look('steps');
  for (let i = 0; i < 3; i++) CLIPS.climb.run(R, S);
  for (let i = 0; i < 60; i++) { step(R); S(); }
  return worst;
}

test('no stowed piece stands further off her body and clothes than its bar (idle, run, crouch, climb, mantle, slide, jump, three climbs)', { timeout: 600000 }, async () => {
  const W = await run();
  const bad = Object.entries(STOW_GAP_BAR).filter(([n, bar]) => !(W[n]?.v <= bar)).map(([n, bar]) => `${n} ${(W[n]?.v * 1000).toFixed(0)} mm at ${W[n]?.at} (bar ${bar * 1000} mm)`);
  assert.deepEqual(bad, []);
});

test('the stowed lance lies on her back (within 0.05 m of her body and clothes in every pose)', { todo: 'kitClear and row A100 read the stowed bow as its chord; BACKLOG' }, async () => {
  const W = await run();
  assert.ok(W.lance.v <= LANCE_SEAT, `lance ${(W.lance.v * 1000).toFixed(0)} mm at ${W.lance.at}`);
});
