#!/usr/bin/env node
/**
 * THE LISTENING REEL (Milestone 3, area H): every new sound in one file, with a time index to click.
 *
 *   node tools/gates/audio/m3-reel.mjs --out <dir outside the repo>
 *
 * Writes reel.mp3, index.json and index.html (one file with the sound inside it). The Instruments are played 8 m away
 * through the game's own distance law and levels; the music is raised to be listened to (in the game it sits 8 dB under
 * the wind), and so is the reel as a whole (to -18 LUFS).
 */
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICES } from '../../../src/audio/m3/voices.js';
import { SCORE, THEMES } from '../../../src/audio/m3/score.js';
import { CUE_BY_SET } from '../../../src/audio/slice/cues.js';
import { SETS } from '../../../src/audio/manifest.js';
import { kiteLevels, whistleRate } from '../../../src/audio/m3/mix.js';
import { planVolley, rng } from '../../../src/instruments/kinds/kiln/rules.js';
import { distanceGain, cappedGain, airCutoff } from '../../../src/audio/slice/mix.js';
import { biquad } from '../../../src/audio/slice/dsp.js';
import { integratedLufs, truePeakDb } from './lufs.mjs';
import { decode, busGain, wav24 } from './slice-walk.mjs';
import { renderHour2 } from './hour2-walk.mjs';

const SR = 48000, REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const out = process.argv[process.argv.indexOf('--out') + 1];
if (!out || path.resolve(out).startsWith(REPO + path.sep)) throw new Error('--out <dir outside the repo>');
mkdirSync(out, { recursive: true });

const ORDER = ['peg', 'plumb', 'tiller', 'gauge', 'sickle', 'spindle', 'davit', 'sonde', 'screed', 'kiln'];
const FEEL = { peg: 'small dry brass ticks', plumb: 'bells and a gyro', tiller: "a seed drill's motor and tin", gauge: "slow low brass, a pump's beat", sickle: 'pairs of scissor blades',
  spindle: 'one singing wheel and a long staff', davit: 'a winch and a hook block', sonde: 'two airy fans and thin tiles', screed: 'heavy plates on a low pump', kiln: 'dead ceramic knocks over a low draught' };
const parts = [], index = [];       // parts: [t, [L, R], gain]
let T = 0.5;
const add = (chs, at, g = 1) => parts.push([at, chs.length > 1 ? chs : [chs[0], chs[0]], g]);
const mark = (section, name, note) => index.push({ t: +T.toFixed(2), section, name, note });
/** A cue as heard `d` m away (dry, centred), `sec` long. */
function heard(set, d, k = 0, { sec = null, rate = 1, az = 0 } = {}) {
  const row = SETS[set][k % SETS[set].length], src = decode(row.file), n = Math.round((sec ?? src[0].length / SR / rate) * SR), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = Math.round(i * rate) % src[0].length; x[i] = src.length > 1 ? 0.5 * (src[0][j] + src[1][j]) : src[0][j]; }
  if (sec) for (let i = 0, f = SR * 0.25; i < f; i++) { x[i] *= i / f; x[n - 1 - i] *= i / f; }
  if (d > 0) biquad(x, 'lp', airCutoff(d), 0.4);
  const g = (d > 0 ? cappedGain(row.gain ?? 1, d) * distanceGain(d) : row.gain ?? 1) * busGain(CUE_BY_SET.get(set).bus), p = (az + Math.PI / 2) / Math.PI;
  return [x.map((v) => v * g * Math.cos(p * Math.PI / 2) * 1.414), x.map((v) => v * g * Math.sin(p * Math.PI / 2) * 1.414)];
}
const play = (chs, gap = 0.45) => { add(chs, T); T += chs[0].length / SR + gap; };

for (const kind of ORDER) {
  const names = Object.keys(VOICES[kind]);
  mark('The ten Instruments, 8 m away', kind[0].toUpperCase() + kind.slice(1), `${names.length} voices: ${FEEL[kind]}`);
  for (const name of names) {
    const v = VOICES[kind][name];
    index.push({ t: +T.toFixed(2), sub: true, name: name.replace('-', ' '), note: v.on });
    play(heard(`${kind}/${name}`, 8, 0, { sec: v.loop ? 3 : null }));
  }
  T += 0.8;
}
mark('One call, ten kinds', 'Notice, then alarm, kind by kind', 'can you tell which is which?');
for (const kind of ORDER) { index.push({ t: +T.toFixed(2), sub: true, name: kind, note: '' }); play(heard(`${kind}/notice`, 12), 0.1); play(heard(`${kind}/alarm`, 12), 0.5); }
T += 0.8;

const ABOUT = { pans: 'plucked strings and a whistle (the theme you know)', tension: 'a low bowed string and a ratchet: it comes up under any theme when a lamp turns' };
for (const c of SCORE) {
  mark('The score', c.cue === 'tension' ? 'The tension layer' : `The ${c.cue === 'holds' ? 'Crescent Holds' : c.cue === 'flank' ? 'Drowned Flank' : c.cue[0].toUpperCase() + c.cue.slice(1)}`, ABOUT[c.cue] || THEMES[c.cue].about);
  const sec = c.sets.length > 1 ? 18 : 24, n = sec * SR, L = new Float32Array(n), R = new Float32Array(n);
  for (const s of c.sets) { const x = decode(SETS[s][0].file); for (let i = 0; i < n; i++) { const e = Math.min(1, i / 4800, (n - i) / 72000); L[i] += x[0][i % x[0].length] * e; R[i] += x[1][i % x[1].length] * e; } }
  const g = Math.pow(10, (-25 - integratedLufs([L, R])) / 20);
  play([L.map((v) => v * g), R.map((v) => v * g)], 0.8);
}

mark('The kite and the line-posts', 'Opening, then a glide, then folding and landing', 'the sail drums louder as the air over it speeds up (4 to 13 m/s)');
play(heard('kite/open', 3), 0);
{
  const n = 12 * SR, a = decode(SETS['kite/luff'][0].file)[0], b = decode(SETS['kite/air'][0].file)[0], o = new Float32Array(n), ga = SETS['kite/luff'][0].gain * busGain('brea'), gb = SETS['kite/air'][0].gain * busGain('brea');
  let j = 0;
  for (let i = 0; i < n; i++) { const lv = kiteLevels(4 + 9 * Math.sin(Math.PI * i / n)); j += lv.rate; const e = Math.min(1, i / 9600, (n - i) / 9600); o[i] = e * (a[Math.floor(j) % a.length] * lv.luff * ga + b[i % b.length] * lv.air * gb); }
  play([o, o], 0);
}
play(heard('kite/fold', 3), 0.1); play(heard('kite/land', 3), 0.8);
mark('The kite and the line-posts', 'A line-post\'s cloth, 6 m away', 'in the trade wind'); play(heard('line/cloth', 6, 0, { sec: 6 }), 0.8);

mark('The Kiln Yards', 'A hot wellhead, then Brine on it', '10 m away'); play(heard('yards/well', 10, 0, { sec: 5 }), 0); play(heard('yards/quench', 10), 0.8);
for (const [d, land] of [[60, 60], [45, 9]]) {
  mark('The Kiln Yards', land === 60 ? 'A mortar volley landing 60 m away' : 'The same volley landing beside you', 'launch, then each shell\'s whistle from the top of its arc until it lands (1.4 s of warning or more)');
  const v = planVolley({ x: 0, z: 0 }, { x: d, z: 0 }, {}, rng(3));
  for (const s of v.shells) { add(heard('kiln/mortar', d, 0, { az: -0.6 }), T + s.fireT); const r = whistleRate(s.impactT - s.warnT); add(heard('kiln/whistle', land, 0, { rate: r }), T + s.warnT); add(heard('kiln/shell', land, 1), T + s.impactT); }
  T += v.shells[2].impactT + 2.6;
}

mark('In the game\'s own mix', 'The Kiln Yards fight, 50 s of hour two\'s walk', 'everything together at the game\'s levels, raised 2 dB');
{ const m = renderHour2().M.master(), a = 186 * SR, b = 236 * SR; add(m.map((x) => x.subarray(a, b).map((v, i, q) => v * Math.min(1, i / SR, (q.length - i) / SR) * 0.8)), T); T += 50.5; }

const total = Math.ceil(T + 0.5), L = new Float32Array(total * SR), R = new Float32Array(total * SR);
for (const [t, [l, r], g] of parts) { const o = Math.round(t * SR); for (let i = 0; i < l.length && o + i < L.length; i++) { L[o + i] += l[i] * g; R[o + i] += r[i] * g; } }
let g = Math.pow(10, (-18 - integratedLufs([L, R])) / 20);
const tp = truePeakDb([L, R]) + 20 * Math.log10(g);
if (tp > -1) g *= Math.pow(10, (-1 - tp) / 20);
for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
wav24(path.join(out, 'reel.wav'), [L, R]);
const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.join(out, 'reel.wav'), '-c:a', 'libmp3lame', '-b:a', '128k', path.join(out, 'reel.mp3')]);
if (r.status !== 0) throw new Error(String(r.stderr));
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let commit = '?'; try { commit = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* */ }
writeFileSync(path.join(out, 'index.json'), JSON.stringify({ commit, seconds: total, lufs: +integratedLufs([L, R]).toFixed(2), dBTP: +truePeakDb([L, R]).toFixed(2), index }, null, 1));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let html = '', sec = null, open = false;
for (const e of index) {
  if (e.sub) { html += `<button class="s" data-t="${e.t}"><b>${clock(e.t)}</b> ${esc(e.name)}${e.note ? `<i>${esc(e.note)}</i>` : ''}</button>`; continue; }
  if (open) html += '</div>';
  if (e.section !== sec) { html += `<h2>${esc(e.section)}</h2>`; sec = e.section; }
  html += `<div class="g"><button class="m" data-t="${e.t}"><b>${clock(e.t)}</b> ${esc(e.name)}<i>${esc(e.note)}</i></button>`; open = true;
}
if (open) html += '</div>';
const mp3 = readFileSync(path.join(out, 'reel.mp3')).toString('base64');
writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CALIMA listening reel</title><style>
:root{--bg:#1e1a28;--ink:#f2ead3;--dim:#a79fb4;--line:#3a3348;--on:#c9b6e8}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 "Chakra Petch",system-ui,sans-serif}
main{max-width:860px;margin:0 auto;padding:20px 16px 80px}h1{font-size:24px;margin:0 0 4px}p{color:var(--dim);margin:0 0 14px;max-width:64ch}h2{font-size:16px;margin:28px 0 8px;border-bottom:1px solid var(--line);padding-bottom:6px}
.bar{position:sticky;top:0;background:var(--bg);padding:10px 0;border-bottom:1px solid var(--line);z-index:2}audio{width:100%;display:block}#now{color:var(--on);min-height:1.5em;font-size:14px;padding-top:6px}
.g{margin:0 0 10px;display:flex;flex-wrap:wrap;gap:4px}button{font:inherit;color:inherit;background:none;border:1px solid var(--line);padding:6px 10px;text-align:left;cursor:pointer}button:hover,button:focus-visible{border-color:var(--on);outline:none}button.on{border-color:var(--on);color:var(--on)}
.m{width:100%}.s{font-size:13px}b{font:500 12px "IBM Plex Mono",ui-monospace,monospace;color:var(--on);margin-right:6px}i{font-style:normal;color:var(--dim);margin-left:8px;font-size:12.5px}.s i{display:none}</style></head><body><main>
<h1>CALIMA listening reel</h1><p>Every new sound of hour two, ${clock(total)} long. Press a time to hear it. The Instruments are 8 m away, at the game's own levels; the music is turned up for listening (in the game it sits under the wind). Commit ${commit}.</p>
<div class="bar"><audio id="a" controls preload="auto" src="data:audio/mpeg;base64,${mp3}"></audio><div id="now"></div></div>${html}</main><script>
const a=document.getElementById('a'),B=[...document.querySelectorAll('button')],N=document.getElementById('now');let cur=null;
B.forEach(b=>b.onclick=()=>{a.currentTime=+b.dataset.t;a.play()});
a.ontimeupdate=()=>{let k=null,g=null;for(const b of B){if(+b.dataset.t<=a.currentTime+.05){k=b;if(b.classList.contains('m'))g=b}}if(k===cur)return;cur&&cur.classList.remove('on');cur=k;if(k){k.classList.add('on');const name=x=>x.childNodes[1].textContent.trim(),note=k.querySelector('i');N.textContent=(g&&g!==k?name(g)+': ':'')+name(k)+(note?' — '+note.textContent:'')}};
</script></body></html>`);
console.log(JSON.stringify({ out, commit, seconds: total, lufs: +integratedLufs([L, R]).toFixed(2), dBTP: +truePeakDb([L, R]).toFixed(2), entries: index.length }));
