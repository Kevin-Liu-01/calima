/**
 * CALIMA — Elder Tavo's rows in Node, read off his shipped GLB (M4-BRIEFS §6 FP1, FP2's face half, FP11's size half).
 *
 *   node tools/build/recipes/people/fogcatchers/rows.mjs [--root <repo-shaped root>]     prints one JSON object
 *
 *   FP1   face texel density within 10 % of Brea's (median, per metre of face); outfit at least 60 % of hers; the near tier
 *         at most 30,000 triangles and 4 draws; 3 or more cloth layers at the torso; one outfit on its sheet
 *   FP2   his nine face landmarks against every other person's (the M1.5c measure, npc/faces.mjs): every pair over the
 *         threshold (half of Ansel to Brea)
 *   violet  the violet-dyed area of his outfit (his sheet's dye ledger, m², both faces of a two-sided piece)
 *   size  his GLB's bytes; his textures' resident bytes (RGBA8 + mips for WebP, 8 bpp + mips for KTX2, as the Tier 0 ledger)
 *   R-M4-23  his own textures at most 6.5 MB; the shared people atlas's once; six people like him and the atlas within 40 MB
 */
import path from 'node:path';
import { readdirSync, statSync } from 'node:fs';
import { io, ROOT } from '../../lib/human/face.mjs';
import { measure } from '../../npc/density.mjs';
import { faceOf, distance } from '../../npc/faces.mjs';
import { FOG } from './lib/tavo.mjs';
import { PEOPLE_ATLAS } from './atlas.mjs';

/** The garments at his torso, inside out (a garment counts once, whatever slots it takes). */
const TORSO_LAYERS = { shirt: ['shirt'], robe: ['robeYoke', 'robe'], panel: ['panel'], sheepskin: ['fleece'], sash: ['sash'] };

export async function tavoRows({ root = ROOT } = {}) {
  const file = path.join(root, 'public/models/people/fogcatchers/tavo.glb');
  const doc = await (await io()).read(file);
  const A = doc.getRoot().getAsset().extras;
  const N = A.r5Npc;
  // FP1: densities against Brea (density.mjs: Brea's own skin and her Starter outfit)
  const brea = await measure({ kind: 'hero', file: path.join(ROOT, 'public/models/hero/brea.glb'), outfitFile: path.join(ROOT, 'public/models/hero/outfit-pan-1.glb') });
  const tavo = await measure({ kind: 'npc', file, outfitTex: [1024, 1024] });
  const r = (a, b) => +(a / b).toFixed(3);
  const L0 = N.tiers.L0, tris = L0.skin + L0.hair + L0.outfit;
  const draws = doc.getRoot().listNodes().filter((n) => n.getMesh() && /_L0$/.test(n.getName())).length;
  const slots = new Set(N.outfitAtlas?.slots || []);
  const torso = Object.keys(TORSO_LAYERS).filter((g) => TORSO_LAYERS[g].some((s) => slots.has(s)));
  const fp1 = {
    face: r(tavo.face.median, brea.face.median), outfit: r(tavo.outfit.median, brea.outfit.median),
    faceMedian: tavo.face.median, breaFaceMedian: brea.face.median, outfitMedian: tavo.outfit.median, breaOutfitMedian: brea.outfit.median,
    tris, draws, torsoLayers: torso, outfitsOnSheet: 1, sheet: N.outfitAtlas ? `${N.outfitAtlas.W}²` : null,
  };
  fp1.pass = Math.abs(fp1.face - 1) <= 0.1 && fp1.outfit >= 0.6 && tris <= 30000 && draws <= 4 && torso.length >= 3;
  // FP2's face half: Tavo against Brea and every person built so far
  const npcDir = path.join(ROOT, 'public/models/npc');
  const ids = readdirSync(npcDir).filter((f) => f.endsWith('.glb') && !/^atlas-|^npc-clips/.test(f)).map((f) => f.replace(/\.glb$/, ''));
  const me = await faceOf('tavo', file);
  const ansel = await faceOf('guild-matron'), breaF = await faceOf('brea');
  const threshold = distance(ansel, breaF) / 2;
  const rows = [];
  for (const id of ['brea', ...ids]) rows.push({ id, mm: +distance(me, id === 'brea' ? breaF : id === 'guild-matron' ? ansel : await faceOf(id)).toFixed(2) });
  rows.sort((a, b) => a.mm - b.mm);
  const fp2 = { threshold: +threshold.toFixed(2), nearest: rows[0], pairs: rows.length, under: rows.filter((q) => q.mm <= threshold), pass: rows.every((q) => q.mm > threshold) };
  // violet
  const dA = N.outfitAtlas?.sheet?.dyeArea || {};
  const violetM2 = [FOG.violet, FOG.violetDeep].reduce((a, h) => a + (dA[h] || dA[h.toUpperCase()] || 0), 0);
  // size
  const texOf = (d) => {
    let resident = 0;
    const rows = [];
    for (const t of d.getRoot().listTextures()) {
      const [w, h] = t.getSize() || [0, 0];
      const bpp = t.getMimeType() === 'image/ktx2' ? 1 : 4;
      const b = w * h * bpp * 4 / 3;
      resident += b;
      rows.push({ name: t.getName(), size: `${w}x${h}`, mime: t.getMimeType(), residentMb: +(b / 1e6).toFixed(2) });
    }
    return { resident, rows };
  };
  const own = texOf(doc);
  const atlasFile = path.join(root, PEOPLE_ATLAS.file);
  const shared = A.r5Npc?.hairAtlas ? texOf(await (await io()).read(atlasFile)) : { resident: 0, rows: [] };
  const ownMb = +(own.resident / 1e6).toFixed(2), sharedMb = +(shared.resident / 1e6).toFixed(2), sixMb = +((6 * own.resident + shared.resident) / 1e6).toFixed(2);
  const rM423 = { ownMb, ownBar: 6.5, sharedMb, sharedFile: A.r5Npc?.hairAtlas ? PEOPLE_ATLAS.file : null, sixPeopleMb: sixMb, line: 40, pass: ownMb <= 6.5 && sixMb <= 40 };
  return {
    fp1, fp2, violet: { sheetM2: +violetM2.toFixed(4) }, size: { bytes: statSync(file).size, residentTexMb: ownMb, textures: own.rows, sharedAtlas: { bytes: shared.rows.length ? statSync(atlasFile).size : 0, residentTexMb: sharedMb, textures: shared.rows } }, rM423,
    tiers: N.tiers, layers: N.layers, chains: N.chains.map((c) => c.key),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--root');
  console.log(JSON.stringify(await tavoRows(i > 0 ? { root: path.resolve(process.argv[i + 1]) } : {}), null, 1));
}
