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
import { B10 } from '../../src/world/blockout/places.js';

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
  // who imports the look STATICALLY: every .js / .mjs under src outside src/world/flank (a dynamic `import()` loads it
  // only when called: src/world/regions.js, the engine lane's region stream, which main.js itself imports only on demand)
  const importers = [], dynamic = [];
  const STATIC = /(^|\n)\s*(import|export)\s[^;(]*?from\s*['"][^'"]*(world\/flank\/|\.\/flank\/)/;
  const ANY = /world\/flank\/|\.\/flank\//;
  const walk = (dir) => { for (const n of readdirSync(dir)) { const p = path.join(dir, n); if (statSync(p).isDirectory()) walk(p); else if (/\.m?js$/.test(n) && !/\.test\.m?js$/.test(n) && !p.includes(`${path.sep}flank${path.sep}`)) { const src = readFileSync(p, 'utf8'); if (STATIC.test(src)) importers.push(path.relative(ROOT, p)); else if (ANY.test(src)) dynamic.push(path.relative(ROOT, p)); } } };
  walk(path.join(ROOT, 'src'));
  row('DF11-memory', '<= 18 MB resident, <= 14 MB shipped, fetched with the look, 0 bytes in the first load',
    resident <= 18e6 && shipped <= 14e6 && deferred && importers.length === 0,
    { shippedMB: r2(shipped / 1e6), residentMB: r2(resident / 1e6), geometryMB: r2(L.stats.geometryBytes / 1e6), textureMB: r2(L.stats.textureBytes / 1e6), boilersMB: r2((L.stats.boilers?.bytes ?? 0) / 1e6), deferredSet: deferred, bootImporters: importers, dynamicImporters: dynamic });
}

/* DF5: the Boilers (M4 build-out) */
{
  const B = await import('../../src/world/flank/boilers.js');
  const wet = B.CAVES.filter((c) => c.wet), dry = B.CAVES.find((c) => !c.wet);
  // a wet mouth is AT the waterline: its opening reaches under the still sea and the face it is cut in stands in the
  // shallows (its foot under the 1.1 m line)
  const atLine = wet.filter((c) => c.floor < 0 && heightAt(c.fx, c.z) < 1.1);
  // the swell's period, and the boom against the surge's peak: the system run at 60 steps a second for 3 minutes of
  // game time on a fake game (the engine's simulation clock), every event's time against the peak it belongs to
  const events = [];
  const ctx = { environment: { time: 13, timeFrozen: false, dayLengthSeconds: 1800 }, engine: { simTime: 0 }, events: { emit: (n, e) => events.push({ n, e, at: ctx.engine.simTime }) }, game: { systems: [] }, terrain: { getHeight: heightAt } };
  // the system alone (no meshes): the same code buildBoilers pushes
  let last = null;
  for (let k = 0; k <= 180 * 60; k++) {
    ctx.engine.simTime = k / 60;
    const t = B.boilersClock(ctx);
    if (last != null && t > last) for (const b of B.boomTimes(last, t)) ctx.events.emit('boilers:boom', { mouth: b.mouth, t: b.t });
    last = t;
  }
  let worstLagMs = 0, worstPeakOff = 0;
  for (const ev of events) {
    worstLagMs = Math.max(worstLagMs, (ev.at - ev.e.t) * 1000);
    // the surge at the event's own time is at its peak (1.0) at that mouth
    worstPeakOff = Math.max(worstPeakOff, 1 - B.surgeAt(B.swellPhase(ev.e.t, ev.e.mouth)));
  }
  const perMouth = Object.fromEntries(wet.map((c) => [c.id, events.filter((e) => e.e.mouth === c.id).length]));
  // the dry cave: its floor (the island's ground, which she walks) from the mouth to its back: the steepest step (bar: the
  // player's slide limit, src/entities/player.js SLIDE_DEG 50) and the least headroom under the arch over the first 2 m
  let steep = 0, head = Infinity;
  for (let d = 0; d < dry.D; d += 0.25) {
    const a = heightAt(dry.x + d, dry.z), b = heightAt(dry.x + d + 0.25, dry.z);
    steep = Math.max(steep, (Math.atan2(Math.abs(b - a), 0.25) * 180) / Math.PI);
    if (d <= 2) head = Math.min(head, dry.top - a);
  }
  const G = B.headlandGeometry(heightAt);
  row('DF5-boilers', '>= 2 cave mouths at the waterline; the swell on a period, the boom with it (<= 100 ms); a dry cave she walks into; no water volume',
    atLine.length >= 2 && B.SWELL.period > 0 && worstLagMs <= 100 && worstPeakOff < 1e-6 && Object.values(perMouth).every((n) => n >= 14) && steep <= 50 && head >= 1.9,
    { wetMouthsAtLine: atLine.map((c) => c.id), periodS: B.SWELL.period, offsets: B.SWELL.offsets, booms3min: perMouth, worstEventLagMs: r2(worstLagMs), worstPeakOff: r2(worstPeakOff),
      dryCave: { depthM: dry.D, floorSteepestDeg: r2(steep), headroomFirst2M: r2(head) }, caveDepthsM: B.CAVES.map((c) => r2(c.D)), headland: { vertices: G.vertices, triangles: Object.values(G.idx).reduce((s, a) => s + a.length / 3, 0), shelfM: r2(G.shelfMax) },
      waterVolumes: 'none added (the swell is a drawn sheet; the game\'s sea and pools are unchanged)' });
}

/* DF9 (the Boilers' part): the headland is solid, and the dry cave is reached on foot (M4 build-out) */
{
  const B = await import('../../src/world/flank/boilers.js');
  const { Collision } = await import('../../src/core/collision.js');
  const C = new Collision({ terrain: { getHeight: heightAt } });
  const tex = { strataA: null, strataN: null, groundA: null, groundN: null };
  const L = B.buildBoilers({ terrain: { getHeight: heightAt }, collision: C }, tex);
  const STEP_UP = 0.55, STAND = { filter: (c) => ['ruin', 'tent', 'tower', 'landmark', 'prop'].includes(c.kind) };   // player.js STEP_UP, STANDABLE
  // the floor under her as the player reads it (src/entities/player.js _sampleGround): the ground, or a standable top
  // between her feet and one step up
  const floor = (x, z, fromY) => {
    let gy = heightAt(x, z);
    const top = fromY + STEP_UP, r = C.raycast(x, top, z, 0, -1, 0, STEP_UP + 1.4, STAND);
    if (r && r.hit) { const sy = top - r.t; if (sy > gy + 0.05 && sy <= top) gy = sy; }
    return gy;
  };
  // the walk: B10 on the rise's top, down the rise to the gully's head, down the gully onto the shelf, south along the
  // shelf, into the dry cave. Every 0.25 m: the rise (<= the slide limit's 50 deg, none over one step), the drop (no
  // fall over 0.6 m) where a step is on the rock or leaves it, and nothing blocking at her knee or chest between the two points
  const D = B.CAVES.find((c) => !c.wet), G = B.HEADLAND.gully;
  // along the shelf: its middle, from the gully's foot to 2.5 m short of the cave, then into the cave's mouth
  const mid = (z) => { const sh = B.shelfAt(z, heightAt); return [(sh.x0 + sh.x1) / 2, z]; };
  const pts = [[B10.x, B10.z], [-418, G.z], [-436, G.z], ...[G.z, G.z - 2, G.z - 4, G.z - 6, D.z + 2.5].map(mid), [D.x + 1.2, D.z]];
  let y = heightAt(pts[0][0], pts[0][1]), worstRise = 0, worstDrop = 0, blocked = 0, steps = 0, onRock = 0, rockRise = 0, rockDrop = 0, wasRock = false;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
    for (let i = 1; i <= n; i++) {
      const x0 = ax + ((bx - ax) * (i - 1)) / n, z0 = az + ((bz - az) * (i - 1)) / n, x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      const ny = floor(x, z, y);
      const d = ny - y, run = Math.hypot(x - x0, z - z0);
      const isRock = ny > heightAt(x, z) + 0.05, rockStep = isRock || wasRock;
      const rise = d > 0 ? (Math.atan2(d, run) * 180) / Math.PI : 0, drop = d < 0 ? -d : 0;
      worstRise = Math.max(worstRise, rise); worstDrop = Math.max(worstDrop, drop);
      if (rockStep) { rockRise = Math.max(rockRise, rise); rockDrop = Math.max(rockDrop, drop); }
      for (const h of [0.6, 1.2]) { const r = C.segmentCast({ x: x0, y: y + h, z: z0 }, { x, y: ny + h, z }); if (r?.hit) blocked++; }
      if (isRock) onRock++;
      wasRock = isRock;
      y = ny; steps++;
    }
  }
  // the face blocks: a level ray east from the sea at 4 m up, every 2 m along the face (outside the caves), hits rock
  let faceHits = 0, faceRays = 0;
  for (let z = B.HEADLAND.z[0] + 12; z <= B.HEADLAND.z[1] - 12; z += 2) {
    if (B.CAVES.some((c) => Math.abs(z - c.z) < c.half + 1) || Math.abs(z - G.z) < G.half + 1) continue;
    faceRays++;
    const r = C.raycast(B.faceFoot(z) - 10, 4, z, 1, 0, 0, 14);
    if (r?.hit) faceHits++;
  }
  // each wet cave is open: a level ray east into the mouth at 1 m over the sea runs at least 4 m past the face
  const open = B.CAVES.filter((c) => c.wet).map((c) => { const r = C.raycast(c.fx - 2, 1.4, c.z, 1, 0, 0, 30); return { id: c.id, clearM: r2((r?.hit ? r.t : 30) - 2) }; });
  L.dispose();
  const left = C.colliders.filter((c) => !c.dead).length;
  row('DF9-boilers', "the Boilers' headland is solid (its face blocks, each wet cave is open) and the dry cave is reached on foot from B10",
    blocked === 0 && rockRise <= 50 && rockDrop <= 0.6 && faceHits === faceRays && open.every((o) => o.clearM >= 4) && left === 0,
    { walk: { steps, onRockSteps: onRock, onRock: { worstRiseDeg: r2(rockRise), worstDropM: r2(rockDrop) }, island: { worstRiseDeg: r2(worstRise), worstDropM: r2(worstDrop), note: "the island's own ground at B10's knoll, not this look" }, blocked }, face: `${faceHits}/${faceRays}`, caves: open, collidersLeftAfterDispose: left });
}

/* DF6: the Muster's kit (M4 build-out) */
{
  const M = await import('../../src/world/flank/muster.js');
  const { LINES, TRIPODS, PEG_STRIDE_M } = await import('../../src/world/sites/muster-layout.js');
  const K = M.buildMuster({ terrain: { getHeight: heightAt } });
  // pegs as data and mesh: each instance's foot on its record (within 1 mm), the stride along each line
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  const pegs = LINES.flatMap((L) => L.pegs);
  let worstPeg = 0;
  pegs.forEach((g, i) => { K.pegs.getMatrixAt(i, m); p.setFromMatrixPosition(m); worstPeg = Math.max(worstPeg, Math.hypot(p.x - g.x, p.z - g.z)); });
  const strides = LINES.flatMap((L) => L.pegs.slice(1).map((g, i) => Math.hypot(g.x - L.pegs[i].x, g.z - L.pegs[i].z)));
  const strideOff = Math.max(...strides.map((d) => Math.abs(d - 0.8)));
  // nothing that reads as a fort or a war band's quarters: the kit is tripods, pegs and cords only, all under 2 m
  K.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(K.group);
  const tallest = r2(Math.max(TRIPODS[0].h, M.MUSTER_KIT.peg.up));
  K.dispose();
  row('DF6-muster', ">= 5 banded tripods; 3 pegged lines as data and mesh, pegs at 0.80 m; nothing built that reads as a fort or a war band's quarters",
    TRIPODS.length >= 5 && LINES.length === 3 && worstPeg <= 0.001 && strideOff <= 0.005 && PEG_STRIDE_M === 0.8 && tallest <= 2 && K.group.children.length === 3,
    { tripods: TRIPODS.length, lines: LINES.length, pegs: pegs.length, cords: K.stats.cords, worstPegOffM: r2(worstPeg), strideOffM: r2(strideOff), tallestM: tallest,
      pieces: ['tripods', 'pegs', 'cords'], kitBoxM: [r2(box.max.x - box.min.x), r2(box.max.y - box.min.y), r2(box.max.z - box.min.z)], triangles: K.stats.triangles });
}

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}\n      ${JSON.stringify(r.numbers)}`);
process.exitCode = rows.every((r) => r.pass) ? 0 : 1;
