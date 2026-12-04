/**
 * Milestone 3 area D: the Cast Net's spin cast, in Node (the pot bench's setup: Brea dressed by `bench.mjs makeBench`,
 * the real animator, Oro's kit bound by the game's own code, the held gaff and Windwall in the layers' hands), the net
 * granted (src/combat/net.js) and cast by anim/netLayer.js, stepped at 60 Hz of sim time, every step graded.
 *
 *   node tools/gates/combat/m3/net-bench.mjs [--only cast8,...] [--json out.json] [--commit <sha>]
 *
 * Rows (M3 brief §7):
 *   NT1  the owner's bars: 0 steps with a hand or forearm behind the head (measure.mjs `behind`), above its shoulder
 *        behind the head plane (`plane`), and the left hand (the bundle in it) never above her shoulders; from idle,
 *        jog, crouch, with the gaff in her hand, from the Windwall's guard, and a jog started mid-cast
 *   NT2  lumbar to ready (the bundle at her hip, the loop's start) 350-500 ms; the cast is not a swap (no swap over 650 ms
 *        is graded by the handling bench, not here)
 *   NT3  the release at or below her chest (the hand >= 0.12 m under her shoulders); the net, cast from the hand's own
 *        point, lands within 0.7 m of the aimed point at 6-10 m (flat ground) and is open to 3 m across when it lands
 */
import path from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { makeBench, step, reset, SPEEDS } from '../../hero-sweep/bench.mjs';
import { buildSweep } from '../../hero-sweep/measure.mjs';
import { THREE } from '../../hero-sweep/load.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

const quiet = console.log; console.log = () => {};
const R = await makeBench({ melee: true });
console.log = quiet;
const { an, model } = R;
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const { HeroOroKit } = await import(path.join(ROOT, 'src/hero/orokit.js'));
const { ensureGaff, HeldGaff } = await import(path.join(ROOT, 'src/combat/gaff.js'));
const { ensureWindwall, HeldWindwall, installFan, WINDWALL_FAN } = await import(path.join(ROOT, 'src/combat/windwall.js'));
await MeshoptDecoder.ready;
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const parse = (file) => { const b = readFileSync(path.join(ROOT, file)); return new Promise((res, rej) => loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', res, rej)); };

R.ctx.combat = R.combat;
const oro = new HeroOroKit({ model, ctx: R.ctx, get animator() { return an; } });
{ const g = await parse('public/models/armory/kit-oro.glb'); oro.entry = { root: g.scene, extras: g.parser.json.asset?.extras ?? {} }; }
oro.attach();
oro.owned = { gaff: true, windwall: true, pots: 0 }; oro._apply();
const hu = R.hero.update.bind(R.hero);
R.hero.update = (dt) => { hu(dt); an._oroKit = oro; oro.solve(dt); };
const gaff = ensureGaff(R.ctx);
gaff.owned = true;
gaff.prop = new HeldGaff({ assets: {} });
{
  const root = (await parse('public/models/armory/gaff-boat.glb')).scene;
  const inner = new THREE.Group(); inner.add(root);
  inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
  inner.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI));
  const sockets = {};
  root.traverse((o) => { if (!o.isMesh && o !== root && o.parent?.isMesh) sockets[o.name] = o.position.clone(); });
  gaff.prop.sockets = sockets; gaff.prop.length = sockets.tip?.y ?? 0.625; gaff.prop.inner = inner; gaff.prop.group.add(inner);
}
const ww = ensureWindwall(R.ctx);
ww.owned = true;
ww.prop = new HeldWindwall({ assets: {} });
{
  const root = (await parse('public/models/armory/windwall-pine.glb')).scene;
  root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); ww.prop.u = installFan(o.material); } });
  ww.prop.group.add(root);
  ww.prop.setOpen(WINDWALL_FAN.closed);
}
const { ensurePots } = await import(path.join(ROOT, 'src/combat/pots.js'));
const { ensureNet, NET_CAST, NETS } = await import(path.join(ROOT, 'src/combat/net.js'));
const pots = ensurePots(R.ctx);
pots.grant({ brine: 2, cinder: 1 });
const net = ensureNet(R.ctx);
net.grant('hand');
R.ctx.terrain = R.ctx.terrain ?? { getHeight: () => 0 };
const M = buildSweep(R, THREE);
const b = an.b;
const _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const ch = (bone) => { bone.getWorldPosition(_v); return _v.applyMatrix4(_inv).toArray(); };
function record(t) {
  model.updateMatrixWorld(true);
  _inv.copy(model.matrixWorld).invert();
  const I = an.netInfo();
  const r = { t: +t.toFixed(4), phase: I.phase, w: +I.w.toFixed(3), releasedAt: I.releasedAt, readyAt: I.readyAt, releaseH: I.releaseH };
  r.wristL = ch(b.handL.bone); r.shR = ch(b.upArmR.bone); r.shL = ch(b.upArmL.bone); r.head = ch(b.head.bone); r.pelvis = ch(b.pelvis.bone);
  return r;
}
const fwd = (speed) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * speed, 0, Math.cos(p.heading) * speed); p.moveSpeed = speed; };
const halt = () => { R.player.velocity.set(0, 0, 0); R.player.moveSpeed = 0; };
function home() {
  gaff.want = false; gaff.after = null; gaff.verbs?.cancel();
  ww.want = false; ww.phase = 'stowed'; ww.t = 0; ww.open = WINDWALL_FAN.closed;
  pots.cancel(); pots.flying = null;
  net.cancel(); net.flying = null; net.lying = null; net.count = 1; net.landed.length = 0;
  if (an._nets) { an._nets.releasedAt = -1; an._nets.readyAt = -1; }
  R.player.crouching = false;
  for (let i = 0; i < 60; i++) step(R);
  reset(R);
  const Gs = an._gaffState(); Gs.mode = 0; Gs.owner = 'carry'; Gs.was = false; Gs.t = 0; Gs.settleT = 0; Gs.lastOk = false; oro.setHeld(0);
  gaff.prop.group.visible = false; ww.prop.group.visible = false;
  for (let i = 0; i < 30; i++) step(R);
}
const aimAt = (d) => { const p = R.player.position, h = R.player.heading || 0; return { x: p.x + Math.sin(h) * d, y: 0, z: p.z + Math.cos(h) * d }; };
const held = () => { gaff.draw(); for (let i = 0; i < 50; i++) step(R); };
const CASES = {
  cast6: { secs: 2.6, go: () => net.cast(aimAt(6)), d: 6 },
  cast8: { secs: 2.6, go: () => net.cast(aimAt(8)), d: 8 },
  cast10: { secs: 2.8, go: () => net.cast(aimAt(10)), d: 10 },
  castJog: { speed: SPEEDS.jog, secs: 1.5, go: () => net.cast(aimAt(9)) },
  castCrouch: { pre: () => { R.player.crouching = true; for (let i = 0; i < 30; i++) step(R); }, secs: 1.5, go: () => net.cast(aimAt(7)), post: () => { R.player.crouching = false; } },
  castGaffInHand: { pre: held, secs: 2.6, go: () => net.cast(aimAt(8)), d: 8 },
  castFromGuard: { pre: () => { held(); ww.guard(true); for (let i = 0; i < 30; i++) step(R); }, secs: 1.5, go: () => net.cast(aimAt(8)) },
  castThenJog: { secs: 1.5, go: () => net.cast(aimAt(8)), jogFrom: 0.5 },
};

function grade(name, L, m) {
  const fails = [];
  const fail = (s) => fails.push(s);
  const out = { name, steps: L.length };
  out.NT1 = { behind: m.behind, plane: m.plane };
  if (m.behind) fail(`NT1 ${m.behind} steps with a hand or forearm behind the head`);
  if (m.plane) fail(`NT1 ${m.plane} steps with a hand or forearm above the shoulder behind the head plane`);
  let above = 0, aboveMax = -9, behindPelvis = 0;
  for (const r of L) {
    const shY = Math.min(r.shR[1], r.shL[1]);
    aboveMax = Math.max(aboveMax, r.wristL[1] - shY);
    if (r.wristL[1] > shY) above++;
  }
  out.NT1.leftHandAboveShoulderSteps = above; out.NT1.leftHandOverShoulderMaxM = +aboveMax.toFixed(3);
  if (above) fail(`NT1 the left hand above her shoulders ${above} steps`);
  const rel = L.find((r) => r.releasedAt >= 0);
  const relIdx = L.findIndex((r) => r.releasedAt >= 0);
  const ready = L.find((r) => r.readyAt >= 0);
  out.NT2 = { readyS: ready ? ready.readyAt : null, releaseS: rel ? +((relIdx + 1) / 60).toFixed(3) : null };
  // the hand really at the ready then: the wrist's distance from the ready point off her pelvis at the clock's ready
  const atReady = L.find((r) => r.t >= NET_CAST.readyAt - 1e-6);
  if (atReady) { const w = new THREE.Vector3().fromArray(atReady.wristL), q = new THREE.Vector3().fromArray(atReady.pelvis).add(READY); out.NT2.wristFromReadyM = +w.distanceTo(q).toFixed(3); }
  if (!(out.NT2.readyS >= 0.35 && out.NT2.readyS <= 0.5)) fail(`NT2 lumbar to ready ${out.NT2.readyS} s (band 0.35-0.50)`);
  out.NT3 = { releaseH: rel?.releaseH ?? null };
  if (!(rel && rel.releaseH <= -0.12)) fail(`NT3 the release ${rel?.releaseH} m off her shoulder (at or below her chest: <= -0.12)`);
  const land = net.landed[net.landed.length - 1] ?? null;
  out.NT3.land = land;
  if (CASES[name].d) {
    if (!land) fail('NT3 the net did not land');
    else {
      if (land.missM > 0.7) fail(`NT3 landed ${land.missM} m from the aimed point (bar 0.7)`);
      if (!(land.r >= NETS.hand.openR - 1e-6)) fail(`NT3 open ${2 * land.r} m across when it landed (bar 3)`);
    }
  }
  out.fails = fails;
  return out;
}

/**
 * KT0 (the brief's row 0 for the lumbar): the stowed bundle against what else hangs at her back. The bundle as a
 * capsule (its axis 0.275 m, throat up, radius 0.062 at its widest) at the layer's NET_BELT off her pelvis; every vertex
 * of every other mesh on her (skinned where it is skinned: the body, the outfit, the stow kit with the bow and the
 * lance, Oro's kit with the gaff and the pots' hangers) measured to its axis. Reported per mesh: the nearest vertex's
 * gap (m; < 0 is inside the bundle) and how many vertices are inside. At idle and on three steps of a jog.
 */
const { NET_BELT, READY } = await import(path.join(ROOT, 'src/entities/anim/netLayer.js'));
function lumbar(label) {
  model.updateMatrixWorld(true);
  _inv.copy(model.matrixWorld).invert();
  const pel = new THREE.Vector3().fromArray(ch(b.pelvis.bone));
  const c = pel.clone().add(NET_BELT), a = c.clone().add(new THREE.Vector3(0, 0.10, 0)), z = c.clone().add(new THREE.Vector3(0, -0.15, 0));
  const ab = z.clone().sub(a), v = new THREE.Vector3(), w = new THREE.Vector3();
  const per = {};
  model.traverse((o) => {
    if (!o.isMesh || /net/i.test(o.name) || !o.geometry?.attributes?.position) return;
    const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 6000));
    let min = 9, inside = 0;
    for (let i = 0; i < P.count; i += step) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i);
      o.localToWorld(v); v.applyMatrix4(_inv);
      const t = Math.max(0, Math.min(1, w.copy(v).sub(a).dot(ab) / ab.lengthSq()));
      const d = w.copy(a).addScaledVector(ab, t).distanceTo(v) - 0.062;
      if (d < min) min = d;
      if (d < 0) inside++;
    }
    const k = o.name || o.userData?.heroPart || 'mesh';
    if (!per[k] || per[k].gapM > min) per[k] = { gapM: +min.toFixed(3), inside };
  });
  return { label, bundle: c.toArray().map((x) => +x.toFixed(3)), per };
}

const only = flag('--only') ? flag('--only').split(',') : Object.keys(CASES);
if (!flag('--only') || only.includes('lumbar')) {
  home();
  const L = [lumbar('idle')];
  for (let i = 0; i < 45; i++) { fwd(SPEEDS.jog); step(R); if (i === 20 || i === 32 || i === 44) L.push(lumbar('jog' + i)); }
  halt();
  console.log('KT0 lumbar ' + JSON.stringify(L));
}
const res = { commit: flag('--commit', '?'), cases: {} };
for (const name of only.filter((n) => CASES[n])) {
  const c = CASES[name];
  home();
  if (c.speed) for (let i = 0; i < 40; i++) { fwd(c.speed); step(R); }
  c.pre?.();
  const L = [];
  M.begin(name);
  if (!c.go()) { res.cases[name] = { name, fails: ['the cast did not start'] }; console.log(`${name.padEnd(16)} FAIL  the cast did not start`); continue; }
  const N = Math.round(c.secs * 60);
  for (let i = 0; i < N; i++) {
    const t = (i + 1) / 60;
    if (c.speed || (c.jogFrom != null && t >= c.jogFrom)) fwd(c.speed ?? SPEEDS.jog); else halt();
    step(R);
    M.sample({ T: +t.toFixed(3) });
    L.push(record(t));
  }
  const mm = M.end();
  c.post?.(); halt();
  const g = grade(name, L, mm);
  res.cases[name] = g;
  console.log(`${name.padEnd(16)} ${g.fails.length ? 'FAIL' : 'PASS'}  ` + JSON.stringify({ NT1: g.NT1, NT2: g.NT2, NT3: { releaseH: g.NT3.releaseH, missM: g.NT3.land?.missM, r: g.NT3.land?.r, range: g.NT3.land?.range } }));
  for (const f of g.fails) console.log(`    - ${f}`);
}
const failing = Object.values(res.cases).filter((g) => g.fails.length).length;
res.summary = { cases: only.length, failing, clauses: Object.values(res.cases).reduce((n, g) => n + g.fails.length, 0), cast: NET_CAST };
console.log(`net bench: ${only.length - failing}/${only.length} cases pass, ${res.summary.clauses} failing clauses`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
process.exit(0);
