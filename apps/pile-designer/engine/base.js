/* apps/pile-designer/engine/base.js — units, soil presets, number format, input checks (blank and negative inputs). */
const { pyEffDepth, REESE_AS, REESE_BS, REESE_AC, REESE_BC, reeseInterp, reesePuTheory, reeseP, PY, pyPofY, pySecantEs, pyPuIntegral, pyGeorgiadis, pyRowEnds, pyDense, mphiSection, solvePyPile, PY_RETRY_CLOSURE_PCT, pyRetryCheck, solvePyWithRetry } = window.SharedPy;   // the p-y engine: shared/py-engine.js
/* ============================================================
   Units & helpers
============================================================ */
const PI = Math.PI;

// ---- Lateral subgrade presets (Reese / Terzaghi) ----
// Sand: coefficient of subgrade reaction n_h (kip/ft^3); Es = n_h * z.
// PDA-D11 (2026-10-20): AASHTO LRFD 10th Ed. Table C10.4.6.3-2 (ksi/ft; x 144 = kip/ft^3): loose 0.417 / 0.208,
// medium 1.11 / 0.556, dense 2.78 / 1.39 (dry or moist / submerged). Before: 20/10, 60/35, 125/65 kip/ft^3 (no source).
const SAND_NH_PRESETS = [
// label, n_h above water table, n_h below (submerged)
{
  key: "loose",
  label: "Loose sand",
  above: 60.0,
  below: 30.0
}, {
  key: "medium",
  label: "Medium dense sand",
  above: 159.8,
  below: 80.1
}, {
  key: "dense",
  label: "Dense sand",
  above: 400.3,
  below: 200.2
}];
// Clay: constant horizontal subgrade modulus k_h (kip/ft^2), stiff-clay style.
const CLAY_KH_PRESETS = [{
  key: "soft",
  label: "Soft clay",
  kh: 30
}, {
  key: "medium",
  label: "Medium clay",
  kh: 100
}, {
  key: "stiff",
  label: "Stiff clay",
  kh: 300
}, {
  key: "hard",
  label: "Hard clay",
  kh: 600
}];
/* PDSP (2026-12-31): one number formatter per count of decimals, kept (toLocaleString makes a new one at every call: half the time of an input change) */
const PD_NF = {};
const pdNF = d => PD_NF[d] || (PD_NF[d] = new Intl.NumberFormat(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmt = (x, d = 2) => {
  if (x === null || x === undefined || isNaN(x)) return "—";
  if (!isFinite(x)) return "∞";
  const a = Math.abs(x);
  if (a !== 0 && (a < 1e-3 || a >= 1e10)) return x.toExponential(d);
  if (a >= 1e6) return Math.round(x).toLocaleString();   // PDSB: a stiffness of 1,216,789 was shown as 1e+6
  return pdNF(d).format(x);
};

// F54 (O13): banner text for blank / invalid numeric inputs (input keys as stored)
const blankInputsMsg = keys => "blank or invalid input" + (keys.length > 1 ? "s " : " ") + keys.map(k => (PD_NEG_RULES.concat(PD_BLANK_MORE).find(x => x[0] === k) || [k, k])[1]).join(", ") + ". Results that use " + (keys.length > 1 ? "them" : "it") + " are not valid (shown as \u2014 or NG) until a number is entered; the field" + (keys.length > 1 ? "s are" : " is") + " marked \u201center a value\u201d in the inputs.";

/* PDNB (2026-11-12, engineer decision): input check of the number fields where a negative value (and, for rule "gt", zero) is
   physically invalid and whose handler has no clamp (category 3 of the DECE entry, PR #1430). A value that breaks its rule is an
   input error: the field is marked (red border; Field also prints the rule), the error is listed in the input-error banner, and the
   results (check summary column, output tabs, status, Report, the pile results hand-off) are withheld until it is fixed. The stored
   value is never changed: a saved project holding such a value opens and shows the error. Rule "gt": > 0; "ge": >= 0. A blank (NaN) is
   an error on any of them (PDBL, below); an unset (null) value is not checked. `when` mirrors where the field is shown. PDRL (2026-11-12,
   engineer decision): the Module 02 / Buckling-module inputs that sat in the output column (withholding the output would have
   hidden them) moved to the input rail and are checked here too (Lateral analysis panel; Buckling panel L_f override). */
const pdMP = I => I.pileType !== "hpile" && I.pileType !== "iab", pdHP = I => I.pileType === "hpile", pdIAB = I => I.pileType === "iab";
const pdGrp = I => !pdIAB(I) && !!I.groupEnable;
const pdLatSrc = (I, src) => !pdIAB(I) && I.lateralSource === src;   // PDRL: the Module 02 lateral basis whose inputs the rail shows
const PD_NEG_RULES = [
  // [key, where › label, unit, rule, when(I, r)]
  ["solverLembed", "Pile geometry › Embedded length", "ft", "gt", pdHP],
  ["Lcased", "Pile geometry › Cased length", "ft", "ge", pdMP],
  ["LbProvided", "Pile geometry › Bond length", "ft", "gt", pdMP],
  ["Lplunge", "Pile geometry › Plunge depth", "ft", "ge", pdMP],
  ["capEmbed", "Pile geometry › Cap embedment", "in", "ge", pdMP],
  ["capEmbedK", "Pile geometry › Fixed-head req. k×D", "×D", "ge", pdMP],
  ["hpFy", "Materials / Pile section › Steel Fy", "ksi", "gt", pdHP],
  ["hpFu", "Materials › Steel Fu", "ksi", "gt", pdHP],
  ["E", "Materials › Es", "ksi", "gt", I => !pdIAB(I)],
  ["fc", "Materials › Cap f'c", "psi", "gt", pdMP],
  ["fcGrout", "Materials › Grout f'c", "psi", "gt", pdMP],
  ["fyb", "Materials › Bar fyb", "ksi", "gt", pdMP],
  ["fub", "Materials › Bar fub", "ksi", "gt", pdMP],
  ["fyc", "Materials › Casing fyc", "ksi", "gt", pdMP],
  ["hpD", "Pile section › Depth d", "in", "gt", pdHP],
  ["hpBf", "Pile section › Flange width bf", "in", "gt", pdHP],
  ["hpTf", "Pile section › Flange thick tf", "in", "gt", pdHP],
  ["hpTw", "Pile section › Web thick tw", "in", "gt", pdHP],
  ["hpCapEmbed", "Pile section › Cap embed", "in", "ge", pdHP],
  ["hpCb", "Pile section › Cᵇ", "", "gt", pdHP],
  ["hpPhiC", "Pile section › φc axial", "", "gt", pdHP],
  ["hpPhiCcomb", "Pile section › φc combined", "", "gt", pdHP],
  ["hpDR", "Pile section › Drag load DR", "kip", "ge", pdHP],
  ["hpGammaDR", "Pile section › γDR structural", "", "ge", pdHP],
  ...[["hpNPQd", "Permanent load Qd", "kip", "ge"], ["hpNPTip", "Tip mobilized", "%", "ge"], ["hpNPzS", "Bottom of settling soil", "ft", "ge"], ["hpNPBias", "Side bias", "", "gt"]].map(([k, l, u, t]) => [k, "Neutral plane › " + l, u, t, I => pdHP(I) && (I.hpNP === "show" || I.hpNP === "use")]),   // PDNP
  ["hpPhiF", "Pile section › φf flexure", "", "gt", pdHP],
  ["hpPhiV", "Pile section › φv shear", "", "gt", pdHP],
  ["hpPhiTy", "Pile section › φy tension yield", "", "gt", pdHP],
  ["hpPhiTu", "Pile section › φu tension fracture", "", "gt", pdHP],
  ["hpPhiGeo", "φ geo sand/silt", "", "gt", I => pdHP(I) || (pdIAB(I) && !!I.iabGeoOn)],
  ["hpPhiGeoClay", "φ geo clay", "", "gt", I => pdHP(I) || (pdIAB(I) && !!I.iabGeoOn)],
  ["hpPhiTipClay", "φ geo clay tip", "", "gt", I => pdHP(I) || (pdIAB(I) && !!I.iabGeoOn)],
  ["hpPhiUp", "φ uplift", "", "gt", I => pdHP(I) || (pdIAB(I) && !!I.iabGeoOn)],
  ["hpCapEmbedK", "Head fixity › Embedment criterion k", "× d", "gt", pdHP],
  ["OD", "Pile section › Casing OD", "in", "gt", pdMP],
  ["tc", "Pile section › Wall t", "in", "gt", pdMP],
  ["corr", "Pile section › Corrosion", "in", "ge", pdMP],
  ["Ab", "Pile section › Bar area Ab", "in²", "gt", pdMP],
  ["dhBond", "Pile section › Drilled-hole dia dₕ", "in", "gt", I => pdMP(I) && !!I.dhBondSeparate],
  ["beta", "Geotechnical › Bond β", "ksf", "gt", pdMP],
  ...[["phiGeo", "φgeo"], ["phiCC", "φcc"], ["phiCU", "φcu"], ["phiF", "φf"], ["phiC", "φc"], ["phiB", "φb"], ["phiV", "φv"], ["phiUp", "φup"], ["phiT", "φt"], ["phiVpunch", "φv punch"]]
    .map(([k, l]) => [k, "Resistance factors › " + l, "", "gt", pdMP]),
  ["hpGrpTu", "Group options › Group uplift demand", "kip", "ge", (I, r) => pdHP(I) && !!I.hpGrpUpl && !!(r && r.group && r.group.enable)],   // PDHU
  ["groupEta", "Group options › η override", "", "gt", (I, r) => !pdIAB(I) && !!I.groupEtaOverride && !!(r && r.group && r.group.enable)],
  ["Kb", "Buckling › Effective length factor K", "", "gt", (I, r) => !pdIAB(I) && !!(r && r.buckling && r.buckling.enable)],
  ["casingJointTenEff", "Uplift › Casing threaded-joint tension efficiency", "%", "ge", pdMP],
  ["AbVerf", "Load test bars › Verification bar Ab", "in²", "gt", pdMP],
  ["AbProof", "Load test bars › Proof bar Ab", "in²", "gt", pdMP],
  ["de1", "Cap geometry › Edge distance 1", "ft", "gt", pdMP],
  ["de2", "Cap geometry › Edge distance 2", "ft", "gt", pdMP],
  ["t1", "Cap geometry › Cap thk 1", "ft", "gt", pdMP],
  ["t2", "Cap geometry › Cap thk 2", "ft", "gt", pdMP],
  ["he1", "Cap geometry › Head embed", "ft", "ge", pdMP],
  ["capBar", "Cap geometry › Cap bar dia", "in", "gt", pdMP],
  ["deflLimit", "Load cases › Service deflection limit", "in", "gt", I => !pdIAB(I)],
  ["pyKrot", "Head condition › Kθ", "kip·in/rad", "ge", I => !pdIAB(I) && I.solverHead !== "fixed"],
  ["pyDeflWarnD", "Large head-deflection warning › y₀ limit", "× D", "ge", I => !pdIAB(I)],
  ["groupSpacingDia", "Pile group › spacing", "× dia", "gt", pdGrp],
  ["capL", "Pile group › Cap length L (x)", "ft", "ge", pdGrp],
  ["capW", "Pile group › Cap width W (y)", "ft", "ge", pdGrp],
  ["capThk", "Pile group › Cap thick t", "ft", "ge", pdGrp],
  ["capEdgeMin", "Pile group › Edge distance min req'd", "in", "ge", pdGrp],
  ["capGamma", "Pile group › Concrete γ", "pcf", "gt", I => pdGrp(I) && !!I.capIncludeWeight],
  ["capSoilSurcharge", "Pile group › Soil surcharge", "psf", "ge", I => pdGrp(I) && !!I.capIncludeWeight],
  ["stemWx", "Pile group › Stem width x", "ft", "ge", I => pdGrp(I) && !!I.stemEnable],
  ["stemWy", "Pile group › Stem width y", "ft", "ge", I => pdGrp(I) && !!I.stemEnable],
  ["stemH", "Pile group › Stem height", "ft", "ge", I => pdGrp(I) && !!I.stemEnable],
  ["dlFactor", "Pile group › Dead-load factor γDC", "", "gt", I => pdGrp(I) && (!!I.capIncludeWeight || !!I.stemEnable)],
  ["iabGeoLength", "Integral abutment › Geotech length", "ft", "ge", pdIAB],
  ["iabDL", "Integral abutment › DL per pile", "kip", "ge", pdIAB],
  ["iabLL", "Integral abutment › LL per pile", "kip", "ge", pdIAB],
  ["iabDW", "Integral abutment › DW per pile", "kip", "ge", pdIAB],
  ["iabBridgeLength", "Integral abutment › Total bridge length", "ft", "ge", pdIAB],
  ["iabAbutHeight", "Integral abutment › Abut. height", "ft", "ge", pdIAB],
  ["iabEmbed", "Integral abutment › Pile embedment into cap", "in", "ge", pdIAB],
  ["iabSpacing", "Integral abutment › Pile spacing c/c", "ft", "ge", pdIAB],
  ["iabScourDepth", "Integral abutment › Tier 2 › Scour/peat depth", "ft", "ge", I => pdIAB(I) && !!I.iabTier2],
  ["iabScourCheck", "Integral abutment › Tier 2 › Check-flood scour depth", "ft", "ge", I => pdIAB(I) && !!I.iabTier2],
  // PDRL (2026-11-12): moved from the output column to the input rail
  ["pyPM", "Lateral analysis › p-multiplier", "", "gt", I => pdLatSrc(I, "py") && !groupPmAutoOn(I)],
  ["pyYM", "Lateral analysis › y-multiplier", "", "gt", I => pdLatSrc(I, "py")],
  ["pyCurveDepth", "Lateral analysis › p-y curve probe depth", "ft", "ge", I => pdLatSrc(I, "py")],
  ["Mmax", "Lateral analysis › Maximum moment Mmax (LPILE)", "kip·ft", "ge", I => pdLatSrc(I, "input")],
  ["solverNh", "Lateral analysis › n_h", "kip/ft³", "gt", I => pdLatSrc(I, "solver") && !I.solverLayered && I.solverSoil === "cohesionless"],
  ["solverKh", "Lateral analysis › k_h", "kip/ft²", "gt", I => pdLatSrc(I, "solver") && !I.solverLayered && I.solverSoil !== "cohesionless"],
  ["LfBuckle", "Buckling › Manual fixity depth L_f", "ft", "ge", (I, r) => !pdIAB(I) && !!(r && r.buckling && r.buckling.enable && r.buckling.lfOverrideActive)]
];
// soil layers (Soil profile tab): the cells shown for the layer's type; rule >= 0
const pdSoilShown = I => !pdIAB(I) || (!!I.iabTier2 && I.iabNlSoilSource === "layered") || !!I.iabGeoOn;
const pdStatShown = I => pdHP(I) || (pdIAB(I) && !!I.iabGeoOn);
function pdNegLayerKeys(ly, I, i) {
  const isClay = ly.type === "clay" || ly.type === "stiffclay", isRock = ly.type === "weakrock", out = [];
  if (pdSoilShown(I)) {
    if (i > 0) out.push(["topDepth", "top", "ft"]);
    if (isRock) out.push(["qu", "qᵤ", "ksi"], ["Em", "Eₘ", "ksi"], ["rqd", "RQD", "%"]);
    else out.push(["gamma", "γ", "pcf"], isClay ? ["su", "sᵤ", "psf"] : ["phi", "φ", "°"], isClay ? ["eps50", "ε₅₀", ""] : ["k", "k", "pci"]);
  }
  if (pdStatShown(I)) {
    const sClay = (ly.staticType || (isClay ? "clay" : "sand")) === "clay";
    if (sClay) out.push(["Su", "Sᵤ (static)", "ksf"], ["alpha", "α", ""]); else out.push(["N60", "SPT N", "bl/ft"]);
  }
  return out;
}
/* PDBL (2026-12-31, engineer: "Please go ahead" on the layout list): a blank number field (stored as NaN) that is in use on the project's pile
   type is an input error too: before, only the results that used it read "—" or NG, other checks still showed PASS, and the message gave the
   stored name (LbProvided). PD_BLANK_MORE = the fields that may be blank but have no sign rule; PD_BLANK_OK = a blank has a meaning there
   (y0 limit: 0.25). The other number fields never store a blank: they go to 0 or to their default, and show it. */
const PD_BLANK_MORE = [["solverFree", "Pile geometry › Stickup / free length", "ft", "any", I => !pdIAB(I)]], PD_BLANK_OK = ["pyDeflWarnD"];
const pdBlank = v => typeof v === "number" && isNaN(v);
function pdNegCheck(I, r) {
  const out = [], bad = (v, rule) => typeof v === "number" && (rule === "gt" ? v <= 0 : rule === "ge" && v < 0);   // null, "" not checked
  PD_NEG_RULES.concat(PD_BLANK_MORE).forEach(([k, label, unit, rule, when]) => { const v = I[k], b = pdBlank(v) && !PD_BLANK_OK.includes(k); if ((b || bad(v, rule)) && when(I, r)) out.push({ ck: k, label, unit, rule: b ? "blank" : rule, v }); });
  if (Array.isArray(I.soilLayers)) I.soilLayers.forEach((ly, i) => { if (ly && typeof ly === "object") pdNegLayerKeys(ly, I, i).forEach(([k, l, u]) => {
    if (bad(ly[k], "ge")) out.push({ ck: "soilLayers." + i + "." + k, label: "Soil profile › layer " + (i + 1) + " " + l, unit: u, rule: "ge", v: ly[k] }); }); });
  // PDRL: linear-estimate layer table (Lateral analysis panel): n_h (sand) or k_h (other types), the cell shown; rule >= 0
  if (pdLatSrc(I, "solver") && I.solverLayered && Array.isArray(I.soilLayers)) I.soilLayers.forEach((ly, i) => { if (ly && typeof ly === "object") {
    const k = ly.type === "sand" ? "nh" : "kh";
    if (bad(ly[k], "ge")) out.push({ ck: "soilLayers." + i + "." + k, label: "Lateral analysis › linear-estimate layer " + (i + 1) + " " + (k === "nh" ? "n_h" : "k_h"), unit: k === "nh" ? "kip/ft³" : "kip/ft²", rule: "ge", v: ly[k] }); } });
  return out;
}
const pdNegRuleTxt = rule => rule === "blank" ? "is blank: enter a value" : rule === "gt" ? "must be greater than 0" : "must not be negative";
const pdNegMsg = e => e.label + " " + pdNegRuleTxt(e.rule) + (e.rule === "blank" ? "." : " (entered " + fmt(e.v, 3) + (e.unit ? " " + e.unit : "") + ").");
const pdNegAllBlank = errs => errs.length > 0 && errs.every(x => x.rule === "blank");
const pdNegHead = errs => pdNegAllBlank(errs) ? "Input needed" : "Input error" + (errs.length > 1 ? "s" : "");
const PD_NEG_NOTE = "Results are withheld while an input is invalid or blank: the check summary, the output tabs, the overall status, the Report and the pile results hand-off show again once every listed input is corrected. Saved values are kept as entered.";
const PdNegCtx = React.createContext(null);   // App provides { ck: entry } of the current input errors
const pdNegAt = (map, ck) => (map && ck && map[ck]) || null;

