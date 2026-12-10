// (M4 w15) THE HANDLING BENCH AUDIT (R-M4-54): the bands re-derived at the audit, checked on made-up step logs, so a
// later edit cannot loosen or tighten them by accident. Each one cites the frame it was judged on (the w15 bench-audit
// clips) in handling-row.mjs. The bands the audit KEPT (real faults, in the backlog) are checked here too: they must
// still fail the numbers the bench reads today.
// Browser-free and fast (no rig): node --test tools/gates/hero-sweep/handling-bands.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeCase } from './handling-row.mjs';

/** one step's record: her standing at rest, no weapon in hand (the fields gradeCase reads) */
function rec(t, o = {}) {
  return {
    t, bowVis: 'kit', bowOwner: 'carry', lanceVis: 'kit', lanceOwner: 'carry', stance: 'holstered', swing: false,
    bowTip: [0, 1.5, -0.2], bowAxis: [0, 1, 0], lanceButt: [0.1, 0.6, -0.15], lanceTip: [0.1, 1.9, -0.15], lanceTipSp: [0, 0, 0],
    lanceSockButt: [0.1, 0.7, -0.15], lanceSockGrip: [0.1, 1.0, -0.15], lanceSockFore: [0.1, 1.3, -0.15],
    wristL: [0.25, 0.85, 0], wristR: [-0.25, 0.85, 0], elbowL: [0.22, 1.1, -0.03], elbowR: [-0.22, 1.1, -0.03],
    shL: [0.18, 1.38, 0], shR: [-0.18, 1.38, 0], palmL: [0.25, 0.8, 0.02], palmR: [-0.25, 0.8, 0.02],
    kneeY: 0.5, spineYaw: 0, headYaw: 0, pelvisYaw: 0, shoulderYaw: 0, aimW: 0,
    footL: [0.1, 0.08, 0], footR: [-0.1, 0.08, 0], ...o,
  };
}
const fails = (g, re) => g.fails.filter((f) => re.test(f));

test('W11 the lance draw: the standing and walking guard turn band is 15-40 deg (was 5-10); at a jog and crouched 5-10; the bow keeps 5-10', () => {
  const run = (kind, peak, meta = {}) => {
    const L = Array.from({ length: 30 }, (_, i) => rec((i + 1) / 60, { spineYaw: -peak * Math.min(1, i / 20) }));
    return fails(gradeCase(kind, L, meta), /spine yaw/);
  };
  // today's lance draws at c9e2cbe8: standing 34.6, walking 17.7, jogging 21.4, crouched 22.3
  assert.deepEqual(run('lanceDraw', 34.6), [], 'standing 34.6');
  // (w15 fix round, the blind judge: the walk, jog and crouch frames do not look right, so those keep 5-10 and fail)
  // (the walk re-derived at its second lens, hcWalkDrawFront / hcWalkDrawTop at 1550836b: 15-40)
  assert.deepEqual(run('lanceDraw', 17.7, { moving: true, walk: true }), [], 'walking 17.7 passes 15-40');
  assert.equal(run('lanceDraw', 17.7, { moving: true }).length, 1, 'a jog at 17.7 fails 5-10');
  assert.equal(run('lanceDraw', 21.4, { moving: true }).length, 1, 'jogging 21.4 fails 5-10');
  assert.equal(run('lanceDraw', 22.3, { crouch: true }).length, 1, 'crouched 22.3 fails 5-10');
  assert.deepEqual(run('lanceDraw', 8, { moving: true }), [], 'a moving draw inside 5-10 passes');
  assert.equal(run('lanceDraw', 12).length, 1, 'a lance draw that barely turns into the guard fails');
  assert.equal(run('lanceDraw', 45).length, 1, 'a lance draw that twists past the guard fails');
  assert.deepEqual(run('bowUnstow', 7), []);
  assert.equal(run('bowUnstow', 12).length, 1, 'the bow keeps 5-10');
  assert.equal(run('bowUnstow', 34.6).length, 1);
});

test('W11 the stance step is graded only when she stands', () => {
  // the hand-over at step 10; a foot still moving at the last step (29): 19 steps from the hand-over
  const L = Array.from({ length: 30 }, (_, i) => rec((i + 1) / 60, {
    lanceVis: i >= 3 ? 'held' : 'kit', lanceOwner: i >= 10 ? 'handR' : i >= 3 ? 'handL' : 'carry', stance: i >= 12 ? 'ready' : 'draw',
    footR: [-0.1, 0.08, i * 0.01],
  }));
  assert.equal(fails(gradeCase('lanceDraw', L, { moving: false }), /stance step/).length, 1, 'standing: graded (the guard\'s march is a real fault)');
  const g = gradeCase('lanceDraw', L, { moving: true });
  assert.equal(fails(g, /stance step/).length, 0, 'walking or jogging: the gait\'s own steps are not a stance step');
  assert.equal(g.W11.stanceStepRule, 'moving: reported');
});

test('W3 a held carry: the weapon hand keeps 0.08 m a step; the free hand is held to the gait\'s own (freeRef)', () => {
  // the bow in her left fist at a sprint; the free right wrist swings `fr` m a step, the bow hand `bw`
  const run = (fr, bw, freeRef) => {
    const L = Array.from({ length: 30 }, (_, i) => rec((i + 1) / 60, {
      bowVis: 'held', bowOwner: 'handL', bowAxis: [0, 1, 0], wristR: [-0.25, 0.85, (i % 2) * fr], wristL: [0.25, 0.85, (i % 2) * bw],
    }));
    return gradeCase('held', L, { jog: true, freeRef });
  };
  // heldBowSprint at c9e2cbe8: free right wrist 0.0819, bow hand 0.0287; the plain sprint 0.0924
  let g = run(0.0819, 0.0287, 0.0924);
  assert.deepEqual(fails(g, /^W3/), []);
  assert.equal(g.W3.freeHandBarM, 0.0924);
  assert.equal(fails(run(0.0950, 0.0287, 0.0924), /free wrist/).length, 1, 'the free arm faster than the plain sprint\'s fails');
  assert.equal(fails(run(0.0819, 0.0850, 0.0924), /a wrist moved/).length, 1, 'the weapon hand keeps 0.08');
  assert.equal(fails(run(0.0850, 0.0287, null), /free wrist/).length, 1, 'no reference: the free hand keeps 0.08');
  // outside a held carry nothing changed: either wrist over 0.08 fails
  const L = Array.from({ length: 30 }, (_, i) => rec((i + 1) / 60, { wristR: [-0.25, 0.85, (i % 2) * 0.0819] }));
  assert.equal(fails(gradeCase('swap12', L), /a wrist moved/).length, 1);
});

test('W7 the bow\'s stow: asked 0.30-0.50 s (was 0.30-0.37; the hold released at the second lens); timer back to 0.43-0.50 s (the w15 re-derivation reverted)', () => {
  // the bow home on her back at step `k`
  const run = (kind, k, meta) => {
    const L = Array.from({ length: 60 }, (_, i) => rec((i + 1) / 60, { bowHome: i >= k }));
    return fails(gradeCase(kind, L, meta), /bow (asked )?stow/);
  };
  assert.deepEqual(run('swap12', 28, {}), [], 'swap12 at 72270d40: 0.483 s');
  assert.equal(run('swap12', 31, {}).length, 1, '0.517 s fails');
  assert.deepEqual(run('bowStow', 28, { tempo: 'ask' }), []);
  assert.deepEqual(run('bowStow', 29, { tempo: 'timer' }), [], '0.500 s passes the calm band');
  assert.equal(run('bowStow', 36, { tempo: 'timer' }).length, 1, '0.617 s fails: the w15 re-derivation to 0.63 is reverted');
  assert.equal(run('bowStow', 40, { tempo: 'timer' }).length, 1, 'bowStowTimer at 72270d40: 0.683 s still fails (the dead stop, backlog)');
});

test('the bands the audit KEPT still fail today\'s numbers (real faults, backlog)', () => {
  // the head's 10 deg snap at the lance put-away's first step (lanceStowTimer at c9e2cbe8: 0.0 -> -10.4 deg in one step)
  const L = Array.from({ length: 30 }, (_, i) => rec((i + 1) / 60, { headYaw: i === 0 ? 0 : -10.4 + i * 0.3 }));
  assert.equal(fails(gradeCase('lanceStow', L, { tempo: 'timer' }), /head yaw/).length, 1);
  // a swap of 1.017 s (swap12 at c9e2cbe8) against 0.45-0.65
  const S = Array.from({ length: 70 }, (_, i) => rec((i + 1) / 60, { lanceVis: i > 30 ? 'held' : 'kit', lanceOwner: i > 30 ? 'handR' : 'carry', stance: i >= 60 ? 'ready' : 'draw' }));
  assert.equal(fails(gradeCase('swap12', S), /^W7 swap 1 to 2 /).length, 1);
  // the elbow's pole turning 35 deg in a step with the arm well bent (lanceDrawJog R@0.550 at c9e2cbe8)
  const E = Array.from({ length: 10 }, (_, i) => {
    const a = i < 5 ? 0 : 35 * Math.PI / 180;
    return rec((i + 1) / 60, { elbowR: [-0.18 - 0.2 * Math.cos(a), 1.2, 0.2 * Math.sin(a)], wristR: [-0.18, 1.0, 0] });
  });
  assert.equal(fails(gradeCase('lanceDraw', E), /elbow pole/).length, 1);
});

test('W6 the face window (w15 fix round, FIX LIST 1-2): the shaft and the stave keep 0.06 m, the wrap\'s tails 0.035 m', () => {
  const run = (o, n = 20) => gradeCase('lanceDraw', Array.from({ length: n }, (_, i) => rec((i + 1) / 60, o(i))));
  const f = (g) => fails(g, /in front of her face/);
  // heldLanceRun at 68dbd271: the tail strip's edge 0.0217 m off her face's middle line; swap21Jog 0.016
  assert.equal(f(run((i) => ({ tailFaceLat: i === 5 ? 0.0217 : null }))).length, 1, 'the tails over her mouth fail');
  assert.deepEqual(f(run((i) => ({ tailFaceLat: i === 5 ? 0.0927 : null }))), [], 'lanceDrawWalk 0.0927 passes');
  // the lance draws: 0.29-0.41 m, pass; a shaft across her face fails; in a swing it is not graded
  assert.deepEqual(f(run(() => ({ lanceFaceLat: 0.2913 }))), []);
  assert.equal(f(run((i) => ({ lanceFaceLat: i === 3 ? 0.04 : 0.3 }))).length, 1);
  assert.deepEqual(f(run((i) => ({ lanceFaceLat: 0.04, swing: true }))), [], 'not graded in a swing');
  // the bow: graded outside the raised aim only
  assert.equal(f(run(() => ({ bowFaceLat: 0.05 }))).length, 1);
  assert.deepEqual(f(run(() => ({ bowFaceLat: 0.064 }))), [], 'bowUnstowCrouch 0.064: beside her left cheek (hcCrouchBowFront)');
  assert.deepEqual(f(run(() => ({ bowFaceLat: 0.05, aimW: 0.9 }))), [], 'the aimed bow is in front of her eye by design');
  // nothing in the window: nothing graded
  const g = run(() => ({}));
  assert.deepEqual(f(g), []); assert.equal(g.W6.tailFaceMinM, null);
});

test('W5 the held bow\'s lower limb off her thigh: graded at 0.08 m (w15 fix round, FIX LIST 3)', () => {
  // the left thigh's bone line straight down x 0.1, z 0; the limb point `p`
  const run = (p) => gradeCase('aim', Array.from({ length: 10 }, (_, i) => rec((i + 1) / 60, {
    bowVis: 'held', bowOwner: 'handL', bowLowLimb: [p], thighL: [[0.1, 0.9, 0], [0.1, 0.5, 0]], thighR: [[-0.1, 0.9, 0], [-0.1, 0.5, 0]],
  })));
  const f = (g) => fails(g, /thigh's bone line/);
  // rmbFromStowed at 68dbd271 with the page's resting lens: 0.100 m; at the stand-in's old aim point (her feet) 0.025
  assert.deepEqual(f(run([0.2, 0.85, 0])), [], '0.100 m passes');
  const g = run([0.125, 0.85, 0]);
  assert.equal(f(g).length, 1, '0.025 m fails');
  assert.equal(g.bowThighM, 0.025);
});
