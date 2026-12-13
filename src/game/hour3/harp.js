import { QuestSpine } from '../quest/spine.js';
import { fill, makeStrings } from '../strings.js';
import { TEXT } from '../text.js';
import harpText from '../text/quests/the-harp.json';
import mistfoldBarks from '../text/barks/mistfold.json';
import w4 from '../text/w4.json';
import { saveFieldsOf } from '../save/fields.js';
import {
  HARP_ID, HARP_STAGES, HARP_REWARD, WINCH_IDS, NETTERS_R, WATER_AFTER_S, givenNow, tickLine, crankStep, pitchWord, overshot, winchOfStage,
  setPitch, TUNE_HOLD_S,
} from '../quest/harp-plan.js';
import { HARP_FRAME, turn, winchNow, winchById, resetWinches } from '../../world/sites/fogharp-layout.js';
import { TAVO_ANCHOR } from '../../world/npc/people/fogcatchers.js';
import { NETS } from '../../world/blockout/places.js';

/**
 * "THE HARP", LIVE (Milestone 4, area F; BUILD M4.2, HR2). The plan and its rules are src/game/quest/harp-plan.js; every
 * word is src/game/text/quests/the-harp.json and src/game/text/barks/mistfold.json (W4). It publishes
 * `ctx.quests['the-harp']` (the spine: report().reached is what the hour-three runner reads, by the beats' own ids) and
 * `ctx.hour3.harp` (this), and keeps the save seam's `hour3` field (src/game/save/fields.js, HR6).
 *
 * Installed with hour three (src/game/hour3/grey.js; today only on the grey blockout, `?blockout=1`):
 *   offered       the spine starts the first frame she reaches Mistfold's street (`ctx.hour3.mistfold.reached`)
 *   Tavo          TALK at Tavo (his prompt follows him on his loop) plays 'harp', only with the Fog-Netters present (HR2);
 *                 without them he says so and the game emits 'harp-refused' { reason } (rule 26). After the water,
 *                 TALK at him again plays 'harp-done' and pays the reward
 *   Nesra         TALK at Nesra at the net frames plays 'nesra'
 *   the winches   each stage waits on the game's own 'winch:tuned' { id }. Until area B's winch verb stands
 *                 (`ctx.harpWinches.live`), the quest's stand-in bar works the current winch through the seam's own turn()
 *                 (harp-plan.js crankStep); Nesra whistles each winch's note as she reaches its bar (a subtitle, so the
 *                 quest also reads with the sound off), and the field note's five ticks light as they are tuned
 *   the water     2.5 s after the fifth is tuned: 'harp:water' { cables: 5 }
 *   the reward    Mistfold's growth and the baskets running, nothing else: 'quest-rewarded' { quest, growth, baskets }
 *                 and 'mistfold:grown' (area B and C grow the town and run the baskets on it)
 * `standIn` says which pieces are the quest's own stand-ins on grey (netters, Nesra, the winches' bar), so the runner lists
 * them under `grey` and a beat passed on them is never read as the finished beat.
 */
const TALK_R = 3.0;
const WINCH_R = 2.6;
/** Nesra whistles a winch's note when Brea comes within this of its bar (m). */
const NOTE_R = 9;
/** A Sonde nearer than this while she works the winches gets Brea's 'sonde-near' turn (m). */
const SONDE_NEAR_R = 40;
/** Where Nesra stands (and her stand-in's prompt on grey): on the street side of the first net frame, 2.5 m off it. */
export const NESRA_PLACE = Object.freeze({ x: NETS[0].x, z: NETS[0].z + 2.5 });

export class HarpQuest {
  constructor(ctx, hour3) {
    this.ctx = ctx;
    this.H = hour3;
    this.T = harpText;
    // W4's speakers (Tavo, Nesra) join the slice's here, so none of hour three's words ride in the first load (EN3)
    this.S = makeStrings({ ...TEXT, index: { ...TEXT.index, speakers: { ...TEXT.index.speakers, ...w4.speakers } }, quest: harpText, extraCards: [], extraSighting: [] });
    this.notes = mistfoldBarks.sets.find((s) => s.id === 'netter-notes')?.lines ?? [];
    this.spine = new QuestSpine({ strings: this.S, hooks: this._hooks(), id: HARP_ID, stages: HARP_STAGES, reward: HARP_REWARD, triangles: {}, closingCard: null });
    // the field note carries the five ticks (HR2's sound-off row): {ticks} in the stage's note
    const noteText = this.spine.noteText.bind(this.spine);
    this.spine.noteText = () => fill(noteText(), { ticks: this.ticks() });
    // a talk scene's end is the game's own event on the bus too ('scene-done' {scene, exit, questId}): the spine hears it
    // first (the stage completes), then anything listening (the hour-three runner grades the Tavo and Nesra beats on it,
    // rule 26; until this the page run saw the scenes end and the stage turn, but no event)
    const notify = this.spine.notify.bind(this.spine);
    this.spine.notify = (type, e = {}) => {
      const r = notify(type, e);
      if (type === 'scene-done') ctx.events?.emit?.('scene-done', { ...e, questId: HARP_ID });
      return r;
    };
    this.tuned = new Set();
    this.bar = { dir: 0, notchT: 0 };
    this.water = false;
    this.waterT = null;
    this.grown = false;
    this.noted = new Set();
    this.standIn = { netters: false, nesra: false, winches: false };
    this.stats = { refusals: [], notches: 0, overshoots: 0, grips: 0, tunedAt: {}, sondeFog: null, water: null };
    this.entry = {};
    ctx.quests = { ...(ctx.quests || {}), [HARP_ID]: this.spine };
    hour3.harp = this;
    try { this._unsave = saveFieldsOf(ctx).register('hour3', { get: () => this.serialize(), set: (v) => this.restore(v) }); } catch (e) { console.warn('[harp] save field:', e?.message || e); }
    this._listen();
  }

  get sys() { return this.ctx.systemsGame ?? null; }

  ticks() { return tickLine(this.tuned, this.T.ticks); }

  /* ------------------------------------------------------------ hooks */

  _hooks() {
    const ctx = this.ctx;
    return {
      note: () => {
        if (!this.spine?.started) return;
        if (ctx.progression) ctx.progression.tracked = HARP_ID;
        ctx.events?.emit?.('quest-objective', { questId: HARP_ID, label: this.spine.noteText() });
      },
      turn: (on, c, vars) => this.sys?.present?.subtitle?.(c.lines.map((l) => fill(l, vars)), this.S.speakers.brea.name),
      scene: (id, scene) => this._scene(id, scene),
      log: (stage, line) => this.sys?.events?.push?.({ t: this.spine.t, quest: HARP_ID, stage, line }),
      checkpoint: (reason) => ctx.progression?.checkpoint?.(`${HARP_ID}:${reason}`),
      reward: (r, words) => this._reward(r, words),
      done: () => ctx.events?.emit?.('quest-complete', { questId: HARP_ID }),
    };
  }

  _scene(id, scene) {
    const sys = this.sys;
    if (typeof sys?._playScene === 'function') return sys._playScene(id, scene, this.spine, this.S);
    this.spine.notify('scene-done', { scene: id, exit: true });
    return null;
  }

  _reward(r, words) {
    const ctx = this.ctx;
    this.grown = true;
    ctx.progression?.banner?.(this.T.title, (words || []).join('  ·  '), 'quest');
    ctx.events?.emit?.('quest-rewarded', { quest: HARP_ID, growth: r.growth, baskets: r.baskets, words });
    ctx.events?.emit?.('mistfold:grown', { by: HARP_ID, baskets: r.baskets });
  }

  /* ------------------------------------------------------------ who stands there */

  _person(id) { try { return this.ctx.people?.byId?.(id) ?? null; } catch { return null; } }

  /** Tavo's place now: where he stands on his loop, else his anchor (the archive door). */
  _tavoAt() {
    const g = this._person('tavo')?.group?.position;
    return g ? { x: g.x, z: g.z } : { x: TAVO_ANCHOR.x, z: TAVO_ANCHOR.z };
  }

  /** Fog-Netters within NETTERS_R of Tavo (area C's roster: Mistfold persons whose id starts 'netter'). */
  netters() {
    const t = this._tavoAt();
    let n = 0;
    const persons = this.ctx.people?.fogcatchers?.persons;
    if (persons?.forEach) persons.forEach((p, id) => { const g = p?.group?.position; if (/^netter/.test(String(id)) && g && Math.hypot(g.x - t.x, g.z - t.z) <= NETTERS_R) n++; });
    // on the grey blockout no netter is built yet: the stand-in stands for them, and says so
    this.standIn.netters = n === 0 && !!this.H?.grey;
    return { netters: n, standIn: this.standIn.netters };
  }

  _nesraAt() {
    const g = this._person('nesra')?.group?.position;
    this.standIn.nesra = !g && !!this.H?.grey;
    return g ? { x: g.x, z: g.z } : this.standIn.nesra ? NESRA_PLACE : null;
  }

  /** Area B's winch verb, when it stands, works the winches itself and emits 'winch:tuned'; until then the stand-in bar. */
  _liveWinches() { return this.ctx.harpWinches?.live === true; }

  /* ------------------------------------------------------------ talk */

  /** The player spoke to Tavo or Nesra: this quest's scene when one of its stages waits on them. */
  talk(npc) {
    if (this.sys?.present?.busy) return null;
    const s = this.spine.current();
    if (!s || s.type !== 'talk' || s.npc !== npc) return null;
    if (s.id === 'tavo-harp') {
      const n = this.netters();
      if (!givenNow(n)) {
        const why = { reason: 'no netters', netters: n.netters, stage: s.id };
        this.stats.refusals.push({ ...why, t: +this.spine.t.toFixed(1) });
        this.ctx.events?.emit?.('harp-refused', why);
        const lines = this.T.refusals?.['no-netters'];
        if (lines) this.sys?.present?.subtitle?.(lines, this.S.speakers.tavo.name);
        return null;
      }
    }
    return this.spine.talk(npc);
  }

  /* ------------------------------------------------------------ the prompts */

  _entries() {
    const I = this.ctx.interactables;
    if (!I?.register || this.entry.tavo) return;
    const name = (who) => fill(this.T.prompts.talk, { name: this.S.speakers[who].name });
    const y = (p) => this.ctx.terrain?.getHeight?.(p.x, p.z) ?? 0;
    const pos = (p) => ({ x: p.x, y: y(p), z: p.z });
    this.entry.tavo = I.register({ position: pos(TAVO_ANCHOR), radius: TALK_R, hold: 0.3, label: name('tavo'), once: false, disabled: true, onInteract: () => this.talk('tavo') });
    this.entry.nesra = I.register({ position: pos(NESRA_PLACE), radius: TALK_R, hold: 0.3, label: name('nesra'), once: false, disabled: true, onInteract: () => this.talk('nesra') });
    // one prompt at each winch's bar: any untuned winch takes a turn, in any order (the stages still read them west to east)
    this.entry.winches = WINCH_IDS.map((id) => I.register({ position: pos(winchById(id)), radius: WINCH_R, hold: 0.35, label: this.T.prompts.winch, once: false, disabled: true,
      winch: id, onInteract: () => { this.stats.grips++; } }));
  }

  _place(entry, p) {
    if (!entry || !p) return;
    entry.position.x = p.x; entry.position.z = p.z;
    entry.position.y = this.ctx.terrain?.getHeight?.(p.x, p.z) ?? entry.position.y;
  }

  /* ------------------------------------------------------------ events */

  _listen() {
    const ev = this.ctx.events;
    if (!ev?.on) return;
    ev.on('winch:tuned', (e) => this._tuned(e));
    // the Sonde in the fog (area E's kind): passed unseen or its tether cut
    ev.on('sonde-fog', (e) => {
      if (!this.spine.started || this.spine.done) return;
      this.stats.sondeFog = { ...(e || {}), t: +this.spine.t.toFixed(1) };
      this.spine.notify('sonde-fog', e || {});
    });
  }

  _tuned(e) {
    const id = e?.id;
    if (!WINCH_IDS.includes(id) || this.tuned.has(id)) return;
    this.tuned.add(id);
    this.stats.tunedAt[id] = +this.spine.t.toFixed(1);
    if (this.tuned.size === 1) this._whistle(this.notes[5]);
    if (this.spine.started && !this.spine.done) this.spine.notify('winch:tuned', e);
    if (this.tuned.size === WINCH_IDS.length && !this.water && this.waterT == null) this.waterT = WATER_AFTER_S;
    this.spine._note();
  }

  _whistle(lines) {
    if (lines) this.sys?.present?.subtitle?.(lines, this.S.speakers.nesra.name);
  }

  /* ------------------------------------------------------------ the frame */

  update(dt) {
    const ctx = this.ctx;
    if (ctx.state !== 'playing') return;
    if (!this.spine.started && !this.spine.done && this.H?.mistfold?.reached) this.spine.start();
    if (!this.spine.started) return;
    this._entries();
    this.spine.update(dt, null);
    const cur = this.spine.current()?.id ?? null;
    const busy = !!this.sys?.present?.busy;
    // Tavo's and Nesra's prompts follow them
    const tavoWanted = cur === 'tavo-harp' || cur === 'mistfold-grows';
    if (this.entry.tavo) { this.entry.tavo.disabled = !tavoWanted || busy; if (tavoWanted) this._place(this.entry.tavo, this._tavoAt()); }
    const nesraAt = cur === 'nesra' ? this._nesraAt() : null;
    if (this.entry.nesra) { this.entry.nesra.disabled = !nesraAt || busy; if (nesraAt) this._place(this.entry.nesra, nesraAt); }
    if (cur === 'tavo-harp') this.netters();
    this._winches(dt, !!winchOfStage(cur));
    // a winch tuned before its stage came round (she tuned them out of order) counts the moment its stage is current
    const wc = winchOfStage(cur);
    if (wc && this.tuned.has(wc)) this.spine.notify('winch:tuned', { id: wc, earlier: true });
    this._sonde();
    if (this.waterT != null && !this.water) {
      this.waterT -= dt;
      if (this.waterT <= 0) {
        this.water = true;
        this.waterT = null;
        const e = { cables: this.tuned.size, at: { x: HARP_FRAME.site.x, z: HARP_FRAME.site.z }, standIn: !this._liveWinches() };
        this.stats.water = { t: +this.spine.t.toFixed(1) };
        ctx.events?.emit?.('harp:water', e);
        this.spine.notify('harp:water', e);
      }
    }
  }

  /**
   * The winches while the quest is at them: the stand-in bar while area B's verb is not built (harp-plan.js crankStep,
   * through the seam's own turn()). She works the bar of the untuned winch she stands at (within WINCH_R); every other
   * untuned winch is held by its pawl, and the seam counts its hold toward `tuned` (turn(id, 0, dt)).
   */
  _winches(dt, active) {
    const live = this._liveWinches();
    this.standIn.winches = !live && !!this.H?.grey;
    const entries = this.entry.winches || [];
    // (M4 build-out 4, area B, the smallest change here) Nesra whistles each note as Brea reaches its bar with area B's
    // winch verb live too, so the quest still reads with the sound off
    if (active && live) {
      const Q = this.ctx.player?.position;
      if (Q) for (const id of WINCH_IDS) {
        if (this.tuned.has(id) || this.noted.has(id)) continue;
        const w = winchById(id);
        if (Math.hypot(Q.x - w.x, Q.z - w.z) <= NOTE_R) { this.noted.add(id); this._whistle(this.notes[WINCH_IDS.indexOf(id)]); }
      }
    }
    if (!active || live) { for (const E of entries) E.disabled = true; this.bar.dir = 0; this.barId = null; return; }
    const P = this.ctx.player?.position;
    if (!P) return;
    const busy = !!this.sys?.present?.busy;
    let at = null, atD = Infinity;
    for (const id of WINCH_IDS) {
      if (this.tuned.has(id)) continue;
      const w = winchById(id), d = Math.hypot(P.x - w.x, P.z - w.z);
      if (d <= NOTE_R && !this.noted.has(id)) { this.noted.add(id); this._whistle(this.notes[WINCH_IDS.indexOf(id)]); }
      if (d <= WINCH_R && d < atD) { at = id; atD = d; }
    }
    if (at !== this.barId) { this.barId = at; this.bar = { dir: 0, notchT: 0 }; }
    const held = !!at && !busy && !!this.ctx.input?.isDown?.('KeyE');
    for (let k = 0; k < WINCH_IDS.length; k++) {
      const id = WINCH_IDS[k], w = winchById(id), E = entries[k];
      if (this.tuned.has(id)) { if (E) E.disabled = true; continue; }
      let r;
      if (id === at) {
        const now = winchNow(id);
        const step = crankStep(this.bar, held, now.pitch, w.target, dt);
        r = turn(id, step.dir, step.dt);
        if (step.notch) { this.stats.notches++; this.ctx.events?.emit?.('winch:notch', { id, pitch: r.pitch }); }
        if (overshot(this.bar.dir, r.pitch, w.target) && this.spine.say('overshot')) this.stats.overshoots++;
      } else r = turn(id, 0, dt);
      if (E) { E.disabled = busy; E.label = `${this.T.prompts.winch} · ${this.T.prompts[pitchWord(r.pitch, w.target)]}`; }
      if (r.tuned && !this.tuned.has(id)) {
        const e = { id, pitch: r.pitch, target: w.target, cents: +(r.pitch - w.target).toFixed(1), holdS: TUNE_HOLD_S, standIn: true };
        if (this.ctx.events?.emit) this.ctx.events.emit('winch:tuned', e);
        else this._tuned(e);
      }
    }
  }

  /** Brea's word on a Sonde in the bank while she works the winches (once). */
  _sonde() {
    if (this.spine.seen.turns.has('sonde-near') || !winchOfStage(this.spine.current()?.id)) return;
    const P = this.ctx.player?.position;
    if (!P) return;
    for (const m of this.ctx.machines?.list || []) {
      if (!m || m.kind !== 'sonde' || m.alive === false || !m.position) continue;
      if (Math.hypot(m.position.x - P.x, m.position.z - P.z) <= SONDE_NEAR_R) { this.spine.say('sonde-near'); return; }
    }
  }

  /* ------------------------------------------------------------ save (HR6) */

  serialize() {
    const winches = {};
    for (const id of WINCH_IDS) { const n = winchNow(id); winches[id] = { pitch: n.pitch, tuned: n.tuned }; }
    return { harp: { quest: this.spine.serialize(), winches, water: this.water, grown: this.grown, noted: [...this.noted] } };
  }

  restore(v) {
    resetWinches();
    this.tuned = new Set();
    this.noted = new Set();
    this.water = false; this.waterT = null; this.grown = false;
    this.bar = { dir: 0, notchT: 0 };
    const h = v?.harp;
    if (!h?.quest) { this.spine.reset(); return; }
    this.spine.restore(h.quest);
    for (const id of WINCH_IDS) {
      const s = h.winches?.[id];
      if (!s) continue;
      setPitch(id, Number(s.pitch) || 0);
      if (s.tuned) { turn(id, 0, TUNE_HOLD_S); this.tuned.add(id); }
    }
    this.water = !!h.water;
    this.grown = !!h.grown;
    for (const id of h.noted || []) this.noted.add(id);
    if (this.tuned.size === WINCH_IDS.length && !this.water) this.waterT = WATER_AFTER_S;
  }

  report() {
    const r = this.spine.report();
    const pitches = Object.fromEntries(WINCH_IDS.map((id) => { const n = winchNow(id); return [id, { pitch: n.pitch, target: winchById(id).target, tuned: n.tuned }]; }));
    return { stage: this.spine.current()?.id ?? null, reached: r.reached, done: r.done, ticks: this.ticks(), tuned: [...this.tuned], water: this.water, grown: this.grown,
      standIn: { ...this.standIn }, pitches, stats: this.stats };
  }

  dispose() {
    const I = this.ctx.interactables;
    // entry.winches is a list (one prompt per winch); the rest are single prompts
    for (const e of Object.values(this.entry).flat()) I?.unregister?.(e);
    this.entry = {};
    this._unsave?.();
  }
}

/** Install beside hour three's grey (once): the quest and its update as a system of the game. */
export function installHarp(ctx, hour3) {
  if (hour3.harp) return hour3.harp;
  const q = new HarpQuest(ctx, hour3);
  ctx.game?.systems?.push?.(q);
  return q;
}
