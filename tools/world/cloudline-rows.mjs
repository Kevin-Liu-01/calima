/**
 * THE CLOUDLINE'S NODE ROWS (Milestone 4, area A; M4-BRIEFS §4). Browser-free: reads the forest data, the finished
 * plants and the shipped files, and prints one line a row with its number and its bar.
 *
 *   node tools/world/cloudline-rows.mjs [--json]
 *
 *   CL1   trees only between 60 and 215 m; the share of the band's ground under a crown from above (>= 70 %); no trunk
 *         on a landing field, a path or a hut ring; F69's lens (the Node model of its canopy subject): canopy on
 *         >= 70 % of the slope's pixels and the forest >= 30 % of the frame
 *   CL2   laurel <= 12,000 triangles at LOD0, tree heather <= 6,000, fern instanced (one shape, drawn instanced by
 *         patch.js); moss on north-facing bark >= 3x the moss of south-facing bark (laurel.js mossAt)
 *   CL11  the Cloudline's shipped files (materials.js CLOUDLINE_FILES): <= 20 MB on disk; 0 of them in the first load
 *         (Tier 0's ledger reads that line; here only the bytes)
 *   look  the far floor's triangles (floor.js buildFarFloor) and the crown tint's range (patch.js CROWN_TINT)
 *
 * Exit 0 when every row passes, 1 otherwise.
 */
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOREST, FOREST_BAND, isCloudline } from '../../src/world/cloudline/forest.js';
import { laurelGeometry, mossAt, LAUREL_BUDGET } from '../../src/world/cloudline/laurel.js';
import { heatherGeometry, fernGeometry } from '../../src/world/cloudline/understory.js';
import { CLOUDLINE_FILES } from '../../src/world/cloudline/materials.js';
import { buildFarFloor } from '../../src/world/cloudline/floor.js';
import { CROWN_TINT } from '../../src/world/cloudline/patch.js';
import { heightAt } from '../../src/world/island/recipe.js';
import { HUTS, PATHS, LANDING_FIELDS } from '../../src/world/blockout/places.js';
import { canopyShareModel, slopeTest } from '../../src/world/blockout/canopy.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rows = [];
const row = (id, name, pass, value, bar) => rows.push({ id, name, pass: !!pass, value, bar });

/* ---- CL1 ---- */
const T = FOREST.trees;
const outBand = T.filter((t) => t.y < FOREST_BAND.min || t.y > FOREST_BAND.max).length;
row('CL1', 'trees only between 60 and 215 m', outBand === 0, `${outBand} of ${T.length} outside`, '0');
let under = 0, band = 0;
const crowns = T.filter((t) => t.species !== 'fern');
for (let x = -100; x <= 330; x += 2) for (let z = -370; z <= -125; z += 2) {
  const g = heightAt(x, z);
  if (g < FOREST_BAND.min || g > FOREST_BAND.max || !isCloudline(x, z)) continue;
  band++;
  for (const t of crowns) if ((t.x - x) ** 2 + (t.z - z) ** 2 <= t.crownR * t.crownR) { under++; break; }
}
row('CL1', 'the band under a crown, from above (2 m grid)', under / band >= 0.7, `${(100 * under / band).toFixed(1)} % of ${band} points`, '>= 70 %');
const segD = (px, pz, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  const k = L2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / L2)) : 0;
  return Math.hypot(a.x + dx * k - px, a.z + dz * k - pz);
};
let onPlace = 0;
for (const t of T) {
  if (HUTS.some((h) => Math.hypot(t.x - h.x, t.z - h.z) < h.r + 1)) onPlace++;
  else if (LANDING_FIELDS.some((f) => Math.hypot(t.x - f.x, t.z - f.z) < f.r)) onPlace++;
  // a path's line (places.js PATHS: [x, z] points) and 1.5 m either side of it
  else if (PATHS.some((p) => { const q = p.pts.map(([x, z]) => ({ x, z })); for (let i = 1; i < q.length; i++) if (segD(t.x, t.z, q[i - 1], q[i]) < 1.5) return true; return false; })) onPlace++;
}
row('CL1', 'trunks on a landing field, a path or a hut ring', onPlace === 0, `${onPlace}`, '0');
// F69's lens (frozen at the blockout): (326, -134), eye 1.7 m, bearing 305, pitch +26, fov 40, 1600 x 900
{
  const x = 326, z = -134, y = heightAt(x, z) + 1.7, b = (305 * Math.PI) / 180, p = (26 * Math.PI) / 180;
  const fwd = [Math.sin(b) * Math.cos(p), Math.sin(p), -Math.cos(b) * Math.cos(p)];
  const right = [Math.cos(b), 0, Math.sin(b)];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const tanY = Math.tan((20 * Math.PI) / 180), L = { pos: [x, y, z], fwd, right, up, tanY, tanX: tanY * 16 / 9 };
  const m = canopyShareModel(L, heightAt, crowns, slopeTest(FOREST_BAND, isCloudline));
  row('CL1', "F69's lens, Node model: canopy share of the slope's pixels", m.share >= 0.7, `${(100 * m.share).toFixed(1)} %`, '>= 70 %');
  row('CL1', "F69's lens, Node model: the forest's share of the frame", m.frame >= 0.3, `${(100 * m.frame).toFixed(1)} %`, '>= 30 %');
}

/* ---- CL2 ---- */
const lg = laurelGeometry({ seed: 11 });
row('CL2', 'laurel triangles at LOD0', lg.tris <= LAUREL_BUDGET.triangles, `${lg.tris}`, `<= ${LAUREL_BUDGET.triangles}`);
const hg = heatherGeometry({ seed: 9, height: 7.5 });
row('CL2', 'tree heather triangles at LOD0', hg.tris <= 6000, `${hg.tris}`, '<= 6000');
const fg = fernGeometry({ seed: 3 });
row('CL2', 'fern: one shape, drawn instanced', fg.tris > 0, `${fg.tris} triangles a fern`, 'instanced');
let north = 0, south = 0;
for (let i = 0; i < 4000; i++) {
  const wx = (i % 63) * 0.37, wy = 1 + ((i * 7) % 41) * 0.15, wz = Math.floor(i / 63) * 0.29;
  const a = (i * 2.399963) % (2 * Math.PI), ny = 0.1 * Math.sin(i);
  north += mossAt(Math.sin(a) * 0.2, ny, -0.98, wx, wy, wz, wy);
  south += mossAt(Math.sin(a) * 0.2, ny, 0.98, wx, wy, wz, wy);
}
row('CL2', 'moss on north-facing bark against south-facing', north >= 3 * south, `${(north / Math.max(1e-6, south)).toFixed(2)}x`, '>= 3x');

/* ---- CL11 ---- */
let bytes = 0;
const missing = [];
for (const f of CLOUDLINE_FILES) { try { bytes += statSync(path.join(ROOT, 'public', f)).size; } catch { missing.push(f); } }
row('CL11', "the Cloudline's shipped files on disk", bytes <= 20e6 && !missing.length, `${(bytes / 1e6).toFixed(2)} MB${missing.length ? `, missing ${missing.join(', ')}` : ''}`, '<= 20 MB');

/* ---- look ---- */
const far = buildFarFloor({ terrain: { getHeight: heightAt } });
row('look', 'the far floor (one draw)', far.triangles > 0 && far.triangles <= 20000, `${far.triangles} triangles`, '<= 20,000');
far.dispose();
row('look', "the crown tint's brightness range", CROWN_TINT.value[0] >= 0.8 && CROWN_TINT.value[1] <= 1.15, `${CROWN_TINT.value.join('-')}`, '0.8-1.15');

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(4)}  ${r.name}: ${r.value} (bar ${r.bar})`);
process.exitCode = rows.every((r) => r.pass) ? 0 : 1;
