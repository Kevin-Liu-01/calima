// The Dredge's fight in Node (Milestone 4 build-out 4, area E: behaviour and play). Each test prints its numbers with
// `report`. The brain is rules.js's; the play is tools/gates/instruments/m4/dredge-fight.mjs (her input's rules).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DREDGE_RULES, DredgeBrain, workRound, makePath } from './rules.js';
import { LOOPS, clearLoops, loopAt, taut } from './cable.js';
import { heightAt } from '../../../world/island/recipe.js';
import { playDredgeFight, readGame } from '../../../../tools/gates/instruments/m4/dredge-fight.mjs';

const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);
const ROUND = workRound();
const G = readGame();
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A brain at its round's first stop with a loop laid, its events in `ev`. */
function atStop(seed = 0) {
  clearLoops();
  const ev = [];
  const B = new DredgeBrain({ path: ROUND.path, stops: ROUND.stops, groundAt: heightAt, s: seed * 3, emit: (type, p) => ev.push({ type, ...p }) });
  for (let k = 0; k < 60 * 120 && !(B.state === 'stop' && LOOPS.length); k++) B.step(1 / 60, null);
  return { B, ev };
}
const centre = (L) => { let x = 0, z = 0; for (const p of L.points) { x += p.x; z += p.z; } return { x: x / L.points.length, z: z / L.points.length }; };

/** Put her where blow `id` is chosen: Coil 3 m off a middle drum's flank (the loop's side), Drag 2 m ahead, Lash 5 m behind the reel. */
function provoke(B, id) {
  const q = id === 'drag' ? B.pose[0] : id === 'lash' ? B.pose[6] : B.pose[3], sx = Math.sin(q.yaw), cz = Math.cos(q.yaw);
  if (id === 'drag') return { x: q.x + sx * 2.2, z: q.z + cz * 2.2 };
  if (id === 'lash') return { x: q.x - sx * 6.5 + cz * 1.5, z: q.z - cz * 6.5 - sx * 1.5 };
  return { x: q.x - cz * 3, z: q.z + sx * 3 };
}

test('the three blows: standing still she is hit 10 of 10; reading the tell at 0.35 s and rolling, 0 of 10 (each blow)', () => {
  const out = {};
  for (const id of ['coil', 'drag', 'lash']) {
    const row = { stand: 0, roll: 0, picked: 0 };
    for (let trial = 0; trial < 10; trial++) for (const mode of ['stand', 'roll']) {
      const { B, ev } = atStop(trial);
      for (const k of Object.keys(B.cool)) if (k !== id) B.cool[k] = 1e9;
      B.struckBy();          // she has struck it (the lash's reach is past the 12 m it wakes at)
      let her = provoke(B, id);
      // out of every loop (a loop under her is a haul, another test)
      if (loopAt(her)) { her = { x: her.x + 0.01, z: her.z }; }
      let tell = null, roll = null;
      for (let k = 0; k < 60 * 4; k++) {
        const n = ev.length;
        B.step(1 / 60, her);
        for (let i = n; i < ev.length; i++) if (ev[i].type === 'phase' && ev[i].phase === 'windup' && ev[i].attack === id && !tell) { tell = B.t; row.picked += mode === 'stand' ? 1 : 0; }
        if (mode === 'roll' && tell !== null && !roll && B.t - tell >= 0.35) {
          // away from the nearest drum (Coil), square across the roller (Drag), square to the lash's line (Lash)
          const A = B.attack, q = id === 'lash' ? B.pose[6] : id === 'drag' ? B.pose[0] : B.pose[3];
          let dx = her.x - q.x, dz = her.z - q.z;
          if (id === 'drag' || id === 'lash') { const sx = id === 'lash' ? A.aim.x - q.x : Math.sin(q.yaw), sz = id === 'lash' ? A.aim.z - q.z : Math.cos(q.yaw); dx = sz; dz = -sx; }
          const L = Math.hypot(dx, dz); roll = { t0: B.t, x0: her.x, z0: her.z, dx: dx / L, dz: dz / L };
        }
        if (roll) { const u = Math.min(1, (B.t - roll.t0) / G.dodgeT); her = { x: roll.x0 + roll.dx * G.dodgeDist * u, z: roll.z0 + roll.dz * G.dodgeDist * u }; }
        if (B.state === 'recover') break;
      }
      const hit = ev.some((e) => e.type === 'damage' && e.attack === id && e.target === 'brea');
      if (hit) row[mode]++;
    }
    out[id] = row;
  }
  report('blows', out);
  for (const id of ['coil', 'drag', 'lash']) { assert.equal(out[id].picked, 10, `${id} chosen`); assert.equal(out[id].stand, 10, `${id} standing`); assert.equal(out[id].roll, 0, `${id} rolled`); }
});

test('no two blows chain: from one blow\'s end to the next wind-up >= its recovery + the breath (a 5-minute provoking soak, 6 seeds)', () => {
  const R = rng(4); let worst = Infinity, blows = 0, gaps = 0;
  for (let seed = 0; seed < 6; seed++) {
    const { B, ev } = atStop(seed);
    let her = provoke(B, 'coil');
    for (let k = 0; k < 60 * 300; k++) {
      if (k % 90 === 0) { const q = B.pose[Math.floor(R() * 7)]; const a = R() * Math.PI * 2, d = 1.8 + R() * 4; her = { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }; }
      B.step(1 / 60, her);
    }
    const ph = ev.filter((e) => e.type === 'phase');
    let lastEnd = null, lastId = null;
    for (const e of ph) {
      if (e.phase === 'recover') { lastEnd = e.t; lastId = e.attack; }
      if (e.phase === 'windup') {
        blows++;
        if (lastEnd !== null) { const need = DREDGE_RULES[lastId].recoverS + DREDGE_RULES.breathS; worst = Math.min(worst, e.t - lastEnd - need); gaps++; }
        lastEnd = null;
      }
    }
  }
  report('no-chain', { blows, gaps, worstSpareS: +worst.toFixed(3) });
  assert.ok(blows > 30); assert.ok(worst >= -1e-6);
});

test('her answers: a cut lifting loop never snaps (0 damage, survived "cut"); a net stops it and drops the lift; a dead rear neither hauls nor lashes', () => {
  // the cut, 10 of 10
  let cut = 0, cutHits = 0, survived = 0;
  for (let trial = 0; trial < 10; trial++) {
    const { B, ev } = atStop(trial), L = LOOPS[LOOPS.length - 1], her = centre(L);
    for (let k = 0; k < 120 && !B.attack; k++) B.step(1 / 60, her);
    assert.equal(B.attack?.id, 'haul');
    for (let k = 0; k < 30; k++) B.step(1 / 60, her);       // 0.5 s into the lift
    assert.ok(taut(L.id, B.t) > 0.2);
    if (B.cutLoop(L.id)) cut++;
    for (let k = 0; k < 120; k++) B.step(1 / 60, her);
    cutHits += ev.filter((e) => e.type === 'damage' && e.attack === 'haul').length;
    survived += ev.filter((e) => e.type === 'haul-survived' && e.how === 'cut').length;
  }
  // the net: 8 s (the Wire Net), started 0.4 s into a lift
  const { B, ev } = atStop(3), L = LOOPS[LOOPS.length - 1], her = centre(L);
  for (let k = 0; k < 120 && !B.attack; k++) B.step(1 / 60, her);
  for (let k = 0; k < 24; k++) B.step(1 / 60, her);
  const s0 = B.s, n0 = ev.length;
  B.netHold(8);
  const dropped = LOOPS.find((l) => l.id === L.id)?.state;
  let windups = 0, moved = 0;
  for (let k = 0; k < 60 * 8 - 2; k++) { B.step(1 / 60, her); moved = Math.max(moved, Math.abs(B.s - s0)); }
  windups = ev.slice(n0).filter((e) => e.type === 'phase' && e.phase === 'windup').length;
  const heldHits = ev.slice(n0).filter((e) => e.type === 'damage').length;
  for (let k = 0; k < 60; k++) B.step(1 / 60, her);
  const after = B.state;
  // a dead rear: coupling 0 broken (every drum behind it inert, the reel's with them)
  let hauls = 0, lashes = 0, decisions = 0;
  for (let trial = 0; trial < 10; trial++) {
    const { B: D } = atStop(trial), L2 = LOOPS[LOOPS.length - 1];
    D.hitCoupling(4, 1e9);
    for (let k = 0; k < 60; k++) D.step(1 / 60, null);
    const R = rng(trial);
    for (let k = 0; k < 60 * 30; k++) { const her2 = k % 120 < 60 ? centre(L2) : { x: D.pose[6].x + (R() - 0.5) * 8, z: D.pose[6].z + (R() - 0.5) * 8 }; D.step(1 / 60, her2); }
    decisions += D.decisions.length; hauls += D.decisions.filter((d) => d.id === 'haul').length; lashes += D.decisions.filter((d) => d.id === 'lash').length;
  }
  report('answers', { cut, cutHits, survivedCut: survived, net: { dropped, windups, heldHits, movedM: +moved.toFixed(3), after }, deadRear: { decisions, hauls, lashes } });
  assert.equal(cut, 10); assert.equal(cutHits, 0); assert.equal(survived, 10);
  assert.equal(dropped, 'slack'); assert.equal(windups, 0); assert.equal(heldHits, 0); assert.ok(moved < 1e-9); assert.notEqual(after, 'held');
  assert.ok(decisions >= 10); assert.equal(hauls, 0); assert.equal(lashes, 0);
});

test('the kit: Brine winds it up x1.6 slower and it crawls; Dust darkens its lamp and it chooses no blow for 6 s', () => {
  const { B, ev } = atStop(1);
  for (const k of Object.keys(B.cool)) if (k !== 'coil') B.cool[k] = 1e9;
  B.seize(8);
  const her = provoke(B, 'coil');
  for (let k = 0; k < 120; k++) B.step(1 / 60, her);
  const w = ev.find((e) => e.type === 'phase' && e.phase === 'windup'), s = ev.find((e) => e.type === 'phase' && e.phase === 'strike');
  const seizedWindup = s.t - w.t;
  const { B: D, ev: e2 } = atStop(2);
  D.blind(6);
  const lamps = new Set();
  for (let k = 0; k < 60 * 5.9; k++) { D.step(1 / 60, provoke(D, 'coil')); lamps.add(D.lamp); }
  const blindDecisions = D.decisions.length;
  for (let k = 0; k < 60 * 3; k++) D.step(1 / 60, provoke(D, 'coil'));
  report('kit', { seizedWindupS: +seizedWindup.toFixed(3), bar: +(DREDGE_RULES.coil.windupS * DREDGE_RULES.seized.windupK).toFixed(3), blindLamps: [...lamps], blindDecisions, after: D.decisions.length, cues: e2.filter((e) => e.id === 'dredge-lamp-dark').length });
  assert.ok(Math.abs(seizedWindup - DREDGE_RULES.coil.windupS * DREDGE_RULES.seized.windupK) < 0.03);
  assert.deepEqual([...lamps], ['dark']); assert.equal(blindDecisions, 0); assert.ok(D.decisions.length > 0);
});

test('the hunt: struck from 16 m it comes at her along a line it lays (joints <= 30 deg, never in the sea, hull above the sand); left alone 6 s it goes back to its round and its stops', () => {
  const rows = [];
  for (let trial = 0; trial < 6; trial++) {
    const { B } = atStop(trial * 2);
    const m = B.pose[3], a = (trial / 6) * Math.PI * 2;
    let her = { x: m.x + Math.cos(a) * 16, z: m.z + Math.sin(a) * 16 };
    if (heightAt(her.x, her.z) < 1.2) her = { x: m.x - Math.cos(a) * 16, z: m.z - Math.sin(a) * 16 };
    B.struckBy();
    let closeAt = null, worstJ = 0, lowestGround = Infinity;
    for (let k = 0; k < 60 * 40; k++) {
      B.step(1 / 60, her);
      for (let i = 1; i < 7; i++) worstJ = Math.max(worstJ, Math.abs(B.pose[i].joint) * 180 / Math.PI);
      for (let i = 0; i < 7; i++) lowestGround = Math.min(lowestGround, heightAt(B.pose[i].x, B.pose[i].z));
      let nd = Infinity; for (let i = 0; i < 7; i++) nd = Math.min(nd, Math.hypot(her.x - B.pose[i].x, her.z - B.pose[i].z));
      if (closeAt === null && nd <= DREDGE_RULES.coil.reachM) closeAt = B.t;
    }
    const huntedMode = B.mode;
    // she leaves (gone from the beach) and stops striking: back to its round, then its stops
    const t0 = B.t; let backAt = null, stopAt = null;
    for (let k = 0; k < 60 * 200 && stopAt === null; k++) { B.step(1 / 60, null); if (backAt === null && B.mode === 'round') backAt = B.t; if (backAt !== null && B.state === 'stop') stopAt = B.t; for (let i = 1; i < 7; i++) worstJ = Math.max(worstJ, Math.abs(B.pose[i].joint) * 180 / Math.PI); }
    rows.push({ closeS: closeAt === null ? null : +(closeAt - (B.t - 40 - (B.t - t0))).toFixed(1), huntedMode, worstJointDeg: +worstJ.toFixed(1), lowestGroundM: +lowestGround.toFixed(2), backToRoundS: backAt === null ? null : +(backAt - t0).toFixed(1), nextStopS: stopAt === null ? null : +(stopAt - t0).toFixed(1) });
  }
  report('hunt', rows);
  for (const r of rows) {
    assert.ok(r.worstJointDeg <= 30, `joint ${r.worstJointDeg}`);
    assert.ok(r.lowestGroundM >= DREDGE_RULES.hunt.shoreM - 0.2, `in the sea ${r.lowestGroundM}`);
    assert.ok(r.backToRoundS !== null && r.nextStopS !== null, 'back to its round and its stops');
  }
  assert.ok(rows.filter((r) => r.closeS !== null).length >= 5, 'it came at her');
});

test('the fight played (her input\'s rules, 10 seeds a rung, rungs 2-4): every beat reached inside its budget, lowest hp >= 25', () => {
  const BUDGET = { 'dredge-seen': 30, 'haul-taut': 40, couplings: 60, reel: 30 };
  const rows = [];
  for (const rung of [2, 3, 4]) for (let s = 1; s <= 10; s++) rows.push(playDredgeFight({ seed: rung * 100 + s, rung }));
  const over = [];
  for (const r of rows) for (const [b, lim] of Object.entries(BUDGET)) if (!r.beats[b] || r.beats[b].tookS > lim) over.push({ seed: r.seed, beat: b, tookS: r.beats[b]?.tookS ?? null });
  const by = (rung) => rows.filter((r) => r.rung === rung);
  report('fight', Object.fromEntries([2, 3, 4].map((g) => [`rung${g}`, { ok: by(g).filter((r) => r.ok).length, lowestHp: Math.min(...by(g).map((r) => r.lowestHp)), meanHp: +(by(g).reduce((s, r) => s + r.lowestHp, 0) / 10).toFixed(1), worstS: Object.fromEntries(Object.keys(BUDGET).map((b) => [b, Math.max(...by(g).map((r) => r.beats[b]?.tookS ?? Infinity))])), blows: by(g).reduce((s, r) => s + r.numbers.blows, 0), hitsTaken: by(g).reduce((s, r) => s + r.numbers.hitsTaken.length, 0) }])));
  if (over.length) report('fight-over', over);
  assert.equal(rows.filter((r) => r.ok).length, rows.length, rows.filter((r) => !r.ok).map((r) => `${r.seed}: ${r.why}`).join('; '));
  assert.equal(over.length, 0);
});
