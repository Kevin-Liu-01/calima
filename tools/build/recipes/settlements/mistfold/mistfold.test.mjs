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
import { buildHutBody, buildHutFarBody, buildRoof, ROOFS, HUT, HUT_BUDGET, sodOffset, roofCourses } from './hut.mjs';
import { buildHarp, HARP_ORIGIN, HARP_BUDGET } from './harp.mjs';
import { basketCar } from './works.mjs';
import { buildTown, TOWN_BUDGET } from './town.mjs';
import { KIND } from './kit.mjs';
import { MISTFOLD_FILES } from '../../../../../src/world/settlements/mistfold-files.js';
import { HUT_LOOKS, TOWN_ORIGIN, TERRACE, builtGround } from '../../../../../src/world/settlements/mistfold-huts.js';
import { HARP_FRAME, WINCHES } from '../../../../../src/world/sites/fogharp-layout.js';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { SUNK } from '../../../../../src/world/settlements/mistfold-ground.js';
import { MISTFOLD_PATHS } from '../../../../../src/world/settlements/mistfold-paths.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const DIR = 'public/models/settlements/mistfold';
const glb = (name) => readFileSync(path.join(ROOT, DIR, name));

test('MF10/MF11: the hut file is a body and three roofs, near and far; one hut as drawn (body + roof) is inside its budget, near and far; nothing glows', () => {
  const b = glb('hut.glb'), g = inspectGlb(b), { json } = readGlbChunks(b);
  assert.deepEqual(json.meshes.map((m) => m.name).sort(), ['hut-body', 'hut-far-body', 'hut-far-roof-a', 'hut-far-roof-b', 'hut-far-roof-c', 'hut-roof-a', 'hut-roof-b', 'hut-roof-c']);
  const farBody = buildHutFarBody().bucket.triangles, farRoof = Math.max(...ROOFS.map((r) => buildRoof(r, { far: true }).bucket.triangles));
  console.log(`# far hut: body ${farBody} + roof ${farRoof} = ${farBody + farRoof} triangles`);
  assert.ok(farBody + farRoof <= HUT_BUDGET.farTriangles, `one far hut ${farBody + farRoof} triangles > ${HUT_BUDGET.farTriangles}`);
  const body = buildHutBody().bucket.triangles, roof = Math.max(...ROOFS.map((r) => buildRoof(r).bucket.triangles));
  assert.ok(body + roof <= HUT_BUDGET.triangles, `one hut ${body + roof} triangles > ${HUT_BUDGET.triangles}`);
  assert.ok(b.length <= HUT_BUDGET.shippedBytes, `hut.glb ${b.length} bytes > ${HUT_BUDGET.shippedBytes}`);
  for (const m of json.materials) assert.ok(!(m.emissiveFactor || []).some((v) => v > 0), `${m.name} glows`);
  assert.ok(g.triangles > 0);
});

test('MF10/MF11: the town piece is one draw and the basket car one more (drawn once a basket), inside their budgets', () => {
  const b = glb('town.glb'), g = inspectGlb(b), { json } = readGlbChunks(b);
  assert.deepEqual(json.meshes.map((m) => m.name).sort(), ['basket-car', 'town']);
  assert.equal(g.draws, TOWN_BUDGET.draws + 1);
  const car = basketCar().triangles;
  assert.ok(car <= TOWN_BUDGET.carTriangles, `basket car ${car} triangles > ${TOWN_BUDGET.carTriangles}`);
  assert.ok(g.triangles <= TOWN_BUDGET.triangles, `town ${g.triangles} triangles > ${TOWN_BUDGET.triangles}`);
  assert.ok(b.length <= TOWN_BUDGET.shippedBytes, `town.glb ${b.length} bytes > ${TOWN_BUDGET.shippedBytes}`);
  for (const m of json.materials) assert.ok(!(m.emissiveFactor || []).some((v) => v > 0), `${m.name} glows`);
});

// (M4 w8 eye round: the blind judge counted the town's worn-ground layer, built in the game, against R-M4-15's 60,000
// with the town file: 61,677. They now fit together.)
test('R-M4-15: the town file and its worn-ground layer fit the town\'s 60,000 triangles together', async () => {
  const g = inspectGlb(glb('town.glb'));
  const { buildMistfoldSkin } = await import('../../../../../src/world/settlements/mistfold-skin.js');
  const sk = buildMistfoldSkin();
  console.log(`# town ${g.triangles} + ground layer ${sk.triangles} = ${g.triangles + sk.triangles} of ${TOWN_BUDGET.triangles}`);
  assert.ok(g.triangles + sk.triangles <= TOWN_BUDGET.triangles, `town ${g.triangles} + ground layer ${sk.triangles} > ${TOWN_BUDGET.triangles}`);
  sk.dispose();
});

test('MF10/MF11: the Harp is two draws (frame, cables) and the winch lever one mesh drawn once a winch, inside its budgets, with nothing glowing (MF2: 0 emissive)', () => {
  const b = glb('harp.glb'), g = inspectGlb(b), { json } = readGlbChunks(b);
  // (M4 build-out 4) the lever moves, so it is its own mesh: the file holds three, the frame and cables draw once each
  assert.equal(g.draws, HARP_BUDGET.draws + 1);
  assert.equal(HARP_BUDGET.levers, WINCHES.length);
  assert.deepEqual(json.meshes.map((m) => m.name).sort(), ['harp-cables', 'harp-frame', 'winch-lever']);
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

test('MF1: the hut is round (its wall\'s outer face within 10 % of a circle) and every roof is sod with no ropes', () => {
  const { bucket: B } = buildHutBody();
  const bins = new Array(36).fill(0);
  for (let i = 0; i < B.labels.length; i++) {
    const x = B.pos[i * 3], y = B.pos[i * 3 + 1], z = B.pos[i * 3 + 2];
    if (B.labels[i] !== KIND.stone || y < 0.2 || y > HUT.wall - 0.1) continue;
    const r = Math.hypot(x, z);
    if (r > HUT.r + 0.2 || r < HUT.r - 0.45) continue;
    const k = Math.floor(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 36);
    bins[k] = Math.max(bins[k], r);
  }
  const rs = bins.filter((r, k) => r > 0 && k !== 0 && k !== 35);   // the door's bins are open
  const mean = rs.reduce((s, r) => s + r, 0) / rs.length;
  for (const r of rs) assert.ok(Math.abs(r - mean) / mean <= 0.1, `outer radius ${r.toFixed(2)} against ${mean.toFixed(2)}`);
  for (const name of ROOFS) {
    const R = buildRoof(name).bucket;
    let sod = 0, rope = 0;
    for (let i = 0; i < R.labels.length; i++) { if (R.labels[i] === KIND.sod && R.pos[i * 3 + 1] > HUT.wall) sod++; if (R.labels[i] === KIND.rope) rope++; }
    assert.ok(sod > 1000, `roof ${name}: sod vertices over the wall: ${sod}`);
    assert.equal(rope, 0, `roof ${name}: ${rope} rope vertices (no cords hang off the roof)`);
  }
});

// (eye round, Dec 6: a lip 0.3-0.5 m deep and 0.1-0.16 m proud read as a brown mushroom cap round every hut; the
// lip is now a thin sod edge, so the bar is that the turf still hangs over the eave, 0.15 m or more, all round)
test('MF1: the roofs differ (each its own lumps), and the turf hangs 0.15 m or more over the eave all round', () => {
  // each roof's sod, its mean height over the lower half of the slope (the lumps move it)
  const tops = ROOFS.map((n) => { const R = buildRoof(n).bucket; let sy = 0, k = 0; for (let i = 0; i < R.labels.length; i++) if (R.labels[i] === KIND.sod && Math.hypot(R.pos[i * 3], R.pos[i * 3 + 2]) > 1.5) { sy += R.pos[i * 3 + 1]; k++; } return sy / k; });
  // the lip: the lowest sod vertex outside the wall head, in each 10 deg sector
  const R = buildRoof('a').bucket, low = new Array(36).fill(Infinity), top = new Array(36).fill(-Infinity);
  for (let i = 0; i < R.labels.length; i++) {
    if (R.labels[i] !== KIND.sod) continue;
    const x = R.pos[i * 3], y = R.pos[i * 3 + 1], z = R.pos[i * 3 + 2], r = Math.hypot(x, z);
    const k = Math.floor(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 36);
    if (r > HUT.rTop + 0.15) { low[k] = Math.min(low[k], y); if (r > HUT.eaveR - 0.1) top[k] = Math.max(top[k], y); }
  }
  const drops = low.map((l, k) => top[k] - l);
  assert.ok(Math.min(...drops) >= 0.15, `the turf's lip is ${Math.min(...drops).toFixed(2)} m deep at its thinnest`);
  assert.ok(Math.max(...low) - Math.min(...low) >= 0.15, `the lip's lower edge is level within ${(Math.max(...low) - Math.min(...low)).toFixed(2)} m (it should be ragged)`);
  assert.ok(new Set(tops.map((t) => t.toFixed(3))).size === 3, `roof means ${tops.map((t) => t.toFixed(3))}`);
});

/**
 * NOTHING FLOATS: the foot of a stone wall must reach the ground. Every stone is a 60-corner block (kit.mjs stoneGeo),
 * so the stones are read one by one: each covers a span of angles round the centre `c`, from its lowest corner up.
 * Round `c` every 0.5 deg, the stones on the outer face there (reaching within 0.45 m of the outermost one) give the
 * wall's foot; the ground is read just outside that face. The gap (the foot over the ground) is the number; it must be
 * under 0.05 m. Angles no stone covers, and a doorway's, are skipped.
 */
function stonesOf(pts) {
  const out = [];
  for (let s = 0; s + 60 <= pts.length; s += 60) {
    let sx = 0, sz = 0;
    for (let k = s; k < s + 60; k++) { sx += pts[k][0]; sz += pts[k][2]; }
    out.push(pts.slice(s, s + 60));
  }
  return out;
}
function floatGap(stones, c, skip = () => false, ground = heightAt) {
  const S = stones.map((P) => {
    const mx = P.reduce((a, p) => a + p[0], 0) / P.length, mz = P.reduce((a, p) => a + p[2], 0) / P.length;
    const am = Math.atan2(mx - c.x, mz - c.z);
    let a0 = Infinity, a1 = -Infinity, yb = Infinity, r1 = 0;
    for (const p of P) {
      let d = Math.atan2(p[0] - c.x, p[2] - c.z) - am;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      a0 = Math.min(a0, d); a1 = Math.max(a1, d); yb = Math.min(yb, p[1]); r1 = Math.max(r1, Math.hypot(p[0] - c.x, p[2] - c.z));
    }
    return { am, a0, a1, yb, r1 };
  });
  let worst = -Infinity, at = null, n = 0;
  for (let k = 0; k < 720; k++) {
    const th = (k / 720) * Math.PI * 2 - Math.PI;
    if (skip(th)) continue;
    const cov = S.filter((t) => { const d = Math.atan2(Math.sin(th - t.am), Math.cos(th - t.am)); return d >= t.a0 && d <= t.a1; });
    if (!cov.length) continue;
    const rOut = Math.max(...cov.map((t) => t.r1));
    const face = cov.filter((t) => t.r1 > rOut - 0.45);
    const foot = Math.min(...face.map((t) => t.yb));
    const gx = c.x + Math.sin(th) * (rOut + 0.05), gz = c.z + Math.cos(th) * (rOut + 0.05);
    const gap = foot - ground(gx, gz);
    n++;
    if (gap > worst) { worst = gap; at = [gx, gz]; if (process.env.DBG) console.log('#dbg', th.toFixed(3), rOut.toFixed(2), foot.toFixed(2), JSON.stringify(face.map((t) => [t.yb.toFixed(2), t.r1.toFixed(2), t.am.toFixed(2)]))); }
  }
  return { worst, at, angles: n };
}

test('nothing floats: every hut\'s wall and foundation reach the ground all round (gap < 0.05 m)', () => {
  const { bucket: T, foundations } = buildTown();
  const { bucket: Bd } = buildHutBody();
  const res = [];
  for (const h of HUT_LOOKS) {
    const cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
    const wall = [];
    for (let i = 0; i < Bd.labels.length; i++) {
      if (Bd.labels[i] !== KIND.stone) continue;
      const lx = Bd.pos[i * 3] * h.s, ly = Bd.pos[i * 3 + 1] * h.s, lz = Bd.pos[i * 3 + 2] * h.s;
      wall.push([h.x + lx * cy + lz * sy, h.floor + ly, h.z - lx * sy + lz * cy, lx, lz]);
    }
    // the wall's stones, less the door's (its jambs and threshold stand in the opening; the wall over it on the lintel)
    const stones = stonesOf(wall).filter((P) => { const mx = P.reduce((a, p) => a + p[3], 0) / 60, mz = P.reduce((a, p) => a + p[4], 0) / 60; return !(mz > 0 && Math.abs(mx) < 0.75 * h.s); });
    const [f0, f1] = foundations[h.id];
    const fnd = [];
    for (let i = f0; i < f1; i++) if (T.labels[i] === KIND.stone) fnd.push([T.pos[i * 3] + TOWN_ORIGIN.x, T.pos[i * 3 + 1] + TOWN_ORIGIN.y, T.pos[i * 3 + 2] + TOWN_ORIGIN.z]);
    // the doorway's angles are skipped: the wall over the door stands on the jambs, and the steps are judged by eye
    // (the ground is the built ground: the hill, or the hut's terrace ledge where one is built over it)
    const g = floatGap([...stones, ...stonesOf(fnd)], h, (th) => Math.abs(Math.atan2(Math.sin(th - h.yaw), Math.cos(th - h.yaw))) < 0.3, (x, z) => builtGround(h, x, z));
    res.push(`${h.id} ${g.worst.toFixed(3)}`);
    assert.ok(g.worst < 0.05, `${h.id}: the wall's foot ${g.worst.toFixed(3)} m over the ground at (${g.at.map((v) => v.toFixed(1))})`);
  }
  console.log(`# hut gaps (m): ${res.join(', ')}`);
});

test('nothing floats: the Harp\'s two mast footings and five winch pads reach the ground all round (gap < 0.05 m)', () => {
  const { frame } = buildHarp();
  const sites = [{ id: 'west', ...HARP_FRAME.west }, { id: 'east', ...HARP_FRAME.east }, ...WINCHES.map((w) => ({ id: w.id, x: w.x, z: w.z }))];
  const res = [];
  for (const c of sites) {
    // the frame's stones (every stone-kind run is 60-corner blocks), each to its nearest site (winch 1 stands 2.7 m
    // from the west mast's footing)
    const all = [];
    for (let i = 0; i < frame.labels.length; i++) if (frame.labels[i] === KIND.stone) all.push([frame.pos[i * 3] + HARP_ORIGIN.x, frame.pos[i * 3 + 1] + HARP_ORIGIN.y, frame.pos[i * 3 + 2] + HARP_ORIGIN.z]);
    const mine = stonesOf(all).filter((P) => {
      const mx = P.reduce((a, p) => a + p[0], 0) / 60, mz = P.reduce((a, p) => a + p[2], 0) / 60, d = Math.hypot(mx - c.x, mz - c.z);
      return d < 4.2 && sites.every((o) => o === c || Math.hypot(mx - o.x, mz - o.z) >= d);
    });
    const g = floatGap(mine, c);
    res.push(`${c.id} ${g.worst.toFixed(3)}`);
    assert.ok(g.worst < 0.05, `${c.id}: a footing stone ${g.worst.toFixed(3)} m over the ground at (${g.at.map((v) => v.toFixed(1))})`);
  }
  console.log(`# Harp footing gaps (m): ${res.join(', ')}`);
});

test('no roof touches the hill: every hut\'s turf stays 0.05 m or more over the ground under it', () => {
  const roofs = Object.fromEntries(ROOFS.map((n) => [n, buildRoof(n).bucket]));
  const res = [];
  for (const h of HUT_LOOKS) {
    const R = roofs[h.roof], cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
    let worst = Infinity;
    for (let i = 0; i < R.labels.length; i++) {
      if (R.labels[i] !== KIND.sod) continue;
      const lx = R.pos[i * 3] * h.s, lz = R.pos[i * 3 + 2] * h.s;
      if (Math.hypot(lx, lz) < HUT.r * h.s) continue;
      const wx = h.x + lx * cy + lz * sy, wz = h.z - lx * sy + lz * cy;
      worst = Math.min(worst, h.floor + R.pos[i * 3 + 1] * h.s - heightAt(wx, wz));
    }
    res.push(`${h.id} ${worst.toFixed(2)}`);
    assert.ok(worst >= 0.05, `${h.id}: its turf only ${worst.toFixed(2)} m over the hill`);
  }
  console.log(`# roof lip over the ground, lowest (m): ${res.join(', ')}`);
});

/**
 * NO STONE TOWERS (Dec 6 check w5: "hut 1 and hut 3 still read as stone towers"; the old row only read the door step).
 * All round each hut, 2 deg apart: (1) the hut's own stone footing, from its floor down to the ground or ledge just
 * outside it, shows at most 0.45 m; (2) every terrace wall that has a ledge under it is at most TERRACE.wall + 0.05 m
 * tall from that ledge; (3) every ledge is at least 0.75 m wide. So from the sea a hut stands on steps of turf and stone,
 * never on one tall drum. The last wall of a terrace may be taller (it goes down to the hill); it is reported.
 */
test('no hut stands up like a tower: its own stone footing shows <= 0.45 m all round; terrace walls <= 1.3 m between ledges >= 0.75 m wide', () => {
  const res = [];
  for (const h of HUT_LOOKS) {
    const r = 2.6 * h.s;
    let foot = 0;
    for (let k = 0; k < 180; k++) {
      const a = (k / 180) * Math.PI * 2;
      foot = Math.max(foot, h.floor - builtGround(h, h.x + Math.sin(a) * (r + 0.3), h.z + Math.cos(a) * (r + 0.3)));
    }
    const T = h.terraces;
    for (let i = 0; i < T.length; i++) {
      const w = i === 0 ? T[0].R - r : T[i].R - T[i - 1].R;
      assert.ok(w >= 0.75, `${h.id}: ledge ${i} only ${w.toFixed(2)} m wide`);
      if (i < T.length - 1) assert.ok(T[i].L - T[i + 1].L <= TERRACE.wall + 0.05, `${h.id}: wall ${i} ${(T[i].L - T[i + 1].L).toFixed(2)} m between ledges`);
    }
    res.push(`${h.id} footing ${foot.toFixed(2)}${T.length ? `, ${T.length} ledge(s), last wall ${T[T.length - 1].drop.toFixed(2)}` : ''}`);
    assert.ok(foot <= 0.45, `${h.id}: its own stone footing shows ${foot.toFixed(2)} m`);
  }
  console.log(`# towers: ${res.join('; ')}`);
});

test('every terrace wall reaches the ground in front of it (the next ledge, or the hill): gap < 0.05 m', () => {
  const { bucket: T, terraces } = buildTown();
  const res = [];
  for (const h of HUT_LOOKS) {
    const t = terraces[h.id];
    if (!t || !t.walls.length) continue;
    const pts = [];
    for (let i = t.range[0]; i < t.range[1]; i++) if (T.labels[i] === KIND.stone) pts.push([T.pos[i * 3] + TOWN_ORIGIN.x, T.pos[i * 3 + 1] + TOWN_ORIGIN.y, T.pos[i * 3 + 2] + TOWN_ORIGIN.z]);
    // each coursed wall's stones (60 corners each), one wall at a time; a rock face is a sheet, read by its lowest row
    const stoneWalls = t.walls.filter((w) => !w.rock);
    const all = stonesOf(pts.slice(0, stoneWalls.reduce((s, w) => s + w.stones, 0) * 60));
    let worst = -Infinity;
    for (const w of stoneWalls) {
      const mine = all.filter((P) => { const mr = Math.max(...P.map((p) => Math.hypot(p[0] - h.x, p[2] - h.z))); return Math.abs(mr - w.R - 0.1) < 0.45; });
      if (!mine.length) continue;
      const g = floatGap(mine, h, () => false, (x, z) => builtGround(h, x, z));
      worst = Math.max(worst, g.worst);
    }
    res.push(`${h.id} ${worst.toFixed(3)} (${t.walls.map((w) => `${w.rock ? 'rock ' : ''}${w.tallest}`).join(' / ')} m)`);
    assert.ok(worst < 0.05, `${h.id}: a terrace wall's foot ${worst.toFixed(3)} m over the ground`);
  }
  console.log(`# terrace wall gaps (m), and each wall's tallest face: ${res.join(', ')}`);
});

test('the door steps: the floor over the ground at the door is at most 0.7 m, 0.15 m on average', () => {
  const rises = HUT_LOOKS.map((h) => Math.max(0, h.floor - h.door));
  console.log(`# steps at the door (m): ${HUT_LOOKS.map((h, i) => `${h.id} ${rises[i].toFixed(2)}`).join(', ')}`);
  assert.ok(Math.max(...rises) <= 0.7, `steps up to ${Math.max(...rises).toFixed(2)} m`);
  assert.ok(rises.reduce((a, b) => a + b, 0) / rises.length <= 0.15, 'mean steps');
});

test('every vertex of the hut, the town and the Harp is a real number (one NaN vertex drew a black sheet over the whole frame)', () => {
  const { bucket: H } = buildHutBody();
  const { frame, lines } = buildHarp();
  const { bucket: T } = buildTown();
  for (const B of [H, ...ROOFS.map((r) => buildRoof(r).bucket), T, frame, lines]) {
    const badPos = B.pos.filter((v) => !Number.isFinite(v)).length, badNor = (B.nor || []).filter((v) => !Number.isFinite(v)).length;
    assert.equal(badPos, 0, `${B.name}: ${badPos} position values are not numbers`);
    assert.equal(badNor, 0, `${B.name}: ${badNor} normal values are not numbers`);
  }
});

/**
 * NO TORTOISE SHELLS (Dec 6 check: "from above the turf rings read like tortoise shells"). The turf's bumps up the
 * slope, high-passed, at angles 60 deg apart: if the sods lie in rings the two profiles rise and fall together
 * (the old ringed roofs: 0.58 to 0.65); sods laid one by one do not (near 0).
 */
function ringScore(off) {
  const T = Array.from({ length: 120 }, (_, i) => 0.02 + (i / 119) * 0.86);
  const prof = (a) => { const p = T.map((t) => off(t, a)); return p.map((v, i) => v - (p[Math.max(0, i - 6)] + p[Math.min(p.length - 1, i + 6)]) / 2); };
  const corr = (x, y) => { const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
  let s = 0;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; s += corr(prof(a), prof(a + Math.PI / 3)); }
  return s / 24;
}

test('the turf is laid in single sods, not rings (ring score under 0.2), and the stones on the roof are darker than the turf', () => {
  const res = [];
  for (const name of ROOFS) {
    const r = ringScore((t, a) => sodOffset(name, t, a));
    const R = buildRoof(name).bucket;
    const topY = Math.max(...R.pos.filter((_, i) => i % 3 === 1));
    const lum = (i) => 0.2126 * R.col[i * 3] + 0.7152 * R.col[i * 3 + 1] + 0.0722 * R.col[i * 3 + 2];
    let st = 0, ns = 0, sd = 0, nd = 0;
    for (let i = 0; i < R.labels.length; i++) {
      if ((R.labels[i] === KIND.stone || R.labels[i] === KIND.flag || R.labels[i] === KIND.cobble) && R.pos[i * 3 + 1] < topY - 0.4 && R.nor[i * 3 + 1] > 0.3) { st += lum(i); ns++; }
      if (R.labels[i] === KIND.sod) { sd += lum(i); nd++; }
    }
    const ratio = st / ns / (sd / nd);
    res.push(`${name} rings ${r.toFixed(3)} stone/turf ${ratio.toFixed(2)}`);
    assert.ok(r < 0.2, `roof ${name}: ring score ${r.toFixed(3)}`);
    assert.ok(ratio <= 0.7, `roof ${name}: its stones are ${ratio.toFixed(2)} x as bright as its turf (they show as pale patches)`);
  }
  console.log(`# roofs: ${res.join('; ')}`);
});

/**
 * LAID TURF (wave 6 check: "the roofs read as lumpy moss domes from above"). Each roof is laid in 6 or more courses of
 * cut sods; each course's joints sit at least 0.15 m (along the ring) from every joint of the course below (like
 * bricks); a course's lower edge is not level (it moves at least 0.08 m up or down the roof as it goes round); a line of
 * 14 or more weight stones sits within 0.4 m of the eave; and the grass is long at the top: blades 0.12 m or longer,
 * at least 300 of them above half way up and none below a third of the way up.
 */
test('the roofs are laid turf: staggered courses, a weight line at the eave, long grass at the top', () => {
  const res = [];
  for (const name of ROOFS) {
    const C = roofCourses(name);
    assert.ok(C.length >= 6, `roof ${name}: ${C.length} courses`);
    let worstGap = Infinity, minMove = Infinity;
    for (let k = 1; k < C.length; k++) {
      const r = HUT.eaveR - (HUT.eaveR - 0.36) * C[k].t0;
      for (const j of C[k].joints) for (const q of C[k - 1].joints) {
        let d = Math.abs(j - q) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d;
        worstGap = Math.min(worstGap, d * r);
      }
      const e = Array.from({ length: 72 }, (_, i) => C[k].edge((i / 72) * Math.PI * 2));
      const slant = Math.hypot(HUT.eaveR - 0.36, HUT.roofH);
      minMove = Math.min(minMove, (Math.max(...e) - Math.min(...e)) * slant);
    }
    assert.ok(worstGap >= 0.15, `roof ${name}: two joints in courses one above the other are ${worstGap.toFixed(2)} m apart`);
    assert.ok(minMove >= 0.08, `roof ${name}: a course edge moves only ${minMove.toFixed(2)} m up and down the roof`);
    const R = buildRoof(name).bucket;
    // weight stones: the roof's cobbles (kind cobble) within 0.6 m inside the eave and over the wall head, each a
    // dented ball of 80 triangles (240 vertices)
    let stoneV = 0;
    for (let i = 0; i < R.labels.length; i++) { if (R.labels[i] !== KIND.cobble) continue; const r = Math.hypot(R.pos[i * 3], R.pos[i * 3 + 2]); if (r > HUT.eaveR - 0.6 && R.pos[i * 3 + 1] > HUT.wall) stoneV++; }
    const stones = Math.round(stoneV / 240);
    assert.ok(stones >= 14, `roof ${name}: ${stones} weight stones at the eave`);
    // long grass: a blade's tip is a sod vertex well off the turf; read each blade (3 vertices, the third its tip)
    let high = 0, low = 0;
    const tri = R.labels.length;
    // a blade is drawn both sides: two triangles in a row on the same three corners (a turf triangle never is)
    const same = (i, j) => [0, 1, 2].every((q) => [0, 1, 2].some((w) => [0, 1, 2].every((c) => R.pos[(i + q) * 3 + c] === R.pos[(j + w) * 3 + c])));
    for (let i = 0; i + 5 < tri; i += 3) {
      if (R.labels[i] !== KIND.blade || !same(i, i + 3)) continue;
      i += 3;
      const j = i - 3;   // the front face: base, base, tip
      const tip = [R.pos[(j + 2) * 3], R.pos[(j + 2) * 3 + 1], R.pos[(j + 2) * 3 + 2]], base = [R.pos[j * 3], R.pos[j * 3 + 1], R.pos[j * 3 + 2]], b2 = [R.pos[(j + 1) * 3], R.pos[(j + 1) * 3 + 1], R.pos[(j + 1) * 3 + 2]];
      const w = Math.hypot(base[0] - b2[0], base[1] - b2[1], base[2] - b2[2]), L = Math.hypot(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]);
      if (w > 0.03 || L < 0.12) continue;      // a blade: a narrow base and a long reach
      const t = (HUT.eaveR - Math.hypot(base[0], base[2])) / (HUT.eaveR - 0.36);
      if (t > 0.5) high++; else if (t < 0.33) low++;
    }
    assert.ok(high >= 300 && low === 0, `roof ${name}: ${high} long blades above half way, ${low} below a third`);
    res.push(`${name} courses ${C.length}, joints apart >= ${worstGap.toFixed(2)} m, edges move >= ${minMove.toFixed(2)} m, ${stones} weight stones, ${high} long blades`);
  }
  console.log(`# laid turf: ${res.join('; ')}`);
});

test('the sunk hut stands in a level cut: its floor is the cut\'s, the ground round it is lowered, and its retaining wall and steps are built', () => {
  const { works } = buildTown();
  for (const k of SUNK) {
    const h = HUT_LOOKS.find((x) => x.id === k.id);
    assert.ok(Math.abs(h.floor - (k.y - 0.05)) < 0.02, `${k.id}: floor ${h.floor.toFixed(2)} against the cut's ${(k.y - 0.05).toFixed(2)}`);
    const b = works.banks[k.id];
    assert.ok(b && b.stones > 20 && b.steps > 0, `${k.id}: cut wall ${b?.stones} stones, ${b?.steps} steps`);
    assert.ok(b.wall <= 2, `${k.id}: its cut wall is ${b.wall} m tall`);
    console.log(`# ${k.id}: floor ${h.floor.toFixed(2)}, cut wall up to ${b.wall} m, ${b.stones} stones, ${b.steps} steps`);
  }
});

test('the ways round Mistfold are built paths and the basket ways have real cables and cars', () => {
  const { works } = buildTown();
  assert.ok(MISTFOLD_PATHS.length >= 10, `${MISTFOLD_PATHS.length} path pieces`);
  assert.ok(works.pathStones >= 100, `${works.pathStones} stones in the paths`);
  assert.ok(works.landings.length >= 2, `${works.landings.length} basket landings`);
  console.log(`# paths: ${MISTFOLD_PATHS.length} pieces, ${works.pathStones} stones; basket landings ${works.landings.length}`);
});

// (M4 build-out) the Harp is drawn as a harp: its outline alone says what it is
test('the Harp reads as a harp: a tall pillar with a scroll, a swan neck, a soundboard, a comb longest at the pillar; all under F73\'s lens top', async () => {
  const { neckAt, soundboardAt, alongSpan, HARP_CABLES: HC } = await import('../../../../../src/world/sites/fogharp-layout.js');
  const { PILLAR_TOP, KNEE_TOP } = await import('./harp.mjs');
  const { frame, lines } = buildHarp();
  assert.ok(PILLAR_TOP - KNEE_TOP >= 5, `pillar ${PILLAR_TOP.toFixed(2)} vs knee ${KNEE_TOP.toFixed(2)}`);
  // the neck rises off the pillar before it falls (a swan curve, not a straight beam)
  let hi = -Infinity, at = 0;
  for (let a = 0; a <= HARP_FRAME.span; a += 0.5) { const y = neckAt(a).y; if (y > hi) { hi = y; at = a; } }
  assert.ok(at > 1 && at < HARP_FRAME.span / 3 && hi - neckAt(0).y > 0.4, `neck's crest at ${at} m, ${hi.toFixed(2)}`);
  assert.ok(lines.comb >= 100, `${lines.comb} comb wires`);
  const len = (a) => neckAt(a).y - neckAt(a).depth / 2 - soundboardAt(a);
  const q = HARP_FRAME.span / 4;
  assert.ok(len(q / 2) > 3 * len(HARP_FRAME.span - q / 2), `comb ${len(q / 2).toFixed(1)} m at the pillar, ${len(HARP_FRAME.span - q / 2).toFixed(1)} m at the knee`);
  for (let a = 1.6; a < HARP_FRAME.span - 1.4; a += 0.8) assert.ok(len(a) > 1.5, `comb ${len(a).toFixed(2)} m at ${a}`);
  // each tuned cable hangs from the neck's lower chord at its own station
  for (const c of HC) { const n = neckAt(alongSpan(c.x, c.z)); assert.ok(Math.abs(c.y1 - (n.y - n.depth / 2)) < 0.01, c.id); }
  // F73's frozen lens (aimed 103 m, 58 m off, fov 55) sees up to about 133 m at the Harp: nothing above 131.5
  let top = -Infinity;
  for (const B of [frame, lines]) for (let i = 1; i < B.pos.length; i += 3) top = Math.max(top, B.pos[i] + HARP_ORIGIN.y);
  assert.ok(top <= 131.5, `the Harp's top at ${top.toFixed(2)} m`);
  console.log(`# Harp: pillar ${PILLAR_TOP.toFixed(2)} m, knee ${KNEE_TOP.toFixed(2)} m, top ${top.toFixed(2)} m, crest at ${at} m, ${lines.comb} comb wires`);
});

test('MF5: a stranded basket hangs still (0 of 10); a running one shuttles end to end at 2.5 m/s +-0.1 and swings under 7 deg', async () => {
  const S = await import('../../../../../src/world/settlements/mistfold-baskets.js');
  S.resetBaskets();
  for (const b of S.BASKETS) for (let k = 0; k < 10; k++) {
    const c = S.carAt(b, 7.3 * k + 1.1);
    assert.equal(c.along, b.along); assert.equal(c.v, 0); assert.equal(c.moving, false);
  }
  const b = S.BASKETS[0];
  assert.equal(S.setRunning(b.id, true), 'running');
  assert.equal(S.setRunning('basket-9', true), null);
  const C = S.cycleOf(b);
  let lo = 1, hi = 0, vmax = 0, pmax = 0, cruise = [];
  for (let t = 0; t < C.T; t += 0.25) {
    const c = S.carAt(b, t);
    lo = Math.min(lo, c.along); hi = Math.max(hi, c.along); vmax = Math.max(vmax, Math.abs(c.v)); pmax = Math.max(pmax, Math.abs(c.pitch));
    if (Math.abs(c.acc) < 1e-9 && c.moving) cruise.push(Math.abs(c.v));
  }
  assert.ok(lo === 0 && hi === 1, `runs ${lo}..${hi}`);
  assert.ok(Math.abs(vmax - S.RIDE_SPEED_MS) <= 0.1 && cruise.every((v) => Math.abs(v - 2.5) <= 0.1), `vmax ${vmax}`);
  assert.ok(pmax < (7 * Math.PI) / 180, `swing ${pmax.toFixed(3)} rad`);
  // the same clock draws the same car (a frozen frame is the same every time)
  assert.deepEqual(S.carAt(b, 33.3), S.carAt(b, 33.3));
  S.resetBaskets();
  assert.equal(S.isRunning(b.id), false);
  console.log(`# basket-1 running: cycle ${C.T.toFixed(1)} s, ride ${C.run.T.toFixed(1)} s over ${C.L.toFixed(1)} m, swing <= ${(pmax * 180 / Math.PI).toFixed(1)} deg`);
});

test('MF8: the quest\'s \'mistfold:grown\' { baskets: running } sets every basket running; nothing else does', async () => {
  const S = await import('../../../../../src/world/settlements/mistfold-baskets.js');
  S.resetBaskets();
  const subs = {};
  const events = { on: (t, f) => { (subs[t] ||= []).push(f); return () => { subs[t] = subs[t].filter((g) => g !== f); }; } };
  const off = S.listenForGrowth(events);
  for (const f of subs['mistfold:grown'] || []) f({ by: 'the-harp', baskets: 'stranded' });
  assert.ok(S.BASKETS.every((b) => !S.isRunning(b.id)), 'ran on a payload that does not say running');
  for (const f of subs['mistfold:grown']) f({ by: 'the-harp', baskets: 'running' });
  assert.ok(S.BASKETS.every((b) => S.isRunning(b.id)));
  off();
  assert.equal(subs['mistfold:grown'].length, 0);
  assert.equal(typeof S.listenForGrowth(null), 'function');
  S.resetBaskets();
});
