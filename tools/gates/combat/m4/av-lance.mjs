/**
 * M4 area G-a: the Counterweight Lance's handling rows in Node (AV2 "Kevin's bars" and AV4's clock), on the dressed
 * bench (tools/gates/hero-sweep/bench.mjs: Brea's real animator, the hero rig, the real `Melee`, 60 Hz, no browser; the
 * old melee-body bench samples no swing at this tree), the Shepherd's Lance beside it on the same bench.
 *
 *   node tools/gates/combat/m4/av-lance.mjs [--json out.json]
 *
 * For each lance (shepherd, counterweight: `melee.lance.setVariant`, so the swing reads the variant's heavyTime exactly as
 * the game does; the bench's prop has no mesh, and the Counterweight's GLB carries the family's marks, 20 % and 55 % of
 * 1.55 m, so the hands' sockets are the same) and each beat (the heavy from the guard, the heavy by the held press, the
 * three lights):
 *   AV2 palms   both palms within 0.05 m of their sockets (right on `grip`, left on `grip2`) at the worst step of the
 *               windup, the contact and the follow-through (melee-body/measure.mjs, the M1.3d bars: the lance rows' bars)
 *   AV2 head    0 steps with a hand behind her head: every step, every point of each hand (the wrist, the palm, every
 *               finger joint and tip) and of each forearm (11 points), read as tools/gates/hero-sweep/elbow-plane.mjs
 *               reads it (R-M4-90): her head the rig's keep-out ellipsoid (`an.skull`), in her own level frame and the
 *               head's level heading; a point fails if it is inside the head's width, above her chin and shoulder line,
 *               and behind the back of the head's outline. The head's own tipped frame (elbow-plane's third) is not read
 *               here (this bench logs no head axes): stated.
 *   AV4 clock   the heavy's wind-up (swing start to the strike phase) and the whole swing, read off melee's own phases;
 *               the Counterweight's over the Shepherd's against weapons.js LATE_VARIANTS.counterweight.heavyTime +-5 %
 *   hip lead    reported (the M1.3d bar: the hips lead the shoulders by >= 0.040 s)
 */
import { writeFileSync } from 'node:fs';
import { makeBench, step as benchStep, reset as benchReset } from '../../hero-sweep/bench.mjs';
import { buildMeleeMeasure, BARS } from '../../melee-body/measure.mjs';
import { THREE } from '../../hero-sweep/load.mjs';
import { LATE_VARIANTS } from '../../../../src/combat/weapons.js';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

const quiet = console.log, qw = console.warn; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
console.log = quiet; console.warn = qw;
const step = (RR) => benchStep(RR, 1 / 60);
const M = buildMeleeMeasure({ an: R.an, model: R.model, melee: R.melee, marks: () => R.melee.lance }, THREE);
const an = R.an, b = an.b, model = R.model;
const _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3();
const ch = (bone) => { bone.getWorldPosition(_v); return _v.applyMatrix4(_inv).toArray(); };
const sub = (a, c) => a.map((x, i) => x - c[i]), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const lerp = (a, c, t) => a.map((x, i) => x + (c[i] - x) * t);

/** The worst depth behind her head this step (m; > 0 fails), elbow-plane.mjs's hand and forearm clause. */
function headDepth(out) {
  model.updateMatrixWorld(true);
  _inv.copy(model.matrixWorld).invert();
  const Rr = an.skull(_c, _f);
  const C = _c.toArray(), RR = [Rr.x, Rr.y, Rr.z];
  const shL = ch(b.upArmL.bone), shR = ch(b.upArmR.bone);
  const floor = Math.max(C[1] - RR[1], Math.min(shL[1], shR[1]));
  const hf = nrm([_f.x, 0, _f.z]);
  const frames = [['body', [1, 0, 0], [0, 0, 1]], ['level', [hf[2], 0, -hf[0]], hf]];
  for (const s of ['L', 'R']) {
    const hand = s === 'L' ? b.handL.bone : b.handR.bone, elbow = s === 'L' ? b.loArmL.bone : b.loArmR.bone;
    const w = ch(hand), e = ch(elbow);
    const pts = [w];
    for (const fb of (s === 'L' ? an._fingerL : an._fingerR) || []) pts.push(ch(fb.bone));
    for (let k = 0; k <= 10; k++) pts.push(lerp(e, w, k / 10));
    for (const [fn, X, F] of frames) for (const p of pts) {
      const d = sub(p, C), lat = dot(d, X), fwd = dot(d, F);
      const m = Math.min(RR[0] - Math.abs(lat), p[1] - floor, -fwd - RR[2] * Math.sqrt(Math.max(0, 1 - (lat / RR[0]) ** 2)));
      if (m > out.m) { out.m = m; out.side = s; out.frame = fn; }
    }
  }
}

function reset() {
  R.ctx.input.mouse.buttons = 0; R.ctx.input.keys.clear();
  benchReset(R);
  R.melee.drawLance(30);
  for (let i = 0; i < 180 && R.melee.stance !== 'ready'; i++) step(R);
  for (let i = 0; i < 30; i++) step(R);
}

/** Run one beat from the guard; `fire()` starts it. Returns the measure's swing, the clock and the head read. */
function beat(id, fire, heavy) {
  reset();
  M.begin();
  const mel = R.melee, head = { m: -9, side: null, frame: null, steps: 0 };
  let contactT = null, wasStruck = false, began = false, t0 = null, tStrike = null, tEnd = null, n = 0;
  fire();
  const dbg = [];
  while (n++ < 4 * 60) {
    if (mel.stance === 'swing' && t0 == null) t0 = R.t;
    step(R);
    M.sample(R.t);
    { const d = an.debugMelee?.(); if (d) dbg.push({ stance: d.stance, phase: d.phase, beat: d.beat, k: mel._phaseEnd > 1e-4 ? mel._t / mel._phaseEnd : 0, lp: d.leftPalmToHaft }); }
    const h = { m: -9 }; headDepth(h);
    if (h.m > 0) head.steps++;
    if (h.m > head.m) Object.assign(head, { m: h.m, side: h.side, frame: h.frame });
    if (mel.stance === 'swing') { began = true; if (t0 == null) t0 = R.t; }
    if (tStrike == null && mel.phase === 'strike') tStrike = R.t;
    if (contactT == null && mel.phase === 'strike' && mel._struck && !wasStruck) contactT = R.t;
    wasStruck = mel._struck && mel.phase === 'strike';
    if (began && !mel.active && mel.stance !== 'swing') { tEnd = R.t; break; }
  }
  for (let i = 0; i < 15; i++) { step(R); M.sample(R.t); const h = { m: -9 }; headDepth(h); if (h.m > 0) head.steps++; if (h.m > head.m) Object.assign(head, { m: h.m, side: h.side, frame: h.frame }); }
  const sw = M.swing(id, contactT);
  const P = sw?.palms;
  let worst = P ? Math.max(...['windup', 'contact', 'follow'].map((w) => Math.max(P[w].rightSocket ?? 9, P[w].leftSocket ?? 9))) : null;
  if (!heavy) {
    /* a light is not two-handed all through: the lance rows' A101 clause (lance-rows-bench.mjs, gates.r5.melee.mjs): the
     * left palm within 0.05 m of the haft in the swing's two-hand window (past 0.58 of the windup; light-3 its windup
     * 0.30-0.58) and back in the ready; the right fist is on its socket by construction (the prop is parented to it) */
    const label = id;
    const two = dbg.filter((x) => (x.stance === 'swing' && !(x.phase === 'windup' && x.k < 0.58) && x.beat !== 'light-3')
      || (x.beat === 'light-3' && x.phase === 'windup' && x.k >= 0.30 && x.k <= 0.58) || (x.stance === 'ready' && label !== 'light-3'));
    worst = two.length ? Math.max(...two.map((x) => x.lp ?? 9)) : null;
  }
  return {
    beat: id, heavy, windupS: t0 != null && tStrike != null ? +(tStrike - t0).toFixed(3) : null, swingS: t0 != null && tEnd != null ? +(tEnd - t0).toFixed(3) : null,
    palmsWorst: worst != null ? +worst.toFixed(4) : null, palmsPass: worst != null && worst <= BARS.palm,
    palms: P ? Object.fromEntries(['windup', 'contact', 'follow'].map((w) => [w, { R: +(P[w].rightSocket ?? NaN).toFixed(4), L: +(P[w].leftSocket ?? NaN).toFixed(4) }])) : null,
    hipLead: sw?.leadHalf != null ? +sw.leadHalf.toFixed(3) : null,
    headWorst: +head.m.toFixed(4), headSteps: head.steps, headSide: head.side, headFrame: head.frame, headPass: head.steps === 0,
  };
}

const out = { bars: { palmLights: 'A101: left palm <= 0.05 m to the haft in the two-hand window', palm: BARS.palm, hipLead: BARS.hipLead, head: '0 steps with a hand or forearm point behind her head (elbow-plane.mjs region; body and level frames)' }, lances: {} };
for (const v of ['shepherd', 'counterweight']) {
  await R.melee.lance.setVariant(v);
  const rows = [];
  rows.push(beat('heavy', () => R.melee.swing({ heavy: true }), true));
  // (the held press: LMB held 0.7 s, then let go, as melee-body's heavyHold)
  rows.push((() => {
    reset(); M.begin();
    const mel = R.melee, head = { m: -9, steps: 0, side: null, frame: null };
    R.ctx.input.mouse.buttons |= 1;
    let t0 = null, tStrike = null, contactT = null, wasStruck = false, began = false, tEnd = null;
    for (let n = 0; n < 4 * 60; n++) {
      if (n === 42) R.ctx.input.mouse.buttons &= ~1;
      step(R); M.sample(R.t);
      const h = { m: -9 }; headDepth(h); if (h.m > 0) head.steps++; if (h.m > head.m) Object.assign(head, { m: h.m, side: h.side, frame: h.frame });
      if (mel.stance === 'swing') { began = true; if (t0 == null) t0 = R.t; }
      if (tStrike == null && mel.heavy && mel.phase === 'strike') tStrike = R.t;
      if (contactT == null && mel.phase === 'strike' && mel._struck && !wasStruck) contactT = R.t;
      wasStruck = mel._struck && mel.phase === 'strike';
      if (began && n > 42 && !mel.active && mel.stance !== 'swing') { tEnd = R.t; break; }
    }
    const sw = M.swing('heavy', contactT), P = sw?.palms;
    const worst = P ? Math.max(...['windup', 'contact', 'follow'].map((w) => Math.max(P[w].rightSocket ?? 9, P[w].leftSocket ?? 9))) : null;
    return { beat: 'heavyHold', heavy: true, windupS: null, swingS: t0 != null && tEnd != null ? +(tEnd - t0).toFixed(3) : null, palmsWorst: worst != null ? +worst.toFixed(4) : null, palmsPass: worst != null && worst <= BARS.palm,
      hipLead: sw?.leadHalf != null ? +sw.leadHalf.toFixed(3) : null, headWorst: +head.m.toFixed(4), headSteps: head.steps, headSide: head.side, headFrame: head.frame, headPass: head.steps === 0 };
  })());
  for (const i of [0, 1, 2]) rows.push(beat(`light-${i + 1}`, () => { R.melee.combo = i; R.melee._comboT = 1; R.melee.swing({ heavy: false }); }, false));
  out.lances[v] = rows;
}
const S = out.lances.shepherd[0], C = out.lances.counterweight[0];
out.AV4clock = { windupS: [S.windupS, C.windupS], x: S.windupS && C.windupS ? +(C.windupS / S.windupS).toFixed(3) : null, stated: LATE_VARIANTS.counterweight.heavyTime };
out.AV4clock.pass = out.AV4clock.x != null && Math.abs(out.AV4clock.x / out.AV4clock.stated - 1) <= 0.05;
const cw = out.lances.counterweight;
out.AV2 = { palmsPass: cw.every((r) => r.palmsPass), headPass: cw.every((r) => r.headPass), headSteps: cw.reduce((a, r) => a + r.headSteps, 0) };
out.AV2.pass = out.AV2.palmsPass && out.AV2.headPass;

const P = (x) => (x ? 'PASS' : 'FAIL');
for (const [v, rows] of Object.entries(out.lances)) for (const r of rows) {
  console.log(`${v.padEnd(13)} ${r.beat.padEnd(9)} palms ${P(r.palmsPass)} worst ${r.palmsWorst} m | head ${P(r.headPass)} ${r.headSteps} steps, deepest ${r.headWorst} m ${r.headSide ?? ''} ${r.headFrame ?? ''} | wind-up ${r.windupS ?? '-'} s, swing ${r.swingS ?? '-'} s | hip lead ${r.hipLead ?? '-'} s`);
}
console.log(`AV2  ${P(out.AV2.pass)} Counterweight: palms on their sockets every beat ${P(out.AV2.palmsPass)}; hands behind her head ${out.AV2.headSteps} steps`);
console.log(`AV4  ${P(out.AV4clock.pass)} heavy wind-up on the bench ${out.AV4clock.windupS.join(' -> ')} s (x${out.AV4clock.x}; stated x${out.AV4clock.stated})`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
