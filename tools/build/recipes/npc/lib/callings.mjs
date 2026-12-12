/**
 * CALIMA — the callings' palettes and trims (M4 build-out 2, the people at Brea's level; bible §4 shared dress language,
 * §6.1 the nine callings; the creative director's change 15: "the people wear near-identical off-white tunics").
 *
 * The bible keeps each people's cloth: the Pan Houses' salt-white and cream linen, the Holds' ash and black wool with rust
 * and carmine, the Fogcatchers' green-grey felt, each with one small orchil-violet accent. A CALLING gives a person their
 * second cloth, their weave and their trim on top of that ground, so the nine read apart in a crowd while Brea stays the one
 * violet block:
 *
 *   the Harvester   ochre and madder: a madder-checked smock, the belt orchil with the ochre tick stitched along it
 *   the Trader      indigo and ochre: the traded cloth; indigo-pinstriped shirt, indigo trousers, an ochre-ticked sash
 *   the Sailor      sea indigo and tar: a cream shirt with indigo bands (or indigo with cream pinstripes), tar trousers
 *   the Healer      plum and ochre: an ochre-embroidered cream shawl over a plum smock, the long plum skirt in stitched rows
 *   the Elder       cream and orchil piping on a sheet of her own (Ansel, people/saltrow) / green-grey felt (Tavo)
 *   the Farmer, the Dreamer, the Guard, the Scholar: the Holds' and the Fogcatchers' dyed wool on sheets of their own
 *                   (lib/kit-sheet.mjs, people/fogcatchers); their weaves are the kit painters' (not this table yet)
 *
 * `cloth` is what each slot of the calling's outfit is dyed (a hex of its own per slot, so a person's `dyes` can re-dye one
 * slot), `weave` the pattern each slot is woven or stitched in (src/world/npc/people/cloth-patterns.js; a person's
 * `patterns` re-weaves one slot, keyed by the slot's hex, 'plain' for none).
 *
 * Plain words: what colour each kind of worker's clothes are, and which stripes or stitching they carry.
 */
export const CALLINGS = {
  trader: {
    name: 'the Trader', motto: 'Connects the island',
    cloth: { shirt: '#DCCFB2', sleeve: '#D3C5A7', trousers: '#2F3A57', sash: '#6B3F74', sashAlt: '#B08236', strap: '#5C3D2A', feet: '#6C5A40' },
    weave: { shirt: 'pinIndigo', sleeve: 'pinIndigo', sash: 'embOchre', sashAlt: 'tickCream' },
  },
  sailor: {
    name: 'the Sailor', motto: 'Braves the waters',
    cloth: { shirt: '#D2C5A8', sleeve: '#C9BCA0', shirtIndigo: '#3D4D70', trousers: '#17151A', tie: '#28324F', apron: '#5C3D29' },
    weave: { shirt: 'bandIndigo', sleeve: 'bandIndigo', shirtIndigo: 'pinCream', tie: 'tickCream' },
  },
  healer: {
    name: 'the Healer', motto: 'Restores balance',
    cloth: { sleeve: '#DCD2BD', smock: '#5B3747', skirt: '#47293A', cloak: '#9C8556', shawl: '#E3DACA', shawlEnd: '#6B3F73' },
    weave: { skirt: 'embOchreWide', shawl: 'embOchre', cloak: 'zigCream' },
  },
  harvester: {
    name: 'the Harvester', motto: 'Feeds the island',
    cloth: { smock: '#D6CAAE', sleeve: '#CDBFA3', belt: '#4F2A5C', apron: '#E4E0D6', legs: '#4A4A50' },
    weave: { smock: 'checkMadder', belt: 'embOchre' },
  },
};
