// (M4 w15 fix round, the blind judge's FIX LIST 2) The wrap's tails stay back by her ear, not out beside her mouth.
// Filmed at f4cbbb85 (clip hBowGrabSide, run 20261210T075730Z-w15-after2, frames 28-33): from her left side one tail
// curled across her mouth and chin as she took the bow off her back. tail-face.test.mjs saw nothing, because its window
// is the box straight in front of her face; these tails stood out to her side (F16's wind comes from her right, so they
// blow toward the side lens) and level with her mouth, which from the side reads as across it.
// The reading (handling-bench.mjs `tailAheadM`): how far the tails as drawn (each particle plus the strip's half-width,
// 0.045 m) reach ahead of the head joint's level frontal plane (about her ear), anywhere to her side, from her brow down
// to her throat. Her mouth is 0.10-0.12 m ahead of that plane. At f4cbbb85: up to 0.096 m (bowUnstow, wind from behind
// her right). Bar: 0.04 m, in each case and wind below.
// (M4 w16, R-M4-56: FILM OVERRULES NODE) At c7fd98e2 the page filmed a tail across her cheek, nose and mouth (hBowGrabSide
// f31-f37) and the reading above passed: the page's own probe (clips-tail.mjs, run 20261210T095720Z-2818ce81-m4w16-before)
// read the same 0.005 m ahead of her ear line there. Two things the page did that Node did not:
//  1. it LOOKS through a lens. The tail streamed 0.35-0.46 m out to her left, toward the lens 1.9 m off her left side and
//     below her head, at her jaw's height, behind her ear line; from that lens it lies across her cheek, jaw and mouth.
//  2. it faces F16's bearing 315 (heading -2.356). The handling bench stood her at heading 0. The tail's state after the
//     reset is not the same at every heading (at -2.356 it starts 0.27-0.38 m behind her ear line, at 0 0.10-0.18; the
//     reset steps in the world's NE wind before the held wind turns with her), so the bow's draw carries it elsewhere.
//     Node, c7fd98e2, bowUnstow in F16's wind (6.87 m/s from her right): heading 0 covers 0 of her face from any lens;
//     heading -2.356 covers 0.46 of it from the side lens at 0.32 s, the page's frames.
// The second test reads it as the eye does: through the clips' lenses and a half ring of lenses in front of her
// (tail-lens.mjs LENS_SET), the share of her visible face (ahead of her ear, chin to brow) the tails cover, nearer the lens.
// Bar: 0.05, at every step, from every lens that sees at least 20 cells of her face and stands within 135 deg of it.
// At c7fd98e2: 11 of the 16 runs fail (F16's bowUnstow 0.48 of her face at 0.35 s; lanceDraw 0.636).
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

export const FACE_COVER_BAR = 0.05;
/** [case, wind, heading (rad), Oro's kit]: F16 (heading -2.356, 6.87 m/s from her right, as the page's probe read it), a
 *  quarter turn, and the old heading in a strong wind; the draws, the stows and the swaps, standing and moving */
const LENS_RUNS = [
  ['bowUnstow', '90,6.87', -2.3562], ['bowUnstow', '90,6.87', -1.5708], ['bowUnstow', '135,6', -2.3562], ['bowUnstow', '90,13', 0],
  ['lanceDraw', '90,6.87', -2.3562], ['lanceDraw', '135,6', -2.3562], ['lanceDraw', '90,13', 0],
  ['bowStowTimer', '90,6.87', -2.3562], ['lanceStowAsk', '90,6.87', -2.3562],
  ['swap12', '90,6.87', -2.3562], ['swap21', '90,6.87', -2.3562],
  ['bowUnstowWalk', '90,6.87', -2.3562], ['lanceDrawJog', '90,6.87', -2.3562], ['lanceDrawWalk', '90,6.87', -2.3562],
  ['bowUnstow', '90,6.87', -2.3562, 1], ['lanceDraw', '90,6.87', -2.3562, 1],
];
const runL = (cs, wind, hd, out, oro) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', cs, ...(oro ? ['--oro'] : []), '--wind', wind, '--heading', String(hd), '--lens', '--log-to', out], { stdio: 'ignore' });
  p.on('exit', () => res());
});

test('the wrap tails cover at most 0.05 of her face through any lens in front of her, on the draws, stows and swaps, at F16\'s heading and others', { timeout: 900000 }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'taillens-'));
  try {
    const outs = LENS_RUNS.map((r, i) => path.join(tmp, `${i}.json`));
    const jobs = Math.max(2, Math.min(8, os.cpus().length - 2));
    let k = 0;
    await Promise.all(Array.from({ length: jobs }, async () => { while (k < LENS_RUNS.length) { const i = k++; const [cs, w, hd, oro] = LENS_RUNS[i]; await runL(cs, w, hd, outs[i], oro); } }));
    const bad = [];
    LENS_RUNS.forEach(([cs, w, hd, oro], i) => {
      const L = JSON.parse(readFileSync(outs[i], 'utf8'));
      let m = null;
      for (const r of L) { const c = r.faceCover; assert.ok(c, `${cs}: no lens reading`); if (c.face >= 20 && (!m || c.share > m.share)) m = { ...c, t: r.t }; }
      if (process.env.TAIL_LENS_LOG) console.log(`lens ${cs}${oro ? ' (Oro kit)' : ''} wind ${w} heading ${hd}: max ${m ? m.share : 0}${m ? ` from ${m.lens} at ${m.t} s` : ''}`);
      if (m && m.share > FACE_COVER_BAR) bad.push(`${cs}${oro ? ' (Oro kit)' : ''} wind ${w} heading ${hd}: ${m.share} of her face from ${m.lens} at ${m.t} s`);
    });
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
