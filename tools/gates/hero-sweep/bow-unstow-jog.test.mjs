// (M4 w18 grab, the blind judge's FIX LIST 3) The bow off her back at a jog: the left palm on its planned socket through
// the keeper slide. At 103c6c47 (the sash panels no longer meet the stowed bow) the plan's palm at the slide's end lay
// past her arm (shoulder to wrist goal 0.481 m) and the fist stopped 0.0140 m short of it at t 0.233 (W1's bar 0.010);
// carryStow.js now lets the shoulder take back the reach share the jog's fade left out, only past REACH_CLAV_D.
// Bar here: W1's 0.010 m with half again to spare (<= 0.0067 m). One handling-bench process, the real animator.
// Browser-free: node --test tools/gates/hero-sweep/bow-unstow-jog.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BENCH = fileURLToPath(new URL('./handling-bench.mjs', import.meta.url));

test('bowUnstowJog: the drawn palm stays on its planned socket (<= 0.0067 m, W1 0.010 with margin)', { timeout: 300000 }, () => {
  const r = spawnSync(process.execPath, [BENCH, '--case', 'bowUnstowJog'], { encoding: 'utf8', timeout: 300000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@RESULT '));
  assert.ok(line, `no result: ${(r.stderr || '').slice(-400)}`);
  const g = JSON.parse(line.slice(9)).g;
  const m = g.W1?.palmToPlanMaxM;
  assert.ok(typeof m === 'number', 'no palm-to-plan read');
  assert.ok(m <= 0.0067, `the drawn palm ${m} m off its planned socket at t ${g.W1.palmToPlanAt}`);
  assert.equal(g.fails.filter((f) => /planned socket/.test(f)).length, 0);
});
