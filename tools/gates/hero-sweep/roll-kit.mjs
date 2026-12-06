/**
 * M4 w0d (ruling R-M4-4, Dec 5, provisional): the dodge roll and the kit on her back, in Node.
 *
 * The ruling: "the roll must not take her fully upside down with kit on her back: make it a shoulder roll that keeps the
 * kit side up or off the ground; bar: stowed kit at most 0.05 m under the ground at any step of a roll, and Kevin's bars
 * hold". This bench rolls her (the bench's own roll: 0.82 s, 3.4 m, player.js's clock) standing, from a jog, from a
 * sprint and crouched, and on every step reads:
 *   - kitUnderM: how far the lowest stowed-kit vertex (bow, lance, quiver; skinned, after the kit's own clearance pass)
 *     is under the ground (the ground is flat at her feet's height, 0). Bar: <= 0.05 m.
 *   - by piece: the same for the bow, the lance and the quiver alone.
 *   - backDownDeg: the most her back faced the ground (the angle of spine_03's back direction under the horizon; 90 is
 *     flat on her back).
 *   - the sweep's own hand checks (measure.mjs): behind-head and head-plane steps (Kevin's bar: never an arm or a hand
 *     behind the head); and the rung row's own clause for it (tools/gates/rung4/row.mjs `bars`: a wrist behind the head's
 *     front plane and higher in the world than her lower shoulder): worldBarSteps.
 *   - (fix round, the check at b526b791) is she ever upside down? trunkTiltDeg: the most her trunk line (pelvis to
 *     spine_03) leans off upright; 180 is head straight down. Bar: <= 120 (on her side, never head down and feet up).
 *     feetOverHeadM: the most her higher foot stood over her head (m; reported).
 *   - bodyUnderM: her own lowest point (body, outfit and cloth, every 7th skinned vertex) under the ground mid-roll
 *     (k 0.2-0.8). Bar: <= 0.05. airM: in the dive (k 0.1-0.45), the most her lowest point stood over the ground (a
 *     flat dive through the air reads high here; reported).
 *
 *   node tools/gates/hero-sweep/roll-kit.mjs [--only stand,jog,sprint,crouch] [--rung 1..4] [--json out.json]
 *
 * --rung 2..4 dresses her as the game and the rung row do: armor-pan-<n>.glb fitted over the Starter (so the Starter's
 * cloth is on, under the rung's own). (--outfit <file> loaded a rung as her only outfit, so the cloth found no Starter
 * panels and was off: "dyn_panelB has 0 vertices"; it is kept for old commands and now means the same as --rung.)
 */
import path from 'path';
import { writeFileSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { makeBench, step, reset, SPEEDS } from './bench.mjs';
import { buildSweep } from './measure.mjs';
import { THREE } from './load.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ONLY = (flag('--only') || 'stand,jog,sprint,crouch').split(',');
const OUTFIT = flag('--outfit');
const RUNG = +(flag('--rung') ?? (OUTFIT ? (/pan-(\d)/.exec(OUTFIT)?.[1] ?? 1) : 1));
const BAR = 0.05, TILT_BAR = 120;

const R = await makeBench({ melee: true });
// (a tuning aid: ROLL_KEYS=<file.json> lays those keys over shoulderRoll.js's ROLL2 for this run only)
if (process.env.ROLL_KEYS) { const { ROLL2 } = await import(path.join(ROOT, 'src/entities/anim/shoulderRoll.js')); Object.assign(ROLL2, JSON.parse(readFileSync(process.env.ROLL_KEYS, 'utf8'))); }
if (RUNG > 1) {
  const { loadDressed } = await import('./load.mjs');
  const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
  for (let i = 0; i < 30; i++) step(R);
}
const { peekClothRig } = await import(path.join(ROOT, 'src/entities/anim/cloth/rig.js'));
const M = buildSweep(R, THREE);
const { PIECE } = await import(path.join(ROOT, 'src/hero/stowkit.js'));
const p = R.player, an = R.an;
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
function kitLow() {
  const kit = R.hero.kit, m = kit?.meshes?.[0];
  const out = { all: Infinity, bow: Infinity, lance: Infinity, quiver: Infinity };
  if (!m) return out;
  R.model.updateMatrixWorld(true);
  const P = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position');
  const hide = kit.hidden || 0;
  for (let i = 0; i < pos.count; i += 2) {
    const pc = Math.round(P.getX(i));
    const k = pc & PIECE.bow ? 'bow' : pc & PIECE.lance ? 'lance' : pc & PIECE.quiver ? 'quiver' : null;
    if (!k || (pc & hide)) continue;
    m.getVertexPosition(i, _v); m.localToWorld(_v);
    const y = _v.y - p.position.y;
    if (y < out[k]) out[k] = y;
    if (y < out.all) out.all = y;
  }
  return out;
}
/** her own lowest point under the ground (m): the body's and the worn outfit's skinned vertices (every 7th), not the kit */
let BODY = null;
let lowWho = null;
function bodyLow() {
  if (!BODY) { BODY = []; R.model.traverse((o) => { if (o.isSkinnedMesh && !R.hero.kit?.meshes?.includes(o) && o.visible !== false) BODY.push(o); }); }
  let lo = Infinity, lm = null, li = 0;
  for (const m of BODY) { const pos = m.geometry.getAttribute('position'); for (let i = 0; i < pos.count; i += 7) { m.getVertexPosition(i, _v); m.localToWorld(_v); if (_v.y < lo) { lo = _v.y; lm = m; li = i; } } }
  // (whose: the mesh and the bone that vertex follows most, so a fail says which part of her went under)
  const si = lm?.geometry.getAttribute('skinIndex'), sw = lm?.geometry.getAttribute('skinWeight');
  let bi = 0, bw = -1;
  if (si && sw) for (let c = 0; c < 4; c++) { const w = sw.getComponent(li, c); if (w > bw) { bw = w; bi = si.getComponent(li, c); } }
  lowWho = lm ? `${lm.name}/${lm.skeleton?.bones?.[bi]?.name}` : null;
  return lo - p.position.y;
}
/** the rung row's clause (row.mjs `bars`): a wrist behind the head's front plane and at or over her lower shoulder, world */
function worldBar() {
  const hg = M.hangCheck(), b = an.b;
  for (const s of ['l', 'r']) {
    if (!hg[s] || hg[s].front > 0) continue;
    const hand = (s === 'l' ? b.handL : b.handR).bone.getWorldPosition(new THREE.Vector3()).y;
    const sh = Math.min(b.upArmL.bone.getWorldPosition(new THREE.Vector3()).y, b.upArmR.bone.getWorldPosition(new THREE.Vector3()).y);
    if (hand >= sh) return true;
  }
  return false;
}
/** her trunk's lean off upright (deg) and how far her higher foot stands over her head (m) */
function tilt() {
  const b = an.b, a = b.pelvis.bone.getWorldPosition(new THREE.Vector3()), c = (b.spine3 || b.spine2).bone.getWorldPosition(new THREE.Vector3());
  const u = c.sub(a).normalize();
  const hy = b.head.bone.getWorldPosition(new THREE.Vector3()).y;
  const fy = Math.max(b.footL.bone.getWorldPosition(new THREE.Vector3()).y, b.footR.bone.getWorldPosition(new THREE.Vector3()).y);
  return [Math.acos(Math.max(-1, Math.min(1, u.y))) * 180 / Math.PI, fy - hy];
}
/** how far her back faces the ground: spine_03's back direction (its -z in her frame) under the horizon, deg */
function backDown() {
  const b = an.b.spine3 || an.b.spine2;
  an._liveW(b.bone, _q);
  _v.set(0, 0, -1).applyQuaternion(_q);
  return Math.asin(Math.max(-1, Math.min(1, -_v.y))) * 180 / Math.PI;
}

const runs = {
  stand: { pre: () => {}, speed: 0 },
  jog: { pre: () => { for (let i = 0; i < 40; i++) { fwd(SPEEDS.jog); step(R); } }, speed: SPEEDS.jog },
  sprint: { pre: () => { p.sprinting = true; for (let i = 0; i < 40; i++) { fwd(SPEEDS.sprint); step(R); } }, speed: SPEEDS.sprint, post: () => { p.sprinting = false; } },
  crouch: { pre: () => { p.crouching = true; for (let i = 0; i < 40; i++) step(R); }, speed: 0, post: () => { p.crouching = false; } },
};
const out = { bar: BAR, tiltBar: TILT_BAR, rung: RUNG, cloth: null, runs: {} };
let fails = 0;
for (const name of ONLY) {
  const c = runs[name];
  reset(R); for (let i = 0; i < 40; i++) step(R);
  c.pre();
  M.begin(`roll-${name}`);
  const N = Math.round(0.82 * 60);
  const S = { under: 0, at: null, by: { bow: 0, lance: 0, quiver: 0 }, backDownDeg: -90, backAt: null, body: -9, bodyAt: null, tilt: 0, tiltAt: null, feet: -9, air: -9, airAt: null, wbar: 0 };
  p.dodging = true;
  for (let i = 0; i <= N; i++) {
    p.dodgeK = i / N; fwd(3.4 / 0.82); step(R);
    M.sample({ T: +(i / 60).toFixed(3) });
    const k = kitLow();
    const u = -k.all;
    if (u > S.under) { S.under = u; S.at = +(i / N).toFixed(3); }
    for (const nm of ['bow', 'lance', 'quiver']) if (Number.isFinite(k[nm])) S.by[nm] = Math.max(S.by[nm], -k[nm]);
    // (her body, in the roll's middle only: k 0.2-0.8; her soles stand a little into the ground at rest)
    if (i / N >= 0.2 && i / N <= 0.8) { const bl = -bodyLow(); if (bl > S.body) { S.body = bl; S.bodyAt = +(i / N).toFixed(3); S.bodyWho = lowWho; } }
    const bd = backDown(); if (bd > S.backDownDeg) { S.backDownDeg = bd; S.backAt = +(i / N).toFixed(3); }
    const [tl, fh] = tilt(); if (tl > S.tilt) { S.tilt = tl; S.tiltAt = +(i / N).toFixed(3); } if (fh > S.feet) S.feet = fh;
    if (i / N >= 0.1 && i / N <= 0.45) { const bl = bodyLow(); if (bl > S.air) { S.air = bl; S.airAt = +(i / N).toFixed(3); } }
    if (worldBar()) S.wbar++;
  }
  p.dodging = false; p.dodgeK = 1;
  for (let i = 0; i < 20; i++) { fwd(c.speed); step(R); M.sample({ T: 1 }); }
  p.velocity.set(0, 0, 0); p.moveSpeed = 0;
  c.post?.();
  const m = M.end();
  const r = { kitUnderM: +S.under.toFixed(4), atK: S.at, byPiece: Object.fromEntries(Object.entries(S.by).map(([k, v]) => [k, +v.toFixed(4)])),
    backDownDeg: +S.backDownDeg.toFixed(1), backAtK: S.backAt, bodyUnderM: +S.body.toFixed(4), bodyAtK: S.bodyAt, bodyWho: S.bodyWho ?? null, behindHeadSteps: m.behind, headPlaneSteps: m.plane,
    trunkTiltDeg: +S.tilt.toFixed(1), tiltAtK: S.tiltAt, feetOverHeadM: +S.feet.toFixed(3), airM: +S.air.toFixed(3), airAtK: S.airAt, worldBarSteps: S.wbar };
  r.pass = r.kitUnderM <= BAR && !m.behind && !m.plane && r.trunkTiltDeg <= TILT_BAR && r.bodyUnderM <= BAR && !S.wbar;
  if (!r.pass) fails++;
  out.runs[name] = r;
  console.log(`roll ${name.padEnd(7)} ${r.pass ? 'pass' : 'FAIL'}  kit ${r.kitUnderM} m under the ground at k ${r.atK} (bar ${BAR}; bow ${r.byPiece.bow}, lance ${r.byPiece.lance}, quiver ${r.byPiece.quiver}); back toward the ground up to ${r.backDownDeg} deg at k ${r.backAtK}; her lowest point mid-roll ${r.bodyUnderM} m under the ground at k ${r.bodyAtK} (${r.bodyWho}; bar ${BAR}); trunk ${r.trunkTiltDeg} deg off upright at k ${r.tiltAtK} (bar ${TILT_BAR}; 180 is head down), higher foot ${r.feetOverHeadM} m over her head; in the dive her lowest point up to ${r.airM} m over the ground at k ${r.airAtK}; behind-head ${r.behindHeadSteps}, head-plane ${r.headPlaneSteps}, rung row's wrist clause ${r.worldBarSteps}`);
}
// (the grid cloth is built on the first frame it is asked for: read once the rolls have run)
out.cloth = !!peekClothRig(an);
if (!out.cloth) { console.log('roll-kit: FAIL the grid cloth is off on this outfit, so the cloth is not in these numbers'); fails++; }
out.fails = fails;
console.log(`roll-kit: ${fails} of ${ONLY.length} rolls fail`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exit(0);
