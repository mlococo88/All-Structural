// Pile Designer.html against published worked examples (verification run 2026-12-13, PD-4; pending/Pile Designer.md "Verification against
// published worked examples"). The page's main inline script runs in a vm context, as in pile-soft-surface.test.mjs; nothing in the tool is
// changed. Only numbers and citations are used here; no text, table or figure of the source is copied.
//
// Source: FHWA, "Load and Resistance Factor Design (LRFD) for Highway Bridge Substructures", Reference Manual and Participant Workbook,
// FHWA HI-98-032 (NHI course 13068), July 2001: Section 9.4 (pile designs compared by ASD and LRFD, Step 3, SPT method after Meyerhof,
// pp. 9-26 to 9-29, Figure 9-3) and Section 9.6 (Design Example 1, pile support for a bridge pier, Steps 4 and 5, pp. 9-43 to 9-44).
// The manual is written to the AASHTO LRFD 1st Ed. (1994) with interims (articles cited as A10.7.3.4.2 etc.); the tool follows the 10th Ed.
// (2024). Edition differences are stated with each comparison.
//
// 9.4, Step 3 (closed-end steel pipe, 460 mm O.D., driven 12 m into sand; side over 11.00 m):
//   - The example's tip q_p = 8800 kPa is the 1st Ed. limiting value q_l = 0.4 N_corr (MPa) for sand, so N_corr = 22 at the tip; its side
//     q_s = 28 kPa is the 1st Ed. displacement-pile value 0.0019 N-bar (MPa), so N-bar = 14.74.
//   - Tool (hpileGeoCapacity, the H-pile SPT method, N1,60 entered directly, nBasis "N160"): tip q_p = min(0.8 N1,60 D_b / D, q_L) with
//     q_L = 8 N1,60 ksf (10th Ed. Eqs. 10.7.3.8.6g-1, -2): 8(22) = 176 ksf = 8427 kPa vs 8800 kPa (-4.2 %). The 1st Ed. limit 0.4 N MPa =
//     8.354 N ksf; the 10th Ed. rounds it to 8 N ksf. DIFFERENCE explained (edition and unit rounding; the tool is the more conservative).
//   - Side: the tool's H-pile side is the nondisplacement value q_s = N1,60/50 ksf (10th Ed. Eq. 10.7.3.8.6g-3): 14.74/50 = 0.295 ksf =
//     14.1 kPa, half the example's 28 kPa, because the example's pile is a closed-end pipe (a displacement pile: N1,60/25 ksf, 10th Ed.
//     Eq. 10.7.3.8.6g-2, = 28.2 kPa, matching the 1st Ed. 0.0019 N MPa = N/25.2 ksf). The tool has no displacement-pile option (pipe piles
//     are a future module, pending log). DIFFERENCE explained (pile type), checked by the factor 2.
//   - Overburden correction: the 1st Ed. C_N = 0.77 log10(1.92 / sigma'_v [MPa]) and the tool's 0.77 log10(40 / sigma'_v [ksf]) agree
//     (1.92 MPa = 40.1 ksf); at the 12 m tip with Figure 9-3 unit weights (18.9 kN/m3 to the water table at 2 m, 20.0 kN/m3 below):
//     sigma'_v = 139.7 kPa, C_N = 0.876 (both), so N_corr = 22 needs N = 25.1 in Figure 9-3, which is what the figure's design line gives.
//   - Resistance factor: the example uses phi_qp = phi_qs = 0.45 for the SPT method (1st Ed. Table A10.5.5-2, lambda_v); the tool's
//     default is 0.30 (10th Ed. Table 10.5.5.2.3-1, SPT method, side and tip). DIFFERENCE explained (edition).
// 9.6, Steps 4 and 5 (HP 310 x 110 = HP12X74, F_y 250 MPa, end bearing on rock, soil-braced): A_s 0.0141 m2, S_x 0.00154 m3, S_y 0.00050 m3:
//   tool (AISC v16.0 table) 21.8 in2 = 0.01406 m2, 93.8 in3 = 0.001537 m3, 30.4 in3 = 0.000498 m3. MATCH. Nominal axial P_n = F_y A_s:
//   example 250 000 x 0.0141 = 3525 kN; tool (hpColPn, no buckling length, nonslender) 36.26 ksi x 21.8 = 790.5 kip = 3516 kN (-0.3 %,
//   the example's area rounded to 0.0141 m2). MATCH. Factored: the example takes phi_c = 0.45 (good driving, 1st Ed.), P_r = 1586 kN; the
//   10th Ed. (6.5.4.2) gives phi_c = 0.60 (good driving) or 0.50 (severe), so 2110 / 1758 kN: DIFFERENCE explained (edition). The example's
//   interaction factors (phi_ci 0.60, phi_fi 0.85 after Davisson et al.) are its own choice, not AASHTO's; not compared.
// Not compared: 9.4 CPT (Nottingham and Schmertmann; not in the tool), the load test and the ASD tables; 9.5 Nordlund (not in the tool;
// future update); 9.6 GROUP analysis results (pile loads from a nonlinear group program).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const FILE = path.join(ROOT, 'Pile Designer.html');
function loadPage() {
  const lines = fs.readFileSync(FILE, 'utf8').split('\n');
  let a = -1;
  for (let j = 0; j < lines.length - 1; j++) if (lines[j].trim() === 'const {' && lines[j + 1].trim() === 'useState,') { a = j; break; }
  assert.ok(a > 0, 'main script found');
  let b = a; while (!/^\s*<\/script>/.test(lines[b])) b++;
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const store = {};
  const React = new Proxy({ useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect() {}, useLayoutEffect() {}, useRef: v => ({ current: v }),
    useMemo: f => f(), useCallback: f => f, useReducer: (r, v) => [v, () => {}], createElement: () => null, Fragment: 'F', forwardRef: f => f, memo: f => f,
    createContext: v => ({ Provider: 'P', _v: v }), useContext: c => c && c._v }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(),
    document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { hpileGeoCapacity, sptCN, sptSigmaV, hpileSection, hpColPn, HP_AISC };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol + 1e-12, `${m}: ${a} vs ${b} (tol ${tol})`);
const M = 3.28084, KPA = 47.880259;          // ft per m; kPa per ksf
const D_in = 460 / 25.4;                      // 460 mm pile, in.
const sand = (top, N, gamma) => ({ topDepth: top, type: 'sand', staticType: 'sand', N60: N, gamma: gamma || 120 });
// pile head 1 m below grade, toe at 12 m: side over 11.00 m (Example 9.4, Eq. 9-20)
const geo = (layers, nBasis) => P.hpileGeoCapacity({ layers, d: D_in, bf: D_in, embedTop: 1 * M, embedLen: 11 * M, smallGroup: false, scour: 0, nBasis });

test('HI-98-032 9.4 Step 3: SPT tip, N_corr 22 -> 10th Ed. q_L = 8N ksf = 8427 kPa vs the 1st Ed. 0.4N MPa = 8800 kPa (-4.2 %)', () => {
  assert.ok(Math.abs(8800 / 1000 / 0.4 - 22) < 1e-9, 'N_corr implied by the example');
  const g = geo([sand(0, 22)], 'N160');
  assert.equal(g.tipIsClay, false); near(g.Db, 11 * M, 1e-9, 'D_b (sand from the pile head down)');
  near(g.tipSpt.qpRaw, 0.8 * 22 * (11 * M) / (D_in / 12), 1e-9, '0.8 N D_b / D (not governing)');
  near(g.qL, 8 * 22, 1e-12, 'q_L = 8 N1,60 ksf'); near(g.qp, 176, 1e-12, 'q_p = q_L');
  near(g.qp * KPA, 8427, 1, 'q_p in kPa'); near(g.qp * KPA / 8800, 0.958, 0.001, 'tool / example');
  near(0.4 * 1000 / KPA, 8.354, 0.001, '1st Ed. limit 0.4 MPa per blow, in ksf');
  near(g.PHI.sand_stat, 0.30, 0, 'tool phi, SPT (10th Ed. Table 10.5.5.2.3-1; the example 0.45, 1st Ed.)');
});

test('HI-98-032 9.4 Step 3: SPT side, N-bar 14.74 -> tool (H-pile, nondisplacement) 14.1 kPa = half the example\'s 28 kPa (closed-end pipe)', () => {
  const N = 28 / 1000 / 0.0019; near(N, 14.74, 0.005, 'N-bar implied by the example');
  const g = geo([sand(0, N)], 'N160');
  near(g.rows.length, 1, 0, 'one layer'); near(g.rows[0].qs, N / 50, 1e-12, 'q_s = N1,60 / 50 ksf');
  near(g.rows[0].qs * KPA, 14.1, 0.05, 'q_s, kPa'); near(2 * g.rows[0].qs * KPA, 28, 0.3, 'x 2 (displacement pile, N/25 ksf) vs the example');
  near(g.rows[0].h, 11 * M, 1e-9, 'side length 11.00 m');
});

test('HI-98-032 9.4 Figure 9-3: C_N at the 12 m tip, 1st Ed. 0.77 log(1.92/sigma\'v MPa) = tool 0.77 log(40/sigma\'v ksf) = 0.876', () => {
  const pcf = k => k * 1000 / (9.81 * 16.0185);   // kN/m3 -> pcf
  const L = [sand(0, 5, pcf(18.9)), sand(2 * M, 25, pcf(20.0 - 9.81))];   // effective unit weight below the water table at 2 m
  const sv = P.sptSigmaV(L, 12 * M); near(sv * KPA, 2 * 18.9 + 10 * (20.0 - 9.81), 0.2, 'sigma\'_v at 12 m, kPa (139.7)');
  const cn = P.sptCN(sv); near(cn, 0.77 * Math.log10(1.92 / (sv * KPA / 1000)), 0.002, 'tool C_N vs 1st Ed. form'); near(cn, 0.876, 0.001, 'C_N');
  near(cn * 25.1, 22, 0.05, 'N = 25.1 at the tip gives the example\'s N_corr = 22');
  const g = geo(L, 'N60'); near(g.tipSpt.CN, cn, 1e-12, 'hpileGeoCapacity takes C_N at the toe'); near(g.qp, 8 * cn * 25, 1e-9, 'tip with the N60 basis');
});

test('HI-98-032 9.6 Steps 4/5: HP 310 x 110 (HP12X74) A_s, S_x, S_y and P_n = F_y A_s (A 3525 kN, tool 3516 kN)', () => {
  const T = P.HP_AISC.HP12X74, Fy = 250 / 6.894757;   // ksi
  const s = P.hpileSection({ d: T[1], bf: T[2], tf: T[3], tw: T[4], Fy, E: 29000, shape: 'HP12X74' });
  near(s.A * 0.0254 ** 2, 0.0141, 0.00005, 'A_s, m2'); near(s.Sx * 0.0254 ** 3, 0.00154, 0.000005, 'S_x, m3'); near(s.Sy * 0.0254 ** 3, 0.00050, 0.000005, 'S_y, m3');
  const c = P.hpColPn(s, 29000, Fy, Infinity);
  near(c.Pn, Fy * 21.8, 1e-9, 'P_n = F_y A_s (soil-braced, nonslender)'); near(c.Pn * 4.448222, 3516, 1, 'P_n, kN');
  near(c.Pn * 4.448222 / 3525, 0.9975, 0.001, 'tool / example (area rounding)');
  near(0.60 * c.Pn * 4.448222, 2110, 1, '10th Ed. phi_c 0.60 (good driving); the example 0.45 x 3525 = 1586');
});
