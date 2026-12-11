/**
 * The dodge roll's strips (M4 w0e/w0f, R-M4-4b, R-M4-10). Contract: ./index.mjs.
 *
 *   F49-rollsidea .. F49-rollsideh                rung 1 (her first outfit), side-on from her left
 *   F49-rollquartera .. F49-rollquarterh          rung 1, three-quarter (from in front and to her left)
 *   F49-rolltwoside*, F49-rolltwoquarter*         rung 2, the same two views (M4 w0g, R-M4-20: every rung)
 *   F49-rollthreeside*, F49-rollthreequarter*     rung 3
 *   F49-rollfoursidea .. F49-rollfoursideh        rung 4, side-on
 *   F49-rollfourquartera .. F49-rollfourquarterh  rung 4, three-quarter
 *   F49-rollfourbacka .. F49-rollfourbacki        rung 4 from directly behind (M4 w20 cloth fix round, the cloth judge's
 *                                                 fix 8: the coat's back panels and the kit over them in the roll), and
 *                                                 its letter i, k 0.40: where her right shin meets the coat's side panel
 *                                                 (rung4/row.mjs C1, read every step: k 0.29 and 0.39-0.41)
 * (R-M4-13: these were F86-F89; F86-F99 are kept for the brief's own frames. A frame id is `Fnn` or `Fnn-kind`, the kind
 *  in letters only (frameset.mjs and answers.mjs read it so), so the rung, the view and the letter are one word.)
 * She rolls from standing on open ground; the letter is the moment on the roll's clock (player.dodgeK, 0..1 over
 * 0.82 s): a 0.10, b 0.20, c 0.28, d 0.32, e 0.36, f 0.44, g 0.52, h 0.62 (M4 w0g: the four hand-keyed ball poses are
 * b, c, e and f; d is the middle of the roll over her back, and the rise ends by h).
 *
 * HOW BIG SHE MUST BE IN THE FRAME. Standing she is about 1.7 m tall; curled in the ball (c to f) she is about 0.7 m, so
 * at the same camera distance she is less than half as tall in the picture. The frame's size check (`minPx`) is
 * BALL_PX for those frames and 200 px for the rest; the camera stays at 3.4 m so the strips can be laid side by side.
 *
 * Read in order, one view at a time, the frames are a strip: turn the left side to the ground, roll over the left
 * shoulder, come up (M4 w0g, R-M4-17: no hand or forearm put down first). What they show: by b her left side faces
 * the ground and her right shoulder is clearly higher; her head is tucked to her right and stays up; her back leg
 * follows low; her LEFT SHOULDER meets the ground first (not her forearm, not her knees), and her head never touches
 * first; at e she is still on the ground, not sliding in the air; her head never under her hips while her feet are off the ground; the kit and her body not into
 * the ground; never an arm or hand behind her head; it reads as a shoulder roll, not a dive.
 *
 * FILM RUNG 4 ON ITS OWN PAGE: `film.mjs --wear pan-4 --only F49-rollfoursidea,...`. The outfit then goes on at boot, on a fresh
 * page (put on inside the hook, the first roll after it met slow steps, and 5 of 16 frames showed her standing). A rung 4
 * frame filmed in another outfit still puts rung 4 on, waits, and says so in the run's report.
 *
 * THE ROLL'S OWN CLOCK. The hook stops the world (a time-scale request of its own) and steps her player itself, 1/60 s a
 * page frame, however slow the page is: 45 steps standing, then the roll, and the last step is cut so the roll stops on
 * k exactly. Nothing else in the world moves while she rolls. (Before, the roll ran on the page's clock and the hook
 * tried to catch k: a slow step could jump past it, and the frame showed her standing after the roll.)
 */
export const lane = 'm4-roll';

const KS = [10, 20, 28, 32, 36, 44, 52, 62];
/** [frame id stem, rung, view, camera yaw from her heading] */
const SETS = [['F49-rollside', 1, 'side', 90], ['F49-rollquarter', 1, 'q34', 40], ['F49-rolltwoside', 2, 'side', 90], ['F49-rolltwoquarter', 2, 'q34', 40],
  ['F49-rollthreeside', 3, 'side', 90], ['F49-rollthreequarter', 3, 'q34', 40], ['F49-rollfourside', 4, 'side', 90], ['F49-rollfourquarter', 4, 'q34', 40],
  ['F49-rollfourback', 4, 'back', 180]];
/** (the back set's own extra moment, letter i: k 0.40) */
const KS_BACK = [...KS, 40];
const RUNG_WORD = { two: 2, three: 3, four: 4 };
/** (the size check for a frame where she is curled in the ball, k 0.28 to 0.44: see the head) */
const BALL_PX = 120;
const AT = { hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315 };
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 200 }], BALL = [{ name: 'Brea', kind: 'hero', minPx: BALL_PX }];
const REF = { written: "the owner's bars: her left shoulder or forearm reaches the ground before her head, the head never first; head never under the hips while the feet are off the ground; kit and body not into the ground; never an arm or hand behind the head; it reads as a shoulder roll, not a dive" };

export const frames = [];
for (const [stem, r, v, yaw] of SETS) for (let i = 0, ks = v === 'back' ? KS_BACK : KS; i < ks.length; i++) {
  const k = ks[i];
  frames.push({ id: `${stem}${'abcdefghi'[i]}`, subject: `the dodge roll at k ${k / 100}, rung ${r}, ${v === 'side' ? 'side-on' : v === 'back' ? 'from behind' : 'three-quarter'}`, in: 'M4', ...AT,
    camera: { mode: 'orbit', yawRel: yaw, dist: 3.4, height: 0.8, target: 'body', fov: 45, lensAfterPose: true }, state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 w0f (R-M4-10, R-M4-13), w0g (R-M4-20)', subjects: k >= 28 && k <= 44 ? BALL : SCENE });
}

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, 'wall']));

const rollHook = async function world(f, api) {
  const C = api.C, p = C.player, E = C.engine;
  // (the rung and the roll's k from the frame's id: F49-roll(side|quarter)* rung 1, F49-roll(two|three|four)* rungs 2-4;
  //  a-h the k)
  // (written out here: the hook runs in the page, where this file's own constants are not; the same as KS and RUNG_WORD)
  const m = /^F49-roll(two|three|four)?(side|quarter|back)([a-i])$/.exec(f.id), rung = m[1] ? { two: 2, three: 3, four: 4 }[m[1]] : 1;
  const K = [0.1, 0.2, 0.28, 0.32, 0.36, 0.44, 0.52, 0.62, 0.4]['abcdefghi'.indexOf(m[3])];
  const L = p.hero?.loadout, was = L?.armorId, want = rung > 1 ? `pan-${rung}` : null;
  let equipped = false;
  if (L && want && L.armorId !== want) {
    await L.equipArmor(want); p.hero.update?.(0); equipped = true;
    api.standIn(`rung ${rung} was put on inside the hook (film it with --wear ${want} for a fresh page)`);
    await api.sleep(2500);
  }
  // the world stops; from here the hook steps her player on the roll's own clock
  E.requestTimeScale('rollfilm', 0);
  const T = p.dodgeDuration ?? 0.82, STEP = 1 / 60, SETTLE = 45;
  const st = { n: 0, rolling: false, done: false, k: null, calls: 0, steps: 0 };
  const own = Object.prototype.hasOwnProperty.call(p, 'update'), up0 = p.update;
  p.update = function (dt, t) {
    st.calls++;
    if (st.done) return up0.call(this, 0, t);
    let d = STEP;
    if (!st.rolling) { if (++st.n > SETTLE) { st.rolling = true; this.dodge(); } }
    if (st.rolling) {
      // (the last step is cut so the roll stops on k: its clock is _dodgeTime over T)
      const left = K * T - (this._dodgeTime ?? 0);
      if (left <= STEP) { d = Math.max(0, left) + 1e-6; st.done = true; }
    }
    st.steps++;
    const r = up0.call(this, d, t);
    if (st.done) st.k = this.dodging ? this.dodgeK : null;
    return r;
  };
  api.undo(async () => {
    if (own) p.update = up0; else delete p.update;
    E.requestTimeScale('rollfilm', null);
    if (equipped) { await L.equipArmor(was || 'pan-1'); p.hero.update?.(0); }
  });
  window.__rollFilm = st;
  // (wait for the roll to reach k, up to 20 s of page time: it takes about 80 page frames)
  for (let i = 0; i < 400 && !st.done; i++) await api.sleep(50);
  // (a frame that never got there says so in the run's report, instead of passing a picture of her standing)
  if (!st.calls) api.standIn('the player was never stepped through the hook (the game calls its update some other way): the frame is not the roll');
  else if (!st.done) api.standIn(`the roll never reached k ${K}: ${st.steps} steps, rolling ${st.rolling}, dodging ${!!p.dodging} at k ${(+(p.dodgeK ?? -1)).toFixed(2)}, outfit ${L?.armorId}`);
  else if (st.k == null || Math.abs(st.k - K) > 0.005) api.standIn(`stopped at k ${st.k == null ? 'none (the roll had ended)' : st.k.toFixed(3)}, not ${K}`);
  await api.sleep(300);
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: rollHook }]));
