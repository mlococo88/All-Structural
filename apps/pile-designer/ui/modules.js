/* apps/pile-designer/ui/modules.js — summary rows of the code limits, module numbering, the sub-tab views, the module card. */
/* PDA-M2 (2026-11-07): Summary-of-results rows for the Module G code-limit items that are in R.geoChecks.pass
   (micropile), so a failing item has its own row: bond length vs required and vs the practical minimum, the casing
   plunge, the grout cover and the geometry consistency. [name, capacity (provided), unit, demand (required), pass, basis, report key]. */
function gcSummaryRows(r, keys) {
  const gc = r && r.geoChecks; if (!gc) return [];
  const k = id => keys ? "gc/" + id : undefined;
  const o = [
    ...(gc.uncPM_c != null ? [["Uncased combined compression + flexure (D/C)", 1.0, "", gc.uncPM_c, !!gc.uncPM_pass || gc.uncPM_c <= 1.0, "AASHTO 10.9.3.10.1 / 5.6.2 (linear, interim)", k("pmc")]] : []),   // PDA-M1
    ...(gc.uncPM_t != null ? [["Uncased combined tension + flexure (D/C)", 1.0, "", gc.uncPM_t, gc.uncPM_t <= 1.0, "AASHTO 10.9.3.10.1 / 5.6.6.2 (linear, interim)", k("pmt")]] : []),
    ["Code limit — effective bond length ≥ required", gc.Lb_eff, "ft", gc.Lb_req, !!gc.Lb_geoReq_ok, "AASHTO 10.9.3.5", k("Lb")],
    ["Code limit — effective bond length ≥ practical minimum", gc.Lb_eff, "ft", gc.Lb_min_ft, !!gc.Lb_min_ok, "FHWA NHI-05-039", k("Lbmin")],
    ["Code limit — casing plunge length (detailing rule, tool, not AASHTO)", gc.L_plunge, "ft", Math.min(gc.plungeMin_dev, gc.L_bond), !!gc.plungeDev_ok, "tool rule: max(40 d_b, 3 ft)", k("pl")],   // PDA-M3: relabelled
    ...(gc.cgBond ? [["Code limit — casing-to-grout bond in the plunge", gc.cgBond.phiRn, "kip", gc.cgBond.Pcas, !!gc.cgBond.ok, "AASHTO 10.9.3.10.5", k("cgb")]] : []),
    ...(gc.barDev && gc.barDev.ldReq > 0 ? [["Code limit — bar development in the plunge", gc.barDev.Lp_in, "in", gc.barDev.ldReq, !!gc.barDev.ok, "AASHTO 10.9.3.10.5, 5.10.8.2", k("bdev")]] : []),
    ["Code limit — grout cover around the bar", gc.grout_cover_in, "in", 0.5, !!gc.cover_ok, "FHWA NHI-05-039", k("cov")],
    ["Code limit — geometry consistency", 1, "", gc.geomValid ? 0 : 1, !!gc.geomValid, "plunge ≤ bond, cased ≥ plunge", k("geo")]];
  return o.map(x => keys ? x : x.slice(0, 6));
}
/* PDA-M2: when the overall status is "not satisfied" but every summary row passes, one row says so (never all PASS under a FAIL). */
function sumFallbackRow(r, rows, keys) {
  if (!r || r.allPass || rows.some(x => !x[4])) return null;
  const x = ["Other check not satisfied (see the module status on the Summary tab)", 1, "", 1, false, "—"];
  return keys ? x.concat([null]) : x;
}
/* Report summary: which numbered section/module each summary row belongs to. */
function checkNoFor(name, pileType) {
  const n = String(name);
  if (pileType === "iab") return /Tier 2/.test(n) ? "12" : /^Geotech/.test(n) ? "13" : "01";   // PDA-IAB: 13
  if (/Load test/i.test(n)) return "08";
  if (/Buckling|^Slenderness/i.test(n)) return "10";
  if (/stability/i.test(n)) return "02";
  if (/Casing past active/i.test(n)) return "G";
  if (/^Uncased flexure/i.test(n)) return "G";   // F40 (O23)
  if (/^Code limit/i.test(n)) return "G";        // PDA-M2 (PDA-M3 rows too)
  if (/^Uncased combined/i.test(n)) return "G";  // PDA-M1
  if (/^Group/i.test(n)) return "11";            // F40 (O52)
  if (/Head fixity/i.test(n)) return pileType === "hpile" ? "06" : "02";
  if (/^Casing shear/i.test(n)) return "04";      // PDSB: worked at the end of Module 04
  if (/uplift|tension/i.test(n)) return pileType === "hpile" && /uplift/i.test(n) ? "01" : "09";
  if (/^Geotechnical/i.test(n)) return "01";
  if (/^Structural axial/i.test(n)) return "03";
  if (/flexure/i.test(n) && !/Combined/i.test(n)) return "04";
  if (/CFST/i.test(n)) return "05b";
  if (/^Combined/i.test(n)) return "05";
  if (/head bearing/i.test(n)) return "06";
  if (/punching|^Shear/i.test(n)) return "07";
  return "\u2014";
}
/* Unified check numbering (same code on every pile type, on screen and in the
   printed report): G geometry & code limits, 01 geotechnical axial, 02 lateral,
   03 structural axial, 04 flexure, 05 combined (05b CFST), 06 head connection,
   07 punching / shear, 08 load test, 09 tension / uplift, 10 buckling,
   11 group, 12 IAB Tier 2. Modules are laid out in this order with CSS flex
   order, so pile-type branches never need re-sequencing in the source. */
const MODULE_ORDER = { "G": 5, "01": 10, "02": 20, "03": 30, "04": 40, "05": 50, "05b": 55, "06": 60, "07": 70, "08": 80, "09": 90, "10": 100, "11": 110, "12": 120, "13": 130 };   // PDA-IAB: 13 = integral pile, geotechnical axial
/* PDSB (2026-12-31): parts of a long output tab, as the Steel Bridge app's sub-tab buttons: Results (the tab's checks in one table), Graphics,
   Worked steps, All. The view of each tab is a per-browser UI key (pd_outSub_v1, { tab: view }); not in the project. PDSUB.view is the view of
   the tab shown ("" = the tab has no such parts); PDSUB.mods = the output tab of each module. Set by OutTabs. Display only. */
const PD_SUB_KEY = "pd_outSub_v1";
const PD_SUBS = [["res", "Results"], ["gfx", "Graphics"], ["steps", "Worked steps"], ["all", "All"]];
const PDSUB = { want: (() => { try { const v = JSON.parse(window.localStorage.getItem(PD_SUB_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } })(),
  tab: "", view: "", mods: {}, stat: [], key: "", fns: new Set() };   // stat = the modules of the tab shown that have a status; key changes with any of these
function pdSubSub(f) { PDSUB.fns.add(f); return () => PDSUB.fns.delete(f); }
function pdSubCall() { [...PDSUB.fns].forEach(f => f()); }
function pdSubSet(tab, view) { PDSUB.want = { ...PDSUB.want, [tab]: view }; try { window.localStorage.setItem(PD_SUB_KEY, JSON.stringify(PDSUB.want)); } catch (e) { /* not kept */ } pdSubCall(); }
/* the view that applies to a module: that of the tab shown when the module is on it */
function usePdSubView(idx) { return React.useSyncExternalStore(pdSubSub, () => PDSUB.mods[idx] === PDSUB.tab ? PDSUB.view : ""); }
/* Section wrapper with collapsible derivation */
function Module({
  idx,
  title,
  code,
  status,
  children,
  open: open0,
  onToggle,
  icon,
  gfx,
  res
}) {
  // PDSB: gfx / res = the module has a figure / a results part (data-part="gfx" / "res"); the Graphics and Results views show that part only,
  // so the module is opened for them whatever its own state
  const view = usePdSubView(idx), open = open0 || (view === "gfx" && !!gfx) || (view === "res" && !!res);
  // UI: section carries data-* hooks for the output tabs (tab, status dot) and
  // the check summary's links; the toggle exposes aria-expanded/aria-controls and the title
  // is a real h2 so the page has a heading outline. Presentation-only.
  return /*#__PURE__*/React.createElement("section", {
    id: "module-" + idx,
    style: { order: MODULE_ORDER[idx] != null ? MODULE_ORDER[idx] : 500 },
    "data-order": MODULE_ORDER[idx] != null ? MODULE_ORDER[idx] : 500,
    "data-module": idx,
    "data-title": typeof title === "string" ? title : "",
    "data-status": status === undefined ? "na" : (status ? "ok" : "ng"),
    "data-code": typeof code === "string" ? code : undefined,
    "data-gfxm": gfx ? "1" : undefined,
    "data-resm": res ? "1" : undefined,
    className: "module-card bg-white border border-slate-200 rounded-md card-sh overflow-hidden fade-in"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onToggle,
    "aria-expanded": !!open,
    "aria-controls": "module-body-" + idx,
    className: "module-toggle w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition"
  }, /*#__PURE__*/React.createElement("span", {
    className: "module-badge font-mono-tech text-[11px] text-white px-1.5 py-0.5 rounded-sm",
    style: {
      background: "var(--blueprint)"
    }
  }, idx), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "module-title font-disp text-[14px] font-semibold text-[var(--ink)] leading-tight"
  }, title), /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] font-mono-tech text-slate-400"
  }, code)), status !== undefined && /*#__PURE__*/React.createElement(StatusPill, {
    pass: status
  }), /*#__PURE__*/React.createElement("svg", {
    className: "tick w-4 h-4 text-slate-400",
    style: {
      transform: open ? "rotate(180deg)" : "none"
    },
    viewBox: "0 0 20 20",
    fill: "currentColor"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 7l5 5 5-5",
    stroke: "currentColor",
    strokeWidth: "1.6",
    fill: "none"
  }))), open && /*#__PURE__*/React.createElement("div", {
    id: "module-body-" + idx,
    className: "px-4 pb-4 pt-1 border-t border-slate-100"
  }, children));
}
function DerivLine({
  label,
  tex
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "deriv-line py-1.5 border-b border-dashed border-slate-100 last:border-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "deriv-lbl text-[10px] uppercase tracking-wider text-slate-400 mb-0.5 leading-snug"
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "deriv-eq overflow-x-auto seg"
  }, /*#__PURE__*/React.createElement(Tex, {
    tex: "\\displaystyle " + String(tex).replace(/\\tfrac/g, "\\dfrac")
  })));
}

