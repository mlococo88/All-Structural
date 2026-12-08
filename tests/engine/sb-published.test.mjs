// apps/steel-bridge engine against a published worked example (verification run 2026-12-08, SBPUB; pending/steel-bridge.md
// "Verification against published worked examples"). Numbers only, cited; nothing of the source's text is copied.
//
// Source: FHWA, "Load and Resistance Factor Design (LRFD) for Highway Bridge Superstructures - Design Examples",
//   Publication No. FHWA-NHI-15-058 (NHI Course 130081), Aug. 2015 revision of the 2007 edition, steel design example
//   (two-span continuous plate girder, 2 x 120 ft, 5 girders at 9.75 ft, interior girder), Design Step 3, pp. 3-3 to 3-70.
//   It is the 2015 update (AASHTO LRFD 7th Ed. 2014 + 2015 interims) of FHWA-NHI-04-041 (Dec. 2003), the example the
//   overnight run had found on the web. The apps follow the 10th Ed. (2024): the differences below are edition changes.
//
// Inputs (Design Step 3.1 to 3.3, Fig. 3-4): A709 Gr. 50 throughout (Fy = 50 ksi), f'c = 4.0 ksi, rebar Fy = 60 ksi, n = 8
// (from the lab E_c = 3834 ksi, rounded), b_eff = 117 in (interior girder, = spacing), structural deck t_s = 8.0 in, haunch
// 3.5 in from the top of the web to the bottom of the slab (in the slab centroid only; the haunch concrete is not counted).
//   Positive section (0.4L): top flange 14 x 3/4, web 54 x 1/2, bottom flange 14 x 7/8 -> haunch above the steel 3.5 - 0.75 = 2.75 in.
//   Pier section: top flange 14 x 2-1/2, web 54 x 1/2, bottom flange 14 x 2-3/4 -> haunch above the steel 3.5 - 2.5 = 1.0 in;
//     longitudinal deck bars No. 5 at 5 in, two mats: A_r = 2(0.31)(117/5) = 14.508 in^2, centroid 63.75 in above the bottom of
//     the steel = 4.5 in below the top of the slab (one layer here, as the example's Table 3-5 places it).
//   Unfactored moments (Tables 3-11, 3-12): positive DC1 1208, DC2 (parapets) 192, DW 233, LL+IM 1908 kip-ft;
//     pier DC1 -3197, DC2 -436, DW -528, LL+IM -2450 kip-ft; LL+IM fatigue 822 kip-ft at the positive section.
//   Shear (Step 3.11): unstiffened panel, and an interior panel with d_o = 120 in.
// Tolerances: the example rounds to 3-4 significant figures (moments to 1 kip-ft, stresses to 0.01 ksi, properties to 0.1).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'lldf.js', ENG('sections.js'), ENG('owners.js'), ENG('flexure.js'), ENG('shear.js'), ENG('fatigue.js'), ENG('lldf.js'));
const S = W.SBDSections, FX = W.SBDFlexure, SH = W.SBDShear, FA = W.SBDFatigue, LD = W.SBDLldf;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const rel = (a, b, r, msg) => assert.ok(Math.abs(a - b) <= r * Math.abs(b), `${msg}: ${a} vs ${b} (rel ${r})`);

const mat = { Fyt: 50, Fyb: 50, Fyw: 50, Fyr: 60, fc: 4 };
const POS = { D: 54, tw: 0.5, topB: 14, topT: 0.75, botB: 14, botT: 0.875 };
const NEG = { D: 54, tw: 0.5, topB: 14, topT: 2.5, botB: 14, botT: 2.75 };
const dkP = { ts: 8, haunch: 2.75, beff: 117, rebar: {} };
const dkN = { ts: 8, haunch: 1.0, beff: 117, rebar: { top: { A: 14.508, c: 4.5 } } };
const cardP = S.card(POS, dkP, mat, 8, { region: 'pos' }), cardN = S.card(NEG, dkN, mat, 8, { region: 'neg' });
const locP = () => FX.location({ name: '0.4L', region: 'pos', plates: POS, beff: 117, M: { DC1: 1208, DC2: 192, DW: 233, LLp: 1908, LLn: 0 }, Lb: 20, Cb: 1 },
  { mat, deck: { ts: 8, haunch: 2.75, rebar: {} }, n: 8 });
const locN = Cb => FX.location({ name: 'Pier', region: 'neg', plates: NEG, beff: 117, M: { DC1: -3197, DC2: -436, DW: -528, LLp: 0, LLn: -2450 }, Lb: 20, Cb },
  { mat, deck: { ts: 8, haunch: 1.0, rebar: dkN.rebar }, n: 8 });

// Design Step 3.3, Tables 3-4 and 3-5: every property as published (A, ybar from the bottom of the girder, I, S bottom / top of steel)
test('NHI-15-058 Step 3.3: positive and pier section properties (Tables 3-4, 3-5)', () => {
  const T = [
    [cardP.s, 49.750, 26.897, 23605.3, 877.6, 821.7], [cardP.c3, 88.750, 42.487, 51331.2, 1208.2, 3907.1], [cardP.cn, 166.750, 51.790, 68167.2, 1316.2, 17775.1],
    [cardN.s, 100.500, 28.718, 65426.6, 2278.2, 2142.9], [cardN.c3, 139.500, 38.652, 101106.9, 2615.8, 4908.5], [cardN.cn, 217.500, 47.832, 134304.1, 2807.8, 11762.4],
    [cardN.cr, 115.008, 33.137, 80985.1, 2443.9, 3101.4]];
  T.forEach(([s, A, yb, I, Sb, St], i) => {
    near(s.A, A, 0.001, `row ${i} A`); near(s.yb, yb, 0.001, `row ${i} ybar`); near(s.I, I, 0.15, `row ${i} I`);
    near(s.Sb, Sb, 0.1, `row ${i} S bottom`); near(s.St, St, 0.1, `row ${i} S top`);
  });
});

// Step 3.8 (positive): P_t 613 (612.5), P_w 1350, P_c 525, P_s = 0.85(4)(117)(8) = 3182 kip; P_t + P_w + P_c = 2488 < P_s: PNA in the slab,
// Y = 8(2487.5/3182.4) = 6.253 in (published 6.26); M_p published 7538 kip-ft from the rounded forces and arms; the exact sum is 7535.4
// (hand: [6.2531^2(3182.4)/16 + 525(4.8719) + 1350(32.2469) + 612.5(59.6844)]/12 = 7535.4). The app reports Table D6.1-1 Case V where the
// example says Case III: with no deck bars counted in positive flexure (P_rt = P_rb = 0) both cases give the same Y-bar and M_p.
// Step 3.9: D_cp = 0 (compact web). Step 3.10: My (App. D6.2.2) = 1510 + 590 + M_AD; M_AD 2577, M_y 4677 (bottom), top 40814 kip-ft;
// D_p = 6.26 <= 0.1 D_t; M_n = M_p but <= 1.3 R_h M_y = 6080 kip-ft (governs; the 10th Ed. keeps Eq. 6.10.7.1.2-3); ductility
// 0.42 D_t = 26.7 in with D_t = 0.875 + 54 + 0.75 + 8 = 63.625 in (haunch left out).
// Difference (assumption, not a result change): the app's M_n uses D_t = d + haunch + t_s = 66.375 in (0.1 D_t = 6.64 in, published 6.36 in);
// both give D_p <= 0.1 D_t, so M_n = M_p either way. The ductility check uses D_t with the haunch left out (DUCT-Q2): 63.625 in, as published.
test('NHI-15-058 Steps 3.8 to 3.10 (positive): Mp, Dp, My, Mn = 1.3RhMy, ductility, Strength I and Service II stresses', () => {
  const r = locP(), q = cardP.pl.d61;
  near(q.P.s, 3182.4, 1e-9, 'P_s'); near(q.P.c + q.P.w + q.P.t, 2487.5, 1e-9, 'P_c + P_w + P_t');
  assert.equal(q.cs, 'V'); near(q.Yb, 8 * 2487.5 / 3182.4, 1e-9, 'Y-bar'); near(q.Yb, 6.26, 0.01, 'Y-bar vs published 6.26 in');
  near(cardP.Mp, 7535.4, 0.05, 'M_p (exact)'); rel(cardP.Mp, 7538, 0.0005, 'M_p vs published 7538 kip-ft');
  assert.equal(cardP.Dcp, 0); assert.equal(r.compact, true);
  near(r.yB.MAD, 2577, 0.5, 'M_AD bottom'); near(r.yB.My, 4677, 0.5, 'M_y bottom'); near(r.yT.My, 40814, 1, 'M_y top'); near(r.My, 4677, 0.5, 'M_y');
  near(r.Dp, 6.26, 0.01, 'D_p'); near(r.DtD, 63.625, 1e-9, 'D_t (ductility, haunch left out) = published');
  near(r.Dt, 66.375, 1e-9, 'D_t of M_n (haunch counted: app assumption)'); assert.ok(r.Dp <= 0.1 * r.Dt && r.Dp <= 0.1 * 63.625);
  near(r.Mn0, cardP.Mp, 1e-9, 'M_n before the cap = M_p'); near(r.cap13, 6080, 0.5, '1.3 R_h M_y'); near(r.Mn, 6080, 0.5, 'M_n (published 6080 kip-ft)');
  assert.equal(r.ductNG, false); near(0.42 * r.DtD, 26.7, 0.05, '0.42 D_t');
  near(r.Mu, 5439, 0.5, 'Strength I M_u (published 5439)'); near(r.str.bot, 56.95, 0.01, 'Strength I f bottom'); near(r.str.top, -26.12, 0.01, 'Strength I f top');
  near(r.svc.bot, 43.35, 0.01, 'Service II f bottom'); near(r.svc.top, -20.62, 0.01, 'Service II f top');
});

// Steps 3.8 to 3.11 (pier): PNA in the web, Y-bar = (54/2)[(1925 - 1750 - 870)/1350 + 1] = 13.10 in; D_c = 33.137 - 2.75 = 30.39 in (steel + bars,
// D6.3.1); 2D_c/t_w = 121.5 <= 5.7 sqrt(E/Fy) = 137.3 -> R_b = 1.0; lambda_f = 14/(2 x 2.75) = 2.55 (published "2.5") <= lambda_pf = 9.2 ->
// F_nc(FLB) = 50 ksi; r_t = 3.80 in; f_bu = 48.67 ksi, tension flange 44.14 ksi (Table 3-12, Strength I, deck not effective).
// LTB, edition differences (7th -> 10th Ed., not app errors):
//   L_p: 7th Ed. Eq. 6.10.8.2.3-4 is 1.0 r_t sqrt(E/F_yc) = 7.63 ft; 10th Ed. Eq. 6.10.8.2.3a-4 is 1.1 r_t sqrt(E/F_yc) = 100.65 in = 8.39 ft.
//   C_b: the example uses the 7th Ed. 1.75 - 1.05(f1/f2) + 0.3(f1/f2)^2 = 1.294 (f1/f2 = 24.80/48.67); the 10th Ed. Eq. 6.10.8.2.3b-1 needs the
//     quarter-point moments, which the example does not give. The example's C_b is entered here.
//   L_r: published 23.98 ft, close to pi r_t sqrt(E/F_yc) = 23.95 ft, i.e. with F_yc where the formula has F_yr; with the 7th Ed. F_yr = 35 ksi it would be 28.6 ft.
//     The app (10th Ed. Eq. 6.10.8.2.3a-5, F_yr = 0.5F_yc = 25 ksi): pi r_t sqrt(E/F_yr) = 406.52 in = 33.88 ft.
//   F_nc(LTB) with C_b = 1.294: 50.0 ksi published (D6.4.1 limit 20.02 ft >= L_b); the app 49.96 ksi (10th Ed. F_yr = 0.5F_yc, below).
// SBPUB-1, decided 2026-12-08 (engineer; SBLTB, fixlog/steel-bridge.md): the LTB F_yr is 0.5F_yc (10th Ed. Art. 6.10.8.2.3a, Eqs. 6.10.8.2.3a-2
//   and -5, longitudinally unstiffened web); the FLB F_yr stays max(min(0.7F_yc, F_yw), 0.5F_yc) = 35 ksi (Art. 6.10.8.2.2). Before (pinned here
//   until then): L_r = 343.57 in, F_nc(LTB) = 41.40 ksi at C_b = 1.0 and 50.00 ksi at C_b = 1.294. Now: L_r = 406.52 in, F_nc(LTB) = 38.61 ksi
//   at C_b = 1.0 and 49.96 ksi at C_b = 1.294 (worked in tests/engine/sb-ltb-fyr.test.mjs).
test('NHI-15-058 Steps 3.8 to 3.10 (pier): PNA, Dc, Rb, FLB / LTB Fnc, fbu (6.10.8)', () => {
  const q = cardN.pl.d61, r = locN(1.294), r1 = locN(1);
  assert.equal(q.cs, 'I'); near(q.Yb, 13.10, 0.01, 'Y-bar (published 13.10 in)');
  near(r.Dc, 30.39, 0.005, 'D_c'); near(r.rb.lw, 121.5, 0.05, '2D_c/t_w'); near(r.rb.lrw, 137.3, 0.05, 'lambda_rw'); assert.equal(r.Rb, 1);
  near(r.lt.lf, 14 / 5.5, 1e-12, 'lambda_f'); near(r.lt.lpf, 9.2, 0.05, 'lambda_pf'); assert.equal(r.lt.FLB, 50);
  near(r.lt.rt, 3.80, 0.005, 'r_t'); near(r.lt.Lp, 1.1 * r.lt.rt * Math.sqrt(29000 / 50), 1e-9, 'L_p (10th Ed. 1.1 r_t)');
  near(r.lt.Lp / 1.1 / 12, 7.63, 0.01, 'L_p with the 7th Ed. 1.0 factor = published 7.63 ft (r_t rounded to 3.80 there)');
  near(r.lt.Fyr, 35, 1e-12, 'F_yr of FLB'); near(r.lt.FyrL, 25, 1e-12, 'F_yr of LTB (SBLTB)'); near(r.lt.Lr, 406.518, 1e-3, 'L_r (F_yr = 0.5F_yc)');
  near(Math.PI * r.lt.rt * Math.sqrt(29000 / 50) / 12, 23.98, 0.03, 'the published L_r is close to pi r_t sqrt(E/F_yc) = 23.95 ft');
  near(r.lt.LTB, 49.962, 0.001, 'F_nc(LTB) at C_b = 1.294 (published 50.0 with the 7th Ed. rules)'); assert.equal(r.lt.Fnc, r.lt.LTB);
  near(r1.lt.LTB, 38.610, 0.001, 'F_nc(LTB) at C_b = 1.0 (41.395 before SBLTB)');
  near(r.Mu, -9621, 0.5, 'Strength I M_u (published -9621)'); near(-r.str.bot, 48.67, 0.005, 'f_bu'); near(r.str.top, 44.14, 0.005, 'tension flange f');
});

// Step 3.11 (pier): D/t_w = 108; unstiffened k = 5, C = 0.390, V_p = 783.0, V_n = 305.6 kip; stiffened d_o = 120 in, 2Dt_w/(b_fc t_fc + b_ft t_ft)
// = 0.73 (published 0.7) <= 2.5, k = 6.0 (6.0125), C = 0.469, V_n = 515.8 kip (Eq. 6.10.9.3.2-2, unchanged in the 10th Ed.).
test('NHI-15-058 Step 3.11: Vn unstiffened and stiffened interior panel (6.10.9)', () => {
  const flg = 14 * 2.75 + 14 * 2.5, u = SH.webShear(54, 0.5, 50, 0, flg, false), s = SH.webShear(54, 0.5, 50, 120, flg, false);
  near(u.lam, 108, 1e-12, 'D/t_w'); near(u.C, 0.390, 0.0005, 'C (k = 5)'); near(u.Vp, 783.0, 1e-9, 'V_p'); near(u.Vn, 305.6, 0.05, 'V_n unstiffened');
  assert.equal(s.eqn, '6.10.9.3.2-2'); near(s.k, 6.0, 0.015, 'k'); near(s.C, 0.469, 0.0005, 'C (stiffened)'); near(s.Vn, 515.8, 0.1, 'V_n stiffened');
});

// Step 3.5: K_g = n(I + A e_g^2) of the regions (Table 3-9): positive 689,800, pier 1,538,481 in^4 (the published I and A are rounded);
// interior girder with the weighted K_g = 819,068 in^4, S = 9.75 ft, L = 120 ft, t_s = 8.0 in: moment 0.472 (one lane) and 0.696 (two or more),
// shear 0.750 and 0.935 lanes (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1; same equations in the 10th Ed.).
test('NHI-15-058 Step 3.5: Kg of the regions and the interior-girder distribution factors', () => {
  const kp = LD.Kg(cardP.s, 8, 2.75, 8), kn = LD.Kg(cardN.s, 8, 1.0, 8);
  near(kp.eg, 35.478, 0.0005, 'e_g positive'); rel(kp.Kg, 689800, 0.0001, 'K_g positive'); near(kn.eg, 35.532, 0.0005, 'e_g pier'); rel(kn.Kg, 1538481, 0.0001, 'K_g pier');
  const e = LD.emp(819068, 120, 8, 9.75, false);
  near(e.mom1, 0.472, 0.0005, 'moment, one lane'); near(e.mom2, 0.696, 0.0005, 'moment, two lanes'); near(e.shr1, 0.750, 1e-9, 'shear, one lane'); near(e.shr2, 0.935, 0.0005, 'shear, two lanes');
});

// Step 3.14 (positive, Detail Category C', bottom flange at the stiffener weld): ADTT_SL = 3000, n = 1.0, 75 years: the example's Table 6.6.1.2.3-2
// threshold for C' is 745 trucks/day (7th Ed. gamma Fatigue I 1.50, Fatigue II 0.75: A(gamma_I/(gamma_II dF_TH))^3/(365(75)n) = 744.1); the 10th Ed.
// factors 1.75 / 0.80 give 973.6 (the 10th Ed. table: 975). Either way Fatigue I applies, (dF)_n = dF_TH = 12.0 ksi.
// Fatigue stress range: LL+IM fatigue 822 kip-ft on the short-term section, 822(12)/1316.2 = 7.49 ksi; published Fatigue I 11.24 ksi = 1.50(7.49)
// (7th Ed.); with the 10th Ed. gamma = 1.75 it is 13.11 ksi (edition difference, not an app error).
test('NHI-15-058 Step 3.14: fatigue limit state and threshold of a Category C\' detail', () => {
  const s10 = FA.settings({ limit: 'auto', ADTT: 3000, p: 1, life: 75, gam: { fI: 1.75, fII: 0.80 } }), r10 = FA.limitState("C'", 1, 1.75, s10);
  const s7 = FA.settings({ limit: 'auto', ADTT: 3000, p: 1, life: 75, gam: { fI: 1.5, fII: 0.75 } }), r7 = FA.limitState("C'", 1, 1.5, s7);
  assert.equal(r10.lim, 'I'); assert.equal(r10.res, 12); assert.equal(r7.lim, 'I'); assert.equal(r7.res, 12);
  near(r7.eq, 745, 1.0, 'ADTT threshold, 7th Ed. factors (published 745)'); near(r10.eq, 973.6, 0.05, 'ADTT threshold, 10th Ed. factors');
  const fLL = 822 * 12 / cardP.cn.Sb; near(fLL, 7.49, 0.005, 'LL+IM fatigue stress range, bottom flange');
  near(1.5 * fLL, 11.24, 0.005, 'Fatigue I range with the 7th Ed. 1.50 (published 11.24 ksi)');
});
