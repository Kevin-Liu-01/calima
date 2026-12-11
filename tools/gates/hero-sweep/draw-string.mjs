/**
 * M4 w19 (hero-anim): the bowSTRING against her face and her wrap at the draw, in Node. The same draw as
 * draw-face.mjs (the bow drawn over 40 steps and held 40, the page's aim point from the lens behind her), with the
 * game's own Sabina Bow built and held as combat holds it (combat.js `_placeInHand`, aimed: in the left hand's attach,
 * down the rig's own arrow, `setDraw(drawStrength, arrow on)`), so the rig reads the bow's real restZ, pull, fullAt,
 * hang and cant (constraintAim.js `_cRigPass`; the aim's roll, `bowRoll()`, turned on as combat turns it). The string is read off the bow's own vertex program (bow.js SabinaBow:
 * kind 1, tip -> nocking point -> tip) on the CPU: its centre line, nock to each tip.
 *
 * Reads, per step:
 *   cross  how many times the string's centre line passes through a triangle of her head skin (Head-weighted skin
 *          over 1.45 m), of her hair wrap (Brea_HairWrap over 1.45 m; its tails below are `tail`) or of an outfit's head pieces (every outfit mesh's
 *          Head-weighted vertices over 1.45 m, the shadow proxy `Caster` left out: a rung's hood). A string that goes
 *          INTO the wrap or the face crosses its surface.
 *   clear  the nearest those surfaces' vertices come to the string (m, minus the string's 2 mm radius), over the
 *          string from `skip` m past the nock (the string runs through the hooked fingers at the jaw: the first
 *          4 cm past the nock are the hand's, read by draw-face.mjs).
 *
 *   node tools/gates/hero-sweep/draw-string.mjs [--rung 1] [--pitch 0] [--json out.json] [--verbose]
 *
 * Prints one @@RESULT line: { cross, crossAt, crossPart, clear, clearAt, clearPart, wrap, skin, ... }.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync } from 'fs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const { makeBench, step, reset } = await import('./bench.mjs');
const { loadDressed, loadPartRow, THREE } = await import('./load.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const RUNG = +(flag('--rung') ?? 1), PITCH = +(flag('--pitch') ?? 0), SKIP = +(flag('--skip') ?? 0.04);
const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
}
// ---- the game's Sabina Bow (bow.js buildWeaponModel, as Combat's constructor builds it). The held GLB ships without
// textures and takes the kit's atlas (weaponAtlas.js heldMaterial); Node strips textures, so a stand-in atlas is
// registered for the build only and the real assets put back after it.
const { HERO_ROWS } = await import(path.join(ROOT, 'src/hero/rows.js'));
const { armoryAssets } = await import(path.join(ROOT, 'src/hero/weaponAtlas.js'));
globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { buildWeaponModel } = await import(path.join(ROOT, 'src/combat/bow.js'));
const bowEntry = await loadPartRow('armoryBowSabina', HERO_ROWS.armoryBowSabina);
{
  const atlas = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
  const kitRoot = new THREE.Group(); kitRoot.add(atlas);
  armoryAssets({ assets: { models: { ...R.ctx.assets.models, armoryBowSabina: bowEntry, heroStowKit: { root: kitRoot } } } });
}
const bow = buildWeaponModel('sabina-bow', { bow: R.model.userData?.rigProfile?.bow });
armoryAssets(R.ctx);
if (!bow.U || !bow.mesh) { console.log = quiet; console.log('@@RESULT ' + JSON.stringify({ error: 'no Sabina Bow (fallback recurve)' })); process.exit(1); }
R.combat.bow = bow;
const { an, model } = R;
const node = an.handAttach('l');
node.add(bow.group);
console.log = quiet;
if (flag('--tune')) Object.assign(an.T, JSON.parse(flag('--tune')));
if (flag('--crig')) Object.assign(an.T.cRig, JSON.parse(flag('--crig')));
// the page's aim point (as draw-face.mjs, rung4/row.mjs and the aim bench set it)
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
/** combat.js `_placeInHand`, the aimed branch: the bow in the left hand, +Z down the rig's arrow, world up, metres */
const _wp = new V3(), _wq = new THREE.Quaternion(), _ws = new V3(), _aimDir = new V3(), _m = new THREE.Matrix4(), _qDes = new THREE.Quaternion();
const ZERO = new V3(), UP = new V3(0, 1, 0), _neg = new V3(), _qRoll = new THREE.Quaternion();
function placeBow() {
  const C = R.combat;
  bow.group.visible = true;
  bow.setDraw(C.drawStrength, true);
  node.updateWorldMatrix(true, false);
  node.matrixWorld.decompose(_wp, _wq, _ws);
  bow.group.position.set(0, 0, 0);
  if (!an.bowAimDir?.(_aimDir)) { _aimDir.subVectors(C.aimPoint, _wp); if (_aimDir.lengthSq() < 0.25) R.camera.getWorldDirection(_aimDir); }
  _aimDir.normalize();
  _m.lookAt(ZERO, _neg.copy(_aimDir).negate(), UP);
  _qDes.setFromRotationMatrix(_m);
  const roll = an.bowRoll?.() || 0;
  if (roll) _qDes.premultiply(_qRoll.setFromAxisAngle(_aimDir, roll));
  _wq.invert();
  bow.group.quaternion.copy(_wq.multiply(_qDes));
  bow.group.scale.set(1 / Math.max(1e-6, _ws.x), 1 / Math.max(1e-6, _ws.y), 1 / Math.max(1e-6, _ws.z));
  bow.group.updateMatrixWorld(true);
}
// ---- the string's centre line, off the bow's vertex program (bow.js SabinaBow's `#include <begin_vertex>` hook)
const G = bow.mesh.geometry, BW = G.getAttribute('_bw'), POS = G.getAttribute('position');
const strV = [];
for (let i = 0; i < POS.count; i++) if (BW.getX(i) > 0.5 && BW.getX(i) < 1.5) strV.push(i);
// stations along it: every distinct s (rounded), its vertices averaged (the string is a thin tube round s)
const stations = new Map();
for (const i of strV) { const s = +BW.getY(i).toFixed(4); if (!stations.has(s)) stations.set(s, []); stations.get(s).push(i); }
const sKeys = [...stations.keys()].sort((a, b) => a - b);
function stringLine() {
  const U = bow.U, B = U.uBow.value, flex = B.x, strZ = B.y, nockY = B.z, tip0Z = U.uTip0Z.value, tipK = U.uTipK.value, tipC = U.uTipC.value;
  const tipZ = tip0Z - tipK * flex;
  bow.mesh.updateMatrixWorld(true);
  const out = [];
  for (const s of sKeys) {
    const a = Math.abs(s), v = new V3();
    for (const i of stations.get(s)) {
      const y = POS.getY(i) * (1 - tipC * flex) + nockY * (1 - a);
      const z = POS.getZ(i) + (tipZ - tip0Z) + (1 - a) * (strZ - tipZ);
      v.x += POS.getX(i); v.y += y; v.z += z;
    }
    v.multiplyScalar(1 / stations.get(s).length);
    out.push({ s, p: bow.mesh.localToWorld(v) });
  }
  return out;
}
// ---- her head skin and the head pieces over it (draw-face.mjs's sets, as triangles)
let skin = null;
model.traverse((o) => { if (o.isSkinnedMesh && o.geometry.getAttribute('_hidemask')) skin = o; });
const bonesOf = (m) => m.skeleton.bones.map((x) => x.name);
const headW = (m, i, bn) => { const I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight; let w = 0; for (let k = 0; k < 4; k++) if (bn[I.getComponent(i, k)] === 'Head') w += W.getComponent(i, k); return w; };
const bindY = (m) => { const bn = bonesOf(m); const at = (n) => new V3().setFromMatrixPosition(m.skeleton.boneInverses[bn.indexOf(n)].clone().invert()); const pY = at('pelvis').y, hY = at('Head').y; const k = (1.55 - 0.932) / (hY - pY), o = 0.932 - pY * k; return { k, o, bn }; };
const SETS = [];   // { part, mesh, verts:[i], tris:[[a,b,c]] }
function addSet(part, mesh, keep) {
  const ix = mesh.geometry.index, P = mesh.geometry.attributes.position, sel = new Uint8Array(P.count), tris = [];
  for (let i = 0; i < P.count; i++) if (keep(i)) sel[i] = 1;
  if (ix) for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (sel[a] && sel[b] && sel[c]) tris.push([a, b, c]); }
  const verts = []; for (let i = 0; i < P.count; i++) if (sel[i]) verts.push(i);
  if (verts.length) SETS.push({ part, mesh, verts, tris });
}
{ const { k, o, bn } = bindY(skin), P = skin.geometry.attributes.position; addSet('skin', skin, (i) => headW(skin, i, bn) > 0.3 && P.getY(i) * k + o > 1.45); }
// her hair wrap (Brea_HairWrap: the Starter's head wrap is her own, not the outfit's): its head part, over 1.45 m at
// bind (its tails and knot hang lower, cloth on the chains: `tail`, read but not graded here)
model.traverse((o) => {
  if (!o.isSkinnedMesh || o.name !== 'Brea_HairWrap') return;
  const { k, o: oo } = bindY(o), P = o.geometry.attributes.position;
  addSet('wrap', o, (i) => P.getY(i) * k + oo > 1.45);
  addSet('tail', o, (i) => P.getY(i) * k + oo <= 1.45);
});
// (the outfit's shadow proxy `Caster` draws only in the shadow pass: not read)
model.traverse((o) => {
  if (!o.isSkinnedMesh || o === skin || o.name === 'Caster' || !/^outfit:/.test(o.userData?.heroPart || '')) return;
  const bn = bonesOf(o); if (bn.indexOf('Head') < 0 || bn.indexOf('pelvis') < 0) return;
  const { k, o: oo } = bindY(o), P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight;
  const armRe = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/;
  addSet(`${o.userData.heroPart}:${o.name}`, o, (i) => { let wa = 0; for (let q = 0; q < 4; q++) if (armRe.test(bn[I.getComponent(i, q)] || '')) wa += W.getComponent(i, q); return wa <= 0.5 && headW(o, i, bn) > 0.2 && P.getY(i) * k + oo > 1.45; });
});
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const HEAD = bone('Head');
// Moller-Trumbore, segment p0 -> p1 against triangle a b c
const _e1 = new V3(), _e2 = new V3(), _pv = new V3(), _tv = new V3(), _qv = new V3(), _dr = new V3();
function segTri(p0, p1, a, b, c) {
  _dr.subVectors(p1, p0); _e1.subVectors(b, a); _e2.subVectors(c, a); _pv.crossVectors(_dr, _e2);
  const det = _e1.dot(_pv); if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det; _tv.subVectors(p0, a); const u = _tv.dot(_pv) * inv; if (u < 0 || u > 1) return false;
  _qv.crossVectors(_tv, _e1); const v = _dr.dot(_qv) * inv; if (v < 0 || u + v > 1) return false;
  const t = _e2.dot(_qv) * inv; return t >= 0 && t <= 1;
}
const _t = new V3();
const segD = (p, a, c) => { _t.subVectors(c, a); const l2 = _t.lengthSq() || 1e-9; let t = ((p.x - a.x) * _t.x + (p.y - a.y) * _t.y + (p.z - a.z) * _t.z) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(p.x - a.x - _t.x * t, p.y - a.y - _t.y * t, p.z - a.z - _t.z * t); };
const STRING_R = 0.002;
const NOSE = { i: -1 };
const mq = new THREE.Quaternion();
const local = (v) => { model.getWorldQuaternion(mq); return v.clone().sub(new V3().setFromMatrixPosition(HEAD.matrixWorld)).applyQuaternion(mq.invert()).toArray().map((x) => +x.toFixed(3)); };
/** one step's reads: per set, crossings (upper / lower half) and the nearest vertex off the string past SKIP */
function sample(i, drawS) {
  model.updateMatrixWorld(true);
  const L = stringLine();
  const nockK = L.reduce((m, q, k) => (Math.abs(q.s) < Math.abs(L[m].s) ? k : m), 0);
  // the string from SKIP m past the nock to each tip: the segments read
  const segs = [];
  for (const dir of [1, -1]) {
    let run = 0;
    for (let k = nockK; k + dir >= 0 && k + dir < L.length; k += dir) {
      const a = L[k].p, b = L[k + dir].p, l = a.distanceTo(b);
      if (run + l <= SKIP) { run += l; continue; }
      const a2 = run < SKIP ? a.clone().lerp(b, (SKIP - run) / l) : a;
      segs.push({ a: a2, b, half: (dir > 0) === (L[L.length - 1].p.y > L[0].p.y) ? 'top' : 'bottom' });
      run += l;
    }
  }
  const res = { i, drawS: +drawS.toFixed(3) };
  for (const S of SETS) {
    const W = S.verts.map((vi) => { const v = new V3(); S.mesh.getVertexPosition(vi, v); return v; });
    const idx = new Map(S.verts.map((vi, k) => [vi, k]));
    const wW = W.map((v) => S.mesh.localToWorld(v.clone()));
    let cross = 0, crossP = null, near = { d: Infinity };
    for (const sg of segs) {
      for (const [a, b, c] of S.tris) if (segTri(sg.a, sg.b, wW[idx.get(a)], wW[idx.get(b)], wW[idx.get(c)])) { cross++; if (!crossP) crossP = { half: sg.half, at: local(wW[idx.get(a)]) }; }
      for (const p of wW) { const d = segD(p, sg.a, sg.b) - STRING_R; if (d < near.d) near = { d, half: sg.half, at: p }; }
    }
    res[S.part] = { cross, crossAt: crossP, clear: +near.d.toFixed(4), clearHalf: near.half, clearAt: near.at ? local(near.at) : null };
  }
  // her nose tip (the skin's foremost vertex on her midline, found at the first read): the string's nearest approach to it
  // over the whole string (the nock's first 4 cm too), m less the string's radius
  if (NOSE.i < 0) { let best = -Infinity; const S = SETS.find((q) => q.part === 'skin'); for (const vi of S.verts) { const v = skin.localToWorld(skin.getVertexPosition(vi, new V3())); const h = local(v); if (Math.abs(h[0]) < 0.012 && h[2] > best) { best = h[2]; NOSE.i = vi; } } }
  { const n = skin.localToWorld(skin.getVertexPosition(NOSE.i, new V3())); let d = Infinity; for (let k = 0; k + 1 < L.length; k++) d = Math.min(d, segD(n, L[k].p, L[k + 1].p) - STRING_R); res.nose = +d.toFixed(4); }
  res.nock = local(L[nockK].p);
  res.top = local(L[L.length - 1].p.y > L[0].p.y ? L[L.length - 1].p : L[0].p);
  res.bot = local(L[L.length - 1].p.y > L[0].p.y ? L[0].p : L[L.length - 1].p);
  return res;
}
reset(R);
R.player.camPitch = PITCH;
const C = R.combat, p = R.player, steps = [];
const stepB = () => { step(R); placeBow(); };
C.weaponDrawn = 'bow'; p.aiming = true;
for (let i = 0; i < 50; i++) stepB();
// (read every 4th step of the draw's first half, where the string is out at the bow, and every step from draw 0.5 on)
for (let i = 0; i < 40; i++) { C.drawStrength = i / 40; stepB(); if (i >= 20 || i % 4 === 3) steps.push(sample(i, i / 40)); }
for (let i = 0; i < 40; i++) { C.drawStrength = 1; stepB(); steps.push(sample(40 + i, 1)); }
const dAim = an.debugAim?.() ?? null;
C.drawStrength = 0; p.aiming = false; C.weaponDrawn = false;
// worst per part over the steps read
const worst = {};
for (const st of steps) for (const S of SETS) {
  const r = st[S.part]; const w = worst[S.part] || (worst[S.part] = { cross: 0, crossSteps: 0, crossAt: null, clear: Infinity, clearAt: null });
  if (r.cross) { w.crossSteps++; if (r.cross > w.cross) { w.cross = r.cross; w.crossAt = { i: st.i, drawS: st.drawS, ...r.crossAt }; } }
  if (r.clear < w.clear) { w.clear = r.clear; w.clearAt = { i: st.i, drawS: st.drawS, half: r.clearHalf, at: r.clearAt }; }
}
const full = steps.filter((s) => s.drawS === 1);
// the nose: nearest over the whole draw, and per draw step (the lens in front of her sees the string cross it on the way in)
const nose = { min: Math.min(...steps.map((s) => s.nose)), at: steps.reduce((m, s) => (s.nose < m.nose ? s : m), steps[0]).drawS,
  byDraw: steps.filter((s) => s.drawS < 1 || s.i === 40).map((s) => [s.drawS, s.nose]) };
// the held full draw's nearest, per part (the draw's own worst is in `worst`)
const held = {};
for (const st of full) for (const S of SETS) {
  const r = st[S.part], h = held[S.part] || (held[S.part] = { clear: Infinity, cross: 0 });
  if (r.clear < h.clear) h.clear = r.clear; h.cross += r.cross;
}
const res = { rung: RUNG, pitch: PITCH, skip: SKIP, stations: sKeys.length, parts: SETS.map((S) => `${S.part}:${S.verts.length}v/${S.tris.length}t`), worst, held, nose,
  fullNock: full.at(-1)?.nock, fullTop: full.at(-1)?.top, fullBot: full.at(-1)?.bot, cant: +(bow.model.rotation.z).toFixed(3), cantAim: an.T.cRig.cantAim ?? null };
if (args.includes('--verbose')) res.perStep = steps;
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
console.log(`@@RESULT ${JSON.stringify(res)}`);
process.exit(0);
