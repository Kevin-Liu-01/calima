/**
 * M4 w0e kit (probe): the rung 4 skirt against her calves, clip by clip. For each clip: each knee's deepest bend (deg) and
 * the least room (m) from any skirt vertex to each calf's capsule (row.mjs's leg radii), with where that vertex is in its
 * thigh's frame. Reads only; grades nothing (the graded row is row.mjs C1).
 *   node tools/gates/rung4/c1-probe.mjs [--only roll,crouch]
 */
const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const R = await makeBench({ melee: true });
const A4 = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = 'pan-4';
const { model } = R;
let own = null, skin = null;
model.traverse((o) => { if (!o.isSkinnedMesh) return; if (o.userData?.heroPart === 'outfit:armorPan4') own = o; if (o.geometry.getAttribute('_hidemask')) skin = o; });
const bn = own.skeleton.bones.map((x) => x.name), pos = own.geometry.attributes.position, si = own.geometry.attributes.skinIndex, sw = own.geometry.attributes.skinWeight;
const weightOf = (i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(bn[si.getComponent(i, k)] || '')) w += sw.getComponent(i, k); return w; };
const used = new Uint8Array(pos.count); { const ix = own.geometry.index; for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1; }
const bindOf = (n) => new V3().setFromMatrixPosition(own.skeleton.boneInverses[bn.indexOf(n)].clone().invert());
const qP = bindOf('pelvis'), qH = bindOf('Head'), QS = (1.55 - 0.932) / (qH.y - qP.y), QO = new V3(0, 0.932, -0.046).addScaledVector(qP, -QS);
const skirt = [];
for (let i = 0; i < pos.count; i++) { if (!used[i]) continue; const y = new V3().fromBufferAttribute(pos, i).multiplyScalar(QS).add(QO).y; if (weightOf(i, /^(upperarm_|lowerarm_|hand_)/) > 0.5) continue; if (weightOf(i, /^Head$/) > 0.2 && y > 1.45) continue; if (weightOf(i, /^(thigh_|coat_)/) > 0.05 && y < 1.04) skirt.push(i); }
const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const wp = (b) => new V3().setFromMatrixPosition(b.matrixWorld);
const kbn = skin.skeleton.bones.map((x) => x.name), kSi = skin.geometry.attributes.skinIndex, kSw = skin.geometry.attributes.skinWeight;
const L = {};
for (const s of ['l', 'r']) { L[`thigh_${s}`] = { a: bone(`thigh_${s}`), c: bone(`calf_${s}`) }; L[`calf_${s}`] = { a: bone(`calf_${s}`), c: bone(`foot_${s}`) }; }
reset(R); model.updateMatrixWorld(true);
for (const [n, G] of Object.entries(L)) { const a = wp(G.a), c = wp(G.c), d = c.clone().sub(a), l2 = d.lengthSq(), ds = [], v = new V3(); for (let i = 0; i < kSi.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (kbn[kSi.getComponent(i, k)] === n) w += kSw.getComponent(i, k); if (w < 0.9) continue; skin.getVertexPosition(i, v); skin.localToWorld(v); const t = v.clone().sub(a).dot(d) / l2; if (t < 0.08 || t > 0.92) continue; ds.push(v.sub(a).addScaledVector(d, -t).length()); } ds.sort((x, y) => x - y); G.r = ds[Math.floor(ds.length * 0.2)] - 0.005; }
console.log('radii', Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.r.toFixed(3)])));
const knee = (s) => { const a = wp(bone(`thigh_${s}`)), c = wp(bone(`calf_${s}`)), f = wp(bone(`foot_${s}`)); return 180 - c.clone().sub(a).angleTo(f.clone().sub(c)) * 180 / Math.PI; };
const ONLY = flag('--only') ? flag('--only').split(',') : ['idle', 'run', 'sprint', 'crouch', 'roll', 'mantle', 'climb', 'slide', 'jump', 'sit', 'unstowLance', 'stowLance', 'unstowBow', 'stowBow'];
const v = new V3();
for (const name of ONLY) {
  reset(R);
  const S = { steps: 0, knee: { l: 0, r: 0 }, room: { l: 9, r: 9 }, at: {} };
  CLIPS[name].run(R, () => {
    S.steps++; model.updateMatrixWorld(true);
    for (const s of ['l', 'r']) {
      const k = knee(s); S.knee[s] = Math.max(S.knee[s], k);
      const G = L[`calf_${s}`], a = wp(G.a), c = wp(G.c), d = c.clone().sub(a), l2 = d.lengthSq();
      for (const i of skirt) { own.getVertexPosition(i, v); own.localToWorld(v); const t = v.clone().sub(a).dot(d) / l2; if (t <= 0.04 || t >= 0.96) continue; const q = v.clone().sub(a).addScaledVector(d, -t).length() - G.r;
        if (q < S.room[s]) { S.room[s] = q; const tl = bone(`thigh_${s}`).worldToLocal(v.clone()); const ca = bone(`thigh_${s}`).worldToLocal(wp(bone(`calf_${s}`))), fo = bone(`thigh_${s}`).worldToLocal(wp(bone(`foot_${s}`))); S.at[s] = { calfDir: fo.sub(ca).normalize().toArray().map((x) => +x.toFixed(2)), step: S.steps, knee: +k.toFixed(1), t: +t.toFixed(2), thighLocal: tl.toArray().map((x) => +x.toFixed(3)), bind: new V3().fromBufferAttribute(pos, i).multiplyScalar(QS).add(QO).toArray().map((x) => +x.toFixed(3)) }; } }
    }
  });
  console.log(name.padEnd(12), 'steps', S.steps, 'knee', JSON.stringify({ l: +S.knee.l.toFixed(1), r: +S.knee.r.toFixed(1) }), 'calf room', JSON.stringify({ l: +S.room.l.toFixed(4), r: +S.room.r.toFixed(4) }), JSON.stringify(S.at));
}
