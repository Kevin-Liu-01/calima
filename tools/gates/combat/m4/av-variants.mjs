/**
 * M4 area G-a: the late variants' rows AV0 (the worth scenarios played WITHOUT each new item), AV4 (each variant's one
 * number), AV5 (worth: >= 30 % better than AV0 on its intended target, by the M2.4 metric), AV6 (made, not bought) and
 * AV10 (sizes), in Node, 10 seeded runs a scenario. A SCENARIO MODEL, not the page: it steps the game's own rules where
 * they exist and states every other number it uses (STATED).
 *
 *   node tools/gates/combat/m4/av-variants.mjs [--json out.json] [--runs 10]
 *
 * From the game: weapons.js (MELEE, AMMO, LATE_VARIANTS), lanceStow.js LANCE_VARIANTS, melee.js's heavy clock
 * (windup x WINDUP_K 1.5, recover; the Counterweight's heavyTime), the machines' reactions (ai/tables.js REACT: the
 * stagger, the downed window, the cooldown; melee.js's Critical Hit on a downed kind, MELEE.crit.frac 0.4), the Tiller's
 * health, armour and attack table (kinds/tiller.js), the Screed's walk and its seal rule (screed-rules.js hitPart), the
 * Brine Pot (pots.js POT_CAST, its flight, the mist's 3 m), the gaff's hook-rip (gaff.js HOOK_RIP), the Sickles' rings
 * (sickle-rules.js circlePos, PACK), the nets (net.js NETS, NET_CAST, its flight, the hold, NetKit's Clearcut rule).
 * Stated here: in STATED (each says why).
 */
import { writeFileSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MELEE, AMMO, LATE_VARIANTS } from '../../../../src/combat/weapons.js';
import { REACT } from '../../../../src/entities/machines/ai/tables.js';
import { hitPart, makeParts, SCREED_RULES } from '../../../../src/instruments/kinds/screed-rules.js';
import { POT_CAST, POTS, castVelocity, flyPot } from '../../../../src/combat/pots.js';
import { HOOK_RIP, verbTotal } from '../../../../src/combat/gaff.js';
import { hookRipTear } from '../../../../src/combat/status.js';
import { circlePos, PACK } from '../../../../src/instruments/kinds/sickle-rules.js';
import { NETS, NET_CAST, NetKit, netVelocity, flyNet } from '../../../../src/combat/net.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(flag('--runs', 10));
const DT = 1 / 60;
// (the lance's clock, melee.js: WINDUP_K 1.5 on every windup; the strike's contact at 0.62 of it, CONTACT_K)
const WINDUP_K = 1.5, CONTACT_K = 0.62;
const STATED = Object.freeze({
  // the Tiller's cycle between attacks (s): its attack table has no cooldown of its own in Node; the page's AI picks
  // its next move 1.0-2.0 s after a recover (machine-ai ATTACK cadence, read off F23 films, not a constant)
  tillerCdS: [1.0, 2.0],
  // she stands in reach and swings back to back from the guard (no dodge: the committed lance, the worst case for
  // the baseline and the Counterweight alike); damage = impact x (1 - armour), as machine.js takeDamage does
  // the Screed's seal: she starts 6-10 m from the walking Screed, the seal 1.0 m off its side; she jogs 5.0 m/s
  startM: [6, 10], jog: 5.0, sealOffM: 1.0, ripReachM: HOOK_RIP.reach,
  // the Brine Pot's aim error on a walking Screed (led): sigma 0.6 m; a mist seizes a seal within its 3 m plus 0.8
  potSigmaM: 0.6,
  // the gaff verb cannot start inside a pot cast (both use her arms): the cast's whole clock (POT_CAST.total)
  // the bow (worth.mjs's: the Sabina's draw 0.65 s, 0.25 s to settle, 0.15 s to nock; aim sigma 0.25 m at a moving
  // Sickle, 0.12 m at a still, held one); Sickle health 400, armour 0.1, body hit radius 0.7 m; a dodge costs 0.7 s
  drawS: 0.65, settleS: 0.25, nockS: 0.15, aimSigmaM: 0.25, aimSigmaHeldM: 0.12, sickleHp: 400, sickleArmor: 0.1, sickleHitR: 0.7, dodgeS: 0.7,
  budgetS: 120,
});

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); };
const span = (R, [a, b]) => a + (b - a) * R();
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/* --------------------------------------------- the Counterweight: fell a Tiller with the lance ----------------------- */
const TILLER = { hp: 320, armor: 0.1, attacks: [[10, 0.5, 0.25, 0.7], [16, 0.48, 0.2, 0.6], [14, 0.48, 0.22, 0.7], [20, 0.6, 0.8, 0.9]] };
/** One fight. `how`: 'shepherd-heavy' | 'shepherd-lights' | 'counterweight'. Returns { t, taken, downs, staggers }. */
function tiller(seed, how) {
  const R = rng(seed), C = REACT.default;
  const tune = how === 'counterweight' ? LATE_VARIANTS.counterweight : { heavyTime: 1, heavyDamage: 1, knockdown: false };
  const M = { hp: TILLER.hp, state: 'attack', staggerT: 0, downedT: 0, cdT: 0, hist: [], atk: null, next: span(R, STATED.tillerCdS) * R() };
  let t = 0, taken = 0, downs = 0, staggers = 0, combo = 0;
  const stagger = (time) => { M.atk = null; M.staggerT = time; M.cdT = C.staggerCd + time; M.state = 'stagger'; staggers++; };
  const down = () => { M.atk = null; M.staggerT = 0; M.downedT = span(R, C.downedTime); M.cdT = C.staggerCd + M.downedT; M.hist.length = 0; M.state = 'downed'; downs++; };
  const onDamage = (dmg) => {   // ai/reactions.js onDamage, the stagger and downed half
    const frac = dmg / TILLER.hp;
    if (frac < C.staggerFrac || M.cdT > 0) return;
    M.hist.push(t); while (M.hist.length && t - M.hist[0] > C.downedWindow) M.hist.shift();
    if (frac >= C.downedFrac || M.hist.length >= C.downedStaggers) down(); else stagger(span(R, C.staggerTime));
  };
  // her swing: [contact at, ends at, impact]
  const swing = (t0) => {
    if (how === 'shepherd-lights') {
      const L = MELEE.light, i = combo % 3; combo++;
      const w = L.windup[i] * WINDUP_K, s = L.strike[i];
      return { at: t0 + w + s * CONTACT_K, end: t0 + w + s + L.recover[i] * (i === 2 ? 1 : 0.55), impact: L.damage[i], heavy: false };
    }
    const H = MELEE.heavy, w = H.windup * tune.heavyTime * WINDUP_K, s = H.strike;
    return { at: t0 + w + s * CONTACT_K, end: t0 + w + s + H.recover * tune.heavyTime, impact: H.damage * (tune.heavyDamage || 1), heavy: true };
  };
  let sw = swing(0), struck = false;
  while (t < STATED.budgetS) {
    // the Tiller
    if (M.cdT > 0) M.cdT = Math.max(0, M.cdT - DT);
    if (M.state === 'stagger') { M.staggerT -= DT; if (M.staggerT <= 0) { M.state = 'attack'; M.next = t + span(R, STATED.tillerCdS) * 0.5; } }
    else if (M.state === 'downed') { M.downedT -= DT; if (M.downedT <= 0) { M.state = 'attack'; M.next = t + span(R, STATED.tillerCdS) * 0.5; } }
    else if (!M.atk && t >= M.next) { const a = TILLER.attacks[Math.floor(R() * 4)]; M.atk = { dmg: a[0], hitAt: t + a[1] + a[2] * 0.5, end: t + a[1] + a[2] + a[3] }; }
    else if (M.atk) {
      if (!M.atk.hit && t >= M.atk.hitAt) { M.atk.hit = true; taken += M.atk.dmg; }
      if (t >= M.atk.end) { M.atk = null; M.next = t + span(R, STATED.tillerCdS); }
    }
    // her swing's contact
    if (!struck && t >= sw.at) {
      struck = true;
      const downed = M.state === 'downed';
      let impact = sw.impact;
      if (downed) impact = Math.max(impact, TILLER.hp * MELEE.crit.frac);
      const dmg = impact * (1 - TILLER.armor);
      M.hp -= dmg;
      if (M.hp <= 0) return { t: sw.at, taken, downs, staggers };
      if (!downed) onDamage(dmg);
      // the Counterweight's bob: a heavy that lands on a kind on its feet knocks it off them (melee.js forceState)
      if (sw.heavy && !downed && tune.knockdown && M.state !== 'downed') stagger(0.9);
    }
    if (t >= sw.end) { sw = swing(t); struck = false; }
    t += DT;
  }
  return { t: STATED.budgetS, taken, downs, staggers, timedOut: true };
}

/* --------------------------------------------- the Bronze Gaff: one ram seal off a walking Screed --------------------- */
/**
 * She starts `startM` from a Screed walking past her (SCREED_MOVE.walk 1.4 m/s, heading across her line), the gaff in
 * her hand. Without the Bronze Gaff (AV0: her best, the Boat Gaff and a Brine Pot): she casts the pot at the seal's led
 * point (the cast's release, its flight, a 3 m mist; aim sigma), the mist seizes the seal if it is within 3 m + 0.8 of
 * the mist's centre at landing (pots.js _affect), she jogs to the seal from the cast's end and hook-rips it (the hook-rip's
 * contact; hitPart 'hookRip' takes a seized seal off). A miss: she casts again (the second Brine Pot; the bible's start
 * gives her two). With the Bronze Gaff: she jogs to the seal and hook-rips it (hitPart 'bronzeRip').
 */
function seal(seed, bronze) {
  const R = rng(seed);
  const d0 = span(R, STATED.startM), walk = SCREED_RULES.walk;
  const hd = (R() - 0.5) * 0.6;                           // the Screed's heading off square to her line (rad)
  const sx = (t) => d0 * 0 + Math.cos(hd) * walk * t + STATED.sealOffM, sz = (t) => d0 + Math.sin(hd) * walk * t;
  const ripContact = HOOK_RIP.W + HOOK_RIP.H;
  const parts = makeParts();
  const jogTo = (t0, x0, z0) => {   // from (x0, z0) at t0, chase the seal until within the rip's reach
    let t = t0, x = x0, z = z0;
    while (t < STATED.budgetS) { const dx = sx(t) - x, dz = sz(t) - z, d = Math.hypot(dx, dz); if (d <= STATED.ripReachM) return { t, x, z }; x += dx / d * STATED.jog * DT; z += dz / d * STATED.jog * DT; t += DT; }
    return { t, x, z };
  };
  if (bronze) {
    const a = jogTo(0, 0, 0);
    const st = hitPart(parts, 'sealL', 'bronzeRip');
    return { t: a.t + ripContact, off: st === 'off', pots: 0 };
  }
  let t = 0, pots = 0, x = 0, z = 0;
  while (t < STATED.budgetS && pots < 2) {
    pots++;
    const tr = t + POT_CAST.releaseAt;
    const hand = { x, y: 1.0, z: z + 0.35 };
    // led: where the seal will be at the landing (one flight time's guess)
    let guess = { x: sx(tr + 1.0), y: 0, z: sz(tr + 1.0) };
    const v = castVelocity(hand, guess, {});
    const L = flyPot(hand, v, () => 0);
    guess = { x: sx(tr + L.t), z: sz(tr + L.t) };
    const aim = { x: guess.x + gauss(R) * STATED.potSigmaM, z: guess.z + gauss(R) * STATED.potSigmaM };
    const land = tr + L.t;
    const inMist = Math.hypot(sx(land) - aim.x, sz(land) - aim.z) <= POTS.brine.radius + 0.8;
    if (inMist) hitPart(parts, 'sealL', 'brine');
    const a = jogTo(t + POT_CAST.total, x, z);
    t = Math.max(a.t, land); x = a.x; z = a.z;
    if (parts.sealL.state === 'seized') { const st = hitPart(parts, 'sealL', 'hookRip'); return { t: t + ripContact, off: st === 'off', pots }; }
  }
  return { t: STATED.budgetS, off: false, pots, timedOut: true };
}

/* --------------------------------------------- the Wire Net: NT5, a pack of two Sickles stopped ---------------------- */
/**
 * The M2.4 net row exactly as tools/gates/combat/m3/worth.mjs NT5 plays it (ported, the net a parameter): she stands at
 * the origin; the pack of two circles her on its 9-14 m ring (circlePos); one attacks every PACK.attackCd + 0.9 s (a
 * lunge from the ring: she dodges, dodgeS lost). She shoots the inner one; once its remaining health is about one
 * hold's worth of shooting (THIS net's hold), she casts at the outer one just after a dart. Done: both down, or one down
 * and the other held. Also read: whether a packmate's Clearcut could reach the held one (the cut rule needs the
 * spinner within 2.8 m of it; from the ring the pack only lunges, the Clearcut starts within 4 m of her).
 */
function pack(seed, kind, full = false) {
  const R = rng(seed), NET = NETS[kind];
  const t0 = R() * 6;
  const S = [0, 1].map((i) => ({ i, hp: STATED.sickleHp, down: false, heldUntil: -1, pin: null }));
  const held = (s, tt) => s.pin && tt <= s.heldUntil;
  const pos = (s, t) => (held(s, t) ? s.pin : circlePos(s.i, 2, t0 + t, 0, 0));
  let t = 0, nextAttack = 1.5, busy = 0, barbed = 18, netUsed = false, netAt = null, arrow = null, shots = 0, clearcuts = 0;
  while (t < STATED.budgetS) {
    if (t >= nextAttack) {
      const free = S.filter((s) => !s.down && !held(s, t));
      if (free.length) { busy = Math.max(busy, t + STATED.dodgeS); if (Math.hypot(pos(free[0], t).x, pos(free[0], t).z) <= PACK.clearcutM) clearcuts++; }
      nextAttack = t + PACK.attackCd + 0.9;
    }
    if (netAt && t >= netAt.t) {
      const tg = S[1 - netAt.on], p = pos(tg, t);
      if (!tg.down && Math.hypot(p.x - netAt.x, p.z - netAt.z) <= NET.openR + 0.35 * 0.75) { tg.pin = { x: p.x, z: p.z }; tg.heldUntil = t + NET.holdS; }
      netAt = null;
    }
    if (arrow && t >= arrow.at) {
      const s = arrow.target;
      if (!s.down) { const p = pos(s, t); if (Math.hypot(p.x - arrow.x, p.z - arrow.z) <= STATED.sickleHitR) { s.hp -= arrow.dmg * (1 - STATED.sickleArmor); if (s.hp <= 0) s.down = true; } }
      arrow = null;
    }
    const live = S.filter((s) => !s.down);
    // (full: the fight to its end, both down: the fix round's reported row NT5-full; NT5 itself stops at one down, one held)
    if (live.length === 0 || (!full && live.length === 1 && held(live[0], t))) return { t, shots, clearcuts, net: S.some((s) => s.pin) ? 'held' : netUsed ? 'missed' : 'unused' };
    if (t >= busy && !arrow) {
      const target = live.length === 2 ? S[0] : live.sort((a, b) => Math.hypot(pos(a, t).x, pos(a, t).z) - Math.hypot(pos(b, t).x, pos(b, t).z))[0];
      const other = S[1 - target.i];
      const perShot = (barbed > 0 ? AMMO.hardpoint.impact : AMMO.hunter.impact) * (1 - STATED.sickleArmor) * 0.85;
      const cycle = STATED.drawS + STATED.settleS + STATED.nockS;
      const left = Math.ceil(target.hp / perShot) * cycle, castLead = NET_CAST.releaseAt + 0.9;
      const darting = (tt) => circlePos(other.i, 2, t0 + tt, 0, 0).feint;
      const justOut = !darting(t) && darting(t - 0.4);
      if (!netUsed && !other.down && left <= NET.holdS - castLead - 0.6 && (justOut || left <= 1.2)) {
        const tr = t + NET_CAST.releaseAt, guess = circlePos(other.i, 2, t0 + tr + 0.9, 0, 0), hand = { x: 0, y: 0.95, z: 0 };
        const aim = { x: guess.x + gauss(R) * 0.35, y: 0, z: guess.z + gauss(R) * 0.35 };
        const Lf = flyNet(hand, netVelocity(hand, aim, {}), () => 0, NET);
        netAt = { t: tr + Lf.t, x: Lf.x, z: Lf.z, on: target.i }; netUsed = true; busy = t + NET_CAST.total;
      } else {
        const ammo = barbed > 0 ? AMMO.hardpoint : AMMO.hunter; if (barbed > 0) barbed--;
        const tr = t + STATED.drawS + STATED.settleS, p0 = pos(target, tr), fl = Math.hypot(p0.x, p0.z) / ammo.speed;
        const lead = held(target, tr + fl) ? pos(target, tr + fl) : circlePos(target.i, 2, t0 + tr + fl, 0, 0);
        arrow = { at: tr + fl, target, x: lead.x + gauss(R) * STATED.aimSigmaM, z: lead.z + gauss(R) * STATED.aimSigmaM, dmg: ammo.impact };
        shots++; busy = tr + STATED.nockS;
      }
    }
    t += DT;
  }
  return { t: STATED.budgetS, shots, clearcuts, timedOut: true };
}

/* --------------------------------------------- AV4: the Wire Net against a packmate's Clearcut (NetKit itself) -------- */
function clearcutHold(kind) {
  const bus = { h: {}, on(t, f) { (this.h[t] ??= []).push(f); }, off() {}, emit(t, p) { for (const f of this.h[t] || []) f(p); } };
  const K = new NetKit({ events: bus, machines: { list: [] } });
  K.grant(kind); K.setKind(kind);
  const heldOne = { kind: 'sickle', position: { x: 0, z: 0 }, walkSpeed: 3, runSpeed: 5, attackRange: 2, alive: true };
  K._hold(heldOne);
  // a packmate 1.8 m off starts a Clearcut 1 s into the hold (its blades spin 0.6 s later, within PACK.clearcutHitM)
  let t = 0, spun = false;
  while (t < 12 && K.holds.length) { if (!spun && t >= 1) { spun = true; bus.emit('sickle-clearcut', { machine: { kind: 'sickle', position: { x: 1.8, z: 0 }, alive: true } }); } K.step(DT); t += DT; }
  return { heldS: +t.toFixed(2), cut: K.cuts[0]?.cut ?? null };
}

/* --------------------------------------------- the rows --------------------------------------------------------------- */
const runs = (fn) => Array.from({ length: RUNS }, (_, i) => fn(2000 + i * 31));
const better = (base, kit, key = 't') => 1 - mean(kit.map((r) => r[key])) / mean(base.map((r) => r[key]));
const r2 = (x) => +x.toFixed(2);
const out = { model: 'scenario model in Node (not the page); every number not read from the game is in STATED', stated: STATED, runs: RUNS };

// AV0 (recorded first: the scenarios without each new item)
const T_sh = runs((s) => tiller(s, 'shepherd-heavy')), T_sl = runs((s) => tiller(s, 'shepherd-lights')), T_cw = runs((s) => tiller(s, 'counterweight'));
const base0 = mean(T_sh.map((r) => r.t)) <= mean(T_sl.map((r) => r.t)) ? T_sh : T_sl;
const G_boat = runs((s) => seal(s, false)), G_bronze = runs((s) => seal(s, true));
const N_hand = runs((s) => pack(s, 'hand')), N_wire = runs((s) => pack(s, 'wire'));
// (fix round: NT5 played to its end, both Sickles down, the same player and the same seeds. Reported beside AV5, not in
// place of it: the frozen row is NT5, where a longer hold cannot count. For the owner's ruling on the Wire Net's AV5)
const NF_hand = runs((s) => pack(s, 'hand', true)), NF_wire = runs((s) => pack(s, 'wire', true));
out.AV0 = {
  tiller: { what: "fell one Tiller with the lance alone, the Shepherd's Lance (heavies back to back; lights reported)", heavyRuns: T_sh.map((r) => r2(r.t)), lightRuns: T_sl.map((r) => r2(r.t)), takenHeavy: T_sh.map((r) => r.taken), chosen: base0 === T_sh ? 'heavies' : 'lights' },
  seal: { what: 'one ram seal off a walking Screed with the Boat Gaff and the Brine Pot', runs: G_boat.map((r) => r2(r.t)), pots: G_boat.map((r) => r.pots), off: G_boat.map((r) => r.off) },
  pack: { what: 'NT5: a pack of two Sickles stopped (both down, or one down and the other held) with the bow and the Hand Net', runs: N_hand.map((r) => r2(r.t)), nets: N_hand.map((r) => r.net) },
};
// AV4
const H0 = MELEE.heavy.windup * WINDUP_K, H1 = H0 * LATE_VARIANTS.counterweight.heavyTime;
const D0 = MELEE.heavy.damage, D1 = D0 * LATE_VARIANTS.counterweight.heavyDamage;
const medium = { sizeClass: 'medium' }, large = { sizeClass: 'large' }, part = { tearable: true, tearHp: 55, attached: true };
const hcH = clearcutHold('hand'), hcW = clearcutHold('wire');
const sealBoat = hitPart(makeParts(), 'sealL', 'hookRip'), sealBronze = hitPart(makeParts(), 'sealL', 'bronzeRip');
out.AV4 = {
  counterweight: { windupS: [r2(H0), r2(H1)], windupX: +(H1 / H0).toFixed(3), damage: [D0, +D1.toFixed(1)], damageX: +(D1 / D0).toFixed(3),
    stated: { heavyTime: LATE_VARIANTS.counterweight.heavyTime, heavyDamage: LATE_VARIANTS.counterweight.heavyDamage },
    pass: Math.abs(H1 / H0 / LATE_VARIANTS.counterweight.heavyTime - 1) <= 0.05 && Math.abs(D1 / D0 / LATE_VARIANTS.counterweight.heavyDamage - 1) <= 0.05 && H1 > H0 && D1 > D0 },
  bronze: { mediumBoat: hookRipTear(medium, part) > part.tearHp, largeBoat: hookRipTear(large, part) > part.tearHp, largeBronze: hookRipTear(large, part, { ripLarge: true }) > part.tearHp,
    screedSealBoatUnseized: sealBoat, screedSealBronze: sealBronze },
  wire: { holdS: [NETS.hand.holdS, NETS.wire.holdS], clearcutHand: hcH, clearcutWire: hcW },
};
out.AV4.bronze.pass = !out.AV4.bronze.largeBoat && out.AV4.bronze.largeBronze && sealBoat !== 'off' && sealBronze === 'off';
out.AV4.wire.pass = NETS.wire.holdS === 8 && NETS.hand.holdS === 5 && hcH.cut === true && hcW.cut === false && hcW.heldS >= 7.9;
// AV5
const row = (id, base, kit, what, key = 't') => ({ id, what, baselineS: r2(mean(base.map((r) => r[key]))), withS: r2(mean(kit.map((r) => r[key]))), betterPct: +(100 * better(base, kit, key)).toFixed(1), bar: '>= 30 % less', pass: better(base, kit, key) >= 0.30, withRuns: kit.map((r) => r2(r[key])) });
out.AV5 = {
  counterweight: { ...row('AV5-cw', base0, T_cw, 'fell one Tiller with the lance alone (s)'), takenBase: r2(mean(base0.map((r) => r.taken))), takenWith: r2(mean(T_cw.map((r) => r.taken))), downs: T_cw.map((r) => r.downs) },
  bronze: { ...row('AV5-bronze', G_boat, G_bronze, 'one ram seal off a walking Screed (s); the M2.4 Brine row'), potsBase: r2(mean(G_boat.map((r) => r.pots))) },
  wire: { ...row('AV5-wire', N_hand, N_wire, 'NT5: a pack of two Sickles stopped (s), the M2.4 net row'), nets: N_wire.map((r) => r.net) },
};
out.AV5.wireFull = { ...row('AV5-wire-full (reported, not the frozen row)', NF_hand, NF_wire, 'NT5 to its end: both Sickles down (s), the same player and seeds'), shotsBase: r2(mean(NF_hand.map((r) => r.shots))), shotsWith: r2(mean(NF_wire.map((r) => r.shots))), timedOut: NF_wire.filter((r) => r.timedOut).length + NF_hand.filter((r) => r.timedOut).length };
// AV6: made, not bought (the words and the recipes; the MAKING ledger's rows)
const BANNED = /\b(level|lvl|slot|rarity|rare|epic|legendary|common|uncommon|buy|bought|price|cost|purchase|shop|upgrade|tier)\b/i;
const making = JSON.parse(readFileSync(path.join(ROOT, 'src/game/text/ui/making.json'), 'utf8'));
const av6 = {};
for (const [id, V] of Object.entries(LATE_VARIANTS)) {
  const row = making.rows.find((r) => r.variant === id);
  const words = [V.name, V.does, row?.name, row?.does].filter(Boolean).join(' | ');
  av6[id] = { giver: V.giver, recipe: V.recipe.map(([m, n]) => `${m} x${n}`), inLedger: !!row, once: !!row?.once, banned: (words.match(BANNED) || [])[0] ?? null };
  av6[id].pass = av6[id].inLedger && av6[id].once && !av6[id].banned && V.recipe.length > 0;
}
const bible = { counterweight: [['plumb-bob', 1], ['bronze-pins', 4]], bronze: [['ram-cylinder', 1]], wire: [['bronze-cable', 3]] };
for (const id of Object.keys(bible)) av6[id].bibleRecipe = JSON.stringify(LATE_VARIANTS[id].recipe) === JSON.stringify(bible[id]);
out.AV6 = { ...av6, words: { make1: making.make1, onceRowsShowOnly: 'MAKE ×1 (src/ui/making.js: a once row draws no MAKE ×6)' }, pass: Object.values(av6).every((r) => r.pass && r.bibleRecipe) };
// AV10: sizes (shipped; resident is the GLBs' geometry: no textures, the shared atlas)
const sz = (f) => { try { return statSync(path.join(ROOT, f)).size; } catch { return null; } };
const files = ['public/models/armory/lance-counterweight.glb', 'public/models/armory/gaff-bronze.glb'];
const shipped = files.reduce((a, f) => a + (sz(f) || 0), 0);
out.AV10 = { files: Object.fromEntries(files.map((f) => [f, sz(f)])), shippedMB: +(shipped / 1048576).toFixed(3), barShippedMB: 5, wireNetBytes: 0, note: 'the Wire Net is made in code (net.js); both GLBs ship no texture (the shared weapon atlas)', pass: shipped <= 5 * 1048576 };

const P = (b) => (b ? 'PASS' : 'FAIL');
console.log(`AV0  recorded: Tiller (Shepherd) heavies ${r2(mean(T_sh.map((r) => r.t)))} s, lights ${r2(mean(T_sl.map((r) => r.t)))} s; seal (Boat + Brine) ${r2(mean(G_boat.map((r) => r.t)))} s; pack (Hand Net) ${r2(mean(N_hand.map((r) => r.t)))} s; ${RUNS} runs each`);
console.log(`AV4  ${P(out.AV4.counterweight.pass)} Counterweight: wind-up ${out.AV4.counterweight.windupS.join(' -> ')} s (x${out.AV4.counterweight.windupX}), heavy ${out.AV4.counterweight.damage.join(' -> ')} (x${out.AV4.counterweight.damageX})`);
console.log(`AV4  ${P(out.AV4.bronze.pass)} Bronze Gaff: large kind one pull Boat ${out.AV4.bronze.largeBoat} / Bronze ${out.AV4.bronze.largeBronze}; Screed seal unseized Boat '${sealBoat}' / Bronze '${sealBronze}'; medium (Boat) ${out.AV4.bronze.mediumBoat}`);
console.log(`AV4  ${P(out.AV4.wire.pass)} Wire Net: holds ${NETS.wire.holdS} s (Hand ${NETS.hand.holdS} s); a packmate's Clearcut: Hand cut=${hcH.cut} held ${hcH.heldS} s, Wire cut=${hcW.cut} held ${hcW.heldS} s`);
for (const k of ['counterweight', 'bronze', 'wire']) { const r = out.AV5[k]; console.log(`AV5  ${P(r.pass)} ${r.id}: ${r.what}: baseline ${r.baselineS} s, with ${r.withS} s, ${r.betterPct} % less`); }
{ const r = out.AV5.wireFull; console.log(`AV5  (reported) ${r.id}: ${r.what}: Hand Net ${r.baselineS} s, Wire Net ${r.withS} s, ${r.betterPct} % less (shots ${r.shotsBase} -> ${r.shotsWith}; timed out ${r.timedOut})`); }
console.log(`AV5  (reported) Counterweight health lost: ${out.AV5.counterweight.takenBase} -> ${out.AV5.counterweight.takenWith}; Bronze: Brine Pots spent ${out.AV5.bronze.potsBase} -> 0`);
console.log(`AV6  ${P(out.AV6.pass)} ${Object.entries(av6).map(([k, r]) => `${k}: ${r.giver}, ${r.recipe.join(' + ')}, ledger ${r.inLedger}, once ${r.once}, bible recipe ${r.bibleRecipe}, banned word ${r.banned ?? 'none'}`).join('; ')}`);
console.log(`AV10 ${P(out.AV10.pass)} shipped ${out.AV10.shippedMB} MB (bar 5): ${files.map((f) => `${path.basename(f)} ${sz(f)} B`).join(', ')}; Wire Net 0 B`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
