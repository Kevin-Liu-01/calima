// Elder Tavo at Mistfold in Node (Milestone 4 wave 2, area C; brief §6 FP3 for one person, FP5; the persons seam).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MistfoldPeople, tavoPlaces, tavoLoop, MISTFOLD_CENTRE, SPAWN_R, DESPAWN_R, FOGCATCHER_FILES, TAVO_ANCHOR } from './fogcatchers.js';
import { HUTS, NETS, GOAT_FOLD, STREET } from '../../blockout/places.js';
import { HUT_LOOKS, HUT_KIT } from '../../settlements/mistfold-huts.js';
import { isPerson, bowLowersOn, personOnRay } from '../../../combat/persons.js';
import { WORK_CLIPS } from './routines.js';
import { PEOPLE_DIRS } from './ids.js';
import { heightAt } from '../../island/recipe.js';

const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);

/** Distance from p to the segment a-b (x, z). */
function segDist(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}
/** Every leg of the loop as straight segments, from each step's place through the next step's via points. */
function legs() {
  const L = tavoLoop(), out = [];
  for (let i = 0; i < L.length; i++) {
    const from = L[i].at, S = L[(i + 1) % L.length];
    const way = [from, ...(S.via || []), S.at];
    for (let k = 0; k + 1 < way.length; k++) out.push({ a: way[k], b: way[k + 1], to: S.act, from: k === 0 ? L[i].act : null });
  }
  return out;
}

test('his GLB loads from his people\'s folder, never at boot', () => {
  assert.equal(PEOPLE_DIRS.tavo, 'people/fogcatchers');
  // (M4 w7) with the Fogcatchers' shared people atlas, from the same folder
  assert.equal(PEOPLE_DIRS['atlas-hair-fogcatchers'], 'people/fogcatchers');
  assert.deepEqual([...FOGCATCHER_FILES], ['models/people/fogcatchers/tavo.glb', 'models/people/fogcatchers/atlas-hair-fogcatchers.glb']);
});

test('his places: on the street\'s flat strip; every walk keeps 1.5 m off every hut wall (the archive\'s door step 0.9 m), the goat fold (his walk to its wall 0.6 m), 0.5 m off the counter, 1 m off every net frame', () => {
  const P = tavoPlaces();
  const rows = [];
  let worst = { hut: Infinity, archive: Infinity, fold: Infinity, foldWork: Infinity, counter: Infinity, net: Infinity, slopeDeg: 0 };
  for (const g of legs()) {
    for (const h of HUT_LOOKS) { const d = segDist(h, g.a, g.b) - HUT_KIT.r * h.s; if (h.id === 'hut-5') worst.archive = Math.min(worst.archive, d); else worst.hut = Math.min(worst.hut, d); }
    // the counter's box, sampled along the leg
    { const B = P.counterBox, L0 = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z), m = Math.max(1, Math.ceil(L0 / 0.1));
      for (let k = 0; k <= m; k++) { const x = g.a.x + (g.b.x - g.a.x) * k / m, z = g.a.z + (g.b.z - g.a.z) * k / m; const dx = Math.max(0, Math.abs(x - B.x) - B.hw), dz = Math.max(0, Math.abs(z - B.z) - B.hd); worst.counter = Math.min(worst.counter, Math.hypot(dx, dz)); } }
    // (build-out 4) the walks to and from his place at the fold's wall come to it: measured as their own row
    if (g.to === 'fold' || g.from === 'fold') worst.foldWork = Math.min(worst.foldWork, segDist(GOAT_FOLD, g.a, g.b) - GOAT_FOLD.r);
    else worst.fold = Math.min(worst.fold, segDist(GOAT_FOLD, g.a, g.b) - GOAT_FOLD.r);
    // a net frame is a 4 m line along x at its z; the leg's nearest approach to it, sampled
    for (const n of NETS) for (let k = 0; k <= 20; k++) { const q = { x: n.x - n.w / 2 + (n.w * k) / 20, z: n.z }; worst.net = Math.min(worst.net, segDist(q, g.a, g.b)); }
    // the ground along it, every 0.5 m: its steepest step
    const L = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z), n = Math.max(1, Math.ceil(L / 0.5));
    for (let k = 0; k < n; k++) {
      const x0 = g.a.x + (g.b.x - g.a.x) * k / n, z0 = g.a.z + (g.b.z - g.a.z) * k / n, x1 = g.a.x + (g.b.x - g.a.x) * (k + 1) / n, z1 = g.a.z + (g.b.z - g.a.z) * (k + 1) / n;
      const s = Math.atan2(Math.abs(heightAt(x1, z1) - heightAt(x0, z0)), Math.hypot(x1 - x0, z1 - z0)) * 180 / Math.PI;
      worst.slopeDeg = Math.max(worst.slopeDeg, s);
    }
    rows.push({ to: g.to, m: +L.toFixed(1) });
  }
  worst = Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(2)]));
  report('places', { door: { x: +P.door.x.toFixed(2), z: +P.door.z.toFixed(2) }, counter: P.counter, goats: P.goats, worst, legs: rows });
  assert.ok(worst.hut >= 1.5, `a walk passes ${worst.hut} m from a hut wall`);
  assert.ok(worst.fold >= 1.5, `a walk passes ${worst.fold} m from the goat fold`);
  assert.ok(worst.foldWork >= 0.6, `his walk to the fold's wall comes to ${worst.foldWork} m of it`);
  assert.ok(worst.archive >= 0.85, `a walk passes ${worst.archive} m from the archive's wall`);
  assert.ok(worst.counter >= 0.5, `a walk passes ${worst.counter} m from the counter`);
  assert.ok(worst.net >= 1.0, `a walk passes ${worst.net} m from a net frame`);
  assert.ok(worst.slopeDeg <= 20, `a walk climbs a ${worst.slopeDeg} deg step`);
  // his place is the archive hut's door, on the street side
  assert.ok(Math.abs(TAVO_ANCHOR.z - STREET.z) < 3.5 && TAVO_ANCHOR.x > STREET.x0 && TAVO_ANCHOR.x < STREET.x1);
});

/** A stand-in people system: spawn() gives a person whose walkTo moves at 0.55 m/s; it records clips and stillness. */
function fakeSystem(ctx) {
  const people = [];
  const sys = {
    ctx,
    async spawn(id, o) {
      const p = {
        id: o.id, archetype: id, spec: { height: 1.7, clips: {} }, yaw: 0, group: { position: { x: o.x, y: heightAt(o.x, o.z), z: o.z }, rotation: { y: 0 } },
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
      else { g.x += (w.x - g.x) / d * s; g.z += (w.z - g.z) / d * s; }
    }
  };
  return { sys, people, step };
}

test('FP3 for Tavo: two game hours (3,600 s of play at Mistfold) — he changes what he does 3+ times, never stands over 90 s outside a work clip, never in no clip; FP5: a person in the seam while he stands', async () => {
  const ctx = { player: { position: { x: MISTFOLD_CENTRE.x + 400, z: MISTFOLD_CENTRE.z } }, params: new Map() };
  const { sys, people, step } = fakeSystem(ctx);
  const M = new MistfoldPeople(sys);
  M.update(0.1);
  assert.equal(people.length, 0, 'spawned 400 m away');
  ctx.player.position.x = MISTFOLD_CENTRE.x + 20;
  M.update(0.1);
  await new Promise((r) => setTimeout(r, 0));
  const p = M.person('tavo');
  assert.ok(p, 'Tavo stands when she is 20 m from the street');
  assert.ok(p.clip, 'in a clip from the moment he stands (no bind pose)');
  assert.equal(isPerson(p), true);
  assert.equal(bowLowersOn(p), true);
  // the reticle's ray through his chest finds him
  const g = p.group.position;
  const hit = personOnRay({ x: g.x, y: g.y + 1.3, z: g.z - 10 }, { x: 0, y: 0, z: 1 }, 30);
  assert.equal(hit?.person, p);
  const dt = 0.1;
  let acts = new Set(), changes = 0, last = null, still = 0, worstStill = 0, noClip = 0, walked = 0, prev = { x: g.x, z: g.z };
  for (let t = 0; t < 3600; t += dt) {
    step(dt); M.update(dt);
    const w = p._fogWork;
    const now = p.walking ? 'walk' : w ? w.act : null;
    if (!p.clip) noClip++;
    if (now && now !== 'walk' && now !== last) { if (last) changes++; last = now; acts.add(now); }
    const moved = Math.hypot(g.x - prev.x, g.z - prev.z); walked += moved; prev = { x: g.x, z: g.z };
    if (moved < 1e-4 && !WORK_CLIPS.has(p.clip)) { still += dt; worstStill = Math.max(worstStill, still); } else still = 0;
  }
  report('FP3-tavo', { changes, acts: [...acts], worstStillS: +worstStill.toFixed(1), walkedM: Math.round(walked), steps: M.stats.steps, clips: [...new Set(p.clips)] });
  assert.ok(changes >= 3, `${changes} changes of activity`);
  assert.ok(worstStill <= 90, `stood ${worstStill} s outside a work clip`);
  assert.equal(noClip, 0);
  // she leaves: he goes, and leaves the seam
  ctx.player.position.x = MISTFOLD_CENTRE.x + DESPAWN_R + 10;
  M.update(0.1);
  assert.equal(M.person('tavo'), null);
  assert.equal(isPerson(p), false);
  assert.ok(SPAWN_R < DESPAWN_R);
});

test('a ?shot page never streams him (a frame stages its own)', () => {
  const ctx = { player: { position: { x: MISTFOLD_CENTRE.x, z: MISTFOLD_CENTRE.z } }, params: new Map([['shot', '1']]) };
  const { sys, people } = fakeSystem(ctx);
  const M = new MistfoldPeople(sys);
  M.update(0.1);
  assert.equal(people.length, 0);
  assert.equal(M.state, 'out');
});

// (M4 build-out 4, behaviour) Mistfold's rows (tools/gates/people/mistfold-rows.mjs, one source): FP3 for Tavo with her
// about the street, the look that is not a stare, the greeting, the answer to a reticle, FP4 the lookout.
test('Mistfold\'s rows: FP3 (Tavo), the look, the greeting, the answer to a reticle, FP4 the lookout', async () => {
  const { mistfoldRows } = await import('../../../../tools/gates/people/mistfold-rows.mjs');
  const rows = await mistfoldRows();
  for (const r of rows) console.log(`# ${r.id}: ${r.pass === null ? 'N/M' : r.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(r.value)}`);
  for (const r of rows) if (r.pass !== null) assert.ok(r.pass, `${r.id}: ${r.row}: ${JSON.stringify(r.value)}`);
});
