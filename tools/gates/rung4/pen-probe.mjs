/**
 * M4 w17 (R-M4-61): where the stowed kit passes into her, at one step of one clip (a probe for the stow row, row.mjs).
 *   node tools/gates/rung4/pen-probe.mjs [--rung 1] [--clip idle] [--step 60] [--piece bow]
 * Prints each crossing: her triangle's main joint and where it is (her model's frame), the kit triangle's, how deep.
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const { makeStowPen } = await import('./stow-pen.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const RUNG = +(flag('--rung') ?? 1), CLIP = flag('--clip', 'idle'), AT = +flag('--step', 60), PIECE = flag('--piece');
const quiet = console.log; console.log = () => {};
const R = await makeBench({ melee: true });
if (RUNG > 1) { const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) }); R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = `pan-${RUNG}`; }
console.log = quiet;
const { model } = R;
let own = null, kit = null, skin = null, starter = null;
model.traverse((o) => { if (!o.isSkinnedMesh) return; const hp = o.userData?.heroPart || ''; if (hp === 'outfit:armorPan4') own = o; else if (/^outfit:/.test(hp) && o.name !== 'Caster' && !starter) starter = o; else if (hp === 'stowkit') kit = o; if (o.geometry.getAttribute('_hidemask')) skin = o; });
const armRe = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/;
const boneOf = (m, i) => { const b = m.skeleton.bones.map((x) => x.name), I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight; let k0 = 0; for (let q = 1; q < 4; q++) if (W.getComponent(i, q) > W.getComponent(i, k0)) k0 = q; return b[I.getComponent(i, k0)]; };
const isArm = (m) => { const b = m.skeleton.bones.map((x) => x.name), I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight; return (i) => { let w = 0; for (let k = 0; k < 4; k++) if (armRe.test(b[I.getComponent(i, k)] || '')) w += W.getComponent(i, k); return w > 0.5; }; };
const drawn = (m, keep) => { const ix = m.geometry.index, dr = m.geometry.drawRange, end = Math.min(ix.count, dr.start + (Number.isFinite(dr.count) ? dr.count : ix.count)), o = []; for (let t = dr.start - (dr.start % 3); t + 2 < end; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (keep(a) && keep(b) && keep(c)) o.push(a, b, c); } return Uint32Array.from(o); };
const surf = [];
if (own) { const a = isArm(own); surf.push({ name: `pan-${RUNG}`, mesh: own, tris: drawn(own, (i) => !a(i)) }); }
{ const a = isArm(starter); surf.push({ name: 'starter', mesh: starter, tris: drawn(starter, (i) => !a(i)) }); }
{ const a = isArm(skin); surf.push({ name: 'skin', mesh: skin, tris: drawn(skin, (i) => !a(i)) }); }
const PC = kit.geometry.getAttribute('_piece'), kitL = { lance: [], bow: [], quiver: [] };
for (let i = 0; i < kit.geometry.attributes.position.count; i++) { const c = Math.round(PC.getX(i)); if (c === 1) kitL.lance.push(i); else if (c === 2) kitL.bow.push(i); else if (c === 4) kitL.quiver.push(i); }
const pen = makeStowPen({ THREE, kit, kitL, surfaces: surf });
reset(R);
let n = 0;
const held = /Lance/.test(CLIP) ? 'lance' : /Bow/.test(CLIP) ? 'bow' : null;
const V = THREE.Vector3, loc = (w) => model.worldToLocal(new V(...w)).toArray().map((v) => +v.toFixed(3));
try { CLIPS[CLIP].run(R, () => { if (++n !== AT) return; model.updateMatrixWorld(true); const pairs = []; const r = pen.measure(held ? [held] : [], null, pairs);
  quiet(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, { signed: +x.signed.toFixed(4), cross: x.cross }]))));
  const by = new Map();
  for (const p of pairs) { if (PIECE && p.piece !== PIECE) continue; const sm = surf.find((x) => x.name === p.surface).mesh, key = `${p.piece} ${p.surface} ${boneOf(sm, p.herV[0])}`; const e = by.get(key) || { n: 0, deep: 0, her: null, kit: null }; e.n++; if (p.depth >= e.deep) { e.deep = p.depth; e.her = loc(p.herC); e.kit = loc(p.kitC); } by.set(key, e); }
  for (const [k, e] of [...by].sort((x, y) => y[1].deep - x[1].deep)) quiet(k.padEnd(40), 'n', String(e.n).padStart(4), 'deep', e.deep.toFixed(4), 'her', JSON.stringify(e.her), 'kit', JSON.stringify(e.kit));
  throw new Error('done'); }); } catch (e) { if (e.message !== 'done') throw e; }
process.exit(0);
