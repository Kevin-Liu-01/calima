/**
 * M4 w0e: a probe (no grade). The quiver's push in one clip on rung 1, step by step: the kit clear's gap and push, and
 * the row's own nearest gap from the quiver to her clothes.
 *   node tools/gates/rung4/quiver-probe.mjs [--clip roll] [--from 15] [--to 30] [--rung 1..4] [--piece quiver|lance|bow]
 */
globalThis.__CALIMA_CLOTH = 2;
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { KitClear } = await import('../../../src/hero/kitClear.js');
if (process.env.KC) Object.assign((await import('../../../src/hero/kitClear.js')).KIT_CLEAR, JSON.parse(process.env.KC));
const R = await makeBench({ melee: true });
const RUNG = +flag('--rung', 1), PIECE = flag('--piece', 'quiver');
if (RUNG > 1) {
  const { loadDressed } = await import('../hero-sweep/load.mjs'), path = await import('node:path'), { fileURLToPath } = await import('node:url');
  const A = await loadDressed({ outfitFile: path.resolve(path.dirname(fileURLToPath(import.meta.url)), `../../../public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = `pan-${RUNG}`;
}
const clip = flag('--clip', 'roll'), from = +flag('--from', 15), to = +flag('--to', 30);
let n = 0, log = [];
KitClear.debug = (...a) => { if (a[0] === PIECE || a[0] === 'wedge') log.push(a); };
if (args.includes('--deep')) {
  const P = KitClear.prototype, push0 = P._push, near0 = P._nearest;
  P._push = function (X, st = 1) { const r = push0.call(this, X, st); if (X.bit === 4) log.push(['push', st, +X.st.length().toFixed(4), +X.tr.length().toFixed(4)]); return r; };
  P._nearest = function (X, rg) { const g = near0.call(this, X, rg); if (X.bit === 4) log.push(['near', +g.toFixed(4)]); return g; };
}
if (args.includes('--deep')) KitClear.contacts = (...a) => { if (a[0] === PIECE) log.push(['c', ...a.slice(1)]); };
reset(R);
const kit = R.hero.kit;
const THREE = await import('three');
let starter = null; R.model.traverse((o) => { if (o.isSkinnedMesh && /^outfit:/.test(o.userData?.heroPart || '') && o.name !== 'Caster' && !starter) starter = o; });
const km = kit.meshes[0], KP = km.geometry.getAttribute('_piece'), qIdx = [];
for (let i = 0; i < KP.count; i++) if (Math.round(KP.getX(i)) & 4) qIdx.push(i);
const sBn = starter.skeleton.bones.map((b) => b.name), sSi = starter.geometry.attributes.skinIndex, sSw = starter.geometry.attributes.skinWeight;
const ARM = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/, sIdx = [];
{ const used = new Uint8Array(starter.geometry.attributes.position.count), ix = starter.geometry.index; for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1;
  for (let i = 0; i < used.length; i++) { if (!used[i]) continue; let w = 0; for (let k = 0; k < 4; k++) if (ARM.test(sBn[sSi.getComponent(i, k)] || '')) w += sSw.getComponent(i, k); if (w <= 0.5) sIdx.push(i); } }
const rowGap = () => { R.model.updateMatrixWorld(true); const v = new THREE.Vector3(), Q = qIdx.map((i) => km.localToWorld(km.getVertexPosition(i, new THREE.Vector3())));
  let m = 9, bone = ''; for (const i of sIdx) { starter.getVertexPosition(i, v); starter.localToWorld(v); for (const q of Q) { const d = q.distanceTo(v); if (d < m) { m = d; let k0 = 0; for (let k = 1; k < 4; k++) if (sSw.getComponent(i, k) > sSw.getComponent(i, k0)) k0 = k; bone = sBn[sSi.getComponent(i, k0)]; } } } return [+m.toFixed(4), bone]; };
CLIPS[clip].run(R, () => {
  n++;
  if (n >= from && n <= to) {
    if (args.includes('--row')) log.unshift(['row', ...rowGap()]);
    const I = kit.clear?.info ?? {};
    console.log(n, `${PIECE}Gap`, +(I[`${PIECE}Gap`] ?? -1).toFixed(4), 'push', +(I[PIECE] ?? -1).toFixed(4), 'dodgeK', +(R.player.dodgeK ?? 0).toFixed(2), 'dbg', JSON.stringify(log));
  }
  log = [];
});
