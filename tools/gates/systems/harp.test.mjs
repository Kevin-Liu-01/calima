// "The Harp" in Node (Milestone 4, area F; M4-BRIEFS §9 HR2, HR6): the plan (src/game/quest/harp-plan.js) walked through the
// quest spine with its own writing (src/game/text/quests/the-harp.json), the stand-in bar's law on the winches seam's own
// turn(), the field note's five ticks, the save round trip of the winches, and Mistfold's Brazier on the blockout's spot.
// Browser-free: node --test tools/gates/systems/harp.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  HARP_ID, HARP_STAGES, HARP_REWARD, WINCH_IDS, givenNow, tickLine, crankStep, pitchWord, overshot, setPitch, winchOfStage, CRANK,
} from '../../../src/game/quest/harp-plan.js';
import { WINCHES, TUNE_CENTS, TUNE_HOLD_S, turn, winchNow, resetWinches } from '../../../src/world/sites/fogharp-layout.js';
import { QuestSpine } from '../../../src/game/quest/spine.js';
import { makeStrings } from '../../../src/game/strings.js';
import { BRAZIERS, MISTFOLD_BRAZIER } from '../../../src/game/brazier/rules.js';
import { BRAZIER } from '../../../src/world/blockout/places.js';
import { BEATS, HARP_ID as RUNNER_HARP_ID } from './hour-three.mjs';

const TEXT = fileURLToPath(new URL('../../../src/game/text/', import.meta.url));
const load = (rel) => JSON.parse(readFileSync(TEXT + rel, 'utf8'));
const index = load('index.json');
const harp = load('quests/the-harp.json');

function makeSpine(log = []) {
  const S = makeStrings({ index, quest: harp, tutorial: load(index.files.tutorial), sighting: load(index.files.sighting), barks: load(index.files.barks), systems: load('ui/systems.json'), extraCards: [], extraSighting: [] });
  const hooks = {
    scene: (id) => log.push(['scene', id]), turn: (on) => log.push(['turn', on]), reward: (r, words) => log.push(['reward', r, words]),
    checkpoint: (why) => log.push(['checkpoint', why]),
  };
  return new QuestSpine({ strings: S, hooks, id: HARP_ID, stages: HARP_STAGES, reward: HARP_REWARD, triangles: {}, closingCard: null });
}

test('the stages are hour three\'s beats of "The Harp", in the run\'s order, and the writing has every one', () => {
  assert.equal(HARP_ID, RUNNER_HARP_ID);
  assert.deepEqual(HARP_STAGES.map((s) => s.id), BEATS.filter((b) => b.quest === HARP_ID).map((b) => b.id));
  assert.deepEqual(harp.stages.map((s) => s.id), HARP_STAGES.map((s) => s.id));
  assert.deepEqual(WINCH_IDS, ['winch-1', 'winch-2', 'winch-3', 'winch-4', 'winch-5']);
  for (const s of HARP_STAGES) if (s.scene) assert.ok(harp.scenes.find((x) => x.id === s.scene), `${s.id}: scene ${s.scene}`);
  for (const s of HARP_STAGES) for (const on of Object.values(s.turns || {})) assert.ok(harp.breaAlone.cards.find((c) => c.on === on), `${s.id}: turn ${on}`);
  // the reward is Mistfold's growth and the baskets, nothing else (HR2); no rung (HR9)
  assert.deepEqual(HARP_REWARD.items, []);
  assert.deepEqual(Object.keys(HARP_REWARD).sort(), ['baskets', 'growth', 'items']);
});

test('HR2: stages advance only on their own events, in order; a winch tuned out of turn or another event does nothing', () => {
  const log = [];
  const q = makeSpine(log).start();
  assert.equal(q.current().id, 'tavo-harp');
  q.notify('winch:tuned', { id: 'winch-1' });
  q.notify('harp:water', {});
  assert.equal(q.current().id, 'tavo-harp', 'nothing but Tavo\'s scene moves the first stage');
  assert.equal(q.talk('nesra'), null);
  assert.equal(q.talk('tavo'), 'harp');
  q.notify('scene-done', { scene: 'harp', exit: true });
  assert.equal(q.current().id, 'nesra');
  assert.equal(q.talk('nesra'), 'nesra');
  q.notify('scene-done', { scene: 'nesra', exit: true });
  assert.equal(q.current().id, 'winch-1');
  q.notify('winch:tuned', { id: 'winch-3' });
  assert.equal(q.current().id, 'winch-1', 'winch 3 tuned first does not count for winch 1');
  for (const id of WINCH_IDS) { q.notify('winch:tuned', { id }); }
  assert.equal(q.current().id, 'water-returns');
  // the Sonde in the fog runs beside winch 2 and never blocks: here it never came, so it is skipped
  assert.equal(q.report().stages['sonde-fog'], 'skipped');
  q.notify('harp:water', { cables: 5 });
  assert.equal(q.current().id, 'mistfold-grows');
  assert.equal(q.talk('tavo'), 'harp-done');
  q.notify('scene-done', { scene: 'harp-done', exit: true });
  assert.equal(q.done, true);
  const rw = log.filter((l) => l[0] === 'reward');
  assert.equal(rw.length, 1);
  assert.deepEqual(rw[0][1], HARP_REWARD);
  assert.deepEqual(rw[0][2], harp.closing.reward);
  assert.deepEqual(q.report().reached, ['tavo-harp', 'nesra', 'winch-1', 'winch-2', 'winch-3', 'winch-4', 'winch-5', 'water-returns', 'mistfold-grows']);
  // Brea's turn for each winch, once
  for (let i = 1; i <= 5; i++) assert.equal(log.filter((l) => l[0] === 'turn' && l[1] === `tuned-${i}`).length, 1);
});

test('the Sonde in the fog, when it comes while winch 2 waits, is a stage reached (its beat reads it)', () => {
  const q = makeSpine().start();
  q.talk('tavo'); q.notify('scene-done', { scene: 'harp' });
  q.talk('nesra'); q.notify('scene-done', { scene: 'nesra' });
  q.notify('winch:tuned', { id: 'winch-1' });
  assert.equal(q.current().id, 'winch-2');
  q.notify('sonde-fog', { outcome: 'unseen' });
  assert.equal(q.current().id, 'winch-2');
  assert.ok(q.report().reached.includes('sonde-fog'));
  q.notify('winch:tuned', { id: 'winch-2' });
  assert.equal(q.current().id, 'winch-3');
});

test('HR2: given by Tavo only with the Fog-Netters present (or the grey blockout\'s stand-in, which says so)', () => {
  assert.equal(givenNow({ netters: 0 }), false);
  assert.equal(givenNow({}), false);
  assert.equal(givenNow({ netters: 2 }), true);
  assert.equal(givenNow({ netters: 0, standIn: true }), true);
});

test('the field note\'s five ticks: one per winch, west to east, lit when tuned; every winch note carries them', () => {
  assert.equal(tickLine([], harp.ticks), '[ ][ ][ ][ ][ ]');
  assert.equal(tickLine(['winch-1', 'winch-3'], harp.ticks), '[x][ ][x][ ][ ]');
  assert.equal(tickLine(new Set(WINCH_IDS), harp.ticks), '[x][x][x][x][x]');
  for (const s of harp.stages) if (winchOfStage(s.id)) assert.match(s.note, /\{ticks\}/, s.id);
  // a note with its ticks fits the field note (W1's line bar), and (fix round: F89 at 8e3b2d91 wrapped the dots onto a
  // second line, where they read as stray specks; at 0a51eeb1 38 characters still wrapped the last box) one line of the
  // note's box: 34 characters, HTML's one space for the two
  for (const s of harp.stages) assert.ok(s.note.replace('{ticks}', '[x][x][x][x][x]').length <= index.rules.lineMax, s.id);
  for (const s of harp.stages) if (/\{ticks\}/.test(s.note)) assert.ok(s.note.replace('{ticks}', '[x][x][x][x][x]').replace(/ +/g, ' ').length <= 34, s.id);
});

/** A player at the stand-in bar: E held until the prompt reads 'true', then let go and wait. Returns the seconds taken. */
function tuneByEye(id, { dt = 1 / 60, lateFrames = 0, maxS = 30 } = {}) {
  const w = WINCHES.find((x) => x.id === id), bar = { dir: 0, notchT: 0 };
  let t = 0, held = true, late = 0, overshoots = 0;
  while (t < maxS) {
    const now = winchNow(id);
    if (now.tuned) return { t, overshoots, pitch: now.pitch };
    if (held && pitchWord(now.pitch, w.target) === 'true') { if (late++ >= lateFrames) held = false; }
    if (!held && pitchWord(now.pitch, w.target) !== 'true') { held = true; late = 0; }
    const s = crankStep(bar, held, now.pitch, w.target, dt);
    const r = turn(id, s.dir, s.dt);
    if (overshot(bar.dir, r.pitch, w.target)) overshoots++;
    t += dt;
  }
  return { t, overshoots, pitch: winchNow(id).pitch, failed: true };
}

test('the stand-in bar: every winch tunes by eye from its starting pitch, through the seam\'s own turn(), inside a winch beat\'s budget', () => {
  resetWinches();
  for (const w of WINCHES) {
    const r = tuneByEye(w.id);
    assert.ok(!r.failed, `${w.id}: not tuned in 30 s (pitch ${r.pitch}, target ${w.target})`);
    assert.ok(Math.abs(r.pitch - w.target) <= TUNE_CENTS);
    // far: the seam's own 120 c/s; near: 8-cent notches at 6 a second; then the 1.0 s hold
    assert.ok(r.t < 40, `${w.id}: ${r.t.toFixed(1)} s`);
  }
  resetWinches();
});

test('the stand-in bar turns past the note if E is held too long (she can overshoot), and comes back on the next hold', () => {
  resetWinches();
  const w = WINCHES[0], bar = { dir: 0, notchT: 0 };
  let over = false;
  for (let t = 0; t < 6; t += 1 / 60) {
    const now = winchNow(w.id);
    const s = crankStep(bar, true, now.pitch, w.target, 1 / 60);
    const r = turn(w.id, s.dir, s.dt);
    if (overshot(bar.dir, r.pitch, w.target)) { over = true; break; }
  }
  assert.ok(over, 'held E turns on past the note');
  assert.equal(pitchWord(winchNow(w.id).pitch, w.target), 'tight');
  // let go, press again: the bar turns back toward the note, one notch at a time near it
  crankStep(bar, false, 0, 0, 1 / 60);
  const before = winchNow(w.id).pitch;
  const s = crankStep(bar, true, before, w.target, 1 / 60);
  assert.equal(s.dir, -1);
  assert.ok(s.notch && Math.abs(s.dt * 120 - CRANK.notchC) < 1e-9);
  // and a bar left alone holds still (the pawl): no turn
  crankStep(bar, false, 0, 0, 1 / 60);
  assert.equal(crankStep(bar, false, before, w.target, 1 / 60).dir, 0);
  resetWinches();
});

test('HR6: the winches round trip through a save (pitch and tuned), and putting a pitch back never tunes a winch by itself', () => {
  resetWinches();
  tuneByEye('winch-1');
  turn('winch-2', -1, 1.0);           // 520 -> 400, off its 200 target
  // 130 -> 395 frame by frame, as the bar turns it: it ends inside the window having held there only a few frames
  while (winchNow('winch-3').pitch < 394.5) turn('winch-3', 1, Math.min(1 / 60, (395 - winchNow('winch-3').pitch) / 120));
  const saved = Object.fromEntries(WINCH_IDS.map((id) => [id, winchNow(id)]));
  assert.equal(saved['winch-1'].tuned, true);
  assert.equal(saved['winch-3'].tuned, false);
  resetWinches();
  for (const id of WINCH_IDS) { setPitch(id, saved[id].pitch); if (saved[id].tuned) turn(id, 0, TUNE_HOLD_S); }
  for (const id of WINCH_IDS) {
    const n = winchNow(id);
    assert.ok(Math.abs(n.pitch - saved[id].pitch) <= 0.5, `${id}: ${n.pitch} vs ${saved[id].pitch}`);
    assert.equal(n.tuned, saved[id].tuned, `${id} tuned`);
  }
  // winch-3 sits in its window untuned after the restore: it needs its own 1.0 s hold
  assert.equal(winchNow('winch-3').tuned, false);
  turn('winch-3', 0, 0.5);
  assert.equal(winchNow('winch-3').tuned, false);
  turn('winch-3', 0, 0.6);
  assert.equal(winchNow('winch-3').tuned, true);
  resetWinches();
});

test('HR6: the quest\'s spine round trips mid-winches with nothing replayed', () => {
  const log = [];
  const q = makeSpine(log).start();
  q.talk('tavo'); q.notify('scene-done', { scene: 'harp' });
  q.talk('nesra'); q.notify('scene-done', { scene: 'nesra' });
  q.notify('winch:tuned', { id: 'winch-1' });
  q.notify('winch:tuned', { id: 'winch-2' });
  const rec = JSON.parse(JSON.stringify(q.serialize()));
  const log2 = [];
  const q2 = makeSpine(log2);
  assert.equal(q2.restore(rec), true);
  assert.equal(q2.current().id, 'winch-3');
  assert.deepEqual(q2.report().reached, q.report().reached);
  assert.equal(log2.filter((l) => l[0] === 'turn' || l[0] === 'scene').length, 0);
  // a record from before M4 (no hour3 field) restores nothing: a fresh quest
  const q3 = makeSpine();
  assert.equal(q3.restore(null), false);
  assert.equal(q3.started, false);
});

test('Mistfold\'s Brazier: a Cloudline Brazier on the blockout\'s spot, open to kindle', () => {
  const b = BRAZIERS.find((x) => x.id === 'mistfold');
  assert.ok(b);
  assert.equal(b.region, 'cloudline');
  assert.equal(b.locked, false);
  assert.equal(MISTFOLD_BRAZIER.x, BRAZIER.x);
  assert.equal(MISTFOLD_BRAZIER.z, BRAZIER.z);
});
