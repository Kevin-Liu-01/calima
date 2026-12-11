/**
 * M4 w21 — the end-of-wave page lines on fresh pages, one copy a page. Not a gate of its own: every row is rung 4's own
 * (rung4/kept.mjs, untouched), copied with ids `<row>#n` so session.mjs runs each copy on its own fresh page.
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/hero-sweep/w21-lines.mjs \
 *        --fresh extra [--extra-only <ids>]
 *
 * Five copies a outfit (Starter pan-1, Veil pan-4) of A100 (its crouch leg inside), A101, A104 and A-stow, the outfits
 * taking turns; then one copy of each other weapon row (A102, A103, A105, A106, A16, A107) in each outfit.
 * The Veil's thirty A104 pages are tools/gates/hero-sweep/a104-left-probe.mjs (COPIES=30), so its A104 copies here are
 * left out unless A104_VEIL=1.
 */
import { GATES as RUNG } from '../rung4/kept.mjs';

const byId = (id) => RUNG.find((g) => g.id === id);
const FIVE = ['A100-lance-holster', 'A101-lance-grip', 'A104-melee-self-clear', 'A-stow-clearance'];
const ONE = ['A102-melee-body-motion', 'A103-melee-contact-sync', 'A105-melee-while-moving', 'A106-melee-approach-immovable',
  'A16-draw-anchor', 'A107-draw-arm-path'];
const out = [];
for (const row of FIVE) {
  for (let i = 1; i <= 5; i++) {
    for (const pan of ['pan-1', 'pan-4']) {
      if (row === 'A104-melee-self-clear' && pan === 'pan-4' && process.env.A104_VEIL !== '1') continue;
      const g = byId(`${row}@${pan}`);
      if (g) out.push({ ...g, id: `${row}@${pan}#${i}` });
    }
  }
}
for (const row of ONE) for (const pan of ['pan-1', 'pan-4']) {
  const g = byId(`${row}@${pan}`);
  if (g) out.push({ ...g, id: `${row}@${pan}#1` });
}
export const GATES = out;
