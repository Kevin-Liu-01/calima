// (M4 w17, R-M4-60) THE GUARD'S TIP STAYS DOWN, AND THE HOLSTER'S LAST FRAME KEEPS THE TAIL OFF THE HAFT.
// A101's ready guard read its tip at 0.563 / 0.792 / 0.719 m on 3 of 10 fresh pages at 47b1a0d2 (bar 0.35-0.55 m; 0 of 10
// at 19ec5b7f). The cause, found in Node: 8e1eef0f gave the cloth the stowed lance through propCaps.js's `stowLance` slot,
// and once that slot is set the cloth stops reading `_stowCap` (cloth/rig.js), where the melee layer puts the HELD haft. So
// in the guard the wrap's tail was no longer kept off the held haft by it, drifted in, and the haft's hair guard turned the
// haft up off the tail, frame after frame. Node, a heavy from a sprint, the guard then read 20 frames on and for 1.5 s more
// (lance-rows-bench.mjs's "guard after a sprint"): the tip 0.489-1.121 m at 8e1eef0f, 0.054-1.134 at 47b1a0d2,
// 0.488-0.502 at 19ec5b7f and at the commit that brought this test (stowkit.js `_lanceCapNow`: with the lance off her
// back the slot is `_stowCap` as it stands, the held haft or nothing).
// The holster's last frame (A104's holster clause, bar 0.02 m; the rung 4 page read 0.008 at 47b1a0d2): the lance is out of
// her hand and not yet laid on her back, so the cloth met no lance there; now it meets the lance where the carry last laid
// it. Node lance-rows-bench run 3, holster aim: 0.007-0.015 m at 47b1a0d2, 0.026 at this test's commit.
// Browser-free: node --test tools/gates/hero-sweep/guard-tail.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBench, step, reset, SPEEDS } from './bench.mjs';

export const GUARD_TIP = [0.35, 0.55];
export const HOLSTER_HAIR = 0.02;

let R = null;
async function bench() {
  if (R) return R;
  const quiet = console.log; console.log = () => {}; console.warn = () => {};
  R = await makeBench({ melee: true });
  console.log = quiet;
  return R;
}
/* (as the page's row and lance-rows-bench.mjs move her: with no key held her speed falls toward 0 at 5.5/s) */
const pageMove = (RR, dt) => { const p = RR.player; if (!RR._fwd) { const f = Math.min(1, 5.5 * dt); p.velocity.x -= p.velocity.x * f; p.velocity.z -= p.velocity.z * f; } RR._fwd = false; p.moveSpeed = Math.hypot(p.velocity.x, p.velocity.z); };
const fwd = (RR, s) => { const p = RR.player; p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; RR._fwd = true; };

test('the guard after a heavy from a sprint: the tip stays 0.35-0.55 m for 1.5 s (A101 ready guard, R-M4-60)', { timeout: 600000 }, async () => {
  const RR = await bench(), M = RR.melee, an = RR.an;
  const st = (sp) => { if (sp != null) fwd(RR, sp); step(RR, 1 / 60, pageMove); };
  reset(RR);
  for (let i = 0; i < 40; i++) st(SPEEDS.sprint);
  M.swing({ heavy: true });
  for (let i = 0, seen = false; i < 400; i++) { st(SPEEDS.sprint); if (M.stance === 'swing') seen = true; if (seen && !M.active) break; }
  RR.player.velocity.set(0, 0, 0);
  M.drawLance(30);
  for (let i = 0; i < 180 && M.stance !== 'ready'; i++) st();
  for (let i = 0; i < 20; i++) st();
  let lo = 9, hi = -9, at = null;
  for (let i = 0; i < 90; i++) {
    st(); const y = an.debugMelee()?.tipChar?.[1];
    if (y == null) continue;
    if (y < lo) lo = y;
    if (y > hi) { hi = y; at = i; }
  }
  assert.ok(lo >= GUARD_TIP[0] && hi <= GUARD_TIP[1], `the guard's tip ${lo.toFixed(3)}-${hi.toFixed(3)} m (highest at frame ${at}), bar ${GUARD_TIP.join('-')}`);
});

test('the holster\'s last frames: the haft stays 0.02 m off the hair and the tails (A104 holster)', { timeout: 600000 }, async () => {
  const RR = await bench(), M = RR.melee, an = RR.an;
  const bad = [];
  for (const [name, ask] of [['holster', () => M.holsterLance()], ['holster calm', () => M.holsterLance(false, true)], ['holster aim', () => M.holsterLance(true)]]) {
    reset(RR);
    M.drawLance(30);
    for (let i = 0; i < 180 && M.stance !== 'ready'; i++) step(RR, 1 / 60, pageMove);
    for (let i = 0; i < 20; i++) step(RR, 1 / 60, pageMove);
    ask();
    let worst = 9, wAt = null, n = 0;
    for (let i = 0; i < 160; i++) {
      step(RR, 1 / 60, pageMove);
      const d = an.debugMelee();
      if (d && d.hairClear < worst) { worst = d.hairClear; wAt = `${d.stance} step ${i} (${d.hairArgmin})`; }
      if (d && d.stance === 'holstered' && i > 30 && ++n > 4) break;
    }
    if (!(worst >= HOLSTER_HAIR)) bad.push(`${name}: ${worst.toFixed(3)} m at ${wAt}`);
  }
  assert.deepEqual(bad, []);
});
