// (M4 w16 fix round, the blind judge's FIX LIST 3) THE TAIL IS CLOTH, NOT A BOARD. Filmed at f6de8c20 (hLanceGrabSide
// f30-f68): as she drew the lance the wrap's tail stood out level behind her head, straight and stiff "like a board".
// Node found why: the held lance's shaft meets the tail as her hand takes it off her back (lanceDraw at F16, 0.23 s) and
// threw it up, and the air was the same all down the strip, so it streamed as one straight line (tail-lens.mjs
// `tailShape`: the knot-to-tip line 5.8 / 7.0 deg under level at its lowest, the tip's ripple 0.013 / 0.012 m).
// Read per tongue, through the handling bench's draws at F16 (heading -2.356, wind 6.87 m/s from her right):
//  - `droop`: the knot-to-tip line's angle under level, its lowest in the window. Bar: >= 12 deg (lanceDraw) and >= 15
//    (lanceDrawJog; at 08a6e8fd 11.6 / 11.1).
//  - `ripple`: the tip's place less its running mean over 9 records (about 0.3 s), RMS over the window, both tongues'
//    mean. Bar: >= 0.016 m (lanceDraw) and >= 0.019 (lanceDrawJog; at 08a6e8fd 0.016).
// Browser-free: node --test tools/gates/hero-sweep/tail-shape.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** [case, window from, to (s), lowest droop bar (deg), ripple bar (m)] */
const RUNS = [['lanceDraw', 0.25, 0.8, 12, 0.016], ['lanceDrawJog', 0.25, 1.5, 15, 0.019]];

const run = (cs, out) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', cs, '--wind', '90,6.87', '--heading', '-2.3562', '--tail-shape', '--log-to', out], { stdio: 'ignore' });
  p.on('exit', () => res());
});

/** the window's lowest droop per tongue and the tip's ripple per tongue */
export function shapeOf(L, t0, t1) {
  const W = L.filter((r) => r.t >= t0 && r.t <= t1 && r.tailShape?.length);
  const n = W[0]?.tailShape.length || 0, m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const out = [];
  for (let c = 0; c < n; c++) {
    const T = W.map((r) => [r.tailShape[c].back, r.tailShape[c].side, r.tailShape[c].up]);
    let rip = 0, nr = 0;
    for (let i = 4; i < T.length - 4; i++) {
      const mm = [0, 1, 2].map((k) => m(T.slice(i - 4, i + 5).map((q) => q[k])));
      rip += (T[i][0] - mm[0]) ** 2 + (T[i][1] - mm[1]) ** 2 + (T[i][2] - mm[2]) ** 2; nr++;
    }
    out.push({ droopMin: Math.min(...W.map((r) => r.tailShape[c].droop)), ripple: Math.sqrt(rip / Math.max(1, nr)) });
  }
  return { steps: W.length, tongues: out };
}

test('the wrap tail hangs and ripples through the lance draws at F16: never level, never a still straight line', { timeout: 600000 }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'tailshape-'));
  try {
    const outs = RUNS.map((r, i) => path.join(tmp, `${i}.json`));
    await Promise.all(RUNS.map(([cs], i) => run(cs, outs[i])));
    const bad = [];
    RUNS.forEach(([cs, t0, t1, dBar, rBar], i) => {
      const S = shapeOf(JSON.parse(readFileSync(outs[i], 'utf8')), t0, t1);
      assert.ok(S.steps >= 10 && S.tongues.length >= 1, `${cs}: no tail shape read`);
      const dMin = Math.min(...S.tongues.map((q) => q.droopMin)), rip = S.tongues.reduce((s, q) => s + q.ripple, 0) / S.tongues.length;
      if (process.env.TAIL_SHAPE_LOG) console.log(`shape ${cs}: lowest droop ${S.tongues.map((q) => q.droopMin.toFixed(1)).join(' / ')} deg, ripple ${S.tongues.map((q) => q.ripple.toFixed(4)).join(' / ')} m`);
      if (!(dMin >= dBar)) bad.push(`${cs}: the tail's knot-to-tip line ${dMin.toFixed(1)} deg under level at its lowest (bar ${dBar})`);
      if (!(rip >= rBar)) bad.push(`${cs}: the tail's tip ripples ${rip.toFixed(4)} m (bar ${rBar})`);
    });
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

// (FIX LIST 4) The side wind's lift. b13e6952's wedge (vertical sides) halved it: the cloth bench's C6, standing, wind from
// her right (from 270) at 5.5 m/s, the tail's lift off plumb (wind less still air) 33.1 deg at 5b9b9ef8 -> 16.7 at
// 08a6e8fd, under the tail's 25-50 band (cloth/rig.js). Read with the same four winds in the same order as measured
// (the bench carries its state from one wind to the next). Bar: 25-50 deg at 5.5 m/s from her right and from her front.
test('the wrap tail lifts 25-50 deg in a 5.5 m/s wind from her right and from her front (cloth bench C6)', { timeout: 600000 }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'tailc6-'));
  try {
    const out = path.join(tmp, 'c6.json');
    await new Promise((res) => { const p = spawn(process.execPath, [path.join(HERE, 'cloth-bench.mjs'), '--mode', '2', '--rows', 'C6', '--c6-list', '270:5.5,270:9,0:5.5,90:9', '--json', out], { stdio: 'ignore' }); p.on('exit', res); });
    const C6 = JSON.parse(readFileSync(out, 'utf8')).rows.C6;
    if (process.env.TAIL_SHAPE_LOG) console.log('C6 tail', Object.entries(C6).filter(([k]) => k !== 'calm').map(([k, v]) => `${k} ${v.wrapSash.liftDeg}`).join(', '));
    const bad = [];
    for (const k of ['from270_5.5', 'from0_5.5']) { const l = C6[k]?.wrapSash?.liftDeg; if (!(l >= 25 && l <= 50)) bad.push(`${k}: tail lift ${l} deg (band 25-50)`); }
    assert.deepEqual(bad, []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
