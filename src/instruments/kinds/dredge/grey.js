/**
 * THE GREY DREDGE (Milestone 4 wave 1 blockout, area E). Builds the hull of ./form.js as plain grey meshes: one group per
 * drum, so the rules' pose (./rules.js trainPose) places each drum on its own. Proportion and silhouette only; the
 * surfaces are wave 2. The lamp is the only lit part: calm, wary or hostile by the shared lamp tokens.
 *
 *   const D = buildDredgeGrey();           D.root is named 'm4-dredge-grey'
 *   D.applyPose(pose, legs?, lamp?)        pose: trainPose's seven drums; legs: legLifts; lamp: 'calm'|'wary'|'hostile'|'dark'
 *   D.dispose()
 */
import * as THREE from 'three';
import { segmentParts } from './form.js';

/** The shared lamp tokens (Kevin's bars): calm bone-gold, wary chartreuse, hostile magenta. */
export const LAMP_TOKENS = Object.freeze({ calm: '#F2EAD3', wary: '#B5E61D', hostile: '#FF2D8C' });

const TONES = { enamel: 0x9a9a96, brass: 0x7d7b74, joint: 0x5d5d5a, leg: 0x3a3a37, bronze: 0x6e6c66, cable: 0x55534e, lamp: 0x777777 };

export function buildDredgeGrey() {
  const root = new THREE.Group();
  root.name = 'm4-dredge-grey';
  const mats = {}, geos = [];
  const mat = (tone) => mats[tone] || (mats[tone] = new THREE.MeshStandardMaterial({ color: TONES[tone] ?? 0x8a8a86, roughness: 0.85, metalness: 0.0 }));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, emissive: new THREE.Color(LAMP_TOKENS.calm), emissiveIntensity: 1.6 });
  const segs = [], legMeshes = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    g.name = `m4-dredge-seg${i + 1}`;
    for (const p of segmentParts(i)) {
      let geo, m;
      if (p.type === 'box') { geo = new THREE.BoxGeometry(p.s[0], p.s[1], p.s[2]); m = new THREE.Mesh(geo, mat(p.tone)); m.position.set(...p.c); if (p.rib !== undefined) m.rotation.x = -p.rib; }
      else if (p.type === 'cyl') {
        geo = new THREE.CylinderGeometry(p.r, p.r, p.h, p.r > 0.2 ? 28 : 14);
        m = new THREE.Mesh(geo, p.tone === 'lamp' ? lampMat : mat(p.tone));
        m.position.set(...p.c);
        if (p.axis === 'z') m.rotation.x = Math.PI / 2; else if (p.axis === 'x') m.rotation.z = Math.PI / 2;
      } else {
        const a = new THREE.Vector3(...p.a), b = new THREE.Vector3(...p.b), d = b.clone().sub(a), L = d.length();
        geo = new THREE.CylinderGeometry(p.r, p.r, L, 10);
        m = new THREE.Mesh(geo, mat(p.tone));
        m.position.copy(a).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(up, d.normalize());
      }
      m.name = p.name;
      m.castShadow = true; m.receiveShadow = true;
      geos.push(geo);
      g.add(m);
      if (p.leg || /^pad\d/.test(p.name)) legMeshes.push({ mesh: m, seg: i, side: p.side || p.name.slice(-1), y0: m.position.y });
    }
    segs.push(g);
    root.add(g);
  }

  function applyPose(pose, legs = null, lamp = 'calm') {
    for (let i = 0; i < 7; i++) { const q = pose[i], g = segs[i]; g.position.set(q.x, q.y, q.z); g.rotation.set(0, q.yaw, 0); }
    if (legs) for (const L of legMeshes) { const l = legs[L.seg * 2 + (L.side === 'L' ? 1 : 0)]; L.mesh.position.y = L.y0 + (l ? l.lift : 0); }
    if (lamp === 'dark') { lampMat.emissiveIntensity = 0; } else { lampMat.emissive.set(LAMP_TOKENS[lamp] || LAMP_TOKENS.calm); lampMat.emissiveIntensity = 1.6; }
    root.updateMatrixWorld(true);
  }

  function dispose() { root.parent?.remove(root); for (const g of geos) g.dispose(); for (const m of Object.values(mats)) m.dispose(); lampMat.dispose(); }

  /** Triangles drawn (DR1: <= 80 k). */
  const triangles = () => geos.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  return { root, segs, applyPose, dispose, triangles, lampMat };
}
