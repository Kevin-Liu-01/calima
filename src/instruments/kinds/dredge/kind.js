import * as THREE from 'three';
import { liveKindClass, ensureKind, spawnLive, despawnLive } from '../kiln/live-kind.js';
import { DredgeBrain, DREDGE_RULES, workRound, groundUnder } from './rules.js';
import * as CB from './cable.js';
import { TRAIN, DREDGE_ROSTER } from './form.js';
import { loadDredgeModel, buildDredgeArt, dredgeReady } from './art.js';
import { buildLoopsView } from './loops-view.js';
import { buildTracksView } from './tracks-view.js';
import { installHull } from '../../lib/hull.js';
import { heightAt } from '../../../world/island/recipe.js';

/**
 * THE DREDGE AS A LIVE KIND (Milestone 4 build-out 4, area E: the fight). Its brain is ./rules.js `DredgeBrain` on its
 * own round (`workRound`) and the island's own ground (rule 21: the brain decides, this file draws and wires); its body is
 * ./art.js (the skinned train, its lamp, seals, cutter and reel), its loops ./loops-view.js, its furrow ./tracks-view.js.
 *
 * THE BODY. The art is built at the world's frame (its bones carry the brain's pose), so it hangs under the machine's root
 * with the root's own transform undone each frame: the machine stack sees one machine at the middle drum (its broadphase
 * sphere, its standoff), the hit hulls are the art's own skinned capsules, and nothing is drawn twice.
 *
 * THE FIGHT ON THE GAME'S SEAMS.
 *   her damage     'player-damage' { amount, from } (her roll's i-frames are read first: a blow inside them is dodged; a
 *                  Haul Taut rolled out of is 'haul:survived' { how: 'rolled' })
 *   the tell       'machine-telegraph' / 'machine-attack' on a wind-up, and 'machine-attack-phase' on each phase
 *   the couplings  six weak points (r 0.2, x3) at the seals: a hit there is the coupling's (`hitCoupling`); two broken
 *                  and the rear is inert ('coupling:broken' { count })
 *   the reel       a tearable part on the reel's hub; the Dredge is DOWN (kit.js isDown: its PRY prompt) while the reel's
 *                  drum is inert or the net holds it; the lance's PRY, the Hardpoint's word or the Bronze Gaff's rip take
 *                  it (bronze cable x3), and Haul Taut and the Lash are done
 *   her blade      a lance strike through a loop's rope cuts it (`cutLoop`; a lifting loop cut never snaps)
 *   the nets       'net-landed' within its open radius of a drum: it stands for the net's hold (Wire Net 8 s)
 *   the kit        Brine seizes it (x1.6 wind-ups, a crawl), Dust darkens its lamp (no blow for 6 s), the Counterweight
 *                  Lance's heavy (forceState 'stagger') breaks a blow off
 *   the sighting   'sighted' { kind: 'dredge' } once, when she is inside 38 m (the Muster's dredge-seen)
 */
export const DREDGE_ID = 'dredge';
const SIGHT_M = 38, HER_M = 70, CUT_REACH = 1.9, CUT_R = 1.0;
const NET_HOLD = Object.freeze({ hand: 5.0, basalt: 6.5, wire: 8.0 });

let MODEL = null;

/** The code-built entry the machine stack clones: an empty frame of the train's size (the art is built per Dredge). */
function stubEntry() {
  const root = new THREE.Group(), inner = new THREE.Group(), src = new THREE.Group();
  root.name = 'dredge-entry'; root.add(inner); inner.add(src);
  return { root, size: new THREE.Vector3(12.6, 1.46, 12.6), spec: {}, extras: { r5Sockets: {}, r5Tools: {} }, provenance: null, shadowCasters: [] };
}

const Base = liveKindClass({ id: DREDGE_ID, displayName: 'Dredge', bodyRadius: 0.9, maxHealth: 3000 });

const _v = new THREE.Vector3();

export class DredgeLive extends Base {
  constructor(ctx, manager, opts = {}) {
    // her standoff capsule ends at the cutter's face (front drum 4.5 m + the cutter 0.85 m from the middle drum, less its 0.9 m radius): at
    // 5.4 m it held her 2.2 m ahead of the front drum, outside the Cutter Drag's corridor, so the drag could never land (page row, 71e40767)
    super(ctx, manager, { standoffHalfLen: 4.4, ...opts });
    this.size = new THREE.Vector3(12.6, 1.46, 12.6); this.height = 1.46;
    const W = opts.round ?? workRound();
    this._evs = [];
    this.brain = new DredgeBrain({ path: W.path, stops: W.stops, groundAt: heightAt, s: opts.s ?? 0, emit: (type, p) => this._evs.push({ type, ...p }) });
    this.brainStats = this.brain.stats;
    this.fight = { blows: 0, hitsOnHer: 0, dodgedByRoll: 0, cuts: 0, nets: 0, arrowsOnSeals: 0, staggers: 0, survived: 0 };
    const ground = (x, z) => ctx.terrain.getHeight(x, z);
    this._ground = ground;
    const A = buildDredgeArt(MODEL, { ctx, installHull, groundAt: ground });
    this.art = A;
    // the art is at the world's frame whatever the machine's root does (its heading, its interpolation between steps):
    // its world matrix is the identity, its children are placed from it (at 71e40767 a counter-transform computed in
    // update() was stale by render time and the seals' weak points stood 380 m off in the hit sweep)
    A.root.matrixAutoUpdate = false; A.root.matrix.identity();
    A.root.updateMatrixWorld = function () { this.matrixWorld.identity(); this.matrixWorldNeedsUpdate = false; for (const c of this.children) c.updateMatrixWorld(true); };
    A.root.updateWorldMatrix = function (ups, downs) { this.matrixWorld.identity(); if (downs) for (const c of this.children) c.updateWorldMatrix(false, true); };
    this.root.add(A.root);
    A.root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.userData.noSizeCull = true; } });
    this.loopsView = buildLoopsView({ groundAt: ground });
    this.tracks = buildTracksView({ groundAt: ground });
    ctx.scene?.add(A.decals, this.loopsView.mesh, this.loopsView.shadow, this.tracks.mesh);
    // the six seals: weak points at the couplings (each frame at the brain's pose)
    this._seals = [];
    for (let k = 0; k < 6; k++) {
      const o = new THREE.Object3D(); o.name = `coupling-${k}`;
      A.root.add(o);
      const w = { obj: o, radius: 0.2, mult: 3, enabled: true, name: `coupling-${k}` };
      this.weakPoints.push(w); this._seals.push(w);
    }
    this._sealW = this._seals;
    // the reel: a tearable part on its hub (an unseen spool the PRY and the arrows find)
    const reelBone = A.bones.find((b) => b.name === 'dredge-reel');
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 12).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    spool.name = 'reel-spool'; spool.castShadow = false; spool.userData.noMerge = true;
    this.reelPart = this.addPart({ name: 'reel', displayName: 'Reel', mesh: spool, parent: reelBone || A.root, pos: [0, 0, 0], orient: false, tearHp: 90,
      loot: [{ id: 'bronze-cable', n: 3 }], onTorn: () => this._reelOff() }) || this.parts?.[this.parts.length - 1] || null;
    this._toppleT = -1;
    this._seen = false; this._cutSwing = false; this._loopT = 0; this._trackT = 0; this._loopKey = '';
    this._onNet = (rec) => this._net(rec);
    ctx.events?.on?.('net-landed', this._onNet);
    this._pose(0);
  }

  /**
   * Take `B` as this Dredge's brain (a frame's staging runs one to its moment in Node's own steps, then hands it over);
   * `hold` keeps it at that moment (the machine draws it, nothing steps it) until `holdBrain` is cleared.
   */
  adoptBrain(B, { hold = false } = {}) {
    this.brain = B; this.brainStats = B.stats;
    B.emit = (type, p) => this._evs.push({ type, ...p });
    this.holdBrain = !!hold;
    this._pose(0); this._loopKey = '';
    return B;
  }

  /** The brain's pose drawn on the drawn ground: each drum's axis TRAIN.axisY over the highest ground under it. */
  _drawn() {
    const B = this.brain, g = this._ground;
    return B.pose.map((q, i) => ({ ...q, y: groundUnder(q.x, q.z, q.yaw, i, g) + TRAIN.axisY }));
  }

  _pose(dt) {
    const B = this.brain, A = this.art, P = this._drawn();
    this._drawnPose = P;
    const broken = B.couplings.map((c) => c.broken), inert = Array.from({ length: 7 }, (_, i) => B.inert(i));
    const a = B.attack;
    const cutterW = a?.id === 'drag' && a.phase === 'strike' ? 7 : B.charging ? 4 : B.state === 'walk' ? 1.6 : B.state === 'windup' && a?.id === 'drag' ? 3 : 0;
    const reelW = !B.reel ? 0 : a?.id === 'haul' ? -4 : a?.id === 'lash' && a.phase !== 'recover' ? 6 : 0;
    A.state.cutter += cutterW * dt; A.state.reel += reelW * dt;
    A.applyPose(P, B.legs, B.lamp, { windup: B.state === 'windup', broken, inert, cutterW, reelW });
    A.tick(dt);
    // the seals at the couplings' centres
    for (let k = 0; k < 6; k++) {
      const p = P[k], q = P[k + 1], h = TRAIN.drumL / 2;
      _v.set((p.x - Math.sin(p.yaw) * h + q.x + Math.sin(q.yaw) * h) / 2, (p.y + q.y) / 2, (p.z - Math.cos(p.yaw) * h + q.z + Math.cos(q.yaw) * h) / 2);
      this._seals[k].obj.position.copy(_v);
      this._seals[k].enabled = !broken[k];
    }
  }

  update(dt, t) {
    if (this._disposed) return undefined;
    const B = this.brain, ctx = this.ctx, P = ctx.player;
    const h = Math.min(0.1, Math.max(0, dt || 0));
    let her = null;
    if (P && P.position && this.alive !== false && ctx.state === 'playing' && !(P.health <= 0)) {
      const mid = B.pose[3];
      if (Math.hypot(P.position.x - mid.x, P.position.z - mid.z) < HER_M) her = { x: P.position.x, z: P.position.z };
    }
    this._toppleT = this.alive !== false && this.reelPart?.attached !== false && (B.inert(6) || B.state === 'held') ? 0 : -1;
    if (this.alive !== false && !this.holdBrain) {
      this._cut(her);
      B.step(h, her);
      this._send();
      if (her && !this._seen) {
        let d = Infinity; for (let i = 0; i < 7; i++) d = Math.min(d, Math.hypot(her.x - B.pose[i].x, her.z - B.pose[i].z));
        if (d <= SIGHT_M) { this._seen = true; this.emit('sighted', { kind: DREDGE_ID, machine: this }); }
      }
    }
    const mid = B.pose[3];
    this.pose = { x: mid.x, z: mid.z, heading: mid.yaw, y: null };
    this.lampWant = B.lamp === 'dark' ? 'dark' : B.lamp;
    const r = super.update(dt, t);
    this._pose(h);
    this._views(h);
    return r;
  }

  /** Her lance's strike through a loop's rope (once a swing). */
  _cut(her) {
    const M = this.ctx.combat?.melee, P = this.ctx.player;
    const striking = !!her && M?.phase === 'strike';
    if (!striking) { this._cutSwing = false; return; }
    if (this._cutSwing) return;
    const hd = Number.isFinite(P.heading) ? P.heading : 0;
    const at = { x: her.x + Math.sin(hd) * CUT_REACH * 0.6, z: her.z + Math.cos(hd) * CUT_REACH * 0.6 };
    const rope = CB.nearestRope(at);
    if (rope && rope.d <= CUT_R && this.brain.loopIds.includes(rope.loop.id)) {
      this._cutSwing = true;
      if (this.brain.cutLoop(rope.loop.id)) this.fight.cuts++;
    }
  }

  /** The brain's events onto the game's (see the header). */
  _send() {
    const E = this._evs;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.type === 'phase') {
        if (e.phase === 'windup') { this.fight.blows++; this.emit('machine-telegraph', { machine: this }); this.emit('machine-attack', { machine: this, kind: e.attack }); }
        this.emit('machine-attack-phase', { machine: this, kind: DREDGE_ID, attack: e.attack, phase: e.phase });
      } else if (e.type === 'damage') {
        if (e.target !== 'brea') continue;
        const P = this.ctx.player;
        if (P?.invulnerable || P?.dodging) {
          this.fight.dodgedByRoll++;
          if (e.attack === 'haul') { this.fight.survived++; this.emit('haul:survived', { machine: this, how: 'rolled' }); }
          continue;
        }
        this.fight.hitsOnHer++;
        this.emit('player-damage', { amount: e.amount, from: this, knock: e.knockdown ? 8 : 4 });
        this.knockbackPlayer?.(e.knockdown ? 6 : 3.5);
      } else if (e.type === 'haul-survived') { this.fight.survived++; this.emit('haul:survived', { machine: this, how: e.how, loop: e.loop }); }
      else if (e.type === 'cue') {
        if (e.id === 'dredge-coupling-break') this.emit('coupling:broken', { machine: this, coupling: e.coupling, count: this.brain.broken });
        this.emit('dredge:cue', { machine: this, id: e.id, ...(e.loop !== undefined ? { loop: e.loop } : {}) });
      } else if (e.type === 'cut') this.emit('dredge:cut', { machine: this, loop: e.loop, during: e.during });
    }
    E.length = 0;
  }

  /** The loops (rebuilt while one lifts, else when the set changes) and the furrow. */
  _views(dt) {
    const B = this.brain, V = this.loopsView;
    this._loopT -= dt; this._trackT -= dt;
    const key = CB.LOOPS.map((l) => `${l.id}${l.state[0]}`).join(',') + B.broken;
    const lifting = CB.LOOPS.some((l) => l.state === 'lifting');
    if (lifting || key !== this._loopKey || this._loopT <= 0) {
      this._loopKey = key; this._loopT = 1.0;
      const reel = this.art.bones.find((b) => b.name === 'dredge-reel');
      this.art.root.updateMatrixWorld(true);
      const reelAt = reel && B.reel ? reel.getWorldPosition(new THREE.Vector3()) : null;
      const spans = [];
      for (let i = 0; i < 6; i++) if (B.couplings[i].broken) { const [a, b] = this.art.cableGap(i); if (a.distanceTo(b) > 0.3) spans.push([a, b]); }
      V.update(CB.LOOPS, B.t, reelAt, spans);
    }
    if (this.brain.state === 'walk' || this.brain.attack?.id === 'drag') this.tracks.record(B.pose);
    if (this._trackT <= 0) { this._trackT = 0.5; this.tracks.update(); }
  }

  /** A hit on the train: a seal's is its coupling's; a heavy one on a drum staggers it; any wakes it. */
  takeDamage(hit) {
    const res = super.takeDamage(hit);
    if (!hit || this.alive === false) return res;
    const B = this.brain;
    B.struckBy();
    if (hit.point && res && res.damage > 0) {
      let best = -1, bd = Infinity;
      for (let k = 0; k < 6; k++) { const w = this._seals[k]; if (!w.enabled) continue; w.obj.getWorldPosition(_v); const d = _v.distanceTo(hit.point); if (d < bd) { bd = d; best = k; } }
      if (best >= 0 && bd <= this._seals[best].radius + 0.25) { this.fight.arrowsOnSeals++; B.hitCoupling(best, res.damage); }
      else if ((hit.impact ?? 0) >= DREDGE_RULES.heavyImpact) { B.stagger(); this.fight.staggers++; }
    }
    // the train is its couplings and its reel: its health only wears (a dead Dredge is a quest's word, not an arrow's)
    if (this.health < this.maxHealth * 0.2) this.health = this.maxHealth * 0.2;
    return res;
  }

  /** The Bronze Gaff's rip (kitverbs.js): a seal ripped breaks its coupling; the reel ripped comes off. */
  kitBlow(name, kind) {
    if (kind === 'brine') { this.brain.seize(8); return 'seized'; }
    const m = /^coupling-(\d)$/.exec(name || '');
    if (m && (kind === 'bronzeRip' || kind === 'hookRip')) { this.brain.hitCoupling(+m[1], kind === 'bronzeRip' ? 1e9 : 60); return this.brain.couplings[+m[1]].broken ? 'off' : 'hit'; }
    if (name === 'reel' && kind === 'bronzeRip' && this.reelPart?.attached !== false) { this._tearReel(); return 'off'; }
    return null;
  }

  _tearReel() { try { this._tearPart(this.reelPart, null); } catch { /* */ } this._reelOff(); }

  /** The reel is off: hidden, and the brain's reel is done. */
  _reelOff() {
    if (!this.brain.reel) return;
    const n = this.brain.pryReel();
    const reel = this.art.bones.find((b) => b.name === 'dredge-reel');
    if (reel) reel.scale.setScalar(1e-3);
    this.emit('dredge:reel', { machine: this, cable: n });
  }

  /** The status seam (status.js): Brine seizes it, Dust darkens its lamp. */
  onStatus(id, seconds) {
    if (id === 'st.jointlock') this.brain.seize(seconds);
    else if (id === 'st.lampblind') this.brain.blind(seconds);
    return super.onStatus?.(id, seconds);
  }

  /** The Counterweight Lance's heavy (melee.js forceState 'stagger'): its blow broken off. */
  forceState(name) {
    if (name === 'stagger') { this.brain.stagger(); this.fight.staggers++; return; }
    if (name === 'downed') { this.brain.stagger(DREDGE_RULES.staggerS * 2); return; }
    return super.forceState(name);
  }

  _net(rec) {
    if (!rec?.at || this.alive === false) return;
    const r = (rec.r ?? 1.5) + 0.9;
    for (let i = 0; i < 7; i++) {
      const q = this.brain.pose[i];
      if (Math.hypot(q.x - rec.at.x, q.z - rec.at.z) <= r) { this.brain.netHold(NET_HOLD[rec.kind] ?? 5); this.fight.nets++; return; }
    }
  }

  dispose() {
    this.ctx.events?.off?.('net-landed', this._onNet);
    for (const o of [this.art?.decals, this.loopsView?.mesh, this.loopsView?.shadow, this.tracks?.mesh]) o?.parent?.remove(o);
    try { this.loopsView?.dispose(); } catch { /* */ }
    try { this.tracks?.dispose(); } catch { /* */ }
    try { this.art?.dispose(); } catch { /* */ }
    CB.clearLoops();
    return super.dispose();
  }
}

export const DREDGE_KIND = Object.freeze({
  id: DREDGE_ID, Cls: DredgeLive, sizeClass: DREDGE_ROSTER?.cls ?? 'large', height: 1.46,
  build: stubEntry,
});

/** Load the Dredge's model and make it spawnable (idempotent). */
export async function prepareDredge(ctx) {
  if (!MODEL) { await dredgeReady(); MODEL = await loadDredgeModel(); }
  return ensureKind(ctx, DREDGE_KIND);
}

/** Spawn the Dredge on its round at `s` m along it (its own place: the brain says where). */
export function spawnDredge(ctx, { s = 0 } = {}) {
  const W = workRound();
  const p = W.path.at(s);
  CB.clearLoops();
  return spawnLive(ctx, DREDGE_ID, p.x, p.z, 0, { s, round: W });
}

export { despawnLive, DREDGE_RULES };
