/**
 * The late-shader check reaches every leg of an hour run (tools/gates/systems/late-check.mjs).
 * At 4a3bc488 the first hour's leg 1 (a child process) ran without it unless NODE_OPTIONS carried the preload, and the
 * report said nothing. These tests show: a child started the new way has the preload; a child started the old way does
 * not; a run with a leg that has no launch on record FAILS by name; a preload with nowhere to write refuses to start;
 * and all three hour runners arm the check before Chrome.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { childExec, gradeLate, armLateCheck, lateLine, PRELOAD_URL } from './late-check.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
// prints whether this process has the preload: it replaces puppeteer.launch with its own wrapper (which calls launch0)
const PROBE = "import p from 'puppeteer'; console.log(JSON.stringify({ wrapped: String(p.launch).includes('launch0'), pre: process.env.HH_PRELOADED ?? null, out: process.env.HH_OUT ?? null }));";
const cleanEnv = () => { const e = { ...process.env }; delete e.NODE_OPTIONS; delete e.HH_PRELOADED; delete e.HH_OUT; delete e.HH_RUNNER_GRADES; return e; };
const runProbe = (args, env) => {
  const r = spawnSync(process.execPath, args, { cwd: REPO, env, encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').at(-1));
};

test('a child started with childExec has the preload, writing where the parent does', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'late-check-'));
  try {
    const cx = childExec(['--input-type=module', '-e', PROBE], { ...cleanEnv(), HH_OUT: dir });
    assert.deepEqual(cx.args.slice(0, 2), ['--import', PRELOAD_URL]);
    const got = runProbe(cx.args, cx.env);
    assert.equal(got.wrapped, true);
    assert.equal(got.pre, '1');
    assert.equal(got.out, dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the old way (a plain spawn, no NODE_OPTIONS) has no preload: the hole this closes', () => {
  const got = runProbe(['--input-type=module', '-e', PROBE], cleanEnv());
  assert.equal(got.wrapped, false);
});

test('childExec does not load the preload twice when NODE_OPTIONS already carries it', () => {
  const cx = childExec(['x.mjs'], { NODE_OPTIONS: `--import ${PRELOAD_URL}`, HH_OUT: '/tmp/x' });
  assert.deepEqual(cx.args, ['x.mjs']);
});

test('armLateCheck, for real: puppeteer imported before it is armed is wrapped after (the runners import it first)', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'late-arm-'));
  try {
    const code = `import p from 'puppeteer'; import { armLateCheck } from './tools/gates/systems/late-check.mjs'; const r = await armLateCheck({ dir: ${JSON.stringify(dir)} }); console.log(JSON.stringify({ ok: r.ok, how: r.how, wrapped: String(p.launch).includes('launch0'), out: process.env.HH_OUT }));`;
    const got = runProbe(['--input-type=module', '-e', code], cleanEnv());
    assert.equal(got.ok, true);
    assert.equal(got.how, 'loaded by the runner');
    assert.equal(got.wrapped, true);
    assert.equal(got.out, dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a preload loaded with no HH_OUT refuses to start (its results would go nowhere)', async () => {
  let loaded = false;
  const r = await armLateCheck({ dir: null, env: { HH_PRELOADED: '1' }, load: async () => { loaded = true; } });
  assert.equal(r.ok, false);
  assert.match(r.why, /HH_OUT/);
  assert.equal(loaded, false);
});

test('armLateCheck loads the preload into the run folder and marks the runner as the grader', async () => {
  const env = {};
  const r = await armLateCheck({ dir: path.join(os.tmpdir(), 'late-check-arm'), env, load: async () => { env.HH_PRELOADED = '1'; } });
  assert.equal(r.ok, true);
  assert.equal(env.HH_OUT, path.join(os.tmpdir(), 'late-check-arm'));
  assert.equal(env.HH_RUNNER_GRADES, '1');
  rmSync(env.HH_OUT, { recursive: true, force: true });
});

test('gradeLate: every leg covered and clean passes; a leg with no launch fails by name; a late shader fails', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'late-grade-'));
  const T = (s) => new Date(Date.UTC(2026, 11, 5, 12, 0, s)).toISOString();
  const legs = [{ leg: 1, from: T(0), to: T(10) }, { leg: 2, from: T(11), to: T(20) }, { leg: 3, from: T(21), to: T(30) }];
  try {
    writeFileSync(path.join(dir, 'hour-hitch-child-77.json'), JSON.stringify({ launches: [{ at: T(2), late: [] }] }));
    writeFileSync(path.join(dir, 'hour-hitch.json'), JSON.stringify({ launches: [{ at: T(12), late: [] }, { at: T(22), late: [] }] }));
    let g = gradeLate({ dir, legs });
    assert.equal(g.pass, true, lateLine(g));
    assert.deepEqual(g.legs.map((l) => l.launches), [1, 1, 1]);
    // leg 1's child wrote nothing: the M4 wave 2 run (no preload in the child)
    rmSync(path.join(dir, 'hour-hitch-child-77.json'));
    g = gradeLate({ dir, legs });
    assert.equal(g.pass, false);
    assert.deepEqual(g.notCovered, [1]);
    assert.match(lateLine(g), /leg 1 NOT COVERED/);
    // a late link in leg 3
    writeFileSync(path.join(dir, 'hour-hitch-child-77.json'), JSON.stringify({ launches: [{ at: T(2), late: [] }] }));
    writeFileSync(path.join(dir, 'hour-hitch.json'), JSON.stringify({ launches: [{ at: T(12), late: [] }, { at: T(22), late: [{ kind: 'link', ms: 30 }] }] }));
    g = gradeLate({ dir, legs });
    assert.equal(g.pass, false);
    assert.equal(g.legs[2].links, 1);
    // a leg a stopped chain never started is listed, not graded
    g = gradeLate({ dir: mkdtempSync(path.join(os.tmpdir(), 'late-empty-')), legs: [{ leg: 4, from: T(0), to: T(1), ran: false }] });
    assert.equal(g.pass, false);
    assert.equal(g.why, 'no leg ran');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('all three hour runners arm the check before Chrome, and the first hour passes it to leg 1', () => {
  const src = (f) => readFileSync(path.join(REPO, 'tools/gates/systems', f), 'utf8');
  const fh = src('first-hour.mjs');
  assert.match(fh, /armLateCheck\(/);
  assert.match(fh, /childExec\(\[path\.join\(REPO, 'tools\/gates\/systems\/slice-hour\.mjs'\)/);
  assert.ok(fh.indexOf('armLateCheck(') < fh.indexOf('for (const leg of LEGS)'), 'armed before the first leg');
  for (const f of ['hour-two.mjs', 'hour-three.mjs']) assert.match(src(f), /armLateCheck\(/, f);
});
