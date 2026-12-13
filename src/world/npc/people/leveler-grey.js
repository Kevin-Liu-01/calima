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
 * Draws: the sash's bands and the staff's bands are one mesh per grey (was one per band: 37 draws, then 22). The fix
 * round after the eye judge at 4606ad3d (pleated cloak and mantle, hood edge, the mask's bezel and shut iris, a larger
 * sash, the lamp's cage and halo) merges each colour's pieces on one moving part: 20 draws (19 meshes and the halo).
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
const GREYS = { cloak: 0x1f1d1b, under: 0x4d463e, mask: 0xe6e1d5, seam: 0xc9c2b3, bandA: 0xb8331f, bandB: 0xe8e3d6, staff: 0x5b4632, skin: 0x8a8580, sootBand: 0x1c1b1a, bronze: 0x5e4a2c };
const ROUGH = { cloak: 0.97, under: 0.95, mask: 0.42, seam: 0.5, bandA: 0.85, bandB: 0.85, staff: 0.75, skin: 0.9, sootBand: 0.8, bronze: 0.45 };
const METAL = { bronze: 0.7 };
/**
 * (fix round after the eye judge at 4606ad3d: "the cloak is a smooth black cone ... no light on its edge, so its shape is
 * lost") The wool: a sheen layer (the fibres' grazing highlight), so the black cloak and hood carry a pale edge where the
 * low sun rakes them. Still no texture, nothing emissive.
 */
// (first film of the fix at ef569ac2: a pale sheen colour washed the whole front-lit cloak brown; now darker and only at grazing)
const SHEEN = { cloak: { sheen: 0.8, sheenColor: 0x4e483f, sheenRoughness: 0.4 } };
/** The lamp's soft halo (a camera-facing card, additive): a radial falloff made in code (no canvas, so Node builds it). */
function haloTexture(n = 32) {
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, r = Math.min(1, Math.hypot(u, v));
    const a = Math.pow(1 - r, 2.2);
    const k = (j * n + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/**
 * The cloak's and the mantle's cloth: a ring per profile point (top to hem), pleated (the fold depth grows toward the
 * hem), an opening at the front that widens toward the hem (`gap`: half-angle at the top and at the hem, rad), and a
 * hem that rises and falls with the folds. Open, drawn both sides.
 * @param {Array<[number, number]>} prof  [radius, y] top to bottom
 */
function clothGeometry(prof, { seg = 56, pleats = 11, depth = 0.07, gap = [0.06, 0.4], hem = 0.03, depthTop = 0 } = {}) {
  const pos = [], uv = [], idx = [], n = prof.length;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), [r0, y0] = prof[k];
    const g = gap[0] + (gap[1] - gap[0]) * t * t, dep = depthTop + (depth - depthTop) * t;
    for (let i = 0; i <= seg; i++) {
      const th = g + (Math.PI * 2 - 2 * g) * (i / seg);
      // the folds: a few deep ones and finer ones between, softened at the opening's edges
      const fold = Math.sin(th * pleats) * 0.7 + Math.sin(th * pleats * 2.3 + 1.1) * 0.3;
      const edge = Math.min(1, Math.min(th - g, Math.PI * 2 - g - th) / 0.35);
      const r = r0 * (1 + dep * fold * edge);
      const y = y0 + (k === n - 1 ? hem * Math.sin(th * pleats + 0.6) : 0);
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r); uv.push(i / seg, 1 - t);
    }
  }
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) {
    const a = k * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
/** The cloak's profile (radius, y) and the mantle's: the outer cloth's radius at a height, for what lies on it. */
const CLOAK_PROF = [[0.215, 1.34], [0.235, 1.2], [0.27, 1.0], [0.31, 0.8], [0.35, 0.6], [0.385, 0.43]];
const MANTLE_PROF = [[0.1, 1.57], [0.17, 1.53], [0.235, 1.47], [0.275, 1.38], [0.3, 1.27], [0.31, 1.2]];
const lerpProf = (P, y) => { for (let k = 0; k < P.length - 1; k++) { const [ra, ya] = P[k], [rb, yb] = P[k + 1]; if (y <= ya && y >= yb) return ra + (rb - ra) * (ya - y) / (ya - yb); } return 0; };
const outerR = (y) => Math.max(lerpProf(MANTLE_PROF, y), lerpProf(CLOAK_PROF, y), 0.2);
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
  const mat = (k) => mats[k] || (mats[k] = SHEEN[k]
    ? new THREE.MeshPhysicalMaterial({ color: GREYS[k], roughness: ROUGH[k] ?? 0.9, metalness: 0, sheen: SHEEN[k].sheen, sheenColor: new THREE.Color(SHEEN[k].sheenColor), sheenRoughness: SHEEN[k].sheenRoughness, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: GREYS[k], roughness: ROUGH[k] ?? 0.9, metalness: METAL[k] ?? 0 }));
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
  /** Merge pieces (each { geo, pos, rot, scl }) into one geometry. */
  const merged = (pieces) => {
    const gs = pieces.map(({ geo, pos = [0, 0, 0], rot, scl }) => { geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(scl || [1, 1, 1])))); return geo; });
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
  for (const g of [legL, legR]) add(merged([{ geo: strutGeo([0, 0, 0], [0, -0.80, 0], 0.07) }, { geo: new THREE.BoxGeometry(0.11, 0.07, 0.26), pos: [0, -0.83, 0.05] }]), 'under', [0, 0, 0], null, g);
  // the body: an undyed grey-brown under-robe to the shins (it shows in the cloak's opening), then the cloak, a long
  // pleated bell open at the front, and over it a short pleated mantle to the chest (the layered costume: under-robe,
  // cloak, mantle, sash, hood). (fix round at 4606ad3d: a smooth closed cone read as one flat shape)
  add(new THREE.CylinderGeometry(0.16, 0.25, 1.06, 16), 'under', [0, 0.97, 0], null, body);
  // (one mesh: the cloak, the mantle over it and the left sleeve hanging at the side under it)
  const cloak = add(merged([
    { geo: clothGeometry(CLOAK_PROF, { pleats: 9, depth: 0.09, gap: [0.05, 0.42], hem: 0.035 }), pos: [0, 0, -0.01] },
    { geo: clothGeometry(MANTLE_PROF, { pleats: 12, depth: 0.06, gap: [0.0, 0.0], hem: 0.02, depthTop: 0.01 }), pos: [0, 0, -0.01] },
    { geo: strutGeo([-0.21, 1.42, 0], [-0.24, 0.92, 0.02], 0.05) },
  ]), 'cloak', [0, 0, 0], null, body, 'cloak');
  // the head: the hood (a deep cowl, falling to a point at the back, its opening edged in a dark lining) and the blank mask in
  // its opening, turned at the neck
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.5, 0);
  body.add(head);
  // (one mesh: the cowl, its point, and the rolled edge round the face, the dark hollow of the cowl behind the mask)
  add(merged([
    { geo: new THREE.SphereGeometry(0.15, 22, 14), pos: [0, 0.13, -0.04], scl: [1.05, 1.12, 0.95] },
    { geo: new THREE.ConeGeometry(0.11, 0.24, 14), pos: [0, 0.14, -0.18], rot: [-Math.PI / 2 - 0.55, 0, 0] },
    { geo: new THREE.TorusGeometry(0.118, 0.026, 8, 28), pos: [0, 0.125, 0.12], rot: [-0.12, 0, 0], scl: [0.95, 1.3, 1] },
  ]), 'cloak', [0, 0, 0], null, head, 'hood');
  // the mask: a re-used lamp housing, a shallow oval dome of kaolin in a thin dark-bronze bezel, its iris shut: six
  // blade seams meeting at the middle, a shade off the kaolin (no lens, no ring, no pupil, no face drawn on it)
  // (fix round at 4606ad3d: a white disc with a dark ring in its middle read as an eyeball or a bullseye)
  const mask = add(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'mask', [0, 0.12, 0.108], [Math.PI / 2 - 0.12, 0, 0], head, 'mask');
  mask.scale.set(0.92, 0.42, 1.32);
  const bez = add(new THREE.TorusGeometry(0.1, 0.006, 6, 32), 'bronze', [0, 0.12, 0.109], [-0.12, 0, 0], head, 'mask-bezel');
  bez.scale.set(0.92, 1.32, 1);
  add(merged([0, 1, 2, 3, 4, 5].map((k) => {
    const a = (k / 6) * Math.PI * 2 + 0.26;
    return { geo: new THREE.BoxGeometry(0.0035, 0.034, 0.003), pos: [Math.sin(a) * 0.017, 0.12 + Math.cos(a) * 0.017 * 1.1, 0.151], rot: [-0.12, 0, -a] };
  })), 'seam', [0, 0, 0], null, head, 'mask-iris-shut');
  // the banded sash, worn over the mantle and the cloak from the right shoulder to the left hip, ten bands in vermilion and
  // white lying on the cloth (fix round at 4606ad3d: eight small bands sat inside the cloak's radius and only one showed),
  // and its end hanging from the knot at the left hip in four more: one mesh a colour
  const sb = (k) => {
    const u = (k + 0.5) / 10, x = 0.19 - 0.42 * u, y = 1.47 - 0.56 * u, R = outerR(y) + 0.018;
    const z = Math.sqrt(Math.max(0.0004, R * R - x * x)), yaw = Math.atan2(x, z);
    return { geo: new THREE.BoxGeometry(0.072, 0.1, 0.014), pos: [x, y, z], rot: [-0.05, yaw, 0.93] };
  };
  const tail = (k) => {
    const y = 0.83 - k * 0.07, x = -0.2, R = outerR(y) + 0.02, z = Math.sqrt(Math.max(0.0004, R * R - x * x));
    return { geo: new THREE.BoxGeometry(0.075, 0.068, 0.012), pos: [x - k * 0.006, y, z], rot: [0.06, Math.atan2(x, z), 0.08] };
  };
  add(merged([...[0, 2, 4, 6, 8].map(sb), ...[1, 3].map(tail)]), 'bandB', [0, 0, 0], null, body, 'sash');
  add(merged([...[1, 3, 5, 7, 9].map(sb), ...[0, 2].map(tail)]), 'bandA', [0, 0, 0], null, body, 'sash-2');
  // the right arm to the staff at chest height (below the shoulder), the left hanging at the side
  // (the hand was at 1.12 m, waist height on this 1.77 m figure; chest height is 0.72-0.80 of the height, 1.28-1.42 m)
  const armUp = new THREE.Group(), armLow = new THREE.Group();
  armUp.name = 'arm-staff'; armLow.name = 'arm-staff-low';
  body.add(armUp, armLow);
  add(merged([{ geo: strutGeo([0.21, 1.42, 0], [0.27, 1.20, 0.10], 0.06) }, { geo: strutGeo([0.27, 1.20, 0.10], [HAND_UP.x, HAND_UP.y, HAND_UP.z], 0.05) }]), 'cloak', [0, 0, 0], null, armUp);
  add(new THREE.SphereGeometry(0.045, 10, 8), 'skin', [HAND_UP.x, HAND_UP.y, HAND_UP.z], null, armUp, 'staff-hand');
  add(merged([{ geo: strutGeo([0.21, 1.42, 0], [0.25, 1.15, 0.02], 0.06) }, { geo: strutGeo([0.25, 1.15, 0.02], [HAND_LOW.x, HAND_LOW.y, HAND_LOW.z], 0.05) }]), 'cloak', [0, 0, 0], null, armLow);
  add(new THREE.SphereGeometry(0.045, 10, 8), 'skin', [HAND_LOW.x, HAND_LOW.y, HAND_LOW.z], null, armLow, 'staff-hand-low');
  armLow.visible = false;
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
  // the lamp: a bronze foot and cap with four cage bars, the lit drum between (a little larger at the fix round, so it reads
  // at the Muster's distances) and its soft halo, drawn only while it is lit
  add(merged([
    { geo: new THREE.CylinderGeometry(0.058, 0.05, 0.07, 16), pos: [0, 2.0, 0] },
    { geo: new THREE.CylinderGeometry(0.04, 0.06, 0.035, 16), pos: [0, 2.175, 0] },
    { geo: new THREE.ConeGeometry(0.02, 0.05, 8), pos: [0, 2.215, 0] },
    ...[0, 1, 2, 3].map((k) => ({ geo: new THREE.BoxGeometry(0.008, 0.12, 0.008), pos: [Math.sin(k * Math.PI / 2 + 0.78) * 0.056, 2.095, Math.cos(k * Math.PI / 2 + 0.78) * 0.056] })),
  ]), 'bronze', [0, 0, 0], null, staff, 'staff-lamp-cage');
  const lamp = add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16), lampMat, [0, 2.095, 0], null, staff, 'staff-lamp');
  const haloTex = haloTexture();
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(LEVELER.lamp), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.name = 'staff-lamp-halo'; halo.scale.set(0.42, 0.42, 1); halo.position.set(0, 2.095, 0); halo.renderOrder = 2;
  staff.add(halo);
  const LAMP_ON = lampMat.emissiveIntensity;
  // (Isk) no staff: the grip and its lamp are not drawn; his chain, 20 links' worth coiled in three turns at the left hip
  if (o.isk) {
    grip.visible = false; halo.visible = false;
    const coil = merged([0, 1, 2].map((k) => ({ geo: new THREE.TorusGeometry(0.15 - k * 0.012, 0.011, 6, 28), pos: [-0.31, 0.98 - k * 0.025, 0.07], rot: [Math.PI / 2 - 0.25, 0.35, 0] })));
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
    halo.visible = lit;
    root.updateMatrixWorld(true);
  }
  function dispose() { root.parent?.remove(root); for (const g of geos) g.dispose(); for (const m of Object.values(mats)) m.dispose(); lampMat.dispose(); haloMat.dispose(); haloTex.dispose(); }
  const triangles = () => geos.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  /** The lamp's middle in the world (m), as last placed. */
  const lampAt = (out = new THREE.Vector3()) => lamp.getWorldPosition(out);
  return { root, place, dispose, triangles, lampMat, lampAt, head };
}
