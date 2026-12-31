/* apps/pile-designer/report/report-tab.js — the Report tab: the report model, figures, printing, Save PDF, comments. */
/* ============================================================
   REPORT OUTPUT TAB (PDRP, 2026-11-01)
   ------------------------------------------------------------
   The calculation report in the shared viewer (shared/report.js: navigation tree, numbered sections §n.m, collapse / expand,
   search, Print with a title block, running header and page numbers). Worked steps are shared/steps.js steps (equation ->
   substituted values -> result), grouped by module topic. Every step value is a field of the tool's results (r, pyRes, pcr)
   as the printed report (PrintReport) shows it; the equations and substitutions are the PrintReport's own TeX. Input echo
   tables and the SVG figures are read from the hidden PrintReport (the same rows and drawings it prints). The report sections
   follow the print-section groups (RPT_GRP_ORDER) and the chips in the report bar are the print chooser's selection
   (micropile_lrfd_printSel_v1, shared with the "Print / Preview" chooser; no new key). Nothing is saved; the Print preview
   overlay and its print path are unchanged.
============================================================ */
const PDRP = { closed: new Set() };
const pdrN = (x, d) => (typeof x === "number" && isFinite(x)) ? SharedSteps.n(x, d == null ? 2 : d) : "\u2014";
// PDSS (engineer, 2026-12-08): worked step of the "soft surface soil" test of the group efficiency (AASHTO LRFD 10th Ed. Art. 10.7.3.9)
function hpSoftStep(a) {
  const ref = "AASHTO LRFD 10th Ed. Art. 10.7.3.9; consistency classes: Terzaghi & Peck (FHWA GEC 5)", res = a.surfaceSoft ? (a.surfClay ? "soft" : "soft (very loose)") : "not soft";
  if (a.surfClay) return pdrS("soft", "Surface soil soft? Cohesive layer at the top of the embedded length", "S_{u}", "< " + pdrN(HP_SOFT_SU_KSF, 2) + "\\;\\text{ksf}", pdrN(a.surfSu, 2) + (a.surfaceSoft ? " < " : " \\ge ") + pdrN(HP_SOFT_SU_KSF, 2), res, "", 2, { ref, note: HP_SOFT_NOTE });
  if (a.surfN != null) return pdrS("soft", "Surface soil soft? Cohesionless layer at the top of the embedded length", "N_{60}", "< " + HP_SOFT_N60, pdrN(a.surfN, Number.isInteger(a.surfN) ? 0 : 2) + (a.surfaceSoft ? " < " : " \\ge ") + HP_SOFT_N60, res, "", 2, { ref, note: HP_SOFT_NOTE });
  return pdrS("soft", "Surface soil soft? Cohesionless layer at the top of the embedded length, no N60 entered: not tested", "N_{60}", "< " + HP_SOFT_N60, "", res, "", 2, { ref, note: HP_SOFT_NOTE });
}
const pdrS = (id, label, sym, eq, sub, value, unit, d, extra) => SharedSteps.step(Object.assign({ id, label, sym: sym || "", eq: eq || "", sub: sub || "", value: value === undefined ? null : value, unit: unit || "", d: d == null ? 2 : d }, extra || {}));
/* a steps item; with more than one topic the steps are grouped (SharedSteps.group, one topic per list entry, in order) */
function pdrItem(scope, list, opt) {
  const L = list.filter(t => t && t.steps && t.steps.filter(Boolean).length).map(t => Object.assign({}, t, { steps: t.steps.filter(Boolean) }));
  const steps = [].concat(...L.map(t => t.steps));
  const it = Object.assign({ type: "steps", scope, steps }, opt || {});
  if (L.length > 1) it.topics = L.map(t => { const g = SharedSteps.group(t.steps, [{ key: "k", title: t.title, ref: t.ref, ids: () => true }], { strip: false })[0];
    return { title: t.title, ref: t.ref || "", n: t.steps.length, cls: g.cls, chip: g.chip, res: g.res }; });
  return it;
}
/* PDSP (2026-12-31): the hidden PrintReport (up to three quarters of the page's elements) is on the page only while the Report tab is shown or a
   print is being prepared (pdrHold); it was built again at every input change on every tab. */
const PDRH = { want: false, subs: new Set() }, pdrHoldSub = f => { PDRH.subs.add(f); return () => PDRH.subs.delete(f); };
function pdrHold(on) { if (PDRH.want === on) return; PDRH.want = on; const f = () => PDRH.subs.forEach(g => g()); if (on) ReactDOM.flushSync(f); else f(); }
function PdPrintHost(props) {
  const tab = React.useSyncExternalStore(pdSubSub, () => PDSUB.tab), want = React.useSyncExternalStore(pdrHoldSub, () => PDRH.want);
  return want || tab === "report" ? React.createElement(PrintReport, props) : null;
}
/* the hidden PrintReport (rendered by the app for printing): input echo tables and figures are read from it */
function pdrD11() { return [...document.querySelectorAll(".print-only")].find(e => !e.closest(".report-preview-show")) || null; }
function pdrInputs(root, title) {
  if (!root) return null;
  const h = [...root.querySelectorAll(".rpt-sub[data-sk]")].find(e => e.getAttribute("data-sk") === title);
  const t = h && h.nextElementSibling && h.nextElementSibling.tagName === "TABLE" ? h.nextElementSibling : null;
  if (!t) return null;
  const rows = [...t.querySelectorAll("tr")].map(tr => [...tr.children].map(td => pdTx(td).trim()));
  return rows.length ? { type: "table", head: ["Quantity", "Value", "Unit", "Basis / source"], rows: rows.map(r => [r[0] || "", { t: r[1] || "", n: true }, r[2] || "", r[3] || ""]) } : null;
}
// the drawing of a printed figure (its legend's small svgs can come first)
function pdrSvg(f) { return f.querySelector("svg[data-pdrd-plot]") || f.querySelector('svg[role="img"]') || f.querySelector("svg"); }
function pdrFig(root, captionStart) {
  if (!root) return null;
  const f = [...root.querySelectorAll('[data-pd-gfx="rpt"]')].find(e => (e.lastElementChild && e.lastElementChild.textContent || "").indexOf(captionStart) === 0);
  const svg = f && pdrSvg(f);
  return svg ? { type: "figure", svg: pdrSvgHtml(svg), caption: pdTx(f.lastElementChild).trim() } : null;
}

/* the axial and moment interaction (6.9.2.2.1) as [equation, substituted]; b: branch or equation number; m: [M_u, M_r], or bx for two axes */
function pdrPM(b, Pu, Pr, m, bx) {
  const k = b === "-3" || b === "6.9.2.2.1-3" ? 3 : b === "<0.2" || b === "6.9.2.2.1-1" ? 1 : 2, F = (a, c) => "\\frac{" + a + "}{" + c + "}", M = bx ? [["M_{ux}", "M_{rx}", bx.Mux, bx.Mrx], ["M_{uy}", "M_{ry}", bx.Muy, bx.Mry]] : [["M_{u}", "M_{r}", m[0], m[1]]];
  const j = (P2, x) => (k === 1 ? P2[1] : P2[0]) + " + " + (k === 2 ? F("8", "9") : "") + (x.length > 1 ? "\\left(" + x.join(" + ") + "\\right)" : x[0]);
  return [j([F("P_{u}", "P_{r}"), F("P_{u}", "2P_{r}")], M.map(q => F(q[0], q[1]))), j([F(pdrN(Pu, 1), pdrN(Pr, 1)), F(pdrN(Pu, 1), "2(" + pdrN(Pr, 1) + ")")], M.map(q => F(pdrN(Math.abs(q[2]), 1), pdrN(q[3], 1))))];
}
/* "10 Buckling" -> "Buckling (Module 10)": the module number after the title, so that it does not read as part of the section number */
const pdrTitle = t => { const m = /^(\d\d[A-Za-z]?|G|03\u201309) (.+)$/.exec(t); return m ? m[2] + " (Module" + (m[1].length > 3 ? "s " : " ") + m[1] + ")" : t; };
/* the svg as markup with its own ids: the hidden printed report keeps the originals, and a pattern in a hidden svg is not drawn (no soil hatching) */
function pdrSvgHtml(svg) { let h = svg.outerHTML; const ids = [...svg.querySelectorAll("[id]")].map(x => x.id); if (!ids.length) return h; const k = "-rp" + (pdrSvgHtml.n = (pdrSvgHtml.n || 0) + 1);
  ids.forEach(d => { h = h.split('id="' + d + '"').join('id="' + d + k + '"').split("url(#" + d + ")").join("url(#" + d + k + ")").split('href="#' + d + '"').join('href="#' + d + k + '"'); }); return h; }

/* The rows of the Summary of results: [check, capacity, unit, demand, pass, basis, report key]. Used by the Report and by the Results cards of
   the output tabs (PDSB, 2026-12-31: moved out of pdrModel unchanged). */
function pdSumRows(I, r) {
  const isHP = I.pileType === "hpile", isIAB = I.pileType === "iab";
  const rows = isIAB ? (() => { const b = r.iab; if (!b) return []; const o = [];
      o.push(["Simplified Method \u2014 gravity capacity", b.Pu, "kip", b.demand, b.cap_pass, "MassDOT \u00a73.10.11.4", "simp/c.dc"]);
      o.push(["Simplified-Method eligibility", 1, "", b.simplifiedApplies ? 0 : 1, b.simplifiedApplies, "\u00a73.10.11.1", null]);
      o.push(["Required pile length (tip elev.)", b.reqLength, "ft", b.reqLength, true, "\u00a73.10.11.2", "simp/d.req"]);
      if (b.lenChk) o.push(["Designed pile length \u2265 required", b.lenChk.des, "ft", b.lenChk.req, b.lenChk.pass, "\u00a73.10.11.2", "simp/d.len"]);
      if (b.tier2) o.push(["Tier 2 \u2014 \u03b4\u1d1b modified interaction", 1.0, "", b.tier2.interaction_gov, b.tier2.t2_pass, "\u00a73.10.11.3", "t2/int"]);
      if (b.geo) { o.push(["Geotechnical axial (tip + skin), integral pile", b.geo.phiRn_comp, "kip", b.geo.STL, b.geo.comp_pass, "AASHTO 10.7.3.8.6", "geo/dc"]);
        if (b.geo.drive && b.geo.drive.minPen) o.push(["Geotechnical minimum penetration (toe vs z_min)", b.geo.drive.minPen.toeNow, "ft", b.geo.drive.minPen.zMin, b.geo.drive.minPen.pass, "AASHTO 10.7.6", null]); }
      return o; })()
    : isHP ? (() => { const g = r.hpileGeo, hs = r.hpileStruct, o = [];
      if (g) { o.push(["Geotechnical axial (tip + skin)", g.phiRn_comp, "kip", g.STL, g.comp_pass, "AASHTO 10.7.3.8.6", "geo/dc"]);
        if (g.enableTension) o.push(["Geotechnical uplift (skin only)", g.phiRn_up, "kip", g.Tu, g.up_pass, "AASHTO 10.5.5.2.3-1", "geo/up"]); }
      if (hs) { if (hs.phiPn_axial != null) o.push(["Structural axial (compression)", hs.phiPn_axial, "kip", hs.STL, hs.axial_pass, "AASHTO 6.9.4.1", "hs/ax"]);
        if (hs.drag) o.push(["Structural axial at the neutral plane (STL + \u03b3DR\u00b7DR)", hs.drag.phiPo, "kip", hs.drag.Pu, hs.drag.pass, "AASHTO 3.11.8, 6.9.4.1", "hs/drag"]);
        o.push(["Flexure (elastic)", hs.phiMn, "kip\u00b7ft", hs.Mu, hs.flex_pass, "AASHTO 6.12", "hs/flex"]);
        if (hs.comb_ratio != null) o.push(["Combined axial + flexure (D/C)", 1.0, "", hs.comb_ratio, hs.comb_pass2, "AASHTO 6.9.2.2.1", "hs/comb"]);
        o.push(["Shear", hs.phiVn, "kip", hs.Vu, hs.shear_pass, hs.axisStrong ? "AASHTO 6.10.9" : "AASHTO 6.12.1.2.3a", "hs/shear"]);
        if (hs.enableTension) o.push(["Structural tension", hs.phiPn_tension, "kip", hs.Tu, hs.strTension_pass, "AASHTO 6.8", "hs/ten"]);
        o.push(...pdXRows(r, "pdr")); }   // PDTF
      if (r.hpileHeadFix && r.hpileHeadFix.isFixedHead) o.push(["Head fixity \u2014 cap embedment", r.hpileHeadFix.capEmbed_in, "in", r.hpileHeadFix.embedReq_in, r.hpileHeadFix.develops, "Detailing (" + fmt(r.hpileHeadFix.kFix, 1) + "\u00d7d)", "cap/fix"]);
      if (r.stability && r.stability.checked) o.push(["Combined-loading stability", r.stability.converged ? 1 : 0, "", r.stability.pass ? 0 : 1, r.stability.pass, "AASHTO 6.9.4 / p-y", null]);
      return o; })()
    : [["Geotechnical bond resistance", r.geo.phiPn_geo, "kip", r.geo.demand, r.geo.pass, "AASHTO 10.9.3.5", "geo/dc"], ["Structural axial \u2014 cased", r.axial.phiRn_cased, "kip", I.STL, r.axial.cased_pass, "AASHTO 10.9.3.10.2a", "ax/cdc"], ["Structural axial \u2014 uncased", r.axial.phiRn_ucased, "kip", r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, r.axial.ucased_pass, "AASHTO 10.9.3.10.2b", "ax/udc"], ["Casing flexure at joints", r.flex.phiMn, "kip\u00b7ft", r.flex.Mmax, r.flex.pass, "AASHTO 6.12.2.2.3", "fl/dc"], ["Combined loading (casing-only D/C)", 1.0, "", r.comb.interaction, r.comb.pass, "AASHTO 6.9.2.2.1", "cb/dc"], ...(r.cfst.enable && r.cfst.qualifies ? [["Combined loading (CFST axial)", r.cfst.Pr_cfst, "kip", r.cfst.Pu_cfst, r.cfst.cfst_axial_pass, "AASHTO 6.9.6.3.2", "cf/ax"], ["Combined loading (CFST P-M)", r.cfst.Mr_cfst, "kip\u00b7ft", r.cfst.Mmax, r.cfst.cfst_pm_pass, "AASHTO 6.9.6.3.4", "cf/pm"]] : []), ["Pile head bearing", r.bearing.phiPn, "kip", I.STL, r.bearing.pass, "AASHTO 5.6.5", "cap/brg"], ["Pile head punching shear", r.punch.phiVn, "kip", I.STL, r.punch.pass, "AASHTO 5.12.8.6.3", "pun/dc"], ...(r.tension.enable ? [["Geotechnical uplift", r.tension.phiPn_up, "kip", r.tension.Tu, r.tension.geoUp_pass, "AASHTO 10.5.5.2.5", "ten/geo"], ["Structural tension", r.tension.phiPn_tension_total, "kip", r.tension.Tu, r.tension.strUp_pass, "AASHTO 10.9.3.10.3", "ten/str"]] : []), ...(r.buckling.enable ? [["Buckling \u2014 unsupported length", r.buckling.phiPn_buck, "kip", I.STL, r.buckling.buck_pass, "AASHTO 6.9.4", "bk/dc"], ["Slenderness KL/r (unsupported length)", 120, "", r.buckling.slender_b, r.buckling.slender_ok, "AASHTO 6.9.3", r.buckling.rampGov ? null : "bk/sl"]] : []), ...(r.stability && r.stability.checked ? [["Combined-loading stability", r.stability.converged ? 1 : 0, "", r.stability.pass ? 0 : 1, r.stability.pass, "AASHTO 6.9.4 / p-y", null]] : []), ...(r.casingExt.checked ? [["Casing past active moment zone", r.casingExt.tipBelowGrade, "ft", r.casingExt.zDecay, r.casingExt.pass, "FHWA NHI-05-039", "lat/cx"]] : []), ...(r.headFix && r.headFix.isFixedHead ? [["Head fixity \u2014 cap embedment", r.headFix.capEmbed_in, "in", r.headFix.embedReq_in, r.headFix.develops, "AASHTO 10.9 / detailing (" + fmt(r.headFix.kFix, 1) + "\u00d7D)", null]] : []), ["Load test \u2014 verification bar", r.tests.Pt_verf, "kip", r.tests.Pn_geo, r.tests.verf_pass, "FHWA NHI-05-039", "lt/verf"], ["Load test \u2014 proof bar", r.tests.Pt_proof, "kip", r.tests.STL, r.tests.proof_pass, "FHWA NHI-05-039", "lt/proof"]];
  if (!isIAB && !isHP && r.geoChecks) rows.push(["Uncased flexure (below casing tip)", r.geoChecks.phiMn_uncased, "kip\u00b7ft", r.geoChecks.M_belowTip, r.geoChecks.uncasedFlex_pass, "AASHTO 10.9 / FHWA NHI-05-039", "gc/unc"], ...pdXRows(r, "pdr"));   // PDTF, PDCV
  if (!isIAB && !isHP && r.geoChecks) rows.push(...gcSummaryRows(r, true));   // PDA-M2
  if (!isIAB && r.group && r.group.enable) { const gRef = (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? "AASHTO 10.7.3.9" : "FHWA NHI-05-039";
    rows.push(["Group efficiency (\u03b7)", r.group.phiPn_geo_group, "kip", r.group.dem1, r.group.geoGroup_pass, gRef, "grp/etadc"]);
    if (r.group.block_pass !== undefined && r.group.blockComputed !== false) rows.push(["Group block", r.group.phiGroupBond, "kip", r.group.groupDemand, r.group.block_pass, gRef, "grp/blk"]);
    if (r.group.upl) rows.push(["Group uplift", r.group.upl.phiR, "kip", r.group.upl.demand, r.group.upl.pass, r.group.upl.hp ? "AASHTO 10.7.3.11" : "AASHTO 10.9.3.8, 10.7.3.11", "grp/upl"]); }   // PDA-M6a, PDHU
  return rows;
}
function pdrModel(I, r, pyRes, pcr, sel) {
  const root = pdrD11(), isMP = I.pileType === "micropile", isHP = I.pileType === "hpile", isIAB = I.pileType === "iab";
  const AA = s => "AASHTO LRFD 10th Ed. " + s;
  const secs = {};   // group -> subs
  const add = (g, sub) => { if (!sub) return; (secs[g] = secs[g] || []).push(sub); };
  const sub = (title, items) => ({ title: pdrTitle(title), items: items.filter(Boolean) });
  const note = (text, warn) => ({ type: "note", text, warn: !!warn });
  const goto = (tab, txt) => note("[[tab:" + tab + "|On screen: " + txt + "]]");
  const nc = !!r.lateralNoConv;
  const negE = pdNegCheck(I, r);   // PDNB: invalid inputs -> the Report holds only the input-error list (results withheld)
  const negSub = negE.length ? sub(pdNegHead(negE) + " \u2014 results withheld", [
    { type: "table", wide: true, head: ["Input", "Entered", "Rule"], rows: negE.map(x => ({ cells: [x.label, { t: x.rule === "blank" ? "blank" : fmt(x.v, 3) + (x.unit ? " " + x.unit : ""), n: true }, { t: x.rule === "blank" ? "a value" : x.rule === "gt" ? "> 0" : "\u2265 0", cls: "ng" }], cls: "gov" })) },
    note(PD_NEG_NOTE, true), goto("summary", "the input-error list above the results (each entry links to its field)")]) : null;
  if (negSub) negSub._neg = true;

  const rows = pdSumRows(I, r);   // PDSB: moved to its own function, unchanged

  /* ---------- inputs (the PrintReport input echo tables) ---------- */
  ["Project", "Casing & section", "Micropile geometry", "H-pile section", "H-pile geometry & driving", "IAB pile & abutment", "IAB thermal & loads", "Design loads \u00b7 active case", "Soil model", "Lateral analysis \u00b7 solver settings", "Buckling \u00b7 unsupported length", "Resistance factors \u00b7 micropile", "Resistance factors \u00b7 H-pile", "Pile group"]
    .forEach(t => { const tb = pdrInputs(root, t); if (tb) add("inputs", sub(t, [tb])); });
  if (Array.isArray(I.soilLayers) && I.soilLayers.length) add("inputs", sub("Soil profile \u00b7 layers", [{ type: "table", head: ["Top (ft)", "Model", "\u03b3 (pcf)", "\u03c6 (\u00b0)", "k (pci)", "s_u (psf)", "\u03b5_50", "n_h", "k_h"],
    rows: [...I.soilLayers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)).map(ly => [{ t: fmt(ly.topDepth, 1), n: true }, ly.type === "sand" ? "Reese sand (1974)" : ly.type === "stiffclay" ? "Welch\u2013Reese stiff clay" : ly.type === "weakrock" ? "Reese weak rock (1997)" : "Matlock soft clay (1970)",
      ly.gamma != null ? fmt(ly.gamma, 0) : "\u2014", ly.type === "sand" ? fmt(ly.phi, 0) : "\u2014", ly.type === "sand" ? fmt(ly.k, 0) : "\u2014", (ly.type === "clay" || ly.type === "stiffclay") ? fmt(ly.su, 0) : "\u2014", (ly.type === "clay" || ly.type === "stiffclay") ? fmt(ly.eps50, 3) : "\u2014", ly.nh != null ? fmt(ly.nh, 0) : "\u2014", ly.kh != null ? fmt(ly.kh, 0) : "\u2014"]) }]));
  add("basis", sub("References", [{ type: "table", head: ["Reference", "Provisions used"], rows: pileRefs(I).map(([a, b]) => [a, b]) }]));
  add("basis", sub("Scope", [note(isIAB ? "Integral abutment pile design by the MassDOT Simplified Method (Bridge Manual Part I \u00a73.10.11), with the supplementary Tier 2 and geotechnical checks the tool runs." : isHP ? "Driven steel H-pile: geotechnical axial resistance (tip + skin), structural checks (AASHTO LRFD Section 6), lateral analysis (nonlinear p-y), cap connection, group and buckling as enabled." : "Cased drilled micropile: grout-to-ground bond, cased and uncased structural resistance, casing flexure and combined loading, cap bearing and punching, load testing, lateral analysis (nonlinear p-y), buckling and group as enabled."),
    goto("summary", "Summary tab")]));

  /* ---------- IAB ---------- */
  if (isIAB && r.iab) { const b = r.iab, s = b.sect;
    add("simp", sub("01a Simplified-Method eligibility", [{ type: "table", head: ["", "Boundary condition (MassDOT \u00a73.10.11.1)", "Value"], rows: b.bc.map(c => [{ t: c.ok ? "\u2713" : "\u2717", cls: c.ok ? "ok" : "ng" }, c.label, String(c.val == null ? "" : c.val)]) },
      note(b.simplifiedApplies ? "All boundary conditions satisfied: the Simplified Method applies." : "Boundary condition(s) not met: 3D space-frame analysis required (\u00a73.10.11.5), outside this package.", !b.simplifiedApplies)]));
    add("simp", sub("01b Section and soil", [{ type: "kv", rows: [["Section", s.label + ": A_g = " + fmt(s.Ag, 1) + " in\u00b2, Z_x = " + fmt(s.Zx, 0) + " in\u00b3, Z_y = " + fmt(s.Zy, 1) + " in\u00b3, r_y = " + fmt(s.ry, 2) + " in (webs \u2225 abutment: weak-axis bending)"],
      ["Soil type " + b.si, b.soil.name + ": \u03b3 = " + b.soil.gamma + " pcf, " + (b.soil.phi != null ? "\u03c6 = " + b.soil.phi + "\u00b0" : "c = " + b.soil.c + " psf, \u03b5_50 = " + b.soil.e50) + ", k = " + b.soil.k + " pci"]] }, pdrFig(root, "Figure G-1")]));
    const it = b.interp;
    add("simp", sub("01c Gravity capacity check", [pdrItem("simp", [{ title: "Tabulated capacity", ref: "MassDOT Tables 3.10.11-2/-3", steps: [
        pdrS("c.Pu", "Maximum factored axial load from the table (" + s.label + ", " + b.soil.name + ")" + (it.exact ? ", table value" : ", linear interpolation " + it.skLo + "\u00b0\u2013" + it.skHi + "\u00b0"), "P_{u}", it.exact ? "" : "P_{u,lo} + t(P_{u,hi} \\minus P_{u,lo})", it.exact ? "" : pdrN(it.PuLo, 0) + " + " + pdrN(it.t, 2) + "(" + pdrN(it.PuHi, 0) + " \\minus " + pdrN(it.PuLo, 0) + ")", b.Pu, "kip", 1, { note: "table row " + it.row.map((v, i) => v + " @ " + (i * 10) + "\u00b0").join(", ") + " kip; skew " + fmt(b.skew, 1) + "\u00b0" })] },
      { title: "Demand and check", ref: "MassDOT \u00a73.10.11.4", steps: [
        pdrS("c.dem", "Factored gravity demand (Strength I)", "P_{u,demand}", (b.DW > 0 || b.eta !== 1) ? "\\eta(\\gamma_{DC}DC + \\gamma_{DW}DW + \\gamma_{LL}LL)" : "\\gamma_{DC}DL + \\gamma_{LL}LL", (b.DW > 0 || b.eta !== 1) ? pdrN(b.eta, 2) + "[" + pdrN(b.gDC, 2) + "(" + pdrN(b.DL, 1) + ") + " + pdrN(b.gDW, 2) + "(" + pdrN(b.DW, 1) + ") + " + pdrN(b.gLL, 2) + "(" + pdrN(b.LL, 1) + ")]" : pdrN(b.gDC, 2) + "(" + pdrN(b.DL, 0) + ") + " + pdrN(b.gLL, 2) + "(" + pdrN(b.LL, 0) + ")", b.demand, "kip", 1),
        pdrS("c.dc", "Gravity capacity: P_u,demand \u2264 P_u", "\\frac{P_{u,demand}}{P_{u}}", "", "\\frac{" + pdrN(b.demand, 1) + "}{" + pdrN(b.Pu, 1) + "}", b.dcr, "", 3, { ok: !!b.cap_pass })] }])]));
    const d = [pdrS("d.Lf", "Depth to fixity (Table 3.10.11-4)", "L_{f}", "", "", b.Lf, "ft", 0, { note: "L_f + 5 = " + fmt(b.LfPlus5, 0) + " ft; equivalent length L_e = " + fmt(b.Le, 1) + " ft (reference)" }),
      pdrS("d.geo", "Geotechnically required length", "L_{geo}", "", "", b.geoLength, "ft", 0),
      pdrS("d.req", "Required pile length (governs: " + b.tipGovern + ")", "L_{req}", "\\max(L_{geo},\\; L_{f} + 5)", "\\max(" + pdrN(b.geoLength, 0) + ",\\; " + pdrN(b.LfPlus5, 0) + ")", b.reqLength, "ft", 0, { ref: "MassDOT \u00a73.10.11.2" })];
    if (b.lenChk) d.push(pdrS("d.len", "Designed pile length below the cap \u2265 required", "\\frac{L_{req}}{L_{des}}", "", "\\frac{" + pdrN(b.lenChk.req, 1) + "}{" + pdrN(b.lenChk.des, 1) + "}", b.lenChk.des > 0 ? b.lenChk.req / b.lenChk.des : Infinity, "", 3, { ok: !!b.lenChk.pass }));
    if (b.embedChk) d.push(pdrS("d.emb", "Pile embedment into the cap (" + b.embedChk.src + ")", "\\ell_{prov}", "\\ge \\ell_{req}", pdrN(b.embedChk.prov, 1) + " \\ge " + pdrN(b.embedChk.req, 1), b.embedChk.prov, "in", 1, { ok: !!b.embedChk.pass }));
    if (b.spacingChk) d.push(pdrS("d.sp", "Pile spacing (" + b.spacingChk.src + ")", "s", "\\ge s_{min}", pdrN(b.spacingChk.s * 12, 1) + " \\ge " + pdrN(b.spacingChk.sMin_in, 1), b.spacingChk.s * 12, "in", 1, { ok: !!b.spacingChk.pass }));
    add("simp", sub("01d Pile tip elevation and fixity", [pdrItem("simp", [{ title: "Tip elevation and detailing", ref: "MassDOT \u00a73.10.11.2, Table 3.10.11-4", steps: d }])]));
    if (b.tier2) { const t = b.tier2, cs = t.colScour, cf = t.checkFlood;
      const dsp = [pdrS("dT", "Thermal head displacement" + (t.deltaSource === "compute" ? " (\u00bd\u00b7\u03b1\u00b7\u0394T\u00b7L, \u03b3_TU = 1.0)" : " (direct)"), "\\delta_{T}", "", "", t.deltaT, "in", 3),
        t.orient !== "strong" ? pdrS("dW", "Weak-axis share of the head displacement (" + (t.orient === "biaxial" ? "biaxial at skew " + fmt(t.skew, 0) + "\u00b0, webs \u2225 abutment" : "pure weak axis") + ")", "\\delta_{weak}", "", "", t.dWeak, "in", 3) : null,
        t.orient !== "weak" ? pdrS("dS", "Strong-axis share of the head displacement", "\\delta_{strong}", "", "", t.dStrong, "in", 3) : null,
        pdrS("Muy", "Weak-axis moment, displacement-controlled p-y solve (fixed head, EI_y = " + fmt(t.EIy / 1000, 0) + "k kip-in\u00b2, k_line = " + fmt(t.kline, 0) + " lb/in\u00b2" + (t.scourD > 0 ? ", scour " + fmt(t.scourD, 1) + " ft" : "") + ", L = " + fmt(t.pileLen, 1) + " ft, " + (t.pileLenSrc === "designed" ? "designed" : "required") + " length)", "M_{uy}", "", "", t.Muy, "kip-ft", 1),
        t.Mux > 0 ? pdrS("Mux", "Strong-axis moment component", "M_{ux}", "", "", t.Mux, "kip-ft", 1) : null];
      const col = cs ? [pdrS("csLf", "Scour design flood, unbraced: depth to fixity (" + (cs.sand ? "L_f = 1.8T" : "L_f = 1.4R") + ", C10.7.3.13.4)", cs.sand ? "T" : "R", cs.sand ? "(EI_{w}/n_{h})^{0.2}" : "(EI_{w}/E_{s})^{0.25}", cs.sand ? "(" + pdrN(cs.EIw_ft, 0) + "/" + pdrN(cs.nh, 1) + ")^{0.2}" : "(" + pdrN(cs.EIw_ft, 0) + "/" + pdrN(cs.Es, 1) + ")^{0.25}", cs.sand ? cs.T : cs.R, "ft", 3, { note: "L_f = " + fmt(cs.Lf, 2) + " ft" }),
          pdrS("csL", "Unbraced length", "L", "L_{u} + L_{f}", pdrN(cs.Lu, 1) + " + " + pdrN(cs.Lf, 2), cs.L, "ft", 2),
          pdrS("csKL", "Slenderness", "KL/r_{y}", "", pdrN(cs.K, 2) + "(" + pdrN(cs.L, 2) + ")(12)/" + pdrN(s.ry, 2), cs.KLr, "", 1),
          pdrS("csPe", "Elastic critical load", "P_{e}", "", "", cs.Pe, "kip", 1, { note: "P_o/P_e = " + fmt(cs.ratio, 3) }),
          pdrS("csPn", "Nominal compressive resistance (6.9.4.1.1)", "P_{n}", "", "", cs.Pn, "kip", 1),
          pdrS("Pr", "Factored axial resistance with scour", "P_{r}", "0.70\\,P_{n}", "0.70(" + pdrN(cs.Pn, 1) + ")", t.Pr, "kip", 1)]
        : [pdrS("Pr", "Factored axial resistance", "P_{r}", "\\phi_{c} F_{y} A_{g}", "0.70(" + pdrN(s.Fy, 0) + ")(" + pdrN(s.Ag, 1) + ")", t.Pr, "kip", 0)];
      col.push(pdrS("Mry", "Factored weak-axis flexural resistance" + (cs ? " (with scour: " + hpMnTxt(t.mnScourY) + ")" : ""), "M_{ry}", "", "", t.Mry, "kip-ft", 1),
        pdrS("Mrx", "Factored strong-axis flexural resistance" + (cs ? " (with scour: " + hpMnTxt(t.mnScourX) + ")" : ""), "M_{rx}", "", "", t.Mrx, "kip-ft", 1));
      const st = [pdrS("ax", "Axial term", "\\frac{P_{u}}{P_{r}}", "", "\\frac{" + pdrN(t.Pu_dem, 0) + "}{" + pdrN(t.Pr, 0) + "}", t.Pr > 0 ? t.Pu_dem / t.Pr : null, "", 3),
        pdrS("mt", "Moment term", "\\frac{8}{9}\\left[\\frac{M_{uy}}{\\theta_{i,w}M_{ry}} + \\frac{M_{ux}}{\\theta_{i,s}M_{rx}}\\right]", "", "", (8 / 9) * (t.Muy / (t.thetaWeak * t.Mry) + t.Mux / (t.thetaStrong * t.Mrx)), "", 3, { note: "\u03b8_i,w = " + fmt(t.thetaWeak, 2) + ", \u03b8_i,s = " + fmt(t.thetaStrong, 2) }),
        pdrS("int", "Modified interaction (\u03b8_i = " + fmt(t.theta_i, 2) + ")", "\\frac{P_{u}}{P_{r}} + \\frac{8}{9}\\left[\\frac{M_{uy}}{\\theta_{i,w}M_{ry}} + \\frac{M_{ux}}{\\theta_{i,s}M_{rx}}\\right]", "", "\\frac{" + pdrN(t.Pu_dem, 0) + "}{" + pdrN(t.Pr, 0) + "} + \\frac{8}{9}\\left[\\frac{" + pdrN(t.Muy, 1) + "}{" + pdrN(t.thetaWeak, 2) + "(" + pdrN(t.Mry, 1) + ")} + \\frac{" + pdrN(t.Mux, 1) + "}{" + pdrN(t.thetaStrong, 2) + "(" + pdrN(t.Mrx, 1) + ")}\\right]", t.interaction, "", 3, { ok: t.interaction != null && t.interaction <= 1.0, ref: "MassDOT \u00a73.10.11.3" })];
      if (t.nl && t.nl.ok) st.push(pdrS("nl", "Nonlinear p-y check (same \u03b4T, " + (t.nlLayeredUsed ? "project layered soil" + (t.nlLayers ? ": " + t.nlLayers.map(l => l.type + "@" + fmt(l.topDepth, 0) + "'").join(", ") : "") : "MassDOT idealized soil") + "): M_uy = " + fmt(t.Muy_nl, 1) + " kip-ft @ " + fmt(t.nl.zMmax, 1) + " ft" + (t.Mux_nl ? ", M_ux = " + fmt(t.Mux_nl, 1) + " kip-ft" : "") + ", V_max = " + fmt(Math.abs(t.nl.Vmax_kip), 1) + " kip", "D/C_{nl}", "", "", t.interaction_nl, "", 3, t.extM ? {} : { ok: !!t.t2_pass_nl }));
      st.push(pdrS("gov", "Governing interaction", "D/C", "", "", t.nlFail ? Infinity : t.interaction_gov, "", 3, { ok: !!t.t2_pass, note: pdT2Note(t) }));   // PDT2
      const fl = cf ? [pdrS("fPu", "Scour check flood (Extreme Event II, axial only): factored axial load", "P_{u}", "DC + DW + \\gamma_{LL}LL", pdrN(b.DL, 1) + " + " + pdrN(b.DW, 1) + " + " + pdrN(cf.gLL, 2) + "(" + pdrN(b.LL, 1) + ")", cf.Pu, "kip", 1),
        pdrS("fL", "Unbraced length", "L", "L_{u} + L_{f}", pdrN(cf.col.Lu, 1) + " + " + pdrN(cf.col.Lf, 2), cf.col.L, "ft", 2, { note: "KL/r_y = " + fmt(cf.col.KLr, 1) + ", P_e = " + fmt(cf.col.Pe, 1) + " kip" }),
        pdrS("fPn", "Nominal compressive resistance (\u03c6 = 1.0, 6.5.5)", "P_{n}", "", "", cf.col.Pn, "kip", 1),
        pdrS("flood", "Scour check flood: P_u \u2264 1.0\u00b7P_n (KL/r \u2264 120)", "\\frac{P_{u}}{P_{n}}", "", "\\frac{" + pdrN(cf.Pu, 1) + "}{" + pdrN(cf.Pr, 1) + "}", cf.Pr > 0 ? cf.Pu / cf.Pr : Infinity, "", 3, { ok: !!cf.pass })] : [];
      add("tier2", sub("12 Tier 2 \u2014 \u03b4T-driven modified interaction", [pdrItem("t2", [{ title: "Head displacement and moments", steps: dsp }, { title: cs ? "Resistances with the scour column" : "Resistances", ref: "AASHTO LRFD 10th Ed. Art. 6.9.4.1, 6.12", steps: col }, { title: "Modified interaction", ref: "MassDOT \u00a73.10.11.3", steps: st }, { title: "Scour check flood", ref: "MassDOT \u00a73.10.11.3", steps: fl }]), goto("tier2", "Tier 2 tab")])); }
    if (b.geo) add("geo", pdrGeoSub(b.geo, "13 Integral pile \u2014 geotechnical axial resistance", "P_{u}", note));
  }

  /* ---------- H-pile ---------- */
  if (isHP) {
    const hp = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
    add("geom", sub("G Materials, section and geometry", [{ type: "kv", rows: [["Section", "HP " + fmt(I.hpD, 2) + "\u00d7" + fmt(I.hpBf, 2) + " (" + (I.hpGrade || "\u2014") + "), d = " + fmt(I.hpD, 2) + ", b_f = " + fmt(I.hpBf, 2) + ", t_f = " + fmt(I.hpTf, 3) + ", t_w = " + fmt(I.hpTw, 3) + " in"],
      ["Steel", "F_y = " + fmt(I.hpFy, 0) + " ksi, F_u = " + fmt(I.hpFu, 0) + " ksi, E = " + fmt(I.E || 29000, 0) + " ksi; bending axis " + (I.hpAxis === "weak" ? "weak (y-y)" : "strong (x-x)")],
      ["Section properties", "A = " + fmt(hp.A, 2) + " in\u00b2, I_x / I_y = " + fmt(hp.Ix, 1) + " / " + fmt(hp.Iy, 1) + " in\u2074, S_x / S_y = " + fmt(hp.Sx, 1) + " / " + fmt(hp.Sy, 1) + " in\u00b3, r_x / r_y = " + fmt(hp.rx, 2) + " / " + fmt(hp.ry, 2) + " in"],
      ["Geometry and demand", "embedded " + fmt(Math.max(I.solverLembed || 30, 1), 1) + " ft, stickup " + fmt(I.solverFree, 1) + " ft; STL = " + fmt(I.STL, 0) + " kip, lateral " + fmt(pyHeadV(I, pyRes), 0) + " kip, M_u = " + fmt(r.hpileStruct ? r.hpileStruct.Mu : 0, 1) + " kip-ft"]] }, pdrFig(root, "Figure G-1")]));
    if (r.hpileGeo) { const sG = pdrGeoSub(r.hpileGeo, "01 Geotechnical axial resistance \u2014 tip + skin", "STL", note); sG.items.splice(-1, 0, ...[pdrRDFig(root, "Figure 1-1", hpRDSeries()), r.hpileGeo.np ? pdrRDFig(root, "Figure 1-2", null) : null].filter(Boolean)); add("geo", sG); }   // PDRD: the figures
    if (r.hpileStruct) { const hs = r.hpileStruct;
      let Pn = hs.Pn_axial, phiPn = hs.phiPn_axial, axPass = hs.axial_pass, Pr = hs.Pr, cRatio = hs.comb_ratio, cBranch = hs.comb_branch, cPass = hs.comb_pass2;
      if (hs.hasStickup && hs.buckMethod === "pcrit" && pcr && pcr.ok) {   // as PrintReport (module 10 P-crit governs the column)
        const Pe = pcr.Pcr; Pn = (r.buckling && r.buckling.weakGov) ? hs.Pn_axial : hpColPn(hs.hp, hs.Es, hs.Fy, Pe).Pn; phiPn = hs.phi_c_axial * Pn; axPass = phiPn >= hs.STL;
        Pr = hs.phi_c_comb * Pn; const PuPr = hs.STL / Pr, MuMr = hs.biax ? (hs.biax.mx || 0) + (hs.biax.my || 0) : (hs.Mr > 0 ? hs.Mu / hs.Mr : 0);
        const it = hpInteract(PuPr, MuMr, !!(hs.mnd && hs.mnd.compact)); cBranch = it.branch; cRatio = it.ratio; cPass = cRatio <= 1.0; }
      if (nc) cPass = false;
      const ax = [pdrS("Po", "Squash load" + (hs.corr ? " (corroded section, A = " + fmt(hs.Ag, 2) + " in\u00b2)" : ""), "P_{o}", "F_{y}A", "", hs.Po, "kip", 0)];
      if (Pn != null) ax.push(pdrS("Pn", "Nominal compressive resistance (" + (hs.hasStickup ? ({ davisson: "Davisson", deflmatch: "deflection-matched", pcrit: "nonlinear P-crit" }[r.buckling.bklTab] || "Davisson") : "fully braced") + ")", "P_{n}", "", "", Pn, "kip", 0));
      if (phiPn != null) ax.push(pdrS("ax", "Axial: \u03c6_c P_n \u2265 STL (\u03c6_c = " + fmt(hs.phi_c_axial, 2) + ")", "\\frac{STL}{\\phi_{c}P_{n}}", "", "\\frac{" + pdrN(hs.STL, 0) + "}{" + pdrN(phiPn, 0) + "}", phiPn > 0 ? hs.STL / phiPn : Infinity, "", 3, { ok: !!axPass, ref: AA("Art. 6.9.4.1") }));
      if (hs.drag) ax.push(pdrS("drag", "Axial at the neutral plane with drag load: \u03c6_c P_o \u2265 STL + \u03b3_DR\u00b7DR", "\\frac{STL + \\gamma_{DR}DR}{\\phi_{c}P_{o}}", "", "\\frac{" + pdrN(hs.drag.STL, 1) + " + " + pdrN(hs.drag.gDR, 2) + "(" + pdrN(hs.drag.DR, 1) + ")}{" + pdrN(hs.drag.phiPo, 0) + "}", hs.drag.phiPo > 0 ? hs.drag.Pu / hs.drag.phiPo : Infinity, "", 3, { ok: !!hs.drag.pass, ref: AA("Art. 3.11.8, 6.9.4.1"), ...(hs.drag.np ? { note: "DR of the computed neutral plane, module 01" } : {}) }));
      const fl = [pdrS("Mn", "Nominal flexural resistance (" + (hs.axisStrong ? "strong axis, App. A6" : "weak axis, 6.12.2.2.1") + ")", "M_{n}", "", "", hs.Mn, "kip-ft", 1, { note: hpMnTxt(hs.mnd) }),
        pdrS("flex", "Flexure: \u03c6_f M_n \u2265 M_u (\u03c6_f = " + fmt(hs.phi_f, 2) + ")" + (nc ? ": p-y did not converge" : ""), "\\frac{M_{u}}{\\phi_{f}M_{n}}", "", "\\frac{" + pdrN(hs.Mu, 1) + "}{" + pdrN(hs.phiMn, 1) + "}", hs.phiMn > 0 ? Math.abs(hs.Mu) / hs.phiMn : Infinity, "", 3, { ok: !!hs.flex_pass, ref: AA("Art. 6.12") })];
      if (cRatio != null) fl.push(pdrS("comb", "Combined " + (hs.biax ? "biaxial " : "") + "axial and flexure (" + hpEqLbl(cBranch) + ")" + (nc ? ": p-y did not converge" : ""), "D/C", ...pdrPM(cBranch, hs.STL, Pr, hs.biax ? null : [hs.Mu, hs.Mr], hs.biax), cRatio, "", 3, { ok: !!cPass, ref: AA("Art. 6.9.2.2.1") }));
      if (hs.biax && !nc) fl.push(pdrS("bflex", "Biaxial: flexure both axes, max M_u/\u03c6M_n", "\\max(M_{ux}/\\phi M_{nx},\\, M_{uy}/\\phi M_{ny})", "", pdrN(hs.biax.flexRx, 3) + ",\\; " + pdrN(hs.biax.flexRy, 3), Math.max(hs.biax.flexRx, hs.biax.flexRy), "", 3, { ok: !!hs.biax.flexPass }));
      const sh = [pdrS("shear", "Shear: \u03c6_v V_n \u2265 V_u (\u03c6_v = " + fmt(hs.phi_v, 2) + ")", "\\frac{V_{u}}{\\phi_{v}V_{n}}", "", "\\frac{" + pdrN(hs.Vu, 1) + "}{" + pdrN(hs.phiVn, 1) + "}", hs.phiVn > 0 ? Math.abs(hs.Vu) / hs.phiVn : Infinity, "", 3, { ok: !!hs.shear_pass, ref: hs.axisStrong ? AA("Art. 6.10.9") : AA("Art. 6.12.1.2.3a") })];
      if (hs.biax) sh.push(pdrS("bshear", "Biaxial: shear both axes", "V_{ux}/\\phi V_{nx},\\; V_{uy}/\\phi V_{ny}", "", pdrN(hs.biax.Vux, 1) + "/" + pdrN(hs.biax.phiVnx, 1) + ",\\; " + pdrN(hs.biax.Vuy, 1) + "/" + pdrN(hs.biax.phiVny, 1), Math.max(hs.biax.phiVnx > 0 ? hs.biax.Vux / hs.biax.phiVnx : 0, hs.biax.phiVny > 0 ? hs.biax.Vuy / hs.biax.phiVny : 0), "", 3, { ok: !!(hs.biax.shearX && hs.biax.shearY) }));
      if (hs.enableTension) sh.push(pdrS("ten", "Tension: \u03c6 P_n \u2265 T_u", "\\frac{T_{u}}{\\phi P_{n}}", "", "\\frac{" + pdrN(hs.Tu, 0) + "}{" + pdrN(hs.phiPn_tension, 0) + "}", hs.phiPn_tension > 0 ? hs.Tu / hs.phiPn_tension : Infinity, "", 3, { ok: !!hs.strTension_pass, ref: AA("Art. 6.8") }));
      const det = []; const D = r.hpileDetail;
      if (D) { det.push(pdrS("emb", "Detailing (10.7.1.2): projection into the cap \u2265 12 in", "\\ell_{emb}", "\\ge 12", D.embed.entered ? pdrN(D.embed.prov, 1) + " \\ge 12.0" : "\\text{not entered}", D.embed.entered ? D.embed.prov : "not entered", D.embed.entered ? "in" : "", 1, { ok: !!D.embed.pass }));
        if (D.spacing) det.push(pdrS("sp", "Detailing (10.7.1.2): spacing \u2265 max(30 in, 2.5D), D = max(d, b_f) = " + fmt(D.Dpl, 2) + " in", "s_{min}", "\\ge s_{req}", pdrN(D.spacing.sMin, 1) + " \\ge " + pdrN(D.spacing.req, 1), D.spacing.sMin, "in", 1, { ok: !!D.spacing.pass }));
        if (D.edge) det.push(pdrS("edge", "Detailing (10.7.1.2): pile centre to cap edge \u2265 9 in + D/2 (P" + D.edge.id + ")", "e_{min}", "\\ge e_{req}", pdrN(D.edge.eMin, 1) + " \\ge " + pdrN(D.edge.req, 1), D.edge.eMin, "in", 1, { ok: !!D.edge.pass })); }
      add("struct", sub("03\u201309 Structural checks", [pdrFig(root, "Figure S-1"), pdrItem("hs", [{ title: "Axial", ref: AA("Art. 6.9.4"), steps: ax }, { title: "Flexure and combined loading", ref: AA("Art. 6.12, 6.9.2.2.1"), steps: fl }, { title: "Shear and tension", steps: sh }, { title: "Detailing", ref: AA("Art. 10.7.1.2"), steps: det }]), pdrFig(root, "Figure 5-1"), pdXItems(r, nc).tf,   // PDPM, PDTF
        hs.corr ? note("Section loss " + fmt(hs.corr.loss, 4) + " in per exposed face (" + fmt(hs.corr.top, 1) + "\u2013" + fmt(hs.corr.bot, 1) + " ft below head): corroded d \u00d7 b_f = " + fmt(hs.corr.d, 3) + " \u00d7 " + fmt(hs.corr.bf, 3) + " in; A = " + fmt(hs.Ag, 2) + " in\u00b2, S = " + fmt(hs.S_sel, 1) + " in\u00b3 (all structural checks; p-y EI nominal).") : null,
        (pyRes && pyRes.ok && I.lateralSource === "py") ? note("M_u: from the lateral analysis, [[lat/Mmax]].") : null, goto("struct", "Structural tab")])); }
    if (r.hpileHeadFix && r.hpileHeadFix.isFixedHead) { const f = r.hpileHeadFix;
      add("cap", sub("06 Head fixity \u2014 cap embedment", [pdrItem("cap", [{ title: "Head fixity", steps: [pdrS("fix", "Embedment \u2113_prov \u2265 \u2113_req = " + fmt(f.kFix, 1) + "\u00d7d", "\\ell_{prov}", "\\ge \\ell_{req}", pdrN(f.capEmbed_in, 1) + " \\ge " + pdrN(f.embedReq_in, 1), f.capEmbed_in, "in", 1, { ok: !!f.pass })] }])])); }
  }

  /* ---------- micropile ---------- */
  if (isMP) {
    add("geom", sub("G Materials, geometry and loads", [{ type: "kv", rows: [["Casing / bar yield", "F_yc = " + fmt(I.fyc, 0) + " ksi, F_yb = " + fmt(I.fyb, 0) + " ksi, E = " + fmt(I.E, 0) + " ksi"],
      ["Grout / cap concrete", "f\u2032c grout = " + fmt(I.fcGrout, 0) + " psi, f\u2032c cap = " + fmt(I.fc, 0) + " psi"],
      ["Casing", "OD = " + fmt(I.OD, 3) + " in, t = " + fmt(I.tc, 3) + " in, corrosion " + fmt(I.corr, 4) + " in, OD_r = " + fmt(r.axial.OD_r, 3) + " in; bar A_b = " + fmt(I.Ab, 2) + " in\u00b2"],
      ["Loads", "STL = " + fmt(I.STL, 0) + " kip, SVL = " + fmt(I.SVL, 0) + " kip, P_lat = " + fmt(I.Plat, 1) + " kip, M_max = " + fmt(r.MmaxUsed != null ? r.MmaxUsed : I.Mmax, 1) + " kip-ft"],
      ["Bond and lengths", "\u03b2 = " + fmt(I.beta, 2) + " ksf, cased length " + fmt(r.geo.L_cased, 0) + " ft, plunge " + fmt(r.geo.L_plunge, 0) + " ft, bond length " + fmt(r.geo.L_bond, 0) + " ft, \u03c6_geo = " + fmt((r.phiUsed || I).phiGeo, 2)]] }, pdrFig(root, "Figure G-1")]));
    const gc = r.geoChecks;
    if (gc) { const st = [
        pdrS("Z", "Bar plastic modulus", "Z_{bar}", "\\frac{d_{b}^{3}}{6}", "\\frac{" + pdrN(gc.db_un, 3) + "^{3}}{6}", gc.Z_bar, "in^{3}", 3),
        pdrS("phiMn", "Nominal capacity below the casing tip (bar only)", "\\phi M_{n}", "0.90\\,f_{yb}\\,Z_{bar}/12", "0.90(" + pdrN(I.fyb || 75, 0) + ")(" + pdrN(gc.Z_bar, 3) + ")/12", gc.phiMn_uncased, "kip-ft", 2),
        pdrS("Mu", "Demand below the casing tip", "M_{u,unc}", "\\max_{z \\ge z_{tip}}|M|", "", gc.M_belowTip, "kip-ft", 1, { note: belowTipSrcText(gc) }),
        pdrS("unc", "Uncased flexure: \u03c6M_n,uncased \u2265 M_u,unc" + (nc ? ": p-y did not converge" : ""), "\\frac{M_{u,unc}}{\\phi M_{n}}", "", "\\frac{" + pdrN(gc.M_belowTip, 1) + "}{" + pdrN(gc.phiMn_uncased, 2) + "}", gc.phiMn_uncased > 0 ? Math.abs(gc.M_belowTip) / gc.phiMn_uncased : Infinity, "", 3, { ok: !!gc.uncasedFlex_pass }),
        pdrS("Lb", "Effective bond length \u2265 required bond length", "L_{b,eff}", "\\ge L_{b,req}", pdrN(gc.Lb_eff, 1) + " \\ge " + pdrN(gc.Lb_req, 1), gc.Lb_eff, "ft", 1, { ok: !!gc.Lb_geoReq_ok }),
        pdrS("Lbmin", "Effective bond length \u2265 FHWA practical minimum", "L_{b,eff}", "\\ge L_{b,min}", pdrN(gc.Lb_eff, 1) + " \\ge " + pdrN(gc.Lb_min_ft, 0), gc.Lb_eff, "ft", 1, { ok: !!gc.Lb_min_ok }),
        pdrS("dh", "Bond-zone diameter vs the typical range (advisory, not in the status)", "d_{h}", "", pdrN(gc.Db_min_in, 0) + " \\le " + pdrN(gc.dh, 2) + " \\le " + pdrN(gc.Db_max_in, 0), gc.dh, "in", 2, { note: gc.dia_ok ? "within the typical range" : "outside the typical range (advisory)" }),
        pdrS("pl", "Casing plunge length: detailing rule (tool, not AASHTO), max(40 d_b, 3 ft)", "L_{plunge}", "\\ge L_{plunge,min}", pdrN(gc.L_plunge, 1) + " \\ge " + pdrN(Math.min(gc.plungeMin_dev, gc.L_bond), 1), gc.L_plunge, "ft", 1, { ok: !!gc.plungeDev_ok }),
        pdrS("cov", "Grout cover around the bar", "\\frac{d_{h} \\minus d_{b}}{2}", "\\ge 0.5", pdrN(gc.grout_cover_in, 2) + " \\ge 0.5", gc.grout_cover_in, "in", 2, { ok: !!gc.cover_ok })];
      const pmSt = [];   // PDA-M1: uncased combined axial + flexure (linear, interim)
      if (gc.uncPM_c != null) pmSt.push(pdrS("pmc", "Uncased compression + flexure (linear interim; grout compression neglected in M_n)" + (nc ? ": p-y did not converge" : ""), "D/C", "\\frac{P_{u,unc}}{\\phi_{CU}R_{n}} + \\frac{M_{u,unc}}{\\phi M_{n}}", "\\frac{" + pdrN(r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, 1) + "}{" + pdrN(r.axial.phiRn_ucased, 1) + "} + \\frac{" + pdrN(gc.M_belowTip, 2) + "}{" + pdrN(gc.phiMn_uncased, 2) + "}", gc.uncPM_c, "", 3, { ok: gc.uncPM_c <= 1.0 && !nc, ref: AA("Art. 10.9.3.10.1, 5.6.2") }));
      if (gc.uncPM_t != null) pmSt.push(pdrS("pmt", "Uncased tension + flexure (linear interim; bar alone in tension)" + (nc ? ": p-y did not converge" : ""), "D/C", "\\frac{T_{u} \\minus P_{t}}{\\phi_{t}f_{yb}A_{b}} + \\frac{M_{u,unc}}{\\phi M_{n}}", "\\frac{" + pdrN(r.tension.Tu_unc, 1) + "}{" + pdrN(r.tension.phiPn_tension, 1) + "} + \\frac{" + pdrN(gc.M_belowTip, 2) + "}{" + pdrN(gc.phiMn_uncased, 2) + "}", gc.uncPM_t, "", 3, { ok: gc.uncPM_t <= 1.0 && !nc, ref: AA("Art. 10.9.3.10.1, 5.6.6.2") }));
      st.splice(4, 0, ...pmSt);
      if (gc.cgBond) { const c = gc.cgBond;   // PDA-M3 (10.9.3.10.5)
        st.push(pdrS("cgs", "Casing share of the load at the top of the plunge (axial stiffness, E_g = 2500 f'c^0.33 = " + fmt(c.Eg, 0) + " ksi)", "P_{cas}", "STL\\frac{EA_{c}}{EA_{c} + EA_{b} + E_{g}A_{g}}", pdrN(I.STL, 0) + "(" + pdrN(c.share, 3) + ")", c.Pcas, "kip", 1, { note: c.shareT > 0 && c.Pcas > I.STL * c.share ? "tension governs: T_u \u00d7 " + fmt(c.shareT, 3) : "" }));
        st.push(pdrS("cgb", "Casing-to-grout bond over the plunge (inner surface, \u03c4 = 0.15 ksi, C10.9.3.10.5; \u03c6 = \u03c6_CC)", "\\phi R_{n}", "\\phi\\,\\tau\\,\\pi\\,ID\\,L_{p}", pdrN(c.phiCB, 2) + "(0.15)\\pi(" + pdrN(gc.casID, 3) + ")(" + pdrN(gc.L_plunge * 12, 0) + ")", c.phiRn, "kip", 1, { ok: !!c.ok, ref: AA("Art. 10.9.3.10.5") })); }
      if (gc.barDev && gc.barDev.ldReq > 0) { const d = gc.barDev;
        if (d.ldC != null) st.push(pdrS("ldc", "Bar development in compression (F = " + fmt(d.Fc, 1) + " kip, \u03bb_er = " + fmt(d.lerC, 3) + ")", "\\ell_{d,c}", "\\max(0.63d_{b}f_{y}/\\sqrt{f'_{c}},\\;0.3d_{b}f_{y})\\lambda_{er} \\ge 8", "\\max(" + pdrN(0.63 * gc.db_un * d.fy / Math.sqrt(Math.max(I.fcGrout / 1000, 0.5)), 1) + ",\\;" + pdrN(0.3 * gc.db_un * d.fy, 1) + ")(" + pdrN(d.lerC, 3) + ")", d.ldC, "in", 1, { ref: AA("Eqs. 5.10.8.2.2a-1 to -3") }));
        if (d.ldT != null) st.push(pdrS("ldt", "Bar development in tension (F = T_u \u2212 P_t = " + fmt(d.Ft, 1) + " kip, \u03bb_er = " + fmt(d.lerT, 3) + ")", "\\ell_{d,t}", "0.17d_{b}\\left(\\frac{\\lambda_{er}f_{y}}{1.97f'^{0.25}_{c}}\\right)^{2} \\ge 12", "0.17(" + pdrN(gc.db_un, 3) + ")\\left(\\frac{" + pdrN(d.lerT, 3) + "(" + pdrN(d.fy, 0) + ")}{1.97(" + pdrN(Math.max(I.fcGrout / 1000, 0.5), 2) + ")^{0.25}}\\right)^{2}", d.ldT, "in", 1, { ref: AA("Eqs. 5.10.8.2.1a-1, -2") }));
        st.push(pdrS("bdev", "Bar developed within the plunge" + (d.fyHigh ? " (f_yb > 100 ksi: outside the Sec. 5 bar range, confirm with the bar supplier)" : ""), "L_{p}", "\\ge \\ell_{d}", pdrN(d.Lp_in, 0) + " \\ge " + pdrN(d.ldReq, 1), d.Lp_in, "in", 0, { ok: !!d.ok, ref: AA("Art. 10.9.3.10.5") })); }
      if (gc.casingPastActive !== null) st.push(pdrS("tip", "Casing tip below the moment-decay depth", "z_{tip}", "\\ge z_{M \\to 0}", pdrN(gc.tipBelowGrade, 1) + " \\ge " + pdrN(gc.zDecay, 1), gc.tipBelowGrade, "ft", 1, { ok: !!gc.casingPastActive }));
      st.push(pdrS("geo", "Geometry consistency (plunge \u2264 bond, cased \u2265 plunge)", "", "", "", gc.geomValid ? "consistent" : "inconsistent", "", 2, { ok: !!gc.geomValid }));
      add("geom", sub("G Code-limit checks", [pdrItem("gc", [{ title: "Uncased flexure", ref: "AASHTO 10.9 / FHWA NHI-05-039", steps: st.slice(0, 4 + pmSt.length) }, { title: "Bond, plunge, cover and casing length", ref: "FHWA NHI-05-039", steps: st.slice(4 + pmSt.length) }]),
        ...(gc.uncPM_c != null || gc.uncPM_t != null ? [note("Uncased combined axial + flexure: P_u,unc is the axial load at the casing tip (STL \u2212 P_t) and M_u,unc the largest moment anywhere below the tip, taken together (conservative); linear interaction with the bar-only \u03c6M_n; a strain-compatibility P\u2013M of the grout + bar section (AASHTO LRFD 10th Ed. Art. 5.6.2) is not used.")] : []),   // ASM (2026-11-10)
        ...(gc.cgBond ? [note("Plunge, AASHTO LRFD 10th Ed. Art. 10.9.3.10.5 (micropiles with L_p > 0): the casing's share of the load by axial stiffness, or in tension A_ct/(A_ct + A_b) \u00d7 T_u when a threaded-joint efficiency above zero is entered (the larger governs); \u03c4 = 0.15 ksi on the inner casing surface; \u03c6 = \u03c6_CC, as Table 10.5.5.2.5-2 gives no factor for this bond. Bar development (Sec. 5): the uncased-length force with the grout neglected, at most f_yb A_b; \u03bb_er = force/(f_yb A_b); \u03bb_rc = \u03bb_rl = \u03bb_cf = \u03bb = 1.0.")] : []),   // ASM
        goto("geom", "Geometry & limits tab")])); }
    const g = r.geo;
    add("geo", sub("01 Geotechnical bond resistance", [pdrItem("geo", [{ title: "Bond resistance", ref: AA("Art. 10.9.3.5"), steps: [
      pdrS("beta", "Bond stress (Table C10.9.3.5.2-1)", "\\beta", "", "", g.beta_ksf, "ksf", 2, { note: "= " + fmt(g.beta_ksf * 1000 / 144, 1) + " psi" }),
      pdrS("qb", "Nominal bond per unit length", "q_{b}", "d_{h}\\,\\pi\\,\\beta", pdrN(g.dh, 3) + "\\,\\pi\\,(" + pdrN(g.beta_ksi, 4) + ")", g.perFt_bond, "kip/ft", 2),
      ...(r.mg && r.mg.f < 1 ? [pdrS("phiMg", "Resistance factor, marginal ground: 20 % below the table value", "\\phi_{geo}", "0.80\\,\\phi", "0.80(" + pdrN(r.mg.geo0, 2) + ")", r.mg.geo, "", 2, { ref: AA("Art. 10.5.5.2.5, Table 10.5.5.2.5-1") })] : []),   // PDMG
      pdrS("Lreq", "Required bond length (pile self-weight not included: STL only)", "L_{b,req}", "\\frac{STL}{\\phi_{geo}\\,q_{b}}", "\\frac{" + pdrN(I.STL, 1) + "}{" + pdrN(g.phi_geo, 2) + "(" + pdrN(g.perFt_bond, 2) + ")}", g.Lb_req, "ft", 1, { ref: AA("Eq. 10.9.3.5.2-1") }),   // PDLB (2026-11-10)
      pdrS("Leff", "Effective bond length" + (g.Lb_scour > 0 ? " (bond above the design scour line removed, 10.7.3.6)" : " (plunge included, 10.9.3.10.4)"), "L_{b,eff}", g.Lb_scour > 0 ? "L_{bond} \\minus L_{scour}" : "L_{bond}", g.Lb_scour > 0 ? pdrN(g.Lb_total, 1) + " \\minus " + pdrN(g.Lb_scour, 1) : "", g.Lb_eff, "ft", 1),
      pdrS("Pn", "Nominal resistance", "P_{n}", "d_{h}\\,\\pi\\,\\beta\\,L_{b,eff}", "", g.Pn_geo, "kip", 1),
      pdrS("Wp", "Factored pile self-weight added to the geotechnical demand (not to L_b,req; \u03b3_DC = 1.25; grout-filled hole + steel)", "\\gamma_{DC}W_{pile}", "", pdrN(g.gDCself, 2) + "(" + pdrN(g.Wself, 2) + ")", g.gDCself * g.Wself, "kip", 2, { ref: AA("Table 3.4.1-2") }),   // PDA-L6; PDLB: after Pn (not used by L_b,req)
      pdrS("dc", "Geotechnical: \u03c6_geo P_n \u2265 STL + \u03b3_DC W_pile", "\\frac{STL + \\gamma_{DC}W_{pile}}{\\phi_{geo}P_{n}}", "", "\\frac{" + pdrN(g.demand, 0) + "}{" + pdrN(g.phiPn_geo, 1) + "}", g.phiPn_geo > 0 ? g.demand / g.phiPn_geo : Infinity, "", 3, { ok: !!g.pass })] }]), ...(r.mg ? [note(mgNote(r.mg))] : []), note("Pile self-weight: STL is taken as the factored axial load at the pile head without the pile weight; \u03b3_DC W_pile (\u03b3_DC = 1.25, the maximum of AASHTO LRFD 10th Ed. Table 3.4.1-2) is added to the demand of the geotechnical check (\u03c6_geo P_n \u2265 STL + \u03b3_DC W_pile). The pile self-weight is not included in the required bond length; L_b,req is based on STL only (engineer\u2019s decision, 2026-11-10). Uplift does not credit the pile weight (conservative); the group checks (\u03b7, block) use STL."), goto("geo", "Geotechnical tab")]));   // ASM
    const lat = [pdrS("M", "Maximum moment (" + (I.lateralSource === "py" ? "built-in nonlinear p-y" : I.lateralSource === "input" ? "external LPILE" : "linear estimate") + ")", "M_{max}", "", "", r.MmaxUsed != null ? r.MmaxUsed : I.Mmax, "kip-ft", 1)];
    if (r.casingExt.checked) { lat.push(pdrS("tip", "Casing tip below grade", "L_{cased} \\minus e_{stickup}", "", pdrN(I.Lcased, 1) + " \\minus " + pdrN(I.solverFree, 1), r.casingExt.tipBelowGrade, "ft", 1),
      pdrS("z", "Moment-decay depth (|M| \u2264 5% M_max)", "z_{M \\to 0}", "", "", r.casingExt.zDecay || 0, "ft", 1, { note: r.casingExt.Mtip != null ? "moment at the casing tip \u2248 " + fmt(r.casingExt.Mtip, 1) + " kip-ft (" + fmt((r.casingExt.MtipFrac || 0) * 100, 0) + "% M_max)" : "" }),
      pdrS("cx", "Casing past the active moment zone" + (nc ? ": p-y did not converge" : ""), "L_{tip}", "\\ge z_{M \\to 0}", pdrN(r.casingExt.tipBelowGrade, 1) + " \\ge " + pdrN(r.casingExt.zDecay || 0, 1), r.casingExt.tipBelowGrade, "ft", 1, { ok: !!r.casingExt.pass, ref: "FHWA NHI-05-039" })); }
    add("lat", sub("02 Lateral analysis", [pdrItem("lat", [{ title: "Lateral demand", steps: lat }]), I.lateralSource === "input" && scourNote(I) ? note(scourNote(I)) : null].filter(Boolean)));
    const A = r.axial, pU = r.phiUsed || I;
    add("struct", sub("03 Structural axial resistance", [pdrFig(root, "Figure S-1"), pdrItem("ax", [{ title: "Cased section", ref: AA("Art. 10.9.3.10.2a"), steps: [
        pdrS("Acas", "Corroded casing area", "A_{cas}", "\\frac{\\pi}{4}(OD_{r}^{2} \\minus ID^{2})", "\\frac{\\pi}{4}(" + pdrN(A.OD_r, 3) + "^{2} \\minus " + pdrN(A.ID, 3) + "^{2})", A.Acas, "in^{2}", 2),
        pdrS("Agc", "Cased grout area", "A_{g}", "\\frac{\\pi}{4}ID^{2} \\minus A_{b}", "\\frac{\\pi}{4}(" + pdrN(A.ID, 3) + ")^{2} \\minus " + pdrN(A.Ab, 2), A.Ag_cas, "in^{2}", 1),
        pdrS("fy", "Yield strength", "f_{y}", "\\min(f_{yc},\\, f_{yb},\\, 0.003E)", "\\min(" + pdrN(I.fyc, 0) + ",\\, " + pdrN(I.fyb, 0) + ",\\, " + pdrN(A.fy003, 0) + ")", A.fy, "ksi", 0, { ref: AA("Eq. 10.9.3.10.2a-2") }),
        pdrS("Rnc", "Cased nominal resistance", "R_{n}", "0.85[0.85 f^{\\prime}_{c} A_{g} + f_{y}(A_{b} + A_{cas})]", "0.85[0.85(" + pdrN(A.fcGrout, 2) + ")(" + pdrN(A.Ag_cas, 1) + ") + " + pdrN(A.fy, 0) + "(" + pdrN(A.Ab, 2) + " + " + pdrN(A.Acas, 2) + ")]", A.Rn_cased, "kip", 1, { ref: AA("Eq. 10.9.3.10.2a-2") }),
        pdrS("phiRnc", "Factored cased resistance", "\\phi_{cc}R_{n}", "", pdrN(pU.phiCC, 2) + "(" + pdrN(A.Rn_cased, 1) + ")", A.phiRn_cased, "kip", 1),
        pdrS("cdc", "Cased: \u03c6_cc R_n \u2265 STL", "\\frac{STL}{\\phi_{cc}R_{n}}", "", "\\frac{" + pdrN(I.STL, 0) + "}{" + pdrN(A.phiRn_cased, 1) + "}", A.phiRn_cased > 0 ? I.STL / A.phiRn_cased : Infinity, "", 3, { ok: !!A.cased_pass })] },
      { title: "Uncased section", ref: AA("Art. 10.9.3.10.2b"), steps: [
        pdrS("Agu", "Uncased grout area", "A_{g}", "\\frac{\\pi}{4}d_{h}^{2} \\minus A_{b}", "\\frac{\\pi}{4}(" + pdrN(g.dh, 3) + ")^{2} \\minus " + pdrN(A.Ab, 2), A.Ag_ucas, "in^{2}", 1),
        pdrS("Rnu", "Uncased nominal resistance (f_y = min(f_yb, 0.003E) = " + fmt(A.fyU, 0) + " ksi)", "R_{n}", "0.85[0.85 f^{\\prime}_{c} A_{g} + f_{y} A_{b}]", "0.85[0.85(" + pdrN(A.fcGrout, 2) + ")(" + pdrN(A.Ag_ucas, 1) + ") + " + pdrN(A.fyU, 0) + "(" + pdrN(A.Ab, 2) + ")]", A.Rn_ucased, "kip", 1, { ref: AA("Eq. 10.9.3.10.2b-2") }),
        pdrS("Puu", "Demand on the uncased section (load transferred by the plunge removed)", "P_{u}", "STL \\minus P_{t}", pdrN(I.STL, 0) + " \\minus " + pdrN(A.Pt_c, 1), A.Pu_unc, "kip", 1),
        pdrS("udc", "Uncased: \u03c6_cu R_n \u2265 P_u", "\\frac{P_{u}}{\\phi_{cu}R_{n}}", "", "\\frac{" + pdrN(A.Pu_unc, 1) + "}{" + pdrN(A.phiRn_ucased, 1) + "}", A.phiRn_ucased > 0 ? A.Pu_unc / A.phiRn_ucased : Infinity, "", 3, { ok: !!A.ucased_pass, note: "\u03c6_cu = " + fmt(pU.phiCU, 2) })] }]),
      note("The outer 0.85 factor is that of AASHTO Eqs. 10.9.3.10.2a-2 / 10.9.3.10.2b-2; f_y = min(f_yb, f_yc, 0.003E) for the cased length and min(f_yb, 0.003E) for the uncased length, as on the Structural tab."), goto("struct", "Structural tab")]));
    const F = r.flex;
    add("struct", sub("04 Casing flexural resistance", [pdrItem("fl", [{ title: "Casing flexure at the joints", ref: AA("Art. 6.12.2.2.3"), steps: [
      pdrS("S", "Elastic section modulus at the joint", "S", "\\frac{\\pi(OD_{r}^{4} \\minus ID_{j}^{4})}{32\\,OD_{r}}", "", F.Sj, "in^{3}", 2, { note: "Z = (OD_r\u00b3 \u2212 ID_j\u00b3)/6 = " + fmt(F.Zj, 2) + " in\u00b3" }),
      pdrS("Dt", "Slenderness (governing mode: " + (F.flexMode || "\u2014") + ")", "D/t", "OD_{r}/(t_{r}/2)", pdrN(F.OD_r, 3) + "/(" + pdrN(F.tc_r, 3) + "/2)", F.Dt_ref, "", 1),
      pdrS("MnY", "Yielding moment", "M_{n,Y}", "f_{yc}Z/12", pdrN(F.fyc, 0) + "(" + pdrN(F.Zj, 2) + ")/12", F.Mn_j1, "kip-ft", 1),
      F.flexMode === "Local Buckling (slender)" ? pdrS("Mn3", "Slender local-buckling moment (F_cr = 0.33E/(D/t) = " + fmt(F.Fcr_j3, 1) + " ksi)", "M_{n}", "F_{cr}S/12", "", F.Mn_j3, "kip-ft", 1) : null,
      pdrS("Mn", "Nominal flexural resistance" + (F.flexNotPermitted ? " (" + F.flexMsg + ")" : ""), "M_{n}", "", "", F.Mn_j, "kip-ft", 1),
      pdrS("dc", "Casing flexure: \u03c6_f M_n \u2265 M_max" + (nc ? ": p-y did not converge" : ""), "\\frac{M_{max}}{\\phi_{f}M_{n}}", "", "\\frac{" + pdrN(F.Mmax, 1) + "}{" + pdrN(F.phiMn, 1) + "}", F.phiMn > 0 ? Math.abs(F.Mmax) / F.phiMn : Infinity, "", 3, { ok: !!F.pass })] }]), pdXItems(r, nc).cv, note("M_max: [[lat/M]].")]));
    const C = r.comb;
    add("struct", sub("05 Combined axial and flexure \u2014 casing only", [pdrItem("cb", [{ title: "Column resistance", ref: AA("Art. 6.9.4.1"), steps: [
        pdrS("I", "Moment of inertia (casing)", "I", "\\frac{\\pi}{64}(OD_{r}^{4} \\minus ID^{4})", "\\frac{\\pi}{64}(" + pdrN(C.OD_r, 3) + "^{4} \\minus " + pdrN(C.ID, 3) + "^{4})", C.Icas, "in^{4}", 1),
        pdrS("A", "Cross-sectional area (casing)", "A", "\\frac{\\pi}{4}(OD_{r}^{2} \\minus ID^{2})", "", C.Acas, "in^{2}", 2),
        pdrS("rg", "Radius of gyration", "r", "\\sqrt{I/A}", "\\sqrt{" + pdrN(C.Icas, 1) + "/" + pdrN(C.Acas, 2) + "}", C.rg, "in", 3),
        pdrS("sl", "Slenderness ratio (" + (C.slender_ok ? "below the 120 limit" : "exceeds 120 \u2014 revise") + ")", "KL_{c}/r", "", "(" + pdrN(C.K, 1) + ")(" + pdrN(C.Lc, 1) + "\\times 12)/" + pdrN(C.rg, 3), C.slender, "", 1),
        pdrS("Pe", "Elastic critical (Euler) load", "P_{e}", "\\frac{\\pi^{2}E}{(KL_{c}/r)^{2}}A", "\\frac{\\pi^{2}(" + pdrN(I.E, 0) + ")}{" + pdrN(C.slender, 1) + "^{2}}(" + pdrN(C.Acas, 2) + ")", C.Pe, "kip", 0, { ref: AA("Eq. 6.9.4.1.2-1") }),
        pdrS("Po", "Squash load", "P_{o}", "f_{yc}A", pdrN(I.fyc, 0) + "(" + pdrN(C.Acas, 2) + ")", C.Po, "kip", 1),
        pdrS("Pn", "Nominal compressive resistance", "P_{n}", C.ratio <= 2.25 ? "0.658^{(P_{o}/P_{e})}P_{o}" : "0.877P_{e}", "", C.Pn_col, "kip", 1, { ref: AA("Eq. 6.9.4.1.1-1/-2") }),
        pdrS("Pr", "Factored axial resistance" + (C.phi_c < 0.90 ? " (\u03c6_c conservative; AASHTO 6.5.4.2: 0.90 composite / 0.95 steel)" : ""), "P_{r,L_{c}}", "\\phi_{c}P_{n}", pdrN(C.phi_c, 2) + "(" + pdrN(C.Pn_col, 1) + ")", C.Pr_Lc != null ? C.Pr_Lc : C.Pr_col, "kip", 1),
        ...(C.prM10 != null ? [   // PDA-H1: the column over the unsupported length (Module 10)
          pdrS("Pr10", "Column over the unsupported length (Module 10, " + C.m10.src + "): L = L_u + L_f = " + fmt(C.Lu, 1) + " + " + fmt(C.m10.Lf, 1) + " ft, KL/r = " + fmt(C.m10.slender, 1), "P_{r,10}", "\\phi_{c}P_{n}", pdrN(C.m10.phi_c, 2) + "(" + pdrN(C.m10.Pn, 1) + ")", C.prM10, "kip", 1, { ref: AA("Art. 10.9.3.10.2, 10.7.3.13.4") }),
          pdrS("PrGov", "Governing factored axial resistance", "P_{r}", "\\min(P_{r,L_{c}}, P_{r,10})", "\\min(" + pdrN(C.Pr_Lc, 1) + ", " + pdrN(C.prM10, 1) + ")", C.Pr_col, "kip", 1)] : [])] },
      { title: "Interaction", ref: AA("Art. 6.9.2.2.1"), steps: [
        pdrS("Mr", "Factored flexural resistance (M_n from module 04)", "M_{r}", "\\phi_{f}M_{n}", pdrN(pU.phiF, 2) + "(" + pdrN(C.Mn_comb, 1) + ")", C.Mr_comb, "kip-ft", 1),
        pdrS("PuPr", "Axial ratio (" + (C.isCompact ? (C.PuPr >= 0.2 ? "compact, \u2265 0.2: Eq. 6.9.2.2.1-2" : "compact, < 0.2: Eq. 6.9.2.2.1-1") : "casing not compact for flexure: additive Eq. 6.9.2.2.1-3") + ")", "P_{u}/P_{r}", "", pdrN(C.Pu, 0) + "/" + pdrN(C.Pr_col, 1), C.PuPr, "", 3),
        pdrS("dc", "Interaction (Eq. " + C.eqUsed + ")" + (nc ? ": p-y did not converge" : ""), "D/C", C.eqUsed === "6.9.2.2.1-3" ? "\\frac{P_{u}}{P_{r}} + \\frac{M_{u}}{M_{r}}" : C.eqUsed === "6.9.2.2.1-2" ? "\\frac{P_{u}}{P_{r}} + \\frac{8}{9}\\frac{M_{u}}{M_{r}}" : "\\frac{P_{u}}{2P_{r}} + \\frac{M_{u}}{M_{r}}", pdrPM(C.eqUsed, C.Pu, C.Pr_col, [C.MuMr * C.Mr_comb, C.Mr_comb])[1], C.interaction, "", 3, { ok: !!C.pass })] }]), pdrFig(root, "Figure 5-1"), pdXItems(r, nc).tf, note("M_n: [[fl/Mn]]."),
      note("Column length: P_r,L_c is the casing column over L_c, the tool's length for a casing supported by soil (not an input). " + (C.prM10 != null ? "With an unsupported length (stickup, design scour or the added length) the column over L_u + L_f (Module 10) is also computed, and the smaller P_r governs (AASHTO LRFD 10th Ed. Art. 10.9.3.10.2, 10.7.3.13.4)." : "With no unsupported length, P_r = P_r,L_c."))]));   // ASM
    const CF = r.cfst;
    if (CF.enable) add("struct", sub("05b Combined loading \u2014 CFST composite", [pdrItem("cf", [{ title: "Applicability (Art. 6.9.6.2)", steps: [
        pdrS("Dt", "D/t \u2264 0.15E/F_y = " + fmt(CF.Dt_lim, 1), "D/t", "", "", CF.Dt_act, "", 1, { ok: !!CF.Dt_ok }),
        pdrS("fc", "f\u2032c \u2265 max(3, 0.075F_y) = " + fmt(CF.fc_min, 1) + " ksi", "f^{\\prime}_{c}", "", "", CF.fcGrout, "ksi", 1, { ok: !!CF.fc_ok })] },
      CF.qualifies ? { title: "Composite resistance", ref: AA("Art. 6.9.6.3"), steps: [
        pdrS("Po", "Composite plastic axial", "P_{o}", "0.95f^{\\prime}_{c}A_{c} + F_{yst}A_{st} + F_{yb}A_{sb}", "", CF.Po_cfst, "kip", 0, { ref: AA("Eq. 6.9.6.3.2-4") }),
        pdrS("EI", "Effective stiffness", "EI_{eff}", "", "", CF.EIeff, "kip-in^{2}", 0, { ref: AA("Eq. 6.9.6.3.2-6") }),
        pdrS("L", "Column length. " + pdcfNote(CF), "L", "L_{f} + L_{s}", pdrN(CF.Lf_cfst, 2) + " + (" + pdrN(CF.Ls_cfst, 2) + ")", CF.L_cfst, "ft", 2, { ref: AA("Art. 10.9.3.10.2, 10.7.3.13.4") }),
        pdrS("Pe", "Euler load (K = " + fmt(CF.K_cfst, 2) + ")", "P_{e}", "\\frac{\\pi^{2}EI_{eff}}{(KL)^{2}}", "\\frac{\\pi^{2}(" + pdrN(CF.EIeff, 0) + ")}{(" + pdrN(CF.K_cfst, 2) + "\\times " + pdrN(CF.L_cfst, 2) + "\\times 12)^{2}}", CF.Pe_cfst, "kip", 0, { ref: AA("Eq. 6.9.6.3.2-5") }),
        pdrS("Pn", "Nominal compressive resistance", "P_{n}", "", "", CF.Pn_cfst, "kip", 0),
        pdrS("ax", "CFST axial: \u03c6_c P_n \u2265 P_u", "\\frac{P_{u}}{\\phi_{c}P_{n}}", "", "\\frac{" + pdrN(CF.Pu_cfst, 0) + "}{" + pdrN(CF.Pr_cfst, 0) + "}", CF.Pr_cfst > 0 ? CF.Pu_cfst / CF.Pr_cfst : Infinity, "", 3, { ok: !!CF.cfst_axial_pass }),
        pdrS("pm", "CFST P-M: M_r = \u03c6_c M_SB(P_u/\u03c6_c) \u2265 M_u" + (nc ? ": p-y did not converge" : ""), "\\frac{M_{u}}{M_{r}}", "", "\\frac{" + pdrN(CF.Mmax, 1) + "}{" + pdrN(CF.Mr_cfst, 1) + "}", CF.Mr_cfst > 0 ? Math.abs(CF.Mmax) / CF.Mr_cfst : Infinity, "", 3, { ok: !!CF.cfst_pm_pass, ref: AA("Art. 6.9.6.3.4") })] } : null]),
      note(CF.qualifies ? "The section satisfies the limits of Art. 6.9.6.2; the composite method is applied." : "The section does not satisfy the limits of Art. 6.9.6.2: composite results for reference only; the casing-only method (05) governs.", !CF.qualifies)]));
    const B = r.bearing, P = r.punch;
    add("cap", sub("06 Pile head bearing on concrete", [pdrItem("cap", [{ title: "Bearing", ref: AA("Art. 5.6.5"), steps: [
      pdrS("A1", "Loaded bearing area", "A_{1}", "\\frac{\\pi}{4}OD^{2}", "\\frac{\\pi}{4}(" + pdrN(I.OD, 3) + ")^{2}", B.A1, "in^{2}", 1),
      pdrS("A2", "Supporting spread area", "A_{2}", "", "", B.A2, "in^{2}", 1),
      pdrS("m", "Confinement modifier", "m", "\\min(\\sqrt{A_{2}/A_{1}},\\, 2)", "\\min(\\sqrt{" + pdrN(B.A2, 1) + "/" + pdrN(B.A1, 1) + "},\\, 2)", B.m, "", 2, { ref: AA("Eq. 5.6.5-3") }),
      pdrS("Pn", "Nominal bearing resistance", "P_{n}", "0.85f^{\\prime}_{c}A_{1}m", "0.85(" + pdrN(I.fc / 1000, 2) + ")(" + pdrN(B.A1, 1) + ")(" + pdrN(B.m, 2) + ")", B.Pn_brg, "kip", 1, { ref: AA("Eq. 5.6.5-2") }),
      pdrS("brg", "Bearing: \u03c6_b P_n \u2265 STL", "\\frac{STL}{\\phi_{b}P_{n}}", "", "\\frac{" + pdrN(I.STL, 0) + "}{" + pdrN(B.phiPn, 1) + "}", B.phiPn > 0 ? I.STL / B.phiPn : Infinity, "", 3, { ok: !!B.pass })] }])]));
    add("cap", sub("07 Pile head punching shear", [pdrItem("pun", [{ title: "Punching", ref: AA("Art. 5.12.8.6.3"), steps: [
      pdrS("de", "Concrete above the pile head", "d_{e} = h", "t_{cap} \\minus h_{e}", pdrN(B.tcap, 1) + " \\minus " + pdrN(B.he, 1), P.de_p, "in", 1),
      pdrS("dv", "Effective shear depth", "d_{v}", "\\max(0.9d_{e},\\, 0.72h)", "\\max(0.9(" + pdrN(P.de_p, 1) + "),\\, 0.72(" + pdrN(P.de_p, 1) + "))", P.dv, "in", 1, { ref: AA("Art. 5.7.2.8") }),
      pdrS("bo", "Critical perimeter", "b_{o}", "\\min(\\pi(OD + d_{v}),\\; \\frac{\\pi(OD + d_{v})}{4} + 2d_{edge})", "\\min(" + pdrN(P.bo1, 1) + ",\\, " + pdrN(P.bo2, 1) + ")", P.bo, "in", 1),
      pdrS("Vn", "Nominal shear resistance", "V_{n}", "0.126\\lambda\\sqrt{f^{\\prime}_{c}}\\,b_{o}d_{v}", "0.126(1.0)\\sqrt{" + pdrN(I.fc / 1000, 2) + "}(" + pdrN(P.bo, 1) + ")(" + pdrN(P.dv, 1) + ")", P.Vn, "kip", 1, { ref: AA("Eq. 5.12.8.6.3-1") }),
      pdrS("dc", "Punching: \u03c6_v V_n \u2265 STL", "\\frac{STL}{\\phi_{v}V_{n}}", "", "\\frac{" + pdrN(I.STL, 0) + "}{" + pdrN(P.phi_v, 2) + "(" + pdrN(P.Vn, 1) + ")}", P.phiVn > 0 ? I.STL / P.phiVn : Infinity, "", 3, { ok: !!P.pass })] }]), note(PDPD_NOTE), goto("cap", "Cap & connection tab")]));
    const T = r.tests;
    add("test", sub("08 Load testing", [pdrItem("lt", [{ title: "Test bars", ref: "FHWA NHI-05-039", steps: [
      pdrS("verf", "Verification test bar: P_t,verf = 0.8 A_b f_yb \u2265 P_n,geo", "\\frac{P_{n,geo}}{P_{t,verf}}", "", "\\frac{" + pdrN(T.Pn_geo, 0) + "}{" + pdrN(T.Pt_verf, 0) + "}", T.Pt_verf > 0 ? T.Pn_geo / T.Pt_verf : Infinity, "", 3, { ok: !!T.verf_pass }),
      pdrS("proof", "Proof test bar: P_t,proof = 0.8 A_b f_yb \u2265 STL", "\\frac{STL}{P_{t,proof}}", "", "\\frac{" + pdrN(T.STL, 0) + "}{" + pdrN(T.Pt_proof, 0) + "}", T.Pt_proof > 0 ? T.STL / T.Pt_proof : Infinity, "", 3, { ok: !!T.proof_pass })] }]), note("P_n,geo: [[geo/Pn]].")]));
    const TN = r.tension;
    if (TN.enable) add("struct", sub("09 Tension / uplift resistance", [pdrItem("ten", [{ title: "Uplift", ref: AA("Art. 10.5.5.2.5, 10.9.3.10.3"), steps: [
      ...(r.mg && r.mg.f < 1 ? [pdrS("phiMu", "Uplift resistance factor, marginal ground: 20 % below the table value", "\\phi_{up}", "0.80\\,\\phi", "0.80(" + pdrN(r.mg.up0, 2) + ")", r.mg.up, "", 2, { ref: AA("Art. 10.5.5.2.5") })] : []),   // PDMG
      pdrS("geo", "Geotechnical uplift: \u03c6_up P_n \u2265 T_u", "\\frac{T_{u}}{\\phi_{up}P_{n}}", "", "\\frac{" + pdrN(TN.Tu, 0) + "}{" + pdrN(TN.phiPn_up, 1) + "}", TN.phiPn_up > 0 ? TN.Tu / TN.phiPn_up : Infinity, "", 3, { ok: !!TN.geoUp_pass }),
      pdrS("str", "Structural tension: cased " + fmt(TN.phiPn_tension_cased, 1) + " \u2265 T_u = " + fmt(TN.Tu, 1) + "; uncased " + fmt(TN.phiPn_tension, 1) + " \u2265 T_u \u2212 P_t = " + fmt(TN.Tu_unc, 1) + " kip", "\\phi_{t}\\min[f_{y}(A_{b} + A_{ct}),\\, f_{yb}A_{b}]", "", pdrN(TN.phi_t, 2) + "\\min[" + pdrN(TN.fyT_cas, 0) + "(" + pdrN(TN.Ab, 2) + " + " + pdrN(TN.casJointEff * 100, 0) + "\\%\\times" + pdrN(r.axial.Acas, 2) + "),\\, " + pdrN(TN.Pn_tension_bar, 1) + "]", TN.phiPn_tension_total, "kip", 1, { ok: !!TN.strUp_pass, note: TN.casJointEff > 0 ? "casing counted at " + fmt(TN.casJointEff * 100, 0) + "% (threaded-joint efficiency entered)" : "casing neglected in tension (joint efficiency 0%)" })] }])]));
  }

  /* ---------- buckling (micropile and H-pile) ---------- */
  if (!isIAB && r.buckling && r.buckling.enable) { const K = r.buckling, st = [];
    if (K.bklSu != null || K.bklGrpF < 1) st.push(pdrS("Es", "Soil modulus for the fixity depth" + (K.bklSu != null ? " (clay: E_s = 0.465 S_u, S_u = " + fmt(K.bklSu, 2) + " ksf)" : "") + (K.bklGrpF < 1 ? "; group s/B = " + fmt(K.bklGrpSB, 2) + ", factor " + fmt(K.bklGrpF, 3) + " on " + fmt(K.bklStiffSingle, 1) : ""), K.bklSoilIsSand ? "n_{h}" : "k_{h}", K.bklSu != null ? "0.465S_{u}(144)" + (K.bklGrpF < 1 ? " \\times f_{grp}" : "") : "f_{grp}" + (K.bklSoilIsSand ? "n_{h}" : "k_{h}"), "", K.bklStiff, K.bklSoilIsSand ? "kip/ft^{3}" : "kip/ft^{2}", 1, { ref: AA((K.bklSu != null ? "Eq. C10.7.3.13.4-1" : "") + (K.bklSu != null && K.bklGrpF < 1 ? ", " : "") + (K.bklGrpF < 1 ? "C10.7.3.13.4" : "")) }));   // PDA-M4 / M5
    st.push(pdrS("Ldav", "Preliminary fixity (Davisson 1965), " + (K.bklSoilIsSand ? "L_f = 1.8T, T = (EI/n_h)^1/5" : "L_f = 1.4R, R = (EI/k_h)^1/4") + "; soil basis " + (K.bklSoilSrc || "\u2014"), "L_{f}", "", "", K.Lf_davisson, "ft", 1, { ref: AA("Eqs. C10.7.3.13.4-1, -2") }));
    if (K.lpileMatchOk) st.push(pdrS("Lmatch", "Deflection-matched fixity (" + (K.deflSrc || "lateral analysis") + ", " + (K.deflHeadBasis === "fixed" ? "fixed" : "free") + " head)", "L_{f}", "L_{equiv} \\minus L_{u}", pdrN(K.L_equiv_lpile, 2) + " \\minus L_{u}", K.Lf_lpile, "ft", 1));
    st.push(pdrS("Lf", "Selected fixity basis: " + K.lfGoverning.src + (K.resultIsFallback ? " (selected method has no result: Davisson used)" : ""), "L_{f}", "", "", K.Lf_buck, "ft", 1, { note: K.mostConsIsOther ? "another method is more conservative (\u03c6_c P_n = " + fmt(K.mostConsPhiPn, 0) + " kip); not substituted" : "" }));
    if (K.rampGov) st.push(pdrS("KLeq", "Effective length back-computed from the nonlinear ramp (K = 1.0)", "KL_{eq}", "\\pi\\sqrt{EI/P_{cr}}", "", K.methods.pcrit ? K.methods.pcrit.KLeq_ft : null, "ft", 1));
    else { st.push(pdrS("L", "Unbraced length", "L", "L_{u} + L_{f}", pdrN(K.Lu_free, 1) + " + " + pdrN(K.Lf_buck, 1), K.Le_buck, "ft", 1));
      st.push(pdrS("KL", "Effective length", "KL", "", pdrN(K.Kb, 2) + "(" + pdrN(K.Le_buck, 1) + ")", K.Kb * K.Le_buck, "ft", 1, { ref: "AASHTO Table C4.6.2.5-1" }));
      st.push(pdrS("sl", "Slenderness (limit 120, 6.9.3)", "KL/r", "", pdrN(K.Kb * K.Le_buck, 1) + "(12)/" + pdrN(K.rg, 2), K.slender_b, "", 1, { note: K.slender_ok ? "within the limit of 120" : "exceeds the limit of 120" })); }
    st.push(pdrS("Pe", K.rampGov ? "Critical load from the nonlinear ramp (P_e = P_cr)" : "Elastic critical (Euler) load", "P_{e}", K.rampGov ? "P_{cr}" : "\\frac{\\pi^{2}EA}{(KL/r)^{2}}", K.rampGov ? "" : "\\frac{\\pi^{2}(" + pdrN(I.E, 0) + ")(" + pdrN(K.Acas, 2) + ")}{(" + pdrN(K.slender_b, 1) + ")^{2}}", K.Pe_b, "kip", 0, { ref: K.rampGov ? "" : AA("Eq. 6.9.4.1.2-1") }));
    st.push(pdrS("Pn", "Nominal compressive resistance (P_o/P_e = " + fmt(K.ratio_b, 2) + (K.ratio_b <= 2.25 ? " \u2264 2.25, inelastic" : " > 2.25, elastic") + ")", "P_{n}", K.ratio_b <= 2.25 ? "\\left[0.658^{P_{o}/P_{e}}\\right]P_{o}" : "0.877P_{e}", "", K.Pn_buck, "kip", 1, { ref: K.ratio_b <= 2.25 ? AA("Eq. 6.9.4.1.1-1") : AA("Eq. 6.9.4.1.1-2"), note: "P_o = " + fmt(K.Po, 0) + " kip" }));
    st.push(pdrS("dc", "Buckling: \u03c6_c P_n \u2265 STL", "\\frac{STL}{\\phi_{c}P_{n}}", "", "\\frac{" + pdrN(I.STL, 0) + "}{" + pdrN(K.phiPn_buck, 1) + "}", K.phiPn_buck > 0 ? I.STL / K.phiPn_buck : Infinity, "", 3, { ok: !!K.buck_pass }));
    const cmp = [["davisson", "Davisson (closed form)"], ["deflmatch", "Deflection-matched"], ["pcrit", "Nonlinear P-crit"]].map(([k, nm]) => { const mm = K.methods[k];
      return [k === K.bklTab ? "\u25b8 " + nm : nm, ...(mm ? [k === "pcrit" ? fmt(mm.KLeq_ft, 1) + "*" : fmt(mm.Lf, 1), fmt(mm.KL, 1), fmt(mm.slender, 0), fmt(mm.Pe, 0), fmt(mm.Pn, 0), fmt(mm.phiPn, 0), { t: mm.pass ? "OK" : "NG", cls: mm.pass ? "ok" : "ng" }] : ["\u2014", "\u2014", "\u2014", "\u2014", "\u2014", "\u2014", { t: "n/a", cls: "na" }])]; });
    add("struct", sub("10 Buckling \u2014 unsupported length", [{ type: "table", caption: "All three methods: \u03c6_c P_n vs STL = " + fmt(K.STL, 0) + " kip (\u25b8 = selected; * KL_eq of the ramp)", head: ["Method", "L_f (ft)", "KL (ft)", "KL/r", "P_e (kip)", "P_n (kip)", "\u03c6_c P_n (kip)", ""], rows: cmp },
      pdrInputs(root, "Column section \u00b7 buckling basis"), pdrItem("bk", [{ title: "Selected method", ref: AA("Art. 6.9.4"), steps: st }]),
      note(K.auto ? "This check runs automatically: the pile has an unsupported length (stickup or design scour; AASHTO LRFD 10th Ed. Art. 10.9.3.10.2, 10.7.3.13.4). The Buckling switch is off; switched on, it also runs the check without a stickup or scour (an added length for a void or soft layer)." : "This check is switched on in the Buckling input; it also runs automatically whenever the pile has a stickup or design scour (AASHTO LRFD 10th Ed. Art. 10.9.3.10.2, 10.7.3.13.4)."),   // ASM
      ...(K.bklSu != null || K.bklGrpF < 1 ? [note((K.bklSu != null ? "Clay: E_s = 0.465 S_u from the undrained strength of the " + K.bklLyr + "; with both S_u entries of the layer, the smaller is used. " : "") + (K.bklGrpF < 1 ? "Group: the spacing reduction of C10.7.3.13.4 is applied whenever the pile group is on; at or below 3B the 3B value (25 %) is kept, as the commentary gives none closer." : ""))] : []),
      ...pdrPcr(pcr, I)]));
  }

  /* ---------- lateral results (linear estimate) ---------- */
  if (!isIAB && r.linear) { const q = r.linear, fx = q.head === "fixed";   // PDLE
    add("lat", sub("02R Lateral analysis \u2014 linear estimate", [pdrItem("lat", [{ title: "Beam on linear springs, active case (" + (fx ? "fixed" : "free") + " head)", ref: "finite differences, 400 lengths", steps: [
      pdrS("EI", "Flexural stiffness" + (isHP ? " (H-pile, " + (I.hpAxis === "weak" ? "weak" : "strong") + " axis)" : q.EIun != null ? " (casing; grout and bar below the casing tip: " + fmt(q.EIun, 0) + " kip-ft\u00b2)" : " (casing)"), "EI", "", "", q.EI, "kip-ft^{2}", 0),
      pdrS("L", "Depth of the model below grade: 10 characteristic lengths, not below the pile toe", "L", "", "", q.L, "ft", 1),
      pdrS("Mg", fx ? "Moment at the fixed head (reaction)" : "Moment at grade: head moment + lateral load \u00d7 stickup" + (q.Krot > 0 ? ", less the head spring" : ""), fx ? "M_{head}" : "M_{0}", fx || q.Krot > 0 ? "" : "M_{h} + P e", fx || q.Krot > 0 ? "" : pdrN(q.Mh, 1) + " + " + pdrN(q.P, 1) + "(" + pdrN(q.e, 1) + ")", fx ? q.Mhead : q.Mgrade, "kip-ft", 1),
      pdrS("Mmax", "Maximum moment (flows to all structural checks), at " + fmt(Math.abs(q.zMmax), 1) + " ft " + (q.zMmax < 0 ? "above" : "below") + " grade", "M_{max}", "", "EI\\,y'''' + k(z)\\,y = 0", q.Mmax, "kip-ft", 1),
      pdrS("y0", "Pile-head deflection", "y_{0}", "", "", q.y0, "in", 3)] }], { see: "lat" }), note(linNote(I)), scourNote(I) ? note(scourNote(I)) : null, goto("latgfx", "Lateral graphs tab")].filter(Boolean))); }
  /* ---------- lateral results (p-y) ---------- */
  if (!isIAB && I.lateralSource === "py" && pyRes && pyRes.noConv) add("lat", sub("02R Lateral analysis \u2014 did not converge (NG)", [note("The nonlinear p-y solve did not converge: no valid moment demand. The flexure and combined checks are NG.", true)]));
  if (!isIAB && I.lateralSource === "py" && pyRes && pyRes.ok) {
    const st = [pdrS("Mmax", "Maximum bending moment (flows to all structural checks), at " + fmt(pyRes.MmaxAboveGrade ? Math.abs(pyRes.zMmax) : pyRes.zMmax, 1) + " ft " + (pyRes.MmaxAboveGrade ? "above grade (stickup)" : "below the mudline"), "M_{max}", "", "", pyRes.Mmax_kft, "kip-ft", 1),
      pdrS("y0", "Pile-head deflection", "y_{0}", "", "", pyRes.headDefl_in, "in", 3),
      pdrS("zd", "Moment decays to 5% at", "z_{M \\to 0}", "", "", pyRes.zMomentDecay, "ft", 1),
      pdrS("eq", "Equilibrium closure (force / moment residual)", "\\Sigma F", "", "", pyRes.eq ? pyRes.eq.fPct : null, "%", 2, { note: pyRes.eq ? "\u03a3M = " + fmt(pyRes.eq.mPct, 2) + "%; converged in " + pyRes.iters + " iterations" : "" })];
    if (pyRes.zFix2 != null) st.push(pdrS("zfix", "Geotechnical depth to fixity (first moment reversal below M_max; reference only, not used in any check)", "z_{fix}", "", "", pyRes.zFix2, "ft", 1));
    add("lat", sub("02R Lateral analysis \u2014 results and diagnostics", [pdrItem("lat", [{ title: "Governing result, active case", ref: "nonlinear p-y, " + (I.solverHead === "fixed" ? "fixed head" : "free head") + (I.pyCyclic ? ", cyclic" : ", static"), steps: st }], { see: "lat" }),
      scourNote(I) ? note(scourNote(I)) : null, pdrInputs(root, "Model setup \u00b7 as solved"), pdrFig(root, "Figure F-4"), goto("latgfx", "Lateral graphs tab (deflection, moment, shear and soil reaction profiles)")]));
  }

  /* ---------- group ---------- */
  if (!isIAB && r.group && r.group.enable) { const g = r.group, hp = g.capBasis === "hpile" || !!g.aashtoMP, st = [
      pdrS("eta", "Axial group efficiency used", "\\eta", "", "", g.eta, "", 3, { note: groupLayTxt(g) + "; \u03b7 override " + (I.groupEtaOverride ? "on" : "off") }),
      pdrS("etadc", "Group efficiency: " + (hp ? "\u03b7 \u03c6R_n" : "\u03c6\u03b7 P_n,bond") + " \u2265 " + hpGeoDem(g.wt, 0).txt, "\\frac{" + hpGeoDem(g.wt, 0).tex + "}{\\eta\\phi R_{n}}", "", "\\frac{" + pdrN(g.dem1, g.wt ? 1 : 0) + "}{" + pdrN(g.phiPn_geo_group, 1) + "}", g.phiPn_geo_group > 0 ? g.dem1 / g.phiPn_geo_group : Infinity, "", 3, { ok: !!g.geoGroup_pass })];
    const a = g.aashto;
    if (hp && a) st.splice(1, 0, pdrS("cls", "Soil along the embedded length (" + fmt(a.Z, 1) + " ft): cohesive " + fmt(a.hClay, 1) + " ft, cohesionless " + fmt(a.hCoh, 1) + " ft" + (a.mixed ? " (mixed: predominant type)" : ""), "", "", "", a.cohesive ? "cohesive" : "cohesionless", "", 2),
      a.cohesive ? hpSoftStep(a) : null,   // PDSS: the soft-surface test, symbolic -> values -> result
      a.cohesive ? pdrS("etaA", "Cohesive soil: cap in firm contact " + (a.capContact ? "yes" : "no") + ", surface soil " + (a.surfaceSoft ? "soft" : "not soft") + " \u2192 " + a.etaCase, "\\eta", a.contactEff ? "1.0" : "0.65 + 0.35\\frac{s/B \\minus 2.5}{3.5}", a.contactEff ? "" : "0.65 + 0.35\\frac{" + pdrN(g.s_dia, 2) + " \\minus 2.5}{3.5}", a.eta, "", 3, { ref: "AASHTO LRFD 10th Ed. Art. 10.7.3.9" }) : null);
    if (!hp) st.splice(1, 0, pdrS("cl", g.spacingOKforEta ? "Spacing " + fmt(g.sEta_dia, 1) + "\u00d7 \u2265 3\u00d7 " + g.etaBlbl + ": \u03b7 = 1.0 permitted" : "Converse-Labarre efficiency (spacing " + fmt(g.sEta_dia, 1) + "\u00d7 < 3\u00d7 " + g.etaBlbl + ")", "\\eta_{CL}", g.spacingOKforEta ? "" : "1 \\minus \\frac{\\theta}{90}\\frac{(n \\minus 1)m + (m \\minus 1)n}{mn}", g.spacingOKforEta ? "" : "\\theta = " + pdrN(g.thetaDeg, 1) + "^{\\circ},\\; m = " + g.nRows + ",\\; n = " + g.nCols, g.spacingOKforEta ? 1 : g.clEff, "", 3, { ref: "FHWA NHI-05-039" }));
    st.push(pdrS("single", hp ? "Per-pile factored resistance (module 01) and the group sum" : "Per-pile bond (module 01)", hp ? "\\eta\\,\\phi R_{n}" : "P_{n,bond}", "", hp ? pdrN(g.eta, 3) + "(" + pdrN(g.phiRn_single, 1) + ")" : "", hp ? g.phiPn_geo_group : g.Pn_geo_single, "kip", 1, { note: hp ? "R_n = " + fmt(g.Pn_geo_single, 1) + " kip" : "" }));
    if (hp && g.blockComputed && g.blk) st.push(pdrS("Rg", "Block resistance, cohesive soil: X \u00d7 Y = " + fmt(g.blk.X, 2) + " \u00d7 " + fmt(g.blk.Y, 2) + " ft, Z = " + fmt(g.blk.Z, 1) + " ft, N_c = " + fmt(g.blk.Nc, 3) + ", S\u0304_u = " + fmt(a.SuAvg, 3) + " ksf, S_u,base = " + fmt(a.SuBase, 3) + " ksf", "R_{g}", "(2X + 2Y)Z\\bar{S}_{u} + XYN_{c}S_{u,base}", pdrN(g.blk.Rside, 1) + " + " + pdrN(g.blk.Rbase, 1), g.Pn_block, "kip", 1, { ref: "AASHTO LRFD 10th Ed. Eqs. C10.7.3.9-1 to -3" }),
      pdrS("phiRg", "Factored block resistance" + (g.blk.mg ? " (\u03c6 = 0.60 \u00d7 0.80, marginal ground, 10.5.5.2.5)" : ""), "\\phi_{g}R_{g}", "", pdrN(g.blk.phi, 2) + "(" + pdrN(g.Pn_block, 1) + ")", g.phiBlock, "kip", 1),
      pdrS("sum", "Group of individual piles: " + (g.blockGoverns ? "block governs" : "individual piles govern"), "\\eta\\Sigma\\phi R_{n}", "", pdrN(g.eta, 3) + "(" + g.nPiles + ")(" + pdrN(g.phiRn_single, 1) + ")", g.phiEtaSum, "kip", 1));
    if (!hp && g.Pn_block != null) st.push(pdrS("Pblk", "Block bond resistance (footprint " + fmt(g.Bx_ft, 1) + " \u00d7 " + fmt(g.By_ft, 1) + " ft, perimeter " + fmt(g.blockPerim_ft, 1) + " ft, depth " + fmt(g.Lb_block, 0) + " ft): " + (g.blockGoverns ? "block governs" : "individuals govern"), "P_{n,block}", "", "", g.Pn_block, "kip", 0, { note: "\u03a3 individual = " + fmt(g.sumIndiv, 0) + " kip" }));
    if (g.block_pass !== undefined && g.blockComputed !== false) st.push(pdrS("blk", "Group block: min(block, \u03a3 individual \u00d7 \u03b7) \u2265 " + (g.wt && g.wt.STL > 0 ? "\u03a3(STL + \u03b3_DC W)" : "\u03a3STL"), "\\frac{" + hpGrpDemTex(g) + "}{\\phi P_{n,group}}", "", "\\frac{" + pdrN(g.groupDemand, 0) + "}{" + pdrN(g.phiGroupBond, 0) + "}", g.phiGroupBond > 0 ? g.groupDemand / g.phiGroupBond : Infinity, "", 3, { ok: !!g.block_pass, note: g.blockGoverns ? "block governs" : "individual piles govern" }));
    if (g.upl && g.upl.hp) st.push(...hpGrpUplSteps(g, AA));   // PDHU
    if (g.upl && !g.upl.hp) { const u = g.upl;   // PDA-M6a: group uplift (10.9.3.8 -> 10.7.3.11)
      st.push(pdrS("uW", "Block weight (" + (u.coh ? "cohesive: X \u00d7 Y \u00d7 Z" : "cohesionless: 1H:4V from the toe, top " + fmt(u.Xt, 1) + " \u00d7 " + fmt(u.Yt, 1) + " ft") + "; buoyant \u03b3' = " + fmt(u.gam, 0) + " \u2212 62.4 pcf; piles and cap neglected)", "W_{g}", "\\gamma' V", pdrN(u.gamB, 4) + "(" + pdrN(u.Vblk, 0) + ")", u.Wg, "kip", 1, { ref: AA("Fig. 10.7.3.11-" + (u.coh ? "2" : "1")) }));
      if (u.coh) st.push(pdrS("uS", "Block side shear (X = " + fmt(u.X, 2) + ", Y = " + fmt(u.Y, 2) + ", Z = " + fmt(u.Z, 1) + " ft)", "(2XZ + 2YZ)S_{u}", "", "(2(" + pdrN(u.X, 2) + ")(" + pdrN(u.Z, 1) + ") + 2(" + pdrN(u.Y, 2) + ")(" + pdrN(u.Z, 1) + "))(" + pdrN(u.SuAvg, 3) + ")", u.Rside, "kip", 1, { ref: AA("Eq. 10.7.3.11-2") }));
      st.push(pdrS("uB", "Factored block uplift resistance (\u03c6_ug = 0.50" + (u.mg ? " \u00d7 0.80, marginal ground, 10.5.5.2.5" : "") + ")", "\\phi_{ug}R_{ug}", pdrN(u.phiUg, 2) + "(" + (u.coh ? "R_{side} + W_{g}" : "W_{g}") + ")", pdrN(u.phiUg, 2) + "(" + pdrN(u.Rug_blk, 1) + ")", u.phiBlk, "kip", 1, { ref: AA("Eq. 10.7.3.11-1, Table 10.5.5.2.5-1") }));
      st.push(pdrS("uI", "Sum of the individual uplift resistances", "n\\phi_{up}R_{up}", "", g.nPiles + "(" + pdrN(r.tension.phiPn_up, 1) + ")", u.phiSum, "kip", 1));
      st.push(pdrS("upl", "Group uplift: min(block, \u03a3 individual) \u2265 n T_u (" + (u.blockGoverns ? "block governs" : "individual piles govern") + ")", "\\frac{nT_{u}}{\\phi R_{ug}}", "", "\\frac{" + pdrN(u.demand, 0) + "}{" + pdrN(u.phiR, 0) + "}", u.phiR > 0 ? u.demand / u.phiR : Infinity, "", 3, { ok: !!u.pass, ref: AA("Art. 10.9.3.8, 10.7.3.11") })); }
    add("group", sub("11 Pile group \u2014 axial efficiency and block failure", [pdrItem("grp", [{ title: "Group", ref: hp ? AA("Art. 10.7.3.9") : "FHWA NHI-05-039", steps: st }]),
      ...(g.listed ? [note(PDLP_NOTE)] : []), ...(g.minSp ? [note(mpMinSpTxt(g.minSp), !g.minSp.ok)] : []), ...(r.capDist && capPairNote(r.capDist) ? [note(capPairNote(r.capDist).trim())] : []),   // PDLP, PDMS, PDGB
      ...(g.upl && g.upl.hp ? hpGrpUplNotes(g.upl).map(t => note(t)) : []),   // PDHU
      ...(g.upl && !g.upl.hp ? [note("Group uplift block weight W_g: the soil block only (piles and cap neglected), at the buoyant unit weight \u03b3 \u2212 62.4 pcf throughout, since the groundwater level is not an input (conservative); \u03b3 is the thickness-weighted layer \u03b3 over Z, 120 pcf for a layer without one.")] : []),   // ASM
      goto("group", "Group tab (rigid-cap load distribution and p-multipliers)")]));
  }

  /* ---------- summary of checks (first) and the section list ---------- */
  { const fb = sumFallbackRow(r, rows, true); if (fb) rows.push(fb); }   // PDA-M2
  const rvItems = (r.reviewItems || []);   // PDA-M6b: not computed, for review (not in the status)
  const sumRows = rows.map(rw => { const [name, cap, unit, dem, pass, ref, key] = rw;
    if (/eligibility|stability|geometry consistency/i.test(name)) return { cells: [name, { t: "\u2014", n: true }, { t: "\u2014", n: true }, { t: rptResText(rw, I, r), n: true }, ref, { t: pass ? "PASS" : "FAIL", cls: pass ? "ok" : "ng" }, key ? { t: "", key } : "\u2014"], cls: pass ? "" : "gov" };   // PDUI: yes / no, not a ratio
    return { cells: [name, { t: fmt(cap, name.includes("D/C") ? 2 : 1) + (unit ? " " + unit : ""), n: true }, { t: fmt(dem, name.includes("D/C") ? 3 : 2) + (unit ? " " + unit : ""), n: true }, { t: rptResText(rw, I, r), n: true }, ref, { t: pass ? "PASS" : "FAIL", cls: pass ? "ok" : "ng" }, key ? { t: "", key } : "\u2014"], cls: pass ? "" : "gov" }; });
  add("summary", sub(r.allPass ? "All checks satisfied" : "One or more checks not satisfied", [{ type: "table", wide: true, head: ["Check", "Capacity", "Demand", "Result", "Basis", "Status", "Worked in"], rows: sumRows },
    ...(rvItems.length ? [{ type: "table", wide: true, caption: "Items for review: required by AASHTO, not computed by this tool (not in the status)", head: ["Item", "Basis", "Why it is listed", "Status"], rows: rvItems.map(it => ({ cells: [it.title, it.ref, it.why, { t: "REVIEW", cls: "ng" }] })) }] : []),
    note("The rows of the Summary of results (D/C = |demand| / capacity). " + (isIAB ? "MassDOT Simplified Method." : "Active load case only; the load-case envelope is on the Summary tab.")), goto("summary", "Summary tab")]));
  const order = ["summary"].concat(RPT_GRP_ORDER.filter(g => g !== "summary"));
  const sections = negE.length ? [{ title: "Input check", subs: [negSub], grp: "summary" }]   // PDNB: withheld
    : order.filter(g => secs[g] && secs[g].length && !(sel && sel[g] === false)).map(g => ({ title: RPT_GRP_LABEL[g], subs: secs[g], grp: g }));
  const present = negE.length ? [] : order.filter(g => secs[g] && secs[g].length);
  const pileT = isIAB ? "Integral Abutment H-Pile \u2014 MassDOT Simplified Method" : isHP ? "Driven Steel H-Pile \u2014 Structural & Geotechnical Design" : "Drilled Micropile \u2014 Structural & Geotechnical Design";
  const basis = isIAB ? "MassDOT Bridge Manual Part I \u00a73.10; AASHTO LRFD BDS 10th Ed. (2024)" : isHP ? "AASHTO LRFD BDS 10th Ed. (2024); FHWA-NHI-16-009" : "AASHTO LRFD BDS 10th Ed. (2024); FHWA NHI-05-039";
  const v = x => (x != null && String(x).trim()) ? String(x).trim() : "";
  return { present, model: { title: pileT, subtitle: v(I.projName) || "Untitled project", code: basis + (v(I.projSubject) ? " \u00b7 " + v(I.projSubject) : ""),
    info: [["Project", v(I.projName)], ["Project No.", v(I.projNum)], ["Calculated by", v(I.projBy)], ["Date", v(I.projDate)], ["Checked by", v(I.projChk)], ["Checked date", ""]],
    head: { left: "Project No. " + (v(I.projNum) || "\u2014") + " \u2014 " + (v(I.projSubject) || v(I.projName) || "\u2014").slice(0, 40), right: "Computed: " + (v(I.projBy) || "\u2014") + " " + v(I.projDate) + " \u00b7 Checked: " + (v(I.projChk) || "\u2014"), foot: (v(I.projName) || "Untitled") + " (Pile Designer)" },
    sections } };
}
/* PDRP2: the soil-supported critical buckling of the nonlinear p-y ramp (pcr), every quantity the print preview discloses */
function pdrPcr(pcr, I) {
  if (!(pcr && pcr.ok)) return [];
  const rp = [pdrS("V", "Lateral load held constant during the ramp (active case; P_cr is a function of V, not a pile property)", "V", "", "", pcr.V_kip, "kip", 1, { ref: "LPile Technical Manual \u00a74.4.1" }),
    pdrS("cap", "Thrust cap of the ramp", "Q_{cap}", "k\\,F_{y}A", pdrN(pcr.capMult, 0) + "(" + pdrN(pcr.Po_kip, 0) + ")", pcr.cap_kip, "kip", 0),
    pdrS("dQ", "Thrust increment (" + (pcr.refineCount > 0 ? "5% per \u00a74.4.1 step 7, halved " + pcr.refineCount + "\u00d7 per \u00a74.4.2" : "\u00a74.4.1 step 7") + "; " + pcr.rampPts + " converged points)", "\\Delta Q", "", "", pcr.dQ_kip, "kip", 1, { note: fmt(100 * pcr.dQ_kip / Math.max(pcr.Po_kip, 1), 2) + "% of P_o" })];
  const fit = [];
  if (pcr.a_fit != null) fit.push(pdrS("y0", "Hyperbolic fit (y \u2212 y0)/P = b + a(y \u2212 y0): reference deflection", "y_{0}", "", "", pcr.y0_hyp, "in", 4, { ref: "LPile Technical Manual \u00a74.4.3, Eq. 4-3" }),
    pdrS("a", "Fit coefficient a (fit in lb)", "a", "", "", pcr.a_fit.toExponential(4), "lb^{-1}", 2, { note: "b = " + (pcr.b_fit != null ? pcr.b_fit.toExponential(4) : "\u2014") + " in/lb, R\u00b2 = " + fmt(pcr.R2, 6) }),
    pdrS("hyp", "Asymptote of the fit", "P_{cr,hyp}", "1/a", "", pcr.Pcr_hyp != null ? pcr.Pcr_hyp : "beyond the cap", pcr.Pcr_hyp != null ? "kip" : "", 0));
  const gv = [pdrS("Pcr", pcr.govBranch === "last_converged" ? "Ramp terminated before the cap (" + (pcr.termReason === "signflip" ? "deflection sign reversal, \u00a74.4.2" : "solver non-convergence") + "): P_cr = last converged thrust" + (pcr.Pcr_hyp != null ? " (the asymptote would overstate it by " + fmt(100 * (pcr.Pcr_hyp - pcr.Pcr_last) / Math.max(pcr.Pcr_last, 1), 1) + "%)" : "") : "Hyperbolic asymptote governs (the ramp reached the cap without termination)", "P_{cr}", "", "", pcr.Pcr, "kip", 1, { ref: "LPile Technical Manual \u00a74.4.3" })];
  if (pcr.bisectIters > 0) gv.push(pdrS("bis", "Termination boundary bisected (" + pcr.bisectIters + " iterations; grid bracket [" + fmt(pcr.Pcr_last_grid, 0) + ", " + (pcr.firstFailed_kip != null ? fmt(pcr.firstFailed_kip, 0) : "\u2014") + "] kip)", "P_{cr,last}", "", "", pcr.Pcr_last, "kip", 1, { note: "recovers " + fmt(pcr.Pcr_last - pcr.Pcr_last_grid, 1) + " kip over the grid value; the fit uses the grid points only" }));
  if (pcr.Pn_pcr != null) gv.push(pdrS("PoPe", "Column curve with P_e = P_cr", "P_{o}/P_{e}", "", pdrN(pcr.Po_col, 0) + "/" + pdrN(pcr.Pe_pcr, 0), pcr.PoPe, "", 3),
    pdrS("Pn", "Nominal axial resistance (6.9.4.1.1, " + (pcr.colBranch === "elastic" ? "elastic" : "inelastic") + ")", "P_{n}", pcr.colBranch === "elastic" ? "0.877P_{e}" : "0.658^{P_{o}/P_{e}}P_{o}", "", pcr.Pn_pcr, "kip", 0, { note: pcr.yieldLimited ? "yield-limited: within " + fmt(100 * (1 - pcr.Pn_pcr / Math.max(pcr.Po_col, 1)), 1) + "% of P_o; the axial check governs, not buckling" : "" }));
  if (pcr.phiPn_pcr != null) gv.push(pdrS("phiPn", pcr.Pn_pcr != null ? "Factored axial resistance" : "\u03c6_c P_cr (engineering comparison figure, not a code resistance)", "\\phi_{c}P_{" + (pcr.Pn_pcr != null ? "n" : "cr") + "}", "", pdrN(pcr.phi_c, 2) + "(" + pdrN(pcr.Pn_pcr != null ? pcr.Pn_pcr : pcr.Pcr, 0) + ")", pcr.phiPn_pcr, "kip", 0));
  gv.push(pdrS("FS", "Factor of safety against STL (" + (pcr.FS >= 3 ? "adequate" : pcr.FS >= 2 ? "marginal" : "low") + ")", "FS", "\\frac{P_{cr}}{STL}", "", pcr.FS, "", 1));
  if (pcr.KLeq_ft != null) gv.push(pdrS("KLeq", "Equivalent effective length for a hand check (use with K = 1.0)", "KL_{eq}", "\\pi\\sqrt{EI/P_{cr}}", "", pcr.KLeq_ft, "ft", 1, { note: "EI = " + fmt(pcr.EI_hand / 1e6, 1) + "\u00d710\u2076 kip-in\u00b2, KL_eq/r = " + fmt(pcr.KLr, 0) }));
  const out = [pdrItem("pcr", [{ title: "Ramp", steps: rp }, { title: "Hyperbolic fit", steps: fit }, { title: "Governing P_cr and resistance", steps: gv }], { title: "Soil-supported critical buckling (nonlinear p-y ramp, cross-check)" })];
  if (pcr.mode) out.push({ type: "note", text: "Buckling mode: " + (pcr.mode.interior ? "interior bow, peak deflection at " + fmt(pcr.mode.peakFt, 1) + " ft, head " + fmt(pcr.mode.headFrac * 100, 0) + "% of the peak" : "head sway (peak at " + fmt(pcr.mode.peakFt, 1) + " ft, head = " + fmt(pcr.mode.headFrac * 100, 0) + "% of the peak)") + ". The model restrains head rotation only, never translation." });
  if (pcr.caseSummaries && pcr.caseSummaries.length > 1) out.push({ type: "table", caption: "All compression cases swept (the lowest P_cr governs)", head: ["Case", "P_cr"], rows: pcr.caseSummaries.map(cs => [cs.name + (cs.name === pcr.governingCase ? " (governs)" : ""), cs.fail ? "diverges" : cs.none ? "> cap" : (cs.Pcr != null ? fmt(cs.Pcr, 0) + " kip" : "\u2014")]) });
  if (pcr.trace && pcr.trace.length > 1) out.push({ type: "table", wide: true, caption: "Ramp trace: every solve in the search (" + pcr.trace.length + " steps)", head: ["#", "phase", "Q (kip)", "Q/STL", "y0 (in)", "y_max (in)", "peak @ (ft)", "M_max (k-ft)", "EI %", "state"],
    rows: pcr.trace.map((t, i) => [String(i + 1), t.phase || "", { t: fmt(t.Q, 0), n: true }, { t: I.STL > 0 ? fmt(t.Q / I.STL, 2) : "\u2014", n: true }, ...(t.diverged ? ["solve diverged", "", "", "", ""] : [t.y0, t.ymax, t.peakFt, t.Mmax, t.soft != null ? t.soft * 100 : null].map((v, k) => ({ t: v == null ? "\u2014" : fmt(v, k === 0 || k === 1 ? 3 : (k === 4 ? 0 : 1)), n: true }))), { t: (t.diverged || t.signflip) ? "UNSTABLE" : "stable", cls: (t.diverged || t.signflip) ? "ng" : "" }]) });
  return out;
}
/* PDRP2: the print preview's charts (Plotly, drawn as images), SVG figures and key-value tables not already in the model, each in the section of the
   print group it is printed under (the nearest preceding PrintReport heading). imgs: Plotly images by index (pdrPlotImages, async). */
function pdrExtras(root, M, imgs) {
  if (!root) return;
  if (M.sections.some(x => x.subs.some(q => q && q._neg))) return;   // PDNB: results withheld, nothing is added
  const heads = [...root.querySelectorAll(".rpt-h[data-rgrp]")];
  const grpOf = el => { let g = null; heads.forEach(h => { if (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) g = h.getAttribute("data-rgrp"); }); return g; };
  const capOf = el => { const w = el.closest('[data-pd-gfx="rpt"]'); if (w && w.lastElementChild) return pdTx(w.lastElementChild).trim(); const box = el.closest(".rpt-avoid, .rpt-grp, .rpt-section") || el.parentElement; const c = box ? [...box.querySelectorAll("div, p")].find(d => (el.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING) && /^Figure [A-Z]-\d/.test(d.textContent.trim()) && d.textContent.trim().length < 400 && !d.querySelector("svg, .js-plotly-plot")) : null; return c ? pdTx(c).trim() : ""; };
  const add = (g, it) => { const s = M.sections.find(x => x.grp === g); if (!s || !it) return; let q = s.subs.find(x => x._fig); if (!q) { q = { title: "Figures and tables", items: [], _fig: true }; s.subs.push(q); } q.items.push(it); };
  root.querySelectorAll('[data-pd-gfx="rpt"]').forEach(f => { const cap = pdTx(f.lastElementChild).trim(), svg = pdrSvg(f), no = (/^Figure [A-Z\d]+-\d+/.exec(cap) || [""])[0];
    if (!svg || f.querySelector(".js-plotly-plot") || (no && M.sections.some(x => x.subs.some(q => q && (q.items || []).some(it => it.type === "figure" && String(it.caption || "").indexOf(no + ":") === 0))))) return;   /* a Plotly chart in the wrapper: taken as an image below */ add(grpOf(f), { type: "figure", svg: pdrSvgHtml(svg), caption: cap }); });
  [...root.querySelectorAll(".js-plotly-plot")].forEach((d, i) => { if (!imgs || !imgs[i]) return; add(grpOf(d), { type: "figure", svg: '<img src="' + imgs[i] + '" alt="" style="max-width:100%;height:auto">', caption: capOf(d) || "Chart (as in the print preview)" }); });
  root.querySelectorAll("[data-lg-keys]").forEach(k => { const t = k.querySelector("table"); if (!t) return; const rows = []; t.querySelectorAll("tr").forEach(tr => { const c = [...tr.children].map(td => pdTx(td).trim()); for (let j = 0; j + 1 < c.length; j += 2) rows.push([c[j], c[j + 1]]); });
    add(grpOf(k), { type: "table", caption: (k.firstElementChild && k.firstElementChild !== t ? pdTx(k.firstElementChild).trim() : "Key values"), head: ["Quantity", "Value"], rows }); });
  const capH = heads.find(h => /Rigid-Cap Load Distribution/.test(h.textContent)), capBox = capH && capH.closest(".rpt-grp");
  if (capBox) capBox.querySelectorAll("table").forEach(t => { const tr = [...t.querySelectorAll("tr")]; if (tr.length < 2) return; const hd = [...tr[0].children].map(c => pdTx(c).trim());
    add("group", { type: "table", wide: true, caption: "Rigid-cap load distribution", head: hd, rows: tr.slice(1).map(r => [...r.children].map(c => pdTx(c).trim())) }); });
  pdrRest(root, M, grpOf, capBox);
}
/* PDRX (2026-11-02): the print preview, its Print / Preview overlay and its section chooser are retired; the PrintReport component is
   kept, rendered hidden, ONLY as the data source of this Report (engineer decision 2026-11-02: input echo tables, figures, charts and the
   tables below are read from it; it is never shown or printed). Every table of it with a number the Report does not show yet, and every
   note of it with a sentence the Report does not have yet, is added to the section of its print group ("Tables", "Method notes"): the deflection profile, the p-y points at the selected depths, A_g / EI, the solver diagnostics, the method notes. The
   values are the PrintReport's own (the same results); nothing is computed here. */
function pdrRest(root, M, grpOf, capBox) {
  const heads = [...root.querySelectorAll(".rpt-h[data-title]")], secT = Object.values(RPT_SEC_TITLE);
  /* PDUI: not a note: the caption of a figure (it is with the figure), the title of a printed section, the date line of the cover */
  const caps = new Set(), noNote = t => caps.has(t) || /^Figure [A-Z\d]+-\d+:/.test(t) || secT.some(x => t.endsWith(x) && t.length <= x.length + 6) || /^\W*[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(t);
  const numsOf = t => (String(t).replace(/\u2212/g, "-").replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?/g) || []);
  const nrm = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, "");
  let txt = ""; try { txt = SharedReport.text(SharedReport.build(M), { legacy: true }); } catch (e) { txt = JSON.stringify(M); }
  const have = new Set(numsOf(txt)), all = nrm(txt);
  const fresh = t => { const ss = String(t).split(/(?<=[.;:])\s+/).map(nrm).filter(x => x.length > 15); return ss.length ? ss.some(x => !all.includes(x)) : false; };
  const put = (g, it, title) => { const s = M.sections.find(x => x.grp === g) || M.sections.find(x => x.grp) || M.sections[0]; if (!s) return;
    let q = s.subs.find(x => x._pdrx === title); if (!q) { q = { title, items: [], _pdrx: title }; s.subs.push(q); } q.items.push(it); };
  const skip = e => e.closest('svg, .katex, [data-lg-keys], .rpt-calc, .rpt-h, .rpt-cover, .rpt-front, .rpt-toc, .rpt-resline, .rpt-results, .rpt-check, .rpt-sub, [data-pdpm], [data-pdrd]') || (capBox && capBox.contains(e));
  // text of an element: no svg text, "_" before a subscript (set again by SharedSymbols), a space between two elements that touch
  const tw = n => { if (n.nodeType === 3) return n.nodeValue; if (n.nodeType !== 1 || n.matches("svg")) return ""; if (n.matches(".katex")) return (n.querySelector(".katex-html") || n).textContent;
    if (n.matches("sub") && !n.children.length && /^[A-Za-z0-9,]{1,10}$/.test(n.textContent)) return "_" + (n.getAttribute("data-u") || n.textContent);
    return [...n.childNodes].reduce((o, c, i, a) => o + (i && c.nodeType === 1 && a[i - 1].nodeType === 1 && !c.matches("sub, sup") && !a[i - 1].matches("sub, sup") ? " " : "") + tw(c), ""); };
  const tx = e => tw(e).replace(/\s+/g, " ").trim();
  root.querySelectorAll("table").forEach(t => {
    if (skip(t) || t.parentElement.closest("table")) return;
    const trs = [...t.rows]; if (!trs.length) return;
    const nums = [...t.querySelectorAll("th, td")].flatMap(c => numsOf(tx(c).replace(/\u00b7 \u00a7[\d.]+/, "")));   /* PDUI: cell by cell (before: the text of the whole table, where "1.0" and "2.5" in two cells read "1.02.5" and every table looked new) */
    if (!nums.some(n => !have.has(n)) || /^No\.\s*Design Check/.test(tx(trs[0]))) return;   /* the summary table is \u00a71 of the Report */
    const hd = trs[0].querySelector("th") ? [...trs[0].cells].map(tx) : null;
    let cap = ""; for (let e = t.previousElementSibling; e && !cap; e = e.previousElementSibling) { const x = tx(e); if (x && x.length <= 160 && !e.querySelector("table")) cap = x; break; }
    if (!cap) { const h = heads.filter(q => q.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).pop(); cap = h && h.getAttribute("data-title") || ""; }
    cap = cap.replace(/^\d+(\.\d+)*\.?\s+(?=[A-Z])/, "");
    caps.add(cap);
    put(grpOf(t), { type: "table", wide: (trs[0].cells.length > 6) || undefined, caption: cap || "Table", head: hd || [], rows: trs.slice(hd ? 1 : 0).map(r => [...r.cells].map(c => { const v = tx(c).replace(/^(\S+) \u00b7 \u00a7\d+(?:\.\d+)*$/, "$1"); return /^[-\u2212\d.,e+\s%/×()]+$/.test(v) && /\d/.test(v) ? { t: v, n: true } : v; })), lazy: trs.length > 31 || undefined, title: trs.length > 31 ? (cap || "Table") : undefined }, "Tables");
    nums.forEach(n => have.add(n));
  });
  const BLK = /^(P|LI|DIV|H3|H4|H5)$/;
  root.querySelectorAll("p, li, div, h3, h4, h5").forEach(e => {
    /* PDNL (2026-11-08): a note built as a bold lead and a list (.pdNL) is kept or skipped as ONE note, as its paragraph was: the
       fresh-sentence test on its action lines and list items without their bold lead words (new wording; a sentence the Report
       already has stays a substring), the new-number test on all of it; then one Report line per part ("• " for a list item). */
    if (e.matches(".pdNL")) {
      if (skip(e) || e.closest("table")) return;
      const P = [...e.querySelectorAll(".pdNLa, .pdNLl, .pdNLu > li")], t = P.map(tx).filter(Boolean).join(" ");
      const tf = [...e.querySelectorAll(".pdNLa, .pdNLu > li")].map(x => { const c = x.cloneNode(true); c.querySelectorAll(".pdNLk").forEach(k => k.remove()); return tx(c); }).filter(Boolean).join(" ") || t;
      if (t.length < 20 || (!fresh(tf) && !numsOf(t).some(n => !have.has(n)))) return;
      P.forEach(x => { const y = tx(x); if (y && !noNote(y)) put(grpOf(e), { type: "note", warn: x.matches(".pdNLa") || undefined, text: (x.tagName === "LI" ? "\u2022 " : "") + y.replace(/\$/g, "") }, "Method notes"); });
      numsOf(t).forEach(n => have.add(n)); return;
    }
    if (e.closest(".pdNL")) return;   /* a part of a .pdNL note: printed with it above */
    if (skip(e) || e.closest("table") || [...e.children].some(c => BLK.test(c.tagName) || c.tagName === "TABLE" || c.tagName === "UL" || c.tagName === "OL")) return;
    const t = tx(e); if (t.length < 20 || noNote(t)) return;
    const newNum = numsOf(t).some(n => !have.has(n));
    if (!newNum && (e.closest(".rpt-row") || (t.match(/=\s*[-\u2212]?[\d(]/g) || []).length > 1)) return;   /* PDUI: a check row or worked line whose numbers the steps already show */
    if (!fresh(t) && !newNum) return;
    put(grpOf(e), { type: "note", text: (e.tagName === "LI" ? "\u2022 " : "") + t.replace(/\$/g, "") }, "Method notes");
    numsOf(t).forEach(n => have.add(n)); all.length;   /* a note is added once */
  });
}
async function pdrPlotImages(root) {
  const out = []; if (!root || typeof Plotly === "undefined") return out;
  const ds = [...root.querySelectorAll(".js-plotly-plot")];
  for (let i = 0; i < ds.length; i++) { const d = ds[i]; try { if (d.data && d.layout) out[i] = await Plotly.toImage({ data: d.data, layout: Object.assign({}, d.layout, { width: 700 }) }, { format: "svg", width: 700, height: (d.layout && d.layout.height) || parseFloat(d.style.height) || 320 }); } catch (e) { /* chart left out */ } }
  return out;
}
/* PDSB: symbols of the Report model set as subscripts (shared/symbols.js); first the forms it does not take ("F_{y}A", Unicode letters) and the result line of a topic */
function pdrSym(M) {
  const SS = window.SharedSymbols; if (!SS) return M;
  const br = t => t.split(/(\$[^$]*\$)/).map((p, i) => i % 2 ? p : pdUni(p).replace(/([A-Za-z\u0391-\u03c9]{1,2})_\{([^}$]*)\}/g, (q, a, b) => "$" + a.replace(/^\u03c6(?=.)/, "\\phi ") + "_{" + b + "}$")).join("");
  const w = o => { if (!o || typeof o !== "object") return; for (const k in o) { const v = o[k]; if (typeof v === "string") { if (!/^(svg|eq|sub|sym|id|unit|type|cls|scope|ref|tab)$/.test(k)) { const t = br(v); if (t !== v) o[k] = t; } } else w(v); } };
  M.sections.forEach(s => (s.subs || []).forEach(w)); SS.model(M);
  M.sections.forEach(s => (s.subs || []).forEach(q => (q.items || []).forEach(it => (it.topics || []).forEach(t => { if (t.res && t.res.label) t.res = Object.assign({}, t.res, { label: SS.tex(t.res.label) }); }))));
  return M;
}
/* geotechnical axial resistance of an H-pile (module 01) or the integral pile (module 13): r.hpileGeo / r.iab.geo */
/* PDRD: a figure of the printed report, its plot svg (the legend's small svgs come first in it) and the line styles named in the caption */
function pdrRDFig(root, cap, series) {
  const f = root && [...root.querySelectorAll('[data-pd-gfx="rpt"]')].find(e => (e.lastElementChild && e.lastElementChild.textContent || "").indexOf(cap) === 0), v = f && f.querySelector("svg[data-pdrd-plot]");
  return v ? { type: "figure", svg: pdrSvgHtml(v), caption: pdTx(f.lastElementChild).trim() + (series ? " Solid: nominal R_n; long dashes: factored \u03c6R_n; short dashes: side resistance R_s." : " Solid: load; dashes: resistance.") } : null;
}
function pdrGeoSub(g, title, dem, note) {
  const pu = g.wt && g.wt.STL > 0 ? "P_{u}" : dem;   // PDHW
  const st = [pdrS("perim", "Box perimeter and tip area", "A_{s}", "2(d + b_{f})", "", g.boxPerim_ft, "ft/ft", 3, { note: "box tip area A_p = " + fmt(g.boxArea_ft2, 3) + " ft\u00b2" })];
  if (g.tipSpt) st.push(pdrS("N160", "Tip N1,60 (\u03c3'v = " + fmt(g.tipSpt.sv, 3) + " ksf at " + fmt(g.tipSpt.z, 1) + " ft)", "N_{1,60}", "C_{N}N_{60}", pdrN(g.tipSpt.CN, 3) + "(" + pdrN(g.tipSpt.N, 0) + ")", g.tipSpt.N160, "", 2, { ref: "AASHTO LRFD 10th Ed. Art. 10.4.6.2.4" }));
  if (g.tipSpt) st.push(pdrS("qpraw", "Tip resistance from SPT (N1,60 = " + fmt(g.tipSpt.N160, 2) + ")", "q_{p}", "0.8\\,N_{1,60}\\,D_{b}/D \\le q_{L}", "0.8(" + pdrN(g.tipSpt.N160, 2) + ")(" + pdrN(g.Db, 2) + ")/" + pdrN(g.tipSpt.D, 3), g.tipSpt.qpRaw, "ksf", 2, { note: "q_L = " + fmt(g.qL, 1) + " ksf" }));
  st.push(pdrS("qp", "Unit tip resistance (" + g.tipModel + ")", "q_{p}", "", "", g.qp, "ksf", 2),
    pdrS("Rp", "Tip resistance (\u03c6 tip = " + fmt(g.phi_tip_stat, 2) + ")", "R_{p}", "q_{p}A_{p}", "", g.Rp, "kip", 1),
    pdrS("Rs", "Side resistance (sum of the layers in the table)", "\\Sigma R_{s}", "", "", g.Rs_comp, "kip", 1),
    pdrS("Rn", "Nominal resistance", "R_{n}", "R_{s} + R_{p}", pdrN(g.Rs_comp, 1) + " + " + pdrN(g.Rp, 1), g.Rn_comp, "kip", 1),
    ...(g.wt && g.wt.STL > 0 ? [pdrS("Wp", "Pile weight, nominal section, pile head to toe", "W", "\\gamma_{s}A\\,L", "0.490(" + pdrN(g.wt.A, 2) + "/144)(" + pdrN(g.wt.L, 1) + ")", g.wt.W, "kip", 2, { ref: "AASHTO LRFD 10th Ed. Table 3.5.1-1" }),   // PDHW
      pdrS("Pu", "Factored load on the soil", "P_{u}", "STL + \\gamma_{DC}W", pdrN(g.wt.STL, 1) + " + " + pdrN(g.wt.g, 2) + "(" + pdrN(g.wt.W, 2) + ")", g.wt.P, "kip", 1, { ref: "AASHTO LRFD 10th Ed. " + (g.wt.g > 1 ? "Table 3.4.1-2" : "Table 3.4.1-1") })] : []),
    pdrS("dc", "Compression: \u03c6_stat R_n \u2265 " + (dem === "STL" ? hpGeoDem(g.wt, 0).txt : "P_u") + (g.drv && g.drv.phiDyn ? " (pile-length estimate, Eq. C10.7.3.3-1)" : ""), "\\frac{" + pu + "}{\\phi_{stat}R_{n}}", "", "\\frac{" + pdrN(g.STL, 1) + "}{" + pdrN(g.phiRn_comp, 1) + "}", g.phiRn_comp > 0 ? g.STL / g.phiRn_comp : Infinity, "", 3, { ok: !!g.comp_pass, ref: "AASHTO LRFD 10th Ed. Art. 10.7.3.8.6" }));
  if (g.enableTension) st.push(pdrS("up", "Uplift (side resistance only): \u03c6_up R_s \u2265 T_u", "\\frac{T_{u}}{\\phi_{up}R_{s}}", "", "\\frac{" + pdrN(g.Tu, 0) + "}{" + pdrN(g.phiRn_up, 1) + "}", g.phiRn_up > 0 ? g.Tu / g.phiRn_up : Infinity, "", 3, { ok: !!g.up_pass }));
  else if (g.Rn_up != null) st.push(pdrS("Rnup", "Uplift resistance (side only; no uplift demand)", "\\phi_{up}R_{s}", "", "", g.phiRn_up, "kip", 1, { note: "R_n,up = " + fmt(g.Rn_up, 1) + " kip" }));
  const dr = [], D = g.drive, V = g.drv, iab = dem !== "STL";
  if (D) { dr.push(pdrS("lim", "Driving stress limit", "\\sigma_{dr,lim}", "0.9\\,\\phi_{da}\\,f_{y}", "0.9(" + pdrN(D.phiDa, 2) + ")(" + pdrN(D.Fy, 0) + ")", D.lim, "ksi", 1, { ref: "AASHTO LRFD 10th Ed. Art. 10.7.8" }));
    dr.push(D.stressC ? pdrS("sC", "WEAP compression driving stress", "\\frac{\\sigma_{dr,C}}{\\sigma_{dr,lim}}", "", "\\frac{" + pdrN(D.stressC.s, 1) + "}{" + pdrN(D.lim, 1) + "}", D.lim > 0 ? D.stressC.s / D.lim : null, "", 3, { ok: !!D.stressC.pass }) : pdrS("sC", "WEAP compression driving stress", "\\sigma_{dr,C}", "", "", "not entered", "", 2));
    if (D.stressT) dr.push(pdrS("sT", "WEAP tension driving stress", "\\frac{\\sigma_{dr,T}}{\\sigma_{dr,lim}}", "", "\\frac{" + pdrN(D.stressT.s, 1) + "}{" + pdrN(D.lim, 1) + "}", D.lim > 0 ? D.stressT.s / D.lim : null, "", 3, { ok: !!D.stressT.pass }));
    if (D.RndrEOD != null) dr.push(pdrS("eod", "End-of-driving criterion" + (D.formula ? " (driving formula, EOD)" : " (set-up / relaxation factor f)"), "R_{ndr,EOD}", D.formula ? "" : "R_{ndr}/f", D.formula ? "" : pdrN(D.Rndr, 1) + "/" + pdrN(D.fsu, 2), D.RndrEOD, "kip", 1, { ref: "AASHTO LRFD 10th Ed. Art. 10.7.3.4" }));
    if (D.hammer) dr.push(pdrS("ham", "Hammer capability (" + D.hammer.src + "): R_h \u2265 maximum driving resistance needed", "\\frac{R_{req}}{R_{h}}", "", "\\frac{" + pdrN(D.hammer.Rreq, 1) + "}{" + pdrN(D.hammer.Rh, 1) + "}", D.hammer.Rh > 0 ? D.hammer.Rreq / D.hammer.Rh : Infinity, "", 3, { ok: !!D.hammer.pass }));
    if (D.blow) dr.push(pdrS("blow", "Blow count limit (C10.7.8)", "\\frac{n}{n_{lim}}", "", "\\frac{" + pdrN(D.blow.n, 1) + "}{" + pdrN(D.blow.lim, 1) + "}", D.blow.lim > 0 ? D.blow.n / D.blow.lim : null, "", 3, { ok: !!D.blow.pass, note: "blows/in" })); }
  const mp = [];
  if (D && D.minPen) { const M = D.minPen;
    M.items.forEach((x, i) => mp.push(pdrS("mp" + i, "Minimum penetration criterion: " + x.l, "z", "", "", x.z, "ft", 1)));
    mp.push(pdrS("zmin", "Minimum penetration (governs: " + M.gov.l + ")" + (M.tipElMin != null ? ", tip El. " + fmt(M.tipElMin, 1) : ""), "z_{min}", "\\max(z_{i})", "", M.zMin, "ft", 1, { ref: "AASHTO LRFD 10th Ed. Art. 10.7.6" }),
      pdrS("toe", "Pile toe modelled \u2265 z_min; controlling tip " + fmt(M.ctrlZ, 1) + " ft" + (M.tipElCtrl != null ? " (El. " + fmt(M.tipElCtrl, 1) + ")" : "") + ", " + M.ctrlSrc, "\\frac{z_{min}}{z_{toe}}", "", "\\frac{" + pdrN(M.zMin, 1) + "}{" + pdrN(M.toeNow, 1) + "}", M.toeNow > 0 ? M.zMin / M.toeNow : Infinity, "", 3, { ok: !!M.pass }),
      pdrS("RdrMin", "Driving resistance to reach z_min (no scour, unfactored)", "R_{n,stat}", "", "", M.RdrMin, "kip", 1)); }
  const fm = [];
  if (V && V.phiDyn) fm.push(pdrS("phiDyn", "Field method: " + V.label + " (Table 10.5.5.2.3-1" + (V.grpFac < 1 ? ", \u00d70.80 small group" : "") + (V.xPhi ? "; Extreme Event 1.0" : "") + ")", "\\phi_{dyn}", "", "", V.phiDyn, "", 3),
    pdrS("Rnreq", "Nominal resistance required", "R_{n}", "\\frac{" + pu + "}{\\phi_{dyn}}", "\\frac{" + pdrN(g.STL, 1) + "}{" + pdrN(V.phiDyn, 3) + "}", V.Rn_req, "kip", 1),
    pdrS("Rsc", "Side resistance lost to scour (10.7.3.6)", "R_{s,scour}", "\\text{bias}\\cdot R_{s}", pdrN(V.bias, 2) + "(" + pdrN(V.Rs_scour, 1) + ")", V.Rs_scour_b, "kip", 1),
    V.Rdd > 0 ? pdrS("Rdd", "Downdrag side resistance (CTDOT BDM)", "R_{dd}", "", "", V.Rdd, "kip", 1) : null,
    pdrS("Rndr", "Required nominal driving resistance", "R_{ndr}", "R_{n} + R_{s,scour}" + (V.Rdd > 0 ? " + R_{dd}" : ""), "", V.Rndr, "kip", 1));
  // PDNP: neutral plane and drag load, worked
  const npS = [], N = g.np;
  if (N) { const f1 = v => pdrN(v, 1), A = x => "AASHTO LRFD 10th Ed. " + x;
    npS.push(pdrS("npRs", "Side resistance over the full contact length, no scour removed" + (N.bias !== 1 ? ", bias " + fmt(N.bias, 2) : ""), "R_{s}", "\\Sigma q_{s}\\,p\\,h", "", N.Rs, "kip", 1, { ref: A("Art. 10.7.1.6.2") }),
      pdrS("npRt", "Tip resistance mobilized, " + fmt(100 * N.t, 0) + " %", "R_{t}", "t\\,R_{p}", pdrN(N.t, 2) + "(" + f1(N.Rp) + ")", N.Rt, "kip", 1));
    if (N.rigid) npS.push(pdrS("npz", "Neutral plane: the toe cannot move, bottom of the settling soil", "z_{NP}", "", "", N.z, "ft", 2, { ref: A("Art. 10.7.3.7") }));
    else npS.push(pdrS("npS", "Side resistance above the neutral plane, from Q_d + S(z) = [R_s \u2212 S(z)] + R_t" + (N.over ? " (negative: no neutral plane)" : N.Sreq >= N.Rs ? " (not less than R_s: neutral plane at the toe)" : ""), "S(z_{NP})", "\\frac{R_{s} + R_{t} \\minus Q_{d}}{2}", "\\frac{" + f1(N.Rs) + " + " + f1(N.Rt) + " \\minus " + f1(N.Qd) + "}{2}", N.Sreq, "kip", 1, { ref: A("Art. C10.7.2.3.1") }),
      pdrS("npz", "Neutral plane, depth below grade" + (N.limited ? " (limited to the bottom of the settling soil; equilibrium at " + fmt(N.zEq, 2) + " ft)" : "") + (N.layer ? ", in layer " + N.layer + " (" + N.layerType + ")" : ""), "z_{NP}", "", "", N.z, "ft", 2));
    npS.push(pdrS("npDR", "Drag load of a single pile", "DR", "p\\,\\Sigma q_{s}h", (N.bias !== 1 ? pdrN(N.bias, 2) + "(" : "") + pdrN(N.perim, 3) + "(" + (N.parts.map(q => pdrN(q.qs, 3) + "(" + pdrN(q.h, 2) + ")").join(" + ") || "0") + ")" + (N.bias !== 1 ? ")" : ""), N.DR, "kip", 1, { ref: A("Art. 3.11.8") }));
    if (N.grp) npS.push(pdrS("npG", "Group perimeter shear per pile (\u03c4 = S_u in clay, q_s in sand; 2X + 2Y = " + fmt(N.grp.per, 1) + " ft, " + N.grp.n + " piles)", "DR_{g}", "\\frac{(2X + 2Y)\\Sigma\\tau h}{n}", "\\frac{" + f1(N.grp.per) + "(" + pdrN(N.tau, 2) + ")}{" + N.grp.n + "}", N.grp.DR, "kip", 1, { ref: A("Art. C3.11.8") }),
      pdrS("npDp", "Drag load per pile, the greater", "DR", "\\max", "\\max(" + f1(N.DR) + ",\\," + f1(N.grp.DR) + ")", N.DRp, "kip", 1));
    npS.push(pdrS("npQ", "Nominal load at the neutral plane, single pile", "Q_{NP}", "Q_{d} + DR", f1(N.Qd) + " + " + f1(N.DR), N.Q, "kip", 1, { note: "resistance below it " + fmt(N.Rbelow, 1) + " kip" })); }
  if (iab && g.Rn_comp > 0) fm.push(pdrS("phiB", "Resistance factor sent to the abutment calculator (pileResults)", "\\phi", "\\frac{\\phi_{stat}R_{n}}{R_{n}}", "\\frac{" + pdrN(g.phiRn_comp, 1) + "}{" + pdrN(g.Rn_comp, 1) + "}", g.phiRn_comp / g.Rn_comp, "", 4, { note: "R_n,up = " + fmt(g.Rn_up, 1) + " kip, \u03c6_up = " + (g.Rn_up > 0 ? fmt(g.phiRn_up / g.Rn_up, 4) : "\u2014") }));
  return { title: pdrTitle(title), items: [{ type: "table", caption: "Side resistance by layer", head: ["Layer", "z (ft)", g.nCorr ? "\u03c3'v mid (ksf) \u00b7 C\u0304_N \u00d7 N60 = N1,60" : "N1,60", "q_s (ksf)", "A_s (ft\u00b2)", "R_s (kip)", "\u03c6"], rows: g.rows.map(row => [row.type, fmt(row.zTop, 1) + "\u2013" + fmt(row.zBot, 1), row.spt ? (g.nCorr ? fmt(row.spt.sv, 2) + " \u00b7 " + fmt(row.spt.CN, 3) + " \u00d7 " + fmt(row.spt.N, 0) + " = " + fmt(row.spt.N160, 1) : fmt(row.spt.N160, 1)) : "\u2014", { t: fmt(row.qs, 3), n: true }, { t: fmt(row.As, 1), n: true }, { t: fmt(row.Rs_layer, 1), n: true }, { t: fmt(row.phi_stat, 2), n: true }]) },
    pdrItem("geo", [{ title: "Tip and side resistance", ref: "AASHTO LRFD 10th Ed. Art. 10.7.3.8.6, Table 10.5.5.2.3-1", steps: st }, { title: "Drivability", ref: "AASHTO LRFD 10th Ed. Art. 10.7.8", steps: dr }, { title: "Minimum penetration", ref: "AASHTO LRFD 10th Ed. Art. 10.7.6", steps: mp }, { title: iab ? "Field method and values sent to the abutment" : "Field method (required driving resistance)", ref: "AASHTO LRFD 10th Ed. Table 10.5.5.2.3-1", steps: fm }, { title: "Neutral plane and drag load", ref: "AASHTO LRFD 10th Ed. Art. 3.11.8, 10.7.1.6.2, 10.7.3.7", steps: npS }]),
    N ? { type: "table", caption: "Neutral plane: nominal load and resistance along the pile, single pile", head: ["z (ft below grade)", "Load Q_d + S(z) (kip)", "Resistance R_s \u2212 S(z) + t\u00b7R_p (kip)", ""], rows: N.pts.map(q => [{ t: fmt(q.z, 2), n: true }, { t: fmt(q.Q, 1), n: true }, { t: fmt(q.R, 1), n: true }, q.np ? "neutral plane" : ""]) } : null,
    ...(N ? hpNPNotes(N, PDRP.cur ? PDRP.cur.I : {}, g).map(t => note(t)) : []),
    g.nCorr ? note("SPT basis: N60 entered; N1,60 = C\u0304_N\u00b7N60, C_N = 0.77\u00b7log10(40/\u03c3'v) \u2264 2.0, \u03c3'v = \u03a3\u03b3'h; C\u0304_N averaged over \u2264 1 ft slices of each layer's contact length; tip: C_N at the toe (10.4.6.2.4).") : note("SPT basis: N1,60 entered (no correction applied)."),
    g.zScour > 0 ? note("Design scour " + fmt(g.zScour, 1) + " ft: no side resistance above it; tip penetration D_b counted below it (AASHTO LRFD 10th Ed. 10.7.3.6).") : null,
    iab ? null : note(hpWtNote(g.wt)),   // PDHW
    note("[[tab:geo|On screen: Geotechnical tab]]")].filter(Boolean) };
}
/* the Report output tab: mounts the shared viewer when the tab is shown and whenever the results change while it is shown;
   chips = the print-section chooser groups (same selection as Print / Preview) */
function PdReportTab({ I, r, pyRes, pcr, sel, setSel }) {
  PDRP.cur = { I, r, pyRes, pcr, sel, setSel };   /* PDRX: the latest results, for printing from another output tab (memory only) */
  const host = React.useRef(null);
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {   // re-render when the output tab changes (the strip sets data-otab-active on .main-col)
    const main = host.current && host.current.closest(".main-col"); if (!main || !("MutationObserver" in window)) return;
    const mo = new MutationObserver(() => setTick(t => t + 1)); mo.observe(main, { attributes: true, attributeFilter: ["data-otab-active"] }); return () => mo.disconnect();
  }, []);
  React.useEffect(() => {
    const el = host.current; if (!el) return;
    const main = el.closest(".main-col"); if (!main || main.getAttribute("data-otab-active") !== "report") return;
    const box = el.querySelector(".pd-rpt-host");
    if (!window.SharedReport || !window.SharedSteps) { box.innerHTML = '<div class="pd-rpt-err">shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.</div>'; return; }
    if (PDRP.imgsFor !== r) { PDRP.imgsFor = r; PDRP.imgs = null; const tok = r;   // the print preview's Plotly charts as images (async), then mount again
      setTimeout(() => pdrPlotImages(pdrD11()).then(im => { if (PDRP.imgsFor === tok && im.length) { PDRP.imgs = im; setTick(x => x + 1); } }).catch(() => {}), 600); }
    const t = setTimeout(() => {   // after the hidden PrintReport has rendered with the same results
      let M; try { M = pdrModel(I, r, pyRes, pcr, sel); pdrExtras(pdrD11(), M.model, PDRP.imgsFor === r ? PDRP.imgs : null); pdrSym(M.model); } catch (e) { console.error(e); box.innerHTML = '<div class="pd-rpt-err">Report error: ' + String(e && e.message).replace(/</g, "&lt;") + "</div>"; return; }
      const chips = '<span class="rp-chips" aria-label="Report sections">' + M.present.map(g => '<label class="rp-chip"><input type="checkbox" data-pdgrp="' + g + '"' + (sel && sel[g] === false ? "" : " checked") + "> " + RPT_GRP_LABEL[g] + "</label>").join("") + "</span>";
      const api = SharedReport.mount(box, M.model, { closed: PDRP.closed, controls: chips, stick: (() => { const cs = getComputedStyle(document.documentElement); return (parseFloat(cs.getPropertyValue("--ci-h")) || 0) + (parseFloat(cs.getPropertyValue("--ot-h")) || 0); })(), onGoto: name => { if (window.__pdSetOutTab) window.__pdSetOutTab(name); const sc = pdPanelOf(main); if (sc) sc.scrollTop = 0; else window.scrollTo({ top: Math.max(0, main.getBoundingClientRect().top + window.scrollY - 60), behavior: "auto" }); } });
      PDRP.doc = api.doc; PDRP.last = { I, r, pyRes, pcr };   // in memory only (tests read the results the report was built from)
      pdpdfAttach(box, M.model, I);   // PDPDF: "Save PDF" after Print report
      pdReviewAttach(box, I);   // PDRV
      box.querySelectorAll("[data-pdgrp]").forEach(cb => cb.addEventListener("change", () => { const n = Object.assign({}, sel || {}); if (cb.checked) delete n[cb.dataset.pdgrp]; else n[cb.dataset.pdgrp] = false; setSel(n); }));
    }, 0);
    return () => clearTimeout(t);
  }, [I, r, pyRes, pcr, sel, tick]);
  return React.createElement("div", { ref: host, "data-otab-fixed": "report", id: "pd-report-tab", style: { order: 999 }, className: "pd-rpt no-print bg-white border border-slate-200 rounded-md px-3 py-2" },
    React.createElement("div", { className: "pd-rpt-host" }));
}
/* PDPDF (2026-12-08): "Save PDF" after Print report (kept): the same report model written as a PDF with bookmarks of the § sections and
   subsections, contents with page numbers and "see §" links (shared/report-pdf.js, as Steel / PS Bridge PDFX, Retaining Wall RWPDF);
   display only: no computed value, no saved data, no localStorage key. PD-3 (2026-12-13): shared/report-pdf.js (RPFIX, 2026-12-08)
   draws the charts' <img src="data:image/svg+xml,…"> as vectors and writes the characters its fonts lack with stand-ins itself, so this
   tool's chart copy (pdpdfModel) and its stand-in list were removed. YSUB (2026-12-13): the last one (ᵧ written as y) moved to the
   shared file too, so the model goes to the PDF writer as it is. */
/* PDRV (2026-12-31, as Steel Bridge Design; shared/report-review.js): "Markup" on the Report: comments on a step, a table or selected text,
   the reviewed copy (one .html file), the comments in print, the contents sidebar. The comments stay in this browser, per job no. and
   project name; nothing is written into the project. */
const PD_REVIEW_KEY = "piledesigner.reportReview.v1";
const PD_REVIEW = window.SharedReportReview ? SharedReportReview.create({ key: PD_REVIEW_KEY, tocKey: "piledesigner.reportToc", title: "Pile Designer" }) : null;
function pdReviewAttach(box, I) {
  if (PD_REVIEW && box) try {
    PD_REVIEW.attach(box, { P: { project: { number: I.projNum, name: I.projName } } });
    const g = box.querySelector(".rp-body"), nav = box.querySelector(".rp-toc"), grip = box.querySelector(".sbr-grip");   // until the contents are resized: the narrow column's own width (the @container rule of .pd-rpt), so the tables fit
    if (g && nav && grip && box.clientWidth <= 900 && !localStorage.getItem(PD_REVIEW.TOC_KEY)) { g.style.gridTemplateColumns = ""; grip.style.left = (nav.offsetWidth + 4) + "px"; }
  } catch (e) { console.error(e); }
}
function pdpdfAttach(box, model, I) {
  if (!window.SharedReportPdf || !box || !model) return;
  try { SharedReportPdf.attach(box, model, { file: (String((I && I.projName) || "").trim() || "pile-design") + "-report" }); } catch (e) { console.error(e); }
}
/* PDRX (2026-11-02): Print from any output tab. pdrPrintPrep() shows the Report output tab for the print only (the data-otab-active
   attribute; the remembered output tab, micropile_lrfd_outTab_v1, is not written) and mounts the Report now, so shared/report.js's own
   beforeprint listener (registered after the inline one before it) sets the running header; afterprint puts the tab of before back.
   pdrPrintAny() (the Print buttons) also waits for the chart images first. */
function pdrBuildNow() {
  const c = PDRP.cur, main = document.querySelector(".app-shell .main-col"), box = document.querySelector("#pd-report-tab .pd-rpt-host");
  if (!c || !main || !box || !window.SharedReport || !window.SharedSteps) return false;
  const M = pdrModel(c.I, c.r, c.pyRes, c.pcr, c.sel); pdrExtras(pdrD11(), M.model, PDRP.imgsFor === c.r ? PDRP.imgs : null); pdrSym(M.model);
  const api = SharedReport.mount(box, M.model, { closed: PDRP.closed });
  PDRP.doc = api.doc; PDRP.last = { I: c.I, r: c.r, pyRes: c.pyRes, pcr: c.pcr };
  pdpdfAttach(box, M.model, c.I);   // PDPDF
  pdReviewAttach(box, c.I);   // PDRV
  return true;
}
function pdrPrintPrep() {
  const main = document.querySelector(".app-shell .main-col"); if (!main || !PDRP.cur || document.body.classList.contains("rp-printing")) return false;
  const act = main.getAttribute("data-otab-active"); pdrHold(true);   // PDSP
  if (act !== "report") { PDRP.back = act; main.setAttribute("data-otab-active", "report"); }
  if (act !== "report" || !PDRP.doc || !PDRP.last || PDRP.last.r !== PDRP.cur.r) { try { pdrBuildNow(); } catch (e) { console.error(e); } }
  return true;
}
async function pdrPrintAny() {
  if (!window.SharedReport || !window.SharedSteps || !PDRP.cur) { window.print(); return; }
  pdrPrintPrep();
  const c = PDRP.cur;
  if (PDRP.imgsFor !== c.r || !PDRP.imgs) { PDRP.imgsFor = c.r; try { PDRP.imgs = await pdrPlotImages(pdrD11()); } catch (e) { PDRP.imgs = null; } }
  try { pdrBuildNow(); } catch (e) { console.error(e); }
  if (PDRP.doc) SharedReport.print(PDRP.doc); else window.print();
}
window.addEventListener("afterprint", () => { pdrHold(false); const b = PDRP.back; PDRP.back = null; const main = document.querySelector(".app-shell .main-col"); if (b && main) main.setAttribute("data-otab-active", b); });
/* Ctrl+P while the Report tab is shown prints the report alone (shared/report.js print layout and running header) */
function pdrWillPrint() { const m = document.querySelector(".app-shell .main-col"); return !!(PDRP.doc && m && m.getAttribute("data-otab-active") === "report" && !document.querySelector(".report-preview-show")); }
window.addEventListener("beforeprint", () => {
  if (!pdrWillPrint() || document.body.classList.contains("rp-printing")) return;
  let box = document.getElementById("rp-print"); if (!box) { box = document.createElement("div"); box.id = "rp-print"; document.body.appendChild(box); }
  box.innerHTML = '<div class="rp"><article class="rp-doc">' + SharedReport.html(PDRP.doc, { lazy: false }) + "</article></div>";
  document.body.classList.add("rp-printing");
});

