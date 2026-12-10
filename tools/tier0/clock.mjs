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
 * Only the test file's own code is read (comments and strings skipped). Its helpers were read by hand at 79df8cf1:
 * the hour runners (slice-hour.mjs, hour-three.mjs) read Date.now in their page loops, which these tests drive
 * with step-based fakes (the walk stop: 4 m a probe read; guards of 4 s and 60 s against a ~2.5 s walk) or do not
 * call at all; budgets.mjs, imports.mjs, namelint.mjs and build-bank.mjs read it only to report how long they took.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { scanJs } from './lib/scanjs.mjs';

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
export function planTests(root, files, known = CLOCK_TESTS) {
  /** @type {string[]} */
  const pool = [];
  /** @type {{ file: string, why: string }[]} */
  const serial = [];
  /** @type {string[]} */
  const notes = [];
  for (const f of files) {
    const reads = clockReads(readFileSync(path.join(root, f), 'utf8'));
    if (!reads.length) { pool.push(f); continue; }
    const k = known[f];
    const where = reads.slice(0, 6).map((r) => `${r.what} line ${r.line}`).join(', ') + (reads.length > 6 ? ', ...' : '');
    if (k && k.reads === reads.length && k.run === 'pool') { pool.push(f); continue; }
    if (k && k.reads === reads.length) { serial.push({ file: f, why: k.why }); continue; }
    const why = k
      ? `reads the wall clock ${reads.length} times now (${where}), ${k.reads} when tools/tier0/clock.mjs classed it: alone until it is looked at again`
      : `reads the wall clock (${where}) and is not classed in tools/tier0/clock.mjs: alone until it is`;
    serial.push({ file: f, why });
    notes.push(`${f} ${why}`);
  }
  for (const f of Object.keys(known)) if (!files.includes(f)) notes.push(`tools/tier0/clock.mjs classes ${f}, which is not a test file here`);
  return { pool, serial, notes };
}
