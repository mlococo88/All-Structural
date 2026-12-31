/* apps/pile-designer/ui/load-cases.js — casing and bar catalogs, the load case table. */
/* Standard micropile bar catalog. A615 Gr75 rebar areas are exact; the
   Gr150 (A722 threadbar) 1-3/4" and 2-1/2" areas are typical published
   values — verify against the supplier catalog for sealed work.
   Gr150 = ASTM A722 Type II, fpu = 150 ksi (ULTIMATE). Minimum yield
   fpy = 0.80·fpu = 120 ksi, so the catalog sets fy = 120 (was 150). */
/* Common micropile casing catalog (API pipe). Walls are standard API
   weights — secondary/mill pipe varies, so verify OD x wall x grade against
   the mill certs. Grade sets fyc. */
const CASING_CATALOG = [
  { id: "5.5-361", lbl: "5-1/2″ × 0.361 N-80", OD: 5.5, tc: 0.361, fy: 80 },
  { id: "7-408", lbl: "7″ × 0.408 N-80", OD: 7.0, tc: 0.408, fy: 80 },
  { id: "7-453", lbl: "7″ × 0.453 N-80", OD: 7.0, tc: 0.453, fy: 80 },
  { id: "7-498", lbl: "7″ × 0.498 N-80", OD: 7.0, tc: 0.498, fy: 80 },
  { id: "7.625-430", lbl: "7-5/8″ × 0.430 N-80", OD: 7.625, tc: 0.430, fy: 80 },
  { id: "8.625-472", lbl: "8-5/8″ × 0.472 N-80", OD: 8.625, tc: 0.472, fy: 80 },
  { id: "9.625-395", lbl: "9-5/8″ × 0.395 N-80", OD: 9.625, tc: 0.395, fy: 80 },
  { id: "9.625-472", lbl: "9-5/8″ × 0.472 N-80", OD: 9.625, tc: 0.472, fy: 80 },
  { id: "9.625-545", lbl: "9-5/8″ × 0.545 N-80", OD: 9.625, tc: 0.545, fy: 80 },
  { id: "10.75-545", lbl: "10-3/4″ × 0.545 N-80", OD: 10.75, tc: 0.545, fy: 80 },
  { id: "13.375-514", lbl: "13-3/8″ × 0.514 N-80", OD: 13.375, tc: 0.514, fy: 80 }
];
function CasingSelect({ I, set }) {
  const cur = CASING_CATALOG.find(c => Math.abs(c.OD - I.OD) < 0.005 && Math.abs(c.tc - I.tc) < 0.003 && Math.abs(c.fy - I.fyc) < 0.5);
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight" }, "Casing (API)"),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 mb-1" }, "sets OD + wall + Fy · verify vs mill certs"),
    /*#__PURE__*/React.createElement("select", {
      "aria-label": "Casing (API) section",
      className: "w-full font-mono-tech text-[11px] px-1.5 py-1.5 rounded-sm border border-slate-300 bg-white",
      value: cur ? cur.id : "custom",
      onChange: e => {
        const c = CASING_CATALOG.find(x => x.id === e.target.value);
        if (c) { set('OD', c.OD); set('tc', c.tc); set('fyc', c.fy); }
      }
    },
      /*#__PURE__*/React.createElement("option", { value: "custom" }, "custom — " + fmt(I.OD, 3) + "″ × " + fmt(I.tc, 3) + "″, Fy " + fmt(I.fyc, 0)),
      CASING_CATALOG.map(c => /*#__PURE__*/React.createElement("option", { key: c.id, value: c.id }, c.lbl))));
}

const BAR_CATALOG = [
  { id: "6-75", lbl: "#6 Gr75 (0.44)", Ab: 0.44, fy: 75 },
  { id: "7-75", lbl: "#7 Gr75 (0.60)", Ab: 0.60, fy: 75 },
  { id: "8-75", lbl: "#8 Gr75 (0.79)", Ab: 0.79, fy: 75 },
  { id: "9-75", lbl: "#9 Gr75 (1.00)", Ab: 1.00, fy: 75 },
  { id: "10-75", lbl: "#10 Gr75 (1.27)", Ab: 1.27, fy: 75 },
  { id: "11-75", lbl: "#11 Gr75 (1.56)", Ab: 1.56, fy: 75 },
  { id: "14-75", lbl: "#14 Gr75 (2.25)", Ab: 2.25, fy: 75 },
  { id: "18-75", lbl: "#18 Gr75 (4.00)", Ab: 4.00, fy: 75 },
  { id: "1-150", lbl: "1″ Gr150 (0.85)", Ab: 0.85, fy: 120 },
  { id: "1.25-150", lbl: "1-1/4″ Gr150 (1.25)", Ab: 1.25, fy: 120 },
  { id: "1.375-150", lbl: "1-3/8″ Gr150 (1.58)", Ab: 1.58, fy: 120 },
  { id: "1.75-150", lbl: "1-3/4″ Gr150 (2.60†)", Ab: 2.60, fy: 120 },
  { id: "2.5-150", lbl: "2-1/2″ Gr150 (5.19†)", Ab: 5.19, fy: 120 }
];
function BarSelect({ I, set, areaKey, setGrade, label }) {
  const cur = BAR_CATALOG.find(b => Math.abs(b.Ab - I[areaKey]) < 0.005 && (!setGrade || Math.abs(b.fy - I.fyb) < 0.5));
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight" }, label),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 mb-1" }, "sets area" + (setGrade ? " + grade" : "") + " · † verify vs catalog"),
    /*#__PURE__*/React.createElement("select", {
      "aria-label": label,
      className: "w-full font-mono-tech text-[11px] px-1.5 py-1.5 rounded-sm border border-slate-300 bg-white",
      value: cur ? cur.id : "custom",
      onChange: e => {
        const b = BAR_CATALOG.find(x => x.id === e.target.value);
        if (b) { set(areaKey, b.Ab); if (setGrade) set('fyb', b.fy); }
      }
    },
      /*#__PURE__*/React.createElement("option", { value: "custom" }, "custom — " + fmt(I[areaKey], 2) + " in²"),
      BAR_CATALOG.map(b => /*#__PURE__*/React.createElement("option", { key: b.id, value: b.id }, b.lbl))),
    setGrade && I.fyb >= 149.5 && /*#__PURE__*/React.createElement("div", { className: "text-[9px] mt-1 leading-snug", style: { color: "#b23b3b" } },
      "\u26a0 fyb \u2265 150 ksi: for an ASTM A722 Gr150 threadbar, 150 ksi is the ULTIMATE strength (fpu). Yield fpy = 0.80\u00b7fpu = 120 ksi \u2014 re-select the bar or set fyb = 120.",
      // F53 (O12): one click sets fyb = 120 ksi; nothing is converted automatically
      /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => set('fyb', 120), title: "Sets the bar yield fyb to 120 ksi (ASTM A722 Gr150: fpy = 0.80 fpu). Only fyb changes; the bar area is kept.",
        className: "block mt-1 px-1.5 py-0.5 rounded-sm text-[9px] font-mono-tech text-white", style: { background: "var(--blueprint2)" } }, "Use fyb = 120 ksi (Gr150 bar yield)")));
}

// variant "edit": the editable table in the Loads & group input tab (results stay on the Summary
// output tab); variant "summary" (default): a read-only copy on the Summary output tab with the
// active-case selector, "Run all", the envelope results and an "Edit loads" link (UI only, 2026-10-10).
// PDLE (2026-12-31): what the lateral demand of the "Run all cases" rows is, when it is not the p-y analysis of each case, and a missing service case
function caseBasisNote(I, rr) {
  const out = [];
  if (I.lateralSource === "solver") out.push("Lateral basis: linear estimate. Each case is solved at its own lateral load and head moment; the axial load (P-\u0394) and the group p-multipliers are not in it.");
  if (I.lateralSource === "input") out.push("Lateral basis: typed M_max. The same " + fmt(I.Mmax, 1) + " kip\u00b7ft is used in every case, whatever its loads" + (rr.some(r0 => r0.type === "service") ? ", and the service cases are not checked: a typed moment gives no head deflection. Compare it with the limit from the LPILE run, or use the p-y analysis." : "."));
  if (!rr.some(r0 => r0.type === "service")) out.push("No service case in the table: the head deflection is not checked against the " + fmt(I.deflLimit || 1, 2) + " in limit.");
  return out.join(" ");
}
function LoadCasesCard({ cases, updCases, applyCase, runAllCases, caseRes, I, updCasesLimit, activeIdx, setActive, onRowEdit, variant = "summary", onEdit, onShowResults }) {
  const ro = variant !== "edit";
  const cell = "w-full font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300";
  const upd = (i, k, v) => onRowEdit ? onRowEdit(i, k, v) : updCases(cases.map((c, j) => j === i ? { ...c, [k]: v } : c));
  const rr = caseRes && caseRes.rows;
  const worst = key => { if (!rr) return -1; let w = -1, m = -1; rr.forEach((r0, i) => { if (r0[key] != null && r0[key] > m) { m = r0[key]; w = i; } }); return w; };
  const wG = worst('geoR'), wF = worst('flexR'), wC = worst('combR'), wB = worst('buckR');
  const fmtR = v => v == null ? "—" : fmt(v, 2);
  const nFail = rr ? rr.filter(r0 => r0.pass === false).length : 0, nOpen = rr ? rr.filter(r0 => r0.pass == null).length : 0;
  return /*#__PURE__*/React.createElement("div", ro ? { className: "rounded-sm border border-slate-300 bg-white p-3 mb-4", "data-otab-fixed": "summary", id: "pd-cases-sum" } : { className: "pd-cases-edit" },
    /*#__PURE__*/React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-1 mb-1" },
      ro ? /*#__PURE__*/React.createElement("span", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider" }, "LRFD load cases") : /*#__PURE__*/React.createElement("span", null),
      /*#__PURE__*/React.createElement("span", { className: "flex items-center gap-2 flex-wrap" },
        ro ? /*#__PURE__*/React.createElement("span", { className: "text-[9px] font-mono-tech text-slate-500" }, "svc defl limit ", fmt(I.deflLimit, 2), " in")
        : /*#__PURE__*/React.createElement("span", { className: "flex items-center gap-1 text-[9px] font-mono-tech text-slate-500" },
          "svc defl limit", /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: 0.05, "aria-label": "Service deflection limit, in", ck: "deflLimit", value: I.deflLimit,
            onChange: e => updCasesLimit(parseFloat(e.target.value) || 0),
            className: "w-14 font-mono-tech text-[9px] px-1 py-0.5 rounded-sm border border-slate-300" }), "in"),
        /*#__PURE__*/React.createElement("button", { onClick: runAllCases, className: "font-mono-tech text-[9.5px] px-2 py-1 rounded-sm text-white", style: { background: "var(--blueprint2)" } },
          caseRes && caseRes.busy ? "running…" : "Run all cases → envelope"),
        ro && onEdit && /*#__PURE__*/React.createElement("button", { type: "button", onClick: onEdit, className: "pd-edit-link font-mono-tech text-[9.5px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50", title: "Edit the load cases in the Loads & group input tab" }, "Edit loads \u2192"))),
    /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 mb-1.5 text-[10px] font-mono-tech" },
      /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Active case (drives ALL modules live):"),
      /*#__PURE__*/React.createElement("select", { className: "border border-slate-300 rounded-sm px-1.5 py-0.5 text-[10px] font-mono-tech bg-white", "aria-label": "Active load case", value: activeIdx,
        onChange: e => setActive(parseInt(e.target.value)) },
        cases.map((c, i) => /*#__PURE__*/React.createElement("option", { key: i, value: i }, c.name + " (" + c.type + ")")))),
    /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px]", style: { borderCollapse: "collapse" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400 font-mono-tech" },
        ["", "name", "type", "axial/T (kip)", "lateral (kip)", "M head (k·ft)", ""].map((h2, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "pr-1" }, h2)))),
      /*#__PURE__*/React.createElement("tbody", null, cases.map((c, i) => { const rd = ro || c._fromGroup; return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: c._fromGroup ? "rgba(20,48,74,0.04)" : "transparent" } },
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
          /*#__PURE__*/React.createElement("button", { title: "make active", onClick: () => setActive(i),
            className: "text-[8.5px] px-1 py-0.5 rounded-sm border " + (i === activeIdx ? "border-[var(--accent)] text-[var(--accent)] font-bold" : "border-slate-300 text-slate-400") }, i === activeIdx ? "◉" : "○")),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "24%" } },
          rd ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9.5px]", style: { color: "#14304a" } }, c.name,
            c._fromGroup ? /*#__PURE__*/React.createElement("span", { className: "ml-1 text-[7.5px] px-1 py-0.5 rounded-sm text-white align-middle", style: { background: "var(--blueprint2)" } }, "GROUP") : null,
            c._bx ? /*#__PURE__*/React.createElement("span", { className: "pfx-badge", title: "Imported from " + (c._bx.producer || "the hand-off") + " (foundationLoads)" }, "HAND-OFF") : null)
          : /*#__PURE__*/React.createElement(React.Fragment, null, React.createElement("input", { className: cell, "aria-label": "Case " + (i + 1) + " name", value: c.name, onChange: e => upd(i, 'name', e.target.value) }),
            c._bx ? /*#__PURE__*/React.createElement("span", { className: "pfx-badge", title: "Imported from " + (c._bx.producer || "the hand-off") + " (foundationLoads); renaming or editing the row keeps this tag, \"replace\" on the next import removes it" }, "HAND-OFF") : null)),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
          rd ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9.5px] text-slate-500" }, c.type)
          : /*#__PURE__*/React.createElement("select", { className: cell, "aria-label": "Case " + (i + 1) + " type", value: c.type, onChange: e => upd(i, 'type', e.target.value) },
            ["strength", "extreme", "service", "tension"].map(t => /*#__PURE__*/React.createElement("option", { key: t, value: t }, t)))),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
          rd ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9.5px]", style: { color: "#14304a" } }, fmt(c.STL, 1))
          : /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: cell, "aria-label": "Case " + (i + 1) + " axial load, kip", value: c.STL, onChange: e => upd(i, 'STL', parseFloat(e.target.value) || 0) })),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
          rd ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9.5px]", style: { color: "#14304a" } }, fmt(c.Plat, 2))
          : /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: cell, "aria-label": "Case " + (i + 1) + " lateral load, kip", value: c.Plat, onChange: e => upd(i, 'Plat', parseFloat(e.target.value) || 0) })),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
          rd ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9.5px] text-slate-500" }, fmt(c.Mhead || 0, 1))
          : /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: cell, "aria-label": "Case " + (i + 1) + " head moment, kip-ft", value: c.Mhead || 0, onChange: e => upd(i, 'Mhead', parseFloat(e.target.value) || 0) })),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" },
          !rd && cases.length > 1 && /*#__PURE__*/React.createElement("button", { onClick: () => updCases(cases.filter((_, j) => j !== i)), className: "text-slate-400 hover:text-red-600 px-1" }, "×"))); }))),
    !ro && /*#__PURE__*/React.createElement("button", { onClick: () => updCases([...cases, { name: "Case " + (cases.length + 1), type: "strength", STL: I.STL, Plat: I.Plat, Mhead: 0 }]),
      className: "mt-1 font-mono-tech text-[9px] px-2 py-0.5 rounded-sm border border-slate-300 text-slate-500 hover:bg-slate-50" }, "+ add case"),
    /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" },
      ro ? pdNL("Loads are entered in the Loads & group input tab (Edit loads →).", [
        ["◉ = active case:", "click a row or use the selector to switch; every module follows it."],
        ["“Run all”", "solves each case with its own " + (I.lateralSource === "solver" ? "linear estimate" : I.lateralSource === "input" ? "loads, the typed Mmax" : "p-y analysis") + " and φ set: Extreme Event φ = 1.0 (uplift 0.8) per AASHTO 10.5.5.3; service rows check head deflection against the limit above; tension rows feed the uplift checks."],
        ["Results envelope", "below — worst ratio per check highlighted."]])
      : pdNL("Loads live ONLY here — the STL/Plat/M fields elsewhere mirror the active case and write back to it.", [
        ["◉", "= active."],
        ["“Run all”", "solves each case with its own " + (I.lateralSource === "solver" ? "linear estimate" : I.lateralSource === "input" ? "loads, the typed Mmax" : "p-y analysis") + " and φ set: Extreme Event φ = 1.0 (uplift 0.8) per AASHTO 10.5.5.3."],
        ["Service rows", "check head deflection against the project criterion above (project-specific — set per your structure's tolerance)."],
        ["Tension rows", "feed the uplift checks."],
        ["Results envelope", "(worst ratio per check highlighted): on the Summary output tab."]])),
    caseRes && caseRes.fail && /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] mt-1", style: { color: "#b23b3b" } }, "⚠ ", caseRes.msg),
    !ro && rr && /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] mt-1.5 font-mono-tech", style: { color: nFail ? "#b23b3b" : "#2f6f3e" } },
      "Envelope: ", rr.length, " case", rr.length === 1 ? "" : "s", " run \u00b7 ", nFail ? nFail + " not satisfied" : nOpen ? (rr.length - nOpen) + " satisfied" : "all satisfied", nOpen ? " \u00b7 " + nOpen + " not checked" : "", " \u2014 ",
      /*#__PURE__*/React.createElement("button", { type: "button", onClick: onShowResults, className: "underline text-[var(--blueprint2)]" }, "results on the Summary tab \u2192")),
    ro && rr && /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech mt-2", style: { borderCollapse: "collapse" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400" },
        ["case", "Mmax k·ft", "y₀ in", "geo", "flex", "comb", "buckl", "pass"].map((h2, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "pr-2" }, h2)))),
      /*#__PURE__*/React.createElement("tbody", null, rr.map((r0, i) => /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6" } },
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" }, r0.name, r0.type === "service" ? " (svc)" : r0.type === "extreme" ? " (EE)" : r0.type === "tension" ? " (T)" : "",
          r0.pmRow != null && /*#__PURE__*/React.createElement("span", { className: "ml-1 text-[8.5px]", style: { color: "#1F3A5F" }, title: "Governing row of " + r0.pmNRows + " (group p-multipliers per row)" }, "\u00b7 " + pmRowLbl(r0.pmRow, r0.pmDir) + " (f\u2098 " + fmt(r0.pmFm, 2) + (r0.pmV != null ? ", V " + fmt(r0.pmV, 2) : "") + ")" + pmHpTxt(r0.pmHp))),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2", style: r0.noConv ? { color: "#b23b3b", fontWeight: 700 } : undefined }, r0.noConv ? "n/c" : r0.Mmax != null ? fmt(r0.Mmax, 1) : "—"),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2" }, r0.y0 != null ? fmt(r0.y0, 3) : "—",
          (() => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; })() && /*#__PURE__*/React.createElement("span", { title: "Large head deflection: |y0| > " + fmt(pyDeflWarnFactor(I), 2) + " × D (warning only)", style: { color: "#b7791f", fontWeight: 700 } }, " ⚠ large defl.")),
        [["geoR", wG], ["flexR", wF], ["combR", wC], ["buckR", wB]].map(([k, w], j) => (r0.noConv && r0.type !== "service" && (k === "flexR" || k === "combR"))
          ? /*#__PURE__*/React.createElement("td", { key: j, className: "py-0.5 pr-2", style: { color: "#b23b3b", fontWeight: 700 } }, "NG")
          : /*#__PURE__*/React.createElement("td", { key: j, className: "py-0.5 pr-2", style: { color: i === w && rr[i][k] != null ? "#b23b3b" : "#334155", fontWeight: i === w && rr[i][k] != null ? 700 : 400 } }, fmtR(r0[k]))),
        /*#__PURE__*/React.createElement("td", { className: "py-0.5", style: { color: r0.pass ? "#2f6f3e" : r0.pass == null ? "#7a4d15" : "#b23b3b" } }, r0.pass ? "✓" : r0.pass == null ? "not checked" : "✗"))))),
    ro && rr && caseBasisNote(I, rr) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] mt-1 leading-snug", style: { color: "#7a4d15" }, "data-pdle": "cases" }, gfxSub(caseBasisNote(I, rr))),
    ro && rr && rr.some(r0 => r0.pmRow != null) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] mt-1 leading-snug", style: { color: "#1F3A5F" } },
      "Group p-multipliers applied per row: each case was solved for every row (p-multiplier = row f\u2098 \u00d7 modifier), with the case's lateral load shared between the rows for equal head deflection (rigid cap; V = the governing row's shear per pile, kip); the values shown are the governing row's (largest flexure / combined D/C; service: largest |y\u2080| (equal on every row once the distribution converges, then the largest M\u2098\u2090\u2093); a row that did not converge governs; when a row's lateral checks are NG, the failing row with the largest D/C governs)."),
    ro && rr && rr.some(r0 => r0.noConv) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] mt-1 leading-snug", style: { color: "#b23b3b" } },
      "n/c = the p-y solve did not converge for ", rr.filter(r0 => r0.noConv).map(r0 => r0.name).join(", "), ": ", PY_NC_MSG.replace(/^Did not converge — /, ""), ". No valid lateral demand, so flexure and combined loading are NG (a service row fails its deflection check). Reduce the load, check P", /*#__PURE__*/React.createElement("sub", null, "cr"), " in Module 10, shorten the unsupported length or add stiffness; make the case active to see the reason in Module 02."),
    ro && rr && rr.some(r0 => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; }) && /*#__PURE__*/React.createElement("p", { className: "text-[9px] mt-1 leading-snug", style: { color: "#7a4d15" } },
      "⚠ large defl. = head deflection |y₀| > ", fmt(pyDeflWarnFactor(I), 2), " × D (" + (I.pileType === "hpile" ? "p-y / lateral" : "Bond / p-y") + " input tab; warning only, not NG): ",
      rr.filter(r0 => { const w = pyDeflWarnInfo(r0.y0, r0.D, I); return w && w.warn; }).map(r0 => r0.name + " " + fmt(Math.abs(r0.y0) / r0.D, 2) + " D").join(", "),
      ". The checks use these solutions as computed; a deflection this large, especially one opposite to the load, can mean the pile is near or past instability."),
    ro && rr && rr.some(r0 => r0.prof) && /*#__PURE__*/React.createElement("div", { className: "mt-2" },
      /*#__PURE__*/React.createElement(LatGraphsLinks, { ids: ["mcases"], lead: "Moment profiles of all cases (Figure F-2) are on the Lateral graphs tab:" })));
}

// F55 (O17): integral abutment Simplified-Method eligibility is pass / fail, not a ratio.
// The hint names the boundary-condition inputs that are still blank / 0 (bridge length, abutment height).
const IAB_ELIG_LBL = "Simplified-Method eligibility";
function iabEligMissing(I) {
  const m = [];
  if (!((I.iabBridgeLength || 0) > 0)) m.push("bridge length");
  if (!((I.iabAbutHeight || 0) > 0)) m.push("abutment height");
  return m;
}
function iabEligText(I, ok) {
  const m = iabEligMissing(I);
  return ok ? "eligible" : "not eligible" + (m.length ? " \u2014 enter " + m.join(" and ") : "");
}
// F58 (O28): one-line note in the H-pile structural modules when a section loss applies
function HpCorrNote({ c }) {
  if (!c || !c.applied) return null;
  return /*#__PURE__*/React.createElement("div", { className: "pd-hpcorr text-[9.5px] leading-snug mb-2 p-1.5 rounded-sm", style: { background: "rgba(138,109,59,0.10)", color: "#5c4a26", border: "1px solid rgba(138,109,59,0.30)" } },
    /*#__PURE__*/React.createElement("b", null, "Section loss: "), fmt(c.loss, 4), " in per exposed face, ", fmt(c.top, 1), "\u2013", fmt(c.bot, 1), " ft below the pile head", c.toToe ? " (to the toe)" : "",
    ". d, b", /*#__PURE__*/React.createElement("sub", null, "f"), ", t", /*#__PURE__*/React.createElement("sub", null, "f"), ", t", /*#__PURE__*/React.createElement("sub", null, "w"), " each reduced by 2\u00d7", fmt(c.loss, 4), " in \u2192 ",
    fmt(c.d, 3), " \u00d7 ", fmt(c.bf, 3), " in, t", /*#__PURE__*/React.createElement("sub", null, "f"), " ", fmt(c.tf, 3), " in, t", /*#__PURE__*/React.createElement("sub", null, "w"), " ", fmt(c.tw, 3),
    " in. The section properties below are the corroded section (all structural checks; conservative, not depth-specific). The p\u2013y analysis and Davisson fixity use the nominal EI.");
}
