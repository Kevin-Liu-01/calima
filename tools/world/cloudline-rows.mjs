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
 *         patch.js); moss on north-facing bark >= 3x the moss of south-facing bark (laurel.js mossAt), and on
 *         north-facing rock (aspect within 60 deg) >= 3x the south faces' (dressing.js rockMossAt, the rock shader's score)
 *   CL11  the Cloudline's shipped files (materials.js CLOUDLINE_FILES): <= 20 MB on disk; 0 of them in the first load
 *         (Tier 0's ledger reads that line; here only the bytes)
 *   look  the far floor's triangles (floor.js buildFarFloor), how far it lies off the drawn ground (the terrain's own
 *         1.94 m grid and diagonals, rebuilt here from heightAt as island/bake.js bakes it: worst float and burial at
 *         sample points inside its triangles, under 2 m off the lift), and the crown tint's range (patch.js CROWN_TINT)
 *
 * Exit 0 when every row passes, 1 otherwise.
 */
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOREST, FOREST_BAND, isCloudline } from '../../src/world/cloudline/forest.js';
import { laurelGeometry, mossAt, LAUREL_BUDGET } from '../../src/world/cloudline/laurel.js';
import { heatherGeometry, fernGeometry } from '../../src/world/cloudline/understory.js';
import { rockMossAt, rockPlaces } from '../../src/world/cloudline/dressing.js';
import { CLOUDLINE_FILES } from '../../src/world/cloudline/materials.js';
import { buildFarFloor, farFloorGeometry, FAR_FLOOR } from '../../src/world/cloudline/floor.js';
import { GRID } from '../../src/world/island/bake.js';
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

// CL2 as written: moss on north-facing ROCK (aspect within 60 deg of north) >= 3x the south faces' (aspect within 60 deg
// of south). The rock shader's own score (dressing.js rockMossAt) over every scanned rock's place, faces of every tilt
// from 30 deg below level to 60 deg above, the scan's height 0.3-0.9
{
  const rocks = rockPlaces();
  let nN = 0, nS = 0, mN = 0, mS = 0;
  for (let i = 0; i < 24000; i++) {
    const r = rocks[i % rocks.length];
    const az = ((i * 0.618034) % 1) * 2 * Math.PI, el = (-30 + 90 * ((i * 0.7548777) % 1)) * Math.PI / 180;
    const nx = Math.cos(el) * Math.sin(az), ny = Math.sin(el), nz = -Math.cos(el) * Math.cos(az);   // az 0 = north (-z)
    const a = 0.3 + 0.6 * ((i * 0.5698403) % 1);
    const wx = r.x + nx * 0.8 + ((i * 0.31) % 1), wy = (r.y ?? 0) + ny * 0.8 + ((i * 0.17) % 1), wz = r.z + nz * 0.8 + ((i * 0.43) % 1);
    const m = rockMossAt(nx, ny, nz, wx, wy, wz, a, 0);
    const deg = (az * 180 / Math.PI) % 360;
    if (deg <= 60 || deg >= 300) { nN++; mN += m; } else if (deg >= 120 && deg <= 240) { nS++; mS += m; }
  }
  const cN = mN / nN, cS = mS / nS;
  row('CL2', 'moss on north-facing rock against south-facing (the rock shader, aspect within 60 deg)', cN >= 3 * cS,
    `${(cN / Math.max(1e-6, cS)).toFixed(2)}x (north ${(100 * cN).toFixed(1)} %, south ${(100 * cS).toFixed(1)} % cover)`, '>= 3x');
}

/* ---- CL11 ---- */
let bytes = 0;
const missing = [];
for (const f of CLOUDLINE_FILES) { try { bytes += statSync(path.join(ROOT, 'public', f)).size; } catch { missing.push(f); } }
row('CL11', "the Cloudline's shipped files on disk", bytes <= 20e6 && !missing.length, `${(bytes / 1e6).toFixed(2)} MB${missing.length ? `, missing ${missing.join(', ')}` : ''}`, '<= 20 MB');

/* ---- look ---- */
// the terrain's own grid over the forest box (terrain.js _hg; island/bake.js bakes H[iz][ix] = heightAt on float32 coords)
const HG = (() => {
  const n = GRID.side, H = new Float32Array(n * n), X = new Float32Array(n);
  for (let k = 0; k < n; k++) X[k] = k * GRID.step - GRID.half;
  const lo = (v) => Math.max(0, Math.floor((v + GRID.half) / GRID.step) - 4), hi = (v) => Math.min(n - 1, Math.ceil((v + GRID.half) / GRID.step) + 4);
  for (let iz = lo(-370); iz <= hi(-125); iz++) for (let ix = lo(-100); ix <= hi(330); ix++) H[iz * n + ix] = heightAt(X[ix], X[iz]);
  return { n, step: GRID.step, half: GRID.half, H };
})();
const far = buildFarFloor({ terrain: { _hg: HG } });
row('look', 'the far floor (one draw)', far.triangles > 0 && far.triangles <= 20000, `${far.triangles} triangles`, '<= 20,000');
far.dispose();
{
  // the drawn ground: the fine grid's triangles (a, b, d), (b, c, d), a = (x0, z0), b = (x0, z1), d = (x1, z0)
  const ground = (x, z) => {
    const fx = (x + HG.half) / HG.step, fz = (z + HG.half) / HG.step, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, w = fz - iz;
    const h = (i, j) => HG.H[j * HG.n + i];
    if (u + w <= 1) return h(ix, iz) + (h(ix + 1, iz) - h(ix, iz)) * u + (h(ix, iz + 1) - h(ix, iz)) * w;
    return h(ix + 1, iz + 1) + (h(ix, iz + 1) - h(ix + 1, iz + 1)) * (1 - u) + (h(ix + 1, iz) - h(ix + 1, iz + 1)) * (1 - w);
  };
  const G = farFloorGeometry({ terrain: { _hg: HG } });
  const P = G.position, I = G.index;
  let n = 0, below = 0, up = 0, down = 0, upAt = null, downAt = null, over = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    for (let p = 1; p <= 4; p++) for (let q = 1; q <= 5 - p; q++) {
      const l1 = p / 6, l2 = q / 6, l0 = 1 - l1 - l2;
      const x = P[a] * l0 + P[b] * l1 + P[c] * l2, y = P[a + 1] * l0 + P[b + 1] * l1 + P[c + 1] * l2, z = P[a + 2] * l0 + P[b + 2] * l1 + P[c + 2] * l2;
      const d = y - ground(x, z);
      n++; if (d < 0) below++;
      if (Math.abs(d - FAR_FLOOR.lift) > 0.5) over++;
      if (d > up) { up = d; upAt = [x, z]; }
      if (d < down) { down = d; downAt = [x, z]; }
    }
  }
  const at = (p) => (p ? ` at (${p[0].toFixed(0)}, ${p[1].toFixed(0)})` : '');
  row('look', 'the far floor on the drawn ground (worst float / burial)', up <= FAR_FLOOR.lift + 0.5 && down >= -0.5,
    `+${up.toFixed(2)} m${at(upAt)} / ${down.toFixed(2)} m${at(downAt)}; ${(100 * below / n).toFixed(2)} % of ${n} samples below, ${over} more than 0.5 m off the lift; ${G.fineCells} of ${G.cells} cells drawn fine`,
    '<= lift + 0.5 m up, >= -0.5 m');
}
row('look', "the crown tint's brightness range", CROWN_TINT.value[0] >= 0.8 && CROWN_TINT.value[1] <= 1.15, `${CROWN_TINT.value.join('-')}`, '0.8-1.15');

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(4)}  ${r.name}: ${r.value} (bar ${r.bar})`);
process.exitCode = rows.every((r) => r.pass) ? 0 : 1;
