#!/usr/bin/env node
/**
 * HOUR TWO'S WALK, RENDERED OFFLINE (Milestone 3, area H, rows AU3 and AU1's "heard at its range").
 *
 *   node tools/gates/audio/hour2-walk.mjs [--out <dir>]
 *
 * The SHIPPED files mixed by the game's own tables (src/audio/{slice,m2,m3}/mix.js) along a script of legs 4 and 6 of
 * hour two, 300 s: Saltrow and the shore, the Sonde at the Sounding Ring and its tether cut, the flight from T1, a Gauge,
 * the climb through the Holds into the Malpais, the Kiln Yards (two plugged Kilns, the Spindle, a volley, four quenches,
 * the Davit), the rest at the tube, the flight down the Scar past the line-posts. A script, not a capture of the game.
 *
 * Measured: (1) integrated loudness and true peak of this walk, and of the slice's and the first hour's walks; (2) the
 * music against the ambience in each biome, calm, and what it drops by while a lamp is hostile; (3) for every hour-two
 * cue with a range, how far it stands over its place's beds at that range (3 dB or more in some octave band: audible).
 * Output (never in the repo): <out>/hour2-walk.wav, <out>/report.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { M3_CUES } from '../../../src/audio/m3/cues.js';
import { SCORE } from '../../../src/audio/m3/score.js';
import { kiteLevels, lineLevel, THEME_MIX, TENSION_K, THEME_HOLD_S, THEME_PLACE } from '../../../src/audio/m3/mix.js';
import { bedLevels } from '../../../src/audio/m2/mix.js';
import { MUSIC, FOLEY } from '../../../src/audio/slice/mix.js';
import { MIX as MUSIC_MIX, STEM_SETS, BAR } from '../../../src/audio/music.js';
import { SETS } from '../../../src/audio/manifest.js';
import { planVolley, rng } from '../../../src/instruments/kinds/kiln/rules.js';
import { integratedLufs, truePeakDb, shortTermMax } from './lufs.mjs';
import { Mixer, renderWalk, decode, busGain, wav24, lufsOver } from './slice-walk.mjs';
import { renderHourWalk } from './hour-walk.mjs';
import { marginOf, bedLufs, themeLufs } from './m3-levels.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const SEC = 300;

/** Where she is, as the zones would have it. */
function zoneAt(t) {
  const malpais = ramp(t, 158, 168) * (1 - ramp(t, 284, 292)), pans = 1 - ramp(t, 136, 144), holds = Math.max(0, 1 - pans - malpais);
  return { pans, holds, other: 0, malpais, nine: 0, scar: ramp(t, 284, 290), edge: malpais, calima: 0, town: 0.8 * (1 - ramp(t, 8, 16)), shore: Math.max(0.3 * (1 - ramp(t, 10, 20)), ramp(t, 16, 24) * 0.7 * (1 - ramp(t, 40, 50))) };
}
const flying = (t) => (t >= 76 && t < 106) || (t >= 268 && t < 296);
const hostileAt = (t) => (t >= 60 && t < 68) || (t >= 186 && t < 232);
const stateAt = (t) => (t >= 56 && t < 60 ? 'suspicious' : hostileAt(t) ? 'combat' : t >= 172 && t < 186 ? 'suspicious' : (t >= 68 && t < 76) || (t >= 232 && t < 242) ? 'resolve' : 'calm');
const themeAt = (t) => (t < 142 + THEME_HOLD_S ? 'pans' : t < 164 + THEME_HOLD_S ? 'holds' : t < 290 + THEME_HOLD_S ? 'malpais' : 'holds');
const CALM = [[0, 54], [78, 168], [244, 300]];

export function renderHour2() {
  const M = new Mixer(SEC), E = [];
  const V = (t, set, d = 0, az = 0, o = {}) => E.push([t, set, { d, az, ...o }]);
  const Lv = (t) => bedLevels(zoneAt(t));
  M.loop('amb/pans', 0, SEC, (t) => (1 - 0.8 * zoneAt(t).town) * Lv(t).pansK, { tau: 0.6 });
  M.loop('amb/saltrow', 0, SEC, (t) => zoneAt(t).town * Lv(t).pansK, { tau: 0.6 });
  M.loop('amb/shore', 0, SEC, (t) => zoneAt(t).shore, { tau: 0.6 });
  M.loop('amb/trade', 0, SEC, (t) => (1 - 0.6 * zoneAt(t).town) * Lv(t).tradeK, { tau: 0.8 });
  for (const k of ['holds', 'scar', 'malpais']) M.loop(`amb/${k}`, 0, SEC, (t) => Lv(t)[k], { tau: 0.5 });
  // her steps
  const segs = [[0, 46, 1.8, 'foot/cobble'], [46, 76, 2.2, 'foot/grass'], [106, 112, 0, 'foot/grass'], [112, 136, 3.4, 'foot/gravel'], [136, 160, 3.2, 'foot/dirt'], [160, 178, 2.6, 'foot/rock'], [178, 244, 3, 'foot/rock'], [244, 258, 0, 'foot/rock'], [258, 268, 2.6, 'foot/rock'], [296, 300, 1.6, 'foot/dirt']];
  let ph = 0.38, n = 0;
  for (let t = 0; t < SEC; t += 1 / 60) {
    const s = segs.find((q) => t >= q[0] && t < q[1]);
    if (!s || !(s[2] > 0.6)) { ph = 0.38; continue; }
    ph += (s[2] / (2 * clamp(0.5 + 0.3 * s[2], 0.6, 1.92))) / 60;
    if (ph < 0.5) continue;
    ph -= 0.5; n++;
    M.voice(s[3], t, { vol: FOLEY.step(s[2] / 8.2, false) });
    if (n % 2 === 0) M.voice('cloth/brush', t + 0.02, { vol: FOLEY.cloth(s[2] / 8.2, false) });
  }
  // Saltrow and the wreck
  for (const t of [1, 3.6, 6.2]) V(t, 'saltrow/bell', 70, -1);
  V(5, 'saltrow/rake', 14, 0.7); V(9, 'saltrow/hammer', 24, -0.6); V(16, 'ui/map'); V(20, 'ui/back');
  for (const t of [18, 27, 35, 44]) V(t, 'amb/gull', 50, 0.8);
  for (const t of [24, 28, 32]) V(t, 'make/quick');
  // the Sonde, moored at the Ring; it is cut loose
  M.loop('sonde/fans', 40, 60, () => 1, { d: 24, az: 0.3 });
  V(56.3, 'sonde/notice', 22, 0.3); V(56, 'lamp/wary', 22, 0.3);
  V(59.8, 'lance/swing'); V(60, 'sonde/tether-snap', 4, 0.2); V(60.4, 'sonde/adrift', 20, 0.4); V(60.3, 'lamp/hostile', 20, 0.4); V(62, 'sonde/alarm', 28, 0.5); V(66, 'sonde/puncture', 45, 0.7); V(70, 'sonde/fall', 60, 0.9);
  // the flight from T1
  for (const [a, b] of [[76, 106], [268, 296]]) {
    const air = (t) => 4 + 5 * ramp(t, a, a + 4) + 1.2 * Math.sin(t * 0.9) - 4 * ramp(t, b - 2, b);
    M.loop('kite/luff', a + 0.4, b, (t) => (flying(t) ? kiteLevels(air(t)).luff : 0), { tau: 0.12 });
    M.loop('kite/air', a + 0.4, b, (t) => (flying(t) ? kiteLevels(air(t)).air : 0), { tau: 0.25 });
    V(a, 'kite/open', 2.5, 0); V(b - 0.4, 'kite/fold', 2.5, 0); V(b, 'kite/land', 2.5, 0);
  }
  V(90, 'amb/gull', 30, -0.8);
  // a Gauge at its sluice, on the way
  M.loop('gauge/idle', 114, 132, () => 1, { d: 24, az: -0.5 });
  M.loop('gauge/sluice', 116, 130, () => 1, { d: 30, az: -0.5 });
  V(116, 'gauge/gate', 30, -0.5); for (let k = 0; k < 5; k++) V(119 + k * 2.4, 'gauge/stilt', 24, -0.5);
  V(124, 'lamp/wary', 22, -0.4); V(124.3, 'gauge/notice', 22, -0.4); V(129, 'lamp/calm', 26, -0.4); V(129.3, 'gauge/ease', 26, -0.4);
  // the climb: Tillers below, then the Malpais
  M.loop('tiller/idle', 142, 156, () => 1, { d: 30, az: 0.9 });
  for (let k = 0; k < 5; k++) V(144 + k * 2.2, 'tiller/step', 30, 0.9);
  // the Kiln Yards: four wellheads, two Kilns, the Spindle
  const wellOff = [196, 208, 219, 230];
  [[26, -0.7], [18, 0.1], [22, 0.6], [30, 1.1]].forEach(([d, az], i) => M.loop('yards/well', 168, wellOff[i] + 1.5, (t) => (t < wellOff[i] ? ramp(t, 168, 176) : 0), { d, az, tau: 0.4 }));
  M.loop('kiln/plugged', 172, 196, () => 1, { d: 18, az: 0.2 });
  M.loop('kiln/idle', 176, 232, () => 1, { d: 32, az: 1.0 });
  M.loop('spindle/ring-spin', 172, 203, () => 1, { d: 16, az: -0.4 }); M.loop('spindle/ring-spin', 205, 232, () => 1, { d: 14, az: -0.4 });
  V(172, 'lamp/wary', 34, -0.4); V(172.3, 'spindle/notice', 34, -0.4); V(176, 'kiln/hose-lock', 40, 0.9); V(178, 'alidade/raise'); V(180, 'alidade/bearing');
  V(186, 'lamp/hostile', 22, 0.2); V(186.3, 'kiln/alarm', 22, 0.2); V(186.6, 'spindle/alarm', 18, -0.4);
  V(188, 'kiln/uncouple', 20, 0.2); V(190, 'kiln/hose-free', 20, 0.2); V(190.4, 'kiln/wake', 20, 0.2);
  for (let k = 0; k < 12; k++) V(191 + k * 2.1, 'mstep/heavy', 22 - k * 0.6, 0.3);
  V(192, 'pot/throw'); V(193, 'pot/break', 12, 0.2); V(193.2, 'kiln/door-spring', 12, 0.2); V(193.3, 'kiln/hurt', 12, 0.2); V(195, 'kiln/door-shut', 12, 0.2);
  for (const [i, t] of wellOff.entries()) { V(t - 1, 'pot/throw'); V(t, 'pot/break', [26, 18, 22, 30][i] / 3, 0.2); V(t + 0.2, 'yards/quench', 9, [-0.7, 0.1, 0.6, 1.1][i]); V(t + 1, 'ui/select'); }
  for (const [t0, d, seed] of [[198, 42, 3], [212, 38, 5]]) {
    const v = planVolley({ x: 0, z: 0 }, { x: d, z: 0 }, {}, rng(seed));
    v.shells.forEach((s, i) => { V(t0 + s.fireT, 'kiln/mortar', d, 0.9); V(t0 + s.warnT, 'kiln/whistle', 9 + i * 4, 0.2 + i * 0.3); V(t0 + s.impactT, 'kiln/shell', 8 + i * 4, 0.2 + i * 0.3); });
  }
  V(203, 'pot/throw'); V(203.4, 'spindle/ring-stop', 12, -0.4); V(204.3, 'spindle/bearing', 12, -0.4); V(205, 'bow/loose'); V(205.4, 'bow/hit', 12, -0.4); V(207, 'spindle/thrust-windup', 8, -0.4); V(207.7, 'spindle/thrust', 5, -0.4); V(208.6, 'spindle/thrust-recover', 5, -0.4);
  V(210, 'bow/loose'); V(210.4, 'spindle/deflect', 12, -0.4);
  M.loop('davit/idle', 212, 232, () => 1, { d: 22, az: 1.3 });
  V(214, 'davit/crane-swing', 22, 1.3); V(215, 'davit/winch', 22, 1.3); V(219, 'davit/reseat', 22, 1.3); V(222, 'bow/loose'); V(222.4, 'davit/plate-off', 18, 1.3); V(226, 'davit/winch-break', 12, 1.2);
  for (const t of [200, 217, 228]) V(t, 'brea/breath-hard');
  V(232, 'lamp/calm', 20, 0.3); V(232.3, 'kiln/ease', 20, 0.3); V(233.4, 'spindle/ease', 14, -0.4);
  // the rest at the tube
  V(246, 'brazier/kindle', 2.5, 0.3); M.loop('brazier/burn', 246, 262, () => 1, { d: 2.5, az: 0.3 }); V(250, 'brazier/rest'); V(255, 'ui/save');
  // the Scar: the posts' cloth as she passes
  for (let i = 0; i < 6; i++) { const t0 = 271 + i * 3.6; M.loop('line/cloth', t0, t0 + 4, (t) => lineLevel(5.5) * Math.sin(Math.PI * (t - t0) / 4), { d: 14, az: i % 2 ? 1 : -1, tau: 0.2 }); }
  for (const [t, set, o] of E) M.voice(set, t, { d: o.d || 0, az: o.az || 0, vol: o.vol ?? 1 });
  // the music: the region's theme, the tension layer, the duck
  const duck = Math.pow(10, -MUSIC.hostileDuckDb / 20), bar = (t) => Math.floor(t / BAR) * BAR;
  for (const [key, set] of Object.entries(STEM_SETS)) {
    const melody = key === 'strings' || key === 'whistle';
    M.loop(set, 0, SEC, (t) => (melody && themeAt(bar(t)) !== 'pans' ? 0 : (MUSIC_MIX[stateAt(bar(t))][key] ?? 0) * (melody ? 1 : TENSION_K[themeAt(bar(t))] ?? 1)) * (hostileAt(t) ? duck : 1), { tau: BAR / 3 });
  }
  for (const id of ['holds', 'malpais']) M.loop(`music/${id}`, 0, SEC, (t) => (themeAt(bar(t)) === id ? THEME_MIX[stateAt(bar(t))] : 0) * (hostileAt(t) ? duck : 1), { tau: BAR / 3 });
  return { M, E };
}

/** Each biome's calm music against its own bed. */
export function musicUnder() {
  const out = {};
  for (const c of SCORE) {
    if (!c.biome) continue;
    const bed = bedLufs(THEME_PLACE[c.biome]);
    let mus;
    if (c.biome === 'pans') {
      const n = 20 * 48000, L = new Float32Array(n), R = new Float32Array(n);
      for (const k of ['strings', 'whistle']) { const x = decode(SETS[STEM_SETS[k]][0].file), g = MUSIC_MIX.calm[k] * (SETS[STEM_SETS[k]][0].gain ?? 1) * busGain('music'); for (let i = 0; i < n; i++) { L[i] += x[0][i % x[0].length] * g; R[i] += x[1][i % x[1].length] * g; } }
      mus = integratedLufs([L, R]);
    } else { const cue = M3_CUES.find((q) => q.set === c.sets[0]); mus = themeLufs(cue, cue.gain); }
    out[c.biome] = { bedLufs: +bed.toFixed(2), musicLufs: +mus.toFixed(2), underDb: +(bed - mus).toFixed(2), bed: THEME_PLACE[c.biome], pass: Math.abs(bed - mus - MUSIC.underAmbienceDb) <= 1 };
  }
  return out;
}

/** Each biome's music in a state, with the hostile duck on it: what she hears while a lamp is hostile, LUFS. */
function stateLufs(biome, state) {
  const n = 40 * 48000, L = new Float32Array(n), R = new Float32Array(n);
  const add = (set, k) => { if (!(k > 0)) return; const row = SETS[set][0], x = decode(row.file), g = k * (row.gain ?? 1) * busGain('music'), r = x[1] || x[0]; for (let i = 0; i < n; i++) { L[i] += x[0][i % r.length] * g; R[i] += r[i % r.length] * g; } };
  for (const [key, set] of Object.entries(STEM_SETS)) { const melody = key === 'strings' || key === 'whistle'; add(set, melody ? (biome === 'pans' ? MUSIC_MIX[state][key] : 0) : MUSIC_MIX[state][key] * TENSION_K[biome]); }
  if (biome !== 'pans') add(`music/${biome}`, THEME_MIX[state]);
  return integratedLufs([L, R]);
}
/** How far each biome's music drops when a lamp turns hostile: its calm mix against its fighting mix under the duck. */
export function hostileDrop() {
  const out = {};
  for (const c of SCORE) if (c.biome) out[c.biome] = +(stateLufs(c.biome, 'calm') - stateLufs(c.biome, 'combat') + MUSIC.hostileDuckDb).toFixed(2);
  return out;
}

/** Every ranged hour-two cue at its range, the quietest of its takes. */
export function audibility() {
  return M3_CUES.filter((c) => c.range > 0).map((c) => {
    const w = SETS[c.set].map((r) => marginOf(c, c.gain, r.file)).sort((a, b) => a.margin - b.margin)[0];
    return { set: c.set, range: c.range, place: c.place, marginDb: +w.margin.toFixed(1), band: w.band, audible: w.margin >= 3 };
  });
}

async function main() {
  const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
  const commit = git('rev-parse', '--short', 'HEAD'), dirty = git('status', '--porcelain', '--untracked-files=no', '--', 'src/audio', 'public/audio', 'tools/gates/audio').length > 0;
  const i = process.argv.indexOf('--out'), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const out = i > 0 ? process.argv[i + 1] : path.join(os.homedir(), '.calima-r5/review/runs', `${stamp}-${commit}-audio-hour2-walk`);
  if (path.resolve(out).startsWith(REPO + path.sep)) throw new Error('the capture goes outside the repo');
  mkdirSync(out, { recursive: true });
  const H = renderHour2(), amb = H.M.busOut('ambience'), mus = H.M.busOut('music'), hour2 = H.M.master();
  const slice = renderWalk().M.master(), h1 = renderHourWalk().M.master();
  const first = [0, 1].map((c) => { const o = new Float32Array(slice[c].length + h1[c].length); o.set(slice[c]); o.set(h1[c], slice[c].length); return o; });
  const L = (x) => { const l = integratedLufs(x), tp = truePeakDb(x); return { seconds: x[0].length / 48000, integratedLufs: +l.toFixed(2), dBTP: +tp.toFixed(2), shortTermMax: +shortTermMax(x).toFixed(2), pass: Math.abs(l + 18) <= 2 && tp <= -1 }; };
  const a = lufsOver(amb, CALM), m = lufsOver(mus, CALM), hos = lufsOver(mus, [[190, 230]]);
  const aud = audibility();
  const report = { row: 'AU3: the three hours\' walks, offline', commit, dirty, walks: { slice: L(slice), firstHour: L(first), hourTwo: L(hour2) },
    music: { calmAmbienceLufs: +a.toFixed(2), calmMusicLufs: +m.toFixed(2), underDb: +(a - m).toFixed(2), hostileMusicLufs: +hos.toFixed(2), hostileUnderCalmDb: +(m - hos).toFixed(2), duckDb: MUSIC.hostileDuckDb, byBiome: musicUnder(), hostileDropByBiome: hostileDrop() },
    audibility: { cues: aud.length, audible: aud.filter((r) => r.audible).length, least: Math.min(...aud.map((r) => r.marginDb)), failing: aud.filter((r) => !r.audible), rows: aud }, played: Object.fromEntries([...H.M.played].sort()) };
  wav24(path.join(out, 'hour2-walk.wav'), hour2);
  writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify({ out, commit, dirty, walks: report.walks, music: report.music, audible: `${report.audibility.audible}/${aud.length}`, least: report.audibility.least, failing: report.audibility.failing }, null, 1));
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
