// R-M4-62: Tier 0's split of the logic tests into the parallel pool and the files run alone after it, and its counts
// (never NaN, even from a run that was killed before its summary). Node only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clockReads, planTests, CLOCK_TESTS } from '../clock.mjs';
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
