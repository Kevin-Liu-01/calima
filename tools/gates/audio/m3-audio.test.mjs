/**
 * Milestone 3 audio rows that need no browser (node --test; Tier 0 runs every *.test.mjs). Plan rows AU1, AU2, AU5, AU6:
 *
 *   au1-voices      every one of the ten kinds has 6 or more voices in the manifest; each voice's recipe is data that
 *                   names only the six generators; no two voices are the same data; every file is on disk
 *   au1-cue-ids     every cue id the four new kinds' own files list is in the manifest
 *   au1-played      the director plays them: a lamp change, a stagger, a stop, the Sickle's attacks, the four's states
 *   au3-music   in every biome the calm music is 8 dB or more under its bed, and drops 6 dB or more when a lamp is hostile
 *   au2-score       7 or more music cues, one per biome and a tension layer; their instruments are the five of the bible;
 *                   nothing in the recipe lists matches the private list (read at run time; without it: skipped)
 *   au2-themes      a theme change starts on a bar, in step with the bars already running; an old theme stops
 *   au5-whistle     a mortar shell's whistle is heard 1.2 s or more before it lands, 60 m away, for every lob the rules make
 *   au5-cloth       the kite's sail and the line-posts' cloth follow the wind; the posts' cloth is silent in the calima
 *   au5-sonde       in the calima a Sonde hears her steps half as far again
 *   au6-size        public/audio 30 MB or less; hour two adds 1 MB or less before control
 *   au6-packs       loadLate fetches nothing of hour two; a region's pack is fetched when she comes near it, once
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST, SETS } from '../../../src/audio/manifest.js';
import { CUE_BY_SET, filesOf } from '../../../src/audio/slice/cues.js';
import { M3_CUES } from '../../../src/audio/m3/cues.js';
import { VOICES, VOICE_LIST, KINDS } from '../../../src/audio/m3/voices.js';
import { ALLOWED, generatorsOf, GENERATORS } from '../../../src/audio/m3/voicegen.js';
import { SCORE, THEMES, INSTRUMENTS, instrumentsOf } from '../../../src/audio/m3/score.js';
import { kiteLevels, lineLevel, sondeHearsM, STEP_RANGE_M, whistleRate, WHISTLE_S, WHISTLE_LEAD_MIN_S, bedsOf } from '../../../src/audio/m3/mix.js';
import { HourTwoAudio } from '../../../src/audio/m3/director.js';
import { MusicDirector, BAR } from '../../../src/audio/music.js';
import { SampleBank } from '../../../src/audio/bank.js';
import { SliceAudio } from '../../../src/audio/slice/director.js';
import { distanceGain, airCutoff, BUS_TRIM } from '../../../src/audio/slice/mix.js';
import { DEFAULT_VOLUMES } from '../../../src/audio/buses.js';
import { biquad } from '../../../src/audio/slice/dsp.js';
import { planVolley, rng as krng } from '../../../src/instruments/kinds/kiln/rules.js';
import { KILN_CUES } from '../../../src/instruments/kinds/kiln/cues.js';
import { SPINDLE_CUES } from '../../../src/instruments/kinds/spindle/cues.js';
import { DAVIT_CUES } from '../../../src/instruments/kinds/davit/cues.js';
import { SONDE_CUES } from '../../../src/instruments/kinds/sonde/cues.js';
import { WIND_ROADS } from '../../../src/game/kite/roads.js';
import { bandLevels, BANDS } from './lufs.mjs';
import { renderCue } from './build-bank.mjs';
import { musicUnder, hostileDrop } from './hour2-walk.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const AUDIO = path.join(REPO, 'public/audio');
const TEN = ['peg', 'plumb', 'tiller', 'gauge', 'sickle', 'spindle', 'davit', 'sonde', 'screed', 'kiln'];

test('au1-voices: six or more voices a kind, each built only from the six generators', () => {
  assert.deepEqual([...KINDS].sort(), [...TEN].sort());
  assert.deepEqual([...ALLOWED].sort(), ['chime', 'clink', 'escapement', 'ratchet', 'rattle', 'whine']);
  assert.deepEqual(Object.keys(GENERATORS).sort(), [...ALLOWED].sort());
  const voices = new Map();
  for (const r of MANIFEST) if (r.voice) { (voices.get(r.kind) || voices.set(r.kind, new Set()).get(r.kind)).add(r.set); assert.ok(existsSync(path.join(AUDIO, r.file)), r.file); assert.equal(r.license, 'CC0-1.0'); }
  const count = Object.fromEntries(TEN.map((k) => [k, voices.get(k)?.size ?? 0]));
  for (const k of TEN) assert.ok(count[k] >= 6, `${k}: ${count[k]} voices`);
  const data = new Map(VOICE_LIST.map(([set, , , v]) => [set, v])), used = {}, seen = new Map();
  for (const [kind, sets] of voices) for (const set of sets) {
    const v = data.get(set);
    assert.ok(v, `${set}: a voice in the manifest with no data`);
    // data only: no function anywhere in a voice, so what it is built from can be read
    assert.ok(!JSON.stringify(v, (k, x) => { assert.notEqual(typeof x, 'function', `${set}.${k}`); return x; }).includes('undefined'));
    const gens = generatorsOf(v);
    assert.ok(gens.length > 0 && gens.every((g) => ALLOWED.includes(g)), `${set}: ${gens}`);
    for (const g of gens) used[g] = (used[g] || 0) + 1;
    const key = JSON.stringify(v.parts);
    assert.ok(!seen.has(key), `${set} is the same voice as ${seen.get(key)}`);
    seen.set(key, set);
    assert.deepEqual(CUE_BY_SET.get(set).recipe, ['VOICE', set], `${set} (${kind}) is built from its data`);
  }
  console.log(`# au1-voices: ${JSON.stringify(count)}; ${seen.size} in all; built from ${JSON.stringify(used)}`);
});

test('au1-cue-ids: every cue id the four new kinds list is in the manifest', () => {
  const missing = [];
  let n = 0;
  for (const C of [KILN_CUES, SPINDLE_CUES, DAVIT_CUES, SONDE_CUES]) for (const group of Object.values(C)) for (const id of Object.values(group)) { n++; if (!SETS[id]) missing.push(id); }
  assert.deepEqual(missing, []);
  console.log(`# au1-cue-ids: ${n} ids, 0 missing`);
});

/* ------------------------------------------------------------------ a stand-in game */

function bus() {
  const m = new Map();
  return { on(n, f) { (m.get(n) || m.set(n, []).get(n)).push(f); }, off() {}, emit(n, p) { for (const f of (m.get(n) || []).slice()) f(p); } };
}
function standIn(extra = {}) {
  const played = [], zones = new Map();
  const wind = { x: -3.9, z: 3.9 };
  const ctx = {
    events: bus(), player: { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, flight: 'none' }, machines: { list: [] }, terrain: { getHeight: () => 0 },
    environment: { weather: 'trade', windAt: (x, z, o) => { o.x = wind.x; o.z = wind.z; return Math.hypot(wind.x, wind.z); }, flyable() { return this.weather === 'trade'; } }, ...extra,
  };
  const game = {
    ctx, ac: {}, buses: { breaBus: {} }, music: null,
    bank: { has: (s) => !!SETS[s], peek: () => null, late: { state: 'done' }, packs: new Map(), packAudit: () => ({}) },
    zones: { ensure: (id, set, x, y, z, o) => { zones.set(id, { set, ...o }); return true; }, has: (id) => zones.has(id), retire: (id) => zones.delete(id) },
    playAt: (set, pos, o) => { played.push({ set, ...o }); return true; }, play2D: (set, o) => { played.push({ set, ...o }); return true; },
  };
  const D = new HourTwoAudio(game);
  D.start();
  return { ctx, game, D, played, zones, wind, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) D.update(dt, true); } };
}
const machine = (kind, o = {}) => ({ kind, alive: true, state: 'patrol', sc: { lampDarkT: 0, dazeT: 0 }, eyeHeight: 1.4, position: { x: 10, y: 0, z: 0 }, ...o });

test('au1-played: the director plays each kind\'s voices', () => {
  const S = standIn(), L = S.ctx.machines.list, got = () => S.played.map((p) => p.set);
  for (const k of TEN) L.push(machine(k));
  S.step();
  assert.deepEqual(got(), [], 'first sight of a machine says nothing');
  for (const [state, v] of [['suspicious', 'notice'], ['alert', 'alarm'], ['patrol', 'ease']]) {
    S.played.length = 0;
    for (const m of L) m.state = state;
    S.step(150);
    for (const k of TEN) assert.ok(got().includes(`${k}/${v}`), `${k}/${v}`);
  }
  S.played.length = 0;
  for (const m of L) S.ctx.events.emit('machine-stagger', { machine: m });
  for (const m of L) { m.alive = false; S.ctx.events.emit('machine-killed', { machine: m }); }
  S.step(30);
  for (const k of TEN) {
    if (VOICES[k].hurt) assert.ok(got().includes(`${k}/hurt`), `${k}/hurt`);
    if (VOICES[k].down) assert.ok(got().includes(`${k}/down`), `${k}/down`);
  }
  // a pack of five does not all speak at once
  const P = standIn();
  for (let i = 0; i < 5; i++) P.ctx.machines.list.push(machine('peg'));
  P.step(); for (const m of P.ctx.machines.list) m.state = 'alert'; P.step(30);
  assert.equal(P.played.filter((p) => p.set === 'peg/alarm').length, 1, 'five Pegs, one alarm');
  // wind-ups: the attack table, and a kind's own for an attack the table does not list
  const at = [], g = { ctx: S.ctx, bank: { has: () => true }, playAt: (s) => { at.push(s); return true; } }, sl = new SliceAudio(g);
  for (const [k, a] of [['peg', 'mallet'], ['peg', 'peg-shot'], ['plumb', 'sightline'], ['tiller', 'auger-jab'], ['gauge', 'stilt-stab'], ['screed', 'grade-stomp'], ['davit', 'hook-swing']]) sl.attackPhase({ machine: machine(k), attack: a, phase: 'windup' });
  assert.deepEqual(at, ['peg/windup', 'peg/windup', 'plumb/windup', 'tiller/windup', 'gauge/windup', 'screed/windup', 'davit/windup']);
  for (const c of M3_CUES.filter((q) => q.tell)) assert.ok(MANIFEST.find((r) => r.set === c.set).load !== 'late', `${c.set}: a tell is loaded before control`);
});

test('au1-played: the Sickle\'s attacks and the four live kinds by their rules\' states', () => {
  const S = standIn(), L = S.ctx.machines.list, has = (s) => S.played.some((p) => p.set === s), loop = (s) => [...S.zones.values()].some((z) => z.set === s);
  const sickle = machine('sickle', { brain: { move: null, phase: null } });
  const kiln = machine('kiln', { kindLamp: 'calm', brain: { id: 'k1', state: 'idle', plugged: false, door: 'shut' } });
  const spindle = machine('spindle', { kindLamp: 'calm', ringRules: { state: 'spinning' } });
  const davit = machine('davit', { kindLamp: 'calm', brain: { state: 'following', job: null, plates: 3, repairs: 0, winch: { state: 'on' } } });
  const sonde = machine('sonde', { kindLamp: 'calm', id: 's1', rules: { flying: true } });
  L.push(sickle, kiln, spindle, davit, sonde);
  S.step(10);
  for (const s of ['kiln/idle', 'spindle/ring-spin', 'davit/idle', 'sonde/fans']) assert.ok(loop(s), `${s} runs`);
  sickle.brain.move = 'clearcut'; sickle.brain.phase = 'windup'; S.step(); sickle.brain.move = 'lunge'; S.step();
  kiln.brain.state = 'coupling'; S.step(); kiln.brain.state = 'plugged'; kiln.brain.plugged = true; S.step(10);
  assert.ok(loop('kiln/plugged') && !loop('kiln/idle'), 'plugged in: its other bed');
  kiln.brain.door = 'sprung'; S.ctx.events.emit('kiln:door-sprung', { kiln: 'k1' }); S.step(); kiln.brain.door = 'shut'; S.step();
  kiln.brain.state = 'unplugging'; S.step(); kiln.brain.state = 'awake'; kiln.brain.plugged = false; S.step(10);
  spindle.ringRules.state = 'slowed'; S.step(10); assert.ok(!loop('spindle/ring-spin'), 'a dragging ring stops singing');
  spindle.ringRules.state = 'stopped'; S.step(40);
  davit.brain.job = {}; davit.brain.state = 'reseating'; S.step(); davit.brain.repairs = 1; davit.brain.plates = 2; davit.brain.job = null; S.step(); davit.brain.plates = 1; S.step(); davit.brain.winch.state = 'off'; S.step();
  for (const [type, cue] of Object.entries(SONDE_CUES.event)) S.ctx.events.emit(`sonde:${type}`, { type, cue, machine: 's1' });
  S.ctx.events.emit('sonde:state', { type: 'state', to: 'adrift', cue: SONDE_CUES.state.adrift, machine: 's1' });
  S.ctx.events.emit('sonde:state', { type: 'state', to: 'falling', cue: SONDE_CUES.state.falling, machine: 's1' });
  const want = ['sickle/clearcut', 'sickle/lunge', 'kiln/couple', 'kiln/hose-lock', 'kiln/door-spring', 'kiln/door-shut', 'kiln/uncouple', 'kiln/hose-free', 'kiln/wake', 'spindle/ring-drag', 'spindle/ring-stop',
    'spindle/bearing', 'davit/crane-swing', 'davit/winch', 'davit/reseat', 'davit/plate-off', 'davit/winch-break', 'sonde/tether-snap', 'sonde/puncture', 'sonde/fans-foul', 'sonde/envelope-tear', 'sonde/flare', 'sonde/adrift', 'sonde/fall'];
  assert.deepEqual(want.filter((s) => !has(s)), []);
  // it walks: footfalls by distance; it leaves the world: its loop goes
  S.played.length = 0;
  for (let i = 0; i < 90; i++) { kiln.position.x += 0.05; S.step(); }
  assert.ok(S.played.filter((p) => p.set === 'mstep/heavy').length >= 3);
  L.length = 0; S.step(120);
  assert.equal([...S.zones.keys()].filter((id) => id.startsWith('m3:')).length, 0, 'no loop is left of a machine that has gone');
  assert.equal(S.D.missed.size, 0);
});

test('au2-score: seven cues, one per biome and a tension layer, the bible\'s instruments only', () => {
  const FIVE = ['clapper', 'drone', 'pluck', 'ratchet', 'whistle'];
  assert.deepEqual(Object.keys(INSTRUMENTS).sort(), FIVE);
  assert.ok(SCORE.length >= 7, `${SCORE.length} cues`);
  assert.deepEqual(SCORE.filter((c) => c.biome).map((c) => c.biome).sort(), ['caldera', 'cloudline', 'flank', 'holds', 'malpais', 'pans']);
  assert.ok(SCORE.some((c) => c.cue === 'tension'));
  for (const c of SCORE) { for (const s of c.sets) assert.ok(SETS[s], s); assert.ok(c.instruments.every((i) => FIVE.includes(i)), c.cue); }
  for (const [id, t] of Object.entries(THEMES)) assert.ok(instrumentsOf(t).every((i) => FIVE.includes(i)), id);
  const file = process.env.CALIMA_AUDIO_BANNED || path.join(os.homedir(), '.calima-r5/orch/audio-banned.txt');
  if (!existsSync(file)) { console.log('# au2-score: the private list is not on this machine: that half is SKIPPED'); return; }
  const banned = readFileSync(file, 'utf8').split('\n').map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith('#'));
  const list = JSON.stringify([Object.keys(INSTRUMENTS), ALLOWED, VOICES, THEMES, SCORE, MANIFEST.map((r) => [r.set, r.source])]).toLowerCase();
  assert.equal(banned.length, 4);
  assert.deepEqual(banned.filter((b) => list.includes(b) || list.includes(b.replace(/ /g, '-'))), []);
  console.log(`# au2-score: ${SCORE.map((c) => `${c.cue} (${c.instruments.join(', ')})`).join('; ')}; 0 of the 4 banned kinds in the lists`);
});

/** A Web Audio stand-in with a clock we turn by hand. */
function fakeAc() {
  const ac = { currentTime: 1, state: 'running', sampleRate: 48000, baseLatency: 0.01 };
  const param = () => ({ value: 0, ramps: [], cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); this.value = v; }, setTargetAtTime(v) { this.value = v; } });
  ac.createGain = () => ({ gain: param(), connect() {}, disconnect() {} });
  ac.createBufferSource = () => ({ playbackRate: param(), connect() {}, disconnect() {}, started: null, stopped: false, start(t, o = 0) { this.started = [t, o]; }, stop() { this.stopped = true; } });
  return ac;
}

test('au2-themes: a theme change lands on a bar, in step, and the old theme stops', () => {
  const ac = fakeAc();
  const row = (set) => ({ buffer: { duration: set.startsWith('music/') && THEMES[set.slice(6)] ? 40 : 20 }, row: { set, gain: 1 } });
  const M = new MusicDirector(ac, { musicBus: {}, ambDuck: { gain: {} } }, { first: row, peek: row, pick: row });
  assert.ok(M.available);
  assert.equal(M.theme, 'pans');
  const adv = (s) => { ac.currentTime += s; M._clock.now = () => ac.currentTime; };
  M._clock = { now: () => ac.currentTime, stalled: false };
  M.origin = 1.12;
  adv(7.3); M.update(0.016, true);
  assert.equal(M.state, 'calm');
  assert.ok(M.setTheme('holds'));
  assert.equal(M.setTheme('holds'), false);
  const h = M._themes.get('holds');
  const bars = (h.node.started[0] - M.origin) / BAR;
  assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6, 'it starts on a bar');
  assert.ok(Math.abs(h.node.started[1] - ((h.node.started[0] - M.origin) % h.node.loopEnd)) < 1e-6, 'at the place in its loop the bars have reached');
  assert.ok(Math.abs(h.node.loopEnd - 2 * M.loopEnd) < 1e-9, 'two of the stems\' loops long');
  assert.ok(h.target > 0 && M._stems.strings.target === 0 && M._stems.whistle.target === 0, 'the Pans stems give way');
  M.setState('combat'); assert.ok(M._stems.pedal.target > 0 && M._stems.ratchet.target > 0 && h.target > 0 && h.target < 0.5, 'the tension layer comes up under any theme');
  adv(8); M.update(0.016, true); M.setState('calm');
  adv(8); M.update(0.016, true);
  assert.ok(M.setTheme('pans'));
  adv(12); M.update(0.016, true);
  assert.ok(h.node.stopped && !M._themes.has('holds') && !M._stems['theme:holds'], 'the old theme is let go');
  assert.ok(M._stems.strings.target > 0);
  assert.ok(M.themeLog.every((t) => t.barError < 1e-3));
});

test('au3-music: 8 dB or more under the beds in calm, and 6 dB or more down while a lamp is hostile, in every biome', () => {
  const under = musicUnder(), drop = hostileDrop();
  assert.equal(Object.keys(under).length, 6); assert.equal(Object.keys(drop).length, 6);
  // as written: no tolerance below the bar; and not so far under that it is lost
  for (const [b, u] of Object.entries(under)) assert.ok(u.underDb >= 8 && u.underDb <= 9, `${b}: ${u.underDb} dB under`);
  for (const [b, d] of Object.entries(drop)) assert.ok(d >= 6 && d <= 7, `${b}: drops ${d} dB`);
  console.log(`# au3-music: under ${JSON.stringify(Object.fromEntries(Object.entries(under).map(([k, v]) => [k, v.underDb])))}; hostile drop ${JSON.stringify(drop)}`);
});

test('au5-whistle: heard 1.2 s or more before the shell lands, 60 m away', () => {
  const c = CUE_BY_SET.get('kiln/whistle'), x0 = renderCue(c, 0).chs[0], gain = c.gain;
  assert.ok(Math.abs(x0.length / 48000 - WHISTLE_S) < 1e-3);
  const busG = (b, k) => BUS_TRIM[b] * DEFAULT_VOLUMES[k] * DEFAULT_VOLUMES.master;
  // the Malpais' beds, as the game plays them, in octave bands
  const n = 8 * 48000, bed = new Float32Array(n);
  for (const [set, lv] of bedsOf('malpais')) { const q = CUE_BY_SET.get(set), y = renderCue(q, 0).chs; for (let i = 0; i < n; i++) bed[i] += 0.5 * (y[0][i % y[0].length] + y[1][i % y[1].length]) * lv * q.gain * busG('ambience', 'ambience'); }
  const B = bandLevels(bed, 0, 8);
  let worst = Infinity, shells = 0, worstAt = null;
  const R = krng(11);
  for (let d = 25; d <= 60; d += 2.5) {
    for (let k = 0; k < 6; k++) {
      const v = planVolley({ x: 0, z: 0 }, { x: d, z: 0 }, {}, R);
      if (!v.ok) continue;
      for (const s of v.shells) {
        const lead = s.impactT - s.warnT, rate = whistleRate(lead), len = WHISTLE_S / rate;
        // resampled to its playing speed, at 60 m
        const x = new Float32Array(Math.round(len * 48000));
        for (let i = 0; i < x.length; i++) x[i] = x0[Math.min(x0.length - 1, Math.round(i * rate))];
        biquad(x, 'lp', airCutoff(60), 0.4);
        const g = gain * distanceGain(60) * Math.SQRT1_2 * busG('inst', 'sfx');
        let on = null;
        for (let t = 0; t + 0.05 <= len && on == null; t += 0.05) { const w = x.subarray(Math.round(t * 48000), Math.round((t + 0.05) * 48000)).map((q) => q * g), L = bandLevels(w); if (BANDS.some((f) => L[f] - B[f] >= 3)) on = t; }
        assert.ok(on != null, `not heard at 60 m (lead ${lead.toFixed(2)} s)`);
        const heard = lead - on;
        shells++;
        if (heard < worst) { worst = heard; worstAt = { range: d, lead: +lead.toFixed(3), onset: on, ends: +(len - lead).toFixed(3) }; }
        assert.ok(Math.abs(len - lead) < 0.05 || rate === 0.6 || rate === 1.8, 'it ends as the shell lands');
      }
    }
  }
  console.log(`# au5-whistle: ${shells} shells, the least warning ${worst.toFixed(3)} s (bar ${WHISTLE_LEAD_MIN_S}) ${JSON.stringify(worstAt)}`);
  assert.ok(shells > 100 && worst >= WHISTLE_LEAD_MIN_S);
  // and the director plays launch, whistle and impact at those times
  const S = standIn(), v = planVolley({ x: 0, z: 0 }, { x: 40, z: 0 }, {}, krng(2)), t = {};
  S.ctx.events.emit('kiln:volley', { from: { x: 0, y: 0, z: 0 }, shells: v.shells });
  for (let i = 0; i < 300; i++) { const b = S.played.length; S.step(1, 1 / 60); for (const p of S.played.slice(b)) (t[p.set] ||= []).push(i / 60); }
  assert.deepEqual([t['kiln/mortar'].length, t['kiln/whistle'].length, t['kiln/shell'].length], [3, 3, 3]);
  v.shells.forEach((s, i) => { assert.ok(Math.abs(t['kiln/whistle'][i] - s.warnT) < 0.04); assert.ok(Math.abs(t['kiln/shell'][i] - s.impactT) < 0.04); });
});

test('au5-cloth: the kite\'s sail and the line-posts\' cloth follow the wind', () => {
  let last = -1;
  for (let a = 0; a <= 14; a += 0.5) { const k = kiteLevels(a).luff; assert.ok(k >= last); last = k; }
  assert.ok(kiteLevels(12).luff / kiteLevels(2).luff > 4, 'a fast glide drums far louder than a slow one');
  assert.equal(lineLevel(0), 0); assert.equal(lineLevel(5.5), 1); assert.equal(lineLevel(5.5, false), 0);
  const posts = { scar: WIND_ROADS.scar.map((p) => ({ id: p.id, x: p.x, y: 0, z: p.z })) };
  const S = standIn({ world: { linePosts: posts } }), p0 = posts.scar[3], P = S.ctx.player.position;
  P.x = p0.x + 3; P.z = p0.z;
  const at = () => { S.step(12); return [...S.zones].filter(([id]) => id.startsWith('line:')).map(([, z]) => z.volume); };
  const strong = at();
  assert.ok(strong.length >= 1 && strong.length <= 3, `${strong.length} posts`);
  S.wind.x = -1.2; S.wind.z = 1.2;
  const weak = at();
  assert.ok(weak[0] < strong[0] * 0.5, `weaker wind ${weak[0]}, trade ${strong[0]}`);
  S.wind.x = -3.9; S.wind.z = 3.9; S.ctx.environment.weather = 'calima';
  assert.equal(at().length, 0, 'the cloth hangs in the calima');
  // the sail: the air over her is her own speed less the wind's
  const air = (vx, vz) => { S.ctx.player.flight = 'gliding'; S.ctx.player.velocity.x = vx; S.ctx.player.velocity.z = vz; S.D._kite = { luff: { volume: 0, rowGain: 1, _sources: [] }, air: { volume: 0, rowGain: 1 } }; S.step(2); const r = [S.D.air, S.D._kite.luff.volume]; return r; };
  const up = air(5, -5), down = air(-5, 5);
  assert.ok(up[0] > down[0] && up[1] > down[1], `into the wind ${up}, with it ${down}`);
  S.ctx.player.flight = 'none'; S.step(); assert.equal(S.D._kite.luff.volume, 0);
  console.log(`# au5-cloth: post level ${strong[0].toFixed(2)} in the trade, ${weak[0].toFixed(2)} in 1.7 m/s, silent in the calima; sail ${up[1].toFixed(2)} at ${up[0].toFixed(1)} m/s of air, ${down[1].toFixed(2)} at ${down[0].toFixed(1)}`);
});

test('au5-sonde: in the calima a Sonde hears her steps half as far again', () => {
  assert.equal(sondeHearsM({ calima: false }), STEP_RANGE_M);
  assert.equal(sondeHearsM({ calima: true }) / sondeHearsM({ calima: false }), 1.5);
});

test('au6-size: 30 MB in all; hour two adds 1 MB or less before control', () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const total = walk(AUDIO).reduce((a, f) => a + statSync(f).size, 0) / 1048576;
  const m3 = new Set(M3_CUES.map((c) => c.set)), rows = MANIFEST.filter((r) => m3.has(r.set));
  const boot = rows.filter((r) => r.load !== 'late').reduce((a, r) => a + r.bytes, 0) / 1048576;
  assert.ok(total <= 30, `${total} MB`);
  assert.ok(boot <= 1, `${boot} MB`);
  for (const c of M3_CUES) for (const f of filesOf(c)) assert.ok(existsSync(path.join(AUDIO, f)), f);
  const by = {}; for (const r of rows) if (r.region) by[r.region] = +((by[r.region] || 0) + r.bytes / 1048576).toFixed(3);
  console.log(`# au6-size: public/audio ${total.toFixed(2)} MB of 30; hour two before control ${boot.toFixed(3)} MB of 1 (${rows.filter((r) => r.load !== 'late').length} tells); packs ${JSON.stringify(by)}`);
});

test('au6-packs: hour two is fetched by region, once, and its music is let go', async () => {
  const real = globalThis.fetch, got = [];
  globalThis.fetch = async (u) => { got.push(String(u).replace('/audio/', '')); return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }; };
  try {
    const ac = { decodeAudioData: async () => ({ duration: 1 }) }, bank = new SampleBank();
    const m3 = new Set(M3_CUES.filter((c) => !c.tell).flatMap(filesOf));
    await bank.load(ac); await bank.loadLate(ac);
    assert.deepEqual(got.filter((f) => m3.has(f)), [], 'nothing of hour two in the boot or the late load, but its tells');
    const S = standIn();
    S.game.ac = ac; S.game.bank = bank; S.game.bankLate = Promise.resolve(); S.game.music = null;
    const depth = { pans: 60, holds: -300, malpais: -400, cloudline: -500, flank: -300, caldera: -500 };
    S.ctx.regions = { map: { depth: (id) => depth[id] ?? -1e9 } };
    got.length = 0; S.step(40); await new Promise((r) => setTimeout(r, 30));
    const pans = M3_CUES.filter((c) => c.region === 'pans').flatMap(filesOf);
    assert.deepEqual([...got].sort(), [...pans].sort(), 'in the Pans: the Pans pack and no other');
    got.length = 0; depth.pans = -300; depth.malpais = -55; S.step(40); await new Promise((r) => setTimeout(r, 30));
    const mal = M3_CUES.filter((c) => c.region === 'malpais').flatMap(filesOf);
    assert.deepEqual([...got].sort(), [...mal].sort(), 'near the Malpais: its pack');
    assert.equal(got[got.length - 1], 'music/malpais.ogg', 'its music last');
    got.length = 0; S.step(90); await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(got, [], 'once');
    depth.malpais = -400; S.step(40);
    assert.ok(!bank.has('music/malpais') && bank.has('kiln/idle'), 'far away: the music goes, the short cues stay');
    depth.malpais = 20; S.step(40); await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(got, ['music/malpais.ogg'], 'back again: only what was let go');
  } finally { globalThis.fetch = real; }
});
