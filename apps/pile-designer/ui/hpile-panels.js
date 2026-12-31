/* apps/pile-designer/ui/hpile-panels.js — H-pile figures against depth, resistance method and neutral plane inputs, soil profile tab. */
/* screen wrapper: a figure card on an output tab (not a check module) */
function GfxCard({ order, otab, badge, title, sub, children }) {
  const e = React.createElement;
  return e("div", { "data-otab-fixed": otab, "data-pd-gfx": "card", style: { order }, className: "module-card pd-gfx-card bg-white border border-slate-200 rounded-md overflow-hidden fade-in" },
    e("div", { className: "pd-gfx-head" },
      e("span", { className: "module-badge font-mono-tech text-[11px] text-white px-1.5 py-0.5 rounded-sm", style: { background: "var(--blueprint)" } }, badge),
      e("div", { className: "flex-1 min-w-0" }, e("div", { className: "pd-gfx-title" }, title), sub ? e("div", { className: "pd-gfx-sub" }, sub) : null)),
    e("div", { className: "pd-gfx-body" }, children));
}
/* report wrapper: a figure block that is kept on one page */
function GfxRptFig({ caption, children }) {
  const e = React.createElement;
  return e("div", { className: "rpt-avoid", "data-pd-gfx": "rpt", style: { margin: "6px 0 10px", breakInside: "avoid", pageBreakInside: "avoid" } },
    e("div", { style: { border: "1px solid #e2e8f0", padding: "6px", background: "#fff" } }, children),
    e("div", { style: { fontSize: "7.5px", color: "#475569", marginTop: "2px" } }, caption));
}
/* PDRD (2026-12-22, display only): resistance against depth of the driven H-pile, and the neutral plane diagram.
   hpResVsDepth calls the Module 01 function (hpileGeoCapacity) with the resistance factors, scour and SPT basis of the result g for
   toe depths from 1 ft below the top of the soil contact to 10 ft (or 15 %) below the modelled toe, every 0.5 ft and at the layer
   boundaries: at the modelled toe the values are Module 01's own. No check reads them. */
const HPRD_COL = ["#257de0", "#f47230", "#00b894"];   // dataviz default slots 1 to 3; the dash patterns carry the identity in print
function hpResVsDepth(I, g) {
  const lays = Array.isArray(I.soilLayers) ? I.soilLayers : [], top = g.embedTop, toe = g.toe, zMax = Math.ceil(toe + Math.max(10, 0.15 * (toe - top)));
  const at = z => { const q = hpileGeoCapacity({ layers: lays, d: I.hpD, bf: I.hpBf, embedTop: top, embedLen: z - top, smallGroup: g.grpFac < 1, phiSand: g.PHI.sand_stat, phiClay: g.PHI.clay_stat, phiUp: g.PHI.sand_up, phiTipClay: g.PHI.clay_tip, scour: g.zScour, nBasis: g.nCorr ? "N60" : "N160" });
    return { z, Rs: q.Rs_comp, Rp: q.Rp, Rn: q.Rn_comp, phiRn: q.phiRn_comp }; };
  const zs = new Set([toe, zMax]); for (let z = Math.floor(top) + 1; z <= zMax + 1e-9; z += 0.5) if (z >= top + 1) zs.add(+z.toFixed(2));
  lays.forEach(l => { const b = +l.topDepth || 0; if (b > top + 1 && b < zMax) { zs.add(b - 0.001); zs.add(b); } });
  return { top, toe, zMax, at, pts: [...zs].sort((a, b) => a - b).map(at) };
}
/* a line chart with depth downward. series: [{ k, name, color, dash }] over pts [{ z, <k> }]; vrefs: [{ x, s }] vertical and hrefs: [{ z, s }] horizontal
   reference lines; on screen a crosshair reads the values at the pointer's depth */
function HpDepthChart({ pts, series, vrefs, hrefs, zMax, I, xLabel, print, aria }) {
  const e = React.createElement, [iz, setIz] = React.useState(null), W = 700, H = 440, xL = 56, xR = 118, yT = 18, yB = 40, w = W - xL - xR, h = H - yT - yB;
  const vMax = Math.max(1, ...pts.map(p => Math.max(...series.map(q => p[q.k] || 0))), ...(vrefs || []).map(v => v.x || 0)), xM = gfxNiceUp(vMax * 1.02), X = v => xL + Math.min(Math.max(v / xM, 0), 1) * w, Y = z => yT + z / zMax * h;
  const els = [], sx = gfxNiceStep(xM, 6), sz = gfxNiceStep(zMax, 8);
  for (let v = 0; v <= xM + 1e-9; v += sx) { els.push(e("line", { key: "gx" + v, x1: X(v), x2: X(v), y1: yT, y2: yT + h, stroke: "#E8ECF1", strokeWidth: 1 })); els.push(e(GfxText, { key: "tx" + v, x: X(v), y: yT + h + 13, s: fmt(v, 0), size: 9, fill: GFX_MUTED, anchor: "middle" })); }
  for (let z = 0; z <= zMax + 1e-9; z += sz) { els.push(e("line", { key: "gz" + z, x1: xL, x2: xL + w, y1: Y(z), y2: Y(z), stroke: "#E8ECF1", strokeWidth: 1 })); els.push(e(GfxText, { key: "tz" + z, x: xL - 6, y: Y(z) + 3, s: fmt(z, sz < 1 ? 1 : 0), size: 9, fill: GFX_MUTED, anchor: "end" })); }
  gfxSortedLayers(I).forEach((l, i, a) => { const t = i ? (l.topDepth || 0) : 0; if (t >= zMax) return; if (t > 0) els.push(e("line", { key: "ly" + i, x1: xL, x2: xL + w, y1: Y(t), y2: Y(t), stroke: "#9AA7B4", strokeWidth: 0.8 }));
    els.push(e(GfxText, { key: "lt" + i, x: xL + w + 6, y: Y(t) + 9, s: fmt(t, 1) + " ft: " + (hpStaticIsClay(l) ? "clay S_u " + fmt(l.Su || 0, 2) + " ksf" : (l.staticType || "sand") + " N " + fmt(l.N60 || 0, 0)), size: 8.5, fill: GFX_MUTED })); });
  (vrefs || []).filter(v => v.x > 0).forEach((v, i) => { els.push(e("line", { key: "vr" + i, x1: X(v.x), x2: X(v.x), y1: yT, y2: yT + h, stroke: GFX_INK, strokeWidth: 1.1, strokeDasharray: i ? "2 3" : "7 3" })); els.push(e(GfxText, { key: "vt" + i, x: X(v.x) + (X(v.x) > xL + w * 0.7 ? -4 : 4), y: yT + 10 + 12 * i, s: v.s, size: 9, fill: GFX_INK, weight: 600, anchor: X(v.x) > xL + w * 0.7 ? "end" : "start", halo: true })); });
  (hrefs || []).forEach((v, i) => { els.push(e("line", { key: "hr" + i, x1: xL, x2: xL + w, y1: Y(v.z), y2: Y(v.z), stroke: GFX_INK, strokeWidth: 1.1, strokeDasharray: "7 3" })); els.push(e(GfxText, { key: "ht" + i, x: xL + 4, y: Y(v.z) - 4, s: v.s, size: 9, fill: GFX_INK, weight: 600, halo: true })); });
  series.forEach(q => els.push(e("polyline", { key: "s" + q.k, points: pts.map(p => X(p[q.k]).toFixed(1) + "," + Y(p.z).toFixed(1)).join(" "), fill: "none", stroke: q.color, strokeWidth: 2, strokeDasharray: q.dash || undefined, strokeLinejoin: "round" })));
  const cur = !print && iz != null ? pts[iz] : null;
  if (cur) { els.push(e("line", { key: "ch", x1: xL, x2: xL + w, y1: Y(cur.z), y2: Y(cur.z), stroke: GFX_MUTED, strokeWidth: 0.8 })); series.forEach(q => els.push(e("circle", { key: "cc" + q.k, cx: X(cur[q.k]), cy: Y(cur.z), r: 4, fill: q.color, stroke: "#fff", strokeWidth: 2 }))); }
  els.push(e("path", { key: "ax", d: "M" + xL + "," + yT + " V" + (yT + h) + " H" + (xL + w), fill: "none", stroke: "#9AA7B4", strokeWidth: 1 }));
  els.push(e(GfxText, { key: "xl", x: xL + w / 2, y: H - 8, s: xLabel, size: 10, anchor: "middle" }), e(GfxText, { key: "yl", x: 14, y: yT + h / 2, s: "depth below grade (ft)", size: 10, anchor: "middle", rot: -90 }));
  const move = ev => { const b = ev.currentTarget.getBoundingClientRect(), z = ((ev.clientY - b.top) / b.height * H - yT) / h * zMax; let k = 0; pts.forEach((p, i) => { if (Math.abs(p.z - z) < Math.abs(pts[k].z - z)) k = i; }); setIz(z < 0 || z > zMax + 2 ? null : k); };
  return e("div", { className: "pd-gfx-fig", "data-pdrd": "chart" },
    e("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: print ? "8px" : "10.5px", color: "#334155", marginBottom: "3px" } }, ...series.map(q => e("span", { key: q.k, style: { display: "inline-flex", alignItems: "center", gap: "5px" } },
      e("svg", { width: 26, height: 8, "aria-hidden": true }, e("line", { x1: 0, x2: 26, y1: 4, y2: 4, stroke: q.color, strokeWidth: 2.4, strokeDasharray: q.dash || undefined })), e("span", null, gfxSub(q.name))))),
    e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": aria, "data-pdrd-plot": 1, style: { display: "block", width: "100%", height: "auto", maxWidth: print ? "6in" : "820px" }, onMouseMove: print ? undefined : move, onMouseLeave: print ? undefined : () => setIz(null) }, els),
    print ? null : e("div", { className: "text-[10px] font-mono-tech", style: { color: "#334155", minHeight: "15px" }, "data-pdrd-read": 1 }, cur ? fmt(cur.z, 1) + " ft: " + series.map(q => gfxPlain(q.short || q.name) + " " + fmt(cur[q.k], 1)).join("; ") + " kip" : "Move the pointer over the figure to read the values at a depth."));
}
function hpRDSeries() { return [{ k: "Rn", name: "nominal R_n = R_s + R_p", short: "R_n", color: HPRD_COL[0] }, { k: "phiRn", name: "factored \u03c6_{stat}R_n", short: "\u03c6R_n", color: HPRD_COL[1], dash: "8 3" }, { k: "Rs", name: "side resistance R_s, nominal", short: "R_s", color: HPRD_COL[2], dash: "3 3" }]; }
function hpRDCaption(g) { return "static resistance of a pile with its toe at that depth (Module 01: SPT method in sand and silt, \u03b1-method in clay" + (g.zScour > 0 ? "; no side resistance above the design scour, " + fmt(g.zScour, 1) + " ft" : "") + "). Below the last layer top entered, that layer is assumed to continue."; }
function HpResDepthFig({ I, g, print }) {
  const D = hpResVsDepth(I, g), V = g.drv, dq = hpGeoDem(g.wt, g.STL).txt, vrefs = [{ x: g.STL, s: dq + " " + fmt(g.STL, 0) + " kip (factored)" }];   // PDHW: dq
  if (V && V.phiDyn && V.Rn_req > 0) vrefs.push({ x: V.Rn_req, s: "R_{n,req} = " + (dq === "STL" ? dq : "(" + dq + ")") + "/\u03c6_{dyn} " + fmt(V.Rn_req, 0) + " kip (nominal)" });
  return React.createElement(HpDepthChart, { I, print, pts: D.pts, series: hpRDSeries(), vrefs, hrefs: [{ z: g.toe, s: "toe modelled, " + fmt(g.toe, 1) + " ft" }], zMax: D.zMax, xLabel: "resistance (kip)", aria: "Static axial resistance against toe depth" });
}
function HpNPFig({ I, g, print }) {
  const n = g.np, zMax = Math.ceil(n.toe) + 2;
  return React.createElement(HpDepthChart, { I, print, pts: n.pts, series: [{ k: "Q", name: "load Q_d + S(z)", short: "load", color: HPRD_COL[0] }, { k: "R", name: "resistance R_s \u2212 S(z) + t\u00b7R_p", short: "resistance", color: HPRD_COL[1], dash: "8 3" }], hrefs: [{ z: n.z, s: "neutral plane, " + fmt(n.z, 1) + " ft; DR = " + fmt(n.DR, 1) + " kip" }], zMax, xLabel: "nominal load and resistance (kip)", aria: "Neutral plane: nominal load and resistance along the pile" });
}
// screen: Module 01, after the neutral plane (figures, and the values as a table)
function HpResDepthModule({ I, g }) {
  const e = React.createElement, D = hpResVsDepth(I, g), zs = []; for (let z = Math.ceil((D.top + 1) / 5) * 5; z <= D.zMax; z += 5) zs.push(z); if (!zs.some(z => Math.abs(z - D.toe) < 1e-9)) zs.push(D.toe); zs.sort((a, b) => a - b);
  return e("div", { className: "mt-2", "data-pdrd": "module", "data-part": "gfx" },
    g.np && e(React.Fragment, null, e("div", { className: "text-[10.5px] font-medium text-[var(--blueprint)] mb-1" }, "Neutral plane: nominal load and resistance along the pile"), e(HpNPFig, { I, g })),
    e(RptHeading, { n: String(5 + (g.enableTension ? 1 : 0) + (g.np ? 1 : 0)), title: "Resistance against depth", code: "display only \u00b7 the values of this module at other toe depths" }),
    e(HpResDepthFig, { I, g }),
    e("div", { className: "text-[9.5px] text-slate-600 leading-snug" }, "The lines are the " + hpRDCaption(g)),
    e("details", { className: "text-[10px] font-mono-tech mt-1" }, e("summary", { style: { cursor: "pointer" } }, "Values every 5 ft"),
      e("table", null, e("thead", null, e("tr", { className: "text-slate-400 text-left" }, ["toe (ft)", "R_s", "R_p", "R_n", "\u03c6R_n (kip)"].map((t, i) => e("th", { key: i, className: "font-normal pr-3" }, gfxSub(t))))),
        e("tbody", null, zs.map((z, i) => { const q = D.at(z), b = Math.abs(z - D.toe) < 1e-9; return e("tr", { key: i, style: b ? { fontWeight: 700 } : null }, [fmt(z, 1) + (b ? " (modelled)" : ""), fmt(q.Rs, 1), fmt(q.Rp, 1), fmt(q.Rn, 1), fmt(q.phiRn, 1)].map((t, j) => e("td", { key: j, className: "pr-3" }, t))); })))));
}
/* Soil profile input tab (rail): the layer inputs (PyLayerTable, the same
   component and keys the Soil Profile Workspace used) with the profile drawn
   above them, live. */
/* PDA-IAB (2026-10-21): the H-pile "Resistance determination method" inputs (PDA-M1 method and owner rule, PDA-DR drivability,
   PDA-BC blow count, PDA-MP minimum penetration), moved out of the H-pile Pile Section panel unchanged so the integral-abutment
   panel shows the same inputs (same saved keys). iab: labels give the integral datum (bottom of the cap). UI only. */
function hpResMethodBlock(I, set, r, iab) {
  return (/*#__PURE__*/React.createElement("div", { className: "col-span-2 rounded-sm border border-slate-200 p-2" },
    /*#__PURE__*/React.createElement("div", { className: "text-[11px] text-[var(--blueprint)] font-medium mb-1" }, "Resistance determination method (Table 10.5.5.2.3-1)"),
    /*#__PURE__*/React.createElement("select", { className: "w-full font-mono-tech text-[10.5px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white", value: I.hpResMethod || "static", onChange: e => set('hpResMethod', e.target.value) },
      Object.keys(HP_DRIVE_METHODS).map(k => /*#__PURE__*/React.createElement("option", { key: k, value: k }, (HP_DRIVE_METHODS[k].phi ? "\u03c6dyn " + HP_DRIVE_METHODS[k].phi.toFixed(2) + " \u2014 " : "") + HP_DRIVE_METHODS[k].label))),
    /*#__PURE__*/React.createElement("div", { className: "flex flex-wrap items-center gap-1 mt-1.5 text-[10px] font-mono-tech" },
      /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Owner rule:"),
      [["aashto", "AASHTO", null], ["massdot", "MassDOT", null], ["ridot", "RIDOT", "slt_dyn"], ["ctdot", "CTDOT", "dyn_qc"]].map(([k, l, mth]) => /*#__PURE__*/React.createElement("button", { key: k, type: "button",
        title: k === "ridot" ? "RIDOT BDM 10.5.6: dynamic testing on every pile-driving project (\u2265 1 production pile per substructure, \u2265 2 %) and a static load test per site condition \u2192 \u03c6dyn 0.80 (0.65 when the static load test is waived)." : k === "ctdot" ? "CTDOT BDM: test piles with dynamic monitoring; Ultimate Pile Capacity = factored load/\u03c6 + scour + downdrag (\u03c6 and the scour / downdrag resistances from the geotechnical report). Preset \u03c6dyn 0.65 \u2014 confirm." : k === "massdot" ? "MassDOT Bridge Manual: no rule beyond AASHTO for the driving resistance." : "AASHTO LRFD 10th Ed.",
        onClick: () => { set('hpDriveOwner', k); if (mth) set('hpResMethod', mth); },
        className: "px-2 py-0.5 rounded-sm border " + ((I.hpDriveOwner || "aashto") === k ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300") }, l))),
    (I.hpResMethod && I.hpResMethod !== "static") && /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mt-1.5" },
      /*#__PURE__*/React.createElement(Field, { label: "Scour side bias", sub: "on the lost side resistance (C10.7.3.6)", value: I.hpScourBias != null ? I.hpScourBias : 1.0, step: 0.05, onChange: v => set('hpScourBias', (isFinite(v) && v > 0) ? v : 1.0) }),
      (I.hpDriveOwner === "ctdot") && /*#__PURE__*/React.createElement(Field, { label: "Downdrag side resistance", sub: "above the neutral plane (CTDOT)", unit: "kip", value: I.hpRsDD || 0, onChange: v => set('hpRsDD', (isFinite(v) && v > 0) ? v : 0) }),
      /*#__PURE__*/React.createElement(Field, { label: "Set-up factor f", sub: "R restrike / R EOD (10.7.3.4)", value: I.hpSetupFactor != null ? I.hpSetupFactor : 1.0, step: 0.05, onChange: v => set('hpSetupFactor', (isFinite(v) && v > 0) ? v : 1.0) }),
      /*#__PURE__*/React.createElement(Field, { label: "Hammer capability", sub: "max driving resistance (WEAP); 0 = not entered", unit: "kip", value: I.hpHammerR || 0, onChange: v => set('hpHammerR', (isFinite(v) && v > 0) ? v : 0) })),
    // PDA-DR (2026-10-20): driving stresses from a wave equation analysis (10.7.8)
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mt-1.5" },
      /*#__PURE__*/React.createElement(Field, { label: "\u03c3dr compression", sub: "WEAP max; 0 = not entered", unit: "ksi", value: I.hpSigDrC || 0, onChange: v => set('hpSigDrC', (isFinite(v) && v > 0) ? v : 0) }),
      /*#__PURE__*/React.createElement(Field, { label: "\u03c3dr tension", sub: "WEAP max; 0 = not entered", unit: "ksi", value: I.hpSigDrT || 0, onChange: v => set('hpSigDrT', (isFinite(v) && v > 0) ? v : 0) }),
      /*#__PURE__*/React.createElement(Field, { label: "\u03c6da", sub: "driving, 6.5.4.2", value: I.hpPhiDa != null ? I.hpPhiDa : 1.0, onChange: v => set('hpPhiDa', (isFinite(v) && v > 0) ? v : 1.0) }),
      // PDA-BC (2026-10-20): blow count from the wave equation, C10.7.8
      /*#__PURE__*/React.createElement(Field, { label: "Blow count", sub: "WEAP at the criterion; 0 = not entered", unit: "bl/in", value: I.hpBlowCount || 0, onChange: v => set('hpBlowCount', (isFinite(v) && v > 0) ? v : 0) }),
      /*#__PURE__*/React.createElement(Field, { label: "Blow-count limit", sub: "C10.7.8: 10\u201315", unit: "bl/in", value: I.hpBlowLimit != null ? I.hpBlowLimit : 10, onChange: v => set('hpBlowLimit', (isFinite(v) && v > 0) ? v : 10) }),
      /*#__PURE__*/React.createElement(Field, { label: iab ? "Bottom-of-cap elevation" : "Ground elevation", sub: iab ? "soil datum, for tip elevations (blank = depths)" : "for tip elevations (blank = depths)", unit: "ft", value: I.hpGradeEl != null ? I.hpGradeEl : "", onChange: v => set('hpGradeEl', isFinite(v) ? v : null) })),
    // PDA-MP (2026-10-20): minimum penetration requirements, 10.7.6 (depth below grade, ft; 0 = not applicable)
    /*#__PURE__*/React.createElement("div", { className: "mt-1.5" },
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Minimum penetration requirements (AASHTO 10.7.6), depth below " + (iab ? "the bottom of the cap" : "grade") + ", ft (0 = n/a)"),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-4 gap-1.5" },
        [["settle", "Settlement"], ["defl", "Lat. deflection"], ["uplift", "Uplift"], ["drag", "Below drag soil"], ["scour", "Below scour"], ["fixity", "Lat. fixity"], ["ee", "Extreme event"]].map(([k, l]) => /*#__PURE__*/React.createElement("label", { key: k, className: "text-[9.5px] text-slate-500" }, l,
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300", value: (I.hpMinPen && I.hpMinPen[k]) || 0,
            onChange: e => set('hpMinPen', Object.assign({}, I.hpMinPen || {}, { [k]: Math.max(parseFloat(e.target.value) || 0, 0) })) }))),
        !iab && (r.buckling && r.buckling.lateralFixity > 0) && /*#__PURE__*/React.createElement("button", { type: "button", className: "text-[9px] underline text-[var(--blueprint2)] self-end text-left",
          title: "Depth to fixity from the lateral analysis (Module 02, moment zero crossing below M_max)",
          onClick: () => set('hpMinPen', Object.assign({}, I.hpMinPen || {}, { fixity: +(+r.buckling.lateralFixity).toFixed(1) })) }, "fixity = z_fix " + fmt(r.buckling.lateralFixity, 1) + " ft (Module 02)"))))
  );
}
/* PDNP (2026-12-22): the neutral plane inputs (Pile Section panel, after the drag load). UI only. */
function hpNPBlock(I, set, r) {
  const e = React.createElement, on = I.hpNP === "show" || I.hpNP === "use", n = on && r && r.hpileGeo ? r.hpileGeo.np : null;
  return e("div", { className: "col-span-2 rounded-sm border border-slate-200 p-2", "data-pdnp": "in" },
    e("div", { className: "text-[11px] text-[var(--blueprint)] font-medium mb-1" }, "Neutral plane and drag load (3.11.8, 10.7.3.7), optional"),
    e("select", { "aria-label": "Neutral plane", className: "w-full text-[10.5px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white", value: on ? I.hpNP : "off", onChange: ev => set('hpNP', ev.target.value) },
      e("option", { value: "off" }, "Off: the drag load DR is the one typed above"),
      e("option", { value: "show" }, "Compute and show only"),
      e("option", { value: "use" }, "Compute and use its DR in the checks")),
    on && e("div", { className: "grid grid-cols-2 gap-2 mt-1.5" },
      e(Field, { ck: "hpNPQd", label: "Permanent load Q\u1d48", sub: "nominal, per pile; 0 = largest DR", unit: "kip", value: I.hpNPQd || 0, onChange: v => set('hpNPQd', v) }),
      e(Field, { ck: "hpNPTip", label: "Tip mobilized", sub: "100 % = deepest plane, largest DR", unit: "%", value: I.hpNPTip != null ? I.hpNPTip : 100, onChange: v => set('hpNPTip', v) }),
      e(Field, { ck: "hpNPzS", label: "Bottom of settling soil", sub: "below grade; 0 = to the toe", unit: "ft", value: I.hpNPzS || 0, onChange: v => set('hpNPzS', v) }),
      e(Field, { ck: "hpNPBias", label: "Side bias", sub: "on q\u209b (C10.7.3.3)", step: 0.05, value: I.hpNPBias != null ? I.hpNPBias : 1.0, onChange: v => set('hpNPBias', v) }),
      e("label", { className: "col-span-2 flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer" }, e("input", { type: "checkbox", "aria-label": "Pile toe cannot move", checked: !!I.hpNPRigid, onChange: ev => set('hpNPRigid', ev.target.checked) }), "toe on rock or very dense soil, cannot move (10.7.3.7)")),
    n && e("div", { className: "text-[10px] font-mono-tech mt-1", style: { color: "#334155" } }, "Neutral plane " + fmt(n.z, 1) + " ft below grade; DR = " + fmt(n.DRp, 1) + " kip per pile" + (I.hpNP === "use" ? " (used)" : " (shown only)") + ". Worked in Module 01."));
}
// the neutral plane section of Module 01 (screen): the lines, the load / resistance table and the notes
function hpNPModule(I, g) {
  const e = React.createElement, n = g.np; if (!n) return null;
  return e("div", { className: "mt-2", "data-pdnp": "out" },
    e(RptHeading, { n: g.enableTension ? "6" : "5", title: "Neutral plane and drag load", code: "AASHTO 3.11.8 \u00b7 10.7.1.6.2 \u00b7 10.7.3.7" }),
    e("div", { className: "text-[10px] font-mono-tech leading-relaxed", style: { color: "#334155" } }, ...hpNPLines(n).map((t, i) => e("div", { key: "n" + i }, t))),
    e("table", { className: "text-[10px] font-mono-tech my-1.5" }, e("thead", null, e("tr", { className: "text-slate-400 text-left" }, ["z (ft)", "Load Q_d + S(z) (kip)", "Resistance R_s \u2212 S(z) + t\u00b7R_p (kip)", ""].map((h, i) => e("th", { key: i, className: "font-normal pr-3" }, h)))),
      e("tbody", null, n.pts.map((q, i) => e("tr", { key: i, style: q.np ? { fontWeight: 700 } : null }, e("td", { className: "pr-3" }, fmt(q.z, 2)), e("td", { className: "pr-3" }, fmt(q.Q, 1)), e("td", { className: "pr-3" }, fmt(q.R, 1)), e("td", null, q.np ? "neutral plane" : ""))))),
    e("div", { className: "text-[9.5px] text-slate-600 leading-snug pdNL" }, pdNL("Basis:", hpNPNotes(n, I, g).map(t => ["", t]))));
}
/* PDA-IAB (2026-10-21): the worked body of the H-pile Module 01 (geotechnical axial, static), moved out of the module unchanged so
   that Module 13 (integral pile) shows the same work. o: section d, b_f (in), the demand symbol and its decimals, the input panel
   named in the driving-stress note, upRef = show the uplift resistance without an uplift demand. UI only. */
function hpGeoModuleBody(I, g, o) {
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement(NarrNL, { lead: ["The nominal geotechnical axial resistance is the sum of side (skin) resistance developed along the embedded shaft and tip (end-bearing) resistance at the toe: ", /*#__PURE__*/React.createElement(RTex, { key: "t", tex: "R_n=R_s+R_p" }), "."], items: [
      ["Side resistance", "is integrated layer by layer using the box perimeter of the H-section; tip resistance uses the plugged box area."],
      ["Cohesionless layers", "use the Meyerhof SPT-method with the nondisplacement (H-pile) unit side resistance; cohesive layers use the α-method."],
      ["Resistance factors", "are drawn from Table 10.5.5.2.3-1."]] }),
    /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "H-pile surface geometry", code: "AASHTO C10.7.3.8.6f \u00b7 box perimeter / area" }),
    /*#__PURE__*/React.createElement(Calc, { label: "Box perimeter", eq: `p_{box}=2(d+b_f)=2(${fmt(o.d,2)}+${fmt(o.bf,2)})/12=${fmt(g.boxPerim_ft,3)}\\ \\text{ft}`, note: "side area per ft depth" }),
    /*#__PURE__*/React.createElement(Calc, { label: "Box tip area", eq: `A_p=d\\,b_f=${fmt(o.d,2)}\\times ${fmt(o.bf,2)}/144=${fmt(g.boxArea_ft2,3)}\\ \\text{ft}^2`, note: "plugged section" }),
    /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Side resistance by layer", code: "AASHTO 10.7.3.8.6a-4 \u00b7 R_s = q_s·A_s" }),
    /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech mb-2" },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400 text-left" },
        ["Layer", "z (ft)", "method", g.nCorr ? "\u03c3'v mid (ksf) \u00b7 C\u0304_N \u00d7 N60 = N1,60" : "N1,60", "q_s (ksf)", "A_s (ft\u00b2)", "R_s (kip)", "\u03c6stat"].map(h => /*#__PURE__*/React.createElement("th", { key: h, className: "font-normal pb-1 pr-2" }, h)))),
      /*#__PURE__*/React.createElement("tbody", null,
        g.rows.map((row, k) => /*#__PURE__*/React.createElement("tr", { key: k, style: { borderTop: "1px solid #eef2f6" } },
          /*#__PURE__*/React.createElement("td", { className: "pr-2 py-0.5" }, row.type),
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, fmt(row.zTop, 1), "\u2013", fmt(row.zBot, 1)),
          /*#__PURE__*/React.createElement("td", { className: "pr-2 text-slate-500" }, row.type === "clay" ? "\u03b1\u00b7S_u" : "N1,60/50"),
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, row.spt ? (g.nCorr ? fmt(row.spt.sv, 2) + " \u00b7 " + fmt(row.spt.CN, 3) + " \u00d7 " + fmt(row.spt.N, 0) + " = " + fmt(row.spt.N160, 1) : fmt(row.spt.N160, 1)) : "\u2014"),   // PDA-D5
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, fmt(row.qs, 3)),
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, fmt(row.As, 1)),
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, fmt(row.Rs_layer, 1)),
          /*#__PURE__*/React.createElement("td", { className: "pr-2" }, fmt(row.phi_stat, 2))))),),
    g.zScour > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Design scour", eq: `z_{scour}=${fmt(g.zScour, 1)}\\ \\text{ft below ${o.upRef ? "the cap" : "grade"}: no side resistance above; } D_b \\text{ counted below}`, cite: "10.7.3.6" }),   // PDA-D12
    g.nCorr && (() => { const r0 = g.rows.find(x => x.spt); return r0 ? /*#__PURE__*/React.createElement(Calc, { label: "SPT overburden correction (first sand row)", eq: `C_N(z)=0.77\\log_{10}\\dfrac{40}{\\sigma'_v(z)}\\le 2.0,\\ \\sigma'_v=\\sum\\gamma'_ih_i;\\ \\text{mid-depth: } C_N(${fmt(r0.spt.zMid, 2)})=0.77\\log_{10}\\dfrac{40}{${fmt(r0.spt.sv, 3)}}=${fmt(r0.spt.CNmid, 3)};\\ \\bar C_N=\\dfrac{1}{n}\\sum_{k=1}^{n}C_N(z_k)=${fmt(r0.spt.CN, 3)}\\ (n=${r0.spt.nSl});\\ N_{1,60}=\\bar C_NN_{60}=${fmt(r0.spt.CN, 3)}(${fmt(r0.spt.N, 0)})=${fmt(r0.spt.N160, 2)}`, note: "C\u0304_N = average of C_N at the mid-points of n equal slices (\u2264 1 ft) of each layer's contact length (table above); \u03b3 per layer (effective below the water table), top layer to grade.", cite: "Eqs. 10.4.6.2.4-1, -3" }) : null; })(),
    /*#__PURE__*/React.createElement(Calc, { label: "Total side resistance", eq: `R_s=\\sum q_{s,i}A_{s,i}=${fmt(g.Rs_comp,1)}\\ \\text{kip}` }),
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-1 leading-snug" }, "Sand/silt: ", /*#__PURE__*/React.createElement(RTex, { tex: "q_s=\\bar{N}_{160}/50" }), " (Eq. 10.7.3.8.6g-3, nondisplacement H-pile; N", /*#__PURE__*/React.createElement("sub", null, "1,60"), g.nCorr ? " = C_N N60 from the entered N60, 10.4.6.2.4" : " entered", "). Clay: ", /*#__PURE__*/React.createElement(RTex, { tex: "q_s=\\alpha S_u" }), " (Eq. 10.7.3.8.6b-1)."),
    /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Tip resistance", code: g.tipIsClay ? "AASHTO 10.7.3.8.6e" : "AASHTO 10.7.3.8.6g" }),
    g.tipIsClay
      ? /*#__PURE__*/React.createElement(Calc, { label: "Unit tip (clay)", eq: `q_p=9S_u=${fmt(g.qp,2)}\\ \\text{ksf}`, cite: "Eq. 10.7.3.8.6e-1" })
      : /*#__PURE__*/React.createElement("div", null,
          g.tipSpt && g.nCorr && /*#__PURE__*/React.createElement(Calc, { label: "N1,60 at the tip", eq: `\\sigma'_v(${fmt(g.tipSpt.z, 1)})=${fmt(g.tipSpt.sv, 3)}\\ \\text{ksf},\\ C_N=0.77\\log_{10}\\dfrac{40}{${fmt(g.tipSpt.sv, 3)}}=${fmt(g.tipSpt.CN, 3)},\\ N_{1,60}=${fmt(g.tipSpt.CN, 3)}(${fmt(g.tipSpt.N, 0)})=${fmt(g.tipSpt.N160, 2)}`, cite: "Eqs. 10.4.6.2.4-1, -3" }),   // PDA-D5
          /*#__PURE__*/React.createElement(Calc, { label: "Unit tip (sand)", eq: g.tipSpt ? `q_p=\\dfrac{0.8\\,N_{1,60}D_b}{D}=\\dfrac{0.8(${fmt(g.tipSpt.N160, 2)})(${fmt(g.Db, 2)})}{${fmt(g.tipSpt.D, 3)}}=${fmt(g.tipSpt.qpRaw, 2)}\\le q_L` : `q_p=\\dfrac{0.8\\,N_{160}D_b}{D}\\le q_L`, result: `=${fmt(g.qp,2)}\\ \\text{ksf}`, cite: "Eq. 10.7.3.8.6g-1" }),
          g.qL != null && /*#__PURE__*/React.createElement(Calc, { label: "Limiting tip", eq: g.tipSpt ? `q_L=${g.toeLayer && g.toeLayer.staticType === "silt" ? 6 : 8}N_{1,60}=${fmt(g.qL,1)}\\ \\text{ksf},\\quad D_b=${fmt(g.Db,2)}\\ \\text{ft}` : `q_L=${fmt(g.qL,0)}\\ \\text{ksf},\\quad D_b=${fmt(g.Db,1)}\\ \\text{ft}`, note: "8\u00d7N1,60 sand / 6\u00d7N1,60 silt" + (g.zScour > 0 ? "; D_b below the design scour depth" : "") })),
    /*#__PURE__*/React.createElement(Calc, { label: "Tip resistance", eq: `R_p=q_pA_p=${fmt(g.qp,2)}\\times ${fmt(g.boxArea_ft2,3)}=${fmt(g.Rp,1)}\\ \\text{kip}`, cite: "Eq. 10.7.3.8.6a-3" }),
    /*#__PURE__*/React.createElement(RptHeading, { n: "4", title: "Factored resistance & check", code: "AASHTO 10.7.3.8.6a" }),
    /*#__PURE__*/React.createElement(Calc, { label: "Nominal resistance", eq: `R_n=R_s+R_p=${fmt(g.Rs_comp,1)}+${fmt(g.Rp,1)}=${fmt(g.Rn_comp,1)}\\ \\text{kip}` }),
    /*#__PURE__*/React.createElement(Calc, { label: "Factored resistance", eq: `\\phi_{stat}R_n=${fmt(g.phiRn_comp,1)}\\ \\text{kip}`, note: "\u03c6=" + fmt(g.PHI.sand_stat, 2) + " sand / " + fmt(g.PHI.clay_stat, 2) + " clay side / " + fmt(g.PHI.clay_tip, 2) + " clay tip" + (g.grpFac < 1 ? ", incl. \u00d70.80 small-group" : "") + "; tip \u03c6 used " + fmt(g.phi_tip_stat, 2) }),
    // PDHW: the pile weight in the demand
    g.wt && g.wt.STL > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Pile weight", eq: `W=\\gamma_sAL=0.490\\dfrac{${fmt(g.wt.A, 2)}}{144}(${fmt(g.wt.L, 1)})=${fmt(g.wt.W, 2)}\\ \\text{kip}`, cite: "Table 3.5.1-1" }),
    g.wt && g.wt.STL > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Factored load on the soil", eq: `STL+\\gamma_{DC}W=${fmt(g.wt.STL, 1)}+${fmt(g.wt.g, 2)}(${fmt(g.wt.W, 2)})=${fmt(g.wt.P, 1)}\\ \\text{kip}`, cite: g.wt.g > 1 ? "Table 3.4.1-2" : "Table 3.4.1-1" }),
    /*#__PURE__*/React.createElement(RptCheck, { pass: g.comp_pass, eq: `\\phi_{stat}R_n=${fmt(g.phiRn_comp,1)}\\ \\text{kip}\\ ${g.comp_pass?"\\ge":"<"}\\ ${o.dl}=${fmt(g.STL,o.dlDec)}\\ \\text{kip}` }),
    // PDA-M1 (2026-10-20): field method -> required nominal bearing and driving resistance
    g.drv && g.drv.phiDyn && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(RptHeading, { n: "4a", title: "Required driving resistance", code: "AASHTO 10.5.5.2.3 \u00b7 10.7.3.6 \u00b7 C10.7.3.3" }),
      /*#__PURE__*/React.createElement(Narr, null, "Method: ", g.drv.label, ". The number of piles follows from \u03c6dyn of the field method (C10.5.5.2.3); the static check above is then the pile-length estimate of Eq. C10.7.3.3-1 (\u03c6dyn R_n = \u03c6stat R_n,stat, with R_n = P_u/\u03c6dyn)."),
      /*#__PURE__*/React.createElement(Calc, { label: "\u03c6dyn", eq: g.drv.xPhi ? `\\phi_{dyn}=1.00\\ \\text{(Extreme Event, 10.5.5.3)}` : `\\phi_{dyn}=${fmt(g.drv.phiTab, 2)}${g.drv.grpFac < 1 ? `\\times 0.80=${fmt(g.drv.phiDyn, 3)}\\ \\text{(small group)}` : ""}`, cite: "Table 10.5.5.2.3-1" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Required nominal bearing", eq: `R_n=\\dfrac{P_u}{\\phi_{dyn}}=\\dfrac{${fmt(g.STL, 1)}}{${fmt(g.drv.phiDyn, 3)}}=${fmt(g.drv.Rn_req, 1)}\\ \\text{kip}` }),
      g.drv.Rs_scour > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Side resistance lost to scour", eq: `R_{s,scour}=\\lambda_{bias}\\,(R_{s,no\\,scour}-R_s)=${fmt(g.drv.bias, 2)}(${fmt(g.drv.Rs_scour + g.Rs_comp, 1)}-${fmt(g.Rs_comp, 1)})=${fmt(g.drv.Rs_scour_b, 1)}\\ \\text{kip}`, note: "static analysis, unfactored, times the method bias (input)", cite: "10.7.3.6, C10.7.3.6" }),
      g.drv.Rdd > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Downdrag side resistance (CTDOT)", eq: `R_{dd}=${fmt(g.drv.Rdd, 1)}\\ \\text{kip}`, note: "CTDOT BDM: Ultimate Pile Capacity = factored load/\u03c6 + scour + downdrag. AASHTO 10th Ed. 10.7.3.7 alone would take the drag load as zero at the geotechnical strength limit state.", cite: "CTDOT BDM" }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: true, eq: `R_{ndr}=R_n+R_{s,scour}${g.drv.Rdd > 0 ? "+R_{dd}" : ""}=${fmt(g.drv.Rn_req, 1)}+${fmt(g.drv.Rs_scour_b, 1)}${g.drv.Rdd > 0 ? "+" + fmt(g.drv.Rdd, 1) : ""}=${fmt(g.drv.Rndr, 1)}\\ \\text{kip (required nominal driving resistance)}` })),
    // PDA-DR (2026-10-20): drivability, 10.7.8; set-up / relaxation, 10.7.3.4
    g.drive && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(RptHeading, { n: "4b", title: "Drivability", code: "AASHTO 10.7.8 \u00b7 10.7.3.4 \u00b7 \u03c6da 6.5.4.2" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Driving stress limit (steel)", eq: `\\sigma_{dr}\\le 0.9\\,\\phi_{da}f_y=0.9(${fmt(g.drive.phiDa, 2)})(${fmt(g.drive.Fy, 0)})=${fmt(g.drive.lim, 1)}\\ \\text{ksi}`, cite: "Eq. 10.7.8-1; \u03c6da = 1.00 (6.5.4.2)" }),
      g.drive.stressC ? /*#__PURE__*/React.createElement(RptCheck, { pass: g.drive.stressC.pass, eq: `\\sigma_{dr,c}=${fmt(g.drive.stressC.s, 1)}\\ ${g.drive.stressC.pass ? "\\le" : ">"}\\ ${fmt(g.drive.lim, 1)}\\ \\text{ksi (wave equation, compression)}` })
        : /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-amber-700 mb-1 pdNL" }, pdNL("Driving stresses not entered.", [["Required:", "10.7.8 requires a wave equation analysis."], ["No estimate:", "the 10th Ed. gives no simplified estimate, and the tool does not compute one."]], { act: ["Input needed: enter its maximum compressive (and tensile) stress in the " + o.panel + "."] })),
      g.drive.stressT && /*#__PURE__*/React.createElement(RptCheck, { pass: g.drive.stressT.pass, eq: `\\sigma_{dr,t}=${fmt(g.drive.stressT.s, 1)}\\ ${g.drive.stressT.pass ? "\\le" : ">"}\\ ${fmt(g.drive.lim, 1)}\\ \\text{ksi (wave equation, tension)}` }),
      g.drive.RndrEOD != null && /*#__PURE__*/React.createElement(Calc, { label: "Set-up / relaxation", eq: g.drive.formula ? `R_{ndr,EOD}=R_{ndr}=${fmt(g.drive.RndrEOD, 1)}\\ \\text{kip (driving formula: EOD method, \\phi\\text{ assumes set-up})}` : `f=\\dfrac{R_{restrike}}{R_{EOD}}=${fmt(g.drive.fsu, 2)};\\quad R_{ndr,EOD}=\\dfrac{R_{ndr}}{f}=\\dfrac{${fmt(g.drive.Rndr, 1)}}{${fmt(g.drive.fsu, 2)}}=${fmt(g.drive.RndrEOD, 1)}\\ \\text{kip}`, note: g.drive.formula ? "C10.7.3.4.3." : (g.drive.fsu > 1 ? "Set-up: R_ndr to be verified by restrike (10.7.3.4.3)." : g.drive.fsu < 1 ? "Relaxation: restrike required (10.7.3.4.2)." : "No set-up or relaxation (f = 1.0)."), cite: "10.7.3.4" }),
      // PDA-MP (2026-10-20): minimum penetration, 10.7.6
      g.drive.minPen && /*#__PURE__*/React.createElement(Calc, { label: "Minimum penetration", eq: `z_{min}=\\max(${g.drive.minPen.items.map(x => fmt(x.z, 1)).join(",\\,")})=${fmt(g.drive.minPen.zMin, 1)}\\ \\text{ft}${g.drive.minPen.tipElMin != null ? `\\ (\\text{El. }${fmt(g.drive.minPen.gradeEl, 1)}-${fmt(g.drive.minPen.zMin, 1)}=${fmt(g.drive.minPen.tipElMin, 1)})` : ""}`, note: "Requirements entered (ft below " + (o.upRef ? "the cap" : "grade") + "): " + g.drive.minPen.items.map(x => x.l + " " + fmt(x.z, 1)).join("; ") + ". Governs: " + g.drive.minPen.gov.l + ".", cite: "10.7.6" }),
      g.drive.minPen && /*#__PURE__*/React.createElement(RptCheck, { pass: g.drive.minPen.pass, eq: `\\text{pile toe }${fmt(g.drive.minPen.toeNow, 1)}\\ ${g.drive.minPen.pass ? "\\ge" : "<"}\\ z_{min}=${fmt(g.drive.minPen.zMin, 1)}\\ \\text{ft};\\ \\text{controlling tip }${fmt(g.drive.minPen.ctrlZ, 1)}\\ \\text{ft}${g.drive.minPen.tipElCtrl != null ? `\\ (\\text{El. }${fmt(g.drive.minPen.tipElCtrl, 1)})` : ""}` }),
      g.drive.minPen && /*#__PURE__*/React.createElement(Calc, { label: "Driving resistance to reach z_min", eq: `R_{n,stat}(z_{min})=${fmt(g.drive.minPen.RdrMin, 1)}\\ \\text{kip}`, note: "Static analysis (Module 01 method) to z_min with all soil present (scourable and drag-zone soil is driven through), unfactored.", cite: "10.7.8" }),
      g.drive.hammer && /*#__PURE__*/React.createElement(RptCheck, { pass: g.drive.hammer.pass, eq: `R_{hammer}=${fmt(g.drive.hammer.Rh, 1)}\\ ${g.drive.hammer.pass ? "\\ge" : "<"}\\ \\max(R_{ndr,EOD},\\,R_{n,stat}(z_{min}))=${fmt(g.drive.hammer.Rreq, 1)}\\ \\text{kip (maximum driving resistance needed, 10.7.8)}` }),
      // PDA-BC (2026-10-20): blow count, C10.7.8
      g.drive.blow && /*#__PURE__*/React.createElement(RptCheck, { pass: g.drive.blow.pass, eq: `N_{blow}=${fmt(g.drive.blow.n, 1)}\\ ${g.drive.blow.pass ? "\\le" : ">"}\\ ${fmt(g.drive.blow.lim, 1)}\\ \\text{blows/in (wave equation at the driving criterion; C10.7.8: 10\\text{\\textendash}15)}${g.drive.blow.limOutside ? "\\ \\text{limit above the C10.7.8 range}" : ""}` })),
    (g.enableTension || o.upRef) && /*#__PURE__*/React.createElement("div", null,   // PDA-IAB: o.upRef = the integral pile (resistance, no demand)
      /*#__PURE__*/React.createElement(RptHeading, { n: "5", title: "Uplift resistance", code: "\u03c6up=" + fmt(g.PHI.sand_up, 2) + " (Table 10.5.5.2.3-1)" }),
      /*#__PURE__*/React.createElement(Narr, null, "In tension the tip is not credited; uplift is resisted by side resistance only, with a lower resistance factor reflecting the reduced reliability of side resistance in uplift."),
      o.upRef && /*#__PURE__*/React.createElement(Calc, { label: "Nominal uplift", eq: `R_{n,up}=R_s=${fmt(g.Rn_up,1)}\\ \\text{kip}`, cite: "side resistance only" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Factored uplift", eq: `\\phi_{up}R_s=${fmt(g.phiRn_up,1)}\\ \\text{kip}`, cite: "side resistance only" }),
      g.enableTension && /*#__PURE__*/React.createElement(RptCheck, { pass: g.up_pass, eq: `\\phi_{up}R_s=${fmt(g.phiRn_up,1)}\\ \\text{kip}\\ ${g.up_pass?"\\ge":"<"}\\ T_u=${fmt(g.Tu,0)}\\ \\text{kip}` })),
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-amber-700 bg-amber-50 border border-amber-300 rounded-sm px-2 py-1 leading-snug mt-1 pdNL" }, pdNL(
      "⚠ Static analysis for length/capacity estimate.", [["Field-verify", "nominal resistance via dynamic testing / driving criteria (φdyn, Table 10.5.5.2.3-1)."], ["Box-perimeter and plugged-tip assumptions", "per C10.7.3.8.6f — confirm plugging suits the section and soil."]])));
}
function SoilProfilePanel({ I, set, r, pyRes }) {
  const e = React.createElement;
  return e("div", { "data-rtab-fixed": "soilprof", id: "pd-soilprof" },
    e(Panel, { title: "Soil profile", sub: I.pileType === "iab" ? ((I.iabTier2 && I.iabNlSoilSource === "layered") ? "layers for the Tier 2 nonlinear p-y check" : "") + ((I.iabTier2 && I.iabNlSoilSource === "layered") && I.iabGeoOn ? " and " : "") + (I.iabGeoOn ? "layers for the geotechnical axial resistance (Module 13)" : "") + "; depths below the bottom of the cap" : "layers used by the p-y analysis" + (I.pileType === "hpile" ? " and the static axial capacity" : "") },
      e("div", { className: "pd-soilprof-fig" }, Object.values(React.useContext(PdNegCtx)).some(x => x.rule === "blank") ? e("p", { className: "text-[11px] text-slate-500 p-2" }, "The drawing shows again once every blank input has a value.")   // PDBL
        : e(SoilPileProfile, { I, r, pyRes })),
      e("p", { className: "text-[10px] text-slate-500 leading-snug mt-3 mb-2" }, "Define the soil profile top-down: each row starts at its top depth (ft below grade) and continues to the next row; the last layer continues to the end of the model. The drawing above updates as you edit; hover a layer for its values."),
      e(PyLayerTable, { I, set }),
      e("div", { className: "mt-3 flex items-center gap-2 text-[10px] font-mono-tech" },
        e("label", { className: "flex items-center gap-1.5 text-slate-600 cursor-pointer" },
          e("input", { type: "checkbox", checked: !!I.solverLayered, onChange: ev => set('solverLayered', ev.target.checked) }),
          "use layered profile (uncheck for a single uniform layer)"))));
}
/* every "Soil profile workspace" button now opens the Soil profile input tab */
function gotoSoilProfileTab(setRailTab) {
  setRailTab("soilprof");
  setTimeout(() => {
    const el = document.getElementById("pd-soilprof"); if (!el) return;
    el.scrollIntoView({ block: "start", behavior: "auto" });
    const f = el.querySelector("table input:not([disabled]), table select"); if (f) f.focus({ preventScroll: true });
  }, 60);
}
