/**
 * THE NORTH'S CUE LIST (Milestone 4, area H; M4-BRIEFS §11 AU7, AU10). Same fields as ../m3/cues.js, plus `m4: true`.
 * Every row is late and comes with the Cloudline's region pack (../bank.js loadRegion: fetched when she comes near the
 * Cloudline, never in the first load). Recipes: ./recipes.js. What plays them: ./director.js.
 *
 * Levels are this lane's first choice (rule 29: starting values, confirmed by the hour-three walk's loudness row, AU9):
 * the rain sits as a bed at the place's own loudness; the drip 8 dB under it; each Harp cable as a point source heard to
 * 120 m (it is a 60 m instrument); the untuned beat 6 dB under its cable; the steps as the slice's (25 m, TECH §14).
 */
const P = (o) => Object.assign({ n: 1, ch: 1, loop: false, peak: -1, place: 'pans', counted: true, m4: true, load: 'late', region: 'cloudline' }, o);

export const M4_FOLDERS = ['weather', 'harp'];

export const M4_CUES = [
  P({ set: 'weather/rain', recipe: ['WEATHER', 'rain'], ch: 2, loop: true, bus: 'ambience', range: 0, lufs: -23, gain: 1, place: 'cloudline', on: 'a squall: the rain where she stands (environment rain x its windward share)' }),
  P({ set: 'weather/drip', recipe: ['WEATHER', 'drip'], ch: 2, loop: true, bus: 'ambience', range: 0, lufs: -31, gain: 1, place: 'cloudline', on: 'the Cloudline\'s canopy dripping: while the ground is wet (wetAt) and in the fog bank (fogAt)' }),
  P({ set: 'weather/gust', recipe: ['WEATHER', 'gust'], n: 3, bus: 'ambience', range: 0, peak: -6, gain: 0.7, place: 'cloudline', on: 'a squall\'s gust, every 5-11 s while it rains, panned to where the wind comes from' }),
  ...[1, 2, 3, 4, 5].map((k) => P({ set: `harp/note-${k}`, recipe: ['HARP', `note${k}`], loop: true, bus: 'sfx', range: 120, peak: -4, gain: 0.55, place: 'cloudline', on: `the Fog Harp's cable ${k}: its hum, at the winch's pitch (rate 2^(cents / 1200) off its own note), louder in wind` })),
  P({ set: 'harp/beat', recipe: ['HARP', 'beat'], loop: true, bus: 'sfx', range: 60, peak: -6, gain: 0.35, place: 'cloudline', on: 'a Fog Harp cable off its note (not tuned): its beat, at the cable' }),
  P({ set: 'foot/leaf', recipe: ['FOOT4', 'leaf'], n: 4, bus: 'brea', range: 25, peak: -3, gain: 0.85, place: 'cloudline', on: 'her step on the laurel forest\'s floor (leaf litter)' }),
  P({ set: 'foot/wet', recipe: ['FOOT4', 'wet'], n: 4, bus: 'brea', range: 25, peak: -3, gain: 0.7, place: 'cloudline', on: 'over her step on wet rock or sand: the splash (wet-step.js grounds, wetAt over 0.2)' }),
];
