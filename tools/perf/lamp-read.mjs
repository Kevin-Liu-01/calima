/**
 * M4 area H (WN5, F96): CAN A LAMP'S STATE BE READ IN A FILMED FRAME? Reads a film run's frames (run.json and the PNGs)
 * and, inside each named frame's Instrument box (the subject check's drawn box, 15 % wider), finds the lamp DISC: the
 * most coloured ROUND blob that stands out from the fog round it (see the rule where it is found; a thin bar such as
 * the white tag on the drum's top is not round, so it is never the lamp). Then it reports:
 *   - where it is and how big (px), and its mean colour and its hottest pixel (sRGB hex);
 *   - which lamp token its colour is nearest (calm #F2EAD3, wary #B5E61D, hostile #FF2D8C, dark #3B3A36): by hue and
 *     chroma when the blob has colour (chroma >= 0.06), else "white" (a blown-out core reads as no state);
 *   - its contrast: the blob's brightness over the box's median (the fog and the body round it), as a ratio;
 *   - its halo: the radius (px and degrees of the lens's vertical field) at which the brightness round the blob falls
 *     back to within 10 % of the way from the median to the blob's mean.
 * It does not grade; it measures. A person still looks at the frame (the blob may not be the lamp: the tool says
 * where it looked, so the look can check it).
 *
 *   node tools/perf/lamp-read.mjs --run <film run dir> [--ids F96,F96-wary,F96-hostile] [--json]
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const RUN = flag('--run');
const IDS = (flag('--ids', 'F96,F96-wary,F96-hostile') || '').split(',').map((s) => s.trim()).filter(Boolean);
if (!RUN) { console.error('usage: node tools/perf/lamp-read.mjs --run <film run dir> [--ids F96,...] [--json]'); process.exit(2); }

const TOKENS = { calm: '#F2EAD3', wary: '#B5E61D', hostile: '#FF2D8C', dark: '#3B3A36' };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** hue (deg) and chroma (0-1) of an sRGB colour */
const hueChroma = ([r, g, b]) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
  if (c < 1e-6) return { h: null, c: 0 };
  let h = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  h *= 60; if (h < 0) h += 360;
  return { h, c };
};
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** the nearest token: by hue among the coloured tokens when the colour has chroma, else white (no state readable) */
function nearest(c) {
  const { h, c: ch } = hueChroma(c);
  if (lum(...c) < 0.12) return { token: 'dark', hueOff: null, chroma: +ch.toFixed(3) };
  if (ch < 0.06 || h == null) return { token: 'white', hueOff: null, chroma: +ch.toFixed(3) };
  let best = null;
  for (const [k, v] of Object.entries(TOKENS)) {
    if (k === 'dark') continue;
    const th = hueChroma(rgb(v)).h, d = hueDist(h, th);
    if (!best || d < best.hueOff) best = { token: k, hueOff: Math.round(d) };
  }
  return { ...best, chroma: +ch.toFixed(3), hue: Math.round(h) };
}

const run = JSON.parse(readFileSync(path.join(RUN, 'run.json'), 'utf8'));
const out = [];
for (const id of IDS) {
  const fr = (run.frames || []).find((f) => f.id === id);
  const file = fr && path.join(RUN, fr.file || `${id}.png`);
  if (!fr || !existsSync(file)) { out.push({ id, error: 'frame not in the run (or its PNG deleted)' }); continue; }
  const mem = fr.subjectCheck?.subjects?.flatMap((s) => s.members || []).find((m) => m.drawnBox || m.box);
  const box0 = mem?.drawnBox || mem?.box;
  if (!box0) { out.push({ id, error: 'no Instrument box in the subject check' }); continue; }
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ch = info.channels;
  const wx = (box0[2] - box0[0]) * 0.15, wy = (box0[3] - box0[1]) * 0.15;
  const x0 = Math.max(0, Math.floor(box0[0] - wx)), y0 = Math.max(0, Math.floor(box0[1] - wy));
  const x1 = Math.min(W - 1, Math.ceil(box0[2] + wx)), y1 = Math.min(H - 1, Math.ceil(box0[3] + wy));
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const px = (x, y) => { const o = (y * W + x) * ch; return [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255]; };
  const Y = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) Y[y * bw + x] = lum(...px(x0 + x, y0 + y));
  const sorted = Float32Array.from(Y).sort();
  const med = sorted[Math.floor(sorted.length * 0.5)], thrY = sorted[Math.floor(sorted.length * 0.995)];
  const Cc = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const c = px(x0 + x, y0 + y); Cc[y * bw + x] = Math.max(...c) - Math.min(...c); }
  // THE LAMP IS A ROUND DISC (wave 2 look fix: at 70515a8c the calm lamp read 1.27x, but the blob it measured was the
  // white tag on the drum's top, a thin bar, not the lamp). Every pixel's distance from the fog round it (the box's
  // median colour) is thresholded at several levels; at each, the blobs (pixels joined 8-ways) that are ROUND (they fill
  // at least 45 % of the circle round their middle, and their long axis is at most 2.2x their short one) and between
  // 12 px and 5 % of the box are the candidates. The lamp is the candidate with the most colour (a lamp's lens is
  // tinted even when calm: bone-gold), the larger one on a tie. The old rule (the largest strong-colour blob, else the
  // largest of the brightest) is kept only as the fallback when no round blob is found, and the output says which.
  // (forest fix round, Dec 7) two higher levels, 0.27 and 0.35: at 3ea0ee5e the calm and hostile lamps (1600 px frames)
  // joined their glow and the drum's rim at every level up to 0.2, so no round blob was the lamp and the tool measured
  // a patch of the Plumb's body (1.14x, "wary"). LAMP_DEBUG=1 prints every round candidate.
  // (the level list below)
  const medC = [0, 1, 2].map((k) => { const a = new Float32Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = px(x0 + x, y0 + y)[k]; a.sort(); return a[Math.floor(a.length / 2)]; });
  const Dd = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const c = px(x0 + x, y0 + y); Dd[y * bw + x] = Math.hypot(c[0] - medC[0], c[1] - medC[1], c[2] - medC[2]); }
  const blobsAt = (V, thr) => {
    const seen = new Uint8Array(bw * bh), out2 = [];
    for (let i = 0; i < V.length; i++) {
      if (seen[i] || V[i] < thr) continue;
      const q = [i], mem2 = []; seen[i] = 1;
      while (q.length) {
        const j = q.pop(); mem2.push(j);
        const jx = j % bw, jy = (j / bw) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = jx + dx, ny = jy + dy; if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
          const k = ny * bw + nx; if (!seen[k] && V[k] >= thr) { seen[k] = 1; q.push(k); }
        }
      }
      out2.push(mem2);
    }
    return out2;
  };
  const shape = (mem2) => {
    let cx = 0, cy = 0, ch2 = 0;
    for (const j of mem2) { cx += j % bw; cy += (j / bw) | 0; ch2 += Cc[j]; }
    cx /= mem2.length; cy /= mem2.length; ch2 /= mem2.length;
    let sxx = 0, syy = 0, sxy = 0, rmax = 0;
    for (const j of mem2) { const dx = (j % bw) - cx, dy = ((j / bw) | 0) - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; rmax = Math.max(rmax, Math.hypot(dx, dy)); }
    sxx /= mem2.length; syy /= mem2.length; sxy /= mem2.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const l1 = tr / 2 + disc, l2 = Math.max(1e-6, tr / 2 - disc);
    return { fill: mem2.length / (Math.PI * (rmax + 0.5) ** 2), elong: Math.sqrt(l1 / l2), chroma: ch2 };
  };
  let best = null, found = null, cand = 0;
  for (const thr of [0.04, 0.06, 0.08, 0.11, 0.15, 0.2, 0.27, 0.35]) {
    for (const b of blobsAt(Dd, thr)) {
      if (b.length < 12 || b.length > bw * bh * 0.05) continue;
      const sh = shape(b);
      if (sh.fill < 0.45 || sh.elong > 2.2) continue;
      cand++; if (process.env.LAMP_DEBUG) { let sx2 = 0, sy2 = 0; for (const j of b) { sx2 += j % bw; sy2 += (j / bw) | 0; } console.error(id, "cand thr", thr, "at", Math.round(x0 + sx2 / b.length), Math.round(y0 + sy2 / b.length), "px", b.length, "fill", sh.fill.toFixed(2), "elong", sh.elong.toFixed(2), "chroma", sh.chroma.toFixed(3)); }
      if (!best || sh.chroma > best.sh.chroma + 0.01 || (Math.abs(sh.chroma - best.sh.chroma) <= 0.01 && b.length > best.b.length)) best = { b, sh, thr };
    }
  }
  if (best) { found = `round disc (${cand} round candidates; picked at colour distance ${best.thr}, fill ${best.sh.fill.toFixed(2)}, long/short ${best.sh.elong.toFixed(2)})`; best = best.b; }
  else {
    const thrC = Math.max(0.15, Float32Array.from(Cc).sort()[Math.floor(Cc.length * 0.995)]);
    const coloured = Cc.some((v) => v >= thrC);
    const V = coloured ? Cc : Y, thr = coloured ? thrC : thrY;
    for (const b of blobsAt(V, thr)) if (!best || b.length > best.length) best = b;
    found = `FALLBACK, no round blob: the largest ${coloured ? 'strong-colour' : 'brightest'} blob`;
  }
  let sx = 0, sy = 0; const mean = [0, 0, 0]; let hot = null, hotY = -1, mY = 0;
  for (const j of best) {
    const x = x0 + (j % bw), y = y0 + ((j / bw) | 0), c = px(x, y);
    sx += x; sy += y; for (let k = 0; k < 3; k++) mean[k] += c[k] / best.length; mY += Y[j] / best.length;
    if (Y[j] > hotY) { hotY = Y[j]; hot = c; }
  }
  const cx = sx / best.length, cy = sy / best.length;
  // the halo: the mean brightness in 1 px rings round the blob's middle, out to where its glow over the box's median
  // is back under 10 % of the glow's peak. The peak is the blob's own brightness over the median, or the brightest ring
  // if a ring is brighter (a lamp dimmer than the fog round it can still sit in a glow; the old test, "within 10 % of
  // the way from the median to the blob", then ran out to the box's edge: 3.1-3.2 deg read on F96 hostile, not valid).
  // When neither the blob nor any ring is brighter than the median there is no glow to measure: halo null, and why.
  const r0 = Math.sqrt(best.length / Math.PI), rMax = Math.max(bw, bh);
  const ring = [];
  for (let r = Math.ceil(r0); r < rMax; r++) {
    let s = 0, n = 0;
    for (let a = 0; a < 64; a++) {
      const x = Math.round(cx + r * Math.cos(a * Math.PI / 32)), y = Math.round(cy + r * Math.sin(a * Math.PI / 32));
      if (x < 0 || y < 0 || x >= W || y >= H) continue; s += lum(...px(x, y)); n++;
    }
    ring.push(n ? s / n : null);
  }
  const peakGlow = Math.max(mY - med, ...ring.filter((v) => v != null).slice(0, Math.max(3, Math.ceil(r0 * 4))).map((v) => v - med));
  let halo = null, haloNote = null;
  if (!(peakGlow > 0.004)) haloNote = 'no glow over the fog round it';
  else for (let k = 0; k < ring.length; k++) {
    if (ring[k] != null && ring[k] - med <= 0.1 * peakGlow) { halo = Math.ceil(r0) + k; break; }
  }
  const fovV = fr.camera?.fov ?? null, degPx = fovV ? fovV / H : null;
  out.push({ id, box: [x0, y0, x1, y1], found, lamp: { at: [Math.round(cx), Math.round(cy)], px: best.length, diameterPx: +(2 * r0).toFixed(1),
    mean: hex(mean), hottest: hex(hot), nearest: nearest(mean), contrast: +(mY / Math.max(med, 1e-3)).toFixed(2) },
    median: +med.toFixed(3),
    halo: halo == null ? (haloNote ? { none: haloNote } : null) : { px: halo, deg: degPx ? +(halo * degPx).toFixed(2) : null, peakGlow: +peakGlow.toFixed(3) } });
}
if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const o of out) {
  if (o.error) { console.log(`${o.id}: ${o.error}`); continue; }
  const L = o.lamp, n = L.nearest;
  console.log(`${o.id}: lamp blob (${o.found}) at (${L.at.join(', ')}), ${L.px} px (about ${L.diameterPx} px across); mean ${L.mean}, hottest ${L.hottest}; reads as ${n.token}${n.hueOff != null ? ` (hue ${n.hue}, ${n.hueOff} deg off the token)` : ''}, chroma ${n.chroma}; ${L.contrast}x the box's median; halo ${o.halo?.none ? o.halo.none : o.halo ? `${o.halo.px} px = ${o.halo.deg} deg` : 'not found'}`);
}
