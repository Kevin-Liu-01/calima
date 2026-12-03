// F50's page in Node (M3 area G1): the net's shapes and its words. node --test src/ui/skills.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { netLayout, NODE_R, RULE_W } from './skillsNet.js';
import { CERTS, ACTS, MAX_RANK } from '../game/certs/rules.js';

const T = JSON.parse(readFileSync(new URL('../game/text/ui/certs.json', import.meta.url), 'utf8'));
const PAGE = readFileSync(new URL('./skills.js', import.meta.url), 'utf8');

test('12 stations of 44 px on 1 px rules; none overlaps another or leaves the sheet; no hexagon, polygon or points', () => {
  const L = netLayout();
  assert.equal(L.nodes.length, CERTS.length * MAX_RANK);
  assert.equal(NODE_R * 2, 44); assert.equal(RULE_W, 1);
  for (const a of L.nodes) {
    assert.ok(a.x > NODE_R && a.x < L.w - NODE_R && a.y > NODE_R && a.y < L.h - NODE_R, `${a.cert}:${a.rank}`);
    for (const b of L.nodes) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > NODE_R * 2 + 10, `${a.cert}:${a.rank} on ${b.cert}:${b.rank}`);
  }
  // each rank closes a triangle, and no rule runs through a third station
  assert.equal(L.edges.length, 3 * MAX_RANK + 3 * MAX_RANK);
  for (const e of L.edges) for (const n of L.nodes) {
    if (e.a === `${n.cert}:${n.rank}` || e.b === `${n.cert}:${n.rank}`) continue;
    const dx = e.x2 - e.x1, dy = e.y2 - e.y1, l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((n.x - e.x1) * dx + (n.y - e.y1) * dy) / l2));
    assert.ok(Math.hypot(n.x - e.x1 - dx * t, n.y - e.y1 - dy * t) > NODE_R, `${e.a}-${e.b} through ${n.cert}:${n.rank}`);
  }
  assert.ok(!/<polygon|'polygon'|'polyline'|hexagon\(/.test(PAGE.replace(/never hexagons/g, '').replace(/q\('polygon, polyline'\)/, '')));
});

test('every rank has its words; every counted act is named once; no level, points or purchase', () => {
  assert.equal(T.head, 'CERTIFICATIONS');
  assert.deepEqual(CERTS.map((c) => T.certs[c].name).sort(), ['BALLAST', 'BEARING', 'TRANSECT']);
  for (const c of CERTS) {
    assert.equal(T.screen.does[c].length, MAX_RANK);
    assert.equal(T.certs[c].perks.length, MAX_RANK);
    assert.equal(T.screen.acts[c].length, Object.keys(ACTS).filter((a) => ACTS[a] === c).length);
    for (const line of [...T.screen.does[c], ...T.screen.acts[c]]) assert.ok(line.length <= 58, line);
  }
  const { about, ...shown } = T.screen;
  for (const bad of ['LEVEL', ' XP', 'POINT', 'PURCHASE', 'UNLOCK', 'BUY', 'SKILL']) assert.ok(!JSON.stringify(shown).toUpperCase().includes(bad), bad);
});
