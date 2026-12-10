// (M4 w15 fix round, the blind judge's FIX LIST 2) The wrap's tails stay back by her ear, not out beside her mouth.
// Filmed at f4cbbb85 (clip hBowGrabSide, run 20261210T075730Z-w15-after2, frames 28-33): from her left side one tail
// curled across her mouth and chin as she took the bow off her back. tail-face.test.mjs saw nothing, because its window
// is the box straight in front of her face; these tails stood out to her side (F16's wind comes from her right, so they
// blow toward the side lens) and level with her mouth, which from the side reads as across it.
// The reading (handling-bench.mjs `tailAheadM`): how far the tails as drawn (each particle plus the strip's half-width,
// 0.045 m) reach ahead of the head joint's level frontal plane (about her ear), anywhere to her side, from her brow down
// to her throat. Her mouth is 0.10-0.12 m ahead of that plane. At f4cbbb85: up to 0.096 m (bowUnstow, wind from behind
// her right). Bar: 0.04 m, in each case and wind below.
// Browser-free: node --test tools/gates/hero-sweep/tail-side.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TAIL_AHEAD_BAR = 0.04;
/** [case, wind: deg round her from her front (+ to her right), m/s, with Oro's kit on her (as at F16; its windwall's case
 *  pushes the drawn tail, tail-kit.test.mjs)] */
const RUNS = [['bowUnstow', '90,6'], ['bowUnstow', '135,6'], ['bowUnstow', '90,13'], ['lanceDraw', '90,6'], ['lanceDraw', '135,6'], ['lanceDraw', '180,6'],
  ['bowUnstow', '90,6', 1], ['bowUnstow', '135,6', 1], ['lanceDraw', '90,13', 1], ['lanceDraw', '135,6', 1]];

const run = (cs, wind, out, oro) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', cs, ...(oro ? ['--oro'] : []), '--wind', wind, '--log-to', out], { stdio: 'ignore' });
  p.on('exit', () => res());
});

test('the wrap tails as drawn stay within 0.04 m ahead of her ear line, brow to throat, on the bow and lance draws in side and following winds', { timeout: 600000 }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'tailside-'));
  try {
    const outs = RUNS.map(([cs, w], i) => path.join(tmp, `${i}.json`));
    await Promise.all(RUNS.map(([cs, w, oro], i) => run(cs, w, outs[i], oro)));
    const bad = [];
    RUNS.forEach(([cs, w, oro], i) => {
      const L = JSON.parse(readFileSync(outs[i], 'utf8'));
      let m = -Infinity, at = null;
      for (const r of L) if (r.tailAheadM != null && r.tailAheadM > m) { m = r.tailAheadM; at = r.t; }
      assert.ok(Number.isFinite(m), `${cs} wind ${w}: no tail reading`);
      if (!(m <= TAIL_AHEAD_BAR)) bad.push(`${cs}${oro ? ' (Oro kit)' : ''} wind ${w}: ${m.toFixed(3)} m at ${at} s`);
    });
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
