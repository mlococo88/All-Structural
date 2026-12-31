/* apps/pile-designer/engine/cap-loads.js — pile group cap: load points and cases, fixed heads, rigid-cap distribution. */
// ---- Two-table group load model helpers ----
// Table 1 (loadPoints): shared locations [{id,name,x,y,z}].
// Table 2 (groupCases): per-case magnitudes [{id,name,type,mags:{[ptId]:{P,Vx,Vy,Mx,My}}}].
// These migrate from / coexist with the legacy single I.capLoads list.
function deriveLoadPoints(I) {
  if (Array.isArray(I.loadPoints) && I.loadPoints.length) return I.loadPoints;
  // migrate: legacy capLoads locations become the shared point list
  if (Array.isArray(I.capLoads) && I.capLoads.length) {
    return I.capLoads.map((L, i) => ({ id: i + 1, name: L.name || ("Load " + (i + 1)), x: L.x || 0, y: L.y || 0, z: L.z || 0 }));
  }
  // legacy single scalar load
  return [{ id: 1, name: "Load 1", x: I.capLx || 0, y: I.capLy || 0, z: I.capH || 0 }];
}
function deriveGroupCases(I) {
  if (Array.isArray(I.groupCases) && I.groupCases.length) return I.groupCases;
  // migrate: the current single load set becomes "Case 1"
  const pts = deriveLoadPoints(I);
  const mags = {};
  if (Array.isArray(I.capLoads) && I.capLoads.length) {
    I.capLoads.forEach((L, i) => { const id = (I.loadPoints && I.loadPoints[i]) ? I.loadPoints[i].id : (i + 1); mags[id] = { P: L.P || 0, Vx: L.Vx || 0, Vy: L.Vy || 0, Mx: L.Mx || 0, My: L.My || 0 }; });
  } else {
    mags[pts[0].id] = { P: I.capPz || 0, Vx: I.capVx || 0, Vy: I.capVy || 0, Mx: I.capMx || 0, My: I.capMy || 0 };
  }
  return [{ id: 1, name: "Case 1", type: "strength", mags }];
}
// Stem-top elevation for load application. z is measured from the pile heads (bottom of the cap), the plane V z is taken about.
// PDZT (2026-12-24): stem top = cap thickness + stem height. Before: the stem height only, so V x cap thickness was left out of the overturning.
function stemTopZ(I) {
  return (I && I.stemEnable && I.stemH > 0) ? I.stemH + Math.max(I.capThk || 0, 0) : null;
}
/* PDFH (2026-12-24): fixed pile heads. A pile head that can't rotate puts its head moment M_h into the cap, and the cap can only balance it with more
   push and pull in the piles (the portal-frame couple). The sum n M_h is added to the overturning of each group case as its own load line, about the axis
   the shear bends: Delta M_y = n M_h V_x/V, Delta M_x = n M_h V_y/V. M_h = the head moment of the fixed-head lateral solution at the average shear
   V/n, the average axial load and the average p-multiplier. Statics of the cap; the fixed-head lateral solution is the one of the p-y module (AASHTO LRFD 10th Ed. 10.7.2.4).
   Before: pinned heads were assumed in the axial distribution even with the fixed head selected. Optional saved field groupFixedMom (missing = on).
   PD_FRAME = { [group case id]: line } is set by the app before anything is distributed; null (pinned heads, off, Node tests) = no line. */
let PD_FRAME = null;
function pdFrameCan(I) { return !!(I && I.groupEnable && I.pileType !== "iab" && I.solverHead === "fixed" && (I.lateralSource === "py" || I.lateralSource === "solver")); }
function pdFrameOn(I) { return pdFrameCan(I) && I.groupFixedMom !== false; }
// headM(V, P, axis) -> |M_h| (kip-ft) of one pile with head shear V and axial P (kip); null when it does not converge
function pdFrameMoments(I, geom, headM) {
  const pts = deriveLoadPoints(I), out = {};
  deriveGroupCases(I).forEach(gc => {
    if (caseIsZero(gc)) return;
    const cd = computeCapDist(I, geom, caseLoadList(pts, gc, stemTopZ(I), true));
    if (!cd || !(cd.n > 1)) return;
    const vx = cd.Vx / cd.n, vy = cd.Vy / cd.n, v = Math.sqrt(vx * vx + vy * vy), P = Math.max(cd.Pv / cd.n, 0);
    if (!(v > 1e-6)) return;
    let mhx, mhy;
    if (hpWebOn(I)) { mhx = Math.abs(vx) > 1e-6 ? headM(Math.abs(vx), P, hpAxisOfDir(I, "x")) : 0; mhy = Math.abs(vy) > 1e-6 ? headM(Math.abs(vy), P, hpAxisOfDir(I, "y")) : 0; }
    else { const m = headM(v, P); mhx = m == null ? null : m * Math.abs(vx) / v; mhy = m == null ? null : m * Math.abs(vy) / v; }
    if (mhx == null || mhy == null) { out[gc.id] = { fail: true, n: cd.n, v, P }; return; }
    out[gc.id] = { n: cd.n, v, P, mhx, mhy, My: cd.n * mhx * Math.sign(vx), Mx: cd.n * mhy * Math.sign(vy) };
  });
  return out;
}
function pdFrameLine(id) {
  const f = PD_FRAME && PD_FRAME[id];
  return f && !f.fail ? { name: "Fixed-head pile moments (n\u00b7M_h)", x: 0, y: 0, z: 0, P: 0, Vx: 0, Vy: 0, Mx: f.Mx, My: f.My, _frame: f } : null;
}
// PDCF: how the CFST column length is taken (Module 05b and both reports)
function pdcfNote(c) {
  return c.Lf_cfst_basis === "layered solver" ? "L_f = depth to fixity below the original grade from the lateral analysis; L_s = pile head above grade (negative: below grade)."
    : "L_f = closed-form depth to fixity below the scour line; L_s = pile head above grade + design scour.";
}
// one paragraph on the assumptions of the distribution shown (screen and report)
function pdCapNote(I, cd) {
  const f = cd && cd.loads ? (cd.loads.find(L => L._frame) || {})._frame : null;
  return "Rigid cap, identical vertical piles, linear elastic. " + (cd && cd.torOn
      ? "The horizontal loads act off the pile-group centroid, so the shear is V/n plus the torsion share T r/J; the Group rows use the largest pile shear in the group" + (cd.picked ? " (here the pile you picked)" : "") + ", also as the average shear of the per-row distribution. "
      : "The horizontal load goes through the pile-group centroid: equal shear per pile. ")
    + (f ? "Fixed heads: each pile's head moment (" + fmt(Math.sqrt(f.mhx * f.mhx + f.mhy * f.mhy), 1) + " kip\u00b7ft at the average shear " + fmt(f.v, 1) + " kip) is added to the overturning. "
      : pdFrameCan(I) ? (I.groupFixedMom === false ? "Fixed heads: the pile-head moments are left out of the overturning (box off); add them to M_x, M_y yourself. " : PD_FRAME && Object.values(PD_FRAME).some(q => q.fail) ? "Fixed heads: the lateral solve at the average shear did not converge for a case, so its pile-head moments are NOT in the overturning. " : "")
      : I && I.solverHead === "fixed" ? "Fixed heads with a typed-in lateral moment: the pile-head moments are not in the overturning; add them to M_x, M_y. " : "Pinned heads. ")
    + "V\u00b7z is taken about the pile heads (bottom of the cap): for a load at the cap top enter z = the cap thickness." + (cd && cd.unresM > 1e-3 ? " Warning: the piles are in one line, so " + fmt(cd.unresM, 1) + " kip\u00b7ft about that line can't be carried by axial loads and is NOT in the pile loads." : "")
    + capPairNote(cd);   // PDGB
}
// Build a flat load list (computeCapDist input shape) from shared points + one case's magnitudes.
// If a point is flagged atStemTop and a stem-top elevation is provided, its z resolves there.
function caseLoadList(loadPoints, gcase, stemTop, noFrame) {
  const mags = (gcase && gcase.mags) || {};
  const list = loadPoints.map(pt => {
    const m = mags[pt.id] || {};
    return { name: pt.name, x: pt.x || 0, y: pt.y || 0,
      z: (pt.atStemTop && stemTop != null) ? stemTop : (pt.z || 0),
      P: m.P || 0, Vx: m.Vx || 0, Vy: m.Vy || 0, Mx: m.Mx || 0, My: m.My || 0 };
  });
  const fr = !noFrame && gcase ? pdFrameLine(gcase.id) : null; if (fr) list.push(fr);   // PDFH
  list.caseType = (gcase && gcase.type) || "strength";   // EEP: computeCapDist reads it (Extreme Event cap / stem weight factor)
  return list;
}
// Is a case's magnitude set all zero (skip emitting a degenerate _fromGroup case)?
function caseIsZero(gcase) {
  const mags = (gcase && gcase.mags) || {};
  return !Object.values(mags).some(m => m && (m.P || m.Vx || m.Vy || m.Mx || m.My));
}

/* PUP (2026-10-20): a Strength group case whose governing pile is in compression (cap / stem weight at dlFactor, γDC max)
   but which has a pile in net uplift with the weight at γDC min 0.90 (AASHTO LRFD 10th Ed. Table 3.4.1-2) gets a second
   row: a tension check of the most uplifted pile at 0.90 (computeCapDist's dlAlt). Before, only the governing pile was
   checked. Synthetic, not saved; appended after all main Group rows. */
/* PDGB (2026-12-31): a group case loads piles on both sides. Its governing pile (largest |axial|) has the case's own row; the most loaded pile of the
   other sense gets a second row: uplift (pupUpliftRow) or compression (pdgbCompRow). capOther: the most uplifted (sense -1) or most compressed (+1) pile
   of a distribution, null when no pile has that sense. Before: with no cap / stem weight a compression case had no uplift row, and an uplift-governed
   case never had a compression row. */
function capOther(cd, sense) {
  if (!cd || !cd.piles || !cd.piles.length) return null;
  const q = cd.piles.reduce((a, x) => sense * x.axial > sense * a.axial ? x : a, cd.piles[0]);
  if (!(sense * q.axial > 1e-6)) return null;
  const v = cd.vMax || q;
  return { basis: cd.dlBasis, dlFactor: cd.dlFactor, wt: !!(cd.capWt_incl || cd.stemWt_incl), selId: q.id, axial: q.axial, Vx: v.Vx, Vy: v.Vy, Vres: v.Vres };
}
function pdgbCompRow(gc, cd) {
  const a = cd && cd.cmpAlt; if (!a) return null;
  const bt = (gc && gc.type) || "strength";
  return { name: "Group \u25a6 " + (gc ? (gc.name || "case") + " \u00b7 " : "pile ") + "P" + a.selId + " (compression" + (a.wt ? ", \u03b3DC " + fmt(a.dlFactor, 2) : "") + ")",
    type: bt === "tension" ? "strength" : bt, STL: a.axial, Plat: a.Vres || 0, Mhead: 0, _fromGroup: true, _groupCaseId: gc ? gc.id : undefined, _pileId: a.selId, _Vx: a.Vx, _Vy: a.Vy };
}
// PDGB: the second row in words (Module 11 and both reports, after the distribution's assumptions)
function capPairNote(cd) {
  if (!cd || !cd.enable) return "";
  const u = cd.upAlt || (cd.dlBasis === "max" ? cd.dlAlt : null), c = cd.cmpAlt;
  return u && u.axial < -1e-6 ? " Both sides of the case are checked: the design pile in its own Group row, and the most uplifted pile P" + u.selId + " (" + fmt(u.axial, 1) + " kip" + (u.basis === "min" ? ", \u03b3DC 0.90" : "") + ") in a second row."
    : c ? " Both sides of the case are checked: the uplifted pile in its own Group row, and the most compressed pile P" + c.selId + " (" + fmt(c.axial, 1) + " kip" + (c.wt ? ", \u03b3DC " + fmt(c.dlFactor, 2) : "") + ") in a second row." : "";
}
function pupUpliftRow(gc, cd) {
  // PUPE (2026-10-20): an Extreme Event group case (weight at 1.00) whose governing pile is in compression also gets the
  // uplift row for its most uplifted pile at 1.00, checked with the Extreme Event resistance factors (row flag _ee).
  if (gc && gc.type === "extreme") {
    if (!cd || cd.dlBasis !== "ee" || !cd.sel || !(cd.sel.axial >= -1e-6) || !cd.piles || !cd.piles.length) return null;
    const q = cd.piles.reduce((a, x) => x.axial < a.axial ? x : a, cd.piles[0]);
    if (!(q.axial < -1e-6)) return null;
    return { name: "Group \u25a6 " + (gc.name || "case") + " \u00b7 P" + q.id + " (uplift, Extreme Event, \u03b3DC 1.00)", type: "tension",
      STL: Math.abs(q.axial), Plat: (cd.vMax || q).Vres || 0, Mhead: 0, _fromGroup: true, _groupCaseId: gc.id, _pileId: q.id, _ee: true,
      _Vx: (cd.vMax || q).Vx, _Vy: (cd.vMax || q).Vy };   // PDTQ
  }
  if (gc && (gc.type || "strength") !== "strength") return null;
  if (cd && cd.upAlt) { const a = cd.upAlt;   // PDGB: no cap / stem weight in the case, so no \u03b3DC
    return { name: "Group \u25a6 " + (gc ? (gc.name || "case") + " \u00b7 " : "pile ") + "P" + a.selId + " (uplift)", type: "tension",
      STL: Math.abs(a.axial), Plat: a.Vres || 0, Mhead: 0, _fromGroup: true, _groupCaseId: gc ? gc.id : undefined, _pileId: a.selId, _Vx: a.Vx, _Vy: a.Vy }; }
  if (!cd || cd.dlBasis !== "max" || !cd.dlAlt || !(cd.dlAlt.axial < -1e-6)) return null;
  const a = cd.dlAlt;
  return { name: "Group \u25a6 " + (gc ? (gc.name || "case") + " \u00b7 " : "pile ") + "P" + a.selId + " (uplift, \u03b3DC 0.90)", type: "tension",
    STL: Math.abs(a.axial), Plat: a.Vres || 0, Mhead: 0, _fromGroup: true, _groupCaseId: gc ? gc.id : undefined, _pileId: a.selId, _dlMin: true,
    _Vx: a.Vx, _Vy: a.Vy };
}
/* PDL: the cap / stem weight factor basis in words, for the Module 11 cap-distribution text */
function capDlNote(cd) {
  if (!cd || !cd.dlBasis) return "";
  const alt = cd.dlAlt && isFinite(cd.dlAlt.axial) ? (cd.dlBasis === "min" ? " (with \u03b3DC = " + fmt(cd.dlAlt.dlFactor, 2) + ": pile P" + cd.dlAlt.selId + " = " + fmt(cd.dlAlt.axial, 1) + " kip)"
    : "; pile P" + cd.dlAlt.selId + " is in uplift and is checked in its own Group row with \u03b3DC = 0.90: " + fmt(cd.dlAlt.axial, 1) + " kip") : "";   // PUP
  if (cd.dlBasis === "ee") {   // PUPE: name a non-governing uplift pile, checked in its own row
    const q = cd.piles && cd.piles.length ? cd.piles.reduce((a, x) => x.axial < a.axial ? x : a, cd.piles[0]) : null;
    const own = q && q.axial < -1e-6 && cd.sel && cd.sel.axial >= -1e-6 ? "; pile P" + q.id + " is in uplift and is checked in its own Group row: " + fmt(q.axial, 1) + " kip" : "";
    return " \u03b3DC = 1.00 for this Extreme Event case (AASHTO LRFD 10th Ed. Table 3.4.1-1)" + own + ".";
  }
  if (cd.dlBasis === "svc") return " \u03b3DC = 1.00 for this Service case (AASHTO LRFD 10th Ed. Table 3.4.1-1).";
  const pMin = cd.piles && cd.piles.length ? cd.piles.reduce((a, q) => q.axial < a.axial ? q : a, cd.piles[0]) : null;   // PUP: the most uplifted pile
  if (cd.dlBasis === "min") return " \u03b3DC = 0.90 (minimum, AASHTO LRFD 10th Ed. Table 3.4.1-2): the weight resists uplift" + (pMin && pMin.axial < -1e-6 ? " (pile P" + pMin.id + " = " + fmt(pMin.axial, 1) + " kip)" : "") + alt + ".";
  return " \u03b3DC = " + fmt(cd.dlFactor, 2) + " (maximum): the weight adds to compression on the governing pile" + alt + ".";
}
/* PDL (2026-10-20): cap / stem self-weight factor by group-case type (AASHTO LRFD 10th Ed. Table 3.4.1-1, Table 3.4.1-2):
   - "extreme" and "service": 1.00;
   - "tension" (uplift): γDC min 0.90;
   - "strength" (and a list without a case type): the input dlFactor (default 1.25, γDC max) where the weight adds to
     compression, 0.90 where it resists uplift: the case is first distributed with 0.90; if its governing pile (the selected
     pile, else the largest |axial|) is then in uplift, the case is an uplift case and keeps 0.90, otherwise it is
     redistributed with dlFactor. dlBasis says which ("max", "min", "ee", "svc"); dlAlt (text only) is the other side's
     governing pile of an uplift case, or the most uplifted pile with 0.90 of a compression case. */
function computeCapDist(I, grp, loadListOverride) {
  const t = loadListOverride && loadListOverride.caseType;
  const isUp = cd => !!(cd && cd.sel && cd.sel.axial < -1e-6), pair = (cd, src) => { if (isUp(cd)) { const c = capOther(src || cd, 1); if (c) cd.cmpAlt = c; } return cd; };   // PDGB
  if (t === "extreme") return pair(computeCapDistAt(I, grp, loadListOverride, 1.00, "ee"));
  if (t === "service") return pair(computeCapDistAt(I, grp, loadListOverride, 1.00, "svc"));
  if (t === "tension") {   // PDGB: a case entered as uplift is checked on its most uplifted pile (before: on the largest |axial|, so a compression was checked as a tension)
    const cd = computeCapDistAt(I, grp, loadListOverride, 0.90, "min"), q = capOther(cd, -1);
    if (q && !cd.picked && q.selId !== cd.selId) { cd.sel = cd.piles.find(p => p.id === q.selId); cd.selId = q.selId; cd.vRow = cd.vMax || cd.sel; }
    return pair(cd, computeCapDistAt(I, grp, loadListOverride, null, "max"));
  }
  if (!(I.capIncludeWeight || I.stemEnable)) {
    const cd = pair(computeCapDistAt(I, grp, loadListOverride, null, "max"));
    if (!isUp(cd)) { const u = capOther(cd, -1); if (u) cd.upAlt = u; }
    return cd;
  }
  const dMin = computeCapDistAt(I, grp, loadListOverride, 0.90, "min");
  const dMax = computeCapDistAt(I, grp, loadListOverride, null, "max");
  const upl = dMin && dMin.sel && isFinite(dMin.sel.axial) && dMin.sel.axial < -1e-6;
  const use = upl ? dMin : dMax, other = upl ? dMax : dMin;
  // the other side, for the text: with 0.90 the most uplifted pile (if any) of a compression case; with dlFactor the governing pile of an uplift case
  const oPile = upl ? (other && other.sel) : (other && other.piles && other.piles.reduce((a, q) => (!a || q.axial < a.axial) ? q : a, null));
  if (use && oPile && (upl || oPile.axial < -1e-6)) use.dlAlt = { basis: other.dlBasis, dlFactor: other.dlFactor, selId: oPile.id, axial: oPile.axial,
    Vx: (use.vMax || oPile).Vx, Vy: (use.vMax || oPile).Vy, Vres: (use.vMax || oPile).Vres };   // PUP: shears of that pile, for the uplift row of a compression-governed case
  return pair(use, dMax);
}
function computeCapDistAt(I, grp, loadListOverride, dlFOverride, dlBasis) {
  // pile coordinates: explicit list (I.groupPiles) or generated grid from group geometry
  let pts = Array.isArray(I.groupPiles) && I.groupPiles.length
    ? I.groupPiles.map((p, i) => ({ id: i + 1, x: p.x, y: p.y }))
    : (() => {
        const nR = (grp && grp.nRows) || 1, nC = (grp && grp.nCols) || 1, s = ((grp && grp.s_in) || 0) / 12;
        const out = []; for (let ri = 0; ri < nR; ri++) for (let ci = 0; ci < nC; ci++) out.push({ id: out.length + 1, x: ci * s, y: ri * s });
        return out;
      })();
  const n = pts.length || 1;
  const cx = pts.reduce((a, p) => a + p.x, 0) / n, cy = pts.reduce((a, p) => a + p.y, 0) / n;
  const P0 = pts.map(p => ({ id: p.id, x: p.x - cx, y: p.y - cy, xg: p.x, yg: p.y }));
  const Sxx = P0.reduce((a, p) => a + p.x * p.x, 0);
  const Syy = P0.reduce((a, p) => a + p.y * p.y, 0);
  const Sxy = P0.reduce((a, p) => a + p.x * p.y, 0);
  const det = Sxx * Syy - Sxy * Sxy;
  let loadList;
  if (Array.isArray(loadListOverride)) {
    loadList = loadListOverride.map((L, i) => ({
      name: L.name || ("Load " + (i + 1)),
      P: L.P || 0, Vx: L.Vx || 0, Vy: L.Vy || 0, Mx: L.Mx || 0, My: L.My || 0,
      x: L.x || 0, y: L.y || 0, z: L.z || 0, ...(L._frame ? { _frame: L._frame } : {})
    }));
  } else if (Array.isArray(I.capLoads) && I.capLoads.length) {
    loadList = I.capLoads.map((L, i) => ({
      name: L.name || ("Load " + (i + 1)),
      P: L.P || 0, Vx: L.Vx || 0, Vy: L.Vy || 0, Mx: L.Mx || 0, My: L.My || 0,
      x: L.x || 0, y: L.y || 0, z: L.z || 0
    }));
  } else {
    loadList = [{ name: "Load 1", P: I.capPz || 0, Vx: I.capVx || 0, Vy: I.capVy || 0,
      Mx: I.capMx || 0, My: I.capMy || 0, x: I.capLx || 0, y: I.capLy || 0, z: I.capH || 0 }];
  }
  if (!Array.isArray(loadListOverride)) { const fr = pdFrameLine(1); if (fr) loadList = [...loadList, fr]; }   // PDFH: the single-load layout (its case id is 1)
  // Cap self-weight + soil surcharge (FHWA Eq. 8-79 Wc + Ws) at the cap centroid.
  // Offset from the pile-group centroid produces overturning like any eccentric load.
  // Both cap and stem self-weights carry the dead-load factor γDC (AASHTO LRFD
  // Strength I max = 1.25 default; user-overridable via dlFactor).
  // EEP (2026-10-20): an Extreme Event group case takes the cap / stem self-weight at 1.00 (AASHTO LRFD 10th Ed.
  // Table 3.4.1-1, permanent loads 1.00 in Extreme Event I and II; C3.4.1); before, the Strength factor dlFactor (1.25).
  // PDL (2026-10-20): the factor comes from computeCapDist (case type; Strength max / min); "max" = the input dlFactor.
  const dlEE = dlBasis === "ee";
  const dlF = dlFOverride != null ? dlFOverride : (I.dlFactor != null && isFinite(I.dlFactor) && I.dlFactor > 0) ? I.dlFactor : 1.25;
  let capWeight = 0, capWeight_nom = 0, capWt_incl = false;
  if (I.capIncludeWeight && I.capL > 0 && I.capW > 0 && I.capThk > 0) {
    const Wc = I.capL * I.capW * I.capThk * (I.capGamma || 150) / 1000;
    const Ws = (I.capSoilSurcharge || 0) * I.capL * I.capW / 1000;
    capWeight_nom = Wc + Ws;
    capWeight = dlF * capWeight_nom; capWt_incl = true;
    loadList = [...loadList, { name: "Cap weight (\u00d7" + dlF + ")", P: capWeight, Vx: 0, Vy: 0, Mx: 0, My: 0,
      x: I.capCx || 0, y: I.capCy || 0, z: 0, _capWeight: true }];
  }
  // Stem wall self-weight: rectangular stem (Wx \u00d7 Wy \u00d7 H) on top of the cap, applied
  // as a factored vertical force at the stem plan centroid, at the cap top (z = 0 for a
  // pure vertical load; eccentricity from the group centroid produces overturning P\u00b7e).
  let stemWeight = 0, stemWeight_nom = 0, stemWt_incl = false;
  if (I.stemEnable && I.stemWx > 0 && I.stemWy > 0 && I.stemH > 0) {
    stemWeight_nom = I.stemWx * I.stemWy * I.stemH * (I.capGamma || 150) / 1000;
    stemWeight = dlF * stemWeight_nom; stemWt_incl = true;
    loadList = [...loadList, { name: "Stem wall wt (\u00d7" + dlF + ")", P: stemWeight, Vx: 0, Vy: 0, Mx: 0, My: 0,
      x: I.stemX || 0, y: I.stemY || 0, z: 0, _stemWeight: true }];
  }
  let Pv = 0, Vx = 0, Vy = 0, Mx_eff = 0, My_eff = 0;
  const loadContrib = loadList.map(L => {
    const ex = L.x - cx, ey = L.y - cy;
    const dMx = L.Mx + L.Vy * L.z + L.P * ey;
    const dMy = L.My + L.Vx * L.z + L.P * ex;
    Pv += L.P; Vx += L.Vx; Vy += L.Vy; Mx_eff += dMx; My_eff += dMy;
    return { ...L, ex, ey, dMx, dMy };
  });
  const Mx0 = loadContrib.reduce((a, L) => a + L.Mx, 0), My0 = loadContrib.reduce((a, L) => a + L.My, 0);
  // PDTQ (2026-12-24): horizontal loads off the centroid twist the cap: T = sum(e_x V_y - e_y V_x), and each pile takes V/n + T r/J (J = S_xx + S_yy),
  // the elastic share of equal piles. Before: V/n for every pile whatever the eccentricity.
  const Tz = loadContrib.reduce((a, L) => a + L.ex * L.Vy - L.ey * L.Vx, 0), Jp = Sxx + Syy;
  const torOn = Math.abs(Tz) > 1e-6 && Jp > 1e-9;
  // PDCL (2026-12-24): piles in one line (S_xx S_yy = S_xy^2): the moment component along the line, by the distance along it. The component about the line
  // can't be carried by axial loads: unresM, reported. Before: an inclined line took both components twice; the other component was dropped without a word.
  const lin = !(det > 1e-9) && Jp > 1e-9, ux = lin ? Math.sqrt(Sxx / Jp) : 0, uy = lin ? Math.sign(Sxy || (Sxx > 0 ? 0 : 1)) * Math.sqrt(Syy / Jp) : 0;
  const unresM = det > 1e-9 ? 0 : lin ? Math.abs(Mx_eff * ux - My_eff * uy) : Math.sqrt(Mx_eff * Mx_eff + My_eff * My_eff);
  const hh = loadList.length === 1 ? loadList[0].z : 0;
  const Lx = loadList.length === 1 ? (loadList[0].x - cx) : 0, Ly = loadList.length === 1 ? (loadList[0].y - cy) : 0;
  const piles = P0.map(p => {
    let bend = 0;
    if (det > 1e-9) bend = ((Mx_eff * Sxx - My_eff * Sxy) * p.y + (My_eff * Syy - Mx_eff * Sxy) * p.x) / det;
    else if (lin) bend = (My_eff * ux + Mx_eff * uy) * (p.x * ux + p.y * uy) / Jp;
    const axial = Pv / n + bend;
    const vxi = torOn ? Vx / n - Tz * p.y / Jp : Vx / n, vyi = torOn ? Vy / n + Tz * p.x / Jp : Vy / n;
    return { id: p.id, x: p.x, y: p.y, xg: p.xg, yg: p.yg, axial, bend, base: Pv / n,
      Vx: vxi, Vy: vyi, Vres: Math.sqrt(vxi**2 + vyi**2) };
  });
  const axials = piles.map(p => p.axial);
  const maxComp = Math.max(...axials), minAx = Math.min(...axials);
  const picked = !!(I.groupSelPile && piles.find(p => p.id === I.groupSelPile));
  let selId = I.groupSelPile || 0;
  if (!selId || !piles.find(p => p.id === selId)) {
    selId = piles.reduce((a, p) => Math.abs(p.axial) > Math.abs(piles[a].axial) ? piles.indexOf(p) : a, 0);
    selId = piles[selId] ? piles[selId].id : 1;
  }
  const sel = piles.find(p => p.id === selId) || piles[0];
  const vMax = torOn ? piles.reduce((a, p) => p.Vres > a.Vres + 1e-9 ? p : a, piles[0]) : null;   // PDTQ: the most sheared pile
  return {
    Tz, torOn, vMax, picked, vRow: vMax && !picked ? vMax : sel, unresM, lin, ux, uy,   // vRow: the pile whose shear a Group row uses
    enable: !!(Pv || Vx || Vy || Mx_eff || My_eff || loadList.some(L => L.P || L.Vx || L.Vy || L.Mx || L.My)),
    piles, n, cx, cy, Sxx, Syy, Sxy, det,
    Mx_eff, My_eff, Mx0, My0, Vx, Vy, hh, Pv, Lx, Ly,
    loads: loadContrib, nLoads: loadList.length,
    loadPtX: loadList.length === 1 ? loadList[0].x : cx, loadPtY: loadList.length === 1 ? loadList[0].y : cy,
    capWeight, capWt_incl, capWeight_nom,
    stemWeight, stemWt_incl, stemWeight_nom, dlFactor: dlF, dlEE, dlBasis,
    Jpolar: Sxx + Syy,
    Vresultant: Math.sqrt(Vx * Vx + Vy * Vy),
    Mx_shear: Vy * hh, My_shear: Vx * hh,
    Mx_offset: Pv * ((I.capLy || 0) - cy), My_offset: Pv * ((I.capLx || 0) - cx),
    maxComp, maxUplift: minAx, anyUplift: minAx < -1e-6,
    Vres_each: Math.sqrt((Vx/n)**2 + (Vy/n)**2),
    selId, sel, governingAxial: maxComp
  };
}

