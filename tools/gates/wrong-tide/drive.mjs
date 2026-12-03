// M3 area G1: LEG 5's DRIVERS, "The Wrong Tide" played by input (keys held and released, E at a prompt, the look turned as a
// mouse turns it; nothing writes a position, a stage or a count). The hour-two runner (tools/gates/systems/hour-two.mjs,
// area E's) can take them as it takes leg 4's: `Object.assign(DRIVE, DRIVE5)`. ./run.mjs runs them on their own.
//   gauge-tide     to Ansel, E (the scene 'tide', which starts the quest); to the cistern's Brazier, E, the dialog's first row
//                  (REST UNTIL THE TIDE TURNS, pre-selected), Enter; to the Gauge, and behind it out of Sluice 3
//   find-b2        to the post
//   resurvey-b2    V, the Alidade held on T1, T6 and the Ring, T on each
//   clock-returns  back toward Sluice 3 while the Gauge walks home
//   rung-3         salt raked at the pans if she is short of 40, then the guild house's prompt, E
import * as SH from '../systems/slice-hour.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = (page) => page.evaluate(() => {
  const C = window.__CTX__, W = C.wrongTide, p = C.player, k = W?.keeper?.();
  return { stage: W?.spine?.current?.()?.id ?? null, reached: W?.spine?.report?.().reached ?? [], started: !!W?.spine?.started, done: !!W?.spine?.done, busy: !!C.systemsGame?.present?.busy,
    p: { x: +p.position.x.toFixed(1), y: +p.position.y.toFixed(2), z: +p.position.z.toFixed(1) }, hp: Math.round(p.health), hour: +(C.environment.time ?? 0).toFixed(2), water: +(p.waterDepth ?? 0).toFixed(2),
    gauge: k ? { job: k._job, x: +k.position.x.toFixed(1), z: +k.position.z.toFixed(1), d: +Math.hypot(k.position.x - p.position.x, k.position.z - p.position.z).toFixed(1), leavesIn: k.leavesIn?.() ?? null, pan: k._pan } : null,
    salt: C.inventory?.count?.('metal-shards') ?? null, scutes: C.inventory?.count?.('gauge-float-scute') ?? null, rung: C.systemsGame?.rung ?? null, armor: p.hero?.loadout?.armorId ?? null, follow: W?.stats?.followM ?? null, lost: W?.stats?.lost ?? null, errors: W?.lastError ?? null };
});
export async function until(page, fn, ms, every = 250) { const t0 = Date.now(); for (;;) { const s = await now(page); if (fn(s)) return s; if (Date.now() - t0 > ms) return null; await sleep(every); } }
/** E held until `done(now)` is true, up to `ms`. A prompt's hold is in game time, so a press of fixed wall time is too short on a slow page. */
async function holdUntil(page, K, done, ms = 6000) {
  await K.down('KeyE');
  try { return await until(page, done, ms, 80); } finally { await K.up('KeyE'); await sleep(200); }
}
const prompt = (page) => page.evaluate(() => window.__CTX__.interactables?.current?.label ?? null);
/** Walk closer, a step at a time, until the nearest prompt is the one wanted. */
async function nearPrompt(page, K, A, re, radii) {
  let label = null;
  for (const r of radii) {
    const w = await SH.walkTo(page, K, A, r, { maxS: 6, sprint: false });
    if (w.interrupted) return { label: null, interrupted: true };
    for (let i = 0; i < 12; i++) { label = await prompt(page); if (re.test(label ?? '')) return { label }; await sleep(100); }
  }
  return { label, why: 'another prompt was nearer' };
}
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#cal-sys .sys-row')].map((r) => r.firstChild?.textContent ?? ''));
const anchor = (page, k) => page.evaluate((id) => { const W = window.__CTX__.wrongTide; const a = W?.A?.[id]; return a ? { x: a.x, z: a.z } : null; }, k);

export const DRIVE5 = {
  'gauge-tide': async (page, K, b, maxS) => {
    const out = {};
    // (from leg 4's own save she stands 4 m off Ansel and the scene opens by itself after 2 s)
    await sleep(1500);
    if ((await now(page)).busy) out.opened = await SH.playScene(page, K, 60);
    let s0 = await now(page);
    // the fixture stands her at the Sounding Ring's foot (the end of the test flight): out from under its face first
    if (!s0.started && Math.hypot(s0.p.x + 347, s0.p.z - 320) < 16) out.out = [await SH.walkTo(page, K, { x: -351, z: 300 }, 4, { maxS: 20 }), await SH.walkTo(page, K, { x: -330, z: 284 }, 4, { maxS: 20 })].map((w) => w.ok);
    if (!s0.started) {
      const A = await page.evaluate(() => { const e = window.__CTX__.systemsGame?.entry?.ansel; return e ? { x: e.position.x, z: e.position.z } : null; });
      if (!A) return { why: 'no Ansel prompt' };
      const w = await SH.walkPath(page, K, A, 2.0, { maxS: 60 });
      const n = (await now(page)).busy ? null : await nearPrompt(page, K, A, /ANSEL/i, [2.0, 1.3, 0.8]);
      if (!(await now(page)).busy) await holdUntil(page, K, (q) => q.busy || q.started, 5000);
      await sleep(300);
      out.talk = { walk: { ok: w.ok, why: w.why ?? null }, prompt: n?.label ?? null, played: await SH.playScene(page, K, 60), after: await now(page) };
      if (!out.talk.after.started) return { ...out, why: 'the quest did not start at Ansel' };
    }
    const B = await page.evaluate(() => { const z = window.__CTX__.braziers?.byId?.('cistern'); return z ? { x: z.obj.position.x, z: z.obj.position.z } : null; });
    out.brazier = await SH.walkPath(page, K, B, 1.5, { maxS: 60 });
    out.brazierPrompt = (await nearPrompt(page, K, B, /REST|BRAZIER/i, [1.5, 1.2])).label;
    await holdUntil(page, K, (q) => q.busy, 5000);
    await sleep(400);
    out.dialog = await rows(page);
    out.leavesBefore = (await now(page)).gauge?.leavesIn ?? null;
    if (out.dialog.length) {
      const k = out.dialog.findIndex((r) => /TIDE/.test(r));
      if (k > 0) await K.tap(`Digit${k + 1}`); else await K.tap('Enter');
    }
    for (let i = 0; i < 60; i++) { await sleep(300); if (await page.evaluate(() => !window.__CTX__.braziers?.resting && !window.__CTX__.systemsGame?.present?.busy)) break; }
    out.woke = await now(page);
    await K.tap('KeyW');
    const G = await anchor(page, 'gauge');
    // to meet it: straight at where it stands now, then behind it (it sets out 6 s after she wakes)
    out.toGauge = await SH.walkPath(page, K, G, 20, { maxS: 40 });
    const t0 = Date.now();
    out.path = [];
    while ((Date.now() - t0) / 1000 < maxS) {
      const s = await now(page);
      if (s.reached.includes('gauge-tide')) break;
      out.path.push([s.gauge?.job, s.gauge?.d, s.follow]);
      if (s.gauge && s.gauge.d > 14) await SH.walkTo(page, K, { x: s.gauge.x, z: s.gauge.z }, 10, { maxS: 6, sprint: false });
      else await sleep(400);
    }
    out.path = out.path.filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 8)) === 0);
    out.after = await now(page);
    return out;
  },
  'find-b2': async (page, K, b, maxS) => {
    const at = await anchor(page, 'b2');
    const w = await SH.walkTo(page, K, at, 3.2, { maxS, sprint: false });
    // (she may be there first: the post is found when the Gauge comes to it)
    const s = await until(page, (q) => q.reached.includes('find-b2'), maxS * 1000, 200);
    return { walk: { ok: w.ok, why: w.why ?? null, d: w.d ?? null }, reached: !!s, post: await page.evaluate(() => !!window.__CTX__.wrongTide?.post), after: await now(page) };
  },
  'resurvey-b2': async (page, K, b, maxS) => {
    const at = await anchor(page, 'b2');
    await SH.walkTo(page, K, at, 3.0, { maxS: 15, sprint: false });
    await sleep(500);
    if (!(await page.evaluate(() => !!window.__CTX__.sighting?.on))) { await K.tap('KeyV'); await sleep(900); }
    const marks = await page.evaluate(() => (window.__CTX__.wrongTide?.resurvey?.R?.marks || []).map((m) => ({ id: m.id, x: m.x, y: m.y1 - 0.3, z: m.z })));
    if (!marks.length) return { why: 'the re-survey is not armed', after: await now(page) };
    const rep = () => page.evaluate(() => window.__CTX__.wrongTide?.resurvey?.report?.() ?? null);
    const log = [], t0 = Date.now();
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i], a = await page.evaluate(SH.aimPoint, m.x, m.y, m.z, 0.3);
      await sleep(150);
      const th = Date.now();
      while (Date.now() - th < 5600) {
        await page.evaluate(SH.aimPoint, m.x, m.y, m.z, 0.5);
        const r = await rep();
        if (!r || r.done) break;
        if (!r.bearings.find((q) => q.id === m.id)) await K.tap('KeyT');
        await sleep(250);
      }
      const r = await rep();
      log.push({ mark: m.id, aimErr: a?.err ?? null, arc: r?.arc, taken: r?.taken, err: r?.err });
      if (r?.done) break;
    }
    const last = marks.at(-1);
    for (let k = 0; k < 50 && (Date.now() - t0) / 1000 < maxS; k++) { const r = await rep(); if (!r || r.done) break; await page.evaluate(SH.aimPoint, last.x, last.y, last.z, 0.5); await sleep(250); }
    const r = await rep();
    if (await page.evaluate(() => !!window.__CTX__.sighting?.on)) { await K.tap('KeyV'); await sleep(500); }
    return { log, arc: r?.arc, done: r?.done, bearings: r?.bearings, wallS: +((Date.now() - t0) / 1000).toFixed(1), after: await now(page) };
  },
  'clock-returns': async (page, K, b, maxS) => {
    const G = await anchor(page, 'gauge');
    const w = await SH.walkPath(page, K, { x: G.x + 8, z: G.z + 4 }, 4, { maxS: 60 });
    const s = await until(page, (q) => q.reached.includes('clock-returns'), maxS * 1000, 400);
    return { walk: { ok: w.ok, why: w.why ?? null }, reached: !!s, after: await now(page) };
  },
  'rung-3': async (page, K, b, maxS) => {
    const out = { before: await now(page), rakes: 0 };
    if (out.before.salt < 40) {
      const P = await anchor(page, 'pans');
      out.pans = await SH.walkPath(page, K, P, 4, { maxS: 60 });
      for (let i = 0; i < 4; i++) { const s = await now(page); if (s.salt >= 40) break; await holdUntil(page, K, (q) => q.salt > s.salt, 4000); await sleep(300); out.rakes++; }
    }
    const M = await anchor(page, 'make');
    out.walk = await SH.walkPath(page, K, M, 1.2, { maxS });
    out.prompt = (await nearPrompt(page, K, M, /RECKONER|RUNG/i, [1.2, 0.8, 0.5])).label;
    out.made = !!(await holdUntil(page, K, (q) => q.reached.includes('rung-3'), 8000));
    await sleep(2500);   // the file of rung 3 loads
    out.after = await now(page);
    return out;
  },
};
