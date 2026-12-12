#!/usr/bin/env node
/**
 * CALIMA — THE DREDGE'S SURFACES (Milestone 4 wave 2, area E; bible §7.4 #11, §7.2, §7.3; brief §8 DR1, DR9, DR10).
 * Original work: no third-party asset is read. Dressed by the M3 kinds' own hands (gen-m3-art.mjs `DRESS`) and the
 * shared hull kit (parts/kit.mjs): weathered white enamel plates over gunmetal, tarnished brass trim and rivets, pale-ice
 * glass, flat survey ink; baked AO, the dust band, verdigris in the brass crevices.
 *
 *   node tools/build/instruments/gen-dredge.mjs [--out <dir>]   -> public/models/instruments/dredge.glb
 *
 * ONE SOURCE. Every part's place and size is the accepted grey form's (src/instruments/kinds/dredge/form.js
 * segmentParts, TRAIN): the silhouette, the lamp, the cutter, the reel and the six couplings stand where the rules read
 * them. Only their surfaces are made here, plus small trim that stays inside the form's box (12.0 x 1.62 x 1.4 m; the
 * two spike finials reach 1.46 m, inside DR1's +-0.1).
 *
 * THE STORY ON THE HULL (what a player reads at a glance). A cable-laying train: the bronze cable comes off the reel at
 * the back, runs forward along the train's back through a brass fairlead on every drum, and goes down at the front
 * behind the cutter roller that opens the sand for it. Each drum is a plated enamel barrel with its number on a brass
 * plate, a thin vermilion graduation band round its middle, brass hoops and bearing rings at its ends. Each pair of legs
 * is a pair of telescoping survey-tripod legs: the enamel sleeve is fixed on the drum's flank, the lower leg slides in
 * it (the rules' foot lift), brass clamp collars, a rubber-soled foot. Each coupling is a universal joint inside a brass
 * gimbal ring 0.36 m across with a pale-ice glass seal that glows while the joint is live (the weak point reads).
 * The lamp is a theodolite drum on a turntable and yoke on the first drum's right shoulder (limb circle, vernier, plate
 * level), never a lens on a neck. No head, no jaw, no tail, no eye: the cutter is a ribbed roller ACROSS the path on one
 * side arm, the reel a spool on a frame.
 *
 * THE RIG. One hull, labelled per moving piece (`_BONE`): seg1..seg7 (a drum with its hips, sleeves, hoops, fairlead,
 * its rear coupling and the next drum's front yoke stays on its own drum), leg1R..leg7L (the sliding lower leg and its
 * foot, 14), cutter (spins about its axle), reel (spins about its axle). The game skins it rigidly
 * (src/instruments/kinds/dredge/art.js): one draw for the hull, one for the glass, one caster. `asset.extras.r5Bones`
 * gives each label's rest anchor in the body frame (the straight train, y up from the ground, +z forward, the front
 * drum's centre at z = 0) and, for a leg, the direction it slides.
 *
 * Budgets (DR1): <= 80 k triangles; textures: the kit's 256 x 256 decal atlas and its 8 x 4 palette (inside a 1024 set).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { V, strut, rbox, lathe, at, basis, AXIS_Z, AXIS_X } from '../lib/hs.mjs';
import {
  THREE, C, KBucket, mergeLabelled, finish, writeInstrument, resetKitStats, kitStats,
  rivet, rivetRing, antenna, staff, limbRing, levelVial, numeralUV,
} from './parts/kit.mjs';
import { DRESS } from './gen-m3-art.mjs';
import { segmentParts, TRAIN, DREDGE_ROSTER, LAMP_FACE } from '../../../src/instruments/kinds/dredge/form.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const LANE = 'instruments';
export const RECIPE = 'tools/build/instruments/gen-dredge.mjs';
export const OUTPUT = 'public/models/instruments/dredge.glb';
export const TRI_CAP = DREDGE_ROSTER.triCap;

const { P, frameOf, edges, bead, hoop, bolt, platedCyl, turned, platedBox, limb, weather, BRASS, IRON } = DRESS;
const { drumR: R, drumL: DL, pitch: PITCH, axisY: AY } = TRAIN;

/** The labels in bone order (the game's skeleton order). */
export const BONES = Object.freeze([
  ...Array.from({ length: 7 }, (_, i) => `seg${i + 1}`),
  ...Array.from({ length: 7 }, (_, i) => [`leg${i + 1}R`, `leg${i + 1}L`]).flat(),
  'cutter', 'reel',
]);

/** Segment i's frame in the body (rest) frame: its drum's axis at (0, AY, -PITCH i). */
const segM = (i) => new THREE.Matrix4().makeTranslation(0, AY, -PITCH * i);
const segP = (i, x, y, z) => V(x, y, z).applyMatrix4(segM(i));
const ROPE = 0x8a6a3a;          // bronze wire rope (a little darker and browner than the brass trim)
const SALT = 0xd9d4c8;          // a dried salt line low on the hull (it works the waterline)
// fix round (the judge's FIX LIST 1): the shells a clean white enamel, high in value and low in saturation (the kit's
// cream ENAMEL went salmon in the Flank's 18:00 haze), over a dark gunmetal belly, ends, hips and legs
const SHELL = 0xf1f0ec;
const BANNER = 0x7a6a96;        // the survey banner: a faded violet (FIX LIST 6)
const VIAL_AT = [];             // level-vial rings' glass (the emissive bucket) filled by the masts

/** A bronze wire rope along a polyline: a tube, its strands drawn as a helical light / dark lay in the vertex colour. */
function rope(b, pts, r = 0.028, { radial = 7, segs = null, lay = 0.05 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const L = curve.getLength(), n = segs ?? Math.max(8, Math.round(L / 0.08));
  const g = new THREE.TubeGeometry(curve, n, r, radial, false);
  // the lay: brightness by the angle round the tube against the distance along it (three strands)
  const P0 = g.attributes.position, u = new Float32Array(P0.count);
  for (let i = 0; i < P0.count; i++) { const ring = Math.floor(i / (radial + 1)), k = i % (radial + 1); u[i] = (ring / n) * L / lay + (k / radial) * 3; }
  const nonIdx = g.toNonIndexed();
  const ui = new Float32Array(nonIdx.attributes.position.count);
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i++) ui[i] = u[idx[i]];
  b.add(nonIdx, { surf: 'bronze', tone: ROPE, wear: 0.5 });
  // colour the lay after the add (colorFn has no index): darken one third of each strand's turn
  const n0 = b.pos.length / 3 - ui.length;
  for (let i = 0; i < ui.length; i++) {
    const f = ui[i] % 1, d = f < 0.33 ? 0.62 : f < 0.4 ? 0.85 : 1.0;
    b.col[(n0 + i) * 3] *= d; b.col[(n0 + i) * 3 + 1] *= d; b.col[(n0 + i) * 3 + 2] *= d;
  }
  g.dispose(); nonIdx.dispose();
}

/** A small brass plate with an engraved numeral (the segment's number), on the drum's flank facing out along n. */
function numberPlate(b, c, n, up, d) {
  const w = 0.11, h = 0.13, t = 0.008, right = new THREE.Vector3().crossVectors(up, n).normalize();
  const M = basis(right, up, n, c);
  rbox(b, V(0, 0, 0), [w + 0.02, h + 0.02, t], 0.004, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 1, matrix: M });
  const g = new THREE.PlaneGeometry(w, h);
  const mk = b.mark();
  b.add(g, { surf: 'bronze', tone: 0xc9a466, wear: 0.4, matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, t / 2 + 0.0015)) });
  b.decalSince(mk, { frame: M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, t / 2 + 0.0015)), fn: (p) => numeralUV(d, (p.x + w / 2) / w * 1.0, 1 - (p.y + h / 2) / h) });
  g.dispose();
}

/** A drum end: a dished gunmetal cap, a brass bearing ring with the vernier, a hub boss on the axis. s = +1 front, -1 back. */
function drumEnd(b, i, s) {
  const z = s * (DL / 2);
  // local +Y points out of the drum's end (along +z at the front, -z at the back)
  const M = segM(i).multiply(at(0, 0, z, AXIS_Z.clone()));
  if (s < 0) M.multiply(new THREE.Matrix4().makeRotationX(Math.PI));
  // the cap (a shallow dish) inside the drum's lip
  lathe(b, [P(R * 0.95, -0.01, 'graphite', C.GUNMETAL), P(R * 0.9, 0.0, 'graphite', C.GUNMETAL), P(R * 0.55, 0.035, 'graphite', C.GUNMETAL), P(0.13, 0.05, 'graphite', C.GUNMETAL), P(0, 0.05, 'graphite', C.GUNMETAL)], M, { segs: 24, wear: 0.3, crease: 35 });
  // the bearing ring (a limb circle with the vernier on its outward face)
  limbRing(b, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0)), 0.2, 0.3, 0.025, { ticks: 12, segs: 20 });
  // the hub boss
  turned(b, segP(i, 0, 0, z + s * 0.08).toArray(), 0.12, 0.1, 0.09, 'z', 'graphite', C.GUNMETAL, 0.4);
}

/**
 * The drum (fix round, the judge's FIX LIST 1 and 2: machined plate, not cooperage). Three large plates: two white enamel
 * shell plates over the top 240 deg and a dark gunmetal belly plate under it, so every drum reads white over dark in the
 * evening grade; a dark gunmetal collar at each end; ONE flat brass band round the middle; a short rivet row along each
 * belly seam; its number on a brass plate on both shoulders. No staves, no hoops, no panel beads.
 */
function drum(b, i) {
  const c = segP(i, 0, 0, 0), M = segM(i).multiply(at(0, 0, 0, AXIS_Z.clone()));
  const hh = DL / 2, col = 0.085, e = 0.02;
  // the core (inside, gunmetal: what shows through a seam)
  lathe(b, [P(0, -hh, 'graphite', C.GUNMETAL), P(R * 0.965, -hh, 'graphite', C.GUNMETAL), P(R * 0.965, hh, 'graphite', C.GUNMETAL), P(0, hh, 'graphite', C.GUNMETAL)], M, { segs: 20, wear: 0.3, crease: 40 });
  // lathe angle 0 is straight down (AXIS_Z): the belly plate spans +-60 deg of it, the two shell plates the rest
  const shell = [P(R * 0.975, -hh + col, 'glaze', SHELL), P(R, -hh + col + e, 'glaze', SHELL), P(R, hh - col - e, 'glaze', SHELL), P(R * 0.975, hh - col, 'glaze', SHELL)];
  const mk = b.mark();
  lathe(b, shell, M, { segs: 36, panels: 2, gap: 1.6, phiStart: Math.PI / 3, phiLength: (Math.PI * 4) / 3, wear: 0.25, crease: 40 });
  // the plates' edge field: a narrow band at the seams and ends (gentle chipping only at the very edge)
  const I = M.clone().invert(), q = V(0, 0, 0);
  edges(b, mk, (p) => {
    q.copy(p).applyMatrix4(I);
    const ph = Math.atan2(q.x, q.z), seams = [Math.PI / 3, Math.PI, -Math.PI / 3];
    const side = Math.min(...seams.map((a) => Math.abs(Math.atan2(Math.sin(ph - a), Math.cos(ph - a))))) * R, end = hh - col - Math.abs(q.y);
    return 1 - Math.min(side, end) / 0.025;   // 0.05 chipped every seam into a dotted line (F86 at 64653397)
  });
  const belly = [P(R * 0.975, -hh + col, 'graphite', C.GUNMETAL), P(R + 0.004, -hh + col + e, 'graphite', C.GUNMETAL), P(R + 0.004, hh - col - e, 'graphite', C.GUNMETAL), P(R * 0.975, hh - col, 'graphite', C.GUNMETAL)];
  lathe(b, belly, M, { segs: 10, phiStart: -Math.PI / 3 + 0.01, phiLength: (Math.PI * 2) / 3 - 0.02, wear: 0.35, crease: 40 });
  // the end collars: dark gunmetal, a little proud, a rolled lip
  for (const s of [-1, 1]) {
    const z0 = s * hh, z1 = s * (hh - col);
    const prof = s > 0
      ? [P(R * 0.97, z1, 'graphite', C.GUNMETAL), P(R + 0.014, z1 + 0.008, 'graphite', C.GUNMETAL), P(R + 0.014, z0 - 0.012, 'graphite', C.GUNMETAL), P(R * 0.96, z0, 'graphite', C.GUNMETAL)]
      : [P(R * 0.96, z0, 'graphite', C.GUNMETAL), P(R + 0.014, z0 + 0.012, 'graphite', C.GUNMETAL), P(R + 0.014, z1 - 0.008, 'graphite', C.GUNMETAL), P(R * 0.97, z1, 'graphite', C.GUNMETAL)];
    lathe(b, prof, M, { segs: 32, wear: 0.4, crease: 40 });
  }
  // the one brass band round the middle: flat, 6 cm, its edges rolled
  lathe(b, [P(R + 0.002, -0.03, 'bronze', C.BRASS), P(R + 0.012, -0.024, 'bronze', C.BRASS), P(R + 0.012, 0.024, 'bronze', C.BRASS), P(R + 0.002, 0.03, 'bronze', C.BRASS)], M, { segs: 36, wear: 0.5, crease: 40 });
  // a short rivet row along each belly seam (plate held to the frame)
  for (const a of [Math.PI / 3, -Math.PI / 3]) for (let k = 0; k < 5; k++) {
    const z = -hh + col + 0.1 + (k / 4) * (DL - 2 * col - 0.2), n = V(Math.sin(a), -Math.cos(a), 0);
    rivet(b, segP(i, n.x * (R + 0.003), n.y * (R + 0.003), z), n, 0.011);
  }
  drumEnd(b, i, 1);
  drumEnd(b, i, -1);
  for (const sx of [1, -1]) {
    // the number plate on the shoulder (an engraved brass numeral, the family's mark), in the front plate's third
    const a = sx * 0.95, n = V(Math.sin(a), Math.cos(a), 0);
    const up = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
    numberPlate(b, segP(i, Math.sin(a) * (R + 0.01), Math.cos(a) * (R + 0.01), 0.28), n, up, (i + 1) % 10);
  }
  void c;
}

/** The fairlead on top of the drum: two brass cheeks with a roller between them, the cable passes over it; a spike finial. */
function fairlead(b, i) {
  const y0 = R - 0.01;
  rbox(b, segP(i, 0, y0 + 0.02, 0.0), [0.16, 0.04, 0.2], 0.01, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 1 });
  for (const sx of [-1, 1]) {
    rbox(b, segP(i, sx * 0.065, y0 + 0.08, 0.0), [0.018, 0.12, 0.14], 0.006, { surf: 'bronze', tone: C.BRASS, wear: 0.6, segs: 1 });
    bolt(b, segP(i, sx * 0.075, y0 + 0.09, 0.0), V(sx, 0, 0), 0.012, 0.01);
  }
  turned(b, segP(i, 0, y0 + 0.07, 0.0).toArray(), 0.03, 0.03, 0.11, 'x', 'graphite', C.GUNMETAL, 0.4);
}

/**
 * The silhouette's kit (fix round, FIX LIST 6; the family's finials, never a row of spikes down the back): a survey
 * ranging pole on drums 2 and 6 (banded vermilion and white, a brass finial, top 1.40 m) and on drum 4 a gyroscope mast
 * (a brass gimbal ring round a glowing level vial, top 1.42 m). Each stands on the drum's left shoulder, off the cable.
 */
function mast(b, glass, i) {
  const a = -0.55, n = V(Math.sin(a), Math.cos(a), 0), base = segP(i, n.x * (R - 0.01), n.y * (R - 0.01), -0.3);
  turned(b, base.toArray(), 0.05, 0.04, 0.05, 'y', 'graphite', C.GUNMETAL, 0.3);
  if (i === 3) {
    const top = segP(i, n.x * (R - 0.01), 1.34 - AY - 0.07, -0.3);
    strut(b, base, top, 0.016, 0.013, { ...IRON, sides: 8 });
    const c = top.clone().add(V(0, 0.07, 0));
    // the gimbal: two crossed brass rings round the vial
    hoop(b, c.toArray(), 'y', 0.085, 0.008, { radial: 24, tube: 4 });
    hoop(b, c.toArray(), 'x', 0.085, 0.007, { radial: 24, tube: 4 });
    levelVial(b, glass, c, V(0, 0, 1), { len: 0.12, r: 0.02 });
    strut(b, c.clone().add(V(0, 0.085, 0)), c.clone().add(V(0, 0.115, 0)), 0.008, 0.002, { ...BRASS, sides: 6 });
  } else {
    const top = segP(i, n.x * (R - 0.01), 1.40 - AY - 0.06, -0.3);
    staff(b, base, top, 0.017, 0.015, { sides: 8, face: V(-1, 0, 0) });
    strut(b, top, top.clone().add(V(0, 0.06, 0)), 0.012, 0.002, { ...BRASS, sides: 6 });
    strut(b, top.clone().add(V(0, -0.012, 0)), top.clone().add(V(0, 0.012, 0)), 0.022, 0.022, { ...BRASS, sides: 8 });
  }
}

/** The hip and the fixed upper sleeve of one telescoping leg; returns the sliding lower leg's line (body frame). */
function hipAndSleeve(b, i, sx) {
  // the right leg rakes forward, the left back (form.js TRAIN.hipZ, footZ: an open V from either side)
  const hz = sx * TRAIN.hipZ, fz = sx * TRAIN.footZ;
  const hip = segP(i, sx * 0.5, -0.06, hz), foot = segP(i, sx * TRAIN.footX, -AY + 0.03, fz);
  const top = segP(i, sx * 0.53, -0.1, hz), d = foot.clone().sub(top), L = d.length(); d.normalize();
  // the hip block: plated, a pin across it with brass caps (a hinge in the drum's cross plane)
  rbox(b, hip, [0.14, 0.22, 0.3], 0.03, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 1 });
  // an enamel cap over the hip's outer face, brass-edged (the leg's root reads white against the dark drum end)
  rbox(b, hip.clone().add(V(sx * 0.075, 0.02, 0)), [0.02, 0.16, 0.24], 0.008, { surf: 'glaze', tone: SHELL, wear: 0.4, segs: 1 });
  strut(b, hip.clone().add(V(0, 0, -0.16)), hip.clone().add(V(0, 0, 0.16)), 0.045, 0.045, { ...IRON, sides: 12 });
  for (const s of [-1, 1]) { strut(b, hip.clone().add(V(0, 0, s * 0.16)), hip.clone().add(V(0, 0, s * 0.18)), 0.05, 0.04, { ...BRASS, sides: 12 }); rivet(b, hip.clone().add(V(0, 0, s * 0.182)), V(0, 0, s), 0.012); }
  // the sleeve: enamel with the graduations, a brass collar at each end, a clamp screw on the lower collar
  const s0 = top.clone(), s1 = top.clone().addScaledVector(d, L * 0.68);   // the banded sleeve runs two thirds down: the far leg reads under the belly
  staff(b, s0, s1, 0.074, 0.068, { sides: 10, face: V(sx, 0, 0) });
  for (const [q, rr] of [[s0, 0.083], [s1, 0.078]]) strut(b, q.clone().addScaledVector(d, -0.025), q.clone().addScaledVector(d, 0.025), rr, rr, { ...BRASS, sides: 10 });
  // the knee: a gunmetal clamp block at the sleeve's mouth with a brass wing screw (the leg's joint reads at 9-14 m)
  rbox(b, s1.clone(), [0.15, 0.09, 0.15], 0.02, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.35, segs: 1 });
  const clamp = s1.clone().add(V(sx * 0.085, 0, 0));
  strut(b, s1.clone().add(V(sx * 0.07, 0, 0)), clamp, 0.012, 0.012, { ...IRON, sides: 6 });
  strut(b, clamp.clone().add(V(0, -0.035, 0)), clamp.clone().add(V(0, 0.035, 0)), 0.012, 0.012, { ...BRASS, sides: 6 });
  return { top, foot, d, L };
}

/** The sliding lower leg (its own label): a gunmetal tube with a worn bright band, a brass collar, a rubber-soled foot. */
function lowerLeg(b, line) {
  const { top, foot, d, L } = line;
  const a = top.clone().addScaledVector(d, L * 0.56), e = foot.clone().addScaledVector(d, -0.05);
  strut(b, a, e, 0.052, 0.05, { surf: 'chrome', tone: C.CHROME, sides: 12, wear: 0.35 });   // worn bright steel: it shows on dark sand
  // the band the sleeve wipes bright (worn steel) just below the sleeve's mouth
  strut(b, top.clone().addScaledVector(d, L * 0.7), top.clone().addScaledVector(d, L * 0.76), 0.054, 0.054, { ...IRON, sides: 12 });
  strut(b, e.clone().addScaledVector(d, -0.04), e, 0.062, 0.062, { ...BRASS, sides: 12 });
  // the foot: an ankle ball, a pad with a rubber sole (flat on the sand)
  const y0 = foot.y - 0.03, M = at(foot.x, y0, foot.z);
  lathe(b, [P(0, 0, 'rubber', 0x23201d), P(0.128, 0, 'rubber', 0x23201d), P(0.132, 0.024, 'graphite', C.GUNMETAL), P(0.11, 0.048, 'graphite', C.GUNMETAL), P(0.05, 0.06, 'bronze', C.BRASS), P(0.045, 0.085, 'graphite', C.GUNMETAL), P(0, 0.09, 'graphite', C.GUNMETAL)], M, { segs: 12, wear: 0.4, crease: 35 });
}

/**
 * The coupling behind drum i (a weak point, DR6): the rear hub's fork, the spider with four brass pin caps, a brass
 * gimbal ring 0.36 m across round it (normal along the train) and, inside it, the pale-ice glass seal (`glass`). The next
 * drum's fork is that drum's (see `frontFork`).
 */
function coupling(b, glass, i) {
  const z = -0.75, c = segP(i, 0, 0, z);
  // the rear fork: two gunmetal tines from the hub, up and down (the cross pin is vertical in this fork)
  for (const s of [-1, 1]) {
    strut(b, segP(i, 0, s * 0.06, -0.62), segP(i, 0, s * 0.105, z + 0.02), 0.032, 0.03, { ...IRON, sides: 10 });
    turned(b, segP(i, 0, s * 0.118, z).toArray(), 0.03, 0.03, 0.03, 'y', 'bronze', C.BRASS, 0.6);
  }
  // the spider: a gunmetal block with four arms
  rbox(b, c, [0.1, 0.1, 0.1], 0.02, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 2 });
  strut(b, c.clone().add(V(0, -0.11, 0)), c.clone().add(V(0, 0.11, 0)), 0.024, 0.024, { ...IRON, sides: 10 });
  strut(b, c.clone().add(V(-0.11, 0, 0)), c.clone().add(V(0.11, 0, 0)), 0.024, 0.024, { ...IRON, sides: 10 });
  // the gimbal ring: an enamel band edged in brass, the vernier on its face; it is the coupling's outline (DR6 >= 0.25 m)
  const Mr = segM(i).multiply(at(0, 0, z, AXIS_Z.clone()));
  limbRing(b, Mr, 0.15, 0.18, 0.05, { faceSurf: 'bronze', faceTone: C.BRASS, outerSurf: 'glaze', outerTone: C.ENAMEL, ticks: 20, segs: 24 });
  rivetRing(b, c, V(0, 0, 1), 0.18, 10, 0.009, { radial: true });
  // the ring's four stays to the spider's arms
  for (const [x, y] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) strut(b, c.clone().add(V(x * 0.73, y * 0.73, 0)), c.clone().add(V(x, y, 0)), 0.012, 0.012, { ...IRON, sides: 6 });
  // the glass seal: a pale-ice ring set inside the gimbal (the joint's sight glass; it glows while the joint is live)
  // a sleeve round the spider, seen broadside as a lit band between the drums; brass rims at its two ends
  const Ms = segM(i).multiply(at(0, 0, z, AXIS_Z.clone()));
  lathe(glass, [P(0.122, -0.075, 'lamp', C.ICE), P(0.13, -0.06, 'lamp', C.ICE), P(0.132, 0, 'lamp', C.ICE), P(0.13, 0.06, 'lamp', C.ICE), P(0.122, 0.075, 'lamp', C.ICE)], Ms, { segs: 24, wear: 0, crease: 60 });
  for (const f of [-0.078, 0.078]) hoop(b, segP(i, 0, 0, z + f).toArray(), 'z', 0.128, 0.012, { radial: 24, tube: 4 });
}

/** The front fork of drum i (i >= 1): two tines left and right from its front hub (the cross pin is across). */
function frontFork(b, i) {
  const z = 0.75;   // in drum i's frame, the coupling ahead is at +0.75 (the previous drum's -0.75)
  for (const s of [-1, 1]) {
    strut(b, segP(i, s * 0.06, 0, 0.62), segP(i, s * 0.105, 0, z - 0.02), 0.032, 0.03, { ...IRON, sides: 10 });
    turned(b, segP(i, s * 0.118, 0, z).toArray(), 0.03, 0.03, 0.03, 'x', 'bronze', C.BRASS, 0.6);
  }
}

/**
 * The lamp (fix round, FIX LIST 5: no head, no eye on a face). Out on drum 1's right shoulder, off the centre line, on a
 * post and turntable; the lens in a SQUARE instrument housing (a gunmetal box with white enamel cheeks and a brass visor
 * over its face), turned 35 deg out to the right (form.js LAMP_FACE), a brass gyroscope ring round the housing, a plate
 * level on the turntable. Returns { face, radius } (the lamp system's iris draws on the face).
 */
function lampAssembly(b, glass) {
  const L = segmentParts(0).find((p) => p.name === 'lamp'), post = segmentParts(0).find((p) => p.name === 'lampPost');
  const [lx, ly, lz] = L.c;
  const fwd = V(...LAMP_FACE).normalize(), up = V(0, 1, 0), right = new THREE.Vector3().crossVectors(fwd, up).normalize().negate();
  const c = segP(0, lx, ly, lz);
  const H = basis(right, up, fwd, c);   // local x right, y up, z out of the face
  const loc = (x, y, z) => V(x, y, z).applyMatrix4(H);
  // the post: gunmetal, from the drum's shoulder to the turntable
  strut(b, segP(0, ...post.a), segP(0, post.b[0], post.b[1] - 0.02, post.b[2]), 0.04, 0.036, { ...IRON, sides: 12 });
  turned(b, segP(0, post.b[0], post.b[1] - 0.02, post.b[2]).toArray(), 0.11, 0.09, 0.03, 'y', 'graphite', C.GUNMETAL, 0.3);
  limbRing(b, at(...segP(0, post.b[0], post.b[1] + 0.005, post.b[2]).toArray()), 0.05, 0.13, 0.02, { ticks: 12, segs: 32 });
  // the housing: a square gunmetal box, enamel cheeks on its two sides, a brass visor proud over the face
  const w = 0.3, h = 0.28, d = 0.26;
  rbox(b, V(0, 0, 0), [w, h, d], 0.025, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 2, matrix: H });
  for (const s of [-1, 1]) rbox(b, V(s * (w / 2 + 0.006), 0, -0.01), [0.014, h - 0.04, d - 0.05], 0.006, { surf: 'glaze', tone: SHELL, wear: 0.3, segs: 1, matrix: H });
  rbox(b, V(0, h / 2 + 0.004, d / 2 + 0.03), [w + 0.03, 0.014, 0.1], 0.005, { surf: 'bronze', tone: C.BRASS, wear: 0.5, segs: 1, matrix: H });
  // the bezel: a brass ring round the lens on the face (the lens itself is the lamp system's)
  const rr = L.r * 0.82, Mf = H.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, d / 2)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  lathe(b, [P(rr * 1.18, -0.004, 'bronze', C.BRASS), P(rr * 1.18, 0.012, 'bronze', C.BRASS), P(rr * 1.02, 0.014, 'bronze', C.BRASS), P(rr * 0.98, 0.0, 'graphite', C.GUNMETAL), P(0, -0.004, 'graphite', C.GUNMETAL)], Mf, { segs: 28, wear: 0.4, crease: 30 });
  // the yoke's trunnions: the housing hangs on two brass pins in a gunmetal fork from the turntable
  for (const s of [-1, 1]) {
    const tr = loc(s * (w / 2 + 0.03), 0, 0), ft = segP(0, post.b[0] + s * 0.1 * right.x, post.b[1] + 0.01, post.b[2] + s * 0.1 * right.z);
    strut(b, ft, tr, 0.018, 0.016, { ...IRON, sides: 8 });
    strut(b, loc(s * (w / 2 + 0.005), 0, 0), loc(s * (w / 2 + 0.05), 0, 0), 0.026, 0.026, { ...BRASS, sides: 12 });
  }
  // the gyroscope ring: a brass gimbal round the housing, its axis across the face (the board's ring language)
  const G = H.clone().multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  const tg = new THREE.TorusGeometry(0.205, 0.011, 4, 36);
  b.add(tg, { ...BRASS, matrix: G.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(0.35)) });
  tg.dispose();
  // a sighting tube along the housing's top (a finder), brass
  strut(b, loc(0.09, h / 2 + 0.03, -0.09), loc(0.09, h / 2 + 0.03, 0.1), 0.013, 0.013, { ...BRASS, sides: 8 });
  // the plate level on the turntable, square to the housing: pale-ice glass with its bubble
  levelVial(b, glass, segP(0, post.b[0], post.b[1] + 0.035, post.b[2] - 0.1), right.clone(), { len: 0.1, r: 0.015 });
  return { face: loc(0, 0, d / 2 + 0.006), radius: rr };
}

/** The cutter (its own label): a ribbed bronze mill roller across the path, gunmetal end discs, an ink band at each end. */
function cutterRoller(b) {
  const C0 = segmentParts(0).find((p) => p.name === 'cutter');
  const c = segP(0, ...C0.c), hw = C0.h / 2;
  turned(b, c.toArray(), C0.r * 0.9, C0.r * 0.9, C0.h - 0.04, 'x', 'bronze', C.BRONZE, 0.6);
  for (const s of [-1, 1]) {
    turned(b, c.clone().add(V(s * (hw - 0.015), 0, 0)).toArray(), C0.r * 1.02, C0.r * 1.02, 0.03, 'x', 'graphite', C.GUNMETAL, 0.4);
    rivetRing(b, c.clone().add(V(s * hw, 0, 0)), V(s, 0, 0), C0.r * 0.7, 8, 0.01, {});
    turned(b, c.clone().add(V(s * (hw + 0.02), 0, 0)).toArray(), 0.07, 0.06, 0.05, 'x', 'graphite', C.GUNMETAL, 0.4);
  }
  // the ribs: flat bars along the roller (never teeth: none points forward at rest), each held by two bolts
  for (const p of segmentParts(0).filter((q) => q.rib !== undefined)) {
    const a = p.rib, n = V(0, Math.sin(a), Math.cos(a)), q = segP(0, ...p.c);
    const M = basis(V(1, 0, 0), n, V(0, 0, 0).crossVectors(V(1, 0, 0), n), q);
    rbox(b, V(0, 0, 0), [p.s[0] - 0.06, 0.035, 0.05], 0.008, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.5, segs: 1, matrix: M });
    for (const x of [-0.3, 0.3]) bolt(b, q.clone().add(V(x, 0, 0)).addScaledVector(n, 0.017), n, 0.012, 0.008);
  }
}

/** The reel's frame on drum 7 (fixed): plated cheeks, stays, a graduated staff with a spike finial on the right cheek. */
function reelFrame(b) {
  const parts = segmentParts(6);
  // OPEN arms (not plates), so the spool and its turns read from the side: a guarded upper arm and a plain lower one on
  // each side from the drum's end to the axle's bearing, a brass boss there
  for (const sx of [1, -1]) {
    const ax = segP(6, sx * 0.53, 0.05, -1.1);
    limb(b, { name: 'thighReel', a: segP(6, sx * 0.4, 0.3, -0.56).toArray(), b: ax.toArray(), r: 0.065 }, { guard: true });
    strut(b, segP(6, sx * 0.4, -0.24, -0.56), ax, 0.04, 0.036, { ...IRON, sides: 10 });
    turned(b, segP(6, sx * 0.55, 0.05, -1.1).toArray(), 0.1, 0.085, 0.06, 'x', 'graphite', C.GUNMETAL, 0.3);
    turned(b, segP(6, sx * 0.59, 0.05, -1.1).toArray(), 0.05, 0.04, 0.03, 'x', 'bronze', C.BRASS, 0.6);
    rivetRing(b, segP(6, sx * 0.58, 0.05, -1.1), V(sx, 0, 0), 0.075, 8, 0.009, {});
  }
  for (const p of parts.filter((q) => /^reelStay/.test(q.name))) strut(b, segP(6, ...p.a), segP(6, ...p.b), p.r, p.r * 0.9, { ...IRON, sides: 10 });
  // the staff mast: graduated, brass collars, a spike finial at 1.46 m
  const s0 = segP(6, 0.5, 0.42, -1.28), s1 = segP(6, 0.5, 0.74, -1.28);
  staff(b, s0, s1, 0.022, 0.02, { sides: 10, face: V(1, 0, 0) });
  strut(b, s1, s1.clone().add(V(0, 0.05, 0)), 0.014, 0.002, { ...BRASS, sides: 6 });
  strut(b, s0.clone().add(V(0, -0.01, 0)), s0.clone().add(V(0, 0.02, 0)), 0.03, 0.03, { ...BRASS, sides: 10 });
}

/**
 * The reel staff's kit (fix round, FIX LIST 6): a level-vial ring on the staff (a brass ring round a glowing vial) and a
 * faded violet survey banner on a brass yard from the staff's head, hanging forward over the reel (it never reaches
 * past the reel's frame: the train stays 12.0 m).
 */
function reelBanner(b, glass) {
  const s1 = segP(6, 0.5, 0.74, -1.28);
  // the vial ring two thirds up the staff
  const vc = segP(6, 0.5, 0.62, -1.28);
  hoop(b, vc.toArray(), 'y', 0.07, 0.008, { radial: 20, tube: 4 });
  levelVial(b, glass, vc.clone().add(V(0, 0, 0.0)), V(0, 0, 1), { len: 0.1, r: 0.017 });
  // the yard: forward from the staff's head
  const y0 = s1.clone().add(V(0, -0.02, 0)), y1 = y0.clone().add(V(0, 0, 0.36));
  strut(b, y0, y1, 0.009, 0.009, { ...BRASS, sides: 6 });
  turned(b, y1.toArray(), 0.016, 0.016, 0.02, 'z', 'bronze', C.BRASS, 0.6);
  // the banner: a rippled cloth hung from the yard (two faces, so it reads from both sides), a darker hem band
  const W = 0.32, Hh = 0.36, nx = 8, ny = 3;
  for (const face of [1, -1]) {
    const g = new THREE.PlaneGeometry(W, Hh, nx, ny);
    const A = g.attributes.position;
    for (let k = 0; k < A.count; k++) {
      const u = A.getX(k) / W + 0.5, v = 0.5 - A.getY(k) / Hh;
      A.setZ(k, 0.025 * Math.sin(u * 7.0 + v * 1.5) * (0.3 + v) + face * 0.002);
      // a swallow-tail notch at the bottom middle
      if (v > 0.99 && Math.abs(u - 0.5) < 0.2) A.setY(k, A.getY(k) + 0.07 * (1 - Math.abs(u - 0.5) / 0.2));
    }
    g.computeVertexNormals();
    const M = basis(V(0, 0, face), V(0, 1, 0), V(face, 0, 0), y0.clone().add(V(0.004 * face, -Hh / 2 - 0.012, 0.18)));
    b.add(g, { surf: 'bisque', tone: BANNER, wear: 0.6, matrix: M });
    g.dispose();
  }
}

/** The reel (its own label): bronze flanges with spokes, a hub, the wound bronze cable in two layers of turns. */
function reelSpool(b) {
  const Rp = segmentParts(6).find((p) => p.name === 'reel');
  const c = segP(6, ...Rp.c), hw = Rp.h / 2;
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.02);
    const M = at(c.x + x, c.y, c.z, AXIS_X.clone());
    // the flange: a turned rim and a thin web, six spokes standing proud of the web
    lathe(b, [P(Rp.r * 0.97, -0.02, 'bronze', C.BRASS), P(Rp.r, -0.012, 'bronze', C.BRASS), P(Rp.r, 0.012, 'bronze', C.BRASS), P(Rp.r * 0.97, 0.02, 'bronze', C.BRASS), P(Rp.r * 0.9, 0.012, 'graphite', C.GUNMETAL), P(0.12, 0.012, 'graphite', C.GUNMETAL), P(0.12, -0.012, 'graphite', C.GUNMETAL), P(Rp.r * 0.9, -0.012, 'graphite', C.GUNMETAL), P(Rp.r * 0.97, -0.02, 'bronze', C.BRASS)], M, { segs: 56, wear: 0.55, crease: 30 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3, dir = V(0, Math.sin(a), Math.cos(a));
      strut(b, c.clone().add(V(x + s * 0.02, 0, 0)).addScaledVector(dir, 0.1), c.clone().add(V(x + s * 0.02, 0, 0)).addScaledVector(dir, Rp.r * 0.9), 0.022, 0.018, { ...BRASS, sides: 6 });
    }
    rivetRing(b, c.clone().add(V(x + s * 0.021, 0, 0)), V(s, 0, 0), Rp.r * 0.94, 18, 0.009, {});
  }
  turned(b, c.toArray(), 0.12, 0.12, Rp.h + 0.08, 'x', 'graphite', C.GUNMETAL, 0.3);
  // the core under the turns, then two layers of turns (tori across the axle)
  turned(b, c.toArray(), Rp.r * 0.6, Rp.r * 0.6, Rp.h - 0.08, 'x', 'graphite', C.GUNMETAL, 0.3);
  // the inner turns as a turned core in the rope's colour; the outer layer as real turns (tori across the axle)
  turned(b, c.toArray(), Rp.r * 0.66 + 0.028, Rp.r * 0.66 + 0.028, Rp.h - 0.1, 'x', 'bronze', ROPE, 0.5);
  const tube = 0.028, step = tube * 2.02, rr = Rp.r * 0.66 + tube * 1.75;
  for (let x = -hw + 0.06 + tube; x <= hw - 0.06; x += step) {
    const g = new THREE.TorusGeometry(rr, tube, 4, 28);
    b.add(g, { surf: 'bronze', tone: ROPE, wear: 0.5, matrix: new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(c.x + x, c.y, c.z)) });
    g.dispose();
  }
}

/** The cutter's side arm on drum 1's left flank (fixed): the form's arm as a guarded limb, the bearing at its end. */
function cutterArm(b) {
  const arm = segmentParts(0).find((p) => p.name === 'cutterArm'), brg = segmentParts(0).find((p) => p.name === 'cutterBearing');
  limb(b, { name: 'thighCutter', a: segP(0, ...arm.a).toArray(), b: segP(0, ...arm.b).toArray(), r: 0.07 }, { guard: true });
  turned(b, segP(0, ...brg.c).toArray(), brg.r * 1.2, brg.r * 1.2, brg.h + 0.02, 'x', 'bronze', C.BRASS, 0.6);
  rivetRing(b, segP(0, brg.c[0] - 0.05, brg.c[1], brg.c[2]), V(-1, 0, 0), brg.r * 0.85, 8, 0.009, {});
  // a mudguard over the roller's back half: an enamel hood on two stays (it hides nothing at the front)
  const C0 = segmentParts(0).find((p) => p.name === 'cutter'), cc = segP(0, ...C0.c);
  const M = at(cc.x, cc.y, cc.z, AXIS_X.clone());
  const mk = b.mark();
  lathe(b, [P(C0.r + 0.06, -C0.h / 2 + 0.02, 'glaze', C.ENAMEL), P(C0.r + 0.075, -C0.h / 2 + 0.06, 'glaze', C.ENAMEL), P(C0.r + 0.075, C0.h / 2 - 0.06, 'glaze', C.ENAMEL), P(C0.r + 0.06, C0.h / 2 - 0.02, 'glaze', C.ENAMEL)], M, { segs: 16, phiStart: Math.PI * 0.95, phiLength: Math.PI * 0.75, wear: 0.45, crease: 40 });
  edges(b, mk, () => 0.5);
  lathe(b, [P(C0.r + 0.058, C0.h / 2 - 0.02, 'graphite', C.GUNMETAL), P(C0.r + 0.058, -C0.h / 2 + 0.02, 'graphite', C.GUNMETAL)], M, { segs: 16, phiStart: Math.PI * 0.95, phiLength: Math.PI * 0.75, wear: 0.2 });
  for (const s of [-1, 1]) strut(b, segP(0, C0.c[0] + s * 0.28, -0.02, 0.58), cc.clone().add(V(s * 0.28, C0.r * 0.55 + 0.05, -C0.r * 0.62)), 0.018, 0.018, { ...IRON, sides: 6 });
}

/** The antenna on drum 1's left shoulder (the family's finial; top 1.46 m). */
function shoulderAntenna(b) {
  const base = segP(0, -0.24, R * 0.82, 0.18), top = segP(0, -0.24, 0.79, 0.18);
  turned(b, base.toArray(), 0.04, 0.03, 0.04, 'y', 'graphite', C.GUNMETAL, 0.3);
  antenna(b, base, top, { r: 0.011, finial: 0.07, cross: 0.1 });
}

/** The cable along the train's back: off the reel's top, through every fairlead, down behind the cutter (per drum). */
function backCable(byLabel) {
  const y = R + 0.065;
  for (let i = 0; i < 7; i++) {
    const b = byLabel.get(`seg${i + 1}`);
    if (i === 6) {
      // off the reel's top, up over the frame, forward to this drum's fairlead and on to the joint ahead
      rope(b, [segP(6, 0, 0.05 + 0.45 * 0.66 + 0.06, -1.1), segP(6, 0, 0.5, -0.8), segP(6, 0, y, -0.2), segP(6, 0, y, 0.2), segP(6, 0, y - 0.01, 0.75)]);
    } else if (i === 0) {
      // from the joint behind, over the fairlead, over the front shoulder and down the left of the drum's nose
      rope(b, [segP(0, 0, y - 0.01, -0.75), segP(0, 0, y, -0.2), segP(0, 0, y, 0.15), segP(0, -0.12, R - 0.02, 0.5), segP(0, -0.26, 0.15, 0.66), segP(0, -0.3, -0.2, 0.78)]);
      // ... into a brass guide shoe behind the cutter's hood
      rbox(b, segP(0, -0.3, -0.24, 0.8), [0.08, 0.1, 0.08], 0.015, { surf: 'bronze', tone: C.BRASS, wear: 0.6, segs: 1 });
    } else rope(b, [segP(i, 0, y - 0.01, -0.75), segP(i, 0, y, -0.2), segP(i, 0, y, 0.2), segP(i, 0, y - 0.01, 0.75)]);
  }
}

/** A dried salt line and wet-sand grime low on the hull (it works the waterline): lightens the gunmetal and enamel a little. */
function saltLine(b) {
  const s = new THREE.Color(SALT);
  for (let i = 0; i < b.pos.length; i += 3) {
    const x = b.pos[i], y = b.pos[i + 1], z = b.pos[i + 2];
    const band = Math.exp(-(((y - 0.36) / 0.05) ** 2)) * (0.5 + 0.5 * Math.sin(x * 13.1 + z * 3.7));
    const k = Math.min(0.2, Math.max(0, band * 0.2));
    if (k <= 0.01) continue;
    b.col[i] = b.col[i] * (1 - k) + s.r * k * 0.8; b.col[i + 1] = b.col[i + 1] * (1 - k) + s.g * k * 0.8; b.col[i + 2] = b.col[i + 2] * (1 - k) + s.b * k * 0.8;
  }
}

/** The caster proxy: the grey form's parts as plain solids, labelled the same way (the shadow is the silhouette). */
function casterOf() {
  const map = new Map(BONES.map((n) => [n, new KBucket(`lod1-${n}`)]));
  const o = { surf: 'graphite', tone: 0x808080, wear: 0 };
  for (let i = 0; i < 7; i++) {
    for (const p of segmentParts(i)) {
      const label = /^(leg|pad)\d[LR]$/.test(p.name) ? `leg${i + 1}${p.name.slice(-1)}` : /^cutter(Rib\d)?$/.test(p.name) ? 'cutter' : /^reel(Cable)?$/.test(p.name) ? 'reel' : `seg${i + 1}`;
      const b = map.get(label), M = segM(i);
      if (p.type === 'box') { const g = new THREE.BoxGeometry(...p.s); b.add(g, { ...o, matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(...p.c)) }); g.dispose(); }
      else if (p.type === 'cyl') { const g = new THREE.CylinderGeometry(p.r, p.r, p.h, p.r > 0.2 ? 18 : 8, 1); b.add(g, { ...o, matrix: M.clone().multiply(frameOf(p.c, p.axis)) }); g.dispose(); }
      else strut(b, V(...p.a).applyMatrix4(M), V(...p.b).applyMatrix4(M), p.r, p.r, { ...o, sides: 6 });
    }
  }
  return mergeLabelled(new Map([...map].filter(([, b]) => b.pos.length)), BONES, 'dredge-lod1');
}

/** Every label's rest anchor (body frame) and, for a leg, its slide direction (toward the foot). */
function restBones() {
  const out = {};
  for (let i = 0; i < 7; i++) {
    out[`seg${i + 1}`] = { seg: i, at: [0, AY, -PITCH * i] };
    for (const sx of [1, -1]) {
      const top = segP(i, sx * 0.53, -0.1, sx * TRAIN.hipZ), foot = segP(i, sx * TRAIN.footX, -AY + 0.03, sx * TRAIN.footZ), d = foot.clone().sub(top).normalize();
      out[`leg${i + 1}${sx > 0 ? 'R' : 'L'}`] = { seg: i, at: [0, AY, -PITCH * i], slide: [+d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4)] };
    }
  }
  const cu = segmentParts(0).find((p) => p.name === 'cutter'), re = segmentParts(6).find((p) => p.name === 'reel');
  out.cutter = { seg: 0, at: segP(0, ...cu.c).toArray().map((v) => +v.toFixed(4)), spin: [1, 0, 0] };
  out.reel = { seg: 6, at: segP(6, ...re.c).toArray().map((v) => +v.toFixed(4)), spin: [1, 0, 0] };
  return out;
}

/* ------------------------------------------------------------------ */
/* write                                                                */
/* ------------------------------------------------------------------ */
const r4 = (a) => (Array.isArray(a) ? a.map((v) => +(+v).toFixed(4)) : a?.isVector3 ? [+a.x.toFixed(4), +a.y.toFixed(4), +a.z.toFixed(4)] : a);

export async function build({ out = ROOT } = {}) {
  resetKitStats();
  const byLabel = new Map(BONES.map((n) => [n, new KBucket(`dredge-${n}`)]));
  const glassBy = new Map([...BONES.slice(0, 7)].map((n) => [n, new KBucket(`dredge-glass-${n}`)]));
  for (let i = 0; i < 7; i++) {
    const b = byLabel.get(`seg${i + 1}`);
    drum(b, i);
    fairlead(b, i);
    for (const sx of [1, -1]) {
      const line = hipAndSleeve(b, i, sx);
      lowerLeg(byLabel.get(`leg${i + 1}${sx > 0 ? 'R' : 'L'}`), line);
    }
    if (i < 6) coupling(b, glassBy.get(`seg${i + 1}`), i);
    if (i > 0) frontFork(b, i);
    if (i === 1 || i === 3 || i === 5) mast(b, glassBy.get(`seg${i + 1}`), i);
  }
  const LD = lampAssembly(byLabel.get('seg1'), glassBy.get('seg1'));
  cutterArm(byLabel.get('seg1'));
  shoulderAntenna(byLabel.get('seg1'));
  cutterRoller(byLabel.get('cutter'));
  reelFrame(byLabel.get('seg7'));
  reelBanner(byLabel.get('seg7'), glassBy.get('seg7'));
  reelSpool(byLabel.get('reel'));
  backCable(byLabel);
  for (const b of byLabel.values()) { weather(b, { lowY: 0.25, topY: 1.4, k: 0.04 }); saltLine(b); }

  const hull = mergeLabelled(byLabel, BONES, 'dredge-hull');
  const glass = mergeLabelled(new Map([...glassBy].filter(([, b]) => b.pos.length)), BONES, 'dredge-glass');
  const lampAt = r4(LD.face);
  const fin = finish(hull, { occluders: [glass], rays: 28, dist: 0.4, footBand: 0.3, dustTint: 0x2e2b28, lamps: [{ at: lampAt, r: LD.radius }], verdigris: 0.45 });
  const lod1 = casterOf();
  const box = new THREE.Box3();
  hull.bounds(box); glass.bounds(box);
  const size = box.getSize(new THREE.Vector3());
  const couplings = Array.from({ length: 6 }, (_, i) => r4(segP(i, 0, 0, -0.75)));
  const target = path.join(out, OUTPUT);
  const stats = await writeInstrument([
    { bucket: hull, role: 'hull', material: { name: 'r5-dredge-hull' } },
    { bucket: glass, role: 'sensor', material: { name: 'r5-dredge-glass', emissive: (() => { const c = new THREE.Color(C.ICE); return [c.r, c.g, c.b]; })(), baseColor: [0.07, 0.11, 0.12, 1] } },
    { bucket: lod1, role: 'lod1', material: { name: 'r5-dredge-hull' } },
  ], {
    file: target,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: {
      r5Size: r4([size.x, size.y, size.z]),
      r5Bounds: { min: r4(box.min), max: r4(box.max) },
      r5Sockets: { lamp: lampAt, lampR: +LD.radius.toFixed(4), lampShape: 'disc', lampAxis: r4([...LAMP_FACE]), lampSeg: 0, couplings, top: +box.max.y.toFixed(4) },
      r5BoneOrder: BONES,
      r5Bones: restBones(),
      r5Generator: { name: RECIPE, design: 'dredge', kit: 'M1.4a', form: 'src/instruments/kinds/dredge/form.js', licence: 'original work (generated), no third-party assets' },
    },
  });
  return {
    kind: 'dredge', file: path.relative(out, target), bytes: stats.bytes, tris: stats.tris, triCap: TRI_CAP, meshTris: stats.meshTris,
    materials: stats.materials, textures: stats.textures, rivets: kitStats.rivets, aoMean: +fin.aoMean.toFixed(3),
    size: r4([size.x, size.y, size.z]), H: +box.max.y.toFixed(3), minY: +box.min.y.toFixed(3),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  console.log(JSON.stringify(await build({ out: i >= 0 ? path.resolve(process.argv[i + 1]) : ROOT })));
}
