/**
 * M3 area G1: THE WEAPON ROWS WORN WITH RUNG 3 ("the kite and the bow still deploy and stow on every rung"). The kept rows
 * as they are (tools/gates/hero-sweep/kept-rows.mjs), with pan-3 put on her through her own loadout before each one; each
 * row's detail says what she wore. An --extra-rows file of tools/gates/hero-sweep/session.mjs:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/wrong-tide/rung3-kept.mjs
 *   (pick rows with --extra-only A101-lance-grip@pan-3,A101-lance-grip@pan-1,...)
 */
import { GATES as ALL } from '../hero-sweep/kept-rows.mjs';
// (M3 wave 6: A101, A102, A104 and A106 joined; the wave 5 check found the lane had run only the four that passed. Each
//  row's id ends in the armour it is run in.)
const IDS = ['A100-lance-holster', 'A101-lance-grip', 'A102-melee-body-motion', 'A103-melee-contact-sync', 'A104-melee-self-clear', 'A105-melee-while-moving',
  'A106-melee-approach-immovable', 'A-stow-clearance'];
// (wave 6) each row twice: '@pan-3' in rung 3 and '@pan-1' in the Starter, each put on through her loadout before the row,
// so the two outfits can share one session in any order (session.mjs --extra-only picks the ids)
const WEAR = (armor) => `const __L=window.__CTX__.player.hero.loadout; await __L.equipArmor('${armor}'); window.__CTX__.player.hero.update?.(0); await new Promise((r)=>setTimeout(r,400));`;
const wearing = (g, armor) => ({
  ...g,
  id: `${g.id}@${armor}`,
  setup: `(async()=>{ ${WEAR(armor)} return await (0,eval)(${JSON.stringify(String(g.setup || ''))}); })()`,
  assert: `(async()=>{ ${WEAR(armor)} const r = await (0,eval)(${JSON.stringify(String(g.assert))}); try { r.detail = { armorId: __L.armorId, d: r.detail }; } catch {} return r; })()`,
});
const ROWS = IDS.map((id) => ALL.find((g) => g.id === id)).filter(Boolean);
export const GATES = [...ROWS.map((g) => wearing(g, 'pan-3')), ...ROWS.map((g) => wearing(g, 'pan-1'))];
