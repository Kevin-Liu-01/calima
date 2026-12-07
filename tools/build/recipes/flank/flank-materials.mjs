/**
 * THE DROWNED FLANK'S SCANNED MATERIALS, RE-PACKED (Milestone 4 wave 2 look, area D). Reads six CC0 photo-scanned
 * materials from the downloads folder (outside the repository; each has a row in public/LICENSES.json with its page and
 * the SHA-256 of every file read here) and writes the four KTX2 files src/world/flank/materials.js names.
 *
 *   node tools/build/recipes/flank/flank-materials.mjs [--src <downloads dir>] [--ktx <ktx tool>] [--check]
 *
 * Each map is scaled (the wall's rock colours to 1024 x 1024 and their normals to 512 x 512; the bench's to 512 x 512) and packed: colour + height in one file
 * (ETC1S, sRGB colour), normal + roughness in the other (UASTC, linear). The scans' normal maps are OpenGL-style (green
 * up the picture); the picture's up is -v when flipY is false, so green is turned over here and the shader reads +v.
 * --check only prints the SHA-256 of every source file against the licence rows (exit 1 on a missing file).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ktxBin, SETTINGS } from '../../pipeline/ktx2.mjs';
import { STRATA_SCANS, GROUND_SCANS } from '../../../../src/world/flank/materials.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = flag('--src', path.join(os.homedir(), '.calima-r5/downloads'));

const ph = (id) => ({ dir: `ph-${id}`, colour: `${id}_diff_1k.jpg`, normal: `${id}_nor_gl_1k.jpg`, rough: `${id}_rough_1k.jpg`, height: `${id}_disp_1k.jpg` });
/** Every source: its folder under the downloads dir and its four maps. */
export const SOURCES = Object.freeze({
  basalt: ph('dark_rock'), ash: ph('cliff_side'), scoria: ph('red_laterite_soil_stones'), tuff: ph('rock_face_03'),
  grit: ph('rock_ground_02'), scree: ph('gray_rocks'),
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

function encode(bin, pngs, out, srgb, tmp) {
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
      console.log(`${id} ${k}: ${h} ${listed ? 'listed' : 'NOT in LICENSES.json'}`);
      if (!listed) bad++;
    }
  }
  return bad;
}

async function arrayFile(bin, set, tmp) {
  for (const part of ['a', 'n']) {
    const N = part === 'a' ? set.size : set.nSize, layers = [];
    for (const id of set.ids) layers.push({ id, ...(await pack(SOURCES[id], N, N)) });
    const pngs = [];
    for (const L of layers) {
      const p = path.join(tmp, `${L.id}_${part}.png`);
      await sharp(L[part], { raw: { width: N, height: N, channels: 4 } }).png({ compressionLevel: 1 }).toFile(p);
      pngs.push(p);
    }
    encode(bin, pngs, path.join(ROOT, 'public', set.files[part]), part === 'a', tmp);
  }
}

async function main() {
  if (args.includes('--check')) { process.exit(check() ? 1 : 0); }
  const bin = ktxBin(flag('--ktx'));
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'flank-mats-'));
  try {
    await arrayFile(bin, STRATA_SCANS, tmp);
    await arrayFile(bin, GROUND_SCANS, tmp);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
