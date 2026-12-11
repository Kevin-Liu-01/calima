/**
 * M4 w22 (R-M4-83, rung 4 C1): WHICH skirt points enter WHICH leg capsule on WHICH steps of the roll. Reads only; grades
 * nothing (the graded row is row.mjs C1, read the same way: the skirt as row.mjs picks it, her leg capsules as row.mjs
 * `legInner` builds them, a point more than 3 mm under a capsule's surface is "in").
 *   node tools/gates/rung4/c1-roll.mjs [--jitter 0.5 --jitter-seed 1] [--clip roll] [--all]
 * Prints, per step of the clip with a point in a leg: the roll's k, each knee's and hip's angle (deg; 180 is straight),
 * the nearest approach of each shin's line to each thigh's line (m: `calf_r~thigh_l` near 0 is her right shin through her
 * left thigh), and per (leg <- skirt piece) pair the number of points in, the deepest, its place along the leg (t), its
 * bind place and its joints. The pieces: sideL / sideR the coat's side panels (skinned to a thigh), backL / backR its back
 * panels (coatSwing.js), other:<joint> the rest (the seat). --all prints every step. The step clock is row.mjs's (the aim
 * point and two resets before the clip, as there), so `--jitter 0.5 --jitter-seed 1` reads row.mjs --three's jit1 run.
 * R4ROLL / R4ROLL2 as in row.mjs (probes of the roll's keys).
 *
 * (M4 w22 read at 8054fc86, rung 4: in every run the hits are her RIGHT shin, in two families. (a) k 0.26-0.29: her right
 *  foot still pushes on the ground while her left knee comes to her chest, and her right shin's line passes 6-29 mm from
 *  her left thigh's (through it): the shin, near its ankle, 12-20 mm into the LEFT side panel's hem. (b) k 0.37-0.41 (the
 *  fixed run; 0.37-0.38 in some jittered ones): as her right foot leaves the ground her right knee is folded 155-161 deg
 *  (the keys ask 128-141) and 14-22 deg off to the thigh's side, and the shin is 10-17 mm into the RIGHT side panel (and
 *  its seat). Both come from the roll's leg solve (src/entities/anim/shoulderRoll.js), not the coat: the step cap
 *  (_srLimit) holds the right leg 50-177 deg a step from the pose the keys and the foot's plant ask for.)
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
if (process.env.R4ROLL) { const SR = await import('../../../src/entities/anim/shoulderRoll.js'), o = JSON.parse(process.env.R4ROLL); for (const k in o) Object.assign(SR.ROLL_POSES[k], o[k]); SR.buildRoll(); }
if (process.env.R4ROLL2) { const SR = await import('../../../src/entities/anim/shoulderRoll.js'); Object.assign(SR.ROLL2, JSON.parse(process.env.R4ROLL2)); }
// (the bench's clip tables print on load: kept off this probe's output)
const log0 = console.log, warn0 = console.warn, info0 = console.info; console.log = console.warn = console.info = () => {};
const R = await makeBench({ melee: true });
const A4 = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = 'pan-4';
{ for (let i = 0; i < 3; i++) step(R); const sh = R.hero.kit?.clear?.shell; if (sh) sh.prebuild(R.hero.outfit?.row ?? null); }
const { model, an } = R;
// (as row.mjs: the aim point the page's combat sets every frame, and the bench reset twice before the clip, so the same
//  step clock (--jitter) falls on the same steps as in row.mjs's own run of the clip)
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
let own = null, skin = null;
model.traverse((o) => { if (!o.isSkinnedMesh) return; if (o.userData?.heroPart === 'outfit:armorPan4') own = o; if (o.geometry.getAttribute('_hidemask')) skin = o; });
const bn = own.skeleton.bones.map((x) => x.name), pos = own.geometry.attributes.position, si = own.geometry.attributes.skinIndex, sw = own.geometry.attributes.skinWeight;
const weightOf = (i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(bn[si.getComponent(i, k)] || '')) w += sw.getComponent(i, k); return w; };
const main = (i) => { let k0 = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k; return bn[si.getComponent(i, k0)]; };
const used = new Uint8Array(pos.count); { const ix = own.geometry.index; for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1; }
const bindOf = (n) => new V3().setFromMatrixPosition(own.skeleton.boneInverses[bn.indexOf(n)].clone().invert());
const qP = bindOf('pelvis'), qH = bindOf('Head'), QS = (1.55 - 0.932) / (qH.y - qP.y), QO = new V3(0, 0.932, -0.046).addScaledVector(qP, -QS);
const bindP = (i) => new V3().fromBufferAttribute(pos, i).multiplyScalar(QS).add(QO);
const skirt = [];
for (let i = 0; i < pos.count; i++) { if (!used[i]) continue; const y = bindP(i).y; if (weightOf(i, /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/) > 0.5) continue; if (weightOf(i, /^Head$/) > 0.2 && y > 1.45) continue; if (weightOf(i, /^(thigh_|coat_)/) > 0.05 && y < 1.04) skirt.push(i); }
// the piece a skirt point belongs to: its main joint's family (side panel = thigh_l / thigh_r, or coat_side_l / coat_side_r
// since M4 w23 (src/hero/coatSwing.js COAT_SIDE); back panel = coat_l / coat_r)
const piece = (i) => { const m = main(i); return /^thigh_l|^calf_l|^coat_side_l/.test(m) ? 'sideL' : /^thigh_r|^calf_r|^coat_side_r/.test(m) ? 'sideR' : /^coat_l/.test(m) ? 'backL' : /^coat_r/.test(m) ? 'backR' : `other:${m}`; };
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const wp = (b) => new V3().setFromMatrixPosition(b.matrixWorld);
const kbn = skin.skeleton.bones.map((x) => x.name), kSi = skin.geometry.attributes.skinIndex, kSw = skin.geometry.attributes.skinWeight;
const L = {};
for (const s of ['l', 'r']) { L[`thigh_${s}`] = { a: bone(`thigh_${s}`), c: bone(`calf_${s}`) }; L[`calf_${s}`] = { a: bone(`calf_${s}`), c: bone(`foot_${s}`) }; }
model.updateMatrixWorld(true);
for (const [n, G] of Object.entries(L)) { const a = wp(G.a), c = wp(G.c), d = c.clone().sub(a), l2 = d.lengthSq(), ds = [], v = new V3(); for (let i = 0; i < kSi.count; i++) { let w = 0, wl = 0; for (let k = 0; k < 4; k++) { const nm = kbn[kSi.getComponent(i, k)] || ''; if (nm === n) w += kSw.getComponent(i, k); if (/^(thigh|calf|pelvis)/.test(nm)) wl += kSw.getComponent(i, k); } if (wl <= 0.9 || w < 0.9) continue; skin.getVertexPosition(i, v); skin.localToWorld(v); const t = v.clone().sub(a).dot(d) / l2; if (t < 0.08 || t > 0.92) continue; ds.push(v.sub(a).addScaledVector(d, -t).length()); } ds.sort((x, y) => x - y); G.r = ds.length ? ds[Math.floor(ds.length * 0.2)] - 0.005 : 0.05; }
log0('leg radii', Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.r.toFixed(4)])), 'skirt points', skirt.length);
const segSeg = (p1, q1, p2, q2) => { // closest distance between two segments
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t; const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0; t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
};
const bend = (s) => { const a = wp(bone(`thigh_${s}`)), c = wp(bone(`calf_${s}`)), f = wp(bone(`foot_${s}`)), pv = wp(bone('pelvis')), sp = wp(bone('spine_03')); return { knee: 180 - c.clone().sub(a).angleTo(f.clone().sub(c)) / Math.PI * 180, hip: 180 - c.clone().sub(a).angleTo(sp.clone().sub(pv)) / Math.PI * 180 }; };
const clip = flag('--clip', 'roll'), ALL = args.includes('--all');
reset(R); reset(R);
console.log = log0; console.warn = warn0; console.info = info0;
let n = 0, frames = 0, worst = 0;
const v = new V3();
CLIPS[clip].run(R, () => {
  n++; model.updateMatrixWorld(true);
  const pts = skirt.map((i) => { own.getVertexPosition(i, v); return own.localToWorld(v.clone()); });
  const hits = {}; let deep = 0;
  for (const [ln, G] of Object.entries(L)) {
    const a = wp(G.a), c = wp(G.c), d = c.clone().sub(a), l2 = d.lengthSq();
    pts.forEach((p, k) => { const t = p.clone().sub(a).dot(d) / l2; if (t <= 0.04 || t >= 0.96) return; const q = p.clone().sub(a).addScaledVector(d, -t).length(), dd = G.r - q, pc = piece(skirt[k]), key = `${ln}<-${pc}`;
      const h = hits[key] ?? (hits[key] = { n: 0, deep: -9, at: null });
      if (dd > 0.003) h.n++;
      if (dd > h.deep) { h.deep = dd; h.at = { t: +t.toFixed(2), bind: bindP(skirt[k]).toArray().map((x) => +x.toFixed(3)), joints: [0, 1, 2, 3].map((z) => `${bn[si.getComponent(skirt[k], z)]}:${sw.getComponent(skirt[k], z).toFixed(2)}`).filter((x) => !/:0.00$/.test(x)).join(' ') }; }
      deep = Math.max(deep, dd); });
  }
  if (deep > 0.003) frames++; worst = Math.max(worst, deep);
  if (!(deep > 0.003) && !ALL) return;
  const bl = bend('l'), br = bend('r');
  const ax = (s, part) => part === 'thigh' ? [wp(bone(`thigh_${s}`)), wp(bone(`calf_${s}`))] : [wp(bone(`calf_${s}`)), wp(bone(`foot_${s}`))];
  const cross = { 'calf_r~thigh_l': +segSeg(...ax('r', 'calf'), ...ax('l', 'thigh')).toFixed(3), 'calf_r~thigh_r': +segSeg(...ax('r', 'calf'), ...ax('r', 'thigh')).toFixed(3), 'calf_l~thigh_r': +segSeg(...ax('l', 'calf'), ...ax('r', 'thigh')).toFixed(3), 'calf_l~thigh_l': +segSeg(...ax('l', 'calf'), ...ax('l', 'thigh')).toFixed(3) };
  console.log(`step ${n} k ${(R.player.dodgeK ?? -1).toFixed(3)} deepest ${(deep * 1000).toFixed(1)} mm | knee L ${bl.knee.toFixed(0)} R ${br.knee.toFixed(0)} hip L ${bl.hip.toFixed(0)} R ${br.hip.toFixed(0)} | axes ${JSON.stringify(cross)}`);
  for (const [key, h] of Object.entries(hits)) if (h.n || (ALL && h.deep > -0.03)) console.log(`   ${key.padEnd(18)} in ${String(h.n).padStart(3)}  deepest ${(h.deep * 1000).toFixed(1).padStart(6)} mm  t ${h.at.t}  bind ${JSON.stringify(h.at.bind)}  ${h.at.joints}`);
});
console.log(`${clip}: ${frames} steps with a skirt point > 3 mm in a leg, deepest ${(worst * 1000).toFixed(1)} mm`);
