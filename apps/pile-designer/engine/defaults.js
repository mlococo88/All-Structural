/* apps/pile-designer/engine/defaults.js — DEFAULT_INPUTS: every input and its starting value. */
const DEFAULT_INPUTS = {
  // pile type discriminator: "micropile" (default, all existing behavior) | "hpile" (driven steel H-pile)
  pileType: "micropile",
  // --- Integral Abutment Pile inputs (MassDOT Bridge Manual Part I §3.10, Simplified Method) ---
  // only used when pileType==="iab"
  iabSection: "HP10X57",    // "HP10X57" | "HP12X84" (only two permitted, Grade 50)
  iabSoilType: 1,           // 1..6 index into MassDOT Table 3.10.11-1 soil types
  iabSkew: 0,               // bridge skew angle (deg); tables at 0/10/20/30, interpolate
  iabPu_demand: 0,          // (legacy) factored gravity load per pile; now computed from DL+LL
  iabDL: 0,                 // unfactored dead-load axial per pile (kip)
  iabLL: 0,                 // unfactored live-load axial per pile (kip)
  iabGammaDC: 1.25,         // Strength I dead-load factor (AASHTO Table 3.4.1-2)
  iabGammaLL: 1.75,         // Strength I live-load factor
  // ABPX2 (2026-10-20): wearing surface / utilities per pile at γDW, and the load modifier η = ηD·ηR·ηI (AASHTO LRFD 10th Ed.
  // Eq. 1.3.2.1-2, Table 3.4.1-2). Defaults 0 / 1.50 / 1.00: a project saved before ABPX2 (DW inside DL, no η) is unchanged.
  iabDW: 0,                 // unfactored DW axial per pile (kip), factored with iabGammaDW
  iabGammaDW: 1.50,         // Strength I γDW max (Table 3.4.1-2)
  iabEta: 1.0,              // load modifier η on the factored gravity load (1.0 = not applied)
  iabGeoLength: 0,          // required pile length from geotech report (ft), for tip-elev compare
  // PDA-IAB (2026-10-21): geotechnical axial resistance of the integral pile (Module 13; optional saved fields, missing -> these)
  iabGeoOn: false,          // compute R_n, R_n,up by the H-pile static engine on the soil profile (sent to the abutment calculator)
  iabGeoTop: 0,             // depth below the bottom of the cap with no side resistance (pre-bored hole / sleeve), ft
  iabLpile: 0,              // PDA-IAB2 (2026-10-21): designed pile length below the cap (ft; from the abutment's integral.Lpile); 0 = not entered
  // Simplified-Method boundary-condition attestations (§3.10.11.1)
  iabBridgeLength: 0,       // total bridge length (ft)
  iabBridgeMaterial: "steel", // "steel" (limit 140 ft) | "concrete" (limit 200 ft)
  iabAbutHeight: 0,         // abutment height deck→bottom of cap (ft), limit 15
  iabGradeDiff: 0,          // profile grade difference between abutments (% of length), limit 5
  iabCurveAngle: 0,         // horizontal curvature subtended central angle (deg), limit 5
  iabParallel: true,        // straight bridge or parallel straight beams
  iabParallelAbut: true,    // parallel abutments and piers
  iabUwingwalls: true,      // parallel U-wingwalls
  iabBedrockBelow: true,    // top of bedrock below established pile tip
  iabNotScour: true,        // abutments not scour-susceptible (Simplified requires this true)
  // --- Tier 2: site-specific δT-driven p-y check (MassDOT derivation for your conditions) ---
  iabTier2: false,          // enable the live displacement-controlled check
  iabDeltaSource: "compute", // "compute" (from bridge length & ΔT) | "direct"
  iabDeltaT: 0.5,           // thermal head displacement δT (in) when direct
  iabTempRange: 150,        // uniform temperature range ΔT (°F) for compute (steel default)
  iabAlpha: 6.5e-6,         // thermal expansion coeff (/°F): steel 6.5e-6, concrete 6.0e-6
  iabScourDepth: 0,         // exposed/scour (or peat) depth (ft); >0 drops θi and adds unbraced length
  // PDA-D2 (2026-10-20): scour column per MassDOT 3.10.11.3 (optional saved fields; missing -> these defaults)
  iabEmbed: 24,
  iabSpacing: 0,            // PDA-IS: IAB pile spacing c/c (ft); 0 = not checked
  iabDetailRule: "auto",    // PDA-IS: "auto" | "massdot" | "ridot" | "ctdot"             // PDA-D13: pile embedment into the cap (in); MassDOT 3.10.10.3 requires 2 ft
  iabKb: 1.2,               // K of the scour column (Table C4.6.2.5-1: head rotation fixed in the cap, translation free)
  iabScourCheck: 0,         // scour check flood depth below the cap (ft); 0 = check-flood axial check not made
  iabCheckGammaLL: 0.5,     // gamma_LL at the check flood (Extreme Event II; MassDOT 3.2.10.5: 1.0 critical / essential)
  iabMoments_ext: 0,        // optional external moment override (kip·ft) if not using the solver
  iabNlSoilSource: "layered", // Tier-2 nonlinear soil: "layered" (project workspace) | "massdot" (idealized single type)
  // Pile orientation / skew-coupling for Tier-2 bending:
  //   "weak"    = δT acts purely about the weak axis (CTDOT: weak axis aligned to bridge longitudinal)
  //   "biaxial" = δT resolved by skew into weak + strong components (MassDOT: webs along abutment)
  //   "strong"  = δT acts purely about the strong axis (bounding check)
  iabOrient: "weak",
  iabThetaWeak: 1.75,       // inelastic rotation factor on the weak-axis interaction term
  iabThetaStrong: 1.0,      // inelastic rotation factor on the strong-axis term (no credit)
  iabTier1Applicable: true, // whether the Simplified-Method tables apply (MassDOT yes, CTDOT no)
  iabAgencyPreset: "",      // last preset applied ("massdot" | "ctdot" | ""), for the differs-from-preset note
  // --- Driven steel H-pile inputs (only used when pileType==="hpile") ---
  // Custom section geometry (4 primitives; area & all section props derived, rectangular idealization, no fillets)
  hpD: 13.83,      // overall depth d (in)
  hpBf: 14.7,      // flange width bf (in)
  hpTf: 0.615,     // flange thickness tf (in)
  hpTw: 0.615,     // web thickness tw (in)
  hpFy: 50,        // steel yield strength Fy (ksi)
  hpGrade: "A572-50", // reference label only
  hpAxis: "strong",   // orientation of bending resistance driven into solver: "strong" (x-x) | "weak" (y-y)
  hpCapEmbed: 0,   // cap embedment depth below underside of cap (in) for fixity check
  hpCapEmbedK: 2.0, // fixity criterion multiplier × section depth (2×d nominal)
  // Structural resistance factors (Section 6, AASHTO 6.5.4.2). These now DRIVE the H-pile calc.
  // (Before hpPhiRev 2 the calc hardcoded 0.60/0.70/1.00/1.00/0.95/0.80 and a fixed geotech table,
  //  while these fields held unused placeholders 0.53 / 0.45 / 0.35 that only the report printed.)
  hpPhiC: 0.60,    // axial compression: 0.60 good driving, no pile tip; 0.50 severe driving with tip (6.5.4.2)
  hpPhiCcomb: 0.70, // axial term of combined axial+flexure, undamaged H-pile (6.5.4.2)
  hpPhiF: 1.00,    // flexure (6.5.4.2)
  hpPhiTy: 0.95,   // tension, yield on gross (6.5.4.2)
  hpPhiTu: 0.80,   // tension, fracture on net (6.5.4.2)
  hpPhiV: 1.00,    // shear (6.5.4.2)
  // Geotechnical resistance factors, driven pile static analysis (Table 10.5.5.2.3-1)
  hpPhiGeo: 0.30,  // sand/silt: SPT (Meyerhof) side + tip
  hpPhiGeoClay: 0.35, // clay: alpha-method side (Table 10.5.5.2.3-1)
  hpPhiTipClay: 0.35, // PDA-D4 (2026-10-20): clay tip 9Su with the alpha-method side, Table 10.5.5.2.3-1 (10th Ed.) 0.35; was 0.40 (F47)
  hpPhiUp: 0.25,   // uplift: SPT / alpha method
  hpDriveCond: "good", // "good" (phi_c 0.60) | "severe" (phi_c 0.50) | "static_generic" (custom / legacy)
  hpPhiRev: 2,     // migration marker for the H-pile phi defaults (see mergeSavedInputs)
  pdaRev: 11,          // PDA (2026-10-20): migration marker (mergeSavedInputs); 2 = part B, 3 = part C, 4 = PDA-H1 note, 5 = PDA-H2 note, 6 = PDA-M1 note, 7 = PDA-M4/M5 note, 8 = PDA-M3 note, 9 = PDA-M6 note (2026-11-07), 10 = PDLE / PDSL notes (2026-12-31)
  hpSptBasis: "N60",   // PDA-D5 (2026-10-20): SPT values entered as N60 (C_N applied, 10.4.6.2.4) | "N160"; saved projects without it: "N160"
  scourDepth: 0,       // PDA-D12 (2026-10-20): design scour depth below grade (ft); no side / bond / p-y resistance above it (10.7.3.6)
  hpSmallGroup: false, // apply Table 10.5.5.2.3-1 small-group 0.80 reduction on φ_stat
  // PDA-M1 (2026-10-20): resistance determination method (Table 10.5.5.2.3-1) and owner rule for R_ndr
  hpCb: 1.0,              // PDA-Cb: C_b for the strong-axis LTB (Module 04); helper moments hpCbMmax/MA/MB/MC (kip-ft) optional
  hpResMethod: "static", // "static" | "slt_dyn" | "slt" | "dyn100" | "dyn_qc" | "weap" | "gates" | "en"
  hpDriveOwner: "aashto", // "aashto" | "massdot" | "ridot" | "ctdot" (CTDOT adds the downdrag side resistance to R_ndr)
  hpScourBias: 1.0,       // bias on the static side resistance lost to scour (C10.7.3.6)
  hpPhiDa: 1.00,          // PDA-DR: phi_da, resistance during pile driving (6.5.4.2)
  hpSigDrC: 0,            // PDA-DR: max compressive driving stress from a wave equation analysis (ksi); 0 = not entered
  hpSigDrT: 0,            // PDA-DR: max tensile driving stress (ksi); 0 = not entered
  hpHammerR: 0,           // PDA-DR: max driving resistance the proposed hammer can achieve (kip); 0 = not entered
  hpSetupFactor: 1.0,     // PDA-DR: R_restrike / R_EOD (> 1 set-up, < 1 relaxation), 10.7.3.4
  hpMinPen: null,         // PDA-MP: { settle, defl, uplift, drag, scour, fixity, ee } depths below grade (ft) per 10.7.6; 0/blank = n/a
  hpGradeEl: null,        // PDA-MP: ground elevation (ft) for tip elevations; blank = depths only
  hpBlowCount: 0,         // PDA-BC: wave-equation blow count at the driving criterion (blows/in); 0 = not entered
  hpBlowLimit: 10,        // PDA-BC: limit (blows/in), C10.7.8 range 10-15
  hpRsDD: 0,              // nominal side resistance above the neutral plane (kip), CTDOT rule only  // Buckling / effective length for axial check
  hpK: 1.0,        // effective length factor (UNVERIFIED default; partially-embedded pile judgment)
  hpLu: 0,         // unbraced length for buckling (ft), 0 = soil-braced (no column buckling check)
  // hpBuckMethod RETIRED — superseded by the shared bklTab (davisson|deflmatch|pcrit).
  hpFu: 65,        // tensile strength Fu (ksi), A572-50 default
  hpCorrLoss: 0,   // F58 (O28): section loss per exposed face (in); 0 = none
  hpCorrTop: 0,    // F58: loss zone top, ft below the pile head
  hpCorrBot: 0,    // F58: loss zone bottom, ft below the pile head (0 = the pile toe)
  // ABPX2 (2026-10-20): rolled section designation ("" = custom geometry). When set and d, b_f, t_f, t_w equal the table row,
  // the tabulated AISC A, I, S, Z, r (HP_AISC) are used instead of the three-rectangle values.
  hpShape: "",
  // ABPX2: drag load per pile (kip) and its factor for structural strength (AASHTO LRFD 10th Ed. Table 3.4.1-1 note, 3.11.8;
  // 0.00 for geotechnical strength). Checked at the neutral plane: φc·P_o ≥ STL + γDR·DR (Strength cases; not Extreme Event).
  hpDR: 0,
  hpGammaDR: 1.10,
  // PDNP (2026-12-22): neutral plane and drag load (3.11.8, 10.7.3.7), optional saved fields, written only when set (missing = off):
  // hpNP ("off" | "show": information | "use": its DR in the structural check, and in R_ndr under the CTDOT rule); hpNPQd (nominal permanent
  // load at the pile head, kip; missing / 0 = largest drag load); hpNPTip (tip resistance mobilized, %; missing = 100, the deepest neutral
  // plane); hpNPzS (bottom of the settling soil, ft below grade; missing / 0 = to the toe); hpNPBias (bias on the static side resistance,
  // C10.7.3.3; missing = 1.0); hpNPRigid (the toe cannot move: neutral plane at the bottom of the settling soil)
  // PDHU (2026-12-22): H-pile group uplift (10.7.3.11), optional saved fields, written only when set (missing = off): hpGrpUpl (check on),
  // hpGrpTu (factored group uplift, kip; missing / 0 = n x T_u), hpGrpGam ("eff": the layer gamma as entered | "sub": gamma - 62.4 pcf)
  // PDMG, PDHW (2026-12-24): optional saved fields, written only when set (missing = off): mpMarginal (micropile, 20 % lower table phi, 10.5.5.2.5),
  // hpSelfWt (H-pile weight in the axial demand on the soil)
  // materials
  fc: 4000,
  fcGrout: 4000,
  fyb: 75,
  fub: 100,
  fyc: 80,
  E: 29000,
  // loads
  STL: 86,
  SVL: 60,
  Plat: 6,
  // geo
  OD: 7,
  // Bond-zone drilled-hole diameter. Off = d_h follows the casing OD (legacy
  // behaviour, so older saved projects load unchanged).
  dhBondSeparate: false,
  dhBond: null,
  beta: 2.5,
  betaUnit: "ksf",
  mpType: "A",
  betaSource: null,
  phiPresetNote: null,
  phiGeo: 0.70,
  LbProvided: 27,
  // longitudinal geometry (ft)
  Lcased: 15,
  Lplunge: 3,
  capEmbed: 6,
  capEmbedK: 2.0,
  // structural axial
  tc: 0.453,
  corr: 0.0625,
  Ab: 0.79,
  phiCC: 0.75,
  phiCU: 0.75,
  // lateral
  Mmax: 17.5,
  lateralSource: "py",
  // nonlinear p-y solver settings
  pyEIBasis: "composite",
  pyEIvar: true,
  loadCases: null,
  activeCase: 0,
  // Two-table group load model: shared load LOCATIONS (Table 1) + per-case MAGNITUDES
  // (Table 2). loadPoints: [{id,name,x,y,z}]. groupCases: [{id,name,type,mags:{[ptId]:{P,Vx,Vy,Mx,My}}}].
  // Null until the user opts in; falls back to the legacy single capLoads set for migration.
  loadPoints: null,
  groupCases: null,
  deflLimit: 1.0,
  pyMhead: 0,
  pyKrot: 0,
  pyCurveDepth: 0,
  pyCyclic: false,
  pyPM: 1.0,
  pyYM: 1.0,
  pyNodes: 120,
  // F25 (O37): large head-deflection WARNING when |y0| > pyDeflWarnD x D (0 = off; absent -> 0.25)
  pyDeflWarnD: 0.25,
  // flexure
  phiF: 1.00,
  // combined
  K: 1.0,
  Lc: 1.0,
  phiC: 0.80,
  // bearing/punching (cap geom)
  de1: 1.833,
  de2: 1.083,
  he1: 1.0,
  he2: 1.0,
  t1: 2.667,
  t2: 2.833,
  capBar: 0.75,
  cover: 2.0,
  phiB: 0.70,
  phiV: 0.90,
  phiVpunch: 0.90, // concrete punching shear (5.5.4.2); separate from steel phiV
  // tests
  AbVerf: 2.25,
  AbProof: 1.56,
  // tension / uplift
  Tu: 0,
  phiUp: 0.60,   // PDA-D10 (2026-10-20): tension load test, Tables 10.5.5.2.5-1 / 10.5.5.2.3-1 (as phiGeo 0.70 assumes a load test); was 0.50
  phiT: 0.80,   // PDA-D3 (2026-10-20): Table 10.5.5.2.5-2 (phi_TC = phi_TU = 0.80, 10.9.3.10.1); was 0.90
  // F42 (O2): casing threaded-joint tension efficiency, % of the casing tensile capacity
  // (0 = casing neglected in tension, FHWA NHI-05-039); old projects without it get 0
  casingJointTenEff: 0,
  // CFST composite (Art. 6.9.6)
  cfstEnable: false,
  cfstUseCorrosion: true,
  cfstPdl: 0,
  cfstNh: 30,
  cfstScour: 0,
  cfstK: 1.2,
  cfstPhiC: 0.90,
  // buckling (unsupported length)
  bucklingEnable: false,
  LuFree: 0,
  LfBuckle: 5,
  Kb: 2.1,
  bklLfOverride: false,
  // Buckling method tab: "davisson" | "deflmatch" | "pcrit".
  // The SELECTED tab governs the status chip, dashboard, and report.
  // Supersedes hpBuckMethod (which had only kfactor|pcrit and no fixity depth).
  bklTab: "davisson",
  // Nonlinear P-crit ramp cap = bklCapMult x Fy*A. Runtime bound only; the ramp's
  // real endpoint is non-convergence. See the cap-multiplier note in the panel.
  bklCapMult: 10,
  // when false, Lf auto-uses the governing (longer) fixity depth
  // LPILE deflection-matched fixity (final-design basis). Filled from import or manually.
  bklUseLpile: false,
  bklLpileDefl: 0,
  bklLpileV: 0,
  bklLpileM: 0,
  // solver
  solverFree: 3,
  solverSoil: "cohesionless",
  solverNh: 60,
  solverKh: 150,
  solverLembed: 30,
  solverHead: "free",
  solverGWT: "above",
  solverVarEI: false,
  solverLayered: false,
  soilLayers: [{
    topDepth: 0,
    type: "sand",
    nh: 60,
    kh: 150,
    gamma: 120,
    phi: 32,
    k: 90,
    su: 1000,
    eps50: 0.02
  }],
  // group effects
  groupEnable: false,
  groupNrows: 3, groupNcols: 3,
  groupSpacingDia: 3.0,
  capPz: 0, capVx: 0, capVy: 0, capMx: 0, capMy: 0, capH: 0, capLx: 0, capLy: 0,
  capLoads: null,
  capIncludeWeight: false, capL: 0, capW: 0, capThk: 0, capGamma: 150, capSoilSurcharge: 0,
  // Stem wall on top of the pile cap (rectangular). Self-weight auto-applied at cap top.
  stemEnable: false, stemWx: 0, stemWy: 0, stemH: 0, stemX: 0, stemY: 0,
  // Dead-load factor applied to cap + stem self-weight in the distribution (AASHTO LRFD γDC max = 1.25)
  dlFactor: 1.25,
  capCx: 0, capCy: 0,
  groupPiles: null, groupSelPile: 0, loadFromGroup: false, capEdgeMin: 0,
  groupSpacingIn: 0,
  groupEtaOverride: false, groupEta: 1.0,
  // F29: AASHTO LRFD 10th Ed. Table 10.7.2.4-1 for new projects ("rollins" = legacy curve;
  // a saved project keeps its saved source, one with none saved loads as "rollins").
  groupPmSource: "aashto",
  groupPmAuto: false,   // F29: "Apply group p-multipliers automatically (per row)"
  groupPmMod: 1.0,      // F29: user modifier on the row f_m when the toggle is on
  // project metadata
  // F59: blank title block for NEW projects (was "Project Name" / "Job No." / "ABC" / "XYZ" /
  // "Drilled micropile design for platform piers"). Saved projects keep their saved values.
  projName: "",
  projNum: "",
  projBy: "",
  projChk: "",
  projSubject: "",
  // F59: optional title-block fields, printed in the report header ("" = not shown; Date "" = today)
  projClient: "",
  projDate: ""
};

