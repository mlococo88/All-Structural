/* apps/pile-designer/engine/hpile.js — driven H-pile: section, slender elements, flexure, geotechnical axial resistance, driving methods, neutral plane. */
/* Driven steel H-pile section properties from 4 primitive dimensions.
   Rectangular idealization (no fillets) — derived area/I/S run ~1-1.5% conservative on the
   strong axis vs published rolled-section values (verified against HP14x89). Doubly symmetric.
   in: { d, bf, tf, tw } (inches), Fy (ksi), E (ksi)
   out: geometry, section moduli, radii, compactness ratios + AASHTO λ limits (both axes). */
/* Nominal pile width (in) for any geometry that scales with "pile diameter":
   group spacing given in diameters, group efficiency, block-failure perimeter,
   and the cap-embedment head-fixity screen.
   Micropile -> casing OD. H-pile -> the section dimension in the bending plane
   (d for strong-axis, bf for weak-axis) -- an H-pile has no casing, and reading
   I.OD for one silently substitutes a phantom micropile dimension. */
function pileWidth(I) {
  if (I.pileType === "hpile") {
    const hpx = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
    return (I.hpAxis !== "weak") ? hpx.d : hpx.bf;
  }
  return I.OD;
}

/* ABPX2 (2026-10-20): rolled HP shapes, AISC Steel Construction Manual 15th Ed. shape database (as in Section Property
   Calculator.html): [A (in²), d, b_f, t_f, t_w (in), I_x (in⁴), Z_x, S_x (in³), r_x (in), I_y (in⁴), Z_y, S_y (in³), r_y (in),
   h/t_w (AISC; h = clear web height less the fillets, the web b of Table 6.9.4.2.1-1; HPAE, 2026-10-20)].
   PD-2 (2026-12-13): index 13 held the AISC warping statical moment W_no (in²) instead of h/t_w; it now holds the AISC
   Shapes Database h/t_w (the same column as the HP rows of Section Property Calculator.html / Steel Beam Design and
   abutment_calculator.html HP_SHAPES). Duplicated data (CLAUDE.md §3). */
const HP_AISC = {
  "HP8X36":[10.6,8.02,8.16,0.445,0.445,119,33.6,29.8,3.36,40.3,15.2,9.88,1.95,14.2], "HP10X42":[12.4,9.7,10.1,0.42,0.415,210,48.3,43.4,4.13,71.7,21.8,14.2,2.41,18.9],
  "HP10X57":[16.7,9.99,10.2,0.565,0.565,294,66.5,58.8,4.18,101,30.3,19.7,2.45,13.9], "HP12X53":[15.5,11.8,12,0.435,0.435,393,74,66.7,5.03,127,32.2,21.1,2.86,22.3],
  "HP12X63":[18.4,11.9,12.1,0.515,0.515,472,88.3,79.1,5.06,153,38.7,25.3,2.88,18.9], "HP12X74":[21.8,12.1,12.2,0.61,0.605,569,105,93.8,5.11,186,46.6,30.4,2.92,16.1],
  "HP12X84":[24.6,12.3,12.3,0.685,0.685,650,120,106,5.14,213,53.2,34.6,2.94,14.2], "HP12X89":[25.9,12.4,12.3,0.72,0.72,693,127,112,5.17,224,56,36.4,2.94,13.6],
  "HP14X73":[21.4,13.6,14.6,0.505,0.505,729,118,107,5.84,261,54.6,35.8,3.49,22.6], "HP14X89":[26.1,13.8,14.7,0.615,0.615,904,146,131,5.88,326,67.7,44.3,3.53,18.5],
  "HP14X102":[30.1,14,14.8,0.705,0.705,1050,169,150,5.92,380,78.8,51.4,3.56,16.2], "HP14X117":[34.4,14.2,14.9,0.805,0.805,1220,194,172,5.96,443,91.4,59.5,3.59,14.2],
  "HP16X88":[25.8,15.3,15.7,0.54,0.54,1110,161,145,6.56,349,68.2,44.5,3.68,22], "HP16X101":[29.9,15.5,15.8,0.625,0.625,1300,187,168,6.59,412,80.1,52.2,3.71,19],
  "HP16X121":[35.8,15.8,15.9,0.75,0.75,1590,226,201,6.66,504,97.6,63.4,3.75,15.9], "HP16X141":[41.7,16,16,0.875,0.875,1870,264,234,6.7,599,116,74.9,3.79,13.6],
  "HP16X162":[47.7,16.3,16.1,1,1,2190,306,269,6.78,697,134,86.6,3.82,11.9], "HP16X183":[54.1,16.5,16.3,1.13,1.13,2510,349,304,6.81,818,156,100,3.89,10.5],
  "HP18X135":[39.9,17.5,17.8,0.75,0.75,2200,281,251,7.43,706,122,79.3,4.21,18.2], "HP18X157":[46.2,17.7,17.9,0.87,0.87,2570,327,290,7.46,833,143,93.1,4.25,15.6],
  "HP18X181":[53.2,18,18,1,1,3020,379,336,7.53,974,167,108,4.28,13.6], "HP18X204":[60.2,18.3,18.1,1.13,1.13,3480,433,380,7.6,1120,191,124,4.31,12.1]};
// the table row of shape when d, b_f, t_f, t_w are exactly its dimensions (else null: an edited or corroded section is computed)
function hpAiscRow(shape, d, bf, tf, tw) {
  const T = shape && HP_AISC[shape];
  return (T && Math.abs(T[1] - d) < 1e-9 && Math.abs(T[2] - bf) < 1e-9 && Math.abs(T[3] - tf) < 1e-9 && Math.abs(T[4] - tw) < 1e-9) ? T : null;
}
function hpileSection({ d, bf, tf, tw, Fy, E, shape }) {
  E = E || 29000;
  const hw = d - 2 * tf;                    // clear web height between flanges
  const A = 2 * bf * tf + hw * tw;          // gross area (rectangular idealization)
  // Strong axis x-x (depth d in plane of bending)
  const df = d / 2 - tf / 2;
  const Ix = 2 * ((bf * Math.pow(tf, 3)) / 12 + bf * tf * df * df) + (tw * Math.pow(hw, 3)) / 12;
  const Sx = Ix / (d / 2);
  const rx = Math.sqrt(Ix / A);
  const Zx = bf * tf * (d - tf) + (tw * hw * hw) / 4;
  // Weak axis y-y
  const Iy = 2 * ((tf * Math.pow(bf, 3)) / 12) + (hw * Math.pow(tw, 3)) / 12;
  const Sy = Iy / (bf / 2);
  const ry = Math.sqrt(Iy / A);
  const Zy = (tf * bf * bf) / 2 + (hw * tw * tw) / 4;
  // Compactness slenderness (AASHTO/AISC): flange half-width/tf, web clear-height/tw
  const flange_bt = (bf / 2) / tf;
  const web_htw = hw / tw;
  const sqEFy = Math.sqrt(E / Fy);
  // λ limits for the classification shown (AISC 360 Tables B4.1a/b); the resistances use the AASHTO limits in hpMn / hpPn.
  // Flexural compact/noncompact (AISC Table B4.1b analogues): flange λp=0.38√(E/Fy),
  // λr=1.0√(E/Fy); web λp=3.76√(E/Fy), λr=5.70√(E/Fy). Compression λr (B4.1a): flange 0.56, web 1.49.
  const lim = {
    flange_lp_flex: 0.38 * sqEFy, flange_lr_flex: 1.0 * sqEFy,
    web_lp_flex: 3.76 * sqEFy, web_lr_flex: 5.70 * sqEFy,
    flange_lr_comp: 0.56 * sqEFy, web_lr_comp: 1.49 * sqEFy
  };
  // Classification (flexure): compact if ≤ λp, noncompact if ≤ λr, else slender
  const classFlex = (lam, lp, lr) => lam <= lp ? "compact" : (lam <= lr ? "noncompact" : "slender");
  const flangeFlexClass = classFlex(flange_bt, lim.flange_lp_flex, lim.flange_lr_flex);
  const webFlexClass = classFlex(web_htw, lim.web_lp_flex, lim.web_lr_flex);
  // Compression element check: nonslender if ≤ λr_comp
  const flangeCompSlender = flange_bt > lim.flange_lr_comp;
  const webCompSlender = web_htw > lim.web_lr_comp;
  const out = {
    d, bf, tf, tw, hw, A, Fy, E,
    Ix, Sx, rx, Zx, Iy, Sy, ry, Zy,
    flange_bt, web_htw, lim,
    flangeFlexClass, webFlexClass, flangeCompSlender, webCompSlender
  };
  // ABPX2: a rolled shape at its table dimensions takes the tabulated AISC A, I, S, Z, r (fillets included); the computed
  // three-rectangle values are kept as calc (display). The element slenderness ratios stay geometric.
  const T = hpAiscRow(shape, d, bf, tf, tw);
  if (T) Object.assign(out, { tab: shape, calc: { A, Ix, Sx, rx, Zx, Iy, Sy, ry, Zy },
    A: T[0], Ix: T[5], Zx: T[6], Sx: T[7], rx: T[8], Iy: T[9], Zy: T[10], Sy: T[11], ry: T[12],
    web_htw: T[13] });   // HPAE: the AISC web h/t_w (h less the fillets) for the slender-element check
  return out;
}
/* F58 (O28, 2026-10-12): H-pile section loss (corrosion), optional.
   delta = I.hpCorrLoss, the loss per exposed face (in); 0 / blank = none (the default: every result
   is then computed from the nominal section exactly as before). Rule: every exposed steel face loses
   delta -- both faces of each flange, both faces of the web and the flange tips -- so
     d' = d - 2 delta,  b_f' = b_f - 2 delta,  t_f' = t_f - 2 delta,  t_w' = t_w - 2 delta
   (the flange centroid stays at (d - t_f)/2; the clear web h_w' = d' - 2 t_f' grows by 2 delta).
   Basis: AASHTO LRFD 10th Ed. Art. 10.7.5 (corrosion and deterioration of driven piles: consider the
   effect; the loss itself comes from the geotechnical / corrosion report); FHWA
   GEC 12 (FHWA-NHI-16-009) for corrosion allowances on steel piles (verify the section).
   Zone: I.hpCorrTop to I.hpCorrBot, ft below the pile head (bottom 0 / blank = the pile toe, so the
   default zone is the full length). The structural checks are not depth-specific, so the corroded
   section is used for every H-pile structural RESISTANCE (03 axial and local buckling, 04 flexure,
   05 combined, 07 shear, 09 tension, Module 10 column A, r and P_o) whenever the zone overlaps the
   pile (conservative). The analysis STIFFNESS stays nominal: p-y EI, Davisson EI, the LPILE
   deflection match and the P_cr ramp; the geotechnical box and group widths stay nominal too. */
function hpCorrInfo(I) {
  const loss = (typeof I.hpCorrLoss === "number" && isFinite(I.hpCorrLoss) && I.hpCorrLoss > 0) ? I.hpCorrLoss : 0;
  if (!(loss > 0)) return null;
  const L = Math.max(I.solverLembed || 30, 1) + (I.solverFree || 0); // pile head to toe (ft)
  const top = (typeof I.hpCorrTop === "number" && isFinite(I.hpCorrTop) && I.hpCorrTop > 0) ? I.hpCorrTop : 0;
  const bot = (typeof I.hpCorrBot === "number" && isFinite(I.hpCorrBot) && I.hpCorrBot > 0) ? Math.min(I.hpCorrBot, L) : L;
  const applied = bot > top;
  return { loss, top, bot, L, applied, toToe: !(I.hpCorrBot > 0) || I.hpCorrBot >= L,
    d: I.hpD - 2 * loss, bf: I.hpBf - 2 * loss, tf: I.hpTf - 2 * loss, tw: I.hpTw - 2 * loss };
}
/* F61 (O61, 2026-10-12): the slender-element effective area A_eff of an H-pile section, one function for the braced path
   (Module 03) and the column check (Module 10).
   HPAE (2026-10-20): the full unified effective-width method of AASHTO LRFD 10th Ed. Art. 6.9.4.2.2 (verified against the
   10th Ed. text, pp. 6-141 to 6-145), as the abutment calculator's pile structural check. Before: the first-pass
   b_e = (λ_r/λ)·b for λ > λ_r, A_eff ≥ 0.5 A_g.
     element slender at the member stress F_cr when b/t > λ_r·√(F_y/F_cr)                         (6.9.4.2.2b-1)
     F_el = (c_2·λ_r/(b/t))²·F_y                                                                   (6.9.4.2.2b-4)
     b_e = b·[(1 − c_1·√(F_el/F_cr))·√(F_el/F_cr) − c_3]                                          (6.9.4.2.2b-2)
     A_eff = A_g − Σ(b − b_e)·t  (rolled section)                                                  (6.9.4.2.2a-3)
   Table 6.9.4.2.1-1: flange b = b_f/2, λ_r = 0.56√(E/F_y); web b = h, λ_r = 1.49√(E/F_y).
   Table 6.9.4.2.2b-1: flange (supported along one edge) c_1 = 0.22, c_2 = 1.49, c_3 = 0; rolled I web c_1 = 0.18,
   c_2 = 1.31, c_3 = 0. Four half-flanges. F_cr = F_y (default) for the soil-braced pile (P_n = P_o = F_y·A_eff);
   a column takes F_cr = P_cr/A_g (6.9.4.2.2a-2), see hpColPn. */
function hpileAeff(hp, Es, Fy, Fcr) {
  const sqEFy = Math.sqrt(Es / Fy);
  const flange_lr_comp = 0.56 * sqEFy;
  const web_lr_comp = 1.49 * sqEFy;
  const F = (typeof Fcr === "number" && isFinite(Fcr) && Fcr > 0) ? Math.min(Fcr, Fy) : Fy;
  const kF = Math.sqrt(Fy / F);
  const flangeSlender = hp.flange_bt > flange_lr_comp * kF;
  const webSlender = hp.web_htw > web_lr_comp * kF;
  const anySlender = flangeSlender || webSlender;
  const Ag = hp.A;
  const be = (b, bt, lr, c1, c2, c3) => { const Fel = Math.pow(c2 * lr / bt, 2) * Fy, r = Math.sqrt(Fel / F);
    return { b, bt, lr, c1, c2, c3, Fel, r, be: b * ((1 - c1 * r) * r - c3) }; };
  const fl = flangeSlender ? be(hp.bf / 2, hp.flange_bt, flange_lr_comp, 0.22, 1.49, 0) : null;
  const hW = hp.web_htw * hp.tw;
  const wb = webSlender ? be(hW, hp.web_htw, web_lr_comp, 0.18, 1.31, 0) : null;
  let Aeff = Ag;
  if (anySlender) Aeff = Ag - (fl ? 4 * (fl.b - fl.be) * hp.tf : 0) - (wb ? (wb.b - wb.be) * hp.tw : 0);
  return { Aeff, sqEFy, flange_lr_comp, web_lr_comp, flangeSlender, webSlender, anySlender, Fcr: F, fl, wb, hW };
}
/* HPAE: nominal axial resistance of an H-pile column with slender elements (6.9.4.2.2a): P_cr from Eq. 6.9.4.1.1-1/-2 with
   P_o = F_y·A_g; F_cr = P_cr/A_g; P_n = F_cr·A_eff(F_cr). A nonslender section at F_cr: P_n = P_cr (unchanged). */
function hpColPn(hp, Es, Fy, Pe) {
  const Pog = Fy * hp.A, ratio = (Pe > 0 && isFinite(Pe)) ? Pog / Pe : 0;
  const Pcr = ratio <= 2.25 ? Math.pow(0.658, ratio) * Pog : 0.877 * Pe;
  const Fcr = Pcr / hp.A, ae = hpileAeff(hp, Es, Fy, Fcr);
  return { Pog, ratio, Pcr, Fcr, Aeff: ae.Aeff, ae, Pn: ae.anySlender ? Fcr * ae.Aeff : Pcr, inelastic: ratio <= 2.25 };
}
/* PDA-D6 (2026-10-20): nominal flexural resistance of a rolled H-section, AASHTO LRFD 10th Ed.
   Weak axis (6.12.2.2.1): M_n = min(M_p, FLB); M_p = F_y Z_y <= 1.6 F_y S_y (Eq. 6.12.2.2.1b-1); FLB with
   lambda_f = b_f / 2t_f, lambda_pf = 0.38 sqrt(E/F_y), lambda_rf = 1.0 sqrt(E/F_y) (Eqs. 6.12.2.2.1c-1 to -5).
   Strong axis (6.12.2.2.1a -> 6.10; Appendix A6, noncomposite, compact web): R_pc = M_p / M_yc when
   2D_cp/t_w <= lambda_pw(Dcp) (Eqs. A6.2.1-1 to -6; doubly symmetric D_cp = D_c = D/2, R_h = 1); FLB (Eqs. A6.3.2-1 to -5,
   rolled: k_c = 0.76, F_yr = 0.7 F_y); LTB over L_b (Eqs. A6.3.3.1-1 to -6, A6.3.3.2-1, r_t by Eq. 6.10.8.2.3b-3,
   C_b as given). A noncompact web (not the case for rolled HP shapes) is taken at R_pc = 1.0 (A6.2.2 not coded).
   Moments in kip-in. compact = every element compact for flexure (A6.2.1, A6.3.2 / 6.12.2.2.1c), the condition
   for Eqs. 6.9.2.2.1-1 / -2. */
/* PDA-Cb (2026-10-20): C_b by AASHTO LRFD 10th Ed. Eq. 6.10.8.2.3b-1, C_b = 12.5 M_max / (2.5 M_max + 3 M_A + 4 M_B + 3 M_C),
   absolute moments entered by the engineer (hpCbMmax, hpCbMA, hpCbMB, hpCbMC). Doubly symmetric H-section: no R_m.
   Returns null until all four are entered; the value is used only after "apply" copies it into hpCb (as index.html). */
function hpCbCalc(I) {
  const n = v => (v === "" || v == null || !isFinite(+v)) ? null : Math.abs(+v);
  const Mmax = n(I.hpCbMmax), MA = n(I.hpCbMA), MB = n(I.hpCbMB), MC = n(I.hpCbMC);
  if (Mmax == null || MA == null || MB == null || MC == null || !(Mmax > 0)) return null;
  if (Math.max(MA, MB, MC) > Mmax * (1 + 1e-9)) return { ok: false, why: "M_max must be the largest of M_max, M_A, M_B, M_C." };
  const Cb = 12.5 * Mmax / (2.5 * Mmax + 3 * MA + 4 * MB + 3 * MC);
  const g = v => +(+v).toPrecision(4);
  return { ok: true, Cb: +Cb.toFixed(3), txt: "Cb = 12.5·Mmax/(2.5·Mmax + 3·MA + 4·MB + 3·MC) = 12.5×" + g(Mmax) + "/(2.5×" + g(Mmax) + " + 3×" + g(MA) + " + 4×" + g(MB) + " + 3×" + g(MC) + ") = " + Cb.toFixed(3) + " (Eq. 6.10.8.2.3b-1)." };
}
function hpMnAASHTO(sec, E, Fy, axis, Lb_in, Cb) {
  const sq = Math.sqrt(E / Fy), lf = sec.bf / (2 * sec.tf), lpf = 0.38 * sq, D = sec.d - 2 * sec.tf;
  const Dc = D / 2, awc = 2 * Dc * sec.tw / (sec.bf * sec.tf);
  const crw = Math.min(Math.max(3.1 + 5.0 / awc, 4.6), 5.7), lrw = crw * sq;
  const MyX = Fy * sec.Sx, MpX = Fy * sec.Zx;
  const lpw = Math.min(sq / Math.pow(0.54 * MpX / MyX - 0.09, 2), lrw);
  const webCompact = D / sec.tw <= lpw;
  const compact = webCompact && lf <= lpf;
  if (axis === "weak") {
    const Mp_raw = Fy * sec.Zy, Mp_cap = 1.6 * Fy * sec.Sy, Mp = Math.min(Mp_raw, Mp_cap), lrf = 1.0 * sq;
    let Mflb = Mp, flb = "compact";
    if (lf > lpf && lf <= lrf) { Mflb = Mp - (Mp - 0.7 * Fy * sec.Sy) * (lf - lpf) / (lrf - lpf); flb = "noncompact"; }
    else if (lf > lrf) { Mflb = 0.69 * E * sec.Sy / (lf * lf); flb = "slender"; }
    return { axis: "weak", Mn: Math.min(Mp, Mflb), Mp, Mp_raw, Mp_cap, lf, lpf, lrf, Mflb, flb, compact, webCompact, D, Dtw: D / sec.tw, lpw, Fy, Sy: sec.Sy, Zy: sec.Zy };
  }
  const Rpc = webCompact ? MpX / MyX : 1.0, RM = Rpc * MyX;
  const Fyr = 0.7 * Fy, kc = 0.76, lrf = 0.95 * Math.sqrt(E * kc / Fyr);
  const Mflb = lf <= lpf ? RM : (1 - (1 - Fyr * sec.Sx / RM) * (lf - lpf) / (lrf - lpf)) * RM;
  let ltb = null, Mltb = RM;
  if (Lb_in > 0) {
    const rt = sec.bf / Math.sqrt(12 * (1 + Dc * sec.tw / (3 * sec.bf * sec.tf)));
    const J = D * Math.pow(sec.tw, 3) / 3 + 2 * (sec.bf * Math.pow(sec.tf, 3) / 3) * (1 - 0.63 * sec.tf / sec.bf);
    const h = sec.d - sec.tf, jsh = J / (sec.Sx * h), Lp = 1.1 * rt * sq;
    const Lr = 1.95 * rt * (E / Fyr) * Math.sqrt(jsh + Math.sqrt(jsh * jsh + 6.76 * Math.pow(Fyr / E, 2)));
    let Fe = null, zone;
    if (Lb_in <= Lp) { Mltb = RM; zone = "Lb<=Lp"; }
    else if (Lb_in <= Lr) { Mltb = Math.min(Cb * (1 - (1 - Fyr * sec.Sx / RM) * (Lb_in - Lp) / (Lr - Lp)) * RM, RM); zone = "inelastic"; }
    else { Fe = Cb * Math.PI * Math.PI * E / Math.pow(Lb_in / rt, 2) * Math.sqrt(1 + 0.078 * jsh * Math.pow(Lb_in / rt, 2)); Mltb = Math.min(Fe * sec.Sx, RM); zone = "elastic"; }
    ltb = { Lb: Lb_in, Cb, rt, J, h, jsh, Lp, Lr, Fe, zone, Mltb };
  }
  return { axis: "strong", Mn: Math.min(Mflb, Mltb), My: MyX, Mp: MpX, Rpc, RM, lf, lpf, lrf, Fyr, kc, Mflb, ltb, Mltb, compact, webCompact, D, Dtw: D / sec.tw, lpw, lrw, Fy, Sx: sec.Sx, Zx: sec.Zx };
}
/* PDA-D6: AASHTO LRFD 10th Ed. 6.9.2.2.1: Eqs. -1 / -2 only when every element is compact for flexure; otherwise Eq. -3. */
function hpInteract(PuPr, sumMuMr, compact) {
  if (!compact) return { branch: "-3", ratio: PuPr + sumMuMr };
  return PuPr < 0.2 ? { branch: "<0.2", ratio: PuPr / 2 + sumMuMr } : { branch: "\u22650.2", ratio: PuPr + (8 / 9) * sumMuMr };
}
const hpEqLbl = b => b === "-3" ? "Eq. 6.9.2.2.1-3" : b === "<0.2" ? "Eq. 6.9.2.2.1-1" : "Eq. 6.9.2.2.1-2";
// the H-pile section the structural resistances use: corroded when a loss zone applies, else nominal
function hpileSectionForChecks(I) {
  const c = hpCorrInfo(I);
  return (c && c.applied)
    ? hpileSection({ d: c.d, bf: c.bf, tf: c.tf, tw: c.tw, Fy: I.hpFy, E: I.E || 29000 })
    : hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
}

/* Driven H-pile geotechnical axial capacity — AASHTO LRFD 10th Ed (2024) static analysis.
   Cohesionless (sand/silt): Meyerhof SPT-method, H-pile (nondisplacement) side + tip.
     q_s = N60bar / 50            (Eq. 10.7.3.8.6g-3, ksf; nondisplacement/H-pile)
     q_p = 0.8 * N60 * Db / D <= qL   (Eq. 10.7.3.8.6g-1); qL = 8*N60 (sand) or 6*N60 (nonplastic silt)
   Cohesive (clay): alpha-method side + clay tip.
     q_s = alpha * Su            (Eq. 10.7.3.8.6b-1, ksf)
     q_p = 9 * Su                (Eq. 10.7.3.8.6e-1, ksf)
   H-pile geometry (C10.7.3.8.6b / C10.7.3.8.6f): box perimeter for side area, box area for tip.
     A_s(perimeter) = 2*(d + bf)/12  ft per ft depth ;  A_p(box) = (d*bf)/144  ft^2
   R_p = q_p*A_p (Eq. 10.7.3.8.6a-3) ; R_s = q_s*A_s (Eq. 10.7.3.8.6a-4).
   phi_stat from Table 10.5.5.2.3-1: sand SPT-method 0.30 ; clay alpha-method 0.35.
   Uplift phi_up: SPT 0.25, alpha 0.25. Small pile group: multiply phi by 0.80 (p.10-43).
   in:
     layers: [{ topDepth(ft), type:"sand"|"silt"|"clay", N60, Su(ksf), alpha }]
     d,bf (in) section box dims ; embedTop(ft): depth from grade to pile head (0 if at grade) ;
     embedLen(ft): embedded length below grade ; smallGroup(bool)
   out: per-layer side contributions, tip, nominal & factored R for compression and uplift. */
/* PDA-D5 (2026-10-20): SPT overburden correction, AASHTO LRFD 10th Ed. 10.4.6.2.4 (Eqs. 10.4.6.2.4-1 / -3):
   N1,60 = C_N N60, C_N = 0.77 log10(40 / s'v) (s'v in ksf), C_N <= 2.0. s'v at depth z below grade from the layer
   unit weights gamma (pcf, effective below the water table, as the p-y model uses them; missing -> 120 pcf), the top
   layer taken to grade. Used by the Meyerhof SPT method (Eqs. 10.7.3.8.6g-1 / -3 use N1,60). */
function sptSigmaV(sorted, z) {
  let s = 0;
  for (let i = 0; i < sorted.length; i++) {
    const top = i === 0 ? 0 : sorted[i].topDepth, bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : Infinity;
    const h = Math.min(bot, z) - top;
    if (h > 0) s += h * ((sorted[i].gamma > 0 ? sorted[i].gamma : 120) / 1000);
  }
  return s;   // ksf
}
function sptCN(sv) { return sv > 0 ? Math.max(Math.min(0.77 * Math.log10(40 / sv), 2.0), 0) : 2.0; }
function hpileGeoCapacity({ layers, d, bf, embedTop, embedLen, smallGroup, phiSand, phiClay, phiUp, phiTipClay, scour, nBasis }) {
  const boxPerim_ft = 2 * (d + bf) / 12;   // ft (box perimeter)
  const boxArea_ft2 = (d * bf) / 144;      // ft^2 (box tip area)
  const grpFac = smallGroup ? 0.80 : 1.0;  // small-group 20% reduction on phi
  // phi now comes from the H-pile inputs (hpPhiGeo / hpPhiGeoClay / hpPhiUp); the
  // fallbacks are the Table 10.5.5.2.3-1 values this table used to hardcode.
  const PHI = {
    sand_stat: phiSand != null ? phiSand : 0.30, clay_stat: phiClay != null ? phiClay : 0.35, // static, side+tip
    sand_up: phiUp != null ? phiUp : 0.25, clay_up: phiUp != null ? phiUp : 0.25,             // uplift (SPT / alpha)
    // F47 (O5): tip in clay, its own factor. PDA-D4 (2026-10-20): AASHTO LRFD 10th Ed. Table 10.5.5.2.3-1 has no
    // separate clay end-bearing row: "side resistance and end bearing, clay and mixed soils", alpha-method 0.35, so
    // the 9 S_u tip with the alpha-method side takes 0.35 (was 0.40 "verify").
    clay_tip: (phiTipClay != null && isFinite(phiTipClay)) ? phiTipClay : 0.35
  };
  const sorted = (layers || []).slice().sort((a, b) => a.topDepth - b.topDepth);
  const toe = embedTop + embedLen;         // depth (ft) to pile toe from grade
  // PDA-D12 (2026-10-20): design scour depth below grade (AASHTO LRFD 10th Ed. 10.7.3.6): the soil above it gives no
  // side resistance, and the tip penetration D_b is counted below it. 0 (default): unchanged.
  const zScour = Math.max(scour || 0, 0);
  const zSoilTop = Math.max(embedTop, zScour);
  // PDA-D5: "N60" -> N1,60 = C_N N60 (C_N at the mid-depth of each layer's contact length; at the toe for the tip);
  // "N160" -> the entered values are N1,60 (C_N = 1, the pre-PDA calculation).
  const nCorr = nBasis !== "N160";
  // integrate side resistance layer by layer over the embedded length only
  let Rs_comp = 0, Rs_up = 0;
  const rows = [];
  let phiSideNum_comp = 0, phiSideNum_up = 0; // Σ φ·Rs for a blended report factor
  for (let i = 0; i < sorted.length; i++) {
    const ly = sorted[i];
    const top = ly.topDepth;
    const bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : toe;
    // clip layer to embedded interval [embedTop, toe]; PDA-D12: below the scour depth
    const zTop = Math.max(top, zSoilTop);
    const zBot = Math.min(bot, toe);
    const h = zBot - zTop;                  // ft of pile side in this layer
    if (h <= 0) continue;
    const sType = ly.staticType || ((ly.type === "clay" || ly.type === "stiffclay") ? "clay" : "sand");
    const isClay = sType === "clay";
    let qs, spt = null;                     // ksf
    if (isClay) {
      const Su = ly.Su != null ? ly.Su : 0;
      const alpha = ly.alpha != null ? ly.alpha : 0.5;
      qs = alpha * Su;                      // Eq. 10.7.3.8.6b-1
    } else {
      const N60 = ly.N60 != null ? ly.N60 : 0;
      const zMid = (zTop + zBot) / 2, sv = sptSigmaV(sorted, zMid);   // PDA-D5
      // PDA-D5b (2026-10-20): C_N averaged over the layer's contact length in slices of at most 1 ft (midpoint rule),
      // so a thick layer is not represented by its mid-depth value alone. Before (part A): C_N at the mid-depth.
      let CN = 1, nSl = 0;
      if (nCorr) { nSl = Math.max(1, Math.ceil((zBot - zTop) / 1.0 - 1e-9)); let sC = 0; for (let k = 0; k < nSl; k++) sC += sptCN(sptSigmaV(sorted, zTop + (k + 0.5) * (zBot - zTop) / nSl)); CN = sC / nSl; }
      spt = { N: N60, zMid, sv, CN, CNmid: nCorr ? sptCN(sv) : 1, nSl, N160: CN * N60 };
      qs = spt.N160 / 50;                   // Eq. 10.7.3.8.6g-3 (nondisplacement H-pile), N1,60
    }
    const As = boxPerim_ft * h;             // ft^2 of side over this layer
    const Rs_layer = qs * As;               // kip (nominal)
    const phi_stat = isClay ? PHI.clay_stat : PHI.sand_stat;
    const phi_up = isClay ? PHI.clay_up : PHI.sand_up;
    Rs_comp += Rs_layer;
    Rs_up += Rs_layer;                       // same nominal side; uplift differs only via φ (per C10.5.5.2.3)
    phiSideNum_comp += grpFac * phi_stat * Rs_layer;
    phiSideNum_up += grpFac * phi_up * Rs_layer;
    rows.push({ i, type: sType, zTop, zBot, h, qs, As, Rs_layer, phi_stat, phi_up, spt });
  }
  // tip resistance from the layer containing the toe
  let toeLayer = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length; i++) {
    const top = sorted[i].topDepth;
    const bot = (i + 1 < sorted.length) ? sorted[i + 1].topDepth : toe + 1;
    if (toe >= top && toe < bot) { toeLayer = sorted[i]; break; }
  }
  let qp = 0, qL = null, Db = null, tipModel = "", tipSpt = null;
  const toeSType = toeLayer ? (toeLayer.staticType || ((toeLayer.type === "clay" || toeLayer.type === "stiffclay") ? "clay" : "sand")) : "sand";
  const tipIsClay = toeSType === "clay";
  if (toeLayer) {
    if (tipIsClay) {
      const Su = toeLayer.Su != null ? toeLayer.Su : 0;
      qp = 9 * Su;                          // Eq. 10.7.3.8.6e-1
      tipModel = "9·Su";
    } else {
      const N60 = toeLayer.N60 != null ? toeLayer.N60 : 0;
      // PDA-D5: N1,60 near the tip, C_N at the toe depth
      const svT = sptSigmaV(sorted, toe), CNt = nCorr ? sptCN(svT) : 1, N160t = CNt * N60;
      tipSpt = { N: N60, z: toe, sv: svT, CN: CNt, N160: N160t };
      // Db = penetration into the bearing (toe) stratum; PDA-D12: below the scour depth
      Db = Math.max(toe - Math.max(toeLayer.topDepth, embedTop, zScour), 0);
      const D_ft = Math.max(d, bf) / 12;    // pile width (ft) — use larger plan dim
      const qp_raw = 0.8 * N160t * Db / D_ft; // Eq. 10.7.3.8.6g-1 (ksf)
      qL = (toeSType === "silt" ? 6 : 8) * N160t; // limiting tip (ksf)
      qp = Math.min(qp_raw, qL);
      tipSpt.D = D_ft; tipSpt.qpRaw = qp_raw;
      tipModel = "0.8·N1,60·Db/D ≤ qL";
    }
  }
  const Rp = qp * boxArea_ft2;              // kip (nominal tip)
  const phi_tip_stat = grpFac * (tipIsClay ? PHI.clay_tip : PHI.sand_stat);   // F47 (O5); PDA-D4: clay tip 0.35 (Table 10.5.5.2.3-1, alpha-method)
  const phi_tip_up = 0;                     // tip not credited in uplift
  // Totals
  const Rn_comp = Rs_comp + Rp;
  const phiRn_comp = phiSideNum_comp + phi_tip_stat * Rp;
  const Rn_up = Rs_up;                       // uplift = side only (tip not credited in tension)
  const phiRn_up = phiSideNum_up;
  // blended effective φ (report only)
  const phiEff_comp = Rn_comp > 0 ? phiRn_comp / Rn_comp : 0;
  const phiEff_up = Rn_up > 0 ? phiRn_up / Rn_up : 0;
  return {
    boxPerim_ft, boxArea_ft2, grpFac, toe, embedTop, embedLen,
    rows, Rs_comp, Rp, qp, qL, Db, tipModel, tipIsClay, toeLayer, phi_tip_stat,
    zScour, nCorr, tipSpt,   // PDA-D12 / PDA-D5
    Rn_comp, phiRn_comp, phiEff_comp,
    Rn_up, phiRn_up, phiEff_up,
    PHI
  };
}

/* PDA-M1 (2026-10-20): driven-pile resistance determination methods, AASHTO LRFD 10th Ed. Table 10.5.5.2.3-1 (phi_dyn). */
const HP_DRIVE_METHODS = {
  static: { phi: null, label: "Static analysis only (\u03c6stat; no field method selected)" },
  slt_dyn: { phi: 0.80, label: "Static load test (\u2265 1 per site condition) + dynamic testing (\u2265 2 piles, \u2265 2 %)" },
  slt: { phi: 0.75, label: "Static load test (\u2265 1 per site condition), no dynamic testing" },
  dyn100: { phi: 0.75, label: "Dynamic testing with signal matching on 100 % of production piles" },
  dyn_qc: { phi: 0.65, label: "Dynamic testing with signal matching, QC by dynamic testing (\u2265 2 piles per site condition, \u2265 2 %)" },
  weap: { phi: 0.50, label: "Wave equation analysis, field confirmation of hammer performance" },
  gates: { phi: 0.40, label: "FHWA-modified Gates dynamic formula (EOD only)" },
  en: { phi: 0.10, label: "Engineering News formula (EOD only)" }
};
/* PDNP (2026-12-22): neutral plane and drag load of a driven H-pile, AASHTO LRFD 10th Ed. Arts. 3.11.8, 10.7.1.6.2 and 10.7.3.7,
   optional (I.hpNP: "off" | "show" | "use"; missing = off). Simplified form of the neutral plane method: force equilibrium with the side
   resistance fully mobilized above and below (C3.11.8 notes that this is less accurate than a t-z / q-z analysis, which this tool does
   not run). With S(z) = bias x sum of q_s p dz from the top of the soil contact to z (Module 01 unit side resistances, 10.7.1.6.2; all
   layers, no scour removed):
     load      Q(z) = Q_d + S(z)               Q_d = nominal (unfactored) permanent load at the head
     resistance R(z) = [S(toe) - S(z)] + t R_p  t = part of the tip resistance mobilized (1.0 = the toe does not yield: deepest neutral plane)
     neutral plane: Q = R (C10.7.2.3.1) -> S(z) = [S(toe) + t R_p - Q_d]/2, kept between the top and the toe.
   zSettle > 0: no drag below the settling soil, the neutral plane is not deeper than it. rigid: the toe cannot move (rock, very dense soil;
   10.7.3.7): the neutral plane is at the bottom of the settling soil (or the toe). DR = S(neutral plane). */
function hpNeutralPlane({ rows, top, toe, perim, Rp, Qd, t, zSettle, bias, rigid, clayTau }) {
  const b = bias > 0 ? bias : 1, tm = Math.min(Math.max(t, 0), 1), R0 = rows.filter(r => r.h > 0);
  const S = z => R0.reduce((q, r) => q + b * r.qs * perim * Math.max(Math.min(z, r.zBot) - r.zTop, 0), 0);
  const Rs = S(toe), Rt = tm * Rp, Q0 = Math.max(Qd || 0, 0), Sreq = (Rs + Rt - Q0) / 2;
  const zLim = zSettle > 0 ? Math.min(Math.max(zSettle, top), toe) : toe;
  let zEq;
  if (Sreq <= 0) zEq = top; else if (Sreq >= Rs) zEq = toe;
  else { zEq = toe; let acc = 0; for (const r of R0) { const q = b * r.qs * perim, dS = q * r.h; if (acc + dS >= Sreq && q > 0) { zEq = r.zTop + (Sreq - acc) / q; break; } acc += dS; } }
  const z = rigid ? zLim : Math.min(zEq, zLim), DR = S(z), lay = R0.findIndex(r => z <= r.zBot + 1e-9);
  const pts = [...new Set([top, ...R0.map(r => r.zBot), z, toe])].sort((x, y) => x - y).map(q => ({ z: q, Q: Q0 + S(q), R: Rs - S(q) + Rt, np: Math.abs(q - z) < 1e-9 }));
  return { z, zEq, zLim, limited: !rigid && zEq > zLim + 1e-9, rigid: !!rigid, zSettle: zSettle > 0 ? zSettle : 0, top, toe, Qd: Q0, t: tm, Rp, Rt, Rs, Sreq, bias: b, perim, DR, Q: Q0 + DR, Rbelow: Rs - DR + Rt,
    over: Q0 >= Rs + Rt, layer: lay >= 0 ? R0[lay].i + 1 : null, layerType: lay >= 0 ? R0[lay].type : "", zero: R0.filter(r => !(r.qs > 0)).map(r => r.i + 1), pts,
    parts: R0.map(r => ({ i: r.i + 1, type: r.type, qs: r.qs, h: Math.max(Math.min(z, r.zBot) - r.zTop, 0) })).filter(r => r.h > 0),
    tau: R0.reduce((q, r) => q + b * (clayTau && clayTau[r.i] != null ? clayTau[r.i] : r.qs) * Math.max(Math.min(z, r.zBot) - r.zTop, 0), 0), S };
}
// the lines of the neutral plane worked (screen and printed report); g = R.hpileGeo
function hpNPLines(n) {
  const f = (v, d) => fmt(v, d == null ? 1 : d);
  return ["Side resistance over the full contact length, no scour removed: R_s = " + (n.bias !== 1 ? f(n.bias, 2) + " \u00d7 " : "") + "\u03a3q_s\u00b7p\u00b7h = " + f(n.Rs) + " kip (p = " + f(n.perim, 3) + " ft); tip mobilized: " + f(100 * n.t, 0) + " % \u00d7 R_p = " + f(n.t, 2) + " \u00d7 " + f(n.Rp) + " = " + f(n.Rt) + " kip",
    n.rigid ? "The toe cannot move (rock or very dense soil, 10.7.3.7): neutral plane at the bottom of the settling soil, z_NP = " + f(n.z, 2) + " ft"
      : n.over ? "Q_d = " + f(n.Qd) + " kip \u2265 R_s + t\u00b7R_p = " + f(n.Rs + n.Rt) + " kip: no neutral plane below the ground, DR = 0. The nominal permanent load exceeds the static resistance: check the pile"
      : "Equilibrium Q_d + S(z) = [R_s \u2212 S(z)] + t\u00b7R_p: S(z_NP) = (R_s + t\u00b7R_p \u2212 Q_d)/2 = (" + f(n.Rs) + " + " + f(n.Rt) + " \u2212 " + f(n.Qd) + ")/2 = " + f(n.Sreq) + " kip" + (n.Sreq >= n.Rs ? " \u2265 R_s: neutral plane at the toe, " + f(n.zEq, 2) + " ft" : " \u2192 z = " + f(n.zEq, 2) + " ft"),
    ...(n.limited ? ["Not below the settling soil (bottom at " + f(n.zLim, 1) + " ft): z_NP = " + f(n.z, 2) + " ft"] : []),
    "Drag load, single pile: DR = " + (n.bias !== 1 ? f(n.bias, 2) + " \u00d7 " : "") + f(n.perim, 3) + " \u00d7 (" + (n.parts.map(q => f(q.qs, 3) + " \u00d7 " + f(q.h, 2)).join(" + ") || "0") + ") = " + f(n.DR) + " kip",
    "Nominal load at the neutral plane (z_NP = " + f(n.z, 2) + " ft" + (n.layer ? ", layer " + n.layer + ", " + n.layerType : "") + "): Q_d + DR = " + f(n.Qd) + " + " + f(n.DR) + " = " + f(n.Q) + " kip; resistance below it " + f(n.Rbelow) + " kip",
    ...(n.grp ? ["Group, perimeter shear (C3.11.8): (2X + 2Y)\u03a3\u03c4h/n = " + f(n.grp.per, 1) + " \u00d7 " + f(n.tau, 2) + "/" + n.grp.n + " = " + f(n.grp.DR) + " kip per pile (\u03c4 = S_u in clay, q_s in sand); the greater is used: DR = " + f(n.DRp) + " kip per pile"] : [])];
}
function hpNPNotes(n, I, g) {
  const own = (g && g.drv && g.drv.own) || I.hpDriveOwner || "aashto", use = I.hpNP === "use";
  return ["Simplified neutral plane: force equilibrium with the side resistance fully mobilized above and below it (AASHTO LRFD 10th Ed. C10.7.2.3.1). C3.11.8 recommends a t-z / q-z analysis (Hannigan et al. 2016), which this tool doesn't run. More tip resistance mobilized, or a smaller permanent load, puts the neutral plane deeper and gives a larger DR.",
    "Structural strength (3.11.8, 10.7.3.7, Table 3.4.1-1 note): " + (use ? "DR = " + fmt(n.DRp, 1) + " kip per pile is used in Module 03, \u03c6_c P_o \u2265 STL + \u03b3_DR\u00b7DR" + (I.hpDR > 0 ? "; the DR typed in Pile Section (" + fmt(I.hpDR, 1) + " kip) isn't used" : "") : "not used in the checks (choice \"show only\"); Module 03 takes the DR typed in Pile Section, " + fmt(I.hpDR || 0, 1) + " kip") + ".",
    "Geotechnical strength (10.7.3.7): DR = 0, so \u03c6R_n and the number of piles don't change. Driving resistance R_ndr: " + (own === "ctdot" ? (use ? "the CTDOT rule adds the side resistance above the neutral plane" + (n.scourCut > 0 ? " and below the scour depth (the scour term has the rest)" : "") + ", R_dd = " + fmt(n.Rdd, 1) + " kip" + (I.hpRsDD > 0 ? "; the value typed in (" + fmt(I.hpRsDD, 1) + " kip) isn't used" : "") : "the CTDOT rule takes the typed value, " + fmt(I.hpRsDD || 0, 1) + " kip; the side resistance above this neutral plane is " + fmt(n.Rdd, 1) + " kip") : "no drag term under the AASHTO rule (the CTDOT owner rule adds one)") + ".",
    "Not computed: soil and pile settlement at the service limit state (10.7.2.5), liquefaction drag load (Extreme Event I).",
    ...(n.zero.length ? ["Layer " + n.zero.join(", ") + " has q_s = 0 (no N60 or S_u entered): its drag load isn't counted. Enter its strength."] : [])];
}
/* PDA-IAB (2026-10-21): the H-pile static axial resistance (Module 01), the resistance determination method (PDA-M1),
   the drivability and the minimum penetration (PDA-DR, PDA-MP), moved out of computeAll unchanged so that the
   integral-abutment mode runs the same engine on its own section and pile length. The arguments are the values the
   H-pile path used inline: section d, b_f (in), the toe and the top of soil contact (ft below the soil datum), the
   design scour (ft), the factored compression P_u (STL, kip), the Extreme Event flag and F_y (ksi). */
// PDMG (2026-12-24): the note and the worked factor (TeX) of the marginal-ground reduction, r.mg of computeAll
function mgNote(m) {
  return m.f < 1 ? "Marginal ground is on (potentially creeping or highly plastic soils, weak rock or other marginal ground): the resistance factors of AASHTO LRFD 10th Ed. Table 10.5.5.2.5-1 are taken 20 % lower (10.5.5.2.5). \u03c6_geo = 0.80 \u00d7 " + fmt(m.geo0, 2) + " = " + fmt(m.geo, 2) + ", \u03c6_up = 0.80 \u00d7 " + fmt(m.up0, 2) + " = " + fmt(m.up, 2) + ", group block failure 0.80 \u00d7 0.60 = " + fmt(m.bl, 2) + ", group uplift block 0.80 \u00d7 0.50 = " + fmt(m.ug, 2) + ". Strength limit state only; the structural factors don't change."
    : "Marginal ground is on, but this is an Extreme Event case: the 20 % reduction (10.5.5.2.5) belongs to the strength limit state and is not applied here (10.5.5.3).";
}
function mgTex(m, k) { return `0.80(${fmt(m[k + "0"], 2)})=${fmt(m[k], 2)}`; }
/* PDHW (2026-12-24): the H-pile's own weight in the axial demand on the soil (optional saved field hpSelfWt; missing = off: demand = STL, as before).
   P_u = STL + gamma_DC W, W = gamma_s A L: gamma_s = 0.490 kcf (Table 3.5.1-1), A = the nominal section, L = pile head to toe (no buoyancy, no section loss).
   gamma_DC = 1.25 (Table 3.4.1-2, maximum); 1.00 in an Extreme Event case (Table 3.4.1-1), as the cap weight. No compression (STL = 0): not added. */
function hpSelfWt(I, STL, xPhi, toe_ft) {
  const A = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E, shape: I.hpShape }).A, L = Math.max(toe_ft + (I.solverFree || 0), 0), W = 0.490 * A / 144 * L, g = xPhi ? 1.00 : 1.25;
  return { A, L, W, g, STL, P: STL > 0 ? STL + g * W : STL };
}
// the demand of the soil checks: value, TeX and text label
function hpGeoDem(w, STL) { return w && w.STL > 0 ? { v: w.P, tex: "STL+\\gamma_{DC}W", txt: "STL + \u03b3_DC W" } : { v: STL, tex: "STL", txt: "STL" }; }
function hpGrpDemTex(g) { return g.wt && g.wt.STL > 0 ? "\\Sigma(STL+\\gamma_{DC}W)" : "\\Sigma STL"; }
function hpGrpDemTxt(g) { return g.wt && g.wt.STL > 0 ? ", (STL + \u03b3_DC W) \u00d7 n" : " (STL \u00d7 n)"; }
function hpWtNote(w) {
  return w ? "Pile weight: W = 0.490 kcf \u00d7 A \u00d7 L, the nominal steel section from the pile head to the toe (not reduced for buoyancy or section loss; soil between the flanges not added). \u03b3_DC = 1.25, the maximum of AASHTO LRFD 10th Ed. Table 3.4.1-2, and 1.00 in an Extreme Event case (Table 3.4.1-1). It is added to STL in the static check, the required driving resistance and the group checks (Module 11). The structural checks use STL, and uplift gets no credit for the weight. The resistances sent to other tools don't include it."
    : "STL is used as entered: the pile's own weight is not added (option \"Add the pile's own weight\" in Pile Section).";
}
function hpGeoAxial(I, { d, bf, toe_ft, embedTop_ft, scour, STL, xPhi, Fy }) {
  // PDSG (2026-12-24): the 0.80 small-group factor is on the strength-limit phi (10.5.5.2.3); Extreme Event phi = 1.0 (10.5.5.3.3) is not reduced,
  // as phi_dyn already was. Before: static phi R_n = 0.80 x 1.0 in an Extreme Event case.
  const smGrp = !!I.hpSmallGroup && !xPhi;
  const embedLen_ft = toe_ft - embedTop_ft;                                 // soil contact length, head/grade -> toe (ft)
  const geo = hpileGeoCapacity({
    layers: (Array.isArray(I.soilLayers) ? I.soilLayers : []),
    d, bf,
    embedTop: embedTop_ft, embedLen: embedLen_ft,
    smallGroup: smGrp,
    phiSand: I.hpPhiGeo, phiClay: I.hpPhiGeoClay, phiUp: I.hpPhiUp,
    phiTipClay: I.hpPhiTipClay,  // F47 (O5): optional saved field; missing -> DEFAULT_INPUTS 0.35 (PDA-D4)
    scour,                       // PDA-D12: optional saved field; missing -> 0 (no scour)
    nBasis: I.hpSptBasis         // PDA-D5: "N60" (C_N applied) | "N160"; old saves -> "N160" (mergeSavedInputs)
  });
  // PDNP (2026-12-22): neutral plane and drag load (optional, H-pile mode only; hpNeutralPlane). Side resistance with all soil present (no scour).
  const np = (I.pileType === "hpile" && (I.hpNP === "show" || I.hpNP === "use")) ? (() => {
    const lays = Array.isArray(I.soilLayers) ? I.soilLayers : [], srt = lays.slice().sort((a, b) => a.topDepth - b.topDepth);
    const g0 = (scour || 0) > 0 ? hpileGeoCapacity({ layers: lays, d, bf, embedTop: embedTop_ft, embedLen: embedLen_ft, smallGroup: smGrp, phiSand: I.hpPhiGeo, phiClay: I.hpPhiGeoClay, phiUp: I.hpPhiUp, phiTipClay: I.hpPhiTipClay, scour: 0, nBasis: I.hpSptBasis }) : geo;
    const n = hpNeutralPlane({ rows: g0.rows, top: embedTop_ft, toe: toe_ft, perim: g0.boxPerim_ft, Rp: g0.Rp, Qd: I.hpNPQd, t: (I.hpNPTip != null && isFinite(I.hpNPTip) ? I.hpNPTip : 100) / 100, zSettle: I.hpNPzS, bias: I.hpNPBias, rigid: !!I.hpNPRigid,
      clayTau: srt.map(l => hpStaticIsClay(l) ? (l.Su != null ? l.Su : 0) : null) });
    n.scourCut = Math.min(Math.max(scour || 0, 0), n.z) > embedTop_ft ? n.S(Math.min(scour, n.z)) : 0;
    n.Rdd = Math.max(n.DR - n.scourCut, 0); n.DRp = n.DR; n.use = I.hpNP === "use"; delete n.S;
    return n;
  })() : null;
  // PDA-M1 (2026-10-20): resistance determination method (AASHTO LRFD 10th Ed. 10.5.5.2.3, Table 10.5.5.2.3-1). With a
  // field method (dynamic / load test / wave equation / driving formula) the number of piles comes from phi_dyn
  // (C10.5.5.2.3): required nominal bearing R_n = P_u / phi_dyn; required nominal driving resistance (10.7.3.6)
  // R_ndr = R_n + the side resistance lost to the design scour (static, unfactored, x method bias), and for the CTDOT
  // owner rule (BDM "Ultimate Pile Capacity" = factored load / phi + scour + downdrag) + the side resistance above the
  // neutral plane (input). AASHTO 10th Ed. 10.7.3.7: drag load = 0 at the geotechnical strength limit state (no downdrag
  // term). The static check phi_stat R_n,stat >= P_u is then the pile-length estimate of C10.7.3.3-1 (bias), unchanged.
  const drv = (() => {
    const m = HP_DRIVE_METHODS[I.hpResMethod] || HP_DRIVE_METHODS.static;
    if (!m.phi) return { method: "static", label: m.label };
    const phiDyn = (xPhi ? 1.0 : m.phi) * (xPhi ? 1 : geo.grpFac);   // Extreme Event 1.0 (10.5.5.3); small group x 0.80
    const Rn_req = STL / phiDyn;
    let Rs_scour = 0;
    if ((scour || 0) > 0) {
      const g0 = hpileGeoCapacity({ layers: (Array.isArray(I.soilLayers) ? I.soilLayers : []), d, bf, embedTop: embedTop_ft, embedLen: embedLen_ft,
        smallGroup: smGrp, phiSand: I.hpPhiGeo, phiClay: I.hpPhiGeoClay, phiUp: I.hpPhiUp, phiTipClay: I.hpPhiTipClay, scour: 0, nBasis: I.hpSptBasis });
      Rs_scour = Math.max(g0.Rs_comp - geo.Rs_comp, 0);
    }
    const bias = (I.hpScourBias > 0) ? I.hpScourBias : 1.0;
    const own = I.hpDriveOwner || "aashto";
    const Rdd = own === "ctdot" ? (np && np.use ? np.Rdd : Math.max(I.hpRsDD || 0, 0)) : 0;   // PDNP: the computed side resistance above the neutral plane when "use" is chosen
    return { method: I.hpResMethod, label: m.label, phiTab: m.phi, phiDyn, grpFac: I.hpSmallGroup ? 0.80 : 1.0, xPhi, Rn_req, Rs_scour, bias, Rs_scour_b: bias * Rs_scour, own, Rdd,
      Rndr: Rn_req + bias * Rs_scour + Rdd };
  })();
  // PDA-DR (2026-10-20): drivability, AASHTO LRFD 10th Ed. 10.7.8 (steel piles, Eq. 10.7.8-1: sigma_dr <= 0.9 phi_da f_y,
  // phi_da = 1.00 per 6.5.4.2 "resistance during pile driving"). Driving stresses: entered from a wave equation analysis
  // (10.7.8 requires one; the 10th Ed. gives no simplified estimate, and none is computed here). Set-up / relaxation
  // (10.7.3.4): f = R_restrike / R_EOD (input; > 1 set-up, < 1 relaxation); the EOD criterion is R_ndr / f, with R_ndr
  // verified by restrike (10.7.3.4.2, 10.7.3.4.3). Driving formulas (Gates, EN) are EOD methods whose phi already assumes
  // set-up (C10.7.3.4.3): the factor is not applied to them. Hammer: the maximum driving resistance the proposed hammer
  // can achieve (input, from the wave equation bearing graph) >= the EOD driving resistance (10.7.8: maximum driving
  // resistance needed). 0 = not entered (no check).
  const drive = (() => {
    const phiDa = (I.hpPhiDa > 0) ? I.hpPhiDa : 1.00, FyD = Fy || 50, lim = 0.9 * phiDa * FyD;
    const sC = (I.hpSigDrC > 0) ? I.hpSigDrC : 0, sT = (I.hpSigDrT > 0) ? I.hpSigDrT : 0;
    const fsu = (I.hpSetupFactor > 0) ? I.hpSetupFactor : 1.0;
    const formula = drv.method === "gates" || drv.method === "en";
    const RndrEOD = drv.phiDyn ? (formula ? drv.Rndr : drv.Rndr / fsu) : null;
    const Rh = (I.hpHammerR > 0) ? I.hpHammerR : 0;
    const stressC = sC > 0 ? { s: sC, pass: sC <= lim + 1e-9 } : null, stressT = sT > 0 ? { s: sT, pass: sT <= lim + 1e-9 } : null;
    // PDA-MP (2026-10-20): minimum penetration, AASHTO LRFD 10th Ed. 10.7.6: the deepest tip needed by the applicable
    // requirements (entered as depths below grade, 0 = not applicable). The pile modelled (toe at solverLembed below grade)
    // must reach it. Driving to it (10.7.8: maximum driving resistance needed to obtain the minimum penetration): the
    // static nominal resistance at that depth with all soil present (no scour removed), R_n,stat(z_min), unfactored.
    const MP_KEYS = [["settle", "settlement (service)"], ["defl", "lateral deflection (service)"], ["uplift", "uplift (strength)"], ["drag", "below soil causing drag loads"], ["scour", "below soil subject to scour"], ["fixity", "lateral fixity (strength)"], ["ee", "extreme event uplift / lateral"]];
    const mpIn = (I.hpMinPen && typeof I.hpMinPen === "object") ? I.hpMinPen : {};
    const mpItems = MP_KEYS.map(([k, l]) => ({ k, l, z: (mpIn[k] > 0) ? mpIn[k] : 0 })).filter(x => x.z > 0);
    let minPen = null;
    if (mpItems.length) {
      const gov = mpItems.reduce((a, b) => (b.z > a.z ? b : a));
      const zMin = gov.z, toeNow = toe_ft;
      const gEl = (I.hpGradeEl != null && isFinite(I.hpGradeEl)) ? I.hpGradeEl : null;
      const gMin = hpileGeoCapacity({ layers: (Array.isArray(I.soilLayers) ? I.soilLayers : []), d, bf, embedTop: embedTop_ft, embedLen: Math.max(zMin - embedTop_ft, 0),
        smallGroup: smGrp, phiSand: I.hpPhiGeo, phiClay: I.hpPhiGeoClay, phiUp: I.hpPhiUp, phiTipClay: I.hpPhiTipClay, scour: 0, nBasis: I.hpSptBasis });
      const ctrlZ = Math.max(zMin, toeNow);
      minPen = { items: mpItems, gov, zMin, toeNow, pass: toeNow >= zMin - 1e-9, gradeEl: gEl, tipElMin: gEl != null ? gEl - zMin : null, ctrlZ, tipElCtrl: gEl != null ? gEl - ctrlZ : null,
        RdrMin: gMin.Rn_comp, ctrlSrc: toeNow >= zMin ? "pile toe modelled (bearing / length estimate)" : "minimum penetration (" + gov.l + ")" };
    }
    // maximum driving resistance needed (10.7.8): the larger of R_ndr,EOD and the resistance to reach the minimum penetration
    const RdrMax = Math.max(RndrEOD != null ? RndrEOD : 0, minPen ? minPen.RdrMin : 0);
    const hammer = (RdrMax > 0 && Rh > 0) ? { Rh, Rreq: RdrMax, src: (minPen && minPen.RdrMin > (RndrEOD || 0)) ? "minimum penetration" : "R_ndr,EOD", pass: Rh >= RdrMax - 1e-9 } : null;
    // PDA-BC (2026-10-20): blow count from the wave equation at the driving criterion (blows/in), C10.7.8: above 10-15 bpi
    // use with care. Limit input (default 10); 0 = not entered.
    const bc = (I.hpBlowCount > 0) ? I.hpBlowCount : 0, bcLim = (I.hpBlowLimit > 0) ? I.hpBlowLimit : 10;
    const blow = bc > 0 ? { n: bc, lim: bcLim, limOutside: bcLim > 15, pass: bc <= bcLim + 1e-9 } : null;
    return { phiDa, Fy: FyD, lim, stressC, stressT, fsu, formula, RndrEOD, Rndr: drv.phiDyn ? drv.Rndr : null, hammer, minPen, RdrMax, blow,
      pass: (!stressC || stressC.pass) && (!stressT || stressT.pass) && (!hammer || hammer.pass) && (!minPen || minPen.pass) && (!blow || blow.pass) };
  })();
  return np ? { geo, drv, drive, np } : { geo, drv, drive };   // PDNP
}
