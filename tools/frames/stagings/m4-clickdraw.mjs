/**
 * The click draw's frames (M4 w0g, R-M4-24 and R-M4-25). Contract: ./index.mjs.
 *
 * A click from holstered: the right hand draws the lance and goes straight into the first swing. Each frame clicks
 * (the left button for one step, as a quick click), then stops the world a set number of steps later:
 *   F49-clk<gait><view><n>   gait idle | jog; view side (her left side) | back (from behind); n = a, b, c, d: 6, 12,
 *                            18 and 24 steps after the click at 60 a second (0.10, 0.20, 0.30, 0.40 s; the first swing
 *                            starts about 0.38 s after the click). Ids are letters only (frameset.mjs: Fnn-kind).
 * Laid side by side, the four of one gait and view make a contact sheet of the draw.
 * The bars these show: the blade goes round the outside, never across the front of her face; never an arm or a
 * hand behind her head; the weapon held properly.
 */
export const lane = 'm4-clickdraw';

const LENS = {
  side: { mode: 'orbit', yawRel: 90, dist: 3.4, height: 1.2, target: 'body', fov: 42 },
  back: { mode: 'orbit', yawRel: 180, dist: 3.4, height: 1.4, target: 'body', fov: 42 },
};
const PLACE = { hour: 13.0, weather: 'trade', at: { en: [-309.9, -271.9] }, bearing: 315 };
const SCENE = [{ name: 'Brea', kind: 'hero', minPx: 250 }];
const STEPS = { a: 6, b: 12, c: 18, d: 24 };

export const frames = [];
for (const gait of ['idle', 'jog']) {
  for (const view of ['side', 'back']) {
    for (const [kk, n] of Object.entries(STEPS)) {
      frames.push({
        id: `F49-clk${gait}${view}${kk}`,
        subject: `the click draw ${gait === 'jog' ? 'at a jog' : 'standing'}, ${n} steps after the click, ${view === 'side' ? 'side-on' : 'from behind'}`,
        in: 'M4', ...PLACE,
        camera: gait === 'jog' ? { ...LENS[view], lensAfterPose: true } : LENS[view],
        state: { pose: gait === 'jog' ? 'run' : 'idle', hud: false },
        ref: { written: "the owner's bars: the blade round the outside, not across her face; never an arm or hand behind the head; the weapon held properly" },
        note: 'M4 w0g',
        subjects: SCENE,
      });
    }
  }
}

export const STAGED = Object.fromEntries(frames.map((f) => [f.id, f.state.pose === 'run' ? 'sim' : 'wall']));

/* One hook for all (serialised on its own: everything it reads is inside it). */
const clickHook = async function world(f, api) {
  const C = api.C, p = C.player, an = p.animator, E = C.engine;
  const jog = /^F49-clkjog/.test(f.id);
  const stopAt = { a: 6, b: 12, c: 18, d: 24 }[f.id.slice(-1)];
  const st = { n: 0, asked: -1, done: false, after: null, stance: null };
  const up0 = an.update;
  an.update = function (dt, t) {
    if (st.done) return up0.call(this, 0, t);
    if (dt > 0) {
      // (a jog counts only the steps she is moving: the settle before the run pose stands her still)
      if (jog) { C.input.keys.delete('ShiftLeft'); if (p.sprinting) p.sprinting = false; if ((p.moveSpeed ?? 0) > 2) st.n++; } else st.n++;
      const askAt = jog ? 45 : 40;
      if (st.n === askAt && st.asked < 0) { st.asked = st.n; C.input.mouse.buttons |= 1; }
      else if (st.asked > 0 && st.n === st.asked + 1) C.input.mouse.buttons &= ~1;
    }
    const r = up0.call(this, dt, t);
    /* (eye round: the stop counts the game's time since the click, not animator calls. On the page an idle frame's call
     *  can carry more than 1/60 s, so "12 steps" landed 0.4-0.6 s after the click, in the swing, and was filmed as the draw) */
    if (st.asked > 0 && dt > 0) st.since = (st.since || 0) + dt;
    if (st.asked > 0 && (st.since || 0) >= stopAt / 60 - 1e-4) {
      st.done = true; st.after = st.n - st.asked; st.afterS = +(st.since || 0).toFixed(3); st.stance = C.combat?.melee?.stance ?? null;
      E.requestTimeScale('clkfilm', 0);
    }
    return r;
  };
  api.undo(() => {
    an.update = up0; E.requestTimeScale('clkfilm', null);
    C.input.mouse.buttons &= ~1;
    if (C.combat?.melee?.stance !== 'holstered') C.combat?.melee?.holsterLance?.();
    if (C.combat) C.combat.weaponDrawn = false;
  });
  window.__clkFilm = st;
};

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world: clickHook }]));
