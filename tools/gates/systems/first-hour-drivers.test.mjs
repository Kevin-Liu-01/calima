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
//
// Browser-free: node --test tools/gates/systems/first-hour-drivers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as RULES from '../../../src/instruments/kinds/screed-rules.js';
import { screedEdge } from './first-hour-drivers.mjs';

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
