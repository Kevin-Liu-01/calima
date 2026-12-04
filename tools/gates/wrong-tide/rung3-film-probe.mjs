/**
 * M3 area G1 (wave 6): the `film.mjs --probe` module for rung 3's frames. F47: the outline at 20 m against rungs 1 and 2
 * (rung3-probe-page.mjs, unchanged). F47-run: her two fists in her own frame at the frozen step (the owner's bar: running
 * arms fore and aft beside the body), read off the bones: how far each fist is out from her midline (toward its own side)
 * and ahead of her pelvis, beside her hips' half width, and which fist is the one nearer the lens.
 *
 *   node tools/frames/film.mjs --port <p> --only F47,F47-run --probe /tools/gates/wrong-tide/rung3-film-probe.mjs
 */
export async function probe(frame) {
  if (frame?.id === 'F47') return (await import('./rung3-probe-page.mjs')).probe(frame);
  if (frame?.id !== 'F47-run') return { skipped: 'F47 and F47-run only' };
  const C = window.__CTX__, P = C.player, T = P.model.position.constructor;
  const bone = (n) => { let r = null; P.model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
  const at = (n) => { const b = bone(n); b.updateWorldMatrix(true, false); return new T().setFromMatrixPosition(b.matrixWorld); };
  const h = P.heading, fw = new T(Math.sin(h), 0, Math.cos(h)), left = new T(fw.z, 0, -fw.x);
  const pel = at('pelvis'), hipHalf = Math.abs(at('thigh_l').sub(at('thigh_r')).dot(left)) / 2;
  const cam = C.camera.position.clone().sub(pel), camSide = cam.dot(left) > 0 ? 'l' : 'r';
  const r3 = (v) => +v.toFixed(3), out = { armorId: P.hero?.loadout?.armorId ?? null, hipHalf: r3(hipHalf), nearLens: camSide };
  for (const s of ['l', 'r']) {
    const f = at(`hand_${s}`).add(at(`middle_01_${s}`)).multiplyScalar(0.5).sub(pel), e = at(`lowerarm_${s}`).sub(pel);
    const side = s === 'l' ? 1 : -1;
    out[s] = { outFromMidline: r3(f.dot(left) * side), aheadOfPelvis: r3(f.dot(fw)), overPelvis: r3(f.y), elbowAhead: r3(e.dot(fw)), elbowOut: r3(e.dot(left) * side) };
  }
  // in front of her belly: a fist within her hips' half width of the midline and ahead of her
  out.fistAcrossBelly = ['l', 'r'].filter((s) => out[s].outFromMidline < hipHalf && out[s].aheadOfPelvis > 0.05);
  return out;
}
