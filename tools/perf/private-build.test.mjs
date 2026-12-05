// (M4 w0c fix) A row never serves a build another lane can empty, and a crossing that measured nothing is VOID, not a
// failure. Browser-free: node --test tools/perf/private-build.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { privateDist, previewArgs, treeState } from './private-build.mjs';
import { voidOf } from './region-hitch-cause.mjs';
import { RUNS } from '../frames/paths.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('the private build folder sits beside the tree, never inside it, and is named by the port', () => {
  const d = privateDist(REPO, 5303);
  assert.equal(path.dirname(d), path.dirname(REPO));
  assert.equal(path.basename(d), 'dist-5303');
  assert.ok(!d.startsWith(REPO + path.sep));
  assert.throws(() => privateDist(REPO, 'x'));
  assert.deepEqual(previewArgs(d), ['vite', 'preview', '--outDir', d]);
});

test('treeState reads git: clean is true only with 0 tracked files changed', () => {
  const t = treeState(REPO);
  assert.equal(typeof t.clean, 'boolean');
  assert.equal(t.clean, t.changed === 0);
});

test('voidOf: the rules', () => {
  assert.equal(voidOf({ real: true, to: 'malpais', from: 'holds', fetchedBytes: 1577087 }), null);
  assert.match(voidOf({ real: true, to: 'malpais', from: 'holds', fetchedBytes: 0 }), /never loaded/);
  assert.match(voidOf({ real: true, to: 'holds', from: 'malpais', fetchedBytes: 5, states: ['failed'] }), /failed/);
  assert.match(voidOf({ real: false, to: 'pans', from: 'holds', fetchedBytes: 0, missing: [{ status: 404, url: '/x.ktx2' }] }), /1 file\(s\) missing/);
  // a crossing that never touches the Malpais fetches nothing, and that is fine
  assert.equal(voidOf({ real: true, to: 'pans', from: 'holds', fetchedBytes: 0 }), null);
});

// the two saved runs the check named: da4d6e02 (3 of 8 "failed", the Malpais 404) and 4cdbc77a (8 of 8)
const saved = (dir) => { const f = path.join(RUNS, dir, 'region-hitch.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const voids = (r) => r.crossings.filter((c) => voidOf({ real: c.real, to: c.id.split('-')[1], from: c.id.split('-')[0], fetchedBytes: c.fetchedBytes, states: [c.malpaisStateAtStart, c.mid?.malpais?.state, c.after?.malpaisState] })).map((c) => c.id);

test('replayed on da4d6e02: every crossing it failed is VOID (the Malpais never loaded), so the run is VOID, not FAIL', { skip: !saved('20261205T134527Z-da4d6e0-region-hitch') && 'no saved report' }, () => {
  const r = saved('20261205T134527Z-da4d6e0-region-hitch');
  const failed = r.crossings.filter((c) => !c.pass).map((c) => c.id);
  assert.deepEqual(failed, ['holds-malpais-kite', 'malpais-holds-jog', 'malpais-holds-kite']);
  for (const id of failed) assert.ok(voids(r).includes(id), id);
});

test('replayed on 4cdbc77a (the pass): no crossing is VOID', { skip: !saved('20261205T140233Z-4cdbc77-region-hitch') && 'no saved report' }, () => {
  assert.deepEqual(voids(saved('20261205T140233Z-4cdbc77-region-hitch')), []);
});
