/**
 * CALIMA — Guild Matron Ansel to Brea's level of detail (people; M4 wave 18: "other characters should get Brea's level of
 * detail"). Ansel is the person a New Game sees most after Brea herself: she gives the first quest, rakes the third pan
 * with her, is told about the Gauge and is where the quest ends. Elder Tavo (../../fogcatchers/lib/tavo.mjs) is the
 * example; this is the same kind of work on her face, hair and hands, an original design of her own:
 *
 *   WHO: a woman of sixty-three who has run the Pan Houses' guild for twenty years and raked salt for twenty before that.
 *   A broad, settled face; the sun's years round the eyes (she squints into pan glare), soft folds from the nose to the
 *   mouth, fine lines over the upper lip, sun spots on the cheekbones and temples. Grey hair, straight, combed back hard
 *   under the guild's salt-white wrap. Dark brows gone salt-and-pepper. A salt worker's hands: dry, the knuckles a little
 *   thick, short clean nails, the backs sun-browned and spotted.
 *
 * She keeps everything else of the archetype (npc/lib/archetypes.mjs 'guild-matron', her dress npc/lib/matron.mjs): her
 * face's shape (so the M1.5c landmark measure, which takes her to Brea as its yardstick, does not move), her dress, her
 * clips. What is added is paint on her own skin sheet (no triangle, no texture size, no draw), so her near tier, her
 * texture memory and Saltrow's frame cost stay where they were.
 *
 * Deterministic: no clocks, no Math.random. Bind space: the UBC female pack's (raw metres, +Z front, +X her left).
 */
import { ARCHETYPES } from '../../../npc/lib/archetypes.mjs';
import { noise3, smooth } from '../../../lib/human/face.mjs';
import { colourZones } from '../../../lib/human/skin.mjs';
import { cells3, clamp, mix } from '../../../npc/lib/paint-kit.mjs';
import { handPose } from '../../fogcatchers/lib/tavo-hands.mjs';
import { knottedKnuckles } from '../../fogcatchers/lib/tavo.mjs';
import { strandCard, strandTint } from '../../../lib/human/strands.mjs';
import { rigid } from '../../../npc/lib/pieces.mjs';
import { join as joinGeo, emptyGeo } from '../../../npc/lib/geo.mjs';
import { COMBED } from './combed.mjs';
import { oneSkin } from '../../one-skin.mjs';

/** The skeleton's joints in the bind frame, kept by her body hook (it runs before the paint) for her hands' lines. */
const BIND = { joints: null, dy: 0 };
/** Her painted hair's cover (templeHair), kept by the face paint (it runs before the hair draw) for her strand cards. */
const HAIR = { cover: null, ey: 0, ez: 0 };
const log = (m) => { if (process.env.R5_NPC_LOG) console.error(m); };

/**
 * Her hands in her fold-armed idle (wave 18 judge at 1b98a071, F20-front: "her hands lie flat as paddles on her forearms
 * instead of holding them"). The clip lays each hand on the other arm's sleeve with straight fingers, half sunk into the cloth.
 * Each finger now curls round the sleeve, its pads on it: the curls fitted in Node on her posed GLB in that clip (the people's
 * clip pack; each finger's middle and end bones and its tip against the other arm's skin and sleeve, by the nearest vertex and
 * its normal), at quarter and three-quarter clip time: her right hand on her left upper arm, every pad 1-4 mm off the cloth,
 * nothing more than 1.5 mm into it. Her left hand is tucked under her right arm, its palm already in the sleeve: a softer curl.
 * The thumbs stay as the clip has them (under the arm). Hinge turns about the hand's knuckle line (tavo-hands.mjs handPose);
 * degrees [knuckle, middle joint, end joint]; `spread` closes the gaps between the fingers a little.
 */
export const FOLD_R = { fingers: { index: [40, 35, 23], middle: [30, 40, 26], ring: [0, 65, 42], pinky: [0, 60, 39] }, spread: { index: 3, ring: -2, pinky: -4 } };
export const FOLD_L = { fingers: { index: [15, 25, 16], middle: [0, 50, 32], ring: [0, 45, 29], pinky: [10, 30, 20] } };

/**
 * (M4 w19: "other characters should get Brea's level of detail"; filmed at 0f8a7252, F20-hands, her hands were blocky: square
 * fingertips, no knuckles, one flat value.) Her hands in the mesh, Elder Tavo's method (../../fogcatchers/lib/tavo.mjs
 * knottedKnuckles) at her size and age: each finger's joints a little thick (a salt raker's, not his knotted net-maker's: about
 * 0.6 of his swell), the hand's flesh drawn in 6 % (his 10), each finger's end rounded in its own frame and its back relaxed so
 * the box corners go, the pads kept where they are (her fold-armed fingers rest on them). Her hand is 0.81 of his long, so
 * the knuckles' reach is 0.82 of his; the hand's start is read from her own wrist and index knuckle (his: 0.74 is his index
 * knuckle less 80 mm, 0.66 his wrist less 30 mm).
 */
export const HANDS = { amp: [1.5, 1.4, 0.9, 1.2, 0.8], slim: 0.06, rK: 0.82 };
/** Her body hook: her hands' shape (HANDS); keeps the joints for the hand paint, and writes her fold-armed hands from her own bind. */
function keepJoints() {
  return (prim, o) => {
    const { joints, dy } = o;
    const xOf = (n) => Math.abs(joints.find((q) => q.getName() === n).getWorldMatrix()[12]);
    knottedKnuckles({ ...HANDS, xKnuckle: xOf('index_01_r') - 0.08, xSlim: xOf('hand_r') - 0.03, keep: false })(prim, o);
    log(`  ansel hand shape: knuckle vertices moved ${knottedKnuckles.moved}, fingertip vertices rounded ${knottedKnuckles.tips}, slimmed ${knottedKnuckles.slim}`);
    BIND.joints = joints; BIND.dy = dy;
    // (src/world/npc/people/person.js handBy: written over that clip only, eased with its cross-fade)
    ANSEL.clips.handsBy = { Idle_FoldArms_Loop: { ...handPose(joints, 'r', FOLD_R), ...handPose(joints, 'l', FOLD_L) } };
  };
}

/* ================================================================== her face */

/**
 * The years as folds in her skin (Tavo's method, M4 w15: a crease is a soft shade with no hard core and the skin just above
 * it catches a faint lighter band, so it reads as skin folding and not as a line drawn on it), her sun spots, her brows'
 * grey, and the hair at her temples and nape as straight grey hair combed back under the wrap (the kit paints the hair
 * under a wrap's hem as tight coils, made for dark curly hair: on grey it read as pink-white noise in profile).
 */
export function matronFace({ tone, age }) {
  return ({ L, eyes, kitHair = null }) => {
    const ey = (eyes[0][1] + eyes[1][1]) / 2, ez = (eyes[0][2] + eyes[1][2]) / 2;
    const tip = L.noseTip, lip = L.upperLip, browY = L.brow[1];
    log(`  ansel face: eyes y ${ey.toFixed(4)} z ${ez.toFixed(4)}; nose tip ${tip.map((v) => v.toFixed(4)).join(' ')}; upper lip ${lip.map((v) => v.toFixed(4)).join(' ')}; brow y ${browY.toFixed(4)}`);
    const lines = [];
    // `lift`: the faint lighter band of skin above the fold (off for the long folds down the cheek: wave 18's judge, in profile
    // at 1b98a071 the nose-to-mouth and the marionette folds read as two pale scars; a fold is darker than her skin, never lighter)
    const add = (pts, w, depth, dark, broken = 0, lift = 1) => { for (let i = 0; i + 1 < pts.length; i++) lines.push({ a: pts[i], b: pts[i + 1], w, depth, dark, broken, lift }); };
    // three soft lines across the forehead, broken, the lowest the strongest
    for (let i = 0; i < 3; i++) {
      const y = browY + 0.019 + i * 0.0105, wv = (i % 2 ? 1 : -1) * 0.0012;
      // (after film at d942eac3: across the whole forehead to the temples they read as drawn lines; within 42 mm of the middle)
      add([[-0.042, y - 0.004], [-0.026, y + wv], [-0.008, y - 0.0008], [0.012, y + 0.001 - wv], [0.028, y - wv], [0.042, y - 0.003]], 0.0022 - i * 0.0002, 0.0007, 0.18 - i * 0.03, 0.5);
    }
    for (const sx of [1, -1]) {
      // the frown: two short upright folds between the brows (she squints into pan glare)
      // (wave 18 judge at 1b98a071: they read as two dark marks at the middle of her hairline. The brow landmark is the brow
      //  ridge, 10 mm over her painted brows, and her forehead under the wrap is short: they ran up to the hem. Now between the
      //  brows' inner ends, 13 mm long, fainter)
      add([[sx * 0.0052, browY - 0.017], [sx * 0.0066, browY - 0.01], [sx * 0.0086, browY - 0.005]], 0.002, 0.0003, 0.12, 0.45, 0);
      const e = eyes[sx > 0 ? 0 : 1];
      // the lid's fold, where the skin above settles over the lid
      add([[e[0] - sx * 0.016, e[1] + 0.0065], [e[0] - sx * 0.005, e[1] + 0.0102], [e[0] + sx * 0.009, e[1] + 0.0098], [e[0] + sx * 0.02, e[1] + 0.004]], 0.0017, 0.0007, 0.3);
      // under the eye: the lid's lower fold, then the soft bag's edge
      add([[e[0] - sx * 0.013, e[1] - 0.0115], [e[0] + sx * 0.002, e[1] - 0.0148], [e[0] + sx * 0.017, e[1] - 0.0112]], 0.0014, 0.0006, 0.2, 0.3);
      add([[e[0] - sx * 0.008, e[1] - 0.02], [e[0] + sx * 0.007, e[1] - 0.0228], [e[0] + sx * 0.021, e[1] - 0.0178]], 0.0018, 0.0006, 0.16, 0.4);
      // crow's feet: soft folds fanning from the eye's outer corner
      // (after film at d942eac3: in profile the fan ran halfway to the ear as parallel scratches: shorter, 9-15 mm, fainter;
      //  at e4c36011, over the kit's own two fans, still a dense patch in profile: 0.07)
      // (M4 w20 fix round, the judge at cf3e8ebb, F20-face: "her crow's feet read as scratches". Nine lines a side, the kit's
      //  four (1 mm wide, at most 0.18 dark) and these five (1.7 mm), each a thin dark cut in the low sun. Now the kit's are
      //  taken off again (undoKitCrows) and three wide shallow folds take their place, as Elder Tavo's under-eye bags were
      //  made at 6489cb35: 3.4 mm wide, 0.1 mm deep, faint, broken, the skin rolled over each a little lighter)
      for (const [dyf, ln] of [[0.011, 0.75], [0.001, 1], [-0.01, 0.7]]) add([[e[0] + sx * 0.022, e[1] + dyf * 0.15], [e[0] + sx * 0.028, e[1] + dyf * 0.55], [e[0] + sx * mix(0.03, 0.037, ln), e[1] + dyf * mix(0.6, 0.95, ln)]], 0.0034, 0.0001, 0.07, 0.35);
      // the fold from the nose's wing to past the mouth's corner: the cheek settling
      // (wave 18 judge at 1b98a071, F20-profile: this fold and the marionette fold read as two pale scars down her cheek. The
      //  groove cut into the height (1.3 mm) caught the low sun on its far wall as a bright thin line: shallow now, no lighter
      //  band, and a shade darker, so the fold is a soft shadow)
      // (M4 w21 fix round, the judge at a52d9574: the dark line from her mouth's corner to her jaw. Past the corner this fold, at
      //  its full 0.3, ran on 11 mm into the marionette fold under it: from there it is half as dark and fades into it)
      // (M4 w23: filmed at 9603462b and f7b962ee (F20-face), on her left cheek, turned from the lens, this fold ran on with
      //  the kit's into one dark band from beside the nose to the jaw that read as a smear: on the sheet the line was about
      //  35 % under the cheek beside it (the kit's fold, the source's own and this one, and the occlusion this one adds). The
      //  cheek probe (cheek-probe-page.mjs) found it in the paint: with the albedo one flat colour only the soft fold of
      //  the mesh's own shape was left, and that reads as her age. The kit's fold is taken off (undoKitMouth) and this one
      //  is half as dark and a little wider, so the paint only deepens the shape's own shade)
      add([[sx * 0.019, tip[1] - 0.002], [sx * 0.028, tip[1] - 0.019], [sx * 0.034, lip[1] - 0.008]], 0.0055, 0.00025, 0.15, 0, 0);
      add([[sx * 0.034, lip[1] - 0.008], [sx * 0.036, lip[1] - 0.019]], 0.0055, 0.00015, 0.07, 0, 0);
      // the marionette fold, short, under the mouth's corner (judge: the jowl lines read a bit like dirt: fainter)
      // (M4 w21 fix round, the judge at a52d9574, F20-face: "a dark smudge line from her right mouth corner to the jaw; it
      //  reads like dirt". Three folds stacked there: this one, the kit's marionette fold and its jowl line (undoKitMouth). This
      //  one wider and fainter, 4.4 mm and 0.06 (was 3.2 mm and 0.11), so it is a soft fall of the skin)
      // (M4 w23: 0.03, was 0.06: the foot of the smear, above)
      add([[sx * 0.027, lip[1] - 0.016], [sx * 0.029, lip[1] - 0.026], [sx * 0.032, lip[1] - 0.036]], 0.0044, 0.00012, 0.03, 0.25, 0);
      // a long soft fall down the cheek under the cheekbone
      // (M4 w23: half as dark, 0.04: with the cheek turned from the lens it ran into the smear beside the nose's fold)
      add([[sx * 0.05, ey - 0.03], [sx * 0.053, ey - 0.046], [sx * 0.054, lip[1] - 0.004]], 0.0034, 0.0001, 0.04, 0.5, 0);
    }
    // fine upright lines over the upper lip (sun and wind), short, uneven, broken
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.0042 + 0.0008 * Math.sin(i * 2.3);
      if (Math.abs(x) < 0.003) continue;
      const len = 0.004 + 0.003 * (0.5 + 0.5 * Math.sin(i * 1.7));
      add([[x, lip[1] + 0.0015], [x + 0.0006 * Math.sign(x), lip[1] + 0.0015 + len]], 0.0009, 0.00018, 0.14, 0.35);
    }
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const s of lines) for (const p of [s.a, s.b]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const zFront = ez - 0.06;
    const folds = (T) => {
      if (T.Z < zFront || T.nz < 0.05 || T.X < x0 - 0.006 || T.X > x1 + 0.006 || T.Y < y0 - 0.006 || T.Y > y1 + 0.006) return;
      let best = 0, dk = 0, dp = 0, lift = 0;
      for (const s of lines) {
        const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], px = T.X - s.a[0], py = T.Y - s.a[1];
        const t = clamp((px * ax + py * ay) / (ax * ax + ay * ay));
        const ox = px - ax * t, oy = py - ay * t, d = Math.hypot(ox, oy);
        if (d > s.w * 3) continue;
        const brk = s.broken ? 1 - s.broken * smooth(0.55, 0.75, noise3(T.X * 90, T.Y * 90, 6.3)) : 1;
        if (oy > 0 && s.lift) lift = Math.max(lift, brk * smooth(s.w * 0.5, s.w * 1.1, d) * (1 - smooth(s.w * 1.4, s.w * 2.6, d)) * Math.min(1, s.dark * 3));
        let k = 1 - smooth(0, s.w * 1.15, d);
        k = k * k * (3 - 2 * k) * brk;
        if (k > best) { best = k; dk = s.dark * 0.55; dp = s.depth; }
      }
      if (lift > 0) { const g = 1 + 0.06 * lift * (1 - best); T.r *= g; T.g *= g; T.b *= g; T.h += 0.00018 * lift; }
      if (best <= 0) return;
      const f = 1 - best * dk;
      T.r *= f; T.g *= f; T.b *= f; T.h -= best * dp; T.ao *= 1 - best * dk * 0.6;
    };
    // fine crepe under the eyes and over the cheeks: the skin's own grain, not lines
    const crepe = (T) => {
      if (T.Y < lip[1] - 0.03 || T.Y > browY + 0.06 || Math.abs(T.X) > 0.08 || T.Z < zFront) return;
      const n = noise3(T.X * 900, T.Y * 1500, T.Z * 900), m = noise3(T.X * 60, T.Y * 60, T.Z * 60 + 2);
      T.h += (n - 0.5) * 0.00016 * (0.5 + m);
      T.rough = mix(T.rough, 0.66, 0.25);
    };
    // the sun's marks: small soft brown spots on the cheekbones, the temples and the forehead, a few freckles on the nose;
    // the nose's tip and the cheeks' tops a little redder from the glare
    const spots = (T) => {
      if (T.Z < ez - 0.05 || T.nz < 0.1 || T.Y < tip[1] - 0.012 || T.Y > browY + 0.055 || Math.abs(T.X) > 0.075) return;
      const zone = Math.max(
        (1 - smooth(0.012, 0.03, Math.hypot(Math.abs(T.X) - 0.045, T.Y - (ey - 0.022)))),
        (1 - smooth(0.01, 0.026, Math.hypot(Math.abs(T.X) - 0.058, T.Y - (ey + 0.022)))),
        0.6 * (1 - smooth(0.012, 0.03, Math.hypot(T.X, T.Y - (browY + 0.03)))),
        0.7 * (1 - smooth(0.006, 0.016, Math.hypot(T.X, T.Y - (tip[1] + 0.016)))),
      );
      if (zone <= 0) return;
      for (const [cell, seed, rMin, rMax, keep, a] of [[0.009, 81, 0.0007, 0.0013, 0.22, 0.2], [0.016, 83, 0.0012, 0.0024, 0.12, 0.17]]) {
        const c = cells3(T.X, T.Y, T.Z, cell, seed);
        if (c.id >= keep) continue;
        const r = mix(rMin, rMax, c.id / keep);
        const k = (1 - smooth(r * 0.35, r, c.d)) * zone * a * (0.7 + 0.3 * noise3(T.X * 500, T.Y * 500, 2.1));
        T.r *= 1 - 0.5 * k; T.g *= 1 - 0.62 * k; T.b *= 1 - 0.72 * k;
      }
    };
    const weather = colourZones([
      { at: [0, tip[1] + 0.003, tip[2] - 0.004], s: [0.013, 0.014, 0.02], gain: [1.06, 0.95, 0.92] },
      { at: [L.cheekL[0], L.cheekL[1] + 0.008, L.cheekL[2]], s: [0.019, 0.014, 0.022], gain: [1.05, 0.96, 0.94] },
      { at: [L.cheekR[0], L.cheekR[1] + 0.008, L.cheekR[2]], s: [0.019, 0.014, 0.022], gain: [1.05, 0.96, 0.94] },
    ]);
    // her brows: the kit paints dark strokes over a soft mass (spec.brow); here a third of the hairs go grey and the mass
    // takes a little of her skin's warmth, so the brow is dark hair gone salt-and-pepper, not a drawn line
    const brows = (T) => {
      if (T.Z < zFront || T.nz < 0.05 || T.Y < browY - 0.02 || T.Y > browY + 0.025 || Math.abs(T.X) > 0.065 || Math.abs(T.X) < 0.004) return;
      // a brow hair is a texel the kit's strokes made darker than her own skin under it (wave 18 fix round: "darker than 120" took
      // her whole forehead up to the hem at her skin's tone, and the grey hairs went over it as a pale stipple)
      const dark = smooth(0.14, 0.32, 1 - (T.r + T.g + T.b) / Math.max(1, T.br + T.bg + T.bb));
      if (dark <= 0.05) return;
      const near = 1 - smooth(0.006, 0.014, Math.abs(T.Y - browY - 0.002));
      if (near <= 0) return;
      const hairN = noise3(T.X * 2400, T.Y * 600, 9.1);
      const grey = smooth(0.58, 0.68, hairN) * near * dark;
      if (grey > 0) { T.r = mix(T.r, 126, 0.75 * grey); T.g = mix(T.g, 121, 0.75 * grey); T.b = mix(T.b, 116, 0.75 * grey); }
    };
    // the hair at her temples, round her ears and at the nape, under the wrap's hem: straight grey hair combed back
    const tc = hexRGB(tone);
    const temple = templeHair({ ey, ez, tone: tc, kitHair });
    // (M4 w21, "other characters should get Brea's level of detail"; filmed at 0ef96bf0, F20-face beside Brea's face at
    //  F77-breaface: her skin one flat yellow-orange with a waxy shine, and her lips a flat shiny orange band, where Brea's skin
    //  changes from warm to cool and her lips have shape.) Elder Tavo's method (M4 w20, lib/tavo.mjs oldFace): her skin cooler
    //  where it is thin or shaded (under the eyes, the temples, round the mouth and on the jaw's sides), a little yellower on
    //  the forehead, with a slow warm-cool mottle over it; her nose and cheeks keep `weather`'s warmth
    const mouthY = lip[1] - 0.012;
    const zs = [{ at: [0, browY + 0.03, ez + 0.012], s: [0.04, 0.016, 0.036], gain: [1.03, 1.01, 0.95] }];
    for (const sx of [1, -1]) {
      const e = eyes[sx > 0 ? 0 : 1];
      zs.push({ at: [e[0] + sx * 0.003, e[1] - 0.018, e[2] + 0.004], s: [0.015, 0.0065, 0.015], gain: [0.95, 0.96, 1.03] });
      zs.push({ at: [sx * 0.06, ey + 0.011, ez - 0.033], s: [0.011, 0.016, 0.019], gain: [0.95, 0.97, 1.03] });
      // (M4 w21 fix round: round the mouth's corners and on the jaw the cool took red off and left green, an olive-grey that
      //  read as dirt in the fold under the corner: a dusky cool, a little green and red off, blue kept)
      // (M4 w23 fix round: half as strong, 0.985 / 0.982 / 0.998: at 29c1886f a dirty-looking shade sat at her mouth's corners)
      zs.push({ at: [sx * 0.028, mouthY + 0.004, lip[2] - 0.011], s: [0.011, 0.011, 0.014], gain: [0.985, 0.982, 0.998] });
      // (M4 w23: a third as strong, 0.992 / 0.99 / 1.002; it lay at the foot of the cheek's smear, below)
      zs.push({ at: [sx * 0.05, mouthY - 0.012, ez - 0.045], s: [0.014, 0.014, 0.02], gain: [0.992, 0.99, 1.002] });
    }
    const coolWarm = colourZones(zs);
    const mottle = (T) => {
      if (T.Y < mouthY - 0.055 || T.Y > browY + 0.06 || Math.abs(T.X) > 0.09 || T.Z < zFront) return;
      const w = 0.7 * (noise3(T.X * 55, T.Y * 55, T.Z * 55 + 5.3) - 0.5) + 0.3 * (noise3(T.X * 170, T.Y * 170, T.Z * 170 + 2.1) - 0.5);
      T.r *= 1 + 0.07 * w; T.g *= 1 + 0.012 * w; T.b *= 1 - 0.06 * w;
      // the waxy shine: a face this age is drier, a little rougher over the cheeks and forehead (the nose keeps its own)
      T.rough = mix(T.rough, 0.7, 0.3 * smooth(0.012, 0.03, Math.hypot(T.X, T.Y - tip[1])));
    };
    // her lips (the source's own lip colour marks where they are, as the kit's lipTone reads it): a dusky rose, the upper lip
    // a shade darker, the lower lip's full middle lit with a soft sheen and rolled forward a little in the height, its lower
    // edge turning under; the mouth's line a soft dark seam fading at the corners; fine upright lines
    const lipC = [0, lip[1] - 0.011, lip[2] - 0.006];
    const lips = (T) => {
      const dx = T.X / 0.032, dy = (T.Y - lipC[1]) / 0.02, dz = (T.Z - lipC[2]) / 0.028, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1.6 || T.nz < -0.2) return;
      const red = T.sr ? (T.sr - T.sg) / T.sr : 0;
      const m = (1 - smooth(0.7, 1.35, d2)) * smooth(0.2, 0.32, red);
      const below = lipC[1] - T.Y, ax = Math.abs(T.X);
      const seam = (1 - smooth(0.0002, 0.0013, Math.abs(below - 0.0006 * (1 - smooth(0, 0.02, ax))))) * (1 - smooth(0.015, 0.024, ax)) * smooth(0.02, 0.2, m);
      if (m <= 0 && seam <= 0) return;
      const ly = clamp(below / 0.009);
      const lower = smooth(-0.0004, 0.0012, below);
      const l = (T.r + T.g + T.b) / 3;
      const tgt = [l * 1.24, l * 0.85, l * 0.85];
      let v;
      // (M4 w23 fix round: the lower lip's edge turning under 0.9, was 0.82: it began the dark shade under her lip)
      if (lower > 0) v = mix(1, mix(0.86, 1.1, smooth(0.06, 0.42, ly)) * mix(1, 0.9, smooth(0.72, 1.05, ly)), lower);
      else v = mix(0.9, 1, smooth(0.008, 0.002, -below));
      const k = 0.72 * m;
      T.r = mix(T.r, tgt[0] * v, k); T.g = mix(T.g, tgt[1] * v, k); T.b = mix(T.b, tgt[2] * v, k);
      // the sheen along the lower lip's fullest part only; the rest of the lips as dry as her skin (they shone all over)
      const hl = Math.exp(-Math.pow((ly - 0.4) / 0.17, 2)) * (1 - smooth(0.011, 0.02, ax)) * lower * m;
      T.rough = mix(mix(T.rough, 0.62, 0.6 * m), 0.32, 0.85 * hl);
      T.r *= 1 + 0.05 * hl; T.g *= 1 + 0.05 * hl; T.b *= 1 + 0.06 * hl;
      T.h += 0.0003 * Math.sin(Math.PI * ly) * lower * m;
      const vl = (1 - smooth(0.05, 0.22, Math.abs(Math.sin(T.X / 0.0019 * Math.PI + 0.8 * noise3(T.X * 300, T.Y * 300, 4.6))))) * lower * m * smooth(0.15, 0.4, ly) * (1 - smooth(0.6, 0.9, ly));
      T.h -= 0.00006 * vl; T.r *= 1 - 0.05 * vl; T.g *= 1 - 0.06 * vl; T.b *= 1 - 0.06 * vl;
      if (seam > 0) { T.r *= 1 - 0.3 * seam; T.g *= 1 - 0.34 * seam; T.b *= 1 - 0.32 * seam; T.ao *= 1 - 0.3 * seam; T.h -= 0.0002 * seam; }
    };
    // (M4 w23 fix round: filmed at 29c1886f, F20-face, a dirty-looking dark shade lay under her lower lip and at her mouth's
    //  corners, after the cheek's streak was softened. Her skin there is lifted back toward the cheek beside it, as the cheek's
    //  streak was: in the hollow under the lower lip (from 3 mm to about 2.2 cm under the mouth's line, 2.6 cm either side of
    //  the middle) up to 7 % lighter and a touch warmer, its baked occlusion a third lighter; at each corner (1.1 cm round
    //  it) 5 % lighter. Soft edges all round, so no pale patch shows: a fold is never lighter than her skin)
    const underLip = (T) => {
      const below = lipC[1] - T.Y, ax = Math.abs(T.X);
      if (T.Z < zFront || below < 0.001 || below > 0.03 || ax > 0.036 || T.nz < 0.1) return;
      const band = smooth(0.003, 0.008, below) * (1 - smooth(0.016, 0.026, below)) * (1 - smooth(0.018, 0.028, ax));
      const dc = Math.hypot(ax - 0.024, (T.Y - (lipC[1] - 0.002)) * 1.2), corner = 1 - smooth(0.004, 0.011, dc);
      const k = Math.max(band, 0.7 * corner);
      if (k <= 0) return;
      T.r *= 1 + 0.075 * k; T.g *= 1 + 0.068 * k; T.b *= 1 + 0.055 * k;
      T.ao = mix(T.ao, 1, 0.33 * k);
    };
    return [undoKitCrows({ eyes, age }), undoKitMouth({ L, age }), weather, coolWarm, mottle, crepe, folds, spots, brows, temple, lips, underLip];
  };
}

/**
 * (M4 w20 fix round) Take the kit's crow's feet off her skin again (npc/lib/human.mjs ageLayers: from 40 two lines a side,
 * from 55 two more, each 0.9-1 mm wide; in the low sun they read as scratches at F20-face). The kit lays all its creases in
 * one pass, each texel taking the strongest line near it (lib/human/skin.mjs creases); out by the eye's corner only these four
 * are near, so where one of them was the strongest its shade, its cut in the height and its occlusion are divided out again
 * (the same lines, from the same eyes, the same falloff). Every other kit crease stays.
 */
function undoKitCrows({ eyes, age }) {
  if (age < 40) return () => {};
  const old = smooth(30, 70, age), o2 = smooth(55, 72, age);
  const crows = [], near = [];
  for (const sx of [1, -1]) {
    const e = eyes[sx > 0 ? 0 : 1], z = e[2] - 0.008;
    crows.push({ a: [e[0] + sx * 0.0245, e[1] + 0.002, z], b: [e[0] + sx * 0.0345, e[1] + 0.0095, z - 0.012], w: 0.001, depth: 0.00026, dark: 0.15 * old + 0.04 });
    crows.push({ a: [e[0] + sx * 0.0255, e[1] - 0.0035, z], b: [e[0] + sx * 0.0355, e[1] - 0.0095, z - 0.012], w: 0.001, depth: 0.00026, dark: 0.14 * old + 0.04 });
    if (age >= 55) {
      crows.push({ a: [e[0] + sx * 0.024, e[1] + 0.006, z], b: [e[0] + sx * 0.035, e[1] + 0.016, z - 0.012], w: 0.0009, depth: 0.00024, dark: 0.14 * o2 });
      crows.push({ a: [e[0] + sx * 0.025, e[1] - 0.008, z], b: [e[0] + sx * 0.034, e[1] - 0.017, z - 0.012], w: 0.0009, depth: 0.00024, dark: 0.13 * o2 });
      // the kit's lower lid folds end near the corner: where one of them was the stronger, the kit drew it, not a crow's foot
      for (let i = 0; i < 2; i++) near.push({ a: [e[0] + sx * 0.004, e[1] - 0.0145 - i * 0.0045, e[2] + 0.01], b: [e[0] + sx * 0.02, e[1] - 0.009 - i * 0.004, e[2] + 0.001], w: 0.0008 });
    }
    near.push({ a: [e[0], e[1] - 0.0215, e[2] + 0.011], b: [e[0] + sx * 0.019, e[1] - 0.0165, e[2] - 0.004], w: 0.0014 });
  }
  const kOf = (s, T) => {
    const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], az = s.b[2] - s.a[2];
    const px = T.X - s.a[0], py = T.Y - s.a[1], pz = T.Z - s.a[2];
    const t = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az));
    return 1 - smooth(s.w * 0.3, s.w, Math.hypot(px - ax * t, py - ay * t, pz - az * t));
  };
  let n = 0;
  return (T) => {
    if (Math.abs(T.X) < 0.04 || Math.abs(T.X) > 0.09 || T.Y < eyes[0][1] - 0.03 || T.Y > eyes[0][1] + 0.03) return;
    let best = 0, s0 = null;
    for (const s of crows) { const k = kOf(s, T); if (k > best) { best = k; s0 = s; } }
    if (best <= 0) return;
    for (const s of near) if (kOf(s, T) >= best) return;
    const f = 1 - best * s0.dark;
    T.r /= f; T.g /= f; T.b /= f; T.h += best * s0.depth; T.ao /= 1 - best * s0.dark * 0.5;
    if (++n === 1) log(`  ansel: the kit's crow's feet taken off (${crows.length} lines)`);
  };
}

/**
 * (M4 w21 fix round) The kit's folds under her mouth's corners, softened (npc/lib/human.mjs ageLayers: from 40 the marionette
 * fold, 5 mm wide and 0.16 dark at her age, from 55 the jowl's line on down to the jaw). Filmed at a52d9574 (F20-face) the two,
 * over her own marionette fold, made one dark line from her mouth's corner to her jaw that read as dirt. Where one of them was
 * the strongest of the kit's lines near (its nose-to-mouth fold and the lip's upright lines are the others), its shade, its cut
 * in the height and its occlusion are divided out again, as undoKitCrows does, and the marionette fold put back at 0.35 of its
 * strength; the jowl's line goes. Every other kit crease stays.
 */
function undoKitMouth({ L, age }) {
  if (age < 40) return () => {};
  const old = smooth(30, 70, age), o2 = smooth(55, 72, age), m = L.upperLip, t = L.noseTip;
  // (M4 w23: the marionette fold at 0.15 of the kit's, was 0.35: with her nose-to-mouth fold it drew one dark streak from
  // beside the nose past the mouth's corner toward the jaw on her turned cheek, the smear filmed at 9603462b)
  const KEEP = 0.15, NL_KEEP = 0, lines = [], near = [];
  const seg = (pts, w, depth, dark, keep, into) => { for (let i = 0; i + 1 < pts.length; i++) into.push({ a: pts[i], b: pts[i + 1], w, depth, dark, keep }); };
  for (const sx of [1, -1]) {
    // (M4 w23) the kit's nose-to-mouth fold goes too (NL_KEEP 0). Filmed at 9603462b and f7b962ee, F20-face, her left cheek
    // showed a dark streak from beside the nose past the mouth's corner toward the jaw, and the cheek probe
    // (cheek-probe-page.mjs) showed it is the paint: with the skin's albedo one flat colour only the soft fold of the mesh's
    // own shape was left. The kit's fold (0.21 dark, 5.8 mm wide) is laid in 3-D a little off her face and reaches her skin
    // only in two places, beside the nose's wing and at its foot, as two dark blots; her own fold (matronFace) is the fold
    seg([[sx * 0.0215, t[1] - 0.006, t[2] - 0.034], [sx * 0.0335, t[1] - 0.028, t[2] - 0.044], [sx * 0.0385, t[1] - 0.047, t[2] - 0.052]], 0.0046 + 0.0012 * old, 0.00034 + 0.0006 * old, 0.07 + 0.15 * old, NL_KEEP, lines);
    seg([[sx * 0.0372, m[1] - 0.02, m[2] - 0.03], [sx * 0.0392, m[1] - 0.042, m[2] - 0.036]], 0.0044 + 0.001 * old, 0.00026 + 0.0005 * old, 0.04 + 0.13 * old, KEEP, lines);
    if (age >= 55) seg([[sx * 0.035, m[1] - 0.034, m[2] - 0.034], [sx * 0.045, m[1] - 0.05, m[2] - 0.05]], 0.003, 0.0004, 0.12 * o2, 0, lines);
  }
  if (age >= 55) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.0062; seg([[x, m[1] + 0.006, m[2] - 0.002 - Math.abs(x) * 0.5], [x * 0.92, m[1] - 0.004, m[2] - 0.002 - Math.abs(x) * 0.5]], 0.0007, 0, 0, 1, near); }
  const kOf = (s, T) => {
    const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], az = s.b[2] - s.a[2];
    const px = T.X - s.a[0], py = T.Y - s.a[1], pz = T.Z - s.a[2];
    const q = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az));
    return 1 - smooth(s.w * 0.3, s.w, Math.hypot(px - ax * q, py - ay * q, pz - az * q));
  };
  let n = 0;
  return (T) => {
    // (M4 w23: from the nose's wing, 2.15 cm out and 6 mm under its tip, for the nose-to-mouth fold)
    if (Math.abs(T.X) < 0.0165 || Math.abs(T.X) > 0.056 || T.Y > t[1] - 0.001 || T.Y < m[1] - 0.06) return;
    let best = 0, s0 = null;
    for (const s of lines) { const k = kOf(s, T); if (k > best) { best = k; s0 = s; } }
    if (best <= 0) return;
    for (const s of near) if (kOf(s, T) > best) return;
    // the kit's own (strongest-line) values divided out, then the fold put back at KEEP of its strength
    const f = 1 - best * s0.dark, f2 = 1 - best * s0.dark * s0.keep;
    T.r *= f2 / f; T.g *= f2 / f; T.b *= f2 / f; T.h += best * s0.depth * (1 - s0.keep);
    T.ao *= (1 - best * s0.dark * s0.keep * 0.5) / (1 - best * s0.dark * 0.5);
    if (++n === 1) log(`  ansel: the kit's nose-to-mouth fold taken off and its folds under the mouth's corners softened (${lines.length} lines)`);
  };
}

const hexRGB = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/**
 * Elder Tavo's temple paint (M4 w7) on her head: on the sides and back of the head, above the ears, the kit's coil paint
 * goes and straight hair combed back takes its place, the scalp's darker skin between the strands, the hairline a soft
 * broken edge. Her hair is longer and pulled back hard to the bun: the strands run back and a little up, a salt-and-pepper
 * grey, with a few darker strands in it.
 */
function templeHair({ ey, ez, tone, kitHair = null }) {
  // her ear's top, from her eyes (Tavo's 1.671 against his eyes: 13 mm over them, the same on her head)
  const earTop = ey + 0.013;
  const hairlineY = (X, Z) => {
    const front = smooth(0.0, ez - 0.03, Z), back = smooth(-0.045, -0.09, Z);
    const y = mix(mix(earTop - 0.002, ey + 0.024, front), ey - 0.042, back);
    return y + 0.004 * (noise3(X * 70, Z * 70, 3.3) - 0.5);
  };
  log(`  ansel temple: ear top ${earTop.toFixed(4)}, nape ${(ey - 0.042).toFixed(4)}`);
  // (M4 w19) how much of the skin here the paint below covers with her hair (0..1; its colour aside), for her strand cards
  // (hairCards) to root in: the same tests as the paint, in the same order
  HAIR.ey = ey; HAIR.ez = ez;
  HAIR.cover = (X, Y, Z) => {
    if (Y < ey - 0.07 || Y > ey + 0.13 || Math.abs(X) > 0.11) return 0;
    const earR = Math.hypot((Y - 1.6312) / 0.037, (Z + 0.024) / 0.022);
    const earK = earR < 1.15 ? smooth(0.0015, 0.0045, Math.abs(X) - (0.0705 + 0.2 * (Z + 0.006))) * (1 - smooth(0.95, 1.15, earR)) : 0;
    let kh = kitEdge(X, Y, Z);
    if (Z < -0.034 && Math.abs(X) > 0.02) kh = Math.max(kh, smooth(-0.034, -0.042, Z) * napeK(X, Y, Z));
    kh *= 1 - earK;
    if ((Y > ey + 0.02 || (Y > ey + 0.006 && Math.abs(X) > 0.06)) && Z > ez - 0.04 && Z < ez + 0.025) {
      const hx = 0.056 - 0.3 * Math.max(0, Y - (ey + 0.03));
      const front = smooth(hx - 0.002, hx + 0.004, Math.abs(X) + 0.003 * (noise3(X * 300, Y * 300, 1.4) - 0.5)) * smooth(ey + 0.022, ey + 0.03, Y);
      return Math.max(front, kh);
    }
    if (Z > ez - 0.012) return 0;
    const w = smooth(ey - 0.07, ey - 0.04, Y) * (1 - smooth(ez - 0.034, ez - 0.018, Z)) * (Y > ey + 0.022 ? 1 : 1 - smooth(ez - 0.05, ez - 0.03, Z));
    if (w <= 0) return lowLine(X, Y, Z, kh);
    const onEar = Math.abs(X) > 0.068 && Z > -0.056 && Z < 0.01 && Y < earTop + 0.002;
    return lowLine(X, Y, Z, Math.max(ownLine(X, Y, Z, w, onEar), kh));
  };
  // the nape line behind the ear: 12 mm under her eyes just behind the ear, 46 mm under them at the back
  // (M4 w19: filmed at 0f8a7252 this edge read as one hard grey line: 11 mm soft, broken along the hair's own upward strokes)
  // (M4 w20: filmed at 031e7bc1, F20-profile, it still ended in a hard edge under the ear and at the nape: it now thins out
  //  over 25 mm, the last of it locks and single hairs, see strandEnds)
  /**
   * (M4 w20 fix round, the judge at cf3e8ebb, F20-profile: the edge under the ear "still steps like a stencil". A build-time
   *  probe of this cover over the back of her head at cf3e8ebb's successor showed why: behind the ear four covers meet (the
   *  kit's line, the nape line, her own line and the ear's box), each going from bare to full within 5-8 mm, so the edge was
   *  their outline: a tongue of hair straight down behind the ear, a step, then a ragged line across the nape.) Behind the
   *  ear, below its top, the hair now has one lower line of its own: at the ear's back a third of the way up the ear, falling
   *  smoothly to 56 mm under her eyes at the back, wandering 3 mm. From 6 mm under it to 28 mm over it the hair thins out
   *  evenly (thinOut): about one hair in ten reaches a quarter of the way up, half the hairs half way, nine in ten three
   *  quarters; nothing below it. Whatever the other covers say, the hair there is no more than this.
   */
  function lowLine(X, Y, Z, cov) {
    if (cov <= 0 || Z > -0.02 || Y > earTop + 0.004) return cov;
    const back = smooth(-0.02, -0.03, Z);
    const yL = mix(1.622, ey - 0.056, smooth(-0.05, -0.095, Z)) + 0.003 * (noise3(X * 60, Y * 20, Z * 60 + 5.5) - 0.5);
    const k = clamp((Y - (yL - 0.006)) / 0.034);
    return mix(cov, Math.min(cov, thinOut(X, Y, Z, k)), back);
  }
  function thinOut(X, Y, Z, k) {
    if (k <= 0) return 0;
    if (k >= 1) return 1;
    const arc = Math.atan2(X, Z) * 0.09, s = Y - 0.5 * Math.abs(arc);
    const reach = 0.25 * noise3(arc * 90, s * 520, 6.7) + 0.55 * noise3(arc * 220, s * 1900, 2.2) + 0.2 * noise3(arc * 30, s * 140, 4.4);
    const need = 0.84 - 0.7 * k;
    return smooth(need - 0.03, need + 0.03, reach) * mix(0.7, 1, k);
  }
  function napeK(X, Y, Z) {
    const yN = mix(ey - 0.012, ey - 0.046, smooth(-0.04, -0.08, Z)) + 0.004 * (noise3(X * 160, Y * 40, Z * 160) - 0.5) + 0.004 * (noise3(X * 900, Y * 70, Z * 900) - 0.5);
    return strandEnds(X, Y, Z, smooth(yN - 0.02, yN + 0.005, Y));
  }
  /**
   * (M4 w20) Where hair thins out at an edge, it does not fade evenly: locks and single hairs run on past the others, each
   * ending at its own place, with skin between them. `k` is how far into the hair a point is (0 bare, 1 full); what comes back
   * is the cover there: a hair or lock is there if its own reach (a value made of locks about 2 mm across, single hairs about
   * 0.5 mm across, and slow patches, all slow along the way the hair runs: back, toward the bun) is over 0.78 - 0.7 k^0.6,
   * so about two in three reach out to k 0.3, one in three to k 0.15 and one in ten to k 0.05, and the thin hairs out there
   * let a little more skin through.
   * (Filmed at cdaf450f the first form, a 5 mm band of half-pixel hairs, still read as a cut edge.)
   */
  function strandEnds(X, Y, Z, k) {
    if (k <= 0 || k >= 0.98) return k;
    const arc = Math.atan2(X, Z) * 0.09, s = Y - 0.5 * Math.abs(arc);
    // (filmed at bfcc2e7d the 2 mm locks at 0.45 of it ended in square steps under the ear: the single hairs now weigh most)
    const reach = 0.3 * noise3(arc * 90, s * 520, 6.7) + 0.5 * noise3(arc * 220, s * 1900, 2.2) + 0.2 * noise3(arc * 30, s * 140, 4.4);
    const need = 0.78 - 0.7 * Math.pow(k, 0.6);
    return smooth(need - 0.025, need + 0.025, reach) * mix(0.62, 1, k);
  }
  /**
   * (M4 w20) The kit's hairline (its sideburn, the line behind the ear and its nape point) as her hair: soft. At 031e7bc1 it
   * went from bare to full over 3 mm (the kit's 7 mm ramp, cut at 0.3-0.62), so under the ear and down the neck it was a
   * cut edge in profile. Now the kit's line is also read 9 and 18 mm higher, so her hair thins out over about 2 cm below
   * it, and the thin part is locks and single hairs of uneven length (strandEnds), not a fading grey.
   */
  /**
   * (M4 w20) Her own hairline (Tavo's method: from the ear's top down behind the ear to the nape). Filmed at 813b8c22 it was
   * still the hard edge under the ear in F20-profile: it went from bare to full over 8 mm and a noise cut at 0.5-0.7 made that
   * a line. Now it thins out over 26 mm, the last of it locks and single hairs (strandEnds).
   */
  function ownLine(X, Y, Z, w, onEar) {
    if (onEar || w <= 0) return 0;
    const y0 = hairlineY(X, Z);
    return strandEnds(X, Y, Z, smooth(y0 - 0.02, y0 + 0.006, Y) * w);
  }
  // (M4 w20 fix round, the judge at cf3e8ebb, F20-profile: under the ear the edge still stepped like a stencil. The kit's line
  //  was read at three heights, 0, 9 and 18 mm up, at 1, 0.6 and 0.3: three copies of one line, so the cover came in three
  //  flat terraces with a step between each. Now it is read every 3 mm up to 24 mm, its weight falling evenly with the
  //  height, so the cover rises in one smooth ramp)
  function kitEdge(X, Y, Z) {
    if (!kitHair) return 0;
    const k0 = kitHair(X, Y, Z);
    if (k0 >= 0.95) return 1;
    let k = k0;
    for (let d = 0.003; d <= 0.0241; d += 0.003) k = Math.max(k, (1 - d / 0.027) * kitHair(X, Y + d, Z));
    if (k < 0.03) return 0;
    return strandEnds(X, Y, Z, smooth(0.08, 0.85, k + 0.12 * (noise3(X * 600, Y * 600, Z * 600) - 0.5)));
  }
  // the strands combed back, and up behind the ear toward the bun: long along the way they are combed, fine across it
  const combed = (T) => {
    const arc = Math.atan2(T.X, T.Z) * 0.09, s = T.Y - 0.5 * Math.abs(arc);
    const st = noise3(arc * 70, s * 1700, 5.1), st2 = noise3(arc * 30, s * 600, 8.2), dk = noise3(arc * 40, s * 900, 3.4);
    return { strand: smooth(0.4, 0.68, st) * (0.6 + 0.4 * st2), dk };
  };
  return (T) => {
    if (T.Y < ey - 0.07 || T.Y > ey + 0.13 || Math.abs(T.X) > 0.11) return;
    // (wave 18 judge at 1b98a071, F20-profile: the side of her head from the temple to the ear, under the wrap, was bare skin,
    //  as if shaved: this layer painted her skin over the kit's coils and its own hair only above a line at the ear's top.)
    // Everywhere the kit put hair (its hairline: the temples down in front of the ear, over and behind the ear to the nape, and
    // the band under the wrap's hem) is her hair: grey, combed back. The edge breaks into strands, not a clipper's line.
    // (not on the ear itself: the kit's line round the ear is Brea's ear; hers stands off the side of the head, skin and rim, from
    //  where it leaves the skull: the reshaped ear's own skull line, lib/human/skin-human.mjs reshapeEars)
    //  (filmed at 55eb451f a stepped patch of bare skin behind the ear: the skull line there lies inside her head, so the test
    //  is kept to the ear's own outline, an upright ellipse round it with 4-11 mm to spare: lib/human/skin-human.mjs EAR)
    const earR = Math.hypot((T.Y - 1.6312) / 0.037, (T.Z + 0.024) / 0.022);
    const earK = earR < 1.15 ? smooth(0.0015, 0.0045, Math.abs(T.X) - (0.0705 + 0.2 * (T.Z + 0.006))) * (1 - smooth(0.95, 1.15, earR)) : 0;
    let kh = kitEdge(T.X, T.Y, T.Z);
    // (M4 w20: filmed at 6489cb35 the hard edge under the ear was where it was at 0f8a7252, whatever this layer did with its own
    //  cover: it is the kit's own hair paint, laid down before this layer with the kit's cut edge, and under her eyes' level
    //  only partly painted over (the skin wash below is full only above 40 mm under them). Wherever the kit painted hair, it
    //  is her skin first, and her own hair goes over it at her own, soft cover)
    if (kitHair) {
      const kc = kitHair(T.X, T.Y, T.Z);
      if (kc > 0.01) {
        const e = Math.min(1, kc * 1.5) * (1 - earK), n = 0.93 + 0.12 * noise3(T.X * 40, T.Y * 40, T.Z * 40 + 7);
        T.r = mix(T.r, tone[0] * n, e); T.g = mix(T.g, tone[1] * n, e); T.b = mix(T.b, tone[2] * n, e);
      }
    }
    // (filmed at 55eb451f: behind the ear the kit's line came down in steps, a bite of bare skin between them.) Behind the ear
    // her hair comes down to one soft nape line: 12 mm under her eyes just behind the ear, 46 mm under them at the back
    if (T.Z < -0.034 && Math.abs(T.X) > 0.02) kh = Math.max(kh, smooth(-0.034, -0.042, T.Z) * napeK(T.X, T.Y, T.Z));
    kh *= 1 - earK;
    if ((T.Y > ey + 0.02 || (T.Y > ey + 0.006 && Math.abs(T.X) > 0.06)) && T.Z > ez - 0.04 && T.Z < ez + 0.025) {
      const pale = Math.max(smooth(100, 125, (T.br + T.bg + T.bb) / 3), smooth(118, 150, (T.r + T.g + T.b) / 3));
      if (pale > 0) { const l = (T.r + T.g + T.b) / 3 / 104; T.r = mix(T.r, tone[0] * Math.min(1, l), pale); T.g = mix(T.g, tone[1] * Math.min(1, l), pale); T.b = mix(T.b, tone[2] * Math.min(1, l), pale); }
      // (after film at d942eac3: patches of the kit's white coil paint were left at the front of her temples, under the wrap's
      //  hem.) High on the forehead, under the hem, it is her skin, whatever the kit painted; at the temples' front corners her
      //  hair: the same combed-back grey, its edge slanting in as it goes up
      if (T.Y > ey + 0.042) {
        const k = smooth(ey + 0.042, ey + 0.05, T.Y), n = 0.95 + 0.08 * noise3(T.X * 40, T.Y * 40, 9.9);
        T.r = mix(T.r, tone[0] * n, k); T.g = mix(T.g, tone[1] * n, k); T.b = mix(T.b, tone[2] * n, k);
      }
      const hx = 0.056 - 0.3 * Math.max(0, T.Y - (ey + 0.03));
      const front = smooth(hx - 0.002, hx + 0.004, Math.abs(T.X) + 0.003 * (noise3(T.X * 300, T.Y * 300, 1.4) - 0.5)) * smooth(ey + 0.022, ey + 0.03, T.Y);
      if (front > 0 || kh > 0) hairOn(T, Math.max(front, kh), 0.6, kh > front ? combed(T) : null);
      return;
    }
    if (T.Z > ez - 0.012) return;
    const w = smooth(ey - 0.07, ey - 0.04, T.Y) * (1 - smooth(ez - 0.034, ez - 0.018, T.Z)) * (T.Y > ey + 0.022 ? 1 : 1 - smooth(ez - 0.05, ez - 0.03, T.Z));
    if (w <= 0) { kh = lowLine(T.X, T.Y, T.Z, kh); if (kh > 0) hairOn(T, kh, mix(0.6, 0.15, kh), combed(T)); return; }
    const onEar = Math.abs(T.X) > 0.068 && T.Z > -0.056 && T.Z < 0.01 && T.Y < earTop + 0.002;
    const n = 0.93 + 0.12 * noise3(T.X * 40, T.Y * 40, T.Z * 40 + 7);
    T.r = mix(T.r, tone[0] * n, w); T.g = mix(T.g, tone[1] * n, w); T.b = mix(T.b, tone[2] * n, w);
    // (the box round the ear keeps her own hairline off it; the kit's hairline goes round the ear's own outline, so it stands)
    const cov = lowLine(T.X, T.Y, T.Z, Math.max(ownLine(T.X, T.Y, T.Z, w, onEar), kh));
    if (cov <= 0) return;
    hairOn(T, cov, mix(0.6, 0.15, cov), combed(T));
  };
  /** her hair over the skin: `scalpK` how much of the scalp shows between the strands (her hair is thick, pulled back hard:
   *  little shows, more at the hairline's edge); some strands the old dark brown */
  function hairOn(T, k, scalpK, q = null) {
    let strand, dk;
    if (q) ({ strand, dk } = q);
    else {
      const s = T.Y + 0.3 * T.Z, st = noise3(T.X * 1700, s * 70, 5.1), st2 = noise3(T.X * 600, s * 30, 8.2);
      strand = smooth(0.4, 0.68, st) * (0.6 + 0.4 * st2); dk = noise3(T.X * 900, s * 40, 3.4);
    }
    const scalp = [tone[0] * 0.78, tone[1] * 0.76, tone[2] * 0.76];
    // (after film at d942eac3 the strands over bare scalp read as scratched lines in profile: the hair is now one grey with
    //  lighter and darker strands in it, the scalp only where it thins)
    // (M4 w20 fix round, the judge at cf3e8ebb: dark-brown flecks at the temple, read as paint chips. Where the hair thins out
    //  a lone old dark hair on bare skin is a fleck: no dark hairs under 0.85 of full cover, and the dark a step nearer the grey)
    const darkHair = smooth(0.66, 0.74, dk) * smooth(0.85, 0.98, k) * 0.7;
    const grey = [mix(mix(98, 122, strand), 72, darkHair), mix(mix(95, 118, strand), 66, darkHair), mix(mix(91, 112, strand), 61, darkHair)];
    const thin = scalpK * (1 - smooth(0.2, 0.6, strand));
    const c = [mix(grey[0], scalp[0], thin), mix(grey[1], scalp[1], thin), mix(grey[2], scalp[2], thin)];
    T.r = mix(T.r, c[0], k); T.g = mix(T.g, c[1], k); T.b = mix(T.b, c[2], k);
    T.h += 0.00012 * strand * k; T.rough = mix(T.rough, 0.72, k);
    T.ao = mix(T.ao, Math.max(T.ao, 0.85), k);
  }
}

/* ================================================================== her hair, as strands */

/** A small seeded random stream (deterministic). */
function rand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * (M4 w19: "other characters should get Brea's level of detail"; filmed at 0f8a7252, F20-profile, her hair at the temples and
 * the nape was paint alone, its lower edge behind the ear a hard grey line.) Strand cards over the painted hair, as Elder
 * Tavo's beard has over its mass: fine straight grey hairs (the shared hair atlas's combed cells, ./combed.mjs) lying on her
 * scalp, combed back from the temples and up behind the ears toward the bun, each from its root in the painted hair up under
 * the wrap's hem, so the hem sits on hair; a few short hairs rooted a little below the painted hairline, so its edge breaks
 * into single hairs and is no longer one line. Each card its own grey (lighter and darker, a few of the old dark hairs, the
 * roots in the hair's own shade), rigid on the head with the wrap.
 *
 * Placed by direction from the wrap's centre (the kit's woundHeadwrap: its cloth stack gives the bare skin's radius and the
 * cloth's over it): at each of many places round the back half of the head (azimuth), the hem is the lowest wrapped elevation
 * and the hairline the lowest elevation the paint still covers with hair (HAIR.cover). A card lies 0.5-1.3 mm off the skin,
 * and under the wrap never closer than 0.6 mm to the cloth: where the cloth comes down to the skin it ends.
 */
const HAIR_GREY = '#6E6A65';
export function hairCards({ J, wrapped }) {
  if (!HAIR.cover || !wrapped?.stack) return emptyGeo();
  const { stack } = wrapped, c = wrapped.center;
  const sk = rigid(J.Head), R = rand(4517), A = COMBED, cellW = A.rect[2] / A.cells;
  const dir = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const onSkin = (az, el, lift) => { const d = dir(az, el), r = stack.skinAt(d[0], d[1], d[2]) + lift; return [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]; };
  const covered = (az, el) => { const d = dir(az, el); return stack.coveredAt(d[0], d[1], d[2]); };
  const gapAt = (az, el) => { const d = dir(az, el); return stack.clothAt(d[0], d[1], d[2]) - stack.skinAt(d[0], d[1], d[2]); };
  const coverAt = (az, el) => { const p = onSkin(az, el, 0); return HAIR.cover(p[0], p[1], p[2]); };
  const onEar = (p) => Math.hypot((p[1] - 1.6312) / 0.037, (p[2] + 0.024) / 0.022) < 1.25 && Math.abs(p[0]) > 0.064;
  // the way the hair is combed, in (azimuth, elevation): back from the temples, a little up; behind the ear up toward the bun,
  // drawing in toward the back's middle; at the middle straight up
  const flow = (az, el) => {
    const a = Math.abs(az), up = smooth(1.45, 2.3, a), mid = smooth(2.55, 3.05, a);
    return norm2([Math.sign(az) * mix(1, 0.32, up) * (1 - mid), mix(0.3, 1, up)]);
  };
  // (M4 w20: filmed at 813b8c22 the short cards came out as dark feathers: a 1 cm card spread the cell's 80 texels of length
  //  over about 26 screen pixels at the close lens, so it drew from a smaller mip, where the dark between the hairs mixes into
  //  them. A card shows the cell's tip end, about 3 texels a millimetre along it: the long ones as before)
  const vSlice = (L) => clamp(L * 3000 / A.rect[3], 0.3, 1);
  const out = [];
  let wisps = 0, layers = 0, falls = 0, strays = 0, templeOff = 0;
  const STEP = 0.004;
  for (const sgn of [1, -1]) {
    const N = 80;
    for (let k = 0; k < N; k++) {
      const az = sgn * mix(0.5, Math.PI - 0.02, (k + 0.15 + 0.7 * R()) / N);
      // the hem: scanning down from high on the head, the first elevation the cloth leaves bare
      let hem = null;
      for (let el = 0.8; el > -0.8; el -= STEP) if (!covered(az, el)) { hem = el; break; }
      if (hem === null) continue;
      // the hairline: the lowest elevation under the hem the paint still covers (gaps of 3 steps closed)
      let line = hem, miss = 0;
      for (let el = hem; el > hem - 0.6; el -= STEP) {
        if (coverAt(az, el) > 0.35) { line = el; miss = 0; } else if (++miss > 3) break;
      }
      const r0 = stack.skinAt(...dir(az, hem));
      const band = (hem - line) * r0;
      if (band < 0.0025) continue;
      // (M4 w20 fix round, the judge at cf3e8ebb, F20-profile: flat grey-blue flecks at the temple, read as paint chips. They
      //  are these cards where they lie on the lit temple in front of the ear: the paint alone carries the hair there, as it
      //  did at 0f8a7252, where the temple read clean)
      if (onSkin(az, (hem + line) / 2, 0)[2] > -0.006) { templeOff++; continue; }
      // (filmed at b75f362a the painted line behind the ear still read as an edge: every place also gets a short hair across it
      //  half the time, rooted under it and lying up into the hair)
      const nLay = (R() < 0.2 ? 2 : 1), nWisp = R() < 0.45 ? 1 : 0;
      for (let lay = 0; lay < nLay + nWisp; lay++) {
        if (lay > 0 && lay < nLay) layers++;
        const wisp = lay >= nLay || R() < 0.2;
        // the root: in the painted hair, nearer its lower edge than the hem; a wisp up to 4 mm below the painted line
        const el0 = wisp ? line - (0.0005 + 0.0045 * R()) / r0 : line + (hem - line) * 0.7 * Math.pow(R(), 1.4);
        const p0 = onSkin(az, el0, 0);
        if (onEar(p0)) continue;
        // its length: up to under the hem by 3-9 mm, 9-40 mm in all; a wisp 6-13 mm
        const L = wisp ? 0.007 + 0.008 * R() : Math.max(0.009, Math.min(0.04, (hem - el0) * r0 + 0.003 + 0.006 * R()));
        const turn = (R() - 0.5) * 0.5, bend = (R() - 0.5) * 0.3;
        // (the near tier's cap is 30,000 with the shadow proxy: four points a card, three for a short one; a 4 cm card's
        //  chord between points sinks at most 0.6 mm toward the scalp, under its 0.5-1.3 mm lift)
        const K = wisp ? 3 : 4, pts = [], nrm = [];
        let a = az, e = el0;
        for (let q = 0; q < K; q++) {
          const t = q / (K - 1);
          let lift = mix(0.0005, 0.0013, t) + 0.0002 * R();
          if (covered(a, e)) { const g = gapAt(a, e) - 0.0006; if (g < 0.0003) break; lift = Math.min(lift, g); }
          const p = onSkin(a, e, lift);
          if (q > 0 && onEar(p)) break;
          pts.push(p); nrm.push(dir(a, e));
          const f = flow(a, e), ang = turn + bend * t, ca = Math.cos(ang), sa = Math.sin(ang);
          const u = [f[0] * ca - f[1] * sa, f[0] * sa + f[1] * ca], r = stack.skinAt(...dir(a, e)), st = L / (K - 1);
          a += (u[0] * st) / (r * Math.max(0.2, Math.cos(e))); e += (u[1] * st) / r;
        }
        if (pts.length < 3) continue;
        const n = pts.length, sd = [];
        for (let q = 0; q < n; q++) { const tv = norm3(sub3(pts[Math.min(n - 1, q + 1)], pts[Math.max(0, q - 1)])); sd.push(norm3(cross3(nrm[q], tv))); }
        // (a card's 16 texels across: at 2-3 mm wide, filmed at 925244dc, the close lens took a smaller mip whose thin hairs fell
        //  under the alpha cut and the cards vanished; 3.8-6.5 mm, a lock of hairs, keeps a texel to a screen pixel there)
        // (M4 w20: at the temple's front, where the cards lie over the bare skin's edge, at most 0.7 as wide: fewer pale chips)
        const wdK = mix(0.7, 1, smooth(1.0, 1.5, Math.abs(az)));
        const wd = (wisp ? mix(0.0022, 0.0032, R()) : mix(0.0038, 0.0065, R())) * wdK;
        // her grey: each card its own value (a few the old dark hairs), warmer or cooler, close to the painted hair's under it
        // (filmed at b75f362a the dark ones behind the ear read as scratches and the temples' as pale flakes in the sun: fewer
        //  dark ones, nearer the grey; the temples, which face the light, a shade under the rest)
        // (wave 19 fix round, the judge at 1a403b91: up close the temple cards read as pale saw-tooth chips, their tips the
        //  brightest part of the card and as wide as two thirds of its root, and the dark cards behind the ear as scratches.
        //  Now a card is brightest at its middle and darker toward its tip, which narrows to a point; the old dark hairs are a
        //  step nearer the grey (0.8-0.88, was 0.7-0.8); the temples, which face the low sun, under the rest by up to 0.25)
        const dark = R() < 0.08;
        const shade = (dark ? mix(0.8, 0.88, R()) : mix(0.9, 1.04, R())) * (wisp ? 0.95 : 1);
        const warm = R() < 0.5 ? [1.03, 1, 0.97] : [0.97, 1, 1.03];
        // (M4 w20: at 0.86 the temples' cards read as a pale grey-blue patch in F20-face at f49b5e64 (dark slashes in F20-profile
        //  at 0.75): back to 0.75, and the front of the temple's cards narrower, see wdK)
        const facing = mix(0.9, 1, smooth(-0.5, 0.2, nrm[0][1] + 0.2)) * mix(0.75, 1, smooth(1.1, 1.7, Math.abs(az)));
        const tint = strandTint(HAIR_GREY);
        const u0 = A.rect[0] + Math.floor(R() * A.cells) * cellW;
        // (M4 w20: a card's root was its widest part, and the short ones across the line rooted on it, so their roots drew the
        //  hard edge seen at 031e7bc1; the root now starts at 40 % and is full only a fifth of the way up)
        out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (0.4 + 0.6 * smooth(0, 0.22, t)) * (1 - 0.8 * Math.pow(t, 1.3)), win: [u0, A.rect[1], cellW, A.rect[3] * vSlice(L)], W: A.W, skin: sk,
          col: (t) => { const v = shade * facing * mix(0.86, 1, smooth(0, 0.4, t)) * mix(1, 0.78, smooth(0.55, 1, t)); return [tint[0] * v * warm[0], tint[1] * v * warm[1], tint[2] * v * warm[2], 1]; } }));
        if (wisp) wisps++;
      }
      // (M4 w20 fix round, the judge at cf3e8ebb, F20-profile: "the edge under the ear still steps like a stencil". The short
      //  hairs that fell across the line (one a place, 2-3 mm wide) read as dark slashes on a cut edge, not as an edge.)
      //  Behind and under the ear and at the nape, a strip of edge locks along the whole line: one or two a place, each a lock
      //  of hairs 3.5-5.5 mm wide rooted 4-10 mm up in the full hair, running down and a little back across the line and
      //  ending 2-10 mm past it, so the locks overlap along the line. Each fades out: the card's own alpha (the vertex
      //  colour's, which the hair draw's alpha cut reads) falls from full where it crosses the line to a fifth at its end, so
      //  its hairs drop out one by one, the thinnest first, and the hair thins out into the skin instead of stopping. Its root
      //  comes in at 0.6, so the card's own top edge does not show in the hair. Each its own grey, near the painted hair's.
      // (filmed at c1d13fe2 the locks just behind the ear stood out as pale grey-blue streaks over the thinning hair: none in
      //  the first 2 cm behind the ear, and a step darker, as the thinning hair is with the scalp between its hairs)
      if (Math.abs(az) > 1.85) {
        const nEdge = R() < 0.6 ? 2 : 1;
        for (let q2 = 0; q2 < nEdge; q2++) {
          const azJ = az + sgn * (R() - 0.5) * 0.9 * (Math.PI - 0.52) / N;
          const up = 0.004 + 0.006 * R(), el0 = line + up / r0, p0 = onSkin(azJ, el0, 0);
          if (onEar(p0) || covered(azJ, el0)) continue;
          const past = 0.002 + 0.008 * Math.pow(R(), 0.8), L = up + past;
          const back = mix(0.1, 0.5, R()), ul = Math.hypot(back, 1), u = [Math.sign(az) * back / ul, -1 / ul];
          const pts = [], nrm = [];
          let a = azJ, e = el0;
          for (let q = 0; q < 3; q++) {
            const p = onSkin(a, e, mix(0.0004, 0.0009, q / 2) + 0.0001 * R());
            if (q > 0 && onEar(p)) break;
            pts.push(p); nrm.push(dir(a, e));
            const r = stack.skinAt(...dir(a, e)), st = L / 2;
            a += (u[0] * st) / (r * Math.max(0.2, Math.cos(e))); e += (u[1] * st) / r;
          }
          if (pts.length < 3) continue;
          const sd = [];
          for (let q = 0; q < 3; q++) { const tv = norm3(sub3(pts[Math.min(2, q + 1)], pts[Math.max(0, q - 1)])); sd.push(norm3(cross3(nrm[q], tv))); }
          const wd = mix(0.0035, 0.0055, R()), shade = mix(0.82, 0.92, R()), cross = up / L;
          const warm = R() < 0.5 ? [1.03, 1, 0.97] : [0.97, 1, 1.03], tint = strandTint(HAIR_GREY);
          const u0 = A.rect[0] + Math.floor(R() * A.cells) * cellW;
          out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (0.6 + 0.4 * smooth(0, 0.2, t)) * (1 - 0.55 * Math.pow(t, 1.2)), win: [u0, A.rect[1], cellW, A.rect[3] * vSlice(L)], W: A.W, skin: sk,
            col: (t) => { const v = shade * mix(0.94, 1, smooth(0, 0.3, t)); return [tint[0] * v * warm[0], tint[1] * v * warm[1], tint[2] * v * warm[2], mix(0.7, 1, smooth(0, 0.2, t)) * mix(1, 0.2, smooth(cross, 1, t))]; } }));
          falls++;
        }
      }
      // a few stray hairs at the nape and behind the ear, standing a little off the rest and catching the light
      if (Math.abs(az) > 1.6 && R() < 0.1) {
        const el0 = line + (0.002 + 0.005 * R()) / r0, p0 = onSkin(az, el0, 0);
        if (!onEar(p0) && !covered(az, el0)) {
          const L = 0.009 + 0.008 * R(), back = mix(0.5, 1, R()), down = mix(0.3, 0.8, R()) * (R() < 0.5 ? 1 : -0.4);
          const ul = Math.hypot(back, down), u = [Math.sign(az) * back / ul, -down / ul];
          const pts = [], nrm = [];
          let a = az, e = el0;
          for (let q = 0; q < 3; q++) {
            if (q > 0 && covered(a, e)) break;
            pts.push(onSkin(a, e, [0.0005, 0.0016, 0.0032][q])); nrm.push(dir(a, e));
            const r = stack.skinAt(...dir(a, e)), st = L / 2;
            a += (u[0] * st) / (r * Math.max(0.2, Math.cos(e))); e += (u[1] * st) / r;
          }
          if (pts.length === 3 && !onEar(pts[2])) {
            const sd = [];
            for (let q = 0; q < 3; q++) { const tv = norm3(sub3(pts[Math.min(2, q + 1)], pts[Math.max(0, q - 1)])); sd.push(norm3(cross3(nrm[q], tv))); }
            const wd = mix(0.0016, 0.0022, R()), shade = mix(0.98, 1.1, R()), tint = strandTint(HAIR_GREY);
            const u0 = A.rect[0] + Math.floor(R() * A.cells) * cellW;
            out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (1 - 0.85 * t), win: [u0, A.rect[1], cellW, A.rect[3] * vSlice(L)], W: A.W, skin: sk,
              col: () => [tint[0] * shade, tint[1] * shade, tint[2] * shade, 1] }));
            strays++;
          }
        }
      }
    }
  }
  const g = out.length ? joinGeo(out) : emptyGeo();
  hairCards.stats = { cards: out.length, wisps, layers, falls, strays, templeOff, tris: g.idx.length / 3 };
  log(`  ansel hair cards: ${out.length} cards (${wisps} wisps under the line, ${layers} second layers, ${falls} edge locks fading out across it, ${strays} strays; ${templeOff} temple places left to the paint), ${g.idx.length / 3} tris`);
  return g;
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ================================================================== her hands */

/**
 * A salt worker's hands, from her own skeleton (Tavo's net-maker's hands as the method; M4 w6, w15): on the back of each
 * hand faint tendons from the wrist to the big knuckles and a vein or two; over each finger joint three short soft creases,
 * broken, the big knuckles fainter; each finger's sides a shade darker, so a hand reads as fingers and not a mitten; short
 * nails, her own skin lifted and pinked, a paler half-moon, a fold of skin round them, a little sheen; the backs a little
 * sun-darker and spotted, the palms paler and dry, the finger pads dry and a little lined from the salt.
 */
export function saltHands() {
  let H = null;
  const at = (n) => { const j = BIND.joints.find((q) => q.getName() === n); const w = j.getWorldMatrix(); return [w[12], w[13] - BIND.dy, w[14]]; };
  const build = () => {
    const out = {};
    for (const s of ['l', 'r']) {
      const W = at(`hand_${s}`), side = Math.sign(W[0]);
      const fingers = ['index', 'middle', 'ring', 'pinky'].map((f) => ({ k: at(`${f}_01_${s}`), m: at(`${f}_02_${s}`), e: at(`${f}_03_${s}`) }));
      const thumb = { b: at(`thumb_01_${s}`), m: at(`thumb_02_${s}`), e: at(`thumb_03_${s}`) };
      // a finger's end, past its last joint, as far again as the last joint is from the one before (times 0.8)
      const tipOf = (m, e) => [e[0] + (e[0] - m[0]) * 0.8, e[1] + (e[1] - m[1]) * 0.8, e[2] + (e[2] - m[2]) * 0.8];
      const tendons = fingers.map((f) => ({ a: [mix(W[0], f.k[0], 0.2), mix(W[2], f.k[2], 0.2) * 0.6 + W[2] * 0.4], b: [f.k[0] - side * 0.004, f.k[2]] }));
      const veins = [];
      for (const [i, j, q] of [[0, 1, 0.3], [2, 3, 0.7]]) {
        const mid = [(fingers[i].k[0] + fingers[j].k[0]) / 2 - side * 0.012, (fingers[i].k[2] + fingers[j].k[2]) / 2];
        const w0 = [W[0] + side * 0.004, W[2] + (q - 0.5) * 0.018];
        const p1 = [mix(w0[0], mid[0], 0.4), mix(w0[1], mid[1], 0.4) + 0.005 * (q - 0.5)];
        veins.push([w0, p1], [p1, mid]);
      }
      // creases: [joint, along-finger dir (x,z), across half-width, strength]
      const joints = [];
      for (const f of fingers) {
        const d1 = norm2([f.m[0] - f.k[0], f.m[2] - f.k[2]]), d2 = norm2([f.e[0] - f.m[0], f.e[2] - f.m[2]]);
        joints.push({ c: f.k, d: d1, hw: 0.0075, k: 0.5 }, { c: f.m, d: d1, hw: 0.0062, k: 1 }, { c: f.e, d: d2, hw: 0.0055, k: 0.8 });
      }
      { const d = norm2([thumb.e[0] - thumb.m[0], thumb.e[2] - thumb.m[2]]); joints.push({ c: thumb.m, d, hw: 0.0075, k: 0.8 }, { c: thumb.e, d, hw: 0.0065, k: 0.7 }); }
      const nails = [...fingers.map((f) => ({ e: f.e, t: tipOf(f.m, f.e), hw: 0.0055 })), { e: thumb.e, t: tipOf(thumb.m, thumb.e), hw: 0.0068 }];
      // the hand's extent along the arm: from a little behind the wrist to past the longest finger's end
      const reach = Math.max(...nails.map((n) => Math.abs(n.t[0])));
      out[side] = { W, tendons, veins, joints, nails, x0: Math.abs(W[0]) - 0.012, x1: reach + 0.01, yC: W[1] };
    }
    log(`  ansel hands: wrist x ${out[1].W[0].toFixed(3)} y ${out[1].W[1].toFixed(3)}; finger ends to |x| ${out[1].x1.toFixed(3)}`);
    return out;
  };
  return (T) => {
    if (!BIND.joints) return;
    if (!H) H = build();
    const L = H[Math.sign(T.X)];
    if (!L) return;
    const ax = Math.abs(T.X);
    if (ax < L.x0 - 0.02 || ax > L.x1 || Math.abs(T.Y - L.yC) > 0.08) return;
    const hand = smooth(L.x0 - 0.015, L.x0 + 0.01, ax);
    if (hand <= 0) return;
    const back = smooth(0.1, 0.5, T.ny), palm = smooth(0.1, 0.5, -T.ny);
    const n = noise3(T.X * 260, T.Y * 260, T.Z * 260);
    // a salt worker's skin: drier and a little rougher; the backs sun-browned, the palms paler
    // (after film at e4c36011 the back of the hand still shone like polished wood: drier, 0.8)
    T.rough = mix(T.rough, 0.8, 0.8 * hand);
    { const k = hand * back; T.r *= 1 - 0.02 * k; T.g *= 1 - 0.06 * k; T.b *= 1 - 0.09 * k; }
    { const k = hand * palm * 0.06; T.r += (205 - T.r) * k; T.g += (172 - T.g) * k; T.b += (150 - T.b) * k; }
    // a slow mottle on the backs
    { const m = back * hand * 0.08 * (noise3(T.X * 160, T.Y * 160, T.Z * 160) - 0.5); T.r *= 1 + m; T.g *= 1 + m * 1.3; T.b *= 1 + m * 1.4; }
    const q = [T.X, T.Z];
    // creases over each joint: three soft short lines across the finger, the middle the strongest, broken
    let crease = 0, knob = 0;
    for (const j of L.joints) {
      const rx = T.X - j.c[0], rz = T.Z - j.c[2];
      const a = rx * j.d[0] + rz * j.d[1], b = rx * -j.d[1] + rz * j.d[0];
      if (Math.abs(a) > 0.006 || Math.abs(b) > j.hw * 1.2) continue;
      knob = Math.max(knob, (1 - smooth(0.002, 0.0055, Math.abs(a))) * (1 - smooth(j.hw * 0.5, j.hw, Math.abs(b))) * j.k);
      const mid = 1 - smooth(0.0004, 0.0013, Math.abs(a)), outer = 0.55 * (1 - smooth(0.0004, 0.0013, Math.abs(Math.abs(a) - 0.0022)));
      const across = 1 - smooth(j.hw * 0.55, j.hw * 0.95, Math.abs(b));
      const broken = smooth(0.3, 0.55, noise3(T.X * 150 + 3, T.Y * 260, T.Z * 260));
      crease = Math.max(crease, Math.max(mid, outer) * across * broken * j.k);
    }
    // (wave 19: filmed at 0f8a7252 the knuckles were not there in the light: each joint's knob a little redder and higher, its
    //  creases a step darker, as Tavo's)
    if (knob > 0) { const k = knob * back * hand; T.r *= 1 + 0.08 * k; T.g *= 1 - 0.035 * k; T.b *= 1 - 0.05 * k; T.h += 0.0006 * k; }
    if (crease > 0) { const k = crease * hand * (0.35 + 0.65 * back); T.r *= 1 - 0.31 * k; T.g *= 1 - 0.33 * k; T.b *= 1 - 0.32 * k; T.h -= 0.0002 * k; T.ao *= 1 - 0.22 * k; }
    // each finger's sides (in the bind frame the fingers lie along X, side by side in Z): a shade darker and redder
    if (ax > Math.abs(L.joints[0].c[0]) - 0.004) {
      // (wave 19: a shade deeper, so the fingers of a hand at rest read apart in the frame's light)
      const sd = smooth(0.35, 0.8, Math.abs(T.nz)) * hand;
      T.r *= 1 - 0.08 * sd; T.g *= 1 - 0.16 * sd; T.b *= 1 - 0.16 * sd; T.ao *= 1 - 0.32 * sd;
    }
    // tendons and veins on the backs, faint (a working hand, not an old man's thin skin)
    if (back > 0.2) {
      let td = 1;
      for (const s of L.tendons) td = Math.min(td, segD(q, s.a, s.b));
      const ridge = (1 - smooth(0.0012, 0.0036, td)) * back * hand;
      if (ridge > 0) { T.h += 0.0005 * ridge; T.r *= 1 + 0.03 * ridge; T.g *= 1 + 0.025 * ridge; T.b *= 1 + 0.025 * ridge; }
      // (wave 19) the soft hollows between the tendons, as Tavo's, shallower
      const hol = smooth(0.0035, 0.007, td) * (1 - smooth(0.007, 0.011, td)) * back * hand;
      T.h -= 0.0002 * hol; T.ao *= 1 - 0.1 * hol;
      let vd = 1;
      for (const [a, b] of L.veins) vd = Math.min(vd, segD(q, a, b));
      const vein = (1 - smooth(0.0009, 0.0024, vd)) * back * hand * (0.6 + 0.4 * n) * 0.7;
      if (vein > 0) { T.h += 0.0004 * vein; T.r *= 1 - 0.09 * vein; T.g *= 1 - 0.05 * vein; T.b *= 1 + 0.02 * vein; }
      // sun spots on the backs, few
      const c = cells3(T.X, T.Y, T.Z, 0.014, 91);
      if (c.id < 0.2) {
        const r = 0.0011 + 0.0015 * c.id / 0.2;
        const k = (1 - smooth(r * 0.4, r, c.d)) * back * hand * 0.22;
        T.r *= 1 - 0.4 * k; T.g *= 1 - 0.52 * k; T.b *= 1 - 0.62 * k;
      }
    }
    // the finger pads: dry from the salt, fine pale lines across them
    if (palm > 0.2 && ax > Math.abs(L.joints[1].c[0])) {
      const g = Math.abs(Math.sin((T.X * 1.6 + T.Z * 0.7) / 0.0036 * Math.PI));
      const k = (1 - smooth(0, 0.16, g)) * palm * smooth(0.5, 0.72, noise3(T.X * 120, T.Y * 120, T.Z * 120 + 5)) * hand;
      T.r += (214 - T.r) * 0.2 * k; T.g += (190 - T.g) * 0.2 * k; T.b += (172 - T.b) * 0.2 * k;
    }
    // (wave 19) each finger's end, past its last joint: the blood nearer the skin, a little redder and darker toward the tip all
    // round, so a fingertip reads as a rounded end and not a cut-off box
    {
      let tipK = 0;
      for (const nl of L.nails) {
        const dx = nl.t[0] - nl.e[0], dz = nl.t[2] - nl.e[2], len = Math.hypot(dx, dz) || 0.01;
        const a = ((T.X - nl.e[0]) * dx + (T.Z - nl.e[2]) * dz) / len, b = Math.abs(((T.X - nl.e[0]) * -dz + (T.Z - nl.e[2]) * dx) / len);
        if (b > nl.hw * 1.8 || a < -0.004 || a > len + 0.004) continue;
        tipK = Math.max(tipK, smooth(-0.002, len, a) * (1 - smooth(nl.hw * 1.3, nl.hw * 1.8, b)));
      }
      if (tipK > 0) { const k = tipK * hand; T.r *= 1 + 0.03 * k; T.g *= 1 - 0.07 * k; T.b *= 1 - 0.07 * k; T.ao *= 1 - 0.08 * k; }
    }
    // nails: short, from the last joint's middle to the fingertip; her skin lifted and pinked, a paler half-moon at the root,
    // the free edge short and pale, a fold of skin round the root and the sides, a little sheen
    if (back > 0.02) {
      const backN = smooth(-0.05, 0.3, T.ny);
      for (const nl of L.nails) {
        const dx = nl.t[0] - nl.e[0], dz = nl.t[2] - nl.e[2], len = Math.hypot(dx, dz) || 0.01, dir = [dx / len, dz / len];
        const rel = [T.X - nl.e[0], T.Z - nl.e[2]];
        const a = rel[0] * dir[0] + rel[1] * dir[1], b = rel[0] * -dir[1] + rel[1] * dir[0];
        const L0 = len * 0.3, L1 = len * 0.98, hw = nl.hw;
        if (a < L0 - 0.003 || a > L1 + 0.002 || Math.abs(b) > hw + 0.0025) continue;
        const k = (1 - smooth(hw * 0.78, hw, Math.abs(b))) * smooth(L0 - 0.0008, L0 + 0.0012, a) * (1 - smooth(L1 - 0.0012, L1, a)) * backN;
        const fold = Math.max(
          (1 - smooth(0, 0.0012, Math.abs(a - (L0 - 0.0006)))) * (1 - smooth(hw * 0.8, hw + 0.001, Math.abs(b))),
          (1 - smooth(0, 0.0008, Math.abs(Math.abs(b) - hw * 0.98))) * smooth(L0 - 0.001, L0 + 0.002, a) * (1 - smooth(L1 - 0.003, L1, a)),
        ) * backN * hand;
        if (fold > 0) { T.r *= 1 - 0.18 * fold; T.g *= 1 - 0.24 * fold; T.b *= 1 - 0.22 * fold; T.ao *= 1 - 0.18 * fold; }
        if (k <= 0) continue;
        const free = smooth(L1 - 0.0026, L1 - 0.0008, a), moon = (1 - smooth(L0 + 0.0008, L0 + 0.003, a)) * (1 - smooth(hw * 0.3, hw * 0.75, Math.abs(b)));
        const plate = [Math.min(232, T.r * 1.2 + 18), Math.min(212, T.g * 1.08 + 14), Math.min(206, T.b * 1.1 + 16)];
        const col = [mix(mix(plate[0], plate[0] + 12, moon), 214, free), mix(mix(plate[1], plate[1] + 14, moon), 198, free), mix(mix(plate[2], plate[2] + 14, moon), 182, free)];
        T.r = mix(T.r, col[0], 0.85 * k); T.g = mix(T.g, col[1], 0.85 * k); T.b = mix(T.b, col[2], 0.85 * k);
        T.h += 0.00025 * k; T.rough = mix(T.rough, 0.4, k);
      }
    }
  };
}
/**
 * (wave 19 fix round, the judge at 1a403b91, F20-hands: "the whole hand still shines like polished plastic"; the shine is on
 * her bare forearm above the wrist, which no layer touched: the stock skin's roughness, about 0.5-0.6, and the skin light's
 * sharp second lobe at half of it.) A salt worker's bare arms are dry: from the shoulder to the wrist the skin's roughness
 * goes to 0.84-0.92 on a slow mottle, and a fine crepe of creases breaks the sun's band on it (height and a little cavity).
 * The hand's own layer (saltHands) takes over at the wrist. Her colour is unchanged.
 */
export function dryArms() {
  let S = null;
  const at = (n) => { const j = BIND.joints.find((q) => q.getName() === n); const w = j.getWorldMatrix(); return [w[12], w[13] - BIND.dy, w[14]]; };
  const segD3 = (p, a, b) => { const d = sub3(b, a), t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2])); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t); };
  return (T) => {
    if (!BIND.joints) return;
    if (!S) {
      S = {};
      for (const s of ['l', 'r']) { const u = at(`upperarm_${s}`), l = at(`lowerarm_${s}`), h = at(`hand_${s}`); S[Math.sign(h[0])] = { u, l, h, x0: Math.abs(u[0]) - 0.005 }; }
      log(`  ansel arms: shoulder |x| ${S[1].x0.toFixed(3)}, wrist |x| ${Math.abs(S[1].h[0]).toFixed(3)}`);
    }
    const A = S[Math.sign(T.X)];
    if (!A || Math.abs(T.X) < A.x0) return;
    const p = [T.X, T.Y, T.Z], d = Math.min(segD3(p, A.u, A.l), segD3(p, A.l, A.h));
    if (d > 0.075) return;
    // into the shoulder over 3 cm; to the wrist and 2 cm past it, where the hand's own layer is already at 0.8
    const k = smooth(A.x0, A.x0 + 0.03, Math.abs(T.X)) * (1 - smooth(Math.abs(A.h[0]) + 0.005, Math.abs(A.h[0]) + 0.02, Math.abs(T.X))) * (1 - smooth(0.06, 0.075, d));
    if (k <= 0) return;
    const n = noise3(T.X * 45, T.Y * 45, T.Z * 45);
    // (filmed at 855df4ff, F20-hands: at 0.76-0.86 alone the sheen on her forearm was as before. The sun lies on a smooth
    //  cylinder as one unbroken band whatever its roughness; older skin breaks it: a fine crepe of creases, mostly across the
    //  arm, a few millimetres apart (her forearm's skin texels are about 1.8 mm), in the height (the normal map) and a little in the cavities, and drier still)
    T.rough = mix(T.rough, 0.84 + 0.08 * n, 0.95 * k);
    const ax = Math.abs(T.X), q = noise3(ax * 320, T.Y * 90, T.Z * 90), f = noise3(ax * 260, T.Y * 260, T.Z * 260 + 3);
    const crepe = (1 - smooth(0.12, 0.42, Math.abs(q - 0.5) * 2)) * 0.7 + 0.3 * f;
    T.h += k * (0.00012 * (crepe - 0.5) + 0.00006 * (noise3(T.X * 120, T.Y * 120, T.Z * 120) - 0.5));
    T.ao *= 1 - 0.05 * k * smooth(0.55, 0.9, crepe);
  };
}
const norm2 = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const segD = (p, a, b) => { const ax = b[0] - a[0], ay = b[1] - a[1]; const t = clamp(((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay)); return Math.hypot(p[0] - a[0] - ax * t, p[1] - a[1] - ay * t); };

/* ================================================================== the person */

const BASE = ARCHETYPES.find((a) => a.id === 'guild-matron');
/**
 * Ansel: the archetype as it stands, with her own paint. `brow`: the kit's brow strokes for her (dark hair at her age,
 * finer and denser over a lighter mass, so the brow reads as hair and not as one drawn line).
 */
// (M4 w22 fix round) her skin's tone at the mid-cheek, her own (the archetype's #8E6547, hue 25 deg, an orange tan, stays for
// the archetype). With one colour over her whole sheet (oneSkin) her face read orange beside Brea's rose-brown (face skin mean
// hue 22.6 deg against her 12.9, and more saturated). Now a rose-brown at her own lightness: hue 15 deg, HSV saturation 0.48
// (as Elder Tavo's, fogcatchers/lib/tavo.mjs TAVO_TONE). Face mean hue 22.6 -> 13.5 deg (Brea 12.9), saturation 0.51 -> 0.49.
// (M4 w23) Darker, to Brea's face: filmed beside her at 9603462b her skin read sunburnt orange next to Brea's warm brown. Her
// face's skin (../../skin-tone.mjs --sheet) was V 0.500 against Brea's 0.418 and saturation 0.505 against 0.484; at the same
// lens and light (F20-face, F20-breaface) her lit skin read V90 0.678 on screen against Brea's 0.549, the same 1.2 as the
// sheets: the light is the same (one skin program, the same material numbers), the paint was lighter. #955F4E -> #7D5144
// (x0.84 in value, saturation 0.48 -> 0.46): sheet hue 12.4 / sat 0.487 / V 0.421 (Brea 11.8 / 0.484 / 0.418). Her folds,
// spots, crepe and zones are layers over the tone and stay as they were.
// (M4 w23 fix round, step 2: on film, not only on the sheet. With her sheet at Brea's she still read lighter than Brea on
//  film: F20-face V 0.391 against F20-breaface 0.278-0.316 (642d4559, 3229516a), and with the sun on her face (F20-facesun)
//  0.407 against Brea's 0.355-0.374 in the sun at F77-breafacesun. x0.88 in value and a little more saturated (0.45 -> 0.48,
//  the same hue), as Elder Tavo's: #7D5144 -> #6E4539)
// (M4 build-out 2, the director's change 16 and the owner's "no sunburnt red": on film at 2b78c759 her face's skin read hue
//  17.9 deg and saturation 0.731 at F20-face (17.0 / 0.712 in the sun at F20-facesun) against Brea's 21.8 / 0.632 at
//  F77-breaface: redder and much hotter than hers. 4 deg toward the warm brown and less saturated at a little under the same
//  value: #6E4539 -> #6A4B3E, hue 13.6 -> 17.7 deg, saturation 0.48 -> 0.415, value 0.431 -> 0.416)
export const ANSEL_TONE = '#6A4B3E';
export const ANSEL = Object.freeze({
  ...BASE,
  tone: ANSEL_TONE,
  // (M4 w23 fix round: filmed at 29c1886f, F20-face, the whites of her eyes read brass or tan with a metallic band: the kit's
  //  default white, [166, 148, 130], is a darker tan than Brea's [182, 164, 146]. A soft off-white, as light as Brea's and less
  //  yellow (HSV saturation 0.13, was 0.22; Brea 0.20))
  sclera: [182, 170, 158],
  brow: { mass: 0.3, strokes: 420, width: 0.00024, length: [0.0034, 0.0058] },
  // her own copy of the archetype's clips (the hook adds her fold-armed hands to it; the archetype's stays as it was)
  clips: { ...BASE.clips },
  // (M4 w22) oneSkin first: the source's olive middle of the face taken to her one tone (../../one-skin.mjs)
  marks: { ...(BASE.marks || {}), layers: [oneSkin({ tone: ANSEL_TONE }), ...(BASE.marks?.layers || []), dryArms(), saltHands()], faceLayers: matronFace({ tone: ANSEL_TONE, age: BASE.age }) },
  shapeBody: keepJoints(),
  // (M4 w19) her hair at the temples and nape as strand cards on the near hair draw
  hairCards,
  // (M4 w20) a lighter shadow proxy, as Elder Tavo's (npc/lib/human.mjs casterTris), so the hair's edge cards fit under the
  // near tier's cap of 30,000 with it: 2,000 -> 1,600 (her shadow is cast from her L2 body and dress, 3,950 triangles)
  casterTris: 1600,
});
