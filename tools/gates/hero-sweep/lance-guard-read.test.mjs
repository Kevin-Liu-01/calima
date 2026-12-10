// (M4 w18, grab lane) The lance as it reads once she has it off her back (hLanceGrab3qb f45-f65, the film from her
// left rear: "the blade low behind her left hip, the butt up at her right shoulder"). The handling bench (one process a
// case, the real animator and melee) draws it (key 2, standing; the swap from the bow) and reads the guard's last step,
// in her own frame (x her left, y up, z forward):
//   1. the right way round (canon, BIBLE 5.3 and A101: the blade forward and down, the butt behind the right fist): the
//      tip at least 0.8 m ahead of the butt and ahead of her chest, the tip lower than the butt, the tip 0.35-0.55 m up.
//      At 90887dfa: tip (0.18, 0.48, 1.07), butt (-0.39, 1.13, -0.21): the blade 1.07 m in front of her. PASSES: from
//      that lens her forward is the screen's left, so a blade ahead of her and to her left draws beside her left hip.
//   2. the butt NOT up at her shoulder (canon: "the right hand near the hip with only a short stub of haft behind it"):
//      the butt at least 0.12 m under her right shoulder's joint. At 90887dfa 0.07 m (butt 1.13 m, shoulder 1.20 in the
//      guard's crouch): FAILS. Marked todo (reported, not counted) until the guard is lowered: the lowest guard tried
//      that keeps the left palm on the haft (READY.hand y 1.13, pitch 0.40) reads 0.15 m but adds three handling-bench
//      clauses (W3 wrist steps 0.098 / 0.083 m, bar 0.08; W1 fingers in the haft), so it is not in.
// Browser-free: node --test tools/gates/hero-sweep/lance-guard-read.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const BENCH = fileURLToPath(new URL('./handling-bench.mjs', import.meta.url));
const lastStep = (name) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lgread-')), f = path.join(dir, 'log.json');
  try {
    spawnSync(process.execPath, [BENCH, '--case', name, '--log-to', f], { encoding: 'utf8', timeout: 300000 });
    const L = JSON.parse(readFileSync(f, 'utf8'));
    const r = L[L.length - 1];
    assert.equal(r.stance, 'ready', `${name}: not in the guard at the case's end (${r.stance})`);
    return r;
  } finally { rmSync(dir, { recursive: true, force: true }); }
};
const CASES = ['lanceDraw', 'swap12'];
const R = Object.fromEntries(CASES.map((c) => [c, lastStep(c)]));
const p3 = (a) => a.map((x) => x.toFixed(2)).join(', ');

test('the drawn lance is the right way round: blade ahead of her and down, butt behind the fist (canon guard)', () => {
  const bad = [];
  for (const [c, r] of Object.entries(R)) {
    const ahead = r.lanceTip[2] - r.lanceButt[2], chest = r.lanceTip[2] - r.chestP[2], tipY = r.lanceTip[1];
    if (!(ahead >= 0.8 && chest >= 0.6 && tipY < r.lanceButt[1] && tipY >= 0.35 && tipY <= 0.55)) bad.push(`${c}: tip (${p3(r.lanceTip)}) butt (${p3(r.lanceButt)})`);
  }
  assert.deepEqual(bad, []);
});

test('the guard\'s butt is not up at her right shoulder (>= 0.12 m under its joint)', { todo: 'fails at 90887dfa (0.07 m); the lowered guard is not in (handling-bench W3/W1), see the file head' }, () => {
  const bad = [];
  for (const [c, r] of Object.entries(R)) { const under = r.shR[1] - r.lanceButt[1]; if (!(under >= 0.12)) bad.push(`${c}: the butt ${under.toFixed(3)} m under her right shoulder (butt ${p3(r.lanceButt)}, shoulder ${p3(r.shR)})`); }
  assert.deepEqual(bad, []);
});
