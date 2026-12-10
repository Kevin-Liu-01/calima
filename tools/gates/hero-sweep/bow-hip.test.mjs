// (M4 w15) THE BOW IN HER HIP. Filmed at f96f9fe5 (hBowGrabSide / hBowGrab3qb): in the two-hand regrip in front of her
// hip (phase R) and on the stow's first leg round her hip (phase D) the held bow's lower limb ran back from the fist
// THROUGH her left hip and thigh. The handling bench reports it as `bowThighM`: the nearest point of the lower limb to a
// thigh's bone line (hip joint to knee). A thigh is about 0.08 m thick from that line, so under 0.08 the limb is inside her.
// At f96f9fe5: bowUnstow 0.021 (R), bowStowTimer 0.045 (D), swap21 0.019 (R), bowUnstowCrouch 0.008 (R); at a walk and a
// jog 0.017-0.067. Round 1 tried a fixed move of the regrip point (0.06-0.10 m out, 0.05 m forward): one phase cleared,
// the other got worse. Round 2 (carryStow `_bowThighPush`): the planned bow, and the hand that holds it, is moved out and
// a little up off her thighs by as much as its lower limb needs, every step of D, R and E (unstow) and R and D (stow), the
// unstow's swing forward past her hip waits on the bow's turn (at most 0.1 s), and the crouched carry's wrist goes up off
// her level thigh. The 0.08 bar is now graded on every bow case that draws or stows (the floor below is the ratchet).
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
/** the cases graded, and the floor each may not go under (m: as measured at the w15 round-2 commit, less 5 mm) */
const FLOOR = {
  bowUnstow: 0.107, bowStowTimer: 0.095, swap21: 0.104, bowUnstowCrouch: 0.084,
  bowUnstowWalk: 0.113, bowUnstowJog: 0.112, swap12Jog: 0.104, swapGaffToBowJog: 0.098, swapBowToGaffJog: 0.091, key2MidBowStow: 0.094,
};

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

test('the held bow\'s lower limb gets no deeper into her hip than at the round-2 fix (ratchet)', { timeout: 300000 }, () => {
  const bad = [];
  for (const [k, floor] of Object.entries(FLOOR)) {
    const v = cases()[k]?.bowThighM;
    if (v == null || v < floor) bad.push(`${k} ${v} m (${JSON.stringify(cases()[k]?.bowThighAt)}; floor ${floor})`);
  }
  assert.deepEqual(bad, []);
});

test('the held bow\'s lower limb stays outside her hip and thigh (bar 0.08 m)', { timeout: 300000 }, () => {
  const bad = Object.keys(FLOOR).filter((k) => !(cases()[k]?.bowThighM >= BOW_HIP_BAR)).map((k) => `${k} ${cases()[k]?.bowThighM}`);
  assert.deepEqual(bad, []);
});
