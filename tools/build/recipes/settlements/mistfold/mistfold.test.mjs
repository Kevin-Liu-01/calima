/**
 * Node rows for the first finished Mistfold pieces (Milestone 4 wave 2 "look"; M4-BRIEFS §5 MF1, MF2, MF10, MF11).
 * Reads the shipped GLBs and rebuilds the recipes' geometry in memory (no page).
 *
 *   node --test tools/build/recipes/settlements/mistfold/mistfold.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectGlb, readGlbChunks } from '../../../../tier0/lib/glb.mjs';
import { buildHut, HUT, HUT_BUDGET } from './hut.mjs';
import { buildHarp, HARP_ORIGIN, HARP_BUDGET } from './harp.mjs';
import { KIND } from './kit.mjs';
import { MISTFOLD_FILES } from '../../../../../src/world/settlements/mistfold-files.js';
import { HARP_FRAME, WINCHES } from '../../../../../src/world/sites/fogharp-layout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const DIR = 'public/models/settlements/mistfold';
const glb = (name) => readFileSync(path.join(ROOT, DIR, name));

test('MF10/MF11: the hut is one draw, inside its triangle and size budgets, with no glowing material', () => {
  const b = glb('hut.glb'), g = inspectGlb(b), { json } = readGlbChunks(b);
  assert.equal(g.draws, HUT_BUDGET.draws);
  assert.ok(g.triangles <= HUT_BUDGET.triangles, `hut ${g.triangles} triangles > ${HUT_BUDGET.triangles}`);
  assert.ok(b.length <= HUT_BUDGET.shippedBytes, `hut ${b.length} bytes > ${HUT_BUDGET.shippedBytes}`);
  for (const m of json.materials) assert.ok(!(m.emissiveFactor || []).some((v) => v > 0), `${m.name} glows`);
});

test('MF10/MF11: the Harp is two draws (frame, cables), inside its budgets, with nothing glowing (MF2: 0 emissive)', () => {
  const b = glb('harp.glb'), g = inspectGlb(b), { json } = readGlbChunks(b);
  assert.equal(g.draws, HARP_BUDGET.draws);
  assert.deepEqual(json.meshes.map((m) => m.name).sort(), ['harp-cables', 'harp-frame']);
  assert.ok(g.triangles <= HARP_BUDGET.triangles, `harp ${g.triangles} triangles > ${HARP_BUDGET.triangles}`);
  assert.ok(b.length <= HARP_BUDGET.shippedBytes);
  for (const m of json.materials) assert.ok(!(m.emissiveFactor || []).some((v) => v > 0), `${m.name} glows`);
});

test('MF11: every file is in the deferred list (0 bytes in the first load), and all of them ship in <= 10 MB', () => {
  const onDisk = readdirSync(path.join(ROOT, DIR)).map((f) => `models/settlements/mistfold/${f}`).sort();
  assert.deepEqual([...MISTFOLD_FILES].sort(), onDisk);
  const bytes = onDisk.reduce((s, f) => s + statSync(path.join(ROOT, 'public', f)).size, 0);
  assert.ok(bytes <= 10e6, `${bytes} bytes`);
});

test('MF2: the beam spans 60 m +-2 between the masts, and each winch stands within 0.1 m of its record', () => {
  assert.ok(Math.abs(HARP_FRAME.span - 60) <= 2, `span ${HARP_FRAME.span}`);
  const { json } = readGlbChunks(glb('harp.glb'));
  assert.ok(Math.abs(json.asset.extras.r5Mistfold.span - 60) <= 2);
  const { frame } = buildHarp();
  for (const w of WINCHES) {
    // the cable's turns on the drum (kind cable in the frame mesh) sit round the drum's middle
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < frame.labels.length; i++) {
      if (frame.labels[i] !== KIND.cable) continue;
      const x = frame.pos[i * 3] + HARP_ORIGIN.x, z = frame.pos[i * 3 + 2] + HARP_ORIGIN.z;
      if (Math.hypot(x - w.x, z - w.z) > 1.5) continue;
      sx += x; sz += z; n++;
    }
    assert.ok(n > 0, `${w.id}: no drum`);
    const d = Math.hypot(sx / n - w.x, sz / n - w.z);
    assert.ok(d <= 0.1, `${w.id}: drum ${d.toFixed(3)} m from its record`);
  }
});

test('MF1: the hut is round (its wall\'s outer face within 10 % of a circle) and its roof is sod', () => {
  const { bucket: B } = buildHut();
  const bins = new Array(36).fill(0);
  let sod = 0;
  for (let i = 0; i < B.labels.length; i++) {
    const x = B.pos[i * 3], y = B.pos[i * 3 + 1], z = B.pos[i * 3 + 2];
    if (B.labels[i] === KIND.sod && y > HUT.wall) sod++;
    if (B.labels[i] !== KIND.stone || y < 0.2 || y > HUT.wall - 0.1) continue;
    const r = Math.hypot(x, z);
    if (r > HUT.r + 0.2 || r < HUT.r - 0.45) continue;   // the wall, not the terrace or the props
    const k = Math.floor(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 36);
    bins[k] = Math.max(bins[k], r);
  }
  const rs = bins.filter((r, k) => r > 0 && k !== 0 && k !== 35);   // the door's bins are open
  const mean = rs.reduce((s, r) => s + r, 0) / rs.length;
  for (const r of rs) assert.ok(Math.abs(r - mean) / mean <= 0.1, `outer radius ${r.toFixed(2)} against ${mean.toFixed(2)}`);
  assert.ok(sod > 1000, `sod vertices over the wall: ${sod}`);
});

test('every vertex of the hut and the Harp is a real number (one NaN vertex drew a black sheet over the whole frame)', () => {
  const { bucket: H } = buildHut();
  const { frame, lines } = buildHarp();
  for (const B of [H, frame, lines]) {
    const badPos = B.pos.filter((v) => !Number.isFinite(v)).length, badNor = (B.nor || []).filter((v) => !Number.isFinite(v)).length;
    assert.equal(badPos, 0, `${B.name}: ${badPos} position values are not numbers`);
    assert.equal(badNor, 0, `${B.name}: ${badNor} normal values are not numbers`);
  }
});
