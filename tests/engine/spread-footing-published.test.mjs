// Spread Footing.html against published worked examples (verification run 2026-12-13, SF-2; pending/Spread Footing.md "Verification
// against published worked examples"). The tool's own vesicCapacity() is read from the page and run unchanged in a vm context.
// Only numbers and citations are used here; no text, table or figure of the sources is copied.
//
// Sources:
//   [GEC6] FHWA, Geotechnical Engineering Circular No. 6, "Shallow Foundations" (FHWA-SA-02-054, 2002), Appendix B, Example 1 (interior
//          bridge pier on a spread footing, native soil; Service Load Design), pp. B-3 to B-15, and its LRFD rework, Appendix C, Example C-1,
//          Step 12 (Strength I), pp. C-26 to C-28 (AASHTO LRFD 1998).
//   [HI98] FHWA HI-98-032, "LRFD for Highway Bridge Substructures" Reference Manual (NHI 13068, 2001; AASHTO LRFD 1st Ed.), §8.5 (footing
//          design on soil by LRFD and ASD), worked in Appendix B.6, Step 3 (bearing on clay), Tables 8-15 and 8-16.
// The tool follows AASHTO LRFD 10th Ed. 10.6.3.1.2a (Vesic form: N_q, N_c, N_gamma = 2(N_q + 1) tan phi, shape factors on B'/L', load
// inclination, water by Table 10.6.3.1.2a-2) and reports q_ult and q_all = q_ult / FS (its bearing check is ASD); the resistance factors
// of the LRFD examples are therefore not compared. Units: the tool works in ft and kip; the examples are SI (1 m = 3.28084 ft).
//
// [GEC6] Example 1: phi 35 deg (Unit 2, silty sand), gamma 19.6 kN/m3, D_f 2.3 m (q = 45.1 kPa), water 9.1 m below the ground, square
//   footing, no depth factor (cohesive soil above the base), c = 0. Published: N_q 33.3, N_gamma 48.0, s_q 1.7, s_gamma 0.6, C_wq 1.0,
//   C_wgamma 0.9 (GEC 6 Eqn. 5-10 evaluated once for an upper-bound width of 6 m), q_ult = 2553 kPa + 254 B_f.
//   Tool: N_q 33.30, N_gamma 48.03, s_q 1.700, s_gamma 0.600 (concentric), q-term 2552.0 kPa: MATCH. The gamma-term differs only by the
//   water rule: the tool interpolates the unit weight between D_f and D_f + 1.5B (10th Ed. Table 10.6.3.1.2a-2) at the actual width, the
//   example uses the GEC 6 factor C_wgamma = 0.9 for all widths. At B = 6.0 m: tool gamma_eff 17.20 kN/m3 (0.878 gamma), term 1487.4 kPa
//   vs 254(6) = 1524 (-2.4 %); at B = 4.9 m: 18.87 kN/m3 (0.963 gamma), 1332.0 vs 1244.6 (+7.0 %). DIFFERENCE explained (method).
//   Final 4.9 m x 4.9 m footing, P 8070 kN, e 0.077 / 0.117 m: B' x L' = 4.75 x 4.67 m, q_applied = 364 kPa; tool 4.746 x 4.666 m,
//   364.4 kPa. MATCH.
// [GEC6] Example C-1, Step 12 (Strength I): 5 m x 5 m, P 10,923 kN, e 0.089 / 0.117 m: B' 4.82, L' 4.766 m, A' 23.0 m2, q_applied 475 kPa
//   (tool 4.822 x 4.766 m, 475.3 kPa: MATCH); q_ult = 254(4.766) + 2553 = 3764 kPa, tool 3863.1 kPa (+2.6 %: the water rule above and the
//   shape factors on the actual B'/L' = 0.988, s_q 1.692, s_gamma 0.605, where the example keeps 1.7 / 0.6). phi = 0.35 (1998) is not used
//   by the tool (10th Ed. Table 10.5.5.2.2-1 gives 0.45 for the theoretical method in sand).
// [HI98] §8.5 / B.6, Strength I-b: wall footing on clay, c = 150 kPa, phi = 0, D_f 1.0 m, gamma 17.265 kN/m3, V 461.0, H 125.2 kN/m,
//   B' = 2X_o = 2.92 m: the example's q_ult = c N_cm + gamma D_f N_qm = 150(3.08) + 17.265(1.0)(0.45) = 469.8 kPa, factored bearing
//   stress 158 kPa. Tool (strip as L = 100 m, e = 0.04 m): q = 157.9 kPa (MATCH); N_cm = N_c s_c i_c = 5.14(1.006)(0.890) = 4.60 by the
//   10th Ed. inclination factor i_c = 1 - nH/(c B'L' N_c) (Eq. 10.6.3.1.2a-5 / -7 form, n = 1.97), q_ult 707.6 kPa. The example's
//   N_cm = 3.08 (= 5.14 x 0.60) and N_qm = 0.45 come from the 1st Ed. reduction for inclined loads. DIFFERENCE explained (edition: the
//   1st Ed. inclined-load factors are not in the 10th Ed.); the tool's value is the 10th Ed. one, checked here by hand.
// Not compared: settlement (Hough, consolidation), sliding (the tool's sliding is its own ASD check), [HI98] §8.4 (an exercise on
//   q_R A' = sum of factored loads with a given q_ult; no bearing-capacity calculation), GEC 6 Examples B-2 to B-5 (not taken: bounded
//   to three comparisons). The structural ACI footing design is not in these examples (X-4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'Spread Footing.html'), 'utf8');
const grab = name => { const i = html.indexOf('function ' + name + '('); assert.ok(i > 0, name); let d = 0, k = html.indexOf('{', i);
  for (; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) break; } } return html.slice(i, k + 1); };
const c = {}; vm.createContext(c); vm.runInContext(grab('vesicCapacity'), c);
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol + 1e-12, `${m}: ${a} vs ${b} (tol ${tol})`);
const M = 3.28084, KCF = 6.365882 / 1000, KN = 0.2248089, KPA = 1 / 47.880259;   // ft per m; kcf per kN/m3; kip per kN; ksf per kPa
const gec = B => ({ B: B * M, L: B * M, Df: 2.3 * M, phi: 35 * Math.PI / 180, c: 0, gs: 19.6 * KCF, gw: 9.8 * KCF, dw: 9.1 * M, FSb: 3, useD: false });
const run = (ctx, P, H, ex, ey) => c.vesicCapacity(ctx, P * KN, H * KN, ex * M, ey * M, 0);

test('GEC 6 Example 1: N_q 33.3, N_gamma 48.0, s_q 1.7, s_gamma 0.6, q 45.1 kPa, q-term 2553 kPa (concentric, 4.9 m square)', () => {
  const r = run(gec(4.9), 8070, 0, 0, 0);
  near(r.Nq, 33.3, 0.05, 'N_q'); near(r.Ng, 48.0, 0.05, 'N_gamma (2(N_q + 1) tan phi)'); near(r.sq, 1.7, 0.001, 's_q'); near(r.sg, 0.6, 1e-12, 's_gamma');
  near(r.q_sur / KPA, 45.1, 0.05, 'q = gamma D_f'); assert.equal(r.useD, false); near(r.dq, 1, 0, 'd_q = 1 (cohesive soil above the base)');
  near(r.T2 / KPA, 2553, 1.5, 'q-term vs published 2553 kPa'); near(r.T1, 0, 0, 'c = 0');
});

test('GEC 6 Example 1: gamma-term, tool water rule (Table 10.6.3.1.2a-2) vs the example\'s C_wgamma 0.9: 1487.4 vs 1524 kPa (6 m), 1332.0 vs 1244.6 (4.9 m)', () => {
  const r6 = run(gec(6), 8070, 0, 0, 0), r49 = run(gec(4.9), 8070, 0, 0, 0);
  assert.equal(r6.gwCase, 2); near(r6.g_eff / KCF, 9.8 + 9.8 * (9.1 - 2.3) / (1.5 * 6), 1e-6, 'gamma_eff at 6 m (interpolated)');
  near(r6.T3 / KPA, 1487.4, 0.1, 'gamma-term at 6 m, tool'); near(254 * 6, 1524, 0, 'published 254 B at 6 m');
  near(0.5 * 19.6 * 48.0 * 0.9 * 0.6, 254, 0.1, 'published coefficient 254 = 0.5 gamma N_gamma C_wgamma s_gamma');
  near(0.5 + 0.5 * 9.1 / (1.5 * 6 + 2.3), 0.9, 0.01, 'the example\'s C_wgamma (GEC 6 Eqn. 5-10, B = 6 m)');
  near(r49.T3 / KPA, 1332.0, 0.1, 'gamma-term at 4.9 m, tool (the example 254 x 4.9 = 1244.6)');
});

test('GEC 6 Example 1, final 4.9 m footing (B\' 4.75 x L\' 4.67 m, 364 kPa) and Example C-1 Strength I (4.82 x 4.766 m, 475 kPa, q_ult 3764 vs 3863)', () => {
  const b1 = run(gec(4.9), 8070, 0, 0.077, 0.117);
  near(b1.Bp / M, 4.746, 0.001, 'B\''); near(b1.Lp / M, 4.666, 0.001, 'L\''); near(b1.qeff / KPA, 364, 0.5, 'q_applied vs published 364 kPa');
  const c1 = run(gec(5), 10923, 0, 0.089, 0.117);
  near(c1.Ae / M / M, 23.0, 0.05, 'A\''); near(c1.qeff / KPA, 475, 0.5, 'q_applied vs published 475 kPa');
  near(c1.Beff / M, 4.766, 0.001, 'B\' (the smaller effective side, as the example)');
  near(c1.qult / KPA, 3863.1, 0.1, 'q_ult, tool'); near(254 * 4.766 + 2553, 3764, 0.5, 'published q_ult');
  near(c1.sq, 1 + (4.766 / 4.822) * Math.tan(35 * Math.PI / 180), 0.0005, 's_q on B\'/L\' (the example keeps 1.7)');
});

test('HI-98-032 §8.5 (B.6), Strength I-b on clay: bearing stress 158 kPa; N_cm 4.60 (10th Ed. i_c) vs the 1st Ed. 3.08, q_ult 707.6 vs 469.8 kPa', () => {
  const L = 100, cx = { B: 3 * M, L: L * M, Df: 1 * M, phi: 0, c: 150 * KPA, gs: 17.265 * KCF, gw: 9.8 * KCF, dw: 1 * M, FSb: 3, useD: false };
  const r = run(cx, 461.0 * L, 125.2 * L, 0.04, 0);
  near(r.Bp / M, 2.92, 1e-9, 'B\' = 2X_o'); near(r.qeff / KPA, 158, 0.5, 'factored bearing stress vs published 158 kPa');
  near(r.Nc, 5.14, 0, 'N_c (phi = 0)');
  near(r.ic, 1 - r.m * (125.2 * L * KN) / (r.Ae * (150 * KPA) * 5.14), 1e-12, 'i_c = 1 - nH/(c A\' N_c) by hand');
  near(r.Nc * r.sc * r.ic, 4.60, 0.005, 'N_cm, tool'); near(r.qult / KPA, 707.6, 0.1, 'q_ult, tool');
  near(150 * 3.08 + 17.265 * 1.0 * 0.45, 469.8, 0.05, 'published q_ult (1st Ed. N_cm 3.08, N_qm 0.45)'); near(5.14 * 0.60, 3.08, 0.005, '3.08 = 5.14 x 0.60');
});
