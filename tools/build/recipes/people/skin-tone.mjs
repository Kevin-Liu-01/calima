/**
 * CALIMA — the people's skin tone against Brea's, measured (people; M4 wave 23). Read only: grades nothing, writes nothing
 * into the repo.
 *
 *   node tools/build/recipes/people/skin-tone.mjs --sheet <a.glb> [<b.glb> ...]   the shipped skin sheet's face (KTX2 transcoded)
 *   node tools/build/recipes/people/skin-tone.mjs --frames <runDir> [<runDir> ...] the filmed faces at their lenses
 *
 * Both print the face skin's mean hue (deg), HSV saturation and value, the mean luminance (Rec. 709 on the sRGB values) and
 * the lit skin's value (the 90th percentile of V), over the pixels that are skin: hue -15..45 deg, saturation >= 0.28, value
 * 0.12..0.98 (that leaves out grey hair and beard, the white face paint, the eyes' whites and dark pupils, the wrap and the
 * sky). --sheet reads the face island of the sheet (texels 150..640 x 120..500 of 1024, the same place on every people's
 * sheet: the kit's UV layout). --frames reads a box round the face at each face lens (the lenses are fixed cameras; boxes in
 * 1600 x 900 frame pixels, drawn round the face only, clear of Brea's lance and bow).
 */
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ktxBin, readGlb } from '../../pipeline/ktx2.mjs';

/** frame id -> [x0, y0, x1, y1] round the face (frame pixels at 1600 x 900) */
export const FACE_BOX = {
  'F77-face': [680, 430, 890, 595],
  'F77-breaface': [530, 520, 720, 700],
  'F20-face': [655, 450, 840, 665],
  'F20-breaface': [725, 380, 925, 560],
  // (M4 w23 fix round) the sun lenses (stagings/people.mjs sunLens: the face lens itself with the face's own shadow off),
  // so the person and Brea are read with the sun on both faces: the same boxes as their face lenses
  'F77-facesun': [680, 430, 890, 595],
  'F77-breafacesun': [530, 520, 720, 700],
  'F20-facesun': [655, 450, 840, 665],
  // (M4 side run, the people's eyes) the eye lenses at 1 m (stagings/people.mjs eyeLens: the face lenses' own cameras, the head
  // on the mark, at golden hour and noon) and Brea at Ansel's in the same light
  'F20-eyegold': [655, 450, 840, 665], 'F20-eyenoon': [655, 450, 840, 665],
  'F77-eyegold': [680, 430, 890, 595], 'F77-eyenoon': [680, 430, 890, 595],
  'F21-healergold': [655, 450, 840, 665], 'F21-healernoon': [655, 450, 840, 665],
  'F21-tradergold': [655, 450, 840, 665], 'F21-tradernoon': [655, 450, 840, 665],
  'F20-breaeyegold': [725, 380, 925, 560], 'F20-breaeyenoon': [725, 380, 925, 560],
};
const SHEET_BOX = [150, 120, 640, 500];

/** Stats over the skin pixels of an RGB(A) buffer's box. */
export function skinStats(data, width, channels, box) {
  const [x0, y0, x1, y1] = box;
  let n = 0, sh = 0, ss = 0, sv = 0, sl = 0, sr = 0, sg = 0, sb = 0;
  const vs = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * width + x) * channels, r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (mx <= 0.12 || mx >= 0.98) continue;
    const s = d / mx;
    if (s < 0.28) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h > 180) h -= 360;
    if (h < -15 || h > 45) continue;
    n++; sh += h; ss += s; sv += mx; sl += 0.2126 * r + 0.7152 * g + 0.0722 * b; sr += r; sg += g; sb += b; vs.push(mx);
  }
  if (!n) return { n: 0 };
  vs.sort((a, c) => a - c);
  const f = (v, k = 3) => +v.toFixed(k);
  return { n, hue: f(sh / n, 1), sat: f(ss / n), V: f(sv / n), lum: f(sl / n), V90: f(vs[Math.floor(vs.length * 0.9)]), rgb: [sr, sg, sb].map((v) => Math.round(v / n * 255)) };
}

/** The skin sheet's base colour (KTX2, transcoded to RGBA8 by the build's own ktx tool) as raw pixels. */
async function sheetPixels(glb) {
  const { json, bin } = readGlb(readFileSync(glb));
  const m = json.materials.find((q) => /Skin/.test(q.name));
  const t = json.textures[m.pbrMetallicRoughness.baseColorTexture.index];
  const im = json.images[t.source ?? t.extensions?.KHR_texture_basisu?.source];
  const bv = json.bufferViews[im.bufferView];
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'calima-skin-tone-'));
  try {
    const k = path.join(tmp, 'base.ktx2'), p = path.join(tmp, 'base.png');
    writeFileSync(k, bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
    const info = execFileSync(ktxBin(), ['info', k], { encoding: 'utf8' });
    // a supercompressed raw RGBA8 sheet (Brea's) is extracted as it is; a Basis one is transcoded
    const raw = /vkFormat: VK_FORMAT_R8G8B8A8/.test(info);
    execFileSync(ktxBin(), ['extract', ...(raw ? [] : ['--transcode', 'rgba8']), k, p]);
    const { data, info: inf } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: inf.width, channels: inf.channels };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const mode = args[0];
  if (mode === '--sheet') {
    for (const f of args.slice(1)) {
      const { data, width, channels } = await sheetPixels(f);
      console.log(JSON.stringify({ sheet: path.basename(f), ...skinStats(data, width, channels, SHEET_BOX) }));
    }
  } else if (mode === '--frames') {
    for (const dir of args.slice(1)) {
      for (const [id, box] of Object.entries(FACE_BOX)) {
        const p = path.join(dir, `${id}.png`);
        if (!existsSync(p)) continue;
        const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const sx = info.width / 1600, sy = info.height / 900;
        const b = [Math.round(box[0] * sx), Math.round(box[1] * sy), Math.round(box[2] * sx), Math.round(box[3] * sy)];
        console.log(JSON.stringify({ run: path.basename(dir), frame: id, ...skinStats(data, info.width, info.channels, b) }));
      }
    }
  } else {
    console.error('usage: skin-tone.mjs --sheet <glb...> | --frames <runDir...>');
    process.exit(2);
  }
}
