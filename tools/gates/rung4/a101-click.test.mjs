/**
 * A101's click clause is graded in game time (R-M4-38).
 *
 *   node --test tools/gates/rung4/a101-click.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { a101ClickBad, a101Release } from './a101-click.mjs';

const tag = 'from holstered, idle click';

test('a fast click passes', () => {
  assert.equal(a101ClickBad({ clickToFirstSwingGameS: 0.383, clickToFirstSwingS: 0.39, drawFrameMs: 16.7 }, tag), null);
});

test('the bar is 0.45 s and 0.45 itself passes', () => {
  assert.equal(a101ClickBad({ clickToFirstSwingGameS: 0.45, clickToFirstSwingS: 0.45, drawFrameMs: 16.7 }, tag), null);
  assert.match(a101ClickBad({ clickToFirstSwingGameS: 0.451, clickToFirstSwingS: 0.45, drawFrameMs: 16.7 }, tag), /0\.451 s of game time/);
});

test('a slow page that took 0.569 s of real time passes when the game clock read 0.40 s (the wave 10 case)', () => {
  assert.equal(a101ClickBad({ clickToFirstSwingGameS: 0.40, clickToFirstSwingS: 0.569, drawFrameMs: 24.8 }, tag), null);
});

test('a late draw fails even on a slow page: the frame time no longer excuses it', () => {
  const bad = a101ClickBad({ clickToFirstSwingGameS: 0.52, clickToFirstSwingS: 0.80, drawFrameMs: 40 }, tag);
  assert.match(bad, /^from holstered, idle click: the click took 0\.52 s of game time/);
  assert.match(bad, /R-M4-38/);
});

test('a missing game-clock time fails instead of passing quietly', () => {
  for (const g of [null, undefined, NaN]) {
    assert.match(a101ClickBad({ clickToFirstSwingGameS: g, clickToFirstSwingS: 0.3 }, tag), /no game-clock time/);
  }
});

test('the source pastes into a page on its own (no outer names)', () => {
  const fn = new Function('return (' + a101ClickBad.toString() + ')')();
  assert.equal(fn({ clickToFirstSwingGameS: 0.3 }, tag), null);
  assert.match(fn({ clickToFirstSwingGameS: 0.6 }, tag), /0\.6 s of game time/);
});

/* R-M4-42: the hold cases are let go in game time. A slow page: 120 ms real frames, the game steps at most 0.05 s of
 * game time a frame (wave 12's Starter holds ran 0.43 game s in 0.72-0.96 real s). The game plays a heavy once the press
 * has been held 0.28 s of game time (MELEE.heavy.chargeTime). */
const CHARGE = 0.28;
const play = (holdMs, frameRealMs, frameGameS, byGame) => {
  let real = 0, game = 0, charge = 0, down = true;
  for (let i = 0; i < 200 && down; i++) {
    real += frameRealMs; game += frameGameS; charge += frameGameS;
    if (byGame ? a101Release(holdMs, game) : real >= holdMs) down = false;
  }
  return charge >= CHARGE ? 'heavy' : 'light';
};
test('R-M4-42: on a slow page a 420 ms hold let go in REAL time plays a light (the wave 12 failure); in GAME time, a heavy', () => {
  assert.equal(play(420, 120, 0.05, false), 'light');
  assert.equal(play(420, 120, 0.05, true), 'heavy');
});
test('R-M4-42: at 60 fps both clocks agree: the hold plays a heavy and the 60 ms click a light', () => {
  for (const byGame of [false, true]) {
    assert.equal(play(420, 16.7, 1 / 60, byGame), 'heavy');
    assert.equal(play(60, 16.7, 1 / 60, byGame), 'light');
  }
  assert.equal(play(60, 120, 0.05, true), 'light');
});
test('R-M4-42: a101Release pastes into a page on its own and needs a game time', () => {
  const fn = new Function('return (' + a101Release.toString() + ')')();
  assert.equal(fn(420, 0.419), false);
  assert.equal(fn(420, 0.42), true);
  assert.equal(fn(420, undefined), false);
});
