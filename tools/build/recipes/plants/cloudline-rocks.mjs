/**
 * THE LAUREL FOREST'S ROCKS, RE-PACKED (Milestone 4 wave 2 look, R-M4-22: the forest on CC0 scans). Reads two CC0
 * photo-scanned boulders from the downloads folder (outside the repository; each has a row in public/LICENSES.json with
 * its source page and the SHA-256 of every file read here) and writes what src/world/cloudline/materials.js names (ROCKS, ROCK_FILES):
 *
 *   public/models/cloudline/rocks.bin     both rocks' meshes, cut down for the forest floor (meshoptimizer), as plain
 *                                         arrays: a JSON header, then Float32 positions, normals, uvs and Uint16 indices
 *   public/textures/cloudline/rock_a.ktx2 a two-layer array, one layer a rock: RGB colour (sRGB), A ambient occlusion   ETC1S
 *   public/textures/cloudline/rock_n.ktx2 the same two layers: RG the normal's x and y (+u, +v; z rebuilt), B roughness  UASTC
 *
 * The scans (Poly Haven, both "Photography" credited on the asset's own page, so photo-scanned; both CC0):
 *   boulder-a  "Namaqualand Boulder 05" (a low, wide boulder, 1.36 x 0.75 x 0.54 m), 1k glTF
 *   boulder-b  "Namaqualand Boulder 06" (a taller, upright boulder, 0.68 x 1.21 x 0.65 m), 1k glTF
 * Each is cut to two levels of detail (ROCKS[i].lods triangles: near and far; the scans hold 117-205 k), stood with its
 * lowest point at y = 0 and its footprint's middle at x = z = 0, in metres (both levels share that frame). The scans' warm desert colour is left as it is here; the page grades it
 * toward the cold grey of wet basalt (dressing.js ROCK_LOOK), so the recipe keeps every bit of the scan's detail.
 *
 *   node tools/build/recipes/plants/cloudline-rocks.mjs [--src <downloads dir>] [--ktx <ktx tool>] [--check]
 *
 * --check only prints the SHA-256 of every source file against the licence rows (exit 1 on a mismatch or a missing file).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { ktxBin } from '../../pipeline/ktx2.mjs';
import { encode } from './cloudline-materials.mjs';
import { ROCKS, ROCK_FILES } from '../../../../src/world/cloudline/materials.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = flag('--src', path.join(os.homedir(), '.calima-r5/downloads'));

/** Every source: its folder under the downloads dir, its glTF and its three maps. */
export const ROCK_SOURCES = Object.freeze({
  'boulder-a': { dir: 'ph-namaqualand_boulder_05', gltf: 'namaqualand_boulder_05_1k.gltf', bin: 'namaqualand_boulder_05.bin',
    colour: 'textures/namaqualand_boulder_05_diff_1k.jpg', normal: 'textures/namaqualand_boulder_05_nor_gl_1k.jpg', arm: 'textures/namaqualand_boulder_05_arm_1k.jpg' },
  'boulder-b': { dir: 'ph-namaqualand_boulder_06', gltf: 'namaqualand_boulder_06_1k.gltf', bin: 'namaqualand_boulder_06.bin',
    colour: 'textures/namaqualand_boulder_06_diff_1k.jpg', normal: 'textures/namaqualand_boulder_06_nor_gl_1k.jpg', arm: 'textures/namaqualand_boulder_06_arm_1k.jpg' },
});
const TEX = 512;

/** Read one accessor of a glTF (only the plain, non-sparse float and unsigned int kinds the scans use). */
function accessor(gl, bin, i) {
  const a = gl.accessors[i], v = gl.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const off = (v.byteOffset || 0) + (a.byteOffset || 0);
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
  if (!T) throw new Error(`accessor ${i}: component type ${a.componentType} not read here`);
  if (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error(`accessor ${i}: interleaved data not read here`);
  return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT));
}

/** One scan as a cut-down mesh, its base at y = 0 and its footprint's middle at the origin. */
async function cutMesh(src, tris, frame = null, maxErr = 0.05) {
  const dir = path.join(SRC, src.dir);
  const gl = JSON.parse(readFileSync(path.join(dir, src.gltf), 'utf8'));
  const bin = readFileSync(path.join(dir, src.bin));
  const prim = gl.meshes[0].primitives[0];
  const pos = accessor(gl, bin, prim.attributes.POSITION), nrm = accessor(gl, bin, prim.attributes.NORMAL), uv = accessor(gl, bin, prim.attributes.TEXCOORD_0);
  const idx0 = Uint32Array.from(accessor(gl, bin, prim.indices));
  await MeshoptSimplifier.ready;
  // weld the scan's seams for the cut (vertices at one place are one vertex to the simplifier), keep its uv seams
  const attrs = new Float32Array((pos.length / 3) * 5);
  for (let i = 0; i < pos.length / 3; i++) { attrs[i * 5] = nrm[i * 3]; attrs[i * 5 + 1] = nrm[i * 3 + 1]; attrs[i * 5 + 2] = nrm[i * 3 + 2]; attrs[i * 5 + 3] = uv[i * 2]; attrs[i * 5 + 4] = uv[i * 2 + 1]; }
  const [cut, err] = MeshoptSimplifier.simplifyWithAttributes(idx0, pos, 3, attrs, 5, [0.3, 0.3, 0.3, 1, 1], null, tris * 3, maxErr, ['LockBorder']);
  // keep only the vertices the cut uses
  const map = new Map(), P = [], N = [], U = [], I = new Uint16Array(cut.length);
  for (let k = 0; k < cut.length; k++) {
    const v = cut[k];
    let j = map.get(v);
    if (j === undefined) {
      j = map.size; map.set(v, j);
      P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]); U.push(uv[v * 2], uv[v * 2 + 1]);
    }
    I[k] = j;
  }
  if (map.size > 65535) throw new Error('too many vertices for Uint16 indices');
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const mid = frame || [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] -= mid[k];
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return { position: Float32Array.from(P), normal: Float32Array.from(N), uv: Float32Array.from(U), index: I, tris: I.length / 3,
    size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]].map((x) => +x.toFixed(3)), error: +err.toFixed(4), scanTris: idx0.length / 3, frame: mid };
}

/** The meshes as one file: a 4-byte header length, the JSON header (padded to 4 bytes), then each rock's arrays. */
function packMeshes(meshes) {
  const parts = [], head = { rocks: [] };
  let off = 0;
  const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const at = off; parts.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } return at; };
  for (const [id, lods] of meshes) {
    head.rocks.push({ id, size: lods[0].size, lods: lods.map((m) => ({ verts: m.position.length / 3, tris: m.tris,
      position: put(m.position), normal: put(m.normal), uv: put(m.uv), index: put(m.index) })) });
  }
  let json = Buffer.from(JSON.stringify(head));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const len = Buffer.alloc(4); len.writeUInt32LE(json.length, 0);
  return Buffer.concat([len, json, ...parts]);
}

/** One rock's two RGBA layers: colour + AO, and normal (green turned over: +v) + roughness. */
async function packMaps(src) {
  const dir = path.join(SRC, src.dir);
  const rd = async (f, ch) => (await sharp(path.join(dir, f)).resize(TEX, TEX, { kernel: 'lanczos3' }).removeAlpha().toColourspace(ch === 1 ? 'b-w' : 'srgb').raw().toBuffer());
  const col = await rd(src.colour, 3), nor = await rd(src.normal, 3), arm = await rd(src.arm, 3);
  const a = Buffer.alloc(TEX * TEX * 4), n = Buffer.alloc(TEX * TEX * 4);
  for (let i = 0; i < TEX * TEX; i++) {
    a[i * 4] = col[i * 3]; a[i * 4 + 1] = col[i * 3 + 1]; a[i * 4 + 2] = col[i * 3 + 2]; a[i * 4 + 3] = arm[i * 3];   // ARM: R = AO
    // glTF uvs put v = 0 at the image's TOP; the page reads with flipY false (row 0 is v 0), so rows match as they are,
    // and the picture's up is -v: the OpenGL normal's green is turned over so the shader reads +v
    n[i * 4] = nor[i * 3]; n[i * 4 + 1] = 255 - nor[i * 3 + 1]; n[i * 4 + 2] = arm[i * 3 + 1]; n[i * 4 + 3] = 255;   // ARM: G = roughness
  }
  return { a, n };
}

function check() {
  const rows = JSON.parse(readFileSync(path.join(ROOT, 'public/LICENSES.json'), 'utf8')).rows;
  let bad = 0;
  for (const [id, s] of Object.entries(ROCK_SOURCES)) {
    for (const k of ['gltf', 'bin', 'colour', 'normal', 'arm']) {
      const p = path.join(SRC, s.dir, s[k]);
      if (!existsSync(p)) { console.log(`${id} ${k}: missing ${p}`); bad++; continue; }
      const h = createHash('sha256').update(readFileSync(p)).digest('hex');
      const listed = rows.some((r) => JSON.stringify(r).includes(h));
      if (!listed) bad++;
      console.log(`${id} ${k}: ${h} ${listed ? 'listed' : 'NOT in LICENSES.json'}`);
    }
  }
  return bad;
}

async function main() {
  if (args.includes('--check')) process.exit(check() ? 1 : 0);
  const bin = ktxBin(flag('--ktx'));
  const meshes = [];
  for (const r of ROCKS) {
    const lods = [];
    for (const t of r.lods) {
      const m = await cutMesh(ROCK_SOURCES[r.id], t, lods[0]?.frame, lods.length ? 0.25 : 0.05);
      console.log(`${r.id}: ${m.scanTris} -> ${m.tris} triangles (error ${m.error}), ${m.position.length / 3} vertices, ${m.size.join(' x ')} m`);
      lods.push(m);
    }
    meshes.push([r.id, lods]);
  }
  const out = path.join(ROOT, 'public', ROCK_FILES.mesh);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, packMeshes(meshes));
  console.log(`${path.relative(ROOT, out)}: ${readFileSync(out).length} B`);
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'cloudline-rocks-'));
  try {
    const layers = [];
    for (const r of ROCKS) layers.push({ id: r.id, ...(await packMaps(ROCK_SOURCES[r.id])) });
    for (const part of ['a', 'n']) {
      const pngs = [];
      for (const L of layers) {
        const p = path.join(tmp, `${L.id}_${part}.png`);
        await sharp(L[part], { raw: { width: TEX, height: TEX, channels: 4 } }).png({ compressionLevel: 1 }).toFile(p);
        pngs.push(p);
      }
      encode(bin, pngs, path.join(ROOT, 'public', ROCK_FILES[part]), part === 'a', tmp);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
