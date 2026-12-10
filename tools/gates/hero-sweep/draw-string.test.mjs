// (M4 w19, hero-anim) The bowSTRING at the draw stays out of her wrap and her face (the owner's bar: the draw hand at the
// cheek OUTSIDE the wrap, and the string must not pass into the wrap or her face either). Filmed at a5aa95e1 and
// 0f8a7252 (hDrawAnchor3q, full draw): the string ran up into the top of her wrap. draw-string.mjs builds the game's
// Sabina Bow, holds it as combat does and reads the string's centre line off the bow's own vertex program, against her
// head skin, her hair wrap's head part and (Veil) the hood, on the Starter and the Veil at three aim pitches.
// Bars:
//   (a) the held full draw: the string never crosses her skin or her wrap, and stays >= 5 mm off both.
//   (b) the whole draw: the string never crosses her face skin, nor the wrap's tails (the aim's roll must not trade
//       the wrap for the tails at a down aim).
// Fails at 0f8a7252 (the bow at its own 0.22 rad cant): the held string 1.8-1.9 mm into the wrap on every pitch,
// 10 crossings; through her cheek skin at draw 0.85.
// Not met yet, tracked as todo with its numbers: (c) on the way in (draw 0.85-0.875, two steps) the string grazes the
// wrap's side by up to 1.5 mm; (d) the Veil's hood stands 12-13 cm out from her head and the string passes through
// its side.
// Browser-free: node --test tools/gates/hero-sweep/draw-string.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROBE = fileURLToPath(new URL('./draw-string.mjs', import.meta.url));
const run = (a) => {
  const r = spawnSync(process.execPath, [PROBE, ...a], { encoding: 'utf8', timeout: 300000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@RESULT '));
  assert.ok(line, `draw-string.mjs ${a.join(' ')} printed no result: ${(r.stderr || '').slice(-400)}`);
  return JSON.parse(line.slice(9));
};
const runs = [];
for (const rung of [1, 4]) for (const pitch of [-0.55, 0, 0.75]) runs.push({ rung, pitch, r: null });
const get = (x) => (x.r ??= run(['--rung', String(x.rung), '--pitch', String(x.pitch)]));
const part = (r, re) => Object.keys(r.worst).find((k) => re.test(k));
const mm = (m) => `${(m * 1000).toFixed(1)} mm`;

test('the held full draw: the string stays out of her skin and her wrap by 5 mm, Starter and Veil, three pitches', { timeout: 1800000 }, () => {
  const bad = [], seen = [];
  for (const x of runs) {
    const r = get(x);
    for (const k of [part(r, /^skin$/), part(r, /^wrap$/)]) {
      const held = r.held[k].clear;
      seen.push(`rung ${x.rung} pitch ${x.pitch} ${k}: held ${mm(held)}`);
      if (!(held >= 0.005)) bad.push(`rung ${x.rung} pitch ${x.pitch}: the held string ${held < 0 ? `${mm(-held)} into` : `${mm(held)} off`} her ${k} (bar 5 mm off)`);
      if (r.held[k].cross) bad.push(`rung ${x.rung} pitch ${x.pitch}: the held string crosses her ${k} (${r.held[k].cross} crossings over the hold)`);
    }
  }
  assert.deepEqual(bad, [], seen.join('; '));
});

test('the whole draw: the string never crosses her face skin or the wrap tails', { timeout: 1800000 }, () => {
  const bad = [];
  for (const x of runs) {
    const r = get(x);
    for (const k of [part(r, /^skin$/), part(r, /^tail$/)]) {
      const w = r.worst[k];
      if (w.crossSteps) bad.push(`rung ${x.rung} pitch ${x.pitch}: the string crosses her ${k} on ${w.crossSteps} steps (draw ${w.crossAt?.drawS}; nearest ${mm(w.clear)})`);
    }
  }
  assert.deepEqual(bad, []);
});

test('(c) on the way in the string stays out of the wrap too', { todo: 'draw 0.85-0.875: the string grazes the wrap side by up to 1.5 mm for two steps (cantAim 0.5)', timeout: 1800000 }, () => {
  const bad = [];
  for (const x of runs) { const r = get(x), k = part(r, /^wrap$/), w = r.worst[k]; if (w.crossSteps || w.clear < 0) bad.push(`rung ${x.rung} pitch ${x.pitch}: ${w.crossSteps} steps cross, nearest ${mm(w.clear)} at draw ${w.clearAt?.drawS}`); }
  assert.deepEqual(bad, []);
});

test('(d) the Veil: the string stays out of her hood', { todo: 'the hood stands 12-13 cm out from her head; the string passes through its side', timeout: 1800000 }, () => {
  const bad = [];
  for (const x of runs.filter((q) => q.rung === 4)) { const r = get(x), k = part(r, /Outfit_pan_4/), w = r.worst[k]; if (w && (w.crossSteps || w.clear < 0)) bad.push(`pitch ${x.pitch}: ${w.crossSteps} steps cross, nearest ${mm(w.clear)}`); }
  assert.deepEqual(bad, []);
});
