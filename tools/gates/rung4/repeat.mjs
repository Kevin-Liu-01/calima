/**
 * M4 w0c: the two rung 4 page rows that passed on one page and failed on another (A104@pan-4, A-stow-clearance@pan-4),
 * each five times, as five rows with their own ids (session.mjs runs a row id once). With `--fresh extra` every copy
 * runs on its own fresh page. M4 w0e (ruling R-M4-6, 5 of 5 fresh runs): also A-stow-clearance in the Starter (pan-1),
 * and A107 in both. An --extra-rows file of session.mjs:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/rung4/repeat.mjs --fresh extra
 *   (one row's five copies: --extra-only A104-melee-self-clear@pan-4#1,...,#5)
 */
import { GATES as RUNG } from './kept.mjs';
/* (M4 w0f, R-M4-9: A101@pan-4 and A102@pan-4 are graded 5 of 5 fresh pages too) */
const IDS = ['A104-melee-self-clear@pan-4', 'A-stow-clearance@pan-4', 'A-stow-clearance@pan-1', 'A107-draw-arm-path@pan-4', 'A107-draw-arm-path@pan-1',
  'A101-lance-grip@pan-4', 'A102-melee-body-motion@pan-4',
  /* (M4 w0g, R-M4-6b: A101 in the Starter on five fresh pages too) */
  'A101-lance-grip@pan-1',
  /* (M4 w0g, R-M4-24: the haft came 0.009 m from her ponytail at the holster on one Starter page in wave 7) */
  'A104-melee-self-clear@pan-1',
  /* (M4 w8 fix: the lance's middle at a sprint read 0.301 and 0.304 m off her upper back on 2 of 6 Starter pages, bar 0.30) */
  'A100-lance-holster@pan-1',
  /* (M4 w0g, R-M4-36: the lance's pull-in toward her back works only at a sprint now; A100 in the Veil on five fresh pages too) */
  'A100-lance-holster@pan-4'];
/* (M4 w0g, R-M4-24: A101 is graded on ten fresh pages in each outfit, so it gets ten copies; the rest keep five) */
const COPIES = { 'A101-lance-grip@pan-4': 10, 'A101-lance-grip@pan-1': 10, 'A100-lance-holster@pan-1': 6 };
const ALL = IDS.flatMap((id) => {
  const g = RUNG.find((x) => x.id === id);
  const n = COPIES[id] || 5;
  return g ? Array.from({ length: n }, (_, i) => ({ ...g, id: `${id}#${i + 1}` })) : [];
});
/* (M4 w0g eye round: A101's copies take turns, Starter then Veil, so a session that runs out of time still has pages in
 *  both outfits; before, all ten Veil copies ran first) */
const a1 = ALL.filter((g) => g.id.startsWith('A101-lance-grip@pan-1#')), a4 = ALL.filter((g) => g.id.startsWith('A101-lance-grip@pan-4#'));
const turns = a1.flatMap((g, i) => [g, a4[i]].filter(Boolean)).concat(a4.slice(a1.length));
export const GATES = ALL.filter((g) => !g.id.startsWith('A101-lance-grip@')).concat(turns);
