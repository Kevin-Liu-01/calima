// M4 w0c: the two first-hour driver fixes of 54f17589, FORCED in Node (no browser). Neither case came up in any page run
// since the fix landed, so until now nothing showed that either one works.
//
//  1. plumb-2, the walk stop (slice-hour.mjs walkTo / walkPath `threat`): at 39298a3c she walked 191 m to a vial stand
//     straight back through the Tiller herd and died. Here a fake page walks her along that kind of line, a Tiller
//     turns on her as she nears it, and the walk must stop before she reaches it, with her keys let go. The same walk
//     with no threat given walks on through the herd (the control: what the runner did before the fix).
//  2. seal-1, the seal hold (first-hour-drivers.mjs screedEdge): the game's own Screed rules (ScreedBrain, ScreedFight)
//     run a real charge into a wall, the stall, the back-off and the walk that follows, at 60 steps a second. An arrow
//     must be held in the first 0.45 s of that walk. The check as it stood before the fix (the control) lets it go there.
//  3. seal-1, the volley's pace (R-M4-44, first-hour-drivers.mjs sealDraw): a fake page with the game's bow timing
//     (nock 0.42 s, draw 0.7 s, on the page's game clock) at 60 fps and at a slow page's 25 fps. Three arrows are drawn and
//     loosed as the volley does it. With sealDraw (the loose decided from combat.drawStrength) they leave about 1.0 / 2.0 /
//     3.0 s in; with the old wait (solveShot again until it reads 0.75: the control) the slow page falls behind.
//
// Browser-free: node --test tools/gates/systems/first-hour-drivers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as RULES from '../../../src/instruments/kinds/screed-rules.js';
import { screedEdge, sealDraw } from './first-hour-drivers.mjs';
import { Vector3 } from 'three';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// slice-hour.mjs reads --port when it is imported (its own runner's guard); a lane port that nothing listens on here
if (!process.argv.includes('--port')) process.argv.push('--port', '5303');
const SH = await import('./slice-hour.mjs');

/* ------------------------------------------------------------ 1. the walk stop */

class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }

/**
 * A fake page: she moves `step` m toward wherever she is looking each time the runner reads the probe (the runner reads
 * it about every 120 ms; real sprint is ~0.8 m in that time, so 4 m keeps the test short and changes nothing the test
 * reads). A Tiller stands on her line; it turns on her ('alert') once she is within `sight` m.
 */
function fakeWorld({ from, tiller, sight = 22, step = 4, navPath = null }) {
  const P = new V(from.x, 0, from.z);
  let look = null;
  const T = { kind: 'tiller', alive: true, state: 'patrol', position: new V(tiller.x, 0, tiller.z) };
  const win = { __CTX__: { player: { position: P }, machines: { list: [T] }, nav: navPath ? { path: navPath } : null } };
  const keys = { down: new Set(), log: [] };
  const K = {
    down: async (k) => { keys.down.add(k); keys.log.push(['down', k]); },
    up: async (k) => { keys.down.delete(k); keys.log.push(['up', k]); },
    tap: async () => {},
  };
  let minToTiller = Infinity;
  const page = {
    evaluate: async (fn, ...a) => {
      if (fn === SH.probe) {
        if (look && keys.down.has('KeyW')) {
          const dx = look.x - P.x, dz = look.z - P.z, d = Math.hypot(dx, dz), s = Math.min(step, d);
          if (d > 1e-6) { P.x += dx / d * s; P.z += dz / d * s; }
        }
        const dT = Math.hypot(P.x - T.position.x, P.z - T.position.z);
        minToTiller = Math.min(minToTiller, dT);
        if (dT < sight) T.state = 'alert';
        return { state: 'playing', busy: false, deathCard: false, p: { x: P.x, y: 0, z: P.z, g: 0 } };
      }
      if (fn === SH.face) { look = { x: a[0], z: a[1] }; return null; }
      const prev = globalThis.window;
      globalThis.window = win;
      try { return await fn(...a); } finally { globalThis.window = prev; }
    },
  };
  return { page, K, keys, P, T, minToTiller: () => minToTiller };
}

// her wait 96 m out past the herd's leash, the vial stand 191 m off on the far side of the herd (the 39298a3c death)
const FROM = { x: 0, z: 0 }, STAND = { x: 0, z: 191 }, HERD = { x: 0, z: 96 };

test('plumb-2 walk stop: a Tiller turning on her stops the walk before she reaches it, and her keys are let go', async () => {
  const W = fakeWorld({ from: FROM, tiller: HERD });
  const r = await SH.walkTo(W.page, W.K, STAND, 1.5, { maxS: 60, sprint: true, threat: { kind: 'tiller', r: 16 } });
  assert.equal(r.ok, false);
  assert.equal(r.why, 'threat');
  assert.equal(r.threat.state, 'alert');
  assert.ok(r.threat.d < 16, `stopped with the Tiller at ${r.threat.d} m (the threat radius is 16 m)`);
  assert.ok(W.minToTiller() > 8, `she came within ${W.minToTiller().toFixed(1)} m of the Tiller (a shove reaches about 4.8 m)`);
  assert.ok(W.P.z < HERD.z, 'she stopped on her own side of the herd');
  assert.deepEqual([...W.keys.down], [], 'W and Shift are let go');
});

test('plumb-2 walk stop, the control: with no threat given, the same walk goes straight through the herd (the death at 39298a3c)', async () => {
  const W = fakeWorld({ from: FROM, tiller: HERD, step: 8 });
  const r = await SH.walkTo(W.page, W.K, STAND, 1.5, { maxS: 60, sprint: true });
  assert.equal(r.ok, true);
  assert.ok(W.minToTiller() < 5, `she passed ${W.minToTiller().toFixed(1)} m from the alert Tiller`);
  assert.equal(W.T.state, 'alert');
});

test('plumb-2 walk stop: a Tiller that has not turned on her, or one past the radius, does not stop the walk', async () => {
  // patrolling at 10 m off her line, with sight 0 it never turns: she walks past
  const A = fakeWorld({ from: FROM, tiller: { x: 10, z: 96 }, sight: 0, step: 8 });
  const ra = await SH.walkTo(A.page, A.K, STAND, 1.5, { maxS: 60, threat: { kind: 'tiller', r: 16 } });
  assert.equal(ra.ok, true, JSON.stringify(ra));
  // alert, but 30 m off her line all the way: outside r 16
  const B = fakeWorld({ from: FROM, tiller: { x: 30, z: 96 }, sight: 1e9, step: 8 });
  const rb = await SH.walkTo(B.page, B.K, STAND, 1.5, { maxS: 60, threat: { kind: 'tiller', r: 16 } });
  assert.equal(rb.ok, true, JSON.stringify(rb));
});

test('plumb-2 walk stop: a long walk on the nav grid (walkPath, which fight() uses past 30 m) stops the same way, in whichever leg the Tiller turns', async () => {
  // the grid's path: a cell every 2 m along the line (walkPath thins it to a waypoint every 8 m)
  const navPath = (a, b) => { const out = []; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2); for (let i = 1; i <= n; i++) out.push(new V(a.x + (b.x - a.x) * i / n, 0, a.z + (b.z - a.z) * i / n)); return out; };
  const W = fakeWorld({ from: FROM, tiller: HERD, navPath });
  const r = await SH.walkPath(W.page, W.K, STAND, 1.5, { maxS: 60, sprint: true, threat: { kind: 'tiller', r: 16 } });
  assert.equal(r.nav, true, 'walked on the grid');
  assert.equal(r.why, 'threat');
  assert.ok(r.legs > 1 && r.legs < r.of, `stopped in leg ${r.legs} of ${r.of}`);
  assert.ok(W.P.z < HERD.z && W.minToTiller() > 8, `stopped ${W.minToTiller().toFixed(1)} m short of the Tiller`);
  assert.deepEqual([...W.keys.down], []);
});

test('plumb-2 walk stop: the runner asks for it where she died (fight() hands its threat to both walks; plumb-2 gives the Tiller threat)', () => {
  const sh = readFileSync(path.join(HERE, 'slice-hour.mjs'), 'utf8');
  assert.match(sh, /walkPath\(page, K, best, 1\.5, \{[^}]*threat \}\)/, 'fight() -> walkPath to a stand carries threat');
  assert.match(sh, /walkTo\(page, K, best, 1\.5, \{[^}]*threat \}\)/, 'fight() -> walkTo to a stand carries threat');
  assert.match(sh, /if \(w\.why === 'threat'\) return \{ ok: false/, 'fight() gives up the stand and hands the threat back');
  const fh = readFileSync(path.join(HERE, 'first-hour.mjs'), 'utf8');
  assert.match(fh, /SH\.fight\(page, K, 'plumb', 'vial', \(\) => 'plumb-2', \{[^}]*threat: \{ kind: 'tiller', r: 16 \}/, 'plumb-2 fights with the Tiller threat');
});

/* ------------------------------------------------------------ 2. the seal hold */

// the check as it stood before 54f17589 (the control): the stall's end and the back-off's two ends, not the walk after it
const edgeBefore = (b, backT) => (b.phase === 'stall' && RULES.SCREED_RULES.stallS - b.phaseT < 0.45)
  || backT > RULES.FIGHT.backS - 0.4 || (backT > 0 && backT < 0.45);

/** A real charge into a wall 8 m ahead (z = 8), its stall, its back-off and the walk after, at 60 steps a second. */
async function screedFight() {
  const wall = {
    cut: false,
    segmentHitsWall(ax, az, bx, bz) { if (this.cut || !(az < 8 && bz >= 8)) return null; return { id: 'wall-1', t: (8 - az) / (bz - az) }; },
    setWallCut() { this.cut = true; },
  };
  const b = new RULES.ScreedBrain({ x: 0, z: 0, heading: 0, walls: wall });
  const F = new RULES.ScreedFight(b, { centre: { x: 0, z: 60 }, away: { x: 0, z: -60 } });
  const m = { brain: b, fightRules: F };
  const prev = globalThis.window;
  globalThis.window = { __CTX__: { machines: { list: [m] } } };
  const rows = [];
  try {
    const dt = 1 / 60;
    // she stands 15 m in front of it (inside the charge band, square on): it engages, winds up and charges into the wall
    for (let i = 0, t = 0; i < 60 * 14; i++, t += dt) {
      F.step(dt, 0, 15);
      rows.push({ t, phase: b.phase, phaseT: b.phaseT, backT: F.backT, held: await screedEdge(0, RULES), before: edgeBefore(b, F.backT) });
    }
  } finally { globalThis.window = prev; }
  return { rows, b, F };
}

test('seal-1 hold: the real Screed charges, stalls on the wall, backs off and walks; an arrow is held in the first 0.45 s of that walk', async () => {
  const { rows, b } = await screedFight();
  assert.equal(b.stalls.length >= 1, true, 'it stalled on the wall');
  const iStall = rows.findIndex((r) => r.phase === 'stall');
  const iBack = rows.findIndex((r, i) => i > iStall && r.backT > 0);
  const iWalk = rows.findIndex((r, i) => i > iBack && r.backT <= 0 && r.phase === 'walk');
  assert.ok(iStall > 0 && iBack > iStall && iWalk > iBack, `stall at ${iStall}, back-off at ${iBack}, walk at ${iWalk}`);
  // the brain's phaseT does not run while it backs off: it reads 0 as the walk starts (what the fix keys on)
  assert.ok(rows[iBack + 30].phase === 'walk' && rows[iBack + 30].phaseT === 0, 'phaseT stands at 0 through the back-off');
  assert.ok(rows[iWalk].phaseT < 0.05, `phaseT ${rows[iWalk].phaseT} at the walk's first step`);
  const walk = rows.slice(iWalk).filter((r) => r.phase === 'walk' && r.backT <= 0);
  const early = walk.filter((r) => r.phaseT < 0.45 - 1e-9), late = walk.filter((r) => r.phaseT > 0.5 && r.phaseT < 1.5);
  assert.ok(early.length >= 25, `${early.length} steps in the walk's first 0.45 s`);
  assert.ok(early.every((r) => r.held), 'every step of the first 0.45 s of the walk is held');
  assert.ok(late.length > 30 && late.every((r) => !r.held), 'from 0.5 s into the walk it lets go');
  // the control: the check before the fix let go in that window (the 4 of 4 missed seal arrows of 8a41c04-39298a3c)
  assert.ok(early.filter((r) => !r.before).length >= 20, 'the check before the fix let the arrow go there');
});

test('seal-1 hold: the back-off is held only at its two ends, so her line is not given up for the whole of it', async () => {
  const { rows } = await screedFight();
  const back = rows.filter((r) => r.backT > 0);
  const S = RULES.FIGHT.backS;
  assert.ok(back.filter((r) => r.backT > S - 0.4).every((r) => r.held), 'its first 0.4 s is held');
  assert.ok(back.filter((r) => r.backT < 0.45).every((r) => r.held), 'its last 0.45 s is held');
  const mid = back.filter((r) => r.backT <= S - 0.4 - 1e-9 && r.backT >= 0.45 + 1e-9);
  assert.ok(mid.length > 40 && mid.every((r) => !r.held), `${mid.length} steps in the middle, all free`);
  // and the stall's last 0.45 s is held
  const stall = rows.filter((r) => r.phase === 'stall');
  assert.ok(stall.filter((r) => RULES.SCREED_RULES.stallS - r.phaseT < 0.45).every((r) => r.held));
});

/* ------------------------------------------------------------ 3. the volley's pace (R-M4-44) */

/**
 * A fake page: the bow as combat.js draws it (nock 0.42 s after a loose, then the draw 0..1 over 0.7 s of game time,
 * the frame the nock lands is not a draw frame), a seal 8 m ahead, the look a point the camera is turned to, and the
 * arrow's flight a straight line to that point dropped by gravity at the arrow's speed (combat._computeShot's
 * 56 m/s * (0.55 + 0.45 * draw)).
 * R-M4-62: the page runs on GAME time, not the wall clock. Each frame moves the page's clock (`now`, engine.simTime)
 * by `frameMs`, and a frame comes only when something waits for one (requestAnimationFrame), as fast as Node can run
 * it. The driver's own work between frames costs no game time. So the pace read here is the pace of a page at that
 * frame rate, whatever else the machine is doing (on the wall clock this test failed 3 of 3 times in the full
 * parallel Tier 0 run from 19ec5b7f on, with the cloth tests beside it, and passed alone).
 * (M4 w17) `wallPerFrameMs`: the page's own wall clock (window.performance.now) moves this much each frame (frameMs
 * when not given), so a page that stalls on the wall clock while its game time runs on can be faked, and `frozen`: its
 * game time does not move at all. Neither is the process's clock, which nothing here swaps.
 */
function fakeBowPage(frameMs, { wallPerFrameMs = frameMs, frozen = false } = {}) {
  const CAM = new Vector3(0, 1.6, 0), SEAL = new Vector3(0.4, 1.3, 8);
  const bow = { lmb: false, nockT: 0, drawing: false, ds: 0, shots: [] };
  const look = new Vector3(0, 1.6, 8);
  let q = [], ticking = false;
  const clock = { ms: 0 };   // the page's clock in ms: game time
  const wall = { ms: 0 };    // the page's wall clock in ms (window.performance.now)
  const t0 = clock.ms;
  const m = { alive: true, position: new Vector3(0, 0, 9.6), weakPoints: [{ name: 'sealR', obj: { getWorldPosition: (v) => v.copy(SEAL) } }] };
  const E = { simTime: 0, steps: 1 };
  const speedAt = (ds) => 56 * (0.55 + 0.45 * ds);
  const landing = (L, speed) => { const tf = CAM.distanceTo(L) / speed; return L.clone().setY(L.y - 0.5 * 9.8 * tf * tf); };
  const cb = {
    get drawStrength() { return bow.ds; },
    activeWeapon: { drawTime: 0.7, activeAmmo: 'hunter' }, ammoDefs: { hunter: { projectile: 'arrow', speed: 56, drawScaled: true } },
    _updateAimPoint() {}, bow: { getNockWorld: (ds, v) => v.copy(CAM) },
    _computeShot: (def, ds, sp, dir) => { dir.subVectors(look, sp).normalize(); return speedAt(ds); },
    arrows: { predict: (sp, dir, speed, { aim }) => { const L = landing(look, speed), d = L.clone().sub(aim); return { dx: d.x, dy: d.y, dz: d.z, d: d.length(), hit: d.length() < 0.266 ? 'weak:sealR' : null, machine: m }; } },
  };
  let stopped = false;
  const tick = () => {
    ticking = false;
    if (stopped) return;
    const dt = frozen ? 0 : frameMs / 1000;
    E.simTime += dt; clock.ms += dt * 1000; wall.ms += wallPerFrameMs;
    if (bow.nockT > 0) bow.nockT = Math.max(0, bow.nockT - dt);
    else if (bow.lmb) { if (!bow.drawing) { bow.drawing = true; bow.ds = 0; } else bow.ds = Math.min(1, bow.ds + dt / 0.7); }
    const run = q; q = []; for (const f of run) f();
  };
  // the next frame, once whatever runs now has settled (its promises included) and waits for it
  const raf = () => new Promise((r) => { q.push(r); if (!ticking) { ticking = true; setImmediate(tick); } });
  const camera = { position: CAM, getWorldPosition: (v) => v.copy(CAM), getWorldDirection: (v) => v.subVectors(look, CAM).normalize() };
  const win = {
    __CTX__: { combat: cb, machines: { list: [m] }, engine: E, camera },
    performance: { now: () => wall.ms },
    // the look turned onto the point over two frames, as slice-hour.mjs aimPoint does it
    __aimPoint: async (x, y, z) => { look.set(x, y, z); await raf(); await raf(); return { err: 0 }; },
  };
  const press = () => { bow.lmb = true; };
  const loose = () => {
    // what combat.js does on the frame LMB is let go: the arrow leaves at the draw it has, the next is nocked
    const L = landing(look, speedAt(bow.ds));
    bow.shots.push({ t: (clock.ms - t0) / 1000, ds: bow.ds, missM: L.distanceTo(SEAL) });
    bow.lmb = false; bow.drawing = false; bow.ds = 0; bow.nockT = 0.42;
  };
  // the old solveShot's cost: 8 frames read the Screed's motion, then aim steps of 3 frames (aimPoint's 2 and a predict),
  // the look solved for the draw it reads at the end
  const solveShot = async (steps = 3) => {
    for (let i = 0; i < 8; i++) await raf();
    for (let i = 0; i < steps; i++) { await raf(); await raf(); await raf(); }
    const sp = speedAt(bow.ds), tf = CAM.distanceTo(SEAL) / sp;
    look.copy(SEAL).setY(SEAL.y + 0.5 * 9.8 * tf * tf);
    return { first: 'weak:sealR', ds: bow.ds, missM: 0.005 };
  };
  return { win, raf, bow, press, loose, solveShot, E, now: () => clock.ms, wallNow: () => wall.ms, stop: () => { stopped = true; } };
}

/** three arrows as the volley draws them: the button down at once after each loose, the seal chosen with solveShot
 * while the arrow is nocked, then the loose decided by `how` ('draw': sealDraw; 'solve': the old solveShot wait) */
async function volleyPace(frameMs, how) {
  const P = fakeBowPage(frameMs);
  const prev = globalThis.window, prevRaf = globalThis.requestAnimationFrame;
  globalThis.window = P.win; globalThis.requestAnimationFrame = (f) => { P.raf().then(f); };
  // (M4 w17) sealDraw's bound is the page's game time (engine.simTime), as the runner passes it: 1.6 s from the draw's
  // start, at least 0.25 s from the call. Nothing here swaps the process's clock any more
  try {
    P.press();
    const td0 = P.now();
    for (let k = 0; k < 3; k++) {
      const td = k === 0 ? td0 : P.now();
      await P.solveShot();   // the choice of seal (unchanged)
      if (how === 'draw') {
        const dw = await sealDraw(0, 'sealR', 0.75, 1600, 0.03, 0.12, td / 1000, 250);
        assert.ok(dw && dw.first === 'weak:sealR', `sealDraw on the seal: ${JSON.stringify(dw)}`);
      } else {
        let sol = null;
        while (P.now() - td < 1600) { sol = await P.solveShot(); if (sol.ds >= 0.75 && P.now() - td > 300) break; }
      }
      P.loose(); P.press();
    }
    return P.bow.shots;
  } finally { P.stop(); globalThis.window = prev; globalThis.requestAnimationFrame = prevRaf; }
}

/** one sealDraw from a fresh press on a fake page (see fakeBowPage's options) */
async function oneDraw(frameMs, opts) {
  const P = fakeBowPage(frameMs, opts);
  const prev = globalThis.window, prevRaf = globalThis.requestAnimationFrame;
  globalThis.window = P.win; globalThis.requestAnimationFrame = (f) => { P.raf().then(f); };
  try {
    P.press();
    return await sealDraw(0, 'sealR', 0.75, 1600, 0.03, 0.12, P.E.simTime, 250);
  } finally { P.stop(); globalThis.window = prev; globalThis.requestAnimationFrame = prevRaf; }
}

const fmt = (shots) => shots.map((s) => `${s.t.toFixed(2)} s (draw ${s.ds.toFixed(2)}, ${s.missM.toFixed(3)} m off)`).join(' / ');

test('seal volley pace (R-M4-44): loosed on the game\'s own draw strength, three arrows about 1.0 / 2.0 / 3.0 s in, at 60 fps and at 25 fps', async () => {
  for (const fms of [1000 / 60, 40]) {
    const shots = await volleyPace(fms, 'draw');
    console.log(`  sealDraw, ${(1000 / fms).toFixed(0)} fps: ${fmt(shots)}`);
    assert.equal(shots.length, 3);
    // nock 0.42 s + draw to 0.75 (0.525 s) = 0.945 s an arrow, plus up to two frames each
    shots.forEach((s, i) => {
      assert.ok(s.t <= (i + 1) * 1.0 + 0.12, `arrow ${i + 1} at ${s.t.toFixed(2)} s`);
      // the first arrow needs no nock here (the bow is raised with it on the string), so on a slow page the bow is past
      // the mark by the time the seal is chosen; the next two are nocked and drawn while the seal is chosen
      assert.ok(s.ds >= 0.75 && (i === 0 || s.ds < 0.9), `arrow ${i + 1} loosed at draw ${s.ds.toFixed(2)}`);
      if (i) assert.ok(s.t - shots[i - 1].t < 1.1, `arrow ${i + 1} ${(s.t - shots[i - 1].t).toFixed(2)} s after the one before`);
      assert.ok(s.missM < 0.1, `arrow ${i + 1} ${s.missM.toFixed(3)} m off the seal`);
    });
    assert.ok(shots[2].t < 3.1, `the third arrow at ${shots[2].t.toFixed(2)} s, inside a 3 s stall begun as the first was drawn`);
  }
});

test('seal volley pace, the control: the old wait on solveShot falls behind on a slow page (25 fps)', async () => {
  const shots = await volleyPace(40, 'solve');
  console.log(`  old solveShot wait, 25 fps: ${fmt(shots)}`);
  assert.ok(shots[2].t > 3.3, `the third arrow at ${shots[2].t.toFixed(2)} s`);
});

test('sealDraw on a page that stalls (M4 w17, R-M4-62): its bound is game time, so the draw is not ended early', async () => {
  // 60 fps of game time, but each frame takes 250 ms of the page's wall clock (a page held up by a busy machine)
  const dw = await oneDraw(1000 / 60, { wallPerFrameMs: 250 });
  console.log(`  stalled page: ${JSON.stringify(dw)}`);
  assert.ok(dw.ready, `drawn to the mark and on the seal: ${JSON.stringify(dw)}`);
  assert.ok(dw.ds >= 0.75, `draw ${dw.ds}`);
  assert.ok(dw.ms >= 500 && dw.ms <= 700, `${dw.ms} ms of game time (nock-free draw to 0.75: 525 ms)`);
  // the control: the wall clock passed 1.6 s long before the bow was at the mark, so the old wall-clock bound
  // (performance.now() - t0 > 1600) had ended this draw unready
  assert.ok(dw.wallMs > 1600 * 4, `${dw.wallMs} ms of the page's wall clock`);
  assert.equal(dw.stalled, false);
});

test('sealDraw on a frozen page (M4 w17): game time does not move, and it still returns, unready, at its wall-clock cap', async () => {
  const dw = await oneDraw(1000 / 60, { wallPerFrameMs: 250, frozen: true });
  assert.equal(dw.ready, false);
  assert.equal(dw.stalled, true);
  assert.equal(dw.ms, 0);
  assert.ok(dw.wallMs > 10000 && dw.wallMs <= 10250, `${dw.wallMs} ms`);
});
