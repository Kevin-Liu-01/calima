/**
 * CALIMA — Elder Tavo, the keeper of the Mistfold field books (people; M4 wave 2, area C; bible §4 Fogcatchers, §6.1
 * archetype 12 "Field-Book Elder" with the Elder calling, §6.2 Tavo). The first Fogcatcher, built alone and shown before
 * any other (one finished example before the cast).
 *
 * WHO: a man past seventy, 1.70 m and a little bent, thin in the arms. A long narrow face under a heavy brow, a high
 * hooked nose, cheeks gone hollow under the bone, a long chin, lips thinned and rolled in. White hair under a felt wrap,
 * a short white beard, white brows. A net-maker all his life before the books: his hands are knotted at the knuckles,
 * the pads of the first two fingers and the thumb are callused pale from pulling twine, and fine twine grooves cross
 * the finger pads.
 *
 * WHAT HE WEARS (the Elder: a long layered robe-vest with embroidered panels, a sash, trousers, boots; in the
 * Fogcatchers' green-grey felt and sheepskin, goat horn and laurel wood; bible §4), inside out at the torso:
 *   1. an undyed wool shirt, sleeves to the wrist, a darned elbow
 *   2. the robe-vest: green-grey felt, sleeveless, from the shoulders to mid-calf, damp-dark at the hem, laurel-faded
 *      on the shoulders, its edges bound with the gold-ochre graduated ticks of the shared dress language
 *   3. the front panel over it: a darker felt hung from the chest to the shin, embroidered: a tick border, a row of
 *      upright rain dashes (the Fogcatchers' motif is the vertical: nets, poles, rain), and a field of net mesh in
 *      the middle, all in gold-ochre thread
 *   4. a sheepskin over the shoulders, fleece out, its cut edge suede
 *   5. a laurel-green wool sash wound at the waist; its knot and hanging end are his one violet (bible §4: a small
 *      orchil accent), small, so Brea's violet stays many times his
 *   then a leather satchel for the field books on a strap from his left shoulder to his right hip (a goat-horn
 *   toggle), and in the sash a laurel-wood netting needle wound with twine and a hank of net twine.
 *
 * Deterministic: no clocks, no Math.random. Bind space: the UBC female pack's (lib/human.mjs lowers a man 42.5 mm).
 */
import * as P from '../../../npc/lib/pieces.mjs';
import { oneSkin } from '../../one-skin.mjs';
import { sashEnd, apron, strapBuckled, waistTie, frontZ } from '../../../npc/lib/outfits.mjs';
import { noise3, smooth, bun } from '../../../lib/human/face.mjs';
import { emptyGeo, recomputeGeoNormals, join as joinC, blendSkin } from '../../../npc/lib/geo.mjs';
import { colourZones } from '../../../lib/human/skin.mjs';
import { fixWinding } from '../../../lib/human/wrap.mjs';
import { fbm } from '../../../armor/lib/atlas.mjs';
import { strandCard, strandTint, srgbLin } from '../../../lib/human/strands.mjs';
import { PEOPLE_ATLAS } from '../atlas.mjs';
import { handPose, gripCylinder, RELAXED_L, GRIP_R } from './tavo-hands.mjs';
import { dyeRGB, hexRGB } from '../../../npc/lib/sheet.mjs';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import {
  cells3, clamp, sstep, mix, over, scale, put, wool, leather, wood, dust, fray, burnish, stitch, ticks, patch, srcLum, srcClass, iron,
} from '../../../npc/lib/paint-kit.mjs';

/** The Fogcatchers' cloth (bible §4: green-grey felt of laurel and moss, sheepskin; goat horn, laurel wood, net). */
export const FOG = {
  felt: '#5C6655', feltDeep: '#3E463A', feltLight: '#7D8571', laurel: '#4F5B3C', moss: '#56603F',
  fleece: '#D9CDAF', fleeceDark: '#857760', suede: '#8A7258', wool: '#B5AE9C', trousers: '#3F423B', boot: '#4A3A2C',
  leather: '#5A4331', horn: '#2E2721', wood: '#9A7B52', twine: '#B3A585', violet: '#5B2F6B', violetDeep: '#41204E',
  wrap: '#7F8473', wrapLining: '#4E5447',
  // (M4 w5 look) the under-robe's undyed brown wool; the cord's twine; the hide's cut edge; the beard's white
  // (M4 w7) the under-robe a darker brown, so it reads as a layer under the felt
  under: '#4A4136', cord: '#8E7B5A', hide: '#9A7C5C', beard: '#D2CBBD',
};

/* ================================================================== the hands */

/**
 * A net-maker's hands, painted on the skin sheet (lib/human.mjs `marks.layers`; the paint context `T` is the kit's bind
 * frame: the arms out in a T, the hands at |X| 0.69-0.92, the palm facing down, the knuckles of the fingers at about
 * |X| 0.82 / 0.855 / 0.885). Knotted knuckles, callused pale pads where the twine pulls (thumb, first two fingers, the
 * palm's edge), fine twine grooves across the finger pads, dry skin, age spots on the backs.
 */
export function netMakerHands() {
  const knuckleX = [0.822, 0.856, 0.884];
  // (M4 w6) the hand's own lines, from the skeleton once the body hook has kept it: on the back of each hand a tendon from the
  // wrist to each big knuckle, two veins that wander from the wrist between them, and a nail on each finger's end
  let H = null;
  const handLines = () => {
    const { joints, dy } = BIND;
    const at = (n) => { const j = joints.find((q) => q.getName() === n); const w = j.getWorldMatrix(); return [w[12], w[13] - dy, w[14]]; };
    const out = {};
    for (const s of ['l', 'r']) {
      const W = at(`hand_${s}`), side = Math.sign(W[0]);
      const fingers = ['index', 'middle', 'ring', 'pinky'].map((f) => ({ k: at(`${f}_01_${s}`), m: at(`${f}_02_${s}`), e: at(`${f}_03_${s}`) }));
      const tendons = fingers.map((f) => ({ a: [mix(W[0], f.k[0], 0.18), mix(W[2], f.k[2], 0.18) * 0.6 + W[2] * 0.4], b: [f.k[0] - side * 0.004, f.k[2]] }));
      const veins = [];
      for (const [i, j, q] of [[0, 1, 0.3], [2, 3, 0.7]]) {
        const mid = [(fingers[i].k[0] + fingers[j].k[0]) / 2 - side * 0.012, (fingers[i].k[2] + fingers[j].k[2]) / 2];
        const w0 = [W[0] + side * 0.004, W[2] + (q - 0.5) * 0.02];
        const p1 = [mix(w0[0], mid[0], 0.35), mix(w0[1], mid[1], 0.35) + 0.006 * (q - 0.5)], p2 = [mix(w0[0], mid[0], 0.7), mix(w0[1], mid[1], 0.7) - 0.004 * (q - 0.5)];
        veins.push([w0, p1], [p1, p2], [p2, mid]);
      }
      const thumb = { m: at(`thumb_02_${s}`), e: at(`thumb_03_${s}`) };
      const nails = [...fingers.map((f) => ({ e: f.e, d: V.sub(f.e, f.m) })), { e: thumb.e, d: V.sub(thumb.e, thumb.m) }];
      out[side] = { tendons, veins, nails };
    }
    return out;
  };
  const segD = (p, a, b) => { const ax = b[0] - a[0], ay = b[1] - a[1]; const t = clamp(((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay)); return Math.hypot(p[0] - a[0] - ax * t, p[1] - a[1] - ay * t); };
  return (T) => {
    const ax = Math.abs(T.X);
    if (ax < 0.68 || T.Y < 1.36 || T.Y > 1.52) return;
    if (!H && BIND.joints) H = handLines();
    const hand = smooth(0.685, 0.715, ax);
    const back = smooth(0.1, 0.5, T.ny), palm = smooth(0.1, 0.5, -T.ny);
    const n = noise3(T.X * 260, T.Y * 260, T.Z * 260), n2 = noise3(T.X * 900, T.Y * 900, T.Z * 900);
    // dry, a little paler and rougher all over the hand (M4 w6: the same warm brown as his face, not yellow)
    { const k = 0.04 * hand; T.r += (196 - T.r) * k; T.g += (170 - T.g) * k; T.b += (156 - T.b) * k; T.rough = mix(T.rough, 0.72, 0.6 * hand); }
    // knotted knuckles: on the back, each joint a raised, redder knob with its creases
    for (let i = 0; i < knuckleX.length; i++) {
      const d = Math.abs(ax - knuckleX[i]);
      const w = i === 0 ? 0.0085 : 0.0065;
      const k = (1 - smooth(w * 0.35, w, d)) * hand;
      if (k <= 0) continue;
      T.h += (i === 0 ? 0.0011 : 0.0008) * k * back;
      // (M4 w15 round 2: at 24c730a4 the hand read as a smooth grey glove beside Brea; the knuckles a pinker red, the creases
      //  over them half again as dark, with their shadow)
      T.r *= 1 + 0.08 * k * back; T.g *= 1 - 0.04 * k * back; T.b *= 1 - 0.05 * k * back;
      // the creases over the joint: three soft dark lines across the finger
      // (round 2: filmed at 999779ab the old lines, a sine of 1.6 mm period on a sheet of about 1.4 mm a texel, broke into
      //  rows of red-brown dots like stitches. Now three lines 2.6 mm apart, each about two texels wide, a neutral darker brown)
      //  (and, as skin wrinkles, broken into short pieces across the finger, the middle line the strongest, on the back of the
      //  finger more than its sides, the big knuckles' rows fainter so they do not band the whole hand)
      const mid = 1 - smooth(0.0005, 0.0017, d), outer = 0.6 * (1 - smooth(0.0005, 0.0017, Math.abs(d - 0.0026)));
      const broken = smooth(0.3, 0.55, noise3(T.X * 150, T.Y * 260 + i * 7, T.Z * 260));
      const line = Math.max(mid, outer) * (1 - smooth(w * 0.45, w * 0.95, d)) * broken * (0.35 + 0.65 * back) * (i === 0 ? 0.55 : 1);
      T.r *= 1 - 0.3 * line * hand; T.g *= 1 - 0.31 * line * hand; T.b *= 1 - 0.3 * line * hand; T.h -= 0.0002 * line; T.ao *= 1 - 0.2 * line * hand;
    }
    // calluses: the thumb and the first two fingers' pads (palm side, toward the front, z > -0.06) and the palm's outer edge
    // (M4 w6: paler and greyer, not yellow: at e1699a59 the hand read as a yellowish stock hand)
    const fingerFront = smooth(-0.075, -0.035, T.Z);
    const pads = palm * fingerFront * smooth(0.83, 0.86, ax) * (0.55 + 0.45 * n);
    const thumb = (1 - smooth(0.012, 0.026, Math.hypot(ax - 0.765, T.Z + 0.012, T.Y - 1.41))) * (0.6 + 0.4 * n);
    const heel = palm * (1 - smooth(0.012, 0.03, Math.abs(T.Z + 0.105))) * smooth(0.72, 0.75, ax) * (1 - smooth(0.8, 0.83, ax));
    const cal = clamp(Math.max(pads, thumb, heel * 0.8)) * hand;
    if (cal > 0.02) {
      T.r += (198 - T.r) * 0.32 * cal; T.g += (172 - T.g) * 0.32 * cal; T.b += (148 - T.b) * 0.32 * cal;
      T.h += 0.0005 * cal * (0.7 + 0.6 * n2); T.rough = mix(T.rough, 0.85, cal);
    }
    // twine grooves: fine pale-edged dark lines across the finger pads, every few mm, broken
    if (palm > 0.2 && ax > 0.8) {
      const g = Math.abs(Math.sin((T.X * 1.7 + T.Z * 0.6) / 0.0042 * Math.PI));
      const k = (1 - smooth(0, 0.18, g)) * palm * smooth(0.45, 0.7, noise3(T.X * 120, T.Y * 120, T.Z * 120 + 3)) * hand;
      T.r *= 1 - 0.28 * k; T.g *= 1 - 0.3 * k; T.b *= 1 - 0.3 * k; T.h -= 0.00025 * k;
    }
    // age spots on the backs of the hands and the wrists: small, few, a soft brown
    if (back > 0.3) {
      const c = cells3(T.X, T.Y, T.Z, 0.013, 77);
      if (c.id < 0.25) {
        const r = 0.0012 + 0.0018 * c.id / 0.25;
        const k = (1 - smooth(r * 0.4, r, c.d)) * back * 0.26;
        T.r *= 1 - 0.4 * k; T.g *= 1 - 0.52 * k; T.b *= 1 - 0.62 * k;
      }
    }
    // (at 967e7f9e the hand still read yellow-olive beside his red-brown face: the source's hand is paler and greener) warm
    // and deepen it toward his face's weathered brown, the backs (sun) more than the palms
    // (M4 w8: at be6c5f8a the hands read orange beside his face: an old man's hands are duller, a little greyer and pinker at the
    //  knuckles, the backs mottled.) Take a third of the colour out toward its own grey, a touch darker
    {
      const k = hand * (0.6 + 0.4 * back);
      T.r *= 1 - 0.04 * k; T.g *= 1 - 0.07 * k; T.b *= 1 - 0.08 * k;
      // (M4 w15 round 2: at 24c730a4 the sheet's hand was an olive grey, 115/96/75 against his face's 94/74/58, and filmed as a
      //  thin grey glove. Half the grey of w8, a little darker, and the warmth back toward his face's red-brown, the backs more)
      const l = 0.3 * T.r + 0.59 * T.g + 0.11 * T.b, d = 0.16 * hand;
      T.r = mix(T.r, l * 1.1, d) * (1 - 0.08 * hand); T.g = mix(T.g, l * 0.97, d) * (1 - 0.08 * hand); T.b = mix(T.b, l * 0.9, d) * (1 - 0.08 * hand);
      const wk = hand * (0.5 + 0.5 * back);
      T.r *= 1 + 0.06 * wk; T.g *= 1 - 0.01 * wk; T.b *= 1 - 0.06 * wk;
      const mot = noise3(T.X * 160, T.Y * 160, T.Z * 160);
      const m = back * hand * 0.1 * (mot - 0.5);
      T.r *= 1 + m; T.g *= 1 + m * 1.3; T.b *= 1 + m * 1.4;
    }
    // (M4 w15 round 2) the fingers apart: each finger's sides, where it meets the next (in the bind frame the fingers lie along
    // X, side by side in Z, so a side faces +-Z), a shade darker and redder (the shadow and the blood between the fingers), so a
    // hand at rest reads as four fingers and not a mitten
    if (ax > 0.785) {
      const sd = smooth(0.35, 0.8, Math.abs(T.nz)) * smooth(0.785, 0.805, ax) * hand;
      T.r *= 1 - 0.07 * sd; T.g *= 1 - 0.15 * sd; T.b *= 1 - 0.15 * sd; T.ao *= 1 - 0.3 * sd;
    }
    if (!H) return;
    const L = H[Math.sign(T.X)];
    if (!L) return;
    const q = [T.X, T.Z];
    // tendons: raised ridges, a little paler, fanning from the wrist to the knuckles; the old hand's skin thin over them
    if (back > 0.2) {
      let td = 1;
      for (const s of L.tendons) td = Math.min(td, segD(q, s.a, s.b));
      const ridge = (1 - smooth(0.0011, 0.0034, td)) * back * hand;
      if (ridge > 0) { T.h += 0.0007 * ridge; T.r *= 1 + 0.035 * ridge; T.g *= 1 + 0.03 * ridge; T.b *= 1 + 0.03 * ridge; }
      // the hollows between them
      const hol = smooth(0.0035, 0.007, td) * (1 - smooth(0.007, 0.011, td)) * back * hand;
      T.h -= 0.0003 * hol; T.ao *= 1 - 0.12 * hol;
      // veins: raised, blue-grey under the skin, wandering from the wrist
      let vd = 1;
      for (const [a, b] of L.veins) vd = Math.min(vd, segD(q, a, b));
      const vein = (1 - smooth(0.0009, 0.0026, vd)) * back * hand * (0.7 + 0.3 * n);
      if (vein > 0) { T.h += 0.0006 * vein; T.r *= 1 - 0.13 * vein; T.g *= 1 - 0.08 * vein; T.b *= 1 + 0.03 * vein; }
    }
    // nails: on the back of each finger's end, pale and ridged lengthwise, the free edge yellowed
    // (M4 w15 round 2: at 24c730a4 each nail was a narrow chalk-white stripe, 3-4 texels of a 25-texel finger, brighter than
    //  anything on him and with no fold round it. Now the plate is his own skin lifted and pinked (the flesh under it shows), as
    //  wide as the fingertip's top (it no longer fades out where the tip curves away), a paler half-moon at its root, a darker
    //  fold of skin round its root and sides, and a little sheen)
    if (back > 0.02) {
      const backN = smooth(-0.05, 0.3, T.ny);
      for (const nl of L.nails) {
        const len = Math.hypot(nl.d[0], nl.d[2]) || 0.02, dir = [nl.d[0] / len, nl.d[2] / len];
        const rel = [T.X - nl.e[0], T.Z - nl.e[2]];
        const a = rel[0] * dir[0] + rel[1] * dir[1], b = rel[0] * -dir[1] + rel[1] * dir[0];
        const L0 = len * 0.25, L1 = len * 0.95, hw = 0.0063;
        if (a < L0 - 0.003 || a > L1 + 0.002 || Math.abs(b) > hw + 0.0025) continue;
        const k = (1 - smooth(hw * 0.78, hw, Math.abs(b))) * smooth(L0 - 0.0008, L0 + 0.0012, a) * (1 - smooth(L1 - 0.0012, L1, a)) * backN;
        // the fold of skin round the root and the sides, a soft darker band just outside the plate
        const fold = Math.max(
          (1 - smooth(0, 0.0013, Math.abs(a - (L0 - 0.0006)))) * (1 - smooth(hw * 0.8, hw + 0.001, Math.abs(b))),
          (1 - smooth(0, 0.0009, Math.abs(Math.abs(b) - hw * 0.98))) * smooth(L0 - 0.001, L0 + 0.002, a) * (1 - smooth(L1 - 0.003, L1, a)),
        ) * backN * hand;
        if (fold > 0) { T.r *= 1 - 0.22 * fold; T.g *= 1 - 0.28 * fold; T.b *= 1 - 0.26 * fold; T.ao *= 1 - 0.2 * fold; }
        if (k <= 0) continue;
        const ridges = 0.5 + 0.5 * Math.sin(b / 0.0009 * Math.PI);
        const free = smooth(L1 - 0.004, L1 - 0.0015, a), moon = (1 - smooth(L0 + 0.001, L0 + 0.0035, a)) * (1 - smooth(hw * 0.3, hw * 0.75, Math.abs(b)));
        const rd = 0.95 + 0.05 * ridges;
        const plate = [Math.min(235, T.r * 1.22 + 16), Math.min(225, T.g * 1.1 + 12), Math.min(220, T.b * 1.14 + 14)];
        const col = [mix(mix(plate[0], plate[0] + 14, moon), 206, free) * rd, mix(mix(plate[1], plate[1] + 16, moon), 192, free) * rd, mix(mix(plate[2], plate[2] + 16, moon), 168, free) * rd];
        T.r = mix(T.r, col[0], 0.85 * k); T.g = mix(T.g, col[1], 0.85 * k); T.b = mix(T.b, col[2], 0.85 * k);
        T.h += 0.0003 * k; T.rough = mix(T.rough, 0.38, k);
      }
    }
  };
}

/* ================================================================== modelled detail (M4 w5 look: "Brea's level") */

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
/** The skeleton's joints in the bind frame, kept by the body hook (it runs before the outfit) for the hand's twine. */
const BIND = { joints: null, dy: 0 };
/** A small seeded random stream (deterministic). */
function rand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Knotted knuckles, in the mesh: every finger joint of both hands swells (the big knuckles on the back of the hand most,
 * then the middle joints, the end joints least), each only on the vertices of its own finger. Runs before the kit makes
 * the normals again (lib/human.mjs `shapeBody`).
 */
const FILL = 0.3;
/**
 * (M4 w19) The same hand work for another person (Guild Matron Ansel, ../../saltrow/lib/ansel.mjs): her hands are smaller and
 * sit nearer the body in the bind frame. `xKnuckle` / `xSlim`: the |X| past which a vertex is in the hand for the swelling /
 * the slimming; `rK` the knuckles' reach as a share of his; `amp` the swell in game mm (big knuckles, middle joints, end
 * joints, the thumb's two); `slim` how far the hand's flesh is drawn in; `keep`: hold the joints for his own paint. The
 * defaults are his, so his hands build as before.
 */
export function knottedKnuckles({ xKnuckle = 0.74, xSlim = 0.66, rK = 1, amp = [2.4, 2.2, 1.4, 2.0, 1.3], slim = 0.1, keep = true } = {}) {
  return (prim, { mm, joints, dy }) => {
    const Pa = prim.getAttribute('POSITION'), Na = prim.getAttribute('NORMAL'), Ja = prim.getAttribute('JOINTS_0'), Wa = prim.getAttribute('WEIGHTS_0');
    const pos = Float32Array.from(Pa.getArray()), nrm = Na.getArray();
    const names = joints.map((j) => j.getName());
    const idx = (n) => names.indexOf(n);
    const at = (n) => { const w = joints[idx(n)].getWorldMatrix(); return [w[12], w[13] - dy, w[14]]; };
    const K = [];
    for (const s of ['l', 'r']) {
      for (const f of ['index', 'middle', 'ring', 'pinky']) {
        K.push({ c: at(`${f}_01_${s}`), r: 0.016 * rK, a: mm(amp[0]), back: 0.8, fam: new Set([idx(`${f}_01_${s}`), idx(`hand_${s}`)]) });
        K.push({ c: at(`${f}_02_${s}`), r: 0.012 * rK, a: mm(amp[1]), back: 0.35, fam: new Set([idx(`${f}_01_${s}`), idx(`${f}_02_${s}`)]) });
        K.push({ c: at(`${f}_03_${s}`), r: 0.0095 * rK, a: mm(amp[2]), back: 0.35, fam: new Set([idx(`${f}_02_${s}`), idx(`${f}_03_${s}`)]) });
      }
      K.push({ c: at(`thumb_02_${s}`), r: 0.013 * rK, a: mm(amp[3]), back: 0.4, fam: new Set([idx(`thumb_01_${s}`), idx(`thumb_02_${s}`)]) });
      K.push({ c: at(`thumb_03_${s}`), r: 0.01 * rK, a: mm(amp[4]), back: 0.4, fam: new Set([idx(`thumb_02_${s}`), idx(`thumb_03_${s}`)]) });
    }
    const j4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0];
    let moved = 0;
    for (let i = 0; i < Pa.getCount(); i++) {
      const x = pos[i * 3];
      if (Math.abs(x) < xKnuckle) continue;
      Ja.getElement(i, j4); Wa.getElement(i, w4);
      let top = 0; for (let k = 1; k < 4; k++) if (w4[k] > w4[top]) top = k;
      const jt = j4[top];
      let push = 0;
      for (const q of K) {
        if (!q.fam.has(jt)) continue;
        const d = Math.hypot(x - q.c[0], pos[i * 3 + 1] - q.c[1], pos[i * 3 + 2] - q.c[2]);
        if (d >= q.r) continue;
        const f = (1 - (d / q.r) ** 2) ** 2;
        const ny = nrm[i * 3 + 1];
        push = Math.max(push, q.a * f * ((1 - q.back) + q.back * smooth(-0.3, 0.6, ny)));
      }
      if (push <= 0) continue;
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += nrm[i * 3 + k] * push;
      moved++;
    }
    // (M4 w8: at be6c5f8a the hands read blocky and oversized beside Brea's.) Slimmer: each hand's flesh is drawn in by 10 %
    // toward the line from the wrist to the middle knuckle (across the hand and through it, not along it, so the finger joints
    // still bend where the bones do)
    let slimN = 0;
    for (const s of ['l', 'r']) {
      const fam = new Set(names.map((n, k) => (n === `hand_${s}` || new RegExp(`^(index|middle|ring|pinky|thumb)_0[123]_${s}$`).test(n) ? k : -1)).filter((k) => k >= 0));
      const w0 = at(`hand_${s}`), m0 = at(`middle_01_${s}`), ax = V.norm(V.sub(m0, w0));
      for (let i = 0; i < Pa.getCount(); i++) {
        if (Math.abs(pos[i * 3]) < xSlim || Math.sign(pos[i * 3]) !== Math.sign(w0[0])) continue;
        Ja.getElement(i, j4); Wa.getElement(i, w4);
        let wh = 0; for (let k = 0; k < 4; k++) if (fam.has(j4[k])) wh += w4[k];
        if (wh <= 0.01) continue;
        const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], d = V.sub(p, w0), along = V.dot(d, ax);
        const q = V.add(w0, V.mul(ax, along)), k = 1 - slim * Math.min(1, wh) * smooth(-0.01, 0.025, along);
        for (let c = 0; c < 3; c++) pos[i * 3 + c] = q[c] + (p[c] - q[c]) * k;
        slimN++;
      }
    }
    // (M4 w16 round 4: filmed at 979e8970 (F77-hands) his fingertips' corners read blocky: each end bone is a box of about
    //  30 vertices, its cross-section a rounded square with corners 10 mm out where its sides are 8-9, and its end a flat cap.)
    // Each finger's end bone is rounded, in its own frame (along it from the last joint; across it the side and the back): a
    // vertex further out than an ellipse through the cross-section's sides (and, over the last part, a dome closing it, so the
    // tip is round) is drawn in to it, softly. No vertex is added or taken away
    let tips = 0;
    for (const s of ['l', 'r']) {
      for (const [f, seg] of ['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((f) => [[f, 3], [f, 2]])) {
        if (f === 'thumb' && seg === 2) continue;
        const jb = idx(`${f}_0${seg}_${s}`), a = at(seg === 3 ? `${f}_02_${s}` : `${f}_01_${s}`), c = at(`${f}_0${seg}_${s}`);
        const ax = V.norm(V.sub(c, a));
        const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const sv = V.norm(V.sub(up, V.mul(ax, V.dot(up, ax)))), cv = V.cross(ax, sv);
        const vs = [];
        for (let i = 0; i < Pa.getCount(); i++) {
          Ja.getElement(i, j4); Wa.getElement(i, w4);
          let top = 0; for (let k = 1; k < 4; k++) if (w4[k] > w4[top]) top = k;
          if (j4[top] !== jb) continue;
          const d = V.sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], c);
          vs.push({ i, t: V.dot(d, ax), u: V.dot(d, sv), v: V.dot(d, cv) });
        }
        if (vs.length < 8) continue;
        // the cross-section's middle and its half-widths, from the shaft (the end bone's first half)
        const tEnd = Math.max(...vs.map((q) => q.t));
        const shaft = vs.filter((q) => q.t < tEnd * 0.6);
        const uc = shaft.reduce((m, q) => m + q.u, 0) / shaft.length, vc = shaft.reduce((m, q) => m + q.v, 0) / shaft.length;
        const half = (key, other) => {
          const o = shaft.map((q) => Math.abs(q[other] - (other === 'u' ? uc : vc))), om = Math.max(...o);
          const sel = shaft.filter((q, k) => o[k] < 0.5 * om).map((q) => Math.abs(q[key] - (key === 'u' ? uc : vc)));
          return sel.length ? Math.max(...sel) : Math.max(...shaft.map((q) => Math.abs(q[key] - (key === 'u' ? uc : vc))));
        };
        const Ru = half('u', 'v'), Rv = half('v', 'u');
        const L = Math.min(Ru, Rv) * 1.15, t0 = tEnd - L;
        for (const q of vs) {
          const du = (q.u - uc) / Ru, dv = (q.v - vc) / Rv, r = Math.hypot(du, dv);
          // the pad (the palm's side: down in the bind frame) keeps its place, so a closed hand's grip is as it was
          const off = V.add(V.mul(sv, q.u - uc), V.mul(cv, q.v - vc)), ol = Math.hypot(...off) || 1;
          if (f !== 'thumb' && -off[1] / ol > 0.35) continue;
          // across: a corner past the ellipse (r 1.08) comes in to it; over the end bone's last part a dome closes it
          let lim = 1.08;
          if (seg === 3 && q.t > t0) lim = Math.min(lim, Math.max(0.35, 1.08 * Math.sqrt(Math.max(0, 1 - ((q.t - t0) / L) ** 2))));
          // (round 5: the thumb's end is flat across, so clamping alone left a wedge: over its last part its section is now
          //  filled out to the dome too, not only cut in to it, so it ends round)
          //  (its pad, toward the middle finger's root, keeps its place: it holds the roll; FILL of the way, as the full fill
          //  moved the hand's simplified skin so the thumb's pad stood 3.4 mm off the roll)
          const padW = f === 'thumb' ? (() => { const m = V.sub(at(`middle_01_${s}`), c), pd = V.norm(V.sub(m, V.mul(ax, V.dot(m, ax)))); return V.dot(off, pd) / ol; })() : 0;
          const fill = f === 'thumb' && seg === 3 && q.t > t0 && r > 0.05 && r < lim && padW < -0.1;
          if (r <= lim && !fill) continue;
          const k = fill ? mix(1, lim / r, FILL) : lim / r;
          const nu = uc + du * k * Ru, nv = vc + dv * k * Rv;
          const P0 = V.add(c, V.add(V.mul(ax, q.t), V.add(V.mul(sv, nu), V.mul(cv, nv))));
          pos[q.i * 3] = P0[0]; pos[q.i * 3 + 1] = P0[1]; pos[q.i * 3 + 2] = P0[2];
          tips++;
        }
      }
    }
    // then the backs of the four fingers' two outer bones are relaxed toward their neighbours (two passes, half way; the pads
    // and their sides kept), so the corners of their boxes round off in silhouette too (welded by place: a seam's copies move
    // together)
    {
      const key = (i) => `${pos[i * 3].toFixed(5)},${pos[i * 3 + 1].toFixed(5)},${pos[i * 3 + 2].toFixed(5)}`;
      const weld = new Map(), wid = new Int32Array(Pa.getCount());
      for (let i = 0; i < Pa.getCount(); i++) { const k = key(i); if (!weld.has(k)) weld.set(k, weld.size); wid[i] = weld.get(k); }
      const nb = Array.from({ length: weld.size }, () => new Set());
      const ix = prim.getIndices().getArray();
      for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const a = wid[ix[t + e]], b = wid[ix[t + (e + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
      const fingerB = new Set(names.map((n, k) => (/^(index|middle|ring|pinky)_0[23]_[lr]$/.test(n) ? k : -1)).filter((k) => k >= 0));
      // (round 5: filmed at 08a6e8fd the thumb's tip still came to a wedge: its end bone was left out of this pass. Its back
      //  and sides now relax too, the pad kept: the pad faces from the thumb's line toward the middle finger's root)
      const thumbPad = {};
      for (const s of ['l', 'r']) {
        const a = at(`thumb_02_${s}`), b = at(`thumb_03_${s}`), m = at(`middle_01_${s}`), ax = V.norm(V.sub(b, a)), to = V.sub(m, a);
        thumbPad[idx(`thumb_03_${s}`)] = V.norm(V.sub(to, V.mul(ax, V.dot(to, ax))));
      }
      const movable = new Set(), first = new Int32Array(weld.size).fill(-1);
      for (let i = 0; i < Pa.getCount(); i++) {
        if (first[wid[i]] < 0) first[wid[i]] = i;
        Ja.getElement(i, j4); Wa.getElement(i, w4);
        let top = 0; for (let k = 1; k < 4; k++) if (w4[k] > w4[top]) top = k;
        const pad = thumbPad[j4[top]];
        if (pad) { if (nrm[i * 3] * pad[0] + nrm[i * 3 + 1] * pad[1] + nrm[i * 3 + 2] * pad[2] > 0.25) continue; movable.add(wid[i]); continue; }
        if (!fingerB.has(j4[top])) continue;
        // the back and the upper sides only (the hand palm down in the bind frame): the pads and their sides keep the grip
        if (nrm[i * 3 + 1] < 0.1) continue;
        movable.add(wid[i]);
      }
      const P0 = new Float32Array(weld.size * 3);
      for (let w = 0; w < weld.size; w++) for (let c = 0; c < 3; c++) P0[w * 3 + c] = pos[first[w] * 3 + c];
      for (let pass = 0; pass < 2; pass++) {
        const nx = new Float32Array(P0);
        for (const w of movable) {
          const n = nb[w]; if (n.size < 3) continue;
          const m = [0, 0, 0]; for (const q of n) for (let c = 0; c < 3; c++) m[c] += P0[q * 3 + c] / n.size;
          for (let c = 0; c < 3; c++) nx[w * 3 + c] = P0[w * 3 + c] + 0.5 * (m[c] - P0[w * 3 + c]);
        }
        P0.set(nx);
      }
      for (let i = 0; i < Pa.getCount(); i++) if (movable.has(wid[i])) for (let c = 0; c < 3; c++) pos[i * 3 + c] = P0[wid[i] * 3 + c];
      tips += movable.size;
    }
    knottedKnuckles.tips = tips;
    Pa.setArray(pos);
    knottedKnuckles.moved = moved;
    knottedKnuckles.slim = slimN;
    if (keep) { BIND.joints = joints; BIND.dy = dy; }
  };
}

/**
 * The years cut deep (paint on the skin sheet, height and shade): five long forehead furrows, two deep frown lines, the
 * fold of a heavy lid over each eye, two bags under each, a fan of crow's feet, a deep fold from the nose's wing to past
 * the mouth corner, long creases down the cheeks into the beard; weathered red on the nose and the cheekbones, and fine
 * crepe on the old skin. Lines are placed in X and Y on the front of the face (Z only gates the front).
 */
export function oldFace() {
  return ({ L, eyes }) => {
    const ey = (eyes[0][1] + eyes[1][1]) / 2, ez = (eyes[0][2] + eyes[1][2]) / 2;
    const tip = L.noseTip, mouthY = L.upperLip[1] - 0.012, browY = L.brow[1];
    const lines = [];
    const add = (pts, w, depth, dark, broken = 0) => { for (let i = 0; i + 1 < pts.length; i++) lines.push({ a: pts[i], b: pts[i + 1], w, depth, dark, broken }); };
    // (M4 w20 fix round, the judge at cf3e8ebb, F77-profile: "his brow wrinkles still read as drawn-on scribbles". Edge on in
    //  profile a 1.1 mm deep cut, 0.3 dark, is a dark scribble on the brow's curve: the forehead's lines now wider and half as
    //  deep, a third lighter and more broken, the frown's two folds the same)
    for (let i = 0; i < 5; i++) {
      const y = browY + 0.017 + i * 0.0092, wv = (i % 2 ? 1 : -1) * 0.0018;
      add([[-0.058, y - 0.006], [-0.034, y + wv], [-0.012, y - 0.001], [0.012, y + 0.0012 - wv], [0.034, y - wv], [0.058, y - 0.005]], 0.0032 - i * 0.0002, 0.0005, 0.2, 0.45);
    }
    for (const sx of [1, -1]) {
      add([[sx * 0.0065, browY - 0.004], [sx * 0.0085, browY + 0.008], [sx * 0.0105, browY + 0.019]], 0.0028, 0.0006, 0.24, 0.2);
      const e = eyes[sx > 0 ? 0 : 1];
      // the heavy lid's fold: a dark line where the skin above hangs over the lid
      add([[e[0] - sx * 0.017, e[1] + 0.006], [e[0] - sx * 0.006, e[1] + 0.0105], [e[0] + sx * 0.008, e[1] + 0.0105], [e[0] + sx * 0.02, e[1] + 0.004], [e[0] + sx * 0.026, e[1] - 0.001]], 0.0022, 0.001, 0.42);
      // bags
      // (M4 w20, beside Brea's face at the same lens (F77-face, F77-breaface at 813b8c22): the plainest thing that still marked
      //  his face as painted was these two crescents under each eye, dark and sharp as charcoal (0.9 mm deep, so the sheet's
      //  curvature pass darkened them again). Now each is a wide shallow fold, about half as dark, broken in places, the skin
      //  rolled over it a little lighter: a bag of skin, not a line drawn round the eye)
      add([[e[0] - sx * 0.014, e[1] - 0.0125], [e[0] + sx * 0.002, e[1] - 0.0165], [e[0] + sx * 0.018, e[1] - 0.012]], 0.0032, 0.00035, 0.14, 0.3);
      add([[e[0] - sx * 0.01, e[1] - 0.021], [e[0] + sx * 0.006, e[1] - 0.0245], [e[0] + sx * 0.022, e[1] - 0.019]], 0.003, 0.0003, 0.1, 0.4);
      // crow's feet: a fan of four from the eye's outer corner
      // (M4 w7 check: in profile they read as four dark parallel scratches: softer, wider, broken, of different lengths)
      for (const [dyf, ln] of [[0.013, 0.8], [0.005, 1], [-0.004, 0.9], [-0.013, 0.7]]) add([[e[0] + sx * 0.022, e[1] + dyf * 0.15], [e[0] + sx * 0.032, e[1] + dyf * 0.6], [e[0] + sx * mix(0.032, 0.042, ln), e[1] + dyf * mix(0.6, 1, ln)]], 0.0022, 0.00028, 0.12, 0.5);
      // the deep fold from the nose's wing past the mouth corner (the beard takes its lower half)
      add([[sx * 0.019, tip[1] + 0.002], [sx * 0.03, tip[1] - 0.018], [sx * 0.038, mouthY - 0.004], [sx * 0.041, mouthY - 0.022]], 0.0048, 0.0017, 0.34);
      // long creases down the cheeks
      // (at 53bf18f7 these read as two painted slashes: soft and shallow now, broken)
      add([[sx * 0.051, ey - 0.032], [sx * 0.055, ey - 0.05], [sx * 0.058, mouthY]], 0.0034, 0.0007, 0.1, 0.5);
    }
    // the bridge's root: two short lines across, where a hooked nose meets the brow
    add([[-0.009, ey + 0.004], [0.009, ey + 0.0045]], 0.0014, 0.0006, 0.22);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const s of lines) for (const p of [s.a, s.b]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const zFront = ez - 0.06;
    const deep = (T) => {
      if (T.Z < zFront || T.nz < 0.05 || T.X < x0 - 0.006 || T.X > x1 + 0.006 || T.Y < y0 - 0.006 || T.Y > y1 + 0.006) return;
      // (M4 w15: next to Brea, close up, the lines read as painted charcoal strokes, the bags under the eyes as dark stripes.)
      // A crease is a soft shade with no hard core, about half as dark, and the skin rolled over it just above catches the
      // light (a faint lighter band), so each reads as a fold in the skin and not as a line drawn on it
      let best = 0, dk = 0, dp = 0, lift = 0;
      for (const s of lines) {
        const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], px = T.X - s.a[0], py = T.Y - s.a[1];
        const t = clamp((px * ax + py * ay) / (ax * ax + ay * ay));
        const ox = px - ax * t, oy = py - ay * t, d = Math.hypot(ox, oy);
        const brk = s.broken ? 1 - s.broken * smooth(0.55, 0.75, noise3(T.X * 90, T.Y * 90, 4.1)) : 1;
        if (oy > 0) lift = Math.max(lift, brk * smooth(s.w * 0.5, s.w * 1.1, d) * (1 - smooth(s.w * 1.4, s.w * 2.6, d)) * Math.min(1, s.dark * 3));
        let k = 1 - smooth(0, s.w * 1.15, d);
        k = k * k * (3 - 2 * k) * brk;
        if (k <= 0) continue;
        if (k > best) { best = k; dk = s.dark * 0.55; dp = s.depth; }
      }
      if (lift > 0) { const g = 1 + 0.07 * lift * (1 - best); T.r *= g; T.g *= g; T.b *= g; T.h += 0.0002 * lift; }
      if (best <= 0) return;
      const f = 1 - best * dk;
      T.r *= f; T.g *= f; T.b *= f; T.h -= best * dp; T.ao *= 1 - best * dk * 0.6;
    };
    // fine crepe over the cheeks, the temples and under the eyes
    const crepe = (T) => {
      if (T.Y < mouthY - 0.02 || T.Y > browY + 0.07 || Math.abs(T.X) > 0.085 || T.Z < zFront) return;
      const n = noise3(T.X * 900, T.Y * 1500, T.Z * 900), m = noise3(T.X * 60, T.Y * 60, T.Z * 60 + 2);
      T.h += (n - 0.5) * 0.00022 * (0.5 + m);
      T.rough = mix(T.rough, 0.7, 0.3);
    };
    // (M4 w23 fix round: filmed at 29c1886f, F77-face, his forehead and cheeks read sunburnt red beside Brea's brown. Three
    //  warm zones stacked there: this layer's weathered red on the nose and cheekbones (red up 7-8 %, green and blue down 5-10 %)
    //  and the kit's forehead zone (npc/lib/human.mjs: red 1.05, green 0.93, blue 0.9, made for a source's olive forehead; his
    //  oneSkin has taken that olive away already). The weathering at half its strength, the kit's forehead zone two thirds
    //  undone over his forehead, so his skin reads brown with a little weather in it, not red)
    // (and under each eye a grey-purple patch: the bags' shade on the sheet's own cooler under-eye skin. Warmed to his skin
    //  there, and a little lighter)
    const weather = colourZones([
      { at: [0, tip[1] + 0.004, tip[2] - 0.004], s: [0.014, 0.016, 0.02], gain: [1.04, 0.965, 0.95] },
      { at: [L.cheekL[0], L.cheekL[1] + 0.006, L.cheekL[2]], s: [0.02, 0.016, 0.022], gain: [1.035, 0.975, 0.965] },
      { at: [L.cheekR[0], L.cheekR[1] + 0.006, L.cheekR[2]], s: [0.02, 0.016, 0.022], gain: [1.035, 0.975, 0.965] },
      { at: [0, 1.71, 0.075], s: [0.06, 0.032, 0.06], gain: [0.968, 1.045, 1.07] },
      ...eyes.map((e) => ({ at: [e[0], e[1] - 0.018, e[2] + 0.004], s: [0.016, 0.008, 0.016], gain: [1.08, 1.04, 0.95] })),
    ]);
    // (M4 w7 check at 508d62b6: a pink-white flat patch of hair sat above his ear in profile. The kit paints the hair under a
    //  wrap's hem as tight coils, made for dark curly hair; on grey over his red-brown skin it reads as pink-white noise with
    //  a ragged edge.) On the sides and back of his head, above eye level, the coil paint is taken off (back to the bare
    //  skin's own tone) and short straight grey hair is painted instead: fine strands combed back and a little down, the
    //  scalp's darker skin between them, its edge a soft, broken line (above the ear, a thin sideburn in front of it, lower at
    //  the nape)
    const earTop = 1.671;
    // (green test at iteration b: the patch is not the kit's hair paint at all. It is the source character's own skin tone
    //  there, pale where its scalp was, which every layer is built on: paint over it with his own skin.) Where his hair
    //  starts: at the ear's top above it, a thin sideburn in front of it, lower at the nape behind it
    const hairlineY = (X, Z) => {
      const front = smooth(0.0, ez - 0.03, Z), back = smooth(-0.045, -0.09, Z);
      const y = mix(mix(earTop - 0.002, ey + 0.026, front), 1.615, back);
      return y + 0.004 * (noise3(X * 70, Z * 70, 3.3) - 0.5);
    };
    const toneC = hexRGB(TAVO_TONE);
    const temple = (T) => {
      if (T.Y < 1.585 || T.Y > 1.78 || Math.abs(T.X) > 0.11) return;
      // (iteration c: a pale fleck was left at the temple's front, by the wrap's edge, over the brow's outer end) up there the
      // source's pale tone is pulled to his own skin, as a gain on what is painted, so the lines over it stay
      // (and past the brow's outer end a little lower: a fleck sat there, beside the brow's tail)
      if ((T.Y > ey + 0.02 || (T.Y > ey + 0.006 && Math.abs(T.X) > 0.06)) && T.Z > ez - 0.04 && T.Z < ez + 0.025) {
        const pale = Math.max(smooth(100, 125, (T.br + T.bg + T.bb) / 3), smooth(105, 135, (T.r + T.g + T.b) / 3));
        if (pale > 0) { const l = (T.r + T.g + T.b) / 3 / 92; T.r = mix(T.r, toneC[0] * Math.min(1, l), pale); T.g = mix(T.g, toneC[1] * Math.min(1, l), pale); T.b = mix(T.b, toneC[2] * Math.min(1, l), pale); }
      }
      if (T.Z > ez - 0.012) return;
      // the sides and back of the head, softly (the face in front and the neck below keep their own paint)
      const w = smooth(1.585, 1.615, T.Y) * (1 - smooth(ez - 0.034, ez - 0.018, T.Z)) * (T.Y > ey + 0.024 ? 1 : 1 - smooth(ez - 0.05, ez - 0.03, T.Z));
      if (w <= 0) return;
      const onEar = Math.abs(T.X) > 0.0715 && T.Z > -0.056 && T.Z < 0.01 && T.Y < earTop + 0.002;
      const n = 0.93 + 0.12 * noise3(T.X * 40, T.Y * 40, T.Z * 40 + 7);
      T.r = mix(T.r, toneC[0] * n, w); T.g = mix(T.g, toneC[1] * n, w); T.b = mix(T.b, toneC[2] * n, w);
      if (onEar) return;
      const y0 = hairlineY(T.X, T.Z);
      const cov = smooth(y0 - 0.002, y0 + 0.006, T.Y) * w;
      if (cov <= 0) return;
      // strands: long along the arc round the head (combed back), fine across it
      const arc = Math.atan2(T.X, T.Z) * 0.09;
      const s = T.Y + 0.35 * Math.abs(arc);
      const st = noise3(arc * 70, s * 1700, 5.1), st2 = noise3(arc * 30, s * 600, 8.2);
      const strand = smooth(0.42, 0.7, st) * (0.6 + 0.4 * st2);
      // the hairline itself is broken: single hairs and gaps, not one edge
      const edge = cov < 1 ? smooth(0.5, 0.7, noise3(T.X * 900, T.Y * 900, T.Z * 900) + 0.35 * cov) : 1;
      const k = cov * edge;
      // (iteration a: a grey of 150 went pink-white: the kit's form shading after the layers darkens green and blue more than
      //  red where the occlusion is low, as under the wrap's hem. The hair is a darker neutral grey, and it keeps the
      //  occlusion up, as the kit's own hair does, so the shading does not turn it pink)
      const scalp = [toneC[0] * 0.8, toneC[1] * 0.78, toneC[2] * 0.78];
      const grey = [112, 110, 106];
      const c = [mix(scalp[0], grey[0], strand), mix(scalp[1], grey[1], strand), mix(scalp[2], grey[2], strand)];
      T.r = mix(T.r, c[0], k); T.g = mix(T.g, c[1], k); T.b = mix(T.b, c[2], k);
      T.h += 0.00015 * strand * k; T.rough = mix(T.rough, 0.75, k);
      T.ao = mix(T.ao, Math.max(T.ao, 0.85), k);
    };
    // (M4 w16 round 4) the brow's own body under its cards: a soft grey along each brow (the kit's brow mass is off for him,
    // TAVO.brow: it lifts his hair grey to a pale pink band on his red-brown skin), with fine hair streaks combed the brow's
    // way and dark and light hairs in it, thinning at its edges and its tail, so the skin between the cards is brow, not bare
    const browBody = (T) => {
      const B = BROWS.b;
      if (!B || T.Z < zFront || T.nz < 0.05 || T.Y < browY - 0.03 || T.Y > browY + 0.03) return;
      for (const side of [1, -1]) {
        const b = B[side], xi = side > 0 ? b.x0 : b.x1, xo = side > 0 ? b.x1 : b.x0;
        const xa = Math.min(xi, xo), xb = Math.max(xi, xo);
        if (T.X < xa - 0.004 || T.X > xb + 0.004) continue;
        const xc = Math.max(xa, Math.min(xb, T.X)), f = (xc - xi) / (xo - xi);
        const { y, half } = b.line(xc);
        const hh = half * mix(1, 0.45, smooth(0.6, 1, f)) * 1.05;
        const dy = T.Y - y;
        const edgeN = 0.25 * (noise3(T.X * 700, T.Y * 700, 2.2) - 0.5);
        let body = (1 - smooth(hh * 0.45, hh * 1.15, Math.abs(dy) * (1 + edgeN))) * (1 - smooth(0, 0.0035, Math.max(xa - T.X, T.X - xb)));
        if (body <= 0) continue;
        // the comb: up and out at the inner end, along the brow in the middle, out and down at the tail
        const ang = mix(1.05, 0.12, smooth(0.04, 0.45, f)) - 0.32 * smooth(0.65, 1, f) - 0.2 * Math.max(0, dy / hh);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const along = side * T.X * ca + T.Y * sa, across = -side * T.X * sa + T.Y * ca;
        const hairN = noise3(across * 5200, along * 380, 6.1), hairN2 = noise3(across * 2100, along * 160, 3.7);
        const strand = smooth(0.35, 0.75, hairN);
        const dark = smooth(0.62, 0.72, hairN2);
        // (wave 18: filmed at 90887dfa the dark hairs (0.62) read as cracks between pale chips: 0.86, and the strands' spread
        //  0.93-1.06 (was 0.86-1.12), so the body is a soft grey with hair in it)
        body *= mix(0.8, 1, strand);
        // (after film at 9cd94629 the dark hairs still read as blue-grey dashes: 0.93, and a warmer grey)
        const v = mix(0.93, 1.06, strand) * mix(1, 0.93, dark) * (0.95 + 0.1 * noise3(T.X * 160, T.Y * 160, 8.4));
        // (round 5: filmed at 08a6e8fd the painted base read a little pink: 15 % of his red-brown skin through a warm grey,
        //  and at its soft edges more. The skin under it is first taken toward its own grey, then the brow's cooler grey goes
        //  over it, 95 %)
        const lum = 0.3 * T.r + 0.55 * T.g + 0.15 * T.b, dk = 0.8 * Math.min(1, body * 1.6);
        T.r = mix(T.r, lum, dk); T.g = mix(T.g, lum, dk); T.b = mix(T.b, lum, dk);
        // (M4 w20 fix round, the judge at cf3e8ebb, F77-face: "his brows are a grey smudge with pale flecks; hers are dark
        //  hair". An old man's brows stay darker than his beard: the body a dark warm grey, about 0.7 of what it was)
        const k = 0.95 * body;
        T.r = mix(T.r, 98 * v, k); T.g = mix(T.g, 92 * v, k); T.b = mix(T.b, 86 * v, k);
        T.h += 0.00012 * body * strand; T.rough = mix(T.rough, 0.72, body);
      }
    };
    // (wave 17 fix round: filmed at fb66d13f a grey strip of upright dark strokes showed between his moustache's root and
    //  his nose: the kit's straight-beard paint (lib/human.mjs beardLayer) lays its moustache band up to the nose in strands
    //  that run straight down, a mid grey under the white moustache, and only its lower part is under the mass. Here that
    //  strip is his moustache's roots instead: pale hairs fanning out and down from under the nose as the moustache's own,
    //  thinning out over 3-6 mm above the mass's top with a broken edge into the skin)
    const lipY = L.upperLip[1];
    const lipHair = (T) => {
      if (T.Z < zFront || T.nz < 0 || Math.abs(T.X) > 0.05 || T.Y < lipY || T.Y > tip[1]) return;
      const ax = Math.abs(T.X), ak = Math.min(1, ax / 0.045);
      const up = T.Y - (lipY + 0.012 - 0.01 * Math.pow(ak, 1.6));
      const reach = 0.003 + 0.003 * noise3(T.X * 300, 1.7, 4.2);
      const cov = (1 - smooth(reach * 0.35, reach, up)) * (1 - smooth(0.036, 0.05, ax));
      if (cov <= 0) return;
      const dy = tip[1] - T.Y, q = dy * 0.75 - ax * 0.66, along = dy * 0.66 + ax * 0.75;
      const strand = noise3(q * 900, along * 60, 2.4), hairy = smooth(0.25, 0.65, noise3(q * 2400, along * 140, 8.8) + 0.5 * cov - 0.25);
      const v = (0.8 + 0.14 * smooth(0.3, 0.8, strand)) * mix(0.9, 1, hairy);
      const k = cov * mix(0.55, 0.95, hairy);
      T.r = mix(T.r, 178 * v, k); T.g = mix(T.g, 172 * v, k); T.b = mix(T.b, 162 * v, k);
      T.h += 0.00008 * k * strand;
    };
    // (M4 w20 fix round, the judge at cf3e8ebb, beside Brea's face (F77-face, F77-breaface): "his skin is a flat orange-tan
    //  with lines drawn on; hers has freckles and warm-to-cool colour changes". A face is warmer where the blood is near (the
    //  nose, the cheeks, the ears) and cooler where it is thin or shaded (under the eyes, the temples, round the mouth and on
    //  the jaw), a little yellower on the forehead; over that a slow warm-cool mottle and, at his age, a few soft sun spots)
    // (M4 build-out 2 fix round, the blind judge on F77-face at f9ab95bd: "the forehead still carries a hard red-orange
    //  horizontal band that reads as sunburn or war paint". Filmed again at 554ba1b3 with the scattering's curvature capped (bank.js)
    //  the band stayed: it is here, this zone warmed the band between his brows and his wrap (red x1.03, blue x0.95) and the sun
    //  falls square on it. The forehead's thin skin over the bone is the coolest of the face: the zone now cools it, red x0.95,
    //  blue x1.05, a little taller so it covers the band to the wrap's hem)
    const zs = [{ at: [0, browY + 0.034, ez + 0.012], s: [0.05, 0.024, 0.04], gain: [0.95, 0.995, 1.05] }];
    for (const sx of [1, -1]) {
      const e = eyes[sx > 0 ? 0 : 1];
      zs.push({ at: [e[0] + sx * 0.003, e[1] - 0.019, e[2] + 0.004], s: [0.016, 0.007, 0.016], gain: [0.95, 0.96, 1.03] });
      zs.push({ at: [sx * 0.064, ey + 0.012, ez - 0.035], s: [0.012, 0.018, 0.02], gain: [0.95, 0.97, 1.03] });
      zs.push({ at: [sx * 0.018, tip[1] + 0.004, tip[2] - 0.016], s: [0.007, 0.008, 0.01], gain: [1.06, 0.95, 0.94] });
      zs.push({ at: [sx * 0.03, mouthY + 0.004, L.upperLip[2] - 0.012], s: [0.012, 0.012, 0.015], gain: [0.96, 0.99, 1.01] });
    }
    const coolWarm = colourZones(zs);
    const mottle = (T) => {
      if (T.Y < mouthY - 0.06 || T.Y > browY + 0.09 || Math.abs(T.X) > 0.095 || T.Z < zFront - 0.03) return;
      const w = 0.7 * (noise3(T.X * 55, T.Y * 55, T.Z * 55 + 3.3) - 0.5) + 0.3 * (noise3(T.X * 170, T.Y * 170, T.Z * 170 + 1.1) - 0.5);
      T.r *= 1 + 0.08 * w; T.g *= 1 + 0.015 * w; T.b *= 1 - 0.07 * w;
      // a few soft sun spots on the cheekbones, the temples and the forehead
      if (T.nz < 0.1 || Math.abs(T.X) > 0.08 || T.Y < tip[1] - 0.01) return;
      const c = cells3(T.X, T.Y, T.Z, 0.014, 87);
      if (c.id >= 0.16) return;
      const r = mix(0.0009, 0.002, c.id / 0.16), k = (1 - smooth(r * 0.35, r, c.d)) * 0.18 * (0.7 + 0.3 * noise3(T.X * 500, T.Y * 500, 3.7));
      T.r *= 1 - 0.45 * k; T.g *= 1 - 0.58 * k; T.b *= 1 - 0.7 * k;
    };
    // (the same judge: "his lips are a flat dark band; hers have shape and a highlight".) The lips (the source's own lip
    // colour marks where they are, as the kit's lipTone reads it): an old man's dusky rose, the lower lip's top in the upper
    // lip's shade, its full middle lit with a soft sheen and rolled forward a little in the height, its lower edge turning
    // under into a soft shade above the chin; the mouth's line a soft dark seam, fading at the corners; fine upright lines
    const lipC = [0, L.upperLip[1] - 0.011, L.upperLip[2] - 0.006];
    const lips = (T) => {
      const dx = T.X / 0.034, dy = (T.Y - lipC[1]) / 0.022, dz = (T.Z - lipC[2]) / 0.03, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1.6 || T.nz < -0.2) return;
      const red = T.sr ? (T.sr - T.sg) / T.sr : 0;
      const m = (1 - smooth(0.7, 1.35, d2)) * smooth(0.2, 0.32, red);
      const below = lipC[1] - T.Y, ax = Math.abs(T.X);
      // the seam: where the lips meet, about the lip mask's middle line
      const seam = (1 - smooth(0.0002, 0.0014, Math.abs(below - 0.0006 * (1 - smooth(0, 0.02, ax))))) * (1 - smooth(0.016, 0.026, ax)) * smooth(0.02, 0.2, m);
      if (m <= 0 && seam <= 0) return;
      const ly = clamp(below / 0.0095);
      const lower = smooth(-0.0004, 0.0012, below);
      const l = (T.r + T.g + T.b) / 3;
      // dusky rose from what is there (its own value kept), a little lighter than the flat band it was
      const tgt = [l * 1.22, l * 0.86, l * 0.84];
      let v = 1;
      if (lower > 0) v = mix(1, mix(0.86, 1.12, smooth(0.06, 0.42, ly)) * mix(1, 0.82, smooth(0.72, 1.05, ly)), lower);
      else v = mix(0.92, 1, smooth(0.008, 0.002, -below));
      const k = 0.7 * m;
      T.r = mix(T.r, tgt[0] * v, k); T.g = mix(T.g, tgt[1] * v, k); T.b = mix(T.b, tgt[2] * v, k);
      // the lower lip's sheen: lower roughness along its fullest part, and its roll in the height
      const hl = Math.exp(-Math.pow((ly - 0.4) / 0.17, 2)) * (1 - smooth(0.012, 0.022, ax)) * lower * m;
      T.rough = mix(T.rough, 0.3, 0.85 * hl);
      T.r *= 1 + 0.06 * hl; T.g *= 1 + 0.06 * hl; T.b *= 1 + 0.07 * hl;
      T.h += 0.00035 * Math.sin(Math.PI * ly) * lower * m;
      // fine upright lines on the lower lip
      const vl = (1 - smooth(0.05, 0.22, Math.abs(Math.sin(T.X / 0.0021 * Math.PI + 0.8 * noise3(T.X * 300, T.Y * 300, 2.6))))) * lower * m * smooth(0.15, 0.4, ly) * (1 - smooth(0.6, 0.9, ly));
      T.h -= 0.00006 * vl; T.r *= 1 - 0.05 * vl; T.g *= 1 - 0.06 * vl; T.b *= 1 - 0.06 * vl;
      if (seam > 0) { T.r *= 1 - 0.32 * seam; T.g *= 1 - 0.36 * seam; T.b *= 1 - 0.34 * seam; T.ao *= 1 - 0.3 * seam; T.h -= 0.0002 * seam; }
    };
    return [weather, coolWarm, mottle, crepe, deep, temple, browBody, lips, lipHair];
  };
}

/**
 * (M4 w16 round 4) An old man's neck, painted (height and shade on the skin sheet). Filmed at 48f5543a it read as a smooth
 * tube from the beard to the collar. Now: the two long neck muscles as cords from behind each ear down and in to the notch
 * over the breastbone, each a soft lit ridge with a shaded groove either side; the windpipe's bump at the front; three
 * loose creases across the front, wavering, a little lighter just above each; fine crepe all over; and the skin just above
 * the shirt's collar in its shade (the band sits on the neck, so the neck darkens where it meets it). Bind frame of the build
 * (the collar's band at about 1.485-1.5 m at the front, the chin at 1.55).
 */
/**
 * (M4 w16 round 5) His neck's shape in the mesh, not only in paint: filmed at 08a6e8fd the painted cords and windpipe barely
 * showed at F77-profile (a smooth tube). The same lines as the paint (oldNeck): the two long neck muscles stand out as cords
 * from behind each ear down and in to the notch, with a shallow groove beside each. (The windpipe's bump and the notch can
 * go in too, `apple` and `notch`, but they are off: at his front the beard and the collar cover them, and a 2.2 mm bump put
 * the band's front 0.4 mm into his neck.) The body's own vertices move along their normals (no triangles added);
 * the kit makes the normals again after, so the shapes catch the light. Fades out under the jaw (the beard's and the face's).
 */
export function oldNeckShape({ cord = 0.0042, groove = 0.0015, apple = 0, notch = 0 } = {}) {
  const cz0 = -0.026;
  const seg = (px, py, a, b) => {
    const ax = b[0] - a[0], ay = b[1] - a[1], t = clamp(((px - a[0]) * ax + (py - a[1]) * ay) / (ax * ax + ay * ay));
    return Math.hypot(px - (a[0] + ax * t), py - (a[1] + ay * t));
  };
  return (prim) => {
    const Pa = prim.getAttribute('POSITION'), Na = prim.getAttribute('NORMAL');
    const pos = Float32Array.from(Pa.getArray()), nrm = Na.getArray();
    let moved = 0;
    for (let i = 0; i < Pa.getCount(); i++) {
      const X = pos[i * 3], Y = pos[i * 3 + 1], Z = pos[i * 3 + 2];
      if (Y < 1.465 || Y > 1.565 || Math.abs(X) > 0.075) continue;
      const aa = Math.abs(Math.atan2(X, Z - cz0));
      if (aa > 2.0) continue;
      // (filmed at 1350be27 the cords' lower ends, 4.2 mm out at the collar's base, came through the shirt beside the band as a
      //  violet patch: they start above the band now)
      const fade = (1 - smooth(1.53, 1.556, Y)) * smooth(1.497, 1.512, Y);
      if (fade <= 0) continue;
      let h = 0;
      for (const sd of [1, -1]) {
        const d = seg(X, Y, [sd * 0.05, 1.56], [sd * 0.012, 1.478]);
        const crest = Math.exp(-((d / 0.0055) ** 2)), gr = Math.exp(-(((d - 0.0105) / 0.003) ** 2));
        const side = smooth(0.15, 0.5, aa) * (1 - smooth(1.6, 1.95, aa));
        h += (cord * crest - groove * gr) * side;
      }
      const front = 1 - smooth(0.25, 0.55, aa);
      h += apple * front * Math.exp(-((X / 0.011) ** 2 + ((Y - 1.517) / 0.012) ** 2));
      h -= notch * front * Math.exp(-((X / 0.012) ** 2 + ((Y - 1.486) / 0.008) ** 2));
      h *= fade;
      if (Math.abs(h) < 1e-5) continue;
      for (let c = 0; c < 3; c++) pos[i * 3 + c] += nrm[i * 3 + c] * h;
      moved++;
    }
    Pa.setArray(pos);
    oldNeckShape.moved = moved;
    if (process.env.R5_NPC_LOG) console.error(`  tavo neck shape: ${moved} body vertices moved (cords ${cord * 1000} mm, windpipe ${apple * 1000} mm)`);
  };
}

export function oldNeck() {
  const cz0 = -0.026;
  const seg = (px, py, a, b) => {
    const ax = b[0] - a[0], ay = b[1] - a[1], t = clamp(((px - a[0]) * ax + (py - a[1]) * ay) / (ax * ax + ay * ay));
    return Math.hypot(px - (a[0] + ax * t), py - (a[1] + ay * t));
  };
  return (T) => {
    if (T.Y < 1.47 || T.Y > 1.565 || Math.abs(T.X) > 0.075) return;
    const az = Math.atan2(T.X, T.Z - cz0), aa = Math.abs(az);
    if (aa > 2.0) return;
    // under the beard and the jaw the face's own paint holds
    const fade = 1 - smooth(1.535, 1.56, T.Y);
    if (fade <= 0) return;
    let dark = 0, lift = 0, h = 0;
    // the cords, seen across the neck's front and sides (X, Y): behind the ear to the notch
    for (const s of [1, -1]) {
      const d = seg(T.X, T.Y, [s * 0.05, 1.56], [s * 0.012, 1.478]);
      const crest = 1 - smooth(0, 0.0075, d), groove = smooth(0.006, 0.0095, d) * (1 - smooth(0.0095, 0.015, d));
      const side = smooth(0.15, 0.5, aa) * (1 - smooth(1.6, 1.95, aa));
      lift = Math.max(lift, crest * side * 0.06); dark = Math.max(dark, groove * side * 0.12);
      h += (0.00045 * crest - 0.00025 * groove) * side;
    }
    // the windpipe's bump and the hollow over the notch
    const front = 1 - smooth(0.25, 0.55, aa);
    const apple = Math.exp(-((T.X / 0.011) ** 2 + ((T.Y - 1.517) / 0.012) ** 2));
    h += 0.0006 * apple * front; lift = Math.max(lift, 0.05 * apple * front);
    const notch = Math.exp(-((T.X / 0.012) ** 2 + ((T.Y - 1.486) / 0.008) ** 2));
    h -= 0.0004 * notch * front; dark = Math.max(dark, 0.14 * notch * front);
    // three loose creases across the front, wavering, a little lighter just above each
    for (const [y, k] of [[1.499, 0.8], [1.512, 1], [1.527, 0.7]]) {
      const yy = y + 0.0022 * Math.sin(az * 3.1 + y * 900) + 0.0015 * (noise3(T.X * 120, y * 50, 3.3) - 0.5);
      const dy = T.Y - yy, w = 1 - smooth(0.95, 1.5, aa);
      const c = (1 - smooth(0, 0.0016, Math.abs(dy))) * w * k * smooth(0.45, 0.65, noise3(T.X * 160, y * 70, 7.7) + 0.2);
      dark = Math.max(dark, 0.16 * c); h -= 0.00018 * c;
      if (dy > 0) lift = Math.max(lift, 0.04 * w * k * smooth(0.0012, 0.0024, dy) * (1 - smooth(0.0024, 0.0045, dy)));
    }
    // the skin just above the collar, in its shade
    // (round 5: filmed at 08a6e8fd this shade, reaching down the chest, showed as a black slit in the shirt's opening under
    //  the band's front: now it stops at the band's lower edge, and in the opening at the front it is not there at all)
    //  (filmed again at 2142ee2b and 1350be27: a dark notch was left in the band's own front, where its two ends meet over the
    //  shirt's opening and the skin shows between them: no shade there either, within 25-40 mm of the middle at the front)
    const contact = (1 - smooth(1.488, 1.506, T.Y)) * smooth(1.482, 1.492, T.Y) * Math.max(smooth(0.025, 0.04, Math.abs(T.X)), smooth(0.6, 0.9, aa));
    dark = Math.max(dark, 0.3 * contact);
    T.ao *= 1 - 0.45 * contact * fade;
    // crepe
    h += 0.00016 * (noise3(T.X * 700, T.Y * 1100, T.Z * 700) - 0.5);
    const g = (1 + lift * fade) * (1 - dark * fade);
    T.r *= g; T.g *= g; T.b *= g * (1 - 0.02 * dark * fade);
    T.h += h * fade;
    T.rough = mix(T.rough, 0.7, 0.4 * fade);
  };
}

/**
 * A lock: a tapered, flattened tube along `pts` (wide along `side`, thin along the normal), 4 sides, open at the root
 * (sunk in what it grows from) and closed to a point at the tip. 4 x (pts - 1) x 2 triangles.
 */
export function lockMesh(pts, { w0, t0, side, skin, taper = 0.85 }) {
  const g = emptyGeo();
  const n = pts.length, ring = 4;
  // (a seam column of its own and a small tip, not a point: the sheet unwraps each lock as one clean grid; a ring that wrapped
  //  its uv, or a tip of coincident vertices, was cut flat triangle by triangle and spent the sheet on padding)
  let arc = 0;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    if (i) arc += Math.hypot(...V.sub(pts[i], pts[i - 1]));
    const t = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    const s = V.norm(V.sub(side, V.mul(t, V.dot(side, t)))), b = V.cross(t, s);
    const k = 1 - taper * Math.pow(u, 1.3);
    const w = w0 * k, th = t0 * k;
    for (let r = 0; r <= ring; r++) {
      const a = (r % ring) / ring * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const q = V.add(pts[i], V.add(V.mul(s, ca * w), V.mul(b, sa * th)));
      g.pos.push(...q); g.nrm.push(...V.norm(V.add(V.mul(s, ca), V.mul(b, sa))));
      g.uv.push((r / ring - 0.5) * 3 * (w + th), arc);
      const sk = skin(q, u); g.jnt.push(...sk.j); g.wgt.push(...sk.w);
    }
  }
  const cn = ring + 1;
  for (let i = 0; i + 1 < n; i++) for (let r = 0; r < ring; r++) {
    const a = i * cn + r, b = a + 1, c = a + cn, d = b + cn;
    g.idx.push(a, c, b, b, c, d);
  }
  fixWinding(g);
  return g;
}
const joinG = (list) => {
  const o = emptyGeo();
  for (const g of list) { const base = o.pos.length / 3; for (const k of ['pos', 'nrm', 'uv', 'jnt', 'wgt']) for (const v of g[k]) o[k].push(v); for (const i of g.idx) o.idx.push(i + base); }
  return o;
};

/**
 * His beard's flow, shared by the modelled mass and its paint (M4 w9, R-M4-27: the wave 7 strand cards read as shredded
 * paper; the wave 6 modelled mass read better, so the beard is that one mass again, with the detail put into it). Hair on
 * the cheeks grows down and a little toward the chin, so a strand's line (a constant `s`) closes in toward the middle as it
 * goes down. Locks are clumps across the flow, about 9 mm wide, of uneven width; the lower edge is cut into wider clumps
 * (about 16 mm) of uneven length. Bind-space metres; filled in by beardMass before the sheet is painted.
 */
const BEARD = { cz: 0, yRef: 1.576, a0: -1.6, a1: 1.6, tips: null, mouthY: 1.576, wisps: [] };
const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** a strand's coordinate across the flow (metres of arc at the chin's radius) */
function beardS(az, y) {
  const k = 1 + 1.8 * Math.max(0, BEARD.yRef - y);
  // (M4 w9 eye round: at 9619ef02 the locks ran as straight even lines, like fluted plaster) the flow bends in slow waves
  // that differ from place to place, so no two locks run quite parallel
  return az * k * 0.075 + 0.0055 * (noise3(az * 2.4, y * 21, 1.7) - 0.5) + 0.0022 * Math.sin(y / 0.019 + az * 2.3);
}
/** how deep the parting at boundary `b` is where it passes height y: fading in and out along its length (two locks merge) */
const partDepth = (b, y) => smooth(0.32, 0.72, noise3(b * 1.73 + 0.4, y * 30, 3.9));
/** a parting's half-width (as a share of a lock): some partings are soft and wide, some narrow */
const partWidth = (b) => 0.22 + 0.2 * hash1(b * 2.9 + 1.3);
/** the lock a point is in: its id, where across it (0..1), and how deep the parting on each side is */
function beardLock(az, y) {
  const s = beardS(az, y);
  // (M4 w9 eye round) broad locks, 9-24 mm across: the phase is warped by more than a lock's width over the beard's height, so
  // a lock swells, narrows, drifts across its neighbour's line and merges with it where the parting between them fades out
  const ph = s / 0.0145 + 1.25 * noise3(s * 21, y * 9, 2.2) + 0.4 * noise3(s * 64, y * 27, 6.6);
  const id = Math.floor(ph), fr = ph - id;
  // the partings on each side of this lock: a rounded valley (smooth, no V), each its own depth and width
  const dL = partDepth(id, y), dR = partDepth(id + 1, y);
  const part = Math.max(dL * (1 - smooth(0, partWidth(id), fr)), dR * (1 - smooth(0, partWidth(id + 1), 1 - fr)));
  const ridge = 1 - part;
  const deep = Math.max(dL, dR);
  return { s, id, fr, deep, part, ridge };
}
/**
 * (M4 w9 check at 2861b9b0: the beard read as a striped white block, then as fluted columns: locks that ran the whole height
 * side by side.) Hair hangs in tapered clumps that overlap like roof shingles: each clump is widest at its top and narrows
 * to a soft point 2-4 cm lower, and the clump that starts higher lies over the one below it. A point's clump: the highest
 * clump that covers it. `d` how far across it (0 middle, 1 edge), `along` how far down it (0 top, 1 point), `shadow` how
 * close it is under the edge of a higher clump (that clump's point casts a soft shade). Shared by the mass and its paint.
 */
function beardClump(az, y) {
  const s = beardS(az, y);
  const CW = 0.016, CH = 0.019;
  const row = Math.floor(y / CH);
  let best = null, shadow = 0;
  const cands = [];
  for (let r = row - 1; r <= row + 3; r++) {
    const off = (r & 1) ? 0.5 : 0, c0 = Math.floor(s / CW - off);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const h = hash1(r * 31.7 + c * 7.3), h2 = hash1(r * 13.1 - c * 3.9 + 5), h3 = hash1(r * 5.3 + c * 17.9 + 9);
      const h4 = hash1(r * 7.7 + c * 23.1 + 3), h5 = hash1(r * 19.3 - c * 11.7 + 1);
      // (round 5: 1.3-2.3 rows long, was 1.9-3.2: at 08a6e8fd a clump ran most of the beard's height and the beard read as
      //  stripes; shorter clumps end and overlap more often, and each end's shade breaks the run across)
      const yt = (r + 0.5 + 0.6 * (h - 0.5)) * CH, Lc = CH * (1.3 + 1.0 * h2), dy = (yt - y) / Lc;
      if (dy < -0.05 || dy > 1.25) continue;
      // (wave 17: filmed at 47b1a0d2, up close the beard still read as upright stripes: every clump sat within a third of a
      //  clump of its place on an even grid, every other row straight under the one two rows up, and all hung straight down,
      //  so their edges lined up into long upright lines. Now a clump sits anywhere within 0.7 of a clump of its place, leans
      //  its own way as it falls (up to half its width over its length), and is 0.58-1.0 of the step wide, not 0.64-0.88)
      const lean = (h4 - 0.5) * 2 * 0.5;
      const sc = (c + 0.5 + off + 0.7 * (h3 - 0.5)) * CW + 0.0018 * Math.sin(dy * 2.6 + h * 6.3) + lean * CW * dy;
      const w = CW * (0.58 + 0.42 * h5) * Math.pow(clamp(1 - dy), 0.6) + 0.0006;
      const d = Math.abs(s - sc) / w;
      const id = r * 1000 + c;
      cands.push({ yt, d, dy, w, sc, id, Lc });
      if (dy >= 0 && dy <= 1 && d < 1 && (!best || yt > best.yt)) best = { yt, d, dy, w, sc, id, Lc };
    }
  }
  if (!best) return { s, d: 1, along: 0.5, id: -1, shadow: 0, u: 0 };
  // shade just under (and just beside the point of) any higher clump
  // (M4 w23 fix round: filmed at 29c1886f, F77-face, the beard read as upright stripes, like carved bark: dark gaps ran down
  //  it between the clumps. The shade fell beside a higher clump along its whole length, not only round its point, so every
  //  clump's two sides drew a dark line down the beard. Now the shade is only under a clump's end and beside its lower
  //  part (from 0.55 of its length), softer and wider under it (7 mm, was 5) and narrower beside it (3.5 mm): each lock's end
  //  shades the lock under it, as roof shingles, and no line runs down the beard)
  for (const q of cands) {
    if (q.yt <= best.yt || q.id === best.id) continue;
    const below = q.dy > 1 ? (q.dy - 1) * q.Lc : 0, beside = q.d > 1 ? (q.d - 1) * q.w * 2 : 0;
    const dist = Math.hypot(below, beside);
    shadow = Math.max(shadow, (1 - smooth(0, 0.007, dist)) * smooth(0.55, 1.0, q.dy));
  }
  return { s, d: best.d, along: best.dy, id: best.id, shadow, u: (s - best.sc) / best.w };
}
/** the lower edge's clump at a bearing: how long it hangs (a factor) and whether it is one of the few wisps */
function beardEdge(az) {
  const s = beardS(az, BEARD.yRef - 0.06);
  const ph = s / 0.021 + 0.6 * noise3(s * 20, 1.1, 8.8);
  const id = Math.floor(ph), fr = ph - id;
  const wisp = BEARD.wisps.includes(id);
  // (round 5: the lower edge more uneven: a clump hangs 0.68-1.18 of the line, not 0.8-1.1, and every third one short)
  const len = wisp ? 1.22 + 0.1 * hash1(id + 9) : (id % 3 === 1 ? 0.68 + 0.14 * hash1(id) : 0.8 + 0.38 * hash1(id));
  // a clump's tip is round: longest in its middle, the next clump's tip a little shorter or longer
  // (wave 17 fix round: filmed at fb66d13f the lower edge read as one smooth hard line: between two clumps the edge rose
  //  by a third of the hang at most, and the smoothing across columns rounded that off. Now the edge rises to 0.3 of the
  //  clump's hang between clumps, so each clump ends in its own tip with a notch beside it)
  // (M4 w23 fix round: filmed at 29c1886f, F77-face, the lower edge read as hard jagged teeth: each clump's tip a point with a
  //  notch 0.7 of its hang deep beside it, every 2 cm. A notch now 0.4 of the hang (rounder tips), and the edge's columns are
  //  smoothed 1-2-1 (beardMass), so the end of the beard is a row of soft rounded locks of uneven length; the fringe's hair
  //  ends (beardCards) break its line)
  const tongue = wisp ? 0.66 + 0.34 * Math.pow(Math.sin(Math.PI * fr), 0.8) : 0.6 + 0.4 * Math.pow(Math.sin(Math.PI * fr), 0.8);
  return { id, fr, len, tongue, wisp };
}

/**
 * His beard, modelled as one mass of hair (M4 w6; M4 w9 R-M4-27 adds the detail into it). A sheet that lies on the cheeks,
 * the jaw and the chin. Its top edge lies almost flat on the cheek, under the grey hair painted on the skin, and the mass
 * swells from there (no hard step). At the chin it hangs about 3 cm and turns back under to the throat. Its lower edge is
 * one line that rises evenly from under the chin to the neck under the ears, where the hair lies thin on the skin.
 * Its locks are broad, low, rounded swells (about 0.4 mm up and 0.8 mm down) of uneven width that bend, cross and merge;
 * the fine strands are painted inside them. The lower edge is a row of round clumps of uneven length, four of them wisps.
 * The moustache is a shaped mass of its own (moustacheMass). Rigid on the head; painted by `beard`.
 * (M4 w7's strand cards over it are gone: they read as a heap of white paper strips.)
 */
function beardMass(ctx) {
  const { L, eyes, J } = ctx, grid = ctx.grid();
  const ez = (eyes[0][2] + eyes[1][2]) / 2, cz = ez - 0.07;
  const tip = L.noseTip, chin = L.chin, mouthY = L.upperLip[1] - 0.012;
  const sk = P.rigid(J.Head);
  const DEG = Math.PI / 180;
  BEARD.cz = cz; BEARD.yRef = mouthY; BEARD.mouthY = mouthY;
  // the face's surface at height y on bearing az (0 = straight ahead), cast in toward the head's upright axis
  const surf = (az, y) => {
    const d = [Math.sin(az), 0, Math.cos(az)], far = 0.22;
    const t = grid.cast(d[0] * far, y, cz + d[2] * far, -d[0], 0, -d[2], far, 0.0001);
    return t >= 0 ? { r: far - t, p: [d[0] * (far - t), y, cz + d[2] * (far - t)], d } : null;
  };
  const nrmAt = (az, y, s) => {
    const up = surf(az, y + 0.004), dn = surf(az, y - 0.004), h = [s.d[0], 0, s.d[2]];
    return up && dn ? V.norm(V.add(h, [0, -(up.r - dn.r) / 0.008, 0])) : h;
  };
  // keep a point at least `gap` outside the face (the jaw curves in under the chin; the hair may not)
  const outside = (q, gap) => {
    const azq = Math.atan2(q[0], q[2] - cz), rq = Math.hypot(q[0], q[2] - cz), sq = surf(azq, q[1]);
    if (sq && rq < sq.r + gap) { const k = (sq.r + gap) / Math.max(1e-4, rq); return [q[0] * k, q[1], cz + (q[2] - cz) * k]; }
    return q;
  };
  // where the beard grows (the painted beard's own outline, lib/human.mjs beardLayer)
  // (M4 w9 eye round: at 9619ef02 its top edge ran in a hard straight line across the cheek) the top edge follows the painted
  // beard's own wavering line (the same wobble), 7 mm under it, so the painted grey hair on the skin above it is a short
  // stubble ramp from the mass up into the bare cheek
  const wob = (x, y, z) => (noise3(x * 120, y * 120, z * 120) - 0.5) * 0.011 + (noise3(x * 300, y * 300, z * 300) - 0.5) * 0.004;
  const grows = (x, y, z) => {
    const ax = Math.abs(x);
    const k = smooth(0.026, 0.075, ax);
    const top = mix(mouthY + 0.004, tip[1] - 0.013 + wob(x, y, z), k * k);
    const low = chin[1] - 0.012 + 0.05 * smooth(0.03, 0.082, ax);
    if (y > top || y < low || z < -0.004) return false;
    // only the lips are bare (M4 w8: a bare patch round the mouth read as a dark open mouth under the moustache)
    if (Math.hypot(x / 0.027, (y - mouthY - 0.001) / 0.0075) < 1) return false;
    return true;
  };
  // each bearing's span: the first run of beard going down from the nose's tip
  const spanAt = (az) => {
    let yTop = null, yLow = null;
    for (let y = tip[1]; y >= chin[1] - 0.03; y -= 0.001) {
      const s = surf(az, y);
      const g = s && grows(s.p[0], y, s.p[2]);
      if (g && yTop === null) yTop = y;
      if (g) yLow = y; else if (yTop !== null) break;
    }
    return yTop !== null && yTop - yLow >= 0.004 ? { yTop, yLow } : null;
  };
  let a0 = 0, a1 = 0;
  for (let a = 0; a <= 110; a += 1) { if (spanAt(a * DEG)) a1 = a; else if (a > 30) break; }
  for (let a = 0; a >= -110; a -= 1) { if (spanAt(a * DEG)) a0 = a; else if (a < -30) break; }
  BEARD.a0 = a0 * DEG; BEARD.a1 = a1 * DEG;
  // the four wisps: lower-edge clumps at the front, two each side of the chin, none at its middle (one there read as a
  // pointed goatee) and none at the jaw's sides (there they hung below the shorter side clumps as a flap in profile)
  {
    const ids = [];
    for (let a = -40; a <= 40; a += 0.5) { const e = beardEdge(a * DEG); if (!ids.includes(e.id)) ids.push(e.id); }
    BEARD.wisps = ids.length >= 4 ? [0.12, 0.36, 0.64, 0.88].map((f) => ids[Math.round(f * (ids.length - 1))]) : [];
  }
  // (M4 w9 check: 72 columns, about 4 mm apart at the chin, so the panel's folds below can have the triangles; the clumps are 16 mm)
  // (M4 w20: 60 columns, about 5 mm apart at the chin: the hair clumps over it (beardCards) carry the fine detail now, and
  //  their triangles come from here, so his near tier stays under its cap)
  const NC = 60, NF = 9, NR = NF + 4;
  const cols = [], tips = [];
  const aMax = Math.max(Math.abs(a0), Math.abs(a1));
  // the lower edge's hang factor per column, smoothed once across its neighbours (each clump keeps a soft point of its own)
  let hangK = [];
  for (let c = 0; c <= NC; c++) { const e = beardEdge(mix(a0, a1, c / NC) * DEG); hangK.push(e.len * e.tongue); }
  // (wave 17 fix round: weighted 1-4-1, not 1-2-1, so the notches between clumps keep their depth)
  // (M4 w23 fix round: 1-2-1 again, with the notches shallower (beardEdge): the 1-4-1 left the clumps' tips as hard teeth)
  hangK = hangK.map((h, c) => (hangK[Math.max(0, c - 1)] + 2 * h + hangK[Math.min(NC, c + 1)]) / 4);
  // (M4 w9 check at 2861b9b0: in profile the beard was a box hanging off his jaw. Its lower end ran level from the chin to the
  //  ears, and its underside went back to the throat at the tip's own height: a flat bottom.) The jaw's own lower edge, per
  //  bearing: going down the face, the first place the surface turns in under the bone (it steps in more than 1.2 mm per mm).
  //  Past 55 deg the jaw's angle is too round to find that way: there the edge rises evenly to the ear's end of the beard
  const jawRaw = (az) => {
    for (let y = mouthY - 0.008; y >= chin[1] - 0.035; y -= 0.001) {
      const a = surf(az, y + 0.003), b = surf(az, y - 0.003);
      if (a && b && (a.r - b.r) / 0.006 > 1.2) return y;
    }
    return null;
  };
  const jawFront = jawRaw(0) ?? chin[1] - 0.015, jaw55 = jawRaw(55 * DEG) ?? jawRaw(-55 * DEG) ?? chin[1];
  let jaws = [];
  for (let c = 0; c <= NC; c++) {
    const az = mix(a0, a1, c / NC) * DEG, aa = Math.abs(az) / DEG;
    const found = aa <= 55 ? jawRaw(az) : null;
    // (at mouthY - 6 mm the neck's skin under the ear showed bare, with its sheet's dark edge as black shards: 16 mm)
    const ramp = mix(jaw55, mouthY - 0.016, smooth(55, aMax, aa));
    jaws.push(found !== null ? found : aa <= 55 ? mix(jawFront, jaw55, aa / 55) : ramp);
  }
  for (let pass = 0; pass < 4; pass++) jaws = jaws.map((q, c) => (jaws[Math.max(0, c - 1)] + 2 * q + jaws[Math.min(NC, c + 1)]) / 4);
  // each column's span: from where it grows down to just above the jaw's turn (smoothed across its neighbours: the raw span
  // steps from column to column at the jaw's sides, and its steps hung as jagged shards in profile)
  let spans = [];
  for (let c = 0; c <= NC; c++) spans.push(spanAt(mix(a0, a1, c / NC) * DEG) || spans[c - 1] || null);
  for (let c = NC - 1; c >= 0; c--) if (!spans[c]) spans[c] = spans[c + 1];
  for (let c = 0; c <= NC; c++) { const yLow = jaws[c] + 0.0015; spans[c] = { yTop: Math.max(spans[c].yTop, yLow + 0.01), yLow }; }
  // (round 3: filmed at 68dbd271 the top edge ran as a hard straight line across both cheeks: four passes of this smoothing,
  //  meant for the lower edge's steps at the jaw's sides, flattened the top's wavering line too. The top is smoothed once; on
  //  the cheeks it then rises and dips by up to about 3.5 mm on a slow wave of its own, so the line wanders as a real beard's)
  for (let pass = 0; pass < 4; pass++) spans = spans.map((q, c) => { const a = spans[Math.max(0, c - 1)], b = spans[Math.min(NC, c + 1)]; return { yTop: pass < 1 ? (a.yTop + 2 * q.yTop + b.yTop) / 4 : q.yTop, yLow: (a.yLow + 2 * q.yLow + b.yLow) / 4 }; });
  for (let c = 0; c <= NC; c++) {
    const qa = Math.abs(mix(a0, a1, c / NC)) / aMax;
    const cheek = smooth(0.22, 0.42, qa) * (1 - smooth(0.82, 0.97, qa));
    const wave = 0.0042 * (noise3(c * 0.17, c < NC / 2 ? 3.3 : 8.1, 1.1) - 0.5) * 2 + 0.0012 * Math.sin(c * 1.9 + 0.7);
    spans[c].yTop = Math.max(spans[c].yLow + 0.01, spans[c].yTop + cheek * wave);
  }
  for (let c = 0; c <= NC; c++) {
    const cu = c / NC, az = mix(a0, a1, cu) * DEG;
    const sp = spans[c];
    // (in profile its end by the ear stood as a step 2-3 mm thick: it thins to almost nothing over its last fifth)
    // (at 0.06 the coarser near-tier skin's facets poked through it there as dark shards: 0.15, and at least 1 mm off the skin)
    const edge = 0.15 + 0.85 * smooth(0, 0.2, cu) * smooth(1, 0.8, cu);
    const pts = [];
    let last = null, lastN = null, lastS = null;
    for (let i = 0; i < NF; i++) {
      const v = i / (NF - 1), y = mix(sp.yTop, sp.yLow, v);
      // (its ends by the ears ran as a straight upright line in profile) the last few columns waver in and out with height
      const azE = az * (1 - 0.07 * smooth(0.8, 1, Math.abs(2 * cu - 1)) * noise3(y * 140, cu > 0.5 ? 1.3 : 7.7, 4.4));
      const s = surf(azE, y) || lastS;
      const n = nrmAt(azE, y, s);
      const ax = Math.abs(s.p[0]);
      const ck = beardClump(az, y);
      // (wave 17 fix round: at 1.5 mm across the clumps, filmed at fb66d13f, the beard read flat. The depth comes back in
      //  the clumps' lengths, not across them: each clump swells toward its own end and the next one starts under it, a
      //  step that shades across the flow like roof shingles; the swell across a clump (the upright ridges) stays at half)
      // (M4 w20: the swell across a clump 0.3, was 0.5: lit from the side each crown was a light band beside a dark one)
      const bump = 0.3 * (1 - ck.d * ck.d) * (0.6 + 0.4 * ck.along) + 0.55 * (0.25 + 0.75 * ck.along) - 0.6 * ck.shadow;
      const sideK = smooth(0.5, 0.9, Math.abs(az) / aMax);
      // it swells by distance from its top (over 6.5 mm under the lip, 12 mm from the cheek's edge), so it grows out of the
      // cheek; (M4 w9 check: "a striped white block") the locks are real clumps now, rounded swells up to 0.7 mm over and
      // 2 mm down between them, so the surface itself breaks into clumps in the light and along its outline
      const rampM = mix(0.0065, 0.012, smooth(0.024, 0.036, Math.abs(pts.length ? pts[0][0] : s.p[0])));
      const swell = smooth(0, rampM, sp.yTop - y);
      // (wave 17: the clumps' relief 1.5 mm, not 2.4: in the low sun each swell and the valley beside it lit as a light and a
      //  dark upright band)
      const thick = (edge * mix(0.0002, 0.0055 + 0.0075 * (1 - smooth(0.0, 0.07, ax)), swell) + edge * 0.0022 * swell * smooth(0.05, 0.45, v) * (bump - 0.45)) * (1 - 0.7 * sideK * smooth(0.5, 1, v));
      const q = outside(V.add(V.add(s.p, V.mul(n, thick)), [0, -0.003 * v, 0]), mix(0.001, 0.0012, smooth(0, 0.3, v)) + 0.6 * Math.max(0, thick));
      pts.push(q); last = q; lastN = n; lastS = s;
    }
    // the hang below the jaw: longest under the chin (2.2 cm), short at the sides (5 mm); each clump of the lower edge its own
    // length, a soft point in its middle, so the edge is uneven (up to about 1 cm between neighbours), not a cut line
    const e = beardEdge(az);
    const qa = Math.abs(az) / aMax;
    const hang = Math.max(0.003, mix(0.022, 0.008, Math.pow(smooth(0.04, 1.0, qa), 0.9)) + 0.026 * (hangK[c] - 0.85) * (1 - 0.65 * qa));
    // it tapers as it falls: drawn in toward the throat, so from the side it is a wedge whose point is under the chin's front
    const inK = mix(0.42, 0.15, qa);
    const fall = V.norm([-lastS.d[0] * inK, -1, -lastS.d[2] * inK]);
    const tipP = outside(V.add(V.add(last, V.mul(fall, hang)), V.mul(lastN, -0.0025 - (e.wisp ? 0.0015 : 0))), 0.0012);
    const midP = outside(V.add(V.add(last, V.mul(fall, hang * 0.5)), V.mul(lastN, 0.0006 + 0.0008 * edge * (1 - beardClump(az, sp.yLow - 0.01).d))), 0.0018);
    pts.push(midP, tipP);
    // under: from the tip back UP to the throat just under the jaw (not level at the tip's height: that was the box's flat
    // bottom), so the underside slopes up and back; at the sides the hair lies thin on the jaw and curls back under itself
    const sideK = smooth(0.5, 0.9, qa);
    const rs = surf(az, jaws[c] - 0.007);
    const throat = rs ? V.add(rs.p, V.mul(rs.d, 0.0008)) : V.add(last, V.mul(lastN, -0.006));
    const curl = V.add(last, V.add([0, 0.001, 0], V.mul(lastN, -0.0025)));
    const root = outside(V.add(V.mul(throat, 1 - sideK), V.mul(curl, sideK)), 0.0006);
    pts.push(outside(V.add(V.add(V.mul(tipP, 0.6), V.mul(root, 0.4)), [0, -0.003 * (1 - sideK), 0]), 0.0015), root);
    cols.push({ az, sp, pts, fall, n: lastN });
    tips.push({ az, yLow: last[1], yTip: tipP[1], wisp: e.wisp });
  }
  BEARD.tips = tips;
  // (its uv was the grid's own u and v: where rows or columns ran far apart, as on the underside back to the throat, the sheet
  //  found the stretch over 3x and cut hundreds of its triangles flat, each a tiny island whose dark padding showed as black
  //  flecks) the uv is the mass's own length: down each column and across each row, in metres
  const arcV = cols.map((q) => { const a = [0]; for (let r = 1; r < NR; r++) a.push(a[r - 1] + Math.hypot(...V.sub(q.pts[r], q.pts[r - 1]))); return a; });
  const arcU = [];
  for (let r = 0; r < NR; r++) { const a = [0]; for (let c = 1; c <= NC; c++) a.push(a[c - 1] + Math.hypot(...V.sub(cols[c].pts[r], cols[c - 1].pts[r]))); arcU.push(a); }
  const mass = P.surface({
    rows: NR - 1, cols: NC,
    at: (u, v) => cols[Math.round(u * NC)].pts[Math.round(v * (NR - 1))],
    out: (p) => V.norm([p[0], 0, p[2] - cz]), uv: (u, v) => { const c = Math.round(u * NC), r = Math.round(v * (NR - 1)); return [arcU[r][c] - arcU[r][NC] / 2, arcV[c][r]]; }, skin: sk,
  });
  beardMass.grid = { cols, cz, NF, mouthY, surf, nrmAt, outside };
  beardMass.stats = { cols: NC, az: [a0, a1], wisps: BEARD.wisps.length, tris: mass.idx.length / 3 };
  if (process.env.R5_NPC_LOG) { const c = surf(0, chin[1]); console.error(`  tavo face: chin y ${chin[1].toFixed(3)} (surface r ${c ? (c.r * 1000).toFixed(0) : '-'} mm), mouth y ${mouthY.toFixed(3)}, nose tip ${tip.map((v) => v.toFixed(3))}, eyes z ${ez.toFixed(3)}`); }
  if (process.env.R5_NPC_LOG) console.error(`  tavo beard: one mass over ${a0}..${a1} deg (${NC} columns), ${BEARD.wisps.length} wisps in its lower edge, ${mass.idx.length / 3} tris`);
  return mass;
}

/**
 * His moustache, a shaped mass of its own (M4 w9, R-M4-27): two wings from under the nose, parted in the middle, each
 * thickest in its middle and rounded over. Its lower edge ends just over the mouth's line, so the lower lip and the mouth's
 * corners show; the edge is cut into separate rounded tips, three to a wing, and only the wing ends droop past the
 * corners into the beard. Painted by `moustache`.
 */
function moustacheMass(ctx) {
  const { J, L } = ctx, G = beardMass.grid;
  if (!G) return emptyGeo();
  const { cz, surf, nrmAt, outside } = G;
  const sk = P.rigid(J.Head);
  const DEG = Math.PI / 180;
  // (M4 w9 eye round: at 9619ef02 its lower edge lay over the lower lip, so he had no mouth) the mouth's line is about at
  // the upper lip's landmark; the moustache now ends just over it, so the lower lip shows under it and the mouth's corners
  // show beside it, and only its wing tips droop past the corners into the beard
  const lipY = L.upperLip[1];
  // (round 3: 48 columns, was 64: the hair cards over it (moustacheCards) now carry its fine edge)
  // (M4 w21: filmed at 23a0b75d, F77-face, it read as one pale smooth roll over the lip, a sausage: 36 columns (the hairs over it
  //  carry its edge, and their triangles come from here) and flatter, so it is the hair's under-layer, not a rounded body)
  const MC = 36, MR = 7, mcols = [];
  MOUSTACHE.lipY = lipY; MOUSTACHE.span = 27 * DEG;
  for (let c = 0; c <= MC; c++) {
    const k = c / MC * 2 - 1, ak = Math.abs(k), az = k * 27 * DEG;
    // the root just under the nose, falling away at the sides along the fold from the nose's wing (a straight root across the
    // whole lip read as a white block)
    const yRoot = lipY + 0.012 - 0.01 * Math.pow(ak, 1.6) + 0.0012 * (noise3(k * 7, 1.3, 0.2) - 0.5);
    // its lower edge in separate rounded tips, three to a wing, each its own length; between them the edge rises and the lip
    // shows
    const tip = moustacheTip(k);
    // (M4 w9 check at 2861b9b0: it read as a thin white band over a bare upper lip) it comes down over half the upper lip now
    // (the mouth's line, 12 mm under the lip's landmark, and the lower lip still show), in soft tips, and its wings droop on past
    // the mouth's corners into the beard
    const yEnd = lipY - 0.0045 + 0.0008 * smooth(0.3, 0.55, ak) - 0.017 * Math.pow(smooth(0.55, 1, ak), 1.2) - 0.0022 * tip + 0.0012 * (1 - smooth(0, 0.08, ak));
    const pts = [];
    for (let r = 0; r <= MR; r++) {
      const v = r / MR, y = mix(yRoot, yEnd, v);
      // the wing turns out a little as it falls
      // (at 0.16 with the longer droop its ends hooked out as thin white curls)
      const azv = az * (1 + 0.06 * v);
      // (the ray down the middle met the nose's underside, 2.6 cm in front of the lip, and stood the root up into a spike: the
      //  lip's surface is the nearest of three rays 4 deg apart)
      let s = surf(azv, y);
      if (!s) { pts.push(pts[pts.length - 1]); continue; }
      for (const da of [-4, 4]) { const s2 = surf(azv + da * DEG, y); if (s2 && s2.r < s.r) s = { r: s2.r, d: s.d, p: [s.d[0] * s2.r, y, cz + s.d[2] * s2.r] }; }
      // (the nose's underside turned a normal near the root straight up into a spike: the normal kept within 35 deg of level)
      let n = nrmAt(azv, y, s);
      if (Math.abs(n[1]) > 0.57) n = V.norm([n[0], Math.sign(n[1]) * 0.57 * Math.hypot(n[0], n[2]) / 0.82, n[2]]);
      // thickest in the middle of each wing and of its fall; thin at the parting, at the root and in the gaps between tips
      const body = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.12)), 0.8);
      const wing = (0.45 + 0.55 * smooth(0.0, 0.22, ak)) * (1 - 0.45 * smooth(0.8, 1, ak));
      const th = (0.0010 + 0.0030 * body * wing) * mix(1, 0.45 + 0.55 * tip, smooth(0.45, 1, v));
      pts.push(outside(V.add(V.add(s.p, V.mul(n, th)), [0, -0.0012 * v * v, 0]), 0.0012 + 0.7 * th));
    }
    mcols.push(pts);
  }
  // (as the beard's: its uv the mass's own lengths, so the sheet cuts none of it flat into dark-edged flecks)
  const mV = mcols.map((q) => { const a = [0]; for (let r = 1; r <= MR; r++) a.push(a[r - 1] + Math.hypot(...V.sub(q[r], q[r - 1]))); return a; });
  const mU = [];
  for (let r = 0; r <= MR; r++) { const a = [0]; for (let c = 1; c <= MC; c++) a.push(a[c - 1] + Math.hypot(...V.sub(mcols[c][r], mcols[c - 1][r]))); mU.push(a); }
  const g = P.surface({
    rows: MR, cols: MC,
    at: (u, v) => mcols[Math.round(u * MC)][Math.round(v * MR)],
    out: (p) => V.norm([p[0], 0, p[2] - cz]), uv: (u, v) => { const c = Math.round(u * MC), r = Math.round(v * MR); return [mU[r][c] - mU[r][MC] / 2, mV[c][r]]; }, skin: sk,
  });
  moustacheMass.grid = { mcols, MC, MR };
  if (process.env.R5_NPC_LOG) console.error(`  tavo moustache: a shaped mass, lower edge at the lip's line ${lipY.toFixed(3)}, ${g.idx.length / 3} tris`);
  return g;
}
const MOUSTACHE = { lipY: 1.588, span: 0.54 };
/** how far a moustache column is into one of its tips (0 in a gap, 1 at a tip's point); k is -1..1 across it */
function moustacheTip(k) {
  const ak = Math.abs(k), tp = ak * 3.1 + 0.2 + 0.3 * noise3(k * 3, 0.4, 0.4) + (k > 0 ? 0.13 : 0);
  const id = Math.floor(tp), f = tp - id, x = 2 * f - 1;
  // (at dea9037e the gaps between its tips read as a dark saw edge: broader, rounder tips)
  return Math.pow(Math.max(0, 1 - x * x), 0.4) * (0.65 + 0.35 * hash1(id * 5.3 + (k > 0 ? 2 : 0)));
}

const strandCol = (hexStr, shade, warm = [1, 1, 1]) => { const t = strandTint(hexStr); return [t[0] * shade * warm[0], t[1] * shade * warm[1], t[2] * shade * warm[2], 1]; };
/**
 * His brows as cards (M4 w7): long wiry white hairs in two layers along each brow, the inner end brushed up and out, the
 * outer end out and down, the upper layer standing off the skin and drooping at its tips, as an old man's do. The strands are
 * sparse in the texture, so the skin shows between them (no bar).
 */
// (at dea9037e they read in the light as a darker blue-grey jagged band: a lighter, warmer grey)
// (M4 w16 round 4: filmed at 48f5543a, close up, they read as crumbly white chips like plaster: near-square cards 5-7.5 mm
//  wide, each a dense patch of hairs, at random slants, all near white in the light. A mid grey now, darker than the beard,
//  and each card's value its own, so the brow has dark and light hairs in it)
// (wave 18: filmed at 90887dfa, F77-face, they still read as crusty white chips: the cards' lit hairs came out near white
//  (#A39E94 at up to 1.02 over a texel up to 236) on a painted body cut by dark cracks (0.62). A softer, darker grey, about
//  the painted body's own value, so the hairs and the body under them are one soft grey brow and nothing in it goes white)
// (wave 18, after film at 9cd94629: softer and greyer, but the cool grey read blue-grey against his golden-lit skin, with
//  dark dashes in it: a warmer grey)
// (M4 w20 fix round: dark strand hair over the darker body, see browBody: '#6E6862', was '#928B83')
const BROW_GREY = '#6E6862';
/**
 * (M4 w16 round 4) His brows as many narrow cards, each two to four fine hairs (the atlas's BROW cells, repainted sparse), that
 * follow the brow: rooted along its line and across its height, lying 0.1-0.5 mm off the skin, combed up and out at the inner
 * end, out along the brow in the middle and out and down at the tail; three layers (a dense, dark under-layer, a middle layer
 * a little lighter, a few longer light hairs on top that droop at their tips); the root of each card a shade darker than its
 * tip. The painted brow under them (TAVO.brow) is the soft grey body they sit in.
 */
/** the brows' lines (the kit's, browK applied), kept by browCards for the brow's painted body (oldFace browBody) */
const BROWS = { b: null };
function browCards(ctx) {
  const { brows, J } = ctx, grid = ctx.grid();
  if (!brows) return emptyGeo();
  BROWS.b = brows;
  const sk = P.rigid(J.Head);
  const R = rand(9313);
  const A = PEOPLE_ATLAS;
  const out = [];
  const zAt = (x, y) => { const t = grid.cast(x, y, 0.25, 0, 0, -1, 0.2, 0.0001); return t >= 0 ? 0.25 - t : null; };
  const cellW = A.brow[2] / A.browCells;
  for (const side of [1, -1]) {
    const b = brows[side], xi = side > 0 ? b.x0 : b.x1, xo = side > 0 ? b.x1 : b.x0;
    // [cards, lift (root, tip) m, length m, width m, shade, slant jitter rad, place across the brow (-1 low .. 1 high)]
    for (const [n, lift, len, wdR, shade, jit, acr] of [
      // (wave 18: the under-layer narrower, 1.6-2.1 mm, was 2-2.6: a wide card of a few hairs read as a chip; two more)
      // (M4 w20 fix round: each a step narrower, 0.85, so a card is a few dark hairs and not a pale fleck)
      [14, [0.0001, 0.0004], [0.0055, 0.0075], [0.0014, 0.0018], [0.8, 0.9], 0.14, [-0.6, 0.7]],
      [14, [0.0002, 0.0007], [0.007, 0.0095], [0.001, 0.0014], [0.84, 0.96], 0.2, [-0.3, 0.85]],
      // (round 5: filmed at 08a6e8fd the brows nearly vanished in profile: every card lay within 0.7 mm of the skin, edge on
      //  from the side. An old man's brow has long wiry hairs that stand out from it: a third layer, rooted in the brow's
      //  upper half, their tips 3-4 mm off the skin, so the brow has a ragged edge in profile)
      // (wave 18: these stand off the skin and catch the light first: 0.84-0.96, was 0.86-1.02)
      [12, [0.0006, 0.0042], [0.009, 0.013], [0.0009, 0.0013], [0.86, 1.0], 0.26, [0, 0.9]],
    ]) {
      for (let k = 0; k < n; k++) {
        // a little denser over the inner two thirds; the tail thins
        const f = Math.pow((k + 0.2 + 0.6 * R()) / n, 1.12), x = mix(xi, xo, f);
        const { y, half } = b.line(x);
        const hh = half * mix(1, 0.45, smooth(0.6, 1, f));
        const v = mix(acr[0], acr[1], R());
        const y0 = y + v * hh * 0.85;
        const z0 = zAt(x, y0);
        if (z0 === null) continue;
        // the brow's comb: up and out at the inner end, out along it in the middle, out and down at the tail; the hairs of the
        // top rows lie down a little onto the rest, the low ones up
        const base = mix(1.05, 0.12, smooth(0.04, 0.45, f)) - 0.32 * smooth(0.65, 1, f);
        const ang = base + (v > 0 ? -0.3 * v : 0.12 * -v) + (R() - 0.5) * jit;
        const L = mix(len[0], len[1], R()) * mix(0.75, 1, smooth(0, 0.2, f)) * mix(1, 0.72, smooth(0.8, 1, f));
        const dir = [side * Math.cos(ang), Math.sin(ang)];
        const K = 4, pts = [], nrm = [], sd = [];
        for (let q = 0; q < K; q++) {
          const t = q / (K - 1);
          // the longer top hairs droop toward their tips
          const px = x + dir[0] * L * t, py = y0 + dir[1] * L * t - (lift[1] > 0.0006 ? 0.0012 : 0.0004) * t * t - (lift[1] > 0.002 ? 0.0012 : 0) * t * t;
          const z = zAt(px, py) ?? z0;
          const zx = (zAt(px + 0.002, py) ?? z) - (zAt(px - 0.002, py) ?? z), zy = (zAt(px, py + 0.002) ?? z) - (zAt(px, py - 0.002) ?? z);
          const nn = V.norm([-zx / 0.004, -zy / 0.004, 1]);
          pts.push(V.add([px, py, z], V.mul(nn, mix(lift[0], lift[1], t))));
          nrm.push(nn);
        }
        for (let q = 0; q < K; q++) { const tv = V.norm(V.sub(pts[Math.min(K - 1, q + 1)], pts[Math.max(0, q - 1)])); sd.push(V.norm(V.cross(nrm[q], tv))); }
        const wd = mix(wdR[0], wdR[1], R()), u0 = A.brow[0] + Math.floor(R() * A.browCells) * cellW;
        const shadeK = mix(shade[0], shade[1], R());
        const warm = R() < 0.5 ? [1.02, 1, 0.97] : [0.97, 0.99, 1.02];
        out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (1 - 0.35 * t), win: [u0, A.brow[1], cellW, A.brow[3]], W: A.W, col: (t) => strandCol(BROW_GREY, shadeK * mix(0.88, 1, t), warm), skin: sk }));
      }
    }
  }
  const g = joinC(out);
  if (process.env.R5_NPC_LOG) console.error(`  tavo brow cards: ${out.length} cards, ${g.idx.length / 3} tris; brows x ${[brows[1].x0, brows[1].x1, brows[-1].x0, brows[-1].x1].map((v) => v.toFixed(3)).join(' ')}`);
  return g;
}

/**
 * (M4 w15) Hair over his beard, so it reads as hair and not as carved plaster next to Brea. The mass stays as the body (the
 * w7 cards ALONE read as paper strips); over it lie strand cards on the near hair draw (the people's strand atlas: single
 * hairs cut by a dithered alpha, two-sided), each its own value and tint:
 *   - a fringe along the lower edge: cards from 1.5 cm up the outside down past the mass's tip by 5-12 mm (the wisps
 *     longer), so the outline is a row of hair ends, broken and uneven, and not one smooth edge;
 *   - a shell over the outside: short cards lying 1-2 mm off it, down the flow, overlapping, so its surface breaks up into
 *     strands and soft edges in the light;
 *   - a few stray hairs standing a little off at the sides.
 * Rigid on the head, as the mass (the jaw follows in the face rig, src/world/npc/people/face.js).
 */
/** (wave 18) the beard's and moustache's strand cards against their old values (see beardCards) */
// (after film at d942eac3, with the outfit draw hidden: the bright streaks are the fringe's and the strays' cards, lit
//  full by the low sun over a mass that lies in its own shade and occlusion: cards at lum 111-124 over mass at 62-85 under
//  them. 0.72 over all, and the fringe and the strays a step under the shell)
// (wave 18 fix round, the judge at 1b98a071: a few pale flecks left at his right cheek and the moustache's right wing, and the
//  beard flatter, one grey mass with less strand detail, after the dimming over all.) Each card now takes the shade the beard
//  has under it: the mass is darker where it turns from the light that reaches a face (sideways at the cheeks and the
//  moustache's wings, down under the chin), and a card there is lit by its own normal off the mass, so it came out paler than
//  the hair under it. A card's value goes with its root's facing, as the mass's own occlusion does (the hair paint's
//  smooth(-0.6, 0.3, ny + 0.3 nz)): 0.74 of it facing sideways or down, 1.06 facing front; the front a little brighter than
//  at 1b98a071 (0.78 over all, was 0.72), so the strands there read again
/**
 * (M4 w20) The part of a fine-hair cell a card shows. Filmed at 813b8c22, F77-face, close up, the beard's and moustache's
 * cards read as pale chips and dark squiggles, not hairs: a 3-4 mm card spread a whole cell (32 x 128 texels, ten hairs of
 * 1.3-1.9 texels) over 8-10 screen pixels across and 20-50 down, so each hair was under half a pixel and the texture was
 * minified 2-3x along the card; the mip's hairs then fell under the alpha cut in pieces. A card now shows a slice of the cell
 * at about 3 texels a millimetre both ways (the close lens draws about 2.6 pixels a millimetre): a 3.5 mm card a third of the
 * cell's width (three or four hairs, each over a pixel wide), a 2 cm card its top half (the tips' end of the cell, so every
 * card still ends in the cell's own ragged tips). Same texture, same memory.
 */
function fineWin(A, R, pts, wd) {
  let len = 0;
  for (let q = 1; q < pts.length; q++) len += Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1], pts[q][2] - pts[q - 1][2]);
  const cellF = A.beardFine[2] / A.beardFineCells, uf = clamp(wd * 3000 / cellF, 0.25, 1), vf = clamp(len * 3000 / A.beardFine[3], 0.28, 1);
  const u0 = A.beardFine[0] + Math.floor(R() * A.beardFineCells) * cellF + R() * (1 - uf) * cellF;
  return [u0, A.beardFine[1], cellF * uf, A.beardFine[3] * vf];
}
const BEARD_CARD_K = 0.78;
const underK = (n) => mix(0.74, 1.06, smooth(-0.2, 0.8, n[1] + 0.6 * n[2]));
function beardCards(ctx) {
  const G = beardMass.grid, { J } = ctx;
  if (!G) return emptyGeo();
  const sk = P.rigid(J.Head), R = rand(7715), A = PEOPLE_ATLAS;
  const cellW = A.beard[2] / A.beardCells;
  // (wave 18: filmed at 90887dfa, F77-face, bright fine streaks still lay over the beard up close: a card's brightest hairs
  //  (the fine cells' texels up to about 236, at 0.5-0.7) came out brighter than the mass under them, which is in its own
  //  occlusion and the cloth shading. Every beard card now at 0.82 of its old value, so a card's lit hairs are the mass's
  //  value or under it: hair in the beard, not paint strokes on it)
  const CARD_K = BEARD_CARD_K;
  const NC = G.cols.length - 1, NF = G.NF;
  const out = [];
  const tint = () => { const k = R(); return [mix(1.03, 0.97, k), 1, mix(0.95, 1.02, k)]; };
  // (round 2) the shell and the strays take the atlas's fine single hairs (BEARD_FINE), not BEARD's broad locks: at 24c730a4 a
  // short card cut from a lock showed its solid root as a white flake on the mass; a fine cell has no patch to show
  const cellF = A.beardFine[2] / A.beardFineCells;
  const card = (pts, nrm, wd, shade, warm, fine = false) => {
    const K = pts.length, sd = [];
    for (let q = 0; q < K; q++) { const tv = V.norm(V.sub(pts[Math.min(K - 1, q + 1)], pts[Math.max(0, q - 1)])); sd.push(V.norm(V.cross(nrm[q], tv))); }
    const win = fine ? fineWin(A, R, pts, wd) : [A.beard[0] + Math.floor(R() * A.beardCells) * cellW, A.beard[1], cellW, A.beard[3]];
    // root a shade darker (in the beard's own shade), the ends paler
    // (round 4: filmed at 48f5543a the cards read as hard white paint strokes over the mass: the roots now much darker, in the
    //  mass's shade, so a card comes out of the beard instead of lying on it as a stroke; the value rises along it)
    // (wave 17 fix round: roots at 0.8 of the tip, not 0.6: a darker root drew each card as a dark line down the mass)
    const uk = underK(nrm[0]);
    out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (1 - 0.45 * t), win, W: A.W, col: (t) => strandCol(FOG.beard, shade * CARD_K * uk * mix(0.8, 1, Math.pow(t, 0.8)), warm), skin: sk }));
  };
  const off = (p, n, d) => V.add(p, V.mul(n, d));
  const nOf = (col, r) => { const a = col.pts[Math.max(0, r - 1)], b = col.pts[Math.min(col.pts.length - 1, r + 1)]; const t = V.norm(V.sub(b, a)); const o = V.norm([col.pts[r][0], 0, col.pts[r][2] - G.cz]); return V.norm(V.sub(o, V.mul(t, V.dot(o, t)))); };
  // the fringe along the lower edge
  // (round 3: filmed at 68dbd271 the fringe read as the teeth of a comb: a card every 2 columns, all of BEARD's broad locks,
  //  8-10 mm wide, straight down, ends 5-11 mm past the tip, so the edge was a row of even pale strips with dark gaps. Now
  //  fine single hairs (BEARD_FINE), narrower (4-6.5 mm), at uneven places along the edge (no fixed step), each starting at
  //  its own row, bending a little in toward the chin's middle, its end anywhere from 1 to 14 mm past the tip (the wisps the
  //  longest, one in six short), and a second, sparser layer a little inside the first, so the ends overlap and the edge
  //  breaks up into hair instead of a row of strips)
  const qaOf = (az) => Math.abs(az) / Math.max(Math.abs(G.cols[0].az), Math.abs(G.cols[NC].az));
  // (wave 17: filmed at 47b1a0d2, up close the lower half still read as upright stripes: 42 cards of about one width, each
  //  hanging straight down on its own, spread evenly along the edge, all starting within two rows of each other, pale with a
  //  dark root, so pale card and darker mass took turns across the beard. Now the fringe is clumps: 1-3 hairs whose tips
  //  gather to one point, clumps at uneven gaps along the edge (some close, some apart), each clump its own length (it starts
  //  anywhere from five rows to two rows over the jaw), its own lean, and its hairs 2-6 mm wide, each turned a little on its
  //  own line so it catches the light its own way. Values within the mass's own, the roots darker by a quarter, not 40 %)
  const twist = (pts, nrm, a) => {
    const K = pts.length, sd = [], nn = [];
    for (let q = 0; q < K; q++) {
      const tv = V.norm(V.sub(pts[Math.min(K - 1, q + 1)], pts[Math.max(0, q - 1)])), s0 = V.norm(V.cross(nrm[q], tv));
      sd.push(V.norm(V.add(V.mul(s0, Math.cos(a)), V.mul(nrm[q], Math.sin(a))))); nn.push(V.norm(V.sub(V.mul(nrm[q], Math.cos(a)), V.mul(s0, Math.sin(a)))));
    }
    return { sd, nn };
  };
  const cardT = (pts, nrm, wd, shade, warm, a = 0) => {
    const { sd, nn } = twist(pts, nrm, a);
    const cellF2 = A.beardFine[2] / A.beardFineCells;
    const win = fineWin(A, R, pts, wd); void cellF2;
    const uk = underK(nrm[0]);
    out.push(strandCard(pts, { side: sd, nrm: nn, width: (t) => wd * (1 - 0.5 * t), win, W: A.W, col: (t) => strandCol(FOG.beard, shade * CARD_K * uk * mix(0.76, 1, Math.pow(t, 0.8)), warm), skin: sk }));
  };
  let fringeN = 0, fringeClumps = 0;
  for (const lay of [0, 1]) {
    let cf = 1 + (lay ? 2.5 : 0.5) * R();
    while (cf < NC - 1) {
      const c = Math.round(cf), col = G.cols[c], qa = qaOf(col.az);
      // the next clump: 2-8 columns on (about 1-3 cm at the chin), so the gaps are uneven
      // (M4 w20: the steps in columns of the 72-column mass, scaled to its 60)
      cf += (lay ? mix(4, 9, R()) : mix(2.2, 7, Math.pow(R(), 1.3))) * NC / 72;
      if (qa > 0.93) continue;
      const e = beardEdge(col.az);
      const short = R() < 0.2;
      const ext = short ? 0.001 + 0.003 * R() : (e.wisp ? 0.008 : 0.002) + (lay ? 0.004 : 0.008) * R();
      // the clump's own lean as it falls (in toward the chin's middle by the flow, and its own way), and its gathered tip
      const inward = [-Math.sin(col.az) * (0.1 + 0.14 * R()), 0, -(Math.cos(col.az) - 1) * 0.1];
      const leanC = [(R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.12];
      const nT = nOf(col, NF + 1), last = col.pts[NF + 1], prev = col.pts[NF];
      const dirT = V.norm(V.add(V.norm(V.sub(last, prev)), V.add(inward, leanC)));
      const tipC = V.add(off(last, nT, lay ? 0.0004 : 0.0009), V.mul(dirT, ext));
      const nHair = lay ? 1 + (R() < 0.4 ? 1 : 0) : 1 + Math.floor(R() * 3);
      // (M4 w23 fix round: 0.45-0.54, was 0.48-0.58: the fringe's ends a step under the mass's lower edge, not pale teeth)
      const shadeC = mix(0.45, 0.54, R()) * (lay ? 0.92 : 1), warmC = tint();
      for (let h = 0; h < nHair; h++) {
        // each hair's root a column or two from the clump's middle, its own start row; the hairs meet at the tip
        const ch = Math.max(1, Math.min(NC - 1, Math.round(c + (h - (nHair - 1) / 2) * mix(0.8, 1.8, R()) + (R() - 0.5)))), colH = G.cols[ch];
        const r0 = NF - 2 - Math.floor(R() * 4) - lay;
        const pts = [], nrm = [];
        for (let r = r0; r <= NF + 1; r++) {
          // toward the tip the hair is drawn over to the clump's line
          const k = smooth(r0, NF + 1, r) ** 1.5, n2 = nOf(colH, r);
          const pH = off(colH.pts[r], n2, r === r0 ? -0.0012 : (lay ? 0.0004 : 0.0008) + 0.0005 * R());
          const pC = off(col.pts[r], nOf(col, r), (lay ? 0.0004 : 0.0008) + 0.0004 * R());
          pts.push(V.add(V.mul(pH, 1 - 0.85 * k), V.mul(pC, 0.85 * k))); nrm.push(n2);
        }
        pts.push(V.add(tipC, [(R() - 0.5) * 0.0008, (R() - 0.5) * 0.0008, (R() - 0.5) * 0.0008])); nrm.push(nT);
        // (rows r0..NF+1 and the tip: 3-7 rows; a long one keeps every other row past its root so no card costs over 6 rows)
        while (pts.length > 6) { pts.splice(1 + ((pts.length - 3) >> 1), 1); nrm.splice(1 + ((nrm.length - 3) >> 1), 1); }
        // (wave 18: each hair turned at most 0.2 rad on its line, was 0.45: turned toward the low sun a hair lit square on)
        cardT(pts, nrm, mix(0.002, 0.0062, Math.pow(R(), 1.4)) * mix(1, 0.75, qa), shadeC * mix(0.95, 1.05, R()), warmC, (R() - 0.5) * 0.4);
        fringeN++;
      }
      fringeClumps++;
    }
  }
  beardCards.fringeClumps = fringeClumps;
  beardCards.fringe = fringeN;
  // (round 3) the top edge on the cheeks: short fine hairs rooted on the cheek's grey stubble 2-7 mm above the mass's top and
  // lying down over it, so its top is a soft broken line of hair growing out of the skin and not a cut edge
  let edgeN = 0;
  for (let k = 0; k < 36; k++) {
    const c = Math.round(mix(3, NC - 3, (k + 0.2 + 0.6 * R()) / 36)), col = G.cols[c], qa = qaOf(col.az);
    if (qa < 0.24 || qa > 0.9) continue;
    const top = col.pts[0];
    const s0 = G.surf(col.az, top[1] + 0.002 + 0.005 * R());
    if (!s0) continue;
    const n0 = V.norm([s0.d[0], 0, s0.d[2]]);
    const pts = [off(s0.p, n0, 0.0003)], nrm = [n0];
    // (M4 w20: three points, was four: a 1-2 cm hair lying on the mass needs no more)
    for (const r of [1, 3]) { const n2 = nOf(col, r); pts.push(off(col.pts[r], n2, 0.0006 + 0.0004 * r + 0.0003 * R())); nrm.push(n2); }
    // (wave 18: after film at e4c36011 a few pale flecks were left on the cheek's side of the beard: 0.42-0.54, was 0.46-0.6)
    // (wave 19: filmed at 0f8a7252, F77-face, the last pale flecks lay along the beard's top edge on his lit cheek: short
    //  cards rooted on the cheek, over skin and not over the mass's shade, 3-4.5 mm wide, so each read as a white chip.
    //  2-3 mm wide now, and 0.32-0.42)
    card(pts, nrm, mix(0.002, 0.003, R()), mix(0.32, 0.42, R()), tint(), true);
    edgeN++;
  }
  beardCards.edge = edgeN;
  // (M4 w20: "other characters should get Brea's level of detail". Filmed at 031e7bc1, F77-face, up close the beard still
  //  read as painted bands: the mass's broad light and dark clumps, with a few single short shell cards on it as flakes.)
  //  The shell is now clumps of hair: 2-4 fine hair cards rooted a few millimetres apart that run down the flow together,
  //  their tips drawn in to one point, as a real beard's hair gathers into locks. Each clump its own value (within the
  //  mass's own), its hairs a little either side of it; a hair's root lies in the mass and darker (the hair under it shades
  //  it), its middle at the clump's value, its tip narrowing to a point and a step lighter (a grey hair's end lets the light
  //  through). Clumps start at uneven heights, overlap each other and slant a little either way; fewer over the chin's middle,
  //  where the light falls flat. 4 points a hair: a clump 1-2.5 cm long
  let shellN = 0, clumpN = 0;
  for (let k = 0; k < 44; k++) {
    const c = Math.round(mix(3, NC - 3, (k + 0.15 + 0.7 * R()) / 44)), col = G.cols[c];
    const qa = qaOf(col.az);
    if (qa > 0.9 || (qa < 0.22 && R() < 0.35)) continue;
    const r0 = Math.floor(R() * (NF - 4)), len = 4 + Math.floor(R() * 3), r1 = Math.min(NF, r0 + len);
    const drift = (R() < 0.5 ? -1 : 1) * mix(0.05, 0.35, R());
    const nHair = R() < 0.25 ? 2 : R() < 0.75 ? 3 : 4;
    // (M4 w23 fix round: filmed at 29c1886f, F77-face, the shell's cards read as pale streaks over the mass: 0.43-0.53, was
    //  0.46-0.6, and no lighter tip (was 1.06 on a third), so a clump's hair is the mass's value and not a stroke over it)
    const shadeC = mix(0.43, 0.53, R()) * mix(1, 0.82, smooth(0.45, 0.8, qa)), warmC = tint();
    const pepperC = R() < 0.12;
    for (let h = 0; h < nHair; h++) {
      // its root a column or two from the clump's line (about 3-7 mm), its own start row; the hairs meet at the tip
      const spread = (h - (nHair - 1) / 2) * mix(0.7, 1.4, R());
      const rh = Math.max(0, r0 + (R() < 0.4 ? 1 : 0));
      const pts = [], nrm = [];
      for (const f of [0, 0.34, 0.68, 1]) {
        const r = rh + (r1 - rh) * f, ri = Math.floor(r), rf = r - ri, ri1 = Math.min(NF, ri + 1);
        const cf = Math.max(0, Math.min(NC, c + drift * (r - r0) + spread * (1 - Math.pow(f, 1.3) * 0.9))), c0 = Math.floor(cf), c1 = Math.min(NC, c0 + 1), fc = cf - c0;
        const at = (rr) => V.add(V.mul(G.cols[c0].pts[rr], 1 - fc), V.mul(G.cols[c1].pts[rr], fc));
        const p0 = V.add(V.mul(at(ri), 1 - rf), V.mul(at(ri1), rf));
        const n = nOf(G.cols[Math.round(cf)], Math.round(r));
        pts.push(off(p0, n, f === 0 ? -0.0009 : mix(0.0006, 0.0011, f) + 0.0003 * R())); nrm.push(n);
      }
      const sd = [];
      for (let q = 0; q < 4; q++) { const tv = V.norm(V.sub(pts[Math.min(3, q + 1)], pts[Math.max(0, q - 1)])); sd.push(V.norm(V.cross(nrm[q], tv))); }
      const wd = mix(0.0026, 0.0042, R()) * mix(1, 0.8, qa), uk = underK(nrm[1]);
      const win = fineWin(A, R, pts, wd);
      const shade = (pepperC && h === 0 ? 0.62 : 1) * shadeC * mix(0.94, 1.06, R()), tipK = (R(), 1); // (the draw kept, so every later card's random numbers stay as they were)
      out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (0.55 + 0.45 * smooth(0, 0.2, t)) * (1 - 0.55 * Math.pow(t, 1.2)), win, W: A.W, skin: sk,
        col: (t) => strandCol(FOG.beard, shade * CARD_K * uk * mix(0.8, 1, smooth(0, 0.35, t)) * mix(1, tipK, smooth(0.6, 1, t)), warmC) }));
      shellN++;
    }
    clumpN++;
  }
  beardCards.clumps = clumpN;
  beardCards.shell = shellN;
  // a few stray hairs at the sides, standing a little off the mass
  for (let k = 0; k < 6; k++) {
    const c = k < 3 ? Math.round(mix(4, 14, R())) : Math.round(mix(NC - 14, NC - 4, R())), col = G.cols[c];
    const r0 = 2 + Math.floor(R() * 3), pts = [], nrm = [];
    for (let r = r0; r <= r0 + 3; r++) { const n = nOf(col, r); pts.push(off(col.pts[r], n, r === r0 ? -0.001 : 0.0008 + 0.0012 * (r - r0))); nrm.push(n); }
    // (wave 19: a stray stands off the mass and is lit first: 0.38-0.46, was 0.48-0.58)
    card(pts, nrm, 0.0025, mix(0.38, 0.46, R()), tint(), true);
  }
  // (M4 build-out 2 fix round, the blind judge on F77-face at f9ab95bd: "the beard is a single grey clump with no wisps breaking
  //  its outline against the shirt".) Wisps on the silhouette: single fine hairs that leave the mass at its lower edge and down
  //  its sides and carry on 1-2.6 cm past it, out from the face and falling, each its own lean and curl, so the beard's outline
  //  against the fleece is broken hair, not a cut edge. Twenty-two of them (the near tier's 30,000 triangles hold no more). Values within the mass's own (0.5-0.62), a step under the fringe's
  //  lightest so they read as hair, not pale strokes. Drawn after every other card, so the cards before keep their randoms
  let wispN = 0;
  for (let k = 0; k < 22; k++) {
    const c = Math.round(mix(2, NC - 2, (k + 0.15 + 0.7 * R()) / 22)), col = G.cols[c], qa = qaOf(col.az);
    if (qa > 0.96) continue;
    // the lower edge from one row to four over the tip; down the sides (the outer third) anywhere from the cheek down
    const side = qa > 0.66;
    const r0 = side ? Math.floor(mix(2, NF - 2, R())) : NF - 1 - Math.floor(R() * 3);
    const pts = [], nrm = [];
    // (four points a wisp: its root and one row in the mass, then two past it; the near tier stays under its 30,000 triangles)
    for (let r = r0; r <= Math.min(NF + 1, r0 + 1); r++) { const n2 = nOf(col, r); pts.push(off(col.pts[r], n2, r === r0 ? -0.0008 : 0.0007 + 0.0004 * (r - r0))); nrm.push(n2); }
    if (pts.length < 2) continue;
    const last = pts[pts.length - 1], prev = pts[pts.length - 2], nL = nrm[nrm.length - 1];
    const flow = V.norm(V.sub(last, prev));
    const ext = mix(0.01, 0.026, Math.pow(R(), 0.8)) * (side ? 0.8 : 1);
    const out1 = side ? mix(0.35, 0.7, R()) : mix(0.15, 0.4, R()), curl = (R() - 0.5) * 0.5;
    const dirW = V.norm(V.add(V.add(flow, V.mul(nL, out1)), [curl * Math.cos(col.az), -0.25, -curl * Math.sin(col.az)]));
    const p1 = V.add(last, V.mul(dirW, ext * 0.5));
    const p2 = V.add(V.add(last, V.mul(dirW, ext)), [0, -ext * 0.18, 0]);
    pts.push(p1, p2); nrm.push(nL, nL);
    cardT(pts, nrm, mix(0.0015, 0.0026, R()), mix(0.5, 0.62, R()), tint(), (R() - 0.5) * 0.4);
    wispN++;
  }
  beardCards.wisps = wispN;
  const g = joinC(out);
  if (process.env.R5_NPC_LOG) console.error(`  tavo beard cards: ${beardCards.wisps} outline wisps, ${out.length} cards (${beardCards.fringe} in the fringe, ${beardCards.shell} in the shell's ${beardCards.clumps} clumps, ${beardCards.edge} on the top edge), ${g.idx.length / 3} tris`);
  return g;
}

/**
 * (M4 w15 round 3) Hair over his moustache. Filmed at 68dbd271 it read as one smooth, waxy pale slab: a modelled mass painted
 * in soft locks, with nothing breaking its surface or its lower edge. Fine single hairs (the atlas's BEARD_FINE) now lie over
 * it, each rooted just under its surface at the root under the nose and running out and down its wing as its own locks do,
 * 0.5-1 mm off it, their ends 1-3.5 mm past its lower edge over the lip, so its outline is hair ends and its face is strands
 * of uneven value, the roots greyer. Rigid on the head, on the near hair draw.
 */
function moustacheCards(ctx) {
  const M = moustacheMass.grid, G = beardMass.grid, { J } = ctx;
  if (!M || !G) return emptyGeo();
  const sk = P.rigid(J.Head), R = rand(5521), A = PEOPLE_ATLAS;
  const cellF = A.beardFine[2] / A.beardFineCells;
  const out = [];
  // (M4 w20 fix round, the judge at cf3e8ebb, F77-face: the moustache "still a zig-zag striped band; break it into clumps like
  //  the beard". Its 34 single cards each ran down its own column, side by side, each its own value: light and dark stripes
  //  down each wing.) Now clumps, as the beard's shell (beardCards, M4 w20): 2-3 fine hairs rooted a column or two apart
  //  that run out and down the wing together and meet at one point just past the lower edge, so the moustache is a row of
  //  tapering locks with their own points. Each clump its own value (within the mass's own, 0.52-0.62), its hairs within 5 %
  //  of it; a hair's root inside the mass, narrow, its tip narrowing to the clump's point and a step darker over the lip.
  //  Clumps overlap (about 3 mm apart, each 4-6 mm across at its root). None on the parting under the nose
  // (M4 w21: filmed at 23a0b75d, F77-face, the clumps were hard to see on the pale mass: 24 clumps (was 15) now cover it, each
  //  a step lighter than the darker mass under them (0.6-0.72, was 0.52-0.62), so the moustache reads as hair lying over the
  //  lip, light strands with shade between them, and its lower edge as hair ends)
  const NCL = 24;
  let clumps = 0;
  for (let k = 0; k < NCL; k++) {
    const f = (k + 0.2 + 0.6 * R()) / NCL, kk = f * 2 - 1;
    // (M4 w21, second step: filmed at 06f76396 the clumps nearest the parting drew a pale chevron over the middle of the lip,
    //  and their points a row of pale flecks on the lip's line: none within 0.12 of the parting, those near it darker, and every
    //  point ends nearer the edge and darker)
    if (Math.abs(kk) < 0.12) continue;
    const c = Math.round((kk + 1) / 2 * M.MC), colC = M.mcols[c];
    const nC = V.norm([colC[M.MR][0], 0, colC[M.MR][2] - G.cz]);
    const dirC = V.norm(V.sub(colC[M.MR], colC[M.MR - 1]));
    // (M4 w21 fix round: filmed at a52d9574, F77-face, pages 9 and 13, the points 0.2-0.8 mm past the edge still drew pale ticks
    //  along the lip's line, a point's last mm against the dark mouth: every point now ends on the mass, 0.4-0.9 mm short of
    //  its edge, so the outline is the mass's own soft tips and no hair crosses the lip's line)
    const tipC = V.add(V.add(colC[M.MR], V.mul(nC, 0.0005)), V.mul(dirC, -0.0009 + 0.0005 * R()));
    const nHair = R() < 0.3 ? 2 : 3;
    const shadeC = mix(0.6, 0.72, R()) * mix(1, 0.86, smooth(0.45, 0.9, Math.abs(kk))) * mix(0.84, 1, smooth(0.12, 0.35, Math.abs(kk)));
    const warm = R() < 0.5 ? [1.02, 1, 0.96] : [0.97, 1, 1.02];
    const r0 = 1 + Math.floor(R() * 2);
    for (let h = 0; h < nHair; h++) {
      const ch = Math.max(0, Math.min(M.MC, Math.round(c + (h - (nHair - 1) / 2) * mix(1.2, 2.2, R())))), colH = M.mcols[ch];
      // (its last point a row short of the edge, so the hair runs on to its point and does not fold back)
      const rows = [r0, Math.round((r0 + M.MR - 1) / 2), M.MR - 1];
      const pts = [], nrm = [];
      rows.forEach((r, q) => {
        const t = q / (rows.length - 1), kq = Math.pow(t, 1.5) * 0.85;
        const pH = colH[r], pC = colC[r], n = V.norm([pH[0], 0, pH[2] - G.cz]);
        const p = V.add(V.mul(pH, 1 - kq), V.mul(pC, kq));
        pts.push(V.add(p, V.mul(n, q === 0 ? -0.0012 : 0.0005 + 0.0004 * R()))); nrm.push(n);
      });
      pts.push(V.add(tipC, [(R() - 0.5) * 0.0005, (R() - 0.5) * 0.0005, (R() - 0.5) * 0.0005])); nrm.push(nC);
      const K = pts.length, sd = [];
      for (let q = 0; q < K; q++) { const tv = V.norm(V.sub(pts[Math.min(K - 1, q + 1)], pts[Math.max(0, q - 1)])); sd.push(V.norm(V.cross(nrm[q], tv))); }
      const wd = mix(0.0025, 0.0036, R()) * (1 - 0.3 * smooth(0.7, 1, Math.abs(kk))), shade = shadeC * mix(0.95, 1.05, R());
      const win = fineWin(A, R, pts, wd); void cellF;
      const uk = underK(nrm[0]);
      out.push(strandCard(pts, { side: sd, nrm, width: (t) => wd * (0.25 + 0.75 * smooth(0, 0.25, t)) * (1 - 0.6 * Math.pow(t, 1.2)), win, W: A.W, col: (t) => strandCol(FOG.beard, shade * BEARD_CARD_K * uk * mix(0.94, 1, smooth(0, 0.4, t)) * mix(1, 0.72, smooth(0.7, 1, t)), warm), skin: sk }));
    }
    clumps++;
  }
  moustacheCards.clumps = clumps;
  const g = joinC(out);
  if (process.env.R5_NPC_LOG) console.error(`  tavo moustache cards: ${out.length} hairs in ${moustacheCards.clumps} clumps, ${g.idx.length / 3} tris`);
  return g;
}

/**
 * A sheepskin's cut edge, ragged (M4 w7): the hide is cut by hand, so its lowest row is eaten back unevenly (up to most of a
 * row) on a slow and a quick wave; the row above follows a little. P.capelet's grid: (rows + 1) x (seg + 1), the last column
 * the first again.
 */
function raggedEdge(g, { rows, seg, seed = 7 }) {
  const cn = seg + 1;
  const at = (r, c) => [g.pos[(r * cn + c) * 3], g.pos[(r * cn + c) * 3 + 1], g.pos[(r * cn + c) * 3 + 2]];
  const set = (r, c, p) => { for (let q = 0; q < 3; q++) g.pos[(r * cn + c) * 3 + q] = p[q]; };
  for (let c = 0; c < cn; c++) {
    const th = (c % seg) / seg * Math.PI * 2;
    const a = noise3(Math.cos(th) * 3, Math.sin(th) * 3, seed), b = noise3(Math.cos(th) * 9, Math.sin(th) * 9, seed + 2.7);
    const s = clamp((a - 0.35) * 1.5 + (b - 0.5) * 0.9) * 0.85;
    if (s <= 0) continue;
    const e = at(rows, c), u = at(rows - 1, c), u2 = at(rows - 2, c);
    set(rows, c, V.add(V.mul(e, 1 - s), V.mul(u, s)));
    set(rows - 1, c, V.add(V.mul(u, 1 - 0.3 * s), V.mul(u2, 0.3 * s)));
  }
  return g;
}

/**
 * The near sheepskin on the shared people atlas (M4 w7: at 7e5d6d64 the painted fleece read as blurry cream noise): the hide's
 * own surface, each quad its own four vertices, UVs from the surface's length in metres at 0.5 mm a texel in the repeating
 * fleece tile (curled locks in its normal map), so the wool's size is the same everywhere on him. A cream vertex colour,
 * shaded under and grubby low on the chest. And the cut edge's wool: cards of crimped locks hanging off the edge (its outline
 * ragged).
 */
function fleeceNear(ctx, g, { rows, seg }) {
  const A = PEOPLE_ATLAS, F = A.fleece, cn = seg + 1;
  const at = (r, c) => [g.pos[(r * cn + c) * 3], g.pos[(r * cn + c) * 3 + 1], g.pos[(r * cn + c) * 3 + 2]];
  const nAt = (r, c) => [g.nrm[(r * cn + c) * 3], g.nrm[(r * cn + c) * 3 + 1], g.nrm[(r * cn + c) * 3 + 2]];
  // The hide is a cone that flares from the neck, so it is unrolled as a cone (M4 w7: at 32a336e2 metres along each row made
  // the wool shear into long streaks on his right side, where the rows' lengths had drifted apart): each column's length down
  // from the neck is the distance from the cone's tip, the neck's length round from the front the angle; the cut is at the back
  const Vm = new Float64Array((rows + 1) * cn), S = new Float64Array(cn);
  for (let c = 0; c < cn; c++) for (let r = 1; r <= rows; r++) Vm[r * cn + c] = Vm[(r - 1) * cn + c] + Math.hypot(...V.sub(at(r, c), at(r - 1, c)));
  for (let c = 1; c < cn; c++) S[c] = S[c - 1] + Math.hypot(...V.sub(at(0, c), at(0, c - 1)));
  let cBot = 0, vBot = 0;
  for (let c = 1; c < cn; c++) cBot += Math.hypot(...V.sub(at(rows, c), at(rows, c - 1)));
  for (let c = 0; c < seg; c++) vBot += Vm[rows * cn + c] / seg;
  const C0 = S[cn - 1], Th = Math.max(0.05, (cBot - C0) / Math.max(0.01, vBot)), d0 = C0 / Th;
  const half = Math.floor(seg / 2);
  // a quad's corners: the neck's arc from the front, going round one way for the front half and the other way for the back half
  const flat = (r, c, back) => { const sArc = back ? S[c] - C0 : S[c], rho = d0 + Vm[r * cn + c], ph = sArc / d0; return [rho * Math.sin(ph), rho * Math.cos(ph) - d0]; };
  if (process.env.R5_NPC_LOG) console.error(`  tavo near fleece: unrolled as a cone, neck ${(C0 * 100).toFixed(1)} cm round, edge ${(cBot * 100).toFixed(1)} cm, ${(vBot * 100).toFixed(1)} cm deep, tip ${(d0 * 100).toFixed(1)} cm above the neck`);
  const tint = (() => { const n = srgbLin(225 / 255); return [1, 3, 5].map((i) => Math.min(1, srgbLin(parseInt(FOG.fleece.slice(i, i + 2), 16) / 255) / n)); })();
  const o = emptyGeo();
  for (let r = 0; r < rows; r++) for (let c = 0; c < seg; c++) {
    const corners = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
    const back = c >= half;
    const fl = corners.map(([rr, cc]) => flat(rr, cc, back).map((m) => m / F.mPerPx));
    const ox = Math.floor(Math.min(...fl.map((q) => q[0])) / F.period) * F.period, oy = Math.floor(Math.min(...fl.map((q) => q[1])) / F.period) * F.period;
    const base = o.pos.length / 3;
    for (let q = 0; q < 4; q++) {
      const [rr, cc] = corners[q], p = at(rr, cc), n = nAt(rr, cc);
      o.pos.push(...p); o.nrm.push(...n);
      o.uv.push((F.rect[0] + fl[q][0] - ox) / A.W, (F.rect[1] + fl[q][1] - oy) / A.W);
      const sk = ctx.skinNear(p); o.jnt.push(...sk.j); o.wgt.push(...sk.w);
      // shade: the underside and the chest's low wool in shade and grubby; the cut edge's last row a little darker
      const k = (0.84 + 0.16 * smooth(-0.6, 0.5, n[1])) * (1 - 0.12 * smooth(1.42, 1.3, p[1]) * smooth(0.02, 0.12, p[2])) * (rr === rows ? 0.9 : 1);
      o.col.push(tint[0] * k, tint[1] * k * 0.99, tint[2] * k * 0.97, 1);
    }
    o.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    const spanPx = Math.max(...fl.map((q) => Math.max(q[0] - ox, q[1] - oy)));
    fleeceNear.maxSpanPx = Math.max(fleeceNear.maxSpanPx || 0, spanPx - F.period);
  }
  fixWinding(o);
  if ((fleeceNear.maxSpanPx || 0) > F.rect[2] - F.period) throw new Error(`[tavo] a fleece quad runs ${fleeceNear.maxSpanPx.toFixed(0)} px past the tile's period (margin ${F.rect[2] - F.period})`);
  // the cut edge's wool: crimped locks hanging off the edge, in the hide's own lean and a little down, standing off it
  // (M4 w8: at be6c5f8a they read as loose white flecks along the edge in profile and from behind: none now; the edge's
  //  outline is the hide's own ragged cut, raggedEdge)
  const R = rand(5150), cards = [];
  const edgeCards = false;
  const wtint = strandTint(FOG.fleece);
  for (let cf = R() * 0.6; edgeCards && cf < seg; cf += 0.85 + 0.5 * R()) {
    const c = Math.floor(cf), f = cf - c, c1 = c + 1;
    const lerp = (a, b) => V.add(V.mul(a, 1 - f), V.mul(b, f));
    const e = lerp(at(rows, c), at(rows, c1)), u = lerp(at(rows - 1, c), at(rows - 1, c1));
    const n0 = V.norm(lerp(nAt(rows, c), nAt(rows, c1)));
    const down = V.norm(V.add(V.norm(V.sub(e, u)), [0, -0.6, 0]));
    const L = 0.018 + 0.016 * R(), K = 4;
    const root = V.add(V.add(e, V.mul(V.norm(V.sub(u, e)), 0.006)), V.mul(n0, 0.002));
    const pts = [], nrm = [], side = [];
    for (let q = 0; q < K; q++) { const t = q / (K - 1); pts.push(V.add(V.add(root, V.mul(down, L * t)), V.mul(n0, 0.0015 + 0.004 * t))); nrm.push(n0); }
    for (let q = 0; q < K; q++) { const tv = V.norm(V.sub(pts[Math.min(K - 1, q + 1)], pts[Math.max(0, q - 1)])); side.push(V.norm(V.cross(nrm[q], tv))); }
    const wd = 0.016 + 0.01 * R(), ww = Math.min(200, wd / 0.00025), u0 = A.wool[0] + R() * (A.wool[2] - ww);
    const shade = (0.82 + 0.16 * smooth(-0.6, 0.5, n0[1])) * (1 - 0.1 * smooth(1.42, 1.3, e[1]));
    cards.push(strandCard(pts, { side, nrm, width: () => wd, win: [u0, A.wool[1], ww, A.wool[3]], W: A.W, col: (t) => [wtint[0] * shade * mix(0.85, 1, t), wtint[1] * shade * mix(0.85, 1, t), wtint[2] * shade * mix(0.85, 1, t), 1], skin: (p) => ctx.skinNear(p) }));
  }
  const edge = joinC(cards);
  if (process.env.R5_NPC_LOG) console.error(`  tavo near fleece: ${o.idx.length / 3} tris on the fleece tile, ${cards.length} edge cards (${edge.idx.length / 3} tris)`);
  return joinC([o, edge]);
}

/**
 * The sheepskin's body in lumps (M4 w6: at e1699a59 its 100 round locks stood on a smooth hide and read as popcorn up close).
 * The hide itself is moved out along its normal in uneven lumps of wool, 3-4 cm across and up to 6 mm high, so the fleece has
 * a lumpy outline and shading; the neck's row stays where it is.
 */
/**
 * (M4 w21 fix round) The sheepskin's collar in to his neck at the back. Filmed at a52d9574 (F77-face, and F20 / F77 and their
 * hands lenses at 23a0b75d and 0ef96bf0) a dark brown patch showed in the fleece behind his neck and read as a hole: the
 * inside of the collar's back, in the shade of his neck, seen over his shoulder through an 18-30 mm gap between the collar's
 * edge and his nape (posed in Node over his four clips). Round the back (from 110 deg off the front, full from 150) its top
 * three rows are drawn in toward the capelet's centre, the edge 11 mm, so the collar sits on his nape and its inside shows
 * as a thin rim. The front and sides are unchanged.
 */
function collarBack(g, { rows, seg }) {
  const cn = seg + 1, c0 = [0, 1.33, -0.015], pull = [0.011, 0.0065, 0.0025];
  for (let r = 0; r < Math.min(rows, pull.length); r++) for (let c = 0; c < cn; c++) {
    const i = r * cn + c, p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
    const az = Math.abs(Math.atan2(p[0], p[2] - c0[2])) * 180 / Math.PI;
    const k = pull[r] * smooth(110, 150, az);
    if (k <= 0) continue;
    const d = V.norm(V.sub(p, c0));
    for (let q = 0; q < 3; q++) g.pos[i * 3 + q] -= d[q] * k;
  }
  return g;
}

function lumpy(g, { rows, seg, amp = 0.006, seed = 3 }) {
  const cn = seg + 1;
  for (let r = 1; r <= rows; r++) for (let c = 0; c < cn; c++) {
    const i = r * cn + c, x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    const a = noise3(x * 30 + seed, y * 24, z * 30), b = noise3(x * 75, y * 60 + seed, z * 75);
    const k = amp * smooth(0, 0.3, r / rows) * (0.6 * smooth(0.3, 0.75, a) + 0.4 * b);
    for (let q = 0; q < 3; q++) g.pos[i * 3 + q] += g.nrm[i * 3 + q] * k;
  }
  return recomputeGeoNormals(g);
}

/**
 * A cord: a hard-twisted twine wound twice round the sash and tied in front, its two ends hanging, each with an overhand
 * knot and a frayed tip, on a chain of their own so they swing.
 */
function sashCord(ctx, { y = 1.035, xKnot = -0.055 }) {
  const J = ctx.J, grid = ctx.grid(), trunk = P.trunkSkin(J), cz = -0.012;
  const radius = (th, yy) => { const d = [Math.sin(th), 0, Math.cos(th)], far = 0.5; const t = grid.cast(d[0] * far, yy, cz + d[2] * far, -d[0], 0, -d[2], far, 0.0001); return t >= 0 ? far - t : 0.15; };
  const r0 = radius(0, y);
  if (process.env.R5_NPC_LOG) console.error(`  tavo sash cord: waist radius at the front ${(r0 * 1000).toFixed(0)} mm, at the side ${(radius(Math.PI / 2, y) * 1000).toFixed(0)}, behind ${(radius(Math.PI, y) * 1000).toFixed(0)}`);
  const th0 = Math.asin(Math.max(-0.9, Math.min(0.9, xKnot / r0)));
  const pts = [];
  const N = 80;
  for (let i = 0; i <= N; i++) {
    const u = i / N, th = th0 + u * Math.PI * 4;
    const yy = y + 0.013 - 0.026 * u + 0.002 * Math.sin(u * 37);
    const r = radius(th, yy) + 0.0032;
    pts.push([Math.sin(th) * r, yy, cz + Math.cos(th) * r]);
  }
  const twine = (u, v) => [u, v];
  const wound = P.tube(pts, { r: () => 0.0029, ring: 4, along: N, skin: (q) => trunk(q[1]), uv: twine, cap: false });
  const k = [Math.sin(th0) * (r0 + 0.006), y, cz + Math.cos(th0) * (r0 + 0.006)];
  const knot = bun(k, { rx: 0.011, ry: 0.009, rz: 0.008, seg: 8, rings: 5, joint: J.pelvis, uvRect: [0, 0, 1, 1], ridges: 3, tilt: [0.3, 1, 0.2] });
  // the two ends hang from the knot, short and close to the sash
  // (M4 w8: at be6c5f8a the two 21 cm ends, on a swinging chain of their own, stood out sideways from his waist like a stick
  //  (F77-quarter), and each tapered to a sharp point after its knot, like the prongs of a fork (F77-hands). Now they are
  //  9-11 cm long, hang straight down on the pelvis, and each ends in a knot with a short blunt tuft below it)
  const trunkSk = (q) => trunk(q[1]);
  const ends = [];
  for (const [ox, len, kAt] of [[-0.006, 0.11, 0.78], [0.007, 0.09, 0.74]]) {
    const ep = [0, 0.33, 0.66, 1].map((f) => [k[0] + ox * f - 0.004 * f, k[1] - 0.006 - len * f, k[2] + 0.004 + 0.003 * Math.sin(f * Math.PI)]);
    const rr = (u) => {
      const knotB = 0.0058 * Math.exp(-(((u - kAt) / 0.05) ** 2));
      // past the knot the twine's strands open a little into a blunt tuft
      return Math.max(0.0026 * (1 - 0.1 * u) + 0.0012 * smooth(0.86, 1, u), knotB);
    };
    ends.push(P.tube(ep, { r: rr, ring: 5, along: 10, skin: trunkSk, uv: twine, cap: true }));
  }
  return { wound, knot, ends: joinG(ends) };
}

/**
 * A twine wound round the palm of his right hand (a net-maker carries his work on him): turns over the back of the hand and
 * across the palm, between the thumb and the fingers, and from the last turn into the roll of twine his fist holds
 * (twineRoll). Rigid on the hand; the turns follow the hand's own cross-section.
 * (M4 w15 round 3: filmed at 68dbd271 the turns showed only as straight pale bars across the back of the hand, their ends cut
 *  where they went into the skin at its sides, and the loose end hung off past the fingers as a stick. The skin the near tier
 *  ships is the hand simplified by half, which stands out of the bind mesh's cross-section at the sides by a few millimetres,
 *  and in his pose the flesh by the knuckles moves with the fingers. Now the turns lie 4.6 mm out from the bind skin, not
 *  2.6, nearer the wrist (0.2-0.52 of the way to the knuckles, where the hand's flesh moves with the hand alone and clear of
 *  the roll in the fist), three and a half of them, each a little thicker and crossing the last at a slant, and the end runs
 *  from the last turn under the palm into the roll, so the twine is one line from the hand into the fist.)
 */
const TWINE_FIT_FILE = new URL('./tavo-twine-fit.json', import.meta.url);
/** (round 5) The twine's fit to his posed hand (fit-twine.mjs): { r, wound: [metres out per point] }; none: as round 4. */
const twineFit = () => (existsSync(TWINE_FIT_FILE) ? JSON.parse(readFileSync(TWINE_FIT_FILE, 'utf8')) : {});
function handTwine(ctx, roll) {
  const TWINE_FIT = twineFit();
  const { J } = ctx, grid = ctx.grid();
  const { joints, dy } = BIND;
  const at = (n) => { const j = joints.find((q) => q.getName() === n); const w = j.getWorldMatrix(); return [w[12], w[13] - dy, w[14]]; };
  const wrist = at('hand_r'), mcp = at('middle_01_r'), idx1 = at('index_01_r'), pky = at('pinky_01_r');
  // the palm's middle line and its cross-section, from outside in (the thumb is clamped out)
  const cz = (idx1[2] + pky[2]) / 2;
  const centreAt = (x) => { const t = (x - wrist[0]) / (mcp[0] - wrist[0]); return [x, mix(wrist[1], mcp[1], t) - 0.004, cz]; };
  const rAt = (x, th) => {
    const c = centreAt(x), d = [0, Math.cos(th), Math.sin(th)], far = 0.08;
    const t = grid.cast(c[0], c[1] + d[1] * far, c[2] + d[2] * far, 0, -d[1], -d[2], far, 0.0001);
    return t >= 0 ? far - t : null;
  };
  const turns = 3.5, PER = TWINE_FIT.perTurn ?? 18, N = Math.round(turns * PER);
  const x0 = wrist[0] + (mcp[0] - wrist[0]) * 0.2, x1 = wrist[0] + (mcp[0] - wrist[0]) * 0.52;
  // each angle's radius: the largest over the span (the turns must clear the whole of it), so the thumb's root does not pull
  // a turn out past the ellipse below
  const ring = [];
  for (let a = 0; a < 20; a++) {
    const th = a / 20 * Math.PI * 2, rs = [];
    for (let k = 0; k <= 4; k++) { const r = rAt(mix(x0, x1, k / 4), th); if (r) rs.push(r); }
    rs.sort((p, q) => p - q);
    ring.push(rs.length ? rs[Math.min(rs.length - 1, Math.floor(rs.length * 0.75))] : 0.03);
  }
  // between the four sides (back, index side, palm, little-finger side) the turn follows the ellipse they make, within 15 %
  // (the thumb's root stands out of the palm toward the index side, and a turn must pass between it and the fingers)
  const ell = ring.map((_, a) => {
    const th = a / 20 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    const A = c >= 0 ? ring[0] : ring[10], B = s >= 0 ? Math.min(ring[5], ring[15] * 1.15) : ring[15];
    return 1 / Math.sqrt((c / A) ** 2 + (s / B) ** 2);
  });
  for (let a = 0; a < 20; a++) ring[a] = Math.max(ell[a] * 0.98, Math.min(ring[a], ell[a] * 1.15));
  if (process.env.R5_NPC_LOG) console.error(`  tavo hand twine: palm x ${x0.toFixed(3)}..${x1.toFixed(3)}, centre y ${centreAt(x0)[1].toFixed(3)} z ${cz.toFixed(3)}, ring radii ${ring.map((r) => (r * 1000).toFixed(0)).join(' ')} mm; knuckle vertices moved ${knottedKnuckles.moved}, fingertip vertices rounded ${knottedKnuckles.tips}`);
  // (round 3, filmed at 48f5543a: on the index side the turns still went into the skin and showed cut ends. In his closed
  //  grip (tavo-hands.mjs GRIP_R, the same over every clip) the thumb's root swells out of the bind cross-section by up to
  //  15 mm toward the palm, and the little finger's side by up to 10 mm toward the back: that flesh moves with the thumb and
  //  the fingers. Measured in Node on the posed GLB per twentieth of a turn, the turns go out over it, smoothed round the
  //  turn so they do not kink. (Skinned to the flesh under each ring instead, the turns bunched up over the thumb's root.))
  // (round 4: the twine-in-skin test (hands.test.mjs) found the first turns still 2.2 mm into the thumb's root at
  //  Idle_Talking_Loop 0.9, where the clip turns the forearm and the root swells most: 1.5-4.5 mm more over it)
  const GRIP_OUT0 = [0, 0, 0.5, 2.5, 4.5, 17.5, 22.5, 21, 10.5, 1.5, 2, 0.5, 0.5, 3.5, 1, 3, 4.5, 6.5, 12, 2];
  const GRIP_OUT = GRIP_OUT0.map((_, a) => (GRIP_OUT0[(a + 19) % 20] + 2 * GRIP_OUT0[a] + GRIP_OUT0[(a + 1) % 20]) / 4000);
  for (let a = 0; a < 20; a++) ring[a] += GRIP_OUT[a];
  const ringAt = (th) => { const f = ((th / (Math.PI * 2)) % 1 + 1) % 1 * 20, a = Math.floor(f) % 20, t = f - Math.floor(f); return mix(ring[a], ring[(a + 1) % 20], t); };
  // (round 5, filmed at 08a6e8fd: the turns stood off both sides of his hand like a loose spring, a median 8 mm off his
  //  skin, up to 17. Every allowance above is the most over the span, the clips and the ring, so most of the turn stood off
  //  the flesh it passes. Now each point of the turn is pulled in onto the skin it actually passes, measured in Node on his
  //  posed GLB over the clips he plays (fit-twine.mjs writes tavo-twine-fit.json: `wound`, per point, metres along its
  //  ring's outward line, then `move`, per point, a step in the bind frame, so the cord's innermost side lies 0.6 mm off
  //  the skin where that skin comes nearest in any clip). And the cord is thinner, 3.6 mm across, not 4.8: net twine.)
  const TR = TWINE_FIT.r ?? 0.0024;
  // (wave 17: filmed at 47b1a0d2 the turns read as separate stiff rings: three and a half evenly spaced turns, each at the
  //  same slant, all parallel, one even pale colour, no end of its own. A cord wound round a hand by hand is not that. Now:
  //  - the turns cross: the second turn runs over the back of the hand slanting one way and the third the other way, the
  //    same distance up the hand where they pass its middle, so they cross in an X on the back; the others slant a little,
  //    each its own way, and the gaps between turns are uneven (about 6 to 14 mm);
  //  - where a later turn passes over an earlier one it rides up over it (lifted by up to one cord's thickness, the lift
  //    eased along the cord), so they lie on each other and never through;
  //  - a loose end: the cord's start lies under the turns along the back of the hand and comes out past the last turn
  //    toward the knuckles, its last 9 mm lifted off the skin and thinning, a cut end;
  //  - the whole line (end, turns) is one cord, its frame carried along it (no twist where it turns round the hand's sides);
  //  - painted with its own twist and its own value along it (dirtier and paler stretches), on a sheet slot of its own.
  //  Fit to his posed skin as before (fit-twine.mjs), each point to lie its lift plus 0.6 mm off the skin.)
  // where along the hand (0 the span's wrist end x0, 1 its knuckle end x1) each turn passes the back, and its slant (the
  // share of the span it moves by over its sides): per half turn, eased in between
  const B = [0.07, 0.17, 0.4, 0.4, 0.42, 0.6, 0.78, 0.86, 0.95], A = [0.05, 0.04, -0.27, -0.2, 0.27, 0.12, -0.08, -0.05, -0.05];
  const ease = (arr, f) => { const k = Math.max(0, Math.min(arr.length - 1.0001, f)), i = Math.floor(k), t = k - i, e = t * t * (3 - 2 * t); return mix(arr[i], arr[i + 1], e); };
  const span = x1 - x0;
  // the loose end, from its cut tip back to where it joins the first turn: along the back of the hand on its little-finger
  // side, from past the last turn toward the wrist under the later turns, bending into the first turn (bearing th, radians
  // off the back's middle, toward the thumb positive; f along the span)
  // (out from under the last turn it curls off toward the little finger's side, not straight down the hand like a stick)
  // (wave 17 fix round: filmed at fb66d13f the loose end hung straight down the hand like a stick, and where the cord
  //  starts it met the first turn at a sharp corner. Now its free end curls: out from under the last turn it runs on toward
  //  the knuckles, turns toward the little finger's side and hooks back toward the wrist; and its other end bends into the
  //  first turn along a curve, its last stretch already running round the hand as the turn does)
  const TAIL = [[0.92, -1.22], [1.04, -1.16], [1.1, -1.02], [1.06, -0.88], [0.92, -0.8], [0.66, -0.74], [0.4, -0.66], [0.2, -0.52], [0.1, -0.3]];
  const NT = TAIL.length;
  const M = NT + N + 1;
  const fit = (i) => (TWINE_FIT.wound?.length === M ? TWINE_FIT.wound[i] : 0);
  const par = [];
  for (const [f, th] of TAIL) par.push({ x: x0 + span * f, th, tail: true });
  for (let i = 0; i <= N; i++) {
    const u = i / N, ph = u * turns, th = ph * Math.PI * 2;
    par.push({ x: x0 + span * (ease(B, ph * 2) + ease(A, ph * 2) * Math.sin(th)), th, tail: false });
  }
  // a later stretch of cord rides over an earlier one where they cross (parametric: along the hand, and round it at the
  // ring's radius), eased along the cord over about a cord's width. By 1.6 radii, not 2: soft twine pulled tight presses
  // into the turn under it (0.7 mm at the crossing's middle, inside the cords), and the top cord's outside stays within the
  // twine's ceiling off the skin (hands.test.mjs, 7.5 mm)
  const need = 1.6 * TR;
  let lift = par.map(() => 0);
  for (let i = 0; i < M; i++) for (let j = 0; j < i - 5; j++) {
    const dth = Math.atan2(Math.sin(par[i].th - par[j].th), Math.cos(par[i].th - par[j].th));
    const d = Math.hypot(par[i].x - par[j].x, dth * ringAt(par[i].th));
    if (d < need) lift[i] = Math.max(lift[i], lift[j] + Math.sqrt(need * need - d * d));
  }
  for (let pass = 0; pass < 2; pass++) { const l0 = lift.slice(); lift = l0.map((v, i) => Math.max(v, 0.6 * Math.max(l0[Math.max(0, i - 1)], l0[Math.min(M - 1, i + 1)]))); }
  // the loose end's last 9 mm stand off the skin (it is not pulled down by a turn)
  const tailLen = []; { let acc = 0; for (let i = 0; i < NT; i++) { tailLen.push(acc); const q = par[i + 1]; acc += Math.hypot(q.x - par[i].x, (q.th - par[i].th) * 0.03); } }
  for (let i = 0; i < NT; i++) lift[i] += 0.0028 * (1 - smooth(0, 0.009, tailLen[i])) ** 1.5;
  const pts = [], out = [];
  for (let i = 0; i < M; i++) {
    const { x, th } = par[i];
    const c = centreAt(x), r = ringAt(th) + 0.0046 + fit(i);
    const mv = TWINE_FIT.move?.length === M ? TWINE_FIT.move[i] : [0, 0, 0];
    pts.push([x + mv[0], c[1] + Math.cos(th) * r + mv[1], c[2] + Math.sin(th) * r + mv[2]]);
    out.push([0, Math.cos(th), Math.sin(th)]);
  }
  // where the fit has drawn a later stretch down closer to an earlier one than `need` (it reads the skin, not the cord under
  // it), it is set back out along its own outward line until it lies on the earlier stretch; eased along the cord. Rigid on
  // the hand, so what holds here holds in every pose
  {
    let push = pts.map(() => 0);
    for (let i = 0; i < M; i++) for (let j = 0; j < i - 5; j++) {
      const d = V.sub(pts[i], pts[j]), o = out[i], b = V.dot(d, o), cc = V.dot(d, d) - need * need;
      if (cc >= 0) continue;
      // |d + t o| = need  ->  t = -b + sqrt(b^2 - cc)
      push[i] = Math.max(push[i], -b + Math.sqrt(b * b - cc));
    }
    for (let pass = 0; pass < 2; pass++) { const q0 = push.slice(); push = q0.map((v, i) => Math.max(v, 0.6 * Math.max(q0[Math.max(0, i - 1)], q0[Math.min(M - 1, i + 1)]))); }
    for (let i = 0; i < M; i++) if (push[i] > 0) pts[i] = V.add(pts[i], V.mul(out[i], push[i] + 0.0001));
    handTwine.pushed = push.filter((v) => v > 0).length;
  }
  handTwine.line = { pts, out, dy, r: TR, lift: lift.map((v) => +v.toFixed(5)), tail: NT };
  const sk = P.rigid(J.hand_r);
  // the cut tip thins a little (the twist opening), the rest is the cord's own width
  const rOf = (i) => TR * (i < NT ? mix(0.72, 1, smooth(0, 0.006, tailLen[i])) : 1);
  // (wave 17 fix round: the loose end sways. Its free part, from where it comes out from under the last turn to its cut
  //  tip, rides a short chain of its own on the hand (people/chains.js `twineEnd`: stiff, light, its bend held small, so it
  //  moves a few millimetres with his hand and never far off it); each point blends from the hand to the chain along it)
  let skinOf = () => sk;
  if (ctx.chain) {
    const free = 4, root = pts[free], tip = pts[0];
    const [jEnd] = ctx.chain('twineEnd', 'hand_r', [root, tip]);
    const L0 = tailLen[free] || 0.012;
    skinOf = (i) => {
      if (i >= free) return sk;
      const w = smooth(0, 1, 1 - tailLen[i] / L0) ** 1.2;
      return () => ({ j: [J.hand_r, jEnd, 0, 0], w: [1 - w, w, 0, 0] });
    };
  }
  const wound = cordTube(pts, { r: rOf, ring: 5, skin: (q, i) => skinOf(i)(q), out, seg: 12 });
  // the end: from the last turn (under the palm) along the palm toward the knuckles, into the roll's middle
  const e0 = pts[pts.length - 1];
  let end;
  if (roll) {
    // the roll's centre in this frame (gripCylinder works in the joints' own frame, as `at` reads them)
    const tgt = [roll.c.x, roll.c.y - dy, roll.c.z];
    const d = V.sub(tgt, e0), L = Math.hypot(...d), dn = V.mul(d, 1 / L);
    // (wave 17: 1 mm under the straight line, not 3: from the last turn as it now lies the end stood 7.9 mm off the palm's hollow)
    const mid = V.add(V.add(e0, V.mul(dn, L * 0.5)), [0, -0.001, 0]);
    handTwine.line.end = [e0, mid, V.add(tgt, V.mul(dn, -roll.r * 0.6))];
    end = P.tube(handTwine.line.end, { r: () => TR, ring: 5, along: 5, skin: sk, uv: (u, v) => [u, v], cap: false });
  } else {
    end = P.tube([e0, V.add(e0, [-0.03, -0.004, 0.006])], { r: () => TR, ring: 5, along: 3, skin: sk, uv: (u, v) => [u, v], cap: true });
  }
  // (fit-twine.mjs reads the centre line back: R5_TWINE_LINE names a scratch file)
  if (process.env.R5_TWINE_LINE) writeFileSync(process.env.R5_TWINE_LINE, JSON.stringify(handTwine.line));
  return { wound, end };
}
/** (wave 17) The hand twine's design as last built, for the asset's extras (build.mjs): bind-frame centre line (mm, the
 *  skeleton's dy taken off as the joints read it), radius, loose-end points, lift per point (m). */
export function twineRecord() {
  const L = handTwine.line;
  if (!L) return null;
  return { r: L.r, dy: +L.dy.toFixed(5), tail: L.tail, lift: L.lift, pts: L.pts.map((p) => p.map((v) => +v.toFixed(5))) };
}
/**
 * A cord along `pts` with its frame carried along it (rotation-minimising: no twist where the line turns), one ring of
 * `ring` sides at every point, `r(i)` per point; a cut end at the start (a flat cap), none at the end. uv: around, metres along.
 */
function cordTube(pts, { r, ring, skin, out, seg = 0 }) {
  const g = emptyGeo(), n = pts.length;
  const tan = pts.map((_, i) => V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  // the frame carried along the line, and the arc length to each point
  const S = [], arcs = [0];
  let s = V.norm(V.sub(out[0], V.mul(tan[0], V.dot(out[0], tan[0]))));
  for (let i = 0; i < n; i++) {
    if (i) { arcs.push(arcs[i - 1] + Math.hypot(...V.sub(pts[i], pts[i - 1]))); s = V.norm(V.sub(s, V.mul(tan[i], V.dot(s, tan[i])))); }
    S.push(s);
  }
  // (wave 17 fix round: `seg` points to a uv island, the cord's ring repeated where one island ends and the next starts, so
  //  the sheet packs a few short strips and not one strip as long as the whole cord, half a metre at 2.5x the sheet's density,
  //  which cost the rest of his outfit about 2 % of its texels)
  const per = seg > 0 ? seg : n;
  for (let s0 = 0; s0 < n - 1; s0 += per) {
    const s1 = Math.min(n - 1, s0 + per), base = g.pos.length / 3;
    for (let i = s0; i <= s1; i++) {
      const b = V.cross(tan[i], S[i]);
      for (let k = 0; k <= ring; k++) {
        const a = (k % ring) / ring * Math.PI * 2, nn = V.add(V.mul(S[i], Math.cos(a)), V.mul(b, Math.sin(a)));
        const q = V.add(pts[i], V.mul(nn, r(i)));
        g.pos.push(...q); g.nrm.push(...nn); g.uv.push(k / ring * 0.012, arcs[i] - arcs[s0]);
        const sk = skin(q, i); g.jnt.push(...sk.j); g.wgt.push(...sk.w);
      }
    }
    for (let i = 0; i < s1 - s0; i++) for (let k = 0; k < ring; k++) {
      const a = base + i * (ring + 1) + k, b = a + 1, c = a + ring + 1, d = c + 1;
      g.idx.push(a, c, b, b, c, d);
    }
  }
  // the cut end at the loose tip
  const base = g.pos.length / 3;
  g.pos.push(...pts[0]); g.nrm.push(...V.mul(tan[0], -1)); g.uv.push(0.006, 0);
  { const sk = skin(pts[0], 0); g.jnt.push(...sk.j); g.wgt.push(...sk.w); }
  for (let k = 0; k < ring; k++) g.idx.push(k, k + 1, base);
  return fixWinding(g);
}

/**
 * (M4 w15 round 3) The roll of net twine in his right fist (tavo-hands.mjs GRIP_R): twine wound on itself into a short thick
 * roll, its ends domed, across his palm at a slant. Rigid on the hand; painted as twine. Its place and size are the grip's,
 * so his fingers' pads lie on it.
 */
function twineRoll(ctx, roll) {
  const { J } = ctx, { dy } = BIND;
  const c = [roll.c.x, roll.c.y - dy, roll.c.z], a = [roll.axis.x, roll.axis.y, roll.axis.z], r = roll.r, h = 0.05;
  // a little fuller in the middle, the ends rounded over (a cop of twine), the turns a ripple round it
  // (round 3: filmed at 48f5543a each end, closed to a point on its axis, showed black flecks: its thin triangles there are cut
  //  flat on the sheet, with dark padding. The cop is wound on a hollow core: each end is a ring round a recessed hole 7 mm
  //  across, its floor 7 mm in, where the flecks are in shade)
  const core = r * 0.4;
  //  (the same nine profile points as before: no more triangles)
  const prof = [[0.0015, -h + 0.007], [core, -h], [r * 0.72, -h + 0.0015], [r, -h * 0.55], [r * 1.02, 0], [r, h * 0.55], [r * 0.72, h - 0.0015], [core, h], [0.0015, h - 0.007]];
  return P.lathe({ c, axis: a, prof, seg: 12, skin: P.rigid(J.hand_r), uv: (u, v) => ctx.uvOf('rope')([u, v]), ripple: (th, v) => 0.0005 * Math.sin(v * 46) });
}

/** A worn hem: the felt's lowest few centimetres eaten back unevenly (lifted up to `amp` m in places). */
function wornHem(g, { yHem, amp, seed = 5 }) {
  const n = g.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    const w = 1 - smooth(yHem + 0.012, yHem + 0.075, y);
    if (w <= 0) continue;
    const th = Math.atan2(x, z + 0.012);
    const a = noise3(Math.cos(th) * 2.2, Math.sin(th) * 2.2, seed), b = noise3(Math.cos(th) * 7, Math.sin(th) * 7, seed + 3);
    const lift = amp * clamp((a - 0.42) * 2.2 + (b - 0.5) * 0.6);
    g.pos[i * 3 + 1] = y + lift * w;
  }
  return g;
}

/**
 * Heavy felt hanging (M4 w7: at 7e5d6d64 the robe still read as a flat grey-green cone). On a P.skirt grid (its front face's
 * grid, its back face's twin, then the hem roll, 5 vertices per bottom-row vertex): the folds' valleys are made deeper and
 * narrower than their ridges (felt hangs in round ridges with tight valleys between), small gathers bunch at its top where
 * the sash holds it and die away down the skirt, and each valley is shaded in the vertex colour (the light does not reach in).
 */
function heavyHang(g, { rows, seg, cz = -0.012, valley = 1.35, gather = 0.0045, gatherN = 26, gatherTo = 0.3, shadeK = 0.3, seed = 3, hemRide = 0, backFull = 0, ridgeK = 0 }) {
  const cn = seg + 1, nF = (rows + 1) * cn;
  const k = new Float64Array(nF).fill(1), dark = new Float64Array(nF), dy = new Float64Array(nF);
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    let mean = 0;
    for (let c = 0; c < seg; c++) { const i = r * cn + c; mean += Math.hypot(g.pos[i * 3], g.pos[i * 3 + 2] - cz); }
    mean /= seg;
    for (let c = 0; c < cn; c++) {
      const i = r * cn + c, x = g.pos[i * 3], z = g.pos[i * 3 + 2] - cz, rr = Math.hypot(x, z), th = Math.atan2(x, z);
      const dev = rr - mean;
      const g0 = gather * (1 - smooth(0, gatherTo, v)) * Math.sin(th * gatherN + 1.7 * noise3(Math.cos(th) * 2, Math.sin(th) * 2, seed));
      const nd = (dev >= 0 ? dev : dev * valley) + g0;
      // (M4 w8) `backFull`: the felt hangs fuller behind, where it falls from the seat (m, at the hem); `hemRide`: the hem rides
      // up over each fold's ridge and drops in its valley, so the hem's line is a wave and not a level cut
      const back = backFull * Math.pow(v, 1.5) * Math.max(0, -Math.cos(th));
      k[i] = (mean + nd + back) / Math.max(1e-4, rr);
      dy[i] = hemRide * smooth(0.6, 1, v) * clamp(nd / 0.03, -1, 1);
      dark[i] = clamp(-nd / 0.03) * smooth(0, 0.35, v) + clamp(-g0 / gather) * 0.4 * (1 - smooth(0, gatherTo, v));
      // (M4 w7 check) `ridgeK`: a fold's ridge is rubbed and sun-faded paler, so the folds read from afar (negative dark)
      if (ridgeK) dark[i] -= (ridgeK / shadeK) * clamp(nd / 0.025) * smooth(0, 0.4, v);
    }
  }
  const n = g.pos.length / 3;
  const scaleAt = (j, f) => { g.pos[j * 3] *= f; g.pos[j * 3 + 2] = cz + (g.pos[j * 3 + 2] - cz) * f; };
  for (let i = 0; i < nF; i++) {
    scaleAt(i, k[i]);
    if (i + nF < n) scaleAt(i + nF, k[i]);
    g.pos[i * 3 + 1] += dy[i];
    if (i + nF < n) g.pos[(i + nF) * 3 + 1] += dy[i];
    const sh = 1 - shadeK * dark[i];
    for (let q = 0; q < 3; q++) g.col[i * 4 + q] *= sh;
  }
  for (let j = 2 * nF; j < n; j++) { const c = Math.floor((j - 2 * nF) / 5), i = rows * cn + Math.min(seg, c); scaleAt(j, k[i]); g.pos[j * 3 + 1] += dy[i]; for (let q = 0; q < 3; q++) g.col[j * 4 + q] *= 1 - shadeK * dark[i]; }
  return recomputeGeoNormals(g);
}

/**
 * The robe's body bloused over the sash (M4 w7): the felt above the sash is pulled up and bags out over it (up to 1.1 cm),
 * bunched in small gathers just above it, so the sash reads as holding the cloth in and the robe as having weight.
 */
function blouse(g, { y0 = 1.064, h = 0.11, amp = 0.011, cz = -0.012, seed = 5 }) {
  const n = g.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2] - cz;
    if (y <= y0 || y >= y0 + h) continue;
    const th = Math.atan2(x, z), rr = Math.hypot(x, z);
    const bump = Math.pow(Math.sin(Math.PI * (y - y0) / h), 0.8) * (0.75 + 0.5 * noise3(Math.cos(th) * 2.5, Math.sin(th) * 2.5, seed));
    const near = Math.exp(-(((y - y0 - 0.012) / 0.018) ** 2));
    const ga = 0.0035 * near * Math.sin(th * 24 + 1.5 * noise3(Math.cos(th) * 3, Math.sin(th) * 3, seed + 1));
    const f = (rr + amp * bump + ga) / Math.max(1e-4, rr);
    g.pos[i * 3] *= f; g.pos[i * 3 + 2] = cz + z * f;
    if (g.col && g.col.length === n * 4 && ga < 0) for (let q = 0; q < 3; q++) g.col[i * 4 + q] *= 1 + ga / 0.0035 * 0.25;
  }
  return recomputeGeoNormals(g);
}

/* ================================================================== the person */

// (M4 w22 fix round) his skin's tone at the mid-cheek. Was #80593C (hue 26 deg, an orange tan): with one colour over his whole
// sheet (oneSkin) the face read hot terracotta beside Brea's rose-brown (face skin mean hue 22.3 deg against her 12.9, and more
// saturated). Now a rose-brown at his own lightness (the same 0.3 R + 0.55 G + 0.15 B as before): hue 15 deg, HSV saturation
// 0.48 (Brea's #875446 is 13 deg, 0.48; the tone is the mid-cheek, and his face's mean sits about 2 deg under it). Measured on
// the shipped sheet (blurred 9 px, saturation >= 0.25, the face): mean hue 22.3 -> 13.1 deg (Brea 12.9), saturation 0.54 -> 0.50.
// (M4 w23) Darker and a little less saturated, to Brea's face: filmed beside her at 9603462b his skin read sunburnt orange next
// to her warm brown. His face's skin (../../skin-tone.mjs --sheet) was lighter than hers, V 0.472 against 0.418, and more
// saturated, 0.515 against 0.484; at the same lens his face's skin read V 0.467 on screen. #845445 -> #754D41 (x0.89 in value,
// saturation 0.48 -> 0.45, the same hue): sheet hue 11.4 / sat 0.487 / V 0.421 (Brea 11.8 / 0.484 / 0.418). His lines, spots,
// folds, the warm-cool zones and the mottle are layers over the tone and stay as they were.
// (M4 w23 fix round, step 2: on film, not only on the sheet. With his sheet at Brea's (V 0.415 against 0.418) his face still
//  read lighter and redder than hers on film: at the lens where the sun is on both faces (F77-facesun, F77-breafacesun, their
//  own shadows off; 642d4559) his skin read V 0.427 against her 0.374 and 0.355 (two runs), saturation 0.609 against 0.651
//  and 0.691; with one flat colour painted on both faces (cheek-probe-page.mjs calFlat) his face still took 1.2-1.3x the
//  light hers did at F77-face: his face is turned up into the light where hers is bowed. So his paint goes under hers by
//  about that much: x0.88 in value and a little more saturated (0.45 -> 0.48, the same hue): #754D41 -> #674236)
// (M4 build-out 2, the director's change 16 and the owner's "no sunburnt red": on film at 2b78c759 his face's skin read hue
//  17.7 deg against Brea's 21.8 at F77-breaface (skin-tone.mjs --frames), the same saturation (0.627 / 0.632) and value
//  (0.390 / 0.385): redder than hers by about 4 deg, which reads as sunburn. The tone turns 5 deg toward her warm brown at the
//  same value and saturation: #674236 -> #674636, hue 14.7 -> 19.6 deg)
export const TAVO_TONE = '#674636';

export const TAVO = {
  id: 'tavo', n: 12, rngN: 121, name: 'Elder Tavo', faction: 'fogcatchers', family: 'Ranger', sex: 'M', height: 1.7, age: 74, browK: 1.3,
  // (M4 w8: hairPaint was #C7C1B5; the painted hair above his ears read as a pink-white blotch: the paint lifts a grey head's
  //  hair up to 1.8x with a warm sheen, so a light grey went white and pink over his red-brown skin. A darker grey ends as grey)
  tone: TAVO_TONE, iris: '#3F3A2F', amber: '#584027', hair: '#CAC5BA', hairPaint: '#7A7772', greyHair: true,
  // (M4 w23 fix round: filmed at 29c1886f, F77-face, the whites of his eyes read brass or tan with a metallic band: the kit's
  //  default white [166, 148, 130], a darker tan than Brea's [182, 164, 146]. A soft off-white, as Guild Matron Ansel's)
  sclera: [182, 170, 158],
  // a long narrow face: a high hooked nose that stands well out, a heavy brow, cheeks fallen in under the bone, a narrow
  // jaw, a long chin, the lips rolled in (landmark offsets, game mm; see lib/archetypes.mjs). The hook: a hump on the
  // middle of the bridge and the tip pulled down (at d361beb1 the bridge and tip came forward together, a long straight nose)
  // (M4 w5 look: the hook stronger, a hump that stands well out over a tip pulled down and in; the brow heavier over hooded lids)
  face: { noseBridge: [0, 2.0, 5.5], hump: [0, 2.4, 10.5], humpAt: 0.42, noseTip: [0, -9.0, 6.0], cheek: [3.5, 4.0, -3.5], jaw: [-4.5, -6.5, -3.5], chin: [0, -13.0, 1.5], brow: [0, 3.0, 9.0], upperLip: [0, -4.0, -3.0] },
  head: { kind: 'wrap', dye: FOG.wrap, lining: FOG.wrapLining, seed: 212, tail: 'right', beard: 'straight' },
  // heavy lids: the skin over each eye hangs 4.2 mm (the kit's age rule gives 3.0 at 74)
  lidDrop: 4.2,
  // (wave 19 fix round, the judge at 1a403b91: counted as Tier 0 counts a person in models/npc/, near tier plus the shadow
  //  proxy, he was 30,813 of 30,000 and never graded, his file being in models/people/. His proxy, the one mesh the sun's
  //  cascades draw for him, at 1,100 triangles, not the kit's 2,000 (the simplifier stops near 1,250 on his pieces; the last
  //  step is the kit's grid pass): a robed man's outline in a shadow-map texel of several centimetres needs no more, and the
  //  near tier's own detail stays as it is)
  // (M4 w20: 1,000, so the beard's hair clumps fit under the cap with it)
  casterTris: 1000,
  // (M4 w6) his brows painted as long white hairs over a faint mass (at e1699a59 the kit's soft mass, made for dark brows, lifted
  // a white hair colour to a solid white bar); the long hairs over them are strand cards (browCards, M4 w7)
  // (at ef056334 they still read as a white band: fewer strokes, almost no mass)
  // (M4 w7: the strand cards carry the brows now; the paint under them is fewer, finer hairs)
  // (M4 w7 check at 508d62b6: with almost no painted body under them the card hairs read as scratches on bare skin: a soft
  //  grey body now, in the darker hair paint, so the brow has a shape and shade of its own under the hairs)
  // (M4 w9 check: the card hairs still read as spiky tufts: a fuller soft body under them)
  // (M4 w16 round 4: the kit's mass lifts his hair grey 1.9x, a pale pink band under the cards: off; oldFace paints the body)
  // (wave 18: filmed at d942eac3 these painted strokes, in his dark hair paint, read as blue-grey dashes in the brow against
  //  his golden-lit skin: 100, finer; the painted body and the cards carry the brow)
  brow: { mass: 0, strokes: 100, width: 0.00024, length: [0.004, 0.0075] },
  // (M4 w22) oneSkin first: the source's olive-yellow and orange patches taken to his one tone (../../one-skin.mjs)
  marks: { layers: [oneSkin({ tone: TAVO_TONE }), netMakerHands(), oldNeck()], faceLayers: oldFace() },
  // (round 5: and his neck's cords and windpipe in the mesh, oldNeckShape)
  shapeBody: ((knuckles, neck) => (prim, o) => { knuckles(prim, o); neck(prim, o); })(knottedKnuckles(), oldNeckShape()),
  // his face sheet's share, so his face texels per metre match Brea's (1.27 of hers at 2.3, Oro's; 1.10 at 1.45)
  faceK: 1.1,
  // an old man's build: thin arms and legs, the trunk a little narrower
  build: { torso: 0.95, arm: 0.9, leg: 0.94 },
  outfit: { key: 'tavo', def: null },
  // (M4 w7, R-M4-23) his hair draw is on the Fogcatchers' shared people atlas (wrap, lashes, strand cards, the near fleece)
  hairAtlas: PEOPLE_ATLAS,
  clips: {
    idle: ['Idle_Loop', 'Idle_Talking_Loop', 'Interact'], stage: ['Idle_Loop', 'Idle_Talking_Loop', 'Idle_Loop'],
    walk: { clip: 'Walk_Loop', ts: 0.78, lean: 0.12, swing: 0.55 },
    // (src/world/npc/people/person.js) the years in how he stands: bent forward at the upper back, the head lifted back
    // to look ahead, applied over every clip
    // stoop: the upper back bent forward (rad, over spine_02 and spine_03); lift: the neck and head tipped back up (rad)
    posture: { stoop: 0.2, lift: 0.14 },
  },
};

/* ================================================================== the outfit */

/**
 * A skirt with its front cut away, a whole column of the skirt's grid at a time: a column goes when its middle, averaged down
 * the skirt, is in front (z > 0) within `half` m of the middle line. (M4 w6: at e1699a59 the cut went triangle by triangle on
 * each triangle's own middle, so the folds made a stepped edge and one half-quad hung in the opening, a dark notch at the knee
 * in F77-quarter.) P.skirt's layout: its front face's grid, its back face's grid (the same order), then the hem roll, 5
 * vertices per bottom-row vertex.
 */
function openFront(g, half, { rows, seg }) {
  const cn = seg + 1, nF = (rows + 1) * cn, p = g.pos;
  const colX = [], colZ = [];
  for (let c = 0; c < cn; c++) { let x = 0, z = 0; for (let r = 0; r <= rows; r++) { const i = r * cn + c; x += p[i * 3]; z += p[i * 3 + 2]; } colX.push(x / (rows + 1)); colZ.push(z / (rows + 1)); }
  const colOf = (i) => (i < 2 * nF ? (i % nF) % cn : Math.floor((i - 2 * nF) / 5));
  const gone = (c) => { const x = (colX[c] + colX[c + 1]) / 2, z = (colZ[c] + colZ[c + 1]) / 2; return z > 0 && Math.abs(x) < half; };
  const idx = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const cs = [colOf(g.idx[t]), colOf(g.idx[t + 1]), colOf(g.idx[t + 2])];
    let c = Math.min(...cs);
    if (Math.max(...cs) - c > 1) c = Math.max(...cs);
    if (c < seg && gone(c)) continue;
    idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
  }
  return { ...g, idx };
}

/**
 * Keep a skirt outside another one (both P.skirt grids round the same upright axis): every front-face vertex closer to the
 * axis than the inner skirt's radius there plus `gap` is moved out to it, and its back-face twin with it.
 */
function clearOf(g, { rows, seg }, under, { rows: ur, seg: us, y0: uy0, y1: uy1 }, gap = 0.016, cz = -0.012) {
  const ucn = us + 1, TAU = Math.PI * 2;
  const uR = (r, c) => { const i = r * ucn + c; return Math.hypot(under.pos[i * 3], under.pos[i * 3 + 2] - cz); };
  const rAt = (th, y) => {
    const fc = (((th / TAU) % 1) + 1) % 1 * us, c0 = Math.min(us - 1, Math.floor(fc)), tc = fc - c0;
    const fr = clamp((uy0 - y) / (uy0 - uy1)) * ur, r0 = Math.min(ur - 1, Math.floor(fr)), tr = fr - r0;
    return mix(mix(uR(r0, c0), uR(r0, c0 + 1), tc), mix(uR(r0 + 1, c0), uR(r0 + 1, c0 + 1), tc), tr);
  };
  const cn = seg + 1, nF = (rows + 1) * cn;
  let moved = 0;
  for (let i = 0; i < nF; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    if (y > uy0 || y < uy1) continue;
    const rf = Math.hypot(x, z - cz), need = rAt(Math.atan2(x, z - cz), y) + gap;
    if (rf >= need) continue;
    const k = need / Math.max(1e-4, rf);
    for (const j of [i, i + nF]) { g.pos[j * 3] *= k; g.pos[j * 3 + 2] = cz + (g.pos[j * 3 + 2] - cz) * k; }
    moved++;
  }
  clearOf.moved = moved;
  if (process.env.R5_NPC_LOG) console.error(`  tavo robe: ${moved} felt vertices moved out of the under-robe`);
  return g;
}

/**
 * A skirt's outside face only (P.skirt returns its front face's vertices first, then the back face's, then the hem roll):
 * for a layer that is never seen from inside, the back face is triangles and sheet area spent on nothing.
 */
function outsideOnly(g, { rows, seg }) {
  const nF = (rows + 1) * (seg + 1);
  const idx = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const a = g.idx[t], b = g.idx[t + 1], c = g.idx[t + 2];
    if (a >= nF && a < 2 * nF && b >= nF && b < 2 * nF && c >= nF && c < 2 * nF) continue;
    idx.push(a, b, c);
  }
  return { ...g, idx };
}

/** The front panel's folds (its geometry, P.hangingSheet's wave with seed 3, and its paint share them). */
/**
 * (M4 w16 round 4) His shirt's collar on his own neck. The kit's collar option pushes a collar a flat distance out from a line
 * through the neck (14 mm for the people's ranger shirt), made for a superhero's neck: on his old neck the leather band stood
 * a finger's width off it at the front, where it shows under his beard. Filmed in steps: at a flat 5 or 8 mm it went into the
 * neck at the sides (his head tipped back and turned by his posture and the idle clip; the neck's skin under the band is
 * hidden, so Node has little skin there to read), and fitted bin by bin to the bind neck it went in at the sides too. So the
 * push goes round the neck: `front` over the front (within 25 deg of it), easing to `side` by 60 deg and on round the back
 * (as the kit's, which cleared there), ramping in up the neck as the kit's does. The line: x 0, z -0.012 (the kit's).
 */
const jointNeck = (ctx) => ctx.J.neck_01;
function collarHug(g, { y0 = 1.44, bandY0 = 1.468, front = 0.005, side = 0.014, cz = -0.012, neck = null, follow = 0 } = {}) {
  if (!g) return;
  const n = g.pos.length / 3;
  let moved = 0;
  for (let i = 0; i < n; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    const k = smooth(y0, y0 + 0.035, y);
    if (k <= 0) continue;
    const dx = x, dz = z - cz, l = Math.hypot(dx, dz) || 1;
    const az = Math.abs(Math.atan2(dx, dz)) * 180 / Math.PI;
    // (round 5: filmed at 08a6e8fd the shirt's front just above the leather tab under the band was pulled in with the band,
    //  9 mm behind where it had been, while the tab (below the ramp) stayed: a black slit opened between the tab's top and
    //  the shirt. Now only the band itself (from 1.468 m up at the front, 1.484 fully) takes the smaller push; below it the
    //  shirt keeps the kit's 14 mm, as at 48f5543a, so the tab lies on it)
    const band = smooth(bandY0, bandY0 + 0.016, y);
    const d = mix(side, mix(front, side, smooth(25, 60, az)), band) * k;
    g.pos[i * 3] = x + dx / l * d; g.pos[i * 3 + 2] = z + dz / l * d;
    // (round 5: measured in Node over his clips (collar.test.mjs) the band at the front stood a median 12 mm off his neck,
    //  2-9 in the bind pose: it rode his collarbones while his neck leaned in the clips. Now the band's top takes `follow`
    //  of its weight from the neck bone over the front and sides (not round the back, under the sheepskin, where the nape
    //  comes back over it as his head tips), so it goes where the neck goes; and the front's push is 3 mm, not 5)
    if (neck != null && follow > 0) {
      const t = follow * k * band * (1 - smooth(80, 120, az));
      const a = { j: g.jnt.slice(i * 4, i * 4 + 4), w: g.wgt.slice(i * 4, i * 4 + 4) };
      const b = blendSkin(a, { j: [neck, 0, 0, 0], w: [1, 0, 0, 0] }, t);
      for (let c = 0; c < 4; c++) { g.jnt[i * 4 + c] = b.j[c]; g.wgt[i * 4 + c] = b.w[c]; }
    }
    moved++;
  }
  if (process.env.R5_NPC_LOG) console.error(`  tavo collar hug: ${moved} shirt vertices out (front ${front * 1000} mm, sides and back ${side * 1000} mm)`);
}

const PANEL_FOLD = { amp: 0.011, n: 2.6, seed: 3, y0: 1.36, y1: 0.47, wTop: 0.125, wBot: 0.17 };
export const TAVO_OUTFIT = {
  sheet: {
    family: 'Ranger', painters: null,
    // (M4 w8: at 990ef5e7 the robe read flat; at 512² the normal map had half the texels of the colour) the normal map at 1024²
    maps: { normal: 1024, orm: 512 },
    // texels where they are seen: the shirt is mostly under the robe; the front panel carries the embroidery
    density: { shirt: 0.3, sleeves: 0.9, cuff: 0.9, trousers: 0.3, boots: 0.8, robeYoke: 1.15, robe: 1.1, robeSkirt: 1.05, panel: 1.7, panelHem: 1.0, fleece: 0.6, locks: 0.45, hideEdge: 0.5, underRobe: 0.45, cord: 0.5, beard: 4.8, moustache: 4.8, sash: 1.3, sashEnd: 1.2, sashKnot: 0.9, strap: 1.0, satchel: 1.2, flap: 1.2, horn: 0.8, wood: 0.9, twine: 0.9, handTwine: 2.5 },
  },
  parts: [
    // (round 3: 2,000, was 2,400: the shirt shows only at the collar and in the sheepskin's opening; the triangles go to the
    //  hair over his moustache and the top of his beard, under the near tier's 30,000)
    // (round 4: filmed at 48f5543a the shirt's leather collar band floated off his neck, a finger's width out all round: the kit
    //  stands a collar a flat 14 mm off the neck. At a flat 5-8 mm it went into the neck at the sides. collarHug (pieces) now
    //  pushes it 5 mm at the front, 14 at the sides and back)
    { part: 'Male_Ranger_Body', slot: 'shirt', dye: FOG.wool, target: 2000, shade: 1.0, cutBelow: 0.955 },
    // sleeves to the wrist (the hand starts at |x| 0.69)
    { part: 'Male_Ranger_Arms', slot: 'sleeves', dye: FOG.wool, target: 1500, cutX: 0.655, dropMat: /Regular/, cuff: FOG.wool },
    { part: 'Male_Ranger_Legs', slot: 'trousers', dye: FOG.trousers, target: 900, shade: 1.1 },
    { part: 'Male_Ranger_Feet_Boots', slot: 'boots', dye: FOG.boot, target: 1400, shade: 1.2 },
  ],
  pieces(ctx) {
    collarHug(ctx.partGeo('shirt'), { neck: jointNeck(ctx), follow: 0.6, front: 0.003 });
    // every helper's pieces take a slot of the sheet, in the order they are added
    const as = (...slots) => { let k = 0; return { ...ctx, add: (g, o = {}) => ctx.add(g, { ...o, slot: o.slot || slots[Math.min(k++, slots.length - 1)] }) }; };
    const J = ctx.J;
    // 2. the robe-vest: its yoke over the shoulders (its top ring at 50 deg, the base of the neck: at 64 the ray from the
    //    chest's middle found his chin first and the yoke's front climbed to his lip, a felt cone over his beard; F77-front
    //    at 91b4bf2e), its body to the waist, its long skirt to mid-calf
    const yokeG = P.capelet({ grid: ctx.grid(), skinNear: ctx.skinNear, uv: ctx.rectUV('wool'), rows: 6, seg: 30, phi0: 50, phiFB: 12, phiSide: 16, lift: 0.008 });
    ctx.add(yokeG, { dye: FOG.felt, hide: true, slot: 'robeYoke' });
    // (M4 w7) bloused over the sash: the felt bags out above it, gathered where the sash holds it
    ctx.add(blouse(P.skirt({ grid: ctx.trunkGrid(), J, y0: 1.39, y1: 0.97, rHem: 0.2, rFloor: 0.15, rMax: 0.27, uv: ctx.rectUV('wool'), rows: 10, seg: 36, amp: 0.006, depth: 0.005, pleats: 9, lift: 0.012, follow: 0.2, cz: -0.012, skin: P.smockSkin(J, { waist: 1.02, follow: 0.2, y1: 0.97 }), hem: 0 }), {}), { dye: FOG.felt, hide: true, slot: 'robe' });
    // (the long skirt is open at the front, where the panel hangs: closed, its A-line stood 6-8 cm in front of the panel's
    //  chains over the forward knee, and half the panel's lower end was hidden under it in F77-front at d361beb1 and 9172156f)
    // (M4 w5 look) the under-robe first, so the felt lies over it: undyed brown wool from the waist to the boot tops; it
    // shows under the felt's hem and in the felt's open front, beside the panel. Its hem is worn too
    // (inside the felt: its outside face only)
    const underG = outsideOnly(wornHem(P.skirt({ grid: ctx.grid(), J, y0: 0.98, y1: 0.29, rHem: 0.235, rFloor: 0.16, uv: ctx.rectUV('wool'), rows: 6, seg: 28, amp: 0.008, pleats: 9, depth: 0.012, lift: 0.008, hem: 0.0042 }), { yHem: 0.29, amp: 0.012, seed: 11 }), { rows: 6, seg: 28 });
    ctx.add(underG, { dye: FOG.under, hide: true, slot: 'underRobe' });
    // (M4 w5 look: at 4a24acd0 the felt read as one flat sheet.) Heavy felt hangs in few, deep folds (7, their depth 4.2 cm
    // at the hem), it is thick at its edge (a 6.5 mm roll), and its hem is worn back unevenly, up to 2.8 cm
    // (M4 w6: at ef056334 a fold's valley dipped inside the under-robe at his forward knee, and the brown showed through the
    //  felt as a dark shard in F77-quarter: the felt is kept 16 mm outside the under-robe, room for his knee to come forward in a pose)
    // (M4 w7: at 7e5d6d64 it still read as a flat cone.) Heavy felt hangs nearly straight (the hem 28 cm round the axis, not 31)
    // in more, narrower folds (10, 3.6 cm deep at the hem), round ridges and tight dark valleys, gathered at the top under the sash
    // (M4 w8: at 990ef5e7 it still hung like a stiff board from the front, side and back: deeper folds, 4.6 cm at the hem, darker
    //  valleys, and the gathers under the sash pulled harder and reaching a third of the way down; it hangs fuller behind, from
    //  the seat, and its hem rides up over each fold and drops in its valley.) Its open front is wider
    //  the same (0.11 m) but the felt now passes behind the panel: at 990ef5e7 the felt beside the opening lay at the same depth
    //  as the panel's side, and where the two cut through each other a jagged grey-green shard showed by his hand (F77-hands).
    //  (A wider opening and a narrower panel, tried at 9b59ffb3, left a wide brown gap and a torn-looking panel: no.)
    const feltG = openFront(clearOf(wornHem(heavyHang(P.skirt({ grid: ctx.grid(), J, y0: 1.04, y1: 0.42, rHem: 0.28, uv: ctx.rectUV('wool'), rows: 14, seg: 54, rFloor: 0.18, amp: 0.016, pleats: 9, depth: 0.046, hem: 0.0065 }), { rows: 14, seg: 54, valley: 1.6, gather: 0.0065, gatherTo: 0.4, shadeK: 0.6, hemRide: 0.008, backFull: 0.018, ridgeK: 0.2 }), { yHem: 0.42, amp: 0.028, seed: 5 }), { rows: 14, seg: 54 }, underG, { rows: 6, seg: 28, y0: 0.98, y1: 0.29 }), 0.11, { rows: 14, seg: 54 });
    ctx.add(feltG, { dye: FOG.felt, hide: true, shade: 0.95, slot: 'robeSkirt' });
    // (M4 w8: at be6c5f8a the brown under-robe came through the felt in a dark patch on the back of the skirt (F77-back, his
    //  back leg) and through the panel in a dark jagged notch (F77-front, his forward knee): it is skinned to the legs, the felt
    //  and the panel are not.) Where the felt hides it (higher than 8 cm above the felt's hem, outside the open front) and
    //  behind the panel's middle, it is not made at all; where it shows under the felt's hem, its upper rows move with the
    //  felt (each takes the skin of the nearest felt vertex), so the two stay apart when he steps
    {
      const ufn = underG.pos.length / 3, hidden = new Uint8Array(ufn);
      for (let i = 0; i < ufn; i++) {
        const x = underG.pos[i * 3], y = underG.pos[i * 3 + 1], z = underG.pos[i * 3 + 2];
        // (at 9b59ffb3, kept in the felt's open front, it still came through the panel's sides: above 0.5 m none of it is made;
        //  the felt's open front is behind the panel)
        if (y > 0.5) hidden[i] = 1;
      }
      const idx = [];
      let cut = 0;
      for (let t = 0; t < underG.idx.length; t += 3) {
        if (hidden[underG.idx[t]] && hidden[underG.idx[t + 1]] && hidden[underG.idx[t + 2]]) { cut++; continue; }
        idx.push(underG.idx[t], underG.idx[t + 1], underG.idx[t + 2]);
      }
      underG.idx = idx;
      const fn = 15 * 55;
      let took = 0;
      for (let i = 0; i < ufn; i++) {
        const x = underG.pos[i * 3], y = underG.pos[i * 3 + 1], z = underG.pos[i * 3 + 2];
        if (y < 0.4) continue;
        let best = -1, bd = 0.08;
        for (let j = 0; j < fn; j++) { const d = Math.hypot(x - feltG.pos[j * 3], y - feltG.pos[j * 3 + 1], z - feltG.pos[j * 3 + 2]); if (d < bd) { bd = d; best = j; } }
        if (best < 0) continue;
        for (let k = 0; k < 4; k++) { underG.jnt[i * 4 + k] = feltG.jnt[best * 4 + k]; underG.wgt[i * 4 + k] = feltG.wgt[best * 4 + k]; }
        took++;
      }
      if (process.env.R5_NPC_LOG) console.error(`  tavo under-robe: ${cut} hidden triangles not made; ${took} vertices move with the felt`);
    }
    // (M4 w7 check: keep 0.5k triangles of headroom under the 30,000 cap) the boots' shafts above 0.355 m are inside the
    // under-robe, which hangs to 0.29 m and is skinned to his legs, so it moves with them: not made
    {
      const g = ctx.partGeo('boots');
      if (g) {
        const idx = [];
        let cut = 0;
        for (let t = 0; t < g.idx.length; t += 3) {
          if ([0, 1, 2].every((k) => g.pos[g.idx[t + k] * 3 + 1] > 0.355)) { cut++; continue; }
          idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
        }
        g.idx = idx;
        if (process.env.R5_NPC_LOG) console.error(`  tavo boots: ${cut} triangles of the shafts inside the under-robe not made`);
      }
      // (wave 17 fix round: triangles freed under the near tier's 30,000 before any more detail. The trousers stop at
      //  0.38 m, where the boots start; up to 0.5 m they are inside the under-robe, which hangs to 0.29 m and moves with his
      //  legs (as the boots' shafts above 0.355 m, cut above), so a trouser triangle wholly under 0.48 m is never seen: not
      //  made)
      // (and the shirt's body under the robe: the robe hangs closed all round from 1.39 m, bloused over the sash, so a shirt
      //  triangle wholly under 1.35 m is never seen; the shirt shows at his collar and between the robe's top and the
      //  sheepskin. Its sleeves are their own part and stay)
      {
        const sh = ctx.partGeo('shirt');
        if (sh) {
          const idx = [];
          let cutS = 0;
          for (let t = 0; t < sh.idx.length; t += 3) {
            if ([0, 1, 2].every((k) => sh.pos[sh.idx[t + k] * 3 + 1] < 1.35)) { cutS++; continue; }
            idx.push(sh.idx[t], sh.idx[t + 1], sh.idx[t + 2]);
          }
          sh.idx = idx;
          if (process.env.R5_NPC_LOG) console.error(`  tavo shirt: ${cutS} triangles under the robe not made`);
        }
      }
      const tr = ctx.partGeo('trousers');
      if (tr) {
        const idx = [];
        let cutT = 0;
        for (let t = 0; t < tr.idx.length; t += 3) {
          if ([0, 1, 2].every((k) => tr.pos[tr.idx[t + k] * 3 + 1] < 0.48)) { cutT++; continue; }
          idx.push(tr.idx[t], tr.idx[t + 1], tr.idx[t + 2]);
        }
        tr.idx = idx;
        if (process.env.R5_NPC_LOG) console.error(`  tavo trousers: ${cutT} triangles inside the under-robe not made`);
      }
    }
    // 3. the embroidered front panel, from the chest to the shin, on two chains below the waist. Keyed 'apron' so the cloth
    //    solver hangs it as one leather-weight sheet round his legs (cloth/strands.js); keyed 'panel' it fell to the light
    //    spring chain, whose air term held it out 0.18 m in the trade wind (F77-front at 91b4bf2e: a flap standing off his hip)
    // (M4 w9 check at 2861b9b0: "the robe is still a stiff tabard": the panel hung flat, its folds 4 mm deep.) Heavy felt in
    // fewer, deeper folds: 11 mm, two and a half across it, 11 columns so each fold is round; the folds are shaded in its paint too
    const panelG = apron(as('panel', 'panelHem'), { y0: 1.36, y1: 0.47, wTop: 0.125, wBot: 0.17, dye: FOG.feltDeep, swatch: 'wool', lift: 0.012, chainKey: 'apron', foldAmp: PANEL_FOLD.amp, foldN: PANEL_FOLD.n, hemWave: 0.005, rows: 14, cols: 11, hem: 0.004 });
    // (M4 w8) the felt passes 20 mm behind the panel wherever the panel covers it (and 2.5 cm past its sides), so the two never
    // meet at one depth: every felt front-face vertex in front of that line moves back to it, its back face with it
    {
      const pn = panelG.pos.length / 3, nF = 15 * 55;
      let tucked = 0;
      for (let i = 0; i < nF; i++) {
        const x = feltG.pos[i * 3], y = feltG.pos[i * 3 + 1], z = feltG.pos[i * 3 + 2];
        if (z <= 0 || y > 1.36 || y < 0.47) continue;
        let best = -1, bd = 0.04, bx = 0;
        for (let j = 0; j < pn; j++) { const d = Math.hypot(x - panelG.pos[j * 3], y - panelG.pos[j * 3 + 1]); if (d < bd) { bd = d; best = j; bx = Math.abs(panelG.pos[j * 3]); } }
        if (best < 0 || Math.abs(x) > bx + 0.025) continue;
        // (at 33926c31, 12 mm behind and 1.5 cm past its sides, small light slivers of felt still showed at the panel's edges)
        const zMax = panelG.pos[best * 3 + 2] - 0.02;
        if (z <= zMax) continue;
        const dz = zMax - z;
        feltG.pos[i * 3 + 2] += dz; feltG.pos[(i + nF) * 3 + 2] += dz;
        tucked++;
      }
      if (process.env.R5_NPC_LOG) console.error(`  tavo robe: ${tucked} felt vertices moved behind the panel`);
    }
    // 4. the sheepskin over the shoulders, fleece out
    //    (M4 w5 look: at 4a24acd0 it read as grey gravel.) The hide under, its cut edge rolled thick in suede, and curled locks
    //    of wool standing out of it, thickest along the edge, where they hang over it
    //    (M4 w6: at e1699a59 its round locks read as popcorn.) A finer hide moved out in lumps of wool; its suede cut edge rolled
    // (M4 w7: at 7e5d6d64 a dark slash showed on the sheepskin at his left shoulder in profile: the satchel's strap, laid over
    //  the fleece, showed between its lumps.) The strap is laid first, so the sheepskin lies over it and it comes out at the edge
    // (and at 32a336e2, with the strap under the sheepskin, the slash still showed: in his standing pose the strap, skinned to the
    //  body under it, came out through the sheepskin, skinned a little differently. Under the sheepskin the strap now moves
    //  with it: each strap vertex within 3.5 cm of the hide takes the nearest hide vertex's skin)
    // (and at 66bbf8df the slash still showed, on top of his shoulder, where the strap crosses it. Now the strap is not made
    //  where the sheepskin covers it: a triangle whose three corners all lie under the hide, 3+ rows in from its cut edge, is
    //  dropped, so the strap starts under the sheepskin's edge, front and back, and nothing is left to come through)
    const straps = [], strapAdds = [];
    const asStrap = { ...ctx, add: (g, o = {}) => { for (const q of (Array.isArray(g) ? g : [g])) straps.push(q); strapAdds.push([g, { ...o, slot: o.slot || 'strap' }]); } };
    strapBuckled(asStrap, [[0.13, 1.47, 0.03], [0.11, 1.5, -0.06], [0.0, 1.3, -0.15], [-0.16, 1.08, -0.14], [-0.225, 1.0, -0.1]], { width: 0.032, dye: FOG.leather, metal: FOG.horn, metalUV: 'iron', bu: 0.62, along: 14, rivetEnds: false });
    strapBuckled(asStrap, [[0.13, 1.47, 0.03], [0.1, 1.4, frontZ(ctx, 0.1, 1.4) + 0.02], [-0.02, 1.25, frontZ(ctx, -0.02, 1.25) + 0.024], [-0.15, 1.08, frontZ(ctx, -0.15, 1.08) + 0.02], [-0.21, 1.03, -0.03], [-0.225, 1.0, -0.1]], { width: 0.032, dye: FOG.leather, metal: FOG.horn, metalUV: 'iron', bu: null, along: 14, rivetEnds: false });
    // (M4 w7) its cut edge ragged; near, the fleece is on the shared atlas's curled wool (fleeceNear), the sheet's fleece is the far tiers'
    const hideG = lumpy(raggedEdge(P.capelet({ grid: ctx.grid(), skinNear: ctx.skinNear, uv: ctx.rectUV('wool'), rows: 12, seg: 48, phi0: 56, phiFB: -14, phiSide: 22, lift: 0.016, amp: 0.006, seed: 9 }), { rows: 12, seg: 48 }), { rows: 12, seg: 48, amp: 0.006 });
    collarBack(hideG, { rows: 12, seg: 48 });
    {
      let moved = 0, dropped = 0;
      const nh = hideG.pos.length / 3, rowOf = (j) => Math.floor(j / 49);
      for (const g of straps) {
        const covered = new Uint8Array(g.pos.length / 3);
        for (let i = 0; i < g.pos.length / 3; i++) {
          let best = -1, bd = 0.035;
          for (let j = 0; j < nh; j++) { const d = Math.hypot(g.pos[i * 3] - hideG.pos[j * 3], g.pos[i * 3 + 1] - hideG.pos[j * 3 + 1], g.pos[i * 3 + 2] - hideG.pos[j * 3 + 2]); if (d < bd) { bd = d; best = j; } }
          if (best < 0) continue;
          for (let k = 0; k < 4; k++) { g.jnt[i * 4 + k] = hideG.jnt[best * 4 + k]; g.wgt[i * 4 + k] = hideG.wgt[best * 4 + k]; }
          moved++;
          if (bd < 0.03 && rowOf(best) <= 12 - 3) covered[i] = 1;
        }
        const idx = [];
        for (let t = 0; t < g.idx.length; t += 3) {
          if (covered[g.idx[t]] && covered[g.idx[t + 1]] && covered[g.idx[t + 2]]) { dropped++; continue; }
          idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
        }
        g.idx = idx;
      }
      for (const [g, o] of strapAdds) ctx.add(g, o);
      // (at 47a50e51 the slash still showed, and with the shirt and sleeves left out of a test build it went: in his standing
      //  pose the shirt's shoulder, skinned to the upper arm, rose through the sheepskin. Its triangles under the sheepskin,
      //  2 to 9 rows down from its neck edge (not at the collar, not near its cut edge), are cut: the sheepskin hides them anyway)
      let cut = 0;
      for (const slot of ['shirt', 'sleeves']) {
        const g = ctx.partGeo(slot);
        if (!g) continue;
        const covered = new Uint8Array(g.pos.length / 3);
        for (let i = 0; i < covered.length; i++) {
          let best = -1, bd = 0.03;
          for (let j = 0; j < nh; j++) { const d = Math.hypot(g.pos[i * 3] - hideG.pos[j * 3], g.pos[i * 3 + 1] - hideG.pos[j * 3 + 1], g.pos[i * 3 + 2] - hideG.pos[j * 3 + 2]); if (d < bd) { bd = d; best = j; } }
          if (best >= 0 && rowOf(best) >= 2 && rowOf(best) <= 12 - 3) covered[i] = 1;
        }
        const idx = [];
        for (let t = 0; t < g.idx.length; t += 3) {
          if (covered[g.idx[t]] && covered[g.idx[t + 1]] && covered[g.idx[t + 2]]) { cut++; continue; }
          idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
        }
        g.idx = idx;
      }
      if (process.env.R5_NPC_LOG) console.error(`  tavo shirt: ${cut} triangles of the shirt and sleeves under the sheepskin cut`);
      if (process.env.R5_NPC_LOG) console.error(`  tavo strap: ${moved} vertices under the sheepskin take its skin; ${dropped} triangles under it dropped`);
      // (wave 17 fix round: filmed at 47b1a0d2 and fb66d13f, a flat pale card (the shirt) and a small green shard (the felt
      //  yoke) stood out of the sheepskin by his collar. In the bind pose every shirt and yoke vertex lies under the hide, but
      //  the shirt is skinned to his neck and body and the hide to the skin nearest it, so in his clips the two part and the
      //  shirt's edge comes out through the wool. Every shirt, sleeve and yoke vertex the hide covers (its nearest hide vertex
      //  within 3 cm) now takes that hide vertex's skin, as the strap under it does, and lies at least 6 mm under it, so the
      //  two move as one)
      let under = 0, pushed = 0;
      // (step 3: filmed at 5c479cae the hard swap, every vertex up to 15 mm past the hide's edge and 4 mm over it taking
      //  the hide's skin, tore the shirt in the collar's opening into flat pale wedges: posed, 834 collar edges stretched
      //  over 2x (638 at fb66d13f). Blended (full at 6 mm to the side and 2 mm under, none at 20 mm and 6 mm over): 638,
      //  and the vertices standing out of the fleece over his clips 258 (384 at fb66d13f, 268 at 5c479cae))
      const LAT0 = 0.006, LAT = 0.02, SD0 = -0.002, SD = 0.006;
      for (const g of [ctx.partGeo('shirt'), ctx.partGeo('sleeves'), yokeG]) {
        if (!g) continue;
        for (let i = 0; i < g.pos.length / 3; i++) {
          const v = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
          let best = -1, bd = 0.03;
          for (let j = 0; j < nh; j++) { const d = Math.hypot(v[0] - hideG.pos[j * 3], v[1] - hideG.pos[j * 3 + 1], v[2] - hideG.pos[j * 3 + 2]); if (d < bd) { bd = d; best = j; } }
          if (best < 0) continue;
          const h = [hideG.pos[best * 3], hideG.pos[best * 3 + 1], hideG.pos[best * 3 + 2]], n = V.norm([hideG.nrm[best * 3], hideG.nrm[best * 3 + 1], hideG.nrm[best * 3 + 2]]);
          const dv = V.sub(v, h), sd = V.dot(dv, n), lat = Math.hypot(...V.sub(dv, V.mul(n, sd)));
          // (how far it takes the hide's skin: all of it well under the hide, none of it past the hide's edge or above it,
          //  a blend between, so a shirt seen in the collar's opening is not torn from its neighbours)
          const f = (1 - smooth(LAT0, LAT, lat)) * (1 - smooth(SD0, SD, sd));
          if (f <= 0.02) continue;
          const mixW = new Map();
          for (let k = 0; k < 4; k++) {
            const a = g.jnt[i * 4 + k], wa = g.wgt[i * 4 + k] * (1 - f), b = hideG.jnt[best * 4 + k], wb = hideG.wgt[best * 4 + k] * f;
            if (wa > 0) mixW.set(a, (mixW.get(a) || 0) + wa);
            if (wb > 0) mixW.set(b, (mixW.get(b) || 0) + wb);
          }
          const top = [...mixW].sort((x, y) => y[1] - x[1]).slice(0, 4), tw = top.reduce((q, e) => q + e[1], 0);
          for (let k = 0; k < 4; k++) { g.jnt[i * 4 + k] = top[k] ? top[k][0] : 0; g.wgt[i * 4 + k] = top[k] ? top[k][1] / tw : 0; }
          under++;
          if (f > 0.5 && sd > -0.006) { const q = V.add(v, V.mul(n, -0.006 - sd)); g.pos[i * 3] = q[0]; g.pos[i * 3 + 1] = q[1]; g.pos[i * 3 + 2] = q[2]; pushed++; }
        }
      }
      if (process.env.R5_NPC_LOG) console.error(`  tavo under the sheepskin: ${under} shirt, sleeve and yoke vertices take its skin, ${pushed} of them moved 6 mm under it`);
    }
    ctx.add(hideG, { dye: FOG.fleece, hide: true, slot: 'fleece', lodOnly: true });
    ctx.addHair(fleeceNear(ctx, hideG, { rows: 12, seg: 48 }));
    // (M4 w8: the suede roll read as a brown band along the edge in profile: wool over the edge, a cream a shade darker)
    ctx.add(P.hemRoll(hideG, { rowOf: P.bottomRow(12, 48, true), r: 0.0045, uv: (a, b) => [a, b] }), { dye: FOG.fleece, noHide: true, slot: 'hideEdge' });
    // (no fringe of locks along the edge: at 967e7f9e its 48 locks read as a row of white beads in F77-front)
    // 5. the sash at the waist (over the panel: it holds it), its knot and end his one violet
    waistTie(as('sash'), { y: 1.035, dye: FOG.laurel, h: 0.058 });
    // (M4 w5 look) a twisted cord wound twice over the sash and knotted at his right front, its two ends hanging knotted
    {
      const cord = sashCord(ctx, { y: 1.035, xKnot: -0.055 });
      ctx.add(cord.wound, { dye: FOG.cord, noHide: true, slot: 'cord' });
      ctx.add(cord.knot, { dye: FOG.cord, noHide: true, slot: 'cord' });
      ctx.add(cord.ends, { dye: FOG.cord, noHide: true, slot: 'cord' });
    }
    sashEnd(as('sashEnd', 'sashKnot'), { dye: FOG.violet, x: 0.19, y: 1.02, z: 0.07, len: 0.22, width: 0.048, key: 'sashEnd' });
    // the field-book satchel behind his right hip on a strap from his left shoulder (at d361beb1 it hung at the side of his
    // thigh, where his right hand hangs: F77-hands filmed the bag over the hand)
    {
      // (M4 w15 round 3: his right fist now holds a roll of twine, and in his idle pose it hangs where the bag's front end was:
      //  the bag is 7 cm further back and 6 cm shorter, so the fist and the roll stay clear of it)
      const j = J.pelvis, sk = P.rigid(j), c = [-0.24, 0.9, -0.195];
      ctx.add(P.sack({ c, r: [0.035, 0.105, 0.09], uv: ctx.uvOf('leather'), skin: sk, seg: 10, rows: 8 }), { dye: FOG.leather, slot: 'satchel' });
      ctx.add(P.sack({ c: [c[0] - 0.012, c[1] + 0.055, c[2] + 0.004], r: [0.03, 0.06, 0.086], uv: ctx.uvOf('leather'), skin: sk, seg: 10, rows: 5 }), { dye: FOG.leather, shade: 0.85, slot: 'flap' });
      // the goat-horn toggle that shuts it
      ctx.add(P.lathe({ c: [c[0] - 0.045, c[1] + 0.01, c[2]], axis: [0, 0, 1], prof: [[0.002, -0.022], [0.0055, -0.018], [0.0065, 0], [0.0055, 0.018], [0.002, 0.022]], seg: 8, skin: sk, uv: (u, v) => ctx.uvOf('iron')([u, v]) }), { dye: FOG.horn, noHide: true, slot: 'horn' });
    }
    // the netting needle tucked upright in the sash at his right front, wound with twine; the hank of twine behind his left hip
    // (at his side it sat in his left hand's palm in F77-front)
    {
      const sk = P.rigid(J.pelvis), x = -0.12, z = frontZ(ctx, -0.12, 1.04) + 0.012;
      ctx.add(P.tube([[x, 0.98, z], [x - 0.004, 1.09, z + 0.004], [x - 0.008, 1.2, z + 0.006]], { r: (u) => 0.009 * (u < 0.06 ? 0.4 : u > 0.9 ? 0.35 + (1 - u) * 6 : 1), ring: 6, along: 6, skin: sk, side: [0, 0, 1], uv: (u, v) => ctx.uvOf('wood')([u, v]) }), { dye: FOG.wood, noHide: true, slot: 'wood' });
      ctx.add(P.lathe({ c: [x - 0.004, 1.1, z + 0.004], prof: [[0.0105, -0.035], [0.0125, -0.025], [0.013, 0], [0.0125, 0.025], [0.0105, 0.035]], seg: 8, skin: sk, uv: (u, v) => ctx.uvOf('rope')([u, v]) }), { dye: FOG.twine, noHide: true, slot: 'twine' });
      ctx.add(P.lathe({ c: [0.215, 0.95, -0.1], axis: [0.95, 0.1, 0.3], prof: [[0.012, -0.018], [0.03, -0.022], [0.042, -0.01], [0.044, 0.01], [0.03, 0.022], [0.012, 0.018]], seg: 12, skin: sk, uv: (u, v) => ctx.uvOf('rope')([u, v]) }), { dye: FOG.twine, noHide: true, slot: 'twine' });
    }
    // (M4 w5 look: at 4a24acd0 the beard was paint on the skin) the beard in locks, rigid on the head
    // (M4 w9, R-M4-27) one modelled mass with its detail in it, and the moustache a shaped mass of its own; no strand cards
    ctx.add(beardMass(ctx), { dye: FOG.beard, noHide: true, slot: 'beard' });
    ctx.add(moustacheMass(ctx), { dye: FOG.beard, noHide: true, slot: 'moustache' });
    // (M4 w15) hair over the mass: a fringe of hair ends along its lower edge and a shell of strands over it (beardCards)
    ctx.addHair(beardCards(ctx));
    // (M4 w15 round 3) and fine hairs over the moustache (moustacheCards)
    ctx.addHair(moustacheCards(ctx));
    // (M4 w7) the brows in strand cards on the near hair draw; the modelled brow hairs of w6 (tubes, read as a white bar) are gone
    ctx.addHair(browCards(ctx));
    // (M4 w5 look) twine wound round his right hand
    // (M4 w15 round 3) his hands over every clip (tavo-hands.mjs): the left relaxed and a little open (at 68dbd271 the idle
    // clip closed it into a pinch round empty air), the right closed round a roll of twine (it lay flat on the satchel holding
    // nothing); the twine on his palm runs into the roll
    const roll = gripCylinder(BIND.joints, 'r', GRIP_R.roll);
    TAVO.clips.hands = { ...handPose(BIND.joints, 'l', RELAXED_L), ...handPose(BIND.joints, 'r', GRIP_R) };
    // (wave 17) the wound cord on a slot of its own, so its twist and its stretches of value have the texels to show
    const tw = handTwine(ctx, roll);
    ctx.add(tw.wound, { dye: FOG.twine, noHide: true, slot: 'handTwine' });
    ctx.add(tw.end, { dye: FOG.twine, noHide: true, slot: 'twine' });
    ctx.add(twineRoll(ctx, roll), { dye: FOG.twine, noHide: true, slot: 'twine' });
  },
};

/* ================================================================== the sheet */

const C = {
  felt: dyeRGB(FOG.felt, 1.0), feltDeep: dyeRGB(FOG.feltDeep, 1.05), laurel: dyeRGB(FOG.laurel, 1.0), moss: dyeRGB(FOG.moss, 0.9),
  fleece: dyeRGB(FOG.fleece, 1.0), fleeceDark: dyeRGB(FOG.fleeceDark, 1.0), suede: dyeRGB(FOG.suede, 1.0), wool: dyeRGB(FOG.wool, 0.95),
  trousers: dyeRGB(FOG.trousers, 1.1), boot: dyeRGB(FOG.boot, 1.2), leather: dyeRGB(FOG.leather, 1.05), horn: dyeRGB(FOG.horn, 1.0),
  wood: dyeRGB(FOG.wood, 1.0), twine: dyeRGB(FOG.twine, 1.0), under: dyeRGB(FOG.under, 1.0), hide: dyeRGB(FOG.hide, 1.0), beard: dyeRGB(FOG.beard, 1.0), violet: dyeRGB(FOG.violet, 1.15), violetDeep: dyeRGB(FOG.violetDeep, 1.0),
  gold: hexRGB('#B8914A'), goldDeep: hexRGB('#8E6A2C'), mud: [52, 46, 38], damp: [40, 46, 40], darn: dyeRGB('#8F8878', 1.0),
};

/** Felt: no weave, a fibrous mottle at two sizes, a soft fuzz; pressed darker where it is handled. */
function felt(t, o, col, seed) {
  wool(t, o, col, { seed, streak: 0.015, mottle: 0.17, pill: 0.9 });
  const f = noise3(t.x * 1.4 + seed, t.y * 1.4, 2.7 + seed);
  scale(o, 1 + 0.05 * (f - 0.5));
  o.det = 0.33; o.rough = 0.97;
}

/** The highland's wet: the fog's damp darkens the cloth low down and in the folds, a moss-green bloom near the hem. */
function damp(t, o, { hem = 0.42, reach = 0.22, k = 0.4, seed = 0 } = {}) {
  const up = t.Y - hem;
  const n = fbm(t.X * 8 + seed, t.Y * 3, t.Z * 8, 3);
  const w = sstep(reach, 0, up) * (0.5 + 0.7 * n) * k;
  if (w > 0) { over(o, C.damp, w * 0.7); o.rough = mix(o.rough, 0.88, w); }
  const m = sstep(reach * 0.5, 0, up) * sstep(0.55, 0.75, fbm(t.X * 14, t.Y * 14 + seed, t.Z * 14, 2)) * k;
  if (m > 0) over(o, C.moss, m * 0.6);
}

/** Sun and fog on the shoulders: the felt goes laurel-pale where it faces up. */
function faded(t, o, k = 0.25) {
  const f = sstep(0.2, 0.8, t.ny) * (0.5 + 0.6 * fbm(t.X * 6, t.Y * 6 + 2, t.Z * 6, 2)) * k;
  if (f > 0) over(o, [o.r * 1.28 + 14, o.g * 1.3 + 16, o.b * 1.22 + 10], f);
}

function tickEdge(t, o, e, a = 0.9) { ticks(t, o, e, { d0: 0.011, per: 0.0072, long: 5, short: 0.0042, longL: 0.008, w: 0.001, col: C.gold, a }); }

function mco(t, o, { cloth, seed, leatherCol = C.leather }) {
  const cls = srcClass(t);
  if (cls === 'metal') { iron(t, o, [70, 64, 58], { seed }); return cls; }
  if (cls === 'leather') { leather(t, o, leatherCol, { seed: seed + 5 }); scale(o, srcLum(t, cls, 0.6)); burnish(t, o, t.edge()); return cls; }
  cloth(t, o);
  scale(o, srcLum(t, cls, 0.85));
  return cls;
}

function shirt(t, o) {
  const cls = mco(t, o, { seed: 1, cloth: (tt, oo) => wool(tt, oo, C.wool, { seed: 1, mottle: 0.12 }) });
  if (cls !== 'cloth') return;
  fray(t, o, t.edge(), { reach: 0.006 });
}

function sleeves(t, o) {
  const cls = mco(t, o, { seed: 2, cloth: (tt, oo) => wool(tt, oo, C.wool, { seed: 2, mottle: 0.12 }) });
  if (cls !== 'cloth') return;
  // a darn at the left elbow (|x| about 0.45 in the T): close running rows of a greyer yarn
  const dx = Math.abs(t.X - 0.455), dy = Math.abs(t.Y - 1.45);
  if (t.X > 0 && dx < 0.03 && dy < 0.025 && t.ny < 0.3) {
    const row = Math.abs(Math.sin(t.Y / 0.0016 * Math.PI));
    over(o, C.darn, 0.65 * (1 - smooth(0.02, 0.03, Math.max(dx, dy))) * (0.6 + 0.4 * row));
    o.h += 0.0003 * row;
  }
  // grubby toward the cuff, where the hands work
  const toCut = sstep(0.5, 0.65, Math.abs(t.X));
  if (toCut > 0) over(o, [96, 90, 78], 0.25 * toCut * (0.5 + 0.8 * fbm(t.X * 30, t.Y * 30, t.Z * 30, 2)));
  fray(t, o, t.edge(), { reach: 0.007 });
  stitch(t, o, t.edge(), { inset: 0.005, per: 0.0045, col: [200, 192, 170], a: 0.45 });
}

function cuff(t, o) {
  wool(t, o, C.wool, { seed: 7, mottle: 0.14 });
  scale(o, 0.88);
  over(o, [96, 90, 78], 0.3);
  fray(t, o, t.edge(), { reach: 0.005 });
}

function trousers(t, o) {
  const cls = mco(t, o, { seed: 9, cloth: (tt, oo) => wool(tt, oo, C.trousers, { seed: 9, mottle: 0.15, streak: 0.06 }) });
  if (cls === 'cloth') { patch(t, o, { cx: -0.1, cy: 0.49, hx: 0.045, hy: 0.055, front: 1, col: dyeRGB('#4C5044', 1.0), seed: 4 }); fray(t, o, t.edge(), { reach: 0.007 }); }
  dust(t, o, { col: C.mud, from: 0.34, to: 0.04, k: 0.55, up: 0.05, seed: 2 });
}

function boots(t, o) {
  const cls = mco(t, o, { seed: 13, cloth: (tt, oo) => leather(tt, oo, C.boot, { seed: 13 }), leatherCol: C.boot });
  if (cls === 'cloth' || cls === 'leather') {
    const toe = sstep(0.06, 0.13, t.Z) * sstep(0.1, 0.03, t.Y);
    if (toe > 0) over(o, [o.r * 1.5 + 18, o.g * 1.45 + 15, o.b * 1.4 + 12], 0.4 * toe * sstep(0.35, 0.65, noise3(t.X * 60, t.Y * 60, t.Z * 60)));
    burnish(t, o, t.edge(), { cut: 0.002, scuff: 0.01 });
    stitch(t, o, t.edge(), { inset: 0.005, per: 0.0045, col: [128, 112, 86], a: 0.6 });
  }
  // wet black earth of the cloud forest, caked at the sole and splashed up
  dust(t, o, { col: [36, 32, 27], from: 0.16, to: 0.0, k: 0.85, up: 0.12, seed: 5 });
}

function robeYoke(t, o) {
  felt(t, o, C.felt, 31);
  faded(t, o, 0.3);
  const e = t.edge();
  fray(t, o, e, { reach: 0.006 });
  tickEdge(t, o, e, 0.85);
}

function robe(t, o) {
  felt(t, o, C.felt, 33);
  faded(t, o, 0.18);
  // (M4 w9 check at 2861b9b0: "a stiff tabard": the felt above the sash hung smooth.) Soft folds painted into it, in its
  // relief and its shade: long and slow from the chest, drawn in closer together toward the sash, where it is gathered
  {
    const gath = smooth(1.2, 1.045, t.Y), ang = Math.atan2(t.X, t.Z + 0.012);
    const n = mix(8, 15, gath), wob = 1.6 * noise3(t.X * 5, t.Y * 2.5, t.Z * 5 + 1.1);
    const f = Math.sin(ang * n + wob) * (0.55 + 0.45 * noise3(ang * 3, t.Y * 4, 3.3)) * smooth(1.36, 1.24, t.Y);
    scale(o, 1 + 0.14 * f); o.h += 0.0018 * f; o.ao *= 1 - 0.26 * smooth(0, -1, f);
  }
  const e = t.edge();
  fray(t, o, e, { reach: 0.006 });
  tickEdge(t, o, e, 0.8);
}

/**
 * Worn felt at a hem (M4 w5 look): rubbed thin and pale along the edge where it drags, pilled into small balls, dark with
 * wet and mud, with here and there a small hole worn through (dark) and a darn over one.
 */
function feltWear(t, o, e, { seed = 0, reach = 0.05 } = {}) {
  if (!e || e.d > reach || t.Y > 0.62) return;
  const k = 1 - e.d / reach;
  const n = noise3(t.X * 55 + seed, t.Y * 55, t.Z * 55), n2 = noise3(t.X * 300, t.Y * 300 + seed, t.Z * 300);
  // rubbed pale and thin
  over(o, [o.r * 1.25 + 16, o.g * 1.22 + 14, o.b * 1.15 + 10], 0.35 * k * smooth(0.45, 0.7, n));
  // pills
  const pc = cells3(t.X, t.Y, t.Z, 0.0028, 91 + seed);
  if (pc.id < 0.35) { const q = (1 - smooth(0.0006, 0.0011, pc.d)) * k; o.h += 0.00035 * q; scale(o, 1 + 0.12 * q); }
  void n2;
}

/**
 * (M4 w7 check at 508d62b6: the robe still read flat beside Brea's banded, trimmed clothes.) A woven border sewn along the
 * felt's hem and its open front, 3 cm wide, as a weaver of nets would trim his own robe: a dark ground between two ochre
 * lines, a row of stepped net-knot lozenges in ochre with a cream eye, small rain dashes between them; the weave's ribs
 * show; the ochre is rubbed dull in places and the border is worn and dirty where it drags at the hem.
 */
function wovenBorder(t, o, e) {
  if (!e || e.d > 0.046 || t.Y > 1.0) return;
  // (iteration a: 3 cm read as a thin dark line at the hem: 4.4 cm, the ochre brighter, the lozenges bigger)
  const d = e.d * 0.73, s = e.s * 0.73;
  // its stitched edge, a little proud
  const band = smooth(0.0035, 0.005, d) * (1 - smooth(0.032, 0.034, d));
  if (band <= 0) return;
  const rib = 0.5 + 0.5 * Math.sin(s / 0.0011 * Math.PI);
  const ground = [C.feltDeep[0] * 0.72, C.feltDeep[1] * 0.7, C.feltDeep[2] * 0.66];
  over(o, [ground[0] * (0.9 + 0.2 * rib), ground[1] * (0.9 + 0.2 * rib), ground[2] * (0.9 + 0.2 * rib)], band);
  o.h += 0.0004 * band; o.rough = mix(o.rough, 0.9, band);
  const worn = 0.55 + 0.45 * sstep(0.32, 0.62, noise3(s * 30, d * 30, 4.4));
  const gold = [C.gold[0] * (0.95 + 0.2 * rib), C.gold[1] * (0.95 + 0.2 * rib), C.gold[2] * (0.92 + 0.2 * rib)];
  // the two ochre lines
  const line = Math.max(1 - smooth(0.0006, 0.0011, Math.abs(d - 0.0075)), 1 - smooth(0.0006, 0.0011, Math.abs(d - 0.0295)));
  if (line > 0) { over(o, gold, line * worn); o.h += 0.0002 * line; }
  // the lozenges: one every 3 cm, stepped (a diamond in 2 mm steps), a cream eye
  const per = 0.03, u = s - Math.round(s / per) * per, v = d - 0.0185;
  const step = 0.002, q = Math.floor(Math.abs(u) / step) * step + Math.floor(Math.abs(v) / step) * step;
  const rim = q <= 0.0088 && q > 0.0042, eye = Math.hypot(u, v) < 0.0018;
  if (rim) over(o, gold, 0.95 * worn);
  else if (eye) over(o, [206, 194, 164], 0.9 * worn);
  // the rain dashes between the lozenges
  else if (Math.abs(u) > 0.0105 && Math.abs(fract(u / 0.0045 + 0.5) - 0.5) < 0.14 && Math.abs(v) < 0.0045) over(o, [128, 136, 104], 0.8 * worn);
}
const fract = (x) => x - Math.floor(x);

function robeSkirt(t, o) {
  felt(t, o, C.felt, 35);
  // the folds are in the mesh now (deep, uneven); a slow mottle of handling and sun across them
  scale(o, 0.94 + 0.1 * fbm(t.X * 2.5, t.Y * 2.5, t.Z * 2.5, 2));
  // (M4 w7 check) a patch of paler, older felt sewn over a worn place at his left knee, and one low on the back
  patch(t, o, { cx: 0.215, cy: 0.79, hx: 0.034, hy: 0.042, front: 1, col: dyeRGB('#626B58', 1.0), seed: 7, inset: 0.005 });
  patch(t, o, { cx: -0.12, cy: 0.55, hx: 0.05, hy: 0.04, front: -1, col: dyeRGB('#666E5A', 1.0), seed: 9, inset: 0.005 });
  const e = t.edge();
  damp(t, o, { hem: 0.42, reach: 0.28, k: 0.65, seed: 3 });
  wovenBorder(t, o, e);
  damp(t, o, { hem: 0.42, reach: 0.1, k: 0.35, seed: 4 });
  fray(t, o, e, { reach: 0.009, k: 1.2 });
  feltWear(t, o, e, { seed: 1 });
  dust(t, o, { col: C.mud, from: 0.52, to: 0.4, k: 0.45, up: 0, seed: 6 });
}

/** The under-robe: undyed brown wool, a plain weave, dark and wet low down, its hem frayed and muddy. */
function underRobe(t, o) {
  wool(t, o, C.under, { seed: 81, mottle: 0.14, streak: 0.08 });
  const e = t.edge();
  fray(t, o, e, { reach: 0.012, k: 1.4 });
  damp(t, o, { hem: 0.29, reach: 0.18, k: 0.6, seed: 13 });
  dust(t, o, { col: C.mud, from: 0.4, to: 0.28, k: 0.55, up: 0, seed: 14 });
}

/**
 * The front panel, embroidered in gold-ochre (the shared graduated ticks, then the Fogcatchers' vertical): a tick border
 * along every open edge; inside it a row of upright rain dashes; in the middle a field of net mesh (diagonal cords, a
 * knot at each crossing) from the chest to the knee, worn thin where the sash rubs.
 */
function panel(t, o) {
  felt(t, o, C.feltDeep, 41);
  faded(t, o, 0.12);
  // its folds (the same wave the mesh hangs in): the felt a little lighter on each fold's crest, darker and in shade in each
  // valley; under the sash (y 1.035) the felt is bunched in short soft creases across it
  {
    const F = PANEL_FOLD, v = clamp((F.y0 - t.Y) / (F.y0 - F.y1)), hw = mix(F.wTop, F.wBot, Math.pow(v, 0.7));
    const u = clamp(0.5 + t.X / (2 * hw)), TAU = Math.PI * 2;
    const w = smooth(0.12, 0.9, v) * Math.sin(u * F.n * TAU + F.seed + 1.3 * v) + 0.4 * smooth(0.3, 1, v) * Math.sin(u * F.n * 2.3 * TAU + F.seed * 2 + 2 * v);
    if (t.nz > -0.2) { scale(o, 1 + 0.08 * w); o.ao *= 1 - 0.22 * smooth(0, -1, w); }
    const dy = t.Y - 1.035, near = 1 - smooth(0.02, 0.075, Math.abs(dy));
    if (near > 0) {
      const cr = Math.sin(dy / 0.0085 * Math.PI + 1.5 * noise3(t.X * 30, t.Y * 8, 2.2)) * (0.6 + 0.4 * noise3(t.X * 12, t.Y * 40, 6.1));
      scale(o, 1 + 0.07 * cr * near); o.h += 0.0005 * cr * near; o.ao *= 1 - 0.12 * near * smooth(0, -1, cr);
    }
  }
  damp(t, o, { hem: 0.47, reach: 0.18, k: 0.45, seed: 8 });
  // t.edge() finds an edge only within 3 cm (npc/lib/sheet.mjs edgeField R = 0.03) and is null past that. Up to be197ee0
  // this painter returned on a null edge, so nothing past 3 cm in was ever drawn: the net field (from 4.5 cm in) and the
  // second row of dashes (3.1-4.3 cm in) never reached the sheet. Past 3 cm counts as "far from every edge" now
  const e = t.edge(), d = e ? e.d : 1;
  if (e) { fray(t, o, e, { reach: 0.006 }); tickEdge(t, o, e, 0.92); }
  const worn = 0.65 + 0.35 * sstep(0.3, 0.6, noise3(t.X * 50, t.Y * 50, t.Z * 50 + 4));
  const thread = (a) => { if (a <= 0) return; over(o, [C.gold[0] * (0.85 + 0.2 * worn), C.gold[1] * (0.85 + 0.2 * worn), C.gold[2] * (0.85 + 0.2 * worn)], a * worn); o.h += 0.0004 * a; o.rough = mix(o.rough, 0.6, a); o.det = mix(o.det, 0.2, a); };
  // one row of upright rain dashes 1.7-2.7 cm in from the edge (inside the 3 cm the edge lookup reaches): a dash 10 mm long
  // and 3 mm wide every 13 mm
  if (e && d > 0.017 && d < 0.027) {
    const s = e.s / 0.013;
    const across = Math.abs((s - Math.floor(s)) - 0.5) * 0.013;
    if (across < 0.0015) thread(1 - across / 0.0015 * 0.4);
  }
  // the net mesh field, from 3 cm in (bind X/Y on the front; the panel is upright): diamonds 3.2 cm across, cords 4.4 mm
  // wide and a knot 9 mm across at each crossing, so the net reads from 3 m (at 3 m one pixel of F77-front is about 2.6 mm).
  // (M4 w6: at e1699a59 it read up close as a flat printed grid.) Tied by hand: the cords wander a little; each is a round,
  // twisted cord (lit on top, dark at its edges, a twist every 6 mm) that casts a thin shadow on the felt below it; each knot
  // is a raised lump; here and there a cord is worn through
  if (d > 0.029 && t.Y > 0.6 && t.Y < 1.3) {
    const p = 0.045;
    const wx = 0.0024 * (noise3(t.X * 18, t.Y * 18, 3.3) - 0.5), wy = 0.0024 * (noise3(t.X * 18 + 5, t.Y * 18, 7.7) - 0.5);
    const half = 0.0021;
    const rub = 1 - 0.6 * (1 - smooth(0.02, 0.05, Math.abs(t.Y - 1.035)));
    // the cords at a point: how far across each cord (1 on its middle line), the knot, and which cords are worn through
    const cordsAt = (X, Y) => {
      const u = (X + Y) / p, v = (X - Y) / p, iu = Math.round(u), iv = Math.round(v);
      const du = (u - iu) * p, dv = (v - iv) * p;
      const goneU = noise3(iu * 1.7, Math.floor(v) * 1.3, 5.5) > 0.74, goneV = noise3(iv * 1.7 + 9, Math.floor(u) * 1.3, 5.5) > 0.74;
      return { u, v, du, dv, cu: goneU ? 0 : clamp(1 - Math.abs(du) / half), cv: goneV ? 0 : clamp(1 - Math.abs(dv) / half), knot: clamp(1 - Math.hypot(du, dv) / 0.0047) };
    };
    const k0 = cordsAt(t.X + wx, t.Y + wy);
    const cordU = k0.cu, cordV = k0.cv, knot = k0.knot, du = k0.du, dv = k0.dv, u = k0.u, v = k0.v;
    const cover = cordU > 0 || cordV > 0 || knot > 0;
    // the light is above: each cord's shadow falls 3.5 mm below it on the felt
    const k1 = cordsAt(t.X + wx, t.Y + wy + 0.0035), sh = Math.max(k1.cu, k1.cv, k1.knot) > 0 ? 1 : 0;
    if (sh > 0 && !cover) { scale(o, 1 - 0.28 * sh * rub); o.ao *= 1 - 0.3 * sh; }
    if (cover) {
      // the round of the cord across it, its twist along it
      const across = Math.max(cordU, cordV, knot);
      const along = cordU >= cordV ? v : u;
      const twist = 0.5 + 0.5 * Math.sin((along * p) / 0.006 * Math.PI * 2 + (cordU >= cordV ? du : dv) / half * 2.2);
      const lit = Math.sqrt(clamp(across)) * (0.78 + 0.28 * twist) * (knot > 0 ? 0.95 + 0.25 * knot : 1);
      const w = (0.7 + 0.3 * worn) * rub;
      over(o, [C.gold[0] * lit, C.gold[1] * lit, C.gold[2] * lit], Math.min(1, 1.6 * Math.sqrt(across)) * w);
      o.h += (0.0007 * Math.sqrt(across) + 0.0012 * knot) * rub; o.rough = mix(o.rough, 0.7, w); o.det = mix(o.det, 0.2, w);
      o.ao *= 0.75 + 0.25 * Math.sqrt(across);
    }
  }
}

function panelHem(t, o) { felt(t, o, C.feltDeep, 43); damp(t, o, { hem: 0.47, reach: 0.1, k: 0.6, seed: 9 }); fray(t, o, t.edge(), { reach: 0.006, k: 1.3 }); }

/**
 * The fleece (M4 w6: at e1699a59 round domes with dark rings read as popcorn). Wool grows in staples: tufts about 1.2 cm
 * across and twice as long, hanging down, each crimped across in fine waves, its tip paler; the crevices between them only a
 * little darker and warmer (lanolin), never black. The lumps are in the mesh, so the paint stays quiet. The hide shows only
 * at the cut edge.
 */
function fleece(t, o) {
  const c = cells3(t.X, t.Y * 0.5, t.Z, 0.0062, 61);
  const tuft = smooth(0.0058, 0.0018, c.d);
  const tipK = smooth(0, -0.006, t.Y * 0.5 - c.cy);
  const crimp = 0.5 + 0.5 * Math.sin(t.Y / 0.0017 + c.id * 9 + 2 * noise3(t.X * 200, t.Z * 200, 1.1));
  const fib = noise3(t.X * 700, t.Y * 70, t.Z * 700);
  const k = (0.86 + 0.12 * tuft + 0.05 * tipK) * (0.95 + 0.06 * crimp) * (0.94 + 0.07 * c.id) * (0.96 + 0.06 * fib);
  put(o, [C.fleece[0] * k, C.fleece[1] * k, C.fleece[2] * k]);
  over(o, [178, 158, 118], 0.28 * (1 - tuft));
  o.h += 0.0012 * tuft + 0.00025 * crimp + 0.0002 * fib; o.ao *= 0.86 + 0.14 * tuft;
  o.rough = 1; o.metal = 0; o.det = 0.66;
  // grubby where it lies on the chest and low on him
  over(o, [128, 116, 96], 0.16 * sstep(0.2, -0.4, t.ny) * (0.5 + 0.6 * fbm(t.X * 9, t.Y * 9, t.Z * 9, 2)));
  const e = t.edge();
  if (e && e.d < 0.006) { const q = 1 - e.d / 0.006; over(o, C.suede, 0.6 * q); }
}
/** A lock of wool: cream, crimped along its length in fine waves, its tip paler and its root dark, grubby low on him. */
function locks(t, o) {
  const crimp = 0.5 + 0.5 * Math.sin((t.X * 0.8 + t.Y * 1.3 + t.Z * 0.6) / 0.0018);
  const n = noise3(t.X * 140, t.Y * 140, t.Z * 140), c = cells3(t.X, t.Y, t.Z, 0.02, 63);
  const k = 0.86 + 0.22 * c.id;
  put(o, [C.fleece[0] * k, C.fleece[1] * k, C.fleece[2] * k]);
  scale(o, 0.86 + 0.16 * crimp + 0.08 * (n - 0.5));
  // its underside in its own shade
  scale(o, 0.78 + 0.22 * smooth(-0.6, 0.5, t.ny));
  o.h += 0.0005 * crimp; o.rough = 1; o.metal = 0; o.det = 0.66;
  over(o, [128, 116, 96], 0.2 * sstep(0.2, -0.5, t.ny) * (0.5 + 0.6 * fbm(t.X * 9, t.Y * 9, t.Z * 9, 2)));
}
/** The hide's cut edge: the wool curls over it (M4 w8: suede here read as a brown band), a cream a shade darker than the fleece. */
function hideEdge(t, o) {
  locks(t, o);
  scale(o, 0.86 + 0.1 * noise3(t.X * 60, t.Y * 60, t.Z * 60));
}
/**
 * His beard: white hair in strands that follow the beard's flow (M4 w9, R-M4-27: the detail is in the one mass, painted).
 * The locks are the same locks the mass is modelled in (beardLock): each a little lighter along its crown, a shaded parting
 * between it and the next, some partings deep and some gone; streaks of strands along each lock; greyer at the roots by the
 * skin, a faint ivory stain round the mouth, the underside in shade. Toward the lower edge the strands thin out, with shade
 * between them, so each clump ends in a soft tip, not a cut edge.
 */
function beardTipAt(az) {
  const T = BEARD.tips;
  if (!T || !T.length) return null;
  const f = (az - T[0].az) / (T[T.length - 1].az - T[0].az) * (T.length - 1);
  return T[Math.max(0, Math.min(T.length - 1, Math.round(f)))];
}
function beard(t, o) {
  const az = Math.atan2(t.X, t.Z - BEARD.cz);
  const ck = beardClump(az, t.Y), s = ck.s;
  // (M4 w9 check at 2861b9b0: "a striped white block"; fine streaks of one value spread evenly read as corrugated plaster.)
  // The paint works in the same shingled clumps as the mass: each clump its own value and tint (some creamier, some greyer),
  // rounded across (lit down its middle, darker at its sides), its strands running down it and drawing together into its
  // point; a soft shade under the point of the clump above; a few dark grey hairs through the white (salt and pepper)
  const own = hash1(ck.id * 0.731 + 0.7), tint = hash1(ck.id * 0.597 + 2.3);
  // (round 5: filmed at 08a6e8fd the beard still read as vertical stripes: every clump's strands ran straight down. Now each
  //  clump's strands slant its own way, up to about 25 deg, so neighbouring clumps' strands cross where they meet)
  const skew = 2.2 * (hash1(ck.id * 1.37 + 4.1) - 0.5) * 2;
  const u = ck.u + skew * ck.along, al = ck.along;
  // (at dea9037e, close up, broad wavy bands of strand read as wood grain: finer and straighter strands down each clump)
  // (M4 w23 fix round: the strands' streaks twice as short down the clump, al * 1.4, was 0.7: at 29c1886f they ran a clump's
  //  whole length and, twice as strong, drew it as carved grain)
  const strand = noise3(u * 38 + own * 13, al * 1.4, 1.3), strand2 = noise3(u * 14 + own * 7, al * 0.5, 2.9);
  const fine = noise3(s * 1700, t.Y * 40, 4.4);
  const part = smooth(0.8, 1, ck.d), crown = 1 - ck.d * ck.d;
  // (round 4: filmed at 48f5543a, beside the cards, the mass read too bright and too even: a little darker over all, and each
  //  clump's crown lit less, so the light white strands are fewer)
  // (wave 17: filmed at 47b1a0d2 the clumps' own values, 0.70-0.88, side by side read as light and dark upright bands. Now
  //  0.76-0.85, the broad strand bands half as strong, and a slow mottle across the whole beard (its own, not the clumps'),
  //  so the light and dark do not take turns clump by clump)
  const mottle = noise3(s * 48 + 3.1, t.Y * 34, 5.3) - 0.5;
  // (M4 w20: filmed at 031e7bc1, F77-face, up close the beard still read as painted bands, the clumps' own values and their
  //  lit crowns and shaded partings side by side, each band 5-8 mm wide. The hair clumps over it (beardCards) now carry the
  //  locks; the mass under them is hair at a finer grain: the clumps' values 0.78-0.84 (was 0.76-0.85), their crowns and
  //  partings at half, the fine strands across each clump a little stronger)
  // (M4 w23: filmed at 9603462b beside Brea, F77-face, the beard read flat: one even mid grey, lit the same all over, with
  //  pale card streaks on it. The mass's values were 0.72-0.95 of its tint at most (5th to 95th percentile 64-127 of 255 on
  //  the sheet). The clumps' own values stay as they are (0.78-0.84: wider read as upright bands); what goes back in is the
  //  hair's grain and its depth: the fine strands across each clump twice as strong (0.15, 0.04, 0.12, were 0.07, 0.02,
  //  0.05), the shade under a higher clump's end twice as deep (0.32, was 0.15), more dark hairs through the white)
  // (M4 w23 fix round: the strands 0.1, was 0.15, and the shade under a clump's end 0.24, was 0.32: with the shade now only
  //  under the ends (beardClump), it reads as the locks' depth; at 0.32 down every side it read as dark gaps)
  let v = mix(0.78, 0.84, own) * (0.965 + 0.035 * crown) * (0.96 + 0.1 * (strand - 0.5) + 0.04 * (strand2 - 0.5) + 0.12 * (fine - 0.5)) * (1 + 0.07 * mottle);
  // (and x1.22 over all, so with the deeper shade and form below the beard keeps about its brightness on the sheet)
  v *= (1 - 0.03 * part) * (1 - 0.24 * ck.shadow) * 1.22;
  const pepper = smooth(0.69, 0.77, noise3(u * 14 + own * 5, al * 1.4, 7.1)) * (0.3 + 0.5 * tint);
  // toward the lower edge the strands part, with the beard's shade between them: a soft tip
  const T = beardTipAt(az);
  let kt = 0;
  if (T) {
    const hang = Math.max(0.004, T.yLow - T.yTip);
    kt = smooth(0.35, 1.0, (T.yLow - t.Y) / hang) * smooth(-0.85, -0.2, -Math.abs(t.ny + 0.2));
    // (a dark ragged rim along the whole lower edge: softer)
    v -= kt * (0.09 * (1 - smooth(0.3, 0.75, strand)) + 0.02);
  }
  // (M4 w9: at d35a2e8c the moustache sat on the beard as a separate pale roll) the beard just under the moustache's edge is
  // in its shade, so the moustache has a shadow line and lies over the beard
  {
    const ak = Math.min(1, Math.abs(az) / (MOUSTACHE.span * 1.16));
    const yEnd = MOUSTACHE.lipY - 0.0085 - 0.017 * Math.pow(smooth(0.55, 1, ak), 1.2);
    v *= 1 - 0.14 * smooth(0.5, 0.9, ak) * smooth(yEnd - 0.009, yEnd - 0.001, t.Y) * (1 - smooth(yEnd + 0.002, yEnd + 0.006, t.Y));
  }
  // a clump's own tint, warm ivory to a cool grey; the dark hairs a mid grey-brown
  const tk = mix(0.25, 0.75, tint), tc = [mix(214, 186, tk), mix(205, 186, tk), mix(184, 181, tk)];
  put(o, [mix(tc[0] * v, 96, 0.75 * pepper), mix(tc[1] * v, 91, 0.75 * pepper), mix(tc[2] * v, 85, 0.75 * pepper)]);
  // ivory round the mouth (pipe and broth), greyer up at the roots by the skin
  const dm = Math.hypot(t.X, (t.Y - 1.575) * 1.4, Math.max(0, 0.1 - t.Z));
  over(o, [190, 172, 130], 0.1 * (1 - smooth(0.012, 0.034, dm)));
  // (round 4: darker roots: the hair near the skin, on the cheeks and in at the jaw, is a mid grey in its own shade)
  over(o, [132, 127, 119], 0.34 * smooth(1.574, 1.6, t.Y));
  // a lock's underside and the hair that turns back under the jaw are in shade
  // (M4 w23: the beard's own form, 0.74 of its value turned sideways and down, was 0.87: a beard is a mass of hair that
  //  goes into shade as it turns from the light, and at 0.87 it read as a flat panel)
  scale(o, 0.74 + 0.26 * smooth(-0.6, 0.4, t.ny + 0.35 * t.nz));
  // (at 4.8x the sheet's density a parting 0.8 mm deep read as a hard dark line through the curvature pass: shallow relief)
  // (round 4: the clumps' relief halved: lit from the side, each crown caught the light as a white stripe)
  // (wave 17 fix round: depth across the flow, not along it: each clump's end stands over the clump under it, a soft step
  //  in the relief and a shade in the occlusion; the underside and the hang turned back under the jaw a little deeper)
  // (M4 w23: the fine strands' relief doubled, 0.00008, so the grain catches the light along the hair; the clumps' crowns
  //  and partings as before. The shade under a higher clump's end deeper in the occlusion too, 0.35, was 0.2, and the
  //  underside 0.78, was 0.86)
  o.h += 0.00008 * strand - 0.00005 * part + 0.00006 * crown + 0.00012 * smooth(0.4, 1, al) - 0.00016 * ck.shadow;
  o.ao *= (1 - 0.08 * part - 0.08 * kt) * (1 - 0.25 * ck.shadow) * (0.78 + 0.22 * smooth(-0.6, 0.3, t.ny + 0.3 * t.nz)); o.rough = 0.84; o.metal = 0; o.det = 0;
  // (wave 17: filmed at 8d51ac2f the partings under the lip still read as dark upright lines: the sheet's curvature pass
  //  darkens a crease in the relief by up to 42 % and lifts a ridge by up to 35 %, so each clump's crown and parting stood
  //  out as a light and a dark band. On the beard it now darkens a crease by a third of that and lifts a ridge by 40 %)
  // (M4 w20: the curvature pass's darkening 0.25 and lift 0.3, were 0.33 and 0.4: the crowns and partings were the bands)
  o.crease = 0.25; o.wear = 0.3;
  // (M4 w7 check at 508d62b6: the beard had a hard top edge on the cheek.) Its open edges (the top on the cheek, the ends by
  // the ears) thin out into the skin over about 9 mm: his cheek's brown with white stubble that gets denser toward the beard
  // (not the edge under the jaw, where the hair turns back to the throat: that edge is hair against hair)
  // (M4 w9 eye round: the hair now also wraps under the jaw and down the neck, where its lower edge shows from the side: every
  //  open edge thins out the same way)
  const e = t.edge();
  // (M4 w9: over 11 mm the long end edge by the ear read as a bald brown patch in profile: 7 mm)
  // (at f3329953 its end on the neck still showed as an upright line in profile: 11 mm)
  if (e && e.d < 0.012) {
    const k = 1 - smooth(0.0015, 0.011, e.d + 0.002 * (noise3(t.X * 260, t.Y * 260, t.Z * 260) - 0.5));
    const hairy = noise3(t.X * 2600, t.Y * 900, t.Z * 2600) > mix(0.45, 0.8, k);
    // (M4 w9 eye round) the mass's edge goes to the grey of the hair painted on the skin above it (his hair paint), not to
    // bare brown skin, so the white beard runs into a grey stubble ramp and from that into the cheek
    if (!hairy) { over(o, [112, 106, 99], k); o.h -= 0.0002 * k; }
    else scale(o, 1 - 0.06 * k);
  }
}
/**
 * His moustache (M4 w9): strands that run out and down from the parting under the nose, in locks about 5 mm across with
 * shade between them; the parting and the lower edge over the lip a shade darker, the root greyer, a faint ivory stain.
 */
function moustache(t, o) {
  const ax = Math.abs(t.X), dy = MOUSTACHE.lipY + 0.016 - t.Y;
  // a strand's line: out and down at about 40 deg from the parting
  // (M4 w21 fix round: filmed at a52d9574, F77-face, pages 9 and 13, a pale "^" sat over the middle of the lip at every head
  //  turn. It was here, in the paint: the two wings' strands, each at 40 deg, met on the parting in a point, and a pale strand
  //  there drew the chevron. Within 7 mm of the parting the strands now turn straight down (cv: 0 on the parting, 1 from
  //  7 mm out), so the two wings' hairs fall side by side from the parting and never meet in a point)
  const cv = smooth(0, 0.007, ax);
  const q = dy * 0.75 * cv - ax * 0.66, along = dy * mix(1, 0.66, cv) + ax * 0.75;
  const qw = q + 0.0015 * (noise3(q * 80, along * 90, 3.1) - 0.5);
  const strand = noise3(qw * 650, along * 45, 2.4), lp = qw / 0.0045 + 1.2 * noise3(q * 70, along * 40, 7.3);
  const own = hash1(Math.floor(lp) * 1.9 + (t.X > 0 ? 11 : 0));
  // (wave 17 fix round: the partings fade out over the top 6 mm, where they ran into the root as a row of dark ticks)
  const fr = lp - Math.floor(lp), part = (1 - smooth(0, 0.2, Math.min(fr, 1 - fr))) * smooth(0.0015, 0.0075, dy);
  // (at dea9037e it read close up as one smooth pale mass: each lock its own value over a wider range, strands a little stronger)
  // (round 3: filmed at 68dbd271 it still read as one waxy pale slab: the strands twice as strong, the partings between locks
  //  three times as dark and always there, each lock's value over a wider range, the roots under the nose a darker grey, the
  //  relief deeper and the surface rougher, so the light breaks on it; the hair cards over it (moustacheCards) do the rest)
  const fine = noise3(qw * 1900, along * 70, 5.1);
  // (round 4: a little darker, as the beard: at 48f5543a it was the brightest thing on his face)
  // (M4 w20 fix round, the judge at cf3e8ebb, F77-face: "his moustache is still a zig-zag striped band". Its 4.5 mm locks,
  //  each its own value over 0.18 and a dark parting between each, ran out and down from the parting at 40 deg either side, so
  //  the two wings were two sets of light and dark diagonal stripes meeting in a chevron. The hair clumps over it
  //  (moustacheCards) now carry the locks; here a lock's own value is 0.08 of range and a parting shows only where the locks
  //  part toward the lower edge, the fine strands a little stronger)
  // (M4 w21: filmed at 23a0b75d it read pale and smooth at the front lens, brighter than the beard: the mass is now the hair's
  //  darker under-layer (0.66, was 0.77), and its fine strands (a hair's width) twice as strong and deeper in the relief, so
  //  what catches the light is single hairs; the locks' own values stay within 0.08)
  let v = 0.66 + 0.12 * smooth(0.15, 0.9, strand) + 0.16 * (fine - 0.5) + 0.08 * (own - 0.5) - 0.05 * part * smooth(0.006, 0.013, dy) * (0.55 + 0.45 * smooth(0.3, 0.7, noise3(Math.floor(lp) * 2.3, along * 60, 1.9))) - 0.1 * (1 - smooth(0.002, 0.008, ax));
  put(o, [C.beard[0] * v, C.beard[1] * v, C.beard[2] * v]);
  over(o, [190, 172, 130], 0.1);
  // (wave 17 fix round: the grey at the root softer and its edge wandering, not a band)
  over(o, [140, 134, 126], 0.22 * (1 - smooth(0.0, 0.007, dy + 0.0025 * (noise3(t.X * 400, 2.2, 6.1) - 0.5))));
  scale(o, 0.74 + 0.26 * smooth(-0.7, 0.3, t.ny + 0.3 * t.nz));
  o.h += 0.00028 * strand + 0.00016 * fine - 0.0001 * part; o.ao *= (1 - 0.06 * part) * (0.9 + 0.1 * fine); o.rough = 0.9; o.metal = 0; o.det = 0;
}
function cordP(t, o) { twine(t, o); scale(o, 0.9); }

/** Sheepskin, fleece out: crimped locks in clumps, cream at the tips and greyer at the roots, grubby low; a suede cut edge. */
function fleeceOld(t, o) {
  const c = cells3(t.X, t.Y, t.Z, 0.0075, 61), c2 = cells3(t.X, t.Y, t.Z, 0.022, 62);
  const lock = 1 - clamp(c.d / 0.006);
  const crimp = 0.5 + 0.5 * Math.sin((t.X * 1.3 + t.Y + t.Z * 0.7) / 0.0016);
  const clump = 0.8 + 0.3 * c2.id;
  const base = [C.fleece[0] * clump, C.fleece[1] * clump, C.fleece[2] * clump];
  put(o, [mix(C.fleeceDark[0], base[0], lock), mix(C.fleeceDark[1], base[1], lock), mix(C.fleeceDark[2], base[2], lock)]);
  scale(o, 0.93 + 0.1 * crimp);
  o.h += 0.0012 * lock + 0.0003 * crimp; o.ao *= 0.8 + 0.2 * lock;
  o.rough = 1; o.metal = 0; o.det = 0;
  // grubby where it lies on the chest and toward its lower edge
  over(o, [118, 108, 90], 0.22 * sstep(0.2, -0.4, t.ny) * (0.5 + 0.6 * fbm(t.X * 9, t.Y * 9, t.Z * 9, 2)));
  const e = t.edge();
  if (e && e.d < 0.008) { const q = 1 - e.d / 0.008; over(o, C.suede, 0.85 * q); o.h -= 0.0008 * q; o.rough = mix(o.rough, 0.8, q); }
}

function sash(t, o) {
  wool(t, o, C.laurel, { seed: 51, mottle: 0.12, streak: 0.09 });
  const e = t.edge();
  fray(t, o, e, { reach: 0.006 });
  tickEdge(t, o, e, 0.9);
}

/** His one violet: the sash's knot and hanging end, a deep orchil, its edges ticked, a short fringe at the tip. */
function sashEndP(t, o) {
  wool(t, o, C.violet, { seed: 53, mottle: 0.12, streak: 0.1 });
  const e = t.edge();
  fray(t, o, e, { reach: 0.008, k: 1.2 });
  ticks(t, o, e, { d0: 0.009, per: 0.007, long: 5, short: 0.004, longL: 0.007, w: 0.001, col: C.gold, a: 0.85 });
  if (t.Y < 0.84) { const fr = Math.abs(Math.sin(t.X / 0.0022 * Math.PI)); if (fr < 0.45) scale(o, 0.7); }
}
function sashKnot(t, o) { wool(t, o, C.violetDeep, { seed: 55, mottle: 0.14 }); }

function strap(t, o) { leather(t, o, C.leather, { seed: 61, oil: 0.45 }); const e = t.edge(); burnish(t, o, e); stitch(t, o, e, { inset: 0.0045, col: [150, 132, 100], a: 0.65 }); }
function satchel(t, o) {
  leather(t, o, C.leather, { seed: 63, oil: 0.5 });
  // rubbed pale where his arm swings over it; damp-dark at the bottom
  over(o, [o.r * 1.35 + 12, o.g * 1.3 + 10, o.b * 1.25 + 8], 0.3 * sstep(0.2, 0.9, t.Z * -4 + 0.5) * sstep(0.88, 1.0, t.Y));
  damp(t, o, { hem: 0.8, reach: 0.06, k: 0.5, seed: 11 });
  const e = t.edge(); burnish(t, o, e); stitch(t, o, e, { inset: 0.005, col: [150, 132, 100], a: 0.7 });
}
function flap(t, o) { satchel(t, o); scale(o, 0.92); }
function horn(t, o) {
  const b = noise3(t.x * 0.6, t.y * 0.06, 3.3);
  put(o, [C.horn[0] * (0.8 + 0.5 * b), C.horn[1] * (0.8 + 0.45 * b), C.horn[2] * (0.8 + 0.4 * b)]);
  o.rough = 0.4; o.metal = 0; o.det = 0;
}
function woodP(t, o) { wood(t, o, C.wood, { seed: 71 }); }
/** Net twine: a hard-twisted cord, wound: fine helical strands, paler on the outside turns. */
function twine(t, o) {
  const h = 0.5 + 0.5 * Math.sin((t.y * 0.9 + t.x * 0.35) * 1.0);
  put(o, [C.twine[0] * (0.82 + 0.25 * h), C.twine[1] * (0.82 + 0.25 * h), C.twine[2] * (0.82 + 0.22 * h)]);
  o.h += 0.0003 * h; o.rough = 0.9; o.metal = 0; o.det = 0.66;
}

/**
 * (wave 17) The twine wound on his hand, on its slot of its own (2.5x the sheet's density, so a 3.6 mm cord is about three
 * texels round): a two-ply twist (paler ridges at a slant round the cord, a dark groove between), and stretches along it of
 * their own value: paler where his hand rubs it, greyer and darker where it has picked up dirt, never one even colour.
 */
function handTwineP(t, o) {
  const X = t.X * 1000, Y = t.Y * 1000, Z = t.Z * 1000;
  // the stretch: slow noise in space (a few cm), so neighbouring turns and stretches differ
  const st = noise3(X * 0.06 + 3.3, Y * 0.06, Z * 0.06), st2 = noise3(X * 0.21, Y * 0.21 + 7.1, Z * 0.21);
  const v = 0.92 + 0.16 * (st - 0.5) * 2 + 0.1 * (st2 - 0.5);
  // the twist: ridges every ~2.5 texels on the island, at a slant
  const tw = 0.5 + 0.5 * Math.sin((t.y * 1.15 + t.x * 0.8) * 1.6);
  const k = v * (0.86 + 0.2 * tw);
  const dirt = smooth(0.6, 0.85, st2) * 0.4;
  const c = [mix(C.twine[0] * k, 120, dirt * 0.5), mix(C.twine[1] * k, 108, dirt * 0.5), mix(C.twine[2] * k, 88, dirt * 0.5)];
  put(o, c);
  o.h += 0.0002 * tw; o.ao *= 0.9 + 0.1 * tw; o.rough = 0.9; o.metal = 0; o.det = 0.5;
}

function fallback(t, o, pc) { felt(t, o, pc.dyeHex ? dyeRGB(pc.dyeHex, pc.shade ?? 1) : C.felt, 90); fray(t, o, t.edge(), { reach: 0.006 }); }

export const TAVO_PAINTERS = {
  shirt, sleeves, cuff, trousers, boots, robeYoke, robe, robeSkirt, panel, panelHem, fleece, sash, sashEnd: sashEndP, sashKnot,
  underRobe, locks, hideEdge, beard, moustache, cord: cordP,
  strap, satchel, flap, horn, wood: woodP, twine, handTwine: handTwineP, default: fallback,
};
TAVO_OUTFIT.sheet.painters = TAVO_PAINTERS;
TAVO.outfit.def = TAVO_OUTFIT;
