/**
 * BUILD THE FAUNA (Milestone 3 wave 4, area H; FA1, FA2).
 *
 *   node tools/build/recipes/fauna/build.mjs [--only rabbit,goat]            -> public/models/fauna/<id>.glb
 *   node tools/build/recipes/fauna/build.mjs --only rabbit --preview <dir>   views to look at (no file under public/)
 */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeFauna } from './lib/rig.mjs';
import { preview } from './lib/preview.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const IDS = ['rabbit', 'giant-lizard', 'gull', 'shearwater', 'blind-crab', 'goat'];
const only = arg('--only')?.split(',') || IDS, dir = arg('--preview'), clip = arg('--clip');
for (const id of only) {
  const sp = await import(`./species/${id}.mjs`);
  const mesh = await sp.build(), s = { skel: sp.skel, clips: sp.clips, mesh };
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await preview(s, [{ yaw: 90, pitch: 6 }, { yaw: 40, pitch: 15 }, { yaw: 180, pitch: 10 }, { yaw: 120, pitch: 60 }].map((v) => ({ ...v, clip: clip || null, t: 0.3 })), path.join(dir, `${id}-views.png`));
    for (const c of sp.clips) if (!clip || clip === c.name) await preview(s, [0, 0.2, 0.4, 0.6, 0.8, 0.999].map((t) => ({ yaw: c.yaw ?? 90, pitch: c.pitch ?? 8, clip: c.name, t })), path.join(dir, `${id}-${c.name}.png`), { size: 300, span: sp.meta?.span });
    console.log(id, 'tris', mesh.tris, 'verts', mesh.v.length);
  } else {
    console.log(JSON.stringify(await writeFauna({ id, ...s, lod1: sp.meta?.lod1 ?? 700, file: path.join(ROOT, `public/models/fauna/${id}.glb`), recipe: `tools/build/recipes/fauna/species/${id}.mjs` })));
  }
}
