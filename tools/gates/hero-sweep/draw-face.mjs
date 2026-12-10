/**
 * M4 w18 (grab lane): the bow's draw hand against her face, in Node. The rung row's `draw` clip (tools/gates/rung4/row.mjs:
 * the bow drawn over 40 steps and held 40, the page's aim point from the lens behind her) on the Starter (rung 1) or a
 * rung's outfit (--rung 2..4), with the same hand proxy the row uses: 0.035 m round the hand's axis (hand_r to
 * middle_01_r) and 0.038 m round the forearm (lowerarm_r to hand_r). `faceSkin` is how far that proxy stays off her own
 * face skin (Head-weighted skin over 1.5 m, in front of the head's bind middle): under 0 is "in" it. Also the wrap (her
 * hair wrap Brea_HairWrap over 1.45 m at bind; the outfit's Head-weighted vertices over 1.45 m, its shadow proxy left
 * out) and, on a rung with a hood, the hood.
 *
 *   node tools/gates/hero-sweep/draw-face.mjs [--rung 1] [--pitch 0] [--json out.json] [--verbose]
 *
 * Prints one @@RESULT line: { faceSkin, faceAt, wrap, part, perStep? }.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync } from 'fs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const { makeBench, step, reset } = await import('./bench.mjs');
const { loadDressed, THREE } = await import('./load.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const RUNG = +(flag('--rung') ?? 1), PITCH = +(flag('--pitch') ?? 0), CROUCH = args.includes('--crouch');
const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
}
console.log = quiet;
const { an, model } = R;
// (--tune '{"handOut":0.056}': a probe, the animator's draw tuning overridden)
if (flag('--tune')) Object.assign(an.T, JSON.parse(flag('--tune')));
if (flag('--crig')) Object.assign(an.T.cRig, JSON.parse(flag('--crig')));
// the page's aim point (as rung4/row.mjs and the aim bench set it): the lens ray from behind her to flat ground or 40 m out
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
let skin = null, wrap = [], own = null;
model.traverse((o) => {
  if (!o.isSkinnedMesh) return;
  if (o.geometry.getAttribute('_hidemask')) skin = o;
  const hp = o.userData?.heroPart || '';
  if (hp === 'outfit:armorPan4') own = o;
});
const bonesOf = (m) => m.skeleton.bones.map((x) => x.name);
const headW = (m, i, bn) => { const I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight; let w = 0; for (let k = 0; k < 4; k++) if (bn[I.getComponent(i, k)] === 'Head') w += W.getComponent(i, k); return w; };
/** bind height of a vertex in metres (the file is quantised: read back off pelvis 0.932 m and Head 1.550 m) */
const bindY = (m) => { const bn = bonesOf(m); const at = (n) => new V3().setFromMatrixPosition(m.skeleton.boneInverses[bn.indexOf(n)].clone().invert()); const pY = at('pelvis').y, hY = at('Head').y; const k = (1.55 - 0.932) / (hY - pY), o = 0.932 - pY * k; return { k, o, bn }; };
const faceV = [];
{ const { k, o, bn } = bindY(skin), P = skin.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (headW(skin, i, bn) > 0.3 && P.getY(i) * k + o > 1.5 && P.getZ(i) * k > 0.02) faceV.push(i); }
// the head pieces drawn over her face: every outfit mesh's Head-weighted vertices over 1.45 m (the Starter's wrap; a rung's hood)
// (M4 w19: and her own hair wrap's head part, Brea_HairWrap over 1.45 m at bind: the Starter's head wrap is hers, not the
//  outfit's; until w19 this set held only the outfit's shadow proxy `Caster`, which draws in the shadow pass alone)
model.traverse((o) => {
  if (!o.isSkinnedMesh || o.name !== 'Brea_HairWrap') return;
  const { k, o: oo } = bindY(o), P = o.geometry.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) * k + oo > 1.45) wrap.push([o, i]);
});
model.traverse((o) => {
  if (!o.isSkinnedMesh || o === skin || o.name === 'Caster' || !/^outfit:/.test(o.userData?.heroPart || '')) return;
  const bn = bonesOf(o); if (bn.indexOf('Head') < 0 || bn.indexOf('pelvis') < 0) return;
  const { k, o: oo } = bindY(o), P = o.geometry.attributes.position, used = new Uint8Array(P.count), ix = o.geometry.index;
  if (ix) for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1; else used.fill(1);
  const armRe = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/, I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight;
  for (let i = 0; i < P.count; i++) { if (!used[i]) continue; let wa = 0; for (let q = 0; q < 4; q++) if (armRe.test(bn[I.getComponent(i, q)] || '')) wa += W.getComponent(i, q); if (wa > 0.5) continue; if (headW(o, i, bn) > 0.2 && P.getY(i) * k + oo > 1.45) wrap.push([o, i]); }
});
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const B = Object.fromEntries(['hand_r', 'lowerarm_r', 'middle_01_r', 'Head'].map((n) => [n, bone(n)]));
const wp = (b, out = new V3()) => out.setFromMatrixPosition(b.matrixWorld);
const _t = new V3();
const segD = (p, a, c) => { _t.subVectors(c, a); const l2 = _t.lengthSq() || 1e-9; let t = ((p.x - a.x) * _t.x + (p.y - a.y) * _t.y + (p.z - a.z) * _t.z) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(p.x - a.x - _t.x * t, p.y - a.y - _t.y * t, p.z - a.z - _t.z * t); };
/** the proxy's clearance of a point set (m; under 0 inside), with the part and the point that set it */
function clear(pts) {
  const h = wp(B.hand_r), m = wp(B.middle_01_r), e = wp(B.lowerarm_r);
  let best = { d: Infinity, part: null, p: null };
  for (const p of pts) { const a = segD(p, h, m) - 0.035, c = segD(p, e, h) - 0.038; const d = Math.min(a, c); if (d < best.d) best = { d, part: a <= c ? 'hand' : 'forearm', p: p.clone() }; }
  return best;
}
const wv = (mesh, i) => { const v = new V3(); mesh.getVertexPosition(i, v); return mesh.localToWorld(v); };
reset(R);
R.player.camPitch = PITCH;
if (CROUCH) R.player.crouching = true;
const C = R.combat, p = R.player, steps = [];
let face = { d: Infinity }, faceAt = null, wr = { d: Infinity }, wrAt = null;
const sample = (i, drawS) => {
  model.updateMatrixWorld(true);
  const f = clear(faceV.map((i2) => wv(skin, i2)));
  const w = wrap.length ? clear(wrap.map(([o, i2]) => wv(o, i2))) : { d: Infinity };
  // where the wrist and the middle knuckle are against her Head joint, in her own frame (m): x her left, y up, z forward
  const mq = new THREE.Quaternion(); model.getWorldQuaternion(mq); const mi = mq.clone().invert(), hd = wp(B.Head);
  const hl = wp(B.hand_r).sub(hd).applyQuaternion(mi), kl = wp(B.middle_01_r).sub(hd).applyQuaternion(mi);
  steps.push({ i, drawS: +drawS.toFixed(3), face: +f.d.toFixed(4), part: f.part, wrap: Number.isFinite(w.d) ? +w.d.toFixed(4) : null, wrist: hl.toArray().map((x) => +x.toFixed(3)), knuckle: kl.toArray().map((x) => +x.toFixed(3)) });
  if (f.d < face.d) { face = f; faceAt = { i, drawS, part: f.part, p: f.p.clone().sub(hd).applyQuaternion(mi).toArray().map((x) => +x.toFixed(3)), wrist: hl.toArray().map((x) => +x.toFixed(3)), knuckle: kl.toArray().map((x) => +x.toFixed(3)) }; }
  if (w.d < wr.d) { wr = w; wrAt = { i, drawS, part: w.part }; }
};
C.weaponDrawn = 'bow'; p.aiming = true;
for (let i = 0; i < 50; i++) step(R);
for (let i = 0; i < 40; i++) { C.drawStrength = i / 40; step(R); sample(i, i / 40); }
for (let i = 0; i < 40; i++) { C.drawStrength = 1; step(R); sample(40 + i, 1); }
const dAim = an.debugAim?.() ?? null;
if (dAim) { const v = (x) => x.toArray().map((q) => +q.toFixed(4)); dAim.afPre = v(an._aimDbg.afPre); dAim.wristR = v(wp(B.hand_r)); dAim.knR = v(wp(B.middle_01_r)); dAim.head = v(wp(B.Head)); dAim.wristV = an.T.armFlow?.wristV; }
C.drawStrength = 0; p.aiming = false; C.weaponDrawn = false;
const res = { rung: RUNG, pitch: PITCH, crouch: CROUCH, faceVerts: faceV.length, wrapVerts: wrap.length, faceSkin: +face.d.toFixed(4), faceAt, wrap: Number.isFinite(wr.d) ? +wr.d.toFixed(4) : null, wrapAt: wrAt };
if (args.includes('--verbose')) { res.perStep = steps; res.aim = dAim; }
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
console.log(`@@RESULT ${JSON.stringify(res)}`);
process.exit(0);
