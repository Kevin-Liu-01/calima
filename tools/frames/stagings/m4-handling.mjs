/**
 * Weapon handling's frames (M4 wave 0, debt D3: the draws on the move and crouched). Contract: ./index.mjs.
 *
 *   F49-lancejog      the lance drawn at a jog, frozen half way through the pull (the haft sliding through her left fist
 *                      on its way from the hand-over in front of her belly up into the guard), side-on
 *   F49-lancecrouch   the same, crouched and still
 *   F49-bowjog        the bow drawn off her back at a jog, frozen in the two-hand regrip in front of her hip, side-on
 *   F49-bowcrouch     the same, crouched and still
 *
 * Each frame's `world` hook wraps the animator's update for the frame: it counts the steps, crouches or jogs, asks for the
 * weapon, and stops the world (a time-scale request of its own) on the first step the draw reaches the beat named above.
 * The jogs use the `run` pose (W and Shift on simulation time; the hook lets go of Shift, so she jogs); the crouched
 * frames the idle pose. The owner's bars these show: the hands on the haft or the bow, no arm behind the head, the haft
 * clear of her legs and head.
 */
export const lane = 'm4-handling';

const SIDE = { mode: 'orbit', yawRel: 90, dist: 3.4, height: 1.0, target: 'body', fov: 42 };
const JOG = { hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315 };
const STILL = JOG;   // (openGround's low wall hid a third of her crouched: the subject check refused both crouched frames)
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 250 }];
const REF = (what) => ({ written: `the owner's bars: ${what}; never an arm or hand behind the head; the weapon held properly` });

export const frames = [
  { id: 'F49-lancejog', subject: 'the lance drawn at a jog, half way through the pull, side-on', in: 'M4', ...JOG, camera: { ...SIDE, lensAfterPose: true }, state: { pose: 'run', hud: false }, ref: REF('both fists on the haft as it comes up into the guard, the blade clear of her legs'), note: 'M4 wave 0 (D3)' },
  { id: 'F49-lancecrouch', subject: 'the lance drawn crouched, half way through the pull, side-on', in: 'M4', ...STILL, camera: SIDE, state: { pose: 'idle', hud: false }, ref: REF('both fists on the haft as it comes up into the guard, the blade clear of her knees'), note: 'M4 wave 0 (D3)' },
  { id: 'F49-bowjog', subject: 'the bow drawn off her back at a jog, in the two-hand regrip, side-on', in: 'M4', ...JOG, camera: { ...SIDE, lensAfterPose: true }, state: { pose: 'run', hud: false }, ref: REF('both hands on the bow in front of her hip, the stave clear of her body'), note: 'M4 wave 0 (D3)' },
  { id: 'F49-bowcrouch', subject: 'the bow drawn off her back crouched, in the two-hand regrip, side-on', in: 'M4', ...STILL, camera: SIDE, state: { pose: 'idle', hud: false }, ref: REF('both hands on the bow in front of her hip, the stave clear of her body'), note: 'M4 wave 0 (D3)' },
];
for (const f of frames) f.subjects = SCENE;

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, f.state.pose === 'run' ? 'sim' : 'wall']));

/* One hook for all four (serialised on its own: everything it reads is inside it). */
const drawHook = async function world(f, api) {
  const C = api.C, p = C.player, an = p.animator, E = C.engine;
  const lance = /lance/.test(f.id), jog = /jog/.test(f.id);
  const st = { n: 0, asked: -1, done: false, beat: null };
  const up0 = an.update;
  const isBeat = () => {
    if (lance) { const ml = an.melee; return !!(ml && ml._held && C.combat?.melee?.stance === 'draw' && (ml._pullT01 ?? 0) >= 0.5); }
    const B = an._bp; return !!(B && B.mode === 1 && B.rOn && (B.rc ?? 0) >= 0.8);
  };
  an.update = function (dt, t) {
    if (st.done) return up0.call(this, 0, t);
    if (dt > 0) {
      // (a jog counts only the steps she is moving: the settle before the run pose stands her still)
      if (jog) { C.input.keys.delete('ShiftLeft'); if (p.sprinting) p.sprinting = false; if ((p.moveSpeed ?? 0) > 2) st.n++; } else st.n++;
      if (!jog && st.n === 6 && !p.crouching) p.setCrouch?.(true);
      const askAt = jog ? 45 : 40;
      if (st.n === askAt && st.asked < 0) { st.asked = st.n; if (C.quickslots?.select) C.quickslots.select(lance ? 2 : 1); }
    }
    const r = up0.call(this, dt, t);
    if (st.asked > 0 && isBeat()) {
      st.done = true; st.beat = st.n - st.asked;
      E.requestTimeScale('hbfilm', 0);
    }
    return r;
  };
  api.undo(() => {
    an.update = up0; E.requestTimeScale('hbfilm', null);
    if (p.crouching) p.setCrouch?.(false);
    if (C.combat?.melee?.stance !== 'holstered') C.combat?.melee?.holsterLance?.();
    if (C.combat) C.combat.weaponDrawn = false;
  });
  window.__hbFilm = st;
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: drawHook }]));
