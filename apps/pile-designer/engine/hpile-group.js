/* apps/pile-designer/engine/hpile-group.js — driven H-pile group: axial group resistance, uplift, weak layer below the toe. */
/* ============================================================
   F34 (O45, 2026-10-11): AASHTO LRFD 10th Ed. Art. 10.7.3.9 GROUP RESISTANCE, DRIVEN H-PILES
   ------------------------------------------------------------
   Used only for H-pile groups (pile group mode). Verify the article / equation / table
   numbers and values against the edition in use.
   Soil classification for the group (the tool's static layer types, as hpileGeoCapacity:
   staticType "clay", or a clay / stiff clay p-y layer with no staticType, is cohesive;
   sand and silt are cohesionless). Rule for mixed profiles: the PREDOMINANT type by
   thickness along the embedded length (grade or buried head -> toe); a tie counts as
   cohesive (the cohesive rules are the more conservative). Mixed profiles are flagged.
   Group efficiency eta (AASHTO LRFD 10th Ed. Art. 10.7.3.9; ET1, 2026-10-19):
     cohesionless: eta = 1.0.
     cohesive: eta is reduced ONLY when the cap is NOT in firm contact with the ground
       AND the soil at the surface is soft: eta = 0.65 at s = 2.5B rising linearly to
       1.0 at 6B (0.65 below 2.5B, 1.0 above 6B). Cap in firm contact (any surface soil),
       or cap not in contact with surface soil that is not soft -> eta = 1.0.
       (Before ET1: eta = 1.0 only for cap in contact AND surface not soft.)
     "soft" surface soil: the layer at the top of the embedded length is cohesive with
       S_u < 0.50 ksf (soft / very soft consistency, Terzaghi & Peck), or (PDSS, engineer
       decision 2026-12-08) cohesionless (sand / nonplastic silt) with an entered SPT
       N60 < 4 (very loose, Terzaghi & Peck; both classes as tabulated in FHWA GEC 5).
       A cohesionless surface layer with no N60 entered (blank / 0) is not tested (not soft).
       Before PDSS: a cohesionless surface layer was never "soft".
   Block failure (cohesive groups only), Eqs. C10.7.3.9-1 / -2 / -3:
     R_g = (2X + 2Y) Z S_u,avg + X Y N_c S_u,base
     X = group width (smaller plan dimension), Y = group length, Z = embedded length (ft),
     S_u,avg = average S_u along Z (cohesionless layers counted as S_u = 0: conservative),
     S_u,base = S_u of the layer at the toe (0 when the toe is in a cohesionless layer).
     N_c = 5 (1 + Z/(5X)) (1 + X/(5Y))  for Z/X <= 2.5
     N_c = 7.5 (1 + X/(5Y))             for Z/X >  2.5   (both <= 9)
     (N_c <= 9 never binds with X <= Y; the 10th Ed. equations state no cap.)
     phi_g = 0.60 (Table 10.5.5.2.3-1, block failure in clay).
   in: layers (as hpileGeoCapacity), zTop / zToe (ft below grade), s_dia (s/B), capContact
============================================================ */
const HP_BLOCK_PHI = 0.60;        // Table 10.5.5.2.3-1, group block failure, clay
const HP_SOFT_SU_KSF = 0.50;      // surface soil "soft" below this S_u (engineer, 2026-12-08: kept)
const HP_SOFT_N60 = 4;            // PDSS (engineer, 2026-12-08): cohesionless surface soil "soft" (very loose) below this N60
// PDSS: the "soft" note shown with the group efficiency (screen, report section 11 and the worked-steps report)
const HP_SOFT_NOTE = "surface soil counts as soft when it is cohesive with S_u < " + HP_SOFT_SU_KSF.toFixed(2) + " ksf (the soft and very soft consistency classes, unconfined strength below 1.0 ksf) or cohesionless (sand or nonplastic silt) with an entered SPT N60 < " + HP_SOFT_N60 + " (very loose); both classes as Terzaghi & Peck, as tabulated in FHWA GEC 5. AASHTO LRFD 10th Ed. Art. 10.7.3.9 reduces η in cohesive soil only where the cap is not in firm contact with the ground and the surface soil is soft, and gives no number for \"soft\": these limits are the tool's (engineer's decision). The N60 test uses the SPT value entered for the layer (N1,60 in a project whose SPT basis is N1,60); a cohesionless surface layer with no N60 entered (blank or 0) is not counted as soft.";
// PDSS: the soft-surface test as text (screen and report section 11), e.g. " = 0.35 ksf < 0.50 ksf → soft", ", N60 = 3 < 4 → soft (very loose)"
const hpSoftN = n => fmt(n, Number.isInteger(n) ? 0 : 2);
function hpSurfSoftText(a) {
  if (a.surfClay) return " = " + fmt(a.surfSu, 2) + " ksf " + (a.surfaceSoft ? "<" : "≥") + " " + fmt(HP_SOFT_SU_KSF, 2) + " ksf → " + (a.surfaceSoft ? "soft" : "not soft");
  if (a.surfN != null) return ", N60 = " + hpSoftN(a.surfN) + (a.surfaceSoft ? " < " : " ≥ ") + HP_SOFT_N60 + " → " + (a.surfaceSoft ? "soft (very loose)" : "not soft");
  return ", no N60 entered → not tested, not soft";
}
// ET4 (2026-10-19): warning only (eta unchanged). 10th Ed. 10.7.3.9: eta = 1.0 in cohesionless soil
// is stated for c/c spacing >= 2.5 diameters; closer spacing is left to the engineer.
function hpCohesionlessBelow25Text(s_dia) { return " ⚠ s/B = " + fmt(s_dia, 2) + " < 2.5: AASHTO LRFD 10th Ed. Art. 10.7.3.9 gives η = 1.0 in cohesionless soil only for c/c spacing ≥ 2.5B. Closer spacing needs engineer judgment or a reduced η (enter it with the η override); the tool keeps η = 1.0."; }
function hpStaticIsClay(ly) { return (ly.staticType || ((ly.type === "clay" || ly.type === "stiffclay") ? "clay" : "sand")) === "clay"; }
function hpGroupAashto({ layers, zTop, zToe, s_dia, capContact }) {
  const sorted = (layers || []).slice().sort((a, b) => a.topDepth - b.topDepth);
  const Z = Math.max(zToe - zTop, 0);
  let hClay = 0, hCoh = 0, SuH = 0;
  for (let i = 0; i < sorted.length; i++) {
    const top = sorted[i].topDepth, bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : zToe;
    const h = Math.min(bot, zToe) - Math.max(top, zTop);
    if (h <= 0) continue;
    if (hpStaticIsClay(sorted[i])) { hClay += h; SuH += (sorted[i].Su != null ? sorted[i].Su : 0) * h; }
    else hCoh += h;
  }
  // layer containing a depth (same rule as the toe layer in hpileGeoCapacity)
  const layerAt = (z, last) => {
    let L = sorted[sorted.length - 1] || null;
    for (let i = 0; i < sorted.length; i++) {
      const top = sorted[i].topDepth, bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : last;
      if (z >= top && z < bot) { L = sorted[i]; break; }
    }
    return L;
  };
  const cohesive = hClay > 0 && hClay >= hCoh;
  const mixed = hClay > 0 && hCoh > 0;
  const surf = layerAt(zTop, Infinity);
  const surfClay = !!(surf && hpStaticIsClay(surf));
  const surfSu = surfClay ? (surf.Su != null ? surf.Su : 0) : null;
  // PDSS (engineer, 2026-12-08): a cohesionless surface layer with an entered N60 < 4 (very loose) is soft too.
  // Before: const surfaceSoft = surfClay && surfSu < HP_SOFT_SU_KSF;
  const surfN = (surf && !surfClay && isFinite(surf.N60) && surf.N60 > 0) ? surf.N60 : null;
  const surfaceSoft = surfClay ? surfSu < HP_SOFT_SU_KSF : (surfN != null && surfN < HP_SOFT_N60);
  // ET1 (2026-10-19): 10th Ed. 10.7.3.9 -- reduce only when the cap is NOT in firm contact AND the
  // surface soil is soft. contactEff = true means no reduction (eta = 1.0).
  const contactEff = !!capContact || !surfaceSoft;
  let eta, etaCase;
  if (!cohesive) { eta = 1.0; etaCase = "cohesionless"; }
  else if (contactEff) { eta = 1.0; etaCase = capContact ? "cohesive, cap in firm contact" : "cohesive, cap not in contact, surface soil not soft"; }
  else {
    eta = s_dia <= 2.5 ? 0.65 : (s_dia >= 6 ? 1.0 : 0.65 + 0.35 * (s_dia - 2.5) / 3.5);
    etaCase = "cohesive, cap not in contact, soft surface soil";
  }
  const toeL = layerAt(zToe, zToe + 1);
  const toeClay = !!(toeL && hpStaticIsClay(toeL));
  return { cohesive, mixed, hClay, hCoh, Z, SuAvg: Z > 0 ? SuH / Z : 0, SuBase: toeClay ? (toeL.Su != null ? toeL.Su : 0) : 0, toeClay,
    surfClay, surfSu, surfN, surfaceSoft, capContact: !!capContact, contactEff, eta, etaCase, below25: s_dia < 2.5 - 1e-9 };
}
/* PDHU (2026-12-22): uplift resistance of a driven H-pile group, AASHTO LRFD 10th Ed. Art. 10.7.3.11 (Eqs. 10.7.3.11-1, -2), optional
   (I.hpGrpUpl; off by default). R_ug = the lesser of the sum of the single-pile uplift resistances (at phi_up, Module 01) and the block
   (phi_ug = 0.50, Table 10.5.5.2.3-1, all soils; x 0.80 for a small group, as phi_up). Block, zTop (grade, buried head or scour) to the toe:
     cohesive soil:     (2XZ + 2YZ) S_u,avg + W_g, W_g of the X x Y x Z prism (Fig. 10.7.3.11-2);
     cohesionless soil: W_g of the block spreading 1H:4V upward from the toe (Fig. 10.7.3.11-1).
   Class: the predominant type (hpGroupAashto); a mixed profile takes the lesser of the two blocks (conservative; the article has no rule).
   W_g: soil only (piles and cap neglected, conservative), layer by layer. Unit weight: gamMode "eff" = the layer gamma as entered (the tool
   defines it as effective below the water table, as sptSigmaV uses it); "sub" = gamma - 62.4 pcf everywhere (gamma entered as total, all
   soil below water: the micropile module's rule). A layer without gamma: 57.6 pcf (120 - 62.4).
   Demand: TuGrp (factored net uplift of the group, kip) or n T_u (every pile at the governing pile's uplift, conservative). */
function hpGroupUplift({ layers, zTop, zToe, X, Y, nPiles, ga, phiRup, phiFac, Tu, TuGrp, gamMode }) {
  const Z = Math.max(zToe - zTop, 0), srt = (layers || []).slice().sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0)), parts = [];
  const Vfr = (z1, z2) => { const A = z => (X + (zToe - z) / 2) * (Y + (zToe - z) / 2); return (z2 - z1) / 6 * (A(z1) + 4 * A((z1 + z2) / 2) + A(z2)); };   // exact (area is quadratic in z)
  srt.forEach((ly, i) => {
    const t = Math.max(i === 0 ? 0 : (ly.topDepth || 0), zTop), b = Math.min(i + 1 < srt.length ? (srt[i + 1].topDepth || 0) : zToe, zToe), h = b - t;
    if (!(h > 0)) return;
    const gIn = ly.gamma > 0 ? ly.gamma : null, gam = gIn == null ? 57.6 : (gamMode === "sub" ? Math.max(gIn - 62.4, 0) : gIn);
    parts.push({ i: i + 1, t, b, h, gIn, gam, Vp: X * Y * h, Vf: Vfr(t, b) });
  });
  const blk = coh => { const V = parts.reduce((q, r) => q + (coh ? r.Vp : r.Vf), 0), Wg = parts.reduce((q, r) => q + r.gam / 1000 * (coh ? r.Vp : r.Vf), 0);
    const Rside = coh ? (2 * X * Z + 2 * Y * Z) * ga.SuAvg : 0; return { coh, Vblk: V, Wg, Rside, Rug: Rside + Wg }; };
  let b0 = blk(!!ga.cohesive), alt = null;
  if (ga.mixed) { alt = blk(!ga.cohesive); if (alt.Rug < b0.Rug) { const q = b0; b0 = alt; alt = q; } }
  const phiUg = 0.50 * (phiFac > 0 ? phiFac : 1), phiSum = nPiles * phiRup, phiBlk = phiUg * b0.Rug, phiR = Math.min(phiSum, phiBlk);
  const byGrp = TuGrp > 0, demand = byGrp ? TuGrp : nPiles * Tu;
  return { hp: true, Z, X, Y, Xt: X + Z / 2, Yt: Y + Z / 2, coh: b0.coh, parts, gamMode: gamMode === "sub" ? "sub" : "eff", gamB: b0.Vblk > 0 ? b0.Wg / b0.Vblk : 0,
    Vblk: b0.Vblk, Wg: b0.Wg, Rside: b0.Rside, SuAvg: b0.coh ? ga.SuAvg : null, Rug_blk: b0.Rug, mixed: !!ga.mixed, alt, phiUg, phiBlk, phiSum, phiRup,
    phiR, blockGoverns: phiBlk < phiSum, demand, byGrp, Tu, pass: phiR >= demand };
}
/* F51 (O51, 2026-10-12): ADVISORY only (no check, no pass/fail). A cohesive layer softer than
   the bearing layer at the toe (S_u lower than the toe layer's S_u; any cohesive layer when the
   toe is in a cohesionless layer) starting below the toe within 2 B_g (B_g = the group width,
   the smaller plan dimension X of the block) -- the "strong layer over a weaker compressible
   layer" case of AASHTO LRFD 10th Ed. Art. 10.7.3.9 (and group settlement, 10.7.2.3),
   which the tool does not check. Returns { zLim, layers: [{ i, top, Su }] } or null. */
function hpWeakBelowToe(layers, zToe, Bg) {
  if (!(Bg > 0)) return null;
  const sorted = (layers || []).slice().sort((a, b) => a.topDepth - b.topDepth);
  let toeL = sorted[sorted.length - 1] || null;
  for (let i = 0; i < sorted.length; i++) {
    const top = sorted[i].topDepth, bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : zToe + 1;
    if (zToe >= top && zToe < bot) { toeL = sorted[i]; break; }
  }
  const toeClay = !!(toeL && hpStaticIsClay(toeL));
  const SuToe = toeClay ? (toeL.Su != null ? toeL.Su : 0) : null;
  const zLim = zToe + 2 * Bg;
  const out = [];
  sorted.forEach((ly, i) => {
    if (ly === toeL || !(ly.topDepth > zToe) || ly.topDepth > zLim || !hpStaticIsClay(ly)) return;
    const Su = ly.Su != null ? ly.Su : 0;
    if (!toeClay || Su < SuToe) out.push({ i: i + 1, top: ly.topDepth, Su });
  });
  return out.length ? { zLim, Bg, toeClay, SuToe, layers: out } : null;
}
/* PDHU: the group uplift worked (report steps) and its notes (Module 11, report, printed report). */
function hpGrpUplSteps(g, AA) {
  const u = g.upl, W = u.parts.map(q => pdrN(q.gam / 1000, 4) + "(" + pdrN(u.coh ? q.Vp : q.Vf, 0) + ")").join(" + ");
  const st = [pdrS("uW", "Block weight, soil only (" + (u.coh ? "cohesive: X \u00d7 Y \u00d7 Z = " + fmt(u.X, 2) + " \u00d7 " + fmt(u.Y, 2) + " \u00d7 " + fmt(u.Z, 1) + " ft" : "cohesionless: 1H:4V from the toe, base " + fmt(u.X, 2) + " \u00d7 " + fmt(u.Y, 2) + " ft, top " + fmt(u.Xt, 2) + " \u00d7 " + fmt(u.Yt, 2) + " ft, Z = " + fmt(u.Z, 1) + " ft") + "), layer by layer", "W_{g}", "\\Sigma\\gamma_{i}V_{i}", W, u.Wg, "kip", 1, { ref: AA("Fig. 10.7.3.11-" + (u.coh ? "2" : "1")) })];
  if (u.coh) st.push(pdrS("uS", "Block side shear, S\u0304_u over the full Z (cohesionless layers counted as 0)", "(2XZ + 2YZ)\\bar{S}_{u}", "", "(2(" + pdrN(u.X, 2) + ")(" + pdrN(u.Z, 1) + ") + 2(" + pdrN(u.Y, 2) + ")(" + pdrN(u.Z, 1) + "))(" + pdrN(u.SuAvg, 3) + ")", u.Rside, "kip", 1, { ref: AA("Eq. 10.7.3.11-2") }));
  st.push(pdrS("uB", "Factored block uplift resistance (\u03c6_ug = 0.50, group uplift, all soils" + (u.phiUg < 0.4999 ? "; \u00d7 0.80 small group" : "") + ")", "\\phi_{ug}R_{ug}", pdrN(u.phiUg, 2) + "(" + (u.coh ? "R_{side} + W_{g}" : "W_{g}") + ")", pdrN(u.phiUg, 2) + "(" + pdrN(u.Rug_blk, 1) + ")", u.phiBlk, "kip", 1, { ref: AA("Eq. 10.7.3.11-1, Table 10.5.5.2.3-1") }));
  st.push(pdrS("uI", "Sum of the single-pile uplift resistances (module 01)", "n\\phi_{up}R_{s}", "", g.nPiles + "(" + pdrN(u.phiRup, 1) + ")", u.phiSum, "kip", 1, { ref: AA("Art. 10.7.3.10, 10.7.3.11") }));
  if (!u.byGrp) st.push(pdrS("uD", "Demand: every pile at the governing pile's uplift (conservative)", "nT_{u}", "", g.nPiles + "(" + pdrN(u.Tu, 1) + ")", u.demand, "kip", 1));
  st.push(pdrS("upl", "Group uplift: min(block, \u03a3 single piles) \u2265 " + (u.byGrp ? "the factored group uplift entered" : "n T_u") + " (" + (u.blockGoverns ? "block governs" : "single piles govern") + ")", u.byGrp ? "\\frac{T_{u,group}}{\\phi R_{ug}}" : "\\frac{nT_{u}}{\\phi R_{ug}}", "", "\\frac{" + pdrN(u.demand, 1) + "}{" + pdrN(u.phiR, 1) + "}", u.phiR > 0 ? u.demand / u.phiR : Infinity, "", 3, { ok: !!u.pass, ref: AA("Art. 10.7.3.11") }));
  return st;
}
function hpGrpUplLines(g) {
  const u = g.upl;
  return [(u.coh ? "Block X \u00d7 Y \u00d7 Z = " + fmt(u.X, 2) + " \u00d7 " + fmt(u.Y, 2) + " \u00d7 " + fmt(u.Z, 1) + " ft" : "1H:4V block from the toe: base " + fmt(u.X, 2) + " \u00d7 " + fmt(u.Y, 2) + " ft, top " + fmt(u.Xt, 2) + " \u00d7 " + fmt(u.Yt, 2) + " ft, Z = " + fmt(u.Z, 1) + " ft") + "; V = " + fmt(u.Vblk, 0) + " ft\u00b3",
    "W_g = \u03a3\u03b3V = " + u.parts.map(q => fmt(q.gam / 1000, 4) + " \u00d7 " + fmt(u.coh ? q.Vp : q.Vf, 0)).join(" + ") + " = " + fmt(u.Wg, 1) + " kip",
    ...(u.coh ? ["Side (2XZ + 2YZ)S\u0304u = (2 \u00d7 " + fmt(u.X, 2) + " \u00d7 " + fmt(u.Z, 1) + " + 2 \u00d7 " + fmt(u.Y, 2) + " \u00d7 " + fmt(u.Z, 1) + ") \u00d7 " + fmt(u.SuAvg, 3) + " = " + fmt(u.Rside, 1) + " kip"] : []),
    "\u03c6_ug R_ug = " + fmt(u.phiUg, 2) + " \u00d7 " + (u.coh ? "(" + fmt(u.Rside, 1) + " + " + fmt(u.Wg, 1) + ")" : fmt(u.Wg, 1)) + " = " + fmt(u.phiBlk, 1) + " kip; n\u03c6_up R_s = " + g.nPiles + " \u00d7 " + fmt(u.phiRup, 1) + " = " + fmt(u.phiSum, 1) + " kip"];
}
function hpGrpUplNotes(u) {
  return ["Group uplift block weight W_g: soil only (piles and cap neglected, conservative). Unit weight: " + (u.gamMode === "sub" ? "\u03b3 \u2212 62.4 pcf in every layer (\u03b3 entered as total, all soil below water)" : "the layer \u03b3 as entered; it must be the effective (buoyant) unit weight for a layer below the groundwater level") + ": " + u.parts.map(q => "layer " + q.i + " (" + fmt(q.t, 1) + " to " + fmt(q.b, 1) + " ft) " + fmt(q.gam, 1) + " pcf" + (q.gIn == null ? " (no \u03b3 entered)" : "")).join("; ") + ".",
    ...(u.mixed && u.alt ? ["Mixed profile: the lesser of the two blocks of Art. 10.7.3.11 is used, the " + (u.coh ? "cohesive" : "cohesionless") + " one, " + fmt(u.Rug_blk, 1) + " kip (the " + (u.alt.coh ? "cohesive" : "cohesionless") + " one is " + fmt(u.alt.Rug, 1) + " kip). The article gives no rule for mixed soil."] : []),
    u.byGrp ? "Demand: the factored net uplift of the group entered in Group options." : "Demand: n \u00d7 T_u, every pile at the governing pile's uplift. Where only some piles are in uplift this is conservative: enter the factored net uplift of the group in Group options."];
}
function hpWeakBelowText(w) {
  return "Advisory (not checked): softer cohesive soil below the toe within 2Bɡ = " + fmt(2 * w.Bg, 1) + " ft (to " + fmt(w.zLim, 1) + " ft below grade): " +
    w.layers.map(l => "layer " + l.i + " from " + fmt(l.top, 1) + " ft, Sᵤ = " + fmt(l.Su, 2) + " ksf").join("; ") +
    (w.toeClay ? " < Sᵤ = " + fmt(w.SuToe, 2) + " ksf at the toe" : " under a cohesionless bearing layer") +
    ". A group in a strong layer over a weaker compressible layer: check the bearing resistance of the weaker layer and group settlement (AASHTO 10.7.3.9 / 10.7.2.3) with the geotechnical engineer.";
}
function hpBlockNc(Z, X, Y) { return (Z / X <= 2.5) ? 5 * (1 + Z / (5 * X)) * (1 + X / (5 * Y)) : 7.5 * (1 + X / (5 * Y)); }
