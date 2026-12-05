/**
 * THE GREY BLOCKOUT TREE (Milestone 4 wave 1, area A). One flat-grey tree in the arrays shape the impostor bake reads
 * (src/world/impostors/bake.js; the same shape as laurel.js): a six-sided trunk and a low ellipsoid crown. At scale 1 it
 * matches src/world/cloudline/forest.js LAUREL: 10 m tall, crown radius 3.25 m, trunk radius 0.3 m. Pure: no THREE.
 */
import { LAUREL } from '../cloudline/forest.js';

export function greyTreeGeometry() {
  const P = [], N = [], C = [];
  const push = (p, n, c) => { P.push(...p); N.push(...n); C.push(c, c, c); };
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  // the crown: centre and radii so its top is LAUREL.height
  const ry = 2.3, cy = LAUREL.height - ry, rx = LAUREL.crownR;
  const at = (th, ph) => [rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.cos(th), rx * Math.sin(th) * Math.sin(ph)];
  const nAt = (th, ph) => norm([Math.sin(th) * Math.cos(ph) / rx, Math.cos(th) / ry, Math.sin(th) * Math.sin(ph) / rx]);
  const ST = 6, SP = 10, CROWN = 0.56, TRUNK = 0.38;
  for (let i = 0; i < ST; i++) for (let j = 0; j < SP; j++) {
    const t0 = (i / ST) * Math.PI, t1 = ((i + 1) / ST) * Math.PI, p0 = (j / SP) * Math.PI * 2, p1 = ((j + 1) / SP) * Math.PI * 2;
    // wound so the outside is the front face (counter-clockwise seen from outside)
    const q = [[t0, p0], [t1, p0], [t1, p1], [t0, p1]];
    for (const [a, b, c] of [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]) for (const v of [a, b, c]) push(at(v[0], v[1]), nAt(v[0], v[1]), CROWN);
  }
  // the trunk: six sides from the ground into the crown
  const tr = LAUREL.trunkR, top = cy;
  for (let j = 0; j < 6; j++) {
    const a0 = (j / 6) * Math.PI * 2, a1 = ((j + 1) / 6) * Math.PI * 2, am = (a0 + a1) / 2;
    const n = [Math.cos(am), 0, Math.sin(am)];
    const b0 = [tr * Math.cos(a0), 0, tr * Math.sin(a0)], b1 = [tr * Math.cos(a1), 0, tr * Math.sin(a1)];
    const u0 = [b0[0], top, b0[2]], u1 = [b1[0], top, b1[2]];
    for (const p of [b0, u1, b1, b0, u0, u1]) push(p, n, TRUNK);
  }
  const position = new Float32Array(P), normal = new Float32Array(N), color = new Float32Array(C);
  // the bounding sphere about the tree's middle
  const centre = [0, LAUREL.height / 2, 0];
  let r2 = 0;
  for (let i = 0; i < position.length; i += 3) r2 = Math.max(r2, (position[i] - centre[0]) ** 2 + (position[i + 1] - centre[1]) ** 2 + (position[i + 2] - centre[2]) ** 2);
  return { position, normal, color, tris: position.length / 9, centre, radius: Math.sqrt(r2), height: LAUREL.height };
}
