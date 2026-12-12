#!/usr/bin/env node
/**
 * CALIMA — the TILLER generator (instruments; BIBLE §7.4 #3; M2 wave 2 "the look"). Original work: no third-party
 * asset is read. Built from the shared hull kit (`parts/kit.mjs`, M1.4a) and the plated shell (`parts/shell.mjs`), the
 * maker of the Plumb, the Peg and the Gauge.
 *
 *   node tools/build/instruments/gen-tiller.mjs [--out <dir>]
 *     -> public/models/instruments/tiller.glb   (hull, vial glass, the auger as a tool, LOD1 caster)
 *
 * THE CORRECTED TILLER (owner question Q1's default and the wave 1 ruling 7: "the Tiller that plays becomes the
 * corrected form in wave 2, so the herd gives cover"). The M1 body was three turned segments on a 1.30 m keel with
 * its drum lamp on a neck; the sightline passed under its belly (IN0: 0 m of her lee walk hidden in 29 of 32 cases).
 * This is the default form IN0 chose, finished (2.7 m, about 4.4 x 1.8 m):
 *   - a long PLATED HULL lofted on rounded sections, 1.34 m wide, belly 1.25 m, a crowned deck to 2.40 m: white enamel
 *     plates over gunmetal seams, brass rivets down every plate edge, a brass rubbing strake along each flank, the
 *     serial "06" in brass numerals on the bow flanks;
 *   - a DUST SKIRT of riveted enamel plates hanging from both flanks to 0.5 m over the ground (brass foot strips), and
 *     a bow and a stern plate to 0.9 m: the hull's sight shadow (src/instruments/lib/blockout.js form `built`);
 *   - SIX HIGH-KNEED STILTS outside the skirt (gunmetal thighs under enamel greaves, brass knee hubs at 1.9-2.05 m,
 *     enamel shins with a vermilion graduation, gunmetal pistons, riveted disc feet), alternating tripod. The thigh is
 *     1.0 m and the shin 2.0 m (M2 wave 3: at 0.6 / 1.95 the leg could not fold short enough for its own stance: the
 *     solver's fold limit, |l1 - l2| + 0.12 max(l1, l2) = 1.58 m, stood above the 1.36-1.39 m hip-to-plant distance of
 *     every stance, so each planted foot rode up and down by the shortfall and A45c read 0.052-0.056 m a step; now the
 *     limit is 1.24 m: tools/instruments/foot-slip-bench.mjs);
 *   - at the bow the LAMP: a kit lamp drum, long as a telescope barrel (brass bezel, the vernier on its face, a finder
 *     tube along its top, the vertical circle edge-on beside it) in a gunmetal U-yoke on a graduated brass turret ring,
 *     set OFF the centreline on the bow's right shoulder, with a levelling staff on the left: a theodolite set up on the
 *     hull, never a head with one eye and never on a neck (the `head` bone turns it in its yoke);
 *   - on the crown a turned enamel SEED HOPPER with a brass rim (the vernier) and a pale-ice LEVEL VIAL in a brass
 *     cradle under a tilted gyroscope ring; aft two ANTENNAE with spike finials to 2.70 m, the taller carrying a small
 *     faded orchil BANNER on a yard;
 *   - at the stern a turned collar and the coring AUGER (a tool node on `tail2`: Pry tears it off).
 *
 * M4 BUILD-OUT 3 (R-M4-99: the binding line-up's outline wins over the roster's 2.7 m): the hull, its skirt (the herd's
 * cover), the lamp and the auger stay where they were; the Tiller grows UP. Three HIP YOKES stand over the deck (a
 * gunmetal beam under an enamel cap on an A-frame pylon at each shoulder, a turned enamel hip housing at each end, 2.62 m),
 * the legs hang from them (thigh 1.12 m, shin 1.82 m, the knees at mid-height, the feet where they were), the main mast
 * stands on the middle yoke to 3.44 m (twice her height) with a spike beside it and one on the stern yoke, the end yokes'
 * housings carry spike finials; the hopper moves aft of the mast; the skirt is a pale weathered iron broken into bays
 * by white enamel straps; the white chin shelf under the lamp is gone (an open gunmetal bracket carries the turret).
 *
 * The rig keeps the M1 Tiller's bone set and order (pelvis, chest, neck, head, tail1, tail2, six legs x 3), so the
 * kind file, the gait, the herd and every staged row read the same skeleton. The GLB carries a `_BONE` attribute per
 * vertex and the autorig spec in `asset.extras.r5Rig`; `r5Size` is the design box [x, y, z] in metres.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { V, strut, ball, rbox, torus, plate, lathe, basis, at, AXIS_Z, cable } from '../lib/hs.mjs';
import {
  THREE, C, KBucket, mergeLabelled, finish, writeInstrument, solveKnee, numeralUV, lod1From, BAND, bandV,
  resetKitStats, rivet, rivetRing, lampDrum, limbRing, gyroRing, antenna, levelVial,
  KIT_TONE, gradTone,
} from './parts/kit.mjs';
import { loftShell, jointedLeg, skirtPlate, plateWhite } from './parts/shell.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const LANE = 'instruments';
export const RECIPE = 'tools/build/instruments/gen-tiller.mjs';
export const OUTPUTS = ['public/models/instruments/tiller.glb'];

/**
 * M4 build-out 2 (the creative director's change 5: "squat beige drums on stick legs"): the enamel is WHITE, as the
 * binding line-up's (the kit's #E6DCC8 bone read beige under the golden grade); the game's wear chips it to the iron at
 * every plate's seam (the edge field, loftShell `edgeField`) and yellows it in patches. The belly plates a step down.
 */
const EN = C.WHITE;
const ENAMEL_LOW = C.WHITE_LOW;
/** (fix round, fix 2) the nose: a dark lacquered iron, a step lighter than the joints' gunmetal so its plates read */
const NOSE = 0x3b3c40;
/**
 * The skirt's two gunmetals (a little lighter than the joints', so its plates and rivets still read). M4 build-out 2 fix
 * round (the blind judge: "a flat dark panel with brass slats, like a radiator ... the largest dark shape in the frame"):
 * a lighter warm iron, hung as overlapping lamellae set in under the hull's flank, so the hull shades it.
 */
// R-M4-99 (M4 build-out 3; round 2: "the dark skirt slab"): a pale weathered iron, two values a step apart, the run
// broken into bays by white enamel hanger straps at the leg stations (below), so it reads as hung plates in the hull's
// shade, not one dark slab (was 0x66676b / 0x5c5d61)
// M4 build-out 3 fix round (the blind judge's fix 1: "the near-white slatted skirt is now the brightest and largest shape
// in F38 and F23-tillerscale, a picket fence or radiator"): a DARK oiled iron again, two values a step apart, set further
// in under the hull's flank (x 0.57, the hull 0.67 wide) so the hull's overhang shades it, the hem ragged (three lengths)
// and the tips narrower (light between them), the hanger straps gunmetal (were white enamel): an undercarriage in shadow
const SKIRT = 0x45464a, SKIRT_B = 0x3a3b3f;

/** Design constants (before the recentre). */
export const TILLER = Object.freeze({
  sections: [
    { z: -1.78, w: 0.36, yb: 1.48, ym: 1.70, yt: 1.92, n: 2.6 },
    { z: -1.55, w: 0.56, yb: 1.32, ym: 1.68, yt: 2.12, n: 2.8 },
    { z: -0.95, w: 0.66, yb: 1.26, ym: 1.66, yt: 2.33, n: 3 },
    { z: 0.00, w: 0.67, yb: 1.25, ym: 1.66, yt: 2.40, n: 3 },
    { z: 0.95, w: 0.66, yb: 1.26, ym: 1.66, yt: 2.31, n: 3 },
    { z: 1.45, w: 0.58, yb: 1.32, ym: 1.68, yt: 2.10, n: 2.8 },
    { z: 1.68, w: 0.42, yb: 1.44, ym: 1.70, yt: 1.94, n: 2.6 },
  ],
  split: 0.3,                                   // the pelvis / chest seam
  skirtX: 0.57, skirtTop: 1.42, skirtBot: 0.5, skirtEnd: 0.66, skirtD: 0.03,
  endPlateBot: 0.9,
  // R-M4-99 (M4 build-out 3, the binding line-up's outline): the legs hang from three raised HIP YOKES over the deck
  // (hips at 2.62 m, was 1.62 on the hull's flank), the thighs 0.8 m and the shins 2.55 m (was 1.0 / 2.0: the solver's
  // fold limit |l1 - l2| + 0.12 max = 2.06 m stays under every stance's hip-to-plant distance, 2.3-2.8 m), the feet where
  // they were (the footprint: x 0.80, z 0 / +-1.48); the rows spread to z +-1.3 so a middle knee clears the end yokes;
  // the main mast on the middle yoke to 3.44 m (twice her 1.72 m), the hopper aft of it
  hipX: 0.84, hipY: 2.62, hipZ: 1.3, footX: 0.80, footZ: 1.48, footY: 0.13, thigh: 1.12, shin: 1.82, pad: 0.12,
  yokeY: 2.66,
  // (M4 build-out 3 fix round, the blind judge's fix 2: "the white oval cheek plate, the single lamp and the dark bracket
  // under it still make a one-eyed face") the turret and the drum stand 0.40 m higher, on one raked column, so the lens
  // sits above the bow's crown line (1.94-2.10 m) against the yokes, not on the white nose; the nose is dark iron
  chinY: 1.94, chinZ0: 1.52, chinZ1: 2.02, noseZ: 1.40,
  drumC: [0, 2.26, 1.56], drumR: 0.16, drumDepth: 0.44, drumOX: 0.22,
  hopperZ: -0.62, mastZ: 0, top: 3.44,
});

export async function build({ out = ROOT, file = null, preview = false } = {}) {
  resetKitStats();
  KIT_TONE.enamel = C.WHITE; KIT_TONE.ink = 'brass';   // fix round: brass graduations, no survey stripes (kit.mjs gradTone); M4 build-out 2: the line-up's white enamel (kit.mjs C.WHITE)
  const T = TILLER;
  const P = (r, h, surf, tone) => ({ r, h, surf, tone });
  const hull = new Map(), glass = new Map();
  const H = (b) => { if (!hull.has(b)) hull.set(b, new KBucket(`hull:${b}`)); return hull.get(b); };
  const GL = (b) => { if (!glass.has(b)) glass.set(b, new KBucket(`glass:${b}`)); return glass.get(b); };

  /* ------------------------------- the plated hull --------------------------- */
  const shellOpts = {
    // (fix round) the crown plate wider (its two seams at 0.06 / 0.94 ran mast to lens as one chipped line: "a crack");
    // the plates shade stiff (`stiff`: the judge's "inflated, padded vinyl")
    seamsU: [0.11, 0.22, 0.33, 0.5, 0.67, 0.78, 0.89], seamsZ: [-1.2, -0.45, T.split, 1.05, T.noseZ],
    rivetEvery: 0.25, uSteps: 40, zStep: 0.12, tone: EN, edgeField: true, stiff: 0.6,
    // (fix round, fix 2) the bow's last plates and its cap a dark lacquered iron: the white oval behind the lens is gone
    plateTone: (u0, u1, z0) => (z0 >= T.noseZ - 1e-6 ? NOSE : (u0 >= 0.33 && u1 <= 0.67) ? ENAMEL_LOW : plateWhite(u0, z0)),   // fix 6: plate to plate whites
  };
  const rear = loftShell(H('pelvis'), T.sections, { ...shellOpts, zMax: T.split, caps: [true, false] });
  loftShell(H('chest'), T.sections, { ...shellOpts, zMin: T.split, caps: [false, true], capTone: NOSE, capSurf: 'graphite' });
  const skin = rear;   // at(u, z) reads the whole run (the sections are shared)

  // the brass rubbing strake along each flank, just above the widest line
  for (const s of [1, -1]) {
    for (const [bone, za, zb] of [['pelvis', -1.62, T.split - 0.02], ['chest', T.split + 0.02, 1.56]]) {
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const z = za + (zb - za) * k / 12, q = skin.at(s > 0 ? 0.25 - 0.02 : 0.75 + 0.02, z);
        pts.push(q.p.clone().addScaledVector(q.n, 0.012));
      }
      cable(H(bone), pts, 0.02, { surf: 'bronze', tone: C.BRASS, segs: 24, radial: 6, wear: 0.6 });
    }
  }
  // brass hoops over the cross seams, crown to strake (the Gauge's hoops): the shell reads as riveted bands
  for (const [z, bone] of [[-1.2, 'pelvis'], [-0.45, 'pelvis'], [1.05, 'chest']]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const u = 0.27 + (0.46 * k) / 16, q = skin.at((u + 0.5) % 1, z);   // over the crown, flank to flank
      pts.push(q.p.clone().addScaledVector(q.n, 0.01));
    }
    cable(H(bone), pts, 0.018, { surf: 'bronze', tone: C.BRASS, segs: 32, radial: 5, wear: 0.6 });
  }
  // the keel: a gunmetal strip under the belly
  rbox(H('pelvis'), V(0, 1.235, -0.72), [0.26, 0.06, 1.9], 0.02, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.2 });
  rbox(H('chest'), V(0, 1.24, 0.85), [0.24, 0.06, 1.0], 0.02, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.2 });

  // the serial "06" in brass numerals on each bow flank
  for (const s of [1, -1]) {
    const q = skin.at(s > 0 ? 0.2 : 0.8, 1.05);
    const n = q.n.clone().setY(0).normalize();
    for (const [j, dgt] of [[0, 0], [1, 6]]) {
      const c = q.p.clone().addScaledVector(n, 0.006).add(V(0, 0, (j - 0.5) * 0.08 * s));
      const Mp = basis(V(0, 0, s), V(0, 1, 0), n.clone(), c);
      const mk = H('chest').mark();
      plate(H('chest'), [[-0.034, -0.048], [0.034, -0.048], [0.034, 0.048], [-0.034, 0.048]], 0.006, 0, Mp, { surf: 'bronze', tone: C.STAFF, wear: 0.1 });
      H('chest').decalSince(mk, { frame: Mp, fn: (p) => numeralUV(dgt, (p.x + 0.034) / 0.068, 1 - (p.y + 0.048) / 0.096) });
    }
  }

  /* ------------------------------- the dust skirt ---------------------------- */
  // (M4 build-out 2 fix round) the skirt hangs as overlapping LAMELLAE (each 0.26 m, turned 7 deg so its fore edge
  // stands proud of the next one's aft edge, like scales), every other one 5 cm shorter, set in under the hull's flank
  // (x 0.62, the hull is 0.67 wide), a lighter warm iron with a brass cap rivet: an undercarriage in the hull's shade,
  // not a flat panel with a radiator's slats. The occluding area is the same (blockout.js `built`: the hem at 0.5 m
  // amidships, rising to `skirtEnd` at the ends)
  const hemAt = (z) => T.skirtBot + (T.skirtEnd - T.skirtBot) * Math.pow(Math.min(1, Math.abs(z) / 1.66), 2.2);
  const LW = 0.26, PSI = 0.12;
  // each lamella tapers to 0.72 of its head at the hem, so the run hangs as a fringe with light between the tips
  const lamella = (bone, c, xA, zA, yb, w, tone, k, taper = 0.72) => {
    const h = T.skirtTop - yb, M = basis(xA, V(0, 1, 0), zA, V(c.x, yb + h / 2, c.z));
    const ch = taper < 1 ? 0.05 : 0.02, wb = w * taper;
    plate(H(bone), [[-wb / 2, -h / 2 + ch], [-wb / 2 + ch, -h / 2], [wb / 2 - ch, -h / 2], [wb / 2, -h / 2 + ch], [w / 2, h / 2 - 0.3], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - 0.3]], T.skirtD, 0.006, M,
      { surf: 'graphite', tone, wear: 0.45 });
    // one brass cap rivet at its head (fix round: the raised spine down its middle is gone, unseen in the hull's shade,
    // its triangles to the legs' mass)
    rivet(H(bone), new THREE.Vector3(0, h / 2 - 0.045, T.skirtD / 2).applyMatrix4(M), zA, k % 2 ? 0.016 : 0.013);
  };
  for (const s of [1, -1]) {
    for (const [za, zb, bone] of [[-1.66, T.split - 0.02, 'pelvis'], [T.split + 0.02, 1.62, 'chest']]) {
      const n = Math.max(2, Math.round((zb - za) / (LW - 0.04)));
      const step = (zb - za) / n;
      for (let k = 0; k < n; k++) {
        const mz = za + step * (k + 0.5);
        const xA = V(s * Math.sin(PSI), 0, s * Math.cos(PSI)), zA = V(s * Math.cos(PSI), 0, -s * Math.sin(PSI));
        lamella(bone, V(s * T.skirtX, 0, mz), xA, zA, hemAt(mz) + [0, 0.07, 0.03][k % 3], step + 0.05, k % 2 ? SKIRT_B : SKIRT, k, 0.6);
      }
      // the hanger rail under the strake and its hangers to the hull
      strut(H(bone), V(s * (T.skirtX - 0.01), T.skirtTop - 0.01, za + 0.03), V(s * (T.skirtX - 0.01), T.skirtTop - 0.01, zb - 0.03), 0.024, 0.024, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
      for (const f of [0.15, 0.5, 0.85]) {
        const z = za + (zb - za) * f, q = skin.at(s > 0 ? 0.31 : 0.69, z);
        strut(H(bone), V(s * (T.skirtX - 0.02), T.skirtTop - 0.02, z), q.p.clone().addScaledVector(q.n, -0.01), 0.018, 0.016, { surf: 'graphite', tone: C.GUNMETAL, sides: 6 });
      }
    }
  }
  // (R-M4-99) hanger straps over the lamellae at the three leg stations, rail to hem, brass-capped: the run reads as
  // three bays a side, not one slab (fix round: gunmetal, were white enamel, which lit the skirt as a fence)
  for (const s of [1, -1]) {
    for (const z of [T.hipZ, 0, -T.hipZ]) {
      const bone = z > T.split ? 'chest' : 'pelvis', x = s * (T.skirtX + 0.035), yb = hemAt(z) - 0.04;
      rbox(H(bone), V(x, (T.skirtTop + yb) / 2, z), [0.03, T.skirtTop - yb, 0.12], 0.01, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.5 });
      for (const y of [T.skirtTop - 0.06, yb + 0.05]) rivet(H(bone), V(x + s * 0.016, y, z), V(s, 0, 0), 0.014);
      strut(H(bone), V(x, yb - 0.005, z - 0.065), V(x, yb - 0.005, z + 0.065), 0.016, 0.016, { surf: 'bronze', tone: C.BRASS, sides: 6, wear: 0.6 });
    }
  }
  // bow and stern: four lamellae each to 0.9 m, square-cut and level (filmed at 9676a7c1: tapered and notched under the
  // lamp they read as a row of teeth under an eye, a face; BIBLE: never a face)
  for (const [z, s, bone] of [[1.62, 1, 'chest'], [-1.66, -1, 'pelvis']]) {
    const w = 1.12;
    for (let k = 0; k < 4; k++) {
      const x = -w / 2 + (w * (k + 0.5)) / 4;
      const xA = V(-s * Math.cos(PSI * 0.6), 0, s * Math.sin(PSI * 0.6)), zA = V(s * Math.sin(PSI * 0.6), 0, s * Math.cos(PSI * 0.6));
      lamella(bone, V(x, 0, z), xA, zA, T.endPlateBot, w / 4 + 0.04, k % 2 ? SKIRT_B : SKIRT, k, 1);
    }
    strut(H(bone), V(-w / 2, T.skirtTop - 0.01, z - s * 0.01), V(w / 2, T.skirtTop - 0.01, z - s * 0.01), 0.022, 0.022, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
  }

  /* ------------------------------- the bow: chin shelf, turret, lamp drum ------ */
  /* NOT A FACE (M2 wave 3; the wave 2 review: "from the front it can read as a face with one eye"). At wave 2 one round
   * drum sat on the bow's centreline over a chin shelf with a visor above it: a lit disc centred on a rounded hull, a
   * jaw under it and a brow over it, which is a one-eyed face. The theodolite now stands OFF the centreline on the
   * bow's right shoulder (T.drumOX), as a survey instrument is set up on a hull, not as a head: its shelf is a
   * bracket under it alone, the drum is a longer telescope barrel (T.drumDepth) with a finder tube along its top and the
   * instrument's vertical circle edge-on beside it (a line from the front, a graduated disc from the side), and the
   * visor (the brow) is gone. The left shoulder carries a levelling staff, so the bow reads as two different
   * instruments, never as a pair of eyes. */
  const OX = T.drumOX;
  // R-M4-99 (M4 build-out 3; round 2's check: "the lamp and the grey plate under it read as a cartoon face"): the white
  // chin shelf (a jaw under the lit drum) is gone. The turret stands on an OPEN gunmetal bracket: a turned boss under
  // its ring and two raked arms back into the hull's nose, so nothing pale sits under the lens
  const TUR = V(OX, T.chinY + 0.04, T.drumC[2] + 0.12);
  lathe(H('chest'), [P(0, 0, 'graphite', C.GUNMETAL), P(0.07, 0, 'graphite', C.GUNMETAL), P(0.1, 0.05, 'graphite', C.GUNMETAL), P(0.13, 0.1, 'bronze', C.BRASS), P(0.12, 0.12, 'graphite', C.GUNMETAL), P(0, 0.12, 'graphite', C.GUNMETAL)],
    at(TUR.x, TUR.y - 0.13, TUR.z), { segs: 16, wear: 0.4, crease: 30 });
  // (fix round, fix 2) one raked gunmetal column from the boss back into the nose's crown, a brass collar at its foot
  // (the two raked arms under the lens read as a mouth)
  strut(H('chest'), V(OX, TUR.y - 0.12, TUR.z), V(OX * 0.8, 1.84, T.noseZ + 0.02), 0.06, 0.045, { surf: 'graphite', tone: C.GUNMETAL, sides: 10 });
  strut(H('chest'), V(OX * 0.86, 1.96, T.noseZ + 0.18), V(OX * 0.84, 1.93, T.noseZ + 0.13), 0.062, 0.062, { surf: 'bronze', tone: C.BRASS, sides: 10, wear: 0.6 });
  limbRing(H('chest'), at(TUR.x, TUR.y, TUR.z), 0.12, 0.25, 0.022, { ticks: 24, faceSurf: 'bronze', faceTone: C.BRASS });
  rivetRing(H('chest'), TUR.clone().add(V(0, 0.012, 0)), V(0, 1, 0), 0.235, 10, 0.009);
  // the yoke (head bone): a gunmetal post, a cross bar, two enamel cheeks with brass trunnions
  const DR = V(OX + T.drumC[0], T.drumC[1], T.drumC[2]), DC = DR.clone().add(V(0, 0, T.drumDepth / 2));
  strut(H('neck'), TUR.clone().add(V(0, 0.01, 0)), TUR.clone().add(V(0, 0.07, 0)), 0.07, 0.06, { surf: 'graphite', tone: C.GUNMETAL, sides: 14 });
  strut(H('head'), V(OX - 0.27, TUR.y + 0.07, DC.z), V(OX + 0.27, TUR.y + 0.07, DC.z), 0.03, 0.03, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
  for (const s of [1, -1]) {
    plate(H('head'), [[-0.07, -0.02], [0.07, -0.02], [0.05, 0.27], [-0.05, 0.27]], 0.024, 0.005,
      basis(V(0, 0, -s), V(0, 1, 0), V(s, 0, 0), V(OX + s * 0.255, TUR.y + 0.07, DC.z)), { surf: 'glaze', tone: EN, wear: 0.45 });
    strut(H('head'), V(OX + s * (T.drumR + 0.005), DC.y, DC.z), V(OX + s * 0.285, DC.y, DC.z), 0.042, 0.042, { surf: 'bronze', tone: C.BRASS, sides: 12, wear: 0.6 });
    rivet(H('head'), V(OX + s * 0.286, DC.y, DC.z), V(s, 0, 0), 0.012);
  }
  const dr = lampDrum(H('head'), DR, V(0, 0, 1), { r: T.drumR, depth: T.drumDepth, ticks: 16 });
  // the vertical circle on the OUTBOARD trunnion: a graduated brass disc square to the axle, facing out (edge-on from the
  // bow, hidden behind the drum from her side of the hull; at wave 3's first film it stood inboard with an enamel rim
  // and read, beside the lit lens, as a second round feature)
  limbRing(H('head'), basis(V(0, -1, 0), V(1, 0, 0), V(0, 0, 1), V(OX + 0.31, DC.y, DC.z)), 0.05, 0.17, 0.016,
    { ticks: 36, faceSurf: 'bronze', faceTone: C.BRASS });
  // the finder: a slim brass tube along the barrel's top, toward the outboard side
  strut(H('head'), V(OX + 0.07, DR.y + T.drumR + 0.05, DR.z + 0.02), V(OX + 0.07, DR.y + T.drumR + 0.05, DR.z + T.drumDepth - 0.04), 0.024, 0.024, { surf: 'bronze', tone: C.BRASS, sides: 10, wear: 0.5 });
  for (const k of [0.2, 0.8]) strut(H('head'), V(OX + 0.05, DR.y + T.drumR - 0.01, DR.z + T.drumDepth * k), V(OX + 0.07, DR.y + T.drumR + 0.04, DR.z + T.drumDepth * k), 0.01, 0.01, { surf: 'graphite', tone: C.GUNMETAL, sides: 6 });
  // the levelling staff on the left shoulder: a gunmetal foot, an enamel staff with brass graduations (fix round: the
  // red-and-white survey stripes are gone from the line-up), a brass cap
  {
    const SX = -0.3, SZ = T.chinZ0 - 0.06;
    let y0s = 0;   // the hull's skin at x = SX on the bow (the left half of the section, u 0.5-1)
    for (let u = 0.5, best = Infinity; u <= 1; u += 0.005) { const q = skin.at(u, SZ).p; if (q.y > 1.66 && Math.abs(q.x - SX) < best) { best = Math.abs(q.x - SX); y0s = q.y; } }
    const y1s = y0s + 0.5;
    strut(H('chest'), V(SX, y0s - 0.05, SZ), V(SX, y0s + 0.04, SZ), 0.05, 0.045, { surf: 'graphite', tone: C.GUNMETAL, sides: 10 });
    strut(H('chest'), V(SX, y0s + 0.04, SZ), V(SX, y1s, SZ), 0.024, 0.022, { surf: 'glaze', tone: EN, sides: 8, wear: 0.4 });
    for (let k = 1; k <= 4; k++) {
      const y = y0s + 0.04 + (k * (y1s - y0s - 0.04)) / 5;
      strut(H('chest'), V(SX, y - 0.008, SZ), V(SX, y + 0.008, SZ), 0.0265, 0.0265, { surf: 'bronze', tone: C.BRASS, sides: 8, wear: 0.6 });
    }
    strut(H('chest'), V(SX, y1s, SZ), V(SX, y1s + 0.03, SZ), 0.03, 0.018, { surf: 'bronze', tone: C.BRASS, sides: 8, wear: 0.6 });
  }

  /* ------------------------------- the crown: hopper, vial, gyro, antennae ----- */
  const crown = (z) => skin.at(0, z).p;
  const HOP = crown(T.hopperZ).clone().add(V(0, -0.03, 0));
  const hopMk = H('pelvis').mark();
  lathe(H('pelvis'), [
    P(0, 0, 'graphite', C.GUNMETAL), P(0.26, 0, 'graphite', C.GUNMETAL), P(0.27, 0.04, 'glaze', EN),
    P(0.29, 0.10, 'glaze', EN), P(0.30, 0.13, 'bronze', C.BRASS), P(0.315, 0.16, 'bronze', C.BRASS),
    P(0.28, 0.17, 'graphite', C.GUNMETAL), P(0.22, 0.09, 'graphite', C.GUNMETAL), P(0, 0.09, 'graphite', C.GUNMETAL),
  ], at(HOP.x, HOP.y, HOP.z), { segs: 36, wear: 0.4, crease: 30 });
  H('pelvis').decalSince(hopMk, { frame: at(HOP.x, HOP.y, HOP.z), uPeriod: 6, fn: (p) => (p.y > 0.125 && p.y < 0.165 && Math.hypot(p.x, p.z) > 0.29
    ? [(Math.atan2(p.x, p.z) / (2 * Math.PI) + 0.5) * 6, bandV(BAND.vernier, 0.15 + (0.165 - p.y) / 0.04 * 0.7)] : null) });
  rivetRing(H('pelvis'), HOP.clone().add(V(0, 0.06, 0)), V(0, 1, 0), 0.282, 14, 0.009, { radial: true });
  // the level vial across the hopper's mouth in a brass cradle, a gyroscope ring round it
  const VC = HOP.clone().add(V(0, 0.2, 0));
  const vial = levelVial(H('pelvis'), GL('pelvis'), VC, V(1, 0, 0), { len: 0.34, r: 0.05 });
  for (const s of [1, -1]) {
    strut(H('pelvis'), V(s * 0.2, HOP.y + 0.16, HOP.z), V(s * 0.12, VC.y - 0.035, VC.z), 0.016, 0.014, { surf: 'bronze', tone: C.BRASS, sides: 6, wear: 0.6 });
  }
  gyroRing(H('pelvis'), VC, V(0, Math.cos(0.35), Math.sin(0.35)), 0.21, 0.013, { pivot: V(1, 0, 0), radial: 40 });
  // (R-M4-99) the masts stand on the hip yokes (below, after the legs): the main mast on the middle yoke to T.top

  /* ------------------------------- the stern collar and the auger -------------- */
  const TAIL0 = V(0, 1.66, -1.74), TAIL1 = V(0, 1.6, -1.98), TIP = V(0, 1.4, -2.42);
  lathe(H('tail1'), [
    P(0, 0, 'graphite', C.GUNMETAL), P(0.25, 0, 'graphite', C.GUNMETAL), P(0.26, 0.03, 'glaze', EN), P(0.24, 0.13, 'glaze', EN),
    P(0.235, 0.15, 'bronze', C.BRASS), P(0.2, 0.2, 'bronze', C.BRASS), P(0.15, 0.24, 'graphite', C.GUNMETAL), P(0, 0.24, 'graphite', C.GUNMETAL),
  ], at(TAIL0.x, TAIL0.y, TAIL0.z, new THREE.Matrix4().makeRotationX(-Math.PI / 2)), { segs: 28, wear: 0.4, panels: 4, gap: 3 });
  rivetRing(H('tail1'), TAIL0.clone().add(V(0, 0, -0.16)), V(0, 0, -1), 0.236, 10, 0.009, { radial: true });
  const AUGER = new KBucket('tiller-auger');
  {
    const d = TIP.clone().sub(TAIL1), len = d.length();
    const m = new THREE.Matrix4().compose(TAIL1, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1));
    const prof = [P(0, 0, 'graphite', C.GUNMETAL), P(0.11, 0, 'graphite', C.GUNMETAL), P(0.11, 0.04, 'bronze', C.BRASS)];
    for (let i = 0; i < 7; i++) {
      const h = 0.06 + (i / 7) * (len - 0.12), r = 0.115 * (1 - i / 8);
      prof.push(P(r, h, 'bronze', C.BRASS), P(r * 0.68, h + 0.035, 'graphite', C.CHROME));
    }
    prof.push(P(0, len, 'graphite', C.CHROME));
    lathe(AUGER, prof, m, { segs: 16, wear: 0.5, crease: 25 });
  }

  /* ------------------------------- the stilts --------------------------------- */
  const LEGS = [];
  for (const [row, hz, az, hinge, parent] of [['F', T.hipZ, T.footZ, 1, 'chest'], ['M', 0, 0, -1, 'pelvis'], ['H', -T.hipZ, -T.footZ, -1, 'pelvis']]) {
    for (const s of [1, -1]) {
      const id = (s > 0 ? 'R' : 'L') + row;
      const hip = V(s * T.hipX, T.hipY, hz), ankle = V(s * T.footX, T.footY, az);
      const knee = solveKnee(hip, ankle, hinge, T.thigh, T.shin);
      const toe = ankle.clone().add(V(s * 0.02, -0.11, 0.1));
      LEGS.push({ id, parent, hinge, hip, knee, ankle, toe, s, zs: Math.sign(az) });
    }
  }
  // (M4 build-out 2) the line-up's jointed frames: gunmetal bars with actuators under white-enamel guards rimmed in brass,
  // facing out of the body (and a little fore or aft by row), a big knee hub; was the M2 stick (a thin enamel greave and
  // an enamel staff shin, 0.052 / 0.043 m)
  for (const Lg of LEGS) jointedLeg(H, Lg, { thighR: 0.072, shinR: 0.064, pad: T.pad, boss: Lg.parent, tone: EN, mass: true });   // fix round, fix 5: the massed thigh, knee caps, tripod foot
  // R-M4-99 (M4 build-out 3; the binding line-up: tall, slender, long-legged, the legs hanging from a raised hip
  // housing, not bolted to the sides): three HIP YOKES stand over the deck, one per leg row. Each is a gunmetal box
  // beam across the hull under a white enamel cap with brass beads, carried on an A-frame pylon at each shoulder (two
  // gunmetal struts and an enamel gusset), and ends in a turned HIP HOUSING outboard of the hull (gunmetal root, white
  // enamel cowl, brass lip) from which the leg hangs. Brass spike finials crown the end yokes' housings.
  const YK = T.yokeY;
  for (const [z, bone, fin] of [[T.hipZ, 'chest', true], [0, 'pelvis', false], [-T.hipZ, 'pelvis', true]]) {
    // (M4 build-out 3 fix round, the blind judge's fix 3: "the flat black box beam across the top makes a rectangle, a
    // bed frame or a table") no beam spans the deck: each housing stands on its own raked pylon from the hull's
    // shoulder, with a gunmetal knuckle where the pylon meets it, so the front view is two angled shoulders per row
    const B = H(bone), xi = T.hipX - 0.2;
    for (const s of [1, -1]) {
      // the pylon: two raked gunmetal struts from the hull's shoulder up to the beam's end, an enamel gusset between them
      const top = V(s * (xi - 0.06), YK - 0.05, z);
      const feet = [-0.2, 0.2].map((dz) => { const q = skin.at(s > 0 ? 0.13 : 0.87, z + dz); return q.p.clone().addScaledVector(q.n, -0.02); });
      for (const f of feet) strut(B, f, top.clone().add(V(0, 0, (f.z - z) * 0.25)), 0.03, 0.026, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
      const fm = feet[0].clone().add(feet[1]).multiplyScalar(0.5), up = top.clone().sub(fm), h = up.length(); up.normalize();
      const nx = new THREE.Vector3().crossVectors(V(0, 0, 1), up).normalize();
      plate(B, [[-0.17, 0.04], [0.17, 0.04], [0.06, h - 0.06], [-0.06, h - 0.06]], 0.022, 0.006, basis(V(0, 0, 1), up, nx, fm), { surf: 'glaze', tone: EN, wear: 0.45 });
      for (const t of [0.3, 0.62]) rivet(B, fm.clone().addScaledVector(up, h * t).addScaledVector(nx, s * 0.014), nx.clone().multiplyScalar(s), 0.01);
      ball(B, top.clone().add(V(-s * 0.02, -0.02, 0)), 0.085, { surf: 'graphite', tone: C.GUNMETAL, w: 12, h: 8, wear: 0.3 });
      // the hip housing: a turned cowl along x, its mouth round the hip ball
      const x0 = s * (xi - 0.12), reach = Math.abs(T.hipX) - Math.abs(x0) - 0.03;
      const M = basis(V(0, s, 0), V(s, 0, 0), V(0, 0, -1), V(x0, T.hipY, z));
      // (fix round, fix 6: "more gunmetal than enamel at the joints") the cowl a dark gunmetal, its brass lip kept
      lathe(B, [P(0, -0.02, 'graphite', C.GUNMETAL), P(0.12, -0.02, 'graphite', C.GUNMETAL), P(0.15, 0.03, 'graphite', C.GUNMETAL), P(0.165, 0.06, 'graphite', C.GUNMETAL),
        P(0.17, reach * 0.62, 'graphite', C.GUNMETAL), P(0.155, reach * 0.8, 'bronze', C.BRASS), P(0.135, reach, 'bronze', C.BRASS), P(0.1, reach + 0.01, 'graphite', C.GUNMETAL), P(0.06, reach + 0.01, 'graphite', C.GUNMETAL)],
        M, { segs: 18, wear: 0.45, crease: 30 });
      rivetRing(B, V(x0 + s * reach * 0.36, T.hipY, z), V(s, 0, 0), 0.172, 8, 0.01, { radial: true });
      if (fin) {
        const fb = V(x0 + s * reach * 0.4, T.hipY + 0.165, z);
        lathe(B, [P(0, 0, 'bronze', C.BRASS), P(0.045, 0, 'bronze', C.BRASS), P(0.035, 0.04, 'bronze', C.BRASS), P(0.02, 0.06, 'bronze', C.BRASS)], at(fb.x, fb.y, fb.z), { segs: 10, wear: 0.6 });
        antenna(B, fb.clone().add(V(0, 0.05, 0)), fb.clone().add(V(s * 0.03, 0.34, 0)), { r: 0.011, finial: 0.09 });
      }
    }
  }
  // the masts: the main mast stands on the middle yoke's crown to T.top (a stepped foot, a gyroscope ring at its yard),
  // a shorter spike beside it and one on the stern yoke, raked aft (three verticals that read from far)
  {
    const MF = crown(T.mastZ).clone().add(V(0, -0.02, 0));   // (fix round) on the deck's crown: no beam to stand on
    lathe(H('pelvis'), [P(0, 0, 'graphite', C.GUNMETAL), P(0.13, 0, 'graphite', C.GUNMETAL), P(0.12, 0.05, 'glaze', EN), P(0.09, 0.09, 'glaze', EN),
      P(0.085, 0.1, 'bronze', C.BRASS), P(0.055, 0.13, 'bronze', C.BRASS), P(0, 0.13, 'bronze', C.BRASS)], at(MF.x, MF.y, MF.z), { segs: 20, wear: 0.5, crease: 30 });
    rivetRing(H('pelvis'), MF.clone().add(V(0, 0.07, 0)), V(0, 1, 0), 0.11, 8, 0.009, { radial: true });
    antenna(H('pelvis'), MF.clone().add(V(0.02, 0.12, 0)), V(0.02, T.top, T.mastZ), { r: 0.024, finial: 0.18, cross: 0.09 });
    antenna(H('pelvis'), MF.clone().add(V(-0.08, 0.1, 0.02)), V(-0.1, T.top - 0.42, T.mastZ + 0.04), { r: 0.014, finial: 0.1 });
    gyroRing(H('pelvis'), V(0.02, T.top - 0.5, T.mastZ), V(0, 1, 0), 0.085, 0.009, { radial: 24 });
    const RF = crown(-T.hipZ).clone().add(V(0, -0.02, 0));
    lathe(H('pelvis'), [P(0, 0, 'bronze', C.BRASS), P(0.05, 0, 'bronze', C.BRASS), P(0.04, 0.04, 'bronze', C.BRASS), P(0.025, 0.06, 'bronze', C.BRASS)], at(RF.x, RF.y, RF.z), { segs: 12, wear: 0.6 });
    antenna(H('pelvis'), RF.clone().add(V(0, 0.05, 0)), V(0, T.top - 0.62, -T.hipZ - 0.2), { r: 0.015, finial: 0.11 });
  }

  /* ------------------------------- recentre ----------------------------------- */
  const all = [...hull.values(), ...glass.values(), AUGER];
  const box = new THREE.Box3();
  for (const b of all) b.bounds(box);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y0 = box.min.y;
  for (const b of all) b.translate(-cx, -y0, -cz);
  const sh = (v) => [+(v.x - cx).toFixed(4), +(v.y - y0).toFixed(4), +(v.z - cz).toFixed(4)];
  const size = box.getSize(new THREE.Vector3());

  /* ------------------------------- rig spec ----------------------------------- */
  const rigSpec = {
    spine: [
      { name: 'pelvis', pos: sh(V(0, 1.7, -0.95)), r: 0.9 },
      { name: 'chest', pos: sh(V(0, 1.7, T.split)), r: 0.75 },
      { name: 'neck', pos: sh(TUR), r: 0.25 },
      { name: 'head', pos: sh(DC), r: 0.3, tip: sh(V(DC.x, DC.y, DR.z + T.drumDepth + 0.2)) },
    ],
    tail: [
      { name: 'tail1', pos: sh(TAIL0), r: 0.3 },
      { name: 'tail2', pos: sh(TAIL1), r: 0.25 },
    ],
    legGateY: +(T.hipY + 0.5 - y0).toFixed(4),
    legInboard: 0.5,
    legs: LEGS.map((Lg) => ({
      id: Lg.id, parent: Lg.parent, hinge: Lg.hinge,
      hip: sh(Lg.hip), knee: sh(Lg.knee), ankle: sh(Lg.ankle), toe: sh(Lg.toe),
      r: 0.22, restFoot: [sh(Lg.ankle)[0], sh(Lg.ankle)[2]],
    })),
  };
  const BONE_ORDER = [
    ...rigSpec.spine.map((s) => s.name), ...rigSpec.tail.map((s) => s.name),
    ...rigSpec.legs.flatMap((l) => [`${l.id}_thigh`, `${l.id}_shin`, `${l.id}_foot`]),
  ];
  const sockets = {
    lens: sh(dr.face), lensR: +dr.radius.toFixed(4),
    lantern: sh(VC), vial: sh(VC), vialLen: vial.len, vialR: vial.r,
    hopper: sh(HOP.clone().add(V(0, 0.1, 0))),
    auger: sh(TIP), augerRoot: sh(TAIL1),
    skirt: { x: T.skirtX, top: +(T.skirtTop - y0).toFixed(4), bottom: +(T.skirtBot - y0).toFixed(4) },
    top: +(size.y).toFixed(4),
    /** design space -> body space (the recentre): body = design + shift (blockout.js form `built` is in body space) */
    shift: [+(-cx).toFixed(4), +(-y0).toFixed(4), +(-cz).toFixed(4)],
  };

  const hullAll = mergeLabelled(hull, BONE_ORDER, 'tiller-hull');
  const glassAll = mergeLabelled(glass, BONE_ORDER, 'tiller-vial');
  finish(AUGER, { occluders: [hullAll], rays: 28, dist: 0.4, footBand: 0, lamps: [], verdigris: 0.3 });
  const fin = finish(hullAll, { occluders: [glassAll, AUGER], rays: 28, dist: 0.4, footBand: 0.6, lamps: [], verdigris: 0.5 });   // fix 6: the brass more tarnished (was 0.3)
  const lod1 = await lod1From(hullAll, 0.22, 'tiller-lod1');   // I-04: LOD1 <= 40 % of LOD0 (0.3 until M4 build-out 2: the jointed legs' triangles)

  const ICE = new THREE.Color(C.ICE);
  const target = file || path.join(out, OUTPUTS[0]);
  const stats = await writeInstrument([
    { bucket: hullAll, role: 'hull', material: { name: 'r5-tiller-hull' } },
    // the vial: pale-ice glass lit from inside, the only emissive surface (the lamp's iris is the lamp system's)
    { bucket: glassAll, role: 'sensor', material: { name: 'r5-tiller-vial-glass', emissive: [ICE.r, ICE.g, ICE.b], baseColor: [0.07, 0.11, 0.12, 1] } },
    { bucket: AUGER, role: 'tool', material: { name: 'r5-tiller-hull', anchor: sockets.augerRoot } },
    { bucket: lod1, role: 'lod1', material: { name: 'r5-tiller-hull' } },
  ], {
    file: target,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: {
      r5Rig: rigSpec, r5BoneOrder: BONE_ORDER,
      r5Size: [+size.x.toFixed(4), +size.y.toFixed(4), +size.z.toFixed(4)],
      r5Sockets: sockets,
      r5Generator: { name: RECIPE, design: 'tiller', form: 'built (M2 wave 2: the skirted six-stilt hull; M4 build-out 3: the legs hung from raised hip yokes, R-M4-99)', kit: 'M1.4a', licence: 'original work (generated), no third-party assets' },
    },
  });
  const res = {
    kind: 'tiller', file: path.relative(out, target), bytes: stats.bytes, tris: stats.tris, meshTris: stats.meshTris, verts: stats.verts,
    materials: stats.materials, textures: stats.textures, bones: BONE_ORDER.length, legs: LEGS.length, aoMean: +fin.aoMean.toFixed(3),
    size: { x: +size.x.toFixed(3), y: +size.y.toFixed(3), z: +size.z.toFixed(3) },
    knees: LEGS.map((Lg) => +(Lg.knee.y - y0).toFixed(3)),
  };
  if (preview) res._buckets = { hull: [hullAll, AUGER], glass: [glassAll], lamps: [{ at: sockets.lens, r: dr.radius }], size };
  return res;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i >= 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(JSON.stringify(r));
}
