/**
 * M4 w0f handling fix (R-M4-6 on A-draw-elbow-level's -1.15 raise): the kept row A-draw-elbow-level, cut down to its
 * first two runs (the -1.15 aim, then the level aim the row's wrist clauses compare against), five copies with their
 * own ids, each meant for its own fresh page. Same code, same bars, same order as the full row (the -1.15 run is the
 * full row's first, so it starts with the bow on her back as there). An --extra-rows file of session.mjs:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/hero-sweep/steep-raise-rows.mjs --fresh extra
 */
import { GATES as KEPT } from './kept-rows.mjs';

const FULL = `const runs = P6.map((x) => [x, null])
        .concat([0, 0.75, -1.15, 1.02].flatMap((x) => [[x, 'KeyD'], [x, 'KeyA']]))
        .concat([[0, 'KeyW'], [0, 'KeyW+ShiftLeft']])
        .concat(P6.map((x) => [x, 'crouch']));`;
const g = KEPT.find((x) => x.id === 'A-draw-elbow-level');
const body = g ? String(g.assert) : '';
const ok = body.includes(FULL);
const row = ok
  ? { ...g, assert: body.split(FULL).join('const runs = [[-1.15, null], [0, null]];'), timeout: 180000 }
  : { id: 'A-draw-elbow-level', kind: 'action', lane: 'hero-anim', title: 'steep-raise rows: the run list no longer matches', assert: '({ pass: false, detail: "the full row\'s run list changed; update steep-raise-rows.mjs" })' };
export const GATES = [1, 2, 3, 4, 5].map((n) => ({ ...row, id: `A-draw-elbow-level@steep#${n}` }));
