import * as THREE from 'three';
import { rollLoot, moveTowardS, _st } from '../../entities/machines/machine.js';
import { buildRig } from '../../entities/machines/autorig.js';
import { GaitController } from '../../entities/machines/gait.js';
import { attachRigRuntime, updateRigLOD, foldMachineMeshes } from '../../entities/machines/rig/lod.js';
import { snapSockets } from '../../entities/machines/rig/sockets.js';
import { ExpansionMachine } from '../../entities/machines/rig/expansion-base.js';
import { liftExtras, seedAuthoredWeights, weightAudit } from '../lib/generated.js';
import { prepareEntry, installHull } from '../lib/hull.js';
import { wearEntry, wearHull } from '../lib/wear.js';
import { prepareTools, detachTool, seatFeet } from '../lib/kindkit.js';
import { GAUGE as SITE, fieldPoint } from '../../world/sites/layout.js';
import { ATTACKS, BRINE_JET, PROVOKE, WADE_AWAY, SPARED_FLOOR, TIDE, tideIn, panOpen, panReading, wadesAway } from './gauge-rules.js';
import { ensureBrine } from '../../combat/brineOnHer.js';

/**
 * GAUGE — BIBLE §7.4 #4 (medium, 3.2 x 2.6 x 5.5 m; the tide keeper, role `keeper`; NEUTRAL, no attack set yet);
 * BUILD M1.4e. Model: `tools/build/instruments/gen-gauge.mjs`, on the M1.4a hull kit.
 *
 * A lighthouse on stilts: a squat enamel float drum with a celadon waterline band on four very long graduated stilts,
 * ballast tanks on its flanks, a brass brine pump and sluice nozzle (a gate at the mouth), a small kit lamp drum on its
 * front-left shoulder, and a mast: the graduated tide staff with a sliding FLOAT RING, a yard of two faded orchil
 * banners, and the LANTERN-GLASS COLUMN (pale ice, lit from inside) under a brass roof and finial at 5.5 m.
 *
 * NEUTRAL (bible: "neutral unless the pans are damaged or it is attacked"; no attack set until M2.3c). It is
 * `docile` (machine.js: it never leaves its own loop), its senses raise nothing, and it has no attack rows.
 *
 * THE TIDE CLOCK (`CLOCK`). Its own clock, out of step with the Pan Houses' (the quest "The Wrong Tide"): a reading
 * reading(phi) = mean - amp cos(2 pi phi) over `CLOCK.period` sim seconds, shown by the float ring on the staff and on
 * its Sighting card (`GAUGE · SLUICE 3 · TIDE 0.4 m`). Over one period the KEEPER (the one Gauge the world spawns,
 * at Sluice 3) opens the sluice when its reading rises through 0.4 m (the wrong tide: the Pan Houses open at the
 * flood), shuts it at `CLOCK.closeAt`, walks to the Glass at `CLOCK.leaveAt`, wades in to its deepest water (>= WADE_BAR,
 * never deeper than WADE_MAX: the knee seals stay dry), stands reading there, and walks back by `CLOCK.returnAt`.
 *
 * THE SCRIPTED WRONG TIDE (bible §8.9 beat 0:05). Until Brea first comes within `SITE.trigger` m of Sluice 3 the clock
 * is HELD at its opening reading (0.4 m) and the keeper stands at the sluice; that first approach opens Sluice 3 (the
 * gate swings up over 1.2 s, a brine jet runs into the cell) and the clock runs from there. The world's static
 * stand-in (`world/sites/gauge.js` StaticGauge) is retired when the keeper spawns: its mesh and colliders go, and its
 * `open()` / `readout()` (the props' READ STAFF and SLUICE 3 interactions) answer from the keeper.
 *   events: `gauge-sluice` { id, sluice, tide, open, by }   (by: 'script' | 'clock' | 'interact')
 *
 * Weak points (bible; their rules are M1.6j's): two BALLAST TANKS and four KNEE SEALS. No component is torn yet.
 *
 * M3 AREA G1: THE ATTACK SET (rules and numbers: ./gauge-rules.js). It is still neutral: docile until she strikes it. A
 * blow wakes it (`_provoke`): it fights for PROVOKE.calmS from her last blow, inside PROVOKE.leashM, with STILT STAB close,
 * BRINE JET at range (the nozzle's brine along its nose: a little damage, and Brine on her, src/combat/brineOnHer.js) and
 * WADE AWAY: hurt, or with a tank punctured, it breaks off, walks to the Glass and is calm again there. (Was: no attack
 * set, "NEUTRAL ... it has no attack rows".)
 * AND "THE WRONG TIDE" (src/game/wrong-tide/): `tideTurn(leadS)` puts the clock `leadS` before it leaves for the Glass (the
 * cistern's rest), `panClock(on)` gives it the Pan Houses' clock once Benchmark 2 is true: it walks home at TIDE.homeMS,
 * keeps Sluice 3 at 06:00 and 18:00 and never leaves again. `spare` keeps it alive while the quest needs it.
 *   events: `gauge-left` { } (it sets out for the Glass) · `gauge-returned` { pan } (it stands at Sluice 3 again)
 *           · `gauge-provoked` { } · `gauge-calm` { }
 */

const URL = '/models/instruments/gauge.glb';
/** The model's height (m): `r5Size[1]`, the finial's spike (the loader scales the bbox to this). */
const HEIGHT = 5.5;
/** Deepest water it ever walks into (m), a LIMIT: the knee seals sit 1.5 m up (bible: "wades to 1.2 m"). */
export const WADE_MAX = 1.2;
/**
 * What its wade is graded to (m), the orchestrator's ruling 1 (M1a regressions run): the Glass's real deepest water,
 * not 1.2 m. The Glass is 0.62 m at its deepest in the recipe (0.64 m on the render grid) and over 0.6 m across a flat
 * floor about 3 m round; the keeper walks to its deepest sample (`wadeSpot`, on a WADE_GRID grid) and stands there
 * to read, its centre within WADE_ARRIVE of it.
 */
export const WADE_BAR = 0.6;
/**
 * The grid the Glass is searched on for its deepest water (m), and how near its centre comes to that spot (m).
 * regfix 2: at 541f1a6 the spot was the deepest 2 m sample (0.722 m) and the walk stopped 0.6 m short of it, so its
 * centre stood in 0.641 m while the Glass's deepest on a 0.5 m grid of the same `depthAt` is 0.785 m, one metre on.
 */
export const WADE_GRID = 0.5;
export const WADE_ARRIVE = 0.15;
/** How near any other walk ends (m): the station, a `goto`. */
const ARRIVE = 0.6;
/** How far ahead of its centre the wade test reads the water (m): the front feet's line. */
const WADE_LOOK = 1.6;
/** The tide clock (sim seconds; readings in metres). Phases as fractions of the period. */
export const CLOCK = Object.freeze({
  period: 600, mean: 0.75, amp: 0.45,
  openAt: 0.4,              // its (wrong) opening reading, rising
  closeAt: 0.30,            // phase: the sluice shuts (reading ~0.89)
  leaveAt: 0.55,            // phase: it walks to the Glass
  returnAt: 0.80,           // phase: it walks back to Sluice 3
  gateSeconds: 1.2,
});
export const OPEN_PHASE = Math.acos((CLOCK.mean - CLOCK.openAt) / CLOCK.amp) / (2 * Math.PI);
export const readingAt = (phi) => CLOCK.mean - CLOCK.amp * Math.cos(2 * Math.PI * phi);
const STATION_HEADING = Math.PI - (SITE.nozzleBearing * Math.PI) / 180;   // its front (and the nozzle) toward the cell
const QUAD_WALK = { stride: 1.0, duty: 0.68, lift: 0.2, offsets: { LF: 0, RH: 0.25, RF: 0.5, LH: 0.75 } };   // a slow wading walk
const QUAD_RUN = { stride: 1.5, duty: 0.55, lift: 0.26, offsets: { LF: 0, RH: 0.25, RF: 0.5, LH: 0.75 } };

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _DOWN = new THREE.Vector3(0, -1, 0);
/** The brine jet: brine-hot white (lib/vfx.js VFX_COLORS.brineHot), normally blended. */
const JET_COLOR = 0xf1eee6, JET_OPACITY = 0.65;

export class Gauge extends ExpansionMachine {
  constructor(ctx, manager, opts = {}) {
    super(ctx, manager, {
      kind: 'gauge',
      displayName: 'Gauge',
      rigged: false,
      yawFix: 0,
      maxHealth: 420, armor: 0.15, level: 5,
      walkSpeed: 1.1, runSpeed: 2.2, turnRate: 0.9,
      sightRange: 30, hearRange: 20, eyeHeight: 3.0,
      attackRange: 0, bodyRadius: 1.35,
      docile: true,
      ...opts,
    });
    const entry = ctx.assets.models[this.modelKind];
    const S = entry.r5Sockets;
    this._S = S;
    this.sluice = SITE.sluice;
    this.keeper = false;
    this._job = 'idle';                         // idle | station | sluice | toGlass | wade | toStation | goto
    this._jobT = 0.5; this._jobT = 0;
    this._tx = 0.5; this._tx = this.position.x;
    this._tz = 0.5; this._tz = this.position.z;
    this._gateK = 0.5; this._gateK = 0;
    this._gateWant = 0;
    this._phi = OPEN_PHASE;
    this._held = true;
    this._reading = CLOCK.openAt;
    this._wadeStop = null;                       // { x, z, depth } where the last wade stopped short of WADE_MAX
    this._maxDepth = 0.5; this._maxDepth = 0;    // deepest water under its centre since the last reset (m)
    this._arriveR = 0.5; this._arriveR = ARRIVE; // how near the current walk ends (m)
    this._log = [];                              // (keeper) the clock's events: { t, ev, reading }
    this._clockT = 0.5; this._clockT = 0;
    this._seeded = seedAuthoredWeights(this);
    this._pan = false;                           // the Pan Houses' clock (after "The Wrong Tide")
    this.spare = false;                          // the quest needs it alive (SPARED_FLOOR)
    this.brisk = false;                          // the quest has it walk out at TIDE.outMS
    this._provokedT = 0.5; this._provokedT = 0;  // sim seconds left awake
    this._gateWantAtk = 0;                       // the jet's windup opens the gate
    this._homeward = false;
    this._wadeOff = false;
    this._viaOn = 0;                             // walking by TIDE.via first
    this._percept0 = null;
    this._jetOut = 0.5; this._jetOut = 0;        // the Brine Jet's throw now (m; 0: none)
    const ring = detachTool(this, 'gauge-float');
    const gate = detachTool(this, 'gauge-gate');

    this.addLamp(S.lamp, { radius: S.lampR });
    this.addWeakPoint('lamp', this.body, S.lamp[0], S.lamp[1], S.lamp[2], S.lampR * 1.25, 2.0);
    for (const c of S.tanks) this.addWeakPoint('ballast tank', this.body, c[0], c[1], c[2], S.tankR * 1.3, 2.0);
    for (const k of S.knees) this.addWeakPoint('knee seal', this.body, k[0], k[1], k[2], 0.11, 2.0);
    this.lootTable = rollLoot([{ id: 'metal-shards', min: 6, max: 10 }, { id: 'wire', min: 1, max: 2 }]);

    // the lantern glass is a level glass, not a lamp (as the Plumb's vial): it keeps its own pale ice, never the
    // lamp's state colour, and goes dark over 0.8 s when the Gauge dies
    this._glow = null;
    this.model.traverse((o) => {
      if (this._glow || !o.isMesh || o.name !== 'gauge-lantern') return;
      const m = o.material;
      if (m && !Array.isArray(m) && m.emissive) {
        this._eyeMats = this._eyeMats.filter((e) => e.mat !== m);
        m.emissiveIntensity = 1;
        this._glow = { mat: m, k: 1 };
      }
    });

    attachRigRuntime(this, { quantise: false });
    buildRig(this, entry.r5Rig);
    // the float ring and the sluice gate ride the drum (pelvis), unskinned; animate() moves them
    const pel = this.rig.pelvis, bp = pel.userData.bodyPos || [0, 0, 0];
    const hang = (mesh, anchor) => {
      if (!mesh) return null;
      mesh.position.set(anchor[0] - bp[0], anchor[1] - bp[1], anchor[2] - bp[2]);
      mesh.rotation.set(0, 0, 0); mesh.scale.setScalar(1);
      mesh.castShadow = false;
      mesh.userData.noSnap = true; mesh.userData.noReparent = true; mesh.userData.noSizeCull = true;
      pel.add(mesh);
      return mesh;
    };
    this._ring = hang(ring, entry.tools?.['gauge-float'] || S.floatRest);
    this._ringY0 = this._ring ? this._ring.position.y : 0;
    this._gate = hang(gate, entry.tools?.['gauge-gate'] || S.gateHinge);
    this._gateAxis = new THREE.Vector3(...S.gateAxis).normalize();
    this._jet = this._makeJet(pel, bp);
    if (manager && !manager.kindRules?.gauge) manager.kindRules = { ...(manager.kindRules || {}), gauge: { attacks: ATTACKS, provoke: PROVOKE, wadeAway: WADE_AWAY, tide: TIDE } };

    this.gait = new GaitController(this, this.rig, {
      walk: QUAD_WALK, run: QUAD_RUN, runRef: 2.2,
      rollAmp: 0.012, impactAmp: 0.015, breatheRate: 0.5, stepDustSpeed: 9,
      turnRadius: 2.2, lookClampYaw: 1.0, stanceFlex: 0.05,
      fidgets: [{ name: 'read-staff', head: 0.2, dur: 2.6 }],
    });
    this.gait.update(0.016, 0);
    foldMachineMeshes(this);
    // the stilts, the staff and the finial are thin: never size-culled (the mast is read from Saltrow's ramp)
    this.root.traverse((o) => { if (o.isMesh) o.userData.noSizeCull = true; });
    snapSockets(this);
    installHull(this);
    wearHull(this);   // M4 build-out 2: the line-up's worn enamel (lib/wear.js)
    this._deathRoll = 0.25;
    this._deathSink = 0.02;
  }

  weightAudit() { return weightAudit(this); }

  onDeathPose(k, deathT) { this.gait.deathPose(k, deathT, 'quad'); }

  /** Stand on its feet where it now stands (lib/kindkit.js `seatFeet`). */
  seatFeet() { return seatFeet(this); }

  /* --------------------------------------------------------- the card ---- */
  /** Its Sighting card (`ui/tips.js cardParts`): `GAUGE · SLUICE 3 · TIDE 0.4 m`. */
  get cardWork() { return `SLUICE ${this.sluice}`; }
  get cardValue() { return `TIDE ${this.reading().toFixed(1)} m`; }
  /** The reading its float ring shows (m): the keeper's clock (every Gauge reads the same staff). */
  reading() { const k = this.manager?._gaugeKeeper; return k && k !== this ? k._reading : this._reading; }
  /** The world props' contract (`world/sites/gauge.js` readout()). */
  readout() { const t = +this.reading().toFixed(1); return { kind: 'GAUGE', sluice: this.sluice, tide: t, text: `GAUGE · SLUICE ${this.sluice} · TIDE ${t.toFixed(1)} m` }; }
  get sluiceOpen() { return this._gateWant > 0; }

  /* --------------------------------------------------------- the keeper -- */
  /** Make this Gauge the world's tide keeper at Sluice 3 (doctrine install; one keeper). */
  becomeKeeper() {
    const M = this.manager;
    if (!M || (M._gaugeKeeper && M._gaugeKeeper !== this && M._gaugeKeeper.alive && !M._gaugeKeeper._disposed)) return false;
    M._gaugeKeeper = this;
    this.keeper = true;
    const p = fieldPoint(SITE.u, SITE.v);
    this.station = { x: p.x, z: p.z, heading: STATION_HEADING };
    this.gaugeId = SITE.id;
    this._resetKeeper();
    this._retireStatic();
    return true;
  }

  /** Back to the scripted start: at Sluice 3, the clock held at its wrong-tide reading, the sluice shut. */
  _resetKeeper() {
    const st = this.station;
    if (!st) return;
    this._pan = false; this._viaOn = 0; this._calm();
    this._phi = OPEN_PHASE; this._held = true; this._reading = readingAt(OPEN_PHASE);
    this._job = 'station'; this._jobT = 0; this._arriveR = ARRIVE;
    this._gateWant = 0; this._gateK = 0;
    this._scripted = false;
    this._log.length = 0;
    this.position.set(st.x, this.ctx.terrain.getHeight(st.x, st.z), st.z);
    this.heading = st.heading; if (this.sc) this.sc.heading = st.heading; if (this.root) this.root.rotation.y = st.heading;
    this.route = [new THREE.Vector3(st.x, 0, st.z)]; this._wpIndex = 0;
    if (this.sc) this.sc._speed = 0;
  }

  /** The static stand-in at Sluice 3 goes: its mesh and colliders; its interactions answer from the keeper. */
  _retireStatic() {
    const sg = this.ctx.props?.gauge;
    if (!sg || sg._living) return;
    sg._living = this;
    sg.readout = () => this.readout();
    sg.open = () => this.openSluice('interact');
    const go = () => {
      const C = this.ctx.collision;
      if (C && Array.isArray(C.colliders) && sg.body) {
        const ids = C.colliders.filter((c) => c.ref === sg.body).map((c) => c.id);
        if (ids.length) C.unregister(ids);
      }
      try { sg.dispose(); } catch (e) { /* already gone */ }
    };
    if (sg.ready && typeof sg.ready.then === 'function') sg.ready.then(go, go); else go();
  }

  /** Open the sluice (idempotent while open). `by`: 'script' | 'clock' | 'interact'. */
  openSluice(by = 'clock') {
    if (this._gateWant > 0) return false;
    this._gateWant = 1;
    if (this.keeper && this._held) { this._held = false; this._scripted = true; }
    this._note('open', by);
    this.ctx.events?.emit?.('gauge-sluice', { id: this.gaugeId ?? 'gauge', sluice: this.sluice, tide: +this.reading().toFixed(1), open: true, by });
    return true;
  }

  closeSluice(by = 'clock') {
    if (this._gateWant <= 0) return false;
    this._gateWant = 0;
    this._note('close', by);
    this.ctx.events?.emit?.('gauge-sluice', { id: this.gaugeId ?? 'gauge', sluice: this.sluice, tide: +this.reading().toFixed(1), open: false, by });
    return true;
  }

  _note(ev, by) {
    if (this._log.length < 64) this._log.push({ t: +this._clockT.toFixed(2), ev, by, reading: +this.reading().toFixed(3), job: this._job, x: +this.position.x.toFixed(2), z: +this.position.z.toFixed(2) });
  }

  /** Walk to (x, z) and stand (a probe / script verb; the wade limit holds). */
  goto(x, z, then = 'idle') { this._tx = x; this._tz = z; this._job = 'goto'; this._then = then; this._jobT = 0; this._wadeStop = null; this._arriveR = ARRIVE; }

  /** The Glass's deepest water it may wade to (cached): pools[0] sampled on a WADE_GRID grid, depth <= WADE_MAX. */
  wadeSpot() {
    if (this.manager?._gaugeWade) return this.manager._gaugeWade;
    const W = this._water();
    const G = W?.pools?.[0];
    if (!W || !G) return null;
    let best = null;
    for (let gx = -G.rx; gx <= G.rx; gx += WADE_GRID) for (let gz = -G.rz; gz <= G.rz; gz += WADE_GRID) {
      const x = G.x + gx, z = G.z + gz;
      if (W.levelAt(x, z) !== G.level) continue;              // the Glass's own water, not the sea beyond its barrier
      const d = W.depthAt(x, z);
      if (d > 0 && d <= WADE_MAX - 0.05 && (!best || d > best.depth)) best = { x, z, depth: d };
    }
    if (this.manager) this.manager._gaugeWade = best;
    return best;
  }

  _water() { return this.ctx.environment?.water ?? this.ctx.water ?? null; }

  /** One walking step toward (_tx, _tz) with the wade limit; returns 'arrived' | 'blocked' | 'walking'. */
  _walk(dt) {
    const W = this._water(), p = this.position;
    // (G1) round the bronze post first, between Sluice 3 and the Glass (TIDE.via)
    if (this._viaOn) {
      const vx = TIDE.via.x - p.x, vz = TIDE.via.z - p.z;
      if (vx * vx + vz * vz < TIDE.via.r * TIDE.via.r) this._viaOn = 0;
    }
    const gx = this._viaOn ? TIDE.via.x : this._tx, gz = this._viaOn ? TIDE.via.z : this._tz;
    const dx = gx - p.x, dz = gz - p.z, d = Math.sqrt(dx * dx + dz * dz);
    if (!this._viaOn && d < this._arriveR) { this.sc._speed += (0 - this.sc._speed) * (1 - Math.exp(-6 * dt)); return 'arrived'; }
    if (W) {
      const h = Math.atan2(dx, dz);
      const ahead = W.depthAt(p.x + Math.sin(h) * WADE_LOOK, p.z + Math.cos(h) * WADE_LOOK);
      if (ahead > WADE_MAX) {
        if (!this._wadeStop) this._wadeStop = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), ahead: +ahead.toFixed(3), depth: +W.depthAt(p.x, p.z).toFixed(3) };
        this.sc._speed += (0 - this.sc._speed) * (1 - Math.exp(-6 * dt));
        return 'blocked';
      }
    }
    _st.x = gx; _st.z = gz; _st.speed = this._homeward ? Math.max(this.walkSpeed, TIDE.homeMS * (this._punctured ? 0.6 : 1)) : this.brisk && this._job === 'toGlass' ? Math.max(this.walkSpeed, TIDE.outMS * (this._punctured ? 0.6 : 1)) : this.walkSpeed;
    moveTowardS(this, dt);
    if (W) { const dd = W.depthAt(p.x, p.z); if (dd > this._maxDepth) this._maxDepth = dd; }
    return 'walking';
  }

  _faceTo(heading, dt) {
    const sc = this.sc;
    let e = heading - sc.heading;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    sc.heading += Math.max(-this.turnRate * dt, Math.min(this.turnRate * dt, e));
    sc._speed += (0 - sc._speed) * (1 - Math.exp(-6 * dt));
  }

  /** Neutral: no suspicion, no engagement. The keeper runs its clock; any other Gauge stands or walks its `goto`. */
  _statePatrol(dt) {
    const sc = this.sc;
    sc.suspicion = 0;
    this._jobT += dt;
    if (this.keeper) this._clock(dt);
    const j = this._job;
    if (j === 'goto' || j === 'toGlass' || j === 'toStation' || j === 'wadeAway') {
      const r = this._walk(dt);
      if (r !== 'walking') {
        if (j === 'goto') this._job = this._then || 'idle';
        else if (j === 'toGlass' || j === 'wadeAway') { this._job = 'wade'; this._note('wade', 'clock'); if (this._pan) { this._goHome('home', 'pan'); this._homeward = true; return; } }
        else { this._job = 'station'; this._note('station', 'clock'); this.ctx.events?.emit?.('gauge-returned', { id: this.gaugeId ?? 'gauge', pan: this._pan }); }
        if (this._job !== 'toStation') this._homeward = false;
        this._jobT = 0;
      }
      return;
    }
    if ((j === 'station' || j === 'sluice') && this.station) { this._faceTo(this.station.heading, dt); return; }
    sc._speed += (0 - sc._speed) * (1 - Math.exp(-6 * dt));
  }

  /** The keeper's clock and its jobs (sim seconds). */
  _clock(dt) {
    const st = this.station;
    // (G1) on the Pan Houses' clock: home, and Sluice 3 at their hours; no wrong tide and no walk to the Glass
    if (this._pan) {
      this._clockT += dt;
      const hour = this.ctx.environment?.time ?? 12;
      this._reading = panReading(hour);
      if (this._job === 'station') { if (panOpen(hour)) this.openSluice('pan'); else this.closeSluice('pan'); }
      return;
    }
    if (this._held) {
      this._reading = readingAt(this._phi);
      // the scripted wrong tide (beat 0:05): her first approach to Sluice 3 opens it
      const P = this.ctx.player?.position;
      if (P && this._job === 'station') {
        const dx = P.x - st.x, dz = P.z - st.z;
        if (dx * dx + dz * dz < SITE.trigger * SITE.trigger) this.openSluice('script');
      }
      return;
    }
    this._clockT += dt;
    const phi0 = this._phi;
    this._phi = (this._phi + dt / CLOCK.period) % 1;
    this._reading = readingAt(this._phi);
    const cross = (a) => (phi0 < a && this._phi >= a) || (phi0 > this._phi && (a > phi0 || a <= this._phi));
    if (cross(OPEN_PHASE) && this._job === 'station') this.openSluice('clock');
    if (cross(CLOCK.closeAt)) this.closeSluice('clock');
    if (cross(CLOCK.leaveAt) && this._job === 'station') {
      const w = this.wadeSpot();
      if (w) { this._tx = w.x; this._tz = w.z; this._job = 'toGlass'; this._jobT = 0; this._wadeStop = null; this._arriveR = WADE_ARRIVE; this._viaOn = 1; this._note('leave', 'clock'); this.ctx.events?.emit?.('gauge-left', { id: this.gaugeId ?? 'gauge' }); }
    }
    if (cross(CLOCK.returnAt) && (this._job === 'wade' || this._job === 'toGlass')) this._goHome('return', 'clock');
  }

  _goHome(ev, by) {
    const st = this.station;
    if (!st) return;
    // (by the via only from the Glass's side of it)
    this._viaOn = this.position.z < TIDE.via.z + 6 ? 1 : 0;
    this._tx = st.x; this._tz = st.z; this._job = 'toStation'; this._jobT = 0; this._arriveR = ARRIVE; this._note(ev, by);
  }

  /* ---------------------------------------------- "The Wrong Tide" (G1) --- */

  /** Sim seconds until it next leaves Sluice 3 for the Glass (its own clock), or null when it is not at Sluice 3. */
  leavesIn() { return this.keeper && !this._pan && (this._job === 'station' || this._job === 'sluice') ? tideIn(this._phi, CLOCK.leaveAt, CLOCK.period) : null; }

  /** Carry the clock through a rest: at Sluice 3, the sluice shut, `leadS` before it leaves. */
  tideTurn(leadS = TIDE.leadS) {
    const st = this.station;
    if (!this.keeper || !st || this._pan) return false;
    this._held = false; this._scripted = true;
    this._phi = (((CLOCK.leaveAt - leadS / CLOCK.period) % 1) + 1) % 1;
    this._reading = readingAt(this._phi);
    this.closeSluice('rest');
    this.position.set(st.x, this.ctx.terrain.getHeight(st.x, st.z), st.z);
    this.heading = st.heading; if (this.sc) { this.sc.heading = st.heading; this.sc._speed = 0; } if (this.root) this.root.rotation.y = st.heading;
    this._job = 'station'; this._jobT = 0; this._viaOn = 0; this._homeward = false;
    this._note('tide-turn', 'rest');
    return true;
  }

  /** The Pan Houses' clock (Benchmark 2 is true): it walks home now and keeps their hours. `quiet`: a record continued. */
  panClock(on = true, { quiet = false } = {}) {
    if (!this.keeper) return false;
    this._pan = !!on;
    if (!on) return true;
    this._held = false; this._scripted = true;
    const st = this.station;
    if (quiet && st) { this.position.set(st.x, this.ctx.terrain.getHeight(st.x, st.z), st.z); this._job = 'station'; this._viaOn = 0; return true; }
    const p = this.position, away = st ? Math.hypot(p.x - st.x, p.z - st.z) : 0;
    if (away > ARRIVE) { this._goHome('home', 'pan'); this._homeward = true; } else { this._job = 'station'; this.ctx.events?.emit?.('gauge-returned', { id: this.gaugeId ?? 'gauge', pan: true }); }
    return true;
  }

  /* ------------------------------------------------------ the fight (G1) -- */

  takeDamage(hit) {
    const floor = this.spare ? SPARED_FLOOR * (this.maxHealth || 1) : 0, h0 = this.health;
    if (floor > 0) this.health = h0 + 1e6;
    let r;
    try { r = super.takeDamage(hit); } finally { if (floor > 0 && this.alive) this.health = Math.max(Math.min(h0, floor), this.health - 1e6); }
    if (this.alive && r && (r.damage > 0 || r.tear > 0) && hit?.source !== 'machine') this._provoke();
    return r;
  }

  _provoke() {
    this._provokedT = PROVOKE.calmS;
    if (!this.docile) return;
    if (this._job === 'wadeAway') return;      // it has given up the fight: it keeps walking
    this.docile = false;
    this._percept0 = this.perceptCfg;
    this.perceptCfg = { ...this.perceptCfg, gain: PROVOKE.gain, contactRange: PROVOKE.contactRange };
    this.sc.suspicion = 1;
    const P = this.ctx.player?.position;
    if (P && this.lastKnown) this.lastKnown.copy(P);
    this.setState('alert');
    this.ctx.events?.emit?.('gauge-provoked', { id: this.gaugeId ?? 'gauge' });
  }

  /** Back in its own loop: calm, and (the keeper) home unless it is wading off. */
  _calm() {
    if (this._percept0) { this.perceptCfg = this._percept0; this._percept0 = null; }
    this._provokedT = 0;
    this._jetOut = 0;
    if (this.docile) return;
    if (this._attack) this._cancelAttack();
    this.sc.suspicion = 0;
    this.setState('patrol');
    this.docile = true;
    this.ctx.events?.emit?.('gauge-calm', { id: this.gaugeId ?? 'gauge' });
    const st = this.station;
    if (this.keeper && st && this._job !== 'wadeAway' && Math.hypot(this.position.x - st.x, this.position.z - st.z) > ARRIVE) this._goHome('calm', 'fight');
  }

  /** BRINE JET: the nozzle runs, then throws along its nose: BRINE_JET.ticks small blows, and Brine on her once. */
  _brineJet() {
    const m = this, J = BRINE_JET, arcCos = Math.cos((J.arcDeg * Math.PI) / 360);
    let done = 0, wet = false;
    return {
      kind: 'brine-jet', windup: J.windup, strike: J.strike, recover: J.recover, cooldown: 1.6, track: true, needsHit: true, plant: true,
      onUpdate: (a) => {
        if (a.phase === 'windup') { m._gateWantAtk = 1; m._jetOut = 0.6 + 1.2 * a.phaseT; m.aiPose.coil = a.phaseT; } else if (a.phase === 'strike') {
          m._jetOut = J.range * Math.min(1, a.phaseT * 3.2);
          const want = Math.min(J.ticks, Math.floor(a.phaseT * J.ticks) + 1);
          while (done < want) {
            done++;
            if (m.damagePlayer(J.damage / J.ticks, J.range, arcCos)) {
              a.hit = true;
              if (!wet) { wet = true; ensureBrine(m.ctx)?.add(J.brine, 'jet'); }
            }
          }
        } else { m._jetOut = 0; m.aiPose.coil = 0; }
      },
      cleanup: () => { m._jetOut = 0; m._gateWantAtk = 0; m.aiPose.coil = 0; },
    };
  }

  /** WADE AWAY: hurt, it shuts its gate and walks off into the Glass; legal only then (null otherwise). */
  _wadeAwayMove() {
    if (!wadesAway(this.health / (this.maxHealth || 1), this._punctured) || !this._water()) return null;
    const m = this;
    return {
      kind: 'wade-away', windup: WADE_AWAY.windup, strike: WADE_AWAY.strike, recover: WADE_AWAY.recover, cooldown: 2, track: false, plant: true,
      onStrike: () => { m._wadeOff = true; },
    };
  }

  /** Walk to the Glass's deepest water and stand there, calm; the keeper's clock takes it from there. */
  _startWadeAway() {
    this._wadeOff = false;
    const w = this.wadeSpot();
    this._job = 'wadeAway';
    this._calm();
    if (!w) { this._job = 'idle'; return; }
    this._tx = w.x; this._tz = w.z; this._jobT = 0; this._wadeStop = null; this._arriveR = WADE_ARRIVE; this._viaOn = this.position.z > TIDE.via.z + 6 ? 1 : 0; this._homeward = true;
    this._note('wade-away', 'fight');
  }

  /**
   * Brine jet: a pale cone of falling brine out of the nozzle, drawn only while the sluice runs.
   * Fix round 1 (F26 at 6358b62): as a plain Mesh under the root the Sighting outline traced it (two dashed loops in
   * empty air), and as an additive 0.3 cone it was invisible in daylight. It is an effect, not a part of the hull: one
   * instance of an InstancedMesh (the outline skips instanced kit, `ui/sighting.js _addHull`), drawn normally blended
   * at 0.55-0.65 so the brine reads as white water.
   */
  _makeJet(pel, bp) {
    const S = this._S;
    const nd = new THREE.Vector3(...S.nozzleDir).normalize();
    const dir = nd.clone().add(new THREE.Vector3(0, -0.45, 0)).normalize();   // it falls as it leaves the mouth
    const len = Math.min(3.2, (S.mouth[1] + 0.1) / Math.max(0.3, -dir.y));
    const geo = new THREE.CylinderGeometry(0.07, 0.24, len, 12, 1, true);
    geo.translate(0, -len / 2, 0);                                            // its top at the mouth, down the cone
    const mat = new THREE.MeshBasicMaterial({ color: JET_COLOR, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const jet = new THREE.InstancedMesh(geo, mat, 1);
    jet.setMatrixAt(0, new THREE.Matrix4());
    jet.instanceMatrix.needsUpdate = true;
    jet.frustumCulled = false;
    jet.name = 'gauge-jet';
    jet.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    jet.position.set(S.mouth[0] - bp[0], S.mouth[1] - bp[1], S.mouth[2] - bp[2]);
    jet.visible = false;
    jet.castShadow = false;
    jet.raycast = () => {};
    jet.userData.noSnap = true; jet.userData.noReparent = true; jet.userData.noSizeCull = true; jet.userData.noMerge = true;
    pel.add(jet);
    return jet;
  }

  /** The Brine Jet's throw (its own one-instance mesh, made at the first jet): a thin white stream from the mouth along its nose. */
  _drawThrow(t) {
    const L = this._jetOut;
    if (!(L > 0.05)) { if (this._throw) this._throw.visible = false; return; }
    if (!this._throw) {
      const S = this._S, pel = this.rig.pelvis, bp = pel.userData.bodyPos || [0, 0, 0];
      const geo = new THREE.CylinderGeometry(0.05, 0.3, 1, 10, 1, true);
      geo.translate(0, -0.5, 0);
      const mat = new THREE.MeshBasicMaterial({ color: JET_COLOR, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
      const im = new THREE.InstancedMesh(geo, mat, 1);
      im.setMatrixAt(0, new THREE.Matrix4()); im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.name = 'gauge-throw'; im.raycast = () => {};
      im.userData.noSnap = true; im.userData.noReparent = true; im.userData.noSizeCull = true; im.userData.noMerge = true;
      im.position.set(S.mouth[0] - bp[0], S.mouth[1] - bp[1], S.mouth[2] - bp[2]);
      pel.add(im);
      this._throw = im;
    }
    const im = this._throw, S = this._S;
    const drop = Math.max(0.3, S.mouth[1] - 1.0);
    const n = Math.hypot(S.nozzleDir[0], S.nozzleDir[2]) || 1;
    _v.set((S.nozzleDir[0] / n) * L, -drop * Math.min(1, L / 5), (S.nozzleDir[2] / n) * L).normalize();
    im.quaternion.setFromUnitVectors(_DOWN, _v);
    im.scale.set(1, L, 1);
    im.material.opacity = 0.5 + 0.1 * Math.sin(t * 31);
    im.visible = true;
  }

  update(dt, t) {
    if (!this.docile && this.alive) {
      this._provokedT -= dt;
      const P = this.ctx.player?.position, p = this.position;
      const far = P ? (P.x - p.x) ** 2 + (P.z - p.z) ** 2 > PROVOKE.leashM * PROVOKE.leashM : true;
      if (this._wadeOff && !this._attack) this._startWadeAway();
      else if (this._provokedT <= 0 || far) this._calm();
      // hurt, between its blows: it breaks off without waiting to be in range of one
      else if (!this._attack && wadesAway(this.health / (this.maxHealth || 1), this._punctured) && this._water()) this._startWadeAway();
    }
    const r = super.update(dt, t);
    // the gate swings on its own clock, even beyond the animation ring
    const want = Math.max(this._gateWant, this._gateWantAtk || 0);
    if (this._gateK !== want) {
      const s = dt / CLOCK.gateSeconds;
      this._gateK = want > this._gateK ? Math.min(want, this._gateK + s) : Math.max(want, this._gateK - s);
    }
    const g = this._glow;
    if (g && (this.alive ? g.k !== 1 : g.k > 0)) {
      g.k = this.alive ? 1 : Math.max(0, g.k - dt / 0.8);
      g.mat.emissiveIntensity = g.k;
    }
    return r;
  }

  _die() {
    const r = super._die();
    this._gateWant = 0;
    if (this.manager?._gaugeKeeper === this) this.manager._gaugeKeeper = null;
    return r;
  }

  disposeFx(keepBeacon = false) {
    const r = super.disposeFx(keepBeacon);
    if (this._disposed && this.manager?._gaugeKeeper === this) this.manager._gaugeKeeper = null;
    return r;
  }

  animate(dt, t) {
    const gait = this.gait, cheap = gait.updateCheap, dead = this.state === 'dead';
    if (dead) return;
    this._snapDoctrineSockets();
    const lod = updateRigLOD(this);
    if (lod >= 3) cheap.call(gait, dt, t); else gait.update(dt, t);
    // the float ring rides the staff to the reading (0-1.2 m of tide over the staff's travel)
    if (this._ring) {
      const k = Math.min(1, Math.max(0, this.reading() / 1.2));
      this._ring.position.y = this._ringY0 + k * this._S.floatTravel;
    }
    const gk = this._gateK, e = gk * gk * (3 - 2 * gk);
    if (this._gate) this._gate.quaternion.setFromAxisAngle(this._gateAxis, 1.2 * e);
    const jet = this._jet;
    if (jet) {
      const on = gk > 0.35 && this._gateWant > 0;
      jet.visible = on;
      this._drawThrow(t);
      if (on) jet.material.opacity = JET_OPACITY * Math.min(1, (gk - 0.35) / 0.4) * (0.92 + 0.08 * Math.sin(t * 19));
    }
  }
}

export default {
  id: 'gauge',
  role: 'keeper',
  /** Size class (lib/sizeclass.js; bible §7.4): footfall weight, the per-class caps and the encounter rule read it. */
  sizeClass: 'medium',
  Cls: Gauge,
  /** P-03: the registry height (m) (`machines.heightOf`). */
  height: HEIGHT,
  spec: { url: URL, targetHeight: HEIGHT, yaw: 0 },
  onEntry: (entry) => { liftExtras(entry); prepareEntry(entry, 'gauge'); prepareTools(entry); wearEntry(entry); },
  tables: {
    // neutral: its senses raise nothing (docile also keeps it in its own loop)
    perception: { gain: 0, periphRange: 0, scanSweep: 0.4, scanPeriod: 6.0, contactRange: 0 },
    engage: { archetype: 'orbit', band: [3.0, 10], orbitSpeed: 0.4, backSpeed: 0.6 },
    attacks: ATTACKS.map((a) => ({ ...a, ...(a.params ? { params: { ...a.params } } : {}) })),
    attackMode: 'table',
    react: { staggerFrac: 9, downedFrac: 9 },
    elem: 140,
  },
  audio: { set: 'gauge', mass: 'medium' },
  doctrine: {
    // the world's one Gauge: the tide keeper at Sluice 3 (its station is the layout's, not this anchor)
    spawn: [(() => { const p = fieldPoint(SITE.u, SITE.v); return { n: 1, x: p.x, z: p.z, route: 3, routePoints: 2, poi: 'gauge-keeper', keeper: true }; })()],
    install: (m) => {
      if (m.kind !== 'gauge' || m.manager?._gaugeKeeper) return;
      const p = fieldPoint(SITE.u, SITE.v);
      if (Math.hypot(m.position.x - p.x, m.position.z - p.z) < 3) m.becomeKeeper();
    },
  },
};
