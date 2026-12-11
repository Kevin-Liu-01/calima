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
 *        [--wind 90,6.87] [--heading -2.3562]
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
/* (the wrap's tails against the drawn shaft, FIX LIST 3: `--wind deg,mps` holds the wind on her as handling-bench does (from
 *  `deg` round her from her front, + to her right), `--heading rad` turns her first (F16's films: -2.3562, wind 90,6.87).
 *  Per step: `tailHaft`, the nearest any tail particle comes to the drawn prop's shaft surface (r 0.03 m; negative is in
 *  it), from the drawn prop's own line, not the cloth's capsule; `droop`, the tongues' knot-to-tip line under level (deg;
 *  a tongue stood out level and straight, "a stiff flag", reads near 0)) */
const WIND = flag('--wind') ? flag('--wind').split(',').map(Number) : null;
const HEADING = flag('--heading') !== null ? Number(flag('--heading')) : null;
const TL = await import('./tail-lens.mjs');
const { peekClothRig } = await import('../../../src/entities/anim/cloth/rig.js');
function holdWind() {
  if (!WIND) return;
  const h = R.player.heading || 0, d = WIND[0] * Math.PI / 180, sp = WIND[1];
  const sx = Math.cos(d) * Math.sin(h) - Math.sin(d) * Math.cos(h), sz = Math.cos(d) * Math.cos(h) + Math.sin(d) * Math.sin(h);
  an.wind.x = -sx * sp; an.wind.z = -sz * sp;
}
/** the nearest tail particle to the segment a-b (world), less r */
function tailToShaft(a, b, r = 0.03) {
  const CR = peekClothRig(an);
  if (!CR?.pieces) return null;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz;
  let m = Infinity;
  for (const P of CR.pieces) {
    if (P.kind !== 'tail') continue;
    const x = P.x, ro = P.ro, n = P.n;
    for (let i = 0; i < n; i++) {
      const px = x[i * 3] + (ro ? ro[i * 3] : 0) - a.x, py = x[i * 3 + 1] + (ro ? ro[i * 3 + 1] : 0) - a.y, pz = x[i * 3 + 2] + (ro ? ro[i * 3 + 2] : 0) - a.z;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2));
      const d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r;
      if (d < m) m = d;
    }
  }
  return m;
}
/* (M4 w22: `tailSkin`, the tail as the renderer draws it: the nearest skinned wrap-tail vertex (>= 0.3 of its weight on the
 *  wrap's sash bones, handling-bench's tailVerts) to the drawn held shaft, less the haft's surface (its widest socket,
 *  0.0173 m); negative is a drawn vertex inside the haft) */
let _tM = null, _tI = null;
function tailSkinToShaft(a, b, r = 0.0173) {
  if (!_tM) {
    model.traverse((o) => { if (!_tM && o.isSkinnedMesh && /HairWrap/.test(o.name)) _tM = o; });
    if (!_tM) return null;
    const bn = _tM.skeleton.bones.map((x) => x.name), si = _tM.geometry.attributes.skinIndex, sw = _tM.geometry.attributes.skinWeight;
    _tI = [];
    for (let i = 0; i < si.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(dyn|cl)_wrapSash/.test(bn[si.getComponent(i, k)] || '')) w += sw.getComponent(i, k); if (w >= 0.3) _tI.push(i); }
  }
  _tM.updateMatrixWorld(true);
  const q = new THREE.Vector3(), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1e-12;
  let m = Infinity;
  for (const i of _tI) {
    _tM.getVertexPosition(i, q).applyMatrix4(_tM.matrixWorld);
    const px = q.x - a.x, py = q.y - a.y, pz = q.z - a.z, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2));
    const d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r;
    if (d < m) m = d;
  }
  return m;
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
  if (HEADING !== null) R.player.heading = HEADING;
  const tick = () => { if (s) fwd(s); holdWind(); step(R); };
  for (let i = 0; i < 30; i++) tick();
  M.drawLance();
  for (let i = 0; i < 78; i++) tick();
  M.holsterLance();
  const rows = [];
  let both = 0, bothFar = 0, worstGap = 0, jumpMax = 0, jumpAt = -1, hadLast = false, lastKit = false, handoff = null;
  let tailMin = Infinity, tailAt = -1, droopMin = Infinity, droopAt = -1, skinMin = Infinity, skinAt = -1;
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
    // the tails against the shaft as drawn (the prop while it is drawn, the kit's lance after)
    const th = propOn ? tailToShaft(pB, pT) : kitOn ? tailToShaft(kB, kT) : null;
    if (th !== null && th < tailMin) { tailMin = th; tailAt = i; }
    const tk = propOn ? tailSkinToShaft(pB, pT) : null;
    if (tk !== null && tk < skinMin) { skinMin = tk; skinAt = i; }
    const droops = TL.tailShape(R).map((x) => x.droop);
    if (M.stance === 'holstered' && droops.length) { const dm = Math.min(...droops); if (dm < droopMin) { droopMin = dm; droopAt = i; } }
    rows.push({ sAng, tailHaft: th === null ? null : r4(th), droop: droops, ...(WHY ? { ...why } : {}), i, stance: M.stance, lstance: ml._dbg?.stance, lc: !!ml._lc?.on, letGo: !!ml._letGoOn, own: ml.lanceOwner(), kitOn, propOn, gap: r4(gap), jump: jump === null ? null : r4(jump) });
  }
  p.sprinting = false;
  let sMax = 0, sAt = -1; for (const x of rows) if (x.sAng !== null && x.i > 0 && x.sAng > sMax) { sMax = x.sAng; sAt = x.i; }
  return { gait, tailHaftMin: r4(tailMin), tailHaftAt: tailAt, tailSkinMin: Number.isFinite(skinMin) ? r4(skinMin) : null, tailSkinAt: skinAt, droopMinAfter: droopMin, droopMinAt: droopAt, handoffTipStep: handoff === null ? null : r4(handoff), spineStepMaxDeg: sMax, spineStepAt: sAt, bothSteps: both, bothApartSteps: bothFar, worstGap: r4(worstGap), soloTipJumpMax: r4(jumpMax), soloTipJumpAt: jumpAt, rows };
}

const out = {};
for (const g of GAITS) {
  const r = run(g);
  out[g] = r;
  console.log(`${g.padEnd(7)} both drawn ${String(r.bothSteps).padStart(2)} steps (${r.bothApartSteps} of them >= 0.01 m apart), farthest ${r.worstGap.toFixed(3)} m; one drawn: the hand-off's tip step ${r.handoffTipStep ?? '-'} m, biggest tip step ${r.soloTipJumpMax.toFixed(3)} m (stow step ${r.soloTipJumpAt}); spine_02's biggest turn in a step ${r.spineStepMaxDeg} deg (stow step ${r.spineStepAt}); tails: nearest the shaft ${r.tailHaftMin} m (step ${r.tailHaftAt}), lowest droop once stowed ${r.droopMinAfter} deg (step ${r.droopMinAt}); drawn tail vertex to the held haft's surface ${r.tailSkinMin} m (step ${r.tailSkinAt})`);
  if (TRACE === g) for (const x of r.rows) console.log(JSON.stringify(x));
}
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
