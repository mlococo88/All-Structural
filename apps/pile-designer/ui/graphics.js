/* apps/pile-designer/ui/graphics.js — soil profile beside the pile, p-y curves, pile sections. */
/* ============================================================
   PILE GRAPHICS (2026-10-10, presentation only - fix log F14)
   ------------------------------------------------------------
   SoilPileProfile : boring-log column of the tool's own soil inputs, with
                     the pile drawn to the same depth scale (Module G and
                     the report, all three pile types).
   PyCurvesFig     : Figure F-3, the p-y curves the nonlinear solver uses at
                     selected depths, with the point mobilised under the
                     active load case. It reads the solver's own setup
                     (pyRes.setup: soilAt, datum, multipliers) and nodal
                     solution (pyRes.records, pyRes.pNode = the reaction the
                     solver applied, E_s*y, F28) and evaluates
                     pyPofY, the function the solver calls. The linear
                     (Winkler) basis shows its linear springs (subgradeAt).
   PileSectionsFig : micropile cased / uncased sections and the H-pile
                     section, to scale and dimensioned, with the tool's
                     computed properties.
   Static SVG (prints as drawn); on screen, hover shows an SVG <title>.
   Nothing here feeds back into a result.
============================================================ */
const GFX_FONT = PLOT_FONT;
const GFX_INK = "#16304F", GFX_INK2 = "#1c4f73", GFX_MUTED = "#5A6B80", GFX_ACC = "#c9622e", GFX_RED = "#B91C1C";
const GFX_SOIL = {
  sand: { label: "Sand", fill: "#EEDFAE", ink: "#A7883A" },
  clay: { label: "Soft clay", fill: "#D3DFD6", ink: "#6C8A7B" },
  stiffclay: { label: "Stiff clay", fill: "#B3C6BB", ink: "#4D6D60" },
  weakrock: { label: "Weak rock", fill: "#CFCAC1", ink: "#7A7366" }
};
const GFX_PY_MODEL = { sand: "Reese et al. (1974) sand", clay: "Matlock (1970) soft clay", stiffclay: "Welch & Reese (1972) stiff clay", weakrock: "Reese (1997) weak rock", sandapi: "API RP 2A sand", user: "user curve" };
const GFX_COLS = ["#16304F", "#c9622e", "#2f6f3e", "#3d6a94", "#8a5a1f", "#7a4a7a", "#0f766e", "#B91C1C"];
function gfxType(t) { return GFX_SOIL[t] ? t : "sand"; }
function useGfxId(tag) {
  const raw = React.useId ? React.useId() : "x";
  return "pdg" + tag + String(raw).replace(/[^A-Za-z0-9]/g, "");
}
function gfxNiceStep(range, target) {
  if (!(range > 0)) return 1;
  const raw = range / Math.max(target, 1), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
function gfxNiceUp(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 1.5 ? 1.5 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 3 ? 3 : m <= 4 ? 4 : m <= 5 ? 5 : m <= 6 ? 6 : m <= 8 ? 8 : 10) * p;
}
/* text with "_x" / "_{xy}" subscripts as SVG tspans (dy shift, back after) */
function gfxRich(str, size) {
  const e = React.createElement, out = [], sh = (size || 9) * 0.24;
  const re = /_(\{[^}]*\}|[A-Za-z0-9\u03b1-\u03c9,]+)/g;
  let last = 0, m, k = 0, down = false;
  const plain = t => { if (!t) return; if (down) { out.push(e("tspan", { key: k++, dy: -sh }, t)); down = false; } else out.push(t); };
  while ((m = re.exec(str))) {
    plain(str.slice(last, m.index));
    const sub = m[1].charAt(0) === "{" ? m[1].slice(1, -1) : m[1];
    out.push(e("tspan", { key: k++, dy: down ? 0 : sh, fontSize: (size || 9) * 0.75 }, sub));
    down = true;
    last = re.lastIndex;
  }
  plain(str.slice(last));
  if (down) out.push(e("tspan", { key: k++, dy: -sh }, "\u200b"));
  return out;
}
/* same, for HTML text: "_x" -> <sub> */
function gfxSub(str) {
  const e = React.createElement, out = [];
  const re = /_(\{[^}]*\}|[A-Za-z0-9\u03b1-\u03c9,]+)/g;
  let last = 0, m, k = 0;
  str = String(str);
  while ((m = re.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(e("sub", { key: k++ }, m[1].charAt(0) === "{" ? m[1].slice(1, -1) : m[1]));
    last = re.lastIndex;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}
function gfxPlain(str) { return String(str).replace(/_\{([^}]*)\}/g, "$1").replace(/_/g, ""); }
function GfxText({ x, y, s, size, fill, anchor, weight, rot, halo, italic, title }) {
  const e = React.createElement;
  return e("text", {
    x, y, fontSize: size || 9, fill: fill || GFX_INK, textAnchor: anchor || "start", fontWeight: weight || 400,
    fontFamily: GFX_FONT, fontStyle: italic ? "italic" : "normal",
    transform: rot ? "rotate(" + rot + " " + x + " " + y + ")" : undefined,
    stroke: halo ? "#fff" : undefined, strokeWidth: halo ? 3 : undefined, paintOrder: halo ? "stroke" : undefined, strokeLinejoin: halo ? "round" : undefined
  }, title ? e("title", null, title) : null, gfxRich(String(s), size || 9));
}
function GfxPatterns({ id }) {
  const e = React.createElement;
  const pat = (k, w, h, kids) => e("pattern", { id: id + "-" + k, key: k, patternUnits: "userSpaceOnUse", width: w, height: h }, kids);
  const diag = "M0,7 L7,0 M-1,1 L1,-1 M6,8 L8,6";
  return e("defs", null,
    pat("sand", 7, 7, [e("rect", { key: 0, width: 7, height: 7, fill: GFX_SOIL.sand.fill }), e("circle", { key: 1, cx: 2, cy: 2, r: 0.8, fill: GFX_SOIL.sand.ink }), e("circle", { key: 2, cx: 5.5, cy: 5.2, r: 0.6, fill: GFX_SOIL.sand.ink })]),
    pat("clay", 7, 7, [e("rect", { key: 0, width: 7, height: 7, fill: GFX_SOIL.clay.fill }), e("path", { key: 1, d: diag, stroke: GFX_SOIL.clay.ink, strokeWidth: 0.7 })]),
    pat("stiffclay", 7, 7, [e("rect", { key: 0, width: 7, height: 7, fill: GFX_SOIL.stiffclay.fill }), e("path", { key: 1, d: diag + " M0,0 L7,7 M-1,6 L1,8 M6,-1 L8,1", stroke: GFX_SOIL.stiffclay.ink, strokeWidth: 0.6 })]),
    pat("weakrock", 14, 8, [e("rect", { key: 0, width: 14, height: 8, fill: GFX_SOIL.weakrock.fill }), e("path", { key: 1, d: "M0,0.5 H14 M0,4.5 H14 M4,0.5 V4.5 M11,4.5 V8.5", stroke: GFX_SOIL.weakrock.ink, strokeWidth: 0.7 })]),
    pat("grout", 6, 6, [e("rect", { key: 0, width: 6, height: 6, fill: "#E3E8ED" }), e("circle", { key: 1, cx: 1.5, cy: 1.5, r: 0.55, fill: "#8996A3" }), e("circle", { key: 2, cx: 4.4, cy: 4.1, r: 0.45, fill: "#8996A3" })]),
    pat("steel", 4, 4, [e("rect", { key: 0, width: 4, height: 4, fill: "#7C95B0" }), e("path", { key: 1, d: "M0,4 L4,0 M-1,1 L1,-1 M3,5 L5,3", stroke: "#1E3A5F", strokeWidth: 0.8 })]),
    pat("corr", 4, 4, [e("rect", { key: 0, width: 4, height: 4, fill: "#F7E1D1" }), e("path", { key: 1, d: "M0,0 L4,4 M-1,3 L1,5 M3,-1 L5,1", stroke: GFX_ACC, strokeWidth: 0.6 })]),
    pat("stone", 9, 8, [e("rect", { key: 0, width: 9, height: 8, fill: "#DDDAD3" }), e("circle", { key: 1, cx: 2.2, cy: 2.2, r: 1.3, fill: "none", stroke: "#8A8579", strokeWidth: 0.6 }), e("circle", { key: 2, cx: 6.5, cy: 5.6, r: 1.5, fill: "none", stroke: "#8A8579", strokeWidth: 0.6 })]),
    pat("void", 6, 6, [e("rect", { key: 0, width: 6, height: 6, fill: "#FFFFFF" }), e("path", { key: 1, d: diag, stroke: "#9AA7B4", strokeWidth: 0.5 })]));
}
/* vertical dimension line with end ticks and a rotated label */
function gfxVDim(e, key, x, ya, yb, label, color) {
  const y0 = Math.min(ya, yb), y1 = Math.max(ya, yb), span = y1 - y0;
  if (!(span > 0.5)) return null;
  const kids = [
    e("line", { key: "l", x1: x, x2: x, y1: y0, y2: y1, stroke: color, strokeWidth: 0.9 }),
    e("line", { key: "a", x1: x - 3.5, x2: x + 3.5, y1: y0, y2: y0, stroke: color, strokeWidth: 0.9 }),
    e("line", { key: "b", x1: x - 3.5, x2: x + 3.5, y1: y1, y2: y1, stroke: color, strokeWidth: 0.9 })
  ];
  const tl = gfxPlain(label).length * 4.6;
  if (span >= tl + 6) kids.push(e(GfxText, { key: "t", x: x - 3, y: (y0 + y1) / 2, s: label, size: 8.5, fill: color, anchor: "middle", rot: -90, halo: true }));
  else kids.push(e(GfxText, { key: "t", x: x + 5, y: (y0 + y1) / 2 + 3, s: label, size: 8, fill: color, halo: true }));
  return e("g", { key }, kids);
}

/* ---------- 1. soil profile beside the pile ---------- */
function gfxSortedLayers(I) {
  const rows = (Array.isArray(I.soilLayers) && I.soilLayers.length ? I.soilLayers : []).slice().sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0));
  return rows;
}
/* label lines for one entered layer: only properties the tool reads */
function gfxLayerLines(ly, I, opts) {
  const t = gfxType(ly.type), isClay = t === "clay" || t === "stiffclay", L = [];
  if (opts.py) L.push("p-y: " + GFX_PY_MODEL[t] + (I.pyCyclic && t !== "stiffclay" && t !== "weakrock" ? ", cyclic" : ", static"));
  if (t === "weakrock") L.push("q_u " + fmt(ly.qu == null ? 1.0 : ly.qu, 2) + " ksi · E_m " + fmt(ly.Em == null ? 300 : ly.Em, 0) + " ksi · RQD " + fmt(ly.rqd == null ? 50 : ly.rqd, 0) + "%");
  else if (isClay) L.push("γ " + fmt(ly.gamma || 110, 0) + " pcf · s_u " + fmt(ly.su || 1000, 0) + " psf · ε_50 " + fmt(ly.eps50 || 0.02, 3));
  else L.push("γ " + fmt(ly.gamma || 120, 0) + " pcf · φ " + fmt(ly.phi || 32, 1) + "° · k " + fmt(ly.k || 90, 0) + " pci");
  if (opts.hpile) {
    const st = ly.staticType || (isClay ? "clay" : "sand");
    if (st === "clay") L.push("axial (α-method): S_u " + (ly.Su != null ? fmt(ly.Su, 2) + " ksf" : "0 (not entered)") + " · α " + fmt(ly.alpha != null ? ly.alpha : 0.5, 2));
    else L.push("axial (SPT, " + st + "): N̄_160 " + (ly.N60 != null ? fmt(ly.N60, 0) : "0 (not entered)"));
  }
  if (opts.linear) L.push(t === "sand" ? "linear: n_h " + fmt(ly.nh || 0, 0) + " kip/ft³" : "linear: k_h " + fmt(ly.kh || 0, 0) + " kip/ft²");
  return L;
}
function soilProfileModel(I, r, pyRes) {
  const isIab = I.pileType === "iab", isHP = I.pileType === "hpile";
  const M = { cols: [], parts: [], marks: [], dims: [], notes: [], warn: null, kind: I.pileType };
  if (isIab) {
    const b = r.iab;
    const pileLen = b ? (b.Ldes > 0 ? b.Ldes : b.reqLength) : 30, Lf = b ? b.Lf : 20;   // PDA-IAB3: designed length when entered
    const scour = (I.iabTier2 && I.iabScourDepth > 0) ? I.iabScourDepth : 0;
    M.top = -3; M.toe = pileLen; M.head = -2; M.capTop = -3; M.capBot = 0; M.Lf = Lf; M.scour = scour;
    if (b) {
      const s = b.soil, clay = s.c != null;
      M.cols.push({ title: "MassDOT", layers: [{ top: 0, bot: null, type: clay ? (/Stiff/.test(s.name) ? "stiffclay" : "clay") : "sand",
        head: "Soil type " + b.si, sub: s.name + " — MassDOT Table 3.10.11-1",
        lines: [clay ? "γ " + fmt(s.gamma, 0) + " pcf · c " + fmt(s.c, 0) + " psf · ε_50 " + fmt(s.e50, 3) + " · k " + fmt(s.k, 0) + " pci" : "γ " + fmt(s.gamma, 0) + " pcf · φ " + fmt(s.phi, 0) + "° · k " + fmt(s.k, 0) + " pci"] }] });
      const t2 = b.tier2;
      if ((t2 && t2.nlLayeredUsed) || (I.iabTier2 && I.iabNlSoilSource === "layered")) {
        const rows = gfxSortedLayers(I);
        const use = rows.length ? rows : [{ topDepth: 0, type: "sand", gamma: 120, phi: 32, k: 90 }];
        M.cols.push({ title: "Tier 2", layers: use.map((ly, k) => ({ top: Math.max(ly.topDepth || 0, 0), bot: k + 1 < use.length ? Math.max(use[k + 1].topDepth || 0, 0) : null, type: gfxType(ly.type),
          head: "T2-" + (k + 1) + " · " + GFX_SOIL[gfxType(ly.type)].label, sub: "project layer (Tier 2 p-y)",
          lines: gfxLayerLines(ly, I, { py: true }) })) });
      }
    }
    M.parts.push({ kind: "abut" }, { kind: "trench", from: 0, to: 3 }, { kind: "hpile", from: -2, to: pileLen, label: b ? b.sect.label : "HP" });
    M.marks.push({ d: pileLen, s: "tip " + fmt(pileLen, 1) + " ft" });
    if (Lf < pileLen) M.marks.push({ d: Lf, s: "depth to fixity L_f " + fmt(Lf, 1) + " ft", dash: true, color: GFX_ACC });
    M.dims.push({ col: 0, a: 0, b: pileLen, s: "pile below grade " + fmt(pileLen, 1) + " ft", c: GFX_INK2 });
    M.dims.push({ col: 1, a: -2, b: 0, s: "embed 2 ft", c: GFX_ACC });
    M.notes.push("Abutment: pile embedded 2 ft into the cap, 3 ft crushed-stone trench below it (MassDOT §3.10.10).");
    if (scour > 0) M.notes.push("Scour / exposed depth " + fmt(scour, 1) + " ft (Tier 2): no soil resistance over this depth.");
    return M;
  }
  const s = I.solverFree || 0;
  const rows = gfxSortedLayers(I);
  const useRows = rows.length ? rows : [{ topDepth: 0, type: "sand", gamma: 120, phi: 32, k: 90 }];
  if (!rows.length) M.notes.push("No soil layers entered — the p-y solver uses its default sand layer (shown).");
  const opts = { py: true, hpile: isHP, linear: I.lateralSource === "solver" && !!I.solverLayered };
  M.cols.push({ title: "", layers: useRows.map((ly, k) => ({ top: Math.max(ly.topDepth || 0, 0), bot: k + 1 < useRows.length ? Math.max(useRows[k + 1].topDepth || 0, 0) : null, type: gfxType(ly.type),
    head: (k + 1) + " · " + GFX_SOIL[gfxType(ly.type)].label, lines: gfxLayerLines(ly, I, opts) })) });
  M.head = -s; M.capBot = -s; M.capTop = -s - 1.5;
  const setup = pyRes && pyRes.ok && pyRes.setup ? pyRes.setup : null;
  if (setup && setup.unsupBelowGrade_in > 0) M.unsup = { from: Math.max(setup.stick_in / 12, 0) - s + 0, to: Math.max(setup.stick_in / 12, 0) - s + setup.unsupBelowGrade_in / 12 };
  if (isHP) {
    const embedLen = Math.max(I.solverLembed || 30, 1);
    M.toe = embedLen;
    M.parts.push({ kind: "cap", embed: (I.hpCapEmbed || 0) / 12, embedIn: I.hpCapEmbed || 0 }, { kind: "hpile", from: -s, to: embedLen, label: "HP " + fmt(I.hpD, 2) + "×" + fmt(I.hpBf, 2) });
    M.marks.push({ d: embedLen, s: "toe " + fmt(embedLen, 1) + " ft" });
    if (s > 0) M.dims.push({ col: 0, a: 0, b: -s, s: "stickup " + fmt(s, 1) + " ft", c: GFX_ACC });
    M.dims.push({ col: 1, a: 0, b: embedLen, s: "L_embed = " + fmt(embedLen, 1) + " ft", c: GFX_INK2 });
    if (setup) {
      const modelToe = (setup.L_in - setup.stick_in) / 12;
      if (Math.abs(modelToe - embedLen) > 0.05) M.marks.push({ d: modelToe, s: "p-y model toe " + fmt(modelToe, 1) + " ft", dash: true, color: GFX_RED, right: true });
    }
    M.top = Math.min(M.capTop, 0);
    return M;
  }
  const g = r.geo;
  const tipD = g.casingTip - s, tobD = g.topOfBond - s, toeD = g.bondBottom - s;
  M.toe = toeD;
  M.parts.push({ kind: "cap", embed: (I.capEmbed || 0) / 12, embedIn: I.capEmbed || 0 },
    { kind: "hole", from: tobD, to: toeD, dh: g.dh },
    { kind: "casing", from: -s, to: tipD },
    { kind: "plunge", from: tobD, to: tipD },
    { kind: "bar", from: -s - Math.min((I.capEmbed || 0) / 12, 1.5), to: toeD });
  if (s !== 0) M.marks.push({ d: -s, s: "head " + (s > 0 ? "+" : "−") + fmt(Math.abs(s), 1) + " ft" });
  M.marks.push({ d: tobD, s: "top of bond " + fmt(tobD, 1) + " ft" }, { d: tipD, s: "casing tip " + fmt(tipD, 1) + " ft" }, { d: toeD, s: "toe " + fmt(toeD, 1) + " ft" });
  if (s > 0) M.dims.push({ col: 0, a: 0, b: -s, s: "stickup " + fmt(s, 1) + " ft", c: GFX_ACC });
  M.dims.push({ col: 1, a: -s, b: tipD, s: "L_cased " + fmt(g.L_cased, 1) + " ft", c: GFX_INK2 });
  M.dims.push({ col: 2, a: tobD, b: tipD, s: "plunge " + fmt(g.L_plunge, 1), c: GFX_ACC });
  M.dims.push({ col: 2, a: tipD, b: toeD, s: "L_b,eff " + fmt(Math.max(g.L_bond - g.L_plunge, 0), 1) + " ft", c: GFX_ACC });
  M.dims.push({ col: 3, a: tobD, b: toeD, s: "L_bond " + fmt(g.L_bond, 1) + " ft", c: GFX_INK2 });
  M.notes.push("Bond zone: grout-to-ground bond β = " + fmt(g.beta_ksf, 2) + " ksf over the hole d_h = " + fmt(g.dh, 3) + " in (one value for the bond zone; not per layer).");
  if (!g.geomValid) M.warn = "Geometry inconsistent (plunge > bond length, or cased length < plunge).";
  M.top = Math.min(M.capTop, 0);
  return M;
}
function SoilPileProfile({ I, r, pyRes, print }) {
  const e = React.createElement;
  const id = useGfxId("sp");
  const M = soilProfileModel(I, r, pyRes);
  const isIab = M.kind === "iab", isHP = M.kind === "hpile";
  // ---- horizontal layout ----
  const nCol = Math.max(M.cols.length, 1), colW = 30, colGap = 4;
  const xCol0 = 38, colsR = xCol0 + nCol * colW + (nCol - 1) * colGap;
  const xc = colsR + 98, bandR = xc + 86, xL = bandR + 10;
  // PDUI: the figure is as wide as its longest layer line (before: a fixed 238, which cut long lines at the right edge)
  const tw = (t, sz) => gfxPlain(t).length * sz * 0.53;
  const W = xL + Math.min(420, Math.max(238, ...M.cols.map(c => Math.max(0, ...c.layers.map(ly => Math.max(tw(ly.head + " · 00.0 ft and below", 9.5), ly.sub ? tw(ly.sub, 8.5) : 0, ...ly.lines.map(t => tw(t, 9)))))))) + 8;
  // ---- label blocks (one per layer, all columns), sorted by depth ----
  const blocks = [];
  M.cols.forEach((c, ci) => c.layers.forEach((ly, li) => blocks.push({ ci, li, ly, h: 12 + (ly.sub ? 11 : 0) + 11 * ly.lines.length })));
  // ---- vertical layout ----
  const dTop = M.top - 1;
  const lastTop = blocks.reduce((m, b) => Math.max(m, b.ly.top), 0);
  const dBot = Math.max(M.toe, lastTop + 2, ...M.marks.map(m => m.d)) + Math.max(3, 0.08 * M.toe);
  const needH = blocks.reduce((s2, b) => s2 + b.h + 6, 0);
  const plotH = Math.max(isIab ? 360 : 400, needH + 10);
  const yT = 20, ppf = plotH / (dBot - dTop), Y = d => yT + (d - dTop) * ppf;
  const H = yT + plotH + 46;
  const els = [];
  // depth axis
  const step = gfxNiceStep(dBot - dTop, 9);
  for (let v = Math.ceil(dTop / step) * step; v <= dBot + 1e-9; v += step) {
    els.push(e("line", { key: "tk" + v, x1: xCol0 - 4, x2: xCol0, y1: Y(v), y2: Y(v), stroke: GFX_MUTED, strokeWidth: 0.8 }));
    els.push(e(GfxText, { key: "tl" + v, x: xCol0 - 6, y: Y(v) + 3, s: fmt(Math.abs(v) < 1e-9 ? 0 : v, step < 1 ? 1 : 0), size: 8.5, fill: GFX_MUTED, anchor: "end" }));
  }
  els.push(e(GfxText, { key: "ax", x: 10, y: Y((dTop + dBot) / 2), s: "depth below grade (ft)", size: 9, fill: GFX_MUTED, anchor: "middle", rot: -90 }));
  // soil columns + band behind the pile
  const visBot = ly => Math.min(ly.bot == null ? dBot : ly.bot, dBot);
  M.cols.forEach((c, ci) => {
    const x0 = xCol0 + ci * (colW + colGap);
    if (c.title) els.push(e(GfxText, { key: "ct" + ci, x: x0 + colW / 2, y: yT - 6, s: c.title, size: 8, fill: GFX_MUTED, anchor: "middle" }));
    c.layers.forEach((ly, li) => {
      const t0 = Math.max(ly.top, 0), t1 = visBot(ly);
      if (!(t1 > t0)) return;
      const tip = gfxPlain(ly.head + (ly.sub ? " — " + ly.sub : "") + "\n" + fmt(ly.top, 1) + " ft to " + (ly.bot == null ? "end of model" : fmt(ly.bot, 1) + " ft") + "\n" + ly.lines.join("\n"));
      els.push(e("rect", { key: "c" + ci + "-" + li, x: x0, y: Y(t0), width: colW, height: Y(t1) - Y(t0), fill: "url(#" + id + "-" + ly.type + ")", stroke: GFX_SOIL[ly.type].ink, strokeWidth: 0.7 }, e("title", null, tip)));
      if (ci === 0) {
        els.push(e("rect", { key: "b" + li, x: colsR, y: Y(t0), width: bandR - colsR, height: Y(t1) - Y(t0), fill: GFX_SOIL[ly.type].fill, opacity: 0.55 }, e("title", null, tip)));
        if (li > 0) els.push(e("line", { key: "bl" + li, x1: colsR, x2: bandR, y1: Y(t0), y2: Y(t0), stroke: GFX_SOIL[ly.type].ink, strokeWidth: 0.6, strokeDasharray: "4 3" }));
      }
    });
  });
  // unsupported zone (p-y springs removed)
  if (M.unsup && M.unsup.to > M.unsup.from) {
    els.push(e("rect", { key: "uz", x: colsR, y: Y(M.unsup.from), width: bandR - colsR, height: Y(M.unsup.to) - Y(M.unsup.from), fill: "url(#" + id + "-void)", opacity: 0.9 }, e("title", null, "Unsupported length below grade: the p-y soil springs are removed over this depth (Module 10 L_u).")));
    els.push(e(GfxText, { key: "uzt", x: colsR + 4, y: Y((M.unsup.from + M.unsup.to) / 2) + 3, s: "no p-y springs (L_u)", size: 8, fill: GFX_MUTED, halo: true }));
  }
  if (M.scour > 0) {
    els.push(e("rect", { key: "sc", x: colsR, y: Y(0), width: bandR - colsR, height: Y(M.scour) - Y(0), fill: "rgba(42,130,201,0.16)", stroke: "#2a82c9", strokeWidth: 0.8, strokeDasharray: "4 3" }, e("title", null, "Scour / exposed depth " + fmt(M.scour, 1) + " ft (Tier 2)")));
    els.push(e(GfxText, { key: "sct", x: bandR - 4, y: Y(M.scour / 2) + 3, s: "scour " + fmt(M.scour, 1) + " ft", size: 8, fill: "#1f6fae", anchor: "end", halo: true }));
  }
  // grade line
  els.push(e("line", { key: "gr", x1: xCol0, x2: bandR, y1: Y(0), y2: Y(0), stroke: GFX_INK, strokeWidth: 1.8 }));
  els.push(e(GfxText, { key: "grt", x: bandR - 3, y: Y(0) + 11, s: "grade", size: 8.5, fill: GFX_INK, anchor: "end", halo: true }));
  // ---- pile ----
  const wC = 8;
  let wMax = wC;
  M.parts.forEach((p, k) => {
    if (p.kind === "abut") {
      els.push(e("rect", { key: "ab", x: xc - 46, y: Y(M.capTop), width: 92, height: Y(M.capBot) - Y(M.capTop), fill: GFX_INK }, e("title", null, "Abutment cap (pile embedded 2 ft)")));
      els.push(e(GfxText, { key: "abt", x: xc, y: Y(M.capTop) + 9.5, s: "ABUTMENT", size: 8, fill: "#fff", anchor: "middle" }));
    } else if (p.kind === "trench") {
      els.push(e("rect", { key: "tr", x: xc - 24, y: Y(p.from), width: 48, height: Y(p.to) - Y(p.from), fill: "url(#" + id + "-stone)", stroke: "#8A8579", strokeWidth: 0.6, strokeDasharray: "3 2" }, e("title", null, "Crushed-stone trench, 3 ft below the cap")));
      els.push(e(GfxText, { key: "trt", x: xc + 27, y: Math.max(Y(p.to) - 3, Y(p.from) + 24), s: "crushed stone", size: 8, fill: GFX_MUTED, halo: true }));
    } else if (p.kind === "cap") {
      els.push(e("rect", { key: "cap", x: xc - 34, y: Y(M.capTop), width: 68, height: Y(M.capBot) - Y(M.capTop), fill: GFX_INK }, e("title", null, "Pile cap (drawn 1.5 ft thick, schematic); pile embedded " + fmt(p.embedIn, 1) + " in")));
      els.push(e(GfxText, { key: "capt", x: xc, y: (Y(M.capTop) + Y(M.capBot)) / 2 + 3, s: "CAP", size: 8, fill: "#fff", anchor: "middle" }));
      if (p.embed > 0) {
        const eb = Math.min(p.embed, M.capBot - M.capTop);
        els.push(e("rect", { key: "emb", x: xc - wC - 1, y: Y(M.capBot - eb), width: 2 * wC + 2, height: Y(M.capBot) - Y(M.capBot - eb), fill: "rgba(201,98,46,0.45)", stroke: GFX_ACC, strokeWidth: 0.8 }, e("title", null, "Cap embedment " + fmt(p.embedIn, 1) + " in")));
        els.push(e(GfxText, { key: "embt", x: xc + 37, y: (Y(M.capBot - eb) + Y(M.capBot)) / 2 + 3, s: "embed " + fmt(p.embedIn, 1) + " in", size: 8, fill: GFX_ACC }));
      }
    } else if (p.kind === "hole") {
      const wH = Math.max(5, Math.min(13, wC * (p.dh / Math.max(I.OD, 0.1))));
      wMax = Math.max(wMax, wH);
      els.push(e("rect", { key: "hole", x: xc - wH, y: Y(p.from), width: 2 * wH, height: Y(p.to) - Y(p.from), fill: "url(#" + id + "-grout)", stroke: GFX_INK, strokeWidth: 0.7 }, e("title", null, "Bond zone: grouted hole d_h = " + fmt(p.dh, 3) + " in, " + fmt(p.from, 1) + " to " + fmt(p.to, 1) + " ft below grade")));
    } else if (p.kind === "casing") {
      els.push(e("rect", { key: "cas", x: xc - wC, y: Y(p.from), width: 2 * wC, height: Y(p.to) - Y(p.from), fill: "url(#" + id + "-steel)", stroke: GFX_INK, strokeWidth: 0.8 }, e("title", null, "Casing OD " + fmt(I.OD, 3) + " in, wall " + fmt(I.tc, 3) + " in (corroded " + fmt(I.tc - (I.corr || 0), 3) + " in); head to casing tip " + fmt(r.geo.L_cased, 1) + " ft")));
    } else if (p.kind === "plunge") {
      if (p.to - p.from > 0.01) els.push(e("rect", { key: "pl", x: xc - wMax - 3, y: Y(p.from), width: 2 * wMax + 6, height: Y(p.to) - Y(p.from), fill: "rgba(201,98,46,0.18)", stroke: GFX_ACC, strokeWidth: 0.9, strokeDasharray: "3 2" }, e("title", null, "Plunge: casing overlaps the top of the bond zone by " + fmt(p.to - p.from, 1) + " ft")));
    } else if (p.kind === "bar") {
      els.push(e("line", { key: "bar", x1: xc, x2: xc, y1: Y(p.from), y2: Y(p.to), stroke: GFX_ACC, strokeWidth: 2 }, e("title", null, "Central bar A_b " + fmt(I.Ab, 2) + " in²")));
    } else if (p.kind === "hpile") {
      const wF = 9;
      wMax = Math.max(wMax, wF);
      const y0 = Y(p.from), y1 = Y(p.to);
      els.push(e("g", { key: "hp" },
        e("title", null, p.label + (isIab ? "" : " — d " + fmt(I.hpD, 2) + " in, b_f " + fmt(I.hpBf, 2) + " in, " + (((pyRes && pyRes.hpAx) || I.hpAxis) === "weak" ? "weak" : "strong") + "-axis bending")),
        e("rect", { x: xc - wF, y: y0, width: 2.4, height: y1 - y0, fill: GFX_INK2 }),
        e("rect", { x: xc + wF - 2.4, y: y0, width: 2.4, height: y1 - y0, fill: GFX_INK2 }),
        e("rect", { x: xc - 0.9, y: y0, width: 1.8, height: y1 - y0, fill: GFX_INK2 }),
        e("rect", { x: xc - wF, y: y1 - 1.6, width: 2 * wF, height: 1.6, fill: GFX_INK2 })));
      els.push(e(GfxText, { key: "hpt", x: xc - wF - 4, y: (y0 + y1) / 2, s: p.label, size: 8, fill: GFX_INK2, anchor: "middle", rot: -90, halo: true }));
    }
  });
  // elevation marks (left of the pile; beside the cap, not over it)
  const hasCap = M.parts.some(p => p.kind === "cap");
  M.marks.forEach((m, k) => {
    const y = Y(m.d), col = m.color || GFX_INK;
    if (m.right) {
      els.push(e("line", { key: "mk" + k, x1: xc - wMax - 4, x2: bandR, y1: y, y2: y, stroke: col, strokeWidth: 0.9, strokeDasharray: "4 3" }));
      els.push(e(GfxText, { key: "mt" + k, x: bandR - 3, y: y + 10, s: m.s, size: 8, fill: col, anchor: "end", halo: true }));
      return;
    }
    els.push(e("line", { key: "mk" + k, x1: m.dash ? colsR : xc - wMax - 14, x2: m.dash ? bandR : xc - wMax - 1, y1: y, y2: y, stroke: col, strokeWidth: 0.9, strokeDasharray: m.dash ? "5 3" : undefined }));
    els.push(e(GfxText, { key: "mt" + k, x: hasCap && y < Y(M.capBot) + 9 ? xc - 38 : xc - wMax - 16, y: y + 3, s: m.s, size: 8.5, fill: col, anchor: "end", halo: true }));
  });
  // dimension lines (right of the pile)
  M.dims.forEach((dm, k) => { const el = gfxVDim(e, "dm" + k, xc + wMax + 14 + dm.col * 17, Y(dm.a), Y(dm.b), dm.s, dm.c); if (el) els.push(el); });
  // layer labels with leaders (collision-free stack)
  const want = blocks.map(b => { const t0 = Math.max(b.ly.top, 0), t1 = visBot(b.ly); return { ...b, mid: Y((t0 + Math.max(t1, t0)) / 2), y: Y(t0) + 2 }; });
  want.sort((a, b2) => a.y - b2.y);
  let cur = yT;
  want.forEach(b => { b.y = Math.max(b.y, cur); cur = b.y + b.h + 6; });
  for (let k = want.length - 1, lim = yT + plotH; k >= 0; k--) { if (want[k].y + want[k].h > lim) want[k].y = lim - want[k].h; lim = want[k].y - 6; }
  want.forEach((b, k) => {
    const ly = b.ly, x0 = xCol0 + b.ci * (colW + colGap);
    const tip = gfxPlain(ly.head + (ly.sub ? " — " + ly.sub : "") + "\n" + ly.lines.join("\n"));
    els.push(e("polyline", { key: "ld" + k, points: (b.ci === 0 ? bandR : x0 + colW) + "," + b.mid + " " + (xL - 4) + "," + (b.y + 4) + " " + (xL - 1) + "," + (b.y + 4), fill: "none", stroke: "#9AA7B4", strokeWidth: 0.7 }));
    const kids = [e("title", { key: "t" }, tip),
      e(GfxText, { key: "h", x: xL, y: b.y + 8, s: ly.head + " · " + fmt(ly.top, 1) + (ly.bot == null ? " ft and below" : "–" + fmt(ly.bot, 1) + " ft"), size: 9.5, weight: 600, fill: GFX_INK })];
    let yy = b.y + 8;
    if (ly.sub) { yy += 11; kids.push(e(GfxText, { key: "s", x: xL, y: yy, s: ly.sub, size: 8.5, fill: GFX_MUTED, italic: true })); }
    ly.lines.forEach((ln, j) => { yy += 11; kids.push(e(GfxText, { key: "l" + j, x: xL, y: yy, s: ln, size: 9, fill: "#334155" })); });
    els.push(e("g", { key: "lb" + k }, kids));
  });
  // legend
  const types = [];
  M.cols.forEach(c => c.layers.forEach(ly => { if (types.indexOf(ly.type) < 0) types.push(ly.type); }));
  let lx = xCol0;
  const ly0 = yT + plotH + 18;
  types.forEach((t, k) => {
    els.push(e("rect", { key: "lg" + k, x: lx, y: ly0 - 8, width: 14, height: 10, fill: "url(#" + id + "-" + t + ")", stroke: GFX_SOIL[t].ink, strokeWidth: 0.6 }));
    els.push(e(GfxText, { key: "lgt" + k, x: lx + 18, y: ly0, s: GFX_SOIL[t].label, size: 8.5, fill: "#334155" }));
    lx += 26 + GFX_SOIL[t].label.length * 5;
  });
  const leg2 = isIab ? [["steel", "H-pile"], ["stone", "crushed stone"]] : isHP ? [["steel", "H-pile"]] : [["steel", "casing"], ["grout", "grout"]];
  leg2.forEach((l, k) => {
    els.push(e("rect", { key: "lq" + k, x: lx, y: ly0 - 8, width: 14, height: 10, fill: "url(#" + id + "-" + l[0] + ")", stroke: GFX_INK, strokeWidth: 0.5 }));
    els.push(e(GfxText, { key: "lqt" + k, x: lx + 18, y: ly0, s: l[1], size: 8.5, fill: "#334155" }));
    lx += 26 + l[1].length * 5;
  });
  if (!isIab && !isHP) { els.push(e("line", { key: "lbar", x1: lx, x2: lx + 14, y1: ly0 - 3, y2: ly0 - 3, stroke: GFX_ACC, strokeWidth: 2 })); els.push(e(GfxText, { key: "lbart", x: lx + 18, y: ly0, s: "bar", size: 8.5, fill: "#334155" })); lx += 44; }
  els.push(e(GfxText, { key: "lsc", x: xCol0, y: ly0 + 15, s: "depth to scale; widths not to scale", size: 8.5, fill: GFX_MUTED, italic: true }));
  if (M.warn) els.push(e(GfxText, { key: "warn", x: colsR + 4, y: yT + 10, s: "⚠ " + M.warn, size: 9, fill: GFX_RED, weight: 600, halo: true }));
  const svg = e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": "Soil profile and pile elevation", style: { display: "block", width: "100%", height: "auto", minWidth: print ? 0 : "430px", maxWidth: print ? "5.6in" : (W * 1.45) + "px", margin: print ? "0 auto" : 0, fontFamily: GFX_FONT } },
    e(GfxPatterns, { id }), els);
  const notes = M.notes.concat(["Layers, depths and properties are the tool's soil layer inputs. No groundwater level is an input; γ is entered per layer (effective unit weight below the water table)."]);
  return e("div", { className: "pd-gfx-fig", "data-pd-gfx": "soil" },
    e("div", { className: print ? "" : "pd-gfx-scroll" }, svg),
    e("div", { className: "pd-gfx-note", style: print ? { fontSize: "7.5px", color: "#475569", marginTop: "3px", lineHeight: 1.4 } : undefined }, notes.map((n, k) => e("div", { key: k }, gfxSub(n)))));
}

/* ---------- 3. p-y curves at selected depths (Figure F-3) ---------- */
const PYD_KEY = "micropile_lrfd_pyCurveDepths_v1";
function readPyDepths() {
  try { const v = JSON.parse(window.localStorage.getItem(PYD_KEY) || "null"); if (Array.isArray(v)) return v.filter(x => typeof x === "number" && isFinite(x)).slice(0, 12); } catch (e) {}
  return null; // null = automatic depths
}
function savePyDepths(v) { try { if (v == null) window.localStorage.removeItem(PYD_KEY); else window.localStorage.setItem(PYD_KEY, JSON.stringify(v)); } catch (e) {} }
/* default depths: mid-depth of each layer within the active lateral zone (top of
   the soil springs to the depth where |M| decays to 5 % of Mmax), the head
   region (one pile width below the top of the springs) and the depth of Mmax */
function gfxAutoDepths(rows, dTop, dBot, headD, zMmax) {
  const out = [];
  rows.forEach((ly, k) => {
    const t = Math.max(ly.topDepth || 0, 0), b = k + 1 < rows.length ? Math.max(rows[k + 1].topDepth || 0, 0) : Infinity;
    const a = Math.max(t, dTop), c = Math.min(b, dBot);
    if (c - a > 0.05) out.push({ d: (a + c) / 2, why: "mid-depth of layer " + (k + 1) + " in the active zone" });
  });
  out.push({ d: headD, why: "head region" });
  if (zMmax != null && isFinite(zMmax) && zMmax >= dTop) out.push({ d: zMmax, why: "depth of M_max" });
  return out;
}
function pyCurveSet(I, pyRes, solved, activeLayers, userDepths) {
  const src = I.lateralSource;
  if (src === "input") return { kind: "na", msg: "Not available — the lateral basis is “Input Mmax (from LPILE)”, so the p-y curves are those of the external LPILE model; this tool does not evaluate them. Select “Nonlinear p-y (built-in)” in Module 02 to plot the curves the built-in solver uses." };
  const rowsAll = gfxSortedLayers(I);
  if (src === "py") {
    if (!pyRes || !pyRes.ok || !pyRes.setup || !pyRes.pNode || !pyRes.records) return { kind: "na", msg: "No converged p-y solution" + (pyRes && pyRes.msg ? " (" + pyRes.msg + ")" : "") + " — curves are shown once the solve converges." };
    const S = pyRes.setup, n = S.nNodes, h = S.L_in / n;
    const nodeD = i => (i * h - S.stick_in) / 12;
    let iTop = 0;
    while (iTop <= n && S.soilAt(iTop * h).model === "none") iTop++;
    if (iTop > n) return { kind: "na", msg: "No soil springs act on the pile." };
    const dTop = nodeD(iTop), dToe = nodeD(n);
    const zd = pyRes.zMomentDecay;
    const dBot = (zd != null && isFinite(zd) && zd > dTop) ? Math.min(zd, dToe) : dToe;
    const rows = rowsAll.length ? rowsAll : [{ topDepth: 0, type: "sand" }];
    const auto = gfxAutoDepths(rows, dTop, dBot, dTop + S.D / 12, pyRes.zMmax);
    const req = userDepths ? userDepths.map(d => ({ d, why: "user depth" })) : auto;
    const seen = {}, curves = [];
    req.slice().sort((a, b) => a.d - b.d).forEach(q => {
      const i = Math.min(Math.max(Math.round((S.stick_in + q.d * 12) / h), iTop), n);
      if (seen[i]) return;
      const z = i * h, s2 = S.soilAt(z);
      if (s2.model === "none" || !s2.prm) return;
      seen[i] = 1;
      const ySigned = pyRes.records[i].defl;
      const yMob = Math.abs(ySigned), pSolver = Math.abs(pyRes.pNode[i]);
      const pOnCurve = Math.abs(pyPofY(s2.model, ySigned, z, s2.prm, S.gPM, S.gYM));
      const ze = pyEffDepth(z, s2.prm);
      const pu = S.gPM * PY[s2.model].pu(ze, s2.prm);
      const cyc = (s2.model === "sand" || s2.model === "clay" || s2.model === "sandapi") ? (s2.prm.cyclic ? "cyclic" : "static") : (I.pyCyclic ? "static (no cyclic form)" : "static");
      curves.push({ i, z, dReq: q.d, d: nodeD(i), why: q.why, model: s2.model, prm: s2.prm, b: s2.prm.D, yMob, pSolver, pOnCurve, ze: ze / 12, pu, ratio: pu > 1e-9 ? pSolver / pu : null, cyc });
    });
    const use = curves.slice(0, 8);
    const ymax = gfxNiceUp(Math.max(2.5 * Math.max(0, ...use.map(c => c.yMob)), 0.1));
    use.forEach(c => {
      const pts = [];
      for (let k = 0; k <= 90; k++) { const yv = ymax * k / 90; pts.push([yv, Math.abs(pyPofY(c.model, yv, c.z, c.prm, S.gPM, S.gYM))]); }
      c.pts = pts;
    });
    return { kind: "py", curves: use, ymax, auto, user: !!userDepths, gPM: S.gPM, gYM: S.gYM, h, dTop, dBot, more: curves.length > use.length };
  }
  // linear (Winkler) basis: the springs are linear, p = E_s(z) y
  if (!solved || !solved.z || !solved.y) return { kind: "na", msg: "No linear solution available." };
  const n = solved.z.length - 1, dz = solved.dz;
  const rows = activeLayers || [{ topDepth: 0, type: I.solverSoil === "cohesionless" ? "sand" : "clay" }];
  const dToe = solved.z[n], dTop = Math.max(solved.z[0], solved.scour || 0, 0);
  const zd = solved.zMomentDecay;
  const dBot = (zd != null && isFinite(zd) && zd > 0) ? Math.min(zd, dToe) : dToe;
  const auto = gfxAutoDepths(rows, dTop, dBot, dTop + pileWidth(I) / 12, solved.zMmax);
  const req = userDepths ? userDepths.map(d => ({ d, why: "user depth" })) : auto;
  const seen = {}, curves = [];
  req.slice().sort((a, b) => a.d - b.d).forEach(q => {
    const i = Math.min(Math.max(Math.round((q.d - solved.z[0]) / dz), 0), n);
    if (seen[i]) return;
    seen[i] = 1;
    const kft = solved.k[i];   // kip/ft per ft of deflection (the solver's k)
    const Es = kft * 1000 / 144;                                     // lb/in per in
    const yMob = Math.abs(solved.y[i]) * 12, pSolver = Es * yMob;
    const isSand = activeLayers ? (function () { let L = activeLayers[0]; for (const t of activeLayers) { if (solved.z[i] >= t.topDepth) L = t; else break; } return L.type === "sand"; })() : I.solverSoil === "cohesionless";
    curves.push({ i, d: solved.z[i], dReq: q.d, why: q.why, model: "linear", Es, kft, yMob, pSolver, pOnCurve: Es * yMob, spring: isSand ? (solved.datum > 0 ? "E_s = n_h·(z − " + fmt(solved.datum, 1) + ")" : "E_s = n_h·z") : "E_s = k_h" });
  });
  const use = curves.slice(0, 8);
  const ymax = gfxNiceUp(Math.max(2.5 * Math.max(0, ...use.map(c => c.yMob)), 0.1));
  use.forEach(c => { c.pts = [[0, 0], [ymax, c.Es * ymax]]; });
  return { kind: "linear", curves: use, ymax, auto, user: !!userDepths, dz, more: curves.length > use.length };
}
/* Figure F-3 chart, Plotly (engineer 2026-10-11: "those new graphs should be
   using plotly"; was a static SVG). Same data as before: the curves and
   mobilised points of pyCurveSet(). On screen it is responsive; in the report
   (print) it is drawn 660 px wide (fits the 7.1 in printable width) and static. */
function PyCurvesChart({ set, print, height }) {
  const curves = set.curves;
  const pmax = gfxNiceUp(1.04 * Math.max(1e-6, ...curves.map(c => Math.max(c.pSolver, ...c.pts.map(p => p[1])))));
  const lbl = c => "z = " + fmt(c.d, 1) + " ft · " + (c.model === "linear" ? "linear" : GFX_SOIL[c.model] ? GFX_SOIL[c.model].label.toLowerCase() : c.model);
  const data = [];
  curves.forEach((c, k) => {
    const col = GFX_COLS[k % GFX_COLS.length];
    data.push({ x: c.pts.map(p => p[0]), y: c.pts.map(p => p[1]), mode: "lines", line: { color: col, width: 2 }, name: lbl(c) + " · p_u " + latFmt(c.pu, 1) + " lb/in · p/p_u " + (c.ratio == null ? "—" : latFmt(c.ratio, 3)),
      hovertemplate: "z = " + fmt(c.d, 2) + " ft<br>y = %{x:.4f} in<br>p = %{y:.2f} lb/in<extra></extra>" });
    data.push({ x: [Math.min(c.yMob, set.ymax)], y: [c.pSolver], mode: "markers", marker: { color: col, size: 9, line: { color: "#fff", width: 1.5 } }, name: "mobilised, z = " + fmt(c.d, 1) + " ft", showlegend: false,
      hovertemplate: "Mobilised at z = " + fmt(c.d, 2) + " ft<br>y = " + fmt(c.yMob, 4) + " in<br>p = " + fmt(c.pSolver, 2) + " lb/in<extra></extra>" });
  });
  const H = height || (print ? 330 : 440);
  const ax = (t, r) => ({ title: { text: t, font: { size: print ? 10 : 11 } }, range: r, gridcolor: C.grid, zeroline: false, linecolor: C.blueprint, ticks: "outside", tickcolor: C.blueprint, mirror: true, automargin: true });
  const layout = baseLayout({ height: H, width: print ? 660 : undefined, autosize: !print, hovermode: "closest", hoverlabel: { font: { family: PLOT_FONT, size: 11 } },
    margin: print ? { l: 58, r: 8, t: 8, b: 40 } : { l: 58, r: 14, t: 10, b: 46 },
    showlegend: true,
    legend: { orientation: "h", x: 0, y: print ? -0.2 : -0.16, yanchor: "top", entrywidth: print ? 0.5 : 1, entrywidthmode: "fraction", tracegroupgap: 0, font: { size: print ? 9 : 10, family: PLOT_FONT } },
    xaxis: ax("y — pile deflection (in)", [0, set.ymax]), yaxis: ax("p — soil resistance (lb/in)", [0, pmax]) });
  return React.createElement(Plot, { data, layout, height: H, config: print ? { staticPlot: true, responsive: false } : undefined });
}
function PyCurvesFig({ I, pyRes, solved, activeLayers, depths, setDepths, print }) {
  const e = React.createElement;
  const [txt, setTxt] = React.useState("");
  const set = React.useMemo(() => {
    try { return pyCurveSet(I, pyRes, solved, activeLayers, depths); } catch (err) { return { kind: "na", msg: "Curves could not be drawn: " + err.message }; }
  }, [I.lateralSource, I.pyCyclic, I.solverSoil, I.solverNh, I.solverKh, I.pileType, I.OD, I.hpD, I.hpBf, I.hpAxis, JSON.stringify(I.soilLayers), pyRes, solved, activeLayers, JSON.stringify(depths)]);
  const cap = { fontSize: "7.5px", color: "#475569", marginTop: "3px", lineHeight: 1.4 };
  if (set.kind === "na") return e("div", { className: "pd-gfx-fig", "data-pd-gfx": "py" }, e("div", { className: print ? "" : "pd-gfx-note", style: print ? cap : undefined }, set.msg));
  const lin = set.kind === "linear";
  const shown = set.curves.map(c => c.d);
  const commit = list => { const v = list.filter(x => isFinite(x) && x >= 0).sort((a, b) => a - b).slice(0, 12); setDepths(v); savePyDepths(v); };
  const editor = print ? null : e("div", { className: "pd-pyd no-print" },
    e("span", { className: "pd-pyd-lbl" }, set.user ? "Depths (ft below grade, yours):" : "Depths (ft below grade, automatic):"),
    shown.map((d, k) => e("button", { key: k, type: "button", className: "pd-pyd-chip", title: "Remove this depth", onClick: () => commit((set.user ? depths : shown).filter((x, j) => (set.user ? Math.abs(x - set.curves[k].dReq) > 1e-9 : j !== k))) },
      e("span", { className: "pd-pyd-sw", style: { background: GFX_COLS[k % GFX_COLS.length] } }), fmt(d, 1), " ×")),
    e("input", { type: "number", step: "0.5", min: 0, value: txt, placeholder: "depth", "aria-label": "Add a p-y curve depth, ft below grade", className: "pd-pyd-in", onChange: ev => setTxt(ev.target.value),
      onKeyDown: ev => { if (ev.key === "Enter") { const v = parseFloat(txt); if (isFinite(v)) { commit((set.user ? depths : shown).concat([v])); setTxt(""); } } } }),
    e("button", { type: "button", className: "pd-pyd-btn", onClick: () => { const v = parseFloat(txt); if (isFinite(v)) { commit((set.user ? depths : shown).concat([v])); setTxt(""); } } }, "Add"),
    set.user && e("button", { type: "button", className: "pd-pyd-btn", onClick: () => { setDepths(null); savePyDepths(null); } }, "Automatic depths"));
  const th = { padding: "2px 5px", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" };
  const td = { padding: "1.5px 5px", textAlign: "right", fontFamily: "monospace", whiteSpace: "nowrap" };
  const head = lin ? ["", "depth (ft)", "spring", "E_s (lb/in²)", "y (in)", "p (lb/in)"]
    : ["", "depth (ft)", "p-y model", "b (in)", "z_e (ft)", "f_m·p_u (lb/in)", "y (in)", "p (lb/in)", "p / p_u", "|p − p(y)|"];
  const table = e("table", { className: "pd-gfx-tbl", style: { borderCollapse: "collapse", width: "100%", fontSize: print ? "8px" : "10.5px", marginTop: "4px" } },
    e("thead", null, e("tr", null, head.map((h2, k) => e("th", { key: k, style: k === 2 ? { ...th, textAlign: "left" } : th }, gfxSub(h2))))),
    e("tbody", null, set.curves.map((c, k) => e("tr", { key: k, style: { borderTop: "1px solid #E4E7EB" } },
      e("td", { style: td }, e("span", { style: { display: "inline-block", width: "10px", height: "10px", borderRadius: "50%", background: GFX_COLS[k % GFX_COLS.length], verticalAlign: "middle" } })),
      e("td", { style: td, title: c.why + (Math.abs(c.d - c.dReq) > 0.005 ? "; requested " + fmt(c.dReq, 2) + " ft, nearest solver node" : "") }, fmt(c.d, 2)),
      lin ? [e("td", { key: "a", style: { ...td, textAlign: "left", fontFamily: "inherit" } }, gfxSub(c.spring)), e("td", { key: "b", style: td }, fmt(c.Es, 1)), e("td", { key: "c", style: td }, fmt(c.yMob, 4)), e("td", { key: "d", style: td }, fmt(c.pSolver, 2))]
        : [e("td", { key: "a", style: { ...td, textAlign: "left", fontFamily: "inherit" } }, (GFX_PY_MODEL[c.model] || c.model) + ", " + c.cyc),
          e("td", { key: "b", style: td }, fmt(c.b, 2)), e("td", { key: "c", style: td }, fmt(c.ze, 2)), e("td", { key: "d", style: td }, fmt(c.pu, 1)),
          e("td", { key: "e", style: td }, fmt(c.yMob, 4)), e("td", { key: "f", style: td }, fmt(c.pSolver, 2)), e("td", { key: "g", style: td }, c.ratio == null ? "—" : fmt(c.ratio, 3)),
          e("td", { key: "h", style: td }, Math.abs(c.pSolver - c.pOnCurve) < 5e-4 ? "0" : Math.abs(c.pSolver - c.pOnCurve).toExponential(1))]))));
  const notes = lin
    ? ["Linear (Winkler) basis: the springs are straight lines p = E_s·y with E_s = n_h·z (sand) or k_h (clay) per layer, read with the solver's own subgradeAt(); node spacing " + fmt(set.dz, 3) + " ft. ● = deflection of the linear solution at that depth (active case).",
       "There are no nonlinear p-y curves on this basis; select “Nonlinear p-y (built-in)” to see them."]
    : ["Curves are the solver's own springs: pyPofY() with the same soil records, Georgiadis equivalent depth z_e, pile width b" + (I.pileType === "hpile" ? " (H-pile: b_f for strong-axis, d for weak-axis bending)" : " (d_h below the casing tip where entered)") + " and multipliers, p = f_m·p(y/f_y) with f_m = " + fmt(set.gPM, 2) + ", f_y = " + fmt(set.gYM, 2) + ". " + (pyRes && pyRes.pmAuto ? "Group p-multipliers applied per row (Module 11): these are the curves of the governing row " + pyRes.pmAuto.govRow + " (f_m = row f_m " + fmt(pyRes.pmAuto.govFm, 2) + " × modifier " + fmt(pyRes.pmAuto.mod, 2) + ")." : "Group row factors (Module 11) reach the solver only through f_m (the p-multiplier input) unless “Apply group p-multipliers automatically (per row)” is on."),
       "● = point mobilised under the active load case: y from the solution at the solver node nearest each depth (node spacing " + fmt(set.h, 2) + " in) and p = the reaction the solver applied (E_s·y, the secant stiffness times y); |p − p(y)| shows it lies on its curve (round-off only). " + (set.curves.some(c => Math.abs(c.pSolver - c.pOnCurve) > 1e-6 * Math.max(1, c.pOnCurve)) ? "At " + set.curves.filter(c => Math.abs(c.pSolver - c.pOnCurve) > 1e-6 * Math.max(1, c.pOnCurve)).map(c => fmt(c.d, 1) + " ft").join(", ") + " the deflection is below 0.001·y_50 (clay), where the solver linearises the p-y curve, so the ● lies below the curve. " : "") + (I.pyCyclic ? "Cyclic loading selected: cyclic forms apply to sand and soft clay; stiff clay and weak rock have no cyclic form in the tool." : "Static loading.") + "" + (set.curves.some(c => c.model === "weakrock") ? " Weak rock values are plotted as the solver uses them (uncalibrated model)." : ""),
       set.user ? "Depths: your list (saved in this browser)." : "Automatic depths: mid-depth of each layer between the top of the springs (" + fmt(set.dTop, 1) + " ft) and the depth where M decays to 5 % of M_max (" + fmt(set.dBot, 1) + " ft), the head region (one pile width below the top of the springs) and the depth of M_max."];
  if (set.more) notes.push("Only the first 8 depths are drawn.");
  return e("div", { className: "pd-gfx-fig", "data-pd-gfx": "py" },
    editor,
    e("div", { "data-pd-gfx": "pychart" }, e(PyCurvesChart, { set, print })),
    e("div", { className: print ? "" : "pd-gfx-scroll" }, table),
    e("div", { className: print ? "" : "pd-gfx-note", style: print ? cap : undefined }, notes.map((n, k) => e("div", { key: k }, gfxSub(n)))));
}

/* ---------- 5. pile cross-sections ---------- */
function gfxHDim(e, key, xa, xb, y, label, color, ext) {
  const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
  return e("g", { key },
    ext ? e("line", { x1: x0, x2: x0, y1: ext, y2: y + (ext < y ? 3 : -3), stroke: color, strokeWidth: 0.5 }) : null,
    ext ? e("line", { x1: x1, x2: x1, y1: ext, y2: y + (ext < y ? 3 : -3), stroke: color, strokeWidth: 0.5 }) : null,
    e("line", { x1: x0, x2: x1, y1: y, y2: y, stroke: color, strokeWidth: 0.9 }),
    e("path", { d: "M" + x0 + "," + y + " l5,-2.5 v5 z M" + x1 + "," + y + " l-5,-2.5 v5 z", fill: color }),
    e(GfxText, { x: (x0 + x1) / 2, y: y - 4, s: label, size: 9, fill: color, anchor: "middle", halo: true }));
}
function gfxCallout(e, key, xa, ya, xb, yb, lines, color) {
  return e("g", { key },
    e("polyline", { points: xa + "," + ya + " " + xb + "," + yb + " " + (xb + 6) + "," + yb, fill: "none", stroke: color || GFX_MUTED, strokeWidth: 0.7 }),
    e("circle", { cx: xa, cy: ya, r: 1.6, fill: color || GFX_MUTED }),
    lines.map((ln, k) => e(GfxText, { key: k, x: xb + 9, y: yb + 3 + k * 11, s: ln, size: 9, fill: k ? GFX_MUTED : GFX_INK, halo: true })));
}
function gfxPropTable(rows, print) {
  const e = React.createElement;
  return e("table", { className: "pd-gfx-tbl", style: { borderCollapse: "collapse", width: "100%", fontSize: print ? "8px" : "10.5px", marginTop: "2px" } },
    e("tbody", null, rows.filter(Boolean).map((rw, k) => e("tr", { key: k, style: { borderTop: k ? "1px solid #E4E7EB" : "none" } },
      e("td", { style: { padding: "1.5px 4px", color: "#475569" } }, gfxSub(rw[0])),
      e("td", { style: { padding: "1.5px 4px", textAlign: "right", fontFamily: "monospace", whiteSpace: "nowrap", color: GFX_INK } }, gfxSub(rw[1]))))));
}
function PileSectionsFig({ I, r, pyRes, ei, print }) {
  const e = React.createElement;
  const id = useGfxId("xs");
  const panel = (title, svg, rows, note) => e("div", { className: "pd-xs-panel", style: print ? { breakInside: "avoid" } : undefined },
    e("div", { className: "pd-xs-title", style: print ? { fontSize: "8.5px", fontWeight: 700, color: GFX_INK, marginBottom: "2px" } : undefined }, title),
    svg, gfxPropTable(rows, print),
    note ? e("div", { className: print ? "" : "pd-gfx-note", style: print ? { fontSize: "7.5px", color: "#475569", marginTop: "2px" } : undefined }, gfxSub(note)) : null);
  const svgStyle = { display: "block", width: "100%", height: "auto", maxWidth: print ? "3.3in" : "340px", fontFamily: GFX_FONT };
  if (I.pileType === "hpile") {
    // F58 (O28): with a section loss the outline / analysis rows stay nominal and the corroded check values are listed
    const hs = r.hpileStruct, hc = hs && hs.corr, hp = (hs && !hc) ? hs.hp : hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
    const strong = ((pyRes && pyRes.hpAx) || I.hpAxis) !== "weak";   // F39: the displayed solve's axis
    const W = 340, H = 300, cx = 132, cy = 152, k = 190 / Math.max(hp.d, hp.bf, 0.1);
    const hd = hp.d * k / 2, hb = hp.bf * k / 2, tf = hp.tf * k, tw = hp.tw * k;
    const steel = "url(#" + id + "-steel)";
    const els = [e(GfxPatterns, { key: "p", id }),
      e("rect", { key: "f1", x: cx - hb, y: cy - hd, width: 2 * hb, height: tf, fill: steel, stroke: GFX_INK, strokeWidth: 0.9 }),
      e("rect", { key: "f2", x: cx - hb, y: cy + hd - tf, width: 2 * hb, height: tf, fill: steel, stroke: GFX_INK, strokeWidth: 0.9 }),
      e("rect", { key: "w", x: cx - tw / 2, y: cy - hd + tf, width: tw, height: 2 * hd - 2 * tf, fill: steel, stroke: GFX_INK, strokeWidth: 0.9 }),
      e("title", { key: "tt" }, "HP " + fmt(hp.d, 2) + " × " + fmt(hp.bf, 2) + ": t_f " + fmt(hp.tf, 3) + " in, t_w " + fmt(hp.tw, 3) + " in (nominal)"),
      // axes: bending axis heavy dashed, the other light
      e("line", { key: "ax", x1: cx - hb - 14, x2: cx + hb + 14, y1: cy, y2: cy, stroke: strong ? GFX_ACC : "#B8C2CC", strokeWidth: strong ? 1.3 : 0.7, strokeDasharray: "7 3 2 3" }),
      e("line", { key: "ay", x1: cx, x2: cx, y1: cy - hd - 12, y2: cy + hd + 12, stroke: strong ? "#B8C2CC" : GFX_ACC, strokeWidth: strong ? 0.7 : 1.3, strokeDasharray: "7 3 2 3" }),
      e(GfxText, { key: "axl", x: cx + hb + 16, y: cy + 3, s: "x", size: 9.5, weight: 600, fill: strong ? GFX_ACC : GFX_MUTED }),
      e(GfxText, { key: "ayl", x: cx + 4, y: cy - hd - 14, s: "y", size: 9.5, weight: 600, fill: strong ? GFX_MUTED : GFX_ACC }),
      gfxHDim(e, "dbf", cx - hb, cx + hb, cy - hd - 26, "b_f = " + fmt(hp.bf, 2) + " in", GFX_INK2, cy - hd - 2),
      gfxVDim(e, "dd", cx - hb - 22, cy - hd, cy + hd, "d = " + fmt(hp.d, 2) + " in", GFX_INK2),
      gfxCallout(e, "ctf", cx + hb * 0.6, cy - hd + tf / 2, cx + hb + 22, cy - hd + 18, ["t_f = " + fmt(hp.tf, 3) + " in"], GFX_INK),
      gfxCallout(e, "ctw", cx + tw / 2, cy + hd * 0.45, cx + hb + 22, cy + hd * 0.45, ["t_w = " + fmt(hp.tw, 3) + " in", "h_w = " + fmt(hp.hw, 2) + " in"], GFX_INK),
      e(GfxText, { key: "bax", x: 6, y: H - 8, s: "Bending axis used: " + (strong ? "strong (x–x)" : "weak (y–y)") + " — lateral load " + (strong ? "parallel to the web" : "parallel to the flanges"), size: 9, fill: GFX_ACC, weight: 600 })];
    const svg = e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": "H-pile cross-section", style: svgStyle }, els);
    const rows = [["Section", "HP " + fmt(hp.d, 2) + " × " + fmt(hp.bf, 2) + " (" + (I.hpGrade || "") + ")"], ["Gross area A_g", fmt(hp.A, 2) + " in²"],
      hc ? ["After section loss (checks)", fmt(hc.d, 3) + " × " + fmt(hc.bf, 3) + ", t_f " + fmt(hc.tf, 3) + ", t_w " + fmt(hc.tw, 3) + " in"] : null,
      hc ? ["A_g / S, governing axis (checks)", fmt(hs.Ag, 2) + " in², " + fmt(hs.S_sel, 1) + " in³"] : null,
      hs && Math.abs(hs.Aeff - hs.Ag) > 1e-9 ? ["Effective area A_eff (slender" + (hc ? ", after section loss" : "") + ")", fmt(hs.Aeff, 2) + " in²"] : null,
      ["I_x / I_y", fmt(hp.Ix, 1) + " / " + fmt(hp.Iy, 1) + " in⁴"], ["S_x / S_y", fmt(hp.Sx, 1) + " / " + fmt(hp.Sy, 1) + " in³"],
      ["Z_x / Z_y (reference)", fmt(hp.Zx, 1) + " / " + fmt(hp.Zy, 1) + " in³"], ["r_x / r_y", fmt(hp.rx, 2) + " / " + fmt(hp.ry, 2) + " in"],
      ["Governing axis: I, S", fmt(strong ? hp.Ix : hp.Iy, 1) + " in⁴, " + fmt(strong ? hp.Sx : hp.Sy, 1) + " in³"],
      ["EI to the p-y solver", fmt((I.E || 29000) * (strong ? hp.Ix : hp.Iy) / 1000, 0) + "k kip·in²"],
      ["p-y bearing width", fmt(strong ? hp.bf : hp.d, 2) + " in (" + (strong ? "b_f" : "d") + ")"]];
    return e("div", { className: "pd-gfx-fig", "data-pd-gfx": "xs" },
      e("div", { className: "pd-xs-grid" }, panel("H-pile section (to scale)", svg, rows,
        hc ? "Outline and properties are nominal (the p-y analysis uses them). Section loss " + fmt(hc.loss, 4) + " in per exposed face, " + fmt(hc.top, 1) + "–" + fmt(hc.bot, 1) + " ft below the head: d, b_f, t_f, t_w each − 2 × loss; the structural checks use the values marked (checks). Fillets neglected, as in the property calculation (Module G)."
          : "No section loss is entered (Pile Section panel, section loss / face = 0): the outline and every property are nominal. Fillets neglected, as in the property calculation (Module G).")));
  }
  // ---- micropile: cased and uncased (bond zone) sections, one scale ----
  const ax = r.axial, OD = I.OD, ODr = ax.OD_r, ID = ax.ID, dh = r.geo.dh, db = ax.barDia;
  const W = 340, H = 268, cx = 112, cy = 132;
  const k = 168 / Math.max(OD, dh, 0.1);
  const R = OD * k / 2, Rr = ODr * k / 2, Ri = ID * k / 2, Rb = db * k / 2, Rh = dh * k / 2;
  const corr = (I.corr || 0) > 0;
  const casedEls = [e(GfxPatterns, { key: "p", id }),
    corr ? e("circle", { key: "co", cx, cy, r: R, fill: "url(#" + id + "-corr)", stroke: GFX_ACC, strokeWidth: 0.8, strokeDasharray: "4 2" }, e("title", null, "Corrosion allowance " + fmt(I.corr, 4) + " in (outside face): nominal OD " + fmt(OD, 3) + " in")) : null,
    e("circle", { key: "st", cx, cy, r: Rr, fill: "url(#" + id + "-steel)", stroke: GFX_INK, strokeWidth: 0.9 }, e("title", null, "Casing (corroded): OD_r " + fmt(ODr, 3) + " in, t_r " + fmt(ax.tc_r, 3) + " in")),
    e("circle", { key: "gr", cx, cy, r: Ri, fill: "url(#" + id + "-grout)", stroke: GFX_INK, strokeWidth: 0.7 }, e("title", null, "Grout core: ID " + fmt(ID, 3) + " in, f′c " + fmt(I.fcGrout, 0) + " psi")),
    e("circle", { key: "bar", cx, cy, r: Math.max(Rb, 1.5), fill: GFX_ACC, stroke: "#7a3a18", strokeWidth: 0.8 }, e("title", null, "Bar A_b " + fmt(ax.Ab, 2) + " in² (equivalent Ø " + fmt(db, 3) + " in)")),
    gfxHDim(e, "dod", cx - R, cx + R, cy - R - 16, "OD = " + fmt(OD, 3) + " in", GFX_INK2, cy - 2),
    gfxHDim(e, "did", cx - Ri, cx + Ri, cy + Ri * 0.55, "ID = " + fmt(ID, 3) + " in", GFX_INK2, null),
    gfxCallout(e, "cst", cx + Rr * 0.72 - 1, cy - Rr * 0.72 + 1, cx + R + 16, cy - R * 0.78, ["t = " + fmt(I.tc, 3) + " in nominal", "t_r = " + fmt(ax.tc_r, 3) + " in corroded"], GFX_INK),
    corr ? gfxCallout(e, "cco", cx + (R + Rr) / 2 * 0.94, cy - (R + Rr) / 2 * 0.34, cx + R + 16, cy - R * 0.2, ["corrosion " + fmt(I.corr, 4) + " in", "OD_r = " + fmt(ODr, 3) + " in"], GFX_ACC) : null,
    gfxCallout(e, "cgr", cx + Ri * 0.45, cy + Ri * 0.05, cx + R + 16, cy + R * 0.42, ["grout, f′c " + fmt(I.fcGrout, 0) + " psi"], GFX_INK),
    gfxCallout(e, "cbr", cx + Math.max(Rb, 1.5) * 0.7, cy - Math.max(Rb, 1.5) * 0.7, cx + R + 16, cy + R * 0.8, ["bar A_b = " + fmt(ax.Ab, 2) + " in²", "Ø_eq = " + fmt(db, 3) + " in"], GFX_ACC)];
  const casedSvg = e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": "Cased micropile section", style: svgStyle }, casedEls);
  const unEls = [e(GfxPatterns, { key: "p", id: id + "u" }),
    e("circle", { key: "h", cx, cy, r: Rh, fill: "url(#" + id + "u-grout)", stroke: GFX_INK, strokeWidth: 0.9 }, e("title", null, "Grouted hole d_h " + fmt(dh, 3) + " in (bond zone, no casing)")),
    e("circle", { key: "bar", cx, cy, r: Math.max(Rb, 1.5), fill: GFX_ACC, stroke: "#7a3a18", strokeWidth: 0.8 }, e("title", null, "Bar A_b " + fmt(ax.Ab, 2) + " in²")),
    gfxHDim(e, "ddh", cx - Rh, cx + Rh, cy - Math.max(R, Rh) - 16, "d_h = " + fmt(dh, 3) + " in", GFX_INK2, cy - 2),
    gfxCallout(e, "cgr", cx + Rh * 0.5, cy + Rh * 0.3, cx + Math.max(R, Rh) + 16, cy + Rh * 0.42, ["grout, f′c " + fmt(I.fcGrout, 0) + " psi"], GFX_INK),
    gfxCallout(e, "cbr", cx + Math.max(Rb, 1.5) * 0.7, cy - Math.max(Rb, 1.5) * 0.7, cx + Math.max(R, Rh) + 16, cy - Rh * 0.5, ["bar A_b = " + fmt(ax.Ab, 2) + " in²", "Ø_eq = " + fmt(db, 3) + " in"], GFX_ACC)];
  const unSvg = e("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": "Uncased bond-zone section", style: svgStyle }, unEls);
  const py = pyRes && pyRes.ok ? pyRes : null;
  const casedRows = [["Casing OD / wall t (nominal)", fmt(OD, 3) + " / " + fmt(I.tc, 3) + " in"], ["Corrosion allowance (outside)", fmt(I.corr || 0, 4) + " in"],
    ["OD_r / t_r (corroded)", fmt(ODr, 3) + " / " + fmt(ax.tc_r, 3) + " in"], ["ID (grout core)", fmt(ID, 3) + " in"],
    ["A_cas (corroded casing)", fmt(ax.Acas, 2) + " in²"], ["A_g (grout, cased)", fmt(ax.Ag_cas, 2) + " in²"], ["A_b (bar)", fmt(ax.Ab, 2) + " in²"],
    ["I_cas (corroded casing)", fmt(r.comb.Icas, 1) + " in⁴"], ["S_j / Z_j (threaded joint, Module 04)", fmt(r.flex.Sj, 2) + " / " + fmt(r.flex.Zj, 2) + " in³"],
    ei && ei.EI != null ? ["EI casing only", fmt(ei.EI / 1000, 0) + "k kip·in²"] : null,
    py && py.EIcased_used != null ? ["EI used by the p-y solver (cased)", fmt(py.EIcased_used / 1000, 0) + "k kip·in²"] : null];
  const unRows = [["Drilled hole d_h", fmt(dh, 3) + " in" + (I.dhBondSeparate && I.dhBond > 0 ? " (entered)" : " (= casing OD)")],
    ["A_g (grout, uncased)", fmt(ax.Ag_ucas, 2) + " in²"], ["A_b (bar)", fmt(ax.Ab, 2) + " in²"], ["Bar Ø_eq = 2√(A_b/π)", fmt(db, 3) + " in"],
    ei && ei.EI_uncased_kipin2 != null ? ["EI uncased (grout + bar)", fmt(ei.EI_uncased_kipin2 / 1000, 0) + "k kip·in²"] : null];
  return e("div", { className: "pd-gfx-fig", "data-pd-gfx": "xs" },
    e("div", { className: "pd-xs-grid" },
      panel("Cased section — head to casing tip (" + fmt(r.geo.casingTip, 1) + " ft below head)", casedSvg, casedRows, "Corrosion is taken off the outside face (OD_r = OD − 2·corrosion; ID unchanged), as in the property calculation. Centralisers and couplers are not modelled."),
      panel("Uncased bond zone — below the casing tip", unSvg, unRows, "Same scale as the cased section. The tool uses an equivalent round bar of area A_b.")));
}
