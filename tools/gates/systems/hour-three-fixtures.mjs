/**
 * The hour-three run's FIXTURE SAVES (Milestone 4 §3.6; rule 26): the save a leg starts from when it runs alone. Rule 26
 * says a fixture is written by the GAME's save code from a PLAYED state, never built by hand, and is loaded through
 * CONTINUE in a Node test before any page run (tools/gates/systems/hour-three-fixtures.test.mjs).
 *
 *   fixture(7)    leg 6's end save, exactly as the game wrote it: hour two played straight through (27/27, chained, three
 *                 launches) in the wave 1 check at d4d43fc2, run 20261205T093226Z-d4d43fc2-check-h2, leg 6 11/11. Read
 *                 from that run's report.json (legs[leg 6].endRecordFull) and stored unchanged in
 *                 hour-three-fixtures/leg7.mjs. She stands at Oro's in the Kiln Yards at 23:52, 115 of 115 hp, rung 7
 *                 held, all three hour-two quests done.
 *   fixture(8-11) none yet. Each is the end save of the leg before, and no leg of hour three has been played to its end:
 *                 the request is refused by name, with the reason.
 *
 * A new fixture replaces its file only from a played run; the run and its commit are written in FIXTURE_FROM.
 */
import leg7 from './hour-three-fixtures/leg7.mjs';

/** Where each written fixture came from (rule 26: a played state, written by the game's save code). */
export const FIXTURE_FROM = Object.freeze({
  7: Object.freeze({ file: 'hour-three-fixtures/leg7.mjs', record: leg7, run: '20261205T093226Z-d4d43fc2-check-h2', commit: 'd4d43fc2', leg: 6,
    played: 'hour two chained, 27/27; leg 6 11/11', from: 'legs[leg 6].endRecordFull' }),
});

/** The legs that have a fixture today. */
export const FIXTURE_LEGS = Object.freeze(Object.keys(FIXTURE_FROM).map(Number));

/**
 * The save a leg starts from when it runs alone: { ok: true, record, from } or { ok: false, why }.
 * @param {number} leg
 */
export function fixture(leg) {
  const f = FIXTURE_FROM[leg];
  if (!f) return { ok: false, why: `no fixture for leg ${leg} (rule 26): it is the end save of leg ${leg - 1}, and no run has played leg ${leg - 1} to its end yet` };
  // a fresh copy each time: a leg's run never changes the stored save
  return { ok: true, record: structuredClone(f.record), from: f };
}
