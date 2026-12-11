/**
 * M4 w22 (grab lane, item 2): BOTH ELBOWS IN FRONT OF HER HEAD'S PLANE THE WHOLE LANCE DRAW, and no elbow flip. In Node,
 * on the handling bench (handling-bench.mjs, one process a case, its step log): the lance draws at a stand, a walk, a jog,
 * a sprint and crouched, and the bow-to-lance swaps standing and at a jog. Every step melee poses as 'draw':
 *   behind  the head joint's frontal plane (her frame, +z forward) less the elbow's z, m (> 0: the elbow is behind the
 *           plane), graded where the elbow stands at most 0.12 m under its shoulder joint or above it (an arm hanging by
 *           her ribs sits behind the head's plane by build: her shoulder joints are 0.14-0.20 m behind it). Bar: <= 0.
 *   pole    the elbow's turn round the shoulder-wrist line in one step, deg (W11's reading). Bar: <= 25.
 * Reads; the bars are the owner's ("never an arm or hand behind the head") and W11's. Exit code 1 when a bar fails.
 *
 *   node tools/gates/hero-sweep/elbow-plane.mjs [--cases lanceDraw,...] [--log <a handling-bench --log json>] [--json out]
 */
import { spawnSync } from 'child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CASES = (flag('--cases') || 'lanceDraw,lanceDrawWalk,lanceDrawJog,lanceDrawSprint,lanceDrawCrouch,swap12,swap12Jog').split(',');
const BAND = -0.12, BEHIND_BAR = 0, POLE_BAR = 25;

let logs;
if (flag('--log')) logs = JSON.parse(readFileSync(flag('--log'), 'utf8'));
else {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'elbow-plane-')), f = path.join(tmp, 'log.json');
  const r = spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--only', CASES.join(','), '--log', f], { encoding: 'utf8' });
  try { logs = JSON.parse(readFileSync(f, 'utf8')); } catch { console.error(r.stdout.slice(-2000), r.stderr.slice(-2000)); process.exit(2); }
  rmSync(tmp, { recursive: true, force: true });
}
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a), nrm = (a) => { const l = len(a); return a.map((x) => x / l); };
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180 / Math.PI;
const pole = (q, s) => { const sh = q['sh' + s], w = q['wrist' + s], e = q['elbow' + s], ax = nrm(sub(w, sh)), v = sub(e, sh), k = dot(v, ax);
  const o = [v[0] - ax[0] * k, v[1] - ax[1] * k, v[2] - ax[2] * k]; return len(o) >= 0.04 ? nrm(o) : null; };
const out = { cases: {}, pass: true };
for (const c of CASES) {
  const L = logs[c];
  if (!Array.isArray(L) || !L.length || !L[0].headJ) { out.cases[c] = { error: 'no step log with headJ' }; out.pass = false; continue; }
  const R = { L: { behind: -9, at: null, pole: 0, poleAt: null }, R: { behind: -9, at: null, pole: 0, poleAt: null } };
  for (let i = 0; i < L.length; i++) {
    const r = L[i];
    if (r.stance !== 'draw') continue;
    for (const s of ['L', 'R']) {
      const e = r['elbow' + s], sh = r['sh' + s];
      if (e[1] - sh[1] > BAND) { const b = r.headJ[2] - e[2]; if (b > R[s].behind) { R[s].behind = +b.toFixed(3); R[s].at = r.t; } }
      if (i && !r.swing) { const p0 = pole(L[i - 1], s), p1 = pole(r, s); if (p0 && p1) { const a = ang(p0, p1); if (a > R[s].pole) { R[s].pole = +a.toFixed(1); R[s].poleAt = r.t; } } }
    }
  }
  const ok = R.L.behind <= BEHIND_BAR && R.R.behind <= BEHIND_BAR && R.L.pole <= POLE_BAR && R.R.pole <= POLE_BAR;
  out.cases[c] = { ...R, pass: ok };
  if (!ok) out.pass = false;
  const f = (x) => (x.behind === -9 ? '  none' : x.behind.toFixed(3).padStart(6));
  console.log(`${c.padEnd(16)} ${ok ? 'pass' : 'FAIL'}  behind the head plane (m, elbow up): left ${f(R.L)} right ${f(R.R)}   pole a step (deg): left ${R.L.pole.toFixed(1).padStart(5)} right ${R.R.pole.toFixed(1).padStart(5)}`);
}
console.log(`elbow-plane: ${out.pass ? 'PASS' : 'FAIL'} (bars: behind <= ${BEHIND_BAR} m wherever the elbow is within ${-BAND} m under its shoulder or above; pole <= ${POLE_BAR} deg a step)`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exit(out.pass ? 0 : 1);
