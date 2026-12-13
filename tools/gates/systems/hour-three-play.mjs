#!/usr/bin/env node
/**
 * A-hour-three's NODE PLAYS (Milestone 4 §3.6 and HR4; rule 22): each leg played with the game's own modules and no page,
 * 10 seeded plays, for hp (lowest >= 25 at every danger beat) and time (every beat inside its budget). A danger beat is
 * not driven on the page until its row here passes (hour-three.mjs reads `nodePlays` before each launch).
 *
 *   node tools/gates/systems/hour-three-play.mjs [--legs 7,8,9,10,11] [--plays 10] [--json <out, outside the repo>]
 *
 * Rule 21: a play imports the game's own modules (the seams of §3.2 and area F's quest plans), never a copy of their law.
 *
 * WAVE 1 DAY 0, THE STUB: nothing of hour three can be played yet. The seams are typed and empty and the quest plans do
 * not exist, so every beat fails "not built: <beat>" with the Node-readable pieces it is missing listed beside it, and
 * no hp is read (lowest hp: none). The exit code is 1 while anything fails.
 */
import { existsSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BEATS, LEGS, NODE_PLAYS, HP_FLOOR, PLACES, LEG_OPEN, beatsOfLeg, legCheck, payloadMatches } from './hour-three.mjs';
import { regionById, RegionMap, RegionTracker } from '../../../src/core/regions.js';
import { Nav } from '../../../src/core/nav.js';
import { heightAt } from '../../../src/world/island/recipe.js';
import { BANK, inBankEdge, mistfoldReached, LEG7_GREY_BEATS } from '../../../src/game/hour3/plan.js';
import { Environment } from '../../../src/world/environment.js';
import { REST_HOURS } from '../../../src/game/brazier/rules.js';
import { fixture } from './hour-three-fixtures.mjs';
import { FOREST } from '../../../src/world/cloudline/forest.js';
import { WINCHES } from '../../../src/world/sites/fogharp-layout.js';
import { LINES } from '../../../src/world/sites/muster-layout.js';
import { ANCHORS, ANCHOR_COUNT } from '../../../src/world/sites/pinned-layout.js';
import { BASKETS } from '../../../src/world/settlements/mistfold-baskets.js';
import { worldHands } from '../../../src/entities/anim/worldHands.js';
import { LOOPS } from '../../../src/instruments/kinds/dredge/cable.js';
import { playDredgeFight } from '../instruments/m4/dredge-fight.mjs';
import { FOGCATCHERS, TAVO_ANCHOR } from '../../../src/world/npc/people/fogcatchers.js';
import { BRAZIERS, MISTFOLD_BRAZIER, KINDLE_HOLD } from '../../../src/game/brazier/rules.js';
import { NETS } from '../../../src/world/blockout/places.js';
import { WINCH_IDS, WATER_AFTER_S, crankStep, pitchWord } from '../../../src/game/quest/harp-plan.js';
import { turn as turnWinch, winchNow, resetWinches, winchById } from '../../../src/world/sites/fogharp-layout.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const has = (rel) => existsSync(path.join(REPO, rel));
const GRIP = { pos: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: 1 }, along: { x: 1, y: 0, z: 0 } };

/**
 * What Node can read for each piece a beat needs, from the game's own modules. A piece with no Node reading is counted as
 * missing in Node ("no Node reading yet") until the area that builds it adds one here.
 * @type {Record<string, () => boolean>}
 */
export const NODE_NEEDS = Object.freeze({
  'quest:the-harp': () => has('src/game/quest/harp-plan.js'),
  'quest:the-muster': () => has('src/game/quest/muster-plan.js'),
  'region:cloudline': () => regionById('cloudline')?.built === true,
  'region:flank': () => regionById('flank')?.built === true,
  'canopy:forest': () => FOREST.trees.length > 0,
  'site:winches': () => WINCHES.length === 5,
  'site:baskets': () => BASKETS.length > 0,
  'site:muster': () => LINES.length > 0,
  'site:anchors': () => ANCHORS.length === ANCHOR_COUNT,
  'hands:world': () => worldHands(GRIP, GRIP) !== null,
  'kind:dredge': () => has('src/instruments/kinds/dredge/rules.js') && has('src/instruments/kinds/dredge/form.js'),
  'dredge:cable': () => LOOPS.length > 0 || has('src/instruments/kinds/dredge/rules.js'),
  'kind:sonde': () => has('src/instruments/kinds/sonde/rules.js'),
  'kind:sickle': () => has('src/instruments/kinds/sickle-rules.js'),
  'kind:screed': () => has('src/instruments/kinds/screed-rules.js'),
  'combat:persons': () => has('src/combat/persons.js'),
  // (area C, M4 wave 2) Elder Tavo: one of the Fogcatchers, his GLB shipped, his place (the archive hut's door) on the map
  'person:tavo': () => FOGCATCHERS.includes('tavo') && has('public/models/people/fogcatchers/tavo.glb') && Number.isFinite(TAVO_ANCHOR?.x),
});

/**
 * (M4, leg 7 on grey) What stands in for a piece on the grey blockout (?blockout=1). A beat that needs one of these is
 * played in Node, and its row lists the piece under `grey`.
 */
export const NODE_GREY = Object.freeze({
  // (M4, area F: "The Harp") the quest's own stand-ins on the grey blockout (src/game/hour3/harp.js): the netters' presence
  // for HR2, Nesra's prompt at the net frames, the winch's bar (harp-plan.js crankStep through the seam's turn()), and
  // Mistfold's Brazier object (the record is the game's, the object the grey's)
  'people:netters': () => has('src/game/hour3/harp.js'),
  'person:nesra': () => has('src/game/hour3/harp.js'),
  'bar:winch': () => has('src/game/quest/harp-plan.js') && has('src/game/hour3/harp.js'),
  'brazier:mistfold': () => BRAZIERS.some((b) => b.id === 'mistfold') && has('src/game/hour3/grey.js'),
  'region:cloudline': () => has('src/world/blockout/index.js') && regionById('cloudline') != null,
  'weather:fogbank': () => has('src/game/hour3/grey.js'),
  'site:mistfold': () => has('src/world/blockout/places.js') && has('src/game/hour3/grey.js'),
});

/** The hour-three game modules a play needs before any beat can be played in Node (area F's, M4-BRIEFS §9). */
export const PLAY_MODULES = Object.freeze(['src/game/hour3/plan.js']);

/**
 * One seeded play of one leg. Returns each beat's result; hp and time are null until a beat is played.
 * @param {number} leg
 * @param {number} seed
 */
export function playLeg(leg, seed) {
  const modules = PLAY_MODULES.filter((m) => !has(m));
  const grey7 = leg === 7 && !modules.length ? leg7Grey(seed) : null;
  // (M4, area F) "The Harp" on grey: leg 7's tail from where she reached Mistfold, leg 8 from the Mistfold Brazier
  const harp = (leg === 7 || leg === 8) && !modules.length ? harpGrey(leg, seed, grey7?.mistfold?.numbers?.reachedAt ?? null) : null;
  // (M4 build-out 4, area E's smallest change here) leg 10's Dredge beats: the fight played in Node on the game's brain
  // (tools/gates/instruments/m4/dredge-fight.mjs: her input's rules, her numbers read from the game's files)
  const dredge = leg === 10 && !modules.length ? dredgeBeats(seed) : null;
  const grey = grey7 || harp || dredge ? { ...(grey7 || {}), ...(harp || {}), ...(dredge || {}) } : null;
  return beatsOfLeg(leg).map((b) => {
    const greyIds = b.needs.filter((id) => !(NODE_NEEDS[id]?.() ?? false) && (NODE_GREY[id]?.() ?? false));
    const missing = b.needs.filter((id) => !(NODE_NEEDS[id]?.() ?? false) && !greyIds.includes(id));
    const base = { leg, beat: b.id, seed, missing, missingModules: modules, noNodeReading: missing.filter((id) => !NODE_NEEDS[id]), budgetS: b.budgetS, danger: b.danger ?? null, ...(greyIds.length ? { grey: greyIds } : {}) };
    if (modules.length || missing.length) return { ...base, ok: false, why: `not built: ${b.id}`, hp: null, tookS: null };
    const g = grey?.[b.id];
    if (!g) return { ...base, ok: false, why: `no Node driver: ${b.id} (rule 22)`, hp: null, tookS: null };
    const over = g.tookS != null && g.tookS > b.budgetS;
    return { ...base, ok: !g.why && !over, why: g.why ?? (over ? `over budget: ${g.tookS} s against ${b.budgetS} s` : null), hp: g.hp, tookS: g.tookS, numbers: g.numbers };
  });
}

/** Leg 10's Dredge beats from one seeded fight (rung 3): each beat's time from the last, her hp at it, the fight's numbers. */
function dredgeBeats(seed) {
  const r = playDredgeFight({ seed, rung: 3 });
  const n = { blows: r.numbers.blows, hitsOnHer: r.numbers.hitsTaken.length, dodged: r.numbers.dodged, arrows: r.numbers.arrows, arrowHits: r.numbers.arrowHits, lowestHp: r.lowestHp };
  const out = {};
  for (const id of ['dredge-seen', 'haul-taut', 'couplings', 'reel']) {
    const b = r.beats[id];
    out[id] = b ? { tookS: b.tookS, hp: b.hp, why: r.lowestHp < HP_FLOOR ? `lowest hp ${r.lowestHp}` : null, numbers: n } : { tookS: null, hp: r.hp, why: r.why ?? `not reached: ${id}`, numbers: n };
  }
  return out;
}

/* ------------------------------------------------------------------ leg 7 on grey, in Node */

/** Numbers the game keeps inside its own files (read from them at this commit, never copied here). */
function readGame() {
  const src = (rel) => readFileSync(path.join(REPO, rel), 'utf8');
  const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`cannot read ${what}`); return Number(m[1]); };
  const P = src('src/entities/player.js'), E = src('src/world/environment.js'), Mach = src('src/entities/machines/machine.js');
  const dawn = /\(h >= ([\d.]+) && h < ([\d.]+)\) \? 'dawn'/.exec(E), dusk = /\(h >= ([\d.]+) && h < ([\d.]+)\) \? 'dusk'/.exec(E);
  if (!dawn || !dusk) throw new Error('cannot read the dawn and dusk hours from src/world/environment.js');
  // each Instrument kind's sight (m): the largest `sightRange:` in its files; the machine default when it sets none
  const kindsDir = path.join(REPO, 'src/instruments/kinds');
  const sight = (kind) => {
    const files = [];
    const file = path.join(kindsDir, `${kind}.js`), dir = path.join(kindsDir, kind);
    if (existsSync(file)) files.push(file);
    if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith('.js')) files.push(path.join(dir, f));
    const vals = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/sightRange:\s*([\d.]+)/g)].map((m) => Number(m[1])));
    return vals.length ? Math.max(...vals) : num(Mach, /this\.sightRange = opts\.sightRange \?\? ([\d.]+)/, 'the machine default sight');
  };
  // the weather's cross-fade (Environment.update): a linear ramp over the fade's seconds, eased by smoothstep. Node runs
  // that law, so it refuses to play if the line has changed
  if (!/const k = this\._wK \* this\._wK \* \(3 - 2 \* this\._wK\);/.test(E)) throw new Error('cannot read the weather fade (src/world/environment.js update)');
  // (fix round after 4f43c9b1) her speed on a slope (Player._gradeScale): Node runs that law on the route, so it reads its
  // numbers from the file and refuses to play if a line has changed. Before this the Node time was a flat sprint (64 s)
  // and the page took 141.7 s.
  const flatMin = num(P, /const flat = Math\.max\(([\d.]+), n\.y\);/, 'the slope law\'s flat floor (Player._gradeScale)');
  const up = /if \(along < 0\) return flat \* THREE\.MathUtils\.clamp\(1 \+ along \* grade \* ([\d.]+), ([\d.]+), 1\);/.exec(P);
  const down = /return flat \* Math\.min\(([\d.]+), 1 \+ along \* grade \* ([\d.]+)\);/.exec(P);
  if (!up || !down) throw new Error('cannot read the slope law (src/entities/player.js _gradeScale)');
  return {
    pivotH: num(P, /const PIVOT_H = ([\d.]+)/, 'PIVOT_H (the camera pivot over her feet)'),
    camDist: num(P, /const CAM_DIST = ([\d.]+)/, 'CAM_DIST (the camera boom)'),
    sprintMS: num(P, /sprint:\s*([\d.]+)/, 'the sprint speed (src/entities/player.js SPEEDS)'),
    slideDeg: num(P, /const SLIDE_DEG = ([\d.]+)/, 'SLIDE_DEG'),
    daySeconds: num(E, /this\.dayLengthSeconds = ([\d.]+)/, 'dayLengthSeconds'),
    phases: { dawn: [Number(dawn[1]), Number(dawn[2])], dusk: [Number(dusk[1]), Number(dusk[2])] },
    sight,
    grade: { flatMin, upK: Number(up[1]), upMin: Number(up[2]), downMax: Number(down[1]), downK: Number(down[2]) },
  };
}

/**
 * Player._gradeScale, run on the island's ground: how much of her speed she keeps walking (dx, dz) at (x, z). The ground
 * normal is the terrain's, from heightAt over 1 m each way.
 */
function gradeScale(G, x, z, dx, dz, e = 1) {
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const L = Math.hypot(gx, 1, gz), ny = 1 / L, nx = -gx / L, nz = -gz / L;
  const flat = Math.max(G.grade.flatMin, ny), dl = Math.hypot(nx, nz), wl = Math.hypot(dx, dz);
  if (dl < 1e-4 || wl < 1e-4) return flat;
  const along = (dx * nx / dl + dz * nz / dl) / wl, grade = Math.sin(Math.acos(Math.min(1, ny)));
  if (along < 0) return flat * Math.min(1, Math.max(G.grade.upMin, 1 + along * grade * G.grade.upK));
  return flat * Math.min(G.grade.downMax, 1 + along * grade * G.grade.downK);
}

let _nav = null, _map = null;
function navAndMap() {
  if (!_nav) {
    _nav = new Nav({ terrain: { getHeight: heightAt } }, { colliders: [], forEachTriangle: () => -1 });
    _nav.buildNow();
    _map = new RegionMap().build();
  }
  return { nav: _nav, map: _map };
}
const V3 = (x, z) => ({ x, y: 0, z, clone() { return V3(this.x, this.z); }, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
function navPath(nav, a, b) {
  const p = nav.path(V3(a.x, a.z), V3(b.x, b.z), []);
  return p && p.length ? [{ x: a.x, z: a.z }, ...p.map((q) => ({ x: q.x, z: q.z }))] : null;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const slopeDegAt = (x, z, e = 1.5) => (Math.atan(Math.hypot((heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e))) * 180) / Math.PI;

/**
 * The sky, in Node, run by the game's own code: `Environment.prototype` methods called on a small stand-in object (no
 * renderer, no scene). setWeather fills the weather table's targets, clockRate is the game clock (the golden clock by
 * default), and _applyFrame works out Instrument sight (perceptionScale) from the weather weights and the camera height.
 * Only the per-frame fade step is run here, by the line readGame checks. Night's cap on sight (0.7 at full night) is left
 * at 0: it can only lower sight to 0.7, so it changes nothing in the bank's 0.47-0.53 band.
 */
export function skyModel({ weather = 'trade', clock = 'golden', daySeconds }) {
  const E = Environment.prototype;
  const noop = () => {};
  const st = {
    w: {}, _wFrom: {}, _wTo: {}, weather: null, _wK: 1, _wRate: 1, timeFrozen: false, ctx: { events: null, camera: { position: { y: 0 } } },
    _applyTime: noop, _lightDirty: false, clock, dayLengthSeconds: daySeconds,
    _lull: 1, wind: { gust: 0, strength: 0, x: 0, z: 0 }, wetness: 0, u: { calWeather: { value: { set: noop } } },
    _percK: 0, _apN: 0, _nightK: 0, _perception: 1, exposureEV: 0, _evTarget: 0,
  };
  E.setWeather.call(st, weather, 0);
  return {
    get weather() { return st.weather; },
    get fogbank() { return st.w.fogbank ?? 0; },
    setWeather(name, fadeS) { E.setWeather.call(st, name, fadeS); },
    clockRate(h) { return E.clockRate.call(st, h); },
    step(dt) {
      if (st._wK < 1) {
        st._wK = Math.min(1, st._wK + dt * st._wRate);
        const k = st._wK * st._wK * (3 - 2 * st._wK);
        for (const key in st._wTo) st.w[key] = st._wFrom[key] + (st._wTo[key] - st._wFrom[key]) * k;
      }
    },
    /** Instrument sight with the camera at `camY` (m). */
    sight(camY) { st.ctx.camera.position.y = camY; E._applyFrame.call(st, 0, true); return st._perception; },
  };
}

/**
 * One seeded play of leg 7's three grey beats, on the game's own walk graph (src/core/nav.js on the island recipe's ground,
 * no colliders), its own region tracker (src/core/regions.js: region-enter as the page fires it), and the grey bank and
 * Mistfold rules (src/game/hour3/plan.js). The seed moves where she wakes (up to 1.5 m) and where each turn of the route
 * is taken (up to 1.5 m to the side: the runner's walk aims within 2.2 m of each turn), as a player never walks the same
 * line twice.
 *   time  the route at her sprint speed, slowed on slopes by the game's own law (Player._gradeScale, read from its file);
 *         the flat-sprint time is kept as `floorS`. Still a little under the page's: the page walks waypoint to waypoint
 *         and asks for a new path when she sticks
 *   hp    she starts with the save's hp. In Node only an Instrument that sees her can hurt her on a walk: a play that
 *         passes inside any live Instrument's sight (the start save's roster, each kind's own sightRange) has no Node
 *         hp (no fight is played here) and FAILS by name. The nearest Instrument and the steepest ground on the route
 *         (against the angle she slides at) are kept as numbers: a slide costs time, not hp, and the page shows it.
 */
export function leg7Grey(seed, { startHour = REST_HOURS.dawn } = {}) {
  const G = readGame(), { nav, map } = navAndMap(), R = rng(seed);
  const start = fixture(7);
  if (!start.ok) return Object.fromEntries(LEG7_GREY_BEATS.map((id) => [id, { why: `no start: ${start.why}` }]));
  const rec = start.record, hp0 = rec.vitals?.health ?? null;
  const live = (rec.legacy?.roster || []).filter((m) => (m.hp ?? 1) > 0);
  const a0 = R() * Math.PI * 2, r0 = R() * 1.5;
  const wake = { x: PLACES.ninewallsBrazier.x + Math.cos(a0) * r0, z: PLACES.ninewallsBrazier.z + Math.sin(a0) * r0 };
  const jitter = (pts) => pts.map((q, i) => (i === 0 || i === pts.length - 1 ? q : { x: q.x + (R() * 2 - 1) * 1.5, z: q.z + (R() * 2 - 1) * 1.5 }));
  const legA = navPath(nav, wake, PLACES.cloudlineEdge), legB = legA && navPath(nav, legA.at(-1), PLACES.mistfold);
  if (!legA || !legB) return Object.fromEntries(LEG7_GREY_BEATS.map((id) => [id, { why: `no way on the walk graph (${!legA ? 'to the Cloudline' : 'on to Mistfold'})` }]));
  const route = [...jitter(legA), ...jitter(legB).slice(1)];
  // walk the route in 0.5 m steps, with the game clock and the grey bank's weather running as they do on the page
  const tracker = new RegionTracker(map);
  const sky = skyModel({ weather: rec.weather || 'trade', daySeconds: G.daySeconds });
  const phaseAt = (h) => (h >= G.phases.dawn[0] && h < G.phases.dawn[1] ? 'dawn' : h >= G.phases.dusk[0] && h < G.phases.dusk[1] ? 'dusk' : 'other');
  const fogWhere = BEATS.find((b) => b.id === 'fog-edge').events.find((e) => e.name === 'fog:entered').where;
  let t = 0, tFloor = 0, L = 0, h = startHour, maxSlope = 0, seen = [], nearest = null, inside = false;
  // the environment's fog seam on a stand-in `this` (the Environment needs a renderer): the save's weather, the game's
  // region map, night's cap left at 0 (it can only lower sight to 0.7: it changes nothing in the bank's 0.47-0.53 band)
  const E = Environment.prototype, WX = Object.getOwnPropertyDescriptor(E, 'states').get.call({});
  const fogEnv = { w: { ...(WX[rec.weather] || WX.trade) }, _time: h, _nightK: 0, ctx: { engine: { regions: { map } } }, fogAt: E.fogAt, inBank: E.inBank };
  const at = {};
  tracker.update(wake.x, wake.z);
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.5));
    for (let k = 1; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n, dt = d / n / (G.sprintMS * gradeScale(G, x, z, b.x - a.x, b.z - a.z));
      L += d / n; t += dt; tFloor += d / n / G.sprintMS; h += dt * sky.clockRate(h); sky.step(dt);
      maxSlope = Math.max(maxSlope, slopeDegAt(x, z));
      for (const m of live) { const dm = Math.hypot(m.x - x, m.z - z), sr = G.sight(m.kind); if (!nearest || dm - sr < nearest.margin) nearest = { kind: m.kind, d: +dm.toFixed(1), sight: sr, margin: +(dm - sr).toFixed(1) }; if (dm <= sr && !seen.some((q) => q.site === m.site && q.kind === m.kind)) seen.push({ kind: m.kind, site: m.site, d: +dm.toFixed(1), sight: sr }); }
      for (const e of tracker.update(x, z)) if (e.type === 'enter' && e.region === 'cloudline' && !at.enter) at.enter = { t, floorS: tFloor, x, z, depth: e.depth, hour: h };
      // the fog bank, as the game reads it (src/game/hour3/grey.js): the environment's own seam (fogAt, perceptionAt),
      // a metre over her feet, at this hour, in the save's weather
      const y = heightAt(x, z), q = { x, y: y + BANK.readUpM, z };
      fogEnv._time = h;
      const fog = E.fogAt.call(fogEnv, q.x, q.y, q.z);
      const was = inside;
      inside = inBankEdge(fog, inside);
      if (at.enter && !at.bank && inside && !was) {
        const depth = map.depth(BANK.region, x, z);
        at.bank = { t, x, z, y, hour: h, fog, depth, sight: E.perceptionAt.call(fogEnv, q) };
      }
      if (!at.mistfold && mistfoldReached(x, z)) at.mistfold = { t, x, z, hour: h };
    }
  }
  const hp = seen.length ? null : hp0;
  const hpWhy = seen.length ? `no Node hp: she passes inside an Instrument's sight (${seen.map((q) => `${q.kind} ${q.d} m, sees ${q.sight} m`).join('; ')}); no fight is played in Node` : null;
  const r1 = (v) => (v == null ? null : +v.toFixed(1)), r3 = (v) => +v.toFixed(3);
  // seconds of game clock left in the dawn when she gets there (the bank lies only at dawn and dusk)
  const dawnLeftS = (hr) => { let s = 0, q = hr; while (q < G.phases.dawn[1] && s < 3600) { q += 0.1 * sky.clockRate(q); s += 0.1; } return q < G.phases.dawn[1] ? null : +s.toFixed(1); };
  const numbers = { wholeRouteM: r1(L), sprintMS: G.sprintMS, maxSlopeDeg: r1(maxSlope), slideDeg: G.slideDeg, nearestInstrument: nearest, wake: { x: r1(wake.x), z: r1(wake.z) }, startHour, timeIs: 'her sprint along the route, slowed on slopes by the game\'s own law (Player._gradeScale)' };
  /*
   * fog-edge, tested on three things the page needs (each can fail by name):
   *   1. she reaches the bank inside the dawn (the bank lies at dawn and dusk only: the seam's own hours);
   *   2. the fog's density there reaches the bank's edge (BANK.inside) a metre over her feet;
   *   3. the sight the game reports there (environment.perceptionAt, the seam) matches the beat's own payload band
   *      (BEATS fog-edge `where`), so the page's fog:entered would pass.
   */
  let fog;
  if (!at.enter) fog = { why: 'the route never entered the Cloudline', hp };
  else if (!at.bank) fog = { why: `the route never went into the fog bank (the seam's fogAt never reached ${BANK.inside} a metre over her feet); at the Cloudline the hour was ${at.enter.hour.toFixed(2)}`, hp };
  else {
    const sightOk = payloadMatches(fogWhere, { sight: +at.bank.sight.toFixed(3) });
    const bad = sightOk ? null : `sight at the bank's edge ${r3(at.bank.sight)}, the beat wants ${fogWhere.sight.min}-${fogWhere.sight.max}`;
    fog = { tookS: r1(at.bank.t - at.enter.t), hp, why: bad,
      numbers: { bankAt: { x: r1(at.bank.x), z: r1(at.bank.z), y: r1(at.bank.y), depth: r1(at.bank.depth) }, hour: +at.bank.hour.toFixed(2), dawnLeftS: dawnLeftS(at.bank.hour),
        fog: r3(at.bank.fog), sight: r3(at.bank.sight), sightBand: fogWhere.sight, seam: 'environment.fogAt / perceptionAt' } };
  }
  return {
    'walk-north': at.enter ? { tookS: r1(at.enter.t), hp, why: hpWhy, numbers: { ...numbers, floorS: r1(at.enter.floorS), enterAt: { x: r1(at.enter.x), z: r1(at.enter.z), depth: at.enter.depth }, hour: +at.enter.hour.toFixed(2) } } : { why: 'the route never entered the Cloudline', hp },
    'fog-edge': fog,
    mistfold: at.mistfold ? { tookS: r1(at.mistfold.t - (at.bank?.t ?? at.enter?.t ?? 0)), hp, why: null, numbers: { reachedAt: { x: r1(at.mistfold.x), z: r1(at.mistfold.z) }, hour: +at.mistfold.hour.toFixed(2) } }
      : { why: 'the route never reached Mistfold\'s street', hp },
  };
}

/* ------------------------------------------------------------------ "The Harp" on grey, in Node */

/** The runner's pace through a scene (hour-three.mjs talkTo: slice-hour's playScene taps Space every 260 ms) and its E hold. */
const SCENE_CARD_S = 0.3, TALK_HOLD_S = 0.3;
/** (fix round) A slower reader's card (s), the slowest pace of a walk (of her sprint), the longest stop on a walk (s). */
const CARD_SLOW_S = 0.5, PACE_MIN = 0.88, STOP_MAX_S = 2;
/** A rest's own time-lapse (src/game/brazier/braziers.js: env.rest({ seconds: 2.4 })) and the sit (E, 0.4 s). */
const REST_LAPSE_S = 2.4, SIT_S = 0.4;

/**
 * One seeded play of "The Harp"'s beats on grey (src/game/quest/harp-plan.js and the winches seam, read from their files):
 * the walks on the game's nav graph at her sprint, slowed on slopes by the game's own law (as leg7Grey); each scene at
 * the runner's pace (its card count from the-harp.json x SCENE_CARD_S); the Brazier's kindle hold and rest lapse; each
 * winch tuned by eye with the stand-in bar's law (crankStep) through the seam's own turn() at 60 steps a second, let go
 * the step the pitch reads 'true' (as the page driver lets go the animation frame it does); the water WATER_AFTER_S
 * after the fifth. The seed moves where she stands at each start (up to 1.5 m), how long she takes to let go (0-5
 * steps), and (M4 area F fix round: the judge found the 10 plays gave one number, as the 1.5 m nudge snaps to the same
 * walk graph) her pace on each walk (0.88-1.0 of her sprint), a stop to look about on each walk (0-2 s), and how long
 * she reads each card of a scene (0.26-0.5 s). hp: no fight is played here; a play that passes inside a live
 * Instrument's sight (the start save's roster) has no Node hp and fails by name. `hpExercised` says so in each row.
 */
export function harpGrey(leg, seed, from7 = null) {
  const G = readGame(), { nav } = navAndMap(), R = rng(seed * 7919 + leg);
  const start = fixture(7);
  if (!start.ok) return {};
  const rec = start.record, hp0 = rec.vitals?.health ?? null;
  const live = (rec.legacy?.roster || []).filter((m) => (m.hp ?? 1) > 0);
  const text = JSON.parse(readFileSync(path.join(REPO, 'src/game/text/quests/the-harp.json'), 'utf8'));
  const cards = (id) => text.scenes.find((x) => x.id === id).cards.length;
  const nudge = (p) => { const a = R() * Math.PI * 2, r = R() * 1.5; return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; };
  // (fix round) the player's own spread, one draw per play: a scene's card pace; each walk draws its pace and its stop
  const cardS = SCENE_CARD_S + R() * (CARD_SLOW_S - SCENE_CARD_S);
  let seen = [];
  const walk = (a, b) => {
    const pts = navPath(nav, a, b);
    if (!pts) return null;
    const pace = PACE_MIN + R() * (1 - PACE_MIN);
    let t = R() * STOP_MAX_S;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i], d = Math.hypot(p1.x - p0.x, p1.z - p0.z), n = Math.max(1, Math.ceil(d / 0.5));
      for (let k = 1; k <= n; k++) {
        const x = p0.x + ((p1.x - p0.x) * k) / n, z = p0.z + ((p1.z - p0.z) * k) / n;
        t += d / n / (pace * G.sprintMS * gradeScale(G, x, z, p1.x - p0.x, p1.z - p0.z));
        for (const m of live) { const dm = Math.hypot(m.x - x, m.z - z), sr = G.sight(m.kind); if (dm <= sr && !seen.some((q) => q.site === m.site)) seen.push({ kind: m.kind, site: m.site, d: +dm.toFixed(1) }); }
      }
    }
    return { t, end: pts.at(-1) };
  };
  const r1 = (v) => +v.toFixed(1);
  const out = {};
  const row = (id, t, numbers, why = null) => { out[id] = { tookS: t == null ? null : r1(t), hp: seen.length ? null : hp0, hpExercised: false, why: why ?? (seen.length ? `no Node hp: she passes inside an Instrument's sight (${seen.map((q) => `${q.kind} ${q.d} m`).join('; ')})` : null), numbers }; };
  const tavo = { x: TAVO_ANCHOR.x, z: TAVO_ANCHOR.z }, nesra = { x: NETS[0].x, z: NETS[0].z + 2.5 }, brazier = { x: MISTFOLD_BRAZIER.x, z: MISTFOLD_BRAZIER.z };
  if (leg === 7) {
    const here = nudge(from7 ?? { x: 200, z: -261 });
    const a = walk(here, tavo);
    if (!a) return { 'tavo-harp': { why: 'no way on the walk graph to Tavo' } };
    row('tavo-harp', a.t + TALK_HOLD_S + cards('harp') * cardS, { walkS: r1(a.t), cards: cards('harp') });
    const b = walk(a.end, nesra);
    if (!b) return { ...out, nesra: { why: 'no way on the walk graph to Nesra' } };
    row('nesra', b.t + TALK_HOLD_S + cards('nesra') * cardS, { walkS: r1(b.t), cards: cards('nesra') });
    const c = walk(b.end, brazier);
    if (!c) return { ...out, 'brazier-mistfold': { why: 'no way on the walk graph to the Brazier' } };
    row('brazier-mistfold', c.t + KINDLE_HOLD + SIT_S + REST_LAPSE_S, { walkS: r1(c.t), kindleS: KINDLE_HOLD, lapseS: REST_LAPSE_S });
    return out;
  }
  // leg 8: from the Brazier's seat, the winches west to east, the water, back to Tavo
  resetWinches();
  let at = nudge(brazier);
  const tunes = {};
  let lastT = 0;
  for (const id of WINCH_IDS) {
    const w = winchById(id);
    const a = walk(at, { x: w.x, z: w.z });
    if (!a) { out[id] = { why: `no way on the walk graph to ${id}` }; return out; }
    at = a.end;
    // the bar, by eye: E held until the pitch reads 'true', let go 0-3 steps late, the pawl holds it for the seam's 1.0 s
    const bar = { dir: 0, notchT: 0 }, dt = 1 / 60, late = Math.floor(R() * 6);
    let t = 0, held = true, lateN = 0, holds = 1;
    while (t < 60 && !winchNow(id).tuned) {
      const now = winchNow(id), word = pitchWord(now.pitch, w.target);
      if (held && word === 'true' && lateN++ >= late) held = false;
      if (!held && word !== 'true') { held = true; lateN = 0; holds++; }
      const st = crankStep(bar, held, now.pitch, w.target, dt);
      turnWinch(id, st.dir, st.dt);
      t += dt;
    }
    tunes[id] = { walkS: r1(a.t), tuneS: r1(t), holds, cents: r1(winchNow(id).pitch - w.target) };
    lastT = a.t + t;
    row(id, lastT, tunes[id], winchNow(id).tuned ? null : `${id} not tuned in 60 s`);
  }
  row('water-returns', WATER_AFTER_S, { afterS: WATER_AFTER_S });
  const back = walk(at, tavo);
  if (!back) { out['mistfold-grows'] = { why: 'no way on the walk graph back to Tavo' }; return out; }
  row('mistfold-grows', back.t + TALK_HOLD_S + cards('harp-done') * cardS, { walkS: r1(back.t), cards: cards('harp-done') });
  resetWinches();
  return out;
}

/**
 * `n` seeded plays of one leg (rule 22). Per beat: how many plays passed, the lowest hp over the plays (null: never read),
 * the slowest time. A danger beat's row passes only with n plays, each passing, lowest hp >= HP_FLOOR.
 */
export function nodePlays(leg, n = NODE_PLAYS) {
  const runs = Array.from({ length: n }, (_, i) => playLeg(leg, i + 1));
  const beats = beatsOfLeg(leg).map((b, k) => {
    const rs = runs.map((r) => r[k]);
    const hps = rs.map((r) => r.hp).filter((h) => Number.isFinite(h));
    const grey = rs[0].grey ?? null;
    const times = rs.map((r) => r.tookS).filter((t) => Number.isFinite(t));
    const passed = rs.filter((r) => r.ok).length;
    const lowest = hps.length ? Math.min(...hps) : null;
    const ok = passed === n && (!b.danger || (lowest != null && lowest >= HP_FLOOR));
    return { beat: b.id, danger: b.danger ?? null, ok, why: ok ? null : rs.find((r) => !r.ok)?.why ?? `lowest hp ${lowest} under ${HP_FLOOR}`,
      missing: rs[0].missing, missingModules: rs[0].missingModules, passed: `${passed}/${n}`, ...(grey ? { grey } : {}),
      // rule 22's hp row counts every play whose hp was read (a play over its time budget still read its hp; at the fix
      // round after 4f43c9b1 walk-north's Node time went from a flat-sprint floor to the slope law and over its budget)
      hp: { plays: hps.length, lowest }, slowestS: times.length ? Math.max(...times) : null, fastestS: times.length ? Math.min(...times) : null, budgetS: b.budgetS,
      numbers: rs.find((r) => r.numbers)?.numbers ?? null };
  });
  const lows = beats.map((x) => x.hp.lowest).filter((h) => h != null);
  return { leg, plays: n, beats, legCheck: legCheck(leg),
    summary: { leg, plays: n, passed: `${beats.filter((x) => x.ok).length}/${beats.length}`, lowestHp: lows.length ? Math.min(...lows) : null,
      dangerRows: beats.filter((x) => x.danger).map((x) => `${x.beat} ${x.ok ? 'PASS' : 'FAIL'}`) } };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const legs = (flag('--legs', LEGS.join(',')) || '').split(',').map(Number).filter((l) => LEGS.includes(l));
  const n = Number(flag('--plays', NODE_PLAYS)) || NODE_PLAYS;
  const out = legs.map((l) => nodePlays(l, n));
  let fails = 0;
  for (const L of out) {
    console.log(`leg ${L.leg}: ${L.summary.passed} beats in ${n} seeded plays; lowest hp ${L.summary.lowestHp ?? 'none read'}; budgets ${L.legCheck.sumS} s of ${L.legCheck.capS}${L.legCheck.ok ? '' : ` (${L.legCheck.why})`}`);
    for (const b of L.beats) {
      if (!b.ok) fails++;
      console.log(`  ${b.ok ? 'PASS' : 'FAIL'}${b.grey ? ' ON GREY' : ''} ${b.beat}${b.danger ? ' [danger]' : ''}: ${b.passed} plays${b.slowestS != null ? `, ${b.fastestS}-${b.slowestS} s (budget ${b.budgetS} s)` : ''}${b.hp.lowest != null ? `, lowest hp ${b.hp.lowest}` : ''}${b.why ? `; ${b.why}` : ''}${b.missing.length ? `; missing ${b.missing.join(', ')}` : ''}${b.missingModules.length ? `; no ${b.missingModules.join(', ')}` : ''}`);
    }
  }
  console.log(`${BEATS.filter((b) => legs.includes(b.leg)).length - fails}/${BEATS.filter((b) => legs.includes(b.leg)).length} beats pass in Node`);
  const j = flag('--json');
  if (j) {
    if (path.resolve(j).startsWith(REPO + path.sep)) throw new Error('--json must be outside the repo');
    writeFileSync(j, JSON.stringify(out, null, 1));
  }
  process.exitCode = fails ? 1 : 0;
}
