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
    // (fix round) the calling's own build, not only its colour: the wide plaited straw hat (`hat: 'palm'` on every Trader)
  },
  sailor: {
    name: 'the Sailor', motto: 'Braves the waters',
    // (fix round, the blind judge on F21 at 637b75e1: the second Sailor's #3D4D70 shirt "reads as a clean modern navy T-shirt";
    //  bible §6.1, the Pan Houses' cloth is salt-white and orchil. `shirtFaded` is the sea's indigo gone to a sun-bleached
    //  orchil-grey, saturation 0.23 (was 0.45), in a pale slub weave; `skirt` the short wrap the Sailor ties over the trousers)
    cloth: { shirt: '#D2C5A8', sleeve: '#C9BCA0', shirtIndigo: '#3D4D70', shirtFaded: '#6C6482', sleeveFaded: '#625B77', trousers: '#17151A', tie: '#28324F', apron: '#5C3D29', skirt: '#2F2B37' },
    weave: { shirt: 'bandIndigo', sleeve: 'bandIndigo', shirtIndigo: 'pinCream', shirtFaded: 'slubPale', tie: 'tickCream', skirt: 'bandCream' },
  },
  healer: {
    name: 'the Healer', motto: 'Restores balance',
    // (fix round, the blind judge on F21 at 637b75e1: the smock filmed #270B0E, hue 353, "maroon or oxblood, not plum"; the sun's
    //  warmth turns a dye about 20 deg toward red on film. The smock #5B3747 (hue 333) -> #5A425E (hue 291, films about 310), the
    //  skirt #47293A -> #3E2A40; the shawl's two ends a deep orchil in an ochre woven zig-zag (they were flat pink cards);
    //  `poncho` the Healer's layered poncho-shawl, a gold-ochre wool under the cream shawl, its border woven in cream)
    cloth: { sleeve: '#DCD2BD', smock: '#5A425E', skirt: '#3E2A40', cloak: '#9C8556', shawl: '#E3DACA', shawlEnd: '#4F2A5C', poncho: '#9A7840' },
    weave: { skirt: 'embOchreWide', shawl: 'embOchre', cloak: 'zigCream', shawlEnd: 'zigOchreFine', poncho: 'zigCream' },
  },
  harvester: {
    name: 'the Harvester', motto: 'Feeds the island',
    cloth: { smock: '#D6CAAE', sleeve: '#CDBFA3', belt: '#4F2A5C', apron: '#E4E0D6', legs: '#4A4A50' },
    weave: { smock: 'checkMadder', belt: 'embOchre' },
  },
};
