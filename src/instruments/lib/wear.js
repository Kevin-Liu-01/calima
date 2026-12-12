import * as THREE from 'three';
import { weatherTexture, weatherHull, DUST } from '../kinds/kiln/weathering.js';
import { installHull } from './hull.js';

/**
 * THE WORN HULL FOR THE M2 KINDS (M4 build-out 2, the creative director's change 5: "squat beige drums"; the binding
 * line-up's worn white enamel over dark gunmetal). The M3 kinds' wear (kinds/kiln/weathering.js: the enamel chipped to
 * the iron where the generator's edge field says a plate's seam is, faded and yellowed in patches; the brass tarnished;
 * the gunmetal rust-bloomed; the place's dust on what faces up) laid on the Tiller, the Plumb, the Peg, the Sickle, the
 * Gauge and the Screed. `clean` takes that share of the wear back off the enamel between the chips (a white hull, not a
 * salmon one, under the golden grade); `lift` (m) raises its foot grime off the body onto the legs.
 *
 * One material clone per hull mesh per machine (its uniforms: the body-frame matrix), one program for every kind that
 * asks the same options. Applied at once when the shared texture is made (`wearEntry` starts it as the model lands),
 * else as soon as it is.
 *
 *   wearEntry(entry, opts)            start the shared texture and note the kind's options on its entry (onEntry)
 *   wearHull(machine, opts)           { dust: 'sand' | 'ash', clean, lift, chip }
 *   warmWear(machines, entry)         the worn hull's programs linked before play (registry.js, as the model lands)
 *
 * (M4 build-out 2 fix round; the blind judge on F38: "a corroded old boiler, not precision survey equipment ... the
 * enamel should read about 85 % clean white at 5 m") clean 0.5 -> 0.8; `chip` 0.5: half the chips' cover, held to the
 * plates' very edges, rimmed in dark gunmetal, never rust (kiln/weathering.js weatherHull `chip`).
 */
export const WEAR_DEFAULT = Object.freeze({ dust: 'sand', clean: 0.8, lift: 0.35, chip: 0.5 });

export function wearEntry(entry = null, opts = {}) {
  weatherTexture();
  if (entry) entry.wearOpts = { ...WEAR_DEFAULT, ...opts };
}

/**
 * (M4 build-out 2 check fix; A-late-programs at fbf42629) THE WORN HULL'S PROGRAMS ARE LINKED WHEN THE MODEL LANDS,
 * not when the first one is seen. The worn hull is its own shader (weatherHull's key: `cal-m3-weather-v1|<hull>|clean|
 * chip`), and a kind first spawned in play built it on its first frame: the Screed outside Ninewalls' outer wall in the
 * first hour's leg 2 (`r5-screed-hull`, first use 13.1 ms). As kiln/live-kind.js warmKind does for the M3 kinds: for each
 * of the entry's hull materials one mesh, made the way a live one is made (installHull, then weatherHull with the kind's
 * own options, registered with the world) but never shown, becomes a warm extra; the boot's warm-ups build and draw
 * it under the loading sheet, and one that lands in play is built off the frame. A hull material that is not the one
 * installHull patches (a second hull or a tool) is warmed both ways. Needs `wearEntry(entry, opts)` in onEntry.
 */
export function warmWear(machines, entry) {
  const ctx = machines?.ctx, E = ctx?.engine, root = entry?.root || entry?.scene;
  if (!entry?.wearOpts || entry.wearWarmed || !E?.addWarmExtra || !root || typeof window === 'undefined') return null;
  entry.wearWarmed = true;
  const w = entry.wearOpts;
  const o = { dust: DUST[w.dust] || DUST.ash, clean: w.clean, lift: w.lift, chip: w.chip };
  return weatherTexture().then(() => {
    const srcs = [], seen = new Set();
    root.traverse((q) => {
      const m = q.isMesh && !Array.isArray(q.material) ? q.material : null;
      if (!m?.userData?.instrumentHull || q.userData?.casterProxy || /-lod1$/.test(q.name || '') || seen.has(m)) return;
      seen.add(m);
      srcs.push(q);
    });
    const g = new THREE.Group();
    const out = [];
    try {
      for (const src of srcs) {
        for (const patched of srcs.length > 1 ? [true, false] : [true]) {
          const keep = src.material.userData;
          src.material.userData = { instrumentHull: true };
          const mat = src.material.clone();
          src.material.userData = keep;
          const hull = new THREE.Mesh(src.geometry, mat);
          hull.name = 'warm-worn-hull';
          const part = new THREE.Group();
          part.add(hull);
          g.add(part);
          if (patched) installHull({ root: part, manager: machines, ctx });
          if (weatherHull(hull, part, o)) out.push(hull);
        }
      }
    } catch (e) { console.warn('[instruments] worn hull warm-up skipped:', e?.message ?? e); }
    for (const m of out) { ctx.environment?.registerMaterial?.(m.material); m.frustumCulled = false; m.castShadow = false; }
    for (const m of out) E.addWarmExtra(m);
    if (out.length && ctx.state === 'playing') return E.compileOffFrame?.(g);
    return out.length;
  }).catch((e) => { console.warn('[instruments] worn hull warm-up skipped:', e?.message ?? e); return 0; });
}

export function wearHull(machine, opts = {}) {
  const w = { ...WEAR_DEFAULT, ...opts };
  const o = { dust: DUST[w.dust] || DUST.ash, clean: w.clean, lift: w.lift, chip: w.chip };
  const root = machine.root;
  if (!root) return;
  const apply = () => {
    if (machine._disposed || machine._worn) return true;
    const list = [];
    root.traverse((q) => { if (q.isMesh && q.material?.userData?.instrumentHull && !q.userData?.casterProxy && !q.material.userData.weatherU) list.push(q); });
    if (!list.length) { registerNow(machine); return true; }
    if (!weatherHull(list[0], root, o)) return false;   // the shared texture is not made yet
    for (let i = 1; i < list.length; i++) weatherHull(list[i], root, o);
    machine._worn = true;
    registerNow(machine);
    return true;
  };
  if (!apply()) weatherTexture().then(apply);
}

/**
 * (M4 w25, R-M4-106) A KIND'S MATERIALS GET THE WORLD'S FOG AND SHADOW CASCADES THE MOMENT IT STANDS, as the warm hull's
 * did (warmWear above), not at the environment's next scene scan (every 2.5 s once the world is 45 s old). At f3c0e2f2
 * the Screed stood up outside Ninewalls in the first hour's leg 2 was drawn once before that scan: its worn hull built
 * `cal-m3-weather-v1|cal-instrument-hull-v2|clean|chip` WITHOUT the cascades (the warm one has them), linked in play,
 * first use 28.1 ms (1 run of 2). kiln/live-kind.js spawnLive does the same for the M3 kinds (the Davit at d4d43fc2).
 * Run only once the hull is worn: weatherHull clones the hull's material and calls its onBeforeCompile first, so a hull
 * registered before it would carry the cascades' patch twice. Idempotent (environment.registerMaterial keeps a set).
 */
function registerNow(machine) {
  const reg = machine?.ctx?.environment?.registerMaterial?.bind(machine.ctx.environment);
  if (!reg || !machine.root) return;
  machine.root.traverse((q) => { if (q.material) for (const m of [].concat(q.material)) if (m) reg(m); });
}
