/**
 * Row `A-late-ready`, its Node twin (node --test; Tier 0 runs every *.test.mjs). See tools/gates/audio/late-ready.mjs.
 *
 *   late-ready-continue   a Continue at the first hour's leg 3 start (inside Ninewalls, by Oro's forge) and at
 *                         Ninewalls' middle, played with the game's own bank, zones and first-hour director: no sound is
 *                         played before it is in, and every loop that waits for its sound starts within 0.5 s
 *   late-ready-can-fail   the same Continue with the fix switched off (the bank as it was at 7a7743ef) FAILS, with the
 *                         same three sounds the page runs missed: the Holds' bed, Ninewalls' bed, the forge's fire
 *   late-ready-page-logs  the grader on the two first-hour leg 3 logs from the wave 3 check (7a7743ef): both FAIL
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playContinue, gradeLateReady, MAX_WAIT_S } from './late-ready.mjs';
import { CENTRE as NW } from '../../../src/world/settlements/ninewalls-layout.js';

/** Where leg 3 starts in a chained first hour (leg 2's end record at 7a7743ef: "The Scar" at seal-2). */
const LEG3 = { x: 24.864, z: 162.182 };

test('late-ready-continue: after a Continue in Ninewalls, nothing plays before its sound is in; loops wait <= 0.5 s', async () => {
  for (const [name, at] of [['leg 3 start', LEG3], ['Ninewalls middle', { x: NW.x, z: NW.z }]]) {
    const r = await playContinue({ at });
    console.log(`# ${name}: late bank from ${r.lateStartS} s; ${r.audit.asked} asked, ${r.grade.missed} missed, ${r.grade.waits} waited (longest ${r.grade.maxWaitS} s): ${r.audit.waited.map((w) => `${w.set} ${w.waitS} s`).join(', ')}`);
    assert.equal(r.grade.missed, 0, `${name}: ${r.grade.why.join('; ')}`);
    assert.ok(r.grade.ok, `${name}: ${r.grade.why.join('; ')}`);
    assert.ok(r.grade.maxWaitS <= MAX_WAIT_S);
    // the loops it waited for are the place's own: the two beds and the forge's fire all came in and started
    for (const w of r.audit.waited) assert.ok(w.startedS != null, `${name}: ${w.set} never started`);
  }
});

test('late-ready-can-fail: with the fix switched off, the twin misses the three sounds the page missed', async () => {
  const r = await playContinue({ at: LEG3, wants: false });
  console.log(`# fix off: ${r.grade.why.join('; ')}`);
  assert.equal(r.grade.ok, false);
  assert.deepEqual(r.audit.missed.map((m) => m.set).sort(), ['amb/holds', 'amb/ninewalls', 'forge/fire']);
});

test('late-ready-page-logs: the wave 3 check\'s two leg 3 logs (7a7743ef) fail the row', () => {
  // the `missed` lists the two first-hour runs saved for leg 3 (review/runs/...-final-w3-fh1 and -fh2, report.json)
  const run1 = { asked: 18, missed: [{ set: 'amb/holds', askedS: 0.089, decodedS: 0.237, misses: 1 }, { set: 'amb/ninewalls', askedS: 0.191, decodedS: 0.264, misses: 1 }, { set: 'forge/fire', askedS: 0.06, decodedS: 0.319, misses: 2 }] };
  const run2 = { asked: 18, missed: [{ set: 'amb/holds', askedS: 0.166, decodedS: 0.246, misses: 1 }, { set: 'forge/fire', askedS: 0.059, decodedS: 0.31, misses: 1 }] };
  const g1 = gradeLateReady(run1), g2 = gradeLateReady(run2);
  assert.equal(g1.ok, false); assert.equal(g1.missed, 3);
  assert.equal(g2.ok, false); assert.equal(g2.missed, 2);
  // and a log with only short waits passes
  assert.equal(gradeLateReady({ missed: [], waited: [{ set: 'amb/holds', wantedS: 0.05, decodedS: 0.2, startedS: 0.2, waitS: 0.15 }] }).ok, true);
  assert.equal(gradeLateReady({ missed: [], waited: [{ set: 'amb/holds', wantedS: 0.05, decodedS: 0.9, startedS: 0.9, waitS: 0.85 }] }).ok, false);
});
