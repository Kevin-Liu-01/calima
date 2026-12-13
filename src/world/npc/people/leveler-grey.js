/**
 * THE GREY LEVELER (Milestone 4 wave 1 blockout, area C; brief §6, F80's written target). Plain shapes: proportion
 * and silhouette only (build-out 4: in the bible's flat colours, see GREYS). A hood over a blank mask, a long cloak, a banded sash across the chest, a banded staff held in the
 * right hand with one lamp at its top. No weapon. The mask is a re-used lamp housing with its iris shut: a shallow dome
 * with a closed ring, no lens, no light, no face drawn on it. The staff lamp is the ONLY lit part, and it is calm.
 *
 * Arms (the owner's bars): the right hand holds the staff at chest height, below the shoulder; the left arm hangs at the
 * side under the cloak. No hand ever goes above the shoulder or behind the head.
 *
 *   const G = buildLevelerGrey();   G.root is named 'm4-leveler-grey'
 *   G.place(rec, phase, pose?)      rec: makeLeveler's record (position, heading); phase: 0-1 through a step
 *
 * (M4 build-out 4, behaviour) `pose` (optional; ./levelers/day.js `pose()` writes one) moves the parts the walk and the
 * day need:
 *   staff    { foot, lift }  the staff's foot, metres ahead (+) or behind (-) of the hand along the walk, and how far it
 *                            is lifted off the ground while it swings forward. The staff turns about the HAND (so the hand
 *                            never leaves it) and slides through it so a planted foot stays on the ground.
 *   lowered  0-1             the staff lowered: the arm drops to the hip, the hand slides up under the lamp, the foot
 *                            trails on the ground behind (its lamp dark: the day's end for this Leveler)
 *   headYaw  rad             the hood and mask turned from the body (a Leveler watches Brea as she passes)
 *   bob      m               the body's rise and fall through the step
 *   lampLit  bool            the staff lamp lit (calm) or dark (an arrow put it out)
 * Draws: the sash's bands and the staff's bands are one mesh per grey (was one per band: 37 draws, now 22).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LEVELER } from './leveler.js';

/** The staff hand's height over the feet (m): chest height, 0.75 of the 1.77 m figure, below the 1.42 m shoulder. */
export const HAND_Y = 1.33;
/** The lowered staff hand (m): at the hip, the staff gripped 0.3 m under the lamp. */
export const HAND_LOW = Object.freeze({ x: 0.27, y: 0.95, z: 0.14 });
/** The staff (m): its length to the lamp's cap. */
export const STAFF_M = 2.16;

/**
 * (build-out 4) The bible's colours on the grey shapes (bible §4, the Levelers' column; brief §6): a lapilli-black wool
 * cloak and hood, undyed grey-brown wool under it, the blank mask kaolin-white ceramic with its shut iris in dark bronze,
 * the sash vermilion and white, the staff's bands kaolin and soot black as a levelling staff's (the Muster's tripods carry
 * the same), the staff laurel wood, the hands in grey wool gloves. Flat colours and roughness only: no texture, nothing
 * emissive but the one lamp.
 */
const GREYS = { cloak: 0x1a1918, under: 0x4d463e, mask: 0xe6e1d5, bandA: 0xb8331f, bandB: 0xe8e3d6, staff: 0x5b4632, skin: 0x8a8580, sootBand: 0x1c1b1a, bronze: 0x5e4a2c };
const ROUGH = { cloak: 0.97, under: 0.95, mask: 0.42, bandA: 0.85, bandB: 0.85, staff: 0.75, skin: 0.9, sootBand: 0.8, bronze: 0.45 };
const METAL = { bronze: 0.7 };
const HAND_UP = Object.freeze({ x: 0.3, y: HAND_Y, z: 0.3 });

/**
 * @param {{ isk?: boolean }} [o]  (build-out 4) `isk`: Chainman Isk's stand-in, the sect's voice at the Muster: the same
 *   hood, mask, cloak and sash, but no staff and no lamp (he walks no line); both arms down, and the surveyor's chain he is
 *   named for coiled at his left hip. No weapon.
 */
export function buildLevelerGrey(o = {}) {
  const root = new THREE.Group();
  root.name = o.isk ? 'm4-isk-grey' : 'm4-leveler-grey';
  const geos = [], mats = {};
  const mat = (k) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: GREYS[k], roughness: ROUGH[k] ?? 0.9, metalness: METAL[k] ?? 0 }));
  const add = (geo, k, pos, rot, parent = root, name) => {
    const m = new THREE.Mesh(geo, typeof k === 'string' ? mat(k) : k);
    m.position.set(...pos); if (rot) m.rotation.set(...rot);
    m.castShadow = true; m.receiveShadow = true; if (name) m.name = name;
    geos.push(geo); parent.add(m); return m;
  };
  const strutGeo = (a, b, r) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r * 0.9, L, 10);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(A.clone().addScaledVector(B.clone().sub(A), 0.5), q, new THREE.Vector3(1, 1, 1)));
    return g;
  };
  const strut = (a, b, r, k, parent = root, name) => add(strutGeo(a, b, r), k, [0, 0, 0], null, parent, name);
  /** Merge pieces (each { geo, pos, rot }) into one geometry. */
  const merged = (pieces) => {
    const gs = pieces.map(({ geo, pos, rot }) => { geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1))); return geo; });
    const m = mergeGeometries(gs, false);
    for (const g of gs) g.dispose();
    return m;
  };

  // the body rides on `body` (the step's bob); the legs stay on the root
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);
  // legs under the cloak's hem (they swing with the step)
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.1, 0.86, 0); legR.position.set(0.1, 0.86, 0);
  root.add(legL, legR);
  for (const g of [legL, legR]) {
    strut([0, 0, 0], [0, -0.80, 0], 0.07, 'under', g);
    add(new THREE.BoxGeometry(0.11, 0.07, 0.26), 'under', [0, -0.83, 0.05], null, g);
  }
  // the body and the cloak: a long open bell from the shoulders to the shins
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 14), 'under', [0, 1.18, 0], null, body);
  const cloak = add(new THREE.CylinderGeometry(0.21, 0.40, 1.08, 20, 1, true), 'cloak', [0, 0.95, -0.02], null, body, 'cloak');
  add(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'cloak', [0, 1.45, -0.02], null, body);   // shoulders
  // the head: the hood (a deep cowl, falling to a point at the back) and the blank mask in its opening, turned at the neck
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.5, 0);
  body.add(head);
  add(new THREE.SphereGeometry(0.15, 18, 12), 'cloak', [0, 0.12, -0.02], null, head, 'hood');
  add(new THREE.ConeGeometry(0.11, 0.2, 12), 'cloak', [0, 0.12, -0.16], [-Math.PI / 2 - 0.5, 0, 0], head);
  const mask = add(new THREE.SphereGeometry(0.115, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'mask', [0, 0.11, 0.085], [Math.PI / 2, 0, 0], head, 'mask');
  mask.scale.set(1, 0.55, 1.15);
  add(new THREE.TorusGeometry(0.06, 0.008, 6, 20), 'bronze', [0, 0.115, 0.15], null, head, 'mask-iris-shut');   // the shut iris
  // the banded sash: right shoulder to left hip, eight bands in two greys (vermilion and white at the look): one mesh a grey
  const band = (k) => { const u = (k + 0.5) / 8; return { geo: new THREE.BoxGeometry(0.075, 0.07, 0.03), pos: [0.16 - 0.32 * u, 1.44 - 0.5 * u, 0.2 + 0.02 * Math.sin(u * Math.PI)], rot: [0, 0, 0.9] }; };
  add(merged([0, 2, 4, 6].map(band)), 'bandB', [0, 0, 0], null, body, 'sash');
  add(merged([1, 3, 5, 7].map(band)), 'bandA', [0, 0, 0], null, body, 'sash-2');
  // the right arm to the staff at chest height (below the shoulder), the left hanging at the side
  // (the hand was at 1.12 m, waist height on this 1.77 m figure; chest height is 0.72-0.80 of the height, 1.28-1.42 m)
  const armUp = new THREE.Group(), armLow = new THREE.Group();
  armUp.name = 'arm-staff'; armLow.name = 'arm-staff-low';
  body.add(armUp, armLow);
  strut([0.21, 1.42, 0], [0.27, 1.20, 0.10], 0.05, 'cloak', armUp);
  strut([0.27, 1.20, 0.10], [HAND_UP.x, HAND_UP.y, HAND_UP.z], 0.042, 'cloak', armUp);
  add(new THREE.SphereGeometry(0.045, 10, 8), 'skin', [HAND_UP.x, HAND_UP.y, HAND_UP.z], null, armUp, 'staff-hand');
  strut([0.21, 1.42, 0], [0.25, 1.15, 0.02], 0.05, 'cloak', armLow);
  strut([0.25, 1.15, 0.02], [HAND_LOW.x, HAND_LOW.y, HAND_LOW.z], 0.042, 'cloak', armLow);
  add(new THREE.SphereGeometry(0.045, 10, 8), 'skin', [HAND_LOW.x, HAND_LOW.y, HAND_LOW.z], null, armLow, 'staff-hand-low');
  armLow.visible = false;
  strut([-0.21, 1.42, 0], [-0.24, 0.92, 0.02], 0.05, 'cloak', body);
  // the banded staff, 2.0 m to the lamp's foot, eight bands, one lamp drum at the top. It turns about the hand (`grip`) and
  // slides through it (`staff`'s y)
  const grip = new THREE.Group();
  grip.name = 'staff-grip';
  grip.position.set(HAND_UP.x, HAND_UP.y, HAND_UP.z);
  root.add(grip);
  const staff = new THREE.Group();
  staff.name = 'staff';
  staff.position.set(0, -HAND_Y, 0);
  grip.add(staff);
  add(new THREE.CylinderGeometry(0.022, 0.025, 2.0, 10), 'staff', [0, 1.0, 0], null, staff);
  // the bands start above the hand, so the hand closes on the bare staff: one mesh a grey
  const sband = (k) => ({ geo: new THREE.CylinderGeometry(0.027, 0.027, 0.07, 10), pos: [0, 1.42 + k * 0.07, 0] });
  add(merged([1, 3, 5, 7].map(sband)), 'sootBand', [0, 0, 0], null, staff, 'staff-bands');
  add(merged([0, 2, 4, 6].map(sband)), 'bandB', [0, 0, 0], null, staff, 'staff-bands-2');
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: new THREE.Color(LEVELER.lamp), emissiveIntensity: 1.6, roughness: 0.4 });
  add(merged([{ geo: new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14), pos: [0, 2.0, 0] }, { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), pos: [0, 2.15, 0] }]), 'bronze', [0, 0, 0], null, staff, 'staff-lamp-cage');
  const lamp = add(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 14), lampMat, [0, 2.09, 0], null, staff, 'staff-lamp');
  const LAMP_ON = lampMat.emissiveIntensity;
  // (Isk) no staff: the grip and its lamp are not drawn; his chain, 20 links' worth coiled in three turns at the left hip
  if (o.isk) {
    grip.visible = false;
    const coil = merged([0, 1, 2].map((k) => ({ geo: new THREE.TorusGeometry(0.15 - k * 0.012, 0.011, 6, 28), pos: [-0.27, 0.98 - k * 0.025, 0.06], rot: [Math.PI / 2 - 0.25, 0.35, 0] })));
    add(coil, 'bronze', [0, 0, 0], null, body, 'chain-coil');
  }

  const _hand = new THREE.Vector3();
  /**
   * Place on the record; `phase` (0-1) swings the legs through one step; `pose` (optional) the staff, the head, the bob
   * and the lamp (see the header).
   */
  function place(rec, phase = 0, pose = null) {
    root.position.set(rec.position.x, rec.position.y, rec.position.z);
    root.rotation.set(0, rec.heading, 0);
    const s = Math.sin(phase * Math.PI * 2) * 0.35 * (pose?.stride ?? 1);
    legL.rotation.x = s; legR.rotation.x = -s;
    body.position.y = pose?.bob ?? 0;
    head.rotation.y = Math.max(-1.1, Math.min(1.1, pose?.headYaw ?? 0));
    head.rotation.x = (pose?.lowered ?? 0) * 0.35;   // the head bows as the staff is lowered
    const low = Math.max(0, Math.min(1, pose?.lowered ?? 0));
    armUp.visible = !o.isk && low < 0.5; armLow.visible = !!o.isk || low >= 0.5;
    _hand.set(HAND_UP.x + (HAND_LOW.x - HAND_UP.x) * low, HAND_UP.y + (HAND_LOW.y - HAND_UP.y) * low + (pose?.bob ?? 0), HAND_UP.z + (HAND_LOW.z - HAND_UP.z) * low);
    grip.position.copy(_hand);
    // carried: the foot `foot` m ahead of the hand, slid through the hand so the foot meets the ground (less the lift)
    const H = _hand.y, foot = pose?.staff?.foot ?? 0, lift = pose?.staff?.lift ?? 0;
    const thCarry = Math.atan2(-foot, Math.max(0.2, H - lift)), slideCarry = Math.hypot(foot, H - lift);
    // lowered: gripped 0.3 m under the lamp, the foot trailing on the ground behind
    const gl = STAFF_M - 0.3, thLow = Math.acos(Math.min(1, H / gl));
    const th = thCarry + (thLow - thCarry) * low, slide = slideCarry + (gl - slideCarry) * low;
    grip.rotation.set(th, 0, 0);
    staff.position.y = -slide;
    cloak.rotation.z = Math.sin(phase * Math.PI * 2) * 0.03 * (pose?.stride ?? 1);
    const lit = !o.isk && (pose?.lampLit ?? true);
    lampMat.emissiveIntensity = lit ? LAMP_ON : 0;
    lampMat.color.setHex(lit ? 0x333333 : 0x1c1c1c);
    lamp.name = lit ? 'staff-lamp' : 'staff-lamp-dark';
    root.updateMatrixWorld(true);
  }
  function dispose() { root.parent?.remove(root); for (const g of geos) g.dispose(); for (const m of Object.values(mats)) m.dispose(); lampMat.dispose(); }
  const triangles = () => geos.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  /** The lamp's middle in the world (m), as last placed. */
  const lampAt = (out = new THREE.Vector3()) => lamp.getWorldPosition(out);
  return { root, place, dispose, triangles, lampMat, lampAt, head };
}
