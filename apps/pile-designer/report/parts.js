/* apps/pile-designer/report/parts.js — the pieces of the calculation report. */
/* ============================================================
   PROFESSIONAL CALCULATION REPORT
   Formatted as a sealed structural calc package.
============================================================ */
/* Report look (2026-10-10): UI sans for labels, Times for text, navy #16304F. */
const RPT_UI = "-apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif";
const RPT_SERIF = "\"Times New Roman\", Times, \"Liberation Serif\", serif";
/* Report section groups (print-section chooser). Each RptHeading carries its
   group so the chooser can hide the section that holds it (CSS only). */
const RPT_GRP_ORDER = ["inputs", "basis", "geom", "geo", "simp", "tier2", "lat", "struct", "cap", "test", "group", "summary"];
const RPT_GRP_LABEL = { inputs: "Input summary", basis: "Scope, references & assumptions", geom: "Geometry & limits", geo: "Geotechnical", simp: "Simplified Method", tier2: "Tier 2", lat: "Lateral (p-y)", struct: "Structural", cap: "Cap & connection", test: "Load test", group: "Group", summary: "Summary of results & conclusion" };
function rptGrpFor(n) {
  const s = String(n);
  if (s === "A") return "inputs";
  if (s === "B" || s === "C" || s === "D") return "basis";
  if (s === "S") return "summary";
  if (s === "G") return "geom";
  if (/^01[a-d]$/.test(s)) return "simp";
  if (s === "12") return "tier2";
  if (s === "01" || s === "09") return "geo";
  if (/^02/.test(s)) return "lat";
  if (s === "06" || s === "07") return "cap";
  if (s === "08") return "test";
  if (s === "11") return "group";
  return "struct";
}
/* OK / NG badge on a report module heading: the status of the same on-screen
   module (read from its data-status), so screen and report always agree.
   "03-09" (H-pile structural block) combines its modules. G is not badged:
   its report section lists materials and geometry, not the limit checks --
   except the F40 (O23) "G Code-Limit Checks" heading (badge: true). */
const RptStatCtx = React.createContext({});
function rptStatusFor(n, stat, badgeG) {
  const s = String(n);
  if (s === "G" && !badgeG) return null;
  const ids = s === "03\u201309" ? ["03", "04", "05", "07", "09"] : [s];
  const v = ids.map(i => stat[i]).filter(x => x === "ok" || x === "ng");
  if (!v.length) return null;
  return v.indexOf("ng") >= 0 ? "ng" : "ok";
}
const RPT_SEL_KEY = "micropile_lrfd_printSel_v1";
function loadRptSel() {
  try { const v = JSON.parse(window.localStorage.getItem(RPT_SEL_KEY) || "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}
function saveRptSel(v) { try { window.localStorage.setItem(RPT_SEL_KEY, JSON.stringify(v)); } catch (e) {} }
/* PDRX (2026-11-02): fitPrintReport (fitting the print preview / printed PrintReport to the page) retired with the print preview. */
/* D11 (2026-10-18): calculation-sheet report in the Gusset Plate Rating / ST-Girder format --
   cover with title block, references, numbered table of contents (links), numbered sections n
   and subsections n.k, a D/C result line per check, and the print header / "Page X of Y" footer
   (@page margin boxes, pdPageCss). Display only: every number is the one the report already
   printed (resultRows, r, pyRes); nothing is computed here except the numbering and the result
   line's D/C = |demand| / capacity (the Summary-of-checks rule, UtilizationDashboard).
   Numbering: after each render rptNumberScan reads the report's module headings (.rpt-h) in
   order (sections unticked in the print chooser left out). Consecutive headings of the same
   kind form one section (rptSecGrpFor); a section with several headings numbers them n.k, a
   section with one heading numbers its input groups (.rpt-sub[data-sk]) n.k. */
const RptNumCtx = React.createContext(null);
function rptSecGrpFor(n) {
  const s = String(n);
  if (s === "A") return "inputs";
  if (s === "B" || s === "C" || s === "D") return "basis";
  if (s === "G") return "geom";
  if (s === "02R" || s === "02F") return "latres";
  if (s === "11") return "group";
  if (s === "S") return "summary";
  return "checks";
}
const RPT_SEC_TITLE = { basis: "Scope, Criteria & Assumptions", geom: "Materials, Geometry & Code Limits", checks: "Design Checks", latres: "Lateral Analysis \u2014 Results & Figures", group: "Pile Group" };
function rptHKey(n, title) { return String(n) + "|" + String(title); }
function rptNumberScan(root, sel) {
  const pfx = root.closest(".report-preview-show") ? "rptpv-" : "rpt-";
  const hs = [...root.querySelectorAll(".rpt-h[data-key]")].filter(h => !(sel && sel[h.getAttribute("data-rgrp")] === false));
  const secs = [];
  hs.forEach(h => { const g = rptSecGrpFor(h.getAttribute("data-n")); const last = secs[secs.length - 1]; if (last && last.g === g) last.hs.push(h); else secs.push({ g, hs: [h] }); });
  const byKey = {}, byMod = {}, toc = [];
  secs.forEach((s, i) => {
    const n = String(i + 1), id = pfx + "s" + n, h0 = s.hs[0];
    const single = s.hs.length === 1;
    const title = single ? h0.getAttribute("data-title") : (RPT_SEC_TITLE[s.g] || h0.getAttribute("data-title"));
    const subs = [];
    if (single) {
      byKey[h0.getAttribute("data-key")] = { single: true, num: n, id, title };
      if (!byMod[h0.getAttribute("data-n")]) byMod[h0.getAttribute("data-n")] = { num: n, id, title };
      const box = h0.parentElement;
      if (box) [...box.querySelectorAll(".rpt-sub[data-sk]")].forEach((e, k) => {
        const num = n + "." + (k + 1), sid = id + "-" + (k + 1);
        byKey["sub|" + e.getAttribute("data-sk")] = { num, id: sid };
        subs.push({ num, title: e.getAttribute("data-sk"), id: sid });
      });
    } else {
      s.hs.forEach((h, k) => {
        const num = n + "." + (k + 1), sid = id + "-" + (k + 1), t = h.getAttribute("data-title");
        byKey[h.getAttribute("data-key")] = { num, id: sid, title: t, sec: k === 0 ? { num: n, id, title } : null };
        if (!byMod[h.getAttribute("data-n")]) byMod[h.getAttribute("data-n")] = { num, id: sid, title: t };
        subs.push({ num, title: t, id: sid, mod: h.getAttribute("data-n") });
      });
    }
    toc.push({ num: n, title, id, g: s.g, subs });
  });
  return { pfx, byKey, byMod, toc };
}
/* the report heading where a Summary-of-Results row is worked (first match that is printed) */
function rptModFor(name, pileType) {
  const L = String(name);
  if (pileType === "iab") {
    if (/Tier 2/.test(L)) return ["12"];
    if (/^Geotech/.test(L)) return ["13"];   // PDA-IAB
    if (L === IAB_ELIG_LBL) return ["01a"];
    if (/^Required pile length|^Designed pile length/.test(L)) return ["01d"];   // PDA-IAB2
    return ["01c"];
  }
  const m = checkNoFor(L, pileType);
  if (pileType === "hpile" && ["03", "04", "05", "07", "09"].indexOf(m) >= 0) return [m, "03\u201309"];
  if (m === "02") return ["02", "02R"];
  if (m === "G" && pileType !== "hpile") return [rptHKey("G", "Code-Limit Checks"), "G"];   // micropile: the Module G code-limit checks
  if (m === "11") return [rptHKey("11", "Pile Group \u2014 Axial Efficiency & Block Failure"), "11"];
  return [m];
}
function rptTargetOf(num, mods) {
  if (!num || !num.byMod) return null;
  for (const m of mods) {
    const t = m.indexOf("|") > 0 ? num.byKey[m] : num.byMod[m];   // a heading key ("n|title") or a module number
    if (t) return Object.assign({ mod: m.split("|")[0] }, t);
  }
  return null;
}
/* result text of one Summary-of-Results row: D/C = |demand| / capacity, as the Summary of
   checks (UtilizationDashboard); rows that are not a ratio print what the summary table prints */
function rptResText(row, I, r) {
  const [name, cap, unit, dem, pass] = row;
  if (r.lateralNoConv && I.pileType !== "iab" && PY_LAT_ROW.test(name)) return "p-y did not converge";
  if (I.pileType === "iab" && name === IAB_ELIG_LBL) return iabEligText(I, pass);
  if (/stability/i.test(name)) return pass ? "stable" : "unstable";
  if (/geometry consistency/i.test(name)) return pass ? "consistent" : "inconsistent";   // PDA-M2
  if (/^Other check not satisfied/.test(name)) return "see the module status";   // PDA-M2
  if (/^Required pile length/.test(name)) return "L = " + fmt(dem, 0) + " " + unit + " (not a ratio)";
  if (!(cap > 0) && Math.abs(dem) > 0 && !pass) return "capacity 0";
  return "D/C = " + fmt(cap > 0 ? Math.abs(dem) / cap : 0, 2);
}
/* "Results -- <section>": one line per check whose calculation is printed in this section */
function RptResults({ grp, rows, I, r }) {
  const num = React.useContext(RptNumCtx);
  if (!num || !num.toc) return null;
  const sec = num.toc.find(s => s.g === grp);
  if (!sec) return null;
  const list = (rows || []).map(row => ({ row, t: rptTargetOf(num, rptModFor(row[0], I.pileType)) }))
    .filter(x => x.t && ((g => g === "latres" ? "checks" : g)(rptSecGrpFor(x.t.mod))) === grp)   // a check worked in 02R (H-pile stability) is listed with the design checks
    .sort((a, b) => a.t.num.localeCompare(b.t.num, undefined, { numeric: true }));
  if (!list.length) return null;
  const e = React.createElement;
  return e("div", { className: "rpt-results" },
    e("div", { className: "rpt-resh" }, "Results \u2014 " + sec.num + ". " + sec.title),
    list.map(({ row, t }, i) => e("div", { key: i, className: "rpt-resline" },
      e("div", null, row[0] + ":"),
      e("div", null, e("b", null, rptResText(row, I, r)), " ", e("span", { className: "rpt-refi" }, "(" + row[5] + "; ", e("a", { href: "#" + t.id }, "\u00a7" + t.num), ")")),
      e("div", { className: "rpt-resst" + (row[4] ? "" : " rpt-fail") }, e("b", null, row[4] ? "PASS" : "FAIL")))));
}
/* CLAUDE.md section 6 links. On screen: "Worked in: <value> -> <Tab> . <module>" (opens the
   output tab and the module, scrolls, flashes). In the report: "<value>: see section n.k". */
function pdGotoModule(id) {
  if (!jumpToModule(id)) return;
  const s = document.getElementById(id);
  // an attribute, not a class: React re-renders the section's className when the module opens
  if (s) { s.removeAttribute("data-pd-wkflash"); void s.offsetWidth; s.setAttribute("data-pd-wkflash", "1"); setTimeout(() => s.removeAttribute("data-pd-wkflash"), 1500); }
}
function PdWorkedIn({ I, items }) {
  const e = React.createElement;
  const tabOf = m => { const t = outTabFor({ getAttribute: a => a === "data-module" ? m : null }, I.pileType); return (OUT_TABS.find(x => x[0] === t) || ["", ""])[1]; };
  return e("div", { className: "pd-wk" }, "Worked in: ",
    items.map((it, i) => e(React.Fragment, { key: i }, i ? " \u00b7 " : null,
      e("button", { type: "button", className: "pd-wkA", onClick: () => pdGotoModule("module-" + it.mod), title: "Show the module where this value is worked" },
        it.txt, " \u2192 ", tabOf(it.mod), " \u00b7 ", it.mod, " ", it.title))));
}
function RptSee({ items, pre }) {
  const num = React.useContext(RptNumCtx);
  const e = React.createElement;
  const list = items.filter(it => !it.opt || rptTargetOf(num, it.mods));   // opt: left out when that part is not printed
  if (!list.length) return null;
  return e("div", { className: "rpt-see" }, pre || null,
    list.map((it, i) => {
      const t = rptTargetOf(num, it.mods);
      return e(React.Fragment, { key: i }, i ? " \u00b7 " : null,
        t ? e("a", { href: "#" + t.id }, it.txt + ": see \u00a7" + t.num) : it.txt + ": see Module " + String(it.mods[0]).split("|")[0] + " (not in this printout)");
    }));
}
/* page header / footer while printing (margin boxes; Chromium 131+) */
function pdPageCss(I, rptDate) {
  const esc = v => String(v == null || String(v).trim() === "" ? "\u2014" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");
  const desc = (I.projSubject && String(I.projSubject).trim()) ? I.projSubject : (I.pileType === "iab" ? "Integral abutment pile" : I.pileType === "hpile" ? "Driven H-pile" : "Drilled micropile");
  const box = "font: 9.5pt 'Times New Roman', Times, serif; color: #000; white-space: pre; vertical-align: bottom; padding-bottom: 6pt;";
  return "@media print { @page { size: letter portrait; margin: 0.95in 0.6in 0.7in 0.6in;" +
    " @top-left { content: \"Project No: " + esc(I.projNum) + "\\A Description: " + esc(String(desc).slice(0, 38)) + "\"; " + box + " text-align: left; }" +
    " @top-center { content: \"Computed By: " + esc(I.projBy) + "\\A Checked By: " + esc(I.projChk) + "\"; " + box + " text-align: left; }" +
    " @top-right { content: \"Date: " + esc(rptDate) + "\\A Date: \u2014\"; " + box + " text-align: right; }" +
    " @bottom-left { content: \"" + esc(I.projName || "Untitled") + " (Pile Designer)\"; font: 9pt 'Times New Roman', Times, serif; vertical-align: top; padding-top: 6pt; }" +
    " @bottom-right { content: \"Page \" counter(page) \" of \" counter(pages); font: 9pt 'Times New Roman', Times, serif; vertical-align: top; padding-top: 6pt; } } }";
}
/* report look of the D11 parts (cover, front matter, section headings, result lines, links) */
const RPT_D11_CSS = [
  ".print-only a { color: inherit; text-decoration: none; }",
  ".print-only .rpt-cover { min-height: 8.6in; display: flex; flex-direction: column; justify-content: center; break-after: page; page-break-after: always; }",
  ".print-only .rpt-cover-t { text-align: center; margin-bottom: 26pt; color: #000; }",
  ".print-only .rpt-cover-k { font: 9pt Arial, Helvetica, sans-serif; letter-spacing: 1px; text-transform: uppercase; color: #5A6B80; }",
  ".print-only .rpt-cover-t h1 { font: 700 23pt/1.2 Arial, Helvetica, sans-serif; margin: 8pt 0 14pt; }",
  ".print-only .rpt-cover-t p { font: 700 13pt Arial, Helvetica, sans-serif; margin: 0 0 6pt; }",
  ".print-only .rpt-cover-t .rpt-cover-p { font-weight: 400; font-size: 11pt; }",
  ".print-only .rpt-front { break-after: page; page-break-after: always; color: #000; }",
  ".print-only .rpt-front h2 { font: 700 12pt 'Times New Roman', Times, serif; text-decoration: underline; text-transform: uppercase; margin: 10pt 0 8pt; }",
  ".print-only .rpt-refs { border-collapse: collapse; margin: 0 0 14pt; font-size: 10.5pt; } .print-only .rpt-refs td { padding: 1pt 14pt 3pt 0; vertical-align: top; }",
  ".print-only .rpt-toc, .print-only .rpt-toc ol { list-style: none; margin: 0; padding: 0; } .print-only .rpt-toc > li { margin: 4pt 0; font-size: 11pt; } .print-only .rpt-toc ol { padding-left: 20pt; font-size: 10pt; } .print-only .rpt-toc ol li { margin: 1pt 0; }",
  ".print-only .rpt-small { font-size: 9.5pt; margin-top: 16pt; color: #333; }",
  ".print-only .rpt-sech { font: 700 12pt 'Times New Roman', Times, serif !important; color: #000; margin: 0 0 8pt !important; display: flex; align-items: baseline; gap: 6pt; break-after: avoid; page-break-after: avoid; }",
  ".print-only .rpt-sech .rpt-sect { text-decoration: underline; text-transform: uppercase; font-size: 12pt !important; color: #000 !important; }",
  ".print-only .rpt-sech1 { border-bottom: 0 !important; padding-bottom: 0 !important; }",
  ".print-only .rpt-hnum { font-family: 'Times New Roman', Times, serif; font-weight: 700; color: #000; font-size: 13px; }",
  ".print-only .rpt-sech .rpt-hnum { font-size: 12pt; }",
  "@media print { .print-only .rpt-sech { break-before: page; page-break-before: always; } }",
  ".print-only .rpt-results { margin: 12pt 0 10pt; border-bottom: 0.8pt solid #000; font-family: 'Times New Roman', Times, serif; color: #000; }",
  ".print-only .rpt-resh { font-weight: 700; font-size: 11pt; margin: 0 0 2pt; break-after: avoid; page-break-after: avoid; }",
  ".print-only .rpt-resline { display: grid; grid-template-columns: 2.25in 1fr 0.6in; gap: 0 10pt; align-items: baseline; padding: 3pt 0; border-top: 0.6pt solid #000; font-size: 10.5pt; break-inside: avoid; page-break-inside: avoid; }",
  ".print-only .rpt-resst { text-align: right; } .print-only .rpt-fail { text-decoration: underline; color: #B91C1C; }",
  ".print-only .rpt-refi { font-size: 9pt; font-style: italic; }",
  ".print-only .rpt-see { font-family: 'Times New Roman', Times, serif; font-size: 10px; font-style: italic; color: #334155; margin: 1px 0 6px 12px; }"
].join("\n");
/* references the tool cites, per pile type (article lists from the module and report cites) */
function pileRefs(I) {
  const ed = "AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024)";
  // ET1 (2026-10-19): follow the owner -- IAB agency preset MassDOT / CTDOT: the owner manual is written to the 9th Ed.
  const iabOwn = I.pileType === "iab" ? ({ massdot: "MassDOT", ctdot: "CTDOT" })[I.iabAgencyPreset] : null;
  const edIab = iabOwn ? ed + " (calculations follow the 10th Ed.; the " + iabOwn + " bridge manual is written to the 9th Ed.)" : ed;
  const py = ["p-y models", "Reese et al. (1974) sand; Matlock (1970) soft clay; Welch & Reese (1972) stiff clay; Reese (1997) weak rock; Georgiadis (1983) layering; Davisson & Robinson (1965) fixity"];
  const geo = ["Project", "Geotechnical report and contract drawings (by others)"];
  if (I.pileType === "iab") return [
    ["MassDOT BM", "MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part I, \u00a73.10 Integral Abutment Bridges \u2014 \u00a73.10.2, \u00a73.10.10, \u00a73.10.11.1\u2013.5, Tables 3.10.11-1 to -4"],
    ["AASHTO LRFD", edIab + ": Art. 3.4 (load factors), 6.9.2.2 (combined axial and flexure), 6.9.4 (compression)"],
    ["AISC SCM", "AISC Steel Construction Manual (published HP section properties; Z \u2264 1.5S); edition: verify"],
    ["p-y models", "Reese et al. (1974) sand; Matlock (1970) soft clay; Welch & Reese (1972) stiff clay (Tier 2 nonlinear p-y check)"], geo];
  if (I.pileType === "hpile") return [
    ["AASHTO LRFD", ed + ": Art. 10.7.3.8.6 (static resistance), Table 10.5.5.2.3-1 (\u03c6 geotechnical), 10.7.3.9 (group), 10.7.5 (corrosion), C10.7.3.13.4 (depth to fixity), Table 10.7.2.4-1 (p-multipliers), 6.5.4.2 (\u03c6), 6.8 (tension), 6.9.2.2.1 (combined), 6.9.4.1\u20136.9.4.2 (compression, local buckling), 6.10.9 / 6.12.1.2.3a (shear), 6.12 (flexure)"],
    ["FHWA-NHI-16-009", "FHWA GEC 12, Design and Construction of Driven Pile Foundations (corrosion allowance); edition: verify"],
    ["AISC SCM", "AISC Steel Construction Manual; edition: verify"],
    py, geo];
  return [
    ["AASHTO LRFD", ed + ": Art. 10.9.3.5 and Table C10.9.3.5.2-1 (bond), 10.9.3.10 (micropile structural), 10.5.5.2.5 (uplift), C10.7.3.13.4 (depth to fixity), Table 10.7.2.4-1 (p-multipliers), 6.5.4.2 (\u03c6), 6.9.2.2.1 (combined), 6.9.4 (compression, buckling), 6.9.6 (CFST), 6.12.2.2.3 (casing flexure), 5.6.5 (bearing), 5.12.8.6.3 (punching)"],
    ["FHWA NHI-05-039", "Micropile Design and Construction Reference Manual, FHWA, December 2005"],
    ["FHWA-SA-97-070", "Micropile Design and Construction Guidelines Implementation Manual, FHWA, June 2000"],
    py, geo];
}
function RTex({
  tex
}) {
  // KaTeX rendering sized for print (retries until KaTeX has loaded -- see Tex)
  const ref = useRef(null);
  useEffect(() => renderKatexWhenReady(ref.current, tex, false), [tex]);
  return /*#__PURE__*/React.createElement("span", {
    ref: ref
  });
}

// One calculation line: description, equation with substitution, reference, result
function Calc({
  label,
  eq,
  cite,
  result,
  note
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "rpt-calc",
    style: {
      marginBottom: "6px",
      breakInside: "avoid"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: "12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "rpt-calc-eq",
    style: {
      fontSize: "11.5px",
      color: "#11161c",
      flex: 1,
      minWidth: 0,
      background: "#F7F8FA",
      borderLeft: "3px solid #2563EB",
      padding: "2px 10px"
    }
  }, label && /*#__PURE__*/React.createElement("span", {
    className: "rpt-calc-lbl",
    style: {
      color: "#475569",
      fontFamily: RPT_UI,
      fontSize: "10.5px"
    }
  }, label, ": "), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: "12.5px"
    }
  }, /*#__PURE__*/React.createElement(RTex, {
    tex: eq
  })), result && /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 700,
      marginLeft: "6px"
    }
  }, /*#__PURE__*/React.createElement(RTex, {
    tex: result
  }))), cite && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: "9px",
      color: "#5A6B80",
      fontFamily: RPT_UI,
      whiteSpace: "nowrap",
      textAlign: "right",
      minWidth: "110px"
    }
  }, cite)), note && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: "10px",
      color: "#64748b",
      fontStyle: "italic",
      marginTop: "1px",
      paddingLeft: "13px"
    }
  }, note));
}

// Pass/fail check line for the report
function RptCheck({
  eq,
  pass,
  advisory = false
}) {
  // F40 (O23): advisory = an informational range check (as CheckRow): amber "Advisory" when outside it
  const adv = advisory && !pass;
  return /*#__PURE__*/React.createElement("div", {
    className: "rpt-check",
    style: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      margin: "6px 0",
      padding: "4px 9px",
      background: adv ? "#FDF8EE" : pass ? "#F6FBF8" : "#FDF7F6",
      border: "1px solid " + (adv ? "#EBD3A6" : pass ? "#CDEBDC" : "#F1C9C5"),
      borderLeft: `3px solid ${adv ? "#B7791F" : pass ? "#059669" : "#DC2626"}`,
      borderRadius: "4px",
      breakInside: "avoid"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "rpt-check-eq",
    style: {
      flex: 1,
      minWidth: 0,
      fontSize: "12.5px"
    }
  }, /*#__PURE__*/React.createElement(RTex, {
    tex: eq
  })), /*#__PURE__*/React.createElement("div", {
    className: "rpt-check-st",
    style: {
      fontSize: "10px",
      fontWeight: 700,
      fontFamily: RPT_UI,
      whiteSpace: "nowrap",
      padding: "0 6px",
      borderRadius: "3px",
      background: adv ? "#FBF0DC" : pass ? "#E8F7F0" : "#FDECEC",
      color: adv ? "#7A4D15" : pass ? "#065F46" : "#B91C1C",
      border: "1px solid " + (adv ? "#E2C08A" : pass ? "#7FD1B0" : "#F1A8A8")
    }
  }, adv ? "Advisory" : React.createElement(React.Fragment, null, React.createElement("span", { className: "rpt-mk" }, pass ? "✓ " : "✗ "), pass ? "OK" : "NG")));
}
/* Report input-echo table. Renders a titled group of label/value/unit/source rows.
   Rows with value === null/undefined/"" are DROPPED, so a caller can list every
   possible field for a pile type and only the ones actually in play will print. */
function RptInputs({ title, rows }) {
  const live = (rows || []).filter(r => r && r[1] !== null && r[1] !== undefined && r[1] !== "");
  const num = React.useContext(RptNumCtx);   // D11: subsection number n.k (report only)
  const sk = num && num.byKey ? num.byKey["sub|" + title] : null;
  if (!live.length) return null;
  return /*#__PURE__*/React.createElement("div", { className: "rpt-avoid", style: { marginBottom: "10px" } },
    /*#__PURE__*/React.createElement("div", {
      className: "rpt-sub",
      "data-sk": num ? title : undefined,
      id: sk ? sk.id : undefined,
      style: { fontFamily: RPT_UI, fontSize: "10px", fontWeight: 700, color: "#16304F",
               marginBottom: "3px", breakAfter: "avoid",
               borderBottom: "1px solid #B9C8DB", paddingBottom: "2px" }
    }, sk ? sk.num + "  " : null, title),
    /*#__PURE__*/React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "10px" } },
      /*#__PURE__*/React.createElement("tbody", null, live.map((r, i) => {
        const [lbl, val, unit, src] = r;
        return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #f1f5f9" } },
          /*#__PURE__*/React.createElement("td", { style: { padding: "2px 6px 2px 0", color: "#475569", width: "42%" } }, lbl),
          /*#__PURE__*/React.createElement("td", { style: { padding: "2px 4px", fontFamily: "monospace", fontWeight: 600, color: "#14304a", textAlign: "right", width: "20%" } },
            typeof val === "number" ? fmt(val, Math.abs(val) < 1 && val !== 0 ? 4 : 2) : String(val)),
          /*#__PURE__*/React.createElement("td", { style: { padding: "2px 6px", fontFamily: "monospace", color: "#64748b", width: "12%" } }, unit || ""),
          /*#__PURE__*/React.createElement("td", { style: { padding: "2px 0", fontSize: "9px", color: "#94a3b8", fontStyle: "italic" } }, src || ""));
      }))));
}

function RptHeading({
  n,
  title,
  code,
  badge = false
}) {
  const st = rptStatusFor(n, React.useContext(RptStatCtx), badge);
  // D11: in the printed report (RptNumCtx) the heading carries its section / subsection number
  const num = React.useContext(RptNumCtx);
  const m = num && num.byKey ? num.byKey[rptHKey(n, title)] : null;
  const head = /*#__PURE__*/React.createElement("div", {
    className: "rpt-avoid rpt-h" + (m && m.single ? " rpt-sech rpt-sech1" : ""),
    "data-rgrp": rptGrpFor(n),
    "data-n": n,
    "data-key": num ? rptHKey(n, title) : undefined,
    "data-title": num ? title : undefined,
    id: m ? m.id : undefined,
    style: {
      marginTop: "16px",
      marginBottom: "8px",
      borderBottom: "1.5px solid #16304F",
      paddingBottom: "3px",
      display: "flex",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: "2px 8px",
      breakAfter: "avoid",
      pageBreakAfter: "avoid"
    }
  }, n !== "" && /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: RPT_UI,
      fontSize: "10.5px",
      fontWeight: 700,
      color: "#fff",
      background: "#16304F",
      padding: "1px 6px",
      borderRadius: "3px"
    }
  }, n), /*#__PURE__*/React.createElement("span", {
    className: m && m.single ? "rpt-sect" : "rpt-hT",
    style: {
      fontSize: "14px",
      fontWeight: 700,
      color: "#16304F",
      fontFamily: RPT_SERIF
    }
  }, title), st && /*#__PURE__*/React.createElement("span", {
    className: "rpt-badge",
    style: {
      fontFamily: RPT_UI,
      fontSize: "9px",
      fontWeight: 700,
      padding: "0 5px",
      borderRadius: "3px",
      background: st === "ok" ? "#E8F7F0" : "#FDECEC",
      color: st === "ok" ? "#065F46" : "#B91C1C",
      border: "1px solid " + (st === "ok" ? "#7FD1B0" : "#F1A8A8")
    }
  }, st === "ok" ? "OK" : "NG"), code && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: "9.5px",
      color: "#5A6B80",
      fontFamily: RPT_UI,
      marginLeft: "auto"
    }
  }, code));
  if (!m) return head;
  // D11: the number goes first; the old report letters (A-D, S) are replaced by it
  const kids = React.Children.toArray(head.props.children);
  const letter = /^[A-DS]$/.test(String(n));
  const numEl = /*#__PURE__*/React.createElement("span", { key: "rnum", className: "rpt-hnum" }, m.single ? m.num + "." : m.num);
  const h2 = React.cloneElement(head, null, numEl, ...(letter ? kids.slice(1) : kids));
  if (!m.sec) return h2;
  return /*#__PURE__*/React.createElement(React.Fragment, null,
    /*#__PURE__*/React.createElement("div", { className: "rpt-sech", id: m.sec.id }, /*#__PURE__*/React.createElement("span", { className: "rpt-hnum" }, m.sec.num + "."), /*#__PURE__*/React.createElement("span", { className: "rpt-sect" }, m.sec.title)), h2);
}
/* PDNL (2026-11-08, engineer: "split this up into a numbered list or bullets ... so it's not just a text that will likely get
   overlooked"): a long note as action lines (warning style) on top, a one-line bold lead, then a list whose items start with bold
   lead words. items: [leadWords, ...content nodes] or a plain node; null / false items are skipped (conditional facts); o.ol: a
   numbered list. The caller's own box gets the class "pdNL" (CSS above). Display only: every fact, number and citation is kept. */
function pdNL(lead, items, o) {
  o = o || {}; const e = React.createElement;
  const li = (items || []).filter(Boolean).map((x, i) => e("li", { key: i }, ...(Array.isArray(x) ? [e("b", { className: "pdNLk" }, x[0]), " ", ...x.slice(1)] : [x])));
  return e(React.Fragment, null, ...(o.act || []).filter(Boolean).map((a, i) => e("div", { key: "a" + i, className: "pdNLa" }, a)),
    lead ? e("div", { key: "l", className: "pdNLl" }, lead) : null, li.length ? e(o.ol ? "ol" : "ul", { key: "u", className: "pdNLu" }, ...li) : null);
}
function Narr({
  children
}) {
  return /*#__PURE__*/React.createElement("p", {
    className: "narr",
    style: {
      fontSize: "11px",
      color: "#334155",
      lineHeight: 1.5,
      margin: "4px 0 8px",
      fontFamily: RPT_SERIF
    }
  }, children);
}
/* PDNL: a Narr paragraph as a bold lead and a list (pdNL); same look as Narr. args: [lead, items, options] of pdNL */
function NarrNL({ lead, items, o }) {
  return React.createElement("div", { className: "pdNL narr", style: { fontSize: "11px", color: "#334155", lineHeight: 1.5, margin: "4px 0 8px", fontFamily: RPT_SERIF } }, pdNL(lead, items, o));
}
/* F40 (O52, 2026-10-11): report section 11 -- group axial efficiency (eta) and block
   failure, both pile types. Display only: every value is read from r.group (the same
   fields, precision and pass flags Module 11 shows on screen); nothing is computed here
   except the text. In the "Group" print-chooser group, after the rigid-cap section. */
function RptGroupChecks({ I, r }) {
  const g = r.group;
  if (!g || !g.enable) return null;
  const e = React.createElement;
  const hp = g.capBasis === "hpile" || !!g.aashtoMP;   // PDA-D7
  const a = g.aashto;
  const mono = { fontFamily: "monospace", fontSize: "10px", margin: "2px 0", color: "#11161c" };
  const line = (...c) => e("div", { style: mono }, ...c);
  const note = t => e("div", { style: { fontSize: "8.5px", color: "#64748b", margin: "0 0 4px", fontStyle: "italic" } }, t);
  const subh = t => e("div", { className: "rpt-sub", style: { fontFamily: RPT_UI, fontSize: "10px", fontWeight: 700, color: "#16304F", margin: "8px 0 3px", borderBottom: "1px solid #B9C8DB", paddingBottom: "2px", breakAfter: "avoid", pageBreakAfter: "avoid" } }, t);
  // the Module 11 code line (same text as the screen)
  const code = hp
    ? (g.pmSource === "rollins" ? "AASHTO 10.7.3.9 group resistance · Rollins/Reese p-multipliers" : "AASHTO 10.7.3.9 group resistance · AASHTO Table 10.7.2.4-1 p-multipliers")
    : (g.pmSource === "rollins" ? "FHWA NHI-05-039 · Rollins/Reese p-multipliers · Converse-Labarre" : "FHWA NHI-05-039 · AASHTO Table 10.7.2.4-1 p-multipliers · Converse-Labarre");
  const govB = (on, t1, t0) => e("b", { style: { color: on ? "#B91C1C" : "#047857" } }, on ? t1 : t0);
  return e("div", { className: "rpt-section" },
    e(RptHeading, { n: "11", title: "Pile Group — Axial Efficiency & Block Failure", code: code }),
    line(groupLayTxt(g) + ", " + g.Blbl + " = " + fmt(g.dh_in, 2) + " in" + (I.pileType === "hpile" ? " (H-pile " + (I.hpAxis === "weak" ? "d, weak-axis" : "b_f, strong-axis") + " bending: the p-y width normal to the load)" : " \u2014 f\u2098: s/B with B = casing OD (p-y width); \u03b7: s/d_h = " + fmt(g.sEta_dia, 2) + " (d_h = " + fmt(g.dEta_in, 2) + " in, bond zone)")),
    g.listed ? note(PDLP_NOTE) : null, g.minSp ? note(mpMinSpTxt(g.minSp)) : null,   // PDLP, PDMS
    // ---- 1. axial group efficiency ----
    subh(hp ? (g.aashtoMP ? "1 · Axial group efficiency (η) — reduces the micropile bond resistance" : "1 · Axial group efficiency (η) — reduces the H-pile static resistance") : "1 · Axial group efficiency (η) — reduces bond capacity"),
    hp
      ? e(NarrNL, { lead: g.aashtoMP ? "AASHTO LRFD 10th Ed. Art. 10.7.3.9 (micropile groups, 10.9.3.6):" : "AASHTO LRFD 10th Ed. Art. 10.7.3.9 (driven piles):", items: [
          ["Cohesionless soil:", "η = 1.0."],
          ["Cohesive soil:", "η is reduced only when the pile cap is not in firm contact with the ground and the soil at the surface is soft (cohesive S", e("sub", null, "u"), " < " + fmt(HP_SOFT_SU_KSF, 2) + " ksf, or cohesionless N60 < " + HP_SOFT_N60 + "): η = 0.65 at s = 2.5B rising linearly to 1.0 at 6B. Cap in firm contact, or cap not in contact over surface soil that is not soft: η = 1.0."],
          ["Applied to:", (g.aashtoMP ? "η reduces the micropile bond resistance φR" : "η reduces the H-pile static resistance φR"), e("sub", null, "n"), " of Module 01 (skin + tip, φ per layer)."],
          ["\"Soft\":", HP_SOFT_NOTE]] })   // PDSS
      : e(Narr, null, "FHWA NHI-05-039: micropiles may be treated as individual elements (η = 1.0) when center-to-center spacing ≥ 3× the bond diameter. Below that, a reduction applies (Converse-Labarre efficiency shown). This tool uses s/d\u2095 (the bond-zone diameter) for \u03b7 and \u03b8; the lateral row f\u2098 use s/B with B = the casing OD (the p-y width) (F62)."),
    hp && a
      ? e(React.Fragment, null,
          line("Soil along the embedded length (", fmt(a.Z, 1), " ft): cohesive ", fmt(a.hClay, 1), " ft, cohesionless ", fmt(a.hCoh, 1), " ft → ", e("b", null, a.cohesive ? "cohesive" : "cohesionless"),
            a.mixed ? " (mixed profile: classified by the predominant type; a tie counts as cohesive — verify with the geotechnical engineer)" : ""),
          a.cohesive
            ? e(React.Fragment, null,
                line("Pile cap in firm contact with the ground: ", e("b", null, a.capContact ? "yes" : "no"),
                  a.surfClay ? "; surface soil S" : "; surface soil cohesionless", a.surfClay ? e("sub", null, "u") : null, hpSurfSoftText(a),   // PDSS
                  " → ", a.etaCase),
                line(a.contactEff ? "η = 1.0" : "η = 0.65 + 0.35 × (s/B − 2.5)/3.5 at s/B = " + fmt(g.s_dia, 2) + " → η = " + fmt(a.eta, 3) + (a.below25 ? " (s < 2.5B: below the AASHTO minimum spacing; 0.65 used)" : "")))
            : line("η = 1.0 (cohesionless; no block check)" + (a.below25 ? hpCohesionlessBelow25Text(g.s_dia) : "")))
      : !hp ? line(g.spacingOKforEta
          ? "✓ Spacing " + fmt(g.sEta_dia, 1) + "× ≥ 3× " + g.etaBlbl + " → η = 1.0 permitted (individual elements)"
          : "⚠ Spacing " + fmt(g.sEta_dia, 1) + "× < 3× " + g.etaBlbl + " → Converse-Labarre η = " + fmt(g.clEff, 3) + (I.pileType === "hpile" ? " (θ=atan(B/s)=" : " (θ=atan(d/s)=") + fmt(g.thetaDeg, 1) + "°)") : null,
    line("η override (Group options): " + (I.groupEtaOverride ? "on, η = " + fmt(I.groupEta, 3) : "off")),
    hp
      ? line("η used = ", e("b", null, fmt(g.eta, 3)), (g.aashtoMP ? " → per-pile micropile φP" : " → per-pile H-pile φR"), e("sub", null, "n"), " = ", fmt(g.phiRn_single, 1), " kip (R", e("sub", null, "n"), " = ", fmt(g.Pn_geo_single, 1), " kip) → ηφR", e("sub", null, "n"), " = ", e("b", null, fmt(g.phiPn_geo_group, 1), " kip"))
      : line("η used = ", e("b", null, fmt(g.eta, 3)), " → per-pile bond P", e("sub", null, "n"), " = ", fmt(g.Pn_geo_single, 0), " → ", e("b", null, fmt(g.phiPn_geo_group, 0), " kip")),
    e(RptCheck, { pass: g.geoGroup_pass,
      eq: hp ? `\\eta\\,\\phi R_{n}=${fmt(g.phiPn_geo_group, 1)}\\text{ kip}${g.geoGroup_pass ? ' \\geq ' : ' < '}${hpGeoDem(g.wt, 0).tex}=${fmt(g.dem1, g.wt ? 1 : 0)}` : `\\phi\\eta P_{n,bond}=${fmt(g.phiPn_geo_group, 1)}\\text{ kip}${g.geoGroup_pass ? ' \\geq ' : ' < '}STL=${fmt(I.STL, 0)}` }),
    note(hp ? (g.aashtoMP ? "Per-pile micropile bond resistance (Module 01) reduced by axial group efficiency." : "Per-pile H-pile static resistance (Module 01) reduced by axial group efficiency.") : "Per-pile bond reduced by axial group efficiency."),
    e(RptSee, { items: [{ txt: hp ? "per-pile H-pile \u03c6R_n" : "per-pile bond P_n", mods: ["01"] }] }),
    // ---- 2. lateral p-multipliers: printed with the rigid-cap distribution and in 02 ----
    note("2 · Lateral p-multipliers by row: listed with the rigid-cap distribution and applied in the lateral analysis."),
    e(RptSee, { items: [{ txt: "rigid-cap distribution", opt: true, mods: [rptHKey("11", "Pile Group \u2014 Rigid-Cap Load Distribution")] }, { txt: "lateral analysis", mods: ["02R", "02"] }] }),
    // PDHU: H-pile group uplift (10.7.3.11)
    (g.upl && g.upl.hp) ? e(React.Fragment, null, subh("Group uplift (AASHTO LRFD 10th Ed. Art. 10.7.3.11)"),
      ...hpGrpUplLines(g).map(t => line(t)),
      e(RptCheck, { pass: g.upl.pass, eq: `\\min(n\\phi_{up}R_{s},\\ \\phi_{ug}R_{ug})=${fmt(g.upl.phiR, 1)}\\text{ kip}${g.upl.pass ? ' \\geq ' : ' < '}${g.upl.byGrp ? 'T_{u,group}' : 'nT_u'}=${fmt(g.upl.demand, 1)}\\text{ kip}` }),
      ...hpGrpUplNotes(g.upl).map(t => note(t))) : null,
    // ---- 3. block failure ----
    subh("3 · Block failure / equivalent pier"),
    // F51 (O51): advisory -- softer cohesive layer below the toe within 2 B_g (no check)
    (hp && a && a.weakBelow) ? e("div", { style: { fontSize: "9.5px", color: "#7a4d15", border: "1px solid rgba(201,98,46,0.35)", background: "rgba(201,98,46,0.07)", padding: "3px 6px", margin: "3px 0 5px" } }, "⚠ " + hpWeakBelowText(a.weakBelow)) : null,
    hp
      ? (g.blockComputed
          ? e(React.Fragment, null,
              e(Narr, null, "AASHTO LRFD 10th Ed. Art. 10.7.3.9, pile group in cohesive soil (Eqs. C10.7.3.9-1 to -3; φ", e("sub", null, "g"), "): block resistance R", e("sub", null, "g"), " = (2X + 2Y)·Z·S̄", e("sub", null, "u"), " + X·Y·N", e("sub", null, "c"), "·S", e("sub", null, "u,base"), "; N", e("sub", null, "c"), " = 5(1 + Z/5X)(1 + X/5Y) for Z/X ≤ 2.5, 7.5(1 + X/5Y) above (≤ 9). Group resistance = min(η·Σφ", e("sub", null, "stat"), "R", e("sub", null, "n"), ", φ", e("sub", null, "g"), "·R", e("sub", null, "g"), ") vs the total factored group demand. S̄", e("sub", null, "u"), " is averaged over the embedded length with cohesionless layers counted as S", e("sub", null, "u"), " = 0, and the base term is used only when the toe is in a cohesive layer (conservative for mixed profiles)."),
              line("X × Y = ", fmt(g.blk.X, 2), " × ", fmt(g.blk.Y, 2), " ft (c/c + B), Z = ", fmt(g.blk.Z, 1), " ft, Z/X = ", fmt(g.blk.ZX, 2), ", N", e("sub", null, "c"), " = ", fmt(g.blk.Nc, 3)),
              line("S̄", e("sub", null, "u"), " = ", fmt(a.SuAvg, 3), " ksf, S", e("sub", null, "u,base"), " = ", fmt(a.SuBase, 3), " ksf", a.toeClay ? "" : " (toe in a cohesionless layer: base not credited)"),
              line("R", e("sub", null, "g"), " = ", fmt(g.blk.Rside, 1), " + ", fmt(g.blk.Rbase, 1), " = ", e("b", null, fmt(g.Pn_block, 1), " kip"), "; φ", e("sub", null, "g"), "R", e("sub", null, "g"), " = ", fmt(g.blk.phi, 2), " × ", fmt(g.Pn_block, 1), " = ", fmt(g.phiBlock, 1), " kip"),
              line("η·Σφ", e("sub", null, "stat"), "R", e("sub", null, "n"), " = ", fmt(g.eta, 3), " × ", g.nPiles, " × ", fmt(g.phiRn_single, 1), " = ", fmt(g.phiEtaSum, 1), " kip → ", govB(g.blockGoverns, "BLOCK governs", "individual piles govern")),
              e(RptCheck, { pass: g.block_pass, eq: `\\min(\\eta\\,\\Sigma\\phi R_n,\\ \\phi_g R_g)=${fmt(g.phiGroupBond, 0)}\\text{ kip}${g.block_pass ? ' \\geq ' : ' < '}${hpGrpDemTex(g)}=${fmt(g.groupDemand, 0)}\\text{ kip}` }),
              note("Group resistance (AASHTO 10.7.3.9, cohesive soil) vs total factored group demand" + hpGrpDemTxt(g) + ". φ_g = " + fmt(g.blk.phi, 2) + (g.aashtoMP ? " (Table 10.5.5.2.5-1, block failure in clay" + (g.blk.mg ? ", × 0.80 for marginal ground, 10.5.5.2.5" : "") + ")." : " (Table 10.5.5.2.3-1, block failure in clay).")))
          : e(React.Fragment, null,
              e(NarrNL, { lead: "Not required — cohesionless soil.", items: [
                ["AASHTO LRFD 10th Ed. Art. 10.7.3.9:", (g.aashtoMP ? "for micropile groups (10.9.3.6) in cohesionless soil η = 1.0 and the group resistance is the sum of the individual resistances; there is no block check." : "for driven pile groups in cohesionless soil η = 1.0 and the group resistance is the sum of the individual resistances; there is no block check.")],
                ["Not checked here:", "a group in a strong layer over a weaker compressible layer, and group settlement."]], o: { act: ["Confirm with the geotechnical engineer: a group over a weaker compressible layer and group settlement."] } }),
              line("block footprint ≈ ", fmt(g.Bx_ft, 1), " × ", fmt(g.By_ft, 1), (g.aashtoMP ? " ft (c/c + B); Σ individual micropile φP" : " ft (c/c + B); Σ individual H-pile φR"), e("sub", null, "n"), " = ", fmt(g.sumPhiIndiv, 0), " kip; total factored group demand ", fmt(g.groupDemand, 0), " kip")))
      : e(React.Fragment, null,
          e(Narr, null, "At tight spacing the group can fail as one monolithic block rather than as individual piles. The block's perimeter bond capacity is compared to the sum of individual capacities; the lesser governs the group. Group settlement is typically a geotechnical-report item and is not computed here."),
          line("block footprint ≈ ", fmt(g.Bx_ft, 1), " × ", fmt(g.By_ft, 1), " ft, perimeter ", fmt(g.blockPerim_ft, 1), " ft, depth ", fmt(g.Lb_block, 0), " ft"),
          line("block bond Pn = ", e("b", null, fmt(g.Pn_block, 0), " kip"), " vs Σ individual = ", fmt(g.sumIndiv, 0), " kip → ", govB(g.blockGoverns, "BLOCK governs", "individuals govern")),
          e(RptCheck, { pass: g.block_pass, eq: `\\phi P_{n,group}=${fmt(g.phiGroupBond, 0)}\\text{ kip}${g.block_pass ? ' \\geq ' : ' < '}\\Sigma STL=${fmt(g.groupDemand, 0)}\\text{ kip}` }),
          note("Group capacity = min(block, Σ individual × η) vs total factored group demand.")));
}
/* F40 (O23, 2026-10-11): report section G -- the Module G code-limit checks (micropile),
   with the values and OK / NG of the screen. Display only: every value is read from
   r.geoChecks; the TeX is the screen's. The diameter range is advisory on screen (amber,
   not in the module status) and is printed the same way. */
function RptGeomChecks({ I, r }) {
  const gc = r.geoChecks;
  if (!gc) return null;
  const e = React.createElement;
  const note = t => e("div", { style: { fontSize: "8.5px", color: "#64748b", margin: "-3px 0 5px", paddingLeft: "12px", fontStyle: "italic" } }, t);
  return e("div", { className: "rpt-section" },
    e(RptHeading, { n: "G", title: "Code-Limit Checks", code: "AASHTO 10.9 / FHWA NHI-05-039", badge: true }),
    e(NarrNL, { lead: null, items: [["Uncased section:", "below the casing tip the section is bar-plus-grout only, with a small nominal capacity — the casing should extend deep enough that the moment there is within the uncased section’s φM", e("sub", null, "n"), ", leaving the uncased bond zone essentially axial."], ["Practical limits:", "bond length, plunge, grout cover and casing depth are checked against the practical limits below."]] }),
    e(Calc, { label: "Bar plastic modulus", eq: `Z_{bar}=\\dfrac{d_b^3}{6}=\\dfrac{${fmt(gc.db_un, 3)}^3}{6}=${fmt(gc.Z_bar, 3)}\\text{ in}^3` }),
    e(Calc, { label: "Nominal capacity (bar only)", eq: `\\phi M_{n}=0.90\\,f_{yb}\\,Z_{bar}=0.90(${fmt(I.fyb || 75, 0)})(${fmt(gc.Z_bar, 3)})/12=${fmt(gc.phiMn_uncased, 2)}\\text{ kip}\\cdot\\text{ft}` }),
    e(Calc, { label: "Demand below casing tip", eq: `M_{u,unc}=\\max_{z\\,\\geq\\,z_{tip}}|M|=${fmt(gc.M_belowTip, 1)}\\text{ kip}\\cdot\\text{ft}`, note: belowTipSrcText(gc) }),
    e(RptCheck, { pass: gc.uncasedFlex_pass, eq: r.lateralNoConv ? PY_NC_TEX : `\\phi M_{n,uncased}=${fmt(gc.phiMn_uncased, 2)}\\text{ kip}\\cdot\\text{ft}${gc.uncasedFlex_pass ? ' \\geq ' : ' < '}M_{u,unc}=${fmt(gc.M_belowTip, 1)}\\text{ kip}\\cdot\\text{ft}` }),
    e("div", { className: "pdNL", style: { fontSize: "8.5px", color: "#64748b", margin: "-3px 0 5px", paddingLeft: "12px", fontStyle: "italic" } }, pdNL("Uncased flexure over the whole uncased length below the casing tip:", [
      ["Capacity:", "bar only, grout neglected (the fiber M–φ model gives M_n ≈ " + fmt(gc.Mn_uncased_fiber != null ? gc.Mn_uncased_fiber : 23, 0) + " kip·ft)."],
      ["φ", "= 0.90 kept for this bar-in-grout section (conservative; AASHTO 6.5.4.2's φ_f = 1.00 is the steel-member flexure factor — verify)."],
      ["Cased φM_n", "= " + fmt(gc.casedMn, 1) + " kip·ft for comparison."]])),
    e(RptSee, { items: [{ txt: "M_u,unc (p-y moment below the casing tip)", mods: ["02R", "02"] }] }),
    gc.uncPM_c != null && e(RptCheck, { pass: gc.uncPM_c <= 1.0 && !r.lateralNoConv, eq: `\\tfrac{P_{u,unc}}{\\phi_{CU}R_n}+\\tfrac{M_{u,unc}}{\\phi M_n}=\\tfrac{${fmt(r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, 1)}}{${fmt(r.axial.phiRn_ucased, 1)}}+\\tfrac{${fmt(gc.M_belowTip, 2)}}{${fmt(gc.phiMn_uncased, 2)}}=${fmt(gc.uncPM_c, 3)}${gc.uncPM_c <= 1 ? '\\leq' : '>'}1.0` }),   // PDA-M1
    gc.uncPM_t != null && e(RptCheck, { pass: gc.uncPM_t <= 1.0 && !r.lateralNoConv, eq: `\\tfrac{T_u-P_t}{\\phi_t f_{yb}A_b}+\\tfrac{M_{u,unc}}{\\phi M_n}=\\tfrac{${fmt(r.tension.Tu_unc, 1)}}{${fmt(r.tension.phiPn_tension, 1)}}+\\tfrac{${fmt(gc.M_belowTip, 2)}}{${fmt(gc.phiMn_uncased, 2)}}=${fmt(gc.uncPM_t, 3)}${gc.uncPM_t <= 1 ? '\\leq' : '>'}1.0` }),
    (gc.uncPM_c != null || gc.uncPM_t != null) && note("Uncased length, combined axial + flexure (AASHTO 10.9.3.10.1 \u2192 Sec. 5): linear interaction with the bar-only \u03c6M_n, an interim conservative form of the 5.6.2 P\u2013M check (tension: bar alone, 5.6.6.1)."),
    e(RptCheck, { pass: gc.Lb_geoReq_ok, eq: `L_{b,eff}=${fmt(gc.Lb_eff, 1)}\\text{ ft}${gc.Lb_geoReq_ok ? ' \\geq ' : ' < '}L_{b,req}=${fmt(gc.Lb_req, 1)}\\text{ ft}` }),
    note("Effective bond (plunge included, 10.9.3.10.4) L_b,eff = L_bond" + (r.geo.Lb_scour > 0 ? " − L_scour" : "") + " = " + fmt(gc.Lb_total, 1) + (r.geo.Lb_scour > 0 ? " − " + fmt(r.geo.Lb_scour, 1) : "") + " = " + fmt(gc.Lb_eff, 1) + " ft vs the geotechnically required bond (AASHTO 10.9.3.5, section 01)."),
    e(RptCheck, { pass: gc.Lb_min_ok, eq: `L_{b,eff}=${fmt(gc.Lb_eff, 1)}\\text{ ft}${gc.Lb_min_ok ? ' \\geq ' : ' < '}L_{b,min}=${fmt(gc.Lb_min_ft, 0)}\\text{ ft}` }),
    note("FHWA practical minimum effective bond length." + (gc.Lb_notExcessive ? "" : " Effective bond exceeds ~" + fmt(gc.Lb_max_ft, 0) + " ft — advisory only, added length gains little capacity.")),
    e(RptCheck, { pass: gc.dia_ok, advisory: true, eq: `${fmt(gc.Db_min_in, 0)}\\text{ in}\\le d_h=${fmt(gc.dh, 2)}\\text{ in}\\le ${fmt(gc.Db_max_in, 0)}\\text{ in}` }),
    note("Bond-zone (drilled-hole) diameter vs the typical micropile range (FHWA NHI-05-039) — advisory only, not a code limit; not in the module or overall status."),
    e(RptCheck, { pass: gc.plungeDev_ok, eq: `L_{plunge}=${fmt(gc.L_plunge, 1)}\\text{ ft}${gc.plungeDev_ok ? ' \\geq ' : ' < '}L_{plunge,min}=${fmt(Math.min(gc.plungeMin_dev, gc.L_bond), 1)}\\text{ ft}` }),
    note("Detailing rule (tool, not AASHTO): plunge \u2265 max(40\u00b7d_b, 3 ft)."),
    gc.cgBond && e(RptCheck, { pass: gc.cgBond.ok, eq: `\\phi\\tau\\pi ID\\,L_p=${fmt(gc.cgBond.phiCB, 2)}(0.15)\\pi(${fmt(gc.casID, 3)})(${fmt(gc.L_plunge * 12, 0)})=${fmt(gc.cgBond.phiRn, 1)}\\text{ kip}${gc.cgBond.ok ? '\\geq ' : '<'}P_{cas}=${fmt(gc.cgBond.Pcas, 1)}\\text{ kip}` }),   // PDA-M3
    gc.cgBond && note("Casing-to-grout bond over the plunge (AASHTO 10.9.3.10.5): casing share " + fmt(gc.cgBond.share, 3) + " by axial stiffness (E_g = " + fmt(gc.cgBond.Eg, 0) + " ksi); \u03c4 = 0.15 ksi (C10.9.3.10.5, smooth pipe, lower end), inner surface, \u03c6 = \u03c6_CC."),
    gc.barDev && gc.barDev.ldReq > 0 && e(RptCheck, { pass: gc.barDev.ok, eq: `L_p=${fmt(gc.barDev.Lp_in, 0)}\\text{ in}${gc.barDev.ok ? '\\geq' : '<'}\\ell_d=${fmt(gc.barDev.ldReq, 1)}\\text{ in}` }),
    gc.barDev && gc.barDev.ldReq > 0 && note("Bar development within the plunge (AASHTO 10.9.3.10.5 \u2192 5.10.8.2.2a compression / 5.10.8.2.1a tension), for the uncased-length force with grout neglected; \u03bb_er = force/(f_yb A_b), other factors 1.0." + (gc.barDev.fyHigh ? " f_yb > 100 ksi: outside the Sec. 5 bar range \u2014 confirm with the bar supplier." : "")),
    e(RptCheck, { pass: gc.cover_ok, eq: `\\text{grout cover}=\\tfrac{d_h-d_b}{2}=${fmt(gc.grout_cover_in, 2)}\\text{ in}${gc.cover_ok ? ' \\geq ' : ' < '}0.5\\text{ in}` }),
    note("Minimum grout annulus around the central bar in the bond zone."),
    gc.casingPastActive !== null && e(RptCheck, { pass: gc.casingPastActive, eq: `\\text{casing tip}=${fmt(gc.tipBelowGrade, 1)}\\text{ ft}${gc.casingPastActive ? ' \\geq ' : ' < '}\\text{moment-decay depth}=${fmt(gc.zDecay, 1)}\\text{ ft}` }),
    gc.casingPastActive !== null && note("Casing extends below the depth where the lateral moment has decayed to 5 % of its maximum (FHWA NHI-05-039)."),
    gc.casingPastActive !== null && e(RptSee, { items: [{ txt: "moment-decay depth", mods: ["02", "02R"] }] }),
    e(RptCheck, { pass: gc.geomValid, eq: `\\text{plunge}\\le\\text{bond},\\;\\text{cased}\\ge\\text{plunge}` }),
    note("Basic geometry consistency (plunge fits within the bond length; cased length covers the plunge)."));
}
