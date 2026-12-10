// (M4 w15) The bow reach turns her chest and shoulder into it, not only her lower spine. Before (d6437d36), standing,
// spine_02 alone turned 7.5 deg and the neck took it back: chest (spine_03) and shoulder line 7.1 deg at the reach's peak,
// a square shoulder while the hand went round her hip. Now (carryStow.js REACH_TURN) spine_02 keeps its 7.0 deg (W11 reads
// it, band 5-10), spine_03 adds 9.2 and the left clavicle goes back 9.2 and down 4: chest 16.3 deg, shoulder line 19.4,
// head 0.9 (W11's bar 3). Bars: chest >= 14 deg, shoulder line >= 15, spine_02 5-10, head <= 3 (Node, bowUnstow).
// Browser-free: node --test tools/gates/hero-sweep/reach-turn.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BARS = { chestMin: 14, shoulderMin: 15, spineLo: 5, spineHi: 10, headMax: 3 };

// spine_02's yaw, spine_03's, the shoulder line's (upper arm joints), the head's: char deg
const PROBE = `(() => { const V = an.model.position.constructor, Q = an.model.quaternion.constructor; const q = new Q(), v = new V();
  const yaw = (bn) => { an._liveW(bn, q); v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z) * 57.2958; };
  const a = new V(), c = new V(); an._charOf(an.b.upArmL.bone, a); an._charOf(an.b.upArmR.bone, c);
  return [yaw(an.b.spine2.bone), yaw(an.b.spine3.bone), Math.atan2(-(a.z - c.z), a.x - c.x) * 57.2958, yaw(an.b.head.bone)]; })()`;

test('the standing bow reach turns her chest >= 14 deg and her shoulder line >= 15, spine_02 in 5-10, the head <= 3', { timeout: 120000 }, () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'reachturn-'));
  try {
    const log = path.join(tmp, 'l.json');
    const r = spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', 'bowUnstow', '--log-to', log], { encoding: 'utf8', timeout: 110000, env: { ...process.env, HB_DBG: PROBE } });
    assert.equal(r.status === 0 || r.status === 1, true, `bench exited ${r.status}: ${(r.stderr || '').slice(-400)}`);
    const L = JSON.parse(readFileSync(log, 'utf8'));
    const d0 = L[0].dbg, m = [0, 0, 0, 0];
    for (const row of L) for (let j = 0; j < 4; j++) m[j] = Math.max(m[j], Math.abs(row.dbg[j] - d0[j]));
    const [sp, chest, sh, head] = m.map((x) => +x.toFixed(1));
    const bad = [];
    if (!(chest >= BARS.chestMin)) bad.push(`chest ${chest} deg (bar >= ${BARS.chestMin})`);
    if (!(sh >= BARS.shoulderMin)) bad.push(`shoulder line ${sh} deg (bar >= ${BARS.shoulderMin})`);
    if (!(sp >= BARS.spineLo && sp <= BARS.spineHi)) bad.push(`spine_02 ${sp} deg (band ${BARS.spineLo}-${BARS.spineHi})`);
    if (!(head <= BARS.headMax)) bad.push(`head ${head} deg (bar ${BARS.headMax})`);
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
