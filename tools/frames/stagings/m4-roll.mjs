/**
 * The dodge roll's strips (M4 w0e, R-M4-4b). Contract: ./index.mjs.
 *
 *   F86-a .. F86-h   rung 1 (her first outfit), side-on from her left
 *   F87-a .. F87-h   rung 1, three-quarter (from in front and to her left)
 *   F88-a .. F88-h   rung 4, side-on
 *   F89-a .. F89-h   rung 4, three-quarter
 * She rolls from standing on open ground; the letter is when the world is frozen on the roll's clock (player.dodgeK,
 * 0..1 over 0.82 s): a 0.10, b 0.20, c 0.28, d 0.36, e 0.44, f 0.52, g 0.62, h 0.75.
 *
 * Read in order, one view at a time, the frames are a strip: drop, roll over the left shoulder, come up. The bars
 * these show: her head never under her hips while her feet are off the ground; the kit and her body not into the
 * ground; never an arm or hand behind her head; it reads as a roll, not a dive.
 *
 * The hook wraps the animator's update: it counts the steps, puts on the rung's outfit first, rolls (player.dodge)
 * after 30 steps (again each step until it starts), and stops the world (a time-scale request of its own) on the first
 * step the roll reaches k.
 */
export const lane = 'm4-roll';

const KS = [10, 20, 28, 36, 44, 52, 62, 75], LET = 'abcdefgh';
/** [frame number, rung, view, camera yaw from her heading] */
const SETS = [[86, 1, 'side', 90], [87, 1, 'q34', 40], [88, 4, 'side', 90], [89, 4, 'q34', 40]];
const AT = { hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315 };
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 200 }];
const REF = { written: "the owner's bars: head never under the hips while the feet are off the ground; kit and body not into the ground; never an arm or hand behind the head; it reads as a shoulder roll, not a dive" };

export const frames = [];
for (const [num, r, v, yaw] of SETS) for (let i = 0; i < KS.length; i++) {
  const k = KS[i];
  frames.push({ id: `F${num}-${LET[i]}`, subject: `the dodge roll at k ${k / 100}, rung ${r}, ${v === 'side' ? 'side-on' : 'three-quarter'}`, in: 'M4', ...AT,
    camera: { mode: 'orbit', yawRel: yaw, dist: 3.4, height: 0.8, target: 'body', fov: 45, lensAfterPose: true }, state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 w0e (R-M4-4b)', subjects: SCENE });
}

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, 'wall']));

const rollHook = async function world(f, api) {
  const C = api.C, p = C.player, E = C.engine;
  // (the rung and the roll's k from the frame's id: F86/F87 rung 1, F88/F89 rung 4; a-h the k)
  const m = /^F(\d\d)-([a-h])$/.exec(f.id), rung = +m[1] >= 88 ? 4 : 1, K = [0.1, 0.2, 0.28, 0.36, 0.44, 0.52, 0.62, 0.75]['abcdefgh'.indexOf(m[2])];
  const L = p.hero?.loadout, was = L?.armorId;
  if (L && rung > 1) { await L.equipArmor(`pan-${rung}`); p.hero.update?.(0); await api.sleep(2000); }
  // (the animator is read after the outfit is on: the rung 4 strips froze her standing in all 8 frames)
  const an = p.animator;
  /* (one roll first that is not filmed, then the filmed one at half speed: on rung 4 the first roll after the outfit
   *  went on had a step of more than 0.82 s (the report said the roll was over at k 1.00 on the step after it began),
   *  so the frame froze her standing up after it) */
  const st = { n: 0, warm: rung > 1 ? 0 : 2, rolled: false, armed: false, done: false, k: null };
  const up0 = an.update;
  an.update = function (dt, t) {
    if (st.done) return up0.call(this, 0, t);
    if (dt > 0) {
      st.n++;
      if (st.warm === 0 && st.n === 30) { st.warm = 1; p.dodge(); }
      else if (st.warm === 1 && !p.dodging) { st.warm = 2; st.n = 0; }
      if (st.warm === 2 && st.n === 30 && !st.rolled) { st.rolled = true; E.requestTimeScale('rollfilm', 0.5); p.dodge(); }
    }
    const r = up0.call(this, dt, t);
    // (the roll's clock is read only after it has been seen under k: on the roll's first step it still holds the last
    //  roll's end, and frames froze her standing)
    /* (...or by the roll's own time, so a slow step that jumps past k still counts: rung 4 frames waited 12 s for a k
     *  they had stepped over) */
    if (st.rolled && p.dodging && ((p.dodgeK ?? 1) < K || (p._dodgeTime ?? 9) < K * (p.dodgeDuration ?? 0.82))) st.armed = true;
    if (st.rolled && !p.dodging && !st.armed && st.n < 120) p.dodge();
    if (st.armed && p.dodging && (p.dodgeK ?? 0) >= K) { st.done = true; st.k = p.dodgeK; E.requestTimeScale('rollfilm', 0); }
    return r;
  };
  api.undo(async () => {
    an.update = up0; E.requestTimeScale('rollfilm', null);
    if (L && rung > 1) { await L.equipArmor(was || 'pan-1'); p.hero.update?.(0); }
  });
  window.__rollFilm = st;
  /* (wait for the roll to reach k, up to 12 s: a fixed 2.5 s ran out on a slow page before the roll got there, and the
   *  frame showed her standing) */
  for (let i = 0; i < 300 && !st.done; i++) await api.sleep(50);
  // (a frame that never got there says so in the run's report, instead of passing a picture of her standing)
  if (!st.done) api.standIn(`the roll never reached k ${K}: ${st.n} steps counted, rolled ${st.rolled}, armed ${st.armed}, rolling now ${!!p.dodging} at k ${(+(p.dodgeK ?? -1)).toFixed(2)}, same animator ${p.animator === an}, outfit ${L?.armorId}`);
  else if (st.k - K > 0.03) api.standIn(`frozen at k ${st.k.toFixed(2)}, not ${K} (a slow step)`);
  await api.sleep(400);
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: rollHook }]));
