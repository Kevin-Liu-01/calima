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
import { sashEnd, apron, strapBuckled, waistTie, frontZ } from '../../../npc/lib/outfits.mjs';
import { noise3, smooth } from '../../../lib/human/face.mjs';
import { fbm } from '../../../armor/lib/atlas.mjs';
import { dyeRGB, hexRGB } from '../../../npc/lib/sheet.mjs';
import {
  cells3, clamp, sstep, mix, over, scale, put, wool, leather, wood, dust, fray, burnish, stitch, ticks, patch, srcLum, srcClass, iron,
} from '../../../npc/lib/paint-kit.mjs';

/** The Fogcatchers' cloth (bible §4: green-grey felt of laurel and moss, sheepskin; goat horn, laurel wood, net). */
export const FOG = {
  felt: '#5C6655', feltDeep: '#3E463A', feltLight: '#7D8571', laurel: '#4F5B3C', moss: '#56603F',
  fleece: '#CDC4AE', fleeceDark: '#9C927C', suede: '#8A7258', wool: '#B5AE9C', trousers: '#3F423B', boot: '#4A3A2C',
  leather: '#5A4331', horn: '#2E2721', wood: '#9A7B52', twine: '#B3A585', violet: '#5B2F6B', violetDeep: '#41204E',
  wrap: '#7F8473', wrapLining: '#4E5447',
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
  return (T) => {
    const ax = Math.abs(T.X);
    if (ax < 0.68 || T.Y < 1.36 || T.Y > 1.52) return;
    const hand = smooth(0.685, 0.715, ax);
    const back = smooth(0.1, 0.5, T.ny), palm = smooth(0.1, 0.5, -T.ny);
    const n = noise3(T.X * 260, T.Y * 260, T.Z * 260), n2 = noise3(T.X * 900, T.Y * 900, T.Z * 900);
    // dry, a little paler and rougher all over the hand
    { const k = 0.05 * hand; T.r += (200 - T.r) * k; T.g += (182 - T.g) * k; T.b += (164 - T.b) * k; T.rough = mix(T.rough, 0.72, 0.6 * hand); }
    // knotted knuckles: on the back, each joint a raised, redder knob with its creases
    for (let i = 0; i < knuckleX.length; i++) {
      const d = Math.abs(ax - knuckleX[i]);
      const w = i === 0 ? 0.0085 : 0.0065;
      const k = (1 - smooth(w * 0.35, w, d)) * hand;
      if (k <= 0) continue;
      T.h += (i === 0 ? 0.0011 : 0.0008) * k * back;
      T.r *= 1 + 0.06 * k * back; T.g *= 1 - 0.03 * k * back; T.b *= 1 - 0.03 * k * back;
      // the creases over the joint: two or three fine dark lines across the finger
      const cr = Math.abs(Math.sin((ax - knuckleX[i]) / 0.0016 * Math.PI));
      const line = (1 - smooth(0.0, 0.25, cr)) * (1 - smooth(w * 0.3, w * 0.9, d)) * (0.6 + 0.4 * n);
      T.r *= 1 - 0.22 * line * hand; T.g *= 1 - 0.24 * line * hand; T.b *= 1 - 0.22 * line * hand; T.h -= 0.0002 * line;
    }
    // calluses: the thumb and the first two fingers' pads (palm side, toward the front, z > -0.06) and the palm's outer edge
    const fingerFront = smooth(-0.075, -0.035, T.Z);
    const pads = palm * fingerFront * smooth(0.83, 0.86, ax) * (0.55 + 0.45 * n);
    const thumb = (1 - smooth(0.012, 0.026, Math.hypot(ax - 0.765, T.Z + 0.012, T.Y - 1.41))) * (0.6 + 0.4 * n);
    const heel = palm * (1 - smooth(0.012, 0.03, Math.abs(T.Z + 0.105))) * smooth(0.72, 0.75, ax) * (1 - smooth(0.8, 0.83, ax));
    const cal = clamp(Math.max(pads, thumb, heel * 0.8)) * hand;
    if (cal > 0.02) {
      T.r += (214 - T.r) * 0.42 * cal; T.g += (188 - T.g) * 0.42 * cal; T.b += (140 - T.b) * 0.42 * cal;
      T.h += 0.0005 * cal * (0.7 + 0.6 * n2); T.rough = mix(T.rough, 0.85, cal);
    }
    // twine grooves: fine pale-edged dark lines across the finger pads, every few mm, broken
    if (palm > 0.2 && ax > 0.8) {
      const g = Math.abs(Math.sin((T.X * 1.7 + T.Z * 0.6) / 0.0042 * Math.PI));
      const k = (1 - smooth(0, 0.18, g)) * palm * smooth(0.45, 0.7, noise3(T.X * 120, T.Y * 120, T.Z * 120 + 3)) * hand;
      T.r *= 1 - 0.28 * k; T.g *= 1 - 0.3 * k; T.b *= 1 - 0.3 * k; T.h -= 0.00025 * k;
    }
    // age spots on the backs of the hands and the wrists
    if (back > 0.3) {
      const c = cells3(T.X, T.Y, T.Z, 0.011, 77);
      if (c.id < 0.4) {
        const r = 0.0018 + 0.0028 * c.id / 0.4;
        const k = (1 - smooth(r * 0.5, r, c.d)) * back * 0.32;
        T.r *= 1 - 0.55 * k; T.g *= 1 - 0.7 * k; T.b *= 1 - 0.85 * k;
      }
    }
  };
}

/* ================================================================== the person */

export const TAVO = {
  id: 'tavo', n: 12, rngN: 121, name: 'Elder Tavo', faction: 'fogcatchers', family: 'Ranger', sex: 'M', height: 1.7, age: 74, browK: 1.3,
  tone: '#80593C', iris: '#3F3A2F', amber: '#584027', hair: '#D6D1C6', hairPaint: '#C7C1B5', greyHair: true,
  // a long narrow face: a high hooked nose that stands well out, a heavy brow, cheeks fallen in under the bone, a narrow
  // jaw, a long chin, the lips rolled in (landmark offsets, game mm; see lib/archetypes.mjs). The hook: a hump on the
  // middle of the bridge and the tip pulled down (at d361beb1 the bridge and tip came forward together, a long straight nose)
  face: { noseBridge: [0, 2.0, 5.0], hump: [0, 1.5, 7.0], humpAt: 0.45, noseTip: [0, -6.5, 6.5], cheek: [3.5, 4.0, -3.5], jaw: [-4.5, -6.5, -3.5], chin: [0, -13.0, 1.5], brow: [0, 2.5, 8.0], upperLip: [0, -4.0, -3.0] },
  head: { kind: 'wrap', dye: FOG.wrap, lining: FOG.wrapLining, seed: 212, tail: 'right', beard: 'straight' },
  marks: { layers: [netMakerHands()] },
  // his face sheet's share, so his face texels per metre match Brea's (1.27 of hers at 2.3, Oro's; 1.10 at 1.45)
  faceK: 1.1,
  // an old man's build: thin arms and legs, the trunk a little narrower
  build: { torso: 0.95, arm: 0.9, leg: 0.94 },
  outfit: { key: 'tavo', def: null },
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

/** A skirt with its front cut away: every triangle whose middle is in front (z > 0) within `half` m of the middle line goes. */
function openFront(g, half) {
  const idx = [], p = g.pos;
  for (let t = 0; t < g.idx.length; t += 3) {
    const a = g.idx[t] * 3, b = g.idx[t + 1] * 3, c = g.idx[t + 2] * 3;
    const x = (p[a] + p[b] + p[c]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
    if (z > 0 && Math.abs(x) < half) continue;
    idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
  }
  return { ...g, idx };
}

export const TAVO_OUTFIT = {
  sheet: {
    family: 'Ranger', painters: null,
    // texels where they are seen: the shirt is mostly under the robe; the front panel carries the embroidery
    density: { shirt: 0.5, sleeves: 0.9, cuff: 0.9, trousers: 0.7, boots: 0.8, robeYoke: 1.15, robe: 1.1, robeSkirt: 1.05, panel: 1.7, panelHem: 1.0, fleece: 1.1, sash: 1.3, sashEnd: 1.2, sashKnot: 0.9, strap: 1.0, satchel: 1.2, flap: 1.2, horn: 0.8, wood: 0.9, twine: 0.9 },
  },
  parts: [
    { part: 'Male_Ranger_Body', slot: 'shirt', dye: FOG.wool, target: 2400, shade: 1.0, collar: { y0: 1.44, push: 0.014 }, cutBelow: 0.955 },
    // sleeves to the wrist (the hand starts at |x| 0.69)
    { part: 'Male_Ranger_Arms', slot: 'sleeves', dye: FOG.wool, target: 1500, cutX: 0.655, dropMat: /Regular/, cuff: FOG.wool },
    { part: 'Male_Ranger_Legs', slot: 'trousers', dye: FOG.trousers, target: 900, shade: 1.1 },
    { part: 'Male_Ranger_Feet_Boots', slot: 'boots', dye: FOG.boot, target: 1400, shade: 1.2 },
  ],
  pieces(ctx) {
    // every helper's pieces take a slot of the sheet, in the order they are added
    const as = (...slots) => { let k = 0; return { ...ctx, add: (g, o = {}) => ctx.add(g, { ...o, slot: o.slot || slots[Math.min(k++, slots.length - 1)] }) }; };
    const J = ctx.J;
    // 2. the robe-vest: its yoke over the shoulders (its top ring at 50 deg, the base of the neck: at 64 the ray from the
    //    chest's middle found his chin first and the yoke's front climbed to his lip, a felt cone over his beard; F77-front
    //    at 91b4bf2e), its body to the waist, its long skirt to mid-calf
    ctx.add(P.capelet({ grid: ctx.grid(), skinNear: ctx.skinNear, uv: ctx.rectUV('wool'), rows: 6, seg: 30, phi0: 50, phiFB: 12, phiSide: 16, lift: 0.008 }), { dye: FOG.felt, hide: true, slot: 'robeYoke' });
    ctx.add(P.skirt({ grid: ctx.trunkGrid(), J, y0: 1.39, y1: 0.97, rHem: 0.2, rFloor: 0.15, rMax: 0.27, uv: ctx.rectUV('wool'), rows: 8, seg: 34, amp: 0.006, depth: 0.005, pleats: 9, lift: 0.012, follow: 0.2, cz: -0.012, skin: P.smockSkin(J, { waist: 1.02, follow: 0.2, y1: 0.97 }), hem: 0 }), { dye: FOG.felt, hide: true, slot: 'robe' });
    // (the long skirt is open at the front, where the panel hangs: closed, its A-line stood 6-8 cm in front of the panel's
    //  chains over the forward knee, and half the panel's lower end was hidden under it in F77-front at d361beb1 and 9172156f)
    ctx.add(openFront(P.skirt({ grid: ctx.grid(), J, y0: 1.04, y1: 0.42, rHem: 0.3, uv: ctx.rectUV('wool'), rows: 11, seg: 44, rFloor: 0.18, amp: 0.012, pleats: 8, depth: 0.028, hem: 0.0045 }), 0.11), { dye: FOG.felt, hide: true, shade: 0.95, slot: 'robeSkirt' });
    // 3. the embroidered front panel, from the chest to the shin, on two chains below the waist. Keyed 'apron' so the cloth
    //    solver hangs it as one leather-weight sheet round his legs (cloth/strands.js); keyed 'panel' it fell to the light
    //    spring chain, whose air term held it out 0.18 m in the trade wind (F77-front at 91b4bf2e: a flap standing off his hip)
    apron(as('panel', 'panelHem'), { y0: 1.36, y1: 0.47, wTop: 0.125, wBot: 0.17, dye: FOG.feltDeep, swatch: 'wool', lift: 0.012, chainKey: 'apron', foldAmp: 0.004, foldN: 2.0, hemWave: 0.003, rows: 14, cols: 9, hem: 0.004 });
    // 4. the sheepskin over the shoulders, fleece out
    ctx.add(P.capelet({ grid: ctx.grid(), skinNear: ctx.skinNear, uv: ctx.rectUV('wool'), rows: 6, seg: 30, phi0: 56, phiFB: -14, phiSide: 22, lift: 0.016, amp: 0.006, seed: 9 }), { dye: FOG.fleece, hide: true, slot: 'fleece' });
    // 5. the sash at the waist (over the panel: it holds it), its knot and end his one violet
    waistTie(as('sash'), { y: 1.035, dye: FOG.laurel, h: 0.058 });
    sashEnd(as('sashEnd', 'sashKnot'), { dye: FOG.violet, x: 0.19, y: 1.02, z: 0.07, len: 0.22, width: 0.048, key: 'sashEnd' });
    // the field-book satchel behind his right hip on a strap from his left shoulder (at d361beb1 it hung at the side of his
    // thigh, where his right hand hangs: F77-hands filmed the bag over the hand)
    strapBuckled(as('strap'), [[0.13, 1.47, 0.03], [0.11, 1.5, -0.06], [0.0, 1.3, -0.15], [-0.16, 1.08, -0.14], [-0.225, 1.0, -0.1]], { width: 0.032, dye: FOG.leather, metal: FOG.horn, metalUV: 'iron', bu: 0.62, along: 14, rivetEnds: false });
    strapBuckled(as('strap'), [[0.13, 1.47, 0.03], [0.1, 1.4, frontZ(ctx, 0.1, 1.4) + 0.02], [-0.02, 1.25, frontZ(ctx, -0.02, 1.25) + 0.024], [-0.15, 1.08, frontZ(ctx, -0.15, 1.08) + 0.02], [-0.21, 1.03, -0.03], [-0.225, 1.0, -0.1]], { width: 0.032, dye: FOG.leather, metal: FOG.horn, metalUV: 'iron', bu: null, along: 14, rivetEnds: false });
    {
      const j = J.pelvis, sk = P.rigid(j), c = [-0.245, 0.9, -0.125];
      ctx.add(P.sack({ c, r: [0.035, 0.105, 0.12], uv: ctx.uvOf('leather'), skin: sk, seg: 10, rows: 8 }), { dye: FOG.leather, slot: 'satchel' });
      ctx.add(P.sack({ c: [c[0] - 0.012, c[1] + 0.055, c[2] + 0.004], r: [0.03, 0.06, 0.115], uv: ctx.uvOf('leather'), skin: sk, seg: 10, rows: 5 }), { dye: FOG.leather, shade: 0.85, slot: 'flap' });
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
  },
};

/* ================================================================== the sheet */

const C = {
  felt: dyeRGB(FOG.felt, 1.0), feltDeep: dyeRGB(FOG.feltDeep, 1.05), laurel: dyeRGB(FOG.laurel, 1.0), moss: dyeRGB(FOG.moss, 0.9),
  fleece: dyeRGB(FOG.fleece, 1.0), fleeceDark: dyeRGB(FOG.fleeceDark, 1.0), suede: dyeRGB(FOG.suede, 1.0), wool: dyeRGB(FOG.wool, 0.95),
  trousers: dyeRGB(FOG.trousers, 1.1), boot: dyeRGB(FOG.boot, 1.2), leather: dyeRGB(FOG.leather, 1.05), horn: dyeRGB(FOG.horn, 1.0),
  wood: dyeRGB(FOG.wood, 1.0), twine: dyeRGB(FOG.twine, 1.0), violet: dyeRGB(FOG.violet, 1.15), violetDeep: dyeRGB(FOG.violetDeep, 1.0),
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
  const e = t.edge();
  fray(t, o, e, { reach: 0.006 });
  tickEdge(t, o, e, 0.8);
}

function robeSkirt(t, o) {
  felt(t, o, C.felt, 35);
  // long hanging folds shade the felt; the damp of the fog low down, moss at the hem
  const th = Math.atan2(t.Z + 0.02, t.X);
  const f = 0.5 + 0.5 * Math.sin(th * 8 + 1.7 * fbm(t.X * 3, t.Y * 3, t.Z * 3, 2));
  scale(o, 0.9 + 0.12 * f);
  damp(t, o, { hem: 0.42, reach: 0.24, k: 0.55, seed: 3 });
  const e = t.edge();
  fray(t, o, e, { reach: 0.009, k: 1.2 });
  tickEdge(t, o, e, 0.8);
  dust(t, o, { col: C.mud, from: 0.5, to: 0.4, k: 0.35, up: 0, seed: 6 });
}

/**
 * The front panel, embroidered in gold-ochre (the shared graduated ticks, then the Fogcatchers' vertical): a tick border
 * along every open edge; inside it a row of upright rain dashes; in the middle a field of net mesh (diagonal cords, a
 * knot at each crossing) from the chest to the knee, worn thin where the sash rubs.
 */
function panel(t, o) {
  felt(t, o, C.feltDeep, 41);
  faded(t, o, 0.12);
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
  // wide and a knot 9 mm across at each crossing, so the net reads from 3 m (at 3 m one pixel of F77-front is about 2.6 mm)
  if (d > 0.029 && t.Y > 0.6 && t.Y < 1.3) {
    const p = 0.045, u = (t.X + t.Y) / p, v = (t.X - t.Y) / p;
    const du = Math.abs(u - Math.round(u)) * p, dv = Math.abs(v - Math.round(v)) * p;
    const line = Math.max(1 - clamp((du - 0.0012) / 0.0012), 1 - clamp((dv - 0.0012) / 0.0012));
    const knot = 1 - clamp((Math.hypot(du, dv) - 0.003) / 0.0015);
    const rub = 1 - 0.6 * (1 - smooth(0.02, 0.05, Math.abs(t.Y - 1.035)));
    thread(Math.max(line * 0.9, knot) * rub);
  }
}

function panelHem(t, o) { felt(t, o, C.feltDeep, 43); damp(t, o, { hem: 0.47, reach: 0.1, k: 0.6, seed: 9 }); fray(t, o, t.edge(), { reach: 0.006, k: 1.3 }); }

/** Sheepskin, fleece out: crimped locks in clumps, cream at the tips and greyer at the roots, grubby low; a suede cut edge. */
function fleece(t, o) {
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

function fallback(t, o, pc) { felt(t, o, pc.dyeHex ? dyeRGB(pc.dyeHex, pc.shade ?? 1) : C.felt, 90); fray(t, o, t.edge(), { reach: 0.006 }); }

export const TAVO_PAINTERS = {
  shirt, sleeves, cuff, trousers, boots, robeYoke, robe, robeSkirt, panel, panelHem, fleece, sash, sashEnd: sashEndP, sashKnot,
  strap, satchel, flap, horn, wood: woodP, twine, default: fallback,
};
TAVO_OUTFIT.sheet.painters = TAVO_PAINTERS;
TAVO.outfit.def = TAVO_OUTFIT;
