/**
 * The fishing hut lane's frames (Milestone 3, leg 5's 'hand-net'; src/world/sites/fishing-hut.js). Contract: ./index.mjs.
 * Filmed only when named. Lane frames: looked at, never judged against a reference.
 *
 *   F65       the hut from behind her right as she walks up from the stud: the shade, the hung net on its post, the boat
 *             (at cc2c1c6 the lens stood straight behind her, she hid the hut and the subject check refused it; at
 *             54ff777, 11 m out, the hut stood 186 px tall against the subject's 200: 8.5 m out now)
 *   F65-net   closer, from her right: the Hand Net on its peg at the shade's post, at her chest height
 *
 * Staging: the hut is built only in play (hour two's leg 5); here the staging builds it (ctx.hour2.fishingHut.force())
 * and takes it down again afterwards. Brea stands on R8's point (plan.js PLACES.fishingHut), facing the net.
 */
export const lane = 'fishing-hut';

const AT = { en: [-341.5, -190.7] };   // engine (-341.5, 190.7): R8's point, her spot to take the net
const HUT = { name: 'the fishing hut', kind: 'object', object: 'fishing-hut', minPx: 200 };
const NET = { name: 'the Hand Net on its peg', kind: 'object', object: 'hand-net-hung', minPx: 30 };

export const frames = [
  {
    id: 'F65', subjects: [HUT, NET], subject: 'the fishing hut on the Glass from the path up from the stud, late afternoon', in: 'M3',
    hour: 17.0, weather: 'trade', at: AT, bearing: 25,
    camera: { mode: 'orbit', yawRel: 235, dist: 8.5, height: 2.8, target: { fwd: 3.5, side: 0.5, up: 1.2 }, fov: 50 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'lane frame: a Pan House fisher\'s hut (lime-washed cube, violet door frame, palm shade, a net drying on its frame, a tarred boat turned over); the Hand Net hangs on the shade\'s post' },
  },
  {
    id: 'F65-net', subjects: [NET], subject: 'the Hand Net hung on its peg at the shade\'s post, from her right', in: 'M3',
    hour: 17.0, weather: 'trade', at: AT, bearing: 25,
    camera: { mode: 'orbit', yawRel: 235, dist: 3.4, height: 1.7, target: { fwd: 1.1, side: 0.1, up: 1.3 }, fov: 45 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'lane frame: the net reads as a fisher\'s cast net (a bell of cord, sinkers round its hem), not a sack' },
  },
];

const build = {
  world(f, api) {
    const h = api.C.hour2?.fishingHut;
    if (!h) { api.standIn('no ctx.hour2.fishingHut in this build'); return; }
    h.force(true);
    api.undo(() => { h._forced = false; h.dispose(); });
  },
};

export const stagings = { F65: build, 'F65-net': build };
