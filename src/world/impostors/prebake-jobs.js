/**
 * THE FOREST PREBAKE'S JOBS (Milestone 4 area I, engine: EN1 `A-region-hitch`, EN4 the forest in flight). The pure,
 * deterministic part of the laurel forest's build: the laurel's arrays (src/world/cloudline/laurel.js), the leaf atlas
 * (leafcard.js), the impostor bakes (./bake.js) and the tree heather's arrays (understory.js), each as plain arrays.
 * Nothing here touches three or the DOM, so one function serves the page's worker (./prebake.worker.js) and the
 * main-thread fallback (Node, a page with no module workers): the two are byte for byte the same.
 *
 *   computeLaurel({ seed, bake: { n, frame, ss } })          -> { geo, atlas, bake: { n, centre, radius, pad, ms, albedo, normal } }
 *   computeHeather({ seed, height, bake: { n, frame, ss } }) -> { geo, bake: { ... } }
 *   computeUnderstory({}, { macro })                         -> understory.js understoryPlaces() (the island's macro handed over first,
 *                                                              as the terrain pool's workers take it: src/world/island/pool.js)
 *   transferables(out)                                       -> every ArrayBuffer in out (each once)
 *
 * albedo and normal are toRGBA8's 8-bit levels (what makeAtlasTextures takes), so the float levels never cross.
 */
import { laurelGeometry } from '../cloudline/laurel.js';
import { leafAtlas } from '../cloudline/leafcard.js';
import { heatherGeometry, understoryPlaces } from '../cloudline/understory.js';
import { ensureMacro } from '../island/recipe.js';
import { bakeImpostor, toRGBA8 } from './bake.js';

function bake8(geo, opts) {
  const b = bakeImpostor(geo, opts);
  return { n: b.n, frame: b.frame, centre: b.centre, radius: b.radius, pad: b.pad, ms: b.ms, coverage: b.coverage, albedo: toRGBA8(b.albedo, 'albedo'), normal: toRGBA8(b.normal, 'normal') };
}

export function computeLaurel({ seed, bake }) {
  const geo = laurelGeometry({ seed });
  const atlas = leafAtlas();
  return { geo, atlas, bake: bake8(geo, { ...bake, atlas }) };
}

export function computeHeather({ seed, height, bake }) {
  const geo = heatherGeometry({ seed, height });
  return { geo, bake: bake8(geo, bake) };
}

export function computeUnderstory(_spec, { macro = null } = {}) {
  if (macro) ensureMacro(macro);
  return understoryPlaces();
}

/** Every ArrayBuffer under `v` (once each; views that share a buffer share its entry). */
export function transferables(v, out = new Set()) {
  if (!v || typeof v !== 'object') return out;
  if (ArrayBuffer.isView(v)) { out.add(v.buffer); return out; }
  if (v instanceof ArrayBuffer) { out.add(v); return out; }
  if (Array.isArray(v)) { for (const x of v) transferables(x, out); return out; }
  for (const k in v) transferables(v[k], out);
  return out;
}
