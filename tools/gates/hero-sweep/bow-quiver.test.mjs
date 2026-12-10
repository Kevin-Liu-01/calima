// (M4 w16 stow fix round, the blind judge's FIX LIST 2) THE STOWED BOW DOES NOT PASS THROUGH THE QUIVER.
// Filmed at b22ab8b6 (hBowGrab3qb f108 and f131, hClickJogBack f0 and f24): with the quiver drawn in behind her right hip,
// the stowed bow's lower limb ran behind the tube and its string in front of it, so the quiver sat inside the bow.
// bow-quiver.mjs reads the bow's stave and string against the quiver's tube, and whether the tube's axis passes through
// the bow's D (between the string and the stave). Node, every 2nd frame, the worst (stave / string mm, frames inside):
//   at c7fd98e2 (the quiver beside her hip): idle 5 / -16 / 0, run -26 / -31 / 5, sprint -30 / -33 / 13, crouch -25 / -32 /
//     17, slide -29 / -30 / 52, jump -26 / -31 / 27: it went through the bow before the quiver moved too
//   at 8e1eef0f (the quiver behind her hip, R-M4-58 step 1): idle -12 / -23 / 82 of 90, run -28 / -30 / 8, sprint -27 /
//     -29 / 21, climb -25 / 2 / 12, stowBow -5 / -30 / 15 of 15
//   at the commit that brought this test (the quiver against the side of her right hip, hung along the bow's lower limb,
//     stowkit.js QUIVER_SEAT and QUIVER_SEAT_TURN; the bow slides off the tube where it still meets it, kitClear.js
//     _bowOffLance): idle 83 / 100 / 0, run 34 / 48 / 0, sprint 5 / 26 / 0, crouch 110 / 113 / 0, climb 28 / 10 / 0,
//     jump 73 / 65 / 0, slide 68 / 112 / 0, mantle 96 / 111 / 0, stowBow 153 / 168 / 0
// BAR: the stave and the string never inside the tube (>= 0 m), and the tube never inside the bow (0 frames).
// Browser-free: node --test tools/gates/hero-sweep/bow-quiver.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBench, step, reset, CLIPS } from './bench.mjs';
import { bowQuiverSetup, bowQuiver } from './bow-quiver.mjs';

export const BOW_QUIVER_BAR = 0;
const CLIP_SET = ['idle', 'run', 'sprint', 'crouch', 'climb', 'mantle', 'slide', 'jump', 'stowBow'];

let worst = null;
async function run() {
  if (worst) return worst;
  const R = await makeBench({});
  const kit = R.hero.kit, S = bowQuiverSetup(kit.meshes[0]);
  assert.ok(S, 'no bow or quiver in the kit file');
  worst = { stave: { v: Infinity }, string: { v: Infinity }, inside: [] };
  const look = (clip) => { let k = 0; return () => { if (k++ % 2) return; const b = bowQuiver(S, kit); if (!b) return;
    if (b.stave < worst.stave.v) worst.stave = { v: b.stave, at: `${clip} f${k}` };
    if (b.string < worst.string.v) worst.string = { v: b.string, at: `${clip} f${k}` };
    if (b.inside) worst.inside.push(`${clip} f${k} (${(b.depth * 1000).toFixed(0)} mm in)`); }; };
  for (const c of CLIP_SET) { reset(R); CLIPS[c].run(R, look(c)); }
  // the sheet's steps: three climbs one after another, then standing on top
  reset(R); const L = look('steps');
  for (let i = 0; i < 3; i++) CLIPS.climb.run(R, L);
  for (let i = 0; i < 60; i++) { step(R); L(); }
  return worst;
}

test('the stowed bow\'s stave and string stay outside the quiver\'s tube (idle, run, sprint, crouch, climb, mantle, slide, jump, the bow put away, three climbs)', { timeout: 600000 }, async () => {
  const W = await run();
  const bad = [];
  if (!(W.stave.v >= BOW_QUIVER_BAR)) bad.push(`stave ${(W.stave.v * 1000).toFixed(0)} mm into the tube at ${W.stave.at}`);
  if (!(W.string.v >= BOW_QUIVER_BAR)) bad.push(`string ${(W.string.v * 1000).toFixed(0)} mm into the tube at ${W.string.at}`);
  assert.deepEqual(bad, []);
});

test('the quiver never sits inside the stowed bow (between its string and its stave)', { timeout: 600000 }, async () => {
  const W = await run();
  assert.deepEqual(W.inside.slice(0, 5), [], `${W.inside.length} frames`);
});
