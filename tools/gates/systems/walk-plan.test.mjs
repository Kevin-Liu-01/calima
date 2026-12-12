// M4 wave 24 (R-M4-94): the first-hour runner's path planning, FORCED in Node (no browser).
//
// At 4fc6f798 (wave 23 final, run fh1) leg 1's 'return' beat held W straight at Matron Ansel, who stood against the far
// wall of a Saltrow house: she ran into the wall, hopped 12 times and stopped "stuck 9.4 m short". Here a fake page puts
// a house (a box collider) between her and a person standing against its far wall. The town's walk grid is the game's
// own (src/core/nav.js WalkGrid, built over that box); her capsule sweep is a stand-in for collision.capsuleCast (the
// same answer for a box: the first point of the line within 0.4 m of it). She moves toward the look each probe and
// slides along a wall as the game's capsule does, so a head-on line stays stuck.
//   1. slice-hour walkTo, planning on: she reaches the person (within 2.5 m), round the house on the walk grid.
//   2. the control, planning off (the walk as it was): stuck at the wall, short of the ring.
//   3. no grid at all (the cast sees the wall, no grid holds it): the stall re-plans into steps aside along the wall.
//   4. a climb (`up`) is never planned (db08f871: planning pulled her off T1's pillar).
//   5. first-hour.mjs's own walkTo carries the same planning (source check: it runs a browser when imported).
//
// Browser-free: node --test tools/gates/systems/walk-plan.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WalkGrid } from '../../../src/core/nav.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv.includes('--port')) process.argv.push('--port', '5305');
const SH = await import('./slice-hour.mjs');

class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }

// the house: 12 m across (x), 6 m deep (z), its near wall 17 m north of her; the person against its far wall
const HOUSE = { type: 'box', cx: 0, cz: 20, hx: 6, hz: 3, yaw: 0, miny: 0, maxy: 4, minx: -6, maxx: 6, minz: 17, maxz: 23, blocking: true };
const FROM = { x: 0.3, z: 0 }, PERSON = { x: 0, z: 23.7 };
const R = 0.4;

const outside = (x, z, pad = R) => {
  const ex = Math.max(0, Math.abs(x - HOUSE.cx) - HOUSE.hx), ez = Math.max(0, Math.abs(z - HOUSE.cz) - HOUSE.hz);
  return ex * ex + ez * ez > pad * pad;
};

function fakeWorld({ grid = true, cast = true, step = 0.9 } = {}) {
  const P = new V(FROM.x, 0, FROM.z);
  let look = null;
  const box = { id: 'town', x0: -30, z0: -10, x1: 30, z1: 50 };
  const G = grid ? new WalkGrid(box, { height: () => 0, depth: null, colliders: () => [HOUSE], forEachTriangle: null }, { cell: 0.5 }).build() : null;
  const capsuleCast = (a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.1));
    for (let i = 1; i <= n; i++) if (!outside(a.x + dx * i / n, a.z + dz * i / n)) return { hit: true, t: (i - 1) / n };
    return { hit: false, t: 1 };
  };
  const nav = grid ? { walkGridAt: (x, z) => (G.contains(x, z, G.cell) ? G : null), path: null } : null;
  const win = { __CTX__: { player: { position: P }, machines: { list: [] }, nav, collision: cast ? { capsuleCast } : null, terrain: { getHeight: () => 0 } } };
  const keys = new Set();
  const K = { down: async (k) => { keys.add(k); }, up: async (k) => { keys.delete(k); }, tap: async () => {} };
  let walls = 0;
  const page = {
    evaluate: async (fn, ...a) => {
      if (fn === SH.probe) {
        if (look && keys.has('KeyW')) {
          const dx = look.x - P.x, dz = look.z - P.z, d = Math.hypot(dx, dz), s = Math.min(step, d);
          if (d > 1e-6) {
            let nx = P.x + dx / d * s, nz = P.z + dz / d * s;
            if (!outside(nx, nz)) {
              walls++;
              // slide: keep the part of the move along the wall the move ran into
              if (outside(nx, P.z)) nz = P.z; else if (outside(P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; }
            }
            P.x = nx; P.z = nz;
          }
        }
        return { state: 'playing', busy: false, deathCard: false, p: { x: P.x, y: 0, z: P.z, g: 0 } };
      }
      if (fn === SH.face) { look = { x: a[0], z: a[1] }; return null; }
      const prev = globalThis.window;
      globalThis.window = win;
      try { return await fn(...a); } finally { globalThis.window = prev; }
    },
  };
  return { page, K, keys, P, walls: () => walls };
}

const dTo = (P, q) => Math.hypot(P.x - q.x, P.z - q.z);

test('return to a person against a house\'s far wall: planning walks round it on the walk grid and reaches her', async () => {
  const W = fakeWorld();
  const r = await SH.walkTo(W.page, W.K, PERSON, 2.5, { maxS: 40, sprint: true, stallMs: 600 });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(dTo(W.P, PERSON) <= 2.5, `ended ${dTo(W.P, PERSON).toFixed(1)} m from her`);
  assert.ok(r.ways && r.ways.length >= 1 && r.ways[0].how === 'walk', JSON.stringify(r.ways));
  assert.ok(outside(W.P.x, W.P.z), 'never inside the house');
  assert.equal(W.keys.size, 0, 'keys let go');
});

test('the control: the straight walk as it was (planning off) stays at the wall, short of her ring', async () => {
  const W = fakeWorld();
  const r = await SH.walkTo(W.page, W.K, PERSON, 2.5, { maxS: 6, sprint: true, plan: false });
  assert.equal(r.ok, false);
  assert.match(r.why, /short/);
  assert.ok(dTo(W.P, PERSON) > 6, `${dTo(W.P, PERSON).toFixed(1)} m short`);
  assert.ok(W.walls() > 5, 'she ran into the wall');
});

test('no grid holds the house: a stall re-plans into steps aside along the wall and she still reaches her', async () => {
  const W = fakeWorld({ grid: false });
  const r = await SH.walkTo(W.page, W.K, PERSON, 2.5, { maxS: 60, sprint: true, stallMs: 600 });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(dTo(W.P, PERSON) <= 2.5);
  assert.ok(r.ways.some((w) => w.how === 'aside'), JSON.stringify(r.ways));
});

test('an open line is walked straight, as before (no plan, no extra leg)', async () => {
  const W = fakeWorld();
  const r = await SH.walkTo(W.page, W.K, { x: 10, z: 5 }, 1.5, { maxS: 20, stallMs: 600 });
  assert.equal(r.ok, true);
  assert.equal(r.ways, undefined);
});

test('a climb (`up`, T1\'s pillar) is never planned round: it presses in and hops as before', async () => {
  // db08f871 (w24runner-fh1): the climb's stalls 2.3 m from the pillar's top became steps aside off the pillar; timed out
  const W = fakeWorld();
  const r = await SH.walkTo(W.page, W.K, { x: 0, z: 20 }, 1.2, { up: 3, maxS: 4, stallMs: 600 });
  assert.equal(r.ok, false);
  assert.equal(r.ways, undefined, JSON.stringify(r.ways));
  assert.ok(Math.abs(W.P.x - FROM.x) < 0.5, 'she stayed on her line to the pillar');
});

test('first-hour.mjs (legs 2 and 3) walks with the same planning', () => {
  const src = readFileSync(path.join(HERE, 'first-hour.mjs'), 'utf8');
  assert.match(src, /import \{[^}]*followWay[^}]*\} from '\.\/walk-plan\.mjs'/);
  const body = src.slice(src.indexOf('async function walkTo(page, target, radius, maxS'), src.indexOf('async function walkPath(page, target'));
  assert.match(body, /await followWay\(page, target, radius, leg\)/, 'a blocked line is planned before the walk');
  assert.match(body, /replans < 4[^\n]*stallMs/, 'a stall re-plans before the hops');
});

// (M4 w24 fix round) --wall-probe's spot: behind the house from the person, the straight line blocked, on open ground
test('the wall probe puts her behind the house from the person, with the straight line to her blocked', async () => {
  const W = fakeWorld();
  const C = { ...HOUSE, kind: 'building', dead: false, dynamic: false };
  const prev = globalThis.window;
  const cast = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.1));
    for (let i = 1; i <= n; i++) if (!outside(a.x + dx * i / n, a.z + dz * i / n)) return { hit: true, t: (i - 1) / n }; return { hit: false, t: 1 }; };
  globalThis.window = { __CTX__: { systemsGame: { A: { ansel: PERSON }, people: {} }, terrain: { getHeight: () => 1 },
    collision: { colliders: [C], capsuleCast: cast, sphereQuery: (x, y, z, r) => (outside(x, z, r) ? [] : [C]) } } };
  try {
    const s = SH.wallSpot();
    assert.ok(!s.error, JSON.stringify(s));
    assert.ok(s.from.z < HOUSE.minz, `the spot is on the near side (z ${s.from.z})`);
    assert.ok(outside(s.from.x, s.from.z, 0.6));
    assert.ok(cast(s.from, PERSON).hit, 'the straight line crosses the house');
    // and from that spot the planned walk reaches her (the probe's first walk)
    W.P.x = s.from.x; W.P.z = s.from.z;
  } finally { globalThis.window = prev; }
  const r = await SH.walkTo(W.page, W.K, PERSON, 2.5, { maxS: 40, stallMs: 600 });
  assert.equal(r.ok, true, JSON.stringify(r));
});

// (M4 w24 fix round) a talk beat's shot: the look turned 25 deg off the speaker, to the side that clears her head
test('the talk shot turns the look off the speaker to the side that puts the speaker clear of her on screen', async () => {
  class PV extends V { project(cam) { return cam.proj(this); } }
  const player = { position: new PV(0, 0, 0), camYaw: 0 };
  // the camera over her right shoulder: her head sits at screen x -0.12; a point's screen x is its bearing off the look
  // over the half field of view (35 deg)
  const cam = { updateMatrixWorld() {}, proj(q) {
    if (q.y > 1.59 && Math.hypot(q.x - player.position.x, q.z - player.position.z) < 1e-9) return { x: -0.12, y: 0, z: 0.5 };
    const look = Math.atan2(-Math.sin(player.camYaw), -Math.cos(player.camYaw)), b = Math.atan2(q.x - player.position.x, q.z - player.position.z);
    const rel = Math.atan2(Math.sin(b - look), Math.cos(b - look));
    return { x: Math.tan(rel) / Math.tan(35 * Math.PI / 180), y: 0, z: Math.abs(rel) < Math.PI / 2 ? 0.5 : 2 };
  } };
  const prev = globalThis.window, prevRaf = globalThis.requestAnimationFrame;
  globalThis.window = { __CTX__: { player, camera: cam, terrain: { getHeight: () => 0 } } };
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  try {
    const d0 = await SH.speakerOff(0, 2.4, 0);
    assert.deepEqual(d0, { d: 2.4 });
    const r = await SH.speakerOff(0, 2.4, 25);
    assert.equal(Math.abs(r.deg), 25);
    assert.ok(r.front, 'the speaker is in front of the camera');
    assert.ok(r.sep >= 0.22, `speaker ${r.speakerX} against her ${r.herX}`);
    assert.ok(r.speakerX > r.herX, 'the speaker is on the open side (her head sits left of centre)');
    // a person who has walked off the quest's anchor is framed where she stands
    globalThis.window.__CTX__.systemsGame = { people: { ansel: { group: { position: { x: 1.5, z: 2 } } } } };
    const q = await SH.speakerOff(0, 2.4, 25, 'ansel');
    assert.equal(q.d, 2.5);
    assert.ok(q.sep >= 0.22 && q.front, JSON.stringify(q));
  } finally { globalThis.window = prev; globalThis.requestAnimationFrame = prevRaf; }
});
