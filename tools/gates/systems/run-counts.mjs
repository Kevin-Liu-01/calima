/**
 * (M4 w0c fix) Does a run of an hour row count? And a run that stops still leaves a report that says it does not.
 *
 * Two things the M4 wave 2 check found:
 *   1. A first-hour run of all three legs without --chain costs about 800 s of Chrome and does not count (legs 2 and 3
 *      start from saved fixtures, not from the save the leg before left). The checker lost 822 s that way. Now a run
 *      of every leg without --chain is refused before it takes the Chrome slot; --unchained runs it anyway, on purpose.
 *   2. An hour-two run stopped by a signal (20261205T144418Z) left one picture and no report, so nothing on disk said
 *      it was stopped. Now a stopped run writes its report with `stopped` and `counts: false`.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Why this run cannot count for the row, as a list of plain reasons (empty: it counts).
 * `all`: every leg of the row; `legs`: the legs asked for; `probes`: flags that make it a lane's probe, by name.
 */
export function whyNotCounted({ legs, all, chain, dirty, probes = {} }) {
  const why = [];
  const missing = all.filter((l) => !legs.includes(l));
  if (missing.length) why.push(`not every leg: ${missing.join(',')} left out`);
  if (!chain) why.push('not chained: each leg after the first starts from a saved fixture (add --chain)');
  if (dirty) why.push('the tree has changed files: measure at a commit, in a clean worktree');
  for (const [name, on] of Object.entries(probes)) if (on) why.push(`${name} makes it a probe`);
  return why;
}

/**
 * Stops a run of every leg without --chain before it costs Chrome time, unless --unchained says it is meant.
 * Returns true if the run should go on.
 */
export function guardUnchained({ legs, all, chain, args, row, log = console.log }) {
  // (first hour about 800 s of Chrome, hour two about 1,120 s)
  const every = all.every((l) => legs.includes(l));
  if (!every || chain || args.includes('--unchained')) return true;
  log(`REFUSED: ${row} with every leg (${all.join(',')}) but no --chain does not count, and it would cost 13-19 minutes of Chrome.`);
  log('Add --chain to run the row. Add --unchained to run each leg from its fixture on purpose.');
  return false;
}

/**
 * If the process exits before `done()` is called (a signal, a crash), the report is written with `stopped` and
 * `counts: false`, so a stopped run is never mistaken for a missing or a finished one.
 */
export function writeOnStop({ report, file, log = console.log }) {
  let done = false;
  const onExit = (code) => {
    if (done) return;
    report.stopped = { at: new Date().toISOString(), exitCode: code, legsFinished: (report.legs || []).length };
    report.counts = false;
    report.countsWhy = [...(report.countsWhy || []), 'the run was stopped before it finished'];
    try { writeFileSync(file, JSON.stringify(report, null, 2)); log(`stopped: report written to ${file} (counts: false)`); } catch { /* */ }
  };
  process.on('exit', onExit);
  return { done: () => { done = true; }, file: path.resolve(file) };
}
