/**
 * THE BEDS ABOVE THE WALL (Milestone 4 wave 2 look, area D; fix round after the wave 8 check at 2861b9b0: "F82 needs
 * depth: a sea or sky edge, or a second rock layer between the wall and the mountain"). F82's lens is frozen looking east,
 * inland, so it can never hold the sea; behind the wall it saw one smooth slope up to the mountain. In a real layered
 * volcanic flank the same beds that make the sea cliff crop out again higher up, as broken steps across the slope. This
 * draws those steps: a few lines of low rock faces (LEDGES) along the slope's contours above the wall, each broken into
 * stretches 15-60 m long with gaps of slope between, each face 2-8 m high with a narrow ledge on top that runs back into
 * the slope.
 *
 *   buildLedges(ctx, tex)  ->  { group, meshes, stats, dispose() }
 *
 * Each rock draws the wall's own strata material (./strata.js), so a step of basalt reads as the wall's basalt. One draw
 * per rock (3). Nothing stands within LEDGE_CLEAR m of a trail's line. Looks only: she walks the island's ground here
 * (the steps have no collision yet; BACKLOG: when the Flank is built they need it, or the recipe's Flank rows carve them).
 * Nothing is emissive.
 */
import * as THREE from 'three';
import { heightAt } from '../island/recipe.js';
import { FLANK_TRAILS } from './paths.js';
import { strataMaterial } from './strata.js';
import { BAND_LAYER } from './materials.js';

/**
 * The lines of steps, low to high: the contour each stands on (m), its rock (a band's index: 0 basalt, 1 ash, 3 tuff, as
 * the wall's bands), its tallest face (m), the noise seed of its stretches and gaps.
 */
// (four lines of 5-7.5 m faces at 2c5519f9 read from F82 as thin smudges on the slope, 150-250 m off: two tiers of
// 12-17 m faces now, each a cliff band of its own, the lower one pale tuff, the upper one pale ash)
export const LEDGES = Object.freeze([
  { h: 62, band: 3, tall: 13, seed: 3 },
  { h: 106, band: 5, tall: 17, seed: 19 },
].map(Object.freeze));
/** Where along the Flank (engine z, m) and how far apart the columns are (m). */
export const LEDGE_Z = Object.freeze([-205, -30]);
export const LEDGE_STEP = 1.25;
/** No step within this distance of a trail's line (m). */
export const LEDGE_CLEAR = 6;
/** The face leans back this much per metre up. */
const BATTER = 0.22;

const hash = (a, b, s = 0) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
const smooth = (a, b, t) => fade(Math.max(0, Math.min(1, (t - a) / (b - a))));
const lin = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** The wall's band colours (src/world/blockout/index.js SHADES strata1..6) and the dust on the ledges. */
const BAND_HEX = [0x3d3f42, 0x9e988a, 0x544a48, 0x7f7a70, 0x48494c, 0xaca595];
const DUST = lin(0x8c8172);

/** Distance (m, on the ground plane) from (x, z) to the nearest Flank trail's line. */
function trailDist(x, z) {
  let best = Infinity;
  for (const t of FLANK_TRAILS) for (let i = 1; i < t.pts.length; i++) {
    const [ax, , az] = t.pts[i - 1], [bx, , bz] = t.pts[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - u * dx, z - az - u * dz));
  }
  return best;
}

/** The first x east of `from` where the ground at z reaches height y (null if it does not by x 60). */
function contourEast(ground, z, y, from = -214) {
  let prev = ground(from, z);
  if (prev >= y) return null;   // already above: the wall's own top or its ends
  for (let x = from + 0.5; x < 60; x += 0.5) {
    const h = ground(x, z);
    if (h >= y) return x - 0.5 + 0.5 * (y - prev) / Math.max(1e-6, h - prev);
    prev = h;
  }
  return null;
}

/**
 * The steps as data: for each line, per column, its face's foot x, its height and the x where its ledge meets the slope
 * (pure; Node reads it).
 */
export function ledgeColumns(ground = heightAt) {
  const out = [];
  for (const L of LEDGES) {
    const cols = [];
    for (let z = LEDGE_Z[0]; z <= LEDGE_Z[1] + 1e-6; z += LEDGE_STEP) {
      const xf = contourEast(ground, z, L.h);
      if (xf == null) { cols.push(null); continue; }
      // stretches and gaps along the line, 15-60 m
      const env = smooth(0.26, 0.5, vnoise(z / 26, 0.5, L.seed)) * (0.6 + 0.4 * vnoise(z / 8, 1.5, L.seed + 1));
      let tall = L.tall * env;
      const xt0 = contourEast(ground, z, L.h + tall, xf) ?? xf + tall;
      // clear of every trail (the face's foot, its top and the ledge's back)
      const clear = Math.min(trailDist(xf, z), trailDist(xt0, z), trailDist((xf + xt0) / 2, z));
      tall *= smooth(LEDGE_CLEAR, LEDGE_CLEAR + 6, clear);
      const xt = tall > 0.05 ? (contourEast(ground, z, L.h + tall, xf) ?? xf + tall) : xf;
      cols.push({ z, xf, xt, tall });
    }
    out.push({ ...L, cols });
  }
  return out;
}

/**
 * @param {object} ctx  the game's context (terrain.getHeight)
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function buildLedges(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  const lines = ledgeColumns(ground);
  const byLayer = new Map();   // scan layer -> { P, C, I }
  const FACE = 6, CAP = 3, R = FACE + CAP;
  let faces = 0;
  for (const L of lines) {
    const layer = BAND_LAYER[L.band], base = lin(BAND_HEX[L.band]);
    let acc = byLayer.get(layer);
    if (!acc) byLayer.set(layer, (acc = { P: [], C: [], I: [] }));
    // runs of columns with a face
    let run = [];
    const flush = () => {
      if (run.length >= 3) {
        const b0 = acc.P.length / 3;
        run.forEach((c, i) => {
          const endK = Math.min(1, i / 3, (run.length - 1 - i) / 3);
          const tall = c.tall * (0.35 + 0.65 * endK);
          const tone = 0.8 + 0.4 * vnoise(c.z / 9, L.h, 41);
          for (let r = 0; r < R; r++) {
            let x, y, col;
            if (r < FACE) {
              // the face: from 1.2 m under the ground at its foot up to its top, leaning back, rough
              const v = r / (FACE - 1);
              y = L.h - 1.2 + (tall + 1.2) * v;
              const rough = (vnoise(c.z * 0.45, y * 0.6, L.seed + 7) - 0.5) * 0.9 + (vnoise(c.z * 1.7, y * 1.9, L.seed + 9) - 0.5) * 0.3;
              x = c.xf + Math.max(0, y - L.h) * BATTER + rough;
              // darker at the foot (in the slope's shade) and in thin beds across the face
              const bed = 0.85 + 0.15 * Math.sin(y * 3.1 + vnoise(c.z * 0.2, 0, 5) * 4);
              col = base.map((ch) => ch * tone * bed * (0.75 + 0.25 * v));
            } else {
              // the ledge on top: from the face's top back to where it meets the slope, dusty, sinking 0.6 m into it
              const v = (r - FACE + 1) / CAP;
              const x0 = c.xf + tall * BATTER, x1 = Math.max(x0 + 0.4, c.xt + 0.3);
              x = x0 + (x1 - x0) * v;
              y = Math.max(L.h + tall - 0.6 * v, ground(x, c.z) - 0.6);
              col = base.map((ch, k) => (ch * tone * (1 - 0.6 * v) + DUST[k] * 0.6 * v));
            }
            acc.P.push(x, y, c.z); acc.C.push(...col.map((v) => Math.min(1, v)));
          }
        });
        for (let i = 0; i + 1 < run.length; i++) for (let r = 0; r + 1 < R; r++) {
          const a = b0 + i * R + r, b = a + R;
          // wound so the face's front looks west, down the slope (at 2cdd9456 it looked east: from F82 only its back
          // showed, as thin black slivers)
          acc.I.push(a, b, a + 1, a + 1, b, b + 1);
        }
        faces++;
      }
      run = [];
    };
    for (const c of L.cols) { if (c && c.tall > 0.4) run.push(c); else flush(); }
    flush();
  }
  const group = new THREE.Group(); group.name = 'flank-ledges';
  const meshes = [], materials = [];
  let bytes = 0, triangles = 0;
  for (const [layer, acc] of byLayer) {
    if (!acc.I.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(acc.P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(acc.C, 3));
    g.setIndex(acc.I);
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = strataMaterial(tex, layer, { capDark: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = `flank-ledges-${layer}`; mesh.castShadow = false; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh); materials.push(m);
    bytes += acc.P.length * 4 * 3 + acc.I.length * 4;   // position, normal, colour; index
    triangles += acc.I.length / 3;
  }
  return { group, meshes, materials, stats: { lines: lines.length, stretches: faces, triangles, bytes },
    dispose() { group.removeFromParent(); for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } } };
}
