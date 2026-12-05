/**
 * M4 w0d fix round (R-M4-3): a probe of the coat's back panels and the stowed kit's low ends, in Node. Prints which joints
 * carry each piece, how many coat vertices each back panel has, and how they are weighted to its hang joints.
 *   node tools/gates/rung4/coat-kit-probe.mjs
 */
globalThis.__CALIMA_CLOTH = 2;
const { makeBench } = await import('../hero-sweep/bench.mjs');
const { loadDressed } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const R = await makeBench({ melee: true });
const A = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
R.hero.outfit.equip('armorPan4');
const km = R.hero.kit.meshes[0], g = km.geometry, PI = g.getAttribute('_piece'), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
const by = {};
for (let i = 0; i < PI.count; i++) { const b = Math.round(PI.getX(i)); let k0 = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k; const n = km.skeleton.bones[si.getComponent(i, k0)].name + ' w' + sw.getComponent(i, k0).toFixed(2); by[b] = by[b] || {}; by[b][n] = (by[b][n] || 0) + 1; }
console.log('kit pieces by joint', JSON.stringify(by));
const C = R.hero.outfit.coat;
let own = null; R.model.traverse((o) => { if (o.isSkinnedMesh && o.name !== 'Caster' && o.skeleton?.bones.includes(C.joints[0].bone)) own = own || o; });
const bn = own.skeleton.bones.map((b) => b.name), osi = own.geometry.attributes.skinIndex, osw = own.geometry.attributes.skinWeight;
const used = new Uint8Array(osi.count); for (let t = 0; t < own.geometry.index.count; t++) used[own.geometry.index.getX(t)] = 1;
for (const J of C.joints) {
  const hang = new Set([J.bone.name, ...J.steps.map((s) => s.bone.name)]);
  const hist = [0, 0, 0, 0, 0, 0]; const others = {};
  for (let i = 0; i < osi.count; i++) { if (!used[i]) continue; let w = 0; for (let k = 0; k < 4; k++) { const n = bn[osi.getComponent(i, k)]; if (hang.has(n)) w += osw.getComponent(i, k); } if (w < 0.01) continue; hist[Math.min(5, Math.floor(w * 5))]++; for (let k = 0; k < 4; k++) { const n = bn[osi.getComponent(i, k)]; if (!hang.has(n) && osw.getComponent(i, k) > 0.01) others[n] = (others[n] || 0) + 1; } }
  console.log(J.bone.name, 'steps', J.steps.map((s) => s.bone.name + ':' + s.k), 'verts by hang weight (0-.2,.2-.4,..,1)', hist, 'other joints', JSON.stringify(others));
}
