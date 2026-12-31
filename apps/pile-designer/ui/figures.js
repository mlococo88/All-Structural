/* apps/pile-designer/ui/figures.js — interaction, cap plan and response-against-depth figures. */
/* PDPM (2026-12-24, display only): axial-moment interaction figure of the steel section (micropile casing alone, or the H-pile), on screen and in the
   report. The envelope is D/C = 1.0 of the equations the check uses, AASHTO LRFD 10th Ed. Art. 6.9.2.2.1: compact -> Eqs. -1 and -2, which meet at
   P_u/P_r = 0.2, M_u/M_r = 0.9; not compact -> Eq. -3, a straight line. Uplift is drawn below the axis with the same equations (Art. 6.8.2.3).
   Before: the envelope was drawn through (0.18, 0.2) for every section, so a passing pile could be drawn outside it. No check reads this figure. */
function pdPmPoint(I, r, pcr) {
  if (r.tfx) return { x: r.tfx.MuMr, y: -r.tfx.TuPr, ratio: r.tfx.ratio, compact: !!r.tfx.compact, biax: !!r.tfx.biax };
  if (I.pileType !== "hpile") return r.comb ? { x: r.comb.MuMr, y: r.comb.PuPr, ratio: r.comb.interaction, compact: !!r.comb.isCompact } : null;
  const hs = r.hpileStruct; if (!hs) return null;
  const ramp = hs.hasStickup && hs.buckMethod === "pcrit"; if (ramp && !(pcr && pcr.ok)) return null;
  const Pr = ramp ? hs.phi_c_comb * ((r.buckling && r.buckling.weakGov) ? hs.Pn_axial : hpColPn(hs.hp, hs.Es, hs.Fy, pcr.Pcr).Pn) : hs.Pr;
  if (!(Pr > 0)) return null;
  const x = hs.biax ? (hs.biax.mx || 0) + (hs.biax.my || 0) : hs.Mr > 0 ? hs.Mu / hs.Mr : 0, y = hs.STL / Pr, compact = !!(hs.mnd && hs.mnd.compact);
  return { x, y, ratio: hpInteract(y, x, compact).ratio, compact, biax: !!hs.biax };
}
const pdPmEnv = c => c ? [[0, 1], [0.9, 0.2], [1, 0]] : [[0, 1], [1, 0]];
function PdPmFig({ I, r, pcr, caseRes, print }) {
  const e = React.createElement, pt = pdPmPoint(I, r, pcr);
  if (!pt) return null;
  const nc = !!r.lateralNoConv, act = Array.isArray(I.loadCases) && I.loadCases[I.activeCase || 0], actNm = (act && act.name) || (caseRes && caseRes.rows && caseRes.rows[I.activeCase || 0] || {}).name || "Active case";
  const oth = (caseRes && caseRes.rows || []).filter(c => c.pmPt && !c.noConv && c.name !== actNm && !(actNm === "Active case" && Math.abs(c.pmPt.x - pt.x) < 1e-6 && Math.abs(c.pmPt.y - pt.y) < 1e-6)).map(c => ({ name: c.name, x: c.pmPt.x, y: c.pmPt.y, ratio: c.combR, ok: c.combR <= 1 }));
  const all = [...(nc ? [] : [pt]), ...oth], xLim = Math.min(3, gfxNiceUp(Math.max(1.15, ...all.map(q => q.x * 1.08)))), yLim = Math.min(3, Math.max(1.1, ...all.map(q => q.y * 1.12)));
  const tens = all.some(q => q.y < 0), yLo = tens ? -Math.min(3, Math.max(1.1, ...all.map(q => -q.y * 1.12))) : 0;
  const W = 560, xL = 50, xR = 14, yT = 14, yB = 40, H = tens ? 440 : 340, w = W - xL - xR, h = H - yT - yB;
  const X = v => xL + Math.min(v, xLim) / xLim * w, Y = v => yT + (yLim - Math.max(Math.min(v, yLim), yLo)) / (yLim - yLo) * h;
  const els = [], T = (key, x, y, s, o) => els.push(e(GfxText, Object.assign({ key, x, y, s, size: 11, halo: true }, o || {})));
  const boxes = [], envT = (k, x, y, s) => { T(k, x, y, s, { fill: GFX_INK2 }); boxes.push([x - 2, y - 11, x + s.length * 5.6, y + 3]); };
  const env = pdPmEnv(pt.compact), poly = sg => env.map(q => X(q[0]) + "," + Y(sg * q[1])).join(" ");
  const step = gfxNiceStep(xLim, 6), sy = gfxNiceStep(yLim - yLo, 6);
  for (let v = 0; v <= xLim + 1e-9; v += step) { els.push(e("line", { key: "gx" + v, x1: X(v), x2: X(v), y1: yT, y2: yT + h, stroke: "#E8ECF1", strokeWidth: 1 })); T("tx" + v, X(v), yT + h + 14, fmt(v, Math.abs(step * 10 - Math.round(step * 10)) > 1e-6 ? 2 : 1), { anchor: "middle", fill: GFX_MUTED, size: 10.5 }); }
  for (let v = Math.ceil(yLo / sy - 1e-9) * sy; v <= yLim + 1e-9; v += sy) { els.push(e("line", { key: "gy" + v, x1: xL, x2: xL + w, y1: Y(v), y2: Y(v), stroke: "#E8ECF1", strokeWidth: 1 })); T("ty" + v, xL - 6, Y(v) + 4, fmt(Math.abs(v), sy < 0.2 ? 2 : 1), { anchor: "end", fill: GFX_MUTED, size: 10.5 }); }
  [1, ...(tens ? [-1] : [])].forEach(sg => {
    els.push(e("polygon", { key: "ef" + sg, points: X(0) + "," + Y(0) + " " + poly(sg), fill: "rgba(28,79,115,0.10)" }));
    els.push(e("polyline", { key: "el" + sg, points: poly(sg), fill: "none", stroke: GFX_INK2, strokeWidth: 2, strokeLinejoin: "round" })); });
  if (pt.compact) { els.push(e("circle", { key: "kn", cx: X(0.9), cy: Y(0.2), r: 3, fill: GFX_INK2 }));
    envT("e2", X(0.5) + 8, Y(1 - 8 / 9 * 0.5) - 6, "D/C = 1.0, Eq. 6.9.2.2.1-2"); envT("e1", X(0.95) + 8, Y(0.1) + 3, "Eq. 6.9.2.2.1-1"); }
  else envT("e3", X(0.5) + 8, Y(0.5) - 6, "D/C = 1.0, Eq. 6.9.2.2.1-3");
  if (tens) { els.push(e("line", { key: "z0", x1: xL, x2: xL + w, y1: Y(0), y2: Y(0), stroke: "#9AA7B4", strokeWidth: 1 })); T("cp", xL + w - 4, yT + 12, "compression", { anchor: "end", fill: GFX_MUTED }); T("tn", xL + w - 4, yT + h - 6, "tension (Art. 6.8.2.3)", { anchor: "end", fill: GFX_MUTED }); }
  els.push(e("path", { key: "ax", d: "M" + xL + "," + yT + " V" + (yT + h) + " H" + (xL + w), fill: "none", stroke: "#9AA7B4", strokeWidth: 1 }));
  // labels: the active case first, then the others where there is room (all are named in the hover title)
  const room = (x, y, s) => { const b = [x - 2, y - 11, x + s.length * 6.1 + 2, y + 3]; if (b[2] > W - 2 || b[0] < xL + 2 || b[1] < yT || boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return false; boxes.push(b); return true; };
  const lab = (k, q, s, o) => { for (const [dx, dy] of [[11, 4], [11, 17], [11, -9], [-11 - s.length * 6.1, 4], [-s.length * 3, -11], [-s.length * 3, 20], [18, -22], [11, 32], [11, 46], [18, -38]]) if (room(X(q.x) + dx, Y(q.y) + dy, s)) { T(k, X(q.x) + dx, Y(q.y) + dy, s, o); return; } };
  const tip = (q, n) => n + ": M_u/M_r " + fmt(q.x, 3) + ", " + (q.y < 0 ? "T_u" : "P_u") + "/P_r " + fmt(Math.abs(q.y), 3) + ", D/C " + fmt(q.ratio, 3);
  all.forEach(q => { boxes.push([X(q.x) - 7, Y(q.y) - 7, X(q.x) + 7, Y(q.y) + 7]); });
  oth.forEach((q, i) => { els.push(e("g", { key: "o" + i }, e("title", null, gfxPlain(tip(q, q.name))), q.ok ? e("circle", { cx: X(q.x), cy: Y(q.y), r: 4.5, fill: "#fff", stroke: GFX_INK2, strokeWidth: 2 })
    : e("path", { d: `M${X(q.x) - 4.5},${Y(q.y) - 4.5} l9,9 m0,-9 l-9,9`, stroke: GFX_RED, strokeWidth: 2.4, fill: "none" }))); });
  if (!nc) { els.push(e("path", { key: "gd", d: `M${xL},${Y(pt.y)} H${X(pt.x)} V${Y(0)}`, fill: "none", stroke: GFX_ACC, strokeWidth: 1, strokeDasharray: "3 3" }));
    els.push(e("g", { key: "a" }, e("title", null, gfxPlain(tip(pt, actNm))), e("circle", { cx: X(pt.x), cy: Y(pt.y), r: 6.5, fill: GFX_ACC, stroke: "#fff", strokeWidth: 2 })));
    lab("al", pt, "D/C " + fmt(pt.ratio, 2) + (pt.ratio > 1 ? " NG" : ""), { weight: 700 }); }
  oth.forEach((q, i) => lab("ol" + i, q, q.name + " " + fmt(q.ratio, 2) + (q.ok ? "" : " NG"), { fill: GFX_MUTED }));
  T("xl", xL + w / 2, H - 6, pt.biax ? "moment ratio M_{ux}/M_{rx} + M_{uy}/M_{ry}" : "moment ratio M_u/M_r", { anchor: "middle" });
  T("yl", 13, yT + h / 2, tens ? "axial ratio P_u/P_r or T_u/P_r" : "axial ratio P_u/P_r", { anchor: "middle", rot: -90 });
  const key = (sw, s) => e("span", { style: { display: "inline-flex", alignItems: "center", gap: "5px" } }, e("svg", { width: 14, height: 12, "aria-hidden": true }, sw), s);
  return e("div", { className: "pd-gfx-fig", "data-pdpm": 1 },
    e("div", { style: { display: "flex", flexWrap: "wrap", gap: "3px 14px", fontSize: print ? "8px" : "11px", color: "#334155", marginBottom: "3px" } },
      nc ? e("span", null, "No demand point: the lateral p-y solve did not converge.") : key(e("circle", { cx: 7, cy: 6, r: 4.5, fill: GFX_ACC }), actNm === "Active case" ? actNm : actNm + " (active)"),
      oth.some(q => q.ok) ? key(e("circle", { cx: 7, cy: 6, r: 4, fill: "#fff", stroke: GFX_INK2, strokeWidth: 2 }), "other cases, OK") : null,
      oth.some(q => !q.ok) ? key(e("path", { d: "M3,2 l8,8 m0,-8 l-8,8", stroke: GFX_RED, strokeWidth: 2.2 }), "other cases, NG") : null),
    e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": "Axial and moment interaction: demand ratios and the AASHTO 6.9.2.2.1 envelope", style: { display: "block", width: "100%", height: "auto", maxWidth: print ? "4.6in" : "620px" } }, els));
}
const pdPmCaption = pt => (pt.compact ? "Envelope: D/C = 1.0 of AASHTO LRFD 10th Ed. Eqs. 6.9.2.2.1-1 and -2 (compact section), which meet at P_u/P_r = 0.2, M_u/M_r = 0.9." : "Envelope: D/C = 1.0 of AASHTO LRFD 10th Ed. Eq. 6.9.2.2.1-3 (section not compact for flexure), a straight line.")
  + (pt.y < 0 ? " Uplift is drawn below the axis with the factored tensile resistance (Art. 6.8.2.3)." : "") + " A point inside the shaded area is OK.";
function PdPmRpt({ I, r, pcr, caseRes }) { const pt = pdPmPoint(I, r, pcr); return pt ? React.createElement(GfxRptFig, { caption: "Figure 5-1: axial and moment interaction. " + gfxPlain(pdPmCaption(pt)) }, React.createElement(PdPmFig, { I, r, pcr, caseRes, print: true })) : null; }
// Modules 05 on screen: figure, reading note
function PdPmBlock({ I, r, pcr, caseRes }) {
  const e = React.createElement, pt = pdPmPoint(I, r, pcr); if (!pt) return null;
  return e("div", { className: "bg-slate-50 rounded-sm p-3 border border-slate-200 mt-3", "data-part": "gfx" },
    e("div", { className: "text-[11px] text-[var(--blueprint2)] font-medium mb-1" }, "Interaction diagram"),
    e(PdPmFig, { I, r, pcr, caseRes }),
    e("div", { className: "text-[10px] text-slate-600 leading-snug mt-1" }, gfxSub(pdPmCaption(pt)), " ", caseRes && caseRes.rows ? "Each case uses its own resistances and moment (Run all cases)." : "Use \u201cRun all cases \u2192 envelope\u201d (load cases table) to add the other cases, each with its own moment."));
}
function CfstInteractionDiagram({
  r
}) {
  // Plots the CFST material-based curve, the stability-based (A'-A''-D-B) curve,
  // and the factored demand point, in real units (kip-ft vs kip).
  const cf = r.cfst;
  // sample the material-based curve over y from -r..+r
  const ys = [];
  const N = 80,
    ro = cf._r_o * 0.999;
  for (let i = 0; i <= N; i++) ys.push(-ro + 2 * ro * i / N);
  const matM = [],
    matP = [];
  ys.forEach(y => {
    matM.push(cf._MnMB(y));
    matP.push(cf._PnMB(y));
  });
  // stability curve points A'(Pn,0) A''(Pn,MA'') D(PD,MD) B(0,Mo)
  const stabP = [cf.Ap.P, cf.A2.P, cf.Dp.P, cf.Bp.P];
  const stabM = [cf.Ap.M, cf.A2.M, cf.Dp.M, cf.Bp.M];
  // factored (phi) stability curve
  const stabMr = stabM.map(m => cf.phi_c_cfst * m);
  const stabPr = stabP.map(p => cf.phi_c_cfst * p);
  const data = [{
    x: matM,
    y: matP,
    mode: "lines",
    line: {
      color: "#9bb0c0",
      width: 1.5,
      dash: "dot"
    },
    hoverinfo: "text",
    text: matM.map((m, i) => `material curve<br>M=${fmt(m, 0)} k·ft<br>P=${fmt(matP[i], 0)} k`),
    name: "material"
  }, {
    x: stabM,
    y: stabP,
    mode: "lines+markers",
    line: {
      color: C.blueprint2,
      width: 2
    },
    marker: {
      size: 6,
      color: C.blueprint2
    },
    hoverinfo: "text",
    text: ["A' (Pn,0)", "A''", "D", "B (Mo)"].map((l, i) => `${l}<br>M=${fmt(stabM[i], 0)}<br>P=${fmt(stabP[i], 0)}`),
    name: "stability (nominal)"
  }, {
    x: stabMr,
    y: stabPr,
    mode: "lines",
    line: {
      color: C.blueprint,
      width: 2.5
    },
    fill: "tozerox",
    fillcolor: "rgba(28,79,115,0.08)",
    hoverinfo: "skip",
    name: "φ·stability"
  }, {
    x: [cf.Mmax],
    y: [cf.Pu_cfst],
    mode: "markers",
    marker: {
      color: C.accent,
      size: 12,
      symbol: "x",
      line: {
        width: 2
      }
    },
    hoverinfo: "text",
    text: [`demand<br>Mu=${fmt(cf.Mmax, 1)} k·ft<br>Pu=${fmt(cf.Pu_cfst, 0)} k`],
    name: "demand"
  }];
  const layout = baseLayout({
    height: 320,
    showlegend: true,
    legend: {
      font: {
        size: 9,
        family: PLOT_FONT
      },
      orientation: "h",
      y: -0.22,
      x: 0
    },
    margin: {
      l: 54,
      r: 16,
      t: 16,
      b: 54
    },
    xaxis: {
      title: {
        text: "M (kip·ft)",
        font: {
          size: 10
        }
      },
      range: [0, Math.max(...matM) * 1.1],
      gridcolor: C.grid,
      zeroline: true
    },
    yaxis: {
      title: {
        text: "P (kip)",
        font: {
          size: 10
        }
      },
      range: [Math.min(0, ...matP) * 1.1, Math.max(...matP) * 1.1],
      gridcolor: C.grid,
      zeroline: true
    }
  });
  return /*#__PURE__*/React.createElement(Plot, {
    data: data,
    layout: layout,
    height: 320
  });
}
const PDPD_NOTE = "Shear depth: h and d_e are the concrete above the pile head (t_cap \u2212 h_e), the thickness the pile pushes on (AASHTO LRFD 10th Ed. 5.7.2.8, 5.12.8.6.3). The bottom mat is assumed to rest on the pile head; where it sits higher, enter a smaller cap thickness.";   // PDPD
function CapPlan({
  r
}) {
  // Plan view: square cap, circular pile, critical punching perimeter.
  const od = (r.geo.dh > 0 ? r.geo.dh : 6); // in, floor so the view never degenerates
  const dedgeRaw = r.bearing.d_edge; // in
  const dedge = (isFinite(dedgeRaw) && dedgeRaw > 0) ? dedgeRaw : od * 0.5; // floor when edge dist blank/0/NaN
  const capW = (od + 2 * dedge) * 1.1;
  const circle = (rad, cx = 0, cy = 0) => {
    const t = Array.from({
      length: 90
    }, (_, i) => i / 89 * 2 * PI);
    return {
      x: t.map(a => cx + rad * Math.cos(a)),
      y: t.map(a => cy + rad * Math.sin(a))
    };
  };
  const crit = circle(od / 2 + ((isFinite(r.punch.dv) && r.punch.dv > 0) ? r.punch.dv : dedge) / 2); // approximate bo circle (dv/2 from face)
  const pile = circle(od / 2);
  const half = capW / 2;
  const shapes = [{
    type: "rect",
    x0: -half,
    x1: half,
    y0: -half,
    y1: half,
    fillcolor: "#eef1f4",
    line: {
      color: C.blueprint,
      width: 1.5
    }
  }];
  const data = [{
    ...crit,
    mode: "lines",
    line: {
      color: C.accent,
      width: 1.2,
      dash: "dash"
    },
    fill: "toself",
    fillcolor: "rgba(201,98,46,0.10)",
    hoverinfo: "text",
    text: `b₀ = ${fmt(r.punch.bo, 1)} in`,
    name: "perimeter"
  }, {
    ...pile,
    mode: "lines",
    fill: "toself",
    fillcolor: C.blueprint2,
    line: {
      color: C.blueprint,
      width: 1
    },
    hoverinfo: "text",
    text: `pile ⌀ ${fmt(od, 1)} in`,
    name: "pile"
  }];
  const layout = baseLayout({
    height: 240,
    margin: {
      l: 10,
      r: 10,
      t: 10,
      b: 10
    },
    annotations: [{
      x: 0,
      y: -half * 0.78,
      text: `b₀ critical perimeter`,
      showarrow: false,
      font: {
        color: C.accent,
        size: 9,
        family: PLOT_FONT
      }
    }],
    xaxis: {
      visible: false,
      scaleanchor: "y",
      scaleratio: 1,
      range: [-half * 1.05, half * 1.05]
    },
    yaxis: {
      visible: false,
      range: [-half * 1.05, half * 1.05]
    }
  });
  return /*#__PURE__*/React.createElement(Plot, {
    data: data,
    layout: layout,
    height: 240
  });
}
function LateralDiagram({
  solved,
  I,
  lpileOverlay,
  height = 340
}) {
  // Plots the ACTUAL finite-difference solver output: deflection y(z) in inches
  // and moment M(z) in kip-ft, vs depth. z<0 = above grade (free length).
  // If lpileOverlay (parsed LPILE records) is provided, the LPILE moment and
  // deflection profiles are overlaid (dashed) for a linear-vs-nonlinear comparison.
  const e = I.solverFree; // free length (ft)
  const Lf = solved.depthFixity; // ft, 2nd moment zero
  const zb = Array.from(solved.z); // z from the pile head (ft, 0 at mudline)
  const yb = Array.from(solved.y); // deflection (ft)
  const Mb = Array.from(solved.M); // moment (kip-ft)
  const zBase = zb[zb.length - 1];

  // PDLE: the solution starts at the pile head, so the length above grade is part of it (it was rebuilt here from the grade values before)
  const zAll = zb;
  const yAll = yb.map(v => v * 12);   // in
  const mAll = Mb;
  const Mmax = solved.Mmax_kft;
  const yAbsMax = Math.max(...yAll.map(v => Math.abs(v)), 0.01);
  const defRange = [-yAbsMax * 1.2, yAbsMax * 1.2];
  const momRange = [Math.min(0, Math.min(...mAll) * 1.15), Math.max(...mAll) * 1.15];
  const zTop = -e;
  function bandShapes(xref, yref, xr) {
    return [{
      type: "rect",
      xref,
      yref,
      x0: xr[0],
      x1: xr[1],
      y0: Math.max(solved.scour || 0, 0),   // PDSL: soil below the design scour only
      y1: zBase,
      fillcolor: "rgba(231,224,210,0.55)",
      line: {
        width: 0
      },
      layer: "below"
    }, {
      type: "line",
      xref,
      yref,
      x0: xr[0],
      x1: xr[1],
      y0: 0,
      y1: 0,
      line: {
        color: C.blueprint,
        width: 1.5
      }
    }, {
      type: "line",
      xref,
      yref,
      x0: xr[0],
      x1: xr[1],
      y0: Lf,
      y1: Lf,
      line: {
        color: C.accent,
        width: 1.2,
        dash: "dash"
      }
    }];
  }

  // Optional LPILE overlay (dashed). Records carry depth(ft), defl(in), mom(kip-ft).
  const ov = lpileOverlay && lpileOverlay.length > 1 ? lpileOverlay : null;
  const ovZ = ov ? ov.map(r => r.depth - (I.solverFree || 0)) : []; // LPILE depth is from its pile head: shift by the stickup to depth below grade
  const ovY = ov ? ov.map(r => r.defl) : [];
  const ovM = ov ? ov.map(r => r.mom) : [];
  // expand ranges to include LPILE so both curves fit
  const defRangeF = ov ? [Math.min(defRange[0], Math.min(...ovY) * 1.2), Math.max(defRange[1], Math.max(...ovY) * 1.2)] : defRange;
  const momRangeF = ov ? [Math.min(momRange[0], Math.min(...ovM) * 1.15), Math.max(momRange[1], Math.max(...ovM) * 1.15)] : momRange;
  const data = [{
    x: yAll,
    y: zAll,
    xaxis: "x",
    yaxis: "y",
    mode: "lines",
    line: {
      color: C.blueprint2,
      width: 2.5
    },
    hoverinfo: "text",
    text: zAll.map((z, i) => `${fmt(Math.abs(z), 1)} ft ${z < 0 ? "above" : "below"} grade<br>y=${fmt(yAll[i], 3)} in`),
    name: "deflection (built-in)"
  }, {
    x: [0, 0],
    y: [zTop, zBase],
    xaxis: "x",
    yaxis: "y",
    mode: "lines",
    line: {
      color: "#b9c4cc",
      width: 1,
      dash: "dot"
    },
    hoverinfo: "skip",
    showlegend: false
  }, {
    x: [yAll[0]],
    showlegend: false,
    cliponaxis: false,
    y: [zTop],
    xaxis: "x",
    yaxis: "y",
    mode: "markers+text",
    marker: {
      color: C.accent,
      size: 9,
      symbol: "triangle-right"
    },
    text: [` P=${fmt(I.Plat, 0)}k`],
    textposition: "middle right",
    textfont: {
      color: C.accent,
      size: 9,
      family: PLOT_FONT
    },
    hoverinfo: "skip"
  }, {
    x: mAll,
    y: zAll,
    xaxis: "x2",
    yaxis: "y2",
    mode: "lines",
    fill: "tozerox",
    fillcolor: "rgba(201,98,46,0.12)",
    line: {
      color: C.accent,
      width: 2
    },
    hoverinfo: "text",
    text: zAll.map((z, i) => `${fmt(Math.abs(z), 1)} ft ${z < 0 ? "above" : "below"} grade<br>M=${fmt(mAll[i], 1)} kip·ft`),
    name: "moment (built-in)"
  },
  // mark the 2nd zero (fixity) on the moment plot
  {
    x: [0],
    y: [Lf],
    xaxis: "x2",
    yaxis: "y2",
    mode: "markers",
    marker: {
      color: C.accent,
      size: 8,
      symbol: "circle-open",
      line: {
        width: 2
      }
    },
    hoverinfo: "text",
    text: [`fixity (1st moment zero below Mmax)<br>z=${fmt(Lf, 2)} ft`],
    name: "fixity"
  },
  // ----- LPILE overlay (dashed) -----
  ...(ov ? [{
    x: ovY,
    y: ovZ,
    xaxis: "x",
    yaxis: "y",
    mode: "lines",
    line: {
      color: "#2f6f3e",
      width: 2,
      dash: "dash"
    },
    hoverinfo: "text",
    text: ovZ.map((z, i) => `LPILE<br>${fmt(Math.abs(z), 1)} ft ${z < 0 ? "above" : "below"} grade<br>y=${fmt(ovY[i], 3)} in`),
    name: "deflection (LPILE)"
  }, {
    x: ovM,
    y: ovZ,
    xaxis: "x2",
    yaxis: "y2",
    mode: "lines",
    line: {
      color: "#2f6f3e",
      width: 2,
      dash: "dash"
    },
    hoverinfo: "text",
    text: ovZ.map((z, i) => `LPILE<br>${fmt(Math.abs(z), 1)} ft ${z < 0 ? "above" : "below"} grade<br>M=${fmt(ovM[i], 1)} kip·ft`),
    name: "moment (LPILE)"
  }] : [])];
  const ovMmax = ov ? ovM.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0) : null;
  const layout = baseLayout({
    height: height,
    grid: {
      rows: 1,
      columns: 2,
      pattern: "independent",
      xgap: 0.18
    },
    margin: {
      l: 50,
      r: 16,
      t: 30,
      b: 42
    },
    showlegend: !!ov,
    legend: ov ? {
      orientation: "h",
      x: 0.5,
      xanchor: "center",
      y: -0.18,
      entrywidth: 150,
      font: {
        size: 8,
        family: PLOT_FONT
      }
    } : undefined,
    shapes: [...bandShapes("x", "y", defRangeF), ...bandShapes("x2", "y2", momRangeF)],
    annotations: [{
      xref: "paper",
      x: 0.16,
      yref: "paper",
      y: 1.07,
      text: "deflection y(z)",
      showarrow: false,
      font: {
        size: 10,
        color: C.blueprint2,
        family: PLOT_FONT
      }
    }, {
      xref: "paper",
      x: 0.84,
      yref: "paper",
      y: 1.07,
      text: "moment M(z)",
      showarrow: false,
      font: {
        size: 10,
        color: C.accent,
        family: PLOT_FONT
      }
    }, {
      x: Mmax * Math.sign(mAll.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0)),
      y: solved.zMmax,
      xref: "x2",
      yref: "y2",
      text: ` ${fmt(Mmax, 1)}`,
      showarrow: false,
      font: {
        color: C.accent,
        size: 9,
        family: PLOT_FONT
      },
      xanchor: "left"
    }, ...(ov ? [{
      x: ovMmax,
      y: ovZ[ovM.indexOf(ovMmax)],
      xref: "x2",
      yref: "y2",
      text: `${fmt(Math.abs(ovMmax), 1)} `,
      showarrow: false,
      font: {
        color: "#2f6f3e",
        size: 9,
        family: PLOT_FONT
      },
      xanchor: ovMmax < 0 ? "left" : "right"
    }] : []), {
      x: 0,
      y: Lf,
      xref: "x2",
      yref: "y2",
      text: `L_f=${fmt(Lf, 1)} ft `,
      showarrow: false,
      font: {
        color: C.accent,
        size: 8,
        family: PLOT_FONT
      },
      xanchor: "right",
      yanchor: "bottom"
    }],
    xaxis: {
      range: defRangeF,
      title: {
        text: "y (in)",
        font: {
          size: 9
        }
      },
      gridcolor: C.grid,
      zeroline: false
    },
    yaxis: {
      autorange: "reversed",
      title: {
        text: "depth below grade (ft)",
        font: {
          size: 10
        }
      },
      gridcolor: C.grid,
      zeroline: false
    },
    xaxis2: {
      range: momRangeF,
      title: {
        text: "M (kip·ft)",
        font: {
          size: 9
        }
      },
      gridcolor: C.grid,
      zeroline: true
    },
    yaxis2: {
      autorange: "reversed",
      gridcolor: C.grid,
      zeroline: false,
      showticklabels: false,
      matches: "y" // one depth axis for both panels, so grade lines up
    }
  });
  return /*#__PURE__*/React.createElement(Plot, {
    data: data,
    layout: layout,
    height: height
  });
}

/* PDPF (2026-12-24, display only): the response-against-depth figure: soil strip, deflection, moment, shear (and soil reaction, withP) on ONE depth
   axis, positive down. Used by Figure F-1 (screen and report), the imported LPILE profile and the integral-abutment Tier 2 solve. The hover of any
   panel gives every value at that depth. Before: three separate depth axes with one uniform soil colour, labels running into the next panel, and for
   Tier 2 separate plots with negative depths that ran off the page.
   records: { depth (ft), defl (in), mom (kip-ft), shear (kip), p (kip/ft) }; zOffset: the stickup when the records start at the pile head;
   kv: latKV(...) key values and limits; layers: soil layers { topDepth, type }; scour (ft). */
function LpileProfilePlot({ records, height = 360, zOffset = null, kv = null, narrow = false, deflWarn = null, layers = null, scour = 0, withP = false }) {
  if (!records || records.length < 2) return null;
  const z = records.map(r => r.depth - (zOffset || 0)), n = z.length, zBase = z[n - 1], span = Math.max(zBase - z[0], 1e-6);
  const zLo = z[0] - 0.04 * span, zHi = zBase + 0.04 * span;
  const Q = [{ q: "y", k: "defl", t: "Deflection", u: "in", dp: 3, col: C.blueprint2 }, { q: "M", k: "mom", t: "Moment", u: "kip\u00b7ft", dp: 1, col: C.accent }, { q: "V", k: "shear", t: "Shear", u: "kip", dp: 1, col: C.blueprint },
    ...(withP ? [{ q: "p", k: "p", t: "Soil reaction", u: "kip/ft", dp: 2, col: "#2f6f3e" }] : [])];
  const strip = Array.isArray(layers) && layers.length ? 0.055 : 0, gap = narrow ? 0.03 : 0.035, x0 = strip ? strip + 0.012 : 0, wP = (1 - x0 - gap * (Q.length - 1)) / Q.length;
  Q.forEach((c, i) => { c.v = records.map(r => r[c.k] || 0); c.xa = i ? "x" + (i + 1) : "x"; c.dom = [x0 + i * (wP + gap), x0 + i * (wP + gap) + wP];
    const lo = Math.min(...c.v, 0), hi = Math.max(...c.v, 0), m = Math.max(Math.abs(lo), Math.abs(hi)) * 1.18 || 1; c.R = [lo < -0.03 * m ? -m : -0.06 * m, hi > 0.03 * m ? m : 0.06 * m]; });
  const dwX = pyDeflWarnLines(deflWarn, Q[0].v);   // F25 (O37): only lines inside the natural range
  const traces = [], anns = [], shapes = [];
  const tip = z.map((d, i) => (zOffset != null ? "depth " + fmt(d, 1) + " ft below grade" : "depth " + fmt(d, 1) + " ft") + "<br>" + Q.map(c => ({ y: "y", M: "M", V: "V", p: "p" })[c.q] + " = " + latFmt(c.v[i], c.q === "y" ? 4 : 2) + " " + c.u).join("<br>"));
  Q.forEach(c => traces.push({ x: c.v, y: z, xaxis: c.xa, yaxis: "y", mode: "lines", fill: c.q === "y" ? undefined : "tozerox", fillcolor: c.q === "M" ? "rgba(201,98,46,0.12)" : c.q === "p" ? "rgba(47,111,62,0.12)" : "rgba(20,48,74,0.10)",
    line: { color: c.col, width: 2.2 }, hoverinfo: "text", text: tip, name: c.t.toLowerCase(), showlegend: false }));
  // key values, capacity / limit lines and depth to fixity (F26 b); without kv: the peak of each panel
  const mb0 = 46; let nLeg = 0;
  const pxFt0 = (height - 34 - mb0 - (kv ? 90 : 0)) / (zHi - zLo);
  if (kv) {
    const o = { narrow, pxFt: pxFt0, zLo, zHi, legend: true, seen: {} };
    Q.filter(c => c.q !== "p").forEach(c => { const O = latOverlay(kv, c.q, c.xa, "y", c.R, { ...o, fixLabel: false }); c.R = O.range; traces.push(...O.traces); anns.push(...O.anns); });
    if (dwX.length) traces.push({ x: [null], y: [null], mode: "lines", line: { color: "#b7791f", width: 1.5, dash: "dot" }, hoverinfo: "skip", name: "large-deflection warning \u00b1" + latFmt(deflWarn.lim, 2) + " in (" + latFmt(deflWarn.f, 2) + " D)" });
    nLeg = traces.filter(t => t.showlegend !== false).length;
  } else Q.forEach(c => { let k = 0; c.v.forEach((v, i) => { if (Math.abs(v) > Math.abs(c.v[k])) k = i; }); const mid = (c.R[0] + c.R[1]) / 2, right = c.v[k] < mid;
    traces.push({ x: [c.v[k]], y: [z[k]], xaxis: c.xa, yaxis: "y", mode: "markers", marker: { size: 7, color: c.col, line: { color: "#fff", width: 1 } }, hoverinfo: "skip", showlegend: false, cliponaxis: false });
    anns.push({ x: c.v[k], y: z[k], xref: c.xa, yref: "y", text: latFmt(c.v[k], c.dp), showarrow: false, xanchor: right ? "left" : "right", xshift: right ? 7 : -7, yshift: z[k] < zLo + 0.1 * span ? -9 : 0, bgcolor: "rgba(255,255,255,0.8)", font: { size: 10.5, color: C.blueprint, family: PLOT_FONT } }); });
  if (deflWarn) dwX.forEach(xv => shapes.push({ type: "line", xref: "x", yref: "y domain", x0: xv, x1: xv, y0: 0, y1: 1, line: { color: "#b7791f", width: 1.5, dash: "dot" } }));
  // soil layers, grade line, scour, each panel's frame
  const lays = (Array.isArray(layers) && layers.length ? [...layers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)) : [{ topDepth: 0, type: null }]);
  lays.forEach((l, i) => { const t = i ? l.topDepth || 0 : 0, b = i + 1 < lays.length ? lays[i + 1].topDepth || 0 : zHi; if (!(b > t) || t >= zHi) return; const b1 = Math.min(b, zHi), g = l.type ? GFX_SOIL[gfxType(l.type)] : null;
    Q.forEach(c => shapes.push({ type: "rect", xref: "paper", x0: c.dom[0], x1: c.dom[1], yref: "y", y0: t, y1: b1, fillcolor: g ? g.fill : "#E7E0D2", opacity: 0.28, line: { width: 0 }, layer: "below" }));
    if (strip) { shapes.push({ type: "rect", xref: "paper", x0: 0, x1: strip, yref: "y", y0: t, y1: b1, fillcolor: g ? g.fill : "#E7E0D2", line: { color: "#fff", width: 1 }, layer: "below" });
      if ((b1 - t) * pxFt0 > 44) anns.push({ xref: "paper", x: strip / 2, yref: "y", y: (t + b1) / 2, text: g ? g.label.toLowerCase() : "soil", textangle: -90, showarrow: false, font: { size: 10.5, color: C.blueprint, family: PLOT_FONT } }); }
    if (i) shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: t, y1: t, line: { color: "#A8A08C", width: 0.8, dash: "dot" }, layer: "below" }); });
  if (scour > 0) { shapes.push({ type: "rect", xref: "paper", x0: 0, x1: 1, yref: "y", y0: 0, y1: scour, fillcolor: "#DCEAF5", line: { color: C.water, width: 1, dash: "dash" }, layer: "below" });
    anns.push({ xref: "paper", x: 0.5, yref: "y", y: scour, yanchor: "bottom", showarrow: false, text: "design scour " + fmt(scour, 1) + " ft", font: { size: 10.5, color: C.blueprint, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.8)" }); }
  shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: 0, y1: 0, line: { color: C.blueprint, width: 1.5 } });
  const cols = narrow ? 1 : 2, mb = mb0 + (nLeg ? 10 + Math.ceil(nLeg / cols) * 17 : 0), plotH = height - 34 - mb;
  const ax = (c, i) => ({ domain: c.dom, anchor: "y", range: c.R, title: { text: ({ y: "y", M: "M", V: "V", p: "p" })[c.q] + " (" + c.u + ")", standoff: 4, font: { size: 10.5 } }, nticks: narrow || withP ? 4 : 5, gridcolor: C.grid, zeroline: true, zerolinecolor: "#94a3b8", linecolor: "#b3bcc4", ticks: "outside", tickcolor: "#b3bcc4", tickangle: 0 });
  const layout = baseLayout({ height, margin: { l: 48, r: 10, t: 34, b: mb }, hovermode: "closest", shapes, annotations: [...Q.map(c => ({ xref: "paper", x: (c.dom[0] + c.dom[1]) / 2, yref: "paper", y: 1, yshift: 18, showarrow: false, text: "<b>" + c.t + "</b>", font: { size: 11.5, color: C.blueprint, family: PLOT_FONT } })), ...anns],
    showlegend: nLeg > 0, legend: { orientation: "h", x: 0, xanchor: "left", yref: "container", y: 4 / height, yanchor: "bottom", entrywidth: 1 / cols - 0.01, entrywidthmode: "fraction", tracegroupgap: 0, font: { size: 10, family: PLOT_FONT } },
    yaxis: { range: [zHi, zLo], autorange: false, anchor: "free", position: 0, title: { text: zOffset != null ? "depth below grade (ft)" : "depth (ft)", font: { size: 10.5 } }, gridcolor: "rgba(148,163,184,0.25)", zeroline: false, linecolor: "#b3bcc4", ticks: "outside", tickcolor: "#b3bcc4",
      showspikes: true, spikemode: "across", spikesnap: "data", spikethickness: 1, spikedash: "solid", spikecolor: "#64748b" },
    ...Object.fromEntries(Q.map((c, i) => ["xaxis" + (i ? i + 1 : ""), ax(c, i)])) });
  return React.createElement(Plot, { data: traces, layout, height });
}
// Integral-abutment Tier 2: the nonlinear solve at the imposed displacement, drawn with the figure above
function IabProfilePlot({ nl, scourD, layers, pileLen }) {
  if (!nl || !nl.ok) return null;
  const p = nl.pEq || nl.p || nl.z.map(() => 0);   // F41 (O40): the solver-applied reaction
  const recs = nl.z.map((d, i) => ({ depth: d, defl: nl.y[i], mom: nl.M[i], shear: nl.V[i], p: p[i] })).filter(q => !pileLen || q.depth <= pileLen + 1e-6);
  return React.createElement(LpileProfilePlot, { records: recs, height: 420, layers: layers || [{ topDepth: 0, type: "sand" }], scour: scourD || 0, withP: true });
}
