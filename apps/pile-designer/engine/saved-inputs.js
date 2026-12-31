/* apps/pile-designer/engine/saved-inputs.js — saved inputs merged over the defaults, with the migrations of older projects. */
// Merge saved inputs (localStorage / project JSON / library) over the defaults.
//  - A blank numeric field is stored as NaN, which JSON saves as null; a null must not
//    override the default on reload, so it is restored to the default (and reported).
//  - H-pile phi migration (hpPhiRev 2): before rev 2 the H-pile phi fields were unused
//    placeholders (0.53 / 0.45 / 0.35) that only the report printed; the calc hardcoded
//    0.60 / 0.30-0.35 / 0.25. A saved value equal to the old placeholder is moved to the value
//    the calc actually used, so old projects compute exactly as before. Other values are kept.
// The saved-data format is unchanged; only missing/null fields are filled.
let LAST_LOAD_NOTES = [];
function mergeSavedInputs(parsed) {
  const out = { ...DEFAULT_INPUTS };
  const restored = [], notes = [];
  for (const k of Object.keys(parsed || {})) {
    const v = parsed[k];
    if (v === null && typeof DEFAULT_INPUTS[k] === "number") { restored.push(k); out[k] = NaN; continue; }
    out[k] = v;
  }
  // PDBL: a field in use that was saved blank stays blank (the results wait for its value; the default was filled in before); one that is not
  // needed for this project goes back to its default, named
  const usedB = new Set(pdNegCheck(out, { group: { enable: !!out.groupEnable }, buckling: { enable: !!out.bucklingEnable, lfOverrideActive: !!out.bklLfOverride } }).filter(x => x.rule === "blank").map(x => x.ck)), defB = restored.filter(k => !usedB.has(k));
  defB.forEach(k => { out[k] = DEFAULT_INPUTS[k]; });
  if (defB.length) notes.push("Blank fields whose value this project does not need were set to their defaults: " + defB.map(k => (PD_NEG_RULES.concat(PD_BLANK_MORE).find(x => x[0] === k) || [k, k])[1] + " = " + DEFAULT_INPUTS[k]).join(", ") + ".");
  if (parsed && parsed.hpPhiRev == null) {
    const LEGACY = { hpPhiC: [0.53, 0.60], hpPhiGeo: [0.45, 0.30], hpPhiUp: [0.35, 0.25] };
    const changed = [];
    for (const k of Object.keys(LEGACY)) {
      if (out[k] === LEGACY[k][0]) { out[k] = LEGACY[k][1]; changed.push(k + " " + LEGACY[k][0].toFixed(2) + " \u2192 " + LEGACY[k][1].toFixed(2)); }
    }
    if (out.hpDriveCond === "static_generic" && out.hpPhiC === 0.60) out.hpDriveCond = "good";
    out.hpPhiRev = 2;
    if (changed.length && out.pileType === "hpile") notes.push("H-pile resistance factors updated from the old unused placeholders (" + changed.join(", ") + ") to the values the calculation already used. Results are unchanged; the report now shows the factors actually applied.");
  }
  // F29: the p-multiplier source default changed to AASHTO ("aashto"). A project saved
  // without a source predates the choice and used the legacy curve: keep "rollins" so its
  // results reproduce. A saved source (either value) is kept as saved.
  if (parsed && typeof parsed === "object" && parsed.groupPmSource == null) out.groupPmSource = "rollins";
  // PDA (2026-10-20): AASHTO LRFD 10th Ed. corrections, part A. One-time, for a project saved before them (no pdaRev):
  // keep what the old inputs meant, move the old default resistance factors, and say which results change.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 1)) {
    const ch = [];
    const mp = out.pileType !== "hpile" && out.pileType !== "iab";
    // PDA-D5: the SPT column was labelled N1,60: keep the entered values as N1,60 (results unchanged)
    if (parsed.hpSptBasis == null) out.hpSptBasis = "N160";
    if (out.phiT === 0.90) { out.phiT = 0.80; if (mp) ch.push("micropile structural tension \u03c6t 0.90 \u2192 0.80 (Table 10.5.5.2.5-2)"); }
    if (mp && casingJointTenEffOf(out) > 0) ch.push("micropile tension with the casing counted: cased length at min(f_yb, f_yc), uncased length (bar alone) checked too (10.9.3.10.3)");
    if (out.hpPhiTipClay === 0.40) { out.hpPhiTipClay = 0.35; if (out.pileType === "hpile") ch.push("H-pile clay tip \u03c6 0.40 \u2192 0.35 (Table 10.5.5.2.3-1)"); }
    if (out.pileType === "hpile" && out.bucklingEnable) ch.push("H-pile buckling: the column is checked about the weak axis (r_y, Davisson depth to fixity with I_w, C10.7.3.13.4)");
    if (out.pileType === "iab" && out.iabTier2 && out.iabScourDepth > 0) ch.push("integral-abutment Tier 2 with scour: P_r includes the unbraced length (MassDOT 3.10.11.3)");
    if (ch.length) notes.push("This project was saved before the AASHTO LRFD 10th Ed. corrections of 2026-10-20. Results change: " + ch.join("; ") + ". Review the affected checks.");
    if (out.pileType === "hpile" && Array.isArray(out.soilLayers) && out.soilLayers.some(l => l && l.N60 > 0)) notes.push("H-pile SPT values: the static table now states their basis. This project keeps them as N1,60 (as the column was labelled), so its results are unchanged. If they are N60 (for example from the boring-log import), select \"N60\" in the soil profile: the tool then applies the overburden correction C_N (AASHTO LRFD 10th Ed. 10.4.6.2.4).");
    out.pdaRev = 1;
  }
  // PDA part B (2026-10-20): one-time, for a project saved before it (pdaRev < 2).
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 2)) {
    const ch = [];
    const mp = out.pileType !== "hpile" && out.pileType !== "iab";
    // PDA-D10: phiUp 0.50 was the old default for an untested uplift bond: the table value for that case is 0.55
    if (out.phiUp === 0.50) { out.phiUp = 0.55; if (mp) ch.push("micropile uplift \u03c6up 0.50 \u2192 0.55 (presumptive bond, Table 10.5.5.2.5-1; 0.60 with a tension load test)"); }
    if (out.pileType === "hpile") ch.push("H-pile flexure: M_n per 6.12.2.2.1 / Appendix A6 instead of F_y S, and the combined check uses Eq. 6.9.2.2.1-3 when an element is not compact for flexure");
    if (out.pileType === "hpile" && out.solverHead === "fixed" && (out.hpCapEmbed || 0) < 12) ch.push("H-pile head fixity: embedment floor 12 in (10.7.1.2)");
    if (out.pileType === "hpile" && out.hpSptBasis !== "N160" && Array.isArray(out.soilLayers) && out.soilLayers.some(l => l && l.N60 > 0)) ch.push("H-pile SPT N60 basis: C_N averaged over each layer in slices of at most 1 ft");
    if (mp && ((out.fyb || 0) > 87 || (out.fyc || 0) > 87 || (out.fyc || 0) < (out.fyb || 0))) ch.push("micropile axial: f_y limited to the stress at 0.003 strain (87 ksi) and the uncased length uses the bar f_y (10.9.3.10.2)");
    if (mp) ch.push("cap punching: 0.126\u221af'c (Eq. 5.12.8.6.3-1), was 0.125");
    if (out.pileType === "iab" && out.iabTier2 && out.iabScourDepth > 0) ch.push("integral-abutment Tier 2 with scour: M_ry, M_rx per AASHTO (6.12.2.2.1; A6 with lateral-torsional buckling over the scour depth)");
    if (ch.length) notes.push("AASHTO LRFD 10th Ed. corrections, part B (2026-10-20). Results change: " + ch.join("; ") + ". Review the affected checks.");
    out.pdaRev = 2;
  }
  // PDA part C (2026-10-20): one-time note for a project saved before it (pdaRev < 3). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 3)) {
    const ch = [];
    const mp = out.pileType !== "hpile" && out.pileType !== "iab";
    if (mp && (out.Lplunge || 0) > 0) ch.push("micropile bond: the plunge length is included in the bond resistance and the uncased length carries P_u - P_t (10.9.3.10.4)");
    if (mp && out.groupEnable) ch.push("micropile group: efficiency and block failure per 10.9.3.6 \u2192 10.7.3.9 (block \u03c6 0.60 in cohesive soil; no block check in cohesionless soil)");
    if (ch.length) notes.push("AASHTO LRFD 10th Ed. corrections, part C (2026-10-20). Results change: " + ch.join("; ") + ". Review the affected checks.");
    out.pdaRev = 3;
  }
  // PDA-H1 (2026-11-07): one-time note for a project saved before it (pdaRev < 4). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 4)) {
    const mp = out.pileType !== "hpile" && out.pileType !== "iab";
    if (mp && ((out.solverFree || 0) > 0 || (out.scourDepth || 0) > 0 || (out.LuFree || 0) > 0)) notes.push("Micropile combined axial + flexure (Module 05, 2026-11-07): with an unsupported length (stickup, design scour or added length), P_r is now the lesser of the casing column at L_c and the Module 10 column over L_u + L_f (10.9.3.10.2, 10.7.3.13.4). Results change: review the combined check.");
    out.pdaRev = 4;
  }
  // PDA-H2 (2026-11-07): one-time note for a project saved before it (pdaRev < 5). No input is changed (bucklingEnable kept as saved).
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 5)) {
    if (bklAutoOn(out)) notes.push("Buckling (Module 10, 2026-11-07): the column check over the unsupported length now runs automatically when the pile has a stickup or design scour (10.9.3.10.2, 10.7.3.13.4). This project had it switched off: results change" + (out.pileType === "hpile" ? " (H-pile axial P_n and the combined check use the Module 10 column)" : " (the Module 10 buckling check is added)") + ". Review the buckling and axial checks.");
    out.pdaRev = 5;
  }
  // PDA-M1 (2026-11-07): one-time note for a micropile project saved before it (pdaRev < 6). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 6)) {
    if (out.pileType !== "hpile" && out.pileType !== "iab") notes.push("Uncased length (Module G, 2026-11-07): a combined axial + flexure check is added below the casing tip (compression and tension, linear interaction with the bar-only \u03c6M_n; 10.9.3.10.1 \u2192 Sec. 5). The Module G status can change: review it.");
    out.pdaRev = 6;
  }
  // PDA-M4 / M5 (2026-11-07): one-time note for a project saved before it (pdaRev < 7). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 7)) {
    const ly0 = Array.isArray(out.soilLayers) && out.soilLayers.length ? [...out.soilLayers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0))[0] : null;
    const clayS = !!ly0 && (ly0.type === "clay" || ly0.type === "stiffclay") && ((ly0.su || 0) > 0 || (ly0.Su || 0) > 0);
    const grp = !!out.groupEnable && out.pileType !== "iab";
    if (out.pileType !== "iab" && (clayS || grp)) notes.push("Davisson depth to fixity (Module 10, 2026-11-07): " + [clayS ? "a clay top layer now uses E_s = 0.465 S_u (Eq. C10.7.3.13.4-1) instead of the p-y k_h" : null, grp ? "the group spacing reduces the soil modulus (25 % at 3B, 100 % at 8B, C10.7.3.13.4)" : null].filter(Boolean).join("; ") + ". Results change: review the buckling and combined checks.");
    out.pdaRev = 7;
  }
  // PDA-M3 (2026-11-07): one-time note for a micropile project with a plunge saved before it (pdaRev < 8). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 8)) {
    if (out.pileType !== "hpile" && out.pileType !== "iab" && (out.Lplunge || 0) > 0) notes.push("Casing plunge (Module G, 2026-11-07): the AASHTO 10.9.3.10.5 checks are added over the plunge length (casing-to-grout bond and bar development, Sec. 5); the 40 d_b / 3 ft plunge rule is kept and labelled a tool detailing rule. The Module G status can change: review it.");
    out.pdaRev = 8;
  }
  // PDA-M6 (2026-11-07): one-time note for a micropile group with uplift saved before it (pdaRev < 9). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 9)) {
    if (out.pileType !== "hpile" && out.pileType !== "iab" && out.groupEnable && ((out.Tu || 0) > 0 || (Array.isArray(out.loadCases) && out.loadCases.some(c => c && c.type === "tension")))) notes.push("Micropile group uplift (Module 11, 2026-11-07): the group uplift check of 10.9.3.8 \u2192 10.7.3.11 is added (block at \u03c6_ug = 0.50). The group status can change: review it.");
    out.pdaRev = 9;
  }
  // PDLE / PDSL (2026-12-31): one-time notes for a project saved before them (pdaRev < 10). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 10)) {
    if (out.pileType !== "iab") {
      if (out.lateralSource === "solver") notes.push("Linear estimate (Module 02, 2026-12-31): the checks now use the moment it calculates, starting at the pile head and with the H-pile's own EI. Before, they used the typed M_max (" + fmt(out.Mmax, 1) + " kip\u00b7ft). Results change: review them.");
      if ((out.scourDepth || 0) > 0) notes.push("Design scour (2026-12-31): " + (out.lateralSource === "input" ? "" : "the lateral analysis now lowers the ground line to the scour depth (AASHTO 2.6.4.4.2), which raises the moment and the deflection; a box under the scour depth keeps the overburden for a narrow local scour hole. ") + "The Davisson fixity depth uses the soil at the scour line. Results change: review them.");
      if (out.lateralSource === "input" && Array.isArray(out.loadCases) && out.loadCases.some(c => c && c.type === "service")) notes.push("\"Run all cases\" with a typed M_max (2026-12-31): the service cases are now shown as not checked. Before, they passed without a head deflection.");
    }
    out.pdaRev = 10;
  }
  // PDGB / PDLP / PDPD / PDKL / PDCF (2026-12-31): one-time notes for a project saved before them (pdaRev < 11). No input is changed.
  if (parsed && typeof parsed === "object" && !(parsed.pdaRev >= 11)) {
    const mp = out.pileType !== "hpile" && out.pileType !== "iab", grp = !!out.groupEnable && out.pileType !== "iab", L = grp ? groupListed(out) : null;
    const fxReq = Math.max((out.capEmbedK || 2) * out.OD, 6);
    if (mp) notes.push("Punching at the pile head (Module 07, 2026-12-31): the shear depth is now taken from the concrete above the pile head, t_cap \u2212 h_e, instead of the full cap thickness, so \u03c6V_n is lower." + (out.he1 > out.he2 ? " The entered cap embedment of " + fmt(out.he1, 2) + " ft is now used; before, it was limited to " + fmt(out.he2, 2) + " ft, which can also change the head bearing check." : "") + " Results change: review Modules 06 and 07.");
    if (mp && out.solverHead === "fixed" && (out.capEmbed || 0) < fxReq - 1e-9) notes.push("Head fixity (2026-12-31): the head is set to fixed, and the cap embedment of " + fmt(out.capEmbed || 0, 1) + " in is less than the " + fmt(fxReq, 1) + " in needed to develop it. The overall status is now NG; before, this was only a warning.");
    if (mp && bklAutoOn(out)) notes.push("Slenderness (Module 10, 2026-12-31): KL/r above 120 over the unsupported length now makes the overall status NG for a micropile, as it already did for an H-pile.");
    if (L && (L.n !== (out.groupNrows || 0) * (out.groupNcols || 0) || Array.isArray(out.groupPiles))) notes.push("Pile group (Module 11, 2026-12-31): with listed piles, the group efficiency, the block and the group demand now use the " + L.n + " piles in the list, their extents and their smallest spacing. Before, they used the rows, columns and spacing of the grid. Results can change: review the group checks.");
    if (grp && Array.isArray(out.groupCases) && out.groupCases.length) notes.push("Group load cases (2026-12-31): a case that puts some piles in compression and others in uplift now has two rows, one for each. Before, the second pile was missing when the cap weight was not included, or when the uplifted pile governed. New rows can appear in the load case table.");
    if (mp && out.cfstEnable) notes.push("Composite (CFST) check (Module 05b, 2026-12-31): the column length now includes the pile above grade and the design scour. Results change: review it.");
    out.pdaRev = 11;
  }
  LAST_LOAD_NOTES = notes;
  return out;
}
function loadSavedInputs() {
  try {
    const raw = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // merge over defaults so new fields added in later versions still exist
    return mergeSavedInputs(parsed);
  } catch (e) {
    return null;
  }
}

