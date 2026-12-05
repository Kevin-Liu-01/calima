/**
 * RUNG 4's OUTLINE AT 20 m, LIVE (M4 wave 0): a `film.mjs --probe` page module (it runs after a frame's screenshot, the
 * world frozen), on F48 only. Her figure's mask (the rung-3 measure: a 50 deg lens, 1080 px tall, 20 m away) in rungs 1,
 * 2, 3 and 4 from the front, the three-quarter and the side; the share of the union two masks do not share (1 - IoU).
 * Bar: 0.045 or more against rung 3 on all three; the control (rung 4 taken off and put on again) under 0.01.
 *
 *   node tools/frames/film.mjs --port <p> --only F48 --probe /tools/gates/rung4/probe-page.mjs --no-review --label <l>
 */
export async function probe(frame) {
  if (frame?.id !== 'F48') return { skipped: 'F48 only' };
  const C = window.__CTX__, P = C.player, H = P.hero, L = H.loadout, was = L.armorId;
  const raf = () => new Promise((r) => requestAnimationFrame(() => r())), T = P.model.position.constructor;
  const a = new T(), b = new T(), c = new T(), px = 1080 / (2 * 20 * Math.tan(25 * Math.PI / 180)), MW = 90, MH = 130;
  const mask = (deg) => {
    P.model.updateMatrixWorld(true);
    const org = P.position.clone(), ang = (P.heading ?? P.model.rotation.y) + deg * Math.PI / 180, right = new T(Math.cos(ang), 0, -Math.sin(ang)), m = new Uint8Array(MW * MH);
    const put = (p) => { const d = p.clone().sub(org); return [MW / 2 + d.dot(right) * px, MH - 6 - d.y * px]; };
    P.model.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || o.material?.colorWrite === false) return;
      const g = o.geometry, idx = g.index, n = idx ? idx.count : g.attributes.position.count, dr = g.drawRange, end = Math.min(n, dr.start + (Number.isFinite(dr.count) ? dr.count : n));
      const piece = g.getAttribute('_piece') || g.getAttribute('_PIECE'), hide = /^outfit:/.test(o.userData?.heroPart || '') ? (L._pieceBits > 0 ? L._pieceBits : 0) : (o.material?.userData?.clothU?.uHidePiece?.value | 0);
      const vis = (i) => !(piece && hide && ((Math.round(piece.getX(i)) & hide) !== 0));
      const pos = (i, t) => { if (o.isSkinnedMesh && o.getVertexPosition) o.getVertexPosition(i, t); else t.fromBufferAttribute(g.attributes.position, i); return t.applyMatrix4(o.matrixWorld); };
      for (let k = dr.start; k + 2 < end; k += 3) {
        const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
        if (!vis(i0) || !vis(i1) || !vis(i2)) continue;
        const A = put(pos(i0, a)), B = put(pos(i1, b)), D = put(pos(i2, c)), den = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1]);
        if (Math.abs(den) < 1e-9) continue;
        const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), x1 = Math.min(MW - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), y1 = Math.min(MH - 1, Math.ceil(Math.max(A[1], B[1], D[1])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const w0 = ((B[1] - D[1]) * (x + 0.5 - D[0]) + (D[0] - B[0]) * (y + 0.5 - D[1])) / den, w1 = ((D[1] - A[1]) * (x + 0.5 - D[0]) + (A[0] - D[0]) * (y + 0.5 - D[1])) / den;
          if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) m[y * MW + x] = 1;
        }
      }
    });
    return m;
  };
  const M = {}, V = { front: 0, threeQuarter: 45, side: 90 };
  for (const id of ['pan-1', 'pan-2', 'pan-3', 'pan-4']) { await L.equipArmor(id); H.update?.(0); for (let i = 0; i < 12; i++) await raf(); M[id] = Object.fromEntries(Object.entries(V).map(([k, d]) => [k, mask(d)])); }
  // the control: rung 4 taken off and put on again, the same read
  await L.equipArmor('pan-3'); H.update?.(0); for (let i = 0; i < 12; i++) await raf();
  await L.equipArmor('pan-4'); H.update?.(0); for (let i = 0; i < 12; i++) await raf();
  M.again = Object.fromEntries(Object.entries(V).map(([k, d]) => [k, mask(d)]));
  await L.equipArmor(was); H.update?.(0);
  const iou = (x, y) => { let i = 0, u = 0; for (let k = 0; k < x.length; k++) { i += x[k] & y[k]; u += x[k] | y[k]; } return +(1 - i / u).toFixed(3); };
  const vs = (p, q) => Object.fromEntries(Object.keys(V).map((k) => [k, iou(M[p][k], M[q][k])]));
  const out = { areaPx: Object.fromEntries(Object.keys(M).map((k) => [k, M[k].front.reduce((t, v) => t + v, 0)])), against3: vs('pan-4', 'pan-3'), against2: vs('pan-4', 'pan-2'), against1: vs('pan-4', 'pan-1'), control: vs('pan-4', 'again') };
  out.worn = was;
  out.pass = Object.values(out.control).every((v) => v < 0.01) && Object.values(out.against3).every((v) => v >= 0.045);
  return out;
}
