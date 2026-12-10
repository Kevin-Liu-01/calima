/**
 * CALIMA — recipe: the Fogcatchers (people; M4 wave 2, area C). Wave 2 builds one person, Elder Tavo, alone (one finished
 * example before the cast). Built on the people's shared kit (tools/build/recipes/npc/lib/human.mjs), with his own outfit and
 * sheet (./lib/tavo.mjs).
 *
 *   node tools/build/recipes/people/fogcatchers/build.mjs [--out <root>]     (R5_SRC: the staged UBC + MCO sources)
 *
 * OUTPUT public/models/people/fogcatchers/tavo.glb: one skeleton, three tiers and a shadow proxy (as every person), his skin
 * sheet and his outfit sheet (1024² base, 512² normal + ORM; the base pre-encoded to ETC1S as the people's own sheets are).
 *        public/models/people/fogcatchers/atlas-hair-fogcatchers.glb: the Fogcatchers' shared people atlas (./atlas.mjs).
 * (M4 w7, R-M4-23) Every other texture of both ships as KTX2 (UASTC), encoded here by the build's own texture step
 * (tools/build/pipeline/ktx2.mjs convertGlb, the same tool and settings), so a person's own maps cost 1 byte a texel
 * resident: six people and the shared atlas fit the 40 MB line.
 * Deterministic: no clocks, no Math.random.
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT } from '../../lib/human/face.mjs';
import { buildNpc } from '../../npc/lib/human.mjs';
import { readClipPack } from '../../npc/lib/clips.mjs';
import { preencodeEtc1s } from '../../armor/lib/output.mjs';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { TAVO, twineRecord } from './lib/tavo.mjs';
import { PEOPLE_ATLAS, buildPeopleAtlas } from './atlas.mjs';
import { convertGlb, ktxBin, readGlb, writeGlb } from '../../../pipeline/ktx2.mjs';

export const LANE = 'people';
const DIR = 'public/models/people/fogcatchers';
export const FOGCATCHERS = [TAVO];
export const OUTPUTS = [...FOGCATCHERS.map((a) => `${DIR}/${a.id}.glb`), PEOPLE_ATLAS.file];
const RECIPE = 'tools/build/recipes/people/fogcatchers/build.mjs';

/** Encode a GLB's remaining WebP images to KTX2 in place (UASTC; already-KTX2 images are kept). */
async function toKtx2(file, label) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'calima-fog-ktx2-'));
  try {
    const r = await convertGlb(readFileSync(file), { bin: ktxBin(), tmp, label });
    if (r.changed) writeFileSync(file, r.glb);
    return r.rows.map((q) => ({ image: q.image, mode: q.mode, gpuMb: q.gpuAfter ? +(q.gpuAfter / 1e6).toFixed(2) : undefined }));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export async function build({ out = ROOT } = {}) {
  const only = process.env.R5_NPC_ONLY ? new Set(process.env.R5_NPC_ONLY.split(',')) : null;
  const log = (m) => { if (process.env.R5_NPC_LOG) console.error(m); };
  const pack = path.join(out, 'public/models/npc/npc-clips.glb');
  const clipOf = await readClipPack(existsSync(pack) ? pack : path.join(ROOT, 'public/models/npc/npc-clips.glb'));
  const res = {};
  if (!only || only.has('atlas')) {
    const file = path.join(out, PEOPLE_ATLAS.file);
    res.atlas = await buildPeopleAtlas(file, { provenance: { recipe: 'tools/build/recipes/people/fogcatchers/atlas.mjs', sources: ['npc-generated'], licence: 'CC0-1.0' } });
    res.atlas.ktx2 = await toKtx2(file, PEOPLE_ATLAS.file);
  }
  for (const a of FOGCATCHERS) {
    if (only && !only.has(a.id)) continue;
    const file = path.join(out, DIR, `${a.id}.glb`);
    res[a.id] = await buildNpc(a, { file, provenance: { recipe: RECIPE, sources: ['ubc-standard', 'mco-fantasy-standard', 'npc-generated'], licence: 'CC0-1.0' }, log, clipOf });
    if (res[a.id].ownOutfit) res[a.id].etc1s = await preencodeEtc1s(file, [`npc-${a.id}-outfit-base`]);
    res[a.id].ktx2 = await toKtx2(file, `${DIR}/${a.id}.glb`);
    // (wave 17) the twine's own design in the bind frame, for the Node checks (hands.test.mjs): its centre line, its radius,
    // the loose end's point count and each point's planned lift off the skin (where it rides over an earlier stretch, and
    // the loose end's raised tip). Data in the asset's extras only: nothing in the game reads it
    const tw = a.id === 'tavo' ? twineRecord() : null;
    if (tw) {
      const { json, bin } = readGlb(readFileSync(file));
      json.asset.extras.r5Npc.twine = tw;
      writeFileSync(file, writeGlb(json, bin));
    }
  }
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--out');
  const r = await build(i > 0 ? { out: path.resolve(process.argv[i + 1]) } : {});
  for (const [id, s] of Object.entries(r)) console.log(id, JSON.stringify({ ...s, face: undefined }));
}
