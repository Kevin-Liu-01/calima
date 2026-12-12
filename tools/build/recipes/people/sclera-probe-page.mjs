/**
 * CALIMA — the eye whites' probe (people; M4 side run, the people's eyes). A film probe
 * (`film.mjs --probe /tools/build/recipes/people/sclera-probe-page.mjs`): after a face lens is filmed (the world frozen) it
 * finds the filmed person's eye whites on screen exactly and reads them. Read only; nothing in the game reads this.
 *
 *   1. the mask frame: the people's skin program draws the white pure green and the cornea pure blue (bank.js
 *      NPC_EYE_PROBE x = 1; the bloom off), read in a box round each eye's ball as projected;
 *   2. the game's own frame (bloom as the game has it), the same boxes: per eye, the white's pixels (green in the mask, one
 *      pixel in from its edge, so no lid or lash is counted) and the cornea's core (blue in the mask);
 *   3. the same frame with the whites' own specular off (NPC_EYE_PROBE y = 0): the specular's share of the white's light.
 *
 * Per eye: whitePx, the white's mean sRGB, its mean luminance L (Rec. 709 on sRGB bytes), HSV hue / saturation / value of the
 * mean colour, the spread of L across the white (p90 - p10: a streak or a gradient of a mirror reads as a wide spread), its
 * specular share (1 - linear mean without / with), the cornea core's mean L and the contrast white L / iris L (the iris reads
 * when the white is well over it). Brea's eyes are not read (her skin is not the people's program).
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
  const render = () => { E.render(0); E.render(0); return boxes.map(grab); };
  const L0 = E.look, bs0 = L0?.bloomScale;
  const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const lin = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const out = { who, eyes: [] };
  try {
    // 1. the mask
    if (L0?.set) L0.set({ bloomScale: 0 });
    U.value.set(1, 1);
    const masks = render();
    U.value.set(0, 1);
    if (L0?.set) L0.set({ bloomScale: bs0 });
    // 2. the game's frame, 3. without the whites' specular
    const full = render();
    U.value.set(0, 0);
    const bare = render();
    U.value.set(0, 1);
    E.render(0);
    boxes.forEach((b, k) => {
      const m = masks[k], f = full[k], z = bare[k];
      const isW = (i, j) => { if (i < 0 || j < 0 || i >= b.w || j >= b.h) return false; const o = (j * b.w + i) * 4; return m[o + 1] > 150 && m[o] < 90 && m[o + 2] < 90; };
      const isC = (i, j) => { const o = (j * b.w + i) * 4; return m[o + 2] > 150 && m[o] < 90 && m[o + 1] < 90; };
      const Ls = [];
      let n = 0, sr = 0, sg = 0, sb = 0, lf = 0, lz = 0, nc = 0, lc = 0, all = 0;
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
        const o = (j * b.w + i) * 4;
        if (isW(i, j)) all++;
        if (isW(i, j) && isW(i - 1, j) && isW(i + 1, j) && isW(i, j - 1) && isW(i, j + 1)) {
          n++; sr += f[o]; sg += f[o + 1]; sb += f[o + 2];
          Ls.push(lum(f[o], f[o + 1], f[o + 2]));
          lf += lum(lin(f[o]), lin(f[o + 1]), lin(f[o + 2])); lz += lum(lin(z[o]), lin(z[o + 1]), lin(z[o + 2]));
        } else if (isC(i, j)) { nc++; lc += lum(f[o], f[o + 1], f[o + 2]); }
      }
      if (!n) { out.eyes.push({ at: b.at, whitePx: 0, whiteEdgePx: all, corneaPx: nc }); return; }
      const mr = sr / n, mg = sg / n, mb = sb / n;
      const mx = Math.max(mr, mg, mb), mn = Math.min(mr, mg, mb);
      let hue = 0;
      if (mx > mn) { hue = mx === mr ? ((mg - mb) / (mx - mn)) % 6 : mx === mg ? (mb - mr) / (mx - mn) + 2 : (mr - mg) / (mx - mn) + 4; hue *= 60; if (hue < 0) hue += 360; }
      Ls.sort((a, c) => a - c);
      const q = (p) => Ls[Math.min(Ls.length - 1, Math.floor(p * Ls.length))];
      const L = lum(mr, mg, mb), iris = nc ? lc / nc : null;
      out.eyes.push({
        at: b.at, whitePx: n, whiteEdgePx: all, corneaPx: nc,
        rgb: [Math.round(mr), Math.round(mg), Math.round(mb)], L: +L.toFixed(1),
        hue: +hue.toFixed(1), sat: +(mx > 0 ? (mx - mn) / mx : 0).toFixed(3), val: +(mx / 255).toFixed(3),
        spread: +(q(0.9) - q(0.1)).toFixed(1), p90: +q(0.9).toFixed(1),
        specShare: +(lf > 0 ? 1 - lz / lf : 0).toFixed(3),
        irisL: iris == null ? null : +iris.toFixed(1), contrast: iris ? +(L / Math.max(1, iris)).toFixed(2) : null,
      });
    });
  } catch (e) { out.error = String(e?.stack || e).slice(0, 400); U.value.set(0, 1); if (L0?.set) L0.set({ bloomScale: bs0 }); }
  return out;
}
