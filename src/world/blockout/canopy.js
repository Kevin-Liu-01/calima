/**
 * HOW MUCH OF THE SLOPE IS FOREST, AS THE LENS SEES IT (Milestone 4 wave 1, area A, CL1's frame half: "canopy on >= 70 %
 * of the slope's pixels in F69"). Pure: no THREE, no DOM, so Node and the page both read it.
 *
 * A grid of rays is cast through the lens. A ray counts as CANOPY when it strikes a tree crown before the ground, and as
 * BARE SLOPE when it strikes the slope's ground first (the slope: ground of the Cloudline between 60 and 215 m, the
 * forest's own band). Rays that hit sky, sea or other ground do not count either way.
 *
 *   share  = canopy / (canopy + bare slope)      the brief's line: >= 0.70
 *   frame  = canopy / every ray                 how much of the picture is forest (F69 is OF the forest: >= 0.30)
 *
 * In Node (`canopyShareModel`) a crown is the grey tree's crown: an ellipsoid of radius crownR across and 0.23 of the
 * tree's height up and down, its top at the tree's top. In the page (tools/frames/subject-page.mjs, kind 'canopy') a
 * ray counts as canopy when the drawn forest changes that pixel, so the page reads what was really drawn.
 */

/** The grey tree's crown in the forest data's terms (src/world/blockout/greyTree.js: ry 2.3 of a 10 m tree). */
export const CROWN_RY_SHARE = 0.23;

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** The ray through a pixel (u, v in 0..1 of the frame, v down). Same law as tools/frames/subject-math.mjs rayAt. */
export function rayThrough(L, u, v) {
  const nx = 2 * u - 1, ny = 1 - 2 * v;
  return norm([L.fwd[0] + L.right[0] * nx * L.tanX + L.up[0] * ny * L.tanY, L.fwd[1] + L.right[1] * nx * L.tanX + L.up[1] * ny * L.tanY, L.fwd[2] + L.right[2] * nx * L.tanX + L.up[2] * ny * L.tanY]);
}

/** The first ground a ray strikes within `far` (m): { t, x, y, z } or null. Same law as subject-math.mjs groundHit. */
export function firstGround(ground, o, dir, far = 2500) {
  let prev = 0;
  for (let t = 0.5; t < far; t += Math.min(8, Math.max(0.5, t * 0.02))) {
    const x = o[0] + dir[0] * t, y = o[1] + dir[1] * t, z = o[2] + dir[2] * t;
    if (y < ground(x, z)) {
      let lo = prev, hi = t;
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (o[1] + dir[1] * m < ground(o[0] + dir[0] * m, o[2] + dir[2] * m)) hi = m; else lo = m; }
      return { t: hi, x: o[0] + dir[0] * hi, y: o[1] + dir[1] * hi, z: o[2] + dir[2] * hi };
    }
    prev = t;
  }
  return null;
}

/** Is a ground point part of the slope (the forest's band on the Cloudline's ground)? */
export const slopeTest = (band, isRegion) => (g) => g.y >= band.min && g.y <= band.max && isRegion(g.x, g.z);

/** The nearest crown a ray strikes: its distance, or Infinity. Trees stand `sink` metres into the ground (as drawn). */
export function crownHit(trees, o, dir, { sink = 0.2, far = Infinity } = {}) {
  let best = far;
  for (const t of trees) {
    if (t.species === 'fern') continue;
    const rx = t.crownR, ry = CROWN_RY_SHARE * t.height, cy = t.y - sink + t.height - ry;
    // the ray in the ellipsoid's unit-sphere space
    const ox = (o[0] - t.x) / rx, oy = (o[1] - cy) / ry, oz = (o[2] - t.z) / rx;
    const dx = dir[0] / rx, dy = dir[1] / ry, dz = dir[2] / rx;
    const a = dx * dx + dy * dy + dz * dz, b = 2 * (ox * dx + oy * dy + oz * dz), c = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - 4 * a * c;
    if (disc < 0) continue;
    const s = (-b - Math.sqrt(disc)) / (2 * a);
    if (s > 0.3 && s < best) best = s;
  }
  return best;
}

/**
 * The Node model of the canopy share from a lens.
 * @param {{ pos: number[], fwd: number[], right: number[], up: number[], tanX: number, tanY: number }} L
 * @param {(x: number, z: number) => number} ground
 * @param {ReadonlyArray<{ x: number, y: number, z: number, height: number, crownR: number, species?: string }>} trees
 * @param {(g: { x: number, y: number, z: number }) => boolean} inSlope
 */
export function canopyShareModel(L, ground, trees, inSlope, { nx = 96, ny = 54, far = 2500 } = {}) {
  // only the trees in front of the lens and within the far plane can be struck
  const near = trees.filter((t) => {
    const v = [t.x - L.pos[0], t.y + t.height / 2 - L.pos[1], t.z - L.pos[2]];
    return v[0] * L.fwd[0] + v[1] * L.fwd[1] + v[2] * L.fwd[2] > -t.height && Math.hypot(v[0], v[2]) < far;
  });
  let canopy = 0, bare = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const dir = rayThrough(L, (i + 0.5) / nx, (j + 0.5) / ny);
    const g = firstGround(ground, L.pos, dir, far);
    const tc = crownHit(near, L.pos, dir, { far: g ? g.t : far });
    if (tc < (g ? g.t : far)) canopy++;
    else if (g && inSlope(g)) bare++;
  }
  const rays = nx * ny;
  return { canopy, bare, rays, share: canopy + bare ? +(canopy / (canopy + bare)).toFixed(4) : 0, frame: +(canopy / rays).toFixed(4), slopeFrame: +((canopy + bare) / rays).toFixed(4) };
}

/** The verdict line for a canopy subject (page and Node alike). */
export function judgeCanopy(s, r) {
  const why = [];
  if (r.share < (s.minShare ?? 0.7)) why.push(`canopy is ${(r.share * 100).toFixed(1)} % of the slope's pixels < ${((s.minShare ?? 0.7) * 100).toFixed(0)} %`);
  if (r.frame < (s.minFrame ?? 0)) why.push(`the forest is ${(r.frame * 100).toFixed(1)} % of the frame < ${((s.minFrame ?? 0) * 100).toFixed(0)} %`);
  return { name: s.name, pass: !why.length, share: r.share, frame: r.frame, slopeFrame: r.slopeFrame, canopy: r.canopy, bare: r.bare, rays: r.rays, why, members: [] };
}
