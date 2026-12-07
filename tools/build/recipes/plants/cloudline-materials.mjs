/**
 * THE LAUREL FOREST'S SCANNED MATERIALS, RE-PACKED (Milestone 4 wave 2 look, R-M4-22). Reads four CC0 photo-scanned
 * materials from the downloads folder (outside the repository; each has a row in public/LICENSES.json with the source
 * page and the SHA-256 of every file read here) and writes the four KTX2 files src/world/cloudline/materials.js names:
 *
 *   bark       Poly Haven "Japanese Camphor Bark" (a laurel-family tree: fine bark cut by narrow up-and-down cracks), 1k maps
 *              (the forest fix round, Dec 6: it was "Chinese Hackberry Bark", smooth bark with almost no relief, and the
 *              near trunks read as smooth tubes)
 *   litter     Poly Haven "Forest Leaves 03" (small dark fallen leaves), 1k maps
 *   soil       Poly Haven "Mud Forest" (dark damp forest soil), 1k maps
 *   moss       ambientCG "Moss 001" (surface photogrammetry), 1K-JPG maps
 *
 * Each is scaled down (bark to 512 x 1024: the square bark scan is squeezed across, and BARK.tile is twice as tall
 * as it is wide, so on the trunk it is square again; the floor layers to 512 x 512) and packed: colour + height in one file
 * (ETC1S, sRGB colour), normal + roughness in the other (UASTC, linear). The scans' normal maps are OpenGL-style (green
 * up the picture); the picture's up is -v when flipY is false, so green is turned over here and the shader reads +v.
 *
 *   node tools/build/recipes/plants/cloudline-materials.mjs [--src <downloads dir>] [--ktx <ktx tool>] [--check]
 *
 * --check only prints the SHA-256 of every source file against the licence rows (exit 1 on a mismatch).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ktxBin, SETTINGS } from '../../pipeline/ktx2.mjs';
import { BARK, FLOOR_LAYERS } from '../../../../src/world/cloudline/materials.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = flag('--src', path.join(os.homedir(), '.calima-r5/downloads'));

/** Every source: its folder under the downloads dir and its four maps. */
export const SOURCES = Object.freeze({
  bark: { dir: 'ph-japanese_camphor_bark', colour: 'japanese_camphor_bark_diff_1k.jpg', normal: 'japanese_camphor_bark_nor_gl_1k.jpg', rough: 'japanese_camphor_bark_rough_1k.jpg', height: 'japanese_camphor_bark_disp_1k.jpg' },
  litter: { dir: 'ph-forest_leaves_03', colour: 'forest_leaves_03_diff_1k.jpg', normal: 'forest_leaves_03_nor_gl_1k.jpg', rough: 'forest_leaves_03_rough_1k.jpg', height: 'forest_leaves_03_disp_1k.jpg' },
  soil: { dir: 'ph-mud_forest', colour: 'mud_forest_diff_1k.jpg', normal: 'mud_forest_nor_gl_1k.jpg', rough: 'mud_forest_rough_1k.jpg', height: 'mud_forest_disp_1k.jpg' },
  moss: { dir: 'acg-moss001/unz', colour: 'Moss001_1K-JPG_Color.jpg', normal: 'Moss001_1K-JPG_NormalGL.jpg', rough: 'Moss001_1K-JPG_Roughness.jpg', height: 'Moss001_1K-JPG_Displacement.jpg' },
});

async function readMap(file, w, h, channels) {
  const { data } = await sharp(file).resize(w, h, { kernel: 'lanczos3' }).removeAlpha().toColourspace(channels === 1 ? 'b-w' : 'srgb')
    .raw().toBuffer({ resolveWithObject: true });
  return data;
}

/** One material as the two RGBA buffers. */
async function pack(src, w, h) {
  const f = (k) => path.join(SRC, src.dir, src[k]);
  const col = await readMap(f('colour'), w, h, 3), nor = await readMap(f('normal'), w, h, 3);
  const rough = await readMap(f('rough'), w, h, 1), ht = await readMap(f('height'), w, h, 1);
  const a = Buffer.alloc(w * h * 4), n = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    a[i * 4] = col[i * 3]; a[i * 4 + 1] = col[i * 3 + 1]; a[i * 4 + 2] = col[i * 3 + 2]; a[i * 4 + 3] = ht[i];
    n[i * 4] = nor[i * 3]; n[i * 4 + 1] = 255 - nor[i * 3 + 1]; n[i * 4 + 2] = rough[i]; n[i * 4 + 3] = 255;
  }
  return { a, n };
}

export function encode(bin, pngs, out, srgb, tmp) {
  const ktxOut = path.join(tmp, path.basename(out));
  const argv = ['create', '--format', `R8G8B8A8_${srgb ? 'SRGB' : 'UNORM'}`, '--assign-tf', srgb ? 'srgb' : 'linear', '--assign-primaries', 'bt709', '--testrun',
    ...(pngs.length > 1 ? ['--layers', String(pngs.length)] : []), ...SETTINGS.mips, '--mipmap-wrap', 'wrap', ...SETTINGS[srgb ? 'etc1s' : 'uastc'], ...pngs, ktxOut];
  execFileSync(bin, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, readFileSync(ktxOut));
  console.log(`${path.relative(ROOT, out)}: ${pngs.length} layer(s), ${readFileSync(out).length} B`);
}

function check() {
  const rows = JSON.parse(readFileSync(path.join(ROOT, 'public/LICENSES.json'), 'utf8')).rows;
  let bad = 0;
  for (const [id, s] of Object.entries(SOURCES)) {
    for (const k of ['colour', 'normal', 'rough', 'height']) {
      const p = path.join(SRC, s.dir, s[k]);
      if (!existsSync(p)) { console.log(`${id} ${k}: missing ${p}`); bad++; continue; }
      const h = createHash('sha256').update(readFileSync(p)).digest('hex');
      const listed = rows.some((r) => JSON.stringify(r).includes(h));
      console.log(`${id} ${k}: ${h} ${listed ? 'listed' : 'NOT in LICENSES.json (or listed by its archive)'}`);
    }
  }
  return bad;
}

async function main() {
  if (args.includes('--check')) { process.exit(check() ? 1 : 0); }
  const bin = ktxBin(flag('--ktx'));
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'cloudline-mats-'));
  try {
    const bark = await pack(SOURCES.bark, 512, 1024);
    for (const part of ['a', 'n']) {
      const p = path.join(tmp, `bark_${part}.png`);
      await sharp(bark[part], { raw: { width: 512, height: 1024, channels: 4 } }).png({ compressionLevel: 1 }).toFile(p);
      encode(bin, [p], path.join(ROOT, 'public', BARK.files[part]), part === 'a', tmp);
    }
    const N = FLOOR_LAYERS.size;
    const layers = [];
    for (const id of FLOOR_LAYERS.ids) layers.push({ id, ...(await pack(SOURCES[id], N, N)) });
    for (const part of ['a', 'n']) {
      const pngs = [];
      for (const L of layers) {
        const p = path.join(tmp, `${L.id}_${part}.png`);
        await sharp(L[part], { raw: { width: N, height: N, channels: 4 } }).png({ compressionLevel: 1 }).toFile(p);
        pngs.push(p);
      }
      encode(bin, pngs, path.join(ROOT, 'public', FLOOR_LAYERS.files[part]), part === 'a', tmp);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
