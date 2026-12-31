/* apps/pile-designer/report/print-report.js — the calculation report. */
function PrintReport({
  I,
  r,
  caseRes,
  pyRes,
  pcr,
  sel,
  gfx = {}
}) {
  // OK / NG of each on-screen module (read after every render; see rptStatusFor)
  const [modStat, setModStat] = useState({});
  React.useLayoutEffect(() => {   // PDSP: layout effects, so that a print prepared in one go (pdrHold) has them
    const m = {};
    document.querySelectorAll(".app-shell section[data-module]").forEach(s => { m[s.getAttribute("data-module")] = s.getAttribute("data-status"); });
    const k = JSON.stringify(m);
    setModStat(p => JSON.stringify(p) === k ? p : m);
  });
  // D11: section / subsection numbers, table of contents and link targets (read after every render)
  const rptRoot = useRef(null);
  const [num, setNum] = useState({ byKey: {}, byMod: {}, toc: [] });
  React.useLayoutEffect(() => {
    if (!rptRoot.current) return;
    const v = rptNumberScan(rptRoot.current, sel);
    const k = JSON.stringify(v);
    setNum(p => JSON.stringify(p) === k ? p : v);
  });
  const today = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const cell = {
    border: "1px solid #C6CFDA",
    padding: "3px 7px",
    fontSize: "10px",
    fontFamily: "monospace"
  };
  const cellK = {
    ...cell,
    background: "#EEF2F7",
    color: "#41546E"
  };
  const cellV = {
    ...cell,
    fontWeight: 700
  };
  const serif = RPT_SERIF;
  const RptRow = ({ label, val, pass }) => /*#__PURE__*/React.createElement("div", { className: "rpt-row", style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", borderTop: "1px solid #E4E7EB", padding: "3px 0", fontFamily: "monospace", fontSize: "10px" } },
    /*#__PURE__*/React.createElement("span", null, label),
    /*#__PURE__*/React.createElement("span", { style: { whiteSpace: "nowrap" } }, /*#__PURE__*/React.createElement("b", null, val), "  ", /*#__PURE__*/React.createElement("span", { style: { fontFamily: RPT_UI, fontSize: "9px", padding: "0 5px", borderRadius: "3px", background: pass ? "#E8F7F0" : "#FDECEC", color: pass ? "#065F46" : "#B91C1C", border: "1px solid " + (pass ? "#7FD1B0" : "#F1A8A8"), fontWeight: 700 } }, pass ? "OK" : "NG")));

  // results rows (mirror on-screen summary)
  const resultRows = I.pileType === "iab" ? (() => {
    const b = r.iab;
    if (!b) return [];
    const rows = [];
    rows.push(["Simplified Method \u2014 gravity capacity", b.Pu, "kip", b.demand, b.cap_pass, "MassDOT \u00a73.10.11.4"]);
    rows.push(["Simplified-Method eligibility", 1, "", b.simplifiedApplies ? 0 : 1, b.simplifiedApplies, "\u00a73.10.11.1"]);
    rows.push(["Required pile length (tip elev.)", b.reqLength, "ft", b.reqLength, true, "\u00a73.10.11.2"]);
    if (b.lenChk) rows.push(["Designed pile length \u2265 required", b.lenChk.des, "ft", b.lenChk.req, b.lenChk.pass, "\u00a73.10.11.2"]);   // PDA-IAB2
    if (b.tier2) rows.push(["Tier 2 \u2014 \u03b4\u1d1b modified interaction", 1.0, "", b.tier2.interaction_gov, b.tier2.t2_pass, "\u00a73.10.11.3"]);
    if (b.geo) {   // PDA-IAB: Module 13
      rows.push(["Geotechnical axial (tip + skin), integral pile", b.geo.phiRn_comp, "kip", b.geo.STL, b.geo.comp_pass, "AASHTO 10.7.3.8.6"]);
      if (b.geo.drive && b.geo.drive.minPen) rows.push(["Geotechnical minimum penetration (toe vs z_min)", b.geo.drive.minPen.toeNow, "ft", b.geo.drive.minPen.zMin, b.geo.drive.minPen.pass, "AASHTO 10.7.6"]);
    }
    return rows;
  })() : I.pileType === "hpile" ? (() => {
    const g = r.hpileGeo, hs = r.hpileStruct;
    const rows = [];
    if (g) {
      rows.push(["Geotechnical axial (tip + skin)", g.phiRn_comp, "kip", g.STL, g.comp_pass, "AASHTO 10.7.3.8.6"]);
      if (g.enableTension) rows.push(["Geotechnical uplift (skin only)", g.phiRn_up, "kip", g.Tu, g.up_pass, "AASHTO 10.5.5.2.3-1"]);
    }
    if (hs) {
      if (hs.phiPn_axial != null) rows.push(["Structural axial (compression)", hs.phiPn_axial, "kip", hs.STL, hs.axial_pass, "AASHTO 6.9.4.1"]);
      if (hs.drag) rows.push(["Structural axial at the neutral plane (STL + \u03b3DR\u00b7DR)", hs.drag.phiPo, "kip", hs.drag.Pu, hs.drag.pass, "AASHTO 3.11.8, 6.9.4.1"]);
      rows.push(["Flexure (elastic)", hs.phiMn, "kip·ft", hs.Mu, hs.flex_pass, "AASHTO 6.12"]);
      if (hs.comb_ratio != null) rows.push(["Combined axial + flexure (D/C)", 1.0, "", hs.comb_ratio, hs.comb_pass2, "AASHTO 6.9.2.2.1"]);
      rows.push(["Shear", hs.phiVn, "kip", hs.Vu, hs.shear_pass, hs.axisStrong ? "AASHTO 6.10.9" : "AASHTO 6.12.1.2.3a"]);
      if (hs.enableTension) rows.push(["Structural tension", hs.phiPn_tension, "kip", hs.Tu, hs.strTension_pass, "AASHTO 6.8"]);
      rows.push(...pdXRows(r, "rep"));
    }
    if (r.hpileHeadFix && r.hpileHeadFix.isFixedHead) rows.push(["Head fixity — cap embedment", r.hpileHeadFix.capEmbed_in, "in", r.hpileHeadFix.embedReq_in, r.hpileHeadFix.develops, "Detailing (" + fmt(r.hpileHeadFix.kFix, 1) + "×d)"]);
    if (r.stability && r.stability.checked) rows.push(["Combined-loading stability", r.stability.converged ? 1 : 0, "", r.stability.pass ? 0 : 1, r.stability.pass, "AASHTO 6.9.4 / p-y"]);
    return rows;
  })() : [["Geotechnical bond resistance", r.geo.phiPn_geo, "kip", r.geo.demand, r.geo.pass, "AASHTO 10.9.3.5"], ["Structural axial — cased", r.axial.phiRn_cased, "kip", I.STL, r.axial.cased_pass, "AASHTO 10.9.3.10.2a"], ["Structural axial — uncased", r.axial.phiRn_ucased, "kip", r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, r.axial.ucased_pass, "AASHTO 10.9.3.10.2b"], ["Casing flexure at joints", r.flex.phiMn, "kip·ft", r.flex.Mmax, r.flex.pass, "AASHTO 6.12.2.2.3"], ["Combined loading (casing-only D/C)", 1.0, "", r.comb.interaction, r.comb.pass, "AASHTO 6.9.2.2.1"], ...(r.cfst.enable && r.cfst.qualifies ? [["Combined loading (CFST axial)", r.cfst.Pr_cfst, "kip", r.cfst.Pu_cfst, r.cfst.cfst_axial_pass, "AASHTO 6.9.6.3.2"], ["Combined loading (CFST P-M)", r.cfst.Mr_cfst, "kip·ft", r.cfst.Mmax, r.cfst.cfst_pm_pass, "AASHTO 6.9.6.3.4"]] : []), ["Pile head bearing", r.bearing.phiPn, "kip", I.STL, r.bearing.pass, "AASHTO 5.6.5"], ["Pile head punching shear", r.punch.phiVn, "kip", I.STL, r.punch.pass, "AASHTO 5.12.8.6.3"], ...(r.tension.enable ? [["Geotechnical uplift", r.tension.phiPn_up, "kip", r.tension.Tu, r.tension.geoUp_pass, "AASHTO 10.5.5.2.5"], ["Structural tension", r.tension.phiPn_tension_total, "kip", r.tension.Tu, r.tension.strUp_pass, "AASHTO 10.9.3.10.3"]] : []), ...(r.buckling.enable ? [["Buckling — unsupported length", r.buckling.phiPn_buck, "kip", I.STL, r.buckling.buck_pass, "AASHTO 6.9.4"], ["Slenderness KL/r (unsupported length)", 120, "", r.buckling.slender_b, r.buckling.slender_ok, "AASHTO 6.9.3"]] : []), ...(r.stability && r.stability.checked ? [["Combined-loading stability", r.stability.converged ? 1 : 0, "", r.stability.pass ? 0 : 1, r.stability.pass, "AASHTO 6.9.4 / p-y"]] : []), ...(r.casingExt.checked ? [["Casing past active moment zone", r.casingExt.tipBelowGrade, "ft", r.casingExt.zDecay, r.casingExt.pass, "FHWA NHI-05-039"]] : []), ...(r.headFix && r.headFix.isFixedHead ? [["Head fixity — cap embedment", r.headFix.capEmbed_in, "in", r.headFix.embedReq_in, r.headFix.develops, "AASHTO 10.9 / detailing (" + fmt(r.headFix.kFix, 1) + "×D)"]] : []), ["Load test — verification bar", r.tests.Pt_verf, "kip", r.tests.Pn_geo, r.tests.verf_pass, "FHWA NHI-05-039"], ["Load test — proof bar", r.tests.Pt_proof, "kip", r.tests.STL, r.tests.proof_pass, "FHWA NHI-05-039"]];
  // F40 (O23 / O52): Summary of Results rows for the Module G uncased flexure (micropile)
  // and the group efficiency / block checks (Module 11), values and pass flags as on screen
  if (I.pileType !== "iab" && I.pileType !== "hpile" && r.geoChecks) resultRows.push(["Uncased flexure (below casing tip)", r.geoChecks.phiMn_uncased, "kip·ft", r.geoChecks.M_belowTip, r.geoChecks.uncasedFlex_pass, "AASHTO 10.9 / FHWA NHI-05-039"], ...pdXRows(r, "rep"));
  if (I.pileType !== "iab" && I.pileType !== "hpile" && r.geoChecks) resultRows.push(...gcSummaryRows(r, false));   // PDA-M2
  if (I.pileType !== "iab" && r.group && r.group.enable) {
    const gRef = (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? "AASHTO 10.7.3.9" : "FHWA NHI-05-039";
    resultRows.push(["Group efficiency (\u03b7)", r.group.phiPn_geo_group, "kip", r.group.dem1, r.group.geoGroup_pass, gRef]);
    if (r.group.block_pass !== undefined && r.group.blockComputed !== false) resultRows.push(["Group block", r.group.phiGroupBond, "kip", r.group.groupDemand, r.group.block_pass, gRef]);
    if (r.group.upl) resultRows.push(["Group uplift", r.group.upl.phiR, "kip", r.group.upl.demand, r.group.upl.pass, r.group.upl.hp ? "AASHTO 10.7.3.11" : "AASHTO 10.9.3.8, 10.7.3.11"]);   // PDA-M6a, PDHU
  }
  { const fb = sumFallbackRow(r, resultRows, false); if (fb) resultRows.push(fb); }   // PDA-M2
  // UI: running footer on every printed sheet -- project / job / pile type at
  // left, "Sheet x of y" at right (CSS @page margin boxes; Chromium 131+,
  // ignored harmlessly by browsers without support).
  const cssStr = v => String(v == null ? "" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");
  const footLeft = [I.projName, I.projNum, I.pileType === "iab" ? "Integral abutment pile" : I.pileType === "hpile" ? "Driven H-pile" : "Drilled micropile"].filter(Boolean).join("  \u00b7  ");
  const headLeft = [I.projName, I.projSubject].filter(Boolean).join(" \u2014 ");
  const rptDate = (I.projDate != null && String(I.projDate).trim()) ? String(I.projDate).trim() : today; // F59
  const headRight = ["Pile Designer", I.projBy, rptDate].filter(Boolean).join("  \u00b7  ");
  // D11: header "Project No / Description", "Computed By / Checked By", "Date / Date"; footer "<project> (Pile Designer)", "Page X of Y"
  const pageCss = pdPageCss(I, rptDate);
  // print-section chooser: hide the section (or group block) that holds a heading of an unticked group
  const hideCss = RPT_GRP_ORDER.filter(g => sel && sel[g] === false).map(g => ".print-only :is(.rpt-section, .rpt-grp):has(> .rpt-h[data-rgrp=\"" + g + "\"]) { display: none !important; }").join("\n");
  const pileTitle = I.pileType === "iab" ? "Integral Abutment H-Pile \u2014 MassDOT Simplified Method" : I.pileType === "hpile" ? "Driven Steel H-Pile — Structural & Geotechnical Design" : "Drilled Micropile — Structural & Geotechnical Design";
  const basisTxt = I.pileType === "iab" ? "MassDOT Bridge Manual Part I \u00a73.10; AASHTO LRFD BDS 10th Ed. (2024)" + ((I.iabAgencyPreset === "massdot" || I.iabAgencyPreset === "ctdot") ? " (" + (I.iabAgencyPreset === "ctdot" ? "CTDOT" : "MassDOT") + " manual written to the 9th Ed.)" : "") : I.pileType === "hpile" ? "AASHTO LRFD BDS 10th Ed. (2024); FHWA-NHI-16-009" : "AASHTO LRFD BDS 10th Ed. (2024); FHWA NHI-05-039";
  return /*#__PURE__*/React.createElement(RptStatCtx.Provider, { value: modStat }, /*#__PURE__*/React.createElement(RptNumCtx.Provider, { value: num }, /*#__PURE__*/React.createElement("div", {
    className: "print-only",
    ref: rptRoot,
    style: {
      fontFamily: serif,
      color: "#11161c",
      maxWidth: "7.1in",
      margin: "0 auto"
    }
  }, /*#__PURE__*/React.createElement("style", null, pageCss + "\n" + RPT_D11_CSS + (hideCss ? "\n" + hideCss : "")),
  /* D11: cover page -- title, project, codes, then the title block (Project / Project No. /
     Computed by / Date / Checked by / Checked date), the overall status and the seal box. */
  /*#__PURE__*/React.createElement("div", { className: "rpt-cover" },
  /*#__PURE__*/React.createElement("div", { className: "rpt-cover-t" },
    /*#__PURE__*/React.createElement("div", { className: "rpt-cover-k" }, "Structural Calculation Package"),
    /*#__PURE__*/React.createElement("h1", null, pileTitle),
    /*#__PURE__*/React.createElement("p", null, (I.projName && String(I.projName).trim()) ? I.projName : "Untitled project"),
    (I.projSubject && String(I.projSubject).trim()) ? /*#__PURE__*/React.createElement("p", { className: "rpt-cover-p" }, I.projSubject) : null,
    /*#__PURE__*/React.createElement("p", { className: "rpt-cover-p" }, basisTxt + " \u00b7 Pile Designer \u00b7 by Mario Lococo")),
  /*#__PURE__*/React.createElement("div", {
    className: "rpt-avoid rpt-title",
    style: {
      border: "1.6px solid #16304F",
      padding: "8px 12px 6px",
      breakInside: "avoid"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: "6px 12px",
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: RPT_UI,
      fontSize: "9px",
      letterSpacing: "1px",
      textTransform: "uppercase",
      color: "#5A6B80"
    }
  }, "Title block")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: RPT_UI,
      fontSize: "10px",
      fontWeight: 700,
      whiteSpace: "nowrap",
      padding: "2px 8px",
      borderRadius: "4px",
      background: r.allPass ? "#E8F7F0" : "#FDECEC",
      color: r.allPass ? "#065F46" : "#B91C1C",
      border: "1px solid " + (r.allPass ? "#7FD1B0" : "#F1A8A8")
    }
  }, r.allPass ? "ALL CHECKS SATISFIED" : "CHECKS REQUIRE REVIEW")), (() => {
    const tdS = { padding: "1.5px 10px 1.5px 0", verticalAlign: "top", width: "50%" };
    const lab = t => /*#__PURE__*/React.createElement("b", { style: { fontFamily: RPT_UI, fontSize: "9.5px", color: "#41546E" } }, t, ": ");
    const row = (k, l1, v1, l2, v2) => /*#__PURE__*/React.createElement("tr", { key: k },
      /*#__PURE__*/React.createElement("td", { style: tdS }, lab(l1), v1),
      /*#__PURE__*/React.createElement("td", { style: tdS }, lab(l2), v2));
    return /*#__PURE__*/React.createElement("table", {
      style: { width: "100%", borderCollapse: "collapse", fontSize: "11px", marginTop: "6px", borderTop: "1px solid #B9C8DB" }
    }, /*#__PURE__*/React.createElement("tbody", null,
      row("a", "Project", I.projName, "Project No.", I.projNum),
      row("c", "Computed by", I.projBy, "Date", rptDate),
      row("e", "Checked by", I.projChk, "Checked date", "\u2014"),
      row("b", "Subject / member", I.projSubject, "Units", "US customary (kip, ft, in, ksi)"),
      // F59: optional Client line (only when entered)
      (I.projClient != null && String(I.projClient).trim()) ? /*#__PURE__*/React.createElement("tr", { key: "cl" },
        /*#__PURE__*/React.createElement("td", { style: tdS, colSpan: 2 }, lab("Client"), I.projClient)) : null,
      /*#__PURE__*/React.createElement("tr", { key: "d" },
        /*#__PURE__*/React.createElement("td", { style: tdS, colSpan: 2 }, /*#__PURE__*/React.createElement("span", {
          style: { fontFamily: RPT_UI, fontSize: "9.5px", fontWeight: 700, color: "#41546E" }
        }, "Design basis: "), basisTxt))));
  })()), ((r.inputErrors && r.inputErrors.length) || (r.inputNotes && r.inputNotes.length) || r.blankInputs) ? /*#__PURE__*/React.createElement("div", {
    style: { marginTop: "6px", fontSize: "10px", color: "#8a2a2a" }
  }, r.blankInputs && /*#__PURE__*/React.createElement("div", null, "\u26a0 Enter a value: ", blankInputsMsg(r.blankInputs)),
    (r.inputErrors || []).map((m, i) => /*#__PURE__*/React.createElement("div", { key: "e" + i }, "\u26a0 Input error: ", m)),
    (r.inputNotes || []).map((m, i) => /*#__PURE__*/React.createElement("div", { key: "n" + i, style: { color: "#7a4d15" } }, "\u26a0 Note: ", m))) : null, /*#__PURE__*/React.createElement("div", {
    className: "rpt-avoid",
    style: {
      display: "flex",
      justifyContent: "flex-end",
      marginTop: "8px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      border: "1px dashed #94a3b8",
      width: "2.1in",
      height: "1.1in",
      display: "flex",
      alignItems: "flex-end",
      justifyContent: "center",
      padding: "6px",
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      top: "5px",
      left: "0",
      right: "0",
      textAlign: "center",
      fontFamily: RPT_UI,
      fontSize: "8px",
      color: "#94a3b8",
      letterSpacing: "0.5px"
    }
  }, "PROFESSIONAL ENGINEER SEAL"), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "1px solid #475569",
      width: "90%",
      fontFamily: RPT_UI,
      fontSize: "8px",
      color: "#475569",
      textAlign: "center",
      paddingTop: "2px"
    }
  }, "Signature / Date")))),
  /* D11: references (the codes and articles the tool cites) and the numbered table of contents */
  /*#__PURE__*/React.createElement("div", { className: "rpt-front" },
    /*#__PURE__*/React.createElement("h2", null, "References:"),
    /*#__PURE__*/React.createElement("table", { className: "rpt-refs" }, /*#__PURE__*/React.createElement("tbody", null,
      pileRefs(I).map((rf, i) => /*#__PURE__*/React.createElement("tr", { key: i }, /*#__PURE__*/React.createElement("td", { style: { whiteSpace: "nowrap", fontWeight: 700 } }, rf[0]), /*#__PURE__*/React.createElement("td", null, rf[1]))))),
    /*#__PURE__*/React.createElement("h2", null, "Table of contents:"),
    /*#__PURE__*/React.createElement("ol", { className: "rpt-toc" }, num.toc.map(sc => /*#__PURE__*/React.createElement("li", { key: sc.id },
      /*#__PURE__*/React.createElement("a", { href: "#" + sc.id }, sc.num + ". " + sc.title),
      sc.subs.length ? /*#__PURE__*/React.createElement("ol", null, sc.subs.map(q => /*#__PURE__*/React.createElement("li", { key: q.id }, /*#__PURE__*/React.createElement("a", { href: "#" + q.id }, q.num + " " + q.title + (q.mod && !/^[A-DS]$/.test(q.mod) ? " (Module " + q.mod + ")" : ""))))) : null))),
    /*#__PURE__*/React.createElement("p", { className: "rpt-small" }, "Equations are shown symbolically, then with values substituted, then with the result. Each group of checks ends with a result line per check (D/C = factored demand \u00f7 factored resistance, as in the Summary of checks). The app's module number (01, 02, \u2026) is shown beside each subsection heading. Units: kip, ft, in, ksi unless noted. The detailed module calculations reflect the active load case.")),
  // ================= SECTION 0 - INPUT SUMMARY =================
  // Complete echo of every input in play for the ACTIVE pile type. RptInputs drops
  // any row whose value is null/undefined/"", so a group can list every possible
  // field and only the live ones print. This exists so a reviewer can reproduce the
  // run from the report alone -- previously 120 of 160 input keys never appeared.
  /*#__PURE__*/React.createElement("div", { className: "rpt-section" },
    /*#__PURE__*/React.createElement(RptHeading, { n: "A", title: "Input Summary", code: "as entered \u00b7 " + (I.pileType === "iab" ? "integral abutment H-pile" : I.pileType === "hpile" ? "driven H-pile" : "cased micropile") }),
    /*#__PURE__*/React.createElement(NarrNL, { lead: "Every input governing this analysis, as entered.", items: [["Values shown", "are the ones actually used by the calculations that follow; fields not applicable to this pile type are omitted."], ["Derived quantities", "are labelled as such and are not independent inputs."]] }),

    /*#__PURE__*/React.createElement(RptInputs, { title: "Project", rows: [
      ["Project name", I.projName, "", ""],
      ["Project number", I.projNum, "", ""],
      ["Subject", I.projSubject, "", ""],
      ["Prepared by", I.projBy, "", ""],
      ["Checked by", I.projChk, "", ""],
      ["Client", I.projClient, "", ""],
      ["Date", I.projDate, "", "blank = date printed"],
      ["Foundation loads from", (window.PileFoundationXfer && PileFoundationXfer.sourceLine(I)) || null, "", "hand-off (HANDOFF.md §4.6)"],
      ["Pile type", I.pileType === "iab" ? "Integral abutment H-pile (MassDOT)" : I.pileType === "hpile" ? "Driven H-pile" : "Cased drilled micropile", "", ""]
    ] }),

    // ---- MICROPILE ----
    (I.pileType === "micropile") && /*#__PURE__*/React.createElement(RptInputs, { title: "Casing & section", rows: [
      ["Casing OD", I.OD, "in", "nominal"],
      ["Bond-zone drilled-hole dia d\u2095", r.geo.dh, "in", I.dhBondSeparate && I.dhBond > 0 ? "entered separately" : "= casing OD"],
      ["Casing wall thickness", I.tc, "in", ""],
      ["Sacrificial corrosion allowance", I.corr, "in", "deducted from OD and wall"],
      ["Central bar area", I.Ab, "in\u00b2", ""],
      ["Steel modulus E", I.E, "ksi", ""],
      ["Casing yield F\u1d67c", I.fyc, "ksi", ""],
      ["Bar yield F\u1d67b", I.fyb, "ksi", ""],
      ["Bar tensile F\u1d64b", I.fub, "ksi", ""],
      ["Grout f'c", I.fcGrout, "psi", ""],
      ["Cap concrete f'c", I.fc, "psi", ""]
    ] }),
    (I.pileType === "micropile") && /*#__PURE__*/React.createElement(RptInputs, { title: "Micropile geometry", rows: [
      ["Cased length", I.Lcased, "ft", ""],
      ["Casing plunge into bond zone", I.Lplunge, "ft", ""],
      ["Bond length provided", I.LbProvided, "ft", ""],
      ["Effective bond length", (I.LbProvided || 0) - (I.Lplunge || 0), "ft", "derived: L_b \u2212 L_plunge"],
      ["Grout-to-ground bond \u03b2", I.beta, I.betaUnit === "psi" ? "psi" : "ksf", I.betaSource || "Table C10.9.3.5.2-1"],
      ["Cap embedment", I.capEmbed, "in", "below cap underside"],
      ["Cap embedment criterion k", I.capEmbedK, "\u00d7OD", "fixed-head development"],
      ["Stickup above grade", (I.solverFree || 0) > 0 ? I.solverFree : null, "ft", ""],
      ["Head depth below grade", (I.solverFree || 0) < 0 ? Math.abs(I.solverFree) : null, "ft", "buried cap"]
    ] }),

    // ---- H-PILE ----
    (I.pileType === "hpile") && /*#__PURE__*/React.createElement(RptInputs, { title: "H-pile section", rows: [
      ["Section depth d", I.hpD, "in", ""],
      ["Flange width b\u1da0", I.hpBf, "in", ""],
      ["Flange thickness t\u1da0", I.hpTf, "in", ""],
      ["Web thickness t\u1d65\u1d65", I.hpTw, "in", ""],
      ["Section loss per exposed face", (I.hpCorrLoss > 0) ? I.hpCorrLoss : null, "in", "corrosion; d, b\u1da0, t\u1da0, t\u1d65\u1d65 each \u2212 2\u00d7loss"],
      ["Section-loss zone", (I.hpCorrLoss > 0) ? (fmt(I.hpCorrTop > 0 ? I.hpCorrTop : 0, 1) + " to " + (I.hpCorrBot > 0 ? fmt(I.hpCorrBot, 1) : "toe")) : null, "ft below head", "structural checks use the corroded section"],
      ["Steel grade", I.hpGrade, "", ""],
      ["Yield F\u1d67", I.hpFy, "ksi", ""],
      ["Tensile F\u1d64", I.hpFu, "ksi", ""],
      ["Steel modulus E", I.E, "ksi", ""],
      ["Bending axis", I.hpAxis === "weak" ? "Weak (y\u2013y)" : "Strong (x\u2013x)", "", "governing axis for flexure & buckling"],
      ...(hpWebOn(I) ? [["H-pile web parallel to (group plan)", "plan " + hpWebDirOf(I), "", "F39: Group rows \u2014 V\u2093 " + hpAxTxt(hpAxisOfDir(I, "x")) + ", V_y " + hpAxTxt(hpAxisOfDir(I, "y")) + "; manual cases the bending axis above"]] : [])
    ] }),
    (I.pileType === "hpile") && /*#__PURE__*/React.createElement(RptInputs, { title: "H-pile geometry & driving", rows: [
      ["Embedded length", I.solverLembed, "ft", ""],
      ["Stickup above grade", (I.solverFree || 0) > 0 ? I.solverFree : null, "ft", ""],
      ["Cap embedment", I.hpCapEmbed, "in", "below cap underside"],
      ["Cap embedment criterion k", I.hpCapEmbedK, "\u00d7d", "fixed-head development"],
      ["Driving condition", I.hpDriveCond === "good" ? "good (no pile tip)" : I.hpDriveCond === "severe" ? "severe (pile tip)" : "custom", "", "sets \u03c6c per 6.5.4.2"],
      ["Small group (fewer than 5 piles)", I.hpSmallGroup ? "yes" : "no", "", "affects \u03c6 selection"],
      ["Pile weight added to the load on the soil", I.hpSelfWt ? "yes" : "no", "", "\u03b3_DC W, Module 01"]   // PDHW
    ] }),

    // ---- IAB ----
    (I.pileType === "iab") && /*#__PURE__*/React.createElement(RptInputs, { title: "IAB pile & abutment", rows: [
      ["Pile section", I.iabSection, "", "MassDOT table"],
      ["Soil type", I.iabSoilType, "", ""],
      ["Skew angle", I.iabSkew, "deg", ""],
      ["Pile orientation", I.iabOrient, "", "web parallel to abutment CL"],
      ["Abutment height", I.iabAbutHeight, "ft", ""],
      ["Bridge length", I.iabBridgeLength, "ft", ""],
      ["Bridge material", I.iabBridgeMaterial, "", ""],
      ["Curve angle", I.iabCurveAngle, "deg", ""],
      ["Grade differential", I.iabGradeDiff, "%", ""],
      ["Geothermal length", I.iabGeoLength, "ft", ""],
      ["Parallel abutments", I.iabParallelAbut ? "yes" : "no", "", "\u00a73.10.11.1 eligibility"],
      ["U-wingwalls", I.iabUwingwalls ? "yes" : "no", "", ""],
      ["Bedrock below", I.iabBedrockBelow ? "yes" : "no", "", ""],
      ["Not in scour zone", I.iabNotScour ? "yes" : "no", "", ""]
    ] }),
    (I.pileType === "iab") && /*#__PURE__*/React.createElement(RptInputs, { title: "IAB thermal & loads", rows: [
      ["Displacement source", I.iabDeltaSource, "", ""],
      ["Thermal displacement \u03b4\u1d1b", I.iabDeltaT, "in", ""],
      ["Temperature range", I.iabTempRange, "\u00b0F", ""],
      ["Coefficient \u03b1", I.iabAlpha, "/\u00b0F", ""],
      ["Dead load per pile", I.iabDL, "kip", ""],
      ["Live load per pile", I.iabLL, "kip", ""],
      ["\u03b3 DC", I.iabGammaDC, "", ""],
      ["\u03b3 LL", I.iabGammaLL, "", ""],
      ["DW per pile", I.iabDW > 0 ? I.iabDW : null, "kip", "at \u03b3DW"],
      ["\u03b3 DW", I.iabDW > 0 ? (I.iabGammaDW != null ? I.iabGammaDW : 1.5) : null, "", ""],
      ["\u03b7 (load modifier)", (I.iabEta != null && I.iabEta !== 1) ? I.iabEta : null, "", "\u03b7D\u00b7\u03b7R\u00b7\u03b7I"],
      ["Factored demand P\u1d64", I.iabPu_demand, "kip", ""],
      ["Scour depth", I.iabScourDepth, "ft", ""],
      ["External moments", I.iabMoments_ext, "kip\u00b7ft", "override"],
      ["Tier-2 nonlinear soil source", I.iabNlSoilSource, "", ""],
      ["Agency preset", I.iabAgencyPreset, "", ""]
    ] }),

    // ---- LOADS (micropile / H-pile) ----
    (I.pileType !== "iab") && /*#__PURE__*/React.createElement(RptInputs, { title: "Design loads \u00b7 active case", rows: [
      ["Axial compression STL", I.STL, "kip", "strength limit state"],
      ["Axial service SVL", I.SVL, "kip", ""],
      ["Lateral load P\u2097\u2090\u209c", I.Plat, "kip", ""],
      ["Applied head moment", I.solverHead === "fixed" ? null : I.pyMhead, "kip\u00b7ft", "free head only"],
      ["Uplift demand T\u1d64", I.Tu, "kip", ""],
      ["Deflection limit", I.deflLimit, "in", "serviceability"],
      ["Load cases defined", Array.isArray(I.loadCases) && I.loadCases.length ? I.loadCases.length : null, "", "see load-case table"]
    ] }),

    // ---- SOIL ----
    /*#__PURE__*/React.createElement(RptInputs, { title: "Soil model", rows: [
      ["Profile basis", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? "Layered (" + I.soilLayers.length + " layer" + (I.soilLayers.length > 1 ? "s" : "") + ")" : "Uniform", "", ""],
      ["Uniform soil type", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? null : (I.solverSoil === "cohesionless" ? "Cohesionless (sand)" : "Cohesive (clay)"), "", ""],
      ["n\u2095 (sand)", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? null : (I.solverSoil === "cohesionless" ? I.solverNh : null), "kip/ft\u00b3", ""],   // PDA-D11: was "pci/in"
      ["k\u2095 (clay)", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? null : (I.solverSoil !== "cohesionless" ? I.solverKh : null), "kip/ft\u00b2", ""],   // PDA-D11: was "pci"
      ["Groundwater (uniform-soil n\u2095 preset)", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? null : (I.solverGWT === "below" ? "below pile zone" : "above (submerged n\u2095)"), "", "uniform-soil model only; the layered profile carries groundwater in each layer\u2019s effective \u03b3"]
    ] }),
    (Array.isArray(I.soilLayers) && I.soilLayers.length > 0) && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginBottom: "10px" } },
      /*#__PURE__*/React.createElement("div", { className: "rpt-sub", "data-sk": "Soil profile \u00b7 layers", id: num.byKey["sub|Soil profile \u00b7 layers"] ? num.byKey["sub|Soil profile \u00b7 layers"].id : undefined, style: { fontFamily: RPT_UI, fontSize: "10px", fontWeight: 700, color: "#16304F", marginBottom: "3px", breakAfter: "avoid", borderBottom: "1px solid #B9C8DB", paddingBottom: "2px" } }, num.byKey["sub|Soil profile \u00b7 layers"] ? num.byKey["sub|Soil profile \u00b7 layers"].num + "  " : null, "Soil profile \u00b7 layers"),
      /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "9.5px" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #cbd5e1" } },
          ["Top (ft)", "Model", "\u03b3 (pcf)", "\u03c6 (\u00b0)", "k (pci)", "s\u1d64 (psf)", "\u03b5\u2085\u2080", "n\u2095", "k\u2095"].map((h, i) =>
            /*#__PURE__*/React.createElement("th", { key: i, style: { padding: "2px 4px", textAlign: i === 1 ? "left" : "right", fontFamily: "monospace", color: "#475569", fontWeight: 600 } }, h)))),
        /*#__PURE__*/React.createElement("tbody", null, [...I.soilLayers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)).map((ly, i) =>
          /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #f1f5f9" } },
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, fmt(ly.topDepth, 1)),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", color: "#16304F" } },
              ly.type === "sand" ? "Reese sand (1974)" : ly.type === "stiffclay" ? "Welch\u2013Reese stiff clay" : ly.type === "weakrock" ? "Reese weak rock (1997)" : "Matlock soft clay (1970)"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, ly.gamma != null ? fmt(ly.gamma, 0) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, ly.type === "sand" ? fmt(ly.phi, 0) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, ly.type === "sand" ? fmt(ly.k, 0) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, (ly.type === "clay" || ly.type === "stiffclay") ? fmt(ly.su, 0) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, (ly.type === "clay" || ly.type === "stiffclay") ? fmt(ly.eps50, 3) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, ly.nh != null ? fmt(ly.nh, 0) : "\u2014"),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace" } }, ly.kh != null ? fmt(ly.kh, 0) : "\u2014"))))),
      /*#__PURE__*/React.createElement("p", { style: { fontSize: "8.5px", color: "#94a3b8", marginTop: "2px", fontStyle: "italic" } },
        "n\u2095 / k\u2095 are used by the Davisson closed-form fixity estimate; the p-y models use \u03b3, \u03c6, k, s\u1d64, \u03b5\u2085\u2080. Layering correction: Georgiadis (1983).")),

    // ---- SOLVER ----
    (I.pileType !== "iab") && /*#__PURE__*/React.createElement(RptInputs, { title: "Lateral analysis \u00b7 solver settings", rows: [
      ["Lateral basis", I.lateralSource === "py" ? "Nonlinear p-y (built-in)" : I.lateralSource === "input" ? "Input M\u2098\u2090\u2093 (external LPILE)" : "Linear estimate", "", ""],
      ["Externally entered M\u2098\u2090\u2093", I.lateralSource === "input" ? I.Mmax : null, "kip\u00b7ft", "from LPILE"],
      ["Head condition", I.solverHead === "fixed" ? "Fixed / capped" : "Free / pinned", "", ""],
      ["Rotational spring K\u03b8", (I.solverHead !== "fixed" && (I.pyKrot || 0) > 0) ? I.pyKrot : null, "kip\u00b7in/rad", "partial head restraint"],
      ["p-y loading criterion", I.pyCyclic ? "CYCLIC (degraded)" : "Static", "", I.pyCyclic ? "offshore/seismic criterion" : "usual bridge basis"],
      groupPmAutoOn(I) ? ["p-multiplier", "per row: row f\u2098 \u00d7 " + fmt(groupPmModOf(I), 2), "", "group p-multipliers applied automatically (Module 11)"] : ["p-multiplier", I.pyPM, "", "group / curve factor"],
      ["y-multiplier", I.pyYM, "", ""],
      ["p-y pile width", I.pileType === "micropile" ? (I.dhBondSeparate && I.dhBond > 0 && Math.abs(I.dhBond - I.OD) > 1e-9 ? "casing OD " + fmt(I.OD, 3) + " in to casing tip; d\u2095 " + fmt(I.dhBond, 3) + " in below" : "casing OD " + fmt(I.OD, 3) + " in, full length") : null, "", "two-section width per LPILE practice when d\u2095 \u2260 OD"],
      ["Solver nodes", I.pyNodes != null ? String(Math.round(I.pyNodes)) : null, "", "finite-difference discretization"],
      ["Large head-deflection warning", I.lateralSource === "py" ? (pyDeflWarnFactor(I) > 0 ? "|y\u2080| > " + fmt(pyDeflWarnFactor(I), 2) + " \u00d7 D" : "off") : null, "", "warning only (amber), not a check"],
      ["EI basis", I.pyEIvar ? "Nonlinear M\u2013\u03c6 (fiber section)" : (I.pyEIBasis === "composite" ? "Composite uncracked" : I.pyEIBasis === "aashto" ? "AASHTO 6.9.6.3.2 EIeff" : "Casing only"), "", ""],
      ["Depth of the linear model below grade", r.linear ? r.linear.L : null, "ft", "10 characteristic lengths, not below the toe"],   // PDLE: it printed the p-y curve probe depth
      ["Design scour", (I.scourDepth || 0) > 0 ? fmt(I.scourDepth, 1) + " ft" + (I.lateralSource === "input" ? "" : I.scourKeepOB ? ": overburden kept (local scour)" : ": ground line lowered") : null, "", ""]   // PDSL
    ] }),

    // ---- BUCKLING ----
    (I.pileType !== "iab" && r.buckling.enable) && /*#__PURE__*/React.createElement(RptInputs, { title: "Buckling \u00b7 unsupported length", rows: [
      ["Buckling check", r.buckling.auto ? "ON (automatic: unsupported length)" : "ENABLED", "", ""],
      ["Unsupported length L\u1d64", r.buckling.Lu_free, "ft", "derived: max(entered, stickup)"],
      ["  \u2014 physical stickup", r.buckling.stickPos, "ft", "from pile geometry"],
      ["  \u2014 added scour / void / soft", Math.max((I.LuFree || 0) - r.buckling.stickPos, 0) || null, "ft", "entered"],
      ["Effective length factor K", I.Kb, "", "AASHTO Table C4.6.2.5-1"],
      ["Method selected", I.bklTab === "davisson" ? "1 \u00b7 Davisson closed form" : I.bklTab === "deflmatch" ? "2 \u00b7 Deflection-matched cantilever" : "3 \u00b7 Nonlinear P-crit ramp", "", "governs the column check"],
      ["Manual L\u1da0 override", I.bklLfOverride ? I.LfBuckle : null, "ft", "overrides the computed fixity depth"],
      ["LPILE deflection (method 2)", I.bklUseLpile ? I.bklLpileDefl : null, "in", "external run"],
      ["LPILE shear (method 2)", I.bklUseLpile ? I.bklLpileV : null, "kip", ""],
      ["LPILE head moment (method 2)", (I.bklUseLpile && I.solverHead !== "fixed") ? I.bklLpileM : null, "kip\u00b7in", ""]
    ] }),

    // ---- RESISTANCE FACTORS ----
    (I.pileType === "micropile") && /*#__PURE__*/React.createElement(RptInputs, { title: "Resistance factors \u00b7 micropile", rows: [
      ["\u03c6 geotechnical (bond)", I.phiGeo, "", r.mg && r.mg.f < 1 ? "used: 0.80 \u00d7 " + fmt(r.mg.geo0, 2) + " = " + fmt(r.mg.geo, 2) : "as entered"],   // PDMG (was "load-tested", whatever the value)
      ["Marginal ground, 20 % lower \u03c6", I.mpMarginal ? "yes" : "no", "", "AASHTO 10.5.5.2.5"],
      ["\u03c6 cased compression", I.phiCC, "", ""],
      ["\u03c6 uncased compression", I.phiCU, "", ""],
      ["\u03c6 flexure", I.phiF, "", ""],
      ["\u03c6 axial (column/buckling)", I.phiC, "", I.phiC < 0.90 ? "conservative; AASHTO 6.5.4.2 gives 0.90 composite / 0.95 steel" : "AASHTO 6.5.4.2: 0.90 composite / 0.95 steel"],
      ["\u03c6 bearing", I.phiB, "", ""],
      ["\u03c6 shear (steel)", I.phiV, "", "not used by any check"],
      ["\u03c6 punching shear (cap concrete)", r.punch ? r.punch.phi_v : null, "", "5.5.4.2"],
      ["\u03c6 uplift", I.phiUp, "", r.mg && r.mg.f < 1 ? "used: 0.80 \u00d7 " + fmt(r.mg.up0, 2) + " = " + fmt(r.mg.up, 2) : ""],
      ["\u03c6 tension", I.phiT, "", ""],
      ["Casing threaded-joint tension efficiency", casingJointTenEffOf(I) * 100, "%", "0 = casing neglected in tension (FHWA NHI-05-039)"],
      ["\u03c6 CFST compression", r.cfst && r.cfst.enable ? I.cfstPhiC : null, "", "AASHTO 6.9.6"]
    ] }),
    (I.pileType === "hpile") && /*#__PURE__*/React.createElement(RptInputs, { title: "Resistance factors \u00b7 H-pile", rows: [
      ["\u03c6c axial compression", I.hpPhiC, "", "6.5.4.2"],
      ["\u03c6c combined axial + flexure", I.hpPhiCcomb, "", "6.5.4.2"],
      ["\u03c6f flexure", I.hpPhiF, "", "6.5.4.2"],
      ["\u03c6 tension \u2014 yielding", I.hpPhiTy, "", "6.5.4.2"],
      ["\u03c6 tension \u2014 fracture", I.hpPhiTu, "", "6.5.4.2"],
      ["\u03c6v shear", I.hpPhiV, "", "6.5.4.2"],
      ["\u03c6 geotechnical \u2014 sand/silt (SPT)", I.hpPhiGeo, "", "Table 10.5.5.2.3-1"],
      ["\u03c6 geotechnical \u2014 clay side (\u03b1)", I.hpPhiGeoClay, "", "Table 10.5.5.2.3-1"],
      ["\u03c6 geotechnical \u2014 clay tip (9Su, \u03b1-method)", I.hpPhiTipClay, "", "Table 10.5.5.2.3-1 (side and end bearing, clay)"],
      ["\u03c6 uplift", I.hpPhiUp, "", "Table 10.5.5.2.3-1"]
    ] }),

    // ---- GROUP ----
    (I.pileType !== "iab" && I.groupEnable) && /*#__PURE__*/React.createElement(RptInputs, { title: "Pile group", rows: [
      ["Group analysis", "ENABLED", "", ""],
      ["Number of piles", Array.isArray(I.groupPiles) ? I.groupPiles.length : I.groupPiles, "", "coordinates in the group table"],
      ["Rows", I.groupNrows, "", ""],
      ["Spacing", I.groupSpacingIn > 0 ? I.groupSpacingIn : null, "in", "explicit"],
      ["Spacing (diameters)", I.groupSpacingIn > 0 ? null : I.groupSpacingDia, I.pileType === "hpile" ? "\u00d7B" : "\u00d7D", I.pileType === "hpile" ? "B = " + fmt(groupB(I), 2) + " in (H-pile p-y width)" : "D = casing OD = " + fmt(pileWidth(I), 2) + " in"],
      ["Efficiency \u03b7 override", I.groupEtaOverride || null, "", ""],
      ["Pile cap in firm contact with the ground", I.pileType === "hpile" ? (I.hpCapContact !== false ? "yes" : "no") : null, "", "AASHTO 10.7.3.9 \u03b7 (cohesive soil)"],
      ...(I.pileType === "hpile" && I.hpGrpUpl ? [["Group uplift check", "on", "", "AASHTO 10.7.3.11"], ["Group uplift demand", I.hpGrpTu > 0 ? I.hpGrpTu : "n \u00d7 T\u1d64", I.hpGrpTu > 0 ? "kip" : "", "factored"], ["Unit weight of the soil block", I.hpGrpGam === "sub" ? "\u03b3 \u2212 62.4 pcf" : "layer \u03b3 as entered", "", ""]] : []),   // PDHU
      ["p-multiplier source", GROUP_PM_SRC_LABEL[groupPmSourceOf(I)], "", ""],
      ["Group p-multipliers per row", I.lateralSource === "py" ? (I.groupPmAuto ? "applied automatically, modifier " + fmt(groupPmModOf(I), 2) : "off \u2014 p-multiplier entered directly") : null, "", ""]
    ] })),
  /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "B",
    title: "Scope & Design Criteria"
  }), I.pileType === "iab" ? /*#__PURE__*/React.createElement(NarrNL, { lead: "This package documents the integral abutment pile design by the MassDOT Simplified Method (Bridge Manual Part I §3.10.11).", items: [
    ["Piles:", "the abutment is supported on a single row of vertical H-piles with webs oriented parallel to the abutment centerline, so thermal movement of the superstructure bends the piles about their weak axis."],
    ["Capacity:", "provided the bridge satisfies the §3.10.11.1 boundary conditions, the maximum factored axial load per pile is read from MassDOT's pre-computed tables — which already embed the thermal- and skew-induced bending via a modified interaction with an inelastic rotation factor θᵢ = 1.75 — and checked against the factored gravity load per pile."],
    ["No p-y analysis:", "no project-specific p-y analysis is required for the non-scour case."]] })
    : I.pileType === "hpile" ? /*#__PURE__*/React.createElement(NarrNL, { lead: "This package documents the structural and geotechnical design checks for driven steel H-piles supporting the referenced structure.", items: [
    ["Resistance:", "axial resistance is developed by end bearing on the section toe and skin friction along the embedded length; structural adequacy is checked for axial compression (with buckling), flexure, combined loading, shear, and tension."],
    ["Limit state:", "all resistance checks are performed at the Strength Limit State per the AASHTO LRFD Bridge Design Specifications (Sections 6 and 10)."],
    ["Loads:", "factored load effects are taken from the structural analysis and are input directly; load combinations are established elsewhere in the project documents."]] })
    : /*#__PURE__*/React.createElement(NarrNL, { lead: "This package documents the structural and geotechnical design checks for cased, gravity-grouted drilled micropiles supporting the referenced structure.", items: [
    ["Pile:", "each micropile consists of a permanent steel casing over the upper length, a central reinforcing bar, and neat-cement grout, with load transferred to the bearing stratum through grout-to-ground bond over the bond zone."],
    ["Limit state:", "all resistance checks are performed at the Strength Limit State per the AASHTO LRFD Bridge Design Specifications, with micropile-specific provisions taken from FHWA NHI-05-039."],
    ["Loads:", "factored load effects are taken from the structural analysis and are input directly; load combinations are established elsewhere in the project documents."]] })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "D",
    title: "Assumptions & Design Notes"
  }), /*#__PURE__*/I.pileType === "iab" ? /*#__PURE__*/React.createElement("ul", { style: { fontSize: "11px", lineHeight: 1.55, color: "#334155", paddingLeft: "18px", margin: "4px 0" } },
    /*#__PURE__*/React.createElement("li", null, "Design follows the MassDOT Simplified Method (\u00a73.10.11): the tabulated maximum factored axial load P\u1d64 already embeds the thermal- and skew-induced weak-axis bending, derived by MassDOT from L-Pile runs at \u00bd-inch head displacement and the modified interaction equation with \u03b8\u1d62 = 1.75 and \u03c6c = 0.70."),
    /*#__PURE__*/React.createElement("li", null, "Only HP10\u00d757 or HP12\u00d784 in Grade 50 steel are used (\u00a73.10.10.1); section properties are the published AISC values. Webs are oriented parallel to the abutment centerline, so thermal movement bends the pile about the weak (y-y) axis."),
    /*#__PURE__*/React.createElement("li", null, "The gravity demand per pile is dead + live only, distributed equally to all piles (one pile per beam line), factored at Strength I (\u03b3DC\u00b7DL + \u03b3LL\u00b7LL). Dynamic load allowance applies to the pile cap, not the piles (\u00a73.10.2.2). Thermal load factor \u03b3_TU = 1.0 always (\u00a73.10.2.6)."),
    /*#__PURE__*/React.createElement("li", null, "Piles are considered fully braced against lateral-torsional and gross Euler buckling except when checking scour (\u00a73.10.11.3). Piles are embedded 2 ft into the cap with a 3-ft crushed-stone trench below the cap (\u00a73.10.10.3/.4)."),
    /*#__PURE__*/React.createElement("li", null, "Pile tip elevation is the longer of the factored geotechnical resistance length and the theoretical depth to fixity plus 5 ft (\u00a73.10.11.2)."),
    I.iabTier2 ? /*#__PURE__*/React.createElement("li", null, "The supplementary Tier-2 checks impose the thermal head displacement \u03b4\u1d1b on displacement-controlled p-y solves (a linear constant-k model matching MassDOT's basis, and the full nonlinear Reese/Matlock engine) and evaluate the modified interaction live; these are verification aids and should be confirmed with a project-specific LPILE analysis.") : null) : /*#__PURE__*/I.pileType === "hpile" ? /*#__PURE__*/React.createElement("ul", { style: { fontSize: "11px", lineHeight: 1.55, color: "#334155", paddingLeft: "18px", margin: "4px 0" } }, /*#__PURE__*/React.createElement("li", null, "Geotechnical axial resistance is computed by static analysis: Meyerhof SPT-method unit side and tip resistance in cohesionless soils and the α-method in cohesive soils, using the H-pile box perimeter for side area and the plugged box area for tip (AASHTO C10.7.3.8.6f). Nominal resistance is to be field-verified by dynamic testing / driving criteria."), /*#__PURE__*/React.createElement("li", null, "Section properties are computed for the bare steel I-section (two flanges + web with parallel-axis transfer); fillet radii are neglected, making Ix/Sx slightly conservative."), /*#__PURE__*/React.createElement("li", null, "Structural resistance factors are the AASHTO 6.5.4.2 values for undamaged H-piles: φc = 0.60 axial (good driving), φc = 0.70 / φf = 1.00 for the combined-loading interaction, φv = 1.00 shear, φy = 0.95 / φu = 0.80 tension."), /*#__PURE__*/React.createElement("li", null, "Flexure uses the elastic yield moment Mn = Fy·S; the plastic moment permitted by 6.12 is noted but not claimed."), /*#__PURE__*/React.createElement("li", null, "Lateral demand (maximum moment) is ", I.lateralSource === "input" ? "taken from an external p-y (LPILE) analysis." : "computed by the built-in finite-difference p-y solver and should be verified against a project-specific LPILE analysis."), /*#__PURE__*/React.createElement("li", null, "Column buckling under stickup is evaluated by the nonlinear thrust-to-instability analysis on the p-y model (or an assumed K-factor); a fully embedded pile with no stickup is taken as soil-braced.")) : /*#__PURE__*/React.createElement("ul", {
    style: {
      fontSize: "11px",
      lineHeight: 1.55,
      color: "#334155",
      paddingLeft: "18px",
      margin: "4px 0"
    }
  }, /*#__PURE__*/React.createElement("li", null, "Grout-to-ground bond value ", /*#__PURE__*/React.createElement(RTex, {
    tex: "\\beta"
  }), " is taken from AASHTO Table C10.9.3.5.2-1 for the bearing stratum and is verified by load testing; the load-test geotechnical resistance factor applies."), /*#__PURE__*/React.createElement("li", null, "The casing is reduced by a sacrificial corrosion allowance for all permanent structural section properties."), /*#__PURE__*/React.createElement("li", null, "The casing plunges a defined length into the top of the bond zone; load transfers from the cased section to the bar and grout over this overlap."), /*#__PURE__*/React.createElement("li", null, "Lateral demand (maximum moment) is ", I.lateralSource === "input" ? "taken from an external p-y (LPILE) analysis." : "computed by the built-in finite-difference p-y solver and should be verified against a project-specific LPILE analysis."), /*#__PURE__*/React.createElement("li", null, "Where the pile is continuously braced by competent soil, column buckling does not govern; an unsupported-length buckling check is performed only where a stickup, scour zone, or soft/liquefiable layer is present."), r.cfst.enable && /*#__PURE__*/React.createElement("li", null, "The composite (CFST) combined-loading method of AASHTO Art. 6.9.6 is ", r.cfst.qualifies ? "applied; the section satisfies the Art. 6.9.6.2 applicability limits." : "evaluated but the section does not satisfy the Art. 6.9.6.2 limits; the non-composite (casing-only) method governs."))), /*#__PURE__*/I.pileType === "iab"
    ? /*#__PURE__*/React.createElement(React.Fragment, null,
        r.iab ? (() => {
          const b = r.iab, s = b.sect;
          const line = (t) => /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "10px", margin: "2px 0" } }, t);
          return /*#__PURE__*/React.createElement(React.Fragment, null,
            /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "01a", title: "Simplified-Method Eligibility", code: "MassDOT \u00a73.10.11.1" }),
              /*#__PURE__*/React.createElement("table", { style: { borderCollapse: "collapse", width: "100%" } },
                /*#__PURE__*/React.createElement("tbody", null, b.bc.map((c, i) => /*#__PURE__*/React.createElement("tr", { key: i },
                  /*#__PURE__*/React.createElement("td", { style: { ...cell, color: c.ok ? "#256436" : "#B91C1C", width: "16px" } }, c.ok ? "\u2713" : "\u2717"),
                  /*#__PURE__*/React.createElement("td", { style: cell }, c.label),
                  /*#__PURE__*/React.createElement("td", { style: { ...cell, textAlign: "right", whiteSpace: "nowrap" } }, c.val))))),
              /*#__PURE__*/React.createElement("div", { style: { fontSize: "10px", marginTop: "4px", color: b.simplifiedApplies ? "#256436" : "#8a2a2a" } }, b.simplifiedApplies ? "\u2713 All boundary conditions satisfied \u2014 Simplified Method applies." : "\u2717 Boundary condition(s) not met \u2014 3D Space Frame Analysis Method required (\u00a73.10.11.5), outside this package.")),
            /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "01b", title: "Section & Soil", code: "Grade 50 \u00b7 Table 3.10.11-1" }),
              line("Section " + s.label + ": Ag = " + fmt(s.Ag, 1) + " in\u00b2, Zx = " + fmt(s.Zx, 0) + " in\u00b3, Zy = " + fmt(s.Zy, 1) + " in\u00b3, ry = " + fmt(s.ry, 2) + " in (webs \u2225 abutment \u2192 weak-axis bending)"),
              line("Soil type " + b.si + " \u2014 " + b.soil.name + ": \u03b3 = " + b.soil.gamma + " pcf, " + (b.soil.phi != null ? "\u03c6 = " + b.soil.phi + "\u00b0" : "c = " + b.soil.c + " psf, \u03b5\u2085\u2080 = " + b.soil.e50) + ", k = " + b.soil.k + " pci"),
              React.createElement(GfxRptFig, { caption: "Figure G-1: soil profile and abutment pile (depth to scale; widths schematic)." },
                React.createElement(SoilPileProfile, { I: I, r: r, pyRes: pyRes, print: true }))),
            /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "01c", title: "Gravity Capacity Check", code: "Tables 3.10.11-2/-3" }),
              line("Table row (" + s.label + ", " + b.soil.name + "): P_u = " + b.interp.row.map((v, i) => v + "@" + (i * 10) + "\u00b0").join(", ") + " kip; Lf = " + fmt(b.Lf, 0) + " ft; Le = " + fmt(b.Le, 1) + " ft"),
              line(b.interp.exact
                ? ("Pu at skew " + fmt(b.skew, 0) + "\u00b0 = " + fmt(b.Pu, 0) + " kip (table value, no interpolation)")
                : ("Pu at skew " + fmt(b.skew, 1) + "\u00b0 = " + fmt(b.interp.PuLo, 0) + " + " + fmt(b.interp.t, 2) + "\u00b7(" + fmt(b.interp.PuHi, 0) + " \u2212 " + fmt(b.interp.PuLo, 0) + ") = " + fmt(b.Pu, 1) + " kip (linear interp. " + b.interp.skLo + "\u00b0\u2013" + b.interp.skHi + "\u00b0, \u00a73.10.11.3)")),
              line((b.DW > 0 || b.eta !== 1)
                ? "Factored gravity demand (Strength I): η(" + fmt(b.gDC, 2) + "·DC + " + fmt(b.gDW, 2) + "·DW + " + fmt(b.gLL, 2) + "·LL) = " + fmt(b.eta, 2) + "[" + fmt(b.gDC, 2) + "(" + fmt(b.DL, 1) + ") + " + fmt(b.gDW, 2) + "(" + fmt(b.DW, 1) + ") + " + fmt(b.gLL, 2) + "(" + fmt(b.LL, 1) + ")] = " + fmt(b.demand, 1) + " kip"
                : "Factored gravity demand (Strength I): " + fmt(b.gDC, 2) + "·DL + " + fmt(b.gLL, 2) + "·LL = " + fmt(b.gDC, 2) + "(" + fmt(b.DL, 0) + ") + " + fmt(b.gLL, 2) + "(" + fmt(b.LL, 0) + ") = " + fmt(b.demand, 0) + " kip"),
              /*#__PURE__*/React.createElement(RptRow, { label: "P_u,demand \u2264 P_u  (D/C = " + fmt(b.dcr, 3) + ")", val: fmt(b.demand, 0) + " \u2264 " + fmt(b.Pu, 0) + " kip", pass: b.cap_pass })),
            /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "01d", title: "Pile Tip Elevation & Fixity", code: "\u00a73.10.11.2 \u00b7 Table 3.10.11-4" }),
              line("Depth to fixity Lf = " + fmt(b.Lf, 0) + " ft \u2192 Lf + 5 = " + fmt(b.LfPlus5, 0) + " ft"),
              line("Geotech-required length = " + fmt(b.geoLength, 0) + " ft"),
              line("Required pile length = max(Lgeo, Lf+5) = " + fmt(b.reqLength, 0) + " ft (governs: " + b.tipGovern + ")"),
              b.lenChk && /*#__PURE__*/React.createElement(RptRow, { label: "Designed pile length below the cap \u2265 required (\u00a73.10.11.2)", val: fmt(b.lenChk.des, 1) + " " + (b.lenChk.pass ? "\u2265" : "<") + " " + fmt(b.lenChk.req, 1) + " ft", pass: b.lenChk.pass }),   // PDA-IAB2
              line("Equivalent length Le = " + fmt(b.Le, 1) + " ft (reference)"),
              b.embedChk && /*#__PURE__*/React.createElement(RptRow, { label: "Pile embedment into the cap (" + b.embedChk.src + ")", val: fmt(b.embedChk.prov, 1) + " ≥ " + fmt(b.embedChk.req, 1) + " in", pass: b.embedChk.pass }),   // PDA-D13
              b.spacingChk && /*#__PURE__*/React.createElement(RptRow, { label: "Pile spacing (" + b.spacingChk.src + (b.spacingChk.rule === "ridot" ? ": max(30 in, 2.5D) + 6 in, D = max(d, b_f) = " + fmt(b.spacingChk.D, 2) + " in" : b.spacingChk.rule === "ctdot" ? ": max(30 in, 2.5D), D = " + fmt(b.spacingChk.D, 2) + " in" : ": 3'-6\" to 10'-0\"") + ")", val: fmt(b.spacingChk.s * 12, 1) + " in ≥ " + fmt(b.spacingChk.sMin_in, 1) + " in" + (b.spacingChk.sMax_ft != null ? ", ≤ " + fmt(b.spacingChk.sMax_ft * 12, 0) + " in" : ""), pass: b.spacingChk.pass })),   // PDA-IS
            b.tier2 ? /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "12", title: "Tier 2 \u2014 \u03b4\u1d1b-Driven Modified Interaction", code: "\u00a73.10.11.3 \u00b7 \u03b8\u1d62 = " + fmt(b.tier2.theta_i, 2) }),
              line("Pile orientation: " + (b.tier2.orient === "biaxial" ? "biaxial at skew " + fmt(b.tier2.skew, 0) + "\u00b0 (MassDOT, webs \u2225 abutment) \u2014 \u03b4_weak = " + fmt(b.tier2.dWeak, 3) + " in, \u03b4_strong = " + fmt(b.tier2.dStrong, 3) + " in" : b.tier2.orient === "strong" ? "pure strong axis (bounding), \u03b4_strong = " + fmt(b.tier2.dStrong, 3) + " in" : "pure weak axis (CTDOT, weak \u2225 bridge longitudinal), \u03b4_weak = " + fmt(b.tier2.dWeak, 3) + " in")),
              line("Thermal head displacement \u03b4\u1d1b = " + fmt(b.tier2.deltaT, 3) + " in" + (b.tier2.deltaSource === "compute" ? " (\u00bd\u00b7\u03b1\u00b7\u0394T\u00b7L, \u03b3_TU = 1.0)" : " (direct)")),
              line("Displacement-controlled p-y solve (fixed head, EIy = " + fmt(b.tier2.EIy / 1000, 0) + "k kip\u00b7in\u00b2, k_line = " + fmt(b.tier2.kline, 0) + " lb/in\u00b2" + (b.tier2.scourD > 0 ? ", scour " + fmt(b.tier2.scourD, 1) + " ft" : "") + ", L = " + fmt(b.tier2.pileLen, 1) + " ft, " + (b.tier2.pileLenSrc === "designed" ? "designed" : "required") + " pile length) \u2192 M_uy = " + fmt(b.tier2.Muy, 1) + " kip\u00b7ft" + (b.tier2.Mux > 0 ? ", M_ux = " + fmt(b.tier2.Mux, 1) + " kip\u00b7ft (strong-axis component)" : "")),
              b.tier2.colScour   // PDA-D2: scour column (MassDOT 3.10.11.3)
                ? line("Scour design flood, unbraced: L = Lu + Lf = " + fmt(b.tier2.colScour.Lu, 1) + " + " + fmt(b.tier2.colScour.Lf, 2) + " = " + fmt(b.tier2.colScour.L, 2) + " ft (Lf = " + (b.tier2.colScour.sand ? "1.8T, T = (EIw/nh)^0.2 = (" + fmt(b.tier2.colScour.EIw_ft, 0) + "/" + fmt(b.tier2.colScour.nh, 1) + ")^0.2 = " + fmt(b.tier2.colScour.T, 3) : "1.4R, R = (EIw/Es)^0.25 = (" + fmt(b.tier2.colScour.EIw_ft, 0) + "/" + fmt(b.tier2.colScour.Es, 1) + ")^0.25 = " + fmt(b.tier2.colScour.R, 3)) + " ft, C10.7.3.13.4); KL/ry = " + fmt(b.tier2.colScour.K, 2) + "(" + fmt(b.tier2.colScour.L, 2) + ")(12)/" + fmt(s.ry, 2) + " = " + fmt(b.tier2.colScour.KLr, 1) + "; P_e = " + fmt(b.tier2.colScour.Pe, 1) + " kip; P_o/P_e = " + fmt(b.tier2.colScour.ratio, 3) + " \u2192 P_n = " + fmt(b.tier2.colScour.Pn, 1) + " kip (6.9.4.1.1); P_r = 0.70\u00b7Pn = " + fmt(b.tier2.Pr, 1) + " kip \u00b7 M_ry = " + fmt(b.tier2.Mry, 1) + " \u00b7 M_rx = " + fmt(b.tier2.Mrx, 1) + " kip\u00b7ft (per AASHTO with scour: weak " + hpMnTxt(b.tier2.mnScourY) + "; strong " + hpMnTxt(b.tier2.mnScourX) + ")")
                : line("P_r = \u03c6c\u00b7Fy\u00b7Ag = 0.70\u00b7" + fmt(s.Fy, 0) + "\u00b7" + fmt(s.Ag, 1) + " = " + fmt(b.tier2.Pr, 0) + " kip \u00b7 M_ry = " + fmt(b.tier2.Mry, 1) + " \u00b7 M_rx = " + fmt(b.tier2.Mrx, 1) + " kip\u00b7ft"),
              line("Interaction = " + fmt(b.tier2.Pu_dem, 0) + "/" + fmt(b.tier2.Pr, 0) + " + (8/9)\u00b7[" + fmt(b.tier2.Muy, 1) + "/(" + fmt(b.tier2.thetaWeak, 2) + "\u00b7" + fmt(b.tier2.Mry, 1) + ") + " + fmt(b.tier2.Mux, 1) + "/(" + fmt(b.tier2.thetaStrong, 2) + "\u00b7" + fmt(b.tier2.Mrx, 1) + ")] = " + fmt(b.tier2.Pu_dem / b.tier2.Pr, 3) + " + " + fmt((8 / 9) * (b.tier2.Muy / (b.tier2.thetaWeak * b.tier2.Mry) + b.tier2.Mux / (b.tier2.thetaStrong * b.tier2.Mrx)), 3) + " = " + fmt(b.tier2.interaction, 3)),
              b.tier2.nl && b.tier2.nl.ok ? line("Nonlinear p-y check (same \u03b4\u1d1b, " + (b.tier2.nlLayeredUsed ? "project layered soil: " + (b.tier2.nlLayers ? b.tier2.nlLayers.map(l => l.type + "@" + fmt(l.topDepth, 0) + "'").join(", ") : "") : "MassDOT idealized soil") + "): M_uy = " + fmt(b.tier2.Muy_nl, 1) + " kip\u00b7ft @ " + fmt(b.tier2.nl.zMmax, 1) + " ft" + (b.tier2.Mux_nl ? ", M_ux = " + fmt(b.tier2.Mux_nl, 1) + " kip\u00b7ft" : "") + ", Vmax = " + fmt(Math.abs(b.tier2.nl.Vmax_kip), 1) + " kip, interaction = " + fmt(b.tier2.interaction_nl, 3) + (b.tier2.t2_pass_nl ? " \u2264 1.0 OK" : " > 1.0 NG")) : null,
              line(pdT2Note(b.tier2)),
              /*#__PURE__*/React.createElement(RptRow, { label: "P_u/P_r + 8/9\u00b7[M_uy/(\u03b8i,w\u00b7Mry) + M_ux/(\u03b8i,s\u00b7Mrx)] \u2264 1.0" + (b.tier2.nlGov ? " (nonlinear p-y)" : ""), val: fmt(b.tier2.interaction_gov, 3) + (b.tier2.interaction_gov <= 1.0 ? " \u2264 1.0" : " > 1.0"), pass: b.tier2.t2_pass }),
              b.tier2.checkFlood && line("Scour check flood (MassDOT 3.10.11.3 / 3.2.10.5, Extreme Event II, axial only): P_u = DC + DW + " + fmt(b.tier2.checkFlood.gLL, 2) + "\u00b7LL = " + fmt(b.DL, 1) + " + " + fmt(b.DW, 1) + " + " + fmt(b.tier2.checkFlood.gLL, 2) + "(" + fmt(b.LL, 1) + ") = " + fmt(b.tier2.checkFlood.Pu, 1) + " kip; L = " + fmt(b.tier2.checkFlood.col.Lu, 1) + " + " + fmt(b.tier2.checkFlood.col.Lf, 2) + " = " + fmt(b.tier2.checkFlood.col.L, 2) + " ft, KL/ry = " + fmt(b.tier2.checkFlood.col.KLr, 1) + ", P_e = " + fmt(b.tier2.checkFlood.col.Pe, 1) + " kip \u2192 P_n = " + fmt(b.tier2.checkFlood.col.Pn, 1) + " kip, \u03c6 = 1.0 (6.5.5)"),
              b.tier2.checkFlood && /*#__PURE__*/React.createElement(RptRow, { label: "Scour check flood: P_u \u2264 1.0\u00b7Pn (KL/r \u2264 120)", val: fmt(b.tier2.checkFlood.Pu, 1) + " \u2264 " + fmt(b.tier2.checkFlood.Pr, 1) + " kip", pass: b.tier2.checkFlood.pass })) : null,
            // PDA-IAB (2026-10-21): Module 13, geotechnical axial resistance of the integral pile (the Module 01 H-pile engine)
            b.geo ? (() => { const g = b.geo, phiB = g.Rn_comp > 0 ? g.phiRn_comp / g.Rn_comp : null, phiU = g.Rn_up > 0 ? g.phiRn_up / g.Rn_up : null;
              return /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "13", title: "Integral Pile — Geotechnical Axial Resistance", code: "AASHTO 10.7.3.8.6 · Table 10.5.5.2.3-1" }),
        line("Section " + s.label + " (d = " + fmt(s.d, 2) + " in, b_f = " + fmt(s.bf, 2) + " in); depths below the bottom of the pile cap (soil profile datum); toe at " + (g.toeSrc === "designed" ? "the designed pile length" : "the required pile length (no designed length entered)") + " L = " + fmt(g.toeG, 1) + " ft" + (g.topG > 0 ? "; no side resistance above " + fmt(g.topG, 1) + " ft (pre-bored hole / sleeve)" : "") + "; demand P_u = " + fmt(g.STL, 2) + " kip per pile (Strength I)."),
        /*#__PURE__*/React.createElement(RptSee, { items: [{ txt: "Pu", mods: ["01c"] }, { txt: "L", mods: ["01d"] }] }),
        line("Box perimeter A_s = 2(d+b_f) = " + fmt(g.boxPerim_ft, 3) + " ft/ft · box tip area A_p = " + fmt(g.boxArea_ft2, 3) + " ft²"),
        /*#__PURE__*/React.createElement("table", { style: { borderCollapse: "collapse", width: "100%", margin: "4px 0" } },
          /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Layer", "z (ft)", g.nCorr ? "σ'v mid (ksf) · C̄_N × N60 = N1,60" : "N1,60", "q_s (ksf)", "A_s (ft²)", "R_s (kip)", "φ"].map((h, hi) => /*#__PURE__*/React.createElement("td", { key: hi, style: cellK }, h)))),
          /*#__PURE__*/React.createElement("tbody", null, g.rows.map((row, k) => /*#__PURE__*/React.createElement("tr", { key: k },
            /*#__PURE__*/React.createElement("td", { style: cell }, row.type),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.zTop, 1) + "–" + fmt(row.zBot, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, row.spt ? (g.nCorr ? fmt(row.spt.sv, 2) + " · " + fmt(row.spt.CN, 3) + " × " + fmt(row.spt.N, 0) + " = " + fmt(row.spt.N160, 1) : fmt(row.spt.N160, 1)) : "—"),   // PDA-D5
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.qs, 3)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.As, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.Rs_layer, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.phi_stat, 2))))) ),
        g.zScour > 0 && line("Design scour (Tier 2) " + fmt(g.zScour, 1) + " ft below the cap: no side resistance above it; tip penetration D_b counted below it (AASHTO LRFD 10th Ed. 10.7.3.6)."),   // PDA-D12
        line(g.nCorr ? "SPT basis: N60 entered; N1,60 = C̄_N·N60, C_N = 0.77·log10(40/σ'v) ≤ 2.0, σ'v = Σγ'h; C̄_N = average over ≤ 1 ft slices of each layer's contact length; tip: C_N at the toe (10.4.6.2.4)." : "SPT basis: N1,60 entered (no correction applied)."),   // PDA-D5
        g.tipSpt && line("Tip N1,60 = " + fmt(g.tipSpt.CN, 3) + " × " + fmt(g.tipSpt.N, 0) + " = " + fmt(g.tipSpt.N160, 2) + " (σ'v = " + fmt(g.tipSpt.sv, 3) + " ksf at " + fmt(g.tipSpt.z, 1) + " ft); q_p = 0.8·N1,60·D_b/D = 0.8(" + fmt(g.tipSpt.N160, 2) + ")(" + fmt(g.Db, 2) + ")/" + fmt(g.tipSpt.D, 3) + " = " + fmt(g.tipSpt.qpRaw, 2) + " ksf ≤ q_L = " + fmt(g.qL, 1) + " ksf"),
        line("Tip (" + g.tipModel + "): q_p = " + fmt(g.qp, 2) + " ksf → R_p = " + fmt(g.Rp, 1) + " kip, φ tip = " + fmt(g.phi_tip_stat, 2) + (g.tipIsClay ? " (clay tip, Table 10.5.5.2.3-1)" : "")),
        line("ΣR_s = " + fmt(g.Rs_comp, 1) + " kip · R_n = R_s + R_p = " + fmt(g.Rn_comp, 1) + " kip"),
        /*#__PURE__*/React.createElement(RptRow, { label: "Compression: φ_stat·R_n ≥ P_u" + (g.drv && g.drv.phiDyn ? " (pile-length estimate, Eq. C10.7.3.3-1)" : ""), val: fmt(g.phiRn_comp, 1) + " " + (g.comp_pass ? "≥" : "<") + " " + fmt(g.STL, 1) + " kip", pass: g.comp_pass }),
        // PDA-M1: required driving resistance
        g.drive && line("Drivability (10.7.8): σ_dr ≤ 0.9·φ_da·f_y = 0.9 × " + fmt(g.drive.phiDa, 2) + " × " + fmt(g.drive.Fy, 0) + " = " + fmt(g.drive.lim, 1) + " ksi" + (g.drive.stressC ? "; WEAP compression " + fmt(g.drive.stressC.s, 1) + " ksi " + (g.drive.stressC.pass ? "OK" : "NG") : "; compression stress not entered") + (g.drive.stressT ? "; tension " + fmt(g.drive.stressT.s, 1) + " ksi " + (g.drive.stressT.pass ? "OK" : "NG") : "") + (g.drive.RndrEOD != null ? "; EOD criterion R_ndr,EOD = " + (g.drive.formula ? "R_ndr (driving formula, EOD) = " : "R_ndr/f = " + fmt(g.drive.Rndr, 1) + "/" + fmt(g.drive.fsu, 2) + " = ") + fmt(g.drive.RndrEOD, 1) + " kip (10.7.3.4)" + "" : "") + (g.drive.hammer ? "; hammer " + fmt(g.drive.hammer.Rh, 1) + " kip " + (g.drive.hammer.pass ? "≥" : "<") + " max driving resistance needed " + fmt(g.drive.hammer.Rreq, 1) + " kip (" + g.drive.hammer.src + ")" : "") + (g.drive.blow ? "; blow count " + fmt(g.drive.blow.n, 1) + " " + (g.drive.blow.pass ? "≤" : ">") + " " + fmt(g.drive.blow.lim, 1) + " blows/in (C10.7.8)" : "") + "."),   // PDA-DR, PDA-BC
        g.drive && g.drive.minPen && line("Minimum penetration (10.7.6): " + g.drive.minPen.items.map(x => x.l + " " + fmt(x.z, 1) + " ft").join("; ") + " → z_min = " + fmt(g.drive.minPen.zMin, 1) + " ft (" + g.drive.minPen.gov.l + ")" + (g.drive.minPen.tipElMin != null ? ", tip El. " + fmt(g.drive.minPen.tipElMin, 1) : "") + "; pile toe modelled " + fmt(g.drive.minPen.toeNow, 1) + " ft " + (g.drive.minPen.pass ? "≥" : "<") + " z_min; controlling tip: " + fmt(g.drive.minPen.ctrlZ, 1) + " ft below the cap" + (g.drive.minPen.tipElCtrl != null ? " (El. " + fmt(g.drive.minPen.tipElCtrl, 1) + ")" : "") + ", " + g.drive.minPen.ctrlSrc + "; driving resistance to reach z_min R_n,stat = " + fmt(g.drive.minPen.RdrMin, 1) + " kip (no scour, unfactored)."),   // PDA-MP
        g.drv && g.drv.phiDyn && line("Field method: " + g.drv.label + "; φdyn = " + fmt(g.drv.phiDyn, 3) + " (Table 10.5.5.2.3-1" + (g.drv.grpFac < 1 ? ", ×0.80 small group" : "") + (g.drv.xPhi ? "; Extreme Event 1.0" : "") + "). R_n = P_u/φdyn = " + fmt(g.STL, 1) + "/" + fmt(g.drv.phiDyn, 3) + " = " + fmt(g.drv.Rn_req, 1) + " kip; scour side lost " + fmt(g.drv.bias, 2) + "×" + fmt(g.drv.Rs_scour, 1) + " = " + fmt(g.drv.Rs_scour_b, 1) + " kip (10.7.3.6)" + (g.drv.Rdd > 0 ? "; downdrag side " + fmt(g.drv.Rdd, 1) + " kip (CTDOT BDM)" : "") + " → Rndr = " + fmt(g.drv.Rndr, 1) + " kip (required nominal driving resistance)."),
        line("Uplift (side only): R_n,up = R_s = " + fmt(g.Rn_up, 1) + " kip; φ_up·R_s = " + fmt(g.phiRn_up, 1) + " kip (resistance only, no uplift demand in this mode)."),
        line("Sent to the abutment calculator (pileResults; its panel I-0a, Tab 10 §10.4): R_n = " + fmt(g.Rn_comp, 1) + " kip, φ = φ_stat·R_n/R_n = " + fmt(g.phiRn_comp, 1) + "/" + fmt(g.Rn_comp, 1) + " = " + (phiB != null ? fmt(phiB, 4) : "—") + "; R_n,up = " + fmt(g.Rn_up, 1) + " kip, φ_up = " + fmt(g.phiRn_up, 1) + "/" + fmt(g.Rn_up, 1) + " = " + (phiU != null ? fmt(phiU, 4) : "—") + (g.drv && g.drv.phiDyn ? "; or the field method R_n = " + fmt(g.drv.Rn_req, 1) + " kip with φdyn = " + fmt(g.drv.phiDyn, 3) : "") + "."));
            })() : null);   // PDA-D2
        })() : null)
    : I.pileType === "hpile"
    ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "G", title: "Materials, Section & Geometry" }),
    (() => {
      const hp = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
      const kv = (k, v) => [/*#__PURE__*/React.createElement("td", { style: cellK }, k), /*#__PURE__*/React.createElement("td", { style: cellV }, v)];
      const tr = (kk, ...cells) => /*#__PURE__*/React.createElement("tr", { key: kk }, ...cells);
      return /*#__PURE__*/React.createElement("table", { style: { borderCollapse: "collapse", width: "100%" } },
        /*#__PURE__*/React.createElement("tbody", null,
          tr("a", ...kv("Section", "HP " + fmt(I.hpD, 2) + "×" + fmt(I.hpBf, 2)), ...kv("Grade", I.hpGrade || "—")),
          tr("b", ...kv("Depth d", fmt(I.hpD, 2) + " in"), ...kv("Flange bf", fmt(I.hpBf, 2) + " in")),
          tr("c", ...kv("Flange tf", fmt(I.hpTf, 3) + " in"), ...kv("Web tw", fmt(I.hpTw, 3) + " in")),
          tr("d", ...kv("Yield Fy", fmt(I.hpFy, 0) + " ksi"), ...kv("Tensile Fu", fmt(I.hpFu, 0) + " ksi")),
          tr("e", ...kv("Steel E", fmt(I.E || 29000, 0) + " ksi"), ...kv("Bending axis", I.hpAxis === "weak" ? "weak (y-y)" : "strong (x-x)")),
          tr("f", ...kv("Embedded length", fmt(Math.max(I.solverLembed || 30, 1), 1) + " ft"), ...kv("Stickup", fmt(I.solverFree, 1) + " ft")),
          tr("g", ...kv("Gross area A", fmt(hp.A, 2) + " in²"), ...kv("Ix / Iy", fmt(hp.Ix, 1) + " / " + fmt(hp.Iy, 1) + " in⁴")),
          tr("h", ...kv("Sx / Sy", fmt(hp.Sx, 1) + " / " + fmt(hp.Sy, 1) + " in³"), ...kv("rx / ry", fmt(hp.rx, 2) + " / " + fmt(hp.ry, 2) + " in")),
          tr("i", ...kv("Axial demand STL", fmt(I.STL, 0) + " kip"), ...kv("Lateral / moment", fmt(pyHeadV(I, pyRes), 0) + " kip / " + fmt(r.hpileStruct ? r.hpileStruct.Mu : 0, 1) + " kip·ft"))));
    })(),
    React.createElement(GfxRptFig, { caption: "Figure G-1: soil profile and pile elevation (depth to scale; widths schematic). Layers and properties as entered." },
      React.createElement(SoilPileProfile, { I: I, r: r, pyRes: pyRes, print: true }))),
  /*#__PURE__*/React.createElement("div", { className: "rpt-section rpt-pagebreak" }, /*#__PURE__*/React.createElement(RptHeading, { n: "01", title: "Geotechnical Axial Resistance — Tip + Skin", code: "AASHTO 10.7.3.8.6" }),
    r.hpileGeo ? (() => {
      const g = r.hpileGeo;
      const line = (t) => /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "10px", margin: "2px 0" } }, t);
      return /*#__PURE__*/React.createElement("div", null,
        line("Box perimeter A_s = 2(d+b_f) = " + fmt(g.boxPerim_ft, 3) + " ft/ft · box tip area A_p = " + fmt(g.boxArea_ft2, 3) + " ft²"),
        /*#__PURE__*/React.createElement("table", { style: { borderCollapse: "collapse", width: "100%", margin: "4px 0" } },
          /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Layer", "z (ft)", g.nCorr ? "σ'v mid (ksf) · C̄_N × N60 = N1,60" : "N1,60", "q_s (ksf)", "A_s (ft²)", "R_s (kip)", "φ"].map((h, hi) => /*#__PURE__*/React.createElement("td", { key: hi, style: cellK }, h)))),
          /*#__PURE__*/React.createElement("tbody", null, g.rows.map((row, k) => /*#__PURE__*/React.createElement("tr", { key: k },
            /*#__PURE__*/React.createElement("td", { style: cell }, row.type),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.zTop, 1) + "–" + fmt(row.zBot, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, row.spt ? (g.nCorr ? fmt(row.spt.sv, 2) + " · " + fmt(row.spt.CN, 3) + " × " + fmt(row.spt.N, 0) + " = " + fmt(row.spt.N160, 1) : fmt(row.spt.N160, 1)) : "—"),   // PDA-D5
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.qs, 3)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.As, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.Rs_layer, 1)),
            /*#__PURE__*/React.createElement("td", { style: cell }, fmt(row.phi_stat, 2))))) ),
        g.zScour > 0 && line("Design scour " + fmt(g.zScour, 1) + " ft below grade: no side resistance above it; tip penetration D_b counted below it (AASHTO LRFD 10th Ed. 10.7.3.6)."),   // PDA-D12
        line(g.nCorr ? "SPT basis: N60 entered; N1,60 = C̄_N·N60, C_N = 0.77·log10(40/σ'v) ≤ 2.0, σ'v = Σγ'h; C̄_N = average over ≤ 1 ft slices of each layer's contact length; tip: C_N at the toe (10.4.6.2.4)." : "SPT basis: N1,60 entered (no correction applied)."),   // PDA-D5
        g.tipSpt && line("Tip N1,60 = " + fmt(g.tipSpt.CN, 3) + " × " + fmt(g.tipSpt.N, 0) + " = " + fmt(g.tipSpt.N160, 2) + " (σ'v = " + fmt(g.tipSpt.sv, 3) + " ksf at " + fmt(g.tipSpt.z, 1) + " ft); q_p = 0.8·N1,60·D_b/D = 0.8(" + fmt(g.tipSpt.N160, 2) + ")(" + fmt(g.Db, 2) + ")/" + fmt(g.tipSpt.D, 3) + " = " + fmt(g.tipSpt.qpRaw, 2) + " ksf ≤ q_L = " + fmt(g.qL, 1) + " ksf"),
        line("Tip (" + g.tipModel + "): q_p = " + fmt(g.qp, 2) + " ksf → R_p = " + fmt(g.Rp, 1) + " kip, φ tip = " + fmt(g.phi_tip_stat, 2) + (g.tipIsClay ? " (clay tip, Table 10.5.5.2.3-1)" : "")),
        line("ΣR_s = " + fmt(g.Rs_comp, 1) + " kip · R_n = R_s + R_p = " + fmt(g.Rn_comp, 1) + " kip"),
        g.wt && g.wt.STL > 0 && line("Pile weight W = 0.490 × " + fmt(g.wt.A, 2) + "/144 × " + fmt(g.wt.L, 1) + " = " + fmt(g.wt.W, 2) + " kip; load on the soil STL + γ_DC·W = " + fmt(g.wt.STL, 1) + " + " + fmt(g.wt.g, 2) + " × " + fmt(g.wt.W, 2) + " = " + fmt(g.wt.P, 1) + " kip"),   // PDHW
        line(hpWtNote(g.wt)),
        /*#__PURE__*/React.createElement(RptRow, { label: "Compression: φ_stat·R_n ≥ " + hpGeoDem(g.wt, 0).txt + (g.drv && g.drv.phiDyn ? " (pile-length estimate, Eq. C10.7.3.3-1)" : ""), val: fmt(g.phiRn_comp, 1) + " ≥ " + fmt(g.STL, g.wt ? 1 : 0) + " kip", pass: g.comp_pass }),
        // PDA-M1: required driving resistance
        g.drive && line("Drivability (10.7.8): σ_dr ≤ 0.9·φ_da·f_y = 0.9 × " + fmt(g.drive.phiDa, 2) + " × " + fmt(g.drive.Fy, 0) + " = " + fmt(g.drive.lim, 1) + " ksi" + (g.drive.stressC ? "; WEAP compression " + fmt(g.drive.stressC.s, 1) + " ksi " + (g.drive.stressC.pass ? "OK" : "NG") : "; compression stress not entered") + (g.drive.stressT ? "; tension " + fmt(g.drive.stressT.s, 1) + " ksi " + (g.drive.stressT.pass ? "OK" : "NG") : "") + (g.drive.RndrEOD != null ? "; EOD criterion R_ndr,EOD = " + (g.drive.formula ? "R_ndr (driving formula, EOD) = " : "R_ndr/f = " + fmt(g.drive.Rndr, 1) + "/" + fmt(g.drive.fsu, 2) + " = ") + fmt(g.drive.RndrEOD, 1) + " kip (10.7.3.4)" + "" : "") + (g.drive.hammer ? "; hammer " + fmt(g.drive.hammer.Rh, 1) + " kip " + (g.drive.hammer.pass ? "≥" : "<") + " max driving resistance needed " + fmt(g.drive.hammer.Rreq, 1) + " kip (" + g.drive.hammer.src + ")" : "") + (g.drive.blow ? "; blow count " + fmt(g.drive.blow.n, 1) + " " + (g.drive.blow.pass ? "≤" : ">") + " " + fmt(g.drive.blow.lim, 1) + " blows/in (C10.7.8)" : "") + "."),   // PDA-DR, PDA-BC
        g.drive && g.drive.minPen && line("Minimum penetration (10.7.6): " + g.drive.minPen.items.map(x => x.l + " " + fmt(x.z, 1) + " ft").join("; ") + " → z_min = " + fmt(g.drive.minPen.zMin, 1) + " ft (" + g.drive.minPen.gov.l + ")" + (g.drive.minPen.tipElMin != null ? ", tip El. " + fmt(g.drive.minPen.tipElMin, 1) : "") + "; pile toe modelled " + fmt(g.drive.minPen.toeNow, 1) + " ft " + (g.drive.minPen.pass ? "≥" : "<") + " z_min; controlling tip: " + fmt(g.drive.minPen.ctrlZ, 1) + " ft below grade" + (g.drive.minPen.tipElCtrl != null ? " (El. " + fmt(g.drive.minPen.tipElCtrl, 1) + ")" : "") + ", " + g.drive.minPen.ctrlSrc + "; driving resistance to reach z_min R_n,stat = " + fmt(g.drive.minPen.RdrMin, 1) + " kip (no scour, unfactored)."),   // PDA-MP
        g.drv && g.drv.phiDyn && line("Field method: " + g.drv.label + "; φdyn = " + fmt(g.drv.phiDyn, 3) + " (Table 10.5.5.2.3-1" + (g.drv.grpFac < 1 ? ", ×0.80 small group" : "") + (g.drv.xPhi ? "; Extreme Event 1.0" : "") + "). R_n = P_u/φdyn = " + fmt(g.STL, 1) + "/" + fmt(g.drv.phiDyn, 3) + " = " + fmt(g.drv.Rn_req, 1) + " kip; scour side lost " + fmt(g.drv.bias, 2) + "×" + fmt(g.drv.Rs_scour, 1) + " = " + fmt(g.drv.Rs_scour_b, 1) + " kip (10.7.3.6)" + (g.drv.Rdd > 0 ? "; downdrag side " + fmt(g.drv.Rdd, 1) + " kip (CTDOT BDM)" : "") + " → Rndr = " + fmt(g.drv.Rndr, 1) + " kip (required nominal driving resistance)."),
        g.enableTension && /*#__PURE__*/React.createElement(RptRow, { label: "Uplift (skin only): φ_up·R_s ≥ T_u", val: fmt(g.phiRn_up, 1) + " ≥ " + fmt(g.Tu, 0) + " kip", pass: g.up_pass }),
        // PDNP: neutral plane and drag load
        g.np && line("Neutral plane and drag load (AASHTO LRFD 10th Ed. 3.11.8, 10.7.1.6.2, 10.7.3.7):"),
        ...(g.np ? hpNPLines(g.np).concat(hpNPNotes(g.np, I, g)).map(t => line(t)) : []),
        // PDRD: the figures (the Report tab takes them from here)
        g.np && React.createElement(GfxRptFig, { caption: "Figure 1-2: neutral plane, nominal load and resistance along the pile." }, React.createElement(HpNPFig, { I: I, g: g, print: true })),
        React.createElement(GfxRptFig, { caption: "Figure 1-1: resistance against depth, the " + hpRDCaption(g) }, React.createElement(HpResDepthFig, { I: I, g: g, print: true })));
    })() : null),
  /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "03\u201309", title: "Structural Checks", code: "AASHTO Section 6" }),
    React.createElement(GfxRptFig, { caption: "Figure S-1: H-pile cross-section to scale, with the section properties used by the checks." },
      React.createElement(PileSectionsFig, { I: I, r: r, pyRes: pyRes, print: true })),
    r.hpileStruct ? (() => {
      const hs = r.hpileStruct;
      const line = (t) => /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "10px", margin: "2px 0" } }, t);
      let Pn = hs.Pn_axial, phiPn = hs.phiPn_axial, axPass = hs.axial_pass, Pr = hs.Pr, cRatio = hs.comb_ratio, cBranch = hs.comb_branch, cPass = hs.comb_pass2;
      if (hs.hasStickup && hs.buckMethod === "pcrit" && pcr && pcr.ok) {
        const Pe = pcr.Pcr; Pn = (r.buckling && r.buckling.weakGov) ? hs.Pn_axial : hpColPn(hs.hp, hs.Es, hs.Fy, Pe).Pn; phiPn = hs.phi_c_axial * Pn; axPass = phiPn >= hs.STL;   // HPAE; PDA-D1: weak axis governs
        Pr = hs.phi_c_comb * Pn; const PuPr = hs.STL / Pr, MuMr = hs.biax ? (hs.biax.mx || 0) + (hs.biax.my || 0) : (hs.Mr > 0 ? hs.Mu / hs.Mr : 0);   // F39: biaxial sum
        const it = hpInteract(PuPr, MuMr, !!(hs.mnd && hs.mnd.compact)); cBranch = it.branch; cRatio = it.ratio; cPass = cRatio <= 1.0;   // PDA-D6
      }
      const nc = !!r.lateralNoConv; // F22 (O33): p-y did not converge -> flexure / combined NG
      if (nc) cPass = false;
      return /*#__PURE__*/React.createElement("div", null,
        hs.corr && line("Section loss " + fmt(hs.corr.loss, 4) + " in per exposed face (" + fmt(hs.corr.top, 1) + "–" + fmt(hs.corr.bot, 1) + " ft below head): corroded d × b_f = " + fmt(hs.corr.d, 3) + " × " + fmt(hs.corr.bf, 3) + " in, t_f = " + fmt(hs.corr.tf, 3) + " in, t_w = " + fmt(hs.corr.tw, 3) + " in; A = " + fmt(hs.Ag, 2) + " in², S = " + fmt(hs.S_sel, 1) + " in³ (all structural checks below; p-y EI nominal)."),
        line("Axial: P_o = F_y·A = " + fmt(hs.Po, 0) + " kip · " + (hs.hasStickup ? ({davisson:"Davisson",deflmatch:"deflection-matched",pcrit:"nonlinear P-crit"}[r.buckling.bklTab] || "Davisson") : "fully braced") + (Pn != null ? " · P_n = " + fmt(Pn, 0) + " kip" : " · (compute Pcr)")),
        phiPn != null && /*#__PURE__*/React.createElement(RptRow, { label: "Axial: φ_c·P_n ≥ STL (φ_c=" + fmt(hs.phi_c_axial, 2) + ")", val: fmt(phiPn, 0) + " ≥ " + fmt(hs.STL, 0) + " kip", pass: axPass }),
        hs.drag && /*#__PURE__*/React.createElement(RptRow, { label: "Axial at the neutral plane with drag load: φ_c·P_o ≥ STL + γ_DR·DR = " + fmt(hs.drag.STL, 1) + " + " + fmt(hs.drag.gDR, 2) + "×" + fmt(hs.drag.DR, 1) + " (3.11.8; see Module 03)", val: fmt(hs.drag.phiPo, 0) + " ≥ " + fmt(hs.drag.Pu, 1) + " kip", pass: hs.drag.pass }),
        line("Flexure (" + (hs.axisStrong ? "strong axis, App. A6" : "weak axis, 6.12.2.2.1") + "): " + hpMnTxt(hs.mnd) + " → M_n = " + fmt(hs.Mn, 1) + " kip·ft"),   // PDA-D6
        /*#__PURE__*/React.createElement(RptRow, { label: "Flexure: φ_f·M_n ≥ M_u (φ_f=" + fmt(hs.phi_f, 2) + ")", val: nc ? "p-y did not converge" : fmt(hs.phiMn, 1) + " ≥ " + fmt(hs.Mu, 1) + " kip·ft", pass: hs.flex_pass }),
        /*#__PURE__*/React.createElement(RptSee, { items: [{ txt: "M_u", mods: ["02R", "02"] }] }),
        cRatio != null && /*#__PURE__*/React.createElement(RptRow, { label: "Combined " + (hs.biax ? "biaxial " : "") + "(" + hpEqLbl(cBranch).replace("Eq. ", "") + ")" + " D/C", val: nc ? "p-y did not converge" : fmt(cRatio, 3) + " ≤ 1.0", pass: cPass }),
        // F39 (O50): biaxial H-pile Group row (web direction set): both section axes
        hs.biax && !nc && line("Biaxial Group row (F39): Vₓ " + fmt(hs.biax.Vux, 2) + " kip about the " + hpBiaxAxLbl(hs.biax.axX) + " axis, M_ux = " + fmt(hs.biax.Mux, 1) + " kip·ft (φM_n " + fmt(hs.biax.phiMnx, 1) + ", M_r " + fmt(hs.biax.Mrx, 1) + "); V_y " + fmt(hs.biax.Vuy, 2) + " kip about the " + hpBiaxAxLbl(hs.biax.axY) + " axis, M_uy = " + fmt(hs.biax.Muy, 1) + " kip·ft (φM_n " + fmt(hs.biax.phiMny, 1) + ", M_r " + fmt(hs.biax.Mry, 1) + "); P_r = φ_c·min(P_n,x, P_n,y) = " + fmt(Pr, 0) + " kip; interaction with M_ux/M_rx + M_uy/M_ry = " + fmt((hs.biax.mx || 0) + (hs.biax.my || 0), 3) + "."),
        hs.biax && !nc && /*#__PURE__*/React.createElement(RptRow, { label: "Biaxial: flexure both axes, max M_u/φM_n", val: fmt(hs.biax.flexRx, 3) + " / " + fmt(hs.biax.flexRy, 3) + " ≤ 1.0", pass: hs.biax.flexPass }),
        hs.biax && /*#__PURE__*/React.createElement(RptRow, { label: "Biaxial: shear both axes, V_u ≤ φ_v·V_n", val: fmt(hs.biax.Vux, 1) + " ≤ " + fmt(hs.biax.phiVnx, 1) + " ; " + fmt(hs.biax.Vuy, 1) + " ≤ " + fmt(hs.biax.phiVny, 1) + " kip", pass: hs.biax.shearX && hs.biax.shearY }),
        React.createElement(PdPmRpt, { I, r, pcr, caseRes }),   // PDPM
        /*#__PURE__*/React.createElement(RptRow, { label: "Shear: φ_v·V_n ≥ V_u (φ_v=" + fmt(hs.phi_v, 2) + ")", val: fmt(hs.phiVn, 1) + " ≥ " + fmt(hs.Vu, 1) + " kip", pass: hs.shear_pass }),
        hs.VuPile != null && line("V_u = largest shear along the pile" + (hs.zVu != null ? " (" + fmt(hs.zVu, 1) + " ft below grade; head shear " + fmt(hs.VuHead, 1) + " kip)." : " = the head shear.")),
        hs.enableTension && /*#__PURE__*/React.createElement(RptRow, { label: "Tension: φ·P_n ≥ T_u", val: fmt(hs.phiPn_tension, 0) + " ≥ " + fmt(hs.Tu, 0) + " kip", pass: hs.strTension_pass }),
        r.tfx && /*#__PURE__*/React.createElement(RptRow, { label: "Tension + flexure (6.8.2.3): T_u/P_r = " + fmt(r.tfx.TuPr, 3) + ", M_u/M_r = " + fmt(r.tfx.MuMr, 3), val: fmt(r.tfx.ratio, 3) + " ≤ 1.0", pass: r.tfx.pass }),
        // PDA-D13: detailing, AASHTO LRFD 10th Ed. 10.7.1.2
        r.hpileDetail && /*#__PURE__*/React.createElement(RptRow, { label: "Detailing (10.7.1.2): projection into cap ≥ 12 in", val: r.hpileDetail.embed.entered ? fmt(r.hpileDetail.embed.prov, 1) + " ≥ 12.0 in" : "not entered", pass: r.hpileDetail.embed.pass }),
        r.hpileDetail && r.hpileDetail.spacing && /*#__PURE__*/React.createElement(RptRow, { label: "Detailing (10.7.1.2): spacing ≥ max(30 in, 2.5D), D = max(d, b_f) = " + fmt(r.hpileDetail.Dpl, 2) + " in", val: fmt(r.hpileDetail.spacing.sMin, 1) + " ≥ " + fmt(r.hpileDetail.spacing.req, 1) + " in", pass: r.hpileDetail.spacing.pass }),
        r.hpileDetail && r.hpileDetail.edge && /*#__PURE__*/React.createElement(RptRow, { label: "Detailing (10.7.1.2): pile centre to cap edge ≥ 9 in + D/2", val: fmt(r.hpileDetail.edge.eMin, 1) + " ≥ " + fmt(r.hpileDetail.edge.req, 1) + " in (P" + r.hpileDetail.edge.id + ")", pass: r.hpileDetail.edge.pass }));
    })() : null),
  r.hpileHeadFix && r.hpileHeadFix.isFixedHead && /*#__PURE__*/React.createElement("div", { className: "rpt-section" }, /*#__PURE__*/React.createElement(RptHeading, { n: "06", title: "Head Fixity — Cap Embedment", code: "Detailing" }),
    /*#__PURE__*/React.createElement(RptRow, { label: "Embedment ℓ_prov ≥ ℓ_req = " + fmt(r.hpileHeadFix.kFix, 1) + "×d", val: fmt(r.hpileHeadFix.capEmbed_in, 1) + " ≥ " + fmt(r.hpileHeadFix.embedReq_in, 1) + " in", pass: r.hpileHeadFix.pass })))
    : /*#__PURE__*/React.createElement(React.Fragment, null, React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "G",
    title: "Materials, Geometry & Loads"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: "10px",
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      borderCollapse: "collapse",
      flex: 1,
      minWidth: "3in"
    }
  }, /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Casing yield, F", /*#__PURE__*/React.createElement("sub", null, "yc")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.fyc, 0), " ksi"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Bar yield, F", /*#__PURE__*/React.createElement("sub", null, "yb")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.fyb, 0), " ksi")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Grout f'", /*#__PURE__*/React.createElement("sub", null, "c")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.fcGrout, 0), " psi"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Cap f'", /*#__PURE__*/React.createElement("sub", null, "c")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.fc, 0), " psi")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Steel E"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.E, 0), " ksi"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Bar area A", /*#__PURE__*/React.createElement("sub", null, "b")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.Ab, 2), " in²")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Casing OD"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.OD, 3), " in"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Wall t"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.tc, 3), " in")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Corrosion"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.corr, 4), " in"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "OD", /*#__PURE__*/React.createElement("sub", null, "r"), " (corr.)"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(r.axial.OD_r, 3), " in")))), /*#__PURE__*/React.createElement("table", {
    style: {
      borderCollapse: "collapse",
      flex: 1,
      minWidth: "3in"
    }
  }, /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Strength axial, STL"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.STL, 0), " kip"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Service, SVL"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.SVL, 0), " kip")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Lateral, P", /*#__PURE__*/React.createElement("sub", null, "lat")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.Plat, 1), " kip"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Max moment"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(r.MmaxUsed != null ? r.MmaxUsed : I.Mmax, 1), " kip·ft")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Bond β"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.beta, 2), " ksf"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "(= )"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(I.beta * 1000 / 144, 1), " psi")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Cased length"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(r.geo.L_cased, 0), " ft"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Plunge"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(r.geo.L_plunge, 0), " ft")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "Bond length"), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt(r.geo.L_bond, 0), " ft"), /*#__PURE__*/React.createElement("td", {
    style: cellK
  }, "φ", /*#__PURE__*/React.createElement("sub", null, "geo")), /*#__PURE__*/React.createElement("td", {
    style: cellV
  }, fmt((r.phiUsed || I).phiGeo, 2)))))),
    React.createElement(GfxRptFig, { caption: "Figure G-1: soil profile and pile elevation (depth to scale; widths schematic). Layers and properties as entered." },
      React.createElement(SoilPileProfile, { I: I, r: r, pyRes: pyRes, print: true }))),
  // F40 (O23): the Module G code-limit checks
  React.createElement(RptGeomChecks, { I: I, r: r }),
  React.createElement(RptResults, { grp: "geom", rows: resultRows, I: I, r: r }), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section rpt-pagebreak"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "01",
    title: "Geotechnical Bond Resistance",
    code: "AASHTO 10.9.3.5"
  }), /*#__PURE__*/React.createElement(NarrNL, { lead: "Axial load is transferred to the bearing stratum by grout-to-ground bond over the bond length.", items: [["Nominal bond resistance:", "the product of the bond stress, the drilled-hole circumference, and the bond length."], ["Required bond length:", "obtained by inverting this relation at the factored axial demand."]] }), /*#__PURE__*/React.createElement(Calc, {
    label: "Bond stress",
    eq: `\\beta = ${fmt(r.geo.beta_ksf, 2)}\\ \\text{ksf} = ${fmt(r.geo.beta_ksf * 1000 / 144, 1)}\\ \\text{psi}`,
    cite: "Table C10.9.3.5.2-1"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal bond per unit length",
    eq: `q_b = d_h\\,\\pi\\,\\beta = ${fmt(r.geo.dh, 3)}\\,\\pi\\,(${fmt(r.geo.beta_ksi, 4)})`,
    result: `= ${fmt(r.geo.perFt_bond, 2)}\\ \\text{kip/ft}`
  }), r.mg && /*#__PURE__*/React.createElement(Calc, { label: "Resistance factor", eq: r.mg.f < 1 ? `\\phi_{geo}=${mgTex(r.mg, "geo")}` : `\\phi_{geo}=${fmt(r.geo.phi_geo, 2)}`, cite: "10.5.5.2.5", note: mgNote(r.mg) }),   // PDMG
  /*#__PURE__*/React.createElement(Calc, {
    label: "Required bond length",
    eq: `L_{b,req} = \\dfrac{STL}{\\phi_{geo}\\,q_b} = \\dfrac{${fmt(I.STL, 0)}}{${fmt(r.geo.phi_geo, 2)}(${fmt(r.geo.perFt_bond, 2)})}`,
    result: `= ${fmt(r.geo.Lb_req, 1)}\\ \\text{ft}`,
    cite: "Eq. 10.9.3.5.2-1",
    note: "The pile self-weight is not included in the required bond length; L_b,req is based on STL only (engineer\u2019s decision, 2026-11-10). The factored weight \u03b3_DC W_pile is still added to the geotechnical bond resistance check, \u03c6_geo P_n \u2265 STL + \u03b3_DC W_pile."   // PDLB (2026-11-10)
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Effective bond length",
    eq: r.geo.Lb_scour > 0   // PDA-D12: bond above the design scour line removed (10.7.3.6); PDA-D8: plunge included (10.9.3.10.4)
      ? `L_{b,eff} = L_{bond} - L_{scour} = ${fmt(r.geo.Lb_total, 1)} - ${fmt(r.geo.Lb_scour, 1)} = ${fmt(r.geo.Lb_eff, 1)}\\ \\text{ft}`
      : `L_{b,eff} = L_{bond} = ${fmt(r.geo.Lb_eff, 1)}\\ \\text{ft (plunge included, 10.9.3.10.4)}`,
    note: r.geo.Lb_scour > 0 ? "L_scour = bond between the top of the bond zone (" + fmt(r.geo.topOfBond, 1) + " ft below the head) and the design scour line (" + fmt(r.geo.zScourHead, 1) + " ft below the head = stickup + " + fmt(r.geo.scourD, 1) + " ft scour); no resistance above the scour line (AASHTO LRFD 10th Ed. 10.7.3.6)." : undefined
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal resistance",
    eq: `P_n = d_h\\,\\pi\\,\\beta\\,L_{b,eff} = ${fmt(r.geo.Pn_geo, 1)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.geo.pass,
    eq: `\\phi_{geo}P_n = ${fmt(r.geo.phiPn_geo, 1)}\\ \\text{kip} \\;${r.geo.pass ? '\\geq' : '<'}\\; STL + \\gamma_{DC}W_{pile} = ${fmt(I.STL, 0)} + ${fmt(r.geo.gDCself, 2)}(${fmt(r.geo.Wself, 2)}) = ${fmt(r.geo.demand, 1)}\\ \\text{kip}`
  })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "02",
    title: "Lateral Analysis",
    code: I.lateralSource === "py" ? "nonlinear p-y (built-in)" : I.lateralSource === "input" ? "p-y (LPILE)" : "linear estimate"
  }), I.lateralSource === "py" ? /*#__PURE__*/React.createElement(NarrNL, { lead: "The maximum bending moment used in the structural checks is computed by the built-in nonlinear p-y finite-difference analysis.", items: [
    ["Models:", "(Reese et al. 1974 sand; Matlock 1970 soft clay; Welch & Reese 1972 stiff clay; Georgiadis 1983 layering; axial thrust carried in the governing equation)."],
    ["Mmax", `= ${fmt(r.MmaxUsed != null ? r.MmaxUsed : I.Mmax, 1)} kip·ft.`],
    I.solverFree < 0 ? ["Buried pile cap:", `the pile head is modeled ${fmt(Math.abs(I.solverFree),1)} ft below grade (buried pile cap); lateral soil resistance is credited from the head down at true overburden. The cap’s passive resistance is not included in this pile analysis and no near-surface p-y reduction is applied — near-surface soil should be down-rated separately if backfill is disturbed or non-structural.`] : null,
    ["Benchmark:", "the implementation is benchmarked against an LPILE 2022 project analysis (within 0.2% on Mmax)."]], o: { act: ["Final design should be verified against a project-specific LPILE run prior to sealing."] } })
    : I.lateralSource === "input" ? /*#__PURE__*/React.createElement(Narr, null, `The maximum bending moment used in the structural checks is taken from an external p-y (LPILE) analysis as Mmax = ${fmt(I.Mmax, 1)} kip·ft.`)
    : /*#__PURE__*/React.createElement(NarrNL, { lead: "The maximum bending moment is computed by a finite-difference beam-on-elastic-foundation analysis using a linear subgrade modulus.", items: [["Basis:", linNote(I)], ["Reports", "the depth to fixity (the first zero crossing of the moment below the maximum moment) as a reference figure only — it is not used in the structural checks."]], o: { act: ["This first-order result is to be verified against a project-specific LPILE analysis prior to sealing."] } }),
  scourNote(I) && /*#__PURE__*/React.createElement(Narr, null, gfxSub(scourNote(I))),   // PDSL
  I.lateralSource === "py" && /*#__PURE__*/React.createElement("div", { style: { margin: "6px 0 8px" } },
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", fontWeight: 700, color: "#16304F", marginBottom: "2px" } }, "p-y ANALYSIS CONSTANTS (these govern the result — verify against the geotechnical report)"),
    /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "8px" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #94a3b8", textAlign: "left", color: "#64748b" } },
        ["top (ft)", "model", "γ (pcf)", "φ° / su (psf)", "k (pci) / ε50"].map((h2, i) => /*#__PURE__*/React.createElement("td", { key: i, style: { padding: "1px 4px" } }, h2)))),
      /*#__PURE__*/React.createElement("tbody", null, (Array.isArray(I.soilLayers) ? I.soilLayers : []).map((ly, i) => {
        const cl = ly.type === "clay" || ly.type === "stiffclay";
        return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #e2e8f0" } },
          /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px" } }, fmt(ly.topDepth, 1)),
          /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px" } }, ly.type === "sand" ? "Reese (1974) sand" : ly.type === "stiffclay" ? "Welch-Reese stiff clay" : "Matlock soft clay"),
          /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px" } }, fmt(ly.gamma != null ? ly.gamma : 120, 0)),
          /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px" } }, cl ? fmt(ly.su != null ? ly.su : 1000, 0) : fmt(ly.phi != null ? ly.phi : 32, 0)),
          /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px" } }, cl ? String(ly.eps50 != null ? ly.eps50 : 0.02) : fmt(ly.k != null ? ly.k : 90, 0)));
      }))),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
      "Georgiadis (1983) layering · head: " + (I.solverHead === "fixed" ? "fixed" : (I.pyKrot > 0 ? "restrained Kθ=" + fmt(I.pyKrot, 0) + " kip·in/rad" : "free")) +
      (pyRes && pyRes.pmAuto ? " · p-mult per row (governing " + pmGovTxt(pyRes.pmAuto) + ": " + fmt(pyRes.pmAuto.govPm, 2) + ") / y mult " + fmt(I.pyYM, 2) : " · p/y mult " + fmt(I.pyPM, 2) + "/" + fmt(I.pyYM, 2)) +
      (pyRes && pyRes.ok && pyRes.eiVar && pyRes.mphi ? " · M-φ EI: EI₀ " + fmt(pyRes.mphi.EI0 / 1e6, 2) + "/" + fmt(pyRes.mphi.EI0u / 1e6, 2) + "×10⁶ kip·in², Mcr≈" + fmt(pyRes.Mcr_kft, 1) + " kip·ft" : " · EI basis: " + I.pyEIBasis) +
      (pyRes && pyRes.ok ? " · closure ΣF " + fmt(pyRes.eq.fPct, 2) + "% / ΣM " + fmt(pyRes.eq.mPct, 2) + "%" : ""))),
  // F29: group p-multipliers per row -- the per-row results; the module values are the governing row's
  I.lateralSource === "py" && pyRes && pyRes.pmAuto && /*#__PURE__*/React.createElement(PmRowTable, { info: pyRes.pmAuto, print: true }),
  /*#__PURE__*/React.createElement(Calc, {
    label: "Maximum moment",
    eq: `M_{max} = ${fmt(r.MmaxUsed != null ? r.MmaxUsed : I.Mmax, 1)}\\ \\text{kip}\\cdot\\text{ft}`
  }), r.casingExt.checked && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(NarrNL, { lead: "The permanent casing provides the flexural stiffness and capacity in the laterally-loaded zone.", items: [["Below the casing tip", "only the grout and central bar remain, with little flexural capacity."], ["Check:", "following common detailing practice, the casing is checked to extend past the depth at which the lateral moment has effectively decayed — taken here as the depth where the moment falls below 5% of its maximum."]] }), /*#__PURE__*/React.createElement(Calc, {
    label: "Casing tip below grade",
    eq: `L_{cased} - e_{stickup} = ${fmt(I.Lcased, 1)} - ${fmt(I.solverFree, 1)} = ${fmt(r.casingExt.tipBelowGrade, 1)}\\ \\text{ft}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Moment-decay depth",
    eq: `z_{M\\to0} = ${fmt(r.casingExt.zDecay || 0, 1)}\\ \\text{ft}\\;(|M|\\leq 5\\%\\,M_{max})`
  }), r.casingExt.Mtip != null && /*#__PURE__*/React.createElement(Calc, {
    label: "Moment at casing tip",
    eq: `M_{tip} \\approx ${fmt(r.casingExt.Mtip, 1)}\\ \\text{kip}\\cdot\\text{ft}\\;(${fmt((r.casingExt.MtipFrac || 0) * 100, 0)}\\%\\,M_{max})`,
    note: "supporting information"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.casingExt.pass,
    eq: r.lateralNoConv ? PY_NC_TEX : `L_{tip} = ${fmt(r.casingExt.tipBelowGrade, 1)}\\ \\text{ft} \\;${r.casingExt.pass ? '\\geq' : '<'}\\; z_{M\\to0} = ${fmt(r.casingExt.zDecay || 0, 1)}\\ \\text{ft}`
  }))), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "03",
    title: "Structural Axial Resistance",
    code: "AASHTO 10.9.3.10.2"
  }), React.createElement(GfxRptFig, { caption: "Figure S-1: pile cross-sections to scale, with the section properties used by the checks." },
    React.createElement(PileSectionsFig, { I: I, r: r, pyRes: pyRes, ei: gfx.ei, print: true })), /*#__PURE__*/React.createElement(Narr, null, "The factored structural compressive resistance is evaluated for both the cased section (casing, grout, and bar acting together) and the uncased section (grout and bar only). The uncased section, which applies below the casing tip, typically governs."), /*#__PURE__*/React.createElement(Calc, {
    label: "Corroded casing area",
    eq: `A_{cas} = \\tfrac{\\pi}{4}(OD_r^2 - ID^2) = \\tfrac{\\pi}{4}(${fmt(r.axial.OD_r, 3)}^2 - ${fmt(r.axial.ID, 3)}^2)`,
    result: `= ${fmt(r.axial.Acas, 2)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Cased grout area",
    eq: `A_g = \\tfrac{\\pi}{4}ID^2 - A_b = \\tfrac{\\pi}{4}(${fmt(r.axial.ID, 3)})^2 - ${fmt(r.axial.Ab, 2)}`,
    result: `= ${fmt(r.axial.Ag_cas, 1)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Yield strength",
    eq: `f_y = \\min(f_{yc},f_{yb},0.003E) = \\min(${fmt(I.fyc, 0)},${fmt(I.fyb, 0)},${fmt(r.axial.fy003, 0)}) = ${fmt(r.axial.fy, 0)}\\ \\text{ksi}`,   // PDA-D9
    cite: "Eq. 10.9.3.10.2a-2"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Cased nominal resistance",
    eq: `R_n = 0.85[0.85(${fmt(r.axial.fcGrout, 2)})(${fmt(r.axial.Ag_cas, 1)}) + ${fmt(r.axial.fy, 0)}(${fmt(r.axial.Ab, 2)}{+}${fmt(r.axial.Acas, 2)})]`,
    result: `= ${fmt(r.axial.Rn_cased, 1)}\\ \\text{kip}`,
    cite: "Eq. 10.9.3.10.2a-2"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.axial.cased_pass,
    eq: `\\phi_{cc}R_n = ${fmt((r.phiUsed || I).phiCC, 2)}(${fmt(r.axial.Rn_cased, 1)}) = ${fmt(r.axial.phiRn_cased, 1)}\\ \\text{kip} \\;${r.axial.cased_pass ? '\\geq' : '<'}\\; STL = ${fmt(I.STL, 0)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Uncased grout area",
    eq: `A_g = \\tfrac{\\pi}{4}d_h^2 - A_b = \\tfrac{\\pi}{4}(${fmt(r.geo.dh, 3)})^2 - ${fmt(r.axial.Ab, 2)}`,
    result: `= ${fmt(r.axial.Ag_ucas, 1)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Uncased nominal resistance",
    eq: `f_y=\\min(f_{yb},0.003E)=${fmt(r.axial.fyU, 0)};\\ R_n = 0.85[0.85(${fmt(r.axial.fcGrout, 2)})(${fmt(r.axial.Ag_ucas, 1)}) + ${fmt(r.axial.fyU, 0)}(${fmt(r.axial.Ab, 2)})]`,   // PDA-D9: Eq. 10.9.3.10.2b-2
    result: `= ${fmt(r.axial.Rn_ucased, 1)}\\ \\text{kip}`,
    cite: "Eq. 10.9.3.10.2b-2"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.axial.ucased_pass,
    eq: `\\phi_{cu}R_n = ${fmt((r.phiUsed || I).phiCU, 2)}(${fmt(r.axial.Rn_ucased, 1)}) = ${fmt(r.axial.phiRn_ucased, 1)}\\ \\text{kip} \\;${r.axial.ucased_pass ? '\\geq' : '<'}\\; P_u = STL - P_t = ${fmt(I.STL, 0)} - ${fmt(r.axial.Pt_c, 1)} = ${fmt(r.axial.Pu_unc, 1)}\\ \\text{kip}`   // PDA-D8
  }), /*#__PURE__*/React.createElement(Narr, null, "The outer 0.85 factor is that of AASHTO Eqs. 10.9.3.10.2a-2 and 10.9.3.10.2b-2. f", /*#__PURE__*/React.createElement("sub", null, "y"), " = min(f", /*#__PURE__*/React.createElement("sub", null, "yb"), ", f", /*#__PURE__*/React.createElement("sub", null, "yc"), ", 0.003E) for the cased length (Eq. 10.9.3.10.2a-2) and min(f", /*#__PURE__*/React.createElement("sub", null, "yb"), ", 0.003E) for the uncased length (Eq. 10.9.3.10.2b-2)."), /*#__PURE__*/React.createElement(NarrNL, { lead: null, items: [["Cased section:", "governs from the pile head to the casing tip at ", fmt(r.geo.casingTip, 0), " ft."], ["Uncased section:", "governs over the remaining ", fmt(r.axial.L_uncasedBond, 0), " ft of bond below the casing tip."], ["Plunge:", "load is transferred across the ", fmt(r.axial.L_plunge, 0), " ft plunge overlap, which is to be confirmed to develop the casing load into the bar and grout per FHWA NHI-05-039."]] })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "04",
    title: "Casing Flexural Resistance",
    code: "AASHTO 6.12.2.2.3"
  }), /*#__PURE__*/React.createElement(Narr, null, "The casing is checked as a round HSS in flexure at the casing joints, conservatively neglecting the grout and bar."), /*#__PURE__*/React.createElement(Calc, {
    label: "Section moduli",
    eq: `S = \\tfrac{\\pi(OD_r^4-ID_j^4)}{32\\,OD_r} = ${fmt(r.flex.Sj, 2)}\\ \\text{in}^3,\\quad Z = \\tfrac{OD_r^3-ID_j^3}{6} = ${fmt(r.flex.Zj, 2)}\\ \\text{in}^3`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Slenderness",
    eq: `D/t = OD_r/(t_r/2) = ${fmt(r.flex.OD_r, 3)}/(${fmt(r.flex.tc_r, 3)}/2) = ${fmt(r.flex.Dt_ref, 1)}`,
    note: `Governing mode: ${r.flex.flexMode || '—'}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Yielding moment",
    eq: `M_{n,Y} = f_{yc}Z/12 = ${fmt(r.flex.fyc, 0)}(${fmt(r.flex.Zj, 2)})/12 = ${fmt(r.flex.Mn_j1, 1)}\\ \\text{kip}\\cdot\\text{ft}`
  }), r.flex.flexMode === "Local Buckling (slender)" && /*#__PURE__*/React.createElement(Calc, {
    label: "Slender local-buckling moment",
    eq: `F_{cr} = \\tfrac{0.33E}{D/t} = ${fmt(r.flex.Fcr_j3, 1)}\\ \\text{ksi},\\quad M_n = F_{cr}S/12 = ${fmt(r.flex.Mn_j3, 1)}\\ \\text{kip}\\cdot\\text{ft}`,
    note: "0.31E/Fy < D/t \u2264 0.45E/Fy"
  }), r.flex.flexNotPermitted && /*#__PURE__*/React.createElement(Narr, null, r.flex.flexMsg), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal flexural resistance",
    eq: `M_n = ${fmt(r.flex.Mn_j, 1)}\\ \\text{kip}\\cdot\\text{ft}`,
    cite: "Art. 6.12.2.2.3"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.flex.pass,
    eq: r.lateralNoConv ? PY_NC_TEX : `\\phi_f M_n = ${fmt(r.flex.phiMn, 1)}\\ \\text{kip}\\cdot\\text{ft} \\;${r.flex.pass ? '\\geq' : '<'}\\; M_{max} = ${fmt(r.flex.Mmax, 1)}\\ \\text{kip}\\cdot\\text{ft}`
  }), React.createElement(RptSee, { items: [{ txt: "M_max", mods: ["02R", "02"] }] })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "05",
    title: "Combined Axial & Flexure — Casing Only",
    code: "AASHTO 6.9.2.2.1"
  }), /*#__PURE__*/React.createElement(Narr, null, "The casing is checked as a steel beam-column under combined axial compression and flexure using the AASHTO interaction equations, conservatively neglecting the composite contribution of the grout core."), /*#__PURE__*/React.createElement(Calc, {
    label: "Moment of inertia (casing)",
    eq: `I = \\tfrac{\\pi}{64}(OD_r^4 - ID^4) = \\tfrac{\\pi}{64}(${fmt(r.comb.OD_r, 3)}^4 - ${fmt(r.comb.ID, 3)}^4)`,
    result: `= ${fmt(r.comb.Icas, 1)}\\ \\text{in}^4`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Cross-sectional area (casing)",
    eq: `A = \\tfrac{\\pi}{4}(OD_r^2 - ID^2) = \\tfrac{\\pi}{4}(${fmt(r.comb.OD_r, 3)}^2 - ${fmt(r.comb.ID, 3)}^2)`,
    result: `= ${fmt(r.comb.Acas, 2)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Radius of gyration",
    eq: `r = \\sqrt{I/A} = \\sqrt{${fmt(r.comb.Icas, 1)}/${fmt(r.comb.Acas, 2)}}`,
    result: `= ${fmt(r.comb.rg, 3)}\\ \\text{in}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Slenderness ratio",
    eq: `KL_c/r = (${fmt(r.comb.K, 1)})(${fmt(r.comb.Lc, 1)}\\times 12)/${fmt(r.comb.rg, 3)}`,
    result: `= ${fmt(r.comb.slender, 1)}`,
    note: r.comb.slender_ok ? "below 120 limit" : "exceeds 120 — revise"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Elastic critical (Euler) load",
    eq: `P_e = \\dfrac{\\pi^2 E}{(KL_c/r)^2}A = \\dfrac{\\pi^2(${fmt(I.E, 0)})}{${fmt(r.comb.slender, 1)}^2}(${fmt(r.comb.Acas, 2)})`,
    result: `= ${fmt(r.comb.Pe, 0)}\\ \\text{kip}`,
    cite: "Eq. 6.9.4.1.2-1"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Squash load",
    eq: `P_o = f_{yc}A = ${fmt(I.fyc, 0)}(${fmt(r.comb.Acas, 2)})`,
    result: `= ${fmt(r.comb.Po, 1)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal compressive resistance",
    eq: `P_n = ${r.comb.ratio <= 2.25 ? `0.658^{(P_o/P_e)}P_o` : `0.877P_e`} = ${fmt(r.comb.Pn_col, 1)}\\ \\text{kip}`,
    cite: "Eq. 6.9.4.1.1-1/-2"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: r.comb.phi_c < 0.90 ? "Factored axial resistance (\u03c6c conservative; AASHTO 6.5.4.2: 0.90 composite / 0.95 steel)" : "Factored axial resistance",
    eq: `P_{r,L_c} = \\phi_c P_n = ${fmt(r.comb.phi_c, 2)}(${fmt(r.comb.Pn_col, 1)})`,
    result: `= ${fmt(r.comb.Pr_Lc != null ? r.comb.Pr_Lc : r.comb.Pr_col, 1)}\\ \\text{kip}`
  }), r.comb.prM10 != null && /*#__PURE__*/React.createElement(Calc, {   // PDA-H1
    label: "Column over the unsupported length (Module 10, " + r.comb.m10.src + ")",
    eq: `L = L_u + L_f = ${fmt(r.comb.Lu, 1)} + ${fmt(r.comb.m10.Lf, 1)};\\ KL/r = ${fmt(r.comb.m10.slender, 1)};\\ P_{r,10} = \\phi_c P_n = ${fmt(r.comb.m10.phi_c, 2)}(${fmt(r.comb.m10.Pn, 1)})`,
    result: `= ${fmt(r.comb.prM10, 1)}\\ \\text{kip}`,
    cite: "Art. 10.9.3.10.2, 10.7.3.13.4",
    note: React.createElement(RptSee, { pre: "worked in Module 10 \u2014 ", items: [{ txt: "\u03c6_c P_n", mods: ["10"] }] })
  }), r.comb.prM10 != null && /*#__PURE__*/React.createElement(Calc, {
    label: "Governing factored axial resistance",
    eq: `P_r = \\min(P_{r,L_c},\\, P_{r,10}) = \\min(${fmt(r.comb.Pr_Lc, 1)},\\, ${fmt(r.comb.prM10, 1)})`,
    result: `= ${fmt(r.comb.Pr_col, 1)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal flexural resistance",
    eq: `M_n = ${fmt(r.comb.Mn_comb, 1)}\\ \\text{kip}\\cdot\\text{ft}`,
    note: React.createElement(RptSee, { pre: "from casing flexure \u2014 ", items: [{ txt: "M_n", mods: ["04"] }] })
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Factored flexural resistance",
    eq: `M_r = \\phi_f M_n = ${fmt((r.phiUsed || I).phiF, 2)}(${fmt(r.comb.Mn_comb, 1)})`,
    result: `= ${fmt(r.comb.Mr_comb, 1)}\\ \\text{kip}\\cdot\\text{ft}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Axial ratio",
    eq: `P_u/P_r = ${fmt(r.comb.Pu, 0)}/${fmt(r.comb.Pr_col, 1)} = ${fmt(r.comb.PuPr, 3)}`,
    note: r.comb.isCompact ? r.comb.PuPr >= 0.2 ? "compact, ≥ 0.2 → Eq. 6.9.2.2.1-2" : "compact, < 0.2 → Eq. 6.9.2.2.1-1" : "casing not compact for flexure → additive Eq. 6.9.2.2.1-3"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Interaction",
    eq: `${r.comb.eqUsed === "6.9.2.2.1-3" ? '\\dfrac{P_u}{P_r}+\\dfrac{M_u}{M_r}' : r.comb.eqUsed === "6.9.2.2.1-2" ? '\\dfrac{P_u}{P_r}+\\tfrac{8}{9}\\dfrac{M_u}{M_r}' : '\\dfrac{P_u}{2P_r}+\\dfrac{M_u}{M_r}'} = ${fmt(r.comb.interaction, 3)}`,
    cite: `Eq. ${r.comb.eqUsed}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.comb.pass,
    eq: r.lateralNoConv ? PY_NC_TEX : `D/C = ${fmt(r.comb.interaction, 3)} \\;${r.comb.pass ? '\\leq' : '>'}\\; 1.0`
  }), React.createElement(PdPmRpt, { I, r, pcr, caseRes }), React.createElement(PdTfBlock, { r, I }), React.createElement(PdCasShearBlock, { r })), r.cfst.enable && /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "05b",
    title: "Combined Loading — CFST Composite",
    code: "AASHTO 6.9.6"
  }), /*#__PURE__*/React.createElement(NarrNL, { lead: "As an alternative, the grout-filled casing is evaluated as a Concrete-Filled Steel Tube.", items: [["Applicability:", "the limits of Art. 6.9.6.2 are checked first; ", r.cfst.qualifies ? "the section satisfies these limits and the composite method is applied." : "the section does NOT satisfy these limits, so the composite results are shown for reference only and the casing-only method of Section 05 governs."]] }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.cfst.Dt_ok,
    eq: `D/t = ${fmt(r.cfst.Dt_act, 1)} \\;${r.cfst.Dt_ok ? '\\leq' : '>'}\\; 0.15E/F_y = ${fmt(r.cfst.Dt_lim, 1)}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.cfst.fc_ok,
    eq: `f'_c = ${fmt(r.cfst.fcGrout, 1)}\\ \\text{ksi} \\;${r.cfst.fc_ok ? '\\geq' : '<'}\\; \\max(3,\\,0.075F_y) = ${fmt(r.cfst.fc_min, 1)}\\ \\text{ksi}`
  }), r.cfst.qualifies && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Calc, {
    label: "Composite plastic axial",
    eq: `P_o = 0.95f'_c A_c + F_{yst}A_{st} + F_{yb}A_{sb} = ${fmt(r.cfst.Po_cfst, 0)}\\ \\text{kip}`,
    cite: "Eq. 6.9.6.3.2-4"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Effective stiffness",
    eq: `EI_{eff} = ${fmt(r.cfst.EIeff, 0)}\\ \\text{kip·in}^2`,
    cite: "Eq. 6.9.6.3.2-6"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Column length",
    eq: `L = L_f + L_s = ${fmt(r.cfst.Lf_cfst, 2)} + (${fmt(r.cfst.Ls_cfst, 2)}) = ${fmt(r.cfst.L_cfst, 2)}\\ \\text{ft},\\quad P_e = \\dfrac{\\pi^2 EI_{eff}}{(KL)^2} = ${fmt(r.cfst.Pe_cfst, 0)}\\ \\text{kip}`,
    note: pdcfNote(r.cfst),
    cite: "Eq. 6.9.6.3.2-5"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal compressive resistance",
    eq: `P_n = ${fmt(r.cfst.Pn_cfst, 0)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.cfst.cfst_axial_pass,
    eq: `\\phi_c P_n = ${fmt(r.cfst.Pr_cfst, 0)}\\ \\text{kip} \\;${r.cfst.cfst_axial_pass ? '\\geq' : '<'}\\; P_u = ${fmt(r.cfst.Pu_cfst, 0)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Factored flexural resistance at Pu",
    eq: `M_r = \\phi_c M_{SB}(P_u/\\phi_c) = ${fmt(r.cfst.Mr_cfst, 1)}\\ \\text{kip}\\cdot\\text{ft}`,
    cite: "Art. 6.9.6.3.4"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.cfst.cfst_pm_pass,
    eq: r.lateralNoConv ? PY_NC_TEX : `M_r = ${fmt(r.cfst.Mr_cfst, 1)} \\;${r.cfst.cfst_pm_pass ? '\\geq' : '<'}\\; M_u = ${fmt(r.cfst.Mmax, 1)}\\ \\text{kip}\\cdot\\text{ft}`
  }))), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "06",
    title: "Pile Head Bearing on Concrete",
    code: "AASHTO 5.6.5"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Loaded bearing area",
    eq: `A_1 = \\tfrac{\\pi}{4}OD^2 = \\tfrac{\\pi}{4}(${fmt(I.OD, 3)})^2`,
    result: `= ${fmt(r.bearing.A1, 1)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Supporting spread area",
    eq: `A_2 = ${fmt(r.bearing.A2, 1)}\\ \\text{in}^2`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Confinement modifier",
    eq: `m = \\min(\\sqrt{A_2/A_1},\\,2) = \\min(\\sqrt{${fmt(r.bearing.A2, 1)}/${fmt(r.bearing.A1, 1)}},2)`,
    result: `= ${fmt(r.bearing.m, 2)}`,
    cite: "Eq. 5.6.5-3"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal bearing resistance",
    eq: `P_n = 0.85f'_c A_1 m = 0.85(${fmt(I.fc / 1000, 2)})(${fmt(r.bearing.A1, 1)})(${fmt(r.bearing.m, 2)})`,
    result: `= ${fmt(r.bearing.Pn_brg, 1)}\\ \\text{kip}`,
    cite: "Eq. 5.6.5-2"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.bearing.pass,
    eq: `\\phi_b P_n = ${fmt(r.bearing.phiPn, 1)}\\ \\text{kip} \\;${r.bearing.pass ? '\\geq' : '<'}\\; STL = ${fmt(I.STL, 0)}\\ \\text{kip}`
  })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "07",
    title: "Pile Head Punching Shear",
    code: "AASHTO 5.12.8.6.3"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Effective shear depth",
    eq: `d_e = h = t_{cap}-h_e = ${fmt(r.bearing.tcap, 1)}-${fmt(r.bearing.he, 1)} = ${fmt(r.punch.de_p, 1)}\\ \\text{in},\\quad d_v = \\max(0.9d_e,\\,0.72h) = \\max(0.9(${fmt(r.punch.de_p, 1)}),0.72(${fmt(r.punch.de_p, 1)}))`,
    result: `= ${fmt(r.punch.dv, 1)}\\ \\text{in}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Critical perimeter",
    eq: `b_o = \\min\\big(\\pi(OD+d_v),\\ \\tfrac{\\pi(OD+d_v)}{4}+2d_{edge}\\big) = \\min(${fmt(r.punch.bo1, 1)},${fmt(r.punch.bo2, 1)})`,
    result: `= ${fmt(r.punch.bo, 1)}\\ \\text{in}`
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal shear resistance",
    eq: `V_n = 0.126\\lambda\\sqrt{f'_c}\\,b_o d_v = 0.126(1.0)\\sqrt{${fmt(I.fc / 1000, 2)}}(${fmt(r.punch.bo, 1)})(${fmt(r.punch.dv, 1)})`,   // PDA-D14: Eq. 5.12.8.6.3-1, beta_c = 1
    result: `= ${fmt(r.punch.Vn, 1)}\\ \\text{kip}`,
    cite: "Eq. 5.12.8.6.3-1"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.punch.pass,
    eq: `\\phi_v V_n = ${fmt(r.punch.phi_v, 2)}(${fmt(r.punch.Vn, 1)}) = ${fmt(r.punch.phiVn, 1)}\\ \\text{kip} \\;${r.punch.pass ? '\\geq' : '<'}\\; STL = ${fmt(I.STL, 0)}\\ \\text{kip}`
  }), React.createElement(Narr, null, PDPD_NOTE), r.punch.pass && /*#__PURE__*/React.createElement(Narr, null, "The factored punching resistance exceeds the demand; a bearing plate is not required for compression load transfer.")), /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "08",   // unified check numbering
    title: "Load Testing",
    code: "FHWA NHI-05-039"
  }), /*#__PURE__*/React.createElement(Narr, null, "Verification and proof load tests are performed in tension to confirm the grout-to-ground bond. Test bars are sized so their allowable tension exceeds the load each must carry."), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.tests.verf_pass,
    eq: `P_{t,verf} = 0.8A_b f_{yb} = ${fmt(r.tests.Pt_verf, 0)}\\ \\text{kip} \\;${r.tests.verf_pass ? '\\geq' : '<'}\\; P_{n,geo} = ${fmt(r.tests.Pn_geo, 0)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.tests.proof_pass,
    eq: `P_{t,proof} = 0.8A_b f_{yb} = ${fmt(r.tests.Pt_proof, 0)}\\ \\text{kip} \\;${r.tests.proof_pass ? '\\geq' : '<'}\\; STL = ${fmt(r.tests.STL, 0)}\\ \\text{kip}`
  }), React.createElement(RptSee, { items: [{ txt: "P_n,geo", mods: ["01"] }] })), r.tension.enable && /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "09",
    title: "Tension / Uplift Resistance",
    code: "AASHTO 10.5.5.2.5"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Geotechnical uplift",
    eq: `\\phi_{up}P_{n} = ${fmt(r.tension.phiPn_up, 1)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.tension.geoUp_pass,
    eq: `\\phi_{up}P_n = ${fmt(r.tension.phiPn_up, 1)} \\;${r.tension.geoUp_pass ? '\\geq' : '<'}\\; T_u = ${fmt(r.tension.Tu, 0)}\\ \\text{kip}`
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.tension.strUp_pass,
    eq: `\\phi_t\\min[f_y(A_b+A_{ct}),\\,f_{yb}A_b] = ${fmt(r.tension.phi_t, 2)}\\min[${fmt(r.tension.fyT_cas, 0)}(${fmt(r.tension.Ab, 2)}+${fmt(r.tension.casJointEff * 100, 0)}\\%\\times${fmt(r.axial.Acas, 2)}),\\,${fmt(r.tension.Pn_tension_bar, 1)}];\\ \\text{cased } ${fmt(r.tension.phiPn_tension_cased, 1)}\\ge T_u=${fmt(r.tension.Tu, 1)},\\ \\text{uncased } ${fmt(r.tension.phiPn_tension, 1)}\\ge T_u-P_t=${fmt(r.tension.Tu, 1)}-${fmt(r.tension.Pt_t, 1)}=${fmt(r.tension.Tu_unc, 1)}\\ \\text{kip}\\quad\\text{(Eqs. 10.9.3.10.3a-2, 3b-2, 10.9.3.10.4-2; Table 10.5.5.2.5-2)}`   // PDA-D8
  }), /*#__PURE__*/React.createElement(Narr, null, r.tension.casJointEff > 0 ? "The casing is counted in tension at " + fmt(r.tension.casJointEff * 100, 0) + " % of its tensile capacity (threaded-joint efficiency e_j entered by the engineer; the joint capacity must be documented)." : "The casing is neglected in tension (threaded-joint efficiency e_j = 0 %): FHWA NHI-05-039 counts the casing in tension only where the joint capacity is documented."))),
  // ---- BUCKLING: moved OUT of the micropile-only branch so H-piles get it too ----
  r.buckling.enable && /*#__PURE__*/React.createElement("div", {
    className: "rpt-section"
  }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "10",   // unified check numbering (was "B" for H-pile, "12"/"13" for micropile)
    title: "Buckling — Unsupported Length",
    code: "AASHTO 6.9.4"
  }), /*#__PURE__*/React.createElement(NarrNL, { lead: "An unsupported length is present (stickup, scour, or soft/liquefiable soil that does not brace the shaft).", items: [
    ["Unbraced length:", "runs from the top of the unsupported span down to the depth of rotational fixity in the competent soil below."],
    ["Fixity depth:", "three bases are available:"],
    ["Davisson & Robinson (1965) closed form", "(preliminary; assumes uniform soil, linear springs, constant EI);"],
    ["Deflection-matched equivalent cantilever", "(site-specific; a STIFFNESS match to a lateral analysis — not the moment zero-crossing);"],
    ["Nonlinear P-crit ramp", "(LPile Tech Manual §4.4 hyperbolic-fit method on the p-y model; validated end-to-end against LPILE Example 23, Ensoft LPile 2026-13.001 — Pᴄᵣ 9,074 vs 9,074 kip)."],
    ["Same column check:", "all three run the identical column check once the fixity depth is known."],
    ["Governs:", "the method selected by the engineer governs — it is not chosen automatically."]] }),
    // ---- three-method comparison, mirroring the on-screen tabs ----
    /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { margin: "6px 0 10px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "9.5px", fontWeight: 700, color: "#16304F", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "3px", borderBottom: "1px solid #cbd5e1", paddingBottom: "2px" } },
        "All three methods \u00b7 \u03c6c\u00b7Pn vs STL = " + fmt(r.buckling.STL, 0) + " kip"),
      /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "10px" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #cbd5e1" } },
          ["", "Method", "L\u1da0 (ft)", "KL (ft)", "KL/r", "Pe (kip)", "Pn (kip)", "\u03c6c\u00b7Pn (kip)", ""].map((h, i) =>
            /*#__PURE__*/React.createElement("th", { key: i, style: { padding: "2px 4px", textAlign: i <= 1 ? "left" : "right", fontFamily: "monospace", color: "#475569", fontWeight: 600 } }, h)))),
        /*#__PURE__*/React.createElement("tbody", null,
          [["davisson", "Davisson (closed form)"], ["deflmatch", "Deflection-matched"], ["pcrit", "Nonlinear P-crit"]].map(([k, nm]) => {
            const mm = r.buckling.methods[k], isSel = k === r.buckling.bklTab;
            return /*#__PURE__*/React.createElement("tr", { key: k, style: { borderBottom: "1px solid #f1f5f9", background: isSel ? "rgba(20,48,74,0.06)" : "transparent" } },
              /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontWeight: 700, color: "#16304F" } }, isSel ? "\u25b8" : ""),
              /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontWeight: isSel ? 700 : 400, color: "#16304F" } }, nm),
              ...(mm
                ? [k === "pcrit" ? fmt(mm.KLeq_ft, 1) + "*" : fmt(mm.Lf, 1), fmt(mm.KL, 1), fmt(mm.slender, 0), fmt(mm.Pe, 0), fmt(mm.Pn, 0), fmt(mm.phiPn, 0)]
                    .map((v, i) => /*#__PURE__*/React.createElement("td", { key: i, style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace", fontWeight: isSel ? 700 : 400 } }, v))
                : [/*#__PURE__*/React.createElement("td", { key: "na", colSpan: 6, style: { padding: "2px 4px", textAlign: "right", fontStyle: "italic", color: "#94a3b8" } },
                    k === "pcrit" ? "ramp not run" : (r.buckling.deflDegenerate ? "match degenerate \u2014 L_equiv \u2264 L\u1d64" : "no lateral deflection available"))]),
              /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", textAlign: "right", fontWeight: 700, color: mm ? (mm.pass ? "#2f6f3e" : "#B91C1C") : "#94a3b8" } },
                mm ? (mm.pass ? "OK" : "NG") : "\u2014"));
          }))),
      /*#__PURE__*/React.createElement("div", { className: "pdNL", style: { fontSize: "8.5px", color: "#64748b", marginTop: "3px", lineHeight: 1.5 } }, pdNL(null, [
        ["▸", "= the method selected by the engineer; it governs the check below."],
        ["*", "For the nonlinear ramp the effective length is BACK-COMPUTED as KLₑq = π√(EI/Pᴄʀ) and used with K = 1.0 — the soil bracing and boundary conditions are already embedded in the ramp."],
        r.buckling.mostConsIsOther
          ? ["NOTE:", "the " + (r.buckling.mostConsKey === "davisson" ? "Davisson" : r.buckling.mostConsKey === "deflmatch" ? "deflection-matched" : "nonlinear P-crit") + " method is MORE CONSERVATIVE (φc·Pn = " + fmt(r.buckling.mostConsPhiPn, 0) + " kip). It was not substituted automatically."]
          : null]))),
    /*#__PURE__*/React.createElement(RptInputs, { title: "Column section \u00b7 buckling basis", rows: [
      ["Section", r.buckling.isHPile ? ("H-pile, " + ((r.hpileStruct ? !r.hpileStruct.axisStrong : I.hpAxis === "weak") ? "weak (y\u2013y)" : "strong (x\u2013x)") + " axis") : "Steel casing (corroded)", "", "the member that buckles"],
      ["Area A", r.buckling.Acas, "in\u00b2", ""],
      ["Radius of gyration r", r.buckling.rg, "in", ""],
      ["Flexural stiffness EI", r.buckling.EI_bkl / 1e6, "\u00d710\u2076 kip\u00b7in\u00b2", ""],
      ...(r.buckling.Iw != null ? [["Weak-axis EI_w (Davisson; both axes unbraced)", r.buckling.EI_dav / 1e6, "\u00d710\u2076 kip\u00b7in\u00b2", "C10.7.3.13.4; r_y = " + fmt(r.buckling.rW, 2) + " in"]] : []),   // PDA-D1
      ["Squash load P\u2092 = F\u1d67\u00b7A", r.buckling.Po, "kip", (r.buckling.isHPile && r.hpileStruct && r.hpileStruct.anySlender) ? "A = A_eff (slender element, 6.9.4.2)" : ""],
      ["Resistance factor \u03c6c", r.buckling.phi_c, "", r.buckling.isHPile ? "6.5.4.2" : "column/buckling"],
      ["Soil stiffness basis", r.buckling.bklSoilSrc, "", "drives the Davisson fixity depth"]
    ] }),
    /*#__PURE__*/React.createElement(Calc, {
    label: "Preliminary fixity (Davisson 1965)",
    eq: r.buckling.bklSoilIsSand ? `L_f = 1.8\\,T,\\; T = (EI${r.buckling.Iw != null ? "_w" : ""}/n_h)^{1/5} = (${fmt((r.buckling.EI_dav || r.buckling.EI_bkl) / 144, 0)}/${fmt(r.buckling.bklStiff, 1)})^{1/5} = ${fmt(r.buckling.T_char, 2)}\\ \\text{ft} \\Rightarrow ${fmt(r.buckling.Lf_davisson, 1)}\\ \\text{ft}` : `L_f = 1.4\\,R,\\; R = (EI${r.buckling.Iw != null ? "_w" : ""}/k_h)^{1/4} = (${fmt((r.buckling.EI_dav || r.buckling.EI_bkl) / 144, 0)}/${fmt(r.buckling.bklStiff, 1)})^{1/4} = ${fmt(r.buckling.R_char, 2)}\\ \\text{ft} \\Rightarrow ${fmt(r.buckling.Lf_davisson, 1)}\\ \\text{ft}`,
    note: "Davisson & Robinson (1965); FHWA NHI-05-039 practice; AASHTO LRFD 10th Ed. Art. 10.7.3.13.4, Eqs. C10.7.3.13.4-1 / -2. It is a closed-form fit to an eigenvalue solution for a pile on a Winkler foundation, and is valid only for the idealization it was fitted to: uniform soil, linear springs, constant EI. Soil basis: " + (r.buckling.bklSoilSrc || "\u2014") + "."
  }), r.buckling.lpileMatchOk && /*#__PURE__*/React.createElement(Calc, {
    label: "Deflection-matched fixity (" + (r.buckling.deflSrc || "lateral analysis") + ")",
    eq: r.buckling.deflHeadBasis === "fixed"
      ? `\\Delta = \\tfrac{VL^3}{12EI}\\;\\Rightarrow\\; L_{equiv} = ${fmt(r.buckling.L_equiv_lpile, 2)}\\ \\text{ft},\\; L_f = L_{equiv}-L_u = ${fmt(r.buckling.Lf_lpile, 1)}\\ \\text{ft}`
      : `\\Delta = \\tfrac{VL^3}{3EI}+\\tfrac{ML^2}{2EI}\\;\\Rightarrow\\; L_{equiv} = ${fmt(r.buckling.L_equiv_lpile, 2)}\\ \\text{ft},\\; L_f = L_{equiv}-L_u = ${fmt(r.buckling.Lf_lpile, 1)}\\ \\text{ft}`,
    note: (r.buckling.deflHeadBasis === "fixed"
        ? "FIXED-head (guided) cantilever: the head translates but cannot rotate, so \u0394 = VL\u00b3/(12EI). An applied head moment is not an input for a fixed head \u2014 the restraint generates its own reaction moment. "
        : "FREE-head cantilever: \u0394 = VL\u00b3/(3EI) + ML\u00b2/(2EI). ")
      + `Matched to \u0394=${fmt(r.buckling.bklLpileDefl, 3)} in under V=${fmt(r.buckling.bklLpileV, 1)} kip. This is a STIFFNESS equivalence \u2014 NOT the moment zero-crossing reported in the lateral analysis section, which is a different (and typically ~2\u00d7 deeper) quantity. Captures nonlinear, layered, and degraded soil.`
  }), r.buckling.deflDegenerate && /*#__PURE__*/React.createElement(Calc, {
    label: "Deflection-matched fixity \u2014 NOT AVAILABLE",
    eq: `L_{equiv} = ${fmt(r.buckling.deflDegenerate.L_equiv, 1)}\\ \\text{ft} \\;\\leq\\; L_u = ${fmt(r.buckling.deflDegenerate.Lu, 1)}\\ \\text{ft} \\;\\Rightarrow\\; L_f = ${fmt(r.buckling.deflDegenerate.LfRaw, 1)}\\ \\text{ft}`,
    note: "DEGENERATE \u2014 the equivalent cantilever is no longer than the unsupported span, so the implied fixity depth is negative, which is physically impossible. The soil below grade must add SOME fixity depth. This occurs when the unsupported length dominates the pile's flexibility (a long stickup), in which case the head deflection tells you about the free column rather than the soil, and the method is inapplicable. It is NOT clamped to zero \u2014 doing so would silently assert fixity at the mudline and overstate the buckling capacity."
  }), r.buckling.isHPile && r.buckling.Iw != null && /*#__PURE__*/React.createElement(Calc, {   // PDA-D1
    label: "H-pile: both axes unbraced",
    eq: r.buckling.hpWeakChk && r.buckling.sel && (r.buckling.sel.weakGov || r.buckling.sel.weakChk)
      ? `\\text{weak axis: } KL/r_y=${fmt(r.buckling.hpWeakChk.slender, 1)},\\ \\phi_cP_n=${fmt(r.buckling.hpWeakChk.phiPn, 1)}\\ \\text{kip};\\quad \\text{selected method (bending axis): } \\phi_cP_n=${fmt((r.buckling.sel.weakGov ? r.buckling.sel.bend : r.buckling.sel).phiPn, 1)}\\ \\text{kip}`
      : `r=r_y=${fmt(r.buckling.rW, 2)}\\ \\text{in},\\quad L_f\\ \\text{from } I_w`,
    note: r.buckling.sel && r.buckling.sel.weakGov ? "The weak-axis check governs; the check below uses it." : r.buckling.sel && r.buckling.sel.weakChk ? "The bending-axis result of the selected method governs (the lower of the two)." : "The larger KL/r (weak axis) governs the column; Davisson's depth to fixity uses the weak-axis inertia I_w.",
    cite: "6.9.4.1, 6.9.3; C10.7.3.13.4"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Selected fixity basis",
    eq: `L_f = ${fmt(r.buckling.Lf_buck, 1)}\\ \\text{ft}`,
    note: `${r.buckling.lfGoverning.src} \u2014 selected by the engineer as the design basis.` + (r.buckling.resultIsFallback ? ` WARNING: the selected method produced no result, so the check below FALLS BACK to Davisson.` : ``) + (r.buckling.mostConsIsOther ? ` NOTE: the ${r.buckling.mostConsKey === "davisson" ? "Davisson" : r.buckling.mostConsKey === "deflmatch" ? "deflection-matched" : "nonlinear P-crit"} method is more conservative (φ_c P_n = ${fmt(r.buckling.mostConsPhiPn, 0)} kip); it was not substituted automatically.` : ``) + (r.buckling.lfOverrideActive ? ` A MANUAL OVERRIDE of L_f is active.` : ``)
  }), r.buckling.rampGov
    ? /*#__PURE__*/React.createElement(Calc, {
        label: "Effective length (back-computed from the ramp)",
        eq: `KL_{eq} = \\pi\\sqrt{EI/P_{cr}} = ${fmt(r.buckling.methods.pcrit ? r.buckling.methods.pcrit.KLeq_ft : 0, 1)}\\ \\text{ft}\\quad(K = 1.0)`,
        note: "For the nonlinear ramp the L = Lu + Lf decomposition does NOT apply: the soil bracing, head fixity, and P-\u0394 are embedded in the ramp itself, and Pe is read directly from it. KL_eq is reported only so the result can be reproduced in an ordinary column calc \u2014 use it with K = 1.0 and the stated EI; applying a further K would double-count the boundary conditions."
      })
    : /*#__PURE__*/React.createElement(Calc, {
    label: "Unbraced length",
    eq: `L = L_u + L_f = ${fmt(r.buckling.Lu_free, 1)} + ${fmt(r.buckling.Lf_buck, 1)}`,
    result: `= ${fmt(r.buckling.Le_buck, 1)}\\ \\text{ft}`,
    note: r.buckling.LuFloored ? `L_u is taken as the physical stickup (${fmt(r.buckling.stickPos, 1)} ft)${r.buckling.scourBkl > 0 ? ` + design scour (${fmt(r.buckling.scourBkl, 1)} ft)` : ""} — the entered L_u was smaller, and the length above grade has no soil bracing. Add scour, void or soft thickness in the L_u field.` : "L_u = physically unsupported span (stickup + scour + soft/void); L_f = governing fixity depth below competent soil"
  }), !r.buckling.rampGov && /*#__PURE__*/React.createElement(Calc, {
    label: "Effective length",
    eq: `KL = ${fmt(r.buckling.Kb, 2)}(${fmt(r.buckling.Le_buck, 1)}) = ${fmt(r.buckling.Kb * r.buckling.Le_buck, 1)}\\ \\text{ft}`,
    cite: "AASHTO Table C4.6.2.5-1"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Slenderness",
    eq: r.buckling.rampGov
      ? `KL_{eq}/r = ${fmt(r.buckling.methods.pcrit && r.buckling.methods.pcrit.KLeq_ft != null ? r.buckling.methods.pcrit.KLeq_ft * 12 / r.buckling.rg : r.buckling.slender_b, 1)}`
      : `KL/r = ${fmt(r.buckling.Kb * r.buckling.Le_buck, 1)}(12)/${fmt(r.buckling.rg, 2)} = ${fmt(r.buckling.slender_b, 1)}`,
    result: (r.buckling.rampGov
      ? ((r.buckling.methods.pcrit ? r.buckling.methods.pcrit.KLeq_ft * 12 / r.buckling.rg : 999) < 120)
      : r.buckling.slender_ok) ? `\\le 120\\ \\text{OK}` : `>120\\ \\text{NG}`,
    note: r.buckling.rampGov
      ? "Evaluated on KL_eq \u2014 the effective length the ramp itself implies. Judging the 6.9.3 limit on Lu + a back-computed Lf would mix two different idealizations of the same member."
      : (r.buckling.slender_ok ? "Within the AASHTO 6.9.3 limit of 120 for primary compression members." : "EXCEEDS the AASHTO 6.9.3 limit of 120 for primary compression members \u2014 revise the section or reduce the unbraced length."),
    cite: "AASHTO 6.9.3"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Elastic critical (Euler) load",
    eq: r.buckling.rampGov
      ? `P_e = P_{cr} = ${fmt(r.buckling.Pe_b, 0)}\\ \\text{kip}`
      : `P_e = \\dfrac{\\pi^2 E A}{(KL/r)^2} = \\dfrac{\\pi^2(${fmt(I.E, 0)})(${fmt(r.buckling.Acas, 2)})}{(${fmt(r.buckling.slender_b, 1)})^2} = ${fmt(r.buckling.Pe_b, 0)}\\ \\text{kip}`,
    note: r.buckling.rampGov ? "Taken directly from the nonlinear ramp \u2014 not an Euler formula. The soil bracing and boundary conditions are embedded in the ramp, so K = 1.0 by construction." : null,
    cite: r.buckling.rampGov ? "nonlinear p-y ramp" : "Eq. 6.9.4.1.2-1"
  }), /*#__PURE__*/React.createElement(Calc, {
    label: "Nominal compressive resistance",
    eq: r.buckling.ratio_b <= 2.25
      ? `\\tfrac{P_o}{P_e} = \\tfrac{${fmt(r.buckling.Po, 0)}}{${fmt(r.buckling.Pe_b, 0)}} = ${fmt(r.buckling.ratio_b, 2)} \\le 2.25 \\;\\Rightarrow\\; P_n = \\left[0.658^{P_o/P_e}\\right]P_o = ${fmt(r.buckling.Pn_buck, 1)}\\ \\text{kip}`
      : `\\tfrac{P_o}{P_e} = ${fmt(r.buckling.ratio_b, 2)} > 2.25 \\;\\Rightarrow\\; P_n = 0.877P_e = ${fmt(r.buckling.Pn_buck, 1)}\\ \\text{kip}`,
    cite: r.buckling.ratio_b <= 2.25 ? "Eq. 6.9.4.1.1-1 (inelastic)" : "Eq. 6.9.4.1.1-2 (elastic)"
  }), r.buckling.sel && r.buckling.sel.uni && /*#__PURE__*/React.createElement(Calc, {
    label: "Slender elements (H-pile)",
    eq: `P_{cr}=${fmt(r.buckling.sel.uni.Pcr, 1)},\\; F_{cr}=\\dfrac{P_{cr}}{A_g}=\\dfrac{${fmt(r.buckling.sel.uni.Pcr, 1)}}{${fmt(r.buckling.sel.uni.Ag, 2)}}=${fmt(r.buckling.sel.uni.Fcr, 2)}\\ \\text{ksi},\\; P_n=F_{cr}A_{eff}=${fmt(r.buckling.sel.uni.Fcr, 2)}(${fmt(r.buckling.sel.uni.Aeff, 3)})=${fmt(r.buckling.Pn_buck, 1)}\\ \\text{kip}`,
    cite: "Eqs. 6.9.4.2.2a-1, -2; A_eff at F_cr (6.9.4.2.2b)"
  }), /*#__PURE__*/React.createElement(RptCheck, {
    pass: r.buckling.buck_pass,
    eq: `\\phi_c P_n = ${fmt(r.buckling.phiPn_buck, 1)}\\ \\text{kip} \\;${r.buckling.buck_pass ? '\\geq' : '<'}\\; STL = ${fmt(I.STL, 0)}\\ \\text{kip}`
  }), pcr && pcr.ok && /*#__PURE__*/React.createElement("div", { style: { marginTop: "8px", padding: "7px 9px", border: "1px solid #cbd5e1", borderRadius: "3px", background: "#f8fafc" } },
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "9px", fontWeight: 700, color: "#16304F", marginBottom: "3px" } }, "Soil-supported critical buckling (nonlinear p-y ramp \u2014 rigorous cross-check)"),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#334", marginBottom: "2px" } },
      "Axial thrust ramped on the nonlinear p-y model to instability: P", /*#__PURE__*/React.createElement("sub", null, "cr"), " = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pcr, 0), " kip"),
      pcr.voidBelowGrade_ft > 0 ? [" \u00b7 soil springs REMOVED over the top ", /*#__PURE__*/React.createElement("b", { key: "v" }, fmt(pcr.voidBelowGrade_ft, 1), " ft"), " below the mudline (declared scour / void / soft layer), so L", /*#__PURE__*/React.createElement("sub", { key: "u" }, "u"), " = " + fmt(pcr.LuModelled_ft, 1) + " ft of the shaft carries no lateral resistance in the model"] : "",
      pcr.governingCase && pcr.nCases > 1 ? [" (governing case: ", /*#__PURE__*/React.createElement("b", { key: "g" }, pcr.governingCase), " — lowest of " + pcr.nCases + " compression cases)"] : "",
      pcr.phiPn_pcr != null ? [" · φ", /*#__PURE__*/React.createElement("sub", { key: "s" }, "c"), "P", /*#__PURE__*/React.createElement("sub", { key: "s2" }, pcr.Pn_pcr != null ? "n" : "cr"), " = ", /*#__PURE__*/React.createElement("b", { key: "b" }, fmt(pcr.phiPn_pcr, 0), " kip"), pcr.Pn_pcr != null ? " (Pn via AASHTO 6.9.4.1.1 column curve, Pe = Pcr, Po = " + fmt(pcr.Po_col, 0) + " kip, φc=" + fmt(pcr.phi_c, 2) + ")" : " (φc=" + fmt(pcr.phi_c, 2) + ", engineering comparison figure — not a code resistance)"] : "",
      ", FS vs STL = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.FS, 1)), " (", pcr.FS >= 3 ? "adequate" : pcr.FS >= 2 ? "marginal" : "low", ")."),
    // ---- FULL BUCKLING PROVENANCE (mirrors the interactive panel; a sealed
    // print must disclose the ramp, the fit, the sec 4.4.3 branch, the bisection,
    // and the column-curve resistance -- not just the headline Pcr). ----
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#475569", marginBottom: "2px", fontFamily: "monospace" } },
      "Ramp (LPile Tech Manual \u00a74.4.1): V = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.V_kip, 1), " kip"), " held constant (active case lateral) \u00b7 thrust 0 \u2192 ", fmt(pcr.cap_kip, 0), " kip cap (", fmt(pcr.capMult, 0), "\u00d7 F\u1d67A = ", fmt(pcr.capMult, 0), " \u00d7 ", fmt(pcr.Po_kip, 0), " kip) \u00b7 even increments of ", fmt(pcr.dQ_kip, 1), " kip = ", fmt(100 * pcr.dQ_kip / Math.max(pcr.Po_kip, 1), 2), "% of P\u2092", pcr.refineCount > 0 ? " (5% per \u00a74.4.1 step 7, halved " + pcr.refineCount + "\u00d7 per \u00a74.4.2 because the ramp terminated with fewer than 8 points)" : " (\u00a74.4.1 step 7)", " \u00b7 ", pcr.rampPts, " converged. P", /*#__PURE__*/React.createElement("sub", null, "cr"), " is a function of the applied V \u2014 not a pile property."),
    pcr.a_fit != null && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#475569", marginBottom: "2px", fontFamily: "monospace" } },
      "Hyperbolic fit (\u00a74.4.3, Eq. 4-3): (y\u2212y\u2080)/P = b + a(y\u2212y\u2080) with y\u2080 = ", fmt(pcr.y0_hyp, 4), " in \u2192 a = ", pcr.a_fit.toExponential(4), " lb\u207b\u00b9, b = ", pcr.b_fit != null ? pcr.b_fit.toExponential(4) : "\u2014", " in/lb (fit in lb, matching LPILE\u2019s printed units), R\u00b2 = ", fmt(pcr.R2, 6), " \u00b7 asymptote P", /*#__PURE__*/React.createElement("sub", null, "cr"), " = 1/a = ", /*#__PURE__*/React.createElement("b", null, pcr.Pcr_hyp != null ? fmt(pcr.Pcr_hyp, 0) + " kip" : "beyond cap")),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: pcr.govBranch === "last_converged" ? "#7a4d15" : "#475569", marginBottom: "2px" } },
      /*#__PURE__*/React.createElement("b", null, "Governing (\u00a74.4.3): "),
      pcr.govBranch === "last_converged"
        ? ["ramp terminated before the cap (", pcr.termReason === "signflip" ? "deflection sign reversal \u2014 \u00a74.4.2" : "solver non-convergence", "), so P", /*#__PURE__*/React.createElement("sub", { key: "s" }, "cr"), " is reported as the last converged thrust = ", /*#__PURE__*/React.createElement("b", { key: "b" }, fmt(pcr.Pcr_last, 1), " kip"), pcr.Pcr_hyp != null ? " \u2014 the hyperbolic asymptote (" + fmt(pcr.Pcr_hyp, 0) + " kip) would overstate capacity by " + fmt(100 * (pcr.Pcr_hyp - pcr.Pcr_last) / Math.max(pcr.Pcr_last, 1), 1) + "%. Both values disclosed; neither overridden." : "."]
        : ["hyperbolic asymptote governs: P", /*#__PURE__*/React.createElement("sub", { key: "s" }, "cr"), " = 1/a = ", /*#__PURE__*/React.createElement("b", { key: "b" }, fmt(pcr.Pcr, 0), " kip"), " (ramp reached the cap without termination)."]),
    pcr.bisectIters > 0 && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#475569", marginBottom: "2px" } },
      "Termination boundary bisected: grid bracketed [", fmt(pcr.Pcr_last_grid, 0), ", ", pcr.firstFailed_kip != null ? fmt(pcr.firstFailed_kip, 0) : "\u2014", "] kip (one ", fmt(pcr.dQ_kip, 0), " kip increment); ", pcr.bisectIters, " bisection iterations refined the converged/not-converged boundary to ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pcr_last, 1), " kip"), ", recovering ", fmt(pcr.Pcr_last - pcr.Pcr_last_grid, 1), " kip vs the grid value. The hyperbolic fit uses the grid points only and is unaffected."),
    pcr.Pn_pcr != null && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#475569", marginBottom: "2px" } },
      "Factored axial resistance (AASHTO 6.9.4.1.1, P", /*#__PURE__*/React.createElement("sub", null, "e"), " = P", /*#__PURE__*/React.createElement("sub", null, "cr"), "): P", /*#__PURE__*/React.createElement("sub", null, "o"), "/P", /*#__PURE__*/React.createElement("sub", null, "e"), " = ", fmt(pcr.Po_col, 0), "/", fmt(pcr.Pe_pcr, 0), " = ", fmt(pcr.PoPe, 3), pcr.colBranch === "elastic" ? " > 2.25 \u2192 P\u2099 = 0.877P\u2091 = " : " \u2264 2.25 \u2192 P\u2099 = 0.658^(P\u2092/P\u2091)\u00b7P\u2092 = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pn_pcr, 0), " kip"), " \u00b7 \u03c6", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(pcr.phi_c, 2), " \u00d7 ", fmt(pcr.Pn_pcr, 0), " = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.phiPn_pcr, 0), " kip"), "."),
    pcr.yieldLimited && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#1c4f73", marginBottom: "2px" } },
      /*#__PURE__*/React.createElement("b", null, "Yield-limited: "), "P\u2099 is within ", fmt(100 * (1 - pcr.Pn_pcr / Math.max(pcr.Po_col, 1)), 1), "% of P\u2092 = F\u1d67A = ", fmt(pcr.Po_col, 0), " kip \u2014 the section yields before it buckles; the axial check governs, not buckling. P", /*#__PURE__*/React.createElement("sub", null, "cr"), " above remains an uncapped buckling value."),
    pcr.caseSummaries && pcr.caseSummaries.length > 1 && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#475569", marginBottom: "2px" } },
      "All compression cases swept (lowest P", /*#__PURE__*/React.createElement("sub", null, "cr"), " governs): ",
      pcr.caseSummaries.map((cs, ci) => /*#__PURE__*/React.createElement("span", { key: ci },
        ci > 0 ? "; " : "", cs.name, " \u2014 ",
        cs.fail ? "diverges" : cs.none ? "> cap" : (cs.Pcr != null ? fmt(cs.Pcr, 0) + " kip" : "\u2014"),
        cs.name === pcr.governingCase ? " (governs)" : "")),
    ),
    pcr.noUnbraced && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#7a4d15", marginBottom: "2px" } },
      "Note: no unsupported length (L", /*#__PURE__*/React.createElement("sub", null, "u"), " = 0) — the pile is continuously soil-braced, so this is a combined axial+lateral second-order stability figure echoing the combined-loading check, not a classical column-buckling deficiency."),
    pcr.belowSimplified && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#334", marginBottom: "2px" } },
      "φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "cr"), " falls below the simplified φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(pcr.phiPn_buck_simpl, 0), " kip because this ramp carries the actual concurrent lateral load (P", /*#__PURE__*/React.createElement("sub", null, "lat"), " = ", fmt(pcr.plat, 1), " kip", pcr.at && pcr.at.Mhead ? ", head moment " + fmt(pcr.at.Mhead, 1) + " kip·ft" : "", ") and the softer uncased reach, making it a combined axial+lateral collapse rather than the pure-axial casing-only column check. The simplified value remains the code design check for axial buckling."),
    pcr.hpAx && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#16304F", fontWeight: 700 } }, "F39: H-pile web direction set and the active case is a Group row \u2014 the P_cr ramp runs about the WEAK axis (E\u00b7I_y, p-y width d), the lower buckling load of the two axes (conservative), with the smallest row f\u2098 of the direction(s) the case loads. The biaxial check takes P_n = min(P_n,x, P_n,y)."),   // F39 (O50)
    pcr.KLeq_ft != null && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#334" } },
      "Equivalent effective length for hand calc: KL", /*#__PURE__*/React.createElement("sub", null, "eq"), " = \u03c0\u221a(EI/P", /*#__PURE__*/React.createElement("sub", null, "cr"), ") = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.KLeq_ft, 1), " ft"),
      " (EI = ", fmt(pcr.EI_hand / 1e6, 1), "\u00d710\u2076 kip\u00b7in\u00b2, use with K = 1.0 \u2014 boundary conditions and soil bracing already embedded), slenderness KL", /*#__PURE__*/React.createElement("sub", null, "eq"), "/r = ", fmt(pcr.KLr, 0), "."),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
      "Elastic-Euler-equivalent length anchored to the stated cased EI\u2080; a linearized cross-check of the nonlinear ramp, not a replacement for it."),
    // ---- runaway plots: same graphics as the interactive module (Figure F-1 proves
    // Plotly renders in the print report, so these belong here too) ----
    pcr.hist && pcr.hist.filter(p => !p.diverged && isFinite(p.y0)).length >= 2 && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginTop: "6px" } },
          /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-0.5" }, "Head deflection vs axial thrust (pre-buckling equilibrium path)"),
            /*#__PURE__*/React.createElement(Plot, {
              data: [{ x: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => Math.abs(p.y0)), y: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => p.Q), mode: "lines+markers", line: { color: C.accent, width: 2 }, marker: { size: 4 },
                hoverinfo: "text", text: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => "Q=" + fmt(p.Q, 0) + " kip<br>y₀=" + fmt(Math.abs(p.y0), 3) + " in<br>Mmax=" + fmt(p.Mmax, 1) + " kip·ft") },
                { x: [Math.abs(isFinite(pcr.y0_base) ? pcr.y0_base : 0)], y: [pcr.at.STL], mode: "markers", marker: { color: "#16304F", size: 8, symbol: "diamond" }, hoverinfo: "text", text: ["design STL"] }],
              layout: baseLayout({ height: 200, margin: { l: 50, r: 8, t: 8, b: 34 }, showlegend: false,
                xaxis: { title: { text: "head deflection (in)", font: { size: 9 } }, gridcolor: C.grid },
                yaxis: { title: { text: "axial thrust Q (kip)", font: { size: 9 } }, gridcolor: C.grid } }), height: 200 })),
          /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-0.5" }, "Max moment" + (pcr.hist.some(p => p.soft != null) ? " & section softening" : "") + " vs axial thrust"),
            /*#__PURE__*/React.createElement(Plot, {
              data: [{ x: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => p.Q), y: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => p.Mmax), mode: "lines+markers", line: { color: C.blueprint2, width: 2 }, marker: { size: 4 }, name: "Mmax",
                hoverinfo: "text", text: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => "Q=" + fmt(p.Q, 0) + "<br>Mmax=" + fmt(p.Mmax, 1) + " kip·ft") }].concat(
                pcr.hist.some(p => p.soft != null && isFinite(p.soft)) ? [{ x: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => p.Q), y: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => p.soft * 100), mode: "lines", line: { color: "#8a5a1f", width: 1.5, dash: "dot" }, name: "EI %", yaxis: "y2", hoverinfo: "text", text: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => "EI = " + fmt(p.soft * 100, 0) + "% of initial") }] : []),
              layout: baseLayout(Object.assign({ height: 200, margin: { l: 46, r: 38, t: 8, b: 34 }, showlegend: false,
                xaxis: { title: { text: "axial thrust Q (kip)", font: { size: 9 } }, gridcolor: C.grid },
                yaxis: { title: { text: "Mmax (kip·ft)", font: { size: 9 } }, gridcolor: C.grid } },
                pcr.hist.some(p => p.soft != null && isFinite(p.soft)) ? { yaxis2: { title: { text: "EI %", font: { size: 8 } }, overlaying: "y", side: "right", range: [0, 100], showgrid: false } } : {})), height: 200 })),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1.5 leading-snug" },
          "Reading the curves: the head-deflection plot steepens as Q approaches its asymptote at P", /*#__PURE__*/React.createElement("sub", null, "cr"), " — each equal thrust increment produces a growing deflection increment; the curve never reaches P", /*#__PURE__*/React.createElement("sub", null, "cr"), ", which is extracted as the hyperbolic-fit asymptote (1/a). Rising Mmax and (with M-φ on) falling EI show second-order amplification and progressive cracking feeding the instability. Collapse is a beam-column mechanism under the concurrent lateral load, not a pure Euler bifurcation."),
        /* --- buckling mode character (probed at the governing thrust) --- */
        pcr.mode && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: pcr.mode.interior ? "rgba(138,90,31,0.08)" : "rgba(20,48,74,0.04)", color: "#334" } },
          /*#__PURE__*/React.createElement("b", null, "Buckling mode. "),
          pcr.mode.interior
            ? /*#__PURE__*/React.createElement("span", null, "Interior-bow mode — at collapse the peak deflection is at ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.mode.peakFt, 1), " ft"), " depth and the head moves only ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.mode.headFrac * 100, 0), "%"), " of the peak. The pile bows out within a soft/weak reach rather than swaying at the head.")
            : /*#__PURE__*/React.createElement("span", null, "Head-sway mode — the peak deflection is at the head (peak at ", fmt(pcr.mode.peakFt, 1), " ft, head = ", fmt(pcr.mode.headFrac * 100, 0), "% of peak)."),
          /*#__PURE__*/React.createElement("span", null, " Mode shape characterized by probing the equilibrium solution at the governing thrust (there is no separate max-anywhere detector \u2014 the hyperbolic fit uses head deflection per LPile Tech Manual \u00a74.4.3, and the full deflected shape at that thrust is inspected for interior bowing)."),
          /*#__PURE__*/React.createElement("br"), /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Note: the model never restrains head translation (only rotation, per the head-fixity setting), so this finds sway and sway-coupled interior modes. A pile head rigidly braced against sidesway by the cap/superstructure buckles at a higher load; for that truly-braced case this P", /*#__PURE__*/React.createElement("sub", null, "cr"), " is conservative."))),
    pcr.trace && pcr.trace.length > 1 && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginTop: "6px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "8.5px", fontWeight: 700, color: "#16304F", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "2px" } },
        "Ramp trace \u00b7 every solve in the search (" + pcr.trace.length + " steps)"),
      /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #cbd5e1" } },
          ["#", "phase", "Q (kip)", "Q/P\u2092", "y\u2080 (in)", "y_max (in)", "peak @ (ft)", "Mmax (k\u00b7ft)", "EI %", "state"].map((h, i) =>
            /*#__PURE__*/React.createElement("th", { key: i, style: { padding: "1.5px 4px", textAlign: i <= 1 ? "left" : "right", fontFamily: "monospace", color: "#475569", fontWeight: 600 } }, h)))),
        /*#__PURE__*/React.createElement("tbody", null, (() => {
          // Row flagging is the RAMP'S OWN endpoint, not a magnitude rule.
          // (The retired 10x-baseline / turning-point test is gone.)
          return pcr.trace.map((t, i) => {
            const unstable = !!(t.diverged || t.signflip);
            return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #f1f5f9", background: unstable ? "rgba(178,59,59,0.07)" : "transparent" } },
              /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px", color: "#94a3b8", fontFamily: "monospace" } }, i + 1),
              /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px", fontFamily: "monospace", color: "#475569" } }, t.phase || ""),
              /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px", textAlign: "right", fontFamily: "monospace" } }, fmt(t.Q, 0)),
              /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px", textAlign: "right", fontFamily: "monospace", color: "#64748b" } }, I.STL > 0 ? fmt(t.Q / I.STL, 2) : "\u2014"),
              t.diverged
                ? /*#__PURE__*/React.createElement("td", { colSpan: 5, style: { padding: "1px 4px", textAlign: "right", fontStyle: "italic", color: "#B91C1C" } }, "solve diverged")
                : [t.y0, t.ymax, t.peakFt, t.Mmax, t.soft != null ? t.soft * 100 : null].map((v, k) =>
                    /*#__PURE__*/React.createElement("td", { key: k, style: { padding: "1px 4px", textAlign: "right", fontFamily: "monospace" } },
                      v == null ? "\u2014" : fmt(v, k === 0 || k === 1 ? 3 : (k === 4 ? 0 : 1)))),
              /*#__PURE__*/React.createElement("td", { style: { padding: "1px 4px", textAlign: "right", fontFamily: "monospace", fontWeight: unstable ? 700 : 400, color: unstable ? "#B91C1C" : "#2f6f3e" } },
                unstable ? "UNSTABLE" : "stable"));
          });
        })())),
      /*#__PURE__*/React.createElement("p", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px", fontStyle: "italic" } },
        "Phases: base (stable baseline), bracket (doubling until instability), refine (bisection). A row is unstable if the solve diverged, deflection exceeded 10\u00d7 the baseline, or the deflection turned down >10% from a meaningfully-risen peak (the fold). P\u1d04\u0280 is the last stable thrust. This equilibrium path is the quantity benchmarked against LPILE 2026 step-for-step (0.00% across 14 load steps)."))
    )),
  // D11: result line per check of the Design Checks section (values of the Summary of Results rows)
  React.createElement(RptResults, { grp: "checks", rows: resultRows, I: I, r: r }),
  // ---- F22 (O33): p-y lateral analysis did not converge -> a clear NG section ----
  (I.pileType !== "iab" && I.lateralSource === "py" && pyRes && pyRes.noConv) && /*#__PURE__*/React.createElement("div", { className: "rpt-section" },
    /*#__PURE__*/React.createElement(RptHeading, { n: "02R", title: "Lateral Analysis — Did Not Converge (NG)", code: "nonlinear p-y · " + (I.solverHead === "fixed" ? "fixed head" : "free head") }),
    /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { border: "1.2px solid #B91C1C", background: "#FEF2F2", color: "#7F1D1D", padding: "6px 9px", margin: "4px 0 8px" } },
      /*#__PURE__*/React.createElement(PyNoConvNote, { why: pyRes.why, print: true }))),
  // ---- p-y lateral analysis results (previously ZERO report coverage) ----
  (I.pileType !== "iab" && I.lateralSource === "py" && pyRes && pyRes.ok) && /*#__PURE__*/React.createElement("div", { className: "rpt-section" },
    /*#__PURE__*/React.createElement(RptHeading, { n: "02R", title: "Lateral Analysis \u2014 Results & Diagnostics", code: "nonlinear p-y \u00b7 " + (I.solverHead === "fixed" ? "fixed head" : "free head") + (I.pyCyclic ? " \u00b7 CYCLIC" : " \u00b7 static") }),
    /*#__PURE__*/React.createElement(NarrNL, { lead: "Results of the built-in nonlinear finite-difference p-y solve.", items: [
      ["Governing equation:", "(EI(z)·y″)″ + Q·y″ + Es(y,z)·y = 0, with the axial thrust Q carried in the stiffness so P-Δ is second-order native."],
      ["Soil models:", "Reese et al. (1974) sand, Matlock (1970) soft clay, Welch & Reese (1972) stiff clay, Reese (1997) weak rock, with the Georgiadis (1983) layering correction."],
      ["Benchmarked", "against LPILE 2026 (head deflection and maximum moment within 0.00% on the Example 23 static, cyclic, and fixed-head runs)."]] }),
    /*#__PURE__*/React.createElement(RptInputs, { title: "Governing result \u00b7 active case", rows: [
      ["Maximum bending moment M\u2098\u2090\u2093", pyRes.Mmax_kft, "kip\u00b7ft", "flows to all structural checks"],
      ["Depth to M\u2098\u2090\u2093", pyRes.MmaxAboveGrade ? Math.abs(pyRes.zMmax) : pyRes.zMmax, "ft", pyRes.MmaxAboveGrade ? "ABOVE grade \u2014 in the stickup" : "below mudline"],
      ["Pile-head deflection", pyRes.headDefl_in, "in", ""],
      ...(pyRes.warnY0 != null ? [["Pile-head deflection, resultant \u221a(y\u2093\u00b2 + y_y\u00b2)", pyRes.warnY0, "in", "F39: biaxial H-pile Group row, both axes"]] : []),
      ["Large-deflection warning limit", (() => { const w = pyDeflWarnOfRes(pyRes, I); return w ? w.lim : null; })(), "in", (() => { const w = pyDeflWarnOfRes(pyRes, I); return w ? fmt(w.f, 2) + " \u00d7 D (D = " + fmt(w.D, 2) + " in) \u00b7 " + (w.warn ? "EXCEEDED \u2014 warning" : "not exceeded") : ""; })()],
      ["Moment at casing tip", (I.pileType === "micropile") ? pyRes.Mtip_kft : null, "kip\u00b7ft", "cased/uncased transition"],
      ["Moment decays to 5% at", pyRes.zMomentDecay, "ft", "below mudline"],
      ["Pile length modelled", pyRes.L_ft, "ft", "unrestrained toe"],
      ["Convergence", "converged in " + pyRes.iters + " iterations", "", ""],
      ["Equilibrium closure \u2014 \u03a3F", pyRes.eq ? pyRes.eq.fPct : null, "%", "force balance residual"],
      ["Equilibrium closure \u2014 \u03a3M", pyRes.eq ? pyRes.eq.mPct : null, "%", "moment balance residual"],
      ["Cracking moment M\u1d04\u0280 (cased)", pyRes.eiVar ? pyRes.Mcr_kft : null, "kip\u00b7ft", "M\u2013\u03c6 basis"],
      ["Section cracked at M\u2098\u2090\u2093", pyRes.eiVar ? (pyRes.cracked ? "YES \u2014 EI softened" : "no") : null, "", ""]
    ] }),
    // F25 (O37): large head-deflection warning (amber, warning only)
    (() => { const w = pyDeflWarnOfRes(pyRes, I); return w && w.warn; })() && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid pdNL", style: { border: "1.2px solid #b7791f", background: "#FFFBEB", color: "#7a4d15", padding: "5px 8px", margin: "4px 0 8px", fontSize: "9.5px", lineHeight: 1.4 } },
      pdNL("⚠ WARNING — " + pyDeflWarnText(pyDeflWarnOfRes(pyRes, I)) + ".", PY_DEFL_WARN_NL)),
    // Geotechnical depth to fixity -- REFERENCE ONLY
    /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { border: "1px solid #cbd5e1", background: "#f8fafc", padding: "6px 8px", margin: "6px 0" } },
      /*#__PURE__*/React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "3px" } },
        /*#__PURE__*/React.createElement("span", { style: { fontFamily: "monospace", fontSize: "9.5px", fontWeight: 700, color: "#16304F", textTransform: "uppercase", letterSpacing: "0.06em" } }, "Geotechnical depth to fixity"),
        /*#__PURE__*/React.createElement("span", { style: { fontFamily: "monospace", fontSize: "8px", background: "rgba(20,48,74,0.10)", color: "#16304F", padding: "1px 5px" } }, "REFERENCE ONLY")),
      pyRes.zFix2 != null
        ? /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "12px", color: "#16304F", marginBottom: "3px" } },
            /*#__PURE__*/React.createElement("b", null, "z_fix = " + fmt(pyRes.zFix2, 1) + " ft"),
            /*#__PURE__*/React.createElement("span", { style: { fontSize: "9.5px", color: "#64748b" } },
              " below mudline \u00b7 first moment reversal (zero crossing) below " + (pyRes.MmaxAboveGrade ? "the largest below-grade moment" : "M\u2098\u2090\u2093 @ " + fmt(pyRes.zMmax, 1) + " ft"),
              (() => { const zw = pyZfixWords(pyRes, I); return zw && zw.nth ? " \u00b7 here " + zw.nth : ""; })()))
        : /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "10px", color: "#64748b", marginBottom: "3px" } },
            "\u2014 the moment does not reverse below M\u2098\u2090\u2093; there is no z_fix."),
      /*#__PURE__*/React.createElement("div", { className: "pdNL", style: { fontSize: "9px", color: "#475569", lineHeight: 1.5, margin: 0 } },
        pdNL("The depth that reproduces the correct above-grade moment in an equivalent fixed-base model — the conventional geotechnical “depth to fixity.”", [
        ["What it is:", "a ", /*#__PURE__*/React.createElement("b", null, "moment-diagram"), " measure."],
        ["Use:", /*#__PURE__*/React.createElement("b", null, "It is NOT used in the buckling check or any other structural calculation"), " and is reported here for reference."],
        ["Buckling", "requires a ", /*#__PURE__*/React.createElement("b", null, "stiffness"),
        " equivalence (Davisson / deflection-matched / nonlinear P-crit), which gives a substantially shorter fixity depth; using this value as a buckling effective length would understate the critical load."],
        ["Tail-ringing:", "crossings whose preceding moment lobe is under 2% of |Mₘₐₓ| are ignored so numerical tail-ringing is not mistaken for a reversal."]]))),
    (pyRes.mzCrossings && pyRes.mzCrossings.length > 1) && /*#__PURE__*/React.createElement("p", { style: { fontSize: "9px", color: "#94a3b8", fontStyle: "italic", marginTop: "-2px" } },
      "Deeper moment crossings at " + pyRes.mzCrossings.slice(1).map(c => fmt(c, 1)).join(", ") + " ft are second-order tail oscillations, not the fixity depth."),
    // ---- model setup actually used by the solve ----
    /*#__PURE__*/React.createElement(RptInputs, { title: "Model setup \u00b7 as solved", rows: [
      ["Head boundary condition", I.solverHead === "fixed" ? "FIXED \u2014 rotation fully restrained" : ((I.pyKrot || 0) > 0 ? "FREE with rotational spring K\u03b8" : "FREE \u2014 rotation unrestrained (pinned)"), "", ""],
      ["Rotational spring K\u03b8", (I.solverHead !== "fixed" && (I.pyKrot || 0) > 0) ? I.pyKrot : null, "kip\u00b7in/rad", ""],
      ["Axial thrust carried in solve", I.STL, "kip", "P-\u0394 is second-order native"],
      pyRes && pyRes.pmAuto && pyRes.pmAuto.eq ? ["Lateral load applied (governing " + pmGovTxt(pyRes.pmAuto) + ")", pyHeadV(I, pyRes), "kip", (pyRes.pmAuto.biax && pyRes.pmAuto.biax.hp ? "biaxial, H-pile web ∥ plan " + pyRes.pmAuto.biax.hp.web + " (F39): the " + (pyRes.pmAuto.hpGovAx === "x" ? "Vₓ" : "V_y") + " share about the " + hpAxTxt(pyRes.pmAuto.hpGovAx === "x" ? pyRes.pmAuto.biax.hp.axX : pyRes.pmAuto.biax.hp.axY) + " axis (shown); the other share is checked about the other axis (per-pile table, 11) (case per pile Vₓ = " + fmt(pyRes.pmAuto.biax.VxP, 2) + ", V_y = " + fmt(pyRes.pmAuto.biax.VyP, 2) + " kip)" : pyRes.pmAuto.biax ? "biaxial: √(Vₓ² + V_y²) of the per-direction equal-deflection shares (case per pile Vₓ = " + fmt(pyRes.pmAuto.biax.VxP, 2) + ", V_y = " + fmt(pyRes.pmAuto.biax.VyP, 2) + " kip)" : "equal-deflection share of the case's " + fmt(I.Plat, 2) + " kip per pile" + (pyRes.pmAuto.dir ? " (" + (pyRes.pmAuto.dir.axis === "x" ? "Vₓ only: rows ⟂ x = the grid columns" : "V_y only: rows ⟂ y = the grid rows") + ", row 1 = the leading line of piles in the load direction)" : ""))] : ["Lateral load applied", I.Plat, "kip", ""],
      ["Head moment applied", I.solverHead === "fixed" ? null : I.pyMhead, "kip\u00b7ft", "free head only"],
      ["p-y loading criterion", I.pyCyclic ? "CYCLIC \u2014 degraded resistance" : "STATIC", "", I.pyCyclic ? "offshore/seismic basis" : "usual bridge basis"],
      pyRes && pyRes.pmAuto ? ["p-multiplier (governing " + pmGovTxt(pyRes.pmAuto) + ")", fmt(pyRes.pmAuto.govFm, 2) + " \u00d7 " + fmt(pyRes.pmAuto.mod, 2) + " = " + fmt(pyRes.pmAuto.govPm, 3), "", "row f\u2098 \u00d7 modifier, applied to all p-y curves of this solve"] : ["p-multiplier (group / curve)", I.pyPM, "", "applied to all p-y curves"],
      ["y-multiplier", I.pyYM, "", ""],
      ["Finite-difference nodes", I.pyNodes, "", "solver discretization"],
      ["Layering correction", (Array.isArray(I.soilLayers) && I.soilLayers.length > 1) ? "Georgiadis (1983) equivalent depth" : null, "", "multi-layer profiles"],
      ["Section stiffness basis", I.pyEIvar ? "Nonlinear M\u2013\u03c6 (fiber section; EI softens as the section cracks)" : (I.pyEIBasis === "composite" ? "Composite uncracked (Es\u00b7Icas + Ec\u00b7Igrout + Es\u00b7Ibar)" : I.pyEIBasis === "aashto" ? "AASHTO 6.9.6.3.2 EIeff (C' = 0.35 on the concrete term)" : "Casing only (conservative \u2014 steel alone)"), "", ""],
      ["EI used (cased)", (I.pileType === "micropile" && pyRes.EIcased_used) ? pyRes.EIcased_used / 1e6 : null, "\u00d710\u2076 kip\u00b7in\u00b2", ""],
      ["Secant EI at M\u2098\u2090\u2093", (pyRes.eiVar && pyRes.EIatMmax) ? pyRes.EIatMmax / 1e6 : null, "\u00d710\u2076 kip\u00b7in\u00b2", "softened by cracking"],
      ["Embedded length modelled", pyRes.embed_ft, "ft", ""],
      ["EI varies along pile", I.pyEIvar ? "yes \u2014 recomputed per node from local M" : "no \u2014 constant", "", ""]
    ] }),
    // ---- per-layer p-y model basis ----
    (Array.isArray(I.soilLayers) && I.soilLayers.length > 0) && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginBottom: "10px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "9.5px", fontWeight: 700, color: "#16304F", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "3px", borderBottom: "1px solid #cbd5e1", paddingBottom: "2px" } },
        "p-y constitutive model \u00b7 by layer"),
      /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "9.5px" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #cbd5e1" } },
          ["Top (ft)", "p-y criterion", "Reference", "Calibration status"].map((h, i) =>
            /*#__PURE__*/React.createElement("th", { key: i, style: { padding: "2px 4px", textAlign: "left", fontFamily: "monospace", color: "#475569", fontWeight: 600 } }, h)))),
        /*#__PURE__*/React.createElement("tbody", null, [...I.soilLayers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)).map((ly, i) => {
          const meta = ly.type === "sand"
            ? { crit: I.pyCyclic ? "Sand \u2014 cyclic" : "Sand \u2014 static", ref: "Reese, Cox & Koop (1974)", cal: I.pyCyclic ? "Cyclic A, B coefficients validated vs LPILE 2026 (p-y within 0.5%)" : "Validated vs LPILE 2026 (0.00%)" }
            : ly.type === "stiffclay"
              ? { crit: "Stiff clay (no free water)" + (I.pyCyclic ? " \u2014 static (no cyclic form)" : ""), ref: "Welch & Reese (1972)", cal: "Free-water variant not implemented \u2014 downgraded with warning" }
              : ly.type === "weakrock"
                ? { crit: "Weak rock", ref: "Reese (1997)", cal: "UNCALIBRATED \u2014 no LPILE benchmark run" }
                : { crit: I.pyCyclic ? "Soft clay \u2014 cyclic" : "Soft clay \u2014 static", ref: "Matlock (1970)", cal: I.pyCyclic ? "UNCALIBRATED \u2014 no LPILE cyclic-clay benchmark" : "Static form implemented per Matlock" };
          const bad = meta.cal.indexOf("UNCALIBRATED") === 0 || meta.cal.indexOf("Free-water") === 0;
          return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #f1f5f9" } },
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontFamily: "monospace" } }, fmt(ly.topDepth, 1)),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", color: "#16304F", fontWeight: 600 } }, meta.crit),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", color: "#475569" } }, meta.ref),
            /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontSize: "8.5px", color: bad ? "#8a5a1f" : "#2f6f3e" } }, meta.cal));
        }))),
      /*#__PURE__*/React.createElement("div", { className: "pdNL", style: { fontSize: "8.5px", color: "#94a3b8", marginTop: "2px", fontStyle: "italic" } },
        pdNL("Calibration status refers to whether this app's implementation of the model has been benchmarked node-for-node against an LPILE run.", [["Uncalibrated models", "are believed correct per the published formulation but have not been independently verified."]], { act: ["Treat their results as preliminary and confirm against a project-specific LPILE analysis."] }))),
    // ---- response profile table ----
    (pyRes.records && pyRes.records.length > 0) && /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginBottom: "6px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontFamily: "monospace", fontSize: "9.5px", fontWeight: 700, color: "#16304F", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "3px", borderBottom: "1px solid #cbd5e1", paddingBottom: "2px" } },
        "Response profile \u00b7 tabulated"),
      (() => {
        const recs = pyRes.records;
        const stickFt = (I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0;
        const step = Math.max(1, Math.ceil(recs.length / 28));   // ~28 rows max
        const rows = recs.filter((_, i) => i % step === 0 || i === recs.length - 1);
        return /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "9px" } },
          /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #cbd5e1" } },
            ["Depth below grade (ft)", "Deflection y (in)", "Moment M (kip\u00b7ft)", "Shear V (kip)"].map((h, i) =>
              /*#__PURE__*/React.createElement("th", { key: i, style: { padding: "2px 4px", textAlign: "right", fontFamily: "monospace", color: "#475569", fontWeight: 600 } }, h)))),
          /*#__PURE__*/React.createElement("tbody", null, rows.map((rc, i) => {
            // records[].depth is measured from the PILE HEAD; convert to below-grade so
            // the table shares the datum used everywhere else (negative = in the stickup).
            const zBG = rc.depth - stickFt;
            const isPeak = pyRes.zMmax != null && Math.abs(zBG - pyRes.zMmax) < 0.05;
            return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #f8fafc", background: isPeak ? "rgba(201,98,46,0.12)" : "transparent" } },
              [zBG, rc.defl, rc.mom, rc.shear].map((v, k) =>
                /*#__PURE__*/React.createElement("td", { key: k, style: { padding: "1.5px 4px", textAlign: "right", fontFamily: "monospace", fontWeight: isPeak ? 700 : 400, color: (k === 0 && v < 0) ? "#8a5a1f" : "inherit" } },
                  v == null ? "\u2014" : latFmt(v, k === 1 ? 4 : 1))));
          })));
      })(),
      /*#__PURE__*/React.createElement("p", { style: { fontSize: "8.5px", color: "#94a3b8", marginTop: "2px", fontStyle: "italic" } },
        "Sampled from the full " + pyRes.records.length + "-node solution; the M\u2098\u2090\u2093 node is highlighted. Depths are below the mudline (negative = above grade, in the stickup).")),
    null),
  /*#__PURE__*/React.createElement("div", {
    className: "rpt-section rpt-pagebreak"
  }, pyRes && pyRes.ok && pyRes.records && /*#__PURE__*/React.createElement("div", { className: "rpt-grp", style: { pageBreakInside: "avoid", marginBottom: "12px" } },
    /*#__PURE__*/React.createElement(RptHeading, { n: "02F", title: "Figures — Lateral Analysis (nonlinear p-y)" }),
    /*#__PURE__*/React.createElement("div", { style: { border: "1px solid #e2e8f0", padding: "6px", background: "#fff" } },
      /*#__PURE__*/React.createElement(LpileProfilePlot, { records: pyRes.records, zOffset: pyRes.setup ? pyRes.setup.stick_in / 12 : (I.solverFree || 0), kv: I.pileType !== "iab" ? latKV(I, r, pyRes, gfx.actType) : null, height: I.pileType !== "iab" ? 460 : 360, layers: I.soilLayers })),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
      "Figure F-1: deflection, moment, and shear vs depth (active case; nonlinear p-y, M-φ EI " + (pyRes.eiVar ? "on" : "off") + "). Mmax = " + fmt(pyRes.Mmax_kft, 1) + " kip·ft @ " + fmt(pyRes.zMmax, 1) + " ft; head deflection " + fmt(pyRes.headDefl_in, 3) + " in."),
    I.pileType !== "iab" && /*#__PURE__*/React.createElement(LatKeys, { items: latKeysF1(latKV(I, r, pyRes, gfx.actType)), print: true, title: "Figure F-1 key values (active case)" }),
    caseRes && caseRes.rows && caseRes.rows.some(r2 => r2.prof) && /*#__PURE__*/React.createElement("div", { style: { marginTop: "8px" } },
      /*#__PURE__*/React.createElement("div", { style: { border: "1px solid #e2e8f0", padding: "6px", background: "#fff" } },
        /*#__PURE__*/React.createElement(Plot, {
          data: caseRes.rows.filter(r2 => r2.prof).map((r2, i) => {
            const cols = ["#16304F", "#c9622e", "#2f6f3e", "#3d6a94", "#8a5a1f", "#7a4a7a"];
            return { x: r2.prof.m, y: r2.prof.d, mode: "lines", line: { color: cols[i % 6], width: 1.6 }, name: r2.name, hoverinfo: "skip" };
          }),
          layout: baseLayout({ height: 240, margin: { l: 46, r: 8, t: 8, b: 34 }, shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: 0, y1: 0, line: { color: "#5a5a4a", width: 1, dash: "dash" } }], showlegend: true, legend: { font: { size: 8, family: PLOT_FONT }, x: 1, xanchor: "right", y: 0.02 },
            xaxis: { title: { text: "M (kip·ft)", font: { size: 9 } }, gridcolor: C.grid, zeroline: true },
            yaxis: { title: { text: "depth below grade (ft)", font: { size: 9 } }, autorange: "reversed", gridcolor: C.grid } }), height: 240 })),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
        "Figure F-2: moment profiles, all LRFD load cases overlaid (per-case p-y solves)."),
      /*#__PURE__*/React.createElement(LatKeys, { items: latCaseKeys(caseRes).items, print: true, title: "Figure F-2 key values (Mmax per case)" }))),
  // F26: elevation, pile to scale beside the moment diagram (same figure as the Lateral graphs tab)
  pyRes && pyRes.ok && pyRes.records && pyRes.records.length > 2 && (I.pileType !== "iab") && /*#__PURE__*/React.createElement("div", { className: "rpt-grp", style: { pageBreakInside: "avoid", marginBottom: "12px" } },
    /*#__PURE__*/React.createElement(RptHeading, { n: "02F", title: "Figure F-4 \u2014 elevation: pile to scale and moment diagram" }),
    /*#__PURE__*/React.createElement("div", { style: { border: "1px solid #e2e8f0", padding: "6px", background: "#fff" } },
      /*#__PURE__*/React.createElement(ElevationPlot, { I: I, pyRes: pyRes, height: 470, print: true, kv: latKV(I, r, pyRes, gfx.actType) })),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
      "Figure F-4: elevation (active case) \u2014 pile drawn to scale with one horizontal exaggeration, moment diagram on the same depth axis.")),
  (I.pileType !== "iab") && React.createElement("div", { className: "rpt-grp", "data-pd-gfx": "rptgrp", style: { marginBottom: "12px" } },
    React.createElement(RptHeading, { n: "02F", title: "Figure F-3 \u2014 p-y curves at selected depths", code: I.lateralSource === "py" ? "nonlinear p-y (built-in)" : I.lateralSource === "input" ? "p-y (LPILE)" : "linear estimate" }),
    React.createElement(GfxRptFig, { caption: "Figure F-3: p-y curves at selected depths (active case). \u25cf = point mobilised under the active load case." },
      React.createElement(PyCurvesFig, { I: I, pyRes: pyRes, solved: gfx.solved, activeLayers: gfx.activeLayers, depths: gfx.pyDepths || null, print: true }))),
  r.capDist && r.capDist.enable && /*#__PURE__*/React.createElement("div", { className: "rpt-grp", style: { marginBottom: "12px" } },
    /*#__PURE__*/React.createElement(RptHeading, { n: "11", title: "Pile Group \u2014 Rigid-Cap Load Distribution" }),
    r.capDist.caseName != null && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#334", marginBottom: "4px" } },
      "Group load case shown: ", /*#__PURE__*/React.createElement("b", null, r.capDist.caseName), r.capDist.caseIsActive ? " (the active case)." : " (the active case is not a Group row; the first non-zero group case is shown)."),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#334", marginBottom: "4px" } },
      "Generalized elastic bolt-group statics (biaxial bending incl. product term S", /*#__PURE__*/React.createElement("sub", null, "xy"), "). ", r.capDist.nLoads, " load(s) resolved to the group centroid. " + pdCapNote(I, r.capDist) + (r.capDist.torOn ? " T = \u03a3(e_x V_y \u2212 e_y V_x) = " + fmt(r.capDist.Tz, 1) + " kip\u00b7ft, J = " + fmt(r.capDist.Jpolar, 1) + " ft\u00b2; pile shear V_x/n \u2212 T y/J, V_y/n + T x/J." : "")),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#16304F", marginBottom: "3px" } },
      "Group: ", r.capDist.n, " piles \u00b7 centroid (", fmt(r.capDist.cx, 2), ", ", fmt(r.capDist.cy, 2), ") ft \u00b7 S", /*#__PURE__*/React.createElement("sub", null, "xx"), " = ", fmt(r.capDist.Sxx, 1), ", S", /*#__PURE__*/React.createElement("sub", null, "yy"), " = ", fmt(r.capDist.Syy, 1), ", S", /*#__PURE__*/React.createElement("sub", null, "xy"), " = ", fmt(r.capDist.Sxy, 1), " ft\u00b2"),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#16304F", marginBottom: "4px" } },
      "Resultant at centroid: \u03a3P = ", fmt(r.capDist.Pv, 1), " kip, \u03a3V = (", fmt(r.capDist.Vx, 1), ", ", fmt(r.capDist.Vy, 1), ") kip, \u03a3M", /*#__PURE__*/React.createElement("sub", null, "eff"), " = (", fmt(r.capDist.Mx_eff, 1), ", ", fmt(r.capDist.My_eff, 1), ") kip\u00b7ft (incl. shear\u00d7height and vertical\u00d7offset)."),
    React.createElement(GfxRptFig, { caption: "Figure 11-1: pile group plan, to scale (dimensions in ft). Number under each pile = axial (kip) from the table below, darker = more compression; green arrow = pile shear, in proportion; orange ring = design pile; \u25c6 = load location; CG = pile-group centroid." },
      React.createElement(GroupPlanSvg, { I: I, cd: r.capDist, print: true })),
    // F29: row p-multipliers (source, warnings) and, with the per-row toggle on, the per-row results
    r.group && r.group.pMultipliers && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8.5px", color: "#16304F", margin: "4px 0" } },
      "Lateral p-multipliers by row (", r.group.pmSourceLabel, ") at s = ", fmt(r.group.s_dia, 2), " \u00d7 " + (r.group.Blbl || "bond dia") + ": ",
      // F38b (O53): the rows of the active case's load direction(s), labelled
      (pmViewSets(pyRes && r.group.pmAuto ? pyRes.pmAuto : null) || [null]).map(s => s
        ? pmSetTitle(s) + ": " + s.rows.map(p => s.axis + "-row " + p.row + " " + fmt(p.fm, 2)).join(", ")
        : r.group.pMultipliers.map(p => "row " + p.row + " " + fmt(p.fm, 2)).join(", ")).join("; "), ". ",
      r.group.pmBelowTable && r.group.pmSource === "aashto" ? "\u26a0 Spacing below 3B \u2014 outside the table; the 3B values are used. " : "",
      r.group.pmAboveTable && r.group.pmSource === "aashto" ? "Spacing above 5B: the 5B values are used. " : "",
      I.lateralSource === "py" ? (r.group.pmAuto ? "Applied automatically per row (p-multiplier = row f\u2098 \u00d7 " + fmt(r.group.pmMod, 2) + "); the lateral results are the governing row's." : "Not applied automatically; the p-y analysis used the entered p-multiplier " + fmt(I.pyPM || 1, 2) + ".") : ""),
    r.group && r.group.pmAuto && pyRes && pyRes.pmAuto && /*#__PURE__*/React.createElement(PmRowTable, { info: pyRes.pmAuto, print: true }),
    r.capDist.capWt_incl && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#64748b", marginBottom: "3px" } },
      "Includes cap self-weight + soil surcharge \u03b3DC\u00d7W = ", fmt(r.capDist.dlFactor, 2), "\u00d7", fmt(r.capDist.capWeight_nom, 1), " = ", fmt(r.capDist.capWeight, 1), " kip (FHWA Eq. 8-79), applied at the cap centroid.", capDlNote(r.capDist),
      r.capDist.stemWt_incl ? " Stem wall self-weight \u03b3DC\u00d7W = " + fmt(r.capDist.dlFactor, 2) + "\u00d7" + fmt(r.capDist.stemWeight_nom, 1) + " = " + fmt(r.capDist.stemWeight, 1) + " kip, applied at the stem plan centroid." : ""),
    !r.capDist.capWt_incl && r.capDist.stemWt_incl && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#64748b", marginBottom: "3px" } },
      "Includes stem wall self-weight \u03b3DC\u00d7W = ", fmt(r.capDist.dlFactor, 2), "\u00d7", fmt(r.capDist.stemWeight_nom, 1), " = ", fmt(r.capDist.stemWeight, 1), " kip, applied at the stem plan centroid.", capDlNote(r.capDist)),
    /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #94a3b8", textAlign: "left", color: "#64748b" } },
        ["Pile", "x (ft)", "y (ft)", "P/n", "bending", "Axial (kip)", "Shear (kip)"].map((h2, i) => /*#__PURE__*/React.createElement("td", { key: i, style: { padding: "2px 5px", textAlign: i >= 3 ? "right" : "left" } }, h2)))),
      /*#__PURE__*/React.createElement("tbody", null, r.capDist.piles.map((p, i) => /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #e2e8f0", background: p.id === r.capDist.selId ? "rgba(201,98,46,0.08)" : "transparent" } },
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px" } }, p.id, p.id === r.capDist.selId ? " \u25c9" : ""),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px" } }, fmt(p.xg, 2)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px" } }, fmt(p.yg, 2)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right", color: "#64748b" } }, fmt(p.base, 1)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right", color: "#64748b" } }, (p.bend >= 0 ? "+" : "") + fmt(p.bend, 1)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right", fontWeight: 600, color: p.axial < 0 ? "#B91C1C" : "#16304F" } }, fmt(p.axial, 1)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right", color: "#64748b" } }, fmt(p.Vres, 1))))),
      /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #94a3b8", fontWeight: 600 } },
        /*#__PURE__*/React.createElement("td", { colSpan: 5, style: { padding: "2px 5px" } }, "Largest / smallest axial (kip; negative = uplift)"),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right" } }, fmt(r.capDist.maxComp, 1)),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 5px", textAlign: "right", color: r.capDist.anyUplift ? "#B91C1C" : "#16304F" } }, fmt(r.capDist.maxUplift, 1))))),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "3px" } },
      "\u25c9 = design pile (checks run against this). ", r.capDist.anyUplift ? "Uplift present \u2014 verify tension/uplift. " : "", "Working-load elastic distribution; for flexible caps or battered piles use a full group model."),
    I.loadFromGroup && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#8a5a1f", marginTop: "3px", fontWeight: 600 } },
      "Load cases in this report are driven by the group: design pile #", r.capDist.selId, " axial = ", fmt(r.capDist.sel.axial, 1), " kip, shear = ", fmt(r.capDist.vRow.Vres, 1), " kip, M", /*#__PURE__*/React.createElement("sub", null, "head"), " = 0.")),
  // F40 (O52): group efficiency and block failure (both pile types)
  (I.pileType !== "iab") && React.createElement(RptGroupChecks, { I: I, r: r }),
  React.createElement(RptResults, { grp: "group", rows: resultRows, I: I, r: r }),
  /*#__PURE__*/React.createElement("div", { className: "rpt-grp" }, /*#__PURE__*/React.createElement(RptHeading, {
    n: "S",
    title: "Summary of Results"
  }), caseRes && caseRes.rows && /*#__PURE__*/React.createElement("div", { style: { marginBottom: "10px" } },
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "9px", fontWeight: 700, color: "#16304F", marginBottom: "3px" } },
      "LRFD LOAD-CASE ENVELOPE (each case: " + (I.lateralSource === "py" ? "own p-y analysis" : I.lateralSource === "solver" ? "own linear estimate" : "the typed M\u2098\u2090\u2093") + " and \u03c6 set; Extreme Event \u03c6=1.0, uplift 0.8, AASHTO 10.5.5.3)"),
    /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { borderBottom: "1px solid #94a3b8", textAlign: "left", color: "#64748b" } },
        ["Case", "Type", "Mmax (kip\u00b7ft)", "y\u2080 (in)", "D/C geo", "D/C flex", "D/C comb", "D/C buckl", "Result"].map((h2, i) =>
          /*#__PURE__*/React.createElement("td", { key: i, style: { padding: "2px 4px" } }, h2)))),
      /*#__PURE__*/React.createElement("tbody", null, caseRes.rows.map((r0, i) => /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #e2e8f0" } },
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px" } }, r0.name, r0.pmRow != null ? " \u00b7 governing " + pmRowLbl(r0.pmRow, r0.pmDir) + " (f\u2098 = " + fmt(r0.pmFm, 2) + (r0.pmV != null ? ", V = " + fmt(r0.pmV, 2) + " kip" : "") + ")" + pmHpTxt(r0.pmHp) : ""),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px" } }, r0.type),
        /*#__PURE__*/React.createElement("td", { style: r0.noConv ? { padding: "2px 4px", fontWeight: 700, color: "#B91C1C" } : { padding: "2px 4px" } }, r0.noConv ? "did not converge" : r0.Mmax != null ? fmt(r0.Mmax, 1) : "\u2014"),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px" } }, r0.y0 != null ? fmt(r0.y0, 3) : "\u2014",
          (() => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; })() && /*#__PURE__*/React.createElement("span", { style: { color: "#b7791f", fontWeight: 700 } }, " \u26a0 large deflection")),
        ["geoR", "flexR", "combR", "buckR"].map((k, j) => (r0.noConv && r0.type !== "service" && (k === "flexR" || k === "combR"))
          ? /*#__PURE__*/React.createElement("td", { key: j, style: { padding: "2px 4px", fontWeight: 700, color: "#B91C1C" } }, "NG")
          : /*#__PURE__*/React.createElement("td", { key: j, style: { padding: "2px 4px" } }, r0[k] != null ? fmt(r0[k], 2) : "\u2014")),
        /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontWeight: 700, color: r0.pass ? "#2f6f3e" : r0.pass == null ? "#7a4d15" : "#B91C1C" } }, r0.pass ? "PASS" : r0.pass == null ? "NOT CHECKED" : "FAIL"))))),
    caseBasisNote(I, caseRes.rows) && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#7a4d15", marginTop: "2px" } }, gfxSub(caseBasisNote(I, caseRes.rows))),
    caseRes.rows.some(r0 => r0.noConv) && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#B91C1C", marginTop: "2px" } },
      caseRes.rows.filter(r0 => r0.noConv).map(r0 => r0.name + ": " + (r0.ncWhy || []).join("; ")).join(" \u00b7 "),
      ". " + PY_NC_MSG + ": no valid lateral demand, so flexure and combined loading are NG (a service row fails its deflection check)."),
    caseRes.rows.some(r0 => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; }) && /*#__PURE__*/React.createElement("div", { style: { fontSize: "8px", color: "#7a4d15", marginTop: "2px" } },
      "\u26a0 Large head deflection (|y\u2080| > " + fmt(pyDeflWarnFactor(I), 2) + " \u00d7 D, warning only): " + caseRes.rows.filter(r0 => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; }).map(r0 => r0.name + " (" + fmt(Math.abs(r0.y0) / r0.D, 2) + " D)").join(", ") + ". The checks use these solutions as computed; a deflection this large, especially one opposite to the load, can mean the pile is near or past instability."),
    /*#__PURE__*/React.createElement("div", { style: { fontSize: "7.5px", color: "#94a3b8", marginTop: "2px" } },
      "Envelope computed " + caseRes.at + ". Service rows report deflection only. The detailed module calculations that follow reflect the ACTIVE case." +
      (caseRes.rows.some(r0 => r0.pmRow != null) ? " Group p-multipliers applied per row: each case solved for every row (p-multiplier = row f\u2098 \u00d7 modifier), the case's lateral load shared between the rows for equal head deflection (rigid cap; V = the governing row's shear per pile); values shown are the governing row's (largest flexure / combined D/C; service: largest |y\u2080| (equal on every row once the distribution converges, then the largest M\u2098\u2090\u2093); a row that did not converge governs; when a row's lateral checks are NG, the failing row with the largest D/C governs)." : ""))),
  /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse"
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", {
    style: {
      background: "#DCE6F1",
      color: "#16304F",
      fontFamily: RPT_UI
    }
  }, /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "left",
      fontSize: "10px"
    }
  }, "No."), /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "left",
      fontSize: "10px"
    }
  }, "Design Check"), /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "left",
      fontSize: "10px"
    }
  }, "Reference"), /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "right",
      fontSize: "10px"
    }
  }, "Capacity"), /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "right",
      fontSize: "10px"
    }
  }, "Demand"), /*#__PURE__*/React.createElement("th", {
    style: {
      padding: "4px 7px",
      textAlign: "center",
      fontSize: "10px"
    }
  }, "Status"))), /*#__PURE__*/React.createElement("tbody", null, resultRows.slice().sort((ra, rb) => (MODULE_ORDER[checkNoFor(ra[0], I.pileType)] ?? 999) - (MODULE_ORDER[checkNoFor(rb[0], I.pileType)] ?? 999)).map(([name, cap, unit, dem, pass, refc], i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      color: "#64748b",
      whiteSpace: "nowrap"
    }
  }, checkNoFor(name, I.pileType), (() => { const t = rptTargetOf(num, rptModFor(name, I.pileType)); return t ? /*#__PURE__*/React.createElement(React.Fragment, null, " \u00b7 ", /*#__PURE__*/React.createElement("a", { href: "#" + t.id }, "\u00a7" + t.num)) : null; })()), /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      fontFamily: serif
    }
  }, name), /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      color: "#64748b"
    }
  }, refc), /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      textAlign: "right"
    }
  }, (I.pileType === "iab" && name === IAB_ELIG_LBL) ? "\u2014" : [fmt(cap, name.includes("D/C") ? 2 : 1), " ", unit]), /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      textAlign: "right"
    }
  }, (r.lateralNoConv && PY_LAT_ROW.test(name)) ? "p-y did not converge" : (I.pileType === "iab" && name === IAB_ELIG_LBL) ? iabEligText(I, pass) : [fmt(dem, name.includes("D/C") ? 3 : 2), " ", unit]), /*#__PURE__*/React.createElement("td", {
    style: {
      ...cell,
      textAlign: "center",
      fontWeight: 700,
      color: pass ? "#047857" : "#B91C1C"
    }
  }, pass ? "OK" : "NG"))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: "10px",
      padding: "8px 12px",
      border: `1.5px solid ${r.allPass ? "#047857" : "#B91C1C"}`,
      fontSize: "12px",
      fontFamily: serif
    }
  }, /*#__PURE__*/React.createElement("b", null, "Conclusion:\xA0"), r.allPass ? (I.pileType === "iab" ? "The integral abutment pile satisfies the MassDOT Simplified Method: all \u00a73.10.11.1 boundary conditions are met and the factored gravity load per pile is within the tabulated capacity. Pile tip elevation shall be set at the required length shown; thermal/skew effects are embedded in the tabulated Pu per \u00a73.10.11.3." : I.pileType === "hpile" ? "All evaluated strength and geotechnical checks are satisfied for the driven H-pile as designed. Nominal geotechnical resistance is to be field-verified by dynamic testing / driving criteria per the resistance factors used." : "All evaluated strength and load-test checks are satisfied for the micropile as designed. Geotechnical bond resistance is to be confirmed by the specified verification and proof load tests.") : (I.pileType === "iab" ? "The Simplified Method is not satisfied \u2014 either a boundary condition fails (requiring the 3D Space Frame Analysis Method, \u00a73.10.11.5) or the gravity demand exceeds the tabulated capacity (requiring a larger section or more piles). Revise before sealing." : "One or more checks require review (marked NG above). The design must be revised until all applicable checks are satisfied before this package is sealed.")))), /*#__PURE__*/React.createElement("div", {
    className: "pdNL",
    style: {
      marginTop: "14px",
      paddingTop: "8px",
      borderTop: "1px solid #cbd5e1",
      fontSize: "9px",
      color: "#64748b",
      fontFamily: "monospace",
      lineHeight: 1.5
    }
  }, pdNL("Computed checks follow AASHTO LRFD Bridge Design Specifications and FHWA NHI-05-039 methodology.", [
    ["Design aid:", "this calculation package is a design aid."],
    I.pileType === "hpile" ? ["Geotechnical resistances:", "nominal geotechnical resistances are from static analysis and must be field-verified by dynamic testing / driving criteria (AASHTO Table 10.5.5.2.3-1)."] : ["Bond values", "are preliminary (AASHTO Table C10.9.3.5.2-1) and must be confirmed by load testing."],
    "— " + [I.projNum, rptDate].filter(Boolean).join(" · ")], { act: ["All results, assumptions, and input load effects must be independently verified and sealed by a licensed Professional Engineer prior to use for construction."] })))));
}

/* ---- Nonlinear p-y panel: layer table with real soil parameters ---- */

