/**
 * THE GREY LEVELER (Milestone 4 wave 1 blockout, area C; brief §6, F80's written target). Plain grey shapes: proportion
 * and silhouette only. A hood over a blank mask, a long cloak, a banded sash across the chest, a banded staff held in the
 * right hand with one lamp at its top. No weapon. The mask is a re-used lamp housing with its iris shut: a shallow dome
 * with a closed ring, no lens, no light, no face drawn on it. The staff lamp is the ONLY lit part, and it is calm.
 *
 * Arms (Kevin's bars): the right hand holds the staff at chest height, below the shoulder; the left arm hangs at the
 * side under the cloak. No hand ever goes above the shoulder or behind the head.
 *
 *   const G = buildLevelerGrey();   G.root is named 'm4-leveler-grey'
 *   G.place(rec, phase)             rec: makeLeveler's record (position, heading); phase: 0-1 through a step
 */
import * as THREE from 'three';
import { LEVELER } from './leveler.js';

/** The staff hand's height over the feet (m): chest height, 0.75 of the 1.77 m figure, below the 1.42 m shoulder. */
export const HAND_Y = 1.33;

const GREYS = { cloak: 0x2b2b2b, under: 0x4a4a48, mask: 0xd6d3cc, bandA: 0x8c8c88, bandB: 0xd0d0cc, staff: 0x6a6a66, skin: 0x8a8580 };

export function buildLevelerGrey() {
  const root = new THREE.Group();
  root.name = 'm4-leveler-grey';
  const geos = [], mats = {};
  const mat = (k) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: GREYS[k], roughness: 0.9 }));
  const add = (geo, k, pos, rot, parent = root, name) => {
    const m = new THREE.Mesh(geo, typeof k === 'string' ? mat(k) : k);
    m.position.set(...pos); if (rot) m.rotation.set(...rot);
    m.castShadow = true; m.receiveShadow = true; if (name) m.name = name;
    geos.push(geo); parent.add(m); return m;
  };
  const strut = (a, b, r, k, parent = root, name) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const m = add(new THREE.CylinderGeometry(r, r * 0.9, L, 10), k, [0, 0, 0], null, parent, name);
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  };

  // legs under the cloak's hem (they swing with the step)
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.1, 0.86, 0); legR.position.set(0.1, 0.86, 0);
  root.add(legL, legR);
  for (const g of [legL, legR]) {
    strut([0, 0, 0], [0, -0.80, 0], 0.07, 'under', g);
    add(new THREE.BoxGeometry(0.11, 0.07, 0.26), 'under', [0, -0.83, 0.05], null, g);
  }
  // the body and the cloak: a long open bell from the shoulders to the shins
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 14), 'under', [0, 1.18, 0]);
  add(new THREE.CylinderGeometry(0.21, 0.40, 1.08, 20, 1, true), 'cloak', [0, 0.95, -0.02], null, root, 'cloak');
  add(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'cloak', [0, 1.45, -0.02]);   // shoulders
  // the hood (a deep cowl over the head, falling to a point at the back) and the blank mask in its opening
  add(new THREE.SphereGeometry(0.15, 18, 12), 'cloak', [0, 1.62, -0.02], null, root, 'hood');
  add(new THREE.ConeGeometry(0.11, 0.2, 12), 'cloak', [0, 1.62, -0.16], [-Math.PI / 2 - 0.5, 0, 0]);
  const mask = add(new THREE.SphereGeometry(0.115, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'mask', [0, 1.61, 0.085], [Math.PI / 2, 0, 0], root, 'mask');
  mask.scale.set(1, 0.55, 1.15);
  add(new THREE.TorusGeometry(0.06, 0.008, 6, 20), 'under', [0, 1.615, 0.15], null, root, 'mask-iris-shut');   // the shut iris
  // the banded sash: right shoulder to left hip, eight bands in two greys (vermilion and white at wave 2)
  for (let k = 0; k < 8; k++) {
    const u = (k + 0.5) / 8, x = 0.16 - 0.32 * u, y = 1.44 - 0.5 * u;
    add(new THREE.BoxGeometry(0.075, 0.07, 0.03), k % 2 ? 'bandA' : 'bandB', [x, y, 0.2 + 0.02 * Math.sin(u * Math.PI)], [0, 0, 0.9], root, `sash${k + 1}`);
  }
  // the right arm to the staff at chest height (below the shoulder), the left hanging at the side
  // (the hand was at 1.12 m, waist height on this 1.77 m figure; chest height is 0.72-0.80 of the height, 1.28-1.42 m)
  strut([0.21, 1.42, 0], [0.27, 1.20, 0.10], 0.05, 'cloak');
  strut([0.27, 1.20, 0.10], [0.3, HAND_Y, 0.3], 0.042, 'cloak');
  add(new THREE.SphereGeometry(0.045, 10, 8), 'skin', [0.3, HAND_Y, 0.3], null, root, 'staff-hand');
  strut([-0.21, 1.42, 0], [-0.24, 0.92, 0.02], 0.05, 'cloak');
  // the banded staff: planted at the right foot's front, 2.0 m, eight bands, one lamp drum at the top
  const staff = new THREE.Group();
  staff.name = 'staff';
  staff.position.set(0.3, 0, 0.3);
  root.add(staff);
  add(new THREE.CylinderGeometry(0.022, 0.025, 2.0, 10), 'staff', [0, 1.0, 0], null, staff);
  // the bands start above the hand, so the hand closes on the bare staff
  for (let k = 0; k < 8; k++) add(new THREE.CylinderGeometry(0.027, 0.027, 0.07, 10), k % 2 ? 'bandA' : 'bandB', [0, 1.42 + k * 0.07, 0], null, staff);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: new THREE.Color(LEVELER.lamp), emissiveIntensity: 1.6, roughness: 0.4 });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14), 'under', [0, 2.0, 0], null, staff);
  add(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 14), lampMat, [0, 2.09, 0], null, staff, 'staff-lamp');
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), 'under', [0, 2.15, 0], null, staff);

  /** Place on the record; `phase` (0-1) swings the legs through one step. */
  function place(rec, phase = 0) {
    root.position.set(rec.position.x, rec.position.y, rec.position.z);
    root.rotation.set(0, rec.heading, 0);
    const s = Math.sin(phase * Math.PI * 2) * 0.35;
    legL.rotation.x = s; legR.rotation.x = -s;
    root.updateMatrixWorld(true);
  }
  function dispose() { root.parent?.remove(root); for (const g of geos) g.dispose(); for (const m of Object.values(mats)) m.dispose(); lampMat.dispose(); }
  const triangles = () => geos.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  return { root, place, dispose, triangles, lampMat };
}
