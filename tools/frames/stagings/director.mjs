/**
 * MILESTONE 4 BUILD-OUT: THE CREATIVE DIRECTOR'S BEAUTY LENSES. Contract: ./index.mjs. Filmed only when named
 * (`film.mjs --only F02-beauty,F82-beauty,F22-beauty`). They are not part of the frozen set and are graded by eye, never by a row.
 *
 * Each one reuses a place that is already staged and proven, and moves only the hour, the lens height or the field of
 * view. The point is the postcard the place can give. The whole game's look (the grade, the hour's light, the haze)
 * is judged on these beside the kept frames:
 *   F02-beauty  the Pans from F02's meadow place at 18:40, when the sun stands lower over the Ring (F02 is 18:15): the
 *         golden-hour hero shot, Brea from behind.
 *   F82-beauty  the west wall from F82's bench at 18:24, the lens at F82's 8 m, 50 deg (F82: 60): the wall fills more of
 *         the frame as a hero cliff (at 3 m the bench's rise hid the whole wall on film).
 *   F22-beauty  Saltrow's main street from F22's lens at 18:00 (F22: 18:40): the sun still on the upper walls, so the street
 *         has lit tops over violet shade.
 * Director fix round (the blind judge's FIX LIST 1 and 3):
 *   F99-look    F99's frozen lens (the glide over the forest, 13:00) on the FINISHED forest, Mistfold and the Harp (area A's
 *         F69-look world): F69, F71, F72, F73 already have their -look twins; F99 had none, so the set showed only grey
 *         lollipop trees there. The frozen F99 stays the blockout's cost record (rule 28).
 *   F82-beauty takes F82's own world hook (m4-blockout.mjs): without it the wall was never built and the lens saw the bare flank.
 *   F72-nomist  F72-look exactly, with the barranco's mist (src/world/settlements/mistfold-mist.js) hidden: an
 *         attribution frame for the hard-edged pale rectangle over Mistfold in F72-look (absent at 73bc08b3).
 */
import { heightAt } from '../../../src/world/island/recipe.js';
import { siteById } from '../../../src/world/island/sites.js';
import { seatTown } from '../../../src/world/settlements/saltrow-layout.js';
import { FRAMES as BLOCKOUT } from './m4-blockout.mjs';
import { FRAMES as LOOK } from './m4-look.mjs';

export const lane = 'director';

// The subjects (Milestone 3 rule 17, EF4: every staging declares them). Each beauty or look lens reuses a place that is
// already staged, so it checks what that place's own frame checks, read from that frame where it has one.
/** a kept frame's own subjects, copied (the frame it twins) */
const twin = (frames, id) => JSON.parse(JSON.stringify(frames.find((f) => f.id === id).subjects));
const ring = siteById('sounding-ring');
/** the main street's two front rows and the guild house at its head, seated on the recipe's ground (saltrow.js's way) */
const street = new Set(['l1', 'l2', 'l3', 'l4', 'r1', 'r2', 'r3', 'r4', 'guild']);
const streetHouses = seatTown(heightAt).buildings.filter((b) => street.has(b.id))
  .map((b) => ({ id: b.id, kind: 'cylinder', x: +b.x.toFixed(2), z: +b.z.toFixed(2), r: +(Math.min(b.w, b.d) / 2).toFixed(2), h: b.h, y0: +b.y.toFixed(2) }));

export const FRAMES = Object.freeze([
  {
    id: 'F02-beauty', subject: 'beauty: the Pans at 18:40 from the golden meadow, Brea from behind', in: 'M4', hour: 18.67, weather: 'trade',
    at: { en: [-228, -338] }, bearing: 258, camera: { mode: 'chase', pitch: 3 }, state: { pose: 'idle', hud: false },
    // F02's own subjects (subjects.mjs): Brea, the sun's disc and the Sounding Ring, on F02's lens half an hour later
    subjects: [
      { name: 'Brea', kind: 'hero', minPx: 80 },
      { name: 'the sun\'s disc', kind: 'sun' },
      { name: 'sounding-ring', kind: 'shapes', minPx: 4, inLens: 0.6, shapes: [{ id: 'sounding-ring', kind: 'cylinder', x: +ring.x.toFixed(2), z: +ring.z.toFixed(2), r: 25, h: 6, onGround: true }] },
    ],
    ref: { written: 'a postcard: warm sun low over the Ring, cool violet distance, a gold rim on the meadow and on Brea' },
    note: 'M4 build-out, creative director: F02 one half hour later',
  },
  {
    id: 'F82-beauty', subject: 'beauty: the west wall at golden hour from the bench, a tighter lens', in: 'M4', hour: 18.4, weather: 'trade',
    at: { en: [-300, 112] }, bearing: 90, camera: { mode: 'eye', eye: 8, pitch: 8, fov: 50 }, state: { pose: 'idle', hud: false },
    // F82's own subjects (m4-blockout.mjs): the Flank's ground and rock bands 2 to 6 of the wall, from F82's bench
    subjects: twin(BLOCKOUT, 'F82'),
    ref: { written: 'the Flank\'s hero cliff: lit strata in alternating values, the bronze discs catching the sun, the bench dark in front' },
    note: 'M4 build-out, creative director: F82 tighter. At 3 m (filmed at e0083e8d and ef6a70c0) the bench hid the wall',
  },
  {
    id: 'F22-beauty', subject: 'beauty: a Saltrow street at 18:00, the sun on the upper walls', in: 'M4', hour: 18.0, weather: 'trade',
    at: { en: [-290, -252] }, bearing: 40, camera: { mode: 'eye', eye: 1.7, pitch: 4, fov: 55 }, state: { pose: 'idle', hud: false, crowd: true },
    requires: ['saltrow-buildings', 'saltrow-ramp'],
    // the street's houses (its two front rows and the guild house at its head: >= 6 in the lens) and F22's own people
    subjects: [
      { name: 'the main street\'s houses (>= 6)', kind: 'shapes', min: 6, minPx: 30, shapes: streetHouses },
      { name: '2 people', kind: 'people', min: 2, minPx: 30 },
    ],
    ref: { written: 'lime-washed walls lit gold above, violet shade on the street, people in it' },
    note: 'M4 build-out, creative director: F22 forty minutes earlier',
  },
  {
    id: 'F99-look', subject: 'the glide\'s view over the finished forest (F99\'s frozen lens)', in: 'M4', hour: 13.0, weather: 'trade',
    at: { en: [-8.5, 286.2] }, bearing: 245, camera: { mode: 'eye', eye: +(205 - heightAt(-8.5, -286.2)).toFixed(1), pitch: -25, fov: 60 }, state: { pose: 'idle', hud: false },
    // F99's frozen subjects (m4-blockout.mjs): the canopy under the glide, on the same lens
    subjects: twin(BLOCKOUT, 'F99'),
    ref: { written: 'dark glossy laurel crowns in stands of different greens and heights down the slope, the fog belt among them, the sea beyond' },
    note: 'M4 build-out, creative director fix round: F99 on the finished forest (judged by eye)',
  },
  {
    id: 'F72-nomist', subject: 'F72-look with the barranco mist hidden (attribution of the pale rectangle)', in: 'M4', hour: 12.0, weather: 'trade',
    at: { en: [150, 268] }, bearing: 92, camera: { mode: 'eye', eye: 9, pitch: -28, fov: 55 }, state: { pose: 'idle', hud: false },
    // F72-look's own subjects (m4-look.mjs): the same lens and world, only the mist hidden
    subjects: twin(LOOK, 'F72-look'),
    ref: { written: 'F72-look with no pale straight-edged veil over the huts' },
    note: 'M4 build-out, creative director fix round: an attribution frame, not a look frame',
  },
]);

export const STAGED = { 'F99-look': 'wall', 'F72-nomist': 'wall', 'F82-beauty': 'wall' };

/** F99-look: area A's own world for its look frames (the finished forest, Mistfold and the Harp), reused as it is. */
const forestLook = {
  async world(f, api) {
    const S = (await import('/tools/frames/stagings/m4-cloudline.mjs')).STAGINGS['F69-look'];
    await S.world(f, api);
  },
  async beforeFreeze(f, api) {
    const S = (await import('/tools/frames/stagings/m4-cloudline.mjs')).STAGINGS['F69-look'];
    await S.beforeFreeze(f, api);
  },
};
/** F72-nomist: area B's F72-look world, then the barranco mist hidden. */
const noMist = {
  async world(f, api) {
    const S = (await import('/tools/frames/stagings/m4-look.mjs')).STAGINGS['F72-look'];
    await S.world({ ...f, look: { huts: 'all', town: true, harp: true, forest: true } }, api);
    const hid = [];
    api.C.scene.traverse((o) => { if (o.name === 'mistfold-barranco-mist' && o.visible) { o.visible = false; hid.push(o); } });
    api.undo(() => { for (const o of hid) o.visible = true; });
    window.__directorNoMist = hid.length;
  },
};
/** F82-beauty: F82's own world (the Flank's wall and bench are built only by its staging; without it, at 1f7ea0fc..7761809d,
 * the lens saw the caldera's bare flank). */
const flankWall = {
  async world(f, api) {
    const S = (await import('/tools/frames/stagings/m4-blockout.mjs')).STAGINGS.F82;
    await S.world(f, api);
  },
};
export const STAGINGS = Object.freeze({ 'F99-look': forestLook, 'F72-nomist': noMist, 'F82-beauty': flankWall });
