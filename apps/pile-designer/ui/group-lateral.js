/* apps/pile-designer/ui/group-lateral.js — group p-multiplier inputs and tables, bond stress table. */
/* ============================================================
   F29 (2026-10-11): group p-multipliers by row -- the toggle and the per-row table
   ------------------------------------------------------------
   PmAutoToggle: "Apply group p-multipliers automatically (per row)" (I.groupPmAuto) and,
   when on, the modifier on the row f_m (I.groupPmMod; final p-multiplier = row f_m x
   modifier). Only meaningful in Pile group mode with the built-in p-y analysis; in
   single-pile mode it is shown disabled with a note.
   PmRowTable: the per-row results of the governing case (pyRes.pmAuto): row, f_m,
   p-multiplier used, M_max, y0, flexure D/C, combined D/C, lateral status; the governing
   row is marked. Display only: every value is read from the per-row solves.
============================================================ */
function PmAutoToggle({ I, set, where }) {
  const e = React.createElement;
  const grp = !!I.groupEnable, py = I.lateralSource === "py";
  const on = groupPmAutoOn(I);
  return e("div", { className: "pd-pmauto rounded-sm border p-2 mb-2", style: { borderColor: on ? "#1F3A5F" : "#CBD5E1", background: on ? "#EFF4FA" : "#fff" } },
    e("label", { className: "flex items-start gap-1.5 text-[10px] " + (grp && py ? "cursor-pointer" : "opacity-50") },
      e("input", { type: "checkbox", disabled: !(grp && py), checked: !!I.groupPmAuto && grp && py, "aria-label": "Apply group p-multipliers automatically (per row)",
        onChange: ev => set('groupPmAuto', ev.target.checked) }),
      e("span", null, e("b", null, "Apply group p-multipliers automatically (per row)"),
        " — the p-y analysis runs once per row with p-multiplier = row f", e("sub", null, "m"), " × modifier; the governing row drives the lateral checks.")),
    !grp ? e("div", { className: "text-[9px] text-slate-500 mt-1" }, "Single pile — enter the p-multiplier directly.")
      : !py ? e("div", { className: "text-[9px] text-slate-500 mt-1" }, "Needs the built-in nonlinear p-y analysis (Module 02 lateral basis). With an external LPILE moment, enter the row f", e("sub", null, "m"), " in LPILE.")
      : on ? e("div", { className: "flex items-center gap-2 mt-1.5 text-[9.5px] font-mono-tech" },
          e("span", { className: "text-slate-600" }, "modifier on row f", e("sub", null, "m")),
          e(PdNumIn, { type: "number", step: 0.05, min: 0, "aria-label": "Modifier on the row p-multiplier", value: I.groupPmMod != null ? I.groupPmMod : 1,
            onChange: ev => set('groupPmMod', parseFloat(ev.target.value)), className: "w-16 font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300" }),
          e("span", { className: "text-slate-400" }, "default 1.00; the p-multiplier field (" + fmt(I.pyPM || 1, 2) + ") is not used while this is on"))
      : null,
    // F39 (O50): H-pile web direction on the group plan (optional saved field hpGroupWebDir)
    on && I.pileType === "hpile" ? e("div", { className: "mt-1.5 text-[9.5px] font-mono-tech" },
      e("div", { className: "flex items-center gap-2" },
        e("span", { className: "text-slate-600" }, "H-pile web parallel to"),
        e("select", { "aria-label": "H-pile web parallel to plan x or plan y", value: hpWebDirOf(I) || "", onChange: ev => set('hpGroupWebDir', ev.target.value),
          className: "font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300 bg-white" },
          e("option", { value: "" }, "not set (Bending axis for every direction)"),
          e("option", { value: "x" }, "plan x"),
          e("option", { value: "y" }, "plan y"))),
      e("div", { className: "text-[8.5px] text-slate-500 mt-0.5 leading-snug" }, hpWebOn(I)
        ? "Group rows: Vₓ bends the " + hpAxTxt(hpAxisOfDir(I, "x")) + " axis, V_y the " + hpAxTxt(hpAxisOfDir(I, "y")) + " axis (a load parallel to the web bends the strong axis); a row with both is checked about both axes with the AASHTO 6.9.2.2.1 biaxial interaction; P_cr (Module 10) about the weak axis. Manual cases keep the Bending axis (" + hpAxTxt(I.hpAxis) + ")."
        : "Not set: every load direction bends the selected Bending axis (" + hpAxTxt(I.hpAxis) + "), as before.")) : null);
}
function PmRowTable({ info, print }) {
  const e = React.createElement;
  if (!info || !info.rows) return null;
  if (info.biax) return PmBiaxTable({ info, print });
  const fR = v => v == null || !isFinite(v) ? "—" : fmt(v, 2);
  const showMod = Math.abs((info.mod || 1) - 1) > 1e-9;
  const th = print ? { padding: "2px 4px", textAlign: "left", fontFamily: "monospace", color: "#475569", fontWeight: 600 } : undefined;
  const td = print ? { padding: "2px 4px" } : undefined;
  const eq = info.eq;   // F33: equal-deflection distribution (always present with the per-row toggle on)
  // F38 (O49): a single-direction Group row: which line of piles is row 1 for its load direction
  const dir = info.dir || null, dAx = dir ? dir.axis : null;
  const rowName = rw => dAx ? dAx + "-row " + rw : "Row " + rw;
  const dirTxt = !dir ? null : (() => {
    const n = info.rows.length, ids = k => dir.explicit ? "" : " (piles " + pmDirRowPiles(dir, k, dir.nR, dir.nC).map(i => "P" + i).join(", ") + ")";
    const pos = dir.V > 0;
    return (dAx === "x"
      ? "Load direction: Vₓ only (" + fmt(dir.V, 2) + " kip per pile, " + (pos ? "+x" : "−x") + ") → the rows are perpendicular to x: the grid columns (constant x), " + dir.nC + " rows of " + dir.nR + " piles, fₘ for " + dir.nC + " rows. x-row 1 (leading) = the column at " + (pos ? "the largest x" : "the smallest x") + ids(1) + (n > 1 ? "; x-row " + n + " (trailing) = the column at " + (pos ? "the smallest x" : "the largest x") + ids(n) : "") + ". "
      : "Load direction: V_y only (" + fmt(dir.V, 2) + " kip per pile, " + (pos ? "+y" : "−y") + ") → the rows are perpendicular to y: the grid rows (constant y), " + dir.nR + " rows of " + dir.nC + " piles. y-row 1 (leading) = the row at " + (pos ? "the largest y" : "the smallest y") + ids(1) + (n > 1 ? "; y-row " + n + " (trailing) = the row at " + (pos ? "the smallest y" : "the largest y") + ids(n) : "") + ". ") +
      (dir.explicit ? "Rows on the generated " + dir.nR + " × " + dir.nC + " grid (the explicit pile coordinates are not used for the row distribution). " : "Pile numbers as in the group plan. ");
  })();
  const hdr = ["Row", ...(eq ? ["n piles"] : []), "fₘ", ...(showMod ? ["p-mult used"] : []), ...(eq ? ["V per pile (kip)", "share"] : []), "Mₘₐₓ (kip·ft)", eq ? "y₀ = y_cap (in)" : "y₀ (in)", "flexure D/C", "combined D/C", "lateral status"];
  return e("div", { className: print ? "rpt-avoid" : "pd-pmrows mb-2", style: print ? { marginBottom: "8px" } : undefined },
    e("div", print ? { style: { fontSize: "9px", fontWeight: 700, color: "#16304F", marginBottom: "2px" } } : { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" },
      "Group p-multipliers by row" + (eq ? ", equal head deflection" : "") + (dAx ? " — load along " + dAx : "") + " — governing " + pmGovTxt(info) + " (fₘ = " + fmt(info.govFm, 2) + (showMod ? ", p-mult = " + fmt(info.govPm, 3) : "") + (eq && info.govV != null ? ", V = " + fmt(info.govV, 2) + " kip" : "") + ")"),
    e("table", print ? { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } } : { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
      e("thead", null, e("tr", print ? { style: { borderBottom: "1px solid #cbd5e1" } } : { className: "text-slate-400" },
        hdr.map((h, i) => e(print ? "th" : "td", { key: i, className: print ? undefined : "pr-2", style: th }, h)))),
      e("tbody", null, info.rows.map((rw, i) => {
        const gov = i === info.gov;
        return e("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: gov ? "rgba(201,98,46,0.10)" : "transparent", fontWeight: gov ? 700 : 400 } },
          e("td", { className: print ? undefined : "py-0.5 pr-2", style: td }, rowName(rw.row) + (rw.row === 1 ? " (leading)" : "") + (gov ? " ◀ governs" : "")),
          eq ? e("td", { className: print ? undefined : "pr-2", style: td }, rw.n != null ? String(rw.n) : "—") : null,
          e("td", { className: print ? undefined : "pr-2", style: td }, fmt(rw.fm, 2)),
          showMod ? e("td", { className: print ? undefined : "pr-2", style: td }, fmt(rw.pm, 3)) : null,
          eq ? e("td", { className: print ? undefined : "pr-2", style: td }, rw.V == null ? "—" : fmt(rw.V, 3)) : null,
          eq ? e("td", { className: print ? undefined : "pr-2", style: td }, rw.share == null ? "—" : fmt(rw.share * 100, 1) + " %") : null,
          e("td", { className: print ? undefined : "pr-2", style: Object.assign({}, td, rw.noConv ? { color: "#b23b3b" } : {}) }, rw.noConv ? "did not converge" : fR(rw.Mmax)),
          e("td", { className: print ? undefined : "pr-2", style: td }, rw.y0 == null ? "—" : fmt(rw.y0, 3)),
          e("td", { className: print ? undefined : "pr-2", style: td }, rw.noConv ? "NG" : fR(rw.flexR)),
          e("td", { className: print ? undefined : "pr-2", style: td }, rw.noConv ? "NG" : fR(rw.combR)),
          e("td", { style: Object.assign({}, td, { color: rw.latPass && rw.shearOK !== false ? "#2f6f3e" : "#b23b3b" }) }, rw.latPass && rw.shearOK !== false ? "OK" : "NG" + (rw.ngParts && rw.ngParts.length && !rw.noConv ? " (" + rw.ngParts.join(", ") + ")" : "")));
      }))),
    info.otherNG && info.otherNG.length ? e("div", print ? { style: { fontSize: "8px", color: "#B91C1C", fontWeight: 700, marginTop: "2px" } } : { className: "text-[9px] mt-1 leading-snug font-semibold", style: { color: "#b23b3b" } },
      "✗ " + info.otherNG.map(o => rowName(o.row) + ": " + (o.parts && o.parts.length ? o.parts.join(", ") : "lateral check") + " NG").join("; ") +
      " — also NG; the governing row shown is the failing row with the largest flexure / combined D/C, and the overall result is NG.") : null,
    e("div", print ? { style: { fontSize: "7.5px", color: "#64748b", marginTop: "2px" } } : { className: "text-[8.5px] text-slate-500 mt-0.5 leading-snug" },
      dirTxt ? e("b", { className: print ? undefined : "text-[var(--blueprint)]", style: print ? { color: "#16304F" } : undefined }, dirTxt) : null,
      info.hpAx ? e("b", { className: print ? undefined : "text-[var(--blueprint)]", style: print ? { color: "#16304F" } : undefined }, hpWebDirTxt(info.hpAx)) : null,
      (eq
        ? "Rigid cap, equal head deflection: the case's lateral load " + fmt(eq.Vpile, 2) + " kip × " + eq.N + " piles = " + fmt(eq.Vtot, 2) + " kip is shared so every row has the same head deflection" +
          (eq.ok ? " y_cap = " + fmt(eq.yCap, 4) + " in; Σ n·V = " + fmt(eq.sumNV, 3) + " kip, largest row y₀ difference from y_cap " + (eq.spread != null && Math.abs(eq.yCap) > 1e-12 ? (eq.spread / Math.abs(eq.yCap) * 100).toFixed(4) + " %" : "0") + " (tolerance " + fmt(eq.tolRel * 100, 2) + " % of y_cap or " + Number(eq.tolAbs).toFixed(5) + " in); " + eq.it + " iteration" + (eq.it === 1 ? "" : "s") + ", " + eq.nSolves + " extra p-y solves. "
            : " — NOT achieved: " + eq.why + "; the lateral checks are NG. ") +
          "Each row: the case's axial load, head moment and head condition, its own shear V, p-multiplier = row fₘ × modifier (" + fmt(info.mod || 1, 2) + "); fₘ from " + info.srcLabel + " at s = " + fmt(info.s_dia, 2) + " × " + (info.Blbl || "bond dia") + ". "
        : "Each row solved with the active case's per-pile loads and p-multiplier = row fₘ × modifier (" + fmt(info.mod || 1, 2) + "); fₘ from " + info.srcLabel + " at s = " + fmt(info.s_dia, 2) + " × " + (info.Blbl || "bond dia") + ". ") +
      "Governing row = largest D/C of flexure / combined (a row that did not converge governs, NG; ties → larger Mₘₐₓ); when any row's lateral status is NG, the failing row with the largest D/C governs. " +
      "Lateral status = flexure, combined" + " and stability (micropile: also casing extension)" + (eq ? "; each row's checks use its own V (H-pile: also shear)" : "") + ". The lateral results, graphs and checks shown are the governing row's."));
}
// F36 (O47): per-pile table of a biaxial Group row (per-direction equal-deflection distribution)
function PmBiaxTable({ info, print }) {
  const e = React.createElement;
  const b = info.biax;
  if (b.hp) return PmBiaxHpTable({ info, print });   // F39 (O50): H-pile, web direction set
  const fR = v => v == null || !isFinite(v) ? "—" : fmt(v, 2);
  const showMod = Math.abs((info.mod || 1) - 1) > 1e-9;
  const th = print ? { padding: "2px 4px", textAlign: "left", fontFamily: "monospace", color: "#475569", fontWeight: 600 } : undefined;
  const td = print ? { padding: "2px 4px" } : undefined;
  const cls = print ? undefined : "pr-2";
  const hdr = ["Pile", "x-row", "y-row", "fₘ,x", "fₘ,y", "fₘ used", ...(showMod ? ["p-mult used"] : []), "Vₓ (kip)", "V_y (kip)", "V (kip)", "Mₘₐₓ (kip·ft)", "y₀ (in)", "flexure D/C", "combined D/C", "lateral status"];
  const rowsTxt = (eq, fm, nPer, Vp, dir, nRw) => (eq.ok
    ? dir + ": " + fmt(Vp, 2) + " kip × " + eq.N + " piles = " + fmt(eq.Vtot, 2) + " kip over " + nRw + " rows of " + nPer + " (" + eq.V.map((v, k) => "row " + (k + 1) + " fₘ " + fmt(fm[k], 2) + ": " + fmt(v, 3) + " kip, " + fmt(nPer * v / eq.Vtot * 100, 1) + " %").join("; ") + "), y_cap = " + fmt(eq.yCap, 4) + " in, " + eq.it + " iteration" + (eq.it === 1 ? "" : "s") + ". "
    : dir + ": NOT achieved — " + eq.why + ". ");
  return e("div", { className: print ? "rpt-avoid" : "pd-pmrows mb-2", style: print ? { marginBottom: "8px" } : undefined },
    e("div", print ? { style: { fontSize: "9px", fontWeight: 700, color: "#16304F", marginBottom: "2px" } } : { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" },
      "Group p-multipliers, biaxial shear — equal head deflection per direction — governing pile " + info.govRow + " (fₘ = " + fmt(info.govFm, 2) + (showMod ? ", p-mult = " + fmt(info.govPm, 3) : "") + ", V = " + fmt(info.govV, 2) + " kip)"),
    e("table", print ? { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } } : { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
      e("thead", null, e("tr", print ? { style: { borderBottom: "1px solid #cbd5e1" } } : { className: "text-slate-400" },
        hdr.map((h, i) => e(print ? "th" : "td", { key: i, className: cls, style: th }, h)))),
      e("tbody", null, b.piles.map((p, i) => {
        const gov = i === info.gov, ok = p.latPass && p.shearOK !== false;
        return e("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: gov ? "rgba(201,98,46,0.10)" : "transparent", fontWeight: gov ? 700 : 400 } },
          e("td", { className: cls, style: td }, "P" + p.id + (gov ? " ◀ governs" : "")),
          e("td", { className: cls, style: td }, String(p.kX + 1)),
          e("td", { className: cls, style: td }, String(p.kY + 1)),
          e("td", { className: cls, style: td }, fmt(p.fmX, 2)),
          e("td", { className: cls, style: td }, fmt(p.fmY, 2)),
          e("td", { className: cls, style: td }, fmt(p.fm, 2)),
          showMod ? e("td", { className: cls, style: td }, fmt(p.pm, 3)) : null,
          e("td", { className: cls, style: td }, fmt(p.Vx, 3)),
          e("td", { className: cls, style: td }, fmt(p.Vy, 3)),
          e("td", { className: cls, style: td }, fmt(p.V, 3)),
          e("td", { className: cls, style: Object.assign({}, td, p.noConv ? { color: "#b23b3b" } : {}) }, p.noConv ? "did not converge" : fR(p.Mmax)),
          e("td", { className: cls, style: td }, p.y0 == null ? "—" : fmt(p.y0, 3)),
          e("td", { className: cls, style: td }, p.noConv ? "NG" : fR(p.flexR)),
          e("td", { className: cls, style: td }, p.noConv ? "NG" : fR(p.combR)),
          e("td", { style: Object.assign({}, td, { color: ok ? "#2f6f3e" : "#b23b3b" }) }, ok ? "OK" : "NG" + (p.ngParts && p.ngParts.length && !p.noConv ? " (" + p.ngParts.join(", ") + ")" : "")));
      }))),
    info.otherNG && info.otherNG.length ? e("div", print ? { style: { fontSize: "8px", color: "#B91C1C", fontWeight: 700, marginTop: "2px" } } : { className: "text-[9px] mt-1 leading-snug font-semibold", style: { color: "#b23b3b" } },
      "✗ " + info.otherNG.map(o => o.row + ": " + (o.parts && o.parts.length ? o.parts.join(", ") : "lateral check") + " NG").join("; ") +
      " — also NG; the governing pile shown is the failing pile with the largest flexure / combined D/C, and the overall result is NG.") : null,
    e("div", print ? { style: { fontSize: "7.5px", color: "#64748b", marginTop: "2px" } } : { className: "text-[8.5px] text-slate-500 mt-0.5 leading-snug" },
      "Biaxial cap shear (per pile Vₓ = " + fmt(b.VxP, 2) + ", V_y = " + fmt(b.VyP, 2) + " kip): each direction is shared between the rows perpendicular to it for equal head deflection (rigid cap) — " +
      rowsTxt(b.eqX, b.fmX, b.nR, Math.abs(b.VxP), "Vₓ over the x-rows (grid columns)", b.nC) +
      rowsTxt(b.eqY, b.fmY, b.nC, Math.abs(b.VyP), "V_y over the y-rows (grid rows)", b.nR) +
      "Row 1 = the leading row in the direction of that load component. Each pile: V = √(Vₓ² + V_y²) of its two rows, solved and checked with p-multiplier = the smaller of its two row fₘ × modifier (" + fmt(info.mod || 1, 2) + ") (conservative; the pile's single p-y width / bending axis — verify); the case's axial load, head moment and head condition. fₘ from " + info.srcLabel + " at s = " + fmt(info.s_dia, 2) + " × " + (info.Blbl || "bond dia") + ". " +
      "Governing pile = largest D/C of flexure / combined (a pile that did not converge governs, NG; ties → larger Mₘₐₓ); when any pile's lateral status is NG, the failing pile with the largest D/C governs. The lateral results, graphs and checks shown are the governing pile's. " + b.nSolves + " p-y solves."));
}
// F39 (O50): the section axis a single-direction Group row is checked about (web direction set)
function hpWebDirTxt(h) {
  const strong = hpAxN(h.ax) === "strong";
  return "H-pile web ∥ plan " + h.web + ": " + (h.dir === "x" ? "Vₓ" : "V_y") + " is " + (h.web === h.dir ? "parallel" : "normal") + " to the web → bends the " + hpAxTxt(h.ax) + " axis (p-y width " + (strong ? "b_f" : "d") + ", EI = E·I" + (strong ? "x" : "y") + ", M_r, V_r, P_n of that axis; s/B with that B). ";
}
// F39 (O50): per-pile table of a biaxial H-pile Group row with the web direction set: each pile
// checked about both section axes, AASHTO 6.9.2.2.1 biaxial interaction
function PmBiaxHpTable({ info, print }) {
  const e = React.createElement;
  const b = info.biax, H = b.hp;
  const fR = v => v == null || !isFinite(v) ? "—" : fmt(v, 2);
  const showMod = Math.abs((info.mod || 1) - 1) > 1e-9;
  const th = print ? { padding: "2px 4px", textAlign: "left", fontFamily: "monospace", color: "#475569", fontWeight: 600 } : undefined;
  const td = print ? { padding: "2px 4px" } : undefined;
  const cls = print ? undefined : "pr-2";
  const axS = a => hpAxN(a) === "weak" ? "weak" : "strong";
  const hdr = ["Pile", "x-row", "y-row", "fₘ,x", "fₘ,y", ...(showMod ? ["p-mult x / y"] : []), "Vₓ (kip)", "V_y (kip)", "M_ux (kip·ft)", "M_uy (kip·ft)", "y₀ = √(yₓ²+y_y²) (in)", "flexure D/C", "biaxial interaction", "lateral status"];
  const rowsTxt = (eq, fm, nPer, Vp, dir, nRw) => (eq.ok
    ? dir + ": " + fmt(Vp, 2) + " kip × " + eq.N + " piles = " + fmt(eq.Vtot, 2) + " kip over " + nRw + " rows of " + nPer + " (" + eq.V.map((v, k) => "row " + (k + 1) + " fₘ " + fmt(fm[k], 2) + ": " + fmt(v, 3) + " kip, " + fmt(nPer * v / eq.Vtot * 100, 1) + " %").join("; ") + "), y_cap = " + fmt(eq.yCap, 4) + " in, " + eq.it + " iteration" + (eq.it === 1 ? "" : "s") + ". "
    : dir + ": NOT achieved — " + eq.why + ". ");
  const gp = b.piles[info.gov];
  return e("div", { className: print ? "rpt-avoid" : "pd-pmrows mb-2", style: print ? { marginBottom: "8px" } : undefined },
    e("div", print ? { style: { fontSize: "9px", fontWeight: 700, color: "#16304F", marginBottom: "2px" } } : { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" },
      "Group p-multipliers, biaxial shear, H-pile web ∥ plan " + H.web + " — each direction about its own section axis — governing pile " + info.govRow + " (Vₓ = " + fmt(gp.Vx, 2) + ", V_y = " + fmt(gp.Vy, 2) + " kip)"),
    e("table", print ? { style: { width: "100%", borderCollapse: "collapse", fontSize: "8.5px" } } : { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
      e("thead", null, e("tr", print ? { style: { borderBottom: "1px solid #cbd5e1" } } : { className: "text-slate-400" },
        hdr.map((h, i) => e(print ? "th" : "td", { key: i, className: cls, style: th }, h)))),
      e("tbody", null, b.piles.map((p, i) => {
        const gov = i === info.gov, ok = p.latPass && p.shearOK !== false;
        return e("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: gov ? "rgba(201,98,46,0.10)" : "transparent", fontWeight: gov ? 700 : 400 } },
          e("td", { className: cls, style: td }, "P" + p.id + (gov ? " ◀ governs" : "")),
          e("td", { className: cls, style: td }, String(p.kX + 1)),
          e("td", { className: cls, style: td }, String(p.kY + 1)),
          e("td", { className: cls, style: td }, fmt(p.fmX, 2)),
          e("td", { className: cls, style: td }, fmt(p.fmY, 2)),
          showMod ? e("td", { className: cls, style: td }, fmt(p.pmX, 3) + " / " + fmt(p.pmY, 3)) : null,
          e("td", { className: cls, style: td }, fmt(p.Vx, 3)),
          e("td", { className: cls, style: td }, fmt(p.Vy, 3)),
          e("td", { className: cls, style: Object.assign({}, td, p.noConv ? { color: "#b23b3b" } : {}) }, p.noConv ? "did not converge" : fR(p.Mux)),
          e("td", { className: cls, style: Object.assign({}, td, p.noConv ? { color: "#b23b3b" } : {}) }, p.noConv ? "did not converge" : fR(p.Muy)),
          e("td", { className: cls, style: td }, p.y0 == null ? "—" : fmt(p.y0, 3)),
          e("td", { className: cls, style: td }, p.noConv ? "NG" : fR(p.flexR)),
          e("td", { className: cls, style: td }, p.noConv ? "NG" : fR(p.combR)),
          e("td", { style: Object.assign({}, td, { color: ok ? "#2f6f3e" : "#b23b3b" }) }, ok ? "OK" : "NG" + (p.ngParts && p.ngParts.length && !p.noConv ? " (" + p.ngParts.join(", ") + ")" : "")));
      }))),
    info.otherNG && info.otherNG.length ? e("div", print ? { style: { fontSize: "8px", color: "#B91C1C", fontWeight: 700, marginTop: "2px" } } : { className: "text-[9px] mt-1 leading-snug font-semibold", style: { color: "#b23b3b" } },
      "✗ " + info.otherNG.map(o => o.row + ": " + (o.parts && o.parts.length ? o.parts.join(", ") : "lateral check") + " NG").join("; ") +
      " — also NG; the governing pile shown is the failing pile with the largest flexure / biaxial D/C, and the overall result is NG.") : null,
    e("div", print ? { style: { fontSize: "7.5px", color: "#64748b", marginTop: "2px" } } : { className: "text-[8.5px] text-slate-500 mt-0.5 leading-snug" },
      e("b", { className: print ? undefined : "text-[var(--blueprint)]", style: print ? { color: "#16304F" } : undefined },
        "H-pile web ∥ plan " + H.web + ": Vₓ bends the " + hpAxTxt(H.axX) + " axis (p-y width " + (axS(H.axX) === "strong" ? "b_f" : "d") + ", s/B = " + fmt(H.sdX, 2) + "), V_y the " + hpAxTxt(H.axY) + " axis (p-y width " + (axS(H.axY) === "strong" ? "b_f" : "d") + ", s/B = " + fmt(H.sdY, 2) + "). "),
      "Biaxial cap shear (per pile Vₓ = " + fmt(b.VxP, 2) + ", V_y = " + fmt(b.VyP, 2) + " kip): each direction is shared between the rows perpendicular to it for equal head deflection (rigid cap), each about its own axis — " +
      rowsTxt(b.eqX, b.fmX, b.nR, Math.abs(b.VxP), "Vₓ over the x-rows (grid columns)", b.nC) +
      rowsTxt(b.eqY, b.fmY, b.nC, Math.abs(b.VyP), "V_y over the y-rows (grid rows)", b.nR) +
      "Row 1 = the leading row in the direction of that load component. Each pile: two p-y solves and two section checks — its x-row share Vₓ about the " + axS(H.axX) + " axis with p-multiplier fₘ,x × modifier, its y-row share V_y about the " + axS(H.axY) + " axis with fₘ,y × modifier (" + fmt(info.mod || 1, 2) + "); the case's axial load, head moment and head condition. " +
      "Biaxial interaction, AASHTO LRFD 10th Ed. 6.9.2.2.1 (Eq. 6.9.2.2.1-1 / -2, or -3 where an element is not compact for flexure): P_r = φ_c·min(P_n,x, P_n,y); M_ux and M_uy = the maximum moment of each solve (they may occur at different depths, so their sum is conservative); M_r = φ_f·M_n per axis (Module 04). " +
      "Flexure D/C = the larger M_u/φM_n of the two axes; shear, stability and head fixity are checked per axis (both must pass); either axis not converging is NG. y₀ = √(yₓ² + y_y²); the large-deflection warning compares it with the smaller p-y width. " +
      "Governing pile = largest D/C of flexure / biaxial interaction (a pile that did not converge governs, NG; ties → larger Mₘₐₓ); when any pile's lateral status is NG, the failing pile with the largest D/C governs. " +
      "Modules 02 / 04 / 05 / 07, the graphs and the report show the governing pile about its governing axis (" + (gp.govAx === "x" ? "the Vₓ share, " + axS(H.axX) : "the V_y share, " + axS(H.axY)) + " axis: the larger M_u/M_r), with the biaxial values. fₘ from " + info.srcLabel + ". " + b.nSolves + " p-y solves."));
}
/* F39 (O50): Modules 04 / 05 / 07 (screen and report) for the governing pile of a biaxial H-pile
   Group row with the web direction set: hs.biax (hpBiaxCombine + axX / axY). */
function hpBiaxAxLbl(a) { return hpAxN(a) === "weak" ? "weak (y–y)" : "strong (x–x)"; }
function HpBiaxFlex({ hs }) {
  const b = hs && hs.biax; if (!b) return null;
  const e = React.createElement;
  return e("div", { className: "mt-2" },
    e(RptHeading, { n: "3", title: "Biaxial Group row — both section axes", code: "F39 · H-pile web direction set" }),
    b.noConv ? e(RptCheck, { pass: false, eq: PY_NC_TEX }) : e("div", null,
      e(Calc, { label: "Vₓ share, " + hpBiaxAxLbl(b.axX) + " axis", eq: `\\dfrac{M_{ux}}{\\phi_fM_{nx}}=\\dfrac{${fmt(b.Mux, 1)}}{${fmt(b.phiMnx, 1)}}=${fmt(b.flexRx, 3)}`, note: "Vₓ = " + fmt(b.Vux, 2) + " kip" }),
      e(Calc, { label: "V_y share, " + hpBiaxAxLbl(b.axY) + " axis", eq: `\\dfrac{M_{uy}}{\\phi_fM_{ny}}=\\dfrac{${fmt(b.Muy, 1)}}{${fmt(b.phiMny, 1)}}=${fmt(b.flexRy, 3)}`, note: "V_y = " + fmt(b.Vuy, 2) + " kip" }),
      e(RptCheck, { pass: b.flexPass, eq: `\\max\\left(\\dfrac{M_{ux}}{\\phi_fM_{nx}},\\dfrac{M_{uy}}{\\phi_fM_{ny}}\\right)=${fmt(b.flexR, 3)}\\ ${b.flexPass ? "\\le" : ">"}\\ 1.0` })),
    e("div", { className: "text-[9px] text-slate-500 mt-1 leading-snug" }, "Each pile of a biaxial Group row is solved twice: its x-row share Vₓ about the axis a load along x bends, its y-row share V_y about the other axis. The values above the line are the axis shown in the graphs (the larger M_u/M_r); both axes must pass. The combined check (Module 05) adds the two."));
}
// Pn: P_n from the P_cr ramp (nonlinear P-crit selected and computed), else null (min(P_n,x, P_n,y) of the two checks)
function HpBiaxComb({ hs, Pn: PnOv }) {
  const b = hs && hs.biax; if (!b) return null;
  const e = React.createElement;
  if (b.noConv) return e("div", null, e(RptCheck, { pass: false, eq: PY_NC_TEX }));
  const Pn = PnOv != null ? PnOv : b.Pn;
  const Pr = Pn != null && b.phiC != null ? b.phiC * Pn : null;
  if (!(Pr > 0)) return e("div", { className: "text-[10px] text-slate-500 italic" }, "Nominal axial resistance not available — the biaxial interaction is not evaluated.");
  const PuPr = hs.STL / Pr, sM = (b.mx || 0) + (b.my || 0);
  const itB = hpInteract(PuPr, sM, !!(hs.mnd && hs.mnd.compact)), lo = itB.branch === "<0.2", eq3 = itB.branch === "-3", ratio = itB.ratio, pass = ratio <= 1.0;   // PDA-D6
  return e("div", null,
    e(Narr, null, "Biaxial Group row, H-pile web direction set (F39): the pile carries Vₓ about the " + hpBiaxAxLbl(b.axX) + " axis and V_y about the " + hpBiaxAxLbl(b.axY) + " axis, so the interaction takes both flexural ratios. ", e(RTex, { tex: "M_{ux}" }), " and ", e(RTex, { tex: "M_{uy}" }), " are the maximum moments of the two p-y solves; they may occur at different depths, so adding them is conservative."),
    e(RptHeading, { n: "1", title: "Factored resistances", code: "AASHTO 6.9.2.1 / 6.12" }),
    e(Calc, { label: "Axial", eq: `P_r=\\phi_c\\min(P_{n,x},P_{n,y})=${fmt(b.phiC, 2)}\\times\\min(${fmt(PnOv != null ? PnOv : b.PnX, 0)},${fmt(PnOv != null ? PnOv : b.PnY, 0)})=${fmt(Pr, 0)}\\ \\text{kip}`, cite: PnOv != null ? "P_n from the P_cr ramp (weak axis)" : "φc=" + fmt(b.phiC, 2) }),
    e(Calc, { label: "Flexure, Vₓ axis", eq: `M_{rx}=\\phi_fM_n=${fmt(b.Mrx, 1)}\\ \\text{kip}\\cdot\\text{ft}`, cite: hpBiaxAxLbl(b.axX) }),
    e(Calc, { label: "Flexure, V_y axis", eq: `M_{ry}=\\phi_fM_n=${fmt(b.Mry, 1)}\\ \\text{kip}\\cdot\\text{ft}`, cite: hpBiaxAxLbl(b.axY) }),
    e(RptHeading, { n: "2", title: "Demand ratios", code: "" }),
    e(Calc, { label: "Axial ratio", eq: `\\dfrac{P_u}{P_r}=\\dfrac{${fmt(hs.STL, 0)}}{${fmt(Pr, 0)}}=${fmt(PuPr, 3)}`, cite: eq3 ? "" : lo ? "< 0.2" : "≥ 0.2" }),
    e(Calc, { label: "Flexural ratios", eq: `\\dfrac{M_{ux}}{M_{rx}}+\\dfrac{M_{uy}}{M_{ry}}=\\dfrac{${fmt(b.Mux, 1)}}{${fmt(b.Mrx, 1)}}+\\dfrac{${fmt(b.Muy, 1)}}{${fmt(b.Mry, 1)}}=${fmt(b.mx, 3)}+${fmt(b.my, 3)}=${fmt(sM, 3)}` }),
    e(RptHeading, { n: "3", title: "Biaxial interaction", code: hpEqLbl(itB.branch) + (eq3 ? " (not all elements compact for flexure)" : "") }),   // PDA-D6
    e(Calc, { label: "Interaction value", eq: eq3 ? `\\dfrac{P_u}{P_r}+\\dfrac{M_{ux}}{M_{rx}}+\\dfrac{M_{uy}}{M_{ry}}=${fmt(PuPr, 3)}+${fmt(sM, 3)}` : lo ? `\\dfrac{P_u}{2P_r}+\\left(\\dfrac{M_{ux}}{M_{rx}}+\\dfrac{M_{uy}}{M_{ry}}\\right)=${fmt(PuPr / 2, 3)}+${fmt(sM, 3)}` : `\\dfrac{P_u}{P_r}+\\dfrac{8}{9}\\left(\\dfrac{M_{ux}}{M_{rx}}+\\dfrac{M_{uy}}{M_{ry}}\\right)=${fmt(PuPr, 3)}+${fmt(8 / 9 * sM, 3)}`, result: `=${fmt(ratio, 3)}` }),
    e(RptCheck, { pass, eq: `\\text{D/C}=${fmt(ratio, 3)}\\ ${pass ? "\\le" : ">"}\\ 1.0` }));
}
function HpBiaxShear({ hs }) {
  const b = hs && hs.biax; if (!b) return null;
  const e = React.createElement;
  return e("div", { className: "mt-2" },
    e(RptHeading, { n: "3", title: "Biaxial Group row — shear on both axes", code: "F39" }),
    e(Calc, { label: "Vₓ share, " + hpBiaxAxLbl(b.axX) + " axis", eq: `V_{ux}=${fmt(b.Vux, 2)}\\ ${b.shearX ? "\\le" : ">"}\\ \\phi_vV_{nx}=${fmt(b.phiVnx, 1)}\\ \\text{kip}` }),
    e(Calc, { label: "V_y share, " + hpBiaxAxLbl(b.axY) + " axis", eq: `V_{uy}=${fmt(b.Vuy, 2)}\\ ${b.shearY ? "\\le" : ">"}\\ \\phi_vV_{ny}=${fmt(b.phiVny, 1)}\\ \\text{kip}` }),
    e(RptCheck, { pass: b.shearX && b.shearY, eq: `\\text{both axes: }V_u\\le\\phi_vV_n` }));
}
function GroupPlan({ I, g, sets }) {
  return GroupPlanDir({ I, g, sets: sets || [{ axis: "y", V: 1, nR: g.nRows, nC: g.nCols, rows: g.pMultipliers.map((p, i) => ({ row: i + 1, fm: p.fm != null ? p.fm : p })) }], gen: !sets });   // PDGP: one figure (before: a second one without pile numbers)
}

// F38b (O53): group plan for the active Group row's load direction(s): +x right, +y up (as the
// workspace plan, pile P1 at the lower left); x-rows labelled above the columns, y-rows to the
// right of the rows; an arrow per load component.
function GroupPlanDir({ I, g, sets, gen }) {
  const s = g.s_in, D = g.dh_in, nR = sets[0].nR, nC = sets[0].nC;
  const shapes = [], anns = [];
  const explicit = Array.isArray(I.groupPiles) && I.groupPiles.length > 0;
  const VA = a => { const q = sets.find(t => t.axis === a); return q ? q.V : 0; }, web = pdPlanWeb(I, VA("x"), VA("y"));
  // cap outline, when the cap plan is defined and holds the generated grid (ft -> in, pile P1 at 0,0)
  const grid = []; for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) grid.push({ xg: ci * s / 12, yg: ri * s / 12 });
  const cap = !explicit && I.capL > 0 && I.capW > 0 && !pdCapOff(I, grid).length ? [((I.capCx || 0) - I.capL / 2) * 12, ((I.capCx || 0) + I.capL / 2) * 12, ((I.capCy || 0) - I.capW / 2) * 12, ((I.capCy || 0) + I.capW / 2) * 12] : null;
  if (cap) shapes.push({ type: "rect", xref: "x", yref: "y", x0: cap[0], x1: cap[1], y0: cap[2], y1: cap[3], fillcolor: "rgba(148,163,184,0.12)", line: { color: "#64748b", width: 1.2 }, layer: "below" });
  const eR = cap ? Math.max(cap[1] - (nC - 1) * s, 0) : 0, eT = cap ? Math.max(cap[3] - (nR - 1) * s, 0) : 0, eL = cap ? Math.max(-cap[0], 0) : 0, eB = cap ? Math.max(-cap[2], 0) : 0;   // cap overhangs past the outer piles
  for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) {
    const x = ci * s, y = ri * s;
    if (web) shapes.push({ type: "path", xref: "x", yref: "y", path: "M" + pdHPts(I.hpD || 12, I.hpBf || 12, I.hpTf || 0, I.hpTw || 0, web).map(q => (x + q[0]) + "," + (y + q[1])).join(" L") + " Z", fillcolor: "rgba(20,48,74,0.85)", line: { color: "#14304a", width: 1 } });
    else shapes.push({ type: "circle", xref: "x", yref: "y", x0: x - D / 2, x1: x + D / 2, y0: y - D / 2, y1: y + D / 2,
      fillcolor: "rgba(20,48,74,0.75)", line: { color: "#14304a", width: 1 } });
    if (!explicit) anns.push({ x: x + D / 2, y: y + D / 2, xanchor: "left", yanchor: "bottom", showarrow: false, text: "P" + (ri * nC + ci + 1), font: { size: 8, family: PLOT_FONT, color: "#14304a" } });
  }
  const C = "#c9622e", G = "#2f6f3e";
  sets.forEach(st => {
    st.rows.forEach(p => {
      if (st.axis === "x") { const ci = st.V > 0 ? nC - p.row : p.row - 1; anns.push({ x: ci * s, y: (nR - 1) * s + Math.max(s * 0.55, eT + s * 0.15), yanchor: "bottom", showarrow: false, text: "x" + p.row + "<br>fₘ=" + fmt(p.fm, 2), font: { size: 8.5, family: PLOT_FONT, color: C } }); }
      else { const ri = st.V > 0 ? nR - p.row : p.row - 1; anns.push({ x: (nC - 1) * s + Math.max(s * 0.75, eR + s * 0.2), y: ri * s, xanchor: "left", showarrow: false, text: "y" + p.row + ": fₘ=" + fmt(p.fm, 2), font: { size: 8.5, family: PLOT_FONT, color: C } }); }
    });
    if (st.axis === "x") { const y0 = -Math.max(s * 0.8, eB + s * 0.3), xa = st.V > 0 ? -s * 0.4 : (nC - 1) * s + s * 0.4, xb = st.V > 0 ? (nC - 1) * s * 0.5 + s * 0.2 : (nC - 1) * s * 0.5 - s * 0.2;
      anns.push({ x: xb, y: y0, ax: xa, ay: y0, axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowcolor: G, arrowwidth: 2, text: "", font: { size: 9 } });
      anns.push({ x: xb, y: y0, xanchor: st.V > 0 ? "left" : "right", showarrow: false, text: " Vₓ ", font: { size: 9, family: PLOT_FONT, color: G } }); }
    else { const x0 = -Math.max(s * 0.8, eL + s * 0.3), ya = st.V > 0 ? -s * 0.4 : (nR - 1) * s + s * 0.4, yb = st.V > 0 ? (nR - 1) * s * 0.5 + s * 0.2 : (nR - 1) * s * 0.5 - s * 0.2;
      anns.push({ x: x0, y: yb, ax: x0, ay: ya, axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowcolor: G, arrowwidth: 2, text: "", font: { size: 9 } });
      anns.push({ x: x0, y: yb, yanchor: st.V > 0 ? "bottom" : "top", showarrow: false, text: "V_y", font: { size: 9, family: PLOT_FONT, color: G } }); }
  });
  const pad = s * 1.4;
  const H = Math.min(170 + nR * 42, 360);
  return /*#__PURE__*/React.createElement("div", { className: "bg-white rounded-sm p-2 border border-slate-200 mt-3" },
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Group plan (to scale) · s = " + fmt(g.s_dia, 1) + (g.Blbl === "B" ? "B" : "D") + (gen ? " \u00b7 rows for a load in the y direction" : " · rows of the active case's load direction" + (sets.length > 1 ? "s" : ""))),
    /*#__PURE__*/React.createElement(Plot, {
      data: [{ x: [0], y: [0], mode: "markers", marker: { size: 0.1, color: "rgba(0,0,0,0)" }, hoverinfo: "skip" }],
      layout: baseLayout({ height: H, margin: { l: 8, r: 8, t: 6, b: 6 }, shapes, annotations: anns, showlegend: false,
        xaxis: { range: [-Math.max(pad, eL + s * 0.7), (nC - 1) * s + Math.max(pad, eR + s * 0.6) + s * 2.2], visible: false },
        yaxis: { range: [-Math.max(pad, eB + s * 0.7), (nR - 1) * s + Math.max(pad, eT + s * 0.9)], visible: false, scaleanchor: "x", scaleratio: 1 } }),
      height: H }),
    /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-0.5 leading-snug" },
      "+x to the right, +y up (as the group workspace plan). " + sets.map(st => (st.axis === "x" ? "x-rows (above the columns): the grid columns, perpendicular to Vₓ" : "y-rows (right of the rows): the grid rows, perpendicular to V_y") + ", numbered from the leading line in the load direction (arrow)").join("; ") +
      "; fₘ = row p-multiplier (" + (g.pmSource === "rollins" ? "Rollins / FHWA legacy curve" : "AASHTO Table 10.7.2.4-1") + ")" + (explicit ? "; rows on the generated " + nR + " × " + nC + " grid (explicit pile coordinates not used for the rows)" : "") + ". η = " + fmt(g.eta, 2) + " axial efficiency."));
}

/* AASHTO LRFD Table C10.9.3.5.2-1 (modified after Sabatini et al. 2005):
   typical grout-to-ground bond nominal resistance (ksf) by soil/rock and
   micropile construction type. Ranges as [low, high]; N/A = null. Rock rows
   are Type A only. Values are for PRELIMINARY design; final bond must be
   verified by load testing (AASHTO 10.9.3.5.2). */
const ALPHAB_TABLE = [
  { soil: "Silt & Clay (some sand), soft–medium plastic", rock: false, A: [0.7, 1.4], B: [0.7, 2.0], C: [0.7, 2.5], D: [0.7, 3.0], E: [0.7, 2.0] },
  { soil: "Silt & Clay (some sand), stiff–very dense", rock: false, A: [0.7, 2.5], B: [1.4, 4.0], C: [2.0, 4.0], D: [2.0, 4.0], E: [1.4, 4.0] },
  { soil: "Sand (some silt), fine, loose–medium dense", rock: false, A: [1.4, 3.0], B: [1.4, 4.0], C: [2.0, 4.0], D: [2.0, 5.0], E: [1.4, 5.0] },
  { soil: "Sand (some silt, gravel), fine–coarse, med–very dense", rock: false, A: [2.0, 4.5], B: [2.5, 7.5], C: [3.0, 7.5], D: [3.0, 8.0], E: [2.5, 7.5] },
  { soil: "Gravel (some sand), medium–very dense", rock: false, A: [2.0, 5.5], B: [2.5, 7.5], C: [3.0, 7.5], D: [3.0, 8.0], E: [2.5, 7.5] },
  { soil: "Glacial Till (silt, sand, gravel), med–very dense, cemented", rock: false, A: [2.0, 4.0], B: [2.0, 6.5], C: [2.5, 6.5], D: [2.5, 7.0], E: [2.0, 6.5] },
  { soil: "Soft Shales (fresh–moderate fracturing)", rock: true, A: [4.3, 11.5], B: null, C: null, D: null, E: null },
  { soil: "Slates & Hard Shales (fresh–moderate fracturing)", rock: true, A: [10.8, 28.8], B: null, C: null, D: null, E: null },
  { soil: "Limestone (fresh–moderate fracturing)", rock: true, A: [21.6, 43.2], B: null, C: null, D: null, E: null },
  { soil: "Sandstone (fresh–moderate fracturing)", rock: true, A: [10.8, 36.0], B: null, C: null, D: null, E: null },
  { soil: "Granite & Basalt (fresh–moderate fracturing)", rock: true, A: [28.8, 87.7], B: null, C: null, D: null, E: null }
];
function AlphaBPicker({ I, set }) {
  const type = I.mpType || "A";
  const applyRow = idx => {
    const row = ALPHAB_TABLE[idx];
    if (!row) return;
    const rng = row[type];
    if (!rng) return;
    set('beta', rng[0]);                 // conservative LOW end (ksf)
    set('betaSource', { soil: row.soil, type: type, lo: rng[0], hi: rng[1], rock: row.rock });
  };
  const src = I.betaSource;
  return /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm border border-slate-200 bg-slate-50" },
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "AASHTO αᵇ lookup (Table C10.9.3.5.2-1)"),
    /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-1.5 mb-1.5 text-[10px] font-mono-tech" },
      /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Micropile type:"),
      ["A", "B", "C", "D", "E"].map(t => /*#__PURE__*/React.createElement("button", { key: t, onClick: () => set('mpType', t),
        className: "px-2 py-0.5 rounded-sm border " + (type === t ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300 text-slate-600") }, t))),
    /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1 leading-snug" },
      "A = gravity · B = pressure through casing · C = post-grouted (single) · D = post-grouted (multiple) · E = specialty. Rock rows are Type A only."),
    /*#__PURE__*/React.createElement("select", { className: "w-full font-mono-tech text-[10px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white", "aria-label": "Soil or rock type for bond value lookup", value: "sel",
      onChange: e => { if (e.target.value !== "sel") applyRow(parseInt(e.target.value)); } },
      /*#__PURE__*/React.createElement("option", { value: "sel" }, "— select soil / rock to set β —"),
      ALPHAB_TABLE.map((row, i) => {
        const rng = row[type];
        return /*#__PURE__*/React.createElement("option", { key: i, value: i, disabled: !rng },
          row.soil + (rng ? "  [" + rng[0] + "–" + rng[1] + " ksf]" : "  (N/A for Type " + type + ")"));
      })),
    src && /*#__PURE__*/React.createElement("div", { className: "mt-1.5 text-[9px] font-mono-tech leading-snug", style: { color: "#14304a" } },
      "✓ β set to ", /*#__PURE__*/React.createElement("b", null, fmt(src.lo, 1), " ksf"), " — the ", /*#__PURE__*/React.createElement("b", null, "conservative low end"),
      " of the ", fmt(src.lo, 1), "–", fmt(src.hi, 1), " ksf range for ", src.soil, " (Type ", src.type, "). ",
      /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "The high end requires load-test verification (AASHTO 10.9.3.5.2). This is a preliminary-design value."),
      src.rock ? /*#__PURE__*/React.createElement("div", { className: "mt-1 p-1 rounded-sm", style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f" } },
        /*#__PURE__*/React.createElement("b", null, "Rock socket:"), " this αᵇ covers AXIAL bond only. Lateral resistance in rock is NOT modeled by the sand/clay p-y curves — do not approximate rock as dense sand for lateral analysis; use a weak-rock p-y model (Reese 1997) or treat lateral fixity at the rock line by judgment.") : "")
  );
}

function GeoMirror({ label, val, unit }) {
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight" }, label),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-400 mb-1" }, "⇐ Pile Geometry panel"),
    /*#__PURE__*/React.createElement("div", { className: "w-full font-mono-tech text-[13px] px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-sm text-slate-600" }, fmt(val, 2), " ", unit || ""));
}


