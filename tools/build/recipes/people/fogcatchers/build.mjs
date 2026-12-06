/**
 * CALIMA — recipe: the Fogcatchers (people; M4 wave 2, area C). Wave 2 builds one person, Elder Tavo, alone (one finished
 * example before the cast). Built on the people's shared kit (tools/build/recipes/npc/lib/human.mjs), with his own outfit and
 * sheet (./lib/tavo.mjs).
 *
 *   node tools/build/recipes/people/fogcatchers/build.mjs [--out <root>]     (R5_SRC: the staged UBC + MCO sources)
 *
 * OUTPUT public/models/people/fogcatchers/tavo.glb: one skeleton, three tiers and a shadow proxy (as every person), his skin
 * sheet and his outfit sheet (1024² base, 512² normal + ORM; the base pre-encoded to ETC1S as the people's own sheets are).
 * Deterministic: no clocks, no Math.random.
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT } from '../../lib/human/face.mjs';
import { buildNpc } from '../../npc/lib/human.mjs';
import { readClipPack } from '../../npc/lib/clips.mjs';
import { preencodeEtc1s } from '../../armor/lib/output.mjs';
import { TAVO } from './lib/tavo.mjs';

export const LANE = 'people';
const DIR = 'public/models/people/fogcatchers';
export const FOGCATCHERS = [TAVO];
export const OUTPUTS = FOGCATCHERS.map((a) => `${DIR}/${a.id}.glb`);
const RECIPE = 'tools/build/recipes/people/fogcatchers/build.mjs';

export async function build({ out = ROOT } = {}) {
  const only = process.env.R5_NPC_ONLY ? new Set(process.env.R5_NPC_ONLY.split(',')) : null;
  const log = (m) => { if (process.env.R5_NPC_LOG) console.error(m); };
  const pack = path.join(out, 'public/models/npc/npc-clips.glb');
  const clipOf = await readClipPack(existsSync(pack) ? pack : path.join(ROOT, 'public/models/npc/npc-clips.glb'));
  const res = {};
  for (const a of FOGCATCHERS) {
    if (only && !only.has(a.id)) continue;
    const file = path.join(out, DIR, `${a.id}.glb`);
    res[a.id] = await buildNpc(a, { file, provenance: { recipe: RECIPE, sources: ['ubc-standard', 'mco-fantasy-standard', 'npc-generated'], licence: 'CC0-1.0' }, log, clipOf });
    if (res[a.id].ownOutfit) res[a.id].etc1s = await preencodeEtc1s(file, [`npc-${a.id}-outfit-base`]);
  }
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--out');
  const r = await build(i > 0 ? { out: path.resolve(process.argv[i + 1]) } : {});
  for (const [id, s] of Object.entries(r)) console.log(id, JSON.stringify({ ...s, face: undefined }));
}
