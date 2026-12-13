/**
 * THE DREDGE FIGHT, PLAYED IN NODE (Milestone 4 build-out 4, area E: behaviour and play; brief §8 DR4-DR7, §3.6 leg 10's
 * beats dredge-seen, haul-taut, couplings, reel). The game's own brain (src/instruments/kinds/dredge/rules.js) on its own
 * round and the island's own ground, against a player who acts by the rules her input has in the game:
 *
 *   she runs at her jog (player.js SPEEDS.jog), rolls DODGE_DIST over DODGE_T with i-frames IFRAME_IN-IFRAME_OUT (player.js),
 *   draws the bow in the bow's draw time and looses a Reed Arrow (weapons.js AMMO.hunter: impact 30, x3 on a weak point:
 *   the coupling's seal), cuts a loop with the lance's strike, pries the reel with the lance's PRY once the reel is down
 *   (its drum inert behind a broken coupling: kit.js isDown / pryablePart, as the live kind sets it).
 *
 * Every number she acts on is read from the game's files at this commit (`readGame`), so the play refuses to run if a
 * line it reads has changed. What she sees is what the page shows: a blow's wind-up (the lamp hostile and the cue) is
 * read after her reaction time; a Haul Taut by its song.
 *
 *   playDredgeFight({ seed, rung, reactS, aimP }) -> { ok, why, hp, lowestHp, beats: { 'dredge-seen': {tookS, hp}, ... },
 *                                                     numbers: { blows, hits, dodged, cuts, arrows, ... } }
 *
 * Rungs 2-4: her health is 100 on every rung (player.js maxHealth) and no rung's mods change the damage she takes (they
 * cap the react: knockdownMode); a rung changes her reaction here only through `reactS` (the play's seeded spread).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DredgeBrain, DREDGE_RULES, workRound } from '../../../../src/instruments/kinds/dredge/rules.js';
import { LOOPS, clearLoops, loopAt, nearestRope } from '../../../../src/instruments/kinds/dredge/cable.js';
import { TRAIN } from '../../../../src/instruments/kinds/dredge/form.js';
import { heightAt } from '../../../../src/world/island/recipe.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Her numbers, read from the game's files (refuses when a line it reads has changed). */
export function readGame() {
  const P = readFileSync(path.join(REPO, 'src/entities/player.js'), 'utf8'), W = readFileSync(path.join(REPO, 'src/combat/weapons.js'), 'utf8');
  const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`cannot read ${what}`); return Number(m[1]); };
  const hunter = /id: 'hunter'[\s\S]*?impact: ([\d.]+)/.exec(W);
  if (!hunter) throw new Error('cannot read the Reed Arrow\'s impact (src/combat/weapons.js AMMO.hunter)');
  return {
    jog: num(P, /jog: ([\d.]+),/, 'SPEEDS.jog'), dodgeT: num(P, /const DODGE_T = ([\d.]+);/, 'DODGE_T'), dodgeDist: num(P, /const DODGE_DIST = ([\d.]+);/, 'DODGE_DIST'),
    iIn: num(P, /const IFRAME_IN = ([\d.]+);/, 'IFRAME_IN'), iOut: num(P, /const IFRAME_OUT = ([\d.]+);/, 'IFRAME_OUT'),
    hp: num(P, /this\.maxHealth = ([\d.]+);/, 'maxHealth'), arrow: Number(hunter[1]), weakMult: 3,
    drawS: 0.7 + 0.42,              // combat.js: nockTime + drawTime (0.42 + 0.70), the shot-to-shot of gate A51
    pryS: 0.95,                     // melee.js pry(): the urgent draw and the low thrust to its contact
    cutReachM: 1.9, cutS: 0.45,     // the lance's strike: its reach in front of her and the click to the contact
  };
}

/** A seeded random (mulberry32). */
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Where a coupling's seal stands now (between drum k and drum k+1, on the train's axis). */
export function couplingAt(pose, k) {
  const a = pose[k], b = pose[k + 1], h = TRAIN.drumL / 2;
  const ax = a.x - Math.sin(a.yaw) * h, az = a.z - Math.cos(a.yaw) * h, bx = b.x + Math.sin(b.yaw) * h, bz = b.z + Math.cos(b.yaw) * h;
  return { x: (ax + bx) / 2, z: (az + bz) / 2 };
}

/** The reel's hub (behind drum 7). */
export function reelAt(pose) { const q = pose[6]; return { x: q.x - Math.sin(q.yaw) * (TRAIN.drumL / 2 + TRAIN.reelBehind), z: q.z - Math.cos(q.yaw) * (TRAIN.drumL / 2 + TRAIN.reelBehind) }; }

/**
 * One seeded fight. `rung` (2-4) only labels the run; `reactS` [lo, hi] her reaction to a tell; `aimP(d)` her chance to put
 * a loosed arrow on a 0.36 m seal at d m.
 */
/** Her reaction to a tell by rung (s): a newer hand on rung 2, a practised one on rung 4. */
export const REACT_BY_RUNG = Object.freeze({ 2: [0.3, 0.7], 3: [0.25, 0.6], 4: [0.2, 0.5] });

export function playDredgeFight({ seed = 1, rung = 3, reactS = REACT_BY_RUNG[rung] ?? [0.25, 0.6], aimP = (d) => Math.max(0.35, Math.min(0.9, 1.05 - 0.035 * d)), maxS = 240, dt = 1 / 30 } = {}) {
  const G = readGame(), R = rng(seed), W = workRound();
  clearLoops();
  const B = new DredgeBrain({ path: W.path, stops: W.stops, groundAt: heightAt, s: R() * W.path.len * 0.25 });
  // it has worked a while before she comes: loops on the sand
  for (let k = 0; k < 60 * 20 * 4; k++) { B.step(1 / 20, null); if (LOOPS.length >= 2 && B.state === 'stop') break; }
  const ev = [];
  B.emit = (type, p) => ev.push({ type, ...p, t: B.t });
  const mid0 = B.pose[3], inside = { x: Math.cos(mid0.yaw), z: -Math.sin(mid0.yaw) };
  // she comes down the beach from 46 m off its landward side
  const sideSgn = W.path.inside(mid0.x + inside.x, mid0.z + inside.z) ? 1 : -1;
  const her = { x: mid0.x + inside.x * sideSgn * 46, z: mid0.z + inside.z * sideSgn * 46 };
  let hp = G.hp, lowest = hp, t = 0, stage = 'approach', stageT = 0, beatStart = 0;
  const beats = {}, numbers = { arrows: 0, arrowHits: 0, cuts: 0, rolls: 0, hitsTaken: [], evaded: 0, react: [] };
  let roll = null, tell = null, draw = null, action = null, seenAt = null, haulSurvived = false, pried = false;
  const react = () => { const r = reactS[0] + R() * (reactS[1] - reactS[0]); numbers.react.push(+r.toFixed(2)); return r; };
  const done = (id) => { beats[id] = { tookS: +(t - beatStart).toFixed(1), hp: Math.round(hp) }; beatStart = t; };
  const move = (gx, gz, speed) => { const dx = gx - her.x, dz = gz - her.z, L = Math.hypot(dx, dz); if (L < 1e-3) return 0; const st = Math.min(L, speed * dt); her.x += dx / L * st; her.z += dz / L * st; return L; };
  const invulnerable = () => roll && t - roll.t0 >= G.iIn && t - roll.t0 <= G.iOut;
  const startRoll = (dx, dz) => { const L = Math.hypot(dx, dz) || 1; roll = { t0: t, x0: her.x, z0: her.z, dx: dx / L, dz: dz / L }; numbers.rolls++; draw = null; action = null; };
  /** The way out of a blow, read at its tell: away from the train's nearest drum, or square to the lash's line. */
  const dodgeDir = (attack) => {
    if (attack === 'lash') { const r = reelAt(B.pose), ax = her.x - r.x, az = her.z - r.z; return { x: -az, z: ax }; }
    let n = null, bd = Infinity;
    for (let i = 0; i < 7; i++) { const q = B.pose[i], d = Math.hypot(her.x - q.x, her.z - q.z); if (d < bd) { bd = d; n = q; } }
    if (attack === 'drag') { const f = B.pose[0], fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), across = (her.x - f.x) * fz - (her.z - f.z) * fx, s = across >= 0 ? 1 : -1; return { x: fz * s, z: -fx * s }; }
    return { x: her.x - n.x, z: her.z - n.z };
  };
  let lastLen = 0;
  for (; t < maxS; t += dt) {
    stageT += dt;
    // the brain sees her (none while she is not on the beach yet: 46 m)
    lastLen = ev.length;
    B.step(dt, her);
    for (let i = lastLen; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'phase' && e.phase === 'windup') tell = { attack: e.attack, at: t + react() };
      if (e.type === 'damage' && e.target === 'brea') {
        if (invulnerable()) { numbers.evaded++; if (e.attack === 'haul') haulSurvived = true; continue; }
        hp -= e.amount; numbers.hitsTaken.push({ attack: e.attack, amount: e.amount, t: +t.toFixed(1) });
        if (e.knockdown) { roll = null; action = { kind: 'down', until: t + 1.6 }; draw = null; }
      }
      if (e.type === 'haul-survived') haulSurvived = true;
    }
    lowest = Math.min(lowest, hp);
    if (hp <= 0) return { ok: false, why: `she fell at ${t.toFixed(1)} s (${stage})`, seed, rung, hp: 0, lowestHp: 0, beats, numbers: { ...numbers, ...B.stats } };
    // a roll in progress carries her
    if (roll) {
      const u = Math.min(1, (t - roll.t0) / G.dodgeT);
      her.x = roll.x0 + roll.dx * G.dodgeDist * u; her.z = roll.z0 + roll.dz * G.dodgeDist * u;
      if (u >= 1) roll = null;
      continue;
    }
    if (action?.kind === 'down') { if (t < action.until) continue; action = null; }
    // a tell read: roll out of it (Haul Taut: out of the loop, away from the train), unless she is too far for it to matter
    if (tell && t >= tell.at) {
      const a = tell.attack; tell = null;
      if (a === 'haul') { const L = loopAt(her); if (L) { const c = centre(L), d = { x: her.x - c.x, z: her.z - c.z }, m = Math.hypot(d.x, d.z); startRoll(m > 0.3 ? d.x : c.x - B.pose[3].x, m > 0.3 ? d.z : c.z - B.pose[3].z); continue; } }
      else { const D = dodgeDir(a); startRoll(D.x, D.z); continue; }
    }
    const near = nearestDrum(B, her);
    if (seenAt === null && near.d <= 35) { seenAt = t; done('dredge-seen'); stage = 'haul'; stageT = 0; }
    if (stage === 'approach') { move(B.pose[3].x, B.pose[3].z, G.jog); continue; }
    if (stage === 'haul') {
      if (haulSurvived) { done('haul-taut'); stage = 'couplings'; stageT = 0; continue; }
      // into the newest loop of its own, and stand at its middle (a loop she cuts is no haul: she waits in it)
      const L = LOOPS.filter((l) => l.state === 'slack' && B.loopIds.includes(l.id)).pop() || LOOPS.find((l) => l.state === 'lifting');
      if (L) { const c = centre(L); move(c.x, c.z, G.jog); }
      else move(B.pose[3].x + 7, B.pose[3].z, G.jog);
      continue;
    }
    if (stage === 'couplings') {
      if (B.broken >= 2) { done('couplings'); stage = 'reel'; stageT = 0; draw = null; continue; }
      // keep 9-12 m off the nearest working drum, out of the coil's reach and the lash's line; shoot the nearest live seal
      const want = 11, f = nearestDrum(B, her), dx = her.x - f.q.x, dz = her.z - f.q.z, L = Math.hypot(dx, dz) || 1;
      // a loop under her (a lash's coil): out of it first
      const under = loopAt(her);
      if (under && !draw) { const c = centre(under); move(her.x + (her.x - c.x) * 3, her.z + (her.z - c.z) * 3, G.jog); continue; }
      if (f.d < 7 && !draw) { const gx = f.q.x + dx / L * want, gz = f.q.z + dz / L * want; if (heightAt(gx, gz) > 1.0) move(gx, gz, G.jog); else move(her.x - dz / L * 3, her.z + dx / L * 3, G.jog); continue; }
      // a lifting loop under her: it is a haul (the tell above rolls her out)
      if (!draw) draw = { t0: t, k: targetCoupling(B, her) };
      if (draw && t - draw.t0 >= G.drawS) {
        const k = draw.k, c = couplingAt(B.pose, k), d = Math.hypot(c.x - her.x, c.z - her.z);
        numbers.arrows++;
        if (R() < aimP(d)) { numbers.arrowHits++; B.struckBy(); B.hitCoupling(k, G.arrow * G.weakMult); }
        else B.struckBy();
        draw = null;
      }
      continue;
    }
    if (stage === 'reel') {
      if (pried) { done('reel'); stage = 'done'; break; }
      const r = reelAt(B.pose), d = Math.hypot(r.x - her.x, r.z - her.z);
      // the reel is down once its drum is inert: PRY from beside it
      if (d > 1.5) { move(r.x, r.z, G.jog); continue; }
      if (!action) action = { kind: 'pry', until: t + G.pryS };
      if (action.kind === 'pry' && t >= action.until) { if (B.inert(6) && B.pryReel() === 3) pried = true; action = null; }
      continue;
    }
    // a slack loop in her path while she walks: she cuts it (her lance; the brain's cut)
    const rope = nearestRope(her);
    if (rope && rope.d < G.cutReachM && B.attack?.id === 'haul' && B.attack.loopId === rope.loop.id) { B.cutLoop(rope.loop.id); numbers.cuts++; }
  }
  const all = ['dredge-seen', 'haul-taut', 'couplings', 'reel'];
  const missing = all.filter((b) => !beats[b]);
  return { ok: !missing.length && lowest >= 25, why: missing.length ? `not reached: ${missing.join(', ')} (stage ${stage})` : lowest < 25 ? `lowest hp ${lowest}` : null, seed, rung, hp: Math.round(hp), lowestHp: Math.round(lowest), tookS: +t.toFixed(1), beats, numbers: { ...numbers, ...B.stats, broken: B.broken, reel: B.reel, mode: B.mode } };
}

function centre(L) { let x = 0, z = 0; for (const p of L.points) { x += p.x; z += p.z; } return { x: x / L.points.length, z: z / L.points.length }; }

function nearestDrum(B, p) {
  let d = Infinity, q = null, i0 = -1;
  for (let i = 0; i < 7; i++) { if (B.inert(i)) continue; const e = Math.hypot(p.x - B.pose[i].x, p.z - B.pose[i].z); if (e < d) { d = e; q = B.pose[i]; i0 = i; } }
  if (!q) { q = B.pose[0]; d = Math.hypot(p.x - q.x, p.z - q.z); }
  return { d, q, i: i0 };
}

/** The live coupling nearest her (ties: the front one: breaking it kills the most). */
function targetCoupling(B, her) {
  let best = 0, bd = Infinity;
  for (let k = 0; k < 6; k++) { if (B.couplings[k].broken) continue; const c = couplingAt(B.pose, k), d = Math.hypot(c.x - her.x, c.z - her.z) + k * 0.4; if (d < bd) { bd = d; best = k; } }
  return best;
}

/** Ten seeded plays per rung (2-4): the rows' numbers. */
export function playRungs({ seeds = 10, rungs = [2, 3, 4] } = {}) {
  const out = [];
  for (const rung of rungs) for (let s = 1; s <= seeds; s++) out.push(playDredgeFight({ seed: rung * 100 + s, rung }));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rows = playRungs();
  for (const r of rows) console.log(JSON.stringify({ rung: r.rung, seed: r.seed, ok: r.ok, why: r.why, lowestHp: r.lowestHp, tookS: r.tookS, beats: r.beats, blows: r.numbers.blows, hits: r.numbers.hits, dodged: r.numbers.dodged, arrows: r.numbers.arrows, arrowHits: r.numbers.arrowHits, taken: r.numbers.hitsTaken.map((h) => h.attack).join(',') }));
  console.log(`# ${rows.filter((r) => r.ok).length} of ${rows.length} ok; lowest hp ${Math.min(...rows.map((r) => r.lowestHp))}`);
}
