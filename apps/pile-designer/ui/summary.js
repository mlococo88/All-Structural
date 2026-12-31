/* apps/pile-designer/ui/summary.js — summary of checks: rows, left column, summary card. */
/* PDSP (2026-11-08): the Summary-of-checks rows, built once for the Summary tab card and the left summary column
   (moved unchanged out of UtilizationDashboard; display only). Sorted governing (highest D/C) first. */
function pdUtilRows(r, I) {
  const isHP = I.pileType === "hpile";
  const isIAB = I.pileType === "iab";
  const raw = isIAB ? (() => {
    const b = r.iab;
    if (!b) return [];
    const out = [];
    // capacity: demand vs Pu (DCR already = demand/Pu)
    out.push(["Simplified Pu (gravity)", b.Pu, b.demand, b.cap_pass, "MassDOT 3.10.11"]);
    // eligibility as a pass/fail row (D/C 0 if ok, 2 if not, to sort red when failing)
    out.push(["Simplified-Method eligibility", 1.0, b.simplifiedApplies ? 0.2 : 2.0, b.simplifiedApplies, "3.10.11.1"]);
    if (b.lenChk) out.push(["Pile length (required \u2264 designed)", b.lenChk.des, b.lenChk.req, b.lenChk.pass, "3.10.11.2"]);   // PDA-IAB2
    if (b.tier2) out.push(["Tier 2 \u2014 \u03b4\u1d1b interaction", 1.0, b.tier2.interaction_gov, b.tier2.t2_pass, "3.10.11.3"]);
    if (b.geo) {   // PDA-IAB: Module 13
      out.push(["Geotech axial (tip+skin)", b.geo.phiRn_comp, b.geo.STL, b.geo.comp_pass, "10.7.3.8.6"]);
      if (b.geo.drive && b.geo.drive.minPen) out.push(["Geotech minimum penetration", b.geo.drive.minPen.toeNow, b.geo.drive.minPen.zMin, b.geo.drive.minPen.pass, "10.7.6"]);
    }
    return out;
  })() : isHP ? (() => {
    const g = r.hpileGeo, hs = r.hpileStruct;
    if (!g || !hs) return [];
    const out = [];
    // Geotechnical
    out.push(["Geotech axial (tip+skin)", g.phiRn_comp, g.STL, g.comp_pass, "10.7.3.8.6"]);
    if (g.enableTension) out.push(["Geotech uplift", g.phiRn_up, g.Tu, g.up_pass, "10.5.5.2.3"]);
    // Structural axial — resolve pcrit if needed handled at pass level; show when capacity known
    if (hs.phiPn_axial != null) out.push(["Struct axial", hs.phiPn_axial, hs.STL, hs.axial_pass, "6.9.4.1"]);
    if (hs.drag) out.push(["Axial + drag load", hs.drag.phiPo, hs.drag.Pu, hs.drag.pass, "3.11.8"]);
    // Flexure
    out.push(["Flexure", hs.phiMn, hs.Mu, hs.flex_pass, "6.12"]);
    // Combined (normalized interaction) — only when resolved
    if (hs.comb_ratio != null) out.push(["Combined (interaction)", 1.0, hs.comb_ratio, hs.comb_pass2, "6.9.2.2.1"]);
    // Shear
    out.push(["Shear", hs.phiVn, hs.Vu, hs.shear_pass, "6.10.9"]);
    // Tension
    if (hs.enableTension) out.push(["Struct tension", hs.phiPn_tension, hs.Tu, hs.strTension_pass, "6.8"]);
    out.push(...pdXRows(r, "dash"));
    // Shared: stability + group
    if (r.stability && r.stability.checked) {
      const unstable = r.stability.unstable;
      out.push(["Combined-load stability", unstable ? I.STL * 0.5 : I.STL, unstable ? I.STL : I.STL * 0.4, r.stability.pass, "6.9.4 / p-y"]);
    }
    grpRows(r, I).forEach(row => out.push(row));
    return out;
  })() : [
    ["Geotech bond", r.geo.phiPn_geo, r.geo.demand, r.geo.pass, "10.9.3.5"],
    ["Axial — cased", r.axial.phiRn_cased, I.STL, r.axial.cased_pass, "10.9.3.10"],
    ["Axial — uncased", r.axial.phiRn_ucased, r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, r.axial.ucased_pass, "10.9.3.10"],   // PDA-D8: STL - P_t
    ["Casing flexure", r.flex.phiMn, r.flex.Mmax, r.flex.pass, "6.12.2.2.3"],
    ["Combined (casing)", 1.0, r.comb.interaction, r.comb.pass, "6.9.2.2"],
    ...(r.cfst.enable && r.cfst.qualifies ? [
      ["Combined (CFST axial)", r.cfst.Pr_cfst, r.cfst.Pu_cfst, r.cfst.cfst_axial_pass, "6.9.6.3"],
      ["Combined (CFST P-M)", 1.0, r.cfst.pmInteraction != null ? r.cfst.pmInteraction : (r.cfst.Mmax / Math.max(r.cfst.Mr_cfst, 1e-6)), r.cfst.cfst_pm_pass, "6.9.6.3"]
    ] : []),
    ["Head bearing", r.bearing.phiPn, I.STL, r.bearing.pass, "5.6.5"],
    ["Punching shear", r.punch.phiVn, I.STL, r.punch.pass, "5.12.8.6.3"],
    ...(r.tension.enable ? [
      ["Uplift (geo)", r.tension.phiPn_up, r.tension.Tu, r.tension.geoUp_pass, "10.5.5.2.5"],
      ["Tension (struct)", r.tension.phiPn_tension_total, r.tension.Tu, r.tension.strUp_pass, "10.9.3.10"]
    ] : []),
    ...(r.buckling.enable ? [["Buckling", r.buckling.phiPn_buck, I.STL, r.buckling.buck_pass, "6.9.4"]] : []),
    ...(r.stability && r.stability.checked ? [(() => {
      // Combined-loading stability: binary from the p-y run. When unstable, show a
      // D/C > 1 so it renders red and sorts to governing; when stable, a low D/C.
      // If a nonlinear Pcr has been computed elsewhere it would refine this, but the
      // always-on signal (non-convergence / fold-back) is what drives the flag.
      const unstable = r.stability.unstable;
      const cap = unstable ? I.STL * 0.5 : I.STL;   // unstable => demand/cap = 2.0 (red, governing)
      const dem = unstable ? I.STL : I.STL * 0.4;   // stable => 0.4 (green, low)
      return ["Combined-load stability", cap, dem, r.stability.pass, "6.9.4 / p-y"];
    })()] : []),
    ...(r.geoChecks ? [["Uncased flexure", r.geoChecks.phiMn_uncased, r.geoChecks.M_belowTip, r.geoChecks.uncasedFlex_pass, "10.9 / FHWA"],
      ...(r.geoChecks.uncPM_c != null ? [["Uncased compression + flexure", 1.0, r.geoChecks.uncPM_c, !!r.geoChecks.uncPM_pass || r.geoChecks.uncPM_c <= 1.0, "10.9.3.10.1"]] : []),   // PDUI: were only in Module G and the report
      ...(r.geoChecks.uncPM_t != null ? [["Uncased tension + flexure", 1.0, r.geoChecks.uncPM_t, r.geoChecks.uncPM_t <= 1.0, "10.9.3.10.1"]] : [])] : []),
    ...pdXRows(r, "dash"),
    ...(grpRows(r, I))
  ];
  const rows = raw.map(([label, cap, dem, pass, code]) => {
    // F22 (O33): no converged p-y solution -> the lateral rows have no valid D/C; they
    // show NG and sort as governing (like the stability row), not a ratio of the fallback moment
    if (r.lateralNoConv && !isIAB && PY_LAT_ROW.test(label)) return { label, dcr: 2.0, pass: false, code, cap, dem, isStab: false, nc: true };
    // F48 (O16): a check with zero capacity and a demand reads "capacity 0 \u2014 NG" and sorts as
    // governing, not as a 0.00 ratio (e.g. H-pile static capacity with no SPT N60 entered)
    if (!(cap > 0) && Math.abs(dem) > 0 && !pass) return { label, dcr: 2.0, pass: false, code, cap, dem, isStab: false, zeroCap: true };
    const dcr = cap > 0 ? Math.abs(dem) / cap : 0;
    return { label, dcr, pass, code, cap, dem, isStab: label === "Combined-load stability", isElig: isIAB && label === IAB_ELIG_LBL };
  }).filter(x => isFinite(x.dcr));
  // sort governing (highest DCR) first
  rows.sort((a, b) => b.dcr - a.dcr);
  return rows.concat(pdOtherNG(r, I, rows));
}
/* PDUI (2026-12-24): the checks that have no D/C (code limits, detailing, driving, load tests) are added after the D/C rows when they are NOT satisfied,
   so the check summary and the bar above agree. Before: the bar said "3 checks not satisfied" and the summary "1 NG". Display only. */
function pdOtherNG(r, I, rows) {
  const out = [], put = (label, to, txt, code) => out.push({ label, dcr: 2, pass: false, code, cap: 0, dem: 0, isLim: true, to, txt: txt || "not satisfied" });
  if (r.allPass) return out;
  if (I.pileType === "micropile") {
    gcSummaryRows(r, false).filter(x => !x[4] && !/^Uncased combined/.test(x[0])).forEach(x => put(x[0].replace(/^Code limit \u2014 /, "").replace(/ \(detailing rule.*$/, "").replace(/^./, c => c.toUpperCase()), "module-G", x[2] ? "provided " + fmt(x[1], 1) + " " + x[2] + ", required " + fmt(x[3], 1) + " " + x[2] : "", x[5]));
    if (r.tests && !(r.tests.verf_pass && r.tests.proof_pass)) put("Load tests", "module-08", "", "10.9.3.5.4");
    if (r.casingExt && r.casingExt.pass === false) put("Casing past the active depth", "module-02", "", "");
    if (r.buckling && r.buckling.enable && !r.buckling.slender_ok) put("Slenderness KL/r", "module-10", fmt(r.buckling.slender_b, 0) + ", limit 120", "6.9.3");   // PDKL
    if (r.headFix && r.headFix.warn) put("Head fixity embedment", "module-02", "provided " + fmt(r.headFix.capEmbed_in, 1) + " in, required " + fmt(r.headFix.embedReq_in, 1) + " in", "detailing");   // PDKL
  } else if (I.pileType === "hpile") {
    if (r.hpileGeo && r.hpileGeo.drive && !r.hpileGeo.drive.pass) put("Driving", "module-01", "", "10.7.8");
    if (r.hpileHeadFix && !r.hpileHeadFix.pass) put("Head fixity embedment", "module-06", r.hpileHeadFix.embedReq_in != null ? "provided " + fmt(r.hpileHeadFix.capEmbed_in, 1) + " in, required " + fmt(r.hpileHeadFix.embedReq_in, 1) + " in" : "", "detailing");
    if (r.hpileDetail && !r.hpileDetail.pass) { const d = r.hpileDetail, f = [d.embed && !d.embed.pass && "embedment", d.spacing && !d.spacing.pass && "spacing", d.edge && !d.edge.pass && "edge distance"].filter(Boolean); put("Pile detailing", "module-06a", f.length ? f.join(", ") + " not satisfied" : "", "10.7.1.2"); }
    if (r.hpileStruct && r.hpileStruct.KLr_ok === false) put("Slenderness KL/r", "module-03", "above the limit", "6.9.3");
  }
  if (!out.length && !rows.some(x => !x.pass)) put("Other check", null, "see the module status", "");
  return out;
}
/* PDSP (2026-11-08, engineer: the summary cards in a left summary panel, as Retaining Wall / Spread Footing / Light Pole /
   Shear and Moment Diagrams): from 1200 px wide a left column of compact check chips (name, D/C or value, PASS / FAIL), the
   rows of the Summary tab card (pdUtilRows, same order and values). A click opens and scrolls to the module that works the
   value (jumpToModule, as the card's rows). « shrinks it to a 42 px strip; the state is the per-browser UI key
   pd_dashCollapsed_v1 ('1' = shrunk; not in the project, the autosave or the export). Below 1200 px it is not shown
   (CSS), so tablet and phone layouts are unchanged. Display only. */
const PDSP_KEY = "pd_dashCollapsed_v1";
function pdspRead() { try { return window.localStorage.getItem(PDSP_KEY) === "1"; } catch (e) { return false; } }
/* PDLY (2026-12-31): the overall result, from the check rows, for the check summary column and the Summary tab card. max = the largest D/C of
   the rows that have one (a stability, no-convergence, capacity 0, eligibility or limit row has none); gov = the first row not satisfied
   (rows are sorted by D/C), or the highest D/C when all are satisfied. */
const pdRowHasDc = x => !(x.isStab || x.nc || x.zeroCap || x.isElig || x.isLim);
function pdVerdict(rows, r) {
  const nNG = rows.filter(x => !x.pass).length, dc = rows.filter(pdRowHasDc).map(x => x.dcr);
  return { fail: nNG > 0 || !r.allPass, nNG, nOK: rows.length - nNG, max: dc.length ? Math.max(...dc) : null, gov: rows.find(x => !x.pass) || rows[0] || null };
}
const pdRowVal = x => pdRowHasDc(x) ? fmt(x.dcr, 2) : x.zeroCap ? "cap 0 \u2014 NG" : x.pass ? "OK" : "NG";
function PdDashCol({ r, I, pyRes, caseLabel, coll, setColl, negBlk, negErr }) {
  const e = React.createElement, cls = "pdsp-col no-print" + (coll ? " is-coll" : "");
  const tgl = e("button", { type: "button", id: "pdDashTgl", "aria-controls": "pdDash", "aria-expanded": coll ? "false" : "true",
    title: coll ? "Show the check summary" : "Hide the check summary",
    onClick: () => { const v = !coll; setColl(v); try { window.localStorage.setItem(PDSP_KEY, v ? "1" : "0"); } catch (x) {} } }, coll ? "»" : "«");
  const head = kids => e("div", { className: "pdsp-head" }, tgl, e("h2", { className: "pdsp-ttl" }, "Check summary"), e("span", { className: "pdsp-cnts" }, kids));
  if (negBlk) return e("aside", { id: "pdDashCol", className: cls, "aria-label": "Check summary" },   // PDNB: withheld
    head(e("span", { className: "pdsp-cnt is-ng" }, pdNegHead(negErr).toLowerCase())),
    e("div", { className: "pdsp-verd" }, e("b", { className: "is-ng" }, pdNegHead(negErr).toUpperCase()), " results withheld"));
  const rows = pdUtilRows(r, I), v = pdVerdict(rows, r);
  const dw = (I.pileType !== "iab" && I.lateralSource === "py" && pyRes && pyRes.ok) ? pyDeflWarnOfRes(pyRes, I) : null, nW = dw && dw.warn ? 1 : 0;
  const target = x => x.to || moduleForCheck(x.label, I.pileType);
  const chip = (x, i) => {
    const t = target(x);
    return e(t ? "button" : "div", { key: i, type: t ? "button" : undefined, className: "pdsp-chip " + (x.pass ? "is-ok" : "is-ng"), onClick: t ? () => jumpToModule(t) : undefined,
      title: x.label + (x.isLim ? ": " + x.txt : "") + (x.code ? " · " + x.code : "") + (t ? " — show the full calculation" : "") },
      e("span", { className: "pdsp-n" }, x.label), e("span", { className: "pdsp-v" }, pdRowVal(x)), e("span", { className: "pdsp-s" }, x.pass ? "PASS" : "FAIL"));
  };
  const g = v.gov, gt = g && target(g), gTxt = g && g.label + (pdRowHasDc(g) ? ": D/C " + fmt(g.dcr, 2) : ": " + (g.isLim ? g.txt : g.isElig ? iabEligText(I, g.pass) : pdRowVal(g)));
  return e("aside", { id: "pdDashCol", className: cls, "aria-label": "Check summary" },
    head([v.nNG ? e("span", { key: "f", className: "pdsp-cnt is-ng" }, v.nNG + " FAIL") : null, nW ? e("span", { key: "w", className: "pdsp-cnt is-warn" }, nW + " WARN") : null,
      e("span", { key: "p", className: "pdsp-cnt is-ok" }, v.nOK + " PASS")]),
    e("div", { className: "pdsp-verd", role: "status" }, e("b", { className: v.fail ? "is-ng" : "is-ok" }, v.fail ? "FAIL" : "PASS"), v.max != null ? " \u00b7 max D/C " + fmt(v.max, 2) : ""),
    g ? e("div", { className: "pdsp-gov" }, "Governing: ", gt ? e("button", { type: "button", onClick: () => jumpToModule(gt), title: "Show the full calculation" }, gTxt) : gTxt) : null,
    caseLabel ? e("div", { className: "pdsp-sub", title: "Every result on this page is for the active load case" }, "Active case: ", e("b", null, caseLabel)) : null,
    e("div", { id: "pdDash" },
      nW ? e("button", { type: "button", className: "pdsp-chip is-warn", onClick: () => jumpToModule("module-02"), title: "Large head deflection (warning only, not a check) — show Module 02" },
        e("span", { className: "pdsp-n" }, "Head deflection"), e("span", { className: "pdsp-v" }, fmt(dw.yD, 2) + " D"), e("span", { className: "pdsp-s" }, "WARN")) : null,
      rows.length ? rows.map(chip) : e("div", { className: "pdsp-sub" }, "No checks."),
      e("div", { className: "pdsp-note" }, "Each line: demand \u00f7 capacity for the active case (OK \u2264 1.0). Click it for the full calculation.")));
}
function UtilizationDashboard({ r, I, pyRes }) {
  // Build demand/capacity ratios from the same data the report uses.
  // rows: [label, capacity, unit, demand, pass, code]. For most, DCR = demand/capacity.
  // Two are already-normalized ratios (interaction), handled explicitly.
  const isIAB = I.pileType === "iab";
  const rows = pdUtilRows(r, I);   // PDSP
  const gov = pdVerdict(rows, r).gov;   // PDLY: the same governing check as the check summary column
  const barColor = d => d > 1.0 ? "#b23b3b" : d > 0.85 ? "#c9622e" : d > 0.6 ? "#8a6d1f" : "#2f6f3e";
  return /*#__PURE__*/React.createElement("div", { className: "bg-white rounded-md border border-slate-200 card-sh p-3", "data-otab-fixed": "summary" },
    /*#__PURE__*/React.createElement("div", { className: "flex items-baseline justify-between mb-2" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider" }, "Summary of checks · demand / capacity"),
      gov && /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech", style: { color: barColor(gov.dcr) } },
        "governs: ", /*#__PURE__*/React.createElement("b", null, gov.label), gov.isStab ? (gov.pass ? " \u00b7 stable" : " \u00b7 UNSTABLE") : gov.nc ? " \u00b7 p-y did not converge" : gov.zeroCap ? " \u00b7 capacity 0 \u2014 NG" : gov.isElig ? " \u00b7 " + iabEligText(I, gov.pass) : gov.isLim ? " \u00b7 " + gov.txt : " @ " + fmt(gov.dcr, 2))),
    // F25 (O37): large head-deflection warning (amber, warning only; not a row, no D/C)
    (() => {
      const w = (!isIAB && I.lateralSource === "py" && pyRes && pyRes.ok) ? pyDeflWarnOfRes(pyRes, I) : null;
      return (w && w.warn) ? /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => jumpToModule("module-02"), title: "Show Module 02",
        className: "pd-defl-warn w-full text-left rounded-sm border px-2 py-1 mb-2 text-[9.5px] font-mono-tech leading-snug", style: { borderColor: "#b7791f", background: "rgba(183,121,31,0.10)", color: "#7a4d15" } },
        "\u26a0 Warning \u2014 ", pyDeflWarnText(w), ". Warning only, not a check (no D/C row). Module 02 \u2192") : null;
    })(),
    /*#__PURE__*/React.createElement("div", { className: "space-y-1" }, rows.map((x, i) => {
      const pct = Math.min(x.dcr, 1.35) / 1.35 * 100;
      // UI: each row is a button that jumps to the module holding the full
      // calculation; the AASHTO/agency article is shown at the right.
      const target = x.to || moduleForCheck(x.label, I.pileType);
      return /*#__PURE__*/React.createElement(target ? "button" : "div", {
        key: i, type: target ? "button" : undefined,
        onClick: target ? () => jumpToModule(target) : undefined,
        title: target ? "Show the full calculation" : undefined,
        "aria-label": target ? (x.label + (x.isElig ? ": " + iabEligText(I, x.pass) : x.isLim ? ": " + x.txt : ", D/C " + (x.isStab ? (x.pass ? "stable" : "unstable") : x.nc ? "not available, p-y did not converge" : x.zeroCap ? "not available, capacity 0" : fmt(x.dcr, 2))) + ", " + (x.pass ? "OK" : "not satisfied") + ". Show calculation.") : undefined,
        className: "util-row w-full flex items-center gap-2 text-left rounded-sm " + (target ? "hover:bg-slate-50 cursor-pointer" : "") },
        /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 text-right", style: { width: "168px", flexShrink: 0 } }, x.label),
        x.isElig || x.isLim ? /*#__PURE__*/React.createElement("div", { className: "pd-elig flex-1 text-[9.5px] font-mono-tech leading-tight", style: { color: x.pass ? "#2f6f3e" : "#b23b3b" } }, x.isLim ? x.txt : iabEligText(I, x.pass)) :
        /*#__PURE__*/React.createElement("div", { className: "relative flex-1 h-3.5 rounded-sm overflow-hidden", style: { background: "#eef2f6" } },
          /*#__PURE__*/React.createElement("div", { style: { position: "absolute", left: 0, top: 0, bottom: 0, width: pct + "%", background: barColor(x.dcr), opacity: 0.85 } }),
          /*#__PURE__*/React.createElement("div", { style: { position: "absolute", left: (1/1.35*100) + "%", top: 0, bottom: 0, width: "1px", background: "#334", opacity: 0.5 } })),
        /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] font-mono-tech text-right", style: { width: x.zeroCap ? "auto" : "34px", whiteSpace: "nowrap", color: barColor(x.dcr) }, title: x.zeroCap ? "capacity 0 \u2014 NG" : undefined }, (x.isStab || x.nc || x.isElig || x.isLim) ? (x.pass ? "OK" : "NG") : x.zeroCap ? "cap 0 \u2014 NG" : fmt(x.dcr, 2)),
        /*#__PURE__*/React.createElement("div", { style: { width: "12px", color: x.pass ? "#2f6f3e" : "#b23b3b", fontSize: "10px" } }, x.pass ? "✓" : "✗"),
        /*#__PURE__*/React.createElement("div", { className: "util-code text-[9px] text-slate-400 font-mono-tech", style: { width: "112px", flexShrink: 0 } }, x.code || ""));
    })),
    /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1.5 leading-snug pdNL" }, pdNL("Click a row to open its full calculation.", [
      ["Bars", "show factored demand ÷ factored capacity for the active case; the vertical tick marks D/C = 1.0."],
      ["Colours:", "red above 1.0 (not satisfied), orange 0.85 to 1.0, amber 0.60 to 0.85, green up to 0.60."],
      ["Governing", "(highest) check listed at top-right."],
      ["Combined-loading rows", "are AASHTO interaction values (already normalized)."]])));
}

/* UI: jump to a design module (open it if collapsed). Shared by the check
   summary column and the summary-of-checks rows. Presentation-only. */
function jumpToModule(id) {
  const s = document.getElementById(id); if (!s) return false;
  showOutTabOf(s); // output tabs: select the module's tab first
  const t = s.querySelector(".module-toggle"), openIt = () => { if (t && t.getAttribute("aria-expanded") === "false") t.click(); };
  openIt();
  const smooth = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  setTimeout(() => { openIt(); setTimeout(() => s.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }), 0); }, 30);   // PDSB: openIt again, as a module opened only for the Graphics view closes with it
  return true;
}
/* Which module shows the full calculation for a summary row. */
function moduleForCheck(label, pileType) {
  const L = String(label);
  if (pileType === "iab") return /Tier 2/.test(L) ? "module-12" : /^Geotech/.test(L) ? "module-13" : "module-01";   // PDA-IAB: 13
  if (/^Group/.test(L)) return "module-11";
  if (/stability/i.test(L)) return "module-02";
  if (pileType === "hpile") {
    if (/^Geotech/.test(L)) return "module-01";
    if (/^Struct tension/.test(L)) return "module-09";
    if (/^Struct axial|^Axial \+ drag/.test(L)) return "module-03";
    if (/^Tension \+ flexure/.test(L)) return "module-05";
    if (/^Flexure/.test(L)) return "module-04";
    if (/^Combined/.test(L)) return "module-05";
    if (/^Shear/.test(L)) return "module-07";
    return null;
  }
  if (/^Geotech bond/.test(L)) return "module-01";
  if (/^Axial/.test(L)) return "module-03";
  if (/^Casing flexure/.test(L)) return "module-04";
  if (/CFST/.test(L)) return "module-05b";
  if (/^Combined \(casing\)/.test(L)) return "module-05";
  if (/^Head bearing/.test(L)) return "module-06";
  if (/^Punching/.test(L)) return "module-07";
  if (/^Tension \+ flexure/.test(L)) return "module-05";
  if (/^Uplift|^Tension/.test(L)) return "module-09";
  if (/^Buckling/.test(L)) return "module-10";
  if (/^Uncased/.test(L)) return "module-G";
  if (/^Casing shear/.test(L)) return "module-04";
  return null;
}

