/**
 * M4 w23 (kit lane): HOW MUCH OF HER LEG SHOWS THROUGH THE STARTER'S BACK PANEL, seen from straight behind her. Plain
 * JavaScript, no imports, so the same function runs in Node (rung4/jog-panel.mjs) and in the page (jog-panel-page.mjs).
 *
 * Her drawn skinned meshes (as the renderer skins them: getVertexPosition, the mesh's world matrix) are laid flat onto
 * her frontal plane (her right and up; 4 mm a cell), each cell keeping the nearest-to-the-lens depth of two layers: the
 * back panel (every triangle whose three vertices ride mostly the panel's own cloth joints, `cl_panelB_*`) and her legs
 * (every other triangle whose three vertices ride mostly a thigh, calf or knee joint: her trousers, wraps, skin). A cell
 * where both are drawn and the leg is nearer the lens (from behind) than the panel by more than `eps` is a HOLE: on film
 * you see her leg there through the panel. Returns { hole: cm^2, panel: cm^2 of panel drawn, cells }.
 *
 *   holeArea(model, { cell = 0.004, eps = 0.002, panelRe, legRe, invOf })
 * `model`: her model (Object3D, its matrixWorld current). Read once a step: it skins every vertex of her meshes.
 */
export function holeArea(model, o = {}) {
  const cell = o.cell ?? 0.004, eps = o.eps ?? 0.002;
  const panelRe = o.panelRe ?? /^cl_panelB_/, legRe = o.legRe ?? /thigh|calf|knee/i;
  const V = model.position.constructor;
  const v = new V(), M = model.matrixWorld, e = M.elements;
  // her frame: right (x of the model is her left), up, back (her forward is the model's +z)
  const ox = e[12], oy = e[13], oz = e[14];
  const sx = Math.hypot(e[0], e[1], e[2]) || 1, sz = Math.hypot(e[8], e[9], e[10]) || 1;
  const lx = e[0] / sx, ly = e[1] / sx, lz = e[2] / sx, fx = e[8] / sz, fy = e[9] / sz, fz = e[10] / sz;
  const W = 160, H = 220;   // 0.64 x 0.88 m at 4 mm: from her right hip to her left, belt to below the knee
  const x0 = -0.32, y0 = 0.15;
  const dP = new Float32Array(W * H).fill(-1e9), dL = new Float32Array(W * H).fill(-1e9);
  const meshes = [];
  model.traverseVisible((m) => { if (m.isSkinnedMesh && m.geometry?.index && m.skeleton && m.material?.colorWrite !== false) meshes.push(m); });
  for (const m of meshes) {
    const g = m.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = g.getAttribute('position').count, bones = m.skeleton.bones;
    if (!si || !sw) continue;
    // each vertex's kind: 1 panel, 2 leg, 0 other (its joint with the most weight)
    const kind = new Uint8Array(n);
    let any = false;
    for (let i = 0; i < n; i++) {
      let bw = -1, bb = 0;
      for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bb = si.getComponent(i, c); } }
      const nm = bones[bb]?.name || '';
      kind[i] = panelRe.test(nm) ? 1 : legRe.test(nm) && !/^cl_|^dyn_|coat_/.test(nm) ? 2 : 0;
      if (kind[i]) any = true;
    }
    if (!any) continue;
    m.updateMatrixWorld?.(true);
    // skinned places of the vertices that matter, her frame (r right, u up, b toward the lens behind her)
    const P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      if (!kind[i]) continue;
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
      const dx = v.x - ox, dy = v.y - oy, dz = v.z - oz;
      P[i * 3] = -(dx * lx + dy * ly + dz * lz); P[i * 3 + 1] = dy; P[i * 3 + 2] = -(dx * fx + dy * fy + dz * fz);
    }
    const idx = g.index, dr = g.drawRange, end = Math.min(idx.count, dr.start + (Number.isFinite(dr.count) ? dr.count : idx.count));
    for (let t = dr.start; t + 2 < end; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
      const k = kind[a];
      if (!k || kind[b] !== k || kind[c] !== k) continue;
      const D = k === 1 ? dP : dL;
      const ax = (P[a * 3] - x0) / cell, ay = (P[a * 3 + 1] - y0) / cell, bx = (P[b * 3] - x0) / cell, by = (P[b * 3 + 1] - y0) / cell, cx = (P[c * 3] - x0) / cell, cy = (P[c * 3 + 1] - y0) / cell;
      const az = P[a * 3 + 2], bz = P[b * 3 + 2], cz = P[c * 3 + 2];
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), i1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), j1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, py = j + 0.5;
        const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * az + w1 * bz + w2 * cz, q = j * W + i;
        if (z > D[q]) D[q] = z;
      }
    }
  }
  let hole = 0, panel = 0;
  const dd = o.depths ? [] : null;
  for (let q = 0; q < W * H; q++) { if (dP[q] > -1e8) { panel++; if (dL[q] > dP[q] + eps) { hole++; if (dd) dd.push(dL[q] - dP[q]); } } }
  const a = cell * cell * 1e4;
  const res = { hole: +(hole * a).toFixed(2), panel: +(panel * a).toFixed(1), cells: hole };
  if (dd && dd.length) { dd.sort((x, y) => x - y); res.depthMm = [0.1, 0.5, 0.9, 1].map((f) => +(dd[Math.min(dd.length - 1, Math.floor(f * dd.length))] * 1000).toFixed(1)); }
  // (o.ppm: the view as a picture, from behind: grey her legs, magenta the panel, red the holes; P6 bytes)
  if (o.ppm) {
    const head = `P6 ${W} ${H} 255\n`, out = new Uint8Array(head.length + W * H * 3);
    for (let i = 0; i < head.length; i++) out[i] = head.charCodeAt(i);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const q = j * W + i, z = head.length + ((H - 1 - j) * W + (W - 1 - i)) * 3;
      let c = [250, 250, 250];
      if (dL[q] > -1e8) c = [110, 80, 60];
      if (dP[q] > -1e8 && !(dL[q] > dP[q] + eps)) c = dL[q] > -1e8 ? [200, 60, 170] : [230, 90, 200];
      if (dP[q] > -1e8 && dL[q] > dP[q] + eps) c = [255, 0, 0];
      out[z] = c[0]; out[z + 1] = c[1]; out[z + 2] = c[2];
    }
    res.ppm = out;
  }
  return res;
}
