// (M4 w15) THE BOW IN HER HIP. Filmed at f96f9fe5 (hBowGrabSide / hBowGrab3qb): in the two-hand regrip in front of her
// hip (phase R) and on the stow's first leg round her hip (phase D) the held bow's lower limb runs back from the fist
// THROUGH her left hip and thigh. The handling bench reports it as `bowThighM`: the nearest point of the lower limb to a
// thigh's bone line (hip joint to knee). A thigh is about 0.08 m thick from that line, so under 0.08 the limb is inside her.
// At f96f9fe5: bowUnstow 0.021 (R), bowStowTimer 0.045 (D), swap21 0.019 (R), bowUnstowCrouch 0.008 (R).
// Two moves were tried and NOT kept (w15): the regrip point 0.06-0.10 m further out clears R (crouch 0.008 -> 0.042-0.062)
// but D gets worse (0.045 -> 0.023-0.030) and 4-7 more bench clauses fail; the regrip 0.05 m forward is worse in R.
// D needs its own path change (backlog). So this check is a RATCHET: no case may get worse than the floor below, and the
// real bar (0.08) is a todo that fails today.
// Browser-free: node --test tools/gates/hero-sweep/bow-hip.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** the thigh's own half-thickness: under this the limb is inside her */
export const BOW_HIP_BAR = 0.08;
/** the floor each case may not go under (m, f96f9fe5 less 3 mm) */
const FLOOR = { bowUnstow: 0.018, bowStowTimer: 0.042, swap21: 0.016, bowUnstowCrouch: 0.005 };

function bench() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'bowhip-'));
  try {
    const out = path.join(tmp, 'h.json');
    const r = spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--only', Object.keys(FLOOR).join(','), '--jobs', '4', '--json', out], { encoding: 'utf8', timeout: 300000 });
    assert.equal(r.status === 0 || r.status === 1, true, `bench exited ${r.status}: ${(r.stderr || '').slice(-400)}`);
    return JSON.parse(readFileSync(out, 'utf8')).cases;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

let C = null;
const cases = () => (C ||= bench());

test('the held bow\'s lower limb gets no deeper into her hip than at f96f9fe5 (ratchet)', { timeout: 300000 }, () => {
  const bad = [];
  for (const [k, floor] of Object.entries(FLOOR)) {
    const v = cases()[k]?.bowThighM;
    if (v == null || v < floor) bad.push(`${k} ${v} m (${JSON.stringify(cases()[k]?.bowThighAt)}; floor ${floor})`);
  }
  assert.deepEqual(bad, []);
});

test('the held bow\'s lower limb stays outside her hip and thigh (bar 0.08 m)', { timeout: 300000, todo: 'w15: phase R and D still put the limb through her hip; see BACKLOG' }, () => {
  const bad = Object.keys(FLOOR).filter((k) => !(cases()[k]?.bowThighM >= BOW_HIP_BAR)).map((k) => `${k} ${cases()[k]?.bowThighM}`);
  assert.deepEqual(bad, []);
});
