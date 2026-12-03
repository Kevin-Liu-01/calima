/**
 * THE SPECIES (area H, M3.9; FA1, FA2; BIBLE §3.5 for regions and loot). BIBLE §3.5 gives no densities: the numbers here
 * are starting values (*), animals per hectare of the region's ground they may stand on. Speeds and distances are metres
 * and seconds. `contact`: the soft dark under it (half width and length in m, z forward, k its depth). `stride` is the metres one cycle of the walk (or run) clip covers, so feet do not slide. Pure data.
 */
const S = (o) => Object.freeze({ ...o, regions: Object.freeze(o.regions), clips: Object.freeze(o.clips), loot: Object.freeze(o.loot), drops: Object.freeze((o.drops || []).map(Object.freeze)) });

export const SPECIES = Object.freeze([
  S({ id: 'rabbit', contact: { w: 0.12, l: 0.2, z: 0, k: 0.62 }, name: 'Rabbit', regions: ['holds', 'caldera'], density: 6, moves: 'walk', triCap: 8000, clips: ['idle', 'graze', 'walk', 'run', 'death'], loot: ['hide', 'meat'],
    drops: [{ id: 'hide', n: 1 }, { id: 'meat', n: 1 }], scareM: 9, homeM: 8, walk: 0.75, run: 5.5, stride: { walk: 0.42, run: 1.5 }, fleeM: [9, 16], idleS: [2.5, 8], half: 0.13, hit: { y: 0.11, r: 0.17 }, drawM: 75, detail: 0, hp: 1 }),
  S({ id: 'giant-lizard', contact: { w: 0.13, l: 0.36, z: -0.04, k: 0.68 }, name: 'Giant Lizard', regions: ['malpais', 'holds'], density: 6, moves: 'walk', triCap: 8000, clips: ['idle', 'walk', 'run', 'death'], loot: ['scale', 'meat'],
    drops: [{ id: 'scale', n: 2 }, { id: 'meat', n: 1 }], scareM: 6, homeM: 6, walk: 0.28, run: 2.8, stride: { walk: 0.2, run: 0.42 }, fleeM: [5, 10], idleS: [5, 16], half: 0.17, hit: { y: 0.07, r: 0.17 }, drawM: 60, detail: 1, hp: 1 }),
  S({ id: 'gull', contact: { w: 0.11, l: 0.16, z: 0.02, k: 0.5 }, name: 'Gull', regions: ['pans'], density: 4, moves: 'fly', triCap: 8000, clips: ['fly', 'glide', 'idle', 'walk', 'death'], loot: ['feather'],
    drops: [{ id: 'feather', n: 3 }], scareM: 11, homeM: 22, walk: 0.35, run: 0.5, air: 9, height: [9, 20], circle: [12, 26], stride: { walk: 0.16, run: 0.16 }, idleS: [2, 6], half: 0.09, hit: { y: 0.21, r: 0.22 }, drawM: 180, detail: 2, hp: 1, hours: [6, 20], lands: true }),
  S({ id: 'shearwater', contact: { w: 0.11, l: 0.16, z: 0, k: 0.5 }, name: 'Shearwater', regions: ['pans', 'flank'], density: 2.5, moves: 'fly', triCap: 8000, clips: ['fly', 'glide', 'idle', 'death'], loot: ['feather'],
    drops: [{ id: 'feather', n: 2 }], scareM: 8, homeM: 40, walk: 0, run: 0, air: 13, height: [2.5, 6], circle: [26, 42], stride: { walk: 1, run: 1 }, idleS: [6, 14], half: 0.09, hit: { y: 0.1, r: 0.2 }, drawM: 160, detail: 2, hp: 1, hours: [18, 20.75], lands: false }),
  S({ id: 'blind-crab', contact: { w: 0.1, l: 0.11, z: 0.01, k: 0.75 }, name: 'Blind Crab', regions: ['holds'], density: 0, moves: 'ambient', triCap: 8000, clips: ['idle', 'walk'], loot: [],
    drops: [], scareM: 0, homeM: 0, walk: 0, run: 0, stride: { walk: 1, run: 1 }, idleS: [4, 11], half: 0.05, hit: null, drawM: 30, detail: 3, hp: 0 }),
  // FA2: built, with its clips, on the slate only; no spawn until its regions are built (Milestone 4)
  S({ id: 'goat', contact: { w: 0.3, l: 0.55, z: -0.06, k: 0.42 }, name: 'Feral Goat', regions: ['cloudline', 'flank', 'caldera'], density: 0, moves: 'walk', triCap: 8000, clips: ['idle', 'graze', 'walk', 'run', 'death'], loot: ['hide', 'horn', 'meat'],
    drops: [{ id: 'hide', n: 2 }, { id: 'horn', n: 2 }, { id: 'meat', n: 2 }], scareM: 16, homeM: 14, walk: 0.8, run: 6, stride: { walk: 0.85, run: 2 }, fleeM: [18, 30], idleS: [3, 9], half: 0.38, hit: { y: 0.55, r: 0.45 }, drawM: 120, detail: 0, hp: 2, slateOnly: true }),
]);
const byId = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const speciesById = (id) => byId[id] || null;
