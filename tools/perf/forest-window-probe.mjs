#!/usr/bin/env node
/**
 * EN4's Node twin for the forest's PER-FRAME work (Milestone 4 area I: the forest in flight, F99; and every walk through
 * the Cloudline). The laurel forest (src/world/cloudline/patch.js) runs one system a frame: the impostor LOD, the
 * understory's near draws, the near floor (floor.js) and the floor's dressing (dressing-mesh.js). Several of those
 * rebuild a window round the lens on the CPU when it has moved a step; a rebuild is a frame's main-thread time.
 *
 *   node tools/perf/forest-window-probe.mjs [--speed 10] [--seconds 30] [--walk] [--json]
 *
 * The lens moves along the F99 glide (tools/perf/region-paths-m4.mjs: off T4 on bearing 245) at `speed` m/s, 60 frames a
 * second, and each frame's update is timed. The ground is read as the page reads it: bilinear off the island's baked
 * grid (src/world/island/bake.js bakeHeights on the rows the glide crosses, the terrain's own read), not the recipe's
 * full height sum (Node's heightAt is many times slower than the page's getHeight).
 * Bar (EN4): no frame over 33 ms; the forest's share of a 16.7 ms frame is small. Reports each frame over 8 / 16 / 33 /
 * 50 ms and which piece rebuilt in it.
 */
import * as THREE from 'three';
import { GRID, bakeHeights } from '../../src/world/island/bake.js';
import { ensureMacro, heightAt } from '../../src/world/island/recipe.js';
import { glideAt, GLIDE } from './region-paths-m4.mjs';
import { nodeContext } from './region-node-recipes.mjs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SPEED = +flag('--speed', args.includes('--walk') ? 5 : GLIDE.speed), SECONDS = +flag('--seconds', 30), FPS = 60;

/** The terrain's read (src/world/terrain.js getHeight) off the baked grid, on rows z0..z1 (the recipe outside them). */
export function gridGround(z0, z1) {
  ensureMacro();
  const side = GRID.side, step = GRID.step, half = GRID.half;
  const r0 = Math.max(0, Math.floor((z0 + half) / step) - 2), r1 = Math.min(side, Math.ceil((z1 + half) / step) + 3);
  const H = bakeHeights(r0, r1);
  return (x, z) => {
    const fx = (x + half) / step, fz = (z + half) / step - r0;
    if (fx < 0 || fz < 0 || fx >= side - 1 || fz >= r1 - r0 - 1) return heightAt(x, z);
    const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, o = iz * side + ix;
    const a = H[o] + (H[o + 1] - H[o]) * tx;
    return a + (H[o + side] + (H[o + side + 1] - H[o + side]) * tx - a) * tz;
  };
}

const metres = SPEED * SECONDS;
const zs = [0, metres].map((s) => glideAt(s).z);
const tg = performance.now();
const ground = gridGround(Math.min(...zs) - 120, Math.max(...zs) + 120);
const gridMs = Math.round(performance.now() - tg);
const ctx = nodeContext(THREE);
ctx.terrain = { getHeight: ground, heightAt: ground };
const { buildLaurelPatch } = await import('../../src/world/cloudline/patch.js');
const P = await buildLaurelPatch(ctx, {});
const frames = [];
const n = SECONDS * FPS;
// --profile: where the frames' time goes (self time by function, the top 12)
let session = null;
if (args.includes('--profile')) { const { Session } = await import('node:inspector/promises'); session = new Session(); session.connect(); await session.post('Profiler.enable'); await session.post('Profiler.start'); }
for (let i = 0; i < n; i++) {
  const s = (i / FPS) * SPEED, g = glideAt(s);
  ctx.camera.position.set(g.x, ground(g.x, g.z) + (args.includes('--walk') ? 1.6 : GLIDE.startAgl), g.z);
  ctx.camera.updateMatrixWorld();
  const t = performance.now();
  P.update();
  frames.push(performance.now() - t);
}
if (session) {
  const { profile } = await session.post('Profiler.stop');
  const self = new Map(), byId = new Map(profile.nodes.map((x) => [x.id, x]));
  profile.samples.forEach((id, i) => { const c = byId.get(id).callFrame; const k = `${c.functionName || '(anon)'} ${c.url.split('/').slice(-2).join('/')}:${c.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0)); });
  console.log([...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `  ${(v / 1000).toFixed(0)} ms ${k}`).join('\n'));
}
const sorted = [...frames].sort((a, b) => a - b), q = (p) => +sorted[Math.min(n - 1, Math.floor(p * n))].toFixed(2);
const over = (ms) => frames.filter((f) => f > ms).length;
const r = {
  speed: SPEED, seconds: SECONDS, frames: n, gridMs, median: q(0.5), p95: q(0.95), p99: q(0.99), max: +sorted[n - 1].toFixed(1),
  over8: over(8), over16: over(16), over33: over(33), over50: over(50), mean: +(frames.reduce((a, b) => a + b, 0) / n).toFixed(2),
  worst: frames.map((f, i) => ({ i, ms: +f.toFixed(1) })).sort((a, b) => b.ms - a.ms).slice(0, 8),
  dressing: P.stats?.dressing ?? null, pass: over(33) === 0,
};
if (args.includes('--json')) console.log(JSON.stringify(r, null, 1));
else {
  console.log(`forest per-frame update along the F99 glide, ${SPEED} m/s for ${SECONDS} s (${n} frames; ground off the baked grid, ${gridMs} ms to bake its rows): ${r.pass ? 'PASS' : 'FAIL'}`);
  console.log(`  median ${r.median} ms, p95 ${r.p95}, p99 ${r.p99}, max ${r.max}; frames over 8 ms ${r.over8}, over 16 ms ${r.over16}, over 33 ms ${r.over33}, over 50 ms ${r.over50}`);
  console.log(`  worst: ${r.worst.map((w) => `${w.ms} ms @${(w.i / FPS).toFixed(1)} s`).join(', ')}`);
}
process.exit(0);
