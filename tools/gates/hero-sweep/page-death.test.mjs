import test from 'node:test';
import assert from 'node:assert/strict';
import { isPageDeath, makeDeathLog, deathCause, memGuardKill } from './page-death.mjs';

test('page death: the wave 11 error counts as a dead page; a row failure does not', () => {
  assert.equal(isPageDeath('Protocol error (Runtime.evaluate): Target closed'), true);
  assert.equal(isPageDeath('Protocol error (Runtime.callFunctionOn): Session closed. Most likely the page has been closed.'), true);
  assert.equal(isPageDeath('Page crashed!'), true);
  assert.equal(isPageDeath('timeout'), false);
  assert.equal(isPageDeath('from holstered, idle click: 0.569 s to the first swing frame'), false);
  assert.equal(isPageDeath(undefined), false);
});

test('page death: the report says the row, the step, the last lines of THIS page, its events and memory', () => {
  let t = 1000;
  const D = makeDeathLog({ keep: 5, now: () => t });
  D.page();
  D.line('log', 'old page line');
  D.page();
  D.at('A101-lance-click-snap#5', 'assert');
  for (let i = 0; i < 8; i++) { t += 100; D.line(i === 7 ? 'error' : 'log', `line ${i}`); }
  D.memory({ free: 61, level: '1', heapMB: 212.4, chromeMB: 1890 });
  t += 2000;
  D.event('crash', 'Page crashed!');
  const r = D.report('Protocol error (Runtime.evaluate): Target closed');
  assert.equal(r.row, 'A101-lance-click-snap#5');
  assert.equal(r.step, 'assert');
  assert.equal(r.page, 2);
  assert.equal(r.stepS, 2.8);
  // only the newest 5 kept, and none from the old page
  assert.deepEqual(r.lastLines.map((l) => l.text), ['line 3', 'line 4', 'line 5', 'line 6', 'line 7']);
  assert.equal(r.lastLines.at(-1).type, 'error');
  assert.deepEqual(r.events.map((e) => e.kind), ['new-page', 'crash']);
  assert.equal(r.memory.at(-1).chromeMB, 1890);
});

test('(M4 w0g) a repeated line is counted, not kept again, so the lines before a death survive the WebGL spam', () => {
  const D = makeDeathLog({ now: () => 0 });
  D.page(); D.at('A101', 'assert');
  D.line('warn', 'a thrown system');
  for (let i = 0; i < 100; i++) D.line('warn', 'GL_INVALID_OPERATION');
  D.line('warn', 'prewarm');
  const r = D.report('Target closed', { browserConnected: false });
  assert.deepEqual(r.lastLines.map((l) => l.text), ['a thrown system', 'GL_INVALID_OPERATION', 'prewarm']);
  assert.equal(r.lastLines[1].repeats, 100);
  assert.match(r.cause, /whole browser ended/);
});

test('(M4 w0g) the death names its cause', () => {
  assert.match(deathCause([{ kind: 'crash' }], true), /page crashed/);
  assert.match(deathCause([{ kind: 'new-page' }], false), /whole browser ended/);
  assert.match(deathCause([{ kind: 'close' }], true), /page was closed/);
  assert.match(deathCause([{ kind: 'new-page' }], true), /^unknown/);
});

test('(M4 w0g) a death in the same seconds as a mem-guard kill names the guard', () => {
  const log = '19:21:10 KILLED gate Chromes (lvl=2 free=29 swapfree=773)\n19:30:00 released slot1\n19:33:32 KILLED gate Chromes (lvl=2 free=29 swapfree=882)\n';
  const at = (h, m, s) => { const d = new Date(2026, 11, 7, h, m, s); return d; };
  assert.match(memGuardKill(log, at(19, 33, 33)).line, /19:33:32 KILLED .*free=29/);
  assert.equal(memGuardKill(log, at(19, 35, 0)), null);
  assert.equal(memGuardKill('', at(19, 33, 33)), null);
});
