/**
 * M3 area G1: THE WEAPON ROWS WORN WITH RUNG 3 ("the kite and the bow still deploy and stow on every rung"). The kept rows
 * as they are (tools/gates/hero-sweep/kept-rows.mjs), with pan-3 put on her through her own loadout before each one; each
 * row's detail says what she wore. An --extra-rows file of tools/gates/hero-sweep/session.mjs:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/wrong-tide/rung3-kept.mjs
 */
import { GATES as ALL } from '../hero-sweep/kept-rows.mjs';
const IDS = ['A100-lance-holster', 'A103-melee-contact-sync', 'A105-melee-while-moving', 'A-stow-clearance'];
const WEAR = `const __L=window.__CTX__.player.hero.loadout; await __L.equipArmor('pan-3'); window.__CTX__.player.hero.update?.(0); await new Promise((r)=>setTimeout(r,400));`;
export const GATES = IDS.map((id) => ALL.find((g) => g.id === id)).filter(Boolean).map((g) => ({
  ...g,
  setup: `(async()=>{ ${WEAR} return await (0,eval)(${JSON.stringify(String(g.setup || ''))}); })()`,
  assert: `(async()=>{ ${WEAR} const r = await (0,eval)(${JSON.stringify(String(g.assert))}); try { r.detail = { armorId: __L.armorId, d: r.detail }; } catch {} return r; })()`,
}));
