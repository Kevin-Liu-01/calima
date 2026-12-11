/**
 * M4 w19 (hero-anim, cloth tuning): THE SASH PANELS AT A JOG AND A SPRINT IN F16's WIND, in Node. The films' clips
 * hClickJogBack and hClickSprintBack (clips-handling.mjs): F16 (heading -2.356, the trade wind 6.87 m/s from her right),
 * a run from standing, a click from holstered at 0.8 s (jog) / 1.0 s (sprint), on for 0.9 s more. A fresh bench per
 * process (bench.mjs makeBench, the real animator, HeroRig, Melee, the grid cloth).
 *
 * Read per panel (panelB the back, panelL the front-left, panelR the front-right), each frame from `--from` s on, in her
 * own level frame (x her left, z her forward, from the panel's pinned row's middle):
 *   out    how far an edge column's hem corner stands out sideways past its own pin (m, away from the panel's middle),
 *          the larger of the two edges; mean and worst
 *   plumb  the outer columns' chord (pin -> hem) off plumb (deg); mean and worst
 *   side   the outer columns' chord's sideways lean alone (deg off plumb in her frontal plane, + out from her middle)
 *   swing  plumbSd, the edge chord's angle's spread over the frames (deg), and swingV, the hem's middle against the pinned
 *          row's middle in her frame, RMS speed (m/s): a panel that swings, not a board
 *
 *   node tools/gates/hero-sweep/flap-jog.mjs [--clip jog|sprint] [--from 0.5] [--secs 1.8] [--no-click] [--wind deg,mps]
 *        [--heading rad] [--json out.json] [--panel K=V,...]
 *
 * `--panel` sets a panel tuning value for the probe (rig.js exports, e.g. 'PANEL_SOFT.panelB=2.5'), before the rig is
 * built. Prints one @@RESULT line.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync } from 'fs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const RIG = await import(path.join(ROOT, 'src/entities/anim/cloth/rig.js'));
const MAT = await import(path.join(ROOT, 'src/entities/anim/cloth/materials.js'));
for (const kv of (flag('--panel') || '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('='), keys = k.split('.');
  let o = keys[0] === 'MATERIALS' ? MAT.MATERIALS : RIG[keys[0]];
  for (const q of keys.slice(1, -1)) o = o[q];
  o[keys.at(-1)] = JSON.parse(v);
}
const { makeBench, step, reset, SPEEDS } = await import('./bench.mjs');
const R = await makeBench({ melee: true });
console.log = quiet;
const CLIP = flag('--clip', 'jog'), FROM = +flag('--from', 0.5), HEADING = +flag('--heading', -2.3562);
const WIND = (flag('--wind') || '90,6.87').split(',').map(Number);
const { an } = R;
/* the wind held on her (handling-bench.mjs holdWind): from WIND[0] deg round her from her front, + to her RIGHT */
function holdWind() {
  const h = R.player.heading || 0, d = WIND[0] * Math.PI / 180, sp = WIND[1];
  const sx = Math.cos(d) * Math.sin(h) - Math.sin(d) * Math.cos(h), sz = Math.cos(d) * Math.cos(h) + Math.sin(d) * Math.sin(h);
  an.wind.x = -sx * sp; an.wind.z = -sz * sp;
}
reset(R);
R.player.heading = HEADING;
for (let i = 0; i < 120; i++) { holdWind(); step(R); }
const rig = RIG.peekClothRig(an);
if (!rig?.pieces) { console.log('@@RESULT ' + JSON.stringify({ error: 'no cloth rig' })); process.exit(1); }
const panels = rig.pieces.filter((P) => /^panel/.test(P.name));
// (`--piece panelB.cd=0.6,...`: a probe, a field set on a built piece)
for (const kv of (flag('--piece') || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='), [pn, f] = k.split('.'); const P = panels.find((q) => q.name === pn); if (P) P[f] = JSON.parse(v); }
const acc = {};
for (const P of panels) acc[P.name] = { n: 0, out: 0, outMax: 0, outAt: null, plumb: 0, plumb2: 0, plumbMax: 0, side: 0, sideMax: 0, sideAt: null, hemFwd: 0, hemPrev: null, v2: 0, nv: 0 };
const p = R.player;
const fwdV = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
const speed = CLIP === 'sprint' ? SPEEDS.sprint : SPEEDS.jog;
// (`--secs`: run on that long in all, the click where the clip has it; `--no-click`: no click)
const clickAt = args.includes('--no-click') ? 1e9 : CLIP === 'sprint' ? 1.0 : 0.8, END = +flag('--secs', (CLIP === 'sprint' ? 1.0 : 0.8) + 1.0);
p.sprinting = CLIP === 'sprint';
const D = 180 / Math.PI;
let T = 0;
const trace = [];
while (T < END) {
  const dt = 1 / 60; T += dt;
  R.ctx.input.mouse.buttons = T >= clickAt && T < clickAt + 0.1 ? 1 : 0;
  fwdV(speed); holdWind(); step(R, dt);
  if (T < FROM) continue;
  const h = p.heading, lx = Math.cos(h), lz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);
  for (const P of panels) {
    const C = P.C, Rr = P.R, x = P.x, a = acc[P.name];
    // her frame: a particle's (left, up, forward) off the pinned row's middle
    const at = (c, r) => { const q = (r * C + c) * 3; return [x[q], x[q + 1], x[q + 2]]; };
    let mx = 0, my = 0, mz = 0; for (let c = 0; c < C; c++) { const q = at(c, 0); mx += q[0]; my += q[1]; mz += q[2]; }
    mx /= C; my /= C; mz /= C;
    const loc = (q) => [(q[0] - mx) * lx + (q[2] - mz) * lz, q[1] - my, (q[0] - mx) * fx + (q[2] - mz) * fz];
    const pin0 = loc(at(0, 0)), pinN = loc(at(C - 1, 0)), hem0 = loc(at(0, Rr - 1)), hemN = loc(at(C - 1, Rr - 1));
    // each edge column against its own pin, `out` away from the panel's middle (its pinned row's middle)
    let worst = { out: -9, plumb: 0, side: 0, col: -1 };
    for (const [pin, hem, col] of [[pin0, hem0, 0], [pinN, hemN, C - 1]]) {
      const s = Math.sign(pin[0]) || 1;
      const out = (hem[0] - pin[0]) * s;
      const ch = [hem[0] - pin[0], hem[1] - pin[1], hem[2] - pin[2]], L = Math.hypot(...ch) || 1;
      const plumb = Math.acos(Math.max(-1, Math.min(1, -ch[1] / L))) * D;
      const side = Math.atan2(ch[0] * s, -ch[1]) * D;
      if (out > worst.out) worst = { out, plumb, side, col };
    }
    a.n++; a.out += worst.out; a.plumb += worst.plumb; a.side += worst.side;
    if (worst.out > a.outMax) { a.outMax = worst.out; a.outAt = { T: +T.toFixed(3), col: worst.col }; }
    if (worst.plumb > a.plumbMax) a.plumbMax = worst.plumb;
    if (worst.side > a.sideMax) { a.sideMax = worst.side; a.sideAt = +T.toFixed(3); }
    a.hemFwd += (hem0[2] + hemN[2]) / 2;
    a.plumb2 += worst.plumb * worst.plumb;
    // the swing: the hem's middle against the pinned row's middle, in her frame (m/s)
    { const hm = loc(at(C >> 1, Rr - 1)); if (a.hemPrev) { const d = Math.hypot(hm[0] - a.hemPrev[0], hm[1] - a.hemPrev[1], hm[2] - a.hemPrev[2]) / dt; a.v2 += d * d; a.nv++; } a.hemPrev = hm; }
    if (args.includes('--dump') && Math.abs(T - +flag('--dump')) < 0.009) {
      const hems = []; for (let c = 0; c < C; c++) hems.push(loc(at(c, Rr - 1)).map((v) => +v.toFixed(2)));
      const pins = []; for (let c = 0; c < C; c++) pins.push(loc(at(c, 0)).map((v) => +v.toFixed(2)));
      // the pinned row's middle in her frame off her root (her pelvis root on the ground under her)
      const rootL = [(mx - p.position.x) * lx + (mz - p.position.z) * lz, my - p.position.y, (mx - p.position.x) * fx + (mz - p.position.z) * fz].map((v) => +v.toFixed(2));
      trace.push({ T: +T.toFixed(3), panel: P.name, rootL, pins, hems });
    }
    if (args.includes('--trace')) trace.push({ T: +T.toFixed(3), panel: P.name, out: +worst.out.toFixed(3), side: +worst.side.toFixed(1), plumb: +worst.plumb.toFixed(1), col: worst.col });
  }
}
const res = { clip: CLIP, heading: HEADING, wind: WIND, from: FROM, panels: {}, tune: Object.fromEntries(panels.map((P) => [P.name, { air: P.air, aSoft: P.aSoft, vSwing: P.vSwing, lee: P.lee, vFed: Array.from(P.root.vFed || []).map((v) => +v.toFixed(2)), asleep: P.asleep, softK: P.softK }])), wind: [an.wind.x, an.wind.z], sysWind: [rig.sys.wind.x, rig.sys.wind.z] };
for (const [k, a] of Object.entries(acc)) res.panels[k] = { frames: a.n, outMean: +(a.out / a.n).toFixed(3), outMax: +a.outMax.toFixed(3), outAt: a.outAt, plumbMean: +(a.plumb / a.n).toFixed(1), plumbSd: +Math.sqrt(Math.max(0, a.plumb2 / a.n - (a.plumb / a.n) ** 2)).toFixed(1), plumbMax: +a.plumbMax.toFixed(1), swingV: +Math.sqrt(a.v2 / Math.max(1, a.nv)).toFixed(2), sideMean: +(a.side / a.n).toFixed(1), sideMax: +a.sideMax.toFixed(1), sideAt: a.sideAt, hemFwd: +(a.hemFwd / a.n).toFixed(3) };
if (trace.length) res.trace = trace;
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
console.log('@@RESULT ' + JSON.stringify(res));
process.exit(0);
