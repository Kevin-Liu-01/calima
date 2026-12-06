/**
 * M4 w0e kit (probe, reads only): a clip step by step (default the roll), for each leg:
 *   - knee: the knee's bend (deg; 180 is a straight leg, 50 is folded tight);
 *   - out: how far the shin points out of the knee's own hinge plane (deg, in the thigh's frame; a real knee is 0);
 *   - twist: how far the thigh is turned about its own line from the pelvis's side-to-side line (deg);
 *   - tot: the thigh's whole turn from where the pelvis carries it at bind (deg).
 *   node tools/gates/rung4/knee-plane.mjs [roll|crouch|climb|...]
 */
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { THREE } = await import('../hero-sweep/load.mjs');
const R = await makeBench({ melee: true });
const { model } = R;
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const wp = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
const clip = process.argv[2] || 'roll';
reset(R); let n = 0;
CLIPS[clip].run(R, () => { n++; model.updateMatrixWorld(true); const o = [];
  for (const s of ['l', 'r']) { const th = bone(`thigh_${s}`), c = th.worldToLocal(wp(bone(`calf_${s}`))), f = th.worldToLocal(wp(bone(`foot_${s}`))), d = f.sub(c).normalize(); const a = wp(th), cw = wp(bone(`calf_${s}`)), fw = wp(bone(`foot_${s}`)); const pq = new THREE.Quaternion(), tq = new THREE.Quaternion(); bone('pelvis').getWorldQuaternion(pq); th.getWorldQuaternion(tq); const u = wp(bone(`calf_${s}`)).sub(wp(th)).normalize(), px = new THREE.Vector3(1, 0, 0).applyQuaternion(pq), tx = new THREE.Vector3(1, 0, 0).applyQuaternion(tq); px.addScaledVector(u, -px.dot(u)).normalize(); const tw = Math.atan2(new THREE.Vector3().crossVectors(px, tx).dot(u), px.dot(tx)) * 180 / Math.PI;
  const an = R.an, Wp = an.b.pelvis.W, Wt = an.b[s === 'l' ? 'thighL' : 'thighR'].W; const lp = new THREE.Quaternion(), lt = new THREE.Quaternion(); an._liveW(bone('pelvis'), lp); an._liveW(th, lt); const tot = lp.multiply(Wp.clone().invert().multiply(Wt)).angleTo(lt) * 180 / Math.PI;
  o.push(`${s} tot ${tot.toFixed(0)} twist ${tw.toFixed(0)} knee ${(180 - cw.clone().sub(a).angleTo(fw.clone().sub(cw)) * 180 / Math.PI).toFixed(0)} out ${(Math.asin(d.x) * 180 / Math.PI).toFixed(0)}`); }
  if (n % 2 === 0 || clip !== 'roll') console.log(clip, n, o.join(' | ')); });
