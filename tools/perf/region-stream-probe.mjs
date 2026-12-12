#!/usr/bin/env node
/**
 * EN1's Node twin for the BUILD (Milestone 4 area I): each streamed region (src/world/regions.js) built in Node through
 * its own RegionStream, with the regions' real builders, and how long the build holds the main thread at a stretch.
 * A frame cannot be shorter than the longest stretch the build runs without giving it back, so a stretch over 33 ms is
 * a frame over 33 ms on any machine (the page row, tools/perf/region-hitch.mjs, reads the frames themselves).
 *
 *   node tools/perf/region-stream-probe.mjs [--only cloudline,flank] [--json]
 *
 * Two clocks: the stream's own (worstBlockMs: between two of the build's awaits) and an outside one (a 1 ms timer: the
 * longest gap between its ticks, which also sees work no await of the stream's brackets).
 * NODE ONLY: no GPU (register, compile and upload are stand-ins that cost nothing); no KTX2 loader (each texture is the
 * builders' own flat stand-in, so a fetch and its transcode cost nothing here); no GLTF loader, so Mistfold's huts and
 * Harp (src/world/settlements/mistfold-look.js, GLBs) are left out of the Cloudline here and the report says so.
 */
import * as THREE from 'three';
import { RegionStream, RECIPES, STREAMED } from '../../src/world/regions.js';
import { heightAt } from '../../src/world/island/recipe.js';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ONLY = (flag('--only', '') || '').split(',').filter(Boolean);
const JSON_OUT = args.includes('--json');

/** The Cloudline in Node: the game's recipe less Mistfold's look (its GLBs need the page's loader). */
const NODE_RECIPES = {
  async cloudline(h) {
    const { buildBlockout } = await import('../../src/world/blockout/index.js');
    await h.slice('import');
    const B = h.keep(await buildBlockout(h, { areas: ['A', 'B'], forest: false }));
    await h.slice('blockout');
    const { buildLaurelPatch } = await import('../../src/world/cloudline/patch.js');
    const P = h.keep(await buildLaurelPatch(h, { blockout: B }));
    await h.slice('forest');
    return { blockout: B, forest: P };
  },
  flank: RECIPES.flank,
};
const LEFT_OUT = { cloudline: ['mistfold-look (huts, town, Harp: GLBs, page only)'], flank: [] };

const results = [];
for (const id of STREAMED.filter((x) => !ONLY.length || ONLY.includes(x))) {
  const ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 4000), game: { systems: [] }, params: new URLSearchParams(),
    terrain: { getHeight: heightAt, heightAt },
    environment: { registerMaterial() {} },
    engine: { compileOffFrame: async () => ({ ms: 0, programs: 0 }), renderer: { initTexture() {} } },
  };
  ctx.camera.position.set(200, 300, -200);
  // the outside clock
  let last = performance.now(), gap = 0;
  const gaps = [];
  const iv = setInterval(() => { const t = performance.now(), g = t - last; if (g > 33) gaps.push(Math.round(g)); if (g > gap) gap = g; last = t; }, 1);
  await new Promise((r) => setTimeout(r, 10));
  last = performance.now(); gap = 0;
  const S = new RegionStream(ctx, id, { recipe: NODE_RECIPES[id], frame: () => new Promise((r) => setTimeout(r, 1)) });
  const t0 = performance.now();
  const ok = await S.ensure();
  const ms = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 5));
  clearInterval(iv);
  const st = S.stats;
  results.push({
    region: id, built: ok, error: st.error, totalMs: Math.round(ms), worstBlockMs: st.worstBlockMs, worstBlockAt: st.worstBlockAt,
    blocksOver16: st.blocks, outsideClock: { worstGapMs: Math.round(gap), gapsOver33: gaps.length, gaps: gaps.slice(0, 20) },
    residentMB: +(st.residentBytes / 1048576).toFixed(2), geometryMB: +(st.geometryBytes / 1048576).toFixed(2), textureMB: +(st.textureBytes / 1048576).toFixed(2),
    draws: st.draws, triangles: st.triangles, leftOut: LEFT_OUT[id],
    bar: { over50: 'no stretch over 50 ms', over33: 'at most one stretch over 33 ms' },
    pass: ok && st.blocks.filter((b) => b.ms > 50).length === 0 && st.blocks.filter((b) => b.ms > 33).length <= 1,
  });
  S.release();
}
if (JSON_OUT) console.log(JSON.stringify(results, null, 1));
else for (const r of results) {
  console.log(`${r.region}: ${r.pass ? 'PASS' : 'FAIL'}  built ${r.built}  total ${r.totalMs} ms  worst stretch ${r.worstBlockMs} ms (ending at '${r.worstBlockAt}')  outside clock ${r.outsideClock.worstGapMs} ms, ${r.outsideClock.gapsOver33} gaps over 33 ms`);
  console.log(`   stretches over 16 ms: ${r.blocksOver16.map((b) => `${b.at} ${b.ms}`).join(', ') || 'none'}`);
  console.log(`   resident ${r.residentMB} MB (geometry ${r.geometryMB}, textures ${r.textureMB} as Node holds them: flat stand-ins), ${r.draws} draws, ${(r.triangles / 1e6).toFixed(2)} M triangles${r.leftOut.length ? `; left out: ${r.leftOut.join(', ')}` : ''}`);
  if (r.error) console.log(`   error: ${r.error.split('\n')[0]}`);
}
process.exit(0);
