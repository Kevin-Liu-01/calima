/**
 * R-M4-16: the first hour names the cause of every frame over 50 ms (tools/gates/systems/frame-cause.mjs).
 * These tests show: each kind of cause is named from a frame record shaped like the late-shader preload's; the 50.4 ms
 * frame of the wave 5 check (4a24acd0, first hour run 2, leg 2, plumb-2) is named as the game's own code plus a garbage
 * collection; a frame with no record is "unknown" and counted as unnamed; the page hook times a slow method inside her
 * update and leaves the game's shared systems alone; and the runner installs the hook and writes the causes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { frameCause, matchRecord, nameCauses, installParts } from './frame-cause.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// the record the preload kept for the 50.4 ms frame at 4a24acd0 (run 20261206T113703Z-4a24acd0-final-w5-fh2, leg 2)
const REC_504 = { t: 215188, ep: 1796557514444, d: 50.4, lf: { js: 51.3, sim: 49.2, sub: 2.1, tail: 0, calls: 102 },
  gl: { texSubImage2D: [7, 0], bufferSubData: [10, 0] }, info: { p: 0, g: 0, x: 0 }, heapMB: 469.5, heapD: -30,
  sys: [['Player.update', 48.1]], loaf: [{ t: 215142, d: 52, block: 2, scripts: [{ inv: 'FrameRequestCallback', type: 'user-callback', fn: 'onAnimationFrame', d: 51 }] }] };

test('the 50.4 ms frame at plumb-2 is named: the game\'s own code (Player.update) and a garbage collection', () => {
  const c = frameCause({ ms: 50.4, rec: REC_504 });
  assert.equal(c.cause, 'page');
  assert.match(c.words, /Player\.update 48\.1 ms/);
  assert.ok(c.also.some((x) => x.cause === 'garbage'), c.words);
  assert.match(c.words, /shrank 30 MB/);
});

test('a frame that linked a shader is named "building shaders"', () => {
  const c = frameCause({ ms: 61, rec: { lf: { js: 58 }, gl: { compileShader: [2, 9.1], linkProgram: [1, 30.2], getProgramInfoLog: [1, 12] }, info: { p: 1, g: 0, x: 0 }, heapD: 0.4, sys: [['Machines.update', 3]] } });
  assert.equal(c.cause, 'page');   // the whole frame code ran 58 ms; the shader work inside it is named too
  assert.ok(c.also.some((x) => x.cause === 'shaders' && x.ms === 51.3), c.words);
  const c2 = frameCause({ ms: 61, rec: { lf: { js: 12 }, gl: { linkProgram: [1, 44] }, info: { p: 1 } } });
  assert.equal(c2.cause, 'shaders');
});

test('texture and buffer uploads are named', () => {
  assert.equal(frameCause({ ms: 55, rec: { lf: { js: 10 }, gl: { compressedTexImage2D: [4, 31] }, info: { x: 4 } } }).cause, 'textures');
  assert.equal(frameCause({ ms: 55, rec: { lf: { js: 10 }, gl: { bufferData: [3, 22] }, info: { g: 3 } } }).cause, 'geometry');
});

test('a task outside the frame loop (a load, a decode) is named "loading"', () => {
  const c = frameCause({ ms: 70, rec: { lf: { js: 6 }, gl: {}, info: {}, loaf: [{ d: 66, scripts: [{ inv: 'Response.arrayBuffer.then', type: 'promise-resolve', fn: 'parse', d: 41 }] }] } });
  assert.equal(c.cause, 'loading');
  assert.match(c.words, /parse 41 ms/);
});

test('short game code and nothing else is "outside the game"', () => {
  const c = frameCause({ ms: 52, rec: { lf: { js: 7.5 }, gl: { texSubImage2D: [5, 0.1] }, info: { p: 0, g: 0, x: 0 }, heapD: 0.5 } });
  assert.equal(c.cause, 'outside');
  assert.equal(c.ms, 44.5);
  assert.match(c.words, /outside the game/);
});

test('a frame with no record is "unknown" and counts as unnamed', () => {
  const r = nameCauses([{ ms: 50.4, at: 1000 }, { ms: 40, at: 2000 }], [], 50);
  assert.equal(r.frames.length, 1);
  assert.equal(r.unnamed, 1);
  assert.equal(r.frames[0].cause.cause, 'unknown');
});

test('the runner\'s frame is matched to the preload record by its time and length', () => {
  const recs = [{ ...REC_504, ep: 1796557514444 }, { d: 50.4, ep: 1796557599999 }, { d: 42.4, ep: 1796557514400 }];
  assert.equal(matchRecord({ ms: 50.4, at: 1796557514450 }, recs).ep, 1796557514444);
  assert.equal(matchRecord({ ms: 50.4, at: 1796557000000 }, recs), null);
  const r = nameCauses([{ ms: 50.4, at: 1796557514450, parts: [['Player.update', 48], ['PlayerAnimator.update', 44.2]] }], recs, 50);
  assert.equal(r.unnamed, 0);
  assert.match(r.frames[0].cause.words, /PlayerAnimator\.update 44\.2 ms/);
});

test('the page hook times a slow method inside her update and leaves the shared systems alone', async () => {
  class Animator { update() { const t = Date.now(); while (Date.now() - t < 12) { /* slow */ } } quick() { return 1; } }
  class Player { constructor(ctx) { this.ctx = ctx; this.animator = new Animator(); } update() { this.animator.update(); this.animator.quick(); } }
  class Terrain { heightAt() { return 0; } }
  const terrain = new Terrain();
  const ctx = { terrain };
  const player = new Player(ctx);
  ctx.player = player;
  const win = {};
  const sb = { window: win, performance, setTimeout, ArrayBuffer, Map, Set, WeakMap, Node: class {}, Object, Array };
  win.__CTX__ = ctx;
  vm.runInNewContext(`(${installParts.toString()})()`, sb);
  await new Promise((r) => setTimeout(r, 700));
  assert.ok(win.__fc.wrapped >= 3, `wrapped ${win.__fc.wrapped}`);
  assert.ok(!Object.prototype.hasOwnProperty.call(Terrain.prototype, '__fcWrapped'), 'the terrain (a shared system) is not wrapped');
  win.__fc.take(false);
  player.update();
  const parts = win.__fc.take(true);
  assert.equal(parts[0][0], 'Player.update');
  assert.ok(parts.some(([k, v]) => k === 'Animator.update' && v >= 10), JSON.stringify(parts));
  assert.equal(win.__fc.take(true), null, 'each take starts a new frame');
});

test('the first-hour runner installs the hook and writes every slow frame\'s cause into its report', () => {
  const src = readFileSync(path.join(HERE, 'first-hour.mjs'), 'utf8');
  assert.match(src, /evaluateOnNewDocument\(installParts\)/);
  assert.match(src, /report\.hitch\.causes = /);
  assert.match(src, /nameCauses\(report\.hitch\.long, recs, 50\)/);
});
