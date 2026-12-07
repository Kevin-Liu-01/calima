/**
 * A101's click clause is graded in game time (R-M4-38).
 *
 *   node --test tools/gates/rung4/a101-click.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { a101ClickBad } from './a101-click.mjs';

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
