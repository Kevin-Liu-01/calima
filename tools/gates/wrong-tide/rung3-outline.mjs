/**
 * M3 area G1: RUNG 3's OUTLINE AT 20 m, in Node (no browser): Brea on the game's animator and hero rig, standing idle, in
 * rung 1 and in rung 3 (armor-pan-3.glb bound over the Starter), drawn as a black shape through rung3-probe-page.mjs's lens
 * (50 deg, 1080 px tall). The share of the two shapes' union they do not share (1 - IoU), from the front, three-quarter
 * and the side. Also how many pixels each height band adds, so a piece's own share can be read. The page row decides.
 *
 *   node tools/gates/wrong-tide/rung3-outline.mjs [--map front] [--file x.glb]
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const log = console.log; console.log = console.warn = () => {};
const { makeBench, step, reset } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const VIEWS = { front: 0, threeQuarter: 45, side: 90, otherThreeQuarter: -45, otherSide: -90, back: 180 };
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
    const pos = (i, t) => { if (o.isSkinnedMesh) o.getVertexPosition(i, t); else t.fromBufferAttribute(g.attributes.position, i); return t.applyMatrix4(o.matrixWorld); };
    for (let k = dr.start; k + 2 < end; k += 3) {
      const A = put(pos(idx ? idx.getX(k) : k, a)), B = put(pos(idx ? idx.getX(k + 1) : k + 1, b)), D = put(pos(idx ? idx.getX(k + 2) : k + 2, c));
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
export async function outline() {
  const A3 = await loadDressed({ outfitFile: flag('--file') ?? path.join(ROOT, 'public/models/armory/armor-pan-3.glb') });
  const R = await makeBench({ melee: true });
  R.ctx.assets.models.armorPan3 = A3.parts.heroOutfitPan1;
  const M = {};
  // one step, one pose: rung 3 is laid over rung 1 and hides nothing of it, so rung 1 is the same step without rung 3's mesh
  R.hero.outfit.equip('armorPan3'); R.hero.loadout.armorId = 'pan-3';
  reset(R); for (let i = 0; i < 240; i++) step(R);
  let own = null; R.model.traverse((o) => { if (o.isSkinnedMesh && o.userData?.heroPart === 'outfit:armorPan3') own = o; });
  M.three = Object.fromEntries(Object.entries(VIEWS).map(([k, d]) => [k, mask(R, d)]));
  own.visible = false;
  M.one = Object.fromEntries(Object.entries(VIEWS).map(([k, d]) => [k, mask(R, d)]));
  own.visible = true;
  const out = {};
  for (const k of Object.keys(VIEWS)) {
    let i = 0, u = 0, plus = 0, minus = 0; const bands = {};
    for (let q = 0; q < MW * MH; q++) {
      const p1 = M.one[k][q], p3 = M.three[k][q]; i += p1 & p3; u += p1 | p3;
      if (p3 && !p1) { plus++; const h = ((MH - 6 - Math.floor(q / MW)) / px); const b = (Math.floor(h * 5) / 5).toFixed(1); bands[b] = (bands[b] ?? 0) + 1; }
      if (p1 && !p3) minus++;
    }
    out[k] = { diff: +(1 - i / u).toFixed(3), plus, minus, union: u, plusByHeight: Object.fromEntries(Object.entries(bands).sort()) };
  }
  return { out, M, R };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { out, M } = await outline();
  for (const [k, v] of Object.entries(out)) log(k.padEnd(13), v.diff, v.diff >= 0.045 ? 'PASS' : 'FAIL', JSON.stringify({ ...v, diff: undefined }));
  const k = flag('--map');
  if (k) for (let y = 0; y < MH; y++) { let s = ''; for (let x = 0; x < MW; x++) { const a = M.one[k][y * MW + x], b = M.three[k][y * MW + x]; s += a && b ? '.' : b ? '#' : a ? '-' : ' '; } if (s.trim()) log(s); }
}
