/**
 * THE DROWNED FLANK'S LOOK (Milestone 4 wave 2 "look", area D; M4-BRIEFS §7: DF1, DF3, DF7, DF11). Not part of the game
 * for players yet: the Flank stays `built: false` in src/core/regions.js. This is built by the F82 and F83 frames
 * (tools/frames/stagings/m4-blockout.mjs) over the grey blockout, and is the piece the region's approach will build
 * once the Flank is built (its files are the deferred set FLANK_FILES: nothing of it is in the first load).
 *
 *   const L = await buildFlankLook(ctx, { blockout })  ->  { group, strata, anchors, bench, stats, dispose() }
 *
 *   strata    the wall's six bands and its fallen rock, dressed in the four scanned rocks (./strata.js)
 *   anchors   the twelve bronze anchor heads and their cables (./anchors.js); the grey discs and the grey cables of the
 *             Flank are folded away (the grey Harp's cables, in the same grey mesh, stay)
 *   bench     the bench's own ground in front of the wall (./ground.js)
 *   sabinas   the wind-bent junipers on the bench (./sabinas.js)
 *   boulders  loose fallen rock on the bench (./boulders.js)
 *   litter    small stones and scree fans, bedrock outcrops and low scrub on the bench (./litter.js)
 *   slope     the slope over the wall's top in broken ash and cinder (./ground.js SLOPE)
 *   ledges    the beds cropping out again above the wall as broken steps across the slope (./ledges.js). OFF by
 *             default since the M4 build-out 2 fix round (the blind judge's fix 2: from F82 and F82-beauty the three
 *             stretches read as "rectangular strata patches ... stickers" on the slope; the wall's own relief carries
 *             the depth now). `ledges: true` still builds them.
 *   paths     the Flank's trails as trodden paths on the ground (./paths.js); the grey decks of those trails are folded
 *             away (the Cloudline's, in the same grey mesh, stay)
 *   boilers   the Boilers' headland, its sea caves, the swell and its spray (./boilers.js); the grey cave boxes and the
 *             round stand-in rocks round them are folded away (B10's grey post and every other grey stone stay)
 *   muster    the Muster's banded survey tripods, pegs and cords (./muster.js) over the grey ones (hidden)
 *
 * stats.residentBytes: every geometry array this look keeps (once each) and the four textures as the GPU holds them
 * (DF11: <= 18 MB resident).
 */
import * as THREE from 'three';
import { STRATA_SCANS, GROUND_SCANS } from './materials.js';
import { dressStrata, geometryBytes } from './strata.js';
import { buildAnchors } from './anchors.js';
import { buildBenchGround } from './ground.js';
import { buildSabinas } from './sabinas.js';
import { buildBoulders } from './boulders.js';
import { buildLitter } from './litter.js';
import { buildLedges } from './ledges.js';
import { buildPaths } from './paths.js';
import { buildBoilers } from './boilers.js';
import { buildMuster } from './muster.js';

/** GPU bytes of a KTX2 texture as transcoded (about 1 byte a texel for the block formats; the mips add a third). */
function texBytes(size, layers, bpp = 1) { return Math.round(size * size * layers * bpp * 4 / 3); }

async function loadFlankTextures() {
  const own = [];
  const flat = (rgba, layers) => {
    const d = new Uint8Array(4 * layers);
    for (let i = 0; i < d.length; i++) d[i] = rgba[i % 4];
    const t = new THREE.DataArrayTexture(d, 1, 1, layers); t.needsUpdate = true; own.push(t); return t;
  };
  let loadKTX2 = null;
  try { ({ loadKTX2 } = await import('../../core/ktx2.js')); } catch { /* Node: no loader */ }
  const get = async (file, layers) => {
    try { if (!loadKTX2) throw new Error('no KTX2 loader'); const t = await loadKTX2(`/${file}`, { colorSpace: 'none', wrap: 'repeat', anisotropy: 8 }); own.push(t); return [t, true]; }
    catch { return [flat([110, 105, 100, 128], layers), false]; }
  };
  const S = STRATA_SCANS, G = GROUND_SCANS;
  const [[strataA, a], [strataN, b], [groundA, c], [groundN, d]] = await Promise.all([
    get(S.files.a, S.ids.length), get(S.files.n, S.ids.length), get(G.files.a, G.ids.length), get(G.files.n, G.ids.length)]);
  return { strataA, strataN, groundA, groundN, scanned: a && b && c && d, own,
    gpuBytes: texBytes(S.size, S.ids.length) + texBytes(S.nSize, S.ids.length) + texBytes(G.size, G.ids.length) + texBytes(G.nSize, G.ids.length) };
}

/**
 * Fold away triangles of a merged grey mesh whose centre passes `pick` (each becomes a point: drawn as nothing).
 * @returns {() => void} undo
 */
function foldTriangles(mesh, pick) {
  if (!mesh) return () => {};
  const p = mesh.geometry.attributes.position, a = p.array, keep = a.slice();
  for (let t = 0; t + 2 < p.count; t += 3) {
    const cx = (a[t * 3] + a[t * 3 + 3] + a[t * 3 + 6]) / 3, cy = (a[t * 3 + 1] + a[t * 3 + 4] + a[t * 3 + 7]) / 3, cz = (a[t * 3 + 2] + a[t * 3 + 5] + a[t * 3 + 8]) / 3;
    if (!pick(cx, cy, cz)) continue;
    for (let v = 1; v < 3; v++) for (let c = 0; c < 3; c++) a[(t + v) * 3 + c] = a[t * 3 + c];
  }
  p.needsUpdate = true;
  return () => { a.set(keep); p.needsUpdate = true; };
}

/**
 * @param {object} ctx  the game's context (scene, terrain, environment, engine)
 * @param {{ blockout?: object | null, strata?: boolean, anchors?: boolean, bench?: boolean }} [opts]
 *   blockout: the built grey blockout with area D (built here, area D only, if not given)
 */
export async function buildFlankLook(ctx, { blockout = null, strata = true, anchors = true, bench = true, sabinas = true, boulders = true, litter = true, slope = true, ledges = false, paths = true, boilers = true, muster = true } = {}) {
  const t0 = performance.now();
  let B = blockout, ownB = false;
  if (!B) { B = await (await import('../blockout/index.js')).buildBlockout(ctx, { areas: ['D'], forest: false }); ownB = true; }
  const tex = await loadFlankTextures();
  const group = new THREE.Group(); group.name = 'flank-look';
  const undo = [];
  const out = { group, strata: null, anchors: null, bench: null, sabinas: null, boulders: null, litter: null, slope: null, ledges: null, paths: null, boilers: null, muster: null };
  // (the regions seam, src/world/regions.js: a builder that can be long gives the frame back between its pieces; no-op
  // where the context has no slice, as in a staging or Node)
  // A build cancelled at a slice (she departs) takes down what it built so far, then passes the cancel on.
  const takeDown = () => {
    while (undo.length) undo.pop()();
    for (const k of ['anchors', 'bench', 'sabinas', 'boulders', 'litter', 'slope', 'ledges', 'paths', 'boilers', 'muster']) out[k]?.dispose?.();
    group.removeFromParent();
    for (const t of tex.own) t.dispose();
    if (ownB) B.dispose();
  };
  const slice = async (tag) => {
    if (typeof ctx.slice !== 'function') return;
    try { await ctx.slice(`flank-${tag}`); } catch (e) { takeDown(); throw e; }
  };
  if (strata) { out.strata = dressStrata(B, tex); undo.push(() => out.strata.undo()); await slice('strata'); }
  if (anchors) {
    out.anchors = buildAnchors(ctx);
    group.add(out.anchors.group);
    const disc = B.group.getObjectByName('blockout-anchor');
    if (disc) { const v = disc.visible; disc.visible = false; undo.push(() => { disc.visible = v; }); }
    // the grey cable mesh holds the Harp's cables too (x > 100): only the Flank's are folded
    undo.push(foldTriangles(B.group.getObjectByName('blockout-cable'), (x) => x < -100));
  }
  await slice('anchors');
  if (bench) { out.bench = buildBenchGround(ctx, tex); group.add(out.bench.mesh); }
  await slice('bench');
  if (sabinas) { out.sabinas = buildSabinas(ctx); group.add(out.sabinas.group); }
  await slice('sabinas');
  if (boulders) { out.boulders = buildBoulders(ctx, tex); group.add(out.boulders.mesh); }
  await slice('boulders');
  if (litter) { out.litter = buildLitter(ctx, tex); group.add(out.litter.group); }
  await slice('litter');
  if (slope) { out.slope = buildBenchGround(ctx, tex, { slope: true }); group.add(out.slope.mesh); }
  await slice('slope');
  if (ledges) { out.ledges = buildLedges(ctx, tex); group.add(out.ledges.group); }
  await slice('ledges');
  if (paths) {
    out.paths = buildPaths(ctx, tex); group.add(out.paths.mesh);
    // the grey trail mesh holds the Cloudline's decks too (x > 0): only the Flank's are folded
    undo.push(foldTriangles(B.group.getObjectByName('blockout-trail'), (x) => x < -100));
  }
  await slice('paths');
  if (boilers) {
    out.boilers = buildBoilers(ctx, tex);
    group.add(out.boilers.group);
    // the grey stand-ins at the Boilers: the cave boxes and the round rocks round each mouth (all west of x -425)
    const atBoilers = (x, y, z) => x < -425 && z > 30 && z < 115;
    undo.push(foldTriangles(B.group.getObjectByName('blockout-cave'), atBoilers));
    undo.push(foldTriangles(B.group.getObjectByName('blockout-stone'), atBoilers));
  }
  await slice('boilers');
  if (muster) {
    out.muster = buildMuster(ctx);
    group.add(out.muster.group);
    for (const n of ['blockout-tripod', 'blockout-peg', 'blockout-cord']) {
      const o = B.group.getObjectByName(n);
      if (o) { const v = o.visible; o.visible = false; undo.push(() => { o.visible = v; }); }
    }
  }
  const mats = [];
  group.traverse((o) => { if (o.material) mats.push(o.material); });
  for (const s of out.strata?.materials ?? []) mats.push(s);
  for (const m of mats) ctx.environment?.registerMaterial?.(m);
  ctx.scene?.add(group);
  let geoBytes = 0;
  for (const m of out.strata?.meshes ?? []) geoBytes += geometryBytes(m.geometry);
  if (out.anchors) geoBytes += out.anchors.stats.bytes;
  if (out.bench) geoBytes += out.bench.stats.bytes;
  if (out.sabinas) geoBytes += out.sabinas.stats.bytes;
  if (out.boulders) geoBytes += out.boulders.stats.bytes;
  if (out.litter) geoBytes += out.litter.stats.bytes;
  if (out.slope) geoBytes += out.slope.stats.bytes;
  if (out.ledges) geoBytes += out.ledges.stats.bytes;
  if (out.paths) geoBytes += out.paths.stats.bytes;
  if (out.boilers) geoBytes += out.boilers.stats.bytes;
  if (out.muster) geoBytes += out.muster.stats.bytes;
  const stats = {
    scanned: tex.scanned, buildMs: Math.round(performance.now() - t0),
    strata: out.strata?.stats ?? null, anchors: out.anchors?.stats ?? null, bench: out.bench?.stats ?? null, sabinas: out.sabinas?.stats ?? null, boulders: out.boulders?.stats ?? null, litter: out.litter?.stats ?? null, slope: out.slope?.stats ?? null,
    ledges: out.ledges?.stats ?? null, paths: out.paths?.stats ?? null, boilers: out.boilers?.stats ?? null, muster: out.muster?.stats ?? null,
    geometryBytes: geoBytes, textureBytes: tex.gpuBytes, residentBytes: geoBytes + tex.gpuBytes,
  };
  const L = {
    ...out, stats, blockout: B,
    dispose() {
      while (undo.length) undo.pop()();
      out.anchors?.dispose(); out.bench?.dispose(); out.sabinas?.dispose(); out.boulders?.dispose(); out.litter?.dispose(); out.slope?.dispose(); out.ledges?.dispose(); out.paths?.dispose(); out.boilers?.dispose(); out.muster?.dispose();
      group.removeFromParent();
      for (const t of tex.own) t.dispose();
      if (ownB) B.dispose();
      if (ctx.flankLook === L) ctx.flankLook = null;
    },
  };
  ctx.flankLook = L;
  return L;
}
