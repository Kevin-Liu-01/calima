// (M4 w14) No stowed piece floats off her in the traversal poses. Wave 13's traversal sheet (a5aa95e1, the steps panel)
// filmed the stowed lance standing in the air a hand or more off her back: for the 0.45 s after a climb the carry eased
// the lance in character space while she stood up, and her back left it behind.
// The gap (stow-gap.mjs): shortest distance from a piece to her body, her clothes or another stowed piece.
// Passing poses (Node, every 2nd frame, max): idle lance 95 mm, climb 115, mantle 118, slide 109, jump 101; the bow and
// the quiver at most 85. At 23faa0b5 the climb's lance read 390 mm. BAR 0.15 m.
// Browser-free: node --test tools/gates/hero-sweep/stow-gap.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBench, step, reset, CLIPS } from './bench.mjs';
import { stowGaps } from './stow-gap.mjs';

export const STOW_GAP_BAR = 0.15;

test('no stowed piece is more than 0.15 m off her in the climb, mantle, slide and jump (and three climbs, then standing)', { timeout: 600000 }, async () => {
  const R = await makeBench({});
  const bad = [];
  const look = (clip) => { let k = 0; return () => { if (k++ % 2) return; const g = stowGaps(R); for (const n in g) if (g[n] > STOW_GAP_BAR) bad.push(`${clip} f${k} ${n} ${(g[n] * 1000).toFixed(0)} mm`); }; };
  for (const c of ['climb', 'mantle', 'slide', 'jump']) { reset(R); CLIPS[c].run(R, look(c)); }
  // the sheet's steps: three climbs one after another, then standing on top
  reset(R); const S = look('steps');
  for (let i = 0; i < 3; i++) CLIPS.climb.run(R, S);
  for (let i = 0; i < 60; i++) { step(R); S(); }
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} frames with a stowed piece off her (bar ${STOW_GAP_BAR} m)`);
});
