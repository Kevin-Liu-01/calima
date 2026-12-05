/**
 * M4 w0d: what an outfit change costs the stowed kit's cloth check (src/hero/kitClear.js), in Node (no browser).
 *
 *   node tools/gates/rung4/kitclear-cost.mjs [--json out.json]
 *
 * She is dressed in the Starter, then in rungs 2, 3 and 4 and back, as the armoury hands them over. For each change it
 * times: the worst whole frame of the next 90 (the bench's step: animator, hero rig, cloth, kit check), the check's
 * all-at-once setup if it ran (KitClear.build), how many frames the step-by-step setup took and the check's worst frame
 * among them (KitClear.update), and its normal per-frame work after frame 30 (the worst one).
 * Node's times are not the page's, but the share each part takes is the same kind of number.
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset } = await import('../hero-sweep/bench.mjs');
const { loadDressed } = await import('../hero-sweep/load.mjs');
const { KitClear } = await import('../../../src/hero/kitClear.js');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
// (the bench sets performance.now to its own clock, so real time is read off hrtime)
const now = () => Number(process.hrtime.bigint()) / 1e6;

const R = await makeBench({ melee: true });
for (const n of [2, 3, 4]) {
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${n}.glb`) });
  R.ctx.assets.models[`armorPan${n}`] = A.parts.heroOutfitPan1;
}
// time KitClear's own parts: its setup (build, and its time-sliced steps if it has them) and its per-frame update
const T = { build: 0, update: 0 };
const wrap = (name, key) => {
  const f = KitClear.prototype[name];
  if (!f) return;
  KitClear.prototype[name] = function (...a) { const t0 = now(); try { return f.apply(this, a); } finally { T[key] += now() - t0; } };
};
wrap('build', 'build');
wrap('buildStep', 'build');
const upd = KitClear.prototype.update;
KitClear.prototype.update = function (...a) { const b0 = T.build, t0 = now(); try { return upd.apply(this, a); } finally { T.update += now() - t0 - (T.build - b0); } };

reset(R);
for (let i = 0; i < 120; i++) step(R);
const out = { changes: [] };
const START = R.hero.outfit.row;
const order = [['armorPan2', 2], ['armorPan3', 3], ['armorPan4', 4], [START, 1], ['armorPan3', 3]];
for (const [id, rung] of order) {
  // the change: as the armoury hands an outfit over, between two frames
  const c0 = now();
  R.hero.outfit.equip(id); R.hero.loadout.armorId = rung > 1 ? `pan-${rung}` : null;
  const equipMs = now() - c0;
  const frames = [];
  for (let i = 0; i < 90; i++) {
    T.build = 0; T.update = 0;
    const t0 = now();
    step(R);
    const job = !!R.hero.kit.clear?._job;
    frames.push({ ms: now() - t0, build: T.build, update: T.update, job });
  }
  const worst = frames.reduce((a, b) => (b.ms > a.ms ? b : a));
  const worstBuild = Math.max(...frames.map((f) => f.build));
  const buildFrames = frames.filter((f) => f.build > 0).length;
  const worstUpdate = Math.max(...frames.slice(30).map((f) => f.update));
  // (the step-by-step setup: the frames it ran in, counting the one it finished in, and the kit check's worst frame)
  const jobFrames = frames.filter((f) => f.job).length + (frames[0].job || frames.some((f) => f.job) ? 1 : 0);
  const kitWorstMs = Math.max(...frames.map((f) => f.update + f.build));
  out.changes.push({ to: rung, equipMs: +equipMs.toFixed(1), worstFrameMs: +worst.ms.toFixed(1), kitSetupMsInWorstFrame: +worst.build.toFixed(1), kitSetupWorstMs: +worstBuild.toFixed(1), framesWithKitSetup: buildFrames, kitSetupTotalMs: +frames.reduce((s, f) => s + f.build, 0).toFixed(1), kitPerFrameWorstMs: +worstUpdate.toFixed(2), setupFrames: jobFrames, kitWorstFrameMs: +kitWorstMs.toFixed(1), medianFrameMs: +frames.map((f) => f.ms).sort((a, b) => a - b)[45].toFixed(2) });
}
console.log(JSON.stringify(out, null, 1));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
