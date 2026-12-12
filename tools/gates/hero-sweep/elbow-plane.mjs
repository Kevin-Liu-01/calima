/**
 * M4 w23 (R-M4-90): THE OWNER'S BAR, "never an arm or hand behind the head", measured as the ruling words it, in Node on
 * the handling bench (handling-bench.mjs, one process a case, its step log). Every recorded step of every case is read
 * (not only the lance's 'draw' stance): the draws, the grabs, the stows, the swaps and the bow's draw to the cheek.
 *
 * Her head is the keep-out ellipsoid the rig guards (aimRig `skull()`: the head bone + the rig's `headOff`, semi-axes the
 * rig's `headR`, read off the step log: on Brea (rigs/ubc.js) 0.083 right, 0.096 up, 0.113 forward, the box of her head's
 * skin vertices above the jaw plus 5 mm of skin and wrap; the generic HEAD_R 0.105 / 0.135 / 0.115 is not her head). So
 * "the head's width" below is that ellipsoid's half width, 0.083 m each side on Brea. "Behind her head" is read in three frames, the
 * way a lens on any side of her sees it; a point fails if it fails in any one:
 *   body   her own frame, level (char: +x her left, +z forward): the lens behind her or in front of her;
 *   level  the head's heading, level (its live forward laid flat): a head turned on her shoulders, as turned;
 *   head   the head's own frame (its live right and forward, bowed or tipped as it is; aim-rig/measure.mjs's frame).
 * In a frame, with c the ellipsoid's centre and (lat, fwd) a point's offset from c along the frame's right and forward:
 *   inside the head's width   |lat| < R.x (0.083 on Brea: the head's outline from behind or in front)
 *   at the head's height      above the chin's level (c.y - 0.135, level) and above her shoulder line (the lower shoulder
 *                             joint): what is under her shoulders is behind her back, not her head (crouched and bent
 *                             over, her head comes down to her hips' height)
 * The bar (the ruling's three clauses):
 *   hand     no point of either hand (the wrist, the palm, every finger joint and tip) inside the width, at the head's
 *            height and behind the back of the head (fwd < -R.z sqrt(1 - (lat/R.x)^2): behind the head's outline seen
 *            from above. A hand inside the width but not behind that line is on her cheek or beside her ear, where the
 *            bow's draw anchors it);
 *   forearm  the same for every point of either forearm (11 points, elbow to wrist);
 *   elbow    neither elbow inside the head's width, at the head's height and behind the head's frontal plane (fwd < 0,
 *            through c). (Wave 22's probe read every elbow within 0.12 m under its shoulder, with no width: an elbow by
 *            her ribs, at her back in the lance's wind-up or tucked under her head in its guard, 0.12-0.45 m under her
 *            chin, is behind her shoulders, not behind her head.)
 * A point's depth into the region is the least of its margins, m; > 0 is inside and fails. Each line prints the worst
 * depth over the case (negative: how near it came), the side, the frame and the step. The bow's aim (rmbFromStowed, the
 * steps with the bow raised: aim weight over 0.05) is graded the same and counted apart: the ruling names the draws and
 * grabs, and A16 grades the aim's hand and forearm in the page. Reported, not this bar: W11's elbow pole (the elbow's turn
 * round the shoulder-wrist line in a step, deg; handling-row.mjs grades it as W11).
 * Exit code 1 when the bar fails in any case, the bow's aim included (M4 w23 aim fix round: the ruling binds every draw,
 * and the bow's draw to the cheek is the one the owner named; it used to exit 0 with the bow's aim failing).
 *
 *   node tools/gates/hero-sweep/elbow-plane.mjs [--cases lanceDraw,...|--all] [--aim-pitches -1.15,0,0.4] [--log <a handling-bench --log json>] [--json out]
 */
import { spawnSync } from 'child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
/* the seven lance draws (wave 22's set) and, with --all, every other draw, grab, stow, swap and bow draw on the bench */
const LANCE7 = ['lanceDraw', 'lanceDrawWalk', 'lanceDrawJog', 'lanceDrawSprint', 'lanceDrawCrouch', 'swap12', 'swap12Jog'];
const REST = ['bowUnstow', 'bowUnstowWalk', 'bowUnstowJog', 'bowUnstowCrouch', 'bowStowTimer', 'lanceStowAsk', 'lanceStowTimer',
  'swap21', 'swap21Jog', 'click', 'clickJog', 'clickSprint', 'rmbFromStowed', 'key1MidLanceDraw', 'key2MidBowUnstow',
  'key2MidBowStow', 'key1MidLanceStow'];
const CASES = flag('--cases') ? flag('--cases').split(',') : args.includes('--all') ? [...LANCE7, ...REST] : LANCE7;

let logs;
if (flag('--log')) logs = JSON.parse(readFileSync(flag('--log'), 'utf8'));
else {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'elbow-plane-')), f = path.join(tmp, 'log.json');
  const r = spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--only', CASES.join(','), '--log', f], { encoding: 'utf8' });
  try { logs = JSON.parse(readFileSync(f, 'utf8')); } catch { console.error(r.stdout.slice(-2000), r.stderr.slice(-2000)); process.exit(2); }
  rmSync(tmp, { recursive: true, force: true });
}
/* --aim-pitches p,q,...: the bow's aim (rmbFromStowed) again at each lens pitch (the bench's --pitch: + is the lens above
 * her, the aim down), one process each, as rmbFromStowed@p (aim steps counted apart) */
if (flag('--aim-pitches')) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'elbow-plane-')), procs = [];
  for (const p of flag('--aim-pitches').split(',')) {
    const f = path.join(tmp, `aim${p}.json`);
    spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--case', 'rmbFromStowed', '--pitch', p, '--log-to', f], { stdio: 'ignore' });
    try { logs[`rmbFromStowed@${p}`] = JSON.parse(readFileSync(f, 'utf8')); CASES.push(`rmbFromStowed@${p}`); } catch { /* reported as missing below */ CASES.push(`rmbFromStowed@${p}`); }
    procs.push(p);
  }
  rmSync(tmp, { recursive: true, force: true });
}
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a), nrm = (a) => { const l = len(a); return a.map((x) => x / l); };
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180 / Math.PI;
const pole = (q, s) => { const sh = q['sh' + s], w = q['wrist' + s], e = q['elbow' + s], ax = nrm(sub(w, sh)), v = sub(e, sh), k = dot(v, ax);
  const o = [v[0] - ax[0] * k, v[1] - ax[1] * k, v[2] - ax[2] * k]; return len(o) >= 0.04 ? nrm(o) : null; };

/** the depth of point p into the region behind her head in frame (c, X, F); `floor` the head's height's floor (level y) */
function depth(p, c, X, F, R, floor, elbow) {
  const d = sub(p, c), lat = dot(d, X), fwd = dot(d, F);
  const m = Math.min(R[0] - Math.abs(lat), p[1] - floor);
  if (elbow) return Math.min(m, -fwd);
  return Math.min(m, -fwd - R[2] * Math.sqrt(Math.max(0, 1 - (lat / R[0]) ** 2)));
}
const out = { bar: 'R-M4-90', cases: {}, pass: true };
const AIM = new Set(['rmbFromStowed']); for (const k of Object.keys(logs)) if (/^rmbFromStowed/.test(k)) AIM.add(k);   // (also rmbFromStowed@<pitch>)
for (const c of CASES) {
  const L = logs[c];
  if (!Array.isArray(L) || !L.length || !L[0].skullC) { out.cases[c] = { error: 'no step log with skullC' }; out.pass = false; console.log(`${c.padEnd(17)} ERROR no step log with skullC`); continue; }
  const W = { hand: { m: -9 }, forearm: { m: -9 }, elbow: { m: -9 } }, WA = { hand: { m: -9 }, forearm: { m: -9 }, elbow: { m: -9 } };
  const P = { L: 0, R: 0 };
  let aimSteps = 0;
  for (let i = 0; i < L.length; i++) {
    const r = L[i], C = r.skullC, R = r.skullR, aim = AIM.has(c) && (r.aimW ?? 0) > 0.05;
    if (aim) aimSteps++;
    const floor = Math.max(C[1] - R[1], Math.min(r.shL[1], r.shR[1]));
    const hf = nrm([r.skullF[0], 0, r.skullF[2]]);
    const frames = [['body', [1, 0, 0], [0, 0, 1]], ['level', [hf[2], 0, -hf[0]], hf], ['head', nrm(r.skullX), nrm(r.skullF)]];
    const T = aim ? WA : W;
    for (const s of ['L', 'R']) {
      const e = r['elbow' + s], w = r['wrist' + s];
      const hand = [w, r['palm' + s]].filter(Boolean);
      for (const f of r['fing' + s] || []) hand.push(...f);
      const fore = []; for (let k = 0; k <= 10; k++) fore.push(lerp(e, w, k / 10));
      for (const [fn, X, F] of frames) {
        const put = (part, p, el) => { const m = depth(p, C, X, F, R, floor, el); if (m > T[part].m) T[part] = { m: +m.toFixed(4), side: s, frame: fn, t: r.t, stance: r.stance }; };
        for (const p of hand) put('hand', p, false);
        for (const p of fore) put('forearm', p, false);
        put('elbow', e, true);
      }
      if (i && !r.swing) { const p0 = pole(L[i - 1], s), p1 = pole(r, s); if (p0 && p1) P[s] = Math.max(P[s], ang(p0, p1)); }
    }
  }
  const okW = (X) => X.hand.m <= 0 && X.forearm.m <= 0 && X.elbow.m <= 0;
  const ok = okW(W), okA = okW(WA);
  out.cases[c] = { ...W, aim: aimSteps ? { ...WA, steps: aimSteps, pass: okA } : null, poleL: +P.L.toFixed(1), poleR: +P.R.toFixed(1), pass: ok };
  if (!ok) out.pass = false;
  if (aimSteps && !okA) out.aimPass = false;
  const f = (x) => (x.m === -9 ? '    none' : `${x.m.toFixed(3).padStart(6)} ${x.side} ${x.frame.padEnd(5)} t ${x.t.toFixed(3)}`);
  console.log(`${c.padEnd(17)} ${ok ? 'pass' : 'FAIL'}  depth behind her head (m, > 0 fails): hand ${f(W.hand)} | forearm ${f(W.forearm)} | elbow ${f(W.elbow)}   (W11 pole, reported: L ${P.L.toFixed(1)} R ${P.R.toFixed(1)} deg)`);
  if (aimSteps) console.log(`${'  its bow aim'.padEnd(17)} ${okA ? 'pass' : 'FAIL'}  (${aimSteps} steps, counted apart)         hand ${f(WA.hand)} | forearm ${f(WA.forearm)} | elbow ${f(WA.elbow)}`);
}
if (out.aimPass === undefined) out.aimPass = true;
const n = Object.values(out.cases).filter((x) => x.pass).length;
const nA = Object.values(out.cases).filter((x) => x.aim).length, nAp = Object.values(out.cases).filter((x) => x.aim?.pass).length;
out.drawsGrabsPass = out.pass;
out.pass = out.pass && out.aimPass;
console.log(`elbow-plane (R-M4-90): ${out.pass ? 'PASS' : 'FAIL'} ${n}/${CASES.length} draws and grabs (no hand or forearm point inside the head's width (the rig's head ellipsoid, ${(logs[CASES.find((c) => logs[c]?.[0]?.skullR)]?.[0]?.skullR?.[0] ?? NaN).toFixed(3)} m each side), at its height and behind the back of her head; no elbow inside the width, at its height, behind the head's frontal plane; in her frame, the head's heading or the head's own frame)${nA ? `; the bow's aim ${nAp}/${nA} (counted apart)` : ''}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exit(out.pass ? 0 : 1);
