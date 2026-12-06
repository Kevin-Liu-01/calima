/**
 * The dodge roll's strips (M4 w0e, R-M4-4b). Contract: ./index.mjs.
 *
 *   F50-r<rung>-<view>-k<kk>   she rolls from standing on open ground, frozen at k = kk/100 of the roll's clock
 *                              (player.dodgeK, 0..1 over 0.82 s); <view> `side` (side-on, from her left) or `q34`
 *                              (three-quarter, from in front and to her left); rung 1 (her first outfit) or rung 4.
 *
 * Read in order, one view at a time, the frames are a strip: drop, roll over the left shoulder, come up. The bars
 * these show: her head never under her hips while her feet are off the ground; the kit and her body not into the
 * ground; never an arm or hand behind her head; it reads as a roll, not a dive.
 *
 * The hook wraps the animator's update: it counts the steps, puts on the rung's outfit first, rolls (player.dodge)
 * after 30 steps, and stops the world (a time-scale request of its own) on the first step the roll reaches k.
 */
export const lane = 'm4-roll';

const KS = [10, 20, 28, 36, 44, 52, 62, 75];
const VIEWS = { side: 90, q34: 40 };
const AT = { hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315 };
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 200 }];
const REF = { written: "the owner's bars: head never under the hips while the feet are off the ground; kit and body not into the ground; never an arm or hand behind the head; it reads as a shoulder roll, not a dive" };

export const frames = [];
for (const r of [1, 4]) for (const [v, yaw] of Object.entries(VIEWS)) for (const k of KS) {
  frames.push({ id: `F50-r${r}-${v}-k${k}`, subject: `the dodge roll at k ${k / 100}, rung ${r}, ${v === 'side' ? 'side-on' : 'three-quarter'}`, in: 'M4', ...AT,
    camera: { mode: 'orbit', yawRel: yaw, dist: 4.2, height: 0.8, target: 'body', fov: 45, lensAfterPose: true }, state: { pose: 'idle', hud: false }, ref: REF, note: 'M4 w0e (R-M4-4b)', subjects: SCENE });
}

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, 'wall']));

const rollHook = async function world(f, api) {
  const C = api.C, p = C.player, an = p.animator, E = C.engine;
  const m = /^F50-r(\d)-\w+-k(\d+)$/.exec(f.id), rung = +m[1], K = +m[2] / 100;
  const L = p.hero?.loadout, was = L?.armorId;
  if (L && rung > 1) { await L.equipArmor(`pan-${rung}`); p.hero.update?.(0); await api.sleep(1200); }
  const st = { n: 0, rolled: false, done: false, k: null };
  const up0 = an.update;
  an.update = function (dt, t) {
    if (st.done) return up0.call(this, 0, t);
    if (dt > 0) { st.n++; if (st.n === 30 && !st.rolled) { st.rolled = true; p.dodge(); } }
    const r = up0.call(this, dt, t);
    if (st.rolled && p.dodging && (p.dodgeK ?? 0) >= K) { st.done = true; st.k = p.dodgeK; E.requestTimeScale('rollfilm', 0); }
    return r;
  };
  api.undo(async () => {
    an.update = up0; E.requestTimeScale('rollfilm', null);
    if (L && rung > 1) { await L.equipArmor(was || 'pan-1'); p.hero.update?.(0); }
  });
  window.__rollFilm = st;
  await api.sleep(2500);
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: rollHook }]));
