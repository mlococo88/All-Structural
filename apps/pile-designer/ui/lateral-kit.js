/* apps/pile-designer/ui/lateral-kit.js — lateral values, marks and keys of the graphs; the to-scale elevation. */
function grpRows(r, I) {
  if (!r.group || !r.group.enable) return [];
  const out = [];
  if (r.group.phiPn_geo_group != null) out.push(["Group axial (per pile)", r.group.phiPn_geo_group, r.group.dem1, r.group.geoGroup_pass, (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? "AASHTO 10.7.3.9" : "FHWA"]);   // PDUI: was only in the module and the report
  if (r.group.block_pass !== undefined && r.group.blockComputed !== false) out.push(["Group block", r.group.phiGroupBond, r.group.groupDemand, r.group.block_pass, (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? "AASHTO 10.7.3.9" : "FHWA"]);
  if (r.group.upl) out.push(["Group uplift", r.group.upl.phiR, r.group.upl.demand, r.group.upl.pass, r.group.upl.hp ? "AASHTO 10.7.3.11" : "AASHTO 10.9.3.8"]);   // PDHU; PDGB: the micropile's row too (it was only in Module 11 and the reports)
  return out;
}

/* ---- F26 part b: key values on the lateral graphs (display only) ----
   Engineer 2026-10-11: "the graphs should show more info, maybe max/mins" and
   "maybe we add a depth to fixity indicator on the graphs as well". Every
   number is read from pyRes / r / the inputs, or is a simple extraction from
   the solver's own arrays (max / min and their depth; sign changes found by
   linear interpolation between solver nodes). No new engineering quantity. */
/* display precision for the lateral-graph labels and strips: rounded to d decimals,
   never exponent notation; a value that rounds to zero (e.g. a toe deflection of
   1e-11 in) shows as 0 (no "-0"). Display only. */
function latFmt(x, d = 2) {
  if (x === null || x === undefined || isNaN(x)) return "—";
  if (!isFinite(x)) return "∞";
  const r = Number(x.toFixed(d));
  return pdNF(d).format(r === 0 ? 0 : r);
}
function latZeros(z, v) {
  const out = [];
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1], b = v[i];
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) out.push(z[i - 1] + (z[i] - z[i - 1]) * a / (a - b));
  }
  return out;
}
/* F26 d (engineer 2026-10-11: "yes add it, make sure it [is] labeled with a AASHTO reference
   as well"): the Davisson & Robinson (1965) depth to fixity on the lateral graphs, ALWAYS
   (not only with Module 10 enabled). No new calculation: the value Module 10 computes
   (r.buckling.Lf_davisson = davissonMult x davissonChar, 1.8 T sand / 1.4 R clay, top-layer
   n_h / k_h, section-aware EI). Module 10 measures L_f below the bottom of the unsupported
   length L_u (L_u from the pile head, floored at the stickup: L_e = L_u + L_f), so the depth
   below grade is L_u + L_f - s (s = head height above grade, ft). It does not depend on the
   p-y solve. Returns null when Module 10 has no value. */
const LAT_DAV_REF = "AASHTO LRFD 10th Ed. Art. 10.7.3.13.4, Eqs. C10.7.3.13.4-1 / -2";
function latDavisson(r, s) {
  const b = r && r.buckling;
  if (!b || !(b.Lf_davisson > 0) || !isFinite(b.Lf_davisson)) return null;
  const sym = b.bklSoilIsSand ? "T" : "R", m = b.davissonMult, Lf = b.Lf_davisson;
  const Lu = b.Lu_free || 0, st = s || 0, z = Lu + Lf - st;
  const form = b.bklSoilIsSand ? "T = (EI/n_h)^(1/5)" : "R = (EI/k_h)^(1/4)";
  const basis = (b.bklSoilIsSand ? "n_h = " : "k_h = ") + latFmt(b.bklStiff, 0) + (b.bklSoilIsSand ? " kip/ft\u00b3" : " kip/ft\u00b2")   /* PDA-D11 */ + " (" + (b.bklSoilSrc || "") + "), EI = " + latFmt((b.EI_dav || b.EI_bkl) / 1e6, 2) + "\u00d710\u2076 kip\u00b7in\u00b2 (" + (b.isHPile ? "H-pile section, weak axis I_w" : "casing") + ", Module 10)";   // PDA-D1
  const datum = Math.abs(z - Lf) < 1e-9 ? "measured from grade (no unsupported length below grade)"
    : "L_f measured below the bottom of the unsupported length L_u = " + latFmt(Lu, 1) + " ft from the head (Module 10), so " + latFmt(z, 1) + " ft below grade";
  const eqs = "z_f = " + latFmt(m, 1) + sym + " = " + latFmt(m, 1) + " \u00d7 " + latFmt(b.davissonChar, 2) + " = " + latFmt(Lf, 1) + " ft";
  return { k: "dav", z, col: "#0f766e", dash: "solid",
    name: "Davisson fixity " + latFmt(z, 1) + " ft (AASHTO C10.7.3.13.4)",
    short: "Davisson z_f " + latFmt(z, 1) + " ft",
    lbl: "Davisson & Robinson (1965) depth to fixity " + eqs + ", " + form + "; " + basis + "; " + datum + ". " + LAT_DAV_REF + ". Independent of the p-y solve.",
    keyVal: eqs + ", " + form + "; " + datum + " (Module 10 value; " + LAT_DAV_REF + ")" };
}
function latKV(I, r, pyRes, actType) {
  if (!pyRes || !pyRes.ok || !pyRes.records || pyRes.records.length < 3) return null;
  const s = pyRes.setup ? pyRes.setup.stick_in / 12 : (I.solverFree || 0);
  const rec = pyRes.records, n = rec.length;
  const z = rec.map(q => q.depth - s), y = rec.map(q => q.defl), M = rec.map(q => q.mom), V = rec.map(q => q.shear);
  const at = (a, i) => ({ v: a[i], z: z[i], i });
  const iMax = a => a.reduce((k, v, i) => v > a[k] ? i : k, 0), iMin = a => a.reduce((k, v, i) => v < a[k] ? i : k, 0);
  const isHP = I.pileType === "hpile";
  const K = { s, z, y, M, V, isHP, zTop: z[0], zBot: z[n - 1] };
  K.y0 = pyRes.headDefl_in; K.yToe = y[n - 1];
  K.yMax = at(y, iMax(y)); K.yMin = at(y, iMin(y));
  const yz = latZeros(z, y); K.yZero = yz.length ? yz[0] : null;
  const lim = I.deflLimit || 1;   // as the case envelope's service check (runAllCases)
  K.svc = { lim, active: actType === "service", ok: Math.abs(K.y0) <= lim };
  K.Mpos = at(M, iMax(M)); K.Mneg = at(M, iMin(M));
  K.Mmax = pyRes.Mmax_kft; K.zMmax = pyRes.zMmax;
  K.Mzeros = Array.isArray(pyRes.mzCrossings) ? pyRes.mzCrossings.slice() : [];
  K.Vpos = at(V, iMax(V)); K.Vneg = at(V, iMin(V));
  K.cap = []; K.Vcap = null; K.tip = null;
  if (isHP) {
    if (r && r.hpileStruct) {
      K.cap.push({ v: r.hpileStruct.phiMn, z0: K.zTop, z1: K.zBot, lbl: "φM_n (Module 04)", short: "φMn" });
      K.Vcap = { v: r.hpileStruct.phiVn, lbl: "φV_n (Module 07)" };
    }
  } else if (r && r.flex && r.geo) {
    K.tip = r.geo.casingTip - s;
    K.Mtip = pyRes.Mtip_kft;
    K.cap.push({ v: r.flex.phiMn, z0: K.zTop, z1: Math.min(K.tip, K.zBot), lbl: "φM_n cased (Module 04)", short: "φMn cased" });
    if (r.geoChecks && K.tip < K.zBot) K.cap.push({ v: r.geoChecks.phiMn_uncased, z0: K.tip, z1: K.zBot, lbl: "φM_n uncased (Module G)", short: "φMn uncased", dp: 2 });
  }
  // depth to fixity: the depths the tool already computes, each with its definition and source
  // F26 d: Davisson & Robinson first (the PRIMARY line); z_fix, 5 % decay and the Module 10
  // buckling line (only when Module 10 is on and its method is not Davisson) are secondary
  K.fix = [];
  const dav = latDavisson(r, s);
  if (dav) K.fix.push(dav);
  const zw = pyZfixWords(pyRes, I);   // F26 c: wording only (the depth is unchanged)
  if (zw) K.fix.push({ k: "zfix", z: pyRes.zFix2, col: "#7a4a7a", dash: "solid",
    name: "z<sub>fix</sub> " + latFmt(pyRes.zFix2, 1) + " ft (" + zw.short + ")",
    lbl: "z_fix = " + latFmt(pyRes.zFix2, 1) + " ft — " + zw.long + (zw.nth ? "; here " + zw.nth : "") + " (Module 02, reference)" });
  if (pyRes.zMomentDecay != null && isFinite(pyRes.zMomentDecay)) K.fix.push({ k: "decay", z: pyRes.zMomentDecay, col: "#2f6f3e", dash: "dash",
    name: "5% M decay " + latFmt(pyRes.zMomentDecay, 1) + " ft",
    lbl: "5% moment-decay depth = " + latFmt(pyRes.zMomentDecay, 1) + " ft — first depth below M_max where |M| ≤ 5% of M_max (Module 02" + (isHP ? ")" : "; casing-extension check)") });
  const b = r && r.buckling;
  if (b && b.enable && b.Lf_buck != null && isFinite(b.Lf_buck) && isFinite(b.Le_buck)
    && !(b.bklTab === "davisson" && !b.lfOverrideActive) && !(dav && Math.abs(b.Le_buck - s - dav.z) < 1e-9)) K.fix.push({ k: "bkl", z: b.Le_buck - s, col: "#8a5a1f", dash: "dot",
    name: "buckling fixity " + latFmt(b.Le_buck - s, 1) + " ft (Module 10)",
    lbl: "buckling equivalent fixed base = head + L_u + L_f = " + latFmt(b.Lu_free, 1) + " + " + latFmt(b.Lf_buck, 1) + " = " + latFmt(b.Le_buck, 1) + " ft below the head, " + latFmt(b.Le_buck - s, 1) + " ft below grade (Module 10, " + (b.lfGoverning && b.lfGoverning.src ? b.lfGoverning.src : (b.bklTab || "")) + ")" });
  K.fix.forEach((f, i) => { f.primary = i === 0; });
  return K;
}
/* stack labels on one side of a panel: depth y (ft) wanted, at least `gap` ft apart, inside [lo, hi] */
function latStack(list, gap, lo, hi) {
  list.sort((a, b) => a.y - b.y);
  let cur = -Infinity;
  list.forEach(L => { L.ly = Math.max(L.y, cur + gap, lo); cur = L.ly; });
  let lim = hi;
  for (let k = list.length - 1; k >= 0; k--) { if (list[k].ly > lim) list[k].ly = lim; lim = list[k].ly - gap; }
  return list;
}
/* markers, labels, capacity / limit lines and fixity lines for one response
   panel (q = "y" | "M" | "V") on axes xa / ya; R = the panel's x range.
   o: { narrow, legend (show legend entries), pxFt, zLo, zHi, fixLabel } */
function latOverlay(K, q, xa, ya, R, o) {
  const T = [], A = [], fz = 10.5;   // PDPF: o.big = the single-quantity view (full labels); else short labels, the rest on hover and in the key values
  let lo = R[0], hi = R[1];
  const ext = v => { const m = Math.max(Math.abs(lo), Math.abs(hi)); if (Math.abs(v) <= 4 * m) { const nn = Math.abs(v) * 1.1; lo = Math.min(lo, -nn); hi = Math.max(hi, nn); return true; } return false; };
  const pts = [];   // {x, y, t, primary, col}
  const vlines = []; // {x, z0, z1, name, col, dash, grp}
  const off = [];   // off-scale notes
  const dist = (a, b) => a.i !== b.i;
  if (q === "y") {
    pts.push({ x: K.y0, y: K.zTop, t: "y₀ " + latFmt(K.y0, 3) + " in", s: "y₀ " + latFmt(K.y0, 3), primary: true, col: C.blueprint2 });
    if (dist(K.yMax, { i: 0 }) && Math.abs(K.yMax.v) > 1e-9) pts.push({ x: K.yMax.v, y: K.yMax.z, t: "max " + latFmt(K.yMax.v, 3) + " in @ " + latFmt(K.yMax.z, 1) + " ft", col: C.blueprint2, hoverOnly: !o.big });
    if (dist(K.yMin, { i: 0 }) && Math.abs(K.yMin.v) > 1e-9) pts.push({ x: K.yMin.v, y: K.yMin.z, t: "min " + latFmt(K.yMin.v, 3) + " in @ " + latFmt(K.yMin.z, 1) + " ft", col: C.blueprint2, hoverOnly: !o.big });
    if (K.yZero != null) pts.push({ x: 0, y: K.yZero, t: "y = 0 @ " + latFmt(K.yZero, 1) + " ft", col: "#5a6570", hoverOnly: !o.big });
    pts.push({ x: K.yToe, y: K.zBot, t: "toe " + latFmt(K.yToe, 3) + " in", col: "#5a6570", hoverOnly: !o.big });
    const L = K.svc.lim, tag = K.svc.active ? (K.svc.ok ? " — OK" : " — NG") : "";
    // the service limit never widens the axis (same rule as the F25 warning lines, pyDeflWarnLines):
    // each of ±limit is drawn only inside the deflection range [min(0, y), max(0, y)], else noted
    const yLo = Math.min(0, ...K.y), yHi = Math.max(0, ...K.y), svx = [L, -L].filter(xv => xv >= yLo && xv <= yHi);
    svx.forEach(xv => vlines.push({ x: xv, z0: K.zTop, z1: K.zBot, name: "service limit ±" + latFmt(L, 2) + " in" + tag, col: K.svc.active && !K.svc.ok ? "#b23b3b" : "#3d6a94", dash: "dashdot", grp: "svc" }));
    if (!svx.length) off.push({ t: "service limit ±" + latFmt(L, 2) + " in" + tag + ": not reached", s: null });
    if (K.svc.active) A.push({ xref: xa + " domain", x: 0.02, xanchor: "left", yref: ya + " domain", y: 0.005, yanchor: "bottom", showarrow: false, text: "service case: |y₀| " + latFmt(Math.abs(K.y0), 3) + (K.svc.ok ? " ≤ " : " > ") + latFmt(L, 2) + " in" + tag, font: { size: fz, color: K.svc.ok ? "#2f6f3e" : "#b23b3b", family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.85)" });
  } else if (q === "M") {
    const absPos = Math.abs(K.Mpos.v) >= Math.abs(K.Mneg.v);
    if (Math.abs(K.Mpos.v) > 1e-9) pts.push({ x: K.Mpos.v, y: K.Mpos.z, t: "M " + latFmt(K.Mpos.v, 1) + " kip·ft @ " + latFmt(K.Mpos.z, 1) + " ft", s: "M " + latFmt(K.Mpos.v, 1), primary: absPos, col: C.accent });
    if (Math.abs(K.Mneg.v) > 1e-9) pts.push({ x: K.Mneg.v, y: K.Mneg.z, t: "M " + latFmt(K.Mneg.v, 1) + " kip·ft @ " + latFmt(K.Mneg.z, 1) + " ft", s: "M " + latFmt(K.Mneg.v, 1), primary: !absPos, col: C.accent });
    K.Mzeros.forEach(zz => pts.push({ x: 0, y: zz, t: "M = 0 @ " + latFmt(zz, 1) + " ft", col: "#5a6570", hoverOnly: true }));
    K.cap.forEach((c, k) => {
      if (!(c.v > 0) || !(c.z1 > c.z0)) return;
      if (ext(c.v)) [-1, 1].forEach(sg => vlines.push({ x: sg * c.v, z0: c.z0, z1: c.z1, name: c.short + " " + latFmt(c.v, c.dp || 1) + " kip·ft", hov: c.lbl + " = " + latFmt(c.v, c.dp || 1) + " kip·ft", col: "#b23b3b", dash: k ? "dot" : "dash", grp: "cap" + k }));
      else off.push({ t: c.short + " = " + latFmt(c.v, c.dp || 1) + " kip·ft → off scale", s: c.short + " " + latFmt(c.v, 0) });
    });
  } else {
    if (Math.abs(K.Vpos.v) > 1e-9) pts.push({ x: K.Vpos.v, y: K.Vpos.z, t: "V " + latFmt(K.Vpos.v, 2) + " kip @ " + latFmt(K.Vpos.z, 1) + " ft", s: "V " + latFmt(K.Vpos.v, 1), primary: Math.abs(K.Vpos.v) >= Math.abs(K.Vneg.v), col: C.blueprint });
    if (Math.abs(K.Vneg.v) > 1e-9) pts.push({ x: K.Vneg.v, y: K.Vneg.z, t: "V " + latFmt(K.Vneg.v, 2) + " kip @ " + latFmt(K.Vneg.z, 1) + " ft", s: "V " + latFmt(K.Vneg.v, 1), primary: Math.abs(K.Vneg.v) > Math.abs(K.Vpos.v), col: C.blueprint });
    if (K.Vcap && K.Vcap.v > 0) {
      if (ext(K.Vcap.v)) [-1, 1].forEach(sg => vlines.push({ x: sg * K.Vcap.v, z0: K.zTop, z1: K.zBot, name: "φVn " + latFmt(K.Vcap.v, 1) + " kip", hov: K.Vcap.lbl + " = " + latFmt(K.Vcap.v, 1) + " kip", col: "#b23b3b", dash: "dash", grp: "vcap" }));
      else off.push({ t: "φVn = " + latFmt(K.Vcap.v, 1) + " kip → off scale", s: "φVn " + latFmt(K.Vcap.v, 0) });
    }
  }
  const seen = o.seen || {};
  vlines.forEach(L => {
    T.push({ x: [L.x, L.x], y: [L.z0, L.z1], xaxis: xa, yaxis: ya, mode: "lines", line: { color: L.col, width: 1.3, dash: L.dash }, name: L.name, legendgroup: L.grp,
      showlegend: !!o.legend && !seen[L.grp], hovertemplate: (L.hov || L.name) + "<extra></extra>" });
    seen[L.grp] = 1;
  });
  // horizontal lines across the panel: casing tip, then depth to fixity
  const hl = [];
  if (K.tip != null && K.tip > K.zTop && K.tip < K.zBot) hl.push({ z: K.tip, name: "casing tip " + latFmt(K.tip, 1) + " ft", lbl: "casing tip " + latFmt(K.tip, 1) + " ft below grade" + (K.Mtip != null ? "; M at tip " + latFmt(K.Mtip, 1) + " kip·ft (Module 02)" : ""), col: "#14304a", dash: "longdash", grp: "tip", w: 1 });
  K.fix.forEach(f => hl.push({ z: f.z, name: f.name, short: f.short, lbl: f.lbl, col: f.col, dash: f.dash, grp: f.k, w: f.primary ? 1.8 : 1, primary: f.primary }));
  hl.forEach(h => {
    T.push({ x: [lo, hi], y: [h.z, h.z], xaxis: xa, yaxis: ya, mode: "lines", line: { color: h.col, width: h.w, dash: h.dash }, name: h.name, legendgroup: h.grp,
      showlegend: !!o.legend && !seen[h.grp], hovertemplate: h.lbl.replace(/%/g, "%%") + "<extra></extra>" });
    seen[h.grp] = 1;
    if (h.primary && o.fixLabel) pts.push({ x: hi, y: h.z, t: h.short || h.name, s: h.short || h.name.replace(/ \(.*\)$/, ""), primary: true, col: h.col, noMarker: true });
  });
  // point markers (every point keeps a hover, also when its label is hidden)
  const mk = pts.filter(p => !p.noMarker);
  if (mk.length) T.push({ x: mk.map(p => p.x), y: mk.map(p => p.y), xaxis: xa, yaxis: ya, mode: "markers", cliponaxis: false, showlegend: false,
    marker: { size: mk.map(p => p.primary ? 8 : 6), color: mk.map(p => p.col), line: { color: "#fff", width: 1 } }, hovertemplate: "%{text}<extra></extra>", text: mk.map(p => p.t) });
  // labels: primary ones always, the others unless narrow; right of the point if x >= 0
  const lab = pts.filter(p => !p.hoverOnly && (p.primary || !o.narrow));
  const span = Math.max(hi - lo, 1e-9);
  [1, -1].forEach(side => {
    const L = lab.filter(p => (side > 0) === (p.x >= lo + 0.5 * span));
    latStack(L, 15 / o.pxFt, o.zLo + 8 / o.pxFt, o.zHi - (8 + 16 * off.length) / o.pxFt).forEach(p => A.push(p.noMarker ? { xref: xa, yref: ya, x: p.x, y: p.ly, xanchor: "right", xshift: -16, showarrow: false,
      text: p.s || p.t, font: { size: fz, color: p.col, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.75)" } : { xref: xa, yref: ya, x: p.x, y: p.y, axref: "pixel", ayref: "pixel",
      ax: p.noMarker ? -2 : side > 0 ? -10 : 10, ay: (p.ly - p.y) * o.pxFt, xanchor: side > 0 ? "right" : "left", showarrow: true, arrowhead: 0, arrowwidth: p.noMarker ? 0.1 : 0.8, arrowcolor: p.noMarker ? "rgba(0,0,0,0)" : "#94a3b8",
      text: !o.big && p.s ? p.s : p.t, font: { size: fz, color: C.blueprint, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.8)", standoff: 3 }));
  });
  // off-scale capacities / limits: arrows at the right edge of the panel, bottom up (also on a narrow card)
  off.filter(n => o.big || n.s).forEach((n, k) => A.push({ xref: xa + " domain", x: 1, yref: ya + " domain", y: 0.02 + k * 0.06, ax: -14, ay: 0, axref: "pixel", ayref: "pixel", showarrow: true, arrowhead: 2, arrowsize: 1, arrowwidth: 1.2, arrowcolor: "#b23b3b",
    xanchor: "right", text: o.big ? n.t : n.s, font: { size: fz, color: "#b23b3b", family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.85)" }));
  return { traces: T, anns: A, range: [lo, hi], off };
}
/* compact key-values strip under each graph (screen: chips; print: table) */
function LatKeys({ items, print, title }) {
  const e = React.createElement;
  const list = (items || []).filter(Boolean);
  if (!list.length) return null;
  if (print) {
    const rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    const td = { padding: "1px 4px", borderBottom: "1px solid #eef2f6", verticalAlign: "top" };
    return e("div", { "data-lg-keys": "1", style: { marginTop: "4px" } },
      title ? e("div", { style: { fontSize: "8px", fontWeight: 700, color: "#16304F", marginBottom: "1px" } }, title) : null,
      e("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "7.5px", color: "#334155" } },
        e("tbody", null, rows.map((rw, i) => e("tr", { key: i }, rw.map((it, j) => [
          e("td", { key: "k" + j, style: { ...td, color: "#5A6B80", width: "17%" } }, it[0]),
          e("td", { key: "v" + j, style: { ...td, fontFamily: "monospace", width: "33%" } }, it[1])]))))));
  }
  return e("div", { className: "pd-lg-keys", "data-lg-keys": "1" },
    title ? e("div", { className: "pd-lg-keys-h" }, title) : null,
    e("dl", null, list.map((it, i) => e("div", { key: i }, e("dt", null, it[0]), e("dd", null, it[1])))));
}
function latKeysF1(K) {
  if (!K) return [];
  const f1 = v => latFmt(v, 1), lst = a => a.length ? a.map(f1).join(", ") + " ft" : "none";
  const L = K.svc.lim;
  return [
    ["Head deflection y₀", latFmt(K.y0, 3) + " in"],
    ["Max / min deflection", latFmt(K.yMax.v, 3) + " in @ " + f1(K.yMax.z) + " ft / " + latFmt(K.yMin.v, 3) + " in @ " + f1(K.yMin.z) + " ft"],
    ["First zero deflection", K.yZero != null ? f1(K.yZero) + " ft" : "none"],
    ["Toe deflection", latFmt(K.yToe, 3) + " in"],
    ["Service deflection limit", "±" + latFmt(L, 2) + " in" + (K.svc.active ? (K.svc.ok ? " — OK (active case is a service case)" : " — NG (active case is a service case)") : " (active case is not a service case)")],
    ["+M max", latFmt(K.Mpos.v, 1) + " kip·ft @ " + f1(K.Mpos.z) + " ft"],
    ["−M min", latFmt(K.Mneg.v, 1) + " kip·ft @ " + f1(K.Mneg.z) + " ft"],
    ["|M|max (Module 02)", latFmt(K.Mmax, 1) + " kip·ft @ " + f1(K.zMmax) + " ft"],
    ["Zero moment (embedded)", lst(K.Mzeros)],
    ...K.cap.map(c => [c.lbl, latFmt(c.v, c.dp || 1) + " kip·ft (" + f1(c.z0) + " to " + f1(c.z1) + " ft)"]),
    K.tip != null ? ["Casing tip", f1(K.tip) + " ft; M at tip " + latFmt(K.Mtip, 1) + " kip·ft"] : null,
    ["+V max / −V min", latFmt(K.Vpos.v, 2) + " kip @ " + f1(K.Vpos.z) + " ft / " + latFmt(K.Vneg.v, 2) + " kip @ " + f1(K.Vneg.z) + " ft"],
    K.Vcap ? [K.Vcap.lbl, latFmt(K.Vcap.v, 1) + " kip"] : null,
    ...latKeysFix(K)
  ];
}
function latKeysFix(K) {
  if (!K) return [];
  const out = K.fix.map(f => [f.k === "dav" ? "Davisson & Robinson fixity z_f (primary)" : f.k === "zfix" ? "Depth to fixity z_fix" : f.k === "decay" ? "5% moment-decay depth" : "Buckling fixity", f.keyVal || f.lbl.replace(/^[^—=]*= ?/, "")]);
  if (!K.fix.some(f => f.k === "zfix")) out.unshift(["Depth to fixity z_fix", "none — the moment does not reverse below M_max (Module 02)"]);
  return out;
}
/* Figure F-2: per-case peak (the profile node with the largest |M|), governing case = largest Mmax */
function latCaseKeys(caseRes) {
  const rr = caseRes && caseRes.rows ? caseRes.rows : [];
  const withP = rr.filter(r0 => r0.prof);
  const peak = withP.map(r0 => { let k = 0; r0.prof.m.forEach((v, i) => { if (Math.abs(v) > Math.abs(r0.prof.m[k])) k = i; }); return { m: r0.prof.m[k], d: r0.prof.d[k] }; });
  let gov = -1;
  withP.forEach((r0, i) => { if (r0.Mmax != null && (gov < 0 || r0.Mmax > withP[gov].Mmax)) gov = i; });
  const items = withP.map((r0, i) => [r0.name + (i === gov ? " (governs)" : ""), r0.Mmax != null ? latFmt(r0.Mmax, 1) + " kip·ft @ " + latFmt(peak[i].d, 1) + " ft" : "—"]);
  const noP = rr.filter(r0 => !r0.prof);
  if (noP.length) items.push(["No profile (did not converge)", noP.map(r0 => r0.name).join(", ")]);
  return { peak, gov, items };
}
/* Elevation (F26, engineer 2026-10-11: "the elevation graphic that shows the
   pile should show the pile more to scale"). Two panels on one depth axis
   (ft below grade, stickup negative): left, the pile drawn to scale with ONE
   uniform horizontal exaggeration N (Plotly scaleanchor: the drawn width is N
   times the true width at the depth scale, so every width is in true
   proportion to every other and the depths are true); right, the moment
   diagram. Display only: every width and depth is an input or the pile's own
   geometry. Micropile: cap embedment, casing OD (corroded OD dotted), casing
   ID, bond hole d_h (bondHoleDia), equivalent bar 2·sqrt(A_b/π) (as computeAll
   barDia), plunge, top of bond, casing tip, toe. H-pile: the section seen in
   the plane of bending (strong axis: depth d, flanges edge-on; weak axis:
   flange width b_f), toe at the embedded length. */
function elevScaleN(yspan, wMax) {
  // N so the widest part draws at about 7 % of the plot height, rounded DOWN to a nice value
  const raw = 0.07 * yspan * 12 / Math.max(wMax, 0.1);
  let n = 1;
  [1, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100].forEach(v => { if (v <= raw) n = v; });
  return n;
}
function elevPileGeom(I, pyRes) {
  const isHP = I.pileType === "hpile";
  const s = pyRes.setup ? pyRes.setup.stick_in / 12 : (I.solverFree || 0);
  const G = { isHP, s, headY: -s, toe: pyRes.embed_ft };   // head (cap underside) and toe, ft below grade
  if (isHP) {
    const weak = ((pyRes && pyRes.hpAx) || I.hpAxis) === "weak";   // F39: the displayed solve's axis
    G.hp = { w: weak ? I.hpBf : I.hpD, weak, d: I.hpD, bf: I.hpBf, tf: I.hpTf || 0, tw: I.hpTw || 0 };
    G.wMax = G.wHead = G.hp.w;
    G.embedIn = I.hpCapEmbed || 0;
    return G;
  }
  const OD = I.OD || 0, tc = I.tc || 0, corr = I.corr || 0;
  G.OD = OD; G.ID = OD - 2 * tc; G.ODr = OD - 2 * corr; G.corr = corr;
  G.dh = bondHoleDia(I);
  G.bar = 2 * Math.sqrt(Math.max(I.Ab || 0, 0) / PI);
  G.tip = Math.max((I.Lcased || 0) - s, 0);                          // casing tip below grade
  G.tob = Math.max(((I.Lcased || 0) - (I.Lplunge || 0)) - s, 0);     // top of bond below grade
  G.wMax = Math.max(OD, G.dh); G.wHead = OD;
  G.embedIn = I.capEmbed || 0;
  return G;
}
/* stack labels (depth y in ft, wanted) at least `gap` ft apart, inside [lo, hi] */
function elevStack(list, gap, lo, hi) {
  list.sort((a, b) => a.y - b.y);
  let cur = -Infinity;
  list.forEach(L => { L.ly = Math.max(L.y, cur + gap, lo); cur = L.ly; });
  let lim = hi;
  for (let k = list.length - 1; k >= 0; k--) { if (list[k].ly > lim) list[k].ly = lim; lim = list[k].ly - gap; }
  return list;
}
function ElevationPlot({ I, pyRes, height = 340, print, narrow, kv }) {
  const G = elevPileGeom(I, pyRes);
  const { isHP, s, headY, toe } = G;
  const embedFt = Math.max(G.embedIn, 0) / 12;
  const capTop = headY - Math.max(1.5, embedFt + 0.5);  // schematic cap thickness 1.5 ft (more if the embedment needs it)
  const H = height, mT = 8, mB = 40, plotH = H - mT - mB;
  // depth range: about 56 px above the cap for the load arrows and label, toe + 3 ft below
  const base = Math.max(toe + 3 - capTop, 5);
  const yTop = capTop - 56 * base / Math.max(plotH - 56, 50), yBot = toe + 3;
  const pxFt = plotH / (yBot - yTop);                  // px per ft of depth
  const N = elevScaleN(yBot - yTop, G.wMax);
  const pxIn = pxFt * N / 12;                          // px per inch of width (scaleanchor y, scaleratio N/12)
  const hw = G.wMax / 2, capHalf = 1.1 * G.wMax;
  const Nt = latFmt(N, N % 1 ? 1 : 0);
  const fz = 9;
  const layers = (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => a.topDepth - b.topDepth);
  const soilCol = t => t === "clay" ? "rgba(150,165,145,0.35)" : t === "stiffclay" ? "rgba(120,140,115,0.40)" : t === "weakrock" ? "rgba(160,150,140,0.40)" : "rgba(217,197,142,0.40)";
  const shapes = [], anns = [];
  const DOM_P = narrow ? [0, 0.42] : [0, 0.36], DOM_M = narrow ? [0.5, 1] : [0.42, 1];
  // soil layer bands across both panels
  layers.forEach((ly, i) => {
    const t0 = Math.max(ly.topDepth, 0), bot = i + 1 < layers.length ? layers[i + 1].topDepth : yBot;
    shapes.push({ type: "rect", xref: "paper", x0: 0, x1: 1, yref: "y", y0: t0, y1: bot, fillcolor: soilCol(ly.type), line: { width: 0 }, layer: "below" });
    anns.push({ xref: "paper", x: 0.995, xanchor: "right", y: Math.min(bot, yBot), yanchor: "bottom", yref: "y", showarrow: false,
      text: (ly.type === "sand" ? "sand φ=" + latFmt(ly.phi == null ? 32 : ly.phi, 0) + "°" : ly.type === "weakrock" ? "weak rock" : (ly.type === "stiffclay" ? "stiff clay" : "soft clay") + " su=" + latFmt(ly.su == null ? 1000 : ly.su, 0)),
      font: { size: fz, color: "#7a7355", family: PLOT_FONT } });
  });
  // grade line (both panels)
  shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: 0, y1: 0, line: { color: "#5a5a4a", width: 1.5 } });
  anns.push({ xref: "paper", x: DOM_M[0], xanchor: "left", yref: "y", y: 0, yanchor: "top", showarrow: false, text: "grade", font: { size: fz, color: "#5a5a4a", family: PLOT_FONT } });
  const R = (x0, x1, y0, y1, fill, line) => shapes.push({ type: "rect", xref: "x", yref: "y", x0, x1, y0, y1, fillcolor: fill, line: line || { width: 0 } });
  const steel = "rgba(20,48,74,0.88)", grout = "rgba(155,176,192,0.80)", ink = { color: "#14304a", width: 1 };
  // cap (schematic) and the pile's embedment into it
  R(-capHalf, capHalf, capTop, headY, "rgba(120,130,140,0.22)", { color: "#5a6570", width: 1 });
  anns.push({ xref: "x", x: -capHalf, xanchor: "right", xshift: -2, yref: "y", y: (capTop + headY) / 2, showarrow: false, text: "cap", font: { size: fz, color: "#3a4550", family: PLOT_FONT } });
  const topPile = headY - embedFt;
  const lab = [];   // labels right of the pile: point (x in, depth ft), text; hover markers at the same points
  if (isHP) {
    const hp = G.hp, w2 = hp.w / 2;
    if (hp.weak) {
      R(-w2, w2, topPile, toe, "rgba(28,79,115,0.55)", ink);                              // flange face, b_f wide
      if (hp.tw > 0) R(-hp.tw / 2, hp.tw / 2, topPile, toe, steel);                       // web edge-on
    } else {
      R(-w2, w2, topPile, toe, "rgba(28,79,115,0.30)", ink);                              // web face between the flanges
      if (hp.tf > 0) { R(-w2, -w2 + hp.tf, topPile, toe, steel); R(w2 - hp.tf, w2, topPile, toe, steel); } // flanges edge-on
    }
    if (embedFt > 0) R(-w2, w2, topPile, headY, "rgba(201,98,46,0.30)", { color: C.accent, width: 1.2 });
    // F26 c: the section label at mid-depth, unless a depth-to-fixity line runs there (it
    // would sit on the line): then the depth between grade and the toe farthest from every line
    const yMidHP = (() => {
      const a = Math.max(headY, 0), m = (a + toe) / 2, fz2 = kv ? kv.fix.map(f => f.z) : [];
      const dist = y => fz2.reduce((d, z) => Math.min(d, Math.abs(z - y)), Infinity);
      if (dist(m) * pxFt >= 16) return m;
      let best = m;
      for (let t = 0.2; t <= 0.801; t += 0.05) { const y = a + t * (toe - a); if (dist(y) > dist(best)) best = y; }
      return best;
    })();
    lab.push({ x: w2, y: yMidHP, t: "HP " + latFmt(hp.d, 2) + "×" + latFmt(hp.bf, 2) + " (" + (hp.weak ? "weak" : "strong") + " axis): width " + (hp.weak ? "b_f" : "d") + " = " + latFmt(hp.w, 2) + " in", c: "#14304a" });
    lab.push({ x: w2, y: toe, t: "toe " + latFmt(toe, 1) + " ft" + (narrow ? "" : " (embedded length)"), c: "#14304a", key: true });
  } else {
    const od2 = G.OD / 2, dh2 = G.dh / 2, id2 = Math.max(G.ID, 0) / 2, b2 = G.bar / 2;
    if (toe > G.tob) R(-dh2, dh2, G.tob, toe, grout, { color: "#5a6570", width: 0.8 });     // bond-zone hole d_h
    R(-od2, od2, topPile, G.tip, steel, ink);                                                // casing OD
    if (id2 > 0) R(-id2, id2, topPile, G.tip, grout);                                         // grout inside the casing
    if (G.corr > 0 && G.ODr > 0) [-1, 1].forEach(sg => shapes.push({ type: "line", xref: "x", yref: "y", x0: sg * G.ODr / 2, x1: sg * G.ODr / 2, y0: topPile, y1: G.tip, line: { color: "#e2e8f0", width: 1, dash: "dot" } }));
    if (G.tip > G.tob + 0.01) R(-hw - 0.15 * G.wMax, hw + 0.15 * G.wMax, G.tob, G.tip, "rgba(201,98,46,0.10)", { color: C.accent, width: 1.2, dash: "dash" }); // plunge
    if (b2 > 0) R(-b2, b2, topPile, toe, "rgba(201,98,46,0.95)");                             // central bar
    if (embedFt > 0) R(-od2, od2, topPile, headY, "rgba(0,0,0,0)", { color: C.accent, width: 1.2 });
    lab.push({ x: od2, y: (Math.max(headY, 0) + Math.min(G.tob, G.tip)) / 2, t: "casing OD " + latFmt(G.OD, 3) + " in" + (G.corr > 0 ? " (corr. " + latFmt(G.ODr, 3) + ", dotted)" : ""), c: "#14304a" });
    lab.push({ x: Math.max(od2, dh2), y: G.tob, t: "top of bond " + latFmt(G.tob, 1) + " ft", c: "#c9622e", key: true });
    if (G.tip > G.tob + 0.01) lab.push({ x: hw + 0.15 * G.wMax, y: (G.tob + G.tip) / 2, t: "plunge " + latFmt(G.tip - G.tob, 1) + " ft", c: "#c9622e" });
    lab.push({ x: od2, y: G.tip, t: "casing tip " + latFmt(G.tip, 1) + " ft", c: "#14304a", key: true });
    lab.push({ x: dh2, y: (G.tip + toe) / 2, t: "bond hole d_h " + latFmt(G.dh, 3) + " in", c: "#5a6570" });
    if (b2 > 0) lab.push({ x: b2, y: G.tip + 0.8 * (toe - G.tip), t: "bar Ø " + latFmt(G.bar, 2) + " in (equiv. of A_b " + latFmt(I.Ab, 2) + " in²)", c: "#c9622e" });
    lab.push({ x: dh2, y: toe, t: "toe " + latFmt(toe, 1) + " ft", c: "#14304a", key: true });
  }
  if (embedFt > 0) lab.push({ x: G.wHead / 2, y: (topPile + headY) / 2, t: "embed " + latFmt(G.embedIn, 1) + " in", c: "#c9622e" });
  if (Math.abs(s) > 0.01) lab.push({ x: G.wHead / 2, y: headY / 2, t: (s > 0 ? "stickup " : "head below grade ") + latFmt(Math.abs(s), 1) + " ft", c: "#8a5a1f" });
  // F26 b: dimension lines left of the pile (not on a narrow card; all in the hover and the key strip)
  const dims = isHP
    ? [{ a: 0, b: toe, t: "embedded length " + latFmt(toe, 1) + " ft" }, { a: headY, b: toe, t: "total length " + latFmt(toe - headY, 1) + " ft" }]
    : [{ a: headY, b: G.tip, t: "L_cased " + latFmt(G.tip - headY, 1) + " ft" }, { a: G.tob, b: toe, t: "L_bond " + latFmt(toe - G.tob, 1) + " ft" }, { a: headY, b: toe, t: "total length " + latFmt(toe - headY, 1) + " ft" }];
  let xLeft = -1.5 * G.wMax;
  if (!narrow) dims.forEach((d, k) => {
    const xd = -(1.75 + 0.75 * k) * G.wMax, tk = 0.15 * G.wMax;
    xLeft = Math.min(xLeft, xd - 0.6 * G.wMax);
    shapes.push({ type: "line", xref: "x", yref: "y", x0: xd, x1: xd, y0: d.a, y1: d.b, line: { color: "#475569", width: 1 } });
    [d.a, d.b].forEach(yy => shapes.push({ type: "line", xref: "x", yref: "y", x0: xd - tk, x1: xd + tk, y0: yy, y1: yy, line: { color: "#475569", width: 1 } }));
    if ((d.b - d.a) * pxFt > d.t.length * 5.4 + 8) anns.push({ xref: "x", yref: "y", x: xd, xshift: -7, y: (d.a + d.b) / 2, textangle: -90, showarrow: false, text: d.t, font: { size: fz, color: "#334155", family: PLOT_FONT } });
  });
  // labels: stacked at least 12 px apart inside the plot, with leaders; on a narrow
  // screen only the key depths are labelled (every label stays in the hover)
  const shown = elevStack(lab.filter(L => !narrow || L.key), 20 / pxFt, yTop + 10 / pxFt, yBot - 10 / pxFt);
  shown.forEach(L => anns.push({ xref: "x", yref: "y", x: L.x, y: L.y, axref: "pixel", ayref: "pixel",
    ax: (capHalf - L.x) * pxIn + 18, ay: (L.ly - L.y) * pxFt, xanchor: "left", showarrow: true, arrowhead: 0, arrowwidth: 0.8, arrowcolor: "#94a3b8", bgcolor: "rgba(255,255,255,0.7)",
    text: L.t, font: { size: fz, color: L.c, family: PLOT_FONT }, standoff: 0, startstandoff: 0 }));
  // ---- applied loads at the pile head (active case) ----
  const axial = I.STL || 0, lat = I.Plat || 0, mhd = I.pyMhead || 0;
  if (Math.abs(axial) > 0.01) anns.push({ xref: "x", x: 0, yref: "y", y: capTop, ax: 0, ay: -30, axref: "pixel", ayref: "pixel",
    showarrow: true, arrowhead: 3, arrowsize: 1.3, arrowwidth: 2.2, arrowcolor: "#b23b3b", text: "", standoff: 0 });
  if (Math.abs(lat) > 0.01) anns.push({ xref: "x", x: -G.wHead / 2, yref: "y", y: headY, ax: -30, ay: 0, axref: "pixel", ayref: "pixel",
    showarrow: true, arrowhead: 3, arrowsize: 1.3, arrowwidth: 2.2, arrowcolor: "#2f6f3e", text: "" });
  const ld = [];
  if (Math.abs(axial) > 0.01) ld.push("<span style='color:#b23b3b'>P = " + fmt(axial, 0) + " kip</span>");
  if (Math.abs(lat) > 0.01) ld.push("<span style='color:#2f6f3e'>V = " + fmt(lat, 1) + " kip</span>");
  if (Math.abs(mhd) > 0.01) ld.push("<span style='color:#3d6a94'>↻ M = " + latFmt(mhd, 1) + " kip·ft</span>");
  if (ld.length) anns.push({ xref: "x", x: capHalf, xshift: 6, xanchor: "left", yref: "y", y: capTop, yanchor: "bottom", yshift: 2,
    showarrow: false, align: "left", text: ld.join("<br>"), font: { size: fz, family: PLOT_FONT } });
  // ---- moment panel ----
  if (kv) kv.fix.forEach(f => {   // F26 b: depth to fixity lines across both panels
    shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, yref: "y", y0: f.z, y1: f.z, line: { color: f.col, width: f.primary ? 1.8 : 1, dash: f.dash }, opacity: f.primary ? 1 : 0.75 });
    // F26 c: every line labelled (was the primary only), so close lines do not share a label
    // spot: the shallowest line's label above it, the deepest's below it (both at the right),
    // a middle one above it at the left of the moment panel; a label below its line is kept
    // clear of the soil-layer name at the right edge (xshift -100)
    // F26 d: the primary line (Davisson & Robinson, when present) is labelled below the line at
    // the right; without a Davisson value the F26 c placement is kept
    if (f.k === "dav") { if (!narrow) anns.push({ xref: "paper", x: 1, xanchor: "right", xshift: -16, yref: "y", y: f.z, yanchor: "top", align: "right", showarrow: false, text: f.name, font: { size: fz, color: f.col, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.75)" }); return; }
    if (kv.fix.some(g => g.k === "dav")) return;   // secondary lines: stacked below
    const zs = kv.fix.map(g => g.z).sort((a, b) => a - b), nF = zs.length;
    const pos = nF < 2 || f.z === zs[0] ? "up" : f.z === zs[nF - 1] ? "down" : "left";
    if (!narrow) anns.push({ xref: "paper", x: pos === "left" ? DOM_M[0] : 1, xanchor: pos === "left" ? "left" : "right", xshift: pos === "left" ? 4 : pos === "down" ? -100 : -16, yref: "y", y: f.z, yanchor: pos === "down" ? "top" : "bottom", showarrow: false, text: f.name, font: { size: fz, color: f.col, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.7)" });
  });
  // F26 d: secondary depth-to-fixity labels (z_fix, 5 % decay, buckling) at the left of the
  // moment panel, stacked so close lines do not overlap (lighter: 75 % opacity)
  if (kv && !narrow && kv.fix.some(g => g.k === "dav")) latStack(kv.fix.filter(g => !g.primary).map(g => ({ y: g.z, g })), 13 / pxFt, yTop + 8 / pxFt, yBot - 8 / pxFt)
    .forEach(L => anns.push({ xref: "paper", x: DOM_M[0], xanchor: "left", xshift: 4, yref: "y", y: L.ly, yanchor: "middle", showarrow: false, text: L.g.name.replace(/ \(.*\)$/, ""), opacity: 0.85, font: { size: fz - 0.5, color: L.g.col, family: PLOT_FONT }, bgcolor: "rgba(255,255,255,0.7)" }));
  else if (pyRes.zMomentDecay != null) shapes.push({ type: "line", xref: "paper", x0: DOM_M[0], x1: 1, yref: "y", y0: pyRes.zMomentDecay, y1: pyRes.zMomentDecay, line: { color: "#2f6f3e", width: 1, dash: "dash" } });
  const mom = pyRes.records.map(r2 => ({ d: r2.depth - s, m: r2.mom }));
  const iM = mom.reduce((a, r2, i) => Math.abs(r2.m) > Math.abs(mom[a].m) ? i : a, 0);
  // moment axis: room on the Mmax side for its label
  const mLo = Math.min(0, ...mom.map(r2 => r2.m)), mHi = Math.max(0, ...mom.map(r2 => r2.m)), mSp = Math.max(mHi - mLo, 1e-6);
  const mPad = narrow ? 0.15 : 0.4;
  const mRange = mom[iM].m < 0 ? [mLo - mPad * mSp, mHi + 0.05 * mSp] : [mLo - 0.05 * mSp, mHi + mPad * mSp];
  const data = [
    { x: mom.map(r2 => r2.m), y: mom.map(r2 => r2.d), xaxis: "x2", yaxis: "y", mode: "lines", line: { color: C.blueprint2, width: 2 }, name: "M(z)",
      hoverinfo: "text", text: mom.map(r2 => latFmt(r2.d, 1) + " ft: M = " + latFmt(r2.m, 1) + " kip·ft") },
    { x: [mom[iM].m], y: [mom[iM].d], xaxis: "x2", yaxis: "y", cliponaxis: false, mode: "markers+text", marker: { color: "#b23b3b", size: 8 }, text: ["Mmax " + latFmt(Math.abs(mom[iM].m), 1)], textposition: narrow ? (mom[iM].m < 0 ? "top right" : "top left") : mom[iM].m < 0 ? "middle left" : "middle right", textfont: { size: fz, family: PLOT_FONT, color: "#b23b3b" }, hoverinfo: "skip", showlegend: false },
    // hover points on the pile drawing (every label, also those hidden on a narrow screen)
    { x: lab.map(L => L.x), y: lab.map(L => L.y), xaxis: "x", yaxis: "y", mode: "markers", marker: { size: 7, color: "rgba(0,0,0,0)" }, hoverinfo: "text", text: lab.map(L => L.t), showlegend: false },
    // dimension and fixity hovers
    { x: dims.map((d, k) => -(1.75 + 0.75 * k) * G.wMax), y: dims.map(d => (d.a + d.b) / 2), xaxis: "x", yaxis: "y", mode: "markers", marker: { size: 7, color: "rgba(0,0,0,0)" }, hoverinfo: "text", text: dims.map(d => d.t), showlegend: false, visible: !narrow },
    ...(kv && kv.fix.length ? [{ x: kv.fix.map(() => mRange[1] - 0.02 * (mRange[1] - mRange[0])), y: kv.fix.map(f => f.z), xaxis: "x2", yaxis: "y", mode: "markers", marker: { size: 8, color: "rgba(0,0,0,0)" }, hoverinfo: "text", text: kv.fix.map(f => f.lbl), showlegend: false }] : [])
  ];
  const layout = baseLayout({ height: H, width: print ? 660 : undefined, autosize: !print, margin: { l: 46, r: 10, t: mT, b: mB }, shapes, annotations: anns, showlegend: false, hovermode: "closest",
    xaxis: { domain: DOM_P, range: [xLeft, hw + 0.4 * G.wMax], scaleanchor: "y", scaleratio: N / 12, constrain: "range", constraintoward: "left",
      title: { text: narrow ? "width (in) ×" + Nt : "width (in) · horizontal scale ×" + Nt, font: { size: 9 } }, nticks: narrow ? 3 : undefined, showgrid: false, zeroline: false, ticks: "outside", fixedrange: true },
    xaxis2: { domain: DOM_M, anchor: "y", range: mRange, title: { text: "M (kip·ft)", font: { size: 9 } }, gridcolor: C.grid, zeroline: true, zerolinecolor: "#cbd5e1", ticks: "outside" },
    yaxis: { title: { text: "depth below grade (ft)", font: { size: 9 } }, range: [yBot, yTop], autorange: false, gridcolor: C.grid, fixedrange: true } });
  const plot = React.createElement(Plot, { data, layout, height: H, config: print ? { staticPlot: true, responsive: false } : undefined });
  /* PDNL (2026-11-08): the figure note as a lead and items (display only; same words) */
  const note = pdNL("Left: the pile to scale — depths true, every width in true proportion, drawn " + Nt + "× wider than the depth scale (one factor for the whole pile); the cap is schematic.", [
    isHP ? ["H-pile", "seen in the plane of bending (" + (G.hp.weak ? "weak axis: flange width b_f, web edge-on" : "strong axis: depth d, flanges edge-on") + ")."] : ["Dark", "= casing, gray = grout (inside the casing and in the bond hole d_h), orange = central bar, orange dashed = plunge."],
    ["Right:", "moment diagram (active case); bands = soil layers; " + (kv && kv.fix.length ? "horizontal lines = depth to fixity: " + kv.fix.map(f => (f.k === "dav" ? "teal solid (heavier) = Davisson & Robinson z_f, the primary line (Module 10 value; " + LAT_DAV_REF + ")" : f.k === "zfix" ? "purple solid = z_fix (first moment reversal below M_max, Module 02 reference)" : f.k === "decay" ? "green dash = 5% moment-decay depth" : "brown dot = buckling equivalent fixed base (Module 10)")).join(", ") + " (hover for the definition)." : "green dash = 5% moment-decay depth.")],
    ["Stickup", "plots above grade (negative depth)."]]);
  const keys = kv ? [
    ["Horizontal scale", "\u00d7" + Nt + " (widths drawn " + Nt + "\u00d7 the depth scale)"],
    Math.abs(s) > 0.01 ? [s > 0 ? "Stickup" : "Head below grade", latFmt(Math.abs(s), 1) + " ft"] : null,
    ...dims.map(d => [d.t.replace(/ [\d.\-]+ ft$/, ""), latFmt(d.b - d.a, 1) + " ft (" + latFmt(d.a, 1) + " to " + latFmt(d.b, 1) + " ft)"]),
    isHP ? ["Section width drawn", (G.hp.weak ? "b_f " : "d ") + latFmt(G.hp.w, 2) + " in (" + (G.hp.weak ? "weak" : "strong") + " axis)"] : ["Plunge", latFmt(G.tip - G.tob, 1) + " ft (" + latFmt(G.tob, 1) + " to " + latFmt(G.tip, 1) + " ft)"],
    isHP ? null : ["Casing OD / hole d_h / bar", latFmt(G.OD, 3) + " / " + latFmt(G.dh, 3) + " / " + latFmt(G.bar, 2) + " in"],
    G.embedIn > 0 ? ["Cap embedment", latFmt(G.embedIn, 1) + " in"] : null,
    ...latKeysFix(kv)] : null;
  if (print) return React.createElement("div", { "data-pd-elev": "1" }, plot,
    React.createElement("div", { className: "pdNL", style: { fontSize: "7.5px", color: "#475569", marginTop: "2px", lineHeight: 1.4 } }, note),
    keys ? React.createElement(LatKeys, { items: keys, print: true, title: "Dimensions and depth to fixity" }) : null);
  return /*#__PURE__*/React.createElement("div", { className: "bg-white rounded-sm p-3 border border-slate-200", "data-pd-elev": "1" },
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Elevation · pile to scale and moment diagram, depth-aligned with stratigraphy"),
    plot,
    /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" }, note),
    keys ? React.createElement(LatKeys, { items: keys, title: "Dimensions and depth to fixity" }) : null);
}

