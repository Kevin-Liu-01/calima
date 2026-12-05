/**
 * The late-shader check (A-late-programs, C5) for the hour runners: every leg gets it, or the run does not start.
 *
 * What went wrong (M4 wave 2 final check, 4a3bc488): the check lives in a Node preload,
 * tools/perf/hour-hitch-preload.mjs. It only ran when the person starting a run typed
 * `node --import <preload> ...`, and the first hour's leg 1 runs in a child process (slice-hour.mjs) that only got it
 * through NODE_OPTIONS. Leg 1 went without the check, and nothing said so.
 *
 * Now each runner calls `armLateCheck()` before its first Chrome launch:
 *   - it loads the preload itself (a dynamic import: the preload wraps `puppeteer.launch` on the shared puppeteer
 *     object, so every launch after this point is covered), writing into the run's own folder;
 *   - `childExec()` gives a child process (first hour, leg 1) the same preload and the same folder, on its own command
 *     line, so it does not depend on NODE_OPTIONS;
 *   - after the run, `gradeLate()` reads every file the preload wrote and puts each Chrome launch under the leg whose
 *     time window holds it. A leg with no launch on record is "not covered", and the row FAILS for it, by name.
 * It refuses to start when the preload was loaded already but has no folder to write to (HH_OUT unset): that run would
 * check shaders and keep nothing.
 */
import { existsSync, readdirSync, readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PRELOAD = path.join(REPO, 'tools/perf/hour-hitch-preload.mjs');
export const PRELOAD_URL = pathToFileURL(PRELOAD).href;
const FILE_RE = /^hour-hitch(-child-\d+)?\.json$/;

/**
 * Load the preload into this process, writing into `dir` (or the HH_OUT already set).
 * Returns { ok: true, dir, how } or { ok: false, why }.
 * @param {{ dir: string, env?: NodeJS.ProcessEnv, load?: (url: string) => Promise<unknown> }} o
 */
export async function armLateCheck({ dir, env = process.env, load = (u) => import(u) }) {
  const already = env.HH_PRELOADED === '1';
  if (already && !env.HH_OUT) {
    return { ok: false, why: 'the late-shader preload is loaded (NODE_OPTIONS or --import) but HH_OUT is not set, so its results would go nowhere. Unset NODE_OPTIONS, or set HH_OUT to a folder outside the repo' };
  }
  const out = env.HH_OUT || dir;
  if (!out) return { ok: false, why: 'no folder for the late-shader results' };
  mkdirSync(out, { recursive: true });
  env.HH_OUT = out;
  // the runner grades every leg itself; the preload's own exit line says it covers this process only
  env.HH_RUNNER_GRADES = '1';
  await load(PRELOAD_URL);
  if (env.HH_PRELOADED !== '1') return { ok: false, why: 'the late-shader preload did not load' };
  return { ok: true, dir: out, how: already ? 'loaded before the runner started' : 'loaded by the runner' };
}

/**
 * The node arguments and environment for a child run (the first hour's leg 1), so the child gets the same check.
 * @param {string[]} childArgs  the script and its arguments
 * @param {NodeJS.ProcessEnv} [env]
 */
export function childExec(childArgs, env = process.env) {
  const viaOptions = /hour-hitch-preload\.mjs/.test(env.NODE_OPTIONS || '');
  return {
    args: viaOptions ? [...childArgs] : ['--import', PRELOAD_URL, ...childArgs],
    env: { ...env, HH_OUT: env.HH_OUT, HH_PRELOADED: '1', HH_RUNNER_GRADES: '1' },
  };
}

/** Every launch the preload wrote into `dir` (this process's file and any child's). */
export function readLaunches(dir) {
  if (!dir || !existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((x) => FILE_RE.test(x)).sort()) {
    let j = null;
    try { j = JSON.parse(readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    for (const [i, L] of (j.launches || []).entries()) out.push({ file: f, i, at: L.at, closedAt: L.closedAt ?? null, late: L.late || [] });
  }
  return out;
}

/**
 * The row for the whole run, leg by leg.
 * @param {{ dir: string, legs: { leg: number, from: string, to: string|null, ran?: boolean }[] }} o
 *   each leg's time window (ISO); `ran: false` for a leg that was not started (a chain that stopped): it is listed, not graded
 */
export function gradeLate({ dir, legs }) {
  const launches = readLaunches(dir);
  const t = (s) => (s ? Date.parse(s) : NaN);
  const per = legs.map((l) => {
    const from = t(l.from), to = l.to ? t(l.to) : Infinity;
    const mine = launches.filter((L) => t(L.at) >= from - 1000 && t(L.at) <= to + 1000);
    const late = mine.flatMap((L) => L.late.map((e) => ({ file: L.file, launch: L.i, ...e })));
    const ran = l.ran !== false;
    return { leg: l.leg, ran, launches: mine.length, covered: !ran || mine.length > 0, links: late.filter((e) => e.kind === 'link').length,
      firstUses: late.filter((e) => e.kind === 'first-use').length, late };
  });
  const notCovered = per.filter((p) => p.ran && !p.covered).map((p) => p.leg);
  const lateN = per.reduce((n, p) => n + p.late.length, 0);
  const graded = per.filter((p) => p.ran);
  const pass = graded.length > 0 && notCovered.length === 0 && lateN === 0;
  const why = !graded.length ? 'no leg ran' : notCovered.length ? `not covered: leg ${notCovered.join(', ')} (no Chrome launch on record)` : lateN ? `${lateN} late shader(s)` : null;
  return { row: 'A-late-programs', bar: '0 shaders linked, and 0 first uses over 5 ms, while she plays, in every leg', dir, pass, why, notCovered, legs: per };
}

/** One plain line for the log. */
export function lateLine(g) {
  const legs = g.legs.map((p) => (!p.ran ? `leg ${p.leg} not run` : !p.covered ? `leg ${p.leg} NOT COVERED` : `leg ${p.leg} ${p.links} linked, ${p.firstUses} slow first uses`)).join('; ');
  return `A-late-programs, every leg: ${g.pass ? 'PASS' : 'FAIL'}${g.why ? ` (${g.why})` : ''}: ${legs}`;
}
