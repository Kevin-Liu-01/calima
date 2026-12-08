import test from 'node:test';
import assert from 'node:assert/strict';
import { aimWindowBad } from './aim-window.mjs';

const ok = { framesBothInHand: 0, frames: 60, gameClockAtBowS: 0.42, gameClockInWindowS: 1.2 };

test('R-M4-46: a bow in hand inside 1.2 s of game time passes', () => {
  assert.deepEqual(aimWindowBad(ok, 'idle'), []);
  assert.deepEqual(aimWindowBad({ ...ok, gameClockAtBowS: 1.2 }, 'idle'), []);
});

test('R-M4-46: one 1.07 s page frame does not fail the row when the game clock still has time', () => {
  // the wave 12 case: real time ran out (1.2 s, a 1.07 s frame inside it) while the game had run only 0.2 s;
  // the runner now waits for 1.2 s of game time, and the bow arrived at 0.45 s of it
  assert.deepEqual(aimWindowBad({ framesBothInHand: 0, frames: 18, gameClockAtBowS: 0.45, gameClockInWindowS: 1.2 }, 'idle'), []);
});

test('R-M4-46: late, never, both in hand and a short window each fail and say so', () => {
  assert.match(aimWindowBad({ ...ok, gameClockAtBowS: 1.31 }, 'jog')[0], /1\.31 s of game time \(bar 1\.2 s\)/);
  assert.match(aimWindowBad({ ...ok, gameClockAtBowS: null }, 'jog')[0], /never came into her hand within 1\.2 s of game time/);
  assert.match(aimWindowBad({ ...ok, gameClockAtBowS: null, gameClockInWindowS: 0.2 }, 'idle')[0], /only 0\.2 s of game time/);
  assert.match(aimWindowBad({ ...ok, framesBothInHand: 2 }, 'idle')[0], /BOTH in her hands on 2 of 60/);
  assert.match(aimWindowBad({ ...ok, gameClockInWindowS: null }, 'idle')[0], /no game clock/);
});

test('R-M4-46: the grader runs from its own source, as the page gets it', () => {
  const f = new Function('return (' + aimWindowBad.toString() + ')')();
  assert.deepEqual(f(ok, 'idle'), []);
  assert.equal(f({ ...ok, gameClockAtBowS: 2 }, 'idle').length, 1);
});
