/* apps/ps-bridge/engine/rigid.js — the exterior girder's rigid cross-section live-load distribution (AASHTO LRFD 10th Ed. Eq. C4.6.2.2.2d-1)
   from the ACTUAL girder positions (window.PSBRigid). Classic script, no DOM. Created 2026-11-13 (engineer decision PS-19, 2026-11-13: "the
   exterior rigid-section check uses the actual girder positions from the bays (Σx², X_ext from real positions); identical for equal bays").

   AN ENGINE ADDITION (CLAUDE.md §4; fixlog/ps-bridge.md PR PS-19), made app-side as engine/holddown.js: the moved engine (engine/pbd-*.js,
   verbatim, frozen) is NOT edited. Its distFactors (pbd-lldf-flexure.js) places N_b girders at an equal spacing S:
       X_ext = (N_b − 1) S / 2,  Σx² = Σ (−X_ext + i S)²,  R = m (N_L / N_b + X_ext Σe / Σx²),  e_j = X_ext + d_e − 5 − 12 j  (ft).
   With unequal bays this file gives the same expression on the real girder lines (x_i from the bays, x̄ their mean):
       X_ext = |x_ext − x̄|,  Σx² = Σ (x_i − x̄)²,  e_j = X_ext + d_e − 5 − 12 j,  R = m (N_L / N_b + X_ext Σe / Σx²)
   and the exterior factors that use R (g_M = max(e_M g_M2, g_lever, R), g_V = max(e_V g_V2, g_lever, R), × the skew factors, and the one-lane
   R for the fatigue DF) exactly as the engine's lines that follow it.
   How: engine/design.js adds inputs.rigidX = { x: [ft from G1, every girder], g } ONLY when the bays are unequal (equal bays: the inputs, and
   so every result, are byte-identical to before); run(inp) calls computeAll with the global distFactors wrapped for that one call (the
   engine's own distFactors first, then its exterior rigid terms recomputed here), restored after. PSBHoldDown.compute uses run().
   run(inp) -> computeAll result; adjust(df, inp) -> df; rigidOf(x, g, de, NL, Nb) -> { R, NL, R1, Xext, sumX2, xbar, trials }. */
(function () {
  'use strict';
  const MPF = [1.2, 1.0, 0.85, 0.65];
  const clampI = (v, a, b) => Math.min(Math.max(v, a), b);
  /* rigidOf(x, g, de, NLin): the rigid-section factor of girder g (1-based) on the girder lines x (ft), the engine's loop on real positions */
  function rigidOf(x, g, de, NLin) {
    const Nb = x.length, xbar = x.reduce((a, v) => a + v, 0) / Nb, Xext = Math.abs(x[g - 1] - xbar);
    const sumX2 = x.reduce((a, v) => a + (v - xbar) * (v - xbar), 0), NLmax = clampI(Math.round(+NLin || 1), 1, 4);
    let R = 0, RNL = 0, R1 = 0; const trials = [];
    for (let NL = 1; NL <= NLmax; NL++) {
      let sumE = 0; for (let j = 0; j < NL; j++) sumE += Xext + de - 5 - 12 * j;
      const rr = MPF[NL - 1] * (NL / Nb + Xext * sumE / sumX2); trials.push({ NL, sumE, r: rr });
      if (NL === 1) R1 = rr;
      if (rr > R) { R = rr; RNL = NL; }
    }
    return { R, NL: RNL, R1, Xext, sumX2, xbar, trials };
  }
  /* NL1 (2026-12-01, engineer: "use the ONE-lane term only"; §4): a bridge whose roadway gives one design lane (N_L = 1, AASHTO LRFD 10th
     Ed. Art. 3.6.1.1.1: INT(w/12), 20 to 24 ft two lanes) takes the one-lane distribution factors only: the two-or-more-lanes terms (g_M2,
     g_V2, e g_M2, e g_V2, the lever rule's 2+ term of LV-3, the rigid section with more lanes) cannot govern, since a second lane cannot be
     loaded (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1: the one-design-lane column; 4.6.2.2.2d-1, 4.6.2.2.3b-1: one lane, the lever rule; C4.6.2.2.2d
     rigid section with N_L = 1; m = 1.2, Table 3.6.1.1.2-1, as in each of them).
       interior:  g_M = g_M1, g_V = g_V1 (LV-3's values where it applies: N_b = 3 the lesser of the equation and the lever rule, S > 16 ft
                  the lever rule);   exterior:  g_M = g_V = max(g_lever,1, R_1) (the engine's one-lane lever rule and the rigid section of
                  one lane, on the real girder lines where PS-19 applies); × r_M / c_V as before. Type (k) I-girders and bulb tees here.
     NL1-FG (2026-12-03, engineer: "extend NL1 to box beams, slabs and NEXT"; §4): box beams / deck slabs (types f / g, engine/lldf-fg.js)
     and NEXT F per stem (NX-1, engine/lldf-next.js) take their own one-lane factors in those files (they replace this file's result after
     it); they use oneLaneOn and nl1Rec below. NEXT D and a NEXT F with no topping keep the engine's whole-beam factors (not changed).
     N_L: inputs.nl1 = { w, NL: 1, dL, dR } from engine/design.js (nl1Of: w = Σ bays + d_e,L + d_e,R, the clear roadway between the
     live-load traffic faces, as LV-3's lever rule takes it), added ONLY when it gives one lane; with RIDOT's two live-load cases (#1783,
     inputs.ridotSW) each case's own N_L (inputs.loads.NL from its roadway) decides. An entered N_L (the rigid-section input) alone does not. */
  const lanesOf = w => (w >= 20 - 1e-9 && w <= 24 + 1e-9 ? 2 : Math.max(1, Math.floor(w / 12)));
  /* roadOf(P, g, o, deOf) (LLSH-K, 2026-12-11): the clear roadway of a complete cross-section and its design lanes, Art. 3.6.1.1.1:
     { w, NL, dL, dR } (w = Σ bays + d_e,L + d_e,R); null without a complete cross-section */
  function roadOf(P, g, o, deOf) {
    const x = P && P.xs, nb = x && x.nb, B = (x && x.bays) || [];
    if (!(Number.isInteger(nb) && nb >= 2) || B.length !== nb - 1 || !B.every(v => isFinite(+v) && +v > 0)) return null;
    const de0 = +((o.loads || {}).de) || 0, a = deOf(P, 1), b = deOf(P, nb), dL = a != null ? a : de0, dR = b != null ? b : de0;
    const w = B.reduce((s, v) => s + (+v), 0) + dL + dR;
    return isFinite(w) && w > 0 ? { w, NL: lanesOf(w), dL, dR } : null;
  }
  function nl1Of(P, g, o, deOf) {
    const r = roadOf(P, g, o, deOf);
    return r && r.NL === 1 ? { w: r.w, NL: 1, dL: r.dL, dR: r.dR } : null;
  }
  // with RIDOT's two cases (#1783: inputs.nl1.rsw, set by engine/design.js) each case's own loads.NL decides (case 1, case 2's call in
  // engine/ridotsw.js cases(), the rating run); else inputs.nl1 (the roadway) itself
  const oneLaneOn = inp => !!inp && (inp.nl1 && inp.nl1.rsw ? Math.round(+(inp.loads || {}).NL) === 1 : inp.ridotSW && !inp.ridotSW.na ? Math.round(+(inp.loads || {}).NL) === 1 : !!inp.nl1);
  /* nl1Rec(inp, df): the df.nl1 record: { w (the roadway, ft; null for RIDOT's cases), NL: 1, ridot, pre: df's values before (the rule of
     two or more lanes) } (NL1-FG: also used by engine/lldf-fg.js and engine/lldf-next.js) */
  const nl1Rec = (inp, df) => ({ w: inp.nl1 && !inp.nl1.rsw ? inp.nl1.w : null, NL: 1, ridot: !!((inp.nl1 && inp.nl1.rsw) || (inp.ridotSW && !inp.ridotSW.na)), pre: { dfmRaw: df.dfmRaw, dfvRaw: df.dfvRaw, dfm: df.dfm, dfv: df.dfv } });
  /* oneLane(df, inp): df with the one-lane factors when N_L = 1 (type k only); df.nl1 = { w, pre: the values before } */
  function oneLane(df, inp) {
    if (!df || df.isNext || df.fg || df.pci || df.nl1 || !oneLaneOn(inp)) return df;   // df.pci: PCINE-SDB-2 (PCI DB 06, engine/pcine.js)
    const ext = !!df.ext;
    const dfmRaw = ext ? Math.max(df.lever, df.rigid1) : df.m1, dfvRaw = ext ? Math.max(df.lever, df.rigid1) : df.v1;
    return Object.assign({}, df, { dfmRaw, dfvRaw, dfm: dfmRaw * df.skM, dfv: dfvRaw * df.skV, nl1: nl1Rec(inp, df) });
  }
  /* adjust(df, inp): rigidX(df, inp), then the one-lane rule (NL1) */
  function adjust(df, inp) { return oneLane(rigidX(df, inp), inp); }
  /* rigidX(df, inp): the engine's distFactors result with the rigid-section terms on the real girder lines (exterior I-girder only) */
  // LLSH-K (2026-12-11): a df with df.sh (engine/lldf-shared.js) already has the rigid section of shared/lldf.js on the real girder lines
  function rigidX(df, inp) {
    const q = inp && inp.rigidX; if (!df || df.sh || !df.ext || df.isNext || df.fg || df.pci || !q || !Array.isArray(q.x)) return df;   // df.fg (PS-35): types (f) / (g) have no rigid-section check
    const r = rigidOf(q.x, q.g, +inp.loads.de || 0, inp.loads.NL);
    // LV-3 (engine/lldf-lever.js): with N_b = 3 or S > 16 ft the two-or-more-lanes term is df.lv.tM / tV (the lever rule rules); else e g
    const tM = df.lv ? df.lv.tM : df.eM * df.m2, tV = df.lv ? df.lv.tV : df.eV * df.v2;
    const dfmRaw = Math.max(tM, df.lever, r.R), dfvRaw = Math.max(tV, df.lever, r.R);
    return Object.assign({}, df, { rigid: r.R, rigidNL: r.NL, rigid1: r.R1, dfmRaw, dfvRaw, dfm: dfmRaw * df.skM, dfv: dfvRaw * df.skV,
      rigidX: { Xext: r.Xext, sumX2: r.sumX2, xbar: r.xbar, x: q.x.slice(), g: q.g, trials: r.trials, engine: { rigid: df.rigid, rigidNL: df.rigidNL, dfm: df.dfm, dfv: df.dfv } } });
  }
  /* run(inp): computeAll(inp), with the rigid section on the real girder lines when inp.rigidX is given */
  function run(inp) {
    const W = typeof window !== 'undefined' ? window : globalThis;
    if (!inp || (!inp.rigidX && !inp.nl1 && !oneLaneOn(inp))) return computeAll(inp);   // NL1: also with a one-lane roadway or a RIDOT case of one lane (each call decides)
    const orig = W.distFactors;
    W.distFactors = function (i, g, cp) { return adjust(orig(i, g, cp), i); };
    try { return computeAll(inp); } finally { W.distFactors = orig; }
  }
  window.PSBRigid = { rigidOf, adjust, run, nl1Of, roadOf, lanesOf, oneLane, oneLaneOn, nl1Rec };
})();
