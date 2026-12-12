// The Levelers at the Muster in Node (Milestone 4 build-out 4, area C; brief §6 FP3, FP5-FP8). The rows themselves are
// tools/gates/people/levelers-rows.mjs (one source); this test holds every row that has a bar to PASS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelerRows } from '../../../../../tools/gates/people/levelers-rows.mjs';

test('the Levelers\' rows: FP3, FP5, FP6, FP7 (the lamp and the Leveler), FP8, and Brea on the line', async () => {
  const rows = await levelerRows();
  for (const r of rows) console.log(`# ${r.id}: ${r.pass === null ? 'N/M' : r.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(r.value)}`);
  for (const r of rows) if (r.pass !== null) assert.ok(r.pass, `${r.id}: ${r.row}: ${JSON.stringify(r.value)}`);
  assert.ok(rows.filter((r) => r.pass === true).length >= 9);
});
