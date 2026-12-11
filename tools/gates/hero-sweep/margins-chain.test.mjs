// (M4 w19 fix round, FIX LIST 1) A100 THEN A-stow-clearance IN ONE PROCESS, as a player plays them: a bow draw, the
// holster, a roll, then the sprint, crouch, crouch walk and roll of the stow row, without a fresh page between.
// margins.mjs grades each row on its own fresh page (R-M4-66), which hides what one row leaves the next: run one after
// the other on rung 4 page 0, the stowed bow came 3.6 mm from her right calf at a sprint at c08418f6 (bar 0.05). There
// the back panel (lower drag at a run, c08418f6) swung up into the stowed bow and the kit's clearance (kitClear.js)
// pushed the bow 0.21 m off it, down onto her calf, for 0.25 s.
// Bars, rungs 1 and 4, pages 0-4, each page one process running A100 then STOW: STOW >= 0.05 m (the page row's bar)
// and A100's tails >= 0.06 m.
// It passes from the draw fix round on (the draw's path moves her a little differently before the sprint), but on a
// knife edge: rung 4 page 2 0.0505. The push that took the bow onto her calf is still there; the fix is the back
// panel keeping out of the stowed bow (the kit lane's, R-M4-72; with it, pages 0-2 read 0.130-0.162).
// Browser-free: node --test tools/gates/hero-sweep/margins-chain.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PROBE = fileURLToPath(new URL('./margins.mjs', import.meta.url));
const DIR = mkdtempSync(path.join(tmpdir(), 'margins-chain-'));
const one = (rung, page) => new Promise((res) => {
  const out = path.join(DIR, `r${rung}p${page}.json`);
  const c = spawn(process.execPath, [PROBE, '--rung', String(rung), '--rows', 'A100,STOW', '--from', String(page), '--runs', '1', '--json', out], { stdio: 'ignore' });
  c.on('exit', () => { try { res({ rung, page, ...JSON.parse(readFileSync(out, 'utf8')).sum }); } catch { res({ rung, page, error: true }); } });
});

test('A100 then STOW in one process: the stowed kit keeps off her legs, rungs 1 and 4, pages 0-4', { timeout: 1800000 }, async () => {
  const jobs = [];
  for (const rung of [1, 4]) for (let page = 0; page < 5; page++) jobs.push([rung, page]);
  const got = [];
  for (let i = 0; i < jobs.length; i += 5) got.push(...await Promise.all(jobs.slice(i, i + 5).map(([r, p]) => one(r, p))));
  const bad = [], seen = [];
  for (const g of got) {
    if (g.error) { bad.push(`rung ${g.rung} page ${g.page}: no result`); continue; }
    seen.push(`r${g.rung}p${g.page} STOW ${g.STOW.worst} A100 ${g.A100.worst}`);
    if (!(g.STOW.worst >= 0.05)) bad.push(`rung ${g.rung} page ${g.page}: STOW ${g.STOW.worst} m (bar 0.05)`);
    if (!(g.A100.worst >= 0.06)) bad.push(`rung ${g.rung} page ${g.page}: A100 tails ${g.A100.worst} m (bar 0.06)`);
  }
  assert.deepEqual(bad, [], seen.join('; '));
});
