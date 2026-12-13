#!/usr/bin/env node
/**
 * THE LEVELERS' ROWS IN NODE (Milestone 4, area C; brief §6 FP3 for the Levelers, FP5, FP6, FP7, FP8). No Chrome.
 *
 *   node tools/gates/people/levelers-rows.mjs            prints one line per row and a JSON block; exit 1 on a FAIL
 *   import { levelerRows } from './levelers-rows.mjs'    (src/world/npc/people/levelers/levelers.test.mjs asserts them)
 *
 * Every row runs the game's own code: the records (src/world/npc/people/leveler.js), their day (levelers/day.js), the
 * system that streams them, sweeps arrows against their lamps and tells the world (levelers/index.js, with a stand-in
 * context: no scene, the island's heights, a stand-in arrow list flown under gravity), and the grey figure
 * (leveler-grey.js, for where the lamp is).
 *
 * What these rows cannot read (each says so in its row): FP7's second half, "the Screed it leads loses its line within
 * 2.0 s", needs a Screed on a line (muster-layout.js names none yet: `lineFor` is null for every Screed); and the page's
 * half of FP5 (the reticle in the real game) is a page row.
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const src = (p) => pathToFileURL(path.join(ROOT, 'src', p)).href;

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A stand-in game context for the Levelers' system: events logged, the island's heights, a stand-in arrow list. */
function fakeCtx(her) {
  const events = [];
  return {
    events: { emit: (name, p) => events.push({ name, p }) },
    player: { position: her },
    combat: { arrows: { list: [] } },
    params: new Map(),
    _events: events,
  };
}

/** Every import of a file (static and dynamic, relative only), resolved, followed recursively. */
function importGraph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const rel = m[1] || m[2];
    const to = path.resolve(path.dirname(file), rel);
    if (existsSync(to)) importGraph(to, seen);
  }
  return seen;
}

export async function levelerRows() {
  const LV = await import(src('world/npc/people/leveler.js'));
  const DY = await import(src('world/npc/people/levelers/day.js'));
  const SYS = await import(src('world/npc/people/levelers/index.js'));
  const PS = await import(src('combat/persons.js'));
  const ML = await import(src('world/sites/muster-layout.js'));
  const { heightAt } = await import(src('world/island/recipe.js'));
  const rows = [];
  const row = (id, name, bar, value, pass, note) => rows.push({ id, row: name, bar, value, pass: pass === null ? null : !!pass, ...(note ? { note } : {}) });

  // ---- FP5 data: every Leveler the Muster stands
  {
    const her = { x: SYS.MUSTER_CENTRE.x + 30, z: SYS.MUSTER_CENTRE.z };
    const ctx = fakeCtx(her);
    const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1);
    const all = [...S.list, S.isk].filter(Boolean);
    const bad = all.filter((r) => /attack|health|"hp"|maxHealth|damage/i.test(JSON.stringify({ ...r, day: undefined, grey: undefined, group: undefined })) || r.weapon !== null || !PS.isPerson(r));
    row('FP5-data', 'no attack table, no health field, no weapon; isPerson true (every Leveler at the Muster, and Isk)', '0 of n bad', { people: all.map((r) => r.id), bad: bad.length }, all.length === 4 && bad.length === 0);
    S.dispose();
    const left = S.list.length;
    row('FP5-gone', 'a Leveler that leaves is no longer a person anyone can aim at', '0 registered after despawn', { registered: left }, left === 0);
  }

  // ---- FP5 aim + Row 0's lamp angle: a reticle on the body lowers the bow; the lamp is aimable from 20 m
  {
    const R = rng(77);
    const her = { x: SYS.MUSTER_CENTRE.x + 30, z: SYS.MUSTER_CENTRE.z };
    const ctx = fakeCtx(her);
    const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1);
    let lowered = 0, lampFree = 0, lampFreeHeld = 0, n = 0;
    const angles = [];
    for (let k = 0; k < 10; k++) {
      // a moment of its day, she 20 m off on a random bearing
      for (let s = 0, T = 3 + R() * 30; s < T; s += 0.1) S.update(0.1);
      const r = S.byId('leveler-1'), g = r.position, a = R() * Math.PI * 2;
      const eye = { x: g.x + Math.cos(a) * 20, z: g.z + Math.sin(a) * 20 }; eye.y = heightAt(eye.x, eye.z) + 1.55;
      her.x = eye.x; her.z = eye.z;
      // on the body: chest height
      const body = { x: g.x, y: g.y + 1.2, z: g.z };
      const hb = PS.personOnRay(eye, { x: body.x - eye.x, y: body.y - eye.y, z: body.z - eye.z });
      if (hb && PS.bowLowersOn(hb.person)) lowered++;
      // on the lamp: the reticle there does not lower the bow (pad 0), and stays clear once lowered (pad 0.25)
      const L = S.lampAt('leveler-1');
      const d = { x: L.x - eye.x, y: L.y - eye.y, z: L.z - eye.z };
      if (!PS.personOnRay(eye, d, 60, 0)) lampFree++;
      if (!PS.personOnRay(eye, d, 60, 0.25)) lampFreeHeld++;
      // the angle between the lamp and the body's axis seen from her (deg)
      const ax = { x: body.x - eye.x, y: body.y - eye.y, z: body.z - eye.z };
      const cos = (d.x * ax.x + d.y * ax.y + d.z * ax.z) / (Math.hypot(d.x, d.y, d.z) * Math.hypot(ax.x, ax.y, ax.z));
      angles.push(+(Math.acos(Math.min(1, cos)) * 57.2958).toFixed(2));
      n++;
    }
    row('FP5-aim', 'a reticle on a Leveler\'s body lowers the bow (20 m, 10 bearings, through its day)', '10 of 10', `${lowered} of ${n}`, lowered === 10);
    row('R0-lamp-angle', 'Row 0: the staff lamp aimable at 20 m while a reticle on the body lowers the bow', 'recorded; lamp clear of the body volume 10 of 10', { clear: `${lampFree} of ${n}`, clearOnceLowered: `${lampFreeHeld} of ${n}`, degFromBody: angles }, lampFree === 10, lampFreeHeld < 10 ? 'with the bow already lowered (the 0.25 m hold pad) the lamp reads as the body in some poses: she must raise the bow off the body first' : null);
    S.dispose();
  }

  // ---- FP6 the stride on the Muster's own ground and on a 10 deg slope; the staff planted every second step
  {
    const out = {};
    let ok = true;
    for (const [name, ground, line] of [
      ['muster', heightAt, ML.LINES[1]],
      ['slope10', (x, z) => 50 + (x + 305) * Math.tan((10 * Math.PI) / 180), ML.LINES[1]],
    ]) {
      const rec = LV.makeLeveler(`fp6-${name}`, { x: line.pegs[0].x, z: line.pegs[0].z });
      const D = new DY.LevelerDay(rec, { line, tripods: [], home: { x: 0, z: 0 }, groundAt: ground, seed: 3 });
      // the walk's foot falls, and the staff's foot in the world while it is planted
      const strides = [], plants = [], planted = [];
      let lastI = -1, walk = null, plantAt = null, drift = 0;
      for (let t = 0; t < 200 && strides.length < 50; t += 1 / 60) {
        D.update(1 / 60, null);
        const W = D.walk;
        if (W !== walk) { walk = W; lastI = -1; plantAt = null; }
        if (D.state === 'walk' && D.walkWhat === 'line' && W.i !== lastI) {
          if (lastI >= 0) { const a = W.steps[W.steps.length - 2], b = W.steps[W.steps.length - 1]; strides.push(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)); }
          if (W.steps[W.steps.length - 1].staff) plants.push(W.i);
          lastI = W.i;
        }
        // the staff's foot (from the pose): planted means it does not move over the ground
        const P = D.pose(), h = rec.heading;
        const fx = rec.position.x + Math.sin(h) * (P.staff.foot + 0.3) + Math.cos(h) * 0.3, fz = rec.position.z + Math.cos(h) * (P.staff.foot + 0.3) - Math.sin(h) * 0.3;
        const isPlanted = D.state === 'walk' && P.staff.lift === 0 && P.phase < 0.5 && P.stride > 0;
        if (isPlanted) { if (!plantAt) plantAt = { x: fx, z: fz }; drift = Math.max(drift, Math.hypot(fx - plantAt.x, fz - plantAt.z)); planted.push(1); } else plantAt = null;
      }
      const gaps = [...new Set(plants.slice(1).map((v, k) => v - plants[k]).filter((g) => g > 0))];
      out[name] = { steps: strides.length, min: +Math.min(...strides).toFixed(4), max: +Math.max(...strides).toFixed(4), staffGaps: gaps, plantedFootDriftM: +drift.toFixed(3) };
      ok = ok && strides.length >= 50 && strides.every((s) => Math.abs(s - LV.LEVELER.strideM) <= 0.02) && gaps.length === 1 && gaps[0] === 2 && drift <= 0.05;
      LV.removeLeveler(rec);
    }
    row('FP6', 'the stride 0.80 m +-0.02 over 50 steps on the flat Muster and on a 10 deg slope; the staff planted every second step (and still while planted)', '0.78-0.82; staff gap 2; planted foot drift <= 0.05 m', out, ok);
  }

  // ---- FP7 the staff lamp: one arrow darkens it, 10 of 10 from 20 m; it stops, lowers the staff and walks back
  {
    const R = rng(4242);
    let darkened = 0, stopped = 0, loweredOk = 0, home = 0, trials = 0, others = 0, linesTouched = 0, ledHits = 0;
    const times = [];
    const V = await import('three');
    /** One trial: her arrow at the lamp from 20 m, aimed at where the lamp will be (`aim` 'true': read off a twin of the
     * system run ahead by the flight time; 'walk': led by the lamp's travel over the staff's 1.5 s rock, as a player
     * leads a walker). Returns { r, ctx, S, darkAt }. */
    const trial = async (k, aim, T0, a) => {
      const mk = () => { const her = { x: SYS.MUSTER_CENTRE.x + 30, z: SYS.MUSTER_CENTRE.z }; const ctx = fakeCtx(her); const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1); return { her, ctx, S }; };
      const A = mk(), B = mk();
      const id = ['leveler-1', 'leveler-2', 'leveler-3'][k % 3];
      for (let s = 0; s < T0; s += 1 / 30) { A.S.update(1 / 30); B.S.update(1 / 30); }
      const r = A.S.byId(id), g = r.position;
      for (const X of [A, B]) { X.her.x = g.x + Math.cos(a) * 20; X.her.z = g.z + Math.sin(a) * 20; }
      const eye = { x: A.her.x, y: heightAt(A.her.x, A.her.z) + 1.55, z: A.her.z };
      const speed = 62;
      let T;
      if (aim === 'true') {
        // the twin, run ahead by the flight time (two refinements of the distance)
        let tf = Math.hypot(A.S.lampAt(id).x - eye.x, A.S.lampAt(id).z - eye.z) / speed, P = null;
        for (let it = 0; it < 2; it++) {
          const C = mk(); for (const X of [C]) { X.her.x = A.her.x; X.her.z = A.her.z; }
          for (let s = 0; s < T0; s += 1 / 30) C.S.update(1 / 30);
          for (let s = 0; s < tf; s += 1 / 60) C.S.update(1 / 60);
          P = C.S.lampAt(id); C.S.dispose();
          tf = Math.hypot(P.x - eye.x, P.z - eye.z) / speed;
        }
        T = { x: P.x, y: P.y + 0.5 * 9.8 * tf * tf, z: P.z };
      } else {
        const L0 = A.S.lampAt(id); for (let s = 0; s < 1.5; s += 1 / 30) A.S.update(1 / 30); const L1 = A.S.lampAt(id);
        const tf = Math.hypot(L1.x - eye.x, L1.z - eye.z) / speed;
        T = { x: L1.x + (L1.x - L0.x) / 1.5 * tf, y: L1.y + 0.5 * 9.8 * tf * tf, z: L1.z + (L1.z - L0.z) / 1.5 * tf };
      }
      B.S.dispose();
      const dir = { x: T.x - eye.x, y: T.y - eye.y, z: T.z - eye.z }, n = Math.hypot(dir.x, dir.y, dir.z);
      // the arrow: its tail at her eye, flown under gravity (src/combat/arrows.js's 9.8)
      const arrow = { mode: 'fly', type: 'hunter', pos: new V.Vector3(eye.x, eye.y, eye.z), vel: new V.Vector3(dir.x / n * speed, dir.y / n * speed, dir.z / n * speed) };
      A.ctx.combat.arrows.list.push(arrow);
      let darkAt = null;
      for (let t = 0; t < 30; t += 1 / 60) {
        if (arrow.mode === 'fly') { arrow.vel.y -= 9.8 / 60; arrow.pos.addScaledVector(arrow.vel, 1 / 60); if (arrow.pos.y < heightAt(arrow.pos.x, arrow.pos.z)) arrow.mode = 'stuck'; }
        A.S.update(1 / 60);
        if (darkAt === null && r.day.dark) darkAt = t;
        if (darkAt !== null && r.day.state === 'home') break;
        if (darkAt === null && arrow.mode !== 'fly' && t > 1) break;
      }
      return { r, ctx: A.ctx, S: A.S, darkAt, id };
    };
    for (let k = 0; k < 10; k++) {
      const T0 = 2 + R() * 40, a = R() * Math.PI * 2;
      const before = JSON.stringify(ML.LINES);
      const { r, ctx, S, darkAt, id } = await trial(k, 'true', T0, a);
      trials++;
      const ev = ctx._events.filter((e) => e.name === 'staff-lamp:dark');
      if (r.day.dark && ev.length === 1 && ev[0].p.leveler === id && ev[0].p.line === r.line) darkened++;
      const st = r.day.log.map((x) => x.state);
      const iStop = st.lastIndexOf('stop');
      if (iStop >= 0 && st[iStop + 1] === 'lower') stopped++;
      if (r.day.low === 1) loweredOk++;
      if (r.day.state === 'home' && Math.hypot(r.position.x - SYS.HOME.x, r.position.z - SYS.HOME.z) < 1.0) home++;
      // nothing else changes: the other Levelers' lamps stay lit, no line record changes
      others += S.list.filter((q) => q !== r && q.day.dark).length;
      if (JSON.stringify(ML.LINES) !== before) linesTouched++;
      times.push({ id, darkS: darkAt === null ? null : +darkAt.toFixed(2), homeS: r.day.homeAt == null ? null : +(r.day.homeAt - (r.day.darkAt ?? 0)).toFixed(1) });
      S.dispose();
      const led = await trial(k, 'walk', T0, a);
      if (led.r.day.dark) ledHits++;
      led.S.dispose();
    }
    row('FP7-lamp', 'one arrow through the staff lamp darkens it, from 20 m (random bearing, its day under way)', '10 of 10', `${darkened} of ${trials}`, darkened === 10);
    row('FP7-lead', 'the same ten shots led as a player leads a walker (by its walk, not the staff\'s sway): how often they hit', 'recorded', `${ledHits} of ${trials}`, null, 'a difficulty reading, not a bar');
    row('FP7-leveler', 'the Leveler stops, lowers the staff and walks back to the Muster\'s gathering place; nothing else changes', '10 of 10 each; 0 other lamps; 0 line records changed', { stoppedThenLowered: stopped, lowered: loweredOk, home, otherLampsOut: others, lineRecordsChanged: linesTouched, times }, stopped === 10 && loweredOk === 10 && home === 10 && others === 0 && linesTouched === 0);
    const screeds = ML.LINES.filter((l) => l.screed).length;
    row('FP7-screed', 'the Screed it leads loses its line within 2.0 s (10 of 10)', '10 of 10', screeds ? 'not measured here' : 'no Screed holds a line (muster-layout.js: screed null on all three)', null, 'NOT MEASURED: the instruments lane names a Screed on a line and reads staff-lamp:dark');
  }

  // ---- FP3 for the Levelers: two game hours of the Muster
  {
    const her = { x: SYS.MUSTER_CENTRE.x + 25, z: SYS.MUSTER_CENTRE.z };
    const ctx = fakeCtx(her);
    const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1);
    const per = {};
    for (const r of S.list) per[r.id] = { changes: 0, last: r.day.state, still: 0, worstStill: 0, prev: { x: r.position.x, z: r.position.z }, nearTripod: Infinity, onCord: 0 };
    let close = Infinity;
    const dt = 0.1;
    // the cords of every other line: a Leveler never walks through one (it may walk along its own pegs)
    for (let t = 0; t < 3600; t += dt) {
      S.update(dt);
      for (const r of S.list) {
        const q = per[r.id], st = r.day.state;
        if (st !== q.last) { q.changes++; q.last = st; }
        const moved = Math.hypot(r.position.x - q.prev.x, r.position.z - q.prev.z);
        q.prev = { x: r.position.x, z: r.position.z };
        const working = st === 'sight' || st === 'read' || st === 'turn';
        if (moved < 1e-4 && !working) { q.still += dt; q.worstStill = Math.max(q.worstStill, q.still); } else q.still = 0;
        for (const T of ML.TRIPODS) q.nearTripod = Math.min(q.nearTripod, Math.hypot(r.position.x - T.x, r.position.z - T.z));
        for (const L of ML.LINES) {
          if (L.id === r.line) continue;
          const z = L.pegs[0].z, x0 = L.pegs[0].x, x1 = L.pegs[L.pegs.length - 1].x;
          if (r.position.x > x0 + 0.1 && r.position.x < x1 - 0.1 && Math.abs(r.position.z - z) < 0.15) q.onCord++;
        }
      }
      const W = S.isk ? [...S.list, S.isk] : S.list;
      for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) close = Math.min(close, Math.hypot(W[i].position.x - W[j].position.x, W[i].position.z - W[j].position.z));
    }
    const out = Object.fromEntries(Object.entries(per).map(([id, q]) => [id, { changes: q.changes, worstStillS: +q.worstStill.toFixed(1), nearestTripodM: +q.nearTripod.toFixed(2), samplesOnAnotherLinesCord: q.onCord }]));
    const ok = Object.values(per).every((q) => q.changes >= 3 && q.worstStill <= 90 && q.nearTripod >= 0.6 && q.onCord === 0) && close >= 0.7;
    row('FP3-levelers', 'two game hours at the Muster: each changes what it does 3+ times, never still over 90 s outside its work, never through a tripod or another line\'s cord, never into another Leveler', '>= 3; <= 90 s; tripod >= 0.6 m; 0 on a cord; >= 0.7 m apart', { ...out, closestTwoM: +close.toFixed(2) }, ok);
    S.dispose();
  }

  // ---- Brea on the line: it waits on its peg, never walks through her; it watches her but does not stare
  {
    const her = { x: SYS.MUSTER_CENTRE.x + 40, z: SYS.MUSTER_CENTRE.z + 40 };
    const ctx = fakeCtx(her);
    const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1);
    const r = S.byId('leveler-1');
    // she steps onto its line 3 pegs ahead of it and stands 20 s; then she stands 4 m off the line for 60 s
    let tries = 0;
    while ((r.day.state !== 'walk' || r.day.walkWhat !== 'line' || r.day.walk.i > r.day.walk.pegs.length - 6) && tries++ < 4000) S.update(0.05);
    const P = r.day.walk.pegs, i0 = r.day.walk.i;
    her.x = P[i0 + 3].x; her.z = P[i0 + 3].z;
    let nearest = Infinity, waited = 0;
    for (let t = 0; t < 20; t += 0.05) { S.update(0.05); nearest = Math.min(nearest, Math.hypot(r.position.x - her.x, r.position.z - her.z)); if (r.day.waiting) waited += 0.05; }
    const waitedOk = waited >= 15;
    her.z += 4;
    let stare = 0, worstStare = 0, looked = 0;
    for (let t = 0; t < 60; t += 0.05) { S.update(0.05); if (r.day.watching(her)) { stare += 0.05; looked += 0.05; worstStare = Math.max(worstStare, stare); } else stare = 0; }
    row('L-brea', 'she stands on its line: it stops on its peg and waits (never within 0.5 m of her); off the line it watches her a few seconds at a time', 'waits; nearest >= 0.5 m; longest look <= 4.5 s; looks > 0', { waitedS: +waited.toFixed(1), nearestM: +nearest.toFixed(2), lookedS: +looked.toFixed(1), longestLookS: +worstStare.toFixed(2) }, waitedOk && nearest >= 0.5 && worstStare <= 4.5 && looked > 0);
    S.dispose();
  }

  // ---- FP10 Isk: he stands at the Muster, never follows her, faces her when she comes, says nothing outside his scenes
  {
    const her = { x: SYS.MUSTER_CENTRE.x + 30, z: SYS.MUSTER_CENTRE.z };
    const ctx = fakeCtx(her);
    const S = new SYS.LevelerSystem(ctx); S.force = true; S.update(0.1);
    const I = S.isk, home = { x: I.position.x, z: I.position.z };
    let moved = 0, faced = 0, near = 0, worstLook = 0, look = 0;
    // she walks circles round him at 2-20 m for 10 minutes (in and out of his 10 m)
    for (let t = 0; t < 600; t += 0.1) {
      const r = 2 + 18 * (0.5 + 0.5 * Math.sin(t / 37)), a = t / 9;
      her.x = home.x + Math.cos(a) * r; her.z = home.z + Math.sin(a) * r;
      S.update(0.1);
      moved = Math.max(moved, Math.hypot(I.position.x - home.x, I.position.z - home.z));
      // faced: his BODY toward her (his hood glances away and back)
      if (r < 9) { near++; const off = Math.atan2(her.x - I.position.x, her.z - I.position.z) - I.heading; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.6) faced++; }
      if (I.day.watching(her) && r < 10) { look += 0.1; worstLook = Math.max(worstLook, look); } else look = 0;
    }
    const barks = ctx._events.filter((e) => /bark|subtitle|say/i.test(e.name)).length;
    row('FP10-isk', 'Isk stands at the Muster and never follows her; turns to her when she comes (10 min, she circles 2-20 m); no bark (he speaks only in his scenes)', 'moved <= 0.5 m; faced >= 80 % of near samples; longest look <= 4.5 s; 0 barks', { movedM: +moved.toFixed(3), facedShare: +(faced / Math.max(1, near)).toFixed(2), longestLookS: +worstLook.toFixed(1), barks, isPerson: PS.isPerson(I) }, moved <= 0.5 && faced / Math.max(1, near) >= 0.8 && worstLook <= 4.5 && barks === 0 && PS.isPerson(I), 'his lines (W4) are area F\'s quest scenes; his look is not built (the grey figure without staff or lamp)');
    S.dispose();
  }

  // ---- FP8 they never command: levelers/ imports nothing from src/instruments/
  {
    const files = ['index.js', 'day.js'].map((f) => path.join(ROOT, 'src/world/npc/people/levelers', f));
    const all = new Set();
    for (const f of files) for (const g of importGraph(f)) all.add(g);
    const inst = [...all].filter((f) => f.includes(`${path.sep}src${path.sep}instruments${path.sep}`)).map((f) => path.relative(ROOT, f));
    row('FP8', 'a Leveler never sets a Screed\'s target: levelers/ imports nothing from src/instruments/ (the whole import graph)', '0 files', { filesInGraph: all.size, intoInstruments: inst }, inst.length === 0);
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = await levelerRows();
  for (const r of rows) console.log(`${r.pass === null ? 'N/M ' : r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(14)} ${typeof r.value === 'string' ? r.value : JSON.stringify(r.value)}`);
  console.log(JSON.stringify(rows, null, 1));
  process.exit(rows.some((r) => r.pass === false) ? 1 : 0);
}
