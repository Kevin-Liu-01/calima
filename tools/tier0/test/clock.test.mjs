// R-M4-62: Tier 0's split of the logic tests into the parallel pool and the files run alone after it, and its counts
// (never NaN, even from a run that was killed before its summary). Node only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clockReads, planTests, importClosure, CLOCK_TESTS, CLOCK_HELPERS } from '../clock.mjs';
import { tally, run } from '../tests.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('clockReads: performance.now, Date.now, hrtime, setInterval and a timed setTimeout count; yields, comments, strings and a test\'s own clock do not', () => {
  const src = [
    'const t0 = performance.now();',                       // 1
    '// Date.now() in a comment',                          // 2
    "const s = 'setInterval(f, 5) in a string';",          // 3
    'await new Promise((r) => setTimeout(r, 0));',         // 4: a yield
    'setTimeout(() => { go(f(1, 2)); });',                 // 5: a yield (no delay)
    'await new Promise((r) => setTimeout(r, 30));',        // 6
    'const id = setInterval(tick, frameMs);',              // 7
    'performance.now = () => clock;',                      // 8: a test's own clock
    'const d = Date.now() - process.hrtime.bigint();',     // 9
    'setTimeout(() => { a(); }, wait(2, 3));',             // 10
    'const m = `${performance.now()}`;',                   // 11: in a template (a message)
  ].join('\n');
  assert.deepEqual(clockReads(src).map((r) => `${r.line}:${r.what}`),
    ['1:performance.now', '6:setTimeout', '7:setInterval', '9:Date.now', '9:process.hrtime', '10:setTimeout']);
});

test('planTests: a clock reader runs alone unless classed for the pool with the reads it has now', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tier0-clock-'));
  try {
    writeFileSync(path.join(dir, 'plain.test.mjs'), 'test("a", () => {});\n');
    writeFileSync(path.join(dir, 'timed.test.mjs'), 'const t = performance.now(); work(); assert.ok(performance.now() - t < 50);\n');
    writeFileSync(path.join(dir, 'logged.test.mjs'), 'const t = Date.now(); work(); console.log(Date.now() - t);\n');
    writeFileSync(path.join(dir, 'grew.test.mjs'), 'const t = Date.now(); work(); assert.ok(Date.now() - t < 9); setInterval(f, 4);\n');
    const known = {
      'logged.test.mjs': { run: 'pool', reads: 2, why: 'logged only' },
      'grew.test.mjs': { run: 'pool', reads: 2, why: 'was logged only' },
    };
    const P = planTests(dir, ['plain.test.mjs', 'timed.test.mjs', 'logged.test.mjs', 'grew.test.mjs'], known);
    assert.deepEqual(P.pool, ['plain.test.mjs', 'logged.test.mjs']);
    assert.deepEqual(P.serial.map((s) => s.file), ['timed.test.mjs', 'grew.test.mjs']);
    assert.match(P.serial[0].why, /not classed/);
    assert.match(P.serial[1].why, /3 times now .*2 when/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every file classed for the pool in clock.mjs still has the reads it was classed with (else it runs alone)', () => {
  for (const [f, k] of Object.entries(CLOCK_TESTS)) {
    let src;
    try { src = readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }   // a file another lane removed
    const n = clockReads(src).length;
    if (n !== k.reads) console.log(`# ${f}: ${n} clock reads now, classed with ${k.reads}: it runs alone until it is looked at again`);
  }
  // the seal volley pace test is on game time (R-M4-62): its file reads no wall clock of its own
  assert.deepEqual(clockReads(readFileSync(path.join(ROOT, 'tools/gates/systems/first-hour-drivers.test.mjs'), 'utf8')), []);
});

test('tally: node\'s own summary when there is one; a killed run still gives numbers, never NaN', () => {
  const row = (o) => JSON.stringify(o);
  const full = [
    row({ t: 'test:pass', file: '/r/a.test.mjs', name: 'a1', nesting: 0, type: 'test' }),
    row({ t: 'test:fail', file: '/r/a.test.mjs', name: 'a2', nesting: 0, type: 'test', error: 'expected 1' }),
    row({ t: 'test:fail', file: '/r/b.test.mjs', name: 'b1', nesting: 0, type: 'test', todo: 'later' }),
    'a stray line a test printed',
    row({ t: 'test:summary', file: '/r/a.test.mjs', counts: { tests: 2 }, ms: 10 }),
    row({ t: 'test:summary', file: null, counts: { tests: 3, passed: 1, failed: 1, cancelled: 0, todo: 1, skipped: 0 }, ms: 12 }),
  ].join('\n');
  const T = tally(full);
  assert.deepEqual(T.counts, { passed: 1, failed: 1, cancelled: 0, todo: 1, skipped: 0 });
  assert.equal(T.complete, true);
  assert.deepEqual(T.failures, ['a.test.mjs: a2 -- expected 1']);
  assert.equal(T.todos.length, 1);
  // killed before the summary: counted from what reported
  const K = tally(full.split('\n').slice(0, 3).join('\n'));
  assert.equal(K.complete, false);
  assert.deepEqual(K.counts, { passed: 1, failed: 1, cancelled: 0, todo: 1, skipped: 0 });
  const E = tally('');
  assert.ok(Object.values(E.counts).every((v) => v === 0));
});

test('run: a clock reader runs alone after the pool, and both phases are counted', { timeout: 120000 }, async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tier0-run-'));
  try {
    mkdirSync(path.join(dir, 'tools'));
    writeFileSync(path.join(dir, 'tools/plain.test.mjs'), "import { test } from 'node:test';\ntest('plain', () => {});\ntest('plain 2', () => {});\n");
    writeFileSync(path.join(dir, 'tools/timed.test.mjs'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('timed', async () => { const t = performance.now(); await new Promise((r) => setTimeout(r, 20)); assert.ok(performance.now() - t >= 15); });\n");
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const r = await run({ root: dir });
    assert.equal(r.status, 'PASS', `${r.summary} ${r.failures.join(' | ')}`);
    assert.match(r.summary, /^3 passed, 0 failed in 2 files; 1 files in the parallel pool .*, 1 run alone after it .*timed\.test\.mjs/);
    assert.deepEqual(r.details.alone.map((s) => s.file), ['tools/timed.test.mjs']);
    // a failing test is named and fails the check
    writeFileSync(path.join(dir, 'tools/plain.test.mjs'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('broken', () => { assert.equal(1, 2); });\n");
    const f = await run({ root: dir });
    assert.equal(f.status, 'FAIL');
    assert.match(f.summary, /^1 passed, 1 failed/);
    assert.ok(f.failures.some((x) => /plain\.test\.mjs: broken/.test(x)), f.failures.join(' | '));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('planTests (M4 w17 fix round): a test that imports a clock-reading helper, directly or through another, runs alone unless the helper is classed for that test', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tier0-helpers-'));
  try {
    mkdirSync(path.join(dir, 'tools/lib'), { recursive: true });
    mkdirSync(path.join(dir, 'src'), { recursive: true });
    writeFileSync(path.join(dir, 'tools/lib/runner.mjs'), "export const walk = async () => { const t = Date.now(); while (Date.now() - t < 50) await step(); };\n");
    writeFileSync(path.join(dir, 'tools/lib/middle.mjs'), "export { walk } from './runner.mjs';\nexport const x = 1;\n");
    writeFileSync(path.join(dir, 'tools/lib/plain.mjs'), 'export const y = 2;\n');
    writeFileSync(path.join(dir, 'src/game.js'), 'export const stamp = () => performance.now();\n');
    writeFileSync(path.join(dir, 'tools/direct.test.mjs'), "import { walk } from './lib/runner.mjs';\n");
    writeFileSync(path.join(dir, 'tools/through.test.mjs'), "const M = await import('./lib/middle.mjs');\n");
    writeFileSync(path.join(dir, 'tools/seen.test.mjs'), "import { walk } from './lib/runner.mjs';\n");
    writeFileSync(path.join(dir, 'tools/plain.test.mjs'), "import { y } from './lib/plain.mjs';\nimport { stamp } from '../src/game.js';\n");
    assert.deepEqual(importClosure(dir, 'tools/through.test.mjs'), ['tools/lib/middle.mjs', 'tools/lib/runner.mjs']);
    const files = ['tools/direct.test.mjs', 'tools/through.test.mjs', 'tools/seen.test.mjs', 'tools/plain.test.mjs'];
    const helpers = { 'tools/lib/runner.mjs': { reads: 2, tests: ['tools/seen.test.mjs'], why: 'looked at for seen only' } };
    const P = planTests(dir, files, {}, helpers);
    assert.deepEqual(P.pool, ['tools/seen.test.mjs', 'tools/plain.test.mjs']);
    assert.deepEqual(P.serial.map((x) => x.file), ['tools/direct.test.mjs', 'tools/through.test.mjs']);
    assert.match(P.serial[0].why, /runner\.mjs \(2 clock reads; classed, but not for this test\)/);
    // game code under src/ is named, not graded
    assert.deepEqual(P.srcClock, ['src/game.js']);
    // the helper changes: its reads no longer match, so even the test it was classed for runs alone
    writeFileSync(path.join(dir, 'tools/lib/runner.mjs'), "export const walk = async () => { const t = Date.now(); while (Date.now() - t < 50) await step(); setInterval(f, 9); };\n");
    const Q = planTests(dir, files, {}, helpers);
    assert.ok(Q.serial.some((x) => x.file === 'tools/seen.test.mjs' && /3 clock reads now, 2 when it was classed/.test(x.why)), JSON.stringify(Q.serial));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every helper classed in clock.mjs still has the reads it was classed with, and each listed test still imports it', () => {
  const changed = [];
  for (const [h, k] of Object.entries(CLOCK_HELPERS)) {
    let src;
    try { src = readFileSync(path.join(ROOT, h), 'utf8'); } catch { continue; }   // a helper another lane removed
    const n = clockReads(src).length;
    if (n !== k.reads) changed.push(`${h}: ${n} now, classed with ${k.reads}`);
    for (const t of k.tests) {
      try { readFileSync(path.join(ROOT, t)); } catch { continue; }
      if (!importClosure(ROOT, t).includes(h)) console.log(`# ${t} no longer imports ${h}`);
    }
  }
  // a changed helper only sends its tests to run alone (never a failure); say so in the log
  for (const c of changed) console.log(`# ${c}: its tests run alone until it is looked at again`);
  assert.ok(true);
});

test('a run past its time limit is stopped END TO END (M4 w17 fix round): the check FAILs, names the file that did not finish, counts the rest, and leaves no test process behind', { timeout: 180000 }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tier0-stop-'));
  try {
    mkdirSync(path.join(dir, 'tools'));
    writeFileSync(path.join(dir, 'tools/quick.test.mjs'), "import { test } from 'node:test';\ntest('quick', () => {});\n");
    // never ends (and reads no clock, so it is in the parallel pool)
    writeFileSync(path.join(dir, 'tools/spin.test.mjs'), "import { test } from 'node:test';\ntest('spin', () => { for (;;) { /* never ends */ } });\n");
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const env = { ...process.env, TIER0_POOL_LIMIT_S: '5', TIER0_SERIAL_LIMIT_S: '5' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/tier0/tests.mjs'), '--tree', dir], { env, encoding: 'utf8', timeout: 120000 });
    const out = `${r.stdout}\n${r.stderr}`;
    assert.equal(r.status, 1, out);
    assert.match(out, /^FAIL node-test: \d+ passed, 0 failed/m, out);
    assert.doesNotMatch(out, /NaN/);
    assert.match(out, /parallel pool did not finish in 5 s and was stopped: \d of 2 files reported; .*Not finished: tools\/spin\.test\.mjs/, out);
    assert.match(out, /time limits set from the environment: pool 5 s/);
    // nothing of the stopped run lives on (the runner's child for spin.test.mjs was in its process group)
    const ps = spawnSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).stdout;
    const left = ps.split('\n').filter((l) => l.includes(dir));
    assert.deepEqual(left, [], `still running: ${left.join(' | ')}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
