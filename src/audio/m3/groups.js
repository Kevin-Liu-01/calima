/** Every Milestone 3 recipe by group and name, for the bank builder (tools/gates/audio/build-bank.mjs). */
import { GROUPS as CLOTH } from './recipes.js';
import { GROUPS as MUSIC } from './score.js';
import { VOICE_LIST } from './voices.js';
import { renderVoice } from './voicegen.js';

export const GROUPS = Object.freeze({ ...CLOTH, ...MUSIC, VOICE: Object.fromEntries(VOICE_LIST.map(([set, , , v]) => [set, (seed) => renderVoice(v, seed)])) });
