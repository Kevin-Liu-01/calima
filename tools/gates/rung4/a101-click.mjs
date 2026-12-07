/**
 * A101's click clause (R-M4-38): from holstered, a click must reach the first swing frame within 0.45 s of GAME time,
 * the game's own clock (engine.simTime) counted from the click. A slow browser page stretches real time, not game
 * time, so it no longer fails this clause; frames over 50 ms are graded on their own line.
 *
 * The function is pure and self-contained: A101 pastes its source into the page (no imports, no outer names).
 *
 *   node --test tools/gates/rung4/a101-click.test.mjs
 */
export function a101ClickBad(r, tag) {
  const BAR = 0.45;
  const g = r && r.clickToFirstSwingGameS;
  if (typeof g !== 'number' || !Number.isFinite(g)) {
    return tag + ': no game-clock time was recorded from the click to the first swing frame (R-M4-38)';
  }
  if (!(g <= BAR)) {
    return tag + ': the click took ' + g + ' s of game time to reach the first swing frame (real time '
      + r.clickToFirstSwingS + ' s at ' + r.drawFrameMs + ' ms frames; R-M4-38: at most ' + BAR + ' s of game time)';
  }
  return null;
}
