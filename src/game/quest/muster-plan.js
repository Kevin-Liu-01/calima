/**
 * "THE MUSTER" (Chainman Isk; the Leveler Muster below the Pinned Cliff), THE PLAN (Milestone 4, area F). Pure data:
 * no THREE, no DOM, no ctx. Every word is src/game/text/quests/the-muster.json (W4, part two).
 *
 * The stages are hour three's beats with quest 'the-muster' (tools/gates/systems/hour-three.mjs BEATS), in the run's
 * order, so the runner reads `ctx.quests['the-muster'].report().reached` by the beat's own id:
 *   isk           Isk's scene 'isk' at the pegged lines (he speaks first)
 *   line-broken   'line:broken': the staff lamp darkened (one arrow) and the cord parted at two pegs (HR3). No Leveler
 *                 is ever struck: Levelers have no hit points (bible 4)
 *   dredge-seen   the Dredge sighted ('sighted' { kind: 'dredge' })
 *   haul-taut     'haul:survived': a Haul Taut she stood clear of
 *   couplings     'coupling:broken' with count 2 (the Dredge counts its own breaks; two and the rear goes inert)
 *   reel          'pry' { part: 'reel' }: bronze cable
 * Not live yet: Isk, the Levelers, the Screed on its line and the Dredge are other areas' (C, D, E); this plan, its
 * words and their test stand ready for the live quest that installs with the Flank.
 */
export const MUSTER_ID = 'the-muster';

/** What the quest pays: the Muster's lines cut for the day; the reel's bronze cable is the pry's own (bible 7.11). */
export const MUSTER_REWARD = Object.freeze({ items: Object.freeze([]), lines: 'cut' });

/** The stages (QuestSpine's shape; each a checkpoint). */
export const MUSTER_STAGES = Object.freeze([
  { id: 'isk', type: 'talk', npc: 'isk', scene: 'isk', anchor: 'isk' },
  { id: 'line-broken', type: 'event', event: 'line:broken', anchor: 'line-2', turns: { done: 'cord-2' } },
  { id: 'dredge-seen', type: 'event', event: 'sighted', where: { kind: 'dredge' }, anchor: 'pinned', turns: { done: 'dredge-first' } },
  { id: 'haul-taut', type: 'event', event: 'haul:survived', anchor: 'pinned', turns: { start: 'slack-near' } },
  { id: 'couplings', type: 'event', event: 'coupling:broken', where: { count: 2 }, anchor: 'pinned', turns: { done: 'coupling-2' } },
  { id: 'reel', type: 'event', event: 'pry', where: { part: 'reel' }, anchor: 'pinned', turns: { done: 'reel' } },
].map((s) => Object.freeze({ checkpoint: true, ...s })));

/** HR3: a pegged line is broken only when its cord is parted at two pegs (src/world/sites/muster-layout.js). */
export const CORD_CUTS = 2;
/** Bible 7.11: break two of the Dredge's six couplings and its rear segments go inert. */
export const COUPLINGS = Object.freeze({ of: 6, inert: 2 });
