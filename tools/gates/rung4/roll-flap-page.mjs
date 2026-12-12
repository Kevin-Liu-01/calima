/**
 * M4 w24 (R-M4-96): THE ROLL'S BACK FLAP, LIVE. A `film.mjs --probe` page module (it runs after a frame's screenshot, the
 * world frozen) for the rung 4 roll frames (F49-rollfour*): the same reads as ./roll-flap.mjs, for each of the coat's
 * back panels (coatSwing.js) as the page froze it:
 *   up      the line from the panel's pivot (its hang joint at her hip) to its hem's tip, its rise in the world (sin of
 *           its angle over the horizon: hanging about -1, flat 0, straight up 1)
 *   rel     that line's angle off her hips' own down (deg)
 *   panelUp the panel above the hem alone (pivot to the hem's hinge), its rise; hemUp the hem's own line's rise
 *   P, Q    the panel's back and out angles (rad), pushP / pushQ the thigh's floors
 *   away    (R-M4-103) the tip's line in her hips' own frame, its level part along the panel's away line (half back, half
 *           out to its own side): > 0 points away from her body
 * and the roll's k the hook stopped on. THE GRADE (R-M4-103), as ./roll-flap.mjs reads it: each panel in HER HIPS' OWN
 * FRAME. Within 40 deg of her hips' own down it LIES, however her hips are turned in the world (upside down at the c
 * moment, k 0.28, the tip rises 0.6-0.8 in the world at 26-37 deg off her hips: lying). More than 40 deg off her hips'
 * down and pointing away from her body (away > 0), it STANDS. (The w24 fix round's world rule, tip up > 0.5, is kept
 * beside it as `stoodWorld`, not graded.)
 *
 * THE ROW (R-M4-96, graded per R-M4-103): 4 films per commit of F49-rollfoursideb, -quarterb and -backb (k 0.2, where the flap stood), with
 * a and c beside them; 0 of the films may stand a panel up. Read at 7bc1a923 (4fc6f798's code): 7 of 12 b films stood,
 * all the right panel (up 0.84-0.95, rel 60-73 deg, P 0.86-1.05); at e41aed31: 0 of 36 (b: right up 0.11-0.48, rel 28-38).
 *
 *   node tools/frames/film.mjs --port <p> --wear pan-4 --only F49-rollfoursideb,... --repeat 4 \
 *        --probe /tools/gates/rung4/roll-flap-page.mjs --no-review --label <l>
 */
export async function probe(frame) {
  if (!/^F49-rollfour/.test(frame?.id || '')) return { skipped: 'rung 4 roll frames only' };
  const C = window.__CTX__, P = C.player, coat = P.hero?.outfit?.coat;
  if (!coat?.joints?.length) return { error: 'no coat on her' };
  const V = P.model.position.constructor, Q = P.model.quaternion.constructor;
  const a = new V(), h = new V(), t = new V(), pl = new V(), dn = new V(), q = new Q(), qi = new Q(), tl = new V();
  const ang = (x, y) => Math.acos(Math.max(-1, Math.min(1, x.dot(y)))) * 180 / Math.PI;
  const r3 = (x) => Math.round(x * 1000) / 1000;
  P.model.updateMatrixWorld(true);
  const panels = coat.joints.map((J) => {
    const S = coat.backs?.find((x) => x.bone === J.bone), M = S?.hem;
    a.setFromMatrixPosition(J.bone.matrixWorld);
    J.pelvis.getWorldQuaternion(q); q.multiply(J.bindQ); dn.set(0, -1, 0).applyQuaternion(q); qi.copy(q).invert();
    // (her hips' own frame: x her left, y up, z ahead; the panel's away line half back, half out to the side its pivot is on)
    const ox = Math.sign(J.bindPos.clone().applyQuaternion(J.bindQ.clone().invert()).x) || J.side;
    J.bone.getWorldQuaternion(q); pl.set(0, -1, 0).applyQuaternion(q);
    let panelUp = pl.y;
    if (M) { h.setFromMatrixPosition(M.bone.matrixWorld); panelUp = h.clone().sub(a).normalize().y; t.copy(h).addScaledVector(M.d, M.len).sub(a).normalize(); } else t.copy(pl);
    tl.copy(t).applyQuaternion(qi);
    const relD = ang(t, dn), away = (tl.x * ox - tl.z) / Math.SQRT2;
    return { side: J.side > 0 ? 'left' : 'right', up: r3(t.y), rel: Math.round(relD), relD: Math.round(relD * 10) / 10, away: r3(away), stands: relD > 40 && away > 0, panelUp: r3(panelUp), hemUp: M ? r3(M.d.y) : null, fold: M ? r3(M.turn) : null,
      P: r3(J.P[0]), Q: r3(J.Q[0]), pushP: r3(J.pushP), pushQ: r3(J.pushQ), kitGap: J.kit ? r3(J.kit.gap) : null };
  });
  const st = window.__rollFilm;
  // (R-M4-103: stands = more than 40 deg off her hips' own down and pointing away from her body; the w24 fix round's
  //  world rule, tip up over 0.5 however far off her hips, kept beside it as `stoodWorld`, not graded)
  return { k: st?.k ?? null, steps: st?.steps ?? null, panels, stood: panels.some((x) => x.stands), stoodWorld: panels.some((x) => x.up > 0.5),
    mostOffHips: Math.max(...panels.map((x) => x.relD)), worstUp: Math.max(...panels.map((x) => x.up)) };
}
