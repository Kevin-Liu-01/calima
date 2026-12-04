/**
 * M3.11 (area F, EF8): THE LAUREL IMPOSTOR RECIPE. Bakes the test laurel's atlases in Node with the same modules the
 * page's worker runs (src/world/impostors/: laurel.js, bake.js, bc.js), and writes them as PNG sheets and BC3 blocks
 * to a folder OUTSIDE the repo, with a JSON of the numbers. Nothing ships: the test slope bakes at load, and the
 * Cloudline (M4.1) decides whether its trees bake at load or ship a KTX2 atlas (tools/build/pipeline/ktx2.mjs).
 *
 *   node tools/build/recipes/impostors/laurel.mjs --out <dir> [--seed 7] [--n 12] [--frame 128] [--ss 4]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { laurelGeometry } from '../../../../src/world/impostors/laurel.js';
import { bakeImpostor, toRGBA8 } from '../../../../src/world/impostors/bake.js';
import { encodeBC3 } from '../../../../src/world/impostors/bc.js';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = flag('--out', null);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
if (!OUT) { console.error('laurel: --out <dir outside the repo> is required'); process.exit(2); }
if (path.resolve(OUT).startsWith(REPO + path.sep)) { console.error('laurel: --out must be outside the repo'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const seed = Number(flag('--seed', 7)), n = Number(flag('--n', 12)), frame = Number(flag('--frame', 128)), ss = Number(flag('--ss', 4));

const geo = laurelGeometry({ seed });
const b = bakeImpostor(geo, { n, frame, ss });
const t0 = Date.now();
const out = { seed, n, frame, ss, tris: geo.tris, lobes: geo.lobes, leaves: geo.leaves, heightM: geo.height, radiusM: b.radius, bakeMs: b.ms, levels: {}, bytes: {} };
for (const kind of ['albedo', 'normal']) {
  const L8 = toRGBA8(b[kind], kind);
  let bc = 0;
  L8.forEach((l, i) => { const blocks = encodeBC3(l.data, l.width, l.height); bc += blocks.length; if (i === 0) writeFileSync(path.join(OUT, `laurel_${kind}.bc3`), blocks); });
  out.levels[kind] = L8.map((l) => l.width);
  out.bytes[kind] = bc;
  // row 0 is the bottom of a frame: flip so the sheet reads upright
  await sharp(Buffer.from(L8[0].data), { raw: { width: L8[0].width, height: L8[0].height, channels: 4 } }).flip().png().toFile(path.join(OUT, `laurel_${kind}.png`));
}
out.encodeMs = Date.now() - t0;
out.bytes.total = out.bytes.albedo + out.bytes.normal;
writeFileSync(path.join(OUT, 'laurel.json'), JSON.stringify(out, null, 1));
console.log(`laurel impostor: ${geo.tris} triangles, ${n} x ${n} views, bake ${b.ms} ms, BC3 ${(out.bytes.total / 1e6).toFixed(3)} MB with mips -> ${OUT}`);
