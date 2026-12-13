import { prepareDredge, spawnDredge, despawnLive } from './kind.js';

/**
 * THE DREDGE IN THE FLANK (Milestone 4 build-out 4, area E). The Flank region's streamed build (src/world/regions.js
 * RECIPES.flank) keeps this system: its model loads and its kind is made spawnable while the region builds (behind the
 * build's slices, never on a play frame), and the Dredge stands up on its round on the system's first update once the
 * region is in. Released with the region: the Dredge is taken out of the world and its loops with it.
 *
 *   const S = dredgeSystem(h); await S.ready; h.game.systems.push(S); h.keep(S)
 */
export function dredgeSystem(ctx, { s = 0 } = {}) {
  let m = null, ok = false, gone = false;
  const ready = prepareDredge(ctx).then((v) => { ok = !!v; return ok; }).catch(() => false);
  return {
    name: 'dredge',
    ready,
    get machine() { return m; },
    update() {
      if (gone || m || !ok) return;
      m = spawnDredge(ctx, { s });
      if (!m) ok = false;
    },
    dispose() { gone = true; if (m) despawnLive(ctx, m); m = null; },
  };
}
