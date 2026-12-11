/**
 * CALIMA — one skin colour over the whole sheet (people; M4 wave 22, "other characters should get Brea's level of detail").
 *
 * Filmed at c8e24242 beside Brea at the same lenses (F20-face / F20-breaface, F77-face / F77-breaface, the profiles and the
 * hands), the plainest thing left between the people's skin and hers was its colour: Elder Tavo's face a patchwork of an
 * olive-yellow forehead, brow and eye sockets beside orange cheeks and nose, and the backs of his hands olive; Guild Matron
 * Ansel's the same olive in the middle of a yellow-tan face. Brea's skin is one warm brown that changes gently from place to
 * place, with freckles over it. The patches are the source characters' own low-frequency colour: the kit keeps the source's
 * colour field (paintSkinAtlas toneMaps, T.br/T.bg/T.bb) under every layer, and moves it as a whole to the person's tone at
 * the mid-cheek, so whatever hue the source had away from the cheek comes through.
 *
 * This layer takes that field to one hue, the person's tone, keeping its lightness (the source's light and dark stay: the
 * sockets darker, the nose lighter): a gain per channel, read from the field alone, so it commutes with every layer that
 * multiplies (the zones, the mottle, the folds and the form shading keep their own warm-cool changes over it). Where a layer
 * has painted a colour of its own that is not skin (grey hair and brows, painted strands) the texel is far less saturated
 * than the field under it, and the layer leaves it alone, so grey stays grey and does not go pink.
 *
 * Paint only: no triangle, no texture size, no draw. Deterministic.
 */
import { smooth } from '../lib/human/face.mjs';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (r, g, b) => 0.3 * r + 0.55 * g + 0.15 * b;
const sat = (r, g, b) => { const mx = Math.max(r, g, b); return mx > 1 ? (mx - Math.min(r, g, b)) / mx : 0; };

/**
 * @param {object} o
 * @param {string} o.tone   the person's tone (#rrggbb): the hue the field is taken to (its lightness is the field's own)
 * @param {number} [o.k]    how far (0..1)
 * @param {number[]} [o.guard]  the share of the field's saturation under which a texel is left alone (a ramp)
 * @param {number[]} [o.clampG] the gains' bounds
 */
export function oneSkin({ tone, k = 0.8, guard = [0.35, 0.7], clampG = [0.72, 1.35] } = {}) {
  const R = hex(tone), lr = lum(...R), Rh = R.map((v) => v / lr);
  const cg = (g) => Math.min(clampG[1], Math.max(clampG[0], g));
  const layer = (T) => {
    const br = T.br, bg = T.bg, bb = T.bb;
    if (!(br > 1 && bg > 1 && bb > 1)) return;
    const lb = lum(br, bg, bb);
    const sb = sat(br, bg, bb), sc = sat(T.r, T.g, T.b);
    const w = k * smooth(guard[0], guard[1], sc / Math.max(0.04, sb));
    if (w <= 0) return;
    T.r *= 1 + (cg(Rh[0] * lb / br) - 1) * w;
    T.g *= 1 + (cg(Rh[1] * lb / bg) - 1) * w;
    T.b *= 1 + (cg(Rh[2] * lb / bb) - 1) * w;
  };
  return layer;
}
