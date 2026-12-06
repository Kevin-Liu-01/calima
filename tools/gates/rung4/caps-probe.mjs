/**
 * M4 w0e: a probe (no grade). Is the cloth's stowed-bow capsule ON while a clip runs? Prints, per clip, the steps it was on
 * and off, and where it sits against the drawn bow.
 *   node tools/gates/rung4/caps-probe.mjs [--only roll,run]
 */
globalThis.__CALIMA_CLOTH = 2;
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { propCaps } = await import('../../../src/entities/anim/cloth/propCaps.js');
const R = await makeBench({ melee: true });
for (const name of (flag('--only') ?? 'idle,roll').split(',')) {
  reset(R);
  let on = 0, off = 0;
  CLIPS[name].run(R, () => { const s = propCaps(R.an).stowBow; if (s.on) on++; else off++; });
  const s = propCaps(R.an).stowBow;
  console.log(name, 'stowBow on', on, 'off', off, 'r', s.r, 'bp.kit', !!R.an._bp?.kit, 'mode', R.an._bp?.mode);
}
