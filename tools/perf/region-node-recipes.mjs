/**
 * The streamed regions' recipes as Node can build them (Milestone 4 area I: tools/perf/region-stream-probe.mjs, the
 * EN2 ledger tools/perf/region-hitch-resident.mjs --m4). The game's recipes (src/world/regions.js RECIPES) less
 * Mistfold's look (its huts and Harp are GLBs, which need the page's loader; their textures are files the ledger counts).
 * NODE ONLY: no GPU (register, compile and upload cost nothing); no KTX2 loader (each scanned texture is a 1 x 1 stand-in).
 */
import { RECIPES } from '../../src/world/regions.js';
import { ensureMacro, heightAt } from '../../src/world/island/recipe.js';

export const NODE_RECIPES = Object.freeze({
  async cloudline(h) {
    const F = await import('../../src/world/cloudline/patch.js');
    (await import('../../src/world/impostors/prebake.js')).prefetchLaurel(F.LAUREL_PREBAKE);
    await h.slice('import-forest');
    const { buildBlockout } = await import('../../src/world/blockout/index.js');
    await h.slice('import');
    const B = h.keep(await buildBlockout(h, { areas: ['A', 'B'], forest: false }));
    await h.slice('blockout');
    const P = h.keep(await F.buildLaurelPatch(h, { blockout: B }));
    await h.slice('forest');
    return { blockout: B, forest: P };
  },
  flank: RECIPES.flank,
});
export const LEFT_OUT = Object.freeze({ cloudline: ['mistfold-look (huts, town, Harp: GLBs, page only)'], flank: [] });

/** A game context Node can build in. The island's macro is made first: the page has it from boot, so no build pays it. */
export function nodeContext(THREE) {
  ensureMacro();
  const ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 4000), game: { systems: [] }, params: new URLSearchParams(),
    terrain: { getHeight: heightAt, heightAt },
    environment: { registerMaterial() {} },
    engine: { compileOffFrame: async () => ({ ms: 0, programs: 0 }), renderer: { initTexture() {} } },
  };
  ctx.camera.position.set(200, 300, -200);
  return ctx;
}
