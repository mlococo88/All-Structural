/* apps/ps-bridge/engine/holddown.js — the optional hold-down force check for AASHTO and RIDOT projects (window.PSBHoldDown).
   Classic script, no DOM. Created 2026-11-13 (PR 2d-3, docs/ps-bridge-plan.md §4 and §6 PS-10, engineer 2026-11-12: "hold-down limit for
   AASHTO / RIDOT projects: an optional box, default on, limit 75 % of the beam weight, editable").
   AN ENGINE ADDITION (CLAUDE.md §4; fixlog/ps-bridge.md, PR 2d-3): the moved engine (engine/pbd-*.js, verbatim, frozen) checks the hold-down
   force only where an owner rule sets it (MassDOT 3.7.2.2, CTDOT V2 5.9.1.6: R.own.hd and the check "Hold-down force (MassDOT 3.7.2.2)" /
   "(CTDOT 5.9.1.6)"). AASHTO LRFD sets no limit on the hold-down force; the 75 % comes from those two owner manuals. This file adds the same
   check, with the same expressions as the engine's owner check (pbd-compute.js computeAll, "Hold-down force of all draped strands"), after
   computeAll, for an owner without that rule (AASHTO, RIDOT), when the project's box is on:
     α = atan(tan α) (ss.slope: (y_end − y_mid) / (12 frac L)),  F_str = f_pbt A_b sin α (at jacking, before transfer),  F_hd = 2 n_h F_str,
     L_g = L + 2 e_end / 12,  W = w_sw L_g,  limit = f W  (f = base.opt.hdFrac, default 0.75),  ratio F_hd / limit (PASS ≤ 1.0001, as checksF).
   The moved files are not changed, so the verbatim and parity tests (harness A) still hold; computeAll's own result is unchanged except that
   this adds R.ps10 and one check at the end of R.checks.
   Inputs (psb2 project, base.opt; optional within schema version 1, filled by engine/model.js baseInputs for new and existing projects):
     hdCheck (true / false, default true), hdFrac (the limit as a fraction of the beam weight, default 0.75).
   apply(inp, R) -> R (with R.ps10 = { nh, slope, alpha, Ab, Fstr, Ftot, Lg, wsw, W, frac, lim, owner } when checked, or { off: true, owner }
   when the box is off; nothing when the owner has its own rule, when there are no draped strands or when R has an error);
   compute(inp) = apply(inp, computeAll(inp)): what the page, its tests and harness B use. */
(function () {
  'use strict';
  const NAME = 'Hold-down force (PS-10)', FRAC = 0.75;
  const fracOf = o => { const f = o && o.hdFrac; return typeof f === 'number' && isFinite(f) && f > 0 ? f : FRAC; };
  function apply(inp, R) {
    if (!R || R.error || !R.ss || !(R.ss.nh > 0)) return R;
    if (R.own && R.own.hd) return R;   // the owner's rule (MassDOT, CTDOT) is checked by the engine itself
    const P_ = window.PBD, owner = P_ && P_.ownerOf ? P_.ownerOf(inp) : (inp.owner || 'AASHTO');
    if (P_ && P_.ownRule && P_.ownRule(owner, 'hd.max')) return R;
    const o = inp.opt || {};
    if (o.hdCheck === false) { R.ps10 = { off: true, owner }; return R; }
    const ss = R.ss, L = R.L, frac = fracOf(o);
    const alpha = Math.atan(ss.slope), Fstr = R.fpbt * ss.st.Ab * Math.sin(alpha), Ftot = 2 * ss.nh * Fstr;
    const Lg = L + 2 * (+o.endOh || 0) / 12, W = R.g.wsw * Lg, lim = frac * W, r = lim > 0 ? Ftot / lim : Infinity;
    R.ps10 = { nh: ss.nh, slope: ss.slope, alpha, Ab: ss.st.Ab, Fstr, Ftot, Lg, wsw: R.g.wsw, W, frac, lim, owner };
    R.checks.push({ n: NAME, v: Ftot, lim, r, loc: ss.hp.frac * L, u: 'kip', pass: r <= 1.0001 });
    return R;
  }
  const engineR = inp => (window.PSBRigid ? window.PSBRigid.run(inp) : computeAll(inp));
  // LLSH-PIER (2026-12-11, §4; engine/lldf-pier.js): the negative moment near an interior support of a continuous unit with DF_M at
  // L = ½(L_1 + L_2) (Table C4.6.2.2.1-1); innermost, so the factors come from the whole distribution chain of this call
  const engine0 = inp => (window.PSBLldfPier ? window.PSBLldfPier.run(inp, engineR) : engineR(inp));   // PS-19: the rigid section on the real girder lines (engine/rigid.js)
  // LL-O (2026-11-23): the two optional distribution options of the bridge (inputs.lldf: exterior not less than interior; the shear skew
  // correction on the exterior girders only; engine/lldf-opt.js, which also applies PS-19 itself); no inputs.lldf (both off): engine0 itself
  const engine = inp => (window.PSBLldfOpt && inp && inp.lldf ? window.PSBLldfOpt.run(inp, engine0) : engine0(inp));
  // PS-35 (2026-11-14): a box beam or voided slab gets the type (f) / (g) distribution factors (engine/lldf-fg.js); every other shape the engine's
  const engineFG = inp => (window.PSBLldfFG ? window.PSBLldfFG.run(inp, engine) : engine(inp));
  // NX-1 (2026-11-25, engineer-approved §4 change): a NEXT F with a cast-in-place deck gets the per-stem type (k) factors (engine/lldf-next.js);
  // every other shape the factors as before
  const core = inp => (window.PSBLldfNext ? window.PSBLldfNext.run(inp, engineFG) : engineFG(inp));
  // SH-SP (2026-11-25, §4): the engine with the stirrup spacing check and β of Eq. 5.7.3.4.2-2 where A_v < A_v,min (engine/shear-sp.js)
  // EZX (2026-11-25, engineer "Merge, then exact"; §4): the concrete tensile force of 5.9.2.3.1b (release, top and bottom) and near an
  // interior support (5.12.3.3.5) summed exactly by parts instead of the engine's 240 strips (engine/reltension.js): R.relSteel, R.cont.svc
  // and their two checks; the engine's strip values kept in R.relT.strip. Applied to each engine result here, before the stages that run
  // the chain more than once (UT-N, PL-A: their present / absent states then compare the same values)
  const relT = (inp, R) => (window.PSBRelTension ? window.PSBRelTension.apply(inp, R) : R);
  const coreSP = inp => (window.PSBShearSp ? window.PSBShearSp.run(inp, core) : core(inp));   // SH-SP outside NX-1: ShearSp swaps the global computeAll, PSBLldfNext the global distFactors / compositeProps, so they nest
  // LV-3 (2026-12-01, §4): type (k) with N_b = 3 or S > 16 ft gets the lever rule (engine/lldf-lever.js). Its run() swaps the global
  // distFactors and is called FIRST, so the lever wrapper sits innermost, directly on the engine's distFactors (below the NEXT, type (f) / (g),
  // rigid-section and LL-O wrappers; it changes no NEXT, box or slab factor; SH-SP swaps computeAll, independent of it); no inputs.lever: coreSP
  // DE-1 (2026-12-01, §4): the same wrapper also limits an exterior type (k) d_e below −1.0 ft to −1.0 ft in e_M, e_V (Art. 4.6.2.2.2d)
  const engineLV = inp => (window.PSBLldfLever && inp && (inp.lever || (window.PSBLldfLever.wantsRun ? window.PSBLldfLever.wantsRun(inp) : window.PSBLldfLever.needDE(inp))) ? window.PSBLldfLever.run(inp, coreSP) : coreSP(inp));
  // SCF (2026-12-04, §4): base.opt.flexStrain true: the engine runs with the strain-compatibility flexure() (engine/strcomp.js run swaps the
  // global flexure, outermost on the engine run, so every flexure() call of each wrapper's run gets it); absent / false: engineLV itself
  const engineSC = inp => (window.PSBStrComp && window.PSBStrComp.on(inp) ? window.PSBStrComp.run(inp, engineLV) : engineLV(inp));
  // LLSH-FAT (2026-12-11, §4): the fatigue factor × r_M (engine/fatskew.js), directly on the engine result; no skew reduction: R itself
  const fatSk = (inp, R) => (window.PSBFatSkew ? window.PSBFatSkew.apply(inp, R) : R);
  // HOLF (2026-12-22, §4): a stress block that reaches into a void (engine/hollowflex.js, which wraps the engine's flexure()): the midspan
  // section's void values for the worked steps (R.fMid.hol); a section without voids, or a block above them: R itself
  const holF = (inp, R) => (window.PSBHollowFlex ? window.PSBHollowFlex.after(inp, R) : R);
  const compute0 = inp => apply(inp, relT(inp, fatSk(inp, holF(inp, engineSC(inp)))));
  // PS-34 (2026-11-14): the pier compression block checked against the family's thickness (engine/pierblock.js; a warning only)
  const compute1 = inp => { const R = compute0(inp); return window.PSBPierBlock ? window.PSBPierBlock.apply(inp, R) : R; };
  // E1-D4 / E1-D5 (engineer decisions 2026-11-21): the engine's load rating with φ_s = 1.0 for shear and the positive-moment dead-load
  // factors part by part (engine/rating-along.js apply)
  const compute2 = inp => { const R = compute1(inp); return window.PSBRatingAlong && window.PSBRatingAlong.apply ? window.PSBRatingAlong.apply(inp, R) : R; };
  // PL-A (2026-11-23): a girder with a pedestrian live load (inputs.pl, AASHTO LRFD 10th Ed. 3.6.1.6) runs the same chain with the engine's
  // live load + PL (engine/pl.js); every other girder: compute2 itself
  // UT-N (2026-11-23): a girder with a utility on the noncomposite section or a future utility allowance (inputs.ut; engine/ut.js): the same
  // chain with UT at the DW load factors and the allowance present or absent, whichever governs; every other girder: compute2 itself
  // PLM (2026-12-01): the UT copy is made first and engine/pl.js edits it (its short anchors stay inside engine/ut.js's wrappers; before,
  // PL ran outside UT). The two sets of edits are disjoint, so the order gives the same arithmetic.
  const compute2p = inp => (window.PSBPL && inp && (inp.pl || inp.swEnv || (inp.lldf && inp.lldf.skewVx === 'taper')) ? window.PSBPL.run(inp, compute2) : compute2(inp));   // RSW: also the two-case run (inputs.swEnv); SHLL taper (engine/lldf-opt.js (c)): the shear skew correction along the girder
  const compute3 = inp => (window.PSBUT && inp && inp.ut ? window.PSBUT.run(inp, compute2p) : compute2p(inp));
  // AP-B (2026-11-23): the ranges of applicability of the distribution factor equations (engine/applicability.js): R.ap, and a failing check
  // and a warning only when a computed factor is outside its range (a girder inside every range: the result as before)
  // RSW (2026-12-01, §4): RIDOT BDM 3.4.1.1.1 with a mountable sidewalk (inputs.ridotSW, engine/design.js): the two live-load cases around the
  // PL / UT chain (engine/ridotsw.js run: the envelope run, case 1 for the rating); no inputs.ridotSW (every other girder): compute3 itself
  const compute3s = inp => (window.PSBRidotSW && inp && inp.ridotSW ? window.PSBRidotSW.run(inp, compute3) : compute3(inp));
  const compute4 = inp => { const R = compute3s(inp); return window.PSBApplic ? window.PSBApplic.apply(inp, R) : R; };
  // IMP-N (2026-11-23, engineer's decision; a note only, no value changes): imported demands are used as given and are assumed to include the
  // pedestrian load and a composite utility entered on the Cross-section tab (engine/demands.js assumed(): R.imp and one design warning)
  // NOMCT (2026-11-25): the moved engine's MIDAS wording reworded where it leaves the engine (engine/demands.js neutral; text only, no value)
  const compute5 = inp => { const R = compute4(inp), D = window.PSBDemands; return D && D.assumed ? D.assumed(inp, D.neutral ? D.neutral(R) : R) : R; };
  // DD (2026-11-24, engineer request "Please fix the deck distribution steel"; §4): the deck's distribution reinforcement on the effective span
  // length of AASHTO LRFD 10th Ed. Art. 9.7.2.3 (engine/deckdist.js, with shared/deck.js distEff); a girder without the deck design: R as before
  const compute6 = inp => { const R = compute5(inp); return window.PSBDeckDist && R && R.deck ? window.PSBDeckDist.apply(inp, R) : R; };
  // HP (2026-11-25, engineer decision: t_h is the minimum haunch, at midspan; §4): the haunch along the girder t_h + Δ_deck (1 − ψ) instead of
  // the engine's t_h + Δ_deck ψ (engine/haunch.js; R.haunch only, no check, load or ratio) and the RIDOT 9.4.6 warning over 4 in
  const compute7 = inp => { const R = compute6(inp); return window.PSBHaunch ? window.PSBHaunch.apply(inp, R) : R; };
  // HDC (2026-11-25, engineer decision; §4): DC1 carries the average haunch t_h + Δ_deck/3 (engine/haunch.js run: the whole chain in two
  // passes, the haunch weight lowering Δ_deck); a section without a haunch (box, deck slab): the chain's result as before
  const compute8 = inp => (window.PSBHaunch && window.PSBHaunch.run ? window.PSBHaunch.run(inp, compute7) : compute7(inp));
  // INCL-1 (2026-12-01, engineer "use your judgement"; §4): the Analysis table's Strength I minimum branch (M_u −, V_u −) with γ_p min
  // (0.90 DC, 0.65 DW) where the permanent load reduces the effect, Table 3.4.1-2 (engine/strmin.js); no check reads those two columns
  const compute9 = inp => { const R = compute8(inp); return window.PSBStrMin ? window.PSBStrMin.apply(inp, R) : R; };
  // PCR (2026-12-03, engineer: deck crack control at the pier, next to build; §4): crack control of the deck bars over an interior support,
  // AASHTO LRFD 10th Ed. 5.6.7 at Service I (engine/piercrack.js: R.pcr, and two checks only when a bar spacing is entered); without
  // continuity: the result as before
  const compute10 = inp => { const R = compute9(inp); return window.PSBPierCrack ? window.PSBPierCrack.apply(inp, R) : R; };
  // PHIW (2026-12-04, engineer "add the phi_w check too"; §4): the 0.60 φ_w f′c Service I compression limit of a box beam's walls (AASHTO
  // LRFD 10th Ed. Table 5.9.2.3.2a-1, Art. 5.6.4.7; engine/phiw.js); φ_w = 1.0 (every other section, every standard box): the result as before
  const compute11 = inp => { const R = compute10(inp); return window.PSBPhiW ? window.PSBPhiW.apply(inp, R) : R; };
  // LLDEF (2026-12-04, engineer "switch LL deflection to the AASHTO deflection factor"; §4): the live-load deflection with g_Δ = m N_L / N_b
  // and the 3.6.1.3.2 load (truck with IM, or 25 % of it + lane), AASHTO LRFD 10th Ed. Art. 2.5.2.6.2 (engine/lldef.js), in place of the
  // engine's M_LL DF_M equivalent uniform load
  // HCMP (2026-12-05): the handling compression checks, after φ_w (engine/handcomp.js)
  const compute12 = inp => { const R = compute11(inp); return window.PSBHandComp ? window.PSBHandComp.apply(inp, R) : R; };
  const compute13 = inp => { const R = compute12(inp); return window.PSBLLDef ? window.PSBLLDef.apply(inp, R) : R; };
  // CFAT (2026-12-10, engineer: fatigue on the continuous span, and the deck bars over the pier; §4): Fatigue I from the continuous unit's
  // fatigue-truck envelope and the 5.5.3.2 check of the deck bars over the pier (engine/contfat.js); simple spans: the result as before
  const compute14 = inp => { const R = compute13(inp); return window.PSBContFat ? window.PSBContFat.apply(inp, R) : R; };
  // MDTAB (2026-12-10, engineer: "add the owner tables"): the MassDOT Part II deck table (Dwg 7.2.2) as the owner's minimum for NEBT and
  // spread box beams: the deck thickness, the transverse bars and the longitudinal bars over the pier against the table (engine/mddeck.js)
  const compute = inp => { const R = compute14(inp); return window.PSBMdDeck ? window.PSBMdDeck.apply(inp, R) : R; };
  window.PSBHoldDown = { NAME, FRAC, apply, compute, fracOf };
})();
