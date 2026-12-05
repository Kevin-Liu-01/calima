/**
 * Rung 4's frames and their stagings (M4 wave 0, debt D2: the Veil). Contract: ./index.mjs.
 *
 *   F48            rung 4 (Veil, Pit Wraps) on the flat studio stage (the F08-F10 stage), three-quarter front: F47's lens,
 *                  so F47-one, F47-two, F47 and F48 are rungs 1, 2, 3 and 4 from one lens, side by side
 *   F48-front / F48-side / F48-back    the same from in front, from her left side, from behind
 *   F48-run / F48-draw                 rung 4 at a run and at full draw (F15's and F16's stagings, as F47's)
 *   F48-crouch                         rung 4 crouched, side-on (the coat's skirts over a bent knee)
 * Each hook puts rung 4 on through armory's own loadout and gives back what she wore.
 */
export const lane = 'm4-rung4';

const STUDIO = { light: 'studio', hour: 13.0, weather: 'trade', at: 'place:openGround', bearing: 180 };
const BODY = (yawRel) => ({ mode: 'orbit', yawRel, dist: 3.6, height: 0.95, target: 'body', fov: 40 });
const REF = { written: 'the armour row\'s fourth figure (the mast and caption masked): a hood over the wrap, a rust face veil, mica goggles, a long black wool coat with a frayed hem; the wrap\'s tail, the stripe and the back carry kept' };
const FIGURE = [{ name: 'Brea, the whole figure', kind: 'hero', minPx: 500, inLens: 0.8 }];
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 250 }];

export const frames = [
  { id: 'F48', subject: 'rung 4 (Veil, Pit Wraps), three-quarter front, flat light', in: 'M4', ...STUDIO, camera: BODY(35), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 wave 0 (D2)' },
  { id: 'F48-front', subject: 'rung 4 from in front, flat light', in: 'M4', ...STUDIO, camera: BODY(0), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 wave 0 (D2)' },
  { id: 'F48-side', subject: 'rung 4 from her left, flat light', in: 'M4', ...STUDIO, camera: BODY(90), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 wave 0 (D2)' },
  { id: 'F48-back', subject: 'rung 4 from behind, flat light', in: 'M4', ...STUDIO, camera: BODY(180), state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 wave 0 (D2)' },
  { id: 'F48-run', subject: 'rung 4 at a run, side-on', in: 'M4', hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: 90, dist: 4.0, height: 1.0, target: 'body', fov: 45 }, state: { pose: 'run', hud: false }, ref: { written: 'the owner\'s bars: running arms fore and aft beside the body; the coat\'s skirts ride the legs and stand clear of the hands' }, note: 'M4 wave 0 (D2), F15\'s staging' },
  { id: 'F48-draw', subject: 'rung 4 at full draw, side-on', in: 'M4', hour: 17.75, weather: 'trade', at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: 90, dist: 3.5, height: 1.3, target: 'body', fov: 42, lensAfterPose: true }, state: { pose: 'draw', hud: false }, ref: { written: 'the owner\'s bars: the draw hand at the cheek OUTSIDE the hood and the veil, the elbow level or back, the bow arm clear' }, note: 'M4 wave 0 (D2), F16\'s staging' },
];
for (const f of frames) f.subjects = f.id === 'F48-run' || f.id === 'F48-draw' ? SCENE : FIGURE;

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, f.id === 'F48-run' || f.id === 'F48-draw' ? 'sim' : 'wall']));

const r4 = async function world(f, api) {
  const L = api.C.player.hero.loadout, was = L.armorId;
  await L.equipArmor('pan-4');
  api.C.player.hero.update?.(0);
  api.undo(async () => { await L.equipArmor(was || 'pan-1'); api.C.player.hero.update?.(0); });
  await api.sleep(1500);
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: r4 }]));
