/**
 * RUNG 3's OUTLINE AT 20 m, LIVE (M3 area G1): a `film.mjs --probe` page module (it runs after a frame's screenshot, the world
 * frozen), on F47 only. Her figure's mask (rung2-probe-page.mjs's measure: a 50 deg lens, 1080 px tall) in rungs 1, 2 and 3
 * from the front, three-quarter and the side; the share of the union two masks do not share (1 - IoU). Bar: 0.045 or more
 * against rung 2 on all three, and the control (rung 3 taken off and put on again) under 0.01. Also which of rung 2's hat
 * copies her drawn material hides.
 */
export async function probe(frame) {
  if (frame?.id !== 'F47') return { skipped: 'F47 only' };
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
  // which hat copies the drawn material hides (64|128 = 192 at rest): the value the outfit set, and the one her drawn material is bound to
  const hatRead = () => { const R = C.engine.renderer, o = []; P.model.traverse((m) => { if (!/^outfit:/.test(m.userData?.heroPart || '') || !m.geometry.getAttribute('_piece')) return; const pr = R.properties.get(m.material); o.push({ part: m.userData.heroPart, bits: L._pieceBits, key: m.material.customProgramCacheKey?.()?.slice(0, 60) ?? null, hasFade: !!m.material.userData.fadeU, bound: pr?.uniforms?.uHidePiece?.value ?? null, src: H.outfit._srcClothU?.()?.uHidePiece?.value ?? null, same: pr?.uniforms?.uHidePiece === H.outfit._srcClothU?.()?.uHidePiece }); }); return o; };
  const hat = {};
  const M = {}, V = { front: 0, threeQuarter: 45, side: 90 };
  for (const id of ['pan-1', 'pan-2', 'pan-3']) { await L.equipArmor(id); H.update?.(0); for (let i = 0; i < 12; i++) await raf(); M[id] = Object.fromEntries(Object.entries(V).map(([k, d]) => [k, mask(d)])); }
  // the control: rung 3 taken off and put on again, the same read
  await L.equipArmor('pan-2'); H.update?.(0); for (let i = 0; i < 12; i++) await raf();
  hat.two = hatRead();
  await L.equipArmor('pan-3'); H.update?.(0); for (let i = 0; i < 12; i++) await raf();
  M.again = Object.fromEntries(Object.entries(V).map(([k, d]) => [k, mask(d)]));
  await L.equipArmor(was); H.update?.(0);
  const iou = (x, y) => { let i = 0, u = 0; for (let k = 0; k < x.length; k++) { i += x[k] & y[k]; u += x[k] | y[k]; } return +(1 - i / u).toFixed(3); };
  const vs = (p, q) => Object.fromEntries(Object.keys(V).map((k) => [k, iou(M[p][k], M[q][k])]));
  const out = { areaPx: Object.fromEntries(Object.keys(M).map((k) => [k, M[k].front.reduce((t, v) => t + v, 0)])), against2: vs('pan-3', 'pan-2'), against1: vs('pan-3', 'pan-1'), control: vs('pan-3', 'again') };
  // (wave 6) the rung 1 comparison taken apart, as the Node row does: pixels rung 3 adds, pixels it loses (a pose or a cloth
  // that moved between the reads), by 0.2 m height band
  const parts = (p, q) => Object.fromEntries(Object.keys(V).map((k) => { let plus = 0, minus = 0, u = 0; const bands = {}; for (let i = 0; i < MW * MH; i++) { const a = M[q][k][i], b3 = M[p][k][i]; u += a | b3; if (b3 && !a) { plus++; const h = (Math.floor(((MH - 6 - Math.floor(i / MW)) / px) * 5) / 5).toFixed(1); bands[h] = (bands[h] ?? 0) + 1; } if (a && !b3) minus++; } return [k, { plus, minus, union: u, plusByHeight: bands }]; }));
  out.against1Parts = parts('pan-3', 'pan-1');
  // her body's facing against her heading (the lens views are taken from her heading): the hips' line, thigh to thigh
  { const bone = (n) => { let r = null; P.model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
    const at = (n) => { const q = bone(n); q.updateWorldMatrix(true, false); return new T().setFromMatrixPosition(q.matrixWorld); };
    const hips = at('thigh_l').sub(at('thigh_r')), hd = P.heading ?? P.model.rotation.y, left = new T(Math.cos(hd), 0, -Math.sin(hd));
    const yaw = Math.atan2(hips.x * -Math.sin(hd) + hips.z * -Math.cos(hd), hips.dot(left)) * 180 / Math.PI;
    out.bodyYawFromHeadingDeg = +yaw.toFixed(1); }
  out.hat = hat;
  out.worn = was;
  out.pass = Object.values(out.control).every((v) => v < 0.01) && Object.values(out.against2).every((v) => v >= 0.045);
  return out;
}
