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
 *     behind the head).
 *
 *   node tools/gates/hero-sweep/roll-kit.mjs [--only stand,jog,sprint,crouch] [--outfit armor-pan-4.glb] [--json out.json]
 */
import path from 'path';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { makeBench, step, reset, SPEEDS } from './bench.mjs';
import { buildSweep } from './measure.mjs';
import { THREE } from './load.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ONLY = (flag('--only') || 'stand,jog,sprint,crouch').split(',');
const OUTFIT = flag('--outfit');
const BAR = 0.05;

const R = await makeBench({ melee: true, outfitFile: OUTFIT ? path.join(ROOT, 'public/models/armory', OUTFIT) : null });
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
function bodyLow() {
  if (!BODY) { BODY = []; R.model.traverse((o) => { if (o.isSkinnedMesh && !R.hero.kit?.meshes?.includes(o) && o.visible !== false) BODY.push(o); }); }
  let lo = Infinity;
  for (const m of BODY) { const pos = m.geometry.getAttribute('position'); for (let i = 0; i < pos.count; i += 7) { m.getVertexPosition(i, _v); m.localToWorld(_v); if (_v.y < lo) lo = _v.y; } }
  return lo - p.position.y;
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
const out = { bar: BAR, outfit: OUTFIT || 'Starter', runs: {} };
let fails = 0;
for (const name of ONLY) {
  const c = runs[name];
  reset(R); for (let i = 0; i < 40; i++) step(R);
  c.pre();
  M.begin(`roll-${name}`);
  const N = Math.round(0.82 * 60);
  const S = { under: 0, at: null, by: { bow: 0, lance: 0, quiver: 0 }, backDownDeg: -90, backAt: null, body: -9, bodyAt: null };
  p.dodging = true;
  for (let i = 0; i <= N; i++) {
    p.dodgeK = i / N; fwd(3.4 / 0.82); step(R);
    M.sample({ T: +(i / 60).toFixed(3) });
    const k = kitLow();
    const u = -k.all;
    if (u > S.under) { S.under = u; S.at = +(i / N).toFixed(3); }
    for (const nm of ['bow', 'lance', 'quiver']) if (Number.isFinite(k[nm])) S.by[nm] = Math.max(S.by[nm], -k[nm]);
    // (her body, in the roll's middle only: k 0.2-0.8; her soles stand a little into the ground at rest)
    if (i / N >= 0.2 && i / N <= 0.8) { const bl = -bodyLow(); if (bl > S.body) { S.body = bl; S.bodyAt = +(i / N).toFixed(3); } }
    const bd = backDown(); if (bd > S.backDownDeg) { S.backDownDeg = bd; S.backAt = +(i / N).toFixed(3); }
  }
  p.dodging = false; p.dodgeK = 1;
  for (let i = 0; i < 20; i++) { fwd(c.speed); step(R); M.sample({ T: 1 }); }
  p.velocity.set(0, 0, 0); p.moveSpeed = 0;
  c.post?.();
  const m = M.end();
  const r = { kitUnderM: +S.under.toFixed(4), atK: S.at, byPiece: Object.fromEntries(Object.entries(S.by).map(([k, v]) => [k, +v.toFixed(4)])),
    backDownDeg: +S.backDownDeg.toFixed(1), backAtK: S.backAt, bodyUnderM: +S.body.toFixed(4), bodyAtK: S.bodyAt, behindHeadSteps: m.behind, headPlaneSteps: m.plane };
  r.pass = r.kitUnderM <= BAR && !m.behind && !m.plane;
  if (!r.pass) fails++;
  out.runs[name] = r;
  console.log(`roll ${name.padEnd(7)} ${r.pass ? 'pass' : 'FAIL'}  kit ${r.kitUnderM} m under the ground at k ${r.atK} (bar ${BAR}; bow ${r.byPiece.bow}, lance ${r.byPiece.lance}, quiver ${r.byPiece.quiver}); back toward the ground up to ${r.backDownDeg} deg at k ${r.backAtK}; her lowest point mid-roll ${r.bodyUnderM} m under the ground at k ${r.bodyAtK} (minus: above; reported); behind-head ${r.behindHeadSteps}, head-plane ${r.headPlaneSteps}`);
}
out.fails = fails;
console.log(`roll-kit: ${fails} of ${ONLY.length} rolls fail`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exit(0);
