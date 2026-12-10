// @ts-check
/**
 * Tier 0: which logic tests read the wall clock, and so which run alone (R-M4-62).
 *
 * The node --test pool runs ~150 files at once on every core. A test whose result depends on how much real time
 * passes (it times work, or races a real timer against work) can fail there and pass alone: "seal volley pace"
 * failed 3 of 3 times in the full run from 19ec5b7f on, with the heavier cloth tests beside it. So:
 *   - a test file that reads the wall clock (performance.now(), Date.now(), process.hrtime, setInterval, or a
 *     setTimeout with a delay other than 0) runs ALONE, after the pool, one file at a time;
 *   - unless it is listed below as `pool`, with the number of clock reads it had when it was looked at and why its
 *     result does not depend on the clock. If the number of reads changes, it runs alone again until it is
 *     looked at anew (a new or changed timing never runs in the pool unseen);
 *   - better still, a test is moved to game time (the seal volley pace test, f7afaaab).
 * (M4 w17 fix round) THE HELPERS TOO. Every module under tools/ that a test file imports, directly or through another
 * (static imports and dynamic imports of a literal path), is read the same way. A test file that imports a helper
 * that reads the wall clock runs alone, unless the helper is listed in CLOCK_HELPERS with the reads it has now AND
 * that test file is among those it was looked at for (a new test that starts using the hour runner runs alone until
 * someone looks at how it uses it). Game code under src/ that a test imports is counted and named in a note, not
 * graded: much of it stamps times for its own logs and timers, and it is not classed here (BACKLOG).
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { scanJs } from './lib/scanjs.mjs';
import { parseImports } from './imports.mjs';

/**
 * Test files that read the wall clock but run in the pool: { reads: the count clockReads() gave, why }.
 * @type {Record<string, { run: 'pool'|'serial', reads: number, why: string }>}
 */
export const CLOCK_TESTS = {
  'src/world/cloudline/dressing.test.mjs': { run: 'pool', reads: 2, why: 'times one build for a log line; nothing is asserted on the time' },
  'tools/build/recipes/npc/holds-routines.test.mjs': { run: 'pool', reads: 2, why: 'the walk grid\'s build time is reported (gridMs), never asserted' },
  'tools/gates/audio/late-bank.test.mjs': { run: 'pool', reads: 2, why: 'a 1 ms wait in the stand-in fetch only orders a one-at-a-time queue; controlAt is a stamp' },
  'tools/gates/audio/m3-audio.test.mjs': { run: 'pool', reads: 4, why: 'waits 10-30 ms for region loads whose stand-in fetch and decode resolve on promises alone (no timer in the chain), so they are done first however slow the machine' },
  'tools/gates/instruments/m3/follow.test.mjs': { run: 'pool', reads: 2, why: 'the route finder\'s time per call is reported (wayMs), never asserted' },
  'tools/gates/systems/frame-cause.test.mjs': { run: 'pool', reads: 3, why: 'a 12 ms busy wait is timed as >= 10 ms (a slow machine only makes it longer); the hook\'s 500 ms timer is set before the test\'s 700 ms one, so it always fires first' },
  'tools/gates/systems/regions.test.mjs': { run: 'pool', reads: 2, why: 'timers of 10-30 ms against bounds of 1-2 s, set in that order: the order is fixed by their due times' },
  'tools/perf/skin-exact.test.mjs': { run: 'pool', reads: 2, why: 'times the skinning only under --bench, which Tier 0 does not pass' },
};

const HOUR_TESTS = ['tools/gates/systems/first-hour-drivers.test.mjs', 'tools/gates/systems/hour-three-fixtures.test.mjs', 'tools/gates/systems/hour-three.test.mjs'];
const CHROME_HELPER_TESTS = [...HOUR_TESTS, 'tools/world/fauna.test.mjs'];

/**
 * Helpers under tools/ that read the wall clock, looked at (M4 w17 fix round, at 09d62cde) for the test files listed:
 * { reads: the count clockReads() gave, tests: the test files whose use of it was looked at, why }.
 * @type {Record<string, { reads: number, tests: string[], why: string }>}
 */
export const CLOCK_HELPERS = {
  'tools/gates/systems/slice-hour.mjs': { reads: 56, tests: HOUR_TESTS, why: 'the hour runner: its Chrome legs time waits on the wall clock. first-hour-drivers.test drives walkTo / walkPath on a fake page that moves her 4 m a probe read, 120 ms apart: a walk of 2-6 s against maxS 60 (10x), and the 4 s no-progress guard only taps Space (it cannot fail the walk before 12 taps); the hour-three tests use its tables only' },
  'tools/gates/systems/hour-three.mjs': { reads: 13, tests: HOUR_TESTS.slice(1), why: 'every read is in its Chrome runner (waitUntil, walkRepath, main and its 30 s exit guard); the tests use its tables and pure checks (BEATS, legCheck, payloadMatches, fixtureStart)' },
  'tools/gates/systems/kit-probe-page.mjs': { reads: 2, tests: HOUR_TESTS, why: 'runKit stamps each live row\'s seconds for the report; Chrome only, not called here' },
  'tools/frames/page.mjs': { reads: 7, tests: HOUR_TESTS, why: 'the film page driver\'s waits and timeouts; Chrome only, imported through the hour runner and not called here' },
  'tools/reach/pad-driver.mjs': { reads: 3, tests: HOUR_TESTS, why: 'in-page pad stand-in (a time stamp on each press) and a sleep for the Chrome legs; not called here' },
  'tools/chrome-slot.mjs': { reads: 5, tests: CHROME_HELPER_TESTS, why: 'the Chrome slot wait (rule 25); imported through the runners, never called by these tests' },
  'tools/chrome-profile.mjs': { reads: 2, tests: CHROME_HELPER_TESTS, why: 'the Chrome profile\'s age check and a 250 ms poll while Chrome starts; never called by these tests' },
  'tools/world/fauna-page.mjs': { reads: 11, tests: ['tools/world/fauna.test.mjs'], why: 'loaded only under --page (fauna-rows.mjs); the test runs runNode, which never imports it' },
  'tools/frames/stagings/m3-kite.mjs': { reads: 7, tests: ['tools/gates/kite/flight-law.test.mjs'], why: 'the test reads its constants (F51_AT, FRAMES); the timed waits are in-page staging code it does not run' },
  'tools/build/pipeline/ktx2.mjs': { reads: 2, tests: ['tools/world/malpais-look.test.mjs'], why: 'the build\'s seconds in its log line, never asserted' },
  'tools/gates/audio/build-bank.mjs': { reads: 2, tests: ['tools/gates/audio/hour-audio.test.mjs', 'tools/gates/audio/m3-audio.test.mjs', 'tools/gates/audio/slice-audio.test.mjs'], why: 'the bank build\'s seconds in its report, never asserted' },
  'tools/gates/audio/hour-walk.mjs': { reads: 2, tests: ['tools/gates/audio/m3-audio.test.mjs'], why: 'the walk\'s ms in its result, never asserted' },
  'tools/gates/audio/slice-walk.mjs': { reads: 2, tests: ['tools/gates/audio/m3-audio.test.mjs'], why: 'the walk\'s ms in its result, never asserted' },
  'tools/gates/systems/frame-cause.mjs': { reads: 4, tests: ['tools/gates/systems/frame-cause.test.mjs'], why: 'the in-page hook times each wrapped call (a busy wait can only measure longer) and retries its wrap every 500 ms, set before the test\'s 700 ms timer (see CLOCK_TESTS)' },
  'tools/tier0/budgets.mjs': { reads: 6, tests: ['tools/gates/audio/late-bank.test.mjs', 'tools/gates/instruments/m3/live.test.mjs', 'tools/perf/region-hitch-resident.test.mjs', 'tools/tier0/test/glb-ledger.test.mjs'], why: 'each check\'s ms for the Tier 0 report, never asserted' },
  'tools/tier0/imports.mjs': { reads: 2, tests: ['tools/tier0/test/scan-imports.test.mjs', 'tools/tier0/test/clock.test.mjs'], why: 'the check\'s ms for the Tier 0 report (clock.test reaches it through clock.mjs, for parseImports only)' },
  'tools/tier0/namelint.mjs': { reads: 3, tests: ['tools/tier0/test/words.test.mjs'], why: 'the check\'s ms for the Tier 0 report' },
  'tools/tier0/tests.mjs': { reads: 6, tests: ['tools/tier0/test/clock.test.mjs'], why: 'phase ms for the report, and the time limit (900 s by default; clock.test runs scratch repos of 2 quick files against it, and the run it stops on purpose is a test that never ends against 5 s)' },
};

/**
 * The modules under `root` a file imports, directly or through others: relative static imports and dynamic imports of
 * a literal relative path (a root-absolute '/src/...' import is page code: Node never runs it). Repo-relative paths.
 * @param {string} root @param {string} file repo-relative
 */
export function importClosure(root, file) {
  const seen = new Set([file]), out = [], q = [file];
  while (q.length) {
    const cur = /** @type {string} */ (q.shift());
    let src;
    try { src = readFileSync(path.join(root, cur), 'utf8'); } catch { continue; }
    for (const im of parseImports(src)) {
      if (!im.spec.startsWith('.')) continue;
      const t = path.posix.normalize(path.posix.join(path.posix.dirname(cur), im.spec));
      if (seen.has(t) || !/\.m?js$/.test(t)) continue;
      const abs = path.join(root, t);
      if (!existsSync(abs) || !statSync(abs).isFile()) continue;
      seen.add(t); out.push(t); q.push(t);
    }
  }
  return out;
}

const READ_RE = /\bperformance\s*\.\s*now\s*\(|\bDate\s*\.\s*now\s*\(|\bprocess\s*\.\s*hrtime\b|\bsetInterval\s*\(|\bsetTimeout\s*\(/g;

/**
 * The last top-level argument of the call whose `(` is at `open`, as text ('' when there is one argument or none).
 * @param {string} s @param {number} open
 */
function delayArg(s, open) {
  let depth = 0, start = open + 1, args = 0, last = '';
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      depth--;
      if (depth === 0) { last = s.slice(start, i).trim(); args++; break; }
    } else if (c === ',' && depth === 1) { args++; start = i + 1; }
  }
  return args > 1 ? last : '';
}

/**
 * The wall-clock reads in a test file's own code: [{ line, what }]. A setTimeout with no delay or a delay of 0 is a
 * yield to the event loop, not a timing, and is left out; so is an assignment such as `performance.now = () => t`
 * (a test's own clock).
 * @param {string} src
 */
export function clockReads(src) {
  // comments and strings (a test's page code, a message) blanked, keeping line numbers
  const s = scanJs(src).map((g) => (g.ctx === 'code' ? g.text : g.text.replace(/[^\n]/g, ' '))).join('');
  /** @type {{ line: number, what: string }[]} */
  const out = [];
  for (const m of s.matchAll(READ_RE)) {
    const at = /** @type {number} */ (m.index);
    let what = m[0].replace(/\s+/g, '').replace(/\($/, '');
    if (what === 'setTimeout') {
      const d = delayArg(s, at + m[0].length - 1);
      if (d === '' || /^0+$/.test(d)) continue;
    }
    out.push({ line: s.slice(0, at).split('\n').length, what });
  }
  return out;
}

/**
 * Splits the test files into the parallel pool and the files that run alone after it.
 * @param {string} root
 * @param {string[]} files repo-relative
 * @param {Record<string, { run: 'pool'|'serial', reads: number, why: string }>} [known]
 */
export function planTests(root, files, known = CLOCK_TESTS, helpers = CLOCK_HELPERS) {
  /** @type {string[]} */
  const pool = [];
  /** @type {{ file: string, why: string }[]} */
  const serial = [];
  /** @type {string[]} */
  const notes = [];
  /** @type {Map<string, number>} reads per helper file, read once */
  const helperReads = new Map();
  const readsOf = (/** @type {string} */ h) => {
    if (!helperReads.has(h)) helperReads.set(h, clockReads(readFileSync(path.join(root, h), 'utf8')).length);
    return /** @type {number} */ (helperReads.get(h));
  };
  /** @type {Set<string>} game code with clock reads that some test imports (not graded) */
  const srcClock = new Set();
  /** @type {Set<string>} helpers classed and used as classed */
  const helpersUsed = new Set();
  for (const f of files) {
    const reads = clockReads(readFileSync(path.join(root, f), 'utf8'));
    // the helpers it imports that read the clock and are not classed for this test (or have changed since)
    const unseen = [];
    for (const h of importClosure(root, f)) {
      if (/\.test\.m?js$/.test(h)) continue;
      const n = readsOf(h);
      if (!n) continue;
      if (!h.startsWith('tools/')) { srcClock.add(h); continue; }
      const k = helpers[h];
      if (k && k.reads === n && k.tests.includes(f)) { helpersUsed.add(h); continue; }
      unseen.push(k
        ? (k.reads !== n ? `${h} (${n} clock reads now, ${k.reads} when it was classed)` : `${h} (${n} clock reads; classed, but not for this test)`)
        : `${h} (${n} clock reads, not classed)`);
    }
    const helperWhy = unseen.length ? `imports ${unseen.join('; ')}: alone until tools/tier0/clock.mjs CLOCK_HELPERS lists it for this test` : '';
    if (!reads.length) {
      if (!unseen.length) { pool.push(f); continue; }
      serial.push({ file: f, why: helperWhy });
      notes.push(`${f} ${helperWhy}`);
      continue;
    }
    const k = known[f];
    const where = reads.slice(0, 6).map((r) => `${r.what} line ${r.line}`).join(', ') + (reads.length > 6 ? ', ...' : '');
    if (k && k.reads === reads.length && k.run === 'pool' && !unseen.length) { pool.push(f); continue; }
    if (k && k.reads === reads.length && !unseen.length) { serial.push({ file: f, why: k.why }); continue; }
    const why = [
      k && k.reads === reads.length ? '' : k
        ? `reads the wall clock ${reads.length} times now (${where}), ${k.reads} when tools/tier0/clock.mjs classed it: alone until it is looked at again`
        : `reads the wall clock (${where}) and is not classed in tools/tier0/clock.mjs: alone until it is`,
      helperWhy,
    ].filter(Boolean).join('; and it ');
    serial.push({ file: f, why });
    notes.push(`${f} ${why}`);
  }
  for (const f of Object.keys(known)) if (!files.includes(f)) notes.push(`tools/tier0/clock.mjs classes ${f}, which is not a test file here`);
  const helperRows = Object.keys(helpers).filter((h) => helpersUsed.has(h)).length;
  notes.push(`helpers read for clock reads: ${helperReads.size} modules under tools/ and src/ that the tests import; ${helperRows} tools/ helpers read the clock and are classed for the tests that use them`
    + (srcClock.size ? `; ${srcClock.size} game modules under src/ read the clock and are not graded (${[...srcClock].sort().slice(0, 8).join(', ')}${srcClock.size > 8 ? ', ...' : ''})` : ''));
  return { pool, serial, notes, srcClock: [...srcClock].sort() };
}
