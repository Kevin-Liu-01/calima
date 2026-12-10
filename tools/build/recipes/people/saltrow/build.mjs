/**
 * CALIMA — recipe: Saltrow's people to Brea's level (people; M4 wave 18). One person so far: Guild Matron Ansel
 * (./lib/ansel.mjs), the archetype 'guild-matron' with her own face, hair and hand paint.
 *
 *   node tools/build/recipes/people/saltrow/build.mjs [--out <root>]     (R5_SRC: the staged UBC + MCO sources)
 *
 * OUTPUT public/models/npc/guild-matron.glb: the same file, place and shape as the NPC cast's build made it (every person
 * a New Game meets in Saltrow is fetched from models/npc/ at boot, and the first load counts it there), built from her own
 * spec. Her outfit's base pre-encoded to ETC1S as the cast's are; every other texture to KTX2 (UASTC) by the build's own
 * texture step (tools/build/pipeline/ktx2.mjs convertGlb), as the shipped file had them.
 * The NPC cast's build (tools/build/recipes/npc/build.mjs) builds her from this same spec, so either build makes her.
 * Deterministic: no clocks, no Math.random.
 */
import path from 'node:path';
import os from 'node:os';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { ROOT } from '../../lib/human/face.mjs';
import { buildNpc } from '../../npc/lib/human.mjs';
import { readClipPack } from '../../npc/lib/clips.mjs';
import { preencodeEtc1s } from '../../armor/lib/output.mjs';
import { convertGlb, ktxBin } from '../../../pipeline/ktx2.mjs';
import { ANSEL } from './lib/ansel.mjs';

export const LANE = 'people';
const DIR = 'public/models/npc';
export const SALTROW = [ANSEL];
export const OUTPUTS = SALTROW.map((a) => `${DIR}/${a.id}.glb`);
const RECIPE = 'tools/build/recipes/people/saltrow/build.mjs';

async function toKtx2(file, label) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'calima-saltrow-ktx2-'));
  try {
    const r = await convertGlb(readFileSync(file), { bin: ktxBin(), tmp, label });
    if (r.changed) writeFileSync(file, r.glb);
    return r.rows.map((q) => ({ image: q.image, mode: q.mode, gpuMb: q.gpuAfter ? +(q.gpuAfter / 1e6).toFixed(2) : undefined }));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export async function build({ out = ROOT } = {}) {
  const log = (m) => { if (process.env.R5_NPC_LOG) console.error(m); };
  const pack = path.join(out, 'public/models/npc/npc-clips.glb');
  const clipOf = await readClipPack(existsSync(pack) ? pack : path.join(ROOT, 'public/models/npc/npc-clips.glb'));
  const res = {};
  for (const a of SALTROW) {
    const file = path.join(out, DIR, `${a.id}.glb`);
    res[a.id] = await buildNpc(a, { file, provenance: { recipe: RECIPE, sources: ['ubc-standard', 'mco-fantasy-standard', 'npc-generated'], licence: 'CC0-1.0' }, log, clipOf });
    if (res[a.id].ownOutfit) res[a.id].etc1s = await preencodeEtc1s(file, [`npc-${a.id}-outfit-base`]);
    res[a.id].ktx2 = await toKtx2(file, `${DIR}/${a.id}.glb`);
  }
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--out');
  const r = await build(i > 0 ? { out: path.resolve(process.argv[i + 1]) } : {});
  for (const [id, s] of Object.entries(r)) console.log(id, JSON.stringify({ ...s, face: undefined }));
}
