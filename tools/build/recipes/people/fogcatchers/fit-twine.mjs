/**
 * CALIMA — fit Elder Tavo's wound twine onto his posed hand (people; M4 w16 round 5). Node only, a build-time tool.
 *
 *   node tools/build/recipes/people/fogcatchers/fit-twine.mjs [--iters 8] [--damp 0.7] [--inner 0.0006] [--smooth 10]
 *        [--r 0.0018] [--radial | --centre] [--spread] [--measure]
 *
 * Builds him into a scratch root (a child process; R5_TWINE_LINE hands back the twine's centre line, tavo.mjs handTwine),
 * poses his GLB over the clips he plays (lib/tavo-pose.mjs, the hand tests' own posing) and reads the twine against the
 * posed skin of his right hand. Then moves the line and writes lib/tavo-twine-fit.json, and repeats:
 *   (default)  surface: each cord vertex goes to its nearest centre-line point; the point steps (in the bind frame, damped,
 *              smoothed along the line) so its innermost vertex, in the clip where the skin comes nearest, lies `inner` off
 *   --centre   the same from the centre line alone (`r` + 0.5 mm off the skin)
 *   --radial   the first pass used: per point, metres along its ring's outward line (`wound`)
 * `--measure` only measures. Round 5's table: --radial --iters 4, then the default with --damp 0.7 --inner 0.0006
 * --smooth 10 --iters 8 (cord surface: innermost -1.0 mm, outermost 7.1).
 * (wave 17) The line now starts with the loose end and carries a lift per point (tavo.mjs handTwine `lift`: where a later
 * stretch rides over an earlier one, and the loose end's raised tip); each point's target is its lift further off the skin.
 * Deterministic: same GLB, same table.
 */
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { skinPatch } from './lib/skin-depth.mjs';
import { rig, pose, rollNow, handMatrix, HAND, CLIPS } from './lib/tavo-pose.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../../..');
const FIT = path.join(HERE, 'lib/tavo-twine-fit.json');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const ITERS = arg('--iters', 3), TR = arg('--r', 0.0018), GAP = arg('--gap', 0.0005), MEASURE = process.argv.includes('--measure');
const FR = [0.1, 0.3, 0.5, 0.7, 0.9];

/** Build him into a scratch root in a child process (the fit table is read as he is built); his twine's centre line back. */
function buildOnce() {
  const out = mkdtempSync(path.join(os.tmpdir(), 'calima-twine-fit-'));
  const lineFile = path.join(out, 'twine-line.json');
  execFileSync(process.execPath, [path.join(HERE, 'build.mjs'), '--out', out], { env: { ...process.env, R5_NPC_ONLY: 'tavo', R5_TWINE_LINE: lineFile }, stdio: ['ignore', 'ignore', 'inherit'] });
  return { glb: path.join(out, 'public/models/people/fogcatchers/tavo.glb'), out, line: JSON.parse(readFileSync(lineFile, 'utf8')) };
}

/** Per point of the line: the least and the median signed distance to the posed skin over the clips. */
async function measure(glb, line) {
  const R = await rig(glb, REPO);
  const isHand = (b) => (HAND.test(b) || /^lowerarm/.test(b)) && b.endsWith('_r');
  const pts = line.pts.map((p) => new THREE.Vector3(p[0], p[1] + line.dy, p[2]));
  const end = (line.end || []).map((p) => new THREE.Vector3(p[0], p[1] + line.dy, p[2]));
  const per = pts.map(() => []), perEnd = end.map(() => []), surf = [];
  for (const c of CLIPS) for (const f of FR) {
    const P = pose(R, c, f * R.clipOf('M', c).duration), S = P.Skin_L0;
    const patch = skinPatch(S.pos, S.nrm, S.idx, (i) => isHand(S.dom[i]));
    const M = handMatrix(R, 'hand_r'), roll = rollNow(R);
    const Mi = M.clone().invert();
    pts.forEach((p, i) => {
      const q = p.clone().applyMatrix4(M); const s = patch.signed(q.x, q.y, q.z, 0.06);
      if (!s) { per[i].push({ d: 0.06 }); return; }
      // where the centre would go to lie `want` off this skin, along the line from the skin's nearest point through it,
      // carried back to the bind frame
      const k = new THREE.Vector3(...s.q), dir = q.clone().sub(k).normalize().multiplyScalar(Math.sign(s.d) || 1);
      const to = k.add(dir.multiplyScalar(line.r + GAP)).applyMatrix4(Mi);
      per[i].push({ d: s.d, move: to.sub(p) });
    });
    // (the cord's own surface: each twine vertex of the posed outfit, given to its nearest centre-line point; the point's
    //  move is the one that puts its innermost vertex INNER off the skin, along the skin's line through that vertex)
    const cl = pts.map((p) => p.clone().applyMatrix4(M)), O = P.Outfit_L0;
    for (let v = 0; v < O.n; v++) {
      if (O.dom[v] !== 'hand_r' && !/^dyn_twineEnd/.test(O.dom[v])) continue;
      const x = O.pos[v * 3], y = O.pos[v * 3 + 1], z = O.pos[v * 3 + 2];
      const dr = roll.dist(x, y, z); if (dr < 0.0015) continue;
      const s = patch.signed(x, y, z, 0.05); if (!s || dr < s.d) continue;
      let k = -1, bd = 0.012 ** 2;
      for (let j = 0; j < cl.length; j++) { const d = (cl[j].x - x) ** 2 + (cl[j].y - y) ** 2 + (cl[j].z - z) ** 2; if (d < bd) { bd = d; k = j; } }
      if (k < 0) continue;
      const S0 = surf[k] ||= { min: { d: 1e9 }, max: -1e9, byClip: {} };
      S0.max = Math.max(S0.max, s.d);
      const ck = `${c} ${f}`; S0.byClip[ck] = Math.min(S0.byClip[ck] ?? 1e9, s.d);
      // (wave 17: a point's own lift, where its stretch rides over an earlier one or is the loose end's raised tip, is added
      //  to the target: it lies that much further off the skin)
      const want = INNER + (line.lift?.[k] ?? 0);
      if (s.d - (line.lift?.[k] ?? 0) < S0.min.d - (S0.min.lift ?? 0)) {
        const at = new THREE.Vector3(x, y, z), dir = at.clone().sub(new THREE.Vector3(...s.q)).normalize().multiplyScalar(Math.sign(s.d) || 1);
        S0.min = { d: s.d, lift: line.lift?.[k] ?? 0, move: dir.multiplyScalar(want - s.d).transformDirection(Mi).multiplyScalar(Math.abs(want - s.d)) };
      }
    }
    end.forEach((p, i) => { const q = p.clone().applyMatrix4(M); const s = patch.signed(q.x, q.y, q.z, 0.06); perEnd[i].push({ skin: s ? s.d : 0.06, roll: roll.dist(q.x, q.y, q.z) }); });
  }
  const st = (a) => { const b = [...a].sort((x, y) => x.d - y.d); return { min: b[0].d, med: b[b.length >> 1].d, max: b[b.length - 1].d, move: b[0].move }; };
  return { per: per.map(st), end: perEnd, surf: pts.map((_, i) => surf[i] || null) };
}

const mm = (v) => +(v * 1000).toFixed(1);
let table = existsSync(FIT) ? JSON.parse(readFileSync(FIT, 'utf8')) : {};
if (!MEASURE && !table.wound) table = { r: TR, wound: null };
const DAMP = arg('--damp', 0.7), MODE = process.argv.includes('--radial') ? 'radial' : process.argv.includes('--centre') ? 'move' : 'surface';
const INNER = arg('--inner', 0.0003);
if (!MEASURE) table.r = TR;
for (let it = 0; it <= (MEASURE ? 0 : ITERS); it++) {
  if (!MEASURE) writeFileSync(FIT, JSON.stringify(table));
  const B = buildOnce();
  const m = await measure(B.glb, B.line);
  rmSync(B.out, { recursive: true, force: true });
  const mins = m.per.map((q) => q.min), meds = m.per.map((q) => q.med);
  const sorted = [...meds].sort((a, b) => a - b);
  console.log(`pass ${it}: centre line ${m.per.length} points; least over clips: worst ${mm(Math.min(...mins))} mm, most ${mm(Math.max(...mins))}; median over clips: median ${mm(sorted[sorted.length >> 1])}, most ${mm(Math.max(...meds))} (cord radius ${mm(B.line.r)})`);
  console.log(`  least per point (mm): ${mins.map(mm).join(' ')}`);
  const sv = m.surf.filter(Boolean), all = sv.map((q) => q.min.d);
  if (process.argv.includes('--spread')) console.log(`  inner vertex over clips (least..most, mm): ${m.surf.map((q) => { if (!q) return '-'; const v = Object.values(q.byClip); return `${mm(Math.min(...v))}..${mm(Math.max(...v))}`; }).join(' ')}`);
  console.log(`  cord surface: innermost ${mm(Math.min(...all))} mm, outermost ${mm(Math.max(...sv.map((q) => q.max)))}; per point inner/outer: ${m.surf.map((q) => (q ? `${mm(q.min.d)}/${mm(q.max)}` : '-')).join(' ')}`);
  console.log(`  end (skin/roll, least over clips, mm): ${m.end.map((e) => `${mm(Math.min(...e.map((q) => q.skin)))}/${mm(Math.min(...e.map((q) => q.roll)))}`).join('  ')}`);
  if (MEASURE || it === ITERS) break;
  const want = B.line.r + GAP;
  const liftOf = (i) => B.line.lift?.[i] ?? 0;
  if (MODE === 'surface') {
    // (each point moved so its cord's innermost vertex, in the clip where the skin comes nearest, lies INNER off the skin)
    const old = table.move || mins.map(() => [0, 0, 0]);
    let s = m.surf.map((q, i) => [0, 1, 2].map((c) => old[i][c] + DAMP * (q ? q.min.move.getComponent(c) : 0)));
    const SM = arg('--smooth', 8);
    s = s.map((v, i) => [0, 1, 2].map((c) => (s[Math.max(0, i - 1)][c] + SM * v[c] + s[Math.min(s.length - 1, i + 1)][c]) / (SM + 2)));
    table.move = s.map((v) => v.map((x) => +x.toFixed(5)));
    continue;
  }
  if (MODE === 'move') {
    // (each point toward where its tightest clip's skin wants it, in 3D, damped and smoothed along the line)
    const old = table.move || mins.map(() => [0, 0, 0]);
    let s = m.per.map((q, i) => [0, 1, 2].map((c) => old[i][c] + DAMP * (q.move ? q.move.getComponent(c) : 0)));
    const SM = arg('--smooth', 2);
    s = s.map((v, i) => [0, 1, 2].map((c) => (s[Math.max(0, i - 1)][c] + SM * v[c] + s[Math.min(s.length - 1, i + 1)][c]) / (SM + 2)));
    table.move = s.map((v) => v.map((x) => +x.toFixed(5)));
    continue;
  }
  const old = table.wound || mins.map(() => 0);
  const step = mins.map((d, i) => old[i] + (want + liftOf(i) - d));
  // smoothed along the line (1-2-1, twice) so the cord does not kink where the flesh under it does
  let s = step;
  for (let k = 0; k < 2; k++) s = s.map((v, i) => (s[Math.max(0, i - 1)] + 2 * v + s[Math.min(s.length - 1, i + 1)]) / 4);
  table.wound = s.map((v) => +v.toFixed(5));
}
if (!MEASURE) console.log(`wrote ${path.relative(REPO, FIT)}`);
