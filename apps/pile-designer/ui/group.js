/* apps/pile-designer/ui/group.js — pile group workspace, group cases, 3D view. */
function CapResults({ cap, g, I, set }) {
  const [sel, setSel] = React.useState(null);
  if (!cap || !cap.enable) return /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 p-3 border border-slate-200 rounded-sm bg-white" },
    "Enter the pile layout and cap loads in the ", /*#__PURE__*/React.createElement("b", null, "Pile Group Workspace"), " (Loads & group input tab) to distribute them to the piles.");
  const piles = cap.piles;
  const selId = sel != null ? sel : cap.selId;
  const sp = piles.find(p => p.id === selId) || piles[0];
  const barColor = a => a < 0 ? "#b23b3b" : "#14304a";
  // KaTeX derivation for the selected pile
  const det = cap.det;
  const tex = det > 1e-9
    ? `P_{${sp.id}} = \\frac{P}{n} + \\frac{(M_{x}S_{xx}-M_{y}S_{xy})\\,y + (M_{y}S_{yy}-M_{x}S_{xy})\\,x}{S_{xx}S_{yy}-S_{xy}^2}`
    : `P_{${sp.id}} = \\frac{P}{n} + \\frac{M_{x}\\,y}{S_{yy}} + \\frac{M_{y}\\,x}{S_{xx}}`;
  const sub = det > 1e-9
    ? `P_{${sp.id}} = \\frac{${fmt(cap.Pv,1)}}{${cap.n}} + \\frac{[(${fmt(cap.Mx_eff,1)})(${fmt(cap.Sxx,1)})-(${fmt(cap.My_eff,1)})(${fmt(cap.Sxy,1)})]\\,(${fmt(sp.y,2)}) + [(${fmt(cap.My_eff,1)})(${fmt(cap.Syy,1)})-(${fmt(cap.Mx_eff,1)})(${fmt(cap.Sxy,1)})]\\,(${fmt(sp.x,2)})}{(${fmt(cap.Sxx,1)})(${fmt(cap.Syy,1)})-(${fmt(cap.Sxy,1)})^2}`
    : `P_{${sp.id}} = \\frac{${fmt(cap.Pv,1)}}{${cap.n}} + \\frac{(${fmt(cap.Mx_eff,1)})(${fmt(sp.y,2)})}{${fmt(cap.Syy,1)}} + \\frac{(${fmt(cap.My_eff,1)})(${fmt(sp.x,2)})}{${fmt(cap.Sxx,1)}}`;
  const result = `P_{${sp.id}} = ${fmt(sp.base,1)} + ${fmt(sp.bend,1)} = \\mathbf{${fmt(sp.axial,1)}\\ \\text{kip}}`;
  return /*#__PURE__*/React.createElement("div", { className: "bg-white rounded-md border border-slate-200 card-sh p-3 mt-3" },
    /*#__PURE__*/React.createElement("div", { className: "flex items-baseline justify-between mb-1" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider" }, "Rigid-cap distribution \u00b7 per-pile results"),
      I.loadFromGroup && /*#__PURE__*/React.createElement("span", { className: "text-[8px] px-1.5 py-0.5 rounded-sm text-white", style: { background: "var(--accent)" } }, "DRIVING LOAD CASES")),
    /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 mb-2" }, "Generalized bolt-group statics (biaxial bending incl. product term S", /*#__PURE__*/React.createElement("sub", null, "xy"), "). Click a pile for its full derivation. Design pile shown highlighted."),
    cap.caseName != null && /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-600 mb-2 font-mono-tech" }, "Group load case shown: ", /*#__PURE__*/React.createElement("b", null, cap.caseName),
      cap.caseIsActive ? " (the active case)" : " (the active case is not a Group row; the first non-zero group case is shown)"),
    /*#__PURE__*/React.createElement("div", { className: "overflow-auto", style: { maxHeight: "220px" } },
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech" },
        /*#__PURE__*/React.createElement("thead", { className: "sticky top-0 bg-slate-100" }, /*#__PURE__*/React.createElement("tr", { className: "text-slate-500" },
          ["#", "x (ft)", "y (ft)", "P/n", "bending", "axial (kip)", "shear (kip)"].map((th, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "px-2 py-1" + (i >= 3 ? " text-right" : "") }, th)))),
        /*#__PURE__*/React.createElement("tbody", null, piles.map(p => {
          const isSel = p.id === selId, isGov = p.id === cap.selId;
          return /*#__PURE__*/React.createElement("tr", { key: p.id, onClick: () => setSel(p.id),
            style: { borderTop: "1px solid #eef2f6", cursor: "pointer", background: isSel ? "rgba(20,48,74,0.07)" : (isGov ? "rgba(201,98,46,0.06)" : "transparent") } },
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5 text-slate-400" }, p.id, isGov ? /*#__PURE__*/React.createElement("span", { title: "design pile", style: { color: "var(--accent)" } }, " \u25c9") : ""),
            /*#__PURE__*/React.createElement("td", { className: "px-2" }, fmt(p.xg, 2)),
            /*#__PURE__*/React.createElement("td", { className: "px-2" }, fmt(p.yg, 2)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 text-right text-slate-500" }, fmt(p.base, 1)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 text-right text-slate-500" }, (p.bend >= 0 ? "+" : "") + fmt(p.bend, 1)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 text-right font-semibold", style: { color: barColor(p.axial) } }, fmt(p.axial, 1)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 text-right text-slate-500" }, fmt(p.Vres, 1)));
        }))))
    ,
    /*#__PURE__*/React.createElement("div", { className: "mt-2 pt-2", style: { borderTop: "1px solid #eef2f6" } },
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint2)] mb-1" }, "Derivation \u2014 Pile ", sp.id, sp.id === cap.selId ? " (design pile)" : ""),
      // --- A. Group geometric properties ---
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-semibold text-slate-600 mb-0.5" }, "A. Pile-group properties (about centroid)"),
      /*#__PURE__*/React.createElement("div", { className: "eqbox-lite p-2 rounded-sm mb-1.5", style: { background: "#f6f8fa", border: "1px solid #e2e8f0" } },
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mb-1" }, "Centroid: (x\u0304, y\u0304) = (", fmt(cap.cx, 2), ", ", fmt(cap.cy, 2), ") ft \u00b7 n = ", cap.n, " piles"),
        /*#__PURE__*/React.createElement(Tex, { tex: `S_{xx}=\\textstyle\\sum x_i^2=${fmt(cap.Sxx,1)},\\quad S_{yy}=\\textstyle\\sum y_i^2=${fmt(cap.Syy,1)},\\quad S_{xy}=\\textstyle\\sum x_i y_i=${fmt(cap.Sxy,1)}\\ \\text{ft}^2`, display: true }),
        /*#__PURE__*/React.createElement("div", { className: "my-1" }, /*#__PURE__*/React.createElement(Tex, { tex: `S_{xx}S_{yy}-S_{xy}^2=${fmt(cap.det,1)}\\ \\text{ft}^4`, display: true })),
        /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1" }, "For reference, polar J = S", /*#__PURE__*/React.createElement("sub", null, "xx"), " + S", /*#__PURE__*/React.createElement("sub", null, "yy"), " = ", fmt(cap.Jpolar, 1), " ft\u00b2: used only for the torsion share of the pile shears (part D), not for the axial loads.")),
      // --- B. Load resolution to the centroid ---
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-semibold text-slate-600 mb-0.5" }, "B. Load resolution to centroid"),
      cap.nLoads > 1 && cap.loads && /*#__PURE__*/React.createElement("div", { className: "mb-1.5 overflow-auto", style: { maxHeight: "150px" } },
        /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-500 mb-0.5" }, cap.nLoads, " loads resolved to the centroid (superposition). Each contributes \u0394M", /*#__PURE__*/React.createElement("sub", null, "x"), " = M", /*#__PURE__*/React.createElement("sub", null, "x"), " + V", /*#__PURE__*/React.createElement("sub", null, "y"), "z + P\u00b7e", /*#__PURE__*/React.createElement("sub", null, "y"), ":"),
        /*#__PURE__*/React.createElement("table", { className: "w-full text-[8.5px] font-mono-tech" },
          /*#__PURE__*/React.createElement("thead", { className: "bg-slate-100 text-slate-500" }, /*#__PURE__*/React.createElement("tr", null,
            ["load", "P", "Vx", "Vy", "ex", "ey", "z", "\u0394Mx", "\u0394My"].map((th, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "px-1.5 py-0.5" + (i >= 1 ? " text-right" : "") }, th)))),
          /*#__PURE__*/React.createElement("tbody", null,
            cap.loads.map((L, i) => /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6" } },
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 py-0.5 text-slate-500" }, L.name || ("Load " + (i + 1))),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(L.P, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(L.Vx, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(L.Vy, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right text-slate-400" }, fmt(L.ex, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right text-slate-400" }, fmt(L.ey, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right text-slate-400" }, fmt(L.z, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(L.dMx, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(L.dMy, 1)))),
            /*#__PURE__*/React.createElement("tr", { style: { borderTop: "2px solid #cbd5e1", fontWeight: 600 } },
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 py-0.5" }, "\u03a3"),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(cap.Pv, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(cap.Vx, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(cap.Vy, 1)),
              /*#__PURE__*/React.createElement("td", { colSpan: 3 }, ""),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(cap.Mx_eff, 1)),
              /*#__PURE__*/React.createElement("td", { className: "px-1.5 text-right" }, fmt(cap.My_eff, 1))))),
        /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1" }, "Totals \u03a3M", /*#__PURE__*/React.createElement("sub", null, "x,eff"), " = ", fmt(cap.Mx_eff, 1), ", \u03a3M", /*#__PURE__*/React.createElement("sub", null, "y,eff"), " = ", fmt(cap.My_eff, 1), " kip\u00b7ft feed the bending distribution below. Resultant shear ", fmt(cap.Vresultant, 1), " kip \u2192 ", fmt(cap.Vres_each, 2), " kip/pile on average."))
      ,
      cap.nLoads === 1 && /*#__PURE__*/React.createElement("div", { className: "eqbox-lite p-2 rounded-sm mb-1.5", style: { background: "#f6f8fa", border: "1px solid #e2e8f0" } },
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mb-1" }, "Applied: P = ", fmt(cap.Pv, 1), " kip, V", /*#__PURE__*/React.createElement("sub", null, "x"), " = ", fmt(cap.Vx, 1), ", V", /*#__PURE__*/React.createElement("sub", null, "y"), " = ", fmt(cap.Vy, 1), " kip, M", /*#__PURE__*/React.createElement("sub", null, "x"), " = ", fmt(cap.Mx0, 1), ", M", /*#__PURE__*/React.createElement("sub", null, "y"), " = ", fmt(cap.My0, 1), " kip\u00b7ft at (", fmt(cap.loadPtX, 2), ", ", fmt(cap.loadPtY, 2), ", z=", fmt(cap.hh, 1), ")"),
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mb-0.5" }, "Load offset from centroid: e", /*#__PURE__*/React.createElement("sub", null, "x"), " = ", fmt(cap.Lx, 2), " ft, e", /*#__PURE__*/React.createElement("sub", null, "y"), " = ", fmt(cap.Ly, 2), " ft, height z = ", fmt(cap.hh, 1), " ft"),
        /*#__PURE__*/React.createElement(Tex, { tex: `M_{x,\\text{eff}} = M_x + V_y z + P\\,e_y = ${fmt(cap.Mx0,1)} + (${fmt(cap.Vy,1)})(${fmt(cap.hh,1)}) + (${fmt(cap.Pv,1)})(${fmt(cap.Ly,2)}) = ${fmt(cap.Mx_eff,1)}\\ \\text{kip}\\cdot\\text{ft}`, display: true }),
        /*#__PURE__*/React.createElement("div", { className: "my-1" }, /*#__PURE__*/React.createElement(Tex, { tex: `M_{y,\\text{eff}} = M_y + V_x z + P\\,e_x = ${fmt(cap.My0,1)} + (${fmt(cap.Vx,1)})(${fmt(cap.hh,1)}) + (${fmt(cap.Pv,1)})(${fmt(cap.Lx,2)}) = ${fmt(cap.My_eff,1)}\\ \\text{kip}\\cdot\\text{ft}`, display: true })),
        /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1" }, "Three overturning sources per axis: applied moment + shear\u00d7height + vertical\u00d7offset. Resultant shear V = \u221a(V", /*#__PURE__*/React.createElement("sub", null, "x"), "\u00b2+V", /*#__PURE__*/React.createElement("sub", null, "y"), "\u00b2) = ", fmt(cap.Vresultant, 1), " kip \u2192 ", fmt(cap.Vres_each, 2), " kip/pile on average.")),
      // --- C. Selected-pile axial ---
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-semibold text-slate-600 mb-0.5" }, "C. Axial in Pile ", sp.id),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mb-1" }, "Pile position about centroid: x = ", fmt(sp.x, 2), " ft, y = ", fmt(sp.y, 2), " ft"),
      /*#__PURE__*/React.createElement("div", { className: "eqbox-lite p-2 rounded-sm", style: { background: "#f6f8fa", border: "1px solid #e2e8f0" } },
        /*#__PURE__*/React.createElement(Tex, { tex: tex, display: true }),
        /*#__PURE__*/React.createElement("div", { className: "my-1" }, /*#__PURE__*/React.createElement(Tex, { tex: sub, display: true })),
        /*#__PURE__*/React.createElement(Tex, { tex: result, display: true })),
      React.createElement("div", { className: "text-[9px] font-semibold text-slate-600 mb-0.5 mt-1.5" }, "D. Shear in Pile ", sp.id),
      React.createElement("div", { className: "eqbox-lite p-2 rounded-sm", style: { background: "#f6f8fa", border: "1px solid #e2e8f0" } },
        cap.torOn ? React.createElement(React.Fragment, null,
          React.createElement(Tex, { tex: `T=\\textstyle\\sum(e_xV_y-e_yV_x)=${fmt(cap.Tz, 1)}\\ \\text{kip}\\cdot\\text{ft},\\quad J=S_{xx}+S_{yy}=${fmt(cap.Jpolar, 1)}\\ \\text{ft}^2`, display: true }),
          React.createElement(Tex, { tex: `V_{x,${sp.id}}=\\tfrac{V_x}{n}-\\tfrac{T\\,y}{J}=\\tfrac{${fmt(cap.Vx, 1)}}{${cap.n}}-\\tfrac{(${fmt(cap.Tz, 1)})(${fmt(sp.y, 2)})}{${fmt(cap.Jpolar, 1)}}=${fmt(sp.Vx, 2)}\\ \\text{kip}`, display: true }),
          React.createElement(Tex, { tex: `V_{y,${sp.id}}=\\tfrac{V_y}{n}+\\tfrac{T\\,x}{J}=\\tfrac{${fmt(cap.Vy, 1)}}{${cap.n}}+\\tfrac{(${fmt(cap.Tz, 1)})(${fmt(sp.x, 2)})}{${fmt(cap.Jpolar, 1)}}=${fmt(sp.Vy, 2)}\\ \\text{kip}`, display: true })) : null,
        React.createElement(Tex, { tex: `V_{${sp.id}}=\\sqrt{V_x^2+V_y^2}${cap.torOn ? "" : "/n"}=${fmt(sp.Vres, 2)}\\ \\text{kip}`, display: true }))),
    React.createElement("div", { className: "text-[9px] mt-1.5 leading-snug", style: { color: cap.unresM > 1e-3 ? "#b23b3b" : "#64748b" } }, pdCapNote(I, cap)),
    cap.anyUplift && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug", style: { background: "rgba(178,59,59,0.08)", color: "#b23b3b" } },
      /*#__PURE__*/React.createElement("b", null, "Uplift present."), " Verify against tension/uplift (Module 09). Elastic distribution assumes all piles stay engaged."),
    /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 mt-1.5 leading-snug" },
      "Lateral moment/deflection per pile comes from the p-y module using the pile shear. Working-load elastic statics \u2014 no yield redistribution; for flexible caps or battered piles use a full group model."));
}

// Per-pile distribution across load cases, with a local case selector (does not
// change the app's active case). Reuses computeCapDist so the per-pile forces match
// what each case emits and envelopes. Highlights the governing pile in the selected
// case (max compression; uplift piles flagged red).
function GroupCasesTable({ I }) {
  const pts = deriveLoadPoints(I);
  const gcs = deriveGroupCases(I).filter(gc => !caseIsZero(gc));
  const [sel, setSel] = React.useState(0);
  if (!gcs.length) return /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400" }, "No non-zero load cases defined in the group workspace.");
  const si = Math.min(Math.max(sel, 0), gcs.length - 1);
  const gc = gcs[si];
  const geom = { nRows: I.groupNrows, nCols: I.groupNcols, s_in: groupWsSpacing(I) };
  const cd = computeCapDist(I, geom, caseLoadList(pts, gc, stemTopZ(I)));
  if (!cd || !cd.piles || !cd.piles.length) return /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400" }, "Define piles in the group workspace to see per-pile forces.");
  // governing: max compression (largest positive axial); uplift = any negative
  let govId = cd.piles[0].id, maxComp = -Infinity;
  cd.piles.forEach(p => { if (p.axial > maxComp) { maxComp = p.axial; govId = p.id; } });
  const anyUplift = cd.piles.some(p => p.axial < -1e-6);
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 mb-2 flex-wrap" },
      /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500" }, "Load case:"),
      /*#__PURE__*/React.createElement("select", { className: "border border-slate-300 rounded-sm px-1.5 py-0.5 text-[10px] font-mono-tech bg-white", value: si, onChange: e => setSel(parseInt(e.target.value)) },
        gcs.map((c, i) => /*#__PURE__*/React.createElement("option", { key: c.id, value: i }, c.name + " (" + (c.type || "strength") + ")"))),
      /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400" }, "\u03a3P = ", fmt(cd.Pv, 1), " kip \u00b7 governing pile P", govId, " @ ", fmt(maxComp, 1), " kip", anyUplift ? " \u00b7 uplift present" : "")),
    /*#__PURE__*/React.createElement("div", { className: "border border-slate-200 rounded-sm overflow-auto", style: { maxHeight: "220px" } },
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech" },
        /*#__PURE__*/React.createElement("thead", { className: "sticky top-0 bg-slate-100 text-slate-500" }, /*#__PURE__*/React.createElement("tr", null,
          ["pile", "x (ft)", "y (ft)", "axial (kip)", "shear (kip)"].map((th, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "px-2 py-1" + (i >= 3 ? " text-right" : "") }, th)))),
        /*#__PURE__*/React.createElement("tbody", null, cd.piles.map(p => {
          const isGov = p.id === govId, up = p.axial < -1e-6;
          return /*#__PURE__*/React.createElement("tr", { key: p.id, style: { borderTop: "1px solid #eef2f6", background: isGov ? "rgba(201,98,46,0.10)" : "transparent" } },
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5" }, "P", p.id, isGov ? " \u25c9" : ""),
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5" }, fmt(p.xg, 2)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5" }, fmt(p.yg, 2)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5 text-right", style: { color: up ? "#b23b3b" : (isGov ? "#8a5a1f" : "#14304a"), fontWeight: isGov ? 600 : 400 } }, fmt(p.axial, 1)),
            /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5 text-right" }, fmt(p.Vres, 1)));
        })))),
    /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1 leading-snug" }, "\u25c9 = governing pile (max compression) for the selected case. Uplift (negative axial) shown red. Axial = P/n + biaxial bending share. " + pdCapNote(I, cd) + " Selecting a case here does not change the app's active case \u2014 set that in the load-case table (Loads & group input tab, or the Summary output tab)."));
}

/* PDSP: three.js is loaded when a 3D view is first shown (it was loaded with the page, every time) */
const PD_THREE = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
let PD_THREE_P = null;
function pdThree() {
  if (window.THREE) return Promise.resolve(true);
  return PD_THREE_P || (PD_THREE_P = new Promise(done => { const s = document.createElement("script"); s.src = PD_THREE; s.onload = () => done(!!window.THREE); s.onerror = () => { PD_THREE_P = null; s.remove(); done(false); }; document.head.appendChild(s); }));
}
function Group3D({ cap, g, I }) {
  const ref = React.useRef(null), view = React.useRef({ az: Math.PI * 0.25, el: Math.PI * 0.30 });   // PDSP: the angle of view is kept when an input changes
  const [lib, setLib] = React.useState(window.THREE ? 1 : 0);   // 0 loading, 1 ready, -1 not available
  React.useEffect(() => { if (lib) return; let on = true; pdThree().then(ok => { if (on) setLib(ok ? 1 : -1); }); return () => { on = false; }; }, []);
  React.useEffect(() => {
    if (!ref.current || typeof THREE === "undefined" || !cap || !cap.piles.length) return;
    const host = ref.current;
    while (host.firstChild) host.removeChild(host.firstChild);
    const W = host.clientWidth || 380, H = 300;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f8fa);
    const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H); renderer.setPixelRatio(window.devicePixelRatio || 1);
    host.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const dl = new THREE.DirectionalLight(0xffffff, 0.5); dl.position.set(5, 10, 7); scene.add(dl);
    // extents
    const xs = cap.piles.map(p => p.xg), ys = cap.piles.map(p => p.yg);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const spanX = Math.max(maxX - minX, 1), spanY = Math.max(maxY - minY, 1);
    const span = Math.max(spanX, spanY);
    const D = g.dh_in / 12, capTsch = Math.max(span * 0.10, 1.0), edge = Math.max(D * 1.5, span * 0.12);
    // Actual cap geometry when defined (L × W × t at centroid Cx,Cy); else a
    // schematic bounding box (labeled) so the view still reads.
    const capReal = !!(I && I.capL > 0 && I.capW > 0);
    const capT = capReal && I.capThk > 0 ? I.capThk : capTsch;
    const pileLen = Math.max(span * 0.7, 4);   // visual stub length (schematic; not full pile depth)
    const amax = Math.max(...cap.piles.map(p => Math.abs(p.axial)), 1);
    // cap slab (thin box), top at z=0
    const capGeo = capReal
      ? new THREE.BoxGeometry(I.capL, capT, I.capW)
      : new THREE.BoxGeometry(spanX + 2 * edge, capT, spanY + 2 * edge);
    const capMesh = new THREE.Mesh(capGeo, new THREE.MeshLambertMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 }));
    capMesh.position.set(capReal ? ((I.capCx || 0) - cx) : 0, -capT / 2, capReal ? -((I.capCy || 0) - cy) : 0);
    scene.add(capMesh);
    // stem wall: rectangular solid sitting on the cap top (scene y=0), to scale
    const stemReal = !!(I && I.stemEnable && I.stemWx > 0 && I.stemWy > 0 && I.stemH > 0);
    if (stemReal) {
      const stemGeo = new THREE.BoxGeometry(I.stemWx, I.stemH, I.stemWy);
      const stemMesh = new THREE.Mesh(stemGeo, new THREE.MeshLambertMaterial({ color: 0x9fb0bf, transparent: true, opacity: 0.75 }));
      stemMesh.position.set((I.stemX || 0) - cx, I.stemH / 2, -((I.stemY || 0) - cy));
      scene.add(stemMesh);
      const stemEdges = new THREE.LineSegments(new THREE.EdgesGeometry(stemGeo), new THREE.LineBasicMaterial({ color: 0x64748b }));
      stemEdges.position.copy(stemMesh.position);
      scene.add(stemEdges);
    }
    // piles as cylinders hanging below the cap
    cap.piles.forEach(p => {
      const isUp = p.axial < 0;
      const t = Math.abs(p.axial) / amax;
      const color = isUp ? new THREE.Color(0.70, 0.23, 0.23) : new THREE.Color(0.08 + 0.0 * t, 0.19, 0.29).lerp(new THREE.Color(0.24, 0.42, 0.58), 1 - t);
      const geo = new THREE.CylinderGeometry(D / 2, D / 2, pileLen, 16);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: color }));
      m.position.set(p.xg - cx, -capT - pileLen / 2, -(p.yg - cy));
      scene.add(m);
      const sel = p.id === cap.selId;
      if (sel) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(D * 0.75, D * 0.09, 8, 24), new THREE.MeshBasicMaterial({ color: 0xc9622e }));
        ring.rotation.x = Math.PI / 2; ring.position.set(p.xg - cx, -capT * 0.5, -(p.yg - cy)); scene.add(ring);
      }
    });
    // ---- per-load vectors: draw each load at its own application point ----
    const aLen = Math.max(span * 0.7, 2.5);       // base arrow length
    const arrow = (dir, len, color, origin, lw) => {
      const a = new THREE.ArrowHelper(dir.clone().normalize(), origin, len, color, len * 0.28, len * 0.16);
      if (a.line && a.line.material) a.line.material.linewidth = lw || 2;
      scene.add(a); return a;
    };
    const momR = Math.max(span * 0.34, 1.3);      // radius of moment arcs
    function momentGlyph(axis, sign, color, at) {
      const seg = 36, sweep = Math.PI * 1.4;
      const s0 = -sweep / 2 * (sign >= 0 ? 1 : -1), s1 = sweep / 2 * (sign >= 0 ? 1 : -1);
      const pts = [];
      for (let i = 0; i <= seg; i++) {
        const t = s0 + (s1 - s0) * i / seg;
        let v;
        if (axis === "x") v = new THREE.Vector3(0, momR * Math.cos(t), momR * Math.sin(t));
        else v = new THREE.Vector3(momR * Math.cos(t), momR * Math.sin(t), 0);
        v.add(at); pts.push(v);
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: color })));
      const pEnd = pts[pts.length - 1], pPrev = pts[pts.length - 2];
      const tan = new THREE.Vector3().subVectors(pEnd, pPrev).normalize();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(momR * 0.16, momR * 0.4, 12), new THREE.MeshBasicMaterial({ color: color }));
      cone.position.copy(pEnd); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan); scene.add(cone);
    }
    // scale arrow length by magnitude relative to the largest load (so relative sizes read)
    const loadArr = (cap.loads && cap.loads.length) ? cap.loads : [];
    const maxP = Math.max(...loadArr.map(L => Math.abs(L.P)), 1);
    const maxV = Math.max(...loadArr.map(L => Math.hypot(L.Vx, L.Vy)), 1);
    const maxM = Math.max(...loadArr.map(L => Math.max(Math.abs(L.dMx), Math.abs(L.dMy))), 1);
    let loadTopY = 0;
    loadArr.forEach(L => {
      if (L._frame) return;   // PDFH: not an applied load
      const px = L.x - cx, pz = -(L.y - cy), zHt = Math.max(L.z - capT, 0);   // PDZT: z from the pile heads; the scene's y = 0 is the cap top
      const pt = new THREE.Vector3(px, zHt, pz);
      // vertical P (down onto point), length scaled by |P|/maxP
      if (Math.abs(L.P) > 1e-6) {
        const len = aLen * (0.4 + 0.6 * Math.abs(L.P) / maxP);
        const tail = new THREE.Vector3(px, zHt + len, pz);
        arrow(new THREE.Vector3(0, -Math.sign(L.P) || -1, 0), len, 0xb23b3b, tail, 3);
        loadTopY = Math.max(loadTopY, zHt + len);
      }
      // shears from the point
      if (Math.abs(L.Vx) > 1e-6) arrow(new THREE.Vector3(Math.sign(L.Vx), 0, 0), aLen * 0.7 * (0.5 + 0.5 * Math.abs(L.Vx) / maxV), 0x2f6f3e, pt, 3);
      if (Math.abs(L.Vy) > 1e-6) arrow(new THREE.Vector3(0, 0, -Math.sign(L.Vy)), aLen * 0.7 * (0.5 + 0.5 * Math.abs(L.Vy) / maxV), 0x2f6f3e, pt, 3);
      // applied point moments at this load (Mx, My) as blue arcs
      if (Math.abs(L.Mx) > 1e-6) momentGlyph("x", Math.sign(L.Mx), 0x3d6a94, pt);
      if (Math.abs(L.My) > 1e-6) momentGlyph("y", Math.sign(L.My), 0x3d6a94, pt);
      // marker dot
      const dot = new THREE.Mesh(new THREE.SphereGeometry(Math.max(span * 0.045, 0.2), 12, 12), new THREE.MeshBasicMaterial({ color: 0xc9622e }));
      dot.position.copy(pt); scene.add(dot);
      // vertical lever line to cap
      if (zHt > 0.01) { const g2 = new THREE.BufferGeometry().setFromPoints([pt, new THREE.Vector3(px, 0, pz)]); scene.add(new THREE.Line(g2, new THREE.LineBasicMaterial({ color: 0x94a3b8 }))); }
      // dashed lever from centroid to load point (in-plane offset)
      if (Math.abs(px) > 1e-3 || Math.abs(pz) > 1e-3) {
        const g3 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(px, 0, pz)]);
        const dl = new THREE.Line(g3, new THREE.LineDashedMaterial({ color: 0xc9622e, dashSize: Math.max(span * 0.05, 0.15), gapSize: Math.max(span * 0.035, 0.1) }));
        dl.computeLineDistances(); scene.add(dl);
      }
    });

    // (loadTopY computed in the per-load loop above)
    if (!loadTopY) loadTopY = span * 0.9;
    // camera + simple orbit (drag to rotate)
    // Auto-fit: bounding box over EVERYTHING in the scene (cap, piles, stem wall,
    // load arrows, moment glyphs) so the assembly is centered on first render and
    // after any geometry update — no manual regeneration needed.
    const bbox = new THREE.Box3().setFromObject(scene);
    const ctr = bbox.getCenter(new THREE.Vector3());
    const bsize = bbox.getSize(new THREE.Vector3());
    // PDSP: far enough that the whole assembly is in view at every angle (its bounding sphere in the 42 deg field of view); before: 1.15 x the largest side, which cut off the cap and the near piles
    const fitR = Math.max(bsize.length() / 2, 0.5) / Math.sin(21 * Math.PI / 180) / Math.min(1, W / H);
    const rot = view.current, R2 = fitR;
    function place() {
      cam.position.set(
        ctr.x + R2 * Math.cos(rot.el) * Math.sin(rot.az),
        ctr.y + R2 * Math.sin(rot.el),
        ctr.z + R2 * Math.cos(rot.el) * Math.cos(rot.az));
      cam.lookAt(ctr);
    }
    place();
    let drag = false, lx = 0, ly = 0;
    const dom = renderer.domElement;
    dom.style.cursor = "grab";
    dom.addEventListener("pointerdown", e => { drag = true; lx = e.clientX; ly = e.clientY; dom.style.cursor = "grabbing"; });
    const gone = new AbortController(), sig = { signal: gone.signal };   // PDSP: removed with the view
    window.addEventListener("pointerup", () => { drag = false; dom.style.cursor = "grab"; }, sig);
    window.addEventListener("pointermove", e => { if (!drag) return; rot.az -= (e.clientX - lx) * 0.01; rot.el = Math.max(0.05, Math.min(1.4, rot.el + (e.clientY - ly) * 0.01)); lx = e.clientX; ly = e.clientY; place(); renderer.render(scene, cam); }, sig);
    // PDSP: drawn once, on a drag, and when the view takes another width or is shown again (it was drawn 60 times a second, also while hidden)
    let w0 = W; renderer.render(scene, cam);
    const ro = window.ResizeObserver ? new ResizeObserver(() => { const w = host.clientWidth; if (!(w > 0)) return; if (w !== w0) { w0 = w; cam.aspect = w / H; cam.updateProjectionMatrix(); renderer.setSize(w, H); } renderer.render(scene, cam); }) : null; if (ro) ro.observe(host);
    return () => { gone.abort(); if (ro) ro.disconnect(); renderer.dispose(); if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement); };
  }, [cap, g, I && I.capL, I && I.capW, I && I.capThk, I && I.capCx, I && I.capCy, I && I.stemEnable, I && I.stemWx, I && I.stemWy, I && I.stemH, I && I.stemX, I && I.stemY, I && I.dlFactor, lib]);
  if (typeof THREE === "undefined") return /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 p-4" }, lib < 0 ? "The 3D view needs three.js (internet access) and WebGL." : "Loading the 3D view\u2026");
  return /*#__PURE__*/React.createElement("div", { ref: ref, style: { width: "100%", height: "300px", borderRadius: "6px", overflow: "hidden", border: "1px solid #e2e8f0" } });
}

function SoilModal({ open, onClose, I, set }) {
  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", { className: "fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-6", style: { background: "rgba(8,18,28,0.55)" }, onClick: onClose },
    /*#__PURE__*/React.createElement("div", { className: "bg-[var(--paper)] w-full md:max-w-3xl md:max-h-[90vh] md:rounded-lg shadow-2xl flex flex-col overflow-hidden", onClick: e => e.stopPropagation() },
      /*#__PURE__*/React.createElement("div", { className: "blueprint-grid text-white px-6 py-3 flex items-center justify-between shrink-0" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[10px] tracking-[0.2em] text-[#9fc0d8] uppercase" }, "Soil Profile Workspace"),
          /*#__PURE__*/React.createElement("h2", { className: "text-[16px] font-semibold" }, "Layered p-y soil model")),
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "text-white/70 hover:text-white text-[20px] leading-none" }, "\u00d7")),
      /*#__PURE__*/React.createElement("div", { className: "flex-1 overflow-auto p-5" },
        /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mb-3" }, "Define the soil profile top-down: each row starts at its top depth (ft below grade) and continues until the next row. The model per layer selects the p-y formulation (Reese sand, Matlock/Welch-Reese clay, Reese weak rock) and its parameters. This profile drives the nonlinear p-y lateral solve and the Davisson buckling-fixity estimate."),
        /*#__PURE__*/React.createElement(PyLayerTable, { I: I, set: set }),
        /*#__PURE__*/React.createElement("div", { className: "mt-4 flex items-center gap-2 text-[10px] font-mono-tech" },
          /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-slate-600 cursor-pointer" },
            /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.solverLayered, onChange: e => set('solverLayered', e.target.checked) }),
            "use layered profile (uncheck for a single uniform layer)"))),
      /*#__PURE__*/React.createElement("div", { className: "border-t border-slate-200 px-5 py-3 flex items-center justify-end shrink-0" },
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "text-[11px] px-4 py-1.5 rounded-sm text-white", style: { background: "var(--blueprint)" } }, "Done"))));
}

/* Pile group workspace body: shared by the Loads & group input tab (rail: one column, plan view
   and per-pile table first, 3D view on request) and the original dialog (GroupModal, two columns).
   Inputs, keys and handlers are the dialog's, unchanged (UI move only, 2026-10-10). */
function GroupWorkspaceBody({ I, set, cap, g, rail, cases, activeIdx }) {
  const [show3d, setShow3d] = React.useState(false);
  const piles = (Array.isArray(I.groupPiles) && I.groupPiles.length) ? I.groupPiles
    : (cap ? cap.piles.map(p => ({ x: +p.xg.toFixed(2), y: +p.yg.toFixed(2) })) : []);
  const setPiles = arr => set('groupPiles', arr);
  const genGrid = () => {
    const nR = Math.max(1, Math.round(I.groupNrows || 1)), nC = Math.max(1, Math.round(I.groupNcols || 1));
    const s = g.s_in / 12;   // F30 (O41): the c/c spacing Module 11 and the case loads use (groupCcSpacing)
    const out = []; for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) out.push({ x: +(ci * s).toFixed(2), y: +(ri * s).toFixed(2) });
    setPiles(out);
  };
  const updPile = (i, k, v) => setPiles(piles.map((p, j) => j === i ? { ...p, [k]: parseFloat(v) || 0 } : p));
  const addPile = () => setPiles([...piles, { x: 0, y: 0 }]);
  const delPile = i => setPiles(piles.filter((_, j) => j !== i));
  // multi-load table: seed from legacy single load if capLoads not yet set
  const loads = (Array.isArray(I.capLoads) && I.capLoads.length) ? I.capLoads
    : [{ name: "Load 1", P: I.capPz || 0, Vx: I.capVx || 0, Vy: I.capVy || 0, Mx: I.capMx || 0, My: I.capMy || 0, x: I.capLx || 0, y: I.capLy || 0, z: I.capH || 0 }];
  // ---- Two-table group load model (shared locations + per-case magnitudes) ----
  const loadPoints = deriveLoadPoints(I);
  const setLoadPoints = arr => set('loadPoints', arr);
  const nextPtId = () => (loadPoints.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1);
  const updPoint = (i, k, v) => setLoadPoints(loadPoints.map((p, j) => j === i ? { ...p, [k]: (k === 'name' ? v : (k === 'atStemTop' ? !!v : (parseFloat(v) || 0))) } : p));
  const addPoint = () => setLoadPoints([...loadPoints, { id: nextPtId(), name: "Load " + (loadPoints.length + 1), x: 0, y: 0, z: 0 }]);
  const delPoint = i => { const pt = loadPoints[i]; setLoadPoints(loadPoints.length > 1 ? loadPoints.filter((_, j) => j !== i) : loadPoints);
    // also strip this point's magnitudes from every case
    if (loadPoints.length > 1) setGroupCases(groupCases.map(c => { const m = { ...(c.mags || {}) }; delete m[pt.id]; return { ...c, mags: m }; })); };
  const groupCases = deriveGroupCases(I);
  const setGroupCases = arr => set('groupCases', arr);
  const nextCaseId = () => (groupCases.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1);
  const updCaseMeta = (i, k, v) => setGroupCases(groupCases.map((c, j) => j === i ? { ...c, [k]: v } : c));
  const updCaseMag = (i, ptId, comp, v) => setGroupCases(groupCases.map((c, j) => {
    if (j !== i) return c; const mags = { ...(c.mags || {}) }; const cell = { ...(mags[ptId] || {}) };
    cell[comp] = parseFloat(v) || 0; mags[ptId] = cell; return { ...c, mags };
  }));
  const addCase = () => setGroupCases([...groupCases, { id: nextCaseId(), name: "Case " + (groupCases.length + 1), type: "strength", mags: {} }]);
  const delCase = i => setGroupCases(groupCases.length > 1 ? groupCases.filter((_, j) => j !== i) : groupCases);
  const groupGeomLocal = { nRows: I.groupNrows, nCols: I.groupNcols, s_in: groupWsSpacing(I) };
  // Per-case resultant forces at the group centroid (for the result column at the end
  // of Table 2). Reuses the same bolt-group resolver each case is emitted through, so
  // the displayed resultant matches what actually drives the distribution.
  const caseResultant = gc => {
    const cd = computeCapDist(I, groupGeomLocal, caseLoadList(loadPoints, gc, stemTopZ(I)));
    if (!cd) return null;
    return { P: cd.Pv, Vx: cd.Vx, Vy: cd.Vy, Mx: cd.Mx_eff, My: cd.My_eff,
      selId: cd.selId, selAxial: cd.sel ? cd.sel.axial : null };
  };

  const capF = (lbl, key, unit) => /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, lbl, /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, " (" + unit + ")")),
    /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: key, className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, key), title: PileFoundationXfer.mkTip(I, key), value: I[key] || 0, onChange: e => set(key, parseFloat(e.target.value) || 0) }));
  const leftA = [
          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-2" }, "1 \u00b7 Pile layout"),
          /*#__PURE__*/React.createElement("div", { className: "flex items-end gap-2 mb-2" },
            /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500" }, "rows"), /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-14 text-[11px] px-1 py-0.5 border border-slate-300 rounded-sm" + PileFoundationXfer.mkCls(I, 'groupNrows'), title: PileFoundationXfer.mkTip(I, 'groupNrows'), value: I.groupNrows, onChange: e => set('groupNrows', Math.max(1, Math.round(+e.target.value))) })),
            /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500" }, "cols"), /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-14 text-[11px] px-1 py-0.5 border border-slate-300 rounded-sm" + PileFoundationXfer.mkCls(I, 'groupNcols'), title: PileFoundationXfer.mkTip(I, 'groupNcols'), value: I.groupNcols, onChange: e => set('groupNcols', Math.max(1, Math.round(+e.target.value))) })),
            /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500" }, I.pileType === "hpile" ? "spacing \u00d7B" : "spacing \u00d7dia"), /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-16 text-[11px] px-1 py-0.5 border border-slate-300 rounded-sm", title: I.pileType === "hpile" ? "c/c spacing in multiples of B = " + fmt(groupB(I), 2) + " in (H-pile p-y width normal to the load)" : "c/c spacing in multiples of the casing OD = " + fmt(pileWidth(I), 2) + " in", ck: "groupSpacingDia", value: I.groupSpacingDia, onChange: e => set('groupSpacingDia', +e.target.value) })),
            /*#__PURE__*/React.createElement("button", { onClick: genGrid, className: "text-[10px] px-2 py-1 rounded-sm text-white", style: { background: "var(--blueprint2)" } }, "\u21bb generate grid")),
          /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1" }, "Generate fills the table; then edit x,y freely for irregular layouts. Coordinates in ft, any origin (centroid computed automatically)."),
          /*#__PURE__*/React.createElement("div", { className: "border border-slate-200 rounded-sm overflow-auto", style: { maxHeight: "180px" } },
            /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech" },
              /*#__PURE__*/React.createElement("thead", { className: "sticky top-0 bg-slate-100" }, /*#__PURE__*/React.createElement("tr", { className: "text-slate-500" },
                /*#__PURE__*/React.createElement("td", { className: "px-2 py-1" }, "#"), /*#__PURE__*/React.createElement("td", { className: "px-2" }, "x (ft)"), /*#__PURE__*/React.createElement("td", { className: "px-2" }, "y (ft)"),
                cap && /*#__PURE__*/React.createElement("td", { className: "px-2" }, "axial"), /*#__PURE__*/React.createElement("td", null, ""))),
              /*#__PURE__*/React.createElement("tbody", null, piles.map((p, i) => {
                const cp = cap && cap.piles[i];
                const isSel = cap && cap.piles[i] && cap.piles[i].id === cap.selId;
                return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: isSel ? "rgba(201,98,46,0.08)" : "transparent" } },
                  /*#__PURE__*/React.createElement("td", { className: "px-2 py-0.5 text-slate-400" }, i + 1),
                  /*#__PURE__*/React.createElement("td", { className: "px-1" }, /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-14 text-[10px] px-1 py-0.5 border border-slate-200 rounded-sm" + PileFoundationXfer.mkCls(I, 'groupPiles'), title: PileFoundationXfer.mkTip(I, 'groupPiles'), value: p.x, onChange: e => updPile(i, 'x', e.target.value) })),
                  /*#__PURE__*/React.createElement("td", { className: "px-1" }, /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-14 text-[10px] px-1 py-0.5 border border-slate-200 rounded-sm" + PileFoundationXfer.mkCls(I, 'groupPiles'), title: PileFoundationXfer.mkTip(I, 'groupPiles'), value: p.y, onChange: e => updPile(i, 'y', e.target.value) })),
                  cap && /*#__PURE__*/React.createElement("td", { className: "px-2", style: { color: cp && cp.axial < 0 ? "#b23b3b" : "#14304a" } }, cp ? fmt(cp.axial, 1) : "\u2014"),
                  /*#__PURE__*/React.createElement("td", { className: "px-1" }, /*#__PURE__*/React.createElement("button", { onClick: () => delPile(i), className: "text-[10px] text-slate-300 hover:text-[var(--no)]" }, "\u00d7")));
              })))),
          /*#__PURE__*/React.createElement("button", { onClick: addPile, className: "mt-1 text-[10px] text-[var(--blueprint2)]" }, "+ add pile"),
          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mt-4 mb-2" }, "2 \u00b7 Load locations"),
          /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1.5" }, "Where each load acts (shared across all cases). x along columns, y along rows, z up from the pile heads (bottom of the cap), the arm of V\u00d7z: for a load at the cap top enter the cap thickness. Same origin as pile coordinates."),
          /*#__PURE__*/React.createElement("div", { className: "border border-slate-200 rounded-sm overflow-auto", style: { maxHeight: "150px" } },
            /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech" },
              /*#__PURE__*/React.createElement("thead", { className: "sticky top-0 bg-slate-100" }, /*#__PURE__*/React.createElement("tr", { className: "text-slate-500" },
                ["name", "x", "y", "z", ""].map((th, i) => /*#__PURE__*/React.createElement("td", { key: i, className: "px-1.5 py-1" }, th)))),
              /*#__PURE__*/React.createElement("tbody", null, loadPoints.map((pt, i) => /*#__PURE__*/React.createElement("tr", { key: pt.id, style: { borderTop: "1px solid #eef2f6" } },
                /*#__PURE__*/React.createElement("td", { className: "px-1" }, /*#__PURE__*/React.createElement("input", { className: "w-20 text-[9.5px] px-1 py-0.5 border border-slate-200 rounded-sm", value: pt.name != null ? pt.name : ("Load " + (i + 1)), onChange: e => updPoint(i, 'name', e.target.value) })),
                ["x", "y", "z"].map(k => /*#__PURE__*/React.createElement("td", { key: k, className: "px-0.5" },
                  (k === "z" && pt.atStemTop && I.stemEnable && I.stemH > 0)
                    ? /*#__PURE__*/React.createElement(PdNumIn, { type: "number", disabled: true, className: "w-12 text-[9.5px] px-1 py-0.5 border border-slate-200 rounded-sm bg-slate-100 text-slate-400", value: stemTopZ(I), title: "z locked to the stem-wall top: cap thickness + stem height = " + fmt(stemTopZ(I), 2) + " ft above the pile heads" })
                    : /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-12 text-[9.5px] px-1 py-0.5 border border-slate-200 rounded-sm", value: pt[k] || 0, onChange: e => updPoint(i, k, e.target.value) }),
                  k === "z" && I.stemEnable && /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-0.5 mt-0.5 text-[7.5px] text-slate-500 cursor-pointer whitespace-nowrap", title: "Apply this load at the top of the stem wall (z auto-set to stem height, applies to all load types in every case)" },
                    /*#__PURE__*/React.createElement("input", { type: "checkbox", style: { width: "9px", height: "9px" }, checked: !!pt.atStemTop, onChange: e => updPoint(i, 'atStemTop', e.target.checked) }),
                    "stem top"))),
                /*#__PURE__*/React.createElement("td", { className: "px-1" }, /*#__PURE__*/React.createElement("button", { onClick: () => delPoint(i), className: "text-[10px] text-slate-300 hover:text-[var(--no)]" }, "\u00d7")))))
            )),
          /*#__PURE__*/React.createElement("button", { onClick: addPoint, className: "mt-1 text-[10px] text-[var(--blueprint2)]" }, "+ add location"),

          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mt-4 mb-2" }, "2b \u00b7 Load cases \u00d7 magnitudes"),
          /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1.5 pdNL" }, pdNL("Each row is a load case.", [
            ["Each location", "contributes P, V", /*#__PURE__*/React.createElement("sub", null, "x"), ", V", /*#__PURE__*/React.createElement("sub", null, "y"), ", M", /*#__PURE__*/React.createElement("sub", null, "x"), ", M", /*#__PURE__*/React.createElement("sub", null, "y"), " (biaxial). Leave 0 where a load isn't used."],
            ["Σ columns", "(far right): the ", /*#__PURE__*/React.createElement("b", null, "applied point-load resultant"), " resolved to the group centroid (ΣM includes P×offset and V×height) — this is the load applied to the cap, ", /*#__PURE__*/React.createElement("b", null, "not"), " the pile demand (see Module 11 for per-pile forces)."],
            ["Scroll right →", "for more locations; case name & type stay pinned."],
            ["Units:", "P, V in kip; M in kip·ft."]])),
          /*#__PURE__*/React.createElement("div", { className: "border border-slate-200 rounded-sm overflow-x-auto", style: { maxHeight: "220px" } },
            /*#__PURE__*/React.createElement("table", { className: "text-[9px] font-mono-tech", style: { borderCollapse: "separate", borderSpacing: 0 } },
              /*#__PURE__*/React.createElement("thead", null,
                // top header row: location names spanning 5 component columns each
                /*#__PURE__*/React.createElement("tr", { className: "bg-slate-100 text-slate-600" },
                  /*#__PURE__*/React.createElement("th", { className: "px-1.5 py-1 text-left sticky left-0 bg-slate-100 z-20", style: { minWidth: "96px" } }, "case"),
                  /*#__PURE__*/React.createElement("th", { className: "px-1 py-1 sticky bg-slate-100 z-20", style: { left: "96px", minWidth: "66px" } }, "type"),
                  loadPoints.map(pt => /*#__PURE__*/React.createElement("th", { key: pt.id, colSpan: 5, className: "px-1 py-1 text-center border-l border-slate-300", style: { color: "#1c4f73" } }, pt.name)),
                  /*#__PURE__*/React.createElement("th", { colSpan: 5, className: "px-1 py-1 text-center border-l-2 border-slate-400", style: { color: "#8a5a1f" } }, "applied resultant @ centroid"),
                  /*#__PURE__*/React.createElement("th", { className: "px-1" }, "")),
                // sub header row: component labels
                /*#__PURE__*/React.createElement("tr", { className: "bg-slate-50 text-slate-400 text-[8px]" },
                  /*#__PURE__*/React.createElement("th", { className: "sticky left-0 bg-slate-50 z-20" }, ""),
                  /*#__PURE__*/React.createElement("th", { className: "sticky bg-slate-50 z-20", style: { left: "96px" } }, ""),
                  loadPoints.map(pt => ["P", "Vx", "Vy", "Mx", "My"].map((c, ci) => /*#__PURE__*/React.createElement("th", { key: pt.id + c, className: "px-0.5 py-0.5" + (ci === 0 ? " border-l border-slate-300" : "") }, c))),
                  /*#__PURE__*/React.createElement("th", { className: "px-0.5 border-l-2 border-slate-400", style: { color: "#8a5a1f" } }, "\u03a3P"),
                  /*#__PURE__*/React.createElement("th", { className: "px-0.5", style: { color: "#8a5a1f" } }, "\u03a3Vx"),
                  /*#__PURE__*/React.createElement("th", { className: "px-0.5", style: { color: "#8a5a1f" } }, "\u03a3Vy"),
                  /*#__PURE__*/React.createElement("th", { className: "px-0.5", style: { color: "#8a5a1f" } }, "\u03a3Mx"),
                  /*#__PURE__*/React.createElement("th", { className: "px-0.5", style: { color: "#8a5a1f" } }, "\u03a3My"),
                  /*#__PURE__*/React.createElement("th", null, ""))),
              /*#__PURE__*/React.createElement("tbody", null, groupCases.map((c, i) => /*#__PURE__*/React.createElement("tr", { key: c.id, style: { borderTop: "1px solid #eef2f6" } },
                /*#__PURE__*/React.createElement("td", { className: "px-1 sticky left-0 z-10", style: { background: "#fff" } },
                  /*#__PURE__*/React.createElement("input", { className: "w-[88px] text-[9px] px-1 py-0.5 border border-slate-200 rounded-sm", value: c.name, onChange: e => updCaseMeta(i, 'name', e.target.value) })),
                /*#__PURE__*/React.createElement("td", { className: "px-0.5 sticky z-10", style: { left: "96px", background: "#fff" } },
                  /*#__PURE__*/React.createElement("select", { className: "text-[8.5px] px-0.5 py-0.5 border border-slate-200 rounded-sm bg-white", value: c.type || "strength", onChange: e => updCaseMeta(i, 'type', e.target.value) },
                    ["strength", "extreme", "service", "tension"].map(t => /*#__PURE__*/React.createElement("option", { key: t, value: t }, t)))),
                loadPoints.map(pt => ["P", "Vx", "Vy", "Mx", "My"].map((comp, ci) => /*#__PURE__*/React.createElement("td", { key: pt.id + comp, className: "px-0.5" + (ci === 0 ? " border-l border-slate-200" : "") },
                  /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-10 text-[9px] px-0.5 py-0.5 border border-slate-200 rounded-sm", value: (c.mags && c.mags[pt.id] && c.mags[pt.id][comp]) || 0, onChange: e => updCaseMag(i, pt.id, comp, e.target.value) })))),
                (() => { const R = caseResultant(c); const z = !R || caseIsZero(c);
                  const cell = (key, dec) => /*#__PURE__*/React.createElement("td", { key: "r" + key, className: "px-1 text-right" + (key === "P" ? " border-l-2 border-slate-400" : ""), style: { color: z ? "#cbd5e1" : "#8a5a1f", whiteSpace: "nowrap" } }, z ? "\u2014" : fmt(R[key], dec));
                  return [cell("P", 1), cell("Vx", 1), cell("Vy", 1), cell("Mx", 0), cell("My", 0)]; })(),
                /*#__PURE__*/React.createElement("td", { className: "px-1" }, groupCases.length > 1 && /*#__PURE__*/React.createElement("button", { onClick: () => delCase(i), className: "text-[10px] text-slate-300 hover:text-[var(--no)]" }, "\u00d7")))))
            )),
          /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-3 mt-1" },
            /*#__PURE__*/React.createElement("button", { onClick: addCase, className: "text-[10px] text-[var(--blueprint2)]" }, "+ add case"),
            cap && /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-500" }, "Active-case resultant: \u03a3P = ", fmt(cap.Pv, 1), " kip, \u03a3V = (", fmt(cap.Vx, 1), ", ", fmt(cap.Vy, 1), "), \u03a3M", /*#__PURE__*/React.createElement("sub", null, "eff"), " = (", fmt(cap.Mx_eff, 0), ", ", fmt(cap.My_eff, 0), ") kip\u00b7ft")),
          /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-0.5" }, "Each non-zero case is added to the LRFD load-case table as a Group \u25a6 row and swept by \u201cRun all cases \u2192 envelope.\u201d The distribution shown here reflects the currently active case."),
          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mt-4 mb-2" }, "2b \u00b7 Cap geometry & self-weight"),
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-1" }, "Cap plan geometry drives the to-scale 3D view and the edge-distance check (and self-weight if enabled below):"),
          /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
            capF("Cap length L (x)", "capL", "ft"), capF("Cap width W (y)", "capW", "ft"), capF("Cap thick t", "capThk", "ft")),
          /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
            capF("Cap centroid x", "capCx", "ft"), capF("Cap centroid y", "capCy", "ft"),
            /*#__PURE__*/React.createElement("div", { className: "flex items-end" }, cap && /*#__PURE__*/React.createElement("button", { onClick: () => { set('capCx', +cap.cx.toFixed(2)); set('capCy', +cap.cy.toFixed(2)); }, className: "text-[9px] px-2 py-1 rounded-sm border border-slate-300 text-slate-500 hover:bg-slate-50" }, "\u2316 center on group"))),
          /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 text-[10px] text-slate-600 cursor-pointer mb-1.5" },
            /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.capIncludeWeight, onChange: e => set('capIncludeWeight', e.target.checked) }),
            /*#__PURE__*/React.createElement("span", null, "Include cap self-weight (W\u1d04) + soil surcharge (W\u209b) per FHWA Eq. 8-79")),
          I.capIncludeWeight && /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
              capF("Concrete \u03b3", "capGamma", "pcf"), capF("Soil surcharge", "capSoilSurcharge", "psf"),
              /*#__PURE__*/React.createElement("div", { className: "flex items-end text-[9px] text-slate-500" }, cap && cap.capWt_incl ? ("W = " + fmt(cap.capWeight_nom, 1) + " \u00d7 " + fmt(cap.dlFactor, 2) + " = " + fmt(cap.capWeight, 1) + " kip") : ""))),
          /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 text-[10px] text-slate-600 cursor-pointer mb-1.5 mt-1" },
            /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.stemEnable, onChange: e => set('stemEnable', e.target.checked) }),
            /*#__PURE__*/React.createElement("span", null, "Define stem wall on cap (self-weight auto-applied at cap top)")),
          I.stemEnable && /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
              capF("Stem width x", "stemWx", "ft"), capF("Stem width y", "stemWy", "ft"), capF("Stem height", "stemH", "ft")),
            /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
              capF("Stem center x", "stemX", "ft"), capF("Stem center y", "stemY", "ft"),
              /*#__PURE__*/React.createElement("div", { className: "flex items-end text-[9px] text-slate-500" }, cap && cap.stemWt_incl ? ("W = " + fmt(cap.stemWeight_nom, 1) + " \u00d7 " + fmt(cap.dlFactor, 2) + " = " + fmt(cap.stemWeight, 1) + " kip") : "")),
            /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1.5 leading-snug" }, "Stem uses concrete \u03b3 above. Position is the stem plan centroid in the same x-y origin as the piles; eccentricity from the group centroid produces overturning. Loads can be applied at the stem top via the checkbox in the load-locations table (z = cap thickness + stem height).")),
          (I.capIncludeWeight || I.stemEnable) && /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1.5" },
            capF("Dead-load factor \u03b3DC", "dlFactor", "\u2013"),
            /*#__PURE__*/React.createElement("div", { className: "col-span-2 flex items-end text-[8.5px] text-slate-400 leading-snug pb-0.5" }, "Applied to cap + stem self-weight in the distribution of a Strength group case where the weight adds to compression. AASHTO LRFD Strength I max \u03b3DC = 1.25 (Table 3.4.1-2); override per project spec. Where the weight resists uplift (uplift on the governing pile, or a tension case) 0.90; Extreme Event and Service group cases 1.00 (AASHTO LRFD 10th Ed. Tables 3.4.1-1, 3.4.1-2).")),
  ];
  const leftB = [
          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mt-4 mb-2" }, "3 \u00b7 Design pile"),
          /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 text-[11px]" },
            /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Selected pile (checks run against this):"),
            /*#__PURE__*/React.createElement("select", { className: "border border-slate-300 rounded-sm px-1.5 py-0.5 text-[11px] font-mono-tech bg-white", value: I.groupSelPile || (cap ? cap.selId : 0), onChange: e => set('groupSelPile', parseInt(e.target.value)) },
              /*#__PURE__*/React.createElement("option", { value: 0 }, "auto (governing)"),
              (cap ? cap.piles : []).map(p => /*#__PURE__*/React.createElement("option", { key: p.id, value: p.id }, "Pile " + p.id + " (" + fmt(p.axial, 0) + " kip)")))),
          cap && cap.sel && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mt-1" }, "Design pile: #", cap.selId, " \u00b7 axial ", fmt(cap.sel.axial, 1), " kip, shear ", fmt(cap.vRow.Vres, 1), " kip")
  ];
  const hdr3d = /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-2" }, "To-scale 3D schematic");
  const view3d = cap && cap.piles.length ? /*#__PURE__*/React.createElement(Group3D, { cap: cap, g: g, I: I }) : /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 p-4 border border-slate-200 rounded-sm" }, "Define piles and cap loads to see the 3D view.");
  const edgeBlock = cap && cap.piles.length ? (() => {
            // Edge-distance check: pile CENTER to nearest cap edge, using the
            // defined cap plan (L × W centered at Cx,Cy). Only meaningful when
            // the cap geometry is actually entered.
            if (!(I.capL > 0 && I.capW > 0)) return /*#__PURE__*/React.createElement("p", { className: "text-[9px] mt-1.5 leading-snug", style: { color: "#8a5a1f" } },
              "⚠ Cap plan geometry not defined (enter Cap L × W under Cap geometry & self-weight) — the 3D cap shown is a schematic bounding box, and the edge-distance check is unavailable.");
            const cx0 = I.capCx || 0, cy0 = I.capCy || 0;
            const edges = cap.piles.map(p => ({ id: p.id,
              e: Math.min(I.capL / 2 - Math.abs(p.xg - cx0), I.capW / 2 - Math.abs(p.yg - cy0)) * 12 }));
            const worst2 = edges.reduce((a, b) => (b.e < a.e ? b : a), edges[0]);
            const outside = worst2.e < 0;
            const minReq = I.capEdgeMin || 0;
            const short2 = !outside && minReq > 0 && worst2.e < minReq;
            return /*#__PURE__*/React.createElement("div", { className: "mt-1.5 rounded-sm border p-2 text-[9.5px] font-mono-tech",
              style: outside ? { borderColor: "#b23b3b", background: "rgba(178,59,59,0.07)", color: "#7a2a1f" }
                : short2 ? { borderColor: "#c9622e", background: "rgba(201,98,46,0.08)", color: "#7a4515" }
                : { borderColor: "#cbd5e1", background: "rgba(47,111,62,0.05)", color: "#14304a" } },
              /*#__PURE__*/React.createElement("div", { className: "flex items-center justify-between gap-2 mb-1" },
                /*#__PURE__*/React.createElement("span", null, "Edge distance (pile center → cap edge): min = ", /*#__PURE__*/React.createElement("b", null, fmt(worst2.e, 1), " in"), " at pile P", worst2.id),
                /*#__PURE__*/React.createElement("span", { className: "flex items-center gap-1 text-slate-500" }, "min req'd",
                  /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-14 font-mono-tech text-[9.5px] px-1 py-0.5 rounded-sm border border-slate-300", ck: "capEdgeMin", value: I.capEdgeMin || 0, onChange: e => set('capEdgeMin', parseFloat(e.target.value) || 0) }), "in")),
              outside ? /*#__PURE__*/React.createElement("div", null, "✗ Pile P", worst2.id, " lies OUTSIDE the defined cap plan — fix the layout or cap dimensions.")
                : short2 ? /*#__PURE__*/React.createElement("div", null, "⚠ Edge distance below the project minimum (", fmt(minReq, 1), " in) — enlarge the cap or move the pile.")
                : /*#__PURE__*/React.createElement("div", { className: "text-slate-500" }, minReq > 0 ? "✓ All piles meet the entered minimum." : "Enter a project minimum to check (set per structural detailing criteria — e.g. cover + embedment; a common rule of thumb is ≥ ~1.5×OD, verify per project)."));
          })() : null;
  const legend3d = /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1" }, "Drag to rotate. To scale: cap slab, pile stubs, load vectors at the application point. Red arrow = axial P, green = shears Vx/Vy, blue curved arrows = effective moments Mx/My (about the horizontal axes). Pile color: blue = compression, red = uplift; orange ring = selected design pile; orange dot = load point.");
  const sumBlock = cap && cap.enable && /*#__PURE__*/React.createElement("div", { className: "mt-3 text-[10px] font-mono-tech" },
            /*#__PURE__*/React.createElement("div", { className: "flex justify-between py-0.5" }, /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Max compression"), /*#__PURE__*/React.createElement("b", null, fmt(cap.maxComp, 1), " kip")),
            /*#__PURE__*/React.createElement("div", { className: "flex justify-between py-0.5" }, /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Max uplift"), /*#__PURE__*/React.createElement("b", { style: { color: cap.anyUplift ? "#b23b3b" : "#2f6f3e" } }, fmt(cap.maxUplift, 1), " kip")),
            /*#__PURE__*/React.createElement("div", { className: "flex justify-between py-0.5" }, /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Shear / pile"), /*#__PURE__*/React.createElement("b", null, fmt(cap.Vres_each, 1), " kip")));
  if (rail) return /*#__PURE__*/React.createElement("div", { className: "pd-grpws-body" },
    /*#__PURE__*/React.createElement(GroupLayoutView, { I: I, cases: cases, activeIdx: activeIdx }),
    ...leftA, edgeBlock, ...leftB,
    /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 mt-4 mb-2" },
      /*#__PURE__*/React.createElement("span", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider" }, "To-scale 3D schematic"),
      /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => setShow3d(v => !v), "aria-expanded": show3d,
        className: "text-[10px] px-2 py-0.5 rounded-sm border border-slate-300 text-slate-600 hover:bg-slate-50" }, show3d ? "Hide 3D view" : "Show 3D view")),
    show3d && view3d, show3d && legend3d, sumBlock,
    /*#__PURE__*/React.createElement("label", { className: "flex items-start gap-2 mt-3 text-[10.5px] cursor-pointer " + (!!I.groupEnable ? "text-slate-600" : "text-slate-300") },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", className: "mt-0.5", checked: !!I.loadFromGroup,
        disabled: !!!I.groupEnable,
        onChange: e => { set('loadFromGroup', e.target.checked); if (e.target.checked) set('groupEnable', true); } }),
      /*#__PURE__*/React.createElement("span", null, "Make the ", /*#__PURE__*/React.createElement("b", null, "Group \u25a6"), " case the ACTIVE load case (your other cases stay in the table, editable as usual)")));
  return /*#__PURE__*/React.createElement("div", { className: "grid md:grid-cols-2 gap-5" },
    // LEFT: inputs
    /*#__PURE__*/React.createElement("div", null, ...leftA, ...leftB),
    // RIGHT: 3D
    /*#__PURE__*/React.createElement("div", null, hdr3d, view3d, edgeBlock, legend3d, sumBlock));
}

function GroupModal({ open, onClose, I, set, cap, g }) {
  React.useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", { className: "fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-6", style: { background: "rgba(8,18,28,0.55)" }, onClick: onClose },
    /*#__PURE__*/React.createElement("div", { className: "bg-[var(--paper)] w-full md:max-w-5xl md:max-h-[90vh] md:rounded-lg shadow-2xl flex flex-col overflow-hidden", onClick: e => e.stopPropagation() },
      /*#__PURE__*/React.createElement("div", { className: "blueprint-grid text-white px-6 py-3 flex items-center justify-between shrink-0" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[10px] tracking-[0.2em] text-[#9fc0d8] uppercase" }, "Pile Group Workspace"),
          /*#__PURE__*/React.createElement("h2", { className: "text-[16px] font-semibold" }, "Layout, cap loads & distribution")),
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "text-white/70 hover:text-white text-[20px] leading-none" }, "\u00d7")),
      /*#__PURE__*/React.createElement("div", { className: "flex-1 overflow-auto p-5" },
      /*#__PURE__*/React.createElement("div", { className: "rounded-sm border p-2.5 mb-4 flex items-start gap-2",
        style: !!I.groupEnable ? { borderColor: "var(--blueprint2)", background: "rgba(61,106,148,0.06)" } : { borderColor: "#cbd5e1", background: "rgba(148,163,184,0.06)" } },
        /*#__PURE__*/React.createElement("input", { type: "checkbox", className: "mt-0.5",
          checked: !!I.groupEnable,
          onChange: e => { set('groupEnable', e.target.checked); if (!e.target.checked) set('loadFromGroup', false); } }),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-medium", style: { color: "#14304a" } }, "Apply pile group to the design"),
          /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-500 leading-snug" }, "When ON, the group distribution adds a computed \u201cGroup \u25a6\u201d load case to the LRFD case table (visible alongside your cases, not replacing them). When OFF, the design runs as a ", /*#__PURE__*/React.createElement("b", null, "single pile"), " on your entered load cases only \u2014 group-derived loading is unavailable."))),
      pdFrameCan(I) && React.createElement("label", { className: "flex items-start gap-2 mb-3 px-3 py-2 rounded-sm border border-slate-200 bg-white cursor-pointer" },
        React.createElement("input", { type: "checkbox", className: "mt-0.5", checked: I.groupFixedMom !== false, onChange: e => set('groupFixedMom', e.target.checked) }),
        React.createElement("div", null,
          React.createElement("div", { className: "text-[11px] font-medium", style: { color: "#14304a" } }, "Include fixed-head pile moments in the axial distribution"),
          React.createElement("div", { className: "text-[9.5px] text-slate-500 leading-snug" }, "Fixed heads put a moment into the cap that more push and pull in the piles must balance (n\u00b7M_h, from the lateral solution at the average shear). Clear the box only if your M_x and M_y already contain it."))),
      /*#__PURE__*/React.createElement(GroupWorkspaceBody, { I: I, set: set, cap: cap, g: g })),
      /*#__PURE__*/React.createElement("div", { className: "border-t border-slate-200 px-5 py-3 flex items-center justify-between shrink-0" },
        /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 text-[11px] cursor-pointer " + (!!I.groupEnable ? "text-slate-600" : "text-slate-300") },
          /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.loadFromGroup,
            disabled: !!!I.groupEnable,
            onChange: e => { set('loadFromGroup', e.target.checked); if (e.target.checked) set('groupEnable', true); } }),
          /*#__PURE__*/React.createElement("span", null, "Make the ", /*#__PURE__*/React.createElement("b", null, "Group \u25a6"), " case the ACTIVE load case (your other cases stay in the table, editable as usual)")),
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "text-[11px] px-4 py-1.5 rounded-sm text-white", style: { background: "var(--blueprint)" } }, "Done"))));
}

