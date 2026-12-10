/**
 * CALIMA — straight hair combed back, for strand cards on the people's shared hair + wrap atlas (people; M4 wave 19:
 * "other characters should get Brea's level of detail"). Guild Matron Ansel's grey hair at her temples and nape was paint
 * only, with a hard edge at the nape; Elder Tavo's beard is strand cards on the Fogcatchers' own atlas. Ansel's hair draw is
 * the shared atlas (public/models/npc/atlas-hair.glb, 512²), which held no straight hair: its spare rect (WRAP_ATLAS.spare,
 * 128 x 80 px, unused and cut away by its alpha) now holds eight cells of fine straight strands, the root at the rect's
 * bottom edge, the tips at its top, some strands darker (an old woman's grey keeps a few of its dark hairs). Same atlas size,
 * so no texture memory is added. The NPC cast's build paints it (tools/build/recipes/npc/lib/atlas.mjs buildHairAtlas).
 *
 * Node only, deterministic (seeded).
 */
import { WRAP_ATLAS } from '../../../lib/human/wrap.mjs';
import { paintStrandFringe } from '../../../lib/human/strands.mjs';

/** The cells: the spare rect, eight across (16 x 80 px each, one clump of hair a cell). */
export const COMBED = Object.freeze({ W: WRAP_ATLAS.W, rect: WRAP_ATLAS.spare.rect, cells: 8 });

/** How much of the painter's lean across a hair the cells keep (the Fogcatchers' sheet keeps 0.25: a hair lit square on
 *  read as a bright streak over the mass under it). */
const NORMAL_K = 0.25;

/** Paint the cells into the atlas buffers (the kit's: base RGBA, normal RGB, ORM RGB, W x W). */
export function paintCombedHair(buf, { W = COMBED.W } = {}) {
  const [x0, y0, w, h] = COMBED.rect;
  // a lock of fine hairs a cell, close (two texels a hair, so a card seen from a metre, on the next mip, keeps its hairs over
  // the alpha cut), gathered into a few smaller locks, ragged at both ends so no card shows a straight root or tip line
  paintStrandFringe(buf, {
    rect: COMBED.rect, W, seed: 53, cells: COMBED.cells, strands: 18, tip: [0.0, 0.2], gather: 0.12, gatherPow: 1.2, stagger: 0.5,
    rootRag: 0.35, wave: [0.5, 70], width: [1.7, 2.5], flyaways: 3, rough: 0.8, spread: 0.2, rootBand: 0, rootShade: 0.86,
    cellFill: 0.94, subLocks: 3, pepper: 0.2, pepperValue: 0.6,
  });
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const o = (y * W + x) * 3;
    const nx = (buf.normal[o] / 255 - 0.5) * 2 * NORMAL_K, ny = (buf.normal[o + 1] / 255 - 0.5) * 2 * NORMAL_K, nz = Math.max(0.05, (buf.normal[o + 2] / 255 - 0.5) * 2);
    const l = Math.hypot(nx, ny, nz);
    buf.normal[o] = Math.round((nx / l * 0.5 + 0.5) * 255); buf.normal[o + 1] = Math.round((ny / l * 0.5 + 0.5) * 255); buf.normal[o + 2] = Math.round((nz / l * 0.5 + 0.5) * 255);
  }
  return { rect: COMBED.rect, cells: COMBED.cells };
}
