#!/usr/bin/env node
/**
 * MISTFOLD'S PEOPLE ROWS IN NODE (Milestone 4, area C; brief §6 FP3 and FP4, and the build-out 4 behaviour rows: people
 * who look at Brea, greet her, answer a reticle, and never stand frozen or stare). No Chrome.
 *
 *   node tools/gates/people/mistfold-rows.mjs            one line per row and a JSON block; exit 1 on a FAIL
 *   import { mistfoldRows } from './mistfold-rows.mjs'   (src/world/npc/people/fogcatchers.test.mjs asserts them)
 *
 * The game's own code (src/world/npc/people/fogcatchers.js and ./cloudline/lookout.js) on a stand-in people system: a
 * person that walks at 0.55 m/s and records its clips, the island's heights, writing's real bark file.
 * What these rows cannot read: market day (no market-day schedule exists before "The Harp" is won: F76's), the cast
 * beyond Tavo (no other Fogcatcher is built), and FP4's sound (the whistle cue is the audio lane's).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const src = (p) => pathToFileURL(path.join(ROOT, 'src', p)).href;

/** A stand-in people system: spawn() gives a person whose walkTo moves at 0.55 m/s; it records clips. */
export function fakeSystem(ctx, heightAt) {
  const people = [];
  const sys = {
    ctx,
    async spawn(id, o) {
      const p = {
        id: o.id, archetype: id, spec: { height: 1.7, clips: {} }, yaw: 0, look: true,
        group: { position: { x: o.x, y: heightAt(o.x, o.z), z: o.z }, rotation: { y: 0 } },
        clip: null, walking: null, clips: [], showProps() {},
        play(name) { this.clip = name; this.clips.push(name); return 2; },
        walkTo(x, z, then) { this.walking = { x, z, then }; this.clip = 'Walk_Loop'; },
        stopWalk() { this.walking = null; },
      };
      people.push(p);
      return p;
    },
    despawn(p) { const i = people.indexOf(p); if (i >= 0) people.splice(i, 1); p.gone = true; },
  };
  const step = (dt) => {
    for (const p of people) {
      if (!p.walking) continue;
      const g = p.group.position, w = p.walking, d = Math.hypot(w.x - g.x, w.z - g.z), s = 0.55 * dt;
      if (d <= s) { g.x = w.x; g.z = w.z; const t = w.then; p.walking = null; if (t) t(p); }
      else { g.x += (w.x - g.x) / d * s; g.z += (w.z - g.z) / d * s; p.yaw = Math.atan2(w.x - g.x, w.z - g.z); }
    }
  };
  return { sys, people, step };
}

export async function mistfoldRows() {
  const FC = await import(src('world/npc/people/fogcatchers.js'));
  const LK = await import(src('world/npc/people/cloudline/lookout.js'));
  const { WORK_CLIPS } = await import(src('world/npc/people/routines.js'));
  const { HUT_LOOKS, HUT_KIT } = await import(src('world/settlements/mistfold-huts.js'));
  const { GOAT_FOLD } = await import(src('world/blockout/places.js'));
  const { heightAt } = await import(src('world/island/recipe.js'));
  const THREE = await import('three');
  const barks = JSON.parse(readFileSync(path.join(ROOT, 'src/game/text/barks/mistfold.json'), 'utf8'));
  const rows = [];
  const row = (id, name, bar, value, pass, note) => rows.push({ id, row: name, bar, value, pass: pass === null ? null : !!pass, ...(note ? { note } : {}) });
  const C = FC.MISTFOLD_CENTRE;
  const stand = async (her, extra = {}) => {
    const events = [], subs = [];
    const ctx = { player: { position: her }, params: new Map(), events: { emit: (n, p) => events.push({ n, p }) }, systemsGame: { present: { subtitle: (l, who) => subs.push({ l, who }) } }, ...extra };
    const F = fakeSystem(ctx, heightAt);
    const M = new FC.MistfoldPeople(F.sys);
    M.setBarks(barks);
    M.update(0.1);
    await new Promise((r) => setTimeout(r, 0));
    return { ctx, M, ...F, events, subs, p: M.person('tavo') };
  };

  // ---- FP3, plain day: two game hours (3,600 s of play) with her about the street
  {
    const her = { x: C.x + 20, z: C.z };
    const S = await stand(her);
    const p = S.p, g = p.group.position;
    const P = FC.tavoPlaces();
    let changes = 0, last = null, still = 0, worstStill = 0, noClip = 0, inside = 0, prev = { x: g.x, z: g.z };
    const acts = new Set();
    const dt = 0.1;
    for (let t = 0; t < 3600; t += dt) {
      // she walks the street end to end and back every 4 minutes (in and out of his look and his greeting)
      const u = (t % 240) / 240, w = u < 0.5 ? u * 2 : 2 - u * 2;
      her.x = 203 + (238 - 203) * w; her.z = C.z + 1.2;
      S.step(dt); S.M.update(dt);
      const W = p._fogWork, now = p.walking ? 'walk' : W ? W.act : null;
      if (!p.clip) noClip++;
      if (now && now !== 'walk' && now !== last) { if (last) changes++; last = now; acts.add(now); }
      const moved = Math.hypot(g.x - prev.x, g.z - prev.z); prev = { x: g.x, z: g.z };
      if (moved < 1e-4 && !WORK_CLIPS.has(p.clip)) { still += dt; worstStill = Math.max(worstStill, still); } else still = 0;
      // in collision: inside a hut's wall (but the archive's door step), the fold's wall, or the counter's box
      for (const h of HUT_LOOKS) if (Math.hypot(g.x - h.x, g.z - h.z) < HUT_KIT.r * h.s - (h.id === 'hut-5' ? 0.3 : 0) - 0.05) inside++;
      if (Math.hypot(g.x - GOAT_FOLD.x, g.z - GOAT_FOLD.z) < GOAT_FOLD.r) inside++;
      const B = P.counterBox; if (Math.abs(g.x - B.x) < B.hw && Math.abs(g.z - B.z) < B.hd) inside++;
    }
    row('FP3-tavo', 'two game hours, plain day: he changes what he does 3+ times; never still over 90 s outside a work clip; 0 samples in collision; 0 in no clip (bind pose)', '>= 3; <= 90 s; 0; 0', { changes, acts: [...acts], worstStillS: +worstStill.toFixed(1), inCollision: inside, noClip, greets: S.M.stats.greets, looks: S.M.stats.looks, clips: [...new Set(p.clips)] }, changes >= 3 && worstStill <= 90 && inside === 0 && noClip === 0);
    row('FP3-market', 'two game hours, market day', 'as plain day', 'no market-day schedule exists (F76, after "The Harp")', null, 'NOT MEASURED: market day is wave 4 of the brief');
    row('FP3-cast', 'the cast: every person in Mistfold', 'each as Tavo', 'Tavo is the only Fogcatcher built (no netter, Nesra, apprentice or Vaulter GLB)', null, 'NOT MEASURED: their looks are not built');
  }

  // ---- looks at her, does not stare; greets her once; answers a reticle
  {
    const her = { x: C.x + 30, z: C.z };
    const S = await stand(her);
    const p = S.p, g = p.group.position;
    // wait until he is at work, then she comes and stands 2.5 m in front of him for 120 s
    let k = 0; while ((!p._fogWork || p.walking) && k++ < 2000) { S.step(0.1); S.M.update(0.1); }
    const at0 = { x: g.x, z: g.z }, f = p.yaw;
    her.x = g.x + Math.sin(f) * 2.5; her.z = g.z + Math.cos(f) * 2.5;
    const w0 = p._fogWork ? p._fogWork.t : 0;
    let look = 0, worst = 0, looked = 0, heldWork = null;
    for (let t = 0; t < 120; t += 0.1) {
      S.step(0.1); S.M.update(0.1);
      // she follows him at 2.5 m when he walks on (she keeps him in reach)
      if (Math.hypot(g.x - at0.x, g.z - at0.z) > 0.2) { her.x = g.x + 2.0; her.z = g.z + 1.5; }
      if (p.look) { look += 0.1; looked += 0.1; worst = Math.max(worst, look); } else look = 0;
      if (heldWork === null && p._aware?.react?.kind === 'greet' && p._aware.react.t > 2) heldWork = +(p._fogWork ? p._fogWork.t - w0 : NaN).toFixed(2);
    }
    const greets = S.subs.filter((s) => s.who === 'TAVO');
    const tavoLines = barks.sets.find((x) => x.id === 'tavo').lines.map((l) => l.join(' '));
    row('B-look', 'she stands by him for 2 min: he looks up at her and back to his work, never a stare', 'longest look <= 4.5 s; looks > 0', { lookedS: +looked.toFixed(1), longestLookS: +worst.toFixed(1) }, worst <= 4.5 && looked > 0);
    row('B-greet', 'he greets her (a nod and one line of his own set) once, not again inside 150 s; his work\'s clock holds while he does', '1 greeting; the line is his; the clock held', { greetings: greets.length, line: greets[0]?.l?.join(' ') || null, workClockAt2sIntoGreeting: heldWork }, greets.length === 1 && tavoLines.includes(greets[0].l.join(' ')) && (heldWork === 0 || Number.isNaN(heldWork) === false && heldWork <= 0.11));
    // a reticle on him: a camera 12 m off looking at his chest, combat saying the reticle is on a person
    const cam = { matrixWorld: new THREE.Matrix4() };
    const eye = new THREE.Vector3(g.x + 12, heightAt(g.x + 12, g.z) + 1.6, g.z), chest = new THREE.Vector3(g.x, g.y + 1.2, g.z);
    cam.matrixWorld.lookAt(eye, chest, new THREE.Vector3(0, 1, 0)); cam.matrixWorld.setPosition(eye);
    S.ctx.camera = cam; S.ctx.combat = { reticleOnPerson: true };
    her.x = eye.x; her.z = eye.z;
    let answered = null, n = 0;
    const at = [];
    for (let t = 0; t < 30; t += 0.1) {
      // the camera keeps him on the reticle wherever he walks
      eye.set(g.x + 12, heightAt(g.x + 12, g.z) + 1.6, g.z); chest.set(g.x, g.y + 1.2, g.z);
      cam.matrixWorld.lookAt(eye, chest, new THREE.Vector3(0, 1, 0)); cam.matrixWorld.setPosition(eye); her.x = eye.x; her.z = eye.z;
      S.step(0.1); S.M.update(0.1);
      if (p._aware?.react?.kind === 'aim' && p._aware.react.t < 0.11) { n++; at.push(+t.toFixed(1)); if (answered === null) answered = +t.toFixed(1); }
    }
    const gaps = at.slice(1).map((v, i) => +(v - at[i]).toFixed(1));
    row('B-aim', 'a reticle held on him (the bow lowers): he turns to her and shakes his head, then goes on; never more than once in 12 s', 'first answer <= 0.3 s; every gap >= 12 s; >= 2 in 30 s', { firstAnswerS: answered, answers: at, gapsS: gaps, clip: p.clips.includes('Idle_No_Loop') }, answered !== null && answered <= 0.3 && n >= 2 && gaps.every((x) => x >= 12));
  }

  // ---- FP4 the lookout
  {
    const res = {};
    let ok = true;
    for (const [name, bank, d, expect] of [['80m-clear', false, 79, true], ['85m-clear', false, 85, false], ['39m-bank', true, 39, true], ['45m-bank', true, 45, false]]) {
      const her = { x: C.x + 10, z: C.z };
      const S = await stand(her, { environment: { inBank: () => bank } });
      const p = S.p, g = p.group.position;
      const m = { kind: 'sickle', alive: true, position: { x: g.x + 200, y: 0, z: g.z } };
      S.ctx.machines = { list: [m] };
      for (let t = 0; t < 2; t += 0.1) { S.step(0.1); S.M.update(0.1); }
      // it walks in from 200 m along a line to `d` m and stands there 60 s
      let whistleAt = null, inAt = null, calls = 0;
      for (let t = 0; t < 80; t += 0.05) {
        const want = Math.max(d, 200 - t * 6);
        m.position.x = g.x + want; m.position.z = g.z;
        if (inAt === null && want <= (bank ? 40 : 80)) inAt = t;
        S.step(0.05); S.M.update(0.05);
        const ws = S.events.filter((e) => e.n === 'netter:whistle');
        if (ws.length > calls) { calls = ws.length; if (whistleAt === null) whistleAt = t; }
      }
      const ev = S.events.find((e) => e.n === 'netter:whistle')?.p || null;
      const delay = whistleAt !== null && inAt !== null ? +(whistleAt - inAt).toFixed(2) : null;
      // it goes: past 100 m for 10 s, then the all-clear
      for (let t = 0; t < 20; t += 0.1) { m.position.x = g.x + 150; S.step(0.1); S.M.update(0.1); }
      const clear = S.events.some((e) => e.n === 'netter:all-clear');
      const back = !!p._fogWork || !!p.walking;
      res[name] = { whistles: calls, delayS: delay, withinS: ev?.withinS ?? null, standIn: ev?.standIn ?? null, who: ev?.who ?? null, allClear: clear, backToWork: back, subtitle: S.subs.find((s) => s.who === ev?.who)?.l?.join(' ') || null };
      ok = ok && (expect ? calls === 1 && delay !== null && delay <= 3 && clear && back : calls === 0);
    }
    row('FP4', 'a Fogcatcher whistles within 3 s of an Instrument inside 80 m (40 m inside the bank), once, and the all-clear when it goes', 'within 3 s; once; none outside the range', res, ok, 'the caller is Tavo standing in for a Fog-Netter (standIn true): no netter is built');
    row('FP4-cue', 'the whistle is the Harp notes\' whistle cue as a different pattern', 'one cue', 'no whistle cue exists in src/audio (the Harp\'s notes are subtitles)', null, 'NOT MEASURED: the audio lane\'s');
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = await mistfoldRows();
  for (const r of rows) console.log(`${r.pass === null ? 'N/M ' : r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(12)} ${typeof r.value === 'string' ? r.value : JSON.stringify(r.value)}`);
  console.log(JSON.stringify(rows, null, 1));
  process.exit(rows.some((r) => r.pass === false) ? 1 : 0);
}
