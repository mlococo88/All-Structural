// apps/ps-bridge (computeAll, the frozen engine/pbd-*.js) against a published worked example (PSVER, 2026-12-08). Test only.
// Source (local PDF; numbers and citations only, nothing copied; the comparison is in fixlog/ps-bridge.md PSVER):
//   FHWA, "LRFD Design Example for Prestressed Concrete Girder Superstructure Bridge" (Task Order DTFH61-02-T-63032;
//   AASHTO LRFD 2nd Ed. 1998 with interims to 2002): Sec. 2.2 (section properties), Step 5.4 (losses), 5.5.1 (f_ps),
//   5.6.1 (transfer stresses, Table 5.6-1), 5.6.2 (final stresses, Table 5.6-2), 5.6.4 (flexural resistance), 5.7.1-5.7.2
//   (shear near the end support, Table 5.7-1). The same example, revised to the 7th Ed., is in FHWA-NHI-15-058 (2015).
// Example bridge: two 110-ft spans of AASHTO Type VI (28/72) girders made continuous for live load, 6 lines at 9'-8", skew 20°,
// 8-in deck (7.5 in structural), b_eff = 111 in, haunch 4 in (in the loads, not in the properties), f'ci 4.8 / f'c 6.0 / deck 4.0 ksi,
// 44 x 0.5-in Gr 270 low-relaxation strands (CGS 5.0 in at midspan; 12 debonded, 6 bonded from 10 ft and 6 from 22 ft),
// H = 70 %, V/S = 4.41 in (Step 5.6.7), interior girder, g_M = 0.796, g_V = 0.973 (Step 5.1; entered, checked in lldf-published).
// The app follows AASHTO LRFD 10th Ed. (2024). Matched: the non-composite and composite section properties, the elastic
// shortening formula, the stress formulas (the example's P and M through the app's section give the published stresses),
// f_ps, c, a, M_n, the continuous composite DL and LL moments at 55 ft, d_e, V_c's formula. Differences, all explained
// (none points to a wrong app result; no [CALC] item):
//   E1 E_c: 2nd Ed. 33,000 w_c^1.5 sqrt(f'c) (4,696 / 4,200 / 3,834 ksi) vs 10th Ed. Eq. 5.4.2.4-1, 120,000 K1 w_c^2 f'c^0.33.
//      Here w_c (stiffness only; the load densities stay 0.150 kcf) is set so that the app's E_c = 4,696 and E_cd = 3,834 ksi; the
//      app's E_ci = 4,363 ksi then (the 0.33 power) vs 4,200, so Δf_pES = 13.12 vs 13.7 ksi. With w_c = 0.150 the app's own moduli
//      are 4,877 / 4,266 ksi and I_c = 1,412,162 in^4 (pinned).
//   E2 long-term losses: 2nd Ed. Art. 5.9.5.4 (SR 17 - 0.15H, CR 12 f_cgp - 7 Δf_cdp, 30 % of R2) vs 10th Ed. Art. 5.9.3.4 (the
//      refined method of the 2005 interims, deck stage and deck-shrinkage gain). Total 36.88 vs 39.67 ksi; f_pe 165.62 vs 162.83 ksi (+1.7 %).
//   E3 span for the non-composite loads: the example uses 109 ft (bearing to bearing, made continuous later) and 110.5 ft (girder
//      length) for the self-weight at transfer; the app has one span length, 110 ft. M_DNC at 55 ft 3,574 vs 3,511 k-ft.
//   E4 stress limits: release compression 0.65 f'ci (10th Ed. Table 5.9.2.3.1a-1) vs 0.60; release tension 0.24 sqrt(f'ci) vs
//      0.22 (with bonded reinforcement); the 0.40 f'c (LL + half the permanent) limit is not in the 10th Ed.
//   E5 shear: 10th Ed. Art. 5.7.3.4.2 Eqs. (β = 4.8/(1 + 750 ε_s), θ = 29 + 3,500 ε_s) vs the 2nd Ed. β-θ table (β 2.87, θ 23.7°);
//      critical section d_v from the support (10th Ed. 5.7.3.2) vs the larger of d_v and 0.5 d_v cot θ (2nd Ed.).
//   E6 d_v: the app takes a from the strand stress developed at the section (5.9.4.3.2) within the development length; the example
//      takes f_pu at every section: d_v 72.68 vs 72.40 in at 7 ft (+0.4 %), the same once developed (72.14 / 72.14 at midspan).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel;
const near = (a, b, tol, w) => assert.ok(Math.abs(a - b) <= tol, `${w}: ${a} vs ${b} (tol ${tol})`);
const SQ = Math.sqrt;
// the w_c that gives the example's E_c through Eq. 5.4.2.4-1 (K1 = 1): 4,696 ksi (f'c 6.0) and 3,834 ksi (deck, 4.0)
const wcFor = (Ec, fc) => SQ(Ec / (120000 * Math.pow(fc, 0.33)));

function inputs(o = {}) {
  const P = M.newProject(), c = W.PSBBridge.cells(P)[0], i = JSON.parse(JSON.stringify(W.PSBDesign.cellInputs(P, c.k, c.g)));
  Object.assign(i, { girder: 'AASHTO Type VI', L: 110, S: 9 + 8 / 12, beffAuto: false, beff: 111, ts: 7.5, tsSeparate: true, tsDL: 8, th: 4, nGirders: 6 });
  Object.assign(i.mat, { fci: 4.8, fc: 6, fcd: 4, wc: wcFor(4696, 6), wcd: wcFor(3834, 4), wcLoad: 0.150, wcdLoad: 0.150, H: 70, VS: 4.41, ti: 1 });
  Object.assign(i.str, { size: '0.5 in', fpu: 270, lowlax: true, jack: 0.75, Ep: 28500 });
  // Fig. 2-3 / 2-6: rows of 12, 12, 12, 4, 2, 2 at 2 ... 12 in (CGS 5.0 in); 12 debonded strands, mean height 4 in per group of 6
  i.rows = [{ n: 6, y: 2, dbnd: 10, nd: 3 }, { n: 6, y: 2, dbnd: 22, nd: 3 }, { n: 12, y: 4, dbnd: 0, nd: 0 }, { n: 6, y: 6, dbnd: 10, nd: 3 },
    { n: 6, y: 6, dbnd: 22, nd: 3 }, { n: 4, y: 8, dbnd: 0, nd: 0 }, { n: 2, y: 10, dbnd: 0, nd: 0 }, { n: 2, y: 12, dbnd: 0, nd: 0 }];
  i.harp = { n: 0, yEnd: 0, yMid: 0, frac: 0.4 };
  // Step 5.2: parapets 0.216 k/ft/girder, FWS 0.030 ksf x 9.667 ft = 0.290 k/ft, diaphragm 5.0625 kips at 54.5 ft; no other DC1
  Object.assign(i.loads, { dfAuto: false, dfm: 0.796, dfv: 0.973, wNC: 0, wBar: 0.216, wDW: 0.290, diaph: [{ P: 5.0625, a: 54.5 }] });
  Object.assign(i.cont, { on: true, spans: [110, 110], span: 1 });
  Object.assign(i.opt, { Lpad: 0, stirAv: 0.4, sEnd: 16, sInt: 16 });   // critical section from the bearing CL, as Step 5.7.1; #4 at 16 in
  if (o.native) Object.assign(i.mat, { wc: 0.150, wcd: 0.150 });
  return i;
}
const I = inputs(), R = W.computeAll(I);
assert.ok(!R.error, R.error);

test('PSVER 1: section properties (Sec. 2.2): non-composite exact; composite with the example\'s moduli (E1)', () => {
  const g = R.g, cp = R.cp;
  assert.deepEqual([g.h, g.A, g.I, g.yb, g.yt], [72, 1085, 733320, 36.38, 35.62]);
  near(g.St, 20588, 1, 'S_top 20,588 in^3'); near(g.Sb, 20157, 1, 'S_bot 20,157 in^3');
  near(cp.Ecg, 4696, 1e-6, 'E_c'); near(cp.Ecd, 3834, 1e-6, 'E_c deck'); near(cp.n, 3834 / 4696, 1e-9, 'n');
  near(cp.Ic, 1384254, 10, 'I_c 1,384,254 in^4'); near(cp.ybc, 51.54, 0.005, 'y_bc'); near(cp.ytc, 20.46, 0.005, 'y_tc');
  near(cp.Sbc, 26855, 1, 'S_bc 26,855'); near(cp.Stg, 67672, 4, 'S_tc (beam top) 67,672');
  // the example's slab modulus is I_c / y_slab-top in girder concrete (49,517, slab stress x n after); the app's Std is in deck concrete
  near(cp.Std * cp.n, 49517, 15, 'S_slab x n (girder units)');
  assert.equal(R.ss.Ntot, 44); near(R.ss.Aps, 6.732, 1e-9, 'A_ps'); near(R.ss.cgsMid, 5.0, 1e-9, 'CGS midspan'); near(R.ss.eMid, 31.38, 1e-9, 'e midspan');
  // E1: the app's own moduli with w_c = 0.150 kcf (10th Ed. Eq. 5.4.2.4-1)
  const cn = W.computeAll(inputs({ native: true })).cp;
  near(cn.Ecg, 120000 * 0.0225 * Math.pow(6, 0.33), 1e-9, 'E_c 10th Ed.'); near(cn.Ecg, 4877.0, 0.1, 'E_c pinned');
  near(cn.Ecd, 4266.2, 0.1, 'E_cd pinned'); near(cn.Ic, 1412162, 2, 'I_c pinned (10th Ed. moduli)');
});

test('PSVER 2: losses (Step 5.4): elastic shortening formula, f_pt, P_t; long-term by the 10th Ed. refined method (E1, E2)', () => {
  const lo = R.lo, Aps = 6.732, e = 31.38, Ag = 1085, Ig = 733320, Ep = 28500, fpbt = 0.75 * 270;
  const es = (Eci, Mg) => (Aps * fpbt * (Ig + e * e * Ag) - e * Mg * Ag) / (Aps * (Ig + e * e * Ag) + Ag * Ig * Eci / Ep);
  // the example's own inputs (E_ci 4,200, M_g 20,142 k-in on 109 ft) through the same expression (C5.9.5.2.3a-1, 10th Ed. C5.9.3.2.3a-1)
  near(es(4200, 20142), 13.7, 0.05, 'Δf_pES example 13.7 ksi');
  // the app: its E_ci and its M_g (L = 110 ft, E3)
  near(lo.Eci, 120000 * wcFor(4696, 6) ** 2 * Math.pow(4.8, 0.33), 1e-9, 'E_ci 10th Ed.'); near(lo.Eci, 4362.6, 0.1, 'E_ci pinned (E1: 4,200)');
  const Mg = R.g.wsw * 110 * 110 / 8 * 12;
  near(lo.dfES, es(lo.Eci, Mg), 1e-9, 'Δf_pES app = same formula'); near(lo.dfES, 13.125, 0.001, 'Δf_pES pinned (example 13.7)');
  near(lo.fpt, fpbt - lo.dfES, 1e-9, 'f_pt'); near(lo.fpt, 189.375, 0.001, 'f_pt pinned (example 188.8)');
  near(lo.Pi, 1274.87, 0.01, 'P_t pinned (example 1,271)'); near(lo.fcgp, lo.dfES * lo.Eci / Ep, 1e-9, 'f_cgp = Δf_pES E_ci / E_p (example 2.016 / 2.019)');
  // E2: 10th Ed. refined time-dependent losses (example 2nd Ed.: SR 6.5, CR 16.49, R2 2.98 = 25.97 ksi; total 39.67; f_pe 162.83)
  near(R.LT, 23.754, 0.001, 'long-term total pinned'); near(R.totalLoss, lo.dfES + R.LT, 1e-9, 'total = ES + LT');
  near(R.totalLoss, 36.879, 0.001, 'total loss pinned (example 39.67)'); near(R.fpe, fpbt - R.totalLoss, 1e-9, 'f_pe');
  near(R.fpe, 165.621, 0.001, 'f_pe pinned (example 162.83)');
  assert.ok(Math.abs(R.fpe - 162.83) / 162.83 < 0.02, 'f_pe within 2 % of the example');
});

// Table 5.6-1 / 5.6-2 at 55.0 ft. Example sign: compression negative; the app: compression positive.
const fTop = (P, e, M, g) => P / g.A - P * e / g.St + M / g.St;          // + = compression (the app's sign)
const fBot = (P, e, M, g) => P / g.A + P * e / g.Sb - M / g.Sb;

test('PSVER 3: stresses at transfer, 55 ft (Step 5.6.1, Table 5.6-1) (E1, E3, E4)', () => {
  const s = R.stationStress(55), g = R.g, e = 31.38;
  // the example's P_t = 1,271.0 kips and M_g = 1,725 k-ft (110.5-ft girder) through the app's section: -0.240 / -2.123 ksi
  near(-fTop(1271.0, e, 1725 * 12, g), -0.240, 0.0015, 'top, example inputs'); near(-fBot(1271.0, e, 1725 * 12, g), -2.123, 0.0015, 'bottom, example inputs');
  // the app: P = A_ps f_pt, M_g on 110 ft; the same expression
  const Pi = 6.732 * R.fpi;
  near(s.Mg, R.g.wsw * 55 * 55 / 2 * 12, 1e-6, 'M_g app (110 ft)'); near(s.relTop, fTop(Pi, e, s.Mg, g), 1e-9, 'top = formula'); near(s.relBot, fBot(Pi, e, s.Mg, g), 1e-9, 'bottom = formula');
  near(s.relTop, 0.2282, 0.0001, 'top pinned (example 0.240 compression)'); near(s.relBot, 2.1420, 0.0001, 'bottom pinned (example 2.123)');
  near(R.lim.relC, 0.65 * 4.8, 1e-9, 'E4: 0.65 f\'ci = 3.12 (example 0.60 = 2.88)'); near(R.lim.relT, 0.24 * SQ(4.8), 1e-9, 'E4: 0.24 sqrt(f\'ci) = 0.526 (example 0.22 = 0.48)');
});

test('PSVER 4: final stresses, 55 ft (Step 5.6.2, Table 5.6-2): demands, formula, published values (E2, E3, E4)', () => {
  const s = R.stationStress(55), g = R.g, cp = R.cp, e = 31.38;
  // continuous composite demands (k-ft): DC2 + DW 382.7 vs 384, LL+IM x g_M 2,009.2 vs 2,010; non-composite 3,574.2 vs 3,511 (E3)
  near(s.Msd / 12, 384, 1.5, 'M_DC2+DW'); near(s.Mll / 12, 2010, 1, 'M_LL+IM'); near((s.Mg + s.Mdk) / 12, 3574.2, 0.1, 'M_DNC pinned (example 3,511, E3)');
  // the example's P_e = 1,096.2 kips and moments through the app's (composite) section: -1.454, -1.810, +0.263, -0.474
  const Pe = 1096.2, MNC = 3511 * 12, MC = 384 * 12, ML = 2010 * 12;
  const s1 = fTop(Pe, e, MNC, g) + MC / cp.Stg, s2 = s1 + ML / cp.Stg, s3 = fBot(Pe, e, MNC, g) - (MC + 0.8 * ML) / cp.Sbc, dk = (MC + ML) / cp.Std;
  near(-s1, -1.454, 0.002, 'top, P/S + DL'); near(-s2, -1.810, 0.002, 'top, Service I'); near(-s3, 0.263, 0.002, 'bottom, Service III'); near(-dk, -0.474, 0.002, 'slab top');
  // the app, same expressions with its own P_e and moments
  const PeA = 6.732 * R.fpe;
  near(s.s1Top, fTop(PeA, e, s.Mg + s.Mdk, g) + s.Msd / cp.Stg, 1e-9, 's1Top formula'); near(s.s2Top, s.s1Top + s.Mll / cp.Stg, 1e-9, 's2Top formula');
  near(s.s3Bot, fBot(PeA, e, s.Mg + s.Mdk, g) - (s.Msd + 0.8 * s.Mll) / cp.Sbc, 1e-9, 's3Bot formula'); near(s.dkC, (s.Msd + s.Mll) / cp.Std, 1e-9, 'deck formula');
  near(s.s1Top, 1.4793, 0.0001, 'pinned (example 1.454)'); near(s.s2Top, 1.8356, 0.0001, 'pinned (example 1.810)');
  near(s.s3Bot, -0.2536, 0.0001, 'pinned (example 0.263 tension)'); near(s.dkC, 0.4733, 0.0001, 'pinned (example 0.474)');
  near(R.lim.srvC1, 2.7, 1e-9, '0.45 f\'c'); near(R.lim.srvC2, 3.6, 1e-9, '0.60 f\'c'); near(R.lim.srvT, 0.19 * SQ(6), 1e-9, '0.19 sqrt(f\'c) = 0.465 (same)');
});

test('PSVER 5: flexural resistance at midspan (Steps 5.5.1, 5.6.4): c, f_ps, a, M_n, φ', () => {
  const f = R.fMid, k = 2 * (1.04 - 243 / 270), b1 = 0.85;
  near(k, 0.28, 1e-12, 'k'); near(f.dp, 74.5, 1e-9, 'd_p = 72 + 7.5 - 5.0');
  const c = 6.732 * 270 / (0.85 * 4 * b1 * 111 + k * 6.732 * 270 / 74.5);
  near(f.c, c, 1e-9, 'c (rectangular, 5.6.3.1.1-4)'); near(f.c, 5.55, 0.005, 'c 5.55 in'); near(f.b1, 0.85, 1e-12, 'β1 (deck 4 ksi)');
  near(f.fps, 270 * (1 - k * c / 74.5), 1e-9, 'f_ps'); near(f.fps, 264.4, 0.05, 'f_ps 264.4 ksi'); near(f.a, 4.72, 0.005, 'a 4.72 in');
  near(f.Mn, 6.732 * f.fps * (74.5 - f.a / 2), 1e-6, 'M_n'); near(f.phi, 1.0, 0, 'φ = 1.0 (tension-controlled)');
  // the example rounds A_ps to 6.73 in^2: 6.73(264.4)(74.5 - 2.36)/12 = 10,697 k-ft; the app 10,699.5 k-ft
  near(f.Mn / 12, 10697, 3, 'M_n vs 10,697 k-ft'); near(f.Mn / 12, 10699.51, 0.01, 'M_n pinned');
  // M_u at 55 ft: the app 8,516.9 k-ft vs the example 8,456 (+0.7 %: mainly E3, the 110-ft non-composite span)
  near(f.Mu / 12, 8516.92, 0.01, 'M_u pinned'); assert.ok(f.Mu / 12 > 8456 && f.Mu / 12 < 8456 * 1.01);
});

test('PSVER 6: shear near the end support (Steps 5.7.1-5.7.2, Table 5.7-1): d_e, d_v, the 10th Ed. β-θ equations (E5, E6)', () => {
  const at = x => W.flexure(I, R.g, R.cp, R.ss, x, R.fpe), dvOf = f => Math.max(f.dp - f.a / 2, 0.9 * f.dp, 0.72 * R.cp.hc);
  const f7 = at(7);
  near(f7.dp, 74.125, 1e-9, 'd_e at 7 ft (32 bonded strands, CGS 5.375)'); near(R.ss.at(7).Aps, 32 * 0.153, 1e-9, 'A_ps at 7 ft (4.896 in^2)');
  // E6: the example's a with f_pu: c = 4.06, a = 3.45, d_v = 72.40 in; the app's a with the developed strand stress
  const cEx = 4.896 * 270 / (0.85 * 4 * 0.85 * 111 + 0.28 * 4.896 * 270 / 74.125);
  near(cEx, 4.06, 0.005, 'c example'); near(74.125 - 0.85 * cEx / 2, 72.40, 0.005, 'd_v example');
  assert.ok(f7.fps < f7.fpsFull, 'within the development length at 7 ft'); near(dvOf(f7), 72.679, 0.001, 'd_v app pinned (E6)');
  near(dvOf(at(55)), 72.14, 0.005, 'd_v at midspan = example 72.14 (fully developed)');
  // critical section and the 10th Ed. equations (E5); the example: 7.0 ft, V_u 340.4, β 2.87, θ 23.7°, V_c 128.6, V_s 255.8, φV_n 346.0
  const r = R.shear.find(q => !q.isBearing);
  near(r.x, r.dv / 12, 1e-6, 'critical section = d_v from the bearing CL (Lpad 0)'); near(r.x, 6.063, 0.001, 'x pinned (example 6.875 / 7.0 ft)');
  near(r.beta, 4.8 / (1 + 750 * r.es), 1e-9, 'β Eq. 5.7.3.4.2-1'); near(r.theta, 29 + 3500 * r.es, 1e-9, 'θ Eq. 5.7.3.4.2-3');
  near(r.Vc, 0.0316 * r.beta * SQ(6) * 8 * r.dv, 1e-9, 'V_c Eq. 5.7.3.3-3'); near(0.0316 * 2.87 * SQ(6) * 8 * 72.4, 128.6, 0.1, 'V_c example (same formula; the example rounds sqrt 6 = 2.449)');
  near(r.Vs, 0.4 * 60 * r.dv / Math.tan(r.theta * Math.PI / 180) / 16, 1e-6, 'V_s'); near(r.phiVn, 0.9 * Math.min(r.Vc + r.Vs, 0.25 * 6 * 8 * r.dv), 1e-9, 'φV_n');
  near(r.Vu, 347.81, 0.01, 'V_u pinned (example 340.4 at 7.0 ft)'); near(r.beta, 5.1255, 0.0001, 'β pinned'); near(r.theta, 28.704, 0.001, 'θ pinned');
  near(r.Vc, 230.92, 0.01, 'V_c pinned'); near(r.Vs, 199.31, 0.01, 'V_s pinned'); near(r.phiVn, 387.20, 0.01, 'φV_n pinned (example 346.0)');
  assert.ok(r.phiVn >= r.Vu, 'OK, as the example');
});
