#!/usr/bin/env node
/**
 * A-hour-three, THE SKELETON (Milestone 4 §3.6, area F's HR0 and HR1): hour three as five legs (7, 8, 9, 10, 11: hour two's
 * numbering continues), each one Chrome launch from the real title, driven by input, beat by beat. The brief has four legs;
 * leg 10's budgets came to 515 s against 420 s, so it is split at row 0 into legs 10 and 11 (rule 30; ROW0_DEFAULTS keeps
 * the old text). Wave 1 builds it
 * before the content, so every one of the 34 beats FAILS BY NAME: "not built: <beat>", with the pieces it is missing
 * listed beside it. It is on the pattern of hour-two.mjs.
 *
 *   node tools/gates/systems/hour-three.mjs --port 5304 [--legs 7,8,9,10,11] [--label hour-three]
 *        [--handoff <a run's report.json>] [--chain] [--fixture]
 *   node tools/gates/systems/hour-three.mjs --plan      the table, the leg sums and the rule checks; no Chrome
 *
 * THE FIVE RULES BUILT IN (M3-BRIEFS §2 rules 13, 14, 22; M4-BRIEFS §2 rules 26, 29):
 *   13  Two starts. A leg runs from its FIXTURE (--fixture) and from a HANDOFF save (--handoff: the record the leg before
 *       left in an earlier run's report.json, hour two's for leg 7; --chain: the record the leg before left in this
 *       run). `combineStarts` grades a beat that passes only from its fixture as a FAIL. A driver never gives up on a
 *       count: inside its budget it waits for the world to change or walks somewhere new (the DRIVE contract below).
 *   14  A beat with every piece built and no driver fails "no driver", charged to the area that builds the beat
 *       (`owner`), not to the runner.
 *   22  A beat with danger (`danger`) is not driven on the page until its Node hp row passes: 10 seeded plays with the
 *       scripted driver, lowest hp >= 25 (tools/gates/systems/hour-three-play.mjs). Until then it fails "no Node hp
 *       row".
 *   26  A beat is graded on three things together: the game's own event (and its payload, matched against `where`),
 *       its budget, and the quest stage when it has one. The runner never works out for itself what the game reports.
 *       A fixture must be written by the game's save code from a played state (hour-three-fixtures.mjs): leg 7 has one
 *       (leg 6's end save from a chained hour two); legs 8-11 have none yet, so their fixture starts are refused by name. Every refusal the game emits (any event named "...refused") is logged with its reason.
 *   29  Every budget here is PROVISIONAL (`BUDGETS.frozen` false) until the blockout measures each walk on the game's
 *       own nav grid; then budget = measured time + 10 %, frozen at the end of wave 1. A leg whose budgets add up to
 *       more than 420 s is split at row 0, never squeezed: `legCheck` fails it by name.
 *
 * Rules 25 and 32 (M4) are kept too: each leg holds the machine's one Chrome slot only while it runs, keeps the display
 * awake for its own length (caffeinate), and the tool fails by name if it is still alive 30 s after it let go.
 *
 * Output: <review>/runs/<utc>-<commit>-<label>/report.json (never the repo): per leg its start, its beats
 *   { leg, beat, ok, why, missing, owner, hp, hour, weather, at, region, budgetS, events, refusals }, its end record,
 *   and `beats: "passed/of"` per leg and for the run.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { siteById, TRIG } from '../../../src/world/island/sites.js';
import { PLACES as NW_PLACES } from '../../../src/world/settlements/ninewalls-layout.js';
import { REST_HOURS } from '../../../src/game/brazier/rules.js';
import { fixture, FIXTURE_LEGS } from './hour-three-fixtures.mjs';

/* ------------------------------------------------------------------ the plan (pure: Node reads it with no Chrome) */

export const HARP_ID = 'the-harp';      // "The Harp" (Elder Tavo; the Fog Harp's five winches)
export const MUSTER_ID = 'the-muster';  // "The Muster" (Q3's default working title; Chainman Isk; the Dredge)
export const HOUR3_QUESTS = Object.freeze([HARP_ID, MUSTER_ID]);

export const LEGS = Object.freeze([7, 8, 9, 10, 11]);
/** §3.6: no leg's beat budgets add up to more than 420 s of game time, so a launch with its boot stays under 10 min. */
export const LEG_CAP_S = 420;
/** Rule 22 (HR4): 10 seeded plays per danger beat, lowest hp >= 25. */
export const HP_FLOOR = 25;
export const NODE_PLAYS = 10;
/** (M4, area F) The page is settled after CONTINUE when it keeps one document, in play, this long (s). */
export const SETTLE_S = 6;
/** (M4, area F) A leg whose page detached or loaded again under it is booted once more from the same save. */
export const RETRY_ON = /detached Frame|Execution context was destroyed|Target closed|Session closed|^Error: reload:|reload:/;
/** Rule 29: no budget is frozen before the blockout. `at` is the commit they were frozen at. */
export const BUDGETS = Object.freeze({ frozen: false, at: null, rule: 'blockout nav-grid time + 10 %, frozen at the end of wave 1' });

const pt = (x, z) => Object.freeze({ x, z });
const at = (id) => { const s = siteById(id); return pt(s.x, s.z); };
const trig = (id) => { const t = TRIG.find((q) => q.id === id); return pt(t.x, t.z); };
const en = (e, n) => pt(e, -n);   // the bible's (E, N) -> engine (x, z)

/**
 * Where hour three's beats happen (engine x, z). Bible points where the bible has one; the rest are row 0's defaults and
 * move to the blockout's places (orch plan: the winches, the baskets, the bank's edge, the landing field).
 */
export const PLACES = Object.freeze({
  // hour two ends at Oro's, rung 7 held (leg 6's end record at 39298a3c: (5.5, 205.2), hour 23.87)
  oro: pt(3.0, 206.5),
  // the Ninewalls Brazier (ninewalls-layout.js PLACES.brazier), 26 m from Oro's and lit in leg 6's save: leg 7's opening rest
  ninewallsBrazier: pt(+NW_PLACES.brazier.x.toFixed(2), +NW_PLACES.brazier.z.toFixed(2)),
  // the first point on the line Oro -> Mistfold 11 m inside the Cloudline (the regions seam's enter is 10 m in), from
  // src/core/regions.js on the island recipe at M4 wave 1 (the line crosses the caldera and the Malpais first)
  cloudlineEdge: pt(181.6, -145.8),
  // (M4, leg 7 on grey) 28 m inside the Cloudline on the blockout's way in (the game's region-enter fires 10 m in): the
  // walk north aims here, since a walk that stops near cloudlineEdge (11 m in, on a 48 deg face) can end short of 10 m
  cloudlineIn: pt(188, -160),
  mistfold: at('mistfold'),
  harp: at('fog-harp'),
  b7: en(180, 222),           // BIBLE §3.4: under the Fog Harp's south footing
  b8: en(96, 296),            // a spur of Cloudline Ridge, above the cloud deck
  t4: trig('T4'),
  muster: at('leveler-muster'),
  pinned: at('pinned-cliff'),
  b9: en(-190, 112),          // the top of the Pinned Cliff
  b10: en(-358, -52),         // the headland over the Boilers
  boilers: at('the-boilers'),
  t5: trig('T5'),
});

/**
 * The pieces a beat can need, each with what the runner reads in the page to say it is there. `probe` is a short JS
 * expression on (C = window.__CTX__, P = C.player, M = C.machines, E = C.environment), truthy when the piece exists. The
 * ids are the brief's seams (§3.2) and pieces (§4-§11). A probe names where the piece is expected to show up; the area
 * that builds it may change the probe in the same commit.
 * `grey` (M4, leg 7 on the blockout): what stands in for the piece on the grey blockout (`--blockout`: the page booted with
 * ?blockout=1, src/game/hour3/grey.js). A piece found only that way counts as there, and the beat's row lists it under
 * `grey`, so a beat passed on grey is never read as the finished beat.
 */
export const NEEDS = Object.freeze({
  'quest:the-harp': { what: '"The Harp" wired into the runtime (area F)', probe: `!!C.quests?.['${HARP_ID}']` },
  'quest:the-muster': { what: '"The Muster" wired into the runtime (area F)', probe: `!!C.quests?.['${MUSTER_ID}']` },
  'region:cloudline': { what: 'the Cloudline built as a region (regions.js built: true; area A\'s ground)', probe: `!!C.engine?.regions?.map?.regions?.find?.((r) => r.id === 'cloudline' && r.built)`,
    grey: `!!C.blockout?.stats?.areas?.includes('A') && !!C.engine?.regions?.map?.regions?.find?.((r) => r.id === 'cloudline')` },
  'region:flank': { what: 'the Flank built as a region (regions.js built: true; area D\'s ground)', probe: `!!C.engine?.regions?.map?.regions?.find?.((r) => r.id === 'flank' && r.built)` },
  'canopy:forest': { what: 'the Cloudline forest as data (src/world/cloudline/forest.js, area A)', probe: `(C.world?.forest?.trees?.length ?? 0) > 0` },
  'weather:fogbank': { what: 'the fog seam: fogAt and inBank (src/world/environment.js, area H)', probe: `typeof E?.inBank === 'function' && typeof E?.fogAt === 'function'`,
    grey: `!!C.hour3?.grey` },
  'people:fogcatchers': { what: 'the Fogcatchers and their lookout whistle (area C)', probe: `!!C.people?.cloudline?.lookout` },
  // (M4, area F: "The Harp") HR2: Tavo gives the quest only with the Fog-Netters present. The quest reads area C's roster
  // (Mistfold persons whose id starts 'netter', src/game/hour3/harp.js netters()); on grey its stand-in says so
  'people:netters': { what: 'Fog-Netters standing with Tavo at Mistfold (area C; HR2: "The Harp" is given only with them present)',
    probe: `(() => { const M = C.people?.fogcatchers?.persons; let n = 0; M?.forEach?.((p, id) => { if (/^netter/.test(String(id))) n++; }); return n > 0; })()`,
    grey: `!!C.hour3?.harp?.standIn?.netters` },
  'site:mistfold': { what: 'Mistfold built (src/world/settlements/mistfold*.js, area B)', probe: `!!C.settlements?.mistfold`,
    grey: `!!C.blockout?.stats?.areas?.includes('B') && !!C.hour3?.grey` },
  'person:tavo': { what: 'Elder Tavo (area C)', probe: `!!C.people?.byId?.('tavo')` },
  'person:nesra': { what: 'Nesra (area C; W4 writes her)', probe: `!!C.people?.byId?.('nesra')`, grey: `!!C.hour3?.harp?.standIn?.nesra` },
  // (M4, area F) the record and its prompt are the game's (src/game/brazier/rules.js 'mistfold'); the object it adopts is
  // the grey blockout's until Mistfold's region builds one, so on grey it is listed as grey
  'brazier:mistfold': { what: 'the Mistfold Brazier (systems; its object built with Mistfold)', probe: `!!C.braziers?.byId?.('mistfold')?.obj && !C.hour3?.brazierObj`,
    grey: `!!C.braziers?.byId?.('mistfold')?.obj` },
  'brazier:ninewalls': { what: 'the Ninewalls Brazier, lit (M2; leg 7\'s opening rest)', probe: `!!C.braziers?.byId?.('ninewalls') && !!C.braziers?.lit?.has?.('ninewalls')` },
  'site:winches': { what: 'the five winches (src/world/sites/fogharp-layout.js, area B)', probe: `(C.world?.winches?.length ?? 0) === 5`,
    grey: `!!C.hour3?.harp?.standIn?.winches` },
  'hands:world': { what: 'her hands on a prop: player.rideState and the hold (src/world/settlements/mistfold-play.js, area B)', probe: `typeof P?.rideState === 'string'` },
  // (M4, area F) her hands on a winch's bar: area B's winch verb through worldHands (MF3). On grey, "The Harp"'s stand-in
  // bar (src/game/quest/harp-plan.js crankStep) turns the winch through the seam with no hands on it, and says so
  'bar:winch': { what: 'the winch verb, her hands on the bar (area B through worldHands, MF3)', probe: `typeof P?.rideState === 'string' && C.harpWinches?.live === true`,
    grey: `!!C.hour3?.harp?.standIn?.winches` },
  'kind:sonde': { what: 'the Sonde (instruments)', probe: `!!M?.canSpawn?.('sonde')` },
  'kind:sickle': { what: 'the Sickle (instruments)', probe: `!!M?.canSpawn?.('sickle')` },
  // (M4, area F) winch-3's danger is a Sickle pack met on the way; the kind existing is not the pack being there (rule 26)
  'pack:winch-3': { what: 'a Sickle pack placed on the way to the Harp\'s third winch (instruments, area E)', probe: `!!C.hour3?.packs?.['winch-3'] || !!M?.list?.some?.((m) => m.kind === 'sickle' && m.alive !== false && Math.hypot(m.position.x - 176, m.position.z + 229) < 90)` },
  'site:baskets': { what: 'the cable baskets (src/world/settlements/mistfold-baskets.js, area B)', probe: `(C.world?.baskets?.length ?? 0) > 0` },
  'cache:basket': { what: 'cache 7 in the stranded basket (area F)', probe: `!!C.caches?.byId?.('cache-7')` },
  'bm:b7': { what: 'Benchmark 7 under the Harp\'s south footing (area F row 0 picks the benchmark table)', probe: `!!C.travel?.benchmark?.('b7')` },
  'bm:b8': { what: 'Benchmark 8 on Cloudline Ridge\'s spur', probe: `!!C.travel?.benchmark?.('b8')` },
  'bm:b9': { what: 'Benchmark 9 on top of the Pinned Cliff', probe: `!!C.travel?.benchmark?.('b9')` },
  'bm:b10': { what: 'Benchmark 10 on the headland over the Boilers', probe: `!!C.travel?.benchmark?.('b10')` },
  'pillar:t4': { what: 'T4 sightable from its top, with a way up on foot (rule 29)', probe: `!!C.sighting?.pillar?.('T4')` },
  'pillar:t5': { what: 'T5 sightable from its top, with a way up on foot (rule 29)', probe: `!!C.sighting?.pillar?.('T5')` },
  'kite:flight-state': { what: 'the flight state seam player.flight (hero-anim)', probe: `typeof P?.flight === 'string'` },
  'kite:canopy': { what: 'the kite kept above the canopy top (A-kite-grounded\'s canopy clause)', probe: `typeof C.world?.canopyTopAt === 'function'` },
  'site:flank-field': { what: 'the Flank\'s landing field for the flight from T4 (area D)', probe: `!!C.world?.fields?.flank` },
  'site:muster': { what: 'the Muster and its pegged lines (src/world/sites/muster-layout.js, area D)', probe: `(C.world?.lines?.length ?? 0) > 0` },
  'person:isk': { what: 'Chainman Isk (area C; W4 writes him)', probe: `!!C.people?.byId?.('isk')` },
  'people:levelers': { what: 'the Levelers on their lines (area C)', probe: `!!C.people?.levelers` },
  'combat:persons': { what: 'the persons seam: a Leveler is never a target (src/combat/persons.js)', probe: `typeof C.combat?.isPerson === 'function'` },
  'kind:screed': { what: 'a Leveler-led Screed on its line (instruments)', probe: `!!M?.canSpawn?.('screed')` },
  'kind:dredge': { what: 'the Dredge (src/instruments/kinds/dredge/**, area E)', probe: `!!M?.canSpawn?.('dredge')` },
  'dredge:cable': { what: 'the Dredge\'s slack cable (src/instruments/kinds/dredge/cable.js, area E)', probe: `!!M?.kindRules?.dredge?.cable` },
  'site:anchors': { what: 'the Pinned Cliff\'s twelve anchors (src/world/sites/pinned-layout.js, area D)', probe: `(C.world?.anchors?.length ?? 0) === 12` },
  'cache:boilers': { what: 'cache 8 in the Boilers\' dry cave (area D and F)', probe: `!!C.caches?.byId?.('cache-8')` },
  'item:wire-net': { what: 'the Wire Net, made (area G-a)', probe: `!!C.items?.byId?.('wire-net')` },
  'travel:walk-the-line': { what: 'WALK THE LINE from the Flank home (systems)', probe: `typeof C.travel?.walkTheLine === 'function'` },
});

/**
 * @typedef {{ name: string, where?: Record<string, unknown> }} BeatEvent   the game's own event and the payload it must carry
 * @typedef {object} Beat
 * @property {string} id
 * @property {7|8|9|10|11} leg
 * @property {string|null} quest     the quest whose stage it is (its report().reached must hold the id), or null
 * @property {BeatEvent[]} events    every one must fire, in this leg, with a payload that matches (rule 26)
 * @property {number} budgetS        game seconds, PROVISIONAL until BUDGETS.frozen (rule 29)
 * @property {string} place          a PLACES key
 * @property {string[]} needs        NEEDS ids, in the order the runner names them
 * @property {string} owner          the area that builds the beat and its driver (rule 14): A-I of the brief
 * @property {string} [danger]       the Node hp row it needs first (rule 22)
 * @property {string} [note]
 */
const beat = (o) => Object.freeze({ ...o, events: Object.freeze(o.events.map((e) => Object.freeze({ ...e }))), needs: Object.freeze(o.needs) });

/** The 34 beats of §3.6, in order. Budgets are row 0's straight-line jog arithmetic x 1.3 plus the act (rule 29). */
export const BEATS = Object.freeze([
  // ---- leg 7: from the save leg 6 wrote (at Oro's) - into the Cloudline, Mistfold, "The Harp" given
  // (ruling R-M4-12) walk-north keeps the brief's route; its budget is the page's time on the built ground + 10 %: 141.7 s at
  // cc1ff9b6 (141.6 s at 0d98329e) x 1.1 = 155.9, so 156 s (was 110 s, the straight-line arithmetic)
  beat({ id: 'walk-north', leg: 7, quest: null, events: [{ name: 'region-enter', where: { region: 'cloudline' } }], budgetS: 156, place: 'cloudlineIn', owner: 'A',
    needs: ['region:cloudline'], danger: 'walk-north', note: '395 m in a straight line from Oro\'s, across the caldera\'s blockout and the Malpais; the page walks it in 141.7 s' }),
  beat({ id: 'fog-edge', leg: 7, quest: null, events: [{ name: 'fog:entered', where: { sight: { min: 0.47, max: 0.53 } } }], budgetS: 30, place: 'cloudlineEdge', owner: 'H',
    needs: ['region:cloudline', 'weather:fogbank'], note: 'the bank entered; sight read at x0.5 at the Instrument. The bank lies only at dawn and dusk: leg 7 starts at 23:52' }),
  beat({ id: 'netter-whistle', leg: 7, quest: null, events: [{ name: 'netter:whistle', where: { withinS: { max: 3 } } }], budgetS: 30, place: 'mistfold', owner: 'C',
    needs: ['region:cloudline', 'people:fogcatchers'], note: 'the lookout calls inside 3 s of an Instrument inside 80 m (40 m in the bank)' }),
  beat({ id: 'mistfold', leg: 7, quest: null, events: [{ name: 'site-reached', where: { site: 'mistfold' } }], budgetS: 30, place: 'mistfold', owner: 'B',
    needs: ['region:cloudline', 'site:mistfold'] }),
  beat({ id: 'tavo-harp', leg: 7, quest: HARP_ID, events: [{ name: 'scene-done', where: { scene: 'harp' } }], budgetS: 60, place: 'mistfold', owner: 'F',
    needs: ['quest:the-harp', 'site:mistfold', 'person:tavo', 'people:netters'], note: 'given by Tavo only with the Fog-Netters present (HR2)' }),
  beat({ id: 'nesra', leg: 7, quest: HARP_ID, events: [{ name: 'scene-done', where: { scene: 'nesra' } }], budgetS: 45, place: 'mistfold', owner: 'C',
    needs: ['quest:the-harp', 'person:nesra'] }),
  beat({ id: 'brazier-mistfold', leg: 7, quest: null, events: [{ name: 'brazier-rest', where: { id: 'mistfold' } }], budgetS: 45, place: 'mistfold', owner: 'F',
    needs: ['brazier:mistfold'] }),
  // ---- leg 8: from leg 7's save - the five winches
  beat({ id: 'winch-1', leg: 8, quest: HARP_ID, events: [{ name: 'winch:tuned', where: { id: 'winch-1' } }], budgetS: 45, place: 'harp', owner: 'B',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch'], note: 'tuned: its pitch held within 10 cents of its target for 1.0 s' }),
  beat({ id: 'sonde-fog', leg: 8, quest: HARP_ID, events: [{ name: 'sonde-fog', where: { outcome: ['unseen', 'cut'] } }], budgetS: 60, place: 'harp', owner: 'E',
    needs: ['quest:the-harp', 'kind:sonde', 'weather:fogbank'], danger: 'sonde-fog', note: 'passed unseen or its tether cut' }),
  beat({ id: 'winch-2', leg: 8, quest: HARP_ID, events: [{ name: 'winch:tuned', where: { id: 'winch-2' } }], budgetS: 40, place: 'harp', owner: 'B',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch'] }),
  beat({ id: 'winch-3', leg: 8, quest: HARP_ID, events: [{ name: 'winch:tuned', where: { id: 'winch-3' } }], budgetS: 60, place: 'harp', owner: 'B',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch', 'kind:sickle', 'pack:winch-3'], danger: 'winch-3', note: 'a Sickle pack met on the way (HR4: lowest hp >= 25)' }),
  beat({ id: 'winch-4', leg: 8, quest: HARP_ID, events: [{ name: 'winch:tuned', where: { id: 'winch-4' } }], budgetS: 40, place: 'harp', owner: 'B',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch'] }),
  beat({ id: 'winch-5', leg: 8, quest: HARP_ID, events: [{ name: 'winch:tuned', where: { id: 'winch-5' } }], budgetS: 40, place: 'harp', owner: 'B',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch'] }),
  beat({ id: 'water-returns', leg: 8, quest: HARP_ID, events: [{ name: 'harp:water' }], budgetS: 30, place: 'harp', owner: 'F',
    needs: ['quest:the-harp', 'site:winches', 'bar:winch'] }),
  beat({ id: 'mistfold-grows', leg: 8, quest: HARP_ID, events: [{ name: 'quest-rewarded', where: { quest: HARP_ID } }], budgetS: 45, place: 'mistfold', owner: 'F',
    needs: ['quest:the-harp', 'site:mistfold', 'site:baskets'], note: 'the reward is Mistfold\'s growth and the baskets, nothing else' }),
  // ---- leg 9: from leg 8's save - the baskets, B7, T4, B8 (the Cloudline figure), the kite west, the Muster
  beat({ id: 'basket-cross', leg: 9, quest: null, events: [{ name: 'basket:crossed' }], budgetS: 45, place: 'mistfold', owner: 'B',
    needs: ['site:baskets', 'hands:world'] }),
  beat({ id: 'basket-cache', leg: 9, quest: null, events: [{ name: 'cache-opened', where: { id: 'cache-7' } }], budgetS: 30, place: 'mistfold', owner: 'F',
    needs: ['site:baskets', 'cache:basket'], note: 'reached only by a ride' }),
  beat({ id: 'resurvey-b7', leg: 9, quest: null, events: [{ name: 'resurvey-done', where: { benchmark: 'b7' } }], budgetS: 45, place: 'b7', owner: 'F',
    needs: ['bm:b7'] }),
  beat({ id: 'pillar-t4', leg: 9, quest: null, events: [{ name: 'pillar-sighted', where: { pillar: 'T4' } }], budgetS: 60, place: 't4', owner: 'F',
    needs: ['pillar:t4'] }),
  beat({ id: 'resurvey-b8', leg: 9, quest: null, events: [{ name: 'resurvey-done', where: { benchmark: 'b8' } }, { name: 'figure-closed', where: { figure: 'cloudline' } }], budgetS: 40, place: 'b8', owner: 'F',
    needs: ['bm:b8', 'pillar:t4'], note: 'the Cloudline figure closes; the Brazier at T4\'s foot kindles' }),
  beat({ id: 'kite-west', leg: 9, quest: null, events: [{ name: 'kite:land', where: { field: true, region: 'flank' } }], budgetS: 90, place: 'muster', owner: 'F',
    needs: ['kite:flight-state', 'kite:canopy', 'region:flank', 'site:flank-field'], note: 'T4 to the Flank\'s field, 382 m; the landing is the game\'s kite:land payload. §14 default: a low launch, not T4\'s top' }),
  beat({ id: 'muster', leg: 9, quest: null, events: [{ name: 'site-reached', where: { site: 'leveler-muster' } }], budgetS: 30, place: 'muster', owner: 'D',
    needs: ['region:flank', 'site:muster'] }),
  beat({ id: 'isk', leg: 9, quest: MUSTER_ID, events: [{ name: 'scene-done', where: { scene: 'isk' } }], budgetS: 45, place: 'muster', owner: 'F',
    needs: ['quest:the-muster', 'person:isk'], note: 'Isk speaks first' }),
  // ---- leg 10: from leg 9's save - "The Muster", the Dredge, B9 (row 0 split: the brief's leg 10 ran to walk-the-line)
  beat({ id: 'line-broken', leg: 10, quest: MUSTER_ID, events: [{ name: 'staff-lamp:dark' }, { name: 'line:broken' }], budgetS: 60, place: 'muster', owner: 'F',
    needs: ['quest:the-muster', 'site:muster', 'people:levelers', 'combat:persons', 'kind:screed'], danger: 'line-broken',
    note: 'the staff lamp darkened, the Screed off its line, the cord cut at two pegs; no Leveler ever struck' }),
  beat({ id: 'dredge-seen', leg: 10, quest: MUSTER_ID, events: [{ name: 'sighted', where: { kind: 'dredge' } }], budgetS: 30, place: 'pinned', owner: 'E',
    needs: ['quest:the-muster', 'kind:dredge'] }),
  beat({ id: 'haul-taut', leg: 10, quest: MUSTER_ID, events: [{ name: 'haul:survived' }], budgetS: 40, place: 'pinned', owner: 'E',
    needs: ['quest:the-muster', 'kind:dredge', 'dredge:cable'], danger: 'haul-taut', note: 'stood in, left alive' }),
  beat({ id: 'couplings', leg: 10, quest: MUSTER_ID, events: [{ name: 'coupling:broken', where: { count: { min: 2 } } }], budgetS: 60, place: 'pinned', owner: 'E',
    needs: ['quest:the-muster', 'kind:dredge'], danger: 'couplings', note: 'two couplings broken' }),
  beat({ id: 'reel', leg: 10, quest: MUSTER_ID, events: [{ name: 'pry', where: { part: 'reel' } }], budgetS: 30, place: 'pinned', owner: 'E',
    needs: ['quest:the-muster', 'kind:dredge'], danger: 'reel', note: 'Pried: bronze cable' }),
  beat({ id: 'resurvey-b9', leg: 10, quest: null, events: [{ name: 'resurvey-done', where: { benchmark: 'b9' } }], budgetS: 30, place: 'b9', owner: 'F',
    needs: ['bm:b9', 'site:anchors'] }),
  // ---- leg 11 (row 0 split of the brief's leg 10): from leg 10's save - B10, the Boilers, T5 (the Flank figure), the Wire
  // Net, home
  beat({ id: 'resurvey-b10', leg: 11, quest: null, events: [{ name: 'resurvey-done', where: { benchmark: 'b10' } }], budgetS: 75, place: 'b10', owner: 'F',
    needs: ['bm:b10'], note: '235 m from B9 in a straight line' }),
  beat({ id: 'boilers-cache', leg: 11, quest: null, events: [{ name: 'cache-opened', where: { id: 'cache-8' } }], budgetS: 20, place: 'boilers', owner: 'D',
    needs: ['cache:boilers'] }),
  beat({ id: 'pillar-t5', leg: 11, quest: null, events: [{ name: 'pillar-sighted', where: { pillar: 'T5' } }, { name: 'figure-closed', where: { figure: 'flank' } }], budgetS: 100, place: 't5', owner: 'F',
    needs: ['pillar:t5', 'bm:b9', 'bm:b10'], note: 'the Flank figure closes; 325 m from the Boilers in a straight line' }),
  beat({ id: 'wire-net', leg: 11, quest: null, events: [{ name: 'item-made', where: { item: 'wire-net' } }], budgetS: 40, place: 'muster', owner: 'G',
    needs: ['item:wire-net'], note: 'made from the reel\'s bronze cable; where she makes it is row 0\'s' }),
  beat({ id: 'walk-the-line', leg: 11, quest: null, events: [{ name: 'travel-arrived', where: { node: 'home' } }], budgetS: 30, place: 'muster', owner: 'F',
    needs: ['travel:walk-the-line'], note: 'home: which node is "home" is row 0\'s' }),
]);

export const beatsOfLeg = (leg) => BEATS.filter((b) => b.leg === leg);

/**
 * Rule 30: the contradictions this runner found at row 0, each with the default applied in the same turn and the brief's
 * old text kept beside it. The orchestrator confirms or reverses them inside the wave.
 */
export const ROW0_DEFAULTS = Object.freeze([
  Object.freeze({ id: 'split-leg-10', rule: 30,
    was: '§3.6: leg 10 carries 11 beats, line-broken to walk-the-line (515 s of provisional budgets against the 420 s cap)',
    now: 'leg 10: line-broken to resurvey-b9 (6 beats, 250 s); leg 11, from leg 10\'s save: resurvey-b10 to walk-the-line (5 beats, 265 s). The chain is five launches',
    why: '§3.6: "if its blockout budgets pass 420 s it is split into two legs at row 0, not squeezed"' }),
  Object.freeze({ id: 'leg-7-dawn', rule: 30,
    was: '§3.6: leg 7 starts from the save leg 6 wrote, at Oro\'s; that save is at 23:52 (night)',
    now: `leg 7 opens with a rest at the Ninewalls Brazier (26 m from Oro's, lit in that save) until DAWN (${REST_HOURS.dawn}:00, the game's own rest row); it is an opening step, not a beat, so hour three keeps its 34 beats`,
    why: 'the fog bank lies only at dawn and dusk, so fog-edge cannot happen at midnight' }),
  Object.freeze({ id: 'leg-7-budgets', rule: 30,
    was: 'walk-north 110 s (row 0 straight-line arithmetic); rest-to-dawn 40 s',
    now: 'walk-north 156 s (ruling R-M4-12: the page\'s 141.7 s on the built ground + 10 %); rest-to-dawn 17 s (the page\'s 14.8 s + 10 %, the same rule); leg 7 sums to 413 s of 420',
    why: 'with walk-north at 156 s and the opening step left at 40 s the leg would sum to 436 s, over the 420 s cap; the rest is re-measured by the same rule, not squeezed. The orchestrator confirms or reverses it' }),
]);

/**
 * What a leg does before its first beat (a rule-30 default, ROW0_DEFAULTS). Graded like a beat (its event, payload and
 * budget), reported apart from the 34, and counted in the leg's budget sum.
 * @type {Record<number, Beat>}
 */
export const LEG_OPEN = Object.freeze({
  // (rule 29, with R-M4-12) re-measured on the page as walk-north was: 14.8 s at cc1ff9b6 (14.9 s at 0d98329e) x 1.1 = 16.3,
  // so 17 s (was 40 s). With it leg 7 sums to 413 s of the 420 s cap; with the old 40 s it would be 436 s
  7: beat({ id: 'rest-to-dawn', leg: 7, quest: null, events: [{ name: 'brazier-rest', where: { id: 'ninewalls', choice: 'dawn' } }], budgetS: 17,
    place: 'ninewallsBrazier', owner: 'F', needs: ['brazier:ninewalls'], note: 'walk 26 m to the Ninewalls Brazier, sit, REST UNTIL DAWN' }),
});

/** Rule 29: a leg's provisional budgets (its opening step too) against the 420 s cap. A leg over it is split at row 0. */
export function legCheck(leg, beats = beatsOfLeg(leg)) {
  const openS = LEG_OPEN[leg]?.budgetS ?? 0;
  const sumS = beats.reduce((s, b) => s + b.budgetS, 0) + openS;
  const ok = sumS <= LEG_CAP_S;
  return { leg, beats: beats.length, openS, sumS, capS: LEG_CAP_S, ok, frozen: BUDGETS.frozen,
    why: ok ? null : `leg ${leg}: ${sumS} s of budgets against ${LEG_CAP_S} s: split it at row 0 (§3.6), do not squeeze it` };
}

/** Rule 26: does an event's payload match a beat's `where`? Exact values, one-of lists and { min, max } ranges. */
export function payloadMatches(where, payload) {
  if (!where) return true;
  if (!payload || typeof payload !== 'object') return false;
  for (const [k, want] of Object.entries(where)) {
    const got = payload[k];
    if (Array.isArray(want)) { if (!want.includes(got)) return false; }
    else if (want && typeof want === 'object') {
      if (typeof got !== 'number') return false;
      if (want.min != null && got < want.min) return false;
      if (want.max != null && got > want.max) return false;
    } else if (got !== want) return false;
  }
  return true;
}

/**
 * Rule 26: grade one beat from what the page (or the Node play) saw. Never re-derives what the game reports.
 *   seen      { missing: string[], reached: boolean (its quest stage, or true for a world beat), events: [{ name, payload, t }],
 *               tookS: number|null (game seconds from the beat's start to its last required event), driven: boolean,
 *               nodeHp: { plays, lowest } | null }
 */
export function gradeBeat(b, seen) {
  const base = { leg: b.leg, beat: b.id, owner: b.owner, budgetS: b.budgetS, budget: BUDGETS.frozen ? 'frozen' : 'provisional (rule 29)', danger: b.danger ?? null };
  const missing = seen.missing || [];
  if (missing.length) return { ...base, ok: false, why: `not built: ${b.id}`, missing, missingWhat: missing.map((id) => NEEDS[id]?.what ?? id) };
  if (b.danger && !(seen.nodeHp && seen.nodeHp.plays >= NODE_PLAYS && seen.nodeHp.lowest >= HP_FLOOR))
    return { ...base, ok: false, why: `no Node hp row (rule 22): ${b.id} needs ${NODE_PLAYS} seeded plays with lowest hp >= ${HP_FLOOR} first`, missing: [], nodeHp: seen.nodeHp ?? null };
  if (!seen.driven) return { ...base, ok: false, why: `no driver (rule 14): ${b.id}, charged to area ${b.owner}`, missing: [] };
  const evs = seen.events || [];
  const fired = b.events.map((e) => ({ name: e.name, hit: evs.find((x) => x.name === e.name && payloadMatches(e.where, x.payload)) ?? null, sameName: evs.filter((x) => x.name === e.name).length }));
  const absent = fired.filter((f) => !f.hit);
  if (absent.length) return { ...base, ok: false, why: `event not seen (rule 26): ${absent.map((f) => `${f.name}${f.sameName ? ` (fired ${f.sameName}x, payload did not match)` : ''}`).join(', ')}`, missing: [],
    unmatched: absent.flatMap((f) => evs.filter((x) => x.name === f.name).slice(-4).map((x) => ({ name: x.name, payload: x.payload, t: x.t }))) };
  if (!seen.reached) return { ...base, ok: false, why: `stage not reached (rule 26): ${b.quest}:${b.id}`, missing: [] };
  if (seen.tookS == null) return { ...base, ok: false, why: `no clock (rule 26): the beat's game time was not read`, missing: [] };
  if (seen.tookS > b.budgetS) return { ...base, ok: false, why: `over budget: ${seen.tookS} s against ${b.budgetS} s`, tookS: seen.tookS, missing: [], events: fired.map((f) => ({ name: f.name, payload: f.hit.payload })) };
  return { ...base, ok: true, why: null, tookS: seen.tookS, missing: [], events: fired.map((f) => ({ name: f.name, payload: f.hit.payload })) };
}

/** Rule 13: a beat passes only when it passes from BOTH starts it was run from; from its fixture alone it fails. */
export function combineStarts(fromFixture, fromHandoff) {
  if (!fromHandoff) return { ...(fromFixture || {}), ok: false, why: fromFixture?.ok ? 'passes only from its fixture (rule 13): run it from the handoff save' : (fromFixture?.why ?? 'not run') };
  if (!fromFixture) return { ...fromHandoff, starts: 'handoff only' };
  if (fromFixture.ok && fromHandoff.ok) return { ...fromHandoff, starts: 'both' };
  if (fromFixture.ok) return { ...fromHandoff, ok: false, why: `passes only from its fixture (rule 13); from the handoff save: ${fromHandoff.why}` };
  return { ...fromHandoff, ok: false, starts: 'both', why: fromHandoff.why ?? fromFixture.why };
}

/**
 * Rule 26: a fixture is written by the game's save code from a played state, and loaded through CONTINUE in a Node test
 * before any page run (tools/gates/systems/hour-three-fixtures.mjs and its test). Leg 7 has one; the others are refused
 * by name until a run plays the leg before to its end.
 */
export const FIXTURES = Object.freeze({ module: 'tools/gates/systems/hour-three-fixtures.mjs', legs: FIXTURE_LEGS });
export function fixtureStart(leg) {
  return fixture(leg);
}

/**
 * THE DRIVE CONTRACT (rules 13 and 14). DRIVE[beatId] = async (page, K, beat, maxS) -> { ... } (K: slice-hour.mjs keys).
 * Input only: keys held and released, the look turned as a mouse turns it; never a written position, stage or count.
 * Inside `maxS` (the beat's budget x 2) it never gives up on a count: it waits for the world to change or walks to a new
 * place. A driver that throws is "not driven". The page helpers (slice-hour.mjs) are imported only when a driver runs, so
 * Node reads this module without Chrome.
 *
 * Wave 1 fix round: the opening rest (LEG_OPEN 7) has a driver and is run on the page. The three walk beats (walk-north,
 * mistfold, muster) have the shared walk driver, but none has run: each still lacks pieces (its region or site), so the
 * runner stops it at "not built" before any driver is called. Every other beat has no driver (rule 14: charged to the
 * area that builds it).
 */
const sh = () => import('./slice-hour.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(test, ms, every = 250) {
  const t0 = Date.now();
  for (;;) { const v = await test(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(every); }
}
/** E held until what it does is seen (`done`), up to `ms`: a prompt's hold runs in game time. */
async function holdE(K, done, ms = 6000) {
  await K.down('KeyE');
  try { return await waitUntil(done, ms, 80); } finally { await K.up('KeyE'); await sleep(150); }
}
/** In the page: a Brazier, where it stands, and the rest dialog's state. */
function brazierNow(id) {
  const C = window.__CTX__, B = C.braziers, r = B?.byId?.(id), p = C.player.position;
  if (!r) return null;
  const at = r.obj?.position ?? r.at ?? null;
  if (!at) return null;
  return { x: +at.x.toFixed(2), z: +at.z.toFixed(2), obj: !!r.obj, lit: !!B.lit?.has?.(id), d: +Math.hypot(at.x - p.x, at.z - p.z).toFixed(2),
    hour: +C.environment.time.toFixed(3), resting: !!B.resting, busy: !!C.systemsGame?.present?.busy, hp: Math.round(C.player.health ?? 0),
    rows: (() => { try { return (B.dialog?.(id)?.rows || []).map((x) => x.id); } catch { return []; } })() };
}

/**
 * A rest at a Brazier, as a player takes it: walk to it on the nav grid, E held to kindle it if it is cold, E to sit, the
 * dialog's row for `choice` pressed by its number, then wait for her to wake.
 */
const restAt = (id, choice) => async (page, K, b, maxS) => {
  const SH = await sh();
  const t0 = Date.now(), left = () => Math.max(3, maxS - (Date.now() - t0) / 1000);
  const now = () => page.evaluate(brazierNow, id);
  const A = await now();
  if (!A) throw new Error(`no '${id}' Brazier in ctx.braziers`);
  const out = { brazier: id, at: { x: A.x, z: A.z }, before: { d: A.d, hour: A.hour, lit: A.lit } };
  out.walk = await SH.walkPath(page, K, A, 1.6, { maxS: left(), sprint: false });
  out.adopted = !!(await waitUntil(async () => (await now())?.obj, 10000));
  if (!(await now()).lit) out.kindled = !!(await holdE(K, async () => (await now()).lit, 8000));
  out.seated = !!(await holdE(K, async () => (await now()).busy, 5000));
  await sleep(250);
  const s = await now();
  const row = s.rows.indexOf(choice);
  out.rows = s.rows;
  if (row < 0) { out.why = `no '${choice}' row in the dialog (rows: ${s.rows.join(', ') || 'none'})`; await K.tap('Escape'); return out; }
  out.pick = `Digit${row + 1}`;
  await K.tap(out.pick);
  out.woke = !!(await waitUntil(async () => { const x = await now(); return !x.resting && !x.busy; }, Math.min(15000, left() * 1000), 300));
  const e = await now();
  out.after = { hour: e.hour, hp: e.hp };
  return out;
};

/**
 * In the page: the game's nav path from where she stands toward (tx, tz), with a waypoint at least every 8 m. When the
 * nav finds no path that far (at ad835198 it found none from Ninewalls to Mistfold, 546 m), it asks for half the way,
 * then a quarter, ...: the walk goes on from there and asks again.
 */
function navWaypoints(tx, tz) {
  const C = window.__CTX__, N = C.nav, P = C.player.position, V = P.constructor;
  let path = null;
  for (let k = 0; k < 5 && !(path && path.length); k++) {
    const f = 0.5 ** k;
    path = N?.path?.(new V(P.x, 0, P.z), new V(P.x + (tx - P.x) * f, 0, P.z + (tz - P.z) * f));
  }
  if (!path || !path.length) return null;
  const out = []; let last = { x: P.x, z: P.z };
  for (let i = 0; i < path.length; i++) {
    const q = path[i], d = Math.hypot(q.x - last.x, q.z - last.z);
    // long straight legs are cut into 8 m steps, so a straight line between two far points never clips a rock
    for (let k = 1; k * 8 < d; k++) out.push({ x: last.x + ((q.x - last.x) * k * 8) / d, z: last.z + ((q.z - last.z) * k * 8) / d });
    out.push({ x: q.x, z: q.z }); last = q;
  }
  return out;
}

/**
 * (M4, leg 7 on grey) A walk along the game's nav path that does not give up when she sticks: each waypoint gets up to
 * 12 s; if she sticks or the waypoint runs out of time, the path is asked again from where she stands (the DRIVE
 * contract: walk somewhere new inside the budget). At c74b2afb walk-north stuck 3.4 m short of a waypoint in the Malpais
 * for its whole 40 s (slice-hour's walkPath walks straight at waypoints up to ~150 m apart) and failed. `stop()`, when
 * given, ends the walk as soon as it is true.
 */
async function walkRepath(page, K, to, radius, maxS, stop = null) {
  const SH = await sh();
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  const log = { hops: 0, repaths: 0, stuck: [] };
  while (left() > 0) {
    if (stop && (await stop())) return { ...log, ok: true, stopped: true };
    const nav = await page.evaluate(navWaypoints, to.x, to.z);
    // no nav path at all: one 8 m step straight at the place, then ask again
    const pts = nav || [await page.evaluate((tx, tz) => { const p = window.__CTX__.player.position, d = Math.hypot(tx - p.x, tz - p.z) || 1, k = Math.min(1, 8 / d); return { x: p.x + (tx - p.x) * k, z: p.z + (tz - p.z) * k }; }, to.x, to.z)];
    let stuck = false;
    for (const w of pts) {
      // the place itself is reached only when this waypoint is it; otherwise the path ends short and is asked again
      const last = w === pts[pts.length - 1] && Math.hypot(w.x - to.x, w.z - to.z) <= radius;
      const r = await SH.walkTo(page, K, w, last ? radius : 2.2, { maxS: Math.max(1, Math.min(12, left())), sprint: true });
      log.hops++;
      if (stop && (await stop())) return { ...log, ok: true, stopped: true };
      if (r.ok && last) return { ...log, ok: true, d: r.d };
      if (r.ok && w === pts[pts.length - 1]) break;
      if (!r.ok) {
        if (r.why === 'died' || /left play/.test(r.why || '')) return { ...log, ok: false, why: r.why };
        const at = await page.evaluate(() => { const p = window.__CTX__.player.position; return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; });
        log.stuck.push({ ...at, why: r.why });
        stuck = true; break;
      }
    }
    log.repaths++;
    if (!stuck) continue;
    if (log.stuck.length > 8) return { ...log, ok: false, why: 'stuck 9 times' };
  }
  return { ...log, ok: false, why: 'out of time' };
}

/** Has every event the beat waits for fired, with a payload that matches (not just its name: at ad835198 the Holds'
 * own region-enter at Continue stopped walk-north before she took a step)? Only events since `since` (sim time) count. */
const beatFired = (page, b, since) => async () => {
  const evs = await page.evaluate((t0) => window.__h3.events.filter((e) => t0 == null || e.t == null || e.t >= t0), since);
  return b.events.every((w) => evs.some((e) => e.name === w.name && payloadMatches(w.where, e.payload)));
};

/** The walk beats: to the beat's place along the nav grid (asked again when she sticks), up to 5 s for the game's event. */
const walkBeat = (radius) => async (page, K, b, maxS) => {
  const to = PLACES[b.place];
  const since = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null);
  const all = beatFired(page, b, since);
  const walk = await walkRepath(page, K, to, radius, maxS, all);
  const seen = await waitUntil(all, 5000);
  return { walk, seen: !!seen };
};

/**
 * (M4, leg 7 on grey) On toward a place along the game's nav grid, one waypoint at a time (about 8 m apart, as
 * slice-hour's walkPath), and stop as soon as the game has emitted `name`: fog-edge walks on toward Mistfold until the
 * game says she is in the bank, so the next walk beat starts from there.
 */
const walkUntil = (placeKey, shortM = 45) => async (page, K, b, maxS) => {
  const fired = beatFired(page, b, null);
  if (await fired()) return { already: true, seen: true };
  // it stops `shortM` from the place even if the event never comes, so the next walk beat still has its own walk (at
  // 6fa08e4d fog-edge's event never matched, its walk went all the way into Mistfold, and the mistfold beat had no clock)
  const to = PLACES[placeKey];
  const near = async () => (await fired()) || (await page.evaluate((x, z, r) => { const p = window.__CTX__.player.position; return Math.hypot(p.x - x, p.z - z) <= r; }, to.x, to.z, shortM));
  const walk = await walkRepath(page, K, to, shortM, maxS, near);
  return { walk, seen: !!(await waitUntil(fired, 3000)) };
};

/**
 * (M4, area F: "The Harp") In the page: the quest's state for its drivers (src/game/hour3/harp.js report() and its prompts).
 * Read only; the drivers act by keys.
 */
function harpNow() {
  const C = window.__CTX__, H = C.hour3?.harp, p = C.player.position;
  if (!H) return null;
  const r = H.report();
  const ent = (e) => (e ? { x: +e.position.x.toFixed(2), z: +e.position.z.toFixed(2), disabled: !!e.disabled, label: e.label ?? null } : null);
  return { stage: r.stage, reached: r.reached, tuned: r.tuned, pitches: r.pitches, water: r.water, ticks: r.ticks, standIn: r.standIn,
    busy: !!C.systemsGame?.present?.busy, tavo: ent(H.entry.tavo), nesra: ent(H.entry.nesra), winches: (H.entry.winches || []).map(ent),
    at: { x: +p.x.toFixed(2), z: +p.z.toFixed(2) }, prompt: C.interactables?.current?.label ?? null };
}

/**
 * TALK at Tavo or Nesra, as a player does: walk to the prompt (Tavo's follows him on his loop, so the walk is asked again
 * from where he is now), wait until it is the nearest prompt, E held until the scene opens, then the scene played through
 * (slice-hour's playScene: Space a card, the exit station last).
 */
const talkTo = (who) => async (page, K, b, maxS) => {
  const SH = await sh();
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  const out = { who, tries: [] };
  for (let k = 0; k < 6 && left() > 3; k++) {
    const h = await page.evaluate(harpNow);
    const e = h?.[who];
    if (!e) { out.why = `no ${who} prompt (ctx.hour3.harp)`; return out; }
    if (e.disabled && !h.busy) { out.tries.push(`${who}'s prompt is off at stage ${h.stage}`); await sleep(600); continue; }
    out.walk = await walkRepath(page, K, e, 1.3, Math.max(3, left() - 5));
    const label = await waitUntil(async () => { const l = (await page.evaluate(harpNow))?.prompt; return l && new RegExp(who, 'i').test(l) ? l : null; }, 1500, 80);
    out.tries.push(label ?? (await page.evaluate(harpNow))?.prompt ?? null);
    if (!label) continue;
    const open = await holdE(K, async () => (await page.evaluate(harpNow))?.busy, 4000);
    if (!open) continue;
    // (--pictures) the scene's first card, and one further in, as the player reads them
    await sleep(700); await page.__shoot?.(`${b.id}-card1`);
    for (let c = 0; c < 4 && (await page.evaluate(harpNow))?.busy; c++) { await K.tap('Space'); await sleep(300); }
    await sleep(500); await page.__shoot?.(`${b.id}-card5`);
    out.played = await SH.playScene(page, K, 60);
    return out;
  }
  return out;
};

/**
 * A winch tuned by eye, as a player does with the sound off: walk to its bar, E held while the prompt reads SLACK or
 * TIGHT, let go the frame it reads ON THE NOTE (the page is watched every animation frame), and wait while the pawl holds
 * it there for the seam's 1.0 s. A hold that turned past the note is followed by another (the bar turns back).
 */
const winchDrive = (id) => async (page, K, b, maxS) => {
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  const k = Number(id.slice(6)) - 1;
  const out = { id, holds: [], tuned: false };
  const h0 = await page.evaluate(harpNow);
  const e = h0?.winches?.[k];
  if (!e) { out.why = `no prompt at ${id}`; return out; }
  out.walk = await walkRepath(page, K, e, 1.2, Math.max(5, left() - 15));
  const fired = beatFired(page, b, null);
  for (let n = 0; n < 12 && left() > 0; n++) {
    if (await fired()) break;
    const P = (await page.evaluate(harpNow))?.pitches?.[id];
    if (!P) break;
    if (P.tuned) { await waitUntil(fired, 1500); break; }
    if (Math.abs(P.pitch - P.target) <= 10) { await sleep(250); continue; }
    await K.down('KeyE');
    let hit = null;
    try {
      hit = await page.waitForFunction((wid) => { const q = window.__CTX__.hour3?.harp?.report?.().pitches?.[wid]; return q && Math.abs(q.pitch - q.target) <= 10 ? q.pitch : false; },
        { polling: 'raf', timeout: Math.max(1000, Math.min(20000, left() * 1000)) }, id).then((x) => x.jsonValue()).catch(() => null);
    } finally { await K.up('KeyE'); }
    out.holds.push(hit);
    await sleep(120);
  }
  out.tuned = !!(await waitUntil(fired, 3000));
  out.at = (await page.evaluate(harpNow))?.pitches?.[id] ?? null;
  await sleep(400); await page.__shoot?.(`${id}-tuned`);
  return out;
};

/**
 * (M4 build-out 4, area B: its own beat's driver, the smallest change here) A basket ridden as a player rides it: walk to
 * the nearest running basket's landing prompt (src/world/settlements/mistfold-play.js), and by its words: RIDE THE BASKET,
 * E held until she takes the rim; CALL THE BASKET, E held once and wait while THE BASKET IS COMING; then wait for the
 * game's own 'basket:crossed' at the far landing. Read only in the page; the driver acts by keys.
 */
function basketNow() {
  const C = window.__CTX__, M = C.mistfoldPlay, p = C.player.position;
  if (!M) return null;
  return { at: { x: +p.x.toFixed(2), z: +p.z.toFixed(2) }, holding: !!M.h.active, phase: M.h.phase ?? null, rideState: C.player.rideState ?? null,
    prompt: C.interactables?.current?.label ?? null,
    landings: M.entries.baskets.map((e) => ({ basket: e.basket, end: e.end, x: +e.position.x.toFixed(2), z: +e.position.z.toFixed(2), label: e.label, disabled: !!e.disabled,
      d: +Math.hypot(e.position.x - p.x, e.position.z - p.z).toFixed(1) })) };
}
const basketDrive = async (page, K, b, maxS) => {
  const t0 = Date.now(), left = () => maxS - (Date.now() - t0) / 1000;
  const fired = beatFired(page, b, null);
  const out = { tries: [] };
  const n0 = await page.evaluate(basketNow);
  if (!n0) { out.why = 'no Mistfold play (ctx.mistfoldPlay)'; return out; }
  const L = n0.landings.filter((l) => !/STRANDED/.test(l.label)).sort((a, c) => a.d - c.d)[0];
  if (!L) { out.why = 'every basket stranded'; out.labels = n0.landings.map((l) => l.label); return out; }
  out.landing = L;
  out.walk = await walkRepath(page, K, L, 1.0, Math.max(5, left() - 50));
  for (let k = 0; k < 20 && left() > 0; k++) {
    if (await fired()) break;
    const n = await page.evaluate(basketNow);
    if (n.holding) { out.tries.push(`riding (${n.phase})`); await waitUntil(fired, Math.max(1000, left() * 1000), 250); break; }
    const l = n.landings.find((x) => x.basket === L.basket && x.end === L.end);
    out.tries.push(l.label);
    if (/RIDE/.test(l.label)) await holdE(K, async () => (await page.evaluate(basketNow))?.holding, 2500);
    else if (/CALL/.test(l.label)) { await holdE(K, async () => /COMING/.test((await page.evaluate(basketNow))?.landings?.find((x) => x.basket === L.basket && x.end === L.end)?.label ?? ''), 2500); }
    else await waitUntil(async () => /RIDE/.test((await page.evaluate(basketNow))?.landings?.find((x) => x.basket === L.basket && x.end === L.end)?.label ?? ''), Math.min(50000, left() * 1000), 300);
  }
  out.crossed = !!(await fired());
  out.end = await page.evaluate(basketNow);
  return out;
};

/** Wait for the game's own event (no input: the water runs down the tuned cables by itself). */
const waitBeat = async (page, K, b, maxS) => ({ seen: !!(await waitUntil(beatFired(page, b, null), maxS * 1000, 200)) });

/** @type {Record<string, Function>} */
export const DRIVE = Object.freeze({
  'walk-north': walkBeat(4),
  'fog-edge': walkUntil('mistfold'),
  mistfold: walkBeat(8),
  muster: walkBeat(8),
  // (M4, area F) "The Harp" on grey: Tavo, Nesra, Mistfold's Brazier (rest to dusk: leg 8's fog), the winches, the water
  'tavo-harp': talkTo('tavo'),
  nesra: talkTo('nesra'),
  'brazier-mistfold': restAt('mistfold', 'dusk'),
  'winch-1': winchDrive('winch-1'),
  'winch-2': winchDrive('winch-2'),
  'winch-3': winchDrive('winch-3'),
  'winch-4': winchDrive('winch-4'),
  'winch-5': winchDrive('winch-5'),
  'water-returns': waitBeat,
  'mistfold-grows': talkTo('tavo'),
  'basket-cross': basketDrive,
});
/** The opening steps' drivers (LEG_OPEN). @type {Record<string, Function>} */
export const OPEN_DRIVE = Object.freeze({
  'rest-to-dawn': restAt('ninewalls', 'dawn'),
});

/** The skeleton's own row 0 (rule 29): each leg's provisional sum and the straight-line walks they stand on. */
export function plan() {
  const legs = LEGS.map((l) => legCheck(l));
  return { beats: BEATS.length, legs, budgets: BUDGETS, fixtures: FIXTURES, drivers: Object.keys(DRIVE), openSteps: Object.values(LEG_OPEN).map((o) => o.id),
    row0Defaults: ROW0_DEFAULTS.map((d) => d.id), places: PLACES };
}

/* ------------------------------------------------------------------ the page (only when run as a script) */

const isMain = (() => { try { return import.meta.url === pathToFileURL(process.argv[1] || '').href; } catch { return false; } })();

/** In the page, before boot: every event the game emits that a beat waits for, and every refusal, with its payload. */
function installEvents(names) {
  const W = (window.__h3 = { events: [], refusals: [], bound: false });
  const want = new Set(names);
  const bind = () => {
    const ev = window.__CTX__?.events;
    if (W.bound || !ev?.emit) { if (!W.bound) setTimeout(bind, 50); return; }
    W.bound = true;
    const emit = ev.emit.bind(ev);
    ev.emit = (name, payload, ...rest) => {
      try {
        const t = window.__CTX__?.engine?.simTime ?? null;
        let p = null; try { p = payload == null ? null : JSON.parse(JSON.stringify(payload)); } catch { p = { unreadable: true }; }
        if (want.has(name) && W.events.length < 2000) W.events.push({ name, payload: p, t });
        if (/refused$/.test(String(name)) && W.refusals.length < 500) W.refusals.push({ name, payload: p, t });
      } catch { /* the record never stops the game */ }
      return emit(name, payload, ...rest);
    };
  };
  bind();
}

/** In the page: what it holds for one beat (serialised; no closure). */
function beatProbe(b, needs) {
  const C = window.__CTX__, P = C.player, M = C.machines, E = C.environment;
  const missing = [], grey = [];
  const test = (src) => { try { return !!new Function('C', 'P', 'M', 'E', `return (${src});`)(C, P, M, E); } catch { return false; } };
  for (const [id, src, greySrc] of needs) {
    if (test(src)) continue;
    if (greySrc && test(greySrc)) grey.push(id); else missing.push(id);
  }
  let reached = !b.quest;
  if (b.quest) { try { reached = !!C.quests?.[b.quest]?.report?.().reached?.includes(b.id); } catch { reached = false; } }
  const p = P.position, R = C.engine?.regionStatus?.();
  return { missing, grey, reached, hp: Math.round(P.health ?? 0), hour: +(E?.time ?? 0).toFixed(2), weather: E?.weather ?? null,
    at: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }, region: R?.current ?? null };
}

async function main() {
  const [{ default: puppeteer }] = await Promise.all([import('puppeteer')]);
  const { RUNS, assertOutsideRepo } = await import('../../frames/paths.mjs');
  const { guardPort, profileDir, disposeProfile, installProfileCleanup } = await import('../../chrome-profile.mjs');
  const { takeMachineSlot, releaseMachineSlot } = await import('../../chrome-slot.mjs');
  const { nodePlays } = await import('./hour-three-play.mjs');

  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  const args = process.argv.slice(2);
  const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  if (args.includes('--plan')) { console.log(JSON.stringify(plan(), null, 1)); return; }
  // rule 13: --combine <fixture run's report.json> <handoff run's report.json> grades each beat on both starts
  if (args.includes('--combine')) {
    const i = args.indexOf('--combine'), [fa, ha] = [args[i + 1], args[i + 2]].map((f) => JSON.parse(readFileSync(f, 'utf8')));
    const rows = (r) => Object.fromEntries((r.legs || []).flatMap((l) => l.beats || []).map((b) => [b.beat, b]));
    const F = rows(fa), H = rows(ha);
    const out = BEATS.map((b) => ({ beat: b.id, ...combineStarts(F[b.id] ?? null, H[b.id] ?? null) }));
    for (const r of out) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.beat ?? '?'}: ${r.why ?? ''}`);
    console.log(`${out.filter((r) => r.ok).length}/${BEATS.length} on both starts`);
    return;
  }
  const PORT = guardPort(flag('--port'));
  if (PORT === 5173) throw new Error('5173 is never used');
  const RUN_LEGS = (flag('--legs', LEGS.join(',')) || '').split(',').map((s) => Number(s.trim())).filter((n) => LEGS.includes(n));
  const LABEL = flag('--label', 'hour-three');
  const HANDOFF = flag('--handoff');
  const CHAIN = args.includes('--chain');
  const FIXTURE = args.includes('--fixture');
  // (M4) --blockout: the page boots with ?blockout=1 (the grey Cloudline and Flank, and hour three's grey stand-ins)
  const BLOCKOUT = args.includes('--blockout');
  // (M4, area F) --pictures: a JPEG at each beat's end and inside each talk scene, into <run>/pictures (never the repo)
  const PICTURES = args.includes('--pictures');
  const log = (...a) => console.log(`[hour-three ${new Date().toISOString().slice(11, 19)}]`, ...a);
  const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return '?'; } };
  const commit = git('rev-parse', '--short', 'HEAD');
  const dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const runDir = path.join(RUNS, `${stamp}-${commit}-${LABEL}`);
  assertOutsideRepo(runDir, REPO);
  const portOpen = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });

  /** --handoff: the end record each leg left in an earlier run (hour two's report gives leg 6's, for leg 7) */
  const handoffs = (() => {
    if (!HANDOFF) return {};
    if (!existsSync(HANDOFF)) throw new Error(`--handoff ${HANDOFF}: no such report`);
    const r = JSON.parse(readFileSync(HANDOFF, 'utf8'));
    return Object.fromEntries((r.legs || []).filter((l) => l.endRecordFull).map((l) => [l.leg, l.endRecordFull]));
  })();

  const report = { row: 'A-hour-three', wave: 1, commit, dirty, tree: REPO, port: PORT, handoff: HANDOFF, chain: CHAIN, fixture: FIXTURE, blockout: BLOCKOUT,
    startedAt: new Date().toISOString(), plan: plan(), legs: [], beats: null };
  const eventNames = [...new Set([...BEATS, ...Object.values(LEG_OPEN)].flatMap((b) => b.events.map((e) => e.name)))];
  const SH = await sh();

  async function boot(page, rec) {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__CTX__?.state === 'title' && !!window.__CTX__?.progression?.saves?.store, { timeout: 180000, polling: 200 });
    const wrote = await page.evaluate((r) => { const st = window.__CTX__.progression.saves.store; st.setActive(1); return st.write(r); }, rec);
    if (!wrote?.ok) throw new Error(`start record not written: ${JSON.stringify(wrote)}`);
    await page.goto('about:blank', { waitUntil: 'load', timeout: 30000 });
    await page.goto(`http://127.0.0.1:${PORT}/${BLOCKOUT ? '?blockout=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__CTX__?.state === 'title' && window.__CTX__?.menus?.titleStage === 'press', { timeout: 180000, polling: 100 });
    await sleep(500);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__CTX__?.menus?.titleStage === 'menu', { timeout: 60000, polling: 50 });
    await sleep(300);
    const cont = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.mn-title-item')].find((x) => /CONTINUE/.test(x.textContent));
      if (!b || b.disabled) return 'no CONTINUE on the title';
      b.click();
      const go = document.querySelector('.gs-slot.cont .gs-slot-go');
      if (!go) return 'no marked slot card';
      go.click();
      return null;
    });
    if (cont) throw new Error(`continue: ${cont}`);
    await page.waitForFunction(() => window.__CTX__?.state === 'playing', { timeout: 60000, polling: 50 });
    await page.waitForFunction(() => { const L = document.getElementById('loading'); return !L || L.classList.contains('hidden'); }, { timeout: 60000, polling: 100 }).catch(() => {});
    await settle(page);
  }

  /**
   * (M4, area F, the judge's FIX LIST 1) After CONTINUE the page can load once more by itself (Vite's first-run dependency
   * step, or the game's own reload after a lost WebGL context), and the leg then died with "detached Frame". The page is
   * settled when it has kept the same document, in play, for SETTLE_S seconds on end; a new document inside that window
   * throws a reload error (the leg is then booted once more: RETRY below).
   */
  async function settle(page) {
    const origin = () => page.evaluate(() => (window.__CTX__?.state === 'playing' ? performance.timeOrigin : null));
    const first = await origin();
    if (first == null) throw new Error('reload: not in play after CONTINUE');
    for (let t = 0; t < SETTLE_S * 4; t++) {
      await sleep(250);
      const now = await origin().catch((e) => { throw new Error(`reload: ${String(e).slice(0, 120)}`); });
      if (now !== first) throw new Error(`reload: the page loaded again ${((t + 1) / 4).toFixed(1)} s after CONTINUE`);
    }
  }

  async function runLeg(leg, startRec, startName, nodeHp) {
    const L = { leg, from: startName, beats: [], console: [], error: null };
    let vite = null, browser = null, profile = null, slotTaken = false, awake = null;
    const t0 = Date.now();
    try {
      if (await portOpen(PORT)) throw new Error(`port ${PORT} already in use`);
      const slot = await takeMachineSlot({ who: `int m4 hour-three leg ${leg} ${PORT}`, waitS: 3600, log });
      if (!slot.ok) throw new Error(slot.why);
      slotTaken = true;
      L.slotWaitS = Math.round((Date.now() - t0) / 1000);
      // rule 32: the display stays awake for this launch only
      try { awake = spawn('caffeinate', ['-d', '-i', '-s', '-w', String(process.pid)], { stdio: 'ignore' }); } catch { awake = null; }
      vite = spawn('nice', ['-n', '10', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: REPO, stdio: 'ignore', detached: true });
      for (let i = 0; i < 240 && !(await portOpen(PORT)); i++) await sleep(250);
      if (!(await portOpen(PORT))) throw new Error(`vite did not open ${PORT}`);
      installProfileCleanup();
      profile = profileDir(PORT);
      browser = await puppeteer.launch({ headless: 'new', userDataDir: profile, protocolTimeout: 240000,
        args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940',
          '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
      // (M4, area F, FIX LIST 1) one more boot from the same save if the page detached or loaded again under the leg
      let livePage = null;
      const attempt = async () => {
      const page = await browser.newPage();
      livePage = page;
      await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
      page.on('console', (m) => { if (m.type() === 'error') L.console.push(m.text().slice(0, 300)); });
      page.on('pageerror', (e) => L.console.push(`pageerror: ${String(e).slice(0, 300)}`));
      await page.evaluateOnNewDocument(installEvents, eventNames);
      L.pictures = [];
      page.__shoot = async (name) => {
        if (!PICTURES) return;
        try {
          const dir = path.join(runDir, 'pictures'); mkdirSync(dir, { recursive: true });
          const f = path.join(dir, `leg${leg}-${String(L.pictures.length).padStart(2, '0')}-${name}.jpg`);
          await page.screenshot({ path: f, type: 'jpeg', quality: 82 });
          L.pictures.push(path.basename(f));
        } catch (e) { L.pictures.push(`failed ${name}: ${String(e).slice(0, 80)}`); }
      };
      await boot(page, { ...startRec, savedAt: Date.now() });
      L.start = await page.evaluate(() => { const C = window.__CTX__, p = C.player.position; return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), hp: Math.round(C.player.health ?? 0), hour: +C.environment.time.toFixed(3), weather: C.environment.weather, region: C.engine.regionStatus?.()?.current ?? null }; });
      log(`leg ${leg} continued at (${L.start.x}, ${L.start.z}), hour ${L.start.hour}, ${L.start.weather}, region ${L.start.region}`);
      const K = SH.keys(page);
      /** One step (the opening or a beat): its pieces probed, its driver run if it may be, then graded (rule 26). */
      const step = async (b, drive) => {
        const needs = b.needs.map((id) => [id, NEEDS[id].probe, BLOCKOUT ? NEEDS[id].grey ?? null : null]);
        const pr = await page.evaluate(beatProbe, { id: b.id, quest: b.quest }, needs);
        let driven = false, tookS = null, drove = null;
        if (!pr.missing.length && drive && (!b.danger || (nodeHp[b.id]?.lowest ?? -1) >= HP_FLOOR)) {
          const s0 = await page.evaluate(() => window.__CTX__.engine?.simTime ?? null);
          drove = await drive(page, K, b, b.budgetS * 2).catch((e) => ({ error: String(e).slice(0, 200) }));
          driven = !drove?.error;
          const last = await page.evaluate((names) => { const E = window.__h3.events.filter((e) => names.includes(e.name)); return E.length ? E[E.length - 1].t : null; }, b.events.map((e) => e.name));
          if (s0 != null && last != null && last >= s0) tookS = +(last - s0).toFixed(1);
        }
        const events = await page.evaluate(() => window.__h3.events.slice());
        // (M4, area F fix round) the stage is read AFTER the drive: read before it, a beat whose drive reaches its stage
        // (every winch at 0a51eeb1, run 20261212T093552Z) failed 'stage not reached'
        const after = await page.evaluate(beatProbe, { id: b.id, quest: b.quest }, []);
        const g = gradeBeat(b, { missing: pr.missing, reached: pr.reached || after.reached, events, tookS, driven, nodeHp: nodeHp[b.id] ?? null });
        const row = { ...g, ...(pr.grey.length ? { grey: pr.grey } : {}), hp: after.hp, hour: after.hour, weather: after.weather, at: after.at, region: after.region, drove };
        if (drove) await page.__shoot(`${b.id}-end`);
        // (M4, area F) F89, the Harp read on the HUD: the field note with its ticks, the moment the last winch's tick lights
        // (the note hides after 26 s with no change, so at the leg's end it had faded to 0.12)
        if (b.id === 'winch-5' && drove) {
          await page.__shoot('F89-fieldnote');
          L.fieldNote = await page.evaluate(() => { const t = document.querySelector('.cal-track'); return t ? { text: t.innerText.slice(0, 300), opacity: +getComputedStyle(t).opacity } : null; }).catch(() => null);
        }
        log(`leg ${leg} ${b.id}: ${row.ok ? 'PASS' : 'FAIL'}${row.grey ? ' ON GREY' : ''} hp ${row.hp} hour ${row.hour}${row.tookS != null ? ` ${row.tookS} s of ${b.budgetS}` : ''} (${row.why ?? ''}${row.missing?.length ? `; missing ${row.missing.join(', ')}` : ''})`);
        return row;
      };
      if (LEG_OPEN[leg]) L.open = await step(LEG_OPEN[leg], OPEN_DRIVE[LEG_OPEN[leg].id]);
      for (const b of beatsOfLeg(leg)) L.beats.push(await step(b, DRIVE[b.id]));
      // (M4) the game time each step that played took, against the leg's budget sum (rule 29: 420 s cap)
      const played = [L.open, ...L.beats].filter((r) => r && Number.isFinite(r.tookS));
      L.time = { steps: Object.fromEntries(played.map((r) => [r.beat, r.tookS])), sumS: +played.reduce((a, r) => a + r.tookS, 0).toFixed(1),
        legBudgetS: legCheck(leg).sumS, playedBudgetS: played.reduce((a, r) => a + r.budgetS, 0) };
      log(`leg ${leg} time: ${L.time.sumS} s of game time over ${played.length} steps that played (their budgets ${L.time.playedBudgetS} s; the leg's ${L.time.legBudgetS} s)`);
      L.refusals = await page.evaluate(() => window.__h3.refusals.slice(0, 100));
      L.endRecordFull = await page.evaluate(() => { const S = window.__CTX__.progression.saves.store, n = S.continueSlot(); return n ? S.latest(n) : null; }).catch(() => null);
      L.end = await page.evaluate(() => ({ systemErrors: (window.__GAME__?.systemErrors || []).map((e) => `${e.key}: ${e.message}`).slice(0, 8), state: window.__CTX__.state }));
      };
      for (let n = 1; ; n++) {
        try { await attempt(); break; } catch (e) {
          const msg = String(e?.message || e);
          if (n >= 2 || !RETRY_ON.test(msg)) throw e;
          L.retried = { after: msg.slice(0, 300), beatsLost: [L.open, ...L.beats].filter(Boolean).map((r) => r.beat) };
          log(`leg ${leg}: ${msg.slice(0, 160)}; booting once more from the same save`);
          try { await livePage?.close(); } catch { /* */ }
          L.beats = []; L.open = undefined; L.console.push(`retry after: ${msg.slice(0, 200)}`);
          await sleep(3000);
        }
      }
    } catch (e) {
      L.error = String(e?.stack || e).slice(0, 1200);
      log(`leg ${leg} error: ${L.error.slice(0, 300)}`);
    } finally {
      // (M4, area F) Chrome time is counted from the slot taken; a leg that never got the slot ran no Chrome (the judge:
      // 3601 s of slot wait was reported as Chrome time)
      if (!slotTaken) { L.slotWaitS = Math.round((Date.now() - t0) / 1000); L.chromeSeconds = 0; }
      else L.chromeSeconds = Math.round((Date.now() - t0) / 1000) - L.slotWaitS;
      L.ran = [L.open, ...L.beats].some((r) => r && (r.driven || r.tookS != null || r.drove));
      try { await browser?.close(); } catch { /* */ }
      if (profile) disposeProfile(profile);
      if (vite) { try { process.kill(-vite.pid, 'SIGTERM'); } catch { /* */ } }
      if (awake) { try { awake.kill('SIGTERM'); } catch { /* */ } }
      if (slotTaken) releaseMachineSlot(log);
    }
    for (const b of beatsOfLeg(leg)) if (!L.beats.some((x) => x.beat === b.id)) L.beats.push({ leg, beat: b.id, owner: b.owner, ok: false, why: L.error ? `not run: the leg stopped (${L.error.slice(0, 100)})` : 'not run' });
    L.passed = `${L.beats.filter((b) => b.ok).length}/${beatsOfLeg(leg).length}`;
    return L;
  }

  mkdirSync(runDir, { recursive: true });
  // (M4 runners) A-late-programs in every leg, or no run: the preload is loaded before the first launch (late-check.mjs)
  const { armLateCheck, gradeLate, lateLine } = await import('./late-check.mjs');
  const lateArm = await armLateCheck({ dir: path.join(runDir, 'late-programs') });
  if (!lateArm.ok) { log(`REFUSED: ${lateArm.why}`); process.exitCode = 2; return; }
  log(`late-shader check: ${lateArm.how}, every leg, into ${lateArm.dir}`);
  report.lateCheck = { dir: lateArm.dir, how: lateArm.how };
  const legWindows = [];
  try {
    let carry = null;
    for (const leg of RUN_LEGS) {
      const lc = legCheck(leg);
      // rule 22: the leg's Node plays run first (no Chrome); a danger beat is driven only once its hp row passes
      const np = nodePlays(leg, NODE_PLAYS);
      const nodeHp = Object.fromEntries(np.beats.filter((x) => x.danger).map((x) => [x.beat, x.hp]));
      let start = null, name = null;
      if (FIXTURE && !(CHAIN && carry && !FIXTURE_LEGS.includes(leg))) {
        const f = fixtureStart(leg);
        if (!f.ok) { report.legs.push({ leg, from: 'fixture', legCheck: lc, nodePlays: np.summary, error: f.why, beats: beatsOfLeg(leg).map((b) => ({ leg, beat: b.id, owner: b.owner, ok: false, why: `not run: ${f.why}` })), passed: `0/${beatsOfLeg(leg).length}` }); continue; }
        start = f.record; name = `leg ${leg}'s fixture (${f.from.run}, leg ${f.from.leg}'s end save)`;
      }
      if (start) { /* the fixture */ }
      else if (CHAIN && carry) { start = carry; name = `the record leg ${leg - 1} left in this run`; }
      else if (HANDOFF && handoffs[leg - 1]) { start = handoffs[leg - 1]; name = `the record leg ${leg - 1} left in ${HANDOFF}`; }
      else { report.legs.push({ leg, from: 'handoff', legCheck: lc, nodePlays: np.summary, error: `no handoff save for leg ${leg} (rule 13): pass --handoff <report.json> with leg ${leg - 1}'s end record, or --chain`, beats: beatsOfLeg(leg).map((b) => ({ leg, beat: b.id, owner: b.owner, ok: false, why: 'not run: no handoff save' })), passed: `0/${beatsOfLeg(leg).length}` }); continue; }
      log(`leg ${leg} from ${name}`);
      const win = { leg, from: new Date().toISOString(), to: null };
      legWindows.push(win);
      const L = await runLeg(leg, start, name, nodeHp);
      win.to = new Date().toISOString();
      // (M4, area F) A-late-programs grades only legs that played a step: a leg that died before its first step is 'not
      // run', so a run with no leg played is 'no leg ran', never a PASS (the judge: run 20261212T075650Z read PASS)
      win.ran = !!L.ran;
      L.legCheck = lc;
      L.nodePlays = np.summary;
      carry = L.endRecordFull ?? null;
      report.legs.push(L);
      writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
    }
  } finally {
    const all = report.legs.flatMap((l) => l.beats || []);
    report.beats = `${all.filter((b) => b.ok).length}/${BEATS.filter((b) => RUN_LEGS.includes(b.leg)).length}`;
    report.chromeSeconds = report.legs.reduce((s, l) => s + (l.chromeSeconds || 0), 0);
    report.endedAt = new Date().toISOString();
    for (const w of legWindows) w.to ||= new Date().toISOString();
    report.latePrograms = legWindows.length ? gradeLate({ dir: lateArm.dir, legs: legWindows }) : null;
    writeFileSync(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
    log(`report: ${path.join(runDir, 'report.json')}`);
    for (const l of report.legs) log(`leg ${l.leg}: ${l.passed}${l.error ? ` (${l.error.slice(0, 140)})` : ''}`);
    log(`beats ${report.beats}; ${report.chromeSeconds} s of Chrome`);
    if (report.latePrograms) log(lateLine(report.latePrograms));
  }
  // rule 25: a tool still alive 30 s after it let go of its slot has failed, and says so
  setTimeout(() => { console.error('[hour-three] FAIL: still alive 30 s after its Chrome slot was released (rule 25)'); process.exit(3); }, 30000).unref();
}

// not awaited at the top: main() imports hour-three-play.mjs, which imports this module, and a top-level await here would
// leave that import waiting on itself
if (isMain) main().catch((e) => { console.error(e); process.exitCode = 1; });
