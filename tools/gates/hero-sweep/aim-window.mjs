/**
 * M4 w14, ruling R-M4-46: A101's "aim after a swing" window is 1.2 s of GAME time (the game's own clock,
 * engine.simTime), like the click and the holds (R-M4-38/42). One slow page frame (0.8-1.07 s of real time at the
 * first aim on a fresh page) is clamped by the game to a short step, so a real-time window could close before the
 * game had run 1.2 s. This grader is pure: gates.r5.melee.mjs puts its source into the page (`aimWindowBad.toString()`),
 * and aim-window.test.mjs runs it in Node. Self-contained on purpose (no outside names).
 *
 *   r: { framesBothInHand, frames, gameClockAtBowS (null: never), gameClockInWindowS }
 */
export function aimWindowBad(r, label, windowS = 1.2) {
  const bad = [];
  const name = 'aim after a swing (' + label + ')';
  if (r.framesBothInHand > 0) bad.push(name + ': the bow and the lance were BOTH in her hands on ' + r.framesBothInHand + ' of ' + r.frames + ' frames — ruling R8');
  if (r.gameClockInWindowS == null) { bad.push(name + ': the page has no game clock (engine.simTime), so the window cannot be graded in game time'); return bad; }
  if (r.gameClockAtBowS == null) {
    if (r.gameClockInWindowS + 1e-6 < windowS) bad.push(name + ': the window ended after only ' + r.gameClockInWindowS + ' s of game time (it must run ' + windowS + ' s); the bow was not yet in her hand');
    else bad.push(name + ': the bow never came into her hand within ' + windowS + ' s of game time — aim must still win');
  } else if (r.gameClockAtBowS > windowS + 1e-6) bad.push(name + ': the bow came into her hand at ' + r.gameClockAtBowS + ' s of game time (bar ' + windowS + ' s)');
  return bad;
}
