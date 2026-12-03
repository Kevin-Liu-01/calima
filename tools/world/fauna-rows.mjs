/**
 * THE FAUNA'S ROWS (area H, M3.9; M3 briefs §11 FA1-FA5).
 *
 *   node tools/world/fauna-rows.mjs                           the Node half: the files, the homes, the mover's law, the lenses
 *   node tools/world/fauna-rows.mjs --page --port 5287 [--label x]   the page half, one short Chrome session: the live
 *                                                             mover stepped over one game hour at each region against
 *                                                             the game's own collision, the hit and the loot, the cost
 *
 * The page half judges each leg with its own casts (the world's collision, a small capsule over the ground), not with
 * the mover's answer; the Node half runs the same mover over a made-up field of blocks it has to walk and fly round.
 */
import { readFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { SPECIES, speciesById } from '../../src/world/fauna/species.js';
import { spawnsFor, inRing, inLens, lensesFor, sweptOf, RINGS } from '../../src/world/fauna/spawns.js';
import { FAUNA_FILES, faunaFile } from '../../src/world/fauna/files.js';
import { Mover } from '../../src/world/fauna/mover.js';
import { ITEMS } from '../../src/items/items.js';
import { heightAt } from '../../src/world/island/recipe.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** A game hour is 75 s of play (the 1800 s day); the Node law runs 48 of them. */
export const GAME_HOUR_S = 75;

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** The mover over a made-up field: discs (rocks, trees) and a flat ground; returns the legs that cross one. */
export function moverLaw({ seconds = GAME_HOUR_S * 48, seed = 7 } = {}) {
  const R = seeded(seed), discs = [], half = 60;
  for (let i = 0; i < 160; i++) discs.push({ x: (R() - 0.5) * 2 * half, z: (R() - 0.5) * 2 * half, r: 0.4 + R() * 2.2, h: 1 + R() * 14 });
  const ringAt = { x: 20, z: 20, r: 12 };
  const seg = (ax, az, bx, bz, d) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((d.x - ax) * dx + (d.z - az) * dz) / L)); return Math.hypot(ax + dx * t - d.x, az + dz * t - d.z); };
  const deps = {
    rand: R, sea: 0, height: (x, z) => 4 + Math.sin(x * 0.07) * 1.2 + Math.cos(z * 0.05), depth: () => 0,
    open: (x, z) => Math.abs(x) < half && Math.abs(z) < half && !discs.some((d) => Math.hypot(x - d.x, z - d.z) < d.r + 0.6),
    ring: (x, z) => Math.hypot(x - ringAt.x, z - ringAt.z) < ringAt.r,
    clear: (ax, ay, az, bx, by, bz) => !discs.some((d) => Math.min(ay, by) < deps.height(d.x, d.z) + d.h && seg(ax, az, bx, bz, d) < d.r),
  };
  const M = new Mover(deps), clipInfo = (sp) => Object.fromEntries(sp.clips.map((c) => [c, { s: 1, loop: c !== 'death' }]));
  let crossed = 0, legs = 0, inring = 0, badClip = 0, frames = 0, flown = 0;
  M.onLeg = (a, ax, ay, az, bx, by, bz) => { legs++; if (!deps.clear(ax, ay + 0.25, az, bx, by + 0.25, bz)) crossed++; };
  let n = 0;
  for (const id of ['rabbit', 'giant-lizard', 'gull', 'shearwater']) for (let k = 0; k < 8; k++) { const sp = { ...speciesById(id), clipInfo: clipInfo(speciesById(id)) }; const a = M.stand({ id: `${id}${k}`, species: id, x: (R() - 0.5) * 80, z: (R() - 0.5) * 80 }, sp); if (a) n++; }
  const dt = 1 / 30, her = { x: 0, z: 0 };
  for (let t = 0; t < seconds; t += dt) {
    her.x = Math.sin(t * 0.05) * 40; her.z = Math.cos(t * 0.031) * 40;
    M.step(dt, her); frames++;
    for (const a of M.list) { if (a.ground && deps.ring(a.x, a.z)) inring++; if (!a.sp.clips.includes(a.clip) || !Number.isFinite(a.ct + a.x + a.y + a.z + a.heading)) badClip++; if (!a.ground) flown++; }
  }
  return { animals: n, legs, crossed, inring, badClip, frames, flown, stats: M.stats };
}

async function files() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const out = {};
  for (const sp of SPECIES) {
    const f = path.join(REPO, 'public', faunaFile(sp.id));
    if (!existsSync(f)) { out[sp.id] = null; continue; }
    const doc = await io.readBinary(new Uint8Array(readFileSync(f))), R = doc.getRoot();
    const mesh = Object.fromEntries(R.listMeshes().map((m) => [m.getName().replace(`${sp.id}-`, ''), m.listPrimitives()[0]]));
    const bones = R.listSkins()[0].listJoints().length, verts = mesh.lod0.getAttribute('POSITION').getCount();
    const clips = R.listAnimations().map((a) => ({ name: a.getName(), channels: a.listChannels().length, s: Math.max(...a.listSamplers().map((s) => Math.max(...s.getInput().getArray()))) }));
    const rows = clips.reduce((n, c) => n + Math.max(2, Math.round(c.s * 24)) + 1, 0);
    out[sp.id] = { bytes: statSync(f).size, tris: mesh.lod0.getIndices().getCount() / 3, lod1: mesh.lod1.getIndices().getCount() / 3, verts, bones, textures: R.listTextures().length, clips, residentBytes: rows * bones * 48 + verts * 48 + (mesh.lod0.getIndices().getCount() + mesh.lod1.getIndices().getCount()) * 2 };
  }
  return out;
}

export async function runNode() {
  const rows = [], add = (id, what, pass, value, bar) => rows.push({ id, what, pass: !!pass, value, bar });
  const F = await files(), five = SPECIES.filter((s) => !s.slateOnly);
  add('FA1', 'five species, each with its file', five.length === 5 && five.every((s) => F[s.id]), five.map((s) => s.id).join(', '), '5');
  for (const s of SPECIES) add(s.slateOnly ? 'FA2' : 'FA1', `${s.id}: triangles`, F[s.id] && F[s.id].tris <= s.triCap && s.triCap <= 8000, F[s.id]?.tris, '<= 8000');
  for (const s of SPECIES) { const have = new Set((F[s.id]?.clips || []).filter((c) => c.channels > 0).map((c) => c.name)), need = s.moves === 'fly' ? ['fly', 'idle'] : ['walk', 'idle']; add(s.slateOnly ? 'FA2' : 'FA1', `${s.id}: clips that move bones`, [...need, ...s.clips].every((c) => have.has(c)), [...have].join(' '), s.clips.join(' ')); }
  const BIBLE = { rabbit: ['holds', 'caldera'], 'giant-lizard': ['malpais', 'holds'], gull: ['pans'], shearwater: ['flank', 'pans'], 'blind-crab': ['holds'], goat: ['cloudline', 'flank', 'caldera'] };
  add('FA1', 'regions are BIBLE §3.5\'s', SPECIES.every((s) => [...s.regions].sort().join() === [...BIBLE[s.id]].sort().join()), 'all', 'all');
  const homes = {}; for (const r of ['pans', 'holds', 'malpais']) for (const q of spawnsFor(r)) homes[`${r}/${q.species}`] = (homes[`${r}/${q.species}`] || 0) + 1;
  add('FA1', 'every built region\'s species has homes', ['pans/gull', 'pans/shearwater', 'holds/rabbit', 'holds/giant-lizard', 'holds/blind-crab', 'malpais/giant-lizard'].every((k) => homes[k] > 0), JSON.stringify(homes), '> 0 each');
  add('FA1', 'loot ids are in the item list', SPECIES.every((s) => s.drops.every((d) => ITEMS[d.id] && s.loot.includes(d.id))) && new Set(SPECIES.flatMap((s) => [...s.loot])).size === 5, [...new Set(SPECIES.flatMap((s) => [...s.loot]))].join(' '), 'hide horn meat scale feather');
  add('FA1', 'the crab is ambient: no loot, never hit', speciesById('blind-crab').moves === 'ambient' && !speciesById('blind-crab').drops.length && !speciesById('blind-crab').hit, 'ambient', 'ambient');
  add('FA2', 'the goat has no home yet', !['pans', 'holds', 'malpais', 'cloudline', 'flank', 'caldera'].some((r) => spawnsFor(r).some((q) => q.species === 'goat')), '0', '0');
  const law = moverLaw();
  add('FA3', `mover's law, ${law.animals} animals, 48 game hours: legs across something solid`, law.animals >= 20 && law.legs > 1000 && law.crossed === 0, `${law.crossed} of ${law.legs}`, '0');
  add('FA3', 'animals on the ground inside a ring (frames)', law.inring === 0, law.inring, '0');
  add('FA3', 'frames with no clip or a broken pose', law.badClip === 0, `${law.badClip} of ${law.frames * law.animals}`, '0');
  let ringed = 0; for (const r of ['pans', 'holds', 'malpais']) for (const q of spawnsFor(r)) if (inRing(q.x, q.z)) ringed++;
  add('FA3', 'homes inside a dwelling ring', ringed === 0, ringed, '0');
  let seen = [], tests = 0;
  for (const r of ['pans', 'holds', 'malpais']) for (const q of spawnsFor(r)) { const sp = speciesById(q.species); if (sp.moves === 'ambient') continue; const s = sweptOf(sp, q.x, q.z, heightAt(q.x, q.z)); for (const l of lensesFor(sp)) { tests++; if (inLens(l, s.x, s.y, s.z, s.r, sp.drawM)) seen.push(`${q.id} in ${l.id}`); } }
  for (const q of spawnsFor('holds').filter((s) => s.species === 'blind-crab')) for (const l of lensesFor(speciesById('blind-crab'))) { tests++; if (inLens(l, q.x, heightAt(q.x, q.z), q.z, 0.3, 30)) seen.push(q.id); }
  add('FA4', 'swept volumes in an accepted lens at its hour', seen.length === 0, `${seen.length} of ${tests} pairs${seen.length ? ': ' + seen.slice(0, 4).join(', ') : ''}`, '0');
  add('FA4', 'fauna stands on its own under ?shot (a film)', /this\.auto = !ctx\.params\?\.has\?\.\('shot'\)/.test(readFileSync(path.join(REPO, 'src/world/fauna/live.js'), 'utf8')), 'no', 'no');
  const shipped = FAUNA_FILES.reduce((n, f) => n + statSync(path.join(REPO, 'public', f)).size, 0) / 1e6, resident = SPECIES.filter((s) => !s.slateOnly).reduce((n, s) => n + (F[s.id]?.residentBytes || 0), 0) / 1048576;
  add('FA5', 'shipped', shipped <= 4, `${shipped.toFixed(3)} MB`, '<= 4 MB');
  add('FA5', 'resident, all five at once', resident <= 3, `${resident.toFixed(2)} MB`, '<= 3 MB');
  // an animal's shadow falls nearer than the sun's bias reaches (0.00022 of 2000 m): its caster is moved by that bias, and never by more
  const src = (f) => readFileSync(path.join(REPO, f), 'utf8'), num = (f, re) => Number(re.exec(src(f))?.[1] ?? NaN);
  const bias = num('src/world/environment.js', /shadowBias: -([\d.]+)/), moved = num('src/world/fauna/draw.js', /CAST_BIAS = ([\d.]+) \* 2/), left = (bias - moved) * 2000;
  add('shadow', 'what is left of the sun\'s bias for an animal\'s shadow, m', left >= 0 && left <= 0.05, left.toFixed(3), '0 to 0.05');
  add('FA5', 'textures shipped', Object.values(F).every((f) => f?.textures === 0), '0', '0');
  return { rows, files: F, homes, law, rings: RINGS };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--page')) { const m = await import('./fauna-page.mjs'); await m.main(); } else {
    const rec = await runNode();
    for (const r of rec.rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.what}: ${r.value} (bar ${r.bar})`);
    console.log(`${rec.rows.filter((r) => r.pass).length} of ${rec.rows.length}`);
    const i = process.argv.indexOf('--json'); if (i > 0) { mkdirSync(path.dirname(process.argv[i + 1]), { recursive: true }); writeFileSync(process.argv[i + 1], JSON.stringify(rec, null, 1)); }
    process.exit(rec.rows.every((r) => r.pass) ? 0 : 1);
  }
}
