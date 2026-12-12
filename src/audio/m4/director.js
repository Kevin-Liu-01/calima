/**
 * THE NORTH'S CUE DIRECTOR (Milestone 4, area H; M4-BRIEFS §11 AU7). It plays what the earlier directors do not:
 *
 *   rain      the squall's rain as a bed at the listener: the environment's rain there (its weather's rain x the squall's
 *             windward share, environment.rainShareAt), eased
 *   gusts     while it rains: a gust every 5-11 s, panned toward where the wind comes from
 *   drip      the Cloudline's canopy dripping: while the ground is wet (environment.wetAt) and in the fog bank (fogAt),
 *             only inside the Cloudline
 *   harp      the Fog Harp's five cables, each a loop at its cable (src/world/sites/fogharp-layout.js HARP_CABLES), played
 *             at its winch's pitch (rate 2^((pitch - target) / 1200) off its own note: in tune, the five make the
 *             pentatonic), louder as the wind rises; the nearest cable off its note also plays its beat
 *   steps     her step on the laurel forest's floor is leaf litter; on wet rock or sand a splash goes over the step
 *   fog       (AU9) in the fog bank the world's highs are damped: the buses' high shelf (../buses.js FOG_SHELF) walked
 *             from 0 dB to FOG_SHELF.db by the bank's density at her head (environment.fogAt), eased; music and UI untouched
 *
 * It owns no audio graph (it only sets the fog shelf's gain) and only READS the game (the environment's seams, the winches, her place). Anything not fetched
 * yet (every row is in the Cloudline's region pack: ../m3/director.js fetches it as she nears) is counted in `missed`.
 *
 *   game.m4.stats()     what the rows read
 *   game.m4.onStep(set, speedN, crouched)   from GameAudio._footstep: returns the set to play instead (leaf), and plays
 *                       the wet splash over it
 */
import { LoopEmitter } from '../spatial.js';
import { HARP_CABLES, WINCHES, winchNow } from '../../world/sites/fogharp-layout.js';
import { WET } from '../../world/weather/wet-step.js';
import { canopyTopAt } from '../../world/cloudline/forest.js';
import { FOG_SHELF } from '../buses.js';

/** The levels and rules (starting values, rule 29). */
export const M4MIX = Object.freeze({
  rainTau: 1.2, dripTau: 2.0, drip: { wet: 0.9, bank: 0.55 },
  gust: { every: [5, 11], vol: 0.8 },
  harp: { near: 140, wind: [2, 9], vol: [0.35, 1.0], beatOff: 25 },
  leafCanopy: 3,
});
const STEP_GROUNDS = new Set(['rock', 'sand', 'shingle', 'cobble', 'scree', 'cinder', 'shale']);
const FOREST_SETS = new Set(['foot/grass', 'foot/dirt']);

export class NorthAudio {
  /** @param {import('../audio.js').GameAudio} game */
  constructor(game) {
    this.game = game;
    this.ctx = game.ctx;
    this.ready = false;
    this._rain = null; this._drip = null;
    this._gustT = 3;
    this._posT = 0;
    this._harp = new Set();
    this._beat = null;
    this._w = { x: 0, z: 0 };
    this.counts = { gust: 0, leaf: 0, wet: 0, harp: 0 };
    this.levels = { rain: 0, drip: 0, wind: 0, fogDb: 0 };
    this.missed = new Map();
    this.t = 0;
    this._rng = 0x2545f491;
  }

  start() {
    if (this.ready || !this.game.ac || !this.game.buses) return;
    this.ready = true;
  }

  /** a small deterministic random (no Math.random in the rows' replays) */
  _rand() { this._rng = (Math.imul(this._rng, 1664525) + 1013904223) >>> 0; return this._rng / 4294967296; }

  _miss(set) { this.missed.set(set, (this.missed.get(set) || 0) + 1); }

  _bed(set, tau) {
    const g = this.game, f = g.bank?.peek?.(set);
    if (!f) { this._miss(set); return null; }
    const l = new LoopEmitter(g.ac, f.buffer, g.buses.ambBus || g.ambBus, { gain: 0, native: true, tau });
    l.rowGain = f.row.gain ?? 1;
    l.start();
    return l;
  }

  _inCloudline(x, z) {
    const map = this.ctx.regions?.map ?? this.ctx.engine?.regions?.map;
    return map?.depth ? map.depth('cloudline', x, z) > 0 : false;
  }

  update(rdt, playing) {
    if (!this.ready) return;
    this.t += rdt;
    const P = this.ctx.player, env = this.ctx.environment;
    if (!P || !env) return;
    const x = P.position.x, z = P.position.z;

    // the rain where she stands
    const rain = playing && (env.w?.rain ?? 0) > 0.004 ? env.w.rain * (env.rainShareAt ? env.rainShareAt(x, z) : 1) : 0;
    this.levels.rain = rain;
    if (rain > 0.004 && !this._rain) this._rain = this._bed('weather/rain', M4MIX.rainTau);
    if (this._rain) this._rain.volume = Math.min(1, rain / 0.8) * this._rain.rowGain;

    // gusts while it rains, from upwind
    if (rain > 0.2) {
      this._gustT -= rdt;
      if (this._gustT <= 0) {
        const [a, b] = M4MIX.gust.every;
        this._gustT = a + (b - a) * this._rand();
        const pan = this._upwindPan(P);
        if (this.game.play2D('weather/gust', { volume: M4MIX.gust.vol * Math.min(1, rain / 0.8), pan, category: 'ambience', rate: 0.94 + 0.12 * this._rand() })) this.counts.gust++;
        else this._miss('weather/gust');
      }
    }

    // the forest's drip: inside the Cloudline, while wet or in the bank
    this._posT -= rdt;
    if (this._posT <= 0) {
      this._posT = 0.25;
      const inCl = this._inCloudline(x, z);
      const wet = env.wetAt ? env.wetAt(x, z) : 0;
      const bank = env.fogAt ? env.fogAt(x, P.position.y + 1, z) : 0;
      this.levels.drip = playing && inCl ? Math.max(wet * M4MIX.drip.wet, bank * M4MIX.drip.bank) : 0;
      // the fog's damping of the world's highs
      const db = Math.round(FOG_SHELF.db * Math.min(1, Math.max(0, bank)) * 10) / 10;
      const sh = this.game.buses?.fogShelf;
      if (sh && db !== this.levels.fogDb) {
        this.levels.fogDb = db;
        try { sh.gain.setTargetAtTime(db, this.game.ac.currentTime, FOG_SHELF.tau); } catch { sh.gain.value = db; }
      }
      this._harpUpdate(P, playing);
    }
    if (this.levels.drip > 0.01 && !this._drip) this._drip = this._bed('weather/drip', M4MIX.dripTau);
    if (this._drip) this._drip.volume = this.levels.drip * this._drip.rowGain;
  }

  /** -1 (left) .. 1 (right): where the wind comes from, against where she faces. */
  _upwindPan(P) {
    const env = this.ctx.environment, w = env?.wind;
    const fy = P.rotation?.y ?? P.yaw ?? 0;
    if (!w) return 0;
    // the wind comes FROM -wind; her right is (cos yaw, -sin yaw) in three's frame with forward (sin yaw, cos yaw)
    const fx = -w.x, fz = -w.z;
    return Math.max(-0.8, Math.min(0.8, fx * Math.cos(fy) - fz * Math.sin(fy)));
  }

  /** The Harp: five cable loops near her, each at its winch's pitch; the nearest cable off its note beats. */
  _harpUpdate(P, playing) {
    const Z = this.game.zones, env = this.ctx.environment;
    if (!Z) return;
    const x = P.position.x, z = P.position.z;
    const wind = env?.windAt ? env.windAt(x, z, this._w) : 5.5;
    this.levels.wind = wind;
    const [w0, w1] = M4MIX.harp.wind, [v0, v1] = M4MIX.harp.vol;
    const k = Math.max(0, Math.min(1, (wind - w0) / (w1 - w0)));
    const vol = v0 + (v1 - v0) * k;
    let off = null, offD = Infinity;
    for (let i = 0; i < HARP_CABLES.length; i++) {
      const c = HARP_CABLES[i], id = `harp:${i + 1}`;
      const d = Math.hypot(c.x - x, c.z - z);
      const near = playing && d < M4MIX.harp.near;
      if (!near) { if (this._harp.has(id)) { Z.retire(id, 1.5); this._harp.delete(id); } continue; }
      const W0 = WINCHES[i], W = W0 ? (winchNow(W0.id) ?? W0) : null;
      const cents = W ? (W.pitch ?? 0) - (W0.target ?? 0) : 0;
      const rate = Math.pow(2, Math.max(-1200, Math.min(1200, cents)) / 1200);
      const y = (c.y0 + c.y1) / 2;
      if (Z.ensure(id, `harp/note-${i + 1}`, c.x, y, c.z, { category: 'sfx', volume: vol, rate })) {
        if (!this._harp.has(id)) { this._harp.add(id); this.counts.harp++; }
        const src = Z._live.get(id)?.loop?._sources?.[0]?.s;
        if (src && Math.abs(src.playbackRate.value - rate) > 0.0005) src.playbackRate.value = rate;
      } else this._miss(`harp/note-${i + 1}`);
      if (W && !W.tuned && Math.abs(cents) > M4MIX.harp.beatOff && d < offD) { off = c; offD = d; }
    }
    if (off) {
      if (Z.ensure('harp:beat', 'harp/beat', off.x, (off.y0 + off.y1) / 2, off.z, { category: 'sfx', volume: vol })) this._beat = 'harp:beat';
    } else if (this._beat) { Z.retire('harp:beat', 1.0); this._beat = null; }
  }

  /**
   * Her step: on the laurel forest's floor (under the canopy, environment's canopy seam or the patch) the leaf litter
   * replaces grass and dirt; on wet rock or sand a splash goes over the step. Returns the set to play.
   */
  onStep(set, speedN, crouched) {
    if (!this.ready) return set;
    const P = this.ctx.player, env = this.ctx.environment;
    if (!P) return set;
    const x = P.position.x, z = P.position.z;
    let out = set;
    // under the laurels: the canopy seam's top (src/world/cloudline/forest.js) at least 3 m over her
    if (FOREST_SETS.has(set) && this._inCloudline(x, z) && this.game.bank?.has?.('foot/leaf') && canopyTopAt(x, z) > P.position.y + M4MIX.leafCanopy) { out = 'foot/leaf'; this.counts.leaf++; }
    const wet = env?.wetAt ? env.wetAt(x, z) : 0;
    if (wet > WET.on) {
      const ground = this.ctx.terrain?.materialAt?.(x, z);
      if (STEP_GROUNDS.has(ground)) {
        const v = Math.min(1, wet) * (crouched ? 0.5 : 0.75 + 0.25 * speedN);
        if (this.game.play2D('foot/wet', { volume: v, rate: 0.92 + 0.16 * this._rand(), category: 'brea' })) this.counts.wet++;
        else this._miss('foot/wet');
      }
    }
    return out;
  }

  stats() {
    return { ready: this.ready, counts: { ...this.counts }, levels: { ...this.levels }, harp: [...this._harp], beat: this._beat, missed: Object.fromEntries(this.missed) };
  }

  dispose() {
    for (const l of [this._rain, this._drip]) { try { l?.stop?.(0.2); } catch { /* torn down */ } }
    this._rain = this._drip = null;
    const Z = this.game.zones;
    for (const id of this._harp) Z?.retire(id, 0.3);
    if (this._beat) Z?.retire(this._beat, 0.3);
    this._harp.clear();
  }
}
