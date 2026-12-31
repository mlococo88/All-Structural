/* apps/pile-designer/ui/buckling.js — the buckling module. */
/* ================= BUCKLING — three methods, tabbed =================
   One component, used by BOTH the micropile and the H-pile. The three
   methods differ ONLY in how the fixity depth Lf (or, for the ramp, Pcr)
   is obtained; every tab then runs the IDENTICAL four-step closer:
     1. effective length   Lf -> L = Lu + Lf -> KL = K*L
     2. slenderness        KL/r  (vs the 120 limit)
     3. critical load      Pe (Euler) or Pcr (ramp)
     4. factored axial     Pn via the AASHTO column curve -> φ_c P_n >= STL
   The SELECTED tab governs the module status, dashboard, and report.
==================================================================== */
function BucklingTabs({ b, I, set, pcr, computePcr, setRailTab }) {
  if (!b) return null;
  const TABS = [
    { k: "davisson", label: "1 · Davisson", sub: "closed form" },
    { k: "deflmatch", label: "2 · Deflection-matched", sub: "site-specific" },
    { k: "pcrit", label: "3 · Nonlinear P-crit", sub: "rigorous" }
  ];
  const tab = b.bklTab;
  const m = b.methods[tab];
  const Lbl = ({ children }) => /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech uppercase tracking-wider text-[var(--blueprint2)] mt-2.5 mb-1" }, children);
  const P = (...k) => /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-relaxed mb-1" }, ...k);

  // ---- the shared four-step closer, rendered identically on every tab ----
  const closer = (mm) => {
    if (!mm) return null;
    const isRamp = tab === "pcrit" && !mm.weakGov;   // PDA-D1: a governing weak-axis check is a Davisson column
    return /*#__PURE__*/React.createElement("div", { className: "mt-3 pt-2", style: { borderTop: "2px solid #14304a" } },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech uppercase tracking-wider mb-1.5", style: { color: "#14304a" } },
        "Column check \u2014 identical on all three tabs"),
      /*#__PURE__*/React.createElement(Calc, {
        label: "1 · Effective length",
        eq: isRamp
          ? `KL_{eq}=\\pi\\sqrt{EI/P_{cr}}=${fmt(mm.KLeq_ft, 1)}\\ \\text{ft}\\quad(K=1.0)`
          : `L=L_u+L_f=${fmt(b.Lu_free, 1)}+${fmt(mm.Lf, 1)}=${fmt(mm.Le, 1)}\\ \\text{ft}\\;\\Rightarrow\\; KL=${fmt(b.Kb, 2)}(${fmt(mm.Le, 1)})=${fmt(mm.KL, 1)}\\ \\text{ft}`,
        note: isRamp
          ? "Back-computed from Pcr: the soil bracing and boundary conditions are already embedded in the ramp, so K = 1.0 by construction."
          : (b.LuFloored ? `L_u is taken as the physical stickup (${fmt(b.stickPos, 1)} ft)${b.scourBkl > 0 ? ` + design scour (${fmt(b.scourBkl, 1)} ft, 10.7.3.6)` : ""} \u2014 the length above grade has no soil bracing.` : "L_u = physically unsupported span (stickup + scour + soft/void)."),
        cite: isRamp ? null : "AASHTO Table C4.6.2.5-1"
      }),
      /*#__PURE__*/React.createElement(Calc, {
        label: "2 · Slenderness",
        eq: `KL/r=${fmt(mm.slender, 1)}`,
        result: mm.slender_ok ? `\\le 120\\ \\text{OK}` : `>120\\ \\text{NG}`,
        note: mm.slender_ok ? null : "Exceeds the AASHTO 6.9.3 limit of 120 \u2014 revise the section or reduce the unbraced length.",
        cite: "AASHTO 6.9.3"
      }),
      /*#__PURE__*/React.createElement(Calc, {
        label: "3 · Critical buckling load",
        eq: isRamp
          ? `P_e=P_{cr}=${fmt(mm.Pe, 0)}\\ \\text{kip}`
          : `P_e=\\dfrac{\\pi^2 E A}{(KL/r)^2}=\\dfrac{\\pi^2(${fmt((I.E || 29000) / 1e3, 0)}\\text{k})(${fmt(b.Acas, 2)})}{(${fmt(mm.slender, 1)})^2}=${fmt(mm.Pe, 0)}\\ \\text{kip}`,
        note: isRamp ? "Taken directly from the nonlinear ramp \u2014 not an Euler formula." : null,
        cite: isRamp ? "nonlinear p-y ramp" : "Eq. 6.9.4.1.2-1"
      }),
      /*#__PURE__*/React.createElement(Calc, {
        label: "4 · Nominal compressive resistance",
        eq: mm.inelastic
          ? `\\tfrac{P_o}{P_e}=\\tfrac{${fmt(b.Po, 0)}}{${fmt(mm.Pe, 0)}}=${fmt(mm.ratio, 2)}\\le 2.25\\;\\Rightarrow\\; P_n=\\left[0.658^{P_o/P_e}\\right]P_o=${fmt(mm.Pn, 0)}\\ \\text{kip}`
          : `\\tfrac{P_o}{P_e}=${fmt(mm.ratio, 2)}>2.25\\;\\Rightarrow\\; P_n=0.877P_e=${fmt(mm.Pn, 0)}\\ \\text{kip}`,
        cite: mm.inelastic ? "Eq. 6.9.4.1.1-1 (inelastic)" : "Eq. 6.9.4.1.1-2 (elastic)"
      }),
      mm.uni && /*#__PURE__*/React.createElement(Calc, {   // HPAE: slender H-pile elements at F_cr
        label: "4a · Slender elements",
        eq: `F_{cr}=\\dfrac{P_{cr}}{A_g}=\\dfrac{${fmt(mm.uni.Pcr, 1)}}{${fmt(mm.uni.Ag, 2)}}=${fmt(mm.uni.Fcr, 2)}\\ \\text{ksi},\\quad P_n=F_{cr}A_{eff}=${fmt(mm.uni.Fcr, 2)}(${fmt(mm.uni.Aeff, 3)})=${fmt(mm.Pn, 0)}\\ \\text{kip}`,
        cite: "Eqs. 6.9.4.2.2a-1, -2"
      }),
      /*#__PURE__*/React.createElement(RptCheck, {
        pass: mm.pass,
        eq: `\\phi_c P_n=${fmt(b.phi_c, 2)}(${fmt(mm.Pn, 0)})=${fmt(mm.phiPn, 0)}\\ \\text{kip}\\;${mm.pass ? '\\geq' : '<'}\\;STL=${fmt(b.STL, 0)}\\ \\text{kip}`
      }),
      // PDA-D1 (2026-10-20): H-pile, both axes unbraced over L_u
      b.Iw != null && /*#__PURE__*/React.createElement(Calc, {
        label: "H-pile \u00b7 weak axis",
        eq: mm.weakGov
          ? `\\text{selected method (bending axis): }\\phi_cP_n=${fmt(mm.bend.phiPn, 0)}\\ \\text{kip} > \\text{weak axis: }${fmt(mm.phiPn, 0)}\\ \\text{kip}\\ \\Rightarrow\\ \\text{weak axis governs}`
          : mm.weakChk
            ? `\\text{weak axis (Davisson, } I_w, r_y\\text{): } KL/r_y=${fmt(mm.weakChk.slender, 1)},\\ \\phi_cP_n=${fmt(mm.weakChk.phiPn, 0)}\\ \\text{kip}\\ \\ge ${fmt(mm.phiPn, 0)}\\ \\text{kip}`
            : `r=r_y=${fmt(b.rW, 2)}\\ \\text{in (larger } KL/r\\text{)},\\ L_f\\ \\text{from } I_w`,
        note: mm.weakGov ? "The lateral solve behind this method bends the strong axis; the pile is also unbraced about the weak axis, and that check (L_f by Davisson with I_w, r = r_y) gives the lower resistance, so it is used above." : mm.weakChk ? "The weak-axis check (Davisson with I_w, r = r_y) gives the higher resistance; the bending-axis result above governs." : "Both axes are unbraced over L_u, so the weak axis (larger KL/r) governs.",
        cite: "6.9.4.1; C10.7.3.13.4"
      }));
  };

  return /*#__PURE__*/React.createElement("div", null,
    // ---------- shared header: comparison strip ----------
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border p-2 mb-3", style: { borderColor: "#cbd5e1", background: "#f8fafc" } },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech uppercase tracking-wider mb-1.5", style: { color: "#14304a" } },
        "All three methods \u00b7 \u03c6", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " vs STL = ", fmt(b.STL, 0), " kip"),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
        /*#__PURE__*/React.createElement("tbody", null, TABS.map(t => {
          const mm = b.methods[t.k];
          const isSel = t.k === tab;
          return /*#__PURE__*/React.createElement("tr", { key: t.k, style: { borderTop: "1px solid #e2e8f0", background: isSel ? "rgba(20,48,74,0.06)" : "transparent" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2", style: { fontWeight: isSel ? 700 : 400, color: "#14304a" } },
              isSel ? "\u25b8 " : "\u00a0\u00a0", t.label.replace(/^\d+ \u00b7 /, "")),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" },
              mm ? (t.k === "pcrit" ? "KL_eq " + fmt(mm.KLeq_ft, 1) + " ft" : "L_f " + fmt(mm.Lf, 1) + " ft") : "\u2014"),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" }, mm ? "KL/r " + fmt(mm.slender, 0) : ""),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right", style: { fontWeight: isSel ? 700 : 400, color: mm ? (mm.pass ? "#2f6f3e" : "#b23b3b") : "#94a3b8" } },
              mm ? [fmt(mm.phiPn, 0) + " kip ", mm.pass ? "\u2713" : "\u2717"] : "not available"));
        }))),
      b.mostConsIsOther && /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] leading-snug mt-1.5", style: { color: "#8a5a1f" } },
        "\u26a0 The ", /*#__PURE__*/React.createElement("b", null, b.mostConsKey === "davisson" ? "Davisson" : b.mostConsKey === "deflmatch" ? "deflection-matched" : "nonlinear P-crit"),
        " method is more conservative (\u03c6", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(b.mostConsPhiPn, 0), " kip) than the selected method. It is ",
        /*#__PURE__*/React.createElement("b", null, "not"), " substituted automatically \u2014 the selected tab governs. Confirm the selection is the intended design basis.")),

    // ---------- tab bar ----------
    /*#__PURE__*/React.createElement("div", { className: "flex gap-0 mb-3", style: { borderBottom: "2px solid #cbd5e1" } },
      TABS.map(t => {
        const avail = !!b.methods[t.k];
        const isSel = t.k === tab;
        // Sub-label states WHY a tab has no data, so it reads as actionable rather
        // than a dead end. Every tab is always clickable: the P-crit tab HOSTS the
        // button that produces its data, and the deflection-matched tab EXPLAINS why
        // its match failed -- making them unreachable when empty was the bug.
        const sub = avail ? t.sub
          : t.k === "pcrit" ? "run the ramp \u2192"
          : t.k === "deflmatch" ? (b.deflDegenerate ? "\u26a0 match failed" : "needs a deflection")
          : t.sub;
        return /*#__PURE__*/React.createElement("button", {
          key: t.k, onClick: () => set('bklTab', t.k),
          className: "px-2.5 py-1 font-mono-tech text-[10px] leading-tight",
          style: {
            border: "none", background: isSel ? "#14304a" : "transparent",
            // Never grey out an unselected tab: it reads as disabled and stops people
            // clicking in. All three are always live.
            color: isSel ? "#fff" : "#14304a",
            borderRadius: "3px 3px 0 0", marginBottom: "-2px", cursor: "pointer",
            fontWeight: isSel ? 700 : 400
          }
        }, t.label,
          /*#__PURE__*/React.createElement("div", { className: "text-[8px]", style: { opacity: 0.75, fontWeight: 400 } }, sub));
      })),

    // ---------- fallback warning ----------
    // The selected method produced nothing, so every number outside this component
    // (status chip, dashboard, report) is coming from Davisson instead. Say so --
    // otherwise the module appears to endorse a result the engineer did not choose.
    b.resultIsFallback && /*#__PURE__*/React.createElement("div", { className: "mb-3 p-1.5 rounded-sm text-[9px] leading-snug pdNL", style: { background: "rgba(201,98,46,0.10)", color: "#7a4d15", border: "1px solid rgba(201,98,46,0.35)" } },
      pdNL("⚠ The selected method has no result, so the checks are falling back to Davisson.", [
      ["Shown now:", "the status chip, dashboard, and report currently show the ", /*#__PURE__*/React.createElement("b", null, "Davisson"),
      " numbers (φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"),
      " = ", fmt(b.sel.phiPn, 0), " kip), not this tab's."]], { act: [tab === "pcrit" ? "Run the ramp below to populate this method." : "Resolve the issue below, or select a method that has data."] })),

    // ---------- TAB 1: DAVISSON ----------
    tab === "davisson" && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-semibold mb-1", style: { color: "#14304a" } },
        "Davisson & Robinson (1965) \u2014 closed-form fixity depth"),
      P("This method estimates the depth to fixity from a ", /*#__PURE__*/React.createElement("b", null, "formula"),
        ". No lateral analysis is required, which makes it the right choice for preliminary sizing."),
      P("Davisson & Robinson solved the buckling eigenvalue problem for a pile on a Winkler (linear-spring) foundation and fitted the equivalent fixed-base cantilever length that reproduces the same critical load. The coefficients ",
        /*#__PURE__*/React.createElement("b", null, "1.8"), " and ", /*#__PURE__*/React.createElement("b", null, "1.4"),
        " below are the result of that fit \u2014 so you are consuming somebody else's eigenvalue solution, hard-coded."),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] leading-snug mb-1 p-1.5 rounded-sm pdNL", style: { background: "rgba(201,98,46,0.08)", color: "#7a4d15" } }, pdNL(
        "Valid only for the idealization it was fitted to:", [["Assumes", "uniform soil, linear springs, constant EI."], ["Cannot see", "layering, soil nonlinearity, degradation, or P-Δ."], ["Cited as",
        /*#__PURE__*/React.createElement("b", null, "AASHTO LRFD 10th Ed. Art. 10.7.3.13.4, Eqs. C10.7.3.13.4-1 / -2"), "; see FHWA NHI-05-039 for its use in practice."]])),
      /*#__PURE__*/React.createElement(Lbl, null, "Fixity depth"),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 mb-1" },
        "Soil stiffness from: ", /*#__PURE__*/React.createElement("b", null, b.bklSoilSrc),
        b.bklLayerCount > 1 ? [" \u2014 ", b.bklLayerCount, " layers defined; the closed form uses one layer only (the " + b.bklLyr + ", where the soil starts to brace the pile), since it assumes uniform soil. Where layering matters, use the deflection-matched or P-crit tab, which run on the full profile."] : ""),
      (b.bklSu != null || b.bklGrpF < 1) && /*#__PURE__*/React.createElement(Calc, {   // PDA-M4 / M5
        label: "Soil modulus for the fixity depth",
        eq: (b.bklSu != null ? `E_s=0.465\\,S_u=0.465(${fmt(b.bklSu, 2)})(144)=${fmt(b.bklStiffSingle, 1)}\\ \\text{kip/ft}^2` : `${b.bklSoilIsSand ? "n_h" : "k_h"}=${fmt(b.bklStiffSingle, 1)}`) + (b.bklGrpF < 1 ? `;\\ \\text{group } s/B=${fmt(b.bklGrpSB, 2)}:\\ f=${b.bklGrpSB <= 3 ? "0.25" : `0.25+0.75(${fmt(b.bklGrpSB, 2)}-3)/5`}=${fmt(b.bklGrpF, 3)},\\ ${b.bklSoilIsSand ? "n_h" : "k_h"}=${fmt(b.bklGrpF, 3)}(${fmt(b.bklStiffSingle, 1)})=${fmt(b.bklStiff, 1)}` : ""),
        cite: (b.bklSu != null ? "Eq. C10.7.3.13.4-1" : "") + (b.bklSu != null && b.bklGrpF < 1 ? "; " : "") + (b.bklGrpF < 1 ? "C10.7.3.13.4 (25 % at 3B, 100 % at 8B)" : ""),
        note: ((b.bklSu != null ? "Clay: E_s from the undrained strength (the smaller S_u entered) of the " + b.bklLyr + ", used as k_h below" + (b.bklKhLayer > 0 ? "; the layer's p-y k_h = " + fmt(b.bklKhLayer, 0) + " kip/ft\u00b2 is not used here" : "") + "." : "") + (b.bklGrpF < 1 ? (b.bklSu != null ? " " : "") + "Group: the spacing reduction is applied whenever the pile group is on; at or below 3B the 3B value (25 %) is kept, as the commentary gives none closer." : "")) || null
      }),
      /*#__PURE__*/React.createElement(Calc, {
        label: "Characteristic length",
        eq: b.bklSoilIsSand
          ? `T=\\left(\\dfrac{EI${b.Iw != null ? "_w" : ""}}{n_h}\\right)^{1/5}=\\left(\\dfrac{${fmt((b.EI_dav || b.EI_bkl) / 144, 0)}}{${fmt(b.bklStiff, 0)}}\\right)^{1/5}=${fmt(b.T_char, 2)}\\ \\text{ft}`
          : `R=\\left(\\dfrac{EI${b.Iw != null ? "_w" : ""}}{k_h}\\right)^{1/4}=\\left(\\dfrac{${fmt((b.EI_dav || b.EI_bkl) / 144, 0)}}{${fmt(b.bklStiff, 0)}}\\right)^{1/4}=${fmt(b.R_char, 2)}\\ \\text{ft}`,
        cite: b.Iw != null ? "C10.7.3.13.4: I_w = weak-axis inertia (H-pile)" : null,   // PDA-D1
        note: b.bklSoilIsSand ? "Sand / modulus increasing with depth: n_h = " + fmt(b.bklStiff, 0) + " kip/ft\u00b3 (EI in kip\u00b7ft\u00b2)" : "Clay / constant modulus: k_h = " + fmt(b.bklStiff, 0) + " kip/ft\u00b2 (EI in kip\u00b7ft\u00b2)"
      }),
      /*#__PURE__*/React.createElement(Calc, {
        label: "Depth to fixity",
        eq: `L_f=${fmt(b.davissonMult, 1)}\\,${b.bklSoilIsSand ? "T" : "R"}=${fmt(b.davissonMult, 1)}(${fmt(b.davissonChar, 2)})=${fmt(b.Lf_davisson, 1)}\\ \\text{ft}`,
        note: "Davisson & Robinson (1965). Fitted to reproduce the buckling load of the equivalent fixed-base column \u2014 a STIFFNESS equivalence, which is the correct basis for a column check."
      }),
      closer(b.lfOverrideActive ? b.sel : b.methods.davisson)),

    // ---------- TAB 2: DEFLECTION-MATCHED ----------
    tab === "deflmatch" && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-semibold mb-1", style: { color: "#14304a" } },
        "Deflection-matched equivalent cantilever \u2014 site-specific fixity depth"),
      P("This method asks: ", /*#__PURE__*/React.createElement("b", null, "how long would a fixed-base cantilever have to be to deflect the same amount, under the same load, as the real soil-supported pile?"),
        " That length has the same lateral stiffness as the pile, so it is the correct equivalent column for a buckling check."),
      P("It is Davisson\u2019s idea, calibrated to ", /*#__PURE__*/React.createElement("i", null, "your"), " soil via ",
        /*#__PURE__*/React.createElement("i", null, "your"), " lateral analysis \u2014 so unlike the closed form it captures layering, soil nonlinearity, and degradation."),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1 p-1.5 rounded-sm", style: { background: "rgba(20,48,74,0.06)", color: "#14304a" } },
        /*#__PURE__*/React.createElement("b", null, "This is a STIFFNESS match, not the moment zero-crossing. "),
        "Do not confuse it with the \u201cgeotechnical depth to fixity\u201d reported in the lateral analysis module, which is the first moment reversal (zero crossing) below the maximum moment. That figure reproduces the MOMENT DIAGRAM and is typically ~2\u00d7 deeper; using it here would understate the critical load by roughly 4\u00d7. Buckling needs stiffness equivalence."),
      !b.methods.deflmatch
        ? (b.deflDegenerate
            ? /*#__PURE__*/React.createElement("div", { className: "p-2 rounded-sm", style: { background: "rgba(178,59,59,0.08)", border: "1px solid rgba(178,59,59,0.35)" } },
                /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-semibold mb-1", style: { color: "#7a2a1f" } },
                  "\u26a0 The deflection match is degenerate \u2014 this method cannot be used with the current inputs."),
                /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] leading-relaxed mb-1.5", style: { color: "#7a2a1f" } },
                  "Inverting the cantilever relation gives L", /*#__PURE__*/React.createElement("sub", null, "equiv"),
                  " = ", /*#__PURE__*/React.createElement("b", null, fmt(b.deflDegenerate.L_equiv, 1), " ft"),
                  ", which is ", b.deflDegenerate.LfRaw < 0 ? "SHORTER than" : "no longer than",
                  " the unsupported span L", /*#__PURE__*/React.createElement("sub", null, "u"), " = ",
                  /*#__PURE__*/React.createElement("b", null, fmt(b.deflDegenerate.Lu, 1), " ft"),
                  " \u2014 so the implied fixity depth is ", /*#__PURE__*/React.createElement("b", null, fmt(b.deflDegenerate.LfRaw, 1), " ft"), ", which is physically impossible. ",
                  "The soil below grade must add SOME fixity depth; a match this short says the pile is more flexible than a cantilever that is free all the way down to the mudline."),
                b.deflDegenerate.atBound && /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1.5", style: { color: "#7a2a1f" } },
                  /*#__PURE__*/React.createElement("b", null, "The solver also hit its 100 ft search ceiling"), " \u2014 no cantilever within a physical length range reproduces this deflection."),
                /*#__PURE__*/React.createElement("div", { className: "text-[9px] leading-snug", style: { color: "#7a2a1f" } },
                  /*#__PURE__*/React.createElement("b", null, "Likely causes, in order:"),
                  /*#__PURE__*/React.createElement("ul", { className: "list-disc ml-4 mt-0.5 space-y-0.5" },
                    /*#__PURE__*/React.createElement("li", null, "The lateral solve did not converge to a physical answer. Head deflection \u0394 = ",
                      /*#__PURE__*/React.createElement("b", null, fmt(b.deflDegenerate.defl, 2), " in"),
                      " under V = ", fmt(b.deflDegenerate.V, 1), " kip. If \u0394 is implausibly large (feet, not inches), fix the lateral analysis first \u2014 this method is faithfully inverting a bad number."),
                    /*#__PURE__*/React.createElement("li", null, "The deflection came from a different load case, or a different EI basis, than the one selected here."),
                    /*#__PURE__*/React.createElement("li", null, "Units: \u0394 must be in inches and V in kip."),
                    /*#__PURE__*/React.createElement("li", null, "L", /*#__PURE__*/React.createElement("sub", null, "u"),
                      " may be overstated \u2014 check the stickup and any added scour/void length."))),
                /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mt-1.5 pt-1.5", style: { color: "#7a2a1f", borderTop: "1px solid rgba(178,59,59,0.25)" } },
                  /*#__PURE__*/React.createElement("b", null, "No fixity depth is reported for this method."),
                  " Taking zero would fix the pile at the mudline and overstate the buckling resistance. Use the ",
                  /*#__PURE__*/React.createElement("b", null, "Davisson"), " or ", /*#__PURE__*/React.createElement("b", null, "nonlinear P-crit"), " tab."))
            : /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 italic p-2" },
                "No lateral-analysis deflection is available. Either run the built-in p-y solver, or enter an LPILE head deflection and shear in the buckling inputs, and this method will populate."))
        : /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1.5 p-1.5 rounded-sm", style: { background: "rgba(20,48,74,0.06)", color: "#14304a" } },
              /*#__PURE__*/React.createElement("b", null, "Head condition: ", b.deflHeadBasis === "fixed" ? "FIXED (guided cantilever)" : "FREE (flagpole cantilever)"), " \u2014 ",
              b.deflHeadBasis === "fixed"
                ? ["the equivalent cantilever carries the same restraint as the pile: the head translates but cannot rotate, so \u0394 = VL\u00b3/(12EI). A fixed head develops its own reaction moment, so an applied head moment is not an input here \u2014 that moment is an output of the solve."]
                : ["the head is free to rotate, so \u0394 = VL\u00b3/(3EI) + ML\u00b2/(2EI). Any applied head moment is carried in the inversion."],
              " The fixed-head cantilever is 4\u00d7 stiffer for the same length, so it recovers an L", /*#__PURE__*/React.createElement("sub", null, "equiv"),
              " that is (12/3)", /*#__PURE__*/React.createElement("sup", null, "1/3"), " = 1.587\u00d7 longer than the free-head form. Using the wrong relation would misstate the buckling capacity."),
            /*#__PURE__*/React.createElement(Lbl, null, "Source"),
            /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 mb-1" },
              "Deflection taken from: ", /*#__PURE__*/React.createElement("b", null, b.deflSrc),
              b.deflSrc === "app p-y solve" ? " (the built-in nonlinear solver \u2014 P-\u0394 is carried in the governing equation, so second-order softening is already included)" : " (external run \u2014 auto-filled by the LPILE .lp13o import when available)"),
            /*#__PURE__*/React.createElement(Lbl, null, "Fixity depth"),
            /*#__PURE__*/React.createElement(Calc, {
              label: "Invert the cantilever relation",
              eq: b.deflHeadBasis === "fixed"
                ? `\\Delta=\\dfrac{VL^3}{12EI}\\;\\Rightarrow\\;L_{equiv}=\\left(\\dfrac{12EI\\Delta}{V}\\right)^{1/3}`
                : `\\Delta=\\dfrac{VL^3}{3EI}+\\dfrac{ML^2}{2EI}\\;\\Rightarrow\\;L_{equiv}`,
              note: b.deflHeadBasis === "fixed"
                ? "Guided (fixed-head) cantilever \u2014 closed form. L_equiv is the FULL equivalent cantilever, measured from the head."
                : "Free-head cantilever. Solved in closed form when M = 0; by bisection otherwise. L_equiv is the FULL equivalent cantilever, measured from the head."
            }),
            /*#__PURE__*/React.createElement(Calc, {
              label: "Depth to fixity",
              eq: `L_f=L_{equiv}-L_u=${fmt(b.methods.deflmatch.Lf + b.Lu_free, 2)}-${fmt(b.Lu_free, 1)}=${fmt(b.methods.deflmatch.Lf, 1)}\\ \\text{ft}`,
              note: "Subtracting the physically unsupported span leaves the fixity depth below competent soil."
            }),
            closer(b.lfOverrideActive ? b.sel : b.methods.deflmatch))),

    // ---------- TAB 3: NONLINEAR P-CRIT ----------
    tab === "pcrit" && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-semibold mb-1", style: { color: "#14304a" } },
        "Nonlinear P-crit \u2014 axial thrust ramped to instability"),
      P("Axial thrust is ramped on the ", /*#__PURE__*/React.createElement("b", null, "full nonlinear p-y model"),
        " in even increments of 5% of P", /*#__PURE__*/React.createElement("sub", null, "o"), " (LPile Tech Manual \u00a74.4.1), re-solving at every step with the active case\u2019s lateral load held constant. A hyperbola is fitted to the head-deflection curve (Eq. 4-3) and P",
        /*#__PURE__*/React.createElement("sub", null, "cr"), " = 1/a is its asymptote. If the ramp stops converging or the deflection changes sign before the cap, the ",
        /*#__PURE__*/React.createElement("b", null, "lesser"), " of 1/a and the last converged thrust (bisected) governs (\u00a74.4.3). P",
        /*#__PURE__*/React.createElement("sub", null, "cr"), " then enters the AASHTO 6.9.4.1.1 column curve as P", /*#__PURE__*/React.createElement("sub", null, "e"), " to give P", /*#__PURE__*/React.createElement("sub", null, "n"), "."),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1 p-1.5 rounded-sm", style: { background: "rgba(20,48,74,0.06)", color: "#14304a" } },
        /*#__PURE__*/React.createElement("b", null, "This is not an eigenvalue analysis. "),
        "It is an incremental load-path (limit-point) method. An eigenvalue buckling solve is a LINEAR procedure \u2014 it assumes constant stiffness, so it cannot represent soil springs that soften as the pile deflects, and on a soil-supported member it OVERPREDICTS P",
        /*#__PURE__*/React.createElement("sub", null, "cr"), ". Ramping the real nonlinear system captures that softening natively, along with P-\u0394 and limit-point behaviour that has no eigenvalue at all. The trade: an eigenvalue gives a clean signal (\u03bb crosses zero), whereas a load ramp approaches P", /*#__PURE__*/React.createElement("sub", null, "cr"), " asymptotically and never reaches it \u2014 so the capacity is extracted by fitting the pre-buckling curve (LPile Tech Manual \u00a74.4.3), not by watching for a threshold event."),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1.5 p-1.5 rounded-sm", style: { background: "rgba(47,111,62,0.08)", color: "#2f6f3e" } },
        /*#__PURE__*/React.createElement("b", null, "\u2713 Validated against LPILE Example 23 (Ensoft LPile 2026-13.001). "),
        "24 in \u00d7 0.500 in elastic pipe, 50 ft embedded, zero stickup, one Reese (1974) cyclic sand layer (\u03c6=38\u00b0, \u03b3\u2032=110 pcf, k=209.43 pci). Two independent buckling runs from the same model: ",
        /*#__PURE__*/React.createElement("b", null, "flat ramp"), " (V=2 kip, 0\u2013600 kip thrust) \u2014 head deflection and M", /*#__PURE__*/React.createElement("sub", null, "max"), " matched at all 10 thrust levels to 0.01%; ",
        /*#__PURE__*/React.createElement("b", null, "curved ramp"), " (V=20 kip, ramp to non-convergence) \u2014 all 20 thrust levels matched to 0.00% including the nonlinear tail, hyperbolic-fit slope a within +0.005%, R\u00b2 = 0.997934 identical, and ",
        /*#__PURE__*/React.createElement("b", null, "P"), /*#__PURE__*/React.createElement("sub", null, "cr"), /*#__PURE__*/React.createElement("b", null, " = 9,074 kip vs LPILE 9,074 kip end-to-end"), " at LPILE\u2019s own 20-point spacing (the fit depends on point spacing: at this app\u2019s default 5%\u00b7P\u2092 increments, 86 points, 1/a = 8,993 kip, \u22120.9%)",
        ". The \u00a74.4.3 governing rule was proven against LPILE\u2019s own output: on the curved run LPILE terminated at 7,755 kip and reported that value \u2014 not the 9,074 kip asymptote \u2014 stating the capacity is limited by the peak axial thrust reached; the fit alone would have overstated capacity by 17%."),
      !b.methods.pcrit
        ? /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 italic mb-2" },
              pcr && pcr.fail
                ? /*#__PURE__*/React.createElement("span", { style: { color: "#a83232", fontStyle: "normal" } }, "The last ramp did not produce a result: ", pcr.msg || "no message", " The checks fall back to Davisson until a ramp succeeds.")
                : "The ramp has not been run. It is on-demand because it re-solves the nonlinear system at every load step."),
            computePcr && /*#__PURE__*/React.createElement("button", {
              onClick: computePcr, className: "font-mono-tech text-[11px] tracking-wider px-3 py-1.5 rounded-sm text-white",
              style: { background: "var(--blueprint)" }
            }, pcr && pcr.busy ? "Computing\u2026" : "Compute P\u1d04\u0280 (ramp thrust to instability)"))
        : /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement(Lbl, null, "Critical thrust from the ramp"),
            /*#__PURE__*/React.createElement(Calc, {
              label: "Instability detected",
              eq: `P_{cr}=${fmt(b.pcrKip, 0)}\\ \\text{kip}`,
              note: (pcr && pcr.governingCase && pcr.nCases > 1)
                ? "Governing load case: " + pcr.governingCase + " (lowest of " + pcr.nCases + " compression cases). The ramp carries the concurrent lateral load and head moment for that case."
                : "Ramped with the concurrent lateral load in place \u2014 this is a combined axial+lateral collapse load, not a pure-axial column check.",
              cite: "nonlinear p-y ramp"
            }),
            // Confirm the declared unsupported span reached the MODEL. Lu previously
            // drove only the display and the closed-form checks; the p-y model the ramp
            // solves still braced the pile from the mudline down, so entering 0 ft or
            // 100 ft of scour gave an identical Pcr.
            (pcr && pcr.voidBelowGrade_ft != null) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1.5 p-1.5 rounded-sm", style: { background: pcr.voidBelowGrade_ft > 0 ? "rgba(201,98,46,0.10)" : "rgba(20,48,74,0.05)", color: pcr.voidBelowGrade_ft > 0 ? "#7a4d15" : "#14304a" } },
              /*#__PURE__*/React.createElement("b", null, "Soil model used by the ramp: "),
              pcr.voidBelowGrade_ft > 0
                ? ["soil springs REMOVED over the top ", /*#__PURE__*/React.createElement("b", { key: "v" }, fmt(pcr.voidBelowGrade_ft, 1), " ft"),
                   " below the mudline (the declared scour / void / soft layer), plus the ", fmt(b.stickPos, 1),
                   " ft stickup above grade \u2014 L", /*#__PURE__*/React.createElement("sub", { key: "u" }, "u"), " = ",
                   /*#__PURE__*/React.createElement("b", { key: "lu" }, fmt(pcr.LuModelled_ft, 1), " ft"), " of the shaft carries no lateral resistance. Bracing resumes below that depth."]
                : ["full soil bracing from the mudline down; the only unsupported span is the ", fmt(b.stickPos, 1), " ft stickup."]),
            (pcr && pcr.noUnbraced) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-1 p-1.5 rounded-sm", style: { background: "rgba(201,98,46,0.08)", color: "#7a4d15" } },
              /*#__PURE__*/React.createElement("b", null, "No unsupported length (L", /*#__PURE__*/React.createElement("sub", null, "u"), " = 0). "),
              "The pile is continuously soil-braced, so this figure is a combined axial+lateral second-order stability load echoing the combined-loading check \u2014 not a classical column-buckling deficiency."),
            closer(b.methods.pcrit))),

    // ---------- manual override (tabs 1-2 only) ----------
    // PDRL: the override is set in the input rail (Buckling panel); shown here read-only with a link
    tab !== "pcrit" && /*#__PURE__*/React.createElement("div", { className: "mt-3 pt-2 border-t border-slate-200" },
      /*#__PURE__*/React.createElement(InputsUsed, { tab: "checks", setTab: setRailTab, panelTitle: "Buckling",
        items: [["manual fixity-depth override", b.lfOverrideActive ? "on, L\u1da0 = " + fmt(I.LfBuckle, 1) : "off", b.lfOverrideActive ? "ft" : ""]] }),
      b.lfOverrideActive && /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 mt-1" },
        /*#__PURE__*/React.createElement("span", { className: "text-[9px]", style: { color: "#8a5a1f" } },
          "\u26a0 override active \u2014 the computed ", tab === "davisson" ? "Davisson" : "deflection-matched",
          " value (", b.methods[tab] ? fmt(b.methods[tab].Lf, 1) : "\u2014", " ft) is not being used."))));
}

