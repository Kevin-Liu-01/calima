/**
 * MILESTONE 3 FAUNA STAGINGS (area H; M3 briefs §3.3 F64: "the fauna sheet: rabbit, giant lizard, gull, shearwater, blind
 * crab, each at 10 m; each within its triangle cap, in its own region's light, mid-clip; five lenses, one sheet") and the
 * goat on the slate (FA2). Merged by ./index.mjs; filmed only when named (`film.mjs --only F64-rabbit,...`). Each lens
 * stands 10 m from its animal; the field of view is narrow (a rabbit is 0.4 m long) and is given in the frame.
 *
 * A frame carries its animals as data (`fauna`: what src/world/fauna/live.js `stage` takes; `up` metres over the ground).
 */
import { heightAt } from '../../../src/world/island/recipe.js';
import { poolLevel, basin, POOL } from '../../../src/world/fauna/jameo.js';

export const lane = 'm3-fauna';
const D2R = Math.PI / 180;

/** A lens 10 m from (x, z), looking along `bearing` at a point `up` m over the ground there (or at y). */
function frame(id, subject, { x, z, up = 0.1, y = null, bearing, eye = 1.3, fov, hour, weather = 'trade', fauna, written, h = 0.2, air = false }) {
  const lx = x - Math.sin(bearing * D2R) * 10, lz = z + Math.cos(bearing * D2R) * 10, ly = heightAt(lx, lz) + eye, ty = y ?? heightAt(x, z) + up;
  return {
    id, subject, in: 'M3', hour, weather, at: { en: [+lx.toFixed(2), +(-lz).toFixed(2)] }, bearing,
    camera: { mode: 'eye', eye, pitch: +(Math.atan2(ty - ly, 10) / D2R).toFixed(2), fov }, state: { pose: 'idle', hud: false }, fauna,
    subjects: [{ name: `the ${fauna[0].species}`, kind: 'shapes', minPx: 40, shapes: [{ id: fauna[0].species, kind: 'cylinder', x: fauna[0].x, z: fauna[0].z, r: h * 0.5, h, ...(air ? { y0: +(ty - h / 2).toFixed(2) } : {}) }] }],
    ref: { written: `${written} Lens 10 m away, vertical field of view ${fov} deg.` },
  };
}
const rx = -112.98, rz = 232.16, gx = -313.4, gz = 268.4, sx = -320.5, sz = 261.3, lx = 291, lz = 216, crabY = poolLevel(heightAt) - 0.03;
/** An animal's heading (radians, 0 = +z) that shows its side to a lens looking along `bearing`, turned `off` deg toward it. */
const side = (bearing, off = 25, left = 1) => Math.atan2(Math.sin((bearing + left * (90 + off)) * D2R), -Math.cos((bearing + left * (90 + off)) * D2R));
const frames0 = [
  frame('F64-rabbit', 'a rabbit in the Holds, mid-hop', { x: rx, z: rz, up: 0.12, bearing: 80, eye: 1.8, fov: 6, hour: 17.5, h: 0.25, fauna: [{ species: 'rabbit', x: rx, z: rz, heading: side(80), clip: 'walk', t: 0.3 }, { species: 'rabbit', x: rx + 0.55, z: rz - 0.55, heading: side(80, 10, -1), clip: 'idle', t: 0.2 }], written: 'F64: a rabbit in the ash fields, evening light, mid-hop; a second one sitting up behind it.' }),
  frame('F64-lizard', 'a giant lizard in the Malpais, mid-stride', { x: lx, z: lz, up: 0.07, bearing: 345, eye: 1.8, fov: 4.2, hour: 10.5, h: 0.2, fauna: [{ species: 'giant-lizard', x: lx, z: lz, heading: side(345, 30), clip: 'walk', t: 0.3 }], written: 'F64: a giant lizard on the cold lava, morning light from behind the lens, mid-stride.' }),
  frame('F64-gull', 'a gull over the Pans, mid-wingbeat', { x: gx, z: gz, up: 2.2, bearing: 135, fov: 10, hour: 17, h: 0.5, air: true, fauna: [{ species: 'gull', x: gx, z: gz, up: 2, heading: side(135, 30), clip: 'fly', t: 0.2, roll: 0.18 }], written: 'F64: a gull over the salt pans, late sun, mid-wingbeat.' }),
  frame('F64-gullstand', 'a gull standing on the Pans', { x: gx, z: gz, up: 0.22, bearing: 135, fov: 5, hour: 17, h: 0.35, fauna: [{ species: 'gull', x: gx, z: gz, heading: side(135, 15), clip: 'idle', t: 0.02 }], written: 'lane frame: the gull on the ground, its folded wing.' }),
  frame('F64-shearwater', 'a shearwater at dusk, mid-glide', { x: gx, z: gz, up: 2.4, bearing: 135, fov: 9, hour: 19, h: 0.45, air: true, fauna: [{ species: 'shearwater', x: gx, z: gz, up: 2.3, heading: side(135, 35), clip: 'glide', t: 0.3, roll: -0.4 }], written: 'F64: a shearwater low over the salt pans at dusk, mid-glide, banked.' }),
  frame('F64-crab', 'blind crabs at the Jameo pool', { x: POOL.x + 0.1, z: POOL.z, y: crabY, bearing: 60, eye: 2.6, fov: 6, hour: 13, h: 0.3, air: true, fauna: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * 0.785 + 0.3, r = 0.58 + (i % 3) * 0.07; return { species: 'blind-crab', x: +(POOL.x + Math.cos(a) * r).toFixed(3), z: +(POOL.z + Math.sin(a) * r).toFixed(3), heading: +(i * 1.9).toFixed(2), clip: i % 2 ? 'walk' : 'idle', t: (i * 0.17) % 1, pool: true }; }), written: 'F64: pale blind crabs round a dark pool at the Jameo, mid-clip.' }),
  frame('F64-goat', 'the feral goat on the slate', { x: sx, z: sz, up: 0.55, bearing: 315, fov: 9, hour: 13, h: 0.9, fauna: [{ species: 'goat', x: sx, z: sz, heading: side(315, 25), clip: 'walk', t: 0.3 }], written: 'FA2: the goat with its clips, flat open ground; placed in Milestone 4.' }),
  // FA5's cost frame (never judged): 26 animals 8-48 m off the same Holds lens, a normal lens
  { ...frame('F64-cost', 'the fauna cost frame: 14 rabbits and 12 lizards near her in the Holds', { x: rx, z: rz, up: 0.12, bearing: 80, fov: 55, hour: 17.5, h: 0.16, written: 'lane frame (FA5): measured only.',
    fauna: Array.from({ length: 26 }, (_, i) => { const r = 8 + (i * 1.6), a = (80 + ((i * 37) % 70) - 35) * D2R; return { species: i % 2 && i < 25 ? 'giant-lizard' : 'rabbit', x: +(rx - Math.sin(80 * D2R) * 10 + Math.sin(a) * r).toFixed(2), z: +(rz + Math.cos(80 * D2R) * 10 - Math.cos(a) * r).toFixed(2), heading: i, clip: i % 3 ? 'walk' : 'idle', t: (i * 0.13) % 1, lod: true }; }) }) },
];
void basin;
// (M3 exit fix) F64-cost's subject is what it is for, the 26 animals in its lens, not the close-up frames' one rabbit at a
// 40 px floor: at the exit its first rabbit (8 m off, 0.16 m tall, through fov 55) was 21 px and the frame was refused.
// Each animal is a small cylinder on its spot, at least 4 px tall, whole in the safe area and not behind the ground; at
// least 18 of the 26 (over two thirds: from the lens's 9 m eye the farthest 5 of them lie beyond a rise, Node 19 of 26)
{
  const c = frames0.find((f) => f.id === 'F64-cost');
  c.subjects = [{ name: 'the cost frame\'s animals (>= 18 of 26 in the lens)', kind: 'shapes', min: 18, minPx: 4, inLens: 1,
    shapes: c.fauna.map((a, i) => ({ id: `${a.species}-${i + 1}`, kind: 'cylinder', x: a.x, z: a.z, r: a.species === 'rabbit' ? 0.12 : 0.1, h: a.species === 'rabbit' ? 0.25 : 0.2 })) }];
}
export const FRAMES = Object.freeze(frames0);

const hook = {
  async world(f, api) {
    const C = api.C, F = C.fauna, cam = C.camera, V = f.camera.fov;
    // the narrow lens, held: combat eases the camera's fov back toward play's every frame (a 9 deg lens was filmed at 25.7)
    Object.defineProperty(cam, 'fov', { configurable: true, enumerable: true, get: () => V, set: () => {} }); cam.updateProjectionMatrix();
    api.undo(() => { delete cam.fov; cam.fov = 55; cam.updateProjectionMatrix(); });
    if (!F?.stage) { api.standIn('no live fauna in this build'); return; }
    if (f.id === 'F64-lizard') { const M = C.terrain?.malpais; if (M?.ensure) { const ok = await Promise.race([M.ensure(), api.sleep(20000).then(() => 'timeout')]); if (ok !== true) api.standIn('the Malpais was not built'); api.undo(() => M.release()); } }
    const pool = f.fauna.some((a) => a.pool);
    if (pool) { F.ensurePool(); api.undo(() => { F.pool?.dispose(); F.pool = null; }); }
    const list = await Promise.race([F.stage(f.fauna.map((a) => ({ ...a, y: a.up != null ? C.terrain.getHeight(a.x, a.z) + a.up : undefined }))), api.sleep(20000).then(() => null)]);
    if (!list) api.standIn('the fauna did not load in 20 s');
    api.undo(() => F.clearStage());
  },
};
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, hook])));
