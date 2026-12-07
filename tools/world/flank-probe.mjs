/**
 * THE FLANK'S PAGE ROWS (M4 wave 2 look, area D: DF1, DF7, DF11). The page half of a film run:
 *
 *   node tools/frames/film.mjs --port <p> --only F82,F83 --probe /tools/world/flank-probe.mjs --no-review --label <l>
 *
 * Runs after each shot (the world frozen). Every rule here was written before it was first measured.
 *
 *   F82  layers   the frame's silhouette layers, by tools/perf/rock-page.mjs layers() (the M1.1c count: 4 to 6 layers,
 *                 neighbours >= 6 L* apart)
 *        strata   the wall from 200 m (DF1: >= 5 bands distinguishable at 200 m): the lens 200 m out along the wall's
 *                 outward normal from the middle of its face (z -112, 28.5 m up), FOV 46, aimed at that point; an ID
 *                 render of the six band meshes marks the wall's pixels; per row, the mean L* of the graded frame over
 *                 the middle half of the wall's width there. Smoothed over 3 rows; a row is an edge CANDIDATE where the
 *                 mean of the 3 rows above and the 3 below differ by >= 3 L*. (Eye round at 21066b1c: one slow change
 *                 fired a candidate every 4 rows, so 3 real changes were counted as 7 edges.) Candidates of the same
 *                 sign with at most 6 rows between them are ONE edge (its size: the largest difference in the run);
 *                 bands = edges + 1. `contrast`: the median size of the edges (L*). A crop for the eye.
 *        light    DF7 on the wall in the frame's own lens. SHADE is now real shadow (eye round at 21066b1c: "the
 *                 shade pixels measured are the dark basalt band, not cast shadow"): the frame is drawn a second time
 *                 with every directional light (the sun and its shadow cascades) at 0; a wall pixel is in SHADE where
 *                 the sun adds under 25 % of its light (its linear luminance without the sun is >= 0.75 of it with), and
 *                 LIT where the sun gives over 60 % of it. Each one's hue (of its mean a*, b*); their shares of the
 *                 wall. The same on the Flank's ground (bench, stones, scrub, sabinas: `ground`). (Before: the darkest
 *                 20 % and brightest 30 % of the wall by L*, kept as `byL` for comparison.) Warm on the lit strata: lit hue
 *                 20-75 deg. The shade by the rule the Pans' frames are graded by (the M1a round 2 ruling, docs/STATE.md:
 *                 "shade hue within 15 deg of the crop's own shade hue, measured by the same rule; never cobalt"):
 *                 within 15 deg of KEY's dusk crop's shade hue (41.1 deg, darkest 20 % of its ground box, measured in
 *                 Node), and under 1 % of shade pixels at 200-260 deg with C* >= 8. `literalVioletRose` also says
 *                 whether the shade hue is in 300-20 deg (the bible's words), for the record.
 *   F83  heads    DF3 "all 12 countable": the frame drawn with every mesh black and the anchor heads white (so the wall and
 *                 anything in front still hide them); for each anchor, the white pixels inside its disc's projected
 *                 circle over the circle's area. COUNTABLE when >= 50 % of its disc shows and that is >= 30 px.
 *   both stats    the look's own count (window.__flankLookStats: geometry and texture bytes, triangles), and the
 *                 renderer's draws and triangles for the frame as drawn.
 */
import * as T from 'three';

const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const LUT = new Float32Array(256).map((_, i) => lin(i));
function lab(r, g, b) {
  const R = LUT[r], G = LUT[g], B = LUT[b];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fq = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * fq(Y) - 16, 500 * (fq(X) - fq(Y)), 200 * (fq(Y) - fq(Z))];
}
const hueOf = (a, b) => { const h = (Math.atan2(b, a) * 180) / Math.PI; return h < 0 ? h + 360 : h; };
/** KEY's dusk crop's shade hue (deg), by the same rule (darkest 20 % of its ground box [0, 0.45, 1, 1], the figure cut out). */
const KEY_DUSK_SHADE_HUE = 41.1;
const r1 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const raf = () => new Promise((r) => requestAnimationFrame(() => r()));

function size(E) { const gl = E.renderer.getContext(); return [gl.drawingBufferWidth, gl.drawingBufferHeight]; }
function readCanvas(E, buf) {
  const gl = E.renderer.getContext();
  E.renderer.setRenderTarget(null);
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  return buf;
}
/** Render only `keep` (objects), flat white on black; bottom-up RGBA. */
function idRender(E, C, keep) {
  const [w, h] = size(E);
  const R = E.renderer, S = C.scene;
  const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true });
  const keepSet = new Set(); for (const k of keep) k.traverse((o) => keepSet.add(o));
  const hidden = [];
  S.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !keepSet.has(o)) { o.visible = false; hidden.push(o); } });
  const prev = { bg: S.background, fog: S.fog, ov: S.overrideMaterial, t: R.getRenderTarget() };
  const white = new T.MeshBasicMaterial({ color: 0xffffff });
  const buf = new Uint8Array(w * h * 4);
  try {
    S.background = new T.Color(0); S.fog = null; S.overrideMaterial = white;
    R.setRenderTarget(rt); R.clear(true, true, true); R.render(S, E.camera);
    R.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  } finally {
    S.background = prev.bg; S.fog = prev.fog; S.overrideMaterial = prev.ov; R.setRenderTarget(prev.t);
    hidden.forEach((o) => { o.visible = true; }); rt.dispose(); white.dispose();
  }
  return buf;
}
/** A JPEG data URL of part of a bottom-up RGBA buffer (for the eye). */
function jpeg(col, w, h, x0, y0, x1, y1, scale = 1) {
  x0 = Math.max(0, x0 | 0); x1 = Math.min(w - 1, x1 | 0); y0 = Math.max(0, y0 | 0); y1 = Math.min(h - 1, y1 | 0);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d'), im = g.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const o = ((y1 - y) * w + (x0 + x)) * 4, p = (y * cw + x) * 4;
    im.data[p] = col[o]; im.data[p + 1] = col[o + 1]; im.data[p + 2] = col[o + 2]; im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  if (scale !== 1) { const c2 = document.createElement('canvas'); c2.width = Math.round(cw * scale); c2.height = Math.round(ch * scale); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); return c2.toDataURL('image/jpeg', 0.85); }
  return cv.toDataURL('image/jpeg', 0.85);
}
function bands(C) { const out = []; for (let k = 1; k <= 6; k++) { const m = C.scene.getObjectByName(`blockout-strata${k}`); if (m) out.push(m); } return out; }

/** All directional lights at 0 (the sun and its cascades); returns undo. */
function sunOff(C) {
  const saved = [];
  C.scene.traverse((o) => { if (o.isDirectionalLight && o.intensity > 0) { saved.push([o, o.intensity]); o.intensity = 0; } });
  return () => { for (const [o, i] of saved) o.intensity = i; };
}
const linY = (r, g, b) => 0.2126 * LUT[r] + 0.7152 * LUT[g] + 0.0722 * LUT[b];
function hueStats(px) {
  if (!px.length) return null;
  let L = 0, A = 0, B = 0; for (const p of px) { L += p[0]; A += p[1]; B += p[2]; }
  L /= px.length; A /= px.length; B /= px.length;
  return { L: r1(L), a: r1(A), b: r1(B), hue: r1(hueOf(A, B)), C: r1(Math.hypot(A, B)) };
}

/** DF7: lit and shade hue in the current lens, shade by the sun's share of each pixel's light. */
function light(E, C, groundNames) {
  const [w, h] = size(E);
  const col = new Uint8Array(w * h * 4), dark = new Uint8Array(w * h * 4);
  E.render(0); readCanvas(E, col);
  const undo = sunOff(C);
  try { E.render(0); readCanvas(E, dark); } finally { undo(); E.render(0); }
  const id = idRender(E, C, bands(C));
  const gm = []; for (const n of groundNames) { const o = C.scene.getObjectByName(n); if (o) gm.push(o); }
  const gid = gm.length ? idRender(E, C, gm) : null;
  const sets = { wall: { lit: [], shade: [], all: [] }, ground: { lit: [], shade: [], all: [] } };
  for (let i = 0; i < w * h; i++) {
    const k = id[i * 4] > 128 ? 'wall' : gid && gid[i * 4] > 128 ? 'ground' : null;
    if (!k) continue;
    const o = i * 4, y1 = linY(col[o], col[o + 1], col[o + 2]), y0 = linY(dark[o], dark[o + 1], dark[o + 2]);
    const p = lab(col[o], col[o + 1], col[o + 2]);
    sets[k].all.push(p);
    const share = y1 > 1e-4 ? y0 / y1 : 1;
    if (share >= 0.75) sets[k].shade.push(p); else if (share <= 0.4) sets[k].lit.push(p);
  }
  const W = sets.wall;
  if (!W.all.length) return { error: 'no wall pixels' };
  const grade = (S) => {
    const lit = hueStats(S.lit), shade = hueStats(S.shade);
    const cob = S.shade.filter((q) => { const hh = hueOf(q[1], q[2]); return hh >= 200 && hh <= 260 && Math.hypot(q[1], q[2]) >= 8; }).length / Math.max(1, S.shade.length);
    return { px: S.all.length, litPct: r1((100 * S.lit.length) / S.all.length), shadePct: r1((100 * S.shade.length) / S.all.length), lit, shade, cobaltShare: r1(cob * 100),
      shadeOffCropDeg: shade ? r1(Math.abs(((shade.hue - KEY_DUSK_SHADE_HUE + 540) % 360) - 180)) : null,
      literalVioletRose: shade ? shade.hue >= 300 || shade.hue <= 20 : null,
      litMinusShadeHueDeg: lit && shade ? r1(((lit.hue - shade.hue + 540) % 360) - 180) : null };
  };
  // the old rule, for comparison: darkest 20 % and brightest 30 % of the wall by L*
  const byLsorted = W.all.slice().sort((p, q) => p[0] - q[0]);
  const byL = { shade: hueStats(byLsorted.slice(0, Math.max(1, Math.floor(byLsorted.length * 0.2)))), lit: hueStats(byLsorted.slice(Math.floor(byLsorted.length * 0.7))) };
  const wall = grade(W), ground = grade(sets.ground);
  const minShadePct = 1;
  const pass = !!(wall.lit && wall.shade && wall.lit.hue >= 20 && wall.lit.hue <= 75 && wall.shadeOffCropDeg <= 15 && wall.cobaltShare < 1 && wall.shadePct >= minShadePct);
  return { wallShare: r1((100 * W.all.length) / (w * h)), wall, ground, byL, rule: 'lit hue 20-75; shade (sun under 25 % of the light) within 15 deg of KEY dusk 41.1; < 1 % cobalt; shade >= 1 % of the wall', pass };
}

/** DF1: the wall's bands counted from 200 m. */
async function strata200(E, C) {
  const [w, h] = size(E);
  const centre = new T.Vector3(-232.0, 28.5, -112), n = new T.Vector3(-1, 0.15, 0).normalize();
  const pos = centre.clone().addScaledVector(n, 200);
  const cam = E.camera, saved = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
  const hero = C.player?.model, hv = hero?.visible; if (hero) hero.visible = false;
  const col = new Uint8Array(w * h * 4);
  let id;
  try {
    cam.position.copy(pos); cam.lookAt(centre); cam.fov = 46; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    await raf(); E.render(0); E.render(0); readCanvas(E, col);
    id = idRender(E, C, bands(C));
  } finally {
    cam.position.copy(saved.p); cam.quaternion.copy(saved.q); cam.fov = saved.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (hero) hero.visible = hv;
  }
  const prof = [];
  let top = -1, bot = h, left = w, right = -1;
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (id[(y * w + x) * 4] > 128) { if (a < 0) a = x; b = x; }
    if (a < 0 || b - a < 8) continue;
    top = Math.max(top, y); bot = Math.min(bot, y); left = Math.min(left, a); right = Math.max(right, b);
    const q0 = a + ((b - a) >> 2), q1 = b - ((b - a) >> 2);
    let s = 0, k = 0;
    for (let x = q0; x <= q1; x++) { const i = (y * w + x) * 4; if (id[i] > 128) { s += lab(col[i], col[i + 1], col[i + 2])[0]; k++; } }
    if (k) prof.push({ y, L: s / k });
  }
  const S = prof.map((p, i) => { let a = 0, k = 0; for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < prof.length) { a += prof[j].L; k++; } return a / k; });
  const cand = [];
  for (let i = 3; i + 3 < S.length; i++) {
    const a = (S[i - 1] + S[i - 2] + S[i - 3]) / 3, b = (S[i + 1] + S[i + 2] + S[i + 3]) / 3;
    if (Math.abs(a - b) >= 3) cand.push({ i, d: b - a });
  }
  // one edge per run of same-sign candidates no more than 6 rows apart
  const at = [];
  for (const c of cand) {
    const e = at[at.length - 1];
    if (e && Math.sign(e.dL) === Math.sign(c.d) && c.i - e.lastI <= 6) { if (Math.abs(c.d) > Math.abs(e.dL)) { e.dL = c.d; e.row = prof[c.i].y; } e.lastI = c.i; e.rows++; }
    else at.push({ row: prof[c.i].y, dL: c.d, lastI: c.i, rows: 1 });
  }
  const edges = at.length;
  const sizes = at.map((e) => Math.abs(e.dL)).sort((p, q) => p - q);
  for (const e of at) { e.dL = r1(e.dL); delete e.lastI; }
  return {
    bands: prof.length ? edges + 1 : 0, rowsPx: prof.length, edges: at, candidates: cand.length, contrast: sizes.length ? r1(sizes[sizes.length >> 1]) : null, pass: edges + 1 >= 5,
    Lrange: prof.length ? [r1(Math.min(...S)), r1(Math.max(...S))] : null,
    profile: S.filter((_, i) => i % 2 === 0).map(r1),
    crop: top > 0 ? jpeg(col, w, h, left - 30, bot - 20, right + 30, top + 20) : null,
  };
}

/** DF3: each anchor head's share of its disc that shows in the current lens. */
function heads(E, C) {
  const [w, h] = size(E);
  const H = C.scene.getObjectByName('flank-anchor-heads');
  if (!H) return { error: 'no anchor heads' };
  const black = new T.MeshBasicMaterial({ color: 0x000000 }), white = new T.MeshBasicMaterial({ color: 0xffffff });
  const swapped = [];
  C.scene.traverse((o) => { if ((o.isMesh || o.isLine || o.isPoints) && o.visible) { swapped.push([o, o.material]); o.material = o === H ? white : black; } });
  const S = C.scene, prev = { bg: S.background, fog: S.fog };
  const buf = new Uint8Array(w * h * 4);
  try { S.background = new T.Color(0); S.fog = null; E.renderer.setRenderTarget(null); E.renderer.render(S, E.camera); readCanvas(E, buf); }
  finally { for (const [o, m] of swapped) o.material = m; S.background = prev.bg; S.fog = prev.fog; black.dispose(); white.dispose(); }
  const cam = E.camera, m = new T.Matrix4(), p = new T.Vector3(), q = new T.Vector3();
  const rows = [];
  for (let i = 0; i < H.count; i++) {
    H.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    const c = p.clone().project(cam);
    // the disc's radius on screen: project a point 1.5 m along the head's own x
    q.set(1.5, 0, 0).applyMatrix4(m).project(cam);
    const cx = (c.x * 0.5 + 0.5) * w, cy = (c.y * 0.5 + 0.5) * h, rp = Math.hypot((q.x - c.x) * 0.5 * w, (q.y - c.y) * 0.5 * h);
    let all = 0, on = 0;
    for (let y = Math.floor(cy - rp); y <= Math.ceil(cy + rp); y++) for (let x = Math.floor(cx - rp); x <= Math.ceil(cx + rp); x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || (x - cx) ** 2 + (y - cy) ** 2 > rp * rp) continue;
      all++; if (buf[(y * w + x) * 4] > 128) on++;
    }
    rows.push({ i, px: on, share: all ? r1((100 * on) / all) : 0, countable: all > 0 && on / all >= 0.5 && on >= 30 });
  }
  return { countable: rows.filter((r) => r.countable).length, rows, pass: rows.filter((r) => r.countable).length === 12 };
}

export async function probe(frame) {
  const C = window.__CTX__, E = C?.engine;
  if (!E) return { error: 'no engine' };
  const info = E.renderer.info;
  const out = { id: frame?.id, look: window.__flankLookStats ?? null, drawn: { calls: info?.render?.calls ?? null, triangles: info?.render?.triangles ?? null } };
  try {
    const GROUND = ['flank-bench', 'flank-stones', 'flank-scrub', 'flank-outcrops', 'flank-boulders', 'flank-sabina-wood', 'flank-sabina-crowns'];
    if (frame?.id === 'F82' || frame?.id === 'F82-sea') {
      const M = await import('/tools/perf/rock-page.mjs');
      const L = await M.layers(E, C);
      delete L.map;
      out.layers = L;
      out.light = light(E, C, GROUND);
      if (frame.id === 'F82') out.strata = await strata200(E, C);
    }
    if (frame?.id === 'F83') { out.light = light(E, C, GROUND); out.heads = heads(E, C); }
  } catch (e) { out.error = String(e?.stack || e).slice(0, 500); }
  return out;
}
