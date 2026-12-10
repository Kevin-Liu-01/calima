// @ts-check
/**
 * Tier 0 logic tests: `node --test` over every tracked or new *.test.mjs / *.test.js under tools/ and src/.
 * Pure logic only: no browser, no network, no GPU.
 *
 *   node tools/tier0/tests.mjs [--tree <dir>]
 *
 * R-M4-62: two phases. The parallel pool (node --test on every core) runs every file whose own code does not read
 * the wall clock, or reads it in a way tools/tier0/clock.mjs has looked at and found harmless. Then every other file
 * runs ALONE, one at a time, after the pool (a test timed by the wall clock failed in the pool with the heavy cloth
 * tests beside it, and passed alone). The counts come from node's own numbers through tools/tier0/lib/reporter.mjs,
 * not from TAP text: a pool killed by the old 60 s limit (it takes ~60 s now) printed "NaN passed, NaN failed".
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listFiles } from './lib/files.mjs';
import { planTests } from './clock.mjs';

const REPORTER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lib/reporter.mjs');
/** the pool's limit and the serial phase's: generous (the pool took 57-61 s at 79df8cf1); a run past it FAILs by name.
 * (M4 w17 fix round) TIER0_POOL_LIMIT_S / TIER0_SERIAL_LIMIT_S set them (a stopped run can be forced end to end) */
const limitFromEnv = (/** @type {string} */ k, /** @type {number} */ d) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d; };
export const POOL_LIMIT_S = limitFromEnv('TIER0_POOL_LIMIT_S', 900);
export const SERIAL_LIMIT_S = limitFromEnv('TIER0_SERIAL_LIMIT_S', 900);

/**
 * Reads the reporter's JSON lines. Counts come from node's whole-run summary; when there is none (the run was
 * killed), from the tests that did report, and `complete` is false. Never NaN.
 * @param {string} out
 */
export function tally(out) {
  /** @type {any[]} */
  const rows = [];
  for (const line of out.split('\n')) {
    if (!line.startsWith('{')) continue;
    try { rows.push(JSON.parse(line)); } catch { /* a test's own output that looks like JSON */ }
  }
  const total = rows.find((r) => r.t === 'test:summary' && r.file == null && r.counts);
  const ends = rows.filter((r) => (r.t === 'test:pass' || r.t === 'test:fail') && r.type !== 'suite');
  const failed = ends.filter((r) => r.t === 'test:fail' && !r.todo && !r.skip);
  const c = total?.counts;
  const counts = c
    ? { passed: c.passed ?? 0, failed: c.failed ?? 0, cancelled: c.cancelled ?? 0, todo: c.todo ?? 0, skipped: c.skipped ?? 0 }
    : {
      passed: ends.filter((r) => r.t === 'test:pass' && !r.todo && !r.skip).length,
      failed: failed.length, cancelled: 0,
      todo: ends.filter((r) => r.todo).length, skipped: ends.filter((r) => r.skip && !r.todo).length,
    };
  const filesDone = new Set(rows.filter((r) => r.t === 'test:summary' && r.file).map((r) => r.file));
  const failures = failed.map((r) => `${r.file ? path.basename(r.file) + ': ' : ''}${r.name}${r.error ? ` -- ${r.error}` : ''}`);
  /** per file: { ms, tests } from node's per-file summaries */
  const perFile = rows.filter((r) => r.t === 'test:summary' && r.file).map((r) => ({ file: r.file, ms: Math.round(r.ms ?? 0), tests: r.counts?.tests ?? 0 }));
  const todos = ends.filter((r) => r.todo && r.t === 'test:fail').map((r) => `${r.file ? path.basename(r.file) + ': ' : ''}${r.name} (todo: ${r.todo === true ? 'marked todo' : r.todo})`);
  return { counts, complete: !!total, filesDone: filesDone.size, failures, todos, perFile };
}

/**
 * One `node --test` run. (M4 w17 fix round) Spawned in its own process group: past `limitS` the WHOLE group is
 * killed, node's test runner and the child process it runs each test file in (spawnSync's timeout killed only the
 * runner, so its children could live on). The files that gave no summary are named.
 * @param {string} root @param {string[]} files @param {{ serial?: boolean, limitS: number }} o
 */
function nodeTest(root, files, { serial = false, limitS }) {
  const t0 = Date.now();
  const args = ['--test', `--test-reporter=${REPORTER}`, ...(serial ? ['--test-concurrency=1'] : []), ...files];
  // a run started from inside a test file (Tier 0's own tests) must still run its files: node skips them when it
  // sees its parent's test context
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return new Promise((resolve) => {
    const ch = spawn(process.execPath, args, { cwd: root, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false, spawnErr = null;
    ch.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
    ch.stderr.setEncoding('utf8').on('data', (d) => { stderr = (stderr + d).slice(-20000); });
    const kill = () => { try { process.kill(-/** @type {number} */ (ch.pid), 'SIGKILL'); } catch { try { ch.kill('SIGKILL'); } catch { /* gone */ } } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, limitS * 1000);
    // Tier 0 itself stopped (Ctrl-C, a kill, its own exit): the test runs go with it (in their own group, a Ctrl-C at
    // the terminal no longer reaches them by itself)
    const onExit = () => kill();
    const onSig = (/** @type {NodeJS.Signals} */ sig) => { kill(); process.exit(sig === 'SIGINT' ? 130 : 143); };
    process.once('exit', onExit); process.once('SIGINT', onSig); process.once('SIGTERM', onSig);
    ch.on('error', (e) => { spawnErr = e; });
    ch.on('close', (status, signal) => {
      clearTimeout(timer);
      process.removeListener('exit', onExit); process.removeListener('SIGINT', onSig); process.removeListener('SIGTERM', onSig);
      const T = tally(stdout);
      const ms = Date.now() - t0;
      const killed = timedOut || (signal != null && !T.complete);
      // node names files by their real path (a temp dir under /var is /private/var on macOS)
      const real = (/** @type {string} */ f) => { try { return realpathSync(f); } catch { return f; } };
      const abs = (/** @type {string} */ f) => real(path.resolve(root, f));
      const done = new Set(T.perFile.map((p) => real(p.file)));
      const unfinished = files.filter((f) => !done.has(abs(f)));
      resolve({ ...T, ms, status, signal, killed, unfinished: killed ? unfinished : [], stderr: stderr + (spawnErr ? `\n${spawnErr}` : ''), files: files.length });
    });
  });
}

/**
 * @param {{ root: string }} o
 * @returns {Promise<import('./lib/files.mjs').CheckResult>}
 */
export async function run({ root }) {
  const t0 = Date.now();
  const files = listFiles(root, ['tools', 'src']).filter((f) => /\.test\.m?js$/.test(f));
  if (!files.length) return { id: 'node-test', status: 'FAIL', summary: 'no *.test.mjs files found', failures: ['no tests'], ms: Date.now() - t0 };
  const plan = planTests(root, files);
  const phases = [];
  if (plan.pool.length) phases.push({ name: 'pool', ...(await nodeTest(root, plan.pool, { limitS: POOL_LIMIT_S })) });
  if (plan.serial.length) phases.push({ name: 'alone', ...(await nodeTest(root, plan.serial.map((s) => s.file), { serial: true, limitS: SERIAL_LIMIT_S })) });

  const sum = (/** @type {'passed'|'failed'|'cancelled'|'todo'|'skipped'} */ k) => phases.reduce((a, p) => a + p.counts[k], 0);
  const failures = [];
  for (const p of phases) {
    failures.push(...p.failures.map((f) => (p.name === 'alone' ? `[alone] ${f}` : f)));
    if (p.killed) {
      const left = p.unfinished.map((f) => path.relative(root, path.resolve(root, f)));
      failures.push(`the ${p.name === 'pool' ? 'parallel pool' : 'files run alone'} did not finish in ${p.name === 'pool' ? POOL_LIMIT_S : SERIAL_LIMIT_S} s and was stopped: ${p.filesDone} of ${p.files} files reported; the counts are those that did. Not finished: ${left.slice(0, 12).join(', ')}${left.length > 12 ? `, and ${left.length - 12} more` : ''}`);
    }
    else if (p.status !== 0 && !p.failures.length && !p.counts.cancelled) failures.push(`node --test (${p.name}) exited ${p.status ?? p.signal}: ${(p.stderr || '').slice(-400)}`);
    else if (!p.complete) failures.push(`node --test (${p.name}) gave no summary (exit ${p.status ?? p.signal}): ${(p.stderr || '').slice(-400)}`);
  }
  const passed = sum('passed'), failed = sum('failed'), cancelled = sum('cancelled'), todo = sum('todo'), skipped = sum('skipped');
  if (cancelled && !failures.some((f) => /cancel/.test(f))) failures.push(`${cancelled} tests cancelled (a test's own time limit, or its file's)`);
  const ok = phases.every((p) => p.status === 0 && p.complete && !p.killed) && failed === 0 && cancelled === 0;
  const pool = phases.find((p) => p.name === 'pool'), alone = phases.find((p) => p.name === 'alone');
  const phaseWords = [
    pool ? `${pool.files} files in the parallel pool (${(pool.ms / 1000).toFixed(1)} s)` : 'no parallel pool',
    alone ? `${alone.files} run alone after it (${(alone.ms / 1000).toFixed(1)} s: ${plan.serial.map((s) => path.basename(s.file)).join(', ')})` : '0 run alone (no test file reads the wall clock unclassed)',
  ].join(', ');
  const notes = [
    ...plan.serial.map((s) => `alone: ${s.file}: ${s.why}`),
    ...plan.notes.filter((n) => !plan.serial.some((s) => n.startsWith(s.file))),
  ];
  for (const p of phases) notes.push(...p.todos.map((t) => `todo, failing as marked (not counted as a failure): ${t}`));
  const slow = phases.flatMap((p) => p.perFile).sort((a, b) => b.ms - a.ms).slice(0, 5);
  const realRoot = (() => { try { return realpathSync(root); } catch { return root; } })();
  if (slow.length) notes.push(`slowest files: ${slow.map((s) => `${path.relative(realRoot, s.file)} ${(s.ms / 1000).toFixed(1)} s`).join(', ')}`);
  if (POOL_LIMIT_S !== 900 || SERIAL_LIMIT_S !== 900) notes.push(`time limits set from the environment: pool ${POOL_LIMIT_S} s, alone ${SERIAL_LIMIT_S} s (default 900)`);
  return {
    id: 'node-test',
    status: ok ? 'PASS' : 'FAIL',
    summary: `${passed} passed, ${failed} failed${cancelled ? `, ${cancelled} cancelled` : ''}${todo ? `, ${todo} todo` : ''}${skipped ? `, ${skipped} skipped` : ''} in ${files.length} files; ${phaseWords}`,
    failures,
    notes,
    details: { files, alone: plan.serial, phases: phases.map(({ stderr, failures: f, todos, ...p }) => p) },
    ms: Date.now() - t0,
  };
}

if (import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const { treeRoot } = await import('./lib/files.mjs');
  const r = await run({ root: treeRoot() });
  console.log(`${r.status} node-test: ${r.summary}`);
  for (const n of r.notes || []) console.log('  · ' + n);
  for (const f of r.failures) console.log('  - ' + f);
  process.exitCode = r.status === 'FAIL' ? 1 : 0;
}
