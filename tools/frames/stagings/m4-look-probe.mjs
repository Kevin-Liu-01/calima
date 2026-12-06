/**
 * MISTFOLD'S MEMORY ON A LIVE PAGE (M4 wave 2 look, settlements; M4-BRIEFS §5 MF11: the kit and the Harp at most 13 MB
 * once loaded). The page half of a film run:
 *
 *   node tools/frames/film.mjs --port <p> --only F72-look --probe /tools/frames/stagings/m4-look-probe.mjs --no-review
 *
 * Run after the frame is staged and filmed (tools/frames/stagings/m4-look.mjs builds the twelve huts, the town piece
 * and the Harp). It walks the live scene's `mistfold-look` group and adds up what each different geometry really keeps
 * (every attribute's array and the index; twelve huts share one body and three roofs, so each is counted once), the
 * palette texture, and how many meshes, triangles and vertices are drawn. WebGL keeps one more copy of each array on
 * the GPU, so the GPU side is about the same number again. Reads only: window.__CTX__ and window.__mistfoldLook.
 */
export async function probe() {
  const C = window.__CTX__;
  const root = C?.scene?.getObjectByName?.('mistfold-look');
  if (!root) return { error: 'no mistfold-look group in the scene' };
  const geos = new Set(), mats = new Set();
  let meshes = 0, triangles = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    geos.add(g);
    for (const m of [].concat(o.material)) mats.add(m);
  });
  let bytes = 0, vertices = 0;
  const byAttr = {};
  for (const g of geos) {
    vertices += g.attributes.position.count;
    for (const [k, a] of Object.entries(g.attributes)) { bytes += a.array.byteLength; byAttr[k] = (byAttr[k] || 0) + a.array.byteLength; }
    if (g.index) { bytes += g.index.array.byteLength; byAttr.index = (byAttr.index || 0) + g.index.array.byteLength; }
  }
  let texBytes = 0;
  for (const m of mats) for (const t of [m.map, m.metalnessMap, m.roughnessMap, m.normalMap]) { const im = t?.image; if (im?.width) texBytes += im.width * im.height * 4; }
  const info = C.engine?.renderer?.info;
  return {
    geometries: geos.size, materials: mats.size, meshes, triangles, vertices,
    arrayBytes: bytes, textureBytes: texBytes, residentMB: Math.round((bytes + texBytes) / 1e4) / 100, byAttr,
    loaderStats: window.__mistfoldLook?.stats || null,
    renderer: info ? { geometries: info.memory.geometries, textures: info.memory.textures, calls: info.render.calls, triangles: info.render.triangles } : null,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e4) / 100 : null,
  };
}
