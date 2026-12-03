/**
 * M3 area G1: RUNG 3 ON HER, in Node (no browser): the game's animator and hero rig on Brea dressed in the Reckoner
 * (armor-pan-3.glb bound over the Starter by src/hero/outfit.js, as the game binds it), stepped at 60 Hz through the
 * sweep's clips (idle, run, sprint, crouch, roll, mantle, climb, slide, jump, sit, the lance and the bow drawn and stowed)
 * and the Survey Kite's open, glide and fold on the flight law.
 *
 *   node tools/gates/hero-sweep/rung3-row.mjs [--only idle,run,...] [--json out.json]
 *
 * ROWS
 *   hands     each wrist-to-knuckle and forearm against the plates (scutes, satchel, greaves): the nearest vertex to the
 *             limb's axis less its radius (hand 0.035, forearm 0.038 m); a step with any under -0.01 m fails
 *   face      the scutes against her head (a 0.105 m sphere at the skull's centre): never inside it
 *   stow      the stowed kit's lance, bow, quiver and case pieces against the plates and the cowl: the nearest two vertices;
 *             bar 4 mm or more (a plate in a stowed haft reads 0)
 *   kite      the furled roll (0.05 m round, 0.95 m long) against the plates and the cowl in the open and the fold: the
 *             roll's axis no nearer a vertex than its radius less 5 mm
 *   bars      the owner's: 0 steps with a wrist behind the head plane above the shoulders or over the head (M3 R10)
 *   C1        the tabard in her legs: a vertex under her skin by more than 3 mm; frames, beside the Starter's own front
 *             panels on the same read
 *   C1strap   (M3 wave 4) the bag's shoulder strap over the belt, which C1 counted as tabard before: against the Starter's own
 *             belt and belly on the same frames
 *   C2        standing, the tabard's hem moves only as the thighs it rides do: 0.05 m/s or less against them on average after 2 s
 *   C3        the tabard's edges: no edge over 1.46 of its length in any clip (the recipe's own bar)
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, SPEEDS, CLIPS } = await import('./bench.mjs');
const { loadDressed, THREE } = await import('./load.mjs');
const { createFlightBody, openAt, stepFlight } = await import('../../../src/game/kite/flight.js');
const { buildSurveyKite, placeKite } = await import('../../../src/entities/anim/kite/surveyKite.js');
const { flatWorld } = await import('../kite/world.mjs');
const { buildSweep } = await import('./measure.mjs');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;

const A3 = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-3.glb') });
const R = await makeBench({ melee: true });
R.ctx.assets.models.armorPan3 = A3.parts.heroOutfitPan1;
R.hero.outfit.equip('armorPan3');
R.hero.loadout.armorId = 'pan-3';
R.M = buildSweep(R, THREE);
const { an, model } = R, b = an.b;

/* ---- the rung's own mesh, its vertices by piece (their bind place and joints) */
let own = null, kit = null, skin = null, starter = null;
model.traverse((o) => {
  if (!o.isSkinnedMesh) return;
  const hp = o.userData?.heroPart || '';
  if (hp === 'outfit:armorPan3') own = o; else if (/^outfit:/.test(hp) && o.name !== 'Caster' && !starter) starter = o;
  else if (hp === 'stowkit') kit = o;
  if (o.geometry.getAttribute('_hidemask')) skin = o;
});
if (!own || !kit || !skin || !starter) throw new Error(`rung3-row: own ${!!own} kit ${!!kit} skin ${!!skin} starter ${!!starter}`);
const bn = own.skeleton.bones.map((x) => x.name), pos = own.geometry.attributes.position, si = own.geometry.attributes.skinIndex, sw = own.geometry.attributes.skinWeight;
const invB = own.skeleton.boneInverses;
void invB;
const P = { scutes: [], satchel: [], greaves: [], tabard: [], cowl: [], strap: [] };
const topBone = (i) => { let k0 = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k; return [bn[si.getComponent(i, k0)], sw.getComponent(i, k0)]; };
const anyBone = (i, re) => { for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.05 && re.test(bn[si.getComponent(i, k)])) return true; return false; };
// The file's positions are quantised. The bind place in metres is read back off two joints whose place is known
// (Brea's pelvis 0.932 m and head 1.550 m up at bind): one uniform scale and one offset.
const bindOf = (n) => new V3().setFromMatrixPosition(own.skeleton.boneInverses[bn.indexOf(n)].clone().invert());
const qP = bindOf('pelvis'), qH = bindOf('Head'), QS = (1.55 - 0.932) / (qH.y - qP.y), QO = new V3(0, 0.932, -0.046).addScaledVector(qP, -QS);
const bindP = Array.from({ length: pos.count }, (_, i) => new V3().fromBufferAttribute(pos, i).multiplyScalar(QS).add(QO));
globalThis.__bindRange = [Math.min(...bindP.map((q) => q.y)), Math.max(...bindP.map((q) => q.y))].map((v) => +v.toFixed(3));
for (let i = 0; i < pos.count; i++) {
  const [n, w] = topBone(i), y = bindP[i].y, x = bindP[i].x;
  if (y < 1.06 && y > 0.5 && Math.abs(x) < 0.09 + 0.075 * (1.06 - y) / 0.5 && bindP[i].z > 0.06 && anyBone(i, /^(pelvis|thigh)/) && (y > 0.83 || (bindP[i].z > 0.1 && /^(thigh|pelvis)/.test(n)))) P.tabard.push(i);
  else if (y > 1.02 && y < 1.13 && Math.abs(x) < 0.17 && bindP[i].z > 0.06 && anyBone(i, /^(pelvis|thigh)/)) P.strap.push(i);
  else if (/^calf/.test(n) && w > 0.99) P.greaves.push(i);
  else if (n === 'thigh_l' && w > 0.99 && y < 0.8 && bindP[i].x > 0.17) P.satchel.push(i);
  else if (/^clavicle/.test(n) && w > 0.99) P.scutes.push(i);
  else if (y > 1.35 && Math.abs(x) < 0.2 && anyBone(i, /^(neck_01|clavicle)/)) P.cowl.push(i);
}
// the tabard's edges
const idx = own.geometry.index, inTab = new Set(P.tabard), edges = [], seen = new Set();
for (let t = 0; t < idx.count; t += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) {
  const i = idx.getX(t + a), j = idx.getX(t + c);
  if (!inTab.has(i) || !inTab.has(j)) continue;
  const k = i < j ? `${i}_${j}` : `${j}_${i}`; if (seen.has(k)) continue; seen.add(k);
  const L = new V3().fromBufferAttribute(pos, i).distanceTo(new V3().fromBufferAttribute(pos, j));
  if (L > 0.012) edges.push([i, j, L]);
}
const scale0 = {};
const wv = (mesh, i, out) => { mesh.getVertexPosition(i, out); return mesh.localToWorld(out); };
const setOf = (mesh, list, stride = 1) => { const o = []; for (let k = 0; k < list.length; k += stride) o.push(wv(mesh, list[k], new V3())); return o; };
const wp = (bone, out = new V3()) => out.setFromMatrixPosition(bone.matrixWorld);
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const B = Object.fromEntries(['hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'Head'].map((n) => [n, bone(n)]));
const PC = kit.geometry.getAttribute('_piece'), kitL = { lance: [], bow: [], quiver: [] };
for (let i = 0; i < kit.geometry.attributes.position.count; i++) { const c = Math.round(PC.getX(i)); if (c === 1) kitL.lance.push(i); else if (c === 2) kitL.bow.push(i); else if (c === 4) kitL.quiver.push(i); }
// the Starter's front panels, for C1's comparison; her skin (legs) as points with normals
const sbn = starter.skeleton.bones.map((x) => x.name), sSi = starter.geometry.attributes.skinIndex, sSw = starter.geometry.attributes.skinWeight;
const panelV = [];
for (let i = 0; i < starter.geometry.attributes.position.count; i += 2) { let w = 0; for (let k = 0; k < 4; k++) if (/^(dyn_panel[LR]|cl_panel[LR])/.test(sbn[sSi.getComponent(i, k)] || '')) w += sSw.getComponent(i, k); if (w > 0.5 && starter.geometry.attributes.position.getY(i) > 0.5) panelV.push(i); }
const bootV = [];
for (let i = 0; i < starter.geometry.attributes.position.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(calf|foot)_/.test(sbn[sSi.getComponent(i, k)] || '')) w += sSw.getComponent(i, k); if (w > 0.9) bootV.push(i); }
// (the Starter's own front, belt to above the hips: what the tabard lies on, C1's second comparison)
const sPos = starter.geometry.attributes.position, sBindOf = (n) => new V3().setFromMatrixPosition(starter.skeleton.boneInverses[sbn.indexOf(n)].clone().invert());
const sP = sBindOf('pelvis'), sQ = (1.55 - 0.932) / (sBindOf('Head').y - sP.y), sO = new V3(0, 0.932, -0.046).addScaledVector(sP, -sQ), bellyV = [];
for (let i = 0; i < sPos.count; i++) { const q = new V3().fromBufferAttribute(sPos, i).multiplyScalar(sQ).add(sO); let w = 0; for (let k = 0; k < 4; k++) if (/^(pelvis|spine)/.test(sbn[sSi.getComponent(i, k)] || '')) w += sSw.getComponent(i, k); if (Math.abs(q.x) < 0.12 && q.y > 0.9 && q.y < 1.12 && q.z > 0.06 && w > 0.8) bellyV.push(i); }
const kbn = skin.skeleton.bones.map((x) => x.name), kSi = skin.geometry.attributes.skinIndex, kSw = skin.geometry.attributes.skinWeight, legV = [];
for (let i = 0; i < kSi.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(thigh|calf|pelvis)/.test(kbn[kSi.getComponent(i, k)] || '')) w += kSw.getComponent(i, k); if (w > 0.9) legV.push(i); }
const legInner = {};
for (const s of ['l', 'r']) { legInner[`thigh_${s}`] = { a: bone(`thigh_${s}`), c: bone(`calf_${s}`) }; legInner[`calf_${s}`] = { a: bone(`calf_${s}`), c: bone(`foot_${s}`) }; }
// each leg segment's inner radius: the 20th percentile of its skin's distance to the axis, less 5 mm (the sweep's grader)
model.updateMatrixWorld(true);
for (const [n, L] of Object.entries(legInner)) {
  const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(), ds = [], v = new V3();
  for (const i of legV) { let w = 0; for (let k = 0; k < 4; k++) if (kbn[kSi.getComponent(i, k)] === n) w += kSw.getComponent(i, k); if (w < 0.9) continue; wv(skin, i, v); const t = v.clone().sub(a).dot(d) / l2; if (t < 0.08 || t > 0.92) continue; ds.push(v.sub(a).addScaledVector(d, -t).length()); }
  ds.sort((x, y) => x - y); L.r = ds.length ? ds[Math.floor(ds.length * 0.2)] - 0.005 : 0.05;
}
const inLegs = (pts) => { let deep = 0; for (const L of Object.values(legInner)) { const a = wp(L.a), c = wp(L.c), d = new V3().subVectors(c, a), l2 = d.lengthSq(); for (const p of pts) { const t = (p.x - a.x) * d.x / l2 + (p.y - a.y) * d.y / l2 + (p.z - a.z) * d.z / l2; if (t <= 0.04 || t >= 0.96) continue; const q = Math.hypot(p.x - a.x - d.x * t, p.y - a.y - d.y * t, p.z - a.z - d.z * t); deep = Math.max(deep, L.r - q); } } return deep; };
const segD = (p, a, c, tmp) => { tmp.subVectors(c, a); const l2 = tmp.lengthSq() || 1e-9; let t = ((p.x - a.x) * tmp.x + (p.y - a.y) * tmp.y + (p.z - a.z) * tmp.z) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(p.x - a.x - tmp.x * t, p.y - a.y - tmp.y * t, p.z - a.z - tmp.z * t); };
const _t = new V3();
const nearest = (X, Y) => { let m = Infinity; for (const p of X) for (const q of Y) { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };

console.log('bind y', globalThis.__bindRange, Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.length])));
const out = { verts: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.length])), tabardEdges: edges.length, legInner: Object.fromEntries(Object.entries(legInner).map(([k, v]) => [k, +v.r.toFixed(3)])), clips: {} };
const kite = buildSurveyKite({ furl: 0 });
(an.space?.root || model).add(kite.group);

function begin() { return { steps: 0, hand: { min: Infinity, bad: 0, at: null }, face: { min: Infinity, bad: 0 }, stow: { min: Infinity, at: null }, legs: { frames: 0, deep: 0 }, strap: { frames: 0, deep: 0 }, panels: { frames: 0, deep: 0 }, belly: { frames: 0, deep: 0 }, shin: { greave: 0, boot: 0, gMin: 0, bMin: 0 }, stretch: { max: 0, over: 0 }, behind: 0, roll: { min: Infinity, at: null } }; }
let step0 = 0;
function sample(S, name, { held = null, info = null } = {}) {
  S.steps++; step0++;
  model.updateMatrixWorld(true);
  const plates = { scutes: setOf(own, P.scutes), satchel: setOf(own, P.satchel), greaves: setOf(own, P.greaves, 2) };
  for (const s of ['l', 'r']) {
    const h = wp(B[`hand_${s}`]), m = wp(B[`middle_01_${s}`]), e = wp(B[`lowerarm_${s}`]);
    for (const [k, pts] of Object.entries(plates)) {
      if (k === 'greaves' && name !== 'crouch' && name !== 'roll' && name !== 'sit') continue;
      for (const p of pts) {
        const d = Math.min(segD(p, h, m, _t) - 0.035, segD(p, e, h, _t) - 0.038);
        if (d < S.hand.min) { S.hand.min = d; S.hand.at = `${s} ${k} step ${S.steps}`; }
      }
    }
  }
  { let bad = false; for (const s of ['l', 'r']) { const h = wp(B[`hand_${s}`]), m = wp(B[`middle_01_${s}`]), e = wp(B[`lowerarm_${s}`]); for (const [k, pts] of Object.entries(plates)) { if (k === 'greaves') continue; for (const p of pts) if (Math.min(segD(p, h, m, _t) - 0.035, segD(p, e, h, _t) - 0.038) < -0.01) { bad = true; break; } } } if (bad) S.hand.bad++; }
  // the greaves beside the Starter's own boots on the same read (a tucked knee brings the shin to the hand whatever is on it)
  if (/^(crouch|roll|sit|climb|mantle|slide)$/.test(name)) {
    const deep = (pts) => { let d = 0; for (const s of ['l', 'r']) { const h = wp(B[`hand_${s}`]), m = wp(B[`middle_01_${s}`]), e = wp(B[`lowerarm_${s}`]); for (const p of pts) d = Math.min(d, segD(p, h, m, _t) - 0.035, segD(p, e, h, _t) - 0.038); } return d; };
    const g = deep(plates.greaves), bt = deep(setOf(starter, bootV, 3));
    if (g < -0.01) S.shin.greave++; if (bt < -0.01) S.shin.boot++; S.shin.gMin = Math.min(S.shin.gMin, g); S.shin.bMin = Math.min(S.shin.bMin, bt);
  }
  const hd = B.Head, c = hd.localToWorld(new V3(0, 0.1 / (hd.matrixWorld.getMaxScaleOnAxis() || 1), 0));
  let f = Infinity; for (const p of plates.scutes) f = Math.min(f, p.distanceTo(c) - 0.105);
  S.face.min = Math.min(S.face.min, f); if (f < 0) S.face.bad++;
  if (step0 % 4 === 0) {
    const mine = [...plates.scutes, ...plates.satchel, ...setOf(own, P.cowl, 2)];
    for (const [k, list] of Object.entries(kitL)) {
      if ((k === 'lance' && held === 'lance') || (k === 'bow' && held === 'bow')) continue;
      const d = nearest(setOf(kit, list, 3).filter((q) => Number.isFinite(q.x)), mine);
      if (d < S.stow.min) { S.stow.min = d; S.stow.at = `${k} step ${S.steps}`; }
    }
    const tab = setOf(own, P.tabard), deep = inLegs(tab), dp = inLegs(setOf(starter, panelV, 2));
    const ds2 = inLegs(setOf(own, P.strap)); if (ds2 > 0.003) S.strap.frames++; S.strap.deep = Math.max(S.strap.deep, ds2);
    if (deep > 0.003) S.legs.frames++; S.legs.deep = Math.max(S.legs.deep, deep);
    const db = inLegs(setOf(starter, bellyV, 2));
    if (db > 0.003) S.belly.frames++; S.belly.deep = Math.max(S.belly.deep, db);
    if (dp > 0.003) S.panels.frames++; S.panels.deep = Math.max(S.panels.deep, dp);
    const at = new Map(P.tabard.map((i, k) => [i, tab[k]])), sc = scale0.k;
    for (const [i, j, L] of edges) { const r = at.get(i).distanceTo(at.get(j)) / (L * sc); if (r > S.stretch.max) S.stretch.max = r; if (r > 1.46) S.stretch.over++; }
  }
  const hg = R.M.hangCheck();
  for (const s of ['l', 'r']) if (hg[s] && hg[s].front <= 0) { const w = wp(B[`hand_${s}`]).y, sh = Math.min(wp(b.upArmL.bone).y, wp(b.upArmR.bone).y); if (w >= sh) { S.behind++; break; } }
  if (info && info.kite.furl < 0.05) {
    const root = an.space?.root || model, q = new THREE.Quaternion().fromArray(info.kite.quat), cc = new V3().fromArray(info.kite.pos), ax = new V3(1, 0, 0).applyQuaternion(q).multiplyScalar(0.475);
    const a = root.localToWorld(cc.clone().sub(ax)), e = root.localToWorld(cc.clone().add(ax));
    for (const p of [...plates.scutes, ...plates.satchel, ...setOf(own, P.cowl, 2)]) { const d = segD(p, a, e, _t); if (d < S.roll.min) { S.roll.min = d; S.roll.at = `step ${S.steps}`; } }
  }
}
reset(R);
model.updateMatrixWorld(true);
// the mesh's own scale (bind to world): read off a rigid piece, the scutes
{ const a = P.scutes[0], c = P.scutes[40]; scale0.k = wv(own, a, new V3()).distanceTo(wv(own, c, new V3())) / new V3().fromBufferAttribute(pos, a).distanceTo(new V3().fromBufferAttribute(pos, c)); }
out.scale = +scale0.k.toFixed(4);
const ONLY = flag('--only') ? flag('--only').split(',') : ['idle', 'run', 'sprint', 'crouch', 'roll', 'mantle', 'climb', 'slide', 'jump', 'sit', 'unstowLance', 'stowLance', 'unstowBow', 'stowBow', 'alidade', 'kite'];
for (const name of ONLY) {
  reset(R);
  const S = begin();
  if (name === 'kite') {
    for (let i = 0; i < 20; i++) { R.player.grounded = false; step(R); }
    const f = createFlightBody(), w = flatWorld({ flyable: () => true });
    let s = openAt(f, { x: 0, y: 30, z: 0, headingDeg: 0, groundY: 0 }), t = 0;
    while (t < 8 && s !== 'none') {
      an.setKiteFlight(s, f.t, { bank: 0, forced: false });
      step(R);
      const info = an.hangPoseInfo?.();
      if (info?.kite && placeKite) { /* the roll is read from the solve */ }
      sample(S, name, { info });
      s = stepFlight(s, f, { bank: 0, fold: t > 2.5 }, w, 1 / 60); t += 1 / 60;
    }
    for (let i = 0; i < 90; i++) { R.player.grounded = i > 30; an.setKiteFlight('none'); step(R); sample(S, name); }
  } else {
    const held = /Lance/.test(name) ? 'lance' : /Bow/.test(name) ? 'bow' : null;
    CLIPS[name].run(R, () => sample(S, name, { held }));
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  out.clips[name] = { steps: S.steps, hand: r(S.hand.min), handBad: S.hand.bad, handAt: S.hand.at, face: r(S.face.min), faceBad: S.face.bad, stow: r(S.stow.min), stowAt: S.stow.at, strap: S.strap.frames, strapDeep: r(S.strap.deep), legs: S.legs.frames, legsDeep: r(S.legs.deep), panels: S.panels.frames, panelsDeep: r(S.panels.deep), belly: S.belly.frames, bellyDeep: r(S.belly.deep), greave: S.shin.greave, boot: S.shin.boot, greaveMin: r(S.shin.gMin), bootMin: r(S.shin.bMin), stretch: r(S.stretch.max), stretchOver: S.stretch.over, behind: S.behind, roll: r(S.roll.min), rollAt: S.roll.at };
  console.log(name.padEnd(12), JSON.stringify(out.clips[name]));
}
// C2: standing still, the hem's speed after 2 s
{
  reset(R); for (let i = 0; i < 120; i++) step(R);
  const hem = P.tabard.filter((i) => bindP[i].y < 0.83); const hemS = hem.filter((_, k) => k % 3 === 0), thighM = () => ['thigh_l', 'thigh_r'].map((q) => own.skeleton.bones[bn.indexOf(q)].matrixWorld.clone()); let prevT = thighM(), prev = setOf(own, hem, 3), mx = 0, sum = 0, n = 0;
  for (let k = 0; k < 120; k++) { step(R); model.updateMatrixWorld(true); const cur = setOf(own, hem, 3); let v = 0; const D0 = prevT, T = thighM(); cur.forEach((p, i) => { const k = topBone(hemS[i])[0] === 'thigh_r' ? 1 : 0, q = prev[i].clone().applyMatrix4(D0[k].clone().invert()).applyMatrix4(T[k]); v = Math.max(v, p.distanceTo(q) * 60); }); prevT = T; mx = Math.max(mx, v); sum += v; n++; prev = cur; }
  out.C2 = { maxMS: +mx.toFixed(4), meanMS: +(sum / n).toFixed(4), hemVerts: hem.length };
  console.log('C2', JSON.stringify(out.C2));
}
const c = Object.values(out.clips), sum = (k) => c.reduce((a, x) => a + (x[k] ?? 0), 0), min = (k) => Math.min(...c.map((x) => x[k] ?? Infinity)), max = (k) => Math.max(...c.map((x) => x[k] ?? -Infinity));
out.rows = {
  hands: { pass: sum('handBad') === 0, steps: sum('handBad'), min: min('hand') }, face: { pass: sum('faceBad') === 0, min: min('face') }, stow: { pass: min('stow') >= 0.004, min: min('stow') },
  kite: { pass: !out.clips.kite || out.clips.kite.roll >= 0.045, min: out.clips.kite?.roll ?? null }, bars: { pass: sum('behind') === 0, steps: sum('behind') },
  C1: { pass: sum('legs') <= sum('panels'), tabardFrames: sum('legs'), tabardDeepest: max('legsDeep'), starterPanelFrames: sum('panels'), starterPanelDeepest: max('panelsDeep') },
  C1belly: { pass: sum('legs') <= sum('belly') && max('legsDeep') <= max('bellyDeep'), tabardFrames: sum('legs'), tabardDeepest: max('legsDeep'), starterBellyFrames: sum('belly'), starterBellyDeepest: max('bellyDeep') },
  C1strap: { pass: sum('strap') <= sum('belly') && max('strapDeep') <= max('bellyDeep'), strapFrames: sum('strap'), strapDeepest: max('strapDeep'), starterBellyFrames: sum('belly'), starterBellyDeepest: max('bellyDeep') },
  shins: { pass: sum('greave') <= sum('boot'), greaveSteps: sum('greave'), starterBootSteps: sum('boot'), greaveMin: min('greaveMin'), bootMin: min('bootMin') },
  C2: { pass: out.C2.meanMS <= 0.05, ...out.C2 }, C3: { pass: sum('stretchOver') === 0, max: max('stretch'), over: sum('stretchOver') },
};
console.log(JSON.stringify(out.rows, null, 1));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
