/* apps/pile-designer/engine/group-lateral.js — pile group, lateral: row p-multipliers, equal-deflection distribution, biaxial shear, spacing, demand below the casing tip. */
/* ============================================================
   GROUP LATERAL p-MULTIPLIERS BY ROW (F29, 2026-10-11)
   ------------------------------------------------------------
   Row f_m for the leading row, the 2nd row and the 3rd and later rows, from the
   c/c spacing in diameters s_dia (s / B, as Module 11 computes it; micropile B = casing OD since F62, for f_m only).
   Sources (I.groupPmSource):
   - "aashto" (default for new projects): AASHTO LRFD 10th Ed. Table 10.7.2.4-1
     (checked against the 10th Ed.): 3B 0.80 / 0.40 / 0.30, 5B 1.00 / 0.85 / 0.70,
     linear between 3B and 5B; above 5B the 5B values; below 3B the 3B values
     (outside the table: Module 11 shows an amber warning).
   - "rollins": the legacy curve this tool used before F29, unchanged: the same 3B / 5B
     anchors, 3B values at or below 3B, a ramp from the 5B values to 1.0 at 6B, 1.0 at
     or above 6B, clamped to [0.2, 1.0]. Projects saved with "rollins" (or with no
     source saved) keep it, so their results reproduce.
   groupPmAutoOn(I): the "Apply group p-multipliers automatically (per row)" toggle is on
   and meaningful (pile group mode, built-in p-y, not integral abutment). The App then
   runs the p-y solve once per row with p-multiplier = row f_m x I.groupPmMod.
============================================================ */
const GROUP_PM_SRC_LABEL = { aashto: "AASHTO LRFD 10th Ed. Table 10.7.2.4-1", rollins: "Rollins / FHWA (legacy curve)" };
function groupPmSourceOf(I) { return (I && I.groupPmSource === "rollins") ? "rollins" : "aashto"; }
function groupPmRows(nRows, s_dia, src) {
  const pmAt = (rowIdx) => {
    // anchor tables: [leading, second, third+]
    const at3 = [0.8, 0.4, 0.3];
    const at5 = [1.0, 0.85, 0.7];
    const pick = (arr)=> arr[Math.min(rowIdx,2)];
    const f3 = pick(at3), f5 = pick(at5);
    let fm;
    if (src === "rollins") {
      // legacy curve (Rollins, Reese & Van Impe; FHWA GEC-10 style), exactly as before F29
      if (s_dia <= 3) fm = f3;
      else if (s_dia >= 6) fm = 1.0;         // essentially isolated at >=6D
      else if (s_dia >= 5) fm = f5 + (1.0 - f5)*((s_dia-5)/1);
      else fm = f3 + (f5 - f3)*((s_dia-3)/2); // interpolate 3D->5D
      return Math.max(Math.min(fm,1.0),0.2);
    }
    // AASHTO LRFD 10th Ed. Table 10.7.2.4-1
    if (s_dia <= 3) fm = f3;                 // below 3B: outside the table, 3B values (warned)
    else if (s_dia >= 5) fm = f5;            // at and above 5B: the 5B values
    else fm = f3 + (f5 - f3)*((s_dia-3)/2);  // linear 3B -> 5B
    return fm;
  };
  return Array.from({length:nRows}, (_,i)=>({ row:i+1, fm: pmAt(i) }));
}
function groupPmTable(I) {
  const nRows = Math.max(1, Math.round(I.groupNrows||1));
  const dh_in = groupB(I);                   // F30 (O41): B = the p-y width (micropile: casing OD since F62)
  const s_in = groupCcSpacing(I);            // F30 (O41): c/c spacing as the group workspace lays the piles out
  const s_dia = s_in/Math.max(dh_in,1e-6);
  const src = groupPmSourceOf(I);
  const rows = groupPmRows(nRows, s_dia, src);
  return { src, srcLabel: GROUP_PM_SRC_LABEL[src], nRows, s_in, s_dia, rows, Blbl: groupBLabel(I),
    avg: rows.reduce((a,b)=>a+b.fm,0)/nRows, belowTable: s_dia < 3 - 1e-9, aboveTable: s_dia > 5 + 1e-9 };
}
function groupPmModOf(I) { const v = +(I && I.groupPmMod); return (isFinite(v) && v > 0) ? v : 1.0; }
/* PDA-H2 (2026-11-07): the Module 10 column check runs automatically whenever the pile has an unsupported length
   (stickup + design scour > 0; AASHTO 10.9.3.10.2, 10.7.3.13.4). The saved toggle bucklingEnable is kept as stored and still
   turns the check on with no stickup or scour (e.g. a void / soft layer entered as the added length). Not for integral abutments. */
function bklAutoOn(I) { return !!I && I.pileType !== "iab" && !I.bucklingEnable && (Math.max(I.solverFree || 0, 0) + Math.max(I.scourDepth || 0, 0)) > 0; }
function bklOn(I) { return !!I && (!!I.bucklingEnable || bklAutoOn(I)); }
function groupPmAutoOn(I) { return !!(I && I.groupPmAuto && I.groupEnable && I.lateralSource === "py" && I.pileType !== "iab"); }
// One row's lateral-dependent results (from computeAll R and the row's p-y result pr):
// D/C as the case envelope reports them (micropile: M_max / phi M_n and the P-M interaction;
// H-pile: Mu / phi Mn and the 6.9.2.2 interaction), and the lateral checks' status (flexure,
// combined, casing extension (micropile), stability). A row with no valid solve is NG.
function pmRowSummary(R, pr, I) {
  const nc = !(pr && pr.ok);
  const hs = R.hpileStruct, isHP = I.pileType === "hpile" && R.hpileGeo && hs;
  const flexR = nc ? null : (isHP ? (hs.phiMn > 0 ? hs.Mu / hs.phiMn : null) : (R.flex.phiMn > 0 ? R.MmaxUsed / R.flex.phiMn : null));
  const combR = nc ? null : (R.tfx ? R.tfx.ratio : isHP ? hs.comb_ratio : R.comb.interaction);   // PDTF
  const latPass = !nc && (!R.tfx || R.tfx.pass) && (!R.casShear || isHP || R.casShear.pass) && (isHP ? (hs.flex_pass && hs.comb_pass2 !== false) : (R.flex.pass && R.comb.pass && R.casingExt.pass)) && !!(R.stability && R.stability.pass);
  const dc = nc ? Infinity : Math.max(isFinite(flexR) ? flexR : 0, isFinite(combR) ? combR : 0);
  // F33 (display): which lateral-dependent checks of this row are NG (H-pile: also shear, which
  // uses the row's own V with the equal-deflection distribution)
  const ngParts = nc ? ["did not converge"] : [
    ...((isHP ? hs.flex_pass : R.flex.pass) ? [] : ["flexure"]),
    ...((isHP ? hs.comb_pass2 !== false : R.comb.pass) ? [] : ["combined"]),
    ...(R.tfx && !R.tfx.pass ? ["tension + flexure"] : []),
    ...(!isHP && R.casShear && !R.casShear.pass ? ["casing shear"] : []),
    ...(!isHP && !R.casingExt.pass ? ["casing extension"] : []),
    ...(R.stability && R.stability.pass ? [] : ["stability"]),
    ...(isHP && hs.shear_pass === false ? ["shear"] : [])];
  const shearOK = !(isHP && hs.shear_pass === false);
  // F35 (O46): fail = this row's lateral-dependent checks (or H-pile shear) are NG; read by pmPickGov
  return { noConv: nc, flexR, combR, latPass, dc, Mmax: nc ? null : pr.Mmax_kft, y0: nc ? null : pr.headDefl_in, ngParts, shearOK, fail: !latPass || !shearOK };
}
// Governing row: the largest dc (a row that did not converge has dc = Infinity and governs);
// ties (within 1e-9) -> the larger Mmax, then the smaller p-multiplier (less soil support).
// F35 (O46, 2026-10-11): when any row fails (ev[k].fail: a lateral-dependent check or H-pile
// shear NG), only the failing rows are candidates, so the displayed governing row is the
// failing row with the largest dc; with no failing row the rule is the one above (unchanged).
function pmPickGov(ev) {
  const anyFail = ev.some(e => e && e.fail);
  let g = -1;
  for (let k = 0; k < ev.length; k++) {
    if (anyFail && !ev[k].fail) continue;
    if (g < 0) { g = k; continue; }
    const a = ev[k], b = ev[g];
    const tie = (x, y) => (x === y) || (isFinite(x) && isFinite(y) && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)));
    if (a.dc > b.dc && !tie(a.dc, b.dc)) { g = k; continue; }
    if (!tie(a.dc, b.dc)) continue;
    const am = a.Mmax == null ? -1 : a.Mmax, bm = b.Mmax == null ? -1 : b.Mmax;
    if (am > bm && !tie(am, bm)) { g = k; continue; }
    if (tie(am, bm) && a.pm < b.pm) g = k;
  }
  return g;
}
/* ============================================================
   F33 (O42, 2026-10-11): RIGID-CAP EQUAL-DEFLECTION LATERAL DISTRIBUTION BY ROW
   ------------------------------------------------------------
   Used only with "Apply group p-multipliers automatically (per row)" on in Pile group
   mode (groupPmAutoOn). Before F33 every row was solved with the same per-pile shear
   (the rigid-cap equal share V). A rigid cap forces every pile head to the same lateral
   deflection, so the stiffer (leading) rows take more of the cap shear.
   Unknowns: the per-pile head shear V_k of each row k and the common head deflection
   y_cap, with
       y0_k(V_k) = y_cap   for every row k        (y0_k = head deflection of one pile of
                                                     row k from the nonlinear p-y solve,
                                                     p-multiplier = row f_m x modifier)
       sum_k n_k V_k = V_total = V x sum_k n_k     (n_k = piles in row k; V = the case's
                                                     per-pile lateral load)
   The head moment, the axial load and the head condition (fixed / free / rotational
   spring) are the case's, the same for every row (the tool's existing per-pile rule).
   Method (the solver is load-controlled, so the iteration is on the row shears):
   multi-row secant iteration. Each row is linearised as y0_k ~ y_k + s_k (V - V_k),
   s_k = the secant slope dy0/dV through the row's two latest solves (the first step
   uses the secant through the origin, y_k / V_k, or a probe solve when V_k = 0). The
   linear system gives y* = [V_total - sum n_k V_k + sum n_k y_k / s_k] / sum (n_k / s_k)
   and V_k <- V_k + (y* - y_k) / s_k, which meets sum n_k V_k = V_total exactly; every
   row is then re-solved. A trial load at which a row's solve does not converge is
   halved back toward the last good load (twice); a row that cannot be solved at the
   halved load, or needs halving in 3 iterations in a row, is declared "did not converge"
   at the load it needs.
   Converged when sum n_k V_k = V_total (to 1e-9 relative) and every row's y0 is within
   EQD_TOL_REL x |y_cap| (or EQD_TOL_ABS) of y_cap = sum n_k y0_k / sum n_k.
   solve(k, V) returns a p-y result with .ok and .headDefl_in (in); init[k] is the row's
   solve at V (reused, so the first iterate is the pre-F33 equal-share result).
============================================================ */
const EQD_TOL_REL = 5e-4;   // 0.05 % of y_cap
const EQD_TOL_ABS = 1e-5;   // in
const EQD_MAX_IT = 25;
function eqDeflDistribute({ nPer, Vpile, init, solve }) {
  const nR = nPer.length;
  const N = nPer.reduce((a, b) => a + b, 0);
  const Vtot = (Vpile || 0) * N;
  const okOf = r => !!(r && r.ok && isFinite(r.headDefl_in));
  let nSolves = 0;
  const S = (k, V) => { nSolves++; return solve(k, V); };
  const cur = new Array(nR).fill(null), prev = new Array(nR).fill(null), nBack = new Array(nR).fill(0);
  const out = (ok, extra) => {
    const y = cur.map(c => c ? c.y : null);
    const yCap = cur.every(c => c) ? cur.reduce((a, c, k) => a + nPer[k] * c.y, 0) / N : null;
    const sumNV = cur.every(c => c) ? cur.reduce((a, c, k) => a + nPer[k] * c.V, 0) : null;
    const spread = yCap != null ? Math.max(...cur.map(c => Math.abs(c.y - yCap))) : null;
    return Object.assign({ ok, V: cur.map(c => c ? c.V : null), res: cur.map(c => c ? c.res : null), y, yCap, Vtot, sumNV, spread, N, nPer: nPer.slice(),
      tolRel: EQD_TOL_REL, tolAbs: EQD_TOL_ABS, nSolves }, extra);
  };
  // starting points: the equal-share solves; a row that did not converge there starts lower
  for (let k = 0; k < nR; k++) {
    let V = Vpile || 0, r = init[k], h = 0;
    while (!okOf(r) && h < 4 && Math.abs(V) > 1e-9) { V = V / 2; r = S(k, V); h++; }
    if (!okOf(r)) return out(false, { failRow: k, failV: Vpile || 0, it: 0, why: "row " + (k + 1) + " did not converge at the equal share or at reduced loads" });
    cur[k] = { V, y: r.headDefl_in, res: r }; prev[k] = null;
  }
  const slope = k => {
    const c = cur[k], p = prev[k];
    if (p && Math.abs(c.V - p.V) > 1e-9 * Math.max(1, Math.abs(c.V))) {
      const s = (c.y - p.y) / (c.V - p.V);
      if (isFinite(s) && s > 0) return s;
    }
    if (c.s > 0) return c.s;                                  // keep the last good slope
    if (Math.abs(c.V) > 1e-9) { const s = c.y / c.V; if (isFinite(s) && s > 0) return s; }
    return null;
  };
  for (let it = 0; it <= EQD_MAX_IT; it++) {
    const yCap = cur.reduce((a, c, k) => a + nPer[k] * c.y, 0) / N;
    const sumNV = cur.reduce((a, c, k) => a + nPer[k] * c.V, 0);
    const spread = Math.max(...cur.map(c => Math.abs(c.y - yCap)));
    if (Math.abs(sumNV - Vtot) <= 1e-9 * Math.max(1, Math.abs(Vtot)) && spread <= Math.max(EQD_TOL_REL * Math.abs(yCap), EQD_TOL_ABS)) return out(true, { it });
    if (it === EQD_MAX_IT) break;
    // slopes; a row with none (V = 0 and no previous point) gets a probe solve
    const s = [];
    for (let k = 0; k < nR; k++) {
      let sk = slope(k);
      if (sk == null) {
        const dV = Math.max(0.25 * Math.abs(Vpile || 0), 0.5);
        const r = S(k, cur[k].V + dV);
        if (!okOf(r)) return out(false, { failRow: k, failV: cur[k].V + dV, it, why: "row " + (k + 1) + " did not converge at the probe load" });
        prev[k] = cur[k]; cur[k] = { V: cur[k].V + dV, y: r.headDefl_in, res: r };
        sk = slope(k);
        if (sk == null) return out(false, { failRow: k, failV: cur[k].V, it, why: "row " + (k + 1) + ": head deflection does not increase with the shear (post-critical)" });
      }
      cur[k].s = sk; s.push(sk);
    }
    let num = Vtot, den = 0;
    for (let k = 0; k < nR; k++) { num += nPer[k] * (cur[k].y / s[k] - cur[k].V); den += nPer[k] / s[k]; }
    const yStar = num / den;
    const Vnew = cur.map((c, k) => c.V + (yStar - c.y) / s[k]);
    for (let k = 0; k < nR; k++) {
      let V = Vnew[k], r = S(k, V), h = 0;
      while (!okOf(r) && h < 2) { V = cur[k].V + 0.5 * (V - cur[k].V); r = S(k, V); h++; }
      nBack[k] = h > 0 ? nBack[k] + 1 : 0;
      if (!okOf(r) || nBack[k] >= 3) return out(false, { failRow: k, failV: Vnew[k], it: it + 1, why: "row " + (k + 1) + " did not converge at the shear it needs (" + fmt(Vnew[k], 2) + " kip per pile)" });
      prev[k] = cur[k]; cur[k] = { V, y: r.headDefl_in, res: r };
    }
  }
  return out(false, { failRow: null, it: EQD_MAX_IT, why: "the equal-deflection iteration did not converge in " + EQD_MAX_IT + " iterations" });
}
// F33: the per-pile head shear of the displayed p-y solve: the governing row's V with the
// equal-deflection distribution, else the case's I.Plat (display only).
function pyHeadV(I, pyRes) {
  const a = pyRes && pyRes.pmAuto;
  return (a && a.eq && a.govV != null && isFinite(a.govV)) ? a.govV : I.Plat;
}
/* ============================================================
   F36 (O47, 2026-10-11): BIAXIAL CAP SHEAR -- EQUAL-DEFLECTION DISTRIBUTION PER DIRECTION
   ------------------------------------------------------------
   Used only with the per-row toggle on (groupPmAutoOn) for a Group row whose per-pile shear
   has both components (|V_x| and |V_y| > BIAX_MIN_V kip per pile; isBiaxShear). Every other
   case (manual cases, single-direction Group rows) keeps the F33 distribution of the
   per-pile resultant over the groupNrows rows, exactly as before.
   Rows are perpendicular to each load direction, on the generated grid (computeCapDist:
   pile id = ri x nC + ci + 1 at x = ci s, y = ri s):
     V_y: the grid rows (constant y): nR rows of nC piles; leading row = the row the load
          moves toward (largest y for +V_y), so the y-row index kY = nR-1-ri (V_y > 0) or ri.
     V_x: the grid columns (constant x): nC rows of nR piles; kX = nC-1-ci (V_x > 0) or ci.
   Row f_m from groupPmRows (the same source / spacing s/B) for nR and nC rows.
   Each direction is distributed on its own with eqDeflDistribute (rigid cap, equal head
   deflection in that direction; the same p-y solve, axial, head moment and head condition
   as F33), giving V_x per x-row and V_y per y-row. Each pile then gets
       V = sqrt(V_x(kX)^2 + V_y(kY)^2)
   and is solved and checked at V with p-multiplier = min(f_m,x(kX), f_m,y(kY)) x modifier
   (the smaller of its two row values: conservative; the p-y model is the pile's single
   p-y width / bending axis, as for every lateral solve in this tool -- verify).
   If either direction's distribution does not converge, every pile is "did not converge"
   (NG) with the reason. solve(pm, V) returns { ok, headDefl_in, ... }; solves are cached.
============================================================ */
const BIAX_MIN_V = 1e-6;   // kip per pile
function isBiaxShear(Vx, Vy) { return isFinite(Vx) && isFinite(Vy) && Math.abs(Vx) > BIAX_MIN_V && Math.abs(Vy) > BIAX_MIN_V; }
function biaxDistribute({ nR, nC, VxP, VyP, s_dia, src, mod, solve }) {
  const cache = new Map();
  let nSolves = 0;
  const S = (pm, V) => { const key = pm + "|" + V; if (cache.has(key)) return cache.get(key); nSolves++; const r = solve(pm, V); cache.set(key, r); return r; };
  const fmY = groupPmRows(nR, s_dia, src).map(p => p.fm);   // y-rows (grid rows), nC piles each
  const fmX = groupPmRows(nC, s_dia, src).map(p => p.fm);   // x-rows (grid columns), nR piles each
  const ax = Math.abs(VxP), ay = Math.abs(VyP);
  const dist = (fm, nPer, Vp) => eqDeflDistribute({ nPer: fm.map(() => nPer), Vpile: Vp, init: fm.map(f => S(f * mod, Vp)), solve: (k, V) => S(fm[k] * mod, V) });
  const eqX = dist(fmX, nR, ax), eqY = dist(fmY, nC, ay);
  const ok = !!(eqX.ok && eqY.ok);
  const why = ok ? null : [eqX.ok ? null : "V_x direction: " + eqX.why, eqY.ok ? null : "V_y direction: " + eqY.why].filter(Boolean).join("; ");
  const piles = [];
  for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) {
    const kY = VyP > 0 ? nR - 1 - ri : ri, kX = VxP > 0 ? nC - 1 - ci : ci;
    const Vx = ok ? eqX.V[kX] : ax, Vy = ok ? eqY.V[kY] : ay;
    const V = Math.sqrt(Vx * Vx + Vy * Vy), fm = Math.min(fmX[kX], fmY[kY]), pm = fm * mod;
    piles.push({ id: ri * nC + ci + 1, ri, ci, kX, kY, fmX: fmX[kX], fmY: fmY[kY], fm, pm, Vx, Vy, V,
      label: "x" + (kX + 1) + "/y" + (kY + 1) + ", pile P" + (ri * nC + ci + 1), res: ok ? S(pm, V) : null });
  }
  const sum = eq => ({ ok: eq.ok, it: eq.it, nSolves: eq.nSolves, yCap: eq.yCap, Vtot: eq.Vtot, sumNV: eq.sumNV, spread: eq.spread, tolRel: eq.tolRel, tolAbs: eq.tolAbs, failRow: eq.failRow, why: eq.why, V: eq.V, N: eq.N });
  return { ok, why, eqX: sum(eqX), eqY: sum(eqY), fmX, fmY, VxP, VyP, nR, nC, mod, piles, nSolves };
}
/* ============================================================
   F38 (O49, 2026-10-11): SINGLE-DIRECTION GROUP ROWS -- THE ROWS PERPENDICULAR TO THE LOAD
   ------------------------------------------------------------
   With the per-row toggle on, a Group row whose per-pile shear is V_x only (|V_x| >
   BIAX_MIN_V, |V_y| <= BIAX_MIN_V; isVxOnlyShear) is distributed over the grid COLUMNS
   (constant x): nC rows of nR piles, row f_m = groupPmRows(nC, s/B, source), x-row 1 = the
   leading column (largest x for +V_x, smallest for -V_x) -- the same rows, f_m and leading /
   trailing order as the x-direction of a biaxial row (F36). Before F38 it used the grid rows
   (nR rows of nC piles) like every other case. The distribution itself (eqDeflDistribute,
   the same p-y solve, axial, head moment and head condition) is unchanged.
   A V_y-only Group row and every manual case keep the grid rows (F33), unchanged.
   pmRowDir(c) -> { axis: "x" | "y", V } for a single-direction Group row (display: which
   line of piles is row 1), else null (manual case, or biaxial -> F36).
   pmRowsDirX(I, t) -> the groupPmTable t re-cut for the grid columns.
============================================================ */
function isVxOnlyShear(Vx, Vy) { return isFinite(Vx) && Math.abs(Vx) > BIAX_MIN_V && !(isFinite(Vy) && Math.abs(Vy) > BIAX_MIN_V); }
function pmRowDir(c) {
  if (!c || !c._fromGroup || isBiaxShear(c._Vx, c._Vy)) return null;
  if (isVxOnlyShear(c._Vx, c._Vy)) return { axis: "x", V: c._Vx };
  if (isFinite(c._Vy) && Math.abs(c._Vy) > BIAX_MIN_V) return { axis: "y", V: c._Vy };
  return null;
}
function pmRowsDirX(I, t) {
  const nR = Math.max(1, Math.round(I.groupNrows || 1)), nC = Math.max(1, Math.round(I.groupNcols || 1));
  const rows = groupPmRows(nC, t.s_dia, t.src);
  return Object.assign({}, t, { nRows: nC, rows, avg: rows.reduce((a, b) => a + b.fm, 0) / nC, nPer: nR });
}
// "x-row 1" / "y-row 1" for a single-direction Group row, "row 1" otherwise (F36 biaxial: its pile label)
function pmGovTxt(a) { return a && a.govLbl ? a.govLbl : "row " + (a ? a.govRow : ""); }
function pmRowLbl(row, dir) { return (dir ? dir + "-row " : "row ") + row; }
// Which piles form row k (1 = leading) of a single-direction Group row on the generated grid
function pmDirRowPiles(dir, k, nR, nC) {
  const ids = [];
  if (dir.axis === "x") { const ci = dir.V > 0 ? nC - k : k - 1; for (let ri = 0; ri < nR; ri++) ids.push(ri * nC + ci + 1); }
  else { const ri = dir.V > 0 ? nR - k : k - 1; for (let ci = 0; ci < nC; ci++) ids.push(ri * nC + ci + 1); }
  return ids;
}
/* F38b (O53, 2026-10-11): the row f_m set(s) of the direction the active case loads.
   pcrGPMFor: the P_cr ramp p-multiplier (F29: the smallest row f_m x modifier) from the rows
   the active case is actually distributed over: a V_x-only Group row -> the grid columns
   (pmRowsDirX); a biaxial Group row -> the smaller of the smallest grid-row and grid-column
   f_m (as F36's min(f_m,x, f_m,y)); otherwise (manual case, V_y-only row) the grid rows, as
   before. Toggle off (t = null): I.pyPM, as before.
   pmViewSets: the row sets for the Module 11 / report f_m displays (null: grid rows, as before). */
function pcrGPMFor(I, t, c) {
  if (!t) return I.pyPM || 1;
  const mod = groupPmModOf(I), mn = rows => Math.min(...rows.map(p => p.fm));
  if (c && c._fromGroup && isBiaxShear(c._Vx, c._Vy)) return Math.min(mn(t.rows), mn(pmRowsDirX(I, t).rows)) * mod;
  if (c && c._fromGroup && isVxOnlyShear(c._Vx, c._Vy)) return mn(pmRowsDirX(I, t).rows) * mod;
  return mn(t.rows) * mod;
}
function pmViewSets(a) {
  if (!a) return null;
  if (a.biax) {
    const b = a.biax;
    return [{ axis: "x", V: b.VxP, nR: b.nR, nC: b.nC, rows: b.fmX.map((fm, k) => ({ row: k + 1, fm })) },
            { axis: "y", V: b.VyP, nR: b.nR, nC: b.nC, rows: b.fmY.map((fm, k) => ({ row: k + 1, fm })) }];
  }
  if (a.dir && a.rows) return [{ axis: a.dir.axis, V: a.dir.V, nR: a.dir.nR, nC: a.dir.nC, explicit: a.dir.explicit, rows: a.rows.map(r => ({ row: r.row, fm: r.fm })) }];
  return null;
}
// the row (1 = leading) of set s that generated-grid pile id lies in
function pmSetRowOfPile(s, id) {
  const ri = Math.floor((id - 1) / s.nC), ci = (id - 1) % s.nC;
  return s.axis === "x" ? (s.V > 0 ? s.nC - ci : ci + 1) : (s.V > 0 ? s.nR - ri : ri + 1);
}
function pmSetTitle(s) {
  return s.axis === "x" ? "x-rows ⟂ Vₓ (" + (s.V > 0 ? "+x" : "−x") + "): the grid columns, " + s.nC + " rows of " + s.nR + " piles; x-row 1 = the column at the " + (s.V > 0 ? "largest" : "smallest") + " x"
    : "y-rows ⟂ V_y (" + (s.V > 0 ? "+y" : "−y") + "): the grid rows, " + s.nR + " rows of " + s.nC + " piles; y-row 1 = the row at the " + (s.V > 0 ? "largest" : "smallest") + " y";
}
/* ============================================================
   F39 (O50, 2026-10-12): H-PILE GROUPS -- WEB DIRECTION ON THE PLAN, ONE SECTION AXIS PER
   LOAD DIRECTION (engineer's decision 2026-10-11: new input "H-pile web parallel to plan x / y")
   ------------------------------------------------------------
   Optional saved field hpGroupWebDir: "x" (web parallel to plan x) | "y" (web parallel to
   plan y); absent (every project saved before F39) or any other value = not set.
   It applies only to an H-pile with the per-row toggle on (groupPmAutoOn: pile group,
   built-in p-y) and only to Group rows (a manual case carries no load direction).
   Not set (the default): every load direction bends the selected "Bending axis" (I.hpAxis),
   exactly as before F39. No web direction reproduces that for both V_x-only and V_y-only
   rows (the selected axis resists V_x and V_y alike), so "not set" is the default.
   Set: a load parallel to the web bends the strong axis (x-x), a load normal to the web the
   weak axis (y-y) -- web || x: V_x strong, V_y weak; web || y: V_x weak, V_y strong.
   A direction's axis sets its p-y width B (b_f strong / d weak, groupB), steel EI (E I_x /
   E I_y), s/B for its row f_m, and its computeAll section checks (M_r, V_r, P_n with r_x /
   r_y, head-fixity depth). The c/c spacing stays the plan spacing the group workspace uses
   (groupCcSpacing(I), the selected axis), and so do the axial group checks and the cap
   distribution (computeAll opts.grpI = I).
   hpAxN: "weak" | "strong" (the tool reads any value other than "weak" as strong).
============================================================ */
function hpAxN(a) { return a === "weak" ? "weak" : "strong"; }
function hpWebDirOf(I) { return (I && I.pileType === "hpile" && (I.hpGroupWebDir === "x" || I.hpGroupWebDir === "y")) ? I.hpGroupWebDir : null; }
function hpWebOn(I) { return !!hpWebDirOf(I) && groupPmAutoOn(I); }
function hpAxisOfDir(I, dir) { return hpWebOn(I) ? (hpWebDirOf(I) === dir ? "strong" : "weak") : hpAxN(I.hpAxis); }
// the inputs of a solve / check about section axis ax: I itself when ax is the selected axis
function hpIAxis(I, ax) { return hpAxN(ax) === hpAxN(I.hpAxis) ? I : Object.assign({}, I, { hpAxis: hpAxN(ax) }); }
// groupPmTable for section axis ax: s/B = the plan c/c spacing / that axis's p-y width B
function groupPmTableAx(I, ax) {
  if (hpAxN(ax) === hpAxN(I.hpAxis)) return groupPmTable(I);
  const Ia = hpIAxis(I, ax), t = groupPmTable(Ia);
  const s_in = groupCcSpacing(I), s_dia = s_in / Math.max(groupB(Ia), 1e-6);
  const rows = groupPmRows(t.nRows, s_dia, t.src);
  return Object.assign({}, t, { s_in, s_dia, rows, avg: rows.reduce((a, b) => a + b.fm, 0) / t.nRows, belowTable: s_dia < 3 - 1e-9, aboveTable: s_dia > 5 + 1e-9 });
}
/* F39: P_cr ramp (Module 10) for a Group row with the web direction set: the ramp runs about the
   weak axis (the lower buckling load of the two, conservative), with the smallest row f_m x
   modifier of the direction(s) the case loads, each direction's f_m from its own s/B. */
function pcrWebOn(I, c) { return !!(c && c._fromGroup && hpWebOn(I) && (isBiaxShear(c._Vx, c._Vy) || pmRowDir(c))); }
function pcrGPMWeb(I, c) {
  const mod = groupPmModOf(I), mn = rows => Math.min(...rows.map(p => p.fm));
  const fX = () => mn(pmRowsDirX(I, groupPmTableAx(I, hpAxisOfDir(I, "x"))).rows), fY = () => mn(groupPmTableAx(I, hpAxisOfDir(I, "y")).rows);
  if (isBiaxShear(c._Vx, c._Vy)) return Math.min(fX(), fY()) * mod;
  return (isVxOnlyShear(c._Vx, c._Vy) ? fX() : fY()) * mod;
}
// F39 (O50): envelope label of an H-pile Group row with the web direction set ("" otherwise)
function pmHpTxt(h) {
  if (!h) return "";
  if (h.dir) return " · " + hpAxN(h.ax) + " axis (web ∥ " + h.web + ")";
  return " · web ∥ " + h.web + ": Mₓ " + (h.Mux != null ? fmt(h.Mux, 1) : "n/c") + " (" + hpAxN(h.axX) + "), M_y " + (h.Muy != null ? fmt(h.Muy, 1) : "n/c") + " (" + hpAxN(h.axY) + "), y₀ = √(yₓ²+y_y²); Mmax shown = " + (h.govAx === "x" ? "Mₓ" : "M_y");
}
function hpAxTxt(ax) { return hpAxN(ax) === "weak" ? "weak (y–y)" : "strong (x–x)"; }
/* F39: biaxial H-pile Group row with the web direction set. As F36 (biaxDistribute) -- each
   direction shared between the rows perpendicular to it for equal head deflection -- but each
   direction is solved about its own section axis with its own row f_m (f_m,x from s/B_x,
   f_m,y from s/B_y): solveX(pm, V) / solveY(pm, V) are the p-y solves about the x-load axis /
   the y-load axis. Each pile then has two solves (no extra solves: they are the final solves
   of its x-row and its y-row), checked per axis and combined in hpBiaxCombine. */
function biaxDistributeHP({ nR, nC, VxP, VyP, fmX, fmY, mod, solveX, solveY }) {
  const mk = solve => { const c = new Map(); let n = 0; return { S: (pm, V) => { const k = pm + "|" + V; if (c.has(k)) return c.get(k); n++; const r = solve(pm, V); c.set(k, r); return r; }, n: () => n }; };
  const cx = mk(solveX), cy = mk(solveY);
  const ax = Math.abs(VxP), ay = Math.abs(VyP);
  const dist = (fm, nPer, Vp, C) => eqDeflDistribute({ nPer: fm.map(() => nPer), Vpile: Vp, init: fm.map(f => C.S(f * mod, Vp)), solve: (k, V) => C.S(fm[k] * mod, V) });
  const eqX = dist(fmX, nR, ax, cx), eqY = dist(fmY, nC, ay, cy);
  const ok = !!(eqX.ok && eqY.ok);
  const why = ok ? null : [eqX.ok ? null : "V_x direction: " + eqX.why, eqY.ok ? null : "V_y direction: " + eqY.why].filter(Boolean).join("; ");
  const piles = [];
  for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) {
    const kY = VyP > 0 ? nR - 1 - ri : ri, kX = VxP > 0 ? nC - 1 - ci : ci;
    const Vx = ok ? eqX.V[kX] : ax, Vy = ok ? eqY.V[kY] : ay;
    const pmX = fmX[kX] * mod, pmY = fmY[kY] * mod;
    piles.push({ id: ri * nC + ci + 1, ri, ci, kX, kY, fmX: fmX[kX], fmY: fmY[kY], fm: Math.min(fmX[kX], fmY[kY]), pm: Math.min(pmX, pmY), pmX, pmY, Vx, Vy, V: Math.sqrt(Vx * Vx + Vy * Vy),
      label: "x" + (kX + 1) + "/y" + (kY + 1) + ", pile P" + (ri * nC + ci + 1), resX: ok ? cx.S(pmX, Vx) : null, resY: ok ? cy.S(pmY, Vy) : null });
  }
  const sum = eq => ({ ok: eq.ok, it: eq.it, nSolves: eq.nSolves, yCap: eq.yCap, Vtot: eq.Vtot, sumNV: eq.sumNV, spread: eq.spread, tolRel: eq.tolRel, tolAbs: eq.tolAbs, failRow: eq.failRow, why: eq.why, V: eq.V, N: eq.N });
  return { ok, why, eqX: sum(eqX), eqY: sum(eqY), fmX, fmY, VxP, VyP, nR, nC, mod, piles, nSolves: cx.n() + cy.n() };
}
/* F39: one pile of a biaxial H-pile Group row -- the two section-axis results combined.
   Rx / Ry: computeAll about the x-load axis at V_x / the y-load axis at V_y; okX / okY: the
   p-y solve of that axis converged and was used; yX / yY: head deflections (in); STL: P_u.
   AASHTO LRFD 10th Ed. Art. 6.9.2.2.1, Eq. 6.9.2.2.1-1 / -2 (biaxial form; numbered
   6.9.2.2-1 / -2 in editions before the article was subdivided;
   -3, the additive form, where an element is not compact for flexure: hpInteract):
     P_u/P_r < 0.2:  P_u/(2 P_r) + (M_ux/M_rx + M_uy/M_ry) <= 1.0
     P_u/P_r >= 0.2: P_u/P_r + 8/9 (M_ux/M_rx + M_uy/M_ry) <= 1.0
   P_r = phi_c,comb x min(P_n,x, P_n,y) (the tool's combined-check phi, as the uniaxial check);
   M_ux, M_uy = the maximum moment of each axis's solve (they may occur at different depths, so
   adding the two maxima is conservative); M_r = phi_f F_y S per axis. Flexure D/C = the larger
   of M_u/(phi_f M_n) of the two axes; shear, stability and head fixity per axis, both must
   pass. Head deflection = sqrt(y_x^2 + y_y^2). Either axis "did not converge" -> NG. */
function hpBiaxCombine(Rx, Ry, okX, okY, yX, yY, STL) {
  const hx = Rx && Rx.hpileStruct, hy = Ry && Ry.hpileStruct;
  const nc = !(okX && okY) || !hx || !hy;
  const r = (d, c) => (c > 0 && d != null && isFinite(d)) ? d / c : null;
  const flexRx = nc ? null : r(hx.Mu, hx.phiMn), flexRy = nc ? null : r(hy.Mu, hy.phiMn);
  const PnX = hx ? hx.Pn_axial : null, PnY = hy ? hy.Pn_axial : null;
  const Pn = (PnX != null && PnY != null) ? Math.min(PnX, PnY) : null;
  const phiC = hx ? hx.phi_c_comb : null;
  const Pr = (Pn != null && phiC != null) ? phiC * Pn : null;
  const mx = nc ? null : r(hx.Mu, hx.Mr), my = nc ? null : r(hy.Mu, hy.Mr);
  let ratio = null, branch = null, PuPr = null;
  if (!nc && Pr != null && Pr > 0) {
    PuPr = STL / Pr;
    const sM = (mx || 0) + (my || 0);
    const it = hpInteract(PuPr, sM, !!(hx.mnd && hx.mnd.compact)); branch = it.branch; ratio = it.ratio;   // PDA-D6
  }
  // PDTF: an uplift row: T_u / P_r (tension) with both moment ratios
  let tfx = null;
  if (!nc && Rx.tfx) { const t = Rx.tfx, sM = (mx || 0) + (my || 0), it = hpInteract(t.TuPr, sM, t.compact);
    tfx = Object.assign({}, t, { MuMr: sM, biax: true, branch: it.branch, ratio: it.ratio, pass: it.ratio <= 1.0 }); ratio = tfx.ratio; }
  const combPass = nc ? false : (ratio == null ? null : ratio <= 1.0);
  const flexPass = !nc && !!hx.flex_pass && !!hy.flex_pass;
  const shearX = !(hx && hx.shear_pass === false), shearY = !(hy && hy.shear_pass === false);
  const stabX = !!(Rx && Rx.stability && Rx.stability.pass), stabY = !!(Ry && Ry.stability && Ry.stability.pass);
  const latPass = !nc && flexPass && combPass !== false && stabX && stabY;
  const flexR = nc ? null : Math.max(flexRx != null ? flexRx : 0, flexRy != null ? flexRy : 0);
  const y0 = (okX && okY && isFinite(yX) && isFinite(yY)) ? Math.sqrt(yX * yX + yY * yY) : null;
  const ngParts = nc ? ["did not converge"] : [
    ...(flexPass ? [] : ["flexure"]), ...(combPass !== false ? [] : ["combined (biaxial)"]),
    ...(stabX && stabY ? [] : ["stability"]), ...(shearX && shearY ? [] : ["shear"])];
  // the axis the modules / graphs show: a non-converged axis, else the larger M_u / M_r
  const govAx = !okX ? "x" : !okY ? "y" : ((mx || 0) >= (my || 0) ? "x" : "y");
  return { noConv: nc, flexRx, flexRy, flexR, combR: nc ? null : ratio, comb_branch: branch, PuPr, Pr, Pn, PnX, PnY, phiC, mx, my, tfx,
    Mux: hx ? hx.Mu : null, Muy: hy ? hy.Mu : null, Mrx: hx ? hx.Mr : null, Mry: hy ? hy.Mr : null, phiMnx: hx ? hx.phiMn : null, phiMny: hy ? hy.phiMn : null,
    Vux: hx ? hx.Vu : null, Vuy: hy ? hy.Vu : null, phiVnx: hx ? hx.phiVn : null, phiVny: hy ? hy.phiVn : null,
    flexPass, combPass, shearX, shearY, stabX, stabY, latPass, shearOK: shearX && shearY, y0, yX, yY,
    dc: nc ? Infinity : Math.max(flexR || 0, ratio != null && isFinite(ratio) ? ratio : 0),
    fail: !latPass || !(shearX && shearY), ngParts, govAx,
    allPass: !!(Rx && Rx.allPass) && !!(Ry && Ry.allPass) && combPass !== false && !nc };
}
// F39: the displayed R of a biaxial H-pile pile: the governing axis's computeAll result with the
// biaxial interaction, both-axis flexure / shear status and the overall status of both axes.
function hpBiaxR(Rgov, C, axX, axY) {
  const hs = Rgov.hpileStruct;
  return Object.assign({}, Rgov, { allPass: C.allPass, tfx: C.tfx || Rgov.tfx, hpileStruct: Object.assign({}, hs, {
    comb_ratio: C.combR, comb_branch: C.comb_branch, comb_pass2: C.combPass, Pr: C.Pr,
    flex_pass: C.flexPass, shear_pass: C.shearX && C.shearY,
    biax: Object.assign({}, C, { axX, axY }) }) });
}
function bondHoleDia(I) {
  return (I.dhBondSeparate && isFinite(I.dhBond) && I.dhBond > 0) ? I.dhBond : I.OD;
}
/* F30 (O41, 2026-10-11): group pile width B and c/c spacing s for Module 11 (s/B for the
   row p-multipliers and the axial efficiency eta, Converse-Labarre theta = atan(B/s), block
   footprint) and the per-row p-y analysis (groupPmTable).
   - B = the pile width the p-y analysis uses (buildPySetup): micropile -> bond-hole diameter
     bondHoleDia(I) (unchanged); H-pile -> the projected width normal to the load, b_f for
     strong-axis bending, d for weak-axis bending (I.hpBf / I.hpD, as buildPySetup reads them).
     Before F30 B was bondHoleDia(I) for every pile type, i.e. the micropile casing OD input
     in H-pile mode.
   - s = I.groupSpacingIn when entered; otherwise I.groupSpacingDia x the width the group
     workspace and the case loads (computeCapDist via groupGeom) space the piles with:
     micropile bondHoleDia(I) (unchanged), H-pile pileWidth(I) (d strong / b_f weak). Before
     F30 Module 11 used groupSpacingDia x bondHoleDia(I) in H-pile mode too.
     F31 (2026-10-11): H-pile "spacing x dia" = x B (groupB), here and in the workspace
     (groupWsSpacing), so s/B = groupSpacingDia exactly. */
/* F62 (O58, 2026-10-12): micropile B for the LATERAL row p-multipliers f_m (AASHTO Table
   10.7.2.4-1) = the casing OD (pileWidth: the width the p-y analysis uses, buildPySetup D = I.OD),
   consistent with the F30 rule and the F45 spacing "x dia" = x OD. Before F62: bondHoleDia(I)
   (d_h). The AXIAL group efficiency eta, the Converse-Labarre theta and the grout-bond block
   footprint keep d_h (the bond zone, where the axial load transfers): see the group block.
   Equal when d_h is not entered separately. */
function groupB(I) {
  if (I.pileType === "hpile") return I.hpAxis === "weak" ? I.hpD : I.hpBf;
  return pileWidth(I);
}
/* F45 (O44, 2026-10-12): micropile "spacing x dia" = x the casing OD (pileWidth, the width the
   p-y analysis uses at the head), as the group workspace / Group rows / plan (groupWsSpacing),
   so Module 11, groupPmTable and "Generate grid" lay the piles out at the same c/c spacing.
   Before F45 this used x bondHoleDia(I) (d_h): with d_h != OD Module 11 and the cases used two
   different layouts. B for s/B is groupB(I) (micropile: casing OD since F62; d_h before). */
/* PDLP (2026-12-31): the listed piles of the group (I.groupPiles, ft), for the axial group checks: number, distance between the outermost piles along x and y
   (in) and the smallest c/c spacing (in; null for one pile). null = no list, the rows x columns grid is used. */
function groupListed(I) {
  const a = Array.isArray(I.groupPiles) ? I.groupPiles.filter(p => p && isFinite(p.x) && isFinite(p.y)) : [];
  if (!a.length) return null;
  const xs = a.map(p => +p.x), ys = a.map(p => +p.y);
  let s = Infinity, pair = null;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]); if (d < s) { s = d; pair = [i + 1, j + 1]; } }
  return { n: a.length, Lx: (Math.max(...xs) - Math.min(...xs)) * 12, Ly: (Math.max(...ys) - Math.min(...ys)) * 12, sMin: isFinite(s) ? s * 12 : null, pair };
}
// PDLP: the layout of the axial group checks in words (Module 11 and both reports)
function groupLayTxt(g) {
  const L = g.listed;
  return L ? g.nPiles + " listed piles, outer piles " + fmt(L.Lx / 12, 2) + " \u00d7 " + fmt(L.Ly / 12, 2) + " ft apart (x \u00d7 y)" + (L.sMin != null ? ", smallest spacing = " + fmt(g.sA_dia, 1) + "\u00d7 " + g.Blbl + " (" + fmt(g.sA_in, 1) + " in, P" + L.pair[0] + "\u2013P" + L.pair[1] + ")" : "")
    : g.nPiles + " piles (" + g.nRows + "\u00d7" + g.nCols + "), spacing = " + fmt(g.s_dia, 1) + "\u00d7 " + g.Blbl + " (" + fmt(g.s_in, 1) + " in)";
}
/* PDMS (2026-12-31): recommended minimum micropile spacing, the larger of 30 in and 3 pile diameters (the larger of the casing OD and d_h). A note, not a check. */
function mpMinSpacing(I, g) {
  if (!g || !g.enable || !(g.nPiles > 1) || I.pileType === "hpile" || I.pileType === "iab") return null;
  const D = Math.max(pileWidth(I), g.dEta_in), req = Math.max(30, 3 * D);
  return { s: g.sA_in, D, req, ok: g.sA_in >= req - 1e-6 };
}
function mpMinSpTxt(m) {
  return "Minimum spacing (FHWA NHI-05-039 Sec. 5.5.1, AASHTO LRFD 10th Ed. 10.9.1.2): max(30 in, 3D) = max(30, 3 \u00d7 " + fmt(m.D, 2) + ") = " + fmt(m.req, 1) + " in; provided " + fmt(m.s, 1) + " in" + (m.ok ? "." : ": below the recommended minimum. This is a recommendation, not in the pass/fail status.");
}
const PDLP_NOTE = "Listed piles: the axial group checks use the number of piles in the list, the rectangle around them (outer piles plus one pile width) and their smallest spacing. For an L-shaped or ragged layout that rectangle is larger than the pile group, so check the block by hand. The lateral p-multipliers still use the rows and the spacing entered for the grid.";
function groupCcSpacing(I) {
  if (I.groupSpacingIn && I.groupSpacingIn > 0) return I.groupSpacingIn;
  return (I.groupSpacingDia || 3) * (I.pileType === "hpile" ? groupB(I) : pileWidth(I));
}
/* F31 (2026-10-11): the c/c spacing the group workspace, the Group rows' per-pile loads
   (groupGeom), the plan and the hand-off centroid lay the piles out at. An explicit
   spacing in inches is used as entered. "spacing x dia": H-pile -> x B (groupB: b_f strong
   axis, d weak axis), so "3 x dia" is exactly 3.00B; micropile -> x casing OD (pileWidth,
   unchanged; F45: groupCcSpacing now the same). Before F31 the H-pile used pileWidth(I) (d strong / b_f weak). */
function groupWsSpacing(I) {
  if (I.groupSpacingIn && I.groupSpacingIn > 0) return I.groupSpacingIn;
  return (I.groupSpacingDia || 3) * (I.pileType === "hpile" ? groupB(I) : pileWidth(I));
}
// Label of B in the Module 11 / report text: micropile "casing OD (p-y width)" (F62, the f_m width;
// "bond dia" before), H-pile "B". F62: the eta width label: micropile "d_h (bond zone)", H-pile "B".
function groupBLabel(I) { return I.pileType === "hpile" ? "B" : "casing OD (p-y width)"; }
function groupEtaBLabel(I) { return I.pileType === "hpile" ? "B" : "d_h (bond zone)"; }
/* F43 (O3, 2026-10-12): demand for the micropile uncased-flexure check (Module G) = the
   largest |M| over the whole uncased length below the casing tip, with its depth (ft below
   grade) and source:
     "py"     -- the p-y profile (pyR.MbelowTip_kft: casing-tip node -> toe);
     "lpile"  -- Input Mmax (typed-in LPILE values) with an imported LPILE profile: the largest
                 |M| at LPILE depths (from the pile head) >= the casing tip (I.Lcased from the head);
     "input"  -- Input Mmax without an imported profile: the typed Mmax (it bounds every moment);
     "linear" -- the linear-estimate profile (solved.M, z below grade) from the tip down.
   Returns { M: null } for H-piles / integral abutments (no uncased section) or no profile;
   computeAll then falls back to the tip moment as before F43. */
function belowTipDemand(I, pyR, solved, lp) {
  if (I.pileType === "hpile" || I.pileType === "iab") return { M: null, z: null, src: null };
  if (I.lateralSource === "input") {
    const recs = (lp && lp.ok && Array.isArray(lp.records) && lp.records.length > 2) ? lp.records : null;
    if (recs) {
      const tipHead = I.Lcased || 0;
      let best = null;
      recs.forEach(rc => { if (rc.depth >= tipHead - 1e-9 && isFinite(rc.mom) && (!best || Math.abs(rc.mom) > Math.abs(best.mom))) best = rc; });
      if (best) return { M: Math.abs(best.mom), z: best.depth - (I.solverFree || 0), src: "lpile" };
    }
    return { M: isFinite(I.Mmax) ? Math.abs(I.Mmax) : null, z: null, src: "input" };
  }
  if (pyR && pyR.ok && isFinite(pyR.MbelowTip_kft)) return { M: pyR.MbelowTip_kft, z: pyR.zMbelowTip, src: "py" };
  if (solved && solved.M && solved.M.length && solved.dz > 0) {   // PDLE: solved.M is a Float64Array (Array.isArray was never true: the tip moment was used)
    const tipBelow = Math.max((I.Lcased || 0) - (I.solverFree || 0), 0);
    const i0 = Math.min(Math.max(Math.round((tipBelow - (solved.z ? solved.z[0] : 0)) / solved.dz), 0), solved.M.length - 1);
    let iB = i0; for (let i = i0; i < solved.M.length; i++) if (Math.abs(solved.M[i]) > Math.abs(solved.M[iB])) iB = i;
    return { M: Math.abs(solved.M[iB]), z: solved.z ? solved.z[iB] : iB * solved.dz, src: "linear" };
  }
  return { M: null, z: null, src: null };
}
/* F43 (O3): the source of the uncased-flexure demand, for the Module G / report text */
function belowTipSrcText(gc) {
  if (!gc) return "";
  const at = gc.z_MbelowTip != null ? " at " + fmt(gc.z_MbelowTip, 1) + " ft below grade" : "";
  switch (gc.MbelowSrc) {
    case "py": return "max |M| below the casing tip, p-y profile (active case)" + at;
    case "lpile": return "max |M| below the casing tip, imported LPILE profile" + at;
    case "input": return "typed-in Mmax (no LPILE profile imported; it bounds the moment below the tip)";
    case "linear": return "max |M| below the casing tip, linear-estimate profile" + at;
    default: return "moment at the casing tip";
  }
}
