/* apps/pile-designer/engine/compute.js — computeAll: every check of the active case. */
/* F44 (O35, 2026-10-12): Extreme Event resistance factors. phi = 1.0, uplift 0.80
   (AASHTO LRFD 10th Ed. Art. 10.5.5.3.3 geotechnical, Art. 6.5.5 structural steel).
   Applied by "Run all cases" to every Extreme row and, through computeAll(opts.extremePhi),
   to the modules when an Extreme case is the active case. Micropile keys as before F44;
   the H-pile keys added by F44 (before F44 the H-pile Extreme rows used the strength phi).
   Not overridden (unchanged): cfstPhiC (CFST track) and the H-pile group block phi_g. */
const EXTREME_PHI = { phiGeo: 1.0, phiCC: 1.0, phiCU: 1.0, phiF: 1.0, phiC: 1.0, phiB: 1.0, phiV: 1.0, phiVpunch: 1.0, phiT: 1.0, phiUp: 0.8,
  hpPhiGeo: 1.0, hpPhiGeoClay: 1.0, hpPhiTipClay: 1.0, hpPhiUp: 0.8, hpPhiC: 1.0, hpPhiCcomb: 1.0, hpPhiF: 1.0, hpPhiV: 1.0, hpPhiTy: 1.0, hpPhiTu: 1.0 };
/* F42 (O2): casing threaded-joint tension efficiency, a fraction 0..1 from the optional saved
   field casingJointTenEff (% of the casing tensile capacity). Missing / blank -> 0 (casing
   neglected in tension, FHWA NHI-05-039, unless the joint capacity is documented). */
function casingJointTenEffOf(I) {
  const v = +(I && I.casingJointTenEff);
  return isFinite(v) ? Math.max(Math.min(v, 100), 0) / 100 : 0;
}
function computeAll(I, opts = {}) {
  // F44 (O35): Extreme Event phi when the case being computed is an Extreme case
  const xPhi = !!opts.extremePhi && I.pileType !== "iab";   // no load-case envelope for integral abutments
  if (xPhi) I = Object.assign({}, I, EXTREME_PHI);
  const R = {}; // results
  R.extremePhi = xPhi;
  // PDMG (2026-12-24): micropiles in marginal ground, AASHTO LRFD 10th Ed. 10.5.5.2.5: the factors of Table 10.5.5.2.5-1 are 20 % lower (single-pile
  // bond and uplift, group block 0.60, group uplift 0.50). Optional saved field mpMarginal (missing = off, as before). Not at Extreme Event (10.5.5.3).
  const mgOn = !!I.mpMarginal && I.pileType !== "hpile" && I.pileType !== "iab", mgF = mgOn && !xPhi ? 0.80 : 1;
  if (mgOn) {
    const g0 = I.phiGeo, u0 = I.phiUp != null ? I.phiUp : 0.60;
    R.mg = { f: mgF, geo0: g0, up0: u0, geo: mgF * g0, up: mgF * u0, bl: mgF * 0.60, ug: mgF * 0.50 };
    if (mgF < 1) I = Object.assign({}, I, { phiGeo: R.mg.geo, phiUp: R.mg.up });
  }
  // the resistance factors this result used (display: the modules print these, not I's)
  R.phiUsed = {};
  Object.keys(EXTREME_PHI).forEach(k => { R.phiUsed[k] = I[k]; });
  const warn = [];
  // Hard input errors (force the overall status to fail, shown in a banner) and notes.
  const inputErrors = [], inputNotes = [];
  R.inputErrors = inputErrors;
  R.inputNotes = inputNotes;
  if (I.pileType === "hpile") {
    const _hc = hpCorrInfo(I); // F58 (O28)
    if (_hc && _hc.applied && !(_hc.tf > 0 && _hc.tw > 0)) inputErrors.push("H-pile section loss: 2 \u00d7 " + fmt(_hc.loss, 3) + " in per face leaves t_f = " + fmt(_hc.tf, 3) + " in, t_w = " + fmt(_hc.tw, 3) + " in. No section remains, so the structural results are not meaningful.");
  }
  // F54 (O13): blank / invalid numeric inputs (NaN) -- listed in a banner (screen and report) so
  // the "—" and NG results they cause are explained. Display only: no check, ratio or allPass changes.
  const blankInputs = [];
  for (const k of Object.keys(I)) {
    const v = I[k];
    if (typeof v === "number" && isNaN(v) && k !== "pyDeflWarnD") blankInputs.push(k);   // PDBL: a blank y0 limit is 0.25 (stated at the field)
    else if (Array.isArray(v)) v.forEach((o, i) => { if (o && typeof o === "object") for (const kk of Object.keys(o)) if (typeof o[kk] === "number" && isNaN(o[kk])) blankInputs.push(k + "[" + (i + 1) + "]." + kk); });
  }
  if (blankInputs.length) R.blankInputs = blankInputs;
  // F44 (O35): label the modules / report when the active case is an Extreme Event case
  if (R.extremePhi) inputNotes.push("Extreme Event: φ = 1.0 (uplift 0.80). The active load case is an Extreme Event case, so every resistance factor in the modules is 1.0 (uplift 0.80), as in \"Run all cases\" (AASHTO LRFD 10th Ed. Art. 10.5.5.3.3 / 6.5.5). The φ inputs keep their strength values.");
  if (I.pileType !== "hpile" && I.pileType !== "iab") {
    if (!(I.OD > 0)) inputErrors.push("Casing OD must be greater than 0 (it is " + fmt(I.OD, 3) + " in). Bond, area and capacity results are not meaningful.");
    if (!(I.phiGeo > 0)) inputErrors.push("Geotechnical \u03c6geo must be greater than 0 (it is " + fmt(I.phiGeo, 2) + "). The required bond length divides by it.");
    if (!(I.tc > (I.corr || 0))) inputErrors.push("Casing wall t (" + fmt(I.tc, 3) + " in) must exceed the corrosion allowance (" + fmt(I.corr || 0, 3) + " in). The corroded casing has no wall, so casing area, D/t and flexure are not meaningful.");
  }

  // ---- Materials / unit conversions ----
  const Es = I.E; // ksi
  const fc = I.fc / 1000; // psi -> ksi
  const fyb = I.fyb,
    fub = I.fub,
    fyc = I.fyc;
  const fcGrout = I.fcGrout / 1000; // grout psi -> ksi

  // ---- Loads ----
  const STL = I.STL,
    SVL = I.SVL,
    Plat = I.Plat;

  /* ---------- 1. GEOTECHNICAL AXIAL + LONGITUDINAL GEOMETRY ---------- */
  const OD = I.OD; // in
  const dh = bondHoleDia(I); // bond-zone drilled-hole dia: casing OD unless set separately
  const beta_ksf = I.beta; // ksf bond
  const beta_ksi = beta_ksf / 144; // ksi
  const phi_geo = I.phiGeo;

  // --- Longitudinal geometry (ft) ---
  // Stack: pile head -> cased length (L_cased) -> casing tip.
  // Casing tip plunges L_plunge into the top of the bond zone (overlap).
  // Bond zone runs from top-of-bond down a total bond length L_bond.
  // Therefore: top of bond zone is at depth (L_cased - L_plunge) from head;
  //            casing tip is at depth L_cased; uncased bond below the plunge.
  const L_cased = I.Lcased; // ft, head to casing tip
  const L_plunge = I.Lplunge; // ft, casing overlap into bond zone
  const L_bond = I.LbProvided; // ft, total bond (grout-to-ground) length
  const topOfBond = L_cased - L_plunge; // depth from head to start of bond zone
  const casingTip = L_cased; // depth from head to casing tip
  const bondBottom = topOfBond + L_bond; // depth to pile toe
  const L_uncasedBond = L_bond - L_plunge; // bond length below the casing tip
  const geomValid = L_plunge <= L_bond && L_plunge >= 0 && topOfBond >= 0;

  // Required bond length (geotechnical): STL / (dh*pi*beta*phi)
  const perFt_bond = dh * PI * beta_ksi * 12; // kip per ft of bond (nominal)
  // PDA-L6 (2026-11-07): the bond demand of the geotechnical check includes the factored pile self-weight, gamma_DC W_pile (gamma_DC = 1.25, Table 3.4.1-2;
  // STL is taken to exclude it). W_pile = grout-filled hole (casing OD over the cased length, d_h below) at 0.150 kcf plus the
  // steel (casing over the cased length, bar over the full length) at 0.490 - 0.150 kcf. Uplift: the weight is not credited.
  const Wself = (0.150 * (PI * OD * OD / 4 * (I.Lcased || 0) + PI * dh * dh / 4 * Math.max((I.Lcased || 0) - (I.Lplunge || 0) + (I.LbProvided || 0) - (I.Lcased || 0), 0))
    + (0.490 - 0.150) * (PI * (OD * OD - Math.pow(OD - 2 * (I.tc || 0), 2)) / 4 * (I.Lcased || 0) + (I.Ab || 0) * ((I.Lcased || 0) - (I.Lplunge || 0) + (I.LbProvided || 0)))) / 144;   // kip
  const gDCself = 1.25;
  const geoDemand = STL > 0 ? STL + gDCself * Wself : STL;
  // PDLB (2026-11-10, engineer): no pile weight in the required bond length: L_b,req = STL / (q_b phi_geo) (Eq. 10.9.3.5.2-1 inverted at STL).
  // Before (PDA-L6): geoDemand / (perFt_bond * phi_geo). The geotechnical check R.geo.pass (phi P_n >= STL + gamma_DC W_pile) is unchanged.
  const Lb_req = STL / (perFt_bond * phi_geo); // ft, required EFFECTIVE bond (STL only, pile weight not added)
  // Grout-to-ground bond: since PDA-D8 the plunge length is included (it transfers load to the ground,
  // 10.9.3.10.4); the effective bond length below is L_bond less any bond above the design scour line.   (PDA-L4: comment only)
  const Lb_total = L_bond;                       // total drilled bond zone (entered)
  // PDA-D12 (2026-10-20): design scour depth (AASHTO LRFD 10th Ed. 10.7.3.6): bond above the scour line gives no
  // resistance. Scour line from the head = stickup (signed) + scour depth below grade. 0 (default): unchanged.
  const scourD_mp = Math.max(I.scourDepth || 0, 0);
  const zScourHead = (I.solverFree || 0) + scourD_mp;
  // PDA-D8 (2026-10-20): the plunge length transfers load to the ground (AASHTO LRFD 10th Ed. 10.9.3.10.4, Eq. 10.9.3.10.4-1),
  // so the bond zone counts from its top (the plunge included). Before: L_b,eff = L_bond - L_plunge (plunge excluded).
  const Lb_scour = scourD_mp > 0 ? Math.max(Math.min(zScourHead, bondBottom) - topOfBond, 0) : 0;   // ft of bond lost to scour
  const Lb_eff = Math.max(L_bond - Lb_scour, 0); // effective bond (plunge included), below the scour line
  // plunge length below the scour line, and the factored transfer load P_t = phi pi d_b alpha_b L_p (Eq. 10.9.3.10.4-1)
  const Lp_eff = Math.max(L_plunge - Math.max(zScourHead - topOfBond, 0) * (scourD_mp > 0 ? 1 : 0), 0);
  const Pt_c = phi_geo * dh * PI * beta_ksi * 12 * Lp_eff;   // compression (phi_geo), kip
  const Pt_t = (I.phiUp != null ? I.phiUp : 0.60) * dh * PI * beta_ksi * 12 * Lp_eff;   // tension (phi_up), kip
  const Lb_prov = Lb_eff;                        // provided effective bond
  const Pn_geo = dh * PI * beta_ksi * 12 * Lb_eff; // kip nominal (only below-tip bond develops)
  const phiPn_geo = phi_geo * Pn_geo;
  R.geo = {
    dh,
    beta_ksf,
    beta_ksi,
    phi_geo,
    perFt_bond,
    Lb_req,
    Lb_prov,
    Lb_total,
    Lb_eff,
    Pn_geo,
    phiPn_geo,
    pass: phiPn_geo >= geoDemand,
    demand: geoDemand,
    Wself, gDCself,   // PDA-L6
    // geometry
    L_cased,
    L_plunge,
    L_bond,
    topOfBond,
    casingTip,
    bondBottom,
    L_uncasedBond,
    geomValid,
    scourD: scourD_mp, zScourHead, Lb_scour,   // PDA-D12
    Lp_eff, Pt_c, Pt_t   // PDA-D8
  };

  /* ---------- 2. STRUCTURAL AXIAL ---------- */
  const tc = I.tc; // casing wall thickness in
  const ID = OD - 2 * tc; // in
  const tr = I.corr; // corrosion allowance in
  const tc_r = tc - tr;
  const OD_r = OD - 2 * tr;
  const Acas = PI * (OD_r * OD_r - ID * ID) / 4; // corroded casing area in^2
  const phiCC = I.phiCC,
    phiCU = I.phiCU;
  const Ab = I.Ab; // central bar area in^2
  // PDA-D9 (2026-10-20): AASHTO LRFD 10th Ed. Eq. 10.9.3.10.2a-2: f_y = the least of bar, casing and the stress at a strain
  // of 0.003 (E x 0.003 = 87 ksi); Eq. 10.9.3.10.2b-2 (uncased): bar or the stress at 0.003, whichever is less.
  // Before: f_y = min(f_yb, f_yc) for both lengths, with no 0.003-strain limit.
  const fy003 = (Es > 0 ? Es : 29000) * 0.003;
  const fy = Math.min(fyb, fyc, fy003);   // cased length, ksi
  const fyU = Math.min(fyb, fy003);       // uncased length, ksi

  // Cased grout area
  const Ag_cas = PI * ID * ID / 4 - Ab;
  const Rn_cased = 0.85 * (0.85 * fcGrout * Ag_cas + fy * (Ab + Acas)); // kip
  const phiRn_cased = phiCC * Rn_cased;

  // Uncased grout area (full drill hole)
  const Ag_ucas = PI * dh * dh / 4 - Ab;
  const Rn_ucased = 0.85 * (0.85 * fcGrout * Ag_ucas + fyU * Ab);   // PDA-D9: bar f_y (<= E x 0.003)
  const phiRn_ucased = phiCU * Rn_ucased;

  // --- Plunge load transfer: bar-to-grout development over the plunge ---
  // Below the casing tip the load carried by the casing must transfer to the
  // bar+grout. Over the plunge overlap, the casing is bonded to grout; check
  // that the plunge length develops the casing's share of load via grout bond.
  // Bar develops into grout below tip; required development uses grout bond.
  // Simplified: the grout-to-ground bond over the uncased bond length must
  // carry the full load (already checked in geo). Here we surface the geometry
  // so the engineer can confirm plunge adequacy per FHWA (typically >= bar dev).
  const barDia = 2 * Math.sqrt(Ab / PI); // equiv bar diameter, in
  // FHWA-style minimum plunge guidance: commonly >= the greater of a few feet
  // or the bar development; expose computed minimums for the engineer.
  const plungeMin_dev = Math.max(barDia * 40 / 12, 3); // ~40db dev or 3 ft floor (ft)
  const plunge_ok = L_plunge >= 0 && L_plunge >= Math.min(plungeMin_dev, L_bond);
  // --- Structural tensile resistance (always computed, shown in Section 3) ---
  // Steel section carries tension: central bar + permanent casing (corroded).
  // Nominal Tn = Fy·A_steel; factored Tr = φt·Tn. Reported regardless of whether
  // an uplift demand exists, so the tensile capacity is always visible.
  const phiT_ax = I.phiT;
  const Tn_bar = fyb * Ab;                 // bar yield, kip
  // F42 (O2): casing tension through the threaded joints x the joint efficiency input
  // (casingJointTenEff, % of the casing tensile capacity; default 0 = casing neglected in tension,
  // FHWA NHI-05-039, unless the joint capacity is documented). Before F42: the full casing.
  const casJointEff = casingJointTenEffOf(I);
  // PDA-D3 (2026-10-20): AASHTO LRFD 10th Ed. 10.9.3.10.3. Cased length: R_n = f_y (A_b + A_ct) with f_y = the lesser of
  // bar and casing (Eq. 10.9.3.10.3a-2), A_ct = e_j A_cas (casing area through the threads); with A_ct = 0 the cased
  // segment is the bar alone (f_yb). Uncased length: R_n = f_yb A_b (Eq. 10.9.3.10.3b-2). Both carry the full factored
  // tension, so T_n = the lesser. Before: T_n = f_yb A_b + e_j f_yc A_cas (one segment, the casing at its own f_yc).
  const fyT_cas = casJointEff > 0 ? Math.min(fyb, fyc) : fyb;
  const Tn_casing_full = fyc * Acas;       // casing yield (corroded), kip (display)
  const Tn_casing = fyT_cas * Acas * casJointEff;   // f_y A_ct
  const Tn_cased = fyT_cas * Ab + Tn_casing;        // Eq. 10.9.3.10.3a-2
  const Tn_uncased = Tn_bar;                        // Eq. 10.9.3.10.3b-2
  const Tn_steel = Math.min(Tn_cased, Tn_uncased);  // governing nominal steel tension, kip
  const phiTn_steel = phiT_ax * Tn_steel;  // factored tensile resistance, kip
  R.axial = {
    tc,
    ID,
    tr,
    tc_r,
    OD_r,
    Acas,
    Ab,
    fy, fyU, fy003,   // PDA-D9
    fcGrout,
    barDia,
    Ag_cas,
    Rn_cased,
    phiCC,
    phiRn_cased,
    cased_pass: phiRn_cased >= STL,
    Ag_ucas,
    Rn_ucased,
    phiCU,
    phiRn_ucased,
    // PDA-D8: uncased length carries P_u = Q - P_t (Eq. 10.9.3.10.4-2); before: the full STL
    Pu_unc: Math.max(STL - Pt_c, 0), Pt_c,
    ucased_pass: phiRn_ucased >= Math.max(STL - Pt_c, 0),
    L_plunge,
    plungeMin_dev,
    plunge_ok,
    L_uncasedBond,
    phiT_ax, Tn_bar, Tn_casing, Tn_steel, phiTn_steel, Tn_casing_full, casJointEff, fyT_cas, Tn_cased, Tn_uncased
  };

  /* ---------- 3. LATERAL (Mmax) ---------- */
  // Either user-input or simple Broms-style cantilever estimate from solver.
  // Governing moment: nonlinear p-y solver result flows in automatically when
  // that mode is active (opts.pyMmax), and the linear estimate's in that mode (PDLE, 2026-12-31;
  // before: the typed Mmax was used there); otherwise the input (LPILE) value.
  let Mmax = (opts.pyMmax != null && isFinite(opts.pyMmax)) ? opts.pyMmax : I.Mmax; // kip-ft
  R.MmaxUsed = Mmax;
  R.MmaxSource = I.lateralSource === "solver" ? "linear" : (opts.pyMmax != null && isFinite(opts.pyMmax)) ? "py" : (I.lateralSource === "input" ? "input" : "linear");   // PDLE: pyMmax also carries the linear estimate's moment
  R.lateral = {
    Mmax,
    source: I.lateralSource
  };
  R.linear = opts.linear || null;   // PDLE: the linear estimate's own results (display and report)
  // PDPW (2026-12-31): pile group solved with no group reduction of the p-y curves (AASHTO LRFD 10th Ed. 10.7.2.4)
  if (I.groupEnable && I.pileType !== "iab" && I.lateralSource === "py" && !groupPmAutoOn(I) && (I.pyPM || 1) > 0.999) {
    const pt = groupPmTable(I);
    if (pt.s_dia < 8 && pt.rows.some(q => q.fm < 0.995)) inputNotes.push("Pile group at " + fmt(pt.s_dia, 1) + "B: the p-y analysis uses the p-multiplier 1.00, so the moment and deflection are those of a single pile. The group p-multipliers here are "
      + pt.rows.slice(0, 4).map(q => fmt(q.fm, 2)).join(", ") + (pt.rows.length > 4 ? ", \u2026" : "") + " (row 1 first; AASHTO LRFD 10th Ed. 10.7.2.4). Tick \"Apply group p-multipliers automatically\" in Module 02, or enter your own p-multiplier.");
  }

  /* ---------- 4. CASING FLEXURE (joint) ---------- */
  const IDj = OD_r - tc_r; // ref: OD_r - tc_r/2 - tc_r/2
  const Sj = PI * (Math.pow(OD_r, 4) - Math.pow(IDj, 4)) / (32 * OD_r); // in^3
  const Zj = (Math.pow(OD_r, 3) - Math.pow(IDj, 3)) / 6; // in^3
  const Dt = OD_r / tc_r; // D/t  (ref uses OD_r/(tc_r/2)?) -> ref: OD_r/(tc_r÷2) = 35.2
  const Dt_ref = OD_r / (tc_r / 2);
  const lim_Y = 0.45 * Es / fyc;
  const lim_pl = 0.07 * Es / fyc;
  const lim_31 = 0.31 * Es / fyc;
  let Mn_j, flexMode, flexMsg = "";
  const Mn_j1 = fyc * Zj / 12; // kip-ft (yielding)
  // local buckling branch (compact-noncompact)
  const Mn_j2 = (0.021 * Es / Dt_ref + fyc) * Sj / 12; // kip-ft
  // slender branch (AASHTO 6.12.2.2.3): Mn = Fcr*S, Fcr = 0.33E/(D/t), for 0.31E/Fy < D/t <= 0.45E/Fy
  const Fcr_j3 = 0.33 * Es / Dt_ref; // ksi
  const Mn_j3 = Fcr_j3 * Sj / 12; // kip-ft
  // D/t > 0.45E/Fy is outside 6.12.2.2.3 -> no flexural resistance credited (check fails, with a reason)
  const flexNotPermitted = !(tc_r > 0) || !(Dt_ref <= lim_Y);
  if (!(tc_r > 0)) {
    Mn_j = 0;
    flexMode = "Invalid: corroded wall thickness <= 0";
    flexMsg = "Corroded casing wall t_r = t - corrosion = " + fmt(tc_r, 3) + " in is not positive, so the casing has no section. Reduce the corrosion allowance or increase the wall thickness.";
  } else if (Dt_ref > lim_Y) {
    Mn_j = 0;
    flexMode = "Not permitted: D/t > 0.45E/Fy";
    flexMsg = "Casing D/t = " + fmt(Dt_ref, 1) + " (joint basis, OD_r/(t_r/2)) exceeds the 0.45E/Fy = " + fmt(lim_Y, 1) + " limit of AASHTO 6.12.2.2.3. Circular tubes this slender are outside the scope of that article, so no flexural resistance is credited and the check FAILS. Use a thicker wall or a lower casing D/t.";
  } else if (Dt_ref <= lim_pl) {
    Mn_j = Mn_j1;
    flexMode = "Compact (yielding)";
  } else if (Dt_ref <= lim_31) {
    // noncompact -> use Mn_j2, controlling is min
    Mn_j = Math.min(Mn_j1, Mn_j2);
    flexMode = "Local Buckling (noncompact)";
  } else {
    // slender: 0.31E/Fy < D/t <= 0.45E/Fy
    Mn_j = Mn_j3;
    flexMode = "Local Buckling (slender)";
  }
  const flexCompact = !flexNotPermitted && Dt_ref <= lim_pl;
  const phi_f = I.phiF;
  R.flex = {
    IDj,
    Sj,
    Zj,
    Dt_ref,
    lim_Y,
    lim_pl,
    lim_31,
    OD_r,
    tc_r,
    fyc,
    Mn_j1,
    Mn_j2,
    Fcr_j3,
    Mn_j3,
    Mn_j,
    flexMode,
    flexNotPermitted,
    flexCompact,
    flexMsg,
    phi_f,
    phiMn: phi_f * Mn_j,
    pass: !flexNotPermitted && phi_f * Mn_j >= Mmax,
    Mmax
  };

  /* ---------- 5. COMBINED LOADING (6.9.2.2.1) ---------- */
  const Icas = PI / 64 * (Math.pow(OD_r, 4) - Math.pow(ID, 4)); // in^4
  const rg = Math.sqrt(Icas / Acas); // radius of gyration in
  const K = I.K;
  const Lc = I.Lc; // ft unsupported (soil supported -> 1 ft)
  const slender = K * Lc * 12 / rg;
  const Pe = PI * PI * Es / (slender * slender) * Acas; // kip
  const Po = fyc * Acas; // kip
  const ratio = Po / Pe;
  let Pn_col;
  if (ratio <= 2.25) Pn_col = Math.pow(0.658, ratio) * Po;else Pn_col = 0.877 * Pe;
  const phi_c = I.phiC;
  const Mn_comb = Mn_j; // kip-ft
  const Pu = STL,
    Mu = Mmax;
  // AASHTO 6.9.2.2.1 — ratios taken against the FACTORED resistances Pr=φPn, Mr=φMn.
  // Eqs. 6.9.2.2.1-1/-2 apply only when ALL cross-section elements are COMPACT for
  // flexure; otherwise Eq. 6.9.2.2.1-3 (the additive form) is used, which the
  // provision permits for all member types.
  const Pr_col = phi_c * Pn_col; // factored axial resistance
  const Mr_comb = phi_f * Mn_comb; // factored flexural resistance
  const PuPr = Pu / Pr_col; // Pu/Pr (factored)
  const MuMr = Mu / Mr_comb; // Mu/Mr (factored)
  const isCompact = flexCompact; // D/t <= 0.07E/Fy only (same classification as the flexure check above)
  let interaction, eqUsed;
  if (!isCompact) {
    // noncompact casing -> additive form, Eq. 6.9.2.2.1-3 (valid for all members)
    interaction = PuPr + MuMr;
    eqUsed = "6.9.2.2.1-3";
  } else if (PuPr >= 0.2) {
    interaction = PuPr + 8 / 9 * MuMr;
    eqUsed = "6.9.2.2.1-2";
  } else {
    interaction = PuPr / 2 + MuMr;
    eqUsed = "6.9.2.2.1-1";
  }
  const PuPn = PuPr; // alias kept for existing UI references
  const interaction_ref = PuPr + MuMr; // Eq. 6.9.2.2.1-3 additive form (reference)
  R.comb = {
    Icas,
    Acas,
    rg,
    K,
    Lc,
    slender,
    Pe,
    Po,
    ratio,
    Pn_col,
    phi_c,
    Mn_comb,
    Pu,
    Mu,
    PuPn,
    PuPr,
    MuMr,
    Pr_col,
    Mr_comb,
    interaction,
    eqUsed,
    interaction_ref,
    OD_r,
    ID,
    isCompact,
    flexMode,
    slender_ok: slender < 120,
    pass: !flexNotPermitted && interaction <= 1.0
  };

  /* ---------- 5b. CFST COMPOSITE (AASHTO Art. 6.9.6) ---------- */
  // Parallel composite method, gated behind 6.9.6.2 limitations.
  // Uses corroded casing wall (option) consistent with the non-composite track.
  const cfstCorr = I.cfstUseCorrosion;
  const D_c = cfstCorr ? OD_r : OD; // casing OD (corroded optional)
  const t_c = cfstCorr ? tc_r : tc; // casing wall
  const Di = D_c - 2 * t_c; // inner dia
  const dbar = 2 * Math.sqrt(Ab / PI); // equiv central bar diameter
  const Asb_c = Ab; // central bar area (net through threads = input Ab)
  const Fyst_c = fyc; // casing yield
  const Fyb_c = fyb; // bar yield
  const Ec = 2500 * Math.pow(fcGrout, 0.33); // ksi, AASHTO concrete modulus (fcGrout in ksi)

  const Ast_c = PI / 4 * (D_c * D_c - Di * Di); // casing area
  const Ac_c = PI / 4 * Di * Di - Asb_c; // net concrete/grout core area
  // Po  Eq 6.9.6.3.2-4
  const Po_cfst = 0.95 * fcGrout * Ac_c + Fyst_c * Ast_c + Fyb_c * Asb_c;
  // C'  Eq 6.9.6.3.2-7  (uses unfactored dead load Pdl)
  const Pdl = I.cfstPdl;
  const Cp_raw = 0.15 + Pdl / Po_cfst + (Ast_c + Asb_c) / (Ast_c + Asb_c + Ac_c);
  const Cp = Math.min(Cp_raw, 0.9); // C' <= 0.9 (same cap as the p-y EI_aashto option)
  // stiffnesses
  const Ist_c = PI / 64 * (Math.pow(D_c, 4) - Math.pow(Di, 4));
  const rbar = dbar / 4;
  const Isi_c = PI / 64 * Math.pow(dbar, 4);
  const Ic_c = PI / 64 * Math.pow(Di, 4) - Isi_c;
  const EIeff = Es * Ist_c + Es * Isi_c + Cp * Ec * Ic_c; // kip-in^2
  const EIeff_ft = EIeff / 144; // kip-ft^2

  // unbraced length / buckling
  const nh_cfst = I.cfstNh; // kip/ft^3
  // Depth to fixity: in single-layer sand the closed form Lf = 1.8(EIeff/nh)^0.2
  // applies. When a layered profile is active, that closed form no longer holds,
  // so use the depth to fixity computed by the layered numerical solver instead
  // (passed in via opts.solvedFixity) for consistency across the tool.
  const Lf_cfst_closed = 1.8 * Math.pow(EIeff_ft / nh_cfst, 0.2); // ft (sands, single layer)
  const useSolvedFixity = opts.layered && isFinite(opts.solvedFixity) && opts.solvedFixity > 0;
  const Lf_cfst = useSolvedFixity ? opts.solvedFixity : Lf_cfst_closed;
  const Lf_cfst_basis = useSolvedFixity ? "layered solver" : "closed form 1.8(EIeff/nh)^0.2";
  // PDCF (2026-12-31): the unsupported length above the fixity point is part of the column (10.9.3.10.2, 10.7.3.13.4: L = L_u + L_f). The solver's
  // depth to fixity is measured from the original grade (it includes the scour), the closed form from the scour line. Before: stickup and scour left out.
  const Lsc_cfst = Math.max(I.scourDepth || 0, I.cfstScour || 0, 0);
  const Ls_cfst = useSolvedFixity ? (I.solverFree || 0) : Math.max((I.solverFree || 0) + Lsc_cfst, 0);   // ft, head to where L_f starts (< 0: head below grade)
  const L_cfst = Math.max(Lf_cfst + Ls_cfst, 0.5);
  const K_cfst = I.cfstK;
  const Pe_cfst = PI * PI * EIeff / Math.pow(K_cfst * L_cfst * 12, 2); // kip
  const ratio_cfst = Po_cfst / Pe_cfst;
  let Pn_cfst;
  if (ratio_cfst <= 2.25) Pn_cfst = Math.pow(0.658, ratio_cfst) * Po_cfst;else Pn_cfst = 0.877 * Pe_cfst;
  const phi_c_cfst = I.cfstPhiC;
  const Pr_cfst = phi_c_cfst * Pn_cfst;

  // limitations 6.9.6.2
  const Dt_lim = 0.15 * Es / Fyst_c;
  const Dt_act = D_c / t_c;
  const Dt_ok = Dt_act <= Dt_lim;
  const fc_min = Math.max(3, 0.075 * Fyst_c);
  const fc_ok = fcGrout >= fc_min && fcGrout <= 15; // upper bound per 6.9.6.2
  const cfstQualifies = Dt_ok && fc_ok;

  // ---- material-based interaction C6.12.2.3.3 (plastic stress distribution) ----
  const r_o = D_c / 2,
    rm = r_o - t_c / 2,
    ri = r_o - t_c;
  const rb_i = dbar / 4;
  const tb_i = Asb_c / (2 * PI * rb_i);
  const thetaS = y => Math.asin(Math.max(-1, Math.min(1, y / rm)));
  const thetaB = y => y / rb_i > 1 ? PI / 2 : y / rb_i < -1 ? -PI / 2 : Math.asin(y / rb_i);
  const cOf = y => ri * Math.cos(thetaS(y));
  const cbOf = y => rb_i * Math.cos(thetaB(y));
  function PnMB(y) {
    const ts = thetaS(y),
      tb_ = thetaB(y);
    const T1 = Fyst_c * t_c * rm * (PI - 2 * ts - (PI + 2 * ts));
    const T2 = tb_i * rb_i * (Fyb_c * (PI - 2 * tb_) - (Fyb_c - 0.95 * fcGrout) * (PI + 2 * tb_));
    const T3 = 0.95 * fcGrout / 2 * ((PI - 2 * ts) * ri * ri - 2 * y * cOf(y));
    return T1 + T2 + T3; // kip
  }
  function MnMB(y) {
    // returns kip-ft
    const c_ = cOf(y);
    const M = 0.95 * fcGrout * c_ * (ri * ri - y * y - c_ * c_ / 3) + 4 * Fyst_c * t_c * c_ * rm * rm / ri + 4 * Fyb_c * tb_i * cbOf(y) * rb_i;
    return M / 12;
  }
  // solve y for a target P (bisection on PnMB, decreasing in y)
  function yForP(Ptar) {
    let lo = -r_o * 0.999,
      hi = r_o * 0.999; // PnMB(lo) high compression, PnMB(hi) low
    for (let it = 0; it < 80; it++) {
      const mid = (lo + hi) / 2,
        Pm = PnMB(mid);
      if (Pm - Ptar > 0) lo = mid;else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // interaction key points
  const yA2 = yForP(Pn_cfst);
  const ptA2 = {
    P: Pn_cfst,
    M: MnMB(yA2)
  }; // A''
  const yB = yForP(0);
  const Bp = {
    P: 0,
    M: MnMB(yB)
  }; // B (Mo)
  const Mo = Bp.M;
  // Point C: axial force PC on material curve at M = Mo (the other y giving M=Mo, in compression).
  // find y < yB that gives MnMB(y) ≈ Mo
  function yForM_compression(Mtar) {
    // search y in [-r, yB) for MnMB = Mtar (compression side)
    let lo = -r_o * 0.999,
      hi = yB;
    for (let it = 0; it < 80; it++) {
      const mid = (lo + hi) / 2;
      // MnMB increases then decreases; on compression side (y<yB) it's increasing toward Mo at yB
      if (MnMB(mid) < Mtar) lo = mid;else hi = mid;
    }
    return (lo + hi) / 2;
  }
  const yC = yForM_compression(Mo);
  const PC = PnMB(yC); // axial at point C
  // Point D: PD = 0.5 * PC * (Pn/Po)   (Eq 6.9.6.3.4-1)
  const PD_ = 0.5 * PC * (Pn_cfst / Po_cfst);
  const yD = yForP(PD_);
  const Dp = {
    P: PD_,
    M: MnMB(yD)
  };
  const Ap = {
    P: Pn_cfst,
    M: 0
  }; // A'
  // stability-based curve: linear interp through (B, D, A'') in P
  function MSB(P) {
    const Pp = [Bp.P, Dp.P, ptA2.P],
      Mm = [Bp.M, Dp.M, ptA2.M];
    if (P <= Pp[0]) return Mm[0];
    if (P >= Pp[2]) return Mm[2];
    for (let i = 1; i < 3; i++) if (P <= Pp[i]) {
      const f = (P - Pp[i - 1]) / (Pp[i] - Pp[i - 1]);
      return Mm[i - 1] + f * (Mm[i] - Mm[i - 1]);
    }
    return Mm[2];
  }
  const Pu_cfst = STL;
  // PDCM (2026-12-24): M_r read from the factored curve the diagram draws, phi (P, M): M_r = phi M_SB(P_u / phi). Before: phi M_SB(P_u).
  const Mr_cfst = phi_c_cfst * MSB(Pu_cfst / phi_c_cfst);
  const cfst_axial_pass = Pr_cfst >= Pu_cfst;
  const cfst_pm_pass = Mr_cfst >= Mmax;
  R.cfst = {
    enable: I.cfstEnable,
    qualifies: cfstQualifies,
    D_c,
    t_c,
    Di,
    Ast_c,
    Ac_c,
    Asb_c,
    Ec,
    Po_cfst,
    Cp,
    Cp_raw,
    Pdl,
    Ist_c,
    Isi_c,
    Ic_c,
    EIeff,
    EIeff_ft,
    nh_cfst,
    Lf_cfst,
    Lf_cfst_closed,
    Lf_cfst_basis,
    Ls_cfst,
    L_cfst,
    K_cfst,
    Pe_cfst,
    ratio_cfst,
    Pn_cfst,
    phi_c_cfst,
    Pr_cfst,
    Dt_act,
    Dt_lim,
    Dt_ok,
    fc_min,
    fc_ok,
    fcGrout,
    A2: ptA2,
    Bp,
    Dp,
    Ap,
    Mo,
    PD_,
    Mr_cfst,
    Pu_cfst,
    Mmax,
    cfst_axial_pass,
    cfst_pm_pass,
    pass: !I.cfstEnable || cfstQualifies && cfst_axial_pass && cfst_pm_pass,
    // expose interaction sampler for plotting
    _PnMB: PnMB,
    _MnMB: MnMB,
    _MSB: MSB,
    _r_o: r_o
  };

  /* ---------- 6. PILE HEAD BEARING (5.6.5) ---------- */
  const de1 = I.de1,
    de2 = I.de2,
    he1 = I.he1,
    he2 = I.he2,
    t1 = I.t1,
    t2 = I.t2;
  const d_edge = Math.min(de1, de2) * 12; // in
  const he = (isFinite(he1) && he1 != null ? he1 : he2 || 0) * 12;   // PDPD (2026-12-31): the entered embedment. Before: min(he1, he2), and he2 (1.0 ft, no field) capped it.
  const tcap = Math.min(t1, t2) * 12;
  const da1 = d_edge * 2;
  const db = I.capBar,
    cc = I.cover;
  const da2 = (tcap - he - db - cc) * 2 + OD + (tcap - he - db - cc) * 2; // ref form
  const A1 = OD * OD * PI / 4;
  const A2 = Math.pow(Math.min(da1, da2), 2) * PI / 4;
  const m = Math.min(Math.sqrt(A2 / A1), 2.0);
  const Pn_brg = 0.85 * fc * A1 * m;
  const phi_b = I.phiB;
  R.bearing = {
    d_edge,
    he,
    tcap,
    da1,
    da2,
    A1,
    A2,
    m,
    Pn_brg,
    phi_b,
    phiPn: phi_b * Pn_brg,
    pass: phi_b * Pn_brg >= STL
  };

  /* ---------- 7. PUNCHING SHEAR (5.12.8.6.3) ---------- */
  // PDPD (2026-12-31): the pile bears on the concrete above its head, so h and d_e of 5.7.2.8 are both t_cap - h_e. Before: 0.72 x the full cap thickness,
  // which gave a shear depth larger than the concrete above the pile. The depth to the reinforcement is not deducted (stated in Module 07 and the reports).
  const de_p = Math.max(tcap - he, 0);
  const dv = Math.max(0.9 * de_p, 0.72 * de_p);
  // Critical perimeter at dv/2 from the pile face (AASHTO 5.12.8.6.3): interior circle of
  // diameter OD + dv. Corner/edge truncation kept: quarter circle of the same radius plus two
  // straight legs running to the cap edges (d_edge = pile-centre-to-edge distance).
  const bo1 = PI * (OD + dv);
  const bo2 = PI * (OD + dv) / 4 + 2 * d_edge;
  const bo = Math.min(bo1, bo2);
  // PDA-D14 (2026-10-20): AASHTO LRFD 10th Ed. Eq. 5.12.8.6.3-1: V_n = (0.063 + 0.126/beta_c) lambda sqrt(f'c) b_o d_v
  // <= 0.126 lambda sqrt(f'c) b_o d_v; round pile beta_c = 1 -> the 0.126 limit governs; lambda = 1.0 (normal-weight
  // concrete, 5.4.2.8; no lightweight option). Before: 0.125.
  const lambdaC = 1.0;
  const Vn = 0.126 * lambdaC * Math.sqrt(fc) * bo * dv; // kip (fc in ksi)
  // Concrete punching shear uses its own phi (5.5.4.2, shear = 0.90). The steel-member
  // phiV presets (1.00) no longer reach this concrete check. phiVpunch is optional in saved data.
  const phi_v = (I.phiVpunch != null) ? I.phiVpunch : 0.90;
  R.punch = {
    de_p,
    dv,
    bo1,
    bo2,
    bo,
    Vn,
    phi_v,
    phiVn: phi_v * Vn,
    pass: phi_v * Vn >= STL
  };

  /* ---------- 8. LOAD TESTS ---------- */
  // verification bar & proof bar tension capacity = 0.8*Ab*fyb
  const Ab_verf = I.AbVerf,
    Ab_proof = I.AbProof;
  const Pt_verf = 0.8 * Ab_verf * fyb;
  const Pt_proof = 0.8 * Ab_proof * fyb;
  R.tests = {
    Pn_geo,
    Ab_verf,
    Pt_verf,
    verf_pass: Pt_verf >= Pn_geo,
    Ab_proof,
    Pt_proof,
    proof_pass: Pt_proof >= STL,
    STL
  };

  /* ---------- 9. TENSION / UPLIFT ---------- */
  // Demand: the max tension across all entered load cases (type "tension"),
  // combined with any standalone Tu the user typed. The resistance is ALWAYS
  // reported below even when no tension demand exists, so the factored tensile
  // capacity is always visible.
  const caseTension = (Array.isArray(I.loadCases) ? I.loadCases : [])
    .filter(c => c && c.type === "tension")
    .reduce((mx, c) => Math.max(mx, Math.abs(c.STL || 0)), 0);
  const Tu_case = caseTension;                 // max tension from load cases
  const Tu_manual = I.Tu || 0;                 // standalone user input
  const Tu = Math.max(Tu_manual, Tu_case);     // governing uplift demand (kip)
  const tensionDemandSource = Tu <= 0 ? "none" : (Tu_case >= Tu_manual && Tu_case > 0 ? "case" : "manual");
  const hasTensionDemand = Tu > 0;
  // The module is always shown; "enable" now means "a demand exists to check".
  const enableTension = hasTensionDemand;
  // Geotechnical uplift: same grout-to-ground bond + buoyant pile weight.
  const phi_up = I.phiUp; // uplift geo resistance factor (AASHTO 10.5.5.2.5)
  const Pn_up_bond = dh * PI * beta_ksi * 12 * Lb_prov; // same nominal bond
  // pile self weight (grout + casing + bar), buoyant if below GWT — conservative: neglect for capacity
  const gammaGrout = 0.150; // kcf
  const A_hole = PI * dh * dh / 4 / 144; // ft^2
  const Wpile = gammaGrout * A_hole * Lb_prov; // kip (grout column weight, conservative single contributor)
  const phiPn_up = phi_up * Pn_up_bond; // weight typically added to resistance side or as DC; keep separate
  const geoUp_pass = phiPn_up >= Tu;
  // Structural tension: bar governs (casing tension via joints is separate); FHWA bar tension
  // LRFD: phi * fy * Ab  (phi tension ~0.90 for bar yielding)
  const phi_t = I.phiT;
  const Pn_tension_bar = fyb * Ab; // bar yield (central bar)
  const phiPn_tension = phi_t * Pn_tension_bar;
  // casing tension through the threaded joints: fyc * Acas x the joint efficiency (F42, O2;
  // default 0 %: casing neglected in tension). Before F42: fyc * Acas (full casing).
  const Pn_tension_cas_full = fyc * Acas;
  // PDA-D3 (2026-10-20): cased length f_y (A_b + A_ct), f_y = min(f_yb, f_yc) (Eq. 10.9.3.10.3a-2); uncased length f_yb A_b
  // (Eq. 10.9.3.10.3b-2); each >= T_u. Before: phi_t (f_yb A_b + e_j f_yc A_cas) >= T_u.
  const Pn_tension_cas = fyT_cas * Acas * casJointEff;
  const Pn_tension_cased = fyT_cas * Ab + Pn_tension_cas;
  const phiPn_tension_cas = phi_t * Pn_tension_cas;
  const phiPn_tension_cased = phi_t * Pn_tension_cased;
  const phiPn_tension_total = Math.min(phiPn_tension_cased, phiPn_tension);   // governing segment
  // PDA-D8 (2026-10-20): the uncased length carries T_u - P_t (Eq. 10.9.3.10.4-2, P_t with phi_up; 10.9.3.10.3)
  const Tu_unc = Math.max(Tu - Pt_t, 0);
  const strUp_pass = phiPn_tension_cased >= Tu && phiPn_tension >= Tu_unc;
  R.tension = {
    enable: enableTension,
    Tu,
    Tu_case, Tu_manual, tensionDemandSource, hasTensionDemand,
    phi_up,
    Pn_up_bond,
    phiPn_up,
    Wpile,
    geoUp_pass,
    phi_t,
    Ab,
    Pn_tension_bar,
    phiPn_tension,
    Pn_tension_cas,
    Pn_tension_cas_full, casJointEff,
    phiPn_tension_cas,
    phiPn_tension_total,
    fyT_cas, Pn_tension_cased, phiPn_tension_cased,   // PDA-D3
    Pt_t, Tu_unc,   // PDA-D8
    strUp_pass
  };

  /* ---------- 10. BUCKLING (unsupported length) ---------- */
  // Triggered when an unsupported span exists: stickup, scour zone, soft/liquefiable layer.
  // Effective length = unsupported length + depth to fixity, per discussion.
  const enableBuckling = bklOn(I);   // PDA-H2: automatic with stickup + design scour > 0
  // --- Depth to fixity for BUCKLING (Davisson & Robinson 1965) ---
  // For a laterally-supported pile, the equivalent fixed base for buckling sits a
  // short distance below the top of competent soil — NOT at the lateral moment-zero
  // depth. Davisson's closed forms:
  //   sand / modulus increasing with depth:  z_f ≈ 1.8·T,  T = (EI/n_h)^(1/5)
  //   stiff clay / constant modulus:          z_f ≈ 1.4·R,  R = (EI/k_h)^(1/4)
  // EI here in kip-in^2; convert to consistent units for T,R in ft.
  // SECTION-AWARE: the micropile buckles as its steel casing; the H-pile buckles
  // as its rolled section about the governing (usually weak) axis. Using the
  // casing properties for an H-pile would silently compute the wrong column.
  // NOTE: R.hpileStruct is not assigned until further down, so the H-pile section
  // is derived HERE from the pure hpileSection() helper rather than read off R --
  // depending on assignment order would silently fall back to casing properties.
  const bklIsHP = I.pileType === "hpile";
  let bklI = Icas, bklA = Acas, bklR = rg, bklPo = Po, bklPhiC = phi_c, bklHp = null, bklIw = null, bklRw = null;
  if (bklIsHP) {
    const _hp = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
    const _strong = I.hpAxis !== "weak";   // strong is the default, matching the axial module
    bklI = _strong ? _hp.Ix : _hp.Iy;
    // F58 (O28): with a section-loss zone the column resistance (A, r, P_o) uses the corroded
    // section; bklI (EI: Davisson fixity, LPILE match, P_cr back-calc) stays nominal
    const _hpR = hpileSectionForChecks(I);
    bklA = _hpR.A;                       // Ag (Euler term P_e = pi^2 E A_g / (KL/r)^2)
    bklR = _strong ? _hpR.rx : _hpR.ry;
    // F61 (O61): P_o = F_y A_eff with a slender element; HPAE (2026-10-20): the unified method of 6.9.4.2.2a: P_cr from the
    // column curve with P_o = F_y A_g, then P_n = (P_cr/A_g)·A_eff(F_cr) (colChk, hpColPn). Nonslender: unchanged.
    bklPo = (I.hpFy || 50) * _hpR.A;
    bklHp = _hpR;
    bklPhiC = I.hpPhiC != null ? I.hpPhiC : 0.60; // H-pile phi_c input (6.5.4.2: 0.60 good driving / 0.50 severe)
    // PDA-D1 (2026-10-20): the weak axis (I_y, r_y), used whatever the bending axis (see EI_dav and hpWeakChk below)
    bklIw = _hp.Iy; bklRw = _hpR.ry;
  }
  const EI_bkl = Es * bklI; // kip-in^2
  const EI_bkl_ft = EI_bkl / 144; // kip-ft^2
  // PDA-D1 (2026-10-20): Davisson depth to fixity with the WEAK-axis inertia I_w for the H-pile (AASHTO LRFD 10th Ed.
  // Eqs. C10.7.3.13.4-1 / -2, I_w = weak-axis moment of inertia). Before: the bending-axis I (I_x at the default strong
  // axis). Micropile (round casing): unchanged (EI_dav = EI_bkl).
  const EI_dav = bklIw != null ? Es * bklIw : EI_bkl;   // kip-in^2
  const EI_dav_ft = EI_dav / 144;                       // kip-ft^2
  // pick soil stiffness from the solver inputs (layered: top competent layer)
  // NOTE: this used to be gated on I.solverLayered, but the soil-profile editors
  // in the p-y panel write I.soilLayers WITHOUT setting that flag -- so an edited
  // profile was silently ignored here and Davisson fell back to the global
  // solverSoil/solverNh values. Use the layers whenever they exist, matching what
  // the p-y solver itself does.
  let bklSoilIsSand, bklStiff, bklSoilSrc, bklSu = null, bklKhLayer = null, bklLyr = "top layer";
  const bklLayers = Array.isArray(I.soilLayers) && I.soilLayers.length ? I.soilLayers : null;
  if (bklLayers) {
    // PDSL (2026-12-31): the layer that starts to brace the pile: at the design scour, or at the bottom of an added unsupported length below grade.
    // Before: always the top layer, also when the scour removes it.
    const zBr = Math.max(I.scourDepth || 0, (I.LuFree || 0) - Math.max(I.solverFree || 0, 0), 0);
    const top = soilLayerAt(bklLayers, zBr);
    bklLyr = zBr > 0 ? "layer at " + fmt(zBr, 1) + " ft below grade" : "top layer";
    bklSoilIsSand = top.type === "sand";
    bklStiff = bklSoilIsSand ? top.nh : top.kh;
    bklSoilSrc = "layered profile (" + bklLyr + ": " + (top.type || "sand") + ")";
    // PDA-M4 (2026-11-07): clay top layer with an undrained strength -> E_s = 0.465 S_u (ksi, S_u in ksf; Eq. C10.7.3.13.4-1),
    // x 144 to kip/ft^2. Both S_u entries of a layer (p-y su in psf, static Su in ksf) -> the smaller (conservative). Before: the p-y k_h.
    if (top.type === "clay" || top.type === "stiffclay") {
      const suC = [top.su > 0 ? top.su / 1000 : null, top.Su > 0 ? top.Su : null].filter(x => x != null && isFinite(x));
      if (suC.length) { bklSu = Math.min(...suC); bklKhLayer = bklStiff; bklStiff = 0.465 * bklSu * 144; bklSoilSrc += "; E_s = 0.465 S_u, S_u = " + fmt(bklSu, 2) + " ksf"; }
    }
    // nh/kh can be missing on layers imported before the soil-JSON importer stopped deleting
    // them. Fall back to the new-row defaults (nh 60, kh 150) and say so, instead of NaN.
    if (!(typeof bklStiff === "number" && isFinite(bklStiff) && bklStiff > 0)) {
      bklStiff = bklSoilIsSand ? 60 : 150;
      bklSoilSrc += " \u2014 \u26a0 " + bklLyr + " has no " + (bklSoilIsSand ? "n_h" : "k_h") + "; default " + bklStiff + " used";
      inputNotes.push("Davisson fixity: the " + bklLyr + " of the soil profile has no " + (bklSoilIsSand ? "n_h" : "k_h") + " value, so the default " + (bklSoilIsSand ? "n_h = 60" : "k_h = 150") + " was used. Re-enter it in the soil profile if the buckling check matters.");
    }
  } else {
    bklSoilIsSand = I.solverSoil === "cohesionless";
    bklStiff = bklSoilIsSand ? I.solverNh : I.solverKh;
    bklSoilSrc = "uniform soil (" + (bklSoilIsSand ? "cohesionless" : "cohesive") + ")";
  }
  // PDA-M5 (2026-11-07): group spacing effect on the soil modulus (C10.7.3.13.4): 25 % of the single-pile value at s = 3B,
  // 100 % at s >= 8B, linear between; below 3B the 25 % is kept (conservative). Applied to n_h / E_s (k_h) when the group is on.
  const bklStiffSingle = bklStiff;
  let bklGrpF = 1, bklGrpSB = null;
  if (I.groupEnable && I.pileType !== "iab") {
    const Bg = groupB(I), sc = groupCcSpacing(I);
    if (Bg > 0 && sc > 0) { bklGrpSB = sc / Bg; bklGrpF = bklGrpSB >= 8 ? 1 : bklGrpSB <= 3 ? 0.25 : 0.25 + 0.75 * (bklGrpSB - 3) / 5; bklStiff = bklStiffSingle * bklGrpF; }
  }
  const T_char = Math.pow(EI_dav_ft / Math.max(bklStiff, 1e-6), 1 / 5); // ft (sand); PDA-D1: EI_w for the H-pile
  const R_char = Math.pow(EI_dav_ft / Math.max(bklStiff, 1e-6), 1 / 4); // ft (clay); PDA-D1: EI_w for the H-pile
  const davissonMult = bklSoilIsSand ? 1.8 : 1.4;
  const davissonChar = bklSoilIsSand ? T_char : R_char;
  const Lf_davisson = davissonMult * davissonChar; // ft, suggested buckling fixity depth
  const bklBasis = bklSoilIsSand ? `1.8·T, T=(EI/n_h)^{1/5}=${fmt(T_char, 2)} ft` : `1.4·R, R=(EI/k_h)^{1/4}=${fmt(R_char, 2)} ft`;

  // --- LPILE deflection-matched equivalent cantilever length (final-design basis) ---
  // Find the fixed-base free-head prismatic cantilever length L that reproduces the
  // LPILE head deflection Δ under the same head shear V (and applied moment M):
  //   Δ = V·L³/(3EI) + M·L²/(2EI)     [tip deflection, free-head cantilever]
  // With M=0 this inverts in closed form; with M≠0 solve the cubic numerically.
  // Units: Δ in inches, V in kip, M in kip-in, EI in kip-in². Result L in inches → ft.
  // The "equivalent cantilever length" L already includes the physical unsupported
  // span; the fixity depth below competent soil is d_f = L − L_unsupported.
  let Lf_lpile = null,
    L_equiv_lpile = null,
    lpileMatchOk = false,
    deflDegenerate = null;   // set when the match is physically meaningless
  const useLpileMatch = I.bklUseLpile && I.bklLpileDefl > 0 && I.bklLpileV > 0;
  const bklHeadFixed = I.solverHead === "fixed";
  if (useLpileMatch) {
    const dImg = I.bklLpileDefl; // in
    const Vk = I.bklLpileV; // kip
    const Mk = I.bklLpileM || 0; // kip-in (applied head moment)
    const EIv = EI_bkl; // kip-in²
    let Lin;
    // The equivalent cantilever must carry the SAME head restraint as the pile:
    //   FREE head (flagpole)  : the head translates AND rotates
    //                           delta = V L^3 / (3 EI)   ->  L = (3 EI d / V)^(1/3)
    //   FIXED head (guided)   : the head translates but CANNOT rotate; it develops
    //                           its own reaction moment
    //                           delta = V L^3 / (12 EI)  ->  L = (12 EI d / V)^(1/3)
    // The fixed-head cantilever is 4x stiffer for the same length, so the length that
    // reproduces a given deflection is (12/3)^(1/3) = 1.587x LONGER. Using the free
    // form on a fixed-head deflection recovers L ~37% too short -> shorter KL ->
    // higher Pe -> OVERSTATES buckling capacity. This used to be handled by refusing
    // to run and showing a warning; it now uses the correct relation for each case.
    //
    // An APPLIED head moment is only meaningful for a free head. A fixed head does not
    // take an applied M as an input -- the restraint generates whatever moment it needs
    // (that moment is an OUTPUT of the solve). So M is used only in the free branch.
    if (bklHeadFixed) {
      Lin = Math.pow(12 * EIv * dImg / Vk, 1 / 3);   // guided cantilever, M not applicable
    } else if (Math.abs(Mk) < 1e-9) {
      Lin = Math.pow(3 * EIv * dImg / Vk, 1 / 3);    // free head, closed form, M=0
    } else {
      // free head with applied M: solve f(L)=V L³/(3EI) + M L²/(2EI) − Δ = 0 by bisection
      const f = L => Vk * L * L * L / (3 * EIv) + Mk * L * L / (2 * EIv) - dImg;
      let lo = 0.01,
        hi = 1200; // in (up to 100 ft)
      if (f(lo) * f(hi) <= 0) {
        for (let it = 0; it < 80; it++) {
          const mid = (lo + hi) / 2;
          if (f(lo) * f(mid) <= 0) hi = mid;else lo = mid;
        }
        Lin = (lo + hi) / 2;
      } else {
        Lin = Math.pow(3 * EIv * dImg / Vk, 1 / 3); // fallback to shear-only if no bracket
      }
    }
    L_equiv_lpile = Lin / 12; // ft (full equivalent cantilever length)
    // Lu used for buckling is FLOORED at the physical stickup (see below):
    // subtract the same floored value here so Lf + Lu reassemble consistently.
    const LuHere = Math.max(I.LuFree || 0, ((I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0) + Math.max(I.scourDepth || 0, 0));   // PDA-D12: + design scour, as Lu_free
    const LfRaw = L_equiv_lpile - LuHere;          // ft below competent soil
    // A deflection match is only MEANINGFUL when the equivalent cantilever comes out
    // LONGER than the physically unsupported span -- the soil must add some fixity
    // depth below grade. If L_equiv <= Lu the match is degenerate: it is telling us
    // the pile is at least as flexible as a cantilever that is free all the way to
    // the mudline, which means the deflection fed in is too large for this EI/V
    // (usually a non-converged p-y solve, a deflection from a different load case,
    // or wrong units). This used to be clamped with Math.max(..., 0), silently
    // reporting Lf = 0.0 ft and then running the column check as though the pile were
    // FIXED AT THE MUDLINE -- exactly the unconservative assumption this module exists
    // to remove. Reject it instead and say why.
    const MIN_LF = 0.5;                            // ft; below this the match is noise
    if (!isFinite(LfRaw) || LfRaw < MIN_LF) {
      lpileMatchOk = false;
      Lf_lpile = null;
      deflDegenerate = {
        L_equiv: L_equiv_lpile, Lu: LuHere, LfRaw,
        atBound: Lin >= 1199,                      // bisection hit its 100 ft ceiling
        defl: dImg, V: Vk
      };
    } else {
      Lf_lpile = LfRaw;
      lpileMatchOk = true;
    }
  }

  // Lu is FLOORED at the physical stickup: the free length above grade is a
  // physical fact the app already knows (Module 02 geometry), and the simplified
  // column check must never treat air as soil bracing. The user's LuFree can
  // ADD scour/void/soft-layer length beyond the stickup, but never reduce below it.
  const stickPos = (I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0;
  // PDA-D12 (2026-10-20): the design scour depth is unsupported too: L_u >= stickup + scour (10.7.3.6, 10.7.3.13.4)
  const scourBkl = Math.max(I.scourDepth || 0, 0);
  const Lu_free = Math.max(I.LuFree || 0, stickPos + scourBkl); // ft, physically unsupported (air/water/scour/soft)
  const LuFloored = Lu_free > (I.LuFree || 0); // true when the stickup floor governed
  const Kb = I.Kb; // effective length factor (free head ~2.1)
  // ---- Per-method column check ----------------------------------------
  // Each buckling METHOD supplies only a fixity depth Lf (or, for the
  // nonlinear ramp, a critical thrust Pcr directly). Everything downstream
  // -- unbraced length, effective length, slenderness, Euler load, the
  // AASHTO column curve, and the factored resistance -- is IDENTICAL across
  // methods. colChk() is that shared closer, so the three tabs differ only
  // in HOW Lf was obtained, never in how the capacity is computed from it.
  // PDA-D1: rr = radius of gyration of the axis checked (omitted -> bklR, the bending axis, as before)
  const colChk = (Lf, PeOverride, rr) => {
    const rUse = (rr != null && rr > 0) ? rr : bklR;
    const Le = Lu_free + (Lf != null ? Lf : 0);          // ft, unbraced
    const KL = Kb * Le;                                   // ft, effective
    const slender = Kb * Le * 12 / rUse;                  // KL/r (section-aware radius)
    const Pe = (PeOverride != null && isFinite(PeOverride) && PeOverride > 0)
      ? PeOverride                                        // nonlinear ramp: Pcr used AS Pe
      : PI * PI * Es / (slender * slender) * bklA;        // Euler (section-aware area)
    const ratio = bklPo / Pe;
    const uni = bklHp ? hpColPn(bklHp, Es, I.hpFy || 50, Pe) : null;   // HPAE: H-pile, slender elements at F_cr
    const Pn = uni ? uni.Pn : (ratio <= 2.25 ? Math.pow(0.658, ratio) * bklPo : 0.877 * Pe);
    const phiPn = bklPhiC * Pn;
    return {
      Lf, Le, KL, slender, slender_ok: slender < 120, r: rUse, weakAxis: bklRw != null && rUse === bklRw,
      Pe, ratio, Pn, phiPn, uni: uni && uni.ae.anySlender ? { Pcr: uni.Pcr, Fcr: uni.Fcr, Aeff: uni.Aeff, Ag: bklHp.A } : null,
      pass: phiPn >= STL,
      inelastic: ratio <= 2.25
    };
  };

  // --- Method 1: Davisson closed form (always available) ---
  // PDA-D1 (2026-10-20): an H-pile over the unsupported length is unbraced about BOTH axes, so the column check
  // uses the larger KL/r, i.e. r_y (6.9.4.1.2 / 6.9.3), with L_f from I_w (C10.7.3.13.4). Before: r of the bending
  // axis (r_x at the default strong axis). Micropile: unchanged.
  const m_davisson = colChk(Lf_davisson, null, bklRw != null ? Math.min(bklR, bklRw) : null);
  // PDA-D1: a deflection-matched / P-crit result comes from a solve in the BENDING plane. When that is the strong
  // axis of an H-pile, the weak axis is checked too (Davisson, I_w, r_y) and the lower phi_c P_n governs (weakGov).
  const hpWeakChk = (bklRw != null && bklR > bklRw + 1e-9) ? colChk(Lf_davisson, null, bklRw) : null;
  const withWeak = m => {
    if (!m || !hpWeakChk) return m;
    if (hpWeakChk.phiPn < m.phiPn) return Object.assign({}, hpWeakChk, { weakGov: true, bend: m });
    m.weakChk = hpWeakChk;
    return m;
  };

  // --- Method 2: deflection-matched equivalent cantilever ---
  // Source is whichever is available: an imported/entered LPILE run, else the
  // app's own p-y solve. Both invert the SAME free-head cantilever relation.
  let deflSrc = null, Lf_defl = null;
  if (lpileMatchOk) { deflSrc = "LPILE run"; Lf_defl = Lf_lpile; }
  else if (opts.pyMatchedLf != null && isFinite(opts.pyMatchedLf) && opts.pyMatchedLf > 0) {
    deflSrc = "app p-y solve"; Lf_defl = opts.pyMatchedLf;
  }
  const m_deflmatch = Lf_defl != null ? withWeak(colChk(Lf_defl)) : null;   // PDA-D1: weak axis also checked
  // The inversion Delta = V L^3/(3EI) is the FREE-HEAD cantilever. Feeding it a
  // deflection from a FIXED-head run recovers L too short by (3/12)^(1/3)=0.63,
  // which OVERSTATES capacity. Warn; do not silently correct.
  // The fixed-head cantilever relation is now implemented, so a fixed head is no
  // longer a mismatch -- it is simply the other branch. Retained as always-false so
  // any stale reference resolves; the tab reports WHICH relation was used instead.
  const deflHeadMismatch = false;
  const deflHeadBasis = bklHeadFixed ? "fixed" : "free";

  // --- Method 3: nonlinear P-crit ramp ---
  // Pcr is injected by the UI after the ramp runs (opts.pcrKip); it is used
  // directly as Pe. Lf is then BACK-COMPUTED for reporting only.
  const pcrKip = (opts.pcrKip != null && isFinite(opts.pcrKip) && opts.pcrKip > 0) ? opts.pcrKip : null;
  let m_pcrit = null, Lf_pcrit_back = null;
  if (pcrKip != null) {
    // KLeq = pi*sqrt(EI/Pcr) -> the effective length the ramp implies (K=1)
    const KLeq_in = PI * Math.sqrt(EI_bkl / pcrKip);
    const KLeq_ft = KLeq_in / 12;
    Lf_pcrit_back = Math.max(KLeq_ft - Lu_free, 0);
    m_pcrit = colChk(Lf_pcrit_back, pcrKip);
    m_pcrit.KLeq_ft = KLeq_ft;
    // Slenderness for the ramp method is judged on ITS OWN effective length,
    // KL_eq with K = 1.0 -- the bracing and boundary conditions are embedded in
    // the ramp. colChk computed it from K*(Lu + Lf_back), which applies the
    // assumed K to a length the ramp did not produce; on a long-stickup pile
    // that reported KL/r ~196 while the ramp itself implied ~43 -- two
    // contradictory slenderness values for the same method in the same table.
    // Pe/Pn/phiPn are unchanged (Pe was already the ramp's Pcr); only the
    // KL/r figure and its 120-limit flag change. CALC-AFFECTING: flag only.
    m_pcrit.KL = KLeq_ft;                              // K = 1.0 embedded
    m_pcrit.slender = KLeq_ft * 12 / bklR;
    m_pcrit.slender_ok = m_pcrit.slender < 120;
    m_pcrit = withWeak(m_pcrit);   // PDA-D1: weak axis also checked
  }

  // ---- Which method governs? -------------------------------------------
  // The USER selects the governing method (bklTab). No auto-override: the
  // selected tab drives the status chip, the dashboard, and the report.
  // The other methods remain computed and displayed side by side, and if a
  // non-selected method is MORE conservative that is called out -- but it is
  // never silently substituted.
  const methods = { davisson: m_davisson, deflmatch: m_deflmatch, pcrit: m_pcrit };
  // The user's tab selection is ALWAYS honoured, even when that method has no data
  // yet -- the tab body is what explains WHY there is no data (a degenerate
  // deflection match) or hosts the button that PRODUCES the data (the P-crit ramp).
  // Silently snapping bklTab back to "davisson" made those tabs unreachable: you
  // could not open P-crit to press Compute, and you could not read the diagnosis on
  // the deflection-matched tab. Selection and RESULT are separate concerns.
  const bklTab = I.bklTab || "davisson";
  const sel = methods[bklTab];                       // may be null -> no result yet
  // The governing RESULT falls back to Davisson (always available) when the selected
  // method has produced nothing, so downstream checks never see an undefined column.
  const selHasData = !!sel;
  const selForResult = sel || m_davisson;
  // most-conservative available method, for the advisory note only
  let mostCons = null, mostConsKey = null;
  for (const k of ["davisson", "deflmatch", "pcrit"]) {
    if (!methods[k]) continue;
    if (mostCons == null || methods[k].phiPn < mostCons.phiPn) { mostCons = methods[k]; mostConsKey = k; }
  }

  // Manual override of the fixity depth (Davisson / deflection-matched tabs only;
  // the nonlinear ramp defines its own Pe and is not overridden).
  const lfOverrideActive = !!I.bklLfOverride && bklTab !== "pcrit";
  // selForResult (never null) drives the numbers; `sel` may be null while the user
  // is READING a tab whose method has not produced data yet.
  // PDA-D1: an override L_f applies to both axes of an H-pile -> r_min (r_y)
  const selFinal = lfOverrideActive ? colChk(I.LfBuckle, null, bklRw != null ? Math.min(bklR, bklRw) : null) : selForResult;
  // The status chip / dashboard must not claim a PASS from a fallback the engineer
  // did not select. When the selected method has no data, the result is indeterminate.
  const resultIsFallback = !selHasData && !lfOverrideActive;

  const Lf_buck = selFinal.Lf;
  const Le_buck = selFinal.Le;
  const slender_b = selFinal.slender;
  const Pe_b = selFinal.Pe;
  const ratio_b = selFinal.ratio;
  const Pn_buck = selFinal.Pn;
  const phiPn_buck = selFinal.phiPn;
  const buck_pass = !enableBuckling || selFinal.pass;
  R.buckling = {
    enable: enableBuckling,
    auto: bklAutoOn(I),   // PDA-H2: on because of the stickup / design scour (the saved toggle is off)
    Lu_free,
    LuFloored,
    stickPos,
    scourBkl,   // PDA-D12
    Lf_buck,
    Le_buck,
    Kb,
    slender_b,
    Pe_b,
    ratio_b,
    Pn_buck,
    phiPn_buck,
    buck_pass,
    slender_ok: slender_b < 120,
    // --- three-method results ---
    bklTab,
    methods,
    sel: selFinal,
    selHasData,
    resultIsFallback,
    lfOverrideActive,
    mostConsKey,
    mostConsIsOther: mostConsKey != null && mostConsKey !== bklTab,
    mostConsPhiPn: mostCons ? mostCons.phiPn : null,
    deflSrc,
    deflHeadMismatch,
    deflHeadBasis,
    deflDegenerate,
    Lf_pcrit_back,
    pcrKip,
    EI_bkl,
    // PDA-D1: EI_dav = E I_w (H-pile) used by Davisson; rg = r of the axis the governing result used (r_y for an
    // H-pile unless a bending-plane method about the strong axis governs); rgBend = the bending-axis r.
    EI_dav, Iw: bklIw, rW: bklRw, rgBend: bklR, hpWeakChk, weakGov: !!selFinal.weakGov,
    rampGov: bklTab === "pcrit" && !selFinal.weakGov && !lfOverrideActive && !!m_pcrit,
    Po: bklPo, Acas: bklA, rg: selFinal.r || bklR, phi_c: bklPhiC, STL, isHPile: bklIsHP,
    // Davisson fixity provenance
    Lf_davisson,
    davissonMult,
    davissonChar,
    T_char,
    R_char,
    bklSoilIsSand,
    bklBasis,
    bklStiff,
    bklSoilSrc, bklLyr,
    bklSu, bklKhLayer, bklStiffSingle, bklGrpF, bklGrpSB,   // PDA-M4 / M5
    bklLayerCount: bklLayers ? bklLayers.length : 0,
    lateralFixity: opts.solvedFixity,
    zFix2: (opts.zFix2 != null && isFinite(opts.zFix2)) ? opts.zFix2 : null,
    zFix2Src: opts.zFix2Src || null,
    // the deeper lateral moment-zero depth, for reference
    pyMatchedLf: (opts.pyMatchedLf != null && isFinite(opts.pyMatchedLf) && opts.pyMatchedLf > 0) ? opts.pyMatchedLf : null,
    // LPILE deflection-matched (final-design basis)
    Lf_lpile,
    L_equiv_lpile,
    lpileMatchOk,
    lfGoverning: { src: bklTab === "davisson" ? "Davisson" : bklTab === "deflmatch" ? ("Deflection-matched (" + (deflSrc || "?") + ")") : "Nonlinear P-crit", val: Lf_buck },
    useLpileMatch,
    lfOverride: I.bklLfOverride,
    bklLpileDefl: I.bklLpileDefl,
    bklLpileV: I.bklLpileV,
    bklLpileM: I.bklLpileM
  };
  // PDA-H1 (2026-11-07): Module 05 (micropile casing, 6.9.2.2.1) takes P_r over the unsupported length too.
  // 10.9.3.10.2: the laterally unsupported length shall be considered; 10.7.3.13.4: L = L_u + L_f. Whenever
  // L_u (stickup + design scour, or the entered added length) > 0, P_r = min(phi_c P_n at L_c, phi_c P_n of the
  // Module 10 column with the selected method), as the H-pile path does (R.hpileStruct). Module 10 need not be on.
  if (!bklIsHP && I.pileType !== "iab" && R.comb) {
    const Cb = R.comb;
    Cb.Pr_Lc = Cb.Pr_col;                           // phi_c P_n at K L_c (unchanged)
    Cb.Lu = Lu_free;
    Cb.prM10 = null; Cb.prGov = "Lc";
    if (Lu_free > 0 && selFinal && selFinal.Pn != null && isFinite(selFinal.Pn) && selFinal.Pn > 0) {
      Cb.prM10 = bklPhiC * selFinal.Pn;
      Cb.m10 = { Lf: selFinal.Lf, Le: selFinal.Le, KL: selFinal.KL, Kb, slender: selFinal.slender, Pe: selFinal.Pe, Pn: selFinal.Pn, phi_c: bklPhiC, src: lfOverrideActive ? "L_f override" : ({ davisson: "Davisson", deflmatch: "deflection-matched", pcrit: "nonlinear P-crit" }[bklTab] || "Davisson") + (resultIsFallback ? " (no result yet: Davisson used)" : "") };
      if (Cb.prM10 < Cb.Pr_col) {
        Cb.prGov = "m10";
        Cb.Pr_col = Cb.prM10;
        Cb.PuPr = Cb.PuPn = Cb.Pu / Cb.Pr_col;
        if (!Cb.isCompact) { Cb.interaction = Cb.PuPr + Cb.MuMr; Cb.eqUsed = "6.9.2.2.1-3"; }
        else if (Cb.PuPr >= 0.2) { Cb.interaction = Cb.PuPr + 8 / 9 * Cb.MuMr; Cb.eqUsed = "6.9.2.2.1-2"; }
        else { Cb.interaction = Cb.PuPr / 2 + Cb.MuMr; Cb.eqUsed = "6.9.2.2.1-1"; }
        Cb.interaction_ref = Cb.PuPr + Cb.MuMr;
        Cb.pass = !flexNotPermitted && Cb.interaction <= 1.0;
      }
    }
  }

  // ---- COMBINED-LOADING STABILITY (always-on, from the normal p-y run) ----
  // The closed-form buckling check (AASHTO 6.9.4, above) covers PURE-AXIAL column
  // buckling and typically passes on a braced pile. It does NOT prove stability
  // under the actual COMBINED lateral + axial demand: a beam-column can reach its
  // instability load below the design axial while the closed-form check still passes.
  // The always-on signal is whether the nonlinear p-y solve CONVERGES at the design
  // load. When two independent p-y solves cannot converge at the full axial thrust,
  // the tool cannot demonstrate the pile is stable under combined loading — a global
  // NG regardless of the closed-form pass. (The precise nonlinear P_cr comes from the
  // on-demand ramp in the Buckling module; this flag does not require that click.)
  const stabActive = !!opts.pyActive;
  const stabConverged = opts.pyConverged !== false;   // p-y solved at the design load
  const stabUnstable = stabActive && !stabConverged;
  const stabClosedFormMargin = (enableBuckling && Pn_buck > 0) ? (phiPn_buck / Math.max(STL, 1)) : null;
  R.stability = {
    active: stabActive,
    checked: stabActive,               // only meaningful when p-y is the lateral source
    converged: stabConverged,
    unstable: stabUnstable,
    pass: !stabUnstable,               // green when the p-y solve converges at design load
    reason: !stabActive ? "p-y model not active (no nonlinear solve to evaluate)"
      : !stabConverged ? "the nonlinear p-y solve did NOT converge at the design load — the pile cannot be shown stable under the combined lateral + axial demand"
      : "p-y solve converged at the design load",
    closedFormMargin: stabClosedFormMargin,
    closedFormPasses: enableBuckling ? buck_pass : null,
    STL,
    msg: opts.pyStabMsg || null
  };

  // ---- casing extends past the active lateral zone ----
  // The casing carries flexure; below the tip only grout+bar remains (little
  // flexural capacity). The typical detailing rule is that the casing tip reaches
  // past the depth at which the lateral moment has effectively decayed. We take
  // that as the depth where |M| <= 5% of Mmax (the "active moment zone"). The
  // moment actually present at the tip is reported as supporting information.
  const casingTipBelowGrade = Math.max((I.Lcased || 0) - (I.solverFree || 0), 0);
  const zDecay = isFinite(opts.zMomentDecay) ? opts.zMomentDecay : null;
  const zFix = isFinite(opts.solvedFixity) ? opts.solvedFixity : null;
  const Mtip = isFinite(opts.Mtip) ? opts.Mtip : null;
  const Mmax_lat = isFinite(opts.Mmax_kft) ? opts.Mmax_kft : null;
  const MtipFrac = Mtip !== null && Mmax_lat ? Mtip / Mmax_lat : null;
  const casingExtendOK = zDecay === null ? true : casingTipBelowGrade >= zDecay;
  R.casingExt = {
    checked: zDecay !== null,
    tipBelowGrade: casingTipBelowGrade,
    zDecay,
    zFix,
    Mtip,
    MtipFrac,
    pass: casingExtendOK
  };

  // ---- HEAD FIXITY vs CAP EMBEDMENT ----
  // A fixed-head (moment) connection is developed by the pile bearing against the
  // cap concrete over its embedded length, forming a resisting couple. The embedment
  // needed scales with the pile's dimension in the bending plane (bearing area ~ D x
  // embed, lever arm ~ embed), so the requirement is expressed as a multiple of that
  // dimension (default 2xD, editable), with a small absolute floor.
  //
  // PILE-TYPE AWARE. This previously used I.OD (the micropile CASING OD) for every
  // pile type, so an H-pile was screened against a casing diameter it does not have
  // -- e.g. a 12.3 in HP section demanding 48 in of embedment because the micropile
  // casing input happened to read 24 in. The governing dimension is:
  //   micropile : nominal casing OD
  //   H-pile    : the section dimension in the BENDING plane -- d for strong-axis
  //               bending, bf for weak-axis (that is the face bearing on the concrete)
  // The central bar does NOT govern the micropile case -- a single bar on the neutral
  // axis has no lever arm to form the couple (it develops axial/uplift, not head
  // moment). This is a screening check for a plain plunged/embedded pile; a welded
  // head plate, shear ring, or dowel cage is a different (stronger) connection that
  // this rule does not credit.
  // The H-pile keeps its OWN inputs for this (hpCapEmbed / hpCapEmbedK) because its
  // cap-embed field is on the H-pile geometry panel. Reading the micropile's
  // I.capEmbed for every pile type meant the H-pile's entered value (hpCapEmbed) was
  // ignored and the check ran against the micropile default -- producing a red
  // "embedment cannot develop it" banner in Module 02 that contradicted the H-pile's
  // own HK module, which was reading the right key and reporting OK.
  const isHPfix = I.pileType === "hpile";
  const capEmbed_in = (isHPfix ? I.hpCapEmbed : I.capEmbed) || 0;   // embedment into cap (in)
  const kFixRaw = isHPfix ? I.hpCapEmbedK : I.capEmbedK;
  const kFix = (kFixRaw && kFixRaw > 0) ? kFixRaw : 2.0;
  // PDA-D13 (2026-10-20): H-pile floor 12 in (AASHTO LRFD 10th Ed. 10.7.1.2: pile tops project >= 12 in into the cap;
  // 6 in only with embedded bars or strands, not modelled). Micropile: 6 in (unchanged; 10.7.1.2 is for driven piles).
  const embedFloor_in = isHPfix ? 12.0 : 6.0;                // absolute minimum floor
  const embedD_in = pileWidth(I);
  const embedDLbl = isHPfix
    ? (I.hpAxis !== "weak" ? "section depth d" : "flange width b_f")
    : "nominal casing OD";
  const embedReq_in = Math.max(kFix * embedD_in, embedFloor_in);
  const isFixedHead = I.solverHead === "fixed";
  const embedDevelopsFixed = capEmbed_in >= embedReq_in;
  R.headFix = {
    isFixedHead,
    capEmbed_in,
    kFix,
    embedReq_in,
    embedFloor_in,
    ODnom: embedD_in,
    ODlbl: embedDLbl,
    isHP: I.pileType === "hpile",
    develops: embedDevelopsFixed,
    // Only a problem when the analysis is set fixed but embedment can't develop it.
    warn: isFixedHead && !embedDevelopsFixed
  };

  // ---- GROUP EFFECTS (three separate mechanisms) ----
  // 1) Axial group efficiency (eta) reducing geotechnical bond capacity.
  // 2) Lateral p-multipliers by row (for entry into LPILE; reference lookup).
  // 3) Block-failure / equivalent-pier capacity check.
  const grpOn = I.groupEnable;
  const nRows = Math.max(1, Math.round(I.groupNrows||1));   // rows in load direction
  const nCols = Math.max(1, Math.round(I.groupNcols||1));
  // PDLP (2026-12-31): listed piles (typed or from an abutment): their number, extents and smallest spacing are used by the axial group checks.
  // Before: rows x columns and the spacing field, whatever the list held.
  const lst = groupListed(I);
  const nPiles = lst ? lst.n : nRows*nCols;
  // F30 (O41): B = the p-y width (micropile: casing OD since F62, d_h before; H-pile: b_f
  // strong axis / d weak axis); s = the c/c spacing the group workspace uses (see groupB).
  // F39 (O50): opts.grpI = the project inputs when this call checks an H-pile about another
  // section axis (web direction set): the group geometry and axial group checks stay those of
  // the selected axis. Omitted -> I (unchanged).
  const Ig = opts.grpI || I;
  const dh_in = groupB(Ig);                                  // group pile width B (in)
  // spacing: absolute (in) overrides diameters
  const s_in = groupCcSpacing(Ig);
  const s_dia = s_in/Math.max(dh_in,1e-6);                  // spacing in diameters (s/B)
  const sA_in = lst && lst.sMin != null ? lst.sMin : s_in;  // PDLP: c/c spacing of the axial checks (s_in: the rows of the lateral p-multipliers)

  // --- 1) Axial efficiency (eta) ---
  // FHWA NHI-05-039: micropiles may be treated as individual elements (eta=1.0) when
  // c/c spacing >= ~3x bond diameter (also a ~40 in / bond-dia guidance). Below that,
  // apply a reduction. Converse-Labarre efficiency formula used as the reduction basis.
  const spacingThreshDia = 3.0;
  // F31: compared with a 1e-9 tolerance (as the p-multiplier table's 3B / 5B tests), so a spacing
  // entered as exactly 3 x B is not put below 3B by round-off (e.g. 3 x 14.70 / 14.70 = 2.9999999999999996).
  // F62 (O58): micropile eta / theta use d_h (the grout-bond diameter: the axial group effect is
  // in the bond zone); H-pile: B, as before. s_dia (s/B, B = casing OD) drives the lateral f_m only.
  const dEta_in = (Ig.pileType === "hpile") ? dh_in : bondHoleDia(Ig);
  const sEta_dia = sA_in/Math.max(dEta_in,1e-6);
  const spacingOKforEta = sEta_dia >= spacingThreshDia - 1e-9;
  // Converse-Labarre: eta = 1 - (theta/90)*[ (n-1)m + (m-1)n ] / (m*n),  theta=atan(d/s)
  const thetaDeg = Math.atan(dEta_in/Math.max(sA_in,1e-6))*180/PI;
  const clEff = 1 - (thetaDeg/90)*(((nCols-1)*nRows + (nRows-1)*nCols)/(nRows*nCols));
  const eta_auto = spacingOKforEta ? 1.0 : Math.max(Math.min(clEff,1.0),0.5);
  const eta = I.groupEtaOverride ? Math.max(Math.min(I.groupEta,1.0),0.1) : eta_auto;
  const Pn_geo_group = R.geo.Pn_geo * eta;                  // per-pile bond reduced by eta
  const phiPn_geo_group = phi_geo * Pn_geo_group;
  const geoGroup_pass = !grpOn || phiPn_geo_group >= STL;

  // --- 2) Lateral p-multipliers by row ---
  // F29 (2026-10-11): the row values come from groupPmRows() (source I.groupPmSource:
  // AASHTO LRFD 10th Ed. Table 10.7.2.4-1, the default, or the legacy Rollins / FHWA
  // curve). The App's per-row p-y analysis reads the same function (groupPmTable).
  const pmSrc = groupPmSourceOf(I);
  const pMultipliers = groupPmRows(nRows, s_dia, pmSrc);
  const pmAvg = pMultipliers.reduce((a,b)=>a+b.fm,0)/nRows;

  // --- 3) Block failure / equivalent pier ---
  // Group footprint (c/c based, +1 dia edge). Perimeter shear of the equivalent block
  // vs sum of individual bond capacities; lesser governs the group.
  // F62 (O58): the micropile grout-bond block is formed by the bond zone -> its footprint keeps
  // d_h (bondHoleDia), as before; H-pile footprint B as before (F30)
  const Bblk_in = dEta_in;
  const Bx = (lst ? lst.Lx : (nCols-1)*s_in) + Bblk_in;       // block width (in)
  const By = (lst ? lst.Ly : (nRows-1)*s_in) + Bblk_in;       // block length (in)
  const blockPerim_in = 2*(Bx+By);         // in  (matches single-pile dh*PI which is in inches)
  const blockPerim_ft = blockPerim_in/12;  // ft (for display)
  const Lb_block = R.geo.Lb_prov;          // bond length as block depth (ft)
  // block side resistance: same beta on the block perimeter (units mirror single pile:
  // perimeter[in] * beta_ksi*12[kip/ft/in-of-perimeter] * Lb[ft])
  const Pn_block_side = blockPerim_in * beta_ksi*12 * Lb_block; // kip
  const sumIndiv = R.geo.Pn_geo * nPiles;  // kip (sum of individual bond)
  const Pn_block = Pn_block_side;          // (base bearing conservatively neglected)
  const blockGoverns = Pn_block < sumIndiv;
  const groupBondCap = Math.min(Pn_block, sumIndiv*eta); // group capacity, kip nominal
  const phiGroupBond = phi_geo*groupBondCap;
  const groupDemand = STL*nPiles;          // total factored group axial demand
  const block_pass = !grpOn || phiGroupBond >= groupDemand;

  R.group = {
    enable: grpOn, nRows, nCols, nPiles, dh_in, s_in, s_dia, Blbl: groupBLabel(Ig),
    listed: lst, sA_in, sA_dia: sA_in/Math.max(dh_in,1e-6), // PDLP
    dEta_in, sEta_dia, etaBlbl: groupEtaBLabel(Ig), // F62 (O58): the eta / theta width (micropile d_h)
    // axial efficiency
    eta, eta_auto, etaOverride: I.groupEtaOverride, spacingOKforEta, spacingThreshDia, thetaDeg, clEff,
    Pn_geo_single: R.geo.Pn_geo, Pn_geo_group, phiPn_geo_group, geoGroup_pass,
    // lateral p-multipliers
    pMultipliers, pmAvg, pmSource: pmSrc, pmSourceLabel: GROUP_PM_SRC_LABEL[pmSrc],
    pmBelowTable: s_dia < 3 - 1e-9, pmAboveTable: s_dia > 5 + 1e-9,
    pmAuto: groupPmAutoOn(I), pmMod: groupPmModOf(I),
    // block
    Bx_ft: Bx/12, By_ft: By/12, blockPerim_ft, Lb_block, Pn_block, sumIndiv, blockGoverns,
    groupBondCap, phiGroupBond, groupDemand, block_pass, dem1: STL,
  };
  // ---- PDA-D7 (2026-10-20): micropile groups per AASHTO LRFD 10th Ed. 10.9.3.6 -> 10.7.3.9 ----
  // Before: FHWA NHI-05-039 rule (eta = 1.0 for s >= 3 d_h, else Converse-Labarre, in any soil) and a grout-bond block
  // (block perimeter x bond x L_b) at phi_geo. Now: eta by 10.7.3.9 (cohesionless 1.0; cohesive reduced only with the cap
  // not in firm contact over soft surface soil, 0.65 at 2.5B -> 1.0 at 6B; B = d_h), and in cohesive soil the block
  // R_g = (2X + 2Y) Z S_u,avg + X Y N_c S_u,base (10.7.3.9) at phi_bl = 0.60 (Table 10.5.5.2.5-1); no block check in
  // cohesionless soil. Z = grade (or a buried head, or the design scour) to the micropile toe. S_u: the static S_u where
  // entered, else the p-y s_u. The H-pile path below replaces R.group fields for H-piles.
  if (I.pileType !== "hpile" && I.pileType !== "iab") {
    const g = R.group;
    const zToeMP = Math.max(R.geo.bondBottom - (I.solverFree || 0), 0);
    const zTopMP = Math.min(Math.max(-(I.solverFree || 0), 0, I.scourDepth || 0), zToeMP);
    const lyMP = (Array.isArray(I.soilLayers) ? I.soilLayers : []).map(l => Object.assign({}, l, { Su: l.Su != null ? l.Su : (l.su > 0 ? l.su / 1000 : 0) }));
    const ga = hpGroupAashto({ layers: lyMP, zTop: zTopMP, zToe: zToeMP, s_dia: sEta_dia, capContact: I.hpCapContact !== false });
    g.aashtoMP = true; g.aashto = ga; g.etaBasis = "aashto";
    g.eta_auto = ga.eta;
    g.eta = I.groupEtaOverride ? Math.max(Math.min(I.groupEta, 1.0), 0.1) : ga.eta;
    g.Pn_geo_single = R.geo.Pn_geo; g.phiRn_single = phi_geo * R.geo.Pn_geo;
    g.Pn_geo_group = R.geo.Pn_geo * g.eta; g.phiPn_geo_group = g.phiRn_single * g.eta;
    g.geoGroup_pass = !grpOn || g.phiPn_geo_group >= STL;
    g.sumIndiv = R.geo.Pn_geo * nPiles; g.sumPhiIndiv = g.phiRn_single * nPiles;
    if (ga.cohesive) {
      const Xft = Math.min(Bx, By) / 12, Yft = Math.max(Bx, By) / 12, Z = ga.Z;
      const Nc = (Xft > 0 && Yft > 0) ? hpBlockNc(Z, Xft, Yft) : 0;
      const Rside = 2 * (Xft + Yft) * Z * ga.SuAvg, Rbase = Xft * Yft * Nc * ga.SuBase;
      g.blockComputed = true;
      g.blk = { X: Xft, Y: Yft, Z, Nc, ZX: Xft > 0 ? Z / Xft : null, Rside, Rbase, phi: 0.60 * mgF, mg: mgF < 1 };   // phi_bl, Table 10.5.5.2.5-1; PDMG
      g.Pn_block = Rside + Rbase; g.phiBlock = 0.60 * mgF * g.Pn_block;
      g.phiEtaSum = g.eta * g.sumPhiIndiv;
      g.blockGoverns = g.phiBlock < g.phiEtaSum;
      g.phiGroupBond = Math.min(g.phiEtaSum, g.phiBlock); g.groupBondCap = null;
      g.block_pass = !grpOn || g.phiGroupBond >= g.groupDemand;
    } else {
      g.blockComputed = false; g.Pn_block = null; g.blockGoverns = null; g.groupBondCap = null; g.phiGroupBond = null; g.block_pass = null;
    }
    // PDA-M6a (2026-11-07): group uplift, 10.9.3.8 -> 10.7.3.11 (Eqs. 10.7.3.11-1, -2). R_ug = the lesser of the sum of the
    // individual uplift resistances (at phi_up, Table 10.5.5.2.5-1) and the block (phi_ug = 0.50, Table 10.5.5.2.5-1).
    // Block: cohesive soil (2XZ + 2YZ) S_u,avg + W_g; cohesionless soil W_g of the 1H:4V block from the toe (Fig. 10.7.3.11-1).
    // Decisions (pending engineer review): W_g = soil only (piles and cap neglected), buoyant unit weight throughout
    // (gamma - 62.4 pcf; the groundwater level is not an input); gamma = the thickness-weighted layer gamma over Z (120 pcf if missing).
    if (grpOn && R.tension && R.tension.enable && nPiles > 1) {
      const Z = Math.max(zToeMP - zTopMP, 0), Xu = Math.min(Bx, By) / 12, Yu = Math.max(Bx, By) / 12;
      const srt = lyMP.slice().sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0));
      let gH = 0, hH = 0;
      for (let i = 0; i < srt.length; i++) { const t0 = Math.max(srt[i].topDepth || 0, zTopMP), t1 = Math.min(i + 1 < srt.length ? srt[i + 1].topDepth : zToeMP, zToeMP); const h = t1 - t0; if (h > 0) { gH += (srt[i].gamma > 0 ? srt[i].gamma : 120) * h; hH += h; } }
      const gam = hH > 0 ? gH / hH : 120, gamB = Math.max(gam - 62.4, 0) / 1000;   // kcf, buoyant
      const coh = !!ga.cohesive;
      const Xt = Xu + Z / 2, Yt = Yu + Z / 2;   // 1H:4V on each side over Z
      const Vblk = coh ? Xu * Yu * Z : Z / 3 * (Xu * Yu + Xt * Yt + Math.sqrt(Xu * Yu * Xt * Yt));
      const Wg = gamB * Vblk;
      const Rside = coh ? (2 * Xu * Z + 2 * Yu * Z) * ga.SuAvg : 0;
      const Rug_blk = Rside + Wg;
      const phiSum = nPiles * R.tension.phiPn_up, phiBlk = 0.50 * mgF * Rug_blk;   // PDMG: mgF
      const demand = nPiles * R.tension.Tu;
      g.upl = { Z, X: Xu, Y: Yu, Xt, Yt, coh, gam, gamB, Vblk, Wg, Rside, SuAvg: coh ? ga.SuAvg : null, Rug_blk, phiUg: 0.50 * mgF, mg: mgF < 1, phiBlk, phiSum, phiUp: R.tension.phi_up,
        phiR: Math.min(phiSum, phiBlk), blockGoverns: phiBlk < phiSum, demand, pass: Math.min(phiSum, phiBlk) >= demand };
    }
  }
  // PDA-M6b (2026-11-07): items AASHTO requires that this tool does not compute, listed for review when the inputs point to them
  // (micropile). Not in the status.
  if (I.pileType !== "hpile" && I.pileType !== "iab") {
    const rv = [], lys = Array.isArray(I.soilLayers) ? I.soilLayers : [];
    const soft = lys.filter(l => (l.type === "clay" || l.type === "stiffclay") && (((l.su || 0) > 0 && l.su < 500) || ((l.Su || 0) > 0 && l.Su < 0.5)));
    if (R.tension && R.tension.enable) rv.push({ id: "cap", title: "Bar connection into the cap for uplift", ref: "AASHTO 10.9.3.7, 10.9.3.10.7 \u2192 Sec. 5", why: "uplift demand T_u = " + fmt(R.tension.Tu, 1) + " kip: detail the bar anchorage in the cap (bearing plate and nut, or a developed bar) and check it" });
    if (soft.length) rv.push({ id: "drag", title: "Drag load from soft compressible soil", ref: "AASHTO 10.9.3.4, 3.11.8", why: "soft cohesive layer (S_u < 0.50 ksf) at " + soft.map(l => fmt(l.topDepth || 0, 0) + " ft").join(", ") });
    if (soft.length) rv.push({ id: "settle", title: "Service settlement", ref: "AASHTO 10.9.2, 10.7.2", why: "soft cohesive layer (S_u < 0.50 ksf) present; settlement is not computed by this tool" });
    if (Array.isArray(I.loadCases) && I.loadCases.some(c => c && c.type === "extreme")) rv.push({ id: "liq", title: "Liquefaction (extreme event)", ref: "AASHTO 10.9.4 \u2192 10.7.4", why: "an extreme-event load case is defined: if the site soils can liquefy, remove side resistance in and above the liquefiable zone, reduce the p-y curves and add the liquefaction drag load" });
    R.reviewItems = rv;
  } else R.reviewItems = [];

  // ---- RIGID-CAP LOAD DISTRIBUTION (generalized elastic bolt-group statics) ----
  // Cap distribution preview reflects the ACTIVE group case (two-table model). The
  // active case is chosen in the main Load Cases section; here we resolve that case's
  // magnitudes at the shared load locations. Falls back to legacy capLoads if the
  // two-table model isn't in use.
  { const ms = mpMinSpacing(I, R.group); if (ms) { R.group.minSp = ms; if (!ms.ok) inputNotes.push(mpMinSpTxt(ms)); } }   // PDMS
  // PDSG2 (2026-12-31): driven piles, fewer than five in the group and the 20 % reduction not ticked
  if (grpOn && I.pileType === "hpile" && nPiles < 5 && !I.hpSmallGroup && !xPhi) inputNotes.push("The group has " + nPiles + " pile" + (nPiles === 1 ? "" : "s") + ". For fewer than five driven piles AASHTO LRFD 10th Ed. C10.5.5.2.3 recommends geotechnical resistance factors 20 percent lower. Tick \"Small pile-group \u03c6 reduction (\u00d70.80)\" in the soil profile, unless the owner's criteria say otherwise.");
  // PDEM (2026-12-31): the micropile head embedment is entered twice (figures and head fixity in inches; bearing and punching in feet); no note while both are untouched defaults
  if (I.pileType !== "hpile" && I.pileType !== "iab" && isFinite(I.capEmbed) && I.capEmbed != null && Math.abs(I.capEmbed - he) > 0.05 && !(I.capEmbed === DEFAULT_INPUTS.capEmbed && I.he1 === DEFAULT_INPUTS.he1)) inputNotes.push("Two different cap embedments are entered: " + fmt(I.capEmbed, 1) + " in under Pile geometry (head fixity and figures) and " + fmt(he, 1) + " in under Cap geometry, \"Head embed\" (bearing and punching). Enter the same value in both.");
  R.capDist = (() => {
    if (Array.isArray(I.groupCases) && I.groupCases.length) {
      const pts = deriveLoadPoints(I);
      const gcs = deriveGroupCases(I);
      // F21 (O29): I.activeCase indexes the COMBINED case list (manual rows first, then
      // the Group rows), not the group cases. The App passes the active Group row's group
      // case id (opts.capCaseId). When the active row is not a Group row, show the first
      // non-zero group case (as the Loads & group plan does), and say so.
      const ai = opts.capCaseId != null ? gcs.findIndex(gc => gc.id === opts.capCaseId) : -1;
      const nz = gcs.findIndex(gc => !caseIsZero(gc));
      const active = ai >= 0 ? gcs[ai] : (gcs[nz >= 0 ? nz : 0]);
      const cd = (opts.capDlMin && ai >= 0) ? computeCapDistAt(I, R.group, caseLoadList(pts, active, stemTopZ(I)), 0.90, "min")   // PUP: the active row is the case's uplift row
        : computeCapDist(I, R.group, caseLoadList(pts, active, stemTopZ(I)));
      return cd ? { ...cd, caseName: (active && active.name) || "case", caseIsActive: ai >= 0 } : cd;
    }
    return opts.capDlMin ? computeCapDistAt(I, R.group, undefined, 0.90, "min") : computeCapDist(I, R.group);   // PUP
  })();
  // PDGB: a design pile picked by hand that is not the most loaded one of its sense
  if (grpOn && R.capDist && R.capDist.enable && R.capDist.picked && R.capDist.sel) {
    const c = R.capDist, q = capOther(c, c.sel.axial < -1e-6 ? -1 : 1);
    if (q && q.selId !== c.selId && Math.abs(q.axial) > Math.abs(c.sel.axial) * 1.001) inputNotes.push("Pile P" + c.selId + " (" + fmt(c.sel.axial, 1) + " kip) is picked as the design pile, but P" + q.selId + " carries more (" + fmt(q.axial, 1) + " kip) and is not checked. Set the design pile to \"auto (governing)\" in the group workspace to check it.");
  }

  // ---- GEOMETRY & CODE-LIMIT CHECKS (Module G) ----
  // Uncased-section flexural adequacy: below the casing tip the section is bar
  // + grout only. Grout cracks at low moment, so nominal flexural capacity is
  // taken from the bar (conservative: ignores grout tension stiffening).
  // Mn_uncased = fy_bar * S_bar ; S_bar = pi*db^3/32 (elastic) -> use plastic
  // Z_bar = db^3/6 for a round bar for nominal yield moment.
  const db_un = barDia;
  const Z_bar = Math.pow(db_un, 3) / 6;             // in^3, round bar plastic modulus
  const Mn_uncased = (I.fyb || 75) * Z_bar / 12;    // kip-ft
  // phi = 0.90, kept (F43, O3): AASHTO 6.5.4.2's phi_f = 1.00 is the steel-MEMBER flexure
  // factor; for this bar-in-grout (reinforced-concrete-like) section 0.90 is the conservative
  // choice (verify). Before F43 this comment cited 6.5.4.2 for the 0.90.
  const phiMn_uncased = 0.90 * Mn_uncased;
  // F43 (O3): demand = the maximum |M| over the whole uncased length below the casing tip
  // (opts.Mbelow, with its depth opts.zMbelow and source opts.MbelowSrc): from the p-y
  // profile when the lateral analysis runs; with typed-in moments (Input Mmax) the imported
  // LPILE profile below the tip, else the typed Mmax. Before F43: the moment AT the tip only
  // (opts.Mtip, or this module's linear Mtip), which misses larger moments below the tip.
  const M_belowTip = (opts.Mbelow != null && isFinite(opts.Mbelow)) ? opts.Mbelow
    : (opts.Mtip != null && isFinite(opts.Mtip)) ? opts.Mtip : Mtip;
  const z_MbelowTip = (opts.Mbelow != null && isFinite(opts.Mbelow) && isFinite(opts.zMbelow)) ? opts.zMbelow : null;
  const MbelowSrc = (opts.Mbelow != null && isFinite(opts.Mbelow)) ? (opts.MbelowSrc || "") : "tip";
  const uncasedFlex_pass = phiMn_uncased >= M_belowTip;
  // PDA-M1 (2026-11-07): combined axial + flexure of the uncased length (10.9.3.10.1 -> Sec. 5: 5.6.6.2 / 5.6.4 via the
  // P-M interaction of 5.6.2). Interim, conservative: linear interaction with the bar-only phi M_n above,
  //   tension:     (T_u - P_t)/(phi_t f_yb A_b) + M_u,unc/phi M_n <= 1   (bar alone carries the tension, 5.6.6.1)
  //   compression: P_u,unc/phi_CU R_n          + M_u,unc/phi M_n <= 1   (grout compression block neglected in M_n)
  // Decision (pending engineer review): a strain-compatibility P-M of the grout + bar section (5.6.2) would be less conservative.
  const uncMr = phiMn_uncased > 0 ? Math.abs(M_belowTip) / phiMn_uncased : (Math.abs(M_belowTip) > 0 ? Infinity : 0);
  const uncPMon = I.pileType !== "hpile" && I.pileType !== "iab";   // micropile only
  const uncPM_c = (uncPMon && R.axial && STL > 0 && R.axial.phiRn_ucased > 0) ? (R.axial.Pu_unc != null ? R.axial.Pu_unc : STL) / R.axial.phiRn_ucased + uncMr : null;
  const uncPM_t = (uncPMon && R.tension && R.tension.enable && R.tension.phiPn_tension > 0) ? (R.tension.Tu_unc || 0) / R.tension.phiPn_tension + uncMr : null;
  const uncPM_pass = (uncPM_c == null || uncPM_c <= 1.0) && (uncPM_t == null || uncPM_t <= 1.0);

  // AASHTO / FHWA geometric limits
  const Db_min_in = 3.0;                             // practical min bond dia
  const Db_max_in = 12.0;                            // typical micropile upper dia (FHWA)
  const dia_ok = dh >= Db_min_in && dh <= Db_max_in;
  const Lb_min_ft = 10.0;                            // FHWA practical minimum bond length
  const Lb_max_ft = 30.0;                            // typical upper (longer gains little)
  const Lb_min_ok = R.geo.Lb_eff >= Lb_min_ft;      // effective bond >= practical minimum
  const Lb_geoReq_ok = R.geo.Lb_eff >= Lb_req;      // effective bond (below tip) >= geotech-required
  const Lb_notExcessive = R.geo.Lb_eff <= Lb_max_ft; // advisory only
  // Slenderness / casing embedment past active zone (reuse casingExt)
  const casingPastActive = R.casingExt.checked ? R.casingExt.pass : null;
  // Plunge development (reuse)
  const plungeDev_ok = plunge_ok;
  // Bar clear cover in bond zone (grout annulus): (dh - db)/2 >= 0.5 in typ
  const grout_cover_in = (dh - db_un) / 2;
  const cover_ok = grout_cover_in >= 0.5;
  // PDA-M3 (2026-11-07): AASHTO 10.9.3.10.5 grout-to-steel bond, over the plunge length L_p (micropile only).
  // Decisions (pending engineer review): (a) casing-to-grout bond: the casing's share of the load at the top of the plunge,
  //   by axial stiffness of the cased section (E_g = 2500 f'c^0.33, as the CFST module), against phi tau pi ID L_p with
  //   tau = 0.15 ksi (lower end of C10.9.3.10.5 for smooth pipe), the inner casing surface only and phi = phi_CC;
  // (b) bar development in the plunge (Sec. 5): the bar develops, within L_p, the force the uncased length gives it
  //   (grout neglected: compression P_u,unc, tension T_u - P_t, at most f_yb A_b): compression 5.10.8.2.2a,
  //   l_db = max(0.63 d_b f_y / sqrt(f'c), 0.3 d_b f_y) x lambda_er, >= 8 in; tension 5.10.8.2.1a,
  //   l_db = 0.17 d_b [(lambda_er f_y)/(1.97 f'c^0.25)]^2, >= 12 in; lambda_er = force / (f_yb A_b); lambda_rc, lambda_rl,
  //   lambda_cf, lambda = 1.0 (no reduction taken).
  const pdOn = I.pileType !== "hpile" && I.pileType !== "iab" && L_plunge > 0;
  let cgBond = null, barDev = null;
  if (pdOn) {
    const Eg = 2500 * Math.pow(Math.max(fcGrout, 0.5), 0.33);   // ksi
    const EAc = Es * Acas, EAb = Es * Ab, EAg = Eg * Math.max(Ag_cas, 0);
    const share = EAc / (EAc + EAb + EAg);
    const ejT = casingJointTenEffOf(I);
    const AcT = Acas * ejT;
    const shareT = AcT > 0 ? AcT / (AcT + Ab) : 0;
    const Pcas = Math.max(STL * share, (R.tension && R.tension.enable ? R.tension.Tu : 0) * shareT);
    const tau = 0.15, phiCB = phiCC;
    const Rn = tau * PI * ID * L_plunge * 12;      // kip
    cgBond = { Eg, share, shareT, Pcas, tau, phiCB, Rn, phiRn: phiCB * Rn, ok: phiCB * Rn >= Pcas };
    const fyD = fyb, AbF = fyD * Ab, sq = Math.sqrt(Math.max(fcGrout, 0.5));
    const Fc = STL > 0 ? Math.min(R.axial.Pu_unc != null ? R.axial.Pu_unc : STL, AbF) : 0;
    const Ft = (R.tension && R.tension.enable) ? Math.min(R.tension.Tu_unc || 0, AbF) : 0;
    const lerC = AbF > 0 ? Fc / AbF : 0, lerT = AbF > 0 ? Ft / AbF : 0;
    const ldbC = Math.max(0.63 * barDia * fyD / sq, 0.3 * barDia * fyD);
    const ldC = Fc > 0 ? Math.max(ldbC * lerC, 8) : null;          // in
    const ldbT = 0.17 * barDia * Math.pow(lerT * fyD / (1.97 * Math.pow(Math.max(fcGrout, 0.5), 0.25)), 2);
    const ldT = Ft > 0 ? Math.max(ldbT, 12) : null;                 // in
    const ldReq = Math.max(ldC || 0, ldT || 0);
    barDev = { fy: fyD, Fc, Ft, lerC, lerT, ldbC, ldC, ldbT, ldT, ldReq, Lp_in: L_plunge * 12, fyHigh: fyD > 100, ok: ldReq <= L_plunge * 12 };
  }

  R.geoChecks = {
    // uncased flexure (answers the "is uncased pure-axial?" question)
    Mn_uncased, phiMn_uncased, M_belowTip, z_MbelowTip, MbelowSrc, uncasedFlex_pass, db_un, Z_bar,
    Mn_uncased_fiber: (opts.Mn_uncased_fiber != null ? opts.Mn_uncased_fiber : null),
    uncMr, uncPM_c, uncPM_t, uncPM_pass,   // PDA-M1
    casedMn: R.flex.phiMn,
    // diameter
    dh, Db_min_in, Db_max_in, dia_ok,
    // bond length
    L_bond, Lb_eff: R.geo.Lb_eff, Lb_total: R.geo.Lb_total, Lb_req, Lb_min_ft, Lb_max_ft, Lb_min_ok, Lb_geoReq_ok, Lb_notExcessive,
    // casing depth vs active moment zone
    casingPastActive, tipBelowGrade: R.casingExt.tipBelowGrade, zDecay: R.casingExt.zDecay,
    // plunge + cover
    plungeDev_ok, plungeMin_dev, L_plunge, grout_cover_in, cover_ok,
    cgBond, barDev, casID: ID,   // PDA-M3 (10.9.3.10.5)
    // geometry consistency (from R.geo)
    geomValid: R.geo.geomValid,
    // overall (advisory items excluded from hard pass)
    // dia_ok is ADVISORY (not in pass): FHWA NHI-05-039's 3-12 in is the TYPICAL
    // micropile diameter range, not a code limit. Reported as a flag only.
    pass: uncasedFlex_pass && uncPM_pass && (!cgBond || cgBond.ok) && (!barDev || barDev.ok) && Lb_min_ok && Lb_geoReq_ok && plungeDev_ok && cover_ok && R.geo.geomValid && (casingPastActive !== false)
  };

  // ---- H-PILE geotechnical axial capacity (only meaningful when pileType==="hpile") ----
  const isHPile = I.pileType === "hpile";
  if (isHPile) {
    // Datum (F19/O31): "Embedded length, below grade" (I.solverLembed) puts the toe at
    // solverLembed below GRADE, as Module G, the soil-profile drawing and the p-y model
    // (F18) do. Stickup I.solverFree is signed (+ above grade, - head below grade), so the
    // soil contact starts at grade, or at the head when the head is buried. Before O31 the
    // stickup was passed as the depth grade->head, so skin ran from stickup to
    // stickup + solverLembed below grade (3-33 ft at the defaults).
    const toe_ft = Math.max((I.solverLembed || 30), 1);                       // grade -> toe (ft)
    const embedTop_ft = Math.min(Math.max(-(I.solverFree || 0), 0), toe_ft);  // depth grade->head when buried, else 0
    const embedLen_ft = toe_ft - embedTop_ft;                                 // soil contact length, head/grade -> toe (ft)
    const wt = I.hpSelfWt ? hpSelfWt(I, STL, xPhi, toe_ft) : null, Pgeo = wt ? wt.P : STL;   // PDHW: demand on the soil
    const { geo, drv, drive, np } = hpGeoAxial(I, { d: I.hpD, bf: I.hpBf, toe_ft, embedTop_ft, scour: I.scourDepth, STL: Pgeo, xPhi, Fy: I.hpFy });   // PDA-IAB: unchanged, see hpGeoAxial; PDHW: Pgeo
    // PDNP: group effect of the drag load (C3.11.8): the group's perimeter shear per pile, when greater than the single pile's
    if (np && grpOn && R.group && nPiles > 1) { const per = 2 * (R.group.Bx_ft + R.group.By_ft); np.grp = { n: nPiles, per, DR: per * np.tau / nPiles }; np.DRp = Math.max(np.DR, np.grp.DR); }
    const comp_pass = geo.phiRn_comp >= Pgeo;
    const up_pass = !enableTension || (geo.phiRn_up >= Tu);
    // F48 (O16): a cohesionless layer (sand / silt) on the embedded length or at the toe with no
    // SPT N60 gets q_s = q_p = 0 (e.g. the default soil layer carried over from micropile mode).
    // Say so: an input error when the static check fails (it is NG already), else a note.
    // No value changes.
    {
      const sl = (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => a.topDepth - b.topDepth);
      const miss = [];
      sl.forEach((ly, i) => {
        const bot = (i + 1 < sl.length) ? sl[i + 1].topDepth : toe_ft;
        const used = (Math.min(bot, toe_ft) - Math.max(ly.topDepth, embedTop_ft) > 0) || ly === geo.toeLayer;
        if (used && !hpStaticIsClay(ly) && !(isFinite(ly.N60) && ly.N60 > 0))
          miss.push("layer " + (i + 1) + " (" + (ly.staticType || ly.type || "sand") + ", top " + fmt(ly.topDepth, 1) + " ft)");
      });
      if (miss.length) (comp_pass ? inputNotes : inputErrors).push("Enter SPT " + (I.hpSptBasis === "N160" ? "N₁,₆₀" : "N₆₀") + " for " + miss.join(", ") + ". In H-pile mode a cohesionless layer without N₆₀ gets no side or tip resistance (qₛ = qₚ = 0), so the H-pile static capacity (Module 01) " + (geo.phiRn_comp > 0 ? "omits that layer." : "is 0."));
    }
    // PDAF (2026-12-31): a clay layer on the pile with no adhesion factor entered uses alpha = 0.50 at any S_u. Note only, no value changes.
    {
      const sl = (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => a.topDepth - b.topDepth);
      const da = (geo.rows || []).filter(q => q.type === "clay" && sl[q.i] && sl[q.i].alpha == null && (sl[q.i].Su || 0) > 0).map(q => "layer " + (q.i + 1) + " (S_u " + fmt(sl[q.i].Su, 2) + " ksf)");
      if (da.length) inputNotes.push("Clay side resistance: \u03b1 is not entered for " + da.join(", ") + ", so the default \u03b1 = 0.50 is used. \u03b1 falls as S_u rises (AASHTO LRFD 10th Ed. 10.7.3.8.6b, Tomlinson curves), so 0.50 can be too high in stiff clay. Enter \u03b1 for each clay layer in the soil profile.");
    }
    // PDA-D14 (2026-10-20): the p-y undrained strength (su, psf) and the static S_u (ksf) are separate inputs; note a layer
    // where both are entered and differ by more than 10 %. Note only, no value changes.
    {
      const bad = [];
      (Array.isArray(I.soilLayers) ? I.soilLayers : []).forEach((ly, i) => {
        if ((ly.type === "clay" || ly.type === "stiffclay") && hpStaticIsClay(ly) && ly.su > 0 && ly.Su > 0) {
          const a = ly.su / 1000, b = ly.Su;
          if (Math.abs(a - b) / Math.max(a, b) > 0.10) bad.push("layer " + (i + 1) + " (p-y s_u " + fmt(a, 2) + " ksf, static S_u " + fmt(b, 2) + " ksf)");
        }
      });
      if (bad.length) inputNotes.push("Undrained strength differs between the p-y input and the static (H-pile axial) input: " + bad.join(", ") + ". Check that both describe the same soil.");
    }
    R.hpileGeo = {
      ...geo, STL: Pgeo, Tu, enableTension,
      ...(wt ? { wt } : {}),   // PDHW: STL above is the demand on the soil, STL + gamma_DC W
      comp_pass, up_pass, drv, drive,   // PDA-M1, PDA-DR
      ...(np ? { np } : {}),   // PDNP
      pass: comp_pass && up_pass
    };

    // ---- F32 (O43, 2026-10-11): H-pile group axial checks on the H-pile capacity ----
    // Before F32 the group efficiency check reduced the MICROPILE grout-to-ground bond
    // capacity R.geo.Pn_geo (beta, d_h, L_b inputs) and the block check used that bond on
    // the block perimeter, in H-pile mode too. Now:
    // - eta check: eta x the H-pile static phi R_n (Module 01: skin + tip, phi per layer,
    //   incl. the small-group factor) vs STL. eta itself (FHWA / Converse-Labarre, s/B per
    //   F30/F31) is unchanged.
    // - block failure: NOT computed for H-piles (the tool's block is a grout-bond mechanism;
    //   AASHTO 10.7.3.9 block failure in cohesive soil needs S_u on the block perimeter,
    //   N_c S_u at the base and its own phi, which are not H-pile inputs). Module 11 says
    //   "not computed - verify by hand"; it no longer enters allPass / the Module 11 status.
    if (R.group) {
      const g = R.group;
      g.capBasis = "hpile";
      // ---- F34 (O45, 2026-10-11): AASHTO 10.7.3.9 group efficiency and block failure ----
      // Before F34: eta = FHWA micropile rule (s >= 3B -> 1.0, else Converse-Labarre) and the
      // block "not computed - verify by hand". Now eta per AASHTO 10.7.3.9 (cohesionless 1.0;
      // cohesive 0.65 at 2.5B -> 1.0 at 6B only when the cap is not in firm contact and the
      // surface soil is soft (ET1, 10th Ed.)) and, in cohesive soil, the block check. See hpGroupAashto.
      const ga = hpGroupAashto({ layers: (Array.isArray(I.soilLayers) ? I.soilLayers : []), zTop: Math.min(Math.max(embedTop_ft, I.scourDepth || 0), toe_ft), zToe: toe_ft,   // PDA-D12: below scour
        s_dia: g.sA_dia, capContact: I.hpCapContact !== false });   // optional saved field hpCapContact; missing = true (in contact); PDLP: the smallest spacing of listed piles
      g.aashto = ga;
      // F51 (O51): advisory -- softer cohesive layer below the toe within 2 B_g (group width X)
      ga.weakBelow = hpWeakBelowToe((Array.isArray(I.soilLayers) ? I.soilLayers : []), toe_ft, Math.min(g.Bx_ft, g.By_ft));
      g.etaBasis = "aashto";
      g.eta_auto = ga.eta;
      g.eta = I.groupEtaOverride ? Math.max(Math.min(I.groupEta,1.0),0.1) : ga.eta;
      g.Pn_geo_single = geo.Rn_comp;                 // nominal R_n (skin + tip), kip
      g.phiRn_single = geo.phiRn_comp;               // phi R_n, kip
      g.Pn_geo_group = geo.Rn_comp * g.eta;
      g.phiPn_geo_group = geo.phiRn_comp * g.eta;
      g.dem1 = Pgeo; g.groupDemand = Pgeo * nPiles; if (wt) g.wt = wt;   // PDHW (option off: STL, as before)
      g.geoGroup_pass = !grpOn || g.phiPn_geo_group >= Pgeo;
      g.sumIndiv = geo.Rn_comp * nPiles;
      g.sumPhiIndiv = geo.phiRn_comp * nPiles;
      if (ga.cohesive) {
        const Xft = Math.min(g.Bx_ft, g.By_ft), Yft = Math.max(g.Bx_ft, g.By_ft), Z = ga.Z;
        const Nc = (Xft > 0 && Yft > 0) ? hpBlockNc(Z, Xft, Yft) : 0;
        const Rside = 2 * (Xft + Yft) * Z * ga.SuAvg;          // kip (ft x ft x ksf)
        const Rbase = Xft * Yft * Nc * ga.SuBase;              // kip
        g.blockComputed = true;
        g.blk = { X: Xft, Y: Yft, Z, Nc, ZX: Xft > 0 ? Z / Xft : null, Rside, Rbase, phi: HP_BLOCK_PHI };
        g.Pn_block = Rside + Rbase;                            // nominal block resistance R_g
        g.phiBlock = HP_BLOCK_PHI * g.Pn_block;
        g.phiEtaSum = g.eta * g.sumPhiIndiv;
        g.blockGoverns = g.phiBlock < g.phiEtaSum;
        g.phiGroupBond = Math.min(g.phiEtaSum, g.phiBlock);    // factored group resistance
        g.groupBondCap = null;
        g.block_pass = !grpOn || g.phiGroupBond >= g.groupDemand;
      } else {
        // cohesionless: AASHTO 10.7.3.9 has no block check (eta = 1.0)
        g.blockComputed = false;
        g.Pn_block = null; g.blockGoverns = null; g.groupBondCap = null; g.phiGroupBond = null; g.block_pass = null;
      }
      // PDHU (2026-12-22): group uplift, 10.7.3.11 (optional, I.hpGrpUpl; missing / false = not checked, as before)
      if (grpOn && enableTension && nPiles > 1) {
        if (I.hpGrpUpl) g.upl = hpGroupUplift({ layers: Array.isArray(I.soilLayers) ? I.soilLayers : [], zTop: Math.min(Math.max(embedTop_ft, I.scourDepth || 0), toe_ft), zToe: toe_ft,
          X: Math.min(g.Bx_ft, g.By_ft), Y: Math.max(g.Bx_ft, g.By_ft), nPiles, ga, phiRup: geo.phiRn_up, phiFac: geo.grpFac, Tu, TuGrp: I.hpGrpTu, gamMode: I.hpGrpGam });
        else inputNotes.push("Pile group uplift (AASHTO LRFD 10th Ed. Art. 10.7.3.11) is not checked: there is an uplift demand and more than one pile. Turn on \"check group uplift\" in Group options (Module 11).");
      }
    }

    // ---- H-PILE STRUCTURAL (AASHTO 10th Ed Section 6) ----
    // F58 (O28): the corroded section when a section-loss zone applies (hpCorrInfo), else nominal
    const hp = hpileSectionForChecks(I);
    const hpCorr = hpCorrInfo(I);
    const Es = I.E || 29000;
    const Fy = I.hpFy;
    const axisStrong = I.hpAxis !== "weak";
    const S_sel = axisStrong ? hp.Sx : hp.Sy;   // elastic section modulus, governing axis
    const I_sel = axisStrong ? hp.Ix : hp.Iy;
    const r_sel = axisStrong ? hp.rx : hp.ry;   // radius of gyration, buckling axis
    const Ag = hp.A;
    const Mu = Mmax;                              // kip-ft demand (from p-y solver)

    // -- Local buckling (6.9.4.2.1, Table 6.9.4.2.1-1): flange λr=0.56√(E/Fy), web λr=1.49√(E/Fy)
    // Effective area for slender elements (6.9.4.2.2a-3, rolled): Aeff = Ag − Σ(b−be)·t.
    // be per 6.9.4.2.2b needs Fcr (iterative); the tool uses a first-pass be = (λr/λ)·b.
    // F61: the formula is in hpileAeff() (shared with the Module 10 column check); unchanged.
    const _ae = hpileAeff(hp, Es, Fy);   // HPAE: unified effective width at F_cr = F_y
    const sqEFy = _ae.sqEFy, flange_lr_comp = _ae.flange_lr_comp, web_lr_comp = _ae.web_lr_comp;
    const flangeSlender = _ae.flangeSlender, webSlender = _ae.webSlender, anySlender = _ae.anySlender;
    const Aeff = _ae.Aeff;
    const Po = Fy * Aeff;                         // nominal yield resistance (Po=FyAg, Aeff if slender) (6.9.4.1.1)

    // -- Buckling: DELEGATED to the shared buckling block (R.buckling), which is
    // section-aware and already ran above. The H-pile does NOT re-derive Davisson,
    // K, or the column curve here -- doing so duplicated the math and silently
    // ignored Lu (scour/void/soft layer), so an H-pile could only ever model a
    // bare stickup. Everything now comes from R.buckling.sel, exactly as the
    // micropile does. Module 10 owns the inputs (Lu, K), the method tabs, and
    // the diagnostics for BOTH pile types.
    const bkl = R.buckling || {};
    const stickup_ft = (I.solverFree || 0);       // >0 = head above grade
    const Lu_bkl = bkl.Lu_free != null ? bkl.Lu_free : Math.max(I.LuFree || 0, Math.max(stickup_ft, 0));
    // hasStickup here means "column buckling is being checked": Module 10 must be
    // ENABLED and an unsupported span must exist. With the module off, the pile is
    // taken as continuously soil-braced and Pn = Po (the pre-existing behaviour).
    const hasStickup = !!bkl.enable && Lu_bkl > 0;
    const buckMethod = !hasStickup ? "braced" : (bkl.bklTab || "davisson");
    const hpLf_davisson = bkl.Lf_davisson != null ? bkl.Lf_davisson : null;
    const bselHP = bkl.sel || null;
    let Pe = null, Pn_axial = Po, KLr_axial = null, KLr_ok = true, buckNote = "";
    if (!hasStickup) {
      Pn_axial = Po;
      buckNote = "Fully braced by soil (Lu = 0) — no column buckling reduction.";
    } else if (bselHP) {
      Pe = bselHP.Pe;
      Pn_axial = bselHP.Pn;
      KLr_axial = bselHP.slender;
      KLr_ok = bselHP.slender_ok;
      const mName = { davisson: "Davisson closed form", deflmatch: "deflection-matched cantilever", pcrit: "nonlinear P-crit ramp" }[buckMethod] || "Davisson";
      buckNote = "From Module 10 (" + mName + "): L = Lu " + fmt(Lu_bkl, 1) + " ft + Lf " + fmt(bselHP.Lf != null ? bselHP.Lf : 0, 1) + " ft, KL/r = " + fmt(bselHP.slender, 0) + "." + (bselHP.weakGov ? " The weak-axis check governs (r_y, L_f from I_w)." : bselHP.weakAxis ? " Weak axis: r_y, L_f from I_w (C10.7.3.13.4)." : "");
    } else {
      // pcrit selected but the ramp has not been run yet
      buckNote = "Nonlinear P-crit selected — press Compute in Module 10 (Buckling) to ramp thrust to instability.";
      Pn_axial = null; // resolved at render once pcr lands
    }
    const phi_c_axial = I.hpPhiC != null ? I.hpPhiC : 0.60; // 6.5.4.2 H-pile axial (0.60 good driving / 0.50 severe)
    const phiPn_axial = Pn_axial != null ? phi_c_axial * Pn_axial : null;
    const axial_pass = phiPn_axial != null ? phiPn_axial >= STL : null;
    // ABPX2 (2026-10-20): drag load DR (AASHTO LRFD 10th Ed. 3.11.8; Table 3.4.1-1 note: γDR for structural strength, 0.00 for
    // geotechnical). The pile carries STL + γDR·DR at the neutral plane, below the ground where the soil braces it: φc·P_o
    // (P_o = F_y·A_eff, no column reduction) ≥ STL + γDR·DR. Strength (and Service) compression cases; not Extreme Event (xPhi),
    // not a tension case (STL = 0). The geotechnical checks keep STL (γDR = 0.00). DR = 0 (default): no check, as before.
    // PDNP (2026-12-22): with "use", the drag load of the computed neutral plane replaces the typed one
    const npU = R.hpileGeo && R.hpileGeo.np && R.hpileGeo.np.use ? R.hpileGeo.np : null;
    const DRin = npU ? npU.DRp : (typeof I.hpDR === "number" && isFinite(I.hpDR) && I.hpDR > 0) ? I.hpDR : 0;
    const gDRin = (typeof I.hpGammaDR === "number" && isFinite(I.hpGammaDR) && I.hpGammaDR >= 0) ? I.hpGammaDR : 1.10;
    const drag = (DRin > 0 && !xPhi && STL > 0) ? (() => { const Pu = STL + gDRin * DRin, phiPo = phi_c_axial * Po;
      return { DR: DRin, gDR: gDRin, STL, Pu, Po, phiPo, phi: phi_c_axial, pass: phiPo >= Pu, ...(npU ? { np: true, z: npU.z } : {}) }; })() : null;

    // -- Flexure (6.12): elastic Mn = Fy·S (governing axis), Mr = φf·Mn, φf=1.00. Plastic permitted (noted).
    const phi_f = I.hpPhiF != null ? I.hpPhiF : 1.00;
    const Mn_elastic_kipin = Fy * S_sel;          // kip-in (F_y S, reference only since PDA-D6)
    const Mn_elastic = Mn_elastic_kipin / 12;     // kip-ft
    // PDA-D6 (2026-10-20): M_n per 6.12.2.2.1 (weak) / Appendix A6 (strong; L_b = the unsupported length of Module 10,
    // stickup + scour + added, C_b = 1.0). Before: M_n = F_y S (elastic).
    const LbFlex_ft = (R.buckling && R.buckling.Lu_free > 0) ? R.buckling.Lu_free : 0;
    // PDA-Cb (2026-10-20): C_b input (default 1.0; helper Eq. 6.10.8.2.3b-1); before part C: 1.0 fixed
    const CbIn = (I.hpCb != null && isFinite(I.hpCb) && I.hpCb > 0) ? I.hpCb : 1.0;
    const mnd = hpMnAASHTO(hp, Es, Fy, axisStrong ? "strong" : "weak", axisStrong ? LbFlex_ft * 12 : 0, CbIn);
    const Mn = mnd.Mn / 12;                       // kip-ft
    const Mp_kipin = mnd.Mp;
    const phiMn = phi_f * Mn;                     // kip-ft
    const flex_pass = phiMn >= Mu;

    // -- Combined axial + flexure (6.9.2.2.1): φc=0.70, φf=1.00 for interaction
    const phi_c_comb = I.hpPhiCcomb != null ? I.hpPhiCcomb : 0.70; // 6.5.4.2 combined axial+flexure, undamaged H-pile
    const Pn_comb = Pn_axial;                      // same Pn; may be null for pcrit until computed
    const Pr = Pn_comb != null ? phi_c_comb * Pn_comb : null;
    const Mr = phi_f * Mn;                         // kip-ft (governing axis; uniaxial for a pile); PDA-D6: M_n per 6.12 / A6
    let comb_ratio = null, comb_branch = null, comb_pass2 = null;
    if (Pr != null && Pr > 0) {
      const PuPr = STL / Pr;
      const MuMr = Mr > 0 ? (Mu / Mr) : 0;
      const it = hpInteract(PuPr, MuMr, mnd.compact);   // PDA-D6: Eq. 6.9.2.2.1-1 / -2 if compact, else -3
      comb_branch = it.branch; comb_ratio = it.ratio;
      comb_pass2 = comb_ratio <= 1.0;
    }

    // -- Shear (strong: 6.10.9.2 web; weak: 6.12.1.2.3a flanges). Unstiffened, k=5.0 strong / 1.2 weak.
    const phi_v = I.hpPhiV != null ? I.hpPhiV : 1.00;
    let Vn, Vshear_area, shearAxisNote;
    if (axisStrong) {
      // web shear: Vp = 0.58 Fy D tw ; C per 6.10.9.3.2 (k=5.0). Rolled H-pile webs are stocky → C≈1.
      const Dweb = hp.hw, tw = hp.tw, k_sh = 5.0;
      const Vp = 0.58 * Fy * Dweb * tw;
      const lim1 = 1.12 * Math.sqrt(Es * k_sh / Fy);
      const lim2 = 1.40 * Math.sqrt(Es * k_sh / Fy);
      const dtw = Dweb / tw;
      let C;
      if (dtw <= lim1) C = 1.0;
      else if (dtw <= lim2) C = (1.12 / dtw) * Math.sqrt(Es * k_sh / Fy);
      else C = (1.57 / (dtw * dtw)) * (Es * k_sh / Fy);
      Vn = C * Vp; Vshear_area = Dweb * tw; shearAxisNote = "Strong-axis web shear (6.10.9.2), Vp=0.58·Fy·D·tw, C(k=5.0).";
    } else {
      // weak-axis: shear carried by the two flanges; k=1.2 (6.12.1.2.3a). Vp on flange area.
      const Aflange = 2 * hp.bf * hp.tf, k_sh = 1.2;
      const Vp = 0.58 * Fy * Aflange;
      // flanges are stocky → C≈1 for rolled H-piles
      Vn = 1.0 * Vp; Vshear_area = Aflange; shearAxisNote = "Weak-axis flange shear (6.12.1.2.3a), k=1.2.";
    }
    const phiVn = phi_v * Vn;                      // kip
    // PDVU (2026-12-24): V_u = the largest shear along the pile from the lateral solution (opts.pyVmax), not less than the head shear.
    // Before: the head shear only; with a head moment, a stickup or a fixed head the shear below grade can be larger.
    const VuHead = Math.abs(Plat || 0), VuPile = (opts.pyVmax != null && isFinite(opts.pyVmax)) ? Math.abs(opts.pyVmax) : null;
    const Vu = VuPile != null ? Math.max(VuPile, VuHead) : VuHead;
    const shear_pass = phiVn >= Vu;

    // -- Tension (6.8 / 6.5.4.2): yield on gross φy·Fy·Ag (0.95); fracture on net φu·Fu·An (0.80). An≈Ag.
    const phi_ty = I.hpPhiTy != null ? I.hpPhiTy : 0.95, phi_tu = I.hpPhiTu != null ? I.hpPhiTu : 0.80;
    const Fu = I.hpFu || 65;                       // ksi (A572-50 Fu=65 typical); user-overridable
    const Pny_tension = Fy * Ag;                    // yield on gross
    const Pnu_tension = Fu * Ag;                    // fracture on net (An=Ag for plain pile)
    const phiPn_ty = phi_ty * Pny_tension;
    const phiPn_tu = phi_tu * Pnu_tension;
    const phiPn_tension = Math.min(phiPn_ty, phiPn_tu);
    const strTension_pass = !enableTension || (phiPn_tension >= Tu);

    R.hpileStruct = {
      hp, axisStrong, S_sel, I_sel, r_sel, Ag, Aeff, Mu, STL, Tu, enableTension, aeDet: { fl: _ae.fl, wb: _ae.wb },
      // local buckling
      flange_lr_comp, web_lr_comp, flangeSlender, webSlender, anySlender,
      // axial
      Po, Pe, Pn_axial, phi_c_axial, phiPn_axial, axial_pass, buckMethod, hasStickup, stickup_ft, KLr_axial, KLr_ok, buckNote, drag,
      hpLf_davisson, Lu_bkl,
      // flexure
      Mn_elastic, Mn, mnd, LbFlex_ft, phiMn, phi_f, flex_pass, Mp_kipin, Mp: Mp_kipin / 12,   // PDA-D6
      // combined
      phi_c_comb, Pr, Mr, comb_ratio, comb_branch, comb_pass2,
      // shear
      Vn, phiVn, Vu, VuHead, VuPile, zVu: VuPile != null && VuPile > VuHead * (1 + 1e-9) ? opts.zVmax : null, phi_v, shear_pass, shearAxisNote, Vshear_area,
      // tension
      phiPn_ty, phiPn_tu, phiPn_tension, strTension_pass, Fu, phi_ty, phi_tu,
      // pass rollup for non-pcrit checks (axial/combined may be null under pcrit until computed)
      Fy, Es
    };
    if (hpCorr && hpCorr.applied) R.hpileStruct.corr = hpCorr; // F58 (O28): shown in the modules / report

    // -- Cap-embedment head fixity (detailing) --
    // SINGLE SOURCE OF TRUTH: R.headFix (computed above) is now pile-type aware and
    // already reads hpCapEmbed / hpCapEmbedK and the section depth d (or b_f on the
    // weak axis) for an H-pile. This used to be an independent second implementation
    // of the same check; the two silently disagreed once R.headFix was reading the
    // micropile's capEmbed key -- Module 02 showed a red "cannot develop fixed head"
    // banner while the HK module showed OK, on the same pile, at the same time.
    // Kept as an alias so the HK module's existing field names continue to resolve.
    R.hpileHeadFix = {
      isFixedHead: R.headFix.isFixedHead,
      capEmbed_in: R.headFix.capEmbed_in,
      kFix: R.headFix.kFix,
      embedReq_in: R.headFix.embedReq_in,
      embedFloor_in: R.headFix.embedFloor_in,
      depthDim: R.headFix.ODnom,          // = d (strong) or b_f (weak) for an H-pile
      axisStrong,
      develops: R.headFix.develops,
      pass: !R.headFix.isFixedHead || R.headFix.develops,
      warn: R.headFix.warn
    };
    // PDA-D13 (2026-10-20): AASHTO LRFD 10th Ed. 10.7.1.2 detailing: projection into the cap >= 12 in; centre-to-centre
    // spacing >= max(30 in, 2.5 D); side of pile to cap edge >= 9 in (centre >= 9 + D/2). D = the larger plan dimension
    // max(d, b_f) (the plan orientation is not modelled for the edge distance). Embedment 0 = not entered (note only);
    // spacing / edge only with the pile group on and a cap plan entered.
    {
      const Dpl = Math.max(I.hpD || 0, I.hpBf || 0);
      const embIn = I.hpCapEmbed || 0;
      const det = { Dpl, embed: { prov: embIn, req: 12, entered: embIn > 0, pass: !(embIn > 0) || embIn >= 12 } };
      const pl = (grpOn && R.capDist && Array.isArray(R.capDist.piles)) ? R.capDist.piles.filter(p => isFinite(p.xg) && isFinite(p.yg)) : [];
      if (pl.length > 1) {
        let sMin = Infinity, pr = null;
        for (let a = 0; a < pl.length; a++) for (let b2 = a + 1; b2 < pl.length; b2++) {
          const s = Math.hypot(pl[a].xg - pl[b2].xg, pl[a].yg - pl[b2].yg) * 12;
          if (s < sMin) { sMin = s; pr = [pl[a].id, pl[b2].id]; }
        }
        const req = Math.max(30, 2.5 * Dpl);
        det.spacing = { sMin, req, pair: pr, pass: sMin >= req - 1e-9 };
      }
      if (pl.length && I.capL > 0 && I.capW > 0) {
        const cx0 = I.capCx || 0, cy0 = I.capCy || 0;
        let eMin = Infinity, id = null;
        pl.forEach(p => { const e = Math.min(I.capL / 2 - Math.abs(p.xg - cx0), I.capW / 2 - Math.abs(p.yg - cy0)) * 12; if (e < eMin) { eMin = e; id = p.id; } });
        const req = 9 + Dpl / 2;
        det.edge = { eMin, req, id, side: eMin - Dpl / 2, pass: eMin >= req - 1e-9 };
      }
      det.pass = det.embed.pass && (!det.spacing || det.spacing.pass) && (!det.edge || det.edge.pass);
      if (!det.embed.entered) inputNotes.push("H-pile embedment into the cap is not entered (0 in). AASHTO LRFD 10th Ed. 10.7.1.2: the pile top projects at least 12 in into the cap (6 in only with embedded bars or strands).");
      R.hpileDetail = det;
    }
  }

  // ---- INTEGRAL ABUTMENT PILE (MassDOT Bridge Manual Part I §3.10 Simplified Method) ----
  if (I.pileType === "iab") {
    const sectKey = (I.iabSection === "HP12X84") ? "HP12X84" : "HP10X57";
    const tbl = MASSDOT_IAB[sectKey];
    const sect = IAB_SECTIONS[sectKey];
    const si = Math.min(Math.max(parseInt(I.iabSoilType) || 1, 1), 6);
    const soil = MASSDOT_IAB.soils[si - 1];
    const skew = Math.max(0, I.iabSkew || 0);

    // --- Boundary-condition checklist (§3.10.11.1). Each: {ok, label, detail}. ---
    const lenLimit = (I.iabBridgeMaterial === "concrete") ? 200 : 140;
    const bc = [
      { key: "length", ok: (I.iabBridgeLength || 0) > 0 && I.iabBridgeLength <= lenLimit, label: "Total bridge length \u2264 " + lenLimit + " ft (" + (I.iabBridgeMaterial === "concrete" ? "concrete" : "steel") + ")", val: fmt(I.iabBridgeLength || 0, 0) + " ft" },
      { key: "skew", ok: skew <= 30, label: "Skew angle \u2264 30\u00b0", val: fmt(skew, 0) + "\u00b0" },
      { key: "curve", ok: (I.iabCurveAngle || 0) <= 5, label: "Horizontal curvature \u2264 5\u00b0 subtended", val: fmt(I.iabCurveAngle || 0, 1) + "\u00b0" },
      { key: "grade", ok: (I.iabGradeDiff || 0) <= 5, label: "Abutment profile grade difference \u2264 5% of length", val: fmt(I.iabGradeDiff || 0, 1) + "%" },
      { key: "height", ok: (I.iabAbutHeight || 0) > 0 && I.iabAbutHeight <= 15, label: "Abutment height (deck\u2192bottom of cap) \u2264 15 ft", val: fmt(I.iabAbutHeight || 0, 1) + " ft" },
      { key: "parallel", ok: !!I.iabParallel, label: "Straight bridge or parallel straight beams", val: I.iabParallel ? "yes" : "no" },
      { key: "parallelAbut", ok: !!I.iabParallelAbut, label: "Parallel abutments and piers", val: I.iabParallelAbut ? "yes" : "no" },
      { key: "uwing", ok: !!I.iabUwingwalls, label: "Parallel U-wingwalls", val: I.iabUwingwalls ? "yes" : "no" },
      { key: "bedrock", ok: !!I.iabBedrockBelow, label: "Top of bedrock below established pile tip", val: I.iabBedrockBelow ? "yes" : "no" },
      { key: "scour", ok: !!I.iabNotScour, label: "Abutments not scour-susceptible", val: I.iabNotScour ? "yes" : "no" }
    ];
    const bcAllOk = bc.every(c => c.ok);

    // --- Capacity: Pu from table (interpolate on skew), demand check ---
    const Pu = iabSkewInterp(tbl.Pu[si], skew);
    // interpolation internals (for the shown derivation): bracketing table columns
    const skC = Math.max(0, Math.min(30, skew));
    const iLo = Math.floor(skC / 10), iHi = Math.min(iLo + 1, 3);
    const interp = { row: tbl.Pu[si], skLo: iLo * 10, skHi: iHi * 10, PuLo: tbl.Pu[si][iLo], PuHi: tbl.Pu[si][iHi], t: (skC - iLo * 10) / 10, exact: (skC % 10 === 0) };
    const Lf = tbl.Lf[si];
    const Le = tbl.Le[si];
    // Factored gravity demand per pile: Strength I = gDC*DL + gLL*LL (3.10.11.4, dead + live).
    const gDC = (I.iabGammaDC != null && I.iabGammaDC > 0) ? I.iabGammaDC : 1.25;
    const gLL = (I.iabGammaLL != null && I.iabGammaLL > 0) ? I.iabGammaLL : 1.75;
    const DL = I.iabDL || 0, LL = I.iabLL || 0;
    // ABPX2 (2026-10-20): DW at γDW (Table 3.4.1-2, max 1.50) and the load modifier η = ηD·ηR·ηI (Eq. 1.3.2.1-2); before, the
    // demand was γDC·DL + γLL·LL with DW inside DL and no η. DW = 0 and η = 1 (the defaults) give that expression unchanged.
    const DW = (I.iabDW > 0) ? I.iabDW : 0;
    const gDW = (I.iabGammaDW != null && I.iabGammaDW > 0) ? I.iabGammaDW : 1.50;
    const eta = (I.iabEta != null && I.iabEta > 0) ? I.iabEta : 1.0;
    const demand = (DW > 0 || eta !== 1) ? eta * (gDC * DL + gDW * DW + gLL * LL) : gDC * DL + gLL * LL;
    const dcr = Pu > 0 ? demand / Pu : 0;
    const cap_pass = demand <= Pu;

    // --- Pile tip elevation: longer of geotech length vs Lf + 5 ft (§3.10.11.2) ---
    const LfPlus5 = Lf + 5;
    const reqLength = Math.max(I.iabGeoLength || 0, LfPlus5);
    const tipGovern = (I.iabGeoLength || 0) >= LfPlus5 ? "geotechnical" : "fixity (L_f + 5 ft)";
    // PDA-IAB2 (2026-10-21): designed pile length below the cap (I.iabLpile, from the abutment or entered; 0 = not entered):
    // MassDOT BM 3.10.11.2 check L_req = max(L_geo, L_f + 5) <= L_designed. Not entered: no check (as before).
    const Ldes = (I.iabLpile > 0) ? I.iabLpile : 0;
    const lenChk = Ldes > 0 ? { req: reqLength, des: Ldes, pass: reqLength <= Ldes + 1e-9 } : null;

    const tier1Applicable = I.iabTier1Applicable !== false;   // CTDOT sets this false
    // PDA-D13 (2026-10-20): embedment into the cap: MassDOT Bridge Manual 3.10.10.3, 2 ft; with the Simplified tables
    // not applicable (the CTDOT setting): CTDOT BDM 12 in, as AASHTO LRFD 10th Ed. 10.7.1.2. Optional saved field iabEmbed;
    // missing -> 24 in.
    // PDA-IS (2026-10-20): owner rule for the IAB detailing checks: "auto" = MassDOT with the Simplified tables, else CTDOT.
    const iabRule = (I.iabDetailRule && I.iabDetailRule !== "auto") ? I.iabDetailRule : (tier1Applicable ? "massdot" : "ctdot");
    const iabEmb = (I.iabEmbed != null && isFinite(I.iabEmbed)) ? I.iabEmbed : 24;
    const embReq = iabRule === "ctdot" ? 12 : 24;   // MassDOT 3.10.10.3 and RIDOT BDM 11.3.2: 2 ft; CTDOT BDM: 12 in
    const embedChk = { prov: iabEmb, req: embReq, src: iabRule === "massdot" ? "MassDOT 3.10.10.3" : iabRule === "ridot" ? "RIDOT BDM 11.3.2" : "CTDOT BDM; AASHTO 10.7.1.2", pass: iabEmb >= embReq };
    // PDA-IS: pile spacing (c/c, ft). MassDOT 3.10.10.3: 3'-6" to 10 ft. RIDOT BDM (pile foundations): >= max(30 in, 2.5D) + 6 in,
    // <= 10 ft. CTDOT BDM: no integral-abutment spacing limit -> AASHTO 10.7.1.2 >= max(30 in, 2.5D). D = max(d, b_f).
    // 0 = not entered (no check).
    const iabS = (I.iabSpacing > 0) ? I.iabSpacing : 0;
    const Dp = Math.max(sect.d, sect.bf);
    const sMin_in = iabRule === "massdot" ? 42 : iabRule === "ridot" ? Math.max(30, 2.5 * Dp) + 6 : Math.max(30, 2.5 * Dp);
    const sMax_ft = iabRule === "ctdot" ? null : 10;
    const spacingChk = iabS > 0 ? { s: iabS, sMin_in, sMax_ft, D: Dp, rule: iabRule, src: iabRule === "massdot" ? "MassDOT 3.10.10.3" : iabRule === "ridot" ? "RIDOT BDM (pile foundations)" : "AASHTO 10.7.1.2 (CTDOT BDM gives no limit)",
      pass: iabS * 12 >= sMin_in - 1e-9 && (sMax_ft == null || iabS <= sMax_ft + 1e-9) } : null;
    R.iab = {
      sectKey, sect, si, soil, skew,
      bc, bcAllOk, tier1Applicable, tier1NA: !tier1Applicable,
      simplifiedApplies: bcAllOk && tier1Applicable,
      Pu, Lf, Le, demand, dcr, cap_pass, interp,
      DL, LL, gDC, gLL, DW, gDW, eta,
      LfPlus5, reqLength, tipGovern, geoLength: I.iabGeoLength || 0,
      lenLimit,
      // overall pass: when Tier-1 applies, boundary conditions + capacity must pass.
      // When Tier-1 is N/A (CTDOT), the Simplified table doesn't govern — Tier-2 does
      // (folded in below); the eligibility gate still requires the physical BCs (skew, height…).
      pass: (tier1Applicable ? (bcAllOk && cap_pass) : bcAllOk) && embedChk.pass && (!spacingChk || spacingChk.pass) && (!lenChk || lenChk.pass),   // PDA-D13, PDA-IS, PDA-IAB2
      embedChk, spacingChk, iabRule, Ldes, lenChk
    };

    // ---- PDA-IAB (2026-10-21): geotechnical axial resistance of the integral pile (Module 13, optional, I.iabGeoOn) ----
    // The H-pile static engine of Module 01 (hpGeoAxial: side + tip, AASHTO LRFD 10th Ed. 10.7.3.8.6; phi per layer and
    // component, Table 10.5.5.2.3-1; the PDA-M1 resistance determination method and the PDA-MP minimum penetration) on the
    // soil profile, with the integral pile's own section (HP10X57 / HP12X84, box perimeter and plugged tip) and length:
    // soil depths and the toe are measured below the pile head (bottom of the cap), as the Tier 2 p-y profile; toe = the
    // required pile length L of 3.10.11.2 (max(L_geo, L_f + 5), the length Tier 2 models); no side resistance above
    // iabGeoTop (pre-bored hole / sleeve, 0 = none) or above the Tier 2 scour depth. Demand: the factored gravity load per
    // pile P_u above (Strength I). Uplift: resistance only (no uplift demand in this mode). Sent to the abutment calculator
    // on pileResults (R_n, phi, R_n,up, phi_up). Off (the default): nothing is computed and no result changes.
    if (I.iabGeoOn) {
      const toeG = Ldes > 0 ? Ldes : reqLength;   // PDA-IAB2: the designed toe; not entered: the required length (PDA-IAB)
      const topG = Math.min(Math.max(I.iabGeoTop || 0, 0), toeG);
      const scourG = (I.iabTier2 && I.iabScourDepth > 0) ? I.iabScourDepth : 0;   // as the Tier 2 p-y profile and the soil drawing
      const ga = hpGeoAxial(I, { d: sect.d, bf: sect.bf, toe_ft: toeG, embedTop_ft: topG, scour: scourG, STL: demand, xPhi: false, Fy: sect.Fy });
      const comp_passG = ga.geo.phiRn_comp >= demand;
      R.iab.geo = { ...ga.geo, STL: demand, Tu: 0, enableTension: false, comp_pass: comp_passG, up_pass: true, drv: ga.drv, drive: ga.drive,
        pass: comp_passG && ga.drive.pass, toeG, toeSrc: Ldes > 0 ? "designed" : "required", topG, scourG, sectKey };
      // as the H-pile path (F48): a cohesionless layer on the contact length or at the toe with no SPT N gets q_s = q_p = 0
      const sl = (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => a.topDepth - b.topDepth), miss = [];
      sl.forEach((ly, i) => {
        const bot = (i + 1 < sl.length) ? sl[i + 1].topDepth : toeG;
        const used = (Math.min(bot, toeG) - Math.max(ly.topDepth, topG) > 0) || ly === ga.geo.toeLayer;
        if (used && !hpStaticIsClay(ly) && !(isFinite(ly.N60) && ly.N60 > 0)) miss.push("layer " + (i + 1) + " (" + (ly.staticType || ly.type || "sand") + ", top " + fmt(ly.topDepth, 1) + " ft)");
      });
      if (miss.length) (comp_passG ? inputNotes : inputErrors).push("Integral pile, geotechnical axial resistance (Module 13): enter SPT " + (I.hpSptBasis === "N160" ? "N₁,₆₀" : "N₆₀") + " for " + miss.join(", ") + " (Soil profile tab, static axial capacity). A cohesionless layer without N gets no side or tip resistance (qₛ = qₚ = 0), so R_n " + (ga.geo.phiRn_comp > 0 ? "omits that layer." : "is 0."));
    }

    // ---- Tier 2: site-specific δT-driven p-y check + modified interaction ----
    if (I.iabTier2) {
      // δT = ½ total thermal movement (§3.10.2.4): δ_total = α·ΔT·L; per abutment = half.
      const alpha = I.iabAlpha || 6.5e-6;
      const dTemp = I.iabTempRange || 0;
      const Lbridge_in = (I.iabBridgeLength || 0) * 12;
      const deltaComputed = 0.5 * alpha * dTemp * Lbridge_in;   // in
      const deltaT = (I.iabDeltaSource === "direct") ? (I.iabDeltaT || 0) : deltaComputed;

      // ---- Orientation / skew-coupling ----
      // weak: δT purely weak-axis (CTDOT). biaxial: resolve δT by skew (MassDOT). strong: purely strong-axis.
      const orient = I.iabOrient || "weak";
      const skewRad = (skew || 0) * Math.PI / 180;
      // Component of δT about each principal axis. For biaxial, the thermal movement acts along
      // the bridge longitudinal axis at angle = skew to the pile's weak axis (MassDOT webs ∥ abutment):
      //   δ_weak = δT·cos(skew), δ_strong = δT·sin(skew).
      const dWeak = orient === "strong" ? 0 : (orient === "biaxial" ? deltaT * Math.cos(skewRad) : deltaT);
      const dStrong = orient === "biaxial" ? deltaT * Math.sin(skewRad) : (orient === "strong" ? deltaT : 0);

      // Section properties per axis: weak bends about y-y (Iy, bearing width = depth d);
      // strong bends about x-x (Ix, bearing width = flange width bf).
      const Dpy_weak = sect.d, Dpy_strong = sect.bf;
      const kline = soil.k * Dpy_weak;                            // lb/in^2 (weak, for linear solve)
      const EIy = 29000 * sect.Iy;                               // kip-in^2
      const EIx = 29000 * sect.Ix;                               // kip-in^2
      const scourD = Math.max(I.iabScourDepth || 0, 0);
      // PDA-IAB3 (2026-10-21): the designed pile length below the cap when entered (I.iabLpile, PDA-IAB2), else the required length
      // max(L_geo, L_f + 5) (MassDOT 3.10.11.2) as before. Before: always the required length.
      const pileLen = R.iab.Ldes > 0 ? R.iab.Ldes : Math.max(R.iab.reqLength, Lf + 5), pileLenSrc = R.iab.Ldes > 0 ? "designed" : "required";

      // Linear MassDOT-basis solve (weak-axis component only — matches the table derivation).
      let solved = null;
      if (dWeak > 0) {
        solved = iabDispSolve({ EI_kipin2: EIy, kline_lbin2: kline, L_ft: pileLen, delta_in: dWeak, scourDepth_ft: scourD, nNodes: 300 });
      }

      // Full nonlinear p-y solves — one per active bending axis, driven by that axis's δ component.
      let nl = null, nlStrong = null, nlSoilSource = I.iabNlSoilSource || "layered", nlLayers = null, nlLayeredUsed = false;
      const hasLayers = Array.isArray(I.soilLayers) && I.soilLayers.length > 0;
      const runAxis = (delta_in, Ipile, Dpy) => {
        if (!(delta_in > 0)) return null;
        try {
          if (nlSoilSource === "layered" && hasLayers) {
            const built = iabLayeredSoilAt(I, Dpy, scourD * 12);
            if (!nlLayers) { nlLayers = built.layers; nlLayeredUsed = true; }
            return iabNonlinearSolve({ sect, soil, deltaT_in: delta_in, pileLen_ft: pileLen, scour_ft: scourD, axial_kip: demand, soilAtOverride: built.soilAt, Ipile, Dpy });
          }
          return iabNonlinearSolve({ sect, soil, deltaT_in: delta_in, pileLen_ft: pileLen, scour_ft: scourD, axial_kip: demand, Ipile, Dpy });
        } catch (e) { return { ok: false }; }
      };
      nl = runAxis(dWeak, sect.Iy, Dpy_weak);           // weak-axis nonlinear
      nlStrong = runAxis(dStrong, sect.Ix, Dpy_strong); // strong-axis nonlinear (null if not biaxial/strong)

      // Weak-axis moment (linear basis, or external override), and nonlinear per axis.
      const Muy = (I.iabMoments_ext && I.iabMoments_ext > 0) ? I.iabMoments_ext
        : (solved ? Math.abs(solved.Mmax_kipft) : 0);
      const Muy_nl = (nl && nl.ok) ? Math.abs(nl.Mmax_kipft) : null;   // weak-axis nonlinear
      const Mux_nl = (nlStrong && nlStrong.ok) ? Math.abs(nlStrong.Mmax_kipft) : null;  // strong-axis nonlinear

      // Modified interaction (§3.10.11.3): Pu/Pr + 8/9[Muy/(θi,w·Mry) + Mux/(θi,s·Mrx)] ≤ 1.0
      // θi = 1.75 (weak, compact, inelastic-rotation credit) drops to 1.0 under scour.
      const hasScour = scourD > 0;
      const thetaWeak = hasScour ? 1.0 : (I.iabThetaWeak != null ? I.iabThetaWeak : 1.75);
      const thetaStrong = (I.iabThetaStrong != null ? I.iabThetaStrong : 1.0);
      const theta_i = thetaWeak;   // retained for existing references (weak-axis term)
      const phi_c = 0.70;
      // PDA-D2 (2026-10-20): scour design flood -> P_r = phi_c P_n with the unbraced length (MassDOT 3.10.11.3; iabColumn).
      // Before: P_r = phi_c F_y A_g (fully braced) also with scour. No scour: unchanged.
      const iabK = (I.iabKb != null && I.iabKb > 0) ? I.iabKb : 1.2;
      const colScour = hasScour ? iabColumn(sect, soil, scourD, iabK) : null;
      const Pr = phi_c * (colScour ? colScour.Pn : sect.Fy * sect.Ag);   // kip
      // PDA-D2: scour check flood (MassDOT 3.10.11.3 / 3.2.10.5): axial load only, with the unbraced length, Extreme Event II:
      // P_u = 1.00 DC + 1.00 DW + gamma_LL LL (Table 3.4.1-1; gamma_LL 0.5, 1.0 for a critical / essential bridge per MassDOT
      // 3.2.10.5), eta = 1.00 (1.3.3-1.3.5, not Strength), phi_c = 1.0 (6.5.5). 0 ft = not checked.
      const scourCk = Math.max(I.iabScourCheck || 0, 0);
      const ckGLL = (I.iabCheckGammaLL != null && I.iabCheckGammaLL >= 0) ? I.iabCheckGammaLL : 0.5;
      const checkFlood = scourCk > 0 ? (() => {
        const col = iabColumn(sect, soil, scourCk, iabK), Pu = DL + DW + ckGLL * LL;
        return { scour: scourCk, gLL: ckGLL, col, Pu, phi: 1.0, Pr: 1.0 * col.Pn, pass: Pu <= col.Pn && col.KLr_ok };
      })() : null;
      const Zy_eff = Math.min(sect.Zy, 1.5 * sect.Sy), Zx_eff = Math.min(sect.Zx, 1.5 * sect.Sx);
      // PDA-D2/D6 (2026-10-20): with scour, M_ry and M_rx "per AASHTO" (MassDOT 3.10.11.3): hpMnAASHTO, weak axis
      // (6.12.2.2.1) and strong axis (App. A6, LTB over L_b = the scour depth, C_b = 1.0), phi_f = 1.00. No scour: Z <= 1.5 S.
      const mnScourY = hasScour ? hpMnAASHTO(sect, 29000, sect.Fy, "weak", 0, 1.0) : null;
      const mnScourX = hasScour ? hpMnAASHTO(sect, 29000, sect.Fy, "strong", scourD * 12, 1.0) : null;
      const Mry = hasScour ? mnScourY.Mn / 12 : Zy_eff * sect.Fy / 12;   // kip·ft
      const Mrx = hasScour ? mnScourX.Mn / 12 : Zx_eff * sect.Fy / 12;   // kip·ft
      // Strong-axis moment for the interaction: from the strong-axis linear estimate (analytic long-pile),
      // used when biaxial/strong. For the primary (linear-basis) interaction, use a linear strong solve.
      let solvedStrong = null;
      if (dStrong > 0) {
        const klineStrong = soil.k * Dpy_strong;
        solvedStrong = iabDispSolve({ EI_kipin2: EIx, kline_lbin2: klineStrong, L_ft: pileLen, delta_in: dStrong, scourDepth_ft: scourD, nNodes: 300 });
      }
      const Mux = solvedStrong ? Math.abs(solvedStrong.Mmax_kipft) : 0;   // strong-axis moment (linear basis)
      const Pu_dem = demand;
      const interaction = (Pr > 0)
        ? (Pu_dem / Pr) + (8 / 9) * (Muy / (thetaWeak * Mry) + Mux / (thetaStrong * Mrx))
        : null;
      // PDT2 (2026-12-24): the Tier 2 check takes the larger of the linear (constant modulus) and the nonlinear p-y interaction, and is NG when the
      // nonlinear solve does not reach the imposed displacement. An entered moment (iabMoments_ext) is used alone, as before.
      // Before: the linear interaction only; the nonlinear one was shown and did not enter the check.
      const extM = !!(I.iabMoments_ext && I.iabMoments_ext > 0);
      const nlRun = dWeak > 0 || dStrong > 0;
      const nlOK = nlRun && (!(dWeak > 0) || !!(nl && nl.ok)) && (!(dStrong > 0) || !!(nlStrong && nlStrong.ok));
      const interaction_nl = (nlOK && Pr > 0) ? (Pu_dem / Pr) + (8 / 9) * ((Muy_nl || 0) / (thetaWeak * Mry) + (Mux_nl || 0) / (thetaStrong * Mrx)) : null;
      const nlFail = nlRun && !nlOK && !extM;
      const nlGov = !extM && interaction_nl != null && interaction != null && interaction_nl > interaction;
      const interaction_gov = nlGov ? interaction_nl : interaction;
      const t2_pass = interaction_gov != null && interaction_gov <= 1.0 && !nlFail;

      R.iab.tier2 = {
        enabled: true, deltaT, deltaComputed, deltaSource: I.iabDeltaSource,
        alpha, dTemp, kline, EIy, EIx, pileLen, pileLenSrc, scourD, hasScour,   // PDA-IAB3: pileLenSrc
        orient, skew, dWeak, dStrong, skewRad,
        solved, solvedStrong, nl, nlStrong, Muy, Muy_nl, Mux, Mux_nl, theta_i, thetaWeak, thetaStrong, phi_c, Pr, Mry, Mrx, Zy_eff, Zx_eff,
        nlSoilSource, nlLayeredUsed, nlLayers, hasLayers, Dpy: Dpy_weak, Dpy_weak, Dpy_strong,
        interaction, t2_pass, Pu_dem, iabK, colScour, checkFlood, mnScourY, mnScourX,   // PDA-D2
        interaction_nl, interaction_gov, nlGov, nlFail, extM   // PDT2
      };
      R.iab.tier2.t2_pass_nl = R.iab.tier2.interaction_nl != null && R.iab.tier2.interaction_nl <= 1.0;
      R.iab.pass = R.iab.pass && t2_pass && (!checkFlood || checkFlood.pass) && (!colScour || colScour.KLr_ok);   // PDA-D2
    }
  }

  // ---- PDTF (2026-12-24): tension + flexure (AASHTO LRFD 10th Ed. Art. 6.8.2.3), for the active uplift case (STL = 0, T_u > 0) ----
  // The same equations as compression + flexure with P_r = the factored tensile resistance. Micropile: only when the casing is counted in tension
  // (joint efficiency > 0); with 0 % the central bar alone carries the tension at the pile axis and the casing the bending. Before: M_u / M_r only.
  R.tfx = null;
  if (I.pileType !== "iab" && !(STL > 0) && enableTension) {
    const hsT = isHPile ? R.hpileStruct : null, Ta = Tu_manual > 0 ? Tu_manual : Tu;
    const Prt = hsT ? hsT.phiPn_tension : (casJointEff > 0 ? phiPn_tension_cased : 0);
    const Mrt = hsT ? hsT.Mr : R.comb.Mr_comb, cpt = hsT ? !!(hsT.mnd && hsT.mnd.compact) : !!R.comb.isCompact;
    if (Prt > 0 && Mrt > 0) {
      const it = hpInteract(Ta / Prt, Math.abs(Mmax) / Mrt, cpt);
      R.tfx = { Tu: Ta, Pr: Prt, Mu: Math.abs(Mmax), Mr: Mrt, TuPr: Ta / Prt, MuMr: Math.abs(Mmax) / Mrt, branch: it.branch, ratio: it.ratio, compact: cpt, hp: !!hsT, pass: it.ratio <= 1.0 };
    }
  }
  // ---- PDCV (2026-12-24): micropile casing shear at the threaded joint (AASHTO LRFD 10th Ed. Art. 6.12.1.2.3c, circular tubes) ----
  // V_n = 0.5 F_cr A_g, F_cr = 0.78E/(D/t)^1.5 <= 0.58 F_y (the length-dependent F_cr, which can only be larger, is not used); the joint section of the
  // flexure check (wall t_r/2). V_u = the largest shear along the pile. Not checked before.
  R.casShear = null;
  if (I.pileType === "micropile") {
    const Agv = tc_r > 0 ? PI / 4 * (OD_r * OD_r - IDj * IDj) : 0;
    const FcrV = tc_r > 0 ? Math.min(0.78 * Es / Math.pow(Dt_ref, 1.5), 0.58 * fyc) : 0;
    const phv = I.phiV != null ? I.phiV : 1.00, VnC = 0.5 * FcrV * Agv;
    const vH = Math.abs(Plat || 0), vP = (opts.pyVmax != null && isFinite(opts.pyVmax)) ? Math.abs(opts.pyVmax) : null, VuC = vP != null ? Math.max(vP, vH) : vH;
    R.casShear = { Agv, Dt: Dt_ref, FcrRaw: tc_r > 0 ? 0.78 * Es / Math.pow(Dt_ref, 1.5) : 0, Fcr: FcrV, Fy: fyc, Vn: VnC, phi: phv, phiVn: phv * VnC, Vu: VuC, VuHead: vH, z: vP != null && vP > vH * (1 + 1e-9) ? opts.zVmax : null,
      pass: phv * VnC >= VuC };
  }

  // ---- F22 (O33): the lateral p-y solve did not converge ----
  // With the built-in p-y analysis as the lateral source, opts.pyNoConv means the solve
  // (first attempt and adaptive retry, solvePyWithRetry) reached no converged, stable
  // equilibrium at the design load. There is then no valid lateral demand: the moment,
  // moment-decay depth and casing-tip moment used above are the linear-Winkler fallback.
  // Every check that depends on the lateral solution is NG (not n/a, not OK on the
  // fallback values); the displays show "did not converge" in place of the comparison.
  R.lateralNoConv = (opts.pyActive && opts.pyNoConv) ? { msg: opts.pyStabMsg || PY_NC_MSG, why: opts.pyNoConvWhy || [] } : null;
  if (R.lateralNoConv && I.pileType !== "iab") {
    if (R.flex) R.flex.pass = false;
    if (R.comb) R.comb.pass = false;
    if (R.cfst) { R.cfst.cfst_pm_pass = false; R.cfst.pass = false; }
    if (R.casingExt) R.casingExt.pass = false;
    if (R.geoChecks) { R.geoChecks.uncasedFlex_pass = false; R.geoChecks.uncPM_pass = false; R.geoChecks.casingPastActive = false; R.geoChecks.pass = false; }
    if (R.hpileStruct) { R.hpileStruct.flex_pass = false; R.hpileStruct.comb_pass2 = false; }
    if (R.tfx) R.tfx.pass = false;
    if (R.casShear) R.casShear.pass = false;
  }

  // ---- overall ----
  if (I.pileType === "iab") {
    R.allPass = R.iab ? R.iab.pass && (!R.iab.geo || R.iab.geo.pass) : false;   // PDA-IAB: Module 13 when on
  } else if (isHPile) {
    // H-pile mode gates on H-pile geo + structural checks + shared (stability, group).
    // Axial/combined may be null when nonlinear P-crit is selected but not yet computed —
    // treat null as "not yet evaluated" (don't fail), the module surfaces the prompt to compute.
    const hs = R.hpileStruct;
    const structPass = hs ? (
      (hs.axial_pass !== false) &&
      (!hs.drag || hs.drag.pass) &&   // ABPX2: drag load at the neutral plane
      hs.flex_pass &&
      (hs.comb_pass2 !== false) &&
      hs.shear_pass &&
      hs.strTension_pass &&
      (!R.tfx || R.tfx.pass) &&   // PDTF
      (hs.KLr_ok !== false)
    ) : false;
    const fixPass = (R.hpileHeadFix ? R.hpileHeadFix.pass : true) && (R.hpileDetail ? R.hpileDetail.pass : true);   // PDA-D13
    // F32 (O43): the H-pile group efficiency check on the H-pile capacity
    // F34 (O45): plus the AASHTO 10.7.3.9 block check in cohesive soil (blockComputed)
    R.allPass = (R.hpileGeo ? R.hpileGeo.pass : false) && (!R.hpileGeo || !R.hpileGeo.drive || R.hpileGeo.drive.pass) && structPass && fixPass && R.stability.pass && (!grpOn || (R.group.geoGroup_pass && (R.group.blockComputed === false || R.group.block_pass) && (!R.group.upl || R.group.upl.pass)));   // PDHU
  } else {
    R.allPass = R.geoChecks.pass && R.geo.pass && R.axial.cased_pass && R.axial.ucased_pass && R.flex.pass && R.comb.pass && R.bearing.pass && R.punch.pass && R.tests.verf_pass && R.tests.proof_pass && (!enableTension || geoUp_pass && strUp_pass) && (!enableBuckling || buck_pass) && (!I.cfstEnable || R.cfst.pass) && R.casingExt.pass && (!R.tfx || R.tfx.pass) && (!R.casShear || R.casShear.pass) && (!grpOn || (R.group.geoGroup_pass && (R.group.blockComputed === false || R.group.block_pass) && (!R.group.upl || R.group.upl.pass))) && R.stability.pass
      && (!enableBuckling || R.buckling.slender_ok) && !(R.headFix && R.headFix.warn);   // PDA-D7; PDA-M6a group uplift; PDKL (2026-12-31): KL/r and an undeveloped fixed head, as for the H-pile
  }
  if (inputErrors.length) R.allPass = false;
  R.warn = warn;
  return R;
}

