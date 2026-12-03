/**
 * HOUR TWO'S CUE LIST (Milestone 3, area H). Same fields as ../slice/cues.js, plus:
 *   m3      true: this milestone's row
 *   voice   true: an Instrument voice, built only from the six generators (./voicegen.js); `kind` names the Instrument
 *   region  the region whose pack carries it: fetched when she comes near that region, never before control (../bank.js)
 *   music   the music cue it belongs to
 * `gain` comes from ./levels.js, which tools/gates/audio/m3-levels.mjs measures: each cue is set so that it is heard at
 * its range over its place's bed, and each theme so that it sits 8 dB under its biome's bed.
 * Ranges are this lane's choice, except the two the plan names: the chirp's 40 m family, and the whistle's 60 m (AU5).
 */
import { VOICE_LIST, KIND_HOME } from './voices.js';
import { THEMES } from './score.js';
import { THEME_PLACE } from './mix.js';
import { LEVELS } from './levels.js';

const P = (o) => Object.assign({ n: 1, ch: 1, loop: false, peak: -1, place: 'pans', counted: true, m3: true, load: 'late' }, o, { gain: LEVELS[o.set] ?? o.gain ?? 1 });

export const M3_FOLDERS = ['sickle', 'spindle', 'davit', 'sonde', 'kiln', 'kite', 'line', 'yards'];

/** Voices with more than one take. */
const TAKES = { hurt: 2, deflect: 3, shell: 2, whistle: 1 };

export const M3_CUES = [
  ...VOICE_LIST.map(([set, kind, name, v]) => P({
    set, recipe: ['VOICE', set], n: v.loop ? 1 : TAKES[name] || 1, loop: !!v.loop, bus: 'inst', range: v.range, voice: true, kind,
    place: KIND_HOME[kind][0], on: v.on,
    // a tell warns of a blow, so it is loaded before control; everything else comes with its region's pack
    ...(v.tell ? { tell: true, load: 'boot' } : { region: KIND_HOME[kind][1] }),
  })),
  P({ set: 'kite/open', recipe: ['KITE', 'open'], bus: 'brea', range: 12, gain: 0.8, region: 'pans', on: 'kite:open' }),
  P({ set: 'kite/fold', recipe: ['KITE', 'fold'], bus: 'brea', range: 12, gain: 0.8, region: 'pans', on: 'the flight state goes to folding' }),
  P({ set: 'kite/land', recipe: ['KITE', 'land'], bus: 'brea', range: 12, gain: 0.8, region: 'pans', on: 'kite:land' }),
  P({ set: 'kite/luff', recipe: ['KITE', 'luff'], loop: true, bus: 'brea', range: 0, gain: 0.5, region: 'pans', on: 'in flight: the sail, by the air over it' }),
  P({ set: 'kite/air', recipe: ['KITE', 'air'], loop: true, bus: 'brea', range: 0, gain: 0.5, region: 'pans', on: 'in flight: the air past her' }),
  P({ set: 'line/cloth', recipe: ['LINE', 'cloth'], loop: true, bus: 'ambience', range: 25, place: 'holds', region: 'pans', on: 'a line-post\'s cloth, by the wind at the post' }),
  P({ set: 'yards/well', recipe: ['YARDS', 'well'], loop: true, bus: 'sfx', range: 40, place: 'malpais', region: 'malpais', on: 'a hot wellhead' }),
  P({ set: 'yards/quench', recipe: ['YARDS', 'quench'], bus: 'sfx', range: 60, place: 'malpais', region: 'malpais', on: 'wellhead-quenched' }),
  P({ set: 'kiln/shell', recipe: ['YARDS', 'shell'], n: 2, bus: 'sfx', range: 80, place: 'malpais', region: 'malpais', on: 'a mortar shell lands' }),
  ...Object.keys(THEMES).map((id) => P({
    set: `music/${id}`, recipe: ['THEME', id], ch: 2, loop: true, bus: 'music', range: 0, lufs: -20, gain: 1, place: THEME_PLACE[id], region: id, music: id, on: `the ${id} theme: ${THEMES[id].about}`,
  })),
];
