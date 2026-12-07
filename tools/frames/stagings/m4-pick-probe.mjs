/**
 * WHAT IS AT THIS PIXEL (M4 w2 tools, settlements). The page half of a film run:
 *
 *   node tools/frames/film.mjs --port <p> --only F72-hutbrea,F77 --probe /tools/frames/stagings/m4-pick-probe.mjs --no-review
 *
 * After each shot (the world frozen, the frame's own lens), it casts a ray from the lens through each point named for
 * that frame in PICKS (x and y as shares of the frame's width and height, from the top left) and reports what the ray
 * hits first: the object's name and its parents' names, the material's name, the point (engine x, y, z), how far, and
 * for Mistfold's kit the kind of surface (stone, sod, earth, ...). A frame not named in PICKS gets a coarse grid of the
 * lower half of the frame, and the probe lists each different thing the grid hit. Reads only.
 */
import * as THREE from 'three';

/** The points to read in each frame (shares of the frame: 0 left / top, 1 right / bottom). */
export const PICKS = {
  // the white block by the door, left of the clay jar (wave 6 frame at 7e5d6d64), and the two pale flat stones
  'F72-hutbrea': [[0.37, 0.66], [0.38, 0.655], [0.36, 0.665], [0.35, 0.67], [0.32, 0.69], [0.43, 0.705], [0.415, 0.665]],
  // the small dark shards on the ground: left side and lower right (wave 6 frame at 7e5d6d64)
  // (M4 w8 fix round) the white card among the trees above the beam, and two of the slope's streaks
  'F73-look': [[0.672, 0.313], [0.668, 0.305], [0.676, 0.32], [0.6, 0.6], [0.75, 0.62]],
  F77: [[0.1, 0.6], [0.9, 0.872], [0.585, 0.785], [0.57, 0.78], [0.03, 0.555], [0.025, 0.56], [0.04, 0.552], [0.015, 0.55], [0.9, 0.8], [0.905, 0.805], [0.47, 0.73], [0.5, 0.745]],
};

const KINDS = ['', 'stone', 'sod', 'earth', 'timber', 'felt', 'rope', 'bronze', 'enamel', 'dark', 'cable', 'water', 'ink', 'net', 'flag', 'cobble', 'blade'];

function chain(o) {
  const names = [];
  for (let p = o; p && names.length < 6; p = p.parent) names.push(p.name || p.type);
  return names.join(' < ');
}

function visibleChain(o) {
  for (let p = o; p; p = p.parent) if (p.visible === false) return false;
  return true;
}

export async function probe(frame) {
  const C = window.__CTX__;
  if (!C?.camera || !C?.scene) return { error: 'no camera or scene' };
  const cam = C.camera;
  cam.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  rc.firstHitOnly = true;
  const pts = PICKS[frame?.id] || [];
  const grid = !pts.length;
  const list = grid ? Array.from({ length: 8 * 6 }, (_, i) => [0.06 + (i % 8) * 0.125, 0.52 + Math.floor(i / 8) * 0.09]) : pts;
  const out = [];
  for (const [sx, sy] of list) {
    rc.setFromCamera(new THREE.Vector2(sx * 2 - 1, 1 - sy * 2), cam);
    let hits = [];
    try { hits = rc.intersectObject(C.scene, true); } catch (e) { out.push({ at: [sx, sy], error: String(e.message).slice(0, 120) }); continue; }
    const h = hits.find((q) => visibleChain(q.object) && !q.object.isLine && !q.object.isPoints && !q.object.isSprite);
    if (!h) { out.push({ at: [sx, sy], hit: null }); continue; }
    const o = h.object, g = o.geometry;
    let kind = null, colour = null;
    if (h.face && g?.attributes?.aKind) kind = KINDS[g.attributes.aKind.getX(h.face.a)] || g.attributes.aKind.getX(h.face.a);
    if (h.face && g?.attributes?.color) { const c = g.attributes.color; colour = [c.getX(h.face.a), c.getY(h.face.a), c.getZ(h.face.a)].map((v) => +(+v).toFixed(3)); }
    const mats = [].concat(o.material).filter(Boolean);
    out.push({
      at: [sx, sy], object: chain(o), material: mats.map((m) => m.name || m.type).join(','), kind, colour,
      point: [h.point.x, h.point.y, h.point.z].map((v) => +v.toFixed(2)), dist: +h.distance.toFixed(2),
      instance: h.instanceId ?? null, faceIndex: h.faceIndex ?? null,
    });
  }
  if (!grid) return { picks: out };
  const seen = {};
  for (const r of out) { const k = r.object ? `${r.object} [${r.material}${r.kind ? ' ' + r.kind : ''}]` : 'sky'; seen[k] = (seen[k] || 0) + 1; }
  return { grid: seen };
}
