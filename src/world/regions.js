/**
 * THE M4 REGIONS, STREAMED (Milestone 4 area I, engine: EN1 `A-region-hitch`, EN2 residency per place). The Cloudline
 * and the Flank are built when the regions seam says she is approaching them (src/core/regions.js: 60 m on foot, 150 m
 * in the air) and taken down when she departs, as the Malpais is (src/world/sites/malpais-region.js). Nothing here is in
 * the first load: src/main.js imports this file only when one of the two is `built: true` in src/core/regions.js, or
 * with the dev flag `?regions=m4` (and every piece below is imported only when its region is approached).
 *
 * WHAT IS BUILT (the areas' own builders, unchanged; this file only runs them in the seam's order):
 *   cloudline  the grey shapes of areas A and B with no grey forest (src/world/blockout/index.js), Mistfold's twelve
 *              huts, the town and the Fog Harp (src/world/settlements/mistfold-look.js) with the grey shapes they stand
 *              for folded away, and the laurel forest whole (src/world/cloudline/patch.js, extent 'forest')
 *   flank      the grey shapes of area D (the west wall's rock, the anchor discs, the Muster) and the Flank's look over
 *              them (src/world/flank/region.js)
 *
 * THE ORDER (the seam's, as the Malpais and the RegionLoader run it):
 *   1. BUILD     the builders run with a context whose `scene` is a group NOT in the world and whose `game.systems` is a
 *                list of the region's own (the forest's per-frame update waits for step 5). The context offers
 *                `slice()`: a builder that awaits it between pieces gives the frame back once SLICE_MS of work has run
 *                (THE SEAM FOR THE AREAS: every builder that can be long should call `await ctx.slice?.()` in its loops)
 *   2. REGISTER  every material under the group with the environment (fog and the cascades change the program)
 *   3. COMPILE   engine.compileOffFrame on the group: the links are issued, waited for on later frames, then used
 *   4. UPLOAD    every texture under the group to the GPU, one a frame
 *   5. ADD       the group into the scene and the region's systems into the game's
 * A depart in the middle cancels the build at its next await and takes down what was built. A depart once added takes
 * the systems out, disposes every piece (each builder's own `dispose`, last built first) and removes the group.
 *
 *   const S = installRegionStreams(ctx, { force })   -> { cloudline: RegionStream, flank: RegionStream }  (ctx.regionStreams)
 *   S.cloudline.ensure() -> Promise<boolean>     build now (a staging, a gate, the F99 glide)
 *   S.cloudline.release()                        take it down
 *   S.cloudline.state                            'cold' | 'building' | 'ready' | 'failed'
 *   S.cloudline.stats                            { builds, releases, ms: { build, register, compile, upload, add }, totalMs,
 *                                                  worstBlockMs, blocks: [{ at, ms }], programs, textures, residentBytes,
 *                                                  draws, triangles, error, marks: [{ step, t }] }
 *
 * worstBlockMs is the longest stretch the build held the main thread without giving a frame back (between two of its
 * own awaits). It is the build's share of the worst frame EN1 can see; the page row reads the frames themselves.
 */
import * as THREE from 'three';
import { regionById } from '../core/regions.js';

/** The regions this file streams. */
export const STREAMED = Object.freeze(['cloudline', 'flank']);
/** The per-frame budget of build work before `slice()` gives the frame back (ms; the Malpais' SLICE_MS). */
export const SLICE_MS = 5;

const now = () => performance.now();
/** The next frame (or 50 ms when no frame comes: a hidden page, a stopped loop, Node). */
export const nextFrame = () => new Promise((res) => {
  let done = false;
  const go = () => { if (!done) { done = true; res(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
  setTimeout(go, typeof requestAnimationFrame === 'function' ? 50 : 0);
});

/**
 * The textures a build makes. A builder's shader textures live in its programs' uniforms (closures), out of reach of a
 * walk over the materials, and would go up on their first draw. While a build's own work runs, every texture set
 * `needsUpdate = true` is noted (three's Texture.needsUpdate setter, wrapped once; one note set at a time), so step 4
 * uploads them and EN2 counts them.
 */
let _noting = null, _wrapped = false;
function watchTextures() {
  if (_wrapped) return;
  _wrapped = true;
  const P = THREE.Texture.prototype, d = Object.getOwnPropertyDescriptor(P, 'needsUpdate');
  if (!d?.set) return;
  Object.defineProperty(P, 'needsUpdate', { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { d.set.call(this, v); if (v === true && _noting) _noting.add(this); } });
}

class CancelBuild extends Error { constructor() { super('cancelled'); this.cancelled = true; } }

/**
 * Each region's recipe: `async (h) => out`. `h` is the build's context (the game's, with `scene` the region's held group,
 * `game.systems` the region's own list, `slice(tag)` and `keep(piece)`: a piece kept is disposed, last first, on release).
 */
export const RECIPES = Object.freeze({
  async cloudline(h) {
    // the forest's pure part (the laurel, the leaf atlas, both impostor bakes) starts in its worker now, under the
    // blockout's and Mistfold's builds (src/world/impostors/prebake.js); buildLaurelPatch takes it when it gets there
    const F = await import('./cloudline/patch.js');
    F.LAUREL_PREBAKE && (await import('./impostors/prebake.js')).prefetchLaurel(F.LAUREL_PREBAKE);
    await h.slice('import-forest');
    const { buildBlockout } = await import('./blockout/index.js');
    await h.slice('import');
    // the grey forest is not built: the laurel forest below stands at every tree of the forest data
    const B = h.keep(await buildBlockout(h, { areas: ['A', 'B'], forest: false }));
    await h.slice('blockout');
    const M = await import('./settlements/mistfold-look.js');
    const L = h.keep(await M.buildMistfoldLook(h, { huts: 'all', town: true, harp: true }));
    await h.slice('mistfold');
    const g = M.hideGreyUnder(B, { huts: L.huts.map((x) => x.id), harp: true, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
    h.keep({ dispose: g.undo });
    await h.slice('fold');
    const P = h.keep(await F.buildLaurelPatch(h, { blockout: B }));
    await h.slice('forest');
    return { blockout: B, mistfold: L, forest: P };
  },
  async flank(h) {
    const { buildBlockout } = await import('./blockout/index.js');
    await h.slice('import');
    const B = h.keep(await buildBlockout(h, { areas: ['D'], forest: false }));
    await h.slice('blockout');
    const { buildFlankLook } = await import('./flank/region.js');
    const L = h.keep(await buildFlankLook(h, { blockout: B }));
    await h.slice('look');
    // (M4 build-out 4, area E's smallest change here) the Dredge on its round: its model and kind made ready in the build
    const { dredgeSystem } = await import('../instruments/kinds/dredge/flank.js');
    const D = h.keep(dredgeSystem(h.machines?.ctx ?? h));
    await D.ready; h.game.systems.push(D);
    await h.slice('dredge');
    return { blockout: B, look: L, dredge: D };
  },
});

/** Bytes a texture holds on the GPU (compressed mips as given; else 4 bytes a texel, a third more for mips). */
export function textureBytes(t) {
  if (!t) return 0;
  const layers = t.image?.depth ?? 1;
  if (t.isCompressedTexture || t.isCompressedArrayTexture) {
    const mips = t.mipmaps || [];
    return mips.reduce((s, m) => s + (m?.data?.byteLength ?? 0), 0) * (t.isCompressedArrayTexture ? 1 : 1);
  }
  const w = t.image?.width ?? 0, hgt = t.image?.height ?? 0;
  const mip = t.generateMipmaps || (t.mipmaps && t.mipmaps.length > 1) ? 4 / 3 : 1;
  return Math.round(w * hgt * layers * 4 * mip);
}

/** Every material, geometry and texture under `root` (each once, with `extra` textures) and their bytes. */
export function residentOf(root, extra = null) {
  const geos = new Set(), mats = new Set(), texs = new Set(extra || []);
  let draws = 0, triangles = 0;
  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    if (ms.length && (o.isMesh || o.isLine || o.isPoints)) {
      draws += ms.length;
      const g = o.geometry, n = g?.index ? g.index.count : g?.attributes?.position?.count ?? 0;
      triangles += (o.isMesh ? n / 3 : 0) * (o.isInstancedMesh ? o.count : 1);
    }
    for (const m of ms) {
      mats.add(m);
      for (const k in m) if (m[k]?.isTexture) texs.add(m[k]);
      const u = m.uniforms;
      if (u) for (const k in u) { const v = u[k]?.value; if (v?.isTexture) texs.add(v); else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) texs.add(x); }
    }
  });
  const arrays = new Set();
  let geometryBytes = 0;
  for (const g of geos) {
    const add = (a) => { const arr = a?.array; if (arr && !arrays.has(arr)) { arrays.add(arr); geometryBytes += arr.byteLength; } };
    for (const k in g.attributes) add(g.attributes[k].data ?? g.attributes[k]);
    if (g.index) add(g.index);
  }
  let textureBytesSum = 0;
  for (const t of texs) textureBytesSum += textureBytes(t);
  return { geometries: geos.size, materials: mats.size, textures: texs.size, geometryBytes, textureBytes: textureBytesSum, residentBytes: geometryBytes + textureBytesSum, draws, triangles: Math.round(triangles), list: [...texs] };
}

export class RegionStream {
  /**
   * @param {object} ctx   the game's context (scene, engine, environment, game, camera, terrain, assets)
   * @param {string} id    'cloudline' | 'flank'
   * @param {{ recipe?: Function, sliceMs?: number, frame?: () => Promise<void> }} [opts]
   */
  constructor(ctx, id, { recipe = RECIPES[id], sliceMs = SLICE_MS, frame = nextFrame } = {}) {
    if (typeof recipe !== 'function') throw new Error(`regions: no recipe for '${id}'`);
    this.ctx = ctx; this.id = id; this.recipe = recipe; this.sliceMs = sliceMs; this.frame = frame;
    this.state = 'cold';
    this.out = null;
    this._gen = 0;
    this._promise = null;
    this._held = null;
    this.stats = { builds: 0, releases: 0, cancels: 0, ms: {}, totalMs: 0, worstBlockMs: 0, worstBlockAt: null, blocks: [], programs: 0, textures: 0, residentBytes: 0, geometryBytes: 0, textureBytes: 0, draws: 0, triangles: 0, error: null, marks: [] };
  }

  get ready() { return this.state === 'ready'; }

  /** Build now if cold or failed; resolves true once it is in the scene (false if cancelled or failed). */
  ensure() {
    if (this.state === 'cold' || this.state === 'failed') {
      const gen = ++this._gen;
      this.state = 'building';
      this._promise = this._build(gen).catch((err) => {
        if (err?.cancelled) return false;
        if (gen === this._gen) { this.state = 'failed'; this.stats.error = String(err?.stack || err?.message || err).slice(0, 400); }
        console.warn(`[CAL] the region '${this.id}' did not build:`, err?.message || err);
        return false;
      });
    }
    return this._promise || Promise.resolve(this.state === 'ready');
  }

  /** Take it down (a build under way is cancelled at its next await and takes itself down). */
  release() {
    if (this.state === 'cold') return;
    this._gen++;
    if (this.state === 'building') { this.stats.cancels++; this.state = 'cold'; this._promise = null; return; }
    this._takeDown(this._held);
    this._held = null; this.out = null; this._promise = null;
    this.state = 'cold';
    this.stats.releases++;
    this._mark('released');
  }

  _mark(step) { const M = this.stats.marks; M.push({ step, t: Math.round(now()) }); if (M.length > 64) M.shift(); }

  _takeDown(held) {
    if (!held) return;
    const sys = this.ctx.game?.systems;
    if (sys) for (const s of held.systems) { const i = sys.indexOf(s); if (i >= 0) sys.splice(i, 1); }
    for (let i = held.kept.length - 1; i >= 0; i--) { try { held.kept[i]?.dispose?.(); } catch (e) { console.warn(`[CAL] region '${this.id}': a piece did not dispose:`, e?.message || e); } }
    held.kept.length = 0;
    held.group.removeFromParent();
    held.group.clear();
  }

  async _build(gen) {
    const C = this.ctx, ST = this.stats, t0 = now();
    const live = () => gen === this._gen;
    const group = new THREE.Group(); group.name = `region:${this.id}`;
    const held = { group, systems: [], kept: [], textures: new Set() };
    watchTextures();
    _noting = held.textures;
    let blockT = now(), blockTag = 'start';
    const endBlock = (tag) => {
      const ms = now() - blockT;
      if (ms > ST.worstBlockMs) { ST.worstBlockMs = Math.round(ms * 10) / 10; ST.worstBlockAt = tag; }
      if (ms > 16) { ST.blocks.push({ at: tag, ms: Math.round(ms * 10) / 10 }); if (ST.blocks.length > 40) ST.blocks.shift(); }
    };
    const yieldFrame = async (tag) => {
      endBlock(tag);
      if (_noting === held.textures) _noting = null;
      await this.frame();
      _noting = held.textures;
      blockT = now(); blockTag = tag;
      if (!live()) throw new CancelBuild();
    };
    // the build's context: the game's, with the region's own scene group and systems list (see the header)
    const h = Object.create(C);
    h.scene = group;
    h.game = Object.create(C.game || null);
    h.game.systems = held.systems;
    h.slice = async (tag = 'slice') => { if (now() - blockT >= this.sliceMs) await yieldFrame(tag); else if (!live()) throw new CancelBuild(); };
    h.keep = (piece) => { if (piece) held.kept.push(piece); return piece; };
    const step = (k, ms) => { ST.ms[k] = Math.round((ST.ms[k] || 0) + ms); this._mark(k); };
    ST.ms = {}; ST.blocks = []; ST.worstBlockMs = 0; ST.worstBlockAt = null; ST.error = null;
    this._mark('approach');
    try {
      // 1. BUILD
      let tb = now();
      this.out = await this.recipe(h);
      endBlock(blockTag); step('build', now() - tb);
      await yieldFrame('build');
      // 2. REGISTER
      tb = now();
      const env = C.environment;
      if (env?.registerMaterial) group.traverse((o) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) env.registerMaterial(m); });
      endBlock('register'); step('register', now() - tb);
      await yieldFrame('register');
      // 3. COMPILE (off the frame; the links waited for on later frames)
      tb = now();
      if (C.engine?.compileOffFrame) {
        const r = await C.engine.compileOffFrame(group, { timeoutMs: 20000 });
        ST.programs = r?.programs ?? 0;
      }
      blockT = now();
      step('compile', now() - tb);
      if (!live()) throw new CancelBuild();
      // 4. UPLOAD (one texture a frame)
      tb = now();
      if (_noting === held.textures) _noting = null;
      const R = residentOf(group, held.textures);
      ST.textures = R.textures;
      const r = C.engine?.renderer;
      if (r?.initTexture) for (const t of R.list) { if (!live()) throw new CancelBuild(); const tu = now(); try { r.initTexture(t); } catch { /* */ } blockT = tu; await yieldFrame('upload'); }
      step('upload', now() - tb);
      // 5. ADD
      tb = now();
      if (!live()) throw new CancelBuild();
      (C.scene)?.add(group);
      const sys = C.game?.systems;
      if (sys) for (const s of held.systems) sys.push(s);
      this._held = held;
      Object.assign(ST, { residentBytes: R.residentBytes, geometryBytes: R.geometryBytes, textureBytes: R.textureBytes, draws: R.draws, triangles: R.triangles });
      endBlock('add'); step('add', now() - tb);
      if (_noting === held.textures) _noting = null;
      ST.totalMs = Math.round(now() - t0);
      ST.builds++;
      this.state = 'ready';
      this._mark('ready');
      try { C.events?.emit?.('region-streamed', { region: this.id, ms: ST.totalMs, worstBlockMs: ST.worstBlockMs }); } catch { /* */ }
      return true;
    } catch (err) {
      if (_noting === held.textures) _noting = null;
      this._takeDown(held);
      if (!err?.cancelled && live()) this.out = null;
      if (err?.cancelled) this._mark('cancelled');
      throw err;
    }
  }
}

/**
 * The streams on the seam: each streamed region that is `built: true` (or every one with `force`) is built on its
 * `region-approach` and taken down on its `region-depart`. Returns the streams (also `ctx.regionStreams`).
 */
export function installRegionStreams(ctx, { force = false, ids = STREAMED } = {}) {
  if (ctx.regionStreams) return ctx.regionStreams;
  const S = {};
  for (const id of ids) if (force || regionById(id)?.built) S[id] = new RegionStream(ctx, id);
  const ev = ctx.events;
  if (ev?.on) {
    ev.on('region-approach', (e) => S[e?.region]?.ensure());
    ev.on('region-depart', (e) => S[e?.region]?.release());
  }
  // a region she already stands near when this installs (a save in the Cloudline) is built now
  const near = ctx.engine?.regionStatus?.()?.resident ?? [];
  for (const id of near) S[id]?.ensure();
  ctx.regionStreams = S;
  console.info(`[CAL] region streams: ${Object.keys(S).join(', ') || 'none'}${force ? ' (forced: ?regions=m4)' : ''}`);
  return S;
}
