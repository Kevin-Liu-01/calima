// (M4 w18, grab lane) The bow's draw hand at her cheek, OUTSIDE her skin and her wrap (the owner's bar: "bow draw hand
// at the cheek OUTSIDE the hair/wrap"). The rung row's draw clip (rung4/row.mjs) read the hand 6.4 mm into her own face
// skin at rung 1 at 90887dfa (drawFaceSkin -0.0064; the hand's proxy, 0.035 m round the wrist -> middle knuckle line and
// 0.038 m round the forearm, the row's own). draw-face.mjs runs the same draw (40 steps of draw, 40 held, the page's aim
// point) on the Starter and on the Veil at three pitches and reads the proxy's clearance of her face skin and of the
// head pieces over it (the Starter's wrap; the Veil's hood). Bar: >= 0 on every step, both; the knuckle stays on the jaw.
// Fails at 90887dfa (rung 1 level -0.0051, the Veil's hood -0.0031).
// Browser-free: node --test tools/gates/hero-sweep/draw-face.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROBE = fileURLToPath(new URL('./draw-face.mjs', import.meta.url));
const run = (a) => {
  const r = spawnSync(process.execPath, [PROBE, ...a], { encoding: 'utf8', timeout: 300000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@RESULT '));
  assert.ok(line, `draw-face.mjs ${a.join(' ')} printed no result: ${(r.stderr || '').slice(-400)}`);
  return JSON.parse(line.slice(9));
};

test('the bow draw hand stays outside her face skin and her wrap or hood, Starter and Veil, three pitches', { timeout: 900000 }, () => {
  const bad = [], seen = [];
  for (const rung of [1, 4]) for (const pitch of [-0.55, 0, 0.75]) {
    const r = run(['--rung', String(rung), '--pitch', String(pitch)]);
    seen.push(`rung ${rung} pitch ${pitch}: skin ${r.faceSkin} wrap ${r.wrap}`);
    if (!(r.faceSkin >= 0)) bad.push(`rung ${rung} pitch ${pitch}: the draw hand ${(-r.faceSkin * 1000).toFixed(1)} mm into her face skin (${r.faceAt?.part}, draw ${r.faceAt?.drawS})`);
    if (r.wrap != null && !(r.wrap >= 0)) bad.push(`rung ${rung} pitch ${pitch}: the draw hand ${(-r.wrap * 1000).toFixed(1)} mm into the ${rung === 1 ? 'wrap' : 'hood'} (${r.wrapAt?.part}, draw ${r.wrapAt?.drawS})`);
  }
  assert.deepEqual(bad, [], seen.join('; '));
});
