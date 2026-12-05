/**
 * M4 wave 0 (debt D2): RUNG 4's OUTLINE AT 20 m, in Node (no browser). Brea on the game's animator and hero rig, standing
 * idle, in rungs 1, 2, 3 and 4 (each rung bound over the Starter, as the game binds it), drawn as a black shape through
 * the rung-3 measure's lens (50 deg, 1080 px tall, 20 m away). For each pair: the share of the two shapes' union they do
 * not share (1 - IoU), from the front, the three-quarter and the side. Bar (M3 brief, area G): rung 4 against rung 3 is
 * 0.045 or more on all three views. Also how many pixels each 0.2 m height band adds, so a piece's own share can be read.
 * The page row (probe-page.mjs, on F48) decides.
 *
 *   node tools/gates/rung4/outline.mjs [--map front] [--json out.json]
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const log = console.log; console.log = console.warn = () => {};
const { makeBench, step, reset } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { writeFileSync } = await import('node:fs');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export const VIEWS = { front: 0, threeQuarter: 45, side: 90, otherThreeQuarter: -45, otherSide: -90, back: 180 };
export const BAR = 0.045;
const px = 1080 / (2 * 20 * Math.tan(25 * Math.PI / 180)), MW = 90, MH = 130;
const T = THREE.Vector3;
function mask(R, deg) {
  const model = R.model, a = new T(), b = new T(), c = new T(), m = new Uint8Array(MW * MH);
  model.updateMatrixWorld(true);
  const org = new T().setFromMatrixPosition(model.matrixWorld), ang = (R.player.heading ?? model.rotation.y) + deg * Math.PI / 180, right = new T(Math.cos(ang), 0, -Math.sin(ang));
  const put = (p) => { const d = p.clone().sub(org); return [MW / 2 + d.dot(right) * px, MH - 6 - d.y * px]; };
  model.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.material?.colorWrite === false || o.name === 'Caster') return;
    const g = o.geometry, idx = g.index, n = idx ? idx.count : g.attributes.position.count, dr = g.drawRange, end = Math.min(n, dr.start + (Number.isFinite(dr.count) ? dr.count : n));
    // (a rung's hidden piece copies are collapsed by its piece mask; rungs 3 and 4 hide none, rung 2 hides its hat's back copies)
    const piece = g.getAttribute('_piece') || g.getAttribute('_PIECE'), hide = /^outfit:/.test(o.userData?.heroPart || '') ? (R.hero.loadout._pieceBits > 0 ? R.hero.loadout._pieceBits : 0) : 0;
    const vis = (i) => !(piece && hide && ((Math.round(piece.getX(i)) & hide) !== 0));
    const pos = (i, t) => { if (o.isSkinnedMesh) o.getVertexPosition(i, t); else t.fromBufferAttribute(g.attributes.position, i); return t.applyMatrix4(o.matrixWorld); };
    for (let k = dr.start; k + 2 < end; k += 3) {
      const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
      if (!vis(i0) || !vis(i1) || !vis(i2)) continue;
      const A = put(pos(i0, a)), B = put(pos(i1, b)), D = put(pos(i2, c));
      const den = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1]);
      if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), x1 = Math.min(MW - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), y1 = Math.min(MH - 1, Math.ceil(Math.max(A[1], B[1], D[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w0 = ((B[1] - D[1]) * (x + 0.5 - D[0]) + (D[0] - B[0]) * (y + 0.5 - D[1])) / den, w1 = ((D[1] - A[1]) * (x + 0.5 - D[0]) + (A[0] - D[0]) * (y + 0.5 - D[1])) / den;
        if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) m[y * MW + x] = 1;
      }
    }
  });
  return m;
}
const RUNGS = { 'pan-2': 'armorPan2', 'pan-3': 'armorPan3', 'pan-4': 'armorPan4' };
export async function outline({ file4 = null } = {}) {
  const files = {};
  for (const id of Object.keys(RUNGS)) files[id] = (await loadDressed({ outfitFile: id === 'pan-4' && file4 ? file4 : path.join(ROOT, `public/models/armory/armor-${id}.glb`) })).parts.heroOutfitPan1;
  const M = {};
  // each rung on a fresh bench, the same 240 steps (the clip and the cloth are deterministic; one bench re-used drifted);
  // rung 1 is rung 4's own read with rung 4's mesh hidden (it hides nothing of the Starter); 'again' is rung 4 on a third
  // fresh bench, the control (it must read 0)
  for (const id of [...Object.keys(RUNGS), 'again']) {
    const R = await makeBench({ melee: true }), rid = id === 'again' ? 'pan-4' : id, row = RUNGS[rid];
    R.ctx.assets.models[row] = files[rid];
    R.hero.outfit.equip(row); R.hero.loadout.armorId = rid;
    R.hero.loadout._pieceBits = rid === 'pan-2' ? 64 | 128 : 0;   // rung 2: the hat on her head, its two back copies hidden
    reset(R); for (let i = 0; i < 240; i++) step(R);
    M[id] = Object.fromEntries(Object.entries(VIEWS).map(([k, d]) => [k, mask(R, d)]));
    if (id === 'pan-4') {
      let own = null; R.model.traverse((o) => { if (o.isSkinnedMesh && o.userData?.heroPart === 'outfit:armorPan4') own = o; });
      own.visible = false;
      M['pan-1'] = Object.fromEntries(Object.entries(VIEWS).map(([k, d]) => [k, mask(R, d)]));
      own.visible = true;
    }
  }
  const out = {};
  for (const other of ['pan-3', 'pan-2', 'pan-1', 'again']) {
    out[other] = {};
    for (const k of Object.keys(VIEWS)) {
      let i = 0, u = 0, plus = 0, minus = 0; const bands = {};
      for (let q = 0; q < MW * MH; q++) {
        const p0 = M[other][k][q], p4 = M['pan-4'][k][q]; i += p0 & p4; u += p0 | p4;
        if (p4 && !p0) { plus++; const h = ((MH - 6 - Math.floor(q / MW)) / px); const b = (Math.floor(h * 5) / 5).toFixed(1); bands[b] = (bands[b] ?? 0) + 1; }
        if (p0 && !p4) minus++;
      }
      out[other][k] = { diff: +(1 - i / u).toFixed(3), plus, minus, union: u, plusByHeight: Object.fromEntries(Object.entries(bands).sort()) };
    }
  }
  const three = ['front', 'threeQuarter', 'side'];
  out.pass = three.every((k) => out['pan-3'][k].diff >= BAR);
  return { out, M };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { out, M } = await outline({ file4: flag('--file') });
  for (const other of ['pan-3', 'pan-2', 'pan-1', 'again']) for (const [k, v] of Object.entries(out[other])) log(`rung 4 vs ${other}`, k.padEnd(18), v.diff, ['front', 'threeQuarter', 'side'].includes(k) ? (v.diff >= BAR ? 'PASS' : 'FAIL') : '', JSON.stringify({ plus: v.plus, minus: v.minus, plusByHeight: v.plusByHeight }));
  log('rung 4 vs rung 3 on three views:', out.pass ? 'PASS' : 'FAIL');
  const k = flag('--map'), vs = flag('--vs', 'pan-3');
  if (k) for (let y = 0; y < MH; y++) { let s = ''; for (let x = 0; x < MW; x++) { const a = M[vs][k][y * MW + x], b = M['pan-4'][k][y * MW + x]; s += a && b ? '.' : b ? '#' : a ? '-' : ' '; } if (s.trim()) log(s); }
  if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
}
