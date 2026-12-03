/**
 * HOUR TWO'S CUE DIRECTOR (Milestone 3, area H; rows AU1, AU2, AU5, AU6). It plays what the first two directors
 * (../slice/director.js, ../m2/director.js) do not:
 *
 *   voices    each Instrument's own voice when its lamp changes, when it is knocked over, when it is stopped, and for
 *             the Sickle's two attacks; the Kiln's, Spindle's, Davit's and Sonde's states and events, by the cue ids
 *             their own files list (src/instruments/kinds/<kind>/cues.js)
 *   beds      the four's loops, by their rules' state (a stopped ring is silent), and their footfalls
 *   kite      open, fold, land; the sail and the air by the speed of the air over her (the wind seam's `windAt`)
 *   line      the line-posts' cloth, by the wind at each post, silent when the kite may not fly
 *   yards     the hot wellheads' steam, the quench, and a mortar volley (launch, whistle, impact)
 *   music     the biome's theme (../music.js setTheme)
 *   packs     which region's sounds to fetch: those she is in or near (../bank.js loadRegion)
 *
 * It owns no audio graph: it plays through GameAudio. It only READS the game. Anything it wants to play that has not
 * been fetched yet is counted in `missed`, and is not played late.
 *
 *   game.m3.stats()               what the rows read
 *   game.m3.volley(from, plan)    play a Kiln's volley: `plan.shells` as planVolley gives them (kiln/rules.js). Also on
 *                                 the event 'kiln:volley' { from: {x, y, z}, shells } (src/instruments/kinds/kiln/yards.js sends it).
 */
import { LoopEmitter } from '../spatial.js';
import { KILN_CUES } from '../../instruments/kinds/kiln/cues.js';
import { SPINDLE_CUES } from '../../instruments/kinds/spindle/cues.js';
import { DAVIT_CUES } from '../../instruments/kinds/davit/cues.js';
import { wellheads } from '../../world/sites/kilnyards-layout.js';
import { approachOf, modeOfFlight, regionById } from '../../core/regions.js';
import { lampStateFor } from '../../instruments/lamps.js';
import { VOICES } from './voices.js';
import { kiteLevels, lineLevel, whistleRate, LINE_R, LINE_MAX, WELL_R, VOICE, STRIDE, THEME_HOLD_S } from './mix.js';

const PRI = { bed: 1, work: 3, voice: 6, big: 8 };
/** Regions whose music and voices come as a pack. */
const PACK_REGIONS = ['pans', 'holds', 'malpais', 'cloudline', 'flank', 'caldera'];
const LAMP_VOICE = { wary: 'notice', hostile: 'alarm' };
const FLIGHT_STATES = new Set(['opening', 'gliding', 'folding', 'landing']);

export class HourTwoAudio {
  /** @param {import('../audio.js').GameAudio} game */
  constructor(game) {
    this.game = game;
    this.ctx = game.ctx;
    this.ready = false;
    this._listeners = [];
    this._lamp = new WeakMap();      // machine -> its lamp when last looked at
    this._kind = new WeakMap();      // machine -> what its rules said when last looked at
    this._said = new WeakMap();      // machine -> { voice: time }
    this._kindAt = new Map();        // kind -> when one of it last spoke
    this._pending = [];              // [{ t, set, x, y, z, rate, vol, bus, pri }]
    this._kite = null;               // { luff, air }
    this._flight = 'none';
    this._p = { x: 0, y: 0, z: 0 };
    this._w = { x: 0, z: 0 };
    this._posT = 0; this._packT = 0; this._themeT = 0; this._themeWant = 'pans';
    this._beds = new Set();          // zone ids this director made, so it can let them go
    this._bedSeen = new Map();       // a machine's loop id -> when its machine was last seen (ids only: no machine is held)
    this._near = [];                 // line-posts in range, reused
    this.counts = { voice: 0, lamp: 0, kind: 0, step: 0, kite: 0, line: 0, yards: 0, shell: 0 };
    this.missed = new Map();         // set -> times it was wanted before it was fetched
    this.t = 0;
  }

  /** Listeners bind at once; nothing plays until the bank is up. */
  start() {
    if (this.ready || !this.game.ac || !this.game.buses) return;
    this._bind();
    this.ready = true;
  }

  _on(name, fn) {
    const ev = this.ctx.events;
    if (!ev?.on) return;
    const f = (e) => { if (this.ready && this.game.ac) { try { fn(e || {}); } catch (err) { console.warn(`[CAL] audio (hour two) ${name}:`, err?.message || err); } } };
    ev.on(name, f);
    this._listeners.push([name, f]);
  }

  _bind() {
    this._on('machine-stagger', (e) => this.say(e.machine, 'hurt', { at: e.point }));
    this._on('machine-killed', (e) => this.say(e.machine, 'down', { delay: VOICE.downS, vol: 0.8, force: true }));
    this._on('kiln:door-sprung', (e) => { const m = this._byBrain('kiln', e.kiln); if (m) this._at('kiln/door-spring', m.position, { h: 2, pri: PRI.big, n: 'kind' }); });
    for (const type of ['state', 'tether-cut', 'puncture', 'fans-fouled', 'brought-down', 'flare', 'down']) {
      this._on(`sonde:${type}`, (e) => {
        if (!e.cue || e.cue === 'sonde/fans') return;      // 'moored' is its bed
        const m = this._sonde(e.machine);
        if (m) this._at(e.cue, m.position, { pri: PRI.big, n: 'kind', once: 0.4 });
      });
    }
    this._on('kite:open', () => this._atHer('kite/open', 'kite'));
    this._on('kite:land', () => this._atHer('kite/land', 'kite', -1));
    this._on('wellhead-quenched', (e) => {
      const w = wellheads().find((q) => q.id === e.id);
      if (w) this._at('yards/quench', { x: w.x, y: this._ground(w.x, w.z), z: w.z }, { h: 1, bus: 'sfx', pri: PRI.big, n: 'yards' });
    });
    this._on('kiln:volley', (e) => this.volley(e.from, e));
  }

  dispose() {
    const ev = this.ctx.events;
    for (const [n, f] of this._listeners) { try { ev?.off?.(n, f); } catch { /* bus gone */ } }
    this._listeners.length = 0;
    for (const id of this._beds) this.game.zones?.retire(id, 0.1);
    this._beds.clear();
    if (this._kite) { this._kite.luff.dispose(); this._kite.air.dispose(); this._kite = null; }
    this._pending.length = 0;
    this.ready = false;
  }

  /* ------------------------------------------------------------------ playing */

  _ground(x, z) { const T = this.ctx.terrain; try { return T ? T.getHeight(x, z) : 0; } catch { return 0; } }

  /** One cue at a point, now. Not fetched yet: counted as missed, not played. */
  _at(set, pos, { h = 0, bus = 'inst', pri = PRI.voice, vol = 1, rate = 0.97 + Math.random() * 0.06, n = null, once = 0 } = {}) {
    if (!pos) return false;
    if (!this.game.bank?.has(set)) { this.missed.set(set, (this.missed.get(set) || 0) + 1); return false; }
    if (once) { const k = this._once || (this._once = new Map()); if (this.t - (k.get(set) ?? -9) < once) return false; k.set(set, this.t); }
    const ok = this.game.playAt(set, pos, { category: bus, volume: vol, priority: pri, height: h, rate });
    if (ok && n) this.counts[n]++;
    return ok;
  }

  _later(t, set, pos, o = {}) {
    if (this._pending.length >= 24) this._pending.shift();
    this._pending.push({ t, set, x: pos.x, y: pos.y, z: pos.z, o });
  }

  _atHer(set, n, h = 1.4) {
    const p = this.ctx.player?.position;
    if (p) { const q = this._p; q.x = p.x; q.y = p.y; q.z = p.z; this._at(set, q, { h, bus: 'brea', pri: PRI.big, n, rate: 1 }); }
  }

  /** An Instrument's voice. Never the same voice twice in `sameS`, and a pack does not all speak at once. */
  say(m, name, { delay = 0, vol = 1, at = null, force = false } = {}) {
    const kind = m?.kind;
    if (!VOICES[kind]?.[name] || !(at || m.position)) return false;
    const p = this.ctx.player?.position, pos = at || m.position;
    if (p && Math.hypot(pos.x - p.x, pos.z - p.z) > VOICE.maxM) return false;
    const s = this._said.get(m) || {}, now = this.t;
    if (!force) {
      if (now - (s[name] ?? -99) < VOICE.sameS) return false;
      const k = `${kind}/${name}`;
      if (now - (this._kindAt.get(k) ?? -99) < VOICE.kindGapS) return false;
      this._kindAt.set(k, now);
    }
    s[name] = now; this._said.set(m, s);
    this.counts.voice++;
    const o = { h: at ? 0 : Math.min(3, m.eyeHeight ?? 1.4), vol };
    if (delay) { this._later(delay, `${kind}/${name}`, pos, o); return true; }
    return this._at(`${kind}/${name}`, pos, o);
  }

  _byBrain(kind, id) {
    const L = this.ctx.machines?.list || [];
    for (const m of L) if (m.kind === kind && (id == null || m.brain?.id === id)) return m;
    return null;
  }
  _sonde(id) {
    const L = this.ctx.machines?.list || [];
    let any = null;
    for (const m of L) if (m.kind === 'sonde') { any = any || m; if (id != null && m.id === id) return m; }
    return any;
  }

  /**
   * A mortar volley: for each shell the launch at the Kiln, the whistle from the top of its arc at the place it will
   * land, and the impact. The whistle is played at the speed that makes it end as the shell lands.
   */
  volley(from, plan) {
    const shells = plan?.shells || [];
    if (!from || !shells.length) return 0;
    for (const s of shells) {
      const g = this._ground(s.x, s.z), lead = s.impactT - s.warnT;
      this._later(Math.max(0.001, s.fireT), 'kiln/mortar', { x: from.x, y: (from.y ?? this._ground(from.x, from.z)) + 5, z: from.z }, { pri: PRI.big });
      this._later(s.warnT, 'kiln/whistle', { x: s.x, y: g + 4, z: s.z }, { pri: PRI.big, rate: whistleRate(lead) });
      this._later(s.impactT, 'kiln/shell', { x: s.x, y: g + 0.2, z: s.z }, { pri: PRI.big, bus: 'sfx' });
      this.counts.shell++;
    }
    return shells.length;
  }

  /* ------------------------------------------------------------------ per frame */

  update(rdt, playing) {
    if (!this.ready) return;
    this.t += rdt;
    const P = this.ctx.player;
    for (let i = this._pending.length - 1; i >= 0; i--) {
      const q = this._pending[i];
      q.t -= rdt;
      if (q.t > 0) continue;
      this._pending.splice(i, 1);
      if (playing) this._at(q.set, q, q.o);
    }
    this._kiteUpdate(P, playing);
    if (!playing || !P) return;
    this._machines(P);
    this._posT -= rdt;
    if (this._posT <= 0) { this._posT = 0.25; this._places(P); }
    this._packT -= rdt;
    if (this._packT <= 0) { this._packT = 0.5; this._packs(P); }
    this._themeUpdate(rdt, P);
  }

  /** Lamps (a voice just after each chirp), the Sickle's attacks, and the four live kinds. */
  _machines(P) {
    const L = this.ctx.machines?.list;
    if (!L) return;
    for (let i = 0; i < L.length; i++) {
      const m = L[i], kind = m.kind;
      if (!VOICES[kind]) continue;
      const s = m.kindLamp ?? lampStateFor(m), was = this._lamp.get(m);
      if (s !== was) this._lamp.set(m, s);
      if (was !== undefined && was !== s && m.alive !== false) {
        const v = LAMP_VOICE[s] || (s === 'calm' && was !== 'dark' ? 'ease' : null);
        if (v && !(was === 'hostile' && s === 'wary') && this.say(m, v, { delay: VOICE.afterChirpS })) this.counts.lamp++;
      }
      if (kind === 'sickle') this._sickle(m);
      else if (kind === 'kiln') this._kiln(m, P);
      else if (kind === 'spindle') this._spindle(m, P);
      else if (kind === 'davit') this._davit(m, P);
    }
  }

  _rec(m) { let k = this._kind.get(m); if (!k) { k = { fresh: true, x: m.position.x, z: m.position.z, walked: 0 }; this._kind.set(m, k); } return k; }

  _sickle(m) {
    const b = m.brain, k = this._rec(m);
    if (!b) return;
    const now = b.move && b.phase === 'windup' ? b.move : null;
    if (now && now !== k.move && VOICES.sickle[now]) this._at(`sickle/${now}`, m.position, { h: 0.8, pri: PRI.big, n: 'kind' });
    k.move = now;
  }

  /** The state a live kind's rules are in: its cue, once, on entering it (not on first sight). */
  _enter(m, k, field, state, table, h, beds) {
    if (k[field] === state) return;
    const first = k[field] === undefined;
    k[field] = state;
    const set = table[state];
    if (!first && set && !beds.has(set) && !set.startsWith('mstep/') && set !== 'inst/stagger') this._at(set, m.position, { h, n: 'kind' });
  }

  _kiln(m, P) {
    const B = m.brain, k = this._rec(m);
    if (!B || m.alive === false) { this._bed(m, k, null, 0, P); return; }
    this._enter(m, k, 'state', B.state, KILN_CUES.state, 2.5, KILN_BEDS);
    if (k.plug !== undefined && k.plug !== B.plugged) this._at(B.plugged ? 'kiln/hose-lock' : 'kiln/hose-free', m.position, { h: 1, n: 'kind' });
    k.plug = B.plugged;
    if (k.door === 'sprung' && B.door === 'shut') this._at('kiln/door-shut', m.position, { h: 2, n: 'kind' });
    k.door = B.door;
    this._bed(m, k, B.plugged ? 'kiln/plugged' : 'kiln/idle', 70, P);
    this._steps(m, k, 'kiln');
  }

  _spindle(m, P) {
    const R = m.ringRules, k = this._rec(m);
    if (!R) return;
    this._enter(m, k, 'state', R.state, SPINDLE_CUES.state, 2.4, SPINDLE_BEDS);
    if (R.state === 'stopped' && k.said !== true) { k.said = true; this._later(0.9, 'spindle/bearing', m.position, { h: 2.4, n: 'kind' }); } else if (R.state !== 'stopped') k.said = false;
    this._bed(m, k, m.alive !== false && R.state === 'spinning' ? 'spindle/ring-spin' : null, 60, P);
    this._steps(m, k, 'spindle');
  }

  _davit(m, P) {
    const B = m.brain, k = this._rec(m);
    if (!B) return;
    this._enter(m, k, 'state', B.state, DAVIT_CUES.state, 2, DAVIT_BEDS);
    const job = !!B.job, plates = B.plates, reps = B.repairs ?? 0, winch = B.winch?.state;
    if (k.job === false && job) this._at('davit/crane-swing', m.position, { h: 3, n: 'kind' });
    if (k.reps !== undefined && reps > k.reps) this._at('davit/reseat', m.position, { h: 1.5, n: 'kind' });
    else if (k.plates !== undefined && plates < k.plates) this._at('davit/plate-off', m.position, { h: 2, n: 'kind' });
    if (k.winch !== undefined && winch !== k.winch && winch === 'off') this._at('davit/winch-break', m.position, { h: 2, n: 'kind' });
    k.job = job; k.reps = reps; k.plates = plates; k.winch = winch;
    this._bed(m, k, m.alive !== false ? 'davit/idle' : null, 50, P);
    this._steps(m, k, 'davit');
  }

  /** A live kind's loop, through the zone emitters (made near her, let go when she leaves, changed with its state). */
  _bed(m, k, set, r, P) {
    const Z = this.game.zones;
    if (!Z) return;
    if (k.bed) this._bedSeen.set(k.id, this.t);
    if (k.bed === set && this.t < (k.bedNext ?? 0)) return;      // a playing loop is moved four times a second
    k.bedNext = this.t + 0.25;
    if (!k.id) k.id = `m3:${m.kind}:${++_ids}`;
    const on = set && Math.hypot(m.position.x - P.position.x, m.position.z - P.position.z) < (k.bed === set ? r + 8 : r);
    if (k.bed && (!on || k.bed !== set)) { Z.retire(k.id, 0.6); this._beds.delete(k.id); this._bedSeen.delete(k.id); k.bed = null; k.id = `m3:${m.kind}:${++_ids}`; }
    if (!on || !this.game.bank.has(set)) return;
    if (Z.ensure(k.id, set, m.position.x, m.position.y + (m.kind === 'sonde' ? 0 : 1.8), m.position.z, { category: 'inst', volume: 1 })) { k.bed = set; this._beds.add(k.id); this._bedSeen.set(k.id, this.t); }
  }

  /** A live kind's footfalls, by how far its brain has moved it. */
  _steps(m, k, kind) {
    const d = Math.hypot(m.position.x - k.x, m.position.z - k.z);
    k.x = m.position.x; k.z = m.position.z;
    if (d > 2 || m.alive === false) return;             // put somewhere else, not walked
    k.walked += d;
    const [set, stride] = STRIDE[kind];
    if (k.walked < stride) return;
    k.walked = 0;
    this._at(set, m.position, { pri: PRI.work, n: 'step', rate: 0.94 + Math.random() * 0.12 });
  }

  /** The Sonde's fans, the line-posts near her and the hot wellheads (4 Hz). */
  _places(P) {
    const Z = this.game.zones, x = P.position.x, z = P.position.z;
    if (!Z) return;
    const L = this.ctx.machines?.list || [];
    for (const m of L) {
      if (m.kind !== 'sonde') continue;
      const B = m.rules, k = this._rec(m);
      this._bed(m, k, m.alive !== false && B && B.flying !== false ? 'sonde/fans' : null, 75, P);
    }
    // a machine taken out of the world takes its loop with it
    for (const [id, t] of this._bedSeen) if (this.t - t > 1) { Z.retire(id, 0.4); this._beds.delete(id); this._bedSeen.delete(id); }
    this._linePosts(Z, x, z);
    this._wells(Z, x, z);
  }

  _linePosts(Z, x, z) {
    const roads = this.ctx.world?.linePosts, near = this._near;
    near.length = 0;
    if (roads) for (const id in roads) for (const r of roads[id]) { const d = Math.hypot(r.x - x, r.z - z); if (d < LINE_R) near.push([d, r]); }
    near.sort((a, b) => a[0] - b[0]);
    const env = this.ctx.environment, fly = typeof env?.flyable === 'function' ? env.flyable() : true;
    const want = this._lineWant || (this._lineWant = new Set());
    want.clear();
    let lv = 0;
    for (let i = 0; i < Math.min(LINE_MAX, near.length); i++) {
      const r = near[i][1];
      const ms = env?.windAt ? env.windAt(r.x, r.z, this._w) : 5.5;
      lv = lineLevel(ms, fly);
      if (lv <= 0.02 || !this.game.bank.has('line/cloth')) continue;
      const id = `line:${r.id}`;
      if (!Z.has(id)) this.counts.line++;
      if (Z.ensure(id, 'line/cloth', r.x, (r.y ?? 0) + 2.6, r.z, { category: 'ambience', volume: lv })) { want.add(id); this._beds.add(id); }
    }
    this.lineLevel = +lv.toFixed(3);
    for (const id of [...this._beds]) if (id.startsWith('line:') && !want.has(id)) { Z.retire(id, 0.8); this._beds.delete(id); }
  }

  _wells(Z, x, z) {
    const W = this._wellCache && this._wellT > this.t ? this._wellCache : (this._wellT = this.t + 1, this._wellCache = wellheads());
    for (const w of W) {
      const id = `well:${w.id}`, d = Math.hypot(w.x - x, w.z - z);
      const on = w.state === 'hot' && d < WELL_R;
      if (on && this.game.bank.has('yards/well')) {
        if (Z.ensure(id, 'yards/well', w.x, this._ground(w.x, w.z) + 1, w.z, { category: 'sfx', volume: w.plugged ? 0.4 : 1 })) this._beds.add(id);
      } else if (!on && this._beds.has(id)) { Z.retire(id, 1.5); this._beds.delete(id); }
    }
  }

  /* ------------------------------------------------------------------ the kite */

  _kiteUpdate(P, playing) {
    const st = P?.flight || 'none', fly = playing && FLIGHT_STATES.has(st) && st !== 'landing';
    if (st !== this._flight) {
      if (st === 'folding' && this._flight !== 'none') this._atHer('kite/fold', 'kite');
      this._flight = st;
    }
    if (!this._kite) {
      if (!fly) return;
      const g = this.game, a = g.bank?.peek('kite/luff'), b = g.bank?.peek('kite/air');
      if (!a || !b) { this.missed.set('kite/luff', (this.missed.get('kite/luff') || 0) + 1); return; }
      const mk = (f, bus, tau) => { const l = new LoopEmitter(g.ac, f.buffer, bus, { gain: 0, native: true, tau }); l.rowGain = f.row.gain ?? 1; l.start(); return l; };
      this._kite = { luff: mk(a, g.buses.breaBus, 0.12), air: mk(b, g.buses.breaBus, 0.25) };
    }
    const K = this._kite;
    if (!fly) { K.luff.volume = 0; K.air.volume = 0; this.air = 0; return; }
    const v = P.velocity, w = this._w;
    w.x = 0; w.z = 0;
    const env = this.ctx.environment;
    if (env?.windAt) env.windAt(P.position.x, P.position.z, w);
    this.air = Math.hypot((v?.x ?? 0) - w.x, v?.y ?? 0, (v?.z ?? 0) - w.z);
    const lv = kiteLevels(this.air);
    K.luff.volume = lv.luff * K.luff.rowGain;
    K.air.volume = lv.air * K.air.rowGain;
    const src = K.luff._sources[0]?.s;
    if (src && Math.abs(src.playbackRate.value - lv.rate) > 0.01) src.playbackRate.value = lv.rate;
  }

  /* ------------------------------------------------------------------ packs and music */

  /** Fetch the packs of the regions she is in or near; let a far region's music go (2 Hz). Waits for the late bank. */
  _packs(P) {
    const g = this.game, B = g.bank, map = this.ctx.regions?.map;
    if (!B || !g.bankLate || B.late.state !== 'done') return;
    const x = P.position.x, z = P.position.z, mode = modeOfFlight(P.flight);
    for (const id of PACK_REGIONS) {
      const K = B.packs.get(id);
      if (!K) continue;
      const r = regionById(id), d = map?.depth ? map.depth(id, x, z) : id === 'pans' ? 1 : -1e9, A = r ? approachOf(r, mode) : 90;
      if (d >= -A) { if (K.state === 'waiting' || K.state === 'dropped') B.loadRegion(g.ac, id); }
      else if (d < -(A + 40) && K.state === 'done' && g.music?.theme !== id && !g.music?._themes?.has(id)) B.dropRegion(id);
    }
  }

  /** The region she is in, if it has a theme. */
  _biome(P) {
    const map = this.ctx.regions?.map;
    if (!map?.depth) return 'pans';
    let best = null, bd = 0;
    for (const id of PACK_REGIONS) { const d = map.depth(id, P.position.x, P.position.z); if (d > bd) { bd = d; best = id; } }
    return best;
  }

  _themeUpdate(rdt, P) {
    const M = this.game.music;
    if (!M?.available) return;
    this._themeT -= rdt;
    if (this._themeT > 0) return;
    this._themeT = 0.5;
    const b = this._biome(P);
    if (!b) return;                                                  // at sea, or on an edge: keep what is playing
    if (b !== this._themeWant) { this._themeWant = b; this._themeAt = this.t + THEME_HOLD_S; return; }
    if (b !== M.theme && this.t >= (this._themeAt ?? 0)) M.setTheme(b);
  }

  stats() {
    return {
      ready: this.ready, counts: { ...this.counts }, missed: Object.fromEntries(this.missed), packs: this.game.bank?.packAudit?.() ?? null,
      flight: this._flight, air: +(this.air ?? 0).toFixed(2), line: this.lineLevel ?? 0, beds: [...this._beds], theme: this.game.music?.theme ?? null, pending: this._pending.length,
    };
  }
}

let _ids = 0;
/** State cues that are loops: `_bed` runs them. */
const KILN_BEDS = new Set(['kiln/idle', 'kiln/plugged']), SPINDLE_BEDS = new Set(['spindle/ring-spin']), DAVIT_BEDS = new Set(['davit/idle']);
