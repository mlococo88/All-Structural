// The MSE wall engine (apps/mse-wall/engine) against the worked examples of FHWA-HIF-24-002 (GEC 11, August 2023), Appendix C:
//   C1: 30 ft wall, level backfill, live load surcharge; steel strips (Coherent Gravity and Simplified Methods) and geogrid (Stiffness Method);
//   C2: 30 ft wall, 2H:1V slope behind; steel strips and three grades of geogrid.
// Only the inputs and the results are used here. Where a printed value does not follow from the printed inputs, the difference is explained.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const A = '../apps/mse-wall/engine/', C = loadShared('steps.js', A + 'model.js', A + 'loads.js', A + 'external.js', A + 'internal.js'), Mo = C.MSEModel, L = C.MSELoads, X = C.MSEExternal, I = C.MSEInternal;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs published ${b}`), col = (Y, k, W, t, m) => W.forEach((v, i) => near(typeof k === 'function' ? k(Y[i]) : Y[i][k], v, t, `${m}, layer ${i + 1}`));
const Z = [2.25, 3.75, 6.25, 8.75, 11.25, 13.75, 16.25, 18.75, 21.25, 23.75, 26.25, 28.75];
const make = (o, n) => { const P = Mo.defaults(); Object.assign(P.geom, { H: 30, L: 21 }, o.geom); Object.assign(P.back, o.back); Object.assign(P.load, { q: 250 }, o.load); Object.assign(P.soil.r, { g: 125, phi: 34, Cu: null }); Object.assign(P.soil.b, { g: 120, phi: 30 }, o.b); Object.assign(P.soil.f, { g: 120, phi: 30 });
  Object.assign(P.rein, { cls: 'strip', F0: 2 }, o.rein); P.crit.EHv = 1.35; if (o.crit) Object.assign(P.crit, o.crit); P.layers = Z.map((z, i) => ({ z, n: n[i], k: o.k ? o.k[i] : 0 })); return Mo.normalize(P); };
const geo = (types, o) => Object.assign({ rein: { cls: 'sheet', geo: 'ssm', types: types.map(t => Mo.rtype(Object.assign({ b: 48, RFcr: 2.6, Ci: 0.8, al: 1 }, t))), F0: null } }, o), all = n => Z.map(() => n);

test('GEC 11 Example C1: external stability', () => {
  const R = L.prep(make({}, all(2))), E = X.external(R), F = id => E.F.find(q => q.id === id); near(R.Kab, 0.297, 0.0006, 'K_ab'); near(R.Kar, 0.283, 0.0005, 'K_a');
  [['V1', 78.75, 826.88], ['V2', 5.25, 55.13], ['F1V', 5.49, 115.31], ['F1H', 15.09, 150.87], ['F2V', 0.76, 16.02], ['F2H', 2.10, 31.43]].forEach(([id, f, m]) => { near(F(id).F, f, 0.011, id); near(F(id).M, m, 0.2, `moment of ${id}`); });
  [['min', 2.85, 5.13, 1.33, 1.47], ['max', 2.54, 6.91, 1.45, 1.56], ['crit', 1.94, 5.64, 1.85, 2.05]].forEach(([k, s, sv, eb, e]) => { const q = E.C[k]; near(1 / q.rs, s, 0.011, `sliding capacity / demand, ${k}`); near(q.sv, sv, 0.011, `bearing pressure, ${k}`); near(q.eb, eb, 0.011, `e for bearing, ${k}`); near(q.e, e, 0.011, `eccentricity, ${k}`); });
  near(E.C.svc.sv, 4.90, 0.011, 'service pressure'); near(E.C.svc.eb, 1.29, 0.011, 'service e'); near(E.C.crit.V * E.mu, 50.99, 0.05, 'sliding resistance'); near(E.C.crit.H, 26.30, 0.02, 'sliding force');
});

const LE1 = [12, 12, 12, 12, 12, 12, 12.75, 14.25, 15.75, 17.25, 18.75, 20.25];
test('GEC 11 Example C1: steel strips, Coherent Gravity Method', () => {
  const r = I.internal(L.prep(make({}, [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3]))), Y = r.layers, t = r.T[0]; near(t.Er, 0.055, 0.0006, 'steel lost'); near(t.Ac, 0.20, 0.003, 'area'); near(0.75 * t.R, 9.07, 0.02, 'factored strength of a strip');
  col(Y, 'Le', LE1, 0.006, 'L_e'); col(Y, 'F', [1.85, 1.75, 1.59, 1.42, 1.25, 1.09, 0.92, 0.76, 0.67, 0.67, 0.67, 0.67], 0.006, 'F*');
  col(Y, 'K', [0.423, 0.411, 0.391, 0.372, 0.352, 0.332, 0.312, 0.293, 0.283, 0.283, 0.283, 0.283], 0.0011, 'K'); col(Y, 'e', [0, 0, 0, 0, 0.04, 0.12, 0.24, 0.38, 0.54, 0.73, 0.94, 1.17], 0.011, 'e');
  col(Y, 'sv', [0.82, 1.08, 1.52, 1.96, 2.42, 2.90, 3.40, 3.92, 4.48, 5.07, 5.70, 6.38], 0.011, 'vertical stress'); col(Y, 'Tr', [1.05, 0.89, 1.49, 1.82, 2.13, 2.40, 2.65, 2.87, 3.16, 3.58, 4.03, 4.51], 0.011, 'tension'); col(Y, l => 1 / l.rup, [3.47, 4.07, 2.44, 1.99, 1.71, 1.51, 1.37, 1.27, 1.15, 1.01, 1.35, 1.21], 0.012, 'rupture');
  col(Y, 'Tp', [0.48, 0.52, 1.05, 1.40, 1.72, 2.02, 2.28, 2.52, 2.82, 3.23, 3.67, 4.15], 0.011, 'tension for pullout'); col(Y, l => 5 * l.Pr, [3.75, 5.91, 8.92, 11.18, 12.70, 13.47, 14.34, 15.18, 16.93, 20.73, 37.35, 44.18], 0.02, 'pullout resistance per panel');
  col(Y, l => 1 / l.po, [1.55, 2.25, 1.70, 1.60, 1.48, 1.34, 1.26, 1.21, 1.20, 1.28, 2.03, 2.13], 0.012, 'pullout');
});
test('GEC 11 Example C1: steel strips, Simplified Method', () => {
  const Y = I.internal(L.prep(make({ rein: { steel: 'sm' } }, [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3]))).layers; col(Y, 'K', [0.465, 0.454, 0.436, 0.419, 0.401, 0.383, 0.366, 0.348, 0.339, 0.339, 0.339, 0.339], 0.0011, 'K');
  col(Y, 'sv', [0.72, 0.97, 1.39, 1.81, 2.24, 2.66, 3.08, 3.50, 3.92, 4.35, 4.77, 5.19], 0.006, 'vertical stress'); col(Y, 'Tr', [1.00, 0.88, 1.52, 1.90, 2.24, 2.55, 2.82, 3.05, 3.33, 3.69, 4.04, 4.40], 0.011, 'tension'); col(Y, l => 1 / l.rup, [3.63, 4.12, 2.39, 1.91, 1.62, 1.42, 1.29, 1.19, 1.09, 1.48, 1.35, 1.24], 0.02, 'rupture');
  col(Y, 'Tp', [0.53, 0.57, 1.15, 1.55, 1.90, 2.22, 2.51, 2.75, 3.04, 3.40, 3.76, 4.11], 0.011, 'tension for pullout'); col(Y, l => 1 / l.po, [1.42, 2.06, 1.55, 1.45, 1.33, 1.21, 1.14, 1.10, 1.11, 1.83, 1.99, 2.15], 0.012, 'pullout');
});
test('GEC 11 Example C1: geogrid, Stiffness Method', () => {
  const r = I.internal(L.prep(make(geo([{ Tult: 12.5, RFd: 1.1, RFid: 1.1, J: 73.53 }], { crit: { LSsf: 1.2 } }), all(1)))), Y = r.layers;   // the example puts 1.2 on the live load for soil failure; the text of the manual gives 1.0
  near(Y[0].J, 58.82, 0.01, 'stiffness of a layer'); near(r.Sg, 23.53, 0.01, 'global stiffness'); near(r.Fg, 0.30, 0.003, 'global stiffness factor'); near(r.zb, 18.95, 0.01, 'z_b'); col(Y, l => r.D(l.z), [0.22, 0.29, 0.41, 0.53, 0.64, 0.76, 0.87, 0.99, 1, 1, 1, 1], 0.006, 'D_tmax');
  col(Y, 'Tr', [0.36, 0.36, 0.53, 0.66, 0.78, 0.91, 1.03, 1.15, 1.16, 1.16, 1.16, 1.16], 0.012, 'tension'); near(Y[0].Rr, 2.54, 0.01, 'factored strength'); col(Y, l => 1 / l.rup, [6.97, 6.97, 4.78, 3.87, 3.26, 2.81, 2.47, 2.20, 2.18, 2.18, 2.18, 2.18], 0.05, 'rupture');
  col(Y, l => l.eps / 100, [0.005, 0.005, 0.008, 0.010, 0.012, 0.013, 0.015, 0.017, 0.017, 0.017, 0.017, 0.017], 0.0006, 'strain'); col(Y, 'Le', [6.25, 7.04, 8.37, 9.70, 11.03, 12.36, 13.69, 15.02, 16.35, 17.68, 19.01, 20.34], 0.012, 'L_e');
  col(Y, 'Pr', [1.06, 2.00, 3.95, 6.41, 9.37, 12.84, 16.80, 21.27, 26.24, 31.72, 37.69, 44.17], 0.03, 'pullout resistance'); col(Y, 'Tp', [0.26, 0.28, 0.44, 0.56, 0.69, 0.81, 0.94, 1.06, 1.07, 1.07, 1.07, 1.07], 0.012, 'tension for pullout');
});

const C2 = (o, n) => make(Object.assign({ geom: { L: 27 }, back: { type: 'infinite', beta: 26.56 }, b: { ges: 125 }, load: { q: 0 } }, o), n);
test('GEC 11 Example C2: external stability', () => {
  const R = L.prep(C2({}, all(2))), E = X.external(R), F = id => E.F.find(q => q.id === id); near(R.Kab, 0.524, 0.0008, 'K_ab'); near(R.Sb, 13.5, 0.01, 'S');
  [['V1', 101.25, 1366.88], ['V3', 22.78, 409.97], ['F1V', 20.36, 549.59], ['F1H', 55.93, 810.86]].forEach(([id, f, m]) => { near(F(id).F, f, 0.04, id); near(F(id).M, m, 1.1, `moment of ${id}`); });
  [['min', 1.63, 6.57, 2.67], ['max', 1.36, 9.76, 3.36], ['crit', 1.06, 8.62, 4.54]].forEach(([k, s, sv, e]) => { const q = E.C[k]; near(1 / q.rs, s, 0.011, `sliding capacity / demand, ${k}`); near(q.sv, sv, 0.02, `bearing pressure, ${k}`); near(q.e, e, 0.012, `eccentricity, ${k}`); }); near(E.C.svc.sv, 6.88, 0.012, 'service pressure'); near(E.C.svc.eb, 3.00, 0.011, 'service e');
});
test('GEC 11 Example C2: steel strips, Coherent Gravity Method', () => {
  const n = [2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4], r = I.internal(L.prep(C2({}, n))), Y = r.layers; near(r.H1, 35.29, 0.01, 'H_1'); col(Y, 'Le', [16.41, 16.41, 16.41, 16.41, 16.41, 17.25, 18.75, 20.25, 21.75, 23.25, 24.75, 26.25], 0.011, 'L_e');
  col(Y, 'F', [1.50, 1.40, 1.24, 1.07, 0.90, 0.74, 0.67, 0.67, 0.67, 0.67, 0.67, 0.67], 0.011, 'F*'); col(Y, 'K', [0.381, 0.369, 0.350, 0.330, 0.310, 0.290, 0.283, 0.283, 0.283, 0.283, 0.283, 0.283], 0.0011, 'K');
  col(Y, 'e', [0, 0, 0, 0, 0, 0, 0.33, 0.79, 1.26, 1.74, 2.23, 2.74], 0.011, 'e'); col(Y, 'sv', [1.65, 1.93, 2.40, 2.88, 3.37, 3.86, 4.46, 5.16, 5.93, 6.77, 7.69, 8.72], 0.016, 'vertical stress');
  col(Y, 'Tr', [1.89, 1.43, 2.10, 2.38, 2.61, 2.80, 3.16, 3.65, 4.19, 4.78, 5.44, 6.16], 0.012, 'tension'); col(Y, l => 1 / l.rup, [1.92, 2.54, 1.73, 1.53, 1.39, 1.30, 1.15, 1.49, 1.30, 1.14, 1.00, 1.18], 0.012, 'rupture');
  const P = C2({}, n); P.crit.EHv = 1.5; const Q = I.internal(L.prep(P)).layers;   // for pullout the example puts 1.50 on the vertical part of the earth pressure, as Eq. 71 does
  col(Q, 'Tp', [1.91, 1.44, 2.12, 2.40, 2.64, 2.83, 3.19, 3.70, 4.25, 4.85, 5.52, 6.26], 0.012, 'tension for pullout'); col(Q, l => 5 * l.Pr, [21.50, 22.66, 23.78, 23.88, 22.96, 21.90, 23.77, 41.77, 48.38, 55.46, 63.03, 94.78], 0.12, 'pullout resistance per panel');
  col(Q, l => 1 / l.po, [2.26, 3.15, 2.24, 1.99, 1.74, 1.55, 1.49, 2.26, 2.28, 2.29, 2.29, 3.03], 0.012, 'pullout');
});
test('GEC 11 Example C2: steel strips, Simplified Method', () => {
  const Y = I.internal(L.prep(C2({ rein: { steel: 'sm' } }, [2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3]))).layers; col(Y, 'sv', [1.27, 1.52, 1.94, 2.36, 2.78, 3.21, 3.63, 4.05, 4.47, 4.89, 5.32, 5.74], 0.006, 'vertical stress');
  col(Y, 'Tr', [1.76, 1.38, 2.12, 2.47, 2.79, 3.07, 3.32, 3.52, 3.79, 4.15, 4.51, 4.87], 0.012, 'tension'); col(Y, l => 1 / l.rup, [2.06, 2.63, 1.71, 1.47, 1.30, 1.18, 1.09, 1.03, 1.44, 1.31, 1.21, 1.12], 0.012, 'rupture');
  col(Y, l => 5 * l.Pr, [21.50, 22.66, 23.78, 23.88, 22.96, 21.90, 23.77, 27.85, 48.38, 55.46, 63.03, 71.08], 0.12, 'pullout resistance per panel');
  // its tension for pullout (2.12, 1.61, ...) takes the whole weight of the slope over L instead of the average over 0.7H that its rupture check and Eq. 79 use; the engine uses the average in both
  col(Y, l => l.K * l.Sv * 1.35 * (0.125 * l.z + 22.78 / 27), [2.12, 1.61, 2.39, 2.74, 3.05, 3.32, 3.55, 3.74, 4.01, 4.37, 4.72, 5.08], 0.012, 'tension for pullout, with the whole slope');
});
test('GEC 11 Example C2: geogrid, Stiffness Method', () => {
  const T = [[4.80, 23.83], [9.87, 57.94], [11.99, 69.57]].map(([Tult, J]) => ({ Tult, J, RFd: 1, RFid: 1.05 })), r = I.internal(L.prep(C2(geo(T, { k: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2] }), all(1)))), Y = r.layers;
  near(r.Sg, 17.36, 0.02, 'global stiffness'); near(r.Fg, 0.28, 0.005, 'global stiffness factor'); near(r.Sav, 5.25, 0.005, 'average slope height'); col(Y, 'J', [19.06, 19.06, 19.06, 46.35, 46.35, 46.35, 46.35, 55.66, 55.66, 55.66, 55.66, 55.66], 0.012, 'stiffness');
  // Eq. 94 of the manual (and AASHTO LRFD Eq. 11.10.6.2.1e-1) has the average height of the slope over 0.7H, 5.25 ft; the example's own line uses the height at the back, 13.5 ft.
  // The engine follows the equation: 0.25 kip/ft for layer 1 against 0.38. With the 13.5 ft of the example the same steps give its values:
  const T0 = (l, g) => l.Sv * g * (30 * 0.125 * r.D(l.z) + 0.125 * (20 / 30) * 13.5) * r.Ka * r.Fg * Math.sqrt(l.J / l.Sv / r.Sg); col(Y, l => T0(l, 1.35), [0.38, 0.35, 0.47, 0.85, 0.96, 1.08, 1.20, 1.45, 1.46, 1.46, 1.46, 1.46], 0.012, 'tension, whole slope');
  col(Y, l => T0(l, 1.2) / l.J, [0.018, 0.016, 0.022, 0.016, 0.018, 0.021, 0.023], 0.0006, 'strain, whole slope'); col(Y, l => T0(l, 1.35) - l.Tr, Y.map(l => l.Sv * 1.35 * 0.125 * (20 / 30) * (13.5 - 5.249) * r.Ka * r.Fg * Math.sqrt(l.J / l.Sv / r.Sg)), 0.001, 'the difference is the slope term only');
  col(Y, 'Le', [12.25, 13.04, 14.37, 15.70, 17.03, 18.36, 19.69, 21.02, 22.35, 23.68, 25.01, 26.34], 0.012, 'L_e');
  // the printed resistances use a pullout factor of 0.90; the manual's Table 22 and AASHTO give 0.70 with this method
  col(Y, l => l.Pr * 0.9 / 0.7, [15.09, 17.72, 22.55, 27.94, 33.89, 40.41, 47.48, 55.11, 63.30, 72.05, 81.36, 91.23], 0.12, 'pullout resistance');
  // the printed strengths leave out the resistance factor 0.80, and layer 4 has the strength of the first grade: 1.41 kip/ft for grade 1
  near(Y[0].Rr / 0.8, 1.41, 0.006, 'strength, grade 1'); near(Y[4].Rr / 0.8, 2.89, 0.006, 'strength, grade 2'); near(Y[8].Rr / 0.8, 3.51, 0.006, 'strength, grade 3');
});
