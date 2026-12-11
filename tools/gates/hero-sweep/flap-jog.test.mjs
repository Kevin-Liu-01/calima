// (M4 w19, hero-anim cloth tuning) The back panel hangs and swings like heavy cloth at a jog and a sprint, it does not
// stand out like a board. Filmed at a5aa95e1 and 0f8a7252 (hClickJogBack, F16: the trade wind 6.87 m/s from her right):
// the back panel stood out back and to her left. flap-jog.mjs stages the film's clip in Node (the real animator, rig and
// grid cloth) and reads the back panel's outer columns from 0.5 s on, in her own frame.
// Bars, the back panel (panelB), from 0.5 s to the clip's end:
//   off plumb on the mean <= 35 deg at a jog, <= 45 at a sprint (the cloth bench's C8 band at a sprint is 15-45), and
//   never past 52 deg at a jog or 58 at a sprint (a board stands out 67-76); in still air its sideways lean <= 8 deg
//   and in every case it still swings: the edge's angle spreads >= 2 deg over the frames and the hem moves against its
//   belt at >= 0.3 m/s RMS (a heavy panel, not a board and not a dead weight).
// Fails at 1a403b91 (and 0f8a7252): F16 jog 43.5 deg off plumb on the mean, 67 at worst; still-air jog 38.9; F16
// sprint 51.2, 75.8 at worst.
// Not graded: the sideways lean in F16's 6.87 m/s side wind. It is 18-19 deg at a jog (20.8 before) and the edge's hem
// still stands 0.18 m out past its pin (0.17 before): the drag that holds it in also lets the front-left panel past her
// knee (C8), and lower back-panel drag trips the stowed kit's clearance rows (kitClear.js, the stow lane's).
// Browser-free: node --test tools/gates/hero-sweep/flap-jog.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROBE = fileURLToPath(new URL('./flap-jog.mjs', import.meta.url));
const run = (a) => {
  const r = spawnSync(process.execPath, [PROBE, ...a], { encoding: 'utf8', timeout: 300000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@RESULT '));
  assert.ok(line, `flap-jog.mjs ${a.join(' ')} printed no result: ${(r.stderr || '').slice(-400)}`);
  return JSON.parse(line.slice(9)).panels.panelB;
};
const CASES = [
  { name: 'jog, F16 wind', a: ['--clip', 'jog'], plumb: 35, worst: 52 },
  { name: 'jog, still air', a: ['--clip', 'jog', '--wind', '0,0'], plumb: 35, worst: 52, side: 8 },
  { name: 'sprint, F16 wind', a: ['--clip', 'sprint'], plumb: 45, worst: 58 },
];
for (const c of CASES) {
  test(`the back panel hangs and swings: ${c.name}`, { timeout: 600000 }, () => {
    const b = run(c.a), bad = [];
    const seen = `off plumb ${b.plumbMean} deg (spread ${b.plumbSd}, worst ${b.plumbMax}), sideways ${b.sideMean} deg, hem ${b.swingV} m/s`;
    if (!(b.plumbMean <= c.plumb)) bad.push(`off plumb ${b.plumbMean} deg on the mean (bar ${c.plumb})`);
    if (!(b.plumbMax <= c.worst)) bad.push(`off plumb ${b.plumbMax} deg at worst (bar ${c.worst}): it stands out like a board`);
    if (c.side !== undefined && !(b.sideMean <= c.side)) bad.push(`out sideways ${b.sideMean} deg on the mean (bar ${c.side})`);
    if (!(b.plumbSd >= 2)) bad.push(`its angle spreads only ${b.plumbSd} deg (bar 2): it does not swing`);
    if (!(b.swingV >= 0.3)) bad.push(`its hem moves at ${b.swingV} m/s (bar 0.3): it does not swing`);
    assert.deepEqual(bad, [], seen);
  });
}
