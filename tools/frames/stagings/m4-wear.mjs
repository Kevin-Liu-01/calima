/**
 * M4 area G-b's customization frames (bible §8.4: trim and colour scheme; the wrap's violet locked). Contract: ./index.mjs.
 * Filmed only when named.
 *
 *   F93          the Character page (the brief's F93: "wrap style, half-cape, trim, scheme; no violet control"), the
 *                Starter worn with DUNE and OXBLOOD chosen on the page itself (CharacterPage.choose)
 *   F93-salt     Brea in the Starter as made (BASALT, PLUM LEATHER; the frame id keeps its first name), three-quarter front, in the late sun
 *   F93-dune     the same lens: DUNE and OXBLOOD
 *   F93-ash      the same lens: ASH GREY and TAR BLACK
 * In each, her head wrap and every violet of the set must be the same violet as in F93-salt.
 * Everything a hook changes is undone (the set as made put back on her).
 */
export const lane = 'm4-wear';

const LENS = { mode: 'orbit', yawRel: 28, dist: 3.3, height: 1.25, target: 'body', fov: 40 };
const PLACE = { hour: 16.5, weather: 'trade', at: { en: [-316.9, -264.9] }, bearing: 315 };
const HER = [{ name: 'Brea, the whole figure', kind: 'hero', minPx: 300 }];
const WRITTEN = 'the same violet on her wrap and her smock in every choice; the linen and the leather visibly re-dyed';
const look = (id, what) => ({ id, subject: `Brea in the Starter, ${what}, three-quarter front`, in: 'M4', ...PLACE, camera: LENS,
  state: { pose: 'idle', hud: false, simIdle: true }, subjects: HER, ref: { written: WRITTEN }, note: 'M4 area G-b' });

export const frames = [
  { id: 'F93', subject: 'the Character page: the Starter worn, DUNE and OXBLOOD chosen', in: 'M4', hour: 16, weather: 'trade', at: 'rest', bearing: 200,
    camera: { mode: 'screen', screen: 'character' }, state: { pose: 'idle', hud: true },
    subjects: [{ name: 'the customization rows', kind: 'dom', selector: '[data-wear-row="scheme"]', minPx: 16 }],
    ref: { written: 'wrap style, half-cape, trim, scheme; the wrap locked violet; no violet control; the word WEAR; no level, XP or purchase' }, note: 'M4 area G-b' },
  look('F93-salt', 'BASALT and PLUM LEATHER (as made)'),
  look('F93-dune', 'DUNE and OXBLOOD'),
  look('F93-ash', 'ASH GREY and TAR BLACK'),
];
// the three looks on the pinned clock (her idle at one phase in all three, so only the cloth's colour differs)
export const STAGED = Object.fromEntries(frames.map((f) => [f.id, f.id === 'F93' ? 'wall' : 'sim']));


async function worldLook(f, api) {
  const C = api.C, W = await import('/src/ui/wear.js');
  const pick = { 'F93-salt': ['basalt', 'plum'], 'F93-dune': ['dune', 'oxblood'], 'F93-ash': ['ash', 'tar'] }[f.id];
  W.applyWear(C.player, { rung: 'starter', scheme: pick[0], trim: pick[1] });
  api.undo(() => W.applyWear(C.player, { rung: 'starter', scheme: 'basalt', trim: 'plum' }));
}

/** Put on again last (the pose and the hour may have swapped her materials), then record what it reached. */
async function lookFreeze(f, api) {
  const C = api.C, W = await import('/src/ui/wear.js');
  const pick = { 'F93-salt': ['basalt', 'plum'], 'F93-dune': ['dune', 'oxblood'], 'F93-ash': ['ash', 'tar'] }[f.id];
  const r = W.applyWear(C.player, { rung: 'starter', scheme: pick[0], trim: pick[1] });
  await api.sleep(400);
  // what the choice reached (run.json sim.out.wear): each outfit mesh, its material, whether it has a sheet and the step
  const O = C.player?.hero?.outfit;
  const mt0 = (m) => (Array.isArray(m.material) ? m.material[0] : m.material);
  const wear = { pick, r, state: W.wearState(C.player), armorId: C.player?.hero?.loadout?.armorId ?? null,
    meshes: (O?.meshes || []).map((m) => ({ name: m.name, mat: mt0(m)?.name, map: !!mt0(m)?.map, fade: !!mt0(m)?.userData?.fadeU, visible: m.visible,
      key: typeof mt0(m)?.customProgramCacheKey === 'function' ? String(mt0(m).customProgramCacheKey()) : null })),
    others: [] };
  C.player?.model?.traverse?.((o) => { if (o.isMesh && o.visible && !(O?.meshes || []).includes(o)) wear.others.push(`${o.name}:${mt0(o)?.name}`); });
  if (api.sim?.out) api.sim.out.wear = wear;
  if (!r.materials && pick[0] !== 'basalt') api.standIn('the choice reached no outfit material: ' + JSON.stringify(r));
  if (wear.state.wrapTouched) api.standIn('her wrap carries the step');
}

async function pageWear(f, api) {
  const C = api.C, P = C.menus?.character;
  if (!P?.choose) { api.standIn('no Character page with customization in this build'); return; }
  if (P.wornRung() !== 'starter') api.standIn('she does not wear the Starter: ' + P.wornRung());
  const a = P.choose('starter', 'scheme', 'dune'), b = P.choose('starter', 'trim', 'oxblood');
  api.undo(() => { P.choose('starter', 'scheme', 'basalt'); P.choose('starter', 'trim', 'plum'); });
  if (!a || !b) api.standIn('the page refused the choice');
  await api.sleep(700);
}

export const stagings = {
  F93: { beforeFreeze: pageWear },
  'F93-salt': { world: worldLook, beforeFreeze: lookFreeze },
  'F93-dune': { world: worldLook, beforeFreeze: lookFreeze },
  'F93-ash': { world: worldLook, beforeFreeze: lookFreeze },
};
