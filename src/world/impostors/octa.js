/**
 * M3.11 (area F, EF8): THE OCTAHEDRAL VIEW GRID for tree impostors. One module for the baker (Node or a worker) and
 * the shader (the GLSL string below is the same math), so the two cannot drift (rule 21).
 *
 * A tree is photographed from N x N directions. The directions cover the upper hemisphere and a band below the
 * horizon: a hemi-octahedral grid whose elevation is stretched so the grid's rim sits at ELEV_MIN_DEG (-25 deg), not
 * at the horizon. A laurel on a slope is often seen from below (looking up the slope at it), and flight sees it from
 * above, so both ends are covered. Views lower than -25 deg use the rim's frames.
 *
 * Grid cell (i, j), i across, j up, has its centre at g = ((i + 0.5) / N, (j + 0.5) / N) in [0, 1]^2.
 *   decode(g): p = 2g - 1; a = (p.x + p.y) / 2, b = (p.x - p.y) / 2; the hemi direction (a, 1 - |a| - |b|, b),
 *              normalised; its elevation e_h (0..90) is mapped to e = E0 + e_h (90 - E0) / 90, azimuth kept.
 *   encode(d): the inverse; elevations under E0 clamp to the rim.
 * Each view has a frame basis: right = normalize(cross(Y, d)) (or +X straight overhead), up = cross(d, right).
 * A frame shows the tree's bounding sphere (centre C, radius R x PAD) square, row 0 at the bottom (up = -R PAD).
 */

export const ELEV_MIN_DEG = -25;
export const PAD = 1.04;

const D2R = Math.PI / 180;
const E0 = ELEV_MIN_DEG * D2R;

/** grid point g in [0,1]^2 -> unit view direction [x, y, z] (from the tree toward the eye) */
export function decodeView(gx, gy) {
  const px = gx * 2 - 1, py = gy * 2 - 1;
  const a = (px + py) / 2, b = (px - py) / 2;
  const hy = Math.max(0, 1 - Math.abs(a) - Math.abs(b));
  const hl = Math.hypot(a, hy, b) || 1;
  const eh = Math.asin(Math.min(1, hy / hl));                 // 0 .. pi/2
  const e = E0 + eh * (Math.PI / 2 - E0) / (Math.PI / 2);
  const az = Math.hypot(a, b) > 1e-9 ? Math.atan2(b, a) : 0;
  const c = Math.cos(e);
  return [c * Math.cos(az), Math.sin(e), c * Math.sin(az)];
}

/** unit view direction -> grid point g in [0,1]^2 (continuous) */
export function encodeView(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  const e = Math.asin(Math.max(-1, Math.min(1, y / l)));
  const eh = Math.max(0, Math.min(Math.PI / 2, (e - E0) * (Math.PI / 2) / (Math.PI / 2 - E0)));
  const az = Math.atan2(z, x);
  // the hemi-octahedral point with elevation eh and azimuth az: (a, hy, b) on |a| + hy + |b| = 1
  const c = Math.cos(eh), s = Math.sin(eh);
  const dx = c * Math.cos(az), dz = c * Math.sin(az);
  const n = Math.abs(dx) + s + Math.abs(dz);
  const a = dx / n, b = dz / n;
  return [((a + b) + 1) / 2, ((a - b) + 1) / 2];
}

/** the frame basis of view direction d: { right, up } (unit, right-handed with d toward the eye) */
export function frameBasis(d) {
  const [x, y, z] = d;
  let rx, ry, rz;
  // right = cross(Y, d) = (z, 0, -x)
  const h = Math.hypot(z, x);
  if (h < 1e-4) { rx = 1; ry = 0; rz = 0; } else { rx = z / h; ry = 0; rz = -x / h; }
  // up = cross(d, right)
  const ux = y * rz - z * ry, uy = z * rx - x * rz, uz = x * ry - y * rx;
  return { right: [rx, ry, rz], up: [ux, uy, uz] };
}

/**
 * The three frames to blend for a continuous grid point g (the view's encodeView), on an n x n grid:
 * [[i, j, w], [i, j, w], [i, j, w]], weights summing to 1 (the grid's lattice triangle that holds g).
 */
export function blendFrames(gx, gy, n) {
  const fx = gx * n - 0.5, fy = gy * n - 0.5;
  const bx = Math.floor(fx), by = Math.floor(fy);
  const tx = fx - bx, ty = fy - by;
  const cl = (v) => Math.max(0, Math.min(n - 1, v));
  if (tx + ty < 1) return [[cl(bx), cl(by), 1 - tx - ty], [cl(bx + 1), cl(by), tx], [cl(bx), cl(by + 1), ty]];
  return [[cl(bx + 1), cl(by + 1), tx + ty - 1], [cl(bx + 1), cl(by), 1 - ty], [cl(bx), cl(by + 1), 1 - tx]];
}

/** The same math as GLSL (functions `impDecode`, `impEncode`, `impBasis`). */
export const OCTA_GLSL = /* glsl */ `
const float IMP_E0 = ${(E0).toFixed(8)};
const float IMP_HALF_PI = 1.5707963268;
vec3 impDecode(vec2 g) {
  vec2 p = g * 2.0 - 1.0;
  float a = (p.x + p.y) * 0.5, b = (p.x - p.y) * 0.5;
  float hy = max(0.0, 1.0 - abs(a) - abs(b));
  float hl = max(length(vec3(a, hy, b)), 1e-6);
  float eh = asin(min(1.0, hy / hl));
  float e = IMP_E0 + eh * (IMP_HALF_PI - IMP_E0) / IMP_HALF_PI;
  float az = length(vec2(a, b)) > 1e-9 ? atan(b, a) : 0.0;
  float c = cos(e);
  return vec3(c * cos(az), sin(e), c * sin(az));
}
vec2 impEncode(vec3 d) {
  d = normalize(d);
  float e = asin(clamp(d.y, -1.0, 1.0));
  float eh = clamp((e - IMP_E0) * IMP_HALF_PI / (IMP_HALF_PI - IMP_E0), 0.0, IMP_HALF_PI);
  float az = atan(d.z, d.x);
  float c = cos(eh), s = sin(eh);
  float dx = c * cos(az), dz = c * sin(az);
  float n = abs(dx) + s + abs(dz);
  float a = dx / n, b = dz / n;
  return vec2((a + b) + 1.0, (a - b) + 1.0) * 0.5;
}
void impBasis(vec3 d, out vec3 right, out vec3 up) {
  float h = length(vec2(d.z, d.x));
  right = h < 1e-4 ? vec3(1.0, 0.0, 0.0) : vec3(d.z / h, 0.0, -d.x / h);
  up = cross(d, right);
}
`;
