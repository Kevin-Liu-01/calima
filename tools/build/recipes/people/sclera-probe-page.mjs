/**
 * CALIMA — the eye whites' probe (people; M4 side run, the people's eyes). A film probe
 * (`film.mjs --probe /tools/build/recipes/people/sclera-probe-page.mjs`): after a face lens is filmed (the world frozen) it
 * finds the filmed person's eye whites and corneas on screen exactly and reads them. Read only; nothing in the game reads it.
 *
 *   1. the mask frame: the people's skin program draws the white pure green and the cornea pure blue (bank.js
 *      NPC_EYE_PROBE x = 1; the bloom off), read in a box round each eye's ball as projected (the grade's tone curve turns
 *      the pure colours paler, so a pixel is read by which channel leads, by 60 of 255);
 *   2. the game's own frame (the canvas, read after the engine's own render), the same boxes: per eye, the white's pixels
 *      (green in the mask, one pixel in from its edge, so no lid or lash is counted) and the cornea's (blue in the mask);
 *   3. the same frame again with one light term off at a time, to say what draws the white and the cornea: the whites' own
 *      specular (NPC_EYE_PROBE y = 0) and the skin look's sky band and sun window on the cornea (calSkyK, calWinK). (The
 *      sun's intensity and the material's envMapIntensity are set again by the frame itself: off here they changed nothing.)
 *
 * Per eye: whitePx; the white's mean sRGB, its mean luminance L (Rec. 709 on sRGB bytes), HSV hue / saturation / value of the
 * mean colour and of its lit half (lit: the pixels at or over the median L, the colour the white reads as, clear of the lids'
 * shade), the spread of L across the white (p90 - p10: a mirror's streak or gradient reads as a wide spread) and the
 * specular's share of its light (1 - linear mean without / with); the cornea's pixels, its mean L under 120 (the iris) and
 * the contrast white L / iris L (the iris reads when the white is well over it; contrastAll the same over every white pixel,
 * its edge included: at 3 m a white is a few pixels wide), its sheen (pixels at L >= 120: the pale
 * mirror over the iris) and its glint (pixels at L >= 180: the wet point), each as a count and a share of the cornea.
 * (Fix round, the blind eye judge at 046a2cf4.) The mask draws the rest of the people's skin red: per eye also lidPx / lidL (the
 * skin within about 3 mm of the white or the cornea) and overLid (whiteAllL / lidL: the judge's bar 1.3-1.8); and over every
 * white pixel, the edge included (so a 3 m white of a few pixels is read too): `whole` (the mean colour), `shade` (its pixels under
 * the median L: the half that read lavender) and `litAll` (the rest), each { rgb, L, hue, sat }.
 * Brea's eyes are not read (her skin is not the people's program).
 */
export async function probe(frame) {
  const C = window.__CTX__, E = C.engine, R = E.renderer, cam = C.camera;
  const THREE = await import('/tools/look/three.mjs');
  const bank = await import('/src/world/npc/people/bank.js');
  const U = bank.NPC_EYE_PROBE;
  if (!U) return { error: 'no NPC_EYE_PROBE in the bank' };
  const W = window.innerWidth, H = window.innerHeight;
  const gl = R.getContext(), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, sx = bw / W, sy = bh / H;
  let mesh = null;
  const who = frame.look?.personId || (frame.look?.tavo ? 'tavo-turn' : null);
  const root = who ? C.scene.getObjectByName(`person-${who}`) : null;
  root?.traverse((o) => { if (!mesh && o.isSkinnedMesh && o.name === 'Skin_L0') mesh = o; });
  const rig = mesh?.geometry?.userData?.faceRig;
  if (!rig) return { error: `no face rig on ${who}` };
  const head = mesh.skeleton.bones[rig.headIndex];
  const s = rig.s, hm = rig.headM;
  const toHead = (p) => new THREE.Vector3(p[0] / s, p[1] / s, p[2] / s).applyMatrix4(hm);
  const v = new THREE.Vector3();
  head.updateMatrixWorld(true);
  const screen = (pHead) => { v.copy(pHead).applyMatrix4(head.matrixWorld).project(cam); return [(v.x * 0.5 + 0.5) * W * sx, (v.y * 0.5 + 0.5) * H * sy]; };
  // each eye's box: the ball's centre and a point 1.5 radii to its side and above, as projected
  const boxes = rig.eyes.map((Ey) => {
    const R0 = Math.max(Ey.R, Ey.prof?.[0] || 0);
    const [cx, cy] = screen(toHead(Ey.c));
    const [ex, ey] = screen(toHead([Ey.c[0] + R0 * 1.5, Ey.c[1], Ey.c[2]]));
    const [fx, fy] = screen(toHead([Ey.c[0], Ey.c[1] + R0 * 1.5, Ey.c[2]]));
    const r = Math.max(4, Math.hypot(ex - cx, ey - cy), Math.hypot(fx - cx, fy - cy));
    const x0 = Math.max(0, Math.round(cx - r)), y0 = Math.max(0, Math.round(cy - r));
    const x1 = Math.min(bw, Math.round(cx + r)), y1 = Math.min(bh, Math.round(cy + r));
    return { x0, y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0), at: [Math.round(cx / sx), Math.round(H - cy / sy)] };
  });
  const grab = (b) => { const buf = new Uint8Array(b.w * b.h * 4); gl.readPixels(b.x0, b.y0, b.w, b.h, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf; };
  // (the read is of the canvas: the frame's last pass may leave one of its own targets bound, so the canvas is bound first)
  const render = () => { E.render(0); E.render(0); R.setRenderTarget(null); return boxes.map(grab); };
  const L0 = E.look, bs0 = L0?.bloomScale;
  const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const lin = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const out = { who, eyes: [], terms: {} };
  const mat = mesh.material, SU = mat?.userData?.calSkinU;
  try {
    // 1. the mask
    if (L0?.set) L0.set({ bloomScale: 0 });
    U.value.set(1, 1);
    const masks = render();
    U.value.set(0, 1);
    if (L0?.set) L0.set({ bloomScale: bs0 });
    const sel = boxes.map((b, k) => {
      const m = masks[k], W_ = [], C_ = [], A_ = [], S_ = [];
      const isW = (i, j) => { if (i < 0 || j < 0 || i >= b.w || j >= b.h) return false; const o = (j * b.w + i) * 4; return m[o + 1] > m[o] + 60 && m[o + 1] > m[o + 2] + 60; };
      const isC = (i, j) => { const o = (j * b.w + i) * 4; return m[o + 2] > m[o] + 60 && m[o + 2] > m[o + 1] + 60; };
      const isS = (i, j) => { const o = (j * b.w + i) * 4; return m[o] > m[o + 1] + 60 && m[o] > m[o + 2] + 60; };
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
        const o = (j * b.w + i) * 4;
        if (isW(i, j)) A_.push(o);
        if (isW(i, j) && isW(i - 1, j) && isW(i + 1, j) && isW(i, j - 1) && isW(i, j + 1)) W_.push(o);
        else if (isC(i, j)) C_.push(o);
      }
      // (fix round) the lids' skin beside the eye: skin pixels (red in the mask) within D of a white or cornea pixel, D a fifth of
      // the box's half-width (about 3 mm), at least 2 px
      const D = Math.max(2, Math.round(b.w * 0.1)), eyePx = new Uint8Array(b.w * b.h);
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (isW(i, j) || isC(i, j)) eyePx[j * b.w + i] = 1;
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
        if (!isS(i, j)) continue;
        let near = false;
        for (let dj = -D; dj <= D && !near; dj++) for (let di = -D; di <= D; di++) {
          const ii = i + di, jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < b.w && jj < b.h && eyePx[jj * b.w + ii] && di * di + dj * dj <= D * D) { near = true; break; }
        }
        if (near) S_.push((j * b.w + i) * 4);
      }
      return { W: W_, C: C_, Wall: A_, S: S_ };
    });
    // the white's and the cornea's numbers off one frame
    const stats = (shots) => sel.map((q, k) => {
      const f = shots[k];
      let sr = 0, sg = 0, sb = 0, lf = 0;
      const Ls = [];
      for (const o of q.W) { sr += f[o]; sg += f[o + 1]; sb += f[o + 2]; Ls.push(lum(f[o], f[o + 1], f[o + 2])); lf += lum(lin(f[o]), lin(f[o + 1]), lin(f[o + 2])); }
      let ni = 0, li = 0, sheen = 0, glint = 0;
      for (const o of q.C) { const l = lum(f[o], f[o + 1], f[o + 2]); if (l >= 120) sheen++; if (l >= 180) glint++; if (l < 120) { ni++; li += l; } }
      const n = q.W.length, nc = q.C.length;
      const r = { whitePx: n, corneaPx: nc };
      // every white pixel, the edge included (at 3 m a white is a few pixels wide and the one-pixel erosion leaves none)
      if (q.Wall.length) { let la = 0; for (const o of q.Wall) la += lum(f[o], f[o + 1], f[o + 2]); r.whiteAllPx = q.Wall.length; r.whiteAllL = +(la / q.Wall.length).toFixed(1); }
      if (nc) Object.assign(r, { irisL: ni ? +(li / ni).toFixed(1) : null, sheenPx: sheen, sheen: +(sheen / nc).toFixed(3), glintPx: glint, glint: +(glint / nc).toFixed(3) });
      if (r.whiteAllL != null && r.irisL) r.contrastAll = +(r.whiteAllL / Math.max(1, r.irisL)).toFixed(2);
      // (fix round) the lids' skin beside it, and the white over it (the judge's bar: 1.3-1.8)
      if (q.S.length) {
        let ls = 0; for (const o of q.S) ls += lum(f[o], f[o + 1], f[o + 2]);
        r.lidPx = q.S.length; r.lidL = +(ls / q.S.length).toFixed(1);
        if (r.whiteAllL != null) r.overLid = +(r.whiteAllL / Math.max(1, r.lidL)).toFixed(2);
      }
      // the colour of every white pixel (lit and shaded) and of its shaded half (under the median L): the judge's mauve
      const hsv = (cr, cg, cb) => {
        const x = Math.max(cr, cg, cb), m_ = Math.min(cr, cg, cb);
        let h = 0;
        if (x > m_) { h = x === cr ? ((cg - cb) / (x - m_)) % 6 : x === cg ? (cb - cr) / (x - m_) + 2 : (cr - cg) / (x - m_) + 4; h *= 60; if (h < 0) h += 360; }
        return { rgb: [Math.round(cr), Math.round(cg), Math.round(cb)], L: +lum(cr, cg, cb).toFixed(1), hue: +h.toFixed(1), sat: +(x > 0 ? (x - m_) / x : 0).toFixed(3) };
      };
      if (q.Wall.length) {
        const Ls = q.Wall.map((o) => lum(f[o], f[o + 1], f[o + 2])).sort((a, c) => a - c), md = Ls[Ls.length >> 1];
        let ar = 0, ag = 0, ab = 0, dr = 0, dg = 0, db = 0, dn = 0, lr = 0, lg = 0, lb = 0, ln = 0;
        for (const o of q.Wall) {
          ar += f[o]; ag += f[o + 1]; ab += f[o + 2];
          if (lum(f[o], f[o + 1], f[o + 2]) < md) { dr += f[o]; dg += f[o + 1]; db += f[o + 2]; dn++; } else { lr += f[o]; lg += f[o + 1]; lb += f[o + 2]; ln++; }
        }
        const na = q.Wall.length;
        r.whole = hsv(ar / na, ag / na, ab / na);
        if (dn) r.shade = hsv(dr / dn, dg / dn, db / dn);
        if (ln) r.litAll = hsv(lr / ln, lg / ln, lb / ln);
      }
      if (!n) return r;
      const mr = sr / n, mg = sg / n, mb = sb / n, mx = Math.max(mr, mg, mb), mn = Math.min(mr, mg, mb);
      let hue = 0;
      if (mx > mn) { hue = mx === mr ? ((mg - mb) / (mx - mn)) % 6 : mx === mg ? (mb - mr) / (mx - mn) + 2 : (mr - mg) / (mx - mn) + 4; hue *= 60; if (hue < 0) hue += 360; }
      Ls.sort((a, c) => a - c);
      const qq = (p) => Ls[Math.min(Ls.length - 1, Math.floor(p * Ls.length))];
      const L = lum(mr, mg, mb);
      // the lit half of the white (its pixels at or over the median L): the colour the white reads as, clear of the lids' shade
      const med = qq(0.5);
      let tr = 0, tg = 0, tb = 0, tn = 0;
      for (const o of q.W) if (lum(f[o], f[o + 1], f[o + 2]) >= med) { tr += f[o]; tg += f[o + 1]; tb += f[o + 2]; tn++; }
      tr /= tn; tg /= tn; tb /= tn;
      const tx = Math.max(tr, tg, tb), tm = Math.min(tr, tg, tb);
      let th = 0;
      if (tx > tm) { th = tx === tr ? ((tg - tb) / (tx - tm)) % 6 : tx === tg ? (tb - tr) / (tx - tm) + 2 : (tr - tg) / (tx - tm) + 4; th *= 60; if (th < 0) th += 360; }
      r.lit = { rgb: [Math.round(tr), Math.round(tg), Math.round(tb)], L: +lum(tr, tg, tb).toFixed(1), hue: +th.toFixed(1), sat: +(tx > 0 ? (tx - tm) / tx : 0).toFixed(3) };
      return Object.assign(r, {
        rgb: [Math.round(mr), Math.round(mg), Math.round(mb)], L: +L.toFixed(1), hue: +hue.toFixed(1), sat: +(mx > 0 ? (mx - mn) / mx : 0).toFixed(3),
        val: +(mx / 255).toFixed(3), spread: +(qq(0.9) - qq(0.1)).toFixed(1), p90: +qq(0.9).toFixed(1), linL: lf / n,
        contrast: r.irisL ? +(L / Math.max(1, r.irisL)).toFixed(2) : null,
      });
    });
    // 2. the game's frame
    const full = stats(render());
    // 3. one term off at a time
    const brief = (st) => st.map((e) => ({ L: e.L ?? null, sat: e.sat ?? null, spread: e.spread ?? null, sheen: e.sheen ?? null, glint: e.glint ?? null, irisL: e.irisL ?? null }));
    U.value.set(0, 0);
    const bare = stats(render());
    U.value.set(0, 1);
    out.terms['whiteSpec=0'] = brief(bare);
    for (const k of ['calSkyK', 'calWinK']) {
      if (!SU?.[k]) continue;
      const was = SU[k].value; SU[k].value = 0;
      out.terms[`${k}=0`] = brief(stats(render()));
      SU[k].value = was;
    }
    E.render(0);
    full.forEach((e, k) => {
      const b = bare[k];
      if (e.whitePx) e.specShare = +(e.linL > 0 ? 1 - b.linL / e.linL : 0).toFixed(3);
      delete e.linL;
      out.eyes.push({ at: boxes[k].at, ...e });
    });
  } catch (e) { out.error = String(e?.stack || e).slice(0, 400); U.value.set(0, 1); if (L0?.set) L0.set({ bloomScale: bs0 }); }
  return out;
}
