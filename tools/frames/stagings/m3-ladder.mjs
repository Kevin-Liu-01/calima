/**
 * Area G1's Milestone 3 frames and their stagings (rung 3 and the certification net). Contract: ./index.mjs.
 *
 *   F47          rung 3 (Reckoner) on the flat studio stage (the F08-F10 stage), three-quarter front
 *   F47-front / F47-side / F47-back    the same from in front, from her left side, from behind
 *   F47-one / F47-two                    rungs 1 and 2 from the same three-quarter lens, for the eye: the rung beside the two
 *                                      before it
 *   F47-run / F47-draw                 rung 3 at a run and at full draw (F15's and F16's stagings)
 *   F50          the hub's SKILLS tab over the frozen world, with the standing a first hour leaves (BALLAST I, BEARING I)
 *   F47-post       Benchmark 2 in the Glass, Brea at the post (a look frame, not a reference frame)
 * Each hook puts a rung on through armory's own loadout and gives back what she wore; F50 sets the certifications' counters
 * on the page (a ?shot page has none) and hands them back.
 */
export const lane = 'g1-ladder';

const STUDIO = { light: 'studio', hour: 13.0, weather: 'trade', at: 'place:openGround', bearing: 180 };
const BODY = (yawRel) => ({ mode: 'orbit', yawRel, dist: 3.6, height: 0.95, target: 'body', fov: 40 });
const REF = { written: 'the armour row\'s third figure (the mast and caption masked): a violet cowl, leather over the violet, bronze-banded shins, a tabard with a pale lower panel, a bag; the wrap, the tail, the stripe and the back carry kept' };

const FIGURE = [{ name: 'Brea, the whole figure', kind: 'hero', minPx: 500, inLens: 0.8 }];
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 250 }];

export const frames = [
  { id: 'F47', subject: 'rung 3 (Reckoner, Brine-Cured), three-quarter front, flat light', in: 'M3', ...STUDIO, camera: BODY(35), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1' },
  { id: 'F47-front', subject: 'rung 3 from in front, flat light', in: 'M3', ...STUDIO, camera: BODY(0), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1' },
  { id: 'F47-side', subject: 'rung 3 from her left, flat light', in: 'M3', ...STUDIO, camera: BODY(90), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1' },
  { id: 'F47-back', subject: 'rung 3 from behind, flat light', in: 'M3', ...STUDIO, camera: BODY(180), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1' },
  { id: 'F47-one', subject: 'rung 1 from F47\'s lens', in: 'M3', ...STUDIO, camera: BODY(35), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1, for the eye' },
  { id: 'F47-two', subject: 'rung 2 from F47\'s lens', in: 'M3', ...STUDIO, camera: BODY(35), state: { pose: 'idle', hud: false }, ref: REF, note: 'M3 G1, for the eye' },
  { id: 'F47-oneback', subject: 'rung 1 from behind, flat light (the stowed kit over the Starter, from the lens of the other rungs\' back views)', in: 'M4', ...STUDIO, camera: BODY(180), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 w0e: rung 1\'s back view from the same lens as F47-twoback, F47-back and F48-back' },
  { id: 'F47-twoback', subject: 'rung 2 from behind, flat light (the stowed kit and the kite roll over it)', in: 'M4', ...STUDIO, camera: BODY(180), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 w0c: the rungs\' back views, F10, F47-twoback, F47-back, F48-back' },
  { id: 'F47-run', subject: 'rung 3 at a run, side-on', in: 'M3', hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: 90, dist: 4.0, height: 1.0, target: 'body', fov: 45 }, state: { pose: 'run', hud: false }, ref: REF, note: 'M3 G1 (F15\'s staging)' },
  { id: 'F47-draw', subject: 'rung 3 at full draw, side-on', in: 'M3', hour: 17.75, weather: 'trade', at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: 90, dist: 3.5, height: 1.3, target: 'body', fov: 42, lensAfterPose: true }, state: { pose: 'draw', hud: false }, ref: { written: 'Kevin\'s bars: the draw hand at the cheek outside the wrap, the elbow level or back, the bow arm clear; no plate at her face' }, note: 'M3 G1 (F16\'s staging)' },
  { id: 'F47-post', subject: 'Benchmark 2 in the Glass, Brea at the post', in: 'M3', hour: 17.5, weather: 'trade', at: { en: [-377.4, -181.0] }, bearing: 275, camera: { mode: 'chase', pitch: 2 }, state: { pose: 'idle', hud: false }, ref: { written: 'a bronze post a metre out of the water with the broad arrow on it; the Glass round it; no light on it but the day\'s' }, note: 'M3 G1' },
  { id: 'F50', subject: 'the certification net', in: 'M3', hour: 16.0, weather: 'trade', at: 'rest', bearing: 200, camera: { mode: 'screen', screen: 'skills' }, state: { pose: 'idle', hud: true }, ref: { written: 'the skills panel of the overview with its hexagons masked: a net of linked stations on dark violet glass, the selected one lit, a detail column; circles with the broad arrow, 1 px rules' }, note: 'M3 G1' },
];

for (const f of frames) {
  f.subjects = f.id === 'F50' ? [{ name: 'the certification net', kind: 'dom', selector: '.sk-stage svg', minPx: 300 }]
    : f.id === 'F47-post' ? [{ name: 'Brea at the post', kind: 'hero', minPx: 150 }, { name: 'the bronze post', kind: 'object', object: 'benchmark-2', minPx: 40 }]
      : f.id === 'F47-run' || f.id === 'F47-draw' ? SCENE : FIGURE;
}

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, f.id === 'F47-run' || f.id === 'F47-draw' ? 'sim' : 'wall']));

const r3 = async function world(f, api) {
  const L = api.C.player.hero.loadout, was = L.armorId;
  await L.equipArmor('pan-3');
  api.C.player.hero.update?.(0);
  api.undo(async () => { await L.equipArmor(was || 'pan-1'); api.C.player.hero.update?.(0); });
  await api.sleep(1500);
};
const r1 = async function world(f, api) {
  const L = api.C.player.hero.loadout, was = L.armorId;
  await L.equipArmor('pan-1');
  api.C.player.hero.update?.(0);
  api.undo(async () => { await L.equipArmor(was || 'pan-1'); api.C.player.hero.update?.(0); });
  await api.sleep(1500);
};
const r2 = async function world(f, api) {
  const L = api.C.player.hero.loadout, was = L.armorId;
  await L.equipArmor('pan-2');
  api.C.player.hero.update?.(0);
  api.undo(async () => { await L.equipArmor(was || 'pan-1'); api.C.player.hero.update?.(0); });
  await api.sleep(1500);
};

export const stagings = {
  F47: { world: r3 }, 'F47-front': { world: r3 }, 'F47-side': { world: r3 }, 'F47-back': { world: r3 }, 'F47-run': { world: r3 }, 'F47-draw': { world: r3 },
  'F47-one': { world: r1 }, 'F47-oneback': { world: r1 }, 'F47-two': { world: r2 }, 'F47-twoback': { world: r2 },
  'F47-post': {
    async world(f, api) {
      const W = api.C.wrongTide;
      if (!W?.stagePost?.()) api.standIn('no Benchmark 2 on this page');
      api.undo(() => W?.unstagePost?.());
      const L = api.C.player.hero.loadout, was = L.armorId;
      await L.equipArmor('pan-3'); api.C.player.hero.update?.(0);
      api.undo(async () => { await L.equipArmor(was || 'pan-1'); api.C.player.hero.update?.(0); });
      await api.sleep(1200);
    },
  },
  F50: {
    async world(f, api) {
      const R = api.C.certs?.rules;
      if (!R) { api.standIn('no certifications on this page'); return; }
      const was = R.serialize();
      R.reset();
      // what a first hour and Benchmark 2 leave: the bob Pried, two benchmarks, the triangle, two sets of bearings, a Peg line
      for (const [a, at] of [['pried', 'bob'], ['triangle', 'T1-T2-T6'], ['unseen', 'peg-line'], ['benchmark', 'bm-01'], ['resection', 'bm-01'], ['benchmark', 'b2'], ['resection', 'b2']]) R.count(a, { at });
      api.undo(() => R.restore(was));
    },
  },
};
