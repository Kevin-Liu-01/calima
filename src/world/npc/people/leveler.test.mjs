// The grey Leveler in Node (Milestone 4 wave 1, area C; brief §6 FP5, FP6; the persons seam, §3.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELER, makeLeveler, removeLeveler, pegLine, LevelerWalk } from './leveler.js';
import { isPerson, bowLowersOn, personOnRay, deliverDamage, dropsDamage, droppedCount } from '../../../combat/persons.js';
import { DredgeBrain, workRound } from '../../../instruments/kinds/dredge/rules.js';
import { clearLoops, LOOPS } from '../../../instruments/kinds/dredge/cable.js';
import { heightAt } from '../../island/recipe.js';

const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('FP5 data: a Leveler record has no attack table, no health field, no weapon; isPerson true; it leaves the registry', () => {
  const L = makeLeveler('leveler-test', { x: 0, z: 0 });
  const keys = JSON.stringify(L);
  assert.ok(!/attack|health|"hp"|maxHealth|damage/i.test(keys), keys);
  assert.equal(L.weapon, null);
  assert.equal(isPerson(L), true);
  assert.equal(bowLowersOn(L), true);
  assert.equal(L.lamp.state, 'calm');
  assert.equal(L.lamp.colour, '#F2EAD3');
  removeLeveler(L);
  assert.equal(isPerson(L), false);
});

test('FP6 the stride: 0.80 m +-0.02 over 50 steps on the flat and on a 10 deg slope; the staff planted every second step', () => {
  const out = {};
  for (const [name, ground] of [['flat', () => 0], ['slope10', (x, z) => -z * Math.tan((10 * Math.PI) / 180)]]) {
    const L = makeLeveler(`leveler-${name}`, { x: 0, z: 0 });
    const W = new LevelerWalk(L, pegLine({ x: 0, z: 0 }, 0, 51, ground));
    while (!W.done) W.update(1 / 60);
    const s = W.strides();
    out[name] = { steps: s.length, min: +Math.min(...s).toFixed(4), max: +Math.max(...s).toFixed(4), staffPlants: W.staffPlants.length, staffGaps: [...new Set(W.staffPlants.slice(1).map((v, k) => v - W.staffPlants[k]))] };
    assert.equal(s.length, 50);
    for (const v of s) assert.ok(Math.abs(v - LEVELER.strideM) <= 0.02, `${name} stride ${v}`);
    assert.deepEqual(out[name].staffGaps, [2]);
    assert.equal(W.staffPlants.length, 25);
    removeLeveler(L);
  }
  report('FP6', out);
});

test('FP5 the aim law: a reticle on a Leveler\'s body lowers the bow, 10 of 10 from 5 to 25 m; a reticle 1 m beside it does not', () => {
  const R = rng(21);
  const L = makeLeveler('leveler-aim', { x: 10, y: 3, z: -4 });
  let on = 0, off = 0;
  for (let k = 0; k < 10; k++) {
    const a = R() * Math.PI * 2, d = 5 + R() * 20, eye = { x: 10 + Math.cos(a) * d, y: 3 + 1.6 + R() * 1.5, z: -4 + Math.sin(a) * d };
    const aim = { x: 10 + (R() - 0.5) * 0.3, y: 3 + 0.3 + R() * 1.3, z: -4 + (R() - 0.5) * 0.3 };
    const hit = personOnRay(eye, { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z });
    if (hit && bowLowersOn(hit.person)) on++;
    // the same eye, aimed 1 m to the side of the body
    const sx = -Math.sin(a), sz = Math.cos(a), miss = { x: aim.x + sx, y: aim.y, z: aim.z + sz };
    if (!personOnRay(eye, { x: miss.x - eye.x, y: miss.y - eye.y, z: miss.z - eye.z })) off++;
  }
  // the hold: aimed 0.2 m past the body's edge, the bow stays lowered only once it is already lowered (pad 0.25)
  const eye = { x: 0, y: 4.6, z: -4 }, edge = { x: 10, y: 4.0, z: -4 + LEVELER.radius + 0.2 }, dir = { x: edge.x - eye.x, y: edge.y - eye.y, z: edge.z - eye.z };
  const holds = !!personOnRay(eye, dir, 60, 0.25), fresh = !!personOnRay(eye, dir, 60, 0);
  report('FP5-aim', { lowered: on, clearBeside: off, edgeHoldsLowered: holds, edgeRaisesFresh: !fresh });
  assert.ok(holds && !fresh);
  assert.equal(on, 10);
  assert.equal(off, 10);
  removeLeveler(L);
});

/**
 * FP5's soak: 10 minutes of seeded play beside a Leveler with every source of harm the brief names: her arrows (a
 * stray arrow can fly into the Leveler), Cinder's burn (everything within 2 m of where it lands), a Screed's cut (its
 * reach in front of it) and the Dredge's cable (the real DredgeBrain: Haul Taut and its other three attacks, with the
 * Leveler walking a pegged line across its round). Every damage event goes through the persons law.
 */
test('FP5 soak: 0 damage events with a person as target in a seeded 10-minute soak (arrows, Cinder, a Screed, the Dredge\'s cable)', () => {
  clearLoops();
  const R = rng(1234), dt = 1 / 30;
  // the Dredge on its real round (the twelve anchors); the Leveler's line runs along the strip inside the round, where
  // the loops lie, from anchor 4's stop to anchor 9's and back (a worst case: the real lines are 50 m away at the Muster)
  const W0 = workRound(), path = W0.path;
  const a = W0.stopPts[3], b = W0.stopPts[8], c = { x: (a.x + b.x) / 2 + 4, z: (a.z + b.z) / 2 };
  const brg = (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI;
  const pegs = pegLine({ x: a.x + 4, z: a.z }, brg, Math.floor(Math.hypot(b.x - a.x, b.z - a.z) / 0.8), heightAt);
  const L = makeLeveler('leveler-soak', pegs[0]);
  let W = new LevelerWalk(L, pegs), back = false;
  const her = { x: c.x + 2, z: c.z };
  const screed = { x: c.x + 6, z: c.z - 4, reach: 3.5 };
  const applied = [], toPerson = [], bySource = { arrow: 0, cinder: 0, screed: 0, dredge: 0 };
  let lowered = 0, shots = 0;
  const route = (ev, src) => {
    bySource[src]++;
    deliverDamage(ev, (e) => { applied.push(e); if (isPerson(e.target)) toPerson.push(e); });
  };
  const B = new DredgeBrain({ path, stops: W0.stops, groundAt: heightAt, emit: (type, p) => { if (type === 'damage') route({ ...p, target: p.target === 'brea' ? her : p.target }, 'dredge'); }, people: () => [L] });
  // the brain reads the people's x, z: hand it the record, whose x, z live on position
  Object.defineProperty(L, 'x', { get: () => L.position.x, enumerable: false });
  Object.defineProperty(L, 'z', { get: () => L.position.z, enumerable: false });
  const dropped0 = droppedCount();
  for (let k = 0; k < 600 / dt; k++) {
    // she wanders the round's infield and edge, in and out of loops
    her.x += (R() - 0.5) * 0.4; her.z += (R() - 0.5) * 0.4;
    her.x = Math.max(c.x - 6, Math.min(c.x + 6, her.x)); her.z = Math.max(c.z - 12, Math.min(c.z + 12, her.z));
    W.update(dt);
    if (W.done) { W = new LevelerWalk(L, back ? pegs : [...pegs].reverse()); back = !back; }
    B.step(dt, her);
    // her bow: about one shot every 1.5 s at a random target (the Screed, a drum, or the Leveler); scatter up to 3 deg
    if (R() < dt / 1.5) {
      // the last fifth are Cinder shots at the sand 1.5 m from the Leveler's feet (the reticle is not on it)
      const pick = R(), ga = R() * Math.PI * 2, gx = L.position.x + Math.cos(ga) * 1.5, gz = L.position.z + Math.sin(ga) * 1.5;
      const tgt = pick < 0.25 ? { x: L.position.x, y: L.position.y + 1.1, z: L.position.z } : pick < 0.5 ? { x: screed.x, y: 2, z: screed.z }
        : pick < 0.8 ? { ...B.pose[Math.floor(R() * 7)] } : { x: gx, y: heightAt(gx, gz), z: gz };
      const eye = { x: her.x, y: heightAt(her.x, her.z) + 1.6, z: her.z };
      const aim = { x: tgt.x - eye.x, y: tgt.y - eye.y, z: tgt.z - eye.z };
      if (personOnRay(eye, aim)) { lowered++; continue; }      // the bow lowers: no shot
      shots++;
      const s = (R() - 0.5) * 0.1, len = Math.hypot(aim.x, aim.z) || 1;
      const dir = { x: aim.x + (-aim.z / len) * s * len, y: aim.y + (R() - 0.5) * 0.1 * len, z: aim.z + (aim.x / len) * s * len };
      const stray = personOnRay(eye, dir);
      route({ target: stray ? stray.person : { id: 'not-a-person' }, amount: 12, attack: 'arrow' }, 'arrow');
      // Cinder: a fire arrow one shot in three; it burns everything within 2 m of where it lands
      if (pick >= 0.8 || R() < 0.33) {
        const at = { x: eye.x + dir.x, z: eye.z + dir.z };
        for (const t of [L, her]) if (Math.hypot(t === L ? L.position.x - at.x : t.x - at.x, t === L ? L.position.z - at.z : t.z - at.z) <= 2) route({ target: t, amount: 6, attack: 'cinder' }, 'cinder');
      }
    }
    // the Screed cuts every 4 s at whatever stands within its reach (her or the Leveler)
    if (k % Math.round(4 / dt) === 0) {
      for (const t of [her, L]) {
        const p = t === L ? L.position : t;
        if (Math.hypot(p.x - screed.x, p.z - screed.z) <= screed.reach + 6) route({ target: t, amount: 20, attack: 'screed-cut' }, 'screed');
      }
    }
  }
  const dropped = droppedCount() - dropped0;
  report('FP5-soak', { minutes: 10, events: Object.values(bySource).reduce((a, b) => a + b, 0), bySource, applied: applied.length, appliedToAPerson: toPerson.length, droppedByTheLaw: dropped, bowLowered: lowered, shots, loopsOnSandAtEnd: LOOPS.length, dredgeAttacks: B.decisions.length });
  assert.equal(toPerson.length, 0);
  assert.ok(dropped > 0, 'the soak never put a person in harm\'s way: it proves nothing');
  assert.ok(bySource.dredge > 0 && bySource.arrow > 0 && bySource.cinder > 0 && bySource.screed > 0);
  assert.ok(applied.length > 0);
  assert.ok(!dropsDamage({ target: her }));
  removeLeveler(L);
  clearLoops();
});
