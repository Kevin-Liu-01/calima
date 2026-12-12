/**
 * THE LIVE FAUNA (area H, M3.9): what stands near her, is drawn, startles, falls and is searched. A game system.
 *
 *   const F = installFauna(ctx)      registers itself as ctx.fauna; nothing is fetched until she has control
 *   F.update(dt)                     each simulation step
 *   F.auto                           false under ?shot (a film or a gate stages animals itself, or there are none)
 *   F.stage([{ species, x, z, heading, clip, t, y? }])   put still animals in a frame (a staging); F.clearStage()
 *   F.report()                       counts, triangles, bytes, main-thread ms
 *
 * Regions: a region's homes are used while the regions seam says it is resident. Animals stand within NEAR of her and
 * leave past FAR. A species' file is fetched the first time one of its homes is that near, and let go when its last
 * region has been left.
 */
import * as THREE from 'three';
import { bindLive } from './index.js';
import { SPECIES, speciesById } from './species.js';
import { spawnsFor, inRing } from './spawns.js';
import { faunaFile } from './files.js';
import { Mover } from './mover.js';
import { SpeciesDraw } from './draw.js';
import { buildPool, crabPlace, poolWarmMeshes } from './pool.js';
import { POOL } from './jameo.js';
import { installLife } from './life.js';

const NEAR = { walk: 80, fly: 190, ambient: 60 }, FAR = { walk: 100, fly: 230, ambient: 80 };
const MAX = { walk: 14, fly: 10, ambient: 12 };   // animals a species may have standing at once
const RESPAWN_S = 900;                            // a killed animal's home stays empty this long (sim seconds)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const SOLID = { filter: (c) => !c.dynamic && c.kind !== 'npc' };     // what stands still

export class Fauna {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group(); this.group.name = 'fauna'; ctx.scene?.add(this.group);   // one scene child for all of it
    this.auto = !ctx.params?.has?.('shot');
    this.draw = new Map(); this.loading = new Map(); this.failed = new Set();
    this.regions = new Set(); this.homes = new Map(); this.up = new Map(); this.empty = new Map();
    this.staged = []; this.t = 0; this.scanT = 0; this.ms = { mean: 0, max: 0, n: 0 };
    const T = ctx.terrain, H = (x, z) => T.getHeight(x, z);
    this.mover = new Mover({
      height: H, sea: ctx.water?.seaLevel ?? 0,
      open: (x, z) => !!ctx.nav?.ready && !ctx.nav.blockedAt(x, z),
      depth: (x, z) => ctx.water?.depthAt?.(x, z) ?? 0,
      ring: (x, z) => inRing(x, z),
      clear: (ax, ay, az, bx, by, bz) => { const C = ctx.collision; return !C || !C.segmentCast(_a.set(ax, ay, az), _b.set(bx, by, bz), SOLID).hit; },
    });
    this._offs = [];
    const on = (e, f) => { const off = ctx.events?.on?.(e, f); if (off) this._offs.push(off); };
    on('arrow-hit', (e) => { if (e?.point) this.mover.scare(e.point, 14); });
    on('melee-hit', (e) => { if (e?.point) this.mover.scare(e.point, 12); });
    on('pot-landed', (e) => { if (e?.at) this.mover.scare(e.at, 16); });
    bindLive(this);
    // (M4 build-out 2, the director's row 22) the air's life: seabird flocks over the coast's lenses and seed in the low
    // sun (./life.js); drawn in films too (nothing reads them; they move on the clock)
    this.life = installLife(ctx);
    // (M3 exit fix, engine lane: the smallest change here) the jameo pool's programs linked behind the boot's sheet (pool.js poolWarmMeshes)
    for (const m of poolWarmMeshes()) { ctx.environment?.registerMaterial?.(m.material); ctx.engine?.addWarmExtra?.(m); }
  }

  enter(id) { if (this.regions.has(id)) return; this.regions.add(id); this.homes.set(id, spawnsFor(id, { map: this.ctx.regions?.map || null })); }

  leave(id) {
    if (!this.regions.delete(id)) return;
    this.homes.delete(id);
    for (const [k, a] of this.up) if (a.region === id) this._drop(k, a);
    for (const sp of SPECIES) if (!sp.regions.some((r) => this.regions.has(r)) && this.draw.has(sp.id)) { this.draw.get(sp.id).dispose(); this.draw.delete(sp.id); }
    if (id === 'holds') { this.pool?.dispose(); this.pool = null; }
  }

  _drop(k, a) { this.mover.drop(a); this.up.delete(k); if (a.loot) { this.ctx.interactables?.unregister?.(a.loot); a.loot = null; } }

  /** A species' drawing, fetched on the first ask. */
  ensure(id) {
    if (this.draw.get(id)?.ready) return Promise.resolve(this.draw.get(id));
    if (this.loading.has(id)) return this.loading.get(id);
    const sp = speciesById(id), d = new SpeciesDraw(sp, this.group);
    const p = d.load(this.ctx, `/${faunaFile(id)}`).then(() => {
      this.loading.delete(id);
      const list = this.clipInfo || (this.clipInfo = {}); list[id] = d.clips;
      this.draw.set(id, d);
      for (const a of this.mover.list) if (a.species === id) a.sp = this._sp(id);
      return d;
    }).catch((e) => { this.loading.delete(id); this.failed.add(id); console.warn(`[fauna] ${id} did not load:`, e?.message || e); return null; });
    this.loading.set(id, p);
    return p;
  }

  /** The species record with its clips' lengths (from the file). */
  _sp(id) { const c = this._spc || (this._spc = {}); return c[id] || (c[id] = Object.freeze({ ...speciesById(id), clipInfo: this.clipInfo?.[id] || null })); }

  _scan(px, pz) {
    const hour = this.ctx.environment?.time ?? 12;
    const tr = this.ctx.regions?.tracker;
    if (tr) {
      const want = new Set(tr.resident());
      for (const id of want) this.enter(id);
      for (const id of [...this.regions]) if (!want.has(id)) this.leave(id);
    }
    // let go
    for (const [k, a] of this.up) {
      const m = a.sp.moves, d = Math.hypot(a.x - px, a.z - pz), h = a.sp.hours, off = h && (hour < h[0] - 0.4 || hour > h[1] + 0.4);
      if (d > FAR[m] || (off && d > 90)) this._drop(k, a);
    }
    for (const [k, t] of this.empty) if (this.t - t > RESPAWN_S) this.empty.delete(k);
    // stand the nearest homes
    const count = {};
    for (const a of this.up.values()) count[a.species] = (count[a.species] || 0) + 1;
    let made = 0;
    for (const list of this.homes.values()) for (const s of list) {
      if (made >= 2) return;                                             // at most two a scan
      if (this.up.has(s.id) || this.empty.has(s.id)) continue;
      const sp0 = speciesById(s.species), m = sp0.moves, d2 = (s.x - px) ** 2 + (s.z - pz) ** 2;
      if (d2 > NEAR[m] ** 2 || (count[s.species] || 0) >= MAX[m] || this.failed.has(s.species)) continue;
      if (sp0.hours && (hour < sp0.hours[0] || hour > sp0.hours[1])) continue;
      if (!this.draw.get(s.species)?.ready) { this.ensure(s.species); continue; }
      if (m === 'walk' && d2 < 18 * 18) continue;                        // never appears beside her
      if (m !== 'ambient' && !this.ctx.nav?.ready) continue;
      const a = this.mover.stand(m === 'ambient' ? { ...s, ...this._crabAt(s) } : s, this._sp(s.species));
      if (!a) { this.empty.set(s.id, this.t); continue; }
      a.region = s.region; this.up.set(s.id, a); count[s.species] = (count[s.species] || 0) + 1; made++;
    }
    if (this.regions.has('holds') && !this.pool && Math.hypot(POOL.x - px, POOL.z - pz) < 90) this.ensurePool();
  }

  _crabAt(s) { return crabPlace((x, z) => this.ctx.terrain.getHeight(x, z), s.x, s.z, s.heading || 0); }

  ensurePool() {
    if (this.pool) return this.pool;
    this.pool = buildPool((x, z) => this.ctx.terrain.getHeight(x, z));
    this.pool.group.traverse((o) => { if (o.isMesh) { o.userData.__calShadow = 1; this.ctx.environment?.registerMaterial?.(o.material); } });
    this.group.add(this.pool.group);
    return this.pool;
  }

  /** Her arrows against the animals near them (she is the only thing that hurts one). */
  _arrows(dt) {
    const list = this.ctx.combat?.arrows?.list;
    if (!list || !this.mover.list.length) return;
    for (const w of list) {
      if (w.mode !== 'fly' || !w.vel) continue;
      const sp = w.vel.length();
      if (sp < 1) continue;
      _c.copy(w.vel).multiplyScalar(1 / sp);
      const L = sp * dt + 0.85;   // its length and this step's travel
      _a.copy(w.pos).addScaledVector(w.vel, -dt);
      for (const a of this.mover.list) {
        if (!a.alive || !a.sp.hit) continue;
        const dx = a.x - _a.x, dy = a.y + a.sp.hit.y - _a.y, dz = a.z - _a.z, t = Math.max(0, Math.min(L, dx * _c.x + dy * _c.y + dz * _c.z));
        const ex = dx - _c.x * t, ey = dy - _c.y * t, ez = dz - _c.z * t;
        if (ex * ex + ey * ey + ez * ez > a.sp.hit.r ** 2) continue;
        this.hurt(a); this.ctx.combat.arrows._recycle?.(w);
        break;
      }
    }
  }

  hurt(a) {
    a.hp -= 1;
    this.mover.scare({ x: a.x, z: a.z }, a.sp.scareM * 1.6);
    if (a.hp > 0) return;
    this.mover.kill(a);
  }

  _loot(a) {
    const I = this.ctx.interactables;
    if (!I?.register || a.loot || !a.sp.drops.length) return;
    a.loot = I.register({ position: new THREE.Vector3(a.x, a.y + 0.15, a.z), radius: 2, label: 'LOOT', hold: 0.4, once: true, loot: a.sp.drops.map((d) => ({ ...d })), onInteract: () => { a.loot = null; a.searched = true; } });
  }

  update(dt) {
    const C = this.ctx, p = C.player?.position;
    if (!(dt > 0) || !p) return;
    const t0 = performance.now();
    this.t += dt;
    if (this.auto && C.state === 'playing') {
      this.scanT -= dt;
      if (this.scanT <= 0) { this.scanT = 0.5; this._scan(p.x, p.z); }
      const her = this._her || (this._her = { x: 0, z: 0, quiet: false });
      her.x = p.x; her.z = p.z; her.quiet = !!(C.player.crouching ?? C.player.crouch);
      this.mover.step(dt, her);
      this._arrows(dt);
      for (const [k, a] of this.up) {
        if (a.dead && !a.loot && !a.searched && a.deadT > 0.4) this._loot(a);
        if (a.dead && (a.deadT > 180 || (a.searched && a.deadT > 6))) { this._drop(k, a); this.empty.set(k, this.t); }
      }
    }
    this._draw();
    const ms = performance.now() - t0, m = this.ms; m.n++; m.mean += (ms - m.mean) / Math.min(m.n, 600); if (ms > m.max) m.max = ms;
  }

  _draw() {
    if (!this.draw.size) return;
    const cam = this.ctx.camera.position, dir = this.ctx.camera.getWorldDirection(_c);
    for (const d of this.draw.values()) d.begin();
    const put = (a, still) => {
      const d = this.draw.get(a.species); if (!d?.ready) return;
      const dx = a.x - cam.x, dy = a.y - cam.y, dz = a.z - cam.z, r = Math.hypot(dx, dy, dz);
      if (!still && (r > a.sp.drawM || (r > 12 && (dx * dir.x + dy * dir.y + dz * dir.z) / r < 0.15))) return;
      if (!d.add(a, still && !a.lod ? 0 : r) || r > 22) return;
      // the dark at its feet: a crab's along its own lean (it sits on the pool's rock); any other's along the ground, if it stands on it
      if (a.sp.moves === 'ambient') { d.ground(a, r, null); return; }
      const T = this.ctx.terrain, h = T.getHeight(a.x, a.z);
      if (a.y - h < 0.12) d.ground(a, r, _n.set(h - T.getHeight(a.x + 0.2, a.z), 0.2, h - T.getHeight(a.x, a.z + 0.2)).normalize());
    };
    for (const a of this.mover.list) put(a, false);
    for (const a of this.staged) put(a, true);
    for (const d of this.draw.values()) d.end();
  }

  /** Still animals for a frame. Resolves when every species in it can be drawn. */
  async stage(list) {
    for (const s of list) await this.ensure(s.species);
    for (const s of list) {
      const sp = this._sp(s.species), at = sp.moves === 'ambient' ? this._crabAt(s) : null, y = s.y ?? (at ? at.y : this.ctx.terrain.getHeight(s.x, s.z));
      this.staged.push({ species: s.species, sp, x: s.x, y, z: s.z, heading: s.heading || 0, pitch: s.pitch ?? at?.pitch ?? 0, roll: s.roll ?? at?.roll ?? 0, clip: s.clip || 'idle', ct: s.t ?? 0.3, prev: s.prev ? s.prev.clip : null, pt: s.prev?.t || 0, blend: s.prev?.blend ?? 1, lod: !!s.lod });
    }
    this._draw();
    return this.staged;
  }

  clearStage() { this.staged.length = 0; this._draw(); }

  report() {
    const sp = {};
    for (const [id, d] of this.draw) sp[id] = { tris: d.tris, drawn: [...d.n], residentMb: +(d.residentBytes / 1048576).toFixed(3) };
    return { life: this.life?.report?.() ?? null, regions: [...this.regions], standing: this.up.size, species: sp, residentMb: +[...this.draw.values()].reduce((n, d) => n + d.residentBytes / 1048576, 0).toFixed(3), msMean: +this.ms.mean.toFixed(4), msMax: +this.ms.max.toFixed(3), mover: { ...this.mover.stats } };
  }
}

export function installFauna(ctx) { ctx.fauna = new Fauna(ctx); return ctx.fauna; }
