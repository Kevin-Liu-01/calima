// The Dredge's rules in Node (Milestone 4 wave 1, area E; brief §8 DR1-DR8). Each test prints its numbers with `report`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DREDGE_ROSTER, TRAIN, DREDGE_PARTS, partExtent, SEG_BELOW } from './form.js';
import { DREDGE_RULES, DREDGE_PLACE, DredgeBrain, makePath, stadium, trainPose, clearanceOf, legLifts, workRound } from './rules.js';
import { ANCHORS } from '../../../world/sites/pinned-layout.js';
import { LINES } from '../../../world/sites/muster-layout.js';
import { LOOPS, HAUL_LIFT_S, clearLoops, loopAt, loopShape, payOut, taut, LOOP_MIN_GROUND_M } from './cable.js';
import { heightAt } from '../../../world/island/recipe.js';
import * as CUES from './cues.js';

const D2R = Math.PI / 180;
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);
const flat = () => 0;
/** The Dredge's real work round (the twelve anchors in order, area D's blockout) and a brain on it. */
const ROUND = workRound();
const brainOn = (o = {}) => new DredgeBrain({ path: ROUND.path, stops: ROUND.stops, groundAt: heightAt, ...o });
/** A seeded random (mulberry32). */
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Every part's corners in the world for a pose (for the size check). */
function worldBox(pose) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of DREDGE_PARTS) {
    const e = partExtent(p), s = pose[p.seg], sx = Math.sin(s.yaw), cz = Math.cos(s.yaw);
    for (const u of [e.minX, e.maxX]) for (const v of [e.minZ, e.maxZ]) for (const y of [e.minY, e.maxY]) {
      const x = s.x + u * cz + v * sx, z = s.z - u * sx + v * cz, Y = s.y + y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

test('DR1 size and class: 12.0 x 1.6 x 1.4 m (+-0.1), large; 7 drums, 14 legs, 6 couplings each >= 0.25 m across', () => {
  const path = makePath([{ x: 0, z: -100 }, { x: 0, z: 100 }], false);
  const pose = trainPose(path, 100, flat), b = worldBox(pose);
  const L = b.maxZ - b.minZ, W = b.maxX - b.minX, H = b.maxY - Math.max(0, b.minY);
  report('DR1', { L: +L.toFixed(3), W: +W.toFixed(3), H: +H.toFixed(3), lowest: +b.minY.toFixed(3) });
  assert.ok(Math.abs(L - DREDGE_ROSTER.L) <= 0.1, `length ${L}`);
  assert.ok(Math.abs(W - DREDGE_ROSTER.W) <= 0.1, `width ${W}`);
  assert.ok(Math.abs(H - DREDGE_ROSTER.H) <= 0.1, `height ${H}`);
  assert.equal(DREDGE_ROSTER.cls, 'large');
  assert.equal(DREDGE_PARTS.filter((p) => /^drum\d$/.test(p.name)).length, 7);
  assert.equal(DREDGE_PARTS.filter((p) => p.leg).length, 14);
  const cps = DREDGE_PARTS.filter((p) => p.weak === 'coupling');
  assert.equal(cps.length, 6);
  for (const c of cps) assert.ok(Math.min(c.s[0], c.s[1]) >= 0.25, `${c.name} ${c.s}`);
  // the never list in the form: one lamp, no forward ring of teeth (the cutter's axle is across the path), the reel behind
  assert.equal(DREDGE_PARTS.filter((p) => p.tone === 'lamp').length, 1);
  assert.equal(DREDGE_PARTS.find((p) => p.name === 'cutter').axis, 'x');
  assert.ok(DREDGE_PARTS.find((p) => p.name === 'cutter').c[2] > 0 && DREDGE_PARTS.find((p) => p.name === 'reel').c[2] < 0);
  for (let i = 0; i < 7; i++) assert.ok(TRAIN.axisY - SEG_BELOW[i] >= -1e-9, `segment ${i} reaches under its feet`);
});

test('DR3 a rigid train: straight 30 m walk, every joint within 2 deg of 0 and no sideways wave', () => {
  const path = makePath([{ x: 5, z: -20 }, { x: 5 + 60 * Math.sin(0.4), z: -20 + 60 * Math.cos(0.4) }], false);
  let worst = 0, lateral = 0;
  for (let s = 12; s <= 42; s += 0.05) {
    const P = trainPose(path, s, flat);
    for (let i = 1; i < 7; i++) worst = Math.max(worst, Math.abs(P[i].joint));
    // each drum's centre off the line (a wave would push them sideways)
    for (const q of P) lateral = Math.max(lateral, Math.abs((q.x - 5) * Math.cos(0.4) - (q.z + 20) * Math.sin(0.4)));
  }
  report('DR3-straight', { worstJointDeg: +(worst / D2R).toFixed(4), worstLateralM: +lateral.toFixed(5) });
  assert.ok(worst <= 2 * D2R);
  assert.ok(lateral <= 0.01);
});

test('DR3 a rigid train: on curves each joint within 2 deg of the path\'s own turn between the two drums', () => {
  const out = {};
  for (const r of [5, 8, 12]) {
    const path = makePath(stadium({ x: 0, z: 0 }, 10, r, 0.1));
    let worst = 0;
    for (let s = 0; s < path.len; s += 0.2) {
      const P = trainPose(path, s, flat);
      for (let i = 1; i < 7; i++) {
        // the path's own heading at a drum: its tangent averaged over the drum's length (read from the path, not the pose)
        const own = (k) => { let sx = 0, sz = 0; for (let v = -0.6; v <= 0.6001; v += 0.05) { const q = path.at(s - k * TRAIN.pitch + v); sx += q.tx; sz += q.tz; } return Math.atan2(sx, sz); };
        const turn = own(i - 1) - own(i), d = Math.atan2(Math.sin(turn), Math.cos(turn));
        worst = Math.max(worst, Math.abs(P[i].joint - d));
      }
    }
    out[`r${r}`] = +(worst / D2R).toFixed(3);
    assert.ok(worst <= 2 * D2R, `r ${r}: ${worst / D2R} deg`);
  }
  report('DR3-curve worst |joint - path turn| deg', out);
});

test('DR3 legs step by rule: each pair keeps its fixed phase i/2; feet never under the sand', () => {
  for (let g = 0; g < 20; g += 0.013) {
    const L = legLifts(g);
    for (let i = 0; i < 7; i++) {
      const want = (((g + i / 2) % 1) + 1) % 1;
      assert.ok(Math.abs(L[i * 2].phase - want) < 1e-9);
      assert.ok(L[i * 2].lift >= 0 && L[i * 2 + 1].lift >= 0);
    }
  }
});

test('DR2 above the ground: 10 minutes at its place on the Flank, lowest hull point >= 0 m, every drum centre >= 0.5 m, always drawn', () => {
  clearLoops();
  const B = brainOn();
  let lowest = Infinity, lowestCentre = Infinity, hidden = 0, frames = 0, lowestGround = Infinity;
  const dt = 1 / 30;
  for (let k = 0; k < 600 * 30; k++) {
    B.step(dt, null);
    frames++;
    if (!B.visible) hidden++;
    for (let i = 0; i < 7; i++) {
      const q = B.pose[i];
      lowest = Math.min(lowest, clearanceOf(q, i, heightAt));
      lowestCentre = Math.min(lowestCentre, q.y - heightAt(q.x, q.z));
      lowestGround = Math.min(lowestGround, heightAt(q.x, q.z));
    }
  }
  report('DR2', { frames, lowestHullOverGroundM: +lowest.toFixed(4), lowestDrumCentreOverGroundM: +lowestCentre.toFixed(3), hiddenFrames: hidden, lowestGroundUnderADrumM: +lowestGround.toFixed(2), laps: +(B.s / B.path.len).toFixed(2) });
  assert.ok(lowest >= -1e-9);
  assert.ok(lowestCentre >= 0.5);
  assert.equal(hidden, 0);
  assert.ok(lowestGround > 0, 'a drum stood in the sea');
});

test('DR8 its work: calm 10 minutes with her away, the twelve anchors in order, >= 20 s at each, no joint over 30 deg, loops only on sand >= 1.1 m and off the Muster\'s lines', () => {
  clearLoops();
  const cues = [], dmg = [];
  const B = brainOn({ emit: (t, p) => (t === 'cue' ? cues.push(p) : dmg.push(p)) });
  const stops = [];
  let was = B.state, since = 0, loopsSeen = new Map(), nearestPegToTrain = Infinity, worstJoint = 0;
  const pegs = LINES.flatMap((l) => l.pegs);
  for (let k = 0; k < 600 * 30; k++) {
    B.step(1 / 30, { x: -300, z: -40 });      // she is 90+ m away on the bench
    if (B.state === 'stop' && was !== 'stop') { since = B.t; stops.push({ idx: B.stopIdx, t: B.t, mid: { x: B.pose[3].x, z: B.pose[3].z } }); }
    if (B.state !== 'stop' && was === 'stop') stops[stops.length - 1].dwell = B.t - since;
    was = B.state;
    for (const l of LOOPS) loopsSeen.set(l.id, l);
    if (k % 15 === 0) for (const q of B.pose) for (const p of pegs) nearestPegToTrain = Math.min(nearestPegToTrain, Math.hypot(q.x - p.x, q.z - p.z));
    for (let i = 1; i < 7; i++) worstJoint = Math.max(worstJoint, Math.abs(B.pose[i].joint));
  }
  const dwells = stops.filter((s) => s.dwell !== undefined).map((s) => s.dwell);
  const order = stops.map((s) => s.idx);
  // how far the middle drum stood from its anchor's cable line (the line from the disc to the sea) at each stop
  const offCable = stops.map((s) => {
    const a = ANCHORS[s.idx], dx = a.x - a.seaEnd.x, dz = a.z - a.seaEnd.z, L = Math.hypot(dx, dz);
    return Math.abs(((s.mid.x - a.seaEnd.x) * dz - (s.mid.z - a.seaEnd.z) * dx) / L);
  });
  let lowestLoopGround = Infinity, nearestPegToLoop = Infinity;
  for (const l of loopsSeen.values()) for (const p of l.points) {
    lowestLoopGround = Math.min(lowestLoopGround, heightAt(p.x, p.z));
    for (const g of pegs) nearestPegToLoop = Math.min(nearestPegToLoop, Math.hypot(p.x - g.x, p.z - g.z));
  }
  report('DR8', { round: ROUND.kind, roundM: +ROUND.path.len.toFixed(1), attacks: B.decisions.length, damageEvents: dmg.length, stops: stops.length, minDwellS: +Math.min(...dwells).toFixed(2), order: order.join(','), worstOffCableM: +Math.max(...offCable).toFixed(2), loopsLaid: loopsSeen.size, lowestLoopGroundM: +lowestLoopGround.toFixed(2), nearestMusterPegToALoopM: +nearestPegToLoop.toFixed(1), nearestMusterPegToTheTrainM: +nearestPegToTrain.toFixed(1), worstJointDeg: +(worstJoint * 180 / Math.PI).toFixed(1), lamp: B.lamp });
  assert.equal(ROUND.kind, 'anchors');
  assert.equal(B.decisions.length, 0);
  assert.equal(dmg.length, 0);
  assert.ok(stops.length >= 12);
  assert.ok(Math.min(...dwells) >= DREDGE_RULES.stopS - 1e-6);
  assert.equal(order[0], 0);
  for (let i = 1; i < order.length; i++) assert.equal(order[i], (order[i - 1] + 1) % ROUND.stops.length);
  assert.ok(Math.max(...offCable) <= 1.0, 'the middle drum stops on its anchor\'s cable');
  assert.ok(worstJoint <= 30 * Math.PI / 180, 'the round bends a joint past 30 deg');
  assert.ok(loopsSeen.size >= 12);
  assert.ok(lowestLoopGround >= LOOP_MIN_GROUND_M);
  assert.ok(nearestPegToLoop >= 5, 'a loop on a Leveler\'s path');
  assert.equal(B.lamp, 'calm');
  assert.ok(cues.some((c) => c.id === 'dredge-pay-out'));
});

/** A brain stopped at its first stop with one loop on the sand. */
function atFirstLoop(seed = 1) {
  clearLoops();
  // start 0.5 m short of a stop (a different stop for each seed), so a loop is laid within a tick or two
  const k = seed % ROUND.stops.length, s0 = ROUND.stops[k] - 0.5 - (seed % 3) * 0.01;
  const ev = [];
  const B = brainOn({ s: s0, emit: (type, p) => ev.push({ type, ...p }) });
  B.stopIdx = k;
  for (let k = 0; k < 120 && !LOOPS.length; k++) B.step(1 / 60, null);
  assert.equal(LOOPS.length, 1);
  return { B, ev, loop: LOOPS[0] };
}
const centreOf = (l) => ({ x: l.points.reduce((a, p) => a + p.x, 0) / l.points.length, z: l.points.reduce((a, p) => a + p.z, 0) / l.points.length });

test('DR4 Haul Taut: the loop she stands in lifts and sings 1.2 s +-0.1 before it snaps, cue within 50 ms, 10 of 10; inside: one knockdown', () => {
  const R = rng(7), rows = [];
  for (let trial = 0; trial < 10; trial++) {
    const { B, ev, loop } = atFirstLoop(trial);
    const c = centreOf(loop), a = R() * Math.PI * 2, d = R() * 1.5;
    const her = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
    assert.equal(loopAt(her)?.id, loop.id);
    let tStart = null, tSing = null, tSnap = null, mid = null;
    for (let k = 0; k < 60 * 4 && tSnap === null; k++) {
      B.step(1 / 60, her);
      const sing = ev.find((e) => e.id === 'dredge-haul-sing'), snap = ev.find((e) => e.id === 'dredge-haul-snap');
      if (sing && tStart === null) { tStart = LOOPS.find((l) => l.id === loop.id).liftStart; tSing = sing.t; }
      if (tStart !== null && mid === null && B.t - tStart >= 0.6) mid = taut(loop.id, B.t);
      if (snap) tSnap = snap.t;
    }
    const hits = ev.filter((e) => e.type === 'damage' && e.attack === 'haul' && e.target === 'brea');
    rows.push({ lift: +(tSnap - tStart).toFixed(3), cueMs: +((tSing - tStart) * 1000).toFixed(1), at06: +mid.toFixed(2), knockdowns: hits.filter((h) => h.knockdown).length, damage: hits.reduce((s, h) => s + h.amount, 0) });
  }
  report('DR4-inside', rows);
  for (const r of rows) {
    assert.ok(Math.abs(r.lift - HAUL_LIFT_S) <= 0.1, `lift ${r.lift}`);
    assert.ok(Math.abs(r.cueMs) <= 50);
    assert.equal(r.knockdowns, 1);
    assert.equal(r.damage, DREDGE_RULES.haul.damage);
    assert.ok(r.at06 > 0.3 && r.at06 < 0.7, `half lifted at 0.6 s: ${r.at06}`);
  }
});

// DR0 row 0, the roll: player.js rolls 3.4 m over 0.82 s. Read as an even roll (the slowest the clip can be), a roll
// started 0.6 s into the 1.2 s lift has covered 2.49 m at the snap: out of a 4 m loop from its middle with 0.49 m to
// spare, in any direction; from the loop's far side, no.
test('DR4 Haul Taut: she rolls out of the loop\'s middle at 0.6 s, any direction: outside at the snap, 0 damage, 10 of 10', () => {
  const R = rng(11), rows = [];
  for (let trial = 0; trial < 10; trial++) {
    const { B, ev, loop } = atFirstLoop(trial);
    const c = centreOf(loop), a = R() * Math.PI * 2;
    let her = { x: c.x, z: c.z };
    let tStart = null, snapped = false;
    for (let k = 0; k < 60 * 4 && !snapped; k++) {
      B.step(1 / 60, her);
      if (tStart === null && ev.some((e) => e.id === 'dredge-haul-sing')) tStart = B.t;
      // the roll: from 0.6 s into the lift, 3.4 m straight out over 0.82 s (player.js DODGE_DIST, DODGE_T), away from
      // the train (the side the loop lies on)
      if (tStart !== null && B.t - tStart >= 0.6) {
        const u = Math.min(1, (B.t - tStart - 0.6) / 0.82);
        her = { x: c.x + Math.cos(a) * 3.4 * u, z: c.z + Math.sin(a) * 3.4 * u };
      }
      snapped = ev.some((e) => e.id === 'dredge-haul-snap');
    }
    rows.push({ snapped, haulHits: ev.filter((e) => e.type === 'damage' && e.attack === 'haul').length, outAtSnapM: +(Math.hypot(her.x - c.x, her.z - c.z) - DREDGE_RULES.loopR).toFixed(2) });
  }
  report('DR4-outside', rows);
  for (const r of rows) { assert.ok(r.snapped); assert.equal(r.haulHits, 0); assert.ok(r.outAtSnapM > 0); }
});

test('DR5 the other three: wind-up >= 0.5 s with the lamp hostile through it, and a written reach', () => {
  for (const id of ['coil', 'drag', 'lash']) {
    assert.ok(DREDGE_RULES[id].windupS >= 0.5);
    assert.ok(DREDGE_RULES[id].reachM > 0);
  }
  // Coil Sweep, provoked: she stands 3 m off the front drum's flank
  clearLoops();
  const ev = [];
  const B = brainOn({ emit: (type, p) => ev.push({ type, ...p }) });
  B.step(1 / 60, null);
  const f = B.pose[0], her = { x: f.x + Math.cos(f.yaw) * 3, z: f.z - Math.sin(f.yaw) * 3 };
  const lamps = [];
  for (let k = 0; k < 120; k++) { B.step(1 / 60, her); if (B.attack) lamps.push(B.lamp); }
  const wind = ev.find((e) => /windup/.test(e.id ?? '')), strike = ev.find((e) => ['dredge-coil-sweep', 'dredge-cutter-drag', 'dredge-cable-lash'].includes(e.id));
  report('DR5', { first: B.decisions[0], windupS: +(strike.t - wind.t).toFixed(3), lampsInWindup: [...new Set(lamps)] });
  assert.ok(strike.t - wind.t >= 0.5 - 1e-9);
  assert.deepEqual([...new Set(lamps)], ['hostile']);
});

test('DR6 couplings: two broken, every drum behind the first break is inert within 1.0 s and stays so; the front walks on, 10 of 10', () => {
  const R = rng(3), rows = [];
  for (let trial = 0; trial < 10; trial++) {
    clearLoops();
    const B = brainOn({ s: R() * 60 });
    for (let k = 0; k < 60; k++) B.step(1 / 60, null);
    const a = Math.floor(R() * 6); let b = Math.floor(R() * 6); if (b === a) b = (a + 3) % 6;
    const tA = B.t;
    B.hitCoupling(a, 999);
    for (let k = 0; k < 30; k++) B.step(1 / 60, null);
    const tB = B.t;
    B.hitCoupling(b, 999);
    const first = Math.min(a, b) + 1;
    // drum j is cut off at the earliest break of a coupling in front of it; each is read from its own cut
    const cutAt = (j) => Math.min(a < j ? tA : Infinity, b < j ? tB : Infinity);
    const went = Array(7).fill(-1);
    for (let k = 0; k < 120; k++) { B.step(1 / 60, null); for (let j = first; j < 7; j++) if (went[j] < 0 && B.inert(j)) went[j] = B.t - cutAt(j); }
    for (let j = first; j < 7; j++) if (went[j] < 0 && B.inert(j)) went[j] = 0;
    const inertBy = Math.max(...went.slice(first));
    if (went.slice(first).some((w) => w < 0)) throw new Error(`a drum behind the break never went inert: ${went}`);
    // hold: the rear's poses never move again, the front's first drum keeps moving
    const rear0 = B.pose.slice(first).map((q) => ({ ...q })), s0 = B.s, f0 = { ...B.pose[0] };
    let rearMoved = 0;
    for (let k = 0; k < 60 * 40; k++) {
      B.step(1 / 60, null);
      B.pose.slice(first).forEach((q, j) => { rearMoved = Math.max(rearMoved, Math.hypot(q.x - rear0[j].x, q.y - rear0[j].y, q.z - rear0[j].z)); });
      if (B.legs.slice(first * 2).some((l) => l.lift > 0)) rearMoved = Infinity;
    }
    rows.push({ broke: [a, b], inertAfterS: +inertBy.toFixed(3), rearMovedM: rearMoved, frontWalkedM: +(B.s - s0).toFixed(1), frontMovedM: +Math.hypot(B.pose[0].x - f0.x, B.pose[0].z - f0.z).toFixed(1) });
  }
  report('DR6', rows);
  for (const r of rows) {
    assert.ok(r.inertAfterS >= 0 && r.inertAfterS <= 1.0);
    assert.equal(r.rearMovedM, 0);
    assert.ok(r.frontWalkedM > 5);
  }
});

test('DR7 the reel: Pried off, bronze cable x3; Haul Taut never chosen (0 of 50 decisions with her in a loop)', () => {
  const R = rng(5);
  let hauls = 0, decisions = 0, cable = 0;
  for (let trial = 0; decisions < 50 && trial < 200; trial++) {
    const { B, loop } = atFirstLoop(trial % 10);
    if (trial === 0) cable = B.pryReel(); else B.pryReel();
    const c = centreOf(loop), a = R() * Math.PI * 2;
    const her = { x: c.x + Math.cos(a) * 1.2, z: c.z + Math.sin(a) * 1.2 };
    for (let k = 0; k < 60 * 6; k++) B.step(1 / 60, her);
    decisions += B.decisions.length;
    hauls += B.decisions.filter((d) => d.id === 'haul').length;
  }
  report('DR7', { cable, decisions, hauls });
  assert.equal(cable, 3);
  assert.ok(decisions >= 50);
  assert.equal(hauls, 0);
});

test('slack cable seam: a loop refuses water (below 1.1 m), loopAt finds the loop, taut runs 0 to 1 over 1.2 s', () => {
  clearLoops();
  assert.equal(payOut(loopShape(-430, -103, 0), heightAt), null, 'a loop in the sea');
  const id = payOut(loopShape(0, 0, 0), flat);
  assert.equal(id, null, 'flat ground at 0 m is below the contour');
  const id2 = payOut(loopShape(0, 0, 0), () => 2);
  assert.equal(loopAt({ x: 0.5, z: -0.5 })?.id, id2);
  assert.equal(loopAt({ x: 3, z: 0 }), null);
  assert.equal(taut(id2, 5), 0);
  clearLoops();
});

test('DR9 every state change fires a cue id on the same tick: walk, stop, wind-up, strike, lamp, coupling, reel (a seeded soak with her provoking it)', () => {
  const { DREDGE_CUES } = CUES;
  const known = new Set(Object.values(DREDGE_CUES));
  const R = rng(9), rows = { ticks: 0, changes: 0, silent: [], kinds: {} };
  for (let trial = 0; trial < 6; trial++) {
    clearLoops();
    let tick = [];
    const B = brainOn({ s: R() * ROUND.path.len, emit: (type, p) => { if (type === 'cue') tick.push(p.id); } });
    const snap = () => [B.state, B.lamp, B.attack?.id ?? '-', B.reel, B.couplings.filter((c) => c.broken).length].join('|');
    let her = null;
    for (let k = 0; k < 60 * 120; k++) {
      // she comes and goes: far away, then 3 m off a drum's flank, then standing in the newest loop
      const phase = Math.floor(k / (60 * 15)) % 4;
      const f = B.pose[Math.floor(R() * 7)];
      if (k % 60 === 0) her = phase === 0 ? null : phase === 3 && LOOPS.length ? centreOf(LOOPS[LOOPS.length - 1]) : { x: f.x + Math.cos(f.yaw) * 3, z: f.z - Math.sin(f.yaw) * 3 };
      if (k === 60 * 50 && trial % 2 === 0) { tick = []; const before = snap(); B.hitCoupling(1 + trial % 4, 999); if (snap() !== before) { rows.changes++; rows.kinds.coupling = (rows.kinds.coupling || 0) + 1; if (!tick.length) rows.silent.push({ trial, k, what: 'coupling' }); } }
      if (k === 60 * 80 && trial % 3 === 0) { tick = []; const before = snap(); B.pryReel(); if (snap() !== before) { rows.changes++; rows.kinds.reel = (rows.kinds.reel || 0) + 1; if (!tick.length) rows.silent.push({ trial, k, what: 'reel' }); } }
      const before = snap();
      tick = [];
      B.step(1 / 60, her);
      rows.ticks++;
      for (const id of tick) assert.ok(known.has(id), `unknown cue id ${id}`);
      const after = snap();
      if (after !== before) {
        rows.changes++;
        const [s0, l0, a0] = before.split('|'), [s1, l1, a1] = after.split('|');
        const what = s0 !== s1 ? `${s0}>${s1}` : l0 !== l1 ? `lamp ${l0}>${l1}` : `attack ${a0}>${a1}`;
        rows.kinds[what] = (rows.kinds[what] || 0) + 1;
        if (!tick.length) rows.silent.push({ trial, k, what });
      }
    }
  }
  report('DR9-cues', { ticks: rows.ticks, stateChanges: rows.changes, silentChanges: rows.silent.length, firstSilent: rows.silent.slice(0, 5), kinds: rows.kinds, cueIds: known.size });
  assert.ok(rows.changes > 50, 'the soak changed state too rarely to prove anything');
  assert.equal(rows.silent.length, 0);
  assert.ok(known.size >= 6);
});
