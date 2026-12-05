/**
 * A103's slope clauses in Node (M4 wave 0, D3): the dressed bench (`bench.mjs`, the real animator and the real `Melee`)
 * on a plane of terrain tilted `--deg` (25 by default, as the page's meleeSlope place), facing uphill, across and
 * downhill, a light and a heavy swing from the guard; the same reads as tools/gates.r5.melee.mjs A103: the lowest tip over
 * the ground in the swing, at the contact (k nearest 0.70 in the strike) and in the 24 guard frames after the swing.
 * Not a gate (the page row is); it shows the frame that fails without a browser.
 *
 *   node tools/gates/hero-sweep/a103-slope-bench.mjs [--deg 25] [--runs 3] [--trace uphill-heavy]
 *
 * Runs after the first step with uneven steps (as lance-rows-bench), each its own seed.
 */
import { makeBench, step, reset } from './bench.mjs';
import { THREE } from './load.mjs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const DEG = Number(flag('--deg', 25)), RUNS = Number(flag('--runs', 3)), TRACE = flag('--trace');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
console.log = quiet;
const { an } = R, M = R.melee, p = R.player;
const G = Math.tan(DEG * Math.PI / 180);
/* the plane rises along world +z by G a metre; uphill is heading 0 */
const N = new THREE.Vector3(0, 1, -G).normalize();
R.ctx.terrain = { getHeight(x, z) { return G * z; }, getNormal(x, z, out) { return (out || new THREE.Vector3()).copy(N); } };
an.ctx.terrain = R.ctx.terrain;
if (M.ctx) M.ctx.terrain = R.ctx.terrain;
const T = R.ctx.terrain;
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }

function oneRun(n) {
  const rand = rng(0xa103 + n * 7919);
  const one = () => { if (!n) { step(R); return; } const dt = (1 - 0.06 * rand()) / 60; if (rand() < 0.12) { step(R, dt / 2); step(R, dt / 2); } else step(R, dt); };
  const out = [];
  for (const [dir, H] of [['uphill', 0], ['across', Math.PI / 2], ['downhill', Math.PI]]) {
    for (const heavy of [false, true]) {
      reset(R);
      for (let i = 0; i < 8; i++) one();
      p.position.set(0, 0, 0); p.velocity.set(0, 0, 0); p.position.y = T.getHeight(0, 0);
      p.heading = H; p.camYaw = H + Math.PI; p.moveSpeed = 0;
      for (let i = 0; i < 10; i++) one();
      M.drawLance(30);
      for (let i = 0; i < 180 && M.stance !== 'ready'; i++) one();
      for (let i = 0; i < 20; i++) one();
      M.combo = 0;
      M.swing({ heavy });
      let seen = false, minAll = 9, cK = null, minAt = null;
      const tr = [];
      for (let i = 0; i < 240; i++) {
        one();
        const d = an.debugMelee(); if (!d) break;
        if (M.stance === 'swing') seen = true;
        const k = M._phaseEnd > 1e-4 ? M._t / M._phaseEnd : 0;
        if (d.stance === 'swing' && d.tipWorld) {
          const u = d.tipWorld[1] - T.getHeight(d.tipWorld[0], d.tipWorld[2]);
          if (u < minAll) { minAll = u; minAt = { i, phase: M.phase, k: +k.toFixed(2) }; }
          if (M.phase === 'strike' && (cK == null || Math.abs(k - 0.70) < Math.abs(cK.k - 0.70))) cK = { k, under: u };
        }
        if (TRACE === `${dir}-${heavy ? 'heavy' : 'light'}`) tr.push({ i, st: d.stance, ph: M.phase, k: +k.toFixed(2), tip: d.tipWorld?.map((x) => +x.toFixed(3)), u: d.tipWorld ? +(d.tipWorld[1] - T.getHeight(d.tipWorld[0], d.tipWorld[2])).toFixed(3) : null, lack: +(d.tipGroundLack ?? 0).toFixed(3) });
        if (seen && !M.active) break;
      }
      let minGuard = 9, gf = 0, gAt = null;
      for (let f = 0; f < 24; f++) {
        one();
        const d = an.debugMelee();
        if (TRACE === `${dir}-${heavy ? 'heavy' : 'light'}`) tr.push({ g: f, st: d?.stance, tip: d?.tipWorld?.map((x) => +x.toFixed(3)), u: d?.tipWorld ? +(d.tipWorld[1] - T.getHeight(d.tipWorld[0], d.tipWorld[2])).toFixed(3) : null, lack: d?.tipGroundLack, lift: d?.tipGroundLift, resid: d?.tipGroundResid, hand: d?.handChar, shaft: d?.shaft, pelvisY: +an.b.pelvis.bone.position.y.toFixed(3) });
        if (!d || !d.tipWorld || d.stance !== 'ready') continue;
        gf++;
        const u = d.tipWorld[1] - T.getHeight(d.tipWorld[0], d.tipWorld[2]);
        if (u < minGuard) { minGuard = u; gAt = f; }
      }
      const row = { dir, beat: heavy ? 'heavy' : 'light-1', atContact: cK ? +cK.under.toFixed(3) : null, minSwing: +minAll.toFixed(3), minAt, guardFrames: gf, guardMin: gf ? +minGuard.toFixed(3) : null, guardAt: gAt };
      row.fail = !(row.atContact > 0) || !(row.minSwing > 0) || !(gf >= 6) || !(row.guardMin > 0);
      out.push(row);
      if (tr.length) console.log(JSON.stringify(tr, null, 0).replace(/\},\{/g, '},\n{'));
    }
  }
  return out;
}
let bad = 0;
for (let n = 0; n < RUNS; n++) {
  const rows = oneRun(n);
  for (const r of rows) { if (r.fail) bad++; console.log(`run ${n} ${r.fail ? 'FAIL' : 'pass'} ${JSON.stringify(r)}`); }
}
console.log(`A103 slope ${DEG} deg in Node: ${bad} failing rows in ${RUNS * 6}`);
