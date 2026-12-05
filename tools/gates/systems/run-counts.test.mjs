// (M4 w0c fix) Whether an hour run counts, a full run without --chain refused before Chrome, and a stopped run that
// still leaves its report. Browser-free: node --test tools/gates/systems/run-counts.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { whyNotCounted, guardUnchained } from './run-counts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('a chained run of every leg from a clean tree counts; anything less says why not', () => {
  assert.deepEqual(whyNotCounted({ legs: [1, 2, 3], all: [1, 2, 3], chain: true, dirty: false }), []);
  const w = whyNotCounted({ legs: [1, 2, 3], all: [1, 2, 3], chain: false, dirty: true, probes: { '--from': true } });
  assert.equal(w.length, 3);
  assert.match(w[0], /not chained/);
  assert.match(whyNotCounted({ legs: [2, 3], all: [1, 2, 3], chain: true, dirty: false })[0], /1 left out/);
});

test('every leg without --chain is refused; --unchained, --chain or a subset of legs goes on', () => {
  const quiet = () => {};
  assert.equal(guardUnchained({ legs: [1, 2, 3], all: [1, 2, 3], chain: false, args: [], row: 'A', log: quiet }), false);
  assert.equal(guardUnchained({ legs: [1, 2, 3], all: [1, 2, 3], chain: false, args: ['--unchained'], row: 'A', log: quiet }), true);
  assert.equal(guardUnchained({ legs: [1, 2, 3], all: [1, 2, 3], chain: true, args: [], row: 'A', log: quiet }), true);
  assert.equal(guardUnchained({ legs: [2, 3], all: [1, 2, 3], chain: false, args: [], row: 'A', log: quiet }), true);
});

test('a run that exits before it finishes (the slot handler exits 130 on SIGTERM) writes its report, counts: false', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'run-counts-'));
  const file = path.join(dir, 'report.json');
  const code = `import { writeOnStop } from ${JSON.stringify(path.join(HERE, 'run-counts.mjs'))};
    const report = { row: 'A-hour-two', legs: [{ leg: 4 }] };
    writeOnStop({ report, file: ${JSON.stringify(file)}, log: () => {} });
    process.exit(130);`;
  try { execFileSync(process.execPath, ['--input-type=module', '-e', code]); } catch (e) { assert.equal(e.status, 130); }
  assert.ok(existsSync(file));
  const r = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(r.counts, false);
  assert.equal(r.stopped.exitCode, 130);
  assert.equal(r.stopped.legsFinished, 1);
});

test('a run that finishes and calls done() is not marked stopped', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'run-counts-'));
  const file = path.join(dir, 'report.json');
  const code = `import { writeOnStop } from ${JSON.stringify(path.join(HERE, 'run-counts.mjs'))};
    const g = writeOnStop({ report: { row: 'x' }, file: ${JSON.stringify(file)}, log: () => {} }); g.done();`;
  execFileSync(process.execPath, ['--input-type=module', '-e', code]);
  assert.equal(existsSync(file), false);
});
