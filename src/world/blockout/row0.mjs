#!/usr/bin/env node
/**
 * ROW 0 OF THE M4 BLOCKOUT (areas A, B and D; rule 29). Node only, no page: every place of the grey blockout measured on
 * the island recipe's ground (`heightAt`), and the walks between them found on the game's own walk grid (src/core/nav.js
 * WalkGrid: 0.5 m cells, steepest step 0.75, here with 1 m cells over the long boxes) with no colliders (the trees and
 * the grey shapes are not colliders yet).
 *
 *   node src/world/blockout/row0.mjs [--json <file outside the repo>]
 *
 * Each place prints its ground, its slope, and what the plan said where the blockout moved it. Each walk prints its
 * length, its time at the jog (5.0 m/s on flat; slopes are slower, so this is a floor), or "no way" with the reason.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { heightAt } from '../island/recipe.js';
import { WalkGrid } from '../../core/nav.js';
import { FOREST, FOREST_BAND, canopyTopAt, clearingAt, isCloudline, BOX } from '../cloudline/forest.js';
import { WINCHES, HARP_FRAME } from '../sites/fogharp-layout.js';
import { BASKETS, spanOf, RIDE_SPEED_MS, cableAt, CAR_DROP_M } from '../settlements/mistfold-baskets.js';
import { ANCHORS } from '../sites/pinned-layout.js';
import { LINES, TRIPODS } from '../sites/muster-layout.js';
import * as P from './places.js';
import { TRAILS, withTrails } from './trails.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const JOG = 5.0;
const R = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
export const slopeDeg = (x, z, e = 1.5) => {
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  return (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
};

/** The places, each with its ground and slope. */
export function places() {
  const out = [];
  const put = (group, id, x, z, extra = {}) => out.push({ group, id, x: R(x, 2), z: R(z, 2), ground: R(heightAt(x, z), 2), slope: R(slopeDeg(x, z)), ...extra });
  put('A', 'cloudline-edge (the way in)', 181.6, -145.8);
  for (const f of P.LANDING_FIELDS) put('A', f.id, f.x, f.z, { r: f.r });
  for (const f of P.FALLS) put('A', f.id, f.x, f.z, { h: f.h });
  put('B', 'harp-west-footing', HARP_FRAME.west.x, HARP_FRAME.west.z);
  put('B', 'harp-east-footing', HARP_FRAME.east.x, HARP_FRAME.east.z);
  for (const w of WINCHES) put('B', w.id, w.x, w.z);
  put('B', 'B7 (snapped)', P.BENCHMARKS.B7.x, P.BENCHMARKS.B7.z, { from: P.BENCHMARKS.B7.from });
  put('B', 'B8 (snapped)', P.BENCHMARKS.B8.x, P.BENCHMARKS.B8.z, { from: P.BENCHMARKS.B8.from });
  put('A', 'T4', 64, -320);
  for (const h of P.HUTS) put('B', h.id, h.x, h.z, { floor: h.floor });
  for (const n of P.NETS) put('B', n.id, n.x, n.z);
  put('B', 'goat-fold', P.GOAT_FOLD.x, P.GOAT_FOLD.z);
  put('B', 'cistern', P.CISTERN.x, P.CISTERN.z);
  put('B', 'counter', P.COUNTER.x, P.COUNTER.z);
  for (const b of BASKETS) for (const k of ['a', 'b']) put('B', `${b.id}-${k}`, b[k].x, b[k].z);
  for (const a of ANCHORS) out.push({ group: 'D', id: a.id, x: a.x, z: a.z, y: a.y, faces: R(((Math.atan2(a.normal.x, -a.normal.z) * 180) / Math.PI + 360) % 360, 0), steep: R((Math.acos(a.normal.y) * 180) / Math.PI, 0), seaEndX: a.seaEnd?.x, cableM: a.seaEnd ? R(Math.abs(a.x - a.seaEnd.x), 0) : null });
  for (const L of LINES) { const hs = L.pegs.map((p) => heightAt(p.x, p.z)); out.push({ group: 'D', id: L.id, pegs: L.pegs.length, ground: `${R(Math.min(...hs), 2)}-${R(Math.max(...hs), 2)}`, slope: R(Math.max(...L.pegs.map((p) => slopeDeg(p.x, p.z)))) }); }
  for (const t of TRIPODS) put('D', t.id, t.x, t.z);
  for (const m of P.BOILERS.mouths) put('D', m.id, m.x, m.z, { wet: m.wet });
  put('D', 'B10 (moved)', P.B10.x, P.B10.z, { from: P.B10.from });
  put('D', 'pinned-cliff site (B9)', -183, -103);
  put('D', 'T5', -133, -165);
  return out;
}

/** The forest's numbers (CL1's Node half). */
export function forestRow() {
  let area = 0, cov = 0;
  for (let x = BOX.x0; x <= BOX.x1; x += 1) for (let z = BOX.z0; z <= BOX.z1; z += 1) {
    const px = x + 0.5, pz = z + 0.5, h = heightAt(px, pz);
    if (h < FOREST_BAND.min || h > FOREST_BAND.max || !isCloudline(px, pz)) continue;
    area++;
    if (canopyTopAt(px, pz) > 0) cov++;
  }
  const T = FOREST.trees;
  const outBand = T.filter((t) => t.y < FOREST_BAND.min || t.y > FOREST_BAND.max).length;
  const inClear = T.filter((t) => clearingAt(t.x, t.z)).length;
  const onField = T.filter((t) => P.LANDING_FIELDS.some((f) => Math.hypot(t.x - f.x, t.z - f.z) < f.r + t.crownR)).length;
  return { trees: T.length, laurel: T.filter((t) => t.species === 'laurel').length, heather: T.filter((t) => t.species === 'heather').length,
    bandM2: area, coverPct: R((cov / area) * 100), outsideBand: outBand, inClearing: inClear, crownOverField: onField };
}

/** A walk on the game's walk grid between two points: length, time at the jog, or why not. */
export function walk(id, a, b, { cell = 1, pad = 40, trails = false } = {}) {
  const box = { id, x0: Math.min(a.x, b.x) - pad, z0: Math.min(a.z, b.z) - pad, x1: Math.max(a.x, b.x) + pad, z1: Math.max(a.z, b.z) + pad };
  const height = trails ? withTrails(heightAt) : heightAt;
  const g = new WalkGrid(box, { height, depth: null, colliders: () => [] }, { cell });
  g.build();
  const sa = g.blockedAt(a.x, a.z), sb = g.blockedAt(b.x, b.z);
  const p = g.path(a, b, { maxExpansions: 2e6 });
  if (!p) return { id, ok: false, why: `no way on the walk grid (start ${sa ? 'shut' : 'open'}, end ${sb ? 'shut' : 'open'}; ${g.stats.shut.slope} cells shut by slope)`, straightM: R(Math.hypot(b.x - a.x, b.z - a.z)) };
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z, height(p[i].x, p[i].z) - height(p[i - 1].x, p[i - 1].z));
  const end = p[p.length - 1];
  return { id, ok: true, m: R(L), s: R(L / JOG), straightM: R(Math.hypot(b.x - a.x, b.z - a.z)), endsOffM: R(Math.hypot(end.x - b.x, end.z - b.z), 2), legs: p.length - 1 };
}

export function walks() {
  const M = { x: 222, z: -261 };   // Mistfold's street
  const W = (w) => ({ x: w.x, z: w.z });
  const out = [];
  for (const w of WINCHES) out.push(walk(`Mistfold street -> ${w.id}`, M, W(w)));
  out.push(walk('Mistfold street -> B7', M, P.BENCHMARKS.B7));
  out.push(walk('Mistfold street -> B8', M, P.BENCHMARKS.B8));
  out.push(walk('Mistfold street -> T4 top', M, { x: 64, z: -320 }));
  out.push(walk('Harp (floor) -> barranco step 40', { x: 176, z: -229 }, { x: 204, z: -258 }));
  out.push(walk('Cloudline edge -> Harp east footing', { x: 181.6, z: -145.8 }, P.BENCHMARKS.B7));
  for (const b of BASKETS) out.push(walk(`Mistfold street -> ${b.id} end b`, M, b.b));
  for (const b of BASKETS) out.push(walk(`Harp floor -> ${b.id} end a`, { x: 176, z: -229 }, b.a));
  const Mu = { x: -297, z: -146 };
  out.push(walk('Muster -> Pinned Cliff foot', Mu, { x: -235, z: -110 }));
  out.push(walk('Muster -> B9 (cliff top)', Mu, { x: -190, z: -112 }));
  out.push(walk('Muster -> B10', Mu, P.B10, { cell: 1, pad: 60 }));
  out.push(walk('Muster -> dry cave', Mu, P.BOILERS.mouths.find((m) => !m.wet), { cell: 1, pad: 60 }));
  out.push(walk('Muster -> T5', Mu, { x: -133, z: -165 }));
  return out;
}

/**
 * The same walks that had no way on the bare ground, again with the trails' decks in place (./trails.js), on the walk
 * grid's own 0.5 m cells. The search box is each trail's own box plus 10 m, so the walk can follow the trail's switchbacks.
 */
export function trailWalks() {
  const M = { x: 222, z: -261 }, Hf = { x: 176, z: -229 }, Mu = { x: -297, z: -146 };
  const via = (ids, a, b) => {
    const xs = [a.x, b.x], zs = [a.z, b.z];
    for (const t of TRAILS.filter((t) => ids.includes(t.id))) for (const p of t.pts) { xs.push(p[0]); zs.push(p[2]); }
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  };
  const go = (id, ids, a, b) => {
    const bx = via(ids, a, b);
    // walk() pads round the two ends; here the box must hold the trail, so pad by the trail's reach past them
    const pad = 10 + Math.max(Math.min(a.x, b.x) - bx.x0, bx.x1 - Math.max(a.x, b.x), Math.min(a.z, b.z) - bx.z0, bx.z1 - Math.max(a.z, b.z), 0);
    return walk(`${id} (with ${ids.join(', ')})`, a, b, { cell: 0.5, pad, trails: true });
  };
  const W1 = WINCHES[0];
  return [
    go('Mistfold street -> winch-1', ['trail-winch-1'], M, W1),
    go('Mistfold street -> B8', ['trail-b8'], M, P.BENCHMARKS.B8),
    go('Mistfold street -> T4 top', ['trail-b8', 'trail-t4'], M, { x: 64, z: -320 }),
    go('Cloudline edge -> Harp east footing', ['trail-way-in'], { x: 181.6, z: -145.8 }, P.BENCHMARKS.B7),
    ...BASKETS.map((b) => go(`Harp floor -> ${b.id} end a`, [`trail-${b.id}-a`], Hf, b.a)),
    go('Muster -> B9 (cliff top)', ['trail-b9'], Mu, { x: -190, z: -112 }),
    go('Muster -> B10', ['trail-b10'], Mu, P.B10),
    go('Muster -> T5', ['trail-t5'], Mu, { x: -133, z: -165 }),
  ];
}

export function baskets() {
  return BASKETS.map((b) => {
    let clear = Infinity;
    for (let t = 0.05; t <= 0.95; t += 0.01) { const p = cableAt(b, t); clear = Math.min(clear, p.y - CAR_DROP_M - heightAt(p.x, p.z)); }
    const mid = cableAt(b, b.along);
    return { id: b.id, spanM: R(spanOf(b)), rideS: R(spanOf(b) / RIDE_SPEED_MS), carClearMinM: R(clear), carOverGroundAtRestM: R(mid.y - CAR_DROP_M - heightAt(mid.x, mid.z)), state: b.state, along: b.along };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const t0 = Date.now();
  const out = { places: places(), forest: forestRow(), baskets: baskets(), walks: walks(), trailWalks: trailWalks(), harp: HARP_FRAME };
  console.log('PLACES (ground m, slope deg)');
  for (const p of out.places) console.log(`  ${p.group} ${p.id}: ${p.ground ?? p.y} m${p.slope != null ? `, ${p.slope} deg` : ''}${p.faces != null ? `, faces ${p.faces}, ${p.steep} deg steep, cable ${p.cableM} m to the 1.1 m line` : ''}${p.floor != null ? `, floor ${p.floor}` : ''}${p.from ? ` (moved from ${p.from.x}, ${p.from.z})` : ''}`);
  console.log(`HARP: span ${HARP_FRAME.span} m on bearing ${HARP_FRAME.bearing}, beam at ${HARP_FRAME.beamY} m (footings ${HARP_FRAME.west.y} / ${HARP_FRAME.east.y} m)`);
  const f = out.forest;
  console.log(`FOREST: ${f.trees} trees (${f.laurel} laurel, ${f.heather} heather); ${f.coverPct} % of ${f.bandM2} m2 of band ground under a crown; ${f.outsideBand} outside the band, ${f.inClearing} in a clearing, ${f.crownOverField} crowns over a landing field`);
  for (const b of out.baskets) console.log(`BASKET ${b.id}: ${b.spanM} m, ${b.rideS} s at ${RIDE_SPEED_MS} m/s; car clears the ground by ${b.carClearMinM} m at least; at rest ${b.carOverGroundAtRestM} m up (${b.state}, along ${b.along})`);
  for (const w of out.walks) console.log(`WALK ${w.id}: ${w.ok ? `${w.m} m, ${w.s} s at the jog (straight line ${w.straightM} m)` : `FAIL ${w.why} (straight line ${w.straightM} m)`}`);
  for (const w of out.trailWalks) console.log(`TRAIL WALK ${w.id}: ${w.ok ? `${w.m} m, ${w.s} s at the jog, ends ${w.endsOffM} m from the place (straight line ${w.straightM} m)` : `FAIL ${w.why} (straight line ${w.straightM} m)`}`);
  console.log(`(${Date.now() - t0} ms)`);
  const i = process.argv.indexOf('--json');
  if (i > 0) {
    const j = process.argv[i + 1];
    if (path.resolve(j).startsWith(REPO + path.sep)) throw new Error('--json must be outside the repo');
    writeFileSync(j, JSON.stringify(out, null, 1));
  }
}
