/**
 * M4 w21 grab fix round (the blind judge's FIX LIST 1): TWO LANCES ON HER BACK. On the stow the page draws two lances: the
 * kit's Shepherd's Lance (src/hero/stowkit.js, shown once melee's stance is `holstered`) and melee's held prop (shown by
 * src/hero/index.js while the left fist still has it, `_lc.on`). Filmed at f99d2c66, gSprintBack f126-136.
 *
 * In Node, on the dressed bench (the game's HeroRig, its kit and the real Melee), stepped at 60 Hz: key 2 (drawLance), 1.3 s,
 * B (holsterLance), 1.0 s, at a stand, a walk, a jog and a sprint. Each step it reads what hero/index.js shows: the held
 * prop's `visible` and the kit's lance bit, and, where both are drawn, how far apart the two lances are (butt and tip, m).
 * Also where only one is drawn, how far the drawn lance's tip moves in one step in her frame (m), and on the step the kit's
 * lance takes over from the prop (the hand-off), and spine_02's biggest turn in one step (deg, her frame).
 * The kit's lance is read where it is DRAWN (the line its socket was last posed on this frame), not the carry's solved line.
 *
 *   node tools/gates/hero-sweep/stow-double.mjs [--gaits stand,walk,jog,sprint] [--json out.json] [--trace sprint]
 *
 * Reads only; grades nothing (no bar of its own: "two lances" is any step with both drawn 0.01 m or more apart).
 */
import { writeFileSync } from 'fs';
import { makeBench, step, reset, SPEEDS } from './bench.mjs';
import { THREE } from './load.mjs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const GAITS = (flag('--gaits') || 'stand,walk,jog,sprint').split(',');
const TRACE = flag('--trace');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
console.log = quiet;
const M = R.melee, an = R.an, model = R.model;
// (--why: where the kit's line moves from the layer's, per step: the carry solve, the kick off her legs, the cloth's push)
const WHY = args.includes('--why'), why = {};
if (WHY) {
  const kit = R.hero.kit, c0 = new THREE.Vector3(), c1 = new THREE.Vector3();
  const kk = kit._kickLance.bind(kit); kit._kickLance = (a, dt) => { c0.copy(kit.carry.tip); kk(a, dt); why.kick = +kit.carry.tip.distanceTo(c0).toFixed(4); };
  const cc = kit.clearCloth.bind(kit); kit.clearCloth = (a, dt) => { c1.copy(kit.carry.tip); cc(a, dt); why.clear = +kit.carry.tip.distanceTo(c1).toFixed(4); };
}
const SP = { stand: 0, walk: SPEEDS.walk, jog: SPEEDS.jog, sprint: SPEEDS.sprint };
const fwd = (s) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
const kB = new THREE.Vector3(), kT = new THREE.Vector3(), pB = new THREE.Vector3(), pT = new THREE.Vector3();
// the kit's lance as DRAWN: the line its socket was last posed on (carry.js `_pose`, the last call in the frame), her frame
const dB = new THREE.Vector3(), dT = new THREE.Vector3();
{ const c = R.hero.kit.carry, pose = c._pose.bind(c); c._pose = () => { dB.copy(c.butt); dT.copy(c.tip); pose(); }; }
const lastT = new THREE.Vector3(), lT = new THREE.Vector3(), inv = new THREE.Matrix4();
const r4 = (v) => +v.toFixed(4);
const _l0 = new THREE.Vector3(), _l1 = new THREE.Vector3();
const pLen = (sp, ml) => { sp.updateWorldMatrix(true, false); _l0.set(0, 0, 0).applyMatrix4(sp.matrixWorld); return _l1.set(0, 0, ml._localLen).applyMatrix4(sp.matrixWorld).distanceTo(_l0); };

function run(gait) {
  reset(R);
  const p = R.player, s = SP[gait];
  p.sprinting = gait === 'sprint'; p.crouching = false;
  const tick = () => { if (s) fwd(s); step(R); };
  for (let i = 0; i < 30; i++) tick();
  M.drawLance();
  for (let i = 0; i < 78; i++) tick();
  M.holsterLance();
  const rows = [];
  let both = 0, bothFar = 0, worstGap = 0, jumpMax = 0, jumpAt = -1, hadLast = false, lastKit = false, handoff = null;
  const sq = new THREE.Quaternion(), sq0 = new THREE.Quaternion(), mq = new THREE.Quaternion();
  for (let i = 0; i < 60; i++) {
    why.kick = why.clear = 0;
    tick();
    const ml = an.melee, sp = ml?.lance, kit = R.hero.kit;
    const kitOn = !(kit.hidden & 1), propOn = !!sp?.visible;
    const m = model.matrixWorld;
    kB.copy(dB).applyMatrix4(m); kT.copy(dT).applyMatrix4(m);
    // (the carry's butt-to-tip is 1.521 m, the prop's 1.550: the kit's tip is read at the prop's length along its own line)
    kT.sub(kB).setLength(ml._localLen * (sp.scale.z || 1) > 0 ? pLen(sp, ml) : 1.55).add(kB);
    sp.updateWorldMatrix(true, false);
    pB.set(0, 0, 0).applyMatrix4(sp.matrixWorld); pT.set(0, 0, ml._localLen).applyMatrix4(sp.matrixWorld);
    const gap = Math.max(kB.distanceTo(pB), kT.distanceTo(pT));
    // the drawn lance's tip this step (the kit's when only it is drawn, the prop's when only it is), its move from the last
    // step's drawn tip, in her frame
    let jump = null;
    if (kitOn !== propOn) {
      // (in her frame: her run and her turn taken out)
      const t = (kitOn ? lT.copy(kT) : lT.copy(pT)).applyMatrix4(inv.copy(m).invert());
      if (hadLast) { jump = t.distanceTo(lastT); if (jump > jumpMax) { jumpMax = jump; jumpAt = i; } if (kitOn && !lastKit) handoff = jump; }
      lastT.copy(t); hadLast = true; lastKit = kitOn;
    } else hadLast = false;
    if (kitOn && propOn) { both++; if (gap >= 0.01) bothFar++; if (gap > worstGap) worstGap = gap; }
    // spine_02's turn in this step, in her frame (the trunk carries the stowed lance)
    const sb = an.b.spine2.bone; sb.updateWorldMatrix(true, false);
    sb.getWorldQuaternion(sq); model.getWorldQuaternion(mq); sq.premultiply(mq.invert());
    const sAng = i > 0 ? +(2 * Math.acos(Math.min(1, Math.abs(sq.dot(sq0)))) * 180 / Math.PI).toFixed(2) : null; sq0.copy(sq);
    rows.push({ sAng, ...(WHY ? { ...why } : {}), i, stance: M.stance, lstance: ml._dbg?.stance, lc: !!ml._lc?.on, letGo: !!ml._letGoOn, own: ml.lanceOwner(), kitOn, propOn, gap: r4(gap), jump: jump === null ? null : r4(jump) });
  }
  p.sprinting = false;
  let sMax = 0, sAt = -1; for (const x of rows) if (x.sAng !== null && x.i > 0 && x.sAng > sMax) { sMax = x.sAng; sAt = x.i; }
  return { gait, handoffTipStep: handoff === null ? null : r4(handoff), spineStepMaxDeg: sMax, spineStepAt: sAt, bothSteps: both, bothApartSteps: bothFar, worstGap: r4(worstGap), soloTipJumpMax: r4(jumpMax), soloTipJumpAt: jumpAt, rows };
}

const out = {};
for (const g of GAITS) {
  const r = run(g);
  out[g] = r;
  console.log(`${g.padEnd(7)} both drawn ${String(r.bothSteps).padStart(2)} steps (${r.bothApartSteps} of them >= 0.01 m apart), farthest ${r.worstGap.toFixed(3)} m; one drawn: the hand-off's tip step ${r.handoffTipStep ?? '-'} m, biggest tip step ${r.soloTipJumpMax.toFixed(3)} m (stow step ${r.soloTipJumpAt}); spine_02's biggest turn in a step ${r.spineStepMaxDeg} deg (stow step ${r.spineStepAt})`);
  if (TRACE === g) for (const x of r.rows) console.log(JSON.stringify(x));
}
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
