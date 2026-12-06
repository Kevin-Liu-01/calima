#!/usr/bin/env node
/**
 * ROW `A-late-ready`: every sound the game plays from the late bank is ready when it is played.
 *
 * The late bank (src/audio/bank.js loadLate) is the first hour's sounds. By the first-load rule they are fetched only
 * after she has control (tools/perf/boot-transfer.mjs fails a run that fetches one before). So a sound can be asked for
 * before it is in. Two kinds:
 *
 *   a MISS   a sound played with nothing to play (a one-shot, a tell, or a loop started the old way): she hears nothing.
 *            Any miss FAILS the row.
 *   a WAIT   a loop (a place's bed, the forge's fire) wanted before its sound is in. It does not start until its sound
 *            lands, then starts from silence. A wait over MAX_WAIT_S, or a loop still waiting when the leg ends with its
 *            sound in, FAILS the row.
 *
 * Why the first hour's leg 3 missed 3 and then 2 sounds of 18 at 7a7743ef: leg 3 starts with a Continue inside
 * Ninewalls, by Oro's forge. The forge's fire was asked for 0.06 s after control, the Holds' bed at 0.09-0.17 s and
 * Ninewalls' bed at 0.19 s. The late bank only began at 0.15 s (three slow frames after a Continue), and it fetched the
 * place's one-shots alongside the beds, so the three loops landed at 0.24-0.32 s. Before the fix a loop asked for too
 * early was logged as played (a miss), even though the game then started it when it landed.
 *
 * The fix (src/audio/bank.js, zones.js, m2/director.js): a loop that is wanted before its sound is in waits, silent, and
 * the bank fetches every waiting loop before anything else; the loop starts from silence the frame its sound lands (the
 * beds are checked every frame while they wait, not at the 4 Hz poll).
 *
 * TWO HALVES:
 *   Node twin   `playContinue()`: a Continue at a place, played in Node with the game's own bank, zones and first-hour
 *               director, a stand-in Web Audio and a simulated clock. Fetch and decode times follow the page's own (two
 *               first-hour runs at 7a7743ef: the late bank starts 0.15 s after control; a 213 KB bed is in 0.05-0.08 s
 *               after its fetch starts). tools/gates/audio/late-ready.test.mjs runs it (Tier 0), and checks the row FAILS
 *               with the fix switched off.
 *   page        `node tools/gates/audio/late-ready.mjs --report <a run's report.json>`: grades each leg's late-bank log
 *               (GameAudio.lateAudit, which the first-hour and hour-two runners already save per leg).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SampleBank, lateRank } from '../../../src/audio/bank.js';
import { ZoneEmitters } from '../../../src/audio/zones.js';
import { HourAudio } from '../../../src/audio/m2/director.js';
import { RegionMap } from '../../../src/core/regions.js';
import { LATE_AFTER_FRAMES } from '../../../src/audio/audio.js';

/** A loop may wait this long for its sound after it is first wanted (s). */
export const MAX_WAIT_S = 0.5;

/**
 * Grade one late-bank log (GameAudio.lateAudit()). Works on logs from before the fix too (no `waited`: every early ask
 * was a miss then).
 * @returns {{ ok: boolean, missed: number, waits: number, maxWaitS: number, why: string[] }}
 */
export function gradeLateReady(audit, { maxWaitS = MAX_WAIT_S } = {}) {
  const why = [];
  if (!audit) return { ok: false, missed: 0, waits: 0, maxWaitS: 0, why: ['no late-bank log'] };
  for (const m of audit.missed || []) why.push(`MISS ${m.set}: played at ${m.askedS} s, its sound in at ${m.decodedS ?? 'never'} s`);
  let worst = 0;
  for (const w of audit.waited || []) {
    if (w.waitS != null) {
      worst = Math.max(worst, w.waitS);
      if (w.waitS > maxWaitS) why.push(`WAIT ${w.set}: ${w.waitS} s (wanted ${w.wantedS} s, started ${w.startedS} s; bar ${maxWaitS} s)`);
    } else if (w.decodedS != null) {
      // its sound came in, but the loop never started: fine only if she left before it landed (its level fell to 0)
      why.push(`NOTE ${w.set}: wanted ${w.wantedS} s, its sound in at ${w.decodedS} s, never started (she left first?)`);
    } else why.push(`WAIT ${w.set}: wanted at ${w.wantedS} s, its sound never came in`);
  }
  const fails = why.filter((s) => !s.startsWith('NOTE'));
  return { ok: fails.length === 0, missed: (audit.missed || []).length, waits: (audit.waited || []).length, maxWaitS: +worst.toFixed(3), why };
}

/* ------------------------------------------------------------------------------------------ the Node twin ---- */

/** A stand-in Web Audio object: every node, param and method exists and does nothing. */
function stub() {
  const f = function () { return stub(); };
  return new Proxy(f, {
    get(t, k) {
      if (k === 'value') return t._v ?? 0;
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then') return undefined;
      if (!(k in t)) t[k] = stub();
      return t[k];
    },
    set(t, k, v) { if (k === 'value') t._v = v; else t[k] = v; return true; },
    apply() { return stub(); },
  });
}

/**
 * The page's fetch and decode times (two first-hour runs at 7a7743ef, leg 3): a row is in `base` s after its fetch
 * starts plus its size at `bytesPerS`; four rows at a time (the bank's own default).
 */
export const PAGE_MODEL = Object.freeze({ base: 0.03, bytesPerS: 4e6, frameS: [0.05, 0.05, 0.053], laterFrameS: 1 / 60 });

/**
 * Play a Continue in Node: she is set down at `at` ({ x, z }) and stands there `seconds` s with control. The game's
 * own SampleBank (late phase, ranked by the game's lateRank and the director's place weights), ZoneEmitters (the forge's
 * fire) and first-hour director (HourAudio: the beds, the Holds' work, the forge). `wants: false` plays the bank as it
 * was before the fix (no wants: a loop asked for early is played with nothing to play).
 * @returns {{ audit: ReturnType<SampleBank['lateAudit']>, grade: ReturnType<typeof gradeLateReady>, lateStartS: number }}
 */
export async function playContinue({ at, seconds = 3, wants = true, model = PAGE_MODEL } = {}) {
  const realNow = performance.now, realFetch = globalThis.fetch;
  let now = 0;                      // ms, the simulated clock
  const due = [];                   // { t (ms), resolve }
  const after = (s) => new Promise((resolve) => due.push({ t: now + s * 1000, resolve }));
  const ac = stub();
  Object.defineProperty(ac, 'currentTime', { get: () => now / 1000 });
  ac.sampleRate = 48000; ac.state = 'running';
  ac.decodeAudioData = (ab) => Promise.resolve({ duration: 20, numberOfChannels: 2, length: 960000, sampleRate: 48000, bytes: ab.byteLength });
  try {
    performance.now = () => now;
    const bank = new SampleBank();
    const byFile = new Map(bank.manifest.map((r) => [bank.base + r.file, r]));
    globalThis.fetch = async (url) => {
      const row = byFile.get(url);
      const bytes = row?.bytes ?? 1000;
      await after(model.base + bytes / model.bytesPerS);
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(bytes) };
    };
    if (!wants) { bank.loopReady = undefined; bank.noteWant = undefined; }
    // the boot bank is in before control (its rows are not graded here): mark it loaded
    bank.loaded = true;
    const events = (() => { const m = new Map(); return { on(n, f) { (m.get(n) || m.set(n, []).get(n)).push(f); }, off() {}, emit(n, p) { for (const f of m.get(n) || []) f(p); } }; })();
    const ctx = { events, player: { position: { x: at.x, y: 0, z: at.z }, heading: 0 }, terrain: { getHeight: () => 0 }, environment: { w: { calima: 0 } }, regions: { map: new RegionMap().build() } };
    const buses = stub();
    const game = { ctx, ac, buses, bank, zones: null, played: [] };
    game.zones = new ZoneEmitters(ac, buses, bank);
    // GameAudio.playAt / play2D: the bank's pick (a late set's ask is logged), else nothing to play
    game.playAt = (set) => { const p = bank.pick(set); game.played.push({ set, at: now / 1000, ok: !!p }); return !!p; };
    game.play2D = game.playAt;
    const h = new HourAudio(game);
    game.hour = h;
    h._bind(); h.ready = true;
    // control: the Continue's first frames are slow (the start's work under the loading sheet); the late bank starts
    // LATE_AFTER_FRAMES frames after game-start (GameAudio._startLate: the place she is in first, its beds before its
    // one-shots, by the director's own weights)
    const controlAt = now;
    let frame = 0, lateStartS = null;
    const step = async (dt) => {
      now += dt * 1000;
      for (let i = due.length - 1; i >= 0; i--) if (due[i].t <= now) { due[i].resolve(); due.splice(i, 1); }
      for (let k = 0; k < 8; k++) await null;      // let the bank's promise chains run
    };
    while (now < seconds * 1000) {
      const dt = frame < model.frameS.length ? model.frameS[frame] : model.laterFrameS;
      await step(dt);
      frame++;
      if (frame === LATE_AFTER_FRAMES) {
        h._zoneTargets(ctx.player);
        const rank = (row) => lateRank(row, new Set(), (pl) => h.placeWeight(pl));
        bank.loadLate(ac, { rank, controlAt });
        lateStartS = +((now - controlAt) / 1000).toFixed(3);
      }
      h.update(dt, true);
    }
    const audit = bank.lateAudit();
    return { audit, grade: gradeLateReady(audit), lateStartS, played: game.played };
  } finally {
    performance.now = realNow;
    globalThis.fetch = realFetch;
  }
}

/* --------------------------------------------------------------------------------------------- the page ---- */

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const i = process.argv.indexOf('--report');
  if (i < 0) {
    console.log('usage: node tools/gates/audio/late-ready.mjs --report <a first-hour or hour-two run\'s report.json>');
    process.exit(2);
  }
  const r = JSON.parse(readFileSync(process.argv[i + 1], 'utf8'));
  let ok = true, read = 0;
  for (const l of r.legs || []) {
    // a leg whose runner did not save the late bank's log is not graded (hour-two.mjs does not save it yet)
    if (!l.lateAudit || l.lateAudit.error) { console.log(`A-late-ready leg ${l.leg}: NOT READ (the run saved no late-bank log)`); continue; }
    read++;
    const g = gradeLateReady(l.lateAudit);
    ok = ok && g.ok;
    console.log(`A-late-ready leg ${l.leg}: ${g.ok ? 'PASS' : 'FAIL'}; ${l.lateAudit?.asked ?? '?'} asked, ${g.missed} missed, ${g.waits} waited (longest ${g.maxWaitS} s)`);
    for (const w of g.why) console.log(`  ${w}`);
  }
  console.log(`A-late-ready: ${!read ? 'NOT READ' : ok ? 'PASS' : 'FAIL'} (${read} legs graded)`);
  process.exit(read && ok ? 0 : 1);
}
