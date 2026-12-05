/**
 * M4 w0d fix round (R-M4-3): the coat's back panels against the stowed kit, step by step, in Node. For one clip of the
 * sweep on rung 4, prints each back panel's angles, the thigh's floors under them, the gap the panel keeps from the kit's
 * capsules and how far the kit hold turned it.
 *   node tools/gates/rung4/coat-kit-trace.mjs --clip unstowLance [--from 50 --to 70]
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
// (--off: the coat without its kit hold, as it was before R-M4-3)
if (args.includes('--off')) { const { COAT_KIT } = await import('../../../src/hero/coatSwing.js'); COAT_KIT.KIT_ITER = 0; }
const R = await makeBench({ melee: true });
const A = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
R.hero.outfit.equip('armorPan4');
R.hero.loadout.armorId = 'pan-4';
const name = flag('--clip', 'unstowLance'), from = +flag('--from', 0), to = +flag('--to', 1e9);
// (--time: what the coat's update costs per step, with its kit hold, over the clip: mean and worst, ms)
const T = [];
const TH = [];
if (args.includes('--time')) { const { CoatSwing } = await import('../../../src/hero/coatSwing.js'); for (const f of ['_kitHold', '_kitFrame']) { const u0 = CoatSwing.prototype[f]; CoatSwing.prototype[f] = function (...a) { const t = process.hrtime.bigint(); const r = u0.apply(this, a); TH.push(Number(process.hrtime.bigint() - t) / 1e6); return r; }; } }
if (args.includes('--time')) { const { CoatSwing } = await import('../../../src/hero/coatSwing.js'), u0 = CoatSwing.prototype.update; CoatSwing.prototype.update = function (dt) { const t = process.hrtime.bigint(); u0.call(this, dt); T.push(Number(process.hrtime.bigint() - t) / 1e6); }; }
// (--pre a,b,c: run these clips first, as the row does before this one: state that outlives reset() shows)
for (const c of (flag('--pre') ? flag('--pre').split(',') : [])) { reset(R); CLIPS[c].run(R, () => {}); }
reset(R);
let n = 0;
const t0 = performance.now();
CLIPS[name].run(R, () => {
  n++;
  if (n < from || n > to) return;
  const C = R.hero.outfit.coat, I = C.info();
  // (and the same gap read again now, after the step: anything that moved the kit or the coat after the hold shows here)
  R.model.updateMatrixWorld(true);
  const nCap = C._kitFrame(), again = C.joints.map((J) => { const sv = [J.P[0], J.Q[0], J.P[1], J.Q[1]]; C._kitHold(J, nCap, { A_MAX: J.P[0], Q_MAX: J.Q[0] }); const g = J.kit.gap; J.P[0] = sv[0]; J.Q[0] = sv[1]; J.P[1] = sv[2]; J.Q[1] = sv[3]; return +g.toFixed(4); });
  console.log(n, 'hidden', R.hero.kit.hidden, I.map((j, k) => `${j.name} p ${j.p} q ${j.q} floor ${j.pushP}/${j.pushQ} kitGap ${j.kitGap} now ${again[k]} moved ${j.kitMoved}`).join(' | '), 'clear', JSON.stringify(R.hero.kit.clear?.info));
});
console.log('steps', n, 'ms', (performance.now() - t0).toFixed(0));
console.log('reads/skips', JSON.stringify(R.hero.outfit.coat.info().map((j) => [j.name, j.kitReads, j.kitSkips])));
if (TH.length) { const S = TH.slice(30).sort((a, b) => a - b); console.log('kit hold parts ms (per call): mean', (S.reduce((a, b) => a + b, 0) / S.length).toFixed(4), 'p95', S[Math.floor(S.length * 0.95)].toFixed(4), 'worst', S[S.length - 1].toFixed(4), 'per step', (S.reduce((a, b) => a + b, 0) / (T.length || 1)).toFixed(4)); }
if (T.length) { const S = T.slice(10).sort((a, b) => a - b); console.log('coat update ms: mean', (S.reduce((a, b) => a + b, 0) / S.length).toFixed(4), 'p95', S[Math.floor(S.length * 0.95)].toFixed(4), 'worst', S[S.length - 1].toFixed(4), 'steps', S.length); }
// (--check: at the last step, the panel's vertices as the hold predicts them against the mesh's own skinning, and the
//  kit's capsules against the kit's own vertices)
if (args.includes('--check')) {
  const THREE = await import('three');
  const C = R.hero.outfit.coat, own = C.own, V = THREE.Vector3;
  R.model.updateMatrixWorld(true);
  for (const J of C.joints) {
    const K = J.kit;
    const nCap = C._kitFrame(); C._kitHold(J, nCap, { A_MAX: 9, Q_MAX: 9 });
    C._kitGap(J, J.P[0], J.Q[0], nCap, 0.01);
    // H again
    const L = new THREE.Matrix4().copy(own.matrixWorld).multiply(own.bindMatrixInverse), H = L.clone().multiply(J.pelvis.matrixWorld).multiply(K.L0);
    let worst = 0, n = 0;
    const used = []; { const ix = own.geometry.index; const u = new Uint8Array(own.geometry.attributes.position.count); for (let t = 0; t < ix.count; t++) u[ix.getX(t)] = 1; u.forEach((x, i) => { if (x) used.push(i); }); }
    // match by bind position: rebuild the sample list order (the hold keeps vertices with hang weight >= 0.02, in index order)
    const bn = own.skeleton.bones, si = own.geometry.attributes.skinIndex, sw = own.geometry.attributes.skinWeight, hang = new Set([J.bone, ...J.steps.map((s) => s.bone)]);
    let k = 0;
    for (const i of used) { let w = 0; for (let q = 0; q < 4; q++) if (hang.has(bn[si.getComponent(i, q)])) w += sw.getComponent(i, q); if (w < 0.02) continue; const real = own.getVertexPosition(i, new V()).applyMatrix4(own.matrixWorld); const uu = new V(K.u[k * 3], K.u[k * 3 + 1], K.u[k * 3 + 2]), pred = new V(K.o[k * 3], K.o[k * 3 + 1], K.o[k * 3 + 2]); [1, 1 / 3, 2 / 3].forEach((f, l) => { const wt = K.w[k * 3 + l]; if (!wt) return; const qq = new THREE.Quaternion().setFromAxisAngle(new V(0, 0, J.side), J.Q[0] * f).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), J.P[0] * f)); pred.addScaledVector(uu.clone().applyQuaternion(qq), wt); }); pred.applyMatrix4(H); worst = Math.max(worst, real.distanceTo(pred)); k++; n++; }
    console.log(J.bone.name, 'samples', K.n, n, 'worst predicted-vs-real', worst.toFixed(5));
  }
  const km = R.hero.kit.meshes[0], PI = km.geometry.getAttribute('_piece'), W = C._capW, nCap = C._kitFrame();
  let out = 0, wo = 0;
  for (let i = 0; i < PI.count; i++) { const b = Math.round(PI.getX(i)); if (!(b === 1 || b === 2 || b === 4) || (R.hero.kit.hidden & b)) continue; const p = km.getVertexPosition(i, new V()).applyMatrix4(km.matrixWorld); let m = Infinity; for (let c = 0; c < nCap; c++) { const o = c * 7, a = new V(W[o], W[o + 1], W[o + 2]), e = new V(W[o + 3], W[o + 4], W[o + 5]), d = e.clone().sub(a); let t = p.clone().sub(a).dot(d) / d.lengthSq(); t = Math.max(0, Math.min(1, t)); m = Math.min(m, a.clone().addScaledVector(d, t).distanceTo(p) - W[o + 6]); } if (m > 1e-4) { out++; wo = Math.max(wo, m); } }
  console.log('kit vertices outside every capsule', out, 'farthest', wo.toFixed(4), 'caps', nCap);
}
