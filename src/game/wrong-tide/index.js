import { QuestSpine } from '../quest/spine.js';
import { fill, makeStrings } from '../strings.js';
import { TEXT, TEXT_W2 } from '../text.js';
import wrongTideText from '../text/quests/wrong-tide.json';
import cardsW3 from '../text/cards/hour-two-w3.json';
import { ResurveyLive } from '../resurvey/live.js';
import { RESURVEY } from '../quest/scar-plan.js';
import { TRUE_GROUND_ID } from '../quest/scar-plan.js';
import { TRIG, TRIG_TOP } from '../../world/island/sites.js';
import { site as layoutSite } from '../../world/sites/layout.js';
import { vec3 } from '../../world/settlements/brazier.js';
import { streetPoint } from '../../world/settlements/saltrow-layout.js';
import { buildBenchmark2 } from '../../world/sites/benchmark2.js';
import { ensureBrine, stepBrine } from '../../combat/brineOnHer.js';
import { TIDE, panOpen } from '../../instruments/kinds/gauge-rules.js';
import { PLACES, S_PER_GAME_HOUR } from '../hour2/plan.js';
import {
  WRONG_TIDE_ID, GLASS_LINE_ID, WRONG_TIDE_STAGES, WRONG_TIDE_REWARD, SCUTES, B2, FOLLOW, PAD_R, MARKS, PAN, Follow, postFound, offered, tideRestHours,
} from './plan.js';
import { MAKE_RECKONER, canMake, rungIndex } from './ladder.js';

/**
 * "THE WRONG TIDE", LIVE (Milestone 3 area G1; bible §11.3). The plan and its rules are ./plan.js and ./ladder.js; every word
 * is src/game/text/quests/wrong-tide.json. Installed by the systems runtime beside the hour-two hub. Publishes
 * `ctx.quests['wrong-tide']` (the spine; the hour-two runner reads report().reached by leg 5's beat ids), `ctx.wrongTide`
 * (this) and its part of the hour-two save field (`ctx.hour2.part('wrong-tide', ...)`).
 *
 *   offered     once "A Line Over the Glass" is done; TALK at Ansel, or 2 s within 6 m of her, plays 'tide' and starts it
 *   the rest    the cistern's Brazier offers REST UNTIL THE TIDE TURNS (braziers.tideFor); the Gauge's clock is carried to
 *               TIDE.leadS before it sets out (gauge.js tideTurn). Waiting for its own clock works as well
 *   the walk    she follows it out of Sluice 3, most of its walk (Follow: metres of it) -> 'tide-followed'; lost: the next tide
 *   the post    Benchmark 2 (src/world/sites/benchmark2.js, built when the quest is offered) -> 'benchmark-found'
 *   the survey  ResurveyLive at the post: T1, T6 and the Ring; done: the Pans are true ground (a WALK THE LINE node), the
 *               Gauge goes home on the Pan Houses' clock (panClock)
 *   the return  'gauge-returned' { pan }: it stands at Sluice 3 and sheds three float scutes (the quest's yield)
 *   the rung    a prompt at the guild house: salt ×40 and the scutes make rung 3; she wears it
 *   the pans    raked again: salt ×5 a rake, ×20 a pan, refilled when Sluice 3 opens on the Pan Houses' clock
 *   node        a prompt at the post, once true: WALK THE LINE TO BENCHMARK 1 (and the stud's own prompt reaches B2)
 * The Gauge is spared while the quest runs (it never dies of her blows; gauge.js SPARED_FLOOR). Nothing here writes her place.
 */
const NEAR_POST_M = 220;

export class WrongTideQuest {
  constructor(ctx, sys) {
    this.ctx = ctx;
    this.sys = sys;
    this.S = makeStrings({ ...TEXT, quest: wrongTideText, extraCards: [...(TEXT_W2.tutorial?.cards || []), ...cardsW3.cards], extraSighting: TEXT_W2.sighting?.cards || [] });
    this.T = wrongTideText;
    const A = sys?.A ?? {};
    this.A = {
      gauge: PLACES.gauge, b2: { x: B2.x, z: B2.z }, brazier: PLACES.brazier, 'guild-stud': PLACES.guildStud,
      pans: A.pans ? { x: A.pans.x, z: A.pans.z } : { x: -320, z: 293 }, make: null,
    };
    this._placeMake();
    this.follow = new Follow();
    this.spine = new QuestSpine({ strings: this.S, hooks: this._hooks(), id: WRONG_TIDE_ID, stages: WRONG_TIDE_STAGES, reward: WRONG_TIDE_REWARD, triangles: {}, closingCard: null });
    // (the objective shows how much of its walk she has followed)
    { const base = this.spine.noteText.bind(this.spine); this.spine.noteText = () => { const n = base(); return this.spine.current()?.id === 'gauge-tide' && this.follow.m > 0 ? `${n}  ${Math.floor(this.follow.m)} / ${FOLLOW.needM} m` : n; }; }
    this.stats = { followS: 0, followM: 0, lost: 0, why: null, scutes: 0, raked: 0, made: null, rests: 0, refused: null, gaugeHome: null };
    this.pan = { left: PAN.holds };
    this.entry = {};
    this.post = null;
    this.resurvey = null;
    this._nearAnsel = 0;
    ctx.quests = { ...(ctx.quests || {}), [WRONG_TIDE_ID]: this.spine };
    ctx.wrongTide = this;
    ctx.armory = { ...(ctx.armory || {}), rungs: { ...(ctx.armory?.rungs || {}), reckoner: MAKE_RECKONER } };
    if (ctx.armory && !ctx.armory.rungsOwned) ctx.armory.rungsOwned = () => { const i = rungIndex(sys?.rung ?? 'starter'); return ['starter', 'scout', 'reckoner', 'veil', 'pioneer', 'vanguard', 'arcane', 'celestial'].slice(0, i + 1); };
    ctx.hour2?.part?.(WRONG_TIDE_ID, { get: () => this._get(), set: (v) => this._set(v) });
    if (ctx.braziers) ctx.braziers.tideFor = (id) => this.tideFor(id);
    ensureBrine(ctx);
    this._listen();
    this._wraps();
  }

  _placeMake() {
    // in the guild house's little square, off the stud and off Ansel (its own 2.2 m prompt; the stud's WALK THE LINE is 2.2 m
    // and Ansel's TALK 3 m: each is nearer than this one only at its own place)
    this.A.make = streetPoint(42.6, -1.9);
  }

  /* ------------------------------------------------------------ save */

  _get() { return { quest: this.spine.serialize(), pan: { left: this.pan.left }, pansTrue: this.pansTrue(), stats: { scutes: this.stats.scutes } }; }

  _set(v) {
    this.follow.reset();
    this.resurvey?.dispose(); this.resurvey = null;
    this._gaugeSet = false;
    if (v?.quest) { this.spine.restore(v.quest); this.pan.left = v.pan?.left ?? PAN.holds; this.stats.scutes = v.stats?.scutes ?? 0; return; }
    // a fixture or an older shape: { done: true }
    if (v?.done) { this.spine.start(); for (const s of WRONG_TIDE_STAGES) { const r = this.spine.st[s.id]; r.state = 'done'; this.spine.order.push({ id: s.id, t: 0 }); } this.spine.rewarded = true; this.spine.restore({ ...this.spine.serialize(), done: true, rewarded: true, idx: WRONG_TIDE_STAGES.length }); return; }
    this.spine.reset();
  }

  newGame() { this.spine.reset(); this.follow.reset(); this.pan.left = PAN.holds; this.stats.scutes = 0; this._gaugeSet = false; this.resurvey?.dispose(); this.resurvey = null; this.keeper()?.panClock?.(false); this._dropPost(); }

  /* ------------------------------------------------------------ hooks */

  _hooks() {
    const ctx = this.ctx;
    const keys = { alidade: 'V', bearing: 'T', interact: 'E', crouch: 'C', slot: '1' };
    return {
      note: () => {
        if (!this.spine?.started) return;
        if (ctx.progression) ctx.progression.tracked = WRONG_TIDE_ID;
        ctx.events?.emit?.('quest-objective', { questId: WRONG_TIDE_ID, label: this.spine.noteText() });
      },
      card: (id, c) => ctx.hud?.showTip?.({ id: `w3-${id}`, title: c.head || '', body: fill(c.body, { keys }), keys: [] }),
      turn: (on, c, vars) => this.sys?.present?.subtitle?.(c.lines.map((l) => fill(l, { ...vars, keys })), this.S.speakers.brea.name),
      scene: (id, scene) => {
        if (typeof this.sys?._playScene === 'function') return this.sys._playScene(id, scene, this.spine, this.S);
        this.spine.notify('scene-done', { scene: id, exit: true });
        return null;
      },
      log: (stage, line) => this.sys?.events?.push?.({ t: this.spine.t, quest: WRONG_TIDE_ID, stage, line }),
      checkpoint: (reason) => ctx.progression?.checkpoint?.(`${WRONG_TIDE_ID}:${reason}`),
      reward: (r, words) => {
        ctx.progression?.banner?.(this.T.title, (words || []).join('  ·  '), 'quest');
        ctx.events?.emit?.('quest-rewarded', { quest: WRONG_TIDE_ID, rung: r.rung, words });
      },
      done: () => ctx.events?.emit?.('quest-complete', { questId: WRONG_TIDE_ID }),
    };
  }

  _wraps() {
    const sys = this.sys;
    if (!sys || sys.__wrongTideWraps) return;
    sys.__wrongTideWraps = true;
    if (typeof sys.talk === 'function') {
      const talk = sys.talk.bind(sys);
      sys.talk = (npc) => {
        if (npc === 'ansel' && this.waiting() && !sys.present?.busy) { this.start(); return; }
        return talk(npc);
      };
    }
    if (typeof sys.newGame === 'function') { const ng = sys.newGame.bind(sys); sys.newGame = (...a) => { this.newGame(); return ng(...a); }; }
  }

  /** Offered and not begun: what Ansel has to say next. */
  waiting() {
    if (this.spine.started || this.spine.done) return false;
    const q = this.ctx.quests || {};
    return offered(q[GLASS_LINE_ID]) && !!(q[TRUE_GROUND_ID]?.done);
  }

  start() {
    if (this.spine.started) return false;
    this.follow.reset();
    this.spine.start();
    return true;
  }

  /* ------------------------------------------------------------ the Gauge */

  keeper() { const k = this.ctx.machines?._gaugeKeeper; return k && k.alive !== false && !k._disposed ? k : null; }

  pansTrue() { return !!this.ctx.trueGround?.isTrue?.('pans'); }

  /** The cistern's extra stop while the tide is waited on: the hour she wakes, TIDE.leadS before the Gauge sets out. */
  tideFor(id) {
    if (id !== 'cistern' || this.spine.current()?.id !== 'gauge-tide' || this.follow.done) return null;
    const k = this.keeper(), env = this.ctx.environment;
    if (!k || !env || !Number.isFinite(env.time)) return null;
    const s = k.leavesIn?.() ?? null;
    const h = tideRestHours(s ?? 300, TIDE.leadS, S_PER_GAME_HOUR);
    return (env.time + h) % 24;
  }

  _listen() {
    const ev = this.ctx.events;
    if (!ev?.on) return;
    const on = (n, fn) => ev.on(n, (e) => { try { fn(e || {}); } catch (err) { this.errors = (this.errors ?? 0) + 1; this.lastError = String(err?.message || err); } });
    on('brazier-rest', (e) => {
      if (e.choice !== 'tide') return;
      this.stats.rests++;
      this.keeper()?.tideTurn?.(TIDE.leadS);
    });
    on('gauge-left', () => { if (this.spine.current()?.id === 'gauge-tide') { this.follow.reset(); this._gaugeAt = null; this.spine._turn('gauge-leaves'); } });
    on('gauge-returned', (e) => {
      if (!e.pan || this.spine.current()?.id !== 'clock-returns') return;
      this.stats.gaugeHome = +this.spine.t.toFixed(1);
      this._yieldScutes();
      this.spine.notify('gauge-returned', { pan: true });
    });
    on('gauge-sluice', (e) => { if (e.open && e.by === 'pan') this.pan.left = PAN.holds; });
    on('rested', () => {});
  }

  _yieldScutes() {
    const inv = this.ctx.inventory, have = inv?.count?.(SCUTES.item) ?? 0;
    if (have < SCUTES.n) inv?.add?.(SCUTES.item, SCUTES.n - have);
    this.stats.scutes = SCUTES.n;
    this.ctx.events?.emit?.('gathered', { source: 'gauge', item: SCUTES.item, n: SCUTES.n });
  }

  /* ------------------------------------------------------------ Benchmark 2 */

  _wantPost() {
    if (this._postForced) return true;
    if (this.ctx.params?.has?.('shot')) return false;
    return this.spine.started || this.spine.done || this.waiting() || this.pansTrue();
  }

  _post() {
    const ctx = this.ctx, want = this._wantPost();
    if (!want) return;
    const p = ctx.player?.position;
    const near = !p || Math.hypot(p.x - B2.x, p.z - B2.z) < NEAR_POST_M;
    if (!this.post && near && ctx.scene && ctx.terrain) {
      this.post = buildBenchmark2({ terrain: ctx.terrain, x: B2.x, z: B2.z });
      ctx.scene.add(this.post.group);
      const C = ctx.collision;
      if (C?.register) {
        try { this._postCol = C.register({ kind: 'prop', ref: this.post.group, camera: false, shape: { type: 'capsule', a: [B2.x, this.post.foot, B2.z], b: [B2.x, this.post.top - 0.1, B2.z], radius: 0.12 } }); } catch (err) { this._postCol = null; this.lastError = String(err?.message || err); }
      }
    }
  }

  _dropPost() {
    if (!this.post) return;
    if (this._postCol) { try { this.ctx.collision?.unregister?.(this._postCol); } catch { /* none */ } this._postCol = null; }
    this.post.dispose();
    this.post = null;
  }

  /** F-stagings: stand the post up on a ?shot page. */
  stagePost() { this._postForced = true; this._post(); return !!this.post; }
  unstagePost() { this._postForced = false; this._dropPost(); }

  /** The WALK THE LINE place of a node this quest owns (src/game/hour.js walkTheLine reads it). */
  node(id) { return id === B2.id ? { id, name: B2.name, x: B2.x, z: B2.z } : null; }

  marks() {
    const T = this.ctx.terrain, g = (x, z) => T?.getHeight?.(x, z) ?? 0;
    const out = [];
    for (const id of MARKS) {
      if (id === 'sounding-ring') { const r = layoutSite('sounding-ring'); const y = g(r.x, r.z); out.push({ id, label: 'RING', x: r.x, z: r.z, y0: y, y1: y + 32.8 }); continue; }
      const t = TRIG.find((q) => q.id === id), y = g(t.x, t.z);
      out.push({ id, label: id, x: t.x, z: t.z, y0: y, y1: y + TRIG_TOP });
    }
    return out;
  }

  _survey(dt) {
    const on = this.spine.current()?.id === 'resurvey-b2';
    if (on && !this.resurvey) {
      const spine = this.spine, ctx = this.ctx;
      this.resurvey = new ResurveyLive(ctx, {
        at: { x: B2.x, z: B2.z }, marks: this.marks(), rules: { ...RESURVEY, padR: PAD_R, benchmark: B2.id },
        hooks: {
          // nothing but a Peg or a Plumb comes to look here; the Gauge stands by its post and is nobody's looker
          refuses: (k) => k === 'gauge' || !!ctx.trueGround?.isCorrecting?.(k),
          start: () => ctx.events?.emit?.('resurvey-start', { benchmark: B2.id }),
          bearing: (r) => { spine.notify('bearing-taken', { benchmark: B2.id, n: r.n }); ctx.events?.emit?.('resurvey-bearing', { benchmark: B2.id, ...r }); },
          done: (rep) => this._surveyed(rep),
        },
      });
    }
    if (!this.resurvey) return;
    this.resurvey.arm(on);
    if (on) this.resurvey.update(dt);
  }

  _surveyed(rep) {
    const ctx = this.ctx, bearings = (rep.bearings || []).map((b) => b.bearing);
    this.surveyReport = rep;
    ctx.trueGround?.makeTrue?.('pans', { benchmark: B2.id, hour: ctx.environment?.time ?? 0 });
    ctx.events?.emit?.('true-ground', { region: 'pans', benchmark: B2.id });
    ctx.events?.emit?.('benchmark-resurveyed', { id: B2.id, region: B2.region });
    ctx.events?.emit?.('resurvey-done', { benchmark: B2.id, bearings, report: rep });
    ctx.events?.emit?.('travel-node', { id: B2.id, quest: WRONG_TIDE_ID });
    this.spine.notify('resurvey-done', { benchmark: B2.id, bearings });
    this._gaugeSet = true;
    this.keeper()?.panClock?.(true);
  }

  /* ------------------------------------------------------------ the prompts */

  _entries() {
    const I = this.ctx.interactables;
    if (!I?.register || this.entry.make) return;
    const T = this.ctx.terrain, at = (p, up = 0) => vec3(p.x, (T?.getHeight?.(p.x, p.z) ?? 0) + up, p.z);
    const note = (id) => (this.S.stage(id)?.note ?? id).toUpperCase();
    this.entry.make = I.register({ position: at(this.A.make), radius: 2.0, hold: 0.8, label: note('rung-3'), once: false, disabled: true, onInteract: () => this.make() });
    this.entry.rake = I.register({ position: at(this.A.pans), radius: 6.5, hold: 0.5, label: this.sys?.S?.systems?.prompts?.rake ?? 'RAKE', once: false, disabled: true, onInteract: () => this.rake() });
    this.entry.line = I.register({ position: at(B2, 1.0), radius: 3.2, hold: 0.5, label: 'WALK THE LINE TO BENCHMARK 1', once: false, disabled: true, onInteract: () => this.walkLine() });
  }

  owned() { return this.sys?.rung ?? 'starter'; }

  /** Make rung 3: salt ×40 and three scutes, at the guild house; she wears it. */
  make() {
    const inv = this.ctx.inventory, c = (id) => inv?.count?.(id) ?? 0;
    const why = canMake({ owned: this.owned(), salt: c('metal-shards'), scutes: c(SCUTES.item) });
    this.stats.refused = why.ok ? null : why.why;
    if (!why.ok) {
      // what is short, in the counted words of the prompt's own line
      const line = why.why === 'salt' ? `SALT ${c('metal-shards')} / ${MAKE_RECKONER.salt}` : why.why === 'scutes' ? `FLOAT SCUTES ${c(SCUTES.item)} / ${MAKE_RECKONER.scutes}` : null;
      if (line) this.ctx.hud?.showTip?.({ id: 'wt-short', title: 'BRINE-CURED', body: line, keys: [] });
      return { ok: false, why: why.why };
    }
    for (const [id, n] of MAKE_RECKONER.items) {
      if (typeof inv.take === 'function') inv.take(id, n);
      else if (inv.counts) inv.counts.set(id, Math.max(0, (inv.counts.get(id) ?? 0) - n));
    }
    this.sys.rung = MAKE_RECKONER.rung;
    this.stats.made = { t: +this.spine.t.toFixed(1) };
    const worn = this.sys.wear?.(MAKE_RECKONER.rung);
    this.ctx.events?.emit?.('rung-granted', { rung: MAKE_RECKONER.rung, quest: WRONG_TIDE_ID });
    this.ctx.events?.emit?.('rung-made', { rung: MAKE_RECKONER.rung });
    this.spine.notify('rung-made', { rung: MAKE_RECKONER.rung });
    return { ok: true, worn };
  }

  rake() {
    if (!(this.pan.left > 0)) return false;
    const n = Math.min(PAN.perRake, this.pan.left);
    this.pan.left -= n;
    this.stats.raked += n;
    this.ctx.inventory?.add?.('metal-shards', n);
    this.ctx.events?.emit?.('gathered', { source: 'pan', item: 'metal-shards', n });
    return true;
  }

  /** WALK THE LINE from Benchmark 2 to Benchmark 1 (the seam refuses while Flagged or with an Instrument wary near). */
  walkLine() {
    const T = this.ctx.travel, id = this._lineTo();
    if (!T || !id) return { ok: false, why: 'no-node' };
    const p = this.ctx.player.position, from = { x: p.x, z: p.z }, r = T.walkTheLine(id), env = this.ctx.environment;
    if (r?.ok && env?.setTime && Number.isFinite(env.time)) env.setTime(env.time + Math.hypot(p.x - from.x, p.z - from.z) / 5 / S_PER_GAME_HOUR);
    return r;
  }

  _lineTo() { const T = this.ctx.travel; return T?.nodes?.().find((n) => n !== B2.id && T.canWalk(n) == null) ?? null; }

  /* ------------------------------------------------------------ the frame */

  update(dt) {
    const ctx = this.ctx;
    stepBrine(ctx, dt);
    if (ctx.state !== 'playing') return;
    const p = ctx.player?.position;
    if (!p) return;
    this._post();
    // a record continued past the survey: the Gauge on the Pan Houses' clock, at Sluice 3
    const k = this.keeper();
    if (k) {
      // (the quest needs it alive from the first hour on: spared until the rung is made, not only while the quest runs)
      k.spare = !this.spine.done;
      k.brisk = this.spine.current()?.id === 'gauge-tide' || this.spine.current()?.id === 'find-b2';
      if (this.pansTrue() && !this._gaugeSet) { this._gaugeSet = true; k.panClock?.(true, { quiet: this.spine.current()?.id !== 'clock-returns' }); }
    }
    if (this.waiting()) {
      const e = this.sys?.entry?.ansel?.position, near = e && Math.hypot(p.x - e.x, p.z - e.z) < 6;
      this._nearAnsel = near && !this.sys?.present?.busy ? this._nearAnsel + dt : 0;
      if (this._nearAnsel > 2) this.start();
    }
    if (!this.spine.started) return;
    this._entries();
    this.spine.update(dt, { near: () => false, aim: () => false, bearing: () => 0 });
    const cur = this.spine.current()?.id ?? null;
    if (cur === 'gauge-tide' && k) {
      const d = Math.hypot(p.x - k.position.x, p.z - k.position.z);
      // (what it walked since the last frame; a rest that sets it back at Sluice 3 is not a walk)
      const G = k.position, moved = this._gaugeAt ? Math.hypot(G.x - this._gaugeAt.x, G.z - this._gaugeAt.z) : 0;
      (this._gaugeAt ??= { x: 0, z: 0 }).x = G.x; this._gaugeAt.z = G.z;
      const lost0 = this.follow.lost, m0 = Math.floor(this.follow.m / 5);
      const followed = this.follow.step(dt, { job: k._job, d, moved: moved < 1 ? moved : 0 });
      if (Math.floor(this.follow.m / 5) !== m0) ctx.events?.emit?.('quest-objective', { questId: WRONG_TIDE_ID, label: this.spine.noteText() });
      if (this.follow.lost && !lost0) { this.stats.lost++; ctx.events?.emit?.('tide-lost', { m: +this.follow.m.toFixed(1), d: +d.toFixed(1) }); this.spine._turn('gauge-lost'); }
      if (followed) {
        this.stats.why = this.follow.why;
        ctx.events?.emit?.('tide-followed', { why: this.follow.why, d: +d.toFixed(1) });
        this.spine.notify('tide-followed', {});
      }
      this.stats.followS = +this.follow.t.toFixed(2); this.stats.followM = +this.follow.m.toFixed(1);
    } else if (cur === 'find-b2') {
      if (postFound(Math.hypot(p.x - B2.x, p.z - B2.z), { job: k?._job ?? null, gaugeToPost: k ? Math.hypot(k.position.x - B2.x, k.position.z - B2.z) : 0 })) {
        ctx.events?.emit?.('benchmark-found', { id: B2.id });
        this.spine.notify('benchmark-found', { id: B2.id });
      }
    }
    this._survey(dt);
    const E = this.entry;
    if (E.make) E.make.disabled = cur !== 'rung-3';
    const pansOn = this.pansTrue() && (cur === 'rung-3' || this.spine.done);
    if (E.rake) E.rake.disabled = !(pansOn && this.pan.left > 0);
    if (E.line) E.line.disabled = !(this.spine.st['resurvey-b2']?.state === 'done' && this._lineTo());
    void panOpen;
  }

  report() {
    const r = this.spine.report(), k = this.keeper();
    return { stage: this.spine.current()?.id ?? null, reached: r.reached, done: this.spine.done, stats: this.stats, rung: this.owned(), post: !!this.post,
      pansTrue: this.pansTrue(), pan: { ...this.pan }, gauge: k ? { job: k._job, pan: k._pan, leavesIn: k.leavesIn?.() ?? null, x: +k.position.x.toFixed(1), z: +k.position.z.toFixed(1), hp: Math.round(k.health), docile: k.docile } : null,
      survey: this.resurvey?.report?.() ?? null, brine: ctx2(this.ctx) };
  }

  dispose() { this.resurvey?.dispose(); this._dropPost(); for (const e of Object.values(this.entry)) this.ctx.interactables?.unregister?.(e); }
}

const ctx2 = (ctx) => ctx.brineOnHer?.report?.() ?? null;

/** One call from the systems runtime, after the hour-two hub. */
export function installWrongTide(ctx, sys) {
  if (ctx.wrongTide) return ctx.wrongTide;
  const q = new WrongTideQuest(ctx, sys);
  ctx.game?.systems?.push?.(q);
  return q;
}

export { FOLLOW };
