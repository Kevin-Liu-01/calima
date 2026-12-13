/**
 * Area C's frames (people; M4-BRIEFS §3.3, §6): Elder Tavo, the first Fogcatcher, shown alone before any other.
 * Merged by ./index.mjs; filmed only when named (`film.mjs --only F77,F77-front,...`).
 *
 *   F77         Tavo beside Brea at 3 m (the brief's frame; staged as F20 stages Ansel and F37 stages Oro): golden 17:30,
 *               on Mistfold's street (bible E 214, N 261), she faces south, the lens 4 m in front of her looking north
 *               up the street's sea side (huts 1 and 2, the net frames), Tavo 3 m to her left facing the lens. The
 *               finished Mistfold (m4-look's build) stands round them
 *   F77-front, F77-quarter, F77-side, F77-back   a close turntable of Tavo alone (she is hidden), 3.2 m off, at 15:30
 *   F77-face    his face, 1 m off, a little to his left; he is moved so his head (not his feet) is on the lens's mark,
 *               so the face sits in the middle of the frame however far his stoop carries it forward
 *   F77-profile his face in profile from his left, 1 m off, his head on the mark as in F77-face
 *   F77-hands   his right hand at his side, 0.55 m off from his right, the back of the hand and the knuckles; he is moved so
 *               the hand (not his feet) is on the lens's mark and the lens is aimed at the hand's own height
 *
 * The world hook builds the grey blockout and the finished Mistfold over it (the m4-look lane's own calls), then for the
 * turntable stands Tavo where she stands, turned the way she faces. Each hook is serialised on its own.
 *
 * (M4 wave 18, "other characters should get Brea's level of detail") Guild Matron Ansel, the person a New Game sees most
 * after her own face (the first quest's giver: the pan, "tell Ansel", the return), gets the same close lenses at Saltrow's
 * rest spot, where F20 films her beside Brea: F20-front, F20-face, F20-profile, F20-hands (no Mistfold built; the island
 * as the game stands it). F20-hands films her right hand at her side in the cast's plain idle (her own idle folds her arms).
 */
export const lane = 'people';

const AT = { en: [214, 261] };
const BEARING = 180;
const look = { huts: 'all', town: true, harp: false };
const turn = (id, yawRel, what, cam, bars = { minPx: 200, inLens: 0.5, visible: 0.6 }) => ({
  id, subject: `Elder Tavo, close turntable: ${what}`, in: 'M4', hour: 15.5, weather: 'trade', at: AT, bearing: BEARING,
  camera: { mode: 'orbit', yawRel, ...cam }, state: { pose: 'idle', hud: false, hideKit: true },
  look: { ...look, hideHer: true, tavo: true },
  subjects: [{ name: 'Elder Tavo', kind: 'object', object: 'person-tavo-turn', ...bars }],
  ref: { written: 'Elder Tavo (written target): a man past seventy, a little bent, a long narrow face, a high hooked nose, a short white beard and white brows under a green-grey felt wrap; a long green-grey felt robe-vest with an embroidered front panel (gold-ochre ticks, upright rain dashes, a field of net mesh), a sheepskin over the shoulders, a laurel-green sash with one small violet end, a field-book satchel, a netting needle in the sash; knotted, callused hands. Against PEOPLE\'s Elder (masked): the construction, not the colours.' },
  note: 'M4 wave 2 (area C): Tavo first, alone',
});

const FRAME_LIST = [
  {
    id: 'F77', subject: 'Elder Tavo beside Brea at 3 m', in: 'M4', hour: 17.5, weather: 'trade', at: AT, bearing: BEARING,
    camera: { mode: 'orbit', yawRel: 0, dist: 4.0, height: 1.7, target: { fwd: 0, side: 1.5, up: 1.05 }, fov: 42 },
    state: { pose: 'idle', hud: false, actors: [{ type: 'person', id: 'tavo', dist: 3, side: 90, face: 'camera', clip: 'Idle_Loop' }] },
    look,
    subjects: [{ name: 'Brea', kind: 'hero', minPx: 200 }, { name: 'Elder Tavo', kind: 'object', object: 'person-tavo#1', minPx: 200, visible: 0.6 }],
    ref: { crops: ['people-lineup'], written: 'Elder Tavo beside Brea at 3 m: two faces, no two alike by the landmark measure; his clothes green-grey felt with violet only as a small accent (Brea\'s violet area 5x his or more); his age in his face and how he stands' },
    note: 'M4 wave 2 (area C): staged as F20 and F37, on Mistfold\'s street with the finished huts round them',
  },
  turn('F77-front', 0, 'from the front', { dist: 3.2, height: 1.35, target: { fwd: 0, side: 0, up: 0.95 }, fov: 40 }),
  turn('F77-quarter', 40, 'three-quarter, his left', { dist: 3.2, height: 1.35, target: { fwd: 0, side: 0, up: 0.95 }, fov: 40 }),
  turn('F77-side', 90, 'from his left side', { dist: 3.2, height: 1.35, target: { fwd: 0, side: 0, up: 0.95 }, fov: 40 }),
  turn('F77-back', 180, 'from behind', { dist: 3.2, height: 1.35, target: { fwd: 0, side: 0, up: 0.95 }, fov: 40 }),
  // (a close-up holds a small share of the whole body: at 91b4bf2e the face had 12 % of it in the lens, the hand 2 %, and the
  //  default bar of 50 % refused both. The bar here is that share, with the screen box at least the frame's height)
  // (F77-face at be197ee0: the top of his head cut off and the face off to one side: his stoop carries the head about 0.1 m
  //  in front of his feet, and the lens aimed above his feet. Now the head is put on the mark; the lens 1.0 m off, a little
  //  wider, aimed at the middle of the face)
  { ...turn('F77-face', 20, 'his face', { dist: 1.0, height: 1.6, target: { fwd: 0, side: 0, up: 1.56 }, fov: 34 }, { minPx: 400, inLens: 0.08, visible: 0.6 }), look: { ...look, hideHer: true, tavo: true, centreHead: true } },
  // (M4 w5 look) Brea's face at F77-face's own lens (1.0 m, 20 deg to her left, 1.6 m up, aimed 1.56 m up, fov 34), so the two
  // faces are judged side by side at one lens: his detail against hers
  { ...turn('F77-breaface', 20, 'Brea\'s face at F77-face\'s lens', { dist: 1.0, height: 1.6, target: { fwd: 0, side: 0, up: 1.56 }, fov: 34 }), subject: 'Brea\'s face at the lens of F77-face (for side by side with Elder Tavo)', look: { ...look }, subjects: [{ name: 'Brea', kind: 'hero', minPx: 400, inLens: 0.08, visible: 0.6 }], ref: { written: 'Brea\'s face, the level of detail Elder Tavo is judged against' } },
  // his profile, 1 m off from his left: the hooked nose and the beard's line (the turntable's side view is 3.2 m off, where his
  // nose is a few pixels)
  { ...turn('F77-profile', 90, 'his face in profile', { dist: 1.0, height: 1.6, target: { fwd: 0, side: 0, up: 1.56 }, fov: 34 }, { minPx: 400, inLens: 0.08, visible: 0.6 }), look: { ...look, hideHer: true, tavo: true, centreHead: true } },
  // (F77-hands at be197ee0: mostly robe, the satchel over the right hand. The satchel now hangs behind the hip; the lens is
  //  closer and aimed at the hand)
  // (M4 w15 round 2: at 24c730a4 the lens framed his hip and robe with only the side of the hand at the top edge, from the
  //  thumb's side, so the hand read as a thin grey glove. Now the hand itself is put on the mark (centreHand, as F77-face puts
  //  the head there), the lens is aimed at its height and looks from his right, a little in front, at the back of the hand:
  //  the knuckles, the nails and the tendons)
  { ...turn('F77-hands', -70, 'his right hand at his side', { dist: 0.55, height: 0.95, target: { fwd: 0, side: 0, up: 0.9 }, fov: 30 }, { minPx: 400, inLens: 0.015, visible: 0.5 }), look: { ...look, hideHer: true, tavo: true, centreHand: true } },
];

/** (wave 18) Ansel's close lenses, at Saltrow's rest spot (F20's place), 15:30 */
const anselLook = { mistfold: false, hideHer: true, person: 'guild-matron', personId: 'ansel-turn', clip: 'Idle_FoldArms_Loop' };
const anselTurn = (id, yawRel, what, cam, bars = { minPx: 200, inLens: 0.5, visible: 0.6 }, look = {}) => ({
  id, subject: `Guild Matron Ansel, close: ${what}`, in: 'M4', hour: 15.5, weather: 'trade', at: 'rest', bearing: 200,
  camera: { mode: 'orbit', yawRel, ...cam }, state: { pose: 'idle', hud: false, hideKit: true },
  look: { ...anselLook, ...look },
  subjects: [{ name: 'Guild Matron Ansel', kind: 'object', object: 'person-ansel-turn', ...bars }],
  ref: { written: 'Guild Matron Ansel (written target): a woman in her sixties, the Pan Houses\' salt-white linen wrap over grey hair, an oatmeal robe-vest over a salt-white shirt, an orchil band; her face, hair and hands at the level of detail of Elder Tavo (F77-face, F77-profile, F77-hands): skin that folds, brows of hair, hands with knuckles and nails.' },
  note: 'M4 wave 18 (people): the next person after Tavo to Brea\'s level',
});
FRAME_LIST.push(
  anselTurn('F20-front', 0, 'from the front', { dist: 3.0, height: 1.3, target: { fwd: 0, side: 0, up: 0.92 }, fov: 40 }),
  anselTurn('F20-face', 20, 'her face', { dist: 1.0, height: 1.55, target: { fwd: 0, side: 0, up: 1.52 }, fov: 34 }, { minPx: 400, inLens: 0.08, visible: 0.6 }, { centreHead: true }),
  anselTurn('F20-profile', 90, 'her face in profile', { dist: 1.0, height: 1.55, target: { fwd: 0, side: 0, up: 1.52 }, fov: 34 }, { minPx: 400, inLens: 0.08, visible: 0.6 }, { centreHead: true }),
  // (filmed at 0be746cb and d942eac3 in her fold-armed idle the hand lay tucked against her arm, and the lens saw her forearm
  //  and sleeve.) Her right hand at her side in the cast's plain idle, as F77-hands films Tavo's: 0.55 m off from her right,
  //  a little in front, the back of the hand and the knuckles
  anselTurn('F20-hands', -70, 'her right hand at her side', { dist: 0.55, height: 0.95, target: { fwd: 0, side: 0, up: 0.9 }, fov: 30 }, { minPx: 400, inLens: 0.015, visible: 0.5 }, { centreHand: true, clip: 'Idle_Loop' }),
);

/*
 * (M4 w21, R-M4-80) the eyes in the sun. At 23a0b75d one F20-face film in four drew Ansel's left eye as a milky ball: there the
 * sun reached that eye (her lid above it lit too), where in the other films her own shadow proxy's brow kept it in shade. These
 * lenses take the face's own shadow away (look.eyeSun: the person's shadow proxy, or Brea's casters, off for the frame), so the
 * sun is on both eyes every time: F20-facesun, F77-facesun and F77-breafacesun at their faces' own lenses. look.eyeTerms
 * (a probe only) sets the person's skin-look uniforms for the frame (skinLook.js skinLookUniforms), to say which term draws it.
 */
const sunLens = (base, id, extra = {}) => ({ ...base, id, subject: `${base.subject} (the sun on the eyes: the face's own shadow off)`, look: { ...base.look, eyeSun: true, ...extra }, note: 'M4 w21 (R-M4-80): the eyes in direct sun' });
const byId = (id) => FRAME_LIST.find((f) => f.id === id);
FRAME_LIST.push(
  sunLens(byId('F20-face'), 'F20-facesun'),
  sunLens(byId('F20-face'), 'F20-facesuna', { eyeTerms: { calLobeK: 0 } }),
  sunLens(byId('F20-face'), 'F20-facesunb', { eyeTerms: { calSkinK: 0 } }),
  sunLens(byId('F20-face'), 'F20-facesunc', { eyeTerms: { calSkyK: 0, calWinK: 0 } }),
  sunLens(byId('F77-face'), 'F77-facesun'),
  sunLens(byId('F77-breaface'), 'F77-breafacesun'),
  // (probe only) F20-face with a fine grid for the eyes' probe round the head turn where 06f76396 drew the milky eye
  // (yaw +1.5, pitch +4.5 there): the coarse grid's whole range in 0.5 deg steps (925 turns)
  { ...byId('F20-face'), id: 'F20-faceprobe', look: { ...byId('F20-face').look, eyeGrid: { yaw: [-9, 9, 0.5], pitch: [-6, 6, 0.5] } }, note: 'M4 w21 (R-M4-80): the eyes probe\'s fine grid' },
);

/*
 * (M4 w22, "other characters should get Brea's level of detail") Brea at the people's own close lenses, so each of them is
 * judged beside her at one lens, one place and one light: F20-brea* at Ansel's (Saltrow's rest spot, 15:30), F77-brea* at
 * Tavo's (Mistfold, 15:30; F77-breaface already films her face there). Her kit is hidden and her head does not follow the
 * lens (camera.lookAt 'off'). look.breaMark puts the lens where the person's lens stands from the person's head or right
 * hand: the person is moved so that point is on the mark, but the lens orbits her own place, so the hook reads her head (or
 * the middle of the back of her right hand) and turns the orbit's yaw, distance and aim so the lens stands at the same
 * offset from it as from theirs.
 */
const breaAt = (base, id, mark) => ({
  ...base, id, subject: `Brea at the lens of ${base.id} (for side by side)`,
  camera: { ...base.camera, lookAt: 'off' },
  look: { mistfold: base.look?.mistfold, huts: base.look?.huts, town: base.look?.town, harp: base.look?.harp, breaMark: mark || null },
  subjects: [{ name: 'Brea', kind: 'hero', minPx: mark ? 400 : 200, ...(mark === 'hand' ? { inLens: 0.015, visible: 0.5 } : mark ? { inLens: 0.08, visible: 0.6 } : {}) }],
  ref: { written: `Brea at ${base.id}'s lens: the level of detail the person filmed there is judged against` },
  note: 'M4 w22 (people): Brea beside the people at their own lenses',
});
FRAME_LIST.push(
  breaAt(byId('F20-front'), 'F20-breafront'),
  breaAt(byId('F20-face'), 'F20-breaface', 'head'),
  breaAt(byId('F20-profile'), 'F20-breaprofile', 'head'),
  breaAt(byId('F20-hands'), 'F20-breahands', 'hand'),
  breaAt(byId('F77-front'), 'F77-breafront'),
  breaAt(byId('F77-profile'), 'F77-breaprofile', 'head'),
  breaAt(byId('F77-hands'), 'F77-breahands', 'hand'),
);

/*
 * (M4 side run, the people's eyes: "the whites still read tan/brass, with a metallic sheen", wave 23 final; the director's row 16:
 * wet eyes) the eye lenses: each person's face at 1 m (the face lens) and at 3 m (a conversation's distance, F21's fov 30), at
 * golden hour (18:15) and at noon (12:30), the head on the mark. Guild Matron Ansel and two callings, the Healer (Lantern-Keeper
 * Mise) and the Trader (the second Salt Porter, under his palm hat: the eyes in a hat's shade), at Saltrow's rest spot; Elder
 * Tavo on Mistfold's street. Ids: F20-eye<h>, F20-eyefar<h>, F77-eye<h>, F77-eyefar<h>, F21-healer<h>,
 * F21-healerfar<h>, F21-trader<h>, F21-traderfar<h> (<h> gold or noon). Read by the sclera probe (tools/build/recipes/people/sclera-probe-page.mjs).
 */
const GOLD = 18.25, NOON = 12.5;
const EYE_FACE = { dist: 1.0, height: 1.55, target: { fwd: 0, side: 0, up: 1.52 }, fov: 34 };
const EYE_FAR = { dist: 3.0, height: 1.58, target: { fwd: 0, side: 0, up: 1.52 }, fov: 30 };
const FACE_BARS = { minPx: 400, inLens: 0.08, visible: 0.6 }, FAR_BARS = { minPx: 300, inLens: 0.2, visible: 0.6 };
const eyeLens = (base, id, hour, cam, bars, extra = {}) => ({
  ...base, id, hour, subject: `${base.subject.replace(/: .*$/, '')}: the eyes, ${cam.dist > 2 ? '3 m' : '1 m'} at ${hour === GOLD ? 'golden hour' : 'noon'}`,
  camera: { mode: 'orbit', yawRel: 20, ...cam }, look: { ...base.look, centreHead: true, ...extra.look },
  subjects: base.subjects.map((x) => ({ ...x, ...bars, ...(extra.object ? { name: extra.name, object: extra.object } : {}) })),
  ...(extra.ref ? { ref: extra.ref } : {}),
  note: 'M4 side run (people\'s eyes): soft off-white whites, a small wet highlight, an iris that reads at 3 m',
});
const CALLINGS = [
  // (up: the lens's aim and height raised by the person's own eye height over Ansel's, read off the first film at ad40e60a:
  //  at Ansel's 1.52 m the Trader's eyes sat at the frame's top edge, 0.115 m over hers; the Healer's 0.047 m)
  { tag: 'healer', person: 'lantern-keeper', name: 'the Healer (Lantern-Keeper Mise)', up: 0.047 },
  { tag: 'trader', person: 'salt-porter-2', name: 'the Trader (the second Salt Porter)', up: 0.115 },
];
const raise = (cam, up) => ({ ...cam, height: +(cam.height + up).toFixed(3), target: { ...cam.target, up: +(cam.target.up + up).toFixed(3) } });
for (const [h, ht] of [[GOLD, 'gold'], [NOON, 'noon']]) {
  FRAME_LIST.push(
    eyeLens(byId('F20-face'), `F20-eye${ht}`, h, EYE_FACE, FACE_BARS),
    eyeLens(byId('F20-face'), `F20-eyefar${ht}`, h, EYE_FAR, FAR_BARS),
    eyeLens(byId('F77-face'), `F77-eye${ht}`, h, { ...EYE_FACE, height: 1.6, target: { fwd: 0, side: 0, up: 1.56 } }, FACE_BARS),
    eyeLens(byId('F77-face'), `F77-eyefar${ht}`, h, { ...EYE_FAR, height: 1.62, target: { fwd: 0, side: 0, up: 1.56 } }, FAR_BARS),
  );
  for (const c of CALLINGS) {
    const more = { look: { person: c.person, personId: `${c.tag}-turn`, clip: 'Idle_Loop' }, name: c.name, object: `person-${c.tag}-turn`,
      ref: { written: `${c.name}: the eyes soft off-white whites in sun and shade (no metal, no brass, no glint smear), a small wet highlight, an iris that reads at 3 m; the skin in Brea's range` } };
    FRAME_LIST.push(
      { ...eyeLens(byId('F20-face'), `F21-${c.tag}${ht}`, h, raise(EYE_FACE, c.up), FACE_BARS, more), subject: `${c.name}: the eyes, 1 m at ${ht === 'gold' ? 'golden hour' : 'noon'}` },
      { ...eyeLens(byId('F20-face'), `F21-${c.tag}far${ht}`, h, raise(EYE_FAR, c.up), FAR_BARS, more), subject: `${c.name}: the eyes, 3 m at ${ht === 'gold' ? 'golden hour' : 'noon'}` },
    );
  }
  // Brea at the face lens in the same light, for the skin's range (skin-tone.mjs --frames)
  FRAME_LIST.push(breaAt(byId(`F20-eye${ht}`), `F20-breaeye${ht}`, 'head'));
}

/*
 * (M4 build-out 4, behaviour) people at their day's work, with her there:
 *   F77-mend  Elder Tavo knelt at the goat fold's wall (his day's 'fold' step: fogcatchers.js tavoPlaces().mend, facing the
 *             fold's middle, Fixing_Kneeling), Brea standing on the street 3 m off on his right, facing him; his head turned
 *             up to her (the head look: she is in front of him and inside 5.5 m). The lens behind her right shoulder, 16:12
 *   F80       a Leveler on a pegged line ahead of a Screed (the brief's frame, sim time): the Muster's look (area D) built;
 *             the Levelers' own system (src/world/npc/people/levelers/) run on a fixed 1/30 s clock from its first frame
 *             to the first moment Leveler 1 walks line-2 back west toward her, its staff planted and its hood on her; a
 *             Screed held on the line 11 m behind it. Brea 1.4 m south of the line near its west end, facing east along it;
 *             the lens low behind her left shoulder, 17:42, the sun at its back
 */
FRAME_LIST.push(
  {
    id: 'F77-mend', subject: 'Elder Tavo at his work (knelt at the goat fold\'s wall), his head turned up to Brea 3 m off', in: 'M4', hour: 16.2, weather: 'trade',
    // (fix round after the eye judge at 4606ad3d: he was a grey sack from behind in the bottom-right corner, his legs cut,
    //  4-5 m off and 1.5 m below her on the slope, she turned to the wall, the light grey-violet at 17:30 with the
    //  caldera's shadow on the village. Now she stands on the street 3.0 m from him, 75 deg to his right off his work
    //  (fogcatchers.js tavoPlaces().mend), on ground 0.19 m under his (recipe heightAt; the first try, on his left, stood
    //  her 1.53 m above him and the lens lost him under the frame's foot: ef569ac2 164 px, a1ee44f9 90 px), facing him
    //  (bearing 185); the lens behind her right shoulder, clear of hut-1 (4.4 m) and the fold (5.4 m), aimed between the
    //  two: she on the left, he knelt whole right of the middle, his face turned up to her; 16:12, the sun from the right)
    at: { en: [200.66, 263.57] }, bearing: 185,
    camera: { mode: 'orbit', yawRel: -155, dist: 3.0, height: 1.5, target: { fwd: 2.6, side: 0.2, up: 0.85 }, fov: 30 },
    state: { pose: 'idle', hud: false }, look: { ...look, mend: true },
    subjects: [{ name: 'Brea', kind: 'hero', minPx: 150 }, { name: 'Elder Tavo', kind: 'object', object: 'person-tavo-mend', minPx: 200, visible: 0.6 }],
    ref: { written: 'an old man knelt at a drystone fold wall, his hands at the stones, his head turned up to a woman standing near: work, then attention; no stare, no weapon, no hand above the shoulder' },
    note: 'M4 build-out 4 (area C, behaviour): his day\'s work and his look at her',
  },
  {
    id: 'F80', subject: 'a Leveler on a pegged line ahead of a Screed, its hood turned to Brea', in: 'M4', hour: 17.7, weather: 'trade',
    // (fix round after the eye judge at 4606ad3d: into the sun the Leveler was a 166 px black shape half behind her bow, the
    //  Screed beside it and winning the frame, the lamp lost in the canopy. Now the Leveler walks line-2 back west toward
    //  her (its second pass), the Screed 11 m behind it on the same line; she stands 1.4 m south of line-2 near its west
    //  end, facing east up the line; the lens low behind her left shoulder (between her and the line), the sun at its
    //  back: the Leveler large, front-lit, on the line's pegs, its lamp above the Screed's back against the east sky)
    at: { en: [-302.5, 144.6] }, bearing: 90,
    camera: { mode: 'orbit', yawRel: 166, dist: 3.0, height: 1.0, target: { fwd: 5.0, side: 0.95, up: 1.45 }, fov: 36 },
    state: { pose: 'idle', hud: false }, look: { muster: true },
    subjects: [{ name: 'Brea', kind: 'hero', minPx: 150 }, { name: 'the Leveler on line-2', kind: 'object', object: 'm4-leveler-leveler-1', minPx: 300, inLens: 0.9 }],
    ref: { written: 'hood, blank kaolin mask, black cloak, banded sash, banded staff with one lamp; no weapon in any hand; stride marks at 0.80 m (the pegs); a Screed behind it on the line; banded tripods' },
    note: 'M4 build-out 4 (area C, behaviour): the Leveler figure in the bible\'s colours (pleated cloak and mantle, hood, kaolin mask, sash, banded staff, one lamp); sim moment from its own day',
  },
);

export const FRAMES = Object.freeze(FRAME_LIST);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

const staging = {
  async world(f, api) {
    const C = api.C;
    const want = f.look || {};
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    // (wave 18) Ansel's lenses stand in the island as the game stands it, not in Mistfold
    if (want.mistfold !== false) try {
      const M = await import('/src/world/settlements/mistfold-look.js');
      const L = await M.buildMistfoldLook(C, { huts: want.huts ?? [], town: want.town !== false, harp: !!want.harp });
      api.undo(() => L.dispose());
      // (the grey trail decks and basket stand-ins go where the town builds its paths and baskets, as m4-look's frames do: at
      //  be197ee0 a wide untextured grey deck stood behind him in 5 of 7 frames)
      const g = M.hideGreyUnder(B, { huts: L.huts.map((h) => h.id), harp: !!want.harp, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
      api.undo(g.undo);
      window.__tavoGrey = g.folded;
      // (R-M4-18, the m4 look lane's one-call change) the finished laurel forest in place of the grey stand-in trees
      const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B });
      api.undo(() => P.dispose());
    } catch (e) { api.standIn(`the finished Mistfold did not build: ${String(e?.message || e).slice(0, 200)}`); }
    if (want.hideHer && C.player?.model) {
      const m = C.player.model, v = m.visible;
      m.visible = false; api.undo(() => { m.visible = v; });
    }
    // (M4 w21) Brea's face in the sun: her casters off for the frame
    if (want.eyeSun && !want.hideHer && C.player?.model) {
      const was = [];
      C.player.model.traverse((o) => { if (o.isMesh && o.castShadow) { was.push(o); o.castShadow = false; } });
      api.undo(() => { for (const o of was) o.castShadow = true; });
    }
    if (want.tavo || want.person) {
      try {
        const b = (api.bearing * Math.PI) / 180, yaw = Math.atan2(Math.sin(b), -Math.cos(b));
        const who = want.person || 'tavo';
        const q = await C.people.spawn(who, { x: api.rec.x, z: api.rec.z, yaw, seed: 7, id: want.personId || 'tavo-turn' });
        q.setPosition?.(api.rec.x, api.rec.z);
        q.yaw = yaw; q.group.rotation.y = yaw; q.look = false;
        // he stands where she stands (the lens orbits her place): his body collider would push her hidden body 0.9 m off it and
        // the lens with her (F77-face at 3b7ee743 filmed the street past his shoulder). The frame takes his collider away
        if (q.colliderId >= 0) { try { C.collision?.unregister(q.colliderId); } catch (e) { /* gone */ } q.colliderId = -1; q.collider = null; }
        q.play(want.clip || 'Idle_Loop', { fade: 0, offset: 0.25 });
        api.undo(() => { try { C.people.despawn(q); } catch (e) { /* gone */ } });
        const T = (window.__tavoTurn = { x: q.group.position.x, y: q.group.position.y, z: q.group.position.z, yaw });
        // let the clip and his stoop play a moment, then read where his head and hands are (and put the head on the mark)
        await api.sleep(600);
        const V = q.group.position.constructor, at = (b) => { if (!b) return null; const v = b.getWorldPosition(new V()); return { x: +v.x.toFixed(3), y: +(v.y - T.y).toFixed(3), z: +v.z.toFixed(3) }; };
        const h0 = at(q.head);
        if (want.centreHead && h0) {
          q.group.position.x -= h0.x - api.rec.x; q.group.position.z -= h0.z - api.rec.z; q.group.updateMatrixWorld(true);
          T.shift = { x: +(api.rec.x - h0.x).toFixed(3), z: +(api.rec.z - h0.z).toFixed(3) };
        }
        // (M4 w15 round 2) the right hand on the mark: the middle of the back of the hand (from the wrist to the middle finger's
        // big knuckle) put where the lens orbits, and the lens's aim and height taken from it (the frame's own numbers are a
        // fallback for a page with no such bones)
        const hw = q.bones?.hand_r, mk = q.bones?.middle_01_r;
        if (want.centreHand && hw && mk) {
          const a = hw.getWorldPosition(new V()), b = mk.getWorldPosition(new V());
          const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
          q.group.position.x -= c.x - api.rec.x; q.group.position.z -= c.z - api.rec.z; q.group.updateMatrixWorld(true);
          const up = +(c.y - T.y).toFixed(3);
          f.camera = { ...f.camera, target: { fwd: 0, side: 0, up }, height: +(up + 0.07).toFixed(3) };
          T.handShift = { x: +(api.rec.x - c.x).toFixed(3), z: +(api.rec.z - c.z).toFixed(3), up };
        }
        T.head = at(q.head); T.handR = at(q.bones?.hand_r); T.handL = at(q.bones?.hand_l);
        // (M4 w21) the sun on the face: the person's shadow proxy off for the frame (the system sets it every tick, so held)
        if (want.eyeSun) { q.setCasting(false); q.setCasting = () => {}; }
        const U = want.eyeTerms ? q.meshes?.Skin_L0?.userData?.baseMat?.userData?.calSkinU : null;
        if (U) for (const [k, v] of Object.entries(want.eyeTerms)) { if (!U[k]) continue; const was = U[k].value; U[k].value = v; api.undo(() => { U[k].value = was; }); }
      } catch (e) { api.standIn(`${want.person || 'Tavo'} did not stand: ${String(e?.message || e).slice(0, 160)}`); }
    }
    // (M4 w22) Brea's head or right hand as the person's lens's mark: the orbit turned so the lens keeps the person's offset
    if (want.breaMark && C.player?.animator) {
      try {
        await api.sleep(600);
        const p = C.player, an = p.animator, V = p.position.constructor, R = Math.PI / 180;
        const H = Math.PI - api.bearing * R, fw = { x: Math.sin(H), z: Math.cos(H) }, lf = { x: Math.cos(H), z: -Math.sin(H) };
        let c;
        if (want.breaMark === 'hand') {
          const a = an.b.handR.bone.getWorldPosition(new V()), b = (an.bones?.middle_01_r || an.b.handR.bone).getWorldPosition(new V());
          c = new V((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        } else c = an.b.head.bone.getWorldPosition(new V());
        const rx = c.x - p.position.x, rz = c.z - p.position.z;
        const hf = rx * fw.x + rz * fw.z, hl = rx * lf.x + rz * lf.z;
        const cam = f.camera, t = (cam.yawRel || 0) * R, Lf = hf + Math.cos(t) * cam.dist, Ll = hl + Math.sin(t) * cam.dist;
        const up = want.breaMark === 'hand' ? +(c.y - p.position.y).toFixed(3) : cam.target.up;
        f.camera = { ...cam, yawRel: +(Math.atan2(Ll, Lf) / R).toFixed(2), dist: +Math.hypot(Lf, Ll).toFixed(3), target: { fwd: +hf.toFixed(3), side: +hl.toFixed(3), up }, height: want.breaMark === 'hand' ? +(up + 0.07).toFixed(3) : cam.height };
        window.__breaMark = { mark: want.breaMark, at: { f: +hf.toFixed(3), l: +hl.toFixed(3), y: +(c.y - p.position.y).toFixed(3) }, camera: f.camera };
      } catch (e) { api.standIn(`Brea's mark: ${String(e?.message || e).slice(0, 160)}`); }
    }
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
  },
};
/** (build-out 4) F77-mend: Mistfold built as `staging` builds it, then Tavo at the fold's wall at his work, his head on her. */
const mend = {
  async world(f, api) {
    const C = api.C;
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    try {
      const M = await import('/src/world/settlements/mistfold-look.js');
      const L = await M.buildMistfoldLook(C, { huts: 'all', town: true, harp: false });
      api.undo(() => L.dispose());
      const g = M.hideGreyUnder(B, { huts: L.huts.map((h) => h.id), harp: false, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
      api.undo(g.undo);
      const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B });
      api.undo(() => P.dispose());
    } catch (e) { api.standIn(`the finished Mistfold did not build: ${String(e?.message || e).slice(0, 200)}`); }
    try {
      const FC = await import('/src/world/npc/people/fogcatchers.js');
      const P = FC.tavoPlaces(), at = P.mend, yaw = Math.atan2(P.fold.x - at.x, P.fold.z - at.z);
      const q = await C.people.spawn('tavo', { x: at.x, z: at.z, yaw, seed: 7, id: 'tavo-mend' });
      q.setPosition?.(at.x, at.z);
      q.yaw = yaw; q.group.rotation.y = yaw; q.look = true;
      q.play('Fixing_Kneeling', { fade: 0, offset: 0.35 });
      api.undo(() => { try { C.people.despawn(q); } catch (e) { /* gone */ } });
      await api.sleep(900);
      const off = Math.atan2(C.player.position.x - at.x, C.player.position.z - at.z) - yaw;
      window.__tavoMend = { at: { x: +at.x.toFixed(2), z: +at.z.toFixed(2) }, yawDeg: +(yaw * 57.2958).toFixed(1), herOffDeg: +((((off + Math.PI) % (2 * Math.PI)) - Math.PI) * 57.2958).toFixed(1), herM: +Math.hypot(C.player.position.x - at.x, C.player.position.z - at.z).toFixed(2), lookYaw: +(q.lookYaw || 0).toFixed(3) };
    } catch (e) { api.standIn(`Tavo did not stand: ${String(e?.message || e).slice(0, 160)}`); }
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
  },
};

/** (build-out 4) F80: the Muster's look, the Levelers' own system on a fixed clock to its moment, a Screed held behind. */
const levelerLine = {
  async world(f, api) {
    const C = api.C;
    let B = null, L = null;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C, { areas: ['D'], forest: false }); api.undo(() => B.dispose()); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); }
    if (B) {
      try { L = await (await import('/src/world/flank/region.js')).buildFlankLook(C, { blockout: B }); api.undo(() => L.dispose()); } catch (e) { api.standIn(`the Flank's look did not build: ${String(e?.message || e).slice(0, 160)}`); }
    }
    const LS = await import('/src/world/npc/people/levelers/index.js');
    const S = new LS.LevelerSystem(C);
    S.force = true;
    api.undo(() => S.dispose());
    // its own clock: 1/30 s steps from its first frame to the first moment Leveler 1 walks line-2 back west toward her
    // (heading west), 5.5 m in front of the lens, its staff planted and its hood on her
    const her = C.player.position;
    S.update(1 / 30);
    let t = 0, found = null;
    for (; t < 240; t += 1 / 30) {
      S.update(1 / 30);
      const r = S.byId('leveler-1');
      if (!r) break;
      const P = r.day.pose(), x = r.position.x;
      if (r.day.state === 'walk' && Math.sin(r.heading) < -0.9 && P.phase > 0.1 && P.phase < 0.4 && x > -301 && x < -298.5 && r.day.watching(her)) { found = { t: +t.toFixed(2), x: +x.toFixed(2), phase: +P.phase.toFixed(2), head: +P.headYaw.toFixed(2) }; break; }
    }
    if (!found) api.standIn('no moment in 240 s with Leveler 1 walking line-2 west near her, staff planted and its hood on her: the last moment is filmed');
    // the Screed, held on the line 11 m behind it (east), facing along the line toward it (west) (at 9 m, ef569ac2's film,
    // the Screed's own lamp stood right behind the staff lamp: two lamps in one spot)
    let sc = null;
    try {
      const M = C.machines, t0 = performance.now();
      while (!M?.expansionReady && performance.now() - t0 < 60000) await api.sleep(200);
      const r = S.byId('leveler-1'), at = { x: r.position.x + 11, z: r.position.z }, hd = -Math.PI / 2;
      sc = M.spawn('screed', at.x, at.z, { heading: hd });
      if (sc) {
        api.undo(() => { try { if (M.sites?.dispose) M.sites.dispose(sc); else sc.dispose?.(); } catch { try { sc.dispose?.(); } catch { /* */ } } });
        if (sc.brain) { const Bq = sc.brain; Bq.x = at.x; Bq.z = at.z; Bq.heading = hd; }
        sc.heading = hd; sc.root.position.set(at.x, C.terrain.getHeight(at.x, at.z), at.z); sc.root.rotation.y = hd;
        await api.sleep(500);
        try { sc.seatFeet?.(); } catch { /* */ }
        const u0 = sc.update; sc.update = function () {}; api.undo(() => { sc.update = u0; });
      } else api.standIn('the Screed did not stand up');
    } catch (e) { api.standIn(`the Screed: ${String(e?.message || e).slice(0, 160)}`); }
    window.__f80 = { moment: found, levelers: S.info(), screed: !!sc, triangles: S.list.reduce((a, r) => a + r.grey.triangles(), 0) };
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
  },
};

export const STAGINGS = Object.freeze({ ...Object.fromEntries(FRAMES.map((f) => [f.id, staging])), 'F77-mend': mend, F80: levelerLine });
