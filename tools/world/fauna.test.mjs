// The fauna's Node rows (area H, M3.9; FA1-FA5), on the game's own modules and the shipped files. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runNode } from './fauna-rows.mjs';

const rec = await runNode();
for (const r of rec.rows) test(`${r.id}: ${r.what} [${r.value}]`, () => assert.ok(r.pass, `${r.what}: ${r.value} (bar ${r.bar})`));
