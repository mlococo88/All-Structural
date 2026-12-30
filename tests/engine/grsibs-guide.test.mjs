// GRS-IBS Abutment (apps/grs-ibs): the engine against the two worked LRFD examples of FHWA-HRT-17-080 (June 2018), Appendix C.
//   node tests/engine/run.mjs grsibs
//
// The guide rounds as it goes (K_ab 0.28, a_b 0.67 ft, e 2.5 ft), so its printed results are matched within the tolerance beside each.
// Where the guide is inconsistent with itself, the test says so and rebuilds the guide's number from this engine's parts:
//  - Eq. 29 adds the facing's moment as resisting, although the facing stands on the toe side of the middle of the RSF. The engine takes it
//    as overturning (larger e, larger pressure). guideMR() below puts the guide's sign back.
//  - The road base's vertical load has γ_EV = 1.35 in ΣV_R of the examples but 1.5 in Example 1's ΣM_R.
//  - Example 2 prints F_b,RSF etc. from an earlier γ_b; F_R,RSF = 16,208 lb/ft agrees with the forces used here.
import assert from 'node:assert/strict';
import { test, loadShared, ROOT } from './harness.mjs';

const E = ['model', 'loads', 'external', 'internal', 'diaphragm', 'settlement', 'layout', 'thermal', 'stage', 'mse', 'run'].map(f => `${ROOT}/apps/grs-ibs/engine/${f}.js`);
const w = loadShared('steps.js', ...E);
const near = (v, t, tol, what) => assert.ok(Math.abs(v - t) <= Math.abs(t) * tol, `${what}: ${v} against ${t} (±${tol * 100} %)`);

function project(o) {
  const P = w.GRSModel.defaults(), a = P.abut[0];
  P.bridge.width = o.L; P.bridge.span = o.span; P.dia.b = o.b; P.dia.w = 3; P.dia.off = (o.b - 3) / 2;
  P.loads.DW = 0; P.loads.PL = 0; P.loads.llMode = 'manual'; P.loads.LL = o.LL; P.loads.heqMode = 'manual'; P.loads.heq = o.heq;
  P.approach = { mode: 'manual', H: o.Hrb };
  Object.assign(a, { courses: o.N, de: o.de, ab: 8, batter: o.batter || 0, B: o.B, D: 1.5, x: o.x, Df: 1.5, face: o.face });
  Object.assign(a.soil, o.soil, { muMode: 'auto' }); a.reinf.T2 = o.T2; a.reinf.bedN = 0;
  P.loads.DC = 0; P.loads.DC = o.DL - w.GRSLoads.strip(P).WD;   // the guide gives the total dead load on the bed
  return P;
}
const EX1 = () => project({ L: 53.3, span: 106, b: 5, DL: 501.683, LL: 325, heq: 2, Hrb: 5, N: 39, de: 0, B: 11, x: 3, face: { type: 'custom', h: 8, w: 12, L: 16, W: 80 },
  soil: { gr: 110, phir: 50, dmax: 0.5, gb: 120, phib: 34, grb: 120, gRSF: 110, gf: 77.6, phif: 38, cf: 0 }, T2: 920 });
const EX2 = () => project({ L: 30, span: 79, b: 4, DL: 2.6 * 4 * 30, LL: 1.4 * 4 * 30, heq: 2.48, Hrb: 2.75, N: 24, de: 4, batter: 0.2, B: 5.36, x: 1.5, face: { type: 'custom', h: 7.625, w: 7.625, L: 15.625, W: 42 },
  soil: { gr: 110, phir: 48, dmax: 0.5, gb: 120, phib: 28, grb: 140, gRSF: 140, gf: 57.6, phif: 28, cf: 500 }, T2: 1371 });
const all = P => { const R = w.GRSLoads.bed(P, 0), X = w.GRSExternal.external(P, R); return { R, X, I: w.GRSInternal.internal(P, R) }; };
const guideMR = (X, rbG) => X.max.parts.reduce((s, q) => s + (q.k === 'Wf' ? -q.M : q.k === 'rb' ? q.M * rbG / 1.35 : q.M), 0);

test('FHWA Example 1: loads and sliding (lb/ft)', () => {
  const { R, X } = all(EX1());
  near(R.g.H, 26, 1e-9, 'H'); near(R.qDL * 1000, 1882, 0.001, 'q_DL'); near(R.qLL * 1000, 1220, 0.001, 'q_LL'); near(R.qrb * 1000, 600, 1e-9, 'q_rb'); near(R.qt * 1000, 240, 1e-9, 'q_t');
  near(R.W * 1000, 31460, 1e-6, 'W'); near(R.Wr * 1000, 2475, 1e-6, 'W_RSF'); near(R.Wf * 1000, 2340, 1e-6, 'W_face'); near(R.g.brb, 5.3, 0.01, 'b_rb,t');
  near(X.t1.Fb * 1000, 11357, 0.011, 'F_b'); near(X.t1.Fr * 1000, 4368, 0.011, 'F_rb'); near(X.t1.Ft * 1000, 1747, 0.011, 'F_t'); near(X.t1.F * 1000, 26645, 0.011, 'F_R');
  near(X.WT * 1000, 45215, 0.002, 'W_T,R'); near(X.RR * 1000, 35923, 0.002, 'R_R'); near(1 / X.s1, 1.3, 0.05, 'ratio');
  near(X.t2.Fb * 1000, 12705, 0.011, 'F_b,RSF'); near(X.t2.F * 1000, 29222, 0.011, 'F_R,RSF'); near(X.WTr * 1000, 47690, 0.002, 'W_T,R,RSF');
  near(X.muR, Math.tan(38 * Math.PI / 180), 1e-9, 'μ_RSF'); near(X.RRr * 1000, 37260, 0.002, 'R_R,RSF');
});
test('FHWA Example 1: bearing of the foundation soil, with and without the guide\'s sign of the facing moment', () => {
  const { X } = all(EX1());
  near(X.V * 1000, 77694, 0.002, 'ΣV_R'); near(X.max.MD * 1000, 314449, 0.011, 'ΣM_D,R');
  const MRg = guideMR(X, 1.5); near(MRg * 1000, 123168, 0.01, 'ΣM_R,R with the guide\'s sign and factors');
  const eg = (X.max.MD - MRg) / X.V; near(eg, 2.5, 0.02, 'e, guide'); near(X.V / (15 - 2 * 2.5) * 1000, 7769, 0.002, 'σ_v, guide');
  near(X.qRof(10) * 1000, 23371, 0.005, 'q_R, guide'); near(X.Nq, 48.9, 0.002, 'N_q'); near(X.Ng, 78, 0.002, 'N_γ');
  // the engine: the facing 1.25(2.34) at 4.0 ft on the toe side is 11.7 kip-ft/ft against, not for: e = 2.49 + 2(11.7)/77.7 + road base at 1.35
  assert.ok(X.max.e > eg, 'the engine\'s eccentricity is the larger'); near(X.max.parts.find(q => q.k === 'Wf').M, -11.7, 0.001, 'facing moment');
  near(X.max.sig, X.V / (15 - 2 * X.max.e), 1e-9, 'σ_v');
  // the note beside the pressure: what the guide's sign gives (the road base at 1.35)
  const eG = (X.max.MD - guideMR(X, 1.35)) / X.V, m = /e = ([\d.]+) ft and ([\d.]+) ksf/.exec(X.steps.find(s => s.id === 'ex.sig').note); near(+m[1], eG, 0.001, 'e in the note'); near(+m[2], X.V / (15 - 2 * eG), 0.001, 'σ_v in the note'); assert.ok(+m[2] < X.max.sig); assert.ok(X.s3 < 0.45 && X.s3 > 7769 / 23371);
});
test('FHWA Example 1: composite resistance, deformation, required reinforcement (Table 22)', () => {
  const P = EX1(), { R, I } = all(P);
  near(I.Kpr, 7.55, 0.001, 'K_pr'); near(I.qnA * 1000, 20895, 0.006, 'q_n,an'); near(R.qu * 1000, 4488, 0.002, 'V_applied,f'); near(1 / I.s4, 2.1, 0.01, 'ratio'); near(I.qa1 * 1000, 4179, 0.006, 'q_DL,allow'); near(I.Tff, 1920, 1e-9, 'T_f,f');
  const row = (z, o) => { const L = I.lat(z, 8); Object.entries(o).forEach(([k, v]) => near(k[0] === 'T' ? L[k] : L[k] * 1000, v, 0.015, `z ${z} ${k}`)); };
  row(2 / 3, { hb: 298, hbf: 417, hr: 79, hrf: 119, ht: 32, htf: 55, shf: 606, sh: 418, Tf: 1046, T: 722 });
  row(4, { hb: 192, hbf: 269, shf: 530, sh: 362, Tf: 919, T: 628 }); row(8, { hb: 112, hbf: 157, shf: 507, sh: 340, Tf: 874, T: 587 }); row(24, { hb: 39, hbf: 55, shf: 755, sh: 500 });
  assert.equal(I.need, 0, 'no course needs the closer spacing'); assert.equal(I.bedMin, 3, 'the guide\'s minimum of three');
});
test('FHWA Example 2: sliding and bearing (lb/ft)', () => {
  const P = EX2(); near(all(P).X.muR, Math.tan(28 * Math.PI / 180), 1e-9, 'μ_RSF of the engine: the lower of tan φ_f and 2/3 tan φ_r, cohesion neglected');
  // the guide counts the 500 psf cohesion as total strength and keeps 2/3 tan 48° = 0.740; entered here as the friction factor
  Object.assign(P.abut[0].soil, { muRMode: 'manual', muR: 2 / 3 * Math.tan(48 * Math.PI / 180) });
  const { R, X } = all(P); near(R.g.brb, 0.3, 0.03, 'b_rb,t with the 0.4 ft batter setback');
  near(R.g.H, 15.58, 0.001, 'H'); near(R.W * 1000, 9186, 0.001, 'W'); near(R.Wr * 1000, 1575, 0.001, 'W_RSF'); near(R.Wf * 1000, 774, 0.001, 'W_face');
  near(X.t1.Fb * 1000, 5243, 0.004, 'F_b'); near(X.t1.F * 1000, 14027, 0.004, 'F_R'); near(X.WT * 1000, 19358, 0.003, 'W_T,R'); near(X.RR * 1000, 14333, 0.003, 'R_R'); near(1 / X.s1, 1.02, 0.01, 'ratio');
  near(X.t2.Fb * 1000, 6301, 0.004, 'F_b,RSF'); near(X.t2.F * 1000, 16208, 0.004, 'F_R,RSF'); near(X.RRr * 1000, 15499, 0.003, 'R_R,RSF'); near(1 / X.s2, 0.96, 0.01, 'ratio 0.96: does not pass, as in the guide');
  near(X.V * 1000, 38607, 0.003, 'ΣV_R'); near(X.max.MD * 1000, 111511, 0.005, 'ΣM_D,R'); near(guideMR(X, 1.35) * 1000, 40375, 0.02, 'ΣM_R,R with the guide\'s sign');
  near(X.qRof(7.5 - 3.6) * 1000, 10430, 0.004, 'q_R at the guide\'s e = 1.8 ft'); near(38607 / (7.5 - 3.6), 9899, 0.001, 'σ_v, guide');
});
test('FHWA Example 2: composite resistance, deformation, required reinforcement (Table 28)', () => {
  const { R, I } = all(EX2());
  near(I.qnA * 1000, 20731, 0.004, 'q_n,an'); near(I.Kpr, 6.79, 0.001, 'K_pr'); near(R.qu * 1000, 5700, 1e-6, 'V_applied,f'); near(1 / I.s4, 1.6, 0.03, 'ratio');
  const row = (z, o) => { const L = I.lat(z, 7.625); Object.entries(o).forEach(([k, v]) => near(k[0] === 'T' ? L[k] : L[k] * 1000, v, 0.012, `z ${z} ${k}`)); };
  row(0.6354, { hb: 483, hbf: 670, hr: 57, hrf: 85, ht: 44, htf: 77, shf: 847, sh: 594, Tf: 1333, T: 934 }); row(5.083, { hb: 223, hbf: 309, shf: 594, sh: 406, Tf: 935, T: 638 }); row(15.25, { hb: 81, hbf: 112, shf: 645, sh: 428, Tf: 1014, T: 674 });
});
