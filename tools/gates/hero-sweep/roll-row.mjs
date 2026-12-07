/**
 * M4 w0e (ruling R-M4-4b, Dec 5, provisional): THE DODGE ROLL ROW, in Node. The roll must read as a shoulder roll
 * (she drops low, tucks, rolls across her back on the diagonal, comes up on her feet), not a flat dive with a
 * head-down pop. The page twin is the `A-roll-shape` row in tools/gates.mjs (same numbers, read in Chrome).
 *
 * The roll runs as player.js runs it: her root moves along the animator's own `rollProgress` curve times 3.4 m. A
 * roll from a walk, a run or a sprint is cut into the gait 0.55 s in (player.js DODGE_CANCEL), and she runs on out of
 * it; a roll standing or crouched runs its whole 0.82 s. Bars, on every step of the roll:
 *   - headUnderHipsM: while BOTH feet are off the ground (each foot's lowest joint more than FEET_OFF over where it
 *     stands at rest), how far her head joint stood under her hip joint. Bar: <= 0 (her head never lower than her
 *     hips while her feet are off the ground).
 *   - kitUnderM: the stowed kit's lowest vertex (bow, lance, quiver) under the ground. Bar: <= 0.05 m.
 *   - bodyUnderM: her own lowest point (body, outfit and cloth; every 5th skinned vertex) under the ground, k 0.1 to the
 *     end. Bar: <= 0.05 m.
 *   - arms: behind-head and head-plane steps (measure.mjs) and the rung row's wrist clause. Bar: 0 (never an arm or a
 *     hand behind her head).
 *   - kitLegGapM: the kept row A-stow-clearance's dodge clause (each stowed piece's bottom 6 % to the calf and heel
 *     capsules). Bar: >= 0.05 m.
 *   - feet at the hand-over: when a moving roll is cut into the gait (and at the end of a standing roll) both feet on
 *     the ground (lowest joint within FEET_OFF of rest) and her trunk within UP_BAR deg of upright. Bar: both.
 * Reported (the shape, so a person can see what kind of roll it is):
 *   - diveM: in k 0.1-0.4, the most her lowest point stood over the ground (a dive through the air reads high).
 *   - contact: the joints she rolls over, in order (the lowest of her joint balls while her body is on the ground):
 *     a shoulder roll reads like "upArmR > spine3 > spine2 > spine1 > pelvis" (one shoulder to the other hip).
 *   - trunkTiltDeg: the most her trunk line (hips to chest) leaned off upright.
 *   - firstTouch (R-M4-10, graded): the k at which each part of her first comes within TOUCH m of the ground (head =
 *     skull and neck; shoulderL = left collarbone and upper arm; shoulderBackL = the back of her left shoulder, see SH_R;
 *     forearmL = left forearm and hand; knees). Bar: her left
 *     shoulder or forearm touches before her head, and her head never touches first. `atK` gives each part's height and
 *     what the ground pass did at k 0.20, 0.245 and 0.28, the same as the page row (tools/gates/roll-shape.mjs).
 *   - distM, iframes: the roll's distance (whole and cut) and its invulnerable window, from player.js.
 *
 *   node tools/gates/hero-sweep/roll-row.mjs [--rung 1..4] [--only stand,walk,run,sprint,crouch] [--json out.json]
 *        [--strip out.png [--strip-run stand]]   (a strip of side-on and 3/4 pictures of her points, every 4th step)
 *        [--strip-ks 0.1,0.2,0.28,...]           (...or at these k only: the film strips' k, so the two can be set side by side)
 */
import path from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { makeBench, step, reset, SPEEDS } from './bench.mjs';
import { buildSweep } from './measure.mjs';
import { THREE } from './load.mjs';
import { makeStrip } from './png-strip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ONLY = (flag('--only') || 'stand,walk,run,sprint,crouch').split(',');
const RUNG = +(flag('--rung') ?? 1);
const STRIP = flag('--strip'), STRIP_RUN = flag('--strip-run', 'stand'), STRIP_EVERY = +flag('--strip-every', 3), STRIP_TO = +flag('--strip-to', 0.9);
const STRIP_VIEW = flag('--strip-view', 'both');
const TRACE = args.includes('--trace');
const STRIP_KS = flag('--strip-ks') ? flag('--strip-ks').split(',').map(Number) : null;
const KIT_BAR = 0.05, BODY_BAR = 0.05, LEG_BAR = 0.05, FEET_OFF = 0.06, UP_BAR = 35, TOUCH = 0.03, KNEE_R = 0.12;

// (the roll's clock and distance, read from player.js so the row follows the game)
const PJ = readFileSync(path.join(ROOT, 'src/entities/player.js'), 'utf8');
const pc = (n) => +new RegExp(`const ${n} = ([0-9.]+)`).exec(PJ)[1];
const DODGE_T = pc('DODGE_T'), DODGE_DIST = pc('DODGE_DIST'), DODGE_CANCEL = pc('DODGE_CANCEL'), IF_IN = pc('IFRAME_IN'), IF_OUT = pc('IFRAME_OUT');

const R = await makeBench({ melee: true });
// (a tuning aid: ROLL_KEYS=<file.json> lays those keys over shoulderRoll.js's ROLL2 for this run only)
if (process.env.ROLL_KEYS) { const { ROLL2 } = await import(path.join(ROOT, 'src/entities/anim/shoulderRoll.js')); Object.assign(ROLL2, JSON.parse(readFileSync(process.env.ROLL_KEYS, 'utf8'))); }
// (...and ROLL_POSES=<file.json> lays those values over the hand-keyed poses, { "0.28": { "wheel": 150 }, ... })
if (process.env.ROLL_POSES) { const S = await import(path.join(ROOT, 'src/entities/anim/shoulderRoll.js')); for (const [k, v] of Object.entries(JSON.parse(readFileSync(process.env.ROLL_POSES, 'utf8')))) S.ROLL_POSES[k] = { ...(S.ROLL_POSES[k] || {}), ...v }; S.buildRoll(); }
if (RUNG > 1) {
  const { loadDressed } = await import('./load.mjs');
  const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
  for (let i = 0; i < 30; i++) step(R);
}
const M = buildSweep(R, THREE);
// (--trace: count the animator's roll arm guards each step, so a person sees when a guard moved an arm)
const GUARD = { crown: 0, arm: 0 };
if (args.includes('--trace')) for (const [fn, key] of [['_rollCrownGuard', 'crown'], ['_rollArmGuard', 'arm']]) {
  const f = R.an[fn]; if (typeof f === 'function') R.an[fn] = function (...a) { const r = f.apply(this, a); if (r) GUARD[key]++; return r; };
}
const { PIECE } = await import(path.join(ROOT, 'src/hero/stowkit.js'));
const p = R.player, an = R.an, b = an.b;
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
const W = (e, v = new THREE.Vector3()) => e.bone.getWorldPosition(v);

const _v = new THREE.Vector3();
/** every kit vertex (step `st`), world, with its piece; and every body vertex */
function kitPts(st, fn) {
  const kit = R.hero.kit, m = kit?.meshes?.[0];
  if (!m) return;
  const P = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position'), hide = kit.hidden || 0;
  for (let i = 0; i < pos.count; i += st) {
    const pcb = Math.round(P.getX(i));
    if (!(pcb & (PIECE.bow | PIECE.lance | PIECE.quiver)) || (pcb & hide)) continue;
    m.getVertexPosition(i, _v); m.localToWorld(_v); fn(_v, pcb);
  }
}
/* (the kept row A-stow-clearance's dodge clause, in Node: each stowed piece's lowest points (the bottom 6 % of its bind
 *  height; the lance read even when hidden, as the page row does) >= 0.05 m from both calf/heel capsules: calf joint to
 *  foot joint r 0.05, foot joint to ball joint r 0.04) */
let LOW = null;
const _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sc = new THREE.Vector3(), _sq = new THREE.Vector3();
const segPt = (q, A, B) => { _sq.copy(B).sub(A); const t = Math.max(0, Math.min(1, _sc.copy(q).sub(A).dot(_sq) / Math.max(1e-9, _sq.lengthSq()))); return _sc.copy(A).addScaledVector(_sq, t).distanceTo(q); };
function legGap() {
  const kit = R.hero.kit, m = kit?.meshes?.[0];
  if (!m) return { gap: 9, piece: null };
  const P = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position');
  if (!LOW) {
    LOW = {};
    for (const [name, bit] of [['lance', 1], ['bow', 2], ['quiver', 4]]) {
      let lo = 9, hi = -9; const ids = [];
      for (let i = 0; i < pos.count; i++) { if ((Math.round(P.getX(i)) & bit) === 0) continue; const y = pos.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
      const cut = lo + (hi - lo) * 0.06;
      for (let i = 0; i < pos.count; i++) { if ((Math.round(P.getX(i)) & bit) !== 0 && pos.getY(i) <= cut) ids.push(i); }
      LOW[name] = [bit, ids];
    }
  }
  m.updateMatrixWorld(true);
  let gap = 9, piece = null;
  const legs = [[b.calfL, b.footL, b.ballL], [b.calfR, b.footR, b.ballR]].map(([c, f, l]) => [W(c), W(f), l ? W(l) : null]);
  for (const [name, [bit, ids]] of Object.entries(LOW)) {
    if (name !== 'lance' && ((kit.hidden || 0) & bit)) continue;
    for (const i of ids) {
      m.getVertexPosition(i, _v); m.localToWorld(_v);
      for (const [A, B, C] of legs) {
        let d = segPt(_v, A, B) - 0.05;
        if (C) d = Math.min(d, segPt(_v, B, C) - 0.04);
        if (d < gap) { gap = d; piece = name; }
      }
    }
  }
  return { gap, piece };
}
let BODY = null;
function bodyPts(st, fn) {
  if (!BODY) { BODY = []; R.model.traverse((o) => { if (o.isSkinnedMesh && !R.hero.kit?.meshes?.includes(o)) BODY.push(o); }); }
  for (const m of BODY) {
    if (!m.visible) continue;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i += st) { m.getVertexPosition(i, _v); m.localToWorld(_v); fn(_v, m, i); }
  }
}
/** (the name of the bone a skinned vertex follows most) */
function boneOf(m, i) {
  const si = m?.geometry.getAttribute('skinIndex'), sw = m?.geometry.getAttribute('skinWeight');
  if (!si || !sw) return '';
  let best = 0, bw = -1;
  for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; best = si.getComponent(i, c); } }
  return m.skeleton.bones[best]?.name || '';
}
/** (R-M4-20: cloth that hangs loose, the cloth panels and the coat's skirts: not her body for the lowGap bar. A panel
 *  hanging to the ground under her does not hold her up) */
const LOOSE = /^(cl_|coat|dyn_)/;
/** (the bone a skinned vertex follows most: says which part of her went under the ground) */
function whoOf(m, i) {
  const si = m?.geometry.getAttribute('skinIndex'), sw = m?.geometry.getAttribute('skinWeight');
  if (!si || !sw) return m?.name ?? null;
  let best = 0, bw = -1;
  for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; best = si.getComponent(i, c); } }
  return `${m.name}/${m.skeleton.bones[best]?.name}`;
}
/** the rung row's clause (row.mjs `bars`): a wrist behind the head's front plane and at or over her lower shoulder */
function worldBar() {
  const hg = M.hangCheck();
  for (const s of ['l', 'r']) {
    if (!hg[s] || hg[s].front > 0) continue;
    const hand = W(s === 'l' ? b.handL : b.handR).y;
    if (hand >= Math.min(W(b.upArmL).y, W(b.upArmR).y)) return s;
  }
  return false;
}
/* (her parts for the first touch: each vertex goes with the bone it follows most; every 3rd vertex) */
const PARTS = { head: /^(Head|neck_01)$/, shoulderL: /^(clavicle_l|upperarm_l)$/, forearmL: /^(lowerarm_l|hand_l|.*_0\d_l|.*leaf_l)$/, knees: /^(thigh_[lr]|calf_[lr])$/, shoulderBackL: null };
/* (M4 w0g fix round: `shoulderBackL`, the back of her left shoulder: every point of her body and clothes that stands
 *  within SH_R m of her left shoulder joint when she stands (her bind pose), except her head, neck and the arm below the
 *  elbow. The outfit's shoulder piece is moved by her upper back (spine_03), not her collarbone, so `shoulderL` did not
 *  see it: in the roll it is that piece, 0.12 m left of and 0.10 m behind the shoulder joint, that meets the ground) */
const SH_R = 0.18, SH_NOT = /^(Head|neck_0\d|lowerarm_l|hand_l|.*_0\d_l|.*leaf_l)$/;
const _shB = new THREE.Vector3(), _shM = new THREE.Matrix4();
let PART_IX = null;
function partLows() {
  if (!PART_IX) {
    PART_IX = [];
    R.model.traverse((o) => {
      if (!o.isSkinnedMesh || R.hero.kit?.meshes?.includes(o)) return;
      const si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight'), P = o.geometry.getAttribute('position'), g = {};
      for (const k in PARTS) g[k] = [];
      if (si && sw) for (let i = 0; i < P.count; i += 3) {
        let bi = 0, bw = -1;
        for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
        const n = o.skeleton.bones[bi]?.name || '';
        for (const k in PARTS) if (PARTS[k] && PARTS[k].test(n)) g[k].push(i);
      }
      // (the back of the left shoulder: by where each point stands in her bind pose)
      const ua = o.skeleton.bones.findIndex((e) => /^upperarm_l/.test(e.name));
      if (ua >= 0 && si && sw) {
        _shM.copy(o.skeleton.boneInverses[ua]).invert(); const J = new THREE.Vector3().setFromMatrixPosition(_shM);
        for (let i = 0; i < P.count; i += 3) {
          let bi = 0, bw = -1;
          for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
          if (SH_NOT.test(o.skeleton.bones[bi]?.name || '')) continue;
          if (_shB.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).distanceTo(J) <= SH_R) g.shoulderBackL.push(i);
        }
      }
      PART_IX.push([o, g]);
    });
  }
  const out = {};
  for (const k in PARTS) out[k] = 9;
  // (the knees: only the thigh and shin points within KNEE_R of a knee joint, so a boot's top or a calf near the ankle
  //  standing on the ground does not read as a knee down)
  const kn = [W(b.calfL), W(b.calfR)];
  for (const [o, g] of PART_IX) { if (!o.visible) continue; for (const k in g) for (const i of g[k]) { o.getVertexPosition(i, _v); o.localToWorld(_v); if (k === 'knees' && _v.distanceTo(kn[0]) > KNEE_R && _v.distanceTo(kn[1]) > KNEE_R) continue; if (_v.y < out[k]) out[k] = _v.y; } }
  for (const k in out) out[k] = +(out[k] - p.position.y).toFixed(3);
  return out;
}
const AT_K = [0.2, 0.245, 0.28];
const FILM_K = [0.1, 0.2, 0.28, 0.36, 0.44, 0.52, 0.62, 0.75];
const tiltDeg = () => { const u = W(b.spine3).sub(W(b.pelvis)).normalize(); return Math.acos(Math.max(-1, Math.min(1, u.y))) * 180 / Math.PI; };
// (the contact's joints: the roll's own ball table, locomotionDriver.js ROLL_BODY, plus the head)
const BALLS = [['pelvis', 0.13], ['spine1', 0.13], ['spine2', 0.14], ['spine3', 0.15], ['upArmL', 0.07], ['upArmR', 0.07],
  ['loArmL', 0.05], ['loArmR', 0.05], ['handL', 0.05], ['handR', 0.05], ['thighL', 0.1], ['thighR', 0.1], ['calfL', 0.09], ['calfR', 0.09],
  ['footL', 0.06], ['footR', 0.06], ['head', 0.11]];

/* (R-M4-20, Dec 6: four more bars.
 *  - jointStepDeg: the most any joint turns in one 60 Hz step (its own turn against its parent), through the roll and
 *    the JOINT_AFTER steps after it. Bar: <= JOINT_BAR (no pose jump).
 *  - lowGapM: from k LOW_K[0] to LOW_K[1], the most her lowest point (body and outfit, and the kit packed on her back
 *    (R-M4-30); not the loose cloth panels, LOOSE) stood over the ground. Bar: <= LOW_BAR (she lies on the ground, she does not float on her kit).
 *  - kitOffBackM: the most a kit point that lies on her back when she stands (within KIT_OFF_BAR of her trunk then)
 *    stood off her trunk in the roll; kitSplayM: the most any kit point moved further off her trunk than it stands.
 *    Both bars: <= KIT_OFF_BAR (bow, lance and quiver stay packed; they do not splay).
 *  - shoulderFirst: her left shoulder (the joint's own part or the back of it) comes within TOUCH of the ground before
 *    her head, her left forearm and her knees do. Bar: yes) */
const JOINT_BAR = 25, JOINT_AFTER = 24, LOW_K = [0.26, 0.38], LOW_BAR = 0.06, KIT_OFF_BAR = 0.15;
const JOINTS = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head', 'clavL', 'clavR', 'upArmL', 'upArmR', 'loArmL', 'loArmR', 'handL', 'handR', 'thighL', 'thighR', 'calfL', 'calfR', 'footL', 'footR'];
const jPrev = new Map();
/** (the most any joint turned since the last call, deg, and which) */
const TJ = flag('--trace-joint');
let TJD = 0;
function jointStep() {
  let worst = 0, who = null;
  for (const key of JOINTS) {
    const e = b[key]; if (!e) continue;
    const q = e.bone.quaternion, q0 = jPrev.get(key);
    if (q0) { const d = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(q)))) * 180 / Math.PI; if (key === TJ) TJD = d; if (d > worst) { worst = d; who = key; } q0.copy(q); }
    else jPrev.set(key, q.clone());
  }
  return [worst, who];
}
/* (the kit against her trunk: her trunk's points (body and outfit, the pelvis, spine, neck and collarbones, every 4th);
 *  the kit's points (bow, lance, quiver, every 4th)) */
const TRUNK_BONE = /^(pelvis|spine_0\d|neck_01|clavicle_[lr])$/;
let TRUNK = null, KIT_IX = null, KIT_REST = null;
function trunkPts() {
  if (!TRUNK) {
    TRUNK = [];
    R.model.traverse((o) => {
      if (!o.isSkinnedMesh || R.hero.kit?.meshes?.includes(o)) return;
      const si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight'), P = o.geometry.getAttribute('position'), ix = [];
      if (si && sw) for (let i = 0; i < P.count; i += 4) {
        let bi = 0, bw = -1;
        for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
        if (TRUNK_BONE.test(o.skeleton.bones[bi]?.name || '')) ix.push(i);
      }
      if (ix.length) TRUNK.push([o, ix]);
    });
  }
  const out = [];
  for (const [o, ix] of TRUNK) { if (!o.visible) continue; for (const i of ix) { o.getVertexPosition(i, _v); o.localToWorld(_v); out.push(_v.x, _v.y, _v.z); } }
  return out;
}
/** (each kit point's distance to her nearest trunk point, m, in KIT_IX's order) */
function kitOff() {
  const kit = R.hero.kit, m = kit?.meshes?.[0];
  if (!m) return null;
  const Pc = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position'), hide = kit.hidden || 0;
  if (!KIT_IX) { KIT_IX = []; for (let i = 0; i < pos.count; i += 4) { const pc = Math.round(Pc.getX(i)); if (pc & (PIECE.bow | PIECE.lance | PIECE.quiver)) KIT_IX.push(i); } }
  const T = trunkPts(), out = new Float64Array(KIT_IX.length);
  for (let j = 0; j < KIT_IX.length; j++) {
    const i = KIT_IX[j];
    if (Math.round(Pc.getX(i)) & hide) { out[j] = NaN; continue; }
    m.getVertexPosition(i, _v); m.localToWorld(_v);
    let best = Infinity;
    for (let t = 0; t < T.length; t += 3) { const dx = T[t] - _v.x, dy = T[t + 1] - _v.y, dz = T[t + 2] - _v.z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
    out[j] = Math.sqrt(best);
  }
  return out;
}
const kitPieceOf = (j) => { const pc = Math.round(R.hero.kit.meshes[0].geometry.getAttribute('_piece').getX(KIT_IX[j])); return pc & PIECE.lance ? 'lance' : pc & PIECE.bow ? 'bow' : 'quiver'; };

// her feet's rest height (the lowest of foot and ball joints, standing)
reset(R); for (let i = 0; i < 40; i++) step(R);
const footLow = (s) => Math.min(W(s ? b.footR : b.footL).y - p.position.y, W(s ? b.ballR : b.ballL).y - p.position.y);
const REST = [footLow(0), footLow(1)];
// (...and each kit point's distance to her trunk as she stands)
KIT_REST = kitOff();

const runs = {
  stand: { speed: 0 },
  walk: { speed: SPEEDS.walk },
  run: { speed: SPEEDS.jog },
  sprint: { speed: SPEEDS.sprint, sprint: true },
  crouch: { speed: 0, crouch: true },
};
const out = { rung: RUNG, bars: { headUnderHipsM: 0, kitUnderM: KIT_BAR, bodyUnderM: BODY_BAR, kitLegGapM: LEG_BAR, upDeg: UP_BAR, feetOffM: FEET_OFF },
  clock: { DODGE_T, DODGE_DIST, DODGE_CANCEL, IFRAME_IN: IF_IN, IFRAME_OUT: IF_OUT }, runs: {} };
const dist = { whole: +(DODGE_DIST * (an.rollProgress(1) - an.rollProgress(0))).toFixed(3), cut: +(DODGE_DIST * (an.rollProgress(DODGE_CANCEL / DODGE_T) - an.rollProgress(0))).toFixed(3) };
out.distM = dist;
console.log(`roll row, rung ${RUNG}: distance ${dist.whole} m whole, ${dist.cut} m when cut at ${DODGE_CANCEL} s; invulnerable ${IF_IN}-${IF_OUT} s of ${DODGE_T} s`);
let fails = 0, fails2 = 0;   // (the kept clauses; R-M4-20's own, counted apart so a reader sees which is which)
const frames = [];
for (const name of ONLY) {
  const c = runs[name];
  reset(R); for (let i = 0; i < 40; i++) step(R);
  p.sprinting = !!c.sprint; p.crouching = !!c.crouch;
  for (let i = 0; i < 45; i++) { fwd(c.speed); step(R); }
  M.begin(`roll-${name}`);
  const S = { first: {}, partMin: {}, atK: {}, shape: {}, hu: -9, huAt: null, huAny: -9, huAnyAt: null, offSteps: 0, kit: 0, kitAt: null, body: 0, bodyAt: null, dive: -9, tilt: 0, tiltAt: null, wbar: 0, contact: [], upOk: null, upTilt: null, upFeet: null, leg: 9, legAt: null, legPiece: null,
    joint: 0, jointAt: null, jointWho: null, low: -9, lowAt: null, lowWho: null, off: 0, offAt: null, offPiece: null, splay: 0, splayAt: null, splayPiece: null };
  const moving = c.speed > 0.5;
  jPrev.clear(); jointStep();
  const N = Math.round(DODGE_T * 60), NC = moving ? Math.round(DODGE_CANCEL * 60) : N;
  p.dodging = true;
  let prog = an.rollProgress(0);
  const keep = STRIP && name === STRIP_RUN;
  for (let i = 0; i <= NC + 24; i++) {
    const inRoll = i <= NC;
    if (inRoll) {
      const k = i / N;
      p.dodgeK = Math.min(1, k);
      const pr = an.rollProgress(p.dodgeK), d = Math.max(0, pr - prog) * DODGE_DIST; prog = pr;
      p.velocity.set(Math.sin(p.heading) * d * 60, 0, Math.cos(p.heading) * d * 60); p.moveSpeed = d * 60;
    } else {
      if (p.dodging) { p.dodging = false; p.dodgeK = 1; }
      fwd(moving ? Math.min(c.speed, 4.5) : 0);
    }
    step(R);
    M.sample({ T: +(i / 60).toFixed(3) });
    const k = i / N, gy = p.position.y;
    // (R-M4-20: no joint turns more than JOINT_BAR deg in a step, in the roll and the JOINT_AFTER steps after it)
    let tr = null;
    if (i <= NC + JOINT_AFTER) { const [jd, jw] = jointStep(); if (TRACE) tr = { jd, jw }; if (i > 0 && jd > S.joint) { S.joint = jd; S.jointAt = +k.toFixed(3); S.jointWho = jw; } }
    // (--trace: one line a step, so a person tuning the roll sees where each R-M4-20 bar is lost)
    if (TRACE && !inRoll && tr && tr.jd > JOINT_BAR) console.log(`  t after k ${k.toFixed(3)} | joint ${tr.jd.toFixed(0)} ${tr.jw}`);
    if (TRACE && inRoll && k >= 0.05 && k <= 0.7) {
      let bl = Infinity, bw = null; bodyPts(3, (v, m, i2) => { if (v.y < bl && !LOOSE.test(boneOf(m, i2))) { bl = v.y; bw = whoOf(m, i2); } });
      let kl = Infinity; kitPts(2, (v) => { if (v.y < kl) kl = v.y; });
      const o = KIT_REST ? kitOff() : [];
      let om = 0, op = '-'; const pm = { lance: 0, bow: 0, quiver: 0 }; for (let j = 0; j < o.length; j++) if (o[j] >= 0 && KIT_REST[j] <= KIT_OFF_BAR) { const pc = kitPieceOf(j); if (o[j] > pm[pc]) pm[pc] = o[j]; if (o[j] > om) { om = o[j]; op = pc; } }
      op += ` (l ${pm.lance.toFixed(2)} b ${pm.bow.toFixed(2)} q ${pm.quiver.toFixed(2)})`;
      const pl = partLows(), f2 = (x) => (x ?? NaN).toFixed(3);
      const wb = worldBar();
      console.log(`  t g${GUARD.crown}/${GUARD.arm} k ${k.toFixed(3)} root ${(an.rollProgress(k) * DODGE_DIST).toFixed(2)} | joint ${tr ? tr.jd.toFixed(0) : '-'} ${tr?.jw ?? ''}${TJ ? ` ${TJ} ${TJD.toFixed(0)}` : ''} | low ${f2(bl - gy)} ${bw} | kit under ${f2(gy - kl)} off ${f2(om)} ${op} | head-hips ${f2(W(b.head).y - W(b.pelvis).y)} | wbar ${wb || '-'} | feet ${f2(footLow(0) - REST[0])} ${f2(footLow(1) - REST[1])} | shL ${f2(pl.shoulderL)} shBL ${f2(pl.shoulderBackL)} faL ${f2(pl.forearmL)} kn ${f2(pl.knees)} hd ${f2(pl.head)}`);
      GUARD.crown = GUARD.arm = 0;
    }
    if (inRoll) {
      // (R-M4-20: she lies on the ground from LOW_K[0] to LOW_K[1]: her lowest point at most LOW_BAR over it)
      if (k >= LOW_K[0] - 1e-9 && k <= LOW_K[1] + 1e-9) {
        let bl = Infinity, bm = null, bi = 0;
        bodyPts(3, (v, m, i2) => { if (v.y < bl && !LOOSE.test(boneOf(m, i2))) { bl = v.y; bm = m; bi = i2; } });
        // (R-M4-30: the kit packed on her back counts as part of her back for this line: lying on her bow or lance is
        //  lying on her back)
        let kl2 = Infinity, kp = 0; kitPts(2, (v, pc) => { if (v.y < kl2) { kl2 = v.y; kp = pc; } });
        if (kl2 < bl) { bl = kl2; bm = null; bi = kp; }
        if (bl - gy > S.low) { S.low = bl - gy; S.lowAt = +k.toFixed(3); S.lowWho = bm ? whoOf(bm, bi) : `kit ${bi & PIECE.lance ? 'lance' : bi & PIECE.bow ? 'bow' : 'quiver'}`; }
      }
      // (R-M4-20: the kit stays packed on her back)
      if (KIT_REST && k >= 0.05) {
        const o = kitOff();
        for (let j = 0; j < o.length; j++) {
          if (!(o[j] >= 0)) continue;
          if (KIT_REST[j] <= KIT_OFF_BAR && o[j] > S.off) { S.off = o[j]; S.offAt = +k.toFixed(3); S.offPiece = kitPieceOf(j); }
          const sp = o[j] - KIT_REST[j];
          if (sp > S.splay) { S.splay = sp; S.splayAt = +k.toFixed(3); S.splayPiece = kitPieceOf(j); }
        }
      }
      // the head and the hips while both feet are off the ground
      const off = [footLow(0) - REST[0], footLow(1) - REST[1]];
      // (reported: how far her head went under her hips at any step, feet down or not)
      { const hu = W(b.pelvis).y - W(b.head).y; if (hu > S.huAny) { S.huAny = hu; S.huAnyAt = +k.toFixed(3); } }
      if (off[0] > FEET_OFF && off[1] > FEET_OFF) {
        S.offSteps++;
        const hu = W(b.pelvis).y - W(b.head).y;
        if (hu > S.hu) { S.hu = hu; S.huAt = +k.toFixed(3); }
      }
      let kl = Infinity; kitPts(2, (v) => { if (v.y < kl) kl = v.y; });
      { const g = legGap(); if (g.gap < S.leg) { S.leg = g.gap; S.legAt = +k.toFixed(3); S.legPiece = g.piece; } }
      if (gy - kl > S.kit) { S.kit = gy - kl; S.kitAt = +k.toFixed(3); }
      if (k >= 0.1) {
        let bl = Infinity, bm = null, bi = 0;
        bodyPts(5, (v, m, i) => { if (v.y < bl) { bl = v.y; bm = m; bi = i; } });
        if (gy - bl > S.body) { S.body = gy - bl; S.bodyAt = +k.toFixed(3); S.bodyWho = whoOf(bm, bi); }
        if (k <= 0.4 && bl - gy > S.dive) S.dive = bl - gy;
      }
      { const pl = partLows();
        for (const key in pl) if (S.first[key] == null && pl[key] <= TOUCH) S.first[key] = +k.toFixed(3);
        for (const key in pl) if (!S.partMin[key] || pl[key] < S.partMin[key][0]) S.partMin[key] = [pl[key], +k.toFixed(3)];
        for (const kk of AT_K) if (S.atK[kk] == null && k >= kk) S.atK[kk] = { k: +k.toFixed(3), parts: pl, ground: { kit: kl, who: (an._rgOut > -0.1 ? `outfit ${whoOf(an._rgOutM, an._rgOutI)} ${an._rgOut.toFixed(3)}/` : '') + (an._rgWho ?? null), kitLift: +(an._rollKitNeed ?? 0).toFixed(3) + (an._rollKitNeed > 0.005 ? ` (${['', 'lance', 'bow', '', 'quiver'][an._rgKitBit] || an._rgKitBit})` : ''), move: +(an._rgMove ?? 0).toFixed(3), carry: +(an._srCarry ?? 0).toFixed(2), w: +(an._srW ?? 0).toFixed(2) }, pelvisOverGround: +(W(b.pelvis).y - gy).toFixed(3) }; }
      // (the shape at the filmed moments, F49-roll*: how high each part is over the ground, m)
      for (const fk of FILM_K) if (S.shape[fk] == null && k >= fk) {
        const pl = partLows(), h = (e) => +(W(e).y - gy).toFixed(3);
        let bl = Infinity; bodyPts(5, (v) => { if (v.y < bl) bl = v.y; });
        const kl = { lance: 9, bow: 9, quiver: 9 };
        kitPts(2, (v, pc) => { const n = pc & PIECE.lance ? 'lance' : pc & PIECE.bow ? 'bow' : 'quiver'; if (v.y - gy < kl[n]) kl[n] = +(v.y - gy).toFixed(3); });
        // (which side of her trunk faces the ground: 0 her front, 90 her left side, 180 her back, -90 her right side;
        //  and how far her trunk line (hips to chest) points down toward her head, deg: 0 level, 90 head straight down)
        const u = W(b.spine3).sub(W(b.pelvis)).normalize(), l = W(b.upArmL).sub(W(b.upArmR)); l.addScaledVector(u, -l.dot(u)).normalize();
        const fr = new THREE.Vector3().crossVectors(l, u), face = Math.atan2(-l.y, -fr.y) * 180 / Math.PI, pitch = Math.asin(-u.y) * 180 / Math.PI;
        S.shape[fk] = { k: +k.toFixed(3), handL: h(b.handL), elbowL: h(b.loArmL), handR: h(b.handR), face: Math.round(face), pitch: Math.round(pitch), shL: h(b.upArmL), shR: h(b.upArmR), head: h(b.head), hips: h(b.pelvis), kneeL: h(b.calfL), kneeR: h(b.calfR),
          footL: +(footLow(0) - REST[0]).toFixed(3), footR: +(footLow(1) - REST[1]).toFixed(3), low: +(bl - gy).toFixed(3), parts: pl, kit: kl, who: (an._rgOut > -0.1 ? `outfit ${whoOf(an._rgOutM, an._rgOutI)} ${an._rgOut.toFixed(3)}/` : '') + (an._rgWho ?? null), kitLift: +(an._rollKitNeed ?? 0).toFixed(3) + (an._rollKitNeed > 0.005 ? ` (${['', 'lance', 'bow', '', 'quiver'][an._rgKitBit] || an._rgKitBit})` : ''), carry: +(an._srCarry ?? 0).toFixed(2) + ` body ${(an._rgBody ?? 0).toFixed(3)} move ${(an._rgMove ?? 0).toFixed(3)}` };
      }
      const tl = tiltDeg(); if (tl > S.tilt) { S.tilt = tl; S.tiltAt = +k.toFixed(3); }
      // (the contact: the lowest joint ball, while it is within 0.04 m of the ground and her feet are not)
      let lo = Infinity, lk = null;
      for (const [key, r] of BALLS) { const e = b[key]; if (!e) continue; const y = W(e).y - r - gy; if (y < lo) { lo = y; lk = key; } }
      if (lo < 0.04 && !/foot|calf/.test(lk) && S.contact[S.contact.length - 1] !== lk) S.contact.push(lk);
      { const wb = worldBar(); if (wb) { S.wbar++; (S.wbarAt || (S.wbarAt = [])).push(`${wb} ${k.toFixed(3)}`); } }
      if (i === NC) {
        const fo = [footLow(0) - REST[0], footLow(1) - REST[1]];
        S.upFeet = fo.map((x) => +x.toFixed(3)); S.upTilt = +tiltDeg().toFixed(1);
        S.upOk = fo[0] <= FEET_OFF && fo[1] <= FEET_OFF && S.upTilt <= UP_BAR;
      }
    }
    if (keep && (STRIP_KS ? STRIP_KS.some((x) => k >= x && (i - 1) / N < x) : i % STRIP_EVERY === 0 && i / N <= STRIP_TO)) {
      const f = { k: +k.toFixed(2), root: p.position.clone(), body: [], kit: [], bones: {} };
      bodyPts(+flag("--strip-body", 9), (v) => f.body.push(v.clone())); kitPts(3, (v) => f.kit.push(v.clone()));
      for (const key of ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head', 'upArmL', 'loArmL', 'handL', 'upArmR', 'loArmR', 'handR', 'thighL', 'calfL', 'footL', 'ballL', 'thighR', 'calfR', 'footR', 'ballR']) if (b[key]) f.bones[key] = W(b[key]);
      frames.push(f);
    }
  }
  p.dodging = false; p.dodgeK = 1; p.sprinting = false; p.crouching = false;
  p.velocity.set(0, 0, 0); p.moveSpeed = 0;
  const m = M.end();
  const r = { headUnderHipsM: +S.hu.toFixed(3), headAtK: S.huAt, headUnderHipsAnyM: +S.huAny.toFixed(3), headAnyAtK: S.huAnyAt, feetOffSteps: S.offSteps, kitUnderM: +S.kit.toFixed(4), kitAtK: S.kitAt,
    bodyUnderM: +S.body.toFixed(4), bodyAtK: S.bodyAt, kitLegGapM: +S.leg.toFixed(4), kitLegAtK: S.legAt, kitLegPiece: S.legPiece, bodyWho: S.bodyWho ?? null, behindHeadSteps: m.behind, headPlaneSteps: m.plane, headPlaneAt: m.planeAt ?? null, behindAt: m.behindAt ?? null, worldBarSteps: S.wbar, worldBarAt: S.wbarAt ?? null,
    firstTouch: S.first, partMin: S.partMin, atK: S.atK, upOk: S.upOk, upTiltDeg: S.upTilt, upFeetOffM: S.upFeet, diveM: +S.dive.toFixed(3), trunkTiltDeg: +S.tilt.toFixed(1), tiltAtK: S.tiltAt, contact: S.contact.join(' > ') };
  const lead = Math.min(S.first.shoulderL ?? 9, S.first.shoulderBackL ?? 9, S.first.forearmL ?? 9);
  r.touchOk = S.first.head == null || lead < S.first.head;
  // (R-M4-20: the left shoulder touches, and before her head, her left forearm and her knees)
  const sh = Math.min(S.first.shoulderL ?? 9, S.first.shoulderBackL ?? 9);
  r.shoulderFirst = sh < 9 && ['head', 'forearmL', 'knees'].every((x) => S.first[x] == null || sh < S.first[x]);
  Object.assign(r, { jointStepDeg: +S.joint.toFixed(1), jointAtK: S.jointAt, jointWho: S.jointWho, lowGapM: +S.low.toFixed(3), lowAtK: S.lowAt, lowWho: S.lowWho,
    kitOffBackM: +S.off.toFixed(3), kitOffAtK: S.offAt, kitOffPiece: S.offPiece, kitSplayM: +S.splay.toFixed(3), kitSplayAtK: S.splayAt, kitSplayPiece: S.splayPiece });
  r.pass2 = r.shoulderFirst && r.jointStepDeg <= JOINT_BAR && r.lowGapM <= LOW_BAR && r.kitOffBackM <= KIT_OFF_BAR && r.kitSplayM <= KIT_OFF_BAR;
  r.pass = r.touchOk && r.headUnderHipsM <= 0 && r.kitUnderM <= KIT_BAR && r.bodyUnderM <= BODY_BAR && r.kitLegGapM >= LEG_BAR && !m.behind && !m.plane && !S.wbar && !!S.upOk;
  if (!r.pass2) fails2++;
  r.shape = S.shape;
  if (!r.pass) fails++;
  out.runs[name] = r;
  console.log(`roll ${name.padEnd(6)} ${r.pass ? 'pass' : 'FAIL'}  head under hips (feet off, ${r.feetOffSteps} steps) ${r.headUnderHipsM} m at k ${r.headAtK} (bar 0; any step ${r.headUnderHipsAnyM} at k ${r.headAnyAtK}); kit ${r.kitUnderM} m under (bar ${KIT_BAR}); body ${r.bodyUnderM} m under at k ${r.bodyAtK} (${r.bodyWho}; bar ${BODY_BAR}); kit to calf ${r.kitLegGapM} m (${r.kitLegPiece} at k ${r.kitLegAtK}; bar ${LEG_BAR}); `
    + `arms behind head ${r.behindHeadSteps}/${r.headPlaneSteps}/${r.worldBarSteps}; up at the hand-over ${r.upOk ? 'yes' : 'NO'} (trunk ${r.upTiltDeg} deg, feet ${r.upFeetOffM}); `
    + `first touch ${JSON.stringify(r.firstTouch)}${r.touchOk ? '' : ' HEAD FIRST'} (lowest [m, k] ${JSON.stringify(r.partMin)}); dive ${r.diveM} m; trunk ${r.trunkTiltDeg} deg at k ${r.tiltAtK}; rolls over: ${r.contact}`);
  console.log(`  R-M4-20 ${r.pass2 ? 'pass' : 'FAIL'}: left shoulder first ${r.shoulderFirst ? 'yes' : 'NO'}; most a joint turns in a step ${r.jointStepDeg} deg (${r.jointWho} at k ${r.jointAtK}; bar ${JOINT_BAR}); `
    + `lowest point over the ground, k ${LOW_K[0]}-${LOW_K[1]}: up to ${r.lowGapM} m at k ${r.lowAtK} (${r.lowWho}; bar ${LOW_BAR}); kit off her back ${r.kitOffBackM} m (${r.kitOffPiece} at k ${r.kitOffAtK}), moved off it ${r.kitSplayM} m (${r.kitSplayPiece} at k ${r.kitSplayAtK}; bar ${KIT_OFF_BAR})`);
}
if (args.includes('--shape')) for (const [name, r] of Object.entries(out.runs)) {
  console.log(`shape ${name}: k | faces ground, trunk pitch | shoulder L / R | head | hips | knee L / R | foot L / R over rest | lowest point | lowest: shoulderL/shoulderBackL forearmL knees head | ground: who, kit lift, carry | kit low: lance bow quiver`);
  for (const [fk, x] of Object.entries(r.shape)) console.log(`  ${fk.padEnd(4)} | ${x.face} ${x.pitch} | hand/elbow L ${x.handL}/${x.elbowL} hand R ${x.handR} | ${x.shL} / ${x.shR} | ${x.head} | ${x.hips} | ${x.kneeL} / ${x.kneeR} | ${x.footL} / ${x.footR} | ${x.low} | ${x.parts.shoulderL}/${x.parts.shoulderBackL} ${x.parts.forearmL} ${x.parts.knees} ${x.parts.head} | ${x.who} ${x.kitLift} ${x.carry} | ${x.kit.lance} ${x.kit.bow} ${x.kit.quiver}`);
}
out.fails = fails; out.failsR20 = fails2;
console.log(`roll row, rung ${RUNG}: ${fails} of ${ONLY.length} rolls fail the kept clauses; ${fails2} of ${ONLY.length} fail R-M4-20`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));

if (STRIP && frames.length) {
  // side-on (she rolls left to right) and 3/4 (from her front left), each panel centred on her root; 8 panels a row
  const SZ = +flag('--strip-size', 1), PW = Math.round(210 * SZ), PH = Math.round(200 * SZ), SC = 100 * SZ, GY = Math.round(180 * SZ), PER = 8;
  const allViews = [(v, r) => [PW / 2 + (v.z - r.z) * SC, GY - (v.y - r.y) * SC],
    (v, r) => { const x = v.x - r.x, z = v.z - r.z; return [PW / 2 + (z * 0.707 - x * 0.707) * SC, GY - (v.y - r.y) * SC + (z * 0.707 + x * 0.707) * SC * 0.25]; }];
  const views = STRIP_VIEW === 'side' ? [allViews[0]] : STRIP_VIEW === '34' ? [allViews[1]] : allViews;
  const nr = Math.ceil(frames.length / PER);
  const S = makeStrip({ cols: Math.min(PER, frames.length), rows: nr * views.length, w: PW, h: PH });
  const LIMBS = [['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head'], ['spine3', 'upArmL', 'loArmL', 'handL'], ['spine3', 'upArmR', 'loArmR', 'handR'],
    ['pelvis', 'thighL', 'calfL', 'footL', 'ballL'], ['pelvis', 'thighR', 'calfR', 'footR', 'ballR']];
  const COL = [[70, 70, 70], [40, 110, 200], [200, 60, 40], [40, 110, 200], [200, 60, 40]];
  frames.forEach((f, fi) => {
    views.forEach((V, vi) => {
      const ci = fi % PER, row = vi * nr + Math.floor(fi / PER);
      S.frame(ci, row);
      S.line(ci, row, 0, GY, PW, GY, [120, 110, 90]);
      for (const v of f.body) { const [x, y] = V(v, f.root); S.dot(ci, row, x, y, [190, 175, 160]); }
      for (const v of f.kit) { const [x, y] = V(v, f.root); S.dot(ci, row, x, y, [230, 150, 30]); }
      LIMBS.forEach((L, li) => { for (let i = 1; i < L.length; i++) { const a = f.bones[L[i - 1]], c = f.bones[L[i]]; if (!a || !c) continue; const [x0, y0] = V(a, f.root), [x1, y1] = V(c, f.root); S.line(ci, row, x0, y0, x1, y1, COL[li], 2); } });
      const [hx, hy] = V(f.bones.head, f.root); S.dot(ci, row, hx, hy, [20, 20, 20], 5);
      const [px, py] = V(f.bones.pelvis, f.root); S.dot(ci, row, px, py, [120, 40, 160], 4);
      // the step's k as a row of ticks along the top (one tick a twentieth)
      for (let t = 0; t < Math.round(f.k * 20); t++) S.dot(ci, row, 6 + t * 7, 6, [60, 60, 60], 2);
    });
  });
  writeFileSync(STRIP, S.png());
  console.log(`strip: ${frames.length} pictures of '${STRIP_RUN}' to ${STRIP} (top: side-on, she rolls left to right; bottom: 3/4; black dot the head, purple the hips, blue her left side, red her right, orange the kit)`);
}
process.exit(0);
