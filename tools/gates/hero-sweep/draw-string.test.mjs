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
//   (c) on the way in too, the string never crosses her wrap and stays off it (>= 1 mm, every step).
//   (d) the Veil at the level and up aims: the string never crosses her hood over the whole draw, and the held string
//       stays >= 5 mm off it.
// (c) failed at c08418f6: draw 0.85-0.875, two steps, the string 1.3-1.5 mm into the wrap's side over her ear, every
// pitch (now `cRig.rollIn`). (d) failed at c08418f6: the hood stands 12-13 cm out from her head and the string from the
// jaw corner went up through its side, 1.5-1.8 mm in, 80 crossings over the hold, every pitch (now `cRig.cantHood`).
//   (d2) the Veil at the down aims (0.35, 0.5, 0.75, 1.02): the same as (d), and the string never crosses her skin, her wrap or
// its tails. Failed at 031e7bc1 (a todo there): at 0.5-1.02 the held string 0.8-1.5 mm into the hood's side, 80 crossings
// over the hold, 45-48 steps; at 0.35 held 3.2 mm off it. No single cant cleared both the hood and the tails (at 0.72-1.1
// the lower string crossed the wrap's tails behind her left shoulder); now `cRig.hoodDown`.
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

test('(c) on the way in the string stays out of the wrap too', { timeout: 1800000 }, () => {
  const bad = [];
  for (const x of runs) { const r = get(x), k = part(r, /^wrap$/), w = r.worst[k]; if (w.crossSteps || !(w.clear >= 0.001)) bad.push(`rung ${x.rung} pitch ${x.pitch}: ${w.crossSteps} steps cross, nearest ${mm(w.clear)} at draw ${w.clearAt?.drawS} (bar 1 mm off)`); }
  assert.deepEqual(bad, []);
});

const hoodBad = (list) => {
  const bad = [];
  for (const x of list) {
    const r = get(x), k = part(r, /Outfit_pan_4/), w = k && r.worst[k];
    if (!w) { bad.push(`pitch ${x.pitch}: no hood read`); continue; }
    if (w.crossSteps) bad.push(`pitch ${x.pitch}: ${w.crossSteps} steps cross, nearest ${mm(w.clear)}`);
    if (!(r.held[k].clear >= 0.005)) bad.push(`pitch ${x.pitch}: the held string ${mm(r.held[k].clear)} off her hood (bar 5 mm)`);
  }
  return bad;
};

test('(d) the Veil, level and up aims: the string stays out of her hood', { timeout: 1800000 }, () => {
  assert.deepEqual(hoodBad(runs.filter((q) => q.rung === 4 && q.pitch <= 0)), []);
});

// (d2) the down aims: the test's own 0.75 and the steps either side of it (0.35, 0.5, the 1.02 floor of the down aims)
const downs = [0.35, 0.5, 0.75, 1.02].map((pitch) => (pitch === 0.75 ? runs.find((q) => q.rung === 4 && q.pitch === 0.75) : { rung: 4, pitch, r: null }));
test('(d2) the Veil, the down aims: the string stays out of her hood, and out of her skin, her wrap and its tails', { timeout: 1800000 }, () => {
  const bad = hoodBad(downs);
  for (const x of downs) {
    const r = get(x);
    for (const k of [part(r, /^skin$/), part(r, /^wrap$/), part(r, /^tail$/)]) if (r.worst[k].crossSteps) bad.push(`pitch ${x.pitch}: the string crosses her ${k} on ${r.worst[k].crossSteps} steps (nearest ${mm(r.worst[k].clear)})`);
  }
  assert.deepEqual(bad, []);
});
