/**
 * M4 wave 0b (rung 4 fix round): the poses where her hands and forearms come up past her head, dumped from the game's
 * animator in Node for the hood's fit (tools/build/recipes/armor/pan-4.mjs reads tools/build/recipes/armor/arm-poses.json).
 *
 *   node tools/gates/rung4/arm-poses.mjs [--out tools/build/recipes/armor/arm-poses.json]
 *
 * The bow drawn and held at five aim pitches standing and two crouched, and the Alidade raised to her eye: every second
 * step. The aim point is set as the page sets it (the lens ray from behind her to flat ground or 40 m out, as the aim
 * test does). Format: armor/rom-poses.json's (bone matrices in model space, column major, bottom row dropped).
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { THREE } = await import('../hero-sweep/load.mjs');
const { buildSweep } = await import('../hero-sweep/measure.mjs');
const R = await makeBench({ melee: true });
R.M = buildSweep(R, THREE);
const { an, model } = R;
const V3 = THREE.Vector3;
// the page's aim point (as tools/gates/rung4/row.mjs and tools/gates/aim-rig/bench.mjs set it)
{ const upd = an.update.bind(an), piv = new V3(), dir = new V3(), fw = new V3();
  an.update = (dt, t) => {
    const p = R.player, cam = R.camera, c = R.combat; if (!c.aimPoint) c.aimPoint = new V3();
    piv.set(p.position.x, p.position.y + (p.crouching ? 1.06 : 1.45), p.position.z);
    const pb = Math.min(p.camPitch, 1.4); dir.set(Math.sin(p.camYaw) * Math.cos(pb), Math.sin(pb), Math.cos(p.camYaw) * Math.cos(pb));
    cam.position.copy(piv).addScaledVector(dir, p.aiming ? 1.75 : 2.8); cam.lookAt(piv); cam.updateMatrixWorld(true);
    cam.getWorldDirection(fw); let d = 40; if (fw.y < -1e-3) d = Math.min(d, -cam.position.y / fw.y);
    c.aimPoint.copy(cam.position).addScaledVector(fw, d);
    return upd(dt, t);
  }; }
// (only the joints the hood is skinned to and the arms: the hood's fit reads nothing else)
const names = ['spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'middle_01_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'middle_01_r'];
const byName = new Map(); model.traverse((o) => { if (o.isBone && !byName.has(o.name)) byName.set(o.name, o); });
const bones = names.map((n) => byName.get(n) || null);
const inv = new THREE.Matrix4(), poses = [];
const rnd = (v) => +v.toFixed(5);
const dump = (tag) => {
  model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert();
  poses.push({ tag, rows: bones.map((b) => { if (!b) return null; const m = b.matrixWorld.clone().premultiply(inv).elements; return [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10], m[12], m[13], m[14]].map(rnd); }) });
};
const draw = (pitch, crouch) => {
  reset(R); const C = R.combat, p = R.player;
  p.crouching = crouch; p.camPitch = pitch; for (let i = 0; i < 40; i++) step(R);
  C.weaponDrawn = 'bow'; p.aiming = true; p.crouchAim = crouch;
  for (let i = 0; i < 50; i++) step(R);
  for (let i = 0; i < 80; i++) { C.drawStrength = Math.min(1, i / 40); step(R); if (i % 2 === 0) dump(`draw${crouch ? '-crouch' : ''}-p${pitch}-${i}`); }
  C.drawStrength = 0; p.aiming = false; p.crouchAim = false; C.weaponDrawn = false; p.crouching = false; p.camPitch = 0;
  for (let i = 0; i < 40; i++) step(R);
};
for (const pitch of [-0.6, -0.3, 0, 0.3, 0.6]) draw(pitch, false);
for (const pitch of [0, 0.4]) draw(pitch, true);
reset(R); { let k = 0; CLIPS.alidade.run(R, () => dump(`alidade-${++k}`)); }
const out = flag('--out', path.join(ROOT, 'tools/build/recipes/armor/arm-poses.json'));
writeFileSync(out, JSON.stringify({ source: 'tools/gates/rung4/arm-poses.mjs: bone matrices in model space (column major, bottom row dropped) from the game\'s animator in Node, the aim point set as the page sets it', names, scale: 1, poses }));
console.log('poses', poses.length, '->', path.relative(ROOT, out));
