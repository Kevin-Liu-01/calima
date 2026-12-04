/**
 * M3 area D: the worth rows NT0 (the baseline with the first hour's kit), NT5 (the net), NT6 (the Dust Pot) and NT7
 * (the Dust-Puff arrow), in Node, 10 seeded runs each (M3 brief §7). A SCENARIO MODEL, not the page: it steps the
 * game's own rules where they exist and states every other number it uses.
 *
 *   node tools/gates/combat/m3/worth.mjs [--json out.json] [--runs 10]
 *
 * From the game: the Sickles' rings and feints (`circlePos`, SICKLE_RULES, PACK.attackCd), their health (art-kind's
 * 400, armour 0.1), the arrows (weapons.js AMMO: impact, speed), the net (net.js: the cast's clock, its flight, the
 * round, `foulsOnLanding`, the hold), the pots (pots.js: the cast's clock, the flight), Clouded (status.js: 6 s, the
 * lock broken), the Flag (perception.js FLAG: 8 s), the search (ai/tables.js SEARCH: 12-20 s, x1.15 after an alarm;
 * machine.js: alert to search after 4.5 s unseen), the Spindle's ring (kinds/spindle/rules.js: Dust stops it 2.0 s and
 * exposes the bearing; Brine halves it and it still deflects), her speeds (bench SPEEDS: jog 5.0, sprint 6.8, crouch
 * 1.4). Stated here (no game constant): the Sabina's draw 0.65 s (bible §8.4) and 0.25 s to settle the aim; a dodge
 * costs 0.7 s of shooting; aim error sigma 0.25 m at the target (lead and sway), body hit radius 0.7 m (Sickle).
 */
import { writeFileSync } from 'node:fs';
import { circlePos, SICKLE_RULES, PACK } from '../../../../src/instruments/kinds/sickle-rules.js';
import { AMMO } from '../../../../src/combat/weapons.js';
import { NET_CAST, NETS, netVelocity, flyNet } from '../../../../src/combat/net.js';
import { POT_CAST, castVelocity, flyPot } from '../../../../src/combat/pots.js';
import { STATUS, ST } from '../../../../src/combat/status.js';
import { FLAG } from '../../../../src/entities/machines/ai/perception.js';
import { SEARCH } from '../../../../src/entities/machines/ai/tables.js';
import { SpindleRing, SPINDLE_RULES } from '../../../../src/instruments/kinds/spindle/rules.js';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(flag('--runs', 10));
const DT = 1 / 30;
const STATED = Object.freeze({ drawS: 0.65, settleS: 0.25, dodgeS: 0.7, aimSigmaM: 0.25, sickleHitR: 0.7, sickleHp: 400, sickleArmor: 0.1, alertToSearchS: 4.5, budgetS: 120 });
const SPEED = Object.freeze({ jog: 5.0, sprint: 6.8, crouch: 1.4 });

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); };
const span = (R, [a, b]) => a + (b - a) * R();
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/* ------------------------------------------------ NT5: two Sickles circling her ------------------------------------ */
/**
 * She stands at the origin; the pack of two circles her (circlePos; member 0 on the inner ring). Every
 * `PACK.attackCd` one living, unfouled member attacks and she dodges (`dodgeS` lost). She shoots the bow at the
 * nearer living target (Barbed while she has them, 18; then Reed): each shot `drawS + settleS`, the arrow at its
 * speed, the target led to where it will be (its own path, read with no knowledge of a feint) with `aimSigmaM` of
 * error; a hit takes its impact x (1 - armour). Done: both down (baseline), or one down and the other held by the net.
 * With the net: she shoots the inner one; once its remaining health would fall within the net's hold less the cast
 * and the flight, she casts the net at the outer one's led point (the cast's clock and flight are net.js's), just after
 * one of its darts ends (a tell she can see; the next starts SICKLE_RULES.feintEvery later); a miss
 * lies where it fell and she does not walk into the pack for it (the bow finishes the job).
 */
function sickles(seed, withNet) {
  const R = rng(seed);
  const t0 = R() * 6;   // where in their circling the fight starts
  const S = [0, 1].map((i) => ({ i, hp: STATED.sickleHp, down: false, heldUntil: -1, pin: null }));
  const pos = (s, t) => (s.pin && t <= s.heldUntil ? s.pin : circlePos(s.i, 2, t0 + t, 0, 0));
  let t = 0, nextAttack = 1.5, busy = 0, barbed = 18, netUsed = false, netAt = null, shots = 0, hits = 0, dodges = 0;
  let arrow = null;   // { at, target, x, z }
  const held = (s, tt) => s.pin && tt <= s.heldUntil;
  while (t < STATED.budgetS) {
    // the pack's attack
    if (t >= nextAttack) {
      const free = S.filter((s) => !s.down && !held(s, t));
      if (free.length) { busy = Math.max(busy, t + STATED.dodgeS); dodges++; }
      nextAttack = t + PACK.attackCd + 0.9;   // the wind-up and the move before the cooldown starts
    }
    // the net's flight lands
    if (netAt && t >= netAt.t) {
      const tg = S[1 - netAt.on];
      const p = pos(tg, t);
      if (Math.hypot(p.x - netAt.x, p.z - netAt.z) <= NETS.hand.openR + 0.35 * 0.75 && !tg.down) { tg.pin = p; tg.heldUntil = t + NETS.hand.holdS; }
      netAt = null;
    }
    // an arrow arrives
    if (arrow && t >= arrow.at) {
      const s = arrow.target;
      if (!s.down) {
        const p = pos(s, t);
        if (Math.hypot(p.x - arrow.x, p.z - arrow.z) <= STATED.sickleHitR) { s.hp -= arrow.dmg * (1 - STATED.sickleArmor); hits++; if (s.hp <= 0) s.down = true; }
      }
      arrow = null;
    }
    const live = S.filter((s) => !s.down);
    const done = live.length === 0 || (live.length === 1 && held(live[0], t));
    if (done) return { t, shots, hits, dodges, net: withNet ? (S.some((s) => s.pin) ? 'held' : netUsed ? 'missed' : 'unused') : null };
    if (t >= busy && !arrow) {
      const target = live.length === 2 && withNet ? S[0] : live.sort((a, b) => Math.hypot(pos(a, t).x, pos(a, t).z) - Math.hypot(pos(b, t).x, pos(b, t).z))[0];
      // the net: cast at the other one when the target's remaining health is about one hold's worth of shooting
      const other = S[1 - target.i];
      const perShot = (barbed > 0 ? AMMO.hardpoint.impact : AMMO.hunter.impact) * (1 - STATED.sickleArmor) * 0.85;
      const cycle = STATED.drawS + STATED.settleS + 0.15;
      const left = Math.ceil(target.hp / perShot) * cycle;
      const castLead = NET_CAST.releaseAt + 0.9;
      // (she reads the outer one's dart: she casts just after one ends, so no dart starts while the net is in the
      // air; the darts come every feintEvery s and last feintS, so she sees the gap, not the clock)
      const darting = (tt) => circlePos(other.i, 2, t0 + tt, 0, 0).feint;
      const justOut = !darting(t) && darting(t - 0.4);
      if (withNet && !netUsed && !other.down && left <= NETS.hand.holdS - castLead - 0.6 && (justOut || left <= 1.2)) {
        // she casts: the release at releaseAt; where the outer one will be when the net lands (led, no feint known)
        const tr = t + NET_CAST.releaseAt;
        const guess = circlePos(other.i, 2, t0 + tr + 0.9, 0, 0);   // (a feint-free lead: the dart is not known)
        const hand = { x: 0, y: 0.95, z: 0 };
        const aim = { x: guess.x + gauss(R) * 0.35, y: 0, z: guess.z + gauss(R) * 0.35 };
        const L = flyNet(hand, netVelocity(hand, aim, {}), () => 0);
        netAt = { t: tr + L.t, x: L.x, z: L.z, on: target.i };
        netUsed = true;
        busy = t + NET_CAST.total;
      } else {
        // a shot: drawn and settled, then the arrow to where it leads
        const ammo = barbed > 0 ? AMMO.hardpoint : AMMO.hunter;
        if (barbed > 0) barbed--;
        const tr = t + STATED.drawS + STATED.settleS;
        const p0 = pos(target, tr);
        const fl = Math.hypot(p0.x, p0.z) / ammo.speed;
        const lead = held(target, tr + fl) ? pos(target, tr + fl) : circlePos(target.i, 2, t0 + tr + fl, 0, 0);
        // the lead reads its path with no feint (a dart she cannot know)
        const plain = { x: lead.x, z: lead.z };
        arrow = { at: tr + fl, target, x: plain.x + gauss(R) * STATED.aimSigmaM, z: plain.z + gauss(R) * STATED.aimSigmaM, dmg: ammo.impact };
        shots++;
        busy = tr + 0.15;
      }
    }
    t += DT;
  }
  return { t: STATED.budgetS, shots, hits, dodges, net: null, timedOut: true };
}

/* ------------------------------------------------ NT6: a Plumb's lock, from Flagged, to the reed unseen ---------------- */
/**
 * A Plumb 15 m from her has Flagged her (alert, lamp lit; FLAG.duration 8 s: it knows where she is). The reed is 20 m
 * away (jittered +-3 m), cover 6 m (+-1).
 * Baseline: she sprints to the cover; the lock breaks when she has been unseen for 4.5 s AND the Flag has run out;
 * then it searches 12-20 s x1.15 round where it last knew her (SEARCH.radius 6-18 m, which holds her way to the reed),
 * and she waits it out behind the cover, then crouch-walks to the reed (crouch 1.4 m/s, 2 m less than from the start).
 * Dust Pot: she casts at its feet where she stands (POT_CAST, the flight solved from her hand): Clouded at the cloud
 * breaks the lock and resets it to calm; its lamp is dark 6 s, in which it cannot see her; she jogs to the reed (5 m/s).
 * Unseen means: inside the dark (or out of sight). If the jog would not make it inside the dark, she crouches the rest.
 */
function plumb(seed, withDust) {
  const R = rng(seed);
  const reed = 20 + (R() - 0.5) * 6, cover = 6 + (R() - 0.5) * 2, dist = 15 + (R() - 0.5) * 4;
  if (!withDust) {
    const atCover = cover / SPEED.sprint;
    const lockBreak = Math.max(atCover + STATED.alertToSearchS, FLAG.duration);
    const search = span(R, SEARCH.duration) * 1.15;
    return { t: lockBreak + search + Math.max(0, reed - 2) / SPEED.crouch, lockBroken: lockBreak, search };
  }
  const hand = { x: 0, y: 1.0, z: 0.35 }, to = { x: 0, y: 0, z: dist };
  const v = castVelocity(hand, to, {});
  const L = flyPot(hand, v, () => 0);
  const clouded = POT_CAST.releaseAt + L.t;
  const darkEnd = clouded + STATUS[ST.blind].seconds;
  // she starts for the reed when the pot leaves her hand's follow-through
  const go = POT_CAST.total;
  const jogT = reed / SPEED.jog;
  let t = go + jogT;
  if (t > darkEnd) t = darkEnd + (reed - (darkEnd - go) * SPEED.jog) / SPEED.crouch;
  return { t, lockBroken: clouded, darkEnd };
}

/* ------------------------------------------------ NT7: expose and strike a Spindle's hub bearing --------------------- */
/**
 * A Spindle 20 m ahead (+-3), its ring spinning toward her. Under its rules (IK5) the bearing is exposed only while
 * Dust has stopped the ring (2.0 s); Brine halves the ring and it still deflects from the front.
 * Baseline (the first hour's kit with Brine, its best): Brine cannot expose the bearing: the run spends its budget.
 * Dust-Puff: one shot (draw, settle, flight) stops the ring; the next shot (draw, settle, flight) strikes the bearing,
 * if it lands inside the 2.0 s.
 * (Also measured, for the arrow's own worth against the M2 kit: the Dust Pot, cast from 14 m after jogging in, then
 * the bow out and a shot at the bearing inside the stop.)
 */
function spindle(seed, how) {
  const R = rng(seed);
  const d = 20 + (R() - 0.5) * 6;
  const ring = new SpindleRing();
  const shot = (dist) => STATED.drawS + STATED.settleS + dist / AMMO.shock.speed;
  if (how === 'brine') {
    ring.onStatus(ST.lock, STATUS[ST.lock].seconds);
    let t = 0; while (t < STATED.budgetS && !ring.bearingExposed()) { ring.step(DT); t += DT; }
    return { t, exposed: ring.bearingExposed() };
  }
  let t;
  if (how === 'puff') t = shot(d);
  else {
    const walk = Math.max(0, d - 14) / SPEED.jog;
    const hand = { x: 0, y: 1.0, z: 0.35 }, v = castVelocity(hand, { x: 0, y: 0, z: 14 }, {}), L = flyPot(hand, v, () => 0);
    t = walk + POT_CAST.releaseAt + L.t;
    t += POT_CAST.total - POT_CAST.releaseAt;   // the follow-through before the bow comes up
  }
  ring.onStatus(ST.blind, STATUS[ST.blind].seconds);
  const stopAt = t;
  const strike = t + shot(how === 'puff' ? d : 14) + 0.3 * R();   // (nock and a human beat)
  let tt = stopAt, ok = false;
  while (tt < strike + 1e-9) { ring.step(DT); tt += DT; }
  ok = ring.bearingExposed() || Math.abs(strike - stopAt - SPINDLE_RULES.dustStopS) < DT;
  return { t: ok ? strike : STATED.budgetS, exposedAt: +stopAt.toFixed(3), struck: ok };
}

/* ------------------------------------------------ the rows ----------------------------------------------------------- */
const runs = (fn) => Array.from({ length: RUNS }, (_, i) => fn(1000 + i * 17));
const row = (id, base, kit, what) => {
  const b = mean(base.map((r) => r.t)), k = mean(kit.map((r) => r.t));
  const better = 1 - k / b;
  return { id, what, baselineS: +b.toFixed(2), withS: +k.toFixed(2), betterPct: +(100 * better).toFixed(1), bar: '>= 30 % less', pass: better >= 0.30,
    baselineRuns: base.map((r) => +r.t.toFixed(2)), withRuns: kit.map((r) => +r.t.toFixed(2)) };
};
const S0 = runs((s) => sickles(s, false)), S1 = runs((s) => sickles(s, true));
const P0 = runs((s) => plumb(s, false)), P1 = runs((s) => plumb(s, true));
const D0 = runs((s) => spindle(s, 'brine')), D1 = runs((s) => spindle(s, 'puff')), D2 = runs((s) => spindle(s, 'pot'));
const out = {
  model: 'scenario model in Node (not the page); every number not read from the game is in STATED',
  stated: STATED, speeds: SPEED,
  NT0: { sickles: S0.map((r) => ({ t: +r.t.toFixed(2), shots: r.shots, hits: r.hits, dodges: r.dodges })), plumb: P0.map((r) => +r.t.toFixed(2)), spindleBrine: D0.map((r) => ({ t: +r.t.toFixed(2), exposed: r.exposed })) },
  NT5: { ...row('NT5', S0, S1, 'stop a pack of two Sickles from circling (both down; with the net: one down, the other held)'), nets: S1.map((r) => r.net) },
  NT6: row('NT6', P0, P1, "break a Plumb's lock from Flagged and reach the reed unseen"),
  NT7: row('NT7', D0, D1, "expose and strike a Spindle's hub bearing (baseline: Brine, the first hour's kit's best)"),
  NT7pot: row('NT7-vs-pot', D2, D1, 'the same, the Dust-Puff against the Dust Pot (reported, not the row)'),
};
for (const k of ['NT5', 'NT6', 'NT7', 'NT7pot']) { const r = out[k]; console.log(`${r.id.padEnd(11)} ${r.pass ? 'PASS' : 'FAIL'}  baseline ${r.baselineS} s, with ${r.withS} s: ${r.betterPct} % less (${r.bar})`); }
console.log('NT5 nets:', out.NT5.nets.join(' '));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
