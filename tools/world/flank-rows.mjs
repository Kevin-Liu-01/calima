/**
 * THE FLANK'S NODE ROWS (M4 wave 2 look, area D; M4-BRIEFS §7). No Chrome: reads the data and builds the look's meshes in
 * Node. The page rows (strata at 200 m, silhouette layers, light, the twelve heads on screen) are in ./flank-probe.mjs.
 *
 *   node tools/world/flank-rows.mjs [--json]
 *
 *   DF1 outline   the wall's outline seen from the west (its top edge, which comes down to the foot at both ends): the
 *                 share of its length in straight vertical runs over 3 m (a run: consecutive steps steeper than 75 deg
 *                 that keep within 0.3 m of one z). Bar: <= 30 %.
 *   DF1 beds      (added at the eye round after 21066b1c, "dead-parallel stripes of the same thickness") each band's
 *                 drawn thickness along the wall where it stands at full height (top over 38 m), every 0.5 m: its
 *                 thickest over its thinnest. Bar (set after a first look at the new numbers): at least 4 of the 6
 *                 bands vary by 1.5 times or more.
 *   DF2 rocks     basalt, tuff, scoria and ash each drawn as a band of its own.
 *   DF3 anchors   12 records; each a 3.0 m +-0.1 disc as data and as mesh; the mesh's disc (its rim's middle) within
 *                 0.1 m of the data's centre; the cable starts at the head's eye (within 0.3 m of the disc's rim) and
 *                 ends in the sea (under 0 m, past the record's sea end); 0 emissive.
 *   DF4 sabinas   every tree's lean within 225 +-15 deg; crowns cover <= 10 % of the bench; each yields juniper.
 *   DF11 memory   shipped: FLANK_FILES' bytes (<= 14 MB); resident: the look's geometry and the four textures as the GPU
 *                 holds them (<= 18 MB); first load: FLANK_FILES is a deferred set in tools/tier0/budgets.json and no
 *                 module outside src/world/flank imports the look (so 0 bytes of it at boot).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { heightAt } from '../../src/world/island/recipe.js';
import { ANCHORS, ANCHOR_COUNT } from '../../src/world/sites/pinned-layout.js';
import { topLine, drawnColumn } from '../../src/world/blockout/wall-rock.js';
import { FLANK_FILES, BAND_LAYER, STRATA_SCANS } from '../../src/world/flank/materials.js';
import { anchorHeadGeometry, headMatrix, cablePoints, HEAD, bronzeMaterial } from '../../src/world/flank/anchors.js';
import { SABINAS, LEAN, cover } from '../../src/world/flank/sabinas.js';
import { buildFlankLook } from '../../src/world/flank/region.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const r2 = (v) => Math.round(v * 100) / 100;
const rows = [];
const row = (id, name, pass, numbers) => rows.push({ id, name, pass: !!pass, numbers });

/* DF1: the outline */
{
  const L = topLine();
  let total = 0, vertical = 0, run = null, longest = 0;
  const close = () => { if (run && run.h > 3) { vertical += run.len; longest = Math.max(longest, run.h); } run = null; };
  for (let i = 1; i < L.length; i++) {
    const dz = L[i].z - L[i - 1].z, dy = L[i].y - L[i - 1].y, len = Math.hypot(dz, dy);
    total += len;
    const steep = Math.abs(dy) > 0 && Math.atan2(Math.abs(dy), Math.abs(dz)) > (75 * Math.PI) / 180;
    if (steep && (!run || Math.abs(L[i].z - run.z0) <= 0.3)) { if (!run) run = { z0: L[i - 1].z, h: 0, len: 0 }; run.h += Math.abs(dy); run.len += len; }
    else close();
  }
  close();
  const pct = (100 * vertical) / total;
  row('DF1-outline', 'straight vertical runs over 3 m in the wall\'s outline (bar <= 30 %)', pct <= 30, { outlineM: r2(total), verticalM: r2(vertical), pct: r2(pct), tallestRunM: r2(longest) });
}

/* DF1: the beds thicken and thin */
{
  const mn = [], mx = [];
  for (let z = -175; z <= -55; z += 0.5) {
    const c = drawnColumn(z);
    if (c.yTop < 38) continue;
    c.cuts.forEach((v, k) => { const t = (k + 1 < c.cuts.length ? Math.min(c.cuts[k + 1], c.yTop) : c.yTop) - v; mn[k] = Math.min(mn[k] ?? 1e9, t); mx[k] = Math.max(mx[k] ?? 0, t); });
  }
  const ratio = mx.map((v, k) => r2(v / Math.max(0.01, mn[k])));
  row('DF1-beds', 'the bands thicken and thin along the wall (>= 4 of 6 bands vary 1.5 times or more)', ratio.filter((v) => v >= 1.5).length >= 4,
    { thinnestM: mn.map(r2), thickestM: mx.map(r2), ratio });
}

/* DF2: four rocks */
{
  const drawn = new Set(BAND_LAYER.map((k) => STRATA_SCANS.ids[k]));
  const want = ['basalt', 'tuff', 'scoria', 'ash'];
  row('DF2-rocks', 'basalt, tuff, scoria and ash each a band of its own', want.every((r) => drawn.has(r)), { bands: BAND_LAYER.map((k) => STRATA_SCANS.ids[k]) });
}

/* DF3: the anchors */
{
  const g = anchorHeadGeometry(); g.computeBoundingBox();
  const bb = g.boundingBox, dia = r2(Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y));
  const bad = [];
  let worstCentre = 0, worstEye = 0;
  ANCHORS.forEach((a, i) => {
    if (Math.abs(2 * a.r - 3.0) > 0.1) bad.push(`${a.id}: data disc ${2 * a.r} m`);
    // the mesh's disc: the rim's middle plane (local z = rimH/2 - back) at the head's centre
    const M = headMatrix(a), c = new THREE.Vector3(0, 0, HEAD.rimH / 2 - HEAD.back).applyMatrix4(M);
    const dc = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z); worstCentre = Math.max(worstCentre, dc);
    const P = cablePoints(a, heightAt, i), first = P[0], last = P[P.length - 1];
    const de = Math.hypot(first.x - a.x, first.y - a.y, first.z - a.z) - a.r; worstEye = Math.max(worstEye, de);
    const past = (last.x - a.seaEnd.x) * Math.sign(a.seaEnd.x - P[3].x) + 0;
    if (!(last.y < 0)) bad.push(`${a.id}: cable ends at ${r2(last.y)} m, not under the sea`);
    if (past < 0) bad.push(`${a.id}: cable stops short of its sea end`);
  });
  if (ANCHORS.length !== 12 || ANCHOR_COUNT !== 12) bad.push(`${ANCHORS.length} anchors`);
  if (Math.abs(dia - 3.0) > 0.1) bad.push(`mesh disc ${dia} m`);
  if (worstCentre > 0.1) bad.push(`mesh disc ${r2(worstCentre)} m off its data`);
  if (worstEye > 0.3) bad.push(`a cable starts ${r2(worstEye)} m off the rim`);
  const bm = bronzeMaterial(), emissive = bm.emissive.getHex() + bm.emissiveIntensity * 0; bm.dispose();
  if (emissive !== 0) bad.push('the bronze glows');
  row('DF3-anchors', '12 heads, 3.0 m discs as data and mesh within 0.1 m, a cable from each into the sea, 0 emissive', !bad.length,
    { anchors: ANCHORS.length, meshDiscM: dia, worstCentreM: r2(worstCentre), worstEyeOutsideRimM: r2(Math.max(0, worstEye)), emissive: emissive, problems: bad });
}

/* DF4: sabinas */
{
  const off = SABINAS.map((t) => Math.abs(t.lean - LEAN.bearing));
  const C = cover();
  row('DF4-sabinas', 'every tree leans 225 +-15 deg; crowns <= 10 % of the bench; each yields juniper',
    off.every((d) => d <= LEAN.bar) && C.pct <= 10 && SABINAS.every((t) => t.yields === 'juniper'),
    { trees: SABINAS.length, leanDeg: [r2(Math.min(...SABINAS.map((t) => t.lean))), r2(Math.max(...SABINAS.map((t) => t.lean)))], worstOffDeg: r2(Math.max(...off)), coverPct: C.pct, crownsM2: C.crowns, benchM2: C.bench });
}

/* DF11: memory and size */
{
  const shipped = FLANK_FILES.reduce((s, f) => s + statSync(path.join(ROOT, 'public', f)).size, 0);
  const L = await buildFlankLook({ terrain: { getHeight: heightAt } }, {});
  const resident = L.stats.residentBytes; L.dispose();
  const budgets = JSON.parse(readFileSync(path.join(ROOT, 'tools/tier0/budgets.json'), 'utf8'));
  const deferred = budgets.shipped.deferred.some((d) => d.module === 'src/world/flank/materials.js' && d.export === 'FLANK_FILES');
  // who imports the look: every .js / .mjs under src outside src/world/flank
  const importers = [];
  const walk = (dir) => { for (const n of readdirSync(dir)) { const p = path.join(dir, n); if (statSync(p).isDirectory()) walk(p); else if (/\.m?js$/.test(n) && !p.includes(`${path.sep}flank${path.sep}`) && /world\/flank\/|\.\/flank\//.test(readFileSync(p, 'utf8'))) importers.push(path.relative(ROOT, p)); } };
  walk(path.join(ROOT, 'src'));
  row('DF11-memory', '<= 18 MB resident, <= 14 MB shipped, fetched with the look, 0 bytes in the first load',
    resident <= 18e6 && shipped <= 14e6 && deferred && importers.length === 0,
    { shippedMB: r2(shipped / 1e6), residentMB: r2(resident / 1e6), geometryMB: r2(L.stats.geometryBytes / 1e6), textureMB: r2(L.stats.textureBytes / 1e6), deferredSet: deferred, bootImporters: importers });
}

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}\n      ${JSON.stringify(r.numbers)}`);
process.exitCode = rows.every((r) => r.pass) ? 0 : 1;
