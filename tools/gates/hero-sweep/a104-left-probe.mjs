/**
 * M4 w21 (R-M4-79) — A104 in the Veil (pan-4) on fresh pages, with a probe on the left arm's last passes. Not a gate: the
 * grade is A104's own (rung4/kept.mjs's A104@pan-4, untouched). On every frame where the left palm is on the haft
 * (<= 0.05 m) and the left forearm reads under 0.13 m from her spine axis, it records what each left-hand pass of
 * `postFix` did to that gap (the belly clear, early and late, with its tries taken back; the palm's last seat), the
 * stance, beat, phase, k and the left hand's weight, so the pass that leaves the forearm near her belly is named.
 * An --extra-rows file of session.mjs, one copy a fresh page:
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/hero-sweep/a104-left-probe.mjs \
 *        --fresh extra [--extra-only A104-left-probe@pan-4#1,...]
 *
 * COPIES=<n> (env, default 15) sets how many copies.
 */
import { GATES as RUNG } from '../rung4/kept.mjs';

const src = RUNG.find((g) => g.id === 'A104-melee-self-clear@pan-4');
const HOOK = `(() => {
  const an = window.__CTX__.player.animator, L = an?.melee, M = window.__CTX__.combat.melee;
  if (!L || L.__lprobe) return;
  L.__lprobe = true; window.__a104L = []; window.__a104Lmin = null;
  let st = null;
  const f = () => +L._leftForeGap().toFixed(4);
  const B = L._swingBellyClear.bind(L), P = L._leftPalmFinal.bind(L), RS = L._reseatLeft.bind(L), HF = L._leftHullFinal.bind(L), HS = L._leftHeadSlide.bind(L), F = L.postFix.bind(L);
  L._swingBellyClear = (a, late) => { if (!st) return B(a, late); const f0 = f(); B(a, late); st.passes.push([late ? 'bellyLate' : 'belly', f0, f(), L._dbg.swingBellyClear ?? null, L._dbg.swingBellyBack ?? 0]); };
  L._leftPalmFinal = () => { if (!st) return P(); const f0 = f(); P(); st.passes.push(['palmFinal', f0, f(), L._dbg.lpFinal ?? null, L._dbg.lpRightIn ?? null]); };
  L._reseatLeft = () => { if (!st) return RS(); const f0 = f(); RS(); st.passes.push(['reseat', f0, f(), L._dbg.lhReseat ?? null]); };
  L._leftHullFinal = (a) => { if (!st) return HF(a); const f0 = f(); HF(a); st.passes.push(['hull', f0, f(), L._dbg.armHullFinalL ?? null]); };
  L._leftHeadSlide = (a, b) => { if (!st) return HS(a, b); const f0 = f(); HS(a, b); st.passes.push(['headSlide', f0, f()]); };
  L.postFix = () => {
    const D = L._dbg;
    st = { f: window.__CTX__.renderer?.info?.render?.frame ?? 0, stance: D.stance, beat: D.beat ?? null, phase: D.phase,
      k: M && M._phaseEnd > 1e-4 ? +(M._t / M._phaseEnd).toFixed(3) : null, on: +(L._lhOnW ?? 0).toFixed(3), w: +(L.w ?? 0).toFixed(2), passes: [] };
    F();
    const d = an.debugMelee?.();
    const lp = d?.leftPalmToHaft, fl = D.forearmToSpineL;
    if (typeof lp === 'number' && lp <= 0.05 && typeof fl === 'number' && (L.w ?? 0) > 0.3) {
      if (!window.__a104Lmin || fl < window.__a104Lmin.fl) window.__a104Lmin = { ...st, fl: +fl.toFixed(4), lp };
      if (fl < 0.13 && window.__a104L.length < 80) window.__a104L.push({ ...st, fl: +fl.toFixed(4), lp });
    }
    st = null;
  };
})()`;
const N = Number(process.env.COPIES || 15);
export const GATES = src ? Array.from({ length: N }, (_, i) => ({ ...src, id: `A104-left-probe@pan-4#${i + 1}`, timeout: 150000,
  assert: `(async () => { ${HOOK}; const r = await ${src.assert}; return { pass: r?.pass ?? null, detail: { d: r?.detail ?? null, lmin: window.__a104Lmin || null, probe: window.__a104L || null } }; })()` })) : [];
