/**
 * M4 wave 0 (debt D2): RUNG 4 ON HER, in Node (no browser). The game's animator and hero rig on Brea dressed in the Veil
 * (armor-pan-4.glb bound over the Starter by src/hero/outfit.js, as the game binds it), stepped at 60 Hz through the
 * sweep's clips (idle, run, sprint, crouch, roll, mantle, climb, slide, jump, sit, the lance and the bow drawn and stowed,
 * a full bow draw held) and the Survey Kite's open, glide and fold on the flight law.
 *
 *   node tools/gates/rung4/row.mjs [--rung 1..4] [--only idle,run,...] [--json out.json] [--chain] [--jobs N]
 *
 * M4 w18 (R-M4-66): EACH CLIP IS GRADED ALONE. A full run starts one Node process per clip (`--only <clip> --child`, at
 * most --jobs at a time, default 4), each on a fresh bench, and grades the merged clips; the parent reads only C2. Before,
 * the clips ran one after another on one bench with `reset` between them, and what `reset` does not put back went on into
 * the next clip: the cloth's stowed-bow capsule (on only after the first bow draw: unstowBow, then every clip after it),
 * the cloth's and the kit's low-passes, the gait. At 90887dfa the bars row read 11 steps in the jump in the full run and 0
 * with --only jump. `--chain` runs them on one bench as before (to compare).
 *
 * M4 w0c: --rung reads the stow and kite rows on every rung (rung 1 the Starter alone, read against its own pieces; 2-4
 * the rung's own pieces over it). Only what is drawn this step is read (rung 2's hat sits on her head or on her back), and
 * nothing that rides her arms (a hand holds the roll; an arm through the kit is the clips' rows). The other rows are rung
 * 4's and are graded only there: on rungs 1-3 each carries `graded: false` and the last line names them "not graded". `stow.byPiece` gives each piece's nearest approach. R4STOWDBG=1 prints each contact.
 *
 * ROWS (each a plain question)
 *   head      do her hands and forearms ever go into the hood, the veil or the goggles? (any vertex nearer a hand's
 *             axis than 0.035 m, or a forearm's than 0.038 m, by more than 1 cm AND 8 mm deeper than into her own bare
 *             face skin on the same step: a bad step). 0 bad steps
 *   draw      through a full draw, how far is the draw hand (and its forearm) from the hood, the veil and the goggles,
 *             beside how far from her own face skin? Bar: no nearer than the face less the veil's 6 mm (the owner's bar:
 *             the draw hand at the cheek OUTSIDE the wrap and anything over it)
 *   skirtHands  how often do her hands go more than 1 cm into a coat skirt, beside how often they go as deep into the
 *             Starter's own sash panels, tails and pouches (things that already hang at her sides) on the same steps
 *   hair      does the hair's tail (dyn_hairKnotTail) ever poke out through the hood? (a tail vertex outside the hood's
 *             shell by more than 5 mm where the hood covers that direction). 0 steps
 *   stow      (M4 w17, R-M4-61) does the stowed kit (lance, bow, quiver) ever pass INTO her clothes or her body? Signed
 *             surface distance on real surfaces (stow-pen.mjs: the kit's triangles against her drawn triangles, crossing =
 *             inside): >= 0.5 mm on every step. It may touch; it may not go in. (Was: nearest two vertices >= 4 mm; that
 *             vertex gap is still printed, stowVertexGap, not graded.) R4PENDBG=1 prints each step under the bar
 *   kite      the furled kite roll (0.05 m round) against the hood, the coat and the skirts in the open and the fold:
 *             the roll's axis no nearer a vertex than 0.045 m; beside it, how near the roll comes to the Starter's own pieces
 *   bars      the owner's: 0 steps with a wrist behind the head plane above the shoulders or over the head
 *   C1        the skirts in her legs: frames (every step) with a skirt vertex under her leg's skin by more than 3 mm, beside the
 *             Starter's own front panels on the same read
 *   C1panels  the Starter's sash panels and tails INSIDE a skirt (cloth through cloth): frames with a panel vertex within
 *             4 cm of a skirt and more than 5 mm on its inner side. 0 frames
 *   C2        standing, the skirts' hem moves only as the thighs it rides do: 0.05 m/s or less on average after 2 s
 *   C3        the skirts' edges: no edge stretched over 1.46 times its length in any clip
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
/* (M4 w21 fix round, cloth lane) READ-ONLY clips: never in a full run, only when named with --only (then they count in
 *  the rows of that run like any clip). walkBack: the gWalkBack film's takes (hero-sweep clips-handling.mjs) at a walk
 *  (1.5 m/s) on F15's heading: the lance drawn at 0.5 s and holstered at 1.8 s, the bow out at 2.8 s and stowed at 4.0 s,
 *  to 4.9 s; R4WALKWIND=deg,mps (round her from her front, + from her right) holds a wind, default still air. The rows
 *  have no walk of their own: this reads the stow row where the back panel lies under the stowed lance in that film */
const READ_CLIPS = {
  walkBack: (R2, S2) => {
    const p = R2.player, an2 = R2.an, W = (process.env.R4WALKWIND || '0,0').split(',').map(Number);
    p.heading = -2.3562;
    let held = null;
    for (let f = 1; f <= 294; f++) {
      if (f === 30) { R2.melee.drawLance(30); held = 'lance'; }
      if (f === 108) { R2.melee.holsterLance(); held = null; }
      if (f === 168) { R2.combat.weaponDrawn = 'bow'; held = 'bow'; }
      if (f === 240) { R2.combat.weaponDrawn = false; held = null; }
      const h = p.heading, d = W[0] * Math.PI / 180;
      an2.wind.x = -(Math.cos(d) * Math.sin(h) - Math.sin(d) * Math.cos(h)) * W[1]; an2.wind.z = -(Math.cos(d) * Math.cos(h) + Math.sin(d) * Math.sin(h)) * W[1];
      p.velocity.set(Math.sin(h) * 1.5, 0, Math.cos(h) * 1.5); p.moveSpeed = 1.5;
      step(R2); S2(held);
    }
    an2.wind.x = 0; an2.wind.z = 0;
  },
};
const ALL_CLIPS = ['idle', 'run', 'sprint', 'crouch', 'roll', 'mantle', 'climb', 'slide', 'jump', 'sit', 'unstowLance', 'stowLance', 'unstowBow', 'stowBow', 'alidade', 'draw', 'kite'];
/* (M4 w21, R-M4-77) --three: the rung read THREE times, each a whole run (one clip per process), under three named step
 *  clocks, and graded on the MEDIAN worst stow depth and the MEDIAN number of crossing steps (the single worst value swings
 *  1-3 cm with small kit changes). The runs:
 *    fixed   every step 1/60 s (the row as before)
 *    jit1    --jitter 0.5 --jitter-seed 1 (bench.mjs: each step 1/60 s times a factor in [0.5, 1], every 23rd a half step,
 *            as main.js's smooth step splits a long frame on the page)
 *    jit2    the same with --jitter-seed 2
 *  Prints each run's stow worst (piece, clip), crossing steps and per-piece worst, rung 4's C1 and skirtHands, then the
 *  medians. --json gets { runs: {fixed, jit1, jit2}, median: { stow, crossingSteps } }. Compare two commits read the same
 *  way: a commit is no worse when its median depth is at least as shallow and its median count no larger */
const THREE_RUNS = [['fixed', []], ['jit1', ['--jitter', '0.5', '--jitter-seed', '1']], ['jit2', ['--jitter', '0.5', '--jitter-seed', '2']]];
/* (M4 w25, R-M4-104) --nine: the three-run median was noise-dominated (one rung ranged -51 to -142 mm at one commit). The
 *  rung read NINE times, each a whole run (one clip per process) under --jitter 0.5 with --jitter-seed 1..9 (the SAME nine
 *  seeds at every commit; no fixed run), graded on the MEDIAN (the 5th of 9) worst stow depth and the MEDIAN crossing
 *  steps, against a5aa95e1 read with this same tool. --runs-jobs N runs N of the nine at once (each with its own --jobs;
 *  default 1). Also prints each piece's median worst and, per run, the worst clip. --json as --three */
const NINE_RUNS = Array.from({ length: 9 }, (_, i) => [`s${i + 1}`, ['--jitter', '0.5', '--jitter-seed', String(i + 1)]]);
const MULTI = args.includes('--nine') ? NINE_RUNS : args.includes('--three') ? THREE_RUNS : null;
if (MULTI && !args.includes('--child')) {
  const { mkdtempSync, readFileSync, rmSync, writeFileSync: wf } = await import('node:fs');
  const os = await import('node:os'), pth = await import('node:path');
  const self = (await import('node:url')).fileURLToPath(import.meta.url);
  const tmp = mkdtempSync(pth.join(os.tmpdir(), 'rung4-three-'));
  const keep = []; for (let i = 0; i < args.length; i++) { if (args[i] === '--three' || args[i] === '--nine') continue; if (['--json', '--jitter', '--jitter-seed', '--runs-jobs'].includes(args[i])) { i++; continue; } keep.push(args[i]); }
  const runs = {};
  const { spawn: spawnA } = await import('node:child_process');
  const runOne = (name, extra, jf) => new Promise((res) => { const ch = spawnA(process.execPath, [self, ...keep, ...extra, '--json', jf], { stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
    let out = ''; ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { out += d; }); ch.on('close', (status) => res({ status, out })); });
  const rj = Math.max(1, +(flag('--runs-jobs') ?? 1)), q = MULTI.slice(), done = {};
  try {
    await Promise.all(Array.from({ length: Math.min(rj, q.length) }, async () => { while (q.length) { const [name, extra] = q.shift(); const jf = pth.join(tmp, `${name}.json`); done[name] = { ...(await runOne(name, extra, jf)), jf }; } }));
    for (const [name] of MULTI) {
      const { status, out, jf } = done[name];
      if (status !== 0) { console.error(out.slice(-3000)); throw new Error(`rung4-row ${args.includes('--nine') ? '--nine' : '--three'}: run ${name} exited ${status}`); }
      const o = JSON.parse(readFileSync(jf, 'utf8')), s = o.rows.stow;
      const worstClip = Object.entries(o.clips).reduce((b, [k, x]) => ((x.stow ?? 9) < (b[1] ?? 9) ? [k, x.stow] : b), [null, 9])[0];
      runs[name] = { stow: s.min, at: s.at, clip: worstClip, crossingSteps: s.crossingSteps, byPiece: s.byPiece, pass: o.pass,
        C1: o.rows.C1 && { frames: o.rows.C1.skirtFrames, deepest: o.rows.C1.skirtDeepest, pass: o.rows.C1.pass },
        skirtHands: o.rows.skirtHands && { skirt: o.rows.skirtHands.skirtSteps, starter: o.rows.skirtHands.starterSideSteps, pass: o.rows.skirtHands.pass },
        // (M4 w21 fix round: the cloth judge could not confirm C2 from this record; C2, C3 and each row's verdict kept)
        C2: o.rows.C2 && { meanMS: o.rows.C2.meanMS, maxMS: o.rows.C2.maxMS, pass: o.rows.C2.pass },
        C3: o.rows.C3 && { max: o.rows.C3.max, over: o.rows.C3.over, pass: o.rows.C3.pass },
        rows: Object.fromEntries(Object.entries(o.rows).map(([k, x]) => [k, { pass: x.pass, graded: x.graded }])),
        clips: Object.fromEntries(Object.entries(o.clips).map(([k, x]) => [k, { stow: x.stow, cross: x.stowCrossSteps, shaftLeg: x.shaftLeg ?? null, shaftLegAt: x.shaftLegAt ?? null }])),
        // (M4 w22: the shaft at her calves, the least over the clips, and where)
        shaftLeg: Object.entries(o.clips).reduce((b2, [k, x]) => (x.shaftLeg != null && x.shaftLeg < b2.min ? { min: x.shaftLeg, at: `${k}, ${x.shaftLegAt}` } : b2), { min: Infinity, at: null }) };
      console.log(`run ${name.padEnd(5)} stow ${(s.min * 1000).toFixed(1)} mm (${worstClip}, ${s.at}), ${s.crossingSteps} crossing steps; by piece ${Object.entries(s.byPiece).map(([k, v]) => `${k} ${(v * 1000).toFixed(1)}`).join(', ')}; shaft at calves ${(runs[name].shaftLeg.min * 1000).toFixed(1)} mm (${runs[name].shaftLeg.at})` +
        (args.includes('--rung') && flag('--rung') !== '4' ? '' : `; C1 ${o.rows.C1.skirtFrames} frames ${(o.rows.C1.skirtDeepest * 1000).toFixed(1)} mm; skirtHands ${o.rows.skirtHands.skirtSteps}/${o.rows.skirtHands.starterSideSteps}; C2 mean ${o.rows.C2.meanMS} m/s ${o.rows.C2.pass ? 'pass' : 'FAIL'}; C3 ${o.rows.C3.max}`));
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  const med = (a) => a.slice().sort((x, y) => x - y)[(a.length - 1) >> 1];
  const median = { stow: med(Object.values(runs).map((x) => x.stow)), crossingSteps: med(Object.values(runs).map((x) => x.crossingSteps)) };
  // (each piece's median worst over the runs: which piece sets the depth)
  median.byPiece = {}; for (const k of new Set(Object.values(runs).flatMap((x) => Object.keys(x.byPiece || {})))) median.byPiece[k] = med(Object.values(runs).map((x) => x.byPiece?.[k] ?? 9));
  console.log(`rung ${flag('--rung') ?? 4} ${MULTI.length === 9 ? 'nine' : 'three'} runs: median stow ${(median.stow * 1000).toFixed(1)} mm, median crossing steps ${median.crossingSteps}; by piece ${Object.entries(median.byPiece).map(([k, v]) => `${k} ${(v * 1000).toFixed(1)}`).join(', ')}`);
  // (rung 4, read only, not a verdict: C1's and skirtHands' medians the same way, skirtHands as its margin, skirt less starter)
  if ((flag('--rung') ?? '4') === '4' && Object.values(runs).every((x) => x.C1 && x.skirtHands)) {
    median.C1 = { frames: med(Object.values(runs).map((x) => x.C1.frames)), deepest: med(Object.values(runs).map((x) => x.C1.deepest)) };
    median.skirtHandsMargin = med(Object.values(runs).map((x) => x.skirtHands.skirt - x.skirtHands.starter));
    console.log(`  (read only) median C1 ${median.C1.frames} frames ${(median.C1.deepest * 1000).toFixed(1)} mm; median skirtHands skirt less starter ${median.skirtHandsMargin}`);
  }
  if (flag('--json')) wf(flag('--json'), JSON.stringify({ rung: +(flag('--rung') ?? 4), runs, median }, null, 1));
  process.exit(0);
}
const CHILD = args.includes('--child');
/* (M4 w18, R-M4-66) the parent of a full run: each clip in its own process, on a fresh bench (see the header) */
const ALONE = !CHILD && !args.includes('--chain');
const aloneClips = ALONE ? await (async () => {
  const { spawn } = await import('node:child_process');
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const os = await import('node:os');
  const self = (await import('node:url')).fileURLToPath(import.meta.url);
  const want = flag('--only') ? flag('--only').split(',') : ALL_CLIPS, jobs = Math.max(1, +(flag('--jobs') ?? 4));
  const tmp = mkdtempSync((await import('node:path')).join(os.tmpdir(), 'rung4-row-'));
  const keep = [];
  for (let i = 0; i < args.length; i++) { if (['--only', '--json', '--jobs'].includes(args[i])) { i++; continue; } keep.push(args[i]); }
  const got = {}, logs = {};
  const one = (name) => new Promise((res, rej) => {
    const jf = `${tmp}/${name}.json`;
    const ch = spawn(process.execPath, [self, ...keep, '--only', name, '--json', jf, '--child'], { stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
    let o = ''; ch.stdout.on('data', (d) => { o += d; }); ch.stderr.on('data', (d) => { o += d; });
    ch.on('close', (code) => { logs[name] = o; if (code !== 0) return rej(new Error(`rung4-row: clip ${name} exited ${code}\n${o.slice(-2000)}`)); try { got[name] = JSON.parse(readFileSync(jf, 'utf8')).clips[name]; res(); } catch (e) { rej(e); } });
  });
  const queue = want.slice(), run = async () => { while (queue.length) await one(queue.shift()); };
  try { await Promise.all(Array.from({ length: Math.min(jobs, want.length) }, run)); } finally { rmSync(tmp, { recursive: true, force: true }); }
  // (each child's own lines that are not the clip's summary: R4PENDBG and the other probes print there)
  for (const name of want) for (const line of (logs[name] || '').split('\n')) if (/^(PEN|STOW|HEADHIT|HEADBAD|DRAWHIT|HANDSK|HAIR|LEG|COATKIT|CAP)/.test(line)) console.log(line);
  return want.map((name) => [name, got[name]]);
})() : null;
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const { createFlightBody, openAt, stepFlight } = await import('../../../src/game/kite/flight.js');
const { buildSurveyKite } = await import('../../../src/entities/anim/kite/surveyKite.js');
const { flatWorld } = await import('../kite/world.mjs');
const { buildSweep } = await import('../hero-sweep/measure.mjs');
const { HOOD } = await import('../../build/recipes/armor/pan-4.mjs');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;

// (--rung 1..4: the stow and kite rows on every rung. Rung 1 is the Starter worn alone, read against its own drawn pieces;
//  rungs 2-4 are armor-pan-<n>.glb fitted over it, read against the rung's own pieces as rung 4 always was. The other rows
//  are rung 4's: on rungs 1-3 they are printed but not graded)
const RUNG = +(flag('--rung') ?? 4);
// (R4FIT='{"bow":{"lo":[0,0,-0.01],"hi":[0,0,0]}}': a probe of where the stowed pieces sit, src/hero/stowkit.js STOW_FIT)
// (R4NOSHELL=1: a probe, the kit without its keep-out of her rigid trunk clothes, src/hero/kitShell.js)
if (process.env.R4SHELL) { const { SHELL } = await import('../../../src/hero/kitShell.js'); const o = JSON.parse(process.env.R4SHELL); for (const k in o) SHELL[k] = o[k]; }
if (process.env.R4NOSHELL) { const { KitClear } = await import('../../../src/hero/kitClear.js'); KitClear.shell = false; }
// (R4LEAN='{"dF":0.1}': a probe, the stowed lance's lean off her belt, src/hero/carry.js STOW_LEAN)
if (process.env.R4LEAN) { const { STOW_LEAN } = await import('../../../src/hero/carry.js'); Object.assign(STOW_LEAN, JSON.parse(process.env.R4LEAN)); }
// (R4KC='{"SEAT_MAX":0}': a probe, kitClear's constants, src/hero/kitClear.js KIT_CLEAR)
if (process.env.R4KC) { const { KIT_CLEAR } = await import('../../../src/hero/kitClear.js'); Object.assign(KIT_CLEAR, JSON.parse(process.env.R4KC)); }
// (R4NOSTAVE=1: a probe, the back panel without the stowed stave's capsules, src/entities/anim/cloth/rig.js PANEL_STAVE)
// (R4STAVE='{"panels":["dyn_panelB"],"slots":["stowStave1","stowStave2"]}': a probe, panels that meet the stowed stave)
if (process.env.R4STAVE) { const M = await import('../../../src/entities/anim/cloth/rig.js'), o = JSON.parse(process.env.R4STAVE); M.PANEL_STAVE.push(...o.panels); if (o.slots) M.PANEL_STAVE_SLOTS.splice(0, Infinity, ...o.slots); }
if (process.env.R4NOSTAVE) { const { PANEL_STAVE } = await import('../../../src/entities/anim/cloth/rig.js'); PANEL_STAVE.length = 0; }
// (R4ROLL='{"0.36":{"kneeR":130}}': a probe, the roll's keyed poses, src/entities/anim/shoulderRoll.js ROLL_POSES)
if (process.env.R4ROLL) { const SR = await import('../../../src/entities/anim/shoulderRoll.js'), o = JSON.parse(process.env.R4ROLL); for (const k in o) Object.assign(SR.ROLL_POSES[k], o[k]); SR.buildRoll(); }
// (R4ROLL2='{"landR":[-0.1,-0.05]}': a probe, the roll's feet, src/entities/anim/shoulderRoll.js ROLL2)
if (process.env.R4ROLL2) { const SR = await import('../../../src/entities/anim/shoulderRoll.js'); Object.assign(SR.ROLL2, JSON.parse(process.env.R4ROLL2)); }
if (process.env.R4FIT) { const { STOW_FIT } = await import('../../../src/hero/stowkit.js'); Object.assign(STOW_FIT, JSON.parse(process.env.R4FIT)); }
// (R4NOKITHOLD=1: a probe, the coat's back panels without their hold off the stowed kit, src/hero/coatSwing.js COAT_KIT)
if (process.env.R4NOKITHOLD) { const { COAT_KIT } = await import('../../../src/hero/coatSwing.js'); COAT_KIT.KIT_ITER = 0; }
// (R4COATSW='{"DAMP":13}': a probe, the coat's swing constants, src/hero/coatSwing.js COAT_SWING)
if (process.env.R4COATSW) { const { COAT_SWING } = await import('../../../src/hero/coatSwing.js'); Object.assign(COAT_SWING, JSON.parse(process.env.R4COATSW)); }
// (M4 w23 cloth lane: R4COAT='{"COAT_KIT":{"SKIP":0},"COAT_SIDE":{...}}': a probe, any of coatSwing.js's exported tables)
if (process.env.R4COAT) { const CS = await import('../../../src/hero/coatSwing.js'), o = JSON.parse(process.env.R4COAT); for (const k in o) Object.assign(CS[k], o[k]); }
if (process.env.R4COATDBG) { const { CoatSwing } = await import('../../../src/hero/coatSwing.js'); CoatSwing.debug = (...a) => console.log('COATKIT', ...a); }
// (the least distance between segments a-b and c-d, sampled at 33 points along a-b, each to c-d exactly)
const segSegD = (a, b, c, d) => { const dx = d.x - c.x, dy = d.y - c.y, dz = d.z - c.z, l2 = Math.max(1e-12, dx * dx + dy * dy + dz * dz); let m = Infinity;
  for (let i = 0; i <= 32; i++) { const t0 = i / 32, px = a.x + (b.x - a.x) * t0, py = a.y + (b.y - a.y) * t0, pz = a.z + (b.z - a.z) * t0, t = Math.max(0, Math.min(1, ((px - c.x) * dx + (py - c.y) * dy + (pz - c.z) * dz) / l2)); m = Math.min(m, Math.hypot(px - c.x - dx * t, py - c.y - dy * t, pz - c.z - dz * t)); }
  return m; };
// (R4CAPDBG's reads: the cloth rig and the prop capsules)
const { peekClothRig: capRig } = await import('../../../src/entities/anim/cloth/rig.js');
const { propCaps: capPC } = await import('../../../src/entities/anim/cloth/propCaps.js');
const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A4 = await loadDressed({ outfitFile: flag('--file') ?? path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
}
// (M4 w19, R-M4-72) the kit's shell (src/hero/kitShell.js) is built a few triangles a frame on the page, whole some 5 s
//  after an outfit goes on; here it is built whole before the clips (as it stands on a page after those seconds)
{ for (let i = 0; i < 3; i++) step(R); const sh = R.hero.kit?.clear?.shell; if (sh) sh.prebuild(R.hero.outfit?.row ?? null); }
if (process.env.R4PAD) R.model.userData.clothPad = +process.env.R4PAD;   // (a probe: the cloth's thigh pad, m)
R.M = buildSweep(R, THREE);
const { an, model } = R, b = an.b;
// the aim point, as the page's combat sets it every frame and the aim test (tools/gates/aim-rig/bench.mjs step) sets it:
// the lens ray from behind her (pivot 1.45 m, 1.06 crouched; boom 1.75 m aiming, 2.8 m not) to flat ground or 40 m out.
// (without it the stand-in's aim point sits at her feet and the draw arm aims down there)
{ const upd = an.update.bind(an), piv = new V3(), dir = new V3(), fw = new V3();
  an.update = (dt, t) => {
    const p = R.player, cam = R.camera, c = R.combat; if (!c.aimPoint) c.aimPoint = new V3();
    piv.set(p.position.x, p.position.y + (p.crouching ? 1.06 : 1.45), p.position.z);
    const pb = Math.min(p.camPitch, 1.4); dir.set(Math.sin(p.camYaw) * Math.cos(pb), Math.sin(pb), Math.cos(p.camYaw) * Math.cos(pb));
    cam.position.copy(piv).addScaledVector(dir, p.aiming ? 1.75 : 2.8); cam.lookAt(piv); cam.updateMatrixWorld(true);
    cam.getWorldDirection(fw); let d = 40; if (fw.y < -1e-3) d = Math.min(d, -cam.position.y / fw.y);
    c.aimPoint.copy(cam.position).addScaledVector(fw, d);
    return upd(dt, t);
  }; }

/* ---- the rung's own mesh, its vertices by piece */
let own = null, kit = null, skin = null, starter = null, hair = null;
model.traverse((o) => {
  if (!o.isSkinnedMesh) return;
  const hp = o.userData?.heroPart || '';
  if (hp === 'outfit:armorPan4') own = o; else if (/^outfit:/.test(hp) && o.name !== 'Caster' && !starter) starter = o;
  else if (hp === 'stowkit') kit = o;
  if (o.geometry.getAttribute('_hidemask')) skin = o;
  if (!hair && o.skeleton?.bones.some((x) => /^dyn_hairKnotTail/.test(x.name)) && /hair|wrap/i.test(o.name + hp)) hair = o;
});
if (RUNG === 1) own = starter;
if (!own || !kit || !skin || !starter) throw new Error(`rung4-row: own ${!!own} kit ${!!kit} skin ${!!skin} starter ${!!starter}`);
const bn = own.skeleton.bones.map((x) => x.name), pos = own.geometry.attributes.position, si = own.geometry.attributes.skinIndex, sw = own.geometry.attributes.skinWeight;
const weightOf = (i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(bn[si.getComponent(i, k)] || '')) w += sw.getComponent(i, k); return w; };
// the file's positions are quantised: the bind place in metres is read back off two joints (pelvis 0.932 m, head 1.550 m)
const bindOf = (n) => new V3().setFromMatrixPosition(own.skeleton.boneInverses[bn.indexOf(n)].clone().invert());
const qP = bindOf('pelvis'), qH = bindOf('Head'), QS = (1.55 - 0.932) / (qH.y - qP.y), QO = new V3(0, 0.932, -0.046).addScaledVector(qP, -QS);
const bindP = Array.from({ length: pos.count }, (_, i) => new V3().fromBufferAttribute(pos, i).multiplyScalar(QS).add(QO));
const P = { head: [], skirt: [], coat: [] };
// (only vertices a triangle uses: a cut-away piece of a sheet, the hood's split or its slit, leaves its vertices in the file)
const used = new Uint8Array(pos.count); { const ix = own.geometry.index; for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1; }
for (let i = 0; i < pos.count; i++) {
  if (!used[i]) continue;
  const y = bindP[i].y, wT = weightOf(i, /^(thigh_|coat_)/), wH = weightOf(i, /^Head$/);
  // (what rides her arms (bands, wraps, gloves, bracers: the Starter's, on rung 1) is not read: a hand holds the kite's roll
  //  and takes the lance and the bow, and where an arm swings through the stowed kit is the hands' and clips' rows)
  if (weightOf(i, /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/) > 0.5) continue;
  if (wH > 0.2 && y > 1.45) P.head.push(i);
  else if (wT > 0.05 && y < 1.04) P.skirt.push(i);
  else P.coat.push(i);
}
// the skirts' edges (C3)
const idx = own.geometry.index, inSk = new Set(P.skirt), edges = [], seen = new Set();
for (let t = 0; t < idx.count; t += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) {
  const i = idx.getX(t + a), j = idx.getX(t + c);
  if (!inSk.has(i) || !inSk.has(j)) continue;
  const k = i < j ? `${i}_${j}` : `${j}_${i}`; if (seen.has(k)) continue; seen.add(k);
  const L = new V3().fromBufferAttribute(pos, i).distanceTo(new V3().fromBufferAttribute(pos, j));
  if (L > 0.012) edges.push([i, j, L]);
}
// the skirts' rims: vertices on (or one step from) an edge used by one triangle only, welded by place. A panel point whose
// nearest skirt point is on the rim is beside the skirt's edge, not under it (C1panels reads only points under its span)
function rimOf(list) {
  const inL = new Set(list), out = new Set();
  const key = (i) => { const q = bindP[i]; return `${Math.round(q.x * 2000)},${Math.round(q.y * 2000)},${Math.round(q.z * 2000)}`; }, use = new Map(), byKey = new Map();
  for (let t = 0; t < idx.count; t += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const i = idx.getX(t + a), j = idx.getX(t + c); if (!inL.has(i) || !inL.has(j)) continue; const ka = key(i), kb = key(j); if (ka === kb) continue; const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`; use.set(k, (use.get(k) || 0) + 1); }
  for (const i of list) { const k = key(i); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(i); }
  const edgeKeys = new Set(); for (const [k, n] of use) if (n === 1) for (const q of k.split('|')) edgeKeys.add(q);
  const near = new Set(edgeKeys); for (const [k] of use) { const [a, b2] = k.split('|'); if (edgeKeys.has(a)) near.add(b2); if (edgeKeys.has(b2)) near.add(a); }
  for (const k of near) for (const i of byKey.get(k) || []) out.add(i);
  return out;
}
const rim = rimOf(P.skirt);
// (a rung with pieces that come and go (rung 2's hat: on her head, or one of two places on her back): only what is drawn
//  this step is read, as the page draws it: src/hero/loadout.js update sets the hidden bits, clothShader.js collapses them)
const ownPiece = own.geometry.getAttribute('_piece');
const shownNow = () => {
  const b = ownPiece && R.hero.outfit?.hasPieces ? R.hero.loadout?._pieceBits : 0, bits = b > 0 ? b : 0;
  if (!bits) return null;
  return (i) => (Math.round(ownPiece.getX(i)) & bits) === 0;
};
const wv = (mesh, i, out) => { mesh.getVertexPosition(i, out); return mesh.localToWorld(out); };
const setOf = (mesh, list, stride = 1) => { const o = []; for (let k = 0; k < list.length; k += stride) o.push(wv(mesh, list[k], new V3())); return o; };
const wp = (bone, out = new V3()) => out.setFromMatrixPosition(bone.matrixWorld);
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const B = Object.fromEntries(['hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'Head'].map((n) => [n, bone(n)]));
const PC = kit.geometry.getAttribute('_piece'), kitL = { lance: [], bow: [], quiver: [] };
for (let i = 0; i < kit.geometry.attributes.position.count; i++) { const c = Math.round(PC.getX(i)); if (c === 1) kitL.lance.push(i); else if (c === 2) kitL.bow.push(i); else if (c === 4) kitL.quiver.push(i); }
// (each piece's height span in the file, for the debug read of where along a piece a contact is: 0 its foot, 1 its top)
const kitY = Object.fromEntries(Object.entries(kitL).map(([k, l]) => { let a = Infinity, c = -Infinity; for (const i of l) { const y = kit.geometry.attributes.position.getY(i); a = Math.min(a, y); c = Math.max(c, y); } return [k, [a, c]]; }));
// the Starter's pieces at her sides (sash panels, the sash's tails, pouches): the skirt rows' comparison; her leg skin
const sbn = starter.skeleton.bones.map((x) => x.name), sSi = starter.geometry.attributes.skinIndex, sSw = starter.geometry.attributes.skinWeight, sPos = starter.geometry.attributes.position;
const sBindOf = (n) => new V3().setFromMatrixPosition(starter.skeleton.boneInverses[sbn.indexOf(n)].clone().invert());
const sP0 = sBindOf('pelvis'), sQ = (1.55 - 0.932) / (sBindOf('Head').y - sP0.y), sO = new V3(0, 0.932, -0.046).addScaledVector(sP0, -sQ);
const panelV = [], sideV = [];
// (only what is drawn: the coat closes over the Starter's back panel and the sash's tails, which are then hidden, src/hero/coatSwing.js)
const sDrawn = new Uint8Array(sPos.count);
{ const ix = starter.geometry.index, dr = starter.geometry.drawRange, end = Math.min(ix.count, dr.start + (Number.isFinite(dr.count) ? dr.count : ix.count)); for (let t = dr.start; t < end; t++) sDrawn[ix.getX(t)] = 1; }
for (let i = 0; i < sPos.count; i++) {
  let wP = 0, wS = 0; for (let k = 0; k < 4; k++) { const n = sbn[sSi.getComponent(i, k)] || ''; if (/^(dyn_panel|cl_panel)/.test(n)) wP += sSw.getComponent(i, k); if (/^(dyn_sashEnd|sash_swing)/.test(n)) wS += sSw.getComponent(i, k); }
  const q = new V3().fromBufferAttribute(sPos, i).multiplyScalar(sQ).add(sO);
  if (sDrawn[i] && (wP > 0.5 || wS > 0.5) && q.y > 0.45 && q.y < 1.05) panelV.push(i);
  // her sides: what hangs beside her hips and thighs (panels, tails, pouches), the hands' comparison: the Starter as she
  // wears it alone, every piece (the coat hides her sash panels, which still move with her under it)
  if (q.y > 0.5 && q.y < 1.05 && Math.abs(q.x) > 0.16 && (wP > 0.5 || wS > 0.5 || (q.y < 1.0 && Math.abs(q.x) > 0.2))) sideV.push(i);
}
const kbn = skin.skeleton.bones.map((x) => x.name), kSi = skin.geometry.attributes.skinIndex, kSw = skin.geometry.attributes.skinWeight, legV = [];
for (let i = 0; i < kSi.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(thigh|calf|pelvis)/.test(kbn[kSi.getComponent(i, k)] || '')) w += kSw.getComponent(i, k); if (w > 0.9) legV.push(i); }
// her face's own skin (the front of the head), the draw row's comparison: how close the arm comes to her face itself
const faceV = [];
{ const kp = skin.geometry.attributes.position, kb = skin.skeleton.boneInverses[kbn.indexOf('Head')].clone().invert(), kP = skin.skeleton.boneInverses[kbn.indexOf('pelvis')].clone().invert();
  const hY = new V3().setFromMatrixPosition(kb).y, pY = new V3().setFromMatrixPosition(kP).y, k = (1.55 - 0.932) / (hY - pY), o = 0.932 - pY * k;
  for (let i = 0; i < kSi.count; i++) { let w = 0; for (let q = 0; q < 4; q++) if (kbn[kSi.getComponent(i, q)] === 'Head') w += kSw.getComponent(i, q); const y = kp.getY(i) * k + o, z = kp.getZ(i) * k; if (w > 0.3 && y > 1.5 && z > 0.02) faceV.push(i); } }
const legInner = {};
for (const s of ['l', 'r']) { legInner[`thigh_${s}`] = { a: bone(`thigh_${s}`), c: bone(`calf_${s}`) }; legInner[`calf_${s}`] = { a: bone(`calf_${s}`), c: bone(`foot_${s}`) }; }
model.updateMatrixWorld(true);
for (const [n, L] of Object.entries(legInner)) {
  const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(), ds = [], v = new V3();
  for (const i of legV) { let w = 0; for (let k = 0; k < 4; k++) if (kbn[kSi.getComponent(i, k)] === n) w += kSw.getComponent(i, k); if (w < 0.9) continue; wv(skin, i, v); const t = v.clone().sub(a).dot(d) / l2; if (t < 0.08 || t > 0.92) continue; ds.push(v.sub(a).addScaledVector(d, -t).length()); }
  ds.sort((x, y) => x - y); L.r = ds.length ? ds[Math.floor(ds.length * 0.2)] - 0.005 : 0.05;
}
const C1STEP = +(process.env.R4C1STEP || 1);
const inLegs = (pts) => { let deep = 0; for (const L of Object.values(legInner)) { const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(); for (const p of pts) { const t = (p.x - a.x) * d.x / l2 + (p.y - a.y) * d.y / l2 + (p.z - a.z) * d.z / l2; if (t <= 0.04 || t >= 0.96) continue; const q = Math.hypot(p.x - a.x - d.x * t, p.y - a.y - d.y * t, p.z - a.z - d.z * t); deep = Math.max(deep, L.r - q); } } return deep; };
const segD = (p, a, c, tmp) => { tmp.subVectors(c, a); const l2 = tmp.lengthSq() || 1e-9; let t = ((p.x - a.x) * tmp.x + (p.y - a.y) * tmp.y + (p.z - a.z) * tmp.z) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(p.x - a.x - tmp.x * t, p.y - a.y - tmp.y * t, p.z - a.z - tmp.z * t); };
const _t = new V3();
const nearest = (X, Y) => { let m = Infinity; for (const p of X) for (const q of Y) { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
/** How deep the hand or forearm of side s goes into a set of points (m, > 0 is inside by that much). */
const handDeep = (s, pts) => { const h = wp(B[`hand_${s}`]), m = wp(B[`middle_01_${s}`]), e = wp(B[`lowerarm_${s}`]); let d = -Infinity; for (const p of pts) d = Math.max(d, 0.035 - segD(p, h, m, _t), 0.038 - segD(p, e, h, _t)); return d; };

/* ---- the hood's centre in the world now (it rides the head): its bind place carried by the Head bone */
/* ---- the hood's centre in the world now (it rides the head) */
// (a simpler, exact read: the hood centre is a fixed blend of its Head-rigid vertices; measured at bind and carried)
const headRim = rimOf(P.head), headInner = P.head.filter((i) => !headRim.has(i));
// (two vertices held by one bone alone: the mesh's scale is read off them. The hood's when there is one; on a rung with no
//  hood, any bone's pair at least 5 cm apart)
let hoodRigid = P.head.filter((i) => weightOf(i, /^Head$/) > 0.999).slice(0, 200);
if (hoodRigid.length < 2) {
  const byBone = new Map();
  for (let i = 0; i < pos.count && hoodRigid.length < 2; i++) {
    if (!used[i]) continue;
    let k0 = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.999) k0 = si.getComponent(i, k);
    if (k0 < 0) continue;
    const first = byBone.get(k0);
    if (first == null) byBone.set(k0, i); else if (bindP[first].distanceTo(bindP[i]) > 0.05) hoodRigid = [first, i];
  }
}
const hairTail = [];
if (hair) { const hb = hair.skeleton.bones.map((x) => x.name), hSi = hair.geometry.attributes.skinIndex, hSw = hair.geometry.attributes.skinWeight; for (let i = 0; i < hSi.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^dyn_hairKnotTail/.test(hb[hSi.getComponent(i, k)] || '')) w += hSw.getComponent(i, k); if (w > 0.5) hairTail.push(i); } }
/** The hood's centre now: its bind place (the recipe's HOOD.c) skinned to the Head bone exactly as a hood vertex is. */
const headIx = bn.indexOf('Head'), cMesh = new V3(...HOOD.c).sub(QO).multiplyScalar(1 / QS), _m = new THREE.Matrix4();
function hoodNow() {
  const v = cMesh.clone().applyMatrix4(own.bindMatrix);
  v.applyMatrix4(_m.multiplyMatrices(own.skeleton.bones[headIx].matrixWorld, own.skeleton.boneInverses[headIx]));
  return v.applyMatrix4(own.bindMatrixInverse).applyMatrix4(own.matrixWorld);
}
if (process.env.R4DBG) { const at = P.skirt.find((i) => bindP[i].distanceTo(new V3(0.201, 0.777, -0.021)) < 0.004); if (at != null) console.log('VTX', at, [0, 1, 2, 3].map((k) => [bn[si.getComponent(at, k)], +sw.getComponent(at, k).toFixed(3)])); }
console.log('verts', Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.length])), 'skirt rim', rim.size, 'hair tail', hairTail.length, 'panels', panelV.length, 'sides', sideV.length);
const out = { verts: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.length])), skirtEdges: edges.length, legInner: Object.fromEntries(Object.entries(legInner).map(([k, v]) => [k, +v.r.toFixed(3)])), clips: {} };
/* ---- (M4 w17, R-M4-61) the stow row on real surfaces: the kit's triangles against her drawn triangles (the rung's pieces as
 *  the row reads them, the Starter's drawn pieces under a rung, and her drawn skin), nothing that rides her arms. stow-pen.mjs */
const { makeStowPen } = await import('./stow-pen.mjs');
const armRe = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/;
const armOf = (mesh) => { const b2 = mesh.skeleton.bones.map((x) => x.name), I = mesh.geometry.attributes.skinIndex, Wt = mesh.geometry.attributes.skinWeight; return (i) => { let w = 0; for (let k = 0; k < 4; k++) if (armRe.test(b2[I.getComponent(i, k)] || '')) w += Wt.getComponent(i, k); return w > 0.5; }; };
const drawnTris = (mesh, keep) => { const ix = mesh.geometry.index, dr = mesh.geometry.drawRange, end = Math.min(ix.count, dr.start + (Number.isFinite(dr.count) ? dr.count : ix.count)), out = []; for (let t = dr.start - (dr.start % 3); t + 2 < end; t += 3) { const a = ix.getX(t), b2 = ix.getX(t + 1), c2 = ix.getX(t + 2); if (keep(a) && keep(b2) && keep(c2)) out.push(a, b2, c2); } return Uint32Array.from(out); };
const ownSet = new Set([...P.head, ...P.coat, ...P.skirt]);
const penSurf = [{ name: RUNG === 1 ? 'starter' : `pan-${RUNG}`, mesh: own, tris: drawnTris(own, (i) => ownSet.has(i)) }];
if (RUNG > 1) { const arm = armOf(starter); penSurf.push({ name: 'starter', mesh: starter, tris: drawnTris(starter, (i) => sDrawn[i] && !arm(i)) }); }
{ const arm = armOf(skin); penSurf.push({ name: 'skin', mesh: skin, tris: drawnTris(skin, (i) => !arm(i)) }); }
const pen = makeStowPen({ THREE, kit, kitL, surfaces: penSurf });
const ownShown = (si, a, b2, c2) => { if (si !== 0) return true; const sh = shownNow(); return !sh || (sh(a) && sh(b2) && sh(c2)); };
console.log('stow surfaces', penSurf.map((x) => `${x.name} ${x.tris.length / 3} tris`).join(', '), 'kit', Object.fromEntries(Object.keys(kitL).map((k, n) => [k, pen.kTris[n].length / 3])));
// (R-M4-61's bar: signed surface distance >= 0.5 mm)
const STOW_PEN_BAR = 0.0005;
/* (M4 w19, R-M4-72) R4PENMAP=1: WHERE the kit crosses her, by piece, her surface and the joint her crossed triangle is
 *  skinned to (rigid: pelvis, spine, thighs, coat swing joints; cloth: the solver's cl_/dyn_ joints), per clip. Each line:
 *  PENMAP <clip> <piece> <surface> <joint> <rigid|cloth> steps <n> deep <m> at <step> up <0 foot..1 top of the piece>
 *  her <her model frame> kit <...> */
const PENMAP = !!process.env.R4PENMAP, penMap = new Map();
const _pmV = new V3();
function penMapAdd(clip, stepN, pairs) {
  const seenStep = new Set();
  for (const p of pairs) {
    const sf = penSurf.find((q) => q.name === p.surface), m = sf.mesh, b3 = m.skeleton.bones.map((q) => q.name), I = m.geometry.attributes.skinIndex, Wt = m.geometry.attributes.skinWeight;
    let bestW = -1, j = '?'; for (const hv of p.herV) for (let q = 0; q < 4; q++) { const w = Wt.getComponent(hv, q); if (w > bestW) { bestW = w; j = b3[I.getComponent(hv, q)]; } }
    const key = `${clip} ${p.piece} ${p.surface} ${j}`;
    let e = penMap.get(key); if (!e) penMap.set(key, (e = { steps: 0, deep: 0, at: 0, up: 0, her: null, kit: null }));
    if (!seenStep.has(key)) { seenStep.add(key); e.steps++; }
    if (p.depth > e.deep) {
      const kp = kit.geometry.attributes.position, ys = p.kitV.map((i) => kp.getY(i)), y = ys.reduce((a, b) => a + b, 0) / 3, [y0, y1] = kitY[p.piece];
      e.deep = p.depth; e.at = stepN; e.up = (y - y0) / (y1 - y0);
      e.her = model.worldToLocal(_pmV.set(...p.herC)).toArray().map((v) => +v.toFixed(3)); e.kit = model.worldToLocal(_pmV.set(...p.kitC)).toArray().map((v) => +v.toFixed(3));
    }
  }
}
function penMapPrint() {
  for (const [k, e] of [...penMap].sort((a, b) => b[1].deep - a[1].deep)) {
    const j = k.split(' ')[3], kind = /^(cl_|dyn_)/.test(j) ? 'cloth' : 'rigid';
    console.log('PENMAP', k, kind, 'steps', e.steps, 'deep', e.deep.toFixed(4), 'at', e.at, 'up', e.up.toFixed(2), 'her', JSON.stringify(e.her), 'kit', JSON.stringify(e.kit));
  }
  penMap.clear();
}
const kite = buildSurveyKite({ furl: 0 });
(an.space?.root || model).add(kite.group);

function begin() { return { steps: 0, head: { min: -Infinity, bad: 0, at: null }, draw: { min: Infinity, at: null }, face: { min: Infinity }, sk: { bad: 0, deep: -Infinity }, side: { bad: 0, deep: -Infinity }, hair: { bad: 0, out: -Infinity }, stow: { min: Infinity, at: null, by: {} }, pen: { min: Infinity, at: null, by: {}, crossSteps: 0 }, legs: { frames: 0, deep: 0 }, panels: { frames: 0, deep: 0 }, pin: { frames: 0, deep: -Infinity }, stretch: { max: 0, over: 0 }, behind: 0, roll: { min: Infinity, at: null }, rollS: { min: Infinity }, shaftLeg: { min: Infinity, at: null, bad: 0 } }; }
const scale0 = {};
let step0 = 0;
function sample(S, name, { held = null, info = null, drawn = false } = {}) {
  S.steps++; step0++;
  model.updateMatrixWorld(true);
  const head = setOf(own, P.head, 2);
  // hands and forearms in the hood, veil, goggles
  let hd = -Infinity; for (const s of ['l', 'r']) hd = Math.max(hd, handDeep(s, head));
  if (hd > S.head.min) { S.head.min = hd; S.head.at = `step ${S.steps}`;
    if (process.env.R4DBG && hd > 0.01) { let best = null; for (const s2 of ['l', 'r']) { const h = wp(B[`hand_${s2}`]), m = wp(B[`middle_01_${s2}`]), e = wp(B[`lowerarm_${s2}`]); P.head.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); const dd = Math.max(0.035 - segD(p, h, m, _t), 0.038 - segD(p, e, h, _t)); if (!best || dd > best[0]) best = [dd, s2, bindP[i].toArray().map((v) => +v.toFixed(3))]; }); } console.log('HEADHIT', name, S.steps, JSON.stringify(best), 'face', +(-Math.max(handDeep('l', setOf(skin, faceV, 2)), handDeep('r', setOf(skin, faceV, 2)))).toFixed(3)); } }
  // (graded against her own face: the hand proxy is fat (3.5 cm round the hand's axis), so a hand at her eye with the
  //  Alidade, or the draw arm crossing in front of her face, reads "in" her bare face skin too. A bad step is a hand that
  //  goes more than 1 cm into a head piece AND more than 8 mm deeper into it than into her face skin)
  // (her face skin read at every vertex: at every second one, a hand brushing the side of her nose read 9 mm deeper into the
  //  veil, which lies 6 mm off that skin, than into the skin itself)
  let fd = -Infinity; if (hd > 0.01) { const fv = setOf(skin, faceV, 1); for (const s of ['l', 'r']) fd = Math.max(fd, handDeep(s, fv)); }
  S.head.face = Math.max(S.head.face ?? -Infinity, fd);
  if (hd > 0.01 && hd - fd > 0.008) { S.head.bad++; if (process.env.R4DBG) { let best = null; for (const s2 of ['l', 'r']) { const h = wp(B[`hand_${s2}`]), m = wp(B[`middle_01_${s2}`]), e = wp(B[`lowerarm_${s2}`]); P.head.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); const dd = Math.max(0.035 - segD(p, h, m, _t), 0.038 - segD(p, e, h, _t)); if (!best || dd > best[0]) best = [+dd.toFixed(4), s2, bindP[i].toArray().map((v) => +v.toFixed(3))]; }); } console.log('HEADBAD', name, S.steps, JSON.stringify(best), 'face', +fd.toFixed(4)); } }
  if (drawn) {
    const d = -Math.max(handDeep('r', head)); if (d < S.draw.min) { S.draw.min = d; S.draw.at = `step ${S.steps}`; }
    S.face.min = Math.min(S.face.min, -handDeep('r', setOf(skin, faceV, 1)));
    if (process.env.R4DBG && d < 0) { const h = wp(B.hand_r), m = wp(B.middle_01_r), e = wp(B.lowerarm_r); const hits = []; P.head.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); const dd = Math.max(0.035 - segD(p, h, m, _t), 0.038 - segD(p, e, h, _t)); if (dd > 0) hits.push([+dd.toFixed(3), bindP[i].toArray().map((v) => +v.toFixed(3)), 0.035 - segD(p, h, m, _t) > 0 ? 'hand' : 'arm']); }); hits.sort((x, y) => y[0] - x[0]); console.log('DRAWHIT', S.steps, hits.length, JSON.stringify(hits.slice(0, 6))); }
  }
  // hands in the skirts, beside hands in the Starter's own side pieces
  if (step0 % 2 === 0) {
    const sk = setOf(own, P.skirt, 3), side = setOf(starter, sideV, 2);
    let a = -Infinity, c = -Infinity; for (const s of ['l', 'r']) { a = Math.max(a, handDeep(s, sk)); c = Math.max(c, handDeep(s, side)); }
    S.sk.deep = Math.max(S.sk.deep, a); S.side.deep = Math.max(S.side.deep, c); if (a > 0.01) S.sk.bad++; if (c > 0.01) S.side.bad++;
    if (process.env.R4DBG && a > 0.01) { let best = null; for (const s2 of ['l', 'r']) { const h = wp(B[`hand_${s2}`]), m = wp(B[`middle_01_${s2}`]), e = wp(B[`lowerarm_${s2}`]); P.skirt.forEach((i, k) => { if (k % 3) return; const p = wv(own, i, new V3()); const dd = Math.max(0.035 - segD(p, h, m, _t), 0.038 - segD(p, e, h, _t)); if (!best || dd > best[0]) best = [+dd.toFixed(3), s2, bindP[i].toArray().map((v) => +v.toFixed(3))]; }); } console.log('HANDSK', name, S.steps, JSON.stringify(best)); }
  }
  // the hair's tail inside the hood
  if (hair && step0 % 2 === 0) {
    // (the hood's own surface, less its rims: a hair point beside the hood's edge or the slit is not through it)
    const O = hoodNow(), hv = setOf(own, headInner, 2).map((p) => ({ p, d: p.clone().sub(O) })).map((q) => ({ ...q, l: q.d.length(), u: q.d.clone().normalize() }));
    let worst = -Infinity;
    for (const i of hairTail) {
      const p = wv(hair, i, new V3()), d = p.clone().sub(O), l = d.length(), u = d.clone().normalize();
      let best = null, bd = -2; for (const q of hv) { const k = q.u.dot(u); if (k > bd) { bd = k; best = q; } }
      if (bd < Math.cos(6 * Math.PI / 180)) continue;   // that direction is open (the face, the slit, below the hood)
      if (process.env.R4DBG && l - best.l > 0.03 && l - best.l > worst) { const hb = hair.skeleton.bones.map((x) => x.name), hSi = hair.geometry.attributes.skinIndex, hSw = hair.geometry.attributes.skinWeight; let k0 = 0; for (let k = 1; k < 4; k++) if (hSw.getComponent(i, k) > hSw.getComponent(i, k0)) k0 = k; S.hairAt = [name, S.steps, +(l - best.l).toFixed(3), hb[hSi.getComponent(i, k0)], 'l', +l.toFixed(3), 'hood l', +best.l.toFixed(3), 'up', +u.dot(new V3(0, 1, 0).applyQuaternion(B.Head.getWorldQuaternion(new THREE.Quaternion()))).toFixed(2), 'psi', (() => { const hq = B.Head.getWorldQuaternion(new THREE.Quaternion()).invert(), lu = u.clone().applyQuaternion(hq); return Math.round(Math.atan2(lu.x, lu.z) * 180 / Math.PI); })(), 'psiRest', (() => { const iq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(B.Head.matrixWorld, own.skeleton.boneInverses[headIx]).multiply(own.bindMatrix)).invert(); const lu = u.clone().applyQuaternion(iq); return [Math.round(Math.atan2(lu.x, lu.z) * 180 / Math.PI), Math.round(Math.acos(Math.max(-1, Math.min(1, lu.y))) * 180 / Math.PI)]; })()]; }
      worst = Math.max(worst, l - best.l);
    }
    if (process.env.R4DBG && S.steps < 3) { const p0 = wv(hair, hairTail[0], new V3()); console.log('HAIRDBG', name, 'O', O.toArray().map((v) => +v.toFixed(3)), 'tail0', p0.toArray().map((v) => +v.toFixed(3)), 'head0', head[0].toArray().map((v) => +v.toFixed(3)), 'worst', worst); }
    if (process.env.R4DBG && S.hairAt && S.hairAt[1] === S.steps) console.log('HAIROUT', JSON.stringify(S.hairAt));
    S.hair.out = Math.max(S.hair.out, worst); if (worst > 0.005) S.hair.bad++;
  }
  // the stowed kit against the hood, the coat and the skirts: EVERY vertex of both, on EVERY step (a 2 cm grid of hers;
  // a kit point with nothing of hers within its cell's neighbours is at least 2 cm clear and is read as 2 cm)
  { const G = 0.02, grid = new Map(), key = (x, y, z) => `${x},${y},${z}`, shown = shownNow();
    for (const list of [P.head, P.coat, P.skirt]) for (const i of list) { if (shown && !shown(i)) continue; const p = wv(own, i, new V3()), k = key(Math.floor(p.x / G), Math.floor(p.y / G), Math.floor(p.z / G)); let c = grid.get(k); if (!c) grid.set(k, (c = [])); p.i = i; c.push(p); }
    for (const [k, list] of Object.entries(kitL)) {
      if ((k === 'lance' && held === 'lance') || (k === 'bow' && held === 'bow')) continue;
      let m = G * G, mi = -1, ki = -1; const q = new V3();
      for (const i of list) { wv(kit, i, q); if (!Number.isFinite(q.x)) continue; const gx = Math.floor(q.x / G), gy = Math.floor(q.y / G), gz = Math.floor(q.z / G);
        for (let a = -1; a <= 1; a++) for (let c2 = -1; c2 <= 1; c2++) for (let e = -1; e <= 1; e++) { const cell = grid.get(key(gx + a, gy + c2, gz + e)); if (cell) for (const p of cell) { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (d < m) { m = d; mi = p.i; ki = i; } } } }
      const d = Math.sqrt(m); if (d < S.stow.min) { S.stow.min = d; S.stow.at = `${k} step ${S.steps}`; }
      if (!(d >= (S.stow.by[k] ?? Infinity))) S.stow.by[k] = d;
      if (process.env.R4STARTER) { // the same read against the Starter's own drawn pieces (a comparison, not graded)
        const g2 = new Map(); for (let i = 0; i < sPos.count; i++) { if (!sDrawn[i]) continue; const p = wv(starter, i, new V3()), kk = key(Math.floor(p.x / G), Math.floor(p.y / G), Math.floor(p.z / G)); let c = g2.get(kk); if (!c) g2.set(kk, (c = [])); c.push(p); }
        let m2 = G * G; for (const i of list) { wv(kit, i, q); if (!Number.isFinite(q.x)) continue; const gx = Math.floor(q.x / G), gy = Math.floor(q.y / G), gz = Math.floor(q.z / G); for (let a = -1; a <= 1; a++) for (let c2 = -1; c2 <= 1; c2++) for (let e = -1; e <= 1; e++) { const cell = g2.get(key(gx + a, gy + c2, gz + e)); if (cell) for (const p of cell) { const dd = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (dd < m2) m2 = dd; } } }
        S.stowS = Math.min(S.stowS ?? 1, Math.sqrt(m2)); }
      if ((process.env.R4DBG || process.env.R4STOWDBG) && d < 0.004) { const kp = kit.geometry.attributes.position; console.log('STOW', name, S.steps, k, +d.toFixed(4), P.head.includes(mi) ? 'head' : P.coat.includes(mi) ? 'coat' : 'skirt', JSON.stringify(bindP[mi].toArray().map((v) => +v.toFixed(3))), 'bone', (() => { let k0 = 0; for (let q = 1; q < 4; q++) if (sw.getComponent(mi, q) > sw.getComponent(mi, k0)) k0 = q; return bn[si.getComponent(mi, k0)]; })(), 'kitv', ki, JSON.stringify([kp.getX(ki), kp.getY(ki), kp.getZ(ki)].map((v) => +v.toFixed(3))), 'up', +((kp.getY(ki) - kitY[k][0]) / (kitY[k][1] - kitY[k][0])).toFixed(2), 'world', JSON.stringify(model.worldToLocal(wv(kit, ki, new V3())).toArray().map((v) => +v.toFixed(3))), 'herv', JSON.stringify(model.worldToLocal(wv(own, mi, new V3())).toArray().map((v) => +v.toFixed(3))), 'coat', JSON.stringify(R.hero.outfit.coat?.info?.() ?? null)); }
    }
    // (M4 w22, kit lane, R-M4-82 item 3) THE SHAFT AT HER CALVES: the stowed lance's shaft (its drawn line, kitClear._lineW,
    //  r SHAFT_R 0.0145) against her calf and heel capsules (calf joint to foot joint r 0.05, foot to ball r 0.04, the leg
    //  rows' capsules). The leg rows (A-stow-clearance, margins.mjs STOW, roll-row kitLegGapM) read only each piece's
    //  lowest 6 %, its foot; in rung 4's roll tuck the shaft's middle crossed her right calf unread. Read on every step
    //  the lance is on her back; bar >= 0 (the shaft's surface outside the capsule)
    if (held !== 'lance' && !(R.hero.kit.hidden & 1)) { const C = R.hero.kit.clear, L = C?.pieces.find((x) => x.bit === 1);
      if (L) { const a = new V3(), e = new V3(); C._lineW(L, a, e);
        for (const [sd, ca, fo, ba] of [['l', b.calfL, b.footL, b.ballL], ['r', b.calfR, b.footR, b.ballR]]) {
          const A = new V3().setFromMatrixPosition(ca.bone.matrixWorld), B = new V3().setFromMatrixPosition(fo.bone.matrixWorld), Cb = ba ? new V3().setFromMatrixPosition(ba.bone.matrixWorld) : null;
          const dc = segSegD(a, e, A, B) - 0.05 - 0.0145, dh = Cb ? segSegD(a, e, B, Cb) - 0.04 - 0.0145 : 9, d = Math.min(dc, dh);
          if (d < S.shaftLeg.min) { S.shaftLeg.min = d; S.shaftLeg.at = `${sd} ${dc <= dh ? 'calf' : 'heel'} step ${S.steps}`; }
          if (d < 0) S.shaftLeg.bad++;
        } } }
    // (M4 w22, kit lane) R4CAPDBG=1: a probe, each step: the cloth's stowed-lance capsule (propCaps stowLance) against the
    //  kit's lance as drawn (kitClear._lineW), the nearest particle of each panel to that drawn shaft (less the capsule's
    //  radius) and whether the panel's mask has the capsule; R4CAPDBG=<piece name> for one cloth piece only
    if (process.env.R4CAPDBG) { const C = R.hero.kit.clear, L = C?.pieces.find((x) => x.bit === 1), CR = capRig(an), PC = capPC(an).stowLance;
      if (L && CR) { const a = new V3(), e = new V3(); C._lineW(L, a, e); const M2 = model.matrixWorld.clone().invert(), loc = (v) => v.clone().applyMatrix4(M2).toArray().map((x) => +x.toFixed(3));
        const segP = (px, py, pz, A, B) => { const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l2 = dx * dx + dy * dy + dz * dz, t = Math.max(0, Math.min(1, ((px - A.x) * dx + (py - A.y) * dy + (pz - A.z) * dz) / l2)); return Math.hypot(px - A.x - dx * t, py - A.y - dy * t, pz - A.z - dz * t); };
        const capA = new V3(PC.a.x, PC.a.y, PC.a.z), capB = new V3(PC.b.x, PC.b.y, PC.b.z), ci = CR.sys.colliders.findIndex((c) => c.name === 'stowLance'), col = CR.sys.colliders[ci];
        const parts = [];
        for (const P2 of CR.pieces) { if (P2.kind !== 'panel' || (process.env.R4CAPDBG !== '1' && P2.name !== process.env.R4CAPDBG)) continue; let m = Infinity, mc = Infinity; for (let i = 0; i < P2.n; i++) { const x = P2.x; m = Math.min(m, segP(x[i * 3], x[i * 3 + 1], x[i * 3 + 2], a, e)); mc = Math.min(mc, segP(x[i * 3], x[i * 3 + 1], x[i * 3 + 2], capA, capB)); } parts.push(`${P2.name} drawn ${(m - PC.r).toFixed(3)} cap ${(mc - PC.r).toFixed(3)} mask ${col ? !!(P2.mask & col.bit) : "-"}`); }
        console.log('CAP', name, S.steps, 'slot', PC.on, 'r', +PC.r.toFixed(3), 'set', PC.set, 'col', col ? !!col.on : null, 'capVsDrawn', +Math.max(segP(capA.x, capA.y, capA.z, a, e), segP(capB.x, capB.y, capB.z, a, e)).toFixed(3), 'drawn', JSON.stringify(loc(a)), JSON.stringify(loc(e)), 'cap', JSON.stringify(loc(capA)), JSON.stringify(loc(capB)), parts.join(' | ')); } }
    // (M4 w17, R-M4-61) the row's bar: no penetration, on real surfaces (stow-pen.mjs)
    { const skip = held ? [held] : [], pairs = PENMAP ? [] : null, pr = pen.measure(skip, ownShown, pairs);
      if (pairs) penMapAdd(name, S.steps, pairs);
      if (process.env.R4SHDBG) { const C = R.hero.kit.clear, sh = C?.shell; if (sh) for (const X of C.pieces) { sh._contacts(X); const q = new V3(); C._lineW(X, q, new V3()); if (process.env.R4SHDBG === '2' && X.name === 'lance') { const n = sh._contacts(X), M2 = model.matrixWorld.clone().invert(); const { _CPdbg } = sh.constructor; for (let i = 0; i < n; i++) { const c = sh.dbgC(i); console.log('PENSHC', S.steps, new V3(c[0], c[1], c[2]).applyMatrix4(M2).toArray().map((v) => +v.toFixed(3)).join(','), 'n', new V3(c[3], c[4], c[5]).transformDirection(M2).toArray().map((v) => +v.toFixed(2)).join(','), 'lack', +c[6].toFixed(4), c[7]); } }
        console.log('PENSH', name, S.steps, X.name, +sh.info.lack.toFixed(4), 'pen', pr[X.name] ? +pr[X.name].signed.toFixed(4) : null, 'st', +X.st.length().toFixed(3), 'tr', +X.tr.length().toFixed(3), 'grids', sh.grids.length); } }
      for (const [k, x] of Object.entries(pr)) {
        if (x.signed < (S.pen.by[k] ?? Infinity)) S.pen.by[k] = x.signed;
        if (x.signed < S.pen.min) { S.pen.min = x.signed; S.pen.at = `${k} step ${S.steps}${x.cross ? ` (${x.cross} crossings into ${x.at?.surface})` : ` (${x.at?.surface})`}`; }
        if (x.cross) S.pen.crossSteps++;
        if (process.env.R4PENDBG && x.signed < STOW_PEN_BAR) console.log('PEN', name, S.steps, k, +x.signed.toFixed(4), x.cross, JSON.stringify(x.at), x.at ? JSON.stringify(model.worldToLocal(wv(kit, x.at.kitV, new V3())).toArray().map((v) => +v.toFixed(3))) : '', x.at ? (() => { const sf = penSurf.find((q) => q.name === x.at.surface), m = sf.mesh, b3 = m.skeleton.bones.map((q) => q.name), I = m.geometry.attributes.skinIndex, Wt = m.geometry.attributes.skinWeight; let k0 = 0; for (let q = 1; q < 4; q++) if (Wt.getComponent(x.at.herV, q) > Wt.getComponent(x.at.herV, k0)) k0 = q; return b3[I.getComponent(x.at.herV, k0)] + ' ' + JSON.stringify(model.worldToLocal(wv(m, x.at.herV, new V3())).toArray().map((v) => +v.toFixed(3))); })() : '');
      } } }
  // (M4 w20 fix round, the cloth judge's fix 6) C1 is read on EVERY step (it was every 4th, with the rest of this block:
  //  in the roll her shin goes in and out of the coat's side panel within 2-3 steps, so a5aa95e1's 4.8 mm and the head's
  //  9.5 mm were where the 4-step grid fell). R4C1STEP=4: the old read, for a comparison
  const c1Now = step0 % C1STEP === 0, every4 = step0 % 4 === 0;
  const sk = c1Now || every4 ? setOf(own, P.skirt) : null;
  if (c1Now) { const deep = inLegs(sk), dp = inLegs(setOf(starter, panelV.filter((_, k) => k % 2 === 0)));
    if (deep > 0.003) S.legs.frames++; S.legs.deep = Math.max(S.legs.deep, deep);
    if (dp > 0.003) S.panels.frames++; S.panels.deep = Math.max(S.panels.deep, dp);
    if (process.env.R4C1DBG && deep > 0.003) { console.log('LEGC1', name, S.steps, +deep.toFixed(4), 'k', +(R.player.dodgeK ?? -1).toFixed(3));
      // (and per leg its deepest skirt point: how far along the leg, its bind place, its joints, where it is on her now)
      for (const [ln, L] of Object.entries(legInner)) { const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(); let best = null; sk.forEach((p2, k) => { const t = (p2.x - a.x) * d.x / l2 + (p2.y - a.y) * d.y / l2 + (p2.z - a.z) * d.z / l2; if (t <= 0.04 || t >= 0.96) return; const q = Math.hypot(p2.x - a.x - d.x * t, p2.y - a.y - d.y * t, p2.z - a.z - d.z * t); if (L.r - q > 0.003 && (!best || L.r - q > best[0])) best = [L.r - q, t, k]; });
        if (best) { const mi = P.skirt[best[2]]; console.log('LEGV', ln, +best[0].toFixed(4), 't', +best[1].toFixed(2), JSON.stringify(bindP[mi].toArray().map((v) => +v.toFixed(3))), [0, 1, 2, 3].map((z) => bn[si.getComponent(mi, z)] + ':' + sw.getComponent(mi, z).toFixed(2)).join(' '), 'herLocal', JSON.stringify(model.worldToLocal(sk[best[2]].clone()).toArray().map((v) => +v.toFixed(3)))); } } } }
  if (every4) {
    const deep = inLegs(sk);
    // (R4LEGDBG=1: each sampled step with a skirt point in a leg: the leg, how deep, the point's main joint and bind place)
    if (process.env.R4LEGDBG && deep > 0.003) for (const [ln, L] of Object.entries(legInner)) { const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(); sk.forEach((p2, k) => { const t = (p2.x - a.x) * d.x / l2 + (p2.y - a.y) * d.y / l2 + (p2.z - a.z) * d.z / l2; if (t <= 0.04 || t >= 0.96) return; const q = Math.hypot(p2.x - a.x - d.x * t, p2.y - a.y - d.y * t, p2.z - a.z - d.z * t); if (L.r - q > 0.003) { const mi = P.skirt[k]; let k0 = 0; for (let z = 1; z < 4; z++) if (sw.getComponent(mi, z) > sw.getComponent(mi, k0)) k0 = z; console.log('LEG', name, S.steps, ln, 'legs', (() => { const o = {}; for (const [n2, L2] of Object.entries(legInner)) for (const [n3, L3] of Object.entries(legInner)) { if (n2 >= n3 || n2.slice(-1) === n3.slice(-1)) continue; const a2 = wp(L2.a), c2 = wp(L2.c), a3 = wp(L3.a), c3 = wp(L3.c); let m = 9; for (let z = 0; z <= 20; z++) { const q2 = a2.clone().lerp(c2, z / 20); m = Math.min(m, segD(q2, a3, c3, new V3())); } o[`${n2}-${n3}`] = +(m - L2.r - L3.r).toFixed(3); } return JSON.stringify(o); })(), +(L.r - q).toFixed(4), 't', +t.toFixed(2), bn[si.getComponent(mi, k0)], JSON.stringify(bindP[mi].toArray().map((v) => +v.toFixed(3))), 'coat', JSON.stringify(R.hero.outfit.coat?.info?.() ?? null)); } }); }
    // the Starter's panels and tails inside a skirt: a panel point near the skirt (within 4 cm) on the inner side of it
    { let worst = -Infinity; const pvI = panelV.filter((_, k) => k % 3 === 0), pv = setOf(starter, pvI);
      for (const [pk, p] of pv.entries()) {
        let best = null, bd = Infinity; for (let k = 0; k < sk.length; k++) { const d = p.distanceToSquared(sk[k]); if (d < bd) { bd = d; best = k; } }
        if (Math.sqrt(bd) > 0.04 || rim.has(P.skirt[best])) continue;
        // outward at that skirt point: away from her thigh's axis
        const q = sk[best], side = q.x > model.position.x ? 'l' : 'r', L = legInner[`thigh_${side}`], a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), t = q.clone().sub(a).dot(d) / d.lengthSq();
        const axis = a.clone().addScaledVector(d, Math.max(0, Math.min(1, t))), n = q.clone().sub(axis).normalize();
        const inside = -p.clone().sub(q).dot(n);
        // (only where the panel point is over the skirt's own span: its nearest skirt point is not on the skirt's edge)
        if (process.env.R4DBG && inside > +(process.env.R4PIN || 0.015) && inside > worst) S.pinAt = [name, S.steps, +inside.toFixed(3), 'skirt', bindP[P.skirt[best]].toArray().map((v) => +v.toFixed(3)), 'panel', (() => { const i = pvI[pk]; let k0 = 0; for (let k = 1; k < 4; k++) if (sSw.getComponent(i, k) > sSw.getComponent(i, k0)) k0 = k; return sbn[sSi.getComponent(i, k0)]; })()];
        worst = Math.max(worst, inside);
      }
      if (process.env.R4DBG && S.pinAt && S.pinAt[1] === S.steps) console.log('PANELIN', JSON.stringify(S.pinAt));
      if (worst > 0.005) S.pin.frames++; S.pin.deep = Math.max(S.pin.deep, worst); }
    if (process.env.R4DBG) {
      // where: the deepest skirt vertex in a leg, the nearest own piece to the quiver, the panel chain inside a skirt
      let dl = { d: 0, at: null }; for (const L of Object.entries(legInner)) { const [n, Lg] = L; const a = wp(Lg.a), c2 = wp(Lg.c), d = new V3().subVectors(c2, a), l2 = d.lengthSq(); P.skirt.forEach((i, k) => { const p = sk[k], t = p.clone().sub(a).dot(d) / l2; if (t <= 0.04 || t >= 0.96) return; const q = p.clone().sub(a).addScaledVector(d, -t).length(); if (Lg.r - q > dl.d) dl = { d: Lg.r - q, at: [n, +t.toFixed(2), bindP[i].toArray().map((v) => +v.toFixed(3))] }; }); }
      if (dl.d > +(process.env.R4LEG || 0.02)) console.log('LEGHIT', name, S.steps, +dl.d.toFixed(3), JSON.stringify(dl.at));
      const qv = setOf(kit, kitL.quiver, 3); let dq = { d: 1, at: null }; for (const [nm, list] of [['head', P.head], ['coat', P.coat], ['skirt', P.skirt]]) list.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); for (const q of qv) { const d = p.distanceTo(q); if (d < dq.d) dq = { d, at: [nm, bindP[i].toArray().map((v) => +v.toFixed(3))] }; } });
      if (dq.d < 0.006) { let dt = 1; const tv = []; for (let i = 0; i < sPos.count; i += 2) { const q = new V3().fromBufferAttribute(sPos, i).multiplyScalar(sQ).add(sO); if (q.x < -0.12 && q.y > 0.5 && q.y < 1.0) tv.push(i); } for (const p of setOf(starter, tv)) for (const q of qv) dt = Math.min(dt, p.distanceTo(q)); console.log('QUIVER', name, S.steps, +dq.d.toFixed(4), JSON.stringify(dq.at), 'starter right side', +dt.toFixed(4)); }
      const bw = setOf(kit, kitL.bow, 3); let db = { d: 1, at: null }; P.skirt.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); for (const q of bw) { const d = p.distanceTo(q); if (d < db.d) db = { d, at: bindP[i].toArray().map((v) => +v.toFixed(3)) }; } });
      if (db.d < 0.006) console.log('BOW', name, S.steps, +db.d.toFixed(4), JSON.stringify(db.at));
      if (held !== 'lance') { const lw = setOf(kit, kitL.lance, 3).filter((q) => Number.isFinite(q.x)); let dl2 = { d: 1, at: null }; for (const [nm, list] of [['head', P.head], ['coat', P.coat], ['skirt', P.skirt]]) list.forEach((i, k) => { if (k % 2) return; const p = wv(own, i, new V3()); for (const q of lw) { const d = p.distanceTo(q); if (d < dl2.d) dl2 = { d, at: [nm, bindP[i].toArray().map((v) => +v.toFixed(3))] }; } }); if (dl2.d < 0.006) console.log('LANCE', name, S.steps, +dl2.d.toFixed(4), JSON.stringify(dl2.at)); }
    }
    const at = new Map(P.skirt.map((i, k) => [i, sk[k]])), sc = scale0.k;
    for (const [i, j, L] of edges) { const r = at.get(i).distanceTo(at.get(j)) / (L * sc); if (r > S.stretch.max) { S.stretch.max = r; if (process.env.R4DBG) S.stretchAt = [name, S.steps, +r.toFixed(2), bindP[i].toArray().map((v) => +v.toFixed(3)), bindP[j].toArray().map((v) => +v.toFixed(3)), [0, 1, 2, 3].map((k) => bn[si.getComponent(i, k)] + ':' + sw.getComponent(i, k).toFixed(2)).join(' '), [0, 1, 2, 3].map((k) => bn[si.getComponent(j, k)] + ':' + sw.getComponent(j, k).toFixed(2)).join(' ')]; } if (r > 1.46) S.stretch.over++; }
    if (process.env.R4DBG && S.stretchAt && S.stretchAt[1] === S.steps) console.log('STRETCH', JSON.stringify(S.stretchAt));
  }
  const hg = R.M.hangCheck();
  // (the draw arm while it holds the string, the rig's weight >= 0.5, is the anchor rows' to grade: A16, A107, measure.mjs)
  for (const s of ['l', 'r']) if (hg[s] && hg[s].front <= 0 && !(s === 'r' && (an._cr?.w ?? 0) >= 0.5)) { const w = wp(B[`hand_${s}`]).y, sh = Math.min(wp(b.upArmL.bone).y, wp(b.upArmR.bone).y); if (w >= sh) { S.behind++; break; } }
  if (info && info.kite.furl < 0.05) {
    const root = an.space?.root || model, q = new THREE.Quaternion().fromArray(info.kite.quat), cc = new V3().fromArray(info.kite.pos), ax = new V3(1, 0, 0).applyQuaternion(q).multiplyScalar(0.475);
    const a = root.localToWorld(cc.clone().sub(ax)), e = root.localToWorld(cc.clone().add(ax));
    const shown = shownNow();
    for (const [nm, list] of [['head', P.head], ['coat', P.coat], ['skirt', P.skirt]]) list.forEach((i, k) => { if (k % 2 || (shown && !shown(i))) return; const p = wv(own, i, new V3()); const d = segD(p, a, e, _t); if (d < S.roll.min) { S.roll.min = d; S.roll.at = `step ${S.steps} ${nm} ${bindP[i].toArray().map((v) => v.toFixed(3)).join(',')}`; } });
    for (let i = 0; i < sPos.count; i += 3) { if (!sDrawn[i]) continue; const p = wv(starter, i, new V3()); const d = segD(p, a, e, _t); if (d < S.rollS.min) S.rollS.min = d; }
    if (process.env.R4DBG || process.env.R4STOWDBG) { let m = 1, at = 0, hv = null; for (const list of [P.head, P.coat, P.skirt]) list.forEach((i, k) => { if (k % 2 || (shown && !shown(i))) return; const p = wv(own, i, new V3()), d = segD(p, a, e, _t); if (d < m) { m = d; hv = p; at = p.clone().sub(a).dot(_t) / _t.lengthSq(); } }); if (m < 0.045) console.log('KITEROLL', S.steps, 'furl', +info.kite.furl.toFixed(3), 'clip', info.kite.clip, +info.kite.phase.toFixed(2), 'pos', info.kite.pos.map((v) => +v.toFixed(3)), 'coat', +m.toFixed(4), 'along', +(at * 0.95 - 0.475).toFixed(3), 'her', JSON.stringify(model.worldToLocal(hv.clone()).toArray().map((v) => +v.toFixed(3)))); }
  }
}
reset(R);
model.updateMatrixWorld(true);
// the mesh's own scale (bind to world): two Head-rigid vertices of the hood
{ const a = hoodRigid[0], c = hoodRigid[hoodRigid.length - 1]; scale0.k = wv(own, a, new V3()).distanceTo(wv(own, c, new V3())) / new V3().fromBufferAttribute(pos, a).distanceTo(new V3().fromBufferAttribute(pos, c)); }
out.scale = +scale0.k.toFixed(4);
const DRAW = (R2, S2) => { const C = R2.combat, p = R2.player; C.weaponDrawn = 'bow'; p.aiming = true; for (let i = 0; i < 50; i++) step(R2); for (let i = 0; i < 40; i++) { C.drawStrength = i / 40; step(R2); S2(true); } for (let i = 0; i < 40; i++) { C.drawStrength = 1; step(R2); S2(true); } C.drawStrength = 0; p.aiming = false; C.weaponDrawn = false; for (let i = 0; i < 40; i++) step(R2); };
// (--chain --only none: no clip, C2 alone on the fresh bench)
const ONLY = ALONE ? [] : flag('--only') ? flag('--only').split(',').filter((n) => ALL_CLIPS.includes(n) || READ_CLIPS[n]) : ALL_CLIPS;
if (ALONE) for (const [name, clip] of aloneClips) { out.clips[name] = clip; console.log(name.padEnd(12), JSON.stringify(clip)); }
out.alone = ALONE;
for (const name of ONLY) {
  reset(R);
  const S = begin();
  if (name === 'kite') {
    for (let i = 0; i < 20; i++) { R.player.grounded = false; step(R); }
    const f = createFlightBody(), w = flatWorld({ flyable: () => true });
    let s = openAt(f, { x: 0, y: 30, z: 0, headingDeg: 0, groundY: 0 }), t = 0;
    while (t < 8 && s !== 'none') {
      an.setKiteFlight(s, f.t, { bank: 0, forced: false });
      step(R);
      sample(S, name, { info: an.hangPoseInfo?.() });
      s = stepFlight(s, f, { bank: 0, fold: t > 2.5 }, w, 1 / 60); t += 1 / 60;
    }
    for (let i = 0; i < 90; i++) { R.player.grounded = i > 30; an.setKiteFlight('none'); step(R); sample(S, name); }
  } else if (READ_CLIPS[name]) {
    READ_CLIPS[name](R, (held) => sample(S, name, { held }));
  } else if (name === 'draw') {
    DRAW(R, (drawn) => sample(S, name, { held: 'bow', drawn }));
  } else {
    const held = /Lance/.test(name) ? 'lance' : /Bow/.test(name) ? 'bow' : null;
    CLIPS[name].run(R, () => sample(S, name, { held }));
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  out.clips[name] = { steps: S.steps, head: r(S.head.min), headFace: r(S.head.face), headBad: S.head.bad, headAt: S.head.at, draw: r(S.draw.min), drawFaceSkin: r(S.face.min), skirtHand: S.sk.bad, skirtHandDeep: r(S.sk.deep), sideHand: S.side.bad, sideHandDeep: r(S.side.deep), hairOut: S.hair.bad, hairOutM: r(S.hair.out), stow: r(S.pen.min), stowAt: S.pen.at, stowCrossSteps: S.pen.crossSteps, stowBy: Object.fromEntries(Object.entries(S.pen.by).map(([k, v]) => [k, r(v)])), stowVertexGap: r(S.stow.min), stowVertexGapAt: S.stow.at, stowVertexGapBy: Object.fromEntries(Object.entries(S.stow.by).map(([k, v]) => [k, r(v)])), stowStarter: r(S.stowS ?? null), legs: S.legs.frames, legsDeep: r(S.legs.deep), panels: S.panels.frames, panelsDeep: r(S.panels.deep), panelIn: S.pin.frames, panelInDeep: r(S.pin.deep), stretch: r(S.stretch.max), stretchOver: S.stretch.over, behind: S.behind, roll: r(S.roll.min), rollAt: S.roll.at, rollStarter: r(S.rollS.min), shaftLeg: r(S.shaftLeg.min), shaftLegAt: S.shaftLeg.at, shaftLegSteps: S.shaftLeg.bad };
  console.log(name.padEnd(12), JSON.stringify(out.clips[name]));
  if (PENMAP) penMapPrint();
}
// C2: standing still, the hem's speed after 2 s (against the thighs it rides)
{
  reset(R); for (let i = 0; i < 120; i++) step(R);
  const hem = P.skirt.filter((i) => bindP[i].y < 0.56), hemS = hem.filter((_, k) => k % 3 === 0);
  /* (M4 w18, clothkit) the thigh a hem point rides is its own side's: the side of the coat joints it is skinned to
   *  (coat_l / coat_r and their steps), not the side of her middle it lies on. The back vent's edges overlap: the left
   *  back panel's edge lies 7 mm right of her middle (bind -0.007, 0.527, -0.159; coat_l 0.95) and was read against her
   *  right thigh, which moves in the idle's weight shift as her left does not: that one point was the step's fastest in
   *  most steps (Node, rung 4, a fresh bench). R4C2SIDE=x: by the old rule (the side of her middle), to compare */
  const sideOf = process.env.R4C2SIDE === 'x' ? (i) => (bindP[i].x > 0 ? 0 : 1) : (i) => { const l = weightOf(i, /^(coat_l|thigh_l|coat_side_l)/), r = weightOf(i, /^(coat_r|thigh_r|coat_side_r)/); return l > r ? 0 : r > l ? 1 : (bindP[i].x > 0 ? 0 : 1); };
  const thighM = () => ['thigh_l', 'thigh_r'].map((q) => own.skeleton.bones[bn.indexOf(q)].matrixWorld.clone());
  let prevT = thighM(), prev = setOf(own, hem, 3), mx = 0, sum = 0, n = 0;
  // (R4C2DBG=1: each step's fastest hem point, and where on the hem it is; R4C2N: steps read, default 120)
  const C2N = +(process.env.R4C2N ?? 120); let prevP = own.skeleton.bones[bn.indexOf('pelvis')].matrixWorld.clone();
  for (let k = 0; k < C2N; k++) { step(R); model.updateMatrixWorld(true); const cur = setOf(own, hem, 3); let v = 0, at = -1; const T = thighM(); cur.forEach((p, i) => { const s = sideOf(hemS[i]), q = prev[i].clone().applyMatrix4(prevT[s].clone().invert()).applyMatrix4(T[s]); const u = p.distanceTo(q) * 60; if (u > v) { v = u; at = hemS[i]; } }); if (process.env.R4C2DBG) { const pb = own.skeleton.bones[bn.indexOf('pelvis')].matrixWorld, j = hemS.indexOf(at); const q2 = j >= 0 ? prev[j].clone().applyMatrix4(prevP.clone().invert()).applyMatrix4(pb) : null; const w2 = j >= 0 ? cur[j].distanceTo(prev[j]) * 60 : 0; console.log('C2REL', k, 'pelvis', q2 ? +(cur[j].distanceTo(q2) * 60).toFixed(4) : null, 'world', +w2.toFixed(4)); }
  if (process.env.R4C2DBG) console.log('C2STEP', k, +v.toFixed(4), at >= 0 ? bindP[at].toArray().map((x) => +x.toFixed(3)).join(',') : '', [0, 1, 2, 3].map((j) => bn[si.getComponent(at, j)] + ':' + sw.getComponent(at, j).toFixed(2)).join(' ')); prevT = T; prevP = own.skeleton.bones[bn.indexOf('pelvis')].matrixWorld.clone(); mx = Math.max(mx, v); sum += v; n++; prev = cur; }
  out.C2 = { maxMS: +mx.toFixed(4), meanMS: +(sum / n).toFixed(4), hemVerts: hem.length };
  console.log('C2', JSON.stringify(out.C2));
}
const c = Object.values(out.clips), sum = (k) => c.reduce((a, x) => a + (x[k] ?? 0), 0), min = (k) => Math.min(...c.map((x) => x[k] ?? Infinity)), max = (k) => Math.max(...c.map((x) => x[k] ?? -Infinity));
out.rows = {
  head: { pass: sum('headBad') === 0, steps: sum('headBad'), deepest: max('head'), faceSkinDeepest: max('headFace') },
  draw: { pass: !out.clips.draw || out.clips.draw.draw >= Math.min(0, out.clips.draw.drawFaceSkin - 0.006), clearM: out.clips.draw?.draw ?? null, faceSkinClearM: out.clips.draw?.drawFaceSkin ?? null, bar: 'the veil and hood no nearer the draw arm than her own face skin is, less the veil\'s 6 mm' },
  skirtHands: { pass: sum('skirtHand') <= sum('sideHand'), skirtSteps: sum('skirtHand'), skirtDeepest: max('skirtHandDeep'), starterSideSteps: sum('sideHand'), starterSideDeepest: max('sideHandDeep') },
  hair: { pass: !!hair && sum('hairOut') === 0, steps: sum('hairOut'), worstM: max('hairOutM'), read: !!hair },
  /* (M4 w17, R-M4-61: was "nearest two vertices >= 4 mm"; now no penetration: the kit may touch her clothes, never pass
   *  into them or her body. Signed surface distance on real surfaces (stow-pen.mjs), >= 0.5 mm on every step; the old
   *  vertex gap is printed beside it, not graded) */
  stow: { pass: min('stow') >= STOW_PEN_BAR, bar: 'no penetration: signed surface distance >= 0.5 mm (the kit\'s triangles against her drawn clothes and skin; negative = passing into her)', min: min('stow'), at: c.reduce((b2, x) => ((x.stow ?? 9) < (b2.stow ?? 9) ? x : b2), c[0])?.stowAt ?? null, crossingSteps: sum('stowCrossSteps'), byPiece: Object.fromEntries(['lance', 'bow', 'quiver'].map((k) => [k, Math.min(...c.map((x) => x.stowBy?.[k] ?? Infinity))])), vertexGapMin: min('stowVertexGap') },
  kite: { pass: !out.clips.kite || out.clips.kite.roll >= 0.045, min: out.clips.kite?.roll ?? null, starterMin: out.clips.kite?.rollStarter ?? null },
  bars: { pass: sum('behind') === 0, steps: sum('behind') },
  C1: { pass: sum('legs') <= sum('panels'), skirtFrames: sum('legs'), skirtDeepest: max('legsDeep'), starterPanelFrames: sum('panels'), starterPanelDeepest: max('panelsDeep') },
  C1panels: { pass: sum('panelIn') === 0, frames: sum('panelIn'), deepest: max('panelInDeep') },
  C2: { pass: out.C2.meanMS <= 0.05, ...out.C2 }, C3: { pass: sum('stretchOver') === 0, max: max('stretch'), over: sum('stretchOver') },
};
// (rungs 1-3 grade only the stow and kite rows. The rest are rung 4's (its coat, hood and veil) and are printed there for
//  reading only: on rung 1 the "skirt" is the Starter's own sash and peplum, read against the Starter's own side pieces,
//  so skirtHands there compares the Starter with itself)
for (const [k, row] of Object.entries(out.rows)) row.graded = RUNG === 4 || k === 'stow' || k === 'kite';
out.pass = Object.values(out.rows).every((x) => !x.graded || x.pass);
out.notGraded = Object.entries(out.rows).filter(([, x]) => !x.graded).map(([k]) => k);
console.log(JSON.stringify(out.rows, null, 1));
console.log(`rung ${RUNG}: ${out.pass ? 'PASS' : 'FAIL'} on its graded rows (${Object.entries(out.rows).filter(([, x]) => x.graded).map(([k, x]) => `${k} ${x.pass ? 'pass' : 'FAIL'}`).join(', ')})${out.notGraded.length ? `; not graded on this rung: ${out.notGraded.join(', ')}` : ''}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
