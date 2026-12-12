/**
 * MILESTONE 4 WAVE 2 "LOOK": MISTFOLD'S TWELVE FINISHED HUTS AND THE FOG HARP (settlements; M4-BRIEFS §3.4 "one hut
 * before twelve", §5 MF1, MF2). Contract: ./index.mjs. Filmed only when named (`film.mjs --only F72-look,F73-look,...`; frame ids must be Fnn-word).
 *
 * Each frame builds the grey blockout (src/world/blockout/index.js) and then the finished pieces
 * (src/world/settlements/mistfold-look.js): the twelve huts (the first one, hut-1 on the street's north edge, copied
 * with small seeded changes), the town piece (foundations into the slope, door steps, four net frames, the goat fold)
 * and the Harp (frame, five cables, five winches). The grey shapes they replace are folded away (hideGreyUnder);
 * everything else stays grey.
 *
 *   F72-look      F72's lens (Mistfold across the ravine, noon): the twelve finished huts, nets and fold
 *   F73-look      F73's lens (the Harp whole, Brea at its foot): the finished Harp
 *   F72-hutdoor, -huteast, -hutsea, -hutwest   a close turntable of the finished hut: four lenses (door 0, south-east 55, sea 180, north-west 225 deg), 8.5 m from its middle, 2.6 m up
 *                 (the door, east, the sea side, west); Brea stands hidden at the hut's middle
 *   F72-hutbrea   Brea beside the door, for size
 *   F72-hutcut   hut 3 from the sea side: the hut lowered into its cut terrace (the finish round)
 *   F72-nets, F72-fold, F72-cistern, F72-work   close looks at a fog-net frame, the goat fold, the Brazier and cistern,
 *                 and Elder Tavo at work at the counter (the parts no frame had checked)
 *   F72-laurel    the forest's one finished patch, close: standing at Mistfold's upper edge, looking south up into the
 *                 laurels (their north faces, with the moss)
 *
 * The finish round (Dec 6 final check) adds, in every frame here: Mistfold's paths as built paths, the baskets' cables,
 * ends and cars as real material (all in the town piece), and the forest's one finished patch of laurels
 * (src/world/cloudline/patch.js) in place of the grey trees there.
 *
 * Places are engine (x, z) in comments; `at.en` is (east, north) = (x, -z). The lenses of F72-look and F73-look are F72's
 * and F73's, unchanged (frozen at the blockout, rule 28).
 */
import { HUTS, HUT_WALL_M, HUT_ROOF_M, NETS, GOAT_FOLD } from '../../../src/world/blockout/places.js';
import { WINCHES, HARP_FRAME, HARP_CABLES } from '../../../src/world/sites/fogharp-layout.js';
import { BASKETS, cableAt, CAR_DROP_M } from '../../../src/world/settlements/mistfold-baskets.js';
import { patchTrees } from '../../../src/world/cloudline/patch.js';

export const lane = 'm4-look';

const HUT_ID = 'hut-1';
const HUT = HUTS.find((h) => h.id === HUT_ID);
const hutShapes = HUTS.map((h) => ({ id: h.id, kind: 'cylinder', x: h.x, z: h.z, r: h.r, h: HUT_WALL_M + HUT_ROOF_M, y0: h.floor }));
const finished = { id: HUT_ID, kind: 'cylinder', x: HUT.x, z: HUT.z, r: HUT.r + 0.35, h: HUT_WALL_M + HUT_ROOF_M, y0: HUT.floor };
const winchShapes = WINCHES.map((w) => ({ id: w.id, kind: 'cylinder', x: w.x, z: w.z, r: 0.7, h: 1.2, y0: w.y }));
const mid = (b) => cableAt(b, b.along);

const look = (extra = {}) => ({ huts: 'all', town: true, harp: true, forest: true, ...extra });
/** the patch's trees as shapes (trunk foot to crown top), for the subject check */
const laurelShapes = (pick) => patchTrees().filter(pick).map((t) => ({ id: t.id, kind: 'cylinder', x: t.x, z: t.z, r: t.crownR * 0.8, h: t.height, y0: t.y }));
const HUT3 = HUTS.find((h) => h.id === 'hut-3');

const TURN = [
  ['F72-hutdoor', 0, 'from the street: the door, its felt curtain and the bench'],
  // (fix round, Dec 5: the east lens stood behind the net frame, which covered half the hut, and the west lens stood
  // against the grey goat fold's wall; each turned toward a clear view)
  ['F72-huteast', 55, 'from the south-east: the fog-net frame beside it'],
  ['F72-hutsea', 180, 'from the sea side (north): the moss side of the wall'],
  ['F72-hutwest', 225, 'from the north-west: the billets and the terrace'],
];

export const FRAMES = Object.freeze([
  {
    id: 'F72-look', subject: 'Mistfold across the ravine: the twelve finished huts, four net frames and the goat fold (wave 2 look)', in: 'M4', hour: 12.0, weather: 'trade',
    at: { en: [150, 268] }, bearing: 92, camera: { mode: 'eye', eye: 9, pitch: -28, fov: 55 }, state: { pose: 'idle', hud: false },
    // (M4 w8, Dec 7: "a brown V near the lens cuts F72-look's top-left corner": a bird of the sky's flock over
    // (140, -170), 113-127 m up, flew its loop 4-16 m from this lens. Eye round: the flock itself now flies east of the
    // town, 55 m or more from every Mistfold and Harp lens (src/world/environment.js); the frame no longer hides it)
    look: look(),
    subjects: [
      { name: 'the finished hut (hut-1)', kind: 'object', object: `mistfold-hut-${HUT_ID}`, minPx: 30, visible: 0.3 },
      { name: 'the 12 huts (>= 10 countable)', kind: 'shapes', min: 10, minPx: 30, shapes: hutShapes },
      { name: 'the net frames (>= 3)', kind: 'shapes', min: 3, minPx: 12, visible: 0.55, shapes: NETS.map((n) => ({ id: n.id, kind: 'cylinder', x: n.x, z: n.z, r: n.w / 2, h: n.h, y0: n.y })) },
      { name: 'the goat fold', kind: 'shapes', min: 1, minPx: 12, visible: 0.55, shapes: [{ id: 'goat-fold', kind: 'cylinder', x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r, h: 1.3 }] },
      { name: 'a basket on its cable', kind: 'shapes', min: 1, minPx: 6, shapes: BASKETS.map((b) => ({ id: b.id, kind: 'cylinder', x: mid(b).x, z: mid(b).z, r: 0.8, h: 1.0, y0: mid(b).y - CAR_DROP_M })) },
      { name: 'the finished laurel patch (>= 6 trees clear of the huts)', kind: 'shapes', min: 6, minPx: 20, shapes: laurelShapes(() => true) },
    ],
    ref: { written: '12 round sod-roofed huts countable, >= 4 net frames, a goat fold, one basket on its cable. Wave 2: all twelve huts finished (round drystone walls going down into the slope, sod roofs, felt doors), four finished net frames, a drystone goat fold. Finish round: the turf laid as uneven sods (no rings), dark seated roof stones, built paths, real basket cables and cars, one patch of finished laurels over the town; the rest of the forest stays grey' },
    note: 'M4 wave 2 look (area B): the first hut copied to twelve',
  },
  {
    id: 'F73-look', subject: 'the Fog Harp, whole, finished, Brea at its foot (wave 2 look)', in: 'M4', hour: 15.0, weather: 'trade',
    at: { en: [176, 225] }, bearing: Math.round(HARP_FRAME.bearing - 90),
    camera: { mode: 'orbit', yawRel: 0, dist: 58, height: 24, target: { fwd: 0, side: 0, up: 11 }, fov: 55 }, state: { pose: 'idle', hud: false },
    look: look(),
    subjects: [
      { name: 'Brea', kind: 'hero', minPx: 20 },
      { name: 'the finished Harp', kind: 'object', object: 'mistfold-harp', minPx: 300, visible: 0.5 },
      { name: 'the five winches (>= 4 in view)', kind: 'shapes', min: 4, minPx: 6, shapes: winchShapes },
      { name: 'the two masts', kind: 'shapes', min: 2, minPx: 40, shapes: [HARP_FRAME.west, HARP_FRAME.east].map((f, i) => ({ id: `mast-${i}`, kind: 'cylinder', x: f.x, z: f.z, r: 1.0, h: HARP_FRAME.beamY - f.y, y0: f.y })) },
      { name: 'the five cables (all countable)', kind: 'shapes', min: 5, minPx: 30, visible: 0.6, shapes: HARP_CABLES.map((c) => ({ id: c.id, kind: 'cylinder', x: c.x, z: c.z, r: 0.09, h: c.y1 - c.y0, y0: c.y0 })) },
    ],
    ref: { written: 'the frame at the ruled 60 m +-2, its cables countable, five winches or their footings in view; a built collector, never a stone gate or a tree. Wave 2: bronze lattice masts and beam, white graduated bands, five bronze cables, five winches' },
    note: 'M4 wave 2 look (area B): the Harp finished; the forest, paths and huts stay grey',
  },
  // (M4 build-out, area B) the baskets MOVE: basket 1, freed after the quest (MF8), on its run across the barranco, filmed
  // from the Harp's side of the floor at two clock times 6 s apart (the same lens), so the car is seen in two places;
  // and the Harp from below, from Mistfold's street: the outline that says what it is (pillar, neck, soundboard, comb)
  // (fix round, the blind judge: "about 96 % sky: two crate-like cars on lines across an empty sky"; the old lens stood on
  // the floor and looked up past the cars at the sky) from the west rim, 4.4 m beside basket 1's west landing, looking
  // DOWN its cable as the car leaves for Mistfold: the cable a leading line, the car against the far slope and the
  // town's sod domes below it. At clocks 18 s and 22 s the car is 21 m and 27 m out (about 220 and
  // 140 px tall at fov 45); a Node check of the island's own ground along the lens puts ground, not sky, behind it.
  // (film at 2d171084: at 22 s the car was 116 px, under the 120 asked: the second still is at 20 s)
  ...[['F72-basketa', 18], ['F72-basketb', 20]].map(([id, t]) => ({
    id, subject: `basket 1 leaving the west landing for Mistfold (clock ${t} s): the car on its cable, moving`, in: 'M4', hour: 15.0, weather: 'trade',
    at: { en: [150.9, 267.1] }, bearing: 115,
    camera: { mode: 'eye', eye: 1.7, pitch: -17, fov: 45 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ hideHer: true, running: ['basket-1'], clock: t }),
    subjects: [{ name: 'basket 1\'s car', kind: 'object', object: 'mistfold-basket-car-basket-1', minPx: 120, visible: 0.5 }],
    ref: { written: 'the brief: a wicker and cane car on an endless cable driven from a hand winch at each end; after the quest the baskets run (MF5, MF8). Fix round: the car against the ground (the far slope, the town), not the sky; at least 120 px; it reads as a basket (dark rim, weave, one coloured cloth)' },
    note: 'M4 build-out (area B): the baskets move',
  })),
  {
    id: 'F73-town', subject: 'the Fog Harp from Mistfold\'s street, looking up the barranco', in: 'M4', hour: 15.0, weather: 'trade',
    at: { en: [222, 261] }, bearing: 235,
    camera: { mode: 'eye', eye: 1.7, pitch: 22, fov: 62 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ hideHer: true, clock: 0 }),
    subjects: [{ name: 'the finished Harp', kind: 'object', object: 'mistfold-harp', minPx: 200, visible: 0.3 }],
    ref: { written: 'the Harp as the town sees it: a built collector over the barranco, a harp\'s outline (pillar and scroll, swan neck, soundboard, a comb of wires); never a gate, a tree or a tower with a glowing core' },
    note: 'M4 build-out (area B): the Harp as a landmark',
  },
  // (M4 w8, R-M4-29: the Harp's kit close, the brief's section 5) the winch where she will work, and the trough the
  // Harp's water runs to; Brea hidden at the lens's foot in each
  {
    id: 'F73-winch', subject: 'a Fog Harp winch close: drum, bar, drip collar, basin, tally board', in: 'M4', hour: 15.0, weather: 'trade',
    at: { en: [172.34, 227.7] }, bearing: 70,
    // (first films: at pitch +6 and -16 the winch, 3.6 m under the eye on the slope, was under the frame) looking down at it
    camera: { mode: 'eye', eye: 1.7, pitch: -34, fov: 60 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ hideHer: true }),
    subjects: [{ name: 'winch 3', kind: 'shapes', min: 1, minPx: 120, visible: 0.4, shapes: winchShapes.filter((w) => w.id === 'winch-3') }],
    ref: { written: 'the brief: a winch at the Harp\'s foot, a bronze drum on laurel trestles with a bar she pumps; the water runs down the cable to a drip collar and into a stone basin; the keepers\' tally board, a grease pot, a spare coil, a number stone' },
    note: 'M4 w8 look (area B): the Harp\'s kit close',
  },
  {
    id: 'F73-trough', subject: 'the Fog Harp from its trough: pipes from the basins, the cables going up into the fog', in: 'M4', hour: 15.0, weather: 'trade',
    // (first films: 4.6 m off, the trough's ends were out of the safe area; straight down the barranco it read as a box
    // on a crest; from its west side a pipe crossed the lens) from its east side, 5 m along the floor and 2 m down it
    // (eye round: at eye height, looking level, the slope stood up like a wall and the paths across it read as ribbons
    // in the air; from 3 m up at 5151c0e6 a pipe still crossed the lens) she stands up the slope beside winch 3's pad
    // and looks down the barranco at the trough on its ledge, Mistfold beyond it (two lenses filmed at 5151c0e6; this
    // one read best)
    at: { en: [179.76, 226.52] }, bearing: 341,
    camera: { mode: 'eye', eye: 1.7, pitch: -30, fov: 62 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ hideHer: true }),
    subjects: [
      { name: 'the trough', kind: 'shapes', min: 1, minPx: 60, visible: 0.4, shapes: [{ id: 'trough', kind: 'cylinder', x: 177.99, z: -231.75, r: 2.4, h: 0.6, y0: 90.2 }] },
      { name: 'winch 3', kind: 'shapes', min: 1, minPx: 40, shapes: winchShapes.filter((w) => w.id === 'winch-3') },
    ],
    ref: { written: 'the brief: the Harp combs water out of the cloud into a trough; before the quest it is out of tune and dry: a dry trough, damp stains, the pipes running down to it' },
    note: 'M4 w8 look (area B): the Harp\'s water works',
  },
  ...TURN.map(([id, yawRel, what]) => ({
    id, subject: `the finished hut, close turntable, ${what}`, in: 'M4', hour: 15.5, weather: 'trade',
    // (minPx is the subject's height in pixels; `visible` the share of its own pixels not hidden by anything else)
    // Brea at the hut's middle (hidden), facing south down to the street: yawRel 0 puts the lens on the street side
    at: { en: [HUT.x, -HUT.z] }, bearing: 180,
    camera: { mode: 'orbit', yawRel, dist: 8.5, height: 2.6, target: { fwd: 0, side: 0, up: 1.9 }, fov: 52 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'the finished hut', kind: 'object', object: `mistfold-hut-${HUT_ID}`, minPx: 300, inLens: 0.55, visible: 0.4 }],
    ref: { written: 'one round drystone hut with a sod roof, felt at the door and under the eave, a fog-net frame beside it, green-grey; the island kit\'s finish (Ninewalls drystone, Saltrow houses)' },
    note: 'M4 wave 2 look (area B): the close turntable of the one finished hut',
  })),
  {
    // Brea 1.8 m east of the door and 1 m out from the wall, facing the street; the lens 8 m south of her, over the street
    id: 'F72-hutbrea', subject: 'Brea beside the finished hut, for size', in: 'M4', hour: 15.5, weather: 'trade',
    at: { en: [HUT.x + 1.8, -(HUT.z + 3.6)] }, bearing: 180,
    camera: { mode: 'orbit', yawRel: 0, dist: 8, height: 2.0, target: { fwd: -3.6, side: -1.8, up: 1.8 }, fov: 52 }, state: { pose: 'idle', hud: false },
    look: look({ harp: false }),
    subjects: [{ name: 'Brea', kind: 'hero', minPx: 150 }, { name: 'the finished hut', kind: 'object', object: `mistfold-hut-${HUT_ID}`, minPx: 300, visible: 0.3 }],
    ref: { written: 'the hut beside her: the door lower than her head is not asked; the wall about her height, the roof\'s top about 2.5x it' },
    note: 'M4 wave 2 look (area B)',
  },
  {
    // the turntable's sea lens, on hut 3 (the hut lowered into its cut: src/world/settlements/mistfold-ground.js)
    id: 'F72-hutcut', subject: 'hut 3 from the sea side, lowered into its cut terrace', in: 'M4', hour: 15.5, weather: 'trade',
    at: { en: [HUT3.x, -HUT3.z] }, bearing: 180,
    camera: { mode: 'orbit', yawRel: 180, dist: 8.5, height: 2.6, target: { fwd: 0, side: 0, up: 1.9 }, fov: 52 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'hut 3', kind: 'object', object: 'mistfold-hut-hut-3', minPx: 250, inLens: 0.5, visible: 0.4 }],
    ref: { written: 'a round drystone hut on the cliff edge, sitting down in the slope: lowered 1 m into a cut with a retaining wall, and on the sea side standing on two ledges of turf held by low stone walls (1.25 m each), the cliff\'s own rock under them; never one tall stone drum' },
    note: 'M4 wave 2 look, finish round (area B)',
  },
  // (M4 w2 look, wave 6 follow-up) the parts of Mistfold no frame had looked at close: a fog-net frame, the goat fold,
  // the Brazier and its cistern, and a person at work (Elder Tavo writing at the counter: the one Fogcatcher built).
  // Brea stands hidden at the lens's foot in each.
  {
    id: 'F72-nets', subject: 'a fog-net frame close, from the street (net 2, between huts 1 and 2)', in: 'M4', hour: 15.5, weather: 'trade',
    at: { en: [210, 262.5] }, bearing: 0,
    camera: { mode: 'eye', eye: 1.7, pitch: -6, fov: 60 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'net frame 2', kind: 'shapes', min: 1, minPx: 120, visible: 0.4, shapes: NETS.filter((n) => n.id === 'net-2').map((n) => ({ id: n.id, kind: 'cylinder', x: n.x, z: n.z, r: n.w / 2, h: n.h, y0: n.y })) }],
    ref: { written: 'a fog-net frame: two laurel poles, a fine grey net bellied by the wind, a gutter under it to a clay jar' },
    note: 'M4 wave 2 look (area B): Mistfold close, never checked before',
  },
  {
    id: 'F72-fold', subject: 'the goat fold close, from the street to its east', in: 'M4', hour: 15.5, weather: 'trade',
    at: { en: [205, 261] }, bearing: 270,
    camera: { mode: 'eye', eye: 2.0, pitch: -14, fov: 55 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'the goat fold', kind: 'shapes', min: 1, minPx: 120, visible: 0.4, shapes: [{ id: 'goat-fold', kind: 'cylinder', x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r, h: 1.3 }] }],
    ref: { written: 'a round drystone goat fold stepping down with the ground, a gate with a wattle hurdle, a stone trough inside' },
    note: 'M4 wave 2 look (area B): Mistfold close, never checked before',
  },
  {
    id: 'F72-cistern', subject: 'the Brazier and its cistern close, at the street\'s east end', in: 'M4', hour: 15.5, weather: 'trade',
    at: { en: [232.5, 264.5] }, bearing: 125,
    camera: { mode: 'eye', eye: 1.8, pitch: -12, fov: 55 }, state: { pose: 'idle', hud: false, hideKit: true },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'the Brazier and the cistern', kind: 'shapes', min: 1, minPx: 80, visible: 0.4, shapes: [{ id: 'brazier', kind: 'cylinder', x: 236.5, z: -261.5, r: 0.6, h: 1.4 }, { id: 'cistern', kind: 'cylinder', x: 238.75, z: -260.2, r: 1.2, h: 1.0 }] }],
    ref: { written: 'Mistfold\'s Brazier (unlit) and the stone cistern beside it on the street' },
    note: 'M4 wave 2 look (area B): Mistfold close, never checked before',
  },
  {
    // Brea (hidden) stands on the street 4.8 m south-south-west of Tavo's counter place (src/world/npc/people/fogcatchers.js
    // tavoPlaces().counter, north of the counter's slab) and the lens is her eye; Tavo stands at his place and turns to
    // her, so he faces the lens across the counter. (Second film at c8447823: an orbit lens behind him put hut 3's cut
    // wall across the whole foreground)
    // (eye round, Dec 6: "Tavo stands still, half hidden behind a counter of clean grey boxes that fill the bottom
    // third") the lens now stands off the counter's east end, so the counter is seen along its length
    // with the work on it (a basket of wool, a jar, a bundle of withies), and Tavo faces his work, not the lens
    id: 'F72-work', subject: 'a person at work: Elder Tavo at the stone counter, seen from its east end', in: 'M4', hour: 15.5, weather: 'trade',
    // (second film: 2.8 m from the counter's end it filled the frame; the next spot stood inside hut 6. Now the lens
    // stands up the street's slope 7 m south-south-east of him, 2.0 m clear of hut 6, and looks down across the
    // counter at him and his work)
    at: { en: [230.0, 253.8] }, bearing: 340,
    camera: { mode: 'eye', eye: 1.6, pitch: -22, fov: 45 },
    state: { pose: 'idle', hud: false, hideKit: true, actors: [{ type: 'person', id: 'tavo', dist: 7.0, side: 0, clip: 'Interact', faceAt: [227.6, 259.4] }] },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'Elder Tavo', kind: 'object', object: 'person-tavo#1', minPx: 150, visible: 0.4 }],
    ref: { written: 'MF1: a street with people at work; only Elder Tavo is built (wave 2), so one person at the counter' },
    note: 'M4 wave 2 look (area B): Mistfold close, never checked before',
  },
  {
    // at Mistfold's upper edge, east of hut 6, in the open ground round it; looking south up into the patch
    id: 'F72-laurel', subject: 'the forest\'s one finished patch: laurels close, their north faces mossed', in: 'M4', hour: 12.0, weather: 'trade',
    // (Dec 6 first take: the lens stood inside the patch's edge, so the trees round it were too tall and too near to
    // fit; it now stands 16-20 m out, on the street by hut 3, and looks up the slope at the patch's first row)
    at: { en: [238, 262] }, bearing: 180,
    camera: { mode: 'eye', eye: 1.7, pitch: 24, fov: 70 }, state: { pose: 'idle', hud: false },
    look: look({ harp: false, hideHer: true }),
    subjects: [{ name: 'the patch\'s first row (>= 3 of the laurels within 20 m)', kind: 'shapes', min: 3, minPx: 120, shapes: laurelShapes((t) => Math.hypot(t.x - 238, t.z + 262) < 20) }],
    ref: { written: 'BRIEF §4 CL2: a laurel of the cloud forest, a dense dark glossy crown on two to four smooth grey-brown stems; moss on the north faces of the bark; <= 12 k triangles. Near trees are meshes, far ones impostors. In the frame: trunks with moss on the side facing the lens (north), crowns closing overhead' },
    note: 'M4 wave 2 look, finish round (area A, the forest\'s one finished example)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/** Build the grey blockout, then the finished hut and Harp over it (self-contained: each hook is serialised on its own). */
const staging = {
  async world(f, api) {
    const C = api.C;
    const want = f.look || look();
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    // the grey stand-in trees (the forest not yet built) are drawn dark grey-green in the look frames: white, they were
    // the brightest thing in F72-look, F72-hutcut and F72-laurel (Dec 6 check w5) and pulled the eye off the finished
    // work. They stay plain stand-ins (no leaves, no bark); only their shade changes, and only in these frames.
    for (const m of B.forest ? [B.forest.solid.material, B.forest.band.material, B.forest.impostors.material] : []) {
      const c = m.color.clone();
      m.color.setRGB(0.16, 0.2, 0.15);
      api.undo(() => m.color.copy(c));
    }
    try {
      const M = await import('/src/world/settlements/mistfold-look.js');
      const L = await M.buildMistfoldLook(C, { huts: want.huts ?? (want.hut ? [want.hut] : []), town: want.town !== false, harp: want.harp });
      api.undo(() => L.dispose());
      const g = M.hideGreyUnder(B, { huts: L.huts.map((h) => h.id), harp: !!want.harp, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
      api.undo(g.undo);
      // (M4 build-out) the baskets: which run (the quest's state), and the clock their cars are placed by (pinned, so
      // the frame is the same every time; F72-look and F73-look pin 0: both baskets stranded, as before the quest)
      if (L.baskets) {
        const S = await import('/src/world/settlements/mistfold-baskets.js');
        for (const id of want.running || []) S.setRunning(id, true);
        api.undo(() => S.resetBaskets());
        L.setBasketClock(want.clock ?? 0);
        window.__mistfoldBaskets = L.baskets.map((c) => ({ id: c.id, running: S.isRunning(c.id), ...c.now, at: c.pivot.position.toArray().map((v) => Math.round(v * 100) / 100) }));
      }
      if (want.forest) {
        const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B });
        api.undo(() => P.dispose());
        window.__laurelPatch = P.stats;
      }
      window.__mistfoldLook = { stats: L.stats, folded: g.folded, hut: L.hut && { id: L.hut.id, x: L.hut.x, y: L.hut.y, z: L.hut.z, yaw: L.hut.yaw }, huts: L.huts.map((h) => ({ id: h.id, y: h.y, s: h.s, roof: h.roof })) };
    } catch (e) { api.standIn(`the finished hut and Harp did not build: ${String(e?.message || e).slice(0, 200)}`); }
    if (want.birds === false && C.environment?.birds) {
      const b = C.environment.birds, v = b.visible;
      b.visible = false; api.undo(() => { b.visible = v; });
    }
    if (want.hideHer && C.player?.model) {
      const m = C.player.model, v = m.visible;
      m.visible = false; api.undo(() => { m.visible = v; });
    }
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
    window.__blockoutStats = B.stats;
  },
};
/** F72-laurel (the forest lane's frame): the frame before must not tint this one (eye round, Dec 6; m4-fog.mjs says why):
 * wait for the engine's colour grade of the hour, solve the light again, bake the sky light (IBL) again. */
const laurelStaging = {
  ...staging,
  async beforeFreeze(f, api) {
    const E = api.C.environment;
    if (!E) return;
    await api.frames?.(32);
    E._lightDirty = true;
    await api.frames?.(2);
    if (typeof E._bakeIBL === 'function') { E._bakeIBL(); await api.frames?.(2); }
  },
};
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, f.id === 'F72-laurel' ? laurelStaging : staging])));
