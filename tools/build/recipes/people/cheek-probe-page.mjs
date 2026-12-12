/**
 * CALIMA — the face's light and paint, told apart (people; M4 wave 23). A film probe
 * (`film.mjs --probe /tools/build/recipes/people/cheek-probe-page.mjs`): after a face lens is filmed (the world frozen), it
 * renders the engine's own frame again with one thing changed at a time and reads back the face's box (skin-tone.mjs
 * FACE_BOX, the same boxes) as a PNG and as the face skin's mean hue, saturation and value:
 *   base     as filmed;
 *   flat     the skin's albedo one flat colour (the skin look's own gate switch, calFlat: the sheet's face mean), so what is
 *            left is the light alone (the geometry's normals, the normal map, the scatter, the shadows);
 *   nonormal the normal map off (normalScale 0);
 *   noao     the baked occlusion off (aoMapIntensity 0);
 *   noscat   the skin's own light off (calSkinK 0: plain Lambert, no wrap, no rim, no transmission).
 * And `uv`: a ray every 6 frame pixels over the box and the sheet place (u, v, v down) its hit on the skin lies at, so a mark
 * on screen is found on the sheet.
 * A mark that stays in `flat` is the light's (the shape or its normals); one that goes is the paint's. Nothing in the game
 * reads this; every change is put back.
 */
const FACE_BOX = {
  'F77-face': [680, 430, 890, 595],
  'F77-breaface': [530, 520, 720, 700],
  'F20-face': [655, 450, 840, 665],
  'F20-breaface': [725, 380, 925, 560],
  // (M4 w23 fix round) the sun lenses (stagings/people.mjs sunLens: the face lens itself with the face's own shadow off),
  // so the person and Brea are read with the sun on both faces: the same boxes as their face lenses
  'F77-facesun': [680, 430, 890, 595],
  'F77-breafacesun': [530, 520, 720, 700],
  'F20-facesun': [655, 450, 840, 665],
};
// the sheets' face mean (skin-tone.mjs --sheet, after w23 step 1: all three about sRGB 107, 65, 55), as linear
const FLAT = [0.147, 0.053, 0.038];

function stats(px, w, h) {
  let n = 0, sh = 0, ss = 0, sv = 0;
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (mx <= 0.12 || mx >= 0.98 || d / mx < 0.28) continue;
    let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60; if (hh > 180) hh -= 360;
    if (hh < -15 || hh > 45) continue;
    n++; sh += hh; ss += d / mx; sv += mx;
  }
  return n ? { n, hue: +(sh / n).toFixed(1), sat: +(ss / n).toFixed(3), V: +(sv / n).toFixed(3) } : { n: 0 };
}

export async function probe(frame) {
  const C = window.__CTX__, E = C.engine, R = E.renderer;
  const box = FACE_BOX[frame.id];
  if (!box) return { error: `no face box for ${frame.id}` };
  const W = window.innerWidth, H = window.innerHeight;
  const gl = R.getContext(), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, sx = bw / W, sy = bh / H;
  const fx = W / 1600, fy = H / 900;
  const x0 = Math.round(box[0] * fx * sx), x1 = Math.round(box[2] * fx * sx);
  const yTop = Math.round(box[1] * fy * sy), yBot = Math.round(box[3] * fy * sy);
  const w = x1 - x0, h = yBot - yTop, y0 = bh - yBot;
  const buf = new Uint8Array(w * h * 4);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const read = () => {
    E.render(0);
    gl.readPixels(x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const img = ctx.createImageData(w, h);
    for (let j = 0; j < h; j++) img.data.set(buf.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4);
    ctx.putImageData(img, 0, 0);
    return { ...stats(img.data, w, h), png: cv.toDataURL('image/png') };
  };
  // the filmed skin: the person's (or Brea's) near skin and every material it draws with
  const who = frame.look?.personId || (frame.look?.tavo ? 'tavo-turn' : null);
  const root = who ? C.scene.getObjectByName(`person-${who}`) : C.player?.model;
  let mesh = null;
  root?.traverse((o) => { if (!mesh && o.isSkinnedMesh && (o.name === 'Skin_L0' || o.name === 'Brea_Skin')) mesh = o; });
  if (!mesh) return { error: `no skin on ${who || 'Brea'}` };
  const mat = mesh.material, U = (mesh.userData.baseMat || mat)?.userData?.calSkinU || mat?.userData?.calSkinU;
  const out = { who: who || 'brea', box, px: [w, h] };
  try {
    out.base = read();
    // where each place on screen lies on the skin's sheet: a ray every 6 frame pixels over the box, its hit's uv (u, v in 0..1,
    // v down as the sheet's image rows) or null, so a mark on screen can be found on the sheet
    {
      const THREE = await import('/tools/look/three.mjs');
      const rc = new THREE.Raycaster(), nd = new THREE.Vector2(), cam = C.camera;
      out.uvStep = 6; out.uv = [];
      for (let py = box[1]; py < box[3]; py += 6) {
        const row = [];
        for (let px = box[0]; px < box[2]; px += 6) {
          nd.set((px * fx) / W * 2 - 1, -((py * fy) / H * 2 - 1));
          rc.setFromCamera(nd, cam);
          const hit = rc.intersectObject(mesh, false)[0];
          row.push(hit?.uv ? [+hit.uv.x.toFixed(4), +hit.uv.y.toFixed(4)] : null);   // glTF uv: v already runs down the image (flipY false)
        }
        out.uv.push(row);
      }
    }
    if (U?.calFlat) { const f0 = U.calFlat.value.clone(); U.calFlat.value.set(FLAT[0], FLAT[1], FLAT[2], 1); out.flat = read(); U.calFlat.value.copy(f0); }
    if (mat.normalScale) { const n0 = mat.normalScale.clone(); mat.normalScale.set(0, 0); out.nonormal = read(); mat.normalScale.copy(n0); }
    if (mat.aoMap) { const a0 = mat.aoMapIntensity; mat.aoMapIntensity = 0; out.noao = read(); mat.aoMapIntensity = a0; }
    if (U?.calSkinK) { const k0 = U.calSkinK.value; U.calSkinK.value = 0; out.noscat = read(); U.calSkinK.value = k0; }
  } catch (e) { out.error = String(e?.stack || e).slice(0, 400); }
  E.render(0);
  return out;
}
