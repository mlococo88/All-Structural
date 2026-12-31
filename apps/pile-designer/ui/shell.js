/* apps/pile-designer/ui/shell.js — hand-offs panel, panels, input tabs. */
function PdHandoffsPanel({ I, setI, setRailTab, useBtn, shareBtn }) {
  const e = React.createElement, iab = I.pileType === "iab", sfx = iab ? "Iab" : "";
  window.pdGotoHo = () => { setRailTab("project"); setTimeout(() => { const el = document.getElementById("pdHoPanel"); if (el) el.scrollIntoView({ block: "start", behavior: "auto" }); }, 0); };
  const cls = "font-mono-tech text-[9px] px-1.5 py-1 rounded-sm border border-slate-300 text-slate-500 hover:bg-white";
  const grp = t => e("div", { className: "pd-hoGrp" }, t);
  const row = (who, from, body) => e("div", { className: "pd-hoRow" }, e("div", null, e("b", null, who), " ", e("span", { className: "pd-hoFrom" }, from)), body);
  return e("div", { id: "pdHoPanel" }, e(Panel, { title: "Hand-offs", sub: "receive from and send to the other tools", collapsible: false },
    e("p", { className: "pd-prjHint" }, "Nothing changes until you confirm: each pull or import first shows what it will change, and what you apply is recorded with this project (saved with it and printed in the report)."),
    grp("Receive from other tools"),
    row("Shared project info", "from any tool", e("div", { className: "pd-projShare no-print" }, useBtn)),
    row(iab ? "Integral-abutment data" : "Foundation loads", iab ? "from the abutment calculator (Integral)" : "from the abutment calculator, Bridge Substructure Loading or the Retaining Wall Designer",
      e("div", null,
        e("div", { className: "flex flex-wrap gap-2 no-print" },
          e("button", { type: "button", id: "pfxPull" + sfx, onClick: () => PileFoundationXfer.pull(I, setI),
            title: iab ? "Pull the integral-abutment data sent by the abutment calculator (channel foundationLoads): gravity load per pile, \u03b4T, skew, section, owner preset and eligibility inputs. Asks first; nothing changes until you import."
              : "Pull foundation load cases sent by the abutment calculator or Bridge Substructure Loading (channel foundationLoads; asks first, nothing changes until you import)", className: cls },
            iab ? "Pull from Abutment" : "Pull from Abutment / SubLoads", e("span", { id: "pfxNew" + sfx, hidden: true, style: { color: "#b45309", fontWeight: 700 } }, " \u25cf new data")),
          e("button", { type: "button", id: "pfxImp" + sfx, onClick: () => { const f = document.getElementById("pfxFile" + sfx); if (f) f.click(); },
            title: iab ? "Import a foundationLoads hand-off JSON file from the abutment calculator (asks first)" : "Import a foundationLoads hand-off JSON file (asks first)", className: cls }, "Import hand-off (JSON)"),
          e("input", { type: "file", id: "pfxFile" + sfx, accept: ".json,application/json", style: { display: "none" }, onChange: ev => PileFoundationXfer.importFile(ev, I, setI) })),
        e("p", { className: "pd-prjHint" }, e("b", null, "Status: "), e("span", { id: "pfxSt" }), " ", e("b", null, "Last received: "), I.foundationSrc ? PileFoundationXfer.sourceLine(I) + "." : "none.", " Goes to the ",
          e("button", { type: "button", className: "pd-hoLink underline text-[var(--blueprint2)]", onClick: () => iab ? setRailTab("pile") : gotoLoadsTab(setRailTab) }, iab ? "Pile tab (Integral Abutment Pile)" : "Loads & group tab"), "."))),
    grp("Send to other tools"),
    row("Shared project info", "to every tool", e("div", { className: "pd-projShare no-print" }, shareBtn)),
    row("Pile results", "to the abutment calculator and the Retaining Wall Designer (bridgeSuite.v1.pileResults)",
      e("div", null,
        e("div", { className: "flex flex-wrap gap-2 no-print" },
          e("button", { type: "button", id: "pxrSend" + sfx, onClick: () => PileResultsXfer.open(),
            title: iab ? "Send the integral-abutment results to the abutment calculator (channel pileResults): the gravity D/C, and with Tier 2 the pile-head moments and the interaction D/C. Previews first; also Export hand-off (JSON)."
              : "Send this tool's pile results to the abutment calculator (channel pileResults): geotechnical and structural resistance, depth to fixity, and per case (Run all cases) the p-y maximum moment. Previews first; also Export hand-off (JSON).", className: cls },
            iab ? "Send results to the abutment" : "Send pile results to the abutment")),
        e("p", { className: "pd-prjHint" }, e("b", null, "Last sent: "), e("span", { id: "pxrSentTxt" }))))));
}
function Panel({
  title,
  sub,
  children,
  collapsible = true,
  defaultOpen = true
}) {
  // UI: optional collapsible panel (used for the Project File / Library admin
  // cards so the input rail leads with the design inputs). Content is unchanged
  // and always reachable -- one click. Title is an h2 in sentence case.
  const [open, setOpen] = React.useState(!collapsible || defaultOpen);
  const headInner = [
    /*#__PURE__*/React.createElement("h2", { key: "t", className: "panel-title font-disp text-[12px] font-semibold text-[var(--blueprint)]" }, title),
    sub && /*#__PURE__*/React.createElement("div", { key: "s", className: "panel-sub text-[10px] text-slate-400" }, sub)
  ];
  return /*#__PURE__*/React.createElement("div", {
    className: "panel bg-white border border-slate-200 rounded-md card-sh overflow-hidden"
  }, collapsible
    ? /*#__PURE__*/React.createElement("button", {
        type: "button", onClick: () => setOpen(o => !o), "aria-expanded": open,
        className: "panel-head w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-slate-50",
        style: { background: "rgba(20,48,74,0.03)", borderBottom: open ? "1px solid #f1f5f9" : "none" }
      }, /*#__PURE__*/React.createElement("div", { className: "flex-1 min-w-0" }, headInner),
        /*#__PURE__*/React.createElement("span", { className: "panel-caret text-slate-400 text-[12px]", "aria-hidden": true }, open ? "\u25b4" : "\u25be"))
    : /*#__PURE__*/React.createElement("div", {
        className: "panel-head px-3 py-2 border-b border-slate-100",
        style: { background: "rgba(20,48,74,0.03)" }
      }, headInner),
    open && /*#__PURE__*/React.createElement("div", {
      className: "p-3"
    }, children));
}

/* UI: compact "inputs used" strip shown in a module whose input fields now live
   in the left rail. Shows every value the module reads, with an edit link that
   switches the rail to the right tab and focuses the named field. */
function InputsUsed({ items, tab, setTab, panelTitle }) {
  const edit = () => {
    setTab(tab);
    setTimeout(() => {
      const rail = document.querySelector("aside.input-rail"); if (!rail) return;
      const pan = [...rail.querySelectorAll(".panel")].find(p => ((p.querySelector(".panel-title") || {}).textContent || "").indexOf(panelTitle) === 0);
      const tgt = pan || rail.querySelector('[data-rtab="' + tab + '"]');
      if (tgt) { tgt.scrollIntoView({ block: "start", behavior: "auto" }); const f = tgt.querySelector("input, select"); if (f) f.focus({ preventScroll: true }); }
    }, 60);
  };
  return /*#__PURE__*/React.createElement("div", { className: "inputs-used" },
    /*#__PURE__*/React.createElement("span", { className: "iu-lbl" }, "Inputs used:"),
    items.filter(Boolean).map(([k, v, u], i) => /*#__PURE__*/React.createElement("span", { key: i, className: "iu-item" }, k, " = ", /*#__PURE__*/React.createElement("b", null, v), u ? " " + u : "")),
    /*#__PURE__*/React.createElement("button", { type: "button", className: "iu-edit", onClick: edit }, "edit in " + panelTitle + " \u2192"));
}

/* PDRL (2026-11-12, engineer decision): the Module 02 inputs (lateral analysis) moved from the output column into the input
   rail (p-y / lateral tab), so they stay visible while results are withheld and are checked like the other inputs (PDNB):
   p- / y-multiplier and the p-y curve probe depth (nonlinear p-y), Mmax (input from LPILE), and the soil model, layered
   profile, n_h / k_h (linear estimate). Same state keys, handlers and values as before; Module 02 and the Lateral graphs tab
   show them read-only with an "edit in Lateral analysis" link. The fields of the lateral basis chosen in Module 02 (Step 1)
   are shown, as before. */
const PD_LAT_SRC_LBL = { py: "nonlinear p-y (built-in)", input: "input Mmax (from LPILE)", solver: "linear estimate" };
function PdLatInPanel({ I, set }) {
  const src = I.lateralSource;
  return /*#__PURE__*/React.createElement(Panel, { title: "Lateral analysis", sub: "Module 02 inputs \u00b7 basis: " + (PD_LAT_SRC_LBL[src] || "\u2014") + " (chosen in Module 02, Step 1)" },
    src === "py" ? /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3" },
      groupPmAutoOn(I)
        ? /*#__PURE__*/React.createElement(Field, { label: "p-multiplier", sub: "not used \u2014 per row: row f\u2098 \u00d7 modifier (Module 11)", value: I.pyPM, disabled: true, onChange: () => {} })
        : /*#__PURE__*/React.createElement(Field, { ck: "pyPM", label: "p-multiplier", sub: "group fm \u00d7 curve", value: I.pyPM, onChange: v => set('pyPM', v) }),
      /*#__PURE__*/React.createElement(Field, { ck: "pyYM", label: "y-multiplier", value: I.pyYM, onChange: v => set('pyYM', v) }),
      /*#__PURE__*/React.createElement("div", { className: "col-span-2" },
        /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-1 text-[11px] font-mono-tech text-slate-500" }, "p-y curve probe depth",
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", "aria-label": "p-y curve probe depth, ft below grade", ck: "pyCurveDepth", value: I.pyCurveDepth || 0, onChange: ev => set('pyCurveDepth', parseFloat(ev.target.value) || 0),
            className: "w-16 text-[11px] px-1 py-0.5 rounded-sm border border-slate-300" }), "ft below grade (0 = off)"),
        /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 mt-1 leading-snug" }, "Adds one p-y curve at this depth to the p-y curves graph (Lateral graphs tab); display only.")))
    : src === "input" ? /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(Field, { ck: "Mmax", label: "Maximum moment, Mmax", sub: "from external LPILE run", unit: "kip\u00b7ft", value: I.Mmax, onChange: v => set('Mmax', v) }),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 mt-1 leading-snug" }, "Used downstream in flexure & combined checks. Enter manually, or import an LPILE output file in Module 02 (Step 2)."))
    : src === "solver" ? /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 content-start" }, /*#__PURE__*/React.createElement("div", {
    className: "col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium"
  }, "Soil model"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2 mt-1 text-[11px] font-mono-tech"
  }, [["cohesionless", "sand (n_h)"], ["cohesive", "clay (k_h)"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => set('solverSoil', v),
    className: "px-2 py-1 rounded-sm border " + (I.solverSoil === v ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300"),
    disabled: I.solverLayered,
    style: I.solverLayered ? {
      opacity: 0.4
    } : undefined
  }, l)))), /*#__PURE__*/React.createElement("div", {
    className: "col-span-2 flex items-center justify-between rounded-sm border border-slate-200 px-2.5 py-2",
    style: {
      background: "rgba(20,48,74,0.03)"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-mono-tech text-[var(--blueprint)]"
  }, "Layered soil profile"), /*#__PURE__*/React.createElement("p", {
    className: "text-[9px] text-slate-400 leading-snug"
  }, "define 2–3 layers by depth instead of one uniform soil")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const turningOn = !I.solverLayered;
      if (turningOn && (!I.soilLayers || I.soilLayers.length === 0)) {
        // seed from current single-value soil
        set('soilLayers', [{
          topDepth: 0,
          type: I.solverSoil === "cohesionless" ? "sand" : "clay",
          nh: I.solverNh,
          kh: I.solverKh
        }]);
      }
      set('solverLayered', turningOn);
    },
    className: "px-2.5 py-1 rounded-sm border text-[11px] font-mono-tech " + (I.solverLayered ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300")
  }, I.solverLayered ? "ON" : "OFF")), I.solverLayered && /*#__PURE__*/React.createElement("div", {
    className: "col-span-2"
  }, /*#__PURE__*/React.createElement(LayerTable, {
    I: I,
    set: set
  })), !I.solverLayered && /*#__PURE__*/React.createElement("div", {
    className: "col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium"
  }, "Soil type"), /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] text-slate-400 ml-2"
  }, "fills the value below — still editable"), I.solverSoil === "cohesionless" ? /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap items-center gap-2 mt-1"
  }, /*#__PURE__*/React.createElement("select", {
    value: "",
    onChange: e => {
      const p = SAND_NH_PRESETS.find(x => x.key === e.target.value);
      if (p) set('solverNh', I.solverGWT === "below" ? p.below : p.above);
    },
    className: "font-mono-tech text-[11px] px-2 py-1.5 rounded-sm border border-slate-300 bg-white flex-1 min-w-[140px]"
  }, /*#__PURE__*/React.createElement("option", {
    value: "",
    disabled: true
  }, "Select sand density…"), SAND_NH_PRESETS.map(p => /*#__PURE__*/React.createElement("option", {
    key: p.key,
    value: p.key
  }, p.label, " — n_h ", I.solverGWT === "below" ? p.below : p.above))), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1 text-[10px] font-mono-tech"
  }, [["above", "above WT"], ["below", "below WT"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => set('solverGWT', v),
    className: "px-2 py-1 rounded-sm border " + (I.solverGWT === v ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300")
  }, l)))) : /*#__PURE__*/React.createElement("div", {
    className: "mt-1"
  }, /*#__PURE__*/React.createElement("select", {
    value: "",
    onChange: e => {
      const p = CLAY_KH_PRESETS.find(x => x.key === e.target.value);
      if (p) set('solverKh', p.kh);
    },
    className: "font-mono-tech text-[11px] px-2 py-1.5 rounded-sm border border-slate-300 bg-white w-full"
  }, /*#__PURE__*/React.createElement("option", {
    value: "",
    disabled: true
  }, "Select clay consistency…"), CLAY_KH_PRESETS.map(p => /*#__PURE__*/React.createElement("option", {
    key: p.key,
    value: p.key
  }, p.label, " — k_h ", p.kh)))), /*#__PURE__*/React.createElement("p", {
    className: "text-[9px] text-slate-400 mt-1 leading-snug"
  }, "Sand n_h: AASHTO LRFD 10th Ed. Table C10.4.6.3-2 (ksi/ft \u00d7 144 = kip/ft\u00b3). Clay k_h: representative values. Use your geotechnical report's value where available.")), !I.solverLayered && (I.solverSoil === "cohesionless" ? /*#__PURE__*/React.createElement(Field, {
    label: "n_h",
    sub: "subgrade rate Es=nh·z",
    unit: "kip/ft³",
    ck: "solverNh",
    value: I.solverNh,
    onChange: v => set('solverNh', v)
  }) : /*#__PURE__*/React.createElement(Field, {
    label: "k_h",
    sub: "constant subgrade mod.",
    unit: "kip/ft²",
    ck: "solverKh",
    value: I.solverKh,
    onChange: v => set('solverKh', v)
  })))
    : null);
}

/* ============================================================
   RAIL TABS -- the left input rail split into workflow tabs (UI only)
   ------------------------------------------------------------
   Each top-level rail block is tagged with data-rtab by rule (panel title or
   distinctive text) in a layout effect -- attributes only, React's tree is not
   restructured -- and CSS shows the active tab. Blocks may also carry an
   explicit data-rtab from their own markup (used for inputs moved out of the
   modules). Anything no rule recognises is left untagged and therefore shows on
   EVERY tab, so an input can never be hidden by mistake.
============================================================ */
const RAIL_TABS = [
  { id: "project", label: "Project" },
  { id: "pile", label: "Pile" },
  { id: "soilprof", label: "Soil profile" },
  { id: "loads", label: "Loads & group" },
  { id: "soil", label: "Bond / p-y" },
  { id: "cap", label: "Cap" },
  { id: "checks", label: "Checks" },
  { id: "phi", label: "\u03c6" }
];
function railTabFor(el) {
  if (el.getAttribute("data-rtab-fixed")) return el.getAttribute("data-rtab-fixed");
  const title = (el.querySelector(".panel-title") || {}).textContent || "";
  const txt = (el.textContent || "").slice(0, 160);
  if (/^Project (file|library|Info)/i.test(title)) return "project";
  if (/Preview calculation report|Close report preview/.test(txt)) return "project";
  if (/^(Pile Geometry|Pile Section|Materials|Integral Abutment Pile)/i.test(title)) return "pile";
  if (/^(Geotechnical|Lateral analysis)/i.test(title)) return "soil";
  if (/^Resistance Factors/i.test(title)) return "phi";
  if (/^Loads/i.test(title)) return "checks";
  if (/^(Cap geometry|Head fixity)/i.test(title)) return "cap";
  if (/^(Buckling|Load test bars|Uplift|Group options)/i.test(title)) return "checks";
  if (/PILE GROUP WORKSPACE/.test(txt)) return "checks";
  if (/SOIL PROFILE|^Head condition|Drives the p-y lateral analysis/.test(txt.trim())) return "soil";
  return null;
}
function RailTabs({ tab, setTab, pileType }) {
  const [present, setPresent] = React.useState({});
  const [warn, setWarn] = React.useState({});
  React.useLayoutEffect(() => {
    const rail = document.querySelector("aside.input-rail"); if (!rail) return;
    const cnt = {}, wn = {};
    [...rail.children].forEach(c => {
      if (c.classList.contains("rail-tabs")) return;
      const t = railTabFor(c);
      if (t) { c.setAttribute("data-rtab", t); cnt[t] = (cnt[t] || 0) + 1; if ((c.textContent || "").indexOf("\u26a0") >= 0) wn[t] = true; }
      else c.removeAttribute("data-rtab");
    });
    rail.setAttribute("data-rtab-active", tab);
    const k1 = JSON.stringify(cnt), k2 = JSON.stringify(wn);
    setPresent(p => JSON.stringify(p) === k1 ? p : cnt);
    setWarn(p => JSON.stringify(p) === k2 ? p : wn);
  });
  // if the active tab has nothing for this pile type, fall back to the first that does
  React.useEffect(() => {
    if (Object.keys(present).length && !present[tab]) {
      const first = RAIL_TABS.find(t => present[t.id]); if (first) setTab(first.id);
    }
  }, [JSON.stringify(present), tab]);
  const labelFor = (t) => (pileType === "iab" && t.id === "pile") ? "Abutment" : (t.id === "soil" && pileType !== "micropile") ? "p-y / lateral" : t.label;
  return /*#__PURE__*/React.createElement("div", { className: "rail-tabs", role: "tablist", "aria-label": "Input categories" },
    RAIL_TABS.filter(t => present[t.id]).map(t => /*#__PURE__*/React.createElement("button", {
      key: t.id, type: "button", role: "tab", "aria-selected": tab === t.id,
      className: "rail-tab" + (tab === t.id ? " is-active" : ""),
      onClick: () => setTab(t.id)
    }, labelFor(t), warn[t.id] ? /*#__PURE__*/React.createElement("span", { className: "rail-tab-dot", title: "An input on this tab has a warning", "aria-label": "warning" }) : null)));
}

