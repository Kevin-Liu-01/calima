/**
 * M4 w18 (grab lane): the drawn lance against her face SEEN FROM HER SIDE, in Node. The film (hJog f149-f151, the swap
 * to the lance at a jog; side lens) showed the drawn shaft crossing her jaw: the haft swung its blade from over her right
 * shoulder forward across the front of her face, 0.2-0.4 m out from it, so from either side it lies over her jaw and
 * mouth. The handling bench's face window (`lanceFaceLat`) did not see it: it reads only points within 0.40 m in front of
 * her face and grades their distance to the side.
 *
 * Here every recorded step of a handling case (handling-bench.mjs, its own process, the real animator and melee) while
 * the lance is in a hand: the visible shaft, butt to tip, drawn into her side view (her up and her head's level forward,
 * the skull's centre at 0,0), against the FACE BOX: from the back of her jaw (0.03 m behind the skull's centre) to past
 * her nose (0.16 m in front), from under her chin (the skull's height semi-axis + 0.02 m under its centre) to her brow
 * (0.06 m over it). `sideM`: how far the shaft's side view stays outside that box (m; 0 = touching, < 0 never: a crossing
 * reads as the depth to the nearest box edge, negative). Only steps outside a swing.
 *
 *   node tools/gates/hero-sweep/lance-side.mjs [--cases lanceDraw,swap12Jog,...]
 *
 * Prints one @@RESULT line: { cases: { name: { sideM, at, steps } } }.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
export const SIDE_CASES = ['lanceDraw', 'lanceDrawWalk', 'lanceDrawJog', 'lanceDrawCrouch', 'swap12', 'swap12Jog', 'lanceStowAsk', 'swap21', 'swap21Jog'];
const BENCH = fileURLToPath(new URL('./handling-bench.mjs', import.meta.url));
const DBG = '(() => { const V = an.b.head.bone.position.constructor, c = new V(), f = new V(); const R = an.skull(c, f); return [c.x, c.y, c.z, f.x, f.z, R.y]; })()';
/** the face box in her side view, m off the skull's centre: f along her head's level forward, u up */
export const BOX = { f0: -0.03, f1: 0.16, uUp: 0.06, uDownPad: 0.02 };

/** signed distance from a 2D segment to an axis-aligned box: > 0 outside (gap), < 0 crossing (depth to the nearest edge) */
function segBox(a, b, x0, x1, y0, y1) {
  // sample finely: the box is small and the segment long
  let gap = Infinity, depth = 0;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1);
    if (dx === 0 && dy === 0) depth = Math.max(depth, Math.min(x - x0, x1 - x, y - y0, y1 - y));
    else gap = Math.min(gap, Math.hypot(dx, dy));
  }
  return depth > 0 ? -depth : gap;
}

export function sideOf(L) {
  let best = { sideM: Infinity, at: null }, steps = 0, cross = 0, near = Infinity;
  for (const r of L) {
    if (r.lanceVis !== 'held' || r.swing || !Array.isArray(r.dbg)) continue;
    steps++;
    const [cx, cy, cz, fx, fz, ry] = r.dbg, fl = Math.hypot(fx, fz) || 1, Fx = fx / fl, Fz = fz / fl;
    const pr = (p) => [(p[0] - cx) * Fx + (p[2] - cz) * Fz, p[1] - cy];
    const d = segBox(pr(r.lanceButt), pr(r.lanceTip), BOX.f0, BOX.f1, -(ry + BOX.uDownPad), BOX.uUp);
    if (d < 0) cross++;
    // (in 3D: the shaft's nearest approach to the face's middle, 0.08 m in front of the skull's centre and 0.04 m under it)
    { const q = [cx + Fx * 0.08, cy - 0.04, cz + Fz * 0.08], a = r.lanceButt, b = r.lanceTip, ab = [0, 1, 2].map((i) => b[i] - a[i]);
      const t = Math.max(0, Math.min(1, ab.reduce((s2, x, i) => s2 + x * (q[i] - a[i]), 0) / ab.reduce((s2, x) => s2 + x * x, 0)));
      near = Math.min(near, Math.hypot(...[0, 1, 2].map((i) => a[i] + ab[i] * t - q[i]))); }
    if (d < best.sideM) best = { sideM: +d.toFixed(4), at: +r.t.toFixed(3), owner: r.lanceOwner, stance: r.stance };
  }
  return { ...best, steps, crossSteps: cross, faceNear3d: +near.toFixed(4) };
}

export function runCase(name) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lside-')), f = path.join(dir, 'log.json');
  try {
    const r = spawnSync(process.execPath, [BENCH, '--case', name, '--log-to', f], { encoding: 'utf8', env: { ...process.env, HB_DBG: DBG }, timeout: 300000 });
    let L = null; try { L = JSON.parse(readFileSync(f, 'utf8')); } catch { L = null; }
    if (!L) return { error: (r.stderr || '').slice(-400) };
    return sideOf(L);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cases = flag('--cases') ? flag('--cases').split(',') : SIDE_CASES;
  const out = { box: BOX, cases: {} };
  for (const c of cases) { out.cases[c] = runCase(c); console.log(c.padEnd(16), JSON.stringify(out.cases[c])); }
  console.log(`@@RESULT ${JSON.stringify(out)}`);
}
