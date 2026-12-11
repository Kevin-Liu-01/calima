/**
 * CALIMA — the eyes' probe (people; M4 w21, R-M4-80). A film probe (`film.mjs --probe /tools/build/recipes/people/eye-probe-page.mjs`):
 * after a face lens is filmed (the world frozen), it turns the filmed person's head (or Brea's) through a small grid of
 * yaw and pitch, renders the engine's own frame at each step and reads back each eye's iris on screen: the mean of its
 * core (the iris and pupil, which are dark: about 20-50 of 255 in every normal film) and the brightest pixel there. A step
 * whose core reads over 110 is a milky eye (the one at 23a0b75d read 150-240 there). For the worst step it then reads the
 * same step again with each of the skin look's eye terms off in turn (skinLook.js uniforms), and with the bloom off, to say
 * which term draws it. Returns the grid's summary, the worst step and its attribution; nothing in the game reads this.
 *
 * Head turns are put on the Head joint (its local rotation times a small turn) and taken back after; the world is frozen,
 * so nothing else moves. Brea's head (F77-breaface) the same.
 */
export async function probe(frame) {
  const C = window.__CTX__, E = C.engine, R = E.renderer, cam = C.camera;
  const THREE = await import('/tools/look/three.mjs');
  const D2R = Math.PI / 180;
  const W = window.innerWidth, H = window.innerHeight;
  const gl = R.getContext(), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, sx = bw / W, sy = bh / H;
  // the filmed face
  let mesh = null;
  const who = frame.look?.personId || (frame.look?.tavo ? 'tavo-turn' : null);
  const root = who ? C.scene.getObjectByName(`person-${who}`) : C.player?.model;
  root?.traverse((o) => { if (!mesh && o.isSkinnedMesh && (o.name === 'Skin_L0' || o.name === 'Brea_Skin')) mesh = o; });
  const rig = mesh?.geometry?.userData?.faceRig;
  if (!rig) return { error: `no face rig on ${who || 'Brea'}` };
  const head = mesh.skeleton.bones[rig.headIndex];
  const s = rig.s, hm = rig.headM;
  // each eye's cornea pole in the head's frame (the ball's centre plus its axis at the dome's radius), and a point 5.5 mm
  // across it (the iris's edge) for the size on screen
  const eyes = rig.eyes.map((Ey) => {
    const R0 = Ey.prof?.[0] || Ey.R;
    const pole = [Ey.c[0] + Ey.axis[0] * R0, Ey.c[1] + Ey.axis[1] * R0, Ey.c[2] + Ey.axis[2] * R0];
    const side = [pole[0] + 0.0055, pole[1], pole[2]];
    const toHead = (p) => new THREE.Vector3(p[0] / s, p[1] / s, p[2] / s).applyMatrix4(hm);
    return { pole: toHead(pole), side: toHead(side) };
  });
  const v = new THREE.Vector3();
  const screen = (pHead) => { v.copy(pHead).applyMatrix4(head.matrixWorld).project(cam); return [(v.x * 0.5 + 0.5) * W * sx, (v.y * 0.5 + 0.5) * H * sy]; };
  const buf = new Uint8Array(4 * 64 * 64);
  const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const read = () => {
    E.render(0);
    head.updateMatrixWorld(true);
    return eyes.map((e) => {
      const [cx, cy] = screen(e.pole), [ex, ey] = screen(e.side);
      const rp = Math.max(2, Math.hypot(ex - cx, ey - cy));
      const rc = Math.max(1.5, rp * 0.55), n = Math.ceil(rc) * 2 + 1, x0 = Math.round(cx - (n - 1) / 2), y0 = Math.round(cy - (n - 1) / 2);
      gl.readPixels(x0, y0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let sum = 0, cnt = 0, mx = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        if (Math.hypot(i - (n - 1) / 2, j - (n - 1) / 2) > rc) continue;
        const k = (j * n + i) * 4, L = lum(buf[k], buf[k + 1], buf[k + 2]);
        sum += L; cnt++; if (L > mx) mx = L;
      }
      return { core: Math.round(sum / cnt), max: Math.round(mx), at: [Math.round(cx / sx), Math.round(H - cy / sy)], rPx: +(rp / sx).toFixed(1) };
    });
  };
  const q0 = head.quaternion.clone(), qt = new THREE.Quaternion(), eu = new THREE.Euler();
  const turn = (yaw, pitch) => { eu.set(pitch * D2R, yaw * D2R, 0, 'YXZ'); qt.setFromEuler(eu); head.quaternion.copy(q0).multiply(qt); };
  const out = { who: who || 'brea', steps: 0, milky: 0, grid: [] };
  const YAW = [], PITCH = [];
  // a lens may name its own grid (look.eyeGrid: { yaw: [from, to, step], pitch: [from, to, step] }, degrees)
  const G = frame.look?.eyeGrid || { yaw: [-9, 9, 1.5], pitch: [-6, 6, 1.5] };
  for (let a = G.yaw[0]; a <= G.yaw[1] + 1e-6; a += G.yaw[2]) YAW.push(+a.toFixed(3));
  for (let a = G.pitch[0]; a <= G.pitch[1] + 1e-6; a += G.pitch[2]) PITCH.push(+a.toFixed(3));
  let worst = null;
  try {
    out.rest = read();
    for (const p of PITCH) for (const y of YAW) {
      turn(y, p);
      const r = read();
      out.steps++;
      const m = Math.max(r[0].core, r[1].core);
      if (m > 110) out.milky++;
      out.grid.push([y, p, r[0].core, r[1].core]);
      if (!worst || m > worst.m) worst = { m, yaw: y, pitch: p, eyes: r };
    }
    out.worst = worst;
    // attribution at the worst step: each term off in turn
    if (worst) {
      turn(worst.yaw, worst.pitch);
      const U = (mesh.userData.baseMat || mesh.material)?.userData?.calSkinU;
      const tries = [['calLobeK', 0], ['calSkinK', 0], ['calWinK', 0], ['calSkyK', 0], ['calPreK', 0]];
      out.terms = {};
      if (U) for (const [k, val] of tries) {
        if (!U[k]) continue;
        const was = U[k].value; U[k].value = val;
        out.terms[`${k}=${val}`] = read().map((e) => e.core);
        U[k].value = was;
      }
      const L0 = E.look, bs0 = L0?.bloomScale;
      if (L0?.set) { L0.set({ bloomScale: 0 }); out.terms['bloom=0'] = read().map((e) => e.core); L0.set({ bloomScale: bs0 }); }
      // the sun's direct light off (the eye's own light then is the sky's)
      const sun = C.environment?.sun;
      if (sun) { const i0 = sun.intensity; sun.intensity = 0; out.terms['sun=0'] = read().map((e) => e.core); sun.intensity = i0; }
    }
  } catch (e) { out.error = String(e?.stack || e).slice(0, 400); }
  head.quaternion.copy(q0);
  E.render(0);
  return out;
}
