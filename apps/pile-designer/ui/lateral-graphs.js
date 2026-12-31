/* apps/pile-designer/ui/lateral-graphs.js — the Lateral graphs tab. */
/* ============================================================
   LATERAL GRAPHS OUTPUT TAB (UI only, 2026-10-11)
   ------------------------------------------------------------
   Every lateral-analysis graph on one output tab ("Lateral graphs", next to
   "Lateral (p-y)"), drawn larger, with a sub-tab strip: Deflection · Moment ·
   Shear (Figure F-1), Moment — all cases (F-2), p-y curves (F-3), Soil
   reaction, Pushover & stiffness, LPILE comparison. All charts are Plotly
   (engineer 2026-10-11: "those new graphs should be using plotly"). Module 02
   keeps the calculation and links here. The sub-tab is remembered per browser
   in micropile_lrfd_latGraphTab_v1 (not project data). Charts drawn while the
   tab is hidden are resized when it is shown (Plotly.Plots.resize). Nothing is
   computed here: every value is read from pyRes / solved / caseRes / pmCurve /
   the LPILE import, as the plots in Module 02 did before.
============================================================ */
const LATG_KEY = "micropile_lrfd_latGraphTab_v1";
const LATG_TABS = [["dmv", "Deflection · Moment · Shear"], ["mcases", "Moment — all cases"], ["py", "p-y curves"], ["soil", "Soil reaction"], ["stiff", "Pushover & stiffness"], ["lpile", "LPILE comparison"]];
function readLatGraphTab() { try { return window.localStorage.getItem(LATG_KEY) || "dmv"; } catch (e) { return "dmv"; } }
function latGraphTabsFor(I, hasLpile) {
  const py = I.lateralSource === "py";
  return LATG_TABS.map(t => t[0]).filter(id => id === "dmv" || id === "py" || (py && (id === "mcases" || id === "soil" || id === "stiff")) || (id === "lpile" && hasLpile));
}
/* select the Lateral graphs output tab (and a sub-tab) and scroll to it */
function showLatGraphs(sub) {
  if (sub) {
    try { window.localStorage.setItem(LATG_KEY, sub); } catch (e) {}
    if (window.__pdSetLatGraphTab) window.__pdSetLatGraphTab(sub);
  }
  const card = document.getElementById("pd-latgfx");
  if (!card) return false;
  showOutTabOf(card);
  const smooth = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  setTimeout(() => card.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }), 30);
  return true;
}
function LatGraphsLinks({ ids, lead }) {
  const e = React.createElement;
  return e("div", { className: "pd-lg-links" },
    lead ? e("span", { className: "pd-lg-links-lead" }, lead) : null,
    ids.map(id => e("button", { key: id, type: "button", className: "pd-lg-link", onClick: () => showLatGraphs(id) },
      (LATG_TABS.find(t => t[0] === id) || [id, id])[1], " →")));
}
/* shared Plotly styling for the tab */
function latAx(title, extra) {
  return Object.assign({ title: { text: title, font: { size: 11 } }, gridcolor: C.grid, zeroline: true, zerolinecolor: "#cbd5e1", linecolor: C.blueprint, ticks: "outside", tickcolor: C.blueprint, automargin: true }, extra || {});
}
function latLayout(over) {
  return baseLayout(Object.assign({ margin: { l: 58, r: 14, t: 10, b: 46 }, hovermode: "closest", hoverlabel: { font: { family: PLOT_FONT, size: 11 } } }, over));
}
function LatPanel({ title, children, note }) {
  const e = React.createElement;
  return e("div", { className: "pd-lg-panel" },
    title ? e("div", { className: "pd-lg-h" }, title) : null,
    children,
    note ? e("div", { className: "pd-lg-note" }, note) : null);
}
/* one response quantity vs depth (Figure F-1, single view) */
function LatProfileOne({ records, which, stickFt, height, deflWarn, kv, narrow }) {
  const k = which === "y" ? "defl" : which === "M" ? "mom" : "shear";
  const z = records.map(r => r.depth - (stickFt || 0)), v = records.map(r => r[k]); // depth below grade
  let iM = 0; v.forEach((x, i) => { if (Math.abs(x) > Math.abs(v[iM])) iM = i; });
  const col = which === "y" ? C.blueprint2 : which === "M" ? C.accent : C.blueprint;
  const fill = which === "y" ? "rgba(61,106,148,0.10)" : which === "M" ? "rgba(201,98,46,0.12)" : "rgba(20,48,74,0.10)";
  const unit = which === "y" ? "in" : which === "M" ? "kip·ft" : "kip";
  const nm = which === "y" ? "deflection y" : which === "M" ? "moment M" : "shear V";
  const dp = which === "y" ? 4 : which === "M" ? 1 : 2;
  const G = latGradeLine(), shapes = G.shapes, anns = G.annotations;
  // F25 (O37): large head-deflection warning limit, +/- f x D (deflection view only)
  const dwX = which === "y" ? pyDeflWarnLines(deflWarn, v) : [];   // no axis widening
  if (dwX.length) {
    dwX.forEach(xv => shapes.push({ type: "line", xref: "x", yref: "paper", x0: xv, x1: xv, y0: 0, y1: 1, line: { color: "#b7791f", width: 1.5, dash: "dot" } }));
    anns.push({ xref: "x", yref: "paper", x: dwX[0], y: 0.02, xanchor: "right", yanchor: "bottom", textangle: -90, showarrow: false,
      text: "\u00b1" + fmt(deflWarn.f, 2) + " \u00d7 D = \u00b1" + fmt(deflWarn.lim, 2) + " in (large-deflection warning)", bgcolor: "rgba(255,255,255,0.8)", font: { size: 10, color: "#8a5a1f", family: PLOT_FONT } });
  }
  if (kv) {   // F26 b: key values, capacity / limit lines and depth to fixity
    const lo = Math.min(0, ...v), hi = Math.max(0, ...v), m = Math.max(Math.abs(lo), Math.abs(hi)) * 1.15 || 1;
    const span = Math.max(z[z.length - 1] - z[0], 1e-6), zLo = z[0] - 0.04 * span, zHi = z[z.length - 1] + 0.03 * span;
    const mb = 46 + (narrow ? 110 : 60), plotH = height - 10 - mb;
    const O = latOverlay(kv, which, "x", "y", [lo < 0 ? -m : 0, hi > 0 ? m : 0.01], { narrow, big: !narrow, legend: true, fixLabel: true, pxFt: plotH / (zHi - zLo), zLo, zHi, seen: {} });
    return React.createElement(Plot, {
      data: [{ x: v, y: z, mode: "lines", fill: "tozerox", fillcolor: fill, line: { color: col, width: 2.5 }, name: nm, showlegend: false,
        hovertemplate: "depth %{y:.2f} ft below grade<br>" + nm + " = %{x:." + dp + "f} " + unit + "<extra></extra>" }, ...O.traces,
        ...(dwX.length ? [{ x: [null], y: [null], mode: "lines", line: { color: "#b7791f", width: 1.5, dash: "dot" }, hoverinfo: "skip",
          name: "±" + latFmt(deflWarn.f, 2) + " × D = ±" + latFmt(deflWarn.lim, 2) + " in" + (narrow ? " (warning)" : " (large-deflection warning)") }] : [])],
      layout: latLayout({ height, margin: { l: 58, r: 14, t: 10, b: mb }, showlegend: true, legend: { orientation: "h", x: 0, y: -48 / plotH, yanchor: "top", entrywidth: narrow ? 1 : 0.33, entrywidthmode: "fraction", tracegroupgap: 0, font: { size: 9, family: PLOT_FONT } },
        shapes, annotations: anns.filter(a => a.textangle !== -90).concat(O.anns),   // F26: the warning label is in the legend
        xaxis: latAx(nm + " (" + unit + ")", { range: O.range }),
        yaxis: latAx("depth below grade (ft)", { range: [zHi, zLo], autorange: false, zeroline: false }) }),
      height });
  }
  return React.createElement(Plot, {
    data: [
      { x: v, y: z, mode: "lines", fill: "tozerox", fillcolor: fill, line: { color: col, width: 2.5 }, name: nm,
        hovertemplate: "depth %{y:.2f} ft below grade<br>" + nm + " = %{x:." + dp + "f} " + unit + "<extra></extra>" },
      { x: [v[iM]], y: [z[iM]], mode: "markers+text", marker: { color: "#b23b3b", size: 8 }, text: [" max " + fmt(v[iM], dp) + " "], textposition: v[iM] < 0 ? "middle left" : "middle right",
        textfont: { size: 10, family: PLOT_FONT, color: "#b23b3b" }, hoverinfo: "skip", showlegend: false }
    ],
    layout: latLayout({ height, showlegend: false, shapes, annotations: anns,
      xaxis: latAx(nm + " (" + unit + ")"),
      yaxis: latAx("depth below grade (ft)", { autorange: "reversed", zeroline: false }) }),
    height });
}
/* grade line (depth 0) for the depth plots: every lateral graph uses depth below grade */
function latGradeLine() {
  return {
    shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: 0, y1: 0, line: { color: "#5a5a4a", width: 1.2, dash: "dash" } }],
    annotations: [{ xref: "paper", x: 0.01, xanchor: "left", yref: "y", y: 0, yanchor: "bottom", showarrow: false, text: "grade", font: { size: 10, color: "#5a5a4a", family: PLOT_FONT } }]
  };
}
function LatFail({ pyRes, dav }) {
  const e = React.createElement;
  // F26 d: the Davisson & Robinson depth does not depend on the solve; shown here too
  const dv = dav ? e("div", { style: { marginTop: "4px" }, "data-lg-dav": "1" }, e("b", null, "Davisson & Robinson fixity (independent of the p-y solve): "), dav.keyVal) : null;
  // F22 (O33) "did not converge" outcome: the same note Module 02 shows
  if (pyRes && pyRes.noConv) return e("div", { className: "pd-lg-fail", role: "alert" },
    e("div", { style: { fontWeight: 700, marginBottom: "4px" } }, "No graphs are shown: the lateral p-y analysis did not converge."),
    e(PyNoConvNote, { why: pyRes.why }), dv);
  return e("div", { className: "pd-lg-fail", role: "alert" },
    e("b", null, "The nonlinear p-y analysis did not converge — no response graphs are shown."),
    " ", pyRes && pyRes.msg ? "Solver message: " + pyRes.msg + " " : "",
    "The graphs return when the solve converges (Module 02 on the Lateral (p-y) tab holds the inputs).", dv);
}
function LatGraphsCard({ I, set, pyRes, solved, activeLayers, pyDepths, setPyDepths, caseRes, runAllCases, pmCurve, lpileParse, r, actType, setRailTab }) {
  const e = React.createElement;
  const lp = lpileParse && lpileParse.ok && lpileParse.records && lpileParse.records.length > 2 ? lpileParse : null;
  const ids = latGraphTabsFor(I, !!lp);
  const [tab, setTab] = React.useState(readLatGraphTab);
  const [view, setView] = React.useState("all"); // F-1: all three, or one quantity large
  const [narrow, setNarrow] = React.useState(false); // F26: fewer labels on a narrow card
  const choose = React.useCallback(t => { setTab(t); try { window.localStorage.setItem(LATG_KEY, t); } catch (err) {} }, []);
  React.useEffect(() => { window.__pdSetLatGraphTab = setTab; return () => { if (window.__pdSetLatGraphTab === setTab) window.__pdSetLatGraphTab = null; }; }, []);
  const cur = ids.indexOf(tab) >= 0 ? tab : ids[0];
  const ref = React.useRef(null);
  // Plotly gotcha: a chart drawn while its tab is hidden keeps the default
  // size; resize every chart in the card when the card's width changes
  // (hidden -> shown, window resize) and after a sub-tab or view switch.
  const fitPlots = React.useCallback(() => {
    const el = ref.current;
    if (!el || !window.Plotly || el.getClientRects().length === 0) return;
    el.querySelectorAll(".js-plotly-plot").forEach(p => { try { window.Plotly.Plots.resize(p); } catch (err) {} });
  }, []);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    let raf = 0, lastW = -1;
    const onSize = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w === lastW) return;
      lastW = w; setNarrow(w > 0 && w < 700); cancelAnimationFrame(raf); raf = requestAnimationFrame(fitPlots);
    };
    if (!("ResizeObserver" in window)) { window.addEventListener("resize", onSize); return () => window.removeEventListener("resize", onSize); }
    const ro = new ResizeObserver(onSize); ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [fitPlots]);
  React.useEffect(() => { const t = setTimeout(fitPlots, 80); return () => clearTimeout(t); }, [cur, view, fitPlots]);
  const onKey = (ev, i) => {
    let j = null;
    if (ev.key === "ArrowRight") j = (i + 1) % ids.length;
    else if (ev.key === "ArrowLeft") j = (i - 1 + ids.length) % ids.length;
    else if (ev.key === "Home") j = 0;
    else if (ev.key === "End") j = ids.length - 1;
    if (j == null) return;
    ev.preventDefault(); choose(ids[j]);
    setTimeout(() => { const b = document.getElementById("lgtab-" + ids[j]); if (b) b.focus(); }, 0);
  };
  const src = I.lateralSource, isPy = src === "py";
  const ok = isPy && pyRes && pyRes.ok;
  const fail = isPy && !ok ? e(LatFail, { pyRes, dav: latDavisson(r, I.solverFree || 0) }) : null;
  const stickFt = ok && pyRes.setup ? pyRes.setup.stick_in / 12 : null;
  const H = 520;
  // F25 (O37): large head-deflection warning (limit lines on the deflection plots; note)
  const dw = ok ? pyDeflWarnOfRes(pyRes, I) : null;
  const K = ok ? latKV(I, r, pyRes, actType) : null;   // F26 b: key values (display only)

  /* ---- Deflection · Moment · Shear (Figure F-1) ---- */
  const dmv = () => {
    if (isPy) {
      if (!ok) return fail;
      if (!pyRes.records || pyRes.records.length <= 2) return e("div", { className: "pd-lg-note" }, "No response profile.");
      const views = [["all", "All three"], ["y", "Deflection"], ["M", "Moment"], ["V", "Shear"]];
      return e(React.Fragment, null,
        e("div", { className: "pd-lg-seg", role: "group", "aria-label": "Figure F-1 view" }, views.map(([v, l]) =>
          e("button", { key: v, type: "button", "aria-pressed": view === v ? "true" : "false", onClick: () => setView(v) }, l))),
        e(LatPanel, { title: "Figure F-1: deflection, moment and shear vs depth (active case)",
          note: "Nonlinear p-y, M-φ EI " + (pyRes.eiVar ? "on" : "off") + ". M_max = " + fmt(pyRes.Mmax_kft, 1) + " kip·ft at " + fmt(pyRes.zMmax, 1) + " ft below grade; head deflection " + fmt(pyRes.headDefl_in, 3) + " in. Depth below grade (stickup negative). Same solution as the printed Figure F-1." },
          view === "all" ? e(LpileProfilePlot, { records: pyRes.records, height: H + 80, zOffset: stickFt || 0, kv: K, narrow, deflWarn: dw, layers: I.soilLayers })
            : e(LatProfileOne, { records: pyRes.records, which: view, stickFt, height: 640, kv: K, narrow, deflWarn: dw }),
          e(LatKeys, { items: latKeysF1(K), title: "Key values (active case)" })),
        dw && e("div", { className: dw.warn ? "pd-lg-warn" : "pd-lg-note", role: dw.warn ? "note" : undefined, style: dw.warn ? { border: "1px solid #b7791f", background: "rgba(183,121,31,0.10)", color: "#7a4d15", padding: "6px 9px", borderRadius: "2px", marginTop: "8px", fontSize: "12px", lineHeight: 1.45 } : undefined },
          dw.warn ? e("div", { className: "pdNL" }, pdNL("⚠ Warning — " + pyDeflWarnText(dw) + ".", PY_DEFL_WARN_NL))
            : !pyDeflWarnLines(dw, pyRes.records.map(r0 => r0.defl)).length
              ? "Large head-deflection warning limit = " + fmt(dw.lim, 2) + " in (" + fmt(dw.f, 2) + " D, D = " + fmt(dw.D, 2) + " in; set in the " + (I.pileType === "hpile" ? "p-y / lateral" : "Bond / p-y") + " input tab) \u2014 not reached: head deflection " + fmt(pyRes.headDefl_in, 3) + " in = " + fmt(dw.yD, 2) + " D. (Outside the plotted range, so no line is drawn.)"
            : "Dotted amber lines on the deflection plot: the large head-deflection warning limit \u00b1" + fmt(dw.f, 2) + " \u00d7 D = \u00b1" + fmt(dw.lim, 2) + " in (D = " + fmt(dw.D, 2) + " in; set in the " + (I.pileType === "hpile" ? "p-y / lateral" : "Bond / p-y") + " input tab). Head deflection " + fmt(pyRes.headDefl_in, 3) + " in = " + fmt(dw.yD, 2) + " D: no warning."),
        e("div", { style: { marginTop: "12px" } }, e(ElevationPlot, { I: I, pyRes: pyRes, height: 520, narrow: narrow, kv: K })));
    }
    if (src === "solver") {
      return e(LatPanel, { title: "Linear estimate: deflection and moment vs depth (active case)" },
        e(LateralDiagram, { solved: solved, I: I, height: H, lpileOverlay: lp ? lp.records : null }),
        lp && (() => {
          const lpM = lp.summary.Mmax; // kip-ft
          const biM = solved.Mmax_kft; // kip-ft
          const lpV = lp.inputs ? lp.inputs.shear_kip : null;
          const loadMatch = lpV != null ? Math.abs(lpV - I.Plat) <= 0.1 : null;
          const ratio = lpM > 0 ? biM / lpM : null;
          const under = biM < lpM;
          return /*#__PURE__*/React.createElement("div", {
            className: "mt-2 rounded-sm border p-2 text-[10px] leading-snug",
            style: {
              borderColor: "#2f6f3e",
              background: "rgba(47,111,62,0.05)"
            }
          }, /*#__PURE__*/React.createElement("div", {
            className: "font-mono-tech mb-1",
            style: {
              color: "#14304a"
            }
          }, /*#__PURE__*/React.createElement("b", null, "Built-in vs LPILE"), " (dashed green = LPILE)"), /*#__PURE__*/React.createElement("div", {
            className: "font-mono-tech",
            style: {
              color: "#334155"
            }
          }, "Built-in M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(biM, 1), " kip·ft · LPILE M", /*#__PURE__*/React.createElement("sub", null, "max"), " = ", fmt(lpM, 1), " kip·ft · ratio = ", ratio != null ? fmt(ratio, 2) : "—"), loadMatch === false && /*#__PURE__*/React.createElement("div", {
            className: "mt-1",
            style: {
              color: "#b23b3b"
            }
          }, "⚠ Loads differ — LPILE lateral ", fmt(lpV, 1), " kip vs built-in ", fmt(I.Plat, 1), " kip. The curves aren't a like-for-like comparison until the loads match (sync via the import panel)."), loadMatch !== false && /*#__PURE__*/React.createElement("div", {
            className: "mt-1",
            style: {
              color: under ? "#b23b3b" : "#2f6f3e"
            }
          }, under ? `The linear built-in estimate is ${fmt((1 - ratio) * 100, 0)}% below LPILE here — as expected, the linear model under-predicts once soil yields. Use the LPILE moment for design.` : `The built-in estimate is at or above LPILE here (${fmt(ratio, 2)}×). Still verify against LPILE before sealing.`));
        })());
    }
    return e("div", { className: "pd-lg-note" }, "The lateral basis is “Input Mmax (from LPILE)”: the tool does not compute response profiles. ",
      lp ? "The imported LPILE profiles are on the LPILE comparison sub-tab." : "Import an LPILE output in Module 02 to plot its profiles here.");
  };

  /* ---- Moment — all cases (Figure F-2) ---- */
  const mcases = () => {
    const rr = caseRes && caseRes.rows;
    const runBtn = e("button", { type: "button", className: "pd-lg-link", onClick: runAllCases }, rr ? "Re-run all cases" : "Run all cases");
    if (caseRes && caseRes.busy) return e("div", { className: "pd-lg-note" }, "Running all cases…");
    if (caseRes && caseRes.fail) return e("div", { className: "pd-lg-note" }, "The case run failed: " + caseRes.msg + " ", runBtn);
    if (!rr) return e("div", { className: "pd-lg-note" }, "Figure F-2 needs the per-case p-y solves. Run all LRFD cases (the same run as “Run all cases” in the Load cases card) to plot every case’s moment profile. ", runBtn);
    const withP = rr.filter(r0 => r0.prof), noP = rr.filter(r0 => !r0.prof);
    const ck = latCaseKeys(caseRes);   // F26 b: per-case Mmax and depth, governing case
    return e(LatPanel, { title: "Figure F-2: moment profiles, all LRFD load cases overlaid (per-case p-y solves)",
      note: e(React.Fragment, null, "Each case solved with its own loads (the case envelope run" + (caseRes.at ? ", " + caseRes.at : "") + "). Depth below grade; negative = stickup. ",
        noP.length ? "No profile (p-y solve did not converge): " + noP.map(r0 => r0.name).join(", ") + ". " : "", runBtn) },
      withP.length ? e(Plot, {
        data: withP.map((r0, i) => {
          const cols = ["#14304a", "#c9622e", "#2f6f3e", "#3d6a94", "#8a5a1f", "#7a4a7a"];
          const pk = ck.peak[i], gov = i === ck.gov;
          return { x: r0.prof.m, y: r0.prof.d, mode: "lines", line: { color: cols[i % 6], width: gov ? 3.4 : 1.6 }, opacity: gov || ck.gov < 0 ? 1 : 0.8,
            name: r0.name + (r0.Mmax != null ? " \u00b7 Mmax " + latFmt(r0.Mmax, 1) + " @ " + latFmt(pk.d, 1) + " ft" : "") + (gov ? " (governs)" : ""),
            hovertemplate: r0.name.replace(/%/g, "%%") + (r0.Mmax != null ? " (Mmax " + latFmt(r0.Mmax, 1) + " kip·ft @ " + latFmt(pk.d, 1) + " ft)" : "") + "<br>depth %{y:.2f} ft below grade<br>M = %{x:.1f} kip·ft<extra></extra>" };
        }).concat(ck.gov >= 0 ? [{ x: [ck.peak[ck.gov].m], y: [ck.peak[ck.gov].d], mode: "markers+text", cliponaxis: false, marker: { color: "#b23b3b", size: 10, symbol: "diamond" },
          text: ["envelope max " + latFmt(withP[ck.gov].Mmax, 1) + " kip·ft"], textposition: ck.peak[ck.gov].m < 0 ? "top right" : "top left", textfont: { size: 10, family: PLOT_FONT, color: "#b23b3b" },
          name: "envelope max", showlegend: false, hovertemplate: "envelope max |M| = " + latFmt(withP[ck.gov].Mmax, 1) + " kip·ft<br>" + withP[ck.gov].name.replace(/%/g, "%%") + " @ " + latFmt(ck.peak[ck.gov].d, 1) + " ft<extra></extra>" }] : []),
        layout: latLayout({ height: H, ...latGradeLine(), showlegend: true, legend: { orientation: "h", x: 0, y: -0.14, yanchor: "top", entrywidth: narrow ? 1 : 0.5, entrywidthmode: "fraction", tracegroupgap: 0, font: { size: 10, family: PLOT_FONT } },
          xaxis: latAx("M (kip·ft)", (() => { const all = withP.flatMap(r0 => r0.prof.m); const lo = Math.min(0, ...all), hi = Math.max(0, ...all), sp = Math.max(hi - lo, 1e-6); return { range: [lo - 0.05 * sp, hi + 0.1 * sp] }; })()),
          yaxis: latAx("depth below grade (ft)", { autorange: "reversed", zeroline: false }) }), height: H })
        : e("div", { className: "pd-lg-note" }, "No case converged; nothing to plot."),
      e(LatKeys, { items: ck.items, title: "Key values (all cases)" }));
  };

  /* ---- p-y curves (Figure F-3, plus the standard-depth curves) ---- */
  const pyTab = () => isPy && !ok ? fail : e(React.Fragment, null,
    e(LatPanel, { title: "Figure F-3: p-y curves at selected depths (active case)" },
      e(PyCurvesFig, { I: I, pyRes: pyRes, solved: solved, activeLayers: activeLayers, depths: pyDepths, setDepths: setPyDepths })),
    ok && pyRes.curves && pyRes.curves.length > 0 && e("div", { style: { marginTop: "12px" } }, e(LatPanel, { title: "p-y curves at 1, 2.5, 5, 10 and 20 pile widths below grade · ● = operating point" },
      /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "The nonlinear soil springs: horizontal resistance p (per unit length) vs pile deflection y, at several depths. Stiffer/stronger with depth. The ● marks where each spring is actually operating under the design load — near the flat top means the soil is near its ultimate resistance there."),
      /*#__PURE__*/React.createElement(InputsUsed, { tab: "soil", setTab: setRailTab, panelTitle: "Lateral analysis",   // PDRL: the probe depth is entered in the input rail
        items: [["probe depth", fmt(I.pyCurveDepth || 0, 1), "ft below grade (0 = off)"]] }),
      /*#__PURE__*/React.createElement(Plot, {
        data: [
          ...pyRes.curves.map((c2, i2) => {
            const cols = ["#14304a", "#3d6a94", "#c9622e", "#2f6f3e", "#8a5a1f"];
            return { x: c2.pts.map(p2 => p2.y), y: c2.pts.map(p2 => p2.p), mode: "lines",
              line: { color: cols[i2 % 5], width: 2 }, name: fmt(c2.d_ft, 1) + " ft (" + c2.model + ")",
              hoverinfo: "text", text: c2.pts.map(p2 => fmt(c2.d_ft, 1) + " ft<br>y=" + fmt(p2.y, 3) + " in<br>p=" + fmt(p2.p, 1) + " lb/in") };
          }),
          { x: pyRes.curves.map(c2 => c2.op.y), y: pyRes.curves.map(c2 => c2.op.p), mode: "markers",
            marker: { color: "#b23b3b", size: 8, symbol: "circle" }, name: "operating",
            hoverinfo: "text", text: pyRes.curves.map(c2 => "operating @ " + fmt(c2.d_ft, 1) + " ft<br>y=" + fmt(c2.op.y, 3) + " in<br>p=" + fmt(c2.op.p, 1) + " lb/in") }
        ],
        layout: latLayout({ height: 420, showlegend: true, legend: { orientation: "h", x: 0, y: -0.16, yanchor: "top", entrywidth: 140, font: { size: 10, family: PLOT_FONT } },
          xaxis: latAx("y — pile deflection (in)"), yaxis: latAx("p — soil resistance (lb/in)") }),
        height: 420 }),
      /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" },
        "Curves include the Georgiadis equivalent-depth offsets and the p/y multipliers exactly as the solve applies them. Red dots show the deflection each depth actually reached — how much of each curve is mobilized. Depths at 1–2.5–5–10–20 pile diameters below grade."))));

  /* ---- Soil reaction ---- */
  const soil = () => {
    if (!ok) return fail;
    const recs = pyRes.records || [], pN = pyRes.pNode || [];
    const n = Math.min(recs.length, pN.length);
    const dBG = [], pv = [];
    for (let i = 0; i < n; i++) { dBG.push(recs[i].depth - (stickFt || 0)); pv.push(pN[i]); }
    // F26 b: max |p| and its depth, layer boundaries, depth to fixity; peak mobilisation
    let ip = 0; pv.forEach((v, i) => { if (Math.abs(v) > Math.abs(pv[ip])) ip = i; });
    const mob = pyRes.mobil || [];
    let im = 0; mob.forEach((m2, i) => { if (m2.r > mob[im].r) im = i; });
    const bnd = (Array.isArray(I.soilLayers) ? I.soilLayers : []).map(l => l.topDepth).filter(d => d > 0 && (n <= 2 || d < Math.max(...dBG))).sort((a, b) => a - b);
    const pLo = Math.min(0, ...pv), pHi = Math.max(0, ...pv), pSp = Math.max(pHi - pLo, 1e-6);
    const pR = [pLo - 0.08 * pSp, pHi + 0.08 * pSp];
    const fixTr = xr => K ? K.fix.map(f => ({ x: xr, y: [f.z, f.z], mode: "lines", line: { color: f.col, width: f.primary ? 1.8 : 1, dash: f.dash }, opacity: f.primary ? 1 : 0.75, name: f.name, hovertemplate: f.lbl.replace(/%/g, "%%") + "<extra></extra>" })) : [];
    const bndTr = bnd.length ? [{ x: bnd.map(() => 0), y: bnd, mode: "markers", marker: { size: 7, color: "rgba(0,0,0,0)" }, showlegend: false, hovertemplate: "layer boundary %{y:.1f} ft below grade<extra></extra>" }] : [];
    const bndSh = bnd.map(d => ({ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: d, y1: d, line: { color: "#7a7355", width: 1, dash: "dot" } }));
    const soilKeys = [
      n > 2 ? ["max |p|", latFmt(pv[ip], 1) + " lb/in @ " + latFmt(dBG[ip], 1) + " ft"] : null,
      mob.length ? ["Peak mobilisation p/p\u1d64", latFmt(mob[im].r * 100, 0) + "% @ " + latFmt(mob[im].d, 1) + " ft"] : null,
      ["Layer boundaries", bnd.length ? bnd.map(d => latFmt(d, 1)).join(", ") + " ft" : "none (one layer)"],
      ...latKeysFix(K)];
    const G0 = latGradeLine();
    return e(React.Fragment, null, e("div", { className: "pd-lg-grid" },
      n > 2 && e(LatPanel, { title: "Soil reaction p vs depth (active case)",
        note: "Solver-applied reaction: the nodal soil reaction p = E_s·y the solver applied (lb/in of pile length); below |y| = 0.001·y₅₀ in clay the p-y curve is linearised. Plotted with the sign of the deflection at that depth (the soil resists in the opposite direction). These are the same values as the ● points of Figure F-3. Depth below grade; negative = stickup (no soil)." },
        e(Plot, {
          data: [{ x: pv, y: dBG, mode: "lines", fill: "tozerox", fillcolor: "rgba(47,111,62,0.12)", line: { color: "#2f6f3e", width: 2.2 }, name: "p", showlegend: false,
            hovertemplate: "depth %{y:.2f} ft below grade<br>p = %{x:.1f} lb/in<extra></extra>" },
            { x: [pv[ip]], y: [dBG[ip]], mode: "markers+text", cliponaxis: false, marker: { color: "#b23b3b", size: 8 }, text: ["max |p| " + latFmt(Math.abs(pv[ip]), 1) + " lb/in @ " + latFmt(dBG[ip], 1) + " ft"], textposition: pv[ip] < 0 ? "top right" : "top left",
              textfont: { size: 10, family: PLOT_FONT, color: "#b23b3b" }, showlegend: false, hovertemplate: "max |p| = " + latFmt(Math.abs(pv[ip]), 1) + " lb/in @ " + latFmt(dBG[ip], 1) + " ft<extra></extra>" },
            ...fixTr(pR), ...bndTr],
          layout: latLayout({ height: H, shapes: G0.shapes.concat(bndSh), annotations: G0.annotations, showlegend: !!(K && K.fix.length), legend: { orientation: "h", x: 0, y: -0.14, yanchor: "top", entrywidth: 1, entrywidthmode: "fraction", tracegroupgap: 0, font: { size: 10, family: PLOT_FONT } },
            xaxis: latAx("p — soil reaction (lb/in)", { range: pR }), yaxis: latAx("depth below grade (ft)", { autorange: "reversed", zeroline: true }) }), height: H })),
      pyRes.mobil && pyRes.mobil.length > 3 && e(LatPanel, { title: "Soil mobilization p/pᵤ vs depth",
        note: "How hard the soil is working at each depth in the converged state (p = the solver-applied reaction beside it, divided by the ultimate resistance pᵤ) — high mobilization near grade is normal; high values at depth flag a soft zone doing structural work." },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "How much of each depth's ultimate soil resistance is being used under the design load (0 = untouched, 1 = fully mobilized/yielded). Values approaching 1 near the surface indicate the soil is at its limit there and load is shedding deeper."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [{ x: pyRes.mobil.map(m2 => m2.r * 100), y: pyRes.mobil.map(m2 => m2.d), mode: "lines", fill: "tozerox", fillcolor: "rgba(201,98,46,0.15)", line: { color: C.accent, width: 2 },
            hoverinfo: "text", text: pyRes.mobil.map(m2 => latFmt(m2.d, 1) + " ft below grade: " + latFmt(m2.r * 100, 0) + "% of ultimate") },
            { x: [mob[im].r * 100], y: [mob[im].d], mode: "markers+text", cliponaxis: false, marker: { color: "#b23b3b", size: 8 }, text: ["peak " + latFmt(mob[im].r * 100, 0) + "% @ " + latFmt(mob[im].d, 1) + " ft"], textposition: mob[im].r > 0.6 ? "bottom left" : "bottom right",
              textfont: { size: 10, family: PLOT_FONT, color: "#b23b3b" }, hoverinfo: "skip" }],
          layout: latLayout({ height: H - 40, ...latGradeLine(), showlegend: false,
            xaxis: latAx("% of ultimate resistance", { range: [0, 100] }),
            // same depth range as the soil-reaction chart beside it (pile head to toe)
            yaxis: latAx("depth below grade (ft)", n > 2 ? { range: [Math.max(...dBG), Math.min(...dBG)], zeroline: false } : { autorange: "reversed", zeroline: false }) }), height: H - 40 }))),
      e(LatKeys, { items: soilKeys, title: "Key values (active case)" }));
  };

  /* ---- Pushover & stiffness ---- */
  const stiff = () => {
    if (!ok) return fail;
    const any = (pyRes.sweep && pyRes.sweep.length > 2) || pyRes.mphi || pmCurve || pyRes.eiProf;
    if (!any) return e("div", { className: "pd-lg-note" }, "No pushover or stiffness diagnostics for this solve.");
    const SH = 340;
    // eiProf nodes are the solver nodes of pyRes.records (eiProf.d is clamped at grade)
    const eiD = (p2, i2) => (pyRes.records && pyRes.records[i2] && stickFt != null) ? pyRes.records[i2].depth - stickFt : p2.d;
    return e(React.Fragment, null, e("div", { className: "pd-lg-grid" },
      pyRes.sweep && pyRes.sweep.length > 2 && e(LatPanel, { title: "Head load–deflection (pushover)" },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "Pile-head deflection as the lateral load is ramped from zero to the design value. A straight line means near-elastic response; curvature (softening) shows soil yielding and/or section cracking. The operating point is your design load."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [{ x: [0, ...pyRes.sweep.map(s => s.y0)], y: [0, ...pyRes.sweep.map(s => s.P)], mode: "lines+markers", line: { color: C.blueprint2, width: 2 }, marker: { size: 5 },
            hoverinfo: "text", text: ["origin", ...pyRes.sweep.map(s => "P=" + latFmt(s.P, 1) + " kip<br>y₀=" + latFmt(s.y0, 3) + " in<br>Mmax=" + latFmt(s.M, 1) + " kip·ft")] },
            // F26 b: the design point of the active case (Module 02 head deflection, lateral load)
            { x: [pyRes.headDefl_in], y: [pyHeadV(I, pyRes)], mode: "markers+text", cliponaxis: false, marker: { color: "#b23b3b", size: 10, symbol: "diamond" }, text: ["design point  "], textposition: "middle left",
              textfont: { size: 10, family: PLOT_FONT, color: "#b23b3b" }, hovertemplate: "design point (active case)<br>P = " + latFmt(pyHeadV(I, pyRes), 1) + " kip<br>y₀ = " + latFmt(pyRes.headDefl_in, 3) + " in<extra></extra>" }],
          layout: latLayout({ height: SH, showlegend: false,
            xaxis: latAx("head deflection (in)"),
            yaxis: latAx("P (kip)") }),
          height: SH }),
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" }, "Incremental load-step states from the same solve — secant head stiffness and softening onset visible directly."),
        pyRes.sweepTruncated && /*#__PURE__*/React.createElement("p", { className: "text-[10px] mt-1 p-1.5 rounded-sm leading-snug", style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f" } },
          "⚠ The pushover was truncated where the deflection curve began to fold back. Under the combined lateral + axial (STL = ", fmt(I.STL, 0), " kip) ramp, the beam-column approaches its instability load before reaching the full design load — past that point the static solver returns non-physical post-critical solutions (decreasing deflection), so only the stable rising branch is plotted. This is a sign the section is near its buckling capacity under these loads; check Module 10 (Buckling) and consider a stiffer section, shorter unsupported length, or reduced axial.")),
      pyRes.mphi && e(LatPanel, { title: "Moment–curvature (cased section)" },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "The section's bending stiffness: moment M vs curvature κ for the cased section at the design axial load. The initial slope is the uncracked EI₀; the knee is the cracking moment Mcr; beyond it the section softens. The p-y solver uses the secant EI along this curve when variable-EI is on."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [
            { x: pyRes.mphi.phis, y: pyRes.mphi.Ms, mode: "lines", line: { color: C.blueprint, width: 2 }, name: "M-φ",
              hoverinfo: "text", text: pyRes.mphi.phis.map((p2, i2) => "φ=" + p2.toExponential(2) + "<br>M=" + fmt(pyRes.mphi.Ms[i2], 1) + " kip·ft") },
            ...(pyRes.Mcr_kft != null ? [{ x: [pyRes.mphi.phis[0], pyRes.mphi.phis[pyRes.mphi.phis.length - 1]], y: [pyRes.Mcr_kft, pyRes.Mcr_kft], mode: "lines", line: { color: "#8a5a1f", width: 1, dash: "dot" }, name: "Mcr", hoverinfo: "skip" }] : []),
            ...(r && r.flex && I.pileType !== "hpile" ? [{ x: [pyRes.mphi.phis[0], pyRes.mphi.phis[pyRes.mphi.phis.length - 1]], y: [r.flex.phiMn, r.flex.phiMn], mode: "lines", line: { color: "#b23b3b", width: 1.3, dash: "dash" }, name: "φMn cased " + latFmt(r.flex.phiMn, 1), hovertemplate: "φM_n cased (Module 04) = " + latFmt(r.flex.phiMn, 1) + " kip·ft<extra></extra>" }] : []),
            (() => {
              // Operating point: place ● ON the curve at the curvature where M
              // reaches the design demand Mmax. If the demand exceeds every M on
              // the plotted curve, the section only reaches that moment beyond the
              // shown curvature range — clamp the marker to the curve's endpoint
              // (so it sits on the line, not floating) and flag it below.
              const Ms = pyRes.mphi.Ms, phis = pyRes.mphi.phis, dem = pyRes.Mmax_kft;
              const last = Ms.length - 1;
              if (dem >= Ms[last]) {
                return { x: [phis[last]], y: [Ms[last]], mode: "markers", marker: { color: "#b23b3b", size: 8, symbol: "circle-open", line: { width: 2, color: "#b23b3b" } }, name: "Mmax op.",
                  hoverinfo: "text", text: ["demand Mmax = " + fmt(dem, 1) + " kip·ft exceeds plotted curve (max " + fmt(Ms[last], 1) + ")"] };
              }
              let i2 = 0; while (i2 < last && Ms[i2] < dem) i2++;
              // linear-interpolate the curvature at exactly M = dem
              const y0 = Ms[i2 - 1] != null ? Ms[i2 - 1] : 0, y1 = Ms[i2];
              const x0 = phis[i2 - 1] != null ? phis[i2 - 1] : 0, x1 = phis[i2];
              const px = (y1 > y0) ? x0 + (dem - y0) * (x1 - x0) / (y1 - y0) : x1;
              return { x: [px], y: [dem], mode: "markers", marker: { color: "#b23b3b", size: 8 }, name: "Mmax op.",
                hoverinfo: "text", text: ["operating Mmax = " + fmt(dem, 1) + " kip·ft"] };
            })()
          ],
          layout: latLayout({ height: SH, showlegend: true, legend: { orientation: "h", x: 0, y: -0.2, yanchor: "top", entrywidth: 140, font: { size: 10, family: PLOT_FONT } },
            xaxis: latAx("φ (1/in)", { exponentformat: "e" }),
            yaxis: latAx("M (kip·ft)") }), height: SH }),
        (pyRes.mphi.Ms.length > 0 && pyRes.Mmax_kft >= pyRes.mphi.Ms[pyRes.mphi.Ms.length - 1]) && /*#__PURE__*/React.createElement("p", { className: "text-[10px] mt-1 p-1.5 rounded-sm leading-snug", style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f" } },
          "⚠ The design moment demand (Mmax = ", fmt(pyRes.Mmax_kft, 1), " kip·ft) is at or beyond the top of the plotted M-φ curve (max ", fmt(pyRes.mphi.Ms[pyRes.mphi.Ms.length - 1], 1), " kip·ft over the shown curvature range). The ● is clamped to the curve endpoint. This does not by itself mean the section is overstressed — the plotted range is capped at φ = ", (pyRes.mphi.phis[pyRes.mphi.phis.length - 1]).toExponential(1), " 1/in — but it means the section is operating at high curvature; confirm the flexural check in the combined-loading module (05) and the P-M interaction below, which carry the actual capacity comparison."),
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" }, "Two knees: a subtle one at M", /*#__PURE__*/React.createElement("sub", null, "cr"), " (grout cracking — small effect because the elastic casing dominates bending) and the pronounced flattening at high curvature where the casing itself yields, approaching the section capacity M", /*#__PURE__*/React.createElement("sub", null, "n"), ". The solver operates on the secant of this curve.")),
      pyRes.mphi && pyRes.mphi.phisU && pyRes.mphi.phisU.length > 1 && e(LatPanel, { title: "Moment–curvature (uncased section)" },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "The same section below the casing tip — grout core + central bar only, no casing. This is much weaker and softer (note the smaller M and lower EI₀), and it governs the pile's stiffness over the bond zone. The p-y solver switches to this curve below the casing tip. With the bar and grout carrying the full axial load, it cracks at a low moment."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [
            { x: pyRes.mphi.phisU, y: pyRes.mphi.MsU, mode: "lines", line: { color: "#5a6b7a", width: 2 }, name: "M-φ (uncased)",
              hoverinfo: "text", text: pyRes.mphi.phisU.map((p2, i2) => "φ=" + p2.toExponential(2) + "<br>M=" + fmt(pyRes.mphi.MsU[i2], 1) + " kip·ft") },
            ...(pyRes.Mcr_kft_u != null ? [{ x: [pyRes.mphi.phisU[0], pyRes.mphi.phisU[pyRes.mphi.phisU.length - 1]], y: [pyRes.Mcr_kft_u, pyRes.Mcr_kft_u], mode: "lines", line: { color: "#8a5a1f", width: 1, dash: "dot" }, name: "Mcr", hoverinfo: "skip" }] : []),
            ...(r && r.geoChecks && I.pileType !== "hpile" ? [{ x: [pyRes.mphi.phisU[0], pyRes.mphi.phisU[pyRes.mphi.phisU.length - 1]], y: [r.geoChecks.phiMn_uncased, r.geoChecks.phiMn_uncased], mode: "lines", line: { color: "#b23b3b", width: 1.3, dash: "dash" }, name: "φMn uncased " + latFmt(r.geoChecks.phiMn_uncased, 2), hovertemplate: "φM_n uncased (Module G) = " + latFmt(r.geoChecks.phiMn_uncased, 2) + " kip·ft<extra></extra>" }] : []),
            ...(pyRes.Mtip_kft != null ? [(() => {
              // mark the moment carried at the casing tip — the demand the uncased
              // section actually sees where it takes over from the casing.
              const Ms = pyRes.mphi.MsU, phis = pyRes.mphi.phisU, dem = Math.abs(pyRes.Mtip_kft);
              const last = Ms.length - 1;
              if (dem <= 0) return { x: [], y: [], mode: "markers", name: "Mtip" };
              if (dem >= Ms[last]) return { x: [phis[last]], y: [Ms[last]], mode: "markers", marker: { color: "#b23b3b", size: 8, symbol: "circle-open", line: { width: 2, color: "#b23b3b" } }, name: "M @ casing tip",
                hoverinfo: "text", text: ["moment at casing tip = " + fmt(dem, 1) + " kip·ft ≥ uncased curve max (" + fmt(Ms[last], 1) + ")"] };
              let i2 = 0; while (i2 < last && Ms[i2] < dem) i2++;
              const y0 = Ms[i2 - 1] != null ? Ms[i2 - 1] : 0, y1 = Ms[i2];
              const x0 = phis[i2 - 1] != null ? phis[i2 - 1] : 0, x1 = phis[i2];
              const px = (y1 > y0) ? x0 + (dem - y0) * (x1 - x0) / (y1 - y0) : x1;
              return { x: [px], y: [dem], mode: "markers", marker: { color: "#b23b3b", size: 8 }, name: "M @ casing tip",
                hoverinfo: "text", text: ["moment at casing tip = " + fmt(dem, 1) + " kip·ft"] };
            })()] : [])
          ],
          layout: latLayout({ height: SH, showlegend: true, legend: { orientation: "h", x: 0, y: -0.2, yanchor: "top", entrywidth: 140, font: { size: 10, family: PLOT_FONT } },
            xaxis: latAx("φ (1/in)", { exponentformat: "e" }),
            yaxis: latAx("M (kip·ft)") }), height: SH }),
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" }, "EI₀ uncased ≈ ", fmt(pyRes.mphi.EI0u / 1e6, 2), "×10⁶ kip·in² vs cased ", fmt(pyRes.mphi.EI0 / 1e6, 2), "×10⁶ — the step you see in the EI-along-pile profile at the casing tip. The ● marks the moment carried where the casing ends (", fmt(Math.abs(pyRes.Mtip_kft || 0), 1), " kip·ft); if it sits past the knee, the uncased reach just below the tip is cracked, which is why its EI drops there.")),
      pmCurve && e(LatPanel, { title: "P–M interaction (nominal, fiber) · ● load cases" },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "The section's nominal axial–moment capacity envelope (fiber analysis). Any load-case point ● inside the curve is within nominal capacity; a point on or outside it is at/over capacity. This is the nominal (unfactored) interaction — the factored combined-loading check is in Module 05."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [
            { x: pmCurve.pts.map(p2 => p2.Mn), y: pmCurve.pts.map(p2 => p2.P), mode: "lines", line: { color: C.blueprint, width: 2 }, name: "Mn(P)",
              hoverinfo: "text", text: pmCurve.pts.map(p2 => "P=" + fmt(p2.P, 0) + " kip<br>Mn=" + fmt(p2.Mn, 0) + " kip·ft") },
            { x: [pyRes.Mmax_kft], y: [I.STL], mode: "markers", marker: { color: C.accent, size: 10, symbol: "diamond" }, name: "active",
              hoverinfo: "text", text: ["active: M=" + fmt(pyRes.Mmax_kft, 1) + ", P=" + fmt(I.STL, 0)] },
            ...(caseRes && caseRes.rows ? [{ x: caseRes.rows.filter(r2 => r2.Mmax != null && r2.type !== "service").map(r2 => r2.Mmax),
              y: caseRes.rows.filter(r2 => r2.Mmax != null && r2.type !== "service").map(r2 => ((Array.isArray(I.loadCases) ? I.loadCases : []).find(c2 => c2.name === r2.name) || {}).STL || 0),
              mode: "markers", marker: { color: "#b23b3b", size: 7 }, name: "cases",
              hoverinfo: "text", text: caseRes.rows.filter(r2 => r2.Mmax != null && r2.type !== "service").map(r2 => r2.name) }] : [])
          ],
          layout: latLayout({ height: SH, showlegend: true, legend: { orientation: "h", x: 0, y: -0.2, yanchor: "top", entrywidth: 140, font: { size: 10, family: PLOT_FONT } },
            xaxis: latAx("M (kip·ft)", { rangemode: "tozero" }),
            yaxis: latAx("P (kip)", { rangemode: "tozero" }) }), height: SH }),
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" },
          "Nominal fiber-section envelope (φ factors NOT applied) — a visualization aid; the code combined check in Module 05 governs. Compression side only.")),
      pyRes.eiProf && e(LatPanel, { title: "Section EI along pile (post-cracking state)" },
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note", style: { marginTop: 0 } }, "Bending stiffness EI at each depth after the solve, when variable-EI is on. Drops show where the moment exceeded cracking and the section softened; the step at the casing tip is the cased→uncased transition. Flat = section stayed uncracked (elastic EI throughout)."),
        /*#__PURE__*/React.createElement(Plot, {
          data: [{ x: pyRes.eiProf.map(p2 => p2.EI / 1e6), y: pyRes.eiProf.map((p2, i2) => eiD(p2, i2)), mode: "lines", line: { color: C.blueprint, width: 2 },
            hoverinfo: "text", text: pyRes.eiProf.map((p2, i2) => fmt(eiD(p2, i2), 1) + " ft below grade: EI = " + fmt(p2.EI / 1e6, 2) + "×10⁶ kip·in²") }],
          layout: latLayout({ height: SH, ...(() => { const g = latGradeLine(); if (K && K.tip != null) { g.shapes = g.shapes.concat([{ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: K.tip, y1: K.tip, line: { color: "#14304a", width: 1, dash: "longdash" } }]); g.annotations = g.annotations.concat([{ xref: "paper", x: 0.99, xanchor: "right", yref: "y", y: K.tip, yanchor: "bottom", showarrow: false, text: "casing tip " + latFmt(K.tip, 1) + " ft", font: { size: 10, color: "#14304a", family: PLOT_FONT } }]); } return g; })(), showlegend: false,
            xaxis: latAx("EI (×10⁶ kip·in²)", { rangemode: "tozero" }),
            yaxis: latAx("depth below grade (ft)", { autorange: "reversed", zeroline: false }) }), height: SH }),
        /*#__PURE__*/React.createElement("p", { className: "pd-lg-note" },
          "Converged secant EI from the moment-curvature model — dips mark cracked reaches; the step is the casing tip. EI ratchets downward only (cracking irreversible under the monotonic ramp)."))),
      e(LatKeys, { title: "Key values (active case)", items: [
        ["Design point (active case)", "P = " + latFmt(pyHeadV(I, pyRes), 1) + " kip, y\u2080 = " + latFmt(pyRes.headDefl_in, 3) + " in"],
        ["|M|max (Module 02)", latFmt(pyRes.Mmax_kft, 1) + " kip·ft @ " + latFmt(pyRes.zMmax, 1) + " ft"],
        pyRes.Mcr_kft != null ? ["M_cr cased (M-φ knee)", latFmt(pyRes.Mcr_kft, 1) + " kip·ft"] : null,
        pyRes.Mcr_kft_u != null ? ["M_cr uncased (M-φ knee)", latFmt(pyRes.Mcr_kft_u, 1) + " kip·ft"] : null,
        ...(K ? K.cap.map(c => [c.lbl, latFmt(c.v, c.dp || 1) + " kip·ft"]) : []),
        K && K.tip != null ? ["Casing tip", latFmt(K.tip, 1) + " ft; M at tip " + latFmt(K.Mtip, 1) + " kip·ft"] : null,
        ["First yield M_y", "not computed by the tool"]] }));
  };

  /* ---- LPILE comparison ---- */
  const lpile = () => {
    if (!lp) return null;
    return e(React.Fragment, null,
      e(LatPanel, { title: "LPILE response profiles (imported: " + (lp.fileName || "LPILE output") + ")",
        note: "Deflection, moment and shear from the imported LPILE output. Depth below grade = LPILE depth (from its pile head) less this project\u2019s stickup of " + fmt(I.solverFree || 0, 1) + " ft; this holds when the LPILE model has the same stickup (see the LPILE reconciliation in Module 02)." },
        e(LpileProfilePlot, { records: lp.records, height: H, zOffset: I.solverFree || 0 })),
      src === "input" && (() => {
        const lpM = lp.summary.Mmax,
          biM = solved.Mmax_kft;
        const lpV = lp.inputs ? lp.inputs.shear_kip : null;
        const loadMatch = lpV != null ? Math.abs(lpV - I.Plat) <= 0.1 : null;
        const ratio = lpM > 0 ? biM / lpM : null;
        const under = biM < lpM;
        return e("div", { style: { marginTop: "12px" } }, /*#__PURE__*/React.createElement("div", {
          className: "pd-lg-panel"
        }, /*#__PURE__*/React.createElement("div", {
          className: "pd-lg-h"
        }, "Built-in solver vs LPILE ", /*#__PURE__*/React.createElement("span", {
          className: "text-slate-400 font-normal"
        }, "(dashed green = LPILE)")), /*#__PURE__*/React.createElement(LateralDiagram, {
          solved: solved,
          I: I,
          height: H,
          lpileOverlay: lp.records
        }), /*#__PURE__*/React.createElement("div", {
          className: "text-[10px] leading-snug mt-1 font-mono-tech",
          style: {
            color: "#334155"
          }
        }, "Built-in M", /*#__PURE__*/React.createElement("sub", null, "max"), " ", fmt(biM, 1), " · LPILE M", /*#__PURE__*/React.createElement("sub", null, "max"), " ", fmt(lpM, 1), " kip·ft · ratio ", ratio != null ? fmt(ratio, 2) : "—"), loadMatch === false ? /*#__PURE__*/React.createElement("div", {
          className: "text-[10px] mt-1 leading-snug",
          style: {
            color: "#b23b3b"
          }
        }, "⚠ Loads differ (LPILE lateral ", fmt(lpV, 1), " kip vs app ", fmt(I.Plat, 1), " kip) — not a like-for-like comparison until you sync the load in Module 02.") : /*#__PURE__*/React.createElement("div", {
          className: "text-[10px] mt-1 leading-snug",
          style: {
            color: under ? "#b23b3b" : "#2f6f3e"
          }
        }, under ? `The linear built-in estimate sits ${fmt((1 - ratio) * 100, 0)}% below LPILE — expected once the soil yields. LPILE governs; use its moment.` : `Built-in is at/above LPILE (${fmt(ratio, 2)}×); still verify against LPILE before sealing.`)));
      })());
  };

  const body = cur === "dmv" ? dmv() : cur === "mcases" ? mcases() : cur === "py" ? pyTab() : cur === "soil" ? soil() : cur === "stiff" ? stiff() : lpile();
  const basis = isPy ? "nonlinear p-y (built-in)" : src === "input" ? "Input Mmax (from LPILE)" : "linear estimate";
  return e("div", { id: "pd-latgfx", ref: ref, "data-otab-fixed": "latgfx", "data-pd-gfx": "latgfx", style: { order: 21 }, className: "module-card pd-gfx-card bg-white border border-slate-200 rounded-md overflow-hidden fade-in" },
    e("div", { className: "pd-gfx-head" },
      e("span", { className: "module-badge font-mono-tech text-[11px] text-white px-1.5 py-0.5 rounded-sm", style: { background: "var(--blueprint)" } }, "F"),
      e("div", { className: "flex-1 min-w-0" },
        e("div", { className: "pd-gfx-title" }, "Lateral analysis graphs"),
        e("div", { className: "pd-gfx-sub" }, "Module 02 · basis: " + basis + " · active load case" +
          // F29: with the group p-multipliers applied per row, the graphs are the governing row's solution
          (isPy && pyRes && pyRes.pmAuto ? " · governing " + pmGovTxt(pyRes.pmAuto) + " of " + pyRes.pmAuto.nRows + " (f\u2098 = " + fmt(pyRes.pmAuto.govFm, 2) + (Math.abs(pyRes.pmAuto.mod - 1) > 1e-9 ? ", p-multiplier " + fmt(pyRes.pmAuto.govPm, 3) : "") + ")" : "")))),
    e("div", { className: "pd-gfx-body" },
      e("div", { className: "pd-lg-sub", role: "tablist", "aria-label": "Lateral graphs" }, ids.map((id, i) =>
        e("button", { key: id, id: "lgtab-" + id, type: "button", role: "tab", "aria-selected": cur === id ? "true" : "false", "aria-controls": "lgpanel",
          tabIndex: cur === id ? 0 : -1, onClick: () => choose(id), onKeyDown: ev => onKey(ev, i) }, (LATG_TABS.find(t => t[0] === id) || [id, id])[1]))),
      e("div", { id: "lgpanel", role: "tabpanel", "aria-labelledby": "lgtab-" + cur, "data-lg": cur }, body)));
}

