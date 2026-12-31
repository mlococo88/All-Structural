/* apps/pile-designer/ui/py-panel.js — the p-y module and the legacy layer table. */
function PyPanel({ I, set, pyRes, r, EI, EI_composite_kipin2, EI_aashto_kipin2, EI_aashto_Cp, EI_uncased_kipin2, casingTipBelowMudline, pcr, computePcr, pmCurve, caseRes, setLoad, openSoilModal, setRailTab }) {
  const ok = pyRes && pyRes.ok;
  const [lpd, setLpd] = React.useState(null);        // parsed .lp12d {data, warn} | {err}
  const [lpdCase, setLpdCase] = React.useState(0);
  function onLpdFile(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const txt = String(rd.result);
      let res;
      if (txt.slice(0, 4000).indexOf('\u0000') >= 0) {
        // LPILE 2013+ input decks (.lp13d) are a binary container, not text
        res = { ok: false, err: 'This is a binary LPILE input deck (.lp13d — LPILE 2013+ stores inputs in a binary format). Import the OUTPUT REPORT instead: run the analysis in LPILE and choose the .lp13o file, which contains the full model plus LPILE\u2019s results for automatic comparison.' };
      } else if (/LPile Version\s*20\d\d/i.test(txt.slice(0, 4000))) {
        res = parseLP13O(txt);
      } else {
        res = parseLP12D(txt);
      }
      setLpd(res.ok ? { data: res.data, warn: res.warn, fileName: f.name } : { err: res.err, fileName: f.name });
      setLpdCase(0);
    };
    rd.readAsText(f);
    e.target.value = "";
  }
  function lpdLayersMapped() {
    if (!lpd || !lpd.data) return [];
    return lpMapLayers(lpd.data);
  }
  function lpdApplySoil() { set('soilLayers', lpdLayersMapped()); set('solverLayered', true); }
  function lpdActiveCase() {
    if (!lpd || !lpd.data) return null;
    const runnable = lpd.data.cases.filter(c => c.run);
    return runnable.length ? runnable[Math.min(lpdCase, runnable.length - 1)] : null;
  }
  function lpdApplyAll() {
    lpdApplySoil();
    const d = lpd.data;
    set('pyPM', d.pM); set('pyYM', d.yM); set('pyCyclic', !!d.cyclic);
    set('pyNodes', d.nNodes);
    if (isFinite(d.stickup)) set('solverFree', d.stickup);
    const cs = lpdActiveCase();
    if (cs) {
      set('Plat', parseFloat(cs.P.toFixed(2)));
      set('solverHead', cs.fixed ? 'fixed' : 'free');
      set('pyMhead', cs.fixed ? 0 : parseFloat(cs.M.toFixed(2)));
      set('pyKrot', cs.Krot ? parseFloat(cs.Krot.toFixed(0)) : 0);
    }
    // populate the LRFD load-case table from ALL runnable LPILE cases
    const runnable = d.cases.filter(c2 => c2.run);
    if (runnable.length) set('activeCase', 0);
    if (runnable.length) set('loadCases', runnable.map(c2 => ({
      name: "LPILE Case " + c2.n, type: "strength",
      STL: parseFloat(c2.Q.toFixed(1)), Plat: parseFloat(c2.P.toFixed(2)),
      Mhead: c2.fixed ? 0 : parseFloat(c2.M.toFixed(2))
    })));
  }
  const bases = [
    { id: "composite", lbl: "Composite uncracked (LPILE-like)", val: EI_composite_kipin2, note: "Es\u00b7Icas + Ec\u00b7Igrout-core + Es\u00b7Ibar" },
    { id: "aashto", lbl: "AASHTO 6.9.6.3.2 EIeff", val: EI_aashto_kipin2, note: "C\u2032 = " + fmt(EI_aashto_Cp, 2) + " on the concrete term" },
    { id: "casing", lbl: "Casing only (conservative)", val: EI, note: "steel casing alone" }
  ];
  const lpdCS = lpdActiveCase();
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1"
    }, "Step 2 · Model setup — loads & solver configuration"),
    /*#__PURE__*/React.createElement("div", {
      className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL"
    }, pdNL("Loads come from the active LRFD load case (Loads & group input tab).", [
      ["Fields below:", "set the head condition and solver options."],
      ["LPILE import (optional):", "import an LPILE file to auto-populate the soil profile, loads, and settings — nothing is applied until confirmed."],
      ["Which file:", "use the ", /*#__PURE__*/React.createElement("b", null, ".lp13o"), " output report for LPILE 2013+ (the modern .lp13d input deck is binary and unreadable); the report also carries LPILE’s computed results, which are compared against this app’s solve after import."],
      ["Legacy text", /*#__PURE__*/React.createElement("b", null, ".lp12d"), " input decks are still accepted."]])),
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-2 mb-3 bg-slate-50" },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Head fixity & solver options \u00b7 inputs"),
      // These are INPUTS and now live on the left Pile Geometry panel only. Showing an
      // editable copy here meant the same state had two controls in two places -- the
      // classic way for an input to be changed in one view and read stale in another.
      // Mirrored read-only, same pattern as Stickup and Lu.
      /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-4 text-[10px] font-mono-tech flex-wrap" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "head: "),
          /*#__PURE__*/React.createElement("b", { style: { color: "#14304a" } }, I.solverHead === "fixed" ? "FIXED" : "FREE")),
        (I.solverHead !== "fixed" && (I.pyKrot || 0) > 0) && /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "K\u03b8: "),
          /*#__PURE__*/React.createElement("b", { style: { color: "#14304a" } }, fmt(I.pyKrot, 0), " kip\u00b7in/rad")),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "p-y criterion: "),
          /*#__PURE__*/React.createElement("b", { style: { color: I.pyCyclic ? "#8a5a1f" : "#14304a" } }, I.pyCyclic ? "CYCLIC" : "STATIC")),
        /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400" }, "\u21d0 Pile Geometry panel")),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 leading-snug mt-1 pdNL" }, pdNL(null, [
        ["Free head", "(flagpole / pinned): rotation unrestrained, or partially restrained by rotational spring Kθ."], ["Fixed head:", "rotation fully restrained by a rigid cap connection."],
        ["Sets", "the boundary condition for the p-y solve, the deflection-matched buckling basis, and the cap-embedment development check."], ["Where:", "set it on the Pile Geometry input panel."]])),
      !!I.pyCyclic && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug pdNL", style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f", border: "1px solid rgba(201,98,46,0.30)" } }, pdNL(
        "⚠ Cyclic p-y active — all sand and soft clay layers, all load cases. Stiff clay and weak rock stay static.", [
        ["Cyclic criteria", "model soil-resistance degradation under repeated large-amplitude reversal (offshore wave, seismic)."],
        ["Static p-y", "is the usual basis for bridge substructure lateral analysis; thermal cycling of an integral abutment pile is normally addressed through steel ductility/length checks, not by switching the soil model."],
        ["Where:", "change it on the Pile Geometry panel."]], { act: ["Confirm this is the intended criterion."] })),
      r.headFix && r.headFix.warn && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug", style: { background: "rgba(178,59,59,0.08)", color: "#8a2a2a", border: "1px solid rgba(178,59,59,0.3)" } },
        /*#__PURE__*/React.createElement("b", null, "\u26a0 Fixed head selected, but embedment cannot develop it. "),
        "Cap embedment (", fmt(r.headFix.capEmbed_in, 1), " in) is less than the ", fmt(r.headFix.kFix, 1), "\u00d7D requirement (", fmt(r.headFix.embedReq_in, 1),
        " in, on the ", fmt(r.headFix.ODnom, 2), " in ", r.headFix.ODlbl, "). A plain embedded ", r.headFix.isHP ? "H-pile" : "casing",
        " with this embedment cannot develop a fixed-head moment couple through cap bearing and will behave as ",
        /*#__PURE__*/React.createElement("b", null, "pinned"), ". Reanalyze with a free/pinned head, or increase embedment to \u2265 ", fmt(r.headFix.embedReq_in, 1),
        " in. (This screens a plain embedded ", r.headFix.isHP ? "section" : "plunged casing", "; a welded head plate, shear ring, or dowel cage is a different connection not credited here \u2014 confirm the detail.) The analysis is ",
        /*#__PURE__*/React.createElement("b", null, "not"), " changed automatically."),
      r.headFix && r.headFix.isFixedHead && r.headFix.develops && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug", style: { background: "rgba(47,111,62,0.07)", color: "#256436", border: "1px solid rgba(47,111,62,0.25)" } },
        "\u2713 Cap embedment ", fmt(r.headFix.capEmbed_in, 1), " in \u2265 ", fmt(r.headFix.embedReq_in, 1), " in (", fmt(r.headFix.kFix, 1),
        "\u00d7 the ", fmt(r.headFix.ODnom, 2), " in ", r.headFix.ODlbl, ") \u2014 adequate to develop the fixed-head moment connection through cap bearing, for a plain embedded ",
        r.headFix.isHP ? "H-pile section." : "plunged casing.")),
    // ---- LPILE input-file (.lp12d) import ----
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-2 mb-3" },
      /*#__PURE__*/React.createElement("div", { className: "flex items-center justify-between gap-2" },
        /*#__PURE__*/React.createElement("span", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider" }, "Import LPILE file (.lp13o output / .lp12d input)"),
        /*#__PURE__*/React.createElement("label", { className: "font-mono-tech text-[9.5px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] cursor-pointer hover:bg-slate-50" },
          "choose file",
          /*#__PURE__*/React.createElement("input", { type: "file", accept: ".lp13o,.lp12d,.lp12,.txt,.dat,.out", style: { display: "none" }, onChange: onLpdFile }))),
      !lpd && /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL(null, [
        ["Reads", "the soil profile (γ, φ, k, su, ε50, rock qu/Em/RQD per layer), loads, and settings straight from the LPILE file — no manual re-entry."],
        ["An .lp13o report", "also brings LPILE’s answers along for a side-by-side check of this app’s solve."],
        ["Nothing is applied", "until you confirm below."]])),
      lpd && lpd.err && /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] mt-1", style: { color: "#b23b3b" } }, "⚠ ", lpd.fileName, ": ", lpd.err),
      lpd && lpd.data && /*#__PURE__*/React.createElement("div", { className: "mt-1.5" },
        /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] font-mono-tech text-slate-600 mb-1" },
          "Parsed ", lpd.fileName, ": ", fmt(lpd.data.secLen, 1), " ft section × ", fmt(lpd.data.Din, 3), "″, ",
          lpd.data.layers.length, " soil layer", lpd.data.layers.length > 1 ? "s" : "",
          lpd.data.pM !== 1 ? ", p-mult " + fmt(lpd.data.pM, 2) : "", lpd.data.cyclic ? ", cyclic" : ""),
        // pile/load comparison rows
        /*#__PURE__*/React.createElement("table", { className: "w-full text-[9px] font-mono-tech mb-1.5", style: { borderCollapse: "collapse" } },
          /*#__PURE__*/React.createElement("tbody", null,
            [
              { lbl: I.pileType === "hpile" ? "Width" : "Diameter", lp: lpd.data.Din, ap: pileWidth(I), u: "in" },
              { lbl: "Section 1 length", lp: lpd.data.secLen, ap: I.Lcased, u: "ft" },
              { lbl: "Stickup", lp: lpd.data.stickup || 0, ap: I.solverFree || 0, u: "ft" },
              lpdCS ? { lbl: "Lateral load", lp: lpdCS.P, ap: I.Plat, u: "kip", key: "Plat" } : null,
              lpdCS && !lpdCS.fixed ? { lbl: "Head moment", lp: lpdCS.M, ap: I.pyMhead || 0, u: "kip·ft", key: "pyMhead" } : null,
              lpdCS ? { lbl: "Axial thrust", lp: lpdCS.Q, ap: I.STL, u: "kip", key: "STL", caution: true } : null
            ].filter(Boolean).map((row0, ri) => {
              const match = Math.abs(row0.lp - row0.ap) <= Math.max(0.05, 0.005 * Math.abs(row0.lp));
              return /*#__PURE__*/React.createElement("tr", { key: ri, style: { borderTop: "1px solid #eef2f6" } },
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" }, row0.lbl),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 font-bold", style: { color: "#14304a" } }, fmt(row0.lp, 2), " ", row0.u),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2", style: { color: match ? "#334155" : "#b23b3b" } }, "app: ", fmt(row0.ap, 2)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" },
                  match ? /*#__PURE__*/React.createElement("span", { style: { color: "#2f6f3e" } }, "✓")
                    : row0.key ? /*#__PURE__*/React.createElement("button", { onClick: () => {
                        const v2 = parseFloat(row0.lp.toFixed(2));
                        if (row0.key === "Plat") setLoad('Plat', v2);
                        else if (row0.key === "pyMhead") setLoad('Mhead', v2);
                        else if (row0.key === "STL") setLoad('STL', v2);
                        else set(row0.key, v2);
                      }, className: "px-1 py-0.5 rounded-sm text-[8.5px] text-white", style: { background: "var(--blueprint2)" } }, "use")
                    : /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "—")));
            }))),
        lpdCS && /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 leading-snug mb-1" },
          "⚠ “use” on Axial thrust overwrites STL, the design axial for ALL checks — only sync it if the LPILE case reflects the governing design load."),
        lpd.data.cases.filter(c => c.run).length > 1 && /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech mb-1.5" },
          "load case: ",
          /*#__PURE__*/React.createElement("select", { className: "border border-slate-300 rounded-sm px-1 py-0.5 text-[9px]", value: lpdCase, onChange: e => setLpdCase(parseInt(e.target.value)) },
            lpd.data.cases.filter(c => c.run).map((c, ci2) => /*#__PURE__*/React.createElement("option", { key: ci2, value: ci2 },
              "Case " + c.n + ": P=" + fmt(c.P, 1) + "k" + (c.M ? ", M=" + fmt(c.M, 1) + " k·ft" : "") + (c.Q ? ", Q=" + fmt(c.Q, 1) + "k" : ""))))),
        // soil preview
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-600 leading-snug mb-1.5" },
          lpdLayersMapped().map((ly, li) => /*#__PURE__*/React.createElement("div", { key: li }, "• ", fmt(ly.topDepth, 0), " ft ↓ ",
            ly.type === "sand" ? "Reese sand γ=" + fmt(ly.gamma, 0) + " φ=" + fmt(ly.phi, 0) + "° k=" + fmt(ly.k, 0)
              : ly.type === "weakrock" ? "weak rock qu=" + fmt(ly.qu, 2) + " ksi Em=" + fmt(ly.Em, 0) + " ksi RQD=" + fmt(ly.rqd, 0) + "%"
              : (ly.type === "stiffclay" ? "stiff clay" : "soft clay") + " γ=" + fmt(ly.gamma, 0) + " su=" + fmt(ly.su, 0) + " psf ε50=" + ly.eps50))),
        /*#__PURE__*/React.createElement("div", { className: "flex gap-2" },
          /*#__PURE__*/React.createElement("button", { onClick: lpdApplySoil, className: "flex-1 font-mono-tech text-[9.5px] py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" },
            "Apply soil profile (", lpd.data.layers.length, " layers)"),
          /*#__PURE__*/React.createElement("button", { onClick: lpdApplyAll, className: "flex-1 font-mono-tech text-[9.5px] py-1 rounded-sm text-white", style: { background: "var(--blueprint2)" } },
            "Apply all (soil + loads + settings)")),
        // LPILE benchmark auto-diff (.lp13o only): compare the app's converged
        // solve against LPILE's printed answers for the active case. Only
        // meaningful AFTER "Apply all" — before that the app is solving a
        // different model, so a mismatch is expected and flagged as such.
        (() => {
          const benches = lpd.data.benches || [];
          if (!benches.length) return null;
          const runnable = lpd.data.cases.filter(c => c.run);
          const bIdx = runnable.length ? Math.min(lpdCase, benches.length - 1) : 0;
          const bench = benches[bIdx];
          if (!bench) return null;
          const solved = pyRes && pyRes.ok;
          const rows2 = solved ? [
            { lbl: "Head deflection", lp: Math.abs(bench.yHead_in), ap: Math.abs(pyRes.headDefl_in), u: "in", dec: 4 },
            { lbl: "Max |moment|", lp: Math.abs(bench.Mmax_kft), ap: Math.abs(pyRes.Mmax_kft), u: "kip·ft", dec: 1 },
            bench.zMmax_ft != null ? { lbl: "Depth to Mmax", lp: bench.zMmax_ft, ap: pyRes.zMmax, u: "ft", dec: 2, loose: true } : null
          ].filter(Boolean) : [];
          return /*#__PURE__*/React.createElement("div", { className: "mt-1.5 p-1.5 rounded-sm border", style: { borderColor: "rgba(20,48,74,0.25)", background: "rgba(20,48,74,0.04)" } },
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech uppercase tracking-wider mb-1", style: { color: "#14304a" } },
              "LPILE result benchmark", runnable.length > 1 ? " — case " + (runnable[bIdx] ? runnable[bIdx].n : bIdx + 1) : ""),
            !solved && /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-500 leading-snug" },
              "LPILE reports y", /*#__PURE__*/React.createElement("sub", null, "head"), " = ", fmt(bench.yHead_in, 4), " in, M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(bench.Mmax_kft, 1), " kip·ft",
              bench.zMmax_ft != null ? " @ " + fmt(bench.zMmax_ft, 2) + " ft" : "",
              ". Apply the imported model and the app\u2019s solve will be compared here automatically."),
            solved && /*#__PURE__*/React.createElement("table", { className: "w-full text-[9px] font-mono-tech", style: { borderCollapse: "collapse" } },
              /*#__PURE__*/React.createElement("tbody", null, rows2.map((r2, ri2) => {
                const dpct = r2.lp !== 0 ? ((r2.ap - r2.lp) / Math.abs(r2.lp)) * 100 : 0;
                const tol2 = r2.loose ? 10 : 3;   // depth grid is coarse; values should be tight
                const good = Math.abs(dpct) <= tol2;
                return /*#__PURE__*/React.createElement("tr", { key: ri2, style: { borderTop: "1px solid #e2e8f0" } },
                  /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" }, r2.lbl),
                  /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2" }, "LPILE ", fmt(r2.lp, r2.dec), " ", r2.u),
                  /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2" }, "app ", fmt(r2.ap, r2.dec)),
                  /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right font-bold", style: { color: good ? "#2f6f3e" : "#b23b3b" } },
                    (dpct >= 0 ? "+" : "") + dpct.toFixed(2) + "%", good ? " ✓" : " ⚠"));
              }))),
            solved && /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 leading-snug mt-1" },
              "Comparison is valid only after \u201cApply all\u201d (same soil, loads, head condition) AND with the app\u2019s EI set to match the LPILE section — the app defaults to its own composite micropile EI, which will differ from an LPILE elastic-pipe run. A mismatch before applying, or with a different EI basis, is expected, not an error."));
        })(),
        (lpd.warn || []).length > 0 && /*#__PURE__*/React.createElement("ul", { className: "list-disc ml-4 mt-1.5 text-[8.5px] leading-snug", style: { color: "#8a6d3b" } },
          lpd.warn.map((w, wi) => /*#__PURE__*/React.createElement("li", { key: wi }, w))))),
    React.createElement("div", { "data-part": "res" },   // PDSB: what the Results view shows
    // status banner
    /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1"
    }, "Governing result — maximum moment"),
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border p-2 mb-3 text-[10px] font-mono-tech",
      style: ok ? { borderColor: "#2f6f3e", background: "rgba(47,111,62,0.06)", color: "#14304a" } : { borderColor: "#b23b3b", background: "rgba(178,59,59,0.06)", color: "#7a2a1f" } },
      ok ? /*#__PURE__*/React.createElement(React.Fragment, null,
        "\u2713 Converged \u00b7 ", pyRes.iters, " iterations \u00b7 equilibrium closure \u03a3F ", fmt(pyRes.eq.fPct, 2), "% / \u03a3M ", fmt(pyRes.eq.mPct, 2), "% \u2014 ",
        /*#__PURE__*/React.createElement("b", null, "M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(pyRes.Mmax_kft, 1), " kip\u00b7ft @ ",
          pyRes.MmaxAboveGrade
            ? [fmt(Math.abs(pyRes.zMmax), 1), " ft ABOVE grade (in the stickup)"]
            : [fmt(pyRes.zMmax, 1), " ft below grade"]),
        " flows to the structural checks automatically.",
        pyRes.retried ? ((pyRes.firstWhy && pyRes.firstWhy.length ? " (The first solve (8 load steps) converged but was rejected: " + pyRes.firstWhy.join("; ") + ".)" : "") + " (Converged on the adaptive retry: 16 load steps, under-relaxed; convergence, closure and stable-branch checks passed.)") : null)
        : (pyRes && pyRes.noConv) ? /*#__PURE__*/React.createElement(PyNoConvNote, { why: pyRes.why })
        : ("\u26a0 " + (pyRes ? pyRes.msg : "not run"))),
    // F25 (O37): large head-deflection warning (amber, warning only)
    ok && (() => {
      const w = pyDeflWarnOfRes(pyRes, I);
      return (w && w.warn) ? /*#__PURE__*/React.createElement("div", { role: "note", className: "rounded-sm border p-2 mb-3 text-[10px] font-mono-tech pdNL", style: { borderColor: "#b7791f", background: "rgba(183,121,31,0.10)", color: "#7a4d15" } },
        pdNL(["⚠ WARNING — ", pyDeflWarnText(w), "."], [...PY_DEFL_WARN_NL, ["Warning limit:", "set in the " + (I.pileType === "hpile" ? "p-y / lateral" : "Bond / p-y") + " input tab."]])) : null;
    })(),
    ok && /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[10px] text-slate-600 mb-3" },
      "head deflection ", fmt(pyRes.headDefl_in, 3), " in \u00b7 moment decays to 5% at ",
      pyRes.zMomentDecay != null ? fmt(pyRes.zMomentDecay, 1) + " ft" : "\u2014",
      I.pileType === "hpile" ? null : [" \u00b7 M at casing tip ", fmt(pyRes.Mtip_kft, 1), " kip\u00b7ft"], " \u00b7 pile modeled full length ", fmt(pyRes.L_ft, 0), " ft (unrestrained toe)"),
    // ---- Geotechnical depth to fixity (REFERENCE ONLY) ----
    ok && /*#__PURE__*/React.createElement("div", { className: "rounded-sm border p-2 mb-3", style: { borderColor: "#cbd5e1", background: "#f8fafc" } },
      /*#__PURE__*/React.createElement("div", { className: "flex items-baseline justify-between gap-2 mb-1" },
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech uppercase tracking-wider", style: { color: "#14304a" } },
          "Geotechnical depth to fixity"),
        /*#__PURE__*/React.createElement("div", { className: "text-[8px] font-mono-tech uppercase tracking-wider px-1.5 py-0.5 rounded-sm", style: { background: "rgba(20,48,74,0.10)", color: "#14304a" } },
          "reference only")),
      pyRes.zFix2 != null
        ? /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[13px] mb-1", style: { color: "#14304a" } },
            /*#__PURE__*/React.createElement("b", null, "z", /*#__PURE__*/React.createElement("sub", null, "fix"), " = ", fmt(pyRes.zFix2, 1), " ft"),
            /*#__PURE__*/React.createElement("span", { className: "text-[9.5px] text-slate-500" },
              pyRes.MmaxAboveGrade
                ? " below mudline \u00b7 first moment reversal (zero crossing) below the largest below-grade moment (M\u2098\u2090\u2093 falls in the stickup, so the search runs over the embedded length only)"
                : [" below mudline \u00b7 first moment reversal (zero crossing) below M", /*#__PURE__*/React.createElement("sub", { key: "s" }, "max"), " @ ", fmt(pyRes.zMmax, 1), " ft"],
              (() => { const zw = pyZfixWords(pyRes, I); return zw && zw.nth ? " \u00b7 here " + zw.nth : null; })()))
        : /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[10px] text-slate-500 mb-1" },
            "\u2014 the moment does not reverse below M", /*#__PURE__*/React.createElement("sub", null, "max"),
            ", so there is no z_fix. (Short or very stiff pile, or a moment diagram that decays without changing sign.)"),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 leading-snug pdNL" }, pdNL(
        "This is the depth that reproduces the correct above-grade moment in an equivalent fixed-base model — the conventional geotechnical “depth to fixity.”", [
        ["What it is:", "a ", /*#__PURE__*/React.createElement("b", null, "moment-diagram"), " measure."],
        ["Use:", /*#__PURE__*/React.createElement("b", null, "It is NOT used in the buckling check or any other structural calculation"), " and is reported here for reference."],
        ["Buckling", "requires a ", /*#__PURE__*/React.createElement("b", null, "stiffness"),
        " equivalence (Davisson closed form, deflection-matched cantilever, or nonlinear P-crit), which generally gives a much shorter fixity depth — see the Buckling module. Using this value as a buckling effective length would substantially understate the critical load."],
        pyRes.mzCrossings && pyRes.mzCrossings.length > 1
          ? ["Deeper crossings", "at " + pyRes.mzCrossings.slice(1).map(c => fmt(c, 1)).join(", ") + " ft are second-order tail oscillations and are not the fixity depth."]
          : null])),
      /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 leading-snug mt-1" },
        "From the nonlinear p-y moment profile. Crossings whose preceding moment lobe is under 2% of |M",
        /*#__PURE__*/React.createElement("sub", null, "max"), "| are ignored so numerical tail-ringing is not mistaken for a reversal; the depth is linearly interpolated between solver nodes."))),
    /*#__PURE__*/React.createElement("div", { className: "space-y-6" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", {
          className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200"
        }, "Step 3 · Stiffness & soil model"),
        /*#__PURE__*/React.createElement("div", { className: "lg:max-w-md" },
        // EI basis. UI FIX: the micropile EI choices (fiber M-phi, composite casing+grout,
        // AASHTO EIeff, casing only) were shown in H-pile mode too, where buildPySetup
        // ignores them and always uses the constant steel EI of the selected axis.
        I.pileType === "hpile"
          ? /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-500 leading-snug mb-3" },
              /*#__PURE__*/React.createElement("b", null, "Section stiffness EI (H-pile): "), "constant steel EI of the selected bending axis (E\u00b7I", ((pyRes && pyRes.hpAx) || I.hpAxis) === "weak" ? "y" : "x", pyRes && pyRes.hpAx ? "; F39: the axis the governing Group-row solve bends, H-pile web direction set" : "", "), linear-elastic to yield \u2014 no cracking or moment-curvature softening applies to a steel H-section. The micropile EI options do not apply.")
          : /*#__PURE__*/React.createElement(React.Fragment, null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Section stiffness EI"),
        /*#__PURE__*/React.createElement("label", { className: "flex items-start gap-1.5 text-[9.5px] mb-1.5 cursor-pointer" },
          /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.pyEIvar, onChange: e => set('pyEIvar', e.target.checked) }),
          /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "Nonlinear moment-curvature EI"), " — fiber-section M-φ (both sections, axial-dependent), EI softens along the pile as the section cracks; LPILE-style."),),
        ok && pyRes.eiVar && pyRes.mphi && /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] font-mono-tech rounded-sm p-1.5 mb-2", style: { background: pyRes.cracked ? "rgba(178,98,46,0.10)" : "rgba(47,111,62,0.06)", color: "#14304a" } },
          "EI₀ cased ", fmt(pyRes.mphi.EI0 / 1e6, 2), "×10⁶ · uncased ", fmt(pyRes.mphi.EI0u / 1e6, 2), "×10⁶ kip·in² · M", /*#__PURE__*/React.createElement("sub", null, "cr"), " ≈ ", fmt(pyRes.Mcr_kft, 1), " kip·ft",
          pyRes.cracked
            ? /*#__PURE__*/React.createElement("div", { style: { color: "#8a5a1f" } }, "⚠ M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(pyRes.Mmax_kft, 1), " > M", /*#__PURE__*/React.createElement("sub", null, "cr"), " — section cracks over part of the length; EI reduced accordingly (secant at M", /*#__PURE__*/React.createElement("sub", null, "max"), " ≈ ", fmt(pyRes.EIatMmax / 1e6, 2), "×10⁶).")
            : /*#__PURE__*/React.createElement("div", null, "✓ M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(pyRes.Mmax_kft, 1), " < M", /*#__PURE__*/React.createElement("sub", null, "cr"), " — section uncracked; elastic EI governs throughout.")),
        I.pyEIvar && /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-1.5" }, "Concrete model validated against the LPILE 2022 M-φ tables for this project (σ = f′c[2x−x²], ε₀ = 1.7f′c/Ec, fr = 7.5√f′c): initial EI within 3%, cracked-range moments within ~1%. Basis options below apply only when this is off:"),
        bases.map(b => /*#__PURE__*/React.createElement("label", { key: b.id, className: "flex items-start gap-1.5 text-[9.5px] mb-1 " + (I.pyEIvar ? "opacity-40" : "cursor-pointer") },
          /*#__PURE__*/React.createElement("input", { type: "radio", name: "pyeib", disabled: !!I.pyEIvar, checked: I.pyEIBasis === b.id, onChange: () => set('pyEIBasis', b.id) }),
          /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, b.lbl), " \u2014 ", fmt(b.val / 1e6, 2), "\u00d710\u2076 kip\u00b7in\u00b2 ",
            /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(", b.note, ")")))),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-3" },
          "Uncased zone below the casing tip uses grout+bar EI = ", fmt(EI_uncased_kipin2 / 1e6, 2), "\u00d710\u2076 kip\u00b7in\u00b2. Composite EI is valid while the section is uncracked; LPILE-style moment-curvature softening is not modeled \u2014 if M", /*#__PURE__*/React.createElement("sub", null, "max"), " approaches the cracking moment, prefer the AASHTO EIeff basis (6.9.6.3.2).")),
        // loads/head row
        /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-2" },
          /*#__PURE__*/React.createElement(Field, { label: "Lateral load", unit: "kip", sub: "⇐ active load case", value: I.Plat, onChange: v => setLoad('Plat', isNaN(v) ? 0 : v) }),
          /*#__PURE__*/React.createElement(GeoMirror, { label: "Stickup", val: I.solverFree, unit: "ft" }),
          /*#__PURE__*/React.createElement(Field, { label: "Head moment", unit: "kip\u00b7ft", sub: I.solverHead === "fixed" ? "ignored (fixed head)" : "⇐ active load case", value: I.pyMhead, onChange: v => setLoad('Mhead', isNaN(v) ? 0 : v) }),
          /*#__PURE__*/React.createElement("div", { className: "col-span-2" },   // PDRL: p- / y-multiplier are entered in the input rail
            /*#__PURE__*/React.createElement(InputsUsed, { tab: "soil", setTab: setRailTab, panelTitle: "Lateral analysis",
              items: [["p-multiplier", groupPmAutoOn(I) ? "not used (per row: row f\u2098 \u00d7 modifier, Module 11)" : fmt(I.pyPM, 2), ""], ["y-multiplier", fmt(I.pyYM, 2), ""]] }))),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-2" },
          "Axial thrust Q = STL = ", fmt(I.STL, 0), " kip is carried in the governing equation (P-\u0394 native). Reese sand is validated against LPILE 2026, static and cyclic; the soft-clay cyclic form is not.",
          I.solverFree < 0 ? /*#__PURE__*/React.createElement("span", { style: { color: "#8a5a1f" } }, " Head is ", fmt(Math.abs(I.solverFree), 1), " ft below grade (buried cap): soil credited from the head down; cap passive resistance not included \u2014 reduce top-layer f\u2098 if backfill is non-structural.") : ""),
        // layer table -> Soil Profile Workspace
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Soil profile (below grade)"),
        /*#__PURE__*/React.createElement("button", { onClick: openSoilModal,
          className: "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition mb-1" },
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[10px] tracking-wider" }, "◈ SOIL PROFILE \u2192 Soil profile tab"),
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9px] text-slate-500" }, (Array.isArray(I.soilLayers) ? I.soilLayers.length : 0), " layer", (Array.isArray(I.soilLayers) && I.soilLayers.length === 1) ? "" : "s", " · edit")),
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] font-mono-tech text-slate-400 leading-snug mb-1" },
          (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)).map((ly, i) => {
            const tlabel = ly.type === "clay" ? "soft clay" : ly.type === "stiffclay" ? "stiff clay" : ly.type === "weakrock" ? "weak rock" : "sand";
            return /*#__PURE__*/React.createElement("div", { key: i }, "• ", fmt(ly.topDepth || 0, 0), " ft ↓ ", tlabel);
          })))),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", {
          className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200"
        }, "Step 4 · Response profiles & diagnostics"),
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 leading-snug mb-2 pdNL" }, pdNL(["The response graphs of this solve are on the ", /*#__PURE__*/React.createElement("b", { key: "b" }, "Lateral graphs"), " output tab:"], [
          ["Graphs:", "deflection, moment and shear vs depth (Figure F-1), the moment profiles of all cases (F-2), the p-y curves (F-3), soil reaction and mobilization, pushover, moment–curvature, P–M interaction and EI along the pile."],
          ["M", /*#__PURE__*/React.createElement("sub", null, "max"), " (the design moment for the structural checks) is the peak of the moment profile."]])),
        /*#__PURE__*/React.createElement(LatGraphsLinks, { ids: ["dmv", "mcases", "py", "soil", "stiff"] }),
        /*#__PURE__*/React.createElement("div", { className: "mt-3" },
          /*#__PURE__*/React.createElement(DerivLine, { label: "Governing equation", tex: "(EI(z)\\,y'')'' + Q\\,y'' + E_s(y,z)\\,y = 0" }),
          /*#__PURE__*/React.createElement(DerivLine, { label: "Models", tex: "\\text{Reese et al. (1974) sand; Matlock (1970); Welch \\& Reese (1972)}" }),
          /*#__PURE__*/React.createElement(DerivLine, { label: "Layering", tex: "\\text{Georgiadis (1983) equivalent depth}" }),
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-2 leading-snug pdNL" }, pdNL(
            "Nonlinear p-y finite-difference solve:", [["Method:", "secant-stiffness iteration, incremental load steps, axial thrust in the stiffness (second-order)."],
            ["Benchmark:", "benchmarked against an LPILE 2022 project run (Reese sand over Matlock clay, 85 kip thrust): head deflection 100.1%, M", /*#__PURE__*/React.createElement("sub", null, "max"), " 100.2% of LPILE."]], { act: ["Verify final design against a project-specific LPILE analysis before sealing."] })))))
  );
}

function LayerTable({
  I,
  set
}) {
  const layers = Array.isArray(I.soilLayers) ? I.soilLayers : [];
  const update = (idx, patch) => {
    const next = layers.map((L, i) => i === idx ? {
      ...L,
      ...patch
    } : L);
    set('soilLayers', next);
  };
  const addLayer = () => {
    const last = layers[layers.length - 1] || {
      topDepth: 0
    };
    const next = [...layers, {
      topDepth: (last.topDepth || 0) + 10,
      type: "sand",
      nh: 60,
      kh: 150
    }];
    set('soilLayers', next);
  };
  const removeLayer = idx => {
    if (layers.length <= 1) return;
    set('soilLayers', layers.filter((_, i) => i !== idx));
  };
  const sorted = [...layers].map((L, i) => ({
    ...L,
    _i: i
  })).sort((a, b) => a.topDepth - b.topDepth);
  const cellInput = "font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white w-full";
  return /*#__PURE__*/React.createElement("div", {
    className: "rounded-sm border border-slate-200 p-2.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider"
  }, "Soil layers (top-down)"), /*#__PURE__*/React.createElement("button", {
    onClick: addLayer,
    className: "text-[11px] font-mono-tech px-2 py-1 rounded-sm bg-[var(--blueprint2)] text-white"
  }, "+ layer")), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-[auto_1fr_1fr_auto] gap-1.5 items-center text-[10px] font-mono-tech text-slate-400 mb-1"
  }, /*#__PURE__*/React.createElement("span", null, "Top, ft"), /*#__PURE__*/React.createElement("span", null, "Type"), /*#__PURE__*/React.createElement("span", null, "n_h / k_h"), /*#__PURE__*/React.createElement("span", null)), sorted.map(L => /*#__PURE__*/React.createElement("div", {
    key: L._i,
    className: "grid grid-cols-[auto_1fr_1fr_auto] gap-1.5 items-center mb-1.5"
  }, /*#__PURE__*/React.createElement(PdNumIn, {
    type: "number",
    value: L.topDepth,
    ck: "soilLayers." + L._i + ".topDepth",
    onChange: e => update(L._i, {
      topDepth: parseFloat(e.target.value) || 0
    }),
    className: cellInput + " w-[60px]",
    disabled: L._i === 0 && L.topDepth === 0 && sorted[0]._i === L._i && L.topDepth === 0
  }), /*#__PURE__*/React.createElement("select", {
    value: L.type,
    onChange: e => update(L._i, {
      type: e.target.value
    }),
    className: cellInput
  }, /*#__PURE__*/React.createElement("option", {
    value: "sand"
  }, "sand (n_h·z)"), /*#__PURE__*/React.createElement("option", {
    value: "clay"
  }, "clay (k_h)")), L.type === "sand" ? /*#__PURE__*/React.createElement(PdNumIn, {
    type: "number",
    value: L.nh,
    ck: "soilLayers." + L._i + ".nh",
    onChange: e => update(L._i, {
      nh: parseFloat(e.target.value) || 0
    }),
    className: cellInput,
    title: "n_h (kip/ft³)"
  }) : /*#__PURE__*/React.createElement(PdNumIn, {
    type: "number",
    value: L.kh,
    ck: "soilLayers." + L._i + ".kh",
    onChange: e => update(L._i, {
      kh: parseFloat(e.target.value) || 0
    }),
    className: cellInput,
    title: "k_h (kip/ft²)"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => removeLayer(L._i),
    disabled: layers.length <= 1,
    className: "text-[12px] px-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30",
    title: "remove"
  }, "✕"))), /*#__PURE__*/React.createElement("p", {
    className: "text-[9px] text-slate-400 mt-1 leading-snug"
  }, "Each layer runs from its top depth to the next layer's top (last layer extends to the analysis depth). Sand uses Es = n_h·z with z from the ground surface; clay uses constant k_h. First layer top is the mudline (0)."), /*#__PURE__*/React.createElement(LayerStrip, {
    layers: sorted
  }));
}

// Small visual depth-profile strip
function LayerStrip({
  layers
}) {
  if (!layers || !layers.length) return null;
  const maxD = Math.max(30, (layers[layers.length - 1].topDepth || 0) + 12);
  const pal = ["#cfe0ec", "#b6cfe0", "#9dbcd2", "#84a9c4", "#6b96b6"];
  return /*#__PURE__*/React.createElement("div", {
    className: "flex mt-2 rounded-sm overflow-hidden border border-slate-200",
    style: {
      height: "54px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col justify-between text-[8px] font-mono-tech text-slate-400 pr-1 py-0.5",
    style: {
      minWidth: "22px"
    }
  }, /*#__PURE__*/React.createElement("span", null, "0"), /*#__PURE__*/React.createElement("span", null, fmt(maxD, 0), "ft")), /*#__PURE__*/React.createElement("div", {
    className: "relative flex-1"
  }, layers.map((L, i) => {
    const top = L.topDepth / maxD * 100;
    const bot = i < layers.length - 1 ? layers[i + 1].topDepth / maxD * 100 : 100;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      className: "absolute left-0 right-0 flex items-center px-1.5 text-[8px] font-mono-tech text-slate-600",
      style: {
        top: `${top}%`,
        height: `${bot - top}%`,
        background: pal[i % pal.length],
        borderTop: i ? "1px solid #fff" : "none"
      }
    }, L.type === "sand" ? `sand n_h=${fmt(L.nh, 0)}` : `clay k_h=${fmt(L.kh, 0)}`);
  })));
}
