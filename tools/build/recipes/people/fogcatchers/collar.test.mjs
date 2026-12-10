// Elder Tavo's shirt collar on his neck (M4 w16 round 5): his shipped GLB posed in Node over the clips he plays
// (lib/tavo-pose.mjs), the leather band of his shirt's collar read against the posed skin of his neck. Node only.
//
// What it holds: at the front, where it shows under his beard, the band lies on his neck (at 48f5543a it stood a finger's
// width off it all round, the kit's flat 14 mm push for a superhero's neck); at the front and sides it never goes into the
// neck (filmed at a flat 5-8 mm it went in at the sides as his head turned); round the sides and back it stays close.
// Measured: 48f5543a front median 20.9 mm (fails); 08a6e8fd 12.1 (fails: 2-9 mm in the bind pose, but the band rode his
// collarbones while his neck leaned in the clips).
// The band: outfit vertices at his collar's top (1.4925-1.53 m in the recipe's frame, 1.535-1.5725 in the GLB's bind
// frame, 0.0425 higher), within 45 mm of the neck's skin and not 3 mm under it in the bind pose, not on the Head bone (his beard
// and moustache hang over the band's front and ride the head and jaw).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skinPatch } from './lib/skin-depth.mjs';
import { rig as rigOf, pose, CLIPS } from './lib/tavo-pose.mjs';
import { bindMatrix } from '../../npc/density.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const GLB = process.env.TAVO_GLB || path.join(REPO, 'public/models/people/fogcatchers/tavo.glb');
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);
const NECK = /^(neck_01|Head|spine_03|clavicle_[lr])$/;

test('his shirt\'s collar band lies on his neck at the front and close round it, never into it', async () => {
  const R = await rigOf(GLB, REPO);
  const D = R.draws.Outfit_L0, Sk = R.draws.Skin_L0;
  // the band's vertices and the neck's skin, chosen in the bind frame
  const Q = (name) => bindMatrix(R.doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === name));
  const QO = Q('Outfit_L0'), QS = Q('Skin_L0');
  const ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const bindPos = (d, i) => { const p = [0, 0, 0]; d.P.getElement(i, p); return ap(d === Sk ? QS : QO, p); };
  const domOf = (d, i) => { const j = [0, 0, 0, 0], w = [0, 0, 0, 0]; d.J.getElement(i, j); d.W.getElement(i, w); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; return d.names[j[b]]; };
  const neckSkin = new Set();
  for (let i = 0; i < Sk.P.getCount(); i++) { const p = bindPos(Sk, i); if (p[1] > 1.47 && p[1] < 1.64 && NECK.test(domOf(Sk, i))) neckSkin.add(i); }
  const skinBind = new Float32Array(Sk.P.getCount() * 3), skinN = new Float32Array(Sk.P.getCount() * 3);
  for (let i = 0; i < Sk.P.getCount(); i++) { skinBind.set(bindPos(Sk, i), i * 3); const n = [0, 0, 0]; Sk.N.getElement(i, n); const l = Math.hypot(...n) || 1; skinN.set(n.map((v) => v / l), i * 3); }
  const bindPatch = skinPatch(skinBind, skinN, Sk.idx, (i) => neckSkin.has(i));
  const band = [];
  let hidden = 0;
  for (let i = 0; i < D.P.getCount(); i++) {
    const p = bindPos(D, i);
    if (p[1] < 1.535 || p[1] > 1.5725 || domOf(D, i) === 'Head') continue;
    const s = bindPatch.signed(p[0], p[1], p[2], 0.045);
    if (!s) continue;
    // (a vertex already 3 mm or more under the neck's skin in the bind pose is a hidden inner edge of the clothes, not the
    //  band: 14 of them at 08a6e8fd, round the sides and back at 1.536 m, 1.6-28 mm in)
    if (s.d < -0.003) { hidden++; continue; }
    const az = Math.abs(Math.atan2(p[0], p[2] + 0.012)) * 180 / Math.PI;   // (round the neck's line, x 0, z -0.012)
    band.push({ i, az, sector: az < 25 ? 'front' : az < 120 ? 'side' : 'back' });
  }
  assert.ok(band.length >= 40, `his collar band is found (${band.length} vertices)`);
  const by = { front: [], side: [], back: [] };
  const inside = {};
  for (const c of CLIPS) for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const P = pose(R, c, f * R.clipOf('M', c).duration), S = P.Skin_L0, O = P.Outfit_L0;
    const patch = skinPatch(S.pos, S.nrm, S.idx, (i) => neckSkin.has(i));
    for (const b of band) {
      const s = patch.signed(O.pos[b.i * 3], O.pos[b.i * 3 + 1], O.pos[b.i * 3 + 2], 0.06);
      if (!s) continue;
      by[b.sector].push(s.d * 1000);
      const k = b.sector === 'back' ? 'back' : 'seen';
      if (s.d * 1000 < (inside[k]?.mm ?? 1e9)) inside[k] = { mm: +(s.d * 1000).toFixed(1), c, f, sector: b.sector };
    }
  }
  const q = (a, k) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1); };
  const rows = Object.fromEntries(Object.entries(by).filter(([, a]) => a.length).map(([k, a]) => [k, { median: q(a, 0.5), p10: q(a, 0.1), p90: q(a, 0.9), n: a.length }]));
  report('collar-off-neck', { band: band.length, hiddenInBind: hidden, ...rows, deepest: inside });
  // (a band on the neck: its inner face a few millimetres off the skin, the leather's thickness and a little air)
  assert.ok(rows.front.median <= 9, `at the front the band lies on his neck: median ${rows.front.median} mm off it (9 at most; 48f5543a's flat push stood it a finger's width off)`);
  // (round the back the band is under his sheepskin's collar and his wrap's tail, and the head tipping back in his clips
  //  brings the nape's skin over it: reported, not held here)
  assert.ok(inside.seen.mm >= -1, `at the front and sides the band never goes more than 1 mm into his neck (deepest ${inside.seen.mm} mm, ${inside.seen.c} ${inside.seen.f}, ${inside.seen.sector})`);
  for (const k of ['side', 'back']) if (rows[k]) assert.ok(rows[k].median <= 20, `round the ${k} the band stays close: median ${rows[k].median} mm off his neck (20 at most)`);
});
