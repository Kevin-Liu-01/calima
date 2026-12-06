/**
 * THE LAUREL FOREST'S FRAMES, LOOKED INTO (Milestone 4 wave 2 look, forest fix round). The page half of a film run:
 *
 *   node tools/frames/film.mjs --port <p> --only F70,F96 --probe /tools/frames/stagings/m4-look-forest-probe.mjs --no-review
 *
 * Runs after each frame is staged and filmed (the world is frozen). It measures; it changes nothing it does not put back.
 *   - F70 (and any frame with `trunks`): for every finished laurel trunk within 25 m of the lens, 21 points on its
 *     subject shape (the staging's: a cylinder max(0.35, 1.4 x trunk radius) wide, 0.35 of the tree tall), and for each
 *     point what a ray from the lens meets first. Per trunk: how many points are in the lens, how many are clear, and
 *     what hides the others (the hit object's name and its parents'). This says which trunks are near the 40 % line
 *     and why.
 *   - F96 frames: two screen regions (the top-right corner and a gap low in the middle, where 508d62b6 showed a
 *     banded salmon smear). Each region's mean colour, then the same with each top-level part of the scene hidden in
 *     turn (drawn again and read back), so the part that paints the smear is named. Also what a ray through each
 *     region's middle meets.
 * Reads only window.__CTX__ and /tools/look/three.mjs (the app's own three); hidden parts are shown again at once.
 */
export async function probe(frame) {
  const C = window.__CTX__, E = C.engine, cam = C.camera, R = E.renderer, gl = R.getContext();
  const THREE = await import('/tools/look/three.mjs');
  const W = innerWidth, H = innerHeight;
  const out = { id: frame.id, cam: cam.position.toArray().map((v) => +v.toFixed(2)) };
  const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const label = (o) => { const n = []; for (let q = o; q && q !== C.scene && n.length < 3; q = q.parent) n.push(q.name || q.type); return n.join(' < '); };
  const rc = new THREE.Raycaster();
  const firstHit = (origin, dir, far) => {
    rc.set(origin, dir); rc.near = 0.05; rc.far = far;
    const hs = rc.intersectObjects(C.scene.children, true);
    for (const h of hs) if (shown(h.object) && !(h.object.material?.transparent && h.object.material?.depthWrite === false)) return h;
    return null;
  };

  if (frame.id === 'F70') {
    let patch;
    try { patch = await import('/src/world/cloudline/patch.js'); } catch (e) { return { ...out, error: `patch.js: ${e.message}` }; }
    const at = frame.at?.en ? { x: frame.at.en[0], z: -frame.at.en[1] } : { x: cam.position.x, z: cam.position.z };
    const trees = patch.patchTrees().filter((t) => Math.hypot(t.x - at.x, t.z - at.z) < 25);
    const c = cam.position, rows = [];
    cam.updateMatrixWorld();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    for (const t of trees) {
      const r = Math.max(0.35, t.trunkR * 1.4), h = 0.35 * t.height;
      let nIn = 0, nClear = 0;
      const by = {};
      for (let i = 0; i < 7; i++) for (let k = -1; k <= 1; k++) {
        const p = new THREE.Vector3(t.x, t.y + h * (i + 0.5) / 7, t.z).addScaledVector(right, k * 0.6 * r);
        const s = p.clone().project(cam);
        if (s.z > 1 || Math.abs(s.x) > 1 || Math.abs(s.y) > 1) continue;
        nIn++;
        const d = p.distanceTo(c), dir = p.clone().sub(c).normalize();
        const hit = firstHit(c, dir, d);
        if (!hit || hit.distance >= d - r * 1.2) { nClear++; continue; }
        const L = label(hit.object);
        by[L] = (by[L] || 0) + 1;
      }
      if (nIn) rows.push({ id: t.id, dist: +Math.hypot(t.x - c.x, t.z - c.z).toFixed(1), inLens: nIn, clear: nClear, share: +(nClear / nIn).toFixed(3), hiddenBy: by });
    }
    rows.sort((a, b) => b.share - a.share);
    out.trunks = rows;
  }

  if (frame.id.startsWith('F96')) {
    const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight;
    const regions = { corner: [0.89, 0.03, 0.99, 0.25], gap: [0.59, 0.33, 0.65, 0.40] };
    const buf = new Uint8Array(bw * bh * 4);
    const read = () => {
      E.render(0);
      gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      const res = {};
      for (const [k, [x0, y0, x1, y1]] of Object.entries(regions)) {
        let r = 0, g = 0, b = 0, n = 0, warm = 0;
        for (let y = Math.floor(y0 * bh); y < Math.floor(y1 * bh); y += 2) for (let x = Math.floor(x0 * bw); x < Math.floor(x1 * bw); x += 2) {
          const o = ((bh - 1 - y) * bw + x) * 4;
          r += buf[o]; g += buf[o + 1]; b += buf[o + 2]; n++;
          if (buf[o] - buf[o + 2] > 12) warm++;
        }
        res[k] = { rgb: [r / n, g / n, b / n].map((v) => Math.round(v)), warm: +(warm / n).toFixed(3) };
      }
      return res;
    };
    out.base = read();
    out.hidden = [];
    const parts = [];
    for (const o of C.scene.children) {
      if (!o.visible) continue;
      parts.push(o);
      // one level down for the big groups
      if (o.children?.length > 1 && o.children.length < 40) for (const q of o.children) if (q.visible) parts.push(q);
    }
    for (const o of parts) {
      o.visible = false;
      let res;
      try { res = read(); } finally { o.visible = true; }
      const dWarm = Object.fromEntries(Object.keys(regions).map((k) => [k, +(res[k].warm - out.base[k].warm).toFixed(3)]));
      if (Object.values(dWarm).some((v) => Math.abs(v) >= 0.02)) out.hidden.push({ part: label(o), dWarm, rgb: Object.fromEntries(Object.keys(regions).map((k) => [k, res[k].rgb])) });
    }
    // the same with the sun's direct light off, and with the far laurels' fog and light checked
    const suns = [];
    C.scene.traverse((o) => { if (o.isDirectionalLight && o.intensity > 0) suns.push([o, o.intensity]); });
    for (const [o] of suns) o.intensity = 0;
    try { out.sunOff = read(); } finally { for (const [o, v] of suns) o.intensity = v; }
    const far = C.scene.getObjectByName('laurel-far');
    out.farLaurels = far ? { count: far.count ?? null, fog: far.material?.fog, key: far.material?.customProgramCacheKey?.() ?? null } : null;
    // the far laurels drawn black: what is left in the corner is the fog's own light over them
    if (far?.material?.color) {
      const c0 = far.material.color.clone();
      far.material.color.setRGB(0, 0, 0);
      try { out.farBlack = read(); } finally { far.material.color.copy(c0); }
      // where the far laurels in each region stand (distance and height over the lens)
      const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), seen = {};
      for (let i = 0; i < (far.count ?? 0); i++) {
        far.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); p.y += 5;
        const q = p.clone().project(cam), sx = q.x * 0.5 + 0.5, sy = 0.5 - q.y * 0.5;
        if (q.z > 1) continue;
        for (const [k, [x0, y0, x1, y1]] of Object.entries(regions)) if (sx >= x0 - 0.04 && sx <= x1 + 0.04 && sy >= y0 - 0.06 && sy <= y1 + 0.06)
          (seen[k] = seen[k] || []).push([+p.distanceTo(cam.position).toFixed(0), +(p.y - cam.position.y).toFixed(0)]);
      }
      out.farWhere = seen;
    }
    // the same with each pass after the scene off in turn (one that reads the depth could paint where the far trees are)
    out.passOff = {};
    for (const k of ['gtao', 'bloom', 'smaa']) {
      const ps = E[k];
      if (!ps || !ps.enabled) continue;
      ps.enabled = false;
      try { out.passOff[k] = read(); } finally { ps.enabled = true; }
    }
    const U = C.environment?.u;
    out.fogUniforms = U ? Object.fromEntries(['calFogA', 'calFogB', 'calFogHorizon', 'calFogZenith', 'calFogSun', 'calFogExt'].map((k) => [k, U[k]?.value?.toArray?.().map((v) => +v.toFixed(4)) ?? null])) : null;
    E.render(0);
    out.rays = {};
    for (const [k, [x0, y0, x1, y1]] of Object.entries(regions)) {
      const v = new THREE.Vector2((x0 + x1) - 1, 1 - (y0 + y1));
      rc.setFromCamera(v, cam);
      const hit = firstHit(rc.ray.origin.clone(), rc.ray.direction.clone(), 3000);
      out.rays[k] = hit ? { what: label(hit.object), d: +hit.distance.toFixed(1), y: +hit.point.y.toFixed(1),
        fogAt: C.environment?.fogAt ? +C.environment.fogAt(hit.point.x, hit.point.y, hit.point.z).toFixed(3) : null } : 'nothing (sky)';
    }
    out.fogAtLens = C.environment?.fogAt ? +C.environment.fogAt(cam.position.x, cam.position.y, cam.position.z).toFixed(3) : null;
  }
  return out;
}
