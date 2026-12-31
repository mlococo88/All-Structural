/* apps/pile-designer/engine/lateral.js — the lateral result: rows, "did not converge", large-deflection warning, matched depth to fixity. */
const PY_NC_MSG = "Did not converge — the pile is likely unstable (buckling / P-Δ) at this load";
// shown (KaTeX) in place of a check comparison that needs the lateral solution
const PY_NC_TEX = "\\text{NG: the lateral p-y solve did not converge (no valid moment demand)}";
// summary-table / dashboard rows whose demand comes from the lateral solution
const PY_LAT_ROW = /^(Flexure|Combined axial \+ flexure|Combined \(interaction\)|Casing flexure|Combined loading \(casing-only|Combined \(casing\)|Combined loading \(CFST P-M\)|Combined \(CFST P-M\)|Casing past active moment zone|Uncased flexure|Tension \+ flexure|Casing shear)/;
/* PDTF / PDCV: the summary rows of the tension + flexure and casing shear checks, for the dashboard ("dash"), the printed report ("rep") and the Report tab ("pdr") */
function pdXRows(r, kind) {
  const o = [], add = (l, cap, u, dem, pass, art, link) => o.push(kind === "dash" ? [l, cap, dem, pass, art] : ["rep", "pdr"].includes(kind) ? [l, cap, u, dem, pass, "AASHTO " + art].concat(kind === "pdr" ? [link] : []) : null);
  if (r.tfx) add("Tension + flexure" + (kind === "dash" ? "" : " (D/C)"), 1.0, "", r.tfx.ratio, r.tfx.pass, "6.8.2.3", "tf/dc");
  if (r.casShear) add("Casing shear" + (kind === "dash" ? "" : " at joints"), r.casShear.phiVn, "kip", r.casShear.Vu, r.casShear.pass, "6.12.1.2.3c", "cv/dc");
  return o;
}
const pdTfTex = b => b === "-3" ? "\\dfrac{T_u}{P_r}+\\dfrac{M_u}{M_r}" : b === "<0.2" ? "\\dfrac{T_u}{2P_r}+\\dfrac{M_u}{M_r}" : "\\dfrac{T_u}{P_r}+\\dfrac{8}{9}\\dfrac{M_u}{M_r}";
const PD_TF_NOTE = "Checked for the active uplift case with its own moment. The equations are those of combined compression and flexure, with P_r = the factored tensile resistance (AASHTO LRFD 10th Ed. Art. 6.8.2.3).";
const PD_TF_NOTE0 = "Tension with flexure: the casing is not counted in tension (joint efficiency 0 %), so the central bar carries the uplift at the pile axis and the casing carries the bending; they are checked separately (Modules 09 and 04).";
// PDT2: which Tier 2 interaction governs (screen, printed report, Report tab)
const pdT2Note = t => t.extM ? "The moment entered for M_uy is used alone; the nonlinear p-y solve is shown for information and does not enter the check."
  : t.nlFail ? "NG: the nonlinear p-y solve does not reach the imposed displacement, so its moment isn't known. Check the soil layers and the pile length, or enter the moment from another analysis."
  : t.interaction_nl == null ? "The check uses the linear interaction (MassDOT constant-modulus basis)."
  : "The check takes the larger of the two interactions: linear (MassDOT constant-modulus basis) " + fmt(t.interaction, 3) + ", nonlinear p-y " + fmt(t.interaction_nl, 3) + ". The " + (t.nlGov ? "nonlinear" : "linear") + " one governs.";
const PD_CV_NOTE = "V_u is the largest shear along the pile from the lateral analysis (the head shear when the moment is typed in). The section is the threaded joint of the flexure check (wall t_r/2). F_cr uses only the length-independent expression, which is conservative. The uncased length has no separate shear check.";
// worked block on screen and in the printed report
function PdTfBlock({ r, I }) {
  const e = React.createElement, t = r.tfx;
  if (!t) return (I.pileType === "micropile" && r.tension && r.tension.enable && !(I.STL > 0) && !(r.tension.casJointEff > 0)) ? e("div", { className: "text-[10px] text-slate-500 mt-2 leading-snug" }, PD_TF_NOTE0) : null;
  return e("div", { className: "mt-2" }, e(RptHeading, { n: "", title: "Tension + flexure (uplift case)", code: "AASHTO 6.8.2.3" }),
    e(Calc, { label: "Tension ratio", eq: `\\dfrac{T_u}{P_r}=\\dfrac{${fmt(t.Tu, 1)}}{${fmt(t.Pr, 1)}}=${fmt(t.TuPr, 3)}`, note: t.hp ? "P_r = the factored tensile resistance (Module 09)" : "P_r = the cased section in tension, bar + casing at the joint efficiency (Module 09)" }),
    e(Calc, { label: "Flexural ratio", eq: t.biax ? `\\dfrac{M_{ux}}{M_{rx}}+\\dfrac{M_{uy}}{M_{ry}}=${fmt(t.MuMr, 3)}` : `\\dfrac{M_u}{M_r}=\\dfrac{${fmt(t.Mu, 1)}}{${fmt(t.Mr, 1)}}=${fmt(t.MuMr, 3)}` }),
    e(Calc, { label: "Interaction value", eq: pdTfTex(t.branch), result: `=${fmt(t.ratio, 3)}`, note: t.compact ? "compact for flexure" : "not compact for flexure: additive form" }),
    e(RptCheck, { pass: r.lateralNoConv ? false : t.pass, eq: r.lateralNoConv ? PY_NC_TEX : `\\text{D/C}=${fmt(t.ratio, 3)}\\ ${t.pass ? "\\le" : ">"}\\ 1.0` }),
    e("div", { className: "text-[10px] text-slate-500 mt-1 leading-snug" }, PD_TF_NOTE));
}
function PdCasShearBlock({ r }) {
  const e = React.createElement, v = r.casShear;
  if (!v) return null;
  return e("div", { className: "mt-3" }, e(RptHeading, { n: "", title: "Casing shear at the joints", code: "AASHTO 6.12.1.2.3c" }),
    e(Calc, { label: "Shear area at the joint", eq: `A_g=\\tfrac{\\pi}{4}(OD_r^2-ID_j^2)=\\tfrac{\\pi}{4}(${fmt(r.flex.OD_r, 3)}^2-${fmt(r.flex.IDj, 3)}^2)=${fmt(v.Agv, 2)}\\ \\text{in}^2` }),
    e(Calc, { label: "Shear buckling stress", eq: `F_{cr}=\\min\\!\\left(\\dfrac{0.78E}{(D/t)^{1.5}},\\,0.58f_{yc}\\right)=\\min(${fmt(v.FcrRaw, 1)},\\,${fmt(0.58 * v.Fy, 1)})=${fmt(v.Fcr, 1)}\\ \\text{ksi}`, note: "D/t = " + fmt(v.Dt, 1) }),
    e(Calc, { label: "Nominal shear resistance", eq: `V_n=0.5F_{cr}A_g=0.5(${fmt(v.Fcr, 1)})(${fmt(v.Agv, 2)})=${fmt(v.Vn, 1)}\\ \\text{kip}` }),
    e(RptCheck, { pass: v.pass, eq: r.lateralNoConv ? PY_NC_TEX : `\\phi_v V_n=${fmt(v.phi, 2)}(${fmt(v.Vn, 1)})=${fmt(v.phiVn, 1)}\\ ${v.pass ? "\\ge" : "<"}\\ V_u=${fmt(v.Vu, 1)}\\ \\text{kip}${v.z != null ? `\\quad(\\text{at }${fmt(v.z, 1)}\\text{ ft below grade; head }${fmt(v.VuHead, 1)})` : ""}` }),
    e("div", { className: "text-[10px] text-slate-500 mt-1 leading-snug" }, PD_CV_NOTE));
}
// Report tab items: { tf, cv } (null when not applicable)
function pdXItems(r, nc) {
  const AA10 = "AASHTO LRFD 10th Ed. ", t = r.tfx, v = r.casShear;
  return {
    tf: t ? pdrItem("tf", [{ title: "Tension + flexure (uplift case)", ref: AA10 + "Art. 6.8.2.3", steps: [
      pdrS("T", "Tension ratio (P_r = factored tensile resistance)", "\\frac{T_{u}}{P_{r}}", "", "\\frac{" + pdrN(t.Tu, 1) + "}{" + pdrN(t.Pr, 1) + "}", t.TuPr, "", 3),
      pdrS("M", "Flexural ratio" + (t.biax ? " (both axes)" : ""), "\\frac{M_{u}}{M_{r}}", "", t.biax ? "" : "\\frac{" + pdrN(t.Mu, 1) + "}{" + pdrN(t.Mr, 1) + "}", t.MuMr, "", 3),
      pdrS("dc", "Interaction" + (nc ? ": p-y did not converge" : ""), "D/C", pdTfTex(t.branch).replace(/dfrac/g, "frac"), "", t.ratio, "", 3, { ok: !!t.pass, note: PD_TF_NOTE })] }]) : null,
    cv: v ? pdrItem("cv", [{ title: "Casing shear at the joints", ref: AA10 + "Art. 6.12.1.2.3c", steps: [
      pdrS("A", "Shear area at the joint", "A_{g}", "\\frac{\\pi}{4}(OD_{r}^{2} \\minus ID_{j}^{2})", "\\frac{\\pi}{4}(" + pdrN(r.flex.OD_r, 3) + "^{2} \\minus " + pdrN(r.flex.IDj, 3) + "^{2})", v.Agv, "in^{2}", 2),
      pdrS("F", "Shear buckling stress (D/t = " + fmt(v.Dt, 1) + ")", "F_{cr}", "\\min(0.78E/(D/t)^{1.5},\\, 0.58f_{yc})", "\\min(" + pdrN(v.FcrRaw, 1) + ",\\, " + pdrN(0.58 * v.Fy, 1) + ")", v.Fcr, "ksi", 1),
      pdrS("Vn", "Nominal shear resistance", "V_{n}", "0.5F_{cr}A_{g}", "0.5(" + pdrN(v.Fcr, 1) + ")(" + pdrN(v.Agv, 2) + ")", v.Vn, "kip", 1),
      pdrS("dc", "Casing shear: \u03c6_v V_n \u2265 V_u (\u03c6_v = " + fmt(v.phi, 2) + ")" + (nc ? ": p-y did not converge" : ""), "\\frac{V_{u}}{\\phi_{v}V_{n}}", "", "\\frac{" + pdrN(v.Vu, 1) + "}{" + pdrN(v.phiVn, 1) + "}", v.phiVn > 0 ? v.Vu / v.phiVn : Infinity, "", 3, { ok: !!v.pass, note: PD_CV_NOTE })] }]) : null };
}
/* F25 (O37): large head-deflection WARNING (amber; not a check, nothing becomes NG).
   Engineer's decision 2026-10-11: no deflection bound in the acceptance of a retried p-y
   solve; instead a warning when |y0| > pyDeflWarnD x D (input "Large head-deflection
   warning", Bond / p-y tab). Applies to every lateral p-y result: the first attempt and an
   accepted retry, Module 02 and every envelope case. (Since F27 (O36) a first attempt must
   also pass the stable-branch test, so the post-critical first attempts of O36 are no longer used.)
   pyDeflWarnD is a saved project input; absent (older projects) or blank -> 0.25;
   0 or negative -> warning off. D = the p-y pile width in the bending plane. */
const PY_DEFL_WARN_D_DEFAULT = 0.25;
function pyDeflWarnFactor(I) {
  const v = I ? I.pyDeflWarnD : undefined;
  return (typeof v === "number" && isFinite(v)) ? v : PY_DEFL_WARN_D_DEFAULT;
}
// F39 (O50): the displayed solve of a biaxial H-pile pile (web direction set) carries warnY0 / warnD:
// the resultant head deflection sqrt(y_x^2 + y_y^2) and the smaller p-y width of its two axes.
// Every other p-y result has neither, so this is pyDeflWarnInfo(headDefl_in, setup.D) as before.
function pyDeflWarnOfRes(pyRes, I) { return pyDeflWarnInfo(pyRes.warnY0 != null ? pyRes.warnY0 : pyRes.headDefl_in, pyRes.warnD != null ? pyRes.warnD : (pyRes.setup && pyRes.setup.D), I); }
// returns null when off / no result, else { f, D, lim, y0, yD, warn }
function pyDeflWarnInfo(y0, D, I) {
  const f = pyDeflWarnFactor(I);
  if (!(f > 0) || !(D > 0) || y0 == null || !isFinite(y0)) return null;
  const lim = f * D;
  return { f, D, lim, y0, yD: Math.abs(y0) / D, warn: Math.abs(y0) > lim };
}
// the +/- limit lines that fall inside the natural extent of the deflection data
// [min(y, 0), max(y, 0)]; the plots are never widened to show a line (when the warning
// is triggered, |y0| > lim, so the line on the side of y0 is always inside)
function pyDeflWarnLines(w, ys) {
  if (!w || !(w.lim > 0) || !ys || !ys.length) return [];
  const lo = Math.min(0, ...ys), hi = Math.max(0, ...ys);
  return [w.lim, -w.lim].filter(xv => xv >= lo && xv <= hi);
}
function pyDeflWarnText(w) {
  return "Large head deflection: |y\u2080| = " + fmt(Math.abs(w.y0), 2) + " in = " + fmt(w.yD, 2) + " D > " + fmt(w.f, 2) + " \u00d7 D = " + fmt(w.lim, 2) + " in (D = " + fmt(w.D, 2) + " in)";
}
// Module 02 / dashboard / report wording (warning only)
/* PDNL (2026-11-08): the note as display items [lead words, text]; PY_DEFL_WARN_NOTE is built from the same pieces, byte-identical */
const PY_DEFL_WARN_NL = [["Warning only, not a code check:", "the lateral checks use this solution as computed."], ["Check", "the deflection against the structure's tolerance (the service limit is checked separately), and treat a deflection this large, especially one opposite to the applied load, as a sign the pile may be near or past instability (see Module 10)."]];
const PY_DEFL_WARN_NOTE = PY_DEFL_WARN_NL.map(x => x.join(" ")).join(" ");
/* F22 (O33): the "did not converge" outcome, with the reason and what to do. Used by
   Module 02 on screen and in the printed report. */
function PyNoConvNote({ why, print }) {
  const e = React.createElement;
  return e("div", { style: print ? { fontSize: "10px", lineHeight: 1.4 } : null },
    e("b", null, "✗ NG — " + PY_NC_MSG + "."),
    " The built-in p-y solve found no converged, stable equilibrium at the design loads, so there is no valid lateral demand: the checks that use the lateral moment (flexure, combined loading and, for a micropile, casing extension and uncased flexure) are NG, and so is combined-loading stability.",
    (why && why.length) ? e("div", { style: { marginTop: "3px" } }, "Reason: " + why.join("; ") + ".") : null,
    e("div", { style: { marginTop: "3px" } }, "What to do: reduce the axial and/or lateral load; check buckling and P", e("sub", null, "cr"), " in Module 10 (the nonlinear P-crit ramp shows the thrust at which the pile becomes unstable); shorten the unsupported length (stickup, scour, added unsupported length); or add stiffness (larger section, longer casing)."));
}
/* PDLF (2026-12-24): deflection-matched depth to fixity L_f (ft) of one p-y solve, for the "deflection-matched" buckling method: the equivalent
   cantilever L of the solve's own head deflection (free head V L^3/3EI + M L^2/2EI, fixed head V L^3/12EI) minus the unsupported length L_u that
   computeAll adds back (max(added length, stickup + design scour), as the LPILE path). null when L - L_u < 0.5 ft (no match). Before: only the
   stickup was subtracted, so a design scour or added length was counted twice; "Run all cases" had no match at all and used Davisson. */
function pyMatchedLfOf(I, V, defl_in, EI, Mhead_kft) {
  if (!(V > 0 && defl_in > 0 && EI > 0) || I.pyKrot > 0) return null;
  const Mh = (I.solverHead === "fixed" ? 0 : (Mhead_kft || 0)) * 12; // kip-in
  let Lin;
  if (I.solverHead === "fixed") Lin = Math.pow(12 * EI * defl_in / V, 1 / 3);
  else if (Math.abs(Mh) < 1e-9) Lin = Math.pow(3 * EI * defl_in / V, 1 / 3);
  else {
    const f = Lq => V * Lq * Lq * Lq / (3 * EI) + Mh * Lq * Lq / (2 * EI) - defl_in;
    let lo = 0.01, hi = 2400;
    if (f(lo) * f(hi) <= 0) {
      for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
      Lin = (lo + hi) / 2;
    } else Lin = Math.pow(3 * EI * defl_in / V, 1 / 3);
  }
  const Lu = Math.max(I.LuFree || 0, Math.max(I.solverFree || 0, 0) + Math.max(I.scourDepth || 0, 0));
  const Lf = Lin / 12 - Lu;
  return (isFinite(Lf) && Lf >= 0.5) ? Lf : null;
}
// PDVU: the largest shear along a solved pile (V in lb) and its depth below grade (ft; negative = in the stickup)
function pyVmaxOf(rs, stick_in) {
  let k = 0; for (let i = 1; i < rs.V.length; i++) if (Math.abs(rs.V[i]) > Math.abs(rs.V[k])) k = i;
  return { V: Math.abs(rs.V[k]) / 1000, z: (rs.z[k] - (stick_in || 0)) / 12 };
}
// Tier-2 nonlinear path: drive the app's real nonlinear p-y engine (solvePyPile) with the
/* Bond-zone drilled-hole diameter d_h (in). Defaults to the casing OD (the
   long-standing assumption: bond zone drilled at casing diameter). When the
   engineer sets a separate value (dhBondSeparate + dhBond > 0) that value is
   used for every bond-zone quantity: grout-to-ground bond (Module 01), uplift
   bond and grout plug (09), uncased grout area (03), grout cover and the
   diameter range check, the uncased-zone EI in the lateral model, and the p-y
   pile width below the casing tip (see buildPySetup). It does NOT change the
   casing (structural section, head bearing, cap embedment), which stays on
   the casing OD. */
