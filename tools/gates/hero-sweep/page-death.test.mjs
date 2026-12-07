import test from 'node:test';
import assert from 'node:assert/strict';
import { isPageDeath, makeDeathLog } from './page-death.mjs';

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
