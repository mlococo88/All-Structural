// index.html (MIDAS MCT generator): the Steel Calc and Composite capacity zones against published worked examples (verification run
// 2026-12-08, IXPUB; pending/index.md "Verification against published worked examples"). The page's own code from `const STEEL_E = 29000;`
// up to the comment `/* App. A6 gate for the optional composite plastic` (steelPlateSection, steelPlastic, steelIFlexure, steelIVn,
// compPlasticPos, steelZoneCaps and their helpers) runs in a Node vm; the zones are entered as the zone editor saves them (d = total steel
// depth, plates in inches, Lb in ft). Numbers only are cited from the sources; nothing of their text is copied.
//
// Sources
//   [2A] FHWA, Steel Bridge Design Handbook, Design Example 2A: Two-Span Continuous Straight Composite Steel I-Girder Bridge,
//        Publication No. FHWA-IF-12-052 Vol. 21, Nov. 2012 (AASHTO LRFD 5th Ed. 2010). 2 x 90 ft, exterior girder; plates from Figs. 4 and 7:
//        Section 1 (positive): top 14 x 3/4, web 42 x 7/16, bottom 16 x 1-1/4; Section 2 (pier): top 14 x 1-1/8, web 42 x 1/2,
//        bottom 16 x 1-1/4. Constructibility checks of the steel section alone (App. A6 path): Section 2 in Sec. 8.2.2 (pp. 63-66,
//        L_b = 10 ft, C_b = 1.30), Section 1 in Sec. 8.3 (pp. 73-80, L_b = 20 ft, C_b = 1.02); shear Sec. 8.2.1.4 (p. 55) and Sec. 8.3 (p. 87) (unstiffened webs);
//        composite M_p of Section 1, Sec. 8.1.1.3 (p. 35) and M_n, Sec. 8.3 (p. 85: D_t = 53.25 in, M_n = 6235 kip-ft).
//   [NHI] FHWA-NHI-15-058, LRFD for Highway Bridge Superstructures - Design Examples (Aug. 2015, AASHTO LRFD 7th Ed. + 2015 interims), steel
//        example, Design Step 3 (pp. 3-42 to 3-70): positive section 14 x 3/4, 54 x 1/2, 14 x 7/8, b_eff = 117 in, t_s = 8 in, haunch 3.5 in
//        above the web (2.75 in above the steel); pier web 54 x 1/2 with flanges 14 x 2-1/2 (top), 14 x 2-3/4 (bottom).
// The zones follow the 10th Ed. (2024): L_p = 1.1 r_t sqrt(E/F_yc) (Eq. 6.10.8.2.3a-4 = A6.3.3.1-4; 1.0 in the 5th and 7th Ed.) and, for LTB,
// F_yr = 0.5F_yc for welded sections (A6.3.3.1; the 5th Ed. used min(0.7F_yc, R_h F_yt S_xt/S_xc, F_yw) = 35 ksi here). These two edition
// changes explain every L_p, L_r and LTB difference below. The zone uses the steel section alone: the examples' strength checks at the
// pier use steel + deck bars (D_c 23.06 in, r_t 4.234 in, R_pc 1.107 in [2A] Sec. 8.2.1.1), which a Steel Calc zone does not model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const a = html.indexOf('const STEEL_E = 29000;'), b = html.indexOf('/* App. A6 gate for the optional composite plastic');
assert.ok(a > 0 && b > a, 'engine markers');
const X = { Math, Number, isFinite, String }; vm.createContext(X);
vm.runInContext(html.slice(a, b).replace(/^const /gm, 'var '), X, { filename: 'index.html (steel zones)' });
const near = (x, y, tol, msg) => assert.ok(Math.abs(x - y) <= tol, `${msg}: ${x} vs ${y} (tol ${tol})`);
const rel = (x, y, r, msg) => assert.ok(Math.abs(x - y) <= r * Math.abs(y), `${msg}: ${x} vs ${y} (rel ${r})`);
const Z = o => ({ type: 'quickcalc', Fy: 50, ...o });
const S1 = { d: 44, tw: 0.4375, bfTop: 14, tfTop: 0.75, bfBot: 16, tfBot: 1.25 };          // [2A] Section 1
const S2 = { d: 44.375, tw: 0.5, bfTop: 14, tfTop: 1.125, bfBot: 16, tfBot: 1.25 };        // [2A] Section 2

// [2A] Sec. 8.3, Section 1, steel only, top flange in compression, L_b = 20 ft, C_b = 1.02: S_xc 614.0, S_xt 887.7 in^3, M_p 39,916 kip-in,
// D_c 25.26, D_cp 31.86 in (noncompact web), R_pc 1.077, R_pt 0.899, r_t 3.477 in, h 43.0 in, L_p 83.74 in (1.0 factor), F_yr 35 ksi, J 13.56 in^4,
// L_r 341.4 in, M_nc(LTB) = 1.02[1 - (1 - 35(614)/(1.077(50)(614)))(240 - 83.74)/(341.4 - 83.74)]1.077(50)(614) = 26,566 kip-in = 2214 kip-ft,
// F_nc = 43.27 ksi. V_cr = 0.494(0.58)(50)(42)(0.4375) = 263.2 kip.
// Zone (10th Ed.): L_p = 92.12 in (= 83.74 x 1.1), F_yr 25 ksi, L_r = 415.19 in -> M_nc(LTB) = 25,436 kip-in = 2119.6 kip-ft (F_nc = 41.43 ksi).
// J: the zone's 12.98 in^4 is Eq. A6.3.3-9 with the (1 - 0.63 t_f/b_f) terms; the example's 13.56 drops them for this section (it keeps them for
// Section 2, 17.96 in^4, which the zone matches). Flange: lambda_f = 9.33 > lambda_pf = 9.15, so the zone's FLB (A6.3.2) is noncompact,
// 32,778 kip-in; LTB governs, as in the example.
test('[2A] Section 1, steel only (constructibility, App. A6): Rpc, Rpt, rt, Lp, Lr, Mnc (LTB), Vn', () => {
  const s = X.steelPlateSection(S1), r = X.steelIFlexure(s, { Fy: 50, comp: 'top', Lb: 240, Cb: 1.02 });
  near(s.Stop, 614.0, 0.05, 'S_xc'); near(s.Sbot, 887.7, 0.25, 'S_xt'); rel(r.Mp, 39916, 0.0001, 'M_p (kip-in)');
  assert.equal(r.method, 'A6'); assert.equal(r.webCompact, false);
  near(r.Dc, 25.26, 0.005, 'D_c'); near(r.Dcp, 31.86, 0.005, 'D_cp'); near(r.Rpc, 1.077, 0.0015, 'R_pc'); near(r.Rpt, 0.899, 0.001, 'R_pt');
  near(r.rt, 3.477, 0.0005, 'r_t'); near(r.h, 43.0, 1e-9, 'h'); near(r.Lp / 1.1, 83.74, 0.01, 'L_p / 1.1 = the 5th Ed. L_p'); near(r.Lp, 92.119, 0.001, 'L_p (10th Ed.)');
  near(r.FyrL, 25, 1e-12, 'LTB F_yr (10th Ed. 0.5F_yc; 35 ksi in the example)'); near(r.J, 12.979, 0.001, 'J (A6.3.3-9 with the 0.63 terms)');
  near(r.Lr, 415.187, 0.001, 'L_r (10th Ed.; 341.4 in the example)'); assert.equal(r.gov, 'LTB');
  // the example's own numbers in the same equation (A6.3.3-2) give its 26,566 kip-in
  const RM = 1.077 * 50 * 614, ex = 1.02 * (1 - (1 - 35 * 614 / RM) * (240 - 83.74) / (341.4 - 83.74)) * RM; near(ex / 12, 2214, 1, 'published M_nc by hand');
  near(r.Mltb, 1.02 * (1 - (1 - 25 * r.Sxc / r.RM) * (240 - r.Lp) / (r.Lr - r.Lp)) * r.RM, 1e-6, 'zone M_nc(LTB) by Eq. A6.3.3.1-2');
  const z = X.steelZoneCaps(Z({ ...S1, Lb: 20, Cb: 1.02 }));
  near(z.MnPos, 2119.6, 1e-9, 'zone Mn+ (kip-ft, pinned; 2214 in the example: edition)'); near(r.Mltb / r.Sxc, 41.43, 0.005, 'F_nc = M_nc/S_xc (43.27 ksi in the example)');
  near(z.Vn, 263.3, 1e-9, 'zone V_n'); const v = X.steelIVn(s, 50, 0); near(v.C, 0.494, 0.0005, 'C'); near(v.Vn, 263.2, 0.1, 'V_cr (published 263.2 kip)');
});

// [2A] Sec. 8.2.2, Section 2, steel only, bottom flange in compression, L_b = 10 ft, C_b = 1.30: D_c 19.37 in (20.62 - 1.25), y 25.24 in, M_p
// 49,192 kip-in (4099 kip-ft), D_cp 16.76 in, 2D_cp/t_w 67.04 < lambda_pw 81.53 (compact web), R_pc 1.026, R_pt 1.192, r_t 4.286 in, L_p 103.2 in,
// F_yr 35 ksi, J 17.96 in^4, h 43.19 in, L_r 407.4 in, M_nc = R_pc M_yc = 49,176 kip-in = 4098 kip-ft (the LTB equation gives more), F_nc 51.3 ksi.
// lambda_f = 16/(2 x 1.25) = 6.40 <= lambda_pf = 9.15 (Sec. 8.2.1.1). V_cr = 0.645(0.58)(50)(42)(0.5) = 392.8 kip (Sec. 8.2.1.4).
// Differences: S_xc. The example's 958.6 in^3 does not follow from its own I (19,616 in^4) and NA (20.62 in above the bottom): 19,616/20.62 =
// 951.3; the zone's 951.57 is I/c of the same plates. Hence R_pc 1.0336 (= M_p/M_yc) against 1.026 and F_nc 51.68 against 51.3 ksi; M_nc is
// R_pc M_yc = M_p in both (49,179 vs 49,176 kip-in). L_p 113.54 = 103.2 x 1.1; L_r 505.68 in (F_yr 25 ksi) against 407.4: edition.
test('[2A] Section 2, steel only (constructibility, App. A6): lambda_f, lambda_pf, Dc, Dcp, Rpt, rt, Lp, Lr, Mnc, Vn', () => {
  const s = X.steelPlateSection(S2), r = X.steelIFlexure(s, { Fy: 50, comp: 'bot', Lb: 120, Cb: 1.30 });
  near(s.Ix, 19616, 2, 'I'); near(s.d - s.ybar, 20.62, 0.01, 'NA above the bottom'); near(s.Sbot, 951.57, 0.005, 'S_xc = I/c (958.6 in the example)'); near(s.Stop, 825.6, 0.15, 'S_xt');
  near(r.lamF, 6.40, 1e-9, 'lambda_f'); near(r.lamPf, 9.15, 0.005, 'lambda_pf');
  near(r.Dc, 19.37, 0.01, 'D_c'); near(r.Dcp, 16.76, 0.015, 'D_cp'); assert.equal(r.webCompact, true); rel(r.Mp, 49192, 0.0005, 'M_p (example from y rounded to 25.24 in)');
  near(r.Rpt, 1.192, 0.001, 'R_pt'); near(r.Rpc, r.Mp / r.Myc, 1e-12, 'R_pc = M_p/M_yc (compact web)'); near(r.rt, 4.286, 0.0005, 'r_t');
  near(r.J, 17.96, 0.005, 'J'); near(r.h, 43.19, 0.005, 'h'); near(r.Lp / 1.1, 103.2, 0.05, 'L_p / 1.1 = the 5th Ed. L_p'); near(r.Lr, 505.68, 0.01, 'L_r (10th Ed.; 407.4 in the example)');
  near(r.RM, 49176, 5, 'R_pc M_yc (published 49,176 kip-in)'); near(r.Mltb, r.RM, 1e-9, 'M_nc(LTB) capped at R_pc M_yc, as published');
  const z = X.steelZoneCaps(Z({ ...S2, Lb: 10, Cb: 1.30 }));
  near(z.MnNeg, 4098.2, 1e-9, 'zone Mn- (published 4098 kip-ft)'); near(r.Mn / r.Sxc, 51.68, 0.005, 'F_nc = M_nc/S_xc (51.3 ksi in the example: S_xc)');
  near(z.Vn, 393.0, 1e-9, 'zone V_n'); const v = X.steelIVn(s, 50, 0); near(v.C, 0.645, 0.0005, 'C'); near(v.Vn, 392.8, 0.2, 'V_cr (published 392.8 kip)');
});

// Composite zone, positive M_n (compPlasticPos; deck bars left out, as both examples do).
// [2A] Sec. 8.1.1.3: b_s = 102 in stated, but P_s = 0.85(4.0)(102)(8) = 2774 kip, while the example uses P_s = 2611 kip = 0.85(4.0)(96)(8):
//   y = 8(2444)/2611 = 7.49 in, M_p = 77,016 kip-in = 6418 kip-ft; D_t = 8 + 2 + 42 + 1.25 = 53.25 in, D_p = 7.49 > 0.1D_t, M_n = 6418(1.07 - 0.7(7.49)/53.25)
//   = 6235 kip-ft; 0.42D_t = 22.37 in. The zone with b_eff = 96 in reproduces these; with 102 in it gives M_p 6462.4, M_n 6316.1 kip-ft.
// [NHI] Steps 3.8 and 3.10: Y = 6.26 in, M_p 7538 kip-ft (exact 7535.4 from unrounded forces), D_p <= 0.1D_t, M_n = M_p but <= 1.3R_hM_y = 6080 kip-ft.
//   The zone's plastic M_n is 7535.4; with the staged moments entered it applies Eq. 6.10.7.1.2-3 (IXMY, 2026-12-22; next test). Its D_t
//   counts the haunch above the steel (66.375 in; the example's 63.625 leaves it out), same M_n here.
test('[2A] / [NHI] composite zone, positive Mp, Dp, Dt and Mn (6.10.7.1.2)', () => {
  const C2A = { ...S1, Fy: 50, fc: 4, ts: 8, th: 1.25 };
  const p96 = X.compPlasticPos({ ...C2A, bEff: 96 }), p102 = X.compPlasticPos({ ...C2A, bEff: 102 });
  near(p96.Pc, 2611, 0.5, 'P_s with b = 96 in'); near(p96.Ps, 2444, 0.5, 'P_c + P_w + P_t'); near(p96.yPNA, 7.49, 0.005, 'D_p (from the top of the deck)');
  near(p96.Dt, 53.25, 1e-9, 'D_t'); rel(p96.Mp, 6418, 0.0005, 'M_p (published 6418 kip-ft)'); near(p96.Mn, 6235, 0.5, 'M_n (published 6235 kip-ft)'); assert.equal(p96.ductOK, true);
  near(p102.Mp, 6462.4, 1e-9, 'M_p with the stated b = 102 in (zone value pinned)'); near(p102.Mn, 6316.1, 1e-9, 'M_n with b = 102 in');
  const zc = X.steelZoneCaps({ type: 'composite', ...C2A, bEff: 96, Lb: 20, Cb: 1 }); near(zc.MnPos, 6235.2, 1e-9, 'composite zone Mn+');
  const n = X.compPlasticPos({ Fy: 50, fc: 4, bEff: 117, ts: 8, th: 2.75, d: 55.625, tw: 0.5, bfTop: 14, tfTop: 0.75, bfBot: 14, tfBot: 0.875 });
  near(n.yPNA, 6.26, 0.01, 'NHI D_p'); near(n.Mp, 7535.4, 1e-9, 'NHI M_p (published 7538 from rounded arms)'); rel(n.Mp, 7538, 0.0005, 'NHI M_p vs published');
  near(n.Dt, 66.375, 1e-9, 'NHI D_t with the haunch above the steel (63.625 in the example)'); assert.equal(n.redDpDt, 1);
  near(n.Mn, 7535.4, 1e-9, 'NHI plastic M_n, before the 1.3R_hM_y limit (compPosLimit)');
});

// IXMY (2026-12-22): staged M_y (Art. D6.2.2) and M_n <= 1.3R_hM_y (Eq. 6.10.7.1.2-3), 10th Ed. = 5th / 7th Ed. on this point.
// [NHI] Table 3-4 and Step 3.10 (pp. 3-16, 3-46, 3-47): M_DC1 1208, M_DC2 192, M_DW 233 kip-ft; bottom flange S_NC 877.6, S_LT 1208.2, S_ST 1316.2 in^3; top
//   821.7, 3907.1, 17775.1 in^3; M_D1 1510, M_D2 590, M_AD 2577, M_ybot 4677, M_ytop 40,814 kip-ft; M_n = 1.3(1.0)(4677) = 6080 kip-ft (governs).
// [2A] Sec. 8.1.1.4 (pp. 36-37), b = 102 in: M_DC1 738, M_DC2 147, M_DW 120 kip-ft; S_NC 887.7, S_LT 1159, S_ST 1248 in^3; M_AD = 42,136 kip-in = 3511 kip-ft.
//   Its sum prints M_AD as 3489 and M_y = 4776 kip-ft; with its own 3511 the sum is 922.5 + 363.75 + 3511.3 = 4797.6 kip-ft, which the zone matches (4795.3).
//   Its positive section is not limited (moment redistribution example: the exception of Art. B6.2 is met): zone with posSpan 'contB6' keeps 6235 kip-ft at b = 96 in.
const NHI = { type: 'composite', Fy: 50, fc: 4, bEff: 117, ts: 8, th: 2.75, d: 55.625, tw: 0.5, bfTop: 14, tfTop: 0.75, bfBot: 14, tfBot: 0.875, Lb: 20 };
const NHIM = { myDC1: 1208, myDC2: 192, myDW: 233 };
test('[NHI] / [2A] staged yield moment (D6.2.2) and Mn <= 1.3RhMy (6.10.7.1.2-3)', () => {
  const y = X.compYieldPos({ ...NHI, ...NHIM }); assert.equal(y.ok, true); assert.equal(y.n, 8);
  near(y.s.Sbot, 877.6, 0.05, 'S_NC bottom'); near(y.lt.Sbot, 1208.2, 0.05, 'S_LT bottom'); near(y.st.Sbot, 1316.2, 0.05, 'S_ST bottom');
  near(y.s.Stop, 821.7, 0.05, 'S_NC top'); near(1 / y.lt.invStop, 3907.1, 0.05, 'S_LT top'); near(1 / y.st.invStop, 17775.1, 0.5, 'S_ST top');
  near(y.lt.I, 51331.2, 0.5, 'I (3n)'); near(y.st.I, 68167.2, 0.5, 'I (n)');
  near(y.MD1 / 12, 1510, 1e-9, 'M_D1'); near(y.MD2 / 12, 589.5, 1e-9, 'M_D2 (590)'); near(y.MADb / 12, 2577, 0.5, 'M_AD'); near(y.Myb / 12, 4677, 0.5, 'M_ybot'); rel(y.Myt / 12, 40814, 1e-4, 'M_ytop');
  const z = X.steelZoneCaps({ ...NHI, ...NHIM, posSpan: 'cont' });
  near(z.MnPos, 6080, 0.05, 'zone M_n+ = published 6080 kip-ft (7535.4 before)'); assert.equal(z.warn.length, 0);
  assert.ok(z.basis.pos.endsWith('; Mn ≤ 1.3·Rh·My = 6080.0 ft·k (Eq. 6.10.7.1.2-3) governs'), z.basis.pos);
  assert.ok(z.basis.posW.at(-1).endsWith('1.3·Rh·My = 1.3×1.0×4676.9 = 6080.0 ft·k; Mn⁺ = min(7535.4, 6080.0) = 6080.0 ft·k.'), z.basis.posW.at(-1));
  const a2 = { type: 'composite', ...S1, fc: 4, ts: 8, th: 1.25, Lb: 20, myDC1: 738, myDC2: 147, myDW: 120 }, y2 = X.compYieldPos({ ...a2, bEff: 102 });
  near(y2.s.Sbot, 887.7, 0.25, '[2A] S_NC'); near(y2.lt.Sbot, 1159, 1, '[2A] S_LT'); near(y2.st.Sbot, 1248, 1, '[2A] S_ST'); rel(y2.MADb, 42136, 0.001, '[2A] M_AD (kip-in)'); rel(y2.My / 12, 4797.6, 0.001, '[2A] M_y');
  near(X.steelZoneCaps({ ...a2, bEff: 96, posSpan: 'contB6' }).MnPos, 6235.2, 1e-9, '[2A] exception: not limited');
});
test('IXMY: when the limit applies, what is said without the inputs, noncompact sections', () => {
  const caps = o => X.steelZoneCaps({ ...NHI, ...o }), W = c => c.warn.join('\n');
  // saved zones (no new field): same Mn, and a plain warning
  const old = caps({}); near(old.MnPos, 7535.4, 1e-9, 'without inputs: unchanged'); assert.equal(old.warn.length, 1);
  assert.match(W(old), /1\.3·Rh·My .*has NOT been checked.*If the span is continuous, Mn⁺ = 7535\.4 ft·k may be too high/);
  assert.match(W(caps({ posSpan: 'cont' })), /has NOT been checked.*This is a continuous span, so Mn⁺ = 7535\.4 ft·k may be too high/);
  assert.match(W(caps({ posSpan: 'cont', myDC1: 1208, myDC2: 192 })), /Enter M_DC1, M_DC2 and M_DW/);                         // one moment missing: not applied
  for (const s of ['simple', 'contB6']) { const c = caps({ ...NHIM, posSpan: s }); near(c.MnPos, 7535.4, 1e-9, s); assert.equal(c.warn.length, 0); }
  const un = caps(NHIM); near(un.MnPos, 6080, 0.05, 'span not stated, moments entered: limit applied'); assert.ok(un.basis.pos.includes('span type not stated'));
  near(caps({ ...NHIM, posSpan: 'cont', bfTop: 0 }).MnPos, 0, 1e-9, 'no plates and no Zx: nothing computed');
  assert.match(W(X.steelZoneCaps({ type: 'composite', Fy: 50, d: 24, tw: 0.44, ZxPos: 200, fc: 4, bEff: 96, ts: 8, ...NHIM, posSpan: 'cont' })), /has NOT been checked.*flange plates/);
  // the limit does not raise a lower Dp/Dt-reduced value
  const small = { ...NHI, bEff: 30, myDC1: 100, myDC2: 0, myDW: 0, posSpan: 'cont' }, pp = X.compPlasticPos(small); assert.ok(pp.redDpDt < 1);
  assert.equal(X.steelZoneCaps(small).MnPos, Math.min(pp.Mn, +(1.3 * X.compYieldPos(small).My / 12).toFixed(1)));
  // noncompact web: first yield with the inputs, flagged without
  const nc = { Fy: 70, tw: 0.3, bEff: 40, posSpan: 'cont' }, n0 = caps(nc), n1 = caps({ ...nc, ...NHIM });
  near(n0.MnPos, 6450.3, 1e-9, 'noncompact, no inputs: unchanged'); assert.match(W(n0), /unconservative/); near(n1.MnPos, 5513.2, 1e-9, 'noncompact: RhMy'); assert.ok(n1.basis.pos.includes('6.10.7.2.2'));
  assert.match(W(caps({ Fy: 100 })), /Fy above 70 ksi, not a compact section/);
  // factored dead load alone yields the flange
  assert.match(W(caps({ myDC1: 4000, myDC2: 0, myDW: 0, posSpan: 'cont' })), /factored dead load alone yields/);
});
// Independent check of the transformed sections: strips 0.001 in deep, neutral axis by bisection on the first moment of area (no code shared
// with the tool), one case with the neutral axis in the steel and one with it in the deck (concrete below it not counted).
test('IXMY: transformed sections and My against a strip integration', () => {
  const strip = (z, nn) => { const yT = z.ts + z.th, H = yT + z.d, h = 0.001, st = [];
    const bs = y => { const q = y - yT; return q < 0 ? 0 : q < z.tfTop ? z.bfTop : q > z.d - z.tfBot ? z.bfBot : z.tw; };
    for (let y = h / 2; y < H; y += h) st.push([y, y < z.ts ? z.bEff / nn : 0, bs(y)]);
    const Q = c => st.reduce((s, [y, bc, b]) => s + ((y < c ? bc : 0) + b) * (y - c) * h, 0);
    let lo = 0, hi = H; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Q(m) > 0) lo = m; else hi = m; }
    const c = (lo + hi) / 2, I = st.reduce((s, [y, bc, b]) => s + ((y < c ? bc : 0) + b) * (y - c) ** 2 * h, 0);
    return { c, I, yT, H }; };
  const beam = { type: 'composite', Fy: 50, fc: 4, bEff: 120, ts: 10, th: 0, d: 20.99, tw: 0.35, bfTop: 6.53, tfTop: 0.535, bfBot: 6.53, tfBot: 0.535, myDC1: 50, myDC2: 10, myDW: 10 };
  for (const z of [{ ...NHI, ...NHIM }, beam]) {
    const y = X.compYieldPos(z), a = strip(z, 24), b = strip(z, 8), s = strip(z, 1e12);
    for (const [u, v, k] of [[y.lt, a, '3n'], [y.st, b, 'n']]) { near(u.yb, v.c, 0.002, 'neutral axis ' + k); rel(u.I, v.I, 2e-4, 'I ' + k); }
    const Sn = s.I / (s.H - s.c), Sl = a.I / (a.H - a.c), Ss = b.I / (b.H - b.c), D1 = 1.25 * z.myDC1 * 12, D2 = (1.25 * z.myDC2 + 1.5 * z.myDW) * 12;
    rel(y.My, D1 + D2 + Ss * (z.Fy - D1 / Sn - D2 / Sl), 3e-4, 'M_y');
  }
  assert.ok(X.compYieldPos(beam).st.yb < 10 && X.compYieldPos(beam).Myt === null, 'neutral axis in the deck');
});

// [NHI] Step 3.11, pier web 54 x 1/2 (D/t_w = 108): unstiffened C = 0.390, V_n = 305.6 kip; interior panel d_o = 120 in, k = 6.0, C = 0.469,
// 2Dt_w/(b_fc t_fc + b_ft t_ft) = 0.73 <= 2.5, V_n = 515.8 kip (Eq. 6.10.9.3.2-2, same in the 10th Ed.). Zone d = 2.75 + 54 + 2.5 = 59.25 in.
test('[NHI] Step 3.11: zone Vn, unstiffened and with do = 120 in', () => {
  const P = { d: 59.25, tw: 0.5, bfTop: 14, tfTop: 2.5, bfBot: 14, tfBot: 2.75, Lb: 20 };
  const u = X.steelZoneCaps(Z(P)), s = X.steelZoneCaps(Z({ ...P, do: 120 }));
  near(u.Vn, 305.6, 1e-9, 'V_n unstiffened (published 305.6 kip)'); near(s.Vn, 515.9, 1e-9, 'V_n stiffened (published 515.8 kip; 515.86 unrounded)');
  assert.ok(u.basis.v.includes('C=0.390') && s.basis.v.includes('C=0.469 (stiffened)'), u.basis.v + ' / ' + s.basis.v);
});
