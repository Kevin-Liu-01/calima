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
 */
export const lane = 'director';

export const FRAMES = Object.freeze([
  {
    id: 'F02-beauty', subject: 'beauty: the Pans at 18:40 from the golden meadow, Brea from behind', in: 'M4', hour: 18.67, weather: 'trade',
    at: { en: [-228, -338] }, bearing: 258, camera: { mode: 'chase', pitch: 3 }, state: { pose: 'idle', hud: false },
    ref: { written: 'a postcard: warm sun low over the Ring, cool violet distance, a gold rim on the meadow and on Brea' },
    note: 'M4 build-out, creative director: F02 one half hour later',
  },
  {
    id: 'F82-beauty', subject: 'beauty: the west wall at golden hour from the bench, a tighter lens', in: 'M4', hour: 18.4, weather: 'trade',
    at: { en: [-300, 112] }, bearing: 90, camera: { mode: 'eye', eye: 8, pitch: 8, fov: 50 }, state: { pose: 'idle', hud: false },
    ref: { written: 'the Flank\'s hero cliff: lit strata in alternating values, the bronze discs catching the sun, the bench dark in front' },
    note: 'M4 build-out, creative director: F82 tighter. At 3 m (filmed at e0083e8d and ef6a70c0) the bench hid the wall',
  },
  {
    id: 'F22-beauty', subject: 'beauty: a Saltrow street at 18:00, the sun on the upper walls', in: 'M4', hour: 18.0, weather: 'trade',
    at: { en: [-290, -252] }, bearing: 40, camera: { mode: 'eye', eye: 1.7, pitch: 4, fov: 55 }, state: { pose: 'idle', hud: false, crowd: true },
    requires: ['saltrow-buildings', 'saltrow-ramp'],
    ref: { written: 'lime-washed walls lit gold above, violet shade on the street, people in it' },
    note: 'M4 build-out, creative director: F22 forty minutes earlier',
  },
]);
