/**
 * M4 wave 0 (debt D2): THE WEAPON ROWS WORN WITH RUNG 4 ("the kite and the bow still deploy and stow on every rung"). The
 * kept rows as they are (tools/gates/hero-sweep/kept-rows.mjs), with pan-4 put on her through her own loadout before each
 * one, and the same rows in the Starter (pan-1) as the control: a row that fails in both is not the rung's. The draw rows
 * are here too: the hood and the veil are where a draw hand goes wrong. An --extra-rows file of session.mjs:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/rung4/kept.mjs
 *   (pick rows with --extra-only A101-lance-grip@pan-4,A101-lance-grip@pan-1,...)
 */
import { GATES as ALL } from '../hero-sweep/kept-rows.mjs';
const IDS = ['A100-lance-holster', 'A101-lance-grip', 'A102-melee-body-motion', 'A103-melee-contact-sync', 'A104-melee-self-clear', 'A105-melee-while-moving',
  'A106-melee-approach-immovable', 'A-stow-clearance', 'A16-draw-anchor', 'A107-draw-arm-path'];
const WEAR = (armor) => `const __L=window.__CTX__.player.hero.loadout; await __L.equipArmor('${armor}'); window.__CTX__.player.hero.update?.(0); await new Promise((r)=>setTimeout(r,400));`;
const wearing = (g, armor) => ({
  ...g,
  id: `${g.id}@${armor}`,
  setup: `(async()=>{ ${WEAR(armor)} return await (0,eval)(${JSON.stringify(String(g.setup || ''))}); })()`,
  assert: `(async()=>{ ${WEAR(armor)} const r = await (0,eval)(${JSON.stringify(String(g.assert))}); try { r.detail = { armorId: __L.armorId, d: r.detail }; } catch {} return r; })()`,
});
const ROWS = IDS.map((id) => ALL.find((g) => g.id === id)).filter(Boolean);
export const GATES = [...ROWS.map((g) => wearing(g, 'pan-4')), ...ROWS.map((g) => wearing(g, 'pan-1'))];
