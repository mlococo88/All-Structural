/* apps/ps-bridge/engine/handcomp.js — HCMP: the handling compression checks (window.PSBHandComp). Classic script, no DOM.
   Created 2026-12-05 (pending/ps-bridge.md PHIW note of 2026-12-04; engineer 2026-12-05: "Check both"; blank shipping strength = the
   design f′c). An engine addition made app-side (CLAUDE.md §4), as engine/phiw.js: the moved engine (pbd-handling-deck.js handlingCalc,
   frozen) computes the four fibre stresses at the lifting and hauling supports (P = A_ps f_pi) and the release limit limC = c f′ci, but
   pbd-compute.js reports no compression check for handling. This adds one per stage:
     AASHTO LRFD 10th Ed. Table 5.9.2.3.1a-1   compression at release c f′ci (c = opt.relCfac, 0.65 when blank): the engine's H.limC
     AASHTO LRFD 10th Ed. Table 5.9.2.3.2a-1   "during shipping and handling": 0.60 φ_w f′c, φ_w of Art. 5.9.2.3.2a / 5.6.4.7 (R.phiw,
                                               engine/phiw.js; 1.0 when absent), f′c = the strength at shipping: base.handling.fcShip,
                                               blank = the design f′c (the girder taken to reach f′c before it ships)
     limit = min(c f′ci, 0.60 φ_w f′c,ship): the stricter governs; v = the largest compression of the four fibres (+ compression);
     r = v / limit (0 when no fibre is in compression).
   Checks "Lifting compression (handling)" and "Hauling compression (handling)", after "Hauling FS (crack, screening)"; R.handling.comp.
   HTEN (2026-12-05, engineer: "Yes add it", the limit "Same as lifting"): the hauling tension, as the engine's "Lifting stress": the
   largest tension of the four hauling fibres against H.limT = 0.24√f′ci (release, bonded reinforcement, Table 5.9.2.3.1b-1); check
   "Hauling tension (handling)" after the two compression checks; R.handling.haulT = { v, p, at, r, loc }.
   Handling off (R.handling null): R as before.
     apply(inp, R) -> R; shipOf(inp) -> { fc, entered }; NAMES. Tests: tests/engine/psbridge-handcomp.test.mjs. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const NAMES = { lift: 'Lifting compression (handling)', haul: 'Hauling compression (handling)', haulT: 'Hauling tension (handling)' };
  const FIB = [['fSupTop', 'top fibre at the support'], ['fSupBot', 'bottom fibre at the support'], ['fMidTop', 'top fibre at midspan'], ['fMidBot', 'bottom fibre at midspan']];
  function shipOf(inp) {
    const h = inp && inp.handling, e = h ? h.fcShip : null, v = e != null && e !== '' && isFinite(+e) && +e > 0 ? +e : null;
    return v ? { fc: v, entered: true } : { fc: +inp.mat.fc, entered: false };
  }
  function apply(inp, R) {
    if (!R || R.error || !R.handling || !Array.isArray(R.checks) || R.handling.comp) return R;
    const H = R.handling, sh = shipOf(inp), phiw = R.phiw && R.phiw.phi > 0 ? R.phiw.phi : 1;
    const limRel = H.limC, limShip = 0.60 * phiw * sh.fc, lim = Math.min(limRel, limShip), gov = limShip < limRel - 1e-12 ? 'ship' : 'rel';
    const stage = key => { const S = H[key]; const w = FIB.reduce((b, f) => (S[f[0]] > b.v ? { v: S[f[0]], p: f[0], at: f[1] } : b), { v: -Infinity });
      const v = Math.max(w.v, 0); return { v, p: w.p, at: w.at, r: v > 0 ? v / lim : 0, loc: /Sup/.test(w.p) ? S.a : R.L / 2 }; };
    const C = H.comp = { fcShip: sh.fc, entered: sh.entered, phiw, limRel, limShip, lim, gov, lift: stage('lift'), haul: stage('haul') };
    let k = R.checks.findIndex(c => c.n === 'Hauling FS (crack, screening)'); if (k < 0) k = R.checks.length - 1;
    const add = key => ({ n: NAMES[key], v: C[key].v, lim, r: C[key].r, loc: C[key].loc, u: 'ksi', pass: C[key].r <= 1.0001 });
    // HTEN: the hauling tension, as the engine's lifting tension check (pbd-compute.js "Lifting stress": r = −min(f) / limT, 0 without tension)
    const S = H.haul, wt = FIB.reduce((b, f) => (S[f[0]] < b.v ? { v: S[f[0]], p: f[0], at: f[1] } : b), { v: Infinity }), tv = Math.max(-wt.v, 0);
    const T = H.haulT = { v: tv, p: wt.p, at: wt.at, r: wt.v < 0 ? -wt.v / H.limT : 0, loc: /Sup/.test(wt.p) ? S.a : R.L / 2 };
    R.checks.splice(k + 1, 0, add('lift'), add('haul'), { n: NAMES.haulT, v: T.v, lim: H.limT, r: T.r, loc: T.loc, u: 'ksi', pass: T.r <= 1.0001 });
    return R;
  }
  /* note(R): the rule as applied (Handling tab, Report) */
  function note(R) {
    const C = R && R.handling && R.handling.comp; if (!C) return '';
    return `Handling compression: the largest compression of the four fibres against the stricter of the release limit c f′ci (AASHTO LRFD 10th Ed. Table 5.9.2.3.1a-1) and 0.60 φ_w f′c for shipping and handling (Table 5.9.2.3.2a-1), φ_w = ${C.phiw.toFixed(2)} (Art. 5.9.2.3.2a), f′c at shipping = ${C.fcShip.toFixed(2)} ksi (${C.entered ? 'entered' : 'blank: the design f′c, the girder taken to reach f′c before it ships'}). The stresses are the engine's, with P = A_ps f_pi (no losses).`;
  }
  W.PSBHandComp = { NAMES, shipOf, apply, note };
})();
