// (M4 w15 fix round, the blind judge's FIX LIST 3) The wrap's tails lie ON the stowed bow and the rolled windwall's case
// on her back, not through them. Filmed at f4cbbb85 (clip hLanceGrab3qb, run 20261210T075730Z-w15-after2, frames 36-56):
// as she drew the lance the tails lay across the stowed bow's stave and the case and looked to pass through both.
// The cloth kept the tail's particles out of one straight capsule inside the bow's bend (carryStow.js `stowBow`, which
// follows the bow path's estimate of the kit, 0.06-0.14 m off the stave as drawn while the lance is drawn) and not out of
// the case at all. Now the stave (four capsules through its cross-sections), its string and the case are read off the
// kit as drawn just before the cloth reads them (stowkit.js `_staveCaps`, orokit.js `_caseCap`, propCaps.js setPropPre),
// and the tail's drawing pass keeps its drawn strip out of their surfaces (cloth/rig.js `_vertexPass`).
// The reading (handling-bench.mjs, with --oro: Oro's kit on her as at F16): `tailBowIn`, drawn tail vertices inside the
// stave (0.014 m round its cross-sections' middles) and `tailBowM`, the deepest; `tailCaseM`, the drawn tail's nearest
// to the case's surface (its median radius round the axis through its two ends' middles). At f4cbbb85: 0.013 m into the
// stave on 16 frames (lanceDraw, wind 6 m/s from her right), 0.029 m into the case (bowUnstow, the same wind). Bars (the
// reading's own error: its stave line and the cloth's capsules are 5 mm apart, the case is not even round its axis): no
// deeper than 0.006 m into the stave, 0.01 m into the case.
// Browser-free: node --test tools/gates/hero-sweep/tail-kit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CASE_DEPTH_BAR = 0.01, STAVE_DEPTH_BAR = 0.006;
/** [case, wind: deg round her from her front (+ to her right), m/s] */
const RUNS = [['lanceDraw', '90,6'], ['lanceDraw', '90,13'], ['bowUnstow', '90,6'], ['bowUnstow', '135,6'], ['lanceStowAsk', '90,6'], ['lanceStowAsk', '135,6']];

const run = (cs, wind, out) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', cs, '--oro', '--wind', wind, '--log-to', out], { stdio: 'ignore' });
  p.on('exit', () => res());
});

test('the drawn wrap tails go at most 0.006 m into the stowed stave and 0.01 m into the windwall case, on the draws in a side wind', { timeout: 600000 }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'tailkit-'));
  try {
    const outs = RUNS.map((_, i) => path.join(tmp, `${i}.json`));
    await Promise.all(RUNS.map(([cs, w], i) => run(cs, w, outs[i])));
    const bad = [];
    RUNS.forEach(([cs, w], i) => {
      const L = JSON.parse(readFileSync(outs[i], 'utf8'));
      let inBow = 0, bowM = Infinity, bat = null, caseM = Infinity, at = null, seen = 0;
      for (const r of L) {
        if (r.tailBowIn) inBow++;
        if (r.tailBowM != null && r.tailBowM < bowM) { bowM = r.tailBowM; bat = r.t; }
        if (r.tailCaseM != null) { seen++; if (r.tailCaseM < caseM) { caseM = r.tailCaseM; at = r.t; } }
      }
      assert.ok(seen > 0, `${cs} wind ${w}: no case reading (Oro's kit not on her?)`);
      if (!(bowM >= -STAVE_DEPTH_BAR)) bad.push(`${cs} wind ${w}: tail ${(-bowM).toFixed(3)} m into the stave at ${bat} s (in it on ${inBow} frames)`);
      if (!(caseM >= -CASE_DEPTH_BAR)) bad.push(`${cs} wind ${w}: tail ${(-caseM).toFixed(3)} m into the case at ${at} s`);
    });
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
