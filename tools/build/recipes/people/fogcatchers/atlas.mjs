/**
 * CALIMA — the Fogcatchers' shared people atlas (M4 wave 7, R-M4-23: six people like Tavo must fit the 40 MB line, so what
 * people share lives on one sheet, and each person's own textures stay at most 6.5 MB). One 1024² sheet, used by the hair
 * draw of every Fogcatcher (their wraps, lashes, beards, brows and the near sheepskin):
 *
 *   top-left 512²     the people's hair + wrap atlas (npc/lib/atlas.mjs buildHairAtlas, the same painters on the same px
 *                     rects; the kit halves a wrap's UVs when a person uses this sheet)
 *   BEARD             long straight strands for cards, clumped, flyaways (beards, moustaches, long hair)
 *   BROW              short wiry strands, sparse (brows)
 *   WOOL              crimped locks hanging from a root band, hooked tips (a sheepskin's ragged cut edge)
 *   BEARD_FINE        (M4 w15) fine single hairs, apart, for short cards over a beard's mass (no solid root, no lock)
 *   FLEECE            curled wool, repeating (period 384 px in a 512 rect), 0.5 mm a texel: a sheepskin fleece out
 *   spare             reserved for the cast (a straight-hair scalp tile)
 *
 * Every texel is a light neutral: a vertex colour takes it to a person's own hair, dye or fleece. Ships with its three
 * maps as KTX2 (UASTC), as the build's texture step encodes every GLB texture: 1.4 MB each resident.
 *
 *   node tools/build/recipes/people/fogcatchers/atlas.mjs [--out <root>]
 */
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { writeSkinned } from '../../lib/human/face.mjs';
import { webp } from '../../lib/human/skin.mjs';
import { paintClothPanel, paintFrayEnd, WRAP_ATLAS } from '../../lib/human/wrap.mjs';
import { paintCoilTile, paintCoilFringe, paintLockTile, paintLashes } from '../../lib/human/hair.mjs';
import { paintStrandFringe, paintFleeceTile, STRAND_NEUTRAL } from '../../lib/human/strands.mjs';

export const PEOPLE_ATLAS = Object.freeze({
  W: 1024,
  key: 'hair-fogcatchers',
  file: 'public/models/people/fogcatchers/atlas-hair-fogcatchers.glb',
  /** the wrap atlas's UVs (WRAP_ATLAS, 512²) times this land in the top-left quadrant */
  wrapScale: 0.5,
  beard: [512, 0, 512, 256],
  beardCells: 12,
  browCells: 8,
  brow: [512, 256, 256, 128],
  wool: [768, 256, 256, 128],
  /** (M4 w15) in what was the first spare rect: fine hairs for the short cards over a beard (Tavo's shell) */
  beardFine: [512, 384, 512, 128],
  beardFineCells: 16,
  fleece: { rect: [0, 512, 512, 512], period: 384, mPerPx: 0.0005 },
  spareB: [512, 512, 512, 512],
});

/** (wave 18) how much of the strand painter's lean across a hair the beard, brow and fine-hair cells keep */
export const HAIR_NORMAL_K = 0.25;
/** Scale a rect's tangent-space normals' lean toward the card's own face (k 1: as painted; 0: flat). */
function flattenNormals(buf, [x0, y0, w, h], W, k) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const o = (y * W + x) * 3;
    const nx = (buf.normal[o] / 255 - 0.5) * 2 * k, ny = (buf.normal[o + 1] / 255 - 0.5) * 2 * k, nz = Math.max(0.05, (buf.normal[o + 2] / 255 - 0.5) * 2);
    const l = Math.hypot(nx, ny, nz);
    buf.normal[o] = Math.round((nx / l * 0.5 + 0.5) * 255); buf.normal[o + 1] = Math.round((ny / l * 0.5 + 0.5) * 255); buf.normal[o + 2] = Math.round((nz / l * 0.5 + 0.5) * 255);
  }
}

/** Paint the sheet: base RGBA, normal RGB, ORM RGB, W x W. */
export function paintPeopleAtlas() {
  const A = WRAP_ATLAS, Wp = PEOPLE_ATLAS.W;
  const buf = { base: Buffer.alloc(Wp * Wp * 4), normal: Buffer.alloc(Wp * Wp * 3), orm: Buffer.alloc(Wp * Wp * 3) };
  for (let i = 0; i < Wp * Wp; i++) { buf.base[i * 4] = 160; buf.base[i * 4 + 1] = 158; buf.base[i * 4 + 2] = 155; buf.base[i * 4 + 3] = 2; buf.normal[i * 3] = 128; buf.normal[i * 3 + 1] = 128; buf.normal[i * 3 + 2] = 255; buf.orm[i * 3] = 255; buf.orm[i * 3 + 1] = 230; }
  // the hair + wrap atlas, as npc/lib/atlas.mjs buildHairAtlas paints it (its px rects, here in the top-left quadrant)
  const deep = '#E2DFD8', mid = '#D8D5CE', dark = '#CFCCC5';
  paintClothPanel(buf, { ...A.clothA, W: Wp, dye: deep, dye2: mid, dye3: dark, seed: 2, creases: 7, fringe: 2 });
  paintClothPanel(buf, { ...A.clothB, W: Wp, dye: deep, dye2: dark, dye3: mid, seed: 5, creases: 9, sigma: [0.022, 0.06], amp: [0.00022, 0.00055], fringe: 2, creaseWander: 0.28, drag: 0.35 });
  paintClothPanel(buf, { ...A.tailA, W: Wp, dye: deep, dye2: mid, dye3: dark, seed: 9, creases: 5, mmU: 0.9, mmV: 1.56, sigma: [0.05, 0.16], amp: [0.0006, 0.0014], fringe: 2 });
  paintClothPanel(buf, { ...A.lining, W: Wp, dye: deep, dye2: mid, dye3: dark, seed: 13, creases: 3, mmU: 1.2, mmV: 1.56, fringe: 0, weave: 0.25 });
  paintClothPanel(buf, { ...A.knotFold, W: Wp, dye: deep, dye2: dark, dye3: dark, seed: 17, creases: 9, sigma: [0.03, 0.07], amp: [0.0005, 0.0011], mmU: 1.2, mmV: 0.7, fringe: 3 });
  paintFrayEnd(buf, { ...A.frayEnd, W: Wp, dye: deep });
  const hairMid = '#8C8A86';
  paintCoilTile(buf, { ...A.coilTile, W: Wp, seed: 21, hair: hairMid });
  paintCoilFringe(buf, { ...A.coilFringe, W: Wp, hair: hairMid });
  paintLockTile(buf, { ...A.lockTile, W: Wp, hair: hairMid });
  paintLashes(buf, { ...A.lashes, W: Wp });
  // beards: long strands, many fine clumps that gather to ragged tips, a slow wave, flyaways
  // (one clump to a cell, PEOPLE_ATLAS.beardCells across: a card cut to a cell is one clump, its outline tapering, no straight edge)
  // (at 66bbf8df each clump was a solid bar with a flat end, and the beard's lower edge read as white icicles: now fewer
  //  strands, a clump narrowing from its root, ends staggered over 45% of the length, roots ragged; at 47a50e51, with 18
  //  strands narrowing to a point like a V, the tips read as icicles: a fuller lock, a softer end)
  // (M4 w8: at 990ef5e7 the beard's lower edge still read as glassy white icicles: each clump gathered to one point, and its
  //  thin outer strands fell under the alpha cut in the smaller mip levels, so only the pointed core was left. Now a clump is a
  //  broad lock whose strands run nearly side by side and stop at many different lengths, so its end is a soft, uneven brush
  //  of single hairs; and matte, not glossy)
  // (M4 w7 check at 508d62b6: the beard still read as a white broom of vertical streaks. Each cell was one narrow bright column
  //  with clear space on both sides, so side by side the cards made stripes. Now a clump fills its cell at the root, so cards
  //  meet with no gap; it splits into two smaller locks of uneven length; a few strands are dark grey, salt and pepper, as an
  //  old man's white beard is; the strands finer and many more of them, so a lock's body is solid and only its end is wispy)
  paintStrandFringe(buf, { rect: PEOPLE_ATLAS.beard, W: Wp, seed: 11, cells: PEOPLE_ATLAS.beardCells, strands: 90, tip: [0.03, 0.25], gather: 0.5, gatherPow: 1.3, stagger: 0.55, rootRag: 0.45, wave: [2.2, 120], width: [1.0, 1.5], flyaways: 30, rough: 0.84, spread: 0.2, rootBand: 0, rootShade: 0.8, cellFill: 0.97, subLocks: 2, pepper: 0.06, pepperValue: 0.72 });
  // brows: short coarse hairs, sparse (the skin shows between them), each its own way
  // (M4 w8: at 990ef5e7 they read as salmon-pink scratches: too few hairs, so the skin showed through and took them pink)
  // (M4 w7 check at 508d62b6: they read as white scratch marks: a few bright strands in a thin column. Now twice the hairs
  //  filling the cell, a third of them dark grey, gathering into two small tufts)
  // (M4 w16 round 4: at 48f5543a, on Tavo's near-square cards, a cell's 24 hairs read as one dense pale chip. His brow cards
  //  are narrow strips now, and a cell holds a few fine hairs apart (no patch at the root, ends staggered, a third dark grey)
  //  over its whole length, so a card adds lines of hair)
  // (wave 18: filmed at 90887dfa they still read as crusty white chips: the brightest hairs of a cell (spread 0.28) went white
  //  and the dark third (0.68) drew cracks between them. Finer hairs, more of them, their values closer together; after film
  //  at e4c36011 the few dark hairs still read as dashes: one in sixteen, at 0.88)
  paintStrandFringe(buf, { rect: PEOPLE_ATLAS.brow, W: Wp, seed: 23, cells: PEOPLE_ATLAS.browCells, strands: 16, tip: [0.0, 0.3], gather: 0.2, gatherPow: 1.2, stagger: 0.5, rootRag: 0.35, wave: [0.8, 70], width: [1.1, 1.5], flyaways: 2, rough: 0.85, spread: 0.14, rootBand: 0, rootShade: 0.88, cellFill: 0.88, subLocks: 3, pepper: 0.06, pepperValue: 0.88 });
  // (M4 w15) fine hairs for the short cards that lie over a beard's mass. At 24c730a4 those cards, cut from BEARD's cells,
  // read as white flakes up close: a BEARD cell is one broad lock that fills its cell at the root (cellFill 0.97), so a short
  // card showed a solid pale patch with a jagged end. Here a cell holds a few single hairs, apart, that never join into a
  // patch: no fill at the root (the roots ragged over most of the card), the ends staggered, a third of them darker, so a
  // card over the mass adds lines of hair and not a shape of its own
  // (M4 w16 round 4: finer hairs, 1.3-1.9 px, was 1.7-2.5, so a card's tips are finer)
  // (wave 17 fix round: filmed at fb66d13f, up close the beard and moustache still showed fine dark upright streaks: a third
  //  of these hairs were dark grey (0.62) with roots at 0.7, so every card over the mass drew a dark line down it. Now one in
  //  eight is a softer grey (0.8), the roots at 0.86, the values closer together)
  // (wave 18: filmed at 90887dfa bright fine streaks remained up close: the cells' brightest hairs (spread 0.18) stood over
  //  the mass's value. Spread 0.1, so no hair in a card is much brighter than its neighbours)
  paintStrandFringe(buf, { rect: PEOPLE_ATLAS.beardFine, W: Wp, seed: 41, cells: PEOPLE_ATLAS.beardFineCells, strands: 10, tip: [0.0, 0.35], gather: 0.15, gatherPow: 1.2, stagger: 0.6, rootRag: 0.7, wave: [1.2, 90], width: [1.3, 1.9], flyaways: 6, rough: 0.88, spread: 0.1, rootBand: 0, rootShade: 0.86, cellFill: 0.8, subLocks: 3, pepper: 0.12, pepperValue: 0.8 });
  // (wave 18: filmed at 9cd94629 the bright fine streaks over Tavo's beard were still there with the cards 18 % darker: they
  //  are the light on the strands' normals. The strand painter rounds each hair across (a sheen), steeply: at a hair's edge
  //  the normal leans up to 58 deg off the card, so under a low side light one edge of every hair faces the light square on
  //  and shines brighter than the mass under it, which takes the light at its own slant. On the beard's, the brows' and the
  //  fine-hair cells a hair is now rounded a quarter as much (the lean at most about 22 deg), so a card is lit about as the
  //  mass it lies on is)
  for (const r of [PEOPLE_ATLAS.beard, PEOPLE_ATLAS.brow, PEOPLE_ATLAS.beardFine]) flattenNormals(buf, r, Wp, HAIR_NORMAL_K);
  // wool at a sheepskin's cut edge: crimped locks with hooked tips
  paintStrandFringe(buf, { rect: PEOPLE_ATLAS.wool, W: Wp, seed: 37, clumps: 14, strands: 22, tip: [0.15, 0.55], gather: 0.85, wave: [1.2, 50], crimp: [1.1, 7], width: [1.4, 2.2], flyaways: 10, curl: 1, rough: 0.92, spread: 0.12, rootBand: 0.14 });
  paintFleeceTile(buf, { rect: PEOPLE_ATLAS.fleece.rect, period: PEOPLE_ATLAS.fleece.period, W: Wp, seed: 31 });
  return buf;
}

export async function buildPeopleAtlas(file, { provenance }) {
  const Wp = PEOPLE_ATLAS.W;
  const buf = paintPeopleAtlas();
  const doc = new Document();
  doc.createBuffer();
  const tex = async (name, bytes) => doc.createTexture(name).setImage(bytes).setMimeType('image/webp').setURI(`${name}.webp`);
  const base = await tex('people-fog-hair-base', await webp(buf.base, Wp, { channels: 4, quality: 90, alphaQuality: 100 }));
  const normal = await tex('people-fog-hair-normal', await webp(buf.normal, Wp, { quality: 90 }));
  const orm = await tex('people-fog-hair-orm', await webp(buf.orm, Wp, { quality: 84 }));
  const mat = doc.createMaterial('MI_People_Fog_Hair').setBaseColorTexture(base).setNormalTexture(normal).setMetallicRoughnessTexture(orm)
    .setRoughnessFactor(1).setMetallicFactor(1).setDoubleSided(true).setAlphaMode('MASK').setAlphaCutoff(0.5)
    .setEmissiveTexture(base).setEmissiveFactor([0.09, 0.09, 0.09]);
  const b = doc.getRoot().listBuffers()[0];
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(b);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0])))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1])))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array([0, 0, 1, 0, 0, 1])))
    .setIndices(acc('SCALAR', new Uint32Array([0, 1, 2])))
    .setMaterial(mat);
  const node = doc.createNode(PEOPLE_ATLAS.key).setMesh(doc.createMesh(PEOPLE_ATLAS.key).addPrimitive(prim));
  doc.getRoot().setDefaultScene(doc.createScene('atlas').addChild(node));
  return writeSkinned(doc, file, { provenance, extras: { r5NpcAtlas: { faction: PEOPLE_ATLAS.key, neutral: 222, hairNeutral: 150, strandNeutral: STRAND_NEUTRAL, layout: PEOPLE_ATLAS } } });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { ROOT } = await import('../../lib/human/face.mjs');
  const i = process.argv.indexOf('--out');
  const out = i > 0 ? path.resolve(process.argv[i + 1]) : ROOT;
  const r = await buildPeopleAtlas(path.join(out, PEOPLE_ATLAS.file), { provenance: { recipe: 'tools/build/recipes/people/fogcatchers/atlas.mjs', sources: ['npc-generated'], licence: 'CC0-1.0' } });
  console.log(JSON.stringify(r));
}
