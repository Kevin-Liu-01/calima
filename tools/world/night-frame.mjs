#!/usr/bin/env node
/**
 * MILESTONE 4, AREA H: THE NIGHT FRAME'S NUMBERS (M4-BRIEFS §11 WN6), read off a filmed PNG. Browser-free.
 *
 *   node tools/world/night-frame.mjs <run dir>/F97.png [--sky-rows 0.33] [--json]
 *
 * ONE luminance measure for WN6 (the eye judge found two: film.mjs's run.json linearises the frame's mean sRGB channel
 * values, 5.1 % on F07 at 36177e0c, while the decoded PNG's per-pixel mean was 7.20 %). This tool is the one WN6 reads:
 * every pixel's sRGB channels linearised, Rec. 709 luminance per pixel, then the mean (the light the frame actually
 * holds; the run.json figure under-reads it by Jensen's inequality and is not used for WN6).
 *
 *   mean       per-pixel linear luminance mean, %; WN6 bar 4-9 %
 *   lamp       the brightest pixel below the sky band (a lamp's glass or a lit doorway), linear luminance 0-1
 *   sky        the brightest pixel in the sky band (the top `--sky-rows` of the frame, default a third), with every
 *              column that holds a pixel warmer and brighter than the sky's own colours masked (a lamp drawn high)
 *   lit        warm lit blobs below the sky band: 4-connected regions of pixels with luminance >= 0.25 and red > blue
 *              x 1.4 (firelight, lamps), at least 6 px each; WN6 reads ">= 8 lit doors or windows" off this count and
 *              the eye
 *
 * Exits 1 when the mean is outside 4-9 % or a sky pixel outshines the brightest lamp.
 */
import sharp from 'sharp';
import { pathToFileURL } from 'node:url';

const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const LUT = Float64Array.from({ length: 256 }, (_, i) => lin(i));

export async function nightFrame(file, { skyRows = 1 / 3 } = {}) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, n = W * H, ch = info.channels;
  const Y = new Float32Array(n), warm = new Uint8Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const r = LUT[data[i * ch]], g = LUT[data[i * ch + 1]], b = LUT[data[i * ch + 2]];
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    Y[i] = y; sum += y;
    warm[i] = y >= 0.25 && r > b * 1.4 ? 1 : 0;
  }
  const skyH = Math.round(H * skyRows);
  // columns with a warm lit pixel in the sky band hold a lamp drawn high: masked from the sky's own maximum
  const lampCol = new Uint8Array(W);
  for (let y = 0; y < skyH; y++) for (let x = 0; x < W; x++) if (warm[y * W + x]) for (let k = -12; k <= 12; k++) if (x + k >= 0 && x + k < W) lampCol[x + k] = 1;
  let sky = 0, lamp = 0, lampAt = null, skyAt = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = Y[y * W + x];
    if (y < skyH && !lampCol[x]) { if (v > sky) { sky = v; skyAt = [x, y]; } } else if (v > lamp) { lamp = v; lampAt = [x, y]; }
  }
  // warm lit blobs below the sky band
  const seen = new Uint8Array(n), blobs = [];
  for (let s = skyH * W; s < n; s++) {
    if (!warm[s] || seen[s]) continue;
    const st = [s]; seen[s] = 1; let px = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i / W) | 0; px++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= skyH * W && j < n && !seen[j] && warm[j] && Math.abs((j % W) - x) <= 1) { seen[j] = 1; st.push(j); }
    }
    if (px >= 6) blobs.push({ px, box: [x0, y0, x1, y1] });
  }
  const mean = (sum / n) * 100;
  return {
    file, W, H, mean: +mean.toFixed(2), lamp: +lamp.toFixed(3), lampAt, sky: +sky.toFixed(3), skyAt, lit: blobs.length,
    blobs: blobs.sort((a, b) => b.px - a.px).slice(0, 40),
    pass: { mean: mean >= 4 && mean <= 9, sky: sky < lamp },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), f = a.find((x) => !x.startsWith('--'));
  if (!f) { console.error('usage: node tools/world/night-frame.mjs <frame.png> [--sky-rows 0.33] [--json]'); process.exit(2); }
  const i = a.indexOf('--sky-rows');
  const R = await nightFrame(f, { skyRows: i >= 0 ? +a[i + 1] : 1 / 3 });
  if (a.includes('--json')) console.log(JSON.stringify(R, null, 1));
  else {
    console.log(`${R.pass.mean ? 'PASS' : 'FAIL'}  WN6 mean linear luminance (per pixel)  ${R.mean} %  (bar 4-9 %)`);
    console.log(`${R.pass.sky ? 'PASS' : 'FAIL'}  WN6 no sky pixel brighter than the brightest lamp  sky ${R.sky} at ${R.skyAt}  lamp ${R.lamp} at ${R.lampAt}`);
    console.log(`      warm lit blobs below the sky band (>= 6 px): ${R.lit}`);
  }
  if (!R.pass.mean || !R.pass.sky) process.exitCode = 1;
}
