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
  rivet, rivetRing, lampDrum, antenna, staff, limbRing, levelVial, numeralUV, bandV, BAND, GRAD_PERIOD,
} from './parts/kit.mjs';
import { DRESS } from './gen-m3-art.mjs';
import { segmentParts, TRAIN, DREDGE_ROSTER } from '../../../src/instruments/kinds/dredge/form.js';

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

/** A thin graduation band round the drum (the atlas `grad` band: vermilion lines, black ticks on white enamel). */
function gradBand(b, i, z, w = 0.07) {
  const M = segM(i).multiply(at(0, 0, z, AXIS_Z.clone()));
  const mk = b.mark();
  lathe(b, [P(R + 0.004, -w / 2, 'glaze', C.STAFF), P(R + 0.006, -w / 2 + 0.004, 'glaze', C.STAFF), P(R + 0.006, w / 2 - 0.004, 'glaze', C.STAFF), P(R + 0.004, w / 2, 'glaze', C.STAFF)], M, { segs: 48, wear: 0.3, crease: 40 });
  // u round the drum (one period per GRAD_PERIOD of circumference), v across the band
  const circ = 2 * Math.PI * R;
  b.decalSince(mk, { frame: M, uPeriod: circ / GRAD_PERIOD, fn: (p) => [((Math.atan2(p.x, p.z) / (2 * Math.PI)) + 0.5) * circ / GRAD_PERIOD, bandV(BAND.grad, 0.1 + 0.8 * (p.y + w / 2) / w)] });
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
  limbRing(b, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0)), 0.2, 0.3, 0.025, { ticks: 24, segs: 20 });
  // the hub boss
  turned(b, segP(i, 0, 0, z + s * 0.08).toArray(), 0.12, 0.1, 0.09, 'z', 'graphite', C.GUNMETAL, 0.4);
}

/** The drum: eight plated enamel panels, brass hoops with rivet rows, the graduation band, its number on both flanks. */
function drum(b, i) {
  const c = segP(i, 0, 0, 0);
  platedCyl(b, c.toArray(), R, R, DL, 'z', { panels: 8, per: 5, gap: 2.0 });
  for (const z of [-0.42, 0.42]) {
    hoop(b, segP(i, 0, 0, z).toArray(), 'z', R + 0.016, 0.02, { radial: 32, tube: 4 });
    rivetRing(b, segP(i, 0, 0, z + 0.035), V(0, 0, 1), R + 0.002, 10, 0.009, { radial: true });
  }
  gradBand(b, i, 0.0);
  drumEnd(b, i, 1);
  drumEnd(b, i, -1);
  for (const sx of [1, -1]) {
    // the number plate on the flank, above the hip (an engraved brass numeral, the family's mark)
    const a = sx * 0.95, n = V(Math.sin(a), Math.cos(a), 0);
    const up = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
    numberPlate(b, segP(i, Math.sin(a) * (R + 0.01), Math.cos(a) * (R + 0.01), 0.2), n, up, (i + 1) % 10);
  }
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
  // a short spike finial on the forward cheek's top (the family's finials; top 1.25 m)
  strut(b, segP(i, 0.065, y0 + 0.14, 0.0), segP(i, 0.065, y0 + 0.2, 0.0), 0.01, 0.002, { ...BRASS, sides: 6 });
}

/** The hip and the fixed upper sleeve of one telescoping leg; returns the sliding lower leg's line (body frame). */
function hipAndSleeve(b, i, sx) {
  const hip = segP(i, sx * 0.5, -0.06, 0), foot = segP(i, sx * TRAIN.footX, -AY + 0.03, 0);
  const top = segP(i, sx * 0.53, -0.1, 0), d = foot.clone().sub(top), L = d.length(); d.normalize();
  // the hip block: plated, a pin across it with brass caps (a hinge in the drum's cross plane)
  rbox(b, hip, [0.14, 0.22, 0.3], 0.03, { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3, segs: 1 });
  // an enamel cap over the hip's outer face, brass-edged (the leg's root reads white against the dark drum end)
  rbox(b, hip.clone().add(V(sx * 0.075, 0.02, 0)), [0.02, 0.16, 0.24], 0.008, { surf: 'glaze', tone: C.ENAMEL, wear: 0.4, segs: 1 });
  strut(b, hip.clone().add(V(0, 0, -0.16)), hip.clone().add(V(0, 0, 0.16)), 0.045, 0.045, { ...IRON, sides: 12 });
  for (const s of [-1, 1]) { strut(b, hip.clone().add(V(0, 0, s * 0.16)), hip.clone().add(V(0, 0, s * 0.18)), 0.05, 0.04, { ...BRASS, sides: 12 }); rivet(b, hip.clone().add(V(0, 0, s * 0.182)), V(0, 0, s), 0.012); }
  // the sleeve: enamel with the graduations, a brass collar at each end, a clamp screw on the lower collar
  const s0 = top.clone(), s1 = top.clone().addScaledVector(d, L * 0.5);
  staff(b, s0, s1, 0.074, 0.068, { sides: 10, face: V(sx, 0, 0) });
  for (const [q, rr] of [[s0, 0.083], [s1, 0.078]]) strut(b, q.clone().addScaledVector(d, -0.025), q.clone().addScaledVector(d, 0.025), rr, rr, { ...BRASS, sides: 10 });
  const clamp = s1.clone().add(V(0, 0, 0.09));
  strut(b, s1.clone().add(V(0, 0, 0.065)), clamp, 0.012, 0.012, { ...IRON, sides: 6 });
  turned(b, clamp.toArray(), 0.024, 0.024, 0.02, 'z', 'bronze', C.BRASS, 0.6);
  return { top, foot, d, L };
}

/** The sliding lower leg (its own label): a gunmetal tube with a worn bright band, a brass collar, a rubber-soled foot. */
function lowerLeg(b, line) {
  const { top, foot, d, L } = line;
  const a = top.clone().addScaledVector(d, L * 0.38), e = foot.clone().addScaledVector(d, -0.05);
  strut(b, a, e, 0.052, 0.05, { ...IRON, sides: 12 });
  // the band the sleeve wipes bright (worn steel) just below the sleeve's mouth
  strut(b, top.clone().addScaledVector(d, L * 0.52), top.clone().addScaledVector(d, L * 0.6), 0.053, 0.053, { surf: 'chrome', tone: C.CHROME, sides: 12, wear: 0.2 });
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

/** The lamp on drum 1's right shoulder: a turntable on a post, a yoke, the theodolite drum facing forward; a plate level. */
function lampAssembly(b, glass) {
  const L = segmentParts(0).find((p) => p.name === 'lamp'), post = segmentParts(0).find((p) => p.name === 'lampPost');
  const [lx, ly, lz] = L.c;
  // the post: gunmetal, from the drum's shoulder to the turntable
  strut(b, segP(0, ...post.a), segP(0, post.a[0], post.b[1] - 0.02, post.a[2]), 0.04, 0.036, { ...IRON, sides: 12 });
  // the turntable: a brass limb circle with the vernier, its base a gunmetal disc
  turned(b, segP(0, lx, post.b[1] - 0.02, lz).toArray(), 0.12, 0.1, 0.03, 'y', 'graphite', C.GUNMETAL, 0.3);
  limbRing(b, at(...segP(0, lx, post.b[1] + 0.005, lz).toArray()), 0.06, 0.15, 0.02, { ticks: 24, segs: 40 });
  // the yoke: two uprights from the turntable to the drum's trunnions, brass trunnion caps
  for (const s of [-1, 1]) {
    const foot = segP(0, lx + s * 0.135, post.b[1] + 0.01, lz), tr = segP(0, lx + s * 0.155, ly, lz);
    strut(b, foot, tr, 0.022, 0.02, { ...IRON, sides: 8 });
    strut(b, tr.clone().add(V(-s * 0.02, 0, 0)), tr.clone().add(V(s * 0.02, 0, 0)), 0.03, 0.03, { ...BRASS, sides: 12 });
  }
  // the drum: the kit's lamp drum, its back at lz - h/2, facing +z (the lamp system's iris draws on its face)
  const LD = lampDrum(b, segP(0, lx, ly, lz - L.h / 2), V(0, 0, 1), { r: L.r, depth: L.h, ticks: 16 });
  // a sunshade: a brass half-hood over the face's top, 6 cm proud (the lens sits back in shade, a working instrument)
  lathe(b, [P(L.r * 1.1, 0, 'bronze', C.BRASS), P(L.r * 1.12, 0.06, 'bronze', C.BRASS), P(L.r * 1.06, 0.062, 'bronze', C.BRASS), P(L.r * 1.04, 0.0, 'bronze', C.BRASS)], at(lx, ly, lz + L.h / 2 - 0.01, AXIS_Z.clone()), { segs: 16, phiStart: Math.PI * 0.5, phiLength: Math.PI, wear: 0.5, crease: 30 });
  // a sighting tube along its top (a telescope's finder), brass
  strut(b, segP(0, lx, ly + L.r + 0.022, lz - 0.08), segP(0, lx, ly + L.r + 0.022, lz + 0.1), 0.014, 0.014, { ...BRASS, sides: 8 });
  // the plate level on the turntable, square to the drum: pale-ice glass with its bubble
  levelVial(b, glass, segP(0, lx, post.b[1] + 0.04, lz - 0.09), V(1, 0, 0), { len: 0.11, r: 0.016 });
  return LD;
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
  for (const s of [-1, 1]) strut(b, segP(0, s * 0.3, -0.02, 0.58), cc.clone().add(V(s * 0.3, C0.r * 0.55 + 0.05, -C0.r * 0.62)), 0.018, 0.018, { ...IRON, sides: 6 });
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
    const k = Math.min(0.35, Math.max(0, band * 0.35));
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
      const top = segP(i, sx * 0.53, -0.1, 0), foot = segP(i, sx * TRAIN.footX, -AY + 0.03, 0), d = foot.clone().sub(top).normalize();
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
  }
  const LD = lampAssembly(byLabel.get('seg1'), glassBy.get('seg1'));
  cutterArm(byLabel.get('seg1'));
  shoulderAntenna(byLabel.get('seg1'));
  cutterRoller(byLabel.get('cutter'));
  reelFrame(byLabel.get('seg7'));
  reelSpool(byLabel.get('reel'));
  backCable(byLabel);
  for (const b of byLabel.values()) { weather(b, { lowY: 0.25, topY: 1.4, k: 0.1 }); saltLine(b); }

  const hull = mergeLabelled(byLabel, BONES, 'dredge-hull');
  const glass = mergeLabelled(new Map([...glassBy].filter(([, b]) => b.pos.length)), BONES, 'dredge-glass');
  const lampAt = r4(LD.face);
  const fin = finish(hull, { occluders: [glass], rays: 28, dist: 0.4, footBand: 0.6, dustTint: 0x2e2b28, lamps: [{ at: lampAt, r: LD.radius }], verdigris: 0.45 });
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
      r5Sockets: { lamp: lampAt, lampR: +LD.radius.toFixed(4), lampShape: 'disc', lampAxis: [0, 0, 1], lampSeg: 0, couplings, top: +box.max.y.toFixed(4) },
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
